'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 1 (Daniel, 2026-12-11: «Sí a las recomendaciones» de la maqueta «Mi cartera de servicios»).
// Aquí vive la lógica PURA (sin base de datos ni servidor) de la CUENTA ÚNICA DE PERSONA: lo que puede personalizar, cómo se valida y cómo se lee el código de un negocio.
// La persona NO es un cliente de ningún negocio ni una cuenta de trabajo: es otra cosa. Se liga a cada negocio por un «vínculo» (endPersonsDb.js) y el negocio solo ve lo que ya veía de un
// cliente final (nombre real y celular). El apodo, la foto y toda la personalización se quedan en su cuenta y NUNCA salen hacia un negocio.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ec = require('./endCustomers');

// Los 6 colores permitidos para el acento (el servidor solo guarda el identificador; los tonos están en la página)
const ACCENTS = ['teal', 'blue', 'violet', 'rose', 'amber', 'green'];
const DEFAULT_ACCENT = 'teal';
// Daniel 2026-12-13: además de los 6 colores de siempre (su identificador), la persona puede guardar CUALQUIER color exacto «#RRGGBB» (como «Más colores» de las tablas)
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const normAccent = (v) => (ACCENTS.includes(v) ? v : (typeof v === 'string' && HEX_COLOR.test(v) ? v.toUpperCase() : null));
const THEMES = ['auto', 'light', 'dark'];
const SIZES = ['normal', 'large'];            // lo que había antes (normal = 100 %, grande = 120 %): lo ya guardado sigue valiendo
// Daniel 2026-12-13: tamaño del texto a gusto, con «A−» / «A+»: de 80 % a 140 % en pasos de 10 (Normal = 100 %)
const SIZE_MIN = 80; const SIZE_MAX = 140; const SIZE_STEP = 10; const SIZE_DEFAULT = 100;
// «normal» / «large» (de antes), un número o un texto con el número → el porcentaje (entero), o null si no vale
const sizePct = (v) => {
    if (v === 'normal') return SIZE_DEFAULT;
    if (v === 'large') return 120;
    const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d{2,3}$/.test(v) ? Number(v) : NaN);
    return Number.isInteger(n) && n >= SIZE_MIN && n <= SIZE_MAX && n % SIZE_STEP === 0 ? n : null;
};
const GREETINGS = ['f', 'm', 'n', 't'];       // «Bienvenida» · «Bienvenido» · «Hola» · «Según la hora» (buenos días / tardes / noches)
const NAME_MAX = ec.NAME_MAX;                 // nombre real: 60, igual que el del cliente final
const NICK_MAX = 30;
const APP_NAME_MAX = 16;                      // Daniel 2026-12-12: «Dani Todo en uno» (antes 12; lo ya guardado de 12 o menos sigue valiendo)
const DEFAULT_APP_NAME = 'Umbral';            // Daniel 2026-12-21: la app de la persona se llama Umbral desde el primer día (antes «Mi cartera», que queda solo como nombre interno)
const LEGACY_APP_NAME = 'Mi cartera';         // el nombre que ya traían guardado las cuentas anteriores: se lee como «Umbral» (sin tocar la base)
const appNameOf = (raw) => { const v = typeof raw === 'string' ? raw.trim() : ''; return v && v !== LEGACY_APP_NAME ? v : DEFAULT_APP_NAME; };
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;      // la foto que llega (el servidor la reduce y la guarda en JPEG)
const PHOTO_SIDE = 512;
const PHOTO_SAVED_MAX = 6;                    // «Mis fotos guardadas» (Daniel, 2026-12-14): las fotos y avatares que ya usó la persona; al llenarse, la nueva borra la más vieja que no está en uso
const PHOTO_THUMB = 128;                      // la miniatura que se enseña en esa lista
const MAX_LINKS = 30;                         // negocios que una persona puede tener ligados
const MAX_SESSIONS = 1;                       // SESIÓN ÚNICA (Daniel, 2026-12-22: «solo debería dejar tener 1 sesión abierta… pida el cambio de sesión como la app1»): una persona = UN aparato con sesión abierta. Entrar desde otro pregunta «¿continuar aquí?» y, si dice que sí, cierra el anterior
const DEMO_MAX_SESSIONS = 10;                 // la DEMO de Umbral queda exenta: varias sesiones a la vez (es una cuenta de prueba que vive 24 h)
const REPLACED_KEEP_DAYS = 30;                // cuánto se recuerda que un aparato fue desplazado por otro (para decirle «tu sesión se cerró porque entraste desde otro aparato» y no el aviso genérico)
const REPLACED_MAX_PER_PERSON = 20;
const SESSION_DAYS = ec.SESSION_DAYS;
const PIN_MAX_FAILS = ec.PIN_MAX_FAILS;
const PIN_LOCK_MINUTES = ec.PIN_LOCK_MINUTES;
const DIRECTORY_MAX = 100;

// «MIS ALIADOS» (Daniel, 2026-12-16): cada persona marca sus favoritos y clasifica sus negocios como ella quiera. Es PRIVADO: el negocio no lo ve. «Recurrente» = lo detecta la app sola.
const CLASS_MAX = 12;                         // clasificaciones propias por persona
const CLASS_NAME_MAX = 24;
const CLASS_COLORS = 6;                       // los colores de la paleta (1 a 6); los pinta la app
const RECURRENT_VISITS = 3;                   // «recurrente» = 3 visitas (citas hechas) o más…
const RECURRENT_DAYS = 90;                    // …en los últimos 90 días
// El nombre de una clasificación: una línea, 1 a 24 letras. → { name } o { code }
function readClassBody(b, { partial } = {}) {
    const out = {};
    if (!b || typeof b !== 'object' || Array.isArray(b)) return { code: 'CLASS' };
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'CLASS_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > CLASS_NAME_MAX) return { code: 'CLASS_NAME' };
        out.name = name;
    }
    if (!partial || b.color !== undefined) {
        const c = b.color === undefined ? 1 : b.color;
        if (!Number.isInteger(c) || c < 1 || c > CLASS_COLORS) return { code: 'CLASS_COLOR' };
        out.color = c;
    }
    return { fields: out };
}

// «Tiempo de inactividad» (Daniel, 2026-12-14: «cada 6 horas, no 90 días… cada 5 minutos de inactividad que avise… y que el usuario decida»): cada persona elige (a) a los cuántos minutos sin usar la app se le avisa
// (el aviso sale DENTRO de la app; 0 = no avisar) y (b) cada cuántos minutos se le pide el PIN de nuevo aunque use la app todo el tiempo. Las dos se guardan en su cuenta (valen en todos sus aparatos).
const IDLE_DEFAULT = 5;                       // avisar a los 5 minutos sin usar la app
const IDLE_MIN = 1; const IDLE_MAX = 1440;    // de 1 minuto a 24 horas (0 = no avisar)
const ASK_AGAIN_DEFAULT = 360;                // pedir el PIN cada 6 horas (antes la sesión duraba 90 días sin pedirlo)
const ASK_AGAIN_MIN = 5; const ASK_AGAIN_MAX = 43200; // de 5 minutos a 30 días
const IDLE_WARN_SECONDS = 60;                 // lo que tarda en cerrarse la sesión desde que sale el aviso
// Lo que llega del cuerpo de la petición → { idleMin?, askAgainMin? } ya validado, o { error }. Las claves no llevan «pin» (la prueba de fugas de /me las rechazaría).
function readLockSettings(raw) {
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const whole = (v) => (typeof v === 'number' || (typeof v === 'string' && /^\d{1,6}$/.test(v.trim())) ? Number(v) : NaN);
    const out = {};
    if (body.idleMin !== undefined) {
        const n = whole(body.idleMin);
        if (!Number.isInteger(n) || (n !== 0 && (n < IDLE_MIN || n > IDLE_MAX))) return { error: 'IDLE' };
        out.idleMin = n;
    }
    if (body.askAgainMin !== undefined) {
        const n = whole(body.askAgainMin);
        if (!Number.isInteger(n) || n < ASK_AGAIN_MIN || n > ASK_AGAIN_MAX) return { error: 'ASK_AGAIN' };
        out.askAgainMin = n;
    }
    if (out.idleMin === undefined && out.askAgainMin === undefined) return { error: 'EMPTY' };
    return out;
}

// Texto de una sola línea, sin caracteres de control ni espacios de más
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const clip = (text, max) => Array.from(text).slice(0, max).join('');

// ---- lo que la persona puede cambiar de su cuenta ----
// body: lo que mandó la pantalla; ownLinkIds: los vínculos que SON de esa persona (un número ajeno se ignora, nunca se guarda).
// → { fields } con solo lo que venía, ya limpio, o { code } con el primer error. Todo se revisa aquí (la pantalla solo ayuda).
function readProfile(body, ownLinkIds) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    const own = new Set(ownLinkIds || []);
    if (b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > NAME_MAX) return { code: 'NAME' };
        out.name = name;
    }
    if (b.nickname !== undefined) {
        if (typeof b.nickname !== 'string') return { code: 'NICKNAME' };
        const nick = oneLine(b.nickname);
        if (chars(nick) > NICK_MAX) return { code: 'NICKNAME' };
        out.nickname = nick;
    }
    if (b.greeting !== undefined) { if (!GREETINGS.includes(b.greeting)) return { code: 'GREETING' }; out.greeting = b.greeting; }
    if (b.appName !== undefined) {
        if (typeof b.appName !== 'string') return { code: 'APP_NAME' };
        const app = oneLine(b.appName);
        if (chars(app) > APP_NAME_MAX) return { code: 'APP_NAME' };
        out.appName = appNameOf(app);
    }
    if (b.accent !== undefined) { const accent = normAccent(b.accent); if (!accent) return { code: 'ACCENT' }; out.accent = accent; }
    if (b.theme !== undefined) { if (!THEMES.includes(b.theme)) return { code: 'THEME' }; out.theme = b.theme; }
    if (b.size !== undefined) { const pct = sizePct(b.size); if (pct === null) return { code: 'SIZE' }; out.size = String(pct); } // se guarda el número como texto; lo viejo («normal»/«large») se sigue leyendo
    if (b.showNext !== undefined) { if (typeof b.showNext !== 'boolean') return { code: 'SHOW_NEXT' }; out.showNext = b.showNext; }
    if (b.photoVisibleToBusiness !== undefined) { if (typeof b.photoVisibleToBusiness !== 'boolean') return { code: 'PHOTO_VISIBLE' }; out.photoVisibleToBusiness = b.photoVisibleToBusiness; }
    if (b.onboarded !== undefined) { if (typeof b.onboarded !== 'boolean') return { code: 'ONBOARDED' }; out.onboarded = b.onboarded; }
    for (const key of ['order', 'hidden']) {
        if (b[key] === undefined) continue;
        if (!Array.isArray(b[key]) || b[key].length > MAX_LINKS * 2 || b[key].some((n) => !Number.isInteger(n) || n <= 0)) return { code: key === 'order' ? 'ORDER' : 'HIDDEN' };
        out[key] = Array.from(new Set(b[key])).filter((n) => own.has(n)); // sin repetidos y solo vínculos propios
    }
    return { fields: out };
}

// El código de un negocio: su clave (22 letras/números/guiones) o la dirección que lleva el QR (…/n/<clave>). Nunca se abre la dirección: solo se lee la clave. → clave o ''
const URL_TOKEN_RE = /\/n\/([A-Za-z0-9_-]{22})(?![A-Za-z0-9_-])/;
function parseBusinessCode(raw) {
    if (typeof raw !== 'string' || raw.length > 400) return '';
    const text = raw.trim();
    if (ec.isToken(text)) return text;
    const m = URL_TOKEN_RE.exec(text);
    return m ? m[1] : '';
}

const GIRO_LABELS = { barber: { es: 'Barbería', en: 'Barbershop' } };

// ---- PIN perdido (Pulido de Mi cartera; Daniel, 2026-12-12, «Sí a las recomendaciones») ----
// SOLO el equipo de soporte de SGN lo restablece (nunca el administrador de un negocio: la cuenta es de la persona y guarda sus finanzas). Soporte genera un PIN TEMPORAL de 6 números, de un solo uso, que vence a las 24 horas;
// la persona entra con él y la página la obliga a elegir un PIN nuevo antes de usar nada. El PIN temporal se muestra UNA vez al agente y en la base solo queda su hash: nunca se registra ni se manda a ninguna bitácora.
const TEMP_PIN_HOURS = 24;
const RESETS_PER_PERSON_PER_DAY = 3;          // contra quien quiera dejar a alguien sin entrar a base de restablecimientos
const generateTempPin = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
// El celular que se enseña al agente: solo los últimos 4 números («••••1234»); el agente lo escribe completo para buscar, así que ya lo conoce
const maskPhone = (digits) => { const d = String(digits || '').replace(/\D+/g, ''); return d.length > 4 ? `••••${d.slice(-4)}` : '••••'; };
// ¿En qué estado está un restablecimiento? used = ya se usó · closed = se cerró sin usarse (lo reemplazó otro o la persona entró con su PIN de siempre) · expired = pasaron las horas · pending = vigente
function resetState(row, nowMs = Date.now()) {
    if (!row) return '';
    if (row.usedAt) return 'used';
    if (row.closedAt) return 'closed';
    return Date.parse(row.expiresAt) <= nowMs ? 'expired' : 'pending';
}

// La foto que llega es una imagen (JPG, PNG o WebP) de hasta PHOTO_MAX_BYTES; se revisa el tipo y los primeros bytes. → { mime, data } o null
const parsePhoto = (raw) => (typeof raw === 'string' && raw.length <= Math.ceil(PHOTO_MAX_BYTES * 4 / 3) + 64 ? ec.parseImage(raw, PHOTO_MAX_BYTES) : null);

// «Notificaciones» (Cuenta › Notificaciones): qué avisos quiere ver la persona en la campana y en Actividad. Una casilla por categoría; todas activas de inicio.
// space = Espacios · appt = Citas · learn = Aprender · invoice = Facturas · offer = Ofertas de tus aliados. Se guarda como JSON en ec_persons.notice_prefs (vacío = todas activas). Solo adentro de la app: no hay avisos al teléfono.
const NOTICE_CATEGORIES = ['space', 'appt', 'learn', 'invoice', 'offer', 'news', 'pending']; // «pending» (2026-12-24): pagos, fechas de Capacitación y pruebas o contratos por terminar // «news» = Novedades: la frase del día y las celebraciones que empiezan (2026-12-17)
const normNoticePrefs = (raw) => {
    let o = raw;
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch { o = null; } }
    const out = {};
    for (const k of NOTICE_CATEGORIES) out[k] = !(o && typeof o === 'object' && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, k) && o[k] === false);
    return out;
};
// Lo que manda la persona: { prefs: { space: true|false, … } } con SOLO categorías conocidas. → { prefs } (ya mezclado con lo guardado) o { code }
function readNoticePrefs(body, current) {
    const given = body && typeof body === 'object' ? body.prefs : null;
    if (!given || typeof given !== 'object' || Array.isArray(given)) return { code: 'NOTHING' };
    const keys = Object.keys(given);
    if (!keys.length) return { code: 'NOTHING' };
    const next = { ...normNoticePrefs(current) };
    for (const k of keys) {
        if (!NOTICE_CATEGORIES.includes(k)) return { code: 'CATEGORY' };
        if (typeof given[k] !== 'boolean') return { code: 'VALUE' };
        next[k] = given[k];
    }
    return { prefs: next };
}

// «Notificaciones del teléfono» (Daniel, 2026-12-14: «tres niveles: completa, solo un aviso o nada en la pantalla, para todo y por cada tipo; horario sin avisos; seguridad siempre completa y fija»).
// mode = cuánto se ve en la pantalla de bloqueo: 'full' (qué pasó y de qué negocio; NUNCA montos ni RFC) · 'one' (solo «Tienes un aviso nuevo», los detalles ya dentro de la app; el de fábrica, por sus datos personales) · 'none' (no sale nada en la
// pantalla; el aviso espera en la campana). types = el nivel de un tipo que se aparta del general (sin llave = igual que el general). quiet = horario sin avisos: lo que llega en ese rato espera y se manda al terminar (lo de Seguridad siempre sale).
// Se guarda como JSON en ec_persons.push_prefs (vacío = todo de fábrica). Los tipos son los mismos de la campana.
// «Ayuda y soporte» (Daniel, 2026-12-14): los recorridos de la app que la persona ya vio (para el «Nuevo / ✓ Visto» y para que «Conocer la app» salga solo la primera vez). Una lista de ids cortos; nada más se guarda.
const TOUR_IDS = ['start', 'fin', 'inv', 'space', 'notes', 'calendar', 'tips', 'frases'];
const normTours = (raw) => { const seen = new Set(String(raw || '').split(',')); return TOUR_IDS.filter((id) => seen.has(id)); };
const PUSH_MODES = ['full', 'one', 'none'];
const PUSH_MODE_DEFAULT = 'one';
const PUSH_TYPES = ['appt', 'shop', 'space', 'learn', 'invoice', 'support', 'offer', 'news', 'calendar', 'notes', 'training', 'connect', 'urgent', 'chk', 'pending']; // «chk» = Checador (2026-12-22, paso 4): avisos de olvido «¿Sigues trabajando?», «¿Ya checaste hoy?», descanso y tiempo extra; de fábrica APAGADO (ver pushModeFor) · «urgent» = Lo urgente (2026-12-22, pieza 3C): un resumen de la mañana y un aviso corto cuando algo urgente empieza pronto; de fábrica APAGADO (ver pushModeFor) · «connect» = Conecta (2026-12-21): mensajes de un negocio y comunicados; «Nada en la pantalla» lo calla del todo, y cuánto dice cada conversación se elige en su chat · «training» = Capacitación (2026-12-21): una invitación a un plan, o que alguien aceptó / terminó el tuyo · «support»: lo que soporte de SGN contestó a una solicitud (Pedir soporte, 2026-12-14) · «offer» = promociones de sus aliados y «news» = Novedades (frase del día y celebraciones; 2026-12-17)
// De qué TIPO de aviso del teléfono es un aviso de la campana: las frases y las celebraciones son «news»; lo demás, su propia fuente
const pushTypeOf = (n) => (n && (n.source === 'phrase' || n.source === 'dates' || n.source === 'soon' || n.source === 'upd') ? 'news' : n && n.source === 'checador' ? 'chk' : n && n.source); // «soon» (Próximamente: «ya abrió lo que pediste») cuenta como Novedades; «sigue sin jornada» va con los avisos del Checador (de fábrica apagados en el teléfono)
const PUSH_QUIET_DEFAULT = { on: true, from: '22:00', to: '07:00' };
const PUSH_DEVICES_MAX = 5;                   // aparatos con avisos activos a la vez (se quitan los más viejos)
const validHm = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const plainObject = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
// ---- cuándo suena y cuándo no (Daniel, 2026-12-28: «los horarios pueden ser diferentes, más de un criterio: cuándo quiero, 8 a 2 y 3 a 6, o cuándo no, 9 pm a 8 am y 2 a 3») ----
// quiet = { mode: 'no' (en esos ratos nada suena) | 'si' (solo suena en esos ratos), windows: [{ from, to, days, tag }] }. Sin horarios = a cualquier hora.
// days = bits de domingo (1) a sábado (64); un horario que cruza la medianoche es del día en que EMPIEZA. from = to = '00:00' es todo el día (solo sale al voltear sí ↔ no).
const QUIET_MODES = ['no', 'si'];
const QUIET_TAGS = ['sleep', 'food', 'am', 'pm', 'day', 'other'];
const QUIET_STORE_MAX = 40; // la app deja agregar 8; al voltear sí ↔ no pueden salir más
const ALL_DAYS = 127;
const hmToMin = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
const minToHm = (n) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
function readWindow(raw) {
    const w = plainObject(raw);
    if (!w || !validHm(w.from) || !validHm(w.to) || (w.from === w.to && w.from !== '00:00')) return null;
    const days = w.days === undefined ? ALL_DAYS : w.days;
    if (!Number.isInteger(days) || days < 1 || days > ALL_DAYS) return null;
    return { from: w.from, to: w.to, days, tag: QUIET_TAGS.includes(w.tag) ? w.tag : 'other' };
}
// ¿Este minuto de este día (0 = domingo) cae en alguno de los horarios?
function inWindows(windows, day, min) {
    const prev = (day + 6) % 7;
    return windows.some((w) => {
        const a = hmToMin(w.from); const b = hmToMin(w.to); const today = (w.days >> day) & 1;
        if (a === b) return !!today;
        if (a < b) return !!today && min >= a && min < b;
        return (!!today && min >= a) || (!!((w.days >> prev) & 1) && min < b);
    });
}
const quietAt = (quiet, day, min) => !!quiet && !!quiet.on && quiet.windows.length > 0 && (quiet.mode === 'si') !== inWindows(quiet.windows, day, min);
// La hora y el día de la persona, según la zona de su teléfono
function localDayMinute(tz, ms) {
    const parts = (zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
    let p;
    try { p = parts(tz || 'America/Mexico_City'); } catch { p = parts('America/Mexico_City'); }
    const get = (type) => p.find((x) => x.type === type).value;
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), min: Number(get('hour')) * 60 + Number(get('minute')) };
}
const quietNow = (quiet, tz, ms) => { const at = localDayMinute(tz, ms == null ? Date.now() : ms); return quietAt(quiet, at.day, at.min); };
// «Cuándo sí» ↔ «cuándo no»: los mismos ratos vistos al revés, sin volver a capturar. `mode` = el modo NUEVO (solo para ponerle nombre a cada rato)
function flipWindows(windows, mode) {
    if (!windows.length) return [];
    const free = []; // por día: los ratos que NO cubren los horarios actuales
    for (let d = 0; d < 7; d += 1) {
        const list = []; let start = -1;
        for (let m = 0; m <= 1440; m += 1) {
            const out = m < 1440 && !inWindows(windows, d, m);
            if (out && start < 0) start = m;
            if (!out && start >= 0) { list.push({ a: start, b: m }); start = -1; }
        }
        free.push(list);
    }
    for (let d = 0; d < 7; d += 1) { // lo que sigue de largo a la mañana siguiente es un solo horario nocturno
        const last = free[d][free[d].length - 1]; const next = free[(d + 1) % 7][0];
        if (last && next && last.b === 1440 && last.a > 0 && next.a === 0 && next.b < 1440 && 1440 - last.a + next.b < 1440) { last.b = next.b; free[(d + 1) % 7].shift(); }
    }
    const found = new Map();
    free.forEach((list, d) => list.forEach(({ a, b }) => {
        const from = minToHm(a); const to = b === 1440 ? '00:00' : minToHm(b);
        const key = `${from}-${to}`;
        if (!found.has(key)) found.set(key, { from, to, days: 0 });
        found.get(key).days |= 1 << d;
    }));
    const tagOf = (w) => {
        const a = hmToMin(w.from); const b = hmToMin(w.to); const len = (b - a + 1440) % 1440 || 1440;
        if (mode === 'si') return len > 480 ? 'day' : a >= 240 && a < 720 ? 'am' : a >= 720 && a < 1200 ? 'pm' : 'other';
        if (a > b || a >= 1200 || a < 300) return 'sleep';
        return a >= 720 && a < 960 && len <= 180 ? 'food' : 'other';
    };
    const order = (w) => (w.tag === 'sleep' ? -1 : hmToMin(w.from)); // dormir primero; lo demás, por la hora en que empieza
    return Array.from(found.values()).map((w) => ({ ...w, tag: tagOf(w) })).sort((x, y) => order(x) - order(y) || x.days - y.days).slice(0, QUIET_STORE_MAX);
}
const coversAll = (windows) => [0, 1, 2, 3, 4, 5, 6].every((d) => { for (let m = 0; m < 1440; m += 1) if (!inWindows(windows, d, m)) return false; return true; });
function normQuiet(raw) {
    const q = plainObject(raw) || {};
    let windows;
    if (Array.isArray(q.windows)) windows = q.windows.map(readWindow).filter(Boolean).slice(0, QUIET_STORE_MAX);
    else { // lo guardado antes de los varios horarios: un solo rato «sin avisos»
        const on = typeof q.on === 'boolean' ? q.on : PUSH_QUIET_DEFAULT.on;
        const from = validHm(q.from) ? q.from : PUSH_QUIET_DEFAULT.from; const to = validHm(q.to) ? q.to : PUSH_QUIET_DEFAULT.to;
        windows = on && from !== to ? [{ from, to, days: ALL_DAYS, tag: from > to ? 'sleep' : 'other' }] : [];
    }
    const first = windows[0] || PUSH_QUIET_DEFAULT; // from / to: para una app que todavía no se ha actualizado
    return { on: windows.length > 0, mode: QUIET_MODES.includes(q.mode) ? q.mode : 'no', windows, from: first.from, to: first.to };
}
// Lo que manda la persona sobre sus horarios → { quiet } o { code }: QUIET / TIME / QUIET_ALL
function readQuiet(input, current) {
    const q = plainObject(input);
    if (!q || !Object.keys(q).length) return { code: 'QUIET' };
    let { mode, windows } = current;
    if (q.mode !== undefined || q.windows !== undefined) {
        if (q.mode !== undefined && !QUIET_MODES.includes(q.mode)) return { code: 'QUIET' };
        if (q.windows !== undefined) {
            if (!Array.isArray(q.windows) || q.windows.length > QUIET_STORE_MAX) return { code: 'QUIET' };
            windows = q.windows.map(readWindow);
            if (windows.includes(null)) return { code: 'TIME' };
        } else if (q.mode !== mode) { // solo cambió de sí a no (o al revés): los horarios se voltean solos
            if (mode === 'no' && windows.length && coversAll(windows)) return { code: 'QUIET_ALL' };
            windows = flipWindows(windows, q.mode);
        }
        if (q.mode !== undefined) mode = q.mode;
    } else { // una versión anterior de la app: { on, from, to }
        if (q.on !== undefined && typeof q.on !== 'boolean') return { code: 'QUIET' };
        for (const k of ['from', 'to']) if (q[k] !== undefined && !validHm(q[k])) return { code: 'TIME' };
        if (q.on === false) windows = [];
        else {
            const first = windows[0] || { from: current.from, to: current.to, days: ALL_DAYS, tag: 'sleep' };
            const changed = { ...first, from: q.from || first.from, to: q.to || first.to };
            windows = changed.from === changed.to ? windows.slice(1) : [changed, ...windows.slice(1)];
        }
    }
    return { quiet: normQuiet({ mode, windows }) };
}
// ---- horario propio de un tema (Daniel, 2026-12-28: «que también pueda elegir horarios por notificación; si en particular no cumplo el general, tenga la opción de sobrescribir») ----
// own = { tema: { mode, windows, over, on } }: sin horarios = a cualquier hora («Siempre»). over = pasa sobre el general (solo con «Permitir sobrescribir» prendido = allow).
// Sin «over», el tema calla cuando CUALQUIERA de los dos calla; con «over» manda solo el suyo. Un tema sin horario propio sigue el general.
const ownEntry = (mode, windows, over) => ({ mode, windows, over, on: windows.length > 0 });
function normOwn(raw, allow) {
    const given = plainObject(raw) || {};
    const out = {};
    for (const k of PUSH_TYPES) {
        const o = plainObject(given[k]);
        if (!o) continue;
        const windows = Array.isArray(o.windows) ? o.windows.map(readWindow).filter(Boolean).slice(0, QUIET_STORE_MAX) : [];
        out[k] = ownEntry(QUIET_MODES.includes(o.mode) ? o.mode : 'no', windows, allow && o.over === true);
    }
    return out;
}
function quietForAt(prefs, type, day, min) {
    const general = quietAt(prefs.quiet, day, min);
    const own = prefs.own && prefs.own[type];
    if (!own) return general;
    const mine = quietAt(own, day, min);
    return own.over && prefs.allow ? mine : mine || general;
}
const quietFor = (prefs, type, tz, ms) => { const at = localDayMinute(tz, ms == null ? Date.now() : ms); return quietForAt(prefs, type, at.day, at.min); };
// El horario propio empieza como el general, visto como «cuándo sí» o «cuándo no»; si el general no dice nada, uno de partida
function startFromGeneral(quiet, mode) {
    const base = !quiet.windows.length ? [] : quiet.mode === mode ? quiet.windows : quiet.mode === 'no' && coversAll(quiet.windows) ? [] : flipWindows(quiet.windows, mode);
    if (base.length) return base.map((w) => ({ ...w }));
    return [mode === 'si' ? { from: '08:00', to: '22:00', days: ALL_DAYS, tag: 'other' } : { from: '22:00', to: '07:00', days: ALL_DAYS, tag: 'sleep' }];
}
// Lo que manda la persona de sus temas: { tema: null (= sigue el general) | { mode?, windows?, over? } }. Cambia `next` y devuelve el código del error o ''
function readOwn(input, next) {
    const all = plainObject(input);
    if (!all || !Object.keys(all).length) return 'QUIET';
    for (const k of Object.keys(all)) {
        if (!PUSH_TYPES.includes(k)) return 'TYPE';
        if (all[k] === null) { delete next.own[k]; continue; }
        const p = plainObject(all[k]);
        if (!p || (p.mode !== undefined && !QUIET_MODES.includes(p.mode)) || (p.over !== undefined && typeof p.over !== 'boolean')) return 'QUIET';
        const cur = next.own[k];
        let mode = cur ? cur.mode : 'no'; let windows = cur ? cur.windows : [];
        if (p.windows !== undefined) {
            if (!Array.isArray(p.windows) || p.windows.length > QUIET_STORE_MAX) return 'QUIET';
            windows = p.windows.map(readWindow);
            if (windows.includes(null)) return 'TIME';
            if (p.mode !== undefined) mode = p.mode;
        } else if (p.mode !== undefined) {
            if (!windows.length) windows = startFromGeneral(next.quiet, p.mode);
            else if (p.mode !== mode) {
                if (mode === 'no' && coversAll(windows)) return 'QUIET_ALL';
                windows = flipWindows(windows, p.mode);
            }
            mode = p.mode;
        }
        const over = p.over !== undefined ? p.over : !!(cur && cur.over);
        if (over && !next.allow) return 'OVERRIDE';
        next.own[k] = ownEntry(mode, windows, over);
    }
    return '';
}
function normPushPrefs(raw) {
    let o = raw;
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch { o = null; } }
    o = plainObject(o) || {};
    const types = {};
    const given = plainObject(o.types) || {};
    for (const k of PUSH_TYPES) if (PUSH_MODES.includes(given[k])) types[k] = given[k];
    return {
        mode: PUSH_MODES.includes(o.mode) ? o.mode : PUSH_MODE_DEFAULT,
        types,
        quiet: normQuiet(o.quiet),
        allow: o.allow !== false,
        own: normOwn(o.own, o.allow !== false),
    };
}
// Novedades no lleva datos de la persona (es la misma frase y la misma celebración para todos): de fábrica sale COMPLETA, a menos que la persona apagara todo (nivel general «nada») o escogiera otro nivel para ese tipo.
// «Lo urgente» y «Checador» (2026-12-22) nacen APAGADOS: sin elegir un nivel para ese tipo no sale nada, aunque el nivel general sea «completo» (así nadie recibe avisos nuevos sin pedirlos).
const pushModeFor = (prefs, type) => (prefs.types && PUSH_MODES.includes(prefs.types[type]) ? prefs.types[type] : (type === 'urgent' || type === 'chk') ? 'none' : type === 'news' && prefs.mode !== 'none' ? 'full' : prefs.mode);
// Lo que manda la persona: { mode?, types?: { appt: 'none' | null (= igual que el general) }, quiet?: { mode?, windows? }, allow?, own? } → { prefs } (ya mezclado con lo guardado) o { code }: NOTHING / MODE / TYPE / QUIET / TIME / QUIET_ALL / OVERRIDE
function readPushPrefs(body, current) {
    const b = plainObject(body);
    if (!b) return { code: 'NOTHING' };
    const keys = ['mode', 'types', 'quiet', 'allow', 'own'].filter((k) => b[k] !== undefined);
    if (!keys.length) return { code: 'NOTHING' };
    const next = normPushPrefs(current);
    if (b.mode !== undefined) { if (!PUSH_MODES.includes(b.mode)) return { code: 'MODE' }; next.mode = b.mode; }
    if (b.types !== undefined) {
        const t = plainObject(b.types);
        if (!t || !Object.keys(t).length) return { code: 'TYPE' };
        for (const k of Object.keys(t)) {
            if (!PUSH_TYPES.includes(k)) return { code: 'TYPE' };
            if (t[k] === null) delete next.types[k];
            else if (PUSH_MODES.includes(t[k])) next.types[k] = t[k];
            else return { code: 'MODE' };
        }
    }
    if (b.quiet !== undefined) {
        const read = readQuiet(b.quiet, next.quiet);
        if (read.code) return { code: read.code };
        next.quiet = read.quiet;
    }
    if (b.allow !== undefined) {
        if (typeof b.allow !== 'boolean') return { code: 'QUIET' };
        next.allow = b.allow;
        if (!b.allow) for (const k of Object.keys(next.own)) next.own[k].over = false; // apagarlo se lo quita a todos
    }
    if (b.own !== undefined) { const code = readOwn(b.own, next); if (code) return { code }; }
    return { prefs: next };
}

// «Crear mi avatar» (Daniel, 2026-12-14): el avatar se guarda COMO la foto de la persona; aquí solo se recuerdan las opciones con las que se armó para poder volver a abrir el constructor.
// Solo se aceptan números de una lista cerrada (cuántas opciones tiene cada rasgo) y, para pelo, ropa y fondo, un color propio #RRGGBB; cualquier otra cosa se rechaza. El dibujo vive en public/mi-avatar.js y usa estos mismos tamaños.
// AVATAR POTENCIADO, pieza 1 (Daniel, 2026-12-22): de 7 rasgos a unos 27. Las 7 de siempre siguen OBLIGATORIAS y sus números significan lo MISMO que antes (las listas solo crecieron al final), así que una receta vieja se sigue
// aceptando y se dibuja igual; las nuevas son OPCIONALES (si faltan, el dibujo usa el aspecto «clásico»).
const AVATAR_OPTIONS = { skin: 8, hair: 12, hairColor: 10, clothes: 10, bg: 10, glasses: 4, beard: 5 };
const AVATAR_OPTIONAL = {
    face: 4, eyes: 4, eyeColor: 7, brows: 3, browW: 11, nose: 3, noseS: 11, mouth: 4, mouthS: 11, eyeGap: 11, eyeS: 11, grays: 11,
    freckles: 2, blush: 2, age: 3, earrings: 2, collar: 3, pattern: 2, hat: 3, hatColor: 6,
};
const AVATAR_COLOR_KEYS = ['hairOwn', 'clothesOwn', 'bgOwn'];
const AVATAR_CFG_MAX_BYTES = 500;                       // la receta más grande posible (los 27 rasgos y los 3 colores propios) pesa 351
// → texto JSON normalizado (llaves en orden fijo) o '' (nada) ; null = la configuración que llegó no vale
function readAvatarCfg(raw) {
    if (raw === undefined || raw === null || raw === '') return '';
    if (typeof raw !== 'object' || Array.isArray(raw)) return null;
    const known = new Set([...Object.keys(AVATAR_OPTIONS), ...Object.keys(AVATAR_OPTIONAL), ...AVATAR_COLOR_KEYS]);
    if (Object.keys(raw).some((key) => !known.has(key))) return null;
    const out = {};
    for (const key of Object.keys(AVATAR_OPTIONS)) {
        const value = raw[key];
        if (!Number.isInteger(value) || value < 0 || value >= AVATAR_OPTIONS[key]) return null;
        out[key] = value;
    }
    for (const key of Object.keys(AVATAR_OPTIONAL)) {
        if (raw[key] === undefined) continue;
        const value = raw[key];
        if (!Number.isInteger(value) || value < 0 || value >= AVATAR_OPTIONAL[key]) return null;
        out[key] = value;
    }
    for (const key of AVATAR_COLOR_KEYS) {
        if (raw[key] === undefined) continue;
        if (typeof raw[key] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(raw[key])) return null;
        out[key] = raw[key].toLowerCase();
    }
    const text = JSON.stringify(out);
    return text.length <= AVATAR_CFG_MAX_BYTES ? text : null;
}
// El texto guardado vuelve a ser un objeto solo si sigue valiendo (si algún día cambian las listas, un avatar viejo simplemente no se reabre)
const avatarCfgOf = (text) => { if (!text) return null; try { const cfg = JSON.parse(text); return readAvatarCfg(cfg) ? cfg : null; } catch { return null; } };

module.exports = {
    DEMO_MAX_SESSIONS, REPLACED_KEEP_DAYS, REPLACED_MAX_PER_PERSON,
    NOTICE_CATEGORIES, normNoticePrefs, readNoticePrefs,
    ACCENTS, DEFAULT_ACCENT, normAccent, THEMES, SIZES, SIZE_MIN, SIZE_MAX, SIZE_STEP, SIZE_DEFAULT, sizePct, GREETINGS, NAME_MAX, NICK_MAX, APP_NAME_MAX, DEFAULT_APP_NAME, appNameOf, PHOTO_MAX_BYTES, PHOTO_SIDE, PHOTO_SAVED_MAX, PHOTO_THUMB, MAX_LINKS, MAX_SESSIONS, SESSION_DAYS, PIN_MAX_FAILS, PIN_LOCK_MINUTES, DIRECTORY_MAX,
    CLASS_MAX, CLASS_NAME_MAX, CLASS_COLORS, RECURRENT_VISITS, RECURRENT_DAYS, readClassBody,
    GIRO_LABELS, oneLine, chars, clip, readProfile, parseBusinessCode, parsePhoto, AVATAR_OPTIONS, AVATAR_OPTIONAL, AVATAR_COLOR_KEYS, AVATAR_CFG_MAX_BYTES, readAvatarCfg, avatarCfgOf,
    TEMP_PIN_HOURS, RESETS_PER_PERSON_PER_DAY, generateTempPin, maskPhone, resetState,
    IDLE_DEFAULT, IDLE_MIN, IDLE_MAX, ASK_AGAIN_DEFAULT, ASK_AGAIN_MIN, ASK_AGAIN_MAX, IDLE_WARN_SECONDS, readLockSettings,
    TOUR_IDS, normTours,
    PUSH_MODES, PUSH_MODE_DEFAULT, PUSH_TYPES, pushTypeOf, PUSH_QUIET_DEFAULT, PUSH_DEVICES_MAX, quietAt, quietNow, quietFor, quietForAt, flipWindows, normPushPrefs, pushModeFor, readPushPrefs,
};
