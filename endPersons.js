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
const GREETINGS = ['f', 'm', 'n'];            // «Bienvenida» · «Bienvenido» · «Hola»
const NAME_MAX = ec.NAME_MAX;                 // nombre real: 60, igual que el del cliente final
const NICK_MAX = 30;
const APP_NAME_MAX = 16;                      // Daniel 2026-12-12: «Dani Todo en uno» (antes 12; lo ya guardado de 12 o menos sigue valiendo)
const DEFAULT_APP_NAME = 'Mi cartera';
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;      // la foto que llega (el servidor la reduce y la guarda en JPEG)
const PHOTO_SIDE = 512;
const PHOTO_SAVED_MAX = 6;                    // «Mis fotos guardadas» (Daniel, 2026-12-14): las fotos y avatares que ya usó la persona; al llenarse, la nueva borra la más vieja que no está en uso
const PHOTO_THUMB = 128;                      // la miniatura que se enseña en esa lista
const MAX_LINKS = 30;                         // negocios que una persona puede tener ligados
const MAX_SESSIONS = 10;                      // aparatos con sesión abierta a la vez (se cierran los más viejos)
const SESSION_DAYS = ec.SESSION_DAYS;
const PIN_MAX_FAILS = ec.PIN_MAX_FAILS;
const PIN_LOCK_MINUTES = ec.PIN_LOCK_MINUTES;
const DIRECTORY_MAX = 100;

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
        out.appName = app || DEFAULT_APP_NAME;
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
// space = Espacios · appt = Citas · learn = Aprender · invoice = Facturas. Se guarda como JSON en ec_persons.notice_prefs (vacío = todas activas). Solo adentro de la app: no hay avisos al teléfono.
const NOTICE_CATEGORIES = ['space', 'appt', 'learn', 'invoice'];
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

// «Crear mi avatar» (Daniel, 2026-12-14): el avatar se guarda COMO la foto de la persona; aquí solo se recuerdan las opciones con las que se armó para poder volver a abrir el constructor.
// Solo se aceptan números de una lista cerrada (cuántas opciones tiene cada rasgo); cualquier otra cosa se rechaza. El dibujo vive en public/mi-avatar.js y usa estos mismos tamaños.
const AVATAR_OPTIONS = { skin: 5, hair: 6, hairColor: 6, clothes: 6, bg: 6, glasses: 2, beard: 2 };
const AVATAR_CFG_MAX_BYTES = 300;
// → texto JSON normalizado (llaves en orden fijo) o '' (nada) ; null = la configuración que llegó no vale
function readAvatarCfg(raw) {
    if (raw === undefined || raw === null || raw === '') return '';
    if (typeof raw !== 'object' || Array.isArray(raw)) return null;
    const keys = Object.keys(AVATAR_OPTIONS);
    if (Object.keys(raw).length !== keys.length) return null;
    const out = {};
    for (const key of keys) {
        const value = raw[key];
        if (!Number.isInteger(value) || value < 0 || value >= AVATAR_OPTIONS[key]) return null;
        out[key] = value;
    }
    const text = JSON.stringify(out);
    return text.length <= AVATAR_CFG_MAX_BYTES ? text : null;
}
// El texto guardado vuelve a ser un objeto solo si sigue valiendo (si algún día cambian las listas, un avatar viejo simplemente no se reabre)
const avatarCfgOf = (text) => { if (!text) return null; try { const cfg = JSON.parse(text); return readAvatarCfg(cfg) ? cfg : null; } catch { return null; } };

module.exports = {
    NOTICE_CATEGORIES, normNoticePrefs, readNoticePrefs,
    ACCENTS, DEFAULT_ACCENT, normAccent, THEMES, SIZES, SIZE_MIN, SIZE_MAX, SIZE_STEP, SIZE_DEFAULT, sizePct, GREETINGS, NAME_MAX, NICK_MAX, APP_NAME_MAX, DEFAULT_APP_NAME, PHOTO_MAX_BYTES, PHOTO_SIDE, PHOTO_SAVED_MAX, PHOTO_THUMB, MAX_LINKS, MAX_SESSIONS, SESSION_DAYS, PIN_MAX_FAILS, PIN_LOCK_MINUTES, DIRECTORY_MAX,
    GIRO_LABELS, oneLine, chars, clip, readProfile, parseBusinessCode, parsePhoto, AVATAR_OPTIONS, AVATAR_CFG_MAX_BYTES, readAvatarCfg, avatarCfgOf,
    TEMP_PIN_HOURS, RESETS_PER_PERSON_PER_DAY, generateTempPin, maskPhone, resetState,
    IDLE_DEFAULT, IDLE_MIN, IDLE_MAX, ASK_AGAIN_DEFAULT, ASK_AGAIN_MIN, ASK_AGAIN_MAX, IDLE_WARN_SECONDS, readLockSettings,
};
