'use strict';
// Configuración de botones de la COMPAÑÍA, Detalle 4 (Daniel, 2026-12-15, Detalle 4): «aquí me debe dejar seleccionar todos los botones que tengo en todo lo contratado, y de ahí agregar una configuración de botón, y a cada
// botón se le agregan los criterios que se le puedan asignar». Estas son las funciones PURAS (sin base de datos ni servidor): las comparten las rutas (db.js / server.js) y las pruebas.
//
//   · BUTTON_CATALOG es la ÚNICA lista de botones configurables. Agregar uno nuevo = una línea aquí (más sus textos): la pantalla de TI, «Todos mis botones» y el servidor la leen de aquí.
//   · Cada botón puede llevar una «regla» de la compañía con los criterios de abajo. Sin regla todo sigue exactamente como antes (los 5 ajustes de siempre viven en client_button_defaults y no se tocan).
//   · Todo se RESUELVE en el servidor (resolveForUser): un botón «fijo» o «para quién aplica» se respeta también cuando la persona intenta guardar desde su propia API, no solo en lo que se ve.
//
// La regla (JSON en client_button_rules.rule):
//   mode      «Cómo arranca» (el valor por omisión). Al entrar: last | fixed | ask. Descargar/Crear/Acciones: el modo mismo (ver CATALOG.modes). Salir y Tamaño: no lleva, su valor es el de client_button_defaults.
//   fallback  Solo Al entrar: qué usar si la persona NO tiene acceso al valor fijo de la compañía: last (el último que usó) | ask (preguntar al entrar).
//   audience  Para quién aplica: { type: all | positions | sites | people, positions: [ids de puesto], sites: [códigos], costCenters: [ids], people: [ids de cuenta] }.
//   locked    ¿La persona puede cambiarlo? false = lo suyo manda (como hoy); true = FIJO con candado: lo de la compañía manda y no lo puede cambiar.
//   label     Nombre que se muestra en «Todos mis botones» (vacío = el de siempre).
//   order     Orden en «Todos mis botones» dentro de su tipo (1-99; vacío = el de siempre).
//   apps      Dónde se aplica: { web, app } (App 1).
//   notify    Avisar a la persona la próxima vez que entre cuando la compañía cambie su valor.
//
// Pieza 2 (Daniel, 2026-12-15, «debe listar TODOS los botones y TODAS las selecciones de decisión», p. ej. Idioma y Estilo): el catálogo ya trae TODAS las selecciones de decisión de la barra, del engrane y de las tablas. Tres clases:
//   · de siempre: los 9 que ya tenían su valor y sus criterios;
//   · screenSetting: una selección que la persona hace (Idioma, Estilo, Letra de las tablas, Barra de arriba, Ruta de acceso, Vista de categorías). El «mode» de la regla es lo que queda PUESTO para quien todavía no eligió y, con candado, lo que
//     manda. 'own' = la compañía no dice nada (cada persona elige): es el valor de cuando se agrega, así que agregar el botón no cambia nada hasta que se elige un valor. Lo que la persona eligió se guarda en su cuenta (users.button_modes);
//   · soon: existe en el sistema pero todavía no se puede fijar para toda la compañía: sale en la lista con «Próximamente» y no se puede agregar.
//   surfaces: dónde se puede aplicar de verdad (web / app); una regla nunca queda marcada en un lugar donde no se aplica.

const BUTTON_TYPES = ['entrar', 'sesion', 'pantalla', 'descargar', 'crear', 'acciones'];
const START_MODES = ['last', 'fixed', 'ask'];
const FALLBACK_MODES = ['last', 'ask'];
const AUDIENCE_TYPES = ['all', 'positions', 'sites', 'people'];
const MAX_LABEL = 40;
const MAX_ORDER = 99;
const MAX_AUDIENCE_ITEMS = 500;

const OWN = 'own'; // «Que cada persona elija»: la compañía no dice nada
const BOTH = ['web', 'app'];
const ONLY_WEB = ['web'];
const ONLY_APP = ['app'];
// Letra de las tablas: 6 niveles (los mismos pasos de la Web, de 0.65 a 1.15 rem de 0.1 en 0.1); el 3 (85 %) es el de siempre
const TABLE_FONT_LEVELS = ['1', '2', '3', '4', '5', '6'];
const TABLE_FONT_RAW = Object.fromEntries(TABLE_FONT_LEVELS.map((n) => [n, `${55 + 10 * Number(n)}%`]));
const TABLE_FONT_IDEAL = '3';

// nameEs: el nombre en español para el Registro de cambios (el historial se guarda como texto). needsModule: el departamento que el cliente debe tener contratado para que la pantalla del botón exista (null = viene con todo).
// legacy: los 5 ajustes de siempre (su VALOR vive en client_button_defaults). valueKey: dónde está el valor en esos 5.
const BUTTON_CATALOG = [
    { key: 'department', type: 'entrar', nameKey: 'sidebar.department', nameEs: 'Departamento', whereKey: 'main.mbWhereTop', modes: START_MODES, legacy: true, needsModule: null },
    { key: 'area', type: 'entrar', nameKey: 'sidebar.area', nameEs: 'Área', whereKey: 'main.mbWhereTop', modes: START_MODES, legacy: true, needsModule: null },
    { key: 'costCenters', type: 'entrar', nameKey: 'sidebar.costCenters', nameEs: 'Centros de costo', whereKey: 'main.mbWhereTop', modes: START_MODES, legacy: true, needsModule: null },
    { key: 'logout', type: 'sesion', nameKey: 'main.mbSalir', nameEs: 'Salir', whereKey: 'main.mbWhereUser', modes: ['confirm', 'direct'], legacy: true, needsModule: null, modeIsValue: true },
    { key: 'uiScale', type: 'pantalla', nameKey: 'main.uiScale', nameEs: 'Tamaño del sistema', whereKey: 'main.cbWhereSize', modes: null, legacy: true, needsModule: null },
    { key: 'download', type: 'descargar', nameKey: 'main.mbDownload', nameEs: 'Descargar', whereKey: 'main.mbWhereTables', modes: ['ask', 'xlsx', 'csv', 'pdf'], legacy: false, needsModule: null, defaultMode: 'ask' },
    { key: 'createHr', type: 'crear', nameKey: 'main.mbCreateHr', nameEs: '+ Nuevo Registro (Mi Recurso Humano)', whereKey: 'main.mbWhereHr', modes: ['empty', 'mine'], legacy: false, needsModule: 'human-resources', defaultMode: 'empty' },
    { key: 'createSupport', type: 'crear', nameKey: 'main.mbCreateSupport', nameEs: '+ Nueva solicitud (Soporte)', whereKey: 'main.mbWhereSupport', modes: ['screen', 'empty'], legacy: false, needsModule: 'information-technology', defaultMode: 'screen' },
    { key: 'authorize', type: 'acciones', nameKey: 'main.mbAuthorize', nameEs: 'Autorizar', whereKey: 'main.mbWhereAuth', modes: ['never', 'always'], legacy: false, needsModule: null, defaultMode: 'never' },
    // ---- Pieza 2: el resto de las selecciones de decisión (ver el encabezado) ----
    { key: 'language', type: 'pantalla', nameKey: 'main.language', nameEs: 'Idioma', whereKey: 'main.cbrWhereGear', modes: [OWN, 'es', 'en'], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: BOTH,
        modeKeys: { own: 'main.cbrOptOwn', es: 'main.languageSpanish', en: 'main.languageEnglish' }, modeEs: { own: 'Que cada persona elija', es: 'Español', en: 'English' } },
    { key: 'style', type: 'pantalla', nameKey: 'main.style', nameEs: 'Estilo', whereKey: 'main.cbrWhereGear', modes: [OWN, 'light', 'dark', 'institutional', 'futuristic'], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: BOTH,
        modeKeys: { own: 'main.cbrOptOwn', light: 'main.styleLight', dark: 'main.styleDark', institutional: 'main.styleInstitutional', futuristic: 'main.styleFuturistic' }, modeEs: { own: 'Que cada persona elija', light: 'Claro', dark: 'Oscuro', institutional: 'Institucional', futuristic: 'Futurista' } },
    { key: 'tableFont', type: 'pantalla', nameKey: 'main.cbrB_tableFont', nameEs: 'Letra de las tablas', whereKey: 'main.mbWhereTables', modes: [OWN, ...TABLE_FONT_LEVELS], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: ONLY_WEB,
        modeKeys: { own: 'main.cbrOptOwn' }, modeRaw: TABLE_FONT_RAW, modeIdeal: TABLE_FONT_IDEAL, modeEs: { own: 'Que cada persona elija', ...TABLE_FONT_RAW, [TABLE_FONT_IDEAL]: `${TABLE_FONT_RAW[TABLE_FONT_IDEAL]} (Ideal)` } },
    { key: 'topBar', type: 'pantalla', nameKey: 'main.cbrB_topBar', nameEs: 'Barra de arriba: abierta o cerrada', whereKey: 'main.mbWhereTop', modes: [OWN, 'open', 'collapsed'], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: ONLY_WEB,
        modeKeys: { own: 'main.cbrOptOwn', open: 'main.cbrOptOpen', collapsed: 'main.cbrOptClosed' }, modeEs: { own: 'Que cada persona elija', open: 'Abierta', collapsed: 'Cerrada (solo la flechita)' } },
    { key: 'breadcrumb', type: 'pantalla', nameKey: 'main.cbrB_breadcrumb', nameEs: 'Ruta de acceso: abierta o cerrada', whereKey: 'main.cbrWhereRoute', modes: [OWN, 'open', 'collapsed'], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: ONLY_WEB,
        modeKeys: { own: 'main.cbrOptOwn', open: 'main.cbrOptOpen', collapsed: 'main.cbrOptClosed' }, modeEs: { own: 'Que cada persona elija', open: 'Abierta', collapsed: 'Cerrada (solo la flechita)' } },
    { key: 'categoryView', type: 'pantalla', nameKey: 'main.cbrB_categoryView', nameEs: 'Vista de las categorías (App)', whereKey: 'main.cbrWhereAppHome', modes: [OWN, 'grid', 'list'], legacy: false, needsModule: null, defaultMode: OWN, screenSetting: true, surfaces: ONLY_APP,
        modeKeys: { own: 'main.cbrOptOwn', grid: 'main.cbrOptGrid', list: 'main.cbrOptList' }, modeEs: { own: 'Que cada persona elija', grid: 'Cuadrícula', list: 'Lista' } },
    // los que existen pero todavía no se pueden fijar para toda la compañía (salen con «Próximamente»; el porqué: main.cbrSoonWhy_<clave>)
    { key: 'sidebar', type: 'pantalla', nameKey: 'main.cbrB_sidebar', nameEs: 'Menú lateral: abierto o cerrado', whereKey: 'main.mbWhereUser', modes: null, legacy: false, needsModule: null, soon: true, surfaces: ONLY_WEB },
    { key: 'site', type: 'entrar', nameKey: 'sidebar.sites', nameEs: 'Sitios', whereKey: 'main.mbWhereTop', modes: null, legacy: false, needsModule: null, soon: true, surfaces: ONLY_WEB },
    { key: 'helpMode', type: 'pantalla', nameKey: 'main.cbrB_helpMode', nameEs: 'Modo ayuda', whereKey: 'main.mbWhereTop', modes: null, legacy: false, needsModule: null, soon: true, surfaces: BOTH },
    { key: 'push', type: 'pantalla', nameKey: 'main.cbrB_push', nameEs: 'Alertas del celular', whereKey: 'main.cbrWhereGear', modes: null, legacy: false, needsModule: null, soon: true, surfaces: ONLY_WEB },
    { key: 'voice', type: 'pantalla', nameKey: 'main.cbrB_voice', nameEs: 'Voz de los recorridos', whereKey: 'main.cbrWhereTour', modes: null, legacy: false, needsModule: null, soon: true, surfaces: BOTH },
];
const CATALOG_BY_KEY = Object.fromEntries(BUTTON_CATALOG.map((b) => [b.key, b]));
const catalogEntry = (key) => CATALOG_BY_KEY[key] || null;
// los botones que llevan un «modo» que la PERSONA también programa en «Todos mis botones» (users.button_modes): todos menos el Tamaño del sistema
const MODE_KEYS = BUTTON_CATALOG.filter((b) => b.modes).map((b) => b.key);
// las selecciones que la persona hace y la compañía puede dejar puestas o fijar (Idioma, Estilo…): su valor propio se guarda en su cuenta, con estas opciones (todo menos «Que cada persona elija»)
const SCREEN_SETTING_KEYS = BUTTON_CATALOG.filter((b) => b.screenSetting).map((b) => b.key);
const SCREEN_SETTING_PERSON_MODES = Object.fromEntries(BUTTON_CATALOG.filter((b) => b.screenSetting).map((b) => [b.key, b.modes.filter((m) => m !== OWN)]));
const surfacesOf = (entry) => (entry && Array.isArray(entry.surfaces) && entry.surfaces.length ? entry.surfaces : BOTH);
const ENTRY_KEYS = BUTTON_CATALOG.filter((b) => b.type === 'entrar').map((b) => b.key);

function defaultAudience() {
    return { type: 'all', positions: [], sites: [], costCenters: [], people: [] };
}
function defaultRule(key) {
    const entry = catalogEntry(key);
    return {
        mode: entry && entry.defaultMode ? entry.defaultMode : null,
        fallback: 'last',
        audience: defaultAudience(),
        locked: false,
        label: '',
        order: null,
        apps: defaultApps(entry),
        notify: false,
    };
}
// dónde se aplica «por omisión»: solo donde el botón existe (una selección de la Web no se marca en la App)
function defaultApps(entry) {
    const places = surfacesOf(entry);
    return { web: places.includes('web'), app: places.includes('app') };
}

const intList = (raw) => {
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_AUDIENCE_ITEMS);
};
const textList = (raw) => {
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map((v) => String(v == null ? '' : v).trim()).filter(Boolean))].slice(0, MAX_AUDIENCE_ITEMS);
};

// Lo que llega del navegador (o lo guardado) → una regla limpia. { ok: true, rule } o { ok: false, code, message }. Solo revisa la forma; que los puestos, sitios y personas existan lo revisa el servidor contra el cliente.
function normalizeRule(key, raw) {
    const entry = catalogEntry(key);
    if (!entry) return { ok: false, code: 'KEY', message: 'Ese botón no existe.' };
    if (entry.soon) return { ok: false, code: 'SOON', message: 'Ese botón todavía no se puede configurar para toda la compañía.' };
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rule = defaultRule(key);
    if (src.mode !== undefined && src.mode !== null && src.mode !== '') {
        if (!entry.modes || entry.modeIsValue || !entry.modes.includes(src.mode)) return { ok: false, code: 'MODE', message: 'Esa forma de arrancar no existe para este botón.' };
        rule.mode = src.mode;
    } else if (entry.modes && !entry.modeIsValue && !entry.legacy) {
        rule.mode = entry.defaultMode || entry.modes[0];
    } else {
        rule.mode = null;
    }
    if (src.fallback !== undefined && src.fallback !== null && src.fallback !== '') {
        if (!FALLBACK_MODES.includes(src.fallback)) return { ok: false, code: 'FALLBACK', message: 'Esa opción para quien no tiene acceso al valor no existe.' };
        rule.fallback = src.fallback;
    }
    const a = src.audience && typeof src.audience === 'object' ? src.audience : {};
    const type = a.type === undefined || a.type === null || a.type === '' ? 'all' : a.type;
    if (!AUDIENCE_TYPES.includes(type)) return { ok: false, code: 'AUDIENCE', message: 'Esa forma de elegir a quién aplica no existe.' };
    rule.audience = { type, positions: intList(a.positions), sites: textList(a.sites).map((s) => s.toUpperCase()), costCenters: intList(a.costCenters), people: intList(a.people) };
    // solo cuenta la lista del tipo elegido (lo demás se vacía para que no quede basura guardada)
    if (type !== 'positions') rule.audience.positions = [];
    if (type !== 'sites') { rule.audience.sites = []; rule.audience.costCenters = []; }
    if (type !== 'people') rule.audience.people = [];
    if (type === 'positions' && !rule.audience.positions.length) return { ok: false, code: 'AUDIENCE_EMPTY', message: 'Elige al menos un puesto.' };
    if (type === 'sites' && !rule.audience.sites.length && !rule.audience.costCenters.length) return { ok: false, code: 'AUDIENCE_EMPTY', message: 'Elige al menos un sitio o un centro de costo.' };
    if (type === 'people' && !rule.audience.people.length) return { ok: false, code: 'AUDIENCE_EMPTY', message: 'Elige al menos una persona.' };
    rule.locked = src.locked === true;
    // «Que cada persona elija» no dice nada: no hay nada que fijar con candado
    if (entry.screenSetting && rule.mode === OWN) rule.locked = false;
    const label = String(src.label == null ? '' : src.label).replace(/\s+/g, ' ').trim();
    if (label.length > MAX_LABEL) return { ok: false, code: 'LABEL', message: `El nombre no puede pasar de ${MAX_LABEL} letras.` };
    rule.label = label;
    if (src.order !== undefined && src.order !== null && src.order !== '') {
        const order = Number(src.order);
        if (!Number.isInteger(order) || order < 1 || order > MAX_ORDER) return { ok: false, code: 'ORDER', message: `El orden va de 1 a ${MAX_ORDER}.` };
        rule.order = order;
    }
    const apps = src.apps && typeof src.apps === 'object' ? src.apps : {};
    const places = surfacesOf(entry);
    rule.apps = { web: apps.web !== false && places.includes('web'), app: apps.app !== false && places.includes('app') }; // solo se puede marcar donde el botón existe
    if (!rule.apps.web && !rule.apps.app) return { ok: false, code: 'APPS', message: 'Elige al menos un lugar donde se aplica.' };
    rule.notify = src.notify === true;
    return { ok: true, rule };
}
// lo guardado en la base (puede venir de una versión anterior) → regla completa; nunca falla
function parseStoredRule(key, text) {
    let raw = {};
    try { raw = text ? JSON.parse(text) : {}; } catch { raw = {}; }
    const checked = normalizeRule(key, raw);
    return checked.ok ? checked.rule : defaultRule(key);
}

// ¿La regla le toca a esta persona? person: { userId, positionId, sites ('all' | [códigos] | null), centers (Set de ids | null) }.
// Sin asignación a laborar (sites/centers en null) una regla «por sitio o centro» NO le toca: no hay forma de saber dónde trabaja.
function audienceMatches(audience, person) {
    const a = audience || defaultAudience();
    if (!a.type || a.type === 'all') return true;
    if (!person) return false;
    if (a.type === 'positions') return !!person.positionId && a.positions.includes(Number(person.positionId));
    if (a.type === 'people') return a.people.includes(Number(person.userId));
    if (a.type === 'sites') {
        const siteHit = person.sites === 'all' ? a.sites.length > 0 : (Array.isArray(person.sites) && a.sites.some((s) => person.sites.map((x) => String(x).toUpperCase()).includes(s)));
        const centerHit = person.centers && typeof person.centers.has === 'function' && a.costCenters.some((id) => person.centers.has(id));
        return !!(siteHit || centerHit);
    }
    return false;
}
const appliesToKind = (rule, kind) => !rule || !rule.apps || (kind === 'app' ? rule.apps.app !== false : rule.apps.web !== false);

// Lo que de verdad se aplica a UNA persona. Entradas:
//   rules     { key: { rule, version } } las reglas de la compañía (puede venir vacío)
//   company   los 5 valores de la compañía (getClientButtonDefaults): { department, area, costCenters, uiScale, logoutMode }
//   ownDefaults / ownModes   lo que la persona ya eligió (getUserDefaults / getUserButtonModes)
//   ownUi     { set, level } el tamaño propio de la persona
//   person    { userId, positionId, sites, centers, departments } (ver audienceMatches; departments: 'all' | [claves] | null)
//   seen      { key: versión que la persona ya vio }
//   kind      'web' | 'app'; isClientAdmin: el administrador del cliente NUNCA queda con candado (Daniel: «admin sin límite»)
//   effectiveDefaults(company) y effectiveUiScale(company) calculan la parte de siempre (lo propio manda, la compañía donde no eligió nada) con la compañía ya recortada.
// Devuelve { defaults, modes, ownModes, uiScale, company, rules, locks, notices }.
function resolveForUser({ rules, company, ownDefaults, ownModes, ownUi, person, seen, kind, isClientAdmin, effectiveDefaults, effectiveUiScale }) {
    const info = {};
    const company2 = { ...company };
    BUTTON_CATALOG.forEach((entry) => {
        const stored = rules && rules[entry.key];
        const exists = !!stored;
        const rule = exists ? stored.rule : null;
        const applies = !exists || (surfacesOf(entry).includes(kind) && appliesToKind(rule, kind) && audienceMatches(rule.audience, person));
        info[entry.key] = { exists, applies, rule, version: exists ? stored.version : 0 };
        // una regla que no le toca a la persona también quita el valor de la compañía para esa persona (si no, el valor «para todos» se le colaría)
        if (exists && !applies) {
            if (entry.key === 'department') company2.department = null;
            if (entry.key === 'area') company2.area = null;
            if (entry.key === 'costCenters') company2.costCenters = 'all';
            if (entry.key === 'uiScale') company2.uiScale = null;
            if (entry.key === 'logout') company2.logoutMode = null;
        }
    });
    const live = (key) => (info[key].exists && info[key].applies ? info[key] : null);
    const lockOn = (key) => !isClientAdmin && !!live(key) && live(key).rule.locked === true;

    const defaults = { ...effectiveDefaults(company2) };
    const modes = {};
    const locks = [];
    const outRules = {};
    const ownEntryMode = (key) => ownModes[key] || (ownDefaults && ownDefaults[key] && ownDefaults[key] !== 'all' ? 'fixed' : null);

    // «Cómo arranca» de la compañía para cada botón con modo
    const companyModeOf = (key) => {
        const entry = catalogEntry(key);
        const l = live(key);
        if (!l) return null; // sin regla (o que no le toca) todo sigue como siempre: la compañía no mete su valor en lo que la persona programó
        if (key === 'logout') return company2.logoutMode || null;
        const mode = l.rule.mode || null;
        if (entry.screenSetting && mode === OWN) return null; // «Que cada persona elija»: la compañía no dice nada
        if (entry.type === 'entrar' && mode === 'fixed') {
            const has = key === 'department' ? !!company2.department : key === 'area' ? !!company2.area : (Array.isArray(company2.costCenters) && company2.costCenters.length > 0);
            if (!has) return null; // «fijo» sin un valor de la compañía no dice nada
        }
        return mode;
    };

    // ¿Tiene acceso la persona al valor fijo de la compañía? (solo cuenta el que viene de la compañía; lo que ella eligió siempre se respeta)
    const fixedFromCompany = {
        department: !!company2.department && defaults.department === company2.department && !(ownDefaults && ownDefaults.department),
        costCenters: Array.isArray(company2.costCenters) && company2.costCenters.length > 0 && JSON.stringify(defaults.costCenters) === JSON.stringify(company2.costCenters),
    };
    const unreachable = {};
    // solo cuenta donde la compañía puso una regla para ese botón: sin regla todo queda exactamente como antes
    if (live('department') && fixedFromCompany.department && Array.isArray(person && person.departments) && !person.departments.includes(defaults.department)) unreachable.department = true;
    if (live('costCenters') && fixedFromCompany.costCenters && person && person.centers && typeof person.centers.has === 'function') {
        const reachable = defaults.costCenters.filter((id) => person.centers.has(id));
        if (!reachable.length) unreachable.costCenters = true;
        else if (reachable.length < defaults.costCenters.length) defaults.costCenters = reachable; // solo se recorta a lo que sí tiene
    }
    // el área viaja con su departamento: sin acceso al departamento tampoco hay área fija
    if (unreachable.department && company2.area && defaults.area === company2.area && !(ownDefaults && ownDefaults.area)) unreachable.area = true;
    const fallbackOf = (key) => {
        const l = live(key) || live('department');
        const f = l && l.rule.fallback;
        return FALLBACK_MODES.includes(f) ? f : 'last';
    };

    MODE_KEYS.forEach((key) => {
        const entry = catalogEntry(key);
        const own = entry.type === 'entrar' ? ownEntryMode(key) : (ownModes[key] || null);
        let companyMode = companyModeOf(key);
        if (entry.type === 'entrar' && unreachable[key] && companyMode === 'fixed') companyMode = fallbackOf(key);
        const locked = lockOn(key) && companyMode !== null;
        if (locked) { modes[key] = companyMode; locks.push(key); } else if (own) modes[key] = own; else if (companyMode) modes[key] = companyMode;
    });
    // los valores fijos con candado: manda el de la compañía
    ['department', 'area', 'costCenters'].forEach((key) => {
        if (!locks.includes(key) || modes[key] !== 'fixed') return;
        if (key === 'department' && company2.department) defaults.department = company2.department;
        if (key === 'area' && company2.area) { defaults.area = company2.area; if (company2.department) defaults.department = company2.department; }
        if (key === 'costCenters' && Array.isArray(company2.costCenters) && company2.costCenters.length) defaults.costCenters = company2.costCenters;
    });
    // si el departamento quedó distinto al de la persona, su área propia ya no es de ese departamento
    if (defaults.department && ownDefaults && ownDefaults.department && defaults.department !== ownDefaults.department && !(locks.includes('area') && company2.area)) {
        defaults.area = company2.department === defaults.department ? company2.area : null;
    }

    // Tamaño del sistema
    let uiScale = effectiveUiScale(company2);
    if (lockOn('uiScale') && company2.uiScale) { uiScale = company2.uiScale; locks.push('uiScale'); }

    // lo que «Todos mis botones» necesita saber de cada regla que SÍ le toca
    const noticeKeys = [];
    BUTTON_CATALOG.forEach((entry) => {
        const l = live(entry.key);
        if (!l) return;
        outRules[entry.key] = {
            label: l.rule.label || '', order: l.rule.order, locked: locks.includes(entry.key), mode: modes[entry.key] || null, notify: !!l.rule.notify, version: l.version,
        };
        const seenVersion = (seen && seen[entry.key]) || 0;
        if (l.rule.notify && !isClientAdmin && l.version > seenVersion) noticeKeys.push(entry.key);
    });
    return {
        defaults, modes, ownModes, uiScale,
        company: { logoutMode: company2.logoutMode || null, uiScale: company2.uiScale || null },
        rules: outRules, locks, notices: noticeKeys,
    };
}

// ¿Qué criterios cambiaron entre dos reglas? Para el Registro de cambios y para saber si hay que volver a avisar a la gente (versión).
// bumps: cambió algo que cambia lo que la persona recibe (cómo arranca, candado, para quién, qué hacer sin acceso); el nombre, el orden, dónde se aplica y el aviso no vuelven a avisar.
const RULE_FIELDS = [
    { field: 'mode', fieldKey: 'main.colCbModo', bumps: true },
    { field: 'fallback', fieldKey: 'main.colCbSinAcceso', bumps: true },
    { field: 'audience', fieldKey: 'main.colCbPara', bumps: true },
    { field: 'locked', fieldKey: 'main.colCbCandado', bumps: true },
    { field: 'label', fieldKey: 'main.colCbNombre', bumps: false },
    { field: 'order', fieldKey: 'main.colCbOrden', bumps: false },
    { field: 'apps', fieldKey: 'main.colCbDonde', bumps: false },
    { field: 'notify', fieldKey: 'main.colCbAviso', bumps: false },
];
function diffRules(before, after) {
    const changes = [];
    RULE_FIELDS.forEach(({ field, fieldKey, bumps }) => {
        if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) changes.push({ field, fieldKey, bumps });
    });
    return changes;
}

module.exports = {
    BUTTON_TYPES, BUTTON_CATALOG, MODE_KEYS, ENTRY_KEYS, SCREEN_SETTING_KEYS, SCREEN_SETTING_PERSON_MODES, OWN, surfacesOf, START_MODES, FALLBACK_MODES, AUDIENCE_TYPES, MAX_LABEL, MAX_ORDER, MAX_AUDIENCE_ITEMS, RULE_FIELDS,
    catalogEntry, defaultRule, defaultAudience, normalizeRule, parseStoredRule, audienceMatches, appliesToKind, resolveForUser, diffRules,
};
