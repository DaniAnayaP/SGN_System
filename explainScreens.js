'use strict';
// ---------------------------------------------------------------------------
// «Explicar esta pantalla» · pieza 3 de la serie «Explicar» (Daniel, 2026-12-10, MAQUETA 2 aprobada con «Sí a las recomendaciones»): el mismo motor de las piezas 2.2 a 2.4 (fotos de la pantalla con los textos del Modo ayuda →
// presentación o video con voz, documentos con versión) llevado a las pantallas de Registros y de Catálogos. Lógica pura, sin base de datos ni servidor.
//
//   · Solo las pantallas de esta lista tienen el botón «Explicar»; sumar otra es agregar su renglón aquí, su hoja «Explicar esta pantalla» Y su hoja «Explicar esta sección» en el Árbol (colExplainScreenAuth y colExplainSectionAuth,
//     en la clasificación Botones de esa pantalla) y su página en EXPLAIN_SCREEN_PAGES de Dashboard.js.
//   · depth: la profundidad honesta de la MAQUETA 2 («Registros y cargas» y «Catálogos» = Intermedia). Esta pieza arma «Cómo se opera»; «Cómo funciona» de una pantalla llega en la siguiente.
//   · La «huella» de un documento de pantalla: lo que el documento dice de cada botón o zona que sale en sus fotos (su «para qué sirve» y su ejemplo del Modo ayuda). Se marca «Desactualizada» SOLO cuando alguno de esos
//     textos (su «para qué sirve» o su ejemplo) cambió o ya no existe. No se compara contra lo que hay en la pantalla en este momento: lo que se ve depende de la pestaña, de los permisos y de si hay datos, y marcaría «Desactualizada» sin que nada cambiara.
//
// «Explicar esta sección» · pieza 4 (Daniel, 2026-12-10, «que sigue»): una SECCIÓN es el apartado del menú donde viven varias de estas pantallas (la categoría de un área: «Operaciones TI › Catálogos», «C. Distribución › Cargas Manuales»).
//   · SECTIONS dice cuáles son (y el campo section de cada pantalla, a cuál pertenece); un test confirma que cada pantalla de verdad está en esa categoría del menú, en ese orden.
//   · El botón «Esta sección» solo sale si la sección tiene 2 o más pantallas con «Explicar». El documento de una sección se guarda con screen_key = «section:<clave>».
//   · La huella de una sección lleva, por cada pantalla de la lista, los textos del Modo ayuda de cada paso con los que se armó; es «Desactualizada» si alguno cambió o ya no existe, o si la lista de pantallas de la sección cambió.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const VERSION = 1; // la forma de la huella; si algún día cambia, las huellas viejas se ven como «sin huella» y no se marcan
const MAX_REASONS = 6;
const COLUMN = 'colExplainScreenAuth'; // la hoja del Árbol, en la clasificación Botones de cada pantalla (apagada por omisión)
const COLUMN_SECTION = 'colExplainSectionAuth'; // pieza 4: la hoja «Explicar esta sección», en la misma clasificación de cada pantalla de la sección (apagada por omisión)
const SECTION_PREFIX = 'section:';

// key = la clave de la pantalla en las rutas y en los documentos (explain_docs.screen_key); tableKey = la pantalla en TABLE_GRANT_PATHS de db.js (de ahí sale quién tiene la hoja); page = data-active-page de su página;
// nameKey = el nombre de la pantalla en el menú (public/i18n: menu.*), en el idioma del documento; section = la clave de su sección (SECTIONS). El orden de esta lista es el del menú dentro de cada sección.
const SCREENS = {
    // C. Distribución › Cargas Manuales
    ventas: { key: 'ventas', tableKey: 'ventas', page: 'cat-cargas-manuales-ventas', family: 'registros', depth: 'intermedia', nameKey: 'menu.cmVentasManuales', section: 'cargas-manuales' },
    registros: { key: 'registros', tableKey: 'registros', page: 'cat-cargas-manuales-registros', family: 'registros', depth: 'intermedia', nameKey: 'menu.cmRegistrosInformacion', section: 'cargas-manuales' },
    // Operaciones TI › Catálogos (los catálogos de categorías de artículos y las marcas comparten la misma pantalla y los mismos botones)
    'categorias-inventario': { key: 'categorias-inventario', tableKey: 'categorias-inventario', page: 'cat-catalogos-centro-dist-categorias-inventario', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistCategoriasInventario', section: 'catalogos-ti' },
    'categorias-compra': { key: 'categorias-compra', tableKey: 'categorias-compra', page: 'cat-catalogos-centro-dist-categorias-compra', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistCategoriasCompra', section: 'catalogos-ti' },
    'categorias-almacenamiento': { key: 'categorias-almacenamiento', tableKey: 'categorias-almacenamiento', page: 'cat-catalogos-centro-dist-categorias-almacenamiento', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistCategoriasAlmacenamiento', section: 'catalogos-ti' },
    'categorias-rotacion': { key: 'categorias-rotacion', tableKey: 'categorias-rotacion', page: 'cat-catalogos-centro-dist-categorias-rotacion', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistCategoriasRotacion', section: 'catalogos-ti' },
    'categorias-manejo': { key: 'categorias-manejo', tableKey: 'categorias-manejo', page: 'cat-catalogos-centro-dist-categorias-manejo', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistCategoriasManejo', section: 'catalogos-ti' },
    marcas: { key: 'marcas', tableKey: 'marcas', page: 'cat-catalogos-centro-dist-marcas', family: 'catalogos', depth: 'intermedia', nameKey: 'menu.catCentroDistMarcas', section: 'catalogos-ti' },
};

// Las secciones: dónde viven en el menú (departamento / área / categoría de public/data/menu.json) y cómo se llaman (area + categoría, en el idioma del documento).
const SECTIONS = {
    'cargas-manuales': { key: 'cargas-manuales', areaNameKey: 'menu.area.distributionCenter', nameKey: 'menu.catCargasManuales', path: { sectionId: 'supply-chain', itemId: 'sc-area-distribution-center', categoryId: 'cat-cargas-manuales' } },
    'catalogos-ti': { key: 'catalogos-ti', areaNameKey: 'menu.area.itOperations', nameKey: 'menu.catCatalogos', path: { sectionId: 'information-technology', itemId: 'it-area-operations', categoryId: 'cat-catalogos' } },
};

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const get = (key) => (has(SCREENS, key) ? SCREENS[key] : null);
const byPage = (page) => Object.values(SCREENS).find((s) => s.page === page) || null;
const list = () => Object.values(SCREENS);

// ---- secciones (pieza 4) ----
const getSection = (key) => (has(SECTIONS, key) ? SECTIONS[key] : null);
const isSectionKey = (screenKey) => typeof screenKey === 'string' && screenKey.startsWith(SECTION_PREFIX) && !!getSection(screenKey.slice(SECTION_PREFIX.length));
const sectionOfKey = (screenKey) => (isSectionKey(screenKey) ? getSection(screenKey.slice(SECTION_PREFIX.length)) : null); // 'section:catalogos-ti' → la sección
const sectionKey = (section) => `${SECTION_PREFIX}${section.key}`; // la clave con la que se guarda el documento (explain_docs.screen_key)
const sectionScreens = (section) => list().filter((s) => s.section === section.key);
// la sección de una pantalla, solo si tiene 2 o más pantallas con «Explicar» (con una sola no hay nada que juntar)
const sectionOf = (screen) => { const s = screen && screen.section ? getSection(screen.section) : null; return s && sectionScreens(s).length >= 2 ? s : null; };
const listSections = () => Object.values(SECTIONS).filter((s) => sectionScreens(s).length >= 2);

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
        const entry = has(dict, item.k) ? dict[item.k] : null;
        if (!entry || typeof entry.what !== 'string') reasons.push({ type: 'removed', kind: 'screen', name: item.name });
        else if (hash(textsOf(entry)) !== item.h) reasons.push({ type: 'changed', kind: 'screen', name: item.name });
    });
    if (!reasons.length) return { stale: false, known: true, reasons: [], more: 0 };
    return { stale: true, known: true, reasons: reasons.slice(0, MAX_REASONS), more: Math.max(0, reasons.length - MAX_REASONS) };
}

// ---- la huella de una SECCIÓN (pieza 4) ----
// entries = una por cada pantalla de la sección, en su orden: { screen: { key }, name, included, steps: [{ key, name, what, example }] }; included = false: la pantalla salió «falta armar» (sin pasos).
// Devuelve { v, kind: 'section', section, sig, order, items: [{ k, kind: 'section-screen', name, included, sub: [{ k, name, h }] }] }.
function sectionFingerprint(section, entries) {
    const items = (Array.isArray(entries) ? entries : []).filter((e) => e && e.screen && e.screen.key).map((e) => ({
        k: String(e.screen.key), kind: 'section-screen', name: clean(e.name, 80) || String(e.screen.key), included: e.included === true,
        sub: e.included === true ? fingerprint(e.steps).items.map((i) => ({ k: i.k, name: i.name, h: i.h })) : [],
    }));
    const order = hash(items.map((i) => i.k));
    return { v: VERSION, kind: 'section', section: String(section && section.key), sig: hash({ order, items: items.map((i) => [i.k, i.included, i.sub.map((s) => [s.k, s.h])]) }), order, items };
}

// Compara la huella guardada con el Modo ayuda de hoy y con la lista de pantallas de la sección de hoy (currentScreens = sectionScreens(section); nameOf(screen) = su nombre en el idioma del documento).
// Razones: { type: 'removed', kind: 'sectionScreen', name } (la pantalla ya no es de la sección), { type: 'added', kind: 'sectionScreen', name } (hay una pantalla nueva en la sección),
// y de cada paso de cada pantalla incluida: { type: 'changed' | 'removed', kind: 'screen', name: «Pantalla › Paso» }.
function compareSection(stored, dict, currentScreens, nameOf) {
    if (!stored || stored.v !== VERSION || stored.kind !== 'section' || !Array.isArray(stored.items) || !dict || typeof dict !== 'object') return { stale: false, known: false, reasons: [], more: 0 };
    const reasons = [];
    const current = new Set((currentScreens || []).map((s) => s.key));
    const stor = new Set(stored.items.map((i) => i.k));
    stored.items.forEach((item) => { if (!current.has(item.k)) reasons.push({ type: 'removed', kind: 'sectionScreen', name: item.name }); });
    (currentScreens || []).forEach((s) => { if (!stor.has(s.key)) reasons.push({ type: 'added', kind: 'sectionScreen', name: typeof nameOf === 'function' ? nameOf(s) : s.key }); });
    stored.items.forEach((item) => {
        if (!current.has(item.k) || !item.included) return;
        (item.sub || []).forEach((sub) => {
            const entry = has(dict, sub.k) ? dict[sub.k] : null;
            const name = `${item.name} › ${sub.name}`;
            if (!entry || typeof entry.what !== 'string') reasons.push({ type: 'removed', kind: 'screen', name });
            else if (hash(textsOf(entry)) !== sub.h) reasons.push({ type: 'changed', kind: 'screen', name });
        });
    });
    if (!reasons.length) return { stale: false, known: true, reasons: [], more: 0 };
    return { stale: true, known: true, reasons: reasons.slice(0, MAX_REASONS), more: Math.max(0, reasons.length - MAX_REASONS) };
}

module.exports = {
    SCREENS, SECTIONS, COLUMN, COLUMN_SECTION, SECTION_PREFIX, VERSION, MAX_REASONS,
    get, byPage, list, fingerprint, compare,
    getSection, isSectionKey, sectionOfKey, sectionKey, sectionScreens, sectionOf, listSections, sectionFingerprint, compareSection,
};
