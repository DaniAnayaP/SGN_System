// ---------------------------------------------------------------------------
// CHECADOR · «Mi checador» (Daniel, 2026-12-22): la pantalla de la PERSONA, UNA sola para los tres lugares donde se usa — la Web («Recursos Humanos › Checador › Mi checador», ChkMi.html),
// la App 1 (AppChecador.html) y Umbral (App 2, «De mi negocio» → servicio «Checador», mi-chk.js). Cada lugar solo le da un adaptador (cómo hablarle al servidor y qué idioma usa):
//   ChkMine.mount(contenedor, { lang: () => 'es' | 'en', api: async (método, sub, cuerpo) => { status, json, queued? }, punch?: (cuerpo) => igual que api (para la cola sin señal de la App 1), scope: 'texto único por cuenta',
//                               toast?: (texto) => …, confirm?: async (texto) => boolean })
// «sub» es la ruta relativa: /state, /days?from=&to=, /where?date=, /punch, /undo, /consent, /tt, /tt/:id/cancel.
// Reglas de privacidad que esta pantalla cumple (decisiones de Daniel): la ubicación se pide SOLO al checar y al abrir la app DENTRO de tu turno abierto, con tu permiso, con un aviso visible y sin nada en segundo plano;
// sin huella ni selfie; «Fuera del lugar» se permite y queda marcado. Si no hay señal la checada se guarda en el celular con su hora REAL y se manda sola cuando regresa. Los textos legales siguen pendientes de revisión del abogado (sin nota en pantalla desde 2026-12-24).
// Lo que dice el servidor manda: aquí solo se pinta y se piden los cambios.
// ---------------------------------------------------------------------------
(function () {
const DICT = {
    es: {
        tabPunch: 'Checar', tabDays: 'Mis checadas', tabStats: 'Análisis', tabTime: 'Tiempo',
        loading: 'Cargando…', retry: 'Reintentar', closedTitle: 'El Checador todavía no está abierto', closedText: 'Cuando SGN lo abra para tu negocio podrás checar desde aquí.',
        notPerson: 'Tu cuenta todavía no está ligada a una persona en Mi Recurso Humano. Pídele a RH que lo haga.', noShiftTitle: 'Todavía no tienes turno', noShiftText: 'Pídele a RH que te asigne tu horario y tu lugar de trabajo. Aun así puedes checar.',
        todayShift: 'Hoy · {from} a {to}', noShiftToday: 'Hoy no es día de tu turno ({from} a {to})', todayMark_obl: 'Hoy es descanso obligatorio', todayMark_fes: 'Hoy es festivo', todayMark_asu: 'Hoy es asueto', todayMark_vac: 'Hoy estás de vacaciones', todayMark_inc: 'Hoy tienes incapacidad', todayMark_per: 'Hoy tienes permiso', place: 'Lugar: {name}', placeNone: 'Sin lugar asignado', inside: 'Dentro del lugar', outside: 'Fuera del lugar', noLoc: 'Sin ubicación', locDenied: 'Sin permiso de ubicación',
        in: 'Entrada', out: 'Salida', breakStart: 'Descanso', breakEnd: 'Regresé del descanso', undo: 'Deshacer ({s} s)', undoDone: 'Listo, se deshizo.',
        savedIn: 'Entrada registrada · {time}', savedOut: 'Salida registrada · {time}', savedBreakStart: 'Descanso iniciado · {time}', savedBreakEnd: 'Regreso registrado · {time}', savedMealStart: 'Salida a comer registrada · {time}', savedMealEnd: 'Regreso de comer registrado · {time}', wherePointMeal: 'Comida', wherePointMealEnd: 'Regreso de comer', mealLine: 'Comida: {t}', earlyShort: 'Salida antes de tiempo: faltaron {t}', earlyPending: 'Por autorizar', earlyYes: 'Autorizada', earlyNo: 'No autorizada', earlyCovered: 'Ya completaste tu día', earlyTimeOff: 'Con tu tiempo libre', mealStart: 'Salida a comer', mealEnd: 'Regresé de comer', onMeal: 'Estás comiendo', earlyH: '¿Sales antes de tiempo?', earlyP: 'Todavía faltan {t} para tu hora de salida.', earlyWhy: '¿Por qué sales antes?', earlyAuth: 'RH lo tiene que autorizar.', earlyGo: 'Salir y pedir autorización', earlyMeal: 'Mejor salgo a comer', earlyStay: 'Seguir trabajando', noMealH: 'No has registrado tu comida', noMealP: '¿Quieres checar tu salida así?', noMealGo: 'Salir así', savedEarly: 'faltaban {t}: queda por autorizar', xtOpen: 'Agregar tiempo extra', xtText: 'Un rato que trabajaste y no checaste. Cuenta cuando RH lo autorice.', xtDay: '¿Qué día?', xtFrom: 'Desde', xtTo: 'Hasta', xtWhy: '¿Qué hiciste?', xtSave: 'Mandar a autorizar', xtNeed: 'Escribe de qué hora a qué hora y qué hiciste.', xtSent: 'Mandado. Cuenta cuando RH lo autorice.', xtList: 'Tiempo extra que agregaste', xtCancelled: 'Cancelado.', xtNoLeaf: 'Tu puesto no tiene este botón.', placeIn: 'dentro del lugar', placeOut: 'fuera del lugar', placeNo: 'sin ubicación',
        working: 'Llevas {t} trabajando hoy', onBreak: 'Estás en descanso', lastDay: 'Hoy llevas {t}',
        privacy: 'Tu ubicación se guarda al checar y también cuando abres el Checador con tu turno abierto. Fuera de tu turno, nunca.', privacyMore: 'Más información', locOn: 'Ubicación activa mientras trabajas. Se apaga sola cuando checas tu salida.',
        locSettingOn: 'Ubicación: permitida', locSettingOff: 'Ubicación: no permitida', locChange: 'Cambiar', locAllowNow: 'Permitir ubicación', locStop: 'Quitar permiso',
        consentTitle: 'Antes de tu primera checada', consentTitleSet: 'Tu ubicación', consentText: 'Para saber si checas dentro de tu lugar de trabajo, tu celular puede decir dónde estás en dos momentos: cuando checas y cuando abres esta pantalla durante tu turno.',
        consentNever: 'Fuera de tu turno nunca se guarda tu ubicación. SGN no guarda tu cara ni tu huella, no se te toman fotos y no se te sigue con el celular bloqueado. Tu jefe de RH puede ver dónde estuviste; tú ves tu propia ruta.', consentAllow: 'Permitir ubicación y checar', consentSkip: 'Checar sin ubicación', consentCancel: 'Ahora no',
        privacyTitle: 'Tu privacidad', privacyBody: 'La ubicación solo se guarda al checar Entrada, Salida o Descanso y cuando abres la app dentro de tu turno abierto. Va cifrada. Solo RH de tu negocio con permiso puede verla y queda anotado quién la vio. Tú puedes quitar el permiso cuando quieras: seguirás pudiendo checar, marcado «Sin ubicación».', close: 'Cerrar',
        pendingN: '{n} checada(s) guardada(s) en tu celular. Se mandan solas cuando haya señal, con la hora en que las hiciste.', savedFace: 'confirmada con Face ID o huella', savedNoFace: 'sin confirmar', savedOffline: 'Sin señal: tu checada quedó guardada en el celular con su hora real. Se manda sola cuando regrese la señal.', savedAuth: 'Tu sesión se cerró, pero tu checada quedó guardada en este celular con su hora real. Se manda sola cuando vuelvas a entrar.', pendingFailed: 'Una checada guardada no se pudo aplicar: {msg}',
        gpsHint: 'Si tu celular no da la ubicación, igual se guarda tu checada como «Sin ubicación» y RH la puede revisar.', gpsRetry: 'Reintentar ubicación',
        week: 'Semana', month: 'Mes', noDays: 'Todavía no hay checadas en este periodo.', day: 'Día', hours: 'Total', late: 'Tarde', extra: 'Extra', fuera: 'Fuera del lugar', ongoing: 'En curso', noOut: 'Sin salida', absent: 'Falta', timeOff: 'Tiempo libre', fixed: 'Corregida por RH', lateSync: 'Enviada después', whereBtn: 'Ver todo el recorrido', plOut: 'Fuera de {p}', plSeeMap: 'Ver en el mapa', plMapAria: '{what} a las {time}: {where}. Abrir en el mapa', nextDay: 'Al día siguiente', outNext: '+1 día',
        statWorked: 'Horas trabajadas', statExtra: 'Tiempo extra', statLate: 'Retardos', statAbsent: 'Faltas', statExtraUndef: 'Por definir', statDays: 'Por día', statBreaks: 'Descansos descontados',
        whereAttr: '© colaboradores de OpenStreetMap', privacyMap: 'Para mostrarte dónde checaste, tu celular le pide a OpenStreetMap (un servicio de mapas) las imágenes de esa zona y la calle de los lugares sin nombre: le manda el punto, no tu nombre ni tu cuenta.', whereNoteMap: 'Mapa de OpenStreetMap: para dibujarlo, tu celular le pide las imágenes de esa zona (no tu nombre ni tu cuenta). «Abrir en el mapa» lo abre en grande.', whereTitle: 'Dónde estuve · {day}', whereEmpty: 'Ese día no hay ubicaciones guardadas.', wherePlace: 'Tu lugar de trabajo', wherePointIn: 'Entrada', wherePointOut: 'Salida', wherePointOpen: 'Abriste la app', wherePointBreak: 'Descanso', wherePointBreakEnd: 'Regreso', whereNoGeo: 'Sin ubicación', whereMap: 'Abrir en el mapa', whereNote: 'Dibujo aproximado. «Abrir en el mapa» abre un mapa de internet con ese punto.', meters: '{m} m del lugar',
        ttTitle: 'Tiempo extra y tiempo libre', ttBalance: 'Tu saldo de tiempo libre', ttBalanceUndef: 'Por definir', ttUndefText: 'Tu negocio todavía no define cuánto tiempo libre da cada hora extra. Pregúntale a RH.', ttOtOff: 'Tu negocio todavía no define qué cuenta como tiempo extra.', ttEarned: 'Tiempo extra ganado (último año)', ttUsed: 'Ya usado', ttPending: 'En espera',
        ttAsk: 'Pedir tiempo libre a cambio', ttDay: 'Día que quieres libre', ttAmount: 'Cuánto tiempo', ttSend: 'Mandar solicitud', ttSent: 'Solicitud enviada. RH te contesta aquí.', ttNone: 'Todavía no has pedido tiempo libre.', ttCancel: 'Cancelar solicitud', ttCancelled: 'Solicitud cancelada.',
        stPending: 'Pendiente', stApproved: 'Autorizado', stRejected: 'Rechazado', stCancelled: 'Cancelado', decidedBy: 'Lo decidió {name}', legalTt: 'Cómo se cuenta el tiempo extra y el tiempo libre lo define tu negocio.', noBalance: 'No te alcanza el saldo para pedir tiempo libre todavía.',
        errGeneric: 'No se pudo completar. Inténtalo de nuevo.', errNet: 'No hay señal en este momento.', offlineOld: 'Sin señal: se muestra lo último que se vio. Puedes checar; se guarda en el celular y se manda sola.', h: 'h', min: 'min',
    },
    en: {
        tabPunch: 'Clock', tabDays: 'My punches', tabStats: 'Analysis', tabTime: 'Time',
        loading: 'Loading…', retry: 'Try again', closedTitle: 'Time clock is not open yet', closedText: 'When SGN opens it for your business you will be able to clock in from here.',
        notPerson: 'Your account is not linked to a person in My Human Resources yet. Ask HR to do it.', noShiftTitle: 'You do not have a shift yet', noShiftText: 'Ask HR to assign your schedule and your workplace. You can still clock in.',
        todayShift: 'Today · {from} to {to}', noShiftToday: 'Today is not a day of your shift ({from} to {to})', todayMark_obl: 'Today is an official holiday', todayMark_fes: 'Today is a holiday', todayMark_asu: 'Today is a day off given', todayMark_vac: 'You are on vacation today', todayMark_inc: 'You are on sick leave today', todayMark_per: 'You have permission today', place: 'Place: {name}', placeNone: 'No place assigned', inside: 'Inside the place', outside: 'Outside the place', noLoc: 'No location', locDenied: 'Location permission off',
        in: 'Clock in', out: 'Clock out', breakStart: 'Break', breakEnd: 'I am back from break', undo: 'Undo ({s} s)', undoDone: 'Done, it was undone.',
        savedIn: 'Clock-in saved · {time}', savedOut: 'Clock-out saved · {time}', savedBreakStart: 'Break started · {time}', savedBreakEnd: 'Back from break saved · {time}', savedMealStart: 'Meal started · {time}', savedMealEnd: 'Back from the meal saved · {time}', wherePointMeal: 'Meal', wherePointMealEnd: 'Back from the meal', mealLine: 'Meal: {t}', earlyShort: 'Left early: {t} short', earlyPending: 'Waiting for approval', earlyYes: 'Approved', earlyNo: 'Not approved', earlyCovered: 'You made up your day', earlyTimeOff: 'With your time off', mealStart: 'Start meal', mealEnd: 'I am back from my meal', onMeal: 'You are on your meal', earlyH: 'Leaving early?', earlyP: '{t} are still left before your clock-out time.', earlyWhy: 'Why are you leaving early?', earlyAuth: 'HR has to approve it.', earlyGo: 'Clock out and ask for approval', earlyMeal: 'I will go eat instead', earlyStay: 'Keep working', noMealH: 'You have not recorded your meal', noMealP: 'Clock out like this?', noMealGo: 'Clock out like this', savedEarly: '{t} were left: waiting for approval', xtOpen: 'Add overtime', xtText: 'Time you worked and did not clock. It counts when HR approves it.', xtDay: 'Which day?', xtFrom: 'From', xtTo: 'To', xtWhy: 'What did you do?', xtSave: 'Send for approval', xtNeed: 'Write from what time to what time and what you did.', xtSent: 'Sent. It counts when HR approves it.', xtList: 'Overtime you added', xtCancelled: 'Cancelled.', xtNoLeaf: 'Your position does not have this button.', placeIn: 'inside the place', placeOut: 'outside the place', placeNo: 'no location',
        working: 'You have been working {t} today', onBreak: 'You are on break', lastDay: 'Today you have {t}',
        privacy: 'Your location is saved when you clock and also when you open the time clock during your open shift. Outside your shift, never.', privacyMore: 'More information', locOn: 'Location is on while you work. It turns off by itself when you clock out.',
        locSettingOn: 'Location: allowed', locSettingOff: 'Location: not allowed', locChange: 'Change', locAllowNow: 'Allow location', locStop: 'Remove permission',
        consentTitle: 'Before your first punch', consentTitleSet: 'Your location', consentText: 'To know whether you clock inside your workplace, your phone can tell where you are at two moments: when you clock and when you open this screen during your shift.',
        consentNever: 'Outside your shift your location is never saved. SGN does not keep your face or fingerprint, no photos are taken and you are not followed with a locked phone. HR can see where you were; you see your own route.', consentAllow: 'Allow location and clock', consentSkip: 'Clock without location', consentCancel: 'Not now',
        privacyTitle: 'Your privacy', privacyBody: 'Location is saved only when you clock in, out or take a break, and when you open the app during your open shift. It is stored encrypted. Only HR of your business with permission can see it, and who saw it is recorded. You can remove the permission any time: you can still clock, marked “No location”.', close: 'Close',
        pendingN: '{n} punch(es) saved on your phone. They are sent by themselves when there is signal, with the time you made them.', savedFace: 'confirmed with Face ID or fingerprint', savedNoFace: 'not confirmed', savedOffline: 'No signal: your punch was saved on the phone with its real time. It is sent by itself when the signal returns.', savedAuth: 'Your session closed, but your punch was saved on this phone with its real time. It is sent by itself when you log in again.', pendingFailed: 'A saved punch could not be applied: {msg}',
        gpsHint: 'If your phone does not give the location, your punch is still saved as “No location” and HR can review it.', gpsRetry: 'Try location again',
        week: 'Week', month: 'Month', noDays: 'There are no punches in this period yet.', day: 'Day', hours: 'Total', late: 'Late', extra: 'Extra', fuera: 'Outside the place', ongoing: 'In progress', noOut: 'No clock-out', absent: 'Absent', timeOff: 'Time off', fixed: 'Corrected by HR', lateSync: 'Sent later', whereBtn: 'See the whole route', plOut: 'Outside {p}', plSeeMap: 'See on the map', plMapAria: '{what} at {time}: {where}. Open in the map', nextDay: 'The next day', outNext: '+1 day',
        statWorked: 'Hours worked', statExtra: 'Overtime', statLate: 'Late arrivals', statAbsent: 'Absences', statExtraUndef: 'To be defined', statDays: 'By day', statBreaks: 'Breaks subtracted',
        whereAttr: '© OpenStreetMap contributors', privacyMap: 'To show you where you punched, your phone asks OpenStreetMap (a map service) for the images of that area and the street of unnamed places: it sends the point, not your name or account.', whereNoteMap: 'OpenStreetMap map: to draw it, your phone asks it for the images of that area (not your name or account). “Open in map” shows it large.', whereTitle: 'Where I was · {day}', whereEmpty: 'There are no saved locations that day.', wherePlace: 'Your workplace', wherePointIn: 'Clock in', wherePointOut: 'Clock out', wherePointOpen: 'You opened the app', wherePointBreak: 'Break', wherePointBreakEnd: 'Back', whereNoGeo: 'No location', whereMap: 'Open in the map', whereNote: 'Approximate drawing. “Open in the map” opens an internet map with that point.', meters: '{m} m from the place',
        ttTitle: 'Overtime and time off', ttBalance: 'Your time-off balance', ttBalanceUndef: 'To be defined', ttUndefText: 'Your business has not defined yet how much time off each overtime hour gives. Ask HR.', ttOtOff: 'Your business has not defined yet what counts as overtime.', ttEarned: 'Overtime earned (last year)', ttUsed: 'Already used', ttPending: 'Waiting',
        ttAsk: 'Ask for time off in exchange', ttDay: 'Day you want off', ttAmount: 'How much time', ttSend: 'Send request', ttSent: 'Request sent. HR answers here.', ttNone: 'You have not asked for time off yet.', ttCancel: 'Cancel request', ttCancelled: 'Request cancelled.',
        stPending: 'Pending', stApproved: 'Approved', stRejected: 'Rejected', stCancelled: 'Cancelled', decidedBy: 'Decided by {name}', legalTt: 'How overtime and time off are counted is defined by your business.', noBalance: 'Your balance is not enough to ask for time off yet.',
        errGeneric: 'It could not be completed. Try again.', errNet: 'There is no signal right now.', offlineOld: 'No signal: showing what was seen last. You can punch; it is saved on the phone and sent by itself.', h: 'h', min: 'min',
    },
};
const ICONS = {
    punch: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4.5l3 1.8M9 3h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    days: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    time: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.8" r="2.4" fill="currentColor"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z M12 10v4.5M12 17.5h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const ACT_OF = (a) => (a === 'meal_start' ? 'chk-meal' : a === 'extra' ? 'chk-extra' : a === 'xsave' ? 'chk-extrasave' : a.startsWith('xcancel:') ? 'chk-extracancel' : a === 'early-go' || a === 'early-meal' || a === 'early-stay' ? `chk-${a}` : a.startsWith('tab:') ? 'chk-tab' : a.startsWith('range:') ? 'chk-range' : a.startsWith('where:') ? 'chk-where' : a.startsWith('cancel:') ? 'chk-ttcancel' : a === 'in' ? 'chk-in' : a === 'out' ? 'chk-out' : a === 'break_start' || a === 'break_end' ? 'chk-break' : a === 'undo' ? 'chk-undo' : a === 'privacy' ? 'chk-privacy' : a === 'locon' || a === 'locoff' ? 'chk-loc' : a === 'ttform' ? 'chk-ttsend' : 'chk-sheet');
const KIND_TEXT = { in: 'wherePointIn', out: 'wherePointOut', open: 'wherePointOpen', break_start: 'wherePointBreak', break_end: 'wherePointBreakEnd' };
const DONE_TEXT = { in: 'savedIn', out: 'savedOut', break_start: 'savedBreakStart', break_end: 'savedBreakEnd' };
// «Comida» = un descanso marcado (meal); solo lo manda el Checador de Umbral
const MEAL_DONE = { break_start: 'savedMealStart', break_end: 'savedMealEnd' };
const MEAL_WHERE = { break_start: 'wherePointMeal', break_end: 'wherePointMealEnd' };
const mapUrl = (g) => `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=18/${g.lat}/${g.lng}`;
// MAPA REAL (Daniel, 2026-12-23: «No veo el mapa»): donde se pide (`tiles`), debajo del dibujo van las imágenes de OpenStreetMap de la zona que se ve. Sus reglas: crédito visible, mandar el Referer y no bajar de más
// (solo lo que se ve, al abrir la hoja). La dirección está en UN solo lugar para poder cambiar de proveedor.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const worldPx = (lat, lng, z) => { const s = 256 * 2 ** z; const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180; return [((lng + 180) / 360) * s, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s]; };
// El acercamiento más grande en el que caben todos los puntos (y la zona del lugar); devuelve las imágenes, dónde cae cada coordenada y cuántos píxeles mide un metro
function tileView(lats, lngs, W, H) {
    let z = 17; let a; let b;
    for (;;) {
        a = worldPx(Math.max(...lats), Math.min(...lngs), z); b = worldPx(Math.min(...lats), Math.max(...lngs), z);
        if (z <= 3 || (b[0] - a[0] <= W - 60 && b[1] - a[1] <= H - 60)) break;
        z -= 1;
    }
    const ox = (a[0] + b[0]) / 2 - W / 2; const oy = (a[1] + b[1]) / 2 - H / 2; const n = 2 ** z;
    const pct = (v) => `${(v * 100).toFixed(3)}%`;
    let imgs = '';
    for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + W) / 256); tx += 1) {
        for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + H) / 256); ty += 1) {
            if (ty < 0 || ty >= n) continue;
            const src = TILE_URL.replace('{z}', z).replace('{x}', ((tx % n) + n) % n).replace('{y}', ty);
            imgs += `<img src="${src}" alt="" referrerpolicy="origin" draggable="false" style="left:${pct((tx * 256 - ox) / W)};top:${pct((ty * 256 - oy) / H)};width:${pct(256 / W)};height:${pct(256 / H)}">`;
        }
    }
    const lat0 = (Math.max(...lats) + Math.min(...lats)) / 2;
    return { imgs, at: (lat, lng) => { const p = worldPx(lat, lng, z); return [p[0] - ox, p[1] - oy]; }, pxPerM: (256 * n) / (40075016.686 * Math.cos((lat0 * Math.PI) / 180)) };
}
const AUTH_TEXT = { pending: ['earlyPending', 'warn'], yes: ['earlyYes', 'good'], no: ['earlyNo', 'bad'], covered: ['earlyTimeOff', 'good'] };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const tzNow = () => -new Date().getTimezoneOffset();
const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 11)}`;
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function tools(langFn, extra) {
    const L = () => (langFn() === 'en' ? 'en' : 'es');
    const loc = () => (L() === 'en' ? 'en-US' : 'es-MX');
    const own = (k) => { const x = extra && (extra[L()] || extra.es); return x && x[k] !== undefined ? x[k] : (extra && extra.es && extra.es[k] !== undefined ? extra.es[k] : undefined); };
    const T = (k, p) => String((own(k) !== undefined ? own(k) : DICT[L()][k] !== undefined ? DICT[L()][k] : (DICT.es[k] !== undefined ? DICT.es[k] : k))).replace(/\{(\w+)\}/g, (_, n) => (p && p[n] !== undefined ? p[n] : `{${n}}`));
    const minText = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} ${T('h')}${r ? ` ${r} ${T('min')}` : ''}` : `${r} ${T('min')}`; };
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(loc(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const hhmm = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? clock(Number(m[1]) * 60 + Number(m[2])) : ''; };
    const dayText = (ymd, long) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(loc(), long ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
    return { L, loc, T, minText, clock, hhmm, dayText };
}
function croquisOf(w, { T, clock, hhmm, tiles }) {
    const pts = w.points.filter((p) => p.geo);
    const lat0 = w.place ? w.place.lat : pts[0].geo.lat; const lng0 = w.place ? w.place.lng : pts[0].geo.lng;
    const kx = 111320 * Math.cos((lat0 * Math.PI) / 180); const ky = 110540;
    const rad = w.place ? w.place.radiusM + (w.gpsTolM || 0) : 0;
    const W = tiles ? 340 : 300; const H = tiles ? 260 : 220;
    let at; let sc; let under = '';
    if (tiles) {
        const zone = (v, d) => (w.place ? [v - d, v + d] : []);
        const view = tileView(pts.map((p) => p.geo.lat).concat(zone(lat0, rad / ky)), pts.map((p) => p.geo.lng).concat(zone(lng0, rad / kx)), W, H);
        at = view.at; sc = view.pxPerM; under = view.imgs;
    } else {
        const xy = (lat, lng) => [(lng - lng0) * kx, -(lat - lat0) * ky];
        const ext = Math.max(rad, 40, ...pts.map((p) => Math.max(...xy(p.geo.lat, p.geo.lng).map(Math.abs)))) * 1.25;
        sc = Math.min(W, H) / 2 / ext;
        at = (lat, lng) => { const v = xy(lat, lng); return [W / 2 + v[0] * sc, H / 2 + v[1] * sc]; };
    }
    let svg = `<svg class="chk-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('whereTitle', { day: '' }))}">${tiles ? '' : `<rect width="${W}" height="${H}" rx="12" class="chk-map-bg"/>`}`;
    if (w.place) {
        const [cx, cy] = at(w.place.lat, w.place.lng);
        svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w.place.radiusM * sc).toFixed(1)}" class="chk-map-zone"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad * sc).toFixed(1)}" class="chk-map-tol"/><text x="${cx.toFixed(1)}" y="${(cy - rad * sc - 4).toFixed(1)}" text-anchor="middle" class="chk-map-label">${esc(w.place.name)}</text>`;
    }
    let list = ''; const marks = [];
    pts.forEach((p, i) => {
        const [x, y] = at(p.geo.lat, p.geo.lng); const k = p.kind; const out = p.inside === false;
        // en el mapa real, las marcas que caen encima se juntan en una («1–5»): si no, solo se vería la última
        const near = tiles ? marks.find((m) => Math.hypot(m.x - x, m.y - y) < 20) : null;
        if (near) { near.n.push(i + 1); near.out = near.out || out; near.in = near.in || p.inside === true; } else marks.push({ x, y, n: [i + 1], out, in: p.inside === true });
        const link = mapUrl(p.geo);
        // sin un lugar registrado no hay «dentro» ni «fuera»: la marca SÍ tiene ubicación, así que no se le pone etiqueta
        const chip = out || p.inside === true ? ` · <span class="chk-chip ${out ? 'chk-bad' : 'chk-good'}">${esc(T(out ? 'outside' : 'inside'))}</span>` : '';
        list += `<li><b>${i + 1}</b> ${esc(T((p.meal && MEAL_WHERE[k]) || KIND_TEXT[k] || 'wherePointIn'))} · ${esc(hhmm(p.time))}${chip}${p.geo.d != null ? ` <span class="chk-muted">${esc(T('meters', { m: p.geo.d }))}</span>` : ''} <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(T('whereMap'))}</a></li>`;
    });
    marks.forEach((m) => {
        const first = m.n[0]; const last = m.n[m.n.length - 1];
        const label = m.n.length === 1 ? String(first) : last - first === m.n.length - 1 ? `${first}–${last}` : `×${m.n.length}`;
        const wide = label.length > 2 ? 10 + label.length * 6.5 : 0;
        const shape = wide ? `<rect x="${(m.x - wide / 2).toFixed(1)}" y="${(m.y - 10).toFixed(1)}" width="${wide.toFixed(1)}" height="20" rx="10"/>` : `<circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="9"/>`;
        svg += `<g class="chk-map-pt ${m.out ? 'is-out' : m.in || !tiles ? 'is-in' : 'is-none'}">${shape}<text x="${m.x.toFixed(1)}" y="${(m.y + 3.6).toFixed(1)}" text-anchor="middle">${label}</text></g>`;
    });
    svg += '</svg>';
    const drawing = tiles ? `<div class="chk-map-box">${under}${svg}<a class="chk-map-attr" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">${esc(T('whereAttr'))}</a></div>` : svg;
    return `${drawing}<ol class="chk-where-list">${list}</ol>`;
}


function mount(root0, ad) {
    let root = root0; let alive = true; const bound = new WeakSet();
    const { L, loc, T, minText, clock, hhmm, dayText } = tools(ad.lang, ad.texts); // ad.texts: palabras propias del lugar (el Checador PERSONAL de Umbral cambia varias)
    const S = { tab: 'punch', st: null, days: null, tt: null, range: 'week', busy: false, notice: null, undoUntil: 0, closed: '', timer: 0, flushTimer: 0, pending: [], pos: null, askOpen: false, ttSig: '' };
    const qKey = () => `chk.q.${ad.scope || 'x'}`; const nlKey = () => `chk.noloc.${ad.scope || 'x'}`;
    const readQ = () => { try { return JSON.parse(localStorage.getItem(qKey()) || '[]'); } catch { return []; } };
    const writeQ = (list) => { try { localStorage.setItem(qKey(), JSON.stringify(list.slice(-50))); } catch { /* sin espacio */ } S.pending = list; };
    const noLoc = () => localStorage.getItem(nlKey()) === '1';
    // lo último que se vio de «hoy», para poder checar al abrir sin señal (solo en celulares: la Web de una computadora compartida no guarda nada)
    const stKey = () => `chk.st.${ad.scope || 'x'}`;
    const saveSt = () => { if (ad.noQueue || !S.st) return; try { localStorage.setItem(stKey(), JSON.stringify({ at: Date.now(), st: S.st })); } catch { /* sin espacio */ } };
    const readSt = () => { if (ad.noQueue) return null; try { const c = JSON.parse(localStorage.getItem(stKey()) || 'null'); return c && c.st && Date.now() - c.at < 36 * 3600 * 1000 ? c.st : null; } catch { return null; } };
    const errText = (r) => (r && r.json && r.json.message) || T('errGeneric');
    const toast = (m) => (ad.toast ? ad.toast(m) : null);
    // Umbral (App 2) explica cada botón por su data-act: se le pone a cada uno el suyo (la acción real sigue siendo data-a; mi-chk.js ignora estos clics)
    const tag = (el) => { if (!ad.helpActs) return; el.querySelectorAll('[data-a]').forEach((b) => { if (b.dataset.act) return; if (b.tagName === 'FORM') { const sb = b.querySelector('button[type="submit"]'); if (sb) sb.dataset.act = 'chk-ttsend'; } else b.dataset.act = ACT_OF(b.dataset.a); }); };

    async function call(method, sub, body) {
        try { return await ad.api(method, sub, body); } catch { return { status: 0, json: {}, net: true }; }
    }
    function setClosed(r) {
        const c = r.json && r.json.code;
        if (r.status === 403 && (c === 'CHK_OFF' || c === 'CHK_FORBIDDEN')) S.closed = 'closed';
        else if (r.status === 503) S.closed = 'closed';
        else if (r.status === 409 && c === 'CHK_NOT_PERSON') S.closed = 'notperson';
        else return false;
        return true;
    }

    // ---------- cargas ----------
    async function loadState() {
        const r = await call('GET', `/state?tz=${tzNow()}&lang=${L()}`);
        if (r.status === 200) { S.st = { ...r.json, seenAt: Date.now() }; S.closed = ''; saveSt(); if (S.st.canUndoId && !S.undoUntil) S.undoUntil = Date.now() + 30000; } else if (!setClosed(r)) {
            const old = r.net && !S.st ? readSt() : null; // sin señal al abrir: se ofrece lo último que se vio (la checada se guarda en el celular y se manda sola)
            if (old) { S.st = { ...old, canUndoId: 0 }; S.notice = { kind: 'warn', text: T('offlineOld') }; } else S.notice = { kind: 'bad', text: r.net ? T('errNet') : errText(r) };
        }
        if (ad.askInPunch && r.status === 200) loadAsk(); // sin esperarlo: el botón de checar no se detiene por el saldo
        return r;
    }
    // «Pedir tiempo libre» dentro de «Checar» (solo donde el lugar pone `askInPunch`: el empleo en Umbral). El saldo se trae aparte y solo se repinta si cambió.
    async function loadAsk() {
        const r = await call('GET', `/tt?tz=${tzNow()}&lang=${L()}`);
        if (!alive || r.status !== 200) return;
        const sig = JSON.stringify(r.json); if (sig === S.ttSig) return;
        S.ttSig = sig; S.tt = r.json; if (S.tab === 'punch') draw();
    }
    async function loadDays() {
        const today = localDate();
        const from = ad.rangeOf ? ad.rangeOf(S.range, today) : S.range === 'week' ? addDays(today, -6) : `${today.slice(0, 8)}01`; // el Checador personal cuenta la semana de lunes a hoy
        const r = await call('GET', `/days?tz=${tzNow()}&from=${from}&to=${today}&lang=${L()}`);
        if (r.status === 200) S.days = r.json; else if (!setClosed(r)) S.notice = { kind: 'bad', text: r.net ? T('errNet') : errText(r) };
    }
    async function loadTt() {
        const r = await call('GET', `/tt?tz=${tzNow()}&lang=${L()}`);
        if (r.status === 200) S.tt = r.json; else if (!setClosed(r)) S.notice = { kind: 'bad', text: r.net ? T('errNet') : errText(r) };
    }
    async function go(tab) {
        S.tab = tab; S.notice = null; S.askOpen = false; draw();
        if (ad.ext && ad.ext.owns(tab)) await ad.ext.load(tab, ctx);
        else if (tab === 'punch') await loadState(); else if (tab === 'days' || tab === 'stats') await loadDays(); else await loadTt();
        draw();
    }

    // ---------- ubicación ----------
    const getPos = () => new Promise((res) => {
        if (!navigator.geolocation) return res({ reason: 'unavailable' });
        navigator.geolocation.getCurrentPosition((p) => res({ geo: { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy } }), (e) => res({ reason: e && e.code === 1 ? 'denied' : 'unavailable' }), { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
    });

    // ---------- checar ----------
    async function askConsent(onlyPermit) { // onlyPermit: desde «Activar» o «Mi ubicación» solo se da el permiso, no se checa
        return new Promise((resolve) => {
            const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
            sheet.innerHTML = `<div class="chk-sheet" role="dialog" aria-modal="true"><h3>${esc(T(onlyPermit ? 'consentTitleSet' : 'consentTitle'))}</h3><p>${esc(T('consentText'))}</p><p class="chk-muted">${esc(T('consentNever'))}</p>
                <button type="button" class="chk-btn chk-primary" data-a="allow">${esc(T(onlyPermit ? 'locAllowNow' : 'consentAllow'))}</button>${onlyPermit ? '' : `<button type="button" class="chk-btn" data-a="skip">${esc(T('consentSkip'))}</button>`}<button type="button" class="chk-link" data-a="cancel">${esc(T('consentCancel'))}</button></div>`;
            root.appendChild(sheet); tag(sheet);
            sheet.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; sheet.remove(); resolve(b.dataset.a); });
        });
    }
    async function setConsent(on) {
        const r = await call('POST', '/consent', { accept: on, lang: L() });
        if (r.status === 200) { S.st = { ...S.st, consent: !!r.json.consent }; if (on) localStorage.removeItem(nlKey()); else localStorage.setItem(nlKey(), '1'); return true; }
        S.notice = { kind: 'bad', text: errText(r) }; return false;
    }
    async function doPunch(kind, more) { // more = lo propio de «Comida» ({ meal }) o de una salida antes de tiempo ({ note })
        if (S.busy) return;
        if (!S.st.consent && !noLoc() && kind !== 'open') {
            const a = await askConsent();
            if (a === 'cancel') return;
            if (a === 'allow') { if (!(await setConsent(true))) { draw(); return; } } else localStorage.setItem(nlKey(), '1');
        }
        // Foto al checar (solo «Mi equipo» de Umbral, y solo si el grupo la pide): la pantalla de la cámara. Sin foto se checa igual; solo «Cancelar» no checa
        let shot = null;
        if (ad.photo && (kind === 'in' || kind === 'out')) {
            S.busy = true;
            try { shot = await ad.photo(kind, S.st); } catch { shot = null; }
            S.busy = false;
            if (shot && shot.cancel) return draw();
        }
        S.busy = true; S.notice = null; draw();
        const actionId = newId();
        // Face ID o huella (solo Umbral y solo si la persona lo activó): se pide junto al toque, antes de buscar la ubicación; si falla, se checa igual
        const face = ad.confirm && kind !== 'open' ? await ad.confirm(actionId) : null;
        let pos = {};
        if (S.st.consent && !noLoc()) pos = await getPos();
        const at = new Date().toISOString();
        const body = { kind, tz: tzNow(), at, actionId, lang: L(), ...(more || {}), ...(pos.geo ? { geo: pos.geo } : { geoReason: pos.reason || 'declined' }), ...(face && !face.failed ? { face } : {}) };
        const send = ad.punch || ((b) => call('POST', '/punch', b));
        const r = await send(body);
        S.busy = false;
        // SESIÓN ÚNICA de Umbral (2026-12-22): si la sesión se cerró (otro aparato entró con la cuenta) justo al checar, la checada NO se pierde: queda en este celular, con su hora real, y se manda sola con la sesión de esta persona al volver a entrar
        const authGone = !!ad.queueOnAuth && r.status === 401 && !r.queued && !r.net;
        if (r.queued || r.net || r.status === 0 || authGone) {
            if (ad.noQueue) { S.notice = { kind: 'bad', text: T('errNet') }; return draw(); } // la Web no guarda checadas en la computadora (puede ser compartida): sin señal, se avisa
            queueLocal(body, ad.punch ? false : true);
            if (authGone) S.notice = { kind: 'warn', text: T('savedAuth') };
            if (shot && ad.photoDone) ad.photoDone(shot, null); // en la cola no se guardan fotos: queda «Sin foto»
            return draw();
        }
        if (r.status === 200) afterPunch(r.json, face);
        else if (!setClosed(r)) S.notice = { kind: 'bad', text: errText(r) };
        draw();
        // la foto se sube después: la checada ya quedó guardada y se ve al momento
        if (shot && ad.photoDone && r.status === 200) Promise.resolve(ad.photoDone(shot, r.json.ignored ? null : r.json.punch)).then((photo) => { if (photo && S.st) { S.st = { ...S.st, photo }; saveSt(); } }).catch(() => {});
    }
    function patchLocal(body) { // lo que se ve mientras la checada espera señal
        const st = S.st || {}; const d = new Date(body.at); const time = d.toLocaleTimeString(loc(), { hour: 'numeric', minute: '2-digit' });
        // lo que le falta al turno se sigue contando sin señal (para preguntar el motivo si se va antes)
        const now = Date.now(); const ran = st.open && !st.onBreak ? Math.max(0, Math.floor((now - (st.seenAt || now)) / 60000)) : 0;
        const shift = body.kind === 'in' && !st.open ? { shiftTarget: st.targetMin || 0, shiftLeftMin: (st.targetMin || 0) - (st.workedMin || 0) } : { shiftTarget: st.shiftTarget || 0, shiftLeftMin: (st.shiftLeftMin || 0) - ran };
        // la «Entrada» sin señal abre la jornada de HOY: lo trabajado en la de anoche no se arrastra
        const fresh = body.kind === 'in' && !st.open ? { shiftDate: localDate(), today: localDate(), ...(st.shiftDate && st.shiftDate !== localDate() ? { workedMin: 0, extraMin: 0, lateMin: 0, punches: [], mealMarked: false, shiftEndAt: '' } : {}) } : {};
        S.st = { ...st, ...shift, workedMin: (st.workedMin || 0) + ran, ...fresh, ...(body.kind === 'break_start' && body.meal ? { mealMarked: true } : {}), seenAt: now, since: body.kind === 'out' ? '' : body.at, onMeal: body.kind === 'break_start' && !!body.meal, open: body.kind === 'in' || body.kind === 'break_end' ? true : body.kind === 'out' ? false : st.open, onBreak: body.kind === 'break_start' ? true : body.kind === 'break_end' || body.kind === 'out' ? false : st.onBreak, canUndoId: 0, last: { kind: body.kind, meal: !!body.meal, time, inside: null, geoState: body.geo ? 'ok' : 'declined' } };
        S.notice = { kind: 'ok', text: T('savedOffline') };
        saveSt();
    }
    function queueLocal(body, own) {
        if (own) writeQ([...readQ(), { ...body, offline: true }]);
        else S.pending = [...S.pending];
        patchLocal(body);
    }
    function afterPunch(j, face) {
        if (j.state) S.st = { ...j.state, seenAt: Date.now(), consent: S.st.consent, rules: j.state.rules || S.st.rules, abilities: j.state.abilities || S.st.abilities, extras: S.st.extras };
        if (j.ignored) return;
        const p = j.punch; S.undoUntil = j.state && j.state.canUndoId ? Date.now() + 30000 : 0;
        const where = p.inside === true ? T('placeIn') : p.inside === false ? T('placeOut') : T('placeNo');
        const early = !ad.ext && p.earlyMin > 0 && p.auth === 'pending';
        S.notice = { kind: p.inside === false || early ? 'warn' : 'ok', text: `${T((p.meal && MEAL_DONE[p.kind]) || DONE_TEXT[p.kind] || 'savedIn', { time: clock(p.localMin) })}${p.kind === 'in' || p.kind === 'out' ? ` · ${where}` : ''}${early ? ` · ${T('savedEarly', { t: minText(p.earlyMin) })}` : ''}${face ? ` · ${T((p.flags || []).includes('face') ? 'savedFace' : 'savedNoFace')}` : ''}` };
    }
    async function undo() {
        if (!S.st || !S.st.canUndoId) return;
        const r = await call('POST', '/undo', { punchId: S.st.canUndoId, lang: L() });
        if (r.status === 200) { S.st = { ...r.json.state, consent: S.st.consent, rules: S.st.rules, abilities: S.st.abilities, extras: S.st.extras }; S.notice = { kind: 'ok', text: T('undoDone') }; S.undoUntil = 0; } else S.notice = { kind: 'bad', text: errText(r) };
        draw();
    }
    async function openPing() { // «abrió la app»: solo con el turno abierto, con permiso, y el servidor lo ignora si no corresponde
        if (ad.noOpenPing || !S.st || !S.st.open || !S.st.consent || noLoc()) return; // ad.noOpenPing: el Checador de EQUIPO guarda la ubicación SOLO al checar (nada de «abrió la app»)
        const pos = await getPos(); if (!pos.geo) return;
        await call('POST', '/punch', { kind: 'open', tz: tzNow(), at: new Date().toISOString(), actionId: newId(), geo: pos.geo, lang: L() });
    }
    async function flush() {
        if (ad.noQueue) return;
        const q = readQ(); if (!q.length || !navigator.onLine) return;
        const rest = [];
        for (let i = 0; i < q.length; i += 1) {
            const r = await call('POST', '/punch', q[i]);
            if (r.net || r.status === 0 || r.status === 401) { rest.push(...q.slice(i)); break; } // sin señal, o sin sesión (otro aparato entró con la cuenta, o está bloqueada): lo pendiente NO se borra; se manda al volver a entrar esta misma persona (la cola es de su celular)
            if (r.status >= 400 && r.status !== 409) { /* no se aplicó */ }
            if (r.status >= 400) toast(T('pendingFailed', { msg: errText(r) }));
        }
        writeQ(rest);
        if (S.tab === 'punch') { await loadState(); draw(); }
    }

    // ---------- tiempo libre ----------
    async function askTime(day, minutes) {
        const r = await call('POST', '/tt', { day, minutes, tz: tzNow(), lang: L() });
        if (r.status === 201 || r.status === 200) { S.notice = { kind: 'ok', text: T('ttSent') }; S.askOpen = false; await loadTt(); } else S.notice = { kind: 'bad', text: errText(r) }; // Umbral no distingue 201 de 200: todo lo que sale bien llega como 200
        draw();
    }
    async function cancelTime(id) {
        const r = await call('POST', `/tt/${id}/cancel`, { lang: L() });
        if (r.status === 200) { S.notice = { kind: 'ok', text: T('ttCancelled') }; await loadTt(); } else S.notice = { kind: 'bad', text: errText(r) };
        draw();
    }

    // ---------- antes de checar la salida (solo el Checador del negocio) ----------
    // lo que falta para la hora de salida del turno (null = hoy no le toca turno)
    function leftNow(st) {
        let end = st.shiftEndAt ? Date.parse(st.shiftEndAt) : NaN;
        if (Number.isNaN(end) && st.shift && st.isShiftDay) { // una «Entrada» sin señal: se calcula aquí
            const d = new Date(); const now = d.getHours() * 60 + d.getMinutes(); const night = st.shift.endMin <= st.shift.startMin;
            d.setHours(0, 0, 0, 0); end = d.getTime() + (st.shift.endMin + (night && now >= st.shift.startMin - 180 ? 1440 : 0)) * 60000;
        }
        return Number.isNaN(end) ? null : Math.floor((end - Date.now()) / 60000);
    }
    // {} = sale · { note } = sale antes y dice por qué · { meal: true } = mejor va a comer · null = sigue trabajando
    function beforeOut() {
        const st = S.st; const left = leftNow(st); if (left === null) return Promise.resolve({});
        const early = left > (st.earlyTolMin || 10); const noMeal = !st.mealMarked;
        if (!early && !noMeal) return Promise.resolve({});
        return new Promise((resolve) => {
            const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
            sheet.innerHTML = `<div class="chk-sheet" role="alertdialog" aria-modal="true"><h3>${esc(T(early ? 'earlyH' : 'noMealH'))}</h3><p>${esc(early ? T('earlyP', { t: minText(left) }) : T('noMealP'))}</p>${early ? `<div class="chk-form"><label>${esc(T('earlyWhy'))}<input type="text" maxlength="200" autocomplete="off"></label><p class="chk-muted chk-small">${esc(T('earlyAuth'))}${noMeal ? ` ${esc(T('noMealH'))}.` : ''}</p></div>` : ''}
                <button type="button" class="chk-btn chk-primary" data-a="early-go" data-help-key="chkEarlyGo">${esc(T(early ? 'earlyGo' : 'noMealGo'))}</button>${noMeal && !st.onBreak ? `<button type="button" class="chk-btn" data-a="early-meal">${esc(T('earlyMeal'))}</button>` : ''}<button type="button" class="chk-link" data-a="early-stay">${esc(T('earlyStay'))}</button></div>`;
            root.appendChild(sheet); tag(sheet);
            sheet.addEventListener('click', (e) => {
                const b = e.target.closest('[data-a]'); if (!b && e.target !== sheet) return;
                const why = sheet.querySelector('input'); const note = why ? why.value.trim() : '';
                sheet.remove();
                resolve(!b || b.dataset.a === 'early-stay' ? null : b.dataset.a === 'early-meal' ? { meal: true } : note ? { note } : {});
            });
        });
    }

    // ---------- tiempo extra que no se checó ----------
    function openExtra() {
        const today = localDate();
        const days = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => addDays(today, -i)).map((d) => `<option value="${d}">${esc(dayText(d, true))}</option>`).join('');
        const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
        sheet.innerHTML = `<div class="chk-sheet" role="dialog" aria-modal="true"><h3>${esc(T('xtOpen'))}</h3><p class="chk-muted">${esc(T('xtText'))}</p><div class="chk-form"><label>${esc(T('xtDay'))}<select name="date">${days}</select></label><label>${esc(T('xtFrom'))}<input type="time" name="from"></label><label>${esc(T('xtTo'))}<input type="time" name="to"></label><label>${esc(T('xtWhy'))}<input type="text" name="note" maxlength="200" autocomplete="off"></label></div><p class="chk-notice chk-bad" role="alert" hidden></p>
            <button type="button" class="chk-btn chk-primary" data-a="xsave" data-help-key="chkExtraSave">${esc(T('xtSave'))}</button><button type="button" class="chk-link" data-a="close">${esc(T('close'))}</button></div>`;
        root.appendChild(sheet); tag(sheet);
        const oops = sheet.querySelector('[role="alert"]');
        sheet.addEventListener('click', async (e) => {
            const b = e.target.closest('[data-a]');
            if ((b && b.dataset.a === 'close') || e.target === sheet) { sheet.remove(); return; }
            if (!b || b.dataset.a !== 'xsave' || b.disabled) return;
            const val = (n) => sheet.querySelector(`[name="${n}"]`).value.trim();
            const body = { date: val('date'), from: val('from'), to: val('to'), note: val('note'), tz: tzNow(), actionId: newId(), lang: L() };
            if (!body.from || !body.to || !body.note) { oops.textContent = T('xtNeed'); oops.hidden = false; return; }
            b.disabled = true;
            const r = ad.extra ? await ad.extra(body) : await call('POST', '/extra', body);
            if (r.queued) S.notice = { kind: 'ok', text: T('savedOffline') };
            else if (r.status === 200 || r.status === 201) { S.notice = { kind: 'ok', text: T('xtSent') }; S.days = null; await loadState(); }
            else { b.disabled = false; oops.textContent = r.net ? T('errNet') : errText(r); oops.hidden = false; return; }
            sheet.remove(); draw();
        });
    }
    async function cancelExtra(id) {
        const r = await call('POST', `/extra/${id}/cancel`, { lang: L() });
        if (r.status === 200) { S.notice = { kind: 'ok', text: T('xtCancelled') }; if (S.tab === 'punch') await loadState(); else await loadDays(); } else S.notice = { kind: 'bad', text: errText(r) };
        draw();
    }
    const XT_ST = { pending: ['info', 'stPending'], approved: ['good', 'stApproved'], rejected: ['bad', 'stRejected'], cancelled: ['muted', 'stCancelled'] };
    function extrasHtml(d) {
        const list = (d.extras || []).filter((x) => x.status !== 'cancelled'); // lo que la persona canceló ya no estorba aquí (queda en el historial)
        if (!list.length) return '';
        const can = !(S.st && S.st.abilities && !S.st.abilities.canExtra);
        return `<h4>${esc(T('xtList'))}</h4><ul class="chk-reqs">${list.map((x) => `<li class="chk-req"><div><b>${esc(dayText(x.date))}</b> · ${esc(`${hhmm(x.from)} → ${hhmm(x.to)}`)} · ${esc(minText(x.minutes))}</div><div><span class="chk-chip chk-${XT_ST[x.status][0]}">${esc(T(XT_ST[x.status][1]))}</span>${x.decidedBy ? ` <span class="chk-muted">${esc(T('decidedBy', { name: x.decidedBy }))}</span>` : ''}<p class="chk-muted">“${esc(x.note)}”${x.decisionNote ? ` · ${esc(x.decisionNote)}` : ''}</p>${x.status === 'pending' && can ? `<button type="button" class="chk-link" data-a="xcancel:${x.id}">${esc(T('ttCancel'))}</button>` : ''}</div></li>`).join('')}</ul>`;
    }

    // ---------- dónde estuve ----------
    async function showWhere(date) {
        const r = await call('GET', `/where?date=${date}&lang=${L()}`);
        const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
        let inner;
        if (r.status !== 200 || !r.json.points || !r.json.points.some((p) => p.geo)) inner = `<p>${esc(T('whereEmpty'))}</p>`;
        else inner = croquis(r.json) + `<p class="chk-muted">${esc(T(ad.tiles ? 'whereNoteMap' : 'whereNote'))}</p>`;
        sheet.innerHTML = `<div class="chk-sheet" role="dialog" aria-modal="true"><h3>${esc(T('whereTitle', { day: dayText(date) }))}</h3>${inner}<button type="button" class="chk-btn" data-a="close">${esc(T('close'))}</button></div>`;
        root.appendChild(sheet); tag(sheet);
        sheet.addEventListener('click', (e) => { if (e.target.closest('[data-a="close"]') || e.target === sheet) sheet.remove(); });
    }
    const croquis = (w) => croquisOf(w, { T, clock, hhmm, tiles: !!ad.tiles });

    // ---------- pintar ----------
    const noticeHtml = () => (S.notice ? `<div class="chk-notice chk-${S.notice.kind}" role="status">${S.notice.kind === 'ok' ? ICONS.ok : ICONS.warn}<span>${esc(S.notice.text)}</span>${S.tab === 'punch' && S.st && S.st.canUndoId && Date.now() < S.undoUntil ? `<button type="button" class="chk-link" data-a="undo" id="chk-undo">${esc(T('undo', { s: Math.max(0, Math.ceil((S.undoUntil - Date.now()) / 1000)) }))}</button>` : ''}</div>` : '');
    function punchHtml() {
        const st = S.st; if (!st) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const sh = st.shift;
        let head;
        if (ad.ext && ad.ext.punchHead) head = ad.ext.punchHead(ctx);
        else if (!sh) head = `<div class="chk-info"><b>${esc(T('noShiftTitle'))}</b><span>${esc(T('noShiftText'))}</span></div>`;
        else head = `<p class="chk-shift">${esc(st.isShiftDay ? T('todayShift', { from: clock(sh.startMin), to: clock(sh.endMin) }) : ['obl', 'fes', 'asu', 'vac', 'inc', 'per'].includes(st.dayMark) ? T(`todayMark_${st.dayMark}`) : T('noShiftToday', { from: clock(sh.startMin), to: clock(sh.endMin) }))}</p>`;
        const placeLine = st.place ? `<p class="chk-place">${ICONS.pin}<span>${esc(T('place', { name: st.place.name }))}</span></p>` : (sh ? `<p class="chk-place chk-muted">${ICONS.pin}<span>${esc(T('placeNone'))}</span></p>` : '');
        const lastKind = st.last && st.last.kind;
        let buttons;
        if (!st.open) buttons = `<button type="button" class="chk-big" data-a="in" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? T('loading') : T('in'))}</button>`;
        else buttons = `<button type="button" class="chk-big chk-out" data-a="out" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? T('loading') : T('out'))}</button><div class="chk-pair">${!ad.ext && !st.onBreak ? `<button type="button" class="chk-btn" data-a="meal_start" ${S.busy ? 'disabled' : ''}>${esc(T('mealStart'))}</button>` : ''}<button type="button" class="chk-btn" data-a="${st.onBreak ? 'break_end' : 'break_start'}" ${S.busy ? 'disabled' : ''}>${esc(T(st.onBreak ? (st.onMeal && !ad.ext ? 'mealEnd' : 'breakEnd') : 'breakStart'))}</button></div>`;
        // «Agregar tiempo extra» (negocio): solo si su negocio define qué es tiempo extra
        const extraBtn = !ad.ext && st.rules && st.rules.otOn ? `<button type="button" class="chk-btn" data-a="extra"${st.abilities && !st.abilities.canExtra ? ` disabled title="${esc(T('xtNoLeaf'))}"` : ''}>${esc(T('xtOpen'))}</button>` : '';
        const state = st.open ? `<p class="chk-state">${esc(st.onBreak ? T(st.onMeal && !ad.ext ? 'onMeal' : 'onBreak') : T('working', { t: minText(st.workedMin || 0) }))}</p>` : (st.workedMin ? `<p class="chk-state">${esc(T('lastDay', { t: minText(st.workedMin) }))}</p>` : '');
        const live = st.open && st.consent && !noLoc() ? `<p class="chk-live">${ICONS.pin}<span>${esc(T('locOn'))}</span></p>` : '';
        const pend = !ad.noQueue && readQ().length ? `<p class="chk-pending">${esc(T('pendingN', { n: readQ().length }))}</p>` : '';
        const locSet = `<p class="chk-locset">${esc(st.consent && !noLoc() ? T('locSettingOn') : T('locSettingOff'))} · <button type="button" class="chk-link" data-a="${st.consent && !noLoc() ? 'locoff' : 'locon'}">${esc(st.consent && !noLoc() ? T('locStop') : T('locAllowNow'))}</button></p>`;
        return `${head}${placeLine}${noticeHtml()}<div class="chk-actions">${buttons}</div>${state}${live}${pend}<div class="chk-side">${ad.askInPunch ? askHtml() : ''}${extraBtn}</div>${ad.askInPunch ? extrasHtml(st) : ''}<p class="chk-privacy">${esc(T('privacy'))} <button type="button" class="chk-link" data-a="privacy">${esc(T('privacyMore'))}</button></p>${locSet}<p class="chk-muted chk-small">${esc(T('gpsHint'))}</p>${ad.ext && ad.ext.punchFoot ? ad.ext.punchFoot(ctx) : ''}${lastKind ? '' : ''}`;
    }
    function chips(d) {
        const c = [];
        if (d.absent) c.push(['bad', T('absent')]);
        if (d.timeOff) c.push(['info', T('timeOff')]);
        if (d.ongoing) c.push(['info', T('ongoing')]);
        if (d.noOut) c.push(['warn', T('noOut')]);
        if (d.lateMin > 0) c.push(['warn', `${T('late')} ${d.lateMin} ${T('min')}`]);
        if (d.extraMin > 0) c.push(['good', `${T('extra')} ${minText(d.extraMin)}`]);
        if (!(d.punches && d.punches.length)) { if (d.outside) c.push(['bad', T('fuera')]); else if (d.noLoc && !d.absent) c.push(['muted', T('noLoc')]); }
        return c.map(([k, s]) => `<span class="chk-chip chk-${k}">${esc(s)}</span>`).join('');
    }
    // «Comida» y salidas antes de tiempo de un día (x.mealMin y d.early: el Checador personal, el de equipo y el del negocio)
    function earlyChip(e) {
        const a = e.auth === 'pending' && e.covered ? ['earlyCovered', 'good'] : AUTH_TEXT[e.auth] || (e.covered ? ['earlyCovered', 'good'] : null);
        return a ? `<span class="chk-chip chk-${a[1]}">${esc(T(a[0]))}</span>` : '';
    }
    function dayExtra(d, x) {
        const meal = x.mealMin > 0 ? `<p class="chk-muted chk-small">${esc(T('mealLine', { t: minText(x.mealMin) }))}</p>` : '';
        return meal + (d.early || []).filter((e) => e.date === x.date).map((e) => `<p class="chk-small chk-early">${esc(T('earlyShort', { t: minText(e.min) }))}${e.note ? ` · “${esc(e.note)}”` : ''} ${earlyChip(e)}${e.authNote ? ` · ${esc(e.authNote)}` : ''}</p>`).join('');
    }
    // cada registro de una jornada con su sitio; tocar el sitio abre el mapa de ESE registro (el recorrido completo sigue en «Ver todo el recorrido»)
    function punchList(x) {
        if (!Array.isArray(x.punches) || !x.punches.length) return '';
        const cut = x.punches.findIndex((p) => p.nextDay); // de aquí en adelante ya era el día siguiente: se dice una sola vez
        return `<ul class="chk-pl">${x.punches.map((p, i) => {
            const what = T((p.meal && MEAL_WHERE[p.kind]) || KIND_TEXT[p.kind] || 'wherePointIn');
            const where = p.place ? (p.inside === false ? T('plOut', { p: p.place }) : p.place) : p.geo ? T('plSeeMap') : T('noLoc');
            const cls = p.inside === false ? 'chk-bad' : p.inside === true ? 'chk-good' : p.geo ? 'chk-info' : 'chk-muted';
            const site = p.geo
                ? `<a class="chk-chip chk-pl-site ${cls}" href="${esc(mapUrl(p.geo))}" target="_blank" rel="noopener noreferrer" data-act="chk-spot" aria-label="${esc(T('plMapAria', { what, time: hhmm(p.time), where }))}">${ICONS.pin}<span>${esc(where)}</span></a>`
                : `<span class="chk-chip chk-pl-site ${cls}">${esc(where)}</span>`;
            const flag = p.review === 'no' ? ` <span class="chk-chip chk-bad">${esc(T('tm_ph_chip_no'))}</span>` : ''; // quien administra marcó que la foto no coincide
            return `${i === cut ? `<li class="chk-pl-next">${esc(T('nextDay'))}</li>` : ''}<li><b>${esc(hhmm(p.time))}</b><span class="chk-pl-what">${esc(what)}${flag}</span>${site}</li>`;
        }).join('')}</ul>`;
    }
    const outNextTag = (x) => (x.outNext ? ` <small class="chk-next">${esc(T('outNext'))}</small>` : '');
    function daysHtml() {
        const d = S.days; if (!d) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const seg = `<div class="chk-seg" role="tablist"><button type="button" role="tab" aria-selected="${S.range === 'week'}" data-a="range:week">${esc(T('week'))}</button><button type="button" role="tab" aria-selected="${S.range === 'month'}" data-a="range:month">${esc(T('month'))}</button></div>`;
        const rows = [...d.days].reverse().map((x) => `<li class="chk-day"><div class="chk-day-top"><b>${esc(dayText(x.date))}</b><span>${(x.absent || x.timeOff || x.extraOnly) ? '—' : esc(`${x.inTime ? hhmm(x.inTime) : ''} → ${x.outTime ? hhmm(x.outTime) : '…'}`)}${(x.absent || x.timeOff || x.extraOnly) ? '' : outNextTag(x)}</span></div><div class="chk-day-bot"><span class="chk-total">${(x.absent || x.timeOff) ? '' : esc(minText(x.workedMin))}</span><span class="chk-chips">${chips(x)}</span>${(x.absent || x.timeOff || x.extraOnly) ? '' : `<button type="button" class="chk-link" data-a="where:${x.date}">${esc(T('whereBtn'))}</button>`}</div>${punchList(x)}${dayExtra(d, x)}</li>`).join('');
        return `${seg}${noticeHtml()}${extrasHtml(d)}${rows ? `<ul class="chk-days">${rows}</ul>` : `<p class="chk-muted">${esc(T('noDays'))}</p>`}`;
    }
    function statsHtml() {
        const d = S.days; if (!d) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const t = d.total; const max = Math.max(60, ...d.days.map((x) => x.workedMin));
        const seg = `<div class="chk-seg" role="tablist"><button type="button" role="tab" aria-selected="${S.range === 'week'}" data-a="range:week">${esc(T('week'))}</button><button type="button" role="tab" aria-selected="${S.range === 'month'}" data-a="range:month">${esc(T('month'))}</button></div>`;
        const kpi = (n, l, cls) => `<div class="chk-kpi ${cls || ''}"><b>${esc(n)}</b><span>${esc(l)}</span></div>`;
        const bars = d.days.filter((x) => !x.absent && !x.timeOff).map((x) => `<li><span class="chk-bar-d">${esc(dayText(x.date))}</span><span class="chk-bar" role="img" aria-label="${esc(minText(x.workedMin))}"><i style="width:${Math.round((x.workedMin / max) * 100)}%"></i></span><span class="chk-bar-v">${esc(minText(x.workedMin))}</span></li>`).join('');
        return `${seg}<div class="chk-kpis">${kpi(minText(t.workedMin), T('statWorked'))}${kpi(d.rules && d.rules.otOn ? minText(t.extraMin) : T('statExtraUndef'), T('statExtra'))}${kpi(t.lateCount, T('statLate'), t.lateCount ? 'chk-warn' : '')}${kpi(t.absentCount, T('statAbsent'), t.absentCount ? 'chk-bad' : '')}</div>${bars ? `<h4>${esc(T('statDays'))}</h4><ul class="chk-bars">${bars}</ul>` : `<p class="chk-muted">${esc(T('noDays'))}</p>`}`;
    }
    // el formulario para pedir tiempo libre (o por qué todavía no se puede); `title` = con su encabezado
    function ttFormHtml(tt, title) {
        const b = tt.balance; const r = tt.rules;
        if (!(r.otOn && r.ttDefined && tt.canAsk)) return '';
        const max = Math.max(0, b.availableMin || 0);
        if (max < 15) return `<p class="chk-muted">${esc(T('noBalance'))}</p>`;
        const opts = []; for (let m = 30; m <= Math.min(max, 480); m += 30) opts.push(`<option value="${m}">${esc(minText(m))}</option>`);
        if (!opts.length) opts.push(`<option value="${max}">${esc(minText(max))}</option>`);
        return `<form class="chk-form" data-a="ttform">${title ? `<h4>${esc(T('ttAsk'))}</h4>` : ''}<label>${esc(T('ttDay'))}<input type="date" name="day" min="${addDays(localDate(), 1)}" required></label><label>${esc(T('ttAmount'))}<select name="minutes">${opts.join('')}</select></label><button type="submit" class="chk-btn chk-primary">${esc(T('ttSend'))}</button></form>`;
    }
    const TT_ST = { pending: ['info', 'stPending'], approved: ['good', 'stApproved'], rejected: ['bad', 'stRejected'], cancelled: ['muted', 'stCancelled'] };
    const ttRow = (x, canAsk) => `<li class="chk-req"><div><b>${esc(dayText(x.day, true))}</b> · ${esc(minText(x.minutes))}</div><div><span class="chk-chip chk-${TT_ST[x.status][0]}">${esc(T(TT_ST[x.status][1]))}</span>${x.decidedBy ? ` <span class="chk-muted">${esc(T('decidedBy', { name: x.decidedBy }))}</span>` : ''}${x.note ? `<p class="chk-muted">“${esc(x.note)}”</p>` : ''}${x.status === 'pending' && canAsk ? ` <button type="button" class="chk-link" data-a="cancel:${x.id}">${esc(T('ttCancel'))}</button>` : ''}</div></li>`;
    // en «Checar»: un botón, y al tocarlo el saldo, el formulario y lo que sigue pendiente (lo ya contestado se ve en «Mis checadas»)
    function askHtml() {
        const tt = S.tt; if (!tt || !tt.rules) return S.askOpen ? `<p class="chk-muted">${esc(T('loading'))}</p>` : '';
        if (!tt.rules.otOn || !tt.rules.ttDefined) return '';
        const pend = (tt.requests || []).filter((x) => x.status === 'pending');
        if (!S.askOpen) return tt.canAsk || pend.length ? `<button type="button" class="chk-btn chk-ask-open" data-a="ttask" data-act="chk-tt-open">${esc(T('ttAsk'))}</button>` : '';
        return `<section class="chk-askbox"><h3>${esc(T('ttAsk'))}</h3><p class="chk-muted">${esc(T('ttBalance'))}: <b>${esc(minText(Math.max(0, tt.balance.availableMin || 0)))}</b></p>${ttFormHtml(tt, false)}${pend.length ? `<ul class="chk-reqs">${pend.map((x) => ttRow(x, tt.canAsk)).join('')}</ul>` : ''}<button type="button" class="chk-link" data-a="ttclose" data-act="chk-tt-close">${esc(T('close'))}</button></section>`;
    }
    function timeHtml() {
        const tt = S.tt; if (!tt) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const b = tt.balance; const r = tt.rules;
        let head;
        if (!r.otOn) head = `<div class="chk-info"><span>${esc(T('ttOtOff'))}</span></div>`;
        else if (!r.ttDefined) head = `<div class="chk-info"><span>${esc(T('ttUndefText'))}</span></div>`;
        else head = `<div class="chk-kpis"><div class="chk-kpi chk-wide"><b>${esc(minText(Math.max(0, b.availableMin || 0)))}</b><span>${esc(T('ttBalance'))}</span></div><div class="chk-kpi"><b>${esc(minText(b.earnedExtraMin))}</b><span>${esc(T('ttEarned'))}</span></div><div class="chk-kpi"><b>${esc(minText(b.usedMin + b.pendingMin))}</b><span>${esc(T('ttUsed'))} / ${esc(T('ttPending'))}</span></div></div>`;
        const form = ttFormHtml(tt, true);
        const list = tt.requests.map((x) => ttRow(x, tt.canAsk)).join('');
        return `<h3>${esc(T('ttTitle'))}</h3>${noticeHtml()}${head}${form}${list ? `<ul class="chk-reqs">${list}</ul>` : (r.ttDefined ? `<p class="chk-muted">${esc(T('ttNone'))}</p>` : '')}<p class="chk-muted chk-small">${esc(T('legalTt'))}</p>`;
    }
    function draw() {
        const tabs = ad.tabs || [['punch', 'tabPunch', 'punch'], ['days', 'tabDays', 'days'], ['stats', 'tabStats', 'stats'], ['time', 'tabTime', 'time']];
        let body;
        if (S.closed === 'closed') body = `<div class="chk-info"><b>${esc(T('closedTitle'))}</b><span>${esc(T('closedText'))}</span></div>`;
        else if (S.closed === 'notperson') body = `<div class="chk-info"><span>${esc(T('notPerson'))}</span></div>`;
        else if (ad.ext && ad.ext.owns(S.tab)) body = ad.ext.html(S.tab, ctx);
        else body = S.tab === 'punch' ? punchHtml() : S.tab === 'days' ? daysHtml() : S.tab === 'stats' ? statsHtml() : timeHtml();
        const keep = Array.from(root.querySelectorAll('.chk-sheet-wrap'));
        const typed = ad.askInPunch && S.askOpen ? root.querySelector('form[data-a="ttform"]') : null; const was = typed ? [typed.elements.day.value, typed.elements.minutes.value] : null;
        root.innerHTML = `<div class="chk"><div class="chk-body" data-help-key="chkBody">${body}</div>${ad.ownNav === false ? '' : `<nav class="chk-tabs" role="tablist" aria-label="Checador">${tabs.map(([k, l, i]) => `<button type="button" role="tab" aria-selected="${S.tab === k}" data-a="tab:${k}" data-help-key="chkTab${k[0].toUpperCase()}${k.slice(1)}">${ICONS[i]}<span>${esc(T(l))}</span></button>`).join('')}</nav>`}</div>`;
        keep.forEach((k) => root.appendChild(k));
        const again = was ? root.querySelector('form[data-a="ttform"]') : null; if (again) { if (was[0]) again.elements.day.value = was[0]; if (was[1]) again.elements.minutes.value = was[1]; }
        tag(root);
        const big = root.querySelector('.chk-big'); if (big) big.dataset.helpKey = S.st && S.st.open ? 'chkOut' : 'chkIn';
        const br = root.querySelector('[data-a="break_start"],[data-a="break_end"]'); if (br) br.dataset.helpKey = 'chkBreak';
        const ml = root.querySelector('[data-a="meal_start"]'); if (ml) ml.dataset.helpKey = 'chkMeal';
        const xt = root.querySelector('[data-a="extra"]'); if (xt) xt.dataset.helpKey = 'chkExtra';
        const un = root.querySelector('#chk-undo'); if (un) un.dataset.helpKey = 'chkUndo';
        if (ad.afterDraw) ad.afterDraw(root);
        if (ad.changed && S.st) ad.changed(S.st); // quien arma la pantalla se entera de cómo quedó el turno (checar, deshacer, sin señal, recarga)
    }
    const onClick = async (e) => {
        const b = e.target.closest('[data-a]'); if (!b || b.closest('.chk-sheet-wrap')) return;
        const a = b.dataset.a;
        if (ad.ext && a.startsWith('p:') && ad.ext.click) return ad.ext.click(a.slice(2), b, ctx);
        if (a.startsWith('tab:')) return go(a.slice(4));
        if (a.startsWith('range:')) { S.range = a.slice(6); S.days = null; draw(); await loadDays(); return draw(); }
        if (a.startsWith('where:')) return showWhere(a.slice(6));
        if (a.startsWith('cancel:')) return cancelTime(Number(a.slice(7)));
        if (a === 'ttask' || a === 'ttclose') { S.askOpen = a === 'ttask'; S.notice = null; return draw(); }
        if (a === 'undo') return undo();
        if (a === 'meal_start') return doPunch('break_start', { meal: true });
        if (a === 'extra') return openExtra();
        if (a.startsWith('xcancel:')) return cancelExtra(Number(a.slice(8)));
        if (a === 'out' && !ad.ext && S.st && S.st.open) { const more = await beforeOut(); if (!more) return undefined; return more.meal ? doPunch('break_start', { meal: true }) : doPunch('out', more); }
        if (a === 'out' && ad.ext && ad.ext.beforeOut) { // ¿se va antes de tiempo? se le pide el motivo; null = mejor sigue trabajando
            const more = await ad.ext.beforeOut(ctx); if (!more) return undefined;
            return more.meal ? doPunch('break_start', { meal: true }) : doPunch('out', more);
        }
        if (['in', 'out', 'break_start', 'break_end'].includes(a)) return doPunch(a);
        if (a === 'privacy') { const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap'; sheet.innerHTML = `<div class="chk-sheet" role="dialog" aria-modal="true"><h3>${esc(T('privacyTitle'))}</h3><p>${esc(T('privacyBody'))}</p>${ad.tiles ? `<p>${esc(T('privacyMap'))}</p>` : ''}<button type="button" class="chk-btn" data-a="close">${esc(T('close'))}</button></div>`; root.appendChild(sheet); tag(sheet); sheet.addEventListener('click', (ev) => { if (ev.target.closest('[data-a="close"]') || ev.target === sheet) sheet.remove(); }); return; }
        if (a === 'locon') { const r = await askConsent(true); if (r === 'allow') { await setConsent(true); S.notice = null; } draw(); return; }
        if (a === 'locoff') { await setConsent(false); draw(); }
    };
    const onSubmit = (e) => {
        const pf = ad.ext && ad.ext.submit ? e.target.closest('form[data-a^="p:"]') : null;
        if (pf) { e.preventDefault(); ad.ext.submit(pf.dataset.a.slice(2), pf, ctx); return; }
        const f = e.target.closest('form[data-a="ttform"]'); if (!f) return; e.preventDefault();
        askTime(f.elements.day.value, Number(f.elements.minutes.value));
    };
    function bind(el) { root = el; if (!bound.has(el)) { bound.add(el); el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit); } draw(); }
    // lo que el complemento propio del lugar (ad.ext) puede usar de esta pantalla
    const ctx = { punchList, outNextTag, dayExtra, earlyChip, S, T, esc, minText, clock, hhmm, dayText, call, draw, errText, toast, L, loc, ICONS, tzNow, localDate, addDays, loadDays, loadState, go, getPos, tag, root: () => root };
    document.addEventListener('visibilitychange', () => { if (alive && document.visibilityState === 'visible' && root.isConnected) { loadState().then(() => { draw(); return openPing(); }); flush(); } });
    window.addEventListener('online', () => { if (alive && root.isConnected) flush(); });
    S.timer = setInterval(() => { if (!alive) { clearInterval(S.timer); clearInterval(S.flushTimer); return; } if (!root.isConnected) return; const u = root.querySelector('#chk-undo'); if (u) { const s = Math.ceil((S.undoUntil - Date.now()) / 1000); if (s <= 0) { S.undoUntil = 0; if (S.st) S.st.canUndoId = 0; draw(); } else u.textContent = T('undo', { s }); } }, 1000);
    S.flushTimer = setInterval(() => { if (alive && root.isConnected) flush(); }, 30000);
    S.pending = readQ();
    bind(root);
    flush().then(() => loadState()).then(() => { draw(); if (ad.ext && ad.ext.ready && S.tab === 'punch') ad.ext.ready(ctx); return openPing(); });
    // «Mis checadas» manda aquí para cancelar una solicitud: «Checar» con lo de pedir tiempo abierto
    function ask() { S.askOpen = true; S.notice = null; draw(); const box = root.querySelector('.chk-askbox'); if (box && box.scrollIntoView) box.scrollIntoView({ block: 'nearest' }); }
    return { reload: () => go(S.tab), redraw: draw, attach: bind, go, tab: () => S.tab, ask, destroy: () => { alive = false; } };
}
// `o.tiles` (Umbral): el croquis con las calles de OpenStreetMap; la Web lo llama sin él y queda igual
window.ChkMine = { mount, DICT, ICONS, tools, tileView, where: (w, langFn, o) => { const tiles = !!(o && o.tiles); const k = { ...tools(langFn), tiles }; return `${w && w.points && w.points.some((p) => p.geo) ? croquisOf(w, k) : `<p>${esc(k.T('whereEmpty'))}</p>`}<p class="chk-muted chk-small">${esc(k.T(tiles ? 'whereNoteMap' : 'whereNote'))}</p>`; } };
})();
