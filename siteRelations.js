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
const MAX_IMPORT_ROWS = 20000; // lo que se lee de un archivo para importar (más no es una relación de sitios)
const MAX_PROBLEMS = 200;      // cuántos renglones con problema devuelve la vista previa (el conteo sí es total)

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

// La vista previa de importar la relación desde un archivo cargado (Registros Información): cada renglón trae la abreviatura (columna aliasAt) y el sitio (columna siteAt: el código del sistema o el nombre de su sucursal).
// sites = [{ code, sucursal }] (todos los del cliente); resolver = lo que ya hay guardado; rows = los renglones del archivo (matrices de celdas).
// Cada renglón con dato queda en UNA de estas clases: new (se agrega), already (ya estaba igual), ownCode (la abreviatura es el propio código de ese sitio: no hace falta), incomplete (le falta la abreviatura o el sitio), tooLong,
// noSite (el sitio del renglón no es ninguno del sistema), isCode (la abreviatura es el código de OTRO sitio), taken (ya es de otro sitio en lo guardado) y conflict (el archivo la manda a dos sitios distintos: no se agrega ninguna de las dos).
// → { total, counts, items: [{ alias, siteCode, row }] (los que se agregan, sin repetir), problems: [{ row, alias, site, reason }] (hasta MAX_PROBLEMS), problemsTotal, truncated }
function planImport(rows, aliasAt, siteAt, sites, resolver) {
    const byCode = new Map(); const byName = new Map(); const nameCount = new Map();
    (sites || []).forEach((s) => {
        byCode.set(keyOf(s.code), s.code);
        const n = keyOf(s.sucursal);
        if (n) { nameCount.set(n, (nameCount.get(n) || 0) + 1); byName.set(n, s.code); }
    });
    const siteOfCell = (raw) => { const k = keyOf(raw); if (byCode.has(k)) return byCode.get(k); return k && nameCount.get(k) === 1 ? byName.get(k) : ''; }; // un nombre de sucursal repetido no sirve para saber el sitio
    const limited = (rows || []).slice(0, MAX_IMPORT_ROWS);
    const entries = [];
    const sitesOfKey = new Map(); // abreviatura (llave) → los sitios a los que la manda el archivo
    limited.forEach((row, i) => {
        const aliasRaw = cleanAlias(row[aliasAt]); const siteRaw = cleanAlias(row[siteAt]);
        if (!aliasRaw && !siteRaw) return; // renglón vacío: ni se cuenta
        const entry = { row: i + 1, alias: aliasRaw, site: siteRaw, siteCode: siteOfCell(siteRaw), cls: '' };
        entries.push(entry);
        const key = keyOf(aliasRaw);
        if (key && entry.siteCode) { if (!sitesOfKey.has(key)) sitesOfKey.set(key, new Set()); sitesOfKey.get(key).add(entry.siteCode); }
    });
    const counts = { new: 0, already: 0, ownCode: 0, incomplete: 0, tooLong: 0, noSite: 0, isCode: 0, taken: 0, conflict: 0 };
    const items = []; const problems = []; const added = new Set();
    let problemsTotal = 0;
    entries.forEach((e) => {
        const key = keyOf(e.alias);
        if (!e.alias || !e.site) e.cls = 'incomplete';
        else if (e.alias.length > MAX_ALIAS_LENGTH) e.cls = 'tooLong';
        else if (!e.siteCode) e.cls = 'noSite';
        else if (resolver.codes.has(key)) e.cls = keyOf(e.siteCode) === key ? 'ownCode' : 'isCode';
        else if (resolver.aliasMap.has(key)) e.cls = resolver.aliasMap.get(key) === keyOf(e.siteCode) ? 'already' : 'taken';
        else if (sitesOfKey.get(key).size > 1) e.cls = 'conflict';
        else e.cls = 'new';
        if (e.cls === 'new') {
            if (added.has(key)) return; // la misma abreviatura del mismo sitio repetida en el archivo: se agrega una vez y no se cuenta de nuevo
            added.add(key);
            items.push({ alias: e.alias, siteCode: e.siteCode, row: e.row });
        }
        counts[e.cls] += 1;
        if (!['new', 'already', 'ownCode'].includes(e.cls)) { problemsTotal += 1; if (problems.length < MAX_PROBLEMS) problems.push({ row: e.row, alias: e.alias, site: e.site, reason: e.cls }); }
    });
    return { total: entries.length, counts, items, problems, problemsTotal, truncated: (rows || []).length > MAX_IMPORT_ROWS };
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

module.exports = { MAX_ALIAS_LENGTH, MAX_IMPORT_ROWS, keyOf, cleanAlias, buildResolver, checkAlias, planImport, summarizeCodes };
