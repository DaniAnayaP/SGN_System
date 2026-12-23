'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14): las rutas de la pestaña «Actividad» (historial de la persona, como la de Uber). Los datos los junta endActivityDb.js; aquí solo se valida lo que se pide y se arma la respuesta.
//   GET /api/public/mi/activity?cat=&period=&since=&before=&limit=&attn=
//       cat     una o varias categorías separadas por coma: fin, inv, adv, loan, opp, space, notes, cal, tips, conn, chk, trn, biz, learn, acct, app, dates, phr, upd, note (sin cat = todas)
//       period  month | 3m | all (por defecto all). `since` (ISO UTC, opcional) fija desde cuándo cuenta «este mes» / «3 meses»: la página manda la hora LOCAL del inicio del mes; sin ella se usa el mes UTC
//       before  cursor «hora~clave» que devolvió la página anterior (de la más nueva a la más vieja)
//       limit   1 a 100 (por defecto 30)         attn=1  solo lo «por atender»
//     → { attn: [...], attnTotal, items: [...], next }   «attn» y «attnTotal» solo vienen en la primera página (sin `before`); «Por atender» no depende del periodo y no se repite en «items»
//       type    (2026-12-21) uno o varios de los SIETE TIPOS separados por coma: sv (Mis servicios), al (Aliados), ce (Celebraciones), fr (Frases), ac (Actualizaciones), pe (Mi perfil), ap (App en el celular)
//       svc     uno o varios servicios (fin, inv, space, loan, opp, notes, cal, tips, conn, chk, trn) que recortan SOLO el tipo «Mis servicios»      until  (ISO UTC) hasta ese momento, sin incluirlo (Mes, Semana, «Elegir fechas»)
//       group   (2026-12-22, ACTIVIDAD RECURRENTE) sin él: lo que se repite y la persona eligió en Mi perfil sale en UN renglón con contador (`rec: { n, first, occ, more }`, puesto en la fecha de su ÚLTIMA vez);
//               none = sin juntar nada (Excel baja cada vez) · day (+ tz) = junta lo de CADA día por separado (Día, Semana y Mes). Nunca se junta lo «por atender», lo que lleva monto ni lo que ella no eligió (endActivityGroups.js)
//   GET|PUT|DELETE /api/public/mi/activity/recurrence  → su regla de «recurrente» (cuántas veces cuenta, 2–10, y qué tipos se ven una sola vez); la elige en Mi perfil › Actividad recurrente. Solo la persona de la sesión.
//   POST /api/public/mi/activity/installed  → anota UNA vez «instalaste la app» (la página lo manda cuando la app abre ya instalada). Responde { ok: true }
//   GET /api/public/mi/activity/summary?cat=&type=&svc=&period=&since=&until=  → { attn, total (con esos filtros), byCat: { <cat>: { n, attn } }, has: { <cat>: true|false } }  (barato: solo cuentas; el número del botón de abajo y los totales del filtro; `has` = la categoría tiene historial en TODO el tiempo, sin importar el periodo)
// Cada tarjeta: { key, kind, cat, at (UTC), amountCents?, status?, attn, target: { service, id? }, params, steps? }. NUNCA lleva frases en un idioma: solo códigos y datos; la página los traduce (regla de mensajes en el idioma de la interfaz).
// Solo lo de LA persona de la sesión: nada de otras personas ni de los negocios. Los avisos de la campana jamás llevan montos.
// «POR ATENDER» = (1) avisos de la campana sin leer; (2) gastos con factura que siguen por pedir o pedidos y cuyo plazo se cierra en 7 días o menos, o con problema; (3) préstamos con atraso;
//   (4) ofertas donde la invitaron a conversar. Lo demás (un adelanto en revisión, un préstamo en trámite) es solo información: no hay nada que ella deba hacer.
// Respeta la misma regla de visibilidad que la campana: Espacios y Aprender solo salen si esos servicios están visibles para la persona.
// ACTIVIDAD COMPLETA (2026-12-22, «Todo debe de aparecer en actividad»): cada acción de cada servicio deja su tarjeta. Lo que vive en una tabla se LEE de ella (endActivityDb.js: incluido el Checador en sus tres modos); lo que no deja huella (editar, borrar,
//   descargar, firmar…) lo anota UN observador (endActivityRecorder.js) en ec_person_events, sin montos, sin ubicaciones y sin el cuerpo de la petición. El Calendario lee las mismas tarjetas por eventsBetween.
// Respeta Cuenta › Notificaciones (ec_persons.notice_prefs): una categoría apagada (Espacios, Citas, Aprender) no sale como aviso ni cuenta; «Facturas» apagada quita el «por atender» de los gastos con factura (siguen en el historial).
// ---------------------------------------------------------------------------
const groups = require('./endActivityGroups'); // Actividad recurrente: las reglas puras de qué se junta en un renglón
const { catOfKind } = require('./endActivityDb');
const checadorBridge = require('./checadorBridge'); // el Checador del negocio se registra aquí al arrancar (solo se pregunta si está encendido)
const LIMIT_DEFAULT = 30;
const LIMIT_MAX = 100;
const ATTN_MAX = 100; // tope de tarjetas «por atender» que se mandan (el número real va en attnTotal)
const PERIODS = ['month', '3m', 'all'];
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const CURSOR_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)~([a-z]{1,8}:[A-Za-z0-9:_-]{1,40})$/;
const safeKind = (v) => (/^[a-z_]{1,30}$/.test(String(v)) ? String(v) : 'unknown');

module.exports = function registerEndActivityRoutes(app, deps) {
    const { endActivity: store, endInvoices, endUpdates, phrasesRoutes, noticesRoutes, spaceRoutes, learnRoutes, offerRoutes, ecApi, access, endConnect, chkpRoutes, chktRoutes, endChecadorTeam, trainRoutes, endActivityPrefs: prefsStore, rateLimit, withPerson, secure, pageLimiter } = deps; // access = la puerta de los servicios de UMBRAL (Notas, Calendario, Consejos, Conecta); endConnect = para saber si Conecta tiene su llave
    const { CATS, TYPES, SVCS } = store;
    const HISTORY_DAYS = 60; // cuántos días atrás salen las frases del día (una por día, desde que existe la cuenta)
    // Cuenta › Notificaciones: categorías de avisos que la persona dejó activas (space, appt, learn, invoice). Los avisos de la campana ya llegan filtrados por collect(); «Facturas» apaga lo «por atender» de los gastos (siguen en el historial)
    const wants = (person, category) => (noticesRoutes && typeof noticesRoutes.wants === 'function' ? noticesRoutes.wants(person, category) : true);
    const isoSec = (s) => (s ? `${String(s).slice(0, 19)}Z` : '');

    // Lo que dicen los servicios que tienen sus propios interruptores y la fecha de «hoy» de la persona (para el plazo de las facturas)
    // Notas, Calendario, Consejos y Conecta salen en la actividad SOLO si el servicio está abierto para la persona (la misma puerta que usan sus rutas)
    const canUse = (person, svc) => { try { return !!(access && access.can(person.id, svc)); } catch { return false; } };
    const connectReady = () => { try { return !!(endConnect && endConnect.cryptoReady && endConnect.cryptoReady()); } catch { return false; } };
    // Checador (2026-12-22): cada modo sale en Actividad solo si está ENCENDIDO para la persona, con la misma puerta que usan sus pantallas: personal = interruptor + servicio abierto (chkpRoutes.open); equipo = su interruptor global (el integrante checa gratis);
    // de mi negocio = el interruptor del Checador del negocio (el puente lo registra endChecadorRoutes.js al arrancar)
    const chkpOpen = (person) => { try { return !!(chkpRoutes && chkpRoutes.open(person)); } catch { return false; } };
    const chktOpen = () => { try { return !!(endChecadorTeam && endChecadorTeam.isEnabled()); } catch { return false; } };
    const chkbOpen = () => { try { const b = checadorBridge.get(); return !!(b && b.isOn()); } catch { return false; } };
    // Capacitación (2026-12-22): sale en Actividad cuando su pantalla está visible para la persona (su prueba, su contrato, abierto para todas, o ya tiene planes que le asignaron)
    const trainOpen = (person) => { try { return !!(trainRoutes && trainRoutes.meSummary(person).visible); } catch { return false; } };
    function ctxFor(person) {
        const today = endInvoices ? endInvoices.todayOf(person.id) : new Date().toISOString().slice(0, 10);
        return { personId: person.id, today, nowIso: new Date().toISOString(), chkpVisible: chkpOpen(person), chktVisible: chktOpen(), chkbVisible: chkbOpen(), trainVisible: trainOpen(person), notesVisible: canUse(person, 'notes'), calendarVisible: canUse(person, 'calendar'), tipsVisible: canUse(person, 'tips'), mktVisible: canUse(person, 'mercadito'), connectVisible: canUse(person, 'connect') && connectReady(), soon: store.addDays(today, store.SOON_DAYS), spacesVisible: !!(spaceRoutes && spaceRoutes.info(person).visible), learnVisible: !!(learnRoutes && learnRoutes.meSummary(person).visible), invoiceAttn: wants(person, 'invoice') };
    }
    const one = (v) => (v === undefined ? undefined : Array.isArray(v) ? v.join(',') : (typeof v === 'string' ? v : null));
    const monthStart = (monthsBack) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - monthsBack, 1)).toISOString().replace(/\.\d{3}Z$/, 'Z'); };
    function parseQuery(query) {
        const out = { cats: null, types: null, svcs: null, since: null, until: null, before: null, limit: LIMIT_DEFAULT, onlyAttn: false, group: '', tz: '' };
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
        const group = one(query.group); const gtz = one(query.tz);
        if (group === null || gtz === null) return { error: 'BAD_QUERY' };
        if (group !== undefined && group !== '' && group !== 'none' && group !== 'day') return { error: 'BAD_GROUP' };
        out.group = group || '';
        if (group === 'day') { const z = zoneOf(gtz); if (!z) return { error: 'BAD_TZ' }; out.tz = z; }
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
            if ((ev.kind === 'biz_linked' || ev.kind === 'conn_thread' || ev.kind === 'conn_ack') && ev.clientId && ecApi) {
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

    // ---- ACTIVIDAD RECURRENTE (2026-12-22): lo que se repite sale en UN renglón con contador, según lo que la persona eligió en Mi perfil (endActivityPrefsDb.js; reglas puras en endActivityGroups.js) ----
    // → null (no se junta nada: sin tienda, sin pedirlo, solo «por atender») o { prefs, cats (las categorías donde algo se junta), min, bucket (el día de la persona, solo en Día/Semana/Mes) }
    function recPlan(person, q) {
        if (!prefsStore || q.group === 'none' || q.onlyAttn) return null;
        const prefs = prefsStore.effective(person.id);
        const cats = new Set(groups.DEFAULT_ON_CATS);
        for (const [kind, on] of Object.entries(prefs.kinds)) if (on === true) { const c = catOfKind(kind); if (c) cats.add(c); }
        const list = CATS.filter((c) => cats.has(c) && (!q.cats || q.cats.includes(c)));
        if (!list.length) return null;
        return { prefs, cats: list, min: prefs.minCount, bucket: q.group === 'day' ? localDayFn(q.tz) : null };
    }
    // Las tarjetas de esas categorías, TODAS las del periodo pedido (sin el cursor), ya juntadas, de la más nueva a la más vieja. null = alguna fuente llegó a su tope (no se junta nada y la lista sale como siempre)
    function groupedRows(person, q, flt, plan, ctx, nev) {
        const o = { ...flt, cats: plan.cats, since: q.since, until: q.until, attn: 'exclude', limit: groups.SCAN_CAP, ctx };
        const stored = store.list(person.id, o);
        if (stored.capped) return null;
        const rows = [...stored, ...memRows(nev, o, 'exclude')].sort(newestFirst);
        return groups.apply(rows, { on: (ev) => groups.isOn(plan.prefs, ev.kind, ev.cat), min: plan.min, bucket: plan.bucket });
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
            // Lo que se junta (según Mi perfil) se calcula con TODO el periodo y luego se pagina; lo demás sale por páginas como siempre. Las dos mitades se mezclan por fecha
            const plan = recPlan(person, q);
            const gRows = plan ? groupedRows(person, q, flt, plan, ctx, nev) : null;
            let normal;
            if (gRows) { const rest = (q.cats || CATS).filter((c) => !plan.cats.includes(c)); const oN = { ...o, cats: rest }; normal = rest.length ? [...store.list(person.id, oN), ...memRows(nev, oN, 'exclude')] : []; }
            else normal = [...store.list(person.id, o), ...memRows(nev, o, 'exclude')];
            const b = q.before;
            const grouped = gRows ? gRows.filter((ev) => !b || ev.at < b.ts || (ev.at === b.ts && ev.key < b.key)) : [];
            const all = [...normal, ...grouped].sort(newestFirst).slice(0, q.limit + 1);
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
        // Actividad recurrente: lo que se junta cuenta UNA vez por renglón, así «Ver N resultados» es exactamente lo que se ve en la lista (lo «por atender» y «has» no cambian)
        const plan = recPlan(person, q);
        if (plan) {
            const gRows = groupedRows(person, q, flt, plan, ctx, nev);
            if (gRows) for (const c of plan.cats) byCat[c].n = gRows.filter((ev) => ev.cat === c).length;
        }
        const attn = Object.values(byCat).reduce((s, c) => s + c.attn, 0);
        const total = Object.values(byCat).reduce((s, c) => s + c.n, 0) + attn;
        res.json({ attn, total, byCat, has });
    });

    // ---- Año y «Este día en otros años» (2026-12-21): SOLO cuentas por día y por tipo (y unas pocas tarjetas de otros años), nunca toda la lista ----
    // Los días se cuentan en la zona horaria del aparato (`tz`, por ejemplo «America/Mexico_City»): así un gasto de las 11 de la noche cae en su día y no en el siguiente de UTC.
    const YEAR_MIN = 2000; const YEAR_MAX = 2100; const OTHER_YEARS_MAX = 30;
    const TZ_RE = /^[A-Za-z0-9_+\-/]{1,64}$/;
    // → un nombre de zona válido ('UTC' si no mandan ninguno) o null si no existe
    function zoneOf(raw) {
        if (raw === undefined || raw === '') return 'UTC';
        if (typeof raw !== 'string' || !TZ_RE.test(raw)) return null;
        try { new Intl.DateTimeFormat('en-US', { timeZone: raw }); return raw; } catch { return null; }
    }
    // La hora UTC → el día «YYYY-MM-DD» de esa zona. El desfase solo cambia en múltiplos de 15 minutos, así que se pregunta una vez por cada cuarto de hora distinto
    function localDayFn(tz) {
        const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
        const cache = new Map();
        const offsetOf = (bucket) => {
            let off = cache.get(bucket);
            if (off === undefined) {
                const p = {}; for (const x of fmt.formatToParts(new Date(bucket * 900000))) p[x.type] = Number(x.value);
                off = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - bucket * 900000;
                if (cache.size > 60000) cache.clear();
                cache.set(bucket, off);
            }
            return off;
        };
        return (iso) => { const ms = Date.parse(iso); return Number.isNaN(ms) ? '' : new Date(ms + offsetOf(Math.floor(ms / 900000))).toISOString().slice(0, 10); };
    }
    const realDay = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return false; const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3]; };
    const addDaysYmd = (s, n) => store.addDays(s, n);
    // La hora más vieja y la más nueva de lo que tiene la persona, en AÑOS de su zona (sin filtros: de ahí salen los años que se pueden comparar)
    function yearsSpan(person, ctx, nev, localDay) {
        const sp = store.span(person.id, ctx);
        let first = sp.first; let last = sp.last;
        for (const ev of nev) { if (ev.at && (!first || ev.at < first)) first = ev.at; if (ev.at && (!last || ev.at > last)) last = ev.at; }
        const yr = (iso) => { const d = iso ? localDay(iso) : ''; return d ? Number(d.slice(0, 4)) : null; };
        return { first: yr(first), last: yr(last) };
    }
    const sumTypes = (slot) => Object.values(slot || {}).reduce((s, n) => s + n, 0);

    // GET /api/public/mi/activity/year?y=2026&tz=America/Mexico_City&type=&svc=&attn=1  → { y, tz, days: { 'YYYY-MM-DD': { sv: n, … } }, total, first, last }   (first/last = el primer y el último AÑO con algo de actividad, sin filtros)
    app.get('/api/public/mi/activity/year', pageLimiter, secure, withPerson, (req, res) => {
        const person = req.mi.person; const query = req.query || {};
        const q = parseQuery(query);
        if (q.error) return res.status(400).json({ code: q.error });
        const ys = one(query.y);
        const y = typeof ys === 'string' && /^\d{4}$/.test(ys) ? Number(ys) : NaN;
        if (!(y >= YEAR_MIN && y <= YEAR_MAX)) return res.status(400).json({ code: 'BAD_YEAR' });
        const tzRaw = one(query.tz); const tz = tzRaw === null ? null : zoneOf(tzRaw);
        if (!tz) return res.status(400).json({ code: 'BAD_TZ' });
        const localDay = localDayFn(tz); const ctx = ctxFor(person); const nev = memEvents(person);
        const flt = { cats: q.cats, types: q.types, svcs: q.svcs }; const mode = q.onlyAttn ? 'only' : 'all';
        const since = `${y - 1}-12-31T00:00:00Z`; const until = `${y + 1}-01-02T00:00:00Z`; // un día de más a cada lado: el recorte final se hace con el día de SU zona
        const raw = store.dayCounts(person.id, { ...flt, since, until, attn: mode, ctx }, localDay);
        for (const ev of memRows(nev, { ...flt, since, until }, mode)) { const d = localDay(ev.at); if (!d) continue; const slot = raw[d] || (raw[d] = {}); slot[ev.type] = (slot[ev.type] || 0) + 1; }
        const days = {}; let total = 0;
        for (const [d, slot] of Object.entries(raw)) { if (d.slice(0, 4) !== String(y)) continue; days[d] = slot; total += sumTypes(slot); }
        const sp = yearsSpan(person, ctx, nev, localDay);
        res.json({ y, tz, days, total, first: sp.first, last: sp.last });
    });

    // GET /api/public/mi/activity/sameday?d=2026-12-21&tz=…&type=&svc=&attn=1  → { day, hasOther, years: [ { y, n, items: [hasta 3 tarjetas, de la más temprana a la más tarde] } ] }
    //   «Este día en otros años»: el mismo mes y día en cada OTRO año con actividad (el más cercano primero). hasOther = existe algún otro año con actividad (aunque ese día esté vacío)
    app.get('/api/public/mi/activity/sameday', pageLimiter, secure, withPerson, (req, res) => {
        const person = req.mi.person; const query = req.query || {};
        const q = parseQuery(query);
        if (q.error) return res.status(400).json({ code: q.error });
        const dRaw = one(query.d);
        const day = typeof dRaw === 'string' ? dRaw : '';
        const y = Number(day.slice(0, 4));
        if (!realDay(day) || !(y >= YEAR_MIN && y <= YEAR_MAX)) return res.status(400).json({ code: 'BAD_DAY' });
        const tzRaw = one(query.tz); const tz = tzRaw === null ? null : zoneOf(tzRaw);
        if (!tz) return res.status(400).json({ code: 'BAD_TZ' });
        const localDay = localDayFn(tz); const ctx = ctxFor(person); const nev = memEvents(person);
        const flt = { cats: q.cats, types: q.types, svcs: q.svcs }; const mode = q.onlyAttn ? 'only' : 'all';
        const sp = yearsSpan(person, ctx, nev, localDay);
        const body = { day, hasOther: false, years: [] };
        if (sp.first === null || sp.last === null) return res.json(body);
        const cand = [];
        for (let yy = Math.max(sp.first, YEAR_MIN); yy <= Math.min(sp.last, YEAR_MAX); yy += 1) if (yy !== y) cand.push(yy);
        cand.sort((a, b) => Math.abs(a - y) - Math.abs(b - y) || b - a);
        body.hasOther = cand.length > 0;
        for (const yy of cand.slice(0, OTHER_YEARS_MAX)) {
            const target = `${yy}${day.slice(4)}`;
            if (!realDay(target)) continue; // el 29 de febrero no existe en todos los años
            const since = `${addDaysYmd(target, -1)}T00:00:00Z`; const until = `${addDaysYmd(target, 2)}T00:00:00Z`;
            const o = { ...flt, since, until, attn: mode, ctx };
            const n = sumTypes(store.dayCounts(person.id, o, localDay)[target]) + memRows(nev, { ...flt, since, until }, mode).filter((ev) => localDay(ev.at) === target).length;
            if (!n) continue;
            const rows = [...store.list(person.id, { ...o, limit: 40 }), ...memRows(nev, { ...flt, since, until }, mode)].filter((ev) => localDay(ev.at) === target).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : (a.key < b.key ? -1 : 1))).slice(0, 3);
            body.years.push({ y: yy, n, items: finish(person, rows).map((ev) => { const out = { ...ev }; delete out.steps; return out; }) });
        }
        res.json(body);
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

    // ---- Mi perfil › «Actividad recurrente» (2026-12-22): la regla de la persona. Solo ELLA la lee y la cambia; una demo no la cambia (no está en la lista blanca de endDemoRules.js) ----
    // Esta pantalla NO deja un renglón propio en Actividad (es un ajuste de la misma pantalla: sería ruido y se vería a sí misma); el observador no tiene regla para estas rutas.
    const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
    const noLimit = (req, res, next) => next();
    const mk = (windowMs, max, prefix) => (typeof rateLimit === 'function' ? rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${prefix}${req.mi.person.id}` }) : noLimit);
    const recRead = mk(60 * 1000, 60, 'arr');
    const recSave = mk(15 * 60 * 1000, 120, 'ars');
    const recBody = (e) => ({ minCount: e.minCount, custom: !!e.custom, kinds: e.kinds, minMin: groups.MIN_MIN, minMax: groups.MIN_MAX, minDefault: groups.MIN_DEFAULT });
    // Los tipos que ELLA tiene (lo que ya hizo y se puede juntar, sin dinero), con cuántas veces; más lo que ya había elegido aunque hoy no tenga
    app.get('/api/public/mi/activity/recurrence', secure, withPerson, recRead, (req, res) => {
        if (!prefsStore) return res.status(404).json({ code: 'NOT_FOUND' });
        const person = req.mi.person;
        const e = prefsStore.effective(person.id);
        const ctx = ctxFor(person);
        const stored = store.list(person.id, { attn: 'all', limit: groups.SCAN_CAP, ctx });
        const seen = new Map();
        for (const ev of [...stored, ...memEvents(person)]) {
            if (ev.attn || ev.amountCents != null || groups.noGroup(ev.kind) || !catOfKind(ev.kind)) continue;
            seen.set(ev.kind, (seen.get(ev.kind) || 0) + 1);
        }
        for (const kind of Object.keys(e.kinds)) if (!seen.has(kind)) seen.set(kind, 0);
        // Solo lo que ya se repite (2 o más veces) o lo que ella ya había elegido: lo que pasó una sola vez no tiene nada que juntar
        const kinds = [...seen.entries()].filter(([kind, n]) => n >= 2 || has(e.kinds, kind)).map(([kind, n]) => { const cat = catOfKind(kind); const dflt = groups.defaultOn(cat); return { kind, cat, n, dflt, on: groups.isOn(e, kind, cat) }; })
            .sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || b.n - a.n || (a.kind < b.kind ? -1 : 1));
        res.json({ ...recBody(e), types: kinds, partial: !!stored.capped });
    });
    app.put('/api/public/mi/activity/recurrence', secure, withPerson, recSave, (req, res) => {
        if (!prefsStore) return res.status(404).json({ code: 'NOT_FOUND' });
        const read = groups.readBody(req.body, (k) => prefsStore.kindOk(k));
        if (read.code) return res.status(400).json({ code: read.code });
        res.json(recBody(prefsStore.save(req.mi.person.id, read)));
    });
    // «Restablecer»: vuelve a lo de inicio
    app.delete('/api/public/mi/activity/recurrence', secure, withPerson, recSave, (req, res) => {
        if (!prefsStore) return res.status(404).json({ code: 'NOT_FOUND' });
        prefsStore.erase(req.mi.person.id);
        res.json(recBody(prefsStore.effective(req.mi.person.id)));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/activity', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        console.error('[actividad] error inesperado:', err && err.stack ? err.stack : err);
        res.status(500).json({ code: 'ERROR' });
    });
    return { store, ctxFor, eventsBetween }; // el Calendario lee de aquí su capa «Actividad» (endCalendarRoutes.js)
};
