'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, pieza 1. Las rutas del EQUIPO DE SGN (/api/admin/connect*) de la pantalla «Conecta» (Admin-Conecta.html, grupo UMBRAL). server.js las registra con UNA llamada.
// Las rutas de la persona (la app /mi) viven en endConnectRoutes.js y las del negocio (Mis clientes) en endConnectBusinessRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Conecta» (saas-connect) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Conecta»; tabla::a1 definir el TOPE de comunicados por mes y por negocio (pieza 2; sin cifra por omisión: no se inventó ninguna). Lo nuevo va al final. NACE CERRADO: cerrado, el servicio sale «Próximamente» en Servicios de la App 2.
//   · ABRIR exige la llave de cifrado (CONNECT_ENC_KEY) buena en el servidor: sin ella no se abre (409) para no dejar a la gente con un servicio que contesta error. Cerrar siempre se puede.
//   · Lo único que el equipo ve es un AGREGADO ANÓNIMO por mes (cuántas conversaciones empezaron y cuántos mensajes se mandaron); jamás qué persona, qué negocio ni qué texto.
//   · Toda acción queda en el historial de su tabla (conecta-mi-cartera).
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const ITEM = 'saas-connect';
const TABLE_KEY = 'conecta-mi-cartera';
const REPORTS_KEY = 'conecta-reportes'; // lote 3: la tabla de reportes de «Bloquear y reportar» (apartado «reportes»; su hoja va por posición en SaasAdminCatalog.js)
const LEAVES = { toggle: 'tabla::a0', cap: 'tabla::a1', handle: 'reportes::a0' };
const MESSAGES = {
    ENABLED: 'Elige si «Conecta» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.',
    CONN_KEY_MISSING: 'No se puede abrir: falta la llave de cifrado (CONNECT_ENC_KEY). Ponla en el servidor y vuelve a intentar.',
    CONN_KEY_BAD: 'No se puede abrir: la llave de cifrado (CONNECT_ENC_KEY) no sirve. Debe ser de 32 bytes en base64.',
    CAP: 'El tope debe ser un número entero de 1 a 1000, o vacío para dejarlo sin tope.',
    HANDLED: 'Elige si el reporte queda atendido o pendiente.', REPORT_NOT_FOUND: 'Ese reporte ya no existe.',
};

module.exports = function registerEndConnectAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endConnect: cx } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Conecta.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const keyCode = () => (cx.cryptoState() === 'bad' ? 'CONN_KEY_BAD' : 'CONN_KEY_MISSING');
    // Solo conteos: ni una persona, ni un negocio, ni un texto
    const full = (req) => { const agg = cx.aggregate(); return { enabled: cx.isEnabled(), peopleEnabled: cx.peopleSwitchOn(), annCap: cx.annCap(), keyReady: cx.cryptoReady(), keyState: cx.cryptoState(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), total: agg.total, months: agg.months, reports: cx.reportCounts() }; };

    app.get('/api/admin/connect', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (cerrado por omisión): queda en el historial de la tabla
    app.put('/api/admin/connect/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        if (wanted && !cx.cryptoReady()) return fail(res, keyCode(), 409);
        const before = cx.isEnabled();
        const after = before === wanted ? before : cx.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-connect-switch', 'Conecta', 'main.connectFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    // Lote 4 · el interruptor del chat de PERSONAS con personas (pieza 8): aparte del de Conecta, cerrado por omisión («persona con persona al final, después del abogado»). Usa la MISMA hoja de abrir/cerrar (tabla::a0) para no mover el catálogo. Queda en el historial de la tabla.
    app.put('/api/admin/connect/people-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        if (wanted && !cx.cryptoReady()) return fail(res, keyCode(), 409);
        const before = cx.peopleSwitchOn();
        const after = before === wanted ? before : cx.setPeopleEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-connect-people-switch', 'Conecta', 'main.connectFieldPeopleSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ peopleEnabled: after });
    });
    // El tope de comunicados por mes y por negocio (pieza 2): { cap: número | null } (null = sin tope). Queda en el historial de la tabla. Sin cifra por omisión.
    app.put('/api/admin/connect/ann-cap', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'cap')) return noLeaf(res);
        const read = cn.readCap((req.body || {}).cap);
        if (read.code) return fail(res, 'CAP');
        const before = cx.annCap();
        const after = before === read.cap ? before : cx.setAnnCap(read.cap);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-connect-ann-cap', 'Conecta', 'main.connectFieldAnnCap', before ? String(before) : 'Sin tope', after ? String(after) : 'Sin tope', 'update');
        noStore(res);
        return res.json({ annCap: after });
    });
    // Lote 3 · los REPORTES de «Bloquear y reportar»: fecha, negocio, motivo y la nota (si la hubo). NUNCA quién reportó (la tabla ni siquiera lo guarda en esta lista). Solo se pueden marcar atendidos.
    app.get('/api/admin/connect/reports', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json({ reports: cx.listReports(), counts: cx.reportCounts(), can: { handle: can(req, 'handle') } });
    });
    app.put('/api/admin/connect/reports/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'handle')) return noLeaf(res);
        const wanted = (req.body || {}).handled;
        if (typeof wanted !== 'boolean') return fail(res, 'HANDLED');
        const id = /^\d{1,12}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
        const before = id ? cx.getReport(id) : null;
        if (!before) return fail(res, 'REPORT_NOT_FOUND', 404);
        const after = before.handled === wanted ? before : cx.setReportHandled(id, wanted, String(req.user.name || req.user.email || '').slice(0, 80));
        if (before.handled !== wanted) logSaasChange(req, REPORTS_KEY, String(id), `Reporte #${id}`, 'main.connectReportHandled', before.handled ? 'Atendido' : 'Pendiente', wanted ? 'Atendido' : 'Pendiente', 'update');
        noStore(res);
        return res.json({ report: after, counts: cx.reportCounts() });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/connect', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[conecta] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
