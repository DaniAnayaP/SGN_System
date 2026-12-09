'use strict';
// Relación de Sitios (Daniel, 2026-12-08, «Sitio Sistema y Relaciones», pieza A).
// Cada cliente tiene UNA relación entre sus sitios del sistema (HAESP) y las abreviaturas con que sus reportes los nombran (GAE, HAE…). Todos los análisis Centralizados la usan para saber
// de qué sitio es cada renglón. Estas son las funciones PURAS (sin base de datos): las comparten el servidor (recorte de renglones, rutas) y la pantalla de «Relaciones › Sitios».
//
//   · el código del sistema se vale solo: un renglón con HAESP es de HAESP sin pedirle nada a la relación (vía 'direct');
//   · si no es un código del sistema, se busca en la relación (vía 'relation'); si tampoco está, el renglón queda «sin sitio» (vía 'none');
//   · una abreviatura es de UN solo sitio y no puede ser el código de ningún sitio del sistema;
//   · se comparan sin importar mayúsculas ni espacios de más (GAE = gae = « Gae »).

const MAX_ALIAS_LENGTH = 40;

// La forma en que se comparan dos nombres: espacios juntos y de más fuera, y en mayúsculas.
const keyOf = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase();
// Cómo se guarda y se muestra una abreviatura: igual que la escribieron, solo sin espacios de más.
const cleanAlias = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();

// codes: los códigos de TODOS los sitios del cliente (activos o no: un código es de quien lo creó para siempre); aliases: [{ aliasKey | alias, siteCode }]
// → { resolve(raw) → { key, site, via }, siteOf(raw), codes: Set, aliasMap: Map(llave → código del sitio) }
function buildResolver(codes, aliases) {
    const codeSet = new Set((codes || []).map(keyOf).filter(Boolean));
    const aliasMap = new Map();
    (aliases || []).forEach((a) => { const key = a.aliasKey || keyOf(a.alias); if (key) aliasMap.set(key, keyOf(a.siteCode)); });
    function resolve(raw) {
        const key = keyOf(raw);
        if (!key) return { key: '', site: '', via: 'none' };
        if (codeSet.has(key)) return { key, site: key, via: 'direct' };
        if (aliasMap.has(key)) return { key, site: aliasMap.get(key), via: 'relation' };
        return { key, site: '', via: 'none' };
    }
    return { resolve, siteOf: (raw) => resolve(raw).site, codes: codeSet, aliasMap };
}

// ¿Se puede agregar esta abreviatura a este sitio? → { ok: true, alias, key } o { ok: false, code } con el código del error:
//   SR_ALIAS_EMPTY, SR_ALIAS_TOO_LONG, SR_ALIAS_IS_CODE (es el código de un sitio del sistema), SR_ALIAS_TAKEN (ya es de otro sitio), SR_ALIAS_DUPLICATE (ya es de este mismo sitio).
// resolver = buildResolver(...) con lo que ya hay guardado.
function checkAlias(raw, siteCode, resolver) {
    const alias = cleanAlias(raw);
    const key = keyOf(alias);
    if (!key) return { ok: false, code: 'SR_ALIAS_EMPTY' };
    if (alias.length > MAX_ALIAS_LENGTH) return { ok: false, code: 'SR_ALIAS_TOO_LONG' };
    if (resolver.codes.has(key)) return { ok: false, code: 'SR_ALIAS_IS_CODE' };
    if (resolver.aliasMap.has(key)) return { ok: false, code: resolver.aliasMap.get(key) === keyOf(siteCode) ? 'SR_ALIAS_DUPLICATE' : 'SR_ALIAS_TAKEN' };
    return { ok: true, alias, key };
}

// La columna «Sitio Sistema» de un análisis Centralizado (Daniel, 2026-12-08, pieza B): ¿qué pasa con los códigos que trae el archivo en su columna del sitio?
// entries: [[texto tal cual viene, renglones, de qué archivo (opcional)]]; la misma llave escrita de distintos modos (GAE, « gae ») cuenta como UN código. resolver = buildResolver(...).
// → { codes, rows, blank (renglones sin código), direct / relation / none: { codes, rows }, unknown: [{ code, rows, files }] (los de vía 'none', de más a menos renglones) }
function summarizeCodes(entries, resolver) {
    const byKey = new Map();
    let blank = 0;
    (entries || []).forEach(([text, rows, file]) => {
        const r = resolver.resolve(text);
        if (!r.key) { blank += rows; return; }
        let e = byKey.get(r.key);
        if (!e) { e = { code: cleanAlias(text), rows: 0, via: r.via, files: new Set() }; byKey.set(r.key, e); }
        e.rows += rows;
        if (file) e.files.add(file);
    });
    const out = { codes: byKey.size, rows: blank, blank, direct: { codes: 0, rows: 0 }, relation: { codes: 0, rows: 0 }, none: { codes: 0, rows: 0 }, unknown: [] };
    byKey.forEach((e) => {
        out.rows += e.rows;
        out[e.via].codes += 1; out[e.via].rows += e.rows;
        if (e.via === 'none') out.unknown.push({ code: e.code, rows: e.rows, files: [...e.files] });
    });
    out.unknown.sort((a, b) => b.rows - a.rows || a.code.localeCompare(b.code));
    return out;
}

module.exports = { MAX_ALIAS_LENGTH, keyOf, cleanAlias, buildResolver, checkAlias, summarizeCodes };
