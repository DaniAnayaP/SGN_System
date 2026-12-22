'use strict';
// ---------------------------------------------------------------------------
// ACCESOS DEL SISTEMA (Daniel, 2026-12-22; maqueta «Registro del sistema», cuadro 4 «Acceso por acceso»): el Registro del sistema, pero acceso por acceso. La columna vertebral es el ÁRBOL REAL de accesos que ya arma
// buildAccessCatalog() de db.js (departamentos › áreas › apartados › pantallas › bloques de columnas › columnas, botones e iconos; hoy 7,504). NADA se escribe a mano: si el árbol crece, la pantalla lo muestra sola.
// Vive en Configuración SaaS › «Desarrollo Web» › «Accesos del sistema» (hoja saas-dev-tree). PIEZA 2 de 4: la pieza 1 son las filas por parte del sistema (endDevRegistryDb.js); las siguientes agregan comentarios y acuerdo, y el mapa.
//
// TABLAS (todas adicionales; configuración interna de SGN, el Reinicio las conserva):
//   dev_registry_marks       las MARCAS, pocas (una fila solo si SGN marcó algo en ese acceso): access_key (PK, la llave del árbol), cinco medidas web / app1 / app2 / tested / on_state y su nota «qué hace» (what_text).
//       Cada medida guarda 1 (Listo), 0.5 (A medias), 0 (Falta), -1 («No aplica» puesto A PROPÓSITO) o NULL (SIN marca propia: hereda). Sin marca propia ni nota la fila se borra: es solo un apunte de trabajo.
//   dev_registry_rules       «Reglas que se quedaron»: el texto de cada una («solo aplica si…»), se anota UNA vez. Nunca se borra: se desactiva.
//   dev_registry_rule_links  a qué accesos se pega cada regla (una regla puede pegarse a muchos accesos; una regla sin accesos vale para todo el sistema). Pegada a un acceso vale también para todo lo que está adentro.
//
// REGLAS DE LAS MARCAS (las mismas del Registro):
//   · VALOR EFECTIVO de una medida en un acceso = su marca propia; si no tiene, la del ANCESTRO MÁS CERCANO que la tenga («heredada»); si ninguno, el valor AUTOMÁTICO: la Web vale «Listo» porque el acceso existe en el árbol;
//     App 1, App 2, Tu prueba y Encendida quedan «Sin marcar» (no cuentan en el avance). Cada medida hereda por su cuenta. Marcar un departamento vale para todo lo de adentro sin escribir nada en sus hijos.
//     «Quitar marca propia» devuelve las cinco medidas a lo heredado. Cada valor dice de dónde viene: «propia», «heredada de …» o «automática».
//   · AVANCE de un acceso con marca (propia o heredada) = promedio de sus medidas que SÍ valen un número (Listo = 100, A medias = 50, Falta = 0): «No aplica» y «Sin marcar» no cuentan; la Web automática (Listo) sí cuenta cuando
//     hay otra marca. Un acceso sin ninguna marca (todo automático) queda «Sin marcar» y no entra a ningún promedio.
//   · AVANCE de una PANTALLA = promedio del avance de ella (si tiene marca) y de cada acceso de adentro que tenga marca PROPIA (una columna, un botón, un icono, un bloque): así lo marcado por dentro sí se nota en la pantalla.
//   · AVANCE de un departamento, área o apartado = promedio del avance de las PANTALLAS que contiene que ya tienen marca; las demás se cuentan aparte como «sin marcar».
//   · Una columna, botón, icono o bloque muestra su propio avance (si tiene marca propia o heredada).
// ---------------------------------------------------------------------------
const SearchSyntax = require('./public/SearchSyntax');

const WHAT_MAX = 400;
const RULE_MAX = 300;
const RULES_MAX = 500;
const LINKS_MAX = 300; // accesos por regla
const KEY_MAX = 400;
const QUERY_MAX = 80;
const PAGE_MAX = 200;
const PAGE_DEFAULT = 100;
const OFFSET_MAX = 20000;
const NO_NOTES = Object.freeze({ count: 0, agreement: null });
const NA = -1; // «No aplica» puesto a propósito (NULL = sin marca propia)
const MEASURES = ['web', 'app1', 'app2', 'tested', 'on'];
const COLUMNS = ['web', 'app1', 'app2', 'tested', 'on_state'];
const TYPES = ['department', 'area', 'apartado', 'pantalla', 'group', 'column', 'button', 'icon'];
const TYPE_IX = Object.fromEntries(TYPES.map((t, i) => [t, i]));
const CONTAINERS = ['department', 'area', 'apartado'];
// el nombre del departamento sale de su sección del menú (menu.json): igual que server.js
const DEPT_KEYS = {
    main: 'menu.mainSection', finance: 'menu.finance', accounting: 'menu.accounting', 'human-resources': 'menu.humanResources', marketing: 'menu.marketing', commercial: 'menu.commercial', purchasing: 'menu.purchasing',
    'supply-chain': 'menu.supplyChain', 'management-control': 'menu.managementControl', 'general-management': 'menu.generalManagement', 'steering-committee': 'menu.steeringCommittee', certifications: 'menu.certifications',
    'information-technology': 'menu.informationTechnology', analysis: 'menu.analysis', 'my-customers': 'menu.myCustomers', training: 'menu.training',
};

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
// Un texto corto de una línea: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const clip = (text, max) => { const s = String(text == null ? '' : text); return chars(s) > max ? `${Array.from(s).slice(0, max - 1).join('')}…` : s; };
// Lo que SGN manda para UNA medida: undefined = no se toca · 'inherit' = quitar su marca propia (hereda) · 'na' = «No aplica» · un número de 0 a 1 con dos decimales. 'BAD' si no vale.
const readMark = (raw) => {
    if (raw === undefined) return undefined;
    if (raw === 'inherit' || raw === null) return null;
    if (raw === 'na') return NA;
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d(\.\d{1,2})?$/.test(raw.trim()) ? Number(raw) : NaN);
    if (!Number.isFinite(n) || n < 0 || n > 1) return 'BAD';
    return Math.round(n * 100) / 100;
};
const lastSeg = (key) => { const parts = String(key).split('::'); const tail = parts[2] || parts[1] || parts[0] || ''; return tail.split('/').pop() || String(key); };
const roundPct = (fraction) => Math.round(fraction * 100);

module.exports = function createEndDevTreeDb(db, { getCatalog, seeds, getNotes } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS dev_registry_marks (
            access_key  TEXT PRIMARY KEY,
            web         REAL,
            app1        REAL,
            app2        REAL,
            tested      REAL,
            on_state    REAL,
            what_text   TEXT NOT NULL DEFAULT '',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS dev_registry_rules (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            seed_key    TEXT NOT NULL DEFAULT '',
            rule_text   TEXT NOT NULL,
            active      INTEGER NOT NULL DEFAULT 1,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_dev_registry_rules_seed ON dev_registry_rules (seed_key) WHERE seed_key <> '';
        CREATE TABLE IF NOT EXISTS dev_registry_rule_links (
            rule_id     INTEGER NOT NULL,
            access_key  TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (rule_id, access_key)
        );
        CREATE INDEX IF NOT EXISTS idx_dev_registry_rule_links_key ON dev_registry_rule_links (access_key);
    `);

    // ---- el árbol: estructura fija (el catálogo se arma una vez) ------------------------------------------------------------------------------
    let S = null;
    function structure() {
        if (S) return S;
        const cat = getCatalog();
        const nodes = cat.nodes;
        const kids = new Map();
        nodes.forEach((n) => { if (!kids.has(n.p)) kids.set(n.p, []); kids.get(n.p).push(n); });
        // cuántos hay adentro por tipo (todos los niveles de abajo): se junta de abajo hacia arriba (los hijos siempre vienen después de su padre)
        const inside = new Map(nodes.map((n) => [n.k, new Array(TYPES.length).fill(0)]));
        for (let i = nodes.length - 1; i >= 0; i -= 1) {
            const n = nodes[i];
            if (!n.p) continue;
            const mine = inside.get(n.k);
            const up = inside.get(n.p);
            up[TYPE_IX[n.ty]] += 1;
            for (let j = 0; j < TYPES.length; j += 1) up[j] += mine[j];
        }
        const byType = new Array(TYPES.length).fill(0);
        nodes.forEach((n) => { byType[TYPE_IX[n.ty]] += 1; });
        S = { nodes, index: cat.index, kids, inside, byType, roots: kids.get('') || [] };
        return S;
    }
    const ancestorsOf = (key) => {
        const { index } = structure();
        const out = [];
        for (let p = (index.get(key) || {}).p; p; p = (index.get(p) || {}).p) out.unshift(p);
        return out;
    };
    // todo lo de adentro de un acceso, en el orden del árbol (de arriba hacia abajo)
    function descendantsOf(key) {
        const { kids, nodes } = structure();
        if (!key) return nodes;
        const out = [];
        const stack = [...(kids.get(key) || [])].reverse();
        while (stack.length) {
            const n = stack.pop();
            out.push(n);
            const k = kids.get(n.k);
            if (k) for (let i = k.length - 1; i >= 0; i -= 1) stack.push(k[i]);
        }
        return out;
    }

    // ---- nombres y ayuda, en el idioma de la pantalla -----------------------------------------------------------------------------------------
    let LABELS = null;
    const labelsOf = (lang) => {
        if (!LABELS) LABELS = { es: require('./public/i18n/es.json'), en: require('./public/i18n/en.json') };
        return LABELS[lang === 'en' ? 'en' : 'es'];
    };
    const langOf = (raw) => (raw === 'en' ? 'en' : 'es');
    const pick = (root, key) => String(key || '').split('.').reduce((o, k) => (o && typeof o === 'object' && has(o, k) ? o[k] : undefined), root);
    const nameCache = { es: null, en: null };
    function namesOf(lang) {
        if (nameCache[lang]) return nameCache[lang];
        const L = labelsOf(lang);
        const ES = labelsOf('es');
        const map = new Map();
        structure().nodes.forEach((n) => {
            const key = n.ty === 'department' ? DEPT_KEYS[n.k.split('::')[0]] : n.l;
            let text = key ? pick(L, key) : undefined;
            if (typeof text !== 'string') text = key ? pick(ES, key) : undefined;
            if (typeof text !== 'string' || !text) text = lastSeg(n.k);
            else Object.entries(n.lp || {}).forEach(([k, v]) => { text = text.split(`{${k}}`).join(String(v)); });
            map.set(n.k, text);
        });
        nameCache[lang] = map;
        return map;
    }
    const routeOf = (key, lang, from = 0) => { const names = namesOf(lang); return ancestorsOf(key).concat(key).slice(from).map((k) => names.get(k) || k).join(' › '); };
    const crumbsOf = (key, lang) => {
        const names = namesOf(lang);
        const { index } = structure();
        return ancestorsOf(key).concat(key).map((k) => ({ key: k, name: names.get(k) || k, type: (index.get(k) || {}).ty }));
    };
    // El texto de ayuda propio de un acceso (lo que ya dice la ayuda de la pantalla), si existe: por su último tramo o por su nombre del menú
    function helpOf(n, lang) {
        const L = labelsOf(lang).help || {};
        const ES = labelsOf('es').help || {};
        for (const k of [lastSeg(n.k), (n.l || '').split('.').pop()]) {
            if (!k) continue;
            const h = has(L, k) ? L[k] : (has(ES, k) ? ES[k] : null);
            if (h && typeof h.what === 'string' && h.what) return h.what;
        }
        return '';
    }

    // Qué pantallas del árbol tienen texto de Modo ayuda propio en cada idioma (sin el respaldo del español: «Sueltos» del Registro, PIEZA 4)
    function helpCoverage() {
        const ES = labelsOf('es').help || {};
        const EN = labelsOf('en').help || {};
        const ok = (L, n) => [lastSeg(n.k), (n.l || '').split('.').pop()].some((k) => { if (!k || !has(L, k)) return false; const h = L[k]; return !!(h && typeof h.what === 'string' && h.what); });
        return structure().nodes.filter((n) => n.ty === 'pantalla').map((n) => ({ k: n.k, es: ok(ES, n), en: ok(EN, n) }));
    }

    // ---- marcas, herencia y avance (se calcula en cada lectura: 7,504 accesos, unos milisegundos) -----------------------------------------------
    // Estado: para cada acceso, por medida: v = número | 'na' | null (sin marcar) · s = 0 automática / 1 heredada / 2 propia · f = de qué acceso viene
    function computeState() {
        const { nodes, index, kids } = structure();
        const marks = new Map(db.prepare('SELECT * FROM dev_registry_marks').all().map((r) => [r.access_key, r]));
        const eff = new Map();
        const ROOT = { v: [1, null, null, null, null], s: [0, 0, 0, 0, 0], f: [null, null, null, null, null] };
        for (const n of nodes) {
            const up = n.p ? eff.get(n.p) : ROOT;
            const own = marks.get(n.k);
            const v = new Array(5); const s = new Array(5); const f = new Array(5);
            for (let i = 0; i < 5; i += 1) {
                const m = own ? own[COLUMNS[i]] : null;
                if (m !== null && m !== undefined) { v[i] = m === NA ? 'na' : m; s[i] = 2; f[i] = n.k; } else { v[i] = up.v[i]; s[i] = up.s[i] ? 1 : 0; f[i] = up.s[i] === 2 ? n.p : (up.s[i] === 1 ? up.f[i] : null); }
            }
            eff.set(n.k, { v, s, f });
        }
        const base = (e) => { const nums = e.v.filter((x) => typeof x === 'number'); return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null; };
        const marked = (e) => e.s.some((x) => x > 0);
        // el avance PROPIO de cada acceso con marca (propia o heredada) y, aparte, el de cada pantalla (ella y lo marcado por dentro)
        const baseProg = new Map(); // llave → fracción 0..1 | null (null = sin marca o sin ninguna medida que valga un número)
        const ownMarked = [];
        for (const n of nodes) {
            const own = marks.get(n.k);
            if (own && COLUMNS.some((c) => own[c] !== null && own[c] !== undefined)) ownMarked.push(n);
            const e = eff.get(n.k);
            baseProg.set(n.k, marked(e) ? base(e) : null);
        }
        const pAcc = new Map();
        for (const n of nodes) if (n.ty === 'pantalla') { const b = baseProg.get(n.k); pAcc.set(n.k, b === null ? { sum: 0, n: 0 } : { sum: b, n: 1 }); }
        for (const d of ownMarked) {
            const b = baseProg.get(d.k);
            if (b === null) continue;
            for (const a of ancestorsOf(d.k)) { const x = pAcc.get(a); if (x) { x.sum += b; x.n += 1; } }
        }
        const prog = new Map(baseProg); // llave → avance final: el de una pantalla promedia lo suyo y lo marcado por dentro
        pAcc.forEach((x, k) => prog.set(k, x.n ? x.sum / x.n : null));
        // departamentos, áreas y apartados: el promedio de las pantallas que ya tienen avance
        const cont = new Map();
        for (const n of nodes) {
            if (n.ty !== 'pantalla') continue;
            const pr = prog.get(n.k);
            if (pr === null) continue;
            for (const a of ancestorsOf(n.k)) {
                if (!CONTAINERS.includes((index.get(a) || {}).ty)) continue;
                const x = cont.get(a) || { sum: 0, n: 0 };
                x.sum += pr; x.n += 1; cont.set(a, x);
            }
        }
        const progress = (n) => {
            const { inside } = structure();
            if (CONTAINERS.includes(n.ty)) {
                const c = cont.get(n.k) || { sum: 0, n: 0 };
                const total = inside.get(n.k)[TYPE_IX.pantalla];
                return { pct: c.n ? roundPct(c.sum / c.n) : null, marked: c.n, total };
            }
            const f = prog.get(n.k);
            return { pct: f === null ? null : roundPct(f), marked: f === null ? 0 : 1, total: 1 };
        };
        let general = null;
        { let sum = 0; let cnt = 0; nodes.forEach((n) => { if (n.ty === 'pantalla') { const f = prog.get(n.k); if (f !== null) { sum += f; cnt += 1; } } }); if (cnt) general = { pct: roundPct(sum / cnt), marked: cnt }; }
        return { marks, eff, progress, general, kids };
    }

    // ---- las reglas: lo pegado a cada acceso -------------------------------------------------------------------------------------------------
    function loadRules() {
        const rules = new Map(db.prepare('SELECT * FROM dev_registry_rules ORDER BY id').all().map((r) => [r.id, {
            id: r.id, text: r.rule_text, active: !!r.active, seed: !!r.seed_key, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, keys: [],
        }]));
        const byKey = new Map();
        db.prepare('SELECT rule_id, access_key FROM dev_registry_rule_links ORDER BY rule_id, access_key').all().forEach((l) => {
            const r = rules.get(l.rule_id);
            if (!r) return;
            r.keys.push(l.access_key);
            if (!byKey.has(l.access_key)) byKey.set(l.access_key, []);
            byKey.get(l.access_key).push(r);
        });
        return { rules, byKey };
    }
    // Las reglas de un acceso: las propias (pegadas a él) y las que le llegan de un ancestro; solo las activas
    function rulesFor(key, R) {
        const own = (R.byKey.get(key) || []).filter((r) => r.active);
        const inherited = [];
        const seen = new Set(own.map((r) => r.id));
        ancestorsOf(key).reverse().forEach((a) => (R.byKey.get(a) || []).forEach((r) => { if (r.active && !seen.has(r.id)) { seen.add(r.id); inherited.push({ rule: r, from: a }); } }));
        return { own, inherited };
    }
    const globalRules = (R) => [...R.rules.values()].filter((r) => r.active && !r.keys.length);

    // ---- una fila de la lista --------------------------------------------------------------------------------------------------------------
    function rowOf(n, st, R, lang, names, withRoute, sums) {
        const { inside, kids } = structure();
        const e = st.eff.get(n.k);
        const own = st.marks.get(n.k);
        const rl = rulesFor(n.k, R);
        const counts = inside.get(n.k);
        const innerCounts = {};
        TYPES.forEach((t, i) => { if (counts[i]) innerCounts[t] = counts[i]; });
        const row = {
            key: n.k, parent: n.p, type: n.ty, name: names.get(n.k) || n.k,
            kids: (kids.get(n.k) || []).length, inside: innerCounts,
            values: MEASURES.map((m, i) => ({ v: e.v[i], src: e.s[i] === 2 ? 'own' : (e.s[i] === 1 ? 'inherited' : 'auto'), from: e.f[i], fromName: e.f[i] ? (names.get(e.f[i]) || '') : '' })),
            progress: st.progress(n),
            note: own ? own.what_text : '',
            help: clip(helpOf(n, lang), 200),
            rules: { own: rl.own.map((r) => ({ id: r.id, text: r.text })), inherited: rl.inherited.length },
            markedAt: own ? own.updated_at : '', markedBy: own ? own.updated_by : '',
            notes: (sums && sums.get(n.k)) || NO_NOTES, // PIEZA 3: cuántas notas de comentarios y acuerdo tiene y su acuerdo final vigente
        };
        if (withRoute) row.route = routeOf(n.k, lang);
        return row;
    }

    const notesFor = (keys) => { const notes = getNotes ? getNotes() : null; return notes ? notes.summaries('access', keys) : null; };
    function readQuery(q) {
        const query = typeof q === 'string' ? oneLine(q) : '';
        if (chars(query) > QUERY_MAX) return { error: 'QUERY' };
        return { query };
    }

    // La lista de un nivel (los hijos de `parent`) o, con búsqueda o tipo, todo lo de adentro de `parent` que cumple (en el orden del árbol). parent '' = todo el sistema.
    function list({ parent, q, type, offset, limit, lang: rawLang } = {}) {
        const lang = langOf(rawLang);
        const { index, kids, roots } = structure();
        const pk = typeof parent === 'string' ? parent : '';
        if (pk && (pk.length > KEY_MAX || !index.has(pk))) return { error: 'NOT_FOUND' };
        const text = readQuery(q);
        if (text.error) return { error: text.error };
        if (text.query && !SearchSyntax.ready('contains', text.query)) return { error: 'SHORT' };
        const wantType = type === undefined || type === '' || type === null ? '' : String(type);
        if (wantType && !TYPES.includes(wantType)) return { error: 'TYPE' };
        const off = Number.isInteger(offset) && offset >= 0 ? Math.min(offset, OFFSET_MAX) : 0;
        const lim = Number.isInteger(limit) && limit > 0 ? Math.min(limit, PAGE_MAX) : PAGE_DEFAULT;
        const names = namesOf(lang);
        const st = computeState();
        const R = loadRules();
        const searching = !!(text.query || wantType);
        let pool;
        if (searching) {
            const test = text.query ? SearchSyntax.compile('contains', text.query) : null;
            pool = descendantsOf(pk).filter((n) => (!wantType || n.ty === wantType) && (!test || test(names.get(n.k) || '')));
        } else {
            pool = pk ? (kids.get(pk) || []) : roots;
        }
        const slice = pool.slice(off, off + lim);
        const sums = notesFor(slice.map((n) => n.k).concat(pk ? [pk] : []));
        return {
            mode: searching ? 'search' : 'children', parent: pk, crumbs: pk ? crumbsOf(pk, lang) : [], total: pool.length, offset: off, more: off + lim < pool.length,
            rows: slice.map((n) => rowOf(n, st, R, lang, names, searching, sums)),
            parentRow: pk ? rowOf(index.get(pk), st, R, lang, names, false, sums) : null,
        };
    }

    // El resumen de todo el sistema: cuántos accesos hay de cada tipo, cuántas pantallas ya tienen marca y el avance de lo marcado
    function summary() {
        const { byType, nodes } = structure();
        const st = computeState();
        const R = loadRules();
        let pantallas = 0; let withProgress = 0;
        nodes.forEach((n) => { if (n.ty === 'pantalla') { pantallas += 1; if (st.progress(n).pct !== null) withProgress += 1; } });
        const rules = [...R.rules.values()];
        return {
            total: nodes.length, byType: Object.fromEntries(TYPES.map((t, i) => [t, byType[i]])),
            pantallas: { total: pantallas, marked: withProgress, unmarked: pantallas - withProgress }, general: st.general ? st.general.pct : null,
            marksOwn: st.marks.size, rules: { total: rules.length, active: rules.filter((r) => r.active).length },
        };
    }

    // Todo de un acceso para sus ventanas: su fila, su ruta, sus marcas propias, el texto de ayuda completo y sus reglas
    function node(key, rawLang) {
        const lang = langOf(rawLang);
        const { index } = structure();
        if (typeof key !== 'string' || !key || key.length > KEY_MAX || !index.has(key)) return { error: 'NOT_FOUND' };
        const n = index.get(key);
        const names = namesOf(lang);
        const st = computeState();
        const R = loadRules();
        const row = rowOf(n, st, R, lang, names, true, notesFor([key]));
        const own = st.marks.get(key);
        const rl = rulesFor(key, R);
        row.help = helpOf(n, lang);
        row.ownMarks = MEASURES.map((m, i) => { const x = own ? own[COLUMNS[i]] : null; return x === null || x === undefined ? 'inherit' : (x === NA ? 'na' : x); });
        row.crumbs = crumbsOf(key, lang);
        return {
            row,
            rules: {
                own: rl.own.map((r) => ({ id: r.id, text: r.text, links: r.keys.length })),
                inherited: rl.inherited.map(({ rule, from }) => ({ id: rule.id, text: rule.text, from, fromName: names.get(from) || '' })),
                global: globalRules(R).map((r) => ({ id: r.id, text: r.text })),
                pasteable: [...R.rules.values()].filter((r) => r.active && !r.keys.includes(key)).map((r) => ({ id: r.id, text: r.text, links: r.keys.length })),
            },
        };
    }

    // ---- las marcas: escribir ------------------------------------------------------------------------------------------------------------------
    const ownOf = (key) => db.prepare('SELECT * FROM dev_registry_marks WHERE access_key = ?').get(key) || null;
    function readMarks(body) {
        const b = obj(body);
        const value = {};
        for (const m of MEASURES) {
            const x = readMark(b[m]);
            if (x === 'BAD') return { error: 'MEASURE' };
            if (x !== undefined) value[m] = x;
        }
        if (!Object.keys(value).length) return { error: 'MEASURE' };
        return { value };
    }
    const hasKey = (key) => typeof key === 'string' && key.length > 0 && key.length <= KEY_MAX && structure().index.has(key);
    // Pone (o quita) las marcas propias de UN acceso. value: { web?, app1?, … } con número, NA o null (sin marca propia). Sin marcas ni nota, la fila se borra.
    function setMarks(key, value, by, now = Date.now()) {
        if (!hasKey(key)) return { error: 'NOT_FOUND' };
        const before = ownOf(key);
        const at = isoNow(now);
        const next = {};
        MEASURES.forEach((m, i) => { const col = COLUMNS[i]; next[col] = has(value, m) ? value[m] : (before ? before[col] : null); });
        const note = before ? before.what_text : '';
        const empty = COLUMNS.every((c) => next[c] === null || next[c] === undefined) && !note;
        if (empty) { if (before) db.prepare('DELETE FROM dev_registry_marks WHERE access_key = ?').run(key); } else if (before) {
            db.prepare('UPDATE dev_registry_marks SET web = ?, app1 = ?, app2 = ?, tested = ?, on_state = ?, updated_at = ?, updated_by = ? WHERE access_key = ?')
                .run(next.web, next.app1, next.app2, next.tested, next.on_state, at, by, key);
        } else {
            db.prepare('INSERT INTO dev_registry_marks (access_key, web, app1, app2, tested, on_state, what_text, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(key, next.web, next.app1, next.app2, next.tested, next.on_state, '', at, by);
        }
        return { before: before || null, after: empty ? null : ownOf(key) };
    }
    const clearMarks = (key, by, now) => setMarks(key, { web: null, app1: null, app2: null, tested: null, on: null }, by, now);
    // La nota «qué hace» de UN acceso (texto de una línea; '' la quita)
    function setWhat(key, raw, by, now = Date.now()) {
        if (!hasKey(key)) return { error: 'NOT_FOUND' };
        const text = clean(raw, WHAT_MAX);
        if (text === null) return { error: 'WHAT' };
        const before = ownOf(key);
        const at = isoNow(now);
        const noMarks = !before || COLUMNS.every((c) => before[c] === null || before[c] === undefined);
        if (!text && noMarks) { if (before) db.prepare('DELETE FROM dev_registry_marks WHERE access_key = ?').run(key); } else if (before) {
            db.prepare('UPDATE dev_registry_marks SET what_text = ?, updated_at = ?, updated_by = ? WHERE access_key = ?').run(text, at, by, key);
        } else {
            db.prepare('INSERT INTO dev_registry_marks (access_key, what_text, updated_at, updated_by) VALUES (?, ?, ?, ?)').run(key, text, at, by);
        }
        return { before: before ? before.what_text : '', after: text };
    }

    // ---- las reglas: escribir ------------------------------------------------------------------------------------------------------------------
    const ruleRow = (id) => db.prepare('SELECT * FROM dev_registry_rules WHERE id = ?').get(id) || null;
    const ruleCount = () => db.prepare('SELECT COUNT(*) AS n FROM dev_registry_rules').get().n;
    const linkCount = (id) => db.prepare('SELECT COUNT(*) AS n FROM dev_registry_rule_links WHERE rule_id = ?').get(id).n;
    function createRule(raw, by, now = Date.now()) {
        const text = clean(raw, RULE_MAX);
        if (!text) return { error: 'RULE_TEXT' };
        if (ruleCount() >= RULES_MAX) return { error: 'LIMIT' };
        const at = isoNow(now);
        const info = db.prepare('INSERT INTO dev_registry_rules (rule_text, active, created_at, created_by, updated_at, updated_by) VALUES (?, 1, ?, ?, ?, ?)').run(text, at, by, at, by);
        return { id: Number(info.lastInsertRowid), text };
    }
    function updateRule(id, raw, by, now = Date.now()) {
        const before = ruleRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const text = clean(raw, RULE_MAX);
        if (!text) return { error: 'RULE_TEXT' };
        db.prepare('UPDATE dev_registry_rules SET rule_text = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(text, isoNow(now), by, id);
        return { id, before: before.rule_text, after: text };
    }
    function setRuleActive(id, active, by, now = Date.now()) {
        const before = ruleRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!!before.active === !!active) return { error: 'STATUS' };
        db.prepare('UPDATE dev_registry_rules SET active = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(active ? 1 : 0, isoNow(now), by, id);
        return { id, text: before.rule_text };
    }
    function linkRule(id, key, by, now = Date.now()) {
        const rule = ruleRow(id);
        if (!rule) return { error: 'NOT_FOUND' };
        if (!hasKey(key)) return { error: 'NOT_FOUND_KEY' };
        if (linkCount(id) >= LINKS_MAX) return { error: 'LIMIT' };
        const info = db.prepare('INSERT OR IGNORE INTO dev_registry_rule_links (rule_id, access_key, created_at, created_by) VALUES (?, ?, ?, ?)').run(id, key, isoNow(now), by);
        if (!info.changes) return { error: 'STATUS' };
        return { id, text: rule.rule_text };
    }
    function unlinkRule(id, key, by) { // eslint-disable-line no-unused-vars
        const rule = ruleRow(id);
        if (!rule) return { error: 'NOT_FOUND' };
        const info = db.prepare('DELETE FROM dev_registry_rule_links WHERE rule_id = ? AND access_key = ?').run(id, typeof key === 'string' ? key : '');
        if (!info.changes) return { error: 'STATUS' };
        return { id, text: rule.rule_text };
    }
    // Todas las reglas (activas y desactivadas) con a cuántos accesos están pegadas y los primeros de ellos
    function rulesList(rawLang) {
        const lang = langOf(rawLang);
        const names = namesOf(lang);
        const R = loadRules();
        return [...R.rules.values()].map((r) => ({
            id: r.id, text: r.text, active: r.active, seed: r.seed, links: r.keys.length,
            preview: r.keys.slice(0, 3).map((k) => ({ key: k, name: names.get(k) || k, route: routeOf(k, lang, Math.max(0, ancestorsOf(k).length - 1)) })),
            updatedAt: r.updatedAt, updatedBy: r.updatedBy,
        }));
    }
    // Los accesos a los que está pegada UNA regla (con su ruta completa), para verlos
    function ruleLinks(id, rawLang) {
        const lang = langOf(rawLang);
        const rows = db.prepare('SELECT access_key FROM dev_registry_rule_links WHERE rule_id = ? ORDER BY access_key').all(id);
        const names = namesOf(lang);
        return rows.map((r) => ({ key: r.access_key, name: names.get(r.access_key) || r.access_key, route: structure().index.has(r.access_key) ? routeOf(r.access_key, lang) : r.access_key }));
    }

    // ---- siembra de las reglas (una vez; lo editado o desactivado no se toca) ------------------------------------------------------------------
    let seeded = false;
    function ensureSeed() {
        if (seeded) return;
        const list = seeds || require('./endDevTreeSeed');
        const exists = db.prepare('SELECT id FROM dev_registry_rules WHERE seed_key = ?');
        const ins = db.prepare("INSERT INTO dev_registry_rules (seed_key, rule_text, active, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, ?, 'sistema', ?, 'sistema')");
        const link = db.prepare("INSERT OR IGNORE INTO dev_registry_rule_links (rule_id, access_key, created_at, created_by) VALUES (?, ?, ?, 'sistema')");
        const at = isoNow();
        const { nodes } = structure();
        db.transaction(() => {
            list.forEach((s) => {
                if (exists.get(s.key)) return; // ya sembrada (quizá editada, desactivada o con otros accesos): no se toca
                const id = Number(ins.run(s.key, s.text, at, at).lastInsertRowid);
                (typeof s.link === 'function' ? s.link(nodes) : []).forEach((k) => link.run(id, k, at));
            });
        })();
        seeded = true;
    }

    return {
        ensureSeed, list, summary, node, setMarks, clearMarks, setWhat, readMarks, createRule, updateRule, setRuleActive, linkRule, unlinkRule, rulesList, ruleLinks,
        shortRoute: (key, lang) => routeOf(key, langOf(lang), Math.max(0, ancestorsOf(key).length - 2)),
        nameOf: (key, lang) => namesOf(langOf(lang)).get(key) || key,
        structure, namesOf, computeState, descendantsOf, ancestorsOf, helpOf, helpCoverage,
        constants: { WHAT_MAX, RULE_MAX, RULES_MAX, LINKS_MAX, QUERY_MAX, PAGE_MAX, PAGE_DEFAULT, MEASURES, TYPES },
    };
};
module.exports.TYPES = TYPES;
module.exports.MEASURES = MEASURES;
module.exports.NA = NA;
