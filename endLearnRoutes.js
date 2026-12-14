'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3. Las rutas de la PERSONA (/api/public/mi/learn/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas del negocio (donde publica sus videos y guías) viven en endLearnBusinessRoutes.js y las del equipo de SGN en endLearnAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · UN interruptor global «Aprender» (apagado por omisión). Apagado, TODAS estas rutas contestan 403 LEARN_OFF y /me dice learn.visible = false (la app ni pinta la pestaña: sin parpadeo).
//   · Toda ruta exige la sesión de la persona. Solo ve lo de los negocios a los que está LIGADA y que siguen disponibles (mismo criterio que «Mis servicios»); un video de otro negocio, oculto o que ya no existe
//     contesta igual (404): nada se adivina por número. Si la persona deja el negocio o el negocio ya no tiene el servicio, deja de verlo al instante.
//   · «Visto» lo marca la propia persona (idempotente) y es suyo: el negocio recibe solo CUÁNTAS personas lo vieron; SGN, totales anónimos por mes. Nada de «recomendado para ti» ni de cruzar con Finanzas.
//   · SGN no guarda videos ni PDF: la persona recibe los ENLACES (ya revisados al guardarlos) y la app los abre en una pestaña nueva, sin incrustar nada.
//   · Los errores salen como códigos; la página los escribe en su idioma. Las respuestas no se guardan en caché (secure).
// ---------------------------------------------------------------------------
const el = require('./endLearn');

module.exports = function registerEndLearnRoutes(app, deps) {
    const { rateLimit, endLearn: learn, endPersons: store, ecApi, withPerson, secure, pageLimiter } = deps;
    const smallLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const bad = (res, code, status) => res.status(status).json({ code });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);

    const gate = (req, res, next) => (learn.isEnabled() ? next() : bad(res, 'LEARN_OFF', 403));
    const read = [pageLimiter, secure, withPerson, gate];

    // Los negocios de la persona que siguen disponibles: clientId → { linkId, name }
    function availableBusinesses(person) {
        const out = new Map();
        for (const link of store.listLinks(person.id)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (view) out.set(link.clientId, { linkId: link.id, name: view.name });
        }
        return out;
    }
    // las horas se guardan como «2026-12-12 10:30:00» (UTC); a la persona le llegan en ISO con Z para que su aparato las muestre en su hora
    const isoOf = (stamp) => (stamp ? String(stamp).replace(' ', 'T') + 'Z' : '');
    const videoBody = (v, biz, nowMs) => ({
        id: v.id, linkId: biz.linkId, businessName: biz.name, serviceName: v.serviceName, title: v.title, description: v.description, videoUrl: v.videoUrl, guideUrl: v.guideUrl,
        seen: !!v.seenAt, seenAt: isoOf(v.seenAt), isNew: learn.isNew(v, nowMs), createdAt: isoOf(v.createdAt),
    });
    function stateBody(person) {
        const biz = availableBusinesses(person);
        const now = Date.now();
        const videos = learn.listForPerson(person.id, new Set(biz.keys())).map((v) => videoBody(v, biz.get(v.clientId), now));
        return {
            businesses: Array.from(biz.values()).map((b) => ({ linkId: b.linkId, name: b.name })), videos,
            progress: { seen: videos.filter((v) => v.seen).length, total: videos.length }, newCount: videos.filter((v) => v.isNew).length,
        };
    }
    // Lo que /me dice de este servicio: la pestaña solo sale con el interruptor abierto y al menos un negocio ligado y disponible (aunque todavía no haya videos: se explica con un estado vacío)
    function meSummary(person) {
        if (!learn.isEnabled()) return { visible: false, newCount: 0 };
        const biz = availableBusinesses(person);
        if (!biz.size) return { visible: false, newCount: 0 };
        const now = Date.now();
        return { visible: true, newCount: learn.listForPerson(person.id, new Set(biz.keys())).filter((v) => learn.isNew(v, now)).length };
    }

    // Para el centro de avisos de «Mi cartera»: los videos NUEVOS (menos de 14 días y sin ver) de los negocios de la persona. Solo título y negocio; nunca la dirección del video.
    function noticesFor(person) {
        if (!learn.isEnabled()) return [];
        const biz = availableBusinesses(person);
        if (!biz.size) return [];
        const now = Date.now();
        return learn.listForPerson(person.id, new Set(biz.keys())).filter((v) => learn.isNew(v, now)).slice(0, 20)
            .map((v) => ({ key: `learn:${v.id}`, source: 'learn', kind: 'video', at: isoOf(v.createdAt), businessName: biz.get(v.clientId).name, title: v.title }));
    }

    app.get('/api/public/mi/learn', ...read, (req, res) => res.json(stateBody(req.mi.person)));
    // Marcar o quitar «visto»: solo de un video que la persona puede ver ahora; responde con el estado ya al día
    function mark(on) {
        return (req, res) => {
            const id = idOf(req.params.id);
            const biz = availableBusinesses(req.mi.person);
            const v = id ? learn.getForPerson(req.mi.person.id, id, new Set(biz.keys())) : null;
            if (!v) return bad(res, 'NOT_FOUND', 404);
            if (on) learn.markSeen(req.mi.person.id, v.id); else learn.unmarkSeen(req.mi.person.id, v.id);
            return res.json({ ok: true, ...stateBody(req.mi.person) });
        };
    }
    app.post('/api/public/mi/learn/:id/seen', ...read, smallLimiter, mark(true));
    app.delete('/api/public/mi/learn/:id/seen', ...read, smallLimiter, mark(false));

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/learn', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[aprender] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { meSummary, noticesFor, TEXT_LIMITS: { title: el.TITLE_MAX, description: el.DESC_MAX } };
};
