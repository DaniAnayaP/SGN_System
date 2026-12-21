'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14): las rutas de la pestaña «Actividad» (historial de la persona, como la de Uber). Los datos los junta endActivityDb.js; aquí solo se valida lo que se pide y se arma la respuesta.
//   GET /api/public/mi/activity?cat=&period=&since=&before=&limit=&attn=
//       cat     una o varias categorías separadas por coma: fin, inv, adv, loan, opp, space, biz, learn, acct, dates, note (sin cat = todas)
//       period  month | 3m | all (por defecto all). `since` (ISO UTC, opcional) fija desde cuándo cuenta «este mes» / «3 meses»: la página manda la hora LOCAL del inicio del mes; sin ella se usa el mes UTC
//       before  cursor «hora~clave» que devolvió la página anterior (de la más nueva a la más vieja)
//       limit   1 a 100 (por defecto 30)         attn=1  solo lo «por atender»
//     → { attn: [...], attnTotal, items: [...], next }   «attn» y «attnTotal» solo vienen en la primera página (sin `before`); «Por atender» no depende del periodo y no se repite en «items»
//       type    (2026-12-21) uno o varios de los SIETE TIPOS separados por coma: sv (Mis servicios), al (Aliados), ce (Celebraciones), fr (Frases), ac (Actualizaciones), pe (Mi perfil), ap (App en el celular)
//       svc     uno o varios servicios (fin, inv, space, loan, opp) que recortan SOLO el tipo «Mis servicios»      until  (ISO UTC) hasta ese momento, sin incluirlo (Mes, Semana, «Elegir fechas»)
//   POST /api/public/mi/activity/installed  → anota UNA vez «instalaste la app» (la página lo manda cuando la app abre ya instalada). Responde { ok: true }
//   GET /api/public/mi/activity/summary?cat=&type=&svc=&period=&since=&until=  → { attn, total (con esos filtros), byCat: { <cat>: { n, attn } }, has: { <cat>: true|false } }  (barato: solo cuentas; el número del botón de abajo y los totales del filtro; `has` = la categoría tiene historial en TODO el tiempo, sin importar el periodo)
// Cada tarjeta: { key, kind, cat, at (UTC), amountCents?, status?, attn, target: { service, id? }, params, steps? }. NUNCA lleva frases en un idioma: solo códigos y datos; la página los traduce (regla de mensajes en el idioma de la interfaz).
// Solo lo de LA persona de la sesión: nada de otras personas ni de los negocios. Los avisos de la campana jamás llevan montos.
// «POR ATENDER» = (1) avisos de la campana sin leer; (2) gastos con factura que siguen por pedir o pedidos y cuyo plazo se cierra en 7 días o menos, o con problema; (3) préstamos con atraso;
//   (4) ofertas donde la invitaron a conversar. Lo demás (un adelanto en revisión, un préstamo en trámite) es solo información: no hay nada que ella deba hacer.
// Respeta la misma regla de visibilidad que la campana: Espacios y Aprender solo salen si esos servicios están visibles para la persona.
// Respeta Cuenta › Notificaciones (ec_persons.notice_prefs): una categoría apagada (Espacios, Citas, Aprender) no sale como aviso ni cuenta; «Facturas» apagada quita el «por atender» de los gastos con factura (siguen en el historial).
// ---------------------------------------------------------------------------
const LIMIT_DEFAULT = 30;
const LIMIT_MAX = 100;
const ATTN_MAX = 100; // tope de tarjetas «por atender» que se mandan (el número real va en attnTotal)
const PERIODS = ['month', '3m', 'all'];
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const CURSOR_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)~([a-z]{1,8}:[A-Za-z0-9:_-]{1,40})$/;
const safeKind = (v) => (/^[a-z_]{1,30}$/.test(String(v)) ? String(v) : 'unknown');

module.exports = function registerEndActivityRoutes(app, deps) {
    const { endActivity: store, endInvoices, endUpdates, phrasesRoutes, noticesRoutes, spaceRoutes, learnRoutes, offerRoutes, ecApi, withPerson, secure, pageLimiter } = deps;
    const { CATS, TYPES, SVCS } = store;
    const HISTORY_DAYS = 60; // cuántos días atrás salen las frases del día (una por día, desde que existe la cuenta)
    // Cuenta › Notificaciones: categorías de avisos que la persona dejó activas (space, appt, learn, invoice). Los avisos de la campana ya llegan filtrados por collect(); «Facturas» apaga lo «por atender» de los gastos (siguen en el historial)
    const wants = (person, category) => (noticesRoutes && typeof noticesRoutes.wants === 'function' ? noticesRoutes.wants(person, category) : true);
    const isoSec = (s) => (s ? `${String(s).slice(0, 19)}Z` : '');

    // Lo que dicen los servicios que tienen sus propios interruptores y la fecha de «hoy» de la persona (para el plazo de las facturas)
    function ctxFor(person) {
        const today = endInvoices ? endInvoices.todayOf(person.id) : new Date().toISOString().slice(0, 10);
        return { personId: person.id, today, soon: store.addDays(today, store.SOON_DAYS), spacesVisible: !!(spaceRoutes && spaceRoutes.info(person).visible), learnVisible: !!(learnRoutes && learnRoutes.meSummary(person).visible), invoiceAttn: wants(person, 'invoice') };
    }
    const one = (v) => (v === undefined ? undefined : Array.isArray(v) ? v.join(',') : (typeof v === 'string' ? v : null));
    const monthStart = (monthsBack) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - monthsBack, 1)).toISOString().replace(/\.\d{3}Z$/, 'Z'); };
    function parseQuery(query) {
        const out = { cats: null, types: null, svcs: null, since: null, until: null, before: null, limit: LIMIT_DEFAULT, onlyAttn: false };
        const type = one(query.type); const svc = one(query.svc); const until = one(query.until);
        if (type === null || svc === null || until === null) return { error: 'BAD_QUERY' };
        const cat = one(query.cat); const period = one(query.period); const since = one(query.since); const before = one(query.before); const limit = one(query.limit); const attn = one(query.attn);
        if (cat === null || period === null || since === null || before === null || limit === null || attn === null) return { error: 'BAD_QUERY' };
        if (cat) {
            const list = cat.split(',').map((c) => c.trim()).filter(Boolean);
            if (!list.length || list.length > CATS.length || list.some((c) => !CATS.includes(c))) return { error: 'BAD_CAT' };
            out.cats = [...new Set(list)];
        }
        if (type) { const list = type.split(',').map((c) => c.trim()).filter(Boolean); if (!list.length || list.length > TYPES.length || list.some((c) => !TYPES.includes(c))) return { error: 'BAD_TYPE' }; out.types = [...new Set(list)]; }
        if (svc) { const list = svc.split(',').map((c) => c.trim()).filter(Boolean); if (!list.length || list.length > SVCS.length || list.some((c) => !SVCS.includes(c))) return { error: 'BAD_SVC' }; out.svcs = [...new Set(list)]; }
        if (until) { if (!ISO_RE.test(until)) return { error: 'BAD_UNTIL' }; out.until = until; }
        if (period !== undefined && period !== '' && !PERIODS.includes(period)) return { error: 'BAD_PERIOD' };
        if (since && !ISO_RE.test(since)) return { error: 'BAD_SINCE' };
        if (period === 'month' || period === '3m') out.since = since || monthStart(period === 'month' ? 0 : 2);
        else if (since) out.since = since; // «Elegir fechas», Mes y Semana mandan su propio «desde»
        if (before) { const m = CURSOR_RE.exec(before); if (!m) return { error: 'BAD_CURSOR' }; out.before = { ts: m[1], key: m[2] }; }
        if (limit) { if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > LIMIT_MAX) return { error: 'BAD_LIMIT' }; out.limit = Number(limit); }
        if (attn !== undefined && attn !== '' && attn !== '0' && attn !== '1') return { error: 'BAD_ATTN' };
        out.onlyAttn = attn === '1';
        return out;
    }

    // ---- lo que no vive en una tabla propia: los avisos de la campana (categoría «Avisos»), la frase del día y las actualizaciones del sistema; jamás llevan montos ----
    // Cada tarjeta lleva su TIPO (sv Mis servicios · al Aliados · ce Celebraciones · fr Frases · ac Actualizaciones · pe Mi perfil · ap App en el celular) y, si es de un servicio, su SERVICIO.
    function noteEvent(n) {
        const at = isoSec(n.at);
        const base = { key: String(n.key), cat: 'note', at, attn: !n.read, status: n.read ? 'read' : 'unread' };
        if (n.source === 'space') return { ...base, type: 'sv', svc: 'space', kind: `note_space_${safeKind(n.kind)}`, target: { service: 'space' }, params: {} };
        if (n.source === 'appt') return { ...base, type: 'al', svc: '', kind: n.kind === 'cancelled' ? 'note_appt_cancelled' : 'note_appt_confirmed', target: { service: 'biz', id: n.linkId }, params: { businessName: n.businessName || '', serviceName: n.serviceName || '', date: n.date || '', time: n.time || '' } };
        if (n.source === 'learn') return { ...base, type: 'al', svc: '', kind: 'note_video', target: { service: 'learn' }, params: { businessName: n.businessName || '', title: n.title || '' } };
        // La frase del día y las celebraciones (2026-12-21) ya NO entran por la campana: la frase sale de phraseEvents (abajo) y las celebraciones de su registro (tabla ec_person_events). Las ofertas nuevas de los aliados siguen siendo de Novedades.
        return null;
    }
    // mode: 'all' | 'only' (solo sin leer) | 'exclude' (solo leídos); mismas reglas de periodo y cursor que las demás fuentes
    // «collect» junta tres servicios (Espacios, citas, Aprender): se llama UNA vez por petición y de ahí se sacan todas las vistas
    function noteEvents(person) {
        if (!noticesRoutes) return [];
        const out = [];
        for (const n of noticesRoutes.collect(person)) { const ev = noteEvent(n); if (ev) out.push(ev); }
        return out;
    }
    // Frases (tipo fr): UNA tarjeta por día, con la frase que le tocó a ese día (la misma función que usan la campana y el aviso del teléfono), a la hora de la mañana de su teléfono y nada anterior a su cuenta. Solo HISTORY_DAYS días atrás.
    function phraseEvents(person) {
        if (!phrasesRoutes || typeof phrasesRoutes.noticesFor !== 'function') return [];
        try {
            return phrasesRoutes.noticesFor(person, Date.now(), HISTORY_DAYS).map((n) => ({ key: `phr:${String(n.date)}`, cat: 'phr', type: 'fr', svc: '', kind: 'phrase_daily', at: isoSec(n.at), attn: false, target: { service: 'dates' }, params: { textEs: String(n.textEs || ''), textEn: String(n.textEn || n.textEs || '') } }));
        } catch (e) { console.error('[actividad] frases:', e && e.message ? e.message : e); return []; }
    }
    // Actualizaciones (tipo ac): una tarjeta por cada actualización del sistema que SGN marcó para las personas, solo desde que existe la cuenta
    function updateEvents(person) {
        if (!endUpdates || typeof endUpdates.publicList !== 'function') return [];
        try {
            const created = isoSec(person.createdAt || '');
            const es = endUpdates.publicList('es').updates; const en = new Map(endUpdates.publicList('en').updates.map((u) => [u.id, u.title]));
            return es.filter((u) => u.at && (!created || isoSec(u.at) >= created)).map((u) => ({ key: `upd:${Number(u.id) || 0}`, cat: 'upd', type: 'ac', svc: '', kind: 'system_update', at: isoSec(u.at), attn: false, target: { service: 'upd' }, params: { titleEs: String(u.title || ''), titleEn: String(en.get(u.id) || u.title || '') } }));
        } catch (e) { console.error('[actividad] actualizaciones:', e && e.message ? e.message : e); return []; }
    }
    const memEvents = (person) => [...noteEvents(person), ...phraseEvents(person), ...updateEvents(person)];
    // Los filtros de las tarjetas en memoria (los mismos que las tablas): categorías, tipos, servicios, desde, hasta y cursor
    function memRows(events, q, mode) {
        const out = [];
        for (const ev of events) {
            if (q.cats && !q.cats.includes(ev.cat)) continue;
            if (!store.typeOk(ev.type, ev.svc, q)) continue;
            if (mode === 'only' && !ev.attn) continue;
            if (mode === 'exclude' && ev.attn) continue;
            if (q.since && ev.at < q.since) continue;
            if (q.until && ev.at >= q.until) continue;
            if (q.before && !(ev.at < q.before.ts || (ev.at === q.before.ts && ev.key < q.before.key))) continue;
            out.push(ev);
        }
        return out;
    }
    const newestFirst = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));

    // Lo que solo se sabe con otro servicio (nombre del comercio de una factura, nombre de un negocio) y quitar lo interno
    function finish(person, rows) {
        return rows.map((ev) => {
            const out = { ...ev };
            const params = { ...(ev.params || {}) };
            if (ev.kind === 'inv_expense' && endInvoices && ev.refId) {
                try { const e = endInvoices.getExpense(person.id, ev.refId); if (e && e.merchant) params.merchant = String(e.merchant).slice(0, 80); } catch { /* sin nombre: la tarjeta se ve igual */ }
            }
            if (ev.kind === 'biz_linked' && ev.clientId && ecApi) {
                try { const v = ecApi.viewOfClient(ev.clientId); if (v && v.name) params.name = String(v.name).slice(0, 80); } catch { /* el negocio ya no está disponible */ }
            }
            delete out.refId; delete out.clientId;
            out.params = params;
            if (out.amountCents === undefined) delete out.amountCents;
            if (out.status === undefined) delete out.status;
            if (!out.steps) delete out.steps;
            return out;
        });
    }

    app.get('/api/public/mi/activity', pageLimiter, secure, withPerson, (req, res) => {
        const person = req.mi.person;
        const q = parseQuery(req.query || {});
        if (q.error) return res.status(400).json({ code: q.error });
        const ctx = ctxFor(person);
        const nev = memEvents(person);
        const flt = { cats: q.cats, types: q.types, svcs: q.svcs };
        const body = { items: [], next: null };
        if (!q.before) {
            // «Por atender»: no depende del periodo y va solo en la primera página
            const rows = [...store.list(person.id, { ...flt, attn: 'only', limit: ATTN_MAX, ctx }), ...memRows(nev, flt, 'only')].sort(newestFirst).slice(0, ATTN_MAX);
            const by = store.counts(person.id, { ...flt, ctx });
            body.attn = finish(person, rows);
            body.attnTotal = Object.values(by).reduce((s, c) => s + c.attn, 0) + memRows(nev, flt, 'only').length;
        }
        if (!q.onlyAttn) {
            const o = { ...flt, since: q.since, until: q.until, before: q.before, attn: 'exclude', limit: q.limit + 1, ctx };
            const all = [...store.list(person.id, o), ...memRows(nev, o, 'exclude')].sort(newestFirst).slice(0, q.limit + 1);
            const page = all.slice(0, q.limit);
            body.items = finish(person, page);
            if (all.length > q.limit) { const last = page[page.length - 1]; body.next = `${last.at}~${last.key}`; }
        }
        res.json(body);
    });

    app.get('/api/public/mi/activity/summary', pageLimiter, secure, withPerson, (req, res) => {
        const person = req.mi.person;
        const q = parseQuery(req.query || {});
        if (q.error) return res.status(400).json({ code: q.error });
        const ctx = ctxFor(person);
        const flt = { cats: q.cats, types: q.types, svcs: q.svcs };
        const byCat = store.counts(person.id, { ...flt, since: q.since, until: q.until, ctx });
        // `has` (Daniel, 2026-12-14: «¿por qué me salen categorías si no las tengo activas?»): qué categorías tienen ALGO de historial, sin importar el periodo ni los filtros de tipo que estén puestos.
        const allBy = q.since || q.until || q.types || q.svcs ? store.counts(person.id, { cats: q.cats, ctx }) : byCat;
        const has = {};
        for (const c of CATS) has[c] = !!allBy[c] && allBy[c].n + allBy[c].attn > 0;
        const nev = memEvents(person);
        for (const c of ['note', 'phr', 'upd']) {
            if (q.cats && !q.cats.includes(c)) continue;
            byCat[c].n = memRows(nev, { ...flt, cats: [c], since: q.since, until: q.until }, 'exclude').length;
            byCat[c].attn = memRows(nev, { ...flt, cats: [c] }, 'only').length;
            has[c] = memRows(nev, { cats: [c] }, 'all').length > 0;
        }
        const attn = Object.values(byCat).reduce((s, c) => s + c.attn, 0);
        const total = Object.values(byCat).reduce((s, c) => s + c.n, 0) + attn;
        res.json({ attn, total, byCat, has });
    });

    // «Instalaste la app» (2026-12-21): la página lo manda cuando la app abre ya instalada en el celular; se anota UNA sola vez por persona
    app.post('/api/public/mi/activity/installed', pageLimiter, secure, withPerson, (req, res) => {
        store.logEventOnce(req.mi.person.id, 'app_installed', 'installed', {});
        res.json({ ok: true });
    });

    // El Calendario lee de aquí «Actividad» (la capa que antes solo contaba): TODO lo que hizo y vio la persona entre dos momentos (UTC, el segundo sin incluirlo), SIN montos ni pasos ni nada de dinero
    const moneyFree = (params) => Object.fromEntries(Object.entries(params || {}).filter(([k]) => !/cents$|amount|cost|cuota/i.test(k)));
    function eventsBetween(person, since, until, cap) {
        const ctx = ctxFor(person);
        const o = { since, until, attn: 'all', limit: cap, ctx };
        const rows = [...store.list(person.id, o), ...memRows(memEvents(person), o, 'all')].sort(newestFirst).slice(0, cap);
        return finish(person, rows).map((ev) => { const out = { ...ev, params: moneyFree(ev.params) }; delete out.amountCents; delete out.steps; return out; });
    }

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/activity', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        console.error('[actividad] error inesperado:', err && err.stack ? err.stack : err);
        res.status(500).json({ code: 'ERROR' });
    });
    return { store, ctxFor, eventsBetween }; // el Calendario lee de aquí su capa «Actividad» (endCalendarRoutes.js)
};
