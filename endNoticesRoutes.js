'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · CAMPANA DE AVISOS (Daniel, 2026-12-13): una sola bandeja con lo que cambió en los servicios de la persona. SOLO junta datos que ya existen en cada servicio; no guarda avisos propios:
//   · Espacios: sus avisos de siempre (sin montos ni nombres: solo el tipo y la hora).
//   · Citas: cuando un negocio LIGADO confirmó o canceló una cita de ESTA persona (día, hora y servicio; nunca precios).
//   · Aprender: videos nuevos (menos de 14 días y sin ver) de sus negocios.
//   · Ofertas: una oferta nueva (menos de 14 días y sin ver) de un negocio ligado; solo el título y el negocio, nunca el precio.
//   · Soporte: lo que el equipo de SGN contestó a una solicitud suya (sin el texto: solo que respondió, que está por confirmar o que se cerró).
//   · Próximamente (2026-12-22): un servicio que ella pidió «Avísame cuando esté» ya abrió (una vez; solo el nombre del servicio).
//   · Umbral: lo que el equipo de SGN decidió de su pago al contratar un servicio (confirmado hasta tal fecha, o no confirmado con su motivo); sin cifras ni datos de la cuenta.
//   · Conecta (2026-12-21, pieza 3): un mensaje de un negocio sin leer (uno por conversación) y los comunicados que esperan su «Enterado»; solo el nombre del negocio, nunca montos.
//   · Novedades (2026-12-17): la frase del día (a las 8:00 del teléfono de la persona) y la celebración que empieza (festiva o de SGN). Son lo mismo para todos: no llevan nada de la persona. Se pueden apagar en Cuenta › Notificaciones › «Novedades».
// NUNCA lleva montos ni datos de dinero. Cada persona solo ve lo suyo (todo se pide con la persona de SU sesión). Lo único que se guarda es UN sello por persona («avisos vistos hasta», columna notices_seen_at de ec_persons).
//   GET  /api/public/mi/notices        → { notices: [{ key, source, kind, at, read, … }], unread }
//   POST /api/public/mi/notices/read   → marca todo como leído (cuerpo opcional { upTo: ISO }: hasta lo que la persona alcanzó a ver) y devuelve la bandeja ya al día
//   GET/PUT /api/public/mi/notices/prefs → qué categorías de avisos quiere ver (Cuenta › Notificaciones); la bandeja y el número de la campana solo cuentan las activas
// ---------------------------------------------------------------------------
const ep = require('./endPersons');
const time = require('./endNewsTime');

const WINDOW_DAYS = 14; // los avisos de citas y de videos duran 2 semanas
const MAX_NOTICES = 60;

module.exports = function registerEndNoticesRoutes(app, deps) {
    const { rateLimit, endPersons: store, endCustomers, ecApi, learnRoutes, offerRoutes, shopRoutes, spaceRoutes, noteRoutes, ticketRoutes, umbralRoutes, soonRoutes, datesRoutes, phrasesRoutes, calendarRoutes, trainRoutes, connectRoutes, checadorAlerts, pendingAlerts, withPerson, secure, pageLimiter } = deps;
    const writeLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `n${req.mi.person.id}` });

    const isoOf = (stamp) => (stamp ? String(stamp).replace(' ', 'T') + 'Z' : '');
    const sinceIso = () => new Date(Date.now() - WINDOW_DAYS * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');

    // Citas: lo que el negocio hizo con las citas de la persona en cada negocio ligado y disponible
    function apptNotices(person) {
        const since = sinceIso().replace('T', ' ').replace('Z', ''); // updated_at se guarda como «2026-12-13 10:30:00»
        const out = [];
        for (const link of store.listLinks(person.id)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (!view) continue;
            for (const a of endCustomers.listCustomerAppointmentChanges(link.clientId, link.customerId, since)) {
                out.push({ key: `appt:${a.id}:${a.status}`, source: 'appt', kind: a.status === 'cancelled' ? 'cancelled' : 'confirmed', at: isoOf(a.updatedAt), linkId: link.id, businessName: view.name, serviceName: a.serviceName, date: a.date, time: a.time });
            }
        }
        return out;
    }

    // Novedades: la frase del día y la celebración que empezó hoy o ayer, con la hora de la mañana del teléfono de la persona; nada anterior a su cuenta
    function newsNotices(person) {
        const out = [];
        if (phrasesRoutes) out.push(...phrasesRoutes.noticesFor(person));
        if (datesRoutes && datesRoutes.startedFor) {
            try {
                const tz = time.deviceTz(store.pushDevices(person.id)); const now = Date.now(); const created = Date.parse(person.createdAt || '') || 0;
                out.push(...datesRoutes.startedFor(person, time.localYmd(now, tz), (d) => time.zonedIso(d, time.MORNING, tz), now).filter((n) => Date.parse(n.at) >= created));
            } catch (err) { console.error('[avisos] celebraciones:', err && err.message); }
        }
        if (pendingAlerts) out.push(...pendingAlerts.newsFor(person)); // noticias de SGN y de sus aliados, y los cambios en sus servicios (2026-12-24)
        return out;
    }

    // La bandeja de UNA persona: lo más nuevo primero. Un aviso está leído si es de Espacios y ya lo vio, o si es más viejo que el sello «avisos vistos hasta».
    // Cuenta › Notificaciones: solo salen las categorías que la persona dejó activas (todas, de inicio). Un tipo de aviso que no es de ninguna categoría conocida se queda.
    const wants = (person, category) => (person.noticePrefs || {})[category] !== false;
    // opts.push = true: la frase del día y las celebraciones que empiezan SOLO se juntan para el aviso al teléfono (Cuenta › Notificaciones › «Novedades»). Ya no salen en la campana ni en Actividad (Daniel, 2026-12-20: eso es de la pantalla «Novedades»).
    function collect(person, opts) {
        const seenAt = person.noticesSeenAt || '';
        const all = [
            ...(spaceRoutes && wants(person, 'space') ? spaceRoutes.noticesFor(person) : []),
            ...(noteRoutes ? noteRoutes.noticesFor(person) : []), // lo que pasó en las notas compartidas (quién compartió, marcó o cambió; nunca el texto): sale en la campana y, si ella lo eligió, en el teléfono
            ...(wants(person, 'appt') ? apptNotices(person) : []),
            ...(learnRoutes && wants(person, 'learn') ? learnRoutes.noticesFor(person) : []),
            ...(offerRoutes && wants(person, 'offer') ? offerRoutes.noticesFor(person) : []), // ofertas nuevas de sus aliados (Cuenta › Notificaciones › «Ofertas»)
            ...(shopRoutes ? shopRoutes.noticesFor(person) : []), // sus pedidos en la tienda de un aliado (confirmado, listo, entregado o no se pudo): no se apaga, ella lo pidió; nunca montos
            ...(ticketRoutes ? ticketRoutes.noticesFor(person) : []), // lo que soporte de SGN contestó: no se puede apagar (es la respuesta a lo que ella pidió)
            ...(umbralRoutes ? umbralRoutes.noticesFor(person) : []), // lo que el equipo decidió de su pago al contratar: tampoco se apaga (es la respuesta a lo que ella pidió)
            ...(soonRoutes ? soonRoutes.noticesFor(person) : []), // «Avísame cuando esté» de Próximamente: el servicio que ella pidió ya abrió (solo el servicio; tampoco se apaga: ella lo pidió)
            ...(datesRoutes ? datesRoutes.noticesFor(person) : []), // sus «Recordarme» de «Ver celebración» que ya llegaron: tampoco se apagan (ella los pidió)
            ...(checadorAlerts ? checadorAlerts.noticesFor(person) : []), // «sigue sin jornada»: salen mientras falte; tampoco se apagan aquí
            ...(pendingAlerts ? pendingAlerts.noticesFor(person).filter((n) => wants(person, n.source)) : []), // lo pendiente de sus servicios (Cuenta › Notificaciones › «Pendientes» y «Facturas»): sale mientras falte
            ...(trainRoutes ? trainRoutes.noticesFor(person) : []), // Capacitación: las invitaciones que esperan su respuesta y lo que pasó con los planes que armó (nombre del plan y de quien; nunca más)
            ...(calendarRoutes ? calendarRoutes.noticesFor(person) : []), // sus «Avisarme antes» del Calendario que ya llegaron: tampoco se apagan aquí (ella los pidió; el nivel en el teléfono sí se elige)
            ...(connectRoutes ? connectRoutes.noticesFor(person) : []), // Conecta: un mensaje de un negocio sin leer por conversación y los comunicados sin «Enterado» (el nombre del negocio; el texto solo si ella pidió el aviso «completo» de esa conversación); lo leído en el chat deja de salir
            ...(opts && opts.push && wants(person, 'news') ? newsNotices(person) : []), // la frase del día y las celebraciones que empiezan: solo para el teléfono (Cuenta › Notificaciones › «Novedades»)
        ].map((n) => ({ ...n, read: n.source === 'space' || n.source === 'notes' || n.source === 'connect' ? !!n.read || (!!seenAt && n.at <= seenAt) : !!seenAt && n.at <= seenAt }));
        all.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : (a.key < b.key ? 1 : -1)));
        return all.slice(0, MAX_NOTICES);
    }
    const bodyFor = (person) => { const notices = collect(person); return { notices, unread: notices.filter((n) => !n.read).length }; };
    // Lo que /me dice: solo el número de avisos sin leer
    const meSummary = (person) => ({ unread: bodyFor(person).unread });

    app.get('/api/public/mi/notices', pageLimiter, secure, withPerson, (req, res) => res.json(bodyFor(req.mi.person)));
    app.post('/api/public/mi/notices/read', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person;
        const upTo = req.body && typeof req.body.upTo === 'string' ? req.body.upTo.slice(0, 40) : '';
        if (spaceRoutes) spaceRoutes.markNoticesSeen(person);
        if (noteRoutes) noteRoutes.markNoticesSeen(person);
        const updated = store.markNoticesSeen(person.id, upTo);
        res.json(bodyFor(updated || person));
    });

    // Cuenta › Notificaciones: qué categorías de avisos quiere ver (todas, de inicio). Solo cambia lo que se MUESTRA en la campana y en Actividad; los avisos de cada servicio no se tocan.
    //   GET /api/public/mi/notices/prefs → { prefs: { space, appt, learn, invoice } }
    //   PUT /api/public/mi/notices/prefs → cuerpo { prefs: { space: false } } (solo categorías conocidas, true/false); devuelve las 4 ya al día. 400 NOTHING / CATEGORY / VALUE
    app.get('/api/public/mi/notices/prefs', pageLimiter, secure, withPerson, (req, res) => res.json({ prefs: ep.normNoticePrefs(req.mi.person.noticePrefs) }));
    app.put('/api/public/mi/notices/prefs', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person;
        const read = ep.readNoticePrefs(req.body, person.noticePrefs);
        if (read.code) return res.status(400).json({ code: read.code });
        const updated = store.setNoticePrefs(person.id, read.prefs);
        res.json({ prefs: ep.normNoticePrefs((updated || person).noticePrefs) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/notices', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[avisos] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    // collect: la misma bandeja de la campana (ya con «Cuenta › Notificaciones» aplicado), para que «Actividad» (endActivityRoutes.js) la muestre como categoría «Avisos» sin duplicar la lógica
    return { meSummary, wants, collect };
};
