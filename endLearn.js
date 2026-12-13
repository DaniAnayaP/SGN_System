'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3 (Daniel, 2026-12-12): videos y guías que cada NEGOCIO publica para SUS clientes, y que la persona ve en /mi › Aprender. Reglas puras y validación; la base vive en
// endLearnDb.js, las rutas de la persona en endLearnRoutes.js, las del negocio en endLearnBusinessRoutes.js y las del equipo de SGN en endLearnAdmin.js.
//
//   · SGN NO guarda videos ni PDF: el video vive en un servicio externo y aquí solo se guarda el ENLACE (más el enlace de su guía, opcional). Por eso el enlace se revisa con mucho cuidado: solo «https», sin usuario ni
//     contraseña, con un nombre de sitio de verdad (nada de IP, «localhost» ni nombres internos), sin letras raras en el dominio (evita sitios que imitan a otros), sin puerto distinto y sin espacios.
//   · Los textos (título y descripción) son TEXTO PLANO: se guardan sin caracteres de control y las pantallas siempre los escapan; aquí nunca se interpreta HTML.
//   · Contenido educativo del negocio: nada de recomendar productos ni inversiones, y nada de «recomendado para ti» según el dinero de la persona (sería asesoría personalizada).
// ---------------------------------------------------------------------------

const TITLE_MAX = 80;
const DESC_MAX = 280;
const URL_MAX = 500;
const SORT_MAX = 9999;
const MAX_VIDEOS_DEFAULT = 50;
const MAX_VIDEOS_CEIL = 200;
const NEW_DAYS = 14; // «NUEVO» solo mientras el video sea reciente y la persona no lo haya visto

// Sitios que no son de Internet de verdad: nombres sin punto o de redes internas
const INTERNAL_SUFFIXES = ['.local', '.localhost', '.internal', '.intranet', '.lan', '.home', '.corp', '.test', '.example', '.invalid', '.localdomain', '.home.arpa'];

// Caracteres que no se aceptan, por rango de código (así el archivo no lleva caracteres invisibles): controles, separadores de línea y de párrafo, marcas de dirección del texto, espacios raros y de ancho cero
const TEXT_BAD = [[0x00, 0x1f], [0x7f, 0x9f], [0x2028, 0x2029], [0x202a, 0x202e], [0x2066, 0x2069], [0x200b, 0x200f], [0xfeff, 0xfeff]];
const LINK_BAD = [[0x00, 0x20], [0x7f, 0xa0], [0xad, 0xad], [0x1680, 0x1680], [0x2000, 0x200f], [0x2028, 0x202f], [0x205f, 0x206f], [0x3000, 0x3000], [0xfeff, 0xfeff]];
const isBad = (ch, ranges) => { const cp = ch.codePointAt(0); return ranges.some(([a, b]) => cp >= a && cp <= b); };
const hasBad = (text, ranges) => Array.from(text).some((ch) => isBad(ch, ranges));
const stripBad = (text) => Array.from(text).map((ch) => (isBad(ch, TEXT_BAD) ? ' ' : ch)).join('');

// Texto plano: se quitan los caracteres de control, se juntan los espacios repetidos y se recorta. Devuelve { text } o { code }.
function cleanText(raw, max, { required = false } = {}) {
    if (raw === undefined || raw === null || raw === '') return required ? { code: 'EMPTY' } : { text: '' };
    if (typeof raw !== 'string') return { code: 'TYPE' };
    const text = stripBad(raw).replace(/\s+/g, ' ').trim();
    if (!text) return required ? { code: 'EMPTY' } : { text: '' };
    if (Array.from(text).length > max) return { code: 'LONG' };
    return { text };
}

const isIpHost = (host) => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host) || host.includes(':') || host.startsWith('[');

// Un enlace de video o de guía. Devuelve { url } (ya normalizado) o { code: 'URL' }. Vacío: { url: '' } si no es obligatorio.
function readLink(raw, { required = false } = {}) {
    if (raw === undefined || raw === null || raw === '') return required ? { code: 'URL' } : { url: '' };
    if (typeof raw !== 'string') return { code: 'URL' };
    const text = raw.trim();
    if (!text) return required ? { code: 'URL' } : { url: '' };
    if (text.length > URL_MAX) return { code: 'URL' };
    if (hasBad(text, LINK_BAD)) return { code: 'URL' }; // ni espacios ni caracteres invisibles
    if (!/^https:\/\//i.test(text)) return { code: 'URL' }; // solo https (nada de http, javascript:, data:, //sitio, file:…)
    if (text.includes('\\') || text.includes('<') || text.includes('>') || text.includes('"') || text.includes("'") || text.includes('`')) return { code: 'URL' };
    let u;
    try { u = new URL(text); } catch { return { code: 'URL' }; }
    if (u.protocol !== 'https:' || u.username || u.password) return { code: 'URL' };
    if (u.port && u.port !== '443') return { code: 'URL' };
    const host = u.hostname.toLowerCase();
    if (!host || host.length > 253 || isIpHost(host)) return { code: 'URL' };
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host)) return { code: 'URL' }; // solo letras sin acento, números y guiones; con al menos un punto
    if (host.split('.').some((label) => label.startsWith('xn--'))) return { code: 'URL' }; // dominios con letras de otros alfabetos: no se aceptan
    if (host === 'localhost' || INTERNAL_SUFFIXES.some((s) => host.endsWith(s))) return { code: 'URL' };
    const tld = host.slice(host.lastIndexOf('.') + 1);
    if (!/^[a-z]{2,24}$/.test(tld)) return { code: 'URL' };
    const href = u.href;
    if (href.length > URL_MAX) return { code: 'URL' };
    return { url: href };
}

const readSort = (raw) => {
    if (raw === undefined || raw === null || raw === '') return { sort: 0 };
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{1,4}$/.test(raw.trim()) ? Number(raw.trim()) : NaN);
    return Number.isInteger(n) && n >= 0 && n <= SORT_MAX ? { sort: n } : { code: 'SORT' };
};

// Lo que el negocio manda al dar de alta o cambiar un video. `partial`: en un cambio solo se revisan los campos que vienen.
// Devuelve { fields } o { code } con el código del PRIMER campo malo (TITLE, DESC, VIDEO_URL, GUIDE_URL, SORT, HIDDEN, SERVICE).
function readVideo(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const fields = {};
    if (!partial || has('title')) { const r = cleanText(b.title, TITLE_MAX, { required: true }); if (r.code) return { code: 'TITLE' }; fields.title = r.text; }
    if (!partial || has('description')) { const r = cleanText(b.description, DESC_MAX); if (r.code) return { code: 'DESC' }; fields.description = r.text; }
    if (!partial || has('videoUrl')) { const r = readLink(b.videoUrl, { required: true }); if (r.code) return { code: 'VIDEO_URL' }; fields.videoUrl = r.url; }
    if (!partial || has('guideUrl')) { const r = readLink(b.guideUrl); if (r.code) return { code: 'GUIDE_URL' }; fields.guideUrl = r.url; }
    if (!partial || has('sort')) { const r = readSort(b.sort); if (r.code) return { code: 'SORT' }; fields.sort = r.sort; }
    if (has('hidden')) { if (typeof b.hidden !== 'boolean') return { code: 'HIDDEN' }; fields.hidden = b.hidden; }
    if (has('serviceId')) {
        if (b.serviceId === null || b.serviceId === '' || b.serviceId === 0) fields.serviceId = null;
        else if (typeof b.serviceId === 'number' && Number.isInteger(b.serviceId) && b.serviceId > 0 && b.serviceId <= 1e12) fields.serviceId = b.serviceId;
        else if (typeof b.serviceId === 'string' && /^\d{1,12}$/.test(b.serviceId) && Number(b.serviceId) > 0) fields.serviceId = Number(b.serviceId);
        else return { code: 'SERVICE' };
    }
    return { fields };
}

// «2026-12-12 10:30:00» (UTC) → «2026-12»
const monthOf = (ts) => String(ts || '').slice(0, 7);

module.exports = {
    TITLE_MAX, DESC_MAX, URL_MAX, SORT_MAX, MAX_VIDEOS_DEFAULT, MAX_VIDEOS_CEIL, NEW_DAYS,
    cleanText, readLink, readSort, readVideo, monthOf,
};
