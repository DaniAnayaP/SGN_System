'use strict';
// ---------------------------------------------------------------------------
// «Traer columnas de otros registros» (Daniel, 2026-12-10, «Sí a todo», Registros pieza 2).
// Un registro de tabla libre puede mostrar columnas de OTRO registro: se unen por una columna (Código ↔ Código por omisión; la persona puede elegir otra de cada lado).
//   · Son VIVAS: no se copian; cada vez que se abre la tabla se lee el valor vigente del otro registro (la tabla del origen sale de analysisSources.loadTable, que se guarda en memoria mientras no cambien sus datos).
//   · Son de SOLO LECTURA y no se guardan en ningún renglón: quitar una columna traída no toca el otro registro.
//   · Si la llave se repite en el origen se trae el renglón MÁS RECIENTE (el último que se agregó al origen) y se avisa; sin pareja sale «—».
// Lo que se guarda es la lista de vínculos, y vive en las cargas del propio registro: cada alta, cambio o quita es UNA carga más (source 'manual', acción 'cols') con la lista completa en su elección (config.links).
// Los vínculos de hoy son los de la carga vigente más reciente que trae `links`; anular esa carga devuelve los de antes. Así el Registro de cambios, «Anular» y el Reinicio del Sistema ya funcionan sin tablas nuevas.
// ---------------------------------------------------------------------------
const analysisSources = require('./analysisSources');
const flex = require('./flexRegistries');

const MAX_LINKS = 12; // vínculos (origen + columnas de unión) por registro
const MAX_LINK_COLS = 120; // columnas traídas en total por registro
const MAX_COLS_PER_LINK = 60;
const LINK_SID = /^l_/; // la llave estable de una columna traída empieza así (las del registro empiezan con k_): el servidor rechaza escribirles
const ASCII_ONLY = /^[\x00-\x7f]*$/;

// La forma en que se comparan las llaves: sin acentos, mayúsculas ni espacios de los lados (100013 y «100013 » son lo mismo). Igual que en el Análisis.
const normKey = (v) => {
    if (v === null || v === undefined) return '';
    const t = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v);
    if (ASCII_ONLY.test(t)) return t.trim().toLowerCase();
    return t.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
};
const fold = (v) => flex.foldName(v);
const clip = (v, n) => { const t = String(v == null ? '' : v); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// Los vínculos de hoy: los de la carga vigente más reciente que trae `links` (una carga «Cambio de columnas»). `loads` = flexVigenteLoads, en orden.
function currentLinks(loads) {
    let cur = [];
    (loads || []).forEach((l) => { if (l.config && Array.isArray(l.config.links)) cur = l.config.links; });
    return cur.map(cleanLink).filter(Boolean);
}
// ¿Esta carga es un «Cambio de columnas»?
const isLinkLoad = (load) => !!(load && load.config && Array.isArray(load.config.links));

// Un vínculo como se guarda: { id, source, sourceName, local, localName, remote, remoteName, cols: [{ sid, label }] }
function cleanLink(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').replace(/[^a-z0-9]/g, '').slice(0, 24);
    const source = String(raw.source || '').slice(0, 80);
    const local = String(raw.local || '').slice(0, 80);
    const remote = String(raw.remote || '').slice(0, 80);
    if (!id || !source || !local || !remote || !Array.isArray(raw.cols)) return null;
    const seen = new Set();
    const cols = [];
    raw.cols.forEach((c) => {
        const sid = String(c && c.sid || '').slice(0, 80);
        if (!sid || seen.has(sid)) return;
        seen.add(sid);
        cols.push({ sid, label: clip(c.label, 120) });
    });
    if (!cols.length) return null;
    return { id, source, sourceName: clip(raw.sourceName, 120), local, localName: clip(raw.localName, 120), remote, remoteName: clip(raw.remoteName, 120), cols: cols.slice(0, MAX_COLS_PER_LINK) };
}
const newLinkId = () => `l${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;

// El índice del origen: valor de unión → su renglón MÁS RECIENTE (el último de la tabla), más las llaves que se repiten. Se guarda con la tabla (WeakMap): cuando el origen cambia, su tabla se lee de nuevo y el índice se arma otra vez.
const indexCache = new WeakMap();
function lookupOf(table, remoteIdx) {
    let per = indexCache.get(table);
    if (!per) { per = new Map(); indexCache.set(table, per); }
    let hit = per.get(remoteIdx);
    if (hit) return hit;
    const lookup = new Map();
    const dup = new Map(); // llave normalizada → como se escribe (para el aviso)
    for (const row of table.rows) {
        const v = row[remoteIdx];
        const k = normKey(v);
        if (k === '') continue;
        if (lookup.has(k) && !dup.has(k)) dup.set(k, String(v));
        lookup.set(k, row);
    }
    hit = { lookup, dup };
    per.set(remoteIdx, hit);
    return hit;
}
// La tabla del registro de origen, como la ve el Análisis (columnas con llave estable `key`). Lanza error si no se puede leer.
const originTable = (clientId, isTest, originKey, lang) => analysisSources.loadTable(clientId, isTest, { key: originKey, kind: 'tabla' }, lang);

// Arma las columnas traídas del registro. columns = las columnas del propio registro (sin las traídas); originOf(key) = el registro de origen { key, name } si la persona puede verlo, o null.
// Devuelve { columns: [{ column, joinIdx, lookup, colIdx }], info: [...] }. `column` ya trae kind 'link', group 'link', su llave estable (sid) y la franja con el nombre del origen (cls/color); la clave de pantalla (key) la pone quien las agrega.
function resolve({ clientId, isTest, lang, columns, links, originOf, filterTable }) {
    const out = [];
    const info = [];
    const labels = new Map();
    const bump = (label) => labels.set(fold(label), (labels.get(fold(label)) || 0) + 1);
    columns.forEach((c) => bump(c.label || c.name));
    const colorOf = new Map();
    links.forEach((link) => {
        const item = { id: link.id, source: link.source, sourceName: link.sourceName, local: { sid: link.local, label: link.localName }, remote: { sid: link.remote, label: link.remoteName }, cols: [], missing: [], state: 'ok', dupKeys: 0, dupExamples: [] };
        info.push(item);
        const origin = originOf(link.source);
        if (!origin || origin.kind !== 'tabla') { item.state = 'no-origin'; item.cols = link.cols.map((c) => ({ sid: c.sid, label: c.label })); return; }
        item.sourceName = origin.name || link.sourceName || origin.key;
        const localIdx = columns.findIndex((c) => c.sid === link.local && c.kind === 'cell');
        let table = null;
        try { table = originTable(clientId, isTest, origin.key, lang); } catch (err) { item.state = 'error'; console.error('Registros: no se pudo leer el origen de las columnas traídas:', err && err.message); }
        if (table && filterTable) table = filterTable(origin, table) || table; // R2: del origen solo cuentan los renglones que quien mira puede ver (recorte por Sitio)
        if (!table) { item.cols = link.cols.map((c) => ({ sid: c.sid, label: c.label })); if (item.state === 'ok') item.state = 'error'; return; }
        const remoteIdx = table.columns.findIndex((c) => c.key === link.remote && c.kind === 'text');
        if (localIdx < 0) item.state = 'no-local';
        else if (remoteIdx < 0) item.state = 'no-remote';
        if (item.state !== 'ok') { item.cols = link.cols.map((c) => ({ sid: c.sid, label: c.label })); return; }
        const { lookup, dup } = lookupOf(table, remoteIdx);
        item.dupKeys = dup.size;
        item.dupExamples = [...dup.values()].slice(0, 3);
        if (!colorOf.has(origin.key)) colorOf.set(origin.key, colorOf.size % flex.CLASS_COLORS);
        link.cols.forEach((c) => {
            const ci = table.columns.findIndex((x) => x.key === c.sid && x.kind !== 'load');
            if (ci < 0) { item.missing.push(c.label || c.sid); return; }
            const base = table.columns[ci].label || table.columns[ci].name;
            const label = labels.has(fold(base)) ? `${base} (${item.sourceName})` : base;
            bump(label);
            item.cols.push({ sid: c.sid, label });
            out.push({
                column: { kind: 'link', group: 'link', name: `${base} · ${item.sourceName}`, label, srcKey: `l:${link.id}:${c.sid}`, sid: `l_${link.id}_${c.sid}`, cls: item.sourceName, color: colorOf.get(origin.key), link: { id: link.id, source: origin.key } },
                joinIdx: localIdx, lookup, colIdx: ci,
            });
        });
    });
    return { columns: out, info };
}
// El valor de una columna traída para un renglón: el de su pareja en el origen, o null.
function valueOf(lk, get) {
    const jv = get(lk.joinIdx);
    if (jv === null || jv === undefined || jv === '') return null;
    const row = lk.lookup.get(normKey(jv));
    if (!row) return null;
    const v = row[lk.colIdx];
    return v === undefined || v === '' ? null : v;
}

module.exports = { MAX_LINKS, MAX_LINK_COLS, MAX_COLS_PER_LINK, LINK_SID, normKey, currentLinks, isLinkLoad, cleanLink, newLinkId, lookupOf, originTable, resolve, valueOf };
