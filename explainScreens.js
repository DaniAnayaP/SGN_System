'use strict';
// ---------------------------------------------------------------------------
// «Explicar esta pantalla» · pieza 3 de la serie «Explicar» (Daniel, 2026-12-10, MAQUETA 2 aprobada con «Sí a las recomendaciones»): el mismo motor de las piezas 2.2 a 2.4 (fotos de la pantalla con los textos del Modo ayuda →
// presentación o video con voz, documentos con versión) llevado a las pantallas de Registros y de Catálogos. Lógica pura, sin base de datos ni servidor.
//
//   · Solo las pantallas de esta lista tienen el botón «Explicar» (por ahora «Registros Información» y UN catálogo sencillo, «Nuestras Marcas»); sumar otra es agregar su renglón aquí, su hoja «Explicar esta pantalla» en el Árbol
//     (colExplainScreenAuth, en la clasificación Botones de esa pantalla) y su página en EXPLAIN_SCREEN_PAGES de Dashboard.js.
//   · depth: la profundidad honesta de la MAQUETA 2 («Registros y cargas» y «Catálogos» = Intermedia). Esta pieza arma «Cómo se opera»; «Cómo funciona» de una pantalla llega en la siguiente.
//   · La «huella» de un documento de pantalla: lo que el documento dice de cada botón o zona que sale en sus fotos (su «para qué sirve» y su ejemplo del Modo ayuda). Se marca «Desactualizada» SOLO cuando alguno de esos
//     textos (su «para qué sirve» o su ejemplo) cambió o ya no existe. No se compara contra lo que hay en la pantalla en este momento: lo que se ve depende de la pestaña, de los permisos y de si hay datos, y marcaría «Desactualizada» sin que nada cambiara.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const VERSION = 1; // la forma de la huella; si algún día cambia, las huellas viejas se ven como «sin huella» y no se marcan
const MAX_REASONS = 6;
const COLUMN = 'colExplainScreenAuth'; // la hoja del Árbol, en la clasificación Botones de cada pantalla (apagada por omisión)

// key = la clave de la pantalla en las rutas y en los documentos (explain_docs.screen_key); tableKey = la pantalla en TABLE_GRANT_PATHS de db.js (de ahí sale quién tiene la hoja); page = data-active-page de su página;
// nameKey = el nombre de la pantalla en el menú (public/i18n: menu.*), en el idioma del documento.
const SCREENS = {
    registros: { key: 'registros', tableKey: 'registros', page: 'cat-cargas-manuales-registros', family: 'registros', depth: 'intermedia', nameKey: 'menu.cmRegistrosInformacion' },
    marcas: { key: 'marcas', tableKey: 'marcas', page: 'cat-catalogos-centro-dist-marcas', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistMarcas' },
};

const get = (key) => (Object.prototype.hasOwnProperty.call(SCREENS, key) ? SCREENS[key] : null);
const byPage = (page) => Object.values(SCREENS).find((s) => s.page === page) || null;
const list = () => Object.values(SCREENS);

// JSON con las llaves en orden: dos textos iguales dan siempre el mismo resultado
function stable(value) {
    return JSON.stringify(value, (key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, k) => { o[k] = v[k]; return o; }, {}) : v));
}
const hash = (value) => crypto.createHash('sha1').update(stable(value)).digest('hex').slice(0, 12);
// misma limpieza y MISMOS topes que usa analysisExplain.buildOperateModel con cada paso (cleanText 520 / 360): lo que se guarda al armar y lo que se lee hoy del diccionario deben cortarse igual, si no un texto largo siempre saldría «cambiado»
const clean = (text, max) => String(text == null ? '' : text).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim(); // el último trim: si el corte cae justo después de un espacio, el modelo (que ya cortó una vez) y el diccionario deben dar lo mismo
const WHAT_MAX = 520;
const EXAMPLE_MAX = 360;

// lo que dice el Modo ayuda de una clave (help.<clave>): su «para qué sirve» y su ejemplo. El nombre NO cuenta: sale de la propia pantalla (su etiqueta) y no del diccionario, así que el servidor no lo puede volver a leer.
const textsOf = (entry) => ({ what: clean(entry && entry.what, WHAT_MAX), example: clean(entry && entry.example, EXAMPLE_MAX) });

// steps = los pasos del documento [{ key, name, what, example }] (lo que sale en cada lámina). Devuelve { v, kind, sig, order, items: [{ k, kind, name, h }] }.
function fingerprint(steps) {
    const items = (Array.isArray(steps) ? steps : []).filter((s) => s && s.key).map((s) => ({ k: String(s.key), kind: 'screen', name: clean(s.name, 80) || String(s.key), h: hash(textsOf(s)) }));
    const order = hash(items.map((i) => i.k));
    return { v: VERSION, kind: 'screen', sig: hash({ order, items: items.map((i) => [i.k, i.h]) }), order, items };
}

// stored = la huella guardada con el documento; dict = el Modo ayuda de hoy en el idioma del documento (public/i18n/<idioma>.json › help).
// Devuelve { stale, known, reasons: [{ type: 'changed' | 'removed', kind: 'screen', name }], more }.
function compare(stored, dict) {
    if (!stored || stored.v !== VERSION || stored.kind !== 'screen' || !Array.isArray(stored.items) || !dict || typeof dict !== 'object') return { stale: false, known: false, reasons: [], more: 0 };
    const reasons = [];
    stored.items.forEach((item) => {
        const entry = Object.prototype.hasOwnProperty.call(dict, item.k) ? dict[item.k] : null;
        if (!entry || typeof entry.what !== 'string') reasons.push({ type: 'removed', kind: 'screen', name: item.name });
        else if (hash(textsOf(entry)) !== item.h) reasons.push({ type: 'changed', kind: 'screen', name: item.name });
    });
    if (!reasons.length) return { stale: false, known: true, reasons: [], more: 0 };
    return { stale: true, known: true, reasons: reasons.slice(0, MAX_REASONS), more: Math.max(0, reasons.length - MAX_REASONS) };
}

module.exports = { SCREENS, COLUMN, VERSION, MAX_REASONS, get, byPage, list, fingerprint, compare };
