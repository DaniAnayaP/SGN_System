'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FECHAS ESPECIALES DE MIS ALIADOS (Daniel, 2026-12-16, Pieza 4 de «Servicios con encabezado festivo»). Las rutas del NEGOCIO (/api/business/ally-dates/*) de la pantalla «Fechas especiales»
// (Mis clientes › Atención a clientes › Mi negocio): el negocio programa SUS fechas (una promoción, un cierre, una celebración suya) para que quien lo tiene como aliado las vea en la tarjeta del negocio
// (apartado «Mis aliados» de la App 2) y, si su plan lo permite, también en «Fechas especiales» y «Ver celebración». server.js las registra con UNA llamada.
//
//   GET    /api/business/ally-dates/overview     → { abilities, plan, perms, usage, canCreate, blocked, dates:[…], styles:[…], limits }
//   POST   /api/business/ally-dates              → crea un borrador                                   «Agregar fecha»  (colDateAddAuth)
//   PUT    /api/business/ally-dates/:id          → cambia un borrador o una con «cambios pedidos»     «Cambiar fecha»  (colDateEditAuth)
//   POST   /api/business/ally-dates/:id/submit   → la manda a aprobar (o se programa sola si su plan es «solo la primera vez»)   «Mandar o retirar» (colDateSendAuth)
//   POST   /api/business/ally-dates/:id/withdraw → la retira (por aprobar o programada → borrador)   «Mandar o retirar» (colDateSendAuth)
//   DELETE /api/business/ally-dates/:id          → la borra (solo si no está programada)              «Borrar fecha»   (colDateDeleteAuth)
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado); cada botón pide SU hoja
//     y el servidor la revisa aunque la pantalla ya la enseñe bloqueada. La hoja NO se reparte sola a nadie.
//   · Lo que puede hacer lo manda el PLAN del negocio (pantalla «Fechas especiales» de SGN › «Permisos de aliados»): con los límites en blanco no puede crear nada. Cuántas fechas al mes, cuántas a la vez, qué plantillas, si lleva su logo,
//     si sale también en «Fechas especiales» de la persona y si SGN las aprueba siempre o solo la primera vez, lo decide el plan. Las reglas viven en endDatesAlliesDb.js.
//   · El negocio ve y toca SOLO lo suyo. Lo que la persona ve sale en /api/public/mi/dates/today (allies) y en «Ver celebración» (endDatesRoutes.js). Aquí no se cobra ni se promete un precio: es un aviso.
//   · Toda acción queda en el historial de su tabla (ec-fechas).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const cal = require('./endDatesCalendar');
const { wantsEnglish } = require('./endBizActions');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-fechas';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Fechas especiales' };
const TABLE = 'ec-fechas';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    NOT_ALLOWED: 'Tu plan todavía no incluye fechas especiales. Pídele a SGN que las active en tu plan.',
    NO_STYLES: 'Tu plan no tiene plantillas de diseño para tus fechas. Pídele a SGN que active alguna.',
    MONTH_LIMIT: 'Ya usaste todas las fechas que tu plan permite este mes. Podrás crear más el mes que entra.',
    STYLE_NOT_ALLOWED: 'Esa plantilla no está incluida en tu plan. Elige una de las que sí tienes.',
    ACTIVE_LIMIT: 'Ya tienes programadas todas las fechas que tu plan permite al mismo tiempo. Retira una o espera a que termine.',
    LOCKED: 'Esa fecha ya está programada o esperando la aprobación de SGN. Retírala primero para poder cambiarla.',
    STATUS: 'Ese cambio no se puede hacer con la fecha como está.',
    PAST: 'Esa fecha «solo una vez» ya pasó. Cámbiala a una fecha que vaya a llegar.',
    NOT_FOUND: 'Esa fecha ya no existe.',
    LIMIT: 'Ya llegaste al máximo de fechas guardadas. Borra alguna que ya no uses.',
    TITLE: 'Escribe el título en español (hasta 60 letras, sin números largos). El título en inglés es opcional.',
    SUBTITLE: 'El subtítulo debe ser un texto corto (hasta 80 letras) y sin números largos.',
    BUTTON: 'El texto del botón debe ser corto (hasta 24 letras) y sin números largos.',
    EXPLAIN: 'La explicación debe tener hasta 600 letras y no llevar números largos.',
    STYLE: 'Elige una de las plantillas.',
    REPEAT: 'Elige si se repite cada año o solo una vez.',
    DATE: 'Elige fechas válidas.',
    RANGE: 'La fecha «Hasta» no puede ser antes que «Desde».',
    LONG: 'Una fecha puede durar hasta 31 días.',
    BLOCKS: 'Los bloques de la pantalla deben ser sí o no.',
    TRAD: 'Los datos de la fecha no son válidos.',
    LEVEL: 'Los datos de la fecha no son válidos.',
    TARGET: 'Los datos de la fecha no son válidos.',
    NOTHING: 'No hay nada que cambiar.',
    RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
// Los mismos mensajes en inglés: solo salen si quien llama manda lang=en; la Web no lo manda y todo sigue en español
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    NOT_ALLOWED: 'Your plan does not include special dates yet. Ask SGN to turn them on for your plan.',
    NO_STYLES: 'Your plan has no design templates for your dates. Ask SGN to turn one on.',
    MONTH_LIMIT: 'You used all the dates your plan allows this month. You can create more next month.',
    STYLE_NOT_ALLOWED: 'That template is not included in your plan. Choose one you have.',
    ACTIVE_LIMIT: 'You already have all the dates your plan allows scheduled at the same time. Withdraw one or wait for it to end.',
    LOCKED: 'That date is already scheduled or waiting for SGN’s approval. Withdraw it first to change it.',
    STATUS: 'That change cannot be made with the date as it is.',
    PAST: 'That “one time” date has already passed. Change it to an upcoming date.',
    NOT_FOUND: 'That date no longer exists.',
    LIMIT: 'You reached the maximum of saved dates. Delete one you no longer use.',
    TITLE: 'Write the title in Spanish (up to 60 letters, no long numbers). The English title is optional.',
    SUBTITLE: 'The subtitle must be short text (up to 80 letters) with no long numbers.',
    BUTTON: 'The button text must be short (up to 24 letters) with no long numbers.',
    EXPLAIN: 'The explanation can have up to 600 letters and no long numbers.',
    STYLE: 'Choose one of the templates.',
    REPEAT: 'Choose whether it repeats every year or only once.',
    DATE: 'Choose valid dates.',
    RANGE: 'The “To” date cannot be before the “From” date.',
    LONG: 'A date can last up to 31 days.',
    BLOCKS: 'The screen blocks must be yes or no.',
    TRAD: 'The date data is not valid.',
    LEVEL: 'The date data is not valid.',
    TARGET: 'The date data is not valid.',
    NOTHING: 'There is nothing to change.',
    RATE: 'Too many actions in a row. Wait a moment.',
};
const FAIL_STATUS = { NOT_FOUND: 404, LIMIT: 409, MONTH_LIMIT: 409, ACTIVE_LIMIT: 409, LOCKED: 409, STATUS: 409, PAST: 409, NOT_ALLOWED: 403, NO_STYLES: 403 };
const fail = (res, code, status) => res.status(status || FAIL_STATUS[code] || 400).json({ code: `DATE_${code}`, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code });

// Cómo se escribe cada valor en el historial de cambios (en español, como el resto de los historiales del negocio)
const STYLE_ES = { fiesta: 'Fiesta', celebracion: 'Celebración', metas: 'Metas', sobrio: 'Sobrio' };
const REPEAT_ES = { yearly: 'Cada año', once: 'Solo una vez' };
const REVIEW_ES = { '': 'Borrador', pending: 'Por aprobar', changes: 'Cambios pedidos', approved: 'Aprobada' };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const pair = (es, en) => clip(`${es}${en ? ` / ${en}` : ''}`);
const FIELD_LOG = [
    ['main.colDateWindow', (d) => (d.startDate === d.endDate ? d.startDate : `${d.startDate} → ${d.endDate}`)],
    ['main.colDateRepeat', (d) => REPEAT_ES[d.repeat]],
    ['main.colDateStyle', (d) => STYLE_ES[d.style]],
    ['main.colDateTitle', (d) => pair(d.texts.es.title, d.texts.en.title)],
    ['main.colDateSubtitle', (d) => pair(d.texts.es.subtitle, d.texts.en.subtitle)],
    ['main.colDateButton', (d) => pair(d.texts.es.button, d.texts.en.button)],
    ['main.colDateExplain', (d) => pair(d.texts.es.explain, d.texts.en.explain)],
    ['main.colDateBlocks', (d) => [d.blocks.counter ? 'Contador de días' : '', d.blocks.share ? 'Compartir y Recordarme' : ''].filter(Boolean).join(', ') || 'Ninguno'],
];

module.exports = function registerEndDatesAlliesRoutes(app, deps) {
    const { requireAuth, rateLimit, endDatesAllies: allies, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'DATE_RATE', message: MESSAGES.RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (col) => admin || canCreateColumn(grants, TABLE, col);
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canAdd: btn('colDateAddAuth'), canEdit: btn('colDateEditAuth'), canSend: btn('colDateSendAuth'), canDelete: btn('colDateDeleteAuth') };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const logChange = (req, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: TABLE, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const labelOf = (d) => d.texts.es.title;

    // Las marcas de tiempo de las fechas son «2026-12-16T15:52:00Z»; las tablas del negocio las usan como «2026-12-16 15:52:00» (UTC)
    const stamp = (iso) => (iso ? String(iso).replace('T', ' ').replace(/Z$/, '').slice(0, 19) : '');
    const dateRow = (req, d) => ({
        id: d.id, texts: d.texts, startDate: d.startDate, endDate: d.endDate, repeat: d.repeat, style: d.style, blocks: d.blocks, state: d.state, review: d.review, reviewNote: d.reviewNote,
        reviewedAt: stamp(d.reviewedAt), createdAt: stamp(d.createdAt), createdBy: d.createdBy, updatedAt: stamp(d.updatedAt), ...ci(req, stamp(d.createdAt)),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const ability = allies.ability(clientId);
        return {
            abilities: ab, clientId, today: allies.mx.today(Date.now()), plan: ability.plan, perms: ability.perms, usage: ability.usage, canCreate: ability.canCreate, blocked: ability.blocked,
            dates: allies.listOf(clientId).map((d) => dateRow(req, d)),
            styles: cal.STYLE_IDS.map((id) => ({ id, ...cal.STYLES[id], allowed: ability.perms.styles.includes(id) })),
            limits: { dates: allies.limits.DATES_MAX, active: allies.limits.ACTIVE_MAX },
        };
    }

    app.get('/api/business/ally-dates/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    app.post('/api/business/ally-dates', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAdd');
        if (!ab) return;
        const out = allies.create(req.user.clientId, req.body, changedByLabel(req));
        if (out.error) return fail(res, out.error);
        logChange(req, out.row.id, labelOf(out.row), 'create', 'main.colDateTitle', '', labelOf(out.row));
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    app.put('/api/business/ally-dates/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canEdit');
        if (!ab) return;
        const out = allies.update(req.user.clientId, idOf(req.params.id), req.body, changedByLabel(req));
        if (out.error) return fail(res, out.error);
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(out.before); const now = show(out.row);
            if (was !== now) logChange(req, out.row.id, labelOf(out.row), 'update', fieldKey, was, now);
        }
        noStore(res);
        res.json(overview(req, ab));
    });
    app.post('/api/business/ally-dates/:id/submit', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canSend');
        if (!ab) return;
        const out = allies.submit(req.user.clientId, idOf(req.params.id), changedByLabel(req));
        if (out.error) return fail(res, out.error);
        logChange(req, out.row.id, labelOf(out.row), 'update', 'main.colDateState', 'Borrador', out.auto ? 'Programada (su plan no pide aprobación esta vez)' : 'Por aprobar');
        noStore(res);
        res.json({ ...overview(req, ab), auto: !!out.auto });
    });
    app.post('/api/business/ally-dates/:id/withdraw', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canSend');
        if (!ab) return;
        const out = allies.withdraw(req.user.clientId, idOf(req.params.id), changedByLabel(req));
        if (out.error) return fail(res, out.error);
        logChange(req, out.row.id, labelOf(out.row), 'update', 'main.colDateState', out.before.status === 'published' ? 'Programada' : REVIEW_ES[out.before.review], 'Borrador');
        noStore(res);
        res.json(overview(req, ab));
    });
    app.delete('/api/business/ally-dates/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDelete');
        if (!ab) return;
        const out = allies.remove(req.user.clientId, idOf(req.params.id));
        if (out.error) return fail(res, out.error);
        logChange(req, out.row.id, labelOf(out.row), 'delete', 'main.colDateTitle', labelOf(out.row), '');
        noStore(res);
        res.json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/ally-dates', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[fechas-aliados] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE };
};
