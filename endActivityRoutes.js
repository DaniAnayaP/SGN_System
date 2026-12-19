'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14): las rutas de la pestaña «Actividad» (historial de la persona, como la de Uber). Los datos los junta endActivityDb.js; aquí solo se valida lo que se pide y se arma la respuesta.
//   GET /api/public/mi/activity?cat=&period=&since=&before=&limit=&attn=
//       cat     una o varias categorías separadas por coma: fin, inv, adv, loan, opp, space, biz, learn, acct, dates, note (sin cat = todas)
//       period  month | 3m | all (por defecto all). `since` (ISO UTC, opcional) fija desde cuándo cuenta «este mes» / «3 meses»: la página manda la hora LOCAL del inicio del mes; sin ella se usa el mes UTC
//       before  cursor «hora~clave» que devolvió la página anterior (de la más nueva a la más vieja)
//       limit   1 a 100 (por defecto 30)         attn=1  solo lo «por atender»
//     → { attn: [...], attnTotal, items: [...], next }   «attn» y «attnTotal» solo vienen en la primera página (sin `before`); «Por atender» no depende del periodo y no se repite en «items»
//   GET /api/public/mi/activity/summary?cat=&period=&since=  → { attn, total, byCat: { <cat>: { n, attn } }, has: { <cat>: true|false } }  (barato: solo cuentas; el número del botón de abajo y los totales del filtro; `has` = la categoría tiene historial en TODO el tiempo, sin importar el periodo)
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
    const { endActivity: store, endInvoices, noticesRoutes, spaceRoutes, learnRoutes, offerRoutes, ecApi, withPerson, secure, pageLimiter } = deps;
    const CATS = store.CATS;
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
        const out = { cats: null, since: null, before: null, limit: LIMIT_DEFAULT, onlyAttn: false };
        const cat = one(query.cat); const period = one(query.period); const since = one(query.since); const before = one(query.before); const limit = one(query.limit); const attn = one(query.attn);
        if (cat === null || period === null || since === null || before === null || limit === null || attn === null) return { error: 'BAD_QUERY' };
        if (cat) {
            const list = cat.split(',').map((c) => c.trim()).filter(Boolean);
            if (!list.length || list.length > CATS.length || list.some((c) => !CATS.includes(c))) return { error: 'BAD_CAT' };
            out.cats = [...new Set(list)];
        }
        if (period !== undefined && period !== '' && !PERIODS.includes(period)) return { error: 'BAD_PERIOD' };
        if (since && !ISO_RE.test(since)) return { error: 'BAD_SINCE' };
        if (period === 'month' || period === '3m') out.since = since || monthStart(period === 'month' ? 0 : 2);
        if (before) { const m = CURSOR_RE.exec(before); if (!m) return { error: 'BAD_CURSOR' }; out.before = { ts: m[1], key: m[2] }; }
        if (limit) { if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > LIMIT_MAX) return { error: 'BAD_LIMIT' }; out.limit = Number(limit); }
        if (attn !== undefined && attn !== '' && attn !== '0' && attn !== '1') return { error: 'BAD_ATTN' };
        out.onlyAttn = attn === '1';
        return out;
    }

    // ---- los avisos de la campana como tarjetas (categoría «Avisos»); jamás llevan montos ----
    function noteEvent(n) {
        const at = isoSec(n.at);
        const base = { key: String(n.key), cat: 'note', at, attn: !n.read, status: n.read ? 'read' : 'unread' };
        if (n.source === 'space') return { ...base, kind: `note_space_${safeKind(n.kind)}`, target: { service: 'space' }, params: {} };
        if (n.source === 'appt') return { ...base, kind: n.kind === 'cancelled' ? 'note_appt_cancelled' : 'note_appt_confirmed', target: { service: 'biz', id: n.linkId }, params: { businessName: n.businessName || '', serviceName: n.serviceName || '', date: n.date || '', time: n.time || '' } };
        if (n.source === 'learn') return { ...base, kind: 'note_video', target: { service: 'learn' }, params: { businessName: n.businessName || '', title: n.title || '' } };
        if (n.source === 'offer') return { ...base, kind: 'note_offer', target: { service: 'biz', id: n.linkId }, params: { businessName: n.businessName || '', title: n.title || '' } };
        // la frase del día (Novedades, 2026-12-17): queda en el historial, en los dos idiomas, y lleva a Novedades; no es algo «por atender»
        if (n.source === 'phrase') return { ...base, attn: false, kind: 'note_phrase', target: { service: 'dates' }, params: { textEs: String(n.textEs || '').slice(0, 200), textEn: String(n.textEn || '').slice(0, 200) } };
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
    function noteRows(events, q, mode) {
        if (q.cats && !q.cats.includes('note')) return [];
        const out = [];
        for (const ev of events) {
            if (mode === 'only' && !ev.attn) continue;
            if (mode === 'exclude' && ev.attn) continue;
            if (q.since && ev.at < q.since) continue;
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
        const nev = noteEvents(person);
        const body = { items: [], next: null };
        if (!q.before) {
            // «Por atender»: no depende del periodo y va solo en la primera página
            const rows = [...store.list(person.id, { cats: q.cats, attn: 'only', limit: ATTN_MAX, ctx }), ...noteRows(nev, { cats: q.cats }, 'only')].sort(newestFirst).slice(0, ATTN_MAX);
            const by = store.counts(person.id, { cats: q.cats, ctx });
            const notes = q.cats && !q.cats.includes('note') ? 0 : noteRows(nev, {}, 'only').length;
            body.attn = finish(person, rows);
            body.attnTotal = Object.values(by).reduce((s, c) => s + c.attn, 0) + notes;
        }
        if (!q.onlyAttn) {
            const o = { cats: q.cats, since: q.since, before: q.before, attn: 'exclude', limit: q.limit + 1, ctx };
            const all = [...store.list(person.id, o), ...noteRows(nev, q, 'exclude')].sort(newestFirst).slice(0, q.limit + 1);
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
        const byCat = store.counts(person.id, { cats: q.cats, since: q.since, ctx });
        // `has` (Daniel, 2026-12-14: «¿por qué me salen categorías si no las tengo activas?»): qué categorías tienen ALGO de historial, sin importar el periodo que esté puesto.
        // La hoja de categorías enseña las de un servicio activo y, además, estas (un servicio que ya canceló conserva su historial y debe seguir saliendo).
        const allBy = q.since ? store.counts(person.id, { cats: q.cats, ctx }) : byCat;
        const has = {};
        for (const c of CATS) has[c] = !!allBy[c] && allBy[c].n + allBy[c].attn > 0;
        if (!q.cats || q.cats.includes('note')) {
            const nev = noteEvents(person);
            byCat.note.n = noteRows(nev, { since: q.since }, 'exclude').length;
            byCat.note.attn = noteRows(nev, {}, 'only').length;
            has.note = noteRows(nev, {}, 'exclude').length + byCat.note.attn > 0;
        }
        const attn = Object.values(byCat).reduce((s, c) => s + c.attn, 0);
        const total = Object.values(byCat).reduce((s, c) => s + c.n, 0) + attn;
        res.json({ attn, total, byCat, has });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/activity', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        console.error('[actividad] error inesperado:', err && err.stack ? err.stack : err);
        res.status(500).json({ code: 'ERROR' });
    });
    return { store, ctxFor }; // el Calendario lee de aquí «Lo que pasó» de todos los servicios (endCalendarRoutes.js)
};
