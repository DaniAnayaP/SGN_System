'use strict';
// ---------------------------------------------------------------------------
// REGISTRO DEL SISTEMA — PIEZA 4 «Mapa de relaciones» y «Sueltos» (Daniel, 2026-12-22: «diagramas de todo, aunque sea inmenso, para ver cómo está relacionado todo y ver si algo está suelto»).
// Aquí viven las CUENTAS de las dos pantallas de solo lectura (no guardan nada; no hay tablas nuevas):
//
//   chain()   «Cadena por servicio» (Mapa de relaciones): por cada servicio de UMBRAL (App 2) qué lo mueve y qué lo rodea, leído de las fuentes reales:
//             interruptor global (endUmbralServicesDb.js) · pantalla de administración, de base de datos y de cobro (SaasAdminCatalog.js) · categoría de Actividad (endActivityDb.js) ·
//             capa del Calendario (endCalendar.js) · Modo ayuda de su pantalla de administración (data-help-key + help.* en es y en) · y si está listo.
//   loose()   «Sueltos»: detección AUTOMÁTICA de lo que quedó suelto o a medias, en 11 reglas. Cada regla se calcula aparte con try/catch: si una fuente no se puede leer aquí, esa regla dice
//             «No disponible aquí» en vez de romper las demás. Estado de cada regla: 'loose' (suelto de verdad), 'approved' (aprobado a propósito), 'info' (informativa: NO cuenta como suelto), 'unavailable' u 'ok'.
//
// CACHÉ: lo calculado se guarda ~5 minutos (con la hora del cálculo); «Actualizar» recalcula, pero nunca más de una vez cada 10 segundos (aunque lo pidan muchas personas).
// Todo es de lectura: nada de lo que se lee sale con texto de una persona ni con datos de un cliente; solo nombres de pantallas, llaves de accesos y números.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const CACHE_MS = 5 * 60 * 1000;
const MIN_FORCE_MS = 10 * 1000;
const ITEMS_MAX = 100; // hallazgos que se enseñan por regla (el total sale aparte)

// La pantalla de administración SaaS de cada servicio de UMBRAL: copia A MANO de UMBRAL_SAAS_ORDER_IDS de Dashboard.js (no se puede leer de ahí). Un servicio sin pantalla propia queda en null (Capacitación no tiene: «Aprender en Mi cartera»
// es de los videos y guías de SGN, otra categoría de Actividad). Si una de estas ya no está en el catálogo, la celda lo dice.
const ADMIN_SCREEN = {
    finance: 'saas-finance', invoices: 'saas-invoices', connect: 'saas-connect', gps: null, invest: 'saas-invest-offers', loans: 'saas-loans', spaces: 'saas-spaces', notes: 'saas-notes',
    calendar: null, tips: 'saas-tips', frases: 'saas-frases-catalog', training: null, checador: 'saas-checador', mercadito: 'saas-mercadito', library: 'saas-biblioteca', storage: 'saas-biblioteca', analysis: 'saas-biblioteca',
};
// La categoría de Actividad de cada servicio (endActivityDb.js CATS). GPS todavía no guarda nada.
const ACTIVITY_CAT = { finance: 'fin', invoices: 'inv', connect: 'conn', gps: null, invest: 'opp', loans: 'loan', spaces: 'space', notes: 'notes', calendar: 'cal', tips: 'tips', frases: 'phr', training: 'trn', checador: 'chk', mercadito: 'mkt', library: null, storage: null, analysis: null };
// Los 5 archivos de la App móvil que NO se sincronizan con la Web (congelados hasta que Daniel diga). Lista fija.
const FROZEN = ['Admin-ArbolMaestroSaaS.js', 'PermissionCostTree.js', 'SaasAdminCatalog.js', 'BusinessSectorIcons.js', 'MobileTreeNav.js'];
// La tarjeta «Giros de Negocio» de la App SaaS (AppAdminInicio.js, CATEGORY_ITEMS, id 'sectors') usa un nombre corto que no coincide con el de la pantalla: es el ÚNICO alias a mano; las demás tarjetas se emparejan por id o por nombre (breadcrumbKey = labelKey)
const TILE_ALIAS = { sectors: 'saas-business-sectors' };
// Pantallas de SOLO LECTURA: no guardan nada, así que no llevan historial de cambios
const READ_ONLY_TABLES = ['cadena-servicios', 'sueltos'];
const READ_ONLY_PREFIXES = ['db-']; // «Base de datos» de cada servicio de UMBRAL: solo se mira

const isoNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

module.exports = function createEndDevMap(db, deps = {}) {
    const { getUmbral, getTree, getActivity, getCalendar, getTableKeys, getResetTables } = deps;
    let historySource = () => { throw new Error('sin fuente'); }; // el servidor la pone al arrancar (server.js: SAAS_TABLE_CHANGES_KEYS)
    const cache = { chain: null, loose: null };
    const forced = { chain: 0, loose: 0 };

    // ---- fuentes reales ------------------------------------------------------------------------------------------------------------------------
    // El catálogo de pantallas de SaaS (se lee del propio archivo de la Web, igual que lo carga el navegador)
    function catalogScreens() {
        const sandbox = { window: {} };
        vm.runInNewContext(read('public/SaasAdminCatalog.js'), sandbox, { timeout: 3000 });
        const out = [];
        const walk = (n) => {
            if (Array.isArray(n)) n.forEach(walk);
            else if (n && typeof n === 'object') {
                if (n.itemId && Array.isArray(n.apartados)) out.push({ id: n.itemId, labelKey: n.labelKey || '', href: n.href || '' });
                Object.values(n).forEach(walk);
            }
        };
        walk(sandbox.window.SAAS_ADMIN_CATALOG);
        return out;
    }
    let dicts = null;
    const dictionaries = () => { if (!dicts) dicts = { es: JSON.parse(read('public/i18n/es.json')), en: JSON.parse(read('public/i18n/en.json')) }; return dicts; };
    const helpOk = (d, key) => { const h = d.help && has(d.help, key) ? d.help[key] : null; return !!(h && typeof h.what === 'string' && h.what); };
    // Cuántos textos de Modo ayuda (con es y en) tiene una pantalla: las llaves data-help-key de su página y de sus archivos Admin-*.js
    function helpCountOf(href) {
        const file = String(href).split('?')[0];
        if (!/^[\w.-]+\.html$/.test(file)) return null;
        const html = read(`public/${file}`);
        let text = html;
        (html.match(/<script[^>]+src="([^"?]+\.js)"/g) || []).forEach((tag) => {
            const src = /src="([^"?]+\.js)"/.exec(tag)[1];
            if (/^Admin-[\w-]+\.js$/.test(src) && fs.existsSync(path.join(ROOT, 'public', src))) text += `\n${read(`public/${src}`)}`;
        });
        const keys = new Set();
        for (const m of text.matchAll(/data-help-key\s*[=:]\s*["']([\w]+)["']/g)) keys.add(m[1]);
        const { es, en } = dictionaries();
        return Array.from(keys).filter((k) => helpOk(es, k) && helpOk(en, k)).length;
    }

    // Qué categorías de Actividad tienen de verdad algo que las llene: fuentes de lectura (SOURCES), kinds anotados (EVENT_CAT + endActivityRecorder) y los avisos en memoria de endActivityRoutes.js (notas, frases, actualizaciones)
    function producingCats() {
        const a = getActivity();
        const out = new Set([...(a.SOURCE_CATS || []), ...Object.values(a.EVENT_CAT || {})]);
        for (const m of read('endActivityRoutes.js').matchAll(/\bcat:\s*'([a-z]+)'/g)) out.add(m[1]);
        return new Set(Array.from(out).filter((c) => a.CATS.includes(c)));
    }
    // El Calendario junta «Actividad» de TODAS las categorías (endCalendarRoutes.js activityItems → eventsBetween); cal.ACTIVITY_CATS es una constante que nadie usa (muerta): NO se mira.
    // Un servicio sale en el Calendario con CAPA PROPIA (cal.LAYER_SERVICE), «Por Actividad» (si tiene categoría con algo que la llene) o no sale; el Calendario mismo es «self».
    function calendarOf(svc, cal, hasActivity) {
        if (svc === 'calendar') return 'self';
        if (Object.values(cal.LAYER_SERVICE).includes(svc)) return 'layer';
        return hasActivity ? 'activity' : null;
    }

    // ---- CADENA POR SERVICIO ---------------------------------------------------------------------------------------------------------------
    function computeChain() {
        const umbral = getUmbral();
        const cats = producingCats();
        const cal = getCalendar();
        const screens = new Map(catalogScreens().map((s) => [s.id, s]));
        const rows = umbral.SERVICES.map((svc) => {
            const set = umbral.getSettings(svc);
            const sw = typeof umbral.oldSwitch === 'function' ? umbral.oldSwitch(svc) : 'unset';
            let switchState;
            if (!set.ready) switchState = 'off';
            else if (set.closedAll) switchState = 'closed_all';
            else if (sw === 'open') switchState = 'open_all';
            else switchState = 'trial';
            const adminId = ADMIN_SCREEN[svc] || null;
            const admin = adminId && screens.has(adminId) ? { id: adminId, labelKey: screens.get(adminId).labelKey, href: screens.get(adminId).href } : null;
            const cat = ACTIVITY_CAT[svc] || null;
            let help = null;
            try { help = admin ? helpCountOf(admin.href) : null; } catch (e) { help = null; }
            return {
                svc, ready: !!set.ready, switchState,
                admin: admin ? { id: admin.id, labelKey: admin.labelKey } : (adminId ? { id: adminId, labelKey: '', missing: true } : null),
                db: screens.has(`saas-db-${svc}`), charge: screens.has(`saas-charge-${svc}`),
                activity: cat && cats.has(cat) ? cat : null,
                calendar: calendarOf(svc, cal, !!(cat && cats.has(cat))), help,
            };
        });
        return { computedAt: isoNow(), rows };
    }

    // ---- SUELTOS -----------------------------------------------------------------------------------------------------------------------------
    // Cada regla devuelve { status: 'loose'|'approved'|'ok', items: [{ name?, labelKey?, k?, where?, note? }], total } o lanza (= «No disponible aquí»)
    const RULES = [
        // (i) pantallas de SaaS sin tarjeta en la App SaaS
        ['appTile', () => {
            const screens = catalogScreens();
            const src = read('mobile-app/www/AppAdminInicio.js');
            const block = /const CATEGORY_ITEMS = \{([\s\S]*?)\n\};/.exec(src);
            if (!block) throw new Error('sin CATEGORY_ITEMS');
            const tiles = Array.from(block[1].matchAll(/\{\s*id:\s*'([\w-]+)'[^}]*?breadcrumbKey:\s*'([\w.]+)'/g)).map((m) => ({ id: m[1], key: m[2] }));
            if (!tiles.length) throw new Error('sin tarjetas');
            const hasTile = (s) => tiles.some((x) => x.id === s.id || TILE_ALIAS[x.id] === s.id || (s.labelKey && x.key === s.labelKey));
            const items = screens.filter((s) => !hasTile(s)).map((s) => ({ labelKey: s.labelKey, name: s.labelKey ? '' : s.id, where: s.id }));
            return { status: 'loose', items, total: items.length, of: screens.length };
        }],
        // (ii) pantallas del catálogo de accesos sin texto de ayuda (es y en). INFORMATIVA: el Modo ayuda se guarda por pantalla/elemento (data-help-key), no por cada acceso del árbol
        ['help', () => {
            const cov = getTree().helpCoverage();
            const items = cov.filter((p) => !p.es || !p.en).map((p) => ({ k: p.k, note: !p.es && !p.en ? 'both' : (!p.es ? 'es' : 'en') }));
            return { status: 'info', items, total: items.length, of: cov.length };
        }],
        // (iii) tablas de SaaS sin historial de cambios (las de solo lectura no lo necesitan)
        ['history', () => {
            const withHistory = new Set(historySource());
            const all = getTableKeys();
            const items = all.filter((k) => !withHistory.has(k) && !READ_ONLY_TABLES.includes(k) && !READ_ONLY_PREFIXES.some((p) => k.startsWith(p))).map((k) => ({ name: k, where: k }));
            return { status: 'loose', items, total: items.length, of: all.length };
        }],
        // (iv-a) relaciones que apuntan a accesos que ya no existen
        ['relHang', () => {
            const { index } = getTree().structure();
            const rows = db.prepare('SELECT access_key AS a, related_key AS r, kind FROM access_relations ORDER BY id').all();
            const items = [];
            rows.forEach((r) => {
                if (!index.has(r.a)) items.push({ name: r.a, where: r.kind, note: 'access' });
                else if (!index.has(r.r)) items.push({ name: r.r, where: r.kind, note: 'related', k: r.a });
            });
            return { status: 'loose', items, total: items.length, of: rows.length };
        }],
        // (iv-b) pantallas sin ninguna relación (marcar un contenedor vale para toda su rama: cuenta la pantalla, lo de arriba y lo de adentro). INFORMATIVA: las relaciones se guardan por elemento, no por cada acceso
        ['relNone', () => {
            const used = new Set();
            db.prepare('SELECT access_key AS a, related_key AS r FROM access_relations').all().forEach((r) => { used.add(r.a); used.add(r.r); });
            const tree = getTree();
            const pantallas = tree.structure().nodes.filter((n) => n.ty === 'pantalla');
            const related = (n) => used.has(n.k) || tree.ancestorsOf(n.k).some((k) => used.has(k)) || tree.descendantsOf(n.k).some((d) => used.has(d.k));
            const items = pantallas.filter((n) => !related(n)).map((n) => ({ k: n.k }));
            return { status: 'info', items, total: items.length, of: pantallas.length };
        }],
        // (v-a) servicios de UMBRAL sin categoría de Actividad
        ['svcActivity', () => {
            const rows = chain().rows;
            const items = rows.filter((r) => !r.activity).map((r) => ({ svc: r.svc, note: r.ready ? 'ready' : 'notready' }));
            return { status: 'loose', items, total: items.length, of: rows.length };
        }],
        // (v-b) servicios de UMBRAL que no salen en el Calendario (ni capa propia ni por la capa Actividad)
        ['svcCalendar', () => {
            const rows = chain().rows;
            const items = rows.filter((r) => !r.calendar).map((r) => ({ svc: r.svc, note: r.ready ? 'ready' : 'notready' }));
            return { status: 'loose', items, total: items.length, of: rows.length };
        }],
        // (vi) los 5 archivos congelados de la App: lista fija; se dice si hoy difieren de los de la Web
        ['frozen', () => {
            const items = FROZEN.map((f) => {
                let note = 'unknown';
                try { note = Buffer.compare(fs.readFileSync(path.join(ROOT, 'mobile-app/www', f)), fs.readFileSync(path.join(ROOT, 'public', f))) === 0 ? 'same' : 'differs'; } catch (e) { note = 'unknown'; }
                return { name: f, where: `mobile-app/www/${f}`, note };
            });
            return { status: 'approved', items, total: items.length, of: items.length };
        }],
        // (vii) rutas /api sin guardia aprobadas a propósito (lista blanca)
        ['guards', () => {
            const routes = JSON.parse(read('scripts/route-guards-approved.json')).routes || {};
            const items = Object.keys(routes).map((k) => ({ name: k, where: String(routes[k]).slice(0, 220) }));
            return { status: 'approved', items, total: items.length, of: items.length };
        }],
        // (viii) textos que están en una sola lengua (es o en)
        ['oneLang', () => {
            const { es, en } = dictionaries();
            const flat = (o, p, out) => { Object.keys(o).forEach((k) => { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, `${p}${k}.`, out); else out.add(p + k); }); return out; };
            const E = flat(es, '', new Set()); const N = flat(en, '', new Set());
            const items = [];
            E.forEach((k) => { if (!N.has(k)) items.push({ name: k, note: 'onlyEs' }); });
            N.forEach((k) => { if (!E.has(k)) items.push({ name: k, note: 'onlyEn' }); });
            return { status: 'loose', items, total: items.length, of: E.size };
        }],
        // (ix) tablas de la base sin clasificar en el Reinicio del Sistema (debe dar 0)
        ['reset', () => {
            const tables = getResetTables();
            const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
            const items = names.filter((n) => !has(tables, n)).map((n) => ({ name: n, where: 'systemReset.js' }));
            return { status: 'loose', items, total: items.length, of: names.length };
        }],
    ];
    const RULE_IDS = RULES.map((r) => r[0]);

    function computeLoose() {
        const rules = RULES.map(([id, fn]) => {
            try {
                const out = fn();
                const status = out.total === 0 ? 'ok' : out.status;
                return { id, status, total: out.total, of: out.of, items: out.items.slice(0, ITEMS_MAX), more: Math.max(0, out.items.length - ITEMS_MAX) };
            } catch (e) {
                return { id, status: 'unavailable', total: 0, of: 0, items: [], more: 0 };
            }
        });
        const sum = (st) => rules.filter((r) => r.status === st).reduce((a, r) => a + r.total, 0);
        return { computedAt: isoNow(), rules, summary: { loose: sum('loose'), approved: sum('approved'), info: sum('info'), unavailable: rules.filter((r) => r.status === 'unavailable').length, ok: rules.filter((r) => r.status === 'ok').length } };
    }

    // ---- caché ----------------------------------------------------------------------------------------------------------------------------------
    function cached(kind, compute, force) {
        const now = Date.now();
        const c = cache[kind];
        const fresh = c && now - c.at < CACHE_MS;
        const tooSoon = now - forced[kind] < MIN_FORCE_MS;
        if (c && (force ? tooSoon : fresh)) return { data: c.data, at: c.at, recalculated: false };
        if (force) forced[kind] = now;
        let data;
        try { data = compute(); } catch (e) { if (c) return { data: c.data, at: c.at, recalculated: false, stale: true }; throw e; }
        cache[kind] = { at: now, data };
        return { data, at: now, recalculated: true };
    }
    function chain(force) { return cache.chain && !force && Date.now() - cache.chain.at < CACHE_MS ? cache.chain.data : cached('chain', computeChain, force).data; }

    return {
        chain: (force) => cached('chain', computeChain, !!force),
        loose: (force) => cached('loose', computeLoose, !!force),
        // para las pruebas: empezar sin caché
        setHistoryKeys: (fn) => { historySource = fn; },
        reset: () => { cache.chain = null; cache.loose = null; forced.chain = 0; forced.loose = 0; },
        constants: { CACHE_MS, MIN_FORCE_MS, ITEMS_MAX, RULE_IDS, FROZEN, ADMIN_SCREEN, ACTIVITY_CAT },
    };
};
module.exports.READ_ONLY_TABLES = READ_ONLY_TABLES;
