'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · FECHAS ESPECIALES de SGN (Daniel, 2026-12-16; maqueta «Servicios con encabezado festivo», pantalla «Fechas especiales» de la Web): donde el equipo de SGN pone las fechas que ve TODA la gente en el
// encabezado de «Servicios» de la App 2 (Pieza 2: nivel «Plataforma») y las de UN servicio (Pieza 3: nivel «Servicio»: su tarjeta y su pantalla al abrirlo), y enciende o apaga las festivas de fábrica. En UMBRAL › «Para todos»; una sola hoja en el árbol de Equipo SaaS: saas-dates.
// Los datos viven en endDatesPlatformDb.js (tablas umbral_special_dates y umbral_festive_off); la lista y lo que ve la gente, en endDatesDb.js.
//
//   GET    /api/admin/umbral-dates                → { can:{edit,publish,remove,factory}, today, rows:[…], counts, current, limits, styles, icons, services:[{id,nameEs,nameEn}] }
//   GET    /api/admin/umbral-dates/:id            → { date:{…con los dos idiomas}, can }
//   POST   /api/admin/umbral-dates                → crea (borrador, o publicada si { publish:true })              «Crear y editar» (a0) [+ «Programar y retirar» (a1) si publica]
//   PUT    /api/admin/umbral-dates/:id            → cambia los datos (y la publica si { publish:true })            a0 [+ a1]
//   POST   /api/admin/umbral-dates/:id/status     → { status:'published'|'draft' }                                  «Programar y retirar» (a1)
//   DELETE /api/admin/umbral-dates/:id            →                                                                 «Eliminar» (a2)
//   PUT    /api/admin/umbral-dates/factory/:key   → { on:true|false }  enciende o apaga una festiva de fábrica      «Fechas de fábrica» (a3)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-dates» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a3. Lo nuevo va al final.
//   · Solo las fechas PROGRAMADAS (status 'published') las ve la gente; editar una programada cambia lo que se ve en el momento.
//   · Todo cambio queda en el historial de su tabla (fechas-umbral). Los textos no llevan números largos (tarjetas o cuentas); SGN no cobra ni promete nada aquí.
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const { mxToday } = require('./endDatesDb');

const TABLE_KEY = 'fechas-umbral';
const ITEM = 'saas-dates';
const LEAVES = { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2', factory: 'tabla::a3' };
const MESSAGES = {
    NOT_FOUND: 'Esa fecha ya no existe.',
    LEVEL: 'Elige dónde se muestra la fecha: en toda la plataforma o en un servicio.',
    TARGET: 'Elige el servicio donde se muestra la fecha.',
    TITLE: 'Escribe el título en español (hasta 60 letras, sin números largos). El título en inglés es opcional.',
    SUBTITLE: 'El subtítulo debe ser un texto corto (hasta 80 letras) y sin números largos.',
    BUTTON: 'El texto del botón debe ser corto (hasta 24 letras) y sin números largos.',
    EXPLAIN: 'La explicación debe tener hasta 600 letras y no llevar números largos.',
    TRAD: 'Cada tarjeta de tradición lleva un icono y su título en español (hasta 40 letras); su texto es de hasta 140 letras. Máximo 4 tarjetas.',
    STYLE: 'Elige uno de los 4 estilos.',
    REPEAT: 'Elige si se repite cada año o solo una vez.',
    DATE: 'Elige fechas válidas.',
    RANGE: 'La fecha «Hasta» no puede ser antes que «Desde».',
    LONG: 'Una fecha puede durar hasta 31 días.',
    BLOCKS: 'Los bloques de la pantalla deben ser sí o no.',
    LIMIT: 'Ya hay el máximo de fechas. Elimina alguna que ya no uses.',
    PAST: 'Esa fecha «solo una vez» ya pasó: no se puede programar.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    ON: 'Elige si la fecha de fábrica queda encendida o apagada.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, PAST: 409, STATUS: 409 };
const STYLE_ES = { fiesta: 'Fiesta', celebracion: 'Celebración', metas: 'Metas', sobrio: 'Sobrio' };
const REPEAT_ES = { yearly: 'Cada año', once: 'Solo una vez' };
const STATUS_ES = { draft: 'Borrador', published: 'Programada' };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const tradText = (list) => (list.length ? `${list.length}: ${list.map((t) => t.es.title).join(', ')}` : 'Sin tarjetas');
const blocksText = (b) => [b.counter ? 'Contador de días' : '', b.traditions ? 'Tradiciones' : '', b.share ? 'Compartir y Recordarme' : ''].filter(Boolean).join(', ') || 'Ninguno';
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.dtFieldDates', (d) => (d.startDate === d.endDate ? d.startDate : `${d.startDate} → ${d.endDate}`)],
    ['main.dtFieldRepeat', (d) => REPEAT_ES[d.repeat]],
    ['main.dtFieldStyle', (d) => STYLE_ES[d.style]],
    ['main.dtFieldTitle', (d) => clip(`${d.texts.es.title}${d.texts.en.title ? ` / ${d.texts.en.title}` : ''}`)],
    ['main.dtFieldSubtitle', (d) => clip(`${d.texts.es.subtitle}${d.texts.en.subtitle ? ` / ${d.texts.en.subtitle}` : ''}`)],
    ['main.dtFieldButton', (d) => clip(`${d.texts.es.button}${d.texts.en.button ? ` / ${d.texts.en.button}` : ''}`)],
    ['main.dtFieldExplain', (d) => clip(`${d.texts.es.explain}${d.texts.en.explain ? ` / ${d.texts.en.explain}` : ''}`)],
    ['main.dtFieldTraditions', (d) => clip(tradText(d.traditions))],
    ['main.dtFieldBlocks', (d) => blocksText(d.blocks)],
];

module.exports = function registerEndDatesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endDates, endDatesPlatform: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const serviceList = () => store.services.map((id) => ({ id, nameEs: store.serviceNames[id].es, nameEn: store.serviceNames[id].en }));
    const levelText = (d) => (d.level === 'service' ? `Servicio: ${(store.serviceNames[d.target] || {}).es || d.target}` : 'Plataforma');
    const FIELDS = [['main.dtFieldLevel', levelText], ...FIELD_LOG]; // el nivel y el servicio también quedan en el historial
    const readLimiter = limiter(240);
    const writeLimiter = limiter(90);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (d) => d.texts.es.title;
    const publishFlag = (body) => !!(body && body.publish === true);

    app.get('/api/admin/umbral-dates', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...endDates.adminList(), limits: store.limits, styles: cal.STYLE_IDS.map((id) => ({ id, ...cal.STYLES[id] })), icons: cal.TRAD_ICONS, maxDays: cal.SGN_MAX_DAYS, services: serviceList() });
    });
    app.get('/api/admin/umbral-dates/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const date = store.get(idOf(req.params.id));
        if (!date) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ date, can: canAll(req), services: serviceList() });
    });
    app.post('/api/admin/umbral-dates', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const publish = publishFlag(req.body);
        if (publish && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req), publish, mxToday());
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.dtFieldDate', '', labelOf(made.row), 'create');
        if (publish) logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.dtFieldStatus', STATUS_ES.draft, STATUS_ES.published, 'update');
        noStore(res);
        return res.status(201).json({ date: made.row, can: canAll(req) });
    });
    app.put('/api/admin/umbral-dates/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const publish = publishFlag(req.body);
        if (publish && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(idOf(req.params.id), parsed.value, changedByLabel(req), publish, mxToday());
        if (done.error) return fail(res, done.error);
        for (const [fieldKey, show] of FIELDS) {
            const was = show(done.before); const now = show(done.row);
            if (was !== now) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), fieldKey, was, now, 'update');
        }
        if (done.before.status !== done.row.status) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.dtFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ date: done.row, can: canAll(req) });
    });
    app.post('/api/admin/umbral-dates/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setStatus(idOf(req.params.id), String((req.body || {}).status || ''), changedByLabel(req), mxToday());
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.dtFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ date: done.row, can: canAll(req) });
    });
    app.delete('/api/admin/umbral-dates/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.remove(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.dtFieldDate', labelOf(done.row), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req) });
    });
    app.put('/api/admin/umbral-dates/factory/:key', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'factory')) return fail(res, 'FORBIDDEN', 403);
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return fail(res, 'ON');
        const done = store.setFactory(String(req.params.key || ''), on, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        if (done.changed) logSaasChange(req, TABLE_KEY, `factory-${done.key}`, cal.festiveByKey(done.key).name.es, 'main.dtFieldFactory', on ? 'Apagada' : 'Encendida', on ? 'Encendida' : 'Apagada', 'update');
        noStore(res);
        return res.json({ key: done.key, on: done.on, can: canAll(req) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-dates', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-fechas] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
