'use strict';
// ---------------------------------------------------------------------------
// CHECADOR (Daniel, 2026-12-22). Las rutas del EQUIPO DE SGN (/api/admin/checador*) del interruptor global «Checador» (Admin-Checador.html, grupo UMBRAL). server.js las registra con UNA llamada.
// Las rutas del negocio (RH › Checador, Mi checador) viven en endChecadorRoutes.js y las de la persona (Umbral) en endChecadorPersonRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Checador» (saas-checador) en el árbol de Equipo SaaS; el administrador principal siempre. La acción pide SU hoja (tabla::a0, abrir o cerrar); el servidor la revisa aunque la pantalla
//     ya la enseñe bloqueada. Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · ABRIR exige la llave de cifrado (CHECADOR_ENC_KEY) buena en el servidor: sin ella no se abre (409). Cerrar siempre se puede. Nace CERRADO.
//   · El Checador PERSONAL de la persona en Umbral (Daniel, 2026-12-22) tiene su PROPIO interruptor (system_state.chk_personal_enabled, cerrado de fábrica) con su propio botón del árbol (tabla::a1); mismas reglas (abrir pide llave buena, cerrar siempre se puede).
//   · Los AVISOS DE OLVIDO del Checador personal (Daniel, 2026-12-22, paso 4: «¿Sigues trabajando?», «¿Ya checaste hoy?», descanso y tiempo extra al teléfono) tienen su PROPIO interruptor general (system_state.chk_personal_reminders_enabled, cerrado de fábrica; botón del árbol tabla::a3). Aun abierto, solo le llegan a quien los prendió en su Mi jornada y puso un nivel en Notificaciones. No usa la llave de cifrado.
//   · La FOTO AL CHECAR de los grupos (Daniel, 2026-12-29) tiene su propio interruptor (system_state.chk_team_photo_enabled, cerrado de fábrica; botón del árbol tabla::a4). Pide la llave de cifrado; además hace falta abierto el Checador de equipo. [POR CONFIRMAR con el abogado antes de abrirlo]
//   · El equipo solo ve CONTEOS (checadas, lugares, turnos, solicitudes); jamás una persona, un negocio, una hora ni una ubicación. Toda acción queda en el historial de su tabla (checador-saas).
// ---------------------------------------------------------------------------
const ITEM = 'saas-checador';
const TABLE_KEY = 'checador-saas';
const LEAVES = { toggle: 'tabla::a0', togglePersonal: 'tabla::a1', toggleTeam: 'tabla::a2', toggleReminders: 'tabla::a3', togglePhoto: 'tabla::a4' };
const MESSAGES = {
    ENABLED: 'Elige si «Checador» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.',
    CHK_KEY_MISSING: 'No se pudo abrir: falta la llave de cifrado en el servidor (se llama CHECADOR_ENC_KEY). Hay que ponerla y volver a intentar.',
    CHK_KEY_BAD: 'No se pudo abrir: la llave de cifrado que hay no sirve; debe ser de 32 bytes en base64. Hay que cambiarla en el servidor.',
};

module.exports = function registerEndChecadorAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endChecador: chk, endChecadorPersonal: chkp, endChecadorTeam: chkt } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const keyCode = () => (chk.cryptoState() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING');
    const full = (req) => ({ enabled: chk.isEnabled(), personalEnabled: chkp ? chkp.isEnabled() : false, remindersEnabled: chkp ? chkp.remindersOn() : false, teamEnabled: chkt ? chkt.isEnabled() : false, photoEnabled: chkt ? chkt.photos.switchOn() : false, keyReady: chk.cryptoReady(), keyState: chk.cryptoState(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), total: chk.aggregate() });

    app.get('/api/admin/checador', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (cerrado por omisión): queda en el historial de la tabla
    app.put('/api/admin/checador/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'toggle')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        if (wanted && !chk.cryptoReady()) { const code = keyCode(); return res.status(409).json({ code, message: MESSAGES[code] }); }
        const before = chk.isEnabled();
        const after = before === wanted ? before : chk.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch', 'Checador', 'main.checadorFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    // El interruptor global del Checador PERSONAL de Umbral (cerrado por omisión): su propio botón del árbol (tabla::a1) y su propia línea en el historial
    app.put('/api/admin/checador/personal-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!chkp) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'togglePersonal')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        if (wanted && !chk.cryptoReady()) { const code = keyCode(); return res.status(409).json({ code, message: MESSAGES[code] }); }
        const before = chkp.isEnabled();
        const after = before === wanted ? before : chkp.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch-personal', 'Checador personal', 'main.checadorFieldSwitchPersonal', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ personalEnabled: after });
    });
    // El interruptor general de los AVISOS DE OLVIDO de Umbral (cerrado por omisión): su propio botón del árbol (tabla::a3) y su propia línea en el historial. No toca datos cifrados: no pide la llave
    app.put('/api/admin/checador/reminders-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!chkp) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'toggleReminders')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        const before = chkp.remindersOn();
        const after = before === wanted ? before : chkp.setRemindersOn(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch-reminders', 'Avisos de olvido del Checador', 'main.checadorFieldSwitchReminders', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ remindersEnabled: after });
    });
    // El interruptor global del Checador «MI EQUIPO» (grupos de checadas de una persona con su equipo; cerrado por omisión): su propio botón del árbol (tabla::a2) y su propia línea en el historial
    app.put('/api/admin/checador/team-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!chkt) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'toggleTeam')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        if (wanted && !chk.cryptoReady()) { const code = keyCode(); return res.status(409).json({ code, message: MESSAGES[code] }); }
        const before = chkt.isEnabled();
        const after = before === wanted ? before : chkt.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch-team', 'Checador de equipo', 'main.checadorFieldSwitchTeam', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ teamEnabled: after });
    });
    // La FOTO AL CHECAR de los grupos (cerrada por omisión): su propio botón del árbol (tabla::a4) y su propia línea en el historial
    app.put('/api/admin/checador/photo-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!chkt) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'togglePhoto')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        if (wanted && !chk.cryptoReady()) { const code = keyCode(); return res.status(409).json({ code, message: MESSAGES[code] }); }
        const before = chkt.photos.switchOn();
        const after = before === wanted ? before : chkt.photos.setSwitch(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch-photo', 'Foto al checar del equipo', 'main.checadorFieldSwitchPhoto', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ photoEnabled: after });
    });
    app.use('/api/admin/checador', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[checador] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
