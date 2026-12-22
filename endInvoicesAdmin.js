'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, pieza 1. Las rutas del EQUIPO DE SGN (/api/admin/invoices*) de la pantalla «Facturas para personas» (Admin-Facturas.html, Servicio a Cliente).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endInvoicesRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Facturas para personas» (saas-invoices) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Facturas para personas» · a1 cambiar los topes (razones sociales por persona y gastos por mes) ·
//     pieza 5 (Facturas del equipo): a8 abrir o cerrar «Facturas del equipo» (global) · pieza 4 (comercios con SGN): a9 abrir o cerrar «Facturas de tickets» (global) · a10 revisar el directorio de comercios ·
//     pieza 3 (correo): a2 abrir o cerrar el correo de Mi cartera (global) · a3 abrir o cerrar el correo de Facturas (del servicio) · a4 cambiar los topes del correo.
//   · Lo único que el equipo ve de las personas es un AGREGADO ANÓNIMO por mes (cuántas personas, razones sociales, gastos, por estado, y cuántos archivos/MB); jamás nombres, RFC, comercios, importes ni facturas.
//   · Toda acción queda en el historial de su tabla (facturas-personas).
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');
const inbox = require('./endInvoicesInbox');
const tpl = require('./endInvoicesMailTemplate');
const waTpl = require('./endInvoicesWaTemplate');
const portalCat = require('./endInvoicesPortalDb'); // pieza 7: solo los catálogos (tipos de paso y datos que pide un portal)

const ITEM = 'saas-invoices';
const TABLE_KEY = 'facturas-personas';
const LEAVES = { toggle: 'tabla::a0', limits: 'tabla::a1', mailGlobal: 'tabla::a2', mailService: 'tabla::a3', mailCaps: 'tabla::a4', waGlobal: 'tabla::a5', waService: 'tabla::a6', waCaps: 'tabla::a7', teamGlobal: 'tabla::a8', qrGlobal: 'tabla::a9', qrDirectory: 'tabla::a10', portalGlobal: 'tabla::a11', portalGuides: 'tabla::a12' };
const MESSAGES = {
    INV_KEY_MISSING: 'No se puede abrir: falta la llave de cifrado (INVOICES_ENC_KEY). Ponla en el servidor y vuelve a intentar.', INV_KEY_BAD: 'No se puede abrir: la llave de cifrado (INVOICES_ENC_KEY) no sirve o no es la que cerró los datos.',
    MAIL_NOT_READY: 'No se puede abrir: todavía falta configurar el correo (proveedor, correo de soporte o revisión de los textos).', MAIL_CAPS: 'Los topes del correo deben ser números enteros dentro del rango permitido.',
    MSG_NOT_READY: 'No se puede abrir: todavía falta configurar los mensajes (proveedor de WhatsApp, correo de soporte o revisión de los textos).', MSG_CAPS: 'Los topes de WhatsApp deben ser números enteros dentro del rango permitido.',
    TEAM_KEY: 'No se puede abrir: falta la llave de cifrado (INVOICES_ENC_KEY) o no sirve.', QR_KEY: 'No se puede abrir: falta la llave de cifrado (INVOICES_ENC_KEY) o no sirve.',
    NOT_FOUND: 'Eso ya no existe.', QR_DIR_NAME: 'Escribe el nombre del comercio (solo el nombre del lugar, nada de datos de personas).', QR_DIR_URL: 'La página debe empezar con https:// y no llevar usuario, clave ni dirección IP.', QR_DIR_WINDOW: 'El plazo debe ser desconocido, el mes de la compra o un número de días entre 1 y 365.', QR_DIR_STATUS: 'Elige si queda por revisar, publicado u oculto.', QR_DIR_EXISTS: 'Ese comercio ya está en el directorio.', QR_DIR_FULL: 'El directorio llegó a su tope.',
    PORTAL_KEY: 'No se puede abrir: falta la llave de cifrado (INVOICES_ENC_KEY) o no sirve.', PORTAL_FIELD: 'Solo se puede guardar la guía: pasos, datos que pide, estado y fecha de revisión.', PORTAL_STEPS: 'Elige de 1 a 12 pasos de la lista; cada uno puede llevar una nota corta.',
    PORTAL_NOTE: 'La nota es una línea corta, sin ligas, correos ni marcas de HTML (y el paso «Otro» necesita su nota).', PORTAL_NEEDS: 'Elige los datos que pide el portal de la lista.', PORTAL_STATUS: 'El estado de la guía debe ser borrador, publicada u oculta.',
    PORTAL_REVIEWED: 'Escribe la fecha en que revisaste el portal (de hoy o antes). Es obligatoria para publicar.', PORTAL_NO_URL: 'El comercio del directorio no tiene página: agrégala primero en «Comercios con SGN».',
    ENABLED: 'Elige si «Facturas para personas» queda abierto o cerrado.', LIMITS: 'Los topes deben ser números enteros dentro del rango permitido.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndInvoicesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endInvoices: inv } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Facturas para personas.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const limitsBody = () => ({ ...inv.getLimits(), maxEntitiesCeil: iv.MAX_ENTITIES_CEIL, maxPerMonthCeil: iv.MAX_MONTH_CEIL, maxRulesCeil: iv.MAX_RULES_CEIL, xmlBytes: iv.XML_MAX_BYTES, pdfBytes: iv.PDF_MAX_BYTES, storageMax: iv.STORAGE_MAX_BYTES });
    // «crypto» va al FINAL (no cambia el orden de lo que ya estaba): solo estado y conteos, jamás la llave ni su huella
    const cryptoBody = () => { const c = inv.cryptoStatus(); return { state: c.state, ready: c.ready, hasOld: c.hasOld, pending: c.pending, errors: c.last.errors }; };
    // pieza 3 (correo, al FINAL): solo si está listo y por qué no (nombres de variables, jamás sus valores), los interruptores, los topes y CONTEOS anónimos; nunca un correo, un comercio ni una persona
    const mailBody = () => {
        const r = inv.mailReadiness(); const av = inv.mailAvailability(); const caps = inv.mailCaps(); const inb = inbox.status(); const lim = inv.MAIL_LIMITS;
        return {
            ready: r.ready, provider: r.provider, support: r.support, textsReviewed: r.textsReviewed, missing: r.missing, secure: r.secure, auth: r.auth, globalOn: inv.mailGlobalOn(), serviceOn: inv.mailServiceOn(), available: av.available, reason: av.reason,
            caps: { ...caps, perPersonCeil: lim.capPersonCeil, globalCeil: lim.capGlobalCeil }, counts: inv.mailAggregate(), consentVersion: tpl.CONSENT_VERSION, reminderDays: tpl.REMINDER_DAYS, maxAttempts: lim.maxAttempts,
            inbound: { built: inb.built, domainSet: inb.domainSet, pattern: `facturas+<ref>@${inb.domainSet ? String(process.env.MAIL_INBOUND_DOMAIN).trim().toLowerCase() : '[POR CONFIRMAR: dominio]'}` },
        };
    };
    // pieza 6 (WhatsApp, al FINAL): lo mismo que el correo; solo «hay proveedor o no», los interruptores, los topes y CONTEOS anónimos; nunca un número, un comercio ni una persona
    const waBody = () => {
        const r = inv.waReadiness(); const av = inv.waAvailability(); const caps = inv.waCaps(); const lim = inv.WA_LIMITS;
        return {
            ready: r.ready, provider: r.provider, testOnly: r.testOnly, support: r.support, textsReviewed: r.textsReviewed, missing: r.missing, globalOn: inv.waGlobalOn(), serviceOn: inv.waServiceOn(), available: av.available, reason: av.reason,
            caps: { ...caps, perPersonCeil: lim.capPersonCeil, globalCeil: lim.capGlobalCeil }, counts: inv.waAggregate(), consentVersion: waTpl.CONSENT_VERSION, reminderDays: waTpl.REMINDER_DAYS, maxAttempts: lim.maxAttempts,
        };
    };
    // pieza 5 (Facturas del equipo, al FINAL): el interruptor global y CONTEOS anónimos (empresas activas, personas invitadas y activas, viáticos compartidos, avisos del mes); nunca una empresa, una persona ni un monto
    const teamBody = () => ({ globalOn: inv.teamGlobalOn(), counts: inv.teamAggregate(), consentVersion: inv.TEAM_CONSENT_VERSION, limits: inv.TEAM_LIMITS });
    // pieza 4 (comercios con SGN, al FINAL): el interruptor global y CONTEOS anónimos (comercios activos y listados, solicitudes por estado, directorio por estado); nunca un comercio, una persona ni un dato fiscal
    const qrBody = () => ({ globalOn: inv.qrGlobalOn(), counts: inv.qrAggregate(), limits: inv.QR_LIMITS });
    // pieza 7 (portales guiados, al FINAL): el interruptor global, CONTEOS anónimos (guías por estado, avisos por tipo) y los catálogos para armar una guía; nunca una persona
    const portalBody = () => ({ globalOn: inv.portalGlobalOn(), counts: inv.portalAggregate(), limits: inv.PORTAL_LIMITS, stepKinds: portalCat.STEP_KINDS, needKeys: portalCat.NEED_KEYS, defaultSteps: portalCat.DEFAULT_STEPS.map((s) => s.kind), defaultNeeds: portalCat.DEFAULT_NEEDS });
    const full = (req) => { const agg = inv.aggregate(); return { enabled: inv.isEnabled(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), limits: limitsBody(), total: agg.total, months: agg.months, crypto: cryptoBody(), mail: mailBody(), wa: waBody(), team: teamBody(), qr: qrBody(), portal: portalBody() }; };

    app.get('/api/admin/invoices', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla
    app.put('/api/admin/invoices/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        // sin llave de cifrado buena no se abre (409): los datos de las personas no se guardan en claro
        if (wanted && !inv.cryptoReady()) return fail(res, inv.cryptoState() === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING', 409);
        const before = inv.isEnabled();
        const after = before === wanted ? before : inv.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-inv-switch', 'Facturas para personas', 'main.invFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ enabled: after });
    });
    // Los topes: razones sociales por persona y gastos por mes (con sus techos fijos)
    app.put('/api/admin/invoices/limits', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'limits')) return noLeaf(res);
        const body = req.body || {};
        const next = {};
        const isInt = (v, max) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
        if (body.maxEntities !== undefined) { if (!isInt(body.maxEntities, iv.MAX_ENTITIES_CEIL)) return fail(res, 'LIMITS'); next.maxEntities = body.maxEntities; }
        if (body.maxPerMonth !== undefined) { if (!isInt(body.maxPerMonth, iv.MAX_MONTH_CEIL)) return fail(res, 'LIMITS'); next.maxPerMonth = body.maxPerMonth; }
        if (body.maxRules !== undefined) { if (!isInt(body.maxRules, iv.MAX_RULES_CEIL)) return fail(res, 'LIMITS'); next.maxRules = body.maxRules; } // pieza 2: reglas de razón social y, por aparte, plazos por persona (se agrega al FINAL: el orden de lo ya guardado no cambia)
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = inv.getLimits();
        const after = inv.setLimits(next);
        if (before.maxEntities !== after.maxEntities) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxEntities', String(before.maxEntities), String(after.maxEntities), 'update');
        if (before.maxPerMonth !== after.maxPerMonth) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxMonth', String(before.maxPerMonth), String(after.maxPerMonth), 'update');
        if (before.maxRules !== after.maxRules) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxRules', String(before.maxRules), String(after.maxRules), 'update');
        noStore(res);
        res.json({ limits: limitsBody() });
    });

    // ---- pieza 3: el correo de Facturas. Los dos interruptores (el global de Mi cartera y el del servicio) están APAGADOS por omisión y no se abren mientras falte el proveedor, el correo de soporte o la revisión de los textos ----
    const switchRoute = (path, which, field, leafKey) => app.put(`/api/admin/invoices/mail/${path}`, requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, leafKey)) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = which === 'global' ? inv.mailGlobalOn() : inv.mailServiceOn();
        if (before !== wanted) {
            const out = inv.mailSetSwitch(which, wanted);
            if (out.error) return res.status(409).json({ code: out.error, message: MESSAGES[out.error] || 'No se pudo completar.', missing: out.missing });
            logSaasChange(req, TABLE_KEY, 'mi-inv-mail', 'Facturas para personas', field, before ? 'Abierto' : 'Cerrado', wanted ? 'Abierto' : 'Cerrado', 'update');
        }
        noStore(res);
        res.json({ mail: mailBody() });
    });
    switchRoute('global', 'global', 'main.invFieldMailGlobal', 'mailGlobal');
    switchRoute('service', 'service', 'main.invFieldMailService', 'mailService');
    // Los topes del correo: solicitudes nuevas por persona y por día, y todo lo que sale por día en total (con techos fijos)
    app.put('/api/admin/invoices/mail/caps', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'mailCaps')) return noLeaf(res);
        const body = req.body || {}; const next = {};
        const isInt = (v, max) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
        const lim = inv.MAIL_LIMITS;
        if (body.perPerson !== undefined) { if (!isInt(body.perPerson, lim.capPersonCeil)) return fail(res, 'MAIL_CAPS'); next.perPerson = body.perPerson; }
        if (body.global !== undefined) { if (!isInt(body.global, lim.capGlobalCeil)) return fail(res, 'MAIL_CAPS'); next.global = body.global; }
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = inv.mailCaps(); const after = inv.mailSetCaps(next);
        if (before.perPerson !== after.perPerson) logSaasChange(req, TABLE_KEY, 'mi-inv-mail', 'Facturas para personas', 'main.invFieldMailCapPerson', String(before.perPerson), String(after.perPerson), 'update');
        if (before.global !== after.global) logSaasChange(req, TABLE_KEY, 'mi-inv-mail', 'Facturas para personas', 'main.invFieldMailCapGlobal', String(before.global), String(after.global), 'update');
        noStore(res);
        res.json({ mail: mailBody() });
    });

    // ---- pieza 6: el WhatsApp de Facturas. Igual que el correo: los dos interruptores nacen APAGADOS y no se abren mientras falte el proveedor de mensajes, el correo de soporte o la revisión de los textos ----
    const waSwitchRoute = (path, which, field, leafKey) => app.put(`/api/admin/invoices/wa/${path}`, requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, leafKey)) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = which === 'global' ? inv.waGlobalOn() : inv.waServiceOn();
        if (before !== wanted) {
            const out = inv.waSetSwitch(which, wanted);
            if (out.error) return res.status(409).json({ code: out.error, message: MESSAGES[out.error] || 'No se pudo completar.', missing: out.missing });
            logSaasChange(req, TABLE_KEY, 'mi-inv-wa', 'Facturas para personas', field, before ? 'Abierto' : 'Cerrado', wanted ? 'Abierto' : 'Cerrado', 'update');
        }
        noStore(res);
        res.json({ wa: waBody() });
    });
    waSwitchRoute('global', 'global', 'main.invFieldWaGlobal', 'waGlobal');
    waSwitchRoute('service', 'service', 'main.invFieldWaService', 'waService');
    // Los topes del WhatsApp: solicitudes nuevas por persona y por día, y todo lo que sale por día en total (con techos fijos)
    app.put('/api/admin/invoices/wa/caps', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'waCaps')) return noLeaf(res);
        const body = req.body || {}; const next = {};
        const isInt = (v, max) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
        const lim = inv.WA_LIMITS;
        if (body.perPerson !== undefined) { if (!isInt(body.perPerson, lim.capPersonCeil)) return fail(res, 'MSG_CAPS'); next.perPerson = body.perPerson; }
        if (body.global !== undefined) { if (!isInt(body.global, lim.capGlobalCeil)) return fail(res, 'MSG_CAPS'); next.global = body.global; }
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = inv.waCaps(); const after = inv.waSetCaps(next);
        if (before.perPerson !== after.perPerson) logSaasChange(req, TABLE_KEY, 'mi-inv-wa', 'Facturas para personas', 'main.invFieldWaCapPerson', String(before.perPerson), String(after.perPerson), 'update');
        if (before.global !== after.global) logSaasChange(req, TABLE_KEY, 'mi-inv-wa', 'Facturas para personas', 'main.invFieldWaCapGlobal', String(before.global), String(after.global), 'update');
        noStore(res);
        res.json({ wa: waBody() });
    });

    // ---- pieza 5: «Facturas del equipo». UN interruptor global (apagado por omisión); además cada EMPRESA tiene que activarlo en su pantalla de Mis clientes. No se abre sin la llave de cifrado. ----
    app.put('/api/admin/invoices/team/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'teamGlobal')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        if (wanted && !inv.cryptoReady()) return fail(res, 'TEAM_KEY', 409);
        const before = inv.teamGlobalOn();
        const after = before === wanted ? before : inv.teamSetGlobal(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-inv-team', 'Facturas para personas', 'main.invFieldTeamGlobal', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ team: teamBody() });
    });

    // ---- pieza 4: «Facturas de tickets» (comercios con SGN). UN interruptor global (apagado por omisión); además cada COMERCIO lo activa en su pantalla de Punto Venta. No se abre sin la llave de cifrado. ----
    app.put('/api/admin/invoices/qr/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'qrGlobal')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        if (wanted && !inv.cryptoReady()) return fail(res, 'QR_KEY', 409);
        const before = inv.qrGlobalOn();
        const after = before === wanted ? before : inv.qrSetGlobal(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-inv-qr', 'Facturas para personas', 'main.invFieldQrGlobal', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ qr: qrBody() });
    });
    // El DIRECTORIO compartido de comercios: SOLO datos públicos del comercio (nombre, página https y plazo). Ver la lista = tener la pantalla; agregar, publicar, ocultar y quitar piden su botón (a10).
    const dirOut = (extra = {}) => ({ items: inv.qrDirList(), qr: qrBody(), ...extra });
    app.get('/api/admin/invoices/qr/directory', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(dirOut());
    });
    app.post('/api/admin/invoices/qr/directory', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'qrDirectory')) return noLeaf(res);
        const read = inv.qrDirRead(req.body, { partial: false });
        if (read.code) return fail(res, read.code);
        const out = inv.qrDirAdd(read.fields, (req.user && (req.user.username || req.user.email)) || '');
        if (out.error) return fail(res, out.error, out.error === 'QR_DIR_EXISTS' || out.error === 'QR_DIR_FULL' ? 409 : 400);
        logSaasChange(req, TABLE_KEY, `mi-inv-qr-dir-${out.entry.id}`, out.entry.name, 'main.invFieldQrDir', '', 'Publicado', 'create');
        noStore(res);
        res.status(201).json(dirOut());
    });
    app.put('/api/admin/invoices/qr/directory/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'qrDirectory')) return noLeaf(res);
        const read = inv.qrDirRead(req.body, { partial: true });
        if (read.code) return fail(res, read.code);
        if (!Object.keys(read.fields).length) return fail(res, 'NOTHING');
        const out = inv.qrDirUpdate(Number(req.params.id) || 0, read.fields, (req.user && (req.user.username || req.user.email)) || '');
        if (out.error) return fail(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'QR_DIR_EXISTS' ? 409 : 400);
        const label = { pending: 'Por revisar', listed: 'Publicado', hidden: 'Oculto' };
        if (out.before.status !== out.entry.status) logSaasChange(req, TABLE_KEY, `mi-inv-qr-dir-${out.entry.id}`, out.entry.name, 'main.invFieldQrDir', label[out.before.status], label[out.entry.status], 'update');
        else logSaasChange(req, TABLE_KEY, `mi-inv-qr-dir-${out.entry.id}`, out.entry.name, 'main.invFieldQrDirData', out.before.name, out.entry.name, 'update');
        noStore(res);
        res.json(dirOut());
    });
    app.delete('/api/admin/invoices/qr/directory/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'qrDirectory')) return noLeaf(res);
        const out = inv.qrDirDelete(Number(req.params.id) || 0);
        if (out.error) return fail(res, out.error, 404);
        logSaasChange(req, TABLE_KEY, `mi-inv-qr-dir-${out.before.id}`, out.before.name, 'main.invFieldQrDir', out.before.status === 'listed' ? 'Publicado' : 'Por revisar', 'Quitado', 'delete');
        noStore(res);
        res.json(dirOut());
    });

    // ---- pieza 7: «Portales guiados». UN interruptor global (apagado por omisión). No se abre sin la llave de cifrado (las rutas de la persona la piden). ----
    app.put('/api/admin/invoices/portal/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'portalGlobal')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        if (wanted && !inv.cryptoReady()) return fail(res, 'PORTAL_KEY', 409);
        const before = inv.portalGlobalOn();
        const after = before === wanted ? before : inv.portalSetGlobal(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-inv-portal', 'Facturas para personas', 'main.invFieldPortalGlobal', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ portal: portalBody() });
    });
    // Las GUÍAS: un renglón por comercio del directorio, con su guía (si ya tiene) y cuántas personas avisaron «algo no coincide». Ver = tener la pantalla; guardar y quitar piden su botón (a12).
    const guidesOut = () => ({ items: inv.portalAdminList(), portal: portalBody() });
    app.get('/api/admin/invoices/portal/guides', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(guidesOut());
    });
    app.put('/api/admin/invoices/portal/guides/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'portalGuides')) return noLeaf(res);
        const read = inv.portalReadGuide(req.body);
        if (read.code) return fail(res, read.code);
        if (!Object.keys(read.fields).length) return fail(res, 'NOTHING');
        const out = inv.portalSaveGuide(Number(req.params.id) || 0, read.fields, (req.user && (req.user.username || req.user.email)) || '');
        if (out.error) return fail(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'PORTAL_NO_URL' ? 409 : 400);
        const label = { draft: 'Borrador', published: 'Publicada', hidden: 'Oculta' };
        const sum = (g) => (g ? `${g.steps.length} pasos · revisada ${g.reviewedOn || '—'}` : '');
        if (!out.before) logSaasChange(req, TABLE_KEY, `mi-inv-portal-${Number(req.params.id) || 0}`, out.name, 'main.invFieldPortalGuide', '', label[out.guide.status], 'create');
        else if (out.before.status !== out.guide.status) logSaasChange(req, TABLE_KEY, `mi-inv-portal-${Number(req.params.id) || 0}`, out.name, 'main.invFieldPortalGuide', label[out.before.status], label[out.guide.status], 'update');
        else logSaasChange(req, TABLE_KEY, `mi-inv-portal-${Number(req.params.id) || 0}`, out.name, 'main.invFieldPortalGuideData', sum(out.before), sum(out.guide), 'update');
        noStore(res);
        res.json(guidesOut());
    });
    app.delete('/api/admin/invoices/portal/guides/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'portalGuides')) return noLeaf(res);
        const out = inv.portalDeleteGuide(Number(req.params.id) || 0);
        if (out.error) return fail(res, out.error, 404);
        logSaasChange(req, TABLE_KEY, `mi-inv-portal-${Number(req.params.id) || 0}`, out.name, 'main.invFieldPortalGuide', { draft: 'Borrador', published: 'Publicada', hidden: 'Oculta' }[out.before.status], 'Quitada', 'delete');
        noStore(res);
        res.json(guidesOut());
    });

    return { hasScreen, TABLE_KEY };
};
