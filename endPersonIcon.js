'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Nombre e ÍCONO propios de la pantalla de inicio (Daniel, 2026-12-12: «yo ponerle el nombre que quiera… que la imagen pueda ponerla yo… pero que sí diga by Geipsa»).
// Lógica PURA (validación) y la que arma el ícono: la imagen que escoge la persona (o el logo de Umbral, el ícono de fábrica) + la BANDA «by Geipsa» abajo. La banda la pone SIEMPRE el servidor, nunca la página: no hay ningún campo
// que la apague. La banda es un PNG ya dibujado (public/icons/by-geipsa-band.png, 512×108: fondo oscuro translucido + el texto) para que el servidor no dependa de fuentes del sistema; su alto es 108/512 (21 %) del ícono.
// El texto de la banda está en UN solo lugar: ese archivo (y la constante BAND_TEXT de abajo, que solo documenta qué dice).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ec = require('./endCustomers');

const BAND_TEXT = 'by Geipsa';
const BAND_RATIO = 108 / 512;                   // alto de la banda / alto del ícono
const MODES = ['initial', 'image', 'sgn'];      // «Color e inicial» · «Mi imagen» · «Ícono original»
const COLOR_COUNT = 8;                          // los 8 colores de la pantalla (el servidor solo guarda cuál; los tonos están en la página)
const LETTERS_MAX = 2;
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;        // la imagen que llega (ya recortada en cuadro por la página); el servidor la revisa, la reduce y la guarda en JPEG
const IMAGE_MAX_DATA_URL = Math.ceil(IMAGE_MAX_BYTES * 4 / 3) + 64;
const BASE_SIDE = 512;
const SIZES = [180, 192, 512];                  // 180 = apple-touch-icon; 192 y 512 = manifiesto
const INPUT_PIXELS = 50e6;                      // tope de píxeles de entrada (contra bombas de descompresión)
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;         // 32 bytes al azar en base64url
const newToken = () => crypto.randomBytes(32).toString('base64url');

const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

// Lo que manda la pantalla al guardar el ícono. Todo se revisa aquí; lo que no se conoce se ignora (no hay campo para quitar la banda).
// → { code } con el primer error, o { fields: { mode, color, letters, image } } (image = «data URL» ya revisada o null)
function readIcon(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (typeof b.mode !== 'string' || !MODES.includes(b.mode)) return { code: 'ICON_MODE' };
    const mode = b.mode;
    let color = 0; let letters = '';
    if (mode === 'initial') {
        if (b.color !== undefined) { if (!Number.isInteger(b.color) || b.color < 0 || b.color >= COLOR_COUNT) return { code: 'ICON_COLOR' }; color = b.color; }
        if (b.letters !== undefined) {
            if (typeof b.letters !== 'string') return { code: 'ICON_LETTERS' };
            letters = oneLine(b.letters);
            if (Array.from(letters).length > LETTERS_MAX || !/^[\p{L}\p{N}]*$/u.test(letters)) return { code: 'ICON_LETTERS' };
        }
    }
    let parsed = null;
    if (mode !== 'sgn') {
        parsed = typeof b.image === 'string' && b.image.length <= IMAGE_MAX_DATA_URL ? ec.parseImage(b.image, IMAGE_MAX_BYTES) : null;
        if (!parsed) return { code: 'ICON_IMAGE' };
    }
    return { fields: { mode, color, letters: letters.toUpperCase(), image: parsed } };
}

// La imagen que llega → el «arte base» de 512×512 en JPEG, cuadrada, sin transparencia y SIN los datos ocultos de la cámara. null si no es una imagen de verdad.
async function buildBase(parsed) {
    const sharp = require('sharp');
    try {
        return await sharp(parsed.data, { limitInputPixels: INPUT_PIXELS, failOn: 'error' }).rotate().resize(BASE_SIDE, BASE_SIDE, { fit: 'cover', position: 'centre' }).flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer();
    } catch { return null; }
}

// El armador de íconos: arte base (JPEG) o el neutral de SGN + la banda, a un tamaño. Se guarda en memoria lo ya armado (tope de entradas).
function createIconComposer({ publicDir, fs, path }) {
    const bandFile = path.join(publicDir, 'icons', 'by-geipsa-band.png');
    const neutralFile = path.join(publicDir, 'icons', 'umbral-1024.png');
    const bandCache = new Map(); const out = new Map(); let neutral = null;
    async function bandFor(size) {
        if (!bandCache.has(size)) bandCache.set(size, await require('sharp')(bandFile).resize(size, Math.round(size * BAND_RATIO), { fit: 'fill' }).png().toBuffer());
        return bandCache.get(size);
    }
    const neutralBase = () => { if (!neutral) neutral = fs.readFileSync(neutralFile); return neutral; };
    // key: algo que cambia cuando cambia el ícono (token + versión)
    async function compose(key, base, size) {
        if (!SIZES.includes(size)) return null;
        const k = `${key}:${size}`;
        if (out.has(k)) return out.get(k);
        const band = await bandFor(size);
        const png = await require('sharp')(base || neutralBase()).resize(size, size, { fit: 'cover' }).flatten({ background: '#ffffff' }).composite([{ input: band, left: 0, top: size - Math.round(size * BAND_RATIO) }]).png().toBuffer();
        if (out.size >= 120) out.delete(out.keys().next().value); // tope de lo guardado en memoria (cada PNG pesa unos cientos de KB como mucho)
        out.set(k, png);
        return png;
    }
    return { compose };
}

module.exports = { BAND_TEXT, BAND_RATIO, MODES, COLOR_COUNT, LETTERS_MAX, IMAGE_MAX_BYTES, IMAGE_MAX_DATA_URL, SIZES, TOKEN_RE, newToken, readIcon, buildBase, createIconComposer };
