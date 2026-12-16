// ---------------------------------------------------------------------------
// App del cliente final (Mis clientes · giro barbería) — la página pública que abre el QR del negocio: /n/<clave> (Daniel, 2026-12-10).
// Se instala en el celular (Android «Instalar», iPhone «Agregar a pantalla de inicio»). La persona se registra con su celular y un PIN de 4 a 6 números, agenda y cancela sus citas, y borra su cuenta cuando quiera.
// El aparato guarda un token (localStorage) y lo manda como «Authorization: Bearer»; sin cookies. Todo lo que se muestra viene del servidor en el momento (servicios, equipo, horario, citas), así que un QR impreso nunca queda viejo.
// Marca del negocio (logo y color) y vocabulario del giro vienen en #ec-config. Los textos de esta página están aquí mismo (es/en) porque no carga los diccionarios del sistema. Rutas en endCustomersRoutes.js (/api/public/ec/<clave>/…).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const CFG = JSON.parse(document.getElementById('ec-config').textContent);
const BASE = `/api/public/ec/${CFG.token}`;
const KEY = `ec.${CFG.token}`;
const root = document.getElementById('ec-root');

// ---------- textos ----------
const D = {
    es: {
        pv_bar: 'Estás viendo {name} como la ve un cliente', pv_exit: 'Salir', pv_readonly: 'Es solo para mirar: aquí no se guarda nada.', pv_noBook: 'Es solo para mirar: no se creó ninguna cita.',
        pv_sample: 'Ejemplo: así ven tus clientes sus citas.', pv_account: 'Aquí tus clientes ven su nombre y su celular, y pueden cerrar sesión o borrar su cuenta.',
        walletBack: 'Mi cartera', walletBackLabel: 'Volver a Mi cartera', navHome: 'Inicio', navAppts: 'Citas', navAccount: 'Cuenta', loading: 'Cargando…', retry: 'Reintentar', back: 'Atrás', next: 'Siguiente', yes: 'Sí', no: 'No', close: 'Cerrar',
        brokenLink: 'Este enlace ya no funciona. Pídele al negocio su QR actual.', offline: 'No hay conexión. Revisa tu internet e intenta de nuevo.',
        authSub: 'Agenda tu cita en un momento.', tabRegister: 'Crear cuenta', tabLogin: 'Entrar',
        fName: 'Tu nombre', fPhone: 'Tu celular', fPhoneHint: 'Con lada, solo números.', fPin: 'Tu PIN', fPinHint: 'De 4 a 6 números. Con tu celular y tu PIN entras a tu cuenta; no lo compartas.',
        btnRegister: 'Crear mi cuenta', btnLogin: 'Entrar', sessionEnded: 'Tu sesión terminó. Entra otra vez.',
        hello: 'Hola, {name}', nextAppt: 'Tu próxima cita', noNext: 'No tienes citas próximas.', servicesTitle: 'Servicios', hoursTitle: 'Horario', closed: 'Cerrado', minutes: '{n} min',
        installTitle: 'Instala la app', installIos: 'En tu iPhone: toca Compartir (el cuadro con la flecha) y luego «Agregar a pantalla de inicio».', installAndroid: 'Instálala para abrirla como cualquier app.', installBtn: 'Instalar', installGeneric: 'En el menú de tu navegador elige «Instalar app» o «Agregar a pantalla de inicio».',
        apptsTitle: 'Mis citas', upcoming: 'Próximas', past: 'Anteriores', noUpcoming: 'No tienes citas próximas.', noPast: 'Aún no tienes citas anteriores.', withStaff: 'con {staff}', atSite: 'en {site}', cancelBtn: 'Cancelar cita',
        cancelAsk: '¿Cancelar tu cita del {when}?', cancelYes: 'Sí, cancelar', cancelNo: 'No, conservarla', cancelledToast: 'Tu cita se canceló.',
        st_pending: 'Por confirmar', st_confirmed: 'Confirmada', st_cancelled: 'Cancelada', st_done: 'Realizada',
        arrivedNote: 'Ya te recibieron · llegada a las {time}', onWayBtn: 'Voy en camino', onWayNote: 'Avisaste que ya vas en camino.', onWayDone: 'Listo: avisamos al negocio que vas en camino.',
        visitService: 'Servicio', visitAmount: 'Cobrado', visitNote: 'Nota del negocio', visitPhotos: 'Fotos que el negocio te compartió', photoKind_before: 'Antes', photoKind_after: 'Después', photoOpen: 'Ver la foto',
        pickSite: 'Elige la sucursal', pickService: 'Elige el servicio', pickStaff: 'Elige a tu {staffL}', pickWhen: 'Elige día y hora', review: 'Revisa y confirma', today: 'Hoy',
        noHours: 'No hay horas libres ese día. Prueba con otro.', pickDayFirst: 'Elige un día para ver las horas libres.', loadingHours: 'Buscando horas libres…',
        // Ofertas de mis aliados: la cita pedida con el precio de una oferta (Mi cartera › Aliados › «Pedir con esta oferta»)
        o_title: 'Oferta: {title}', o_was: 'antes {price}', o_free: 'Gratis', o_chip: 'con oferta',
        o_legend: 'Los días con ● valen la oferta «{title}»: {price} (antes {list}).', o_notday: 'Ese día no vale la oferta «{title}»: tu cita quedaría a precio normal ({price}). Elige un día con ● para usarla.',
        o_review: 'Oferta', o_review_note: 'Tu cita queda con el precio de oferta. Aquí no se paga: pagas en el negocio.', o_appt: 'Con oferta: {title} · antes {price}',
        o_start_gone: 'La oferta ya no está disponible. Puedes agendar a precio normal.', o_na_tail: 'Si confirmas, tu cita queda a precio normal.',
        e_OFFER_NA_DEFAULT: 'La oferta ya no está disponible.', e_OFFER_NA_EXPIRED: 'La oferta ya terminó.', e_OFFER_NA_NOT_YET: 'La oferta todavía no empieza.', e_OFFER_NA_DAY: 'La oferta no vale ese día de la semana.',
        e_OFFER_NA_FULL: 'Ya se agotaron los lugares de la oferta.', e_OFFER_NA_USED: 'Ya usaste esta oferta: vale una sola vez por persona.', e_OFFER_NA_NOT_ALLY: 'Esta oferta es solo para los aliados del negocio.', e_OFFER_BAD: 'No pudimos usar esa oferta.',
        sSite: 'Sucursal', sService: 'Servicio', sStaff: 'Atiende', sDay: 'Día', sHour: 'Hora', sPrice: 'Precio', confirmBook: 'Confirmar y agendar', booked: 'Tu cita quedó agendada. El negocio la confirmará.',
        noServices: 'Este negocio aún no tiene servicios disponibles. Intenta más tarde.', noStaff: 'Este negocio aún no tiene quién atienda. Intenta más tarde.', noDays: 'No hay días disponibles por ahora.',
        accountTitle: 'Mi cuenta', aName: 'Nombre', aPhone: 'Celular', lang: 'Idioma', theme: 'Apariencia', themeAuto: 'Automático', themeLight: 'Claro', themeDark: 'Oscuro', logout: 'Cerrar sesión', loggedOut: 'Saliste de tu cuenta.',
        deleteAcct: 'Borrar mi cuenta y mis datos', deleteAsk: 'Se cancelarán tus citas próximas y se borrarán tu nombre y tu celular de este negocio. Esto no se puede deshacer. Escribe tu PIN para confirmar.', deleteBtn: 'Borrar todo', deleted: 'Tu cuenta y tus datos se borraron.',
        e_NAME: 'Escribe tu nombre.', e_PHONE: 'Escribe tu celular completo, solo números (de 8 a 15 dígitos).', e_PIN: 'El PIN debe ser de 4 a 6 números.', e_PHONE_TAKEN: 'Ese celular ya tiene cuenta. Entra con tu PIN.',
        e_BAD_CREDENTIALS: 'Celular o PIN incorrectos.', e_BAD_LEFT: 'Celular o PIN incorrectos. Te quedan {n} intentos.', e_LOCKED: 'Demasiados intentos. Vuelve a intentar en {n} min.', e_UNAUTHENTICATED: 'Tu sesión terminó. Entra otra vez.',
        e_SLOT_TAKEN: 'Esa hora ya se ocupó. Elige otra.', e_LIMIT: 'Ya tienes el máximo de citas pendientes. Cancela una o espera a que pase.', e_CUSTOMER_BUSY: 'Ya tienes una cita a esa hora.',
        e_SITE: 'Esa sucursal ya no está disponible. Elige otra.', e_SERVICE: 'Ese servicio ya no está disponible.', e_STAFF: 'Esa persona ya no está disponible.', e_DATE: 'Ese día no está disponible.', e_NO_STAFF: 'No hay quién atienda ese día. Elige otro.',
        e_NOT_FOUND: 'Eso ya no existe.', e_NOT_CANCELLABLE: 'Esta cita ya no se puede cancelar.', e_NOT_ON_MY_WAY: 'Ya no se puede avisar «voy en camino» de esta cita.', e_RATE_LIMIT: 'Muchas solicitudes. Espera un momento e intenta de nuevo.', e_ERROR: 'Algo salió mal. Intenta de nuevo.',
        // suscripción (Cobro, pieza 3): se paga en el negocio; la app solo avisa y muestra cómo va
        m_title: 'Tu suscripción', m_price: '{price} al mes', m_trial: 'Prueba gratis hasta el {date}.', m_active: 'Activa hasta el {date}.', m_pending: 'Por confirmar pago. Avisaste que pagarás en el negocio; cuando reciba tu pago, lo confirma.',
        m_expired: 'Tu suscripción terminó el {date}. Para pedir otra cita, paga en el negocio.', m_none: 'Para pedir citas necesitas una suscripción. Paga en el negocio.',
        m_payBtn: 'Pagaré en el negocio', m_payNote: 'El pago se hace en el negocio, no aquí: esta app no guarda tarjetas ni cobra.', m_requestedToast: 'Listo: avisamos al negocio que pagarás.', m_blockedHint: 'Para pedir una cita necesitas tu suscripción al corriente.',
        e_MEMBERSHIP: 'Para pedir una cita necesitas tu suscripción al corriente. Paga en el negocio.', e_MEMBERSHIP_OFF: 'Este negocio todavía no cobra suscripción.', e_ALREADY_ACTIVE: 'Tu suscripción ya está activa.',
        days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    },
    en: {
        pv_bar: 'You are viewing {name} as a customer sees it', pv_exit: 'Exit', pv_readonly: 'View only: nothing is saved here.', pv_noBook: 'View only: no appointment was created.',
        pv_sample: 'Example: this is how your customers see their appointments.', pv_account: 'Here your customers see their name and mobile number, and can log out or delete their account.',
        walletBack: 'My wallet', walletBackLabel: 'Back to My wallet', navHome: 'Home', navAppts: 'Bookings', navAccount: 'Account', loading: 'Loading…', retry: 'Retry', back: 'Back', next: 'Next', yes: 'Yes', no: 'No', close: 'Close',
        brokenLink: 'This link no longer works. Ask the business for its current QR.', offline: 'No connection. Check your internet and try again.',
        authSub: 'Book your appointment in a moment.', tabRegister: 'Sign up', tabLogin: 'Log in',
        fName: 'Your name', fPhone: 'Your mobile number', fPhoneHint: 'Include area code, digits only.', fPin: 'Your PIN', fPinHint: '4 to 6 digits. You log in with your mobile number and PIN; do not share it.',
        btnRegister: 'Create my account', btnLogin: 'Log in', sessionEnded: 'Your session ended. Please log in again.',
        hello: 'Hi, {name}', nextAppt: 'Your next appointment', noNext: 'You have no upcoming appointments.', servicesTitle: 'Services', hoursTitle: 'Opening hours', closed: 'Closed', minutes: '{n} min',
        installTitle: 'Install the app', installIos: 'On your iPhone: tap Share (the square with the arrow) and then “Add to Home Screen”.', installAndroid: 'Install it to open it like any other app.', installBtn: 'Install', installGeneric: 'In your browser menu choose “Install app” or “Add to Home Screen”.',
        apptsTitle: 'My bookings', upcoming: 'Upcoming', past: 'Past', noUpcoming: 'You have no upcoming appointments.', noPast: 'You have no past appointments yet.', withStaff: 'with {staff}', atSite: 'at {site}', cancelBtn: 'Cancel appointment',
        cancelAsk: 'Cancel your appointment on {when}?', cancelYes: 'Yes, cancel', cancelNo: 'No, keep it', cancelledToast: 'Your appointment was cancelled.',
        st_pending: 'To confirm', st_confirmed: 'Confirmed', st_cancelled: 'Cancelled', st_done: 'Done',
        arrivedNote: 'You were received · arrival at {time}', onWayBtn: 'I\'m on my way', onWayNote: 'You said you are on your way.', onWayDone: 'Done: we told the business you are on your way.',
        visitService: 'Service', visitAmount: 'Charged', visitNote: 'Note from the business', visitPhotos: 'Photos the business shared with you', photoKind_before: 'Before', photoKind_after: 'After', photoOpen: 'See the photo',
        pickSite: 'Choose the branch', pickService: 'Choose the service', pickStaff: 'Pick your {staffL}', pickWhen: 'Choose day and time', review: 'Review and confirm', today: 'Today',
        noHours: 'No free times that day. Try another one.', pickDayFirst: 'Pick a day to see the free times.', loadingHours: 'Looking for free times…',
        // Offers for allies: the appointment booked at the price of an offer (My portfolio › Allies › “Ask with this offer”)
        o_title: 'Offer: {title}', o_was: 'was {price}', o_free: 'Free', o_chip: 'with offer',
        o_legend: 'Days marked ● have the offer “{title}”: {price} (was {list}).', o_notday: 'The offer “{title}” is not valid that day: your appointment would be at the normal price ({price}). Pick a day marked ● to use it.',
        o_review: 'Offer', o_review_note: 'Your appointment keeps the offer price. Nothing is paid here: you pay at the business.', o_appt: 'With offer: {title} · was {price}',
        o_start_gone: 'The offer is no longer available. You can book at the normal price.', o_na_tail: 'If you confirm, your appointment will be at the normal price.',
        e_OFFER_NA_DEFAULT: 'The offer is no longer available.', e_OFFER_NA_EXPIRED: 'The offer has ended.', e_OFFER_NA_NOT_YET: 'The offer has not started yet.', e_OFFER_NA_DAY: 'The offer is not valid on that day of the week.',
        e_OFFER_NA_FULL: 'The offer has no places left.', e_OFFER_NA_USED: 'You already used this offer: it is valid once per person.', e_OFFER_NA_NOT_ALLY: 'This offer is only for the business’s allies.', e_OFFER_BAD: 'We could not use that offer.',
        sSite: 'Branch', sService: 'Service', sStaff: 'With', sDay: 'Day', sHour: 'Time', sPrice: 'Price', confirmBook: 'Confirm and book', booked: 'Your appointment is booked. The business will confirm it.',
        noServices: 'This business has no services available yet. Please try later.', noStaff: 'This business has nobody to attend yet. Please try later.', noDays: 'There are no days available right now.',
        accountTitle: 'My account', aName: 'Name', aPhone: 'Mobile number', lang: 'Language', theme: 'Appearance', themeAuto: 'Automatic', themeLight: 'Light', themeDark: 'Dark', logout: 'Log out', loggedOut: 'You logged out.',
        deleteAcct: 'Delete my account and data', deleteAsk: 'Your upcoming appointments will be cancelled and your name and mobile number will be erased from this business. This cannot be undone. Enter your PIN to confirm.', deleteBtn: 'Delete everything', deleted: 'Your account and data were deleted.',
        e_NAME: 'Enter your name.', e_PHONE: 'Enter your full mobile number, digits only (8 to 15 digits).', e_PIN: 'The PIN must be 4 to 6 digits.', e_PHONE_TAKEN: 'That number already has an account. Log in with your PIN.',
        e_BAD_CREDENTIALS: 'Wrong mobile number or PIN.', e_BAD_LEFT: 'Wrong mobile number or PIN. {n} attempts left.', e_LOCKED: 'Too many attempts. Try again in {n} min.', e_UNAUTHENTICATED: 'Your session ended. Please log in again.',
        e_SLOT_TAKEN: 'That time was just taken. Pick another.', e_LIMIT: 'You already have the maximum of pending appointments. Cancel one or wait for it to pass.', e_CUSTOMER_BUSY: 'You already have an appointment at that time.',
        e_SITE: 'That branch is no longer available. Pick another.', e_SERVICE: 'That service is no longer available.', e_STAFF: 'That person is no longer available.', e_DATE: 'That day is not available.', e_NO_STAFF: 'Nobody is available that day. Pick another.',
        e_NOT_FOUND: 'That no longer exists.', e_NOT_CANCELLABLE: 'This appointment can no longer be cancelled.', e_NOT_ON_MY_WAY: 'You can no longer say “on my way” for this appointment.', e_RATE_LIMIT: 'Too many requests. Wait a moment and try again.', e_ERROR: 'Something went wrong. Please try again.',
        // subscription (Billing, piece 3): it is paid at the business; the app only tells it and shows how it is going
        m_title: 'Your subscription', m_price: '{price} per month', m_trial: 'Free trial until {date}.', m_active: 'Active until {date}.', m_pending: 'Payment to confirm. You said you will pay at the business; once it receives your payment, it confirms it.',
        m_expired: 'Your subscription ended on {date}. To book another appointment, pay at the business.', m_none: 'To book appointments you need a subscription. Pay at the business.',
        m_payBtn: 'I will pay at the business', m_payNote: 'You pay at the business, not here: this app does not store cards or charge anything.', m_requestedToast: 'Done: we told the business you will pay.', m_blockedHint: 'To book an appointment your subscription must be up to date.',
        e_MEMBERSHIP: 'To book an appointment your subscription must be up to date. Pay at the business.', e_MEMBERSHIP_OFF: 'This business does not charge a subscription yet.', e_ALREADY_ACTIVE: 'Your subscription is already active.',
        days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    },
};
const store = {
    get(k, fallback) { try { const v = localStorage.getItem(`${KEY}.${k}`); return v === null ? fallback : v; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(`${KEY}.${k}`, v); } catch { /* sin almacenamiento: la app sigue sirviendo, solo no recuerda */ } },
    del(k) { try { localStorage.removeItem(`${KEY}.${k}`); } catch { /* igual */ } },
};
// el idioma y la apariencia valen para toda la página del negocio; se recuerdan en este aparato
let lang = store.get('lang', '') || ((navigator.language || 'es').toLowerCase().startsWith('en') ? 'en' : 'es');
if (!D[lang]) lang = 'es';
let themePref = store.get('theme', 'auto');
const T = (key, params) => String((D[lang][key] ?? D.es[key] ?? key)).replace(/\{(\w+)\}/g, (_, n) => (params && params[n] !== undefined ? params[n] : `{${n}}`));
const vocab = () => (CFG.vocab && (CFG.vocab[lang] || CFG.vocab.es)) || {};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (lang === 'en' ? 'en-US' : 'es-MX');

// ---------- apariencia ----------
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
    const dark = themePref === 'dark' || (themePref === 'auto' && darkQuery && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.lang = lang;
}
if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
applyTheme();

// ---------- fechas y precios (el servidor manda día «2026-12-12» y hora «16:00» ya en la hora del negocio: se escriben tal cual, sin convertir) ----------
const dateObj = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const fmtDate = (date) => { const d = dateObj(date); return d ? d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; };
const fmtTime = (time) => {
    const m = /^(\d{2}):(\d{2})$/.exec(time || '');
    if (!m) return '';
    if (lang !== 'en') return `${m[1]}:${m[2]}`;
    const h = Number(m[1]); return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
// La moneda es la del plan del negocio (viene en info); cada cita trae la suya, la del momento en que se agendó.
const fmtPrice = (price, currency) => {
    const code = currency || (S.info && S.info.currency) || 'MXN';
    try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: code, minimumFractionDigits: Number(price) % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(Number(price || 0)); } catch { return `$${Number(price || 0)}`; }
};
const whenText = (a) => `${fmtDate(a.date)} · ${fmtTime(a.time)}`;
const fmtShort = (date) => { const d = dateObj(date); return d ? d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; };

// ---------- estado ----------
const S = { info: null, broken: false, session: null, me: null, tab: 'home', authMode: 'register', booking: null, modal: null, loading: true, installEvent: null, notice: '' };
try { const raw = store.get('session', ''); if (raw) S.session = JSON.parse(raw); } catch { S.session = null; }
// «Ver como cliente» (Daniel, 2026-12-14; Mi cartera › Servicios › Mi negocio): el DUEÑO del negocio mira esta página como la ve un cliente, SOLO PARA MIRAR y con datos de ejemplo. La marca vive en la sesión de ESTA pestaña
// (la pone Mi cartera tras comprobar en el servidor que el negocio es suyo). No da ningún permiso: solo cambia lo que esta página enseña. Sin sesión de cliente ni de nadie: no se guarda nada y no se manda nada con sesión.
const PREVIEW = (() => { try { return window.sessionStorage.getItem('ec.preview') === CFG.token; } catch { return false; } })(); // la marca guarda la clave del negocio: vale solo para ESE negocio en esta pestaña
if (PREVIEW) S.session = { token: '', name: 'Ana Pérez López', phone: '55 1234 5678' };

// ---------- red ----------
async function api(method, path, body) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (S.session && S.session.token) headers.Authorization = `Bearer ${S.session.token}`;
    let res;
    try { res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' }); } catch { throw { code: 'OFFLINE' }; }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign({ status: res.status }, data, { code: data.code || (res.status === 429 ? 'RATE_LIMIT' : 'ERROR') });
    return data;
}
function errText(err) {
    const code = (err && err.code) || 'ERROR';
    if (code === 'OFFLINE') return T('offline');
    if (code === 'LOCKED') { const mins = err.until ? Math.max(1, Math.ceil((Date.parse(err.until) - Date.now()) / 60000)) : 15; return T('e_LOCKED', { n: mins }); }
    if (code === 'BAD_CREDENTIALS' && typeof err.attemptsLeft === 'number') return T('e_BAD_LEFT', { n: err.attemptsLeft });
    const key = `e_${code}`;
    return (D[lang][key] || D.es[key]) ? T(key) : T('e_ERROR');
}
function toast(text) {
    const el = document.createElement('div');
    el.className = 'ec-toast'; el.setAttribute('role', 'status'); el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3600);
}
function endSession(message) {
    S.session = null; S.me = null; S.booking = null; S.modal = null; S.tab = 'home';
    store.del('session');
    S.notice = message || '';
    render();
}
async function loadInfo() {
    try { S.info = await api('GET', '/info'); S.broken = false; } catch (err) { if (err.status === 404) S.broken = true; return err; }
    return null;
}
// La cita de ejemplo del modo «Ver como cliente»: con el primer servicio y el primer día libre del propio negocio; marcada como ejemplo, sin botones
function previewMe() {
    const info = S.info || {}; const svc = (info.services && info.services[0]) || null; const staff = (info.staff && info.staff[0]) || null; const date = (info.dates && info.dates[0]) || info.today || '';
    const sample = svc && date ? [{ id: 0, sample: true, date, time: '10:30', status: 'confirmed', serviceName: svc.name, price: svc.price, currency: info.currency, staffName: staff ? staff.name : '', siteName: '', cancellable: false, canOnMyWay: false, arrived: false, onMyWay: false, visit: null }] : [];
    return { customer: { name: S.session.name, phone: S.session.phone }, upcoming: sample, past: [], membership: null };
}
async function loadMe(quiet) {
    if (!S.session) return;
    if (PREVIEW) { S.me = previewMe(); return; }
    try {
        const me = await api('GET', '/me');
        const changed = JSON.stringify(me) !== JSON.stringify(S.me);
        S.me = me;
        if (changed && (!quiet || canAutoRender())) render();
    } catch (err) {
        if (err.code === 'UNAUTHENTICATED') endSession(T('sessionEnded'));
        else if (!quiet) toast(errText(err));
    }
}
// no se repinta lo que la persona está llenando
const canAutoRender = () => !S.modal && !S.booking && S.session && ['home', 'appts'].includes(S.tab);

// ---------- piezas ----------
const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
    appts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    account: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.2-4 4.2-6 8-6s6.8 2 8 6"/></svg>',
};
// «Mi cartera» (Pulido, 2026-12-12): si la persona llegó desde la página /mi (la marca la pone «Abrir» en la sesión de esta pestaña y /mi la quita al cargar), la barra trae el botón de volver. Entrando por el QR del negocio no sale.
const fromWallet = () => { try { return window.sessionStorage.getItem('ec.fromMi') === '1'; } catch { return false; } };
const header = () => `<header class="ec-top">${CFG.logoUrl ? `<img class="ec-logo" src="${esc(CFG.logoUrl)}" alt="">` : `<span class="ec-logo ec-logo-ph" aria-hidden="true">${esc(Array.from(CFG.shortName || CFG.name || '?')[0] || '?').toUpperCase()}</span>`}<div class="ec-brand"><strong>${esc(CFG.name)}</strong></div>${fromWallet() ? `<a class="ec-wallet-back" href="/mi" aria-label="${esc(T('walletBackLabel'))}"><span aria-hidden="true">‹</span> ${esc(T('walletBack'))}</a>` : ''}</header>`;
const previewBar = () => `<div class="ec-pv" role="status"><span>${esc(T('pv_bar', { name: CFG.name }))}</span><button type="button" class="ec-pv-exit" data-act="pv-exit">${esc(T('pv_exit'))}</button></div>`;
const chrome = () => (PREVIEW ? `<div class="ec-pv-wrap">${previewBar()}${header()}</div>` : header());
const statusChip = (s) => `<span class="ec-status ${esc(s)}">${esc(T(`st_${s}`))}</span>`;
// Lo que el negocio compartió de una visita ya realizada: lo cobrado, su nota y SOLO las fotos que el trabajador te mostró (las demás ni existen para ti)
function visitBlock(a) {
    const v = a.visit;
    const rows = [[T('visitService'), v.serviceName], v.amount !== null && v.amount !== undefined ? [T('visitAmount'), fmtPrice(v.amount, a.currency)] : null].filter(Boolean);
    return `<div class="ec-visit"><div class="ec-sum">${rows.map(([k, val]) => `<div><span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('')}</div>
        ${v.note ? `<p class="ec-note">${esc(T('visitNote'))}: ${esc(v.note)}</p>` : ''}
        ${v.photos && v.photos.length ? `<div class="ec-photos" role="group" aria-label="${esc(T('visitPhotos'))}">${v.photos.map((p) => `<button type="button" class="ec-photo" data-act="photo-open" data-appt="${a.id}" data-photo="${p.id}" aria-label="${esc(T('photoOpen'))}: ${esc(T(`photoKind_${p.kind}`))}"><img data-photo="${a.id}/${p.id}" alt="" width="96" height="96"><small>${esc(T(`photoKind_${p.kind}`))}</small></button>`).join('')}</div>` : ''}</div>`;
}
function apptCard(a, withCancel) {
    const canCancel = withCancel && a.cancellable;
    return `<article class="ec-appt"><div class="ec-appt-top"><div><div class="ec-appt-when">${esc(fmtDate(a.date))}</div><div class="ec-appt-when">${esc(fmtTime(a.time))}</div></div>${statusChip(a.status)}</div>
        <div class="ec-appt-what">${esc(a.serviceName)} · ${a.offer && !(Number(a.price) > 0) ? esc(T('o_free')) : esc(fmtPrice(a.price, a.currency))}${a.staffName ? ` · ${esc(T('withStaff', { staff: a.staffName }))}` : ''}</div>
        ${a.offer ? `<div class="ec-appt-what ec-offer-tag">${esc(T('o_appt', { title: a.offer.title, price: fmtPrice(a.offer.listPrice, a.currency) }))}</div>` : ''}
        ${a.siteName ? `<div class="ec-appt-what">${esc(T('atSite', { site: a.siteName }))}</div>` : ''}
        ${a.sample ? `<p class="ec-note">${esc(T('pv_sample'))}</p>` : ''}
        ${a.arrived ? `<p class="ec-note ec-arrived" role="status">${esc(T('arrivedNote', { time: fmtTime(a.arrivedTime) }))}</p>` : (a.onMyWay ? `<p class="ec-note" role="status">${esc(T('onWayNote'))}</p>` : '')}
        ${canCancel || a.canOnMyWay ? `<div class="ec-appt-actions">${a.canOnMyWay ? `<button type="button" class="ec-btn small" data-act="on-my-way" data-id="${a.id}">${esc(T('onWayBtn'))}</button>` : ''}${canCancel ? `<button type="button" class="ec-btn ghost small" data-act="cancel-ask" data-id="${a.id}">${esc(T('cancelBtn'))}</button>` : ''}</div>` : ''}
        ${a.visit ? visitBlock(a) : ''}</article>`;
}
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard() {
    if (PREVIEW || isStandalone()) return '';
    if (S.installEvent) return `<section class="ec-card ec-install"><p><strong>${esc(T('installTitle'))}.</strong> ${esc(T('installAndroid'))}</p><button type="button" class="ec-btn small" data-act="install">${esc(T('installBtn'))}</button></section>`;
    if (isIos()) return `<section class="ec-card"><h3>${esc(T('installTitle'))}</h3><p class="ec-muted" style="margin:0">${esc(T('installIos'))}</p></section>`;
    return '';
}

// ---------- pantallas ----------
function authView() {
    const reg = S.authMode === 'register';
    return `<main class="ec-main"><div class="ec-hero">${CFG.logoUrl ? `<img class="ec-logo" src="${esc(CFG.logoUrl)}" alt="">` : ''}<h1>${esc(CFG.name)}</h1><p class="ec-muted" style="margin:0">${esc(T('authSub'))}</p></div>
        ${S.notice ? `<p class="ec-note" role="status">${esc(S.notice)}</p>` : ''}
        <div class="ec-seg" role="group" style="justify-self:center"><button type="button" data-act="auth-mode" data-mode="register" aria-pressed="${reg}">${esc(T('tabRegister'))}</button><button type="button" data-act="auth-mode" data-mode="login" aria-pressed="${!reg}">${esc(T('tabLogin'))}</button></div>
        <form class="ec-card ec-auth" id="ec-auth-form" novalidate>
            ${reg ? `<div class="ec-field"><label for="ec-name">${esc(T('fName'))}</label><input id="ec-name" name="name" type="text" autocomplete="name" maxlength="60" required></div>` : ''}
            <div class="ec-field"><label for="ec-phone">${esc(T('fPhone'))}</label><input id="ec-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required><span class="ec-muted">${esc(T('fPhoneHint'))}</span></div>
            <div class="ec-field"><label for="ec-pin">${esc(T('fPin'))}</label><input id="ec-pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="${reg ? 'new-password' : 'current-password'}" maxlength="6" required>${reg ? `<span class="ec-muted">${esc(T('fPinHint'))}</span>` : ''}</div>
            <p class="ec-err" id="ec-auth-err" role="alert" hidden></p>
            <button type="submit" class="ec-btn block" id="ec-auth-go">${esc(T(reg ? 'btnRegister' : 'btnLogin'))}</button>
        </form>${langSwitch()}</main>`;
}
const langSwitch = () => `<div class="ec-seg" role="group" style="justify-self:center"><button type="button" data-act="lang" data-lang="es" aria-pressed="${lang === 'es'}">Español</button><button type="button" data-act="lang" data-lang="en" aria-pressed="${lang === 'en'}">English</button></div>`;

// ---- suscripción (Cobro, pieza 3) ----
// Sin precio definido el servidor manda state 'off' (applies:false): no se dibuja nada y la app funciona como siempre. Pedir cita solo se bloquea con 'none', 'pending' o 'expired'.
const memberOf = () => (S.me && S.me.membership && S.me.membership.applies ? S.me.membership : null);
const memberBlocks = () => { const m = memberOf(); return !!(m && !m.canBook); };
function memberCard() {
    const m = memberOf();
    if (!m) return '';
    const text = T(`m_${m.state}`, { date: fmtShort(m.until) });
    const canRequest = m.state !== 'active' && !m.requested;
    return `<section class="ec-card ec-member" data-state="${esc(m.state)}" aria-labelledby="ec-member-h"><div class="ec-card-title"><h2 id="ec-member-h">${esc(T('m_title'))}</h2><b>${esc(T('m_price', { price: fmtPrice(m.price, m.currency) }))}</b></div>
        <p class="ec-member-state" role="status">${esc(m.state === 'trial' && m.requested ? `${text} ${T('m_pending')}` : text)}</p>
        ${canRequest ? `<button type="button" class="ec-btn block" data-act="member-request">${esc(T('m_payBtn'))}</button><p class="ec-muted ec-member-note">${esc(T('m_payNote'))}</p>` : ''}</section>`;
}
// el botón de pedir cita: con la suscripción al corriente (o sin precio) se ve como siempre; si no, apagado con su motivo
const bookButton = () => (memberBlocks()
    ? `<button type="button" class="ec-btn block" data-act="book-start" disabled aria-describedby="ec-book-hint">${esc(vocab().book || '')}</button><p class="ec-muted ec-member-note" id="ec-book-hint">${esc(T('m_blockedHint'))}</p>`
    : `<button type="button" class="ec-btn block" data-act="book-start">${esc(vocab().book || '')}</button>`);
function homeView() {
    const v = vocab(); const info = S.info; const next = (S.me && S.me.upcoming && S.me.upcoming[0]) || null;
    const hours = info.schedule || [];
    const order = [1, 2, 3, 4, 5, 6, 0];
    return `<main class="ec-main"><h1>${esc(T('hello', { name: (S.me && S.me.customer.name) || (S.session && S.session.name) || '' }))}</h1>
        ${memberCard()}
        <section class="ec-card"><h2>${esc(T('nextAppt'))}</h2>${next ? apptCard(next, true) : `<p class="ec-muted" style="margin:0">${esc(T('noNext'))}</p>`}
            ${bookButton()}</section>
        ${installCard()}
        ${info.services.length ? `<section class="ec-card"><h2>${esc(T('servicesTitle'))}</h2><div class="ec-sum">${info.services.map((s) => `<div><span>${esc(s.name)} <small>· ${esc(T('minutes', { n: s.durationMin }))}</small></span><b>${esc(fmtPrice(s.price))}</b></div>`).join('')}</div></section>` : ''}
        <section class="ec-card"><h2>${esc(T('hoursTitle'))}</h2><div class="ec-sum">${order.map((d) => `<div><span>${esc(D[lang].days[d].replace(/^./, (c) => c.toUpperCase()))}</span><b>${hours[d] ? `${esc(fmtTime(hours[d].open))} – ${esc(fmtTime(hours[d].close))}` : esc(T('closed'))}</b></div>`).join('')}</div></section></main>`;
}
function apptsView() {
    const me = S.me || { upcoming: [], past: [] };
    return `<main class="ec-main"><h1>${esc(T('apptsTitle'))}</h1>
        ${memberBlocks() ? memberCard() : ''}
        ${bookButton()}
        <section class="ec-list"><h2>${esc(T('upcoming'))}</h2>${me.upcoming.length ? me.upcoming.map((a) => apptCard(a, true)).join('') : `<p class="ec-empty">${esc(T('noUpcoming'))}</p>`}</section>
        <section class="ec-list"><h2>${esc(T('past'))}</h2>${me.past.length ? me.past.map((a) => apptCard(a, false)).join('') : `<p class="ec-empty">${esc(T('noPast'))}</p>`}</section></main>`;
}
function accountView() {
    const me = (S.me && S.me.customer) || S.session || {};
    return `<main class="ec-main"><h1>${esc(T('accountTitle'))}</h1>
        <section class="ec-card"><div class="ec-sum"><div><span>${esc(T('aName'))}</span><b>${esc(me.name)}</b></div><div><span>${esc(T('aPhone'))}</span><b>${esc(me.phone)}</b></div></div></section>
        <section class="ec-card"><div class="ec-card-title"><h3>${esc(T('lang'))}</h3>${langSwitch().replace(' style="justify-self:center"', '')}</div>
            <div class="ec-card-title"><h3>${esc(T('theme'))}</h3><div class="ec-seg" role="group">${['auto', 'light', 'dark'].map((m) => `<button type="button" data-act="theme" data-theme="${m}" aria-pressed="${themePref === m}">${esc(T(`theme${m[0].toUpperCase()}${m.slice(1)}`))}</button>`).join('')}</div></div></section>
        ${installCard()}
        ${PREVIEW ? `<p class="ec-note">${esc(T('pv_account'))}</p>` : `<button type="button" class="ec-btn ghost block" data-act="logout">${esc(T('logout'))}</button>
        <button type="button" class="ec-btn danger block" data-act="delete-ask">${esc(T('deleteAcct'))}</button>`}</main>`;
}
// ---- agendar ----
const bookingServices = () => S.info.services;
const bookingStaff = () => S.info.staff;
// Con 2 o más sucursales activas el negocio manda su lista (info.branches) y se escoge la sucursal primero; si no, no se pregunta nada.
// «Pedir» desde Aliados (Mi cartera): Mi cartera deja en esta pestaña la marca «<clave>:<servicio>»; al abrir, el agendado empieza con ese servicio ya escogido (solo si la marca es de ESTE negocio)
// «<clave>:<servicio>» o «<clave>:<servicio>:<quién atiende>» (Aliados › «Pedir de nuevo» lleva también a quien te atendió la última vez) o «…:<quién atiende o 0>:<oferta>» (Aliados › «Pedir con esta oferta»)
// Ofertas de mis aliados: la oferta vale por el día de la CITA (en la hora del negocio): desde/hasta y, si trae, solo ciertos días de la semana (1 = lunes … 7 = domingo). El servidor la vuelve a revisar al agendar.
const isoDow = (date) => (dateObj(date).getUTCDay() + 6) % 7 + 1;
const offerOn = (o, date) => !!(o && date && date >= o.from && (!o.to || date <= o.to) && (!o.days.length || o.days.includes(isoDow(date))));
// la oferta que viene escogida solo cuenta mientras el servicio escogido sea el suyo (si la persona cambia de servicio, se agenda normal)
const curOffer = (b) => (b && b.offerPre && !b.offerDropped && b.service && b.service.id === b.offerPre.serviceId ? b.offerPre : null);
const offerPrice = (p) => (Number(p) > 0 ? fmtPrice(p) : T('o_free'));
const takePick = () => { try { const v = window.sessionStorage.getItem('ec.pick') || ''; window.sessionStorage.removeItem('ec.pick'); const m = /^([A-Za-z0-9_-]{22}):(\d{1,10})(?::(\d{1,10}))?(?::(\d{1,10}))?$/.exec(v); return m && m[1] === CFG.token ? { svc: Number(m[2]), staff: Number(m[3] || 0), offer: Number(m[4] || 0) } : null; } catch { return null; } };
const needSite = () => !!(S.info && S.info.branches && S.info.branches.length >= 2);
const firstStep = () => (needSite() ? 0 : 1);
// el servicio que se escogió en Aliados: el agendado empieza ya con él (si el negocio tiene varias sucursales, primero se escoge la sucursal)
// staffId (opcional): quien te atendió la última vez; si todavía está en el equipo se escoge él y se salta directo al día y la hora, si no, se te deja escoger como siempre
function bookWithService(id, staffId, offer) {
    const svc = (S.info && S.info.services || []).find((x) => x.id === id);
    if (!svc) return;
    bookStart();
    const b = S.booking; if (!b) return;
    b.service = svc; b.offerPre = offer && offer.serviceId === svc.id ? offer : null;
    if (b.step === 1) {
        const member = (staffId && S.info.staff.find((m) => m.id === staffId)) || (S.info.staff.length === 1 ? S.info.staff[0] : null);
        if (member) { b.step = 3; b.staff = member.id; b.staffName = member.name; } else b.step = 2;
    }
    render();
}
function bookStart() {
    if (memberBlocks()) { S.tab = 'home'; toast(T('e_MEMBERSHIP')); render(); return; }
    S.booking = { step: firstStep(), site: 0, siteName: '', service: null, staff: 0, staffName: '', date: '', time: '', slots: null, loadingSlots: false, error: '', offerPre: null, offerDropped: false };
    S.tab = 'appts';
    render();
}
const stepIndicator = (n) => `<div class="ec-steps" aria-hidden="true">${(needSite() ? [0, 1, 2, 3, 4] : [1, 2, 3, 4]).map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
function bookingView() {
    if (S.booking.step === 0 && !needSite()) S.booking.step = 1;
    const b = S.booking; const v = vocab(); const staffL = String(v.staff || '').toLowerCase();
    let body = '';
    if (!S.info.services.length) body = `<p class="ec-empty">${esc(T('noServices'))}</p>`;
    else if (!S.info.staff.length) body = `<p class="ec-empty">${esc(T('noStaff'))}</p>`;
    else if (b.step === 0) body = `<h2>${esc(T('pickSite'))}</h2><div class="ec-opts">${S.info.branches.map((s) => `<button type="button" class="ec-opt" data-act="pick-site" data-id="${s.id}" aria-pressed="${b.site === s.id}"><span>${esc(s.name)}</span></button>`).join('')}</div>`;
    else if (b.step === 1) body = `<h2>${esc(T('pickService'))}</h2><div class="ec-opts">${S.info.services.map((s) => `<button type="button" class="ec-opt" data-act="pick-service" data-id="${s.id}" aria-pressed="${b.service && b.service.id === s.id}"><span>${esc(s.name)}<small>${esc(T('minutes', { n: s.durationMin }))}</small></span><b>${esc(fmtPrice(s.price))}</b></button>`).join('')}</div>`;
    else if (b.step === 2) body = `<h2>${esc(T('pickStaff', { staffL }))}</h2><div class="ec-opts"><button type="button" class="ec-opt" data-act="pick-staff" data-id="0" aria-pressed="${b.staff === 0}"><span>${esc(v.anyStaff || '')}</span></button>${S.info.staff.map((m) => `<button type="button" class="ec-opt" data-act="pick-staff" data-id="${m.id}" aria-pressed="${b.staff === m.id}"><span>${esc(m.name)}</span></button>`).join('')}</div>`;
    else if (b.step === 3) {
        const dates = S.info.dates || []; const off = curOffer(b);
        const legend = off && dates.some((d) => offerOn(off, d)) ? `<p class="ec-offer-legend"><i class="ec-offer-dot" aria-hidden="true"></i><span>${esc(T('o_legend', { title: off.title, price: offerPrice(off.price), list: fmtPrice(off.listPrice) }))}</span></p>` : '';
        const notDay = off && b.date && !offerOn(off, b.date) ? `<p class="ec-note ec-offer-note" role="status">${esc(T('o_notday', { title: off.title, price: fmtPrice(b.service.price) }))}</p>` : '';
        body = `<h2>${esc(T('pickWhen'))}</h2>${legend}${dates.length ? `<div class="ec-chips" role="group">${dates.map((d) => { const o = dateObj(d); const on = offerOn(off, d); return `<button type="button" class="ec-chip${on ? ' ec-chip-offer' : ''}" data-act="pick-date" data-date="${d}" aria-pressed="${b.date === d}"><small>${esc(d === S.info.today ? T('today') : o.toLocaleDateString(locale(), { weekday: 'short', timeZone: 'UTC' }))}</small><b>${o.getUTCDate()}</b><small>${esc(o.toLocaleDateString(locale(), { month: 'short', timeZone: 'UTC' }))}</small>${on ? `<i class="ec-offer-dot" aria-hidden="true"></i><span class="ec-offer-sr">${esc(T('o_chip'))}</span>` : ''}</button>`; }).join('')}</div>` : `<p class="ec-empty">${esc(T('noDays'))}</p>`}${notDay}
            ${!b.date ? `<p class="ec-muted">${esc(T('pickDayFirst'))}</p>` : b.loadingSlots ? `<p class="ec-muted">${esc(T('loadingHours'))}</p>` : (b.slots && b.slots.length) ? `<div class="ec-hours">${b.slots.map((s) => `<button type="button" class="ec-chip" data-act="pick-time" data-time="${s}" aria-pressed="${b.time === s}">${esc(fmtTime(s))}</button>`).join('')}</div>` : `<p class="ec-empty">${esc(T('noHours'))}</p>`}`;
    } else body = `<h2>${esc(T('review'))}</h2><div class="ec-card"><div class="ec-sum">
        ${b.site ? `<div><span>${esc(T('sSite'))}</span><b>${esc(b.siteName)}</b></div>` : ''}<div><span>${esc(T('sService'))}</span><b>${esc(b.service.name)}</b></div><div><span>${esc(T('sStaff'))}</span><b>${esc(b.staff ? b.staffName : (v.anyStaff || ''))}</b></div>
        <div><span>${esc(T('sDay'))}</span><b>${esc(fmtDate(b.date))}</b></div><div><span>${esc(T('sHour'))}</span><b>${esc(fmtTime(b.time))}</b></div>${priceRows(b)}</div>${offerNote(b)}</div>`;
    const canNext = (b.step === 0 && b.site) || (b.step === 1 && b.service) || b.step === 2 || (b.step === 3 && b.date && b.time);
    const usable = S.info.services.length && S.info.staff.length;
    return `<main class="ec-main"><div class="ec-card-title"><h1>${esc(v.book || '')}</h1><button type="button" class="ec-btn ghost small" data-act="book-cancel">${esc(T('close'))}</button></div>${stepIndicator(b.step)}${b.error ? `<p class="ec-err" role="alert">${esc(b.error)}</p>` : ''}${body}
        ${usable ? `<div class="ec-actions">${b.step > firstStep() ? `<button type="button" class="ec-btn ghost" data-act="book-back">${esc(T('back'))}</button>` : ''}${b.step < 4 ? `<button type="button" class="ec-btn" data-act="book-next" ${canNext ? '' : 'disabled'}>${esc(T('next'))}</button>` : `<button type="button" class="ec-btn" data-act="book-confirm" id="ec-book-go">${esc(T('confirmBook'))}</button>`}</div>` : ''}</main>`;
}
// el precio del paso final: con oferta, el de la oferta y el normal tachado; sin ella, el de siempre
function priceRows(b) {
    const off = curOffer(b);
    if (!off || !offerOn(off, b.date)) return `<div><span>${esc(T('sPrice'))}</span><b>${esc(fmtPrice(b.service.price))}</b></div>`;
    return `<div><span>${esc(T('o_review'))}</span><b>${esc(off.title)}</b></div><div><span>${esc(T('sPrice'))}</span><b>${esc(offerPrice(off.price))} <s class="ec-offer-was">${esc(T('o_was', { price: fmtPrice(b.service.price) }))}</s></b></div>`;
}
const offerNote = (b) => { const off = curOffer(b); return off && offerOn(off, b.date) ? `<p class="ec-note ec-offer-note">${esc(T('o_review_note'))}</p>` : ''; };
function modalView() {
    const m = S.modal;
    if (!m) return '';
    if (m.type === 'cancel') return `<div class="ec-modal-bg" role="presentation"><div class="ec-modal" role="dialog" aria-modal="true"><h2>${esc(T('cancelAsk', { when: m.when }))}</h2><div class="row"><button type="button" class="ec-btn ghost" data-act="modal-close">${esc(T('cancelNo'))}</button><button type="button" class="ec-btn danger" data-act="cancel-do" data-id="${m.id}">${esc(T('cancelYes'))}</button></div></div></div>`;
    if (m.type === 'delete') return `<div class="ec-modal-bg" role="presentation"><form class="ec-modal" id="ec-del-form" role="dialog" aria-modal="true"><h2>${esc(T('deleteAcct'))}</h2><p class="ec-muted" style="margin:0">${esc(T('deleteAsk'))}</p><div class="ec-field"><label for="ec-del-pin">${esc(T('fPin'))}</label><input id="ec-del-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="ec-err" id="ec-del-err" role="alert" hidden></p><div class="row"><button type="button" class="ec-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="ec-btn danger">${esc(T('deleteBtn'))}</button></div></form></div>`;
    if (m.type === 'photo') return `<div class="ec-modal-bg" role="presentation"><div class="ec-modal ec-modal-photo" role="dialog" aria-modal="true"><img src="${esc(m.src)}" alt="${esc(T(`photoKind_${m.kind}`))}"><div class="row"><button type="button" class="ec-btn ghost" data-act="modal-close">${esc(T('close'))}</button></div></div></div>`;
    return '';
}
function navView() {
    const tab = (id, label) => `<button type="button" class="ec-tab" data-act="tab" data-tab="${id}" ${S.tab === id ? 'aria-current="page"' : ''}>${ICONS[id]}<span>${esc(label)}</span></button>`;
    return `<nav class="ec-nav" aria-label="Menu"><div class="ec-nav-in">${tab('home', T('navHome'))}${tab('appts', T('navAppts'))}${tab('account', T('navAccount'))}</div></nav>`;
}

function render() {
    applyTheme();
    const active = document.activeElement && document.activeElement.id;
    if (S.loading) { root.innerHTML = `<div class="ec-shell no-nav">${header()}<div class="ec-loading"><div class="ec-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></div>`; return; }
    if (S.broken) { root.innerHTML = `<div class="ec-shell no-nav">${header()}<main class="ec-main"><p class="ec-empty">${esc(T('brokenLink'))}</p></main></div>`; return; }
    if (!S.info) { root.innerHTML = `<div class="ec-shell no-nav">${header()}<main class="ec-main"><p class="ec-empty">${esc(T('offline'))}</p><button type="button" class="ec-btn block" data-act="reload">${esc(T('retry'))}</button></main></div>`; return; }
    if (!S.session) { root.innerHTML = `<div class="ec-shell no-nav">${header()}${authView()}</div>`; S.notice = ''; return; }
    const main = S.booking ? bookingView() : ({ home: homeView, appts: apptsView, account: accountView }[S.tab] || homeView)();
    root.innerHTML = `<div class="ec-shell">${chrome()}${main}</div>${navView()}${modalView()}`;
    if (S.modal && S.modal.type === 'delete') { const el = document.getElementById('ec-del-pin'); if (el) el.focus(); }
    else if (active && document.getElementById(active) && /^ec-/.test(active)) document.getElementById(active).focus();
    hydratePhotos();
}
// Las fotos compartidas se bajan con la sesión del cliente (Authorization) y se muestran como data: (la página no deja otro origen); se recuerdan para no bajarlas en cada repintado
const photoCache = new Map();
const blobToDataUrl = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => reject(fr.error); fr.readAsDataURL(blob); });
async function fetchPhoto(path, thumb) {
    const key = `${path}${thumb ? '?t' : ''}`;
    if (photoCache.has(key)) return photoCache.get(key);
    const res = await fetch(`${BASE}/appointments/${path}${thumb ? '?thumb=1' : ''}`, { headers: { Authorization: `Bearer ${S.session.token}` }, cache: 'no-store' });
    if (!res.ok) throw new Error('photo');
    const url = await blobToDataUrl(await res.blob());
    photoCache.set(key, url);
    return url;
}
function hydratePhotos() {
    if (!S.session) return;
    document.querySelectorAll('img[data-photo]').forEach((img) => {
        const [id, photo] = img.dataset.photo.split('/');
        fetchPhoto(`${encodeURIComponent(id)}/photos/${encodeURIComponent(photo)}`, true).then((src) => { img.src = src; }).catch(() => { img.alt = '—'; });
    });
}

// ---------- acciones ----------
async function submitAuth(form) {
    const reg = S.authMode === 'register';
    const err = document.getElementById('ec-auth-err'); const go = document.getElementById('ec-auth-go');
    const body = { phone: form.phone.value, pin: form.pin.value };
    if (reg) body.name = form.name.value;
    err.hidden = true; go.disabled = true;
    try {
        const out = await api('POST', reg ? '/register' : '/login', body);
        S.session = { token: out.token, name: out.customer.name, phone: out.customer.phone };
        store.set('session', JSON.stringify(S.session));
        S.me = null; S.tab = 'home';
        await loadMe(true);
        render();
    } catch (e) { go.disabled = false; err.textContent = errText(e); err.hidden = false; }
}
async function loadSlots() {
    const b = S.booking; if (!b || !b.date) return;
    b.loadingSlots = true; b.slots = null; b.time = ''; render();
    if (PREVIEW) { b.slots = ['09:00', '10:30', '12:00', '16:30']; b.loadingSlots = false; render(); return; } // horas de ejemplo: no se le pregunta nada al servidor
    try {
        const out = await api('GET', `/slots?serviceId=${b.service.id}&staffId=${b.staff}&date=${encodeURIComponent(b.date)}`);
        if (S.booking === b) b.slots = out.slots || [];
    } catch (e) { if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded')); b.error = errText(e); b.slots = []; }
    b.loadingSlots = false; render();
}
async function bookConfirm() {
    if (PREVIEW) { S.booking = null; S.tab = 'appts'; toast(T('pv_noBook')); render(); return; } // solo para mirar: no se crea ninguna cita
    const b = S.booking; const go = document.getElementById('ec-book-go'); if (go) go.disabled = true;
    try {
        const off = curOffer(b); const useOffer = off && offerOn(off, b.date) ? off : null; // solo se manda la oferta si vale ese día; el servidor la vuelve a revisar
        await api('POST', '/appointments', { serviceId: b.service.id, staffId: b.staff, date: b.date, time: b.time, ...(b.site ? { siteId: b.site } : {}), ...(useOffer ? { offerId: useOffer.id } : {}) });
        S.booking = null; S.tab = 'appts';
        toast(T('booked'));
        await loadMe(true); render();
    } catch (e) {
        if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded'));
        // la suscripción venció mientras agendaba: se regresa al inicio, donde se ve cómo va y cómo avisar el pago
        if (e.code === 'MEMBERSHIP') { if (S.me && e.membership) S.me.membership = e.membership; S.booking = null; S.tab = 'home'; toast(errText(e)); await loadMe(true); render(); return; }
        // la oferta ya no vale (venció, se llenó, se ocultó…): se quita, se dice por qué y, si la persona confirma otra vez, la cita queda a precio normal
        if (e.code === 'OFFER_NA' || e.code === 'OFFER_BAD') { b.offerDropped = true; b.step = 4; b.error = `${D[lang][`e_OFFER_NA_${e.reason}`] || T('e_OFFER_NA_DEFAULT')} ${T('o_na_tail')}`; render(); return; }
        b.error = errText(e);
        // la sucursal ya no está (la quitaron mientras se agendaba): se vuelve a leer la lista y, si aún hay de dónde escoger, se escoge otra
        if (e.code === 'SITE') { await loadInfo(); b.site = 0; b.siteName = ''; b.step = firstStep() === 0 ? 0 : 3; render(); return; }
        if (e.code === 'SLOT_TAKEN' || e.code === 'CUSTOMER_BUSY') { b.step = 3; await loadSlots(); return; }
        if (e.code === 'LIMIT') { S.booking = null; S.tab = 'appts'; toast(errText(e)); render(); return; }
        render();
    }
}
// «Pagaré en el negocio»: solo AVISA (el pago es a mano en el negocio, que lo confirma); la app no cobra ni guarda tarjetas
async function memberRequest() {
    try {
        const out = await api('POST', '/membership/request');
        if (S.me && out.membership) S.me.membership = out.membership;
        toast(T('m_requestedToast'));
    } catch (e) {
        if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded'));
        if (S.me && e.membership) S.me.membership = e.membership;
        toast(errText(e));
    }
    await loadMe(true); render();
}
async function cancelDo(id) {
    S.modal = null;
    try { await api('POST', `/appointments/${encodeURIComponent(id)}/cancel`); toast(T('cancelledToast')); } catch (e) { if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded')); toast(errText(e)); }
    await loadMe(true); render();
}
async function onMyWay(id) {
    try { await api('POST', `/appointments/${encodeURIComponent(id)}/on-my-way`); toast(T('onWayDone')); } catch (e) { if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded')); toast(errText(e)); }
    await loadMe(true); render();
}
async function openPhoto(id, photo, kind) {
    try { const src = await fetchPhoto(`${encodeURIComponent(id)}/photos/${encodeURIComponent(photo)}`, false); S.modal = { type: 'photo', src, kind }; render(); } catch (e) { toast(errText(e)); }
}
async function deleteDo(form) {
    const err = document.getElementById('ec-del-err');
    err.hidden = true;
    try { await api('DELETE', '/me', { pin: document.getElementById('ec-del-pin').value }); S.modal = null; endSession(T('deleted')); } catch (e) { err.textContent = errText(e); err.hidden = false; }
}
async function logout() {
    try { await api('POST', '/logout'); } catch { /* sin conexión: igual se sale de este aparato */ }
    endSession(T('loggedOut'));
}

root.addEventListener('click', async (event) => {
    const el = event.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act; const b = S.booking;
    if (PREVIEW && ['member-request', 'cancel-ask', 'cancel-do', 'on-my-way', 'delete-ask', 'logout', 'photo-open'].includes(act)) { toast(T('pv_readonly')); return; } // solo para mirar: nada de esto se manda al servidor
    switch (act) {
        case 'pv-exit': try { window.sessionStorage.removeItem('ec.preview'); } catch { /* sin almacenamiento de sesión */ } window.location.href = '/mi/'; break;
        case 'auth-mode': S.authMode = el.dataset.mode; render(); break;
        case 'lang': lang = el.dataset.lang; store.set('lang', lang); render(); break;
        case 'theme': themePref = el.dataset.theme; store.set('theme', themePref); render(); break;
        case 'tab': S.tab = el.dataset.tab; S.booking = null; render(); if (S.tab !== 'account') loadMe(true); break;
        case 'book-start': bookStart(); break;
        case 'member-request': await memberRequest(); break;
        case 'book-cancel': S.booking = null; render(); break;
        case 'pick-site': { const br = (S.info.branches || []).find((x) => x.id === Number(el.dataset.id)); b.site = br ? br.id : 0; b.siteName = br ? br.name : ''; b.step = 1; b.error = ''; render(); break; }
        case 'pick-service': b.service = S.info.services.find((s) => s.id === Number(el.dataset.id)) || null; b.date = ''; b.time = ''; b.slots = null; render(); break; // curOffer() deja la oferta solo si este es su servicio
        case 'pick-staff': { b.staff = Number(el.dataset.id); const m = S.info.staff.find((x) => x.id === b.staff); b.staffName = m ? m.name : ''; b.date = ''; b.time = ''; b.slots = null; b.step = 3; b.error = ''; render(); break; }
        case 'pick-date': b.date = el.dataset.date; b.error = ''; await loadSlots(); break;
        case 'pick-time': b.time = el.dataset.time; render(); break;
        case 'book-next': if (b.step === 0 && b.site) b.step = 1; else if (b.step === 1 && b.service) { b.step = S.info.staff.length === 1 ? 3 : 2; if (b.step === 3) { b.staff = S.info.staff[0].id; b.staffName = S.info.staff[0].name; } } else if (b.step === 2) b.step = 3; else if (b.step === 3 && b.date && b.time) b.step = 4; b.error = ''; render(); break;
        case 'book-back': b.step = b.step === 3 && S.info.staff.length === 1 ? 1 : b.step - 1; b.error = ''; render(); break;
        case 'book-confirm': await bookConfirm(); break;
        case 'cancel-ask': { const a = ((S.me && S.me.upcoming) || []).find((x) => String(x.id) === el.dataset.id); S.modal = { type: 'cancel', id: el.dataset.id, when: a ? whenText(a) : '' }; render(); break; }
        case 'cancel-do': await cancelDo(el.dataset.id); break;
        case 'on-my-way': await onMyWay(el.dataset.id); break;
        case 'photo-open': { const appt = ((S.me && S.me.past) || []).find((x) => String(x.id) === el.dataset.appt); const p = appt && appt.visit ? appt.visit.photos.find((x) => String(x.id) === el.dataset.photo) : null; await openPhoto(el.dataset.appt, el.dataset.photo, p ? p.kind : 'before'); break; }
        case 'delete-ask': S.modal = { type: 'delete' }; render(); break;
        case 'modal-close': S.modal = null; render(); break;
        case 'logout': await logout(); break;
        case 'reload': S.loading = true; render(); await boot(); break;
        case 'install': if (S.installEvent) { S.installEvent.prompt(); try { await S.installEvent.userChoice; } catch { /* la persona decide */ } S.installEvent = null; render(); } break;
        default: break;
    }
});
root.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'ec-auth-form') submitAuth(event.target);
    else if (event.target.id === 'ec-del-form') deleteDo(event.target);
});
// El PIN y el celular solo aceptan números
root.addEventListener('input', (event) => {
    const t = event.target;
    if (t.id === 'ec-pin' || t.id === 'ec-del-pin') t.value = t.value.replace(/\D+/g, '').slice(0, 6);
    else if (t.id === 'ec-phone') t.value = t.value.replace(/[^\d+\s()-]/g, '');
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && S.modal) { S.modal = null; render(); } });
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); S.installEvent = event; if (S.session && !S.booking && !S.modal) render(); });
// Al volver a la app se lee de nuevo (la cita confirmada o cancelada por el negocio aparece sin hacer nada); y cada ~45 s si se queda abierta
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.info) { loadInfo().then(() => { if (canAutoRender() || !S.session) render(); }); loadMe(true); } });
setInterval(() => { if (!document.hidden && S.session && canAutoRender()) loadMe(true); }, 45000);

async function boot() {
    const err = await loadInfo();
    S.loading = false;
    if (!err && S.session) await loadMe(true);
    const pick = !err && S.session ? takePick() : null;
    render();
    if (pick && !PREVIEW) {
        let offer = null;
        if (pick.offer) { try { offer = (await api('GET', `/offer/${pick.offer}`)).offer; } catch (e) { if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded')); toast(T('o_start_gone')); } }
        bookWithService(pick.svc, pick.staff, offer);
    }
}
render();
boot();
})();
