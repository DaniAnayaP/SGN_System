'use strict';
// ---------------------------------------------------------------------------
// FECHAS CELEBRES COMO UN ESTILO + FRASE DEL DÍA · las rutas (Daniel, 2026-12-21). Las reglas y las tablas están en endCelebrationDb.js. Sesión del sistema (requireAuth): las usan la Web y, para los mismos
// interruptores, la App 1. Todas aceptan `d` (la fecha de HOY en el equipo de la persona, «AAAA-MM-DD»; el servidor solo la acepta si está a un día de la de México) y `lang` (es|en).
//
//   GET    /api/celebration/state        →  { today, enabled, celebration, view, next, dates, flags, phrase }  lo que la Web pide al abrir cualquier pantalla: ¿qué fecha viste hoy el sistema?, la lista de fechas para el menú
//                                           «Estilo», los interruptores de la persona y de su negocio (con el motivo si algo está bloqueado) y la frase del día. Entra CUALQUIER cuenta con sesión: el interruptor del
//                                           administrador del negocio (y el de cada persona) reemplaza aquí la regla «todo por el árbol» (decisión de Daniel); lo que importa del árbol es la pantalla del administrador.
//   PUT    /api/celebration/prefs        →  { stylesOn?: bool, phraseOn?: bool }  los dos interruptores de la persona («Vestir el sistema en cada fecha celebre» y «Frase del día en Inicio»). Si su administrador lo apagó o decidió
//                                           por todos, contesta 403 {code:'LOCKED'} aunque el botón ya salga bloqueado.
//   POST   /api/celebration/phrase/hide  →  { d }  «Ocultar hoy»: la frase de hoy no se vuelve a mostrar a esta persona ese día.   DELETE: la vuelve a mostrar.
//   GET    /api/celebration/admin        →  { today, settings, dates, canEdit }  la pantalla «Fechas y frases» (administrador del negocio o quien tenga su hoja).
//   PUT    /api/celebration/admin        →  { stylesOn, phraseOn, userChoice, brandMode, offKeys }  guarda y deja cada cambio en el Registro de cambios.
//   GET    /api/celebration/admin/changes → { changes }  el Registro de cambios de la pantalla (del más nuevo al más viejo).
// El servidor rechaza lo del administrador aunque el botón esté bloqueado (`adminGate(req)` la arma server.js: administrador del cliente o la hoja del Árbol Maestro). El equipo de SGN (sin negocio) no tiene esta pantalla.
// ---------------------------------------------------------------------------
const { todayOf: acceptedToday } = require('./endDatesDb');
const TABLE_KEY = 'celebration-settings';
const STATUS_OF = { FORBIDDEN: 403, LOCKED: 403, FIELD: 400, DAY: 400 };

module.exports = function registerEndCelebrationRoutes(app, deps) {
    const { requireAuth, rateLimit, endCelebration: store, adminGate, logTableChange, getTableChanges, changedByLabel } = deps;
    const readLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `cr${req.user.sub}` });
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `cw${req.user.sub}` });
    const bad = (res, code) => res.status(STATUS_OF[code] || 400).json({ code });
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    const bodyOf = (req) => (req.body && typeof req.body === 'object' ? req.body : {});
    const dayOf = (req) => q(req, 'd') || (typeof bodyOf(req).d === 'string' ? bodyOf(req).d : '');
    const langOf = (req) => q(req, 'lang') || (typeof bodyOf(req).lang === 'string' ? bodyOf(req).lang : '');
    const userOf = (req) => ({ sub: req.user.sub, clientId: req.user.clientId || null });
    const gate = (req, res, next) => (adminGate(req) ? next() : res.status(403).json({ code: 'FORBIDDEN' }));
    const stateOf = (req) => store.stateFor(userOf(req), dayOf(req), langOf(req));
    // el día que se oculta es SIEMPRE el «hoy» que el servidor acepta (nunca un día cualquiera que mande el navegador)
    const todayOf = (req) => acceptedToday(dayOf(req));

    app.get('/api/celebration/state', requireAuth, readLimiter, (req, res) => res.json(stateOf(req)));

    app.put('/api/celebration/prefs', requireAuth, writeLimiter, (req, res) => {
        const b = bodyOf(req);
        const hasStyles = b.stylesOn !== undefined;
        const hasPhrase = b.phraseOn !== undefined;
        if (!hasStyles && !hasPhrase) return bad(res, 'FIELD');
        if ((hasStyles && typeof b.stylesOn !== 'boolean') || (hasPhrase && typeof b.phraseOn !== 'boolean')) return bad(res, 'FIELD');
        const dec = store.decisions(userOf(req));
        if ((hasStyles && dec.stylesLock) || (hasPhrase && dec.phraseLock)) return bad(res, 'LOCKED');
        if (hasStyles) store.setStylesOn(req.user.sub, b.stylesOn);
        if (hasPhrase) store.setPhraseOn(req.user.sub, b.phraseOn);
        res.json({ ok: true, ...stateOf(req) });
    });

    app.post('/api/celebration/phrase/hide', requireAuth, writeLimiter, (req, res) => {
        store.hidePhrase(req.user.sub, todayOf(req));
        res.json({ ok: true, ...stateOf(req) });
    });
    app.delete('/api/celebration/phrase/hide', requireAuth, writeLimiter, (req, res) => {
        store.showPhrase(req.user.sub, todayOf(req));
        res.json({ ok: true, ...stateOf(req) });
    });

    // ---------- la pantalla del administrador ----------
    app.get('/api/celebration/admin', requireAuth, readLimiter, gate, (req, res) => {
        res.json({ ...store.adminView(req.user.clientId, dayOf(req), langOf(req)), canEdit: true });
    });
    app.put('/api/celebration/admin', requireAuth, writeLimiter, gate, (req, res) => {
        const read = store.readSettingsInput(req.body, store.settingsOf(req.user.clientId));
        if (read.error) return bad(res, read.error);
        const out = store.saveSettings(req.user.clientId, read.value, changedByLabel(req));
        out.changes.forEach((c) => logTableChange({
            clientId: req.user.clientId, tableKey: TABLE_KEY, recordId: req.user.clientId, recordLabel: 'celebration', action: 'update',
            fieldKey: `business.celField_${c.field}`, oldValue: c.oldValue, newValue: c.newValue, changedBy: changedByLabel(req),
        }));
        res.json({ ok: true, ...store.adminView(req.user.clientId, dayOf(req), langOf(req)), canEdit: true, changed: out.changes.length });
    });
    app.get('/api/celebration/admin/changes', requireAuth, readLimiter, gate, (req, res) => {
        res.json({ changes: getTableChanges(req.user.clientId, TABLE_KEY, req.user.clientId) });
    });
};
