'use strict';
// ---------------------------------------------------------------------------
// «Mi perfil» · «Sobre mí» (Perfil único, Daniel 2026-12-20): las rutas de lo que la persona cuenta de sí misma. endPersonsRoutes.js lo registra con UNA llamada y le pasa su sesión de persona.
//   Todas piden la sesión de persona (la misma de /api/public/mi) y SOLO leen y escriben la fila de ESA persona: ninguna ruta de negocio ni de administración lo toca.
//   GET    /api/public/mi/about          lo suyo completo + el catálogo (etapas, gustos, topes)
//   PUT    /api/public/mi/about          guarda solo las claves que lleguen (ya validadas); '' o [] vacían
//   GET    /api/public/mi/about/export   descargar lo suyo (JSON); se puede SIEMPRE con sesión
//   DELETE /api/public/mi/about          borrar todo lo suyo de «Sobre mí» (pide el PIN, igual que en Notas); se puede SIEMPRE con sesión
// «Usar mi perfil para recomendarme cosas» (recoOptIn) vive aquí y está APAGADO de inicio. Todavía no hay motor de recomendaciones: solo captura y privacidad.
// ---------------------------------------------------------------------------
const epa = require('./endPersonAbout');

module.exports = function registerEndPersonAboutRoutes(app, deps) {
    const { rateLimit, endPersonAbout: store, endActivityPrefs: actPrefs, endPriority: prioMarks, endSoon: soon, withPerson, secure, persons, verifyPassword } = deps;
    // Guardar: 60 por cada 15 minutos por persona (se guarda al ir llenando). Borrar con PIN: 10 por cada 15 minutos (el PIN no se puede adivinar a golpes)
    const saveLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `ab${req.mi.person.id}` });
    const eraseLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `abx${req.mi.person.id}` });
    const readLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `abr${req.mi.person.id}` });
    const bad = (res, code, status) => res.status(status || 400).json({ code });
    const body = (a) => (a ? { birthDate: a.birthDate, lifeStage: a.lifeStage, occupation: a.occupation, city: a.city, state: a.state, tastes: a.tastes, recoOptIn: a.recoOptIn } : null);
    const catalog = () => ({ lifeStages: epa.LIFE_STAGES, tastes: epa.TASTES, limits: epa.LIMITS });

    // Lo que /me le cuenta a SU pantalla (chico, solo de ella): si hay datos, si el interruptor está prendido y si lo básico (etapa de vida y al menos un gusto) ya está
    const meSummary = (person) => {
        const a = store.get(person.id);
        return { hasData: !!(a && (a.birthDate || a.lifeStage || a.occupation || a.city || a.state || a.tastes.length)), optIn: !!(a && a.recoOptIn), ready: !!(a && a.lifeStage && a.tastes.length), lifeStage: a ? a.lifeStage : '', tastes: a ? a.tastes : [], recCustom: !!(actPrefs && actPrefs.effective(person.id).custom) }; // recCustom: eligió algo en «Actividad recurrente» (también se descarga y se borra desde aquí)
    };

    app.get('/api/public/mi/about', secure, withPerson, readLimiter, (req, res) => res.json({ about: body(store.get(req.mi.person.id)), ...catalog() }));
    app.put('/api/public/mi/about', secure, withPerson, saveLimiter, (req, res) => {
        const read = epa.readAbout(req.body);
        if (read.code) return bad(res, read.code);
        const saved = store.save(req.mi.person.id, read.fields);
        if (deps.logAct) deps.logAct(req.mi.person.id, 'profile_about'); // Actividad: «cambiaste Sobre mí» (nunca lo que dice)
        res.json({ about: body(saved), summary: meSummary(req.mi.person) });
    });
    app.get('/api/public/mi/about/export', secure, withPerson, readLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'about-me' : 'sobre-mi'}.json"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(JSON.stringify({ exportedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), ...store.exportAll(req.mi.person.id), ...(actPrefs ? actPrefs.exportAll(req.mi.person.id) : {}), ...(prioMarks ? prioMarks.exportAll(req.mi.person.id) : {}), ...(soon ? soon.exportAll(req.mi.person.id) : {}) }, null, 2));
    });
    app.delete('/api/public/mi/about', secure, withPerson, eraseLimiter, async (req, res) => {
        const pin = typeof (req.body || {}).pin === 'string' ? req.body.pin : '';
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return res.status(429).json({ code: 'LOCKED', until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        store.erase(person.id);
        if (actPrefs) actPrefs.erase(person.id); // «Actividad recurrente» también es de Mi perfil: se borra junto
        if (prioMarks) prioMarks.erase(person.id); // y lo que eligió con el «⋮» en el Inicio (importancia de cada renglón)
        if (soon) soon.erase(person.id); // los «Avísame cuando esté» de Próximamente también son suyos: se borran junto
        res.json({ ok: true });
    });

    return { meSummary };
};
