'use strict';
// Rutas de los registros de TABLA LIBRE (kind 'tabla'): las mismas direcciones de /api/business/manual-registries/:key/... que los demás registros, pero con su propia lógica (flexRegistries.js).
// server.js las llama cuando registry.kind === 'tabla'. Todo lo del servidor que hace falta (permisos, bitácora, lock) llega en `deps`.
const ExcelJS = require('exceljs');
const flex = require('./flexRegistries');
const flexExcel = require('./flexExcel');
const downloadPresets = require('./downloadPresets');
const csvSafe = require('./csvSafe');
const SearchSyntax = require('./public/SearchSyntax.js');
const db = require('./db');
const analysisSources = require('./analysisSources');
const totalsCalc = require('./public/TotalsCalc.js');
const manualReg = require('./manualRegistries');
const flexLinks = require('./flexLinks'); // «Traer columnas de otros registros» (Daniel, 2026-12-10, Registros pieza 2)
const RegColors = require('./public/RegColors.js'); // Color de celda, renglón y columna (Daniel, 2026-12-10, Registros pieza 3)
const RegRules = require('./public/RegRules.js'); // Color AUTOMÁTICO por regla (Daniel, 2026-12-10): el mismo evaluador que usa la pantalla
const FlexTypes = require('./public/FlexTypes.js'); // «Tipo de dato» de cada columna: cómo se lee (Daniel, 2026-12-03)

const PAGE = 2000;
const CELL_BUDGET = 20000; // celdas (renglones x columnas) que se mandan para dibujar de una vez
const DISTINCT_LIMIT = 5000; // más valores distintos que esto: el filtro no ofrece la lista de casillas, solo escribir lo buscado (con 5,000 el menú abre en ~0.3 s)
const MESSAGES = {
    FLEX_CONFIG: 'La elección de columnas no es válida.', FLEX_DUP_NAME: 'Dos columnas se llaman igual: cambia el nombre de una.', FLEX_NO_KEY: 'Elige al menos una columna como llave (va hacia abajo).',
    IMPORT_TOO_MANY_COLUMNS: 'El archivo trae demasiadas columnas.', IMPORT_STAMP: 'El día y la hora no son válidos.', BAD_FILTER: 'El filtro no es válido.', BAD_COLUMN: 'Esa columna no existe.', BAD_ROW: 'El renglón no es válido.', ROW_NOT_FOUND: 'Ese renglón no existe.', BAD_CALCS: 'Los cálculos de la fila de totales no son válidos.', FLEX_NO_NAME: 'La columna necesita un nombre.', FLEX_NAME_LOCKED: 'El nombre de una llave o de un dato no se puede cambiar.',
    REG_SITE_OUT: 'Ese sitio no está en tu asignación: solo puedes agregar y cambiar renglones de tus sitios.', REG_SITE_BROKEN: 'La columna de Sitio de este registro ya no existe: pide a la administración que elija otra.',
    REG_ROW_FORBIDDEN: 'No tienes permiso para agregar o editar renglones.', REG_MANUAL_NO_KEY: 'Este registro no tiene columnas llave: cárgalo con «Elegir el papel de cada columna» y marca la llave para poder agregar y editar renglones a mano.',
    KEY_REQUIRED: 'Escribe la llave del renglón (todas las columnas llave).', ROW_EXISTS: 'Ya existe un renglón con esa llave.', ROW_DE_BAJA: 'Ese renglón existe pero está dado de baja.', ROW_NOT_DE_BAJA: 'Ese renglón no está dado de baja.',
    KEY_LOCKED: 'La llave de un renglón no se cambia: agrega uno nuevo y da de baja el anterior.', BAD_NUMBER: 'Ese valor no es un número.', VALUE_CLEAR: 'Una columna de número no se puede dejar vacía.', CELL_TOO_LONG: 'Un dato es demasiado largo (máximo 500 letras).',
    BAD_BODY: 'Los datos del renglón no son válidos.', MANUAL_NOT_LAST: 'No se puede: ese renglón tiene un cambio más reciente. Anula primero el último.', MANUAL_ERROR: 'No se pudo guardar. No se cambió nada.', LOAD_MANUAL: 'Una captura a mano no se vuelve a considerar ni se eliminan sus datos: se anula o se captura de nuevo.',
    REG_COLOR_FORBIDDEN: 'No tienes permiso para dar color para todos: puedes dar color solo para ti.', COLOR_BAD: 'El color o lo que quieres colorear no es válido.', COLOR_LIMIT: 'Ya hay demasiados colores puestos en este registro: quita algunos.', COLOR_CUSTOM_LIMIT: 'Ya tienes demasiados colores propios: quita alguno.',
    COLOR_RULE_BAD: 'La regla de color no es válida.', COLOR_RULE_COLUMN: 'Esa columna ya no existe.', COLOR_RULE_VALUE: 'El valor de la condición no es válido.', COLOR_RULE_LIMIT: 'Ya hay demasiadas reglas de color en este registro (máximo 20 tuyas y 20 de todos).', COLOR_RULE_NOT_FOUND: 'Esa regla ya no existe. Actualiza la pantalla.',
    REG_LINK_FORBIDDEN: 'No tienes permiso para traer columnas de otros registros.', REG_LINK_READONLY: 'Una columna traída de otro registro es de solo lectura: se cambia en su registro de origen.', LINK_ORIGIN: 'Ese registro no existe o no tienes permiso para verlo.',
    REG_LINK_SPECIFIC_CENTRAL: 'Un registro Centralizado no puede traer columnas de un registro Específico: sus datos solo los ve quien lo comparte.',
    REG_LINK_SPECIFIC_CREATOR: 'Un registro Específico solo trae columnas de otro Específico que creó la misma persona.',
    REG_LINK_SPECIFIC_LIST: 'Este registro se comparte con más personas o puestos que el de origen: compártelo con las mismas o con menos para traer sus columnas.',
    LINK_BAD: 'La unión o las columnas elegidas no son válidas.', LINK_NO_COLS: 'Marca al menos una columna para traer.', LINK_LIMIT: 'Ya hay demasiadas columnas traídas en este registro.', LINK_NOT_FOUND: 'Ese vínculo ya no existe. Actualiza la pantalla.',
    LINK_ALREADY: 'Esas columnas ya están traídas con esa unión.', LINK_NOT_LAST: 'No se puede: hay un cambio de columnas más reciente. Anula primero el último.', LINK_ERROR: 'No se pudo leer el registro de origen. No se cambió nada.',
    FLEX_ROLE_LOCKED: 'El papel de una columna de valor se define al cargar.', FLEX_ROLE_SAME: 'La columna ya tiene ese papel.', FLEX_LAST_KEY: 'Debe quedar al menos una columna llave en cada carga.',
    BAD_TYPE: 'Ese tipo de dato no es para esta columna.', FLEX_NO_DATES: 'Ninguna columna trae la fecha escrita en el nombre.', FLEX_KEY_CLASH: 'Hay renglones que se juntarían: no se cambió nada.', FLEX_ROLE_EMPTY: 'Hay renglones sin valor en esa columna: confirma para seguir.',
};
const compareText = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
const stampToDb = (iso) => {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 10 * 60000 || d.getFullYear() < 2000) return null;
    return d.toISOString().slice(0, 19).replace('T', ' ');
};

module.exports = function createFlexApi(deps) {
    const { regAbilities, regForbidden, regManageGate, regCanManage, hasCompleteCostCenter, changedByLabel, logTableChange, notifyButtonAction, buildContentDisposition, REG_TABLE, REG_LOADS_TABLE, regLoading, REG_MESSAGES, resolveDownloadPreset } = deps;
    const fail = (res, status, code) => res.status(status).json({ code, message: MESSAGES[code] || REG_MESSAGES[code] || REG_MESSAGES.IMPORT_FILE });

    // ---- Filtrar por color (Daniel, 2026-12-10, Registros: «Filtrar por color», en Búsqueda) ----
    // El filtro viaja dentro de cf junto a los de columna: { f, r, x, c: { k: ['#rrggbb', …], n: true, col: '<llave estable (sid) de la columna>' } }. Filtra RENGLONES por el color EFECTIVO que quien mira ve en sus celdas
    // (celda › renglón › columna; lo suyo sobre lo de todos; nunca lo de otra persona), sin importar de dónde sale ese color: así un color que se ponga solo, por regla, entra sin cambiar nada aquí.
    // Sin columna: el renglón pasa si ALGUNA de sus celdas lleva uno de los colores elegidos; «Sin color» (n) = ninguna de sus celdas lleva color. Con columna: la celda de esa columna lleva el color (o no lleva ninguno).
    const COLOR_FILTER_MAX = 40;
    function parseColorFilter(raw, columns) {
        if (typeof raw !== 'string' || !raw) return { filter: null };
        let spec;
        try { spec = JSON.parse(raw); } catch { return { filter: null }; } // un cf que no se lee ya lo rechaza parseFilter
        const c = spec && typeof spec === 'object' ? spec.c : null;
        if (!c || typeof c !== 'object' || Array.isArray(c)) return { filter: null };
        const list = Array.isArray(c.k) ? c.k : [];
        if (list.length > COLOR_FILTER_MAX) return { error: 'BAD_FILTER' };
        const want = new Set();
        for (const h of list) { const x = RegColors.clean(h); if (!x) return { error: 'BAD_FILTER' }; want.add(x); }
        const none = c.n === true || c.n === 1;
        if (!want.size && !none) return { filter: null };
        let idx = null;
        if (c.col !== undefined && c.col !== null && c.col !== '') {
            const sid = String(c.col);
            idx = columns.findIndex((x) => x.sid === sid);
            if (idx < 0) return { filter: null }; // una columna que ya no está se ignora (igual que un filtro de columna que ya no existe)
        }
        return { filter: { want, none, idx } };
    }
    // Lo que pinta este registro para quien mira (Daniel, 2026-12-10): lo que puso a mano (suyo y de todos) y las REGLAS de color automático (public/RegRules.js), ya compiladas contra las columnas de la consulta; el mismo resolver
    // (public/RegColors.js) que usa la pantalla. «hoy» de las fechas es el de quien mira (tz = minutos que su hora va detrás de UTC).
    function colorPack(req, registry, columns, tz) {
        const { clientId, isTestAccount } = req.user;
        const manual = db.listRegistryColors(clientId, isTestAccount, registry.key, req.user.sub);
        const raw = db.listRegistryColorRules(clientId, isTestAccount, registry.key, req.user.sub);
        const compiled = RegRules.compile(raw, columns, { today: RegRules.todayOf(tz) });
        return { manual, raw, compiled, res: RegColors.resolver(manual, compiled) };
    }
    // Los colores que quien mira ve en las columnas elegidas (idx = una columna; null = todas): colorsAt(rid, get) = los colores distintos de ese renglón (get = sus valores); painted = hay colores de celda o de renglón o reglas (si no, todos los renglones llevan lo mismo)
    function colorScope(pack, columns, idx) {
        const { manual, compiled, res } = pack;
        const sids = (idx === null ? columns.map((c) => c.sid) : [columns[idx].sid]).filter(Boolean);
        const base = new Set();
        sids.forEach((sid) => { const h = res.col(sid); if (h) base.add(h); });
        const hasRules = compiled.list.length > 0;
        const painted = hasRules || [manual.mine, manual.all].some((s) => s.cells.length || s.rows.length);
        const colorsAt = (rid, get) => {
            if (!painted || (!hasRules && !res.row(rid) && !res.hasCells(rid))) return base;
            const info = res.forRow(rid, get);
            const out = new Set();
            for (const sid of sids) { const h = info.at(sid); if (h) out.add(h); }
            return out;
        };
        return { painted, base, colorsAt };
    }
    function colorTest(pack, columns, f) {
        const scope = colorScope(pack, columns, f.idx);
        return { test: (rid, get) => { const s = scope.colorsAt(rid, get); if (f.none && !s.size) return true; for (const h of s) if (f.want.has(h)) return true; return false; } };
    }
    // ---- Recorte por SITIO (Daniel, 2026-12-11, pieza R2) ----
    // server.js decide QUIÉN tiene recorte (deps.siteClip: la columna designada del registro y lo que ve quien mira; sin columna designada contesta null y NADA de lo de abajo cambia). Aquí solo se ubican las columnas por su llave estable
    // y todo renglón pasa por el mismo `keep` antes de filtrarse, buscarse, contarse, sumarse, bajarse a Excel o traerse a otro registro.
    // la tabla de un registro de ORIGEN (para «Traer columnas») sin los renglones que quien mira no puede ver de ese origen
    const clipTable = (req, origin, table) => (deps.clipTable && origin ? deps.clipTable(req, origin, table) : table);
    function clipOf(req, registry, columns) {
        const sc = deps.siteClip ? deps.siteClip(req, registry) : null;
        if (!sc) return null;
        const at = (sid) => (sid ? columns.findIndex((c) => c.sid === sid && c.kind === 'cell') : -1);
        const siteAt = at(sc.cfg.site);
        const ccAt = at(sc.cfg.cc);
        const broken = (!!sc.cfg.site && siteAt < 0) || (!!sc.cfg.cc && ccAt < 0); // la columna designada ya no existe
        return { cfg: sc.cfg, ev: sc.ev, siteAt, ccAt, broken, mine: sc.mine, admin: sc.admin };
    }
    // ¿Este renglón lo ve quien mira? valueAt(posición de columna) = lo que trae. Sin recorte (ev null) o sin columna designada, siempre.
    const rowSeen = (clip, valueAt) => !clip || !clip.ev || (!clip.broken && clip.ev.keep(clip.siteAt >= 0 ? valueAt(clip.siteAt) : null, clip.ccAt >= 0 ? valueAt(clip.ccAt) : null));
    // Lo que dice la barra: la columna, el modo (all / clipped / blocked) y, para quien ve los renglones sin sitio (administración y quien creó el registro), cuántos son. Los cuenta una pasada por el registro que se recuerda mientras no cambie.
    const unsitedMemo = new Map();
    function siteInfo(req, registry, ctx) {
        const clip = ctx.clip;
        if (!clip || !deps.siteInfo) return null;
        const label = (i) => (i >= 0 ? (ctx.columns[i].label || ctx.columns[i].name) : '');
        let unsited = 0;
        const seesBlank = !clip.ev || clip.ev.mine;
        if (seesBlank && clip.cfg.site && !clip.broken) {
            const memoKey = `${req.user.clientId}:${req.user.isTestAccount ? 1 : 0}:${registry.key}:${clip.cfg.site}`;
            const sig = db.registrySignature(req.user.clientId, req.user.isTestAccount ? 1 : 0, registry.key);
            const hit = unsitedMemo.get(memoKey);
            if (hit && hit.sig === sig) unsited = hit.n;
            else {
                const all = { ...ctx, clip: null, filter: null, textTest: null, colorFilter: null, linkAt: null };
                let n = 0;
                scan(all, (get) => { const v = get(clip.siteAt); if (v === null || v === undefined || String(v).trim() === '') n += 1; return true; });
                unsited = n;
                unsitedMemo.set(memoKey, { sig, n });
                while (unsitedMemo.size > 50) unsitedMemo.delete(unsitedMemo.keys().next().value);
            }
        }
        return deps.siteInfo(req, registry, { labels: { site: label(clip.siteAt), cc: label(clip.ccAt) }, broken: clip.broken, unsited });
    }
    // ¿Quien mira puede ver ESTE renglón? Para leerlo, editarlo, darlo de baja o ver su registro de cambios. rid = «r:<número>» (con llave) o «a:<carga>:<posición>» (de una carga «tal cual»). Sin recorte, siempre.
    function ridSeen(req, registry, rid) {
        const sc = deps.siteClip ? deps.siteClip(req, registry) : null;
        if (!sc || !sc.ev) return true;
        const { clientId, isTestAccount } = req.user;
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const built = flex.buildColumns(loads, { tz: 0, lang: 'es' });
        const clip = clipOf(req, registry, built.columns);
        if (!clip || clip.broken) return false;
        const m = /^(r|a):(\d+)(?::(\d+))?$/.exec(String(rid || ''));
        if (!m) return false;
        if (m[1] === 'r') {
            const roles = loads.filter((l) => l.config.mode === 'roles').map((l) => l.id);
            const cur = db.flexManualRowRead(clientId, isTestAccount, registry.key, Number(m[2]), roles);
            if (!cur) return false;
            return rowSeen(clip, (i) => { const v = cur.cells[built.columns[i].srcKey.slice(2)]; return v === undefined || v === '' ? null : v; });
        }
        const load = loads.find((l) => l.id === Number(m[2]) && l.config.mode === 'asis');
        const block = load ? db.flexBlock(load.id) : null;
        const row = block ? block.rows[Number(m[3])] : null;
        if (!row) return false;
        const byName = new Map();
        built.columns.forEach((c, i) => { if (c.kind === 'cell') byName.set(c.srcKey.slice(2), i); });
        const cells = new Array(built.columns.length).fill(null);
        block.columns.forEach((name, k) => { const ci = byName.get(flex.foldName(name)); if (ci !== undefined) cells[ci] = row[k] === undefined ? null : row[k]; });
        return rowSeen(clip, (i) => cells[i]);
    }
    // Antes de escribir a mano un renglón: que el sitio (y centro) con que va a quedar sea de los de quien escribe (si no, desaparecería de su pantalla). cellText(columna) = lo que va a valer cada celda. true = puede seguir; si no, ya contestó el error.
    function siteWriteGate(req, res, registry, ctx, cellText) {
        const clip = clipOf(req, registry, ctx.columns);
        if (!clip || !clip.ev) return true;
        if (clip.broken) { fail(res, 409, 'REG_SITE_BROKEN'); return false; }
        if (rowSeen(clip, (i) => cellText(ctx.columns[i]))) return true;
        fail(res, 409, 'REG_SITE_OUT');
        return false;
    }
    // ---- lo que se ve: las columnas y los renglones de lo vigente ------------------------------------------------------------------------------------------------
    // Devuelve el contexto de una consulta: columnas, cargas, filtro. tz = minutos que la hora de quien mira va detrás de UTC (Date.getTimezoneOffset()).
    function context(req, registry, query, opts = {}) {
        const { clientId, isTestAccount } = req.user;
        const lang = query.lang === 'en' ? 'en' : 'es';
        const tz = Number.isFinite(Number(query.tz)) ? Number(query.tz) : 0;
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const built = flex.buildColumns(loads, { tz, lang });
        // el TIPO de cada columna (lo que la persona dejó guardado en su ⋮): decide cómo se lee cada celda; las de valor ya son números
        const savedFmt = db.getRegistryFormat(clientId, isTestAccount, registry.key);
        const types = flexExcel.typesOf(built.columns, savedFmt && savedFmt.format);
        built.columns.forEach((c, i) => { c.type = types[i]; }); // el Excel también lo lee de aquí
        const readers = built.columns.map((c, i) => (c.kind === 'cell' && types[i] ? FlexTypes.reader(types[i]) : null));
        const clip = clipOf(req, registry, built.columns); // R2: antes de agregar las columnas traídas, para que las posiciones sean las de las columnas propias
        // las columnas traídas de otros registros (Daniel, 2026-12-10, Registros pieza 2) van al final y SOLO donde se piden (opts.links: ver, filtrar, sumar y descargar la tabla); se leen del origen con el valor de unión de cada renglón (ver flexLinks.js)
        let linkAt = null;
        let linkInfo = [];
        if (opts.links) {
            const originOf = (key) => { const r = (deps.visibleRegistries ? deps.visibleRegistries(req) : []).find((x) => x.key === key && x.key !== registry.key && !linkRuleOf(req, registry, x)); return r ? { key: r.key, kind: r.kind, name: r.name || r.key, custom: r.custom, area: r.area } : null; };
            const made = flexLinks.resolve({ clientId, isTest: isTestAccount, lang, columns: built.columns.slice(), links: flexLinks.currentLinks(loads), originOf, filterTable: (origin, table) => clipTable(req, origin, table) });
            linkInfo = made.info;
            if (made.columns.length) {
                linkAt = new Map();
                made.columns.forEach((m) => { const idx = built.columns.length; m.column.key = `c${idx}`; built.columns.push(m.column); types.push(null); readers.push(null); linkAt.set(idx, m); });
            }
        }
        const parsed = flex.parseFilter(query.cf, built.columns);
        if (parsed.error) return { error: parsed.error };
        const colored = parseColorFilter(query.cf, built.columns);
        if (colored.error) return { error: colored.error };
        // con filtro por color (o si la ruta lo pide: opts.rules) se arman los colores de quien mira, con sus reglas; ruleUsed = las columnas que las reglas leen
        const pack = colored.filter || opts.rules ? colorPack(req, registry, built.columns, tz) : null;
        // las capturas a mano no traen columnas: si ya no queda ninguna carga de Excel que las defina (se anularon), no hay tabla que mostrar (al volver a considerar el Excel todo regresa)
        const rolesAll = loads.filter((l) => l.config.mode === 'roles');
        const rolesLoads = rolesAll.some((l) => !l.config.manual) ? rolesAll : [];
        const asisLoads = loads.filter((l) => l.config.mode === 'asis');
        const cargaIdx = built.columns.findIndex((c) => c.kind === 'carga');
        // «tal cual»: sin elegir carga se ve la última; con el filtro de la columna Carga, las que se elijan
        let scopeAsis = asisLoads.slice(-1);
        const cargaCond = parsed.filter && parsed.filter.conds.find((c) => c.idx === cargaIdx && c.set);
        if (cargaCond) scopeAsis = asisLoads.filter((l) => cargaCond.set.has(built.labels.get(l.id)));
        const text = String(query.text || '').trim().slice(0, 200);
        const textTest = text && SearchSyntax.ready('contains', text) ? SearchSyntax.compile('contains', text) : null;
        return { clientId, isTestAccount, lang, tz, loads, rolesLoads, asisLoads, scopeAsis, clip, columns: built.columns, classes: built.classes, labels: built.labels, filter: parsed.filter, colorFilter: colored.filter ? colorTest(pack, built.columns, colored.filter) : null, colorPack: pack, ruleUsed: pack ? pack.compiled.used : null, textTest, cargaIdx, registry, savedFmt, types, readers: readers.some(Boolean) ? readers : null, linkAt, linkInfo };
    }
    // Recorre los renglones que cumplen el filtro: los que tienen llave (en el orden en que se agregaron) y luego los de las cargas «tal cual» elegidas. onMatch(get, meta) con get(columna) → texto, número o null;
    // meta.rid dice de qué renglón es: «r:<número>» el que tiene llave, «a:<carga>:<posición>» el de una carga «tal cual» (el registro de cambios de cada renglón lo usa).
    // Si onMatch devuelve false, se detiene. Con `count` en false no se sigue contando después de parar.
    function scan(ctx, onMatch) {
        const { columns, filter } = ctx;
        const colByName = new Map();
        columns.forEach((c, i) => { if (c.kind === 'cell') colByName.set(c.srcKey.slice(2), i); });
        // R2: el recorte por Sitio de quien mira (null = ve todo o el registro no tiene columna de Sitio designada)
        const clip = ctx.clip && ctx.clip.ev ? ctx.clip : null;
        const clipOk = clip ? (get) => rowSeen(clip, get) : null;
        // con tipos de dato guardados, cada celda se lee con el tipo de su columna ANTES de filtrar, buscar, sumar o bajar a Excel (lo que no se puede leer se queda como venía)
        const typed = (raw) => { const rd = ctx.readers; return rd ? (i) => { const v = raw(i); return rd[i] ? rd[i](v) : v; } : raw; };
        // las columnas traídas de otros registros se leen del origen con el valor de unión de este renglón (ya con su tipo de dato)
        const linked = (get) => { const at = ctx.linkAt; return at ? (i) => { const lk = at.get(i); return lk ? flexLinks.valueOf(lk, get) : get(i); } : get; };
        const loadIds = ctx.rolesLoads.map((l) => l.id);
        // renglones con llave
        if (loadIds.length) {
            const valueMaps = new Map(); // solo las columnas de valor que el filtro usa se leen enteras; las demás se leen por tandas
            const needCols = new Set((filter ? filter.conds.map((c) => c.idx) : []).concat(ctx.ruleUsed ? [...ctx.ruleUsed] : []).filter((i) => columns[i] && columns[i].kind === 'value'));
            needCols.forEach((i) => valueMaps.set(i, db.flexColumnMap(columns[i].srcKey, loadIds)));
            let afterId = 0;
            for (;;) {
                const batch = db.flexListRows(ctx.clientId, ctx.isTestAccount, ctx.registry.key, loadIds, { afterId, limit: 5000 });
                if (!batch.length) break;
                afterId = batch[batch.length - 1].id;
                let vals = null; // los valores de las columnas que el filtro no usa se leen solo de las tandas de las que se arma un renglón para mostrar
                for (const r of batch) {
                    const rawGet = (i) => {
                        const c = columns[i];
                        if (c.kind === 'cell') { const v = r.cells[c.srcKey.slice(2)]; return v === undefined || v === '' ? null : v; }
                        if (c.kind === 'value') {
                            if (valueMaps.has(i)) { const v = valueMaps.get(i).get(r.id); return v === undefined ? null : v; }
                            if (!vals) vals = db.flexValuesFor(batch.map((x) => x.id), loadIds);
                            const v = vals.get(r.id) && vals.get(r.id).get(c.srcKey);
                            return v === undefined ? null : v;
                        }
                        return null;
                    };
                    const get = linked(typed(rawGet));
                    if (clipOk && !clipOk(get)) continue; // R2: lo que el recorte por Sitio no deja ver nunca entra al filtro, a la búsqueda, a la cuenta ni a la descarga
                    if (filter && !filter.matches(get)) continue;
                    if (ctx.textTest && !columns.some((c, i) => c.kind !== 'value' && ctx.textTest(flex.shownOf(get(i))))) continue;
                    if (ctx.colorFilter && !ctx.colorFilter.test(`r:${r.id}`, get)) continue; // el color (con las reglas) se lee de los valores ya leídos del renglón
                    if (onMatch(get, { rid: `r:${r.id}` }) === false) return;
                }
            }
        }
        // cargas «tal cual»
        for (const load of ctx.scopeAsis) {
            const block = db.flexBlock(load.id);
            if (!block) continue;
            const label = ctx.labels.get(load.id);
            const map = block.columns.map((name) => colByName.get(flex.foldName(name)));
            let at = -1;
            for (const row of block.rows) {
                at += 1;
                const cells = new Array(columns.length).fill(null);
                map.forEach((ci, k) => { if (ci !== undefined) cells[ci] = row[k] === undefined ? null : row[k]; });
                if (ctx.cargaIdx >= 0) cells[ctx.cargaIdx] = label;
                const get = linked(typed((i) => cells[i]));
                if (clipOk && !clipOk(get)) continue;
                if (filter && !filter.matches(get)) continue;
                if (ctx.textTest && !columns.some((c, i) => c.kind !== 'value' && ctx.textTest(flex.shownOf(get(i))))) continue;
                if (ctx.colorFilter && !ctx.colorFilter.test(`a:${load.id}:${at}`, get)) continue;
                if (onMatch(get, { rid: `a:${load.id}:${at}` }) === false) return;
            }
        }
    }
    const rowArray = (ctx, get) => ctx.columns.map((c, i) => { const v = get(i); return v === undefined ? null : v; });

    // ¿Se pueden agregar y editar renglones a mano en este registro? Hace falta al menos una columna llave (un registro cargado «tal cual» no tiene llave): la pantalla lo avisa en el botón bloqueado.
    const manualInfo = (ctx) => (ctx.rolesLoads.some((l) => !l.config.manual) && ctx.columns.some((c) => c.kind === 'cell' && c.group === 'key') ? { ok: true } : { ok: false, reason: ctx.rolesLoads.length ? 'no-key' : (ctx.asisLoads.length ? 'asis' : 'empty') });
    // ---- rutas ----------------------------------------------------------------------------------------------------------------------------------------------
    function dataRoute(req, res, registry) {
        const ctx = context(req, registry, req.query || {}, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        let total = 0;
        const rows = [];
        const rowKeys = []; // de qué renglón es cada fila (para su registro de cambios)
        // cuántos renglones se mandan para dibujar: máximo 2,000, y menos si la tabla es ancha (2,000 renglones x 35 columnas son 70 mil celdas y el navegador se traba al moverla); el resto se alcanza buscando, filtrando o descargando
        const pageRows = Math.max(200, Math.min(PAGE, Math.floor(CELL_BUDGET / Math.max(1, ctx.columns.length))));
        if (!ctx.filter && !ctx.textTest && !ctx.colorFilter && !(ctx.clip && ctx.clip.ev)) {
            // sin filtro (y sin recorte por Sitio): el total sale de contar y los primeros renglones de leer solo la primera página (no se recorren los 140 mil)
            const loadIds = ctx.rolesLoads.map((l) => l.id);
            const keyed = loadIds.length ? db.flexCountRows(ctx.clientId, ctx.isTestAccount, registry.key, loadIds) : 0;
            total = keyed + db.flexBlockCount(ctx.scopeAsis.map((l) => l.id));
            scan(ctx, (get, meta) => { rows.push(rowArray(ctx, get)); rowKeys.push(meta ? meta.rid : ''); return rows.length < pageRows; });
        } else {
            scan(ctx, (get, meta) => { total += 1; if (rows.length < pageRows) { rows.push(rowArray(ctx, get)); rowKeys.push(meta ? meta.rid : ''); } return true; });
        }
        const num = ctx.columns.map((c, i) => {
            if (c.kind === 'value' || ctx.types[i] === 'number') return true;
            if (ctx.types[i]) return false; // Texto, Fecha, Fecha y hora u Hora: no se suman
            return rows.length > 0 && rows.every((r) => r[i] === null || typeof r[i] === 'number') && rows.some((r) => typeof r[i] === 'number');
        });
        const lastLoad = ctx.loads.length ? ctx.loads[ctx.loads.length - 1] : null;
        // el formato que la persona dejó guardado para cada columna (número, sombreado, letra, encabezado): la tabla lo aplica y el Excel sale igual
        const savedFmt = ctx.savedFmt;
        const screenFmts = flexExcel.screenFormats(ctx.columns, savedFmt && savedFmt.format);
        res.set('Cache-Control', 'no-store');
        res.json({
            registry: { key: registry.key, kind: registry.kind, name: registry.name, custom: registry.custom, status: registry.status },
            classBorders: flexExcel.mergeFormat(savedFmt && savedFmt.format).classBd, // el contorno de cada clasificación (la pantalla lo dibuja y el Excel sale igual)
            classText: flexExcel.mergeFormat(savedFmt && savedFmt.format).classTx, // la letra de la franja de cada clasificación (Daniel, 2026-12-09)
            periods: [], lastLoad: lastLoad ? { id: lastLoad.id, createdAt: lastLoad.createdAt, stamp: lastLoad.stamp, fileName: lastLoad.fileName, loadedBy: lastLoad.loadedBy } : null,
            columns: ctx.columns.map((c, i) => ({ key: c.key, sid: c.sid, ...(c.kind === 'carga' || c.kind === 'link' ? {} : { id: flex.listIdOf(c) }), label: c.label, name: c.name, group: c.group, kind: c.kind, cls: c.cls, color: c.color, num: num[i], ...(c.link ? { link: c.link } : {}), ...(ctx.types[i] ? { type: ctx.types[i] } : {}), ...(screenFmts[i] ? { fmt: screenFmts[i] } : {}) })), classes: ctx.classes,
            // sid: la llave ESTABLE de cada columna (key es la posición: cambia si llegan columnas nuevas); el acomodo original se guarda con ella
            layout: db.getRegistryLayout(ctx.clientId, ctx.isTestAccount, registry.key),
            manual: manualInfo(ctx), links: ctx.linkInfo, colors: colorsOf(req, registry), rows, rowKeys, total, truncated: total > rows.length, scope: { asis: ctx.scopeAsis.map((l) => ctx.labels.get(l.id)), hasAsis: ctx.asisLoads.length > 0 }, siteClip: siteInfo(req, registry, ctx), ...regAbilities(req),
        });
    }
    function valuesRoute(req, res, registry) {
        // Filtros encadenados (Daniel, 2026-12-04): cf trae los filtros de LAS DEMÁS columnas (nunca el de esta) y la lista ofrece solo los valores que quedan en los renglones que los pasan; sin cf, todos los del registro
        const ctx = context(req, registry, req.query || {}, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const idx = ctx.columns.findIndex((c) => c.key === String(req.query.col || ''));
        if (idx < 0) return fail(res, 400, 'BAD_COLUMN');
        const seen = new Set();
        // con q (lo escrito en el buscador del filtro) se buscan entre TODOS los valores de la columna, sin el tope de la lista completa
        const typed = String(req.query.q || '').slice(0, 200);
        if (typed) {
            scan(ctx, (get) => { seen.add(flex.shownOf(get(idx))); return true; });
            res.set('Cache-Control', 'no-store');
            return res.json({ col: ctx.columns[idx].key, ...flex.searchValues(seen, String(req.query.mode || ''), typed, ctx.lang), query: true });
        }
        scan(ctx, (get) => { const v = get(idx); seen.add(flex.shownOf(v)); return seen.size <= DISTINCT_LIMIT; });
        const all = [...seen].sort(compareText);
        res.set('Cache-Control', 'no-store');
        res.json({ col: ctx.columns[idx].key, values: all.slice(0, DISTINCT_LIMIT), complete: all.length <= DISTINCT_LIMIT });
    }
    // La fila de totales (Daniel, 2026-11-27): suma o cuenta TODOS los renglones que pasan el filtro y el texto de la pantalla (no solo los que se dibujan). calcs = { columna: cálculo } (ver public/TotalsCalc.js).
    function totalsRoute(req, res, registry) {
        const ctx = context(req, registry, req.query || {}, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const parsed = totalsCalc.parseCalcs(req.query.calcs);
        if (parsed.error) return fail(res, 400, parsed.error);
        const at = new Map(ctx.columns.map((c, i) => [c.key, i]));
        const out = parsed.specs.size ? totalsCalc.compute(parsed.specs, (key) => at.get(key), (onRow) => scan(ctx, (get) => { onRow(get); return true; })) : { rows: 0, values: {} };
        res.set('Cache-Control', 'no-store');
        res.json(out);
    }
    async function exportRoute(req, res, registry) {
        const ctx = context(req, registry, req.query || {}, { links: true, rules: req.query.format === 'xlsx' });
        if (ctx.error) return fail(res, 400, ctx.error);
        const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
        const base = String(req.query.file || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || `Registro-${registry.key}`;
        // las columnas que la persona dejó visibles (cols = claves separadas por coma, en el orden en que las ve); sin cols, todas
        const asked = String(req.query.cols || '').split(',').map((k) => k.trim()).filter(Boolean);
        const picked = asked.map((k) => ctx.columns.findIndex((c) => c.key === k)).filter((i) => i >= 0);
        const only = asked.length && picked.length ? picked : null;
        // La fila de totales (Daniel, 2026-11-30: «Sí» a que el Excel la lleve): los cálculos que la persona eligió en la franja Σ de la pantalla (calcs) se hacen sobre TODO lo que pasa el filtro y bajan como un último renglón.
        // Solo en el Excel (el CSV es de datos y se vuelve a cargar) y solo con el permiso «Totales» del árbol; sin cálculos o sin permiso, el Excel sale como siempre.
        let totals = null;
        if (format === 'xlsx' && req.query.calcs && regAbilities(req).canTotals) {
            const parsedCalcs = totalsCalc.parseCalcs(req.query.calcs);
            if (parsedCalcs.error) return fail(res, 400, parsedCalcs.error);
            if (parsedCalcs.specs.size) {
                const at = new Map(ctx.columns.map((c, i) => [c.key, i]));
                const got = totalsCalc.compute(parsedCalcs.specs, (key) => at.get(key), (onRow) => scan(ctx, (get) => { onRow(get); return true; }));
                const list = (only || ctx.columns.map((c, i) => i)).map((i) => { const key = ctx.columns[i].key; const spec = parsedCalcs.specs.get(key); return spec && key in got.values ? { fn: spec.fn, v: got.values[key] } : null; });
                if (list.some(Boolean)) totals = list;
            }
        }
        // dec: los decimales que la persona ve en pantalla («Encabezados y celdas»): la descarga baja lo que se ve (Daniel, 2026-11-28)
        const decAsked = req.query.dec === undefined || req.query.dec === '' ? null : Number(req.query.dec);
        // Mi personalización de Descarga: la que se manda para esta descarga, la elegida o la del registro (sin ninguna, sale como siempre). Si fija los decimales manda sobre lo que se ve.
        const chosenPreset = resolveDownloadPreset(req, { registryKey: registry.key }).preset;
        const pickedNumbers = chosenPreset ? downloadPresets.numbersOf(chosenPreset) : null;
        const decFromScreen = Number.isInteger(decAsked) && decAsked >= 0 && decAsked <= 6 ? decAsked : null;
        const decOverride = pickedNumbers && pickedNumbers.dec !== null ? pickedNumbers.dec : decFromScreen;
        const csvOpt = chosenPreset ? downloadPresets.csvOptions(chosenPreset) : { sep: ',', bom: true, title: false, titleText: '' };
        const headers = (only || ctx.columns.map((c, i) => i)).map((i) => ctx.columns[i].label);
        // Las celdas sin dato (Daniel, 2026-12-09: «si en sistema aparece la línea, así debe bajar»): el CSV las baja como la pantalla, con guion «—»; la personalización de Descarga puede dejarlas vacías o con cero en las columnas de valor
        const emptyMode = chosenPreset && ['dash', 'blank', 'zero'].includes(chosenPreset.empty) ? chosenPreset.empty : 'dash';
        const csvCols = (only || ctx.columns.map((c, i) => i)).map((i) => ctx.columns[i]);
        const csvFill = (v, i) => (v === null || v === undefined || v === '' ? (emptyMode === 'dash' ? '—' : (emptyMode === 'zero' && csvCols[i] && csvCols[i].group === 'value' ? 0 : '')) : v);
        const exportRow = (get) => { const full = rowArray(ctx, get); const row = only ? only.map((i) => full[i]) : full; return format === 'csv' && decOverride !== null ? row.map((v) => (typeof v === 'number' ? v.toFixed(decOverride) : v)) : row; };
        res.set('Cache-Control', 'no-store');
        res.setHeader('Content-Type', format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', buildContentDisposition(`${base}.${format}`));
        const yieldToOthers = () => new Promise((resolve) => setImmediate(resolve));
        try {
            // se junta por tandas de 2,000 y se manda: así 140 mil renglones no se arman todos juntos en la respuesta
            const batches = [];
            let current = [];
            // con colores puestos (los de todos y los de quien descarga), cada renglón de la hoja lleva el suyo (rid) para pintar el relleno; el CSV no lleva color
            // el relleno de cada celda se resuelve AQUÍ con los valores del renglón (las reglas los necesitan) y viaja en r.hex, uno por columna que se baja
            const paint = format === 'xlsx' ? paintOf(req, registry, ctx) : null;
            scan(ctx, (get, meta) => { const r = exportRow(get); if (paint) { const info = paint.forRow(meta ? meta.rid : '', get); r.hex = csvCols.map((c) => (c.sid ? info.at(c.sid) : null)); } current.push(r); if (current.length >= PAGE) { batches.push(current); current = []; } return true; });
            if (current.length) batches.push(current);
            if (format === 'csv') {
                const csv = (v) => { const text = csvSafe.cellText(v); return text.includes(csvOpt.sep) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text; };
                const send = (chunk) => (res.write(chunk) ? Promise.resolve() : new Promise((resolve) => res.once('drain', resolve)));
                await send(`${csvOpt.bom ? '\ufeff' : ''}${csvOpt.title ? `${csv(csvOpt.titleText || registry.name || registry.key)}\r\n` : ''}${headers.map(csv).join(csvOpt.sep)}\r\n`);
                while (batches.length) {
                    if (res.destroyed) return;
                    await send(`${batches.shift().map((r) => r.map((v, k) => csv(csvFill(v, k))).join(csvOpt.sep)).join('\r\n')}\r\n`);
                    await yieldToOthers();
                }
                res.end();
            } else {
                // el Excel lleva el formato del registro (o el de siempre): encabezado, fila de apoyo, formato de cada columna, filtro, paneles fijos y la hoja «Resumen»
                const saved = db.getRegistryFormat(ctx.clientId, ctx.isTestAccount, registry.key);
                const columnsOut = (only || ctx.columns.map((c, i) => i)).map((i) => ctx.columns[i]);
                const lastLoad = ctx.loads.length ? ctx.loads[ctx.loads.length - 1] : null;
                if (chosenPreset && chosenPreset.brand && deps.brandReady) await deps.brandReady(ctx.clientId); // el logo ya convertido (SVG, WebP, GIF…)
                await flexExcel.writeWorkbook({
                    stream: res, batches, columns: columnsOut, format: downloadPresets.flexFormatFor(chosenPreset, saved && saved.format), decOverride, totals, paint: !!paint,
                    meta: { brand: chosenPreset && chosenPreset.brand && deps.exportBrandFor ? deps.exportBrandFor(ctx.clientId, { kind: ctx.lang === 'en' ? 'Record set' : 'Registro', docTitle: chosenPreset.title || registry.name || registry.key }) : null, lang: ctx.lang, tz: ctx.tz, registryName: registry.name || registry.key, by: changedByLabel(req), lastLoad: lastLoad ? { fileName: lastLoad.fileName, loadedBy: lastLoad.loadedBy, createdAt: lastLoad.createdAt } : null, searchText: String(req.query.text || '').trim().slice(0, 100), hasColumnFilters: !!req.query.cf, totalColumns: ctx.columns.length },
                });
            }
        } catch (err) {
            console.error('Registros (tabla libre): la descarga completa falló:', err);
            if (!res.headersSent) res.status(500).json({ code: 'EXPORT_ERROR', message: 'No se pudo armar la descarga.' }); else res.destroy();
        }
    }
    async function inspectRoute(req, res, registry) {
        const ability = regAbilities(req);
        if (!ability.canTemplate && !ability.canExcel) return regForbidden(res);
        if (!Buffer.isBuffer(req.body)) return fail(res, 400, 'IMPORT_FILE');
        const info = await flex.inspect(req.body, { sheet: req.query.sheet ? String(req.query.sheet) : undefined });
        res.set('Cache-Control', 'no-store');
        if (info.error && !info.sheets) return fail(res, 400, info.error);
        if (info.error) return res.status(400).json({ code: info.error, message: MESSAGES[info.error] || REG_MESSAGES[info.error] || REG_MESSAGES.IMPORT_FILE, sheets: info.sheets, sheet: info.sheet });
        // el cuadro de columnas viene ya llenado con la elección de la última carga de este registro (si la hay)
        const history = registry ? db.flexConfigHistory(req.user.clientId, req.user.isTestAccount, registry.key) : [];
        if (history.length) {
            // con papeles: se reconoce por el título que traía la columna en CUALQUIER carga (la más reciente manda) y se listan las columnas que el registro ya tiene; a los títulos que no se reconocen se les sugiere la que se parece
            flex.prefillHeaders(info.headers, { mode: 'roles', columns: history.flatMap((cfg) => cfg.columns), skipped: history.flatMap((cfg) => (Array.isArray(cfg.skipped) ? cfg.skipped : [])) });
            info.prevMode = 'roles';
            const byName = new Map();
            history.slice().reverse().forEach((cfg) => cfg.columns.forEach((c) => { if (c.role && c.role !== 'skip') byName.set(flex.foldName(c.name), { name: c.name, role: c.role, agg: c.agg === 'one' ? 'one' : 'sum', stampName: c.stampName !== false, cls: c.cls || '', color: Number.isInteger(c.color) ? c.color : null }); }));
            info.existing = [...byName.values()];
            flex.suggestLinks(info.headers, info.existing);
        } else {
            const prev = registry ? db.flexLastConfig(req.user.clientId, req.user.isTestAccount, registry.key) : null;
            if (prev && Array.isArray(prev.columns)) { flex.prefillHeaders(info.headers, prev); info.prevMode = prev.mode === 'roles' ? 'roles' : 'asis'; }
        }
        res.json(info);
    }
    // Las celdas que una carga «ya existe» con «Actualizar la que ya existe» CAMBIÓ quedan en el Registro de cambios (Daniel, 2026-12-09): una línea por celda (llave · columna, antes → ahora) hasta CELL_LOG_MAX y, de ahí en adelante,
    // una línea por columna con cuántas celdas cambiaron. Si se borra o se deja de considerar la carga, la celda vuelve a su valor de antes (el cambio vive con la carga).
    const CELL_LOG_MAX = 300;
    function logCellUpdates(req, registry, loadId, fileName, result) {
        const total = (result.summary.valuesUpdated || 0) + (result.summary.cellsUpdated || 0);
        if (!total) return;
        const { clientId } = req.user;
        const who = changedByLabel(req);
        const reg = registry.name || registry.key;
        const keyOf = (c) => (Array.isArray(c.key) ? c.key.map((v) => (v === '' ? '—' : v)).join(' · ') : '');
        const logged = new Map();
        (result.changes || []).slice(0, CELL_LOG_MAX).forEach((c) => {
            logged.set(c.column, (logged.get(c.column) || 0) + 1);
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: loadId, recordLabel: `${reg} · ${c.column} · ${keyOf(c)}`, action: 'update', fieldKey: 'main.regCeldaActualizada', oldValue: c.before, newValue: c.after, changedBy: who });
        });
        (result.summary.byColumn || []).forEach((col) => {
            const rest = (col.updated || 0) - (logged.get(col.name) || 0);
            if (rest > 0) logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: loadId, recordLabel: `${reg} · ${col.name} · ${fileName || ''}`.trim(), action: 'update', fieldKey: 'main.regCeldasActualizadas', oldValue: '', newValue: String(rest), changedBy: who });
        });
    }
    async function importRoute(req, res, registry) {
        if (!regAbilities(req).canExcel) return regForbidden(res);
        const { clientId, isTestAccount } = req.user;
        const commit = req.query.mode === 'commit';
        if (commit && !hasCompleteCostCenter(clientId, isTestAccount)) {
            return res.status(409).json({ code: 'COST_CENTER_REQUIRED', message: 'Primero crea un centro de costos completo en Nuestros Centros Costos: toda operación va ligada a uno.' });
        }
        if (!Buffer.isBuffer(req.body) || !req.body.length) return fail(res, 400, 'IMPORT_FILE');
        const parsed = flex.parseConfig(req.query.cfg);
        if (parsed.error) return res.status(400).json({ code: parsed.error, message: MESSAGES[parsed.error], detail: parsed.detail });
        const stamp = stampToDb(req.query.stamp ? String(req.query.stamp) : '');
        if (!stamp) return fail(res, 400, 'IMPORT_STAMP');
        const headerRow = Number(req.query.header) || 0;
        if (!headerRow) return fail(res, 400, 'IMPORT_HEADERS');
        const sheet = req.query.sheet ? String(req.query.sheet) : undefined;
        const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
        if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        regLoading.add(lockKey);
        const fileName = String(req.query.file || '').replace(/[\u0000-\u001f]/g, '').slice(0, 160);
        const options = { sheet, headerRow };
        res.set('Cache-Control', 'no-store');
        let loadId = null;
        try {
            // las columnas «ya existe» con «Actualizar la que ya existe» (upd) escriben en la columna que ya hay (la más reciente de ese nombre): el servidor decide cuál (Daniel, 2026-12-09)
            flex.resolveInto(parsed.cfg, db.flexVigenteLoads(clientId, isTestAccount, registry.key));
            if (!commit) {
                const store = db.flexStore({ clientId, isTestData: isTestAccount, registryKey: registry.key, loadId: 0 });
                const result = await flex.run(req.body, options, parsed.cfg, store, 0, { dryRun: true });
                if (result.error) return res.status(result.error === 'IMPORT_TOO_BIG' ? 413 : 400).json({ code: result.error, message: MESSAGES[result.error] || REG_MESSAGES[result.error] || REG_MESSAGES.IMPORT_FILE });
                return res.json({ mode: 'preview', sheet, headerRow, summary: result.summary, issues: result.issues, changes: result.changes || [] });
            }
            loadId = db.createRegistryLoad({ clientId, isTestData: isTestAccount, registryKey: registry.key, source: 'excel', fileName, sheet, day: '', loadedBy: changedByLabel(req), loadedByUserId: req.user.sub });
            db.setFlexLoadInfo(loadId, stamp, { mode: parsed.cfg.mode, columns: parsed.cfg.columns.filter((c) => c.role !== 'skip').map((c) => ({ src: c.src, name: c.name, role: c.role, agg: c.agg, stampName: c.stampName, cls: c.cls, color: c.color, ...(c.upd === undefined ? {} : { upd: c.upd }), ...(c.into ? { into: c.into } : {}) })), skipped: parsed.cfg.columns.filter((c) => c.role === 'skip').map((c) => c.src || c.name) });
            const store = db.flexStore({ clientId, isTestData: isTestAccount, registryKey: registry.key, loadId });
            const result = await flex.run(req.body, options, parsed.cfg, store, loadId, { dryRun: false });
            if (result.error) {
                db.failRegistryLoad(loadId, result.error);
                return res.status(result.error === 'IMPORT_TOO_BIG' ? 413 : 400).json({ code: result.error, message: MESSAGES[result.error] || REG_MESSAGES[result.error] || REG_MESSAGES.IMPORT_FILE });
            }
            if (!result.summary.added) {
                db.discardEmptyRegistryLoad(loadId);
                return res.json({ mode: 'commit', loadId: null, sheet, headerRow, summary: result.summary, issues: result.issues });
            }
            // en el historial, «Agregados» cuenta también los datos que la carga completó en renglones que ya existían (si no, una carga que solo completa saldría con 0)
            db.finishRegistryLoad(loadId, { ...result.summary, valuesAdded: (result.summary.valuesAdded || 0) + (result.summary.filledCells || 0) + (result.summary.valuesUpdated || 0) + (result.summary.cellsUpdated || 0), periods: [], newPeriods: [] });
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: loadId, recordLabel: fileName || registry.key, action: 'create', fieldKey: 'main.regCargaArchivo', newValue: fileName, changedBy: changedByLabel(req) });
            logCellUpdates(req, registry, loadId, fileName, result);
            notifyButtonAction(req, REG_TABLE, 'importExcel', `${result.summary.added} renglones y valores`);
            return res.json({ mode: 'commit', loadId, sheet, headerRow, summary: result.summary, issues: result.issues, changes: result.changes || [] });
        } catch (err) {
            console.error('Registros (tabla libre): la carga falló:', err);
            // lo que alcanzó a escribir se quita: «no se agregó nada» tiene que ser cierto (y el reintento parte de cero)
            if (loadId) { try { await db.discardFlexLoadData(loadId); } catch (cleanErr) { console.error('Registros (tabla libre): no se pudo limpiar la carga fallida:', cleanErr); } }
            const full = /SQLITE_FULL|database or disk is full/i.test(`${err && err.code} ${err && err.message}`);
            if (loadId) db.failRegistryLoad(loadId, full ? 'DISK_FULL' : 'ERROR');
            if (full) {
                const space = db.diskSpace();
                const mb = (b) => Math.max(0, Math.round(b / 1048576));
                return res.status(507).json({ code: 'DISK_FULL', message: 'El servidor se quedó sin espacio para guardar esta carga. No se agregó nada.', ...(space ? { freeMb: mb(space.freeBytes), reusableMb: mb(space.reusableBytes), totalMb: mb(space.totalBytes), dbMb: mb(space.dbBytes) } : {}) });
            }
            return res.status(500).json({ code: 'IMPORT_ERROR', message: 'La carga no se pudo completar. No se agregó nada.' });
        } finally {
            regLoading.delete(lockKey);
        }
    }
    // ---- el formato de la descarga de este registro ----------------------------------------------------------------------------------------------------------
    // GET: lo guardado (o null = el de siempre), lo que se aplica y las columnas de la tabla (para el panel). PUT: guarda (revisado). DELETE: vuelve al formato de siempre.
    function formatRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const canEdit = regCanManage(req, registry); // «Agregar nuevo registro» y, en un registro Específico, ser quien lo creó o un administrador
        res.set('Cache-Control', 'no-store');
        if (req.method === 'GET') {
            const saved = db.getRegistryFormat(clientId, isTestAccount, registry.key);
            const ctx = context(req, registry, { lang: req.query.lang, tz: req.query.tz });
            return res.json({
                format: saved ? saved.format : null, effective: flexExcel.mergeFormat(saved && saved.format), updatedAt: saved ? saved.updatedAt : null, updatedBy: saved ? saved.updatedBy : '', canEdit,
                fonts: flexExcel.FONTS, columns: ctx.columns.filter((c) => c.kind !== 'carga').map((c) => ({ key: c.key, label: c.label, name: c.name, group: c.group, kind: c.kind })),
            });
        }
        if (!regManageGate(req, res, registry)) return;
        if (req.method === 'DELETE') {
            const had = db.clearRegistryFormat(clientId, isTestAccount, registry.key);
            if (had) logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regFormatoDescarga', oldValue: 'personalizado', newValue: 'de siempre', changedBy: changedByLabel(req) });
            return res.json({ format: null, effective: flexExcel.mergeFormat(null) });
        }
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        if (!body.format || typeof body.format !== 'object') return res.status(400).json({ code: 'FORMAT_INVALID', message: 'El formato no es válido.' });
        const before = db.getRegistryFormat(clientId, isTestAccount, registry.key);
        // quien manda el formato completo sin los contornos de clasificación (la pantalla vieja de «Formato de la descarga») no los borra
        if (body.format.classBd === undefined && before && before.format && before.format.classBd) body.format.classBd = before.format.classBd;
        if (body.format.classTx === undefined && before && before.format && before.format.classTx) body.format.classTx = before.format.classTx; // ni la letra de las franjas
        const clean = flexExcel.cleanFormat(body.format);
        db.setRegistryFormat(clientId, isTestAccount, registry.key, clean, changedByLabel(req));
        logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regFormatoDescarga', oldValue: before ? 'personalizado' : 'de siempre', newValue: 'personalizado', changedBy: changedByLabel(req) });
        return res.json({ format: clean, effective: flexExcel.mergeFormat(clean) });
    }
    // El formato de UNA columna (el menú ⋮ del encabezado, Daniel, 2026-11-26): PUT { name, format } lo guarda, DELETE { name } lo borra. Se guarda con el formato del registro, así que vale para todas las cargas de esa columna
    // (se empareja por el nombre) y el Excel que se descarga sale igual. Lo puede hacer quien puede modificar registros (igual que el formato de la descarga).
    function columnFormatRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        if (!regManageGate(req, res, registry)) return;
        res.set('Cache-Control', 'no-store');
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const name = String(body.name || '').trim();
        const key = flexExcel.columnKey(name);
        if (!key) return fail(res, 400, 'BAD_COLUMN');
        const ctx = context(req, registry, {});
        const matching = ctx.columns.filter((c) => c.kind !== 'carga' && flexExcel.columnKey(c.name) === key);
        if (!matching.length) return fail(res, 400, 'BAD_COLUMN');
        const wantedType = req.method === 'DELETE' ? '' : (flexExcel.cleanColumnFormat(body.format).type || '');
        if (wantedType && matching.some((c) => !FlexTypes.typesFor(c.kind).includes(wantedType))) return fail(res, 400, 'BAD_TYPE'); // las columnas de valor solo admiten Automático o Número
        const before = db.getRegistryFormat(clientId, isTestAccount, registry.key);
        const typeBefore = (before && before.format && before.format.columns && before.format.columns[key] && before.format.columns[key].type) || '';
        const out = flexExcel.setColumnFormat(before && before.format, name, req.method === 'DELETE' ? {} : body.format);
        db.setRegistryFormat(clientId, isTestAccount, registry.key, out.format, changedByLabel(req));
        logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regFormatoColumna', oldValue: name, newValue: out.fmt ? 'con formato' : 'sin formato', changedBy: changedByLabel(req) });
        const typeAfter = (out.fmt && out.fmt.type) || '';
        if (typeBefore !== typeAfter) logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regTipoDato', oldValue: `${name}: ${typeBefore || 'automático'}`, newValue: typeAfter || 'automático', changedBy: changedByLabel(req) });
        return res.json({ name, key, fmt: out.fmt });
    }
    // «¿Cuántas celdas no se pueden leer con ese tipo?» (Daniel, 2026-12-03): GET ?col=<llave>&type=<tipo> revisa TODA la columna (sin filtro ni búsqueda) con el tipo pedido y dice cuántas celdas con algo escrito no se leen así,
    // con algunos ejemplos. No cambia nada: la pantalla lo muestra en el ⋮ de la columna (el tipo no reescribe lo guardado; lo ilegible se queda como venía, en gris, y no se suma).
    function typeCheckRoute(req, res, registry) {
        if (!regManageGate(req, res, registry)) return;
        res.set('Cache-Control', 'no-store');
        const ctx = context(req, registry, { lang: req.query.lang, tz: req.query.tz });
        if (ctx.error) return fail(res, 400, ctx.error);
        const idx = ctx.columns.findIndex((c) => c.key === String(req.query.col || ''));
        if (idx < 0 || ctx.columns[idx].kind === 'carga') return fail(res, 400, 'BAD_COLUMN');
        const type = String(req.query.type || '');
        if (!FlexTypes.typesFor(ctx.columns[idx].kind).includes(type)) return fail(res, 400, 'BAD_TYPE');
        ctx.readers = null; // se revisa lo que viene guardado, no lo que el tipo de ahora ya leyó
        let filled = 0; let unreadable = 0;
        const samples = new Set();
        scan(ctx, (get) => {
            const v = get(idx);
            if (v === null || v === undefined || v === '') return true;
            filled += 1;
            if (!FlexTypes.read(type, v).ok) { unreadable += 1; if (samples.size < 5) samples.add(String(v).slice(0, 40)); }
            return true;
        });
        return res.json({ col: ctx.columns[idx].key, type, filled, unreadable, samples: [...samples] });
    }
    // El contorno de UNA clasificación (el ⋮ de su franja, Daniel, 2026-11-30): PUT { name, bd } lo pone (bd = { t, b, l, r, i, st, co } o { clear: true }) y DELETE { name } lo quita. Vale para todas las columnas de esa clasificación
    // (el borde es del bloque completo), se guarda con el formato del registro y baja al Excel. Lo puede hacer quien puede modificar registros (igual que el formato de una columna).
    function classFormatRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        if (!regManageGate(req, res, registry)) return;
        res.set('Cache-Control', 'no-store');
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const name = String(body.name || '').trim();
        const key = flexExcel.classFold(name);
        if (!key) return fail(res, 400, 'BAD_COLUMN');
        const ctx = context(req, registry, {});
        if (!ctx.columns.some((c) => c.kind !== 'carga' && c.cls && flexExcel.classFold(c.cls) === key)) return fail(res, 400, 'BAD_COLUMN'); // esa clasificación no existe en este registro
        const before = db.getRegistryFormat(clientId, isTestAccount, registry.key);
        const had = !!(before && before.format && before.format.classBd && before.format.classBd[key]);
        const out = flexExcel.setClassBorders(before && before.format, name, req.method === 'DELETE' ? null : body.bd);
        db.setRegistryFormat(clientId, isTestAccount, registry.key, out.format, changedByLabel(req));
        logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regBordesClasificacion', oldValue: had ? name : '', newValue: out.bd ? name : '', changedBy: changedByLabel(req) });
        return res.json({ name, key, bd: out.bd, classBorders: out.format.classBd });
    }
    // El COLOR y la LETRA de una clasificación (el ⋮ de su franja, Daniel, 2026-12-09, «hazlo también en Registros Información»): PUT { name, color?, tc? }.
    //   color = número de la paleta (0 a 5): se pone en TODAS las columnas de esa clasificación de TODAS las cargas (el color es de la clasificación: planColumnChanges lo reparte); aquí no hay «otro color».
    //   tc    = #rrggbb de la letra de la franja, o null para volver a «Automática»; se guarda con el formato del registro (classTx) y baja al Excel. Lo puede hacer quien ve el ⋮ de las franjas (igual que los bordes).
    function classLookRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        if (!regManageGate(req, res, registry)) return;
        res.set('Cache-Control', 'no-store');
        const lang = req.query && req.query.lang === 'en' ? 'en' : 'es';
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const name = String(body.name || '').trim();
        const key = flexExcel.classFold(name);
        if (!key) return fail(res, 400, 'BAD_COLUMN');
        const wantsColor = body.color !== undefined && body.color !== null;
        const color = wantsColor && Number.isInteger(body.color) && body.color >= 0 && body.color < flex.CLASS_COLORS ? body.color : null;
        if (wantsColor && color === null) return res.status(400).json({ code: 'CLASS_COLOR', message: 'El color no es válido.' });
        const wantsText = Object.prototype.hasOwnProperty.call(body, 'tc');
        const tc = wantsText && body.tc && /^#[0-9a-fA-F]{6}$/.test(String(body.tc)) ? String(body.tc).toLowerCase() : null;
        if (wantsText && body.tc && !tc) return res.status(400).json({ code: 'CLASS_TEXT_COLOR', message: 'El color de la letra no es válido.' });
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const listing = { loads, ...flex.registryColumns(loads, { tz: 0, lang }) };
        const members = listing.columns.filter((c) => c.cls && flexExcel.classFold(c.cls) === key);
        if (!members.length) return fail(res, 400, 'BAD_COLUMN'); // esa clasificación no existe en este registro
        const who = changedByLabel(req);
        const label = registry.name || registry.key;
        if (wantsColor) {
            const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
            if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
            const plan = flex.planColumnChanges(db.flexConfigLoads(clientId, isTestAccount, registry.key), [{ id: members[0].id, color }], listing);
            if (plan.error) return res.status(plan.error === 'BAD_COLUMN' ? 404 : 400).json({ code: plan.error, message: MESSAGES[plan.error] || REG_MESSAGES[plan.error] || REG_MESSAGES.IMPORT_FILE, detail: plan.detail });
            if (plan.updates.length) {
                applyColumnPlan(req, registry, plan);
                logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${label} · ${name}`, action: 'update', fieldKey: 'main.anColorClasificacion', oldValue: String(members[0].color), newValue: String(color), changedBy: who });
            }
        }
        let classText;
        if (wantsText) {
            const saved = db.getRegistryFormat(clientId, isTestAccount, registry.key);
            const had = (saved && saved.format && saved.format.classTx && saved.format.classTx[key]) || '';
            const out = flexExcel.setClassText(saved && saved.format, name, tc);
            db.setRegistryFormat(clientId, isTestAccount, registry.key, out.format, who);
            classText = out.format.classTx;
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${label} · ${name}`, action: 'update', fieldKey: 'main.anLetraClasificacion', oldValue: had || 'automática', newValue: tc || 'automática', changedBy: who });
        }
        return res.json({ name, key, color: wantsColor ? color : undefined, tc: wantsText ? tc : undefined, classText });
    }
    // ---- «Columnas del registro» (Daniel, 2026-11-26): GET la lista de columnas que ya existen; PUT { changes: [{ id, name?, cls?, color? }] } cambia su nombre (solo valores con día y hora) y su clasificación en TODAS las cargas.
    // Lo puede hacer quien puede cargar un Excel (la misma persona que ya elige esos nombres al cargar). No toca ningún dato: solo la elección de columnas guardada con cada carga.
    function columnsRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const abilities = regAbilities(req);
        const lang = req.query && req.query.lang === 'en' ? 'en' : 'es';
        res.set('Cache-Control', 'no-store');
        const listing = () => { const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key); return { loads, ...flex.registryColumns(loads, { tz: 0, lang }) }; };
        // R2: con recorte por Sitio, quien lo tiene ve cuántos renglones SON SUYOS (no el total del registro)
        const rowsOf = (roles) => {
            if (!roles.length) return 0;
            const sc = deps.siteClip ? deps.siteClip(req, registry) : null;
            if (!sc || !sc.ev) return db.flexCountRows(clientId, isTestAccount, registry.key, roles);
            const ctx = context(req, registry, { lang }, {});
            let n = 0;
            scan({ ...ctx, scopeAsis: [] }, () => { n += 1; return true; });
            return n;
        };
        const view = (l) => { const roles = l.loads.filter((x) => x.config.mode === 'roles').map((x) => x.id); return { columns: l.columns, classes: l.classes, colors: flex.CLASS_COLORS, loads: l.loads.filter((x) => !x.config.manual).length, rows: rowsOf(roles), canEdit: abilities.canExcel }; };
        if (req.method === 'GET') return res.json(view(listing()));
        if (!abilities.canExcel) return regForbidden(res);
        const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
        if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        const before = listing();
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const plan = flex.planColumnChanges(db.flexConfigLoads(clientId, isTestAccount, registry.key), body.changes, before);
        if (plan.error) return res.status(plan.error === 'BAD_COLUMN' ? 404 : (plan.error === 'FLEX_NAME_LOCKED' ? 409 : 400)).json({ code: plan.error, message: MESSAGES[plan.error] || REG_MESSAGES[plan.error] || REG_MESSAGES.IMPORT_FILE, detail: plan.detail });
        if (plan.updates.length) applyColumnPlan(req, registry, plan);
        return res.json({ changed: plan.entries.length, loadsTouched: plan.updates.length, ...view(listing()) });
    }
    // Escribe lo que planColumnChanges armó: la elección de cada carga, el formato de descarga que sigue a la columna cuando cambia de nombre, la bitácora y los análisis que pedían «la más reciente» de la columna.
    function applyColumnPlan(req, registry, plan) {
        const { clientId, isTestAccount } = req.user;
        db.updateFlexConfigs(clientId, isTestAccount, registry.key, plan.updates);
        // el formato que la columna tenía guardado la sigue cuando cambia de nombre
        let fmt = db.getRegistryFormat(clientId, isTestAccount, registry.key);
        let moved = false;
        plan.entries.forEach((e) => { if (e.name !== undefined && fmt) { const next = flexExcel.renameColumnFormat(fmt.format, e.now.name, e.name); if (next) { fmt = { ...fmt, format: next }; moved = true; } } });
        if (moved) db.setRegistryFormat(clientId, isTestAccount, registry.key, fmt.format, changedByLabel(req));
        const who = changedByLabel(req);
        plan.entries.forEach((e) => {
            if (e.name !== undefined) {
                logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: registry.name || registry.key, action: 'update', fieldKey: 'main.regColumnaNombre', oldValue: e.now.name, newValue: e.name, changedBy: who });
                analysisSources.renameLive(clientId, isTestAccount, registry.key, e.id, `v:${flex.foldName(e.name)}`); // los análisis que pedían «la más reciente» de esta columna siguen pidiéndola con el nombre nuevo
            }
            if (e.cls !== undefined) logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${registry.name || registry.key} · ${e.name !== undefined ? e.name : e.now.name}`, action: 'update', fieldKey: 'main.regColumnaClasificacion', oldValue: e.now.cls || '—', newValue: e.cls || '—', changedBy: who });
        });
    }
    // ---- «Quitar la fecha de los nombres» (Daniel, 2026-11-28, «Sí a las recomendadas»): POST { apply? } quita la fecha escrita en el nombre de TODAS las columnas de valor que la traen («Exist 25-Nov 06:00» → «Exist») para que sus cargas se
    // junten en una sola columna y «La más reciente» ofrezca una opción por columna y no una por fecha. Sin apply solo REVISA (cómo quedaría cada nombre, qué análisis usan en vivo esas columnas y cuáles no se pueden cambiar solas) y no escribe nada;
    // con apply el servidor revisa otra vez y aplica lo mismo que «Quitar la fecha del nombre» de cada columna. Los datos no se tocan. Lo puede hacer quien puede cargar un Excel.
    function stripDatesRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const abilities = regAbilities(req);
        const lang = req.query && req.query.lang === 'en' ? 'en' : 'es';
        res.set('Cache-Control', 'no-store');
        if (!abilities.canExcel) return regForbidden(res);
        const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
        if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const listing = flex.registryColumns(loads, { tz: 0, lang });
        const valueCols = listing.columns.filter((c) => c.id.startsWith('v:'));
        const strippable = valueCols.filter((c) => c.nameNoDate);
        const skipped = valueCols.filter((c) => !c.nameNoDate && flex.nameHasDate(c.name)).map((c) => c.name);
        if (!strippable.length) return res.status(409).json({ code: 'FLEX_NO_DATES', message: MESSAGES.FLEX_NO_DATES, skipped });
        const plan = flex.planColumnChanges(db.flexConfigLoads(clientId, isTestAccount, registry.key), strippable.map((c) => ({ id: c.id, name: c.nameNoDate })), listing);
        if (plan.error) return res.status(plan.error === 'BAD_COLUMN' ? 404 : (plan.error === 'FLEX_NAME_LOCKED' ? 409 : 400)).json({ code: plan.error, message: MESSAGES[plan.error] || REG_MESSAGES[plan.error] || REG_MESSAGES.IMPORT_FILE, detail: plan.detail });
        // cómo queda: las columnas que llegan al mismo nombre se juntan en una
        const groups = new Map();
        plan.entries.forEach((e) => { const k = flex.foldName(e.name); if (!groups.has(k)) groups.set(k, { name: e.name, from: [] }); groups.get(k).from.push(e.now.name); });
        const already = new Set(valueCols.filter((c) => !c.nameNoDate && !flex.nameHasDate(c.name)).map((c) => flex.foldName(c.name))); // ya existía una columna con ese nombre sin fecha: se les suma
        const analysisIds = analysisSources.liveUsers(clientId, isTestAccount, registry.key, strippable.map((c) => c.id));
        const analyses = db.listAnalyses(clientId, isTestAccount).filter((a) => analysisIds.has(a.id) && (!deps.analysisVisible || deps.analysisVisible(req, a))).map((a) => a.name); // un Específico compartido con otras personas no se nombra a quien no lo ve
        const renamed = new Set(plan.entries.map((e) => e.id));
        const idsAfter = new Set(valueCols.filter((c) => !renamed.has(c.id)).map((c) => c.id));
        groups.forEach((g, k) => idsAfter.add(`v:${k}`));
        const summary = { count: plan.entries.length, resulting: groups.size, groups: [...groups.values()].map((g) => ({ ...g, joins: already.has(flex.foldName(g.name)) })), skipped, analyses, optionsBefore: valueCols.length, optionsAfter: idsAfter.size };
        if (body.apply !== true) return res.json(summary);
        regLoading.add(lockKey);
        try {
            applyColumnPlan(req, registry, plan);
            const roles = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
            const after = flex.registryColumns(roles, { tz: 0, lang });
            return res.json({ ok: true, ...summary, columns: after.columns, classes: after.classes });
        } finally { regLoading.delete(lockKey); }
    }
    // ---- «Llave o dato» (Daniel, 2026-11-28): POST { id, to: 'key' | 'data', apply?, acceptEmpty? } cambia el papel de una columna que ya existe. Sin apply solo REVISA (cuántos renglones se vuelven a identificar, si alguno se juntaría, cuántos no
    // traen valor en esa columna y qué análisis la usan) y no escribe nada. Con apply el servidor revisa otra vez (nunca se fía de lo que vio la pantalla) y reescribe la llave de TODOS los renglones y la elección de cada carga en una sola transacción;
    // si algún renglón se juntaría con otro, no cambia nada (409 FLEX_KEY_CLASH); si hay renglones sin valor pide confirmar (409 FLEX_ROLE_EMPTY hasta que mande acceptEmpty). Lo puede hacer quien puede cargar un Excel.
    function roleRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const abilities = regAbilities(req);
        const lang = req.query && req.query.lang === 'en' ? 'en' : 'es';
        res.set('Cache-Control', 'no-store');
        if (!abilities.canExcel) return regForbidden(res);
        const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
        if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const listing = flex.registryColumns(loads, { tz: 0, lang });
        const plan = flex.planRoleChange(db.flexConfigLoads(clientId, isTestAccount, registry.key), listing, { id: body.id, to: body.to });
        if (plan.error) return res.status(plan.error === 'BAD_COLUMN' ? 404 : (plan.error === 'FLEX_CONFIG' ? 400 : 409)).json({ code: plan.error, message: MESSAGES[plan.error], detail: plan.detail });
        regLoading.add(lockKey); // mientras se revisa y se reescribe nadie más carga en este registro
        try {
            const apply = body.apply === true;
            const check = db.flexRoleRows(clientId, isTestAccount, registry.key, plan, { apply: false });
            const column = { id: body.id, name: plan.name, from: plan.from, to: plan.to };
            // «Aviso al cambiar el papel» (Daniel, 2026-12-04, «Sí a las recomendaciones»): además de lo de arriba, la revisión dice qué análisis ACTIVOS usan ESA columna (nombres solo para quien tiene el Análisis; ver server.regColumnUsage) y cómo
            // quedaría la llave del registro (las columnas llave, en el orden de la tabla, con el cambio hecho) para que la próxima carga marque las mismas. Solo informa: no cambia lo que se guarda.
            const keyAfter = listing.columns.filter((c) => c.id.startsWith('c:') && (c.id === body.id ? plan.to : c.role) === 'key').map((c) => c.name);
            // `analyses` (los nombres de todos los análisis que leen el registro) ya no lo usa la Web, pero la App móvil (AppRegistros.js) todavía lo muestra: se conserva hasta que la App estrene el aviso nuevo.
            const analyses = db.listAnalyses(clientId, isTestAccount).filter((a) => { if (deps.analysisVisible && !deps.analysisVisible(req, a)) return false; const d = a.design || {}; return d.baseRegistry === registry.key || (Array.isArray(d.registries) && d.registries.includes(registry.key)) || (Array.isArray(d.columns) && d.columns.some((c) => c && c.registry === registry.key)); }).map((a) => a.name);
            const summary = { rows: check.rows, changing: check.changing, empty: check.empty, clash: check.clash, noKey: check.noKey, examples: check.examples, analyses };
            const review = () => {
                let usage = null;
                if (deps.columnUsage) {
                    try {
                        const sid = (flex.buildColumns(loads, { tz: 0, lang }).columns.find((c) => c.srcKey === `c:${plan.fold}`) || {}).sid;
                        const col = sid ? analysisSources.describe(clientId, isTestAccount, registry, lang).find((c) => c.key === sid) : null;
                        if (col) { const out = deps.columnUsage(req, registry, col, lang); usage = { count: out.count, names: out.names, analyses: out.analyses }; }
                    } catch (e) { usage = null; } // si no se pudo revisar, la ventana sale sin ese bloque
                }
                return { ...summary, usage, keyAfter };
            };
            if (!apply) return res.json({ column, ...review() });
            if (check.clash || check.noKey) return res.status(409).json({ code: check.noKey && !check.clash ? 'FLEX_LAST_KEY' : 'FLEX_KEY_CLASH', message: MESSAGES[check.noKey && !check.clash ? 'FLEX_LAST_KEY' : 'FLEX_KEY_CLASH'], column, ...review() });
            if (check.empty && body.acceptEmpty !== true) return res.status(409).json({ code: 'FLEX_ROLE_EMPTY', message: MESSAGES.FLEX_ROLE_EMPTY, column, ...review() });
            const done = db.flexRoleRows(clientId, isTestAccount, registry.key, plan, { apply: true });
            if (!done.applied) return res.status(409).json({ code: 'FLEX_KEY_CLASH', message: MESSAGES.FLEX_KEY_CLASH, column, ...review(), clash: Math.max(done.clash, 1) });
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${registry.name || registry.key} · ${plan.name}`, action: 'update', fieldKey: 'main.regColumnaPapel', oldValue: plan.from === 'key' ? 'llave' : 'dato', newValue: plan.to === 'key' ? 'llave' : 'dato', changedBy: changedByLabel(req) });
            const after = flex.registryColumns(db.flexVigenteLoads(clientId, isTestAccount, registry.key), { tz: 0, lang });
            return res.json({ ok: true, column, ...summary, columns: after.columns, classes: after.classes });
        } finally { regLoading.delete(lockKey); }
    }
    // La lista de los renglones que se juntarían si la columna cambiara de papel (Excel): un grupo por cada llave repetida, con todas las celdas de cada renglón, para corregirlos en el archivo. No escribe nada.
    async function roleClashesRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const abilities = regAbilities(req);
        const lang = req.query && req.query.lang === 'en' ? 'en' : 'es';
        res.set('Cache-Control', 'no-store');
        if (!abilities.canExcel) return regForbidden(res);
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const listing = flex.registryColumns(db.flexVigenteLoads(clientId, isTestAccount, registry.key), { tz: 0, lang });
        const plan = flex.planRoleChange(db.flexConfigLoads(clientId, isTestAccount, registry.key), listing, { id: body.id, to: body.to });
        if (plan.error) return res.status(plan.error === 'BAD_COLUMN' ? 404 : (plan.error === 'FLEX_CONFIG' ? 400 : 409)).json({ code: plan.error, message: MESSAGES[plan.error], detail: plan.detail });
        const check = db.flexRoleRows(clientId, isTestAccount, registry.key, plan, { apply: false, collect: true });
        if (!check.clashRows || !check.clashRows.length) return res.status(404).json({ code: 'FLEX_NO_CLASH', message: 'No hay renglones que se junten.' });
        const cellCols = listing.columns.filter((c) => c.id.startsWith('c:'));
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet(lang === 'en' ? 'Rows that would merge' : 'Renglones que se juntarían');
        ws.addRow([lang === 'en' ? 'Group' : 'Grupo', lang === 'en' ? 'Key it would have' : 'Llave que quedaría', ...cellCols.map((c) => c.name)]);
        ws.getRow(1).font = { bold: true };
        check.clashRows.forEach((x) => ws.addRow([x.group, x.key, ...cellCols.map((c) => { const v = x.cells[c.id.slice(2)]; return v === undefined || v === null ? '' : v; })]));
        ws.views = [{ state: 'frozen', ySplit: 1 }];
        const buf = Buffer.from(await wb.xlsx.writeBuffer());
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', buildContentDisposition(`${lang === 'en' ? 'merge-list' : 'choques'}-${plan.name}.xlsx`.replace(/[\\/:*?"<>|]+/g, ' ')));
        return res.send(buf);
    }
    // ---- Cargas: «Sí considerar» y «Eliminar los datos» de una carga (Daniel, 2026-11-26) ---------------------------------------------------------------------------
    // «No considerar» es la ruta de siempre /annul (la carga queda en el historial y sus datos dejan de contar). Aquí: volver a considerarla, o eliminar sus datos (solo si ya no se considera; el registro y la línea del historial se quedan).
    async function loadActionRoute(req, res, registry, action) {
        if (!regAbilities(req).canAnnul) return regForbidden(res);
        const { clientId, isTestAccount } = req.user;
        const load = db.getRegistryLoad(Number(req.params.id) || 0, clientId, isTestAccount);
        if (!load || load.registryKey !== registry.key) return res.status(404).json({ code: 'LOAD_NOT_FOUND', message: 'Esa carga no existe.' });
        const lockKey = `${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`;
        if (regLoading.has(lockKey)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        if (load.source === 'manual') return fail(res, 409, 'LOAD_MANUAL');
        if (load.annulledBy === 'sistema') return res.status(409).json({ code: 'LOAD_FAILED', message: 'Esa carga falló: no tiene datos que considerar ni eliminar.' });
        if (load.dataDeleted) return res.status(409).json({ code: 'LOAD_DATA_DELETED', message: 'Los datos de esa carga ya se eliminaron.' });
        if (load.status === 'vigente') return res.status(409).json({ code: 'LOAD_ACTIVE', message: action === 'delete-data' ? 'Primero deja de considerar la carga.' : 'Esa carga ya se considera.' });
        if (load.status !== 'anulada') return res.status(409).json({ code: 'LOAD_NOT_ACTIVE', message: 'Esa carga todavía no terminó.' });
        res.set('Cache-Control', 'no-store');
        const label = load.fileName || registry.key;
        if (action === 'reconsider') {
            const done = db.reconsiderRegistryLoad(load.id, clientId, isTestAccount);
            if (!done) return res.status(409).json({ code: 'LOAD_NOT_ACTIVE', message: 'Esa carga no se puede volver a considerar.' });
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: load.id, recordLabel: label, action: 'update', fieldKey: 'main.regCargaEstado', oldValue: 'no considerada', newValue: 'vigente', changedBy: changedByLabel(req) });
            notifyButtonAction(req, REG_TABLE, 'annul', label);
            return res.json({ load: done });
        }
        regLoading.add(lockKey);
        try {
            const deleted = await db.deleteFlexLoadData(load.id);
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: load.id, recordLabel: label, action: 'update', fieldKey: 'main.regCargaEstado', oldValue: 'no considerada', newValue: `datos eliminados (${deleted.rows} renglones, ${deleted.values} valores)`, changedBy: changedByLabel(req) });
            notifyButtonAction(req, REG_TABLE, 'annul', label);
            return res.json({ load: db.getRegistryLoad(load.id, clientId, isTestAccount), deleted });
        } catch (err) {
            console.error('Registros (tabla libre): no se pudieron eliminar los datos de la carga:', err);
            return res.status(500).json({ code: 'DELETE_ERROR', message: 'No se pudieron eliminar los datos. Vuelve a intentarlo.' });
        } finally {
            regLoading.delete(lockKey);
        }
    }
    // ---- «Registro de cambios» de UN renglón (Daniel, 2026-12-10): lo que le pasó, armado con los hechos de las cargas (ver db.flexRowFacts); la pantalla pone el texto con las palabras del idioma de la persona ----
    // ?row=r:<número> (renglón con llave) o a:<carga>:<posición> (renglón de una carga «tal cual»). Del más nuevo al más viejo.
    const ROW_HISTORY_MAX = 200;
    const ROW_HISTORY_ITEMS = 5; // cuántos valores se nombran por carga; el resto se cuenta
    function rowHistoryRoute(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        const m = /^(r|a):(\d+)(?::(\d+))?$/.exec(String(req.query.row || ''));
        if (!m) return fail(res, 400, 'BAD_ROW');
        if (!ridSeen(req, registry, String(req.query.row))) return fail(res, 404, 'ROW_NOT_FOUND'); // R2: un renglón que el recorte por Sitio no deja ver «no existe» para quien mira
        const lang = req.query.lang === 'en' ? 'en' : 'es';
        const tz = Number.isFinite(Number(req.query.tz)) ? Number(req.query.tz) : 0;
        const events = [];
        const loadIds = [];
        let facts = null;
        if (m[1] === 'r') {
            facts = db.flexRowFacts(clientId, isTestAccount, registry.key, Number(m[2]));
            if (!facts) return fail(res, 404, 'ROW_NOT_FOUND');
            loadIds.push(facts.rowLoadId, ...facts.values.keys(), ...facts.fills.map((f) => f.loadId));
        } else loadIds.push(Number(m[2]));
        const loads = db.registryLoadsById(clientId, isTestAccount, registry.key, loadIds);
        if (m[1] === 'a' && !loads.has(Number(m[2]))) return fail(res, 404, 'ROW_NOT_FOUND');
        // el nombre de cada columna: como la ve la pantalla (cargas vigentes); las que ya no se ven, como las nombró su carga
        const labelOf = new Map();
        const sidLabel = new Map();
        const addLabels = (list) => flex.buildColumns(list, { tz, lang }).columns.forEach((c) => { if (c.srcKey && !labelOf.has(c.srcKey)) labelOf.set(c.srcKey, c.label || c.name); if (c.sid && !sidLabel.has(c.sid)) sidLabel.set(c.sid, c.label || c.name); });
        addLabels(db.flexVigenteLoads(clientId, isTestAccount, registry.key));
        addLabels(db.flexConfigLoads(clientId, isTestAccount, registry.key));
        const nameOf = (key) => labelOf.get(key) || labelOf.get(`c:${key}`) || String(key).replace(/^[a-z]:/, '');
        const file = (load) => (load && load.fileName) || (load ? `#${load.id}` : '—');
        const items = (list) => list.slice(0, ROW_HISTORY_ITEMS).map((x) => ({ col: nameOf(x.col), value: x.value }));
        const created = loads.get(m[1] === 'r' ? facts.rowLoadId : Number(m[2]));
        if (created && !created.manual) events.push({ kind: m[1] === 'a' ? 'asis' : 'row', at: created.createdAt, by: created.loadedBy, file: file(created) });
        if (facts) {
            facts.values.forEach((list, loadId) => { const load = loads.get(loadId); if (load && !load.manual && load.annulledBy !== 'sistema') events.push({ kind: 'values', at: load.createdAt, by: load.loadedBy, file: file(load), n: list.length, items: items(list) }); });
            [false, true].forEach((upd) => {
                const byLoad = new Map();
                facts.fills.filter((f) => f.upd === upd).forEach((f) => { if (!byLoad.has(f.loadId)) byLoad.set(f.loadId, []); byLoad.get(f.loadId).push(f); });
                byLoad.forEach((list, loadId) => { const load = loads.get(loadId); if (load && !load.manual && load.annulledBy !== 'sistema') events.push({ kind: upd ? 'update' : 'fill', at: load.createdAt, by: load.loadedBy, file: file(load), n: list.length, items: items(list) }); });
            });
        }
        // lo que se capturó a mano (alta, edición, baja, reactivación): una línea por captura con lo que cambió (antes → después)
        loads.forEach((load) => { if (load.manual && load.annulledBy !== 'sistema') events.push({ kind: 'manual', at: load.createdAt, by: load.loadedBy, file: file(load), action: load.manual.action, items: (load.manual.changes || []).slice(0, ROW_HISTORY_ITEMS), n: load.manual.changesTotal || (load.manual.changes || []).length, note: load.manual.note || '' }); });
        db.registryLoadStateChanges(clientId, REG_LOADS_TABLE, [...loads.keys()]).forEach((c) => events.push({ kind: 'state', at: c.changed_at, by: c.changed_by, file: file(loads.get(c.record_id)), from: c.old_value, to: c.new_value }));
        // los colores que «todos» le pusieron al renglón o a una de sus celdas (los personales no dejan rastro)
        db.listRegistryRowColorEvents(clientId, REG_TABLE, String(req.query.row || '')).forEach((c) => events.push({ kind: 'color', target: c.fieldKey === 'main.regColorCelda' ? 'cell' : 'row', col: c.fieldKey === 'main.regColorCelda' ? (sidLabel.get(c.col) || String(c.label || '').split(' · ')[1] || c.col) : '', at: c.at, by: c.by, from: c.oldValue, to: c.newValue }));
        // del más nuevo al más viejo; a la misma hora, «lo creó» queda debajo de lo que esa carga le puso
        const rank = (e) => (e.kind === 'row' || e.kind === 'asis' ? 0 : 1);
        events.sort((a, b) => (a.at < b.at ? 1 : (a.at > b.at ? -1 : rank(b) - rank(a))));
        res.set('Cache-Control', 'no-store');
        res.json({ events: events.slice(0, ROW_HISTORY_MAX), total: events.length });
    }
    // ---- Captura a mano de renglones (Daniel, 2026-12-10, Registros pieza 1: alta, edición y baja) ----
    // Cada captura es UNA carga más del registro (source 'manual'; ver db.flexManualWrite): el filtro, el Excel, los totales, el Análisis y el registro de cambios la leen igual que a un Excel. La llave NO se cambia (un cambio de llave
    // es un alta nueva y la baja del renglón anterior). «Más reciente gana»: lo capturado a mano pisa lo cargado antes; un Excel posterior pisa solo las columnas que marque «Actualizar la que ya existe».
    // Permisos: «Agregar renglón» (colRegAgregarRenglonAuth) para el alta y «Editar renglón» (colRegEditarRenglonAuth) para editar y dar de baja; el servidor los exige aunque la pantalla ya los muestre bloqueados.
    const MANUAL_CELL_MAX = 500;
    const MANUAL_NUMBER_MAX = 1e15;
    const MANUAL_CANDIDATES_MAX = 24;
    const manualNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
    const cleanCell = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
    const manualForbidden = (res) => fail(res, 403, 'REG_ROW_FORBIDDEN');
    const sameNum = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    // Lo que hace falta para escribir: las columnas de la tabla como se ven hoy (clave estable `sid`), sin tocar la base. Responde { error } si el registro no tiene llave (todo «tal cual» o vacío).
    function manualContext(req, registry, lang) {
        const { clientId, isTestAccount } = req.user;
        const loads = db.flexVigenteLoads(clientId, isTestAccount, registry.key);
        const rolesLoads = loads.filter((l) => l.config.mode === 'roles');
        const built = flex.buildColumns(loads, { tz: 0, lang });
        const columns = built.columns;
        const keyCols = columns.filter((c) => c.kind === 'cell' && c.group === 'key');
        if (!rolesLoads.length || !keyCols.length) return { error: 'REG_MANUAL_NO_KEY' };
        return { clientId, isTestAccount, lang, loads, rolesLoads, loadIds: rolesLoads.map((l) => l.id), columns, keyCols, cellCols: columns.filter((c) => c.kind === 'cell'), valueCols: columns.filter((c) => c.kind === 'value'), bySid: new Map(columns.map((c) => [c.sid, c])) };
    }
    // Antes de escribir: centro de costos completo (toda operación va ligada a uno, igual que cargar un Excel) y que no haya una carga corriendo en este registro.
    function manualGuard(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        if (!hasCompleteCostCenter(clientId, isTestAccount)) { res.status(409).json({ code: 'COST_CENTER_REQUIRED', message: 'Primero crea un centro de costos completo en Nuestros Centros Costos: toda operación va ligada a uno.' }); return null; }
        if (regLoading.has(`${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`)) { res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' }); return null; }
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const ctx = manualContext(req, registry, body.lang === 'en' ? 'en' : 'es');
        if (ctx.error) { fail(res, 409, ctx.error); return null; }
        return ctx;
    }
    // Lo que escribió la persona: { sid: texto } revisado (texto sin saltos ni caracteres de control, de hasta 500 letras). Devuelve { cells: Map(columna → texto) } o { error, column }.
    function manualCells(ctx, raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'BAD_BODY' };
        const cells = new Map();
        for (const [sid, v] of Object.entries(raw)) {
            if (flexLinks.LINK_SID.test(sid)) return { error: 'REG_LINK_READONLY', column: sid }; // una columna traída de otro registro no se escribe aquí
            const col = ctx.bySid.get(sid);
            if (!col || col.kind === 'carga') return { error: 'BAD_COLUMN' };
            if (v !== null && typeof v === 'object') return { error: 'BAD_BODY' };
            const text = cleanCell(v);
            if (text.length > MANUAL_CELL_MAX) return { error: 'CELL_TOO_LONG', column: col.label || col.name };
            cells.set(col, text);
        }
        return { cells };
    }
    // Un número escrito a mano: undefined = vacío; { error } = no es un número.
    function manualNumber(text) {
        const n = manualReg.parseNumber(text);
        if (n === undefined) return undefined;
        if (n === null || !Number.isFinite(n) || Math.abs(n) > MANUAL_NUMBER_MAX) return { error: true };
        return n;
    }
    // Los textos de llave que puede tener un renglón con esos valores. La llave guarda el NOMBRE de cada columna llave tal como lo escribió la carga que la creó (puede variar en mayúsculas o acentos entre cargas):
    // `primary` es la que se escribe (los nombres de la carga más reciente) y `all` las que se buscan para saber si el renglón ya existe.
    function manualKeyTexts(ctx, registry, keyValues) {
        const configs = db.flexConfigLoads(ctx.clientId, ctx.isTestAccount, registry.key);
        const variants = new Map();
        configs.slice().reverse().forEach((l) => (Array.isArray(l.config.columns) ? l.config.columns : []).forEach((c) => {
            if (c.role !== 'key') return;
            const f = flex.foldName(c.name);
            if (!variants.has(f)) variants.set(f, []);
            if (!variants.get(f).includes(c.name)) variants.get(f).push(c.name);
        }));
        let combos = [[]];
        ctx.keyCols.forEach((c) => {
            const names = (variants.get(flex.foldName(c.name)) || [c.name]).slice(0, 4);
            const next = [];
            combos.forEach((combo) => names.forEach((name) => { if (next.length < MANUAL_CANDIDATES_MAX) next.push([...combo, [name, keyValues.get(c)]]); }));
            combos = next;
        });
        const all = combos.map((pairs) => flex.keyTextOf(pairs));
        return { primary: all[0], all };
    }
    const keyLabelOf = (ctx, valueOf) => ctx.keyCols.map((c) => valueOf(c)).filter((v) => v !== '' && v !== undefined && v !== null).join(' · ');
    const labelOfCol = (c) => c.label || c.name;
    // Deja la captura en el Registro de cambios: una línea de la carga («Renglón agregado a mano»…) y, en una edición, una por celda (antes → después), como las que deja un Excel que actualiza.
    function logManual(req, registry, result, manual, keyLabel) {
        const { clientId } = req.user;
        const who = changedByLabel(req);
        const reg = registry.name || registry.key;
        logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: result.loadId, recordLabel: keyLabel || registry.key, action: manual.action === 'alta' ? 'create' : 'update', fieldKey: `main.regManual_${manual.action}`, newValue: keyLabel, changedBy: who });
        if (manual.action === 'edit') (manual.changes || []).slice(0, CELL_LOG_MAX).forEach((c) => logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: result.loadId, recordLabel: `${reg} · ${c.col} · ${keyLabel}`, action: 'update', fieldKey: 'main.regCeldaActualizada', oldValue: c.before, newValue: c.after, changedBy: who }));
    }
    // GET: lo que vale hoy un renglón (para editarlo): los datos y los números tal como están guardados, sin el formato de la pantalla.
    function manualRowRoute(req, res, registry) {
        if (!regAbilities(req).canEditRow) return manualForbidden(res);
        const m = /^r:(\d+)$/.exec(String(req.params.rid || ''));
        if (!m) return fail(res, 400, 'BAD_ROW');
        const ctx = manualContext(req, registry, req.query.lang === 'en' ? 'en' : 'es');
        if (ctx.error) return fail(res, 409, ctx.error);
        const cur = db.flexManualRowRead(ctx.clientId, ctx.isTestAccount, registry.key, Number(m[1]), ctx.loadIds);
        if (!cur || cur.state === 'dead' || !ridSeen(req, registry, `r:${cur.id}`)) return fail(res, 404, 'ROW_NOT_FOUND');
        if (cur.state === 'baja') return res.status(409).json({ code: 'ROW_DE_BAJA', message: MESSAGES.ROW_DE_BAJA, rid: `r:${cur.id}` });
        const cells = {};
        const values = {};
        ctx.cellCols.forEach((c) => { const v = cur.cells[c.srcKey.slice(2)]; cells[c.sid] = v === undefined || v === null ? '' : String(v); });
        ctx.valueCols.forEach((c) => { const v = cur.values.get(c.srcKey); if (v !== undefined) values[c.sid] = v; });
        res.set('Cache-Control', 'no-store');
        res.json({ rid: `r:${cur.id}`, cells, values });
    }
    // POST: un renglón nuevo. Con la llave de uno que ya existe NO se escribe nada: se contesta con ese renglón para que la persona lo edite (o lo reactive si está de baja).
    function manualAddRoute(req, res, registry) {
        if (!regAbilities(req).canAddRow) return manualForbidden(res);
        const ctx = manualGuard(req, res, registry);
        if (!ctx) return;
        const parsed = manualCells(ctx, (req.body || {}).cells);
        if (parsed.error) return res.status(400).json({ code: parsed.error, message: MESSAGES[parsed.error], column: parsed.column });
        const keyValues = new Map();
        for (const c of ctx.keyCols) {
            const v = parsed.cells.get(c) || '';
            if (!v) return res.status(400).json({ code: 'KEY_REQUIRED', message: MESSAGES.KEY_REQUIRED, column: labelOfCol(c) });
            keyValues.set(c, v);
        }
        if (!siteWriteGate(req, res, registry, ctx, (c) => parsed.cells.get(c) || '')) return; // R2: el renglón nuevo queda en un sitio de quien lo captura
        const numbers = [];
        for (const c of ctx.valueCols) {
            const text = parsed.cells.get(c);
            if (text === undefined) continue;
            const n = manualNumber(text);
            if (n === undefined) continue;
            if (n && n.error) return res.status(400).json({ code: 'BAD_NUMBER', message: MESSAGES.BAD_NUMBER, column: labelOfCol(c) });
            numbers.push([c, n]);
        }
        const keys = manualKeyTexts(ctx, registry, keyValues);
        const hit = db.flexManualFindKey(ctx.clientId, ctx.isTestAccount, registry.key, keys.all);
        let reviveId = 0;
        if (hit) {
            const cur = db.flexManualRowRead(ctx.clientId, ctx.isTestAccount, registry.key, hit.id, ctx.loadIds);
            const hitRid = ridSeen(req, registry, `r:${hit.id}`) ? { rid: `r:${hit.id}` } : {}; // R2: de un renglón de otro sitio no se dice cuál es
            if (cur && cur.state === 'ok') return res.status(409).json({ code: 'ROW_EXISTS', message: MESSAGES.ROW_EXISTS, ...hitRid });
            if (cur && cur.state === 'baja') return res.status(409).json({ code: 'ROW_DE_BAJA', message: MESSAGES.ROW_DE_BAJA, ...hitRid });
            reviveId = hit.id; // existía pero ninguna carga vigente lo sostiene (su carga se anuló): se revive con lo que se escribió ahora
        }
        const keyLabel = keyLabelOf(ctx, (c) => keyValues.get(c));
        const cellsOf = {};
        ctx.cellCols.forEach((c) => { cellsOf[c.srcKey.slice(2)] = parsed.cells.get(c) || ''; });
        const changes = [];
        parsed.cells.forEach((text, c) => {
            if (text === '') return;
            const num = c.kind === 'value' ? numbers.find(([nc]) => nc === c) : null;
            changes.push({ col: labelOfCol(c), before: '', after: num ? String(num[1]) : text });
        });
        const manual = { action: 'alta', label: keyLabel, changes };
        try {
            const result = db.flexManualWrite({
                clientId: ctx.clientId, isTestData: ctx.isTestAccount, registryKey: registry.key, loadedBy: changedByLabel(req), loadedByUserId: req.user.sub, stamp: manualNow(), fileName: keyLabel, manual,
                ...(reviveId ? { rowId: reviveId, fills: ctx.cellCols.filter((c) => c.group !== 'key').map((c) => [c.srcKey.slice(2), parsed.cells.get(c) || '']), marks: [[db.FLEX_MARK_ALTA, '1']] } : { newRow: { keyText: keys.primary, cells: cellsOf } }),
                values: numbers.map(([c, n]) => [c.srcKey, n]),
            });
            logManual(req, registry, result, manual, keyLabel);
            notifyButtonAction(req, REG_TABLE, 'addRow', keyLabel);
            res.set('Cache-Control', 'no-store');
            return res.json({ ok: true, action: 'alta', loadId: result.loadId, rid: `r:${result.rowId}`, revived: !!reviveId });
        } catch (err) {
            if (/UNIQUE/i.test(String(err && err.message))) return res.status(409).json({ code: 'ROW_EXISTS', message: MESSAGES.ROW_EXISTS });
            console.error('Registros (tabla libre): el alta a mano falló:', err);
            return res.status(500).json({ code: 'MANUAL_ERROR', message: MESSAGES.MANUAL_ERROR });
        }
    }
    // PATCH: cambia datos y números de un renglón que existe. Solo se escribe lo que cambió; la llave no se cambia. Sin cambios no se guarda nada (no queda una carga vacía).
    function manualEditRoute(req, res, registry) {
        if (!regAbilities(req).canEditRow) return manualForbidden(res);
        const m = /^r:(\d+)$/.exec(String(req.params.rid || ''));
        if (!m) return fail(res, 400, 'BAD_ROW');
        const ctx = manualGuard(req, res, registry);
        if (!ctx) return;
        const parsed = manualCells(ctx, (req.body || {}).cells);
        if (parsed.error) return res.status(400).json({ code: parsed.error, message: MESSAGES[parsed.error], column: parsed.column });
        const cur = db.flexManualRowRead(ctx.clientId, ctx.isTestAccount, registry.key, Number(m[1]), ctx.loadIds);
        if (!cur || cur.state === 'dead' || !ridSeen(req, registry, `r:${cur.id}`)) return fail(res, 404, 'ROW_NOT_FOUND');
        if (cur.state === 'baja') return res.status(409).json({ code: 'ROW_DE_BAJA', message: MESSAGES.ROW_DE_BAJA, rid: `r:${cur.id}` });
        const nowOf = (c) => { const v = cur.cells[c.srcKey.slice(2)]; return v === undefined || v === null ? '' : String(v); };
        if (!siteWriteGate(req, res, registry, ctx, (c) => (parsed.cells.has(c) ? parsed.cells.get(c) : nowOf(c)))) return; // R2: no se puede mandar un renglón a un sitio que quien lo edita no ve
        const fills = [];
        const values = [];
        const changes = [];
        for (const [c, text] of parsed.cells) {
            if (c.kind === 'cell' && c.group === 'key') { if (text !== cleanCell(nowOf(c))) return res.status(400).json({ code: 'KEY_LOCKED', message: MESSAGES.KEY_LOCKED, column: labelOfCol(c) }); continue; }
            if (c.kind === 'cell') {
                const before = nowOf(c);
                if (text !== cleanCell(before)) { fills.push([c.srcKey.slice(2), text]); changes.push({ col: labelOfCol(c), before, after: text }); }
                continue;
            }
            // número
            const n = manualNumber(text);
            const had = cur.values.get(c.srcKey);
            if (n && n.error) return res.status(400).json({ code: 'BAD_NUMBER', message: MESSAGES.BAD_NUMBER, column: labelOfCol(c) });
            if (n === undefined) { if (had !== undefined) return res.status(400).json({ code: 'VALUE_CLEAR', message: MESSAGES.VALUE_CLEAR, column: labelOfCol(c) }); continue; }
            if (had === undefined || !sameNum(had, n)) { values.push([c.srcKey, n]); changes.push({ col: labelOfCol(c), before: had === undefined ? '' : String(had), after: String(n) }); }
        }
        res.set('Cache-Control', 'no-store');
        if (!changes.length) return res.json({ ok: true, unchanged: true, rid: `r:${cur.id}` });
        const keyLabel = keyLabelOf(ctx, (c) => nowOf(c));
        const manual = { action: 'edit', label: keyLabel, changes };
        try {
            const result = db.flexManualWrite({ clientId: ctx.clientId, isTestData: ctx.isTestAccount, registryKey: registry.key, loadedBy: changedByLabel(req), loadedByUserId: req.user.sub, stamp: manualNow(), fileName: keyLabel, manual, rowId: cur.id, fills, values });
            logManual(req, registry, result, manual, keyLabel);
            notifyButtonAction(req, REG_TABLE, 'editRow', keyLabel);
            return res.json({ ok: true, action: 'edit', loadId: result.loadId, rid: `r:${cur.id}`, changed: changes.length });
        } catch (err) {
            console.error('Registros (tabla libre): la edición a mano falló:', err);
            return res.status(500).json({ code: 'MANUAL_ERROR', message: MESSAGES.MANUAL_ERROR });
        }
    }
    // POST …/baja y …/reactivate: el renglón no se borra; se da de baja (deja de verse y de leerse en los análisis) y se puede reactivar. Todo queda en el historial.
    function manualBajaRoute(req, res, registry, action) {
        if (!regAbilities(req).canEditRow) return manualForbidden(res);
        const m = /^r:(\d+)$/.exec(String(req.params.rid || ''));
        if (!m) return fail(res, 400, 'BAD_ROW');
        const ctx = manualGuard(req, res, registry);
        if (!ctx) return;
        const cur = db.flexManualRowRead(ctx.clientId, ctx.isTestAccount, registry.key, Number(m[1]), ctx.loadIds);
        if (!cur || cur.state === 'dead' || !ridSeen(req, registry, `r:${cur.id}`)) return fail(res, 404, 'ROW_NOT_FOUND');
        if (action === 'baja' && cur.state === 'baja') return res.status(409).json({ code: 'ROW_DE_BAJA', message: MESSAGES.ROW_DE_BAJA, rid: `r:${cur.id}` });
        if (action === 'reactivar' && cur.state !== 'baja') return fail(res, 409, 'ROW_NOT_DE_BAJA');
        const keyLabel = keyLabelOf(ctx, (c) => { const v = cur.cells[c.srcKey.slice(2)]; return v === undefined || v === null ? '' : String(v); });
        const note = cleanCell((req.body || {}).note).slice(0, 300);
        const manual = { action, label: keyLabel, changes: [], ...(note ? { note } : {}) };
        try {
            const result = db.flexManualWrite({ clientId: ctx.clientId, isTestData: ctx.isTestAccount, registryKey: registry.key, loadedBy: changedByLabel(req), loadedByUserId: req.user.sub, stamp: manualNow(), fileName: keyLabel, manual, rowId: cur.id, marks: [[db.FLEX_MARK_BAJA, action === 'baja' ? '1' : '0']] });
            logManual(req, registry, result, manual, keyLabel);
            notifyButtonAction(req, REG_TABLE, 'editRow', keyLabel);
            res.set('Cache-Control', 'no-store');
            return res.json({ ok: true, action, loadId: result.loadId, rid: `r:${cur.id}` });
        } catch (err) {
            console.error('Registros (tabla libre): la baja a mano falló:', err);
            return res.status(500).json({ code: 'MANUAL_ERROR', message: MESSAGES.MANUAL_ERROR });
        }
    }
    // «Anular» una captura a mano: devuelve el renglón a como estaba. Solo si es lo ÚLTIMO que le pasó a ese renglón (ninguna carga vigente más nueva lo tocó, a mano o por Excel): si no, el valor de antes ya no sería el de antes.
    function manualAnnulRoute(req, res, registry, load) {
        const ability = regAbilities(req);
        const manual = load.manual || {};
        if (manual.action === 'cols' ? !(ability.canAnnul || ability.canLinkCols) : !(ability.canAnnul || (manual.action === 'alta' ? ability.canAddRow : ability.canEditRow))) return manual.action === 'cols' ? fail(res, 403, 'REG_LINK_FORBIDDEN') : manualForbidden(res);
        const { clientId, isTestAccount } = req.user;
        if (load.status !== 'vigente') return res.status(409).json({ code: 'LOAD_NOT_ACTIVE', message: 'Esa carga ya no está vigente.' });
        if (regLoading.has(`${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`)) return res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' });
        // un «Cambio de columnas» solo se anula si es el último (los vínculos de hoy son los de la carga vigente más reciente: anular uno viejo no cambiaría nada)
        if (manual.action === 'cols') { const newer = db.flexVigenteLoads(clientId, isTestAccount, registry.key).find((l) => l.id > load.id && flexLinks.isLinkLoad(l)); if (newer) return res.status(409).json({ code: 'LINK_NOT_LAST', message: MESSAGES.LINK_NOT_LAST, loadId: newer.id }); }
        if (manual.rowId && !ridSeen(req, registry, `r:${manual.rowId}`)) return fail(res, 404, 'ROW_NOT_FOUND'); // R2: la captura de un renglón de otro sitio no se anula desde aquí
        const later = manual.rowId ? db.flexRowTouchedAfter(clientId, isTestAccount, registry.key, manual.rowId, load.id) : null;
        if (later) return res.status(409).json({ code: 'MANUAL_NOT_LAST', message: MESSAGES.MANUAL_NOT_LAST, by: later.fileName || `#${later.id}`, loadId: later.id });
        const note = String((req.body && req.body.note) || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
        const annulled = db.annulRegistryLoad(load.id, clientId, isTestAccount, changedByLabel(req), note);
        if (!annulled) return res.status(409).json({ code: 'LOAD_NOT_ACTIVE', message: 'Esa carga ya no está vigente.' });
        logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: load.id, recordLabel: load.fileName || registry.key, action: 'update', fieldKey: 'main.regCargaEstado', oldValue: 'vigente', newValue: note ? `anulada · ${note}` : 'anulada', changedBy: changedByLabel(req) });
        notifyButtonAction(req, REG_TABLE, 'annul', load.fileName || registry.key);
        res.set('Cache-Control', 'no-store');
        return res.json({ load: annulled });
    }
    // ---- «Traer columnas de otros registros» (Daniel, 2026-12-10, «Sí a todo», Registros pieza 2) ----------------------------------------------------------------------
    // Un registro de tabla libre muestra columnas de OTRO registro, unidas por una columna de cada lado (Código ↔ Código por omisión; la persona puede elegir otra). Son vivas (se leen del origen al abrir la tabla),
    // de solo lectura y no tocan al origen. Cambiar la lista es de la hoja «Traer columnas de otros registros» (colRegTraerColumnasAuth) y de poder VER el registro de origen; cada cambio es una carga «Cambio de columnas» (ver flexLinks.js y db.flexLinksWrite).
    const linkForbidden = (res) => fail(res, 403, 'REG_LINK_FORBIDDEN');
    const visibleList = (req) => (deps.visibleRegistries ? deps.visibleRegistries(req) : []);
    const visibleOrigin = (req, key, self) => visibleList(req).find((r) => r.key === key && r.key !== self && r.kind === 'tabla') || null;
    // R1 (2026-12-11): los datos de un registro Específico solo salen hacia algo que lo ve la misma gente (ver regLinkRule en server.js): el motivo, o null si se puede
    const linkRuleOf = (req, dest, origin) => (deps.regLinkRule ? deps.regLinkRule(req, dest, origin) : null);
    const langOf = (req) => ((req.query && req.query.lang) === 'en' || (req.body && req.body.lang === 'en') ? 'en' : 'es');
    const LINK_LOG_MAX = 60;
    // GET: los vínculos de hoy (con lo que pasa con cada uno), los registros de donde se puede traer y las columnas de este registro con las que se puede unir
    function linksListRoute(req, res, registry) {
        const ctx = context(req, registry, { lang: langOf(req) }, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const origins = visibleList(req).filter((r) => r.kind === 'tabla' && r.key !== registry.key).map((r) => { const blocked = linkRuleOf(req, registry, r); return { key: r.key, name: r.name || r.key, ...(blocked ? { blocked } : {}) }; });
        res.set('Cache-Control', 'no-store');
        res.json({ links: ctx.linkInfo, origins, local: ctx.columns.filter((c) => c.kind === 'cell').map((c) => ({ sid: c.sid, label: c.label, group: c.group })), canLinkCols: regAbilities(req).canLinkCols, limits: { links: flexLinks.MAX_LINKS, cols: flexLinks.MAX_LINK_COLS } });
    }
    // GET ?source=: las columnas del registro de origen y la unión que se sugiere (la columna llave de este registro que se llama igual que una del origen)
    function linksOriginRoute(req, res, registry) {
        if (!regAbilities(req).canLinkCols) return linkForbidden(res);
        const origin = visibleOrigin(req, String(req.query.source || ''), registry.key);
        if (!origin) return fail(res, 404, 'LINK_ORIGIN');
        const ruled = linkRuleOf(req, registry, origin);
        if (ruled) return fail(res, 409, ruled);
        const { clientId, isTestAccount } = req.user;
        let table;
        try { table = clipTable(req, origin, flexLinks.originTable(clientId, isTestAccount, origin.key, langOf(req))); } catch (err) { console.error('Registros: no se pudo leer el origen:', err && err.message); return fail(res, 500, 'LINK_ERROR'); }
        const ctx = context(req, registry, { lang: langOf(req) });
        const locals = ctx.columns.filter((c) => c.kind === 'cell').sort((a, b) => (b.group === 'key') - (a.group === 'key'));
        let suggest = null;
        for (const lc of locals) {
            const same = table.columns.filter((c) => c.kind === 'text' && flex.foldName(c.label) === flex.foldName(lc.label));
            const pick = same.find((c) => c.group === 'key') || same[0];
            if (pick) { suggest = { local: lc.sid, remote: pick.key }; break; }
        }
        res.set('Cache-Control', 'no-store');
        res.json({ source: { key: origin.key, name: origin.name || origin.key }, rows: table.rows.length, columns: table.columns.filter((c) => c.kind !== 'load').map((c) => ({ sid: c.key, label: c.label, kind: c.kind, group: c.group, cls: c.cls || '' })), suggest });
    }
    // GET ?source=&local=&remote=: antes de traer, cuántos renglones de este registro encuentran pareja con esa unión y cuántas llaves se repiten en el origen
    function linksPreviewRoute(req, res, registry) {
        if (!regAbilities(req).canLinkCols) return linkForbidden(res);
        const origin = visibleOrigin(req, String(req.query.source || ''), registry.key);
        if (!origin) return fail(res, 404, 'LINK_ORIGIN');
        const ruled = linkRuleOf(req, registry, origin);
        if (ruled) return fail(res, 409, ruled);
        const { clientId, isTestAccount } = req.user;
        let table;
        try { table = clipTable(req, origin, flexLinks.originTable(clientId, isTestAccount, origin.key, langOf(req))); } catch (err) { console.error('Registros: no se pudo leer el origen:', err && err.message); return fail(res, 500, 'LINK_ERROR'); }
        const ctx = context(req, registry, { lang: langOf(req) });
        const localIdx = ctx.columns.findIndex((c) => c.sid === String(req.query.local || '') && c.kind === 'cell');
        const remoteIdx = table.columns.findIndex((c) => c.key === String(req.query.remote || '') && c.kind === 'text');
        if (localIdx < 0 || remoteIdx < 0) return fail(res, 400, 'LINK_BAD');
        const { lookup, dup } = flexLinks.lookupOf(table, remoteIdx);
        const CAP = 300000;
        let rows = 0;
        let matched = 0;
        let capped = false;
        scan(ctx, (get) => {
            rows += 1;
            const v = get(localIdx);
            if (v !== null && v !== undefined && v !== '' && lookup.has(flexLinks.normKey(v))) matched += 1;
            if (rows >= CAP) { capped = true; return false; }
            return true;
        });
        res.set('Cache-Control', 'no-store');
        res.json({ rows, matched, capped, dupKeys: dup.size, dupExamples: [...dup.values()].slice(0, 3) });
    }
    // Antes de escribir un cambio de columnas: centro de costos completo (toda operación va ligada a uno, igual que cargar un Excel) y que no haya una carga corriendo en este registro.
    function linkGuard(req, res, registry) {
        const { clientId, isTestAccount } = req.user;
        if (!hasCompleteCostCenter(clientId, isTestAccount)) { res.status(409).json({ code: 'COST_CENTER_REQUIRED', message: 'Primero crea un centro de costos completo en Nuestros Centros Costos: toda operación va ligada a uno.' }); return false; }
        if (regLoading.has(`${clientId}:${isTestAccount ? 1 : 0}:${registry.key}`)) { res.status(409).json({ code: 'REG_BUSY', message: 'Ya hay una carga de este registro en curso. Espera a que termine.' }); return false; }
        return true;
    }
    // Guarda la lista nueva de vínculos como UNA carga «Cambio de columnas» y la anota en el Registro de cambios: quién, cuándo, de qué registro y qué columnas entraron o salieron.
    function linksCommit(req, res, registry, loads, next, change) {
        const { clientId, isTestAccount } = req.user;
        if (next.length > flexLinks.MAX_LINKS || next.reduce((n, l) => n + l.cols.length, 0) > flexLinks.MAX_LINK_COLS) return fail(res, 400, 'LINK_LIMIT');
        const who = changedByLabel(req);
        const reg = registry.name || registry.key;
        try {
            const result = db.flexLinksWrite({ clientId, isTestData: isTestAccount, registryKey: registry.key, loadedBy: who, loadedByUserId: req.user.sub, stamp: manualNow(), fileName: change.sourceName, label: change.sourceName, link: { source: change.source, sourceName: change.sourceName, local: change.localName, remote: change.remoteName, added: change.added, removed: change.removed }, links: next });
            const summary = [change.added.length ? `＋ ${change.added.join(', ')}` : '', change.removed.length ? `－ ${change.removed.join(', ')}` : ''].filter(Boolean).join(' · ');
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_LOADS_TABLE, recordId: result.loadId, recordLabel: change.sourceName, action: 'update', fieldKey: 'main.regManual_cols', newValue: summary.slice(0, 300), changedBy: who });
            change.added.slice(0, LINK_LOG_MAX).forEach((label) => logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: result.loadId, recordLabel: `${reg} · ${change.sourceName}`, action: 'update', fieldKey: 'main.regColumnaTraida', oldValue: '', newValue: label, changedBy: who }));
            change.removed.slice(0, LINK_LOG_MAX).forEach((label) => logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: result.loadId, recordLabel: `${reg} · ${change.sourceName}`, action: 'update', fieldKey: 'main.regColumnaTraida', oldValue: label, newValue: '', changedBy: who }));
            notifyButtonAction(req, REG_TABLE, 'linkCols', change.sourceName);
            res.set('Cache-Control', 'no-store');
            return res.json({ ok: true, loadId: result.loadId, links: next.length, cols: next.reduce((n, l) => n + l.cols.length, 0) });
        } catch (err) {
            console.error('Registros (tabla libre): el cambio de columnas traídas falló:', err);
            return res.status(500).json({ code: 'MANUAL_ERROR', message: MESSAGES.MANUAL_ERROR });
        }
    }
    // POST { source, local, remote, cols: [sid] }: trae esas columnas del otro registro (si ya había un vínculo con la misma unión, se le suman)
    function linksAddRoute(req, res, registry) {
        if (!regAbilities(req).canLinkCols) return linkForbidden(res);
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const origin = visibleOrigin(req, String(body.source || ''), registry.key);
        if (!origin) return fail(res, 404, 'LINK_ORIGIN');
        const ruled = linkRuleOf(req, registry, origin);
        if (ruled) return fail(res, 409, ruled);
        if (!linkGuard(req, res, registry)) return;
        const { clientId, isTestAccount } = req.user;
        const ctx = context(req, registry, { lang: langOf(req) });
        const localCol = ctx.columns.find((c) => c.sid === String(body.local || '') && c.kind === 'cell');
        let table;
        try { table = clipTable(req, origin, flexLinks.originTable(clientId, isTestAccount, origin.key, langOf(req))); } catch (err) { console.error('Registros: no se pudo leer el origen:', err && err.message); return fail(res, 500, 'LINK_ERROR'); }
        const remoteCol = table.columns.find((c) => c.key === String(body.remote || '') && c.kind === 'text');
        if (!localCol || !remoteCol) return fail(res, 400, 'LINK_BAD');
        const wanted = [];
        for (const sid of Array.isArray(body.cols) ? body.cols : []) {
            const col = table.columns.find((c) => c.key === String(sid) && c.kind !== 'load');
            if (!col) return fail(res, 400, 'LINK_BAD');
            if (!wanted.some((w) => w.sid === col.key)) wanted.push({ sid: col.key, label: col.label || col.name });
        }
        if (!wanted.length) return fail(res, 400, 'LINK_NO_COLS');
        const sourceName = origin.name || origin.key;
        const next = flexLinks.currentLinks(ctx.loads);
        let link = next.find((l) => l.source === origin.key && l.local === localCol.sid && l.remote === remoteCol.key);
        let added;
        if (link) {
            added = wanted.filter((w) => !link.cols.some((c) => c.sid === w.sid));
            if (!added.length) return fail(res, 409, 'LINK_ALREADY');
            link.cols.push(...added);
        } else {
            added = wanted;
            link = { id: flexLinks.newLinkId(), source: origin.key, sourceName, local: localCol.sid, localName: localCol.label, remote: remoteCol.key, remoteName: remoteCol.label || remoteCol.name, cols: wanted.slice() };
            next.push(link);
        }
        return linksCommit(req, res, registry, ctx.loads, next, { source: origin.key, sourceName, localName: link.localName, remoteName: link.remoteName, added: added.map((c) => c.label), removed: [] });
    }
    // PATCH :id { cols: [sid] }: se quedan solo esas columnas (las que no vengan se quitan; sin ninguna, se quita el vínculo). DELETE :id quita todo el vínculo. Quitar una columna traída NO toca el otro registro.
    function linksChange(req, res, registry, keep) {
        if (!regAbilities(req).canLinkCols) return linkForbidden(res);
        if (!linkGuard(req, res, registry)) return;
        const ctx = context(req, registry, { lang: langOf(req) });
        const all = flexLinks.currentLinks(ctx.loads);
        const link = all.find((l) => l.id === String(req.params.id || ''));
        if (!link) return fail(res, 404, 'LINK_NOT_FOUND');
        const kept = keep === null ? [] : link.cols.filter((c) => keep.includes(c.sid));
        if (keep !== null && kept.length === link.cols.length) { res.set('Cache-Control', 'no-store'); return res.json({ ok: true, unchanged: true }); }
        const removed = link.cols.filter((c) => !kept.some((k) => k.sid === c.sid)).map((c) => c.label);
        const next = all.map((l) => (l.id === link.id ? { ...l, cols: kept } : l)).filter((l) => l.cols.length);
        return linksCommit(req, res, registry, ctx.loads, next, { source: link.source, sourceName: link.sourceName, localName: link.localName, remoteName: link.remoteName, added: [], removed });
    }
    function linksSetRoute(req, res, registry) {
        const cols = req.body && Array.isArray(req.body.cols) ? req.body.cols.map((s) => String(s)) : null;
        if (!cols) return fail(res, 400, 'LINK_BAD');
        return linksChange(req, res, registry, cols);
    }
    const linksRemoveRoute = (req, res, registry) => linksChange(req, res, registry, null);
    // ---- Color de celda, renglón y columna (Daniel, 2026-12-10, Registros pieza 3: «Diseño › Color») ----
    // Solo apariencia: no toca valores, filtros, búsqueda ni totales. «Solo para mí» (scope 'me') es de quien ve el registro (cada persona, lo suyo); «Para todos» (scope 'all') pide la hoja «Dar color para todos» (colRegColorTodosAuth) y deja
    // su rastro en el Registro de cambios (quién, cuándo, antes → después). Los colores de otra persona nunca se mandan. Una celda se nombra por su renglón (rid) y la llave estable de su columna (sid).
    function colorsOf(req, registry) {
        const { clientId, isTestAccount } = req.user;
        const me = req.user.sub;
        // rules: las reglas de color automático que ve quien mira ({ mine, all }); la pantalla las evalúa con public/RegRules.js
        return { ...db.listRegistryColors(clientId, isTestAccount, registry.key, me), legend: db.listRegistryColorLegend(clientId, isTestAccount, registry.key, me), rules: db.listRegistryColorRules(clientId, isTestAccount, registry.key, me), max: RegColors.LIMITS.perScope, maxCustom: RegColors.LIMITS.customColors, maxRules: RegRules.LIMITS.perScope };
    }
    // los colores que se pintan en el Excel: lo de todos y lo de quien descarga, con las reglas (null = no hay ninguno); ctx.colorPack ya los trae
    function paintOf(req, registry, ctx) {
        const pack = ctx.colorPack || colorPack(req, registry, ctx.columns, ctx.tz);
        return pack.res.any ? pack.res : null;
    }
    // Los colores EN USO que ve quien pregunta y en cuántos renglones (de todo el registro, sin los filtros de la pantalla): para elegir qué colores filtrar. ?col=<sid> cuenta solo esa columna.
    // { total, none (renglones sin color), colors: [{ color, rows }] }; sin colores de celda ni de renglón no se recorren los renglones: todos llevan los de las columnas.
    function colorsUsedRoute(req, res, registry) {
        const ctx = context(req, registry, { lang: req.query.lang, tz: req.query.tz }, { links: true, rules: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const sid = String(req.query.col || '');
        let idx = null;
        if (sid) { idx = ctx.columns.findIndex((c) => c.sid === sid); if (idx < 0) return fail(res, 400, 'BAD_COLUMN'); }
        const scope = colorScope(ctx.colorPack, ctx.columns, idx);
        const counts = new Map();
        let none = 0;
        let total = 0;
        if (!scope.painted && !(ctx.clip && ctx.clip.ev)) { // con recorte por Sitio (R2) hay que contar solo los renglones de quien mira: se recorren
            const loadIds = ctx.rolesLoads.map((l) => l.id);
            total = (loadIds.length ? db.flexCountRows(ctx.clientId, ctx.isTestAccount, registry.key, loadIds) : 0) + db.flexBlockCount(ctx.scopeAsis.map((l) => l.id));
            scope.base.forEach((h) => counts.set(h, total));
            if (!scope.base.size) none = total;
        } else {
            scan(ctx, (get, meta) => {
                const s = scope.colorsAt(meta ? meta.rid : '', get);
                total += 1;
                if (!s.size) none += 1;
                s.forEach((h) => counts.set(h, (counts.get(h) || 0) + 1));
                return true;
            });
        }
        res.set('Cache-Control', 'no-store');
        res.json({ total, none, col: sid, colors: [...counts.entries()].map(([color, rows]) => ({ color, rows })).sort((a, b) => b.rows - a.rows || (a.color < b.color ? -1 : 1)) });
    }
    const colorKindLabel = { cell: 'main.regColorCelda', row: 'main.regColorRenglon', col: 'main.regColorColumna' };
    function colorsSetRoute(req, res, registry) {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const scope = RegColors.SCOPES.includes(b.scope) ? b.scope : null;
        const target = RegColors.TARGETS.includes(b.target) ? b.target : null;
        if (!scope || !target) return fail(res, 400, 'COLOR_BAD');
        if (scope === 'all' && !regAbilities(req).canColorAll) return fail(res, 403, 'REG_COLOR_FORBIDDEN');
        let color = null; // sin color (o null) = quitar
        if (b.color !== null && b.color !== undefined && b.color !== '') { color = RegColors.clean(b.color); if (!color) return fail(res, 400, 'COLOR_BAD'); }
        const rowRef = target === 'col' ? '' : RegColors.cleanRow(b.row);
        const colRef = target === 'row' ? '' : RegColors.cleanCol(b.col);
        if (target !== 'col' && !rowRef) return fail(res, 400, 'BAD_ROW');
        if (target !== 'row' && !colRef) return fail(res, 400, 'BAD_COLUMN');
        const { clientId, isTestAccount } = req.user;
        const lang = langOf(req);
        // los nombres que se leen en el Registro de cambios; al poner un color el renglón y la columna tienen que existir (al quitarlo no: así se puede limpiar lo que ya no está)
        let rowLabel = '';
        if (rowRef) {
            const m = /^(r|a):(\d+)(?::(\d+))?$/.exec(rowRef);
            if (m[1] === 'r') {
                const keyText = db.flexRowKeyText(clientId, isTestAccount, registry.key, Number(m[2]));
                if (keyText === null && color) return fail(res, 404, 'ROW_NOT_FOUND');
                rowLabel = keyText || rowRef;
            } else {
                const load = db.registryLoadsById(clientId, isTestAccount, registry.key, [Number(m[2])]).get(Number(m[2]));
                if (!load && color) return fail(res, 404, 'ROW_NOT_FOUND');
                rowLabel = (load && load.fileName) || rowRef;
            }
        }
        let colLabel = colRef;
        if (colRef) {
            const ctx = context(req, registry, { lang }, { links: colRef.startsWith('l_') });
            const column = ctx.error ? null : ctx.columns.find((c) => c.sid === colRef);
            if (!column && color) return fail(res, 400, 'BAD_COLUMN');
            if (column) colLabel = column.label || column.name || colRef;
        }
        const owner = scope === 'all' ? 0 : Number(req.user.sub) || 0;
        const had = db.getRegistryColor(clientId, isTestAccount, registry.key, owner, target, rowRef, colRef);
        if (color && had === null && db.countRegistryColors(clientId, isTestAccount, registry.key, owner) >= RegColors.LIMITS.perScope) return fail(res, 409, 'COLOR_LIMIT');
        db.setRegistryColor({ clientId, forTestAccount: isTestAccount, registryKey: registry.key, owner, target, rowRef, colRef, color, by: changedByLabel(req) });
        const changed = (had || null) !== (color || null);
        if (scope === 'all' && changed) {
            const reg = registry.name || registry.key;
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: [reg, target === 'row' ? '' : colLabel, target === 'col' ? '' : rowLabel].filter(Boolean).join(' · '), action: 'update', fieldKey: colorKindLabel[target], oldValue: had || '', newValue: color || '', changedBy: changedByLabel(req), rowKey: rowRef, colKey: colRef });
            notifyButtonAction(req, REG_TABLE, 'colorAll', [colLabel && target !== 'row' ? colLabel : '', target === 'col' ? '' : rowLabel].filter(Boolean).join(' · ') || reg);
        }
        res.set('Cache-Control', 'no-store');
        res.json({ ok: true, changed, color });
    }
    // Lo que significa cada color (opcional) y la paleta propia: «Solo para mí» (me) o «Para todos» (all, con la hoja). remove quita el color de la paleta propia (y su significado).
    function colorsLegendRoute(req, res, registry) {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const scope = RegColors.SCOPES.includes(b.scope) ? b.scope : null;
        const color = RegColors.clean(b.color);
        if (!scope || !color) return fail(res, 400, 'COLOR_BAD');
        if (scope === 'all' && !regAbilities(req).canColorAll) return fail(res, 403, 'REG_COLOR_FORBIDDEN');
        const { clientId, isTestAccount } = req.user;
        const owner = scope === 'all' ? 0 : Number(req.user.sub) || 0;
        const meaning = RegColors.cleanMeaning(b.meaning);
        const before = db.getRegistryColorMeaning(clientId, isTestAccount, registry.key, owner, color);
        // una fila sin significado solo vale como color de la paleta propia (y solo si no es de los 8 de siempre); en lo demás, sin significado = sin fila
        const keep = scope === 'me' ? (meaning !== '' || !RegColors.isBase(color)) : meaning !== '';
        const remove = b.remove === true || !keep;
        if (!remove && before === null && scope === 'me' && !RegColors.isBase(color) && db.countRegistryCustomColors(clientId, isTestAccount, registry.key, owner, RegColors.BASE.map((x) => x.hex)) >= RegColors.LIMITS.customColors) return fail(res, 409, 'COLOR_CUSTOM_LIMIT');
        db.setRegistryColorMeaning({ clientId, forTestAccount: isTestAccount, registryKey: registry.key, owner, color, meaning, remove, by: changedByLabel(req) });
        const after = remove ? '' : meaning;
        if (scope === 'all' && (before || '') !== after) {
            logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${registry.name || registry.key} · ${color}`, action: 'update', fieldKey: 'main.regColorSignificado', oldValue: before || '', newValue: after, changedBy: changedByLabel(req) });
            notifyButtonAction(req, REG_TABLE, 'colorAll', color);
        }
        res.set('Cache-Control', 'no-store');
        res.json({ ok: true, legend: db.listRegistryColorLegend(clientId, isTestAccount, registry.key, req.user.sub) });
    }
    // ---- Color AUTOMÁTICO por regla (Daniel, 2026-12-10, «Color automático por regla»: «Sí a las recomendaciones») ----
    // Una regla pinta una celda (la de la columna que evalúa) o todo el renglón cuando se cumple su condición (public/RegRules.js). «Solo para mí» (scope 'me') es de quien la hizo; «Para todos» (scope 'all') pide la misma hoja que el color
    // a mano para todos (colRegColorTodosAuth) y deja su rastro en el Registro de cambios (alta, cambio, quita y orden). Hasta 20 por grupo. Las personales de otra persona nunca se mandan ni se pueden tocar (para ella no existen: 404).
    // El color NO se guarda en los renglones: se calcula al ver, al filtrar por color y al bajar el Excel con el mismo evaluador.
    const ruleLabels = (columns) => { const m = new Map(columns.map((c) => [c.sid, c.label || c.name || c.sid])); return (sid) => m.get(sid) || sid; };
    const rulesOf = (req, registry) => db.listRegistryColorRules(req.user.clientId, req.user.isTestAccount, registry.key, req.user.sub);
    function logRule(req, registry, columns, before, after) {
        const labelOf = ruleLabels(columns);
        const lang = langOf(req);
        const was = before ? RegRules.describe(before, labelOf, lang) : '';
        const now = after ? RegRules.describe(after, labelOf, lang) : '';
        if (was === now) return;
        const rule = after || before;
        const reg = registry.name || registry.key;
        logTableChange({ registryKey: registry.key, clientId: req.user.clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: `${reg} · ${labelOf(rule.col)}`, action: 'update', fieldKey: 'main.regColorRegla', oldValue: was, newValue: now, changedBy: changedByLabel(req), colKey: rule.col });
        notifyButtonAction(req, REG_TABLE, 'colorAll', reg);
    }
    // la regla del :id si quien llama la puede tocar; si no, ya respondió y devuelve null
    function ruleFor(req, res, registry) {
        const id = Number(req.params.id);
        const found = Number.isInteger(id) && id > 0 ? db.getRegistryColorRule(req.user.clientId, req.user.isTestAccount, registry.key, id) : null;
        const me = Number(req.user.sub) || 0;
        if (!found || (found.owner !== 0 && found.owner !== me)) { fail(res, 404, 'COLOR_RULE_NOT_FOUND'); return null; }
        if (found.owner === 0 && !regAbilities(req).canColorAll) { fail(res, 403, 'REG_COLOR_FORBIDDEN'); return null; }
        return found;
    }
    const ruleBody = (req) => (req.body && typeof req.body === 'object' ? req.body : {});
    function colorRuleAddRoute(req, res, registry) {
        const b = ruleBody(req);
        const scope = RegColors.SCOPES.includes(b.scope) ? b.scope : null;
        if (!scope) return fail(res, 400, 'COLOR_RULE_BAD');
        if (scope === 'all' && !regAbilities(req).canColorAll) return fail(res, 403, 'REG_COLOR_FORBIDDEN');
        const ctx = context(req, registry, { lang: langOf(req), tz: b.tz }, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const cleaned = RegRules.clean(b, ctx.columns);
        if (cleaned.error) return fail(res, 400, cleaned.error);
        const { clientId, isTestAccount } = req.user;
        const owner = scope === 'all' ? 0 : Number(req.user.sub) || 0;
        if (db.countRegistryColorRules(clientId, isTestAccount, registry.key, owner) >= RegRules.LIMITS.perScope) return fail(res, 409, 'COLOR_RULE_LIMIT');
        const id = db.addRegistryColorRule({ clientId, forTestAccount: isTestAccount, registryKey: registry.key, owner, rule: cleaned.rule, by: changedByLabel(req) });
        if (scope === 'all') logRule(req, registry, ctx.columns, null, cleaned.rule);
        res.set('Cache-Control', 'no-store');
        res.json({ ok: true, id, rules: rulesOf(req, registry) });
    }
    function colorRuleEditRoute(req, res, registry) {
        const found = ruleFor(req, res, registry);
        if (!found) return undefined;
        const b = ruleBody(req);
        const ctx = context(req, registry, { lang: langOf(req), tz: b.tz }, { links: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        const cleaned = RegRules.clean(b, ctx.columns);
        if (cleaned.error) return fail(res, 400, cleaned.error);
        const { clientId, isTestAccount } = req.user;
        db.updateRegistryColorRule({ clientId, forTestAccount: isTestAccount, registryKey: registry.key, id: found.id, rule: cleaned.rule, by: changedByLabel(req) });
        if (found.owner === 0) logRule(req, registry, ctx.columns, found, cleaned.rule);
        res.set('Cache-Control', 'no-store');
        return res.json({ ok: true, id: found.id, rules: rulesOf(req, registry) });
    }
    function colorRuleDeleteRoute(req, res, registry) {
        const found = ruleFor(req, res, registry);
        if (!found) return undefined;
        const { clientId, isTestAccount } = req.user;
        db.deleteRegistryColorRule(clientId, isTestAccount, registry.key, found.id);
        if (found.owner === 0) { const ctx = context(req, registry, { lang: langOf(req) }, { links: true }); logRule(req, registry, ctx.error ? [] : ctx.columns, found, null); }
        res.set('Cache-Control', 'no-store');
        return res.json({ ok: true, rules: rulesOf(req, registry) });
    }
    // ids = TODOS los números de las reglas de ese grupo, en el orden nuevo
    function colorRulesOrderRoute(req, res, registry) {
        const b = ruleBody(req);
        const scope = RegColors.SCOPES.includes(b.scope) ? b.scope : null;
        const ids = Array.isArray(b.ids) ? b.ids.map(Number) : null;
        if (!scope || !ids || ids.some((n) => !Number.isInteger(n) || n <= 0)) return fail(res, 400, 'COLOR_RULE_BAD');
        if (scope === 'all' && !regAbilities(req).canColorAll) return fail(res, 403, 'REG_COLOR_FORBIDDEN');
        const current = rulesOf(req, registry)[scope === 'all' ? 'all' : 'mine'];
        if (ids.length !== current.length || new Set(ids).size !== ids.length || current.some((r) => !ids.includes(r.id))) return fail(res, 409, 'COLOR_RULE_NOT_FOUND');
        const { clientId, isTestAccount } = req.user;
        if (!ids.every((id, i) => current[i].id === id)) {
            db.reorderRegistryColorRules({ clientId, forTestAccount: isTestAccount, registryKey: registry.key, owner: scope === 'all' ? 0 : Number(req.user.sub) || 0, ids, by: changedByLabel(req) });
            if (scope === 'all') {
                const ctx = context(req, registry, { lang: langOf(req) }, { links: true });
                const labelOf = ruleLabels(ctx.error ? [] : ctx.columns);
                const lang = langOf(req);
                const list = (rules) => rules.map((r, i) => `${i + 1}) ${RegRules.describe(r, labelOf, lang)}`).join(' | ').slice(0, 900);
                const byId = new Map(current.map((r) => [r.id, r]));
                const reg = registry.name || registry.key;
                logTableChange({ registryKey: registry.key, clientId, tableKey: REG_TABLE, recordId: 0, recordLabel: reg, action: 'update', fieldKey: 'main.regColorReglaOrden', oldValue: list(current), newValue: list(ids.map((id) => byId.get(id))), changedBy: changedByLabel(req) });
                notifyButtonAction(req, REG_TABLE, 'colorAll', reg);
            }
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ ok: true, rules: rulesOf(req, registry) });
    }
    // Cuántos renglones cumple cada regla que quien pregunta ve (cada una por su cuenta, sin importar cuál gana), de TODO el registro; con draft, también cuántos cumpliría una regla sin guardar (la vista previa del editor).
    // { total, counts: { <id>: n }, draft: n | null, broken: [ids de reglas cuya columna ya no existe] }
    function colorRulesCountRoute(req, res, registry) {
        const b = ruleBody(req);
        const ctx = context(req, registry, { lang: langOf(req), tz: b.tz }, { links: true, rules: true });
        if (ctx.error) return fail(res, 400, ctx.error);
        let draftBuilt = null;
        if (b.draft && typeof b.draft === 'object') {
            const cleaned = RegRules.clean(b.draft, ctx.columns);
            if (cleaned.error) return fail(res, 400, cleaned.error);
            draftBuilt = RegRules.compile({ mine: [{ id: 'draft', ...cleaned.rule }], all: [] }, ctx.columns, { today: RegRules.todayOf(ctx.tz) });
            draftBuilt.used.forEach((i) => ctx.ruleUsed.add(i)); // las columnas de la regla nueva también se leen
        }
        const list = ctx.colorPack.compiled.list.concat(draftBuilt ? draftBuilt.list : []);
        const counts = new Map(list.map((r) => [r.id, 0]));
        let total = 0;
        scan(ctx, (get) => { total += 1; for (const r of list) if (r.test(get)) counts.set(r.id, counts.get(r.id) + 1); return true; });
        const draft = draftBuilt ? (counts.get('draft') || 0) : null;
        counts.delete('draft');
        res.set('Cache-Control', 'no-store');
        res.json({ total, counts: Object.fromEntries(counts), draft, broken: [...ctx.colorPack.compiled.broken] });
    }
    return { colorRuleAddRoute, colorRuleEditRoute, colorRuleDeleteRoute, colorRulesOrderRoute, colorRulesCountRoute, colorsSetRoute, colorsLegendRoute, colorsUsedRoute, linksListRoute, linksOriginRoute, linksPreviewRoute, linksAddRoute, linksSetRoute, linksRemoveRoute, manualRowRoute, manualAddRoute, manualEditRoute, manualBajaRoute, manualAnnulRoute, rowHistoryRoute, dataRoute, valuesRoute, totalsRoute, exportRoute, inspectRoute, importRoute, formatRoute, columnFormatRoute, typeCheckRoute, classFormatRoute, classLookRoute, columnsRoute, stripDatesRoute, roleRoute, roleClashesRoute, loadActionRoute };
};
