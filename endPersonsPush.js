'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · NOTIFICACIONES DEL TELÉFONO (Daniel, 2026-12-14: «como las de tu pantalla de bloqueo: llegan aunque la app esté cerrada y tú decides cuánto se ve… completa, solo un aviso o nada en la pantalla, para todo y por cada tipo;
// horario sin avisos; Seguridad siempre completa y fija»). Es el mismo motor de avisos que ya usan las apps del equipo (push.js: Web Push con las llaves del servidor, sin llaves nuevas), pero con SUS PROPIOS aparatos: los teléfonos de las
// PERSONAS (ec_person_push, endPersonsDb.js) y SUS PROPIAS reglas. Nada de lo del equipo se toca.
//   · De DÓNDE salen los avisos: de lo MISMO que ve la campana (endNoticesRoutes.js collect: citas confirmadas o canceladas, avisos de Espacios, videos nuevos de Aprender); cada 30 s se revisa a las personas con algún aparato y se manda
//     lo que todavía no se había mandado (ec_person_push_sent). Al activar el primer aparato lo que ya existía NO se manda (solo lo nuevo). Lo que la persona ya vio en la campana no se manda.
//   · Cuánto se ve (ep.pushModeFor): «full» = qué pasó y de qué negocio (NUNCA montos ni RFC) · «one» = solo «Tienes un aviso nuevo», los detalles ya dentro de la app (de fábrica) · «none» = nada en la pantalla; el aviso espera en la campana.
//     Hasta 3 avisos completos por revisión; si llegan más juntos, uno solo que dice cuántos. Los de nivel «uno» de una misma revisión se juntan en un solo aviso.
//   · Sus horarios (el general y, si quiere, uno propio por tema; uno o varios, «cuándo sí» o «cuándo no», con días): lo que llega cuando no debe sonar espera (sigue sin mandar) y sale al terminar; solo vale para lo que no es de Seguridad. Un aviso con más de 36 h ya no se manda (queda en la campana).
//   · LO URGENTE (2026-12-22, pieza 3C del Inicio de Umbral; endUrgentPush.js): un tipo más de aviso, APAGADO de fábrica (hay que elegirle un nivel en Cuenta › Notificaciones). Cuando está encendido manda como mucho DOS avisos al día por persona:
//     (1) un RESUMEN entre las 8:00 y las 11:00 de SU hora, solo si hay al menos una cosa urgente («Tienes 2 cosas urgentes hoy.»: solo el número, nunca nombres ni montos) y (2) un aviso corto si algo urgente con hora empieza en una hora o menos
//     («Tienes algo urgente que empieza pronto.»). Cada uno sale UNA vez por día (ec_person_urgent_push); respeta el nivel («Solo un aviso» = el aviso corto de siempre) y el horario sin avisos; sin la zona del teléfono no avisa; las cuentas de demostración no reciben nada.
//   · CHECADOR (2026-12-22, paso 4; endChecadorPersonalDb.remindersDue): cuatro avisos de olvido del Checador PERSONAL, todos APAGADOS de fábrica y todos propios de esa persona: «¿Sigues trabajando?» (turno abierto muchas horas), «¿Ya checaste hoy?» (pasó su hora de entrada sin checar),
//     «descansa» (muchas horas seguidas) y «pasaste de tus horas extra de la semana». Necesitan TRES cosas: el interruptor general de SGN (chk_personal_reminders_enabled), la opción de la persona en Mi jornada y un nivel en Cuenta › Notificaciones. Como mucho UNO de cada tipo por día (el de extra, por semana; chkp_notice_sent),
//     sin nombres ni montos, respetan el horario sin avisos y la zona del teléfono; la demostración no recibe nada. «Solo un aviso» = el aviso corto de siempre.
//   · Seguridad (siempre sale, sin importar nivel ni horario): se cambió el PIN, entraron a la cuenta desde otro aparato, la cuenta se bloqueó por intentos con un PIN equivocado.
//   · Cada aparato pertenece a una SESIÓN: al cerrar esa sesión (cerrar sesión, «cerrar en otros aparatos», PIN nuevo, vencer) deja de recibir avisos.
//   GET    /api/public/mi/push        → { key, devices, current, prefs }   (key = llave pública del servidor para que el teléfono se suscriba; current = este aparato ya tiene avisos)
//   POST   /api/public/mi/push/subscribe → cuerpo { subscription: { endpoint, keys: { p256dh, auth } }, tz, lang }; guarda o refresca el aparato de ESTA sesión (400 PUSH_SUBSCRIPTION_INVALID / PUSH_ENDPOINT_INVALID)
//   DELETE /api/public/mi/push        → este aparato deja de recibir avisos
//   PUT    /api/public/mi/push/prefs  → { mode?, types?, quiet?, allow?, own? } (ver ep.readPushPrefs); 400 NOTHING / MODE / TYPE / QUIET / TIME / QUIET_ALL / OVERRIDE
//   POST   /api/public/mi/push/test   → manda un aviso de prueba a ESTE aparato con el nivel general (409 NO_DEVICE si no tiene avisos)
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ep = require('./endPersons');
const push = require('./push');
const time = require('./endNewsTime');
const urgentLib = require('./endUrgentPush');

const POLL_MS = Math.max(500, Number(process.env.SGN_MIPUSH_POLL_MS) || 30000);
const NEWS_FRESH_HOURS = 16; // Novedades llega por la mañana: si pasaron más de 16 horas, ya no se manda al teléfono (queda en la campana)
const FRESH_HOURS = 36;
const FULL_MAX = 3;
const FAIL_MAX = 8;
const SENT_DAYS = 45;
const LOCK_NOTICE_GAP_MS = 15 * 60000; // el bloqueo dura 15 min: a lo más un aviso por bloqueo

const TEXT = {
    es: {
        oneTitle: '', oneBody: 'Tienes un aviso nuevo. Ábrela para verlo.', manyTitle: '', one: 'Tienes un aviso nuevo.', many: (n) => `Tienes ${n} avisos nuevos.`, testFullTitle: 'Aviso de prueba', testFullBody: 'Así se ve un aviso completo: qué pasó y de qué negocio.',
        calRemind: { 0: 'Tu evento empieza ahora', 10: 'Tu evento empieza en 10 minutos', 60: 'Tu evento empieza en 1 hora', 1440: 'Tu evento es mañana' },
        apptConfirmed: 'Tu cita fue confirmada', apptCancelled: 'El negocio canceló tu cita', shop: 'Tu pedido', shopKinds: { confirmed: 'confirmó tu pedido.', ready: 'tu pedido ya está listo para recoger.', onway: 'va en camino con tu pedido.', delivered: 'marcó tu pedido como entregado.', rejected: 'no puede surtir tu pedido.' }, space: 'Espacios', soonTitle: 'Ya abrió', learn: 'Video nuevo', support: 'Soporte', phrase: 'Frase del día', offer: 'Promoción nueva', celebration: 'Hoy es una celebración', reminder: 'Te lo quería recordar',
        supportKinds: { reply: 'Soporte respondió tu solicitud.', confirm: 'Tu solicitud está por confirmar: ¿ya quedó resuelto?', closed: 'Tu solicitud se cerró.' },
        notes: 'Notas',
        soonOpen: (name) => `«${name}» ya está abierto en tu Umbral.`, // «Avísame cuando esté» de Próximamente: solo el nombre del servicio
        connectMsg: (biz) => `${biz} te escribió.`, connectAnn: (biz) => `${biz} te mandó un comunicado.`, connectSpace: (name) => `Hay mensajes nuevos en ${name}.`, connectPerson: (name) => `${name} te escribió.`,
        training: 'Capacitación',
        urgentSummary: (n) => (n === 1 ? 'Tienes 1 cosa urgente hoy.' : `Tienes ${n} cosas urgentes hoy.`), urgentSoon: 'Tienes algo urgente que empieza pronto.',
        chk: { forgot_out: (h) => `¿Sigues trabajando? Tu turno lleva ${h} horas abierto.`, forgot_in: (hm) => `¿Ya checaste hoy? Tu jornada empieza a las ${hm}${hm.endsWith('.') ? '' : '.'}`, rest: (h) => `Llevas ${h} horas seguidas. Un descanso te caería bien.`, extra: (h) => `Ya pasaste de ${h} horas extra esta semana.` },
        chkAlertTitle: 'Checador', chkAlert: { nojor: 'Todavía no pones tu jornada.', year: 'Falta tu año que sigue: marca tus vacaciones y asuetos.', bizshift: 'Tu negocio todavía no te pone jornada.', update: 'Te falta marcar los días de tu jornada.', bizin: '¿Ya checaste tu entrada?', bizout: '¿Ya checaste tu salida?', faceno: 'Quedó señalada una checada de tu equipo.', faceme: 'Una checada tuya quedó señalada.' },
        pdTitle: { pay: 'Finanzas', trn: 'Capacitación', end: 'Umbral', inv: 'Facturas' },
        pd: { 'buy-docs': (n) => (n === 1 ? 'A una compra le falta la factura.' : `A ${n} compras les falta la factura.`), 'pay-late': (n) => (n === 1 ? 'Tienes un pago vencido.' : `Tienes ${n} pagos vencidos.`), 'pay-soon': (n) => (n === 1 ? 'Tienes un pago por vencer.' : `Tienes ${n} pagos por vencer.`), 'card-late': (n) => (n === 1 ? 'Ya pasó la fecha de pago de una tarjeta.' : `Ya pasó la fecha de pago de ${n} tarjetas.`), 'card-soon': (n) => (n === 1 ? 'Se acerca la fecha de pago de una tarjeta.' : `Se acerca la fecha de pago de ${n} tarjetas.`), trn: () => 'Tienes una fecha límite de capacitación cerca.', 'trial-end': (svc) => `Tu prueba de ${svc} está por terminar.`, 'contract-end': (svc) => `Tu contrato de ${svc} está por terminar.`, tickets: (n) => (n === 1 ? 'Tienes un ticket por facturar.' : `Tienes ${n} tickets por facturar.`), rfc: () => 'Falta tu RFC para tus facturas.' },
        newsSgn: 'Noticia', newsBiz: (b) => `Noticia de ${b}`, updDigest: (n) => (n === 1 ? 'Ayer hubo 1 cambio en tus servicios.' : n <= 5 ? `Ayer hubo ${n} cambios en tus servicios.` : 'Ayer hubo varios cambios en tus servicios.'),
        trainingKinds: { invite: 'Alguien te dio un plan de capacitación. Ábrelo para aceptarlo o no.', accepted: 'Alguien aceptó tu plan de capacitación.', completed: 'Alguien terminó tu plan de capacitación.', submitted: 'Alguien entregó algo de tu plan de capacitación para que lo califiques.', graded: 'Te calificaron una entrega de capacitación.', returned: 'Te pidieron corregir una entrega de capacitación.', sign: 'Ya puedes firmar un certificado de capacitación.' },
        notesKinds: { shared: 'Alguien compartió contigo una nota.', joined: 'Alguien aceptó tu invitación a una nota.', items: 'Alguien marcó pendientes en una nota que compartes.', edited: 'Alguien cambió una nota que compartes.', removed: 'Ya no tienes acceso a una nota.', left: 'Alguien salió de una nota que compartes.', role: 'Cambió tu permiso en una nota.' },
        spaceKinds: {
            joined: 'Alguien entró a uno de tus espacios.', removed: 'Te quitaron de un espacio.', ownership: 'Ahora eres la dueña de un espacio.', left: 'Alguien salió de uno de tus espacios.',
            payment_pending: 'Un pago espera tu confirmación.', payment_confirmed: 'Confirmaron un pago tuyo.', payment_rejected: 'Rechazaron un pago tuyo.',
        },
        security: {
            pin_changed: ['Se cambió tu PIN', 'Si no fuiste tú, entra a Cuenta › Seguridad.'],
            new_device: ['Entraron a tu cuenta desde otro aparato', 'Si no fuiste tú, cambia tu PIN en Cuenta › Seguridad.'],
            locked: ['Tu cuenta se bloqueó unos minutos', 'Hubo varios intentos con un PIN equivocado. Si no fuiste tú, cambia tu PIN.'],
        },
    },
    en: {
        oneTitle: '', oneBody: 'You have a new notice. Open the app to see it.', manyTitle: '', one: 'You have a new notice.', many: (n) => `You have ${n} new notices.`, testFullTitle: 'Test notification', testFullBody: 'This is how a full notification looks: what happened and which business.',
        calRemind: { 0: 'Your event starts now', 10: 'Your event starts in 10 minutes', 60: 'Your event starts in 1 hour', 1440: 'Your event is tomorrow' },
        apptConfirmed: 'Your appointment was confirmed', apptCancelled: 'The business cancelled your appointment', shop: 'Your order', shopKinds: { confirmed: 'confirmed your order.', ready: 'your order is ready for pickup.', onway: 'is on the way with your order.', delivered: 'marked your order as delivered.', rejected: 'cannot fill your order.' }, space: 'Spaces', soonTitle: 'Now open', learn: 'New video', support: 'Support', phrase: 'Phrase of the day', offer: 'New promotion', celebration: 'Today is a celebration', reminder: 'A reminder you asked for',
        supportKinds: { reply: 'Support answered your request.', confirm: 'Your request is waiting for you: is it solved now?', closed: 'Your request was closed.' },
        notes: 'Notes',
        soonOpen: (name) => `“${name}” is now open in your Umbral.`,
        connectMsg: (biz) => `${biz} wrote to you.`, connectAnn: (biz) => `${biz} sent you an announcement.`, connectSpace: (name) => `New messages in ${name}.`, connectPerson: (name) => `${name} wrote to you.`,
        training: 'Training',
        urgentSummary: (n) => (n === 1 ? 'You have 1 urgent thing today.' : `You have ${n} urgent things today.`), urgentSoon: 'Something urgent is starting soon.',
        chk: { forgot_out: (h) => `Are you still working? Your shift has been open for ${h} hours.`, forgot_in: (hm) => `Did you clock in today? Your schedule starts at ${hm}.`, rest: (h) => `You have worked ${h} hours in a row. A break would do you good.`, extra: (h) => `You went over ${h} hours of overtime this week.` },
        chkAlertTitle: 'Time clock', chkAlert: { nojor: 'You have not set your schedule yet.', year: 'Your next year is missing: mark your vacation and days off.', bizshift: 'Your business has not set your schedule yet.', update: 'You still need to mark your schedule days.', bizin: 'Have you clocked in?', bizout: 'Have you clocked out?', faceno: 'A punch of your team was flagged.', faceme: 'One of your punches was flagged.' },
        pdTitle: { pay: 'Finance', trn: 'Training', end: 'Umbral', inv: 'Invoices' },
        pd: { 'buy-docs': (n) => (n === 1 ? 'A purchase is missing its invoice.' : `${n} purchases are missing their invoice.`), 'pay-late': (n) => (n === 1 ? 'You have an overdue payment.' : `You have ${n} overdue payments.`), 'pay-soon': (n) => (n === 1 ? 'You have a payment due soon.' : `You have ${n} payments due soon.`), 'card-late': (n) => (n === 1 ? 'A card payment date has passed.' : `The payment date of ${n} cards has passed.`), 'card-soon': (n) => (n === 1 ? 'A card payment date is coming.' : `${n} card payment dates are coming.`), trn: () => 'A training deadline is close.', 'trial-end': (svc) => `Your ${svc} trial is about to end.`, 'contract-end': (svc) => `Your ${svc} contract is about to end.`, tickets: (n) => (n === 1 ? 'You have a receipt to invoice.' : `You have ${n} receipts to invoice.`), rfc: () => 'Your tax ID is missing for your invoices.' },
        newsSgn: 'News', newsBiz: (b) => `News from ${b}`, updDigest: (n) => (n === 1 ? 'Yesterday your services had 1 change.' : n <= 5 ? `Yesterday your services had ${n} changes.` : 'Yesterday your services had several changes.'),
        trainingKinds: { invite: 'Someone gave you a training plan. Open it to accept it or not.', accepted: 'Someone accepted your training plan.', completed: 'Someone finished your training plan.', submitted: 'Someone handed in something from your training plan for you to grade.', graded: 'A training hand-in of yours was graded.', returned: 'You were asked to fix a training hand-in.', sign: 'You can now sign a training certificate.' },
        notesKinds: { shared: 'Someone shared a note with you.', joined: 'Someone accepted your invitation to a note.', items: 'Someone checked items in a note you share.', edited: 'Someone changed a note you share.', removed: 'You no longer have access to a note.', left: 'Someone left a note you share.', role: 'Your permission on a note changed.' },
        spaceKinds: {
            joined: 'Someone joined one of your spaces.', removed: 'You were removed from a space.', ownership: 'You are now the owner of a space.', left: 'Someone left one of your spaces.',
            payment_pending: 'A payment is waiting for your confirmation.', payment_confirmed: 'A payment of yours was confirmed.', payment_rejected: 'A payment of yours was rejected.',
        },
        security: {
            pin_changed: ['Your PIN was changed', 'If it was not you, open Account › Security.'],
            new_device: ['Your account was opened on another device', 'If it was not you, change your PIN in Account › Security.'],
            locked: ['Your account was locked for a few minutes', 'There were several attempts with a wrong PIN. If it was not you, change your PIN.'],
        },
    },
};
const tx = (lang) => (lang === 'en' ? TEXT.en : TEXT.es);
// El aviso «corto» (sin contenido): el título NO lleva el nombre de la app, porque el iPhone ya agrega abajo «from <nombre de la app>» y se veía dos veces (Daniel, 2026-12-17).
// Tampoco lleva título propio («Aviso nuevo»): Daniel quiere que la pantalla de bloqueo diga solo la app y el mensaje (2026-12-17). Por eso el título va VACÍO y todo el texto va en el cuerpo; mi-sw.js respeta el título vacío.
const generic = (lang, n) => (n === 1 ? { title: tx(lang).oneTitle, body: tx(lang).oneBody } : { title: tx(lang).manyTitle, body: tx(lang).many(n) });
const clip = (value, max) => { const chars = Array.from(String(value == null ? '' : value).replace(/\s+/g, ' ').trim()); return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join(''); };
const platformOf = (ua) => { const u = String(ua || ''); return /iPhone|iPad|iPod/i.test(u) ? 'ios' : /Android/i.test(u) ? 'android' : u ? 'desktop' : ''; };
const validTz = (v) => { if (typeof v !== 'string' || !v || v.length > 64) return false; try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } };
// «16 dic, 2:40 p. m.» (el día y la hora de la cita tal como el negocio los escribió; no se convierten de zona)
function whenText(lang, date, time) {
    const hm = /^\d{2}:\d{2}/.test(String(time || '')) ? String(time).slice(0, 5) : '';
    const t = Date.parse(`${date}T${hm || '00:00'}:00Z`);
    if (!Number.isFinite(t)) return '';
    const opts = hm ? { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' };
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', opts).format(new Date(t));
}
// El aviso COMPLETO de una entrada de la campana: qué pasó y de qué negocio. Nunca montos ni RFC. null = un tipo que esta versión no sabe contar (no se manda)
function fullMessage(n, lang) {
    const t = tx(lang);
    if (n.source === 'appt') {
        const parts = [n.businessName, n.serviceName, whenText(lang, n.date, n.time)].filter(Boolean);
        return { title: n.kind === 'cancelled' ? t.apptCancelled : t.apptConfirmed, body: clip(parts.join(' · '), 140) };
    }
    if (n.source === 'shop') return t.shopKinds[n.kind] ? { title: t.shop, body: clip(`${n.businessName}: ${t.shopKinds[n.kind]}`, 140) } : null; // solo el negocio y en qué va; nunca montos ni productos
    if (n.source === 'space') return t.spaceKinds[n.kind] ? { title: t.space, body: t.spaceKinds[n.kind] } : null;
    if (n.source === 'notes') return t.notesKinds[n.kind] ? { title: t.notes, body: t.notesKinds[n.kind] } : null; // sin nombres, sin título y sin texto de la nota: solo qué pasó
    if (n.source === 'learn') return { title: t.learn, body: clip([n.businessName, n.title].filter(Boolean).join(': '), 140) };
    if (n.source === 'phrase') return { title: t.phrase, body: clip(lang === 'en' ? n.textEn || n.textEs : n.textEs, 140) }; // la misma frase para todos: no lleva nada de la persona
    if (n.source === 'offer') return { title: t.offer, body: clip([n.businessName, n.title].filter(Boolean).join(': '), 140) }; // el título y el negocio; nunca el precio
    if (n.source === 'dates') {
        const name = lang === 'en' ? n.nameEn || n.nameEs : n.nameEs || n.nameEn;
        if (n.kind === 'started') return { title: clip(name, 60) || t.celebration, body: clip((lang === 'en' ? n.tagEn || n.tagEs : n.tagEs || n.tagEn) || t.celebration, 140) };
        if (n.kind === 'reminder') return { title: t.reminder, body: clip(name, 140) };
        return null;
    }
    if (n.source === 'calendar') return t.calRemind[n.remind] ? { title: t.calRemind[n.remind], body: clip(n.title, 140) } : null; // el título de SU evento; nunca texto de notas ni montos
    if (n.source === 'training') return t.trainingKinds[n.kind] ? { title: t.training, body: t.trainingKinds[n.kind] } : null; // sin el nombre del plan ni de la persona: solo qué pasó
    if (n.source === 'checador') return t.chkAlert[n.kind] ? { title: t.chkAlertTitle, body: t.chkAlert[n.kind] } : null; // sin nombres ni horas
    if (n.source === 'pending' || n.source === 'invoice') {
        if (!t.pd[n.kind]) return null;
        const title = n.source === 'invoice' ? t.pdTitle.inv : n.kind === 'trn' ? t.pdTitle.trn : n.kind.startsWith('pay-') || n.kind.startsWith('card-') || n.kind === 'buy-docs' ? t.pdTitle.pay : t.pdTitle.end;
        return { title, body: t.pd[n.kind](n.service ? (lang === 'en' ? n.nameEn : n.nameEs) : n.n) };
    }
    if (n.source === 'news') return { title: n.kind === 'biz' ? clip(t.newsBiz(n.businessName), 60) : t.newsSgn, body: clip(lang === 'en' ? n.titleEn || n.titleEs : n.titleEs, 140) };
    if (n.source === 'upd') return { title: 'Umbral', body: t.updDigest(n.n) };
    if (n.source === 'soon') return { title: t.soonTitle, body: t.soonOpen(clip(lang === 'en' ? n.nameEn || n.nameEs : n.nameEs || n.nameEn, 60)) }; // un servicio que ella pidió ya abrió: solo su nombre, nada más
    if (n.source === 'support') return t.supportKinds[n.kind] ? { title: t.support, body: t.supportKinds[n.kind] } : null; // nunca el texto de la solicitud ni de la respuesta
    if (n.source === 'connect') { // Conecta (pieza 3): «con el nombre» = solo qué pasó y de qué negocio; «completo» agrega el título del comunicado o las primeras palabras del mensaje (las pidió ella, por conversación). Título vacío: la pantalla de bloqueo dice solo la app y el mensaje
        const biz = clip(n.businessName, 60) || (lang === 'en' ? 'A business' : 'Un negocio');
        if (n.kind === 'announcement') return { title: '', body: n.level === 'full' && n.title ? clip(`${biz}: ${n.title}`, 140) : t.connectAnn(biz) };
        if (n.kind === 'message') return { title: '', body: n.level === 'full' && n.preview ? clip(`${biz}: ${n.preview}`, 140) : t.connectMsg(biz) };
        if (n.kind === 'space-message') { const sp = clip(n.businessName, 60) || (lang === 'en' ? 'a space' : 'un espacio'); return { title: '', body: n.level === 'full' && n.preview ? clip(`${sp} · ${n.preview}`, 140) : t.connectSpace(sp) }; } // el nombre del ESPACIO; «completo» agrega quién y las primeras palabras (ella lo pidió para ese espacio)
        if (n.kind === 'person-message') { const who = clip(n.businessName, 60) || (lang === 'en' ? 'Someone' : 'Alguien'); return { title: '', body: n.level === 'full' && n.preview ? clip(`${who}: ${n.preview}`, 140) : t.connectPerson(who) }; } // lote 4: una persona conectada (el nombre de su perfil, nunca su celular)
        return null;
    }
    return null;
}

module.exports = function registerEndPersonsPush(app, deps) {
    const { rateLimit, endPersons: store, noticesRoutes, calendarRoutes, endPriority, endChecadorPersonal, withPerson, secure, pageLimiter, logAct } = deps;
    const writeLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `mp${req.mi.person.id}` });
    const testLimiter = rateLimit({ windowMs: 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `mpt${req.mi.person.id}` });

    // ---- el envío a los aparatos de UNA persona ----
    async function sendToDevice(d, make) {
        if (!push.isAllowedPushEndpoint(d.endpoint)) return false; // solo los servicios de avisos reales de los teléfonos (misma regla que el equipo)
        const m = make(d.lang === 'en' ? 'en' : 'es');
        const payload = JSON.stringify({ title: clip(m.title, 60), body: clip(m.body, 140), url: '/mi/', tag: m.tag || '', urgent: !!m.urgent, category: m.category || '' });
        try {
            await push.sendRaw({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { TTL: m.ttl || (m.urgent ? 86400 : 6 * 3600), urgency: m.urgent || m.high ? 'high' : 'normal' });
            store.notePushResult(d.id, true);
            return true;
        } catch (err) {
            const code = err && err.statusCode;
            if (code === 404 || code === 410) store.notePushResult(d.id, false, '', true); // el teléfono ya no existe (desinstaló, quitó el permiso)
            else { store.notePushResult(d.id, false, `${code || ''} ${err && err.message}`); store.dropFailingPush(FAIL_MAX); }
            return false;
        }
    }
    const sendAll = async (devices, make) => (await Promise.all(devices.map((d) => sendToDevice(d, make)))).filter(Boolean).length;
    const fire = (devices, make) => { sendAll(devices, make).catch((err) => console.error('[avisos mi cartera] no se pudo enviar:', err && err.message)); };

    // ---- lo que llega de la campana ----
    // Al activar el primer aparato: lo que ya existía se da por mandado (solo se avisa de lo nuevo)
    function baseline(person) { const keys = noticesRoutes.collect(person, { push: true }).map((n) => n.key); if (keys.length) store.markPushSent(person.id, keys); }
    // Una persona: lo nuevo que todavía no se mandó. Devuelve cuántos avisos se mandaron (o se dejaron esperando el horario sin avisos: 0)
    function pollPerson(personId) {
        const person = store.getPerson(personId);
        if (!person) return 0;
        const devices = store.pushDevices(personId);
        if (!devices.length) return 0;
        const prefs = person.pushPrefs;
        const cutoff = Date.now() - FRESH_HOURS * 3600000;
        const toSend = []; const silent = [];
        for (const n of noticesRoutes.collect(person, { push: true })) {
            if (n.read || store.pushWasSent(personId, n.key)) continue; // lo que ya vio en la campana o ya se mandó no se manda
            const at = Date.parse(n.at);
            const type = ep.pushTypeOf(n);
            let mode = ep.pushModeFor(prefs, type);
            // Lo PENDIENTE del Checador (sin jornada, falta marcarla, tu año, tu negocio sin turno) sigue el nivel general mientras ella no escoja uno para «Checador» (2026-12-24); los avisos de olvido (pollChk) siguen naciendo apagados
            if (type === 'chk' && !(prefs.types && prefs.types.chk)) mode = prefs.mode;
            if (type === 'connect' && mode !== 'none') { // Conecta: cuánto dice lo decide la conversación (de fábrica «con el nombre»); «Nada en la pantalla» (general o de Conecta) lo calla del todo
                const level = n.level || (prefs.types && prefs.types.connect === 'one' ? 'one' : 'name');
                mode = level === 'one' ? 'one' : 'full';
                n.level = level;
            }
            const limit = type === 'news' ? Date.now() - NEWS_FRESH_HOURS * 3600000 : cutoff; // la frase y la celebración de ayer ya no se mandan al teléfono (quedan en la campana)
            if (!ep.PUSH_TYPES.includes(type) || mode === 'none' || !Number.isFinite(at) || at < limit) { silent.push(n.key); continue; } // nada en la pantalla (queda en la campana) o ya es muy viejo
            toSend.push({ n, mode });
        }
        if (silent.length) store.markPushSent(personId, silent);
        if (!toSend.length) return 0;
        const tz = devices[devices.length - 1].tz;
        const nowAt = Date.now();
        const ready = toSend.filter((x) => !ep.quietFor(prefs, ep.pushTypeOf(x.n), tz, nowAt)); // lo que a esta hora no debe sonar (el general o el horario de su tema) espera: no se marca y sale después
        if (!ready.length) return 0;
        store.markPushSent(personId, ready.map((x) => x.n.key));
        const full = ready.filter((x) => x.mode === 'full');
        const one = ready.filter((x) => x.mode === 'one');
        const sepFull = full.length <= FULL_MAX ? full : []; // más de 3 completos juntos: un solo aviso que dice cuántos
        const count = one.length + (full.length <= FULL_MAX ? 0 : full.length);
        sepFull.forEach((x) => {
            const tag = x.n.source === 'connect' && x.n.kind === 'message' ? `mi-cn-${Number(x.n.clientId) || 0}` : x.n.source === 'connect' && x.n.kind === 'space-message' ? `mi-cs-${Number(x.n.spaceId) || 0}` : x.n.source === 'connect' && x.n.kind === 'person-message' ? `mi-cp-${Number(x.n.linkId) || 0}` : `mi-${String(x.n.key).replace(/[^a-z0-9:_-]/gi, '').slice(0, 40)}`; // un mensaje nuevo del mismo negocio reemplaza al anterior en la pantalla de bloqueo
            fire(devices, (lang) => ({ ...(fullMessage(x.n, lang) || generic(lang, 1)), tag, category: x.n.source }));
        });
        if (count) fire(devices, (lang) => ({ ...generic(lang, count), tag: 'mi-notice', category: 'notice' }));
        return ready.length;
    }
    // ---- Lo urgente (2026-12-22, pieza 3C): el resumen de la mañana y el aviso de «empieza pronto». Devuelve cuántos avisos mandó (0, 1). `nowMs` solo lo cambian las pruebas ----
    const zoneOf = (devices) => { for (let i = devices.length - 1; i >= 0; i -= 1) if (time.validTz(devices[i].tz)) return devices[i].tz; return ''; }; // sin zona conocida NO se avisa (no se adivina la hora de la persona)
    function pollUrgent(personId, nowMs) {
        if (!endPriority || !calendarRoutes) return 0;
        const at = Number.isFinite(nowMs) ? nowMs : Date.now();
        const person = store.getPerson(personId);
        if (!person || person.isDemo) return 0; // la demostración nunca manda avisos
        const prefs = person.pushPrefs;
        const mode = ep.pushModeFor(prefs, 'urgent');
        if (mode === 'none') return 0; // apagado de fábrica
        const devices = store.pushDevices(personId);
        if (!devices.length) return 0;
        const tz = zoneOf(devices);
        if (!tz) return 0;
        if (ep.quietFor(prefs, 'urgent', tz, at)) return 0; // fuera de su horario: espera (no se apunta) y sale al terminar si todavía toca
        const now = urgentLib.localNow(at, tz);
        const done = endPriority.urgentSlots(personId, now.today);
        const canSummary = !done.includes('summary') && now.min >= urgentLib.SUMMARY_FROM && now.min < urgentLib.SUMMARY_TO;
        const canSoon = !done.includes('alert');
        if (!canSummary && !canSoon) return 0;
        const r = urgentLib.evaluate({ person, now, calendarRoutes, endPriority });
        if (canSummary && r.count > 0 && endPriority.urgentClaim(personId, now.today, 'summary')) {
            if (r.soon > 0) endPriority.urgentClaim(personId, now.today, 'alert'); // el resumen ya lo dijo: no se manda otro igual medio minuto después
            fire(devices, (lang) => ({ ...(mode === 'full' ? { title: '', body: tx(lang).urgentSummary(r.count) } : generic(lang, 1)), tag: 'mi-urgent', category: 'urgent' }));
            return 1;
        }
        if (canSoon && r.soon > 0 && endPriority.urgentClaim(personId, now.today, 'alert')) {
            fire(devices, (lang) => ({ ...(mode === 'full' ? { title: '', body: tx(lang).urgentSoon } : generic(lang, 1)), tag: 'mi-urgent-soon', category: 'urgent', high: true, ttl: 1800 })); // vale media hora: pasada esa hora ya no sirve
            return 1;
        }
        return 0;
    }
    // ---- Checador (2026-12-22, paso 4): los avisos de olvido de la persona. Devuelve cuántos mandó (0, 1). `nowMs` solo lo cambian las pruebas ----
    const clock12 = (min, lang) => { const h = Math.floor(min / 60) % 24; const m = String(min % 60).padStart(2, '0'); const h12 = (h % 12) || 12; return `${h12}:${m} ${lang === 'en' ? (h < 12 ? 'AM' : 'PM') : (h < 12 ? 'a. m.' : 'p. m.')}`; };
    function pollChk(personId, nowMs) {
        if (!endChecadorPersonal || !endChecadorPersonal.remindersOn()) return 0; // el interruptor GENERAL de SGN: cerrado de fábrica
        const at = Number.isFinite(nowMs) ? nowMs : Date.now();
        const person = store.getPerson(personId);
        if (!person || person.isDemo) return 0; // la demostración nunca manda avisos
        const prefs = person.pushPrefs;
        const mode = ep.pushModeFor(prefs, 'chk');
        if (mode === 'none') return 0; // apagado de fábrica
        const devices = store.pushDevices(personId);
        if (!devices.length) return 0;
        const tz = zoneOf(devices);
        if (!tz) return 0; // sin la zona del teléfono no se adivina la hora de la persona
        if (ep.quietFor(prefs, 'chk', tz, at)) return 0; // fuera de su horario: espera (no se apunta) y sale al terminar si todavía toca
        const ln = urgentLib.localNow(at, tz); const [y, mo, d] = ln.today.split('-').map(Number);
        const offsetMin = Math.round((Date.UTC(y, mo - 1, d) + ln.min * 60000 - Math.floor(at / 60000) * 60000) / 60000); // minutos al este de UTC en ese momento
        const due = endChecadorPersonal.remindersDue(personId, at, offsetMin);
        for (const x of due) {
            if (!endChecadorPersonal.claimNotice(personId, x.day, x.kind)) continue; // ese ya salió hoy (o esta semana)
            fire(devices, (lang) => {
                const t = tx(lang).chk;
                const body = x.kind === 'forgot_in' ? t.forgot_in(clock12(x.entryMin, lang)) : t[x.kind](x.hours);
                return { ...(mode === 'full' ? { title: '', body } : generic(lang, 1)), tag: `mi-chk-${x.kind}`, category: 'chk', ttl: 1800 };
            });
            return 1; // como mucho uno por revisión: el siguiente, si toca, sale en la próxima (30 s)
        }
        return 0;
    }
    let lastPrune = 0;
    function tick() {
        try {
            store.pruneOrphanPush();
            for (const id of store.personsWithPush()) {
                try { pollPerson(id); } catch (err) { console.error('[avisos mi cartera] persona', id, err && err.message); }
                try { pollUrgent(id); } catch (err) { console.error('[avisos mi cartera] lo urgente, persona', id, err && err.message); }
                try { pollChk(id); } catch (err) { console.error('[avisos mi cartera] checador, persona', id, err && err.message); }
            }
            if (Date.now() - lastPrune > 6 * 3600000) { lastPrune = Date.now(); store.prunePushSent(SENT_DAYS); if (endPriority) endPriority.urgentPrune(14); if (endChecadorPersonal) endChecadorPersonal.noticesPrune(14); }
        } catch (err) { console.error('[avisos mi cartera] revisión:', err && err.message); }
    }
    setInterval(tick, POLL_MS).unref();

    // ---- Seguridad: siempre sale, a todos los aparatos de la persona, sin importar nivel ni horario ----
    // pin_changed se manda ANTES de que se limpien los aparatos de las sesiones que el cambio cerró (esos teléfonos también se enteran); los demás solo a aparatos con sesión viva.
    const lastLockNotice = new Map();
    function notifySecurity(personId, kind) {
        try {
            const texts = TEXT.es.security[kind];
            if (!texts) return 0;
            if (kind === 'locked') {
                const last = lastLockNotice.get(personId) || 0;
                if (Date.now() - last < LOCK_NOTICE_GAP_MS) return 0;
                if (lastLockNotice.size > 500) lastLockNotice.clear();
                lastLockNotice.set(personId, Date.now());
            }
            if (kind !== 'pin_changed') store.pruneOrphanPush();
            const devices = store.pushDevices(personId);
            if (!devices.length) return 0;
            fire(devices, (lang) => { const [title, body] = tx(lang).security[kind]; return { title, body, tag: `mi-sec-${kind}`, urgent: true, category: 'security' }; });
            return devices.length;
        } catch (err) { console.error('[avisos mi cartera] seguridad:', err && err.message); return 0; }
    }

    // ---- rutas ----
    const tokenHashOf = (req) => ec.hashSessionToken(req.mi.sessionToken);
    const stateBody = (req) => {
        const person = req.mi.person; const hash = tokenHashOf(req);
        const devices = store.pushDevices(person.id);
        return { key: push.publicKey(), devices: devices.length, current: devices.some((d) => d.token_hash === hash), prefs: store.getPerson(person.id).pushPrefs };
    };
    app.get('/api/public/mi/push', pageLimiter, secure, withPerson, (req, res) => res.json(stateBody(req)));
    app.post('/api/public/mi/push/subscribe', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person; const body = req.body && typeof req.body === 'object' ? req.body : {};
        const s = body.subscription && typeof body.subscription === 'object' ? body.subscription : {};
        const keys = s.keys && typeof s.keys === 'object' ? s.keys : {};
        const wellFormed = typeof s.endpoint === 'string' && /^https:\/\/[^\s]{8,}$/.test(s.endpoint) && s.endpoint.length <= 700 && typeof keys.p256dh === 'string' && typeof keys.auth === 'string' && keys.p256dh.length <= 200 && keys.auth.length <= 100 && keys.p256dh && keys.auth;
        if (!wellFormed) return res.status(400).json({ code: 'PUSH_SUBSCRIPTION_INVALID' });
        if (!push.isAllowedPushEndpoint(s.endpoint)) return res.status(400).json({ code: 'PUSH_ENDPOINT_INVALID' });
        const saved = store.savePushDevice(person.id, req.mi.sessionToken, { endpoint: s.endpoint, p256dh: keys.p256dh, auth: keys.auth }, { platform: platformOf(req.get('user-agent')), lang: body.lang, tz: validTz(body.tz) ? body.tz : '' });
        if (saved.first) baseline(person);
        if (saved.created) logAct(person.id, 'push_on');
        res.status(saved.created ? 201 : 200).json(stateBody(req));
    });
    app.delete('/api/public/mi/push', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        if (store.removePushByToken(req.mi.person.id, req.mi.sessionToken)) logAct(req.mi.person.id, 'push_off');
        res.json(stateBody(req));
    });
    app.put('/api/public/mi/push/prefs', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person;
        const read = ep.readPushPrefs(req.body, person.pushPrefs);
        if (read.code) return res.status(400).json({ code: read.code });
        store.setPushPrefs(person.id, read.prefs);
        logAct(person.id, 'push_prefs');
        res.json(stateBody(req));
    });
    app.post('/api/public/mi/push/test', pageLimiter, secure, withPerson, testLimiter, async (req, res) => {
        const person = req.mi.person; const hash = tokenHashOf(req);
        const mine = store.pushDevices(person.id).filter((d) => d.token_hash === hash);
        if (!mine.length) return res.status(409).json({ code: 'NO_DEVICE' });
        const mode = person.pushPrefs.mode;
        const sent = await sendAll(mine, (lang) => (mode === 'full'
            ? { title: tx(lang).testFullTitle, body: tx(lang).testFullBody, tag: 'mi-test' }
            : { ...generic(lang, 1), tag: 'mi-test' }));
        res.json({ ok: sent > 0, sent, mode });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/push', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[avisos mi cartera] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { notifySecurity, pollPerson, pollUrgent, pollChk, tick };
};
