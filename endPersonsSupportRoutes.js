'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pulido (Daniel, 2026-12-12, «Sí a las recomendaciones»): PIN PERDIDO. Lo restablece SOLO el equipo de soporte de SGN desde su pantalla de SaaS «Soporte de Mi cartera»
// (Admin-SoporteMiCartera.html); NUNCA el administrador de un negocio ni nadie de una compañía: la cuenta es de la persona y guarda sus finanzas. server.js solo llama a esta función (una línea).
//
//   Flujo: soporte busca a la persona por su celular (se le enseña ENMASCARADO: ••••1234, más el nombre para que verifique su identidad) → marca la casilla OBLIGATORIA «Verifiqué su identidad» →
//   el sistema genera un PIN TEMPORAL de 6 números, de un solo uso, que vence en 24 horas, y se lo muestra a soporte UNA vez. En la base solo queda su hash. La persona entra con él (endPersonsRoutes.js /login)
//   y la página la obliga a elegir un PIN nuevo antes de usar nada. Al restablecer se cierran TODAS sus sesiones (las suyas y las que /mi abrió hacia negocios) y se limpia su bloqueo por intentos.
//   Queda un renglón en el historial de la pantalla (quién de soporte, a qué persona —su id, nunca el PIN—, cuándo) y en «Historial de cambios». El PIN nunca se escribe en bitácoras, historial ni errores.
//   Límites: 10 restablecimientos por hora por agente, 30 por hora por IP, 3 por día por persona y 30 búsquedas cada 10 minutos por agente.
//   Permisos (árbol de Equipo SaaS): ver la pantalla = cualquier hoja de «Soporte de Mi cartera»; buscar y restablecer = «Restablecer el PIN de una persona» (tabla::a0). Por omisión solo admin_saas.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ep = require('./endPersons');
const { getTransport } = require('./endVerifyTransport');

const ITEM = 'saas-wallet-support';
const LEAVES = { reset: 'tabla::a0', verify: 'tabla::a1' }; // los botones de la tabla por su posición (SaasAdminCatalog.js): no cambiar el orden; lo nuevo va al final. a1 = abrir o cerrar la verificación del celular
const TABLE_KEY = 'soporte-mi-cartera';
const MESSAGES = {
    PHONE: 'Escribe el celular completo de la persona, solo números (de 8 a 15 dígitos).', IDENTITY: 'Marca que verificaste la identidad de la persona.', NOT_FOUND: 'No se pudo completar. Revisa los datos.',
    TOO_MANY_RESETS: 'A esta persona ya se le restableció el PIN 3 veces en las últimas 24 horas. Espera o revisa el caso con un administrador.', RATE_LIMIT: 'Demasiados intentos. Espera un momento.',
    FORBIDDEN: 'No tienes permiso para restablecer el PIN de Mi cartera.', VERIFY_FORBIDDEN: 'No tienes permiso para abrir o cerrar la verificación del celular.', VERIFY_ENABLED: 'Elige si la verificación del celular queda abierta o cerrada.', NO_ACCESS: 'No tienes acceso al Soporte de Mi cartera.',
};

module.exports = function registerEndPersonsSupportRoutes(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, endPersons: store, hashPassword, hasSaasGrant, getSaasUserGrants, logSaasChange, changedByLabel, endVerify: verify } = deps;
    const logAct = deps.endActivity ? deps.endActivity.logEvent : () => false; // Actividad de la persona: anota «soporte restableció tu PIN» (sin el nombre del agente ni el PIN)
    const limiter = (windowMs, max, keyOf) => rateLimit({
        windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: MESSAGES.RATE_LIMIT }, ...(keyOf ? { keyGenerator: keyOf } : {}),
    });
    const lookupLimiter = limiter(10 * 60 * 1000, 30, (req) => `a${req.user.sub}`);
    const resetAgentLimiter = limiter(60 * 60 * 1000, 10, (req) => `a${req.user.sub}`);
    const resetIpLimiter = limiter(60 * 60 * 1000, 30);
    const switchLimiter = limiter(10 * 60 * 1000, 30, (req) => `a${req.user.sub}`);
    const noStore = (res) => res.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const canReset = (req) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES.reset);
    const canVerifySwitch = (req) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES.verify);
    // La verificación del celular como la ve el equipo de SGN: el interruptor, si hay proveedor de mensajes y TOTALES anónimos (nunca quién ni qué celular)
    const verifyBody = (req) => { const tr = getTransport(); return { enabled: verify.isEnabled(), canToggle: canVerifySwitch(req), provider: { name: tr.name, ready: !!tr.ready, testOnly: !!tr.testOnly }, totals: verify.totals() }; };
    const bad = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || '' });

    // Lo que se le enseña a soporte de un restablecimiento: NUNCA el PIN ni su hash (ni siquiera el celular completo)
    const resetRow = (r) => ({ id: r.id, personId: r.personId, state: ep.resetState(r), agent: r.agentLabel, createdAt: r.createdAt, expiresAt: r.expiresAt, usedAt: r.usedAt, closedAt: r.closedAt });

    app.get('/api/admin/wallet-support', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return bad(res, 'NO_ACCESS', 403);
        noStore(res);
        res.json({ canReset: canReset(req), hours: ep.TEMP_PIN_HOURS, perDay: ep.RESETS_PER_PERSON_PER_DAY, resets: store.listPinResets(200).map(resetRow), verify: verifyBody(req) });
    });

    // El interruptor global «Verificación del celular» (apagado por omisión): queda en el historial de la pantalla. Abrirlo SIN proveedor se permite, pero nadie puede verificar y Préstamos queda bloqueado (la pantalla lo avisa antes).
    app.put('/api/admin/wallet-support/verify', requireAuth, requireAdmin, switchLimiter, (req, res) => {
        if (!hasScreen(req)) return bad(res, 'NO_ACCESS', 403);
        if (!canVerifySwitch(req)) return bad(res, 'VERIFY_FORBIDDEN', 403);
        noStore(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return bad(res, 'VERIFY_ENABLED');
        const before = verify.isEnabled();
        const after = before === wanted ? before : verify.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'verify-switch', 'Verificación del celular', 'main.walletSupportFieldVerify', before ? 'Abierta' : 'Cerrada', after ? 'Abierta' : 'Cerrada', 'update');
        res.json({ verify: verifyBody(req) });
    });

    // Buscar a la persona por su celular completo (no hay lista ni búsqueda parcial: soporte ya conoce el número). Si no existe, solo dice que no hay.
    app.post('/api/admin/wallet-support/lookup', requireAuth, requireAdmin, lookupLimiter, (req, res) => {
        if (!canReset(req)) return bad(res, 'FORBIDDEN', 403);
        noStore(res);
        const raw = (req.body || {}).phone;
        const phone = ec.cleanPhone(typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '');
        if (!ec.validPhone(phone)) return bad(res, 'PHONE');
        const person = store.findByPhone(phone);
        if (!person) return res.json({ found: false });
        const pending = store.getPendingReset(person.id);
        res.json({
            found: true,
            person: { id: person.id, name: person.name, phoneMasked: ep.maskPhone(person.phone), createdAt: person.createdAt, lastLoginAt: person.lastLoginAt || '', services: store.listLinks(person.id).length, locked: store.isLocked(person), mustChangePin: !!person.mustChangePin },
            pending: pending ? resetRow(pending) : null, resetsLast24h: store.countRecentResets(person.id, 24 * 3600 * 1000),
        });
    });

    // Restablecer: genera el PIN temporal y lo entrega UNA vez en esta respuesta
    app.post('/api/admin/wallet-support/reset', requireAuth, requireAdmin, resetAgentLimiter, resetIpLimiter, async (req, res) => {
        if (!canReset(req)) return bad(res, 'FORBIDDEN', 403);
        noStore(res);
        const body = req.body || {};
        if (body.identityChecked !== true) return bad(res, 'IDENTITY');
        const id = Number.isInteger(body.personId) ? body.personId : (/^\d{1,12}$/.test(String(body.personId)) ? Number(body.personId) : 0);
        const person = id ? store.getPerson(id) : null;
        if (!person) return bad(res, 'NOT_FOUND', 404);
        if (store.countRecentResets(person.id, 24 * 3600 * 1000) >= ep.RESETS_PER_PERSON_PER_DAY) return bad(res, 'TOO_MANY_RESETS', 429);
        const tempPin = ep.generateTempPin();
        const reset = store.createPinReset(person.id, { tempHash: await hashPassword(tempPin), agentId: req.user.sub, agentLabel: changedByLabel(req) });
        // el renglón de historial lleva a quién (su id), quién de soporte y cuándo; el PIN no va en ningún lado
        logSaasChange(req, TABLE_KEY, reset.id, `Persona #${person.id}`, 'main.walletSupportFieldReset', '', ep.TEMP_PIN_HOURS + ' h', 'create');
        logAct(person.id, 'pin_reset_support');
        res.status(201).json({ pin: tempPin, expiresAt: reset.expiresAt, hours: ep.TEMP_PIN_HOURS, reset: resetRow(reset), person: { id: person.id, name: person.name, phoneMasked: ep.maskPhone(person.phone) } });
    });

    return { hasScreen, TABLE_KEY, ITEM };
};
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
module.exports.TABLE_KEY = TABLE_KEY;
