// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · pieza 1 (Daniel, 2026-12-11): la app NEUTRAL de la persona, en /mi. Instalable; sin la marca de ningún negocio.
// Una cuenta única (celular + PIN de 4 a 6 números) con «Mis servicios» (los negocios que la persona liga con el código o la dirección de su QR, o desde la lista de los que aceptaron aparecer)
// y «Personalizar mi app» (foto, nombre real, apodo, saludo, nombre de la app, color, tema, tamaño y orden). Todo se guarda en la cuenta y se valida en el servidor.
// El aparato guarda un token (localStorage) y lo manda como «Authorization: Bearer»; sin cookies. Los textos de esta página están aquí mismo (es/en) porque no carga los diccionarios del sistema.
// Rutas en endPersonsRoutes.js (/api/public/mi/…). Los negocios solo ven tu nombre real y tu celular: el apodo, la foto y lo que personalizas nunca salen de tu cuenta.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const BASE = '/api/public/mi';
const root = document.getElementById('mi-root');
const ACCENTS = { teal: '#1F6F78', blue: '#2A62C9', violet: '#6F46C2', rose: '#C23B65', amber: '#A85F00', green: '#23744A' };
// Color a gusto (Daniel 2026-12-13): la persona puede guardar uno de esos 6 (por nombre) o cualquier color exacto «#RRGGBB». La letra sobre ese color se escoge sola (blanca o negra) para que siempre se lea.
const hexOf = (accent) => ACCENTS[accent] || (/^#[0-9A-Fa-f]{6}$/.test(accent || '') ? accent.toUpperCase() : ACCENTS.teal);
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const inkOn = (hex) => (contrast(hex, '#FFFFFF') >= contrast(hex, '#111111') ? '#FFFFFF' : '#111111');
// el color como LETRA sobre el fondo de la tarjeta: si el elegido no se lee (muy claro sobre blanco, muy oscuro sobre negro) se acerca a negro / blanco lo justo
function readableOn(hex, bg) {
    const to = lum(bg) > 0.4 ? 0 : 255; let c = hex;
    for (let i = 0; i < 25 && contrast(c, bg) < 4.5; i++) { c = `#${[1, 3, 5].map((k) => Math.round(parseInt(c.slice(k, k + 2), 16) * 0.9 + to * 0.1).toString(16).padStart(2, '0')).join('').toUpperCase()}`; }
    return c;
}

// ---------- textos ----------
const D = {
    es: {
        appDefault: 'Umbral', loading: 'Cargando…', retry: 'Reintentar', back: 'Atrás', next: 'Siguiente', skip: 'Saltar por ahora', done: 'Listo', cancel: 'Cancelar', close: 'Cerrar', yes: 'Sí', no: 'No',
        offline: 'No hay conexión. Revisa tu internet e intenta de nuevo.', sessionEnded: 'Tu sesión terminó. Entra otra vez.', loggedOut: 'Saliste de tu cuenta.', saved: 'Guardado.',
        authSub: 'Todos tus servicios en una sola app.', tabRegister: 'Crear cuenta', tabLogin: 'Entrar', fName: 'Tu nombre', fNameHint: 'Tu nombre real: así te ven los negocios que agregues.', fPhone: 'Tu celular', fPhoneHint: 'Con lada, solo números.',
        fPin: 'Tu PIN', fPinHint: 'De 4 a 6 números. Con tu celular y tu PIN entras a tu cuenta; no lo compartas. Si lo olvidas, solo el equipo de soporte de SGN puede restablecerlo: guárdalo bien.', btnRegister: 'Crear mi cuenta', btnLogin: 'Entrar',
        forgotPin: '¿Olvidaste tu PIN? Solo el equipo de soporte de SGN puede restablecerlo; ningún negocio puede. Te darán un PIN temporal de un solo uso que vence en 24 horas: entras con él y la app te pide elegir uno nuevo.',
        pinChangeTitle: 'Elige tu PIN nuevo', pinChangeSub: 'Entraste con un PIN temporal. Antes de seguir, elige un PIN nuevo, de 4 a 6 números, que solo tú conozcas.', pinNew: 'PIN nuevo', pinRepeat: 'Repite tu PIN nuevo', pinSave: 'Guardar mi PIN nuevo', pinSaved: 'Listo: tu PIN nuevo quedó guardado.',
        navHome: 'Inicio', navServices: 'Servicios', navAct: 'Actividad', navMe: 'Cuenta',
        myBusinesses: 'Mis negocios',
        svcOwnedTitle: 'Mi negocio', svcOwnedSub: 'Tu negocio, contratado con SGN', svcViewAs: 'Ver como cliente', svcOwnedNote: 'Entras a la app que ven tus clientes, solo para mirarla. No cambia nada de tu negocio.',
        svcAccessTitle: 'Negocios a los que tengo acceso', svcAccessSub: 'Donde eres cliente y tienen su servicio contratado.', svcAccessEmpty: 'Todavía no agregas ningún negocio. Cuando agregues uno, aparecerá aquí con sus citas y ofertas.',
        svcAddBiz: 'Agregar un aliado', svcAddBizSub: 'Con su código o la dirección de su QR.', svcClose: 'Cerrar', svcTbd: 'Por definir', svcSoon: 'Próximamente', svcSoonToast: 'Este servicio todavía no está disponible.', svcTbdToast: 'Este servicio todavía se está definiendo.', svcInvTitle: 'Inversiones', svcLoanTitle: 'Préstamos', svcLoanSub: 'Con un prestamista aliado', svcGpsSub: 'Ubicación', svcMktSub: 'Vende o cambia tus cosas', mkt_title: 'Mercadito', um_hook_mercadito: 'Vende o cambia lo que ya no quieres', svcTeamTitle: 'Plan Equipo', svcTeamSub: 'Metas con otras personas', svcConnectSub: 'Mensajes', svcLearnSub: 'Videos y guías de tus negocios', svcOppSub: 'Solo información: el dinero no pasa por esta app', svcSpSub: 'Gastos con otras personas', svcNew: '{n} nuevos', svcNew1: '1 nuevo',
        guideTitle: 'Empieza aquí', guideCount: '{n} de 3', guideDone: 'Hecho', guideS1: 'Crear tu cuenta', guideS2: 'Agregar tu primer servicio', guideS2b: 'Con el código o el QR de un negocio', guideS3: 'Ponerle tu estilo a la app', guideS3b: 'Foto, nombre y color (es opcional)', guideNote: 'Aquí irá lo de cada servicio que agregues: citas, videos nuevos, pendientes.',
        updBanner: 'Hay una versión nueva de Umbral.', updNow: 'Actualizar',
        bell: 'Avisos', bellN: 'Avisos, {n} sin leer', noticesTitle: 'Avisos', noticesBack: 'Volver', noticesAll: 'Marcar todo como leído', noticesEmpty: 'Todo al día', noticesEmptySub: 'No tienes avisos nuevos.', noticesNote: 'Los avisos no muestran montos: ábrelos en cada servicio para ver el detalle.', noticeNewTag: 'Nuevo',
        nApptConfirmed: 'Tu cita del {date} a las {time} fue confirmada.', nApptCancelled: 'El negocio canceló tu cita del {date} a las {time}.', nVideo: 'Video nuevo: {title}',
        secTitle: 'Seguridad', secPinBtn: 'Cambiar mi PIN', secPinCur: 'Tu PIN actual', secPinSave: 'Guardar PIN nuevo', secPinHint: 'Al cambiar tu PIN también se cierra tu sesión en tus otros aparatos.', secPinDone: 'Listo: tu PIN cambió y cerramos tu sesión en los otros aparatos.',
        secOneTitle: 'Un solo aparato a la vez', secOneHint: 'Solo puedes tener Umbral abierto en un aparato a la vez. Si entras en otro, te preguntamos si quieres seguir allí: si dices que sí, esta sesión se cierra. Si perdiste tu celular, entra desde otro y el anterior se cierra solo.', sessionReplaced: 'Tu sesión se cerró porque entraste desde otro aparato. Si quieres seguir aquí, entra otra vez.', sesAskTitle: 'Ya tienes Umbral abierto en otro aparato', sesAskDevice: 'Abierto en: {device}', sesAskLast: 'Último uso: {when}', sesAskBody: '¿Quieres seguir aquí? Si sigues aquí, se cierra el otro.', sesAskHere: 'Continuar aquí', sesAskCancel: 'Cancelar', sesDevice: 'otro aparato', sesDeviceOn: '{browser} en {os}', sesAgoNow: 'hace un momento', sesAgoMin: 'hace {n} min', sesAgoHour: 'hace {n} h', sesAgoDay1: 'hace 1 día', sesAgoDays: 'hace {n} días',
        e_BAD_PIN: 'Tu PIN actual no es correcto.', e_BAD_PIN_LEFT: 'Tu PIN actual no es correcto. Te quedan {n} intentos.', e_PIN_SAME: 'El PIN nuevo debe ser distinto al actual.',
        helpTitle: 'Si olvidas tu PIN', helpTemp: 'Cuando el equipo de soporte restablece tu PIN, te da uno temporal de un solo uso que vence en 24 horas: entras con él y la app te pide elegir uno nuevo.', helpRecover: 'Recuperar mi PIN con un código (cerrará tu sesión)',
        legalTitle: 'Privacidad y términos', legalPrivacy: 'Aviso de privacidad', legalTerms: 'Términos y condiciones',
        lgTitle: 'Antes de continuar', lgTitleUpd: 'Actualizamos nuestros textos', lgSub: 'Para usar esta app necesitas leer y aceptar estos textos.', lgSubUpd: 'Cambiaron estos textos. Léelos y acéptalos para seguir.',
        lgCheckPrivacy: 'Leí el Aviso de privacidad', lgCheckTerms: 'Acepto los Términos y condiciones', lgVersion: 'Versión {n}', lgRead: 'Leer', lgReadLabel: 'Leer: {name} (se abre en otra pestaña)',
        lgHint1: 'Marca la casilla para continuar.', lgHintN: 'Marca las dos casillas para continuar.', lgContinue: 'Continuar', lgSaving: 'Guardando…',
        lgStale: 'SGN actualizó los textos mientras los leías. Léelos de nuevo y vuelve a marcar.', lgFail: 'No se pudo guardar tu aceptación. Revisa tu conexión e inténtalo de nuevo.',
        lgAccepted: 'Aceptaste: {name} (versión {n}), el {date}.',
        greetF: 'Bienvenida, {name}', greetM: 'Bienvenido, {name}', greetN: 'Hola, {name}', greetTM: 'Buenos días, {name}', greetTA: 'Buenas tardes, {name}', greetTN: 'Buenas noches, {name}',
        nextTitle: 'Lo que sigue', noNext: 'No tienes citas próximas.', myServices: 'Mis servicios', manage: 'Administrar', emptyServices: 'Aún no tienes servicios en tu cartera.', addFirst: 'Agregar mi primer servicio', allHidden: 'Ocultaste todos tus servicios de Inicio.',
        open: 'Abrir', unavailable: 'No disponible por ahora', st_pending: 'Por confirmar', st_confirmed: 'Confirmada',
        servicesTitle: 'Servicios', addTitle: 'Agregar un servicio', addHint: 'Escribe el código del negocio o pega la dirección de su QR.', fCode: 'Código o dirección del negocio', fBizPin: 'PIN que ya usabas en ese negocio', fBizPinHint: 'Solo si ya eras su cliente. Si es la primera vez, déjalo vacío.',
        btnAdd: 'Agregar', moreTitle: 'Negocios que puedes agregar', moreEmpty: 'Por ahora no hay más negocios que aparezcan aquí. Pídele a tu negocio su QR o su dirección.', searchBiz: 'Buscar un negocio',
        hide: 'Ocultar', show: 'Mostrar', remove: 'Quitar', hiddenTag: 'Oculto en Inicio', added: 'Listo: «{name}» ya está en tu cartera.', alreadyAdded: 'Ese negocio ya estaba en tu cartera.',
        removeAsk: '¿Quitar «{name}» de tu cartera? Solo se quita de aquí: el negocio conserva tu cuenta y tus citas.', removeYes: 'Sí, quitar', removed: 'Servicio quitado de tu cartera.',
        meTitle: 'Cuenta', customize: 'Personalizar mi app', whatSeesTitle: 'Qué ve cada negocio de mí', whatSeesBody: 'Cada negocio que agregas ve SOLO tu nombre real y tu celular, igual que si te registraras en su app. Tu apodo, tu foto y todo lo que personalizas se quedan en tu cuenta.',
        shownName: 'Nombre real', shownPhone: 'Celular', photoToBiz: 'Dejar que los negocios vean mi foto', photoToBizHint: 'Viene apagado. Hoy ningún negocio ve tu foto; si lo prendes, guardas tu permiso para cuando exista esa opción.',
        lang: 'Idioma', logout: 'Cerrar sesión', deleteAcct: 'Borrar mi cuenta', deleteAsk: 'Se borrarán tu cuenta, tu foto, tus preferencias, tus servicios ligados y, si usas Finanzas personales, todos sus datos (movimientos, fotos de tickets, presupuesto y metas). Los negocios conservan a sus clientes y sus citas. Esto no se puede deshacer. Escribe tu PIN para confirmar.', deleteBtn: 'Borrar todo', deleted: 'Tu cuenta se borró.',
        noRecover: 'Si olvidas tu PIN, solo el equipo de soporte de SGN puede restablecerlo, después de verificar que eres tú; ningún negocio puede. Guárdalo en un lugar seguro.',
        installTitle: 'Instala la app', installIos: 'En tu iPhone: toca Compartir (el cuadro con la flecha) y luego «Agregar a pantalla de inicio».', installIosAfter: 'Después ábrela desde su ícono nuevo; puede pedirte tu PIN otra vez.', installAndroid: 'Instálala para abrirla como cualquier app.', installBtn: 'Instalar',
        photoTitle: 'Tu foto', pickPhoto: 'Elegir foto', takePhoto: 'Tomar foto', removePhoto: 'Quitar foto', cropTitle: 'Ajusta tu foto', cropHint: 'Arrastra para centrarte. Se recorta cuadrada.', cropZoom: 'Acercar', cropUse: 'Usar esta foto', photoSaved: 'Foto guardada.', photoRemoved: 'Foto quitada.',
        phBtn: 'Guardadas', phSavedTitle: 'Mis fotos guardadas', phSavedHint: 'Lo que usaste antes se guarda aquí. Toca una para volver a usarla.', phCount: '{n} de {max}', phKindPhoto: 'Foto', phKindAvatar: 'Avatar', phInUse: 'en uso', phFree: 'libre', phPrivacy: 'Solo las ves tú. Ningún negocio las ve.', phFull: 'Ya tienes {max} guardadas. Al guardar una nueva se borra la más vieja que no estés usando.', phNone: 'Todavía no hay fotos guardadas. Cuando elijas una foto o crees un avatar, quedará aquí.', phErr: 'No se pudieron cargar tus fotos guardadas.', phSavedOn: 'Guardada el {date}', phUse: 'Usar esta foto', phDelete: 'Borrar de mis guardadas', phInUseNote: 'Es la que usas ahora. Para borrarla, primero quita tu foto o elige otra.', phDelAsk: '¿Borrar esta foto guardada?', phDelWarn: 'Desaparece de verdad y no se puede deshacer.', phDelYes: 'Sí, borrar', phClose: 'Cerrar', phUsed: 'Foto cambiada.', phDeleted: 'Foto borrada de tus guardadas.', e_IN_USE: 'Es la foto que usas ahora: primero quítala o elige otra.',
        realName: 'Tu nombre real', realNameHint: 'Los negocios ven este nombre.', nickname: 'Tu apodo', nicknameHint: 'Solo tú lo ves: así te saluda la app. Hasta 30 letras.', greeting: 'Cómo te saludamos', greetOptF: 'Bienvenida', greetOptM: 'Bienvenido', greetOptN: 'Hola', greetOptT: 'Según la hora',
        appName: 'Nombre de tu app', appNameHint: 'Hasta 16 letras. Es el nombre que ves dentro de la app y debajo de su ícono en tu pantalla de inicio (si ya la tenías instalada, bórrala y vuelve a agregarla para que lo tome).', accent: 'Color', theme: 'Apariencia', themeAuto: 'Automática', themeLight: 'Clara', themeDark: 'Oscura',
        textSize: 'Tamaño del texto', sizeNormal: 'Normal', sizeLarge: 'Grande', showNext: 'Mostrar «Lo que sigue» en Inicio', orderTitle: 'Orden de tus servicios en Inicio', moveUp: 'Subir', moveDown: 'Bajar', visibleHome: 'Verlo en Inicio', apColor: 'Color', apTheme: 'Tema', apSize: 'Letra', apHome: 'Inicio', apHello: 'Hola, {name}', apSample: 'Pagar la luz', apExample: 'Ejemplo', apButton: 'Registrar', apAutoNote: 'Cambia sola, como tu celular.',
        accent_teal: 'Verde azulado', accent_blue: 'Azul', accent_violet: 'Violeta', accent_rose: 'Rosa', accent_amber: 'Ámbar', accent_green: 'Verde', liveHint: 'Los cambios se ven al instante y se guardan en tu cuenta.',
        wizTitle1: 'Ponle cara a tu app', wizSub1: 'Agrega tu foto (es opcional).', wizTitle2: 'Cuéntanos de ti', wizSub2: 'Así te vas a ver y así te saludamos.', wizTitle3: 'Hazla tuya', wizSub3: 'Elige el nombre y el color de tu app.', wizOrderLater: 'Cuando agregues servicios podrás ordenarlos desde «Personalizar mi app».', wizFinish: 'Terminar',
        giro_barber: 'Barbería', directoryNote: 'Estos negocios aceptaron aparecer aquí.',
        e_NAME: 'Escribe tu nombre (hasta 60 letras).', e_PHONE: 'Escribe tu celular completo, solo números (de 8 a 15 dígitos).', e_PIN: 'El PIN debe ser de 4 a 6 números.', e_PHONE_TAKEN: 'Ese celular ya tiene cuenta. Entra con tu PIN.',
        e_PIN_MISMATCH: 'Los dos PIN no coinciden.', e_MUST_CHANGE_PIN: 'Elige tu PIN nuevo para seguir.', e_NOT_REQUIRED: 'Tu PIN ya está al día.',
        e_BAD_CREDENTIALS: 'Celular o PIN incorrectos.', e_BAD_LEFT: 'Celular o PIN incorrectos. Te quedan {n} intentos.', e_LOCKED: 'Demasiados intentos. Vuelve a intentar en {n} min.', e_UNAUTHENTICATED: 'Tu sesión terminó. Entra otra vez.',
        e_LINK_FAILED: 'No pudimos agregar ese negocio. Revisa el código o la dirección y, si ya eras cliente de ese negocio, escribe el PIN que usabas allí. Después de varios intentos fallidos se bloquea unos minutos.', e_TOO_MANY: 'Ya llegaste al máximo de servicios.',
        e_PHOTO: 'La foto no sirve: usa una imagen JPG, PNG o WebP de hasta 5 MB.', e_NICKNAME: 'El apodo puede tener hasta 30 letras.', e_APP_NAME: 'El nombre de la app puede tener hasta 16 letras.', e_NOT_FOUND: 'Eso ya no existe.', e_NOT_AVAILABLE: 'Este negocio no está disponible por ahora.',
        e_RATE_LIMIT: 'Muchas solicitudes. Espera un momento e intenta de nuevo.', e_ERROR: 'Algo salió mal. Intenta de nuevo.', days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    },
    en: {
        appDefault: 'Umbral', loading: 'Loading…', retry: 'Retry', back: 'Back', next: 'Next', skip: 'Skip for now', done: 'Done', cancel: 'Cancel', close: 'Close', yes: 'Yes', no: 'No',
        offline: 'No connection. Check your internet and try again.', sessionEnded: 'Your session ended. Please log in again.', loggedOut: 'You logged out.', saved: 'Saved.',
        authSub: 'All your services in a single app.', tabRegister: 'Sign up', tabLogin: 'Log in', fName: 'Your name', fNameHint: 'Your real name: this is how the businesses you add will see you.', fPhone: 'Your mobile number', fPhoneHint: 'Include area code, digits only.',
        fPin: 'Your PIN', fPinHint: '4 to 6 digits. You log in with your mobile number and PIN; do not share it. If you forget it, only the SGN support team can reset it: keep it safe.', btnRegister: 'Create my account', btnLogin: 'Log in',
        forgotPin: 'Forgot your PIN? Only the SGN support team can reset it; no business can. They will give you a one-time temporary PIN that expires in 24 hours: you log in with it and the app asks you to choose a new one.',
        pinChangeTitle: 'Choose your new PIN', pinChangeSub: 'You logged in with a temporary PIN. Before you continue, choose a new PIN, 4 to 6 digits, that only you know.', pinNew: 'New PIN', pinRepeat: 'Repeat your new PIN', pinSave: 'Save my new PIN', pinSaved: 'Done: your new PIN is saved.',
        navHome: 'Home', navServices: 'Services', navAct: 'Activity', navMe: 'Account',
        myBusinesses: 'My businesses',
        svcOwnedTitle: 'My business', svcOwnedSub: 'Your business, contracted with SGN', svcViewAs: 'View as a customer', svcOwnedNote: 'You open the app your customers see, just to look at it. Nothing changes in your business.',
        svcAccessTitle: 'Businesses I have access to', svcAccessSub: 'Where you are a customer and they have the service contracted.', svcAccessEmpty: 'You have not added any business yet. When you add one, it will show up here with its bookings and offers.',
        svcAddBiz: 'Add an ally', svcAddBizSub: 'With its code or the address of its QR.', svcClose: 'Close', svcTbd: 'To be defined', svcSoon: 'Coming soon', svcSoonToast: 'This service is not available yet.', svcTbdToast: 'This service is still being defined.', svcInvTitle: 'Investments', svcLoanTitle: 'Loans', svcLoanSub: 'With an allied lender', svcGpsSub: 'Location', svcMktSub: 'Sell or swap your things', mkt_title: 'Mercadito', um_hook_mercadito: 'Sell or swap what you no longer want', svcTeamTitle: 'Team plan', svcTeamSub: 'Goals with other people', svcConnectSub: 'Messages', svcLearnSub: 'Videos and guides from your businesses', svcOppSub: 'Information only: money does not go through this app', svcSpSub: 'Shared expenses with other people', svcNew: '{n} new', svcNew1: '1 new',
        guideTitle: 'Start here', guideCount: '{n} of 3', guideDone: 'Done', guideS1: 'Create your account', guideS2: 'Add your first service', guideS2b: 'With a business code or QR', guideS3: 'Make the app yours', guideS3b: 'Photo, name and color (optional)', guideNote: 'Everything from the services you add will show up here: appointments, new videos, to-dos.',
        updBanner: 'There is a new version of Umbral.', updNow: 'Update',
        bell: 'Notices', bellN: 'Notices, {n} unread', noticesTitle: 'Notices', noticesBack: 'Back', noticesAll: 'Mark all as read', noticesEmpty: 'All caught up', noticesEmptySub: 'You have no new notices.', noticesNote: 'Notices never show amounts: open each service to see the details.', noticeNewTag: 'New',
        nApptConfirmed: 'Your appointment on {date} at {time} was confirmed.', nApptCancelled: 'The business cancelled your appointment on {date} at {time}.', nVideo: 'New video: {title}',
        secTitle: 'Security', secPinBtn: 'Change my PIN', secPinCur: 'Your current PIN', secPinSave: 'Save new PIN', secPinHint: 'Changing your PIN also logs you out of your other devices.', secPinDone: 'Done: your PIN changed and we logged you out of your other devices.',
        secOneTitle: 'One device at a time', secOneHint: 'You can only have Umbral open on one device at a time. If you log in on another one, we ask whether you want to continue there: if you say yes, this session closes. If you lost your phone, just log in from another one and the old one closes by itself.', sessionReplaced: 'Your session closed because you logged in from another device. If you want to continue here, log in again.', sesAskTitle: 'Umbral is already open on another device', sesAskDevice: 'Open on: {device}', sesAskLast: 'Last used: {when}', sesAskBody: 'Do you want to continue here? If you continue here, the other one closes.', sesAskHere: 'Continue here', sesAskCancel: 'Cancel', sesDevice: 'another device', sesDeviceOn: '{browser} on {os}', sesAgoNow: 'just now', sesAgoMin: '{n} min ago', sesAgoHour: '{n} h ago', sesAgoDay1: '1 day ago', sesAgoDays: '{n} days ago',
        e_BAD_PIN: 'Your current PIN is not correct.', e_BAD_PIN_LEFT: 'Your current PIN is not correct. {n} attempts left.', e_PIN_SAME: 'The new PIN must be different from the current one.',
        helpTitle: 'If you forget your PIN', helpTemp: 'When the support team resets your PIN, they give you a one-time temporary one that expires in 24 hours: you log in with it and the app asks you to choose a new one.', helpRecover: 'Recover my PIN with a code (this logs you out)',
        legalTitle: 'Privacy and terms', legalPrivacy: 'Privacy notice', legalTerms: 'Terms and conditions',
        lgTitle: 'Before you continue', lgTitleUpd: 'We updated our texts', lgSub: 'To use this app you need to read and accept these texts.', lgSubUpd: 'These texts changed. Read and accept them to keep going.',
        lgCheckPrivacy: 'I read the Privacy notice', lgCheckTerms: 'I accept the Terms and conditions', lgVersion: 'Version {n}', lgRead: 'Read', lgReadLabel: 'Read: {name} (opens in another tab)',
        lgHint1: 'Tick the box to continue.', lgHintN: 'Tick both boxes to continue.', lgContinue: 'Continue', lgSaving: 'Saving…',
        lgStale: 'SGN updated the texts while you were reading. Read them again and tick the boxes again.', lgFail: 'Your acceptance could not be saved. Check your connection and try again.',
        lgAccepted: 'You accepted: {name} (version {n}) on {date}.',
        greetF: 'Welcome, {name}', greetM: 'Welcome, {name}', greetN: 'Hi, {name}', greetTM: 'Good morning, {name}', greetTA: 'Good afternoon, {name}', greetTN: 'Good evening, {name}',
        nextTitle: 'Coming up', noNext: 'You have no upcoming appointments.', myServices: 'My services', manage: 'Manage', emptyServices: 'You have no services in your wallet yet.', addFirst: 'Add my first service', allHidden: 'You hid all your services from Home.',
        open: 'Open', unavailable: 'Not available right now', st_pending: 'To confirm', st_confirmed: 'Confirmed',
        servicesTitle: 'Services', addTitle: 'Add a service', addHint: 'Type the business code or paste the address of its QR.', fCode: 'Business code or address', fBizPin: 'PIN you already used at that business', fBizPinHint: 'Only if you were already its customer. If it is your first time, leave it empty.',
        btnAdd: 'Add', moreTitle: 'Businesses you can add', moreEmpty: 'There are no more businesses listed here for now. Ask your business for its QR or address.', searchBiz: 'Search for a business',
        hide: 'Hide', show: 'Show', remove: 'Remove', hiddenTag: 'Hidden on Home', added: 'Done: “{name}” is now in your wallet.', alreadyAdded: 'That business was already in your wallet.',
        removeAsk: 'Remove “{name}” from your wallet? It is only removed from here: the business keeps your account and your appointments.', removeYes: 'Yes, remove', removed: 'Service removed from your wallet.',
        meTitle: 'Account', customize: 'Customize my app', whatSeesTitle: 'What each business sees about me', whatSeesBody: 'Each business you add sees ONLY your real name and your mobile number, just as if you signed up in its app. Your nickname, your photo and everything you customize stay in your account.',
        shownName: 'Real name', shownPhone: 'Mobile number', photoToBiz: 'Let businesses see my photo', photoToBizHint: 'It starts off. Today no business sees your photo; if you turn it on, you save your permission for when that option exists.',
        lang: 'Language', logout: 'Log out', deleteAcct: 'Delete my account', deleteAsk: 'Your account, your photo, your preferences, your linked services and, if you use Personal finances, all of its data (entries, receipt photos, budget and goals) will be deleted. Businesses keep their customers and appointments. This cannot be undone. Enter your PIN to confirm.', deleteBtn: 'Delete everything', deleted: 'Your account was deleted.',
        noRecover: 'If you forget your PIN, only the SGN support team can reset it, after checking that it is you; no business can. Keep it in a safe place.',
        installTitle: 'Install the app', installIos: 'On your iPhone: tap Share (the square with the arrow) and then “Add to Home Screen”.', installIosAfter: 'Then open it from its new icon; it may ask for your PIN again.', installAndroid: 'Install it to open it like any other app.', installBtn: 'Install',
        photoTitle: 'Your photo', pickPhoto: 'Choose photo', takePhoto: 'Take photo', removePhoto: 'Remove photo', cropTitle: 'Adjust your photo', cropHint: 'Drag to center yourself. It is cropped square.', cropZoom: 'Zoom', cropUse: 'Use this photo', photoSaved: 'Photo saved.', photoRemoved: 'Photo removed.',
        phBtn: 'Saved', phSavedTitle: 'My saved photos', phSavedHint: 'What you used before is kept here. Tap one to use it again.', phCount: '{n} of {max}', phKindPhoto: 'Photo', phKindAvatar: 'Avatar', phInUse: 'in use', phFree: 'free', phPrivacy: 'Only you can see them. No business sees them.', phFull: 'You already have {max} saved. Saving a new one deletes the oldest one you are not using.', phNone: 'No saved photos yet. When you choose a photo or create an avatar, it will be kept here.', phErr: 'Your saved photos could not be loaded.', phSavedOn: 'Saved on {date}', phUse: 'Use this photo', phDelete: 'Delete from my saved', phInUseNote: 'This is the one you use now. To delete it, first remove your photo or choose another.', phDelAsk: 'Delete this saved photo?', phDelWarn: 'It disappears for good and cannot be undone.', phDelYes: 'Yes, delete', phClose: 'Close', phUsed: 'Photo changed.', phDeleted: 'Photo deleted from your saved ones.', e_IN_USE: 'This is the photo you use now: remove it or choose another first.',
        realName: 'Your real name', realNameHint: 'Businesses see this name.', nickname: 'Your nickname', nicknameHint: 'Only you see it: it is how the app greets you. Up to 30 letters.', greeting: 'How we greet you', greetOptF: 'Welcome (she)', greetOptM: 'Welcome (he)', greetOptN: 'Hi', greetOptT: 'By time of day',
        appName: 'Your app name', appNameHint: 'Up to 16 letters. It is the name you see inside the app and under its icon on your home screen (if you already had it installed, delete it and add it again so it takes the new name).', accent: 'Color', theme: 'Appearance', themeAuto: 'Automatic', themeLight: 'Light', themeDark: 'Dark',
        textSize: 'Text size', sizeNormal: 'Normal', sizeLarge: 'Large', showNext: 'Show “Coming up” on Home', orderTitle: 'Order of your services on Home', moveUp: 'Move up', moveDown: 'Move down', visibleHome: 'Show on Home', apColor: 'Color', apTheme: 'Theme', apSize: 'Text', apHome: 'Home', apHello: 'Hi, {name}', apSample: 'Pay the electric bill', apExample: 'Example', apButton: 'Add', apAutoNote: 'It changes on its own, like your phone.',
        accent_teal: 'Teal', accent_blue: 'Blue', accent_violet: 'Violet', accent_rose: 'Rose', accent_amber: 'Amber', accent_green: 'Green', liveHint: 'Changes show up right away and are saved to your account.',
        wizTitle1: 'Give your app a face', wizSub1: 'Add your photo (optional).', wizTitle2: 'Tell us about you', wizSub2: 'This is how you will look and how we greet you.', wizTitle3: 'Make it yours', wizSub3: 'Choose your app name and color.', wizOrderLater: 'When you add services you can sort them from “Customize my app”.', wizFinish: 'Finish',
        giro_barber: 'Barbershop', directoryNote: 'These businesses agreed to appear here.',
        e_NAME: 'Enter your name (up to 60 letters).', e_PHONE: 'Enter your full mobile number, digits only (8 to 15 digits).', e_PIN: 'The PIN must be 4 to 6 digits.', e_PHONE_TAKEN: 'That number already has an account. Log in with your PIN.',
        e_PIN_MISMATCH: 'The two PINs do not match.', e_MUST_CHANGE_PIN: 'Choose your new PIN to continue.', e_NOT_REQUIRED: 'Your PIN is already up to date.',
        e_BAD_CREDENTIALS: 'Wrong mobile number or PIN.', e_BAD_LEFT: 'Wrong mobile number or PIN. {n} attempts left.', e_LOCKED: 'Too many attempts. Try again in {n} min.', e_UNAUTHENTICATED: 'Your session ended. Please log in again.',
        e_LINK_FAILED: 'We could not add that business. Check the code or address and, if you were already a customer of that business, enter the PIN you used there. After several failed attempts it is locked for a few minutes.', e_TOO_MANY: 'You reached the maximum number of services.',
        e_PHOTO: 'The photo is not valid: use a JPG, PNG or WebP image of up to 5 MB.', e_NICKNAME: 'The nickname can have up to 30 letters.', e_APP_NAME: 'The app name can have up to 16 letters.', e_NOT_FOUND: 'That no longer exists.', e_NOT_AVAILABLE: 'This business is not available right now.',
        e_RATE_LIMIT: 'Too many requests. Wait a moment and try again.', e_ERROR: 'Something went wrong. Please try again.', days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    },
};
// «Cuenta» (Daniel, 2026-12-14; antes «Yo»): la lista grande al estilo de las apps de mensajes y cada una de sus pantallas internas. La barra de arriba enseña el nombre de la pantalla donde estás.
Object.assign(D.es, {
    ac_profile: 'Mi perfil', ac_settings: 'Ajustes', ac_verified: 'Celular verificado',
    ac_look: 'Apariencia', ac_look_sub: 'Color, tema, letra y orden de tus servicios',
    ac_app: 'Mi app en el celular', ac_app_sub: 'Nombre, ícono e instalación',
    appLead: 'Aquí eliges cómo se ve tu app en la pantalla de inicio de tu celular.', appInstalled: 'Ya está instalada', appInstalledSub: 'La abres desde su ícono, como cualquier app.',
    ac_sec: 'Seguridad', ac_sec_sub: 'PIN y otros aparatos',
    ac_priv: 'Privacidad', ac_priv_sub: 'Lo que ven los negocios',
    ac_notif: 'Notificaciones', ac_notif_sub: 'Qué avisos quieres recibir',
    ac_data: 'Almacenamiento y datos', ac_data_sub: 'Descargar o borrar lo tuyo',
    ac_help: 'Ayuda y soporte', ac_help_sub: 'Si perdiste tu PIN',
    ac_invite: 'Invitar a un amigo',
    ac_legal: 'Legal', ac_legal_sub: 'Privacidad y términos',
    ac_install_sub: 'Ponla en tu pantalla de inicio para abrirla más rápido.',
    ac_dataNone: 'Todavía no hay nada tuyo guardado en Finanzas, Espacios o Facturas. Cuando lo haya, aquí podrás descargarlo o borrarlo.',
    ac_nHead: 'Qué avisos quieres ver', ac_nHint: 'Esto cambia lo que ves en la campana y en Actividad, dentro de la app, y también lo que te llega al teléfono.',
    ac_n_space: 'Espacios', ac_n_space_h: 'Invitaciones y cambios en tus espacios', ac_n_appt: 'Citas', ac_n_appt_h: 'Cuando un negocio confirma o cancela una cita', ac_n_shop: 'Pedidos', ac_n_shop_h: 'Cuando un negocio confirma, tiene listo o manda tu pedido',
    ac_n_offer: 'Ofertas', ac_n_offer_h: 'Ofertas nuevas de tus aliados', nOffer: 'Oferta nueva en {business}: «{title}»', nOfferGroup: 'Ofertas de tus aliados',
    ac_n_learn: 'Aprender', ac_n_learn_h: 'Videos y guías nuevos de tus negocios', ac_n_news: 'Novedades', ac_n_news_h: 'Frase del día, celebraciones, noticias y cambios en tus servicios (llegan al teléfono)', nPhraseGroup: 'Frase del día', ac_n_invoice: 'Facturas', ac_n_invoice_h: 'Tickets por facturar y si te falta tu RFC',
ac_n_pending: 'Pendientes', ac_n_pending_h: 'Pagos, fechas de capacitación y pruebas o contratos por terminar',
n_pd_buydocs1: 'A una compra le falta la factura.', n_pd_buydocs: 'A {n} compras les falta la factura.', n_pd_pay_late1: 'Tienes un pago vencido.', n_pd_pay_late: 'Tienes {n} pagos vencidos.', n_pd_pay_soon1: 'Tienes un pago por vencer.', n_pd_pay_soon: 'Tienes {n} pagos por vencer.', n_pd_card_late1: 'Ya pasó la fecha de pago de una tarjeta. Si ya la pagaste, anótalo.', n_pd_card_late: 'Ya pasó la fecha de pago de {n} tarjetas. Si ya las pagaste, anótalo.', n_pd_card_soon1: 'Se acerca la fecha de pago de una tarjeta.', n_pd_card_soon: 'Se acerca la fecha de pago de {n} tarjetas.', n_pd_start: 'Falta «Con cuánto empiezo» de Finanzas en Mi perfil.', n_pd_trn1: 'Te falta 1 actividad de «{plan}» para el {date}.', n_pd_trn: 'Te faltan {n} actividades de «{plan}» para el {date}.',
n_pd_trial1: 'Te queda 1 día de prueba de {svc}.', n_pd_trial: 'Te quedan {n} días de prueba de {svc}.', n_pd_contract: 'Tu contrato de {svc} termina el {date}.', n_pd_tickets1: 'Tienes un ticket por facturar.', n_pd_tickets: 'Tienes {n} tickets por facturar.', n_pd_tk_soon1: '1 vence en 7 días o menos.', n_pd_tk_soon: '{s} vencen en 7 días o menos.', n_pd_rfc: 'Falta tu RFC para pedir tus facturas.',
n_go_fin: 'Abrir Finanzas', n_go_inv: 'Abrir Facturas', n_go_rfc: 'Poner mi RFC', n_go_trn: 'Abrir Capacitación', n_go_trial: 'Contratar', n_go_jor: 'Ir a mi jornada', n_go_face: 'Ver la checada', n_go_setup: 'Llenar ahora', n_pd_budget: 'Falta tu plan del mes: Finanzas › Anotar › Proyección.', n_pd_investor: 'Falta tu perfil de inversionista en Mi perfil.', setup_h: 'Completa tu perfil', setup_p: 'Tu prueba ya empezó. Esto se llena una sola vez.', setup_later: 'Después', n_go_chk: 'Ir a checar',
    ac_n_saved: 'Listo, guardado',
    ac_ios_title: 'Para ver el cambio en tu iPhone', ac_ios_1: 'Toca «Abrir en Safari» aquí abajo.', ac_ios_2: 'En Safari toca Compartir y luego «Agregar a pantalla de inicio».', ac_ios_3: 'Cuando ya esté el ícono nuevo, borra el anterior.',
    ac_ios_safari: 'Abrir en Safari', ac_ios_copy: 'Copiar enlace de la app', ac_ios_copied: 'Enlace copiado. Pégalo en Safari.', ac_ios_manual: 'Copia este enlace y pégalo en Safari: {url}', ac_ios_nosafari: 'No pude abrir Safari solo. Copié el enlace: pégalo en Safari.',
    ac_ios_why: 'En iPhone el nombre y el ícono se fijan al agregar la app, por eso hay que ponerla otra vez.', ac_ios_ok: 'Entendido',
});
Object.assign(D.en, {
    ac_profile: 'My profile', ac_settings: 'Settings', ac_verified: 'Verified mobile number',
    ac_look: 'Appearance', ac_look_sub: 'Color, theme, text size and order of your services',
    ac_app: 'My app on my phone', ac_app_sub: 'Name, icon and installation',
    appLead: 'Here you choose how your app looks on your phone’s home screen.', appInstalled: 'It is already installed', appInstalledSub: 'You open it from its icon, like any other app.',
    ac_sec: 'Security', ac_sec_sub: 'PIN and other devices',
    ac_priv: 'Privacy', ac_priv_sub: 'What businesses see',
    ac_notif: 'Notifications', ac_notif_sub: 'Which notices you want to get',
    ac_data: 'Storage and data', ac_data_sub: 'Download or delete your things',
    ac_help: 'Help and support', ac_help_sub: 'If you lost your PIN',
    ac_invite: 'Invite a friend',
    ac_legal: 'Legal', ac_legal_sub: 'Privacy and terms',
    ac_install_sub: 'Put it on your home screen to open it faster.',
    ac_dataNone: 'Nothing of yours is saved in Finances, Spaces or Invoices yet. When there is, you will be able to download or delete it here.',
    ac_nHead: 'Which notices you want to see', ac_nHint: 'This changes what you see in the bell and in Activity, inside the app, and also what reaches your phone.',
    ac_n_space: 'Spaces', ac_n_space_h: 'Invitations and changes in your spaces', ac_n_appt: 'Appointments', ac_n_appt_h: 'When a business confirms or cancels an appointment', ac_n_shop: 'Orders', ac_n_shop_h: 'When a business confirms, has ready or sends your order',
    ac_n_offer: 'Offers', ac_n_offer_h: 'New offers from your allies', nOffer: 'New offer at {business}: “{title}”', nOfferGroup: 'Offers from your allies',
    ac_n_learn: 'Learn', ac_n_learn_h: 'New videos and guides from your businesses', ac_n_news: 'News', ac_n_news_h: 'Phrase of the day, celebrations, news and changes to your services (sent to your phone)', nPhraseGroup: 'Phrase of the day', ac_n_invoice: 'Invoices', ac_n_invoice_h: 'Receipts to invoice and a missing tax ID',
ac_n_pending: 'To-dos', ac_n_pending_h: 'Payments, training deadlines and trials or contracts about to end',
n_pd_buydocs1: 'A purchase is missing its invoice.', n_pd_buydocs: '{n} purchases are missing their invoice.', n_pd_pay_late1: 'You have an overdue payment.', n_pd_pay_late: 'You have {n} overdue payments.', n_pd_card_late1: 'A card payment date has passed. If you already paid it, note it.', n_pd_card_late: 'The payment date of {n} cards has passed. If you already paid them, note it.', n_pd_card_soon1: 'A card payment date is coming.', n_pd_card_soon: '{n} card payment dates are coming.', n_pd_start: '“What I start with” is missing in My profile, under Finances.', n_pd_pay_soon1: 'You have a payment due soon.', n_pd_pay_soon: 'You have {n} payments due soon.', n_pd_trn1: 'You have 1 activity left in “{plan}” by {date}.', n_pd_trn: 'You have {n} activities left in “{plan}” by {date}.',
n_pd_trial1: '1 day left in your {svc} trial.', n_pd_trial: '{n} days left in your {svc} trial.', n_pd_contract: 'Your {svc} contract ends on {date}.', n_pd_tickets1: 'You have a receipt to invoice.', n_pd_tickets: 'You have {n} receipts to invoice.', n_pd_tk_soon1: '1 expires in 7 days or less.', n_pd_tk_soon: '{s} expire in 7 days or less.', n_pd_rfc: 'Your tax ID is missing to request your invoices.',
n_go_fin: 'Open Finance', n_go_inv: 'Open Invoices', n_go_rfc: 'Add my tax ID', n_go_trn: 'Open Training', n_go_trial: 'Subscribe', n_go_jor: 'Go to my schedule', n_go_face: 'See the punch', n_go_setup: 'Fill it in now', n_pd_budget: 'Your month plan is missing: Finances › Add › Plan.', n_pd_investor: 'Your investor profile is missing in My profile.', setup_h: 'Complete your profile', setup_p: 'Your trial has started. You fill this in just once.', setup_later: 'Later', n_go_chk: 'Go clock',
    ac_n_saved: 'Done, saved',
    ac_ios_title: 'To see the change on your iPhone', ac_ios_1: 'Tap “Open in Safari” below.', ac_ios_2: 'In Safari tap Share and then “Add to Home Screen”.', ac_ios_3: 'Once the new icon is there, delete the old one.',
    ac_ios_safari: 'Open in Safari', ac_ios_copy: 'Copy the app link', ac_ios_copied: 'Link copied. Paste it in Safari.', ac_ios_manual: 'Copy this link and paste it in Safari: {url}', ac_ios_nosafari: 'I could not open Safari by myself. I copied the link: paste it in Safari.',
    ac_ios_why: 'On iPhone the name and the icon are fixed when the app is added, so you have to add it again.', ac_ios_ok: 'Got it',
});
const store = {
    get(k, fallback) { try { const v = localStorage.getItem(`mi.${k}`); return v === null ? fallback : v; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(`mi.${k}`, v); } catch { /* sin almacenamiento: la app sigue sirviendo, solo no recuerda */ } },
    del(k) { try { localStorage.removeItem(`mi.${k}`); } catch { /* igual */ } },
};
// Apertura de la app (Daniel, 2026-12-14): el logo grande de un color al abrir; mi-open.js se carga en el <head> y pinta solo. Aquí solo se le avisa el color y el ícono de la persona, cuándo ya hay qué enseñar y cuándo se cierra la sesión. Sin él, la app abre como siempre.
const op = window.MiOpen || null;
let lang =store.get('lang', '') || ((navigator.language || 'es').toLowerCase().startsWith('en') ? 'en' : 'es');
if (!D[lang]) lang = 'es';
const T = (key, params) => String((D[lang][key] ?? D.es[key] ?? key)).replace(/\{(\w+)\}/g, (_, n) => (params && params[n] !== undefined ? params[n] : `{${n}}`));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (lang === 'en' ? 'en-US' : 'es-MX');
const dateObj = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const fmtDate = (date) => { const d = dateObj(date); return d ? d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; };
const fmtTime = (time) => {
    const m = /^(\d{2}):(\d{2})$/.exec(time || '');
    if (!m) return '';
    if (lang !== 'en') return `${m[1]}:${m[2]}`;
    const h = Number(m[1]); return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};

// ---------- estado ----------
const S = {
    token: store.get('session', ''), me: null, next: null, photo: '', photoVer: '', tab: 'home', view: '', wiz: { step: 1 }, authMode: 'register',
    modal: null, crop: null, loading: true, offline: false, notice: '', add: { code: '', pin: '', error: '', busy: false }, addOpen: false, installEvent: null,
    backTo: 'services', // de dónde se abrió Aprender u Oportunidades (su botón «‹» vuelve ahí): 'services', 'allies' o 'home'
    notices: null, // la bandeja de la campana: { list, loading, error } (el número sin leer viene en S.me.notices.unread)
    secOpen: false, // «Cuenta › Seguridad»: el formulario de cambiar el PIN está abierto
    legal: null, // qué textos legales ya publicó SGN: { privacy, terms } (null = todavía no se pregunta; sin ninguno publicado no sale el bloque «Privacidad y términos»)
    afterLogout: '', // 'forgot' = al cerrar la sesión se abre «Olvidé mi PIN» (el botón de «Ayuda y soporte»)
    prefs: null, // Cuenta › Notificaciones: qué categorías de avisos quiere ver { space, appt, learn, invoice } (null = todavía no se lee)
    iosNote: false, lookName0: '', // Cuenta › Apariencia: el aviso de «en iPhone hay que reponer el ícono» y el nombre de la app con que se abrió la pantalla
};
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const person = () => (S.me && S.me.person) || null;

// ---------- red ----------
async function api(method, path, body, rawType) { // rawType: el cuerpo es un archivo (Blob) y se manda tal cual con ese tipo, sin JSON (la constancia de situación fiscal)
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = rawType || 'application/json';
    if (S.token) headers.Authorization = `Bearer ${S.token}`;
    let res;
    try { res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : (rawType ? body : JSON.stringify(body)), cache: 'no-store' }); } catch { throw { code: 'OFFLINE' }; }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && data.code === 'UNAUTHENTICATED' && data.reason === 'replaced') S.replacedFlag = true; // otro aparato entró con esta cuenta: endSession lo dice con su propio texto (el code sigue siendo UNAUTHENTICATED: todas las pantallas lo tratan igual)
    if (res.status === 401 && data.code === 'SESSION_LOCKED' && lk) { lk.onServerLocked(data); throw { status: 401, code: 'SESSION_LOCKED' }; } // el servidor bloqueó esta sesión: se enseña «Pon tu PIN» y nadie más avisa nada
    if (!res.ok) throw Object.assign({ status: res.status }, data, { code: data.code || (res.status === 429 ? 'RATE_LIMIT' : 'ERROR') });
    return data;
}
function errText(err) {
    const code = (err && err.code) || 'ERROR';
    if (code === 'OFFLINE') return T('offline');
    if (code === 'SESSION_LOCKED') return ''; // ya se enseña «Pon tu PIN»: no hay nada más que decir
    if (code === 'LOCKED') { const mins = err.until ? Math.max(1, Math.ceil((Date.parse(err.until) - Date.now()) / 60000)) : 15; return T('e_LOCKED', { n: mins }); }
    if (code === 'BAD_CREDENTIALS' && typeof err.attemptsLeft === 'number') return T('e_BAD_LEFT', { n: err.attemptsLeft });
    if (code === 'BAD_PIN' && typeof err.attemptsLeft === 'number') return T('e_BAD_PIN_LEFT', { n: err.attemptsLeft });
    const key = `e_${code}`;
    return (D[lang][key] || D.es[key]) ? T(key) : T('e_ERROR');
}
function toast(text) {
    if (!text) return;
    const el = document.createElement('div');
    el.className = 'mi-toast'; el.setAttribute('role', 'status'); el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3600);
}
// Subir un archivo CON barra de avance (XMLHttpRequest: fetch no sabe cuánto se mandó). Devuelve una promesa con .abort(); falla igual que api() (OFFLINE sin red, ABORT si se cancela). Lo usa mi-inv-docs.js.
function upload(method, path, blob, type, onProgress) {
    const xhr = new XMLHttpRequest();
    const promise = new Promise((resolve, reject) => {
        xhr.open(method, `${BASE}${path}`);
        if (S.token) xhr.setRequestHeader('Authorization', `Bearer ${S.token}`);
        xhr.setRequestHeader('Content-Type', type || 'application/octet-stream');
        xhr.responseType = 'text';
        if (onProgress && xhr.upload) xhr.upload.onprogress = (ev) => { if (ev.lengthComputable && ev.total) onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100))); };
        xhr.onload = () => {
            let data = {}; try { data = JSON.parse(xhr.responseText || '{}'); } catch { data = {}; }
            if (xhr.status === 401 && data.code === 'SESSION_LOCKED' && lk) { lk.onServerLocked(data); reject({ status: 401, code: 'SESSION_LOCKED' }); return; }
            if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(Object.assign({ status: xhr.status }, data, { code: data.code || (xhr.status === 429 ? 'RATE_LIMIT' : 'ERROR') }));
        };
        xhr.onerror = () => reject({ code: 'OFFLINE' });
        xhr.ontimeout = () => reject({ code: 'OFFLINE' });
        xhr.onabort = () => reject({ code: 'ABORT' });
        xhr.send(blob);
    });
    promise.abort = () => xhr.abort();
    return promise;
}
// «Por comprar» (mi-buy.js) vive dentro de Finanzas y se arma más abajo (necesita a Aliados); Finanzas lo pide cuando lo va a pintar
let buy = null;
// Lo que Finanzas personales (mi-fin.js) necesita de esta página. mi-fin.js no hace nada por su cuenta: aquí se arma y, si el archivo no cargó, la app sigue sin el servicio.
async function rawGet(path) {
    const headers = {};
    if (S.token) headers.Authorization = `Bearer ${S.token}`;
    let res;
    try { res = await fetch(`${BASE}${path}`, { headers, cache: 'no-store' }); } catch { throw { code: 'OFFLINE' }; }
    if (res.status === 401 && lk) res.clone().json().then((j) => { if (j && j.code === 'SESSION_LOCKED') lk.onServerLocked(j); }).catch(() => {});
    return res;
}
// opts.purge = la persona CERRÓ su sesión a propósito: lo de Finanzas guardado en este aparato (movimientos sin enviar y el estado en caché) se borra con ella. Si la sesión terminó sola (venció o soporte restableció el PIN)
// no se borra: son capturas de la persona que se mandan al volver a entrar con su celular.
function forgetSession(opts) { // todo lo que la página recordaba de la sesión se olvida (sin dibujar nada): lo usan «Cerrar sesión» y «Reiniciar demo»
    if (opp) opp.reset();
    if (adv) adv.reset();
    if (ln) ln.reset();
    if (lrn) lrn.reset(); // lo que Aprender tenía en pantalla se olvida
    if (vf) vf.reset(); // y lo de la verificación del celular (códigos y PIN escritos) también
    if (nt) { if (opts && opts.purge) nt.purgeLocal(); nt.reset(); } // y lo de Notas (y, al cerrar sesión a propósito, lo guardado sin enviar)
    if (cl) { if (opts && opts.purge) cl.purgeLocal(); cl.reset(); } // y lo del Calendario, igual
    if (trn) { if (opts && opts.purge) trn.purgeLocal(); trn.reset(); } // y lo de Capacitación
    if (chk) { if (opts && opts.purge) chk.purgeLocal(); chk.reset(); } // y lo del Checador
    if (tp) { if (opts && opts.purge) tp.purgeLocal(); tp.reset(); } // y lo de Consejos
    if (fr) { if (opts && opts.purge) fr.purgeLocal(); fr.reset(); } // y lo de Frases
    if (mkt) mkt.reset(); // y lo de Mercadito (no guarda nada en el aparato)
    if (mlib) mlib.reset(); // y lo de Mi biblioteca y Análisis (tampoco)
    if (cn) { if (opts && opts.purge) cn.purgeLocal(); cn.reset(); } // y lo de Conecta (borradores y conversación abierta)
    if (inv) { if (opts && opts.purge) inv.purgeLocal(); inv.reset(); } // lo que Facturas tenía en pantalla se olvida (y, al cerrar sesión a propósito, lo guardado sin enviar)
    if (pf) pf.reset(); // y lo de Mi perfil (Sobre mí) que se había leído
    if (buy) buy.reset();
    if (fin) { if (opts && opts.purge) fin.purgeLocal(); fin.reset(); } // lo que Finanzas tenía en pantalla se olvida
    if (sp) sp.reset(); // y lo de Espacios compartidos también
    if (ico) ico.reset(); // y la imagen del ícono que se estaba armando
    if (actv) actv.reset(); // y lo de Actividad
    if (prr) prr.reset(); // y «Qué es urgente para mí»
    if (al) al.reset(); // y la lista de Aliados
    if (lk) lk.reset(); // y el aviso de inactividad y el bloqueo de este aparato
    if (pu) pu.reset(); // y este teléfono deja de recibir avisos
    if (hp) hp.reset(); // y se apaga el recorrido o el Modo ayuda que estuviera abierto
    if (sup) sup.reset(); // y se borra el borrador de «Pedir soporte» (y la última pantalla que visitó)
    if (upd) upd.reset(); // y lo que se había leído de las actualizaciones del sistema
    if (priv) priv.reset(); if (amg) amg.reset();
    if (um) um.reset(); // y lo que se había leído de la hoja de cobro de cada servicio
    if (soon) soon.reset(); // y lo que se había leído de los servicios que aún no abren (y su «Avísame»)
    if (home) home.reset(); // y lo que el Inicio había leído (saldo del mes, facturas por pedir)
    if (pay) pay.reset(); // y la hoja de pago que estaba abierta (con el comprobante que había elegido)
    if (dt) dt.reset(); // y las fechas especiales que se habían leído (y la que se estaba escribiendo)
    if (window.MiFace) window.MiFace.forget(); // y las llaves de Face ID que se habían leído (otra cuenta en este mismo celular tiene las suyas)
    if (av) av.reset(); // y el avatar que se estaba armando
    S.addOpen = false; S.token = ''; S.me = null; S.next = null; S.photo = ''; S.photoVer = ''; S.tab = 'home'; S.view = ''; S.modal = null; S.crop = null; S.wiz = { step: 1 }; S.backTo = 'services'; S.notices = null; S.secOpen = false; S.authDraft = null; S.prefs = null; S.iosNote = false; S.photos = null; S.photosVer = null; S.photosErr = false; S.photosBusy = false;
}
function endSession(message, opts) {
    const replaced = !!S.replacedFlag; S.replacedFlag = false; // SESIÓN ÚNICA: ¿la sesión se cerró porque otro aparato entró con la cuenta?
    forgetSession(opts);
    legalTicks = {}; // las casillas de «Antes de continuar» nunca pasan a otra sesión
    if (S.afterLogout) { S.authMode = S.afterLogout; S.afterLogout = ''; } // «Recuperar mi PIN con un código»: se sale y se abre ese camino
    else if (message === T('sessionEnded')) S.authMode = 'login'; // la sesión se cerró sola (o la desplazó otro aparato): «Entra otra vez» abre directo la pestaña «Entrar», no «Crear cuenta»
    store.del('session');
    if (op) op.forget(); // la apertura ya no recuerda ni el color ni el ícono de esta persona en este teléfono
    S.notice = replaced && message === T('sessionEnded') ? T('sessionReplaced') : (message || '');
    const note = S.notice;
    render();
    if (vf) vf.loadStatus().then(() => { if (!S.token) { if (!S.notice) S.notice = note; render(); } }); // ¿«Olvidé mi PIN» con código está disponible? (el segundo dibujo conserva el aviso: antes lo borraba al instante y «Tu sesión se cerró…» casi no se alcanzaba a leer)
}
// un error que dice que la sesión ya no vale cierra la sesión de este aparato; cualquier otro se avisa
function fail(err, quiet) {
    if (err && err.code === 'UNAUTHENTICATED') { endSession(T('sessionEnded')); return true; }
    if (err && err.code === 'DEMO_EXPIRED') { endSession(T('dm_expired')); return true; } // la demo ya venció (24 h): se borró en el servidor
    if (err && err.code === 'SESSION_LOCKED') return true; // la sesión se bloqueó: la pantalla de «Pon tu PIN» ya se está enseñando
    if (err && err.code === 'MUST_CHANGE_PIN') { if (!(S.me && S.me.mustChange)) loadMe(true); return true; } // entró con un PIN temporal: la página solo enseña «Elige tu PIN nuevo»
    if (!quiet) toast(errText(err));
    return false;
}
const fin = typeof window.MiFin === 'function'
    ? window.MiFin({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), addTexts: (code, texts) => Object.assign(D[code], texts), spaceEntry: () => (sp ? sp.entry() : ''), lifted: () => !!(sn && sn.which() === 'fin'), openMe: (view) => openMe(view), buy: () => buy })
    : null;
// Espacios compartidos (pieza 4): vive dentro de Finanzas; mi-space.js tampoco hace nada por su cuenta. Si el archivo no cargó, Finanzas sigue igual y no sale «Mis espacios».
const sp = typeof window.MiSpace === 'function'
    ? window.MiSpace({ S, T, esc, api, rawGet, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts), openFin: () => fin.open() })
    : null;
// Celular con lada por país (Daniel, 2026-12-14): mi-phone.js tampoco hace nada por su cuenta; si el archivo no cargó, el campo del celular es el de siempre (solo números, de 8 a 15).
const ph = typeof window.MiPhone === 'function'
    ? window.MiPhone({ T, esc, store, lang: () => lang, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Verificación del celular: mi-verify.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue exactamente igual (sin tarjeta, sin «Olvidé mi PIN» por código y sin aviso en Préstamos).
const vf = typeof window.MiVerify === 'function'
    ? window.MiVerify({ S, T, esc, api, fail, errText, toast, render, locale, phone: ph, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts), langSwitch: (center) => langSwitch(center), goMe: () => { S.tab = 'me'; S.view = 'me-security'; render(); window.scrollTo(0, 0); } })
    : null;
// Probar demo (2026-12-21): mi-demo.js tampoco hace nada por su cuenta; si el archivo no cargó, la entrada queda como siempre (sin «Probar demo»).
const demo = typeof window.MiDemo === 'function'
    ? window.MiDemo({ S, T, esc, api, fail, errText, toast, render, lang: () => lang, enter: (out) => enterSession(out), forget: (opts) => forgetSession(opts), endSession: (message, opts) => endSession(message, opts), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Oportunidades · Invertir (pieza 1): mi-opp.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin la pestaña.
// Oportunidades · Adelanto de quincena (pieza 2): vive dentro de la pestaña Oportunidades; mi-adv.js tampoco hace nada por su cuenta. desde 2026-12-19 cada servicio es su propia pantalla (sin la tira «Invertir | Adelanto | Préstamos»).
const adv = typeof window.MiAdv === 'function'
    ? window.MiAdv({ S, T, esc, api, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
const opp = typeof window.MiOpp === 'function'
    ? window.MiOpp({ S, T, esc, api, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Oportunidades · Préstamos con un prestamista aliado (pieza 3): una tercera sección dentro de la pestaña Oportunidades; mi-ln.js tampoco hace nada por su cuenta.
const ln = typeof window.MiLoan === 'function'
    ? window.MiLoan({ S, T, esc, api, fail, errText, toast, render, locale, verifyBanner: (info) => (vf ? vf.banner(info) : ''), lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Aprender (pieza 3): su propia pestaña con los videos y guías de los negocios de la persona; mi-learn.js tampoco hace nada por su cuenta. goTab lo usa la tarjeta de Inicio.
const lrn = typeof window.MiLearn === 'function'
    ? window.MiLearn({ S, T, esc, api, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts), goTab: (tab) => { S.backTo = 'home'; S.tab = tab; S.view = ''; render(); if (lrn) lrn.enter(); window.scrollTo(0, 0); } })
    : null;
// Facturas para personas (pieza 1): mi-inv.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio.
const inv = typeof window.MiInv === 'function'
    ? window.MiInv({ S, T, esc, person, store, locale, api, rawGet, upload, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Notas (Daniel, 2026-12-18; pieza 1): mi-notes.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio. Dentro de Notas la barra de abajo es la del servicio (nt.nav()) y su primer botón, «Umbral», vuelve a Inicio.
const nt = typeof window.MiNotes === 'function'
    ? window.MiNotes({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Calendario (Daniel, 2026-12-18; pieza 3a): el noveno servicio de UMBRAL. mi-cal.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio. Dentro del Calendario la barra de abajo es la del servicio (cl.nav()). Lo que viene de Notas se abre con openNotes.
// Capacitación (Daniel, 2026-12-21): el servicio de UMBRAL para armar planes de capacitación para ti y para otras personas con cuenta de Umbral. mi-train.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio.
const trn = typeof window.MiTrain === 'function'
    ? window.MiTrain({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Checador (Daniel, 2026-12-22): el servicio del NEGOCIO de la persona (checar entrada, descanso y salida). mi-chk.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio. Solo sale con el servicio abierto y una liga «De mi negocio».
// «Reporte» de cada servicio (mi-reports.js): un solo anfitrión; los servicios solo ponen su botón
const rpt = window.MiReports ? window.MiReports.make({ S, T, esc, api, fail, toast, render, locale, lang: () => lang, person, addTexts: (code, texts) => Object.assign(D[code], texts) }) : null;
const chk = typeof window.MiChk === 'function'
    ? window.MiChk({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), goUmbral: () => gotoTab('home'), openMe: (view) => openMe(view), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
const cl = typeof window.MiCal === 'function'
    ? window.MiCal({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), doLogout: () => logout(true), goUmbral: () => gotoTab('home'), home: () => home, openNotes: () => { if (nt && nt.visible()) nt.open(); }, act: () => actv, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Consejos (Daniel, 2026-12-21): el décimo servicio de UMBRAL; desde el mismo día es un servicio como Notas y Calendario (su mes de prueba y su contrato; «abierto para todas» solo si SGN lo prende). mi-tips.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin el servicio.
// goProfile = a dónde va «Completar en Mi perfil» (la etapa y lo que le interesa viven en Mi perfil › Sobre mí, no aquí): abre «Sobre mí» y al guardar regresa a Consejos (back 'tips'); sin mi-profile.js lleva a Cuenta.
const tp = typeof window.MiTips === 'function'
    ? window.MiTips({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), goUmbral: () => gotoTab('home'), goProfile: () => { if (pf) pf.openPart('about', 'tips'); else gotoTab('me'); }, canPitch: () => !!um, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Frases (Daniel, 2026-12-22): el servicio de frases, poemas y poesía de Umbral. mi-frases.js tampoco hace nada por su cuenta; si el archivo no cargó, el mosaico de Servicios sigue sin «Abrir». Su nombre sale de fr_title.
const fr = typeof window.MiFrases === 'function'
    ? window.MiFrases({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Mercadito, pieza 2 (2026-12-23): «Mis publicaciones». mi-mkt.js tampoco hace nada por su cuenta; si el archivo no cargó, el mosaico sigue sin «Abrir». Dentro, la barra de abajo es la del servicio (mkt.nav()).
const mkt = typeof window.MiMkt === 'function'
    ? window.MiMkt({ S, T, esc, api, rawGet, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Mi biblioteca y Análisis (2026-12-24): mi-lib.js tampoco hace nada por su cuenta (salvo quitar de la dirección el código de una liga recibida); si el archivo no cargó, los dos mosaicos siguen sin «Abrir». Dentro, la barra de abajo es la del servicio (mlib.nav()).
const mlib = typeof window.MiLib === 'function'
    ? window.MiLib({ S, T, esc, api, rawGet, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Conecta, pieza 1 (Daniel, 2026-12-19): la conversación con el negocio donde ya eres cliente. mi-conn.js tampoco hace nada por su cuenta; si el archivo no cargó, el mosaico sigue en «Próximamente». Dentro de Conecta la barra de abajo es la del servicio (cn.nav()).
const cn = typeof window.MiConn === 'function'
    ? window.MiConn({ S, T, esc, locale, api, rawGet, fail, errText, toast, render, lang: () => lang, reloadMe: () => loadMe(true), goUmbral: () => gotoTab('home'), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Barra de abajo DENTRO de cada servicio (Daniel, 2026-12-18: «su propia opción y el botón de Umbral»): mi-svcnav.js tampoco hace nada por su cuenta; sin él, la barra de siempre. Notas trae la suya (nt.nav()).
const sn = typeof window.MiSvcNav === 'function'
    ? window.MiSvcNav({ S, T, esc, render, goUmbral: () => gotoTab('home'), mods: () => ({ fin, inv, sp, lrn, opp, adv, ln, buy }), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// Ícono y nombre propios de la pantalla de inicio (con la banda «by Geipsa»): mi-icon.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue sin esa tarjeta.
const ico = typeof window.MiIcon === 'function'
    ? window.MiIcon({ S, T, esc, api, fail, errText, toast, render, root, addTexts: (code, texts) => Object.assign(D[code], texts), afterSave: () => iosReplaceNote() })
    : null;
// Color a gusto y tamaño del texto: mi-look.js tampoco hace nada por su cuenta; si el archivo no cargó, la app sigue con los 6 colores y el selector Normal/Grande.
const look = typeof window.MiLook === 'function'
    ? window.MiLook({ S, T, esc, person, saveProfile, render, root, store, ACCENTS, hexOf, inkOn, toast: (text) => toast(text), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Mi perfil (Perfil único, Daniel 2026-12-20): la lista de partes (foto y nombre, Sobre mí, perfil de inversionista, razones sociales, celular), «Sobre mí» y sus datos; mi-profile.js tampoco hace nada por su cuenta (sin él «Editar perfil» queda como siempre). Inversiones y Facturas mandan aquí lo que antes llenaban por su lado.
const pf = typeof window.MiProfile === 'function'
    ? window.MiProfile({ S, T, esc, api, rawGet, fail, errText, toast, render, locale, lang: () => lang, reloadMe: () => loadMe(true), addTexts: (code, texts) => Object.assign(D[code], texts), person: () => person(),
        mods: () => ({ opp, inv, rec: actv && actv.rec ? actv : null, prio: prr, chk: chk && chk.pfVisible() ? chk : null, fin: fin && fin.visible() ? fin : null }), openMe: (view) => openMe(view), meScreen: (body, act) => meScreen(body, act), basicView: () => profileView(), goOpp: () => gotoTab('opp'), openInv: () => { if (inv) inv.open(); }, goTips: () => { S.tab = 'home'; if (tp) tp.open(); } })
    : null;
if (pf) { if (opp) opp.attachProfile(pf); if (inv) inv.attachProfile(pf); }
// Actividad (la 3.ª pestaña de la barra de abajo; la constante se llama «actv» porque el manejador de clics ya usa «act» para el data-act): mi-act.js tampoco hace nada por su cuenta; si el archivo no cargó, la pestaña NO sale (nunca una pantalla vacía). Devuelve { visible, view, enter, badge, click, submit, input, change, afterMe, reset }.
// Aliados (Daniel, 2026-12-15; la pestaña entre Servicios y Actividad): los negocios de SGN que ofrecen sus servicios y la persona puede pedir. mi-allies.js tampoco hace nada por su cuenta; si el archivo no cargó, la pestaña NO sale. Devuelve { visible, view, enter, modal, focus, click, input, reset }.
const al = typeof window.MiAllies === 'function'
    ? window.MiAllies({ S, T, esc, api, fail, errText, toast, render, locale, lang: () => lang, svcLogo: (l) => svcLogo(l), fmtTime, addTexts: (code, texts) => Object.assign(D[code], texts), link: (code) => linkOnly(code), openBiz: (id, svc, staff, offer) => openService(id, svc, staff, offer), goAdd: (code) => goAdd(code),
        addBlock: () => addBlock(), openLearn: (linkId) => openLearnFor(linkId), learn: () => lrn, person: () => person(), learnTile: () => learnTile(), focusAdd: () => focusAdd(), dates: () => dt, gotoTab: (tab, keep) => gotoTab(tab, keep) })
    : null;
// «Por comprar» (Daniel, 2026-12-26): la lista de compras dentro de Finanzas; mi-buy.js tampoco hace nada por su cuenta (sin él, la barra de Finanzas sale sin «Compras»)
if (fin && typeof window.MiBuy === 'function') buy = window.MiBuy({ S, T, esc, person, store, api, rawGet, fail, errText, toast, render, locale, fin: () => fin, allies: () => al, addTexts: (code, texts) => Object.assign(D[code], texts) });
const actv = typeof window.MiActivity === 'function'
    ? window.MiActivity({ S, T, esc, person, store, locale, api, rawGet, fail, errText, toast, render, openMe: (view) => openMe(view), meScreen: (body, act) => meScreen(body, act), lang: () => lang, dates: () => dt, cal: () => cl, reloadMe: () => loadMe(true), doLogout: () => logout(true), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Cuenta › Mi perfil › «Qué es urgente para mí» (Daniel, 2026-12-22): las tres reglas de qué sale como Urgente en el Inicio; mi-prirules.js tampoco hace nada por su cuenta (sin él o sin mi-prio.js, Mi perfil sale sin esa parte). Devuelve { view, enter, reset, click }.
const prr = typeof window.MiPrioRules === 'function' && window.MiPrio
    ? window.MiPrioRules({ S, T, esc, api, fail, errText, toast, render, meScreen: (body, act) => meScreen(body, act), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Tiempo de inactividad (Daniel, 2026-12-14): el aviso de inactividad, la pantalla de «Pon tu PIN» y Cuenta › Seguridad › Tiempo de inactividad; mi-lock.js tampoco hace nada por su cuenta (sin él la app sigue como siempre; el servidor igual bloquea).
const lk = typeof window.MiLock === 'function'
    ? window.MiLock({ S, T, esc, store, api, fail, errText, toast, render, reloadMe: () => loadMe(true), endSession, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Notificaciones del teléfono (Daniel, 2026-12-14): el permiso del teléfono, cuánto se ve en la pantalla de bloqueo (completa / solo un aviso / nada), por tipo de aviso y horario sin avisos; mi-push.js tampoco hace nada por su cuenta (sin él Cuenta › Notificaciones queda como siempre).
const pu = typeof window.MiPush === 'function'
    ? window.MiPush({ S, T, esc, api, fail, errText, toast, render, root, bellCats: () => NOTICE_CATS, saveBell: (cat, on) => saveNotifPref(cat, on), loadBell: () => { S.prefs = null; render(); loadPrefs(); }, blocked: () => legalPending().length > 0 || !!(lk && lk.locked()), isIos: () => isIos(), locale: () => locale(), lang: () => lang, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Ayuda y soporte (Daniel, 2026-12-14): los recorridos sobre la pantalla real y el Modo ayuda (tocar un botón y que explique qué es, sin ejecutarlo); mi-help.js tampoco hace nada por su cuenta (sin él, Ayuda y soporte queda como siempre).
const hp = typeof window.MiHelp === 'function'
    ? window.MiHelp({ S, T, esc, api, fail, toast, addTexts: (code, texts) => Object.assign(D[code], texts), person: () => (S.me && S.me.person) || null, visible: (id) => (id === 'fin' ? !!(fin && fin.visible()) : id === 'inv' ? !!(inv && inv.visible()) : id === 'space' ? !!(sp && sp.visible()) : id === 'notes' ? !!(nt && nt.visible()) : id === 'calendar' ? !!(cl && cl.visible()) : id === 'tips' ? !!(tp && tp.visible()) : id === 'frases' ? !!(fr && fr.visible()) : false), go: (tab) => gotoTab(tab), locked: () => !!(lk && lk.locked()), rerender: () => render(), press: (act) => press(act), setMe: (out) => { S.me = out; } })
    : null;
// Pedir soporte (Daniel, 2026-12-14): en Ayuda y soporte, contarle a soporte de SGN qué pasó (con capturas) y seguir la solicitud aquí; mi-sup.js tampoco hace nada por su cuenta (sin él, Ayuda y soporte queda como siempre).
// Actualizaciones (Daniel, 2026-12-20): en Cuenta, «Qué hay de nuevo en el sistema» (lo que SGN puso en producción y marcó para las personas, con «Qué cambió» y «Para qué te sirve»); mi-upd.js tampoco hace nada por su cuenta (sin él, Cuenta queda como siempre).
const upd = typeof window.MiUpdates === 'function'
    ? window.MiUpdates({ S, T, esc, store, api, fail, render, lang: () => lang, locale: () => locale(), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Privacidad (Daniel, 2026-12-28): «Así te ve un negocio», quién te ve y tus permisos; mi-priv.js tampoco hace nada por su cuenta (sin él, Privacidad queda como siempre).
const priv = typeof window.MiPrivacy === 'function'
    ? window.MiPrivacy({ S, T, esc, store, api, fail, errText, toast, render, addTexts: (code, texts) => Object.assign(D[code], texts), meScreen: (body) => meScreen(body), phoneShow: (p) => (ph ? ph.show(p) : p),
        initial: () => initialOf(), photo: () => S.photo, svcLogo: (l) => svcLogo(l), saveProfile: (patch) => saveProfile(patch), openPhoto: () => openMe(pf ? 'me-pf-basic' : 'me-profile'),
        addBiz: () => { S.addOpen = true; gotoTab('allies'); focusAdd(); }, hasAbout: () => !!pf, locOn: () => !!(chk && chk.hasLoc()), locState: () => chk.locState(), openLoc: () => chk.openPf('loc'),
        connOn: () => !!(cn && cn.visible()), openData: () => { openMe('me-data'); S.meBackTo = 'me-privacy'; } })
    : null;
// Invitar a un amigo y «Descubre Umbral» (Daniel, 2026-12-29): mi-amigo.js tampoco hace nada por su cuenta (sin él, «Invitar» no sale)
const amg = typeof window.MiAmigo === 'function'
    ? window.MiAmigo({ S, T, esc, store, api, fail, errText, toast, render, addTexts: (code, texts) => Object.assign(D[code], texts), meScreen: (body) => meScreen(body), aSvg: (inner) => aSvg(inner), press: (act, data) => press(act, data),
        openMe: (view) => openMe(view), copy: (text) => copyText(text), standalone: () => isStandalone(), locale: () => locale(), lang: () => lang, gotoTab: (tab) => gotoTab(tab), reloadMe: () => loadMe(true), tryDemo: () => (demo ? demo.click('demo-kind', { dataset: { kind: 'data' } }) : null) })
    : null;
const sup = typeof window.MiSupport === 'function'
    ? window.MiSupport({ S, T, esc, api, fail, errText, toast, render, locale: () => locale(), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// UMBRAL (Daniel, 2026-12-15): «Probar mes de prueba» y «Contratar» en cada ficha de Servicios de Umbral y la hoja de cobro; mi-umbral.js tampoco hace nada por su cuenta (sin él, las fichas salen sin esos botones).
// «Próximamente» con fichas y «Qué es» (Daniel, 2026-12-22): las fichas chicas del Inicio y la tarjeta de Servicios abren la pantalla que cuenta qué es el servicio, sus beneficios y el «Avísame cuando esté». mi-soon.js tampoco hace nada por su cuenta: sin él, todo queda como siempre.
const soon = typeof window.MiSoon === 'function'
    ? window.MiSoon({ S, T, esc, api, fail, render, lang: () => lang, look: (svc) => umLook(svc), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
const um = typeof window.MiUmbral === 'function'
    ? window.MiUmbral({ S, T, esc, store, api, fail, toast, render, locale: () => locale(), reloadMe: () => loadMe(true), look: (svc) => umLook(svc), press: (act, data) => press(act, data), askSetup: (svc) => askSetup(svc), hasSoon: () => !!soon, addTexts: (code, texts) => Object.assign(D[code], texts), openPay: typeof window.MiPay === 'function' ? (svc, step) => pay.open(svc, step) : undefined, ribbon: (svc) => (dt ? dt.ribbon(svc) : '') })
    : null;
// Pago por transferencia (Daniel, 2026-12-15): después de «Contratar», la cuenta de depósito, el concepto y subir el comprobante de pago. mi-pay.js tampoco hace nada por su cuenta: sin él, «Contratar» termina con el aviso de siempre.
const pay = typeof window.MiPay === 'function'
    ? window.MiPay({ S, T, esc, api, fail, toast, render, locale: () => locale(), reloadMe: () => loadMe(true), look: (svc) => umLook(svc), addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Fechas especiales (Daniel, 2026-12-16): el encabezado festivo o personalizado de Servicios, «Fechas especiales» (las suyas y las festivas) y «Ver celebración»; mi-dates.js tampoco hace nada por su cuenta (sin él, Servicios queda como siempre).
const dt = typeof window.MiDates === 'function'
    ? window.MiDates({ S, T, esc, api, fail, toast, render, gotoTab: (tab, keep) => gotoTab(tab, keep), allies: () => al, look: (svc) => umLook(svc), locale: () => locale(), lang: () => lang, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;
// Inicio de Umbral (Daniel, 2026-12-15): el anillo de los ocho servicios, «Hoy», las acciones rápidas y cada servicio con su dato. mi-home.js no es obligatorio: sin él, el Inicio de siempre.
const home = typeof window.MiHome === 'function'
    ? window.MiHome({ S, T, esc, api, fail, errText, toast, render, store, locale: () => locale(), addTexts: (code, texts) => Object.assign(D[code], texts), fmtDate: (d) => fmtDate(d), fmtTime: (t) => fmtTime(t), svcLogo: (l) => svcLogo(l), defs: () => umDefs(), press: (act, data) => press(act, data), um, fin, inv, allies: () => al, dates: () => dt, cal: () => cl, chk: () => chk, lib: () => mlib })
    : null;
// Aprieta un botón «invisible» con esa acción: así la hoja del Inicio abre cada pantalla por el mismo camino de siempre, sin repetir su código
function press(act, data) {
    const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act;
    Object.entries(data || {}).forEach(([k, v]) => { b.dataset[k] = v; });
    root.appendChild(b); b.click(); b.remove();
}
// Crear mi avatar (Daniel, 2026-12-14): tercer botón de la foto; el avatar se guarda COMO la foto. mi-avatar.js tampoco hace nada por su cuenta; si el archivo no cargó, la foto sigue con sus dos botones de siempre.
const av = typeof window.MiAvatar === 'function'
    ? window.MiAvatar({ S, T, esc, api, fail, errText, toast, render, root, person, addTexts: (code, texts) => Object.assign(D[code], texts) })
    : null;

// ---------- apariencia (en vivo: sale de lo que la persona tiene en su cuenta) ----------
const HEAD_NAME = (() => { const m = document.querySelector('meta[name="apple-mobile-web-app-title"][data-personal]'); return m ? String(m.getAttribute('content') || '') : ''; })();
function applyLook() {
    const p = person();
    const dark = p ? (p.theme === 'dark' || (p.theme === 'auto' && darkQuery && darkQuery.matches)) : !!(darkQuery && darkQuery.matches);
    const el = document.documentElement;
    const accent = hexOf(p ? p.accent : 'teal');
    const pct = p && Number.isInteger(p.size) ? p.size : 100; // tamaño del texto en % (80 a 140; Normal = 100)
    el.dataset.theme = dark ? 'dark' : 'light';
    el.dataset.size = pct >= 120 ? 'large' : 'normal';
    el.style.setProperty('--mi-ts', String(pct / 100));
    el.lang = lang;
    el.style.setProperty('--mi-primary', accent);
    el.style.setProperty('--mi-ink', inkOn(accent));
    // los 6 colores de siempre se ven como antes; un color a gusto, como letra, se ajusta para leerse sobre la tarjeta
    if (Object.values(ACCENTS).includes(accent)) el.style.removeProperty('--mi-primary-text'); else el.style.setProperty('--mi-primary-text', readableOn(accent, dark ? '#1C2026' : '#FFFFFF'));
    if (op && p) op.remember(accent, S.me && S.me.icon ? S.me.icon.token : ''); // lo que la apertura pintará la próxima vez, aun antes de cargar la cuenta (solo color y código del ícono)
    const name = p ? p.appName : (HEAD_NAME || T('appDefault')); // sin sesión, en la página con el nombre propio (/mi/a/<token>) se queda ese nombre
    document.title = name;
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', accent);
    const at = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (at) at.setAttribute('content', name);
    if (ico) ico.applyHead(); // el ícono y el manifiesto de ESTA persona en la cabecera (el celular los lee al «Agregar a pantalla de inicio»)
}
if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyLook);

// ---------- piezas ----------
const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
    services: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4" width="7" height="7" rx="1.8"/><rect x="13.5" y="4" width="7" height="7" rx="1.8"/><rect x="3.5" y="14" width="7" height="7" rx="1.8"/><rect x="13.5" y="14" width="7" height="7" rx="1.8"/></svg>',
    me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.2-4 4.2-6 8-6s6.8 2 8 6"/></svg>',
};
ICONS.space = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="3"/><path d="M3 19c.8-3 3-4.5 6-4.5s5.2 1.5 6 4.5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M16.5 14.6c2.3.1 3.8 1.3 4.5 3.9"/></svg>';
ICONS.allies = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/></svg>';
ICONS.act = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>';
if (opp) ICONS.opp = opp.icon;
if (lrn) ICONS.learn = lrn.icon;
const firstWord = (text) => String(text || '').trim().split(/\s+/)[0] || '';
const initialOf = () => (Array.from(person() ? (person().nickname || person().name) : '?')[0] || '?').toUpperCase();
// «Según la hora» (Daniel, 2026-12-20): buenos días hasta las 11:59, buenas tardes hasta las 18:59 y buenas noches desde las 19:00 (de 0:00 a 4:59 también es de noche). Usa la hora del celular, igual que el saludo del login.
const timeGreetKey = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'TM' : h >= 5 && h < 19 ? 'TA' : 'TN'; };
const greetingText = () => { const p = person(); return T(`greet${p.greeting === 't' ? timeGreetKey() : p.greeting === 'f' ? 'F' : p.greeting === 'm' ? 'M' : 'N'}`, { name: p.nickname || firstWord(p.name) }); };
// Con «Según la hora» el saludo se pone al día solo (al volver a la app y cada minuto), sin volver a dibujar la pantalla: así no se tira nada de lo que alguien esté escribiendo.
const refreshGreeting = () => { const p = person(); if (!p || p.greeting !== 't') return; const text = greetingText(); document.querySelectorAll('[data-bind="greeting"]').forEach((n) => { if (n.textContent !== text) { n.textContent = text; n.style.setProperty('--gn', Array.from(text).length); } }); };
setInterval(refreshGreeting, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshGreeting(); });
const avatar = (big) => `<span class="mi-avatar${big ? ' big' : ''}" aria-hidden="true">${S.photo ? `<img src="${esc(S.photo)}" alt="">` : `<span>${esc(initialOf())}</span>`}</span>`;
// La campana de avisos (Daniel, 2026-12-13): sale en la barra de arriba de toda pantalla con sesión; el número de avisos sin leer viene en /me y se pone al día al volver a la app
ICONS.bell = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
const unreadCount = () => (S.me && S.me.notices ? Number(S.me.notices.unread) || 0 : 0);
const bellHtml = () => { const n = unreadCount(); return `<button type="button" class="mi-bell" data-act="bell" aria-label="${esc(n ? T('bellN', { n }) : T('bell'))}"${S.view === 'notices' ? ' aria-current="page"' : ''}>${ICONS.bell}${n ? `<span class="mi-bell-n" aria-hidden="true">${n > 9 ? '9+' : n}</span>` : ''}</button>`; };
// «Hay una versión nueva» (Daniel, 2026-12-13): la página lleva su versión en <meta name="mi-version">; al volver a la app, al volver el internet y cada 5 minutos se pregunta la del servidor (GET /version).
// Si cambió: al VOLVER a la app tras 30 s o más fuera se recarga sola, pero solo en un momento seguro (sin ventana abierta, sin servicio ni asistente a medias, sin escribir nada); si no es seguro, o si pasó mientras la usas, sale la franja «Actualizar». Nunca se recarga mientras escribes.
const MY_V = (document.querySelector('meta[name="mi-version"]') || {}).content || '';
let updateReady = false; let lastVersionCheck = 0; let hiddenAt = 0;
const updateBar = () => (updateReady ? `<div class="mi-update" role="status"><span>${esc(T('updBanner'))}</span><button type="button" class="mi-btn small" data-act="app-update">${esc(T('updNow'))}</button></div>` : '');
// La barra de arriba enseña el NOMBRE DE LA PANTALLA donde estás (Daniel, 2026-12-14): Inicio, Servicios, Actividad, Cuenta; y adentro, su nombre (Avisos, Finanzas, Apariencia…). Ya no lleva la foto ni el nombre de la app (el nombre propio de la app sale solo en el ícono y en el título de la pestaña del navegador).
function screenTitle() {
    if (!person() || !S.me) return T('appDefault'); // sin sesión: entrar o crear la cuenta
    if (S.me.mustChange) return T('pinChangeTitle');
    const v = S.view;
    if (v === 'wizard') return T('appDefault');
    if (v === 'amg-welcome' && amg) return amg.welcomeTitle();
    if (v === 'notices') return T('noticesTitle');
    if (v === 'inv') return T('i_title');
    if (v === 'notes') return T('n_title');
    if (v === 'calendar') return T('c_title');
    if (v === 'training') return T('tr_title');
    if (v === 'checador') return T('chk_title');
    if (v === 'tips') return T('tp_title');
    if (v === 'frases') return T('fr_title');
    if (v === 'mercadito') return T('mkt_title');
    if (v === 'library') return T('lb_title');
    if (v === 'analysis') return T('an_title');
    if (v === 'connect') return T('cn_title');
    if (v === 'space') return T('sp_title');
    if (v === 'fin') return T('f_title');
    if (ME_SCREENS[v]) return T(ME_SCREENS[v][0]);
    if (dt && dt.owns(v)) return dt.title(v);
    if (S.tab === 'opp') return ln && ln.active() ? T('svcLoanTitle') : adv && adv.active() ? T('a_tab') : T('svcInvTitle');
    if (S.tab === 'learn') return T('navLearn');
    return T({ home: 'navHome', services: 'navServices', allies: 'navAllies', news: 'navNews', act: 'navAct', me: 'navMe' }[S.tab] || 'navHome');
}
// Novedades (Daniel, 2026-12-17): en un día festivo la barra de Inicio toma los colores y el dibujo de la fecha, con su frase corta y un botón (destello) que abre «Novedades»; las demás pantallas solo toman el color
// Inicio de Umbral (Daniel, 2026-12-17: «quitar Inicio y subir lo de Hola, Dani»): en lugar del nombre de la pantalla, la barra lleva la foto, el saludo y la fecha (la pestaña de abajo ya dice dónde estás).
const umbralHome = () => !!(home && S.me && S.me.umbral && !S.view && S.tab === 'home');
// Cuenta (Daniel, 2026-12-17: «el nombre y número quizá sea bueno subirlo para liberar espacio»; «Si así», maqueta «Cuenta con el nombre en el encabezado»): en la pantalla principal de Cuenta, la barra lleva la foto, el nombre
// y el número (igual que Inicio lleva la foto y el saludo) en lugar del título «Cuenta» y del bloque grande de abajo. Las pantallas de adentro (Apariencia, Seguridad…) siguen con su título.
const accountTop = () => (S.me && !S.view && S.tab === 'me' && person()) || null;
// Cuenta (Daniel, 2026-12-19: «el botón de cuenta vamos a agregarlo a la parte de arriba, en el logo»): ya no es una pestaña de la barra de abajo; es la FOTO de la barra de arriba, en todas las pantallas principales
// (Inicio, Servicios, Aliados, Novedades, Actividad y la propia Cuenta). Dentro de un servicio no sale: ahí manda el círculo «Umbral» de abajo.
const MAIN_TABS = ['home', 'services', 'allies', 'news', 'act', 'me'];
const meTop = () => !!(S.me && !S.view && MAIN_TABS.includes(S.tab));
const meBtn = () => `<button type="button" class="mi-me-btn" data-act="tab" data-tab="me" aria-label="${esc(T('navMe'))}"${S.tab === 'me' ? ' aria-current="page"' : ''}>${avatar(false)}</button>`;
const topBar = (bell, sec) => {
    const tools = sec && fin && fin.topTools ? fin.topTools() : ''; // los iconos del apartado (Daniel, 2026-12-29)
    const x = dt && bell ? dt.topBits() : null;
    const hi = bell && umbralHome() ? home.hello({ greeting: greetingText() }) : null;
    const acc = bell && !hi ? accountTop() : null;
    const brand = hi
        ? `<div class="mi-brand mi-hello-brand${x ? ' dt-brand' : ''}">${meBtn()}<div class="mi-hello-txt mi-hello-gq">${hi.title}${x ? `<small class="dt-top-line">${x.line}</small>` : ''}</div></div>`
        : acc
            ? `<div class="mi-brand mi-hello-brand${x ? ' dt-brand' : ''}">${meBtn()}<div class="mi-hello-txt"><strong class="mi-acc-nm">${esc(acc.name)}</strong><small class="mi-hello-date">${esc(ph ? ph.show(acc.phone) : acc.phone)}</small>${x ? `<small class="dt-top-line">${x.line}</small>` : ''}</div></div>`
            : bell && meTop()
                ? `<div class="mi-brand mi-hello-brand${x ? ' dt-brand' : ''}">${meBtn()}<div class="mi-hello-txt"><strong>${esc(screenTitle())}</strong>${x ? `<small class="dt-top-line">${x.line}</small>` : ''}</div></div>`
                : `<div class="mi-brand${x ? ' dt-brand' : ''}"><strong>${esc(sec ? sec.title : screenTitle())}</strong>${x ? `<small class="dt-top-line">${x.line}</small>` : ''}</div>`;
    return `<header class="mi-top${dt && bell ? dt.topClass() : ''}"${dt && bell ? dt.topAttrs() : ''}>${x ? x.art : ''}${brand}${tools ? `<div class="mi-top-tools">${tools}</div>` : ''}${x ? x.btn : ''}${bell ? bellHtml() : ''}</header>${updateBar()}`;
};
// Mi perfil (Daniel, 2026-12-28, «aquí se pierde mucho espacio»): el «‹ Atrás» ya no ocupa un renglón; en todas sus pantallas es la flecha redonda de la barra de arriba. Se mueve el MISMO botón, con su misma acción.
function topBack() {
    if (S.tab !== 'me' || !/^me-/.test(S.view)) return;
    const btn = root.querySelector('.mi-main > .mi-backbar > button'); const brand = root.querySelector('.mi-top > .mi-brand');
    if (!btn || !brand) return;
    const bar = btn.parentElement;
    btn.className = 'mi-top-back'; btn.setAttribute('aria-label', T('back')); btn.title = T('back');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
    brand.before(btn);
    if (!bar.children.length) bar.remove();
}
function showUpdateBar() { // se pone sin volver a dibujar la pantalla, para no tirar lo que alguien esté escribiendo
    if (updateReady) return;
    updateReady = true;
    const head = document.querySelector('.mi-top');
    if (head && !document.querySelector('.mi-update')) head.insertAdjacentHTML('afterend', updateBar());
}
const isTyping = () => { const el = document.activeElement; return !!el && (el.isContentEditable || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|color)$/.test(el.type)) || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'); };
const safeToReload = () => !!(S.token && S.me && !S.me.mustChange && !S.modal && !S.crop && !S.view && !S.offline && !S.add.code && !S.add.pin && !S.add.busy && !isTyping());
async function checkVersion(mayReload) {
    if (!MY_V) return;
    const now = Date.now(); if (now - lastVersionCheck < 20000) return; // nunca más de una pregunta cada 20 s
    lastVersionCheck = now;
    let version = '';
    try { const res = await fetch(`${BASE}/version`, { cache: 'no-store' }); if (res.ok) version = String(((await res.json()) || {}).version || ''); } catch { return; } // sin internet: se pregunta otra vez más tarde
    if (!version || version === MY_V) return;
    if (mayReload && safeToReload()) { window.location.reload(); return; }
    showUpdateBar();
}
const langSwitch = (center) => `<div class="mi-seg" role="group"${center ? ' style="justify-self:center"' : ''}><button type="button" data-act="lang" data-lang="es" aria-pressed="${lang === 'es'}">Español</button><button type="button" data-act="lang" data-lang="en" aria-pressed="${lang === 'en'}">English</button></div>`;
const seg = (act, current, options) => `<div class="mi-seg" role="group">${options.map(([value, label]) => `<button type="button" data-act="${act}" data-value="${value}" aria-pressed="${current === value}">${esc(label)}</button>`).join('')}</div>`;
// los servicios en el orden que la persona eligió (los que no están en su orden van al final)
function orderedLinks() {
  const links = (S.me && S.me.links) || []; const order = person().order || [];
  const rank = (l) => { const i = order.indexOf(l.id); return i < 0 ? 1e6 + l.id : i; };
  return links.slice().sort((a, b) => rank(a) - rank(b));
}
const visibleLinks = () => orderedLinks().filter((l) => !person().hidden.includes(l.id));
const svcLogo = (l) => `<span class="mi-svc-logo" style="--svc:${esc(l.primary || '#5d6673')};--svc-ink:${esc(l.ink || '#fff')}" aria-hidden="true">${l.logoUrl ? `<img src="${esc(l.logoUrl)}" alt="">` : esc((Array.from(l.name || '?')[0] || '?').toUpperCase())}</span>`;
function svcTile(l, manage) {
    const hidden = person().hidden.includes(l.id);
    const open = l.available ? `<button type="button" class="mi-btn small" data-act="open" data-id="${l.id}">${esc(T('open'))}</button>` : `<span class="mi-muted">${esc(T('unavailable'))}</span>`;
    const extra = manage ? `<button type="button" class="mi-btn small ghost" data-act="hide-toggle" data-id="${l.id}">${esc(T(hidden ? 'show' : 'hide'))}</button><button type="button" class="mi-btn small danger" data-act="remove-ask" data-id="${l.id}">${esc(T('remove'))}</button>` : '';
    return `<article class="mi-svc${hidden ? ' off' : ''}${manage ? ' manage' : ''}">${svcLogo(l)}<div class="mi-svc-body"><strong>${esc(l.name)}</strong><small>${esc((l.giroLabel && l.giroLabel[lang]) || '')}${hidden ? ` · ${esc(T('hiddenTag'))}` : ''}</small></div><div class="mi-svc-actions">${open}${extra}</div></article>`;
}
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard() {
    if (isStandalone()) return '';
    if (S.installEvent) return `<section class="mi-card"><p style="margin:0"><strong>${esc(T('installTitle'))}.</strong> ${esc(T('installAndroid'))}</p><button type="button" class="mi-btn small" data-act="install">${esc(T('installBtn'))}</button></section>`;
    if (isIos()) return `<section class="mi-card"><h3>${esc(T('installTitle'))}</h3><p class="mi-muted" style="margin:0">${esc(T('installIos'))}</p></section>`;
    return '';
}

// ---------- pantallas ----------
// Lo que la persona ya escribió en «Crear cuenta» / «Entrar» (nombre, país, número, PIN): vive en memoria de la página, no en el aparato, y así un repintado
// (cambiar de idioma, pasar de «Crear cuenta» a «Entrar», una recarga de datos) ya no lo borra. Se vacía al entrar o al salir.
function authDraft() { if (!S.authDraft) S.authDraft = { name: '', national: '', pin: '', country: '' }; return S.authDraft; }
if (ph) ph.register('auth', authDraft);
function authView() {
    const reg = S.authMode === 'register'; const d = authDraft();
    const phoneField = ph
        ? ph.field({ scope: 'auth', id: 'mi-phone', name: 'phone', label: T('fPhone') })
        : `<div class="mi-field"><label for="mi-phone">${esc(T('fPhone'))}</label><input id="mi-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(d.national)}" required><span class="mi-muted">${esc(T('fPhoneHint'))}</span></div>`;
    return `<main class="mi-main"><div class="mi-hero"><img src="/mi/icon-192.png" alt=""><h1>${esc(T('appDefault'))}</h1><p class="mi-muted" style="margin:0">${esc(T('authSub'))}</p></div>
        ${amg ? amg.banner() : ''}
        ${S.notice ? `<p class="mi-note" role="status">${esc(S.notice)}</p>` : ''}
        ${isIos() && !isStandalone() ? `<section class="mi-card"><h3>${esc(T('installTitle'))}</h3><p class="mi-muted" style="margin:0">${esc(T('installIos'))} ${esc(T('installIosAfter'))}</p></section>` : ''}
        <div class="mi-seg" role="group" style="justify-self:center"><button type="button" data-act="auth-mode" data-mode="register" aria-pressed="${reg}">${esc(T('tabRegister'))}</button><button type="button" data-act="auth-mode" data-mode="login" aria-pressed="${!reg}">${esc(T('tabLogin'))}</button></div>
        <form class="mi-card mi-auth" id="mi-auth-form" novalidate>
            ${reg ? `<div class="mi-field"><label for="mi-name">${esc(T('fName'))}</label><input id="mi-name" name="name" type="text" autocomplete="name" maxlength="60" value="${esc(d.name)}" required><span class="mi-muted">${esc(T('fNameHint'))}</span></div>` : ''}
            ${phoneField}
            <div class="mi-field"><label for="mi-pin">${esc(T('fPin'))}</label><input id="mi-pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="${reg ? 'new-password' : 'current-password'}" maxlength="6" value="${esc(d.pin)}" required>${reg ? `<span class="mi-muted">${esc(T('fPinHint'))}</span>` : ''}</div>
            <p class="mi-err" id="mi-auth-err" role="alert" hidden></p>
            <button type="submit" class="mi-btn block" id="mi-auth-go">${esc(T(reg ? 'btnRegister' : 'btnLogin'))}</button>
            ${reg ? '' : `<p class="mi-muted" style="margin:0">${esc(T('forgotPin'))}</p>`}
        </form>${reg || !vf ? '' : vf.forgotLink()}${demo ? demo.entry() : ''}${langSwitch(true)}</main>`;
}
// Entró con un PIN temporal que le dio soporte: no puede usar nada hasta elegir su PIN nuevo (el servidor también lo exige: 403 MUST_CHANGE_PIN en todo lo demás)
function pinChangeView() {
    return `<main class="mi-main"><h1>${esc(T('pinChangeTitle'))}</h1><p class="mi-muted" style="margin:0">${esc(T('pinChangeSub'))}</p>
        <form class="mi-card mi-auth" id="mi-pin-form" novalidate>
            <div class="mi-field"><label for="mi-newpin">${esc(T('pinNew'))}</label><input id="mi-newpin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6" required><span class="mi-muted">${esc(T('fPinHint'))}</span></div>
            <div class="mi-field"><label for="mi-newpin2">${esc(T('pinRepeat'))}</label><input id="mi-newpin2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6" required></div>
            <p class="mi-err" id="mi-pin-err" role="alert" hidden></p>
            <button type="submit" class="mi-btn block" id="mi-pin-go">${esc(T('pinSave'))}</button>
        </form>
        <button type="button" class="mi-btn ghost block" data-act="logout">${esc(T('logout'))}</button>${langSwitch(true)}</main>`;
}
function nextCard() {
    const items = S.next;
    const body = items === null ? `<p class="mi-muted" style="margin:0">${esc(T('loading'))}</p>`
        : items.length ? `<div class="mi-list">${items.map((a) => `<button type="button" class="mi-appt" data-act="open" data-id="${a.linkId}"><b>${esc(fmtDate(a.date))} · ${esc(fmtTime(a.time))}</b><span>${esc(a.serviceName)} · ${esc(a.businessName)}${a.siteName ? ` · ${esc(a.siteName)}` : ''}</span><span class="mi-status ${esc(a.status)}">${esc(T(`st_${a.status}`))}</span></button>`).join('')}</div>`
            : `<p class="mi-muted" style="margin:0">${esc(T('noNext'))}</p>`;
    return `<section class="mi-card"><h2>${esc(T('nextTitle'))}</h2>${body}</section>`;
}
// Estructura general (Daniel, 2026-12-13): sin ningún servicio todavía, Inicio enseña una guía corta de 3 pasos en lugar de una pantalla vacía
function guideCard() {
    return `<section class="mi-card mi-guide"><div class="mi-card-title"><h2>${esc(T('guideTitle'))}</h2><span class="mi-muted">${esc(T('guideCount', { n: 1 }))}</span></div>
        <ol class="mi-guide-list"><li><span class="mi-dot on" aria-hidden="true">✓</span><span>${esc(T('guideS1'))}<span class="mi-sr"> · ${esc(T('guideDone'))}</span></span></li>
            <li><span class="mi-dot" aria-hidden="true"></span><span><b>${esc(T('guideS2'))}</b><small>${esc(T('guideS2b'))}</small></span></li>
            <li><span class="mi-dot" aria-hidden="true"></span><span><b>${esc(T('guideS3'))}</b><small>${esc(T('guideS3b'))}</small></span></li></ol>
        <button type="button" class="mi-btn block" data-act="tab" data-tab="allies" data-open-add="1">${esc(T('addFirst'))}</button>
        <button type="button" class="mi-btn ghost block" data-act="personalize">${esc(T('customize'))}</button></section>`;
}
function homeView() {
    if (home && S.me.umbral) return home.view({ defs: umDefs(), links: visibleLinks(), allLinks: S.me.links, avatar: avatar(true), greeting: greetingText(), learn: lrn && lrn.visible() ? lrn.homeCard() : '', tips: tp ? tp.homeCard() : '', phrase: dt ? dt.homeCard() : '', tipItem: tp && tp.homeItem ? tp.homeItem() : null, phraseItem: dt && dt.homeItem ? dt.homeItem() : null }); // el Inicio nuevo (mi-home.js); tips = «Consejo del día» (o su anzuelo), en la zona «Del día» al final
    const p = person(); const all = S.me.links; const links = visibleLinks();
    const finTile = (fin && fin.visible() ? fin.tile() : '') + (inv && inv.visible() ? inv.tile() : ''); // Finanzas y Facturas personales solo sale si el servidor lo permite (el interruptor global de SGN abierto; ya no depende de un negocio)
    const emptyAll = !all.length && !finTile; // nada que enseñar todavía: la guía de 3 pasos
    const services = !links.length && !finTile ? `<p class="mi-empty">${esc(T('allHidden'))}</p>` : `<div class="mi-list">${finTile}${links.map((l) => svcTile(l, false)).join('')}</div>`;
    return `<main class="mi-main"><section class="mi-hello">${avatar(true)}<h1 data-bind="greeting">${esc(greetingText())}</h1></section>
        ${emptyAll ? guideCard() : ''}${p.showNext ? nextCard() : ''}${lrn && lrn.visible() ? lrn.homeCard() : ''}
        ${emptyAll ? `<p class="mi-note">${esc(T('guideNote'))}</p>` : `<section class="mi-card"><div class="mi-card-title"><h2>${esc(T('myServices'))}</h2>${all.length ? `<button type="button" class="mi-btn small ghost" data-act="tab" data-tab="services">${esc(T('manage'))}</button>` : ''}</div>${services}</section>`}</main>`;
}
// «Servicios de Mi cartera» (los que ofrece esta app, no un negocio): Finanzas, Facturas, Espacios, Aprender y Oportunidades. Cada uno sale SOLO si el servidor lo deja ver (interruptor global abierto y lo que ya exigía cada uno).
// Ninguno agrega pestañas a la barra de abajo: se abren desde aquí.
const cartTile = (id, color, icon, title, sub, badge, attrs) => `<article class="mi-svc mi-cart-tile" data-svc-tile="${id}"><span class="mi-svc-logo" style="--svc:${color};--svc-ink:#ffffff" aria-hidden="true">${icon}</span><div class="mi-svc-body"><strong>${esc(title)}${badge ? ` <span class="mi-badge">${esc(badge)}</span>` : ''}</strong><small>${esc(sub)}</small></div><div class="mi-svc-actions"><button type="button" class="mi-btn small" ${attrs}>${esc(T('open'))}</button></div></article>`;
// Aprender vive en la parte 2 de «Servicios» (sus videos los suben los negocios); el resto de los servicios de la app, en la parte 3
function learnTile() {
    if (!(lrn && lrn.visible())) return '';
    const n = lrn.newCount();
    return cartTile('learn', '#2A62C9', ICONS.learn, T('navLearn'), T('svcLearnSub'), n ? T(n === 1 ? 'svcNew1' : 'svcNew', { n }) : '', 'data-act="svc-open" data-svc="learn"');
}
// Servicios de Umbral: las SIETE fichas que pidió Daniel (2026-12-15, Detalle 5), siempre a la vista y en este orden: Finanzas personales, Facturas, Conecta, GPS, Inversiones, Préstamos y Plan Equipo (= Espacios compartidos).
// Cada ficha dice cómo va la persona con ese servicio y lleva un botón principal («Abrir» o «Probar mes de prueba») y «Contratar» discreto, y la sección va agrupada por estado: lo pinta mi-umbral.js con lo que el servidor cuenta en /me (me.umbral); la prueba abre el servicio
// DE VERDAD para esa persona, sin depender del interruptor global del SaaS. Conecta y GPS todavía no tienen nada que abrir: sin botones, dicen «Próximamente» (su «i» explica el servicio).
const cartLogo = (color, icon) => `<span class="mi-svc-logo" style="--svc:${color};--svc-ink:#ffffff" aria-hidden="true">${icon}</span>`;
const CONNECT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
const GPS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>';
// Mercadito (2026-12-22, pieza 1): una bolsa de compras; el color #B4532A (terracota) es una PROPUESTA mía, distinta a la de los demás servicios
const MKT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/></svg>';
const LOAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3"/><path d="M20 15H7l3 3"/></svg>';
const TEAM_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 5h11l-2 4 2 4H5"/></svg>';
// El logo y el nombre de cada servicio de UMBRAL (los usan las fichas y la hoja de cobro)
function umLook(svc) {
    switch (svc) {
        case 'finance': return { logo: fin ? fin.logo : cartLogo('#23744A', ''), title: T('f_title') };
        case 'invoices': return { logo: inv ? inv.logo : cartLogo('#6B4FA0', ''), title: T('i_title') };
        case 'connect': return { logo: cartLogo('#0F8A7A', CONNECT_ICON), title: 'Conecta' };
        case 'gps': return { logo: cartLogo('#C0392B', GPS_ICON), title: 'GPS' };
        case 'mercadito': return { logo: cartLogo('#B4532A', MKT_ICON), title: T('mkt_title') };
        case 'invest': return { logo: cartLogo('#A85F00', ICONS.opp), title: T('svcInvTitle') };
        case 'loans': return { logo: cartLogo('#9C3D6B', LOAN_ICON), title: T('svcLoanTitle') };
        case 'notes': return { logo: nt ? nt.logo : cartLogo('#B7791F', ''), title: T('n_title') };
        case 'calendar': return { logo: cl ? cl.logo : cartLogo('#2A62C9', ''), title: T('c_title') };
        case 'training': return { logo: trn ? trn.logo : cartLogo('#0E7490', ''), title: T('tr_title') };
        case 'tips': return { logo: tp ? tp.logo : cartLogo('#6B8E23', ''), title: T('tp_title') };
        case 'frases': return { logo: fr ? fr.logo : cartLogo('#4A5D7A', ''), title: T('fr_title') };
        case 'checador': return { logo: chk ? chk.logo : cartLogo('#1F6F78', ''), title: T('chk_title') };
        case 'library': return { logo: mlib ? mlib.logo : cartLogo('#8A5A2B', ''), title: T('lb_title') };
        case 'analysis': return { logo: mlib ? mlib.analysisLogo : cartLogo('#31479E', ''), title: T('an_title') };
        case 'storage': return { logo: mlib ? mlib.spaceLogo : cartLogo('#8A5A2B', ''), title: T('lb_space_title') };
        default: return { logo: cartLogo('#4F46E5', TEAM_ICON), title: T('svcTeamTitle') }; // spaces = Plan Equipo
    }
}
function umDefs() {
    const openBtn = (attrs) => `<button type="button" class="mi-btn um-btn" ${attrs}>${esc(T('open'))}</button>`;
    const alerts = Math.max(0, Number(S.me && S.me.invoices && S.me.invoices.alerts) || 0); // Facturas: solo el NÚMERO de avisos sin ver (nunca montos ni comercios)
    const invBadge = alerts ? ` <span class="inv-badge" role="img" aria-label="${esc(T(alerts === 1 ? 'i_tile_alerts_one' : 'i_tile_alerts', { n: alerts }))}">${alerts > 99 ? '99+' : alerts}</span>` : '';
    const unreadC = cn ? cn.unread() : 0; // Conecta: solo el NÚMERO de mensajes sin leer (nunca el texto)
    const connBadge = unreadC ? ` <span class="inv-badge" role="img" aria-label="${esc(T(unreadC === 1 ? 'cn_unread1' : 'cn_unread', { n: unreadC }))}">${unreadC > 99 ? '99+' : unreadC}</span>` : '';
    const needsConsent = !!(S.me && S.me.spaces && S.me.spaces.needsConsent); // Plan Equipo pide el aviso de privacidad de Finanzas ya aceptado
    const mk = (attrs) => ({ openAttrs: attrs, open: openBtn(attrs) });
    const defs = [
        { id: 'finance', tile: 'fin', sub: T('f_tile_sub'), ...mk('data-act="fin-open"') },
        { id: 'invoices', tile: 'inv', sub: T('i_tile_sub'), badge: invBadge, ...mk('data-act="inv-open"') },
        { id: 'connect', sub: T('svcConnectSub'), badge: connBadge, ...mk('data-act="conn-open"') }, // Conecta (2026-12-19, pieza 1): «Próximamente» mientras el servidor no lo abra; ya abierto, su prueba y su contrato como los demás
        { id: 'gps', sub: T('svcGpsSub') },
        { id: 'mercadito', sub: T('svcMktSub'), ...(mkt ? mk('data-act="mkt-open"') : {}) }, // Mercadito (pieza 2, 2026-12-23): con el interruptor global cerrado el servidor lo marca `not_ready` («Próximamente», sin abrir); abierto y con su prueba o contrato, «Abrir» como los demás
        { id: 'invest', tile: 'opp', sub: T('svcOppSub'), ...mk('data-act="svc-open" data-svc="opp"') }, // Inversiones (su propia pantalla)
        { id: 'loans', tile: 'loan', sub: T('svcLoanSub'), ...mk('data-act="svc-open" data-svc="loan"') }, // Préstamos con un prestamista aliado
        { id: 'spaces', tile: 'team', sub: T('svcTeamSub'), ...mk(needsConsent ? 'data-act="svc-consent"' : 'data-act="sp-open"') }, // Plan Equipo = Espacios compartidos
        { id: 'notes', tile: 'notes', sub: T('n_tile_sub'), ...mk('data-act="nt-open"') }, // Notas (Daniel, 2026-12-18: «debe ser también un servicio como Finanzas»): su prueba y su contrato, como los demás
        { id: 'calendar', tile: 'calendar', sub: T('c_tile_sub'), ...mk('data-act="cal-open"') }, // Calendario (2026-12-18, pieza 3a): lo que juntan los demás servicios más los eventos propios; su prueba y su contrato, como los demás
        { id: 'frases', tile: 'frases', sub: T('fr_tile_sub'), ...mk('data-act="fr-open"') }, // Frases (2026-12-22): su prueba y su contrato como los demás; «Abrir» solo sale con acceso (lo decide el servidor)
        { id: 'tips', tile: 'tips', sub: T('tp_tile_sub'), ...mk('data-act="tp-open"') }, // Consejos (2026-12-21): su prueba y su contrato como los demás; «Abrir» solo sale con acceso (lo decide el servidor)
        { id: 'training', tile: 'training', sub: T('tr_tile_sub'), ...mk('data-act="tr-open"') }, // Capacitación (2026-12-21): su prueba y su contrato, como los demás; armar planes pide el servicio, recibirlos no
    ];
    // Checador (Daniel, 2026-12-22: «un checador personal y un checador de un empleador»; «No veo el servicio de checador!!»): la ficha SIEMPRE sale, como Conecta y GPS. Con los dos interruptores globales cerrados el servidor la marca `not_ready` y la ficha dice «Próximamente» (sin abrir nada, sin prueba ni contrato); con alguno abierto es un servicio como los demás. «Abrir» abre el selector Personal · De mi negocio (mi-chk.js)
    if (chk) defs.push({ id: 'checador', tile: 'checador', sub: T('chk_tile_sub'), ...mk('data-act="chk-open"') });
    // Mi biblioteca y Análisis (2026-12-24): igual que las demás, con los interruptores de SGN cerrados salen «Próximamente». «Espacio propio» no lleva ficha: se contrata desde «Míos».
    if (mlib) defs.push({ id: 'library', tile: 'library', sub: T('lb_tile_sub'), ...mk('data-act="lib-open"') }, { id: 'analysis', tile: 'analysis', sub: T('an_tile_sub'), ...mk('data-act="lib-an-open"') });
    return defs.map((d) => ({ ...d, ...umLook(d.id) }));
}
function cartTiles() {
    return (mlib ? mlib.receiveCard() : '') + (chk ? chk.receiveCard() : '') + (trn ? trn.receiveCard() : '') + (um ? um.list(umDefs(), umExtra()) : ''); // Capacitación: si le dieron un plan sin tener el servicio, aquí está su entrada · el buscador y todos los servicios a la vista en sus cuatro grupos
}

// ---------- Avisos (la campana) ----------
// Una sola bandeja: avisos de Espacios, cambios de TUS citas (confirmada / cancelada por el negocio) y videos nuevos de Aprender. Nunca lleva montos. El servidor trae todo ya filtrado para ESTA persona.
const fmtWhen = (iso) => { const t = Date.parse(iso); if (Number.isNaN(t)) return ''; const d = new Date(t); return `${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}`; };
const pendingText = (n) => {
    const one = (key, p) => T(Number(n.n) === 1 ? `${key}1` : key, { n: n.n, ...p });
    const svc = lang === 'en' ? n.nameEn : n.nameEs;
    if (n.kind === 'pay-late') return one('n_pd_pay_late');
    if (n.kind === 'buy-docs') return one('n_pd_buydocs');
    if (n.kind === 'pay-soon') return one('n_pd_pay_soon');
    if (n.kind === 'card-late') return one('n_pd_card_late');
    if (n.kind === 'card-soon') return one('n_pd_card_soon');
    if (n.kind === 'setup-start') return T('n_pd_start');
    if (n.kind === 'trn') return one('n_pd_trn', { plan: n.plan, date: fmtDate(n.due) });
    if (n.kind === 'trial-end') return one('n_pd_trial', { svc });
    if (n.kind === 'setup-budget') return T('n_pd_budget');
    if (n.kind === 'setup-invest') return T('n_pd_investor');
    if (n.kind === 'contract-end') return T('n_pd_contract', { svc, date: fmtDate(n.date) });
    if (n.kind === 'tickets') return [one('n_pd_tickets'), n.soon ? T(Number(n.soon) === 1 ? 'n_pd_tk_soon1' : 'n_pd_tk_soon', { s: n.soon }) : ''].filter(Boolean).join(' ');
    if (n.kind === 'rfc') return T('n_pd_rfc');
    if (n.kind === 'gift') return one('n_pd_gift');
    return ''; // un tipo que esta versión no conoce no se enseña
};
// El botón para ir a arreglarlo: usa la misma acción de siempre de cada pantalla (`data-from="bell"` cierra primero la campana)
const noticeGo = (n) => {
    const go = (act, label, data = '') => `<button type="button" class="mi-btn small mi-notice-go" data-act="${act}" data-from="bell"${data}>${esc(T(label))}</button>`;
    if (n.source === 'pending') {
        if (n.kind === 'pay-late' || n.kind === 'pay-soon') return go('fin-open', 'n_go_fin');
        if (n.kind === 'buy-docs') return go('buy-open', 'n_go_fin');
        if (n.kind === 'trn') return go('tr-open', 'n_go_trn');
        if (n.kind === 'trial-end') return go('um-sub', 'n_go_trial', ` data-svc="${esc(n.service)}"`);
        if (n.kind === 'setup-budget') return go('fin-setup', 'n_go_setup');
        if (n.kind === 'setup-start') return go('fin-start', 'n_go_setup');
        if (n.kind === 'card-late' || n.kind === 'card-soon') return go('fin-cards-go', 'n_go_fin');
        if (n.kind === 'setup-invest') return go('pf-open', 'n_go_setup', ' data-part="invest"');
        if (n.kind === 'gift') return go('amg-open', 'n_go_gift');
        return ''; // un contrato vigente todavía no se puede volver a pedir: se avisa sin botón
    }
    if (n.source === 'shop') return go('buy-s-open', 'n_go_order', ` data-id="${esc(n.orderId)}"`);
    if (n.source === 'invoice') return n.kind === 'rfc' ? go('pf-open', 'n_go_rfc', ' data-part="rfc"') : go('inv-open', 'n_go_inv');
    if (n.source === 'checador' && (n.kind === 'bizin' || n.kind === 'bizout')) return go('chk-open-job', 'n_go_chk', ` data-id="${esc(n.linkId)}"`);
    if (n.source === 'checador' && n.kind === 'faceno') return go('chk-t-group', 'n_go_face', ` data-id="${esc(n.groupId)}" data-kind="owner"`);
    if (n.source === 'checador' && n.kind === 'faceme') return go('chk-t-group', 'n_go_face', ` data-id="${esc(n.groupId)}" data-kind="member" data-tab="time"`);
    if (n.source === 'checador' && n.kind !== 'bizshift') return go('chk-pf-open', 'n_go_jor', ' data-part="jor"');
    return '';
};
const noticeText = (n) => {
    if (n.source === 'pending' || n.source === 'invoice') return pendingText(n); // lo pendiente de sus servicios: nunca montos ni nombres de deudas o comercios
    if (n.source === 'training') return trn ? trn.noticeText(n) : ''; // Capacitación: solo el nombre del plan y de quien lo manda
    if (n.source === 'space') return D[lang][`sp_n_${n.kind}`] || D.es[`sp_n_${n.kind}`] ? T(`sp_n_${n.kind}`) : ''; // un tipo de aviso que esta versión no conoce no se enseña
    if (n.source === 'appt') return T(n.kind === 'cancelled' ? 'nApptCancelled' : 'nApptConfirmed', { date: fmtDate(n.date), time: fmtTime(n.time) });
    if (n.source === 'learn') return T('nVideo', { title: n.title });
    if (n.source === 'offer') return T('nOffer', { business: n.businessName, title: n.title }); // una oferta nueva de uno de sus aliados: nunca lleva el precio
    if (n.source === 'support') return D[lang][`sup_n_${n.kind}`] || D.es[`sup_n_${n.kind}`] ? T(`sup_n_${n.kind}`) : ''; // lo que contestó soporte: nunca el texto de la respuesta
    if (n.source === 'umbral') return pay ? pay.noticeText(n) : ''; // lo que el equipo de SGN decidió de su pago al contratar (sin cifras)
    if (n.source === 'dates') return dt ? dt.noticeText(n) : ''; // «Recordarme» de una fecha especial o una celebración que empieza (solo el nombre de la fecha)
    if (n.source === 'calendar') return D[lang][`n_cal_${n.remind}`] || D.es[`n_cal_${n.remind}`] ? T(n.remind === 0 && !n.time ? 'n_cal_today' : `n_cal_${n.remind}`, { title: n.title }) : ''; // el aviso «Avisarme antes» de un evento propio: solo el título que ella escribió
    if (n.source === 'notes') return nt && nt.noticeText ? nt.noticeText(n) : ''; // lo que pasó en una nota compartida (quién y qué; nunca el texto de la nota)
    if (n.source === 'connect') return cn ? cn.noticeText(n) : ''; // Conecta: solo el nombre del negocio y si fue un mensaje o un comunicado (el texto no sale en la campana)
    if (n.source === 'phrase') return (lang === 'en' ? n.textEn || n.textEs : n.textEs || n.textEn) || ''; // la frase del día (la misma para todos)
    if (n.source === 'shop') return D[lang][`n_shop_${n.kind}`] || D.es[`n_shop_${n.kind}`] ? T(`n_shop_${n.kind}`, { b: n.businessName }) : ''; // un pedido a un aliado: solo su nombre, nunca el monto
    if (n.source === 'soon') return soon ? soon.noticeText(n) : ''; // «Avísame cuando esté»: el servicio que pidió ya abrió (solo su nombre)
    if (n.source === 'checador') return chk && chk.noticeText ? chk.noticeText(n) : ''; // «sigue sin jornada»
    return '';
};
const NOTICE_LOOK = { pending: ['#B45309', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4M12 17v.01"/></svg>'], invoice: ['#7A3FA0', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>'], checador: ['#1F6F78', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'], space: ['#1F6F78', () => ICONS.space], learn: ['#2A62C9', () => ICONS.learn || ''], offer: ['#1B7A4B', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>'], appt: ['#6F46C2', null], support: ['#0E7490', null], umbral: ['#0B4CC8', null], calendar: ['#2A62C9', () => (cl && cl.icon ? cl.icon : '')], training: ['#0E7490', () => (trn && trn.icon ? trn.icon : '')], dates: ['#8A1C4A', () => (dt ? dt.icon() : '')], phrase: ['#8A1C4A', () => (dt ? dt.tabIcon() : '')], notes: ['#B7791F', () => (nt && nt.icon ? nt.icon : '')], connect: ['#0F8A7A', () => (cn && cn.icon ? cn.icon : '')], shop: ['#1B7A4B', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>'], soon: ['#5B6472', () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'] };
function noticeGroups(list) {
    const groups = []; const index = new Map();
    for (const n of list) {
        if (!noticeText(n)) continue;
        const key = n.source === 'appt' ? `appt:${n.linkId}` : n.source;
        if (!index.has(key)) { const g = { key, source: n.source, label: n.source === 'space' ? T('sp_title') : n.source === 'learn' ? T('navLearn') : n.source === 'offer' ? T('nOfferGroup') : n.source === 'support' ? T('sup_bell') : n.source === 'umbral' ? T('py_bell') : n.source === 'dates' ? T('dt_bell') : n.source === 'calendar' ? T('c_bell') : n.source === 'training' ? T('n_tr_bell') : n.source === 'phrase' ? T('nPhraseGroup') : n.source === 'soon' ? T('soon_bell') : n.source === 'checador' ? T('chk_title') : n.source === 'notes' ? T('n_sh_bell') : n.source === 'connect' ? T('cn_n_group') : n.source === 'shop' ? T('n_shop_group') : n.source === 'pending' ? T('ac_n_pending') : n.source === 'invoice' ? T('ac_n_invoice') : n.businessName, items: [] }; index.set(key, g); groups.push(g); }
        index.get(key).items.push(n);
    }
    return groups; // la lista ya viene de lo más nuevo a lo más viejo: los grupos quedan ordenados por su aviso más nuevo
}
function noticesView() {
    const N = S.notices || { list: null, error: '' };
    const back = `<div class="mi-backbar" style="padding:0 0 .4rem"><button type="button" class="mi-btn ghost small" data-act="notices-back">‹ ${esc(T('noticesBack'))}</button></div>`;
    const groups = N.list ? noticeGroups(N.list) : [];
    const unread = unreadCount();
    let body;
    if (N.list === null && !N.error) body = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    else if (N.list === null) body = `<p class="mi-empty">${esc(N.error)}</p><button type="button" class="mi-btn block" data-act="notices-retry">${esc(T('retry'))}</button>`;
    else if (!groups.length) body = `<section class="mi-card mi-notice-empty"><h2>${esc(T('noticesEmpty'))}</h2><p class="mi-muted" style="margin:0">${esc(T('noticesEmptySub'))}</p></section>`;
    else {
        body = groups.map((g) => {
            const look = NOTICE_LOOK[g.source] || NOTICE_LOOK.appt;
            const icon = look[1] ? look[1]() : `<span aria-hidden="true">${esc(Array.from(g.label || '?')[0] || '?').toUpperCase()}</span>`;
            return `<section class="mi-card mi-ngroup"><div class="mi-ngroup-head"><span class="mi-ngroup-ico" style="--svc:${look[0]}" aria-hidden="true">${icon}</span><h2>${esc(g.label)}</h2></div>
                <ul class="mi-notice-list">${g.items.map((n) => `<li class="mi-notice${n.read ? '' : ' unread'}"><span class="mi-notice-dot" aria-hidden="true"></span><div><p>${esc(noticeText(n))}${n.read ? '' : `<span class="mi-sr"> · ${esc(T('noticeNewTag'))}</span>`}</p><small>${esc([n.source === 'appt' ? n.serviceName : n.source === 'learn' || n.source === 'offer' ? n.businessName : '', n.source === 'dates' && dt && n.kind !== 'started' ? dt.when(n) : fmtWhen(n.at)].filter(Boolean).join(' · '))}</small>${noticeGo(n)}</div></li>`).join('')}</ul></section>`;
        }).join('') + `<p class="mi-note">${esc(T('noticesNote'))}</p>`;
    }
    return `<main class="mi-main">${back}${unread ? `<div class="mi-card-title" style="justify-content:flex-end"><button type="button" class="mi-btn small" data-act="notices-read">${esc(T('noticesAll'))}</button></div>` : ''}${body}</main>`; // el nombre «Avisos» ya sale en la barra de arriba
}
async function loadNotices() {
    try {
        const out = await api('GET', '/notices');
        S.notices = { list: Array.isArray(out.notices) ? out.notices : [], error: '' };
        if (S.me) S.me.notices = { unread: Number(out.unread) || 0 };
    } catch (e) {
        if (fail(e, true)) return;
        S.notices = { list: S.notices && S.notices.list ? S.notices.list : null, error: errText(e) };
    }
    if (S.view === 'notices') render();
}
async function readAllNotices() {
    const list = (S.notices && S.notices.list) || [];
    const upTo = list.reduce((max, n) => (n.at > max ? n.at : max), '');
    try {
        const out = await api('POST', '/notices/read', upTo ? { upTo } : {});
        S.notices = { list: Array.isArray(out.notices) ? out.notices : [], error: '' };
        if (S.me) S.me.notices = { unread: Number(out.unread) || 0 };
    } catch (e) { if (!fail(e, true)) toast(errText(e)); return; }
    render();
}
// Al volver a la app el número de la campana se pone al día sin volver a dibujar la pantalla (así no se pierde lo que se esté escribiendo)
async function refreshBell() {
    try {
        const out = await api('GET', '/notices');
        if (!S.me) return;
        S.me.notices = { unread: Number(out.unread) || 0 };
        // La campana de verdad, NO el destello de Novedades de la barra festiva (también lleva la clase mi-bell): antes, al refrescar los avisos (al volver a la app, al apagar un tipo de aviso…) se cambiaba el destello
        // por una segunda campana y la barra festiva se quedaba sin su botón (Daniel, 2026-12-17: «se quitó lo de novedades en el encabezado»).
        const bell = root.querySelector('.mi-bell[data-act="bell"]');
        if (bell) bell.outerHTML = bellHtml();
        if (S.view === 'notices') { S.notices = { list: Array.isArray(out.notices) ? out.notices : [], error: '' }; if (!S.modal) render(); }
    } catch { /* sin conexión: el número se queda como estaba */ }
}
// «Servicios» en TRES partes (Daniel, 2026-12-14, maqueta «Servicios en tres partes»); cada parte responde una pregunta distinta de la persona:
//   1 «Mi negocio»: solo si la persona es DUEÑA de un negocio de SGN (S.me.owned) → «Ver como cliente» (la app de cliente de su negocio, solo para mirar).
//   2 (ya no está aquí, Daniel 2026-12-16) «Negocios a los que tengo acceso» se mudó a la pestaña Aliados (mi-allies.js: «Mis aliados», Aprender, «＋ Agregar un aliado» y «Descubre más aliados»).
//   3 «Servicios de Umbral»: los de la app misma, sin depender de ningún negocio: siete fichas siempre a la vista (Finanzas personales, Facturas, Conecta, GPS, Inversiones, Préstamos, Plan Equipo) + Espacios si está prendido;
//     las prendidas desde el SaaS abren, las apagadas dicen «Próximamente» y las que aún no tienen pantalla, «Por definir» (Daniel, 2026-12-15).
function ownedPart() {
    const owned = (S.me && S.me.owned) || [];
    if (!owned.length) return '';
    return `<section class="mi-card" data-svc-part="owned"><h2>${esc(T('svcOwnedTitle'))}</h2><div class="mi-list">${owned.map((b) => `<article class="mi-svc">${svcLogo(b)}<div class="mi-svc-body"><strong>${esc(b.name)}</strong><small>${esc(T('svcOwnedSub'))}</small></div><div class="mi-svc-actions"><button type="button" class="mi-btn small" data-act="owned-preview" data-id="${b.clientId}">${esc(T('svcViewAs'))}</button></div></article>`).join('')}</div>
        <p class="mi-muted" style="margin:0">${esc(T('svcOwnedNote'))}</p></section>`;
}
function addBizBlock() {
    return `<div class="mi-add-open"><div class="mi-card-title"><h3>${esc(T('svcAddBiz'))}</h3><button type="button" class="mi-btn small ghost" data-act="add-toggle" aria-expanded="true">${esc(T('svcClose'))}</button></div>
        <form id="mi-add-form" class="mi-add-form" novalidate><p class="mi-muted" style="margin:0">${esc(T('addHint'))}</p>
            <div class="mi-field"><label for="mi-add-code">${esc(T('fCode'))}</label><input id="mi-add-code" type="text" data-field="addCode" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" value="${esc(S.add.code)}"></div>
            <div class="mi-field"><label for="mi-add-pin">${esc(T('fBizPin'))}</label><input id="mi-add-pin" type="password" inputmode="numeric" pattern="[0-9]*" data-field="addPin" autocomplete="off" maxlength="6" value="${esc(S.add.pin)}"><span class="mi-muted">${esc(T('fBizPinHint'))}</span></div>
            ${S.add.error ? `<p class="mi-err" role="alert">${esc(S.add.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" id="mi-add-go" ${S.add.busy ? 'disabled' : ''}>${esc(T('btnAdd'))}</button></form>
    </div>`;
}
// «＋ Agregar un aliado» (la lista de aliados ya no vive en Servicios): lo pinta Aliados con el mismo formulario de siempre (código o dirección del QR + el PIN que usaba en ese negocio)
function addBlock() {
    return S.addOpen ? addBizBlock() : `<button type="button" class="mi-btn ghost block" data-act="add-toggle" aria-expanded="false">＋ ${esc(T('svcAddBiz'))}</button><p class="mi-muted mi-add-hint" style="margin:0">${esc(T('svcAddBizSub'))}</p>`;
}
// el cursor al campo del código (llega con el formulario ya abierto desde Inicio)
function focusAdd(tries) { // la lista de aliados se carga primero: reintenta unos instantes hasta que el formulario ya esté en pantalla
    setTimeout(() => {
        const f = document.getElementById('mi-add-code');
        if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center' }); } else if ((tries || 0) < 12) focusAdd((tries || 0) + 1);
    }, tries ? 120 : 60);
}
// «Adelanto de quincena» no es un servicio de SGN (lo da la empresa de la persona): si lo tiene, entra a la pantalla dentro de «Tu dinero» y al tocarlo abre directo
const ADV_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="11" rx="2"/><circle cx="12" cy="13.5" r="2.5"/><path d="M7 4h10"/></svg>';
function umExtra() {
    if (!(adv && adv.visible())) return [];
    return [{ id: 'advance', extra: true, title: T('a_tab'), sub: T('a_card_sub'), logo: cartLogo('#546E7A', ADV_ICON), openAttrs: 'data-act="svc-open" data-svc="adv"' }];
}
function servicesView() {
    // Notas ya es una ficha más de la lista de UMBRAL (umDefs): se ve siempre, con su prueba y su contrato (su precio lo define Daniel más adelante)
    return `<main class="mi-main">${ownedPart()}
        <section class="um-wrap" data-svc-part="umbral">${cartTiles()}</section></main>`;
}
// «Cuenta» (antes «Yo») ampliada (Daniel, 2026-12-13): Seguridad (cambiar el PIN y cerrar sesión en otros aparatos), Ayuda y soporte, y Privacidad y términos (solo si SGN ya publicó esos textos)
function securityCard() {
    const field = (id, label, hint) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="${id === 'mi-pinchg-cur' ? 'current-password' : 'new-password'}" maxlength="6" required>${hint ? `<span class="mi-muted">${esc(hint)}</span>` : ''}</div>`;
    const pinPart = S.secOpen
        ? `<form class="mi-sec-form" id="mi-pinchg-form" novalidate>${field('mi-pinchg-cur', T('secPinCur'))}${field('mi-pinchg-new', T('pinNew'))}${field('mi-pinchg-new2', T('pinRepeat'))}
            <p class="mi-err" id="mi-pinchg-err" role="alert" hidden></p>
            <button type="submit" class="mi-btn block" id="mi-pinchg-go">${esc(T('secPinSave'))}</button><button type="button" class="mi-btn ghost block" data-act="sec-pin-cancel">${esc(T('cancel'))}</button></form>`
        : `<button type="button" class="mi-btn ghost block" data-act="sec-pin-open">${esc(T('secPinBtn'))}</button>`;
    return `<section class="mi-card"><h2>${esc(T('secTitle'))}</h2>${pinPart}<p class="mi-muted" style="margin:0">${esc(T('secPinHint'))}</p>
        <div class="mi-ses-one"><span class="mi-ses-ic" aria-hidden="true">${aSvg('<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>')}</span><div><b>${esc(T('secOneTitle'))}</b><p class="mi-muted" style="margin:.15rem 0 0">${esc(T('secOneHint'))}</p></div></div></section>`;
}
// Ayuda y soporte: lo de siempre sobre el PIN perdido (solo el soporte de SGN lo restablece; ningún negocio puede). NO trae teléfonos ni correos: no se inventa ningún canal.
function helpCard() {
    return `<section class="mi-card"><h2>${esc(T('helpTitle'))}</h2><p class="mi-muted" style="margin:0">${esc((vf && vf.recoverNote()) || T('noRecover'))}</p><p class="mi-muted" style="margin:0">${esc(T('helpTemp'))}</p>
        ${vf && vf.forgotAvailable() ? `<button type="button" class="mi-btn ghost block" data-act="help-recover">${esc(T('helpRecover'))}</button>` : ''}</section>`;
}
// Privacidad y términos: SOLO los textos que SGN ya publicó (GET /api/public/legal, el mismo mecanismo de «Seguridad de mi cuenta»); sin ninguno publicado no sale nada. Aquí nunca se escribe texto legal.
function legalCard() {
    const l = S.legal;
    if (!l || (!l.privacy && !l.terms)) return '';
    return `<section class="mi-card"><h2>${esc(T('legalTitle'))}</h2>${legalAcceptedLines()}<div class="mi-linklist">${l.privacy ? `<a href="/Privacidad.html" target="_blank" rel="noopener">${esc(T('legalPrivacy'))}</a>` : ''}${l.terms ? `<a href="/Terminos.html" target="_blank" rel="noopener">${esc(T('legalTerms'))}</a>` : ''}</div>${l.privacy ? `<div class="mi-wl mi-legal-more">${openRow('me-data', 'data', T('ac_data'), T('ac_data_sub'))}</div>` : ''}</section>`;
}
async function loadLegal() {
    let next = { privacy: false, terms: false, accepted: [] };
    try { const res = await fetch('/api/public/legal', { cache: 'no-store' }); if (res.ok) { const j = await res.json(); next = { privacy: !!(j && j.privacy), terms: !!(j && j.terms), accepted: [] }; } } catch { /* sin conexión: el bloque simplemente no sale */ }
    // «Acepto» (Pieza 2): lo que esta persona ya aceptó (versión y fecha) para enseñarlo en «Privacidad y términos»; sin texto publicado no se pregunta nada
    if (S.token && (next.privacy || next.terms)) { try { const mine = await api('GET', '/legal'); next.accepted = Array.isArray(mine.accepted) ? mine.accepted.map((a) => ({ kind: a.kind, version: a.version, acceptedAt: a.acceptedAt })) : []; } catch { /* sin esto, el bloque se ve como siempre */ } }
    const changed = !S.legal || S.legal.privacy !== next.privacy || S.legal.terms !== next.terms || JSON.stringify(S.legal.accepted || []) !== JSON.stringify(next.accepted);
    S.legal = next;
    if (changed && S.token && S.me && S.tab === 'me' && (!S.view || S.view === 'me-legal' || S.view === 'me-help') && !S.modal && !S.secOpen) render();
}
// «Acepto» (Privacidad y términos, Pieza 2; Daniel, 2026-12-11, decisiones 2 y 4): «Aceptaste: Aviso de privacidad (versión 1), el 12 de diciembre de 2026», dentro de Cuenta › Privacidad y términos
function legalAcceptedLines() {
    const list = (S.legal && S.legal.accepted) || [];
    const names = { privacy: T('legalPrivacy'), terms: T('legalTerms') };
    return list.filter((a) => names[a.kind]).map((a) => `<p class="mi-muted" style="margin:0">${esc(T('lgAccepted', { name: names[a.kind], n: a.version, date: new Date(a.acceptedAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) }))}</p>`).join('');
}
// Lo que esta persona todavía no acepta (viene en /me; vacío mientras SGN no publique textos y siempre vacío en una demo): mientras haya algo, la app solo enseña «Antes de continuar»
const legalPending = () => ((S.me && S.me.legal && Array.isArray(S.me.legal.pending)) ? S.me.legal.pending.filter((p) => p && (p.kind === 'privacy' || p.kind === 'terms') && Number.isInteger(p.version)) : []);
let legalTicks = {}; // las casillas de «Antes de continuar»: SIEMPRE empiezan vacías; esto solo evita perderlas si la pantalla se vuelve a dibujar
function legalGateView() {
    const pending = legalPending();
    const was = new Set(((S.legal && S.legal.accepted) || []).map((a) => a.kind));
    const upd = pending.length > 0 && pending.every((p) => was.has(p.kind));
    const names = { privacy: T('legalPrivacy'), terms: T('legalTerms') };
    const rows = pending.map((p) => `<div class="mi-legal-row"><label><input type="checkbox" class="mi-legal-box" data-act="legal-box" data-kind="${p.kind}" data-version="${p.version}"${legalTicks[`${p.kind}:${p.version}`] ? ' checked' : ''}>
        <span>${esc(T(p.kind === 'terms' ? 'lgCheckTerms' : 'lgCheckPrivacy'))}<small>${esc(T('lgVersion', { n: p.version }))}</small></span></label>
        <a class="mi-legal-read" data-act="legal-read" href="${p.kind === 'terms' ? '/Terminos.html' : '/Privacidad.html'}" target="_blank" rel="noopener noreferrer" aria-label="${esc(T('lgReadLabel', { name: names[p.kind] }))}">${esc(T('lgRead'))}</a></div>`).join('');
    const ready = pending.length > 0 && pending.every((p) => legalTicks[`${p.kind}:${p.version}`]);
    return `<main class="mi-main"><h1>${esc(T(upd ? 'lgTitleUpd' : 'lgTitle'))}</h1><p class="mi-muted" style="margin:0">${esc(T(upd ? 'lgSubUpd' : 'lgSub'))}</p>
        <section class="mi-card mi-legal-gate">${rows}<p class="mi-muted" id="mi-legal-hint" style="margin:0"${ready ? ' hidden' : ''}>${esc(T(pending.length > 1 ? 'lgHintN' : 'lgHint1'))}</p>
        <p class="mi-err" id="mi-legal-err" role="alert" hidden></p>
        <button type="button" class="mi-btn block" id="mi-legal-go" data-act="legal-accept"${ready ? '' : ' disabled'}>${esc(T('lgContinue'))}</button></section>
        <button type="button" class="mi-btn ghost block" data-act="logout">${esc(T('logout'))}</button>${langSwitch(true)}</main>`;
}
// Aceptar TODO lo que falta con las versiones que se vieron; si SGN publicó otra mientras la persona leía, el servidor dice 409 y se vuelve a armar con lo vigente
async function legalAccept() {
    const pending = legalPending(); const go = document.getElementById('mi-legal-go'); const err = document.getElementById('mi-legal-err');
    if (!pending.length || pending.some((p) => !legalTicks[`${p.kind}:${p.version}`])) return;
    if (go) { go.disabled = true; go.textContent = T('lgSaving'); }
    if (err) err.hidden = true;
    try {
        await api('POST', '/legal/accept', { accept: pending.map((p) => ({ kind: p.kind, version: p.version })) });
        S.me.legal = { pending: [] }; legalTicks = {};
        loadLegal(); // las líneas «Aceptaste…» de Cuenta
        render();
    } catch (e) {
        if (e && e.code === 'NOTHING_PENDING') { S.me.legal = { pending: [] }; legalTicks = {}; render(); return; } // ya constaba (otro aparato)
        if (fail(e, true)) return;
        const fresh = e && e.status === 409 && Array.isArray(e.pending) ? e.pending : null;
        if (fresh) { S.me.legal = { pending: fresh.map((p) => ({ kind: p.kind, version: p.version })) }; legalTicks = {}; render(); const e2 = document.getElementById('mi-legal-err'); if (e2) { e2.textContent = T('lgStale'); e2.hidden = false; } return; }
        if (go) { go.disabled = false; go.textContent = T('lgContinue'); }
        if (err) { err.textContent = T('lgFail'); err.hidden = false; }
    }
}
async function changePin() {
    const err = document.getElementById('mi-pinchg-err'); const go = document.getElementById('mi-pinchg-go');
    const cur = document.getElementById('mi-pinchg-cur').value; const a = document.getElementById('mi-pinchg-new').value; const b = document.getElementById('mi-pinchg-new2').value;
    const show = (text) => { err.textContent = text; err.hidden = false; };
    err.hidden = true;
    if (!/^\d{4,6}$/.test(cur)) { show(T('e_BAD_PIN')); return; }
    if (!/^\d{4,6}$/.test(a)) { show(T('e_PIN')); return; }
    if (a !== b) { show(T('e_PIN_MISMATCH')); return; }
    if (a === cur) { show(T('e_PIN_SAME')); return; }
    go.disabled = true;
    try {
        S.me = await api('POST', '/pin/change', { currentPin: cur, newPin: a });
        S.secOpen = false; render(); toast(T('secPinDone'));
    } catch (e) { go.disabled = false; if (e.code === 'UNAUTHENTICATED') { endSession(T('sessionEnded')); return; } show(errText(e)); }
}
// ---------- Cuenta (Daniel, 2026-12-14; antes «Yo») ----------
// La lista grande al estilo de las apps de mensajes (ícono + nombre + una línea de ayuda + flecha, en bloques redondeados SIN títulos) y, al tocar una fila, su pantalla interna con el botón «Atrás».
// Los íconos son los de la maqueta «La base completa de la app, v3».
const aSvg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ACI = {
    brush: aSvg('<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="15.7" cy="10" r="1.2"/><path d="M12 21c-1.6 0-2.2-1.4-1.5-2.6.8-1.3-.2-2.4-1.6-2.4H7.5"/>'),
    shield: aSvg('<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>'),
    help: aSvg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.8M12 17h.01"/>'),
    data: aSvg('<path d="M8 4v14M4.5 14.5L8 18l3.5-3.5M16 20V6M12.5 9.5L16 6l3.5 3.5"/>'),
    eye: aSvg('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    globe: aSvg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'),
    trash: aSvg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    out: aSvg('<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/><path d="M15 8l4 4-4 4M19 12H9"/>'),
    check: aSvg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    chev: aSvg('<path d="M9 6l6 6-6 6"/>'),
    clock: aSvg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    bell: aSvg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
    heart: aSvg('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    phone: aSvg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
    scale: aSvg('<path d="M12 4v16M7 20h10M5 8h14"/><path d="M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>'),
    spark: aSvg('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'),
};
const acRow = (o) => `<button type="button" class="mi-wr${o.danger ? ' dng' : ''}" data-act="${o.act}"${o.attrs ? ` ${o.attrs}` : ''}><i class="mi-wi" aria-hidden="true">${ACI[o.icon]}</i><span class="mi-wt"><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.value ? `<span class="mi-val">${esc(o.value)}</span>` : ''}${o.go === false ? '' : `<i class="mi-chv" aria-hidden="true">${ACI.chev}</i>`}</button>`;
const openRow = (view, icon, title, sub) => acRow({ act: 'me-open', attrs: `data-view="${view}"`, icon, title, sub });
// Cada pantalla interna de Cuenta: su vista (para el título de la barra de arriba y para dibujarla)
const ME_SCREENS = {
    'me-profile': ['ac_profile', () => profileView()], 'me-look': ['ac_look', () => lookView()], 'me-app': ['ac_app', () => appView()], 'me-security': ['ac_sec', () => securityView()], 'me-privacy': ['ac_priv', () => privacyView()],
    'me-idle': ['lk_title', () => (lk ? lk.settingsView() : '')], 'me-notif': ['ac_notif', () => notifView()], 'me-data': ['ac_data', () => dataView()], 'me-help': ['ac_help', () => helpView()], 'me-legal': ['ac_legal', () => legalView()], 'me-support': ['sup_title', () => (sup ? sup.view() : '')],
};
// Mi perfil (Perfil único, 2026-12-20): «Mi perfil» pasa a ser la lista de partes y cada parte tiene su pantalla; sin mi-profile.js todo queda como antes («Editar perfil» = foto, nombre, apodo y saludo)
if (pf) {
    Object.assign(ME_SCREENS, {
        'me-profile': ['ac_profile', () => pf.overview()], 'me-pf-basic': ['pf_basic', () => pf.basicView()], 'me-pf-about': ['pf_about', () => pf.aboutView()],
        'me-pf-invest': ['pf_invest', () => pf.investView()], 'me-pf-ents': ['pf_ents', () => pf.entsView()], 'me-pf-rfc': ['pf_rfc', () => pf.rfcView()],
    });
}
ME_SCREENS['me-updates'] = ['upd_title', () => (upd ? upd.view() : '')]; // Cuenta › Actualizaciones (mi-upd.js)
ME_SCREENS['me-invite'] = ['amg_title', () => (amg ? amg.view() : '')]; // Cuenta › Invitar a un amigo (mi-amigo.js)
ME_SCREENS['me-discover'] = ['amg_disc_title', () => (amg ? amg.discover() : '')]; // Cuenta › Descubre Umbral
ME_SCREENS['me-pf-prio'] = ['pf_prio', () => (prr ? prr.view() : '')]; // Cuenta › Mi perfil › Qué es urgente para mí (mi-prirules.js)
// Cuenta › Mi perfil › Checador (mi-chk.js): la lista y sus cuatro pantallas de lo que se llena una sola vez
[['chk', 'chk_pf_title'], ['jor', 'chk_pf_jor'], ['places', 'chk_pf_places'], ['loc', 'chk_pf_loc'], ['emps', 'chk_pf_emps'], ['cname', 'chk_pf_cname'], ['face', 'chk_pf_face']].forEach(([id, key]) => { ME_SCREENS[`me-pf-${id}`] = [key, () => (chk ? meScreen(chk.pfView(id), 'chk-j-back') : '')]; });
ME_SCREENS['me-pf-fin'] = ['ac_profile', () => (fin ? fin.view() : '')]; // Cuenta › Mi perfil › Finanzas personales (mi-fin.js): lo que se llena una sola vez
ME_SCREENS['me-pf-rec'] = ['pf_rec', () => (actv && actv.rec ? actv.recView() : '')]; // Cuenta › Mi perfil › Actividad recurrente (mi-actrec.js, armado por mi-act.js)
const meBack = (act) => `<div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="${act || 'me-back'}">‹ ${esc(T('back'))}</button></div>`;
const meScreen = (body, act) => `<main class="mi-main">${meBack(act)}${body}</main>`;
function meView() {
    const v = S.me.verify;
    const verified = !!(v && v.enabled && v.verified);
    const legal = !!(S.legal && (S.legal.privacy || S.legal.terms));
    return `<main class="mi-main">
        ${verified || !pf ? `<div class="mi-chips">${verified ? `<span class="mi-pill ok"><i aria-hidden="true">${ACI.check}</i>${esc(T('ac_verified'))}</span>` : ''}${pf ? '' : `<button type="button" class="mi-pill edit" data-act="me-open" data-view="me-profile">${esc(T('ac_profile'))}<i aria-hidden="true">${ACI.chev}</i></button>`}</div>` : ''}
        ${pf ? `${pf.groups(true)}<h2 class="pf-h">${esc(T('ac_settings'))}</h2>` : ''}
        <div class="mi-wl">${openRow('me-look', 'brush', T('ac_look'), T('ac_look_sub'))}${openRow('me-app', 'phone', T('ac_app'), T('ac_app_sub'))}${openRow('me-security', 'shield', T('ac_sec'), T('ac_sec_sub'))}${openRow('me-privacy', 'eye', T('ac_priv'), T('ac_priv_sub'))}${openRow('me-notif', 'bell', T('ac_notif'), T('ac_notif_sub'))}${acRow({ act: 'lang', attrs: `data-lang="${lang === 'es' ? 'en' : 'es'}"`, icon: 'globe', title: T('lang'), value: lang === 'es' ? 'Español' : 'English' })}${openRow('me-data', 'data', T('ac_data'), T('ac_data_sub'))}</div>
        ${upd ? upd.row(acRow) : ''}
        <div class="mi-wl">${amg ? `${openRow('me-discover', 'check', T('amg_disc'), T('amg_disc_sub', amg.progress()))}${acRow({ act: 'invite', icon: 'heart', title: T('ac_invite'), sub: T('amg_row_sub') })}` : ''}${openRow('me-help', 'help', T('ac_help'), T('ac_help_sub'))}${legal ? openRow('me-legal', 'scale', T('ac_legal'), T('ac_legal_sub')) : ''}</div>
        <div class="mi-wl">${acRow({ act: 'logout', icon: 'out', title: T('logout'), go: false })}${acRow({ act: 'delete-ask', icon: 'trash', title: T('deleteAcct'), danger: true, go: false })}</div></main>`;
}
// Editar perfil: la foto, el nombre, el apodo y el saludo (la foto la dibuja photoBlock, que no cambia)
function profileView() {
    const p = person(); const lim = S.me.limits;
    return meScreen(`<p class="mi-muted" style="margin:0">${esc(T('liveHint'))}</p>
        <section class="mi-card"><h2>${esc(T('photoTitle'))}</h2>${photoBlock(true)}</section>
        <section class="mi-card">
            <div class="mi-field"><label for="mi-f-name">${esc(T('realName'))}</label><input id="mi-f-name" type="text" data-field="name" maxlength="${lim.name}" autocomplete="name" value="${esc(p.name)}"><span class="mi-muted">${esc(T('realNameHint'))}</span></div>
            <div class="mi-field"><label for="mi-f-nick">${esc(T('nickname'))}</label><input id="mi-f-nick" type="text" data-field="nickname" maxlength="${lim.nickname}" autocomplete="off" value="${esc(p.nickname)}"><span class="mi-muted">${esc(T('nicknameHint'))}</span></div>
            <div class="mi-field"><span class="mi-label">${esc(T('greeting'))}</span>${seg('pick-greeting', p.greeting, [['f', T('greetOptF')], ['m', T('greetOptM')], ['n', T('greetOptN')], ['t', T('greetOptT')]])}</div></section>`, pf ? 'pf-back' : '');
}
// Apariencia (Daniel, 2026-12-29: «fácil, práctico, intuitivo y un flujo eficiente»): arriba se ve cómo queda; abajo se escoge una cosa a la vez (Color · Tema · Letra · Inicio). Todo se ve al instante y se guarda en la cuenta.
const AP_TABS = [['color', 'apColor', '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z"/>'], ['theme', 'apTheme', '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/>'], ['size', 'apSize', '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>'], ['home', 'apHome', '<path d="M4 11 12 4l8 7v9H4z"/>']];
function apPreview(p) {
    const name = String((p.nickname || p.name) || '').trim().split(/\s+/)[0] || '';
    const links = visibleLinks().slice(0, 5);
    return `<div class="mi-ap-mini" aria-hidden="true"><div class="mi-ap-mh">${avatar(false)}<b>${esc(T('apHello', { name }))}</b></div>
        <div class="mi-ap-mb">${p.showNext ? `<div class="mi-ap-mc"><span><b>${esc(T('apSample'))}</b><small>${esc(T('apExample'))}</small></span><em>$480.00</em></div>` : ''}${links.length ? `<div class="mi-ap-ml">${links.map(svcLogo).join('')}</div>` : ''}<span class="mi-ap-mbtn">${esc(T('apButton'))}</span></div>
        <div class="mi-ap-mf">${ICONS.home}${ICONS.services}${ICONS.me}</div></div>`;
}
function apPanel(p, tab) {
    if (tab === 'theme') {
        return `<div class="mi-ap-themes" role="group">${[['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].map(([v, k]) => `<button type="button" class="mi-ap-theme" data-act="pick-theme" data-value="${v}" aria-pressed="${p.theme === v}"><i class="${v}" aria-hidden="true"><u></u><u></u></i><span>${esc(T(k))}</span></button>`).join('')}</div>${p.theme === 'auto' ? `<p class="mi-muted mi-ap-note">${esc(T('apAutoNote'))}</p>` : ''}`;
    }
    if (tab === 'size') return look ? look.sizeField(p, true) : seg('pick-size', p.size >= 120 ? 'large' : 'normal', [['normal', T('sizeNormal')], ['large', T('sizeLarge')]]);
    if (tab === 'home') {
        const links = orderedLinks();
        return `<label class="mi-switch"><strong>${esc(T('showNext'))}</strong><input type="checkbox" data-field="showNext" ${p.showNext ? 'checked' : ''}></label>
            ${links.length ? `<h3>${esc(T('orderTitle'))}</h3><div class="mi-list">${links.map((l, i) => `<div class="mi-svc">${svcLogo(l)}<div class="mi-svc-body"><strong>${esc(l.name)}</strong></div><div class="mi-svc-actions"><button type="button" class="mi-icon-btn" data-act="move-up" data-id="${l.id}" aria-label="${esc(T('moveUp'))}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="mi-icon-btn" data-act="move-down" data-id="${l.id}" aria-label="${esc(T('moveDown'))}" ${i === links.length - 1 ? 'disabled' : ''}>↓</button><input type="checkbox" data-link-visible="${l.id}" aria-label="${esc(T('visibleHome'))}" ${p.hidden.includes(l.id) ? '' : 'checked'}></div></div>`).join('')}</div>` : ''}`;
    }
    return look ? look.accentPanel(p.accent) : accentRow(p.accent);
}
function lookView() {
    const p = person();
    const tab = AP_TABS.some(([id]) => id === S.lookTab) ? S.lookTab : 'color';
    return meScreen(`${apPreview(p)}
        <div class="mi-ap-tabs" role="group">${AP_TABS.map(([id, key, d]) => `<button type="button" data-act="ap-tab" data-tab="${id}" aria-pressed="${tab === id}">${aSvg(d)}<span>${esc(T(key))}</span></button>`).join('')}</div>
        <section class="mi-card">${apPanel(p, tab)}</section>`);
}
// Mi app en el celular (Daniel, 2026-12-20: «separar de Apariencia la app de descarga, se confunde con el diseño de la app»): lo de la app instalada en el celular —su nombre, su ícono con la banda «by Geipsa» y cómo instalarla—; Apariencia se queda con el diseño de adentro.
function appView() {
    const p = person(); const lim = S.me.limits;
    const done = isStandalone() ? `<section class="mi-card"><p style="margin:0"><strong>${esc(T('appInstalled'))}</strong></p><p class="mi-muted" style="margin:0">${esc(T('appInstalledSub'))}</p></section>` : '';
    return meScreen(`<p class="mi-muted" style="margin:0">${esc(T('appLead'))}</p>${done}
        <section class="mi-card">
            <div class="mi-field"><label for="mi-f-app">${esc(T('appName'))}</label><input id="mi-f-app" type="text" data-field="appName" maxlength="${lim.appName}" autocomplete="off" value="${esc(p.appName)}"><span class="mi-muted">${esc(T('appNameHint'))}</span></div></section>
        ${ico ? ico.card() : ''}${installCard()}`);
}
// Seguridad: cambiar el PIN, cerrar la sesión en otros aparatos y la verificación del celular
const securityView = () => meScreen(`${lk && S.me.lock ? `<div class="mi-wl">${openRow('me-idle', 'clock', T('lk_title'), lk.summary())}</div>` : ''}${securityCard()}${vf ? vf.card() : ''}`);
// Privacidad: lo que ven los negocios de mí y si ven mi foto
function privacyView() {
    if (priv) return priv.view();
    const p = person();
    return meScreen(`<section class="mi-card"><h2>${esc(T('whatSeesTitle'))}</h2><p class="mi-muted" style="margin:0">${esc(T('whatSeesBody'))}</p>
            <div class="mi-sum"><div><span>${esc(T('shownName'))}</span><b>${esc(p.name)}</b></div><div><span>${esc(T('shownPhone'))}</span><b>${esc(ph ? ph.show(p.phone) : p.phone)}</b></div></div>
            <label class="mi-switch"><span><strong>${esc(T('photoToBiz'))}</strong><br><span class="mi-muted">${esc(T('photoToBizHint'))}</span></span><input type="checkbox" data-field="photoVisibleToBusiness" ${p.photoVisibleToBusiness ? 'checked' : ''} ${p.hasPhoto ? '' : 'disabled'}></label></section>`);
}
// Almacenamiento y datos: descargar o borrar lo que la persona guardó en Finanzas, Espacios y Facturas (las tarjetas de siempre, ahora juntas)
function dataView() {
    const m = S.me; const hasAny = !!((m.finance && m.finance.hasData) || (m.spaces && m.spaces.hasData) || (m.invoices && m.invoices.hasData) || (m.notes && m.notes.hasData) || (m.calendar && m.calendar.hasData) || (m.training && m.training.hasData) || (m.about && (m.about.hasData || m.about.optIn || m.about.recCustom)) || (m.tips && m.tips.hasData) || (m.connect && m.connect.hasData) || (m.chkp && m.chkp.hasData) || (m.chkt && m.chkt.hasData));
    const cards = `${chk ? chk.dataCard() : ''}${fin ? fin.dataCard() : ''}${sp ? sp.dataCard() : ''}${inv ? inv.dataCard() : ''}${nt ? nt.dataCard() : ''}${cl ? cl.dataCard() : ''}${trn ? trn.dataCard() : ''}${pf ? pf.dataCard() : ''}${tp ? tp.dataCard() : ''}${fr ? fr.dataCard() : ''}${mkt ? mkt.dataCard() : ''}${mlib ? mlib.dataCard() : ''}${cn ? cn.dataCard() : ''}`;
    if (cards) return meScreen(cards);
    return meScreen(hasAny ? `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>` : `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('ac_dataNone'))}</p></section>`);
}
const helpView = () => meScreen(`${hp ? hp.card() : ''}${sup ? sup.card() : ''}${helpCard()}`);
const legalView = () => meScreen(legalCard() || `<p class="mi-empty">${esc(T('loading'))}</p>`);
// Notificaciones: la pantalla la arma mi-push.js (su horario, cómo se ve y «Qué te avisa», tema por tema, con «Verlo en la campana»). Sin él quedan las casillas de la campana (una por categoría; todas activas de inicio). Se guarda en el servidor.
const NOTICE_CATS = ['pending', 'space', 'appt', 'learn', 'offer', 'news', 'invoice'];
function notifView() {
    if (pu) return meScreen(pu.view(), '');
    const P = S.prefs;
    let body;
    if (P === null) body = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    else if (P === false) body = `<p class="mi-empty">${esc(T('e_ERROR'))}</p><button type="button" class="mi-btn block" data-act="notif-retry">${esc(T('retry'))}</button>`;
    else body = NOTICE_CATS.map((c) => `<label class="mi-switch"><span><strong>${esc(T(`ac_n_${c}`))}</strong><br><span class="mi-muted">${esc(T(`ac_n_${c}_h`))}</span></span><input type="checkbox" data-notif="${c}" ${P[c] === false ? '' : 'checked'}></label>`).join('');
    return meScreen(`<section class="mi-card"><h2>${esc(T('ac_nHead'))}</h2><p class="mi-muted" style="margin:0">${esc(T('ac_nHint'))}</p>${body}</section>`);
}
async function loadPrefs() {
    try { S.prefs = (await api('GET', '/notices/prefs')).prefs; } catch (e) { if (fail(e, true)) return; S.prefs = S.prefs || false; }
    if (S.view === 'me-notif') render();
}
async function saveNotifPref(cat, on) {
    const before = S.prefs;
    S.prefs = { ...before, [cat]: on }; // se ve al instante; el servidor decide
    try {
        const out = await api('PUT', '/notices/prefs', { prefs: { [cat]: on } });
        S.prefs = out.prefs; toast(T('ac_n_saved')); refreshBell(); if (actv) actv.afterMe(); if (lk) lk.afterMe(); if (pu) pu.afterMe(); if (hp) hp.afterMe(); // el número de la campana y el de «Actividad» cuentan solo lo que sí quiere ver
    } catch (e) { S.prefs = before; if (!fail(e, true)) { toast(errText(e)); render(); } }
}
function openMe(view) {
    S.tab = 'me'; S.view = view; S.secOpen = false; S.modal = null; S.meBackTo = '';
    if (view === 'me-look' || view === 'me-app') S.lookName0 = person().appName;
    if (view === 'me-profile' && pf) pf.enter(); // Mi perfil: se leen (en voz baja) las partes que viven en Inversiones y Facturas
    if (view === 'me-notif') { S.prefs = S.prefs || null; loadPrefs(); if (pu) pu.enter(); }
    if (view === 'me-idle' && lk) lk.enter();
    if (view === 'me-updates' && upd) upd.enter();
    if (view === 'me-privacy' && priv) priv.enter();
    if (view === 'me-invite' && amg) amg.enter();
    if (view === 'me-pf-rec' && actv && actv.rec) actv.recEnter();
    if (view === 'me-pf-prio' && prr) prr.enter();
    if (view === 'me-help' || view === 'me-legal') loadLegal();
    render(); window.scrollTo(0, 0);
}
// iPhone: el nombre y el ícono de la pantalla de inicio se fijan al «Agregar a pantalla de inicio»; tras guardar un cambio de nombre o ícono hay que reponerla. En Android no se avisa nada (el sistema lo toma del manifiesto).
function iosReplaceNote() { if (isIos() && !S.modal) { linkPrefetch(); S.modal = { type: 'ios-note' }; render(); } }
// Quien solo cambió el NOMBRE (sin ícono propio) también necesita su enlace con nombre propio: se pide (y se crea si falta) al abrir el recuadro, para que los botones lo tengan listo
function linkPrefetch() {
    if (!S.me || (S.me.icon && S.me.icon.token)) { S.linkP = null; return; }
    S.linkP = api('POST', '/icon/link').then((r) => { if (r && r.link && S.me) S.me.link = r.link; }).catch(() => { /* sin enlace propio: queda la página de siempre */ });
}
// Copia un texto al portapapeles (con el otro camino si el celular no deja el primero). true = quedó copiado
async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* sin permiso para copiar: se prueba el otro camino */ }
    try {
        const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove();
        return !!ok;
    } catch { return false; }
}
// Recuadro «Para ver el cambio en tu iPhone» (Daniel, 2026-12-17: «que aquí mismo me mande el link para no andar buscándolo»): el iPhone no deja instalar la app desde adentro de la app, así que el botón abre la misma página de la app en
// SAFARI (esquema x-safari-https, que Safari entiende; ahí mismo sale la guía de «Compartir > Agregar a pantalla de inicio»). Si el teléfono no la abre solo (la app sigue a la vista un momento después), se copia el enlace y se avisa.
// El enlace de ESTA persona: la página con su nombre y su ícono ya puestos (para que el iPhone los proponga al «Agregar a pantalla de inicio»); sin ícono guardado, la página de siempre
const ownUrl = () => { const tok = (S.me && ((S.me.icon && S.me.icon.token) || S.me.link)) || ''; return `${window.location.origin}${tok ? `/mi/a/${tok}` : '/mi'}`; };
async function iosOpenSafari() {
    if (S.linkP) await S.linkP; // normalmente ya terminó cuando se abrió el recuadro
    const url = ownUrl();
    let left = false; const mark = () => { if (document.hidden) left = true; };
    document.addEventListener('visibilitychange', mark);
    window.addEventListener('pagehide', mark, { once: true });
    window.location.href = url.replace(/^http/, 'x-safari-http'); // https → x-safari-https · http → x-safari-http
    await new Promise((r) => { setTimeout(r, 1800); });
    document.removeEventListener('visibilitychange', mark);
    if (left || document.hidden) return; // se abrió Safari: la app quedó atrás
    toast(T((await copyText(url)) ? 'ac_ios_nosafari' : 'ac_ios_manual', { url }));
}
const accentRow = (current) => look ? look.accentRow(current) : `<div class="mi-colors" role="group">${Object.keys(ACCENTS).map((id) => `<button type="button" class="mi-color" data-act="pick-accent" data-value="${id}" style="background:${ACCENTS[id]}" aria-pressed="${current === id}" aria-label="${esc(T(`accent_${id}`))}"></button>`).join('')}</div>`;
// Mis fotos guardadas (Daniel, 2026-12-14): lo que la persona usó antes (fotos y avatares, hasta 6) queda guardado, con su fecha, para volver a ponerlo con un toque. La foto en uso lleva palomita; solo la ve la persona.
// Ya no ocupa lugar en Editar perfil: es el botón «Guardadas» junto a «Elegir foto» y «Tomar foto», y la lista se abre en una hoja al tocarlo (Daniel, 2026-12-14).
const fmtSaved = (iso) => { const t = Date.parse(iso); if (Number.isNaN(t)) return ''; const d = new Date(t); const opts = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric'; return d.toLocaleDateString(locale(), opts); };
function savedListModal() {
    const sp = S.photos;
    const head = (count) => `<h2 class="mi-saved-hd"><span>${esc(T('phSavedTitle'))}</span>${count}</h2>`;
    const wrap = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-saved-modal mi-saved-list" role="dialog" aria-modal="true" aria-label="${esc(T('phSavedTitle'))}">${inner}<button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('phClose'))}</button></div></div>`;
    if (!sp) return wrap(`${head('')}${S.photosErr ? `<p class="mi-muted" style="margin:0">${esc(T('phErr'))}</p><button type="button" class="mi-btn small ghost" data-act="photos-retry">${esc(T('retry'))}</button>` : `<p class="mi-muted" style="margin:0">${esc(T('loading'))}</p>`}`);
    const list = sp.list; const max = sp.max;
    const items = list.map((r) => `<button type="button" class="mi-saved-item" data-act="photo-saved" data-id="${esc(String(r.id))}"${r.inUse ? ' aria-current="true"' : ''}><span class="mi-saved-th"><img src="${esc(r.image)}" alt="">${r.inUse ? '<em class="mi-saved-ck" aria-hidden="true">✓</em>' : ''}</span><span class="mi-saved-lbl"><strong>${esc(T(r.kind === 'avatar' ? 'phKindAvatar' : 'phKindPhoto'))}</strong>${r.inUse ? ` · ${esc(T('phInUse'))}` : ''}<br><span class="mi-muted">${esc(fmtSaved(r.createdAt))}</span></span></button>`).join('');
    const free = Array.from({ length: Math.max(0, max - list.length) }, () => `<span class="mi-saved-item free" aria-hidden="true"><span class="mi-saved-th"></span><span class="mi-saved-lbl mi-muted">${esc(T('phFree'))}</span></span>`).join('');
    return wrap(`${head(`<small class="mi-muted">${esc(T('phCount', { n: list.length, max }))}</small>`)}
        <p class="mi-muted" style="margin:0">${esc(T('phSavedHint'))}</p>
        ${list.length ? `<div class="mi-saved-grid">${items}${free}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('phNone'))}</p>`}
        ${list.length >= max ? `<p class="mi-muted mi-saved-full" style="margin:0">${esc(T('phFull', { max }))}</p>` : ''}
        <p class="mi-muted" style="margin:0">${esc(T('phPrivacy'))}</p>`);
}
// La hoja al tocar una guardada: usarla, o borrarla (con una segunda pregunta, porque no se puede deshacer). La que está en uso no se borra desde aquí.
function savedModal(m) {
    const r = ((S.photos && S.photos.list) || []).find((x) => String(x.id) === String(m.id));
    if (!r) return '';
    const idAttr = `data-id="${esc(String(r.id))}"`;
    const head = `<div class="mi-saved-sheet"><span class="mi-saved-prev"><img src="${esc(r.image)}" alt=""></span><h2>${esc(T(r.kind === 'avatar' ? 'phKindAvatar' : 'phKindPhoto'))}</h2><p class="mi-muted" style="margin:0">${esc(T('phSavedOn', { date: fmtSaved(r.createdAt) }))}</p></div>`;
    let actions;
    if (m.confirm) actions = `<p style="margin:0"><strong>${esc(T('phDelAsk'))}</strong></p><p class="mi-muted" style="margin:0">${esc(T('phDelWarn'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="photo-saved-back">${esc(T('no'))}</button><button type="button" class="mi-btn danger" data-act="photo-saved-delete" ${idAttr}>${esc(T('phDelYes'))}</button></div>`;
    else if (r.inUse) actions = `<p class="mi-muted" style="margin:0">${esc(T('phInUseNote'))}</p><button type="button" class="mi-btn ghost block" data-act="photos-open">${esc(T('back'))}</button>`;
    else actions = `<button type="button" class="mi-btn block" data-act="photo-saved-use" ${idAttr}>${esc(T('phUse'))}</button><button type="button" class="mi-btn danger ghost block" data-act="photo-saved-ask" ${idAttr}>${esc(T('phDelete'))}</button><button type="button" class="mi-btn ghost block" data-act="photos-open">${esc(T('back'))}</button>`;
    return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-saved-modal" role="dialog" aria-modal="true" aria-label="${esc(T('phSavedTitle'))}">${head}${actions}</div></div>`;
}
const savedBtn = () => { const n = S.photos && S.photos.list.length; return `<button type="button" class="mi-btn small ghost" data-act="photos-open">${esc(T('phBtn'))}${n ? ` · ${n}` : ''}</button>`; };
const photoBlock = (withSaved) => `<div class="mi-photo-center">${avatar(true)}<div class="mi-photo-row"><button type="button" class="mi-btn small" data-act="photo-pick">${esc(T('pickPhoto'))}</button><button type="button" class="mi-btn small ghost" data-act="photo-take">${esc(T('takePhoto'))}</button>${av ? av.button() : ''}${withSaved ? savedBtn() : ''}${person().hasPhoto ? `<button type="button" class="mi-btn small danger" data-act="photo-remove">${esc(T('removePhoto'))}</button>` : ''}</div></div>`;
// ---- asistente de 3 pasos (se puede saltar en cualquier momento) ----
function wizardView() {
    const p = person(); const step = S.wiz.step; const lim = S.me.limits;
    const dots = `<div class="mi-steps" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    let body = '';
    if (step === 1) body = `<h1>${esc(T('wizTitle1'))}</h1><p class="mi-muted" style="margin:0">${esc(T('wizSub1'))}</p><section class="mi-card">${photoBlock()}</section>`;
    else if (step === 2) body = `<h1>${esc(T('wizTitle2'))}</h1><p class="mi-muted" style="margin:0">${esc(T('wizSub2'))}</p><section class="mi-card">
        <div class="mi-field"><label for="mi-f-name">${esc(T('realName'))}</label><input id="mi-f-name" type="text" data-field="name" maxlength="${lim.name}" autocomplete="name" value="${esc(p.name)}"><span class="mi-muted">${esc(T('realNameHint'))}</span></div>
        <div class="mi-field"><label for="mi-f-nick">${esc(T('nickname'))}</label><input id="mi-f-nick" type="text" data-field="nickname" maxlength="${lim.nickname}" autocomplete="off" value="${esc(p.nickname)}"><span class="mi-muted">${esc(T('nicknameHint'))}</span></div>
        <div class="mi-field"><span class="mi-label">${esc(T('greeting'))}</span>${seg('pick-greeting', p.greeting, [['f', T('greetOptF')], ['m', T('greetOptM')], ['n', T('greetOptN')], ['t', T('greetOptT')]])}</div></section>`;
    else body = `<h1>${esc(T('wizTitle3'))}</h1><p class="mi-muted" style="margin:0">${esc(T('wizSub3'))}</p><section class="mi-card">
        <div class="mi-field"><label for="mi-f-app">${esc(T('appName'))}</label><input id="mi-f-app" type="text" data-field="appName" maxlength="${lim.appName}" autocomplete="off" value="${esc(p.appName)}"><span class="mi-muted">${esc(T('appNameHint'))}</span></div>
        <div class="mi-field"><span class="mi-label">${esc(T('accent'))}</span>${accentRow(p.accent)}</div>
        <div class="mi-field"><span class="mi-label">${esc(T('theme'))}</span>${seg('pick-theme', p.theme, [['auto', T('themeAuto')], ['light', T('themeLight')], ['dark', T('themeDark')]])}</div>
        ${S.me.links.length >= 2 ? `<h3>${esc(T('orderTitle'))}</h3>` : `<p class="mi-muted" style="margin:0">${esc(T('wizOrderLater'))}</p>`}</section>`;
    return `<main class="mi-main">${dots}${body}<div class="mi-actions">${step > 1 ? `<button type="button" class="mi-btn ghost" data-act="wiz-back">${esc(T('back'))}</button>` : ''}<button type="button" class="mi-btn" data-act="${step < 3 ? 'wiz-next' : 'wiz-done'}">${esc(T(step < 3 ? 'next' : 'wizFinish'))}</button></div>
        <button type="button" class="mi-btn ghost block" data-act="wiz-skip">${esc(T('skip'))}</button></main>`;
}
// «Completa tu perfil» (Daniel, 2026-12-26: «cada vez que se contrate algo, te debe pedir llenar esos datos»): al empezar una prueba, si a ese servicio le falta lo que se llena una sola vez (lo mismo que avisa la campana)
const SETUP_OF = { finance: ['pending', 'setup-budget'], invoices: ['invoice', 'rfc'], checador: ['checador', 'nojor'], invest: ['pending', 'setup-invest'] };
async function askSetup(svc) {
    const want = SETUP_OF[svc]; if (!want) return false;
    try {
        const out = await api('GET', '/notices');
        const n = (out.notices || []).find((x) => x.source === want[0] && x.kind === want[1]);
        if (!n || S.modal || !S.me) return false;
        S.me.notices = { unread: Number(out.unread) || 0 };
        S.modal = { type: 'setup-ask', notice: n }; render();
        return true;
    } catch { return false; /* sin señal: la campana lo recordará */ }
}
const setupAskView = (n) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-labelledby="mi-setup-t"><h2 id="mi-setup-t">${esc(T('setup_h'))}</h2><p style="margin:0">${esc(noticeText(n))}</p><p class="mi-muted" style="margin:0">${esc(T('setup_p'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('setup_later'))}</button>${noticeGo(n).replace(' data-from="bell"', '').replace('mi-btn small mi-notice-go', 'mi-btn')}</div></div></div>`;
function modalView() {
    const m = S.modal;
    if (!m) return '';
    if (m.type === 'setup-ask') return setupAskView(m.notice);
    if (m.type === 'remove') return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('removeAsk', { name: m.name }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="remove-do" data-id="${m.id}">${esc(T('removeYes'))}</button></div></div></div>`;
    if (m.type === 'delete') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-del-form" role="dialog" aria-modal="true"><h2>${esc(T('deleteAcct'))}</h2><p class="mi-muted" style="margin:0">${esc(T('deleteAsk'))}</p><div class="mi-field"><label for="mi-del-pin">${esc(T('fPin'))}</label><input id="mi-del-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-del-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="mi-btn danger">${esc(T('deleteBtn'))}</button></div></form></div>`;
    if (m.type === 'crop') return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('cropTitle'))}</h2><div class="mi-crop-box"><canvas class="mi-crop" id="mi-crop" width="260" height="260" aria-label="${esc(T('cropTitle'))}"></canvas><p class="mi-muted" style="margin:0">${esc(T('cropHint'))}</p><label class="mi-muted" for="mi-zoom">${esc(T('cropZoom'))}</label><input id="mi-zoom" type="range" min="1" max="3" step="0.01" value="${S.crop ? S.crop.z : 1}"></div><p class="mi-err" id="mi-crop-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="crop-cancel">${esc(T('cancel'))}</button><button type="button" class="mi-btn" id="mi-crop-go" data-act="crop-use">${esc(T('cropUse'))}</button></div></div></div>`;
    if (amg && /^amg-/.test(m.type)) return amg.modal(m);
    if (rpt && /^rpx-/.test(m.type)) return rpt.modal(m);
    if (sp && /^sp-/.test(m.type)) return sp.modal(m);
    if (fin && /^fin-/.test(m.type)) return fin.modal(m);
    if (buy && /^buy-/.test(m.type)) return buy.modal(m);
    if (opp && /^opp-/.test(m.type)) return opp.modal(m);
    if (adv && /^adv-/.test(m.type)) return adv.modal(m);
    if (ln && /^ln-/.test(m.type)) return ln.modal(m);
    if (inv && /^inv-/.test(m.type)) return inv.modal(m);
    if (pf && /^pf-/.test(m.type)) return pf.modal(m);
    if (nt && /^nt-/.test(m.type)) return nt.modal(m);
    if (cl && /^cal-/.test(m.type)) return cl.modal(m);
    if (trn && /^tr-/.test(m.type)) return trn.modal(m);
    if (tp && /^tp-/.test(m.type)) return tp.modal(m);
    if (fr && /^fr-/.test(m.type)) return fr.modal(m);
    if (mkt && /^mk-/.test(m.type)) return mkt.modal(m);
    if (mlib && /^lib-/.test(m.type)) return mlib.modal(m);
    if (chk && /^chk-/.test(m.type)) return chk.modal(m);
    if (priv && /^pv-/.test(m.type)) return priv.modal(m);
    if (upd && /^upd-/.test(m.type)) return upd.modal(m);
    if (cn && /^conn-/.test(m.type)) return cn.modal(m);
    if (look && /^look-/.test(m.type)) return look.modal(m);
    if (actv && actv.modal && /^act-/.test(m.type)) return actv.modal(m);
    if (al && /^al-/.test(m.type)) return al.modal(m);
    if (dt && /^dt-/.test(m.type)) return dt.modal(m);
    if (m.type === 'ios-note') return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-labelledby="mi-ios-t"><h2 id="mi-ios-t">${esc(T('ac_ios_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('ac_ios_why'))}</p><ol class="mi-ios-steps"><li>${esc(T('ac_ios_1'))}</li><li>${esc(T('ac_ios_2'))}</li><li>${esc(T('ac_ios_3'))}</li></ol><button type="button" class="mi-btn block" data-act="ios-safari">${esc(T('ac_ios_safari'))}</button><button type="button" class="mi-btn ghost block" data-act="ios-copy">${esc(T('ac_ios_copy'))}</button><button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('ac_ios_ok'))}</button></div></div>`;
    if (av && /^av-/.test(m.type)) return av.modal(m);
    if (um && /^um-/.test(m.type)) return um.modal(m);
    if (soon && /^soon-/.test(m.type)) return soon.modal(m);
    if (home && /^home-/.test(m.type)) return home.modal(m);
    if (pay && m.type === 'pay-sheet') return pay.modal(m);
    if (m.type === 'ph-list') return savedListModal();
    if (m.type === 'ph-saved') return savedModal(m);
    return '';
}
// La barra de abajo: Inicio · Servicios · Aliados · Novedades · Actividad, tenga la persona 0 o 10 servicios (Cuenta ya no va aquí: es la foto de la barra de arriba, 2026-12-19). Aprender y Oportunidades se abren desde «Servicios»: mientras están abiertas, la pestaña marcada es Servicios.
// «Actividad» solo sale si su archivo cargó y el servidor la deja ver (con su número amarillo de pendientes); la foto de la persona, que abre Cuenta, va arriba a la izquierda (con un aro cuando está abierta).
const navView = () => {
    const here = S.tab === 'learn' && S.backTo === 'allies' ? 'allies' : S.tab === 'learn' || S.tab === 'opp' ? 'services' : S.tab; // Aprender abierto desde Aliados deja marcada la pestaña Aliados
    const on = (id) => (here === id && (!S.view || S.view === 'fin' || S.view === 'inv' || S.view === 'space' || !!ME_SCREENS[S.view] || !!(dt && dt.owns(S.view))) ? ' aria-current="page"' : '');
    const tab = (id, label, inner, extra) => `<button type="button" class="mi-tab" data-act="tab" data-tab="${id}"${on(id)}${extra || ''}>${inner}<span>${esc(label)}</span></button>`;
    const n = actv && actv.visible() ? Number(actv.badge()) || 0 : 0;
    const actTab = actv && actv.visible() ? tab('act', T('navAct'), `<span class="mi-ti">${ICONS.act}${n ? `<em class="mi-tab-bd" aria-hidden="true">${n > 9 ? '9+' : n}</em>` : ''}</span>`, n ? ` aria-label="${esc(`${T('navAct')} (${n})`)}"` : '') : '';
    // «Novedades» (sexto botón): las fechas especiales de la plataforma y de los aliados, solo para ver; un puntito si hoy hay una celebración
    const hot = dt && dt.hasNews(); // hoy hay una celebración o una frase del día que todavía no abriste
    const newsTab = dt ? tab('news', T('navNews'), `<span class="mi-ti">${dt.tabIcon()}${hot ? '<em class="mi-tab-dot" aria-hidden="true"></em>' : ''}</span>`, hot ? ` aria-label="${esc(`${T('navNews')} · ${dt.dotText()}`)}"` : '') : '';
    const five = [al && al.visible(), actv && actv.visible(), dt].filter(Boolean).length === 3; // con las cinco pestañas (sin Cuenta) los nombres se achican en pantallas angostas
    return `<nav class="mi-nav" aria-label="Menu"><div class="mi-nav-in${five ? ' n5' : ''}">${tab('home', T('navHome'), ICONS.home)}${tab('services', T('navServices'), ICONS.services)}${al && al.visible() ? tab('allies', T('navAllies'), ICONS.allies) : ''}${newsTab}${actTab}</div></nav>`;
};
// El botón «‹ Servicios» (o «‹ Inicio», si se abrió desde la tarjeta de Inicio) de Aprender y Oportunidades, que ya no son pestañas
const backBar = () => `<div class="mi-backbar"><button type="button" class="mi-btn ghost small" data-act="svc-back">‹ ${esc(T(S.backTo === 'home' ? 'navHome' : S.backTo === 'allies' ? 'navAllies' : 'navServices'))}</button></div>`;

// Qué servicio de UMBRAL es la pantalla que se está viendo (para el letrero de su fecha especial); '' = ninguno
function svcOfScreen() {
    if (S.view === 'fin') return 'finance';
    if (S.view === 'inv') return 'invoices';
    if (S.view === 'space') return 'spaces';
    if (!S.view && S.tab === 'opp') return ln && ln.active() ? 'loans' : adv && adv.active() ? '' : 'invest'; // Oportunidades: Préstamos, Adelanto (no es de los siete) o Inversiones
    return '';
}
function render() {
    applyLook();
    if (pu) pu.gate(); // los avisos: mientras no elija, la elección tapa la app (se quita sola si la sesión se bloquea o se cierra)
    const active = document.activeElement && document.activeElement.id;
    if (S.token && lk && lk.paint(root)) return; // sesión BLOQUEADA (inactividad o tiempo de «pedir el PIN»): solo se enseña «Pon tu PIN para seguir»
    if (S.token && !S.me) {
        root.innerHTML = `<div class="mi-shell no-nav">${topBar()}${S.offline ? `<main class="mi-main"><p class="mi-empty">${esc(T('offline'))}</p><button type="button" class="mi-btn block" data-act="reload">${esc(T('retry'))}</button></main>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</div>`;
        return;
    }
    if (!S.token && amg && amg.giftOn()) { if (!amg.giftShown(root)) root.innerHTML = `<div class="mi-shell no-nav mi-gf-shell">${amg.giftView()}</div>`; S.notice = ''; return; } // llegó con un regalo: la caja y el ejemplo, antes de la pantalla de entrar
    if (!S.token) { root.innerHTML = `<div class="mi-shell no-nav">${topBar()}${S.authMode === 'forgot' && vf && vf.forgotAvailable() ? vf.forgotView() : authView()}</div>${demo ? demo.dialog() : ''}${S.sessionAsk ? sessionAskView() : ''}`; S.notice = ''; if (S.sessionAsk) { const b = document.getElementById('mi-ses-here'); if (b) b.focus(); } if (S.authMode === 'forgot' && !(vf && vf.forgotAvailable())) S.authMode = 'login'; return; }
    if (S.me.mustChange) { root.innerHTML = `<div class="mi-shell no-nav">${topBar()}${pinChangeView()}</div>${modalView()}`; const el = (active && /^mi-/.test(active) && document.getElementById(active)) || document.getElementById('mi-newpin'); if (el && !S.modal) el.focus(); return; }
    if (legalPending().length) { root.innerHTML = `<div class="mi-shell no-nav">${topBar()}${legalGateView()}</div>`; return; } // «Acepto» (Pieza 2): con textos legales por aceptar, nada más hasta aceptar o cerrar sesión
    if (S.view === 'wizard') { root.innerHTML = `<div class="mi-shell no-nav">${demo ? demo.band() : ''}${topBar()}${wizardView()}</div>${modalView()}`; }
    else {
        if (S.tab === 'opp' && !(opp && (opp.visible() || (ln && ln.visible()) || (adv && adv.visible())))) S.tab = 'home'; // (con solo Préstamos abierto la pestaña también vale) // Oportunidades se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.tab === 'allies' && !(al && al.visible())) S.tab = 'home'; // Aliados no cargó: se vuelve a Inicio sin mostrar nada
        if (S.tab === 'news' && !dt) S.tab = 'home'; // sin el archivo de fechas no hay «Novedades»: se vuelve a Inicio
        if (S.tab === 'act' && !(actv && actv.visible())) S.tab = 'home'; // Actividad no cargó o se apagó: se vuelve a Inicio sin mostrar nada
        if (S.tab === 'learn' && !(lrn && lrn.visible())) S.tab = 'home'; // Aprender se apagó o la persona ya no tiene un negocio ligado: se vuelve a Inicio sin mostrar nada
        if (S.view === 'space' && !(sp && sp.visible())) S.view = ''; // Espacios se apagó o ya no hay servicio: se vuelve a Inicio sin mostrar nada
        if ((S.view === 'fin' || S.view === 'me-pf-fin') && !(fin && (fin.visible() || (S.me.spaces && S.me.spaces.needsConsent)))) S.view = ''; // (Plan Equipo entra aquí solo a aceptar el aviso de privacidad) // el servicio ya no está disponible (se apagó o se quitó): se vuelve a Inicio sin mostrar nada
            if (S.view === 'inv' && !(inv && inv.visible())) S.view = ''; // Facturas se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'notes' && !(nt && nt.visible())) { S.view = ''; S.tab = 'home'; } // Notas se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'tips' && !(tp && tp.visible())) { S.view = ''; S.tab = 'home'; } // Consejos se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'frases' && !(fr && fr.visible())) { S.view = ''; S.tab = 'home'; } // Frases se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'mercadito' && !(mkt && mkt.visible())) { S.view = ''; S.tab = 'home'; } // Mercadito se apagó o se quitó: igual
        if ((S.view === 'library' || S.view === 'analysis') && !(mlib && mlib.visible(S.view))) { S.view = ''; S.tab = 'home'; } // Mi biblioteca o Análisis se apagaron o se quitaron: igual
        if (S.view === 'training' && !(trn && trn.visible())) { S.view = ''; S.tab = 'home'; } // Capacitación se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'checador' && !(chk && chk.visible())) { S.view = ''; S.tab = 'home'; } // el Checador se apagó o se quitó la liga: se vuelve a Inicio sin mostrar nada
        if (S.view === 'calendar' && !(cl && cl.visible())) { S.view = ''; S.tab = 'home'; } // Calendario se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        if (S.view === 'connect' && !(cn && cn.visible())) { S.view = ''; S.tab = 'home'; } // Conecta se apagó o se quitó: se vuelve a Inicio sin mostrar nada
        const rp = !!(rpt && rpt.active()); // «Reporte» abierto: ocupa el lugar de la pantalla del servicio (la barra de abajo se queda)
        if (S.view === 'amg-welcome' && !amg) S.view = '';
        const main = rp ? rpt.view() : S.view === 'amg-welcome' ? amg.welcome() : S.view === 'notices' ? noticesView() : S.view === 'inv' ? inv.view() : S.view === 'notes' ? nt.view() : S.view === 'calendar' ? cl.view() : S.view === 'training' ? trn.view() : S.view === 'checador' ? chk.view() : S.view === 'tips' ? tp.view() : S.view === 'frases' ? fr.view() : S.view === 'mercadito' ? mkt.view() : mlib && mlib.owns(S.view) ? mlib.view() : S.view === 'connect' ? cn.view() : S.view === 'space' ? sp.view() : S.view === 'fin' ? fin.view() : ME_SCREENS[S.view] ? ME_SCREENS[S.view][1]() : dt && dt.owns(S.view) ? dt.view() : S.tab === 'news' && dt ? dt.newsView() : S.tab === 'act' ? actv.view() : S.tab === 'allies' ? al.view() : S.tab === 'opp' ? (ln && ln.active() ? ln.view() : adv && adv.active() ? adv.view() : opp.view()) : S.tab === 'learn' ? lrn.view() : ({ home: homeView, services: servicesView, me: meView }[S.tab] || homeView)();
        const secTop = !rp && sn && sn.which() ? sn.section() : null; // «el apartado arriba»: hoy solo Finanzas
        root.innerHTML = `<div class="mi-shell">${demo ? demo.band() : ''}${topBar(true, secTop)}${!rp && !S.view && (S.tab === 'opp' || S.tab === 'learn') ? backBar() : ''}${dt ? dt.svcBanner(svcOfScreen()) : ''}${main}</div>${S.view === 'notes' && nt ? nt.nav() : S.view === 'calendar' && cl ? cl.nav() : S.view === 'training' && trn ? trn.nav() : S.view === 'checador' && chk ? chk.nav() : S.view === 'tips' && tp ? tp.nav() : S.view === 'frases' && fr ? fr.nav() : S.view === 'mercadito' && mkt ? mkt.nav() : mlib && mlib.owns(S.view) ? mlib.nav() : S.view === 'connect' && cn ? cn.nav() : sn && sn.which() ? sn.nav(secTop) : navView()}${modalView()}`;
    }
    topBack();
    if (sn && sn.dress) sn.dress(root); // el apartado arriba y el servicio debajo del menú
    if (/^me-pf-(jor|places|loc|emps|cname|face)$/.test(S.view) && S.tab === 'me' && chk) chk.pfAfter();
    if (rpt && rpt.active()) rpt.afterRender(); // «Reporte»: fechas, título y la hoja dibujada
    if (S.view === 'checador' && chk) chk.afterRender(); // Checador: la pantalla de la persona se conecta (o se vuelve a conectar) después de cada pintada
    if (S.view === 'training' && trn && trn.afterRender) trn.afterRender(); // Capacitación: el recuadro donde se dibuja la firma se conecta (y se repinta) después de cada pintada
    if (S.modal && S.modal.type === 'delete') { const el = document.getElementById('mi-del-pin'); if (el) el.focus(); }
    else if (S.modal && S.modal.type === 'crop') drawCrop();
    else if (S.modal && al && /^al-/.test(S.modal.type)) al.focus(); // la hoja de «Pedir» lleva el foco a «Continuar»
    else if (S.modal && um && /^um-/.test(S.modal.type)) um.focus(); // la hoja de cobro lleva el foco a su primer botón
    else if (S.modal && dt && /^dt-/.test(S.modal.type)) dt.focus(); // la de una oferta o una noticia: a «Cerrar»
    else if (S.modal && soon && /^soon-/.test(S.modal.type)) soon.focus(); // y la de «Qué es» (Próximamente) también
    else if (S.modal && home && /^home-/.test(S.modal.type)) home.focus(); // y la del Inicio también
    else if (S.modal && nt && /^nt-/.test(S.modal.type)) nt.focus(); // la de Notas: el nombre de la categoría o el PIN
    else if (S.modal && tp && /^tp-/.test(S.modal.type)) tp.focus(); // la de Consejos: el PIN
    else if (S.modal && fr && /^fr-/.test(S.modal.type)) fr.focus(); // la de Frases: el PIN
    else if (S.modal && mkt && /^mk-/.test(S.modal.type)) mkt.focus(); // la de Mercadito: el PIN
    else if (S.modal && mlib && /^lib-/.test(S.modal.type)) mlib.focus(); // las de Mi biblioteca: para quién es la liga o el PIN
    else if (S.modal && chk && /^chk-/.test(S.modal.type)) chk.focus(); // la del Checador personal: el PIN
    else if (S.modal && trn && /^tr-/.test(S.modal.type)) trn.focus(); // la de Capacitación: el nombre del plan o el PIN
    else if (S.modal && cl && /^cal-/.test(S.modal.type)) cl.focus(); // la del Calendario: el título del evento o el PIN
    else if (S.modal && cn && /^conn-/.test(S.modal.type)) cn.focus(); // la de Conecta: el primer negocio de la lista
    else if (S.modal && pay && S.modal.type === 'pay-sheet') pay.focus(); // y la de pago
    else if (active && document.getElementById(active) && /^mi-/.test(active)) document.getElementById(active).focus();
    if (demo) demo.measure(); // la banda de la demo: se mide para que la barra de siempre se pegue justo debajo
    if (sup) sup.noteScreen(screenTitle(), S.view, S.tab); // «Pedir soporte» propone «¿Dónde pasó?» con la última pantalla que la persona visitó
    if (dt && dt.after && !S.view && S.tab === 'news') dt.after(); // las ofertas destacadas de Novedades: se quedan en la que se estaba viendo
    if (um && um.after) um.after(); // la fila de tarjetas de Umbral vuelve a donde estaba y la historia de un servicio retoma su reloj
    if (soon && soon.after) soon.after(); // Próximamente: pide (una vez) lo que SGN escribió de los servicios que aún no abren, para saber qué fichas se ven en el Inicio
    if (ico) ico.afterRender(); // la tarjeta del ícono dibuja su vista previa cuando ya está en pantalla
    if (home && home.after && !S.view && S.tab === 'home') home.after(); // la tarjeta del anillo: todas sus vistas miden lo mismo de alto
    if (fin && fin.after) fin.after(); // las pestañas de Finanzas se deslizan de lado: vuelven a donde estaban
    if (S.view === (pf ? 'me-pf-basic' : 'me-profile') && S.token && S.me && !S.me.mustChange) syncPhotos(); // Mis fotos guardadas: se piden al abrir Editar perfil y cuando cambia la foto
}

// ---------- datos ----------
async function ensurePhoto() {
    const p = person();
    if (!p || !p.hasPhoto) { S.photo = ''; S.photoVer = ''; return; }
    if (S.photoVer === p.photoVersion && S.photo) return;
    try { const out = await api('GET', '/photo'); S.photo = out.image; S.photoVer = p.photoVersion; } catch { /* sin foto por ahora: se ve la inicial */ }
}
async function loadNext() {
    if (home) home.load().catch(() => { /* el Inicio se queda con lo que ya tenía */ }); // el saldo del mes y las facturas por pedir del Inicio (se piden aparte de las citas)
    if (!person() || !person().showNext) return;
    try { S.next = (await api('GET', '/next')).next; } catch (e) { if (!fail(e, true)) S.next = S.next || []; }
}
async function loadMe(quiet) {
    try {
        S.me = await api('GET', '/me'); S.offline = false;
        if (S.me.mustChange) { render(); return; } // PIN temporal: nada más hasta elegir el nuevo (ni foto, ni citas, ni Finanzas)
        await ensurePhoto();
        if (!S.me.person.onboarded && S.view !== 'wizard' && !S.modal) { S.view = 'wizard'; S.wiz = { step: 1 }; }
    } catch (e) {
        if (e.code === 'UNAUTHENTICATED') { endSession(T('sessionEnded')); return; }
        if (e.code === 'DEMO_EXPIRED') { endSession(T('dm_expired')); return; }
        if (!S.me) { S.offline = true; render(); return; }
        if (!quiet) toast(errText(e));
        return;
    }
    render();
    if (S.me) { loadLegal(); loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); }); if (dt) dt.prefetch(); if (fin) fin.afterMe(); if (sp) sp.afterMe(); if (cn) cn.afterMe(); if (inv) inv.afterMe(); if (nt) nt.afterMe(); if (cl) cl.afterMe(); if (trn) trn.afterMe(); if (chk) chk.afterMe(); if (mlib) mlib.afterMe(); if (tp) tp.afterMe(); if (fr) fr.afterMe(); if (actv) actv.afterMe(); if (lk) lk.afterMe(); if (pu) pu.afterMe(); if (hp) hp.afterMe(); }
}
// Guarda un cambio de la cuenta: se ve al instante y el servidor lo valida; si lo rechaza, se vuelve a lo que tiene guardado. Los cambios se mandan en orden.
let saving = Promise.resolve();
function saveProfile(patch) {
    const p = person(); if (!p) return Promise.resolve(false);
    Object.assign(p, patch); render();
    saving = saving.then(async () => {
        try { S.me = await api('PUT', '/me', patch); await ensurePhoto(); render(); return true; } catch (e) {
            if (!fail(e)) { try { S.me = await api('GET', '/me'); } catch { /* se queda lo que se ve */ } render(); }
            return false;
        }
    });
    return saving;
}

// ---------- foto: se recorta cuadrada en el aparato (512 px) y el servidor la revisa otra vez ----------
const fileInput = (capture) => { const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*'; if (capture) el.setAttribute('capture', 'user'); el.hidden = true; el.addEventListener('change', () => { const f = el.files && el.files[0]; el.value = ''; if (f) startCrop(f); }); document.body.appendChild(el); return el; };
let pickInput = null; let takeInput = null;
function startCrop(file) {
    if (!/^image\//.test(file.type || '')) { toast(T('e_PHOTO')); return; }
    const fr = new FileReader();
    fr.onload = () => { const img = new Image(); img.onload = () => initCrop(img); img.onerror = () => toast(T('e_PHOTO')); img.src = fr.result; }; // data: (la página no deja blob:)
    fr.onerror = () => toast(T('e_PHOTO'));
    fr.readAsDataURL(file);
}
function initCrop(img) {
    const V = 260; const min = Math.max(V / img.naturalWidth, V / img.naturalHeight);
    S.crop = { img, V, min, z: 1, ox: (V - img.naturalWidth * min) / 2, oy: (V - img.naturalHeight * min) / 2 };
    S.modal = { type: 'crop' }; render();
}
function clampCrop(c) { const s = c.min * c.z; c.ox = Math.min(0, Math.max(c.V - c.img.naturalWidth * s, c.ox)); c.oy = Math.min(0, Math.max(c.V - c.img.naturalHeight * s, c.oy)); }
function drawCrop() {
    const cv = document.getElementById('mi-crop'); const c = S.crop;
    if (!cv || !c) return;
    clampCrop(c);
    const ctx = cv.getContext('2d'); const s = c.min * c.z;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.V, c.V);
    ctx.drawImage(c.img, c.ox, c.oy, c.img.naturalWidth * s, c.img.naturalHeight * s);
}
function cropDataUrl() {
    const c = S.crop; const out = document.createElement('canvas'); out.width = 512; out.height = 512;
    const ctx = out.getContext('2d'); const s = c.min * c.z;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 512, 512);
    ctx.drawImage(c.img, -c.ox / s, -c.oy / s, c.V / s, c.V / s, 0, 0, 512, 512);
    return out.toDataURL('image/jpeg', 0.88);
}
let drag = null;
root.addEventListener('pointerdown', (event) => { if (event.target.id !== 'mi-crop' || !S.crop) return; drag = { x: event.clientX, y: event.clientY, ox: S.crop.ox, oy: S.crop.oy }; event.target.setPointerCapture(event.pointerId); });
root.addEventListener('pointermove', (event) => { if (!drag || !S.crop) return; S.crop.ox = drag.ox + (event.clientX - drag.x); S.crop.oy = drag.oy + (event.clientY - drag.y); drawCrop(); });
const endDrag = () => { drag = null; };
root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
async function cropUse() {
    const go = document.getElementById('mi-crop-go'); const err = document.getElementById('mi-crop-err');
    if (go) go.disabled = true;
    const image = cropDataUrl();
    try {
        S.me = await api('PUT', '/photo', { image });
        S.photo = image; S.photoVer = S.me.person.photoVersion; S.modal = null; S.crop = null; render(); toast(T('photoSaved'));
    } catch (e) { if (go) go.disabled = false; if (!fail(e, true) && err) { err.textContent = errText(e); err.hidden = false; } }
}
// La lista de guardadas se pide al abrir Editar perfil y otra vez cada vez que cambia la foto de la persona (recortar, avatar, usar una guardada, quitar): se compara con la versión de la foto
async function loadPhotos() {
    const p = person();
    if (!p || S.photosBusy) return;
    const ver = p.photoVersion || '';
    S.photosBusy = true;
    try { const out = await api('GET', '/photos'); S.photos = { list: Array.isArray(out.photos) ? out.photos : [], max: Number(out.max) || 6 }; S.photosErr = false; }
    catch (e) { if (fail(e, true)) { S.photosBusy = false; return; } S.photosErr = true; }
    S.photosVer = ver; S.photosBusy = false;
    if (S.token && S.me && S.view === (pf ? 'me-pf-basic' : 'me-profile') && (!S.modal || S.modal.type === 'ph-list') && !S.crop && !isTyping()) render();
}
function syncPhotos() {
    const p = person();
    if (!p || S.photosBusy) return;
    if (S.photosVer === (p.photoVersion || '') && (S.photos || S.photosErr)) return;
    loadPhotos();
}
async function savedUse(id) {
    try {
        S.me = await api('POST', `/photos/${encodeURIComponent(id)}/use`);
        if (S.photos) S.photos.list.forEach((x) => { x.inUse = String(x.id) === String(id); });
        S.photoVer = ''; S.photosVer = null; S.modal = null;
        await ensurePhoto(); render(); toast(T('phUsed'));
    } catch (e) { if (!fail(e, true)) { S.modal = null; S.photosVer = null; render(); toast(errText(e)); } }
}
async function savedDelete(id) {
    try {
        await api('DELETE', `/photos/${encodeURIComponent(id)}`);
        if (S.photos) S.photos.list = S.photos.list.filter((x) => String(x.id) !== String(id));
        S.modal = { type: 'ph-list' }; render(); toast(T('phDeleted'));
    } catch (e) { if (!fail(e, true)) { S.modal = null; S.photosVer = null; render(); toast(errText(e)); } }
}
async function photoRemove() {
    try { S.me = await api('DELETE', '/photo'); S.photo = ''; S.photoVer = ''; render(); toast(T('photoRemoved')); } catch (e) { fail(e); }
}

// ---------- acciones ----------
// La copia que la página guarda de /me, a partir de una respuesta que ya trae el cuerpo completo (entrar, crear cuenta, agregar un negocio): se quita solo lo que no es de /me
function meFrom(out) { const me = Object.assign({}, out); delete me.token; delete me.link; delete me.already; return me; }
// Ya hay una sesión (entró con celular y PIN, o abrió una demo): la página se pone a su nombre y arranca los servicios
async function enterSession(out, first) { // first: pantalla con la que entra (la bienvenida de quien llegó invitada)
    S.authDraft = null; // ya entró: lo escrito en el formulario se olvida (el PIN no se queda en la página)
    S.token = out.token; store.set('session', out.token);
    S.me = meFrom(out); S.me.mustChange = !!out.mustChange; // TODO lo que dice el servidor (ícono, avisos, Aprender, bloqueo…), no solo unos campos: en la app instalada se entra por aquí
    S.tab = 'home'; S.view = first || (out.person.onboarded ? '' : 'wizard'); S.wiz = { step: 1 }; S.next = null;
    if (S.me.mustChange) { render(); return; } // entró con el PIN temporal: primero elige el nuevo
    await ensurePhoto(); render(); loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); }); if (dt) dt.prefetch(); if (fin) fin.afterMe(); if (sp) sp.afterMe(); if (cn) cn.afterMe(); if (inv) inv.afterMe(); if (nt) nt.afterMe(); if (cl) cl.afterMe(); if (trn) trn.afterMe(); if (chk) chk.afterMe(); if (mlib) mlib.afterMe(); if (tp) tp.afterMe(); if (fr) fr.afterMe(); if (actv) actv.afterMe(); if (lk) lk.afterMe(); if (pu) pu.afterMe(); if (hp) hp.afterMe();
}
async function submitAuth(form) {
    const reg = S.authMode === 'register';
    const err = document.getElementById('mi-auth-err'); const go = document.getElementById('mi-auth-go');
    let phone = form.phone.value;
    if (ph) { const r = ph.resolve('auth', form.phone.value); if (!r.ok) { err.textContent = r.message; err.hidden = false; return; } phone = r.phone; } // el número solo con los dígitos de su país; el servidor lo vuelve a revisar
    const body = { phone, pin: form.pin.value };
    if (reg && amg) body.invite = amg.registerCode();
    if (reg) body.name = form.name.value; else body.sessionPrompt = true; // «Entrar»: esta pantalla sabe enseñar «Ya tienes Umbral abierto en otro aparato»
    err.hidden = true; go.disabled = true;
    try {
        const out = await api('POST', reg ? '/register' : '/login', body);
        const invited = !!(amg && reg && amg.welcomeAfterRegister()); // llegó con el enlace de alguien: en vez del asistente, «¿Qué quieres resolver primero?»
        if (amg && !reg) amg.forget();
        await enterSession(out, invited ? 'amg-welcome' : '');
        if (invited) saveProfile({ onboarded: true });
    } catch (e) {
        go.disabled = false;
        if (e.code === 'SESSION_EXISTS') { askSession(body, e.other); return; }
        err.textContent = errText(e); err.hidden = false;
    }
}
// SESIÓN ÚNICA (Daniel, 2026-12-22: «pida el cambio de sesión como la app1»): el servidor ya comprobó celular y PIN y dice que hay otra sesión abierta. El aviso pregunta «¿continuar aquí?»: «Continuar aquí» repite el inicio de sesión
// confirmando (replaceSession: true) y cierra la otra; «Cancelar» no entra ni toca la otra. El celular y el PIN esperan SOLO aquí, en la memoria de la página (nunca en S ni en el aparato), y se borran al decidir.
let askBody = null;
function askSession(body, other) { askBody = body; S.sessionAsk = { other: other && typeof other === 'object' ? other : {} }; render(); }
function agoText(iso) {
    const t = Date.parse(iso); if (!Number.isFinite(t)) return '';
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 2) return T('sesAgoNow');
    if (m < 60) return T('sesAgoMin', { n: m });
    const h = Math.round(m / 60); if (h < 24) return T('sesAgoHour', { n: h });
    const d = Math.round(h / 24); return d <= 1 ? T('sesAgoDay1') : T('sesAgoDays', { n: d });
}
function sessionAskView() {
    const o = (S.sessionAsk && S.sessionAsk.other) || {};
    const device = o.browser && o.os ? T('sesDeviceOn', { browser: o.browser, os: o.os }) : (o.browser || o.os || T('sesDevice'));
    const when = agoText(o.lastSeenAt);
    const phone = aSvg('<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>');
    return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-ses-ask" role="alertdialog" aria-modal="true" aria-labelledby="mi-ses-h" aria-describedby="mi-ses-b"><h2 id="mi-ses-h"><span class="mi-ses-ic" aria-hidden="true">${phone}</span>${esc(T('sesAskTitle'))}</h2>
        <ul class="mi-ses-facts"><li>${esc(T('sesAskDevice', { device }))}</li>${when ? `<li>${esc(T('sesAskLast', { when }))}</li>` : ''}</ul>
        <p class="mi-muted" id="mi-ses-b" style="margin:0">${esc(T('sesAskBody'))}</p><p class="mi-err" id="mi-ses-err" role="alert" hidden></p>
        <div class="row"><button type="button" class="mi-btn ghost" data-act="ses-cancel">${esc(T('sesAskCancel'))}</button><button type="button" class="mi-btn" data-act="ses-here" id="mi-ses-here">${esc(T('sesAskHere'))}</button></div></div></div>`;
}
function sessionAskCancel() {
    askBody = null; S.sessionAsk = null; authDraft().pin = ''; render(); // no entra y la otra sesión no se toca; el PIN escrito se olvida
}
async function sessionAskHere(button) {
    if (!askBody) { S.sessionAsk = null; render(); return; }
    button.disabled = true;
    const popup = document.getElementById('mi-ses-err');
    try {
        const out = await api('POST', '/login', Object.assign({}, askBody, { replaceSession: true }));
        askBody = null; S.sessionAsk = null;
        await enterSession(out);
    } catch (e) {
        button.disabled = false;
        if ((e.code === 'OFFLINE' || e.code === 'RATE_LIMIT') && popup) { popup.textContent = errText(e); popup.hidden = false; return; } // sin conexión o demasiados intentos: el aviso se queda para volver a tocar
        askBody = null; S.sessionAsk = null; render(); // PIN cambiado, cuenta bloqueada…: se cierra el aviso y el motivo se ve en el formulario
        const err = document.getElementById('mi-auth-err'); if (err) { err.textContent = errText(e); err.hidden = false; }
    }
}
// SESIÓN ÚNICA: mientras la app se ve se pregunta cada minuto si esta sesión sigue valiendo (otro aparato pudo entrar con la cuenta); al volver a la app también. La consulta no cuenta como actividad ni renueva nada.
async function checkSession() {
    if (document.hidden || !S.token || !S.me || S.me.demo) return;
    try { await api('GET', '/session-status'); } catch (e) { if (e && e.code === 'UNAUTHENTICATED') fail(e, true); } // sin conexión o bloqueada: nada que hacer (el bloqueo ya enseña «Pon tu PIN»)
}
setInterval(checkSession, 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSession(); });
// El PIN nuevo tras entrar con el temporal: se escribe dos veces; el servidor lo vuelve a revisar, cierra los otros aparatos y deja entrar
async function savePin() {
    const err = document.getElementById('mi-pin-err'); const go = document.getElementById('mi-pin-go');
    const a = document.getElementById('mi-newpin').value; const b = document.getElementById('mi-newpin2').value;
    err.hidden = true;
    if (!/^\d{4,6}$/.test(a)) { err.textContent = T('e_PIN'); err.hidden = false; return; }
    if (a !== b) { err.textContent = T('e_PIN_MISMATCH'); err.hidden = false; return; }
    go.disabled = true;
    try {
        S.me = await api('POST', '/pin', { newPin: a });
        S.view = S.me.person.onboarded ? '' : 'wizard'; S.wiz = { step: 1 }; S.tab = 'home';
        await ensurePhoto(); render(); toast(T('pinSaved'));
        loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); }); if (dt) dt.prefetch(); if (fin) fin.afterMe(); if (sp) sp.afterMe(); if (cn) cn.afterMe(); if (inv) inv.afterMe(); if (nt) nt.afterMe(); if (cl) cl.afterMe(); if (trn) trn.afterMe(); if (chk) chk.afterMe(); if (mlib) mlib.afterMe(); if (tp) tp.afterMe(); if (fr) fr.afterMe(); if (actv) actv.afterMe(); if (lk) lk.afterMe(); if (pu) pu.afterMe(); if (hp) hp.afterMe();
    } catch (e) { go.disabled = false; if (e.code === 'UNAUTHENTICATED') { endSession(T('sessionEnded')); return; } err.textContent = errText(e); err.hidden = false; }
}
async function addLink(code, pin) {
    S.add = { code, pin, error: '', busy: true }; render();
    try {
        const out = await api('POST', '/links', { code, pin });
        S.me = meFrom(out); // «finance» cambia si el negocio que se agrega ofrece Finanzas; lo demás (ícono, avisos, Aprender…) se conserva
        S.add = { code: '', pin: '', error: '', busy: false }; S.addOpen = false; // el negocio ya quedó en la lista: «Agregar un negocio» se pliega otra vez
        toast(out.already ? T('alreadyAdded') : T('added', { name: out.link.name }));
        S.next = null; render(); loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); });
        if (al) al.afterLinks(); // «Mis aliados» se vuelve a leer con el negocio nuevo
    } catch (e) {
        if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded'));
        S.add = { code, pin, error: errText(e), busy: false }; render();
        const field = document.getElementById('mi-add-pin'); if (field) { field.focus(); field.scrollIntoView({ block: 'center' }); }
    }
}
async function openService(id, svcId, staffId, offerId) {
    try {
        const out = await api('POST', `/links/${encodeURIComponent(id)}/open`);
        const m = /^\/n\/([A-Za-z0-9_-]{22})$/.exec(out.url || '');
        if (!m) throw { code: 'ERROR' };
        // la app del negocio guarda su sesión con esta misma forma: al abrirla ya está adentro
        try { localStorage.setItem(`ec.${m[1]}.session`, JSON.stringify({ token: out.session.token, name: out.session.name, phone: out.session.phone })); } catch { /* sin almacenamiento: tendrá que entrar con su PIN */ }
        // la marca de «vengo de Mi cartera» (solo de esta pestaña): la app del negocio enseña su botón «Mi cartera» para volver. Entrando por el QR no existe.
        try { window.sessionStorage.setItem('ec.fromMi', '1'); } catch { /* sin almacenamiento de sesión: simplemente no sale el botón */ }
        // «Pedir» / «Pedir de nuevo» desde Aliados: la app del negocio abre el agendado con este servicio ya escogido (marca «<clave>:<servicio>[:<quién atiende>]», solo de esta pestaña); «Pedir con esta oferta» agrega «:<quién atiende o 0>:<oferta>»
        const staffPart = Number.isInteger(staffId) && staffId > 0 ? staffId : 0; const offerPart = Number.isInteger(offerId) && offerId > 0 ? `:${staffPart}:${offerId}` : (staffPart ? `:${staffPart}` : '');
        if (Number.isInteger(svcId) && svcId > 0) { try { window.sessionStorage.setItem('ec.pick', `${m[1]}:${svcId}${offerPart}`); } catch { /* sin almacenamiento de sesión: se abre el negocio sin servicio escogido */ } }
        window.location.href = out.url;
    } catch (e) { if (Number.isInteger(svcId)) throw e; /* desde Aliados el error lo enseña su hoja */ fail(e); }
}
// «Ver como cliente» (Servicios › Mi negocio): el servidor vuelve a comprobar que el negocio es del dueño y solo devuelve la dirección pública de su página de cliente. La página se pone en modo «solo mirar» con la marca
// de esta pestaña (sessionStorage 'ec.preview' = la clave de ESE negocio): no se guarda ninguna sesión de cliente, no se manda nada con sesión y todo lo que se ve de citas es de ejemplo.
async function viewAsClient(id) {
    try {
        const out = await api('POST', `/owned/${encodeURIComponent(id)}/preview`);
        if (!/^\/n\/[A-Za-z0-9_-]{22}$/.test(out.url || '')) throw { code: 'ERROR' };
        try { window.sessionStorage.setItem('ec.preview', out.url.slice(3)); window.sessionStorage.removeItem('ec.fromMi'); } catch { /* sin almacenamiento de sesión: la página abriría como la ve cualquiera, con su acceso normal */ throw { code: 'ERROR' }; }
        window.location.href = out.url;
    } catch (e) { fail(e); }
}
// Aliados › «Videos de mis aliados» / «Ver sus videos»: abre Aprender (ya filtrado por ese negocio si se manda su vínculo) y su «‹» regresa a Aliados
function openLearnFor(linkId) {
    if (!lrn || !lrn.visible()) return;
    S.backTo = 'allies'; lrn.setFilter(linkId || 0); gotoTab('learn'); window.scrollTo(0, 0);
}
// «Pedir» desde Aliados: liga el negocio con el vínculo de siempre (sin PIN si el negocio todavía no tiene ese celular) y deja la lista de Servicios al día; si falla, el error lo enseña la hoja de Aliados
async function linkOnly(code) {
    const out = await api('POST', '/links', { code });
    S.me = meFrom(out); S.next = null;
    return out;
}
// «Agregarlo con mi PIN»: Servicios con «Agregar un negocio» abierto y el código ya escrito (ahí se pide el PIN que la persona usaba en ese negocio)
function goAdd(code) {
    S.add = { code, pin: '', error: '', busy: false }; S.addOpen = true; gotoTab('allies');
    setTimeout(() => { const f = document.getElementById('mi-add-pin'); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } }, 60); // el cursor queda en el PIN, que es lo que falta
}
async function removeLink(id) {
    S.modal = null;
    try { S.me = await api('DELETE', `/links/${encodeURIComponent(id)}`); S.next = null; toast(T('removed')); if (al) al.afterLinks(); render(); loadNext().then(() => { if (S.tab === 'home' && !S.view) render(); }); } catch (e) { fail(e); render(); }
}
async function deleteAccount() {
    const err = document.getElementById('mi-del-err'); err.hidden = true;
    try { await api('DELETE', '/me', { pin: document.getElementById('mi-del-pin').value }); S.modal = null; if (fin) fin.purgeLocal(); if (inv) inv.purgeLocal(); if (nt) nt.purgeLocal(); if (cl) cl.purgeLocal(); if (trn) trn.purgeLocal(); if (chk) chk.purgeLocal(); if (tp) tp.purgeLocal(); if (fr) fr.purgeLocal(); endSession(T('deleted')); } catch (e) { if (e.code === 'UNAUTHENTICATED') return endSession(T('sessionEnded')); err.textContent = errText(e); err.hidden = false; }
}
// Cerrar sesión: si hay movimientos de Finanzas sin enviar se avisa ANTES (se perderían) y se puede cancelar; al salir, lo de Finanzas guardado en este aparato se borra
async function logout(confirmed) {
    if (demo && demo.isDemo()) { await demo.leave(); return; } // en una demo «Cerrar sesión» es «Salir de la demo»: se borra todo
    const invPending = inv ? inv.pendingCount() : 0;
    const pending = fin ? fin.pendingCount() : 0;
    const ntPending = nt ? nt.pendingCount() : 0;
    const clPending = cl ? cl.pendingCount() : 0;
    if (clPending && !confirmed) { S.modal = { type: 'cal-logout', n: clPending }; render(); return; } // Calendario: los eventos escritos sin internet y todavía sin enviar se perderían
    if (ntPending && !confirmed) { S.modal = { type: 'nt-logout', n: ntPending }; render(); return; } // Notas: lo escrito sin internet y todavía sin enviar se perdería
    if (invPending && !confirmed) { S.modal = { type: 'inv-logout', n: invPending + pending }; render(); return; } // el aviso de Facturas cuenta también lo de Finanzas
    if (pending && !confirmed) { S.modal = { type: 'fin-logout', n: pending }; render(); return; }
    S.modal = null;
    try { await api('POST', '/logout'); } catch { /* sin conexión: igual se sale de este aparato */ }
    endSession(T('loggedOut'), { purge: true });
}
function moveLink(id, delta) {
    const ids = orderedLinks().map((l) => l.id); const i = ids.indexOf(Number(id)); const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    saveProfile({ order: ids });
}
function toggleHidden(id, hide) {
    const set = new Set(person().hidden); if (hide) set.add(Number(id)); else set.delete(Number(id));
    saveProfile({ hidden: Array.from(set) });
}
// el asistente guarda lo de cada paso al avanzar; «Saltar» y «Terminar» lo dan por visto
async function wizardLeave() { S.view = ''; S.tab = 'home'; await saveProfile({ onboarded: true }); if (hp) hp.afterMe(); /* ahora sí: «Conocer la app» sale sola, una vez */ }

// ir a una pestaña (o a Aprender / Oportunidades, que se abren desde «Servicios»): lo mismo que hacía la barra de abajo
function gotoTab(tab, keep) {
    if (adv && tab === 'opp') adv.reset();
    if (ln && tab === 'opp') ln.reset();
    S.tab = tab; S.view = S.view === 'wizard' ? 'wizard' : ''; S.secOpen = false; render();
    if (tab === 'news') window.scrollTo(0, 0); // Novedades siempre se abre arriba, donde está «Hoy» (Daniel, 2026-12-20)
    if (S.tab === 'me' && pf) pf.enter(); // lo que falta del perfil de cada servicio sale con «Falta» (se lee en voz baja)
    if (S.tab === 'me') loadLegal(); // ¿SGN ya publicó el Aviso de privacidad y los Términos? (el bloque solo sale si sí)
    if (S.tab === 'opp' && opp && opp.visible()) opp.enter(); // (con solo Préstamos abierto, Inversiones no se pide)
    if (S.tab === 'learn' && lrn) lrn.enter();
    if (S.tab === 'act' && actv) actv.enter();
    if (S.tab === 'allies' && al) { al.enter(keep); if (dt) dt.enter(); } // (y las fechas especiales de cada aliado, que vienen en la hoja de «hoy»)
    if ((S.tab === 'services' || S.tab === 'home' || S.tab === 'news' || S.tab === 'act' || S.tab === 'me') && dt) dt.enter(); // ¿qué día es hoy? (festivo de México, fecha de SGN o normal) y, en Novedades, la lista de próximas
    if (S.tab === 'home') loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); });
}
root.addEventListener('click', async (event) => {
    const el = event.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act; const v = el.dataset.value;
    if (el.dataset.from === 'bell' && S.view === 'notices') S.view = S.noticesFrom || ''; // un botón de un aviso: la campana se cierra y sigue el camino de siempre
    if (rpt && /^rpx-/.test(act)) { rpt.click(act, el); return; }
    // con el reporte abierto, cualquier botón que lleve a otro lado lo cierra (la ayuda, el soporte y «cerrar ventana» no)
    if (rpt && rpt.active() && !/^(hlp|sup|pu|lk|upd)-|^modal-close$/.test(act)) { rpt.drop(); render(); }
    if (sn && /^svcnav-/.test(act)) { await sn.click(act, el); return; }
    if (sp && /^sp-/.test(act)) { await sp.click(act, el); return; }
    if (fin && /^fin-/.test(act)) { await fin.click(act, el); return; }
    if (buy && /^buy-/.test(act)) { await buy.click(act, el); return; }
    if (opp && /^opp-/.test(act)) { await opp.click(act, el); return; }
    if (adv && /^adv-/.test(act)) { if (ln && act === 'adv-section') ln.reset(); await adv.click(act, el); return; }
    if (ln && /^ln-/.test(act)) { if (act === 'ln-section' && adv) adv.reset(); await ln.click(act, el); return; }
    if (inv && /^inv-/.test(act)) { await inv.click(act, el); return; }
    if (pf && /^pf-/.test(act)) { await pf.click(act, el); return; }
    if (nt && /^nt-/.test(act)) { await nt.click(act, el); return; }
    if (cl && /^cal-/.test(act)) { await cl.click(act, el); return; }
    if (chk && /^chk-/.test(act)) { await chk.click(act, el); return; }
    if (trn && /^tr-/.test(act)) { await trn.click(act, el); return; }
    if (tp && /^tp-/.test(act)) { await tp.click(act, el); return; }
    if (fr && /^fr-/.test(act)) { await fr.click(act, el); return; }
    if (mkt && /^(mk|mkt)-/.test(act)) { await mkt.click(act, el); return; }
    if (mlib && /^lib-/.test(act)) { await mlib.click(act, el); return; }
    if (cn && /^conn-/.test(act)) { await cn.click(act, el); return; }
    if (lrn && /^learn-/.test(act)) { await lrn.click(act, el); return; }
    if (vf && /^vf-/.test(act)) { await vf.click(act, el); return; }
    if (demo && /^demo-/.test(act)) { await demo.click(act, el); return; }
    if (ico && /^ico-/.test(act)) { await ico.click(act, el); return; }
    if (look && /^look-/.test(act)) { await look.click(act, el); return; }
    if (prr && /^prr-/.test(act)) { await prr.click(act, el); return; }
    if (actv && /^act-/.test(act)) { await actv.click(act, el); return; }
    if (al && /^al-/.test(act)) { await al.click(act, el); return; }
    if (lk && /^lk-/.test(act)) { await lk.click(act, el); return; }
    if (pu && /^pu-/.test(act)) { await pu.click(act, el); return; }
    if (hp && /^hlp-/.test(act)) { await hp.click(act, el); return; }
    if (sup && /^sup-/.test(act)) { await sup.click(act, el); return; }
    if (upd && /^upd-/.test(act)) { upd.click(act, el); return; }
    if (priv && /^pv-/.test(act)) { if (act === 'pv-data') priv.openData(); else await priv.click(act, el); return; }
    if (um && /^um-/.test(act)) { await um.click(act, el); return; }
    if (soon && /^soon-/.test(act)) { await soon.click(act, el); return; }
    if (dt && /^dt-/.test(act)) { await dt.click(act, el); return; }
    if (home && /^home-/.test(act)) { await home.click(act, el); return; }
    if (pay && /^pay-/.test(act)) { pay.click(act, el); return; }
    if (av && /^av-/.test(act)) { await av.click(act, el); return; }
    if (amg && /^amg-/.test(act)) { await amg.click(act, el); return; }
    switch (act) {
        case 'auth-mode': S.authMode = el.dataset.mode; render(); break;
        case 'lang': lang = el.dataset.lang; store.set('lang', lang); render(); if (dt) dt.langChanged(); break; // los textos de las fechas vienen del servidor: se piden otra vez en el idioma nuevo
        case 'tab': if (el.dataset.openAdd) S.addOpen = true; /* «Agregar mi primer servicio» de Inicio: llega con el formulario ya abierto */ if (el.dataset.tab === 'home' && el.classList.contains('mi-tab') && home && home.toRing) { home.toRing(); window.scrollTo(0, 0); } /* tocar «Inicio» en la barra de abajo: de vuelta al resumen y con los datos al día (Daniel, 2026-12-21) */ gotoTab(el.dataset.tab); if (el.dataset.openAdd) focusAdd(); break;
        case 'svc-open': { // «Inversiones», «Préstamos» y «Adelanto de quincena» abren cada uno su propia pantalla (por dentro comparten la pestaña 'opp'); Aprender, la suya
            S.backTo = S.tab === 'home' ? 'home' : S.tab === 'allies' ? 'allies' : 'services';
            const svc = el.dataset.svc;
            gotoTab(svc === 'opp' || svc === 'loan' || svc === 'adv' ? 'opp' : 'learn');
            if (svc === 'loan' && ln && ln.visible()) await ln.click('ln-section', el);
            if (svc === 'adv' && adv && adv.visible()) await adv.click('adv-section', { dataset: { id: 'adv' } });
            window.scrollTo(0, 0); break;
        }
        case 'svc-consent': S.backTo = 'services'; if (fin) fin.open(); window.scrollTo(0, 0); break; // Plan Equipo sin el aviso de privacidad de Finanzas: se abre solo para aceptarlo
        case 'svc-back': gotoTab(S.backTo === 'home' ? 'home' : S.backTo === 'allies' ? 'allies' : 'services', true); window.scrollTo(0, 0); break;
        case 'bell': if (S.view === 'notices') { S.view = S.noticesFrom || ''; render(); break; } S.noticesFrom = S.view; S.view = 'notices'; S.notices = { list: null, error: '' }; S.modal = null; render(); window.scrollTo(0, 0); loadNotices(); break;
        case 'notices-back': S.view = S.noticesFrom || ''; render(); window.scrollTo(0, 0); break;
        case 'notices-retry': S.notices = { list: null, error: '' }; render(); loadNotices(); break;
        case 'notices-read': readAllNotices(); break;
        case 'sec-pin-open': S.secOpen = true; render(); { const f = document.getElementById('mi-pinchg-cur'); if (f) f.focus(); } break;
        case 'sec-pin-cancel': S.secOpen = false; render(); break;
        case 'ses-here': sessionAskHere(el); break;
        case 'ses-cancel': sessionAskCancel(); break;
        case 'help-recover': S.afterLogout = 'forgot'; await logout(false); break;
        case 'personalize': openMe('me-look'); break; // «Personalizar mi app» de la guía de Inicio abre Cuenta › Apariencia
        case 'me-open': openMe(el.dataset.view); break;
        case 'me-back': if (S.view === 'me-data' && S.meBackTo) { openMe(S.meBackTo); break; } S.view = ''; S.tab = 'me'; S.secOpen = false; render(); window.scrollTo(0, 0); break;
        case 'notif-retry': S.prefs = null; render(); loadPrefs(); break;
        case 'invite': if (amg) openMe('me-invite'); break;
        case 'pick-greeting': saveProfile({ greeting: v }); break;
        case 'pick-accent': saveProfile({ accent: v }); break;
        case 'pick-theme': saveProfile({ theme: v }); break;
        case 'pick-size': saveProfile({ size: v }); break;
        case 'photo-pick': (pickInput = pickInput || fileInput(false)).click(); break;
        case 'photo-take': (takeInput = takeInput || fileInput(true)).click(); break;
        case 'photo-remove': await photoRemove(); break;
        case 'photos-open': S.modal = { type: 'ph-list' }; render(); break;
        case 'photo-saved': S.modal = { type: 'ph-saved', id: el.dataset.id, confirm: false }; render(); break;
        case 'photo-saved-ask': if (S.modal && S.modal.type === 'ph-saved') { S.modal.confirm = true; render(); } break;
        case 'photo-saved-back': if (S.modal && S.modal.type === 'ph-saved') { S.modal.confirm = false; render(); } break;
        case 'photo-saved-use': await savedUse(el.dataset.id); break;
        case 'photo-saved-delete': await savedDelete(el.dataset.id); break;
        case 'photos-retry': S.photosErr = false; S.photosVer = null; syncPhotos(); render(); break;
        case 'crop-use': await cropUse(); break;
        case 'crop-cancel': S.modal = null; S.crop = null; render(); break;
        case 'wiz-next': { if (S.wiz.step === 2) { const name = document.getElementById('mi-f-name'); if (name && !name.value.trim()) { toast(T('e_NAME')); return; } } S.wiz.step = Math.min(3, S.wiz.step + 1); render(); break; }
        case 'wiz-back': S.wiz.step = Math.max(1, S.wiz.step - 1); render(); break;
        case 'wiz-skip': case 'wiz-done': await wizardLeave(); break;
        case 'open': await openService(el.dataset.id); break;
        case 'add-toggle': S.addOpen = !S.addOpen; render(); if (S.addOpen) { const f = document.getElementById('mi-add-code'); if (f) f.focus({ preventScroll: true }); } break;
        case 'owned-preview': await viewAsClient(el.dataset.id); break;
        case 'hide-toggle': toggleHidden(el.dataset.id, !person().hidden.includes(Number(el.dataset.id))); break;
        case 'ap-tab': S.lookTab = el.dataset.tab; render(); break;
        case 'move-up': moveLink(el.dataset.id, -1); break;
        case 'move-down': moveLink(el.dataset.id, 1); break;
        case 'remove-ask': { const l = S.me.links.find((x) => String(x.id) === el.dataset.id); S.modal = { type: 'remove', id: el.dataset.id, name: l ? l.name : '' }; render(); break; }
        case 'remove-do': await removeLink(el.dataset.id); break;
        case 'delete-ask': S.modal = { type: 'delete' }; render(); break;
        case 'modal-close': S.modal = null; render(); break;
        case 'ios-safari': iosOpenSafari(); break; // recuadro del iPhone: abre la app en Safari para volver a agregarla
        case 'ios-copy': { if (S.linkP) await S.linkP; const u = ownUrl(); copyText(u).then((ok) => toast(ok ? T('ac_ios_copied') : T('ac_ios_manual', { url: u }))); break; }
        case 'app-update': window.location.reload(); break;
        case 'logout': await logout(false); break;
        case 'legal-accept': await legalAccept(); break; // «Antes de continuar»: guarda la aceptación
        case 'legal-read': case 'legal-box': break; // «Leer» abre el texto en otra pestaña; la casilla se marca en el evento change
        case 'reload': S.offline = false; render(); await loadMe(false); break;
        case 'install': if (S.installEvent) { S.installEvent.prompt(); try { await S.installEvent.userChoice; } catch { /* la persona decide */ } S.installEvent = null; render(); } break;
        default: break;
    }
});
root.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'mi-auth-form') submitAuth(event.target);
    else if (event.target.id === 'mi-del-form') deleteAccount();
    else if (event.target.id === 'mi-pin-form') savePin();
    else if (event.target.id === 'mi-pinchg-form') changePin();
    else if (event.target.id === 'mi-add-form') addLink(document.getElementById('mi-add-code').value, document.getElementById('mi-add-pin').value);
    else if (sp && /^mi-sp-/.test(event.target.id)) sp.submit(event.target);
    else if (fin && /^mi-fin-/.test(event.target.id)) fin.submit(event.target);
    else if (buy && /^mi-buy-/.test(event.target.id)) buy.submit(event.target);
    else if (home && /^mi-sh-/.test(event.target.id)) home.submit(event.target); // «Guardar» de la hoja de Inicio
    else if (opp && /^mi-opp-/.test(event.target.id)) opp.submit(event.target);
    else if (adv && /^mi-adv-/.test(event.target.id)) adv.submit(event.target);
    else if (ln && /^mi-ln-/.test(event.target.id)) ln.submit(event.target);
    else if (inv && /^mi-inv-/.test(event.target.id)) inv.submit(event.target);
    else if (pf && /^mi-pf-/.test(event.target.id)) pf.submit(event.target);
    else if (nt && /^mi-nt-/.test(event.target.id)) nt.submit(event.target);
    else if (cl && /^mi-cal-/.test(event.target.id)) cl.submit(event.target);
    else if (trn && /^mi-tr-/.test(event.target.id)) trn.submit(event.target);
    else if (tp && /^mi-tp-/.test(event.target.id)) tp.submit(event.target);
    else if (fr && /^mi-fr-/.test(event.target.id)) fr.submit(event.target);
    else if (mkt && /^mi-mk-/.test(event.target.id)) mkt.submit(event.target);
    else if (mlib && /^mi-lb-/.test(event.target.id)) mlib.submit(event.target);
    else if (chk && /^mi-chk-/.test(event.target.id)) chk.submit(event.target);
    else if (vf && /^mi-vf-/.test(event.target.id)) vf.submit(event.target);
    else if (actv && /^mi-act-/.test(event.target.id)) actv.submit(event.target);
    else if (lk && /^mi-lk-/.test(event.target.id)) lk.submit(event.target);
});
// Al escribir: los números solo aceptan dígitos y lo que se ve (nombre de la app, saludo) cambia al instante sin repintar la pantalla (así no se pierde el cursor)
root.addEventListener('input', (event) => {
    if (home && home.input(event)) return; // el monto de la hoja de Inicio
    if (ph && ph.input(event)) return;
    if (amg && amg.input(event)) return; // el mensaje de la tarjeta-regalo
    if (upd && upd.input(event)) return; // el buscador de Actualizaciones
    if (av && av.input(event)) return; // barras y colores propios del constructor de avatar
    if (sp && sp.input(event)) return;
    if (fin && fin.input(event)) return;
    if (buy && buy.input(event)) return;
    if (opp && opp.input(event)) return;
    if (adv && adv.input(event)) return;
    if (ln && ln.input(event)) return;
    if (inv && inv.input(event)) return;
    if (pf && pf.input(event)) return;
    if (nt && nt.input(event)) return;
    if (cl && cl.input(event)) return;
    if (trn && trn.input(event)) return;
    if (tp && tp.input(event)) return;
    if (fr && fr.input(event)) return;
    if (mkt && mkt.input(event)) return;
    if (mlib && mlib.input(event)) return;
    if (chk && chk.input(event)) return;
    if (cn && cn.input(event)) return;
    if (vf && vf.input(event)) return;
    if (actv && actv.input(event)) return;
    if (al && al.input(event)) return;
    if (lk && lk.input(event)) return;
    if (sup && sup.input(event)) return;
    if (ico && ico.input(event)) return;
    if (um && um.input && um.input(event)) return;
    const t = event.target; const field = t.dataset ? t.dataset.field : '';
    if (t.id === 'mi-pin' || t.id === 'mi-del-pin' || t.id === 'mi-add-pin' || t.id === 'mi-newpin' || t.id === 'mi-newpin2' || t.id === 'mi-pinchg-cur' || t.id === 'mi-pinchg-new' || t.id === 'mi-pinchg-new2') t.value = t.value.replace(/\D+/g, '').slice(0, 6);
    else if (t.id === 'mi-phone') { t.value = t.value.replace(/\D+/g, '').slice(0, 15); authDraft().national = t.value; } // (sin mi-phone.js: solo números, de 8 a 15)
    if (t.id === 'mi-pin' && t.closest && t.closest('#mi-auth-form')) authDraft().pin = t.value; // lo escrito en «Crear cuenta» / «Entrar» se recuerda en la página: cambiar de idioma no lo borra
    else if (t.id === 'mi-name' && t.closest && t.closest('#mi-auth-form')) authDraft().name = t.value;
    if (t.id === 'mi-zoom' && S.crop) { const c = S.crop; const s0 = c.min * c.z; const cx = (c.V / 2 - c.ox) / s0; const cy = (c.V / 2 - c.oy) / s0; c.z = Number(t.value); const s1 = c.min * c.z; c.ox = c.V / 2 - cx * s1; c.oy = c.V / 2 - cy * s1; drawCrop(); return; }
    if (field === 'addCode') S.add.code = t.value;
    else if (field === 'addPin') S.add.pin = t.value;
    else if (['appName', 'nickname', 'name'].includes(field) && person()) {
        const p = person(); p[field] = field === 'appName' ? (t.value || T('appDefault')) : t.value;
        document.querySelectorAll('[data-bind="appName"]').forEach((n) => { n.textContent = p.appName; });
        document.title = p.appName;
    }
});
// Al terminar de escribir (o marcar) se guarda en la cuenta; el servidor decide si vale
root.addEventListener('change', (event) => {
    if (event.target && event.target.classList && event.target.classList.contains('mi-legal-box')) { // «Antes de continuar»: el botón se enciende cuando están marcadas todas las casillas
        legalTicks[`${event.target.dataset.kind}:${event.target.dataset.version}`] = !!event.target.checked;
        const pending = legalPending(); const ready = pending.length > 0 && pending.every((p) => legalTicks[`${p.kind}:${p.version}`]);
        const go = document.getElementById('mi-legal-go'); const hint = document.getElementById('mi-legal-hint');
        if (go) go.disabled = !ready; if (hint) hint.hidden = ready;
        return;
    }
    if (ph && ph.change(event)) return;
    if (upd && upd.change(event)) return;
    if (sp && sp.change(event)) return;
    if (fin && fin.change(event)) return;
    if (buy && buy.change(event)) return;
    if (opp && opp.change(event)) return;
    if (adv && adv.change(event)) return;
    if (ln && ln.change(event)) return;
    if (av && av.change(event)) return; // barras y colores propios del constructor de avatar (al soltar)
    if (inv && inv.change(event)) return;
    if (pf && pf.change(event)) return;
    if (nt && nt.change(event)) return;
    if (cl && cl.change(event)) return;
    if (trn && trn.change(event)) return;
    if (tp && tp.change(event)) return;
    if (fr && fr.change(event)) return;
    if (mkt && mkt.change(event)) return;
    if (mlib && mlib.change(event)) return;
    if (lrn && lrn.change(event)) return;
    if (actv && actv.change(event)) return;
    if (lk && lk.change(event)) return;
    if (pu && pu.change(event)) return;
    if (hp && hp.change(event)) return;
    if (um && um.change && um.change(event)) return;
    const t = event.target; const field = t.dataset ? t.dataset.field : '';
    if (t.dataset && t.dataset.notif) { saveNotifPref(t.dataset.notif, t.checked); return; } // Cuenta › Notificaciones
    if (t.dataset && t.dataset.linkVisible) { toggleHidden(t.dataset.linkVisible, !t.checked); return; }
    if (!field) return;
    if (t.type === 'checkbox') saveProfile({ [field]: t.checked });
    else if (field === 'name') { if (!t.value.trim()) { toast(T('e_NAME')); loadMe(true); return; } saveProfile({ name: t.value }); }
    else if (field === 'nickname') saveProfile({ nickname: t.value });
    else if (field === 'appName') { saveProfile({ appName: t.value }).then((ok) => { const p = person(); if (ok && p && p.appName !== S.lookName0) { S.lookName0 = p.appName; iosReplaceNote(); } }); } // iPhone: tras cambiar el nombre hay que reponer el ícono
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && S.sessionAsk) { sessionAskCancel(); return; } if (event.key === 'Escape' && S.modal && S.modal.type !== 'crop') { S.modal = null; render(); } });
// «Cuando bajo la pantalla tiembla el encabezado» (Daniel, 2026-12-29, iPhone con el teclado abierto): Safari recorre lo que se ve y la barra se acomodaba un instante tarde en cada movimiento. Como en las apps del teléfono, al jalar la página se guarda el teclado y la barra se queda quieta. En una ventana o en una lista que se desliza sola no se toca.
let dragFrom = null; let kbDragAt = 0;
const scrollsItself = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) return true; } return false; };
if (isIos()) {
    document.addEventListener('touchstart', (event) => {
        const t = event.target; const f = event.touches[0];
        dragFrom = event.touches.length === 1 && isTyping() && t && t.closest && !t.closest('[role="dialog"], .mi-modal-bg') && !scrollsItself(t) ? { x: f.clientX, y: f.clientY } : null;
    }, { passive: true });
    document.addEventListener('touchmove', (event) => {
        if (!dragFrom) return;
        const dx = Math.abs(event.touches[0].clientX - dragFrom.x); const dy = Math.abs(event.touches[0].clientY - dragFrom.y);
        if (dx < 8 && dy < 8) return;
        dragFrom = null;
        if (dy > dx && event.touches.length === 1 && isTyping()) { kbDragAt = Date.now(); document.activeElement.blur(); }
    }, { passive: true });
}
// iPhone: al cerrar un selector (horas, menús) la barra de abajo a veces se queda a media pantalla hasta que se mueve la página; un empujoncito de 1 px la regresa a su lugar
if (isIos()) document.addEventListener('focusout', () => { setTimeout(() => { const a = document.activeElement; if ((a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || Date.now() - kbDragAt < 1500) return; const y = window.scrollY; window.scrollTo(window.scrollX, y + 1); window.scrollTo(window.scrollX, y); }, 250); });
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); S.installEvent = event; if (S.token && S.me && S.tab === 'me' && !S.modal && !S.view) render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); return; } checkVersion(hiddenAt > 0 && Date.now() - hiddenAt >= 30000); });
window.addEventListener('online', () => { checkVersion(false); });
// «El encabezado siempre se debe quedar fijo» (Daniel, 2026-12-26): en el iPhone, al salir el teclado, Safari recorre la parte que se ve y la barra de arriba se iba con ella. Se baja lo mismo que se recorrió, solo mientras se escribe (así nunca queda un hueco con el teclado cerrado); con zoom de dos dedos no se toca.
if (window.visualViewport) {
    const vv = window.visualViewport; const root = document.documentElement;
    const keepTop = () => {
        const off = vv.scale > 1.01 || !isTyping() ? 0 : Math.max(0, Math.round(vv.offsetTop));
        if (off) { root.style.setProperty('--mi-vvt', `${off}px`); root.setAttribute('data-vvt', ''); } else root.removeAttribute('data-vvt');
    };
    vv.addEventListener('resize', keepTop); vv.addEventListener('scroll', keepTop);
    document.addEventListener('focusin', keepTop); document.addEventListener('focusout', keepTop);
}
setInterval(() => { if (!document.hidden) checkVersion(false); }, 5 * 60 * 1000);
// Al volver a la app se lee de nuevo (una cita confirmada o cancelada aparece sin hacer nada)
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token && S.me && !S.me.mustChange && S.view !== 'wizard') refreshBell(); if (!document.hidden && S.token && S.me && !S.me.mustChange && (S.tab === 'services' || S.tab === 'allies' || S.tab === 'home' || S.tab === 'news') && dt) dt.enter(); if (!document.hidden && S.token && S.me && !S.modal && !S.view && S.tab === 'home') loadNext().then(() => { if (S.tab === 'home' && !S.view && !S.modal) render(); }); });

async function boot() {
    S.loading = false;
    try { window.sessionStorage.removeItem('ec.fromMi'); } catch { /* sin almacenamiento de sesión: nada que quitar */ } // ya volvió a Mi cartera: la marca de «vengo de aquí» se quita
    try {
        if (S.token) await loadMe(true); else { render(); if (vf) vf.loadStatus().then(() => { if (!S.token) render(); }); }
    } finally { if (op) op.ready(); } // la apertura (logo grande) se quita en cuanto la app ya tiene algo que enseñar: la pantalla de entrar, el PIN o su Inicio
}
if (amg) amg.boot(); // llegó con el enlace de alguien
render();
boot();
})();
