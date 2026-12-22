// ---------------------------------------------------------------------------
// Reusable Departamento > Área > Apartado > Pantalla > Columna checkbox
// tree, built from data/menu.json. Used by both Business-Roles.html
// (Puesto de Trabajo grants) and Business-Usuarios.html (per-user Permisos
// Adicionales).
//
// Internally, state is always stored EXPANDED at the leaf (pantalla) level —
// simpler and more robust than trying to track partial/broad grants during
// editing. Checking a módulo or apartado checkbox just checks/unchecks all
// of its leaves; indeterminate state shows when only some are checked.
// getGrants() returns one row per checked leaf: { sectionId, itemId,
// submenuId } (submenuId null for leaf items with no submenu).
// ---------------------------------------------------------------------------

(function () {
    function keyOf(sectionId, itemId, submenuId) {
        return `${sectionId}::${itemId || ''}::${submenuId || ''}`;
    }

    // Accepts grants saved in either leaf form or broader form (whole
    // section/item) and resolves whether a given leaf is covered.
    function isGranted(rawSet, sectionId, itemId, submenuId) {
        if (rawSet.has(keyOf(sectionId, itemId, submenuId))) return true;
        if (itemId && rawSet.has(keyOf(sectionId, itemId, null))) return true;
        if (rawSet.has(keyOf(sectionId, null, null))) return true;
        return false;
    }

    function t(key, params) {
        return window.Dashboard ? window.Dashboard.t(key, params) : key;
    }

    // Every department section id maps 1:1 to one of these menu.* keys —
    // can't derive the label from section.items[0] anymore (see loadMenuData
    // below: department sections are just placeholders now, their items
    // come from the shared areaCategories template instead).
    const SECTION_LABEL_KEYS = {
        finance: 'menu.finance',
        accounting: 'menu.accounting',
        'human-resources': 'menu.humanResources',
        marketing: 'menu.marketing',
        commercial: 'menu.commercial',
        purchasing: 'menu.purchasing',
        'supply-chain': 'menu.supplyChain',
        'management-control': 'menu.managementControl',
        'general-management': 'menu.generalManagement',
        'steering-committee': 'menu.steeringCommittee',
        certifications: 'menu.certifications',
        'information-technology': 'menu.informationTechnology', analysis: 'menu.analysis', 'my-customers': 'menu.myCustomers', training: 'menu.training',
        'org-empresa': 'menu.orgEmpresa',
    };

    function sectionLabelKey(section) {
        if (section.id === 'main') return 'menu.mainSection';
        return SECTION_LABEL_KEYS[section.id] || section.id;
    }

    // Árbol de Permisos Maestro's 4 possible statuses (see the statusMode
    // option on create() below). Deliberately a separate vocabulary from
    // the grant/checkbox system above: a status answers "does this feature
    // exist / is it ready to sell", never "does this client/plan/sector
    // have access to it" -- that's still what grantSet/getGrants() answer.
    const DEFAULT_STATUS = 'habilitado';
    const STATUS_OPTIONS = [
        { value: 'habilitado', labelKey: 'admin.masterTreeStatusHabilitado' },
        { value: 'inhabilitado', labelKey: 'admin.masterTreeStatusInhabilitado' },
        { value: 'construccion', labelKey: 'admin.masterTreeStatusConstruccion' },
        { value: 'mejoras', labelKey: 'admin.masterTreeStatusMejoras' },
    ];
    // Progressively shorter labels for the same 4 known values -- same
    // "step down until it fits" idea as the sidebar's abbrKeys ladder (see
    // applySubmenuAbbreviations in Dashboard.js), just applied to a
    // <select>'s own options instead of a plain label. Rewrites every
    // option together (not just the selected one) so the OPEN dropdown
    // always shows the same wording the closed box does -- simpler than a
    // custom control, and fine for only 4 fixed words everyone already
    // knows the meaning of. First entry always matches STATUS_OPTIONS'
    // own labelKey above (the un-abbreviated form).
    // Last rung of the ladder -- a single symbol instead of any text at
    // all, confirmed with the user for whatever's still too tight even
    // for "Habil.". A native <select>'s options can only hold plain text,
    // not a real icon font glyph (unlike the Web/App monitor/phone
    // silhouettes), so this is a Unicode symbol rather than a drawn icon
    // -- visually just as compact, still literally text under the hood.
    const STATUS_LADDER_KEYS = {
        habilitado: ['admin.masterTreeStatusHabilitado', 'admin.masterTreeStatusHabilitadoMed', 'admin.masterTreeStatusHabilitadoShort', 'admin.masterTreeStatusHabilitadoIcon'],
        inhabilitado: ['admin.masterTreeStatusInhabilitado', 'admin.masterTreeStatusInhabilitadoShort', 'admin.masterTreeStatusInhabilitadoIcon'],
        construccion: ['admin.masterTreeStatusConstruccion', 'admin.masterTreeStatusConstruccionMed', 'admin.masterTreeStatusConstruccionShort', 'admin.masterTreeStatusConstruccionIcon'],
        mejoras: ['admin.masterTreeStatusMejoras', 'admin.masterTreeStatusMejorasShort', 'admin.masterTreeStatusMejorasIcon'],
        // Solo el árbol con Estatus anidado lo usa (el nivel cuyo contenido tiene varios Estatus).
        mixto: ['admin.masterTreeStatusMixto', 'admin.masterTreeStatusMixtoShort', 'admin.masterTreeStatusMixtoIcon'],
    };

    // Cached at module scope (not per create() instance) -- menu.json is a
    // static file that never changes within a page's lifetime, and screens
    // like Admin-BusinessSectors.js's own department/área reorder now call
    // getDepartmentCatalog/getAreaCatalog repeatedly (once per department)
    // without ever instantiating a tree, which would otherwise mean one
    // redundant fetch per call.
    let menuDataCache = null;
    async function loadMenuData() {
        if (menuDataCache) return menuDataCache;
        const res = await fetch('data/menu.json');
        if (!res.ok) throw new Error('failed to load menu.json');
        menuDataCache = await res.json();
        return menuDataCache;
    }

    // Departamento id + translated label, with none of the área/categoría
    // resolution create()/init() do below -- a screen that only needs the
    // Departamento list (e.g. Admin-BusinessSectors.js's own
    // Reordenar-Departamentos screen) doesn't need a whole tree instance to
    // get it. 'main' excluded, same as departmentOrder's own convention
    // (Inicio/Tablero/Administración del Negocio isn't a real Departamento).
    async function getDepartmentCatalog() {
        const { sections } = await loadMenuData();
        return sections.filter((s) => s.id !== 'main').map((s) => ({ id: s.id, label: t(sectionLabelKey(s)) }));
    }

    // Fallback área list for the 8 departments with no named areas of their
    // own (see AREAS_BY_DEPARTMENT/GENERIC_AREAS in Dashboard.js — this is a
    // deliberate hand-kept-in-sync duplicate, same as data/menu.json's own
    // "areas" key for the 3 departments that DO have real areas; touching
    // Dashboard.js's own live, synchronous área picker to source this from
    // menu.json instead was judged more risk than it's worth for this task).
    const GENERIC_AREAS = [
        { id: 'area-1', labelKey: 'menu.area.generic', labelParams: { n: 1 } },
        { id: 'area-2', labelKey: 'menu.area.generic', labelParams: { n: 2 } },
        { id: 'area-3', labelKey: 'menu.area.generic', labelParams: { n: 3 } },
    ];

    // Área id + translated label for one department, same lightweight idea
    // as getDepartmentCatalog above (no submenu/categoría resolution) --
    // used by Admin-BusinessSectors.js's own Área-reorder screen, which
    // needs área names without building a tree.
    async function getAreaCatalog(sectionId) {
        const { areas } = await loadMenuData();
        const deptAreas = (areas && areas[sectionId]) || GENERIC_AREAS;
        return deptAreas.map((area) => ({ id: area.id, label: t(area.labelKey, area.labelParams) }));
    }

    // Every department's Inicio/Panel/Tablero -- always depth-1 items
    // alongside its real áreas (see generalItems below), but core
    // navigation rather than a Giro/Plan-facing "Área", so never
    // draggable/reorderable (see isRealArea in renderStatusTree).
    const GENERAL_ITEM_IDS = ['home', 'panel', 'dashboard'];
    // Top-bar buttons (Mensajes/Chatbot/Notificaciones/Marcadores/
    // Configuración/Datos de Usuario/Datos de Usuario del Negocio) -- 'main'
    // section items that used to render as flat top-level "Área" rows
    // alongside Accesos Generales. Nested one level deeper now, under their
    // own "Iconos de Navegación" container inside Accesos Generales, next to
    // Inicio/Panel/Tablero -- same real position Admin-ArbolMaestroSaaS.js's
    // own "Iconos de Navegación" apartado already has (confirmed live,
    // 2026-09-27: "Sí, agrúpalo así"). Only 'btn-configuracion' has a real
    // submenu of its own (Idioma/Estilo/.../Negocio Inteligente, down to
    // Control Interno's own columns) -- see depthOffset in renderStatusTree
    // for how that nested content shifts down with it. Same itemId/leaf keys
    // as before, only where they render moves, so no already-saved grant/
    // status is lost.
    const NAV_ICON_ITEM_IDS = ['btn-mensajes', 'btn-chatbot', 'btn-notificaciones', 'planes-trabajo', 'equipo-trabajo', 'fechas-especiales', 'btn-marcadores', 'btn-configuracion', 'btn-datos-usuario', 'btn-datos-usuario-negocio'];

    // Reorders `list` (in place) to match `orderIds` as closely as
    // possible: anything named in orderIds comes first, in that order;
    // anything in `list` but NOT mentioned in orderIds keeps its original
    // relative position, appended after -- so an item added to menu.json
    // after an order was last saved is never silently dropped. Shared by
    // departmentOrder (below) and areaOrder (see sectionsData's own
    // construction further down) rather than duplicating this per level.
    function applyOrder(list, orderIds) {
        if (!orderIds || !orderIds.length) return list;
        const byId = new Map(list.map((item) => [item.id, item]));
        const ordered = [];
        orderIds.forEach((id) => {
            if (byId.has(id)) {
                ordered.push(byId.get(id));
                byId.delete(id);
            }
        });
        list.forEach((item) => {
            if (byId.has(item.id)) ordered.push(item);
        });
        return ordered;
    }

    // Each área within a department gets its OWN resolved category list —
    // an área-specific submenu override (menu.json's areaOverrides, keyed
    // "<sectionId>/<areaId>") REPLACES that category's generic Cat 1/Cat
    // 2-style placeholder for THIS área only (unlike the old
    // department-wide merge, a given pantalla now belongs to exactly one
    // área, matching the real sidebar/breadcrumb).
    // blankApartados (menu.json): { "depto/área": [apartados] }. En esas áreas un apartado con la lista vacía en areaOverrides queda SIN pantallas (igual que en la barra lateral) en vez de traer las de relleno de la plantilla (Cat 1, Ope 1…): el árbol no ofrece hojas que el área nunca tiene (hoy solo Análisis).
    function categoriesForArea(sectionId, areaId, categories, areaOverrides, blankApartados) {
        const key = `${sectionId}/${areaId}`;
        const overrides = areaOverrides && areaOverrides[key];
        const blank = (blankApartados && blankApartados[key]) || [];
        // un apartado hideWhenEmpty (Cargas Manuales) o en blanco (blankApartados) solo sale en las áreas que le tienen pantallas propias
        const hidden = (cat) => (!!cat.hideWhenEmpty || blank.includes(cat.id)) && !(cat.submenu && cat.submenu.length);
        return categories.map((cat) => {
            if (blank.includes(cat.id)) return { ...cat, submenu: (overrides && overrides[cat.id]) || [] };
            return overrides && overrides[cat.id] && overrides[cat.id].length ? { ...cat, submenu: overrides[cat.id] } : cat;
        }).filter((cat) => !hidden(cat));
    }

    // A submenu entry can itself have a submenu (e.g. "Administración del
    // Negocio" nested inside "Configuración", with its own 9 pantallas) —
    // that third level's leaf keys normally use a compound "parentId/leafId"
    // as the submenuId, still fitting the existing 3-field {sectionId,
    // itemId, submenuId} grant shape without a schema change. A grandchild
    // marked `standalone` (e.g. Departamento/Área/C. Costos/Salir nested
    // under "Configuración de Botones") is really its OWN independent
    // top-level item just displayed deeper — it keeps its own itemId as the
    // key instead of the compound form, so it stays interchangeable with
    // whatever else already checks that same grant (e.g. the double-gate
    // with MODULE_CATALOG in Dashboard.js).
    // A subSm can itself have a submenu too (e.g. "Registros de Combustible"
    // nested inside "Centros de Costo" ... "Configuración de Botones" —
    // A pantalla that has its own "Tabla" of columns (colFuelPlates etc.)
    // does NOT expand into per-column leaves here — a column's 4
    // permission options (Solo Ver/Ver y Operar/Editar/Autorizar) are a
    // fundamentally different kind of choice (at most 1-2 of them make
    // sense checked at once, never "all of them") and would break every
    // ancestor's all-checked/indeterminate math if counted the same way as
    // a normal grantable leaf. The pantalla itself stays exactly one leaf,
    // same as any pantalla without a table — see renderTableColumns(),
    // which renders and tracks that whole sub-tree completely separately,
    // outside of leafKeysUnder/expand/the section-and-up rollup chain.
    function leafKeysUnder(section, item) {
        if (item.submenu && item.submenu.length) {
            return item.submenu.flatMap((sm) => (
                sm.submenu && sm.submenu.length
                    ? sm.submenu.map((subSm) => (
                        subSm.standalone
                            ? keyOf(section.id, subSm.id, null)
                            : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`)
                    ))
                    : [keyOf(section.id, item.id, sm.id)]
            ));
        }
        return [keyOf(section.id, item.id, null)];
    }

    // Same leaf enumeration as leafKeysUnder, scoped to just ONE Apartado
    // (sm) instead of every one under the whole Área -- statusMode's own
    // rollup/"aplicar anidados" need this at the Apartado level too
    // (Catálogos/Operaciones/Admin/... each have their own Pantallas
    // nested under them), not just at Departamento/Área.
    function leafKeysUnderSm(section, item, sm) {
        if (sm.submenu && sm.submenu.length) {
            return sm.submenu.map((subSm) => (
                subSm.standalone
                    ? keyOf(section.id, subSm.id, null)
                    : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`)
            ));
        }
        return [keyOf(section.id, item.id, sm.id)];
    }

    // Module keys that gate an individual 'main'-section top-bar button —
    // same catalog as MODULE_CATALOG in db.js minus the department keys
    // (those gate a whole section instead, handled separately below). Only
    // consulted in readOnly mode, to mark a button "bloqueado" when the
    // client hasn't contracted it, same double-gate Dashboard.js's
    // TOP_BAR_BUTTONS already enforces at render time for real users.
    const MAIN_MODULE_ITEM_IDS = [
        'btn-mensajes', 'btn-chatbot', 'btn-notificaciones', 'btn-marcadores',
        'btn-configuracion', 'btn-datos-usuario', 'btn-datos-usuario-negocio',
        'btn-departamento', 'btn-area', 'btn-cc',
    ];

    // readOnly + enabledModuleKeys turn this into a pure "what does this
    // client have contracted" viewer (see Admin-SaaS.js openAdminAccessModal)
    // — every checkbox becomes a non-interactive habilitado/bloqueado status
    // badge instead, and allowedSectionIds is ignored (the whole tree shows,
    // not just the contracted slice), since the point is to see what's
    // blocked too, not just what's available.
    // showAppTab: only Business-Roles.js (profile grants) and
    // Business-Accesos.js (per-user extra grants) pass this — it's what a
    // CLIENT's grants look like, so it doesn't make sense for Admin-Planes'
    // plan-grants tree (a Plan isn't tied to any one client/sector anymore,
    // see the Nuestras APPs redesign — plans.app_id is dead).
    // departmentOrder: an optional array of department sectionIds in the
    // order they should render (see Admin-ArbolMaestro.js/
    // Admin-BusinessSectors.js's own "Reordenar" screen) -- purely a
    // display-order override applied to the SAME sections menu.json
    // already returns, computed once in init() below and left completely
    // alone by every other caller (undefined here, unchanged behavior).
    // 'main' (Inicio/Tablero/Administración del Negocio -- core navigation,
    // not a Giro/Plan-facing "Departamento") is never reordered by this.
    function create(container, { allowedSectionIds = null, costCenters = [], readOnly = false, enabledModuleKeys = null, showAppTab = false, statusMode = false, order = null, classOverrides = null, grantMode = null, masterGate = null, masterCosts = null, grantOrderMode = false, departmentOrder = null, areaOrder = null, apartadoOrder = null, pantallaOrder = null, columnOrder = null, costCurrency = 'MXN', controlGrants = null, onColorRequested = null, describeColorId = null, classificationEditor = null, grantLimits = null, accessRules = null, personAccessRules = null, platformStyle = 'checkbox', statusNested = false, restoreFocusAfterStatusChange = true, giroColumns = null } = {}) {
        // Shown inside every $ Web/$ App input (see buildCostInput below) --
        // purely a label, never affects the number stored/sent; the caller
        // (Admin-ArbolMaestro.js) is the one that actually knows/persists
        // which currency the values are in (master_cost_settings in db.js).
        const costCurrencySymbol = { MXN: '$', USD: '$', EUR: '€' }[costCurrency] || '$';
        // `order`: el orden de un nivel tal como lo devuelve el servidor (GET .../permission-order), con la forma del Árbol Maestro:
        // { departmentOrder, areaOrders, apartadoOrders, pantallaOrders, columnOrders }. Atajo para no pasar las cinco por separado.
        if (order) {
            departmentOrder = order.departmentOrder || departmentOrder;
            areaOrder = order.areaOrders || areaOrder;
            apartadoOrder = order.apartadoOrders || apartadoOrder;
            pantallaOrder = order.pantallaOrders || pantallaOrder;
            columnOrder = order.columnOrders || columnOrder;
        }
        // statusMode (Árbol de Permisos Maestro) is a completely separate,
        // much simpler mode: no grants, no rollup/indeterminate math, no
        // App-visibility column, no cost-center/module filtering -- GEIPSA
        // needs to see and set a status on literally every node in the
        // system regardless of any one client's contract. Forcing those
        // other options off up front makes the shared tree-building code in
        // init() below (which normally reacts to them) behave exactly as if
        // the caller had simply never passed them.
        if (statusMode) {
            allowedSectionIds = null;
            costCenters = [];
            enabledModuleKeys = null;
            showAppTab = false;
        }
        // grantMode ('giro' is the only real value so far) is Nuestros
        // Sectores de Negocio's "Accesos Globales" screen -- a selection
        // tree gated by Árbol Maestro's own master_permission_status,
        // instead of an Estatus editor (statusMode) or a plain ungated
        // grant tree. Mutually exclusive with statusMode by convention
        // (never both passed) and forces the exact same irrelevant options
        // off; showAppTab specifically must never combine with grantMode
        // 'giro' -- its App-eligibility fetch (GET /api/business/app-screens)
        // 404s for the GEIPSA admin session that opens this screen (no
        // req.user.clientId), so Accesos Globales's own Web/App icons are
        // built entirely on the new masterGate/grantSet plumbing below,
        // never on showAppTab's inert-for-Giro pipeline.
        if (grantMode) {
            allowedSectionIds = null;
            costCenters = [];
            enabledModuleKeys = null;
            showAppTab = false;
        }
        // grantOrderMode ("Reorden Personalizado") only ever combines with
        // grantMode:'giro' -- réplica of Accesos Globales, filtered to
        // whatever's already granted, but with drag-reorder turned back ON
        // (Accesos Globales itself never reorders, see the dragAllowed
        // checks below) and the semáforo itself now read-only (see
        // buildGateIcon) -- this screen only ever reorders, it never
        // changes what's granted.
        const dragAllowed = !grantMode || grantOrderMode;
        let sectionsData = [];
        // Departamento/Área drag-reorder (statusMode/Árbol Maestro only --
        // see statusRow's dragCtx param and renderStatusTree below). Plain
        // module-scope state, same pattern grantSet/statusMap already use;
        // dragging never touches sectionsData's actual CONTENTS, only a
        // list's own order, so nothing else this file computes from it
        // (grants, statuses, labels) needs to change. One shared
        // draggedNode (not a separate variable per level) so a drag started
        // on one level can never be accidentally dropped as if it were
        // another (see the kind check in statusRow).
        let draggedNode = null;
        function reorderInPlace(list, draggedId, targetId) {
            if (draggedId === targetId) return false;
            const draggedIdx = list.findIndex((s) => s.id === draggedId);
            if (draggedIdx === -1) return false;
            const [moved] = list.splice(draggedIdx, 1);
            const targetIdx = list.findIndex((s) => s.id === targetId);
            if (targetIdx === -1) {
                list.splice(draggedIdx, 0, moved);
                return false;
            }
            list.splice(targetIdx, 0, moved);
            return true;
        }
        function reorderDepartments(draggedId, targetId) {
            return reorderInPlace(sectionsData, draggedId, targetId);
        }
        // Áreas only ever reorder among their OWN department's siblings
        // (confirmed with the user: never across departments) -- sectionId
        // scopes the splice to that one department's own items array, which
        // also holds Inicio/Panel/Tablero (GENERAL_ITEM_IDS, never
        // draggable -- see the isRealArea guard in renderStatusTree) ahead
        // of the real áreas; reorderInPlace only ever matches on área ids,
        // so that leading block never moves.
        function reorderAreas(sectionId, draggedId, targetId) {
            const section = sectionsData.find((s) => s.id === sectionId);
            if (!section) return false;
            return reorderInPlace(section.items, draggedId, targetId);
        }
        // Same idea one level deeper -- an Apartado (a "Catálogos"/
        // "Operaciones"/... category, see categoriesForArea) only ever
        // reorders among the OTHER apartados of that SAME área, never
        // across áreas or departments. area.submenu holds nothing but real
        // apartado entries (unlike section.items, there's no
        // GENERAL_ITEM_IDS-style leading block to worry about here).
        function reorderApartados(sectionId, areaId, draggedId, targetId) {
            const section = sectionsData.find((s) => s.id === sectionId);
            const area = section && section.items.find((i) => i.id === areaId);
            if (!area || !area.submenu) return false;
            return reorderInPlace(area.submenu, draggedId, targetId);
        }
        // One level deeper still -- a Pantalla only ever reorders among the
        // OTHER pantallas of that SAME apartado, never across apartados,
        // áreas or departments.
        function reorderPantallas(sectionId, areaId, apartadoId, draggedId, targetId) {
            const section = sectionsData.find((s) => s.id === sectionId);
            const area = section && section.items.find((i) => i.id === areaId);
            const apartado = area && area.submenu && area.submenu.find((sm) => sm.id === apartadoId);
            if (!apartado || !apartado.submenu) return false;
            return reorderInPlace(apartado.submenu, draggedId, targetId);
        }
        // Columna only ever reorders within its own Clasificación (e.g.
        // "Control Interno"'s 13 columns among themselves) -- a standalone
        // column (one with no Clasificación wrapper, e.g. "Autorización
        // para Eliminar") never drags, same as every level above guards a
        // group that genuinely has nothing else in it: in practice a
        // Pantalla only ever has one or two such standalone columns, so
        // there's nothing real to reorder there.
        function reorderColumns(sectionId, areaId, apartadoId, pantallaId, classId, draggedId, targetId) {
            const section = sectionsData.find((s) => s.id === sectionId);
            const area = section && section.items.find((i) => i.id === areaId);
            const apartado = area && area.submenu && area.submenu.find((sm) => sm.id === apartadoId);
            const subSm = apartado && apartado.submenu && apartado.submenu.find((p) => p.id === pantallaId);
            const cls = subSm && subSm.submenu && subSm.submenu.find((entry) => entry.isClassification && entry.id === classId);
            if (!cls || !cls.submenu) return false;
            return reorderInPlace(cls.submenu, draggedId, targetId);
        }
        let grantSet = new Set();
        // statusMode's own state -- a Map from the same keyOf(...) key
        // vocabulary above to a {status, webEnabled, appEnabled} object. A
        // key absent from this map simply means every column is at its
        // default (see getNodeState below), same "only exceptions get
        // stored" convention as master_permission_status itself (see
        // db.js) -- never populated/read outside statusMode.
        let statusMap = new Map();
        // Snapshot of statusMap as of the last load/save -- lets each
        // checkbox tell "changed since last save" (see buildPlatformCheckbox's
        // pending-added/pending-removed classes) apart from "already saved
        // this way". Same shape/convention as statusMap, refreshed via
        // setBaseline() below (called from init() and again by
        // Admin-ArbolMaestro.js right after a successful PUT).
        let baselineMap = new Map();
        // Árbol Maestro's own $ Web / $ App cost per node (statusMode only)
        // -- same keyOf(...) vocabulary and sparse "absent = 0" convention
        // as statusMap above (see master_permission_cost in db.js). Shown
        // on Departamento/Área/Apartado/Pantalla/Columna rows (showCost
        // param on statusRow, see renderStatusTree/renderStatusColumn) --
        // Ícono and Clasificación never get their own price, same as
        // plan_permission_costs/PermissionCostTree.js never price those
        // either.
        let costMap = new Map();
        // key -> [child keys] for EVERY node in sectionsData, rebuilt at the
        // top of every renderStatusTree() call (see buildStatusChildrenMap
        // below) -- lets "aplicar Estatus a anidados" (applyNestedStatus)
        // find every real descendant of a clicked node regardless of
        // expand/collapse state. Deliberately separate from leafKeys
        // (leafKeysUnder/leafKeysUnderSm), which only ever enumerate LEAF
        // nodes for the Web/App rollup/cascade -- Estatus is set
        // independently on every level (Departamento/Área/Apartado/
        // Pantalla/Columna all have their own selector), so cascading it
        // needs every intermediate node's key too, not just leaves.
        let statusChildrenMap = new Map();
        // child key -> parent key (the reverse of statusChildrenMap, rebuilt with it on every render). Only platformStyle 'markers' reads it.
        let statusParentMap = new Map();
        // statusNested only: Estatus efectivo de cada fila y conteo por Estatus de lo que tiene adentro, calculados una vez por render (ver getStatusView).
        let statusViewCache = null;
        // grantMode 'giro' only -- key -> {status,webEnabled,appEnabled}
        // read from master_permission_status (passed in as the masterGate
        // option), same sparse convention as statusMap but READ-ONLY here:
        // Accesos Globales never edits Árbol Maestro's own Estatus, it only
        // gates what THIS Giro can select against it. giroGateBlockMap is
        // derived from it once per render (see buildGiroGateBlockMap) --
        // key -> {webBlocked, webBlockedBy, appBlocked, appBlockedBy},
        // already cascaded down from every ancestor so any row can look up
        // its own fully-resolved blocked state in one map read instead of
        // walking back up to Departamento every time.
        let masterGateMap = new Map();
        let giroGateBlockMap = new Map();
        // grantMode 'giro' con platformStyle 'markers': lo que ya estaba guardado al abrir, para pintar el anillo de «cambio sin guardar» en los círculos.
        // Solo se lee para dibujar; nunca cambia lo que se guarda.
        let grantBaseline = new Set();
        // ── Relación de Accesos (pieza 5b, parte visual; solo grantMode 'giro') ───────────────────────────────────────────────────
        // accessRules = las reglas que manda GET /api/admin/access-relations/rules (ver AccessRules.js). Al marcar un acceso que tiene relaciones, su MÍNIMO INDISPENSABLE se marca solo (y la cadena), queda
        // bloqueado mientras ese acceso esté habilitado (renglón teal con candado) y lo que el acceso TOCA sale como recomendado (renglón violeta, sin marcar). El servidor repite la misma regla al guardar.
        const accessEngine = grantMode && accessRules && window.AccessRules ? window.AccessRules.create(accessRules) : null;
        let accessRequired = new Map(); // llave -> nombres de los accesos habilitados que la necesitan
        let accessTouched = new Map(); // llave del acceso que se toca -> nombres de quien lo recomienda
        // Recalcula lo bloqueado y lo recomendado y, si applyAdds, marca lo que falta del mínimo. Lo que el Árbol Maestro no deja habilitar no entra (sale en blocked). Regresa { added, addedBy, blocked }.
        function recomputeAccessRules(applyAdds) {
            if (!accessEngine || !accessEngine.hasRules) { accessRequired = new Map(); accessTouched = new Map(); return { added: [], addedBy: [], blocked: [] }; }
            // las llaves que el árbol no tiene (por ejemplo «solo ver») no tienen bloqueo del Árbol Maestro: pasan
            const canAdd = (key) => {
                const isApp = key.endsWith(APP_SUFFIX);
                const block = giroGateBlockMap.get(isApp ? key.slice(0, -APP_SUFFIX.length) : key);
                return !block || !(isApp ? block.appBlocked : block.webBlocked);
            };
            const first = accessEngine.resolve(grantSet, { canAdd });
            if (applyAdds) first.added.forEach((k) => grantSet.add(k));
            const settled = applyAdds && first.added.length ? accessEngine.resolve(grantSet, { canAdd }) : first;
            accessRequired = settled.required;
            accessTouched = settled.touched;
            return { added: first.added, addedBy: first.addedBy, blocked: first.blocked };
        }
        const accessNamesText = (names) => { const list = [...new Set(names)]; return `${list.slice(0, 2).join(', ')}${list.length > 2 ? ` +${list.length - 2}` : ''}`; };
        function showGiroInfo(message) {
            if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'info');
        }
        // Los avisos de lo que acaba de entrar solo, de lo que no se pudo agregar y de lo que no se pudo quitar por ser mínimo de un acceso habilitado.
        function announceAccessRules(live, skippedKeys) {
            if (live.addedBy.length) showGiroInfo(t('admin.minAutoLive', { access: accessNamesText(live.addedBy) }));
            if (live.blocked.length) showGiroToast(t('admin.minAutoBlockedLive', { access: accessNamesText(live.blocked) }));
            if (skippedKeys.length) showGiroToast(t('admin.minLockedToast', { access: accessNamesText(skippedKeys.flatMap((k) => accessRequired.get(k) || accessRequired.get(k + APP_SUFFIX) || [])) }));
        }
        // La marca visual de un renglón: bloqueado (todo lo que tiene adentro es mínimo de un acceso habilitado) o recomendado (lo toca un acceso habilitado y todavía no está marcado).
        function decorateAccessRow(row, key) {
            if (!accessEngine || !accessEngine.hasRules || !key) return;
            const leaves = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
            if (accessRequired.size && leaves.length) {
                const needed = leaves.filter((k) => accessRequired.has(k) || accessRequired.has(k + APP_SUFFIX));
                if (needed.length) {
                    const names = needed.flatMap((k) => accessRequired.get(k) || accessRequired.get(k + APP_SUFFIX) || []);
                    row.classList.add(needed.length === leaves.length ? 'perm-tree-row-min' : 'perm-tree-row-min-part');
                    if (needed.length === leaves.length) {
                        const badge = document.createElement('span');
                        badge.className = 'perm-tree-access-badge perm-tree-access-badge-min';
                        badge.title = t('admin.minLockedTitle', { access: accessNamesText(names) });
                        badge.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i>';
                        row.appendChild(badge);
                    }
                }
            }
            const touchedBy = accessTouched.get(key);
            if (touchedBy && !(leaves.length && leaves.every((k) => grantSet.has(k)))) {
                row.classList.add('perm-tree-row-touch');
                const pill = document.createElement('span');
                pill.className = 'perm-tree-access-badge perm-tree-access-badge-touch';
                pill.title = t('admin.minRecommendedTitle', { access: accessNamesText(touchedBy) });
                pill.textContent = t('admin.minRecommended');
                row.appendChild(pill);
            }
        }
        // ── Relación de Accesos para PERSONAS (puestos y usuarios; candado y «Recomendado» en vivo) ────────────────────────────────────────────────────────────────────────────────────────────────────
        // personAccessRules = las reglas que manda GET /api/business/access-rules (ver AccessRules.createPerson; las mismas que aplica el servidor al guardar). Al operar un acceso que tiene relaciones, su mínimo de la MISMA pantalla
        // se marca solo con «Ver y operar» (nunca Autorizar, Eliminar ni Notificar), queda con candado mientras ese acceso se siga operando (no baja de nivel ni se quita) y lo que el acceso toca sale como «Recomendado» (violeta).
        const personEngine = !grantMode && !statusMode && !readOnly && personAccessRules && window.AccessRules && window.AccessRules.createPerson ? window.AccessRules.createPerson(personAccessRules) : null;
        let personLocks = new Map(); // llave de la columna, botón o ícono (sin el nivel) -> { rank (1 Solo ver, 2 Ver y operar, 0 ícono), names }
        let personTouched = new Map(); // llave del acceso recomendado -> nombres de quien lo recomienda
        let personSkipped = []; // hojas que no se pudieron quitar porque son mínimo de un acceso que se sigue operando
        const personAnnouncedBlocked = new Set();
        const PERSON_LEVEL_KEY_RE = /^(.*)\/(solo-ver|ver-y-operar|editar)$/;
        const PERSON_LEVEL_RANK = { 'solo-ver': 1, 'ver-y-operar': 2, editar: 3 };
        // ¿Esta hoja no se puede quitar? Un nivel de una columna o botón bloqueado (el que tenga, mientras el acceso se opere) o un ícono bloqueado.
        function personKeyLocked(key) {
            if (!personEngine || !personLocks.size) return false;
            const lv = PERSON_LEVEL_KEY_RE.exec(key);
            if (lv) return personLocks.has(lv[1]);
            const lock = personLocks.get(key);
            return !!lock && lock.rank === 0;
        }
        // Rango mínimo que debe conservar una columna o botón (0 si no está bloqueado).
        function personLockRank(baseKey) {
            const lock = personEngine ? personLocks.get(baseKey) : null;
            return lock ? lock.rank : 0;
        }
        function personNotify(message, kind) {
            if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, kind);
        }
        // Lo que acaba de entrar solo se marca y se avisa; lo que no se pudo dar (contrato o Estatus) y lo que no se pudo quitar también. Corre al empezar cada dibujo del árbol.
        function recomputePersonRules() {
            if (!personEngine || !personEngine.hasRules) { personLocks = new Map(); personTouched = new Map(); personSkipped = []; return; }
            const out = personEngine.resolve(Array.from(grantSet), { canAdd: (key) => !isLimitLocked(key) });
            out.removed.forEach((k) => grantSet.delete(k)); // el «Solo ver» que sube a «Ver y operar» (igual que al subir de nivel a mano: su App se queda como estaba)
            out.added.forEach((k) => grantSet.add(k));
            personLocks = out.locks;
            personTouched = out.touched;
            if (out.added.length) personNotify(t('admin.minAutoLive', { access: accessNamesText(out.addedBy) }), 'info');
            const freshBlocked = out.blocked.filter((name) => !personAnnouncedBlocked.has(name));
            freshBlocked.forEach((name) => personAnnouncedBlocked.add(name));
            if (freshBlocked.length) personNotify(t('admin.minAutoBlockedPersonLive', { access: accessNamesText(freshBlocked) }), 'warning');
            // Lo que no se pudo quitar porque lo necesitaba el acceso que se acaba de quitar (su propio mínimo) ya no lo necesita nadie: se quita en este mismo clic (y se vuelve a calcular, por la cadena)
            const freed = personSkipped.filter((k) => !personKeyLocked(k));
            if (freed.length) {
                freed.forEach((k) => {
                    const lv = PERSON_LEVEL_KEY_RE.exec(k);
                    (lv ? ['solo-ver', 'ver-y-operar', 'editar', 'autorizar'].map((level) => `${lv[1]}/${level}`) : [k]).forEach((key) => { grantSet.delete(key); grantSet.delete(key + APP_SUFFIX); });
                });
                personSkipped = personSkipped.filter((k) => personKeyLocked(k));
                recomputePersonRules();
                return;
            }
            if (personSkipped.length) {
                const names = personSkipped.flatMap((k) => { const lv = PERSON_LEVEL_KEY_RE.exec(k); const lock = personLocks.get(lv ? lv[1] : k); return lock ? lock.names : []; });
                if (names.length) personNotify(t('admin.minLockedToast', { access: accessNamesText(names) }), 'warning');
                personSkipped = [];
            }
        }
        // La marca de un renglón: con candado (es el mínimo de un acceso que se opera) y/o «Recomendado» (lo toca un acceso que se opera y todavía no está marcado del todo).
        function markPersonRow(rowObj, accessKey) {
            if (!personEngine || !rowObj || !rowObj.row || !accessKey) return;
            const host = rowObj.row.querySelector('label.perm-tree-check') || rowObj.row;
            const lock = personLocks.get(accessKey);
            if (lock) {
                rowObj.row.classList.add('perm-tree-row-min');
                const badge = document.createElement('span');
                badge.className = 'perm-tree-access-badge perm-tree-access-badge-min';
                badge.title = t('admin.minLockedTitle', { access: accessNamesText(lock.names) });
                badge.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i>';
                host.appendChild(badge);
            }
            const touchedBy = personTouched.get(accessKey);
            if (touchedBy && !(rowObj.input && rowObj.input.checked && !rowObj.input.indeterminate)) {
                rowObj.row.classList.add('perm-tree-row-touch');
                const pill = document.createElement('span');
                pill.className = 'perm-tree-access-badge perm-tree-access-badge-touch';
                pill.title = t('admin.minRecommendedTitle', { access: accessNamesText(touchedBy) });
                pill.textContent = t('admin.minRecommended');
                host.appendChild(pill);
            }
        }
        // key -> the human label shown on that row, filled in as
        // statusRow renders each one -- lets a caller (Admin-ArbolMaestro.js's
        // confirm-changes screen) turn a bare {sectionId,itemId,submenuId}
        // back into the same name the admin actually saw, via getStatusLabel
        // below, without re-walking the tree itself.
        let statusLabelMap = new Map();
        // Which depth-0 sections and depth-1 items are expanded — set once
        // in init() (anything already granted starts open so it's not
        // hidden; everything else starts collapsed), then toggled freely by
        // the chevron buttons from there. Collapsing/expanding never
        // touches grantSet, so it can't change what's actually saved.
        let expandedSections = new Set();
        let expandedItems = new Set();
        // La App móvil (MobileTreeNav.js, buscador de todo el árbol) la enciende con setForceExpandAll() para ver todas las
        // pantallas en un solo render(), en vez de abrir cada flecha una por una (cada clic redibuja todo el árbol visible: con
        // miles de nodos se congeló la pestaña minutos). Salta SOLO las comprobaciones de expandido de Departamento / Área /
        // Apartado / Pantalla (no toca expandedSections ni expandedItems, así que al apagarla vuelve exacto el estado que tenía
        // la persona) y NO las de Tabla / Columna / Clasificación / Iconos / Botones: un departamento llega a miles de pantallas
        // y bajar además a todo su detalle volvió a congelar. En la Web nadie la llama: queda en false y nada cambia.
        let forceExpandAll = false;
        // { app: {id,name,sector,icon,colorFrom,colorTo} | null, screens: [...] }
        // — this client's assigned App (see GET /api/business/app-screens),
        // fetched once in init() when showAppTab is on. screens carry the
        // exact Web path (sectionId/itemId/submenuPrefix) TABLE_GRANT_PATHS
        // already resolved server-side, which is also what tells us which
        // Web leaves are even ELIGIBLE for App — see isAppEligibleKey below.
        let appInfo = { app: null, screens: [] };
        // Only true once we know this client actually has an App with at
        // least one screen (see init()) — until then every row renders
        // exactly like before App existed, no locked/disabled App column
        // cluttering a client who never contracted one.
        let appColumnEnabled = false;
        const treeRoot = container;
        // platformStyle 'markers' en el árbol de casillas de siempre (Puesto de Trabajo y AppRoles, o sea ni statusMode ni grantMode): la casilla Web y la
        // casilla App de cada fila se DIBUJAN como círculos (✓ / ⊕ / − / candado; celular lleno / punteado / − / candado), en dos columnas «En Web» / «En App».
        // Es solo dibujo (CSS, clase perm-tree-circles): siguen siendo las mismas casillas con los mismos manejadores, así que qué se marca, qué se bloquea
        // (límites, Relación de Accesos, App necesita Web) y qué se guarda no cambia. Sin la opción, todo se ve como siempre.
        const checkCircleStyle = platformStyle === 'markers' && !statusMode && !grantMode && !readOnly;
        if (checkCircleStyle) treeRoot.classList.add('perm-tree-circles');
        // Estatus ladder (see applyStatusAbbreviations) only cares about
        // the tree's own width, which a plain re-render never re-checks --
        // window resize is the one thing that can change it without also
        // triggering a render on its own.
        // Resizing the window AFTER load (not just loading fresh at a given
        // width -- exactly what Chrome DevTools' device-toolbar does, and
        // what a real user resizing their browser does too) can leave
        // treeRoot scrolled to a non-zero horizontal position on its own
        // (scroll anchoring / the browser trying to keep something in
        // view during the reflow) -- applyStatusAbbreviations alone never
        // corrected that, only a full renderStatusTree() did (see its own
        // scrollLeft reset), and a resize never triggers that. This is
        // almost certainly the real cause behind "the label's own start is
        // cut off, Estatus/Web·App still fully visible" reports -- a
        // fresh page load at a narrow width never showed it locally, only
        // resizing an already-loaded wider page down did.
        if (statusMode) window.addEventListener('resize', () => {
            applyStatusAbbreviations();
            treeRoot.scrollLeft = 0;
        });

        function isModuleEnabled(moduleKey) {
            return !enabledModuleKeys || enabledModuleKeys.includes(moduleKey);
        }

        // Web and App visibility are stored side by side in the SAME
        // grantSet, as the exact same {sectionId,itemId,submenuId} triple
        // used for Web, just with this suffix baked into the submenuId —
        // `keyOf('main','btn-x','foo')` (Web) vs `keyOf('main','btn-x','foo')
        // + APP_SUFFIX` (App visibility for that same node). No schema or
        // getGrants()/expand() change needed: split('::') still yields
        // exactly 3 parts (the suffix has no '::' in it), so an App row
        // round-trips through the server as an ordinary-looking grant.
        const APP_SUFFIX = '#app';

        // Does this Web leaf key sit under a pantalla/general-button this
        // client's App actually has a screen for? Mirrors the old
        // isWebScreenGranted's prefix match, but against appInfo.screens
        // (the sector-based catalog from Nuestras APPs) instead of grantSet
        // — a column/icon key is eligible whenever its own pantalla is.
        // A column/icon key's own field id, once the pantalla's submenuPrefix
        // is stripped off the front — column keys end in "/solo-ver" (see
        // renderColumnRow) and may pass through a classification segment
        // (e.g. "class-control-interno") on the way, which the catalog
        // never names its columns by, so only the segment right before
        // "/solo-ver" is the real field id; an icon key has no such suffix
        // and is already exactly one segment.
        function fieldKeyFromSubmenuId(submenuId, submenuPrefix) {
            const rest = submenuId.slice(submenuPrefix.length + 1);
            if (rest.endsWith('/solo-ver')) {
                const parts = rest.slice(0, -'/solo-ver'.length).split('/');
                return parts[parts.length - 1];
            }
            return rest;
        }

        // Screen-level eligibility (does this client's App even have a
        // screen for this pantalla) plus, for a column/icon key specifically,
        // field-level eligibility against that screen's own curated list in
        // Nuestras APPs (see saas_app_screen_fields in db.js) — an empty
        // list there means "not curated yet", so everything under the
        // pantalla stays eligible rather than locking out every column
        // until GEIPSA visits that screen's checklist.
        function isAppEligibleKey(webKey) {
            if (!appColumnEnabled) return false;
            const [sectionId, itemId, submenuId] = webKey.split('::');
            const screen = appInfo.screens.find((s) => {
                if (s.sectionId !== sectionId || s.itemId !== itemId) return false;
                if (submenuId === s.submenuPrefix) return true;
                return !!s.submenuPrefix && submenuId.startsWith(`${s.submenuPrefix}/`);
            });
            if (!screen) return false;
            if (submenuId === screen.submenuPrefix) return true;
            if (!screen.enabledFields || !screen.enabledFields.length) return true;
            return screen.enabledFields.includes(fieldKeyFromSubmenuId(submenuId, screen.submenuPrefix));
        }

        // Builds the App-column toggle for buildRow, shared by every level
        // (Departamento down to Ícono) — pass the node's own Web leaf key
        // wrapped in a 1-element array for a true leaf, or its full
        // leafKeysUnder rollup for a container; the math is identical
        // either way. Only the subset that's BOTH App-eligible AND
        // currently Web-granted is actionable — toggling a container only
        // ever touches that subset, never forces Web on to make room for it.
        function computeAppToggle(leafKeys) {
            if (!appColumnEnabled) return null;
            const actionable = leafKeys.filter((k) => grantSet.has(k) && isAppEligibleKey(k));
            const appOnCount = actionable.filter((k) => grantSet.has(k + APP_SUFFIX)).length;
            return {
                checked: actionable.length > 0 && appOnCount === actionable.length,
                indeterminate: appOnCount > 0 && appOnCount < actionable.length,
                disabled: readOnly || actionable.length === 0,
                // "Igualar con Web" for this row/group -- see
                // equalizeAllAppToWeb below for why this is a separate
                // operation from onChange right above (which only ever
                // touches leaves already actionable, so a leaf that lost
                // its Web grant or its App eligibility while its App flag
                // stayed on from before would never get cleared by it).
                equalize: !readOnly && leafKeys.some((k) => grantSet.has(k) || grantSet.has(k + APP_SUFFIX))
                    ? () => {
                        leafKeys.forEach((k) => {
                            if (grantSet.has(k) && isAppEligibleKey(k)) grantSet.add(k + APP_SUFFIX);
                            else grantSet.delete(k + APP_SUFFIX);
                        });
                        render();
                    }
                    : null,
                // Additive-only sibling of equalize above -- turns on App
                // wherever Web is granted and eligible but App isn't yet,
                // and never touches anything else. For a tree where someone
                // already hand-picked extra App-only grants on top of Web
                // (equalize would wipe those), this fills the gaps without
                // undoing that manual work. Only shown when there's
                // actually a gap to fill.
                fillMissing: !readOnly && leafKeys.some((k) => grantSet.has(k) && isAppEligibleKey(k) && !grantSet.has(k + APP_SUFFIX))
                    ? () => {
                        leafKeys.forEach((k) => {
                            if (grantSet.has(k) && isAppEligibleKey(k)) grantSet.add(k + APP_SUFFIX);
                        });
                        render();
                    }
                    : null,
                onChange: (checked) => {
                    actionable.forEach((k) => (checked ? grantSet.add(k + APP_SUFFIX) : grantSet.delete(k + APP_SUFFIX)));
                    render();
                },
            };
        }

        // Modal-wide "Igualar todo" button (exposed publicly below). Walks
        // grantSet itself rather than re-deriving every leaf key from
        // sectionsData: every Web grant already in grantSet that's also
        // App-eligible needs its App sibling turned on, and every
        // #app-suffixed key already there whose own Web key either isn't
        // granted or isn't App-eligible needs clearing -- together that's
        // the entire universe equalizeAllAppToWeb could need to touch.
        function equalizeAllAppToWeb() {
            if (!appColumnEnabled || readOnly) return;
            Array.from(grantSet).forEach((k) => {
                if (k.endsWith(APP_SUFFIX)) {
                    const base = k.slice(0, -APP_SUFFIX.length);
                    if (!(grantSet.has(base) && isAppEligibleKey(base))) grantSet.delete(k);
                } else if (isAppEligibleKey(k)) {
                    grantSet.add(k + APP_SUFFIX);
                }
            });
            render();
        }

        // Modal-wide sibling of the "fillMissing" per-row handler above --
        // same additive-only rule, whole tree at once. Never clears an
        // App-suffixed key, unlike equalizeAllAppToWeb.
        function fillAllMissingAppToWeb() {
            if (!appColumnEnabled || readOnly) return;
            Array.from(grantSet).forEach((k) => {
                if (!k.endsWith(APP_SUFFIX) && isAppEligibleKey(k)) grantSet.add(k + APP_SUFFIX);
            });
            render();
        }

        function expand(grants) {
            const rawSet = new Set(grants.map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
            const expanded = new Set();
            sectionsData.forEach((section) => {
                section.items.forEach((item) => {
                    leafKeysUnder(section, item).forEach((leafKey) => {
                        const [sectionId, itemId, submenuId] = leafKey.split('::');
                        if (isGranted(rawSet, sectionId, itemId || null, submenuId || null)) {
                            expanded.add(leafKey);
                        }
                    });
                });
            });
            return expanded;
        }

        // Small paired checkbox appended after the Web label on any row
        // that has one — appToggle is whatever computeAppToggle() returned
        // (null when this client has no App column at all). Kept out of
        // readOnly's status-badge branch on purpose: nobody asked for an
        // App status view in the read-only contract viewer yet.
        function appendAppToggle(row, appToggle) {
            if (!appToggle) return;
            const label = document.createElement('label');
            label.className = 'perm-tree-app-toggle';
            label.title = t('main.appVisionColumn');
            label.setAttribute('data-help-key', checkCircleStyle ? 'masterTreeAppMarker' : 'masterTreeAppVision');
            const input = document.createElement('input');
            input.type = 'checkbox';
            if (checkCircleStyle) input.setAttribute('aria-label', t('main.appVisionColumn'));
            input.checked = appToggle.checked;
            input.indeterminate = appToggle.indeterminate;
            input.disabled = appToggle.disabled;
            input.addEventListener('change', () => appToggle.onChange(input.checked));
            const icon = document.createElement('i');
            icon.className = 'bx bx-mobile-alt';
            icon.setAttribute('aria-hidden', 'true');
            label.append(input, icon);
            row.appendChild(label);
            if (appToggle.equalize) {
                const eqBtn = document.createElement('button');
                eqBtn.type = 'button';
                eqBtn.className = 'perm-tree-app-equalize-btn';
                eqBtn.title = t('main.appEqualizeRow');
                eqBtn.setAttribute('aria-label', t('main.appEqualizeRow'));
                eqBtn.setAttribute('data-help-key', 'masterTreeEqualizeRow');
                eqBtn.innerHTML = '<i class="bx bx-copy" aria-hidden="true"></i>';
                eqBtn.addEventListener('click', appToggle.equalize);
                row.appendChild(eqBtn);
            }
            if (appToggle.fillMissing) {
                const fillBtn = document.createElement('button');
                fillBtn.type = 'button';
                fillBtn.className = 'perm-tree-app-equalize-btn';
                fillBtn.title = t('main.appFillMissingRow');
                fillBtn.setAttribute('aria-label', t('main.appFillMissingRow'));
                fillBtn.setAttribute('data-help-key', 'masterTreeFillMissingRow');
                fillBtn.innerHTML = '<i class="bx bx-list-plus" aria-hidden="true"></i>';
                fillBtn.addEventListener('click', appToggle.fillMissing);
                row.appendChild(fillBtn);
            }
        }

        // toggle is null for leaf rows (no children to expand) — they get an
        // invisible spacer instead, so every row's checkbox/status badge
        // still lines up regardless of depth. `blocked` is only meaningful
        // in readOnly mode (see create()'s readOnly option) — draws a
        // habilitado/bloqueado status badge instead of a checkbox, and
        // returns input:null since there's nothing to check/toggle.
        // `appToggle` (see computeAppToggle) adds the paired App checkbox
        // to the right of the Web one — every level from Departamento down
        // to Ícono can carry one, not just pantallas as before.
        function buildRow(labelText, depth, toggle, blocked, appToggle) {
            const row = document.createElement('div');
            row.className = `perm-tree-row perm-tree-depth-${depth}`;
            if (readOnly && blocked) row.classList.add('perm-tree-row-blocked');

            if (toggle) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'perm-tree-toggle';
                btn.setAttribute('aria-expanded', String(toggle.expanded));
                btn.setAttribute('aria-label', labelText);
                btn.setAttribute('data-help-key', 'permTree_toggle');
                const icon = document.createElement('i');
                icon.className = 'bx bx-chevron-down';
                icon.setAttribute('aria-hidden', 'true');
                btn.appendChild(icon);
                btn.addEventListener('click', () => {
                    toggle.onToggle();
                    render();
                });
                row.appendChild(btn);
            } else {
                const spacer = document.createElement('span');
                spacer.className = 'perm-tree-toggle-spacer';
                row.appendChild(spacer);
            }

            if (readOnly) {
                const status = document.createElement('span');
                status.className = `perm-tree-status ${blocked ? 'perm-tree-status-blocked' : 'perm-tree-status-enabled'}`;
                const statusIcon = document.createElement('i');
                statusIcon.className = blocked ? 'bx bx-lock-alt' : 'bx bx-check';
                statusIcon.setAttribute('aria-hidden', 'true');
                status.appendChild(statusIcon);
                const label = document.createElement('span');
                label.className = 'perm-tree-status-label';
                label.textContent = labelText;
                row.append(status, label);
                return { row, input: null };
            }

            const label = document.createElement('label');
            label.className = 'perm-tree-check';
            const input = document.createElement('input');
            input.type = 'checkbox';
            if (checkCircleStyle) {
                // con círculos la casilla ya no tiene texto al lado: su nombre y su ayuda van en la propia casilla
                input.title = t('admin.masterTreePlatformWeb');
                input.setAttribute('aria-label', `${labelText} — ${t('admin.masterTreePlatformWeb')}`);
                input.setAttribute('data-help-key', 'masterTreeWebMarker');
            }
            const span = document.createElement('span');
            span.textContent = labelText;
            label.append(input, span);
            row.appendChild(label);
            appendAppToggle(row, appToggle);
            // Con la columna «En App» a la vista, una fila sin casilla App (la Tabla, los Íconos) deja su hueco para que el círculo Web no se corra a la derecha
            if (checkCircleStyle && appColumnEnabled && !appToggle) {
                const hole = document.createElement('span');
                hole.className = 'perm-tree-app-toggle-hole';
                hole.setAttribute('aria-hidden', 'true');
                row.appendChild(hole);
            }

            return { row, input };
        }

        // Unchecking a Web key also drops its App-visibility sibling (see
        // APP_SUFFIX above) — "App can't stay enabled without Web" applies
        // uniformly, at every level, through this one shared spot instead
        // of repeating the cascade at each of the checkbox handlers below.
        function setKeys(keys, checked) {
            keys.forEach((k) => {
                if (checked) { if (!isLimitLocked(k)) grantSet.add(k); }
                else if (personKeyLocked(k)) personSkipped.push(k); // el mínimo de un acceso que se sigue operando no se quita
                else { grantSet.delete(k); grantSet.delete(k + APP_SUFFIX); }
            });
        }

        // ── Límites al dar permisos (Mis límites: contrato y Estatus) ─────────────────────────────────────────────
        // grantLimits = { reason(sectionId, itemId, submenuId) -> null | 'status' | 'contract' } lo arma quien crea el árbol (ver
        // Dashboard.buildGrantLimits) con las MISMAS reglas que el servidor aplica al guardar. Lo que no se puede dar sale con candado: la
        // casilla apagada y gris, y "marcar todo" de un departamento, área o pantalla lo salta. Un permiso viejo que ya estaba concedido
        // y hoy quedó fuera de los límites se puede QUITAR, pero no volver a poner. Sin grantLimits todo esto es transparente.
        const limitReasonCache = new Map();
        function limitReasonKey(key) {
            if (!grantLimits) return null;
            if (!limitReasonCache.has(key)) {
                const [sectionId, itemId, submenuId] = key.split('::');
                limitReasonCache.set(key, grantLimits.reason(sectionId, itemId || null, submenuId || null) || null);
            }
            return limitReasonCache.get(key);
        }
        function isLimitLocked(key) {
            return !!limitReasonKey(key);
        }
        // Estado de una casilla contenedora (departamento, área, apartado...) contando solo lo que se puede marcar (más lo viejo ya concedido).
        // Sin grantLimits da exactamente lo de siempre: marcada si todas sus hojas lo están, a medias si algunas.
        function containerState(keys) {
            const effective = grantLimits ? keys.filter((k) => !isLimitLocked(k) || grantSet.has(k)) : keys;
            const granted = effective.filter((k) => grantSet.has(k)).length;
            return {
                checked: effective.length > 0 && granted === effective.length,
                indeterminate: granted > 0 && granted < effective.length,
                locked: !!grantLimits && keys.length > 0 && effective.length === 0,
            };
        }
        function firstLimitReason(keys) {
            for (const k of keys) { const r = limitReasonKey(k); if (r) return r; }
            return null;
        }
        // Pinta la fila como bloqueada: gris, casilla apagada (viva solo si ya estaba concedida, para poder quitarla) y un candado que dice por qué.
        function applyLimitLock(rowObj, reason, granted) {
            if (!reason) return;
            rowObj.row.classList.add('perm-tree-row-limit-locked');
            if (rowObj.input && !granted) rowObj.input.disabled = true;
            const badge = document.createElement('span');
            badge.className = 'perm-tree-limit-lock';
            badge.title = t(reason === 'status' ? 'main.limitLockedStatus' : 'main.limitLockedContract');
            badge.setAttribute('data-help-key', 'permTreeLimitLock');
            badge.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i>';
            const label = rowObj.row.querySelector('label.perm-tree-check');
            if (label) label.appendChild(badge); else rowObj.row.appendChild(badge);
        }

        // "Solo Ver"/"Ver y Operar"/"Editar" are mutually exclusive (a
        // column can be in at most one of these 3 modes at a time) —
        // "Autorizar" is a fully independent 4th toggle, combinable with
        // any of the 3 (or with none). All 4 are still ordinary grant
        // leaves in profile_grants/user_grants — the mutual exclusion is
        // purely a UI behavior here, not a different storage shape.
        const COLUMN_LEVELS = [
            { id: 'solo-ver', labelKey: 'main.permSoloVer' },
            { id: 'ver-y-operar', labelKey: 'main.permVerYOperar' },
            { id: 'editar', labelKey: 'main.permEditar' },
        ];
        const COLUMN_AUTHORIZE = { id: 'autorizar', labelKey: 'main.permAutorizar' };
        // Same independent-5th-toggle treatment as Autorizar -- see
        // canDeleteColumn in db.js for what actually reads this leaf.
        const COLUMN_ELIMINAR = { id: 'eliminar', labelKey: 'main.permEliminar' };
        const COLUMN_LEVEL_ICONS = { 'ver-y-operar': 'bx-play', editar: 'bx-edit', autorizar: 'bx-shield-check', eliminar: 'bx-trash', 'notificar-llenado': 'bx-bell', 'notificar-cambio': 'bx-bell-ring', 'buscar-filtrar': 'bx-filter-alt', 'buscar-reordenar': 'bx-move-horizontal', 'buscar-ordenar': 'bx-sort-a-z', notificar: 'bx-bell' };
        // statusMode only -- the same 4 non-"Solo Ver" levels above (Ver y
        // Operar/Editar/Autorizar/Eliminar), each now also its own
        // independent Estatus/Web·App/$ cost row one level under its own
        // Columna (see renderStatusColumn) -- confirmed with the user: no
        // exceptions anywhere in the tree. Solo Ver stays the implicit
        // baseline, never its own row here either, same as the grant tree.
        const COLUMN_STATUS_LEVELS = [...COLUMN_LEVELS.filter((level) => level.id !== 'solo-ver'), COLUMN_AUTHORIZE, COLUMN_ELIMINAR];
        // Notificar: quien lo tenga marcado recibe un aviso (con quién fue y qué se hizo) cuando alguien LLENA por primera vez (llenado) o CAMBIA (cambio) el dato de esta
        // columna. Dos permisos independientes más, igual que Autorizar y Eliminar (hojas <columna>/notificar-llenado y /notificar-cambio; ver canNotifyColumn en db.js).
        // Solo van en las columnas de datos de una persona: no en Control Interno (las llena el sistema) ni en Botones.
        const COLUMN_NOTIFY_FILL = { id: 'notificar-llenado', labelKey: 'main.permNotificarLlenado' };
        const COLUMN_NOTIFY_CHANGE = { id: 'notificar-cambio', labelKey: 'main.permNotificarCambio' };
        const COLUMN_NOTIFY_LEVELS = [COLUMN_NOTIFY_FILL, COLUMN_NOTIFY_CHANGE];
        // Opciones de Búsqueda: lo que esa columna puede hacer en la tabla (filtrar por su embudo, arrastrarla para reordenar columnas, ordenar las filas al tocar su
        // encabezado). Tres permisos independientes (hojas <columna>/buscar-filtrar | buscar-reordenar | buscar-ordenar), en TODAS las columnas de datos, también las de
        // Control Interno; solo los Botones no son columnas. Ver hasColumnSearchGrant en Dashboard.js, que es quien los revisa en la tabla.
        const COLUMN_SEARCH_LEVELS = [
            { id: 'buscar-filtrar', labelKey: 'main.permBuscarFiltrar' },
            { id: 'buscar-reordenar', labelKey: 'main.permBuscarReordenar' },
            { id: 'buscar-ordenar', labelKey: 'main.permBuscarOrdenar' },
        ];
        // Notificar en un BOTÓN (+ Nuevo, Eliminar...: las columnas de la clasificación Botones, hoja <botón>/notificar): avisa cuando alguien usa ese botón (crea o elimina un registro).
        // Y en los ÍCONOS que guardan algo que otros pueden usar (Búsqueda guardada, Acomodo guardado: hoja <pantalla>/<ícono>/notificar, "Notificar actualizado"). Mismo
        // permiso independiente que los de las columnas; ver canNotifyColumn / canNotifyIcon en db.js y notifyButtonAction / notifyIconUpdate en server.js.
        const BUTTON_NOTIFY = { id: 'notificar', labelKey: 'main.permNotificar' };
        const ICON_NOTIFY = { id: 'notificar', labelKey: 'main.permNotificarActualizado' };
        const ICON_NOTIFY_IDS = new Set(['iconSavedSearch', 'iconSavedLayout', 'iconFieldRules']);
        const ALL_COLUMN_STATUS_LEVELS = [...COLUMN_STATUS_LEVELS, ...COLUMN_NOTIFY_LEVELS, ...COLUMN_SEARCH_LEVELS, BUTTON_NOTIFY];
        function columnIsButton(base) { return /(^|\/)class-botones\//.test(base); }
        function columnTakesNotify(base) { return !/(^|\/)class-(control-interno|botones)\//.test(base); }
        function columnTakesSearch(base) { return !/(^|\/)class-botones\//.test(base); }
        function columnStatusLevelsFor(base) {
            if (columnIsButton(base)) return BUTTON_STATUS_LEVELS;
            return [...COLUMN_STATUS_LEVELS, ...(columnTakesNotify(base) ? COLUMN_NOTIFY_LEVELS : []), ...(columnTakesSearch(base) ? COLUMN_SEARCH_LEVELS : [])];
        }

        // Ver y Operar/Editar/Autorizar as one connected row instead of 3
        // stacked plain checkboxes — the user's own complaint looking at
        // this exact picker in Nuestros Planes: "no se ven bien, como
        // secuencia". A chevron between each pair is purely decorative
        // (they're still independently toggleable, Autorizar especially),
        // just enough to read as one related progression rather than 3
        // disconnected list rows. readOnly mode swaps each checkbox for a
        // small status badge, same information buildRow's own badge branch
        // already shows elsewhere in this file.
        function buildLevelSequenceRow(depth, items, options = {}) {
            const row = document.createElement('div');
            row.className = `perm-tree-row perm-tree-depth-${depth}`;
            const spacer = document.createElement('span');
            spacer.className = 'perm-tree-toggle-spacer';
            row.appendChild(spacer);
            const group = document.createElement('div');
            group.className = 'perm-tree-level-group';
            // options.heading: título de una fila de opciones sueltas; options.noSeparators: sin flechas entre ellas (no son una secuencia de escalones).
            if (options.heading) {
                const heading = document.createElement('span');
                heading.className = 'perm-tree-level-heading';
                heading.textContent = options.heading;
                group.appendChild(heading);
            }
            items.forEach((item, i) => {
                if (i > 0 && !options.noSeparators) {
                    const sep = document.createElement('i');
                    sep.className = 'bx bx-chevron-right perm-tree-level-sep';
                    sep.setAttribute('aria-hidden', 'true');
                    group.appendChild(sep);
                }
                if (readOnly) {
                    const span = document.createElement('span');
                    span.className = `perm-tree-level-item perm-tree-level-item-readonly${item.checked ? ' perm-tree-level-item-on' : ''}`;
                    const icon = document.createElement('i');
                    icon.className = `bx ${item.checked ? 'bx-check-circle' : item.icon}`;
                    icon.setAttribute('aria-hidden', 'true');
                    const text = document.createElement('span');
                    text.textContent = item.label;
                    span.append(icon, text);
                    group.appendChild(span);
                    return;
                }
                const label = document.createElement('label');
                label.className = 'perm-tree-level-item';
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.checked = item.checked;
                input.disabled = item.disabled;
                input.addEventListener('change', () => item.onChange(input.checked));
                const icon = document.createElement('i');
                icon.className = `bx ${item.icon}`;
                icon.setAttribute('aria-hidden', 'true');
                const text = document.createElement('span');
                text.textContent = item.label;
                label.append(input, icon, text);
                group.appendChild(label);
            });
            row.appendChild(group);
            return row;
        }

        // One toggle row for a column + (when expanded) its 4 permission
        // leaves, keyed off an arbitrary `base` submenuId prefix — shared by
        // plain columns (base = sm/subSm/col) and columns nested inside a
        // classification group (base = sm/subSm/class/col, see
        // renderClassificationGroup below). Entirely separate from
        // leafKeysUnder/expand/the section-and-up rollup chain (see
        // leafKeysUnder's comment for why).
        function renderColumnRow(container, section, item, base, col, depth, subBlocked) {
            const colTreeKey = `col::${section.id}::${item.id}::${base}`;
            const colExpanded = expandedItems.has(colTreeKey);
            const soloVerKey = keyOf(section.id, item.id, `${base}/solo-ver`);
            // The column's own row reflects "does this column have ANY of
            // the 3 mutually exclusive levels" -- not just Solo Ver -- so
            // raising it straight to Ver y Operar/Editar from the expanded
            // row below doesn't make this checkbox look like access got
            // REMOVED (it used to read only the Solo Ver key, so choosing
            // Operar visually unchecked it even though Operar implies you
            // can still see it). Expanding it reveals Ver y Operar/Editar
            // plus the independent Autorizar toggle. Clicking it straight
            // ON (from fully off) grants the Solo Ver baseline, same as
            // before; clicking it OFF clears whichever of the 3 was
            // actually active, so the box never lies about there being
            // some access left behind it.
            const colRow = buildRow(t(col.labelKey, col.labelParams), depth, {
                expanded: colExpanded,
                onToggle: () => {
                    if (colExpanded) expandedItems.delete(colTreeKey);
                    else expandedItems.add(colTreeKey);
                },
            }, subBlocked, computeAppToggle([soloVerKey]));
            const colLimitReason = limitReasonKey(soloVerKey);
            // Relación de Accesos: si esta columna o botón es el mínimo de un acceso que se opera, no se quita ni baja de ese nivel
            const colBaseKey = keyOf(section.id, item.id, base);
            const lockRank = personLockRank(colBaseKey);
            if (!readOnly) {
                const levelKeys = COLUMN_LEVELS.map((level) => keyOf(section.id, item.id, `${base}/${level.id}`));
                colRow.input.checked = levelKeys.some((k) => grantSet.has(k));
                colRow.input.addEventListener('change', () => {
                    setKeys(colRow.input.checked ? [soloVerKey] : levelKeys, colRow.input.checked);
                    render();
                });
                applyLimitLock(colRow, colLimitReason, colRow.input.checked);
                if (lockRank && colRow.input.checked) colRow.input.disabled = true;
                markPersonRow(colRow, colBaseKey);
            }
            container.appendChild(colRow.row);
            if (!colExpanded) return;

            const authKey = keyOf(section.id, item.id, `${base}/${COLUMN_AUTHORIZE.id}`);
            const deleteKey = keyOf(section.id, item.id, `${base}/${COLUMN_ELIMINAR.id}`);
            const items = [
                ...COLUMN_LEVELS.filter((level) => level.id !== 'solo-ver').map((level) => {
                    const levelKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                    const levelRank = PERSON_LEVEL_RANK[level.id];
                    return {
                        icon: COLUMN_LEVEL_ICONS[level.id],
                        label: t(level.labelKey),
                        checked: grantSet.has(levelKey),
                        // si es el mínimo de un acceso que se opera, ese nivel (o uno menor) no se quita: bajaría de lo que ese acceso necesita
                        disabled: subBlocked || (!!colLimitReason && !grantSet.has(levelKey)) || (lockRank >= levelRank && grantSet.has(levelKey)),
                        onChange: (checked) => {
                            if (checked) {
                                // Uncheck the other 2 mutually-exclusive levels for this column.
                                COLUMN_LEVELS.forEach((other) => {
                                    if (other.id === level.id) return;
                                    grantSet.delete(keyOf(section.id, item.id, `${base}/${other.id}`));
                                });
                                setKeys([levelKey], true);
                            } else {
                                // Ver y Operar/Editar are escalating tiers ON
                                // TOP of Solo Ver, not a raise-then-nothing
                                // toggle -- turning one off always falls back
                                // to the Solo Ver baseline instead of leaving
                                // the column with zero access. Si la columna es
                                // el mínimo de un acceso que se opera, cae al
                                // nivel que ese acceso necesita (no más abajo).
                                grantSet.delete(levelKey);
                                grantSet.delete(levelKey + APP_SUFFIX);
                                setKeys([keyOf(section.id, item.id, `${base}/${lockRank >= 2 ? 'ver-y-operar' : 'solo-ver'}`)], true);
                            }
                            render();
                        },
                    };
                }),
                {
                    icon: COLUMN_LEVEL_ICONS.autorizar,
                    label: t(COLUMN_AUTHORIZE.labelKey),
                    checked: grantSet.has(authKey),
                    disabled: subBlocked || (!!colLimitReason && !grantSet.has(authKey)),
                    onChange: (checked) => { setKeys([authKey], checked); render(); },
                },
                {
                    icon: COLUMN_LEVEL_ICONS.eliminar,
                    label: t(COLUMN_ELIMINAR.labelKey),
                    checked: grantSet.has(deleteKey),
                    disabled: subBlocked || (!!colLimitReason && !grantSet.has(deleteKey)),
                    onChange: (checked) => { setKeys([deleteKey], checked); render(); },
                },
            ];
            container.appendChild(buildLevelSequenceRow(depth + 1, items));
            // Notificar llenado / cambio: otra fila debajo, porque no son escalones de Operar > Modificar sino avisos aparte.
            if (columnTakesNotify(base)) {
                const notifyItems = COLUMN_NOTIFY_LEVELS.map((level) => {
                    const notifyKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                    return {
                        icon: COLUMN_LEVEL_ICONS[level.id],
                        label: t(level.labelKey),
                        checked: grantSet.has(notifyKey),
                        disabled: subBlocked || (!!colLimitReason && !grantSet.has(notifyKey)),
                        onChange: (checked) => { setKeys([notifyKey], checked); render(); },
                    };
                });
                container.appendChild(buildLevelSequenceRow(depth + 1, notifyItems, { noSeparators: true }));
            }
            // Opciones de Búsqueda: Filtrar / Reordenar columna / Ordenar filas, otra fila debajo (permisos independientes).
            if (columnTakesSearch(base)) {
                const searchItems = COLUMN_SEARCH_LEVELS.map((level) => {
                    const searchKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                    return {
                        icon: COLUMN_LEVEL_ICONS[level.id],
                        label: t(level.labelKey),
                        checked: grantSet.has(searchKey),
                        disabled: subBlocked || (!!colLimitReason && !grantSet.has(searchKey)),
                        onChange: (checked) => { setKeys([searchKey], checked); render(); },
                    };
                });
                container.appendChild(buildLevelSequenceRow(depth + 1, searchItems, { heading: t('main.searchOptionsHeading'), noSeparators: true }));
            }
            // Un botón (+ Nuevo, Eliminar...) lleva su propio Notificar.
            if (columnIsButton(base)) {
                const buttonNotifyKey = keyOf(section.id, item.id, `${base}/${BUTTON_NOTIFY.id}`);
                container.appendChild(buildLevelSequenceRow(depth + 1, [{
                    icon: COLUMN_LEVEL_ICONS.notificar,
                    label: t(BUTTON_NOTIFY.labelKey),
                    checked: grantSet.has(buttonNotifyKey),
                    disabled: subBlocked || (!!colLimitReason && !grantSet.has(buttonNotifyKey)),
                    onChange: (checked) => { setKeys([buttonNotifyKey], checked); render(); },
                }], { noSeparators: true }));
            }
        }

        // A classification (e.g. "Control Interno") groups several columns
        // under one expandable row with its own checkbox — checking it
        // grants "solo-ver" on every column inside at once (the admin can
        // still open each column afterward and raise it individually);
        // unchecking clears all of them. This is the first place a click
        // above Columna cascades into Columna's own sub-levels — every
        // other container's "checked" state (Departamento/Área/Apartado/
        // Pantalla) rolls up from leafKeysUnder, which stops before Columna
        // on purpose (see its comment), so this rollup is computed locally
        // instead of reusing that function.
        // ── Clasificación heredada (Árbol por Nivel) ─────────────────────────────────────────────────────────────
        // El árbol de un nivel (Plan, Cliente, Administrador, Perfil, Usuario) agrupa las columnas de una tabla como las clasifica ese
        // nivel: la del Maestro y, encima, lo que cambió cada nivel de arriba (gana el más cercano). Solo cambia DÓNDE se ve cada
        // columna: su llave de permiso sigue siendo la estructural (la de menu.json), así que no se mueve ni un permiso. Una columna
        // que cambió de grupo lleva una etiqueta que dice de dónde viene ("Hereda · Maestro", "Hereda · Plan"... o "Propio").
        const ORIGIN_UNIVERSAL_CLASSES = [
            { id: 'class-por-definir', labelKey: 'menu.classPorDefinir' },
            { id: 'class-acciones', labelKey: 'menu.classAcciones' },
        ];
        function resolveOriginTargetClass(classId, subSm, override) {
            const real = (subSm.submenu || []).find((e) => e.isClassification && e.id === classId);
            if (real) return real;
            const universal = ORIGIN_UNIVERSAL_CLASSES.find((u) => u.id === classId);
            if (universal) return universal;
            // Una clasificación propia creada en el Maestro: no existe en menu.json, pero su nombre viaja con el cambio.
            return override.classificationLabel ? { id: classId, labelKey: override.classificationLabel } : null;
        }
        // Los grupos que ve este árbol en esa tabla, o null si ninguna columna cambió de grupo (se dibuja la estructura de siempre).
        function effectiveClassGroupsFor(section, item, sm, subSm) {
            if (!classificationOverrides.size) return null;
            const groups = [];
            const byId = new Map();
            let loose = null;
            let moved = false;
            const groupFor = (cls) => {
                let g = byId.get(cls.id);
                if (!g) { g = { cls, columns: [] }; byId.set(cls.id, g); groups.push(g); }
                return g;
            };
            (subSm.submenu || []).forEach((entry) => {
                if (entry.isClassification) {
                    loose = null;
                    const own = groupFor(entry);
                    (entry.submenu || []).forEach((col) => {
                        const base = `${sm.id}/${subSm.id}/${entry.id}/${col.id}`;
                        const override = entry.id === 'class-botones' ? null : classificationOverrides.get(keyOf(section.id, item.id, base));
                        const target = override && override.classificationId && override.classificationId !== entry.id
                            ? resolveOriginTargetClass(override.classificationId, subSm, override) : null;
                        if (target && target.id !== 'class-botones') {
                            moved = true;
                            groupFor(target).columns.push({ col, base, from: override.from || 'master' });
                        } else own.columns.push({ col, base });
                    });
                } else {
                    const base = `${sm.id}/${subSm.id}/${entry.id}`;
                    const override = classificationOverrides.get(keyOf(section.id, item.id, base));
                    const target = override && override.classificationId ? resolveOriginTargetClass(override.classificationId, subSm, override) : null;
                    if (target && target.id !== 'class-botones') {
                        moved = true;
                        loose = null;
                        groupFor(target).columns.push({ col: entry, base, from: override.from || 'master' });
                    } else {
                        if (!loose) { loose = { cls: null, columns: [] }; groups.push(loose); }
                        loose.columns.push({ col: entry, base });
                    }
                }
            });
            return moved ? groups.filter((g) => g.columns.length) : null;
        }
        function buildClassOriginTag(from) {
            const tag = document.createElement('span');
            tag.className = 'perm-tree-class-origin';
            tag.setAttribute('data-help-key', 'classOrigin');
            if (from === 'own') tag.textContent = t('business.classOriginOwn');
            else {
                const level = from === 'master' ? t('business.classOriginMaster') : t(`business.columnColorsLevel_${from}`);
                tag.textContent = t('business.classOriginInherits', { level });
            }
            tag.title = tag.textContent;
            return tag;
        }
        // Dibuja una columna (la fila y lo que despliega) con su llave estructural y, si cambió de grupo, su etiqueta de origen.
        function renderOriginColumnRow(container, renderRow, entryRow) {
            const before = container.children.length;
            renderRow();
            const rowEl = container.children[before];
            if (!entryRow.from || !rowEl) return;
            const labelEl = rowEl.querySelector('label.perm-tree-check, .perm-tree-label-plain, .perm-tree-status-label, .perm-tree-toggle-label');
            const tag = buildClassOriginTag(entryRow.from);
            if (labelEl) labelEl.after(tag); else rowEl.appendChild(tag);
        }

        function renderClassificationGroup(container, section, item, sm, subSm, cls, subBlocked, columns) {
            const classBase = `${sm.id}/${subSm.id}/${cls.id}`;
            // columns: las columnas que muestra este grupo con su llave estructural (cuando un nivel las reclasificó); sin ellas, las suyas.
            const rows = columns || cls.submenu.map((col) => ({ col, base: `${classBase}/${col.id}` }));
            const classLeafKeys = rows.map((r) => keyOf(section.id, item.id, `${r.base}/solo-ver`));
            const classTreeKey = `cls::${section.id}::${item.id}::${classBase}`;
            const classExpanded = expandedItems.has(classTreeKey);
            // Depth 5 — a sibling of the table's own plain columns (also 5,
            // see renderTableColumns), not depth 4 (the "Tabla <X>" heading's
            // own depth). Rendering it at 4 made it read as a peer of the
            // table heading instead of a peer of the columns beside it, so
            // its children (also forced to the shared depth-5 indent) were
            // visually indistinguishable from every other depth-5 column —
            // "no se distingue qué opciones son de Control Interno".
            const classRow = buildRow(t(cls.labelKey, cls.labelParams), 5, {
                expanded: classExpanded,
                onToggle: () => {
                    if (classExpanded) expandedItems.delete(classTreeKey);
                    else expandedItems.add(classTreeKey);
                },
            }, subBlocked, computeAppToggle(classLeafKeys));
            classRow.row.classList.add('perm-tree-row-classification');
            if (!readOnly) {
                const classState = containerState(classLeafKeys);
                classRow.input.checked = classState.checked;
                classRow.input.indeterminate = classState.indeterminate;
                classRow.input.addEventListener('change', () => {
                    setKeys(classLeafKeys, classRow.input.checked);
                    render();
                });
                if (classState.locked) applyLimitLock(classRow, firstLimitReason(classLeafKeys), false);
                markPersonRow(classRow, keyOf(section.id, item.id, classBase));
            }
            container.appendChild(classRow.row);
            if (!classExpanded) return;
            // Own tinted wrapper (same band color as the header row) so the
            // whole group reads as one visual unit distinct from the plain
            // columns around it, not just an indent level.
            const classChildren = document.createElement('div');
            classChildren.className = 'perm-tree-classification-children';
            container.appendChild(classChildren);
            rows.forEach((r) => {
                renderOriginColumnRow(classChildren, () => renderColumnRow(classChildren, section, item, r.base, r.col, 6, subBlocked), r);
            });
        }

        // Cascades a pantalla's own checkbox (see its onChange above) into
        // every column of its Tabla (classification groups expanded to
        // their own columns) plus every one of its Iconos, all in one go.
        // Checking always lands each column on Solo Ver ONLY -- Ver y
        // Operar/Editar/Autorizar stay a deliberate, individually-made
        // choice per column, never implied by "this pantalla is visible".
        // Unchecking clears a column's own level entirely, same as picking
        // no level by hand.
        function cascadeTableColumns(section, item, sm, subSm, checked) {
            (subSm.submenu || []).forEach((entry) => {
                const cols = entry.isClassification ? entry.submenu : [entry];
                cols.forEach((col) => {
                    const colBase = entry.isClassification
                        ? `${sm.id}/${subSm.id}/${entry.id}/${col.id}`
                        : `${sm.id}/${subSm.id}/${entry.id}`;
                    // el mínimo de un acceso que se opera no se mueve (ni se baja a «Solo ver» ni se quita)
                    if (personLockRank(keyOf(section.id, item.id, colBase))) { if (!checked) personSkipped.push(keyOf(section.id, item.id, `${colBase}/solo-ver`)); return; }
                    [...COLUMN_LEVELS, COLUMN_AUTHORIZE].forEach((level) => {
                        if (checked && level.id === 'solo-ver') return;
                        grantSet.delete(keyOf(section.id, item.id, `${colBase}/${level.id}`));
                    });
                    if (checked) setKeys([keyOf(section.id, item.id, `${colBase}/solo-ver`)], true);
                });
            });
        }

        function cascadeIcons(section, item, sm, subSm, checked) {
            (subSm.iconsSubmenu || []).forEach((icon) => {
                const iconNodeKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
                setKeys([iconNodeKey], checked);
                // Quitar el ícono quita también su Notificar (nunca se marca solo al marcar todos).
                if (!checked && ICON_NOTIFY_IDS.has(icon.id)) setKeys([`${iconNodeKey}/${ICON_NOTIFY.id}`], false);
            });
        }

        function cascadeSubSmDetail(section, item, sm, subSm, checked) {
            cascadeTableColumns(section, item, sm, subSm, checked);
            cascadeIcons(section, item, sm, subSm, checked);
        }

        function subSmHasDetail(subSm) {
            return !!((subSm.submenu && subSm.submenu.length) || (subSm.iconsSubmenu && subSm.iconsSubmenu.length));
        }

        // Every non-standalone pantalla under `item` that has its own
        // Tabla/Iconos -- used so checking a Departamento/Área/Apartado
        // checkbox cascades all the way down into every pantalla's detail
        // underneath it, same as checking the pantalla itself already does,
        // instead of stopping at the pantalla's own single leaf key.
        function detailedSubSmUnder(item) {
            const result = [];
            (item.submenu || []).forEach((sm) => {
                (sm.submenu || []).forEach((subSm) => {
                    if (!subSm.standalone && subSmHasDetail(subSm)) result.push({ sm, subSm });
                });
            });
            return result;
        }

        // A column counts as "covered" if it has ANY of the 3 mutually
        // exclusive levels set (not just Solo Ver: someone may have raised
        // it straight to Ver y Operar/Editar by hand, that still means
        // "this column has access"). Split in two (table columns vs.
        // icons) so the "Tabla <X>" heading's own checkbox below can
        // reflect/cascade just its half, while the pantalla-level checkbox
        // (subSmDetailCoverage) keeps combining both -- never touches
        // leafKeysUnder or any of the Departamento/Área/Apartado rollup
        // math, which keeps reading each row's own single grant key
        // exactly as before.
        function tableColumnsCoverage(section, item, sm, subSm) {
            let total = 0;
            let coveredCount = 0;
            (subSm.submenu || []).forEach((entry) => {
                const cols = entry.isClassification ? entry.submenu : [entry];
                cols.forEach((col) => {
                    const colBase = entry.isClassification
                        ? `${sm.id}/${subSm.id}/${entry.id}/${col.id}`
                        : `${sm.id}/${subSm.id}/${entry.id}`;
                    const covered = COLUMN_LEVELS.some((level) => grantSet.has(keyOf(section.id, item.id, `${colBase}/${level.id}`)));
                    if (!covered && isLimitLocked(keyOf(section.id, item.id, `${colBase}/solo-ver`))) return;
                    total += 1;
                    if (covered) coveredCount += 1;
                });
            });
            return { total, coveredCount };
        }

        function iconsCoverage(section, item, sm, subSm) {
            let total = 0;
            let coveredCount = 0;
            (subSm.iconsSubmenu || []).forEach((icon) => {
                const iconKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
                const covered = grantSet.has(iconKey);
                if (!covered && isLimitLocked(iconKey)) return;
                total += 1;
                if (covered) coveredCount += 1;
            });
            return { total, coveredCount };
        }

        function subSmDetailCoverage(section, item, sm, subSm) {
            const table = tableColumnsCoverage(section, item, sm, subSm);
            const icons = iconsCoverage(section, item, sm, subSm);
            return { total: table.total + icons.total, coveredCount: table.coveredCount + icons.coveredCount };
        }

        // Renders the "Tabla <pantalla>" heading + one row per entry in the
        // pantalla's own column list — either a plain column, or (when
        // marked isClassification) a group like "Control Interno" that
        // nests several columns under one shared toggle. The heading has
        // both a chevron (same expandedItems Set/collapsed-by-default
        // convention as every other row here, so a long column list --
        // Control Interno's 13 plus a pantalla's own -- can be folded away
        // as a whole) AND its own checkbox: checking it puts every column
        // underneath on Solo Ver in one go (Iconos untouched, that's a
        // separate bulk toggle below); its checked/indeterminate state
        // reflects that same coverage back, same "Control Interno inside
        // Área" pattern used one level in and one level out from here.
        function renderTableColumns(container, section, item, sm, subSm, subBlocked) {
            const tableTreeKey = `table::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const tableExpanded = expandedItems.has(tableTreeKey);
            const tableRow = buildRow(`${t('main.tablePrefix')} ${t(subSm.labelKey, subSm.labelParams)}`, 4, {
                expanded: tableExpanded,
                onToggle: () => {
                    if (tableExpanded) expandedItems.delete(tableTreeKey);
                    else expandedItems.add(tableTreeKey);
                },
            }, subBlocked, null);
            if (!readOnly) {
                const { total, coveredCount } = tableColumnsCoverage(section, item, sm, subSm);
                tableRow.input.checked = total > 0 && coveredCount === total;
                tableRow.input.indeterminate = coveredCount > 0 && coveredCount < total;
                tableRow.input.addEventListener('change', () => {
                    cascadeTableColumns(section, item, sm, subSm, tableRow.input.checked);
                    render();
                });
                if (grantLimits && total === 0 && (subSm.submenu || []).length) {
                    applyLimitLock(tableRow, firstLimitReason((subSm.submenu || []).flatMap((entry) => (entry.isClassification ? entry.submenu.map((col) => keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${entry.id}/${col.id}/solo-ver`)) : [keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${entry.id}/solo-ver`)]))), false);
                }
            }
            container.appendChild(tableRow.row);
            if (!tableExpanded) return;
            const regrouped = effectiveClassGroupsFor(section, item, sm, subSm);
            if (regrouped) {
                regrouped.forEach((g) => {
                    if (g.cls) { renderClassificationGroup(container, section, item, sm, subSm, g.cls, subBlocked, g.columns); return; }
                    g.columns.forEach((r) => renderOriginColumnRow(container, () => renderColumnRow(container, section, item, r.base, r.col, 5, subBlocked), r));
                });
                return;
            }
            subSm.submenu.forEach((entry) => {
                if (entry.isClassification) {
                    renderClassificationGroup(container, section, item, sm, subSm, entry, subBlocked);
                    return;
                }
                renderColumnRow(container, section, item, `${sm.id}/${subSm.id}/${entry.id}`, entry, 5, subBlocked);
            });
        }

        // Renders the "Iconos Personalización" heading + one plain checkbox
        // per toolbar icon (Fijar/Visibilidad/Historial/Leyenda/Filtro/
        // Limpiar/Zoom) a pantalla's table offers. Unlike a Columna, an icon
        // has no Ver y Operar/Editar/Autorizar distinction — it's simply
        // shown or not (see Dashboard.js: hasIconGrant) — so each one is a
        // single ordinary leaf, same shape as a plain pantalla checkbox. The
        // heading itself has the same select-all checkbox as "Tabla <X>"
        // right above it: checking it grants every icon in one go, and its
        // own checked/indeterminate state reflects that same coverage back.
        function renderIconPermissions(container, section, item, sm, subSm, subBlocked) {
            const iconsTreeKey = `icons::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const iconsExpanded = expandedItems.has(iconsTreeKey);
            const iconsRow = buildRow(t('menu.iconsPersonalization'), 4, {
                expanded: iconsExpanded,
                onToggle: () => {
                    if (iconsExpanded) expandedItems.delete(iconsTreeKey);
                    else expandedItems.add(iconsTreeKey);
                },
            }, subBlocked, null);
            if (!readOnly) {
                const { total, coveredCount } = iconsCoverage(section, item, sm, subSm);
                iconsRow.input.checked = total > 0 && coveredCount === total;
                iconsRow.input.indeterminate = coveredCount > 0 && coveredCount < total;
                iconsRow.input.addEventListener('change', () => {
                    cascadeIcons(section, item, sm, subSm, iconsRow.input.checked);
                    render();
                });
                if (grantLimits && total === 0 && (subSm.iconsSubmenu || []).length) {
                    applyLimitLock(iconsRow, firstLimitReason(subSm.iconsSubmenu.map((icon) => keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`))), false);
                }
            }
            container.appendChild(iconsRow.row);
            if (!iconsExpanded) return;
            subSm.iconsSubmenu.forEach((icon) => {
                const iconKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
                const iconRow = buildRow(t(icon.labelKey), 5, null, subBlocked, computeAppToggle([iconKey]));
                if (!readOnly) {
                    iconRow.input.checked = grantSet.has(iconKey);
                    iconRow.input.addEventListener('change', () => {
                        setKeys([iconKey], iconRow.input.checked);
                        if (!iconRow.input.checked && ICON_NOTIFY_IDS.has(icon.id)) setKeys([`${iconKey}/${ICON_NOTIFY.id}`], false);
                        render();
                    });
                    applyLimitLock(iconRow, limitReasonKey(iconKey), iconRow.input.checked);
                    if (personKeyLocked(iconKey) && iconRow.input.checked) iconRow.input.disabled = true; // mínimo de un acceso que se opera
                    markPersonRow(iconRow, iconKey);
                }
                container.appendChild(iconRow.row);
                // Los íconos que guardan algo que otros pueden usar llevan su Notificar actualizado debajo.
                if (ICON_NOTIFY_IDS.has(icon.id)) {
                    const iconNotifyKey = `${iconKey}/${ICON_NOTIFY.id}`;
                    container.appendChild(buildLevelSequenceRow(6, [{
                        icon: COLUMN_LEVEL_ICONS.notificar,
                        label: t(ICON_NOTIFY.labelKey),
                        checked: grantSet.has(iconNotifyKey),
                        disabled: subBlocked || (!!limitReasonKey(iconNotifyKey) && !grantSet.has(iconNotifyKey)),
                        onChange: (checked) => { setKeys([iconNotifyKey], checked); render(); },
                    }], { noSeparators: true }));
                }
            });
        }

        // Sits once above the tree, right-aligned over where every row's own
        // App toggle lands (buildRow always appends it last, after however
        // much Web label text a given row has) — the only column that
        // actually lines up vertically regardless of depth, since Web's own
        // checkbox is inline with each row's variable-width label, not a
        // fixed column of its own.
        function buildAppColumnHeader() {
            const header = document.createElement('div');
            header.className = 'perm-tree-app-header';
            if (checkCircleStyle) {
                // Dos columnas con el mismo ancho que los círculos de cada fila (ver .perm-tree-circles en Admin.css); sin App contratada, solo «En Web»
                header.classList.add('perm-tree-circ-header');
                [['web', 'admin.masterTreeColWeb', 'masterTreeWebMarker'], ['app', 'admin.masterTreeColApp', 'masterTreeAppMarker']].forEach(([platform, labelKey, helpKey]) => {
                    if (platform === 'app' && !appColumnEnabled) return;
                    const col = document.createElement('span');
                    col.className = `perm-tree-app-header-label perm-tree-circ-head-col perm-tree-circ-head-${platform}`;
                    col.textContent = t(labelKey);
                    col.title = t(labelKey);
                    col.setAttribute('data-help-key', helpKey);
                    header.appendChild(col);
                });
                return header;
            }
            header.innerHTML = `<span class="perm-tree-app-header-label"><i class="bx bx-mobile-alt" aria-hidden="true"></i>${t('main.appVisionColumn')}</span>`;
            return header;
        }

        // Vista Previa/Navegar -- Pantalla rows only (see the previewInfo
        // param on statusRow below). Confirmed with the user: a pantalla
        // that's already built for real (its own menu.json href is
        // something other than '#') gets an actual preview; anything still
        // unbuilt keeps the plain "under construction" toast every row
        // already had. Walks the exact same submenu structure
        // renderStatusTableColumns already walks for the checkbox tree --
        // no separate preview data to maintain per screen, it's just the
        // catalog's own column definitions. includeSystem=false drops the
        // "Control Interno" classification -- those 13 columns are always
        // auto-filled, never something a person actually fills in on
        // either platform, so the App tab (which previews the CAPTURE
        // form, not a read-only table) excludes them; the Web tab keeps
        // them since the real Web table always shows them too.
        // Shared by Columna/Ícono previewInfo below -- the full 4-level
        // path down to (and including) the Pantalla that owns them.
        function previewScreenBreadcrumb(section, item, sm, subSm) {
            return `${t(sectionLabelKey(section))} › ${t(item.labelKey, item.labelParams)} › ${t(sm.labelKey, sm.labelParams)} › ${t(subSm.labelKey, subSm.labelParams)}`;
        }

        function previewNodeIsBuilt(subSm) {
            return !!(subSm && subSm.href && subSm.href !== '#');
        }

        function buildPreviewColumnGroups(subSm, includeSystem) {
            const groups = [];
            let plainGroup = null;
            (subSm.submenu || []).forEach((entry) => {
                if (entry.isClassification) {
                    if (!includeSystem && entry.id === 'class-control-interno') return;
                    groups.push({
                        bandLabel: t(entry.labelKey, entry.labelParams),
                        columns: (entry.submenu || []).map((col) => ({ id: col.id, label: t(col.labelKey, col.labelParams) })),
                    });
                    return;
                }
                if (!plainGroup) {
                    plainGroup = { bandLabel: null, columns: [] };
                    groups.push(plainGroup);
                }
                plainGroup.columns.push({ id: entry.id, label: t(entry.labelKey, entry.labelParams) });
            });
            return groups;
        }

        // Every "...Evidencia" column (colCargaTripAntesEvidencia, etc.) is
        // a photo upload everywhere in this codebase -- checking the ID
        // suffix (language-independent) rather than the translated label
        // text is what every real screen's own upload wiring already does
        // the same way.
        function isPreviewEvidenceField(id) {
            return /evidencia$/i.test(id || '');
        }

        // Confirmed with the user: Vista Previa isn't just something to
        // LOOK at -- typing into a text field or tapping the camera button
        // has to actually respond, so it feels like really trying the
        // screen. Nothing here ever leaves the browser tab though: no
        // fetch, no fetch stand-in, no write to costMap/statusMap/anything
        // persisted -- a photo "upload" just flips the button's own local
        // state, a typed value lives only in that <input> until the modal
        // closes and this whole subtree is thrown away.
        // compact=true: a small icon-only square (fits a Web table cell).
        // compact=false: icon + visible text label (App's own field rows
        // have the room, and every real App upload button already shows
        // its label the same way).
        function buildPreviewPhotoButton(compact) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = compact ? 'perm-preview-photo-btn' : 'perm-preview-phone-photo-btn';
            const setState = (taken) => {
                btn.classList.toggle('taken', taken);
                const label = t(taken ? 'admin.masterTreePreviewPhotoTaken' : 'admin.masterTreePreviewTakePhoto');
                const icon = `<i class="bx ${taken ? 'bx-check' : 'bx-camera'}" aria-hidden="true"></i>`;
                btn.innerHTML = compact ? icon : `${icon}<span>${label}</span>`;
                btn.title = label;
                btn.setAttribute('aria-label', label);
            };
            setState(false);
            btn.addEventListener('click', () => setState(!btn.classList.contains('taken')));
            return btn;
        }

        // Reads whatever's currently in a demo table cell -- the typed
        // <input> value, or the photo button's own taken/not label for an
        // Evidencia cell -- so the column filter below always reflects
        // what's actually showing right now, including anything the admin
        // just typed while trying the preview.
        function readPreviewCellValue(cell) {
            if (!cell) return '';
            const input = cell.querySelector('input');
            if (input) return input.value.trim() || '···';
            const photoBtn = cell.querySelector('.perm-preview-photo-btn');
            if (photoBtn) return t(photoBtn.classList.contains('taken') ? 'admin.masterTreePreviewPhotoTaken' : 'admin.masterTreePreviewTakePhoto');
            return '';
        }

        // A row hides once ANY of its columns' own active filter excludes
        // its current value -- same "every active filter narrows further"
        // rule the real per-column header filter uses (see Dashboard.js's
        // applyColumnValueFilters), not just whichever column was touched
        // last.
        function reapplyPreviewColumnFilters(tableEl) {
            const filters = tableEl.previewColFilters;
            Array.from(tableEl.querySelectorAll('tbody tr')).forEach((tr) => {
                let visible = true;
                if (filters) {
                    filters.forEach((allowed, colIndex) => {
                        if (!allowed.has(readPreviewCellValue(tr.children[colIndex]))) visible = false;
                    });
                }
                tr.classList.toggle('perm-preview-row-col-filtered', !visible);
            });
        }

        // The small funnel icon that lives right on every column header --
        // confirmed with the user this specific control (distinct from the
        // toolbar's own global Filtro icon above the table) was missing.
        // Same Excel-style "checklist of this column's own current values"
        // idea as the real .data-table-col-filter-trigger, simplified (no
        // search box or date-range mode -- a demo table only ever has 2
        // rows, a full text search over 1-2 distinct values isn't worth
        // the extra chrome).
        function openPreviewColumnFilterMenu(colTh, tableEl, colIndex, trigger) {
            document.querySelectorAll('.perm-preview-col-filter-menu').forEach((m) => m.remove());
            if (!tableEl.previewColFilters) tableEl.previewColFilters = new Map();
            const distinct = Array.from(new Set(Array.from(tableEl.querySelectorAll('tbody tr')).map((tr) => readPreviewCellValue(tr.children[colIndex]))));
            const current = tableEl.previewColFilters.get(colIndex) || new Set(distinct);

            const menu = document.createElement('div');
            menu.className = 'perm-preview-col-filter-menu';
            const allRow = document.createElement('label');
            allRow.className = 'perm-preview-col-filter-option perm-preview-col-filter-all';
            const allCb = document.createElement('input');
            allCb.type = 'checkbox';
            allCb.checked = current.size === distinct.length;
            const allSpan = document.createElement('span');
            allSpan.textContent = t('admin.masterTreePreviewFilterAll');
            allRow.append(allCb, allSpan);
            menu.appendChild(allRow);

            const list = document.createElement('div');
            list.className = 'perm-preview-col-filter-list';
            const checkboxes = [];
            distinct.forEach((val) => {
                const row = document.createElement('label');
                row.className = 'perm-preview-col-filter-option';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = current.has(val);
                cb.addEventListener('change', () => {
                    const next = new Set(tableEl.previewColFilters.get(colIndex) || new Set(distinct));
                    if (cb.checked) next.add(val); else next.delete(val);
                    if (next.size === distinct.length) tableEl.previewColFilters.delete(colIndex);
                    else tableEl.previewColFilters.set(colIndex, next);
                    allCb.checked = !tableEl.previewColFilters.has(colIndex) || next.size === distinct.length;
                    reapplyPreviewColumnFilters(tableEl);
                    colTh.classList.toggle('perm-preview-col-filter-active', tableEl.previewColFilters.has(colIndex));
                });
                const span = document.createElement('span');
                span.textContent = val;
                row.append(cb, span);
                list.appendChild(row);
                checkboxes.push(cb);
            });
            menu.appendChild(list);

            allCb.addEventListener('change', () => {
                checkboxes.forEach((cb) => { cb.checked = allCb.checked; });
                if (allCb.checked) tableEl.previewColFilters.delete(colIndex);
                else tableEl.previewColFilters.set(colIndex, new Set());
                reapplyPreviewColumnFilters(tableEl);
                colTh.classList.toggle('perm-preview-col-filter-active', tableEl.previewColFilters.has(colIndex));
            });

            document.body.appendChild(menu);
            const rect = trigger.getBoundingClientRect();
            menu.style.top = `${rect.bottom + 4}px`;
            menu.style.left = `${Math.min(rect.left, window.innerWidth - 224)}px`;
            const closeOnOutsideClick = (event) => {
                if (menu.contains(event.target) || event.target === trigger) return;
                menu.remove();
                document.removeEventListener('click', closeOnOutsideClick);
            };
            setTimeout(() => document.addEventListener('click', closeOnOutsideClick), 0);
        }

        function attachPreviewColumnFilterTrigger(colTh, tableEl, colIndex) {
            const trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'perm-preview-col-filter-trigger';
            trigger.innerHTML = '<i class="bx bx-filter-alt" aria-hidden="true"></i>';
            trigger.setAttribute('aria-label', t('admin.masterTreePreviewFilterColumn'));
            trigger.setAttribute('data-help-key', 'filterColumn');
            trigger.addEventListener('click', (event) => {
                event.stopPropagation();
                openPreviewColumnFilterMenu(colTh, tableEl, colIndex, trigger);
            });
            // Into the label's own inner flex row, not the <th> directly
            // -- see buildPreviewWebTable's own comment on why.
            (colTh.querySelector('.perm-preview-col-head-inner') || colTh).appendChild(trigger);
        }

        // previewInfo.focusColumnId (only set for kind:'columna') highlights
        // that one column while still showing every other real column
        // around it for context -- confirmed with the user a column never
        // exists in isolation on the real screen either.
        function buildPreviewWebTable(previewInfo) {
            const subSm = previewInfo.node;
            const focusColumnId = previewInfo.focusColumnId;
            const groups = buildPreviewColumnGroups(subSm, true);
            const scroll = document.createElement('div');
            scroll.className = 'perm-preview-table-scroll';
            const table = document.createElement('table');
            table.className = 'perm-preview-table';
            table.dataset.previewTable = 'true';
            const thead = document.createElement('thead');
            const bandRow = document.createElement('tr');
            const colRow = document.createElement('tr');
            const flatCols = [];
            groups.forEach((group) => {
                const bandTh = document.createElement('th');
                bandTh.colSpan = group.columns.length;
                bandTh.className = group.bandLabel ? 'perm-preview-band' : 'perm-preview-band perm-preview-band-plain';
                bandTh.textContent = group.bandLabel || '';
                bandRow.appendChild(bandTh);
                group.columns.forEach((col) => {
                    const colTh = document.createElement('th');
                    colTh.className = 'perm-preview-col-head';
                    if (col.id === focusColumnId) colTh.classList.add('perm-preview-col-focus');
                    // The label + filter-trigger flex row lives in its OWN
                    // inner <div> -- setting display:flex directly on the
                    // <th> itself knocks it out of the table's own layout
                    // (every header stacks vertically instead of sitting
                    // side by side), confirmed live.
                    const colHeadInner = document.createElement('div');
                    colHeadInner.className = 'perm-preview-col-head-inner';
                    const colLabel = document.createElement('span');
                    colLabel.textContent = col.label;
                    colHeadInner.appendChild(colLabel);
                    colTh.appendChild(colHeadInner);
                    colRow.appendChild(colTh);
                    flatCols.push(col);
                });
            });
            thead.append(bandRow, colRow);
            table.appendChild(thead);
            const tbody = document.createElement('tbody');
            for (let r = 0; r < 2; r++) {
                const tr = document.createElement('tr');
                tr.className = 'perm-preview-example-row';
                flatCols.forEach((col) => {
                    const td = document.createElement('td');
                    if (col.id === focusColumnId) td.classList.add('perm-preview-col-focus');
                    if (isPreviewEvidenceField(col.id)) {
                        td.appendChild(buildPreviewPhotoButton(true));
                    } else {
                        const input = document.createElement('input');
                        input.type = 'text';
                        input.className = 'perm-preview-input';
                        input.placeholder = '···';
                        td.appendChild(input);
                    }
                    tr.appendChild(td);
                });
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            Array.from(colRow.children).forEach((colTh, index) => attachPreviewColumnFilterTrigger(colTh, table, index));
            scroll.appendChild(table);
            return scroll;
        }

        function buildPreviewAppMock(subSm, previewInfo) {
            const groups = buildPreviewColumnGroups(subSm, false);
            const phone = document.createElement('div');
            phone.className = 'perm-preview-phone';
            const header = document.createElement('div');
            header.className = 'perm-preview-phone-header';
            header.innerHTML = `<i class="bx ${previewInfo.icon || 'bx-window'}" aria-hidden="true"></i><span>${previewInfo.label}</span>`;
            const body = document.createElement('div');
            body.className = 'perm-preview-phone-body';
            groups.forEach((group) => {
                group.columns.forEach((col) => {
                    const isEvidence = isPreviewEvidenceField(col.id);
                    const field = document.createElement('div');
                    field.className = 'perm-preview-phone-field';
                    if (col.id === previewInfo.focusColumnId) field.classList.add('perm-preview-phone-field-focus');
                    const icon = document.createElement('span');
                    icon.className = 'perm-preview-phone-field-icon';
                    icon.innerHTML = `<i class="bx ${isEvidence ? 'bx-camera' : 'bx-pencil'}" aria-hidden="true"></i>`;
                    const textWrap = document.createElement('span');
                    textWrap.className = 'perm-preview-phone-field-text';
                    const labelEl = document.createElement('span');
                    labelEl.className = 'perm-preview-phone-field-label';
                    labelEl.textContent = col.label;
                    textWrap.appendChild(labelEl);
                    if (isEvidence) {
                        textWrap.appendChild(buildPreviewPhotoButton(false));
                    } else {
                        const input = document.createElement('input');
                        input.type = 'text';
                        input.className = 'perm-preview-phone-input';
                        input.placeholder = '···';
                        textWrap.appendChild(input);
                    }
                    field.append(icon, textWrap);
                    body.appendChild(field);
                });
            });
            phone.append(header, body);
            return phone;
        }

        // --- Vista Previa: Ícono, a REAL simulation of what each toolbar
        // icon actually does (zoom/pin/visibility/history/legend/filter),
        // not just a picture of it -- confirmed with the user this has to
        // work, not just look right. Everything below only ever touches
        // its own local demo table/inputs, never anything persisted. -----
        const ICON_DEMO_GLYPHS = {
            iconZoomOut: 'bx-zoom-out',
            iconZoomIn: 'bx-zoom-in',
            iconPin: 'bx-pin',
            iconVisibility: 'bx-show',
            iconHistory: 'bx-history',
            iconLegend: 'bx-info-circle',
            iconFilter: 'bx-filter-alt',
            iconFilterClear: 'bx-x-circle',
            iconFieldRules: 'bx-link',
            iconTableFormat: 'bx-dots-vertical-rounded',
            iconLayoutFormatoZona: 'bx-palette',
            iconLayoutFormatoHuella: 'bx-palette',
            iconLayoutFormatoPiso: 'bx-palette',
            iconLayoutFormatoEspacio: 'bx-palette',
            iconLayoutPiezas: 'bx-package',
            iconLayoutTecho: 'bx-building-house',
            iconLayoutVerAdentro: 'bx-show',
            iconLayoutCodigosLocalizador: 'bx-barcode',
            iconLayoutRelacionarCodigo: 'bx-link',
            iconLayoutMedidas: 'bx-ruler',
            iconLayoutArea: 'bx-area',
            iconLayoutNombres: 'bx-rename',
            iconLayoutZoom: 'bx-zoom-in',
            iconLayoutFiltros: 'bx-filter-alt',
            iconLayoutImprimirZona: 'bx-printer',
            iconLayoutGirar: 'bx-rotate-right',
            iconLayoutApertura: 'bx-door-open',
            iconLayoutNiveles: 'bx-trending-up',
            iconLayoutVista3D: 'bx-cube-alt',
            iconLayoutEditar: 'bx-pencil',
            iconLayout3dCapas: 'bx-layer',
            iconLayoutCategorias: 'bx-purchase-tag-alt',
            iconLayoutTarjeta: 'bx-id-card',
        };

        function buildPreviewLegendHtml() {
            return ['habilitado', 'construccion', 'mejoras', 'inhabilitado'].map((key) => {
                const cap = key.charAt(0).toUpperCase() + key.slice(1);
                return `<span class="perm-preview-legend-dot perm-preview-legend-${key}"></span>${t(`admin.masterTreeStatus${cap}`)}`;
            }).join('');
        }

        // iconEntries: [{ id, label }] -- one demo toolbar shared by both
        // the full-screen mock (every icon) and the standalone Ícono
        // preview (just that one), same behavior either way. Returns the
        // toolbar + its (initially hidden) filter row and info popover;
        // caller appends this once, before the table it controls.
        function buildIconToolbarWrap(iconEntries, tableEl) {
            const wrap = document.createElement('div');
            const toolbar = document.createElement('div');
            toolbar.className = 'perm-preview-icon-toolbar';
            const filterRow = document.createElement('div');
            filterRow.className = 'perm-preview-filter-row';
            filterRow.hidden = true;
            const filterInput = document.createElement('input');
            filterInput.type = 'text';
            filterInput.className = 'perm-preview-filter-input';
            filterInput.placeholder = t('admin.masterTreePreviewFilterPlaceholder');
            filterRow.appendChild(filterInput);
            const infoBox = document.createElement('div');
            infoBox.className = 'perm-preview-info-box';
            infoBox.hidden = true;

            filterInput.addEventListener('input', () => {
                const q = filterInput.value.trim().toLowerCase();
                Array.from(tableEl.querySelectorAll('tbody tr')).forEach((tr) => {
                    tr.style.display = (!q || SearchSyntax.matches('contains', q, tr.textContent)) ? '' : 'none';
                });
            });

            const shared = {
                zoom: 1,
                showInfo(kind) {
                    const reopening = infoBox.hidden || infoBox.dataset.kind !== kind;
                    infoBox.hidden = !reopening;
                    infoBox.dataset.kind = kind;
                    infoBox.innerHTML = kind === 'legend' ? buildPreviewLegendHtml() : t('admin.masterTreePreviewHistorySample');
                },
            };

            iconEntries.forEach((entry) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'perm-preview-icon-btn';
                btn.innerHTML = `<i class="bx ${ICON_DEMO_GLYPHS[entry.id] || 'bx-square'}" aria-hidden="true"></i>`;
                btn.title = entry.label;
                btn.setAttribute('aria-label', entry.label);
                btn.addEventListener('click', () => {
                    switch (entry.id) {
                        case 'iconZoomIn':
                            shared.zoom = Math.min(1.5, shared.zoom + 0.15);
                            tableEl.style.fontSize = `${shared.zoom}em`;
                            break;
                        case 'iconZoomOut':
                            shared.zoom = Math.max(0.65, shared.zoom - 0.15);
                            tableEl.style.fontSize = `${shared.zoom}em`;
                            break;
                        case 'iconPin':
                            tableEl.classList.toggle('perm-preview-pinned');
                            break;
                        case 'iconVisibility':
                            tableEl.classList.toggle('perm-preview-col-hidden');
                            break;
                        case 'iconHistory':
                            shared.showInfo('history');
                            break;
                        case 'iconLegend':
                            shared.showInfo('legend');
                            break;
                        case 'iconFilter':
                            filterRow.hidden = !filterRow.hidden;
                            if (!filterRow.hidden) filterInput.focus();
                            break;
                        case 'iconFilterClear':
                            filterInput.value = '';
                            filterInput.dispatchEvent(new Event('input'));
                            break;
                        default:
                            break;
                    }
                });
                toolbar.appendChild(btn);
            });

            wrap.append(toolbar, filterRow, infoBox);
            return wrap;
        }

        // kind:'pantalla' Web tab -- the full screen, not just its column
        // table: the same toolbar the real page has (every one of its
        // icons, each actually working against the table below it) plus
        // every real column. This is the "toda la funcionalidad de la
        // pantalla" the user asked for, one step up from a bare table.
        function buildPreviewScreenMock(previewInfo) {
            const subSm = previewInfo.node;
            const wrapAll = document.createElement('div');
            const tableWrap = buildPreviewWebTable(previewInfo);
            const tableEl = tableWrap.querySelector('table');
            const iconEntries = (subSm.iconsSubmenu || []).map((icon) => ({ id: icon.id, label: t(icon.labelKey) }));
            if (iconEntries.length) wrapAll.appendChild(buildIconToolbarWrap(iconEntries, tableEl));
            wrapAll.appendChild(tableWrap);
            return wrapAll;
        }

        // kind:'icono' Web tab -- the SAME real table its screen has, but
        // the toolbar only shows that one icon, so trying it isn't buried
        // among the other six.
        function buildPreviewIconDemoWeb(previewInfo) {
            const wrapAll = document.createElement('div');
            const hint = document.createElement('p');
            hint.className = 'perm-preview-icon-hint';
            hint.textContent = t('admin.masterTreePreviewIconHint', { icon: previewInfo.label });
            const tableWrap = buildPreviewWebTable(previewInfo);
            const tableEl = tableWrap.querySelector('table');
            wrapAll.appendChild(hint);
            wrapAll.appendChild(buildIconToolbarWrap([{ id: previewInfo.iconId, label: previewInfo.label }], tableEl));
            wrapAll.appendChild(tableWrap);
            return wrapAll;
        }

        // kind:'icono' App tab -- honest, not fabricated: zoom/pin/
        // visibility/history/legend/filter are all Web-table conveniences,
        // the App's own capture screens (a scrollable field list, see
        // buildPreviewAppMock) never had an equivalent to begin with.
        function buildPreviewIconWebOnlyNote() {
            const note = document.createElement('div');
            note.className = 'perm-preview-icon-app-note';
            note.innerHTML = `<i class="bx bx-info-circle" aria-hidden="true"></i><span>${t('admin.masterTreePreviewIconWebOnly')}</span>`;
            return note;
        }

        // --- Vista Previa: nodos de navegación (Departamento/Área/
        // Apartado) -- no tienen su propia pantalla que probar, así que
        // aquí "vista previa" significa mostrar cómo se ve ESE nivel como
        // punto de navegación: la lista de lo que contiene en Web, la
        // rejilla de accesos directos en App. previewInfo.children = [{id,
        // label, icon}], ya resuelto por cada uno de los 3 call sites en
        // renderStatusTree (nunca vacío por construcción salvo un nodo sin
        // hijos reales, ej. Inicio/Panel/Tablero). --------------------------
        function buildPreviewNavWeb(previewInfo) {
            const wrap = document.createElement('div');
            wrap.className = 'perm-preview-nav-list';
            const head = document.createElement('div');
            head.className = 'perm-preview-nav-list-head';
            head.innerHTML = `<i class="bx ${previewInfo.icon || 'bx-folder'}" aria-hidden="true"></i><span>${previewInfo.label}</span>`;
            wrap.appendChild(head);
            if (!previewInfo.children.length) {
                const empty = document.createElement('p');
                empty.className = 'perm-preview-nav-empty';
                empty.textContent = t('admin.masterTreePreviewNavEmpty');
                wrap.appendChild(empty);
            } else {
                previewInfo.children.forEach((child) => {
                    const item = document.createElement('div');
                    item.className = 'perm-preview-nav-item';
                    item.innerHTML = `<i class="bx bx-chevron-right" aria-hidden="true"></i><span>${child.label}</span>`;
                    wrap.appendChild(item);
                });
            }
            return wrap;
        }

        function buildPreviewNavApp(previewInfo) {
            const phone = document.createElement('div');
            phone.className = 'perm-preview-nav-app';
            const head = document.createElement('div');
            head.className = 'perm-preview-phone-header';
            head.innerHTML = `<i class="bx ${previewInfo.icon || 'bx-folder'}" aria-hidden="true"></i><span>${previewInfo.label}</span>`;
            phone.appendChild(head);
            if (!previewInfo.children.length) {
                const empty = document.createElement('p');
                empty.className = 'perm-preview-nav-empty';
                empty.textContent = t('admin.masterTreePreviewNavEmpty');
                phone.appendChild(empty);
            } else {
                const grid = document.createElement('div');
                grid.className = 'perm-preview-nav-app-grid';
                previewInfo.children.forEach((child) => {
                    const tile = document.createElement('div');
                    tile.className = 'perm-preview-nav-app-tile';
                    tile.innerHTML = `<i class="bx ${child.icon || 'bx-square'}" aria-hidden="true"></i><span>${child.label}</span>`;
                    grid.appendChild(tile);
                });
                phone.appendChild(grid);
            }
            return phone;
        }

        // previewInfo.kind decides the whole shape of the panel:
        // 'pantalla' -- Web: full screen mock (toolbar + table). App: the
        //   field-list capture form.
        // 'columna' -- Web: the same real table, one column highlighted.
        //   App: the same field list, one field highlighted.
        // 'icono' -- Web: the real table with just that one icon's toolbar,
        //   actually working. App: an honest "this is Web-only" note.
        // 'nav' -- Departamento/Área/Apartado, no screen of their own:
        //   Web a sidebar-style list of what's under this node, App a tile
        //   grid of the same, always available (no href to gate on).
        function openPreviewModal(previewInfo) {
            const overlay = document.createElement('div');
            overlay.className = 'perm-preview-overlay';
            const panel = document.createElement('div');
            panel.className = 'perm-preview-panel';
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-modal', 'true');

            const head = document.createElement('div');
            head.className = 'perm-preview-head';
            const headIcon = document.createElement('span');
            headIcon.className = 'perm-preview-head-icon';
            headIcon.innerHTML = `<i class="bx ${previewInfo.icon || 'bx-window'}" aria-hidden="true"></i>`;
            const headText = document.createElement('div');
            headText.className = 'perm-preview-head-text';
            const crumb = document.createElement('div');
            crumb.className = 'perm-preview-breadcrumb';
            crumb.textContent = previewInfo.breadcrumb;
            const title = document.createElement('div');
            title.className = 'perm-preview-title';
            title.textContent = previewInfo.label;
            headText.append(crumb, title);
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'perm-preview-close';
            closeBtn.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
            closeBtn.setAttribute('aria-label', t('admin.masterTreePreviewClose'));
            head.append(headIcon, headText, closeBtn);

            const toggle = document.createElement('div');
            toggle.className = 'perm-preview-toggle';
            const webBtn = document.createElement('button');
            webBtn.type = 'button';
            webBtn.className = 'active';
            webBtn.innerHTML = `<i class="bx bx-desktop" aria-hidden="true"></i><span>${t('admin.masterTreePlatformWeb')}</span>`;
            const appBtn = document.createElement('button');
            appBtn.type = 'button';
            appBtn.innerHTML = `<i class="bx bx-mobile-alt" aria-hidden="true"></i><span>${t('admin.masterTreePlatformApp')}</span>`;
            toggle.append(webBtn, appBtn);

            const body = document.createElement('div');
            body.className = 'perm-preview-body';
            const note = document.createElement('p');
            note.className = 'perm-preview-note';
            note.textContent = t('admin.masterTreePreviewNote');
            const content = document.createElement('div');

            function showWeb() {
                webBtn.classList.add('active');
                appBtn.classList.remove('active');
                content.className = '';
                content.innerHTML = '';
                if (previewInfo.kind === 'nav') content.appendChild(buildPreviewNavWeb(previewInfo));
                else if (previewInfo.kind === 'icono') content.appendChild(buildPreviewIconDemoWeb(previewInfo));
                else if (previewInfo.kind === 'pantalla') content.appendChild(buildPreviewScreenMock(previewInfo));
                else content.appendChild(buildPreviewWebTable(previewInfo)); // 'columna'
            }
            function showApp() {
                appBtn.classList.add('active');
                webBtn.classList.remove('active');
                content.className = 'perm-preview-app-wrap';
                content.innerHTML = '';
                if (previewInfo.kind === 'nav') content.appendChild(buildPreviewNavApp(previewInfo));
                else if (previewInfo.kind === 'icono') content.appendChild(buildPreviewIconWebOnlyNote());
                else content.appendChild(buildPreviewAppMock(previewInfo.node, previewInfo)); // 'pantalla' + 'columna'
            }
            webBtn.addEventListener('click', showWeb);
            appBtn.addEventListener('click', showApp);

            body.append(note, content);
            panel.append(head, toggle, body);
            overlay.appendChild(panel);
            function close() { overlay.remove(); }
            closeBtn.addEventListener('click', close);
            overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
            document.body.appendChild(overlay);
            showWeb();
        }

        // -------------------------------------------------------------
        // statusMode rendering (Árbol de Permisos Maestro) -- an entirely
        // separate, parallel walk of the SAME sectionsData tree built by
        // init() below. Deliberately never touches grantSet, computeAppToggle,
        // buildRow, or any of the rollup/indeterminate math above -- every
        // row (Departamento down to Columna/Ícono) gets exactly one
        // independent status <select>, full stop. "Tabla <X>" and "Iconos
        // Personalización" stay plain expand/collapse group headers with no
        // status of their own (same as in the checkbox tree, neither is a
        // real grantable/menu node -- see leafKeysUnder's comment above for
        // why a pantalla's own Tabla was never a grant leaf either); their
        // columns/icons underneath each still get their own row.
        // -------------------------------------------------------------
        // "+ Crear nueva clasificación..." (see CREATE_CLASSIFICATION_VALUE)
        // -- swaps the classification <select> for a plain text input +
        // confirm/cancel, right inside the same cell. Cancel/Escape just
        // re-renders the whole tree (discards this transient UI, same
        // "just call renderStatusTree again" pattern every other change in
        // this file already uses) rather than trying to rebuild the select
        // by hand.
        function renderClassificationCreateUI(cell, ctx) {
            cell.innerHTML = '';
            const wrap = document.createElement('div');
            wrap.className = 'perm-tree-mstatus-class-create';
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'perm-tree-mstatus-class-create-input';
            input.placeholder = t('admin.masterTreeClassificationCreatePlaceholder');
            const confirmBtn = document.createElement('button');
            confirmBtn.type = 'button';
            confirmBtn.className = 'perm-tree-mstatus-class-create-btn';
            confirmBtn.title = t('admin.masterTreeClassificationCreateConfirm');
            confirmBtn.setAttribute('aria-label', confirmBtn.title);
            confirmBtn.innerHTML = '<i class="bx bx-check" aria-hidden="true"></i>';
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'perm-tree-mstatus-class-create-btn perm-tree-mstatus-class-create-btn-cancel';
            cancelBtn.title = t('admin.cancel');
            cancelBtn.setAttribute('aria-label', cancelBtn.title);
            cancelBtn.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
            wrap.append(input, confirmBtn, cancelBtn);
            cell.appendChild(wrap);
            wrap.addEventListener('click', (e) => e.stopPropagation());
            input.focus();
            const confirm = () => {
                const name = input.value.trim();
                if (!name) { input.focus(); return; }
                ctx.onCreate(name);
            };
            confirmBtn.addEventListener('click', confirm);
            cancelBtn.addEventListener('click', () => renderStatusTree());
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') confirm();
                if (e.key === 'Escape') renderStatusTree();
            });
        }

        // Árbol de Permisos Maestro (statusMode): qué controles de cada fila puede usar quien lo abre. Es un mapa
        // { status, platform, costs, classify, colors, reorder, navigate, history } de booleanos que pasa la pantalla
        // (Admin-ArbolMaestro.js, según el árbol de accesos de la cuenta). Sin el mapa (cualquier otro uso) todo
        // queda permitido, igual que siempre.
        const canControl = (name) => !controlGrants || controlGrants[name] !== false;
        // platformStyle 'markers' (Daniel, 2026-12-07): «En Web» y «En App» como círculos, igual que Otorgar Accesos; solo en el Árbol Maestro (statusMode).
        // Tocar el círculo de un nivel prende o apaga ese nivel y todo lo anidado; los demás árboles siguen con sus cuadritos mientras no se les pase esta opción.
        const markerStyle = platformStyle === 'markers' && !!statusMode && !grantMode;
        // El Giro de Negocio («Accesos Globales») y su modal de orden (grantMode 'giro') también pueden pedir los círculos: el semáforo de cada fila se dibuja
        // como ✓ / ⊕ / − / candado (Web) y celular lleno / punteado / − / candado (App). Las reglas de qué se otorga NO cambian: ver buildGateMarker.
        const gateMarkerStyle = platformStyle === 'markers' && !!grantMode;
        // Cualquiera de los dos estilos de círculos: sin el resumen de plataformas de antes de la etiqueta y con las dos columnas «En Web» / «En App».
        const circleStyle = markerStyle || gateMarkerStyle;
        // statusNested (Daniel, 2026-12-07): el Estatus también anidado, como Web/App; solo el Árbol Maestro Web lo pide (los demás árboles siguen con su select suelto
        // y su botón «Aplicar a anidados»). Ver el bloque «Estatus anidado» junto a getBaselineState.
        const nestedStatusStyle = statusNested === true && !!statusMode && !grantMode;

        function statusRow(labelText, depth, key, toggle, rollup, leafKeys, ancestorLocked, dragCtx, previewInfo, classificationCtx, tint) {
            const row = document.createElement('div');
            row.className = `perm-tree-row perm-tree-depth-${depth}`;
            // Identifies this row for MobileTreeNav.js, which drives this
            // same engine's real controls from a phone-style drill-down UI
            // instead of re-implementing any of the logic below -- see that
            // file's own header comment.
            if (key) row.dataset.nodeKey = key;
            // Drag-to-reorder -- Árbol Maestro only. dragCtx is
            // { kind, id, scope, onDrop(draggedId, targetId) }, passed at
            // whichever depth is currently reorderable (depth 0 for
            // Departamento, depth 1 for Área under it, depth 2 for Apartado
            // under THAT área -- see renderStatusTree). `scope` is just
            // whatever key identifies the specific sibling group a row
            // belongs to -- null for Departamento (one single list), a
            // sectionId for Área (one list per department), a
            // "sectionId::areaId" compound for Apartado (one list per
            // área) -- it doesn't need to mean anything to statusRow
            // itself, only to match between a dragged row and a candidate
            // drop target. No separate "reorder column": the grip sits
            // right on the row, and dropping it mutates sectionsData in
            // place (via onDrop) before a full renderStatusTree() redraw
            // picks up the new order. `kind`+`scope` guard against a drag
            // started on one level/group being dropped as if it were
            // another -- can't happen through the UI since a drag never
            // leaves its own group's rows, but without the scope check
            // here an Área (or Apartado) dragged from one group would
            // still show the "valid drop" highlight over a row from a
            // DIFFERENT group (the drop itself would still be a no-op,
            // since the matching onDrop would never find that id in the
            // wrong group's list -- but the highlight would lie about it
            // being a valid target). readOnly mode never gets
            // draggable="true" -- same guard every other editable control
            // in this file already respects.
            if (dragCtx && !readOnly && canControl('reorder')) {
                row.classList.add('perm-tree-row-draggable');
                row.draggable = true;
                const grip = document.createElement('span');
                grip.className = 'perm-tree-drag-handle';
                grip.setAttribute('aria-hidden', 'true');
                grip.innerHTML = '<i class="bx bx-dots-vertical-rounded"></i><i class="bx bx-dots-vertical-rounded"></i>';
                row.appendChild(grip);
                const matchesDragged = () => !!draggedNode
                    && draggedNode.kind === dragCtx.kind
                    && draggedNode.scope === dragCtx.scope
                    && draggedNode.id !== dragCtx.id;
                row.addEventListener('dragstart', (e) => {
                    draggedNode = { kind: dragCtx.kind, id: dragCtx.id, scope: dragCtx.scope };
                    row.classList.add('perm-tree-row-dragging');
                    e.dataTransfer.effectAllowed = 'move';
                });
                row.addEventListener('dragend', () => {
                    draggedNode = null;
                    row.classList.remove('perm-tree-row-dragging');
                });
                row.addEventListener('dragover', (e) => {
                    if (!matchesDragged()) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    row.classList.add('perm-tree-row-drop-target');
                });
                row.addEventListener('dragleave', () => {
                    row.classList.remove('perm-tree-row-drop-target');
                });
                row.addEventListener('drop', (e) => {
                    e.preventDefault();
                    row.classList.remove('perm-tree-row-drop-target');
                    const wasValid = matchesDragged();
                    const draggedId = draggedNode ? draggedNode.id : null;
                    draggedNode = null;
                    if (!wasValid) return;
                    if (dragCtx.onDrop(draggedId, dragCtx.id)) renderStatusTree();
                });
            } else if (dragAllowed && !readOnly) {
                // Reserves the same leading width a real drag handle takes,
                // without actually being one -- ANY row with no dragCtx of
                // its own (Tabla/Iconos/Botones/Clasificación's own group
                // row, a fixed classification's column, "Accesos
                // Generales", ...) still sits in a tree where drag exists
                // in general, one level under something that usually DOES
                // have a real grip. Without this its whole row visibly
                // shifts ~1.3rem left, reading as one level shallower than
                // it actually is (confirmed live, more than once: first
                // for "Accesos Generales" next to real Áreas, then again
                // for Botones/Iconos/Tabla sitting right under their own
                // Pantalla -- same root cause every time, so it's handled
                // once here instead of one call site at a time).
                const spacer = document.createElement('span');
                spacer.className = 'perm-tree-drag-handle perm-tree-drag-handle-spacer';
                spacer.setAttribute('aria-hidden', 'true');
                row.appendChild(spacer);
            }
            if (toggle) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'perm-tree-toggle';
                btn.setAttribute('aria-expanded', String(toggle.expanded));
                const icon = document.createElement('i');
                icon.className = 'bx bx-chevron-down';
                icon.setAttribute('aria-hidden', 'true');
                btn.appendChild(icon);
                btn.addEventListener('click', () => {
                    toggle.onToggle();
                    renderStatusTree();
                });
                row.appendChild(btn);
            } else {
                const spacer = document.createElement('span');
                spacer.className = 'perm-tree-toggle-spacer';
                row.appendChild(spacer);
            }
            // Group rollup -- ✓ green once every descendant leaf has this
            // platform on, a gray dash for only some of them, nothing at
            // all once none do. Purely a read-only summary of the leaves
            // underneath (see computeRollup below); only group rows
            // (Departamento/Área, the ones with a toggle) get one. Sits
            // right before the label (not its own column) -- the same
            // spot a row's own checkbox would sit in an ordinary tree.
            if (rollup && !circleStyle) {
                const rollupEl = document.createElement('span');
                rollupEl.className = 'perm-tree-mstatus-rollup';
                rollupEl.append(buildRollupIcon('web', rollup.web), buildRollupIcon('app', rollup.app));
                row.appendChild(rollupEl);
            }
            const label = document.createElement('span');
            label.className = 'perm-tree-mstatus-label';
            label.textContent = labelText;
            // Same "always show the real full name on hover" tooltip the
            // sidebar already uses (showSubmenuTooltip/hideSidebarTooltip,
            // both plain globals in Dashboard.js -- reused as-is rather
            // than reimplemented here) -- a no-op whenever the label
            // wasn't actually ellipsized (see that function's own guard).
            // Guarded: Dashboard.js (and these two globals) doesn't exist
            // in the mobile-app/www context that also loads this file, so
            // an unguarded call would throw the moment statusMode's first
            // row rendered there.
            label.addEventListener('mouseenter', () => { if (typeof showSubmenuTooltip === 'function') showSubmenuTooltip(label); });
            label.addEventListener('mouseleave', () => { if (typeof hideSidebarTooltip === 'function') hideSidebarTooltip(); });
            row.appendChild(label);
            // Total nested nodes under this row (same count "aplicar a
            // anidados" already shows in its own confirm prompt, see
            // applyNestedStatus) -- a SIBLING of label, deliberately never
            // a child of it: alignLabelColumnWidth measures label.textContent
            // and sets label.style.width from that alone, so anything
            // appended inside label would both corrupt that measurement
            // (it'd start including the badge's own digits) and get
            // squeezed into a width sized for the text alone. Shown on
            // EVERY key-bearing row, no exceptions (confirmed with the
            // user) -- a true leaf (Operar, an Ícono, an unbuilt Pantalla
            // with no Tabla/Iconos of its own yet, ...) has nothing to
            // count, so it floors at 1, representing the row itself.
            if (key) {
                const countBadge = document.createElement('span');
                countBadge.className = 'perm-tree-mstatus-count-badge';
                countBadge.textContent = String(Math.max(1, collectDescendantStatusKeys(key).length));
                row.appendChild(countBadge);
                if (grantMode) decorateAccessRow(row, key);
            }
            if (key) {
                // Stashed so a caller (Admin-ArbolMaestro.js's confirm-
                // changes screen) can turn a bare key back into the same
                // human name shown here, without re-walking the tree itself.
                statusLabelMap.set(key, labelText);
                const controls = document.createElement('div');
                controls.className = 'perm-tree-mstatus-controls';
                // Same fixed-width-cell treatment as platformsCell below --
                // the select itself stays a snug pill (its own max-width
                // just caps how wide it CAN get), centered inside a column
                // that's always exactly as wide as the header's Estatus
                // label, so its left edge lines up regardless of how short
                // the current ladder step's text is.
                // Purely visual "which classification does this row show
                // under" picker -- see classificationCtx's own comment
                // (buildClassificationCtx). Present only for a column/
                // acción row or a real classification's own group row;
                // every other level (Departamento/Área/Apartado/Pantalla/
                // Tabla/Iconos Personalización/a column's own 4 sub-levels)
                // passes null and gets the same empty placeholder cell
                // every other conditional column here already uses, so
                // every row's total controls width stays constant. Placed
                // before Estatus (confirmed with the user) -- which
                // classification a row belongs to is read before its own
                // Estatus, not after.
                const classificationCell = document.createElement('div');
                classificationCell.className = 'perm-tree-mstatus-class-cell';
                if (classificationCtx && classificationCtx.readOnlyLabel !== undefined) {
                    // Structural level badge (see buildLevelBadgeCtx) --
                    // plain colored text, never a <select>: there's nothing
                    // to pick, this just names what the row IS.
                    const badge = document.createElement('span');
                    badge.className = 'perm-tree-mstatus-class-badge';
                    // The label's own color falls back to the dot color
                    // whenever no independent text color was ever chosen
                    // (see the "A" button below) -- same look as before
                    // that picker existed.
                    badge.style.color = classificationTextColor(classificationCtx.classificationId) || classificationCtx.readOnlyColor;
                    badge.style.borderColor = classificationCtx.readOnlyColor;
                    badge.style.backgroundColor = `color-mix(in srgb, ${classificationCtx.readOnlyColor} 14%, var(--color-bg))`;
                    // Only a real classification's own group row carries
                    // classificationId (see buildFixedClassificationCtx) --
                    // a structural level badge (Departamento, Tabla, ...)
                    // has no color of its own to pick, so gets no buttons.
                    // Botones (FIXED_CLASSIFICATION_IDS) is excluded even
                    // though it carries a classificationId -- confirmed live,
                    // 2026-09-24 (same call made in Admin-ArbolMaestroSaaS.js):
                    // color customization is for classifications that group
                    // real COLUMNS (Control Interno, Acciones, Por Definir,
                    // custom) and for columns themselves, not for the Botones
                    // action-button grouping.
                    if (classificationCtx.classificationId && !grantMode && canControl('colors') && !FIXED_CLASSIFICATION_IDS.has(classificationCtx.classificationId)) {
                        badge.classList.add('perm-tree-mstatus-class-badge-with-actions');
                        const labelSpan = document.createElement('span');
                        labelSpan.className = 'perm-tree-mstatus-class-badge-label';
                        labelSpan.textContent = classificationCtx.readOnlyLabel;
                        badge.appendChild(labelSpan);
                        // One trigger, not two -- clicking it opens the same
                        // panel that already lets you pick Fondo/Letra
                        // inside, so showing both icons on the badge itself
                        // was just showing the same choice twice (confirmed
                        // live, 2026-09-24: "por qué tengo los mismos
                        // iconos si hacen lo mismo?"). Matches the leaf
                        // column trigger's own single-icon treatment
                        // (buildLeafColorGroup).
                        const colorTriggerBtn = document.createElement('button');
                        colorTriggerBtn.type = 'button';
                        colorTriggerBtn.className = 'perm-tree-color-picker-btn';
                        colorTriggerBtn.dataset.classColorKey = classificationCtx.classificationId;
                        colorTriggerBtn.setAttribute('aria-label', t('admin.masterTreeColumnColorMenu'));
                        colorTriggerBtn.setAttribute('data-help-key', 'masterTreeColumnColor');
                        colorTriggerBtn.innerHTML = '<i class="bx bx-palette" aria-hidden="true"></i>';
                        colorTriggerBtn.style.color = classificationCtx.readOnlyColor;
                        colorTriggerBtn.style.borderColor = classificationCtx.readOnlyColor;
                        colorTriggerBtn.addEventListener('click', (event) => {
                            event.stopPropagation();
                            openClassificationColorPanel(colorTriggerBtn, classificationCtx.classificationId, 'dot');
                        });
                        // Before the label, not after it -- same spot the leaf
                        // columns' own pill gives its trigger (see
                        // buildLeafColorGroup), so the icon sits at the start
                        // of every Clasificación pill (confirmed live,
                        // 2026-09-24).
                        badge.insertBefore(colorTriggerBtn, labelSpan);
                    } else {
                        badge.textContent = classificationCtx.readOnlyLabel;
                    }
                    classificationCell.appendChild(badge);
                } else if (classificationCtx) {
                    const select = document.createElement('select');
                    select.className = 'perm-tree-mstatus-class-select';
                    // grantMode ('giro') shows it as read-only reference,
                    // same convention Estatus/buildStatusBadgeSelect
                    // already uses -- Accesos Globales isn't where a
                    // column's classification gets edited, only where it's
                    // useful to see at a glance which one it's already in.
                    // "Orden y clasificación" de un nivel (Giro...): ahí la clasificación SÍ se puede cambiar (classificationEditor); lo que se cambia queda
                    // pendiente en la pantalla y se manda junto con el orden al guardar.
                    select.disabled = classificationEditorActive() ? !classificationEditor.canEdit : (!!grantMode || !canControl('classify'));
                    classificationCtx.options.forEach((opt) => {
                        const optionEl = document.createElement('option');
                        optionEl.value = opt.id;
                        optionEl.textContent = t(opt.labelKey, opt.labelParams);
                        select.appendChild(optionEl);
                    });
                    // The current classification might not be in `options`
                    // yet (e.g. just moved to "Botones" on a Pantalla with
                    // no other classification of its own) -- add it so the
                    // select never silently shows the wrong thing instead.
                    if (!classificationCtx.options.some((o) => o.id === classificationCtx.currentId)) {
                        const optionEl = document.createElement('option');
                        optionEl.value = classificationCtx.currentId;
                        optionEl.textContent = classificationCtx.currentId || t('menu.classNone');
                        select.appendChild(optionEl);
                    }
                    // Lets an admin add a classification menu.json never
                    // named ahead of time (confirmed with the user: "en la
                    // lista desplegable no me aparece... debe tener una
                    // opción... que diga crear") -- picking it swaps this
                    // same select for a plain text input (see
                    // renderClassificationCreateUI) instead of calling
                    // onPick directly, see the change listener below.
                    const createOptionEl = document.createElement('option');
                    createOptionEl.value = CREATE_CLASSIFICATION_VALUE;
                    createOptionEl.textContent = t('admin.masterTreeClassificationCreateOption');
                    select.appendChild(createOptionEl);
                    select.value = classificationCtx.currentId;
                    select.title = t('admin.masterTreeClassificationPicker');
                    select.setAttribute('aria-label', select.title);
                    select.setAttribute('data-help-key', 'masterTreeClassification');
                    // Fixed color per classification (see classificationColor's
                    // own comment) -- confirmed with the user this needed to
                    // read as a real colored badge, not plain unstyled text.
                    // Inline styles (not a CSS class per status, unlike the
                    // Estatus select) since the palette is picked from an
                    // open-ended set of classification ids, not 4 fixed values.
                    const currentColor = classificationColor(classificationCtx.currentId);
                    // With the color trigger (everything but grantMode),
                    // the pill's chrome lives on a wrapper around the
                    // <select> instead of on the select itself, so the
                    // trigger can sit INSIDE the pill (see Admin.css's
                    // .perm-tree-mstatus-class-select-wrap) -- a <select>
                    // can't contain a button. grantMode keeps the bare,
                    // self-styled select (no trigger there).
                    const selectWrap = grantMode ? null : document.createElement('div');
                    const pillEl = selectWrap || select;
                    pillEl.style.color = currentColor;
                    pillEl.style.borderColor = currentColor;
                    pillEl.style.backgroundColor = `color-mix(in srgb, ${currentColor} 14%, var(--color-bg))`;
                    Array.from(select.options).forEach((optionEl) => {
                        // The create option names an action, not a real
                        // classification -- never hash it into the same
                        // color palette real ones get.
                        optionEl.style.color = optionEl.value === CREATE_CLASSIFICATION_VALUE
                            ? 'var(--color-text-secondary)' : classificationColor(optionEl.value);
                    });
                    select.addEventListener('click', (e) => e.stopPropagation());
                    select.addEventListener('change', () => {
                        if (select.value === CREATE_CLASSIFICATION_VALUE) renderClassificationCreateUI(classificationCell, classificationCtx);
                        else classificationCtx.onPick(select.value);
                    });
                    // A plain reassignable columna/acción leaf gets its own
                    // pair of color overrides too (see buildLeafColorGroup)
                    // -- "esta columna"/"anidados", independent of whichever
                    // real classification it currently belongs to (the
                    // classification's own group heading above keeps its
                    // OWN separate color, untouched by this). Wrapped
                    // together with the <select> in one flex row (see
                    // .perm-tree-mstatus-class-select-wrap in Admin.css) so
                    // both fit in this cell's fixed width. Hidden in
                    // grantMode -- Accesos Globales is a read-only reference
                    // view, same reason the classification header's own
                    // color buttons are hidden there too.
                    if (selectWrap) {
                        selectWrap.className = 'perm-tree-mstatus-class-select-wrap';
                        // Trigger first in DOM order so tab order matches
                        // the visual one (icon at the pill's start, then
                        // the <select>).
                        if (canControl('colors')) selectWrap.appendChild(buildLeafColorGroup(key, labelText));
                        selectWrap.appendChild(select);
                        classificationCell.appendChild(selectWrap);
                    } else {
                        classificationCell.appendChild(select);
                        const originTag = buildClassificationOriginTag(key);
                        if (originTag) classificationCell.appendChild(originTag);
                    }
                }
                controls.appendChild(classificationCell);
                const statusCell = document.createElement('div');
                statusCell.className = 'perm-tree-mstatus-status-cell';
                statusCell.appendChild(nestedStatusStyle ? buildNestedStatusControl(key) : buildStatusBadgeSelect(key));
                controls.appendChild(statusCell);
                // "Aplicar Estatus a anidados" -- own fixed-width cell
                // (never inside statusCell itself, which applyStatusAbbreviations
                // sizes to fit only the select's own text) so this button
                // can't fight that ladder's own width math. Always rendered
                // (empty when this node has no descendants -- see
                // hasStatusChildren) so every row's total controls width
                // stays constant, same "empty placeholder" fix as the cost
                // cells above.
                const statusNestCell = document.createElement('div');
                statusNestCell.className = 'perm-tree-mstatus-status-nest-cell';
                if (!readOnly) {
                    const statusNestBtn = document.createElement('button');
                    statusNestBtn.type = 'button';
                    statusNestBtn.className = 'perm-tree-mstatus-nest-btn';
                    statusNestBtn.title = t('admin.masterTreeApplyNestedStatus');
                    statusNestBtn.setAttribute('aria-label', statusNestBtn.title);
                    statusNestBtn.setAttribute('data-help-key', 'masterTreeApplyNestedStatus');
                    statusNestBtn.innerHTML = '<i class="bx bx-copy" aria-hidden="true"></i>';
                    // Disabled (never omitted) whenever there's nothing to
                    // cascade to (a true leaf) or grantMode 'giro' makes
                    // Estatus itself a read-only reference here -- an empty
                    // cell on every leaf row read as a visual gap/broken
                    // control (confirmed live, 2026-09-17: "visualmente no
                    // debe de haber espacios vacíos entre filas"), same
                    // "visible but disabled" call already made for the
                    // classification select just above.
                    statusNestBtn.disabled = !hasStatusChildren(key) || !!grantMode || !canControl('status');
                    statusNestBtn.addEventListener('click', () => applyNestedStatus(key));
                    statusNestCell.appendChild(statusNestBtn);
                }
                // statusNested: ya no hace falta «Aplicar a anidados»; tocar el Estatus de un nivel cambia todo lo de adentro (ver el bloque «Estatus anidado»).
                if (!nestedStatusStyle) controls.appendChild(statusNestCell);
                // Columnas de Giros (pieza G): un círculo por giro activo, entre Estatus y «En Web» (solo el Árbol Maestro Web las pide).
                if (giroState && nestedStatusStyle) controls.appendChild(buildGiroCells(key));
                // Fixed-width cell (matches perm-tree-mstatus-header-
                // platforms exactly) instead of letting the two platform
                // groups just sit at whatever width their own content
                // needs -- .perm-tree-mstatus-controls used to rely on
                // margin-left:auto to "flush right" against the row's own
                // edge, which only coincidentally lined up under the
                // header's fixed Estatus/Web·App columns when there was
                // enough slack; a real column of the same width as the
                // header's is what actually keeps them aligned regardless
                // of content length or window size.
                const platformsCell = document.createElement('div');
                platformsCell.className = 'perm-tree-mstatus-platforms-cell';
                // grantMode 'giro' -- the ONE thing this réplica actually
                // changes: the editable Estatus checkbox becomes a
                // read-only-gated semáforo (see buildGateIcon/
                // computeGateNodeState/computeGateRollup above). Every
                // other cell on this row (rollup icon, Estatus badge, $
                // Web/$ App, Navegar) is the exact same statusRow markup
                // Árbol Maestro itself renders, untouched.
                if (gateMarkerStyle) {
                    platformsCell.classList.add('perm-tree-pf-cell');
                    ['web', 'app'].forEach((platform) => {
                        const col = document.createElement('div');
                        col.className = `perm-tree-pf-col perm-tree-pf-col-${platform}`;
                        col.appendChild(buildGateMarker(platform, key));
                        platformsCell.appendChild(col);
                    });
                } else if (grantMode) {
                    platformsCell.appendChild(buildGateIcon('web', key, computeGateNodeState(key, 'web')));
                    platformsCell.appendChild(buildGateIcon('app', key, computeGateNodeState(key, 'app')));
                } else if (markerStyle) {
                    platformsCell.classList.add('perm-tree-pf-cell');
                    buildPlatformMarkers(key).forEach((col) => platformsCell.appendChild(col));
                } else {
                    // Una fila que no recibió su lista de hojas (la pantalla con detalle, la Tabla, la Columna) pero sí tiene cosas debajo usa lo que de verdad
                    // cuelga de ella, igual que su botón de Estatus (hasStatusChildren): antes sus botones de aplicar WEB/APP a lo anidado quedaban apagados
                    // aunque el de Estatus de la misma fila sí funcionaba (Daniel, 2026-10-07: «porque no aparece poder anidados, hacia abajo»).
                    const nestLeafKeys = leafKeys && leafKeys.length ? leafKeys : (hasStatusChildren(key) ? collectLeafStatusKeys(key) : []);
                    platformsCell.appendChild(buildPlatformGroup(key, 'web', nestLeafKeys, ancestorLocked));
                    platformsCell.appendChild(buildPlatformGroup(key, 'app', nestLeafKeys, ancestorLocked));
                }
                controls.appendChild(platformsCell);
                // $ Web / $ App -- Árbol Maestro's own suggested/base cost
                // for this node (see master_permission_cost in db.js).
                // Every key-bearing row gets one -- confirmed with the user:
                // no exceptions, not even Ícono/Clasificación/Tabla, which
                // used to render two empty placeholder cells here instead
                // (kept ONLY for width -- controls is right-aligned via
                // margin-left:auto, so a narrower row would otherwise drift
                // Estatus left/right, see the alignment fix elsewhere in
                // this file). Plain number inputs, not tied to readOnly/
                // ancestorLocked -- price and status/grants are independent
                // axes, same as the existing Costo Accesos-Permisos screen.
                const cost = getNodeCost(key);
                const buildCostInput = (platform, value) => {
                    const wrap = document.createElement('div');
                    wrap.className = 'perm-tree-mstatus-cost-wrap';
                    const symbol = document.createElement('span');
                    symbol.className = 'perm-tree-mstatus-cost-symbol';
                    symbol.textContent = costCurrencySymbol;
                    symbol.setAttribute('aria-hidden', 'true');
                    wrap.appendChild(symbol);
                    const input = document.createElement('input');
                    input.type = 'number';
                    input.min = '0';
                    input.step = '0.01';
                    input.className = 'perm-tree-cost-input';
                    input.value = (Number(value) || 0).toFixed(2);
                    // grantMode 'giro' -- Árbol Maestro's own base cost,
                    // read-only reference here, never edited from Accesos
                    // Globales.
                    input.disabled = !!grantMode || !canControl('costs');
                    input.addEventListener('change', () => {
                        const current = getNodeCost(key);
                        const parsed = Math.max(0, parseFloat(input.value) || 0);
                        setNodeCost(key, { ...current, [platform]: parsed });
                        input.value = parsed.toFixed(2);
                    });
                    wrap.appendChild(input);
                    return wrap;
                };
                const costWebCell = document.createElement('div');
                costWebCell.className = 'perm-tree-mstatus-cost-cell';
                costWebCell.appendChild(buildCostInput('web', cost.web));
                controls.appendChild(costWebCell);
                const costAppCell = document.createElement('div');
                costAppCell.className = 'perm-tree-mstatus-cost-cell';
                costAppCell.appendChild(buildCostInput('app', cost.app));
                controls.appendChild(costAppCell);
                // Vista Previa/Navegar -- real preview (openPreviewModal
                // above) only for a Pantalla whose own menu.json href is
                // already a real page; everything else (Departamento/Área/
                // Apartado, or a Pantalla still on href:'#') keeps the
                // plain "under construction" toast, same as the identical
                // icon already shipped on Nuestros Sectores de Negocio's
                // own Acciones column. Reuses .perm-tree-mstatus-nest-btn's
                // exact look (a small square icon button) rather than
                // adding a new button style for one icon.
                const navigateCell = document.createElement('div');
                navigateCell.className = 'perm-tree-mstatus-navigate-cell';
                const navigateBtn = document.createElement('button');
                navigateBtn.type = 'button';
                navigateBtn.className = 'perm-tree-mstatus-nest-btn';
                navigateBtn.title = t('admin.businessSectorPreview');
                navigateBtn.setAttribute('aria-label', t('admin.businessSectorPreview'));
                navigateBtn.setAttribute('data-help-key', 'masterTreePreview');
                navigateBtn.innerHTML = '<i class="bx bx-compass" aria-hidden="true"></i>';
                // 'nav' (Departamento/Área/Apartado) always previews --
                // it's just menu.json's own structure, no built/unbuilt
                // page to gate on. Every other kind still needs its
                // OWNING pantalla to actually have a real page.
                const canPreview = !!previewInfo && (previewInfo.kind === 'nav'
                    || !!(previewInfo.node && previewInfo.node.href && previewInfo.node.href !== '#'));
                navigateBtn.addEventListener('click', () => {
                    if (canPreview) { openPreviewModal(previewInfo); return; }
                    const message = t('admin.underConstruction');
                    if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'info');
                    else if (typeof window.showToast === 'function') window.showToast(message);
                });
                if (canControl('navigate')) navigateCell.appendChild(navigateBtn);
                controls.appendChild(navigateCell);
                // "Cambios" -- every row's own audit trail (Estatus/Web/
                // App from this same key, plus a classification's own
                // color changes when classificationCtx names one, see
                // openHistoryDialog). Reuses navigateBtn's exact button
                // look, same reasoning as that one reusing nest-btn's.
                const historyCell = document.createElement('div');
                historyCell.className = 'perm-tree-mstatus-history-cell';
                const historyBtn = document.createElement('button');
                historyBtn.type = 'button';
                historyBtn.className = 'perm-tree-mstatus-nest-btn';
                historyBtn.title = t('main.changeHistory');
                historyBtn.setAttribute('aria-label', t('main.changeHistory'));
                historyBtn.setAttribute('data-help-key', 'changeHistory');
                historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
                historyBtn.addEventListener('click', () => {
                    openHistoryDialog(key, classificationCtx?.classificationId || null, labelText);
                });
                if (canControl('history')) historyCell.appendChild(historyBtn);
                controls.appendChild(historyCell);
                row.appendChild(controls);
            }
            // A plain leaf's own "esta columna" color override (see
            // ownColorTint/nestedColorTint, buildLeafColorGroup) -- applied
            // here, once, so every caller (a column's own row, and its own
            // grant-level sub-rows) gets it for free just by passing `tint`,
            // instead of every render* function reaching into row/label
            // itself. Never set for a row with no override (tint null),
            // same "leave it exactly as before this feature existed" rule
            // the classification badge's own color follows.
            if (tint) {
                if (tint.bg) row.style.backgroundColor = tint.bg;
                if (tint.text) label.style.color = tint.text;
            }
            return row;
        }

        // Default node state -- confirmed with the user: Sistema Web
        // defaults ON (checking the branch turns Web on by itself), App
        // Móvil defaults OFF (always a deliberate manual opt-in).
        function getNodeState(key) {
            return statusMap.get(key) || { status: DEFAULT_STATUS, webEnabled: true, appEnabled: false };
        }
        function setNodeState(key, next) {
            statusViewCache = null;
            if (next.status === DEFAULT_STATUS && next.webEnabled && !next.appEnabled) statusMap.delete(key);
            else statusMap.set(key, next);
        }
        // Resolves a node's label directly from sectionsData, independent
        // of whether statusRow has ever actually rendered that row this
        // session (statusLabelMap -- see getStatusLabel below -- only gets
        // a node once its row renders, which needs every ancestor expanded
        // first; "aplicar a anidados" (applyNestedPlatform above) writes
        // straight into statusMap without expanding anything, so a bulk
        // change can easily touch far more nodes than were ever rendered).
        // '' for a standalone pantalla (never reachable through
        // getPantallaOrders either, see its own comment) or a stale
        // reference to a since-removed menu.json entry.
        // Walks as many "/"-separated segments as submenuId actually has --
        // 1 (Apartado), 2 (.../Pantalla), 3 (.../Clasificación OR a
        // standalone column with no Clasificación wrapper), 4 (.../
        // Clasificación/Columna) -- same compound-key vocabulary
        // statusRow's own key already uses at every one of those depths,
        // just resolved generically instead of hardcoding each depth's
        // own branch.
        function resolveNodeLabel(sectionId, itemId, submenuId) {
            const section = sectionsData.find((s) => s.id === sectionId);
            if (!section) return '';
            if (!itemId) return t(sectionLabelKey(section));
            const area = section.items.find((i) => i.id === itemId);
            if (!area) return '';
            if (!submenuId) return t(area.labelKey, area.labelParams);
            const segments = submenuId.split('/');
            let node = (area.submenu || []).find((sm) => sm.id === segments[0]);
            for (let i = 1; node && i < segments.length; i += 1) {
                // __table__ is the "Tabla X" row's own made-up segment (see
                // renderStatusTableColumns) -- it's not a real menu.json id
                // anywhere, it's this SAME node (node is already the
                // Pantalla at this point) just relabeled the way its own
                // row is. Always the last segment (Clasificación/Columna
                // keys never go through it), so returning here is safe.
                if (segments[i] === '__table__') return `${t('main.tablePrefix')} ${t(node.labelKey, node.labelParams)}`;
                // __icons__ is "Iconos Personalización"'s own reserved
                // segment (see renderStatusIcons) -- a fixed, generic label
                // (not derived from node, unlike __table__ above).
                if (segments[i] === '__icons__') return t('menu.iconsPersonalization');
                // A Columna's own level (see COLUMN_STATUS_LEVELS above) --
                // node is already the Columna at this point (it has no real
                // submenu of its own, these levels are plain UI checkboxes,
                // never menu.json data), always the last segment.
                const level = ALL_COLUMN_STATUS_LEVELS.find((l) => l.id === segments[i]);
                if (level) return `${t(node.labelKey, node.labelParams)} — ${t(level.labelKey)}`;
                node = (node.submenu || []).find((entry) => entry.id === segments[i]);
            }
            return node ? t(node.labelKey, node.labelParams) : '';
        }
        function getNodeCost(key) {
            return costMap.get(key) || { web: 0, app: 0 };
        }
        function setNodeCost(key, next) {
            if (!next.web && !next.app) costMap.delete(key);
            else costMap.set(key, next);
        }
        // Despite the name (kept for its 6 existing ancestorLocked call
        // sites), also true when this node's own Estatus is Inhabilitado --
        // a locked/disabled Web toggle up the chain should cascade the same
        // lock down to everything nested under it, exactly like Web-off
        // already does (see buildPlatformCheckbox's own locked computation).
        function nodeWebOff(key) {
            const state = getNodeState(key);
            return !state.webEnabled || state.status === 'inhabilitado';
        }
        function getBaselineState(key) {
            return baselineMap.get(key) || { status: DEFAULT_STATUS, webEnabled: true, appEnabled: false };
        }
        // ── Estatus anidado (opción statusNested; Daniel, 2026-12-07) ──────────────────────────────────────────────────────────────────────
        // Igual que Web/App en este mismo árbol: tocar el Estatus de un nivel cambia ese nivel y TODO lo que tiene adentro, y el nivel de arriba RESUME lo de
        // abajo (todo igual = ese Estatus; varios = «Mixto», que solo se muestra, no se elige). Lo que se guarda no cambia de forma: cada fila conserva su
        // propio Estatus en statusMap, y un nivel «Mixto» no guarda uno propio (queda Habilitado).
        // El servidor (db.js resolveMasterNodeStatus) y Dashboard.js resuelven de ARRIBA hacia ABAJO por la cadena de llaves (Departamento, Área, cada prefijo del
        // apartado/pantalla): el primer Estatus distinto de Habilitado gana sobre lo de abajo. Por eso cada fila muestra ESE resultado (resolvedStatusOf) y no
        // su valor suelto, y por eso un nivel con Estatus propio distinto de Habilitado obliga a todo lo de abajo a ser igual: si una pantalla de abajo se
        // cambia a otra cosa, ese nivel pasa a Habilitado («Mixto») y sus demás hijas conservan el Estatus que ya tenían.
        const STATUS_ORDER = STATUS_OPTIONS.map((opt) => opt.value);
        // La cadena de llaves que recorre el servidor para una fila: su Departamento, su Área y cada prefijo "/" del apartado/pantalla (la última es la fila misma).
        function statusKeyChain(key) {
            const [sectionId, itemId, submenuId] = key.split('::');
            const chain = [keyOf(sectionId, null, null)];
            if (itemId) chain.push(keyOf(sectionId, itemId, null));
            if (submenuId) {
                const parts = submenuId.split('/');
                for (let i = 1; i <= parts.length; i += 1) chain.push(keyOf(sectionId, itemId, parts.slice(0, i).join('/')));
            }
            return chain;
        }
        // Estatus que de verdad rige a esta fila: el primero distinto de Habilitado de su cadena, de arriba hacia abajo (Habilitado si ninguno).
        function resolvedStatusOf(key) {
            const chain = statusKeyChain(key);
            for (let i = 0; i < chain.length; i += 1) {
                const entry = statusMap.get(chain[i]);
                if (entry && entry.status && entry.status !== DEFAULT_STATUS) return entry.status;
            }
            return DEFAULT_STATUS;
        }
        // { eff: key -> Estatus efectivo, counts: key -> [cuántas filas hay en cada Estatus (orden STATUS_ORDER), contando la fila misma y todo lo de abajo] }
        function getStatusView() {
            if (statusViewCache) return statusViewCache;
            const eff = new Map();
            const counts = new Map();
            // pending: ¿esta fila o algo de lo que tiene adentro cambió de Estatus desde lo último guardado? (se calcula aquí, en la misma pasada, para no
            // recorrer lo de abajo una vez por cada fila pintada).
            const pending = new Map();
            const visit = (key) => {
                if (counts.has(key)) return counts.get(key);
                const own = resolvedStatusOf(key);
                eff.set(key, own);
                const total = STATUS_ORDER.map(() => 0);
                total[STATUS_ORDER.indexOf(own)] += 1;
                counts.set(key, total);
                let changed = getNodeState(key).status !== getBaselineState(key).status;
                (statusChildrenMap.get(key) || []).forEach((childKey) => {
                    const childCounts = visit(childKey);
                    for (let i = 0; i < total.length; i += 1) total[i] += childCounts[i];
                    if (pending.get(childKey)) changed = true;
                });
                pending.set(key, changed);
                return total;
            };
            sectionsData.forEach((section) => visit(keyOf(section.id, null, null)));
            statusViewCache = { eff, counts, pending, sig: statusStructureSig() };
            return statusViewCache;
        }
        // Huella barata de la forma del árbol (cuántos cuelgan de cada nivel, en orden). El resumen de arriba recorre TODOS los nodos (decenas de miles), así que
        // redibujar solo para abrir o cerrar una flecha no debe volver a calcularlo: renderStatusTree() lo conserva mientras esta huella no cambie (y setNodeState /
        // applyBaseline / init lo tiran cuando cambia lo guardado). Solo mira cuántos hijos tiene cada nivel (no sus nombres): mover algo de un nivel a otro o
        // agregar o quitar nodos sí la cambia; reordenar hermanos no importa para los conteos. Sin esto, en el celular cada toque para entrar a un nivel esperaba el
        // recálculo completo.
        function statusStructureSig() {
            let hash = 5381;
            let total = 0;
            statusChildrenMap.forEach((children) => {
                hash = (Math.imul(hash, 33) ^ children.length) | 0;
                total += children.length;
            });
            hash = (Math.imul(hash, 33) ^ sectionsData.length) | 0;
            return `${statusChildrenMap.size}:${total}:${hash}`;
        }
        // Lo que muestra una fila: el Estatus único de ella y todo lo de abajo, o 'mixto' si hay varios.
        function nestedStatusSummary(key) {
            const counts = getStatusView().counts.get(key);
            if (!counts) return { status: resolvedStatusOf(key), counts: null, total: 1 };
            const present = STATUS_ORDER.filter((_, i) => counts[i] > 0);
            return { status: present.length === 1 ? present[0] : 'mixto', counts, total: counts.reduce((a, b) => a + b, 0) };
        }
        const NESTED_STATUS_NAME_KEYS = {
            habilitado: 'admin.masterTreeStatusHabilitadoMed',
            inhabilitado: 'admin.masterTreeStatusInhabilitado',
            construccion: 'admin.masterTreeStatusConstruccion',
            mejoras: 'admin.masterTreeStatusMejoras',
        };
        // «833 Inhabilitado · 5 Habilitado», de más a menos.
        function nestedStatusBreakdown(counts) {
            return STATUS_ORDER
                .map((status, i) => ({ status, n: counts[i] }))
                .filter((entry) => entry.n > 0)
                .sort((a, b) => b.n - a.n)
                .map((entry) => `${entry.n.toLocaleString()} ${t(NESTED_STATUS_NAME_KEYS[entry.status])}`)
                .join(' · ');
        }
        // ¿Hay algo sin guardar en esta fila o en lo de abajo? (Estatus propio contra lo último cargado/guardado.)
        function nestedStatusPending(key) {
            return getStatusView().pending.get(key) === true;
        }
        // Pone `value` en esta fila y en todo lo de abajo, y deja guardado lo mínimo para que el servidor resuelva EXACTAMENTE lo que la tabla muestra.
        function setNestedStatus(key, value) {
            const view = getStatusView();
            const subtree = new Set([key, ...collectDescendantStatusKeys(key)]);
            // 1) Lo que cada fila debe mostrar después del cambio.
            const want = new Map(view.eff);
            subtree.forEach((k) => want.set(k, value));
            // 2) Un nivel con Estatus propio distinto de Habilitado manda sobre todo lo de abajo; si lo de abajo ya no queda igual, ese nivel pasa a Habilitado
            //    (es el «Mixto») y cada hija conserva el Estatus que ya tenía. Se revisa de abajo hacia arriba; devuelve el Estatus común o null si hay varios.
            //    Al revés, un nivel de ARRIBA de la fila tocada cuyos hijos quedaron todos iguales toma ese Estatus («igual → ese»), para que no se quede en
            //    «Mixto» por contarse a sí mismo (solo los que están en el camino de lo tocado; el resto del árbol no se mueve).
            const ancestors = new Set();
            for (let a = statusParentMap.get(key); a; a = statusParentMap.get(a)) ancestors.add(a);
            const settle = (k) => {
                const kids = statusChildrenMap.get(k) || [];
                let own = want.get(k) || DEFAULT_STATUS;
                if (!kids.length) return own;
                const kidResults = kids.map(settle);
                const kidsStatus = kidResults.every((r) => r !== null && r === kidResults[0]) ? kidResults[0] : null;
                if (kidsStatus !== null && own !== kidsStatus && ancestors.has(k)) {
                    own = kidsStatus;
                    want.set(k, own);
                } else if (own !== DEFAULT_STATUS && kidsStatus !== own) {
                    own = DEFAULT_STATUS;
                    want.set(k, own);
                }
                return kidsStatus === own ? own : null;
            };
            sectionsData.forEach((section) => settle(keyOf(section.id, null, null)));
            // 3) De arriba hacia abajo, se escribe el Estatus propio solo donde lo que rige hoy no es lo que debe mostrarse; lo de abajo del nivel tocado se escribe
            //    siempre (como hacía «Aplicar a anidados»), para que ningún valor suelto viejo contradiga lo que se ve. Los Web/App de cada fila no se tocan.
            const write = (k) => {
                const target = want.get(k) || DEFAULT_STATUS;
                const current = getNodeState(k);
                const needs = subtree.has(k) ? current.status !== target : resolvedStatusOf(k) !== target;
                if (needs) setNodeState(k, { ...current, status: target });
                (statusChildrenMap.get(k) || []).forEach(write);
            };
            sectionsData.forEach((section) => write(keyOf(section.id, null, null)));
            statusViewCache = null;
        }
        // Una sola región «aria-live» para todo el árbol (renderStatusTree vacía el contenedor en cada cambio, así que no puede vivir dentro de él).
        let nestedStatusLive = null;
        function announceNestedStatus(message) {
            if (!nestedStatusLive) {
                nestedStatusLive = document.createElement('div');
                nestedStatusLive.className = 'perm-tree-sr-live';
                nestedStatusLive.setAttribute('role', 'status');
                nestedStatusLive.setAttribute('aria-live', 'polite');
                document.body.appendChild(nestedStatusLive);
            }
            nestedStatusLive.textContent = '';
            // Un instante después, para que el lector de pantalla note que el texto cambió aunque sea el mismo mensaje.
            window.setTimeout(() => { nestedStatusLive.textContent = message; }, 30);
        }
        function focusNestedStatusSelect(key) {
            // La App móvil (MobileTreeNav) dibuja este árbol fuera de pantalla y maneja su propio foco: ahí no se manda el foco al select escondido.
            if (!restoreFocusAfterStatusChange) return;
            const row = Array.from(treeRoot.querySelectorAll('[data-node-key]')).find((el) => el.dataset.nodeKey === key);
            const select = row && row.querySelector('select.perm-tree-mstatus-select');
            if (select) select.focus();
        }
        // Texto con {marcas} sacado de i18n: cada marca va en negritas (el texto lo escribe quien traduce; lo de las marcas es nombre de fila, número o Estatus).
        function appendMarkedText(el, template, values) {
            String(template).split(/(\{\w+\})/).forEach((part) => {
                const match = part.match(/^\{(\w+)\}$/);
                if (match && Object.prototype.hasOwnProperty.call(values, match[1])) {
                    const strong = document.createElement('strong');
                    strong.textContent = String(values[match[1]]);
                    el.appendChild(strong);
                } else if (part) {
                    el.appendChild(document.createTextNode(part));
                }
            });
        }
        // Pregunta antes de cambiar un nivel con cosas adentro: cuántos elementos son y cómo están hoy. Resuelve true si se confirma.
        function confirmNestedStatus(key, value) {
            return new Promise((resolve) => {
                const summary = nestedStatusSummary(key);
                const nestedCount = collectDescendantStatusKeys(key).length;
                const name = statusLabelMap.get(key) || resolveNodeLabel(...key.split('::').map((p) => p || null));
                const returnFocus = document.activeElement;
                const overlay = document.createElement('div');
                overlay.className = 'modal-overlay';
                const panel = document.createElement('div');
                panel.className = 'modal-panel perm-tree-nested-confirm';
                panel.style.maxWidth = '30rem';
                panel.setAttribute('role', 'dialog');
                panel.setAttribute('aria-modal', 'true');
                const titleEl = document.createElement('h3');
                titleEl.id = `perm-tree-nested-confirm-title-${Date.now()}`;
                titleEl.textContent = t('admin.masterTreeNestedConfirmTitle');
                panel.setAttribute('aria-labelledby', titleEl.id);
                const bodyEl = document.createElement('p');
                appendMarkedText(bodyEl, t('admin.masterTreeNestedConfirmBody', { status: '{status}', name: '{name}', count: '{count}' }), { status: t(`admin.masterTreeStatus${value.charAt(0).toUpperCase()}${value.slice(1)}`), name, count: nestedCount.toLocaleString() });
                const todayEl = document.createElement('p');
                todayEl.className = 'admin-hint';
                todayEl.textContent = t('admin.masterTreeNestedConfirmToday');
                const chips = document.createElement('div');
                chips.className = 'perm-tree-nested-chips';
                STATUS_ORDER.forEach((status, i) => {
                    const n = summary.counts ? summary.counts[i] : 0;
                    if (!n) return;
                    const chip = document.createElement('span');
                    chip.className = `perm-tree-nested-chip perm-tree-mstatus-select-${status}`;
                    chip.textContent = `${n.toLocaleString()} ${t(NESTED_STATUS_NAME_KEYS[status])}`;
                    chips.appendChild(chip);
                });
                const actions = document.createElement('div');
                actions.className = 'admin-form-actions';
                const goBtn = document.createElement('button');
                goBtn.type = 'button';
                goBtn.className = 'btn';
                goBtn.textContent = t('admin.masterTreeNestedConfirmGo', { count: nestedCount.toLocaleString() });
                const cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.className = 'btn btn-secondary';
                cancelBtn.textContent = t('admin.cancel');
                actions.append(goBtn, cancelBtn);
                panel.append(titleEl, bodyEl, todayEl, chips, actions);
                overlay.appendChild(panel);
                document.body.appendChild(overlay);
                const finish = (answer) => {
                    document.removeEventListener('keydown', onKey, true);
                    overlay.remove();
                    if (!answer && returnFocus && typeof returnFocus.focus === 'function' && document.contains(returnFocus)) returnFocus.focus();
                    resolve(answer);
                };
                function onKey(event) {
                    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); return; }
                    if (event.key === 'Tab') {
                        // Foco atrapado entre los dos botones mientras el aviso está abierto.
                        const order = [cancelBtn, goBtn];
                        const at = order.indexOf(document.activeElement);
                        event.preventDefault();
                        order[(at + (event.shiftKey ? order.length - 1 : 1)) % order.length].focus();
                    }
                }
                document.addEventListener('keydown', onKey, true);
                goBtn.addEventListener('click', () => finish(true));
                cancelBtn.addEventListener('click', () => finish(false));
                overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(false); });
                cancelBtn.focus();
            });
        }
        // Vuelve a pintar el árbol después de un cambio de Estatus (hecho o cancelado) y avisa en el contenedor con el evento «permtree-status-settled»: la App móvil
        // (MobileTreeNav) dibuja este árbol fuera de pantalla y, como el cambio puede esperar un aviso de confirmación, solo así sabe cuándo volver a leerlo.
        // En la Web nadie lo escucha.
        function settleNestedStatus(key, changed) {
            renderStatusTree();
            focusNestedStatusSelect(key);
            treeRoot.dispatchEvent(new CustomEvent('permtree-status-settled', { detail: { key, changed } }));
        }
        // El cambio de un select de Estatus en el árbol anidado: una fila sin nada adentro cambia directo; con algo adentro pregunta antes.
        async function requestNestedStatusChange(key, value) {
            const summary = nestedStatusSummary(key);
            // Ya está así (nivel uniforme con ese Estatus): no hay nada que cambiar; se vuelve a pintar para que el select no se quede en otro valor.
            if (summary.status === value) { settleNestedStatus(key, false); return; }
            const nestedCount = collectDescendantStatusKeys(key).length;
            if (nestedCount > 0 && !(await confirmNestedStatus(key, value))) { settleNestedStatus(key, false); return; }
            setNestedStatus(key, value);
            settleNestedStatus(key, true);
            const name = statusLabelMap.get(key) || '';
            announceNestedStatus(t('admin.masterTreeNestedAnnounce', { name, status: t(`admin.masterTreeStatus${value.charAt(0).toUpperCase()}${value.slice(1)}`), count: String(nestedCount) }));
        }
        // El select de Estatus de una fila en el árbol anidado, con la barrita y el conteo cuando lo de abajo es «Mixto».
        function buildNestedStatusControl(key) {
            const summary = nestedStatusSummary(key);
            const mixed = summary.status === 'mixto';
            const detail = summary.counts ? nestedStatusBreakdown(summary.counts) : '';
            const wrap = document.createElement('div');
            wrap.className = 'perm-tree-mstatus-nested';
            const select = document.createElement('select');
            select.disabled = readOnly || !!grantMode || !canControl('status');
            if (mixed) {
                const mixOption = document.createElement('option');
                mixOption.value = 'mixto';
                mixOption.textContent = t('admin.masterTreeStatusMixto');
                mixOption.className = 'perm-tree-mstatus-select-mixto';
                // Solo se muestra: no se puede elegir (para dejar todo igual se elige uno de los cuatro).
                mixOption.disabled = true;
                select.appendChild(mixOption);
            }
            STATUS_OPTIONS.forEach((opt) => {
                const optionEl = document.createElement('option');
                optionEl.value = opt.value;
                optionEl.textContent = t(opt.labelKey);
                optionEl.className = `perm-tree-mstatus-select-${opt.value}`;
                select.appendChild(optionEl);
            });
            select.value = summary.status;
            select.className = `perm-tree-mstatus-select perm-tree-mstatus-select-${summary.status}`;
            const label = statusLabelMap.get(key) || '';
            select.title = mixed ? t('admin.masterTreeNestedMixTitle', { detail }) : t(STATUS_OPTIONS.find((opt) => opt.value === summary.status).labelKey);
            select.setAttribute('aria-label', `${t('admin.masterTreeColStatus')}: ${label}${mixed ? ` — ${t('admin.masterTreeStatusMixto')} (${detail})` : ''}`);
            select.setAttribute('data-help-key', 'masterTreeStatusNested');
            select.addEventListener('change', () => { requestNestedStatusChange(key, select.value); });
            if (!readOnly && nestedStatusPending(key)) {
                const dot = document.createElement('span');
                dot.className = 'perm-tree-mstatus-pending-dot';
                dot.title = t('admin.masterTreeNestedPending');
                wrap.appendChild(dot);
            }
            wrap.appendChild(select);
            if (mixed && summary.counts) {
                const bar = document.createElement('div');
                bar.className = 'perm-tree-mstatus-mixbar';
                bar.setAttribute('aria-hidden', 'true');
                STATUS_ORDER.forEach((status, i) => {
                    if (!summary.counts[i]) return;
                    const seg = document.createElement('i');
                    seg.className = `perm-tree-mstatus-mixseg perm-tree-mstatus-mixseg-${status}`;
                    seg.style.flexGrow = String(summary.counts[i]);
                    bar.appendChild(seg);
                });
                const caption = document.createElement('div');
                caption.className = 'perm-tree-mstatus-mixcap';
                caption.textContent = detail;
                wrap.append(bar, caption);
            }
            return wrap;
        }
        // Rebuilds baselineMap from a rows list in the exact same shape/
        // filtering as the statusMap population in init() below -- called
        // there for the initial load, and again by Admin-ArbolMaestro.js
        // right after a successful save (with the server's fresh rows) so
        // pending-added/pending-removed highlights clear the moment
        // there's nothing left unsaved.
        function applyBaseline(rows) {
            statusViewCache = null; // lo «sin guardar» del Estatus anidado se calcula contra esto
            baselineMap = new Map();
            (rows || []).forEach((s) => {
                if (!s) return;
                const status = s.status || DEFAULT_STATUS;
                const webEnabled = s.webEnabled !== false;
                const appEnabled = s.appEnabled === true;
                if (status === DEFAULT_STATUS && webEnabled && !appEnabled) return;
                baselineMap.set(keyOf(s.sectionId, s.itemId, s.submenuId), { status, webEnabled, appEnabled });
            });
        }

        // The one colored "badge select" per row -- still a real,
        // keyboard-operable <select>, just re-skinned per its own current
        // value (see the perm-tree-mstatus-select-<status> CSS classes,
        // applied to each <option> too so the OPEN native dropdown list
        // shows each choice in its own color, not just the closed box)
        // instead of the browser's bare default look.
        function buildStatusBadgeSelect(key) {
            const select = document.createElement('select');
            // grantMode 'giro' never edits Árbol Maestro's own Estatus --
            // this badge is read-only reference here, regardless of the
            // (separately false) readOnly option.
            select.disabled = readOnly || !!grantMode || !canControl('status');
            STATUS_OPTIONS.forEach((opt) => {
                const optionEl = document.createElement('option');
                optionEl.value = opt.value;
                optionEl.textContent = t(opt.labelKey);
                optionEl.className = `perm-tree-mstatus-select-${opt.value}`;
                select.appendChild(optionEl);
            });
            const state = getNodeState(key);
            select.value = state.status;
            select.className = `perm-tree-mstatus-select perm-tree-mstatus-select-${state.status}`;
            // Always the full, un-abbreviated name -- most useful exactly
            // when applyStatusAbbreviations has stepped this all the way
            // down to a bare symbol with no visible word left at all.
            select.title = t(STATUS_OPTIONS.find((opt) => opt.value === state.status).labelKey);
            select.setAttribute('data-help-key', 'masterTreeStatus');
            select.addEventListener('change', () => {
                // Estatus is informational only for now -- confirmed with
                // the user: there's no real test/staging environment yet,
                // so nothing here forces Web/App off just because the
                // status isn't Habilitado (see buildPlatformCheckbox, which
                // no longer locks either checkbox off of this value).
                const next = { ...getNodeState(key), status: select.value };
                setNodeState(key, next);
                select.className = `perm-tree-mstatus-select perm-tree-mstatus-select-${select.value}`;
                select.title = t(STATUS_OPTIONS.find((opt) => opt.value === select.value).labelKey);
                renderStatusTree();
            });
            return select;
        }

        // Steps every Estatus <select> in the tree down through its own
        // ladder (STATUS_LADDER_KEYS) until its closed-box text fits --
        // same "measure, step down, stop once it fits" loop as the
        // sidebar's applySubmenuAbbreviations (Dashboard.js), just walking
        // a <select>'s options instead of a label span. Rewrites every
        // option together (not just the selected one) so the open
        // dropdown always matches the closed box, then re-checks from step
        // 0 each call so widening the tree steps back UP again too, not
        // just ever downward. Called after every render and on resize.
        //
        // Can't use select.scrollWidth > select.clientWidth the way the
        // sidebar's plain <span> ladder does -- a native <select>'s closed
        // box doesn't reliably report its own text overflow that way (its
        // displayed value isn't laid out as an ordinary text node), which
        // is exactly why the ladder never stepped down in practice and only
        // CSS ellipsis on the untouched full text ever kicked in, wasting
        // the column's width and squeezing the label next to it. Measuring
        // the candidate text on an offscreen canvas against the select's
        // own CSS max-width (fixed, not dependent on the browser's own
        // select-box quirks) sidesteps that entirely.
        let statusMeasureCtx = null;
        function measureTextWidth(text, font) {
            if (!statusMeasureCtx) statusMeasureCtx = document.createElement('canvas').getContext('2d');
            statusMeasureCtx.font = font;
            return statusMeasureCtx.measureText(text).width;
        }
        // Estatus used to step down once the SELECT's own box got too
        // small -- but that box is now a fixed alignment column (matching
        // the header's Estatus column), so it never shrinks with the
        // window on its own anymore, and the ladder never had a reason to
        // engage: scroll ended up being the only thing that ever
        // happened. Measures the tree's actual REMAINING room instead --
        // total width minus the leading chevron/rollup allowance, the
        // label column (already sized to its own longest word), the
        // Web·App column, and gaps -- and steps every select down
        // together (they must all agree on one step, since they all share
        // one column width) until the widest CURRENTLY SELECTED status
        // text fits that remaining room, or there's no shorter step left
        // (icon-only) -- at which point whatever's still too wide is
        // exactly what .perm-tree's own overflow-x:auto is for.
        // El ancho que de verdad necesita la caja CERRADA de un Estatus con ese texto (texto + relleno + borde + la flecha del navegador): se mide con un <select> de prueba escondido en lugar de
        // sumar «texto + 38 px» a ojo, que dejaba «Habilitado para servic…» cortado con «…» (regla de todo el sistema, Daniel 2026-11-19: si no cabe se abrevia, no se corta).
        const statusProbeWidths = new Map();
        function probeStatusSelectWidth(text) {
            const key = `${getComputedStyle(treeRoot).fontFamily}|${getComputedStyle(document.documentElement).fontSize}|${text}`;
            if (statusProbeWidths.has(key)) return statusProbeWidths.get(key);
            const probe = document.createElement('select');
            probe.className = 'perm-tree-mstatus-select';
            probe.setAttribute('aria-hidden', 'true');
            probe.tabIndex = -1;
            probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;max-width:none;width:auto;';
            const optionEl = document.createElement('option');
            optionEl.textContent = text;
            probe.appendChild(optionEl);
            treeRoot.appendChild(probe);
            const width = probe.getBoundingClientRect().width;
            probe.remove();
            if (width > 0) statusProbeWidths.set(key, width);
            return width;
        }
        function applyStatusAbbreviations() {
            const selects = Array.from(treeRoot.querySelectorAll('select.perm-tree-mstatus-select'));
            if (!selects.length) return;
            const font = getComputedStyle(selects[0]).font;
            const ladders = STATUS_OPTIONS.map((opt) => STATUS_LADDER_KEYS[opt.value]);
            const maxSteps = Math.max(...ladders.map((ladder) => ladder.length));

            const rootFontPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
            const labelColWidth = parseFloat(getComputedStyle(treeRoot).getPropertyValue('--perm-tree-label-col-width')) || 0;
            // No leading allowance -- the header's own spacer is 0 now (see
            // alignLabelColumnWidth) -- + the label column + the fixed
            // 13rem Web·App column + the Navegar icon column (~2.2rem,
            // fixed -- an icon button never needs its own abbreviation
            // step) + the "aplicar a anidados" icon column (~1.4rem, same
            // reasoning) + ~3rem of slack for gaps/padding/the select's own
            // native dropdown arrow -- everything Estatus always shares its
            // line with.
            const fixedNeighbors = labelColWidth + (13 * rootFontPx) + (2.2 * rootFontPx) + ((nestedStatusStyle ? 0 : 1.4) * rootFontPx) + (3 * rootFontPx) + (giroBlockWidthRem() * rootFontPx);
            const available = Math.max(treeRoot.clientWidth - fixedNeighbors, 0);

            let step = 0;
            let widestAtStep = 0;
            for (;;) {
                widestAtStep = 0;
                selects.forEach((select) => {
                    Array.from(select.options).forEach((optionEl, i) => {
                        // Por el valor de la opción, no por su lugar: un nivel «Mixto» trae una opción más al principio.
                        const ladder = STATUS_LADDER_KEYS[optionEl.value] || ladders[i];
                        optionEl.textContent = t(ladder[Math.min(step, ladder.length - 1)]);
                    });
                    const selectedText = select.options[select.selectedIndex].textContent;
                    const width = measureTextWidth(selectedText, font);
                    if (width > widestAtStep) widestAtStep = width;
                });
                if (widestAtStep <= available) break;
                if (step + 1 >= maxSteps) break;
                step += 1;
            }
            // Shared column width -- the select's own CSS width just
            // follows whatever this step actually needs (plus its own
            // padding/arrow), instead of a fixed 9.5rem disconnected from
            // what's actually showing.
            let widestBox = 0;
            const seenTexts = new Set();
            selects.forEach((select) => {
                const selectedText = select.options[select.selectedIndex].textContent;
                if (seenTexts.has(selectedText)) return;
                seenTexts.add(selectedText);
                widestBox = Math.max(widestBox, probeStatusSelectWidth(selectedText));
            });
            treeRoot.style.setProperty('--perm-tree-status-col-width', `${Math.ceil(widestBox > 0 ? widestBox : widestAtStep + 38) + 2}px`);
        }

        // Sets --perm-tree-label-col-width (read by .perm-tree-mstatus-
        // label and .perm-tree-mstatus-header-label) to the widest
        // CURRENTLY VISIBLE row label's own natural width, measured on the
        // same canvas as the Estatus ladder above rather than by reading
        // DOM layout (avoids a measure-during-layout thrash across
        // potentially 40+ rows). Confirmed with the user: the label
        // column's floor is set by its own longest word, never an
        // arbitrary rem guess, and it shrinks back down the moment a
        // longer node collapses out of view. Re-run at the end of every
        // renderStatusTree() -- expand/collapse is the only thing that
        // changes which labels are "currently visible" to measure.
        // A row's own indentation (.perm-tree-depth-N's padding-left) PLUS
        // whatever combination of toggle/rollup-icons/drag-grip it has
        // before its label -- both vary by depth AND by which controls
        // that specific row happens to have -- used to just add straight
        // onto a SINGLE shared label-column width, so Estatus/Web·App/etc
        // drifted further right the deeper (and the more decorated) a row
        // was (a Columna nested under Tabla > Clasificación could land way
        // right of where the same controls sit on a Departamento row),
        // confirmed live once Vista Previa made it natural to actually
        // expand that deep. Fixed by measuring each label's OWN actual
        // rendered offset from its row's left edge (covers indentation AND
        // every preceding control, whatever the mix), then giving each
        // row an inline width so offset + width is the SAME total for
        // every row -- whichever row needs the most room sets that shared
        // total, then each row's own width is just that total minus its
        // own offset.
        function alignLabelColumnWidth() {
            const labels = treeRoot.querySelectorAll('.perm-tree-mstatus-label');
            if (!labels.length) return;
            const treeLeft = treeRoot.getBoundingClientRect().left;
            let maxRightEdge = 0;
            const measured = [];
            labels.forEach((label) => {
                const labelRect = label.getBoundingClientRect();
                const offsetLeft = labelRect.left - treeLeft;
                const font = getComputedStyle(label).font;
                // The count badge (see statusRow) sits right after the
                // label as its own sibling, with its own natural,
                // digit-count-dependent width -- "3" vs "2160" render at
                // very different widths even though both use the exact
                // same badge style. Reading its CURRENT (not yet
                // stretched) gap+width straight from the real layout --
                // rather than hardcoding the row's own flex `gap` in px,
                // which would go stale the moment the UI Scale setting
                // changes the root font size -- and folding it into this
                // row's own "content so far" is what keeps Clasificación/
                // Estatus/Web·App landing at the same x for every row
                // regardless of how many digits its own count happens to
                // have (confirmed live: "se ven sutilmente desalineadas"
                // once a shallow count like "3" sat next to rows with a
                // much longer one like "2160").
                const badge = label.nextElementSibling && label.nextElementSibling.classList.contains('perm-tree-mstatus-count-badge')
                    ? label.nextElementSibling : null;
                const trailing = badge ? badge.getBoundingClientRect().right - labelRect.right : 0;
                const rightEdge = offsetLeft + measureTextWidth(label.textContent, font) + trailing;
                if (rightEdge > maxRightEdge) maxRightEdge = rightEdge;
                measured.push({ label, offsetLeft, trailing });
            });
            // Small buffer so the longest row's own badge doesn't sit
            // flush against the next column's edge.
            const target = Math.ceil(maxRightEdge) + 8;
            // Every row's OWN cumulative width up to the end of its badge
            // (label + gap + count badge, see `trailing` above) is now the
            // SAME constant (target) regardless of its own leading content
            // (toggle+rollup+drag-handle, whatever it has) or its own
            // badge's digit count -- that's the whole point of giving each
            // one its OWN inline label width below. The header's OWN label
            // has a leading offset of its own too, though (its left padding
            // plus the flex `gap` landing right after its zero-width
            // spacer) -- exactly the same kind of thing a row's own
            // toggle/rollup/drag-handle produces -- so it needs the same
            // offsetLeft subtraction a row's label gets below, not the bare
            // `target`: giving the header's label the full `target` width
            // on top of its own nonzero leading offset made the header
            // that much WIDER than any row, pushing its columns measurably
            // right of the row's own (confirmed live: "columnas
            // desalineadas" / "el titulo no centrado").
            const headerLabel = treeRoot.querySelector('.perm-tree-mstatus-header-label');
            const headerOffsetLeft = headerLabel ? headerLabel.getBoundingClientRect().left - treeLeft : 0;
            treeRoot.style.setProperty('--perm-tree-label-col-width', `${Math.max(0, target - headerOffsetLeft)}px`);
            measured.forEach(({ label, offsetLeft, trailing }) => {
                label.style.width = `${Math.max(0, target - offsetLeft - trailing)}px`;
            });
        }

        // One dashed vertical guide per currently-expanded group row,
        // spanning from its own toggle down to its last currently-rendered
        // descendant, positioned at THIS row's own toggle -- never its
        // children's, deeper one, so it never crosses their own chevrons
        // (confirmed with the user: it belongs in the parent's own lane).
        // Deliberately a read-only, purely additive overlay computed from
        // real rendered positions (getBoundingClientRect, same technique
        // alignLabelColumnWidth already relies on) rather than any new DOM
        // nesting: it only ever ADDS new elements after the fact, never
        // touches/moves/re-parents an existing row, so it can't be the
        // thing that breaks anything else in here.
        function drawNestGuides() {
            treeRoot.querySelectorAll('.perm-tree-nest-guide').forEach((el) => el.remove());
            const rows = Array.from(treeRoot.querySelectorAll('.perm-tree-row'));
            if (!rows.length) return;
            const treeRect = treeRoot.getBoundingClientRect();
            const scrollLeft = treeRoot.scrollLeft;
            const scrollTop = treeRoot.scrollTop;
            const depthOf = (row) => {
                const cls = Array.from(row.classList).find((c) => c.startsWith('perm-tree-depth-'));
                return cls ? parseInt(cls.replace('perm-tree-depth-', ''), 10) : 0;
            };
            // Primero se LEE todo (posiciones de las filas y de sus anclas) y después se dibujan las líneas: intercalar lecturas con cada línea nueva obligaba al navegador a
            // recalcular el diseño una vez por línea (con ~350 filas abiertas tardaba ~17 s y con ~1 400, más de 2 minutos). Mismo resultado, un solo cálculo.
            const depths = rows.map(depthOf);
            const guides = [];
            rows.forEach((row, i) => {
                const toggle = row.querySelector('.perm-tree-toggle');
                if (!toggle || toggle.getAttribute('aria-expanded') !== 'true') return;
                const depth = depths[i];
                let lastChild = null;
                for (let j = i + 1; j < rows.length; j += 1) {
                    if (depths[j] <= depth) break;
                    lastChild = rows[j];
                }
                if (!lastChild) return;
                // Anchored to this row's OWN drag handle when it has one
                // (a level deeper always does too, whenever it's a real
                // reorderable Área/Apartado/Pantalla/Columna -- see dragCtx
                // in statusRow) -- its LEFT edge minus a small gap, not the
                // toggle's own center: confirmed live that centering on the
                // toggle put the guide right on top of the next level's own
                // drag handle (grip+toggle together are roughly as wide as
                // one whole depth's own indent step). Falls back to the
                // toggle when there's no grip (Departamento/'main' rows).
                const anchor = row.querySelector('.perm-tree-drag-handle') || toggle;
                const rowBottom = row.getBoundingClientRect().bottom;
                guides.push({
                    left: `${anchor.getBoundingClientRect().left - treeRect.left - 4 + scrollLeft}px`,
                    top: `${rowBottom - treeRect.top + scrollTop}px`,
                    height: `${lastChild.getBoundingClientRect().bottom - rowBottom}px`,
                });
            });
            guides.forEach((spec) => {
                const guide = document.createElement('div');
                guide.className = 'perm-tree-nest-guide';
                guide.style.left = spec.left;
                guide.style.top = spec.top;
                guide.style.height = spec.height;
                treeRoot.appendChild(guide);
            });
        }

        // Small monitor (Web) / phone (App) silhouette -- shared by the
        // platform checkbox and its read-only rollup summary below, so the
        // shape itself says which platform this is, not just position or
        // color. `mark` draws a checkmark/dash inside for the rollup only;
        // the checkbox itself carries no inner mark, its filled/outline
        // state already says checked/unchecked (see perm-tree-mstatus-
        // device-box:has(input:checked) in Admin.css).
        function devicePathFor(platform) {
            return platform === 'web'
                ? '<rect x="2" y="4" width="20" height="13" rx="1.5"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="17" x2="12" y2="20"/>'
                : '<rect x="6" y="2" width="12" height="20" rx="2.5"/>';
        }
        function deviceMarkFor(platform, state) {
            if (state === 'full') return platform === 'web' ? '<path d="M6 10l3 3 6-6"/>' : '<path d="M9 12.5l2 2 4-5"/>';
            if (state === 'partial') return platform === 'web' ? '<line x1="7" y1="10.5" x2="15" y2="10.5"/>' : '<line x1="8" y1="12" x2="16" y2="12"/>';
            return '';
        }
        function deviceIconSvg(platform, mark) {
            return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${devicePathFor(platform)}${mark || ''}</svg>`;
        }

        // Sistema Web / App Móvil -- simple availability checkboxes, not
        // their own status. Inhabilitado blocks both (revised 2026-09-29 --
        // was "Estatus is informational only", explicitly reversed: "ya no
        // queremos eso, bloquea en ambos" against Admin-ArbolMaestroSaaS.js's
        // own same-day fix). Construcción/Mejoras still don't lock -- a node
        // already live on Web that's now "en mejoras" still needs its own
        // Web switch usable during that work. The dependencies that stay are
        // App can't outrun Web (same rule the checkbox/grant tree above
        // enforces via computeAppToggle) and a node can't outrun its own
        // ancestors: once any Departamento/Área/Apartado above this one has
        // Web off, everything nested under it locks too (see ancestorLocked,
        // threaded down through renderStatusTree). Locking never erases
        // the stored value -- input.checked always reflects it as-is, so
        // turning the ancestor back on brings every locked descendant back
        // exactly as it was left (confirmed with the user: block, don't
        // wipe).
        function buildPlatformCheckbox(key, platform, ancestorLocked) {
            const wrap = document.createElement('label');
            wrap.className = `perm-tree-mstatus-badge perm-tree-mstatus-badge-${platform}`;
            const platformTag = document.createElement('span');
            platformTag.className = 'perm-tree-mstatus-platform';
            platformTag.textContent = t(platform === 'web' ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            const state = getNodeState(key);
            const locked = ancestorLocked || state.status === 'inhabilitado' || (platform === 'app' && !state.webEnabled);
            if (ancestorLocked) {
                // Explains WHY it's locked, not what the checkbox normally
                // does -- more useful here than the generic Modo ayuda
                // content below, so no data-help-key in this branch (falls
                // back to this title, name-only).
                wrap.title = t('admin.masterTreeLockedByAncestor');
            } else {
                wrap.setAttribute('data-help-key', platform === 'web' ? 'masterTreeWeb' : 'masterTreeApp');
            }
            const device = document.createElement('span');
            device.className = 'perm-tree-mstatus-device';
            // Pending-added (yellow) / pending-removed (gray) -- compares
            // against baselineMap (the last load/save), not against the
            // default state, so a checkbox that's always been on doesn't
            // light up just because it's checked. Purely visual, cleared
            // the moment setBaseline() runs again after a real save (see
            // applyBaseline above); never affects what actually gets sent
            // to the server.
            const checked = platform === 'web' ? state.webEnabled : state.appEnabled;
            const baseline = getBaselineState(key);
            const baselineChecked = platform === 'web' ? baseline.webEnabled : baseline.appEnabled;
            if (checked !== baselineChecked) {
                device.classList.add(`perm-tree-mstatus-device-pending-${checked ? 'added' : 'removed'}`);
            }
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = checked;
            input.disabled = readOnly || locked || !canControl('platform');
            input.addEventListener('change', () => {
                const next = { ...getNodeState(key) };
                if (platform === 'web') {
                    next.webEnabled = input.checked;
                    if (!input.checked) next.appEnabled = false; // App can't stay on once Web turns off
                } else {
                    next.appEnabled = input.checked;
                }
                setNodeState(key, next);
                renderStatusTree();
            });
            const box = document.createElement('span');
            box.className = 'perm-tree-mstatus-device-box';
            box.innerHTML = deviceIconSvg(platform, '');
            device.append(input, box);
            wrap.append(platformTag, device);
            return wrap;
        }

        // Copies THIS node's own current Web/App value onto every leaf
        // nested under it, one platform at a time -- same icon+function as
        // Nuestros Planes' cost tree (perm-tree-app-equalize-btn/bx-copy),
        // just split so Web and App can be pushed down independently since
        // they don't have to match. Deliberately one-directional: this is
        // the only thing that ever writes downward. A leaf checked by hand
        // never pushes back up -- computeRollup only ever *reads* the
        // leaves to summarize a group's state, it never sets anything.
        function applyNestedPlatform(leafKeys, key, platform) {
            const source = getNodeState(key);
            const value = platform === 'web' ? source.webEnabled : source.appEnabled;
            leafKeys.forEach((leafKey) => {
                const next = { ...getNodeState(leafKey) };
                if (platform === 'web') {
                    next.webEnabled = value;
                    if (!value) next.appEnabled = false;
                } else {
                    next.appEnabled = value;
                }
                setNodeState(leafKey, next);
            });
            renderStatusTree();
        }

        // Checkbox + its "apply to nested" button, side by side -- disabled
        // (never omitted) on a leaf row like "Inicio" (leafKeys not passed,
        // or passed empty) with nothing underneath to cascade to, same
        // "visible but disabled" convention as statusNestCell just above --
        // an empty cell on every leaf row read as a visual gap (confirmed
        // live, 2026-09-17: "visualmente no debe de haber espacios vacíos
        // entre filas").
        function buildPlatformGroup(key, platform, leafKeys, ancestorLocked) {
            const group = document.createElement('div');
            group.className = 'perm-tree-mstatus-platform-group';
            group.appendChild(buildPlatformCheckbox(key, platform, ancestorLocked));
            if (!readOnly) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'perm-tree-mstatus-nest-btn';
                btn.title = t(platform === 'web' ? 'admin.masterTreeApplyNestedWeb' : 'admin.masterTreeApplyNestedApp');
                btn.setAttribute('aria-label', btn.title);
                btn.setAttribute('data-help-key', 'masterTreeApplyNestedPlatform');
                btn.innerHTML = '<i class="bx bx-copy" aria-hidden="true"></i>';
                btn.disabled = !leafKeys || !leafKeys.length || !canControl('platform');
                btn.addEventListener('click', () => applyNestedPlatform(leafKeys, key, platform));
                group.appendChild(btn);
            }
            return group;
        }

        // ── «En Web» / «En App» como círculos (platformStyle 'markers') ───────────────────────────────────────────────────────────────────────
        // Mismo estilo de Otorgar Accesos: ✓ / celular = prendido, ⊕ / celular punteado = apagado, «−» = a medias, candado = bloqueado.
        // Tocar el círculo de una fila prende o apaga ESA fila y TODO lo anidado debajo (los botones de copiar Web/App ya no hacen falta); el círculo de un
        // nivel de arriba es el resumen de sus pantallas (hojas), no un valor propio. Un toque en «−» prende todo; el siguiente lo apaga.
        // Se conservan las reglas de siempre: apagar Web apaga App en esa fila, App necesita Web (en un nivel solo se prende en lo de abajo que ya tiene Web),
        // y un Estatus Inhabilitado bloquea (la fila y todo lo de abajo). Desaparece el candado por «un nivel de arriba tiene Web apagado»: ahora apagar
        // un nivel apaga todo lo de abajo, y se puede prender una pantalla suelta (el nivel de arriba queda en «−»).
        // Qué se guarda: cada nodo sigue con su propio {webEnabled, appEnabled} (el esquema no cambia); al tocar, los niveles de arriba se recalculan desde sus hojas
        // para que lo que se guarda diga lo mismo que el círculo (Web de un nivel = alguna hoja con Web; App = alguna hoja con Web y App).
        const MARKER_ICONS = {
            check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
            plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
            minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12h12"/></svg>',
            phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/></svg>',
            lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
        };
        // La primera clave, de esta hacia arriba, cuyo Estatus es Inhabilitado (null si ninguna): esa fila y todo lo de abajo quedan bloqueados.
        function statusLockedKey(key) {
            for (let k = key; k; k = statusParentMap.get(k)) {
                if (getNodeState(k).status === 'inhabilitado') return k;
            }
            return null;
        }
        // Las pantallas (hojas) que este círculo gobierna: las de esta fila hacia abajo, sin las bloqueadas por Estatus.
        function markerLeaves(key) {
            const all = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
            return all.filter((k) => !statusLockedKey(k));
        }
        // { s: 'on' | 'off' | 'mix' | 'lock', why, group, targets } -- targets son las hojas que el toque cambia (en App, solo las que ya tienen Web).
        function platformMarkerInfo(key, platform) {
            const group = hasStatusChildren(key);
            if (statusLockedKey(key)) return { s: 'lock', why: 'status', group, targets: [] };
            const leaves = markerLeaves(key);
            const targets = platform === 'app' ? leaves.filter((k) => getNodeState(k).webEnabled) : leaves;
            if (!targets.length) return { s: 'lock', why: leaves.length ? 'noWeb' : 'statusBelow', group, targets };
            const on = targets.filter((k) => {
                const state = getNodeState(k);
                return platform === 'web' ? state.webEnabled : state.appEnabled;
            }).length;
            return { s: on === targets.length ? 'on' : (on === 0 ? 'off' : 'mix'), why: null, group, targets };
        }
        // Lo cambiado sin guardar en esta fila y todo lo de abajo, contra baselineMap: cuántos se prenden y cuántos se apagan.
        function platformMarkerPending(key, platform) {
            let adds = 0;
            let dels = 0;
            [key].concat(collectDescendantStatusKeys(key)).forEach((k) => {
                const now = getNodeState(k);
                const was = getBaselineState(k);
                const a = platform === 'web' ? now.webEnabled : now.appEnabled;
                const b = platform === 'web' ? was.webEnabled : was.appEnabled;
                if (a && !b) adds += 1;
                else if (!a && b) dels += 1;
            });
            return { adds, dels };
        }
        // Los niveles de arriba de `key` se recalculan desde sus hojas (ver el comentario de arriba). Un nivel Inhabilitado no se toca.
        function reconcileMarkerAncestors(key) {
            for (let k = statusParentMap.get(key); k; k = statusParentMap.get(k)) {
                if (statusLockedKey(k)) continue;
                const leaves = markerLeaves(k);
                if (!leaves.length) continue;
                const anyWeb = leaves.some((l) => getNodeState(l).webEnabled);
                const anyApp = anyWeb && leaves.some((l) => {
                    const state = getNodeState(l);
                    return state.webEnabled && state.appEnabled;
                });
                const current = getNodeState(k);
                if (current.webEnabled !== anyWeb || current.appEnabled !== anyApp) setNodeState(k, { ...current, webEnabled: anyWeb, appEnabled: anyApp });
            }
        }
        function toggleMarkerPlatform(key, platform) {
            const info = platformMarkerInfo(key, platform);
            if (info.s === 'lock') return;
            const value = info.s !== 'on'; // apagado o a medias: prende todo; prendido: apaga todo
            [key].concat(collectDescendantStatusKeys(key)).filter((k) => !statusLockedKey(k)).forEach((k) => {
                const current = getNodeState(k);
                const next = { ...current };
                if (platform === 'web') {
                    next.webEnabled = value;
                    if (!value) next.appEnabled = false; // App no puede quedarse prendida sin Web
                } else if (!value) {
                    next.appEnabled = false;
                } else if (current.webEnabled) {
                    next.appEnabled = true; // App solo se prende donde Web ya está prendido
                }
                setNodeState(k, next);
            });
            reconcileMarkerAncestors(key);
            renderStatusTree();
        }
        function buildPlatformMarker(key, platform) {
            const info = platformMarkerInfo(key, platform);
            const platformName = t(platform === 'web' ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            const params = { platform: platformName };
            let title;
            if (info.s === 'lock') {
                if (info.why === 'status') title = t('admin.masterTreePfLockStatus', params);
                else if (info.why === 'statusBelow') title = t('admin.masterTreePfLockAllStatus');
                else title = t(info.group ? 'admin.masterTreePfLockNoWebGroup' : 'admin.masterTreePfLockNoWeb');
            } else if (info.s === 'mix') {
                title = t('admin.masterTreePfMix', params);
            } else {
                title = t(`admin.masterTreePf${info.s === 'on' ? 'On' : 'Off'}${info.group ? 'Group' : 'Leaf'}`, params);
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `perm-tree-pf-mk perm-tree-pf-mk-${info.s}`;
            if (info.s !== 'lock') {
                const { adds, dels } = platformMarkerPending(key, platform);
                if (adds && dels) { btn.classList.add('perm-tree-pf-pend-mixed'); title += t('admin.masterTreePfPendMix'); }
                else if (adds) { btn.classList.add('perm-tree-pf-pend-added'); title += t('admin.masterTreePfPendAdd'); }
                else if (dels) { btn.classList.add('perm-tree-pf-pend-removed'); title += t('admin.masterTreePfPendDel'); }
            }
            let icon;
            if (info.s === 'lock') icon = MARKER_ICONS.lock;
            else if (info.s === 'mix') icon = MARKER_ICONS.minus;
            else if (platform === 'web') icon = info.s === 'on' ? MARKER_ICONS.check : MARKER_ICONS.plus;
            else icon = MARKER_ICONS.phone;
            btn.innerHTML = icon;
            btn.title = title;
            btn.setAttribute('aria-label', title);
            btn.setAttribute('role', 'checkbox');
            btn.setAttribute('aria-checked', info.s === 'on' ? 'true' : (info.s === 'mix' ? 'mixed' : 'false'));
            btn.setAttribute('data-help-key', platform === 'web' ? 'masterTreeWebMarker' : 'masterTreeAppMarker');
            btn.setAttribute('data-pf-platform', platform);
            btn.setAttribute('data-pf-key', key);
            btn.disabled = readOnly || info.s === 'lock' || !canControl('platform');
            btn.addEventListener('click', () => toggleMarkerPlatform(key, platform));
            return btn;
        }
        // Las dos columnas de la fila (En Web, En App), listas para la celda de plataformas.
        function buildPlatformMarkers(key) {
            return ['web', 'app'].map((platform) => {
                const col = document.createElement('div');
                col.className = `perm-tree-pf-col perm-tree-pf-col-${platform}`;
                col.appendChild(buildPlatformMarker(key, platform));
                return col;
            });
        }

        // ── Columnas de GIROS (opción giroColumns; pieza G, Daniel 2026-12-09, «Sí a las recomendaciones») ────────────────────────────────────
        // Solo el Árbol Maestro la pide. Entre Estatus y «En Web» aparece un bloque con una columna por giro ACTIVO: un círculo en cada acceso (hoja) que dice si ese giro lo trae y, en
        // Departamento, Área, Apartado, Pantalla..., el resumen de lo que hay debajo (✓ todo, − una parte, vacío nada); tocar uno de esos ofrece «Marcar todo lo de abajo» o «Quitar todo lo de abajo».
        // La pertenencia NO es un dato nuevo: vive en sector_grants (la misma que el árbol «Accesos Globales» del giro), así que las hojas son las MISMAS de ese árbol (los nodos sin hijos de
        // statusChildrenMap: niveles de cada columna y botón, iconos, pantallas sin nada adentro) y las llaves de App (#app) se conservan junto a su hoja. Un acceso Inhabilitado no cuenta en los
        // resúmenes ni en «sin giro» (se puede marcar suelto, no con «todo lo de abajo»); el Estatus del Maestro sigue mandando: marcado pero no habilitado se ve punteado y no se entrega.
        // giroColumns = { giros: [{ id, name, icon }], keys: { [id]: ['sección::área::ruta', ...] }, editable, storageKey, onChange(resumen) }
        let giroState = null;
        const GIRO_CELL_REM = 2.4; // ancho de la columna de cada giro, igual en el encabezado y en cada fila
        const GIRO_WINDOW_MAX = 5; // giros que se ven a la vez; con más, el bloque se desplaza por dentro (flechas) y el encabezado queda fijo
        const GIRO_COLLAPSED_REM = 2.2;
        const GIRO_LEVEL_IDS = new Set(ALL_COLUMN_STATUS_LEVELS.map((level) => level.id));
        function initGiroState(options) {
            const giros = ((options && options.giros) || []).filter((giro) => giro && giro.id != null);
            if (!giros.length) { giroState = null; return; }
            const sets = new Map();
            const baseline = new Map();
            giros.forEach((giro) => {
                const keys = (options.keys && options.keys[giro.id]) || [];
                sets.set(giro.id, new Set(keys));
                baseline.set(giro.id, new Set(keys));
            });
            let collapsed = false;
            try { collapsed = !!(options.storageKey && window.localStorage.getItem(options.storageKey) === '1'); } catch { /* sin almacenamiento: queda abierto */ }
            giroState = {
                giros, sets, baseline, collapsed, offset: 0, rollup: null, arrows: [],
                editable: options.editable !== false && !readOnly,
                storageKey: options.storageKey || null,
                onChange: typeof options.onChange === 'function' ? options.onChange : null,
                view: { onlyGiroId: null, unassigned: false },
            };
        }
        // Lo sintético del Maestro (Empresa > Sucursal > Centro de Costos) no es un acceso que se entregue: no lleva círculos.
        function giroApplies(key) { return !key.startsWith('org-empresa::'); }
        // Una columna, un botón o un icono con «notificar»: sus hijos son solo niveles; tocar su círculo marca o quita todos de un solo toque (como el semáforo del árbol del giro).
        function isGiroLevelParent(key) {
            const kids = statusChildrenMap.get(key) || [];
            return kids.length > 0 && kids.every((childKey) => GIRO_LEVEL_IDS.has(childKey.split('/').pop()));
        }
        function giroBlockWidthRem() {
            if (!giroState) return 0;
            return giroState.collapsed ? GIRO_COLLAPSED_REM : Math.min(giroState.giros.length, GIRO_WINDOW_MAX) * GIRO_CELL_REM;
        }
        // Una pasada por todo el árbol (en cada render) que deja, por fila y por giro, [con giro (cuentan), con giro (todas), por marcar, por quitar] y por fila: cuántas hojas cuentan y cuántas no
        // tienen ningún giro. Así pintar cada círculo es leer un número, sin recorrer lo de abajo una vez por fila.
        function rebuildGiroRollup() {
            if (!giroState) return;
            const eff = getStatusView().eff;
            const giros = giroState.giros;
            const sets = giros.map((giro) => giroState.sets.get(giro.id));
            const bases = giros.map((giro) => giroState.baseline.get(giro.id));
            const total = new Map();
            const unassigned = new Map();
            const per = giros.map(() => new Map());
            const visit = (key) => {
                const kids = statusChildrenMap.get(key) || [];
                const out = { t: 0, u: 0, acc: giros.map(() => [0, 0, 0, 0]) };
                if (!kids.length) {
                    const counts = eff.get(key) !== 'inhabilitado';
                    let any = false;
                    for (let i = 0; i < giros.length; i += 1) {
                        const has = sets[i].has(key);
                        const was = bases[i].has(key);
                        if (has) { any = true; out.acc[i][1] = 1; if (counts) out.acc[i][0] = 1; }
                        if (has && !was) out.acc[i][2] = 1;
                        if (!has && was) out.acc[i][3] = 1;
                    }
                    if (counts) { out.t = 1; if (!any) out.u = 1; }
                } else {
                    kids.forEach((childKey) => {
                        const child = visit(childKey);
                        out.t += child.t;
                        out.u += child.u;
                        for (let i = 0; i < giros.length; i += 1) for (let j = 0; j < 4; j += 1) out.acc[i][j] += child.acc[i][j];
                    });
                }
                total.set(key, out.t);
                unassigned.set(key, out.u);
                for (let i = 0; i < giros.length; i += 1) per[i].set(key, out.acc[i]);
                return out;
            };
            let unassignedTotal = 0;
            sectionsData.forEach((section) => {
                const sectionKey = keyOf(section.id, null, null);
                if (giroApplies(sectionKey)) unassignedTotal += visit(sectionKey).u;
            });
            giroState.rollup = { total, unassigned, per, unassignedTotal };
            if (giroState.onChange) giroState.onChange(giroSummary());
        }
        function giroChangedIds() {
            if (!giroState) return [];
            return giroState.giros.filter((giro) => {
                const now = giroState.sets.get(giro.id);
                const was = giroState.baseline.get(giro.id);
                return now.size !== was.size || Array.from(now).some((k) => !was.has(k));
            }).map((giro) => giro.id);
        }
        function giroSummary() {
            return { unassigned: giroState && giroState.rollup ? giroState.rollup.unassignedTotal : 0, changedGiros: giroChangedIds().length, collapsed: !!(giroState && giroState.collapsed) };
        }
        // Qué dice el círculo de ese giro en esa fila: s = 'on' | 'off' | 'mix' | 'lock', y los conteos de lo de abajo.
        function giroCellInfo(key, i) {
            const rollup = giroState.rollup;
            const acc = (rollup && rollup.per[i].get(key)) || [0, 0, 0, 0];
            const total = (rollup && rollup.total.get(key)) || 0;
            const group = hasStatusChildren(key);
            const info = { group, total, done: acc[0], any: acc[1], adds: acc[2], dels: acc[3], s: 'off' };
            if (!group) {
                info.s = acc[1] > 0 ? 'on' : 'off';
                info.status = getStatusView().eff.get(key) || DEFAULT_STATUS;
            } else if (!total) {
                info.s = acc[1] > 0 ? 'mix' : 'lock';
            } else if (acc[0] === total) {
                info.s = 'on';
            } else {
                info.s = acc[0] > 0 || acc[1] > 0 ? 'mix' : 'off';
            }
            return info;
        }
        function giroViewHides(key) {
            if (!giroState || !giroState.rollup) return false;
            const { view, rollup, giros } = giroState;
            if (!rollup.total.has(key)) return false; // una llave que el árbol no conoce (contenedor sin fila propia) no se esconde: sus hijas se filtran solas
            if (view.onlyGiroId != null) {
                const i = giros.findIndex((giro) => giro.id === view.onlyGiroId);
                return i >= 0 ? !((rollup.per[i].get(key) || [0, 0])[1] > 0) : false;
            }
            if (view.unassigned) return !(rollup.unassigned.get(key) > 0);
            return false;
        }
        // ¿Esta fila no se pinta? Reorden Personalizado deja solo lo que el giro ya usa; las vistas de giros («Ver solo el giro», «sin giro») dejan solo lo que toca. Mismo lugar, mismo mecanismo.
        function rowFilteredOut(key) {
            if (grantOrderMode) return !subtreeHasGrant(key);
            return giroViewHides(key);
        }
        function notifyGiroChange() {
            renderStatusTree();
        }
        // Abre los Departamentos, Áreas y Apartados (sin dibujar): el detalle de cada pantalla (columnas, botones, iconos) se queda cerrado.
        function expandToApartados() {
            sectionsData.forEach((section) => {
                expandedSections.add(section.id);
                expandedItems.add(`general::${section.id}`);
                expandedItems.add(`nav-icons::${section.id}`);
                section.items.forEach((item) => {
                    expandedItems.add(`${section.id}::${item.id}`);
                    (item.submenu || []).forEach((sm) => expandedItems.add(`${section.id}::${item.id}::${sm.id}`));
                });
            });
        }
        // Marca o quita hojas en la columna de un giro. Al quitar una rama también se van las llaves sueltas de adentro que no son hoja (la tupla de la pantalla, los «solo ver»); al marcarla no se agrega
        // lo Inhabilitado (se puede marcar suelto, no con «todo lo de abajo»). Devuelve cuántos Inhabilitados se dejaron sin marcar.
        function setGiroLeaves(i, rootKey, leaves, turnOn, fromGroup) {
            const set = giroState.sets.get(giroState.giros[i].id);
            const eff = getStatusView().eff;
            let skipped = 0;
            leaves.forEach((leaf) => {
                if (turnOn) {
                    if (fromGroup && eff.get(leaf) === 'inhabilitado') { skipped += 1; return; }
                    set.add(leaf);
                } else {
                    set.delete(leaf);
                    set.delete(leaf + APP_SUFFIX);
                }
            });
            if (!turnOn && fromGroup) {
                const nodes = new Set([rootKey, ...collectDescendantStatusKeys(rootKey)]);
                Array.from(set).forEach((k) => {
                    const base = k.endsWith(APP_SUFFIX) ? k.slice(0, -APP_SUFFIX.length) : k;
                    if (nodes.has(base) || (base.endsWith('/solo-ver') && nodes.has(base.slice(0, -'/solo-ver'.length)))) set.delete(k);
                });
            }
            return skipped;
        }
        function applyGiroToggle(i, key, turnOn, fromGroup) {
            const leaves = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
            const skipped = setGiroLeaves(i, key, leaves, turnOn, fromGroup);
            notifyGiroChange();
            if (skipped) showGiroToast(t('admin.giroColSkippedOff', { count: String(skipped) }));
        }
        let giroMenuEl = null;
        let giroMenuCleanup = null;
        function closeGiroMenu() {
            if (giroMenuEl) giroMenuEl.remove();
            giroMenuEl = null;
            if (giroMenuCleanup) giroMenuCleanup();
            giroMenuCleanup = null;
        }
        // «Marcar todo lo de abajo» / «Quitar todo lo de abajo» de un Departamento, Área, Apartado, Pantalla o grupo, para ese giro.
        function openGiroMenu(anchor, i, key) {
            closeGiroMenu();
            const giro = giroState.giros[i];
            const info = giroCellInfo(key, i);
            const menu = document.createElement('div');
            menu.className = 'perm-tree-giro-menu';
            menu.setAttribute('role', 'menu');
            const title = document.createElement('div');
            title.className = 'perm-tree-giro-menu-title';
            title.textContent = giro.name;
            menu.appendChild(title);
            const addOption = (labelKey, countKey, count, turnOn) => {
                const option = document.createElement('button');
                option.type = 'button';
                option.className = 'perm-tree-giro-menu-option';
                option.setAttribute('role', 'menuitem');
                option.disabled = count <= 0;
                const label = document.createElement('span');
                label.textContent = t(labelKey);
                const hint = document.createElement('small');
                hint.textContent = t(countKey, { count: String(count) });
                option.append(label, hint);
                option.addEventListener('click', () => { closeGiroMenu(); applyGiroToggle(i, key, turnOn, true); });
                menu.appendChild(option);
            };
            addOption('admin.giroColMenuMark', 'admin.giroColMenuMarkCount', Math.max(0, info.total - info.done), true);
            addOption('admin.giroColMenuClear', 'admin.giroColMenuClearCount', info.any, false);
            document.body.appendChild(menu);
            const rect = anchor.getBoundingClientRect();
            const width = menu.offsetWidth;
            menu.style.left = `${Math.max(8, Math.min(rect.left + (rect.width / 2) - (width / 2), window.innerWidth - width - 8))}px`;
            const below = rect.bottom + 6;
            menu.style.top = `${below + menu.offsetHeight > window.innerHeight - 8 ? Math.max(8, rect.top - menu.offsetHeight - 6) : below}px`;
            giroMenuEl = menu;
            const onOutside = (event) => { if (!menu.contains(event.target)) closeGiroMenu(); };
            const onKey = (event) => { if (event.key === 'Escape') closeGiroMenu(); };
            // el clic que abrió el menú todavía está subiendo: se escucha desde el siguiente turno
            const timer = setTimeout(() => document.addEventListener('mousedown', onOutside, true), 0);
            document.addEventListener('keydown', onKey, true);
            window.addEventListener('scroll', closeGiroMenu, true);
            giroMenuCleanup = () => {
                clearTimeout(timer);
                document.removeEventListener('mousedown', onOutside, true);
                document.removeEventListener('keydown', onKey, true);
                window.removeEventListener('scroll', closeGiroMenu, true);
            };
            const first = menu.querySelector('button:not(:disabled)');
            if (first) first.focus();
        }
        function onGiroDotClick(btn, i, key) {
            if (!giroState.editable) return;
            if (!hasStatusChildren(key)) {
                applyGiroToggle(i, key, !giroState.sets.get(giroState.giros[i].id).has(key), false);
                return;
            }
            if (isGiroLevelParent(key)) {
                applyGiroToggle(i, key, giroCellInfo(key, i).s !== 'on', true);
                return;
            }
            openGiroMenu(btn, i, key);
        }
        function buildGiroDot(key, i) {
            const giro = giroState.giros[i];
            const info = giroCellInfo(key, i);
            const params = { giro: giro.name, done: String(info.done), total: String(info.total), count: String(info.total) };
            let title;
            if (!info.group) title = t(info.s === 'on' ? 'admin.giroColLeafOn' : 'admin.giroColLeafOff', params);
            else if (info.s === 'lock') title = t('admin.giroColLock', params);
            else if (info.s === 'on') title = t('admin.giroColGroupOn', params);
            else if (info.s === 'mix') title = t(isGiroLevelParent(key) ? 'admin.giroColGroupMixDirect' : 'admin.giroColGroupMix', params);
            else title = t('admin.giroColGroupOff', params);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `perm-tree-pf-mk perm-tree-pf-mk-${info.s} perm-tree-giro-dot`;
            if (!info.group && info.status && info.status !== DEFAULT_STATUS) {
                btn.classList.add('perm-tree-giro-held');
                const opt = STATUS_OPTIONS.find((o) => o.value === info.status);
                title += ` ${t('admin.giroColHeld', { status: opt ? t(opt.labelKey) : info.status })}`;
            }
            if (info.adds && info.dels) { btn.classList.add('perm-tree-pf-pend-mixed'); title += ` ${t('admin.masterTreePfPendMix')}`; }
            else if (info.adds) { btn.classList.add('perm-tree-pf-pend-added'); title += ` ${t('admin.masterTreePfPendAdd')}`; }
            else if (info.dels) { btn.classList.add('perm-tree-pf-pend-removed'); title += ` ${t('admin.masterTreePfPendDel')}`; }
            if (!giroState.editable) title += ` ${t('admin.giroColReadOnly')}`;
            let icon = MARKER_ICONS.plus;
            if (info.s === 'lock') icon = MARKER_ICONS.lock;
            else if (info.s === 'mix') icon = MARKER_ICONS.minus;
            else if (info.s === 'on') icon = MARKER_ICONS.check;
            btn.innerHTML = icon;
            btn.title = title;
            btn.setAttribute('aria-label', title);
            btn.setAttribute('role', 'checkbox');
            btn.setAttribute('aria-checked', info.s === 'on' ? 'true' : (info.s === 'mix' ? 'mixed' : 'false'));
            btn.setAttribute('data-help-key', 'masterTreeGiroDot');
            btn.setAttribute('data-giro-id', String(giro.id));
            btn.setAttribute('data-giro-key', key);
            btn.disabled = !giroState.editable || info.s === 'lock';
            btn.addEventListener('click', () => onGiroDotClick(btn, i, key));
            return btn;
        }
        function giroTrackTransform() { return `translateX(${-giroState.offset * GIRO_CELL_REM}rem)`; }
        // La celda de giros de una fila (mismo ancho que el encabezado). Plegado: una celda vacía del ancho del botón del encabezado.
        function buildGiroCells(key) {
            const wrap = document.createElement('div');
            wrap.className = 'perm-tree-giro-cells';
            wrap.style.width = `${giroBlockWidthRem()}rem`;
            if (giroState.collapsed) {
                wrap.classList.add('perm-tree-giro-cells-collapsed');
                return wrap;
            }
            const track = document.createElement('div');
            track.className = 'perm-tree-giro-track';
            track.style.transform = giroTrackTransform();
            giroState.giros.forEach((giro, i) => {
                const cell = document.createElement('div');
                cell.className = 'perm-tree-giro-cell';
                if (giroApplies(key)) cell.appendChild(buildGiroDot(key, i));
                track.appendChild(cell);
            });
            wrap.appendChild(track);
            return wrap;
        }
        function updateGiroArrows() {
            if (!giroState) return;
            const max = Math.max(0, giroState.giros.length - GIRO_WINDOW_MAX);
            giroState.arrows.forEach((arrow) => { arrow.disabled = arrow.dataset.dir === 'prev' ? giroState.offset <= 0 : giroState.offset >= max; });
        }
        function shiftGiroWindow(delta) {
            const max = Math.max(0, giroState.giros.length - GIRO_WINDOW_MAX);
            giroState.offset = Math.min(max, Math.max(0, giroState.offset + delta));
            treeRoot.querySelectorAll('.perm-tree-giro-track').forEach((el) => { el.style.transform = giroTrackTransform(); });
            updateGiroArrows();
        }
        function setGiroCollapsed(value) {
            if (!giroState) return;
            giroState.collapsed = !!value;
            closeGiroMenu();
            try { if (giroState.storageKey) window.localStorage.setItem(giroState.storageKey, giroState.collapsed ? '1' : '0'); } catch { /* sin almacenamiento: solo vale en esta pantalla */ }
            renderStatusTree();
        }
        // El encabezado del bloque: ícono + nombre corto de cada giro (el nombre completo en el tooltip), fijos arriba mientras la tabla se desplaza. Plegado: un solo botón para volver a abrirlo.
        function buildGiroHeadBlock() {
            const block = document.createElement('div');
            block.className = 'perm-tree-mstatus-header-col perm-tree-giro-head';
            block.style.width = `${giroBlockWidthRem()}rem`;
            block.setAttribute('data-help-key', 'masterTreeGiroBlock');
            giroState.arrows = [];
            if (giroState.collapsed) {
                block.classList.add('perm-tree-giro-head-collapsed');
                const open = document.createElement('button');
                open.type = 'button';
                open.className = 'perm-tree-giro-head-expand';
                open.title = t('admin.giroColExpand');
                open.setAttribute('aria-label', t('admin.giroColExpand'));
                open.innerHTML = '<i class="bx bx-briefcase-alt-2" aria-hidden="true"></i><i class="bx bx-chevron-right" aria-hidden="true"></i>';
                open.addEventListener('click', () => setGiroCollapsed(false));
                block.appendChild(open);
                return block;
            }
            const viewport = document.createElement('div');
            viewport.className = 'perm-tree-giro-viewport';
            const track = document.createElement('div');
            track.className = 'perm-tree-giro-track';
            track.style.transform = giroTrackTransform();
            giroState.giros.forEach((giro) => {
                const cell = document.createElement('span');
                cell.className = 'perm-tree-giro-head-cell';
                const full = giro.typeName ? `${giro.name} · ${giro.typeName}` : giro.name;
                cell.title = full;
                cell.setAttribute('aria-label', full);
                const icon = document.createElement('i');
                icon.className = `bx ${giro.icon || 'bx-briefcase'}`;
                icon.setAttribute('aria-hidden', 'true');
                const name = document.createElement('span');
                name.className = 'perm-tree-giro-head-name';
                name.textContent = giro.name;
                cell.append(icon, name);
                track.appendChild(cell);
            });
            viewport.appendChild(track);
            block.appendChild(viewport);
            if (giroState.giros.length > GIRO_WINDOW_MAX) {
                [['prev', 'bx-chevron-left', 'admin.giroColArrowPrev'], ['next', 'bx-chevron-right', 'admin.giroColArrowNext']].forEach(([dir, iconClass, labelKey]) => {
                    const arrow = document.createElement('button');
                    arrow.type = 'button';
                    arrow.className = `perm-tree-giro-arrow perm-tree-giro-arrow-${dir}`;
                    arrow.dataset.dir = dir;
                    arrow.title = t(labelKey);
                    arrow.setAttribute('aria-label', t(labelKey));
                    arrow.innerHTML = `<i class="bx ${iconClass}" aria-hidden="true"></i>`;
                    arrow.addEventListener('click', () => shiftGiroWindow(dir === 'prev' ? -1 : 1));
                    giroState.arrows.push(arrow);
                    block.appendChild(arrow);
                });
                updateGiroArrows();
            }
            return block;
        }
        // Lo que cambió en las columnas desde lo último cargado o guardado: por giro, las llaves que entraron y las que salieron (todas, también las de App y las sueltas).
        function getGiroChanges() {
            if (!giroState) return [];
            return giroState.giros.filter((giro) => giroChangedIds().includes(giro.id)).map((giro) => {
                const now = giroState.sets.get(giro.id);
                const was = giroState.baseline.get(giro.id);
                return { id: giro.id, name: giro.name, added: Array.from(now).filter((k) => !was.has(k)), removed: Array.from(was).filter((k) => !now.has(k)) };
            });
        }

        // 'full' (every leaf key has this platform on) / 'partial' (some
        // do) / 'empty' (none do) -- leafKeysUnder already gives the exact
        // same leaf granularity the checkbox tree rolls grants up over
        // (one key per pantalla, a whole Tabla counted as its pantalla's
        // single key even though statusMode still lets you open it and set
        // each column separately -- same simplification leafKeysUnder's
        // own comment already documents for the grant tree).
        function computeRollup(leafKeys, platform) {
            if (!leafKeys.length) return 'empty';
            const onCount = leafKeys.filter((k) => {
                const state = getNodeState(k);
                return platform === 'web' ? state.webEnabled : state.appEnabled;
            }).length;
            if (onCount === 0) return 'empty';
            return onCount === leafKeys.length ? 'full' : 'partial';
        }

        function buildRollupIcon(platform, state) {
            const el = document.createElement('span');
            el.className = `perm-tree-mstatus-rollup-icon perm-tree-mstatus-rollup-${state}`;
            el.title = t(platform === 'web' ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            el.innerHTML = deviceIconSvg(platform, deviceMarkFor(platform, state));
            return el;
        }

        // Purely VISUAL reclassification (see master_permission_classification_overrides'
        // own comment in db.js) -- an admin can move a column/acción's own
        // row under a different classification heading without moving its
        // real object between menu.json's own submenu arrays, which would
        // silently change the key every already-saved Estatus/$/grant for
        // it is stored under (base below always stays the column's real
        // structural path, never the visual one). statusMode only.
        // nodeKey (keyOf's own output) -> {classificationId, classificationLabel}.
        let classificationOverrides = new Map();
        // classificationId -> colorId (one of CLASSIFICATION_COLORS below),
        // shared by a classification's own group row and every column
        // reclassified into it -- self-fetched here (statusMode only, see
        // init()) rather than threaded through as another init() argument,
        // since it's orthogonal to the grants/costs/overrides this tree is
        // actually editing and every existing caller would otherwise need
        // updating for a 4th positional argument.
        let classificationColors = new Map();
        // Same shape as classificationColors above, but for the badge's
        // TEXT color -- an independent choice from the dot/background one
        // (see the "A" picker button in statusRow), self-fetched alongside
        // it since both live on the same server row (see
        // master_permission_classification_colors' own DDL comment).
        // Absent here means "no text color chosen yet", which
        // classificationTextColor falls back from to the dot color, same
        // look as before this picker existed.
        let classificationTextColors = new Map();
        // 8 color families (light to dark, index 3 is each family's own
        // "base" swatch) behind the quick popover's "Colores del tema" grid
        // and "Colores estándar" row -- the hex itself is what's actually
        // stored/sent to the server (see saveClassificationColor), not an
        // id, so an admin can also pick any other color entirely via "Más
        // colores..." (see openColorDialog) without this list needing to
        // grow or stay in sync with anything server-side.
        const CLASSIFICATION_COLOR_FAMILIES = [
            { id: 'purple', shades: ['#EEEDFE', '#CECBF6', '#AFA9EC', '#7F77DD', '#534AB7', '#3C3489'] },
            { id: 'teal', shades: ['#E1F5EE', '#9FE1CB', '#5DCAA5', '#1D9E75', '#0F6E56', '#085041'] },
            { id: 'coral', shades: ['#FAECE7', '#F5C4B3', '#F0997B', '#D85A30', '#993C1D', '#712B13'] },
            { id: 'pink', shades: ['#FBEAF0', '#F4C0D1', '#ED93B1', '#D4537E', '#993556', '#72243E'] },
            { id: 'blue', shades: ['#E6F1FB', '#B5D4F4', '#85B7EB', '#378ADD', '#185FA5', '#0C447C'] },
            { id: 'green', shades: ['#EAF3DE', '#C0DD97', '#97C459', '#639922', '#3B6D11', '#27500A'] },
            { id: 'amber', shades: ['#FAEEDA', '#FAC775', '#EF9F27', '#BA7517', '#854F0B', '#633806'] },
            { id: 'gray', shades: ['#F1EFE8', '#D3D1C7', '#B4B2A9', '#888780', '#5F5E5A', '#444441'] },
        ];
        // Most-recently-accepted hexes, newest first -- capped, deduped,
        // populated from every accept path (quick swatches, theme/standard
        // grids, and the Más colores dialog, see saveClassificationColor)
        // so "Colores recientes" reflects the same history regardless of
        // which control was actually used.
        const recentColors = [];
        // Same convention as recentColors above, kept as its own list since
        // a text color and a dot color picked around the same time aren't
        // otherwise related (see saveClassificationColor's `kind` param).
        const recentTextColors = [];
        // The 2 classifications every Pantalla can use even if menu.json
        // never gave it one of its own. "Por Definir Clasificación" is for
        // anything an admin explicitly wants pulled out of "just sitting
        // loose". "Acciones" used to be fixed/excluded here too (like
        // Botones still is, see FIXED_CLASSIFICATION_IDS below) but is now
        // a standing, always-offered option instead -- confirmed live: an
        // admin assigns it to a table's own columns by hand, one at a
        // time, exactly like any custom classification, it just doesn't
        // need to be typed/created first. Both already have a global i18n
        // key (reused, not duplicated) so no custom-string rendering path
        // is needed for either.
        const UNIVERSAL_CLASSIFICATIONS = [
            { id: 'class-por-definir', labelKey: 'menu.classPorDefinir' },
            { id: 'class-acciones', labelKey: 'menu.classAcciones' },
        ];
        // Real classifications that are still classifications (their own
        // color from classificationColor, their own submenu in menu.json)
        // but never appear in the reassignment picker in either direction
        // -- "Botones" (a sibling of Tabla, see renderStatusButtons) is an
        // action, not data with a reassignable category of its own.
        const FIXED_CLASSIFICATION_IDS = new Set(['class-botones']);
        // Sentinel <option> value for "+ Crear nueva clasificación..." in
        // any column's own classification <select> (see statusRow) --
        // never a real classification id, just a signal to swap the select
        // for the inline create UI instead of calling onPick.
        const CREATE_CLASSIFICATION_VALUE = '__create-classification__';
        // Buttons/Acciones are pure actions, not data with a lifecycle --
        // only Operar (can use it) and Autorizar (needs extra sign-off,
        // e.g. a destructive one) apply; Editar/Eliminar as PERMISSION
        // LEVELS never made sense stacked on a button already named
        // "Eliminar" (confirmed with the user: "qué lógica da, eliminar
        // un botón?").
        const BUTTON_STATUS_LEVELS = [COLUMN_LEVELS.find((level) => level.id === 'ver-y-operar'), COLUMN_AUTHORIZE, BUTTON_NOTIFY];
        // A classification's own color has to stay FIXED regardless of
        // which row is showing it (confirmed with the user: it must not
        // look like plain, unstyled text) -- Control Interno keeps the
        // same blue already established elsewhere (Leyenda de columnas);
        // "sin clasificar" is neutral; every other classification (real or
        // universal, however many a Pantalla ends up with) gets a stable
        // color from this palette, picked deterministically from its own
        // id so the SAME classification always lands on the SAME color
        // everywhere it appears, with no per-classification registry to
        // maintain by hand.
        const CLASSIFICATION_COLOR_PALETTE = ['#3A4BC9', '#1E7E34', '#9A6B00', '#B3261E', '#0E7C86', '#6C4BA6'];
        function classificationColor(id) {
            if (!id) return 'var(--color-text-secondary)';
            // An admin-chosen color (see classificationColors above --
            // values are hex strings, either one of CLASSIFICATION_COLORS'
            // own quick swatches or a fully custom one from the Más
            // colores dialog, see openColorDialog) always wins over the
            // automatic ones below -- those only exist so a classification
            // never touched by the picker still reads as something other
            // than plain text.
            const chosen = classificationColors.get(id);
            if (chosen) return chosen;
            if (id === 'class-control-interno') return '#3A4BC9';
            let hash = 0;
            for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
            return CLASSIFICATION_COLOR_PALETTE[hash % CLASSIFICATION_COLOR_PALETTE.length];
        }
        // An admin-chosen TEXT color, independent of the dot/background one
        // above -- returns null (never a fallback color itself) when none
        // was chosen, so every caller falls back to classificationColor(id)
        // and a classification never touched by this picker still looks
        // exactly like it did before this feature existed.
        function classificationTextColor(id) {
            if (!id) return null;
            return classificationTextColors.get(id) || null;
        }
        // A plain reassignable columna/acción leaf's own pair of color
        // overrides -- "esta columna" (col-own:<key>) and "anidados"
        // (col-nested:<key>), independent of whichever real classification
        // it currently belongs to (its group heading keeps its OWN separate
        // color, untouched by this). key is the same colKey (keyOf's own
        // output) every other master-tree table already scopes a column's
        // real data to -- these two are synthetic ids in the SAME
        // classificationColors/classificationTextColors maps every real
        // classification's own color already lives in (see
        // master_permission_classification_colors' own DDL comment in
        // db.js), so no new storage/table/route is needed: classificationColor's
        // hash fallback and saveClassificationColor's free-form
        // classificationId both already work unchanged for these. Returns
        // {bg,text} only when at least one half was actually chosen, else
        // null, so callers can tell "nothing set here" apart from "only a
        // text color was chosen" without extra truthiness juggling at every
        // call site (see statusRow's own `tint` param).
        function ownColorTint(key) {
            const bg = classificationColors.get(`col-own:${key}`);
            const text = classificationTextColors.get(`col-own:${key}`);
            return (bg || text) ? { bg, text } : null;
        }
        function nestedColorTint(key) {
            const bg = classificationColors.get(`col-nested:${key}`);
            const text = classificationTextColors.get(`col-nested:${key}`);
            return (bg || text) ? { bg, text } : null;
        }
        // A generic "no se pudo guardar" toast (the previous behavior here)
        // reads as a mystery every time it's actually just a lapsed
        // session -- confirmed live: "cuando cambio el color... me arroja
        // la alerta de no se guardó el cambio" turned out to be exactly
        // this (this file has no shared 401 handling anywhere else either
        // -- this is scoped to the two save paths this session touched,
        // not a fix for every fetch in here). SaveFailedError carries the
        // real HTTP status through the catch block so the toast can tell
        // "you got signed out" apart from an actual server/validation
        // failure instead of treating both identically.
        class SaveFailedError extends Error {
            constructor(status) { super(`save failed (${status})`); this.status = status; }
        }
        function describeSaveFailure(err) {
            if (err instanceof SaveFailedError && err.status === 401) return t('admin.sessionExpiredError');
            return t('admin.saveError');
        }
        // Saves (or, picking the same color twice, leaves as) one
        // classification's admin-chosen color and repaints -- same
        // fetch-then-render-again shape as saveClassificationOverride below.
        // hex is a full "#rrggbb" string now (not one of a fixed id list --
        // see openColorDialog's Más colores flow), sent/stored verbatim.
        // kind picks which of the two independent colors this call is for
        // (see the "A" text-color picker button in statusRow) -- 'dot' (the
        // pill's dot/background, the original and default) or 'text' (the
        // pill's own label color).
        async function saveClassificationColor(classificationId, hex, kind = 'dot') {
            const isText = kind === 'text';
            try {
                const body = isText ? { classificationId, textColor: hex } : { classificationId, color: hex };
                // El nombre de la columna viaja con el pedido (solo se guarda si el color queda como solicitud) para mostrarlo en Notificaciones.
                if (describeColorId && /^col-(own|nested):/.test(classificationId)) body.label = describeColorId(classificationId);
                const res = await fetch('/api/admin/master-permission-classification-colors', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(body),
                });
                if (!res.ok) throw new SaveFailedError(res.status);
                if (res.status === 202) { if (onColorRequested) await onColorRequested(res); closeColorPanel(); return; }
                const targetMap = isText ? classificationTextColors : classificationColors;
                const recentList = isText ? recentTextColors : recentColors;
                targetMap.set(classificationId, hex);
                const existingIdx = recentList.indexOf(hex);
                if (existingIdx !== -1) recentList.splice(existingIdx, 1);
                recentList.unshift(hex);
                if (recentList.length > 8) recentList.length = 8;
                renderStatusTree();
            } catch (err) {
                const message = describeSaveFailure(err);
                if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'error');
                else if (typeof window.showToast === 'function') window.showToast(message);
            }
        }
        // "Restablecer" -- removes ONE stored color (fill or letter) of this id
        // so it goes back to "none chosen" (see clearColorRow in db.js), then
        // repaints.
        async function resetClassificationColor(classificationId, kind = 'dot') {
            const isText = kind === 'text';
            try {
                const params = new URLSearchParams({ classificationId, kind: isText ? 'text' : 'dot' });
                if (describeColorId && /^col-(own|nested):/.test(classificationId)) params.set('label', describeColorId(classificationId));
                const res = await fetch(`/api/admin/master-permission-classification-colors?${params}`, { method: 'DELETE', credentials: 'include' });
                if (!res.ok) throw new SaveFailedError(res.status);
                if (res.status === 202) { if (onColorRequested) await onColorRequested(res); closeColorPanel(); return; }
                (isText ? classificationTextColors : classificationColors).delete(classificationId);
                renderStatusTree();
            } catch (err) {
                const message = describeSaveFailure(err);
                if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'error');
                else if (typeof window.showToast === 'function') window.showToast(message);
            }
        }
        // Closed by the next click anywhere else or Escape -- same dismiss
        // convention as every modal in this file (wireModalDismiss in
        // Dashboard.js), just lighter-weight since this is an inline panel,
        // not a full overlay.
        let openColorPanelCleanup = null;
        function closeColorPanel() {
            if (openColorPanelCleanup) { openColorPanelCleanup(); openColorPanelCleanup = null; }
        }
        // Fondo/Letra toggle -- the same dashed-circle glyphs used
        // elsewhere on this screen, doubling as a switch: click one to pick
        // which of the two (dot vs text) the palette underneath edits,
        // without closing the panel. Shared by the classification-header
        // panel (Control Interno/Acciones/Por Definir/custom) and the leaf-
        // column panel -- a header skips the "esta columna"/"anidados" tabs
        // below (it has one color pair, not two) but shares this same row.
        // Perceived brightness (0-255) of a "#rrggbb" -- decides which neutral keeps a
        // Fondo/Letra icon legible whatever color it currently stands for.
        function colorBrightness(hex) {
            const n = parseInt(String(hex).slice(1), 16);
            if (Number.isNaN(n)) return 128;
            return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
        }
        function appendColorKindRow(panel, colorId, kind, onChange, view) {
            const row = document.createElement('div');
            row.className = 'perm-tree-color-kind-row';
            const dotHex = classificationColor(colorId);
            const textHex = classificationTextColor(colorId) || classificationColor(colorId);
            const makeBtn = (kindValue, hex, glyphHtml, labelKey) => {
                const col = document.createElement('div');
                col.className = 'perm-tree-color-kind-col';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `perm-tree-color-kind-btn${kind === kindValue ? ' perm-tree-color-kind-btn-active' : ''}`;
                // The icon shows the REAL color it stands for (the fill for Fondo,
                // the glyph for Letra) without ever disappearing: the contour is a
                // darker mix of it, and the glyph/backdrop flip to a neutral that
                // contrasts with it -- a very light green used to render the whole
                // icon as near-white on white (confirmed live, 2026-09-24).
                btn.style.borderColor = `color-mix(in srgb, ${hex} 35%, var(--color-text-secondary))`;
                if (kindValue === 'dot') {
                    btn.style.backgroundColor = hex;
                    btn.style.color = colorBrightness(hex) > 140 ? '#3a3f52' : '#ffffff';
                } else {
                    btn.style.color = hex;
                    btn.style.backgroundColor = colorBrightness(hex) > 170 ? '#3a3f52' : '#f3f4f8';
                }
                btn.innerHTML = glyphHtml;
                btn.addEventListener('click', (event) => { event.stopPropagation(); onChange(kindValue); });
                const cap = document.createElement('span');
                cap.className = 'perm-tree-color-kind-cap';
                cap.textContent = t(labelKey);
                col.append(btn, cap);
                return col;
            };
            row.appendChild(makeBtn('dot', dotHex, '<i class="bx bx-palette" aria-hidden="true"></i>', 'admin.masterTreeColumnColorFill'));
            row.appendChild(makeBtn('text', textHex, 'A', 'admin.masterTreeColumnColorText'));
            // Eye ("Ver") -- only the leaf-column panel passes `view` ({on,
            // onToggle}); a classification header's color is its own
            // label's, not a column's, so there is nothing to preview
            // there. It only shows/hides the example (see
            // appendColorExample), it never saves anything.
            if (view) {
                const col = document.createElement('div');
                col.className = 'perm-tree-color-kind-col perm-tree-color-kind-col-view';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `perm-tree-color-view-btn${view.on ? ' perm-tree-color-view-btn-active' : ''}`;
                btn.innerHTML = '<i class="bx bx-show" aria-hidden="true"></i>';
                btn.title = t('admin.masterTreeColorViewToggle');
                btn.setAttribute('aria-label', btn.title);
                btn.setAttribute('data-help-key', 'masterTreeColorViewToggle');
                btn.setAttribute('aria-pressed', view.on ? 'true' : 'false');
                btn.addEventListener('click', (event) => { event.stopPropagation(); view.onToggle(); });
                const cap = document.createElement('span');
                cap.className = 'perm-tree-color-kind-cap';
                cap.textContent = t('admin.masterTreeColorViewCap');
                col.append(btn, cap);
                row.appendChild(col);
            }
            panel.appendChild(row);
        }
        // Example shown by the eye: a tiny table with this column's 4
        // stored colors applied at once (own pair -> its header, nested
        // pair -> its cells) next to an uncolored neighbor column for
        // contrast -- what the operational screen will eventually render
        // for it once colors are authorized there. Sample data only; unset
        // halves fall back to the table's neutral look.
        function appendColorExample(panel, ownId, nestedId, columnLabel) {
            const paint = (el, id) => {
                const bg = classificationColors.get(id);
                const text = classificationTextColors.get(id);
                if (bg) el.style.backgroundColor = bg;
                if (text) el.style.color = text;
            };
            const wrap = document.createElement('div');
            wrap.className = 'perm-tree-color-example';
            const head = document.createElement('div');
            head.className = 'perm-tree-color-example-head';
            const title = document.createElement('span');
            title.textContent = t('admin.masterTreeColorExampleTitle');
            const colName = document.createElement('span');
            colName.className = 'perm-tree-color-example-col';
            colName.textContent = `${t('admin.masterTreeColorExampleColumn')} ${columnLabel}`;
            head.append(title, colName);
            const table = document.createElement('table');
            table.className = 'perm-tree-color-example-table';
            const headRow = table.insertRow();
            const neighborHead = document.createElement('th');
            neighborHead.textContent = t('admin.masterTreeColorExampleNeighbor');
            const ownHead = document.createElement('th');
            ownHead.textContent = columnLabel;
            paint(ownHead, ownId);
            headRow.append(neighborHead, ownHead);
            for (let i = 1; i <= 3; i += 1) {
                const bodyRow = table.insertRow();
                bodyRow.insertCell().textContent = String(411 + i).padStart(4, '0');
                const ownCell = bodyRow.insertCell();
                ownCell.className = 'perm-tree-color-example-own';
                ownCell.textContent = `${t('admin.masterTreeColorExampleSample')} ${i}`;
                paint(ownCell, nestedId);
            }
            wrap.append(head, table);
            panel.appendChild(wrap);
        }
        // "Esta columna"/"Filas anidadas" tabs -- which of the two
        // independent colors a columna/acción leaf carries (its own row vs.
        // everything nested under it). Only the leaf panel uses this; a
        // classification header has no such split.
        function appendColorTargetTabs(panel, target, onChange) {
            const row = document.createElement('div');
            row.className = 'perm-tree-color-target-tabs';
            const makeTab = (value, labelKey) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `perm-tree-color-target-tab${target === value ? ' perm-tree-color-target-tab-active' : ''}`;
                btn.textContent = t(labelKey);
                btn.addEventListener('click', (event) => { event.stopPropagation(); onChange(value); });
                row.appendChild(btn);
            };
            makeTab('own', 'admin.masterTreeColumnColorOwnGroup');
            makeTab('nested', 'admin.masterTreeColumnColorNestedGroup');
            panel.appendChild(row);
        }
        // The palette itself (Colores del tema / Estándar / Recientes / Más
        // colores...) -- unchanged from what this screen already had, just
        // factored out so both panels below render the exact same thing,
        // never two copies drifting apart. Never changes based on which
        // target/kind is selected -- confirmed with the user this feature
        // must never touch the theme palette's own colors/layout/behavior.
        // `onPick` re-renders the calling panel once the save (and the
        // renderStatusTree() it triggers) resolves, instead of closing the
        // panel.
        function appendColorPalette(panel, colorId, kind, onPick) {
            const isText = kind === 'text';
            const colorMap = isText ? classificationTextColors : classificationColors;
            const recentList = isText ? recentTextColors : recentColors;
            const currentHex = colorMap.get(colorId);
            const addSection = (labelKey) => {
                const label = document.createElement('div');
                label.className = 'perm-tree-color-section-label';
                label.textContent = t(labelKey);
                panel.appendChild(label);
            };
            const addSwatch = (container, hex, small) => {
                const swatch = document.createElement('button');
                swatch.type = 'button';
                swatch.className = small ? 'perm-tree-color-swatch perm-tree-color-swatch-sm' : 'perm-tree-color-swatch';
                swatch.style.backgroundColor = hex;
                swatch.setAttribute('aria-label', hex);
                if (currentHex === hex) {
                    swatch.classList.add('perm-tree-color-swatch-selected');
                    swatch.innerHTML = '<i class="bx bx-check" aria-hidden="true"></i>';
                }
                swatch.addEventListener('click', (event) => {
                    event.stopPropagation();
                    saveClassificationColor(colorId, hex, kind).then(() => onPick && onPick());
                });
                container.appendChild(swatch);
            };
            addSection('admin.masterTreeColorThemeColors');
            const themeGrid = document.createElement('div');
            themeGrid.className = 'perm-tree-color-theme-grid';
            for (let row = 0; row < 6; row += 1) {
                CLASSIFICATION_COLOR_FAMILIES.forEach((family) => addSwatch(themeGrid, family.shades[row], true));
            }
            panel.appendChild(themeGrid);
            addSection('admin.masterTreeColorStandard');
            const standardRow = document.createElement('div');
            standardRow.className = 'perm-tree-color-standard-row';
            CLASSIFICATION_COLOR_FAMILIES.forEach((family) => addSwatch(standardRow, family.shades[3], false));
            panel.appendChild(standardRow);
            if (recentList.length) {
                addSection('admin.masterTreeColorRecent');
                const recentRow = document.createElement('div');
                recentRow.className = 'perm-tree-color-standard-row';
                recentList.forEach((hex) => addSwatch(recentRow, hex, false));
                panel.appendChild(recentRow);
            }
            const moreBtn = document.createElement('button');
            moreBtn.type = 'button';
            moreBtn.className = 'perm-tree-color-more-btn';
            moreBtn.textContent = t('admin.masterTreeMoreColors');
            moreBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                closeColorPanel();
                openColorDialog(colorId, kind);
            });
            // Footer: "Más colores..." on the left, "Restablecer" on the right --
            // clears the ONE color this palette is editing (fill or letter of the
            // selected target) back to "none chosen"; disabled when nothing is saved.
            const footer = document.createElement('div');
            footer.className = 'perm-tree-color-footer';
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'perm-tree-color-reset-btn';
            resetBtn.innerHTML = '<i class="bx bx-reset" aria-hidden="true"></i>';
            resetBtn.appendChild(document.createTextNode(t('admin.masterTreeColorReset')));
            resetBtn.title = t('admin.masterTreeColorResetHint');
            resetBtn.setAttribute('aria-label', resetBtn.title);
            resetBtn.setAttribute('data-help-key', 'masterTreeColorReset');
            resetBtn.disabled = !currentHex;
            resetBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                resetClassificationColor(colorId, kind).then(() => onPick && onPick());
            });
            footer.append(moreBtn, resetBtn);
            panel.appendChild(footer);
        }
        function anchorColorPanel(panel, anchorBtn) {
            // Portaled to <body> and placed with position:fixed instead of nested
            // beside the trigger: the tree list scrolls and clips its content, so a
            // panel opened near the bottom edge came out cut off until you scrolled
            // (confirmed live, 2026-09-24). Opens under the pill (right-aligned to
            // it), flips above when there is more room there, and is always clamped
            // inside the viewport. Returns `place` so a render that changes the
            // panel's height (the eye) can re-place it.
            const host = anchorBtn.closest('.perm-tree-mstatus-class-cell') || anchorBtn.parentElement;
            document.body.appendChild(panel);
            function place() {
                const r = host.getBoundingClientRect();
                const w = panel.offsetWidth;
                const h = panel.offsetHeight;
                const margin = 8;
                const below = window.innerHeight - r.bottom - margin;
                const above = r.top - margin;
                const top = (below >= h || below >= above) ? r.bottom + 4 : r.top - h - 4;
                panel.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - h - margin))}px`;
                panel.style.left = `${Math.max(margin, Math.min(r.right - w, window.innerWidth - w - margin))}px`;
            }
            place();
            // Must check containment, not just rely on stopPropagation()
            // inside the panel's own buttons -- this listener runs on the
            // CAPTURE phase, which fires before ANY bubble-phase handler
            // (including stopPropagation calls) on a descendant ever gets a
            // chance to run, so a plain "any click closes it" callback (the
            // shape the old openColorPicker's onDocClick used) would close
            // the panel on every click inside it too, including the new
            // Fondo/Letra and "esta columna"/"anidados" toggles this panel
            // adds -- confirmed against exactly this bug in
            // Admin-ArbolMaestroSaaS.js's own color panel before its fix.
            const onDocClick = (event) => { if (!panel.contains(event.target)) closeColorPanel(); };
            const onKey = (event) => { if (event.key === 'Escape') closeColorPanel(); };
            // The tree scrolls (and the window can resize) while the panel is open:
            // keep it attached to its pill.
            window.addEventListener('resize', place);
            document.addEventListener('scroll', place, true);
            document.addEventListener('click', onDocClick, true);
            document.addEventListener('keydown', onKey);
            openColorPanelCleanup = () => {
                panel.remove();
                window.removeEventListener('resize', place);
                document.removeEventListener('scroll', place, true);
                document.removeEventListener('click', onDocClick, true);
                document.removeEventListener('keydown', onKey);
            };
            return place;
        }
        // Classification header (Control Interno/Acciones/Por Definir/
        // custom) -- just the Fondo/Letra toggle + the palette, no "esta
        // columna"/"anidados" tabs. Re-anchors onto the SAME classification's
        // own trigger after every pick, since saving triggers a full
        // renderStatusTree() that tears down the old one.
        function openClassificationColorPanel(anchorBtn, classificationId, initialKind) {
            closeColorPanel();
            let kind = initialKind || 'dot';
            const panel = document.createElement('div');
            panel.className = 'perm-tree-color-popover';
            let place = null;
            function render() {
                panel.innerHTML = '';
                appendColorKindRow(panel, classificationId, kind, (k) => { kind = k; render(); });
                appendColorPalette(panel, classificationId, kind, () => {
                    const fresh = document.querySelector(`[data-class-color-key="${CSS.escape(classificationId)}"]`);
                    if (fresh) openClassificationColorPanel(fresh, classificationId, kind);
                });
                if (place) place();
            }
            render();
            place = anchorColorPanel(panel, anchorBtn);
        }
        // Columna/acción leaf -- "esta columna"/"anidados" tabs (which of
        // the 2 targets) on top of the same Fondo/Letra toggle + palette.
        // Re-anchors onto the SAME leaf's own trigger (found by its stable
        // key) after every pick.
        function openLeafColorPanel(anchorBtn, ownId, nestedId, leafKey, columnLabel, initialTarget, initialKind, initialView) {
            closeColorPanel();
            let target = initialTarget || 'own';
            let kind = initialKind || 'dot';
            // Eye state lives here (not saved anywhere): off when the panel
            // first opens, and carried through the re-anchor after each
            // pick so choosing a color doesn't collapse the example you're
            // watching.
            let viewOn = !!initialView;
            const panel = document.createElement('div');
            panel.className = 'perm-tree-color-popover';
            function currentId() { return target === 'own' ? ownId : nestedId; }
            let place = null;
            function render() {
                panel.innerHTML = '';
                appendColorTargetTabs(panel, target, (targetValue) => { target = targetValue; render(); });
                appendColorKindRow(panel, currentId(), kind, (k) => { kind = k; render(); }, { on: viewOn, onToggle: () => { viewOn = !viewOn; render(); } });
                if (viewOn) appendColorExample(panel, ownId, nestedId, columnLabel);
                appendColorPalette(panel, currentId(), kind, () => {
                    const fresh = document.querySelector(`[data-leaf-color-key="${CSS.escape(leafKey)}"]`);
                    if (fresh) openLeafColorPanel(fresh, ownId, nestedId, leafKey, columnLabel, target, kind, viewOn);
                });
                if (place) place();
            }
            render();
            place = anchorColorPanel(panel, anchorBtn);
        }
        // The single trigger icon a plain reassignable leaf gets (see the
        // .perm-tree-mstatus-class-select-wrap branch in statusRow) -- opens
        // openLeafColorPanel's own consolidated panel instead of exposing
        // every one of the 2 stored colors as its own icon inline.
        function buildLeafColorGroup(key, label) {
            const ownId = `col-own:${key}`;
            const nestedId = `col-nested:${key}`;
            const group = document.createElement('div');
            group.className = 'perm-tree-mstatus-leaf-color-group';
            const trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'perm-tree-mini-color-btn perm-tree-mini-color-trigger';
            trigger.dataset.leafColorKey = key;
            trigger.innerHTML = '<i class="bx bx-palette" aria-hidden="true"></i>';
            trigger.title = t('admin.masterTreeColumnColorMenu');
            trigger.setAttribute('aria-label', trigger.title);
            trigger.setAttribute('data-help-key', 'masterTreeColumnColor');
            trigger.addEventListener('click', (event) => {
                event.stopPropagation();
                openLeafColorPanel(trigger, ownId, nestedId, key, label);
            });
            group.appendChild(trigger);
            return group;
        }
        // "Más colores..." (la ventana completa para elegir un color): vive en ColorDialog.js,
        // compartida con el selector de colores del cliente (ColorPalette.js). Aquí solo se
        // le dice qué color es el actual y qué hacer al aceptar. "Actual" no cambia mientras
        // está abierta; solo Aceptar llama a saveClassificationColor.
        function openColorDialog(classificationId, kind = 'dot') {
            if (!window.ColorDialog) { console.error('ColorDialog.js no está cargado en esta página.'); return; }
            const isText = kind === 'text';
            // Text color has no automatic fallback of its own -- reopening
            // "Más colores" on a classification whose text was never
            // recolored starts from the dot color it currently LOOKS like
            // (see classificationTextColor), same as the badge itself does.
            const currentHex = isText ? (classificationTextColor(classificationId) || classificationColor(classificationId)) : classificationColor(classificationId);
            window.ColorDialog.open({
                title: t(isText ? 'admin.masterTreeChooseTextColor' : 'admin.masterTreeChooseColor'),
                currentHex,
                onAccept: (hex) => saveClassificationColor(classificationId, hex, kind),
            });
        }
        // "Cambios" dialog (every row's own audit trail, see the
        // .perm-tree-mstatus-history-cell button in statusRow) -- same
        // lazy-singleton-modal convention as ensureColorDialog above, but
        // reuses the app-wide generic .admin-table/.admin-table-wrap shape
        // Dashboard.js's own ensureChangeHistoryModal already established
        // (same 6 columns: Fecha/Usuario/Registro/Cambio/Solicitó/
        // Autorizó) instead of inventing a new table style for one more
        // history view.
        let historyDialogEl = null;
        function formatHistoryFieldName(field) {
            if (field === 'estatus') return t('admin.masterTreeHistoryFieldStatus');
            if (field === 'web') return t('admin.masterTreePlatformWeb');
            if (field === 'app') return t('admin.masterTreePlatformApp');
            if (field === 'clasificacion') return t('admin.masterTreeHistoryFieldClassification');
            if (field === 'color') return t('admin.masterTreeHistoryFieldColor');
            if (field === 'textColor') return t('admin.masterTreeHistoryFieldTextColor');
            if (field === 'giro') return t('admin.masterTreeHistoryFieldGiro');
            // A columna/acción row's own color pairs, "own"/"nested"
            // prefixed by the server (see getColumnColorChangeRows in
            // db.js): Encabezado vs Filas, then which of its two colors
            // (fondo/letra) changed.
            const scoped = /^(own|nested)\.(color|textColor)$/.exec(field);
            if (scoped) {
                const group = t(scoped[1] === 'own' ? 'admin.masterTreeColumnColorOwnGroup' : 'admin.masterTreeColumnColorNestedGroup');
                const kind = t(scoped[2] === 'color' ? 'admin.masterTreeColumnColorFill' : 'admin.masterTreeColumnColorText');
                return `${group} · ${kind}`;
            }
            return field;
        }
        function formatHistoryChange(entry) {
            const bool = (v) => (v === 'true' ? t('main.filterActive') : t('main.filterInactive'));
            const statusLabel = (v) => {
                const key = v ? `admin.masterTreeStatus${v.charAt(0).toUpperCase()}${v.slice(1)}` : '';
                const label = key ? t(key) : '';
                return label && label !== key ? label : (v || t('menu.classNone'));
            };
            const none = t('menu.classNone');
            if (entry.field === 'giro') {
                // Pieza G: el acceso entró a (o salió de) un giro. La columna se pinta como HTML, así que el nombre del giro se escapa.
                const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
                if (entry.newValue && !entry.oldValue) return esc(t('admin.masterTreeHistoryGiroAdded', { giro: entry.newValue }));
                if (entry.oldValue && !entry.newValue) return esc(t('admin.masterTreeHistoryGiroRemoved', { giro: entry.oldValue }));
                return `${esc(entry.oldValue || none)} → ${esc(entry.newValue || none)}`;
            }
            if (entry.field === 'estatus') return `${statusLabel(entry.oldValue)} → ${statusLabel(entry.newValue)}`;
            if (entry.field === 'web' || entry.field === 'app') return `${bool(entry.oldValue)} → ${bool(entry.newValue)}`;
            if (/(^|\.)(color|textColor)$/.test(entry.field)) {
                // "—" here, never menu.classNone's "Por clasificar" -- that
                // string means "not classified", not "no color chosen
                // yet", and would misleadingly imply the classification
                // ITSELF changed rather than just its paint.
                const sw = (hex) => (hex ? `<span class="perm-tree-history-swatch" style="background:${hex}"></span>${hex}` : '—');
                return `${sw(entry.oldValue)} → ${sw(entry.newValue)}`;
            }
            return `${entry.oldValue || none} → ${entry.newValue || none}`;
        }
        // Mismo diálogo de Historial de cambios que todas las pantallas (rejilla +
        // embudo de filtro en cada columna). La columna "Cambio" trae marcado propio
        // (muestras de color), por eso va como HTML.
        function openHistoryDialog(nodeKey, classificationId, label) {
            return Dashboard.openChangeHistoryWithRows(`${t('main.changeHistory')} — ${label}`, async () => {
                const params = new URLSearchParams({ nodeKey });
                if (classificationId) params.set('classificationId', classificationId);
                const res = await fetch(`/api/admin/master-permission-change-log?${params}`, { credentials: 'include' });
                if (!res.ok) throw new Error('load failed');
                const data = await res.json();
                return (data.entries || []).map((entry) => [
                    entry.changedAt || '',
                    entry.changedBy || '',
                    formatHistoryFieldName(entry.field),
                    formatHistoryChange(entry),
                    entry.changedBy || '',
                    entry.changedBy || '',
                ]);
            }, { htmlColumns: [3] });
        }
        // Structural levels (Departamento/Área/Apartado/Pantalla/Tabla/
        // Ícono) never had anything in the Clasificación column at all --
        // confirmed live that reads as broken ("no me gusta que la fila
        // clasificación esté vacía"). Read-only (no toggle/onPick at all,
        // see statusRow's own branch for classificationCtx.readOnlyLabel):
        // this says what the row IS, not something an admin picks, so its
        // color is a FIXED assignment per level -- the same 6 colors
        // everywhere in the system, never hashed/computed like a real
        // classification's own color above.
        const LEVEL_BADGES = {
            departamento: { labelKey: 'sidebar.department', color: '#6C4BA6' },
            area: { labelKey: 'sidebar.area', color: '#0E7C86' },
            apartado: { labelKey: 'admin.masterTreeLevelApartado', color: '#9A6B00' },
            pantalla: { labelKey: 'main.colSysPantalla', color: '#3A4BC9' },
            tabla: { labelKey: 'main.tablePrefix', color: '#5C6079' },
            icono: { labelKey: 'admin.masterTreeLevelIcono', color: '#B3261E' },
        };
        function buildLevelBadgeCtx(level) {
            if (readOnly) return null;
            const badge = LEVEL_BADGES[level];
            return { readOnlyLabel: t(badge.labelKey), readOnlyColor: badge.color };
        }
        // Same read-only-badge rendering as buildLevelBadgeCtx above, but
        // for a FIXED classification instead of a structural level -- keeps
        // classificationColor's own real color for that id (so "Botones"
        // or "Control Interno" is still the same color everywhere), just
        // never a <select>. Used for EVERY classification's own group row
        // now (see renderStatusClassification -- "la clasificación no
        // debería cambiar de clasificación"), not just Botones'
        // (FIXED_CLASSIFICATION_IDS is still what gates a classification's
        // own COLUMNS between this and a real reassignable select).
        function buildFixedClassificationCtx(classificationId, labelKey, labelParams) {
            if (readOnly) return null;
            // classificationId here (absent on buildLevelBadgeCtx's own
            // return) is what tells the badge-rendering code below to add
            // the color-picker button -- a structural level (Departamento,
            // Tabla, ...) isn't a classification and has no color of its
            // own to pick.
            return { readOnlyLabel: t(labelKey, labelParams), readOnlyColor: classificationColor(classificationId), classificationId };
        }
        function resolveOverrideTargetClassification(classificationId, subSm) {
            const real = (subSm.submenu || []).find((e) => e.isClassification && e.id === classificationId);
            if (real) return { cls: real, isVirtual: false };
            const universal = UNIVERSAL_CLASSIFICATIONS.find((u) => u.id === classificationId);
            if (universal) return { cls: universal, isVirtual: true };
            // A custom, admin-created classification (see the "+ Crear
            // nueva clasificación" option in the select below) has no
            // menu.json presence at all -- recover its display name from
            // any override that already references it (every override
            // pointing at a custom id carries its own copy of the label,
            // see buildClassificationCtx's own onPick/onCreate, so this
            // works even if the specific column that first created it
            // later gets reverted).
            const customEntry = Array.from(classificationOverrides.values())
                .find((o) => o.classificationId === classificationId && o.classificationLabel);
            if (customEntry) return { cls: { id: classificationId, labelKey: customEntry.classificationLabel }, isVirtual: true };
            return null;
        }
        // Every classification actually selectable for a Pantalla's own
        // columns: its own real ones (menu.json) first, the universal ones
        // (skipped if this Pantalla happens to already have its own real
        // classification using that same id, e.g. Nuestras Unidades'
        // pilot screen already has a REAL "class-por-definir"), then any
        // CUSTOM classification an admin already created for THIS Pantalla
        // -- scoped by its own generated id always starting with
        // "custom-<subSm.id>-" (see generateCustomClassificationId), so
        // scanning the full override list here can never surface one
        // screen's custom classification as an option on another's.
        // Botones is excluded even when real (FIXED_CLASSIFICATION_IDS)
        // -- nothing reassigns into or out of it. Acciones is a normal
        // reassignable option now (see UNIVERSAL_CLASSIFICATIONS above).
        function availableClassificationsFor(subSm) {
            const real = (subSm.submenu || []).filter((e) => e.isClassification && !FIXED_CLASSIFICATION_IDS.has(e.id));
            const universal = UNIVERSAL_CLASSIFICATIONS.filter((u) => !real.some((r) => r.id === u.id));
            const customPrefix = `custom-${subSm.id}-`;
            const seenCustom = new Set();
            const custom = [];
            classificationOverrides.forEach((o) => {
                if (o.classificationLabel && o.classificationId.startsWith(customPrefix) && !seenCustom.has(o.classificationId)) {
                    seenCustom.add(o.classificationId);
                    custom.push({ id: o.classificationId, labelKey: o.classificationLabel, isCustom: true });
                }
            });
            return [...real, ...universal, ...custom];
        }
        // Turns a freely-typed name into a stable id scoped to THIS
        // Pantalla (the "custom-<subSm.id>-" prefix is exactly what
        // availableClassificationsFor scans for) -- disambiguated with a
        // numeric suffix only in the unlikely case two different names on
        // the same Pantalla happen to slugify to the same thing.
        function generateCustomClassificationId(subSm, name) {
            const slug = name
                .toLowerCase()
                .normalize('NFD').replace(/[̀-ͯ]/g, '')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '') || 'clasificacion';
            const base = `custom-${subSm.id}-${slug}`;
            let id = base;
            let n = 2;
            while (Array.from(classificationOverrides.values()).some((o) => o.classificationId === id && o.classificationLabel && o.classificationLabel !== name)) {
                id = `${base}-${n}`;
                n += 1;
            }
            return id;
        }
        // Single source of truth for "what actually renders under this
        // Tabla row" -- shared by renderStatusTableColumns (the DOM) and
        // buildStatusChildrenMap (the invisible rollup/count-badge graph)
        // so the two can never disagree. Preserves menu.json's own order;
        // an overridden entry leaves its structural run and joins (or
        // starts) its target's group, wherever that group first appears.
        function getEffectiveTableGroups(section, item, sm, subSm) {
            const groups = [];
            const groupById = new Map();
            let looseRun = null;
            function targetGroupFor(cls, isVirtual) {
                let g = groupById.get(cls.id);
                if (!g) {
                    g = { cls, isVirtual, columns: [] };
                    groupById.set(cls.id, g);
                    groups.push(g);
                }
                return g;
            }
            (subSm.submenu || []).forEach((entry) => {
                if (entry.isClassification) {
                    // "Botones" lives outside Tabla entirely now (see
                    // renderStatusButtons) -- fixed, not one of Tabla's own
                    // reassignable column categories.
                    if (entry.id === 'class-botones') return;
                    looseRun = null;
                    const ownGroup = targetGroupFor(entry, false);
                    (entry.submenu || []).forEach((col) => {
                        const base = `${sm.id}/${subSm.id}/${entry.id}/${col.id}`;
                        const override = classificationOverrides.get(keyOf(section.id, item.id, base));
                        const resolved = (override && override.classificationId !== entry.id)
                            ? resolveOverrideTargetClassification(override.classificationId, subSm)
                            : null;
                        const row = { col, base, structuralClsId: entry.id };
                        // A stale override pointing at "class-botones" (no
                        // longer offered by availableClassificationsFor,
                        // see FIXED_CLASSIFICATION_IDS) falls back to this
                        // column's own real group instead of vanishing.
                        if (resolved && resolved.cls.id !== 'class-botones') targetGroupFor(resolved.cls, resolved.isVirtual).columns.push(row);
                        else ownGroup.columns.push(row);
                    });
                } else {
                    const base = `${sm.id}/${subSm.id}/${entry.id}`;
                    const override = classificationOverrides.get(keyOf(section.id, item.id, base));
                    const resolved = override ? resolveOverrideTargetClassification(override.classificationId, subSm) : null;
                    const row = { col: entry, base, structuralClsId: null };
                    if (resolved && resolved.cls.id !== 'class-botones') {
                        looseRun = null;
                        targetGroupFor(resolved.cls, resolved.isVirtual).columns.push(row);
                    } else {
                        if (!looseRun) { looseRun = { cls: null, isVirtual: false, columns: [] }; groups.push(looseRun); }
                        looseRun.columns.push(row);
                    }
                }
            });
            return groups.filter((g) => g.columns.length);
        }
        // Writes (or, picking a column's own real classification again,
        // clears) one override and repaints -- renderStatusTree() is the
        // same "just call it again" pattern every other change here
        // already uses (toggle, reorder, aplicar-a-anidados, ...).
        // "Orden y clasificación" de un nivel (el modal del Giro, grantMode + grantOrderMode): la clasificación de una columna se puede cambiar, pero NO se guarda
        // al momento; queda pendiente en la pantalla (classificationEditor.onChange) y viaja junto con el orden al guardar o al enviar la solicitud.
        function classificationEditorActive() {
            return !!(grantMode && grantOrderMode && classificationEditor);
        }
        // "Propio" (lo cambió este nivel, con su ↺ para volver a heredar) o "Hereda" (viene de arriba) junto al selector de clasificación de una columna.
        function buildClassificationOriginTag(nodeKey) {
            if (!classificationEditorActive()) return null;
            const override = classificationOverrides.get(nodeKey);
            if (!override) return null;
            const wrap = document.createElement('span');
            wrap.className = 'perm-tree-layout-origin';
            const chip = document.createElement('span');
            chip.className = override.from === 'own' ? 'perm-tree-layout-origin-chip own' : 'perm-tree-layout-origin-chip';
            // Lo heredado dice de qué nivel viene ("Hereda · Plan"): un cliente puede recibir cosas de su plan, de su giro o del Maestro.
            const fromKeys = { master: 'admin.layoutFromMaster', giro: 'admin.layoutFromGiro', plan: 'admin.layoutFromPlan', cliente: 'admin.layoutFromCliente', admin: 'admin.layoutFromAdmin', perfil: 'admin.layoutFromPerfil' };
            chip.textContent = override.from === 'own'
                ? t('admin.layoutOwnTag')
                : (fromKeys[override.from] ? t('admin.layoutInheritsFrom', { from: t(fromKeys[override.from]) }) : t('admin.layoutInheritsTag'));
            wrap.appendChild(chip);
            if (override.from === 'own' && classificationEditor.canEdit) {
                const reset = document.createElement('button');
                reset.type = 'button';
                reset.className = 'perm-tree-layout-origin-reset';
                reset.textContent = '↺';
                reset.title = t('admin.layoutResetOne');
                reset.setAttribute('aria-label', reset.title);
                reset.setAttribute('data-help-key', 'layoutResetOne');
                reset.addEventListener('click', (event) => {
                    event.stopPropagation();
                    const inherited = classificationEditor.onReset(nodeKey);
                    if (inherited && inherited.classificationId) classificationOverrides.set(nodeKey, { classificationId: inherited.classificationId, classificationLabel: inherited.classificationLabel || null, from: inherited.from || 'master' });
                    else classificationOverrides.delete(nodeKey);
                    renderStatusTree();
                });
                wrap.appendChild(reset);
            }
            return wrap;
        }
        async function saveClassificationOverride(nodeKey, classificationId, classificationLabel) {
            if (classificationEditorActive()) {
                if (!classificationEditor.canEdit) return;
                classificationOverrides.set(nodeKey, { classificationId: classificationId || '', classificationLabel: classificationLabel || null, from: 'own' });
                classificationEditor.onChange(nodeKey, classificationId || '', classificationLabel || null);
                renderStatusTree();
                return;
            }
            try {
                const res = await fetch('/api/admin/master-permission-classifications', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ nodeKey, classificationId, classificationLabel: classificationLabel || null }),
                });
                if (!res.ok) throw new SaveFailedError(res.status);
                if (classificationId) classificationOverrides.set(nodeKey, { classificationId, classificationLabel: classificationLabel || null });
                else classificationOverrides.delete(nodeKey);
                renderStatusTree();
            } catch (err) {
                const message = describeSaveFailure(err);
                if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'error');
                else if (typeof window.showToast === 'function') window.showToast(message);
            }
        }
        // classificationCtx passed into statusRow -- see its own "class
        // cell" below. `structuralId` is what a pick equal to it reverts
        // to (deletes the override instead of writing a same-as-default
        // one). Never called for a classification's own group row anymore
        // (see renderStatusClassification -- that row is always fixed
        // now), only for an individual column/acción.
        function buildClassificationCtx(nodeKey, currentId, structuralId, subSm) {
            if (readOnly) return null;
            const options = availableClassificationsFor(subSm);
            // A column whose real home is "just loose" (structuralId null,
            // never inside any menu.json classification) needs an explicit
            // way BACK to that state once it's been moved somewhere --
            // every other column's real home is already one of `options`
            // above, so only this case needs a synthetic entry for it.
            if (structuralId === null) options.unshift({ id: '', labelKey: 'menu.classNone' });
            const normalizedStructuralId = structuralId === null ? '' : structuralId;
            return {
                currentId: currentId === null ? '' : currentId,
                options,
                onPick: (newId) => {
                    // A custom classification's own label travels WITH
                    // every override that points at it (not just the one
                    // that first created it) -- see
                    // resolveOverrideTargetClassification's own comment on
                    // why that keeps its name recoverable no matter which
                    // column(s) still reference it later.
                    const picked = options.find((o) => o.id === newId);
                    const label = picked && picked.isCustom ? t(picked.labelKey) : null;
                    // En "Orden y clasificación" de un nivel se manda siempre lo que se eligió (aunque sea la de fábrica): "volver a heredar" es el ↺, no elegir la misma.
                    saveClassificationOverride(nodeKey, (newId === normalizedStructuralId && !classificationEditorActive()) ? null : newId, label);
                },
                // "+ Crear nueva clasificación..." (see the select below) --
                // a fresh id scoped to this Pantalla, saved as this
                // column's own override exactly like picking any other
                // classification would.
                onCreate: (name) => {
                    const id = generateCustomClassificationId(subSm, name);
                    saveClassificationOverride(nodeKey, id, name);
                },
            };
        }

        function renderStatusColumn(container, section, item, base, col, depth, ancestorLocked, sm, subSm, cls, structuralClsId) {
            // Botones (FIXED_CLASSIFICATION_IDS) is an action, not data
            // with a reassignable category or a 4-level lifecycle -- this
            // one flag drives every difference below (fixed badge instead
            // of a <select>, no drag, 2 levels instead of 4). Acciones no
            // longer gets this treatment -- it's a normal reassignable
            // classification now, same as any custom one.
            const isFixedClassification = !!(cls && FIXED_CLASSIFICATION_IDS.has(cls.id));
            // Vista Previa here highlights this one column inside its own
            // real table (Web) / field list (App) -- gated on the OWNING
            // pantalla being built, same rule as the pantalla's own preview.
            const previewInfo = (sm && previewNodeIsBuilt(subSm)) ? {
                kind: 'columna',
                label: t(col.labelKey, col.labelParams),
                breadcrumb: previewScreenBreadcrumb(section, item, sm, subSm),
                icon: subSm.icon,
                node: subSm,
                focusColumnId: col.id,
            } : null;
            // Columna only reorders within its own Clasificación (cls) --
            // a standalone column (cls is null here, see
            // renderStatusTableColumns below) never drags, same as every
            // level above guards a group that genuinely has nothing else
            // in it (a Pantalla only ever has one or two standalone
            // columns in practice). A fixed classification's own order
            // comes from menu.json, never draggable either -- same as
            // Iconos Personalización.
            const columnDragCtx = (cls && dragAllowed && !isFixedClassification) ? {
                kind: 'columna',
                id: col.id,
                scope: `${section.id}::${item.id}::${sm.id}::${subSm.id}::${cls.id}`,
                onDrop: (draggedId, targetId) => reorderColumns(section.id, item.id, sm.id, subSm.id, cls.id, draggedId, targetId),
            } : null;
            const colKey = keyOf(section.id, item.id, base);
            // Collapsed by default, same convention as Tabla/Clasificación/
            // Iconos Personalización -- confirmed with the user: expanding
            // a Clasificación (e.g. "Carga Operador") used to dump every
            // column's own 4 levels straight onto the screen at once ("que
            // aparezca todo mostrado"). Now a column's own levels stay
            // hidden until its OWN chevron is opened, one column at a time.
            const colTreeKey = `col::${section.id}::${item.id}::${base}`;
            const colExpanded = expandedItems.has(colTreeKey);
            const classificationCtx = isFixedClassification
                ? buildFixedClassificationCtx(cls.id, cls.labelKey, cls.labelParams)
                : buildClassificationCtx(colKey, cls ? cls.id : null, structuralClsId, subSm);
            // This column's own "esta columna" override (see
            // ownColorTint/buildLeafColorGroup) always wins on THIS row --
            // it's a single-row color, never cascaded. A fixed-classification
            // column (Botones) never has one (no leaf trigger ever renders
            // for it, see the classificationCtx branch in statusRow), so
            // this is always null there.
            const ownTint = ownColorTint(colKey);
            container.appendChild(statusRow(t(col.labelKey, col.labelParams), depth, colKey, {
                expanded: colExpanded,
                onToggle: () => {
                    if (colExpanded) expandedItems.delete(colTreeKey);
                    else expandedItems.add(colTreeKey);
                },
            }, computeNodeRollup(colKey), null, ancestorLocked, columnDragCtx, previewInfo, classificationCtx, ownTint));
            if (!colExpanded) return;
            // A real data column keeps its own 4 grant-levels (Ver y
            // Operar/Editar/Autorizar/Eliminar, see COLUMN_STATUS_LEVELS);
            // Botones only offers Operar/Autorizar (see
            // BUTTON_STATUS_LEVELS -- "qué lógica da, eliminar un botón?").
            // Acciones' own columns get the full 4 levels now, same as any
            // other reassignable classification.
            // Each now gets its own independent Estatus/Web·App/$ cost row
            // too, one level under the column itself, and shows the SAME
            // classification its own column row just showed above --
            // never its own <select>, just a read-only echo (nothing to
            // reassign one level at a time; the column above is the one
            // real target). Never draggable, no preview of their own
            // (they're not a real screen/field, just a grant tier).
            const levelClassificationCtx = isFixedClassification ? classificationCtx : (readOnly ? null : {
                readOnlyLabel: cls ? t(cls.labelKey, cls.labelParams) : t('menu.classNone'),
                readOnlyColor: classificationColor(cls ? cls.id : null),
            });
            const levels = isFixedClassification ? BUTTON_STATUS_LEVELS : columnStatusLevelsFor(base);
            // This column's own "anidados" override -- applies to every one
            // of its own grant-level sub-rows below (Ver y Operar/Editar/
            // Autorizar/Eliminar, or Operar/Autorizar for a fixed one). A
            // columna/acción leaf here has no further nested child rows of
            // its own the way Admin-ArbolMaestroSaaS.js's columns can (no
            // modal apartado concept in the real client tree), so the
            // cascade stops at these -- there's nothing deeper to reach.
            const nestedTint = nestedColorTint(colKey);
            levels.forEach((level) => {
                const levelKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                if (rowFilteredOut(levelKey)) return;
                container.appendChild(statusRow(t(level.labelKey), depth + 1, levelKey, null, selfStateRollup(levelKey), null, ancestorLocked, null, null, levelClassificationCtx, nestedTint));
            });
        }

        function renderStatusClassification(container, section, item, sm, subSm, cls, ancestorLocked, effectiveColumns, isVirtual, depthOffset = 0) {
            const classBase = `${sm.id}/${subSm.id}/${cls.id}`;
            const classTreeKey = `cls::${section.id}::${item.id}::${classBase}`;
            const classExpanded = expandedItems.has(classTreeKey);
            // Own independent Estatus AND its own real $ Web/$ App (cls.id
            // is already a real menu.json id, so this needs no synthetic
            // key unlike the Tabla row below), plus a rollup of its own
            // columns' 4 levels -- never draggable.
            const classKey = keyOf(section.id, item.id, classBase);
            const columns = effectiveColumns || (cls.submenu || []).map((col) => ({ col, base: `${classBase}/${col.id}`, structuralClsId: cls.id }));
            // A classification's own row never offers a reassignment
            // select, real or virtual, custom or built-in -- confirmed
            // with the user: "la clasificación no debería cambiar de
            // clasificación" (Control Interno IS a classification, moving
            // it into another one doesn't mean anything). Its own COLUMNS
            // stay fully reassignable (see renderStatusColumn) -- only the
            // group heading itself is fixed.
            const classificationCtx = buildFixedClassificationCtx(cls.id, cls.labelKey, cls.labelParams);
            container.appendChild(statusRow(t(cls.labelKey, cls.labelParams), 5 + depthOffset, classKey, {
                expanded: classExpanded,
                onToggle: () => {
                    if (classExpanded) expandedItems.delete(classTreeKey);
                    else expandedItems.add(classTreeKey);
                },
            }, computeNodeRollup(classKey), null, ancestorLocked, null, null, classificationCtx));
            if (!classExpanded) return;
            columns.forEach(({ col, base, structuralClsId }) => {
                const colKey = keyOf(section.id, item.id, base);
                if (rowFilteredOut(colKey)) return;
                renderStatusColumn(container, section, item, base, col, 6 + depthOffset, ancestorLocked, sm, subSm, cls, structuralClsId);
            });
        }

        // "Botones" -- sibling of Tabla/Iconos Personalización now, not one
        // of Tabla's own reassignable column categories (confirmed with
        // the user: "si ya son botones, ya deben estar definidos en la
        // categoría botones... solo deben estar en esa clasificación").
        // Same shape as renderStatusIcons below (own fixed group row, only
        // rendered when this Pantalla actually has real buttons), just
        // reusing renderStatusColumn directly for each button -- passing
        // the real class-botones node as `cls` is what makes
        // renderStatusColumn's own FIXED_CLASSIFICATION_IDS check treat
        // each button as fixed/2-level automatically, no separate render
        // path needed.
        function renderStatusButtons(container, section, item, sm, subSm, ancestorLocked, depthOffset = 0) {
            const botonesNode = (subSm.submenu || []).find((e) => e.isClassification && e.id === 'class-botones');
            if (!botonesNode || !botonesNode.submenu || !botonesNode.submenu.length) return;
            const buttonsTreeKey = `buttons::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const buttonsExpanded = expandedItems.has(buttonsTreeKey);
            const buttonsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${botonesNode.id}`);
            container.appendChild(statusRow(t(botonesNode.labelKey, botonesNode.labelParams), 4 + depthOffset, buttonsKey, {
                expanded: buttonsExpanded,
                onToggle: () => {
                    if (buttonsExpanded) expandedItems.delete(buttonsTreeKey);
                    else expandedItems.add(buttonsTreeKey);
                },
            }, computeNodeRollup(buttonsKey), null, ancestorLocked, null, null, buildFixedClassificationCtx(botonesNode.id, botonesNode.labelKey, botonesNode.labelParams)));
            if (!buttonsExpanded) return;
            botonesNode.submenu.forEach((btn) => {
                const base = `${sm.id}/${subSm.id}/${botonesNode.id}/${btn.id}`;
                const btnKey = keyOf(section.id, item.id, base);
                if (rowFilteredOut(btnKey)) return;
                renderStatusColumn(container, section, item, base, btn, 5 + depthOffset, ancestorLocked, sm, subSm, botonesNode, botonesNode.id);
            });
        }

        function renderStatusTableColumns(container, section, item, sm, subSm, ancestorLocked, depthOffset = 0) {
            const tableTreeKey = `table::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const tableExpanded = expandedItems.has(tableTreeKey);
            // Own independent Estatus, separate from its own Pantalla's
            // (confirmed with the user: NOT a mirror of it). "Tabla X" has
            // no id of its own anywhere in menu.json (it's just this same
            // Pantalla's own submenu, redisplayed) -- __table__ is a made-up
            // segment, never a real column/classification id, reserved for
            // exactly this row (see resolveNodeLabel/buildStatusChildrenMap,
            // which both special-case it back to this same subSm).
            const tableKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__table__`);
            container.appendChild(statusRow(`${t('main.tablePrefix')} ${t(subSm.labelKey, subSm.labelParams)}`, 4 + depthOffset, tableKey, {
                expanded: tableExpanded,
                onToggle: () => {
                    if (tableExpanded) expandedItems.delete(tableTreeKey);
                    else expandedItems.add(tableTreeKey);
                },
            }, computeNodeRollup(tableKey), null, ancestorLocked, null, null, buildLevelBadgeCtx('tabla')));
            if (!tableExpanded) return;
            getEffectiveTableGroups(section, item, sm, subSm).forEach((group) => {
                if (group.cls) {
                    renderStatusClassification(container, section, item, sm, subSm, group.cls, ancestorLocked, group.columns, group.isVirtual, depthOffset);
                    return;
                }
                group.columns.forEach(({ col: entry, base, structuralClsId }) => {
                    const entryKey = keyOf(section.id, item.id, base);
                    if (rowFilteredOut(entryKey)) return;
                    renderStatusColumn(container, section, item, base, entry, 5 + depthOffset, ancestorLocked, sm, subSm, null, structuralClsId);
                });
            });
        }

        function renderStatusIcons(container, section, item, sm, subSm, ancestorLocked, depthOffset = 0) {
            const iconsTreeKey = `icons::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const iconsExpanded = expandedItems.has(iconsTreeKey);
            // Own independent Estatus AND its own real $ Web/$ App, same as
            // every real Ícono under it now gets too (confirmed with the
            // user: no exceptions anywhere in the tree). __icons__ is a
            // reserved segment, never a real icon id, same idea as "Tabla
            // X"'s own __table__.
            const iconsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__icons__`);
            container.appendChild(statusRow(t('menu.iconsPersonalization'), 4 + depthOffset, iconsKey, {
                expanded: iconsExpanded,
                onToggle: () => {
                    if (iconsExpanded) expandedItems.delete(iconsTreeKey);
                    else expandedItems.add(iconsTreeKey);
                },
            }, computeNodeRollup(iconsKey), null, ancestorLocked, null, null, buildLevelBadgeCtx('icono')));
            if (!iconsExpanded) return;
            subSm.iconsSubmenu.forEach((icon) => {
                const iconKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
                if (rowFilteredOut(iconKey)) return;
                // Vista Previa here shows the SAME real table this
                // pantalla's own preview has, with only this one icon's
                // toolbar -- see buildPreviewIconDemoWeb -- gated on the
                // pantalla being built, same rule as everything else here.
                const previewInfo = previewNodeIsBuilt(subSm) ? {
                    kind: 'icono',
                    label: t(icon.labelKey),
                    breadcrumb: previewScreenBreadcrumb(section, item, sm, subSm),
                    icon: subSm.icon,
                    node: subSm,
                    iconId: icon.id,
                } : null;
                container.appendChild(statusRow(t(icon.labelKey), 5 + depthOffset, iconKey, null, selfStateRollup(iconKey), null, ancestorLocked, null, previewInfo, buildLevelBadgeCtx('icono')));
                if (ICON_NOTIFY_IDS.has(icon.id)) {
                    const iconNotifyKey = `${iconKey}/${ICON_NOTIFY.id}`;
                    if (!rowFilteredOut(iconNotifyKey)) {
                        container.appendChild(statusRow(t(ICON_NOTIFY.labelKey), 6 + depthOffset, iconNotifyKey, null, selfStateRollup(iconNotifyKey), null, ancestorLocked, null, null, buildLevelBadgeCtx('icono')));
                    }
                }
            });
        }

        // Persistent column header (Pantalla/Función | Estatus | Web · App)
        // -- sticks to the top of the tree's own scroll container so this
        // reads as an actual table even once you've scrolled past the
        // first few rows. statusMode-only, built fresh each render since
        // it's static content with no state of its own.
        function buildStatusTreeHeader() {
            const header = document.createElement('div');
            header.className = 'perm-tree-mstatus-header';
            // A depth-0 row's own chevron + rollup icons sit before its
            // label (see statusRow) -- the header has neither, so without
            // this spacer its Estatus/Web·App columns start ~4.3rem to the
            // LEFT of where a real row's own controls actually land, which
            // is exactly what let "Estatus" visibly land on top of a row's
            // label once things got tight enough for that gap to matter.
            // Matches depth-0 exactly; deeper rows indent further still, so
            // this is an approximation for anything nested -- unavoidable
            // for one flat header over a tree with variable indentation.
            const spacer = document.createElement('span');
            spacer.className = 'perm-tree-mstatus-header-spacer';
            const label = document.createElement('span');
            label.className = 'perm-tree-mstatus-header-label';
            const labelText = document.createElement('span');
            labelText.textContent = t('admin.masterTreeColScreen');
            // Title for the count badge (see statusRow's own countBadge) --
            // sits inside the SAME box as the main label, right-aligned via
            // this element's own flex justify-content, so it lands exactly
            // where each row's own badge does without needing a separate
            // header column or any extra width math (confirmed live:
            // "le falta el título de la columna").
            const labelCount = document.createElement('span');
            labelCount.className = 'perm-tree-mstatus-header-count';
            labelCount.textContent = t('admin.masterTreeColCount');
            label.append(labelText, labelCount);
            const status = document.createElement('span');
            status.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-status';
            status.textContent = t('admin.masterTreeColStatus');
            // Icon + visible label now (was icon-only) -- confirmed with
            // the user a bare icon here wasn't identifiable on its own.
            // Sits right after Estatus, same spot the "aplicar a anidados"
            // button itself renders on group rows (see statusRow).
            const applyNestedStatusHeader = document.createElement('span');
            applyNestedStatusHeader.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-status-nest';
            applyNestedStatusHeader.innerHTML = `<i class="bx bx-copy" aria-hidden="true"></i> ${t('admin.masterTreeColApplyNested')}`;
            applyNestedStatusHeader.title = t('admin.masterTreeColApplyNested');
            applyNestedStatusHeader.setAttribute('data-help-key', 'masterTreeApplyNestedStatus');
            // Icon + visible label -- see classificationCtx/
            // buildClassificationCtx in statusRow.
            const classificationHeader = document.createElement('span');
            classificationHeader.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-class';
            classificationHeader.innerHTML = `<i class="bx bx-purchase-tag-alt" aria-hidden="true"></i> ${t('admin.masterTreeColClassification')}`;
            classificationHeader.title = t('admin.masterTreeColClassification');
            classificationHeader.setAttribute('data-help-key', 'masterTreeClassification');
            const platforms = document.createElement('span');
            platforms.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-platforms';
            platforms.textContent = t('admin.masterTreeColPlatforms');
            if (circleStyle) {
                // Dos columnas, «En Web» y «En App», con su propia ayuda (el mismo ancho fijo que la celda de cada fila: ver .perm-tree-pf-cell)
                platforms.textContent = '';
                platforms.classList.add('perm-tree-pf-head');
                [['web', 'admin.masterTreeColWeb', 'masterTreeWebMarker'], ['app', 'admin.masterTreeColApp', 'masterTreeAppMarker']].forEach(([platform, labelKey, helpKey]) => {
                    const col = document.createElement('span');
                    col.className = `perm-tree-pf-head-col perm-tree-pf-head-${platform}`;
                    col.textContent = t(labelKey);
                    col.title = t(labelKey);
                    col.setAttribute('data-help-key', helpKey);
                    platforms.appendChild(col);
                });
            }
            // $ Web / $ App -- suggested/base cost, see the showCost param
            // note on statusRow above.
            const costWeb = document.createElement('span');
            costWeb.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-cost';
            costWeb.textContent = t('admin.masterTreeColCostWeb');
            const costApp = document.createElement('span');
            costApp.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-cost';
            costApp.textContent = t('admin.masterTreeColCostApp');
            // Icon + visible label now (was icon-only) -- confirmed with
            // the user a bare icon here wasn't identifiable on its own.
            const navigate = document.createElement('span');
            navigate.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-navigate';
            navigate.innerHTML = `<i class="bx bx-compass" aria-hidden="true"></i> ${t('admin.masterTreeColNavigate')}`;
            navigate.title = t('admin.masterTreeColNavigate');
            navigate.setAttribute('data-help-key', 'masterTreePreview');
            // "Cambios" -- see openHistoryDialog/the historyCell in
            // statusRow. Same icon+label header treatment as every other
            // column here.
            const history = document.createElement('span');
            history.className = 'perm-tree-mstatus-header-col perm-tree-mstatus-header-history';
            history.innerHTML = `<i class="bx bx-history" aria-hidden="true"></i> ${t('admin.masterTreeColHistory')}`;
            history.title = t('admin.masterTreeColHistory');
            history.setAttribute('data-help-key', 'changeHistory');
            // Wrapped together with margin-left:auto -- same trailing group
            // a row's own .perm-tree-mstatus-controls is (see statusRow),
            // so both end up flush against the SAME right edge regardless
            // of what precedes them, instead of a big empty gap after a
            // sequence of fixed columns that no longer fill the row's full
            // (often much wider) available width on their own.
            const controls = document.createElement('div');
            controls.className = 'perm-tree-mstatus-header-controls';
            if (nestedStatusStyle && giroState) controls.append(classificationHeader, status, buildGiroHeadBlock(), platforms, costWeb, costApp, navigate, history);
            else if (nestedStatusStyle) controls.append(classificationHeader, status, platforms, costWeb, costApp, navigate, history);
            else controls.append(classificationHeader, status, applyNestedStatusHeader, platforms, costWeb, costApp, navigate, history);
            header.append(spacer, label, controls);
            return header;
        }

        // Rebuilds statusChildrenMap (key -> [child keys]) by walking
        // sectionsData exactly the same way renderStatusTree/
        // renderStatusTableColumns/renderStatusClassification/
        // renderStatusIcons themselves do, branch for branch -- so it
        // covers every node regardless of whether it's currently expanded.
        // A standalone node (subSm.standalone, e.g. btn-salir nested inside
        // "Configuración de Botones") gets its OWN unrelated key (see
        // statusRow's key computation in renderStatusTree) instead of one
        // nested under its visual parent's tuple -- tracking real
        // parent -> child EDGES here (rather than reconstructing "is this a
        // descendant" from the key strings afterward) is what still finds
        // it correctly.
        function buildStatusChildrenMap() {
            const map = new Map();
            const addChild = (parentKey, childKey) => {
                if (!map.has(parentKey)) map.set(parentKey, []);
                map.get(parentKey).push(childKey);
            };
            // Every Columna's own 4 levels (see COLUMN_STATUS_LEVELS/
            // renderStatusColumn) -- shared by both places a column gets
            // added below (plain, and under a Clasificación).
            const addColumnLevels = (colKey, sectionId, itemId, colBase) => {
                columnStatusLevelsFor(colBase).forEach((level) => {
                    addChild(colKey, keyOf(sectionId, itemId, `${colBase}/${level.id}`));
                });
            };
            // Same idea, for a Botones entry's own reduced 2 levels (see
            // BUTTON_STATUS_LEVELS).
            const addButtonLevels = (colKey, sectionId, itemId, colBase) => {
                BUTTON_STATUS_LEVELS.forEach((level) => {
                    addChild(colKey, keyOf(sectionId, itemId, `${colBase}/${level.id}`));
                });
            };
            sectionsData.forEach((section) => {
                const sectionKey = keyOf(section.id, null, null);
                // Inicio/Panel/Tablero (GENERAL_ITEM_IDS) are Pantallas, not
                // real Áreas -- sectionsData still injects them as plain
                // item-level siblings of the real áreas (see generalItems in
                // init()), so a synthetic "Accesos Generales" Área groups
                // them here too, same reserved-segment idea as Tabla/Iconos/
                // Botones (__general__ is never a real área id). Applies to
                // 'main' too now (confirmed live, 2026-09-17: "General ->
                // Accesos generales -> inicio, panel, tablero") -- it used
                // to keep its own flat item list untouched since it was
                // never Departamento/Área structured to begin with, but
                // Inicio/Panel/Tablero specifically still deserve the same
                // grouping every other section's copy of them gets.
                const hasGeneralItems = (section.items || []).some((i) => GENERAL_ITEM_IDS.includes(i.id));
                const generalKey = hasGeneralItems ? keyOf(section.id, '__general__', null) : null;
                if (generalKey) addChild(sectionKey, generalKey);
                // "Iconos de Navegación" -- same synthetic-container idea as
                // Accesos Generales itself, one level under it (see
                // NAV_ICON_ITEM_IDS above).
                const hasNavIconItems = generalKey && (section.items || []).some((i) => NAV_ICON_ITEM_IDS.includes(i.id));
                const navIconsKey = hasNavIconItems ? keyOf(section.id, '__nav_icons__', null) : null;
                if (navIconsKey) addChild(generalKey, navIconsKey);
                (section.items || []).forEach((item) => {
                    const itemKey = keyOf(section.id, item.id, null);
                    if (generalKey && GENERAL_ITEM_IDS.includes(item.id)) addChild(generalKey, itemKey);
                    else if (navIconsKey && NAV_ICON_ITEM_IDS.includes(item.id)) addChild(navIconsKey, itemKey);
                    else addChild(sectionKey, itemKey);
                    (item.submenu || []).forEach((sm) => {
                        const smKey = keyOf(section.id, item.id, sm.id);
                        addChild(itemKey, smKey);
                        if (!sm.submenu || !sm.submenu.length) return;
                        sm.submenu.forEach((subSm) => {
                            const subKey = subSm.standalone
                                ? keyOf(section.id, subSm.id, null)
                                : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`);
                            addChild(smKey, subKey);
                            // "Tabla X" (see renderStatusTableColumns) is a
                            // real intermediate node now too -- everything
                            // under it (plain columns, and each
                            // Clasificación's own columns) nests under ITS
                            // key, not directly under the Pantalla's,
                            // exactly matching the real render tree.
                            // "Botones" (see renderStatusButtons) is a
                            // sibling of "Tabla X"/"Iconos Personalización"
                            // now, not one of Tabla's own reassignable
                            // categories -- each button nests under ITS
                            // key, with BUTTON_STATUS_LEVELS underneath
                            // instead of COLUMN_STATUS_LEVELS's 4.
                            const botonesNode = (subSm.submenu || []).find((e) => e.isClassification && e.id === 'class-botones');
                            if (botonesNode && botonesNode.submenu && botonesNode.submenu.length) {
                                const buttonsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${botonesNode.id}`);
                                addChild(subKey, buttonsKey);
                                botonesNode.submenu.forEach((btn) => {
                                    const btnBase = `${sm.id}/${subSm.id}/${botonesNode.id}/${btn.id}`;
                                    const btnKey = keyOf(section.id, item.id, btnBase);
                                    addChild(buttonsKey, btnKey);
                                    addButtonLevels(btnKey, section.id, item.id, btnBase);
                                });
                            }
                            if (subSm.submenu && subSm.submenu.length) {
                                const tableKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__table__`);
                                addChild(subKey, tableKey);
                                // Same effective (post-reclassification) grouping
                                // renderStatusTableColumns actually draws -- built
                                // from the SAME function so rollups/count badges
                                // can never disagree with what's on screen.
                                getEffectiveTableGroups(section, item, sm, subSm).forEach((group) => {
                                    // Only Botones itself stays fixed/2-level
                                    // here (see FIXED_CLASSIFICATION_IDS) --
                                    // Acciones is a normal 4-level group now.
                                    const addLevels = (group.cls && FIXED_CLASSIFICATION_IDS.has(group.cls.id)) ? addButtonLevels : addColumnLevels;
                                    if (group.cls) {
                                        const clsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${group.cls.id}`);
                                        addChild(tableKey, clsKey);
                                        group.columns.forEach(({ base }) => {
                                            const colKey = keyOf(section.id, item.id, base);
                                            addChild(clsKey, colKey);
                                            addLevels(colKey, section.id, item.id, base);
                                        });
                                        return;
                                    }
                                    group.columns.forEach(({ base }) => {
                                        const colKey = keyOf(section.id, item.id, base);
                                        addChild(tableKey, colKey);
                                        addLevels(colKey, section.id, item.id, base);
                                    });
                                });
                            }
                            // "Iconos Personalización" (see renderStatusIcons)
                            // is a real intermediate node too, same idea as
                            // "Tabla X" above -- each Ícono nests under ITS
                            // key, not directly under the Pantalla's.
                            if (subSm.iconsSubmenu && subSm.iconsSubmenu.length) {
                                const iconsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__icons__`);
                                addChild(subKey, iconsKey);
                                subSm.iconsSubmenu.forEach((icon) => {
                                    const iconNodeKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
                                    addChild(iconsKey, iconNodeKey);
                                    if (ICON_NOTIFY_IDS.has(icon.id)) addChild(iconNodeKey, keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}/${ICON_NOTIFY.id}`));
                                });
                            }
                        });
                    });
                });
            });
            return map;
        }
        function hasStatusChildren(key) {
            return !!(statusChildrenMap.get(key) || []).length;
        }
        // Depth-first flatten of everything under key, via the SAME edges
        // buildStatusChildrenMap just recorded -- correct regardless of
        // collapse state since it never touches expandedSections/
        // expandedItems, only sectionsData's own real structure.
        function collectDescendantStatusKeys(rootKey) {
            const result = [];
            (function walk(key) {
                (statusChildrenMap.get(key) || []).forEach((childKey) => {
                    result.push(childKey);
                    walk(childKey);
                });
            })(rootKey);
            return result;
        }
        // Same idea as leafKeysUnder/leafKeysUnderSm's own "true leaves
        // only" filter, just walking statusChildrenMap instead -- a
        // descendant that itself has no children (hasStatusChildren false)
        // is a real leaf regardless of depth (a Columna's own 4 levels,
        // an Ícono, a plain Pantalla with no Tabla/Iconos, ...).
        function collectLeafStatusKeys(rootKey) {
            return collectDescendantStatusKeys(rootKey).filter((k) => !hasStatusChildren(k));
        }
        // Group rollup for any node with real descendants now (Pantalla/
        // Tabla/Clasificación/Columna/Iconos Personalización, on top of the
        // Departamento/Área/Apartado this already worked for) -- confirmed
        // with the user: consistent everywhere, so a group's own Web/App
        // summary is never just silently missing depending on which level
        // it happens to be.
        // grantOrderMode ("Reorden Personalizado") only -- true the moment
        // ANY leaf under key (or key itself, if it's already a leaf) has
        // been granted Web or App for this Giro, regardless of Árbol
        // Maestro's own blocked/available distinction (a blocked leaf is
        // never actually granted in grantSet to begin with, so this needs
        // no separate blocked-check of its own). Used to filter every
        // level of the tree down to only the branches this Giro actually
        // uses -- everything else is skipped entirely, not just grayed out.
        function subtreeHasGrant(key) {
            const leaves = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
            return leaves.some((k) => grantSet.has(k) || grantSet.has(k + APP_SUFFIX));
        }
        // grantMode 'giro' -- maps computeGateState/computeGateRollup's own
        // vocabulary onto the 'full'/'partial'/'empty' one buildRollupIcon
        // already knows, plus a new 'blocked' bucket (red, see the CSS) --
        // confirmed with the user: this row's own rollup icon (before the
        // label) must track what THIS Giro actually has selected/blocked,
        // not Árbol Maestro's own enablement on its own -- otherwise it can
        // show green here while the semáforo right next to it shows red,
        // which reads as contradictory even though both were technically
        // correct (two different questions). 'available'/'needsWeb' both
        // read as 'empty' here -- neither has anything granted yet.
        function gateStateToRollupState(state) {
            if (state === 'granted') return 'full';
            if (state === 'blocked') return 'blocked';
            if (state === 'partial') return 'partial';
            return 'empty';
        }
        function rollupPlatformState(leafKeys, platform) {
            return grantMode ? gateStateToRollupState(computeGateRollup(leafKeys, platform)) : computeRollup(leafKeys, platform);
        }
        function computeNodeRollup(key) {
            const leafKeys = collectLeafStatusKeys(key);
            return { web: rollupPlatformState(leafKeys, 'web'), app: rollupPlatformState(leafKeys, 'app') };
        }
        // A true leaf (Operar/Editar/Autorizar/Eliminar, an Ícono, Inicio/
        // Panel/Tablero, an Apartado/Pantalla with nothing else nested
        // under it) has nothing to roll up -- but it still HAS its own
        // Web/App checkboxes, so it gets the exact same icon everywhere
        // else, just mirroring its own value directly instead of
        // aggregating descendants (confirmed with the user: green/full
        // when its own checkbox is on, empty/white when it's off --
        // "partial" never applies here on purpose, there's nothing to be
        // partial between).
        function selfStateRollup(key) {
            if (grantMode) {
                return { web: gateStateToRollupState(computeGateState(key, 'web')), app: gateStateToRollupState(computeGateState(key, 'app')) };
            }
            const state = getNodeState(key);
            return { web: state.webEnabled ? 'full' : 'empty', app: state.appEnabled ? 'full' : 'empty' };
        }

        // ── grantMode 'giro' ("Accesos Globales") ──────────────────────────
        // A brand-new, additive-only sibling of the statusMode render family
        // above (renderStatusTree/statusRow/buildStatusChildrenMap/etc, all
        // completely untouched by anything below this point). Reuses that
        // family's shared, purely-structural plumbing as-is --
        // buildStatusChildrenMap/collectDescendantStatusKeys/
        // collectLeafStatusKeys (depend only on sectionsData, never on
        // statusMap), plus alignLabelColumnWidth/drawNestGuides/
        // deviceIconSvg (depend only on rendered DOM classes/structure) --
        // and adds its own row-content renderer (giroRow) and gate-state
        // math (masterGateMap/giroGateBlockMap/computeGateState) instead of
        // Estatus/cost. Never touches grantSet's meaning: getGrants() keeps
        // returning exactly what it always has, so Save (PUT .../grants)
        // needs no changes either.
        function getMasterGateState(key) {
            return masterGateMap.get(key) || { status: DEFAULT_STATUS, webEnabled: true, appEnabled: false };
        }
        // Cascades a blocked ancestor down once, into a flat key -> state
        // map covering every node in sectionsData (same walk shape as
        // buildStatusChildrenMap, kept separate rather than folded into it
        // since this one needs to carry a running "blocked so far" value
        // down through the recursion, not just record parent/child edges).
        // appBlocked also inherits webBlocked (App can never be selectable
        // somewhere Web itself isn't, matching buildPlatformCheckbox's own
        // "App can't stay on once Web turns off" rule) on top of its own
        // appEnabled/status. *BlockedBy carries WHICH key's own master row
        // is actually responsible, so a click's toast can quote the real
        // reason instead of a generic "something upstream is off".
        function buildGiroGateBlockMap() {
            const map = new Map();
            const setBlock = (key, parentWeb, parentApp) => {
                const own = getMasterGateState(key);
                const ownBad = own.status !== DEFAULT_STATUS;
                const webBlockedBy = parentWeb.blocked ? parentWeb.by : ((ownBad || !own.webEnabled) ? key : null);
                const web = { blocked: !!webBlockedBy, by: webBlockedBy };
                const appBlockedBy = web.blocked ? web.by : (parentApp.blocked ? parentApp.by : ((ownBad || !own.appEnabled) ? key : null));
                const app = { blocked: !!appBlockedBy, by: appBlockedBy };
                map.set(key, { webBlocked: web.blocked, webBlockedBy: web.by, appBlocked: app.blocked, appBlockedBy: app.by });
                return { web, app };
            };
            const ROOT = { blocked: false, by: null };
            sectionsData.forEach((section) => {
                const sectionKey = keyOf(section.id, null, null);
                const { web: sWeb, app: sApp } = setBlock(sectionKey, ROOT, ROOT);
                (section.items || []).forEach((item) => {
                    const itemKey = keyOf(section.id, item.id, null);
                    const { web: iWeb, app: iApp } = setBlock(itemKey, sWeb, sApp);
                    (item.submenu || []).forEach((sm) => {
                        const smKey = keyOf(section.id, item.id, sm.id);
                        const { web: smWeb, app: smApp } = setBlock(smKey, iWeb, iApp);
                        if (!sm.submenu || !sm.submenu.length) return;
                        sm.submenu.forEach((subSm) => {
                            const subKey = subSm.standalone ? keyOf(section.id, subSm.id, null) : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`);
                            const { web: subWeb, app: subApp } = setBlock(subKey, smWeb, smApp);
                            // Everything from here down (Tabla/Clasificación/
                            // Columna/its 4 levels/Iconos-group/Ícono) is a
                            // SYNTHETIC container that exists only to mirror
                            // the grant tree's own finer granularity -- none
                            // of them gate their OWN children beyond what the
                            // Pantalla above already cascaded, same as
                            // statusMode's real precedent: renderStatusTableColumns/
                            // renderStatusClassification/renderStatusColumn all
                            // pass the SAME ancestorLocked they received straight
                            // through, never re-deriving it from Tabla's own (or
                            // Clasificación's, or the Columna's own bare-key)
                            // webEnabled/appEnabled. Each one's OWN row still
                            // gets its own map entry (setBlock still runs on it),
                            // it just never becomes the PARENT value for its
                            // children -- subWeb/subApp (the Pantalla's own
                            // cascaded state) is threaded down unchanged instead.
                            if (subSm.submenu && subSm.submenu.length) {
                                const tableKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__table__`);
                                setBlock(tableKey, subWeb, subApp);
                                subSm.submenu.forEach((entry) => {
                                    if (entry.isClassification) {
                                        const clsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${entry.id}`);
                                        setBlock(clsKey, subWeb, subApp);
                                        (entry.submenu || []).forEach((col) => {
                                            const colBase = `${sm.id}/${subSm.id}/${entry.id}/${col.id}`;
                                            const colKey = keyOf(section.id, item.id, colBase);
                                            setBlock(colKey, subWeb, subApp);
                                            columnStatusLevelsFor(colBase).forEach((level) => setBlock(keyOf(section.id, item.id, `${colBase}/${level.id}`), subWeb, subApp));
                                        });
                                        return;
                                    }
                                    const colBase = `${sm.id}/${subSm.id}/${entry.id}`;
                                    const colKey = keyOf(section.id, item.id, colBase);
                                    setBlock(colKey, subWeb, subApp);
                                    columnStatusLevelsFor(colBase).forEach((level) => setBlock(keyOf(section.id, item.id, `${colBase}/${level.id}`), subWeb, subApp));
                                });
                            }
                            if (subSm.iconsSubmenu && subSm.iconsSubmenu.length) {
                                const iconsKey = keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__icons__`);
                                setBlock(iconsKey, subWeb, subApp);
                                subSm.iconsSubmenu.forEach((icon) => {
                                    setBlock(keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`), subWeb, subApp);
                                    if (ICON_NOTIFY_IDS.has(icon.id)) setBlock(keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}/${ICON_NOTIFY.id}`), subWeb, subApp);
                                });
                            }
                        });
                    });
                });
            });
            return map;
        }
        // True-leaf read: 'blocked' (Árbol Maestro forbids this platform,
        // anywhere from this node up to Departamento) / 'needsWeb' (App
        // only -- master allows it, but THIS Giro hasn't granted Web on
        // this exact node yet) / 'granted' / 'available'.
        function computeGateState(key, platform) {
            const block = giroGateBlockMap.get(key) || { webBlocked: true, appBlocked: true };
            if (platform === 'web') return block.webBlocked ? 'blocked' : (grantSet.has(key) ? 'granted' : 'available');
            if (block.appBlocked) return 'blocked';
            if (!grantSet.has(key)) return 'needsWeb';
            return grantSet.has(key + APP_SUFFIX) ? 'granted' : 'available';
        }
        // Any key's own icon state -- a leaf reads its own grant directly;
        // a group (Pantalla/Tabla/Clasificación/Columna/Iconos, anything
        // with real descendants) has no independent grant of its own in
        // this screen, only a rollup of what's underneath, so it recurses.
        function computeGateNodeState(key, platform) {
            return hasStatusChildren(key) ? computeGateRollup(collectLeafStatusKeys(key), platform) : computeGateState(key, platform);
        }
        // Aggregates a list of keys (each resolved via computeGateNodeState,
        // so a shallow Pantalla-level list -- see renderGiroTree's own
        // Departamento/Área/Apartado rows, matching statusMode's own
        // by-screen rollup granularity there -- still correctly recurses
        // into any built-out Pantalla's real columns/icons rather than
        // checking a grant bit that Pantalla never independently has).
        // 'needsWeb' folds into 'partial'/'available' here, same as any
        // other non-granted, non-blocked leaf -- it isn't its own rollup
        // color, just a reason a leaf-level icon shows dashed instead of
        // plain white.
        function computeGateRollup(keys, platform) {
            if (!keys.length) return 'available';
            const states = keys.map((k) => computeGateNodeState(k, platform));
            if (states.every((s) => s === 'blocked')) return 'blocked';
            const active = states.filter((s) => s !== 'blocked');
            const grantedCount = active.filter((s) => s === 'granted').length;
            const mixed = states.some((s) => s === 'blocked' || s === 'partial');
            if (!mixed && grantedCount === active.length) return 'granted';
            if (!mixed && grantedCount === 0) return 'available';
            return 'partial';
        }
        // Toast text for a blocked click -- quotes the real reason (Estatus
        // label, or which platform Árbol Maestro hasn't enabled) off
        // whichever key buildGiroGateBlockMap recorded as actually
        // responsible, which may be an ancestor rather than the clicked
        // node itself.
        function describeMasterBlock(blockedByKey) {
            const state = getMasterGateState(blockedByKey);
            if (state.status !== DEFAULT_STATUS) {
                const opt = STATUS_OPTIONS.find((o) => o.value === state.status);
                return t('admin.giroGateBlockedByStatus', { status: opt ? t(opt.labelKey) : state.status });
            }
            const platformLabel = t(!state.webEnabled ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            return t('admin.giroGateBlockedByPlatform', { platform: platformLabel });
        }
        function showGiroToast(message) {
            if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'warning');
            else if (typeof window.showToast === 'function') window.showToast(message);
        }
        // Web/App gate icon -- a real, always-clickable <button> (never the
        // HTML disabled attribute on blocked/needsWeb, so the toast still
        // fires) styled per state via perm-tree-gate-icon-<state>. Clicking
        // a granted/available/partial icon toggles this node's platform ON
        // (if not already fully granted) or OFF (if it was), cascading over
        // every real underlying leaf (collectLeafStatusKeys -- true leaf
        // gets just itself) and skipping any that are individually blocked
        // for that platform -- mirrors applyNestedPlatform's direct,
        // no-confirm cascade, never Estatus's confirm-first one, since this
        // is a selection tree, not an Estatus editor. Turning Web off also
        // clears App on the same leaves (same rule statusMode's own
        // buildPlatformCheckbox already enforces).
        function buildGateIcon(platform, key, state) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `perm-tree-gate-icon perm-tree-gate-icon-${state}`;
            btn.title = t(platform === 'web' ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            btn.innerHTML = deviceIconSvg(platform, '');
            // grantOrderMode ("Reorden Personalizado") only ever reorders --
            // the semáforo here is read-only reference (what's already
            // granted), same as readOnly mode; Accesos Globales is the only
            // screen that ever grants/revokes through this icon.
            if (readOnly || grantOrderMode) {
                btn.disabled = true;
                return btn;
            }
            btn.addEventListener('click', () => {
                const leaves = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
                if (state === 'needsWeb') {
                    showGiroToast(t('admin.giroGateNeedsWebFirst'));
                    return;
                }
                if (state === 'blocked') {
                    const blockedKind = platform === 'web' ? 'webBlockedBy' : 'appBlockedBy';
                    const responsible = leaves.map((k) => giroGateBlockMap.get(k)).find((b) => b && b[blockedKind]);
                    showGiroToast(describeMasterBlock(responsible ? responsible[blockedKind] : key));
                    return;
                }
                applyGateToggle(platform, leaves, state !== 'granted');
            });
            return btn;
        }
        // Prende (turnOn) o apaga esa plataforma en todas las hojas dadas, saltando las que Árbol Maestro bloquea; apagar Web apaga también su App. Lo comparten el
        // semáforo de siempre (buildGateIcon) y los círculos (buildGateMarker): escriben exactamente lo mismo en grantSet.
        function applyGateToggle(platform, leaves, turnOn) {
            const lockedKeys = []; // hojas que no se pudieron quitar: son mínimo indispensable de un acceso que sigue habilitado
            leaves.forEach((leafKey) => {
                const block = giroGateBlockMap.get(leafKey) || { webBlocked: true, appBlocked: true };
                if (platform === 'web') {
                    if (block.webBlocked) return;
                    if (turnOn) grantSet.add(leafKey);
                    else if (accessRequired.has(leafKey) || accessRequired.has(leafKey + APP_SUFFIX)) lockedKeys.push(leafKey);
                    else { grantSet.delete(leafKey); grantSet.delete(leafKey + APP_SUFFIX); }
                } else {
                    if (block.appBlocked || !grantSet.has(leafKey)) return;
                    if (turnOn) grantSet.add(leafKey + APP_SUFFIX);
                    else if (accessRequired.has(leafKey + APP_SUFFIX)) lockedKeys.push(leafKey + APP_SUFFIX);
                    else grantSet.delete(leafKey + APP_SUFFIX);
                }
            });
            // Relación de Accesos: lo que se acaba de marcar trae su mínimo; lo bloqueado se avisa
            const live = recomputeAccessRules(true);
            // Lo que no se pudo quitar porque lo necesitaba el acceso que se acaba de quitar (su propio mínimo) ya no lo necesita nadie: se quita en este mismo clic (y así la cadena de lo que ese mínimo necesitaba)
            let skipped = lockedKeys;
            for (let pass = 0; pass < 4 && skipped.length; pass += 1) {
                const still = skipped.filter((k) => accessRequired.has(k) || accessRequired.has(k + APP_SUFFIX));
                if (still.length === skipped.length) break;
                skipped.filter((k) => !still.includes(k)).forEach((k) => { grantSet.delete(k); if (!k.endsWith(APP_SUFFIX)) grantSet.delete(k + APP_SUFFIX); });
                skipped = still;
                recomputeAccessRules(true);
            }
            renderStatusTree();
            announceAccessRules(live, skipped);
        }

        // ── Los círculos «En Web» / «En App» del Giro (platformStyle 'markers' con grantMode) ──────────────────────────────────────────────────
        // Mismo dibujo que los del Árbol Maestro (MARKER_ICONS, .perm-tree-pf-mk): ✓ / celular = prendido, ⊕ / celular punteado = apagado, «−» = a medias,
        // candado = bloqueado. Tocar uno prende o apaga ESA fila y TODO lo anidado debajo; en «−» el toque prende todo y el siguiente lo apaga.
        // El estado se cuenta sobre las hojas que sí se pueden tocar (las que Árbol Maestro no bloquea; en App, además, las que ya tienen Web): así un nivel
        // con una hoja bloqueada, o con hojas sin Web, no se queda en «−» para siempre y el siguiente toque sí lo apaga. Lo que se escribe en grantSet es
        // exactamente lo de siempre (applyGateToggle): Web = la llave, App = la llave + #app; el guardado no cambia.
        // { s: 'on'|'off'|'mix'|'lock', why: 'blocked'|'needsWeb'|null, by, group, leaves, targets }
        function gateMarkerInfo(key, platform) {
            const group = hasStatusChildren(key);
            const leaves = group ? collectLeafStatusKeys(key) : [key];
            const blockKind = platform === 'web' ? 'webBlocked' : 'appBlocked';
            const unblocked = leaves.filter((k) => !(giroGateBlockMap.get(k) || { webBlocked: true, appBlocked: true })[blockKind]);
            if (!unblocked.length) {
                const by = leaves.map((k) => giroGateBlockMap.get(k)).map((b) => b && b[platform === 'web' ? 'webBlockedBy' : 'appBlockedBy']).find(Boolean) || key;
                return { s: 'lock', why: 'blocked', by, group, leaves, targets: [] };
            }
            const targets = platform === 'web' ? unblocked : unblocked.filter((k) => grantSet.has(k));
            if (!targets.length) return { s: 'lock', why: 'needsWeb', by: null, group, leaves, targets };
            const on = targets.filter((k) => grantSet.has(platform === 'web' ? k : k + APP_SUFFIX)).length;
            return { s: on === targets.length ? 'on' : (on === 0 ? 'off' : 'mix'), why: null, by: null, group, leaves, targets };
        }
        // Lo cambiado sin guardar en esta fila y todo lo de abajo contra lo que había al abrir: cuántas hojas se prenden y cuántas se apagan.
        function gateMarkerPending(key, platform) {
            const leaves = hasStatusChildren(key) ? collectLeafStatusKeys(key) : [key];
            let adds = 0;
            let dels = 0;
            leaves.forEach((k) => {
                const id = platform === 'web' ? k : k + APP_SUFFIX;
                const now = grantSet.has(id);
                const was = grantBaseline.has(id);
                if (now && !was) adds += 1;
                else if (!now && was) dels += 1;
            });
            return { adds, dels };
        }
        function buildGateMarker(platform, key) {
            const info = gateMarkerInfo(key, platform);
            const platformName = t(platform === 'web' ? 'admin.masterTreePlatformWeb' : 'admin.masterTreePlatformApp');
            const params = { platform: platformName };
            let title;
            if (info.s === 'lock') {
                if (info.why === 'blocked') title = describeMasterBlock(info.by);
                else title = t(info.group ? 'admin.masterTreePfLockNoWebGroup' : 'admin.giroGateNeedsWebFirst');
            } else if (info.s === 'mix') {
                title = t('admin.masterTreePfMix', params);
            } else {
                title = t(`admin.masterTreePf${info.s === 'on' ? 'On' : 'Off'}${info.group ? 'Group' : 'Leaf'}`, params);
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `perm-tree-pf-mk perm-tree-pf-mk-${info.s}`;
            if (info.s !== 'lock') {
                const { adds, dels } = gateMarkerPending(key, platform);
                if (adds && dels) { btn.classList.add('perm-tree-pf-pend-mixed'); title += t('admin.masterTreePfPendMix'); }
                else if (adds) { btn.classList.add('perm-tree-pf-pend-added'); title += t('admin.masterTreePfPendAdd'); }
                else if (dels) { btn.classList.add('perm-tree-pf-pend-removed'); title += t('admin.masterTreePfPendDel'); }
            }
            let icon;
            if (info.s === 'lock') icon = MARKER_ICONS.lock;
            else if (info.s === 'mix') icon = MARKER_ICONS.minus;
            else if (platform === 'web') icon = info.s === 'on' ? MARKER_ICONS.check : MARKER_ICONS.plus;
            else icon = MARKER_ICONS.phone;
            btn.innerHTML = icon;
            btn.title = title;
            btn.setAttribute('aria-label', title);
            btn.setAttribute('role', 'checkbox');
            btn.setAttribute('aria-checked', info.s === 'on' ? 'true' : (info.s === 'mix' ? 'mixed' : 'false'));
            btn.setAttribute('data-help-key', platform === 'web' ? 'masterTreeWebMarker' : 'masterTreeAppMarker');
            btn.setAttribute('data-pf-platform', platform);
            btn.setAttribute('data-pf-key', key);
            // Solo lectura (y el modal de orden, que nunca otorga): el círculo se ve pero no se toca. Un candado SÍ se puede tocar: avisa por qué (como el semáforo).
            if (readOnly || grantOrderMode) {
                btn.disabled = true;
                return btn;
            }
            if (info.s === 'lock') btn.setAttribute('aria-disabled', 'true');
            btn.addEventListener('click', () => {
                if (info.s === 'lock') {
                    showGiroToast(title);
                    return;
                }
                applyGateToggle(platform, info.leaves, info.s !== 'on'); // apagado o a medias: prende todo; prendido: apaga todo
            });
            return btn;
        }
        // "Aplicar Estatus a anidados" -- same one-directional, only-ever-
        // writes-downward idea as applyNestedPlatform above, just copying
        // the Estatus select instead of a Web/App checkbox, and onto EVERY
        // descendant (any depth, any kind) instead of only leafKeys. Asks
        // first (unlike applyNestedPlatform) since a single click here can
        // silently overwrite the Estatus of a much larger, often-collapsed
        // subtree the admin never actually looked at before confirming.
        async function applyNestedStatus(key) {
            const descendantKeys = collectDescendantStatusKeys(key);
            if (!descendantKeys.length) return;
            const confirmFn = (window.Dashboard && window.Dashboard.confirm) || window.confirm;
            const message = t('admin.masterTreeApplyNestedStatusConfirm', { count: String(descendantKeys.length) });
            if (!(await confirmFn(message))) return;
            const value = getNodeState(key).status;
            descendantKeys.forEach((descKey) => {
                setNodeState(descKey, { ...getNodeState(descKey), status: value });
            });
            renderStatusTree();
        }

        // ancestorLocked cascades one level at a time: each node's own
        // Web/App checkbox is locked once anything ABOVE it (or it itself,
        // for its own children) has Web off -- computed here as we walk
        // down, never mutated, so re-enabling an ancestor's Web instantly
        // un-locks everything under it back to whatever was already there.
        function renderStatusTree() {
            statusChildrenMap = buildStatusChildrenMap();
            // El resumen del Estatus anidado se conserva si lo guardado y la forma del árbol siguen igual (ver statusStructureSig).
            if (statusViewCache && statusViewCache.sig !== statusStructureSig()) statusViewCache = null;
            statusParentMap = new Map();
            statusChildrenMap.forEach((children, parentKey) => children.forEach((childKey) => statusParentMap.set(childKey, parentKey)));
            // grantMode 'giro' -- re-derive which keys are blocked (cascaded
            // down from Árbol Maestro's own Estatus/Web/App, see
            // buildGiroGateBlockMap) on every render, same as
            // statusChildrenMap above; a no-op map read by nothing when
            // grantMode is off.
            if (grantMode) { giroGateBlockMap = buildGiroGateBlockMap(); recomputeAccessRules(false); }
            // Columnas de Giros (pieza G): lo que dice cada círculo de resumen se calcula una vez por dibujo, de abajo hacia arriba.
            if (giroState && nestedStatusStyle) rebuildGiroRollup();
            treeRoot.innerHTML = '';
            treeRoot.appendChild(buildStatusTreeHeader());
            sectionsData.forEach((section) => {
                const sectionExpanded = (forceExpandAll || expandedSections.has(section.id));
                const sectionLeafKeys = section.items.flatMap((item) => leafKeysUnder(section, item));
                const sectionStateKey = keyOf(section.id, null, null);
                // grantOrderMode ("Reorden Personalizado") -- skip this
                // whole Departamento (and everything nested under it)
                // entirely when this Giro has nothing granted anywhere
                // inside it, at every level below too (see the matching
                // subtreeHasGrant checks further down this same function
                // and in renderStatusTableColumns/renderStatusClassification/
                // renderStatusColumn/renderStatusIcons).
                if (rowFilteredOut(sectionStateKey)) return;
                // Departamento has no screen of its own to try -- 'nav'
                // preview instead shows how it looks as a navigation point
                // (its own Áreas, see buildPreviewNavWeb/App), always
                // available regardless of what's built underneath.
                const deptPreviewInfo = {
                    kind: 'nav',
                    label: t(sectionLabelKey(section)),
                    breadcrumb: '',
                    icon: section.icon,
                    children: section.items.filter((i) => !GENERAL_ITEM_IDS.includes(i.id)).map((i) => ({ id: i.id, label: t(i.labelKey, i.labelParams), icon: i.icon })),
                };
                treeRoot.appendChild(statusRow(t(sectionLabelKey(section)), 0, sectionStateKey, section.items.length ? {
                    expanded: sectionExpanded,
                    onToggle: () => {
                        if (sectionExpanded) expandedSections.delete(section.id);
                        else expandedSections.add(section.id);
                    },
                } : null, section.items.length ? { web: rollupPlatformState(sectionLeafKeys, 'web'), app: rollupPlatformState(sectionLeafKeys, 'app') } : selfStateRollup(sectionStateKey), sectionLeafKeys, false, (dragAllowed && section.id !== 'main') ? { kind: 'department', id: section.id, scope: null, onDrop: reorderDepartments } : null, deptPreviewInfo,
                    // "General" (section.id 'main') isn't really a
                    // Departamento like the others -- it's the whole app
                    // shell (Inicio/Panel/Tablero/Mensajes/...), so its own
                    // badge reads "Estructura Web" instead of the generic
                    // per-level label every real Departamento gets
                    // (confirmed live, 2026-09-17). Same departamento color,
                    // just a different name for this one row.
                    section.id === 'main'
                        ? { readOnlyLabel: t('admin.masterTreeGeneralClassification'), readOnlyColor: LEVEL_BADGES.departamento.color }
                        : buildLevelBadgeCtx('departamento')));
                if (!sectionExpanded) return;
                const itemAncestorLocked = nodeWebOff(sectionStateKey);

                // Inicio/Panel/Tablero (GENERAL_ITEM_IDS) are Pantallas, not
                // real Áreas -- sectionsData still injects them as plain
                // item-level siblings of the real áreas (see generalItems in
                // init()), which used to render them AT the Área slot,
                // wrongly badged "Área" (confirmed with the user: "son
                // pantallas, no son clasificación Área"). Grouped here under
                // a synthetic "Accesos Generales" Área instead -- same
                // reserved __general__ segment buildStatusChildrenMap uses,
                // same rollup-only container pattern as Tabla/Iconos/Botones
                // (no independent drag, just its own Estatus/Web·App like
                // every other row). Applies to 'main' too now (confirmed
                // live, 2026-09-17) -- see buildStatusChildrenMap's own
                // comment on the identical condition for why the earlier
                // 'main' exclusion no longer holds.
                const hasGeneralItems = section.items.some((i) => GENERAL_ITEM_IDS.includes(i.id));
                const generalKey = hasGeneralItems ? keyOf(section.id, '__general__', null) : null;
                const generalTreeKey = `general::${section.id}`;
                let generalChildrenVisible = false;
                if (generalKey && !rowFilteredOut(generalKey)) {
                    const generalExpanded = (forceExpandAll || expandedItems.has(generalTreeKey));
                    treeRoot.appendChild(statusRow(t('sidebar.generalAccess'), 1, generalKey, {
                        expanded: generalExpanded,
                        onToggle: () => {
                            if (generalExpanded) expandedItems.delete(generalTreeKey);
                            else expandedItems.add(generalTreeKey);
                        },
                    }, computeNodeRollup(generalKey), collectLeafStatusKeys(generalKey), itemAncestorLocked, null, null, buildLevelBadgeCtx('area')));
                    generalChildrenVisible = generalExpanded;
                }
                const generalAncestorLocked = generalKey ? (itemAncestorLocked || nodeWebOff(generalKey)) : itemAncestorLocked;

                // "Iconos de Navegación" -- the shell's own top-bar buttons
                // (NAV_ICON_ITEM_IDS), grouped one level deeper inside
                // Accesos Generales instead of as their own flat "Área" rows
                // (confirmed live, 2026-09-27: "Sí, agrúpalo así"). Same
                // rollup-only container shape as generalKey right above --
                // its own key never carries a status of its own, only the
                // combined rollup of whichever of these buttons this
                // section actually has.
                const hasNavIconItems = !!generalKey && section.items.some((i) => NAV_ICON_ITEM_IDS.includes(i.id));
                const navIconsKey = hasNavIconItems ? keyOf(section.id, '__nav_icons__', null) : null;
                const navIconsTreeKey = `nav-icons::${section.id}`;
                let navIconsChildrenVisible = false;
                if (navIconsKey && generalChildrenVisible && !rowFilteredOut(navIconsKey)) {
                    const navIconsExpanded = (forceExpandAll || expandedItems.has(navIconsTreeKey));
                    const navIconsRow = statusRow(t('menu.navIcons'), 2, navIconsKey, {
                        expanded: navIconsExpanded,
                        onToggle: () => {
                            if (navIconsExpanded) expandedItems.delete(navIconsTreeKey);
                            else expandedItems.add(navIconsTreeKey);
                        },
                    }, computeNodeRollup(navIconsKey), collectLeafStatusKeys(navIconsKey), generalAncestorLocked, null, null, buildLevelBadgeCtx('icono'));
                    // A plain container (like Accesos Generales itself), not
                    // a real Apartado -- exempt from depth-2's own uppercase
                    // treatment (see the same exemption on Inicio/Panel/
                    // Tablero below).
                    navIconsRow.classList.add('perm-tree-row-plain-case');
                    treeRoot.appendChild(navIconsRow);
                    navIconsChildrenVisible = navIconsExpanded;
                }
                const navIconsAncestorLocked = navIconsKey ? (generalAncestorLocked || nodeWebOff(navIconsKey)) : generalAncestorLocked;

                section.items.forEach((item) => {
                    const isGeneralItem = !!generalKey && GENERAL_ITEM_IDS.includes(item.id);
                    const isNavIconItem = !!navIconsKey && NAV_ICON_ITEM_IDS.includes(item.id);
                    if (isGeneralItem && !generalChildrenVisible) return;
                    if (isNavIconItem && !navIconsChildrenVisible) return;
                    const hasSubmenu = !!(item.submenu && item.submenu.length);
                    const itemKey = `${section.id}::${item.id}`;
                    const itemExpanded = (forceExpandAll || expandedItems.has(itemKey));
                    const itemLeafKeys = hasSubmenu ? leafKeysUnder(section, item) : [];
                    const itemStateKey = keyOf(section.id, item.id, null);
                    if (rowFilteredOut(itemStateKey)) return;
                    // Only real áreas reorder (never Inicio/Panel/Tablero,
                    // and never anything under 'main' -- same GENERAL_ITEM_IDS
                    // exclusion sectionsData's own construction already
                    // applies when merging generalItems ahead of areaItems).
                    // grantMode never reorders anything at all (see also the
                    // Departamento dragCtx just below, gated the same way).
                    const isRealArea = dragAllowed && section.id !== 'main' && !GENERAL_ITEM_IDS.includes(item.id);
                    // Same 'nav' idea as Departamento above, one level down
                    // -- an Área's own children are its Apartados
                    // (Catálogos/Operaciones/...).
                    const areaPreviewInfo = {
                        kind: 'nav',
                        label: t(item.labelKey, item.labelParams),
                        breadcrumb: t(sectionLabelKey(section)),
                        icon: item.icon,
                        children: hasSubmenu ? item.submenu.map((sm) => ({ id: sm.id, label: t(sm.labelKey, sm.labelParams), icon: sm.icon })) : [],
                    };
                    const itemOwnAncestorLocked = isGeneralItem ? generalAncestorLocked : (isNavIconItem ? navIconsAncestorLocked : itemAncestorLocked);
                    // Nav-icon items sit one level deeper than an ordinary
                    // main-section button (inside Iconos de Navegación,
                    // itself inside Accesos Generales) -- depthOffset is how
                    // much every one of ITS OWN descendants (only
                    // 'btn-configuracion' actually has any) must shift down
                    // by too, so a deeply nested row (e.g. Negocio
                    // Inteligente's own Control Interno columns) never ends
                    // up drawn shallower than its own parent.
                    const itemDepth = isNavIconItem ? 3 : (isGeneralItem ? 2 : 1);
                    const depthOffset = itemDepth - 1;
                    const itemRow = statusRow(t(item.labelKey, item.labelParams), itemDepth, itemStateKey, hasSubmenu ? {
                        expanded: itemExpanded,
                        onToggle: () => {
                            if (itemExpanded) expandedItems.delete(itemKey);
                            else expandedItems.add(itemKey);
                        },
                    } : null, hasSubmenu ? { web: rollupPlatformState(itemLeafKeys, 'web'), app: rollupPlatformState(itemLeafKeys, 'app') } : selfStateRollup(itemStateKey), itemLeafKeys, itemOwnAncestorLocked, isRealArea ? { kind: 'area', id: item.id, scope: section.id, onDrop: (draggedId, targetId) => reorderAreas(section.id, draggedId, targetId) } : null, areaPreviewInfo, buildLevelBadgeCtx(isNavIconItem ? 'icono' : (isGeneralItem ? 'pantalla' : 'area')));
                    // Inicio/Panel/Tablero land on depth-2, the same slot a
                    // real Apartado uses -- they're Pantallas, not Apartados,
                    // so depth-2's own uppercase treatment shouldn't apply to
                    // them (confirmed live, 2026-09-27: "porque aparecen en
                    // mayúscula inicio, panel y tablero?"). Nav-icon items
                    // sit at depth-3, which was never uppercased to begin
                    // with, so they need no exemption of their own.
                    if (isGeneralItem) itemRow.classList.add('perm-tree-row-plain-case');
                    // Iconos de Navegación's own buttons render AFTER
                    // Inicio/Panel/Tablero (this whole forEach keeps
                    // menu.json's own item order, never regrouped by
                    // isNavIconItem), so they aren't DOM-contiguous with
                    // their own header row above -- depth+order alone can't
                    // tell MobileTreeNav.js's generic child-scan that a
                    // depth-2 Inicio/Panel/Tablero row in between isn't the
                    // end of "Iconos de Navegación"'s own children. This
                    // explicit stamp is that adapter's one escape hatch
                    // (see childrenOf there); purely additive, no visual or
                    // behavioral change here.
                    if (isNavIconItem) itemRow.dataset.parentKey = navIconsKey;
                    treeRoot.appendChild(itemRow);
                    if (!hasSubmenu || !itemExpanded) return;
                    const smAncestorLocked = itemOwnAncestorLocked || nodeWebOff(itemStateKey);
                    // Apartado (Catálogos/Operaciones/...) only reorders
                    // among its own área's siblings -- same isRealArea
                    // guard as Área itself, since a non-área item (Inicio/
                    // Panel/Tablero) never has real apartado children here.
                    const apartadoScope = `${section.id}::${item.id}`;
                    const smDepth = itemDepth + 1;
                    const subSmDepth = itemDepth + 2;

                    item.submenu.forEach((sm) => {
                        const hasSubSubmenu = !!(sm.submenu && sm.submenu.length);
                        const smStateKey = keyOf(section.id, item.id, sm.id);
                        if (rowFilteredOut(smStateKey)) return;
                        const apartadoDragCtx = isRealArea ? { kind: 'apartado', id: sm.id, scope: apartadoScope, onDrop: (draggedId, targetId) => reorderApartados(section.id, item.id, draggedId, targetId) } : null;
                        // Same 'nav' idea one level deeper still -- an
                        // Apartado's own children are its Pantallas (a
                        // standalone one, e.g. under 'main', is excluded --
                        // same reasoning as pantallaDragCtx below, it isn't
                        // really one of THIS apartado's own screens).
                        const apartadoPreviewInfo = {
                            kind: 'nav',
                            label: t(sm.labelKey, sm.labelParams),
                            breadcrumb: `${t(sectionLabelKey(section))} › ${t(item.labelKey, item.labelParams)}`,
                            icon: sm.icon,
                            children: hasSubSubmenu ? sm.submenu.filter((s) => !s.standalone).map((subSm) => ({ id: subSm.id, label: t(subSm.labelKey, subSm.labelParams), icon: subSm.icon })) : [],
                        };
                        if (!hasSubSubmenu) {
                            treeRoot.appendChild(statusRow(t(sm.labelKey, sm.labelParams), smDepth, smStateKey, null, selfStateRollup(smStateKey), null, smAncestorLocked, apartadoDragCtx, apartadoPreviewInfo, buildLevelBadgeCtx('apartado')));
                            return;
                        }

                        const smKey = `${section.id}::${item.id}::${sm.id}`;
                        const smExpandedNow = (forceExpandAll || expandedItems.has(smKey));
                        const smLeafKeys = leafKeysUnderSm(section, item, sm);
                        treeRoot.appendChild(statusRow(t(sm.labelKey, sm.labelParams), smDepth, smStateKey, {
                            expanded: smExpandedNow,
                            onToggle: () => {
                                if (smExpandedNow) expandedItems.delete(smKey);
                                else expandedItems.add(smKey);
                            },
                        }, { web: rollupPlatformState(smLeafKeys, 'web'), app: rollupPlatformState(smLeafKeys, 'app') }, smLeafKeys, smAncestorLocked, apartadoDragCtx, apartadoPreviewInfo, buildLevelBadgeCtx('apartado')));
                        if (!smExpandedNow) return;
                        const subSmAncestorLocked = smAncestorLocked || nodeWebOff(smStateKey);
                        // Pantalla only reorders among its own apartado's
                        // siblings -- same isRealArea guard as Área/Apartado
                        // (a standalone pantalla, e.g. under 'main', is
                        // never draggable either way).
                        const pantallaScope = `${section.id}::${item.id}::${sm.id}`;

                        sm.submenu.forEach((subSm) => {
                            const key = subSm.standalone
                                ? keyOf(section.id, subSm.id, null)
                                : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`);
                            if (rowFilteredOut(key)) return;
                            const subHasDetail = subSmHasDetail(subSm);
                            const subDetailKey = `subdetail::${section.id}::${item.id}::${sm.id}::${subSm.id}`;
                            const subDetailExpanded = expandedItems.has(subDetailKey);
                            const pantallaDragCtx = (isRealArea && !subSm.standalone)
                                ? { kind: 'pantalla', id: subSm.id, scope: pantallaScope, onDrop: (draggedId, targetId) => reorderPantallas(section.id, item.id, sm.id, draggedId, targetId) }
                                : null;
                            // Vista Previa only for a real Pantalla node (not
                            // a standalone Departamento/Área/C.Costos button
                            // displayed nested here -- those aren't a table/
                            // form screen with a column structure to preview).
                            const previewInfo = subSm.standalone ? null : {
                                kind: 'pantalla',
                                label: t(subSm.labelKey, subSm.labelParams),
                                breadcrumb: `${t(sectionLabelKey(section))} › ${t(item.labelKey, item.labelParams)} › ${t(sm.labelKey, sm.labelParams)}`,
                                icon: subSm.icon,
                                node: subSm,
                            };
                            treeRoot.appendChild(statusRow(t(subSm.labelKey, subSm.labelParams), subSmDepth, key, subHasDetail ? {
                                expanded: subDetailExpanded,
                                onToggle: () => {
                                    if (subDetailExpanded) expandedItems.delete(subDetailKey);
                                    else expandedItems.add(subDetailKey);
                                },
                            } : null, hasStatusChildren(key) ? computeNodeRollup(key) : selfStateRollup(key), null, subSmAncestorLocked, pantallaDragCtx, previewInfo, buildLevelBadgeCtx('pantalla')));
                            if (subHasDetail && subDetailExpanded) {
                                const detailAncestorLocked = subSmAncestorLocked || nodeWebOff(key);
                                // Order matches the agreed screen shape --
                                // Botones, Iconos Personalizados, Tabla,
                                // always in that order, each an independent
                                // sibling (see renderStatusButtons' own
                                // comment for why Botones moved out of Tabla).
                                const botonesNode = (subSm.submenu || []).find((e) => e.isClassification && e.id === 'class-botones');
                                if (botonesNode && botonesNode.submenu && botonesNode.submenu.length
                                    && !rowFilteredOut(keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${botonesNode.id}`))) {
                                    renderStatusButtons(treeRoot, section, item, sm, subSm, detailAncestorLocked, depthOffset);
                                }
                                if (subSm.iconsSubmenu && subSm.iconsSubmenu.length
                                    && !rowFilteredOut(keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__icons__`))) {
                                    renderStatusIcons(treeRoot, section, item, sm, subSm, detailAncestorLocked, depthOffset);
                                }
                                if (subSm.submenu && subSm.submenu.length
                                    && !rowFilteredOut(keyOf(section.id, item.id, `${sm.id}/${subSm.id}/__table__`))) {
                                    renderStatusTableColumns(treeRoot, section, item, sm, subSm, detailAncestorLocked, depthOffset);
                                }
                            }
                        });
                    });
                });
            });
            // forceExpandAll (buscador de la App, ver su declaración arriba): ese render solo sirve para leer los nombres de todas las
            // filas y el árbol está fuera de pantalla, así que se saltan las pasadas de medición y las líneas guía. drawNestGuides lee
            // getBoundingClientRect de cada fila tras escribir estilos (un reflujo por fila): con ~1 400 filas tardaba ~100 s.
            // Al apagar la bandera, setForceExpandAll() vuelve a dibujar con todo normal.
            if (!forceExpandAll) {
                alignLabelColumnWidth();
                applyStatusAbbreviations();
                drawNestGuides();
            }
            // Defensive reset -- seen live scrolled to a non-zero position
            // on load in Chrome's device-toolbar responsive mode (label
            // start hidden, Estatus/Web·App fully visible instead), not
            // reproducible with a plain resized browser window locally.
            // Whatever the exact cause, showing the start of every row by
            // default is the only sane behavior for a freshly rendered
            // tree, so pin it explicitly rather than trust the browser's
            // own post-layout scroll position.
            treeRoot.scrollLeft = 0;
        }

        function render() {
            // statusMode has no checkboxes, no App column, no rollup math --
            // an entirely separate render path (see renderStatusTree above).
            // Everything below this guard is the original checkbox-tree
            // renderer, untouched and unreachable when statusMode is on.
            // grantMode ('giro') reuses this SAME statusMode render path --
            // réplica del árbol maestro means literally the same tree/rows,
            // not a second copy of it (see statusRow's own grantMode branch
            // for the one thing that's actually different: the Web/App
            // cell). Everything else below this guard is the original
            // checkbox-tree renderer, untouched and unreachable in either
            // statusMode or grantMode.
            if (statusMode || grantMode) {
                renderStatusTree();
                return;
            }
            // Relación de Accesos (personas): lo que se acaba de operar trae su mínimo, y se recalculan el candado y lo recomendado antes de dibujar
            recomputePersonRules();
            treeRoot.innerHTML = '';
            if (appColumnEnabled || checkCircleStyle) treeRoot.appendChild(buildAppColumnHeader());
            sectionsData.forEach((section) => {
                // A department section (anything but 'main') is gated as a
                // whole by its own MODULE_CATALOG key — 'main' itself is
                // core navigation and never blocked (individual buttons
                // inside it are gated one at a time below instead).
                const sectionBlocked = readOnly && section.id !== 'main' && !isModuleEnabled(section.id);
                const sectionLeafKeys = section.items.flatMap((item) => leafKeysUnder(section, item));
                const sectionExpanded = (forceExpandAll || expandedSections.has(section.id));
                const sectionRow = buildRow(t(sectionLabelKey(section)), 0, section.items.length ? {
                    expanded: sectionExpanded,
                    onToggle: () => {
                        if (sectionExpanded) expandedSections.delete(section.id);
                        else expandedSections.add(section.id);
                    },
                } : null, sectionBlocked, computeAppToggle(sectionLeafKeys));
                if (!readOnly) {
                    const sectionState = containerState(sectionLeafKeys);
                    sectionRow.input.checked = sectionState.checked;
                    sectionRow.input.indeterminate = sectionState.indeterminate;
                    if (sectionState.locked) applyLimitLock(sectionRow, firstLimitReason(sectionLeafKeys), false);
                    markPersonRow(sectionRow, keyOf(section.id, null, null));
                    sectionRow.input.addEventListener('change', () => {
                        setKeys(sectionLeafKeys, sectionRow.input.checked);
                        section.items.forEach((item) => {
                            detailedSubSmUnder(item).forEach(({ sm, subSm }) => {
                                cascadeSubSmDetail(section, item, sm, subSm, sectionRow.input.checked);
                            });
                        });
                        render();
                    });
                }
                treeRoot.appendChild(sectionRow.row);
                if (!sectionExpanded) return;

                section.items.forEach((item) => {
                    // Only a handful of 'main' buttons are individually
                    // module-gated (MAIN_MODULE_ITEM_IDS) — everything else
                    // (Inicio, Panel, Tablero, and every department's own
                    // Catálogos/Operaciones/... items) only inherits its
                    // section's blocked state, since there's no finer-grained
                    // contract below the module/department level.
                    const itemBlocked = sectionBlocked
                        || (readOnly && section.id === 'main' && MAIN_MODULE_ITEM_IDS.includes(item.id) && !isModuleEnabled(item.id));
                    const itemLeafKeys = leafKeysUnder(section, item);
                    const hasSubmenu = !!(item.submenu && item.submenu.length);
                    const itemKey = `${section.id}::${item.id}`;
                    const itemExpanded = (forceExpandAll || expandedItems.has(itemKey));
                    const itemRow = buildRow(t(item.labelKey, item.labelParams), 1, hasSubmenu ? {
                        expanded: itemExpanded,
                        onToggle: () => {
                            if (itemExpanded) expandedItems.delete(itemKey);
                            else expandedItems.add(itemKey);
                        },
                    } : null, itemBlocked, computeAppToggle(itemLeafKeys));
                    if (!readOnly) {
                        const itemState = containerState(itemLeafKeys);
                        itemRow.input.checked = itemState.checked;
                        itemRow.input.indeterminate = itemState.indeterminate;
                        if (itemState.locked) applyLimitLock(itemRow, firstLimitReason(itemLeafKeys), false);
                        markPersonRow(itemRow, keyOf(section.id, item.id, null));
                        itemRow.input.addEventListener('change', () => {
                            setKeys(itemLeafKeys, itemRow.input.checked);
                            detailedSubSmUnder(item).forEach(({ sm, subSm }) => {
                                cascadeSubSmDetail(section, item, sm, subSm, itemRow.input.checked);
                            });
                            render();
                        });
                    }
                    treeRoot.appendChild(itemRow.row);
                    if (!hasSubmenu || !itemExpanded) return;

                    item.submenu.forEach((sm) => {
                        const hasSubSubmenu = !!(sm.submenu && sm.submenu.length);
                        if (!hasSubSubmenu) {
                            const key = keyOf(section.id, item.id, sm.id);
                            const smRow = buildRow(t(sm.labelKey, sm.labelParams), 2, null, itemBlocked, computeAppToggle([key]));
                            if (!readOnly) {
                                smRow.input.checked = grantSet.has(key);
                                smRow.input.addEventListener('change', () => {
                                    setKeys([key], smRow.input.checked);
                                    render();
                                });
                                applyLimitLock(smRow, limitReasonKey(key), smRow.input.checked);
                                markPersonRow(smRow, key);
                            }
                            treeRoot.appendChild(smRow.row);
                            return;
                        }

                        // One more level down (e.g. "Administración del
                        // Negocio" or "Configuración de Botones" nested
                        // inside "Configuración") — reuses expandedItems
                        // with a 3-part key, distinct from the 2-part
                        // item-level keys above. subSm's own key is always
                        // its plain compound form — a pantalla's table
                        // columns (see renderTableColumns below) are
                        // rendered separately and never count toward this.
                        const smLeafKeys = sm.submenu.map((subSm) => (
                            subSm.standalone ? keyOf(section.id, subSm.id, null) : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`)
                        ));
                        const smKey = `${section.id}::${item.id}::${sm.id}`;
                        const smExpandedNow = (forceExpandAll || expandedItems.has(smKey));
                        const smRow = buildRow(t(sm.labelKey, sm.labelParams), 2, {
                            expanded: smExpandedNow,
                            onToggle: () => {
                                if (smExpandedNow) expandedItems.delete(smKey);
                                else expandedItems.add(smKey);
                            },
                        }, itemBlocked, computeAppToggle(smLeafKeys));
                        if (!readOnly) {
                            const smState = containerState(smLeafKeys);
                            smRow.input.checked = smState.checked;
                            smRow.input.indeterminate = smState.indeterminate;
                            if (smState.locked) applyLimitLock(smRow, firstLimitReason(smLeafKeys), false);
                            markPersonRow(smRow, smKey);
                            smRow.input.addEventListener('change', () => {
                                setKeys(smLeafKeys, smRow.input.checked);
                                sm.submenu.forEach((subSm) => {
                                    if (subSm.standalone || !subSmHasDetail(subSm)) return;
                                    cascadeSubSmDetail(section, item, sm, subSm, smRow.input.checked);
                                });
                                render();
                            });
                        }
                        treeRoot.appendChild(smRow.row);
                        if (!smExpandedNow) return;

                        sm.submenu.forEach((subSm) => {
                            const key = subSm.standalone
                                ? keyOf(section.id, subSm.id, null)
                                : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`);
                            // standalone rows (Departamento/Área/C. Costos —
                            // see BUTTON_CONFIG_ITEM_IDS below) are only
                            // DISPLAYED nested here; they're each their own
                            // real 'main' item with their own module key, so
                            // (unlike the ab-* Administración del Negocio
                            // screens next to them, which have no module key
                            // of their own) they need their own check on top
                            // of whatever their parent already inherited —
                            // otherwise they always showed enabled just
                            // because "Configuración" itself was.
                            const subBlocked = itemBlocked
                                || (readOnly && subSm.standalone && MAIN_MODULE_ITEM_IDS.includes(subSm.id) && !isModuleEnabled(subSm.id));

                            // subSm's OWN checkbox is always a plain,
                            // independent leaf — "can see this pantalla" —
                            // regardless of whether it also has a Tabla of
                            // columns. Never a rollup of its columns (see
                            // leafKeysUnder's comment for why). When it DOES
                            // have a table/icons, its row also gets its own
                            // chevron (on top of the checkbox) so the whole
                            // "Tabla <X>" block below can be folded away as
                            // one unit — before this, only "Tabla <X>"'s own
                            // inner heading could collapse; the pantalla row
                            // itself couldn't, so its table always took up
                            // space even when you just wanted the pantalla's
                            // own checkbox in view.
                            const subHasDetail = subSmHasDetail(subSm);
                            const subDetailKey = `subdetail::${section.id}::${item.id}::${sm.id}::${subSm.id}`;
                            const subDetailExpanded = expandedItems.has(subDetailKey);
                            const subRow = buildRow(t(subSm.labelKey, subSm.labelParams), 3, subHasDetail ? {
                                expanded: subDetailExpanded,
                                onToggle: () => {
                                    if (subDetailExpanded) expandedItems.delete(subDetailKey);
                                    else expandedItems.add(subDetailKey);
                                },
                            } : null, subBlocked, computeAppToggle([key]));
                            if (!readOnly) {
                                let subChecked = grantSet.has(key);
                                let subIndeterminate = false;
                                if (subHasDetail) {
                                    const { total, coveredCount } = subSmDetailCoverage(section, item, sm, subSm);
                                    if (total > 0 && coveredCount === total && (!isLimitLocked(key) || grantSet.has(key))) {
                                        // Every column/icon underneath is already
                                        // covered by hand -- heal the pantalla's own
                                        // key too, so it genuinely IS fully granted
                                        // (keeps Área/Categoría/Departamento's own
                                        // counts, which read this same key, accurate)
                                        // instead of just LOOKING checked.
                                        grantSet.add(key);
                                        subChecked = true;
                                    } else if (!subChecked && total > 0 && coveredCount > 0) {
                                        // Partial coverage the user built by hand
                                        // without ever checking the pantalla itself --
                                        // shown as a hint only, same as Control Interno
                                        // reflecting Área. Never revokes an explicit
                                        // pantalla-level check made earlier (that stays
                                        // solid even if a column was unchecked after).
                                        subIndeterminate = true;
                                    }
                                }
                                subRow.input.checked = subChecked;
                                subRow.input.indeterminate = subIndeterminate;
                                applyLimitLock(subRow, limitReasonKey(key), subChecked);
                                markPersonRow(subRow, key);
                                subRow.input.addEventListener('change', () => {
                                    setKeys([key], subRow.input.checked);
                                    // Checking/unchecking the pantalla itself
                                    // also cascades into its own Tabla/Iconos
                                    // (if it has any) -- same "check the
                                    // container, get everything nested" the
                                    // Control Interno group already does one
                                    // level in, just one level further out.
                                    // Each column still only ever gets Solo
                                    // Ver from this (never Ver y Operar/
                                    // Editar/Autorizar) -- those stay a
                                    // deliberate per-column choice, this only
                                    // guarantees "at least visible".
                                    if (subHasDetail) {
                                        cascadeSubSmDetail(section, item, sm, subSm, subRow.input.checked);
                                    }
                                    render();
                                });
                            }
                            treeRoot.appendChild(subRow.row);

                            if (subHasDetail && subDetailExpanded) {
                                if (subSm.submenu && subSm.submenu.length) {
                                    renderTableColumns(treeRoot, section, item, sm, subSm, subBlocked);
                                }
                                if (subSm.iconsSubmenu && subSm.iconsSubmenu.length) {
                                    renderIconPermissions(treeRoot, section, item, sm, subSm, subBlocked);
                                }
                            }
                        });
                    });
                });
            });
        }

        return {
            async init(initialGrants, initialCosts, initialClassificationOverrides) {
                const { sections: allSections, areaCategories, areaOverrides, areas, blankApartados } = await loadMenuData();
                // 'main' (Inicio, Tablero, Administración del Negocio, etc.)
                // is core navigation, not a contracted module — always shown
                // regardless of which módulos the client has contracted.
                const mainSection = allSections.find((s) => s.id === 'main');
                // Inicio/Panel/Tablero repeat inside every department here —
                // grantable per area, not just once under General — on top
                // of the shared category template (Catálogos, Operaciones,
                // ...) every department already gets.
                const generalItems = (mainSection?.items || []).filter((i) => GENERAL_ITEM_IDS.includes(i.id));
                const scopedSections = allowedSectionIds
                    ? allSections.filter((s) => s.id === 'main' || allowedSectionIds.includes(s.id))
                    : allSections;
                // Reorder the real departments (never 'main', see the
                // departmentOrder param note on create() above) -- anything
                // not explicitly ordered yet (a department added to
                // menu.json after this order was last saved) keeps its
                // original relative position, appended after the ordered
                // ones, so a new department is never silently hidden (see
                // applyOrder above).
                const filtered = [
                    ...scopedSections.filter((s) => s.id === 'main'),
                    ...applyOrder(scopedSections.filter((s) => s.id !== 'main'), departmentOrder),
                ];
                // Every department section is just a placeholder in
                // menu.json now (items: []) — the actual grantable
                // categories/pantallas (Catálogos, Operaciones, ...) live
                // once in the shared areaCategories template and apply the
                // same way to every department, so swap them in here
                // instead of using the section's own (empty) items.
                // "Administración del Negocio" (admin-business) is excluded
                // as its own top-level row here — it only ever appears
                // nested inside "Configuración" (see the swap below), so it
                // doesn't also show up as a duplicate top-level "button".
                // Its 9 pantallas are the SAME data the real topbar
                // dropdown uses (renderBusinessAdminSettingsMenu in
                // Dashboard.js) — reused here, not duplicated in menu.json.
                const adminBusinessItem = mainSection?.items.find((i) => i.id === 'admin-business');
                // Salir/Departamento/Área/C. Costos are each their own real
                // 'main' item (so Dashboard.js's double-gate with
                // MODULE_CATALOG keeps working unchanged for the latter 3),
                // but only ever DISPLAYED nested inside "Configuración de
                // Botones" — never as their own top-level "General" rows.
                // `standalone: true` (handled in leafKeysUnder/render above)
                // keeps each one's own itemId as its grant key instead of a
                // compound one, since they're independent items just shown
                // deeper, not genuinely owned by btn-config-botones.
                const BUTTON_CONFIG_ITEM_IDS = ['btn-salir', 'btn-departamento', 'btn-area', 'btn-cc'];
                const buttonConfigItems = BUTTON_CONFIG_ITEM_IDS
                    .map((id) => mainSection?.items.find((i) => i.id === id))
                    .filter(Boolean)
                    .map((i) => ({ ...i, standalone: true }));
                // Centros de Costo aren't a static menu.json catalog like
                // departments — they're created on the fly per client (see
                // Business-CentrosCosto.html), so this list comes in as a
                // param instead of being read from loadMenuData(). Each one
                // becomes its own grantable leaf; labelKey is the raw
                // "CODE - Name" text rather than an i18n key, which t()
                // already falls back to displaying as-is for unknown keys.
                const costCentersItem = costCenters.length
                    ? {
                        id: 'cc-list',
                        labelKey: 'sidebar.costCenters',
                        submenu: costCenters.map((cc) => ({ id: `cc-${cc.id}`, labelKey: `${cc.code} - ${cc.name}` })),
                    }
                    : null;
                sectionsData = filtered.map((s) => {
                    if (s.id !== 'main') {
                        // Área is a real level now (Departamento > Área >
                        // Apartado > Pantalla > Columna): each área in this
                        // department becomes its own item, carrying its OWN
                        // resolved category list — a pantalla belongs to
                        // exactly one área, not merged across all of them.
                        // areaOrder (see create()'s own param note) is keyed
                        // by department sectionId -- each department reorders
                        // its own áreas independently, same cascade idea as
                        // departmentOrder itself just one level down.
                        const deptAreas = applyOrder((areas && areas[s.id]) || GENERIC_AREAS, areaOrder && areaOrder[s.id]);
                        // apartadoOrder is keyed by "sectionId::areaId" --
                        // each área reorders its own apartados (Catálogos/
                        // Operaciones/...) independently, same cascade idea
                        // one level deeper still.
                        const areaItems = deptAreas.map((area) => {
                            const apartados = applyOrder(
                                categoriesForArea(s.id, area.id, areaCategories || [], areaOverrides, blankApartados),
                                apartadoOrder && apartadoOrder[`${s.id}::${area.id}`],
                            );
                            return {
                                id: area.id,
                                labelKey: area.labelKey,
                                labelParams: area.labelParams,
                                // Wrapped in [...], and EACH apartado below
                                // also cloned (never just passed through as
                                // `cat`) -- categoriesForArea returns the
                                // SHARED areaCategories template itself (not
                                // a copy) for any área/apartado with no
                                // override of its own, submenu (pantallas)
                                // included. Without cloning both levels,
                                // reorderApartados/reorderPantallas's
                                // in-place splice on ONE área would silently
                                // reorder every OTHER área still sharing
                                // that same template object too --
                                // confirmed live for apartados before this
                                // fix (dragging one área's apartado moved it
                                // for a sibling área as well); pantallaOrder
                                // and columnOrder are deeper still, same
                                // risk in principle -- each Pantalla object
                                // (and each of ITS classifications' own
                                // submenu) gets cloned too below, not just
                                // passed through, for the exact same reason.
                                submenu: apartados.map((cat) => ({
                                    ...cat,
                                    submenu: cat.submenu
                                        ? [...applyOrder(cat.submenu, pantallaOrder && pantallaOrder[`${s.id}::${area.id}::${cat.id}`])].map((subSm) => {
                                            if (subSm.standalone || !subSm.submenu) return subSm;
                                            return {
                                                ...subSm,
                                                submenu: subSm.submenu.map((entry) => {
                                                    if (!entry.isClassification || !entry.submenu) return entry;
                                                    const colKey = `${s.id}::${area.id}::${cat.id}::${subSm.id}::${entry.id}`;
                                                    return { ...entry, submenu: [...applyOrder(entry.submenu, columnOrder && columnOrder[colKey])] };
                                                }),
                                            };
                                        })
                                        : cat.submenu,
                                })),
                            };
                        });
                        return { ...s, items: [...generalItems, ...areaItems] };
                    }
                    const items = s.items
                        .filter((i) => i.id !== 'admin-business' && !BUTTON_CONFIG_ITEM_IDS.includes(i.id))
                        .map((i) => {
                            if (i.id !== 'btn-configuracion' || !i.submenu) return i;
                            return {
                                ...i,
                                submenu: i.submenu.map((sm) => {
                                    if (sm.id === 'btn-admin-negocio' && adminBusinessItem) {
                                        return { id: 'btn-admin-negocio', labelKey: sm.labelKey, labelParams: sm.labelParams, submenu: adminBusinessItem.submenu };
                                    }
                                    if (sm.id === 'btn-config-botones' && buttonConfigItems.length) {
                                        return { id: 'btn-config-botones', labelKey: sm.labelKey, labelParams: sm.labelParams, submenu: buttonConfigItems };
                                    }
                                    return sm;
                                }),
                            };
                        });
                    return { ...s, items: costCentersItem ? [...items, costCentersItem] : items };
                });
                // Organizational hierarchy (Empresa > Sucursal > Centro de
                // Costos) -- statusMode only, a sibling of 'main'/"General"
                // (its own top-level section) so it gets the exact same
                // Estatus/Web·App/$ cost row every other department gets,
                // for free, via the same generic rendering code below. A
                // synthetic section with no data/menu.json backing on
                // purpose -- it represents SGN's own org hierarchy for the
                // future Holding cost-mirroring feature (see the Holding
                // roadmap), never a real navigable screen, so it must never
                // show up in the ordinary Puesto de Trabajo/Accesos y
                // Permisos grant trees every other PermissionTree.js caller
                // builds straight from menu.json.
                if (statusMode) {
                    sectionsData = [...sectionsData, {
                        id: 'org-empresa',
                        icon: 'bx-buildings',
                        items: [{
                            id: 'org-sucursal',
                            labelKey: 'menu.orgSucursal',
                            icon: 'bx-git-branch',
                            submenu: [
                                { id: 'org-centro-costos', labelKey: 'menu.orgCentroCostos', icon: 'bx-purchase-tag-alt' },
                            ],
                        }],
                    }];
                }
                // statusMode never builds a grantSet at all -- initialGrants
                // here is really a [{sectionId,itemId,submenuId,status,
                // webEnabled,appEnabled}] list (see getMasterPermissionStatuses
                // in db.js); a node missing from it, or explicitly at every
                // default value, needs no entry in statusMap (same "only
                // exceptions get stored" convention the server side already
                // uses). Returns before any of the grant-only setup below
                // (expand(), showAppTab's app-screens fetch) ever runs.
                if (statusMode) {
                    statusViewCache = null;
                    statusMap = new Map();
                    statusLabelMap = new Map();
                    (initialGrants || []).forEach((s) => {
                        if (!s) return;
                        const status = s.status || DEFAULT_STATUS;
                        const webEnabled = s.webEnabled !== false;
                        const appEnabled = s.appEnabled === true;
                        if (status === DEFAULT_STATUS && webEnabled && !appEnabled) return;
                        statusMap.set(keyOf(s.sectionId, s.itemId, s.submenuId), { status, webEnabled, appEnabled });
                    });
                    // Same sparse "absent = 0" convention as statusMap above
                    // (see master_permission_cost in db.js) -- a node never
                    // priced needs no entry here at all.
                    costMap = new Map();
                    (initialCosts || []).forEach((c) => {
                        if (!c) return;
                        const web = Number(c.web) || 0;
                        const app = Number(c.app) || 0;
                        if (!web && !app) return;
                        costMap.set(keyOf(c.sectionId, c.itemId, c.submenuId), { web, app });
                    });
                    // See classificationOverrides' own comment above -- a
                    // column never reclassified needs no entry here either.
                    classificationOverrides = new Map();
                    (initialClassificationOverrides || []).forEach((o) => {
                        if (!o || !o.nodeKey || !o.classificationId) return;
                        classificationOverrides.set(o.nodeKey, { classificationId: o.classificationId, classificationLabel: o.classificationLabel || null });
                    });
                    // Self-fetched (not readOnly, since a read-only status
                    // tree -- e.g. Giro's future "réplica" -- has nowhere to
                    // show a picker and no reason to pay for this round
                    // trip). Failure just leaves every pill uncolored
                    // (neutral fallback in the badge CSS) rather than
                    // blocking the tree from rendering at all.
                    classificationColors = new Map();
                    classificationTextColors = new Map();
                    if (!readOnly) {
                        try {
                            const colorsRes = await fetch('/api/admin/master-permission-classification-colors', { credentials: 'include' });
                            if (colorsRes.ok) {
                                const colorsData = await colorsRes.json();
                                (colorsData.colors || []).forEach((c) => {
                                    if (c && c.classificationId && c.color) classificationColors.set(c.classificationId, c.color);
                                    if (c && c.classificationId && c.textColor) classificationTextColors.set(c.classificationId, c.textColor);
                                });
                            }
                        } catch {
                            // offline/transient -- see comment above.
                        }
                    }
                    // Baseline starts identical to what was just loaded --
                    // nothing is "pending" right after opening the screen,
                    // only once you start actually changing something.
                    applyBaseline(initialGrants);
                    expandedSections = new Set();
                    expandedItems = new Set();
                    // Columnas de Giros (pieza G): solo el Árbol Maestro Web las pide (opción giroColumns); sin ella, todo sigue exactamente igual.
                    if (nestedStatusStyle && giroColumns) initGiroState(giroColumns);
                    else giroState = null;
                    render();
                    // alignLabelColumnWidth measures each label on a canvas
                    // using getComputedStyle's OWN font string (e.g.
                    // "Poppins, sans-serif") -- but the canvas can only
                    // ever draw with whatever font is ACTUALLY loaded yet,
                    // so on a fresh page load (before the Google Font
                    // finishes fetching) it silently measures with the
                    // browser's own fallback serif/sans-serif instead,
                    // whose per-character widths don't match Poppins'.
                    // Longer labels accumulate more error than short ones,
                    // so a long deeply-nested Columna label drifted out of
                    // alignment with a short Departamento label even
                    // though both used the exact same (wrong, that one
                    // frame) measurement logic -- confirmed live, and
                    // never reproduced testing locally where the font was
                    // already cached from an earlier run. document.fonts.
                    // ready resolves once every CSS-declared font is
                    // actually usable, so re-rendering then re-measures
                    // with the real metrics -- a no-op re-render if the
                    // font had already loaded by the first render.
                    if (document.fonts && document.fonts.ready) {
                        document.fonts.ready.then(() => { if (statusMode) render(); });
                    }
                    return;
                }
                // grantMode 'giro' -- réplica del árbol maestro: reuses the
                // EXACT same statusMap/costMap this screen's rows already
                // read for the rollup icon/Estatus badge/$ cost cells
                // (see renderStatusTree/statusRow above, completely
                // unmodified), just populated from Árbol Maestro's own
                // read-only master_permission_status/master_permission_cost
                // payloads (masterGate/masterCosts) instead of a
                // caller-editable initialGrants/initialCosts pair --
                // statusRow's own grantMode branch disables the Estatus
                // select and the cost inputs, so this screen only ever
                // READS those two maps, never writes them back.
                // grantSet -- what THIS Giro has actually selected -- is
                // the one thing that IS caller-editable here, seeded
                // directly from initialGrants (already leaf-precise
                // {sectionId,itemId,submenuId} rows, exactly what
                // getGrants() below returns and sector_grants stores; no
                // expand() needed, that only exists to broaden a coarser
                // legacy grant into every leaf it implies).
                if (grantMode) {
                    // Las clasificaciones de columna de este nivel (el 3er argumento de init, igual que en el Árbol Maestro): sin ellas
                    // la réplica agrupa las columnas solo como las trae menu.json. Aquí el selector de clasificación es de solo lectura.
                    classificationOverrides = new Map();
                    (initialClassificationOverrides || []).forEach((o) => {
                        if (!o || !o.nodeKey || !o.classificationId) return;
                        classificationOverrides.set(o.nodeKey, { classificationId: o.classificationId, classificationLabel: o.classificationLabel || null, from: o.from });
                    });
                    grantSet = new Set((initialGrants || []).map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
                    masterGateMap = new Map();
                    (masterGate || []).forEach((s) => {
                        if (!s) return;
                        masterGateMap.set(keyOf(s.sectionId, s.itemId, s.submenuId), {
                            status: s.status || DEFAULT_STATUS,
                            webEnabled: s.webEnabled !== false,
                            appEnabled: s.appEnabled === true,
                        });
                    });
                    statusViewCache = null;
                    statusMap = new Map(masterGateMap);
                    statusLabelMap = new Map();
                    costMap = new Map();
                    (masterCosts || []).forEach((c) => {
                        if (!c) return;
                        const web = Number(c.web) || 0;
                        const app = Number(c.app) || 0;
                        if (!web && !app) return;
                        costMap.set(keyOf(c.sectionId, c.itemId, c.submenuId), { web, app });
                    });
                    expandedSections = new Set();
                    expandedItems = new Set();
                    // Relación de Accesos: al abrir, lo mínimo de lo que el Giro ya tiene habilitado queda marcado (sin avisar: es lo que el servidor también haría al guardar)
                    giroGateBlockMap = buildGiroGateBlockMap();
                    recomputeAccessRules(true);
                    grantBaseline = new Set(grantSet);
                    render();
                    if (document.fonts && document.fonts.ready) {
                        document.fonts.ready.then(() => { if (grantMode) render(); });
                    }
                    return;
                }
                // Árbol por Nivel: las clasificaciones de columna de este nivel (opción `classOverrides`).
                classificationOverrides = new Map();
                (classOverrides || []).forEach((o) => {
                    if (!o || !o.nodeKey || !o.classificationId) return;
                    classificationOverrides.set(o.nodeKey, { classificationId: o.classificationId, classificationLabel: o.classificationLabel || null, from: o.from });
                });
                grantSet = expand(initialGrants || []);
                // Column-permission grants (Solo Ver/Ver y Operar/Editar/
                // Autorizar) are always already leaf-level, and their
                // section/item never go through leafKeysUnder/expand()
                // (see renderTableColumns) — union them in directly so
                // they still render checked. Harmless no-op for every
                // other already-leaf grant, since expand() would already
                // have added those via its exact-match branch.
                (initialGrants || []).forEach((g) => grantSet.add(keyOf(g.sectionId, g.itemId, g.submenuId)));
                // Everything starts collapsed, even sections/items that
                // already have a grant — simpler and more predictable than
                // guessing which rows to auto-open.
                expandedSections = new Set();
                expandedItems = new Set();
                if (showAppTab) {
                    try {
                        const res = await fetch(apiUrl('/api/business/app-screens'), { credentials: 'include' });
                        if (res.ok) appInfo = await res.json();
                    } catch {
                        appInfo = { app: null, screens: [] };
                    }
                    // Nothing to show an App column FOR yet — a client with
                    // no App assigned, or one whose App has zero screens
                    // built — renders exactly like it did before App
                    // existed, no permanently-locked column cluttering it.
                    appColumnEnabled = !!(appInfo.app && appInfo.screens.length);
                }
                render();
            },
            // Modal-wide "Igualar Visión APP con Web" button -- a no-op
            // call when there's no App column at all, or in read-only mode.
            equalizeAllAppToWeb,
            // Modal-wide "Agregar Visión APP faltante" button -- same no-op
            // guard, additive-only (see fillAllMissingAppToWeb above).
            fillAllMissingAppToWeb,
            getGrants() {
                return Array.from(grantSet).map((k) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null };
                });
            },
            // statusMode's parallel of getGrants() above -- one row per
            // node/platform combination whose status was changed away from
            // DEFAULT_STATUS in this editing session (statusMap never holds
            // default-status entries to begin with, see
            // buildStatusBadgeSelect's onChange). Strip APP_SUFFIX off the
            // END of the whole key (not a per-segment split) since it was
            // appended there regardless of which segment it visually lands
            // in once split. Empty array for every other caller, since
            // statusMap is only ever populated in statusMode.
            getStatuses() {
                return Array.from(statusMap.entries()).map(([k, state]) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null, ...state };
                });
            },
            // Same idea, for $ Web / $ App (see master_permission_cost in
            // db.js) -- one row per node with a non-zero price. Empty array
            // for every other caller, since costMap is only ever populated
            // in statusMode.
            getCosts() {
                return Array.from(costMap.entries()).map(([k, cost]) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null, ...cost };
                });
            },
            // Turns a {sectionId,itemId,submenuId} back into the same human
            // name shown on its row (see statusRow) -- lets a caller build a
            // "here's what's about to change" summary without re-walking
            // the tree itself. '' if that node was never rendered (e.g. a
            // stale reference to a since-removed menu.json entry).
            getStatusLabel(sectionId, itemId, submenuId) {
                // A Columna level's OWN row label is just "Operar"/"Editar"/
                // ... (see renderStatusColumn) -- fine on the row itself
                // (already nested under its own column), but ambiguous once
                // flattened into a change summary next to another column's
                // own "Operar". resolveNodeLabel's "Columna — Nivel" form
                // disambiguates -- skip the plain rendered label for
                // exactly this key shape, regardless of whether it was
                // rendered (and so already cached) this session.
                const lastSegment = submenuId ? submenuId.split('/').pop() : null;
                if (lastSegment && ALL_COLUMN_STATUS_LEVELS.some((level) => level.id === lastSegment)) {
                    return resolveNodeLabel(sectionId, itemId, submenuId);
                }
                return statusLabelMap.get(keyOf(sectionId, itemId, submenuId)) || resolveNodeLabel(sectionId, itemId, submenuId);
            },
            // Same resolution getStatusLabel above falls back to, exposed
            // directly for a caller (Admin-ArbolMaestro.js's Resumen view)
            // that needs every node's name up front, whether or not it was
            // ever expanded/rendered this session.
            getNodeLabel(sectionId, itemId, submenuId) {
                return resolveNodeLabel(sectionId, itemId, submenuId);
            },
            // statusMode only -- current Departamento order (drag-reordered
            // sectionsData, minus 'main' which is core navigation and never
            // a reorderable Departamento -- see the departmentOrder param
            // note on create() above). Admin-ArbolMaestro.js reads this on
            // Guardar and sends it to the master-permission-order endpoint
            // alongside status/Web-App changes. Empty array for a caller
            // that never rendered in statusMode (sectionsData still holds
            // whatever the last create() call built, harmless either way).
            getDepartmentOrder() {
                return sectionsData.filter((s) => s.id !== 'main').map((s) => s.id);
            },
            // 'main' itself (labeled "General") and its own Inicio/Panel/
            // Tablero items are excluded from getDepartmentOrder/
            // getAreaOrders/etc above (never reorderable, never a real
            // Área) -- but 'main' still has its OWN status like any other
            // node, set the same way via its row's Estatus select. A
            // caller that walks getDepartmentOrder alone to enumerate every
            // node (Admin-ArbolMaestro.js's Resumen view) needs this too,
            // or 'main' silently never appears in ANY status group there,
            // no matter what its actual status is -- confirmed live: an
            // Inhabilitado "General" still showed as 0 across every
            // Resumen card.
            getGeneralItemIds() {
                const mainSection = sectionsData.find((s) => s.id === 'main');
                return mainSection ? mainSection.items.map((i) => i.id) : [];
            },
            // statusMode only -- every real Columna under one Pantalla,
            // { submenuId, label } already resolved (submenuId matches
            // exactly what a column's own row uses for its status key --
            // see renderStatusColumn/renderStatusClassification's own
            // base construction). getPantallaOrders/getNodeLabel stop at
            // Pantalla; Admin-ArbolMaestro.js's Resumen view needs to go
            // one level deeper too, since a column can carry its own
            // status override same as anything else here -- confirmed
            // live: without this, a Pantalla could never expand any
            // further in Resumen, and a column-level override was
            // invisible there no matter what it actually was.
            getColumnEntries(sectionId, areaId, apartadoId, pantallaId) {
                const section = sectionsData.find((s) => s.id === sectionId);
                const area = section && section.items.find((i) => i.id === areaId);
                const apartado = area && (area.submenu || []).find((sm) => sm.id === apartadoId);
                const subSm = apartado && (apartado.submenu || []).find((p) => p.id === pantallaId);
                if (!subSm) return [];
                const entries = [];
                (subSm.submenu || []).forEach((entry) => {
                    if (entry.isClassification) {
                        (entry.submenu || []).forEach((col) => {
                            entries.push({ submenuId: `${apartadoId}/${pantallaId}/${entry.id}/${col.id}`, label: t(col.labelKey, col.labelParams) });
                        });
                        return;
                    }
                    entries.push({ submenuId: `${apartadoId}/${pantallaId}/${entry.id}`, label: t(entry.labelKey, entry.labelParams) });
                });
                return entries;
            },
            // "Tabla X" itself now carries its own independent Estatus too
            // (see renderStatusTableColumns) -- null when this pantalla has
            // no table at all. Same "otherwise invisible in Resumen"
            // reasoning as getColumnEntries above.
            getTableEntry(sectionId, areaId, apartadoId, pantallaId) {
                const section = sectionsData.find((s) => s.id === sectionId);
                const area = section && section.items.find((i) => i.id === areaId);
                const apartado = area && (area.submenu || []).find((sm) => sm.id === apartadoId);
                const subSm = apartado && (apartado.submenu || []).find((p) => p.id === pantallaId);
                if (!subSm || !subSm.submenu || !subSm.submenu.length) return null;
                return {
                    submenuId: `${apartadoId}/${pantallaId}/__table__`,
                    label: `${t('main.tablePrefix')} ${t(subSm.labelKey, subSm.labelParams)}`,
                };
            },
            // One entry per Clasificación (e.g. "Control Interno") directly
            // under this pantalla's table -- its own columns are still
            // covered by getColumnEntries above, this is just the
            // classification header's OWN Estatus (see
            // renderStatusClassification), same reasoning as getTableEntry.
            getClassificationEntries(sectionId, areaId, apartadoId, pantallaId) {
                const section = sectionsData.find((s) => s.id === sectionId);
                const area = section && section.items.find((i) => i.id === areaId);
                const apartado = area && (area.submenu || []).find((sm) => sm.id === apartadoId);
                const subSm = apartado && (apartado.submenu || []).find((p) => p.id === pantallaId);
                if (!subSm) return [];
                return (subSm.submenu || [])
                    .filter((entry) => entry.isClassification)
                    .map((entry) => ({
                        submenuId: `${apartadoId}/${pantallaId}/${entry.id}`,
                        label: t(entry.labelKey, entry.labelParams),
                    }));
            },
            // "Iconos Personalización" itself now carries its own
            // independent Estatus (and real cost) too -- see
            // renderStatusIcons. null when this pantalla has no icons at
            // all. Same "otherwise invisible in Resumen" reasoning as
            // getTableEntry/getClassificationEntries above.
            getIconsGroupEntry(sectionId, areaId, apartadoId, pantallaId) {
                const section = sectionsData.find((s) => s.id === sectionId);
                const area = section && section.items.find((i) => i.id === areaId);
                const apartado = area && (area.submenu || []).find((sm) => sm.id === apartadoId);
                const subSm = apartado && (apartado.submenu || []).find((p) => p.id === pantallaId);
                if (!subSm || !subSm.iconsSubmenu || !subSm.iconsSubmenu.length) return null;
                return { submenuId: `${apartadoId}/${pantallaId}/__icons__`, label: t('menu.iconsPersonalization') };
            },
            // Every real Ícono under this pantalla's own toolbar -- each one
            // already carried its own Estatus before today (see
            // renderStatusIcons), but Resumen never had a way to see it,
            // same gap getColumnEntries already closed for Columnas.
            getIconEntries(sectionId, areaId, apartadoId, pantallaId) {
                const section = sectionsData.find((s) => s.id === sectionId);
                const area = section && section.items.find((i) => i.id === areaId);
                const apartado = area && (area.submenu || []).find((sm) => sm.id === apartadoId);
                const subSm = apartado && (apartado.submenu || []).find((p) => p.id === pantallaId);
                if (!subSm || !subSm.iconsSubmenu) return [];
                return subSm.iconsSubmenu.map((icon) => ({
                    submenuId: `${apartadoId}/${pantallaId}/${icon.id}`,
                    label: t(icon.labelKey),
                }));
            },
            // statusMode only -- current Área order for EVERY department at
            // once, keyed by department sectionId (same shape the areaOrder
            // param on create() accepts, so a caller can just round-trip
            // this straight back in on the next load). GENERAL_ITEM_IDS
            // (Inicio/Panel/Tablero) are excluded -- never a real Área.
            getAreaOrders() {
                const result = {};
                sectionsData.forEach((s) => {
                    if (s.id === 'main') return;
                    result[s.id] = s.items.filter((i) => !GENERAL_ITEM_IDS.includes(i.id)).map((i) => i.id);
                });
                return result;
            },
            // statusMode only -- current Apartado order for EVERY área of
            // EVERY department at once, keyed by "sectionId::areaId" (same
            // shape apartadoOrder accepts). Only áreas that actually have a
            // submenu contribute a key -- an área with none has nothing to
            // reorder here.
            getApartadoOrders() {
                const result = {};
                sectionsData.forEach((s) => {
                    if (s.id === 'main') return;
                    s.items.filter((i) => !GENERAL_ITEM_IDS.includes(i.id)).forEach((area) => {
                        if (area.submenu && area.submenu.length) {
                            result[`${s.id}::${area.id}`] = area.submenu.map((sm) => sm.id);
                        }
                    });
                });
                return result;
            },
            // statusMode only -- current Pantalla order for EVERY apartado
            // of EVERY área at once, keyed by "sectionId::areaId::apartadoId"
            // (same shape pantallaOrder accepts). A standalone pantalla
            // (e.g. under 'main') is never included -- it's not part of any
            // apartado's own submenu to begin with.
            getPantallaOrders() {
                const result = {};
                sectionsData.forEach((s) => {
                    if (s.id === 'main') return;
                    s.items.filter((i) => !GENERAL_ITEM_IDS.includes(i.id)).forEach((area) => {
                        (area.submenu || []).forEach((apartado) => {
                            if (apartado.submenu && apartado.submenu.length) {
                                result[`${s.id}::${area.id}::${apartado.id}`] = apartado.submenu.map((subSm) => subSm.id);
                            }
                        });
                    });
                });
                return result;
            },
            // statusMode only -- current Columna order for EVERY
            // Clasificación of EVERY Pantalla at once, keyed by
            // "sectionId::areaId::apartadoId::pantallaId::classId" (same
            // shape columnOrder accepts). Only a Clasificación with real
            // columns contributes a key -- a standalone column (no
            // Clasificación wrapper) never reorders, see reorderColumns.
            getColumnOrders() {
                const result = {};
                sectionsData.forEach((s) => {
                    if (s.id === 'main') return;
                    s.items.filter((i) => !GENERAL_ITEM_IDS.includes(i.id)).forEach((area) => {
                        (area.submenu || []).forEach((apartado) => {
                            (apartado.submenu || []).forEach((subSm) => {
                                if (subSm.standalone) return;
                                (subSm.submenu || []).forEach((entry) => {
                                    if (entry.isClassification && entry.submenu && entry.submenu.length) {
                                        result[`${s.id}::${area.id}::${apartado.id}::${subSm.id}::${entry.id}`] = entry.submenu.map((col) => col.id);
                                    }
                                });
                            });
                        });
                    });
                });
                return result;
            },
            // statusMode only -- Admin-ArbolMaestro.js calls this right
            // after a successful save with the server's fresh rows, so
            // every pending-added/pending-removed highlight clears the
            // instant there's nothing left unsaved. A no-op re-render for
            // every other caller (baselineMap only ever means anything in
            // statusMode).
            setBaseline(rows) {
                applyBaseline(rows);
                if (statusMode) {
                    renderStatusTree();
                    // Los puntos «sin guardar» ya se apagaron: la App móvil vuelve a leer lo que muestra (ver settleNestedStatus).
                    if (nestedStatusStyle) treeRoot.dispatchEvent(new CustomEvent('permtree-status-settled', { detail: { key: null, changed: false } }));
                }
            },
            // grantMode 'giro' con círculos: lo mismo que setBaseline pero para lo otorgado (grantSet). Quien guarda lo llama justo después de un guardado
            // correcto, para que los anillos de «cambio sin guardar» se apaguen. No cambia lo que se guarda; sin círculos no se nota.
            markGrantsSaved() {
                grantBaseline = new Set(grantSet);
                if (grantMode && gateMarkerStyle) renderStatusTree();
            },
            // ── Columnas de Giros (pieza G) ─────────────────────────────────────────────────────────────────────────────────────────────────────
            // Lo cambiado en las columnas de giros desde lo último cargado o guardado: [{ id, name, added: [llaves], removed: [llaves] }]. [] si no hay columnas.
            getGiroChanges() { return getGiroChanges(); },
            // Las llaves completas de cada giro ahora mismo ({ [id]: [llaves] }): lo que se manda a guardar.
            getGiroKeys() {
                const out = {};
                if (giroState) giroState.giros.forEach((giro) => { out[giro.id] = Array.from(giroState.sets.get(giro.id)); });
                return out;
            },
            // Después de guardar: las llaves que el servidor dejó de verdad (con lo auto-agregado) pasan a ser el «sin cambios».
            setGiroBaseline(keys, giros) {
                if (!giroState) return;
                const list = Array.isArray(giros) && giros.length ? giros : giroState.giros;
                const next = { ...giroColumns, giros: list, keys: keys || {}, editable: giroState.editable, storageKey: giroState.storageKey, onChange: giroState.onChange };
                const { view, offset, collapsed } = giroState;
                initGiroState(next);
                if (giroState) {
                    giroState.view = view;
                    giroState.collapsed = collapsed;
                    giroState.offset = Math.min(offset, Math.max(0, giroState.giros.length - GIRO_WINDOW_MAX));
                }
                renderStatusTree();
            },
            // Quita o pone la edición de las columnas (permiso del Maestro + permiso de Giros de Negocio).
            setGiroEditable(value) {
                if (!giroState) return;
                giroState.editable = !!value && !readOnly;
                renderStatusTree();
            },
            // Vistas: { onlyGiroId: id | null, unassigned: bool }. Una a la vez; las dos se pueden dejar apagadas.
            setGiroView(view, options) {
                if (!giroState) return;
                const only = view && view.onlyGiroId != null && view.onlyGiroId !== '' ? view.onlyGiroId : null;
                giroState.view = { onlyGiroId: only, unassigned: only == null && !!(view && view.unassigned) };
                // con muchos giros, la ventana del bloque se corre para que la columna del giro elegido se vea
                if (only != null) {
                    const index = giroState.giros.findIndex((giro) => giro.id === only);
                    if (index >= 0) {
                        if (index < giroState.offset) giroState.offset = index;
                        else if (index >= giroState.offset + GIRO_WINDOW_MAX) giroState.offset = index - GIRO_WINDOW_MAX + 1;
                        updateGiroArrows();
                    }
                }
                // al entrar a una vista de giros se abren Departamentos, Áreas y Apartados para que se vea el resultado (un solo dibujo)
                if (options && options.expand && (giroState.view.onlyGiroId != null || giroState.view.unassigned)) expandToApartados();
                renderStatusTree();
            },
            getGiroView() { return giroState ? { ...giroState.view } : { onlyGiroId: null, unassigned: false }; },
            setGiroCollapsed(value) { setGiroCollapsed(value); },
            getGiroSummary() { return giroState ? giroSummary() : null; },
            getGiroList() { return giroState ? giroState.giros.slice() : []; },
            // Abre los Departamentos, Áreas y Apartados (no el detalle de cada pantalla: columnas, botones, iconos), para que las vistas de giros dejen ver el resultado sin ir abriendo nivel por nivel.
            expandEverything() {
                expandToApartados();
                if (statusMode) renderStatusTree();
            },
            // Buscador de todo el árbol de la App (MobileTreeNav.js): abre o cierra todo de un solo render(), que ya manda a
            // renderStatusTree() cuando toca; al apagarlo vuelve el estado real de la persona (nada se mutó).
            setForceExpandAll(flag) {
                forceExpandAll = !!flag;
                render();
            },
        };
    }

    window.PermissionTree = { create, getDepartmentCatalog, getAreaCatalog };
})();
