'use strict';
// Relación de Centros de costos (Daniel, 2026-12-09, «Sitio Sistema y Relaciones», pieza C; espejo de siteRelations.js).
// Cada cliente tiene UNA relación entre sus centros de costos del sistema (HAESPCDI) y las abreviaturas con que sus reportes los nombran (CD, CEDIS…). Todos los análisis Centralizados la usan para saber
// de qué centro es cada renglón. Estas son las funciones PURAS (sin base de datos): las comparten el servidor (recorte de renglones, rutas) y la pantalla de «Relaciones › Centro Costos».
//
//   · el código del sistema se vale solo: un renglón con HAESPCDI es de HAESPCDI sin pedirle nada a la relación (vía 'direct');
//   · si no es un código del sistema, se busca en la relación (vía 'relation'); si tampoco está, el renglón queda «sin centro» (vía 'none');
//   · una abreviatura es de UN solo centro y no puede ser el código de ningún centro de costos del sistema;
//   · se comparan sin importar mayúsculas ni espacios de más (CD = cd = « Cd »).
// Comparar, limpiar y resumir los códigos es lo MISMO que en la Relación de Sitios, por eso se toma de siteRelations.js; aquí solo cambia a quién pertenece la abreviatura (un centro) y los códigos de error (CR_*).

const siteRelations = require('./siteRelations');

const { MAX_ALIAS_LENGTH, keyOf, cleanAlias, summarizeCodes } = siteRelations;

// codes: los códigos de TODOS los centros del cliente (activos o no: un código es de quien lo creó para siempre); aliases: [{ aliasKey | alias, centerCode }]
// → { resolve(raw) → { key, center, via }, centerOf(raw), codes: Set, aliasMap: Map(llave → código del centro) }
function buildResolver(codes, aliases) {
    const codeSet = new Set((codes || []).map(keyOf).filter(Boolean));
    const aliasMap = new Map();
    (aliases || []).forEach((a) => { const key = a.aliasKey || keyOf(a.alias); if (key) aliasMap.set(key, keyOf(a.centerCode)); });
    function resolve(raw) {
        const key = keyOf(raw);
        if (!key) return { key: '', center: '', via: 'none' };
        if (codeSet.has(key)) return { key, center: key, via: 'direct' };
        if (aliasMap.has(key)) return { key, center: aliasMap.get(key), via: 'relation' };
        return { key, center: '', via: 'none' };
    }
    return { resolve, centerOf: (raw) => resolve(raw).center, codes: codeSet, aliasMap };
}

// De qué centro de costos es un valor tal cual viene en un renglón (CD → HAESPCDI): el código del centro en mayúsculas, o '' si no se reconoce. resolver = buildResolver(...).
function resolveCostCenter(raw, resolver) { return resolver.centerOf(raw); }

// ¿Se puede agregar esta abreviatura a este centro? → { ok: true, alias, key } o { ok: false, code } con el código del error:
//   CR_ALIAS_EMPTY, CR_ALIAS_TOO_LONG, CR_ALIAS_IS_CODE (es el código de un centro del sistema), CR_ALIAS_TAKEN (ya es de otro centro), CR_ALIAS_DUPLICATE (ya es de este mismo centro).
// resolver = buildResolver(...) con lo que ya hay guardado.
function checkAlias(raw, centerCode, resolver) {
    const alias = cleanAlias(raw);
    const key = keyOf(alias);
    if (!key) return { ok: false, code: 'CR_ALIAS_EMPTY' };
    if (alias.length > MAX_ALIAS_LENGTH) return { ok: false, code: 'CR_ALIAS_TOO_LONG' };
    if (resolver.codes.has(key)) return { ok: false, code: 'CR_ALIAS_IS_CODE' };
    if (resolver.aliasMap.has(key)) return { ok: false, code: resolver.aliasMap.get(key) === keyOf(centerCode) ? 'CR_ALIAS_DUPLICATE' : 'CR_ALIAS_TAKEN' };
    return { ok: true, alias, key };
}

module.exports = { MAX_ALIAS_LENGTH, keyOf, cleanAlias, buildResolver, resolveCostCenter, checkAlias, summarizeCodes };
