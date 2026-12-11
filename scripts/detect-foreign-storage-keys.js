// ---------------------------------------------------------------------------
// SOLO LECTURA: busca en la base los archivos (llaves de R2) guardados FUERA de la carpeta de su empresa. Sirve para saber si, antes de cerrar el hueco
// (ver storageKeys.js), alguien guardó en su Material de apoyo o en sus fotos de evidencia la llave de un archivo de OTRA empresa.
//
//   node scripts/detect-foreign-storage-keys.js <ruta-de-la-base.sqlite>      (o con la variable DB_PATH)
//   node scripts/detect-foreign-storage-keys.js <ruta> --json                 (salida en JSON)
//
// No abre la base para escribir, no la migra, no toca R2 ni la red. Muestra, de cada hallazgo: la tabla, la fila, la empresa dueña de la fila, la columna y la llave
// (recortada). Tres clases: «OTRA-EMPRESA» (la llave está en la carpeta de otra empresa: lo grave), «FORMA-INSEGURA» («..», «\», diagonales dobles…) y «SIN-CARPETA» (no
// empieza por la carpeta de ninguna empresa). Además lista las llaves que dos empresas distintas tienen guardadas a la vez (señal de que se copió una).
// ---------------------------------------------------------------------------
const path = require('path');
const Database = require('better-sqlite3');
const { hasUnsafeKeyShape } = require('../storageKeys');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const dbPath = args.find((a) => !a.startsWith('--')) || process.env.DB_PATH;
if (!dbPath) { console.error('Falta la ruta de la base: node scripts/detect-foreign-storage-keys.js <ruta.sqlite>'); process.exit(2); }
const db = new Database(path.resolve(dbPath), { readonly: true, fileMustExist: true });

const EVIDENCE_COLUMNS = {
    fuel_records: ['ticket_evidence', 'trip_km_before_evidence', 'trip_km_after_evidence'],
    fuel_loading_records: ['trip_before_evidence', 'trip_after_evidence', 'total_cost_evidence'],
    sku_items: ['evidence_front', 'evidence_back', 'evidence_left', 'evidence_right', 'evidence_top', 'evidence_bottom'],
    fixed_assets: ['evidence_front', 'evidence_back', 'evidence_left', 'evidence_right', 'evidence_top', 'evidence_bottom'],
};
const SKU_REQUEST_PHOTOS = ['evidenceFront', 'evidenceBack', 'evidenceLeft', 'evidenceRight', 'evidenceTop', 'evidenceBottom'];

// De qué empresa es la carpeta de una llave: «evidence/<id>/…» o «material-apoyo/<id>/…» → <id>; otra cosa → null.
function folderOwner(key) {
    const m = /^(?:evidence|material-apoyo)\/(\d+)\//.exec(key);
    return m ? Number(m[1]) : null;
}
function classify(key, clientId, kind) {
    const prefix = kind === 'material' ? 'material-apoyo' : 'evidence';
    if (hasUnsafeKeyShape(key)) return 'FORMA-INSEGURA';
    if (key.startsWith(`${prefix}/${clientId}/`)) return '';
    const owner = folderOwner(key);
    if (owner !== null && owner !== clientId) return 'OTRA-EMPRESA';
    if (owner !== null) return 'OTRA-EMPRESA'; // p. ej. una llave de evidencia en la columna de Material de apoyo, o al revés, aunque la empresa sea la misma
    return 'SIN-CARPETA';
}

const findings = [];
const seen = new Map(); // llave → Set(empresas)
function note(table, id, clientId, column, key, kind) {
    if (!key || typeof key !== 'string' || key.startsWith('data:')) return;
    if (!seen.has(key)) seen.set(key, new Set());
    seen.get(key).add(clientId);
    const cls = classify(key, clientId, kind);
    if (cls) findings.push({ clase: cls, tabla: table, fila: id, empresa: clientId, columna: column, llave: key.length > 140 ? `${key.slice(0, 137)}...` : key, dueñoDeLaCarpeta: folderOwner(key) });
}

const tableExists = (t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
let scanned = 0;
for (const [table, cols] of Object.entries(EVIDENCE_COLUMNS)) {
    if (!tableExists(table)) continue;
    for (const row of db.prepare(`SELECT id, client_id, ${cols.join(', ')} FROM ${table}`).all()) {
        cols.forEach((c) => { scanned += 1; note(table, row.id, row.client_id, c, row[c], 'evidence'); });
    }
}
if (tableExists('sku_requests')) {
    for (const row of db.prepare('SELECT id, client_id, data FROM sku_requests').all()) {
        let data = {};
        try { data = JSON.parse(row.data || '{}'); } catch { findings.push({ clase: 'JSON-ILEGIBLE', tabla: 'sku_requests', fila: row.id, empresa: row.client_id, columna: 'data', llave: '', dueñoDeLaCarpeta: null }); }
        SKU_REQUEST_PHOTOS.forEach((k) => { scanned += 1; note('sku_requests', row.id, row.client_id, `data.${k}`, data[k], 'evidence'); });
    }
}
if (tableExists('support_materials')) {
    for (const row of db.prepare('SELECT id, client_id, storage_key FROM support_materials').all()) {
        scanned += 1;
        note('support_materials', row.id, row.client_id, 'storage_key', row.storage_key, 'material');
    }
}
const shared = [...seen.entries()].filter(([, set]) => set.size > 1).map(([key, set]) => ({ llave: key.length > 140 ? `${key.slice(0, 137)}...` : key, empresas: [...set] }));

if (asJson) {
    console.log(JSON.stringify({ revisadas: scanned, hallazgos: findings, llavesEnVariasEmpresas: shared }, null, 2));
} else {
    console.log(`Llaves revisadas: ${scanned}`);
    const byClass = findings.reduce((acc, f) => { acc[f.clase] = (acc[f.clase] || 0) + 1; return acc; }, {});
    console.log(`Hallazgos: ${findings.length} ${JSON.stringify(byClass)}`);
    findings.forEach((f) => console.log(`  [${f.clase}] ${f.tabla}#${f.fila} empresa=${f.empresa} ${f.columna} → ${f.llave}${f.dueñoDeLaCarpeta !== null ? ` (carpeta de la empresa ${f.dueñoDeLaCarpeta})` : ''}`));
    console.log(`Llaves guardadas por más de una empresa: ${shared.length}`);
    shared.forEach((s) => console.log(`  ${s.llave} ← empresas ${s.empresas.join(', ')}`));
    if (!findings.length && !shared.length) console.log('Todo en orden: ninguna llave fuera de la carpeta de su empresa.');
}
db.close();
