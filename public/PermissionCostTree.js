// ---------------------------------------------------------------------------
// Fork of PermissionTree.js for Costo Accesos-Permisos + Nuestros Planes'
// own access-tree modal. A price is attached to a plan's tree at EVERY
// level (Departamento/Área/Categoría/Pantalla/Columna) — a plan's own total
// (db.js's computeAccessCostTotal) is just the sum of every priced row,
// independent of whether that node is also granted anywhere, so pricing a
// Departamento AND a Pantalla underneath it both count on purpose (nothing
// stops the same access from being priced — and billed — at more than one
// level at once).
//
// PermissionTree.js has no extension hook (sectionsData/grantSet/
// expandedSections/expandedItems are closure-private, render() blows away
// and rebuilds container.innerHTML on every interaction) — this is a
// deliberate copy, not a wrapper, kept minimal by dropping everything this
// use case never needs (readOnly/enabledModuleKeys/allowedSectionIds/
// costCenters — a plan's tree is always the full universal one).
//
// Three modes:
//   - 'costEdit' (Costo Accesos-Permisos): every row = label + an editable
//     cost <input>, no checkbox at all — pricing doesn't depend on whether
//     anything is granted in any particular plan. Pricing stops AT Columna
//     (one price for the whole column), never descending into its 4 Solo
//     Ver/Ver y Operar/Editar/Autorizar sub-permission rows.
//   - 'grantReadonlyCost' (Nuestros Planes' shield-icon modal): every row =
//     an interactive checkbox plus a read-only cost value next to it,
//     sourced from that same plan's already-saved costs. A Columna's Ver/
//     Operar/Editar/Autorizar checkboxes deliberately behave DIFFERENTLY
//     here than in PermissionTree.js (confirmed with the user): a Plan is
//     choosing which capability LEVELS it makes available at all, not
//     which single one applies to a real user, so Operar/Editar/Autorizar
//     are freely combinable (not mutually exclusive) once Ver is checked,
//     and locked while it isn't — see renderColumnRow below.
//   - 'clientTricolor' (Nuestros Clientes' "Permisos Contratados"/
//     "+ Adicionales" modals): every row is colored against TWO grant sets
//     at once — the client's PLAN (green) and this client's OWN extra
//     sales on top of it (yellow) — with the same per-level "container =
//     fully covered / Columna = any of its 4 sub-permission levels" rule
//     computeCostTotalForGrantSet uses server-side, so what lights up here
//     always matches what gets billed. A level that's part green/part
//     yellow among its children gets no color of its own (its children
//     still show correctly) — this avoids ever double-counting the same
//     access as both "included" and "extra" in the money. Not covered by
//     either shows red; pass `interactive: true` (the "+ Adicionales"
//     modal only) to make red rows real checkboxes that toggle a pending
//     Set instead of saving immediately — read the result via
//     getClientGrants(). Pricing still stops at Columna, same as costEdit:
//     ticking a Columna's red box grants (and prices) the whole column at
//     once, not its 4 sub-permission rows individually.
//
//     `columnLevels: true` (Business-Usuarios.js's per-USER "Otorgar
//     Accesos" only — never the pricing screens above) opts a Columna back
//     into the same 4-level Solo Ver/Ver y Operar/Editar/Autorizar picker
//     PermissionTree.js's Roles tree has, since a real user (unlike a
//     priced plan/client módulo) needs to say WHICH level they're getting,
//     not just "this column, yes or no". Each level keeps its own
//     green/yellow/red coloring (green = the user's Puesto already grants
//     it and can't be removed here; yellow = already saved as an
//     individual "adicional"; red = available to add, checkable only when
//     interactive) instead of the whole column collapsing into one color.
// ---------------------------------------------------------------------------

(function () {
    function keyOf(sectionId, itemId, submenuId) {
        return `${sectionId}::${itemId || ''}::${submenuId || ''}`;
    }

    function isGranted(rawSet, sectionId, itemId, submenuId) {
        if (rawSet.has(keyOf(sectionId, itemId, submenuId))) return true;
        if (itemId && rawSet.has(keyOf(sectionId, itemId, null))) return true;
        if (rawSet.has(keyOf(sectionId, null, null))) return true;
        return false;
    }

    function t(key, params) {
        return window.Dashboard ? window.Dashboard.t(key, params) : key;
    }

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
    };

    function sectionLabelKey(section) {
        if (section.id === 'main') return 'menu.mainSection';
        return SECTION_LABEL_KEYS[section.id] || section.id;
    }

    async function loadMenuData() {
        const res = await fetch('data/menu.json');
        if (!res.ok) throw new Error('failed to load menu.json');
        return res.json();
    }

    const GENERIC_AREAS = [
        { id: 'area-1', labelKey: 'menu.area.generic', labelParams: { n: 1 } },
        { id: 'area-2', labelKey: 'menu.area.generic', labelParams: { n: 2 } },
        { id: 'area-3', labelKey: 'menu.area.generic', labelParams: { n: 3 } },
    ];

    // Reordena `list` según `orderIds`: lo que nombra primero y en ese orden; lo demás, en su posición de siempre al final (igual que
    // applyOrder de PermissionTree.js).
    function applyOrder(list, orderIds) {
        if (!orderIds || !orderIds.length) return list;
        const byId = new Map(list.map((item) => [item.id, item]));
        const ordered = [];
        orderIds.forEach((id) => {
            if (byId.has(id)) { ordered.push(byId.get(id)); byId.delete(id); }
        });
        list.forEach((item) => { if (byId.has(item.id)) ordered.push(item); });
        return ordered;
    }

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

    // Web and App visibility share the same grantSet, as the exact same
    // {sectionId,itemId,submenuId} triple used for Web, just with this
    // suffix baked into the submenuId — same convention PermissionTree.js
    // uses (see its own APP_SUFFIX comment). Only meaningful in
    // grantReadonlyCost mode for now — a Plan deciding App is available at
    // a node, same "independently combinable, locked until Ver is on" rule
    // as Operar/Editar/Autorizar already gets there.
    const APP_SUFFIX = '#app';

    // allowedSectionIds: clientTricolor only, optional -- restricts the tree
    // to a client's own contracted módulos (plus 'main', always kept, same
    // convention PermissionTree.js already uses) for the "Permisos
    // Adicionales" case (Business-Usuarios.js), where a business user must
    // never be offered a módulo their own client hasn't contracted. Admin-
    // SaaS's own use of this component (Nuestros Clientes' Permisos
    // Contratados/Adicionales) never passes it, so the whole system menu
    // keeps showing there exactly as before -- GEIPSA needs to see
    // everything, contracted or not, to decide what to sell.
    function create(container, {
        mode = 'costEdit', currency = 'MXN', interactive = false, allowRemove = false, allowRemoveExtras = false, allowedSectionIds = null, columnLevels = false,
        // clientTricolor only -- see the "Cambios" section below. historyEndpoint
        // is the GET route to query (a caller-owned URL, since which entity a
        // clientTricolor tree is scoped to -- a client or a user -- differs by
        // host screen); historyParams are extra query params always sent with
        // it (e.g. { clientId } or { userId }). Omitting historyEndpoint just
        // means no Cambios button renders anywhere in this tree (costEdit and
        // grantReadonlyCost never pass it -- the former isn't in scope for this
        // feature, the latter already has its own screen-level Cambios button).
        historyEndpoint = null, historyParams = {},
        // El orden de este nivel tal como lo devuelve el servidor (GET .../permission-order): { departmentOrder, areaOrders,
        // apartadoOrders, pantallaOrders, columnOrders }. Sin él, el de menu.json de siempre.
        order = null,
        // Las clasificaciones de columna de este nivel ({ nodeKey, classificationId, classificationLabel, from }), para agrupar las
        // columnas como las clasifica (Árbol por Nivel). Sin ellas, la estructura de menu.json de siempre.
        classOverrides = null,
        // clientTricolor only: lo que este árbol puede mostrar ({ sectionId, itemId, submenuId }[]): para el administrador, lo que existe
        // en el giro; para un usuario, lo que su empresa contrató. El árbol deja solo eso (más lo que ya tiene concedido, aunque el
        // contrato cambiara después); lo demás de ahí que no esté concedido sigue, en rojo y bloqueado. Sin él, el árbol completo.
        visibleGrants = null,
        // clientTricolor only: General (la sección 'main') siempre va incluido en el contrato, aunque el plan no lo traiga como permisos. Solo
        // para las vistas del Administrador (su Mis Accesos y "Accesos del Administrador" del equipo SaaS): él usa todo General. En la vista de
        // un usuario o perfil NO se pone, porque ahí General sale verde solo si se lo habilitaron.
        mainIncluded = false,
        // clientTricolor interactivo: { reason(sectionId, itemId, submenuId) -> null | 'status' | 'contract' } (ver Dashboard.buildGrantLimits). Lo que no
        // se puede dar (fuera del contrato o en un Estatus que no ves) sale con candado en vez de casilla, y "marcar todo" lo salta. Sin esto, igual que siempre.
        grantLimits = null,
        // Los centros de costos del cliente ({ id, code, name }[]): cada uno es una hoja de «Centros de Costo» dentro de General (llave main / cc-list / cc-<id>), igual que en el árbol de
        // Roles (PermissionTree.js). Solo lo pasa la pantalla Usuarios; los árboles de planes y clientes no los llevan (un plan es siempre el árbol universal).
        costCenters = [],
        // Relación de Accesos (pieza 5b): las reglas que manda GET /api/admin/access-relations/rules (ver AccessRules.js). Solo el árbol del plan y «+ Adicionales» de un cliente: lo mínimo de cada acceso habilitado se marca solo y queda
        // bloqueado (renglón teal con candado) y lo que el acceso toca sale recomendado (violeta). El servidor repite la misma regla al guardar.
        accessRules = null,
        // Relación de Accesos para PERSONAS: las reglas de GET /api/business/access-rules (ver AccessRules.createPerson). Solo el árbol «Otorgar Accesos» de un usuario (clientTricolor interactivo con allowRemove): lo que el puesto le da (menos lo
        // que se le quita) y sus adicionales cuentan juntos; si ya OPERA un acceso, su mínimo de la misma pantalla entra solo como adicional con «Ver y operar» (y su «Solo ver»), queda con candado (no se quita ni se excluye) y lo que se recomienda sale en violeta.
        personAccessRules = null,
        // «Otorgar Accesos» de una persona en TABLA (Daniel, 2026-11-30, «la selección sea como tipo tabla»): un encabezado fijo (Acceso · En Web · En App · Quién lo da) y cada fila en esas columnas; el marcador de Web va en su
        // columna (un clic lo activa o lo quita, como siempre) y el de App en la suya. Las dos columnas de costo (solo «—» en la cuenta del cliente) no se dibujan. Solo clientTricolor; las demás pantallas siguen como estaban.
        tableLayout = false,
        // tableLayout solo: lo que dice «Quién lo da». 'person' (por omisión) = el árbol de una persona (Puesto / Adicional); 'contract' = el de la compañía (Implementación › Contratado, solo lectura): Plan / Adicional / No contratado.
        tableSource = 'person',
    } = {}) {
        const asTable = !!tableLayout && mode === 'clientTricolor';
        const contractSource = asTable && tableSource === 'contract';
        let sectionsData = [];
        // Versión de lo que se ha marcado: sube con cada alta o baja en los conjuntos de permisos de este árbol (TrackedSet). Sirve para no repetir cuentas pesadas (el conjunto efectivo del cliente y las
        // reglas de Relación de Accesos) en los dibujos que no cambian nada, como abrir o cerrar un nodo: antes cada clic las rehacía completas y eso era lo lento.
        let dataVersion = 0;
        class TrackedSet extends Set {
            add(value) { dataVersion += 1; return super.add(value); }
            delete(value) { dataVersion += 1; return super.delete(value); }
            clear() { dataVersion += 1; super.clear(); }
        }
        const personEngine = mode === 'clientTricolor' && interactive && allowRemove && personAccessRules && window.AccessRules && window.AccessRules.createPerson ? window.AccessRules.createPerson(personAccessRules) : null;
        const accessEngine = personEngine || (accessRules && window.AccessRules && (mode === 'grantReadonlyCost' || (mode === 'clientTricolor' && interactive && allowRemoveExtras)) ? window.AccessRules.create(accessRules) : null);
        let accessRequired = new Map(); // llave -> nombres de los accesos habilitados que la necesitan
        let accessTouched = new Map(); // llave del acceso que se toca -> nombres de quien lo recomienda
        let accessReady = false; // después de abrir el árbol, lo que entra solo se avisa
        let accessTouchedKeys = []; // lo recomendado, expandido a las llaves del árbol (para ponerle precio)
        const accessNamesText = (names) => { const list = [...new Set(names)]; return `${list.slice(0, 2).join(', ')}${list.length > 2 ? ` +${list.length - 2}` : ''}`; };
        const accessToast = (message, kind) => { if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, kind); };
        // Recalcula lo bloqueado y lo recomendado y marca lo que falta del mínimo: en el plan en su conjunto de permisos; en el cliente como adicionales por agregar (lo que el plan ya da no se repite).
        // Lo que no está habilitado para servicio en el Árbol Maestro no entra (sale en blocked). Regresa { added, addedBy, blocked }.
        function recomputeAccessRules() {
            if (!accessEngine || !accessEngine.hasRules) { accessRequired = new Map(); accessTouched = new Map(); return { added: [], addedBy: [], blocked: [] }; }
            if (personEngine) return recomputePersonAccessRules();
            const isClient = mode === 'clientTricolor';
            const triggers = () => (isClient ? effectiveClientSet() : grantSet);
            const options = isClient
                ? { coverKeys: planGrantSet, canAdd: (k) => !isLimitLocked(k) }
                : { canAdd: (k) => grantSet.has(k) || !isServiceLocked(k) };
            const first = accessEngine.resolve(triggers(), options);
            first.added.forEach((k) => (isClient ? stageAdd(k) : grantSet.add(k)));
            const settled = first.added.length ? accessEngine.resolve(triggers(), options) : first;
            accessRequired = settled.required;
            // lo recomendado también sale de lo que el PLAN ya tiene habilitado (el cliente lo puede agregar como adicional)
            const touchedResult = isClient ? accessEngine.resolve(new Set([...planGrantSet, ...triggers()])) : settled;
            accessTouched = touchedResult.touched;
            accessTouchedKeys = touchedResult.touchedKeys;
            return { added: first.added, addedBy: first.addedBy, blocked: first.blocked };
        }
        // Relación de Accesos para PERSONAS (árbol «Otorgar Accesos» de un usuario): con lo que el puesto le da (menos lo que se le quita) y sus adicionales juntos, el mínimo de lo que ya opera entra solo como adicional («Ver y operar» y su
        // «Solo ver»: aquí los niveles se suman) y se marcan el candado y lo recomendado. Lo que se le quitó a esta persona no se le vuelve a dar solo. El candado: la columna o botón mínimo no baja de nivel ni se excluye mientras el acceso se opere.
        function recomputePersonAccessRules() {
            const keys = [];
            planGrantSet.forEach((k) => { if (!excludedKeys.has(k)) keys.push(k); });
            effectiveClientSet().forEach((k) => keys.push(k));
            const out = personEngine.resolve(keys, { cumulative: true, canAdd: (k) => !isLimitLocked(k) && !excludedKeys.has(k) });
            out.added.forEach((k) => stageAdd(k));
            const have = new Set(keys);
            out.added.forEach((k) => have.add(k));
            // las llaves bloqueadas (con los niveles que de verdad tiene la persona: si el mínimo lo cubre un «Editar» del puesto, ese es el que no se quita)
            const required = new Map();
            const put = (k, names) => { if (!required.has(k)) required.set(k, names); };
            out.locks.forEach((lock, base) => {
                put(base, lock.names); // la fila de la columna o del botón (se llama por su llave sin nivel)
                if (lock.rank === 0) return;
                put(`${base}/solo-ver`, lock.names);
                if (lock.rank >= 2) {
                    if (have.has(`${base}/ver-y-operar`)) put(`${base}/ver-y-operar`, lock.names);
                    else if (have.has(`${base}/editar`)) put(`${base}/editar`, lock.names);
                }
            });
            accessRequired = required;
            accessTouched = out.touched;
            accessTouchedKeys = [];
            return { added: out.added, addedBy: out.addedBy, blocked: out.blocked };
        }
        // Lo que cuesta lo mínimo que entró solo (ya va sumado en el contrato o en los adicionales) y lo que costaría lo recomendado si se agrega. Regresa null si no hay nada de Relación de Accesos que mostrar.
        function computeAccessCostSummary() {
            if (!accessEngine || !accessEngine.hasRules) return null;
            const isClient = mode === 'clientTricolor';
            const mine = isClient ? effectiveClientSet() : grantSet;
            const requiredOwn = [...accessRequired.keys()].filter((k) => mine.has(k) && !(isClient && planGrantSet.has(k)));
            const minimumNames = new Set();
            requiredOwn.forEach((k) => (accessRequired.get(k) || []).forEach((n) => minimumNames.add(n)));
            const recommended = accessTouchedKeys.filter((k) => !planGrantSet.has(k) && !mine.has(k) && !(isClient ? isLimitLocked(k) : isServiceLocked(k)));
            if (!requiredOwn.length && !recommended.length) return null;
            return {
                minimumCount: minimumNames.size,
                minimumCost: requiredOwn.length ? computeCostForSet(new Set(requiredOwn)) : 0,
                recommendedCount: recommended.length ? accessTouched.size : 0,
                recommendedCost: recommended.length ? computeCostForSet(new Set(recommended)) : 0,
            };
        }
        function renderAccessSummary() {
            const sum = computeAccessCostSummary();
            if (!sum) return;
            const money = (n) => (window.Dashboard && window.Dashboard.formatCurrency ? window.Dashboard.formatCurrency(n, currency) : String(n));
            const parts = [];
            if (sum.minimumCount) parts.push(`<span class="perm-tree-access-summary-min">${t('admin.minCostMin', { amount: money(sum.minimumCost) })}</span>`);
            if (sum.recommendedCount && sum.recommendedCost > 0) parts.push(`<span class="perm-tree-access-summary-touch">${t('admin.minCostRec', { amount: money(sum.recommendedCost) })}</span>`);
            if (!parts.length) return;
            const box = document.createElement('div');
            box.className = 'perm-tree-access-summary';
            box.innerHTML = parts.join('');
            container.appendChild(box);
        }
        // Lo que no se pudo quitar por ser mínimo de un acceso habilitado: un solo aviso aunque se intenten varias llaves a la vez.
        // lockedAttempts: las llaves que se intentó quitar y estaban bloqueadas. En el mismo clic el bloqueo puede soltarse (el acceso que las pedía se quitó junto con ellas: su propio mínimo ya no lo necesita nadie), así que
        // render() quita en ese dibujo las que ya no están bloqueadas, y el aviso (un tick después) solo habla de las que de verdad siguen bloqueadas.
        let lockedAttempts = new Set();
        let lockedTimer = null;
        const isRequiredKey = (k) => !!accessEngine && (accessRequired.has(k) || accessRequired.has(String(k).replace(/#app$/, '')));
        function noteLockedKeys(keys) {
            keys.forEach((k) => lockedAttempts.add(k));
            if (lockedTimer) return;
            lockedTimer = setTimeout(() => {
                lockedTimer = null;
                const names = [...lockedAttempts].filter(isRequiredKey).flatMap((k) => accessRequired.get(k) || accessRequired.get(String(k).replace(/#app$/, '')) || []);
                lockedAttempts = new Set();
                if (names.length) accessToast(t('admin.minLockedToast', { access: accessNamesText(names) }), 'warning');
            }, 0);
        }
        // La marca visual de un renglón: bloqueado (su llave es mínimo de un acceso habilitado) o recomendado (lo toca un acceso habilitado y todavía no está marcado).
        function decorateAccessRow(row, key) {
            if (!accessEngine || !accessEngine.hasRules || key == null || String(key).endsWith('#app')) return;
            let names = accessRequired.get(key);
            let full = !!names;
            if (!names && String(key).split('::')[2]) {
                for (const [k, v] of accessRequired) { if (k.startsWith(`${key}/`)) { names = v; break; } }
            }
            if (names) {
                row.classList.add(full ? 'perm-tree-row-min' : 'perm-tree-row-min-part');
                if (full) {
                    const badge = document.createElement('span');
                    badge.className = 'perm-tree-access-badge perm-tree-access-badge-min';
                    badge.title = t('admin.minLockedTitle', { access: accessNamesText(names) });
                    badge.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i>';
                    row.appendChild(badge);
                }
            }
            // en el árbol de una persona la fila de una columna se llama por su «<columna>/solo-ver»; lo recomendado es la columna (el acceso)
            const touchedBy = accessTouched.get(personEngine && /\/solo-ver$/.test(String(key)) ? String(key).slice(0, -'/solo-ver'.length) : key);
            const have = mode === 'clientTricolor' ? (planGrantSet.has(key) || effectiveClientSet().has(key)) : grantSet.has(key);
            if (touchedBy && !have) {
                row.classList.add('perm-tree-row-touch');
                const pill = document.createElement('span');
                pill.className = 'perm-tree-access-badge perm-tree-access-badge-touch';
                pill.title = t('admin.minRecommendedTitle', { access: accessNamesText(touchedBy) });
                pill.textContent = t('admin.minRecommended');
                row.appendChild(pill);
            }
        }
        const classificationOverrides = new Map();
        (classOverrides || []).forEach((o) => {
            if (!o || !o.nodeKey || !o.classificationId) return;
            classificationOverrides.set(o.nodeKey, { classificationId: o.classificationId, classificationLabel: o.classificationLabel || null, from: o.from });
        });
        let grantSet = new TrackedSet(); // costEdit/grantReadonlyCost modes
        // El conjunto del plan (verde); con mainIncluded, además toda llave de General cuenta como cubierta por el plan, salvo que el plan o los adicionales traigan ALGO de General: entonces
        // solo cuenta lo asignado (más los centros de costos, que no son parte del plan), igual que el menú del administrador (Dashboard.adminMainCovers).
        let mainLimited = false;
        const mainAlwaysIncluded = (key) => /^main::cc-list(::|$)/.test(key);
        class PlanSet extends Set {
            // excluded (solo «Otorgar Accesos» de una persona): lo que el puesto da y se le quitó a ella ya no cuenta como cubierto
            has(key) {
                if (this.excluded && this.excluded.has(key)) return false;
                if (super.has(key)) return true;
                if (!mainIncluded) return false;
                const k = String(key);
                return k.startsWith('main::') && (!mainLimited || mainAlwaysIncluded(k));
            }
        }
        // Lo que hay «más abajo» de cada nivel (sus pantallas, columnas e iconos) depende solo de la forma del árbol, que no cambia mientras está abierto: se calcula una vez por nivel y no en cada dibujo
        // (cada clic en un nodo o casilla vuelve a dibujar todo y recorría el árbol completo de cada departamento, también de los cerrados). Se olvida si el árbol se vuelve a armar (init).
        const coverageCache = new Map();
        let coverageCacheFor = null;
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
        // El texto del candado: 'status' (un Estatus que quien da el permiso no ve), 'service:<estatus>' (el acceso no está habilitado para servicio en el Árbol Maestro,
        // así que no se puede asignar) o, si no, que está fuera de lo contratado.
        const SERVICE_STATUS_LABEL_KEYS = { inhabilitado: 'admin.masterTreeStatusInhabilitado', construccion: 'admin.masterTreeStatusConstruccion', mejoras: 'admin.masterTreeStatusMejoras' };
        function limitReasonText(reason) {
            if (reason === 'status') return t('main.limitLockedStatus');
            if (reason === 'assignment') return t('main.limitLockedAssignment');
            if (typeof reason === 'string' && reason.indexOf('service:') === 0) {
                const status = reason.slice(8);
                return t(mode === 'clientTricolor' ? 'admin.limitServiceNotEnabled' : 'admin.limitServiceNotEnabledPlan', { status: SERVICE_STATUS_LABEL_KEYS[status] ? t(SERVICE_STATUS_LABEL_KEYS[status]) : status });
            }
            return t('main.limitLockedContract');
        }
        function notifyLimit(message) {
            if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, 'warning');
        }
        let planGrantSet = new PlanSet(); // clientTricolor: coverage granted by the client's PLAN (green)
        let clientGrantSet = new Set(); // clientTricolor: already-saved "+ adicionales" sold to THIS client (yellow)
        let pendingAdditions = new TrackedSet(); // clientTricolor + interactive: unsaved additions toggled in this session
        // allowRemove (solo «Otorgar Accesos» de una persona): lo que ya se había dado como adicional y se quita en esta sesión (todavía sin guardar). Lo que da el puesto (verde) nunca se quita aquí.
        let pendingRemovals = new TrackedSet();
        // allowRemoveExtras («+ Adicionales» de un cliente): lo vendido como adicional (amarillo, ya guardado o de esta sesión) se puede quitar; lo que da el PLAN (verde) no. canRemove: cualquiera de los dos modos.
        const canRemove = allowRemove || allowRemoveExtras;
        const removableColor = (c) => c === 'yellow' || (allowRemove && c === 'green');
        // «+ Adicionales» de un cliente (interactivo): el marcador de color ES el interruptor. Un clic lo activa (⊕ amarillo) y otro lo desactiva (⊕ apagado); un nivel a medias (−) activa con un clic todo lo de adentro y con otro lo quita.
        // Sin casillas azules ni botoncitos aparte. Lo que da el plan (verde) no se quita.
        // Con allowRemove (el árbol de una persona) el interruptor es el mismo que el de «+ Adicionales» (Daniel, 2026-11-26: «debe ser como el que manejamos para asignar adicionales al cliente»): el marcador de color es el botón.
        const toggleMode = (allowRemoveExtras || allowRemove) && interactive;
        // allowRemove: lo que da el PUESTO y se le quita a esta persona (las llaves, ya guardadas o de esta sesión), y los permisos crudos del puesto (para saber qué contenedores cubren lo quitado).
        let excludedKeys = new TrackedSet();
        let planRawGrants = [];
        let costMap = new Map(); // tupleKey -> cost, editable in costEdit mode, read-only reference otherwise
        // grantReadonlyCost only -- a Plan's own Sector's CURRENT raw grants
        // (see Sector -> Plan, Admin-Planes.js), used only to label a LEAF
        // row "(Default)" when the Sector itself already covers it (isGranted
        // handles the same broad-parent-grant fallback everywhere else in
        // this file does) -- never affects what's actually checked/saved.
        let sectorDefaultSet = new Set();
        let expandedSections = new Set();
        let expandedItems = new Set();
        // «Expandir todo» (Otorgar Accesos): cada dibujo abre un nivel más (los hijos solo se dibujan con el padre abierto) hasta que ya no hay nada cerrado
        let expandAllPass = false;
        // durante «Expandir todo» cada nodo que se pregunta se abre y se recuerda abierto: un solo dibujo basta
        const expandedHas = (set, key) => { if (expandAllPass) set.add(key); return set.has(key); };
        // Read-only display of the SAME global classification colors
        // PermissionTree.js's own picker manages -- see this file's init()
        // for why the fetch never fails the tree if it 404s/offline (every
        // classification badge just falls back to its own hashed default).
        let classificationColors = new Map();
        let classificationTextColors = new Map();
        let historyDialogEl = null;

        function formatCurrencyLocal(amount) {
            return window.Dashboard ? window.Dashboard.formatCurrency(amount, currency) : String(amount);
        }

        // clientTricolor only: clientGrantSet plus whatever's been toggled on
        // (but not yet saved) in the interactive "+ Adicionales" modal — the
        // read-only "Permisos Contratados" modal never has pendingAdditions,
        // so this degenerates to plain clientGrantSet there.
        // Se calcula una vez por cambio (dataVersion) y se devuelve el mismo conjunto, que nadie modifica: antes cada llamada copiaba TODOS los permisos del cliente y se llama miles de veces en cada dibujo
        // (una por casilla de cada fila), así que con algo marcado cada clic se volvía lentísimo.
        let effectiveCache = null;
        let effectiveCacheVersion = -1;
        function effectiveClientSet() {
            if (!interactive || (pendingAdditions.size === 0 && pendingRemovals.size === 0)) return clientGrantSet;
            if (effectiveCache && effectiveCacheVersion === dataVersion) return effectiveCache;
            const set = new Set([...clientGrantSet].filter((k) => !pendingRemovals.has(k)));
            pendingAdditions.forEach((k) => set.add(k));
            effectiveCache = set;
            effectiveCacheVersion = dataVersion;
            return set;
        }
        // Marcar / desmarcar una llave en esta sesión: lo ya guardado que se vuelve a marcar solo deja de estar «por quitar»; lo nuevo que se desmarca solo deja de estar «por agregar».
        function stageAdd(k) {
            if (excludedKeys.has(k)) { excludedKeys.delete(k); return; } // se le devuelve lo que le daba el puesto
            if (clientGrantSet.has(k)) pendingRemovals.delete(k);
            else pendingAdditions.add(k);
        }
        function stageDrop(k) {
            // mínimo indispensable de un acceso habilitado: no se quita (en una persona tampoco se le excluye lo que le da su puesto)
            if (accessEngine && isRequiredKey(k) && (effectiveClientSet().has(k) || (personEngine && planGrantSet.has(k)))) { noteLockedKeys([k]); return; }
            pendingAdditions.delete(k);
            if (!canRemove) return;
            if (allowRemove && planGrantSet.has(k) && !String(k).startsWith('main::')) excludedKeys.add(k); // lo que da el puesto no se borra de su Rol: se le resta a esta persona
            if (clientGrantSet.has(k)) pendingRemovals.add(k);
            // la versión App de una llave no se queda sin su Web
            if (!k.endsWith(APP_SUFFIX) && (clientGrantSet.has(k + APP_SUFFIX) || pendingAdditions.has(k + APP_SUFFIX) || planGrantSet.has(k + APP_SUFFIX))) stageDrop(k + APP_SUFFIX);
        }
        // Lo que esta persona tiene como adicional (ni lo da el puesto ni está por quitar): lo único que se puede quitar aquí.
        // Lo que se puede quitar aquí: un adicional de esta persona o algo que le da su puesto (menos General, que siempre vale).
        // «+ Adicionales» del cliente: solo lo que el cliente tiene como adicional y el plan NO le da (General también se puede quitar si no lo da el plan).
        // General (main::) es la excepción de lo que da el puesto («General siempre vale»: no se le resta a la persona), pero lo que se le dio a ELLA como adicional de General (Inicio, Panel, Mensajes…) sí se puede quitar:
        // antes esas filas perdían su casilla en cuanto se marcaban y ya no había forma de deshacerlo (Daniel, 2026-11-26).
        const isOwnExtra = allowRemove
            ? (k) => (String(k).startsWith('main::') ? (!planGrantSet.has(k) && effectiveClientSet().has(k)) : (planGrantSet.has(k) || effectiveClientSet().has(k)))
            : (k) => !planGrantSet.has(k) && effectiveClientSet().has(k);

        // Same expansion init() already did for grantSet in the other two
        // modes (fan out every container-level grant onto its leaf
        // descendants, then also keep the raw tuples themselves) — factored
        // out so clientTricolor can build TWO such sets (plan + client)
        // instead of one.
        function buildExpandedSet(rawGrants) {
            const rawSet = new Set((rawGrants || []).map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
            const expanded = new Set();
            sectionsData.forEach((section) => {
                section.items.forEach((item) => {
                    leafKeysUnder(section, item).forEach((leafKey) => {
                        const [sectionId, itemId, submenuId] = leafKey.split('::');
                        if (isGranted(rawSet, sectionId, itemId || null, submenuId || null)) expanded.add(leafKey);
                    });
                });
            });
            (rawGrants || []).forEach((g) => expanded.add(keyOf(g.sectionId, g.itemId, g.submenuId)));
            return expanded;
        }

        // Deja del árbol solo lo que cubre `visibleRaw` (los permisos del giro y del contrato): un nodo se queda si él, un nivel de
        // arriba, o algo debajo de él está en la lista. Llega hasta la pantalla; sus columnas se quedan todas. 'main' no se toca.
        function pruneToVisible(sections, visibleRaw) {
            const raw = new Set((visibleRaw || []).map((g) => keyOf(g.sectionId, g.itemId, String(g.submenuId || '').replace(/#app$/, ''))));
            const keys = [...raw];
            const covers = (sectionId, itemId, submenuId) => {
                if (isGranted(raw, sectionId, itemId, submenuId)) return true;
                if (submenuId) return keys.some((k) => k.startsWith(`${sectionId}::${itemId}::${submenuId}/`));
                if (itemId) return keys.some((k) => k.startsWith(`${sectionId}::${itemId}::`));
                return keys.some((k) => k.startsWith(`${sectionId}::`));
            };
            return sections.map((section) => {
                if (section.id === 'main') return section;
                const items = section.items.map((item) => {
                    if (!item.submenu || !item.submenu.length) return covers(section.id, item.id, null) ? item : null;
                    const apartados = item.submenu.map((sm) => {
                        if (!sm.submenu || !sm.submenu.length) return covers(section.id, item.id, sm.id) ? sm : null;
                        const pantallas = sm.submenu.filter((subSm) => (
                            subSm.standalone ? covers(section.id, subSm.id, null) : covers(section.id, item.id, `${sm.id}/${subSm.id}`)
                        ));
                        return pantallas.length ? { ...sm, submenu: pantallas } : null;
                    }).filter(Boolean);
                    return apartados.length ? { ...item, submenu: apartados } : null;
                }).filter(Boolean);
                return items.length ? { ...section, items } : null;
            }).filter(Boolean);
        }

        // Container-level color: green if EVERY leaf is plan-covered, else
        // yellow if EVERY leaf is client-covered, else red if NONE of them
        // are covered by either — anything in between (part green, part
        // yellow/red among its children) returns null, meaning "don't paint
        // this level" (Decisión #8): the children still resolve their own
        // color correctly, and nothing gets billed twice.
        function colorFor(leafKeys) {
            if (!leafKeys.length) return 'red';
            if (leafKeys.every((k) => planGrantSet.has(k))) return 'green';
            const clientSet = effectiveClientSet();
            if (leafKeys.every((k) => clientSet.has(k))) return 'yellow';
            // Every leaf covered, just from a MIX of sources (some by the
            // Rol/plan, some added individually) -- e.g. a classification
            // group whose columns were granted piecemeal across two
            // sessions. Falling through to the "partial" branch below
            // returns null, and buildRow's tricolor branch has no visual
            // for null at all (not red-interactive, and `if (colorSlot.color)`
            // is falsy for null) -- the row silently rendered with NOTHING,
            // looking identical to "nothing granted" even though every
            // single leaf underneath was actually covered. Treat full mixed
            // coverage as yellow (the existing "adicional" tint) instead.
            if (leafKeys.every((k) => planGrantSet.has(k) || clientSet.has(k))) return 'yellow';
            if (leafKeys.some((k) => planGrantSet.has(k) || clientSet.has(k))) return null;
            return 'red';
        }

        // Columna color: mirrors computeCostTotalForGrantSet's "any of its 4
        // sub-permission levels" rule, not "all of them" — a column is
        // already fully priced/sold as one unit (see the file header), so
        // there's no in-between/mixed state to worry about here.
        function columnColorFor(levelKeys) {
            if (levelKeys.some((k) => planGrantSet.has(k))) return 'green';
            const clientSet = effectiveClientSet();
            if (levelKeys.some((k) => clientSet.has(k))) return 'yellow';
            return 'red';
        }

        function buildCostSlot(costKey) {
            if (mode === 'costEdit') {
                const input = document.createElement('input');
                input.type = 'number';
                input.min = '0';
                input.step = '0.01';
                input.className = 'perm-tree-cost-input';
                const existing = costMap.get(costKey);
                input.value = existing != null ? existing : '';
                input.addEventListener('change', () => {
                    const val = Math.max(0, parseFloat(input.value) || 0);
                    if (val > 0) costMap.set(costKey, val);
                    else costMap.delete(costKey);
                });
                return input;
            }
            const span = document.createElement('span');
            span.className = 'perm-tree-cost-readonly';
            const existing = costMap.get(costKey);
            span.textContent = existing ? formatCurrencyLocal(existing) : '—';
            return span;
        }

        // clientTricolor only — mirrors PermissionTree.js's readOnly status
        // badge exactly (same classes/markup) so it inherits that styling
        // for free, plus one new modifier (perm-tree-status-extra) for
        // yellow/"adicional".
        function buildStatusBadge(color) {
            const statusClass = color === 'green' ? 'perm-tree-status-enabled'
                : color === 'yellow' ? 'perm-tree-status-extra'
                : color === 'mixed' ? 'perm-tree-status-mixed'
                : 'perm-tree-status-blocked';
            const iconClass = color === 'green' ? 'bx-check'
                : color === 'yellow' ? 'bx-plus-circle'
                : color === 'mixed' ? 'bx-minus'
                : 'bx-lock-alt';
            const status = document.createElement('span');
            status.className = `perm-tree-status ${statusClass}`;
            const icon = document.createElement('i');
            icon.className = `bx ${iconClass}`;
            icon.setAttribute('aria-hidden', 'true');
            status.appendChild(icon);
            return status;
        }

        // El interruptor de «+ Adicionales» (ver toggleMode): kind 'on' = adicional activado (⊕ amarillo), 'green' = lo cubre el plan (✓ verde, solo si trae adicionales adentro que se pueden quitar), 'off' = apagado (⊕ gris), 'mixed' = a medias (−).
        function buildToggleBadge(kind, title, onClick, iconClass) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `perm-tree-status perm-tree-toggle-badge perm-tree-toggle-${kind}`;
            btn.title = title;
            btn.setAttribute('aria-label', title);
            btn.setAttribute('data-help-key', 'permToggle');
            const icon = document.createElement('i');
            icon.className = `bx ${iconClass || (kind === 'green' ? 'bx-check' : (kind === 'mixed' ? 'bx-minus' : 'bx-plus-circle'))}`;
            icon.setAttribute('aria-hidden', 'true');
            btn.appendChild(icon);
            // El clic no sube al contenedor (para no tocar la fila), así que se avisa aparte: la pantalla que muestra el total lo recalcula con este evento.
            btn.addEventListener('click', (event) => { event.stopPropagation(); onClick(); render(); container.dispatchEvent(new CustomEvent('perm-tree:changed', { bubbles: true })); });
            return btn;
        }

        // Read-only twins of PermissionTree.js's own classificationColor/
        // classificationTextColor (see this file's own classificationColors
        // init() fetch) -- same palette/hash fallback, so a classification
        // never explicitly colored by an admin still reads as something
        // other than plain text, and consistently the SAME automatic color
        // it would get on the master tree.
        const CLASSIFICATION_COLOR_PALETTE = ['#3A4BC9', '#1E7E34', '#9A6B00', '#B3261E', '#0E7C86', '#6C4BA6'];
        function classificationColor(id) {
            if (!id) return 'var(--color-text-secondary)';
            const chosen = classificationColors.get(id);
            if (chosen) return chosen;
            if (id === 'class-control-interno') return '#3A4BC9';
            let hash = 0;
            for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
            return CLASSIFICATION_COLOR_PALETTE[hash % CLASSIFICATION_COLOR_PALETTE.length];
        }
        function classificationTextColor(id) {
            if (!id) return null;
            return classificationTextColors.get(id) || null;
        }

        // A classification group's own color (read-only display -- see
        // classificationColor's own comment) applied to whichever label
        // element buildRow actually renders text into for this row, since
        // that differs by mode. Text color: the admin's own chosen one if
        // set, else the same dot color at reduced opacity via color-mix so
        // it stays legible against the surface -- same fallback idea
        // PermissionTree.js's classification badge CSS already uses.
        function applyClassificationColorTo(el, classificationId) {
            if (!classificationId) return;
            const color = classificationColor(classificationId);
            const textColor = classificationTextColor(classificationId) || `color-mix(in srgb, ${color} 82%, var(--color-text-primary))`;
            el.style.color = textColor;
            const dot = document.createElement('span');
            dot.className = 'perm-tree-cost-classification-dot';
            dot.style.background = color;
            el.prepend(dot);
        }

        // toggle is null for leaf rows (no children to expand). costKey is
        // null to suppress the cost slot entirely (used for the column
        // sub-permission-level rows in grantReadonlyCost mode, which are
        // never individually priced — pricing stops at Columna). colorSlot
        // (clientTricolor only) is { color, checked, onChange } — see
        // extraSlotArgs below for how callers build it. classificationId
        // (only ever passed for a classification group's own row) tints
        // that row's label with its color -- read-only display, no picker
        // here (colors are set once, globally, from the master tree only).
        // historyKey/historyLabel add a per-row "Cambios" button, clientTricolor
        // only, when this create() call was given a historyEndpoint (see its
        // own comment) -- costEdit and grantReadonlyCost never pass either,
        // the former out of scope for this feature, the latter already
        // having its own screen-level Cambios button.
        // asTable: dónde terminan, en row.children, lo de la columna Web y lo de la columna App (ver arrangeTableRow)
        function arrangeTableRow(row, colorSlot, webEnd, appStart, appEnd, depth, isNew) {
            const kids = Array.from(row.children);
            const toggleEl = kids[0];
            const webKids = kids.slice(1, webEnd);
            const appKids = kids.slice(appStart, appEnd);
            const rest = kids.slice(appEnd);
            const badge = colorSlot ? webKids.find((el) => el.classList && el.classList.contains('perm-tree-status')) : null;
            const nameCell = document.createElement('div');
            nameCell.className = 'perm-tree-cell perm-tree-cell-name';
            nameCell.style.paddingLeft = `${Math.min(Number(depth) || 0, 9) * 1.5}rem`; // la sangría es solo del nombre: las demás columnas quedan alineadas en todas las filas
            nameCell.append(toggleEl, ...webKids.filter((el) => el !== badge));
            const webCell = document.createElement('div');
            webCell.className = 'perm-tree-cell perm-tree-cell-web';
            if (badge) webCell.appendChild(badge);
            const appCell = document.createElement('div');
            appCell.className = 'perm-tree-cell perm-tree-cell-app';
            appKids.forEach((el) => appCell.appendChild(el));
            // Quién lo da: con palabras lo que los colores dicen (verde = el puesto, ámbar = lo diste tú, parcial = mezcla) y, en una fila que no se puede dar, el motivo
            const srcCell = document.createElement('div');
            srcCell.className = 'perm-tree-cell perm-tree-cell-src';
            const limit = nameCell.querySelector('.perm-tree-limit-tag');
            let srcKind = '';
            let srcText = '';
            if (limit) { srcKind = 'limit'; srcText = limit.textContent; limit.remove(); }
            else if (colorSlot && colorSlot.color === 'green') { srcKind = 'plan'; srcText = t(contractSource ? 'main.permSrcContractPlan' : 'main.permSrcPlan'); }
            else if (colorSlot && colorSlot.color === 'yellow') { srcKind = isNew ? 'nuevo' : 'extra'; srcText = t(isNew ? 'main.permSrcNew' : (contractSource ? 'main.permSrcContractExtra' : 'main.permSrcExtra')); }
            else if (colorSlot && colorSlot.color === 'red') { srcKind = contractSource ? 'limit' : 'none'; srcText = contractSource ? t('main.permSrcContractNone') : '—'; }
            else if (colorSlot) { srcKind = 'mixed'; srcText = t('main.permSrcMixed'); }
            else { srcKind = 'none'; srcText = '—'; }
            const src = document.createElement('span');
            src.className = `perm-tree-src perm-tree-src-${srcKind}`;
            src.textContent = srcText;
            srcCell.appendChild(src);
            // los avisos de Relación de Accesos (candado del mínimo, «Recomendado») se quedan junto al nombre
            const kept = [];
            rest.forEach((el) => { if (el.classList && el.classList.contains('perm-tree-access-badge')) nameCell.appendChild(el); else kept.push(el); });
            row.classList.add('perm-tree-trow');
            if (srcKind === 'nuevo') row.classList.add('perm-tree-row-new'); // lo que se activó en esta sesión y todavía no se guarda (también lo que entra al replicar)
            row.replaceChildren(nameCell, webCell, appCell, srcCell, ...kept);
        }
        // El encabezado fijo de la tabla (se queda arriba mientras las filas se desplazan)
        function buildTableHead() {
            const head = document.createElement('div');
            head.className = 'perm-tree-thead';
            head.setAttribute('role', 'row');
            [['name', 'main.permColAccess'], ['web', 'main.permColWeb'], ['app', 'main.permColApp'], ['src', 'main.permColSource']].forEach(([kind, key]) => {
                const cell = document.createElement('span');
                cell.className = `perm-tree-thead-cell perm-tree-thead-${kind}`;
                cell.setAttribute('role', 'columnheader');
                cell.textContent = t(key);
                head.appendChild(cell);
            });
            return head;
        }
        function buildRow(labelText, depth, toggle, costKey, colorSlot, appToggle, classificationId, historyKey) {
            const row = document.createElement('div');
            row.className = `perm-tree-row perm-tree-depth-${depth}`;
            let webEnd = 0; let appStart = 0; let appEnd = 0; // solo asTable: ver arrangeTableRow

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
                btn.addEventListener('click', () => { toggle.onToggle(); render(); });
                row.appendChild(btn);
            } else {
                const spacer = document.createElement('span');
                spacer.className = 'perm-tree-toggle-spacer';
                row.appendChild(spacer);
            }

            let input = null;
            if (mode === 'costEdit') {
                const label = document.createElement('span');
                label.className = 'perm-tree-label-plain';
                label.textContent = labelText;
                row.appendChild(label);
                if (costKey != null) {
                    row.appendChild(buildCostSlot(costKey));
                    const appCostWrap = document.createElement('span');
                    appCostWrap.className = 'perm-tree-app-cost-wrap';
                    appCostWrap.title = t('main.appVisionColumn');
                    const appCostIcon = document.createElement('i');
                    appCostIcon.className = 'bx bx-mobile-alt';
                    appCostIcon.setAttribute('aria-hidden', 'true');
                    appCostWrap.append(appCostIcon, buildCostSlot(costKey + APP_SUFFIX));
                    row.appendChild(appCostWrap);
                }
            } else if (mode === 'clientTricolor') {
                const isRedInteractive = !!(colorSlot && colorSlot.color === 'red' && interactive && !colorSlot.limitReason);
                const isRemovable = !!(colorSlot && (colorSlot.color === 'yellow' || colorSlot.color === 'green') && interactive && colorSlot.removeKeys && colorSlot.removeKeys.length);
                if (toggleMode && (isRedInteractive || isRemovable || (colorSlot && colorSlot.partial))) {
                    // el marcador de color es el interruptor: un clic activa, otro desactiva
                    let badge;
                    if (isRemovable) badge = buildToggleBadge(colorSlot.color === 'green' ? 'green' : 'on', t('main.permToggleOff'), () => colorSlot.onRemove());
                    else if (isRedInteractive) badge = buildToggleBadge('off', t('main.permToggleOn'), () => colorSlot.onChange(true));
                    else badge = buildToggleBadge('mixed', t(colorSlot.canAdd ? 'main.permToggleOnAll' : 'main.permToggleOffAll'), () => (colorSlot.canAdd ? colorSlot.onEnableAll() : colorSlot.onRemoveAll()));
                    row.appendChild(badge);
                    const label = document.createElement('span');
                    label.className = 'perm-tree-status-label';
                    label.textContent = labelText;
                    applyClassificationColorTo(label, classificationId);
                    row.appendChild(label);
                } else if (isRedInteractive || isRemovable) {
                    const labelEl = document.createElement('label');
                    labelEl.className = isRemovable && allowRemove ? `perm-tree-check ${colorSlot.color === 'green' ? 'perm-tree-check-plan' : 'perm-tree-check-extra'}` : 'perm-tree-check';
                    if (isRemovable) labelEl.title = t(colorSlot.color === 'green' ? 'main.permRemovePlan' : (allowRemove ? 'main.permRemoveExtra' : 'main.permRemoveExtraClient'));
                    input = document.createElement('input');
                    input.type = 'checkbox';
                    input.checked = isRemovable ? true : !!colorSlot.checked;
                    input.addEventListener('change', () => { if (isRemovable) colorSlot.onRemove(); else colorSlot.onChange(input.checked); render(); });
                    const span = document.createElement('span');
                    span.textContent = labelText;
                    applyClassificationColorTo(span, classificationId);
                    labelEl.append(input, span);
                    // «+ Adicionales» del cliente: lo vendido como adicional conserva su ⊕ amarillo de siempre, junto a la casilla que permite quitarlo
                    if (isRemovable && !allowRemove) labelEl.insertBefore(buildStatusBadge('yellow'), span);
                    row.appendChild(labelEl);
                    if (colorSlot && colorSlot.excluded) {
                        const tag = document.createElement('span');
                        tag.className = 'perm-tree-limit-tag';
                        tag.textContent = t('main.permExcludedTag');
                        row.appendChild(tag);
                    }
                } else {
                    // Same "mixed" case as appendClientAppSlot -- a container
                    // covered by a genuine blend of sources used to render no
                    // badge at all here too, just less often noticed since
                    // Web coverage is rarely as fragmented as App's.
                    if (colorSlot) row.appendChild(buildStatusBadge(colorSlot.color || 'mixed'));
                    const label = document.createElement('span');
                    label.className = 'perm-tree-status-label';
                    label.textContent = labelText;
                    applyClassificationColorTo(label, classificationId);
                    row.appendChild(label);
                    // Una fila que no se puede marcar: el motivo se ve en la fila (no solo al tocarla): fuera de la asignación de la persona, fuera de lo contratado, en otro Estatus o no habilitado para servicio.
                    if (colorSlot && colorSlot.limitReason) {
                        const reason = colorSlot.limitReason;
                        const tag = document.createElement('span');
                        tag.className = 'perm-tree-limit-tag';
                        tag.textContent = reason === 'assignment' ? t('main.limitAssignmentTag') : (reason === 'status' ? t('main.limitStatusTag') : (typeof reason === 'string' && reason.indexOf('service:') === 0 ? t('main.limitServiceTag') : t('main.limitContractTag')));
                        label.appendChild(tag); // dentro del nombre: si falta lugar baja de renglón en vez de encimarse
                    }
                    if (colorSlot && colorSlot.limitReason) {
                        row.classList.add('perm-tree-row-limit-locked');
                        // Se ve, pero no se puede marcar: al intentarlo avisa por qué (por ejemplo, que no está habilitado para servicio).
                        const lockedText = limitReasonText(colorSlot.limitReason);
                        row.title = lockedText;
                        row.addEventListener('click', () => notifyLimit(lockedText));
                    }
                }
                // Interactive "+ Adicionales" only: shows what each row would
                // cost (or already costs, if green/yellow) so the running
                // total at the bottom of the modal isn't the only place a
                // price appears — confirmed with the user.
                webEnd = row.children.length;
                if (interactive && costKey != null && !asTable) row.appendChild(buildCostSlot(costKey));
                appStart = row.children.length;
                appendClientAppSlot(row, appToggle, costKey);
                appEnd = row.children.length;
            } else {
                const labelEl = document.createElement('label');
                labelEl.className = 'perm-tree-check';
                input = document.createElement('input');
                input.type = 'checkbox';
                const span = document.createElement('span');
                span.textContent = labelText;
                applyClassificationColorTo(span, classificationId);
                labelEl.append(input, span);
                // grantReadonlyCost only -- a leaf this Plan's own Sector
                // already grants by default (see init()'s sectorDefaultSet),
                // so whoever's building the Plan can see at a glance which
                // ones are the sector's own baseline vs. what THIS plan adds
                // beyond it. Never affects checked state or what gets saved.
                if (sectorDefaultSet.size && costKey != null) {
                    const [sId, iId, smId] = costKey.split('::');
                    if (isGranted(sectorDefaultSet, sId, iId || null, smId || null)) {
                        const tag = document.createElement('span');
                        tag.className = 'perm-tree-default-tag';
                        tag.textContent = t('admin.sectorDefaultTag');
                        labelEl.appendChild(tag);
                    }
                }
                row.appendChild(labelEl);
                // El árbol del plan (grantLimits): lo que no está habilitado para servicio se ve con candado y no se puede marcar (setKeys avisa por qué); lo que ya estaba incluido se queda.
                if (grantLimits && mode !== 'clientTricolor' && costKey != null) {
                    const [lsId, liId, lsmId] = costKey.split('::');
                    const lockReason = limitReasonKey(costKey);
                    if (typeof lockReason === 'string' && lockReason.indexOf('service:') === 0 && !isGranted(grantSet, lsId, liId || null, lsmId || null)) {
                        row.classList.add('perm-tree-row-limit-locked');
                        row.title = limitReasonText(lockReason);
                    }
                }
                if (costKey != null) row.appendChild(buildCostSlot(costKey));
                appendAppToggle(row, appToggle, costKey);
            }

            if (mode === 'clientTricolor' && historyEndpoint && historyKey) {
                const historyBtn = document.createElement('button');
                historyBtn.type = 'button';
                historyBtn.className = 'perm-tree-cost-history-btn';
                historyBtn.title = t('main.changeHistory');
                historyBtn.setAttribute('aria-label', t('main.changeHistory'));
                historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
                historyBtn.addEventListener('click', (event) => {
                    event.stopPropagation();
                    openHistoryDialog(historyKey, labelText);
                });
                row.appendChild(historyBtn);
            }

            if (accessEngine && costKey != null) decorateAccessRow(row, costKey);
            if (asTable && appEnd) arrangeTableRow(row, colorSlot, webEnd, appStart, appEnd, depth, costKey != null && pendingAdditions.has(costKey));
            return { row, input };
        }

        // clientTricolor only — builds the (costKey, colorSlot) pair to pass
        // into buildRow for a node whose "fully covered" test is over
        // `leafKeys` (container levels: all of them; leaf-level nodes just
        // pass their own single key as a 1-element array, which degenerates
        // to an exact-match test). Toggling always adds/removes every key in
        // `leafKeys` together, mirroring the existing setKeys() cascade the
        // other two modes already use for their checkboxes.
        // coverageKeys (opcional, una función que devuelve las llaves): lo que hay MÁS ABAJO de este nivel además de lo que marca el nivel (las columnas de sus pantallas). Un nivel cubierto por
        // completo (verde o amarillo) pero con algo sin activar más abajo se pinta como mixto (−), así la línea de «no tiene todos los accesos activos» sube desde la tabla hasta el departamento.
        // Solo cambia lo que se ve: lo que marca o desmarca el nivel (leafKeys) y lo que cuesta siguen igual.
        // Marcar un nivel marca también TODO lo que tiene anidado (pantallas, columnas e iconos) que todavía no está cubierto ni por el plan ni por lo ya vendido al cliente: así no se cobra dos veces lo que ya tenía.
        function extraSlotArgs(ownKey, leafKeys, coverageKeys) {
            if (mode !== 'clientTricolor') return [ownKey, undefined];
            let color = colorFor(leafKeys);
            let deeper = [];
            let deeperUnique = [];
            if (typeof coverageKeys === 'function') {
                if (coverageCacheFor !== sectionsData) { coverageCache.clear(); coverageCacheFor = sectionsData; }
                let cached = ownKey == null ? null : coverageCache.get(ownKey);
                if (!cached) {
                    deeper = coverageKeys();
                    cached = { keys: deeper, unique: [...new Set(deeper)] };
                    if (ownKey != null) coverageCache.set(ownKey, cached);
                }
                deeper = cached.keys;
                deeperUnique = cached.unique;
            }
            if ((color === 'green' || color === 'yellow') && deeper.length) {
                if (deeper.length > leafKeys.length && colorFor(deeper) === null) color = null;
            }
            const covered = (k) => planGrantSet.has(k) || clientGrantSet.has(k);
            // (leafSet: con .includes() esto era leafKeys × deeper por CADA fila, también de los departamentos cerrados, y era lo que hacía lento abrir un nodo o marcar una casilla)
            const leafSet = new Set(leafKeys);
            const nested = deeperUnique.filter((k) => !leafSet.has(k) && !covered(k));
            const own = grantLimits ? leafKeys.filter((k) => !isLimitLocked(k)) : leafKeys;
            const stageable = [...own, ...(grantLimits ? nested.filter((k) => !isLimitLocked(k)) : nested)];
            // lo que todavía no cubre ni el plan ni lo ya vendido: es lo que agrega un nivel «a medias» al marcarlo
            const missing = stageable.filter((k) => !covered(k));
            // lo adicional del cliente que hay dentro de un nivel a medias (lo que da el plan no se quita)
            const partialRemoveKeys = (allowRemoveExtras || allowRemove) && interactive && color === null ? [...new Set([...leafKeys, ...deeper])].filter(isOwnExtra) : [];
            const removeKeys = canRemove && interactive && removableColor(color) ? [...new Set([...leafKeys, ...deeper])].filter(isOwnExtra) : [];
            const lockedReason = grantLimits && leafKeys.length > 0 && own.length === 0 ? limitReasonKey(leafKeys[0]) : null;
            return [ownKey, {
                color,
                partial: (allowRemoveExtras || allowRemove) && interactive && color === null && (missing.length > 0 || partialRemoveKeys.length > 0),
                canAdd: missing.length > 0,
                canRemoveAll: partialRemoveKeys.length > 0,
                onEnableAll: () => missing.forEach(stageAdd),
                onRemoveAll: () => partialRemoveKeys.forEach(stageDrop),
                limitReason: color === 'red' ? lockedReason : null,
                checked: color === 'red' && own.length > 0 && stageable.every((k) => pendingAdditions.has(k) || (clientGrantSet.has(k) && !pendingRemovals.has(k))),
                removeKeys,
                excluded: allowRemove && leafKeys.some((k) => excludedKeys.has(k)),
                onRemove: () => removeKeys.forEach(stageDrop),
                onChange: (checked) => {
                    (color === null ? missing : stageable).forEach((k) => (checked ? stageAdd(k) : stageDrop(k)));
                    // «Marcar todo» de un contenedor salta lo que no está habilitado para servicio: se avisa cuántos accesos no se marcaron.
                    if (checked && grantLimits && stageable.length < leafKeys.length + nested.length) {
                        const skipped = [...leafKeys, ...nested].filter((k) => { const r = limitReasonKey(k); return typeof r === 'string' && r.indexOf('service:') === 0; }).length;
                        if (skipped) notifyLimit(t('admin.limitSkippedService', { count: skipped }));
                    }
                },
            }];
        }

        // clientTricolor only — App-visibility's OWN tricolor slot, built
        // from the App-suffixed sibling of each Web leaf key (see APP_SUFFIX
        // below) so it colors green/yellow/red exactly like Web does, just
        // against `#app` rows instead of plain ones. `locked` additionally
        // marks whether the Web side itself is even covered yet (by plan or
        // client) — a red App slot only becomes a real purchasable checkbox
        // (see appendClientAppSlot) when it isn't locked, matching "App
        // can't be sold without Web".
        function appExtraSlotArgs(webLeafKeys) {
            if (mode !== 'clientTricolor') return undefined;
            const appKeys = webLeafKeys.map((k) => k + APP_SUFFIX);
            const color = colorFor(appKeys);
            const webCovered = webLeafKeys.length > 0 && webLeafKeys.every((k) => planGrantSet.has(k) || effectiveClientSet().has(k));
            return {
                color,
                locked: !webCovered,
                checked: color === 'red' && appKeys.length > 0 && appKeys.every((k) => pendingAdditions.has(k)),
                removeKeys: canRemove && interactive && removableColor(color) ? appKeys.filter(isOwnExtra) : [],
                onRemove: () => appKeys.filter(isOwnExtra).forEach(stageDrop),
                onChange: (checked) => appKeys.forEach((k) => (checked ? stageAdd(k) : stageDrop(k))),
            };
        }

        // Column rows price/sell App-vision as ONE toggle on the column's
        // own "solo-ver" leaf (mirrors computeAppToggle/appColumnColorFor
        // elsewhere in this file) — never the 4 Ver/Operar/Editar/Autorizar
        // sub-permission keys the WEB side uses for a column.
        function appColumnExtraSlot(soloVerKey, webLevelKeys) {
            if (mode !== 'clientTricolor') return undefined;
            const appKey = soloVerKey + APP_SUFFIX;
            const color = colorFor([appKey]);
            const webCovered = webLevelKeys.some((k) => planGrantSet.has(k) || effectiveClientSet().has(k));
            return {
                color,
                locked: !webCovered,
                checked: color === 'red' && pendingAdditions.has(appKey),
                removeKeys: canRemove && interactive && removableColor(color) && isOwnExtra(appKey) ? [appKey] : [],
                onRemove: () => stageDrop(appKey),
                onChange: (checked) => (checked ? stageAdd(appKey) : stageDrop(appKey)),
            };
        }

        // Unchecking a Web key also drops its App-visibility sibling — "App
        // can't stay enabled without Web" applies here too (grantReadonlyCost
        // mode only calls this; costEdit/clientTricolor never do).
        const isServiceLocked = (k) => { const r = limitReasonKey(k); return typeof r === 'string' && r.indexOf('service:') === 0; };
        function setKeys(keys, checked) {
            // Árbol del plan (grantLimits): lo NUEVO que no está habilitado para servicio no se marca (lo que ya estaba incluido se puede quitar y volver a poner); se avisa por qué o cuántos se saltaron.
            if (checked && grantLimits && mode !== 'clientTricolor') {
                const allowed = keys.filter((k) => grantSet.has(k) || !isServiceLocked(k));
                if (allowed.length < keys.length) {
                    notifyLimit(keys.length === 1 ? limitReasonText(limitReasonKey(keys[0])) : t('admin.limitSkippedService', { count: keys.length - allowed.length }));
                    setTimeout(() => render(), 0); // la casilla que se tocó vuelve a verse desmarcada
                }
                keys = allowed;
            }
            // Relación de Accesos: lo que es mínimo indispensable de un acceso habilitado no se quita
            if (!checked && accessEngine) {
                const locked = keys.filter(isRequiredKey);
                if (locked.length) { noteLockedKeys(locked); keys = keys.filter((k) => !isRequiredKey(k)); setTimeout(() => render(), 0); }
            }
            keys.forEach((k) => {
                if (checked) grantSet.add(k);
                else { grantSet.delete(k); grantSet.delete(k + APP_SUFFIX); }
            });
        }

        // "Igualar con Web" (per-row button next to the toggle, and the
        // modal-wide button hosts can wire to equalizeAllAppToWeb below):
        // makes App match Web exactly for these leaves, in BOTH directions
        // -- on where Web is on, off where it isn't. Deliberately not the
        // same as computeAppToggle's own onChange just below, which only
        // ever touches leaves where Web is already ON (that's correct for
        // a manual checkbox click, which can only mean "turn App on/off for
        // what's granted") -- a leaf whose Web grant was removed earlier
        // while its App flag happened to already be on would sail through
        // that path untouched. setKeys already keeps this from happening
        // through the tree's own UI (unchecking Web clears App with it),
        // but data seeded another way (sectorDefaultSet, a server import)
        // isn't guaranteed that invariant, so a button whose whole point is
        // "make App equal to Web" should actually leave it equal.
        function equalizeAppToWeb(leafKeys) {
            leafKeys.forEach((k) => {
                if (grantSet.has(k)) grantSet.add(k + APP_SUFFIX);
                else grantSet.delete(k + APP_SUFFIX);
            });
            render();
        }

        // Additive-only sibling of equalizeAppToWeb above -- turns App on
        // wherever Web is already granted and App isn't yet, never turns
        // anything off. Lets someone fill gaps left by manually-added
        // App-only grants without equalize wiping those out.
        function fillMissingAppToWeb(leafKeys) {
            leafKeys.forEach((k) => {
                if (grantSet.has(k)) grantSet.add(k + APP_SUFFIX);
            });
            render();
        }

        // The modal-wide "Igualar todo" button's handler (exposed publicly
        // as equalizeAllAppToWeb below). Walking grantSet itself instead of
        // re-deriving "every leaf key in the tree" from sectionsData: every
        // Web grant already IN grantSet needs its App sibling turned on,
        // and every #app-suffixed key already in grantSet whose own Web key
        // ISN'T there needs clearing -- between those two passes that's the
        // entire universe of keys equalizeAllAppToWeb could possibly need
        // to touch, with no tree walk required.
        function equalizeAllAppToWeb() {
            if (mode !== 'grantReadonlyCost') return;
            Array.from(grantSet).forEach((k) => {
                if (k.endsWith(APP_SUFFIX)) {
                    if (!grantSet.has(k.slice(0, -APP_SUFFIX.length))) grantSet.delete(k);
                } else {
                    grantSet.add(k + APP_SUFFIX);
                }
            });
            render();
        }

        // Modal-wide sibling of fillMissingAppToWeb above -- same
        // additive-only rule, whole tree at once.
        function fillAllMissingAppToWeb() {
            if (mode === 'grantReadonlyCost') {
                Array.from(grantSet).forEach((k) => {
                    if (!k.endsWith(APP_SUFFIX)) grantSet.add(k + APP_SUFFIX);
                });
                render();
                return;
            }
            if (mode === 'clientTricolor' && interactive) {
                // "Igualar" doesn't have a sensible action in this screen —
                // nothing sold here can be un-sold by a bulk button, only
                // added (see appColumnExtraSlot/appExtraSlotArgs: the
                // checkbox only ever exists on a red/not-yet-sold row) — so
                // this mode only ever gets the additive half of the pair.
                // Same walk computeAdditionalCostTotal below uses to find
                // every screen and column in the tree, staging the #app
                // sibling wherever the Web side is already covered (by plan
                // or by this client's own extras) and the App side isn't
                // green/yellow/pending yet. Container levels (Departamento/
                // Área/Categoría) need nothing of their own here — their
                // color is entirely DERIVED from their leaves (colorFor),
                // same as computeAdditionalCostTotal's own rollup pricing —
                // so filling every screen and column leaf is already complete.
                const set = effectiveClientSet();
                const maybeStage = (webCovered, appKey) => {
                    if (webCovered && !planGrantSet.has(appKey) && !set.has(appKey)) pendingAdditions.add(appKey);
                };
                sectionsData.forEach((section) => {
                    section.items.forEach((item) => {
                        if (!(item.submenu && item.submenu.length)) return;
                        item.submenu.forEach((sm) => {
                            if (!(sm.submenu && sm.submenu.length)) {
                                const smKey = keyOf(section.id, item.id, sm.id);
                                maybeStage(planGrantSet.has(smKey) || set.has(smKey), smKey + APP_SUFFIX);
                                return;
                            }
                            sm.submenu.forEach((subSm) => {
                                const subSmItemId = subSm.standalone ? subSm.id : item.id;
                                const subSmSubmenuId = subSm.standalone ? null : `${sm.id}/${subSm.id}`;
                                const subSmKey = keyOf(section.id, subSmItemId, subSmSubmenuId);
                                maybeStage(planGrantSet.has(subSmKey) || set.has(subSmKey), subSmKey + APP_SUFFIX);
                                if (!(subSm.submenu && subSm.submenu.length)) return;
                                subSm.submenu.forEach((col) => {
                                    const base = `${sm.id}/${subSm.id}/${col.id}`;
                                    const soloVerKeyCol = keyOf(section.id, item.id, `${base}/solo-ver`);
                                    const levelKeys = [...COLUMN_LEVELS, COLUMN_AUTHORIZE, COLUMN_ELIMINAR].map((l) => keyOf(section.id, item.id, `${base}/${l.id}`));
                                    const webCovered = levelKeys.some((k) => planGrantSet.has(k) || set.has(k));
                                    maybeStage(webCovered, soloVerKeyCol + APP_SUFFIX);
                                });
                            });
                        });
                    });
                });
                render();
            }
        }

        // grantReadonlyCost only — App is a plain paired toggle per node,
        // no eligibility filter (a Plan isn't tied to a client/sector the
        // way PermissionTree.js's client tree is), just "locked until this
        // same node's Web grant is on" — same rule Operar/Editar/Autorizar
        // already follow via colInput/verGranted above.
        function computeAppToggle(leafKeys) {
            if (mode !== 'grantReadonlyCost') return null;
            const grantedLeaves = leafKeys.filter((k) => grantSet.has(k));
            const appOnCount = grantedLeaves.filter((k) => grantSet.has(k + APP_SUFFIX)).length;
            return {
                checked: grantedLeaves.length > 0 && appOnCount === grantedLeaves.length,
                indeterminate: appOnCount > 0 && appOnCount < grantedLeaves.length,
                disabled: grantedLeaves.length === 0,
                equalize: grantedLeaves.length > 0 ? () => equalizeAppToWeb(leafKeys) : null,
                fillMissing: grantedLeaves.some((k) => !grantSet.has(k + APP_SUFFIX)) ? () => fillMissingAppToWeb(leafKeys) : null,
                onChange: (checked) => {
                    grantedLeaves.forEach((k) => (checked ? grantSet.add(k + APP_SUFFIX) : grantSet.delete(k + APP_SUFFIX)));
                    render();
                },
            };
        }

        // grantReadonlyCost only — costKey (the SAME key already passed to
        // buildRow for this row's own Web cost badge) shows what THIS
        // node's App-vision reference price is, read from the same
        // costMap GEIPSA set in costEdit mode (key + APP_SUFFIX) — a
        // separate, independent price from the Web one, same "priced at
        // every level on purpose" rule the rest of this file already
        // follows.
        function appendAppToggle(row, appToggle, costKey) {
            if (!appToggle) return;
            const label = document.createElement('label');
            label.className = 'perm-tree-app-toggle';
            label.title = t('main.appVisionColumn');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = appToggle.checked;
            input.indeterminate = appToggle.indeterminate;
            input.disabled = appToggle.disabled;
            input.addEventListener('change', () => appToggle.onChange(input.checked));
            const icon = document.createElement('i');
            icon.className = 'bx bx-mobile-alt';
            icon.setAttribute('aria-hidden', 'true');
            label.append(input, icon);
            row.appendChild(label);
            // "Igualar con Web" for just this row/group -- same operation
            // the modal-wide button (see equalizeAllAppToWeb) runs over
            // the whole tree, scoped to this one node's own leaves instead.
            // Only shown where there's something to equalize (equalize is
            // null once this node has no Web-granted leaves at all).
            if (appToggle.equalize) {
                const eqBtn = document.createElement('button');
                eqBtn.type = 'button';
                eqBtn.className = 'perm-tree-app-equalize-btn';
                eqBtn.title = t('main.appEqualizeRow');
                eqBtn.setAttribute('aria-label', t('main.appEqualizeRow'));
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
                fillBtn.innerHTML = '<i class="bx bx-list-plus" aria-hidden="true"></i>';
                fillBtn.addEventListener('click', appToggle.fillMissing);
                row.appendChild(fillBtn);
            }
            if (costKey != null) row.appendChild(buildCostSlot(costKey + APP_SUFFIX));
        }

        // clientTricolor only — mirrors the Web colorSlot rendering right
        // above (badge, or a real checkbox when red + interactive), just for
        // the App-suffixed slot built by appExtraSlotArgs/appColumnExtraSlot.
        // A red slot stays a plain locked badge (never a clickable checkbox)
        // when its own `locked` flag is set — Web isn't covered here yet, so
        // there's nothing to sell App-vision on top of. The read-only badge
        // keeps the bx-mobile-alt icon (just tinted, not a checkbox) instead
        // of reusing buildStatusBadge's generic check/lock glyphs — those
        // are IDENTICAL to the row's own Web status badge right next to it,
        // so a read-only viewer (see Business-MisAccesos.js) couldn't tell
        // App status was even being shown at all.
        function appendClientAppSlot(row, appColorSlot, costKey) {
            if (!appColorSlot) return;
            const isRedInteractive = !!(appColorSlot.color === 'red' && interactive && !appColorSlot.locked);
            const isRemovable = !!((appColorSlot.color === 'yellow' || appColorSlot.color === 'green') && interactive && appColorSlot.removeKeys && appColorSlot.removeKeys.length);
            if (toggleMode && (isRedInteractive || isRemovable)) {
                // «+ Adicionales» del cliente: el celular de color es el interruptor (un clic activa, otro desactiva), sin casilla azul
                row.appendChild(isRemovable
                    ? buildToggleBadge(appColorSlot.color === 'green' ? 'green' : 'on', t('main.permToggleOff'), () => appColorSlot.onRemove(), 'bx-mobile-alt')
                    : buildToggleBadge('off', t('main.permToggleOn'), () => appColorSlot.onChange(true), 'bx-mobile-alt'));
            } else if (isRedInteractive || isRemovable) {
                const label = document.createElement('label');
                label.className = isRemovable && allowRemove ? `perm-tree-app-toggle ${appColorSlot.color === 'green' ? 'perm-tree-check-plan' : 'perm-tree-check-extra'}` : 'perm-tree-app-toggle';
                label.title = isRemovable ? t(appColorSlot.color === 'green' ? 'main.permRemovePlan' : (allowRemove ? 'main.permRemoveExtra' : 'main.permRemoveExtraClient')) : t('main.appVisionColumn');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.checked = isRemovable ? true : !!appColorSlot.checked;
                input.addEventListener('change', () => { if (isRemovable) appColorSlot.onRemove(); else appColorSlot.onChange(input.checked); render(); });
                const icon = document.createElement('i');
                icon.className = 'bx bx-mobile-alt';
                icon.setAttribute('aria-hidden', 'true');
                label.append(input, icon);
                row.appendChild(label);
            } else {
                // color is null for a container whose children are covered by
                // a MIX of sources (colorFor's "partial" branch) -- rendering
                // nothing here read as "nothing enabled" even when most of
                // the group actually was, which is exactly why this looked
                // broken/blank. 'mixed' gets its own badge instead of being
                // silently skipped (see perm-tree-app-status-mixed in
                // Admin.css) -- confirmed live: App coverage hits this far
                // more than Web does, since it isn't automatically kept in
                // sync with Web (that's what Igualar/Agregar faltante are for).
                const badge = document.createElement('span');
                badge.className = `perm-tree-app-status perm-tree-app-status-${appColorSlot.color || 'mixed'}`;
                badge.title = t('main.appVisionColumn');
                const icon = document.createElement('i');
                icon.className = 'bx bx-mobile-alt';
                icon.setAttribute('aria-hidden', 'true');
                badge.appendChild(icon);
                row.appendChild(badge);
            }
            if (interactive && costKey != null && !asTable) row.appendChild(buildCostSlot(costKey + APP_SUFFIX));
        }

        // Replicar (ver previewReplicate / replicateFrom en el objeto que devuelve create): calcula, y si apply es true marca, lo que entra y lo que sale.
        const LEVEL_SUFFIX_RE = /\/(solo-ver|ver-y-operar|editar|autorizar|eliminar|notificar(?:-[a-z]+)?|buscar-[a-z]+)$/;
        // un «acceso» para contar: la pantalla, columna o icono sin su nivel (Ver, Operar…) ni su versión de App
        const unitOfKey = (k) => String(k).replace(APP_SUFFIX, '').replace(LEVEL_SUFFIX_RE, '');
        function labelOfKey(key) {
            const [sId, iId, smId] = String(key).replace(APP_SUFFIX, '').split('::');
            const sec = sectionsData.find((s) => s.id === sId);
            if (!sec) return sId;
            if (sId === 'main' && iId === 'cc-list') {
                const cc = costCenters.find((c) => `cc-${c.id}` === smId);
                return cc ? `${cc.code} - ${cc.name}` : t('sidebar.costCenters');
            }
            const item = sec.items.find((i) => i.id === iId);
            const sectionLabel = t(sectionLabelKey(sec));
            return item && item.labelKey ? `${sectionLabel} › ${t(item.labelKey, item.labelParams)}` : sectionLabel;
        }
        function limitTagText(reason) {
            if (reason === 'assignment') return t('main.limitAssignmentTag');
            if (reason === 'status') return t('main.limitStatusTag');
            if (typeof reason === 'string' && reason.indexOf('service:') === 0) return t('main.limitServiceTag');
            return t('main.limitContractTag');
        }
        function planReplicate(source, { what = 'all', how = 'add' }, apply) {
            const excl = new Set(((source && source.exclusions) || []).map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
            const srcKeys = new Set();
            if (what !== 'extras') buildExpandedSet((source && source.jobPositionGrants) || []).forEach((k) => { if (!excl.has(k)) srcKeys.add(k); });
            buildExpandedSet((source && source.grants) || []).forEach((k) => srcKeys.add(k));
            const sectionIds = new Set(sectionsData.map((s) => s.id));
            const have = (k) => planGrantSet.has(k) || effectiveClientSet().has(k);
            const addKeys = [];
            const blocked = new Map(); // etiqueta → motivo
            srcKeys.forEach((k) => {
                if (have(k)) return;
                const reason = !sectionIds.has(String(k).split('::')[0]) ? 'contract' : limitReasonKey(k);
                if (reason) { const label = labelOfKey(k); if (!blocked.has(label)) blocked.set(label, limitTagText(reason)); return; }
                addKeys.push(k);
            });
            // reemplazar: lo que esta persona tenía como adicional (guardado o de esta sesión) y la otra no tiene, se quita
            const dropKeys = how === 'replace'
                ? Array.from(effectiveClientSet()).filter((k) => !srcKeys.has(k) && !planGrantSet.has(k) && !(accessEngine && isRequiredKey(k)))
                : [];
            if (apply) {
                addKeys.forEach((k) => stageAdd(k));
                dropKeys.forEach((k) => stageDrop(k));
                render();
                container.dispatchEvent(new CustomEvent('perm-tree:changed', { bubbles: true }));
            }
            return {
                add: new Set(addKeys.map(unitOfKey)).size,
                remove: new Set(dropKeys.map(unitOfKey)).size,
                blocked: Array.from(blocked, ([label, reason]) => ({ label, reason })),
            };
        }

        const COLUMN_LEVELS = [
            { id: 'solo-ver', labelKey: 'main.permSoloVer' },
            { id: 'ver-y-operar', labelKey: 'main.permVerYOperar' },
            { id: 'editar', labelKey: 'main.permEditar' },
        ];
        const COLUMN_AUTHORIZE = { id: 'autorizar', labelKey: 'main.permAutorizar' };
        // Same independent-5th-toggle treatment as Autorizar -- see
        // canDeleteColumn in db.js for what actually reads this leaf.
        const COLUMN_ELIMINAR = { id: 'eliminar', labelKey: 'main.permEliminar' };
        const COLUMN_LEVEL_ICONS = { 'ver-y-operar': 'bx-play', editar: 'bx-edit', autorizar: 'bx-shield-check', eliminar: 'bx-trash' };

        // Ver y Operar/Editar/Autorizar as one connected row instead of 3
        // stacked plain checkboxes — same fix as PermissionTree.js's own
        // buildLevelSequenceRow (ported here since this file is a
        // deliberate standalone copy, not a shared component). A chevron
        // between each pair is purely decorative — grantReadonlyCost mode
        // keeps them freely combinable, never mutually exclusive.
        function buildLevelSequenceRow(depth, items) {
            const row = document.createElement('div');
            row.className = `perm-tree-row perm-tree-depth-${depth}`;
            const spacer = document.createElement('span');
            spacer.className = 'perm-tree-toggle-spacer';
            row.appendChild(spacer);
            const group = document.createElement('div');
            group.className = 'perm-tree-level-group';
            items.forEach((item, i) => {
                if (i > 0) {
                    const sep = document.createElement('i');
                    sep.className = 'bx bx-chevron-right perm-tree-level-sep';
                    sep.setAttribute('aria-hidden', 'true');
                    group.appendChild(sep);
                }
                const label = document.createElement('label');
                label.className = `perm-tree-level-item${item.lockedColor ? ` perm-tree-level-item-${item.lockedColor}` : ''}`;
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

        // costEdit mode: Columna is a flat priced leaf, no expand, pricing
        // stops here (never descends into the 4 sub-permission levels).
        // clientTricolor mode: same flat-leaf treatment, colored/checkable
        // as one unit (see columnColorFor/extraSlotArgs's header comments).
        // grantReadonlyCost mode: intentionally DIFFERENT from
        // PermissionTree.js here (confirmed with the user) -- a Plan is
        // deciding which capability LEVELS it makes available at all, not
        // which single one applies to a real user, so Ver y Operar/Editar/
        // Autorizar are independently combinable (not mutually exclusive)
        // once Ver is on -- but locked (disabled, unselectable) while Ver
        // is off, since none of them make sense without it. Ver itself is
        // merged into the Columna row's own checkbox (same as
        // PermissionTree.js's column row), which also carries the
        // read-only cost badge for the whole column. Shared by both plain
        // columns and columns nested inside a classification group (see
        // renderClassificationGroup below) via an arbitrary `base` prefix.
        function renderColumnRow(container, section, item, base, col, depth) {
            const colCostKey = keyOf(section.id, item.id, base);

            if (mode === 'costEdit') {
                const { row } = buildRow(t(col.labelKey, col.labelParams), depth, null, colCostKey);
                container.appendChild(row);
                return;
            }

            if (mode === 'clientTricolor' && columnLevels) {
                const soloVerKeyTri = keyOf(section.id, item.id, `${base}/solo-ver`);
                const subLevelKeys = COLUMN_LEVELS.filter((l) => l.id !== 'solo-ver')
                    .concat(COLUMN_AUTHORIZE, COLUMN_ELIMINAR)
                    .map((l) => keyOf(section.id, item.id, `${base}/${l.id}`));
                const soloVerColor = columnColorFor([soloVerKeyTri]);
                const colTreeKey = `col::${section.id}::${item.id}::${base}`;
                const colExpanded = expandedHas(expandedItems, colTreeKey);
                const columnRemoveKeys = canRemove && interactive && removableColor(soloVerColor) ? [soloVerKeyTri, ...subLevelKeys].filter(isOwnExtra) : [];
                const colorSlot = {
                    color: soloVerColor,
                    limitReason: soloVerColor === 'red' ? limitReasonKey(soloVerKeyTri) : null,
                    checked: soloVerColor === 'red' && interactive && pendingAdditions.has(soloVerKeyTri),
                    removeKeys: columnRemoveKeys,
                    excluded: allowRemove && excludedKeys.has(soloVerKeyTri),
                    onRemove: () => columnRemoveKeys.forEach(stageDrop),
                    onChange: (checked) => {
                        if (checked && isLimitLocked(soloVerKeyTri)) return;
                        if (checked) stageAdd(soloVerKeyTri);
                        else {
                            stageDrop(soloVerKeyTri);
                            // Operar/Editar/Autorizar can't stay pending without Ver.
                            subLevelKeys.forEach((k) => stageDrop(k));
                        }
                        render();
                    },
                };
                const { row } = buildRow(t(col.labelKey, col.labelParams), depth, {
                    expanded: colExpanded,
                    onToggle: () => { if (colExpanded) expandedItems.delete(colTreeKey); else expandedItems.add(colTreeKey); },
                }, colCostKey, colorSlot, appColumnExtraSlot(soloVerKeyTri, [soloVerKeyTri, ...subLevelKeys]), null, soloVerKeyTri);
                container.appendChild(row);
                if (!colExpanded) return;

                const verGranted = soloVerColor !== 'red';
                const items = COLUMN_LEVELS.filter((l) => l.id !== 'solo-ver').concat(COLUMN_AUTHORIZE, COLUMN_ELIMINAR).map((level) => {
                    const levelKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                    const levelColor = columnColorFor([levelKey]);
                    const removableLevel = canRemove && interactive && removableColor(levelColor) && isOwnExtra(levelKey);
                    const locked = levelColor !== 'red' && !removableLevel;
                    return {
                        icon: COLUMN_LEVEL_ICONS[level.id],
                        label: t(level.labelKey),
                        checked: locked || removableLevel || (interactive && pendingAdditions.has(levelKey)),
                        // un nivel que es el mínimo de un acceso que se opera no se quita (Relación de Accesos)
                        disabled: removableLevel ? isRequiredKey(levelKey) : (locked || !interactive || !verGranted || isLimitLocked(levelKey)),
                        lockedColor: levelColor !== 'red' ? levelColor : undefined,
                        onChange: (checked) => { if (checked) stageAdd(levelKey); else stageDrop(levelKey); render(); },
                    };
                });
                container.appendChild(buildLevelSequenceRow(depth + 1, items));
                return;
            }

            if (mode === 'clientTricolor') {
                const levelKeys = [...COLUMN_LEVELS, COLUMN_AUTHORIZE, COLUMN_ELIMINAR].map((l) => keyOf(section.id, item.id, `${base}/${l.id}`));
                const color = columnColorFor(levelKeys);
                const columnLocked = isLimitLocked(keyOf(section.id, item.id, `${base}/solo-ver`));
                const legacyRemoveKeys = canRemove && interactive && removableColor(color) ? levelKeys.filter(isOwnExtra) : [];
                const colorSlot = {
                    color,
                    limitReason: color === 'red' && columnLocked ? limitReasonKey(keyOf(section.id, item.id, `${base}/solo-ver`)) : null,
                    checked: color === 'red' && !columnLocked && levelKeys.every((k) => pendingAdditions.has(k)),
                    removeKeys: legacyRemoveKeys,
                    onRemove: () => legacyRemoveKeys.forEach(stageDrop),
                    onChange: (checked) => { if (!columnLocked) levelKeys.forEach((k) => (checked ? stageAdd(k) : stageDrop(k))); },
                };
                const soloVerKeyTri = keyOf(section.id, item.id, `${base}/solo-ver`);
                const { row } = buildRow(t(col.labelKey, col.labelParams), depth, null, colCostKey, colorSlot, appColumnExtraSlot(soloVerKeyTri, levelKeys), null, soloVerKeyTri);
                container.appendChild(row);
                return;
            }

            const colTreeKey = `col::${section.id}::${item.id}::${base}`;
            const colExpanded = expandedHas(expandedItems, colTreeKey);
            const soloVerKey = keyOf(section.id, item.id, `${base}/solo-ver`);
            const { row: colRow, input: colInput } = buildRow(t(col.labelKey, col.labelParams), depth, {
                expanded: colExpanded,
                onToggle: () => { if (colExpanded) expandedItems.delete(colTreeKey); else expandedItems.add(colTreeKey); },
            }, colCostKey, undefined, computeAppToggle([soloVerKey]));
            colInput.checked = grantSet.has(soloVerKey);
            colInput.addEventListener('change', () => {
                setKeys([soloVerKey], colInput.checked);
                // Operar/Editar/Autorizar/Eliminar can't stay granted without Ver.
                if (!colInput.checked) {
                    [...COLUMN_LEVELS, COLUMN_AUTHORIZE, COLUMN_ELIMINAR].forEach((level) => {
                        if (level.id === 'solo-ver') return;
                        grantSet.delete(keyOf(section.id, item.id, `${base}/${level.id}`));
                    });
                }
                render();
            });
            container.appendChild(colRow);
            if (!colExpanded) return;

            const verGranted = grantSet.has(soloVerKey);
            const authKey = keyOf(section.id, item.id, `${base}/${COLUMN_AUTHORIZE.id}`);
            const deleteKey = keyOf(section.id, item.id, `${base}/${COLUMN_ELIMINAR.id}`);
            const items = [
                ...COLUMN_LEVELS.filter((level) => level.id !== 'solo-ver').map((level) => {
                    const levelKey = keyOf(section.id, item.id, `${base}/${level.id}`);
                    return {
                        icon: COLUMN_LEVEL_ICONS[level.id],
                        label: t(level.labelKey),
                        checked: grantSet.has(levelKey),
                        disabled: !verGranted,
                        onChange: (checked) => { setKeys([levelKey], checked); render(); },
                    };
                }),
                {
                    icon: COLUMN_LEVEL_ICONS.autorizar,
                    label: t(COLUMN_AUTHORIZE.labelKey),
                    checked: grantSet.has(authKey),
                    disabled: !verGranted,
                    onChange: (checked) => { setKeys([authKey], checked); render(); },
                },
                {
                    icon: COLUMN_LEVEL_ICONS.eliminar,
                    label: t(COLUMN_ELIMINAR.labelKey),
                    checked: grantSet.has(deleteKey),
                    disabled: !verGranted,
                    onChange: (checked) => { setKeys([deleteKey], checked); render(); },
                },
            ];
            container.appendChild(buildLevelSequenceRow(depth + 1, items));
        }

        // A classification (e.g. "Control Interno") groups several columns
        // under one expandable row, same container pattern as `sm` nodes
        // with a sub-submenu (see render() below) — leafKeys computed
        // locally (one "solo-ver" key per column) since Columna is outside
        // leafKeysUnder's reach on purpose. costEdit mode gets no cost slot
        // of its own here (pricing stays at Columna); clientTricolor gets
        // its color from the same extraSlotArgs/colorFor every other
        // container level already uses; grantReadonlyCost cascades
        // "solo-ver" to every column on click, mirroring PermissionTree.js.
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

        function renderClassificationGroup(container, section, item, sm, subSm, cls, columns) {
            const classBase = `${sm.id}/${subSm.id}/${cls.id}`;
            // columns: las columnas que muestra este grupo con su llave estructural (cuando un nivel las reclasificó); sin ellas, las suyas.
            const rows = columns || cls.submenu.map((col) => ({ col, base: `${classBase}/${col.id}` }));
            const classLeafKeys = rows.map((r) => keyOf(section.id, item.id, `${r.base}/solo-ver`));
            const classChecked = classLeafKeys.filter((k) => grantSet.has(k)).length;
            const classTreeKey = `cls::${section.id}::${item.id}::${classBase}`;
            const classExpanded = expandedHas(expandedItems, classTreeKey);
            // Depth 5 — a sibling of the table's own plain columns (also 5,
            // see renderColumns), not depth 4 (the "Tabla <X>" heading's own
            // depth) — same fix as PermissionTree.js's renderClassificationGroup,
            // otherwise its children (forced to the shared depth-5 indent)
            // are indistinguishable from every other depth-5 column.
            const { row, input } = buildRow(t(cls.labelKey, cls.labelParams), 5, {
                expanded: classExpanded,
                onToggle: () => { if (classExpanded) expandedItems.delete(classTreeKey); else expandedItems.add(classTreeKey); },
            }, ...extraSlotArgs(null, classLeafKeys), computeAppToggle(classLeafKeys) || appExtraSlotArgs(classLeafKeys), cls.id);
            row.classList.add('perm-tree-row-classification');
            if (input && mode !== 'clientTricolor') {
                input.checked = classChecked === classLeafKeys.length;
                input.indeterminate = classChecked > 0 && classChecked < classLeafKeys.length;
                input.addEventListener('change', () => { setKeys(classLeafKeys, input.checked); render(); });
            }
            container.appendChild(row);
            if (!classExpanded) return;
            // Own tinted wrapper (same idea as PermissionTree.js) so the
            // whole group reads as one visual unit distinct from the plain
            // columns around it.
            const classChildren = document.createElement('div');
            classChildren.className = 'perm-tree-classification-children';
            container.appendChild(classChildren);
            rows.forEach((r) => renderOriginColumnRow(classChildren, () => renderColumnRow(classChildren, section, item, r.base, r.col, 6), r));
        }

        // Every column's own "solo-ver" key under this pantalla's Tabla,
        // classification groups expanded to their own columns -- same
        // traversal renderColumns itself walks below, reused so the "Tabla
        // <X>" heading's own checkbox (select every column at once) and its
        // checked/indeterminate reflection read/write the exact same set.
        function tableSoloVerKeys(section, item, sm, subSm) {
            const keys = [];
            (subSm.submenu || []).forEach((entry) => {
                const cols = entry.isClassification ? entry.submenu : [entry];
                cols.forEach((col) => {
                    const colBase = entry.isClassification
                        ? `${sm.id}/${subSm.id}/${entry.id}/${col.id}`
                        : `${sm.id}/${subSm.id}/${entry.id}`;
                    keys.push(keyOf(section.id, item.id, `${colBase}/solo-ver`));
                });
            });
            return keys;
        }

        // Las llaves de los iconos de una pantalla («Iconos Personalización»): las mismas que lee renderIcons.
        const iconKeysOf = (section, item, sm, subSm) => (subSm.iconsSubmenu || []).map((icon) => keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`));
        // clientTricolor: todo lo que cuenta para saber si un nivel «tiene todos sus accesos»: sus pantallas y, de cada pantalla, sus columnas (las mismas llaves que cuenta la fila «Tabla <X>») y sus iconos.
        const coverageOfSubSm = (section, item, sm, subSm) => [
            subSm.standalone ? keyOf(section.id, subSm.id, null) : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`),
            ...tableSoloVerKeys(section, item, sm, subSm),
            ...iconKeysOf(section, item, sm, subSm),
        ];
        const coverageOfSm = (section, item, sm) => (sm.submenu && sm.submenu.length ? sm.submenu.flatMap((subSm) => coverageOfSubSm(section, item, sm, subSm)) : [keyOf(section.id, item.id, sm.id)]);
        const coverageOfItem = (section, item) => (item.submenu && item.submenu.length ? item.submenu.flatMap((sm) => coverageOfSm(section, item, sm)) : [keyOf(section.id, item.id, null)]);

        // Mirrors PermissionTree.js's cascadeTableColumns -- checking the
        // heading lands every column on Solo Ver only (Operar/Editar/
        // Autorizar stay a deliberate per-column choice); unchecking clears
        // all 4 levels for every column.
        function cascadeTableColumns(section, item, sm, subSm, checked) {
            (subSm.submenu || []).forEach((entry) => {
                const cols = entry.isClassification ? entry.submenu : [entry];
                cols.forEach((col) => {
                    const colBase = entry.isClassification
                        ? `${sm.id}/${subSm.id}/${entry.id}/${col.id}`
                        : `${sm.id}/${subSm.id}/${entry.id}`;
                    [...COLUMN_LEVELS, COLUMN_AUTHORIZE].forEach((level) => {
                        if (checked && level.id === 'solo-ver') return;
                        grantSet.delete(keyOf(section.id, item.id, `${colBase}/${level.id}`));
                    });
                    if (checked) setKeys([keyOf(section.id, item.id, `${colBase}/solo-ver`)], true);
                });
            });
        }

        // «Iconos Personalización» de una pantalla (iconsSubmenu): un nodo como «Tabla <X>», con cada icono como su propio permiso de sí o no (la llave es <pantalla>/<icono>, la misma que lee
        // hasTableIconGrant en db.js). Sin precio (los iconos no se cobran) y sin visión App (los iconos de la Web no tienen versión App); en el árbol de costos no se dibuja.
        function renderIcons(container, section, item, sm, subSm) {
            const icons = subSm.iconsSubmenu || [];
            if (!icons.length || mode === 'costEdit') return;
            const iconKeyOf = (icon) => keyOf(section.id, item.id, `${sm.id}/${subSm.id}/${icon.id}`);
            const leafKeys = icons.map(iconKeyOf);
            const iconsTreeKey = `icons::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const iconsExpanded = expandedHas(expandedItems, iconsTreeKey);
            const checkedCount = leafKeys.filter((k) => grantSet.has(k)).length;
            const { row: headRow, input: headInput } = buildRow(t('menu.iconsPersonalization'), 4, {
                expanded: iconsExpanded,
                onToggle: () => { if (iconsExpanded) expandedItems.delete(iconsTreeKey); else expandedItems.add(iconsTreeKey); },
            }, ...extraSlotArgs(null, leafKeys));
            if (headInput && mode !== 'clientTricolor') {
                headInput.checked = leafKeys.length > 0 && checkedCount === leafKeys.length;
                headInput.indeterminate = checkedCount > 0 && checkedCount < leafKeys.length;
                headInput.addEventListener('change', () => { setKeys(leafKeys, headInput.checked); render(); });
            }
            container.appendChild(headRow);
            if (!iconsExpanded) return;
            icons.forEach((icon) => {
                const key = iconKeyOf(icon);
                const { row, input } = buildRow(t(icon.labelKey), 5, null, ...extraSlotArgs(key, [key]), undefined, null, key);
                if (input && mode !== 'clientTricolor') {
                    input.checked = grantSet.has(key);
                    input.addEventListener('change', () => { setKeys([key], input.checked); render(); });
                }
                container.appendChild(row);
            });
        }

        function renderColumns(container, section, item, sm, subSm) {
            // "Tabla <X>" heading is its own collapsible unit too (same
            // convention as PermissionTree.js's renderTableColumns), and (in
            // grantReadonlyCost mode) now has its own select-all checkbox
            // too, same as PermissionTree.js's just got -- one toggle folds
            // just the column list, independent of the OUTER toggle on
            // subSm's own row (see below) that hides this whole block
            // (heading + columns) entirely.
            const tableTreeKey = `table::${section.id}::${item.id}::${sm.id}/${subSm.id}`;
            const tableExpanded = expandedHas(expandedItems, tableTreeKey);
            const tableLeafKeys = tableSoloVerKeys(section, item, sm, subSm);
            const tableChecked = tableLeafKeys.filter((k) => grantSet.has(k)).length;
            const { row: tableRowEl, input: tableInput } = buildRow(`${t('main.tablePrefix')} ${t(subSm.labelKey, subSm.labelParams)}`, 4, {
                expanded: tableExpanded,
                onToggle: () => { if (tableExpanded) expandedItems.delete(tableTreeKey); else expandedItems.add(tableTreeKey); },
            }, ...extraSlotArgs(null, tableLeafKeys), computeAppToggle(tableLeafKeys) || appExtraSlotArgs(tableLeafKeys));
            if (tableInput && mode !== 'clientTricolor') {
                tableInput.checked = tableLeafKeys.length > 0 && tableChecked === tableLeafKeys.length;
                tableInput.indeterminate = tableChecked > 0 && tableChecked < tableLeafKeys.length;
                tableInput.addEventListener('change', () => {
                    cascadeTableColumns(section, item, sm, subSm, tableInput.checked);
                    render();
                });
            }
            container.appendChild(tableRowEl);
            if (!tableExpanded) return;
            const regrouped = effectiveClassGroupsFor(section, item, sm, subSm);
            if (regrouped) {
                regrouped.forEach((g) => {
                    if (g.cls) { renderClassificationGroup(container, section, item, sm, subSm, g.cls, g.columns); return; }
                    g.columns.forEach((r) => renderOriginColumnRow(container, () => renderColumnRow(container, section, item, r.base, r.col, 5), r));
                });
                return;
            }
            subSm.submenu.forEach((entry) => {
                if (entry.isClassification) {
                    renderClassificationGroup(container, section, item, sm, subSm, entry);
                    return;
                }
                renderColumnRow(container, section, item, `${sm.id}/${subSm.id}/${entry.id}`, entry, 5);
            });
        }

        // Relación de Accesos: lo bloqueado y lo recomendado solo cambia cuando cambia lo marcado; en un dibujo que no cambia nada (abrir o cerrar un nodo) se reusan sin rehacer la cuenta.
        // Lo que se avisa es lo de siempre: lo bloqueado se repite en cada dibujo, y lo que entró solo se avisa una vez (en el dibujo siguiente ya no hay nada nuevo que agregar).
        let accessResultVersion = -1;
        let accessResultBlocked = [];
        const personAnnouncedBlocked = new Set();
        function render() {
            if (accessEngine) {
                let live;
                if (accessResultVersion === dataVersion) {
                    live = { added: [], addedBy: [], blocked: accessResultBlocked };
                } else {
                    live = recomputeAccessRules();
                    // lo que se intentó quitar y ya no está bloqueado (su acceso se quitó en este mismo clic) se quita ahora, y se vuelve a calcular (la cadena de lo que ese mínimo necesitaba)
                    for (let pass = 0; pass < 4 && lockedAttempts.size; pass += 1) {
                        const free = [...lockedAttempts].filter((k) => !isRequiredKey(k));
                        if (!free.length) break;
                        free.forEach((k) => { lockedAttempts.delete(k); stageDrop(k); });
                        const again = recomputeAccessRules();
                        live = { added: live.added.concat(again.added), addedBy: [...new Set([...live.addedBy, ...again.addedBy])], blocked: [...new Set([...live.blocked, ...again.blocked])] };
                    }
                    accessResultBlocked = live.blocked;
                    accessResultVersion = dataVersion; // después de la cuenta: lo que ella misma marcó ya cuenta
                }
                if (accessReady && live.addedBy.length) accessToast(t('admin.minAutoLive', { access: accessNamesText(live.addedBy) }), 'info');
                if (personEngine) {
                    // lo que no se pudo dar a una persona se avisa una sola vez (no en cada dibujo)
                    const fresh = live.blocked.filter((name) => !personAnnouncedBlocked.has(name));
                    fresh.forEach((name) => personAnnouncedBlocked.add(name));
                    if (accessReady && fresh.length) accessToast(t('admin.minAutoBlockedPersonLive', { access: accessNamesText(fresh) }), 'warning');
                } else if (accessReady && live.blocked.length) accessToast(t('admin.minAutoBlockedLive', { access: accessNamesText(live.blocked) }), 'warning');
            }
            container.innerHTML = '';
            if (accessEngine && !personEngine) renderAccessSummary();
            if (asTable) container.appendChild(buildTableHead());
            if (mode === 'grantReadonlyCost') {
                const header = document.createElement('div');
                header.className = 'perm-tree-app-header';
                header.innerHTML = `<span class="perm-tree-app-header-label"><i class="bx bx-mobile-alt" aria-hidden="true"></i>${t('main.appVisionColumn')}</span>`;
                container.appendChild(header);
            }
            sectionsData.forEach((section) => {
                const sectionLeafKeys = section.items.flatMap((item) => leafKeysUnder(section, item));
                const sectionChecked = sectionLeafKeys.filter((k) => grantSet.has(k)).length;
                const sectionExpanded = expandedHas(expandedSections, section.id);
                const { row: sectionRowEl, input: sectionInput } = buildRow(t(sectionLabelKey(section)), 0, section.items.length ? {
                    expanded: sectionExpanded,
                    onToggle: () => { if (sectionExpanded) expandedSections.delete(section.id); else expandedSections.add(section.id); },
                } : null, ...extraSlotArgs(keyOf(section.id, null, null), sectionLeafKeys, () => section.items.flatMap((item) => coverageOfItem(section, item))), computeAppToggle(sectionLeafKeys) || appExtraSlotArgs(sectionLeafKeys));
                if (sectionInput && mode !== 'clientTricolor') {
                    sectionInput.checked = sectionChecked === sectionLeafKeys.length && sectionLeafKeys.length > 0;
                    sectionInput.indeterminate = sectionChecked > 0 && sectionChecked < sectionLeafKeys.length;
                    sectionInput.addEventListener('change', () => { setKeys(sectionLeafKeys, sectionInput.checked); render(); });
                }
                container.appendChild(sectionRowEl);
                if (!sectionExpanded) return;

                section.items.forEach((item) => {
                    const itemLeafKeys = leafKeysUnder(section, item);
                    const itemChecked = itemLeafKeys.filter((k) => grantSet.has(k)).length;
                    const hasSubmenu = !!(item.submenu && item.submenu.length);
                    const itemKey = `${section.id}::${item.id}`;
                    const itemExpanded = expandedHas(expandedItems, itemKey);
                    // A leaf item (no submenu -- Home/Panel/Dashboard/etc.) has
                    // exactly ONE real grant tuple, itself, same as a leaf
                    // sm/subSm/column elsewhere in this file -- gets its own
                    // Cambios button. An item WITH a submenu is a pure
                    // container (its own bare key is never individually
                    // logged, only its leaves are -- see setKeys' own
                    // comment), so it gets none, same reasoning as
                    // section/table rows.
                    const { row: itemRowEl, input: itemInput } = buildRow(t(item.labelKey, item.labelParams), 1, hasSubmenu ? {
                        expanded: itemExpanded,
                        onToggle: () => { if (itemExpanded) expandedItems.delete(itemKey); else expandedItems.add(itemKey); },
                    } : null, ...extraSlotArgs(keyOf(section.id, item.id, null), itemLeafKeys, () => coverageOfItem(section, item)), computeAppToggle(itemLeafKeys) || appExtraSlotArgs(itemLeafKeys), null, hasSubmenu ? null : itemLeafKeys[0]);
                    if (itemInput && mode !== 'clientTricolor') {
                        itemInput.checked = itemChecked === itemLeafKeys.length;
                        itemInput.indeterminate = itemChecked > 0 && itemChecked < itemLeafKeys.length;
                        itemInput.addEventListener('change', () => { setKeys(itemLeafKeys, itemInput.checked); render(); });
                    }
                    container.appendChild(itemRowEl);
                    if (!hasSubmenu || !itemExpanded) return;

                    item.submenu.forEach((sm) => {
                        const hasSubSubmenu = !!(sm.submenu && sm.submenu.length);
                        const smCostKey = keyOf(section.id, item.id, sm.id);
                        if (!hasSubSubmenu) {
                            const { row: smRowEl, input: smInput } = buildRow(t(sm.labelKey, sm.labelParams), 2, null, ...extraSlotArgs(smCostKey, [smCostKey]), computeAppToggle([smCostKey]) || appExtraSlotArgs([smCostKey]), null, smCostKey);
                            if (smInput && mode !== 'clientTricolor') {
                                smInput.checked = grantSet.has(smCostKey);
                                smInput.addEventListener('change', () => { setKeys([smCostKey], smInput.checked); render(); });
                            }
                            container.appendChild(smRowEl);
                            return;
                        }

                        const smLeafKeys = sm.submenu.map((subSm) => (
                            subSm.standalone ? keyOf(section.id, subSm.id, null) : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`)
                        ));
                        const smChecked = smLeafKeys.filter((k) => grantSet.has(k)).length;
                        const smKey = `${section.id}::${item.id}::${sm.id}`;
                        const smExpandedNow = expandedHas(expandedItems, smKey);
                        const { row: smRowEl2, input: smInput2 } = buildRow(t(sm.labelKey, sm.labelParams), 2, {
                            expanded: smExpandedNow,
                            onToggle: () => { if (smExpandedNow) expandedItems.delete(smKey); else expandedItems.add(smKey); },
                        }, ...extraSlotArgs(smCostKey, smLeafKeys, () => coverageOfSm(section, item, sm)), computeAppToggle(smLeafKeys) || appExtraSlotArgs(smLeafKeys));
                        if (smInput2 && mode !== 'clientTricolor') {
                            smInput2.checked = smChecked === smLeafKeys.length;
                            smInput2.indeterminate = smChecked > 0 && smChecked < smLeafKeys.length;
                            smInput2.addEventListener('change', () => { setKeys(smLeafKeys, smInput2.checked); render(); });
                        }
                        container.appendChild(smRowEl2);
                        if (!smExpandedNow) return;

                        sm.submenu.forEach((subSm) => {
                            const key = subSm.standalone
                                ? keyOf(section.id, subSm.id, null)
                                : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`);
                            // Own chevron (on top of the checkbox) when this
                            // pantalla has a table — folds the whole "Tabla
                            // <X>" block away as one unit, same fix as
                            // PermissionTree.js's equivalent subRow.
                            const subHasDetail = !!((subSm.submenu && subSm.submenu.length) || (subSm.iconsSubmenu && subSm.iconsSubmenu.length));
                            const subDetailKey = `subdetail::${section.id}::${item.id}::${sm.id}::${subSm.id}`;
                            const subDetailExpanded = expandedHas(expandedItems, subDetailKey);
                            const { row: subRowEl, input: subInput } = buildRow(t(subSm.labelKey, subSm.labelParams), 3, subHasDetail ? {
                                expanded: subDetailExpanded,
                                onToggle: () => { if (subDetailExpanded) expandedItems.delete(subDetailKey); else expandedItems.add(subDetailKey); },
                            } : null, ...extraSlotArgs(key, [key], () => coverageOfSubSm(section, item, sm, subSm)), computeAppToggle([key]) || appExtraSlotArgs([key]), null, key);
                            if (subInput && mode !== 'clientTricolor') {
                                subInput.checked = grantSet.has(key);
                                subInput.addEventListener('change', () => { setKeys([key], subInput.checked); render(); });
                            }
                            container.appendChild(subRowEl);

                            if (subHasDetail && subDetailExpanded) {
                                if (subSm.submenu && subSm.submenu.length) renderColumns(container, section, item, sm, subSm);
                                renderIcons(container, section, item, sm, subSm);
                            }
                        });
                    });
                });
            });
        }

        // clientTricolor only — same per-level independent-sum algorithm as
        // db.js's computeCostTotalForGrantSet, run client-side against
        // effectiveClientSet() (client's own grants + any unsaved pending
        // additions) so the "+ Adicionales" modal can show a running total
        // before Guardar. Never needs to subtract plan overlap: a node can
        // only ever be red (and therefore selectable) when NEITHER the plan
        // nor the client already cover it, so nothing summed here was ever
        // already counted in the plan's own cost.
        function computeAdditionalCostTotal() {
            return computeCostForSet(effectiveClientSet());
        }
        // El precio de un conjunto de llaves con la misma regla del servidor (computeCostTotalForGrantSet): un contenedor cuenta si todas sus hojas están, la pantalla y la columna con que haya una llave suya.
        function computeCostForSet(set) {
            const costOf = (k) => costMap.get(k) || 0;
            let total = 0;
            sectionsData.forEach((section) => {
                const sectionLeafKeys = section.items.flatMap((item) => leafKeysUnder(section, item));
                const sectionKey = keyOf(section.id, null, null);
                if (sectionLeafKeys.length && sectionLeafKeys.every((k) => set.has(k))) total += costOf(sectionKey);
                if (sectionLeafKeys.length && sectionLeafKeys.every((k) => set.has(k + APP_SUFFIX))) total += costOf(sectionKey + APP_SUFFIX);

                section.items.forEach((item) => {
                    const itemLeafKeys = leafKeysUnder(section, item);
                    const itemKey = keyOf(section.id, item.id, null);
                    if (itemLeafKeys.length && itemLeafKeys.every((k) => set.has(k))) total += costOf(itemKey);
                    if (itemLeafKeys.length && itemLeafKeys.every((k) => set.has(k + APP_SUFFIX))) total += costOf(itemKey + APP_SUFFIX);
                    if (!(item.submenu && item.submenu.length)) return;

                    item.submenu.forEach((sm) => {
                        const smCostKey = keyOf(section.id, item.id, sm.id);
                        if (!(sm.submenu && sm.submenu.length)) {
                            if (set.has(smCostKey)) total += costOf(smCostKey);
                            if (set.has(smCostKey + APP_SUFFIX)) total += costOf(smCostKey + APP_SUFFIX);
                            return;
                        }
                        const smLeafKeys = sm.submenu.map((subSm) => (
                            subSm.standalone ? keyOf(section.id, subSm.id, null) : keyOf(section.id, item.id, `${sm.id}/${subSm.id}`)
                        ));
                        if (smLeafKeys.every((k) => set.has(k))) total += costOf(smCostKey);
                        if (smLeafKeys.every((k) => set.has(k + APP_SUFFIX))) total += costOf(smCostKey + APP_SUFFIX);

                        sm.submenu.forEach((subSm) => {
                            // Pantalla's OWN price — same fix as db.js's
                            // computeCostTotalForGrantSet (see its comment):
                            // independent from, and in addition to, the
                            // Categoría rollup above and any Columna prices
                            // below.
                            const subSmItemId = subSm.standalone ? subSm.id : item.id;
                            const subSmSubmenuId = subSm.standalone ? null : `${sm.id}/${subSm.id}`;
                            const subSmKey = keyOf(section.id, subSmItemId, subSmSubmenuId);
                            if (set.has(subSmKey)) total += costOf(subSmKey);
                            if (set.has(subSmKey + APP_SUFFIX)) total += costOf(subSmKey + APP_SUFFIX);
                            if (!(subSm.submenu && subSm.submenu.length)) return;
                            subSm.submenu.forEach((col) => {
                                const base = `${sm.id}/${subSm.id}/${col.id}`;
                                const colKey = keyOf(section.id, item.id, base);
                                const levelKeys = [...COLUMN_LEVELS, COLUMN_AUTHORIZE, COLUMN_ELIMINAR].map((l) => keyOf(section.id, item.id, `${base}/${l.id}`));
                                if (levelKeys.some((k) => set.has(k))) total += costOf(colKey);
                                // App-vision for a column is its own single
                                // "solo-ver" toggle (see appColumnExtraSlot),
                                // never the 4 sub-permission levels.
                                if (set.has(keyOf(section.id, item.id, `${base}/solo-ver`) + APP_SUFFIX)) {
                                    total += costOf(colKey + APP_SUFFIX);
                                }
                            });
                        });
                    });
                });
            });
            return total;
        }

        // "Cambios" dialog -- clientTricolor only (see buildRow's own guard).
        // Self-contained, same shape as PermissionTree.js's own
        // ensureHistoryDialog/openHistoryDialog (this file is a deliberate
        // copy, not a wrapper -- see the header comment), adapted for a
        // grant's own binary field instead of Estatus/Web/App/Clasificación:
        // every entry here has field === 'granted', old/new values are the
        // strings 'true'/'false' (see logClientPermissionChange/
        // logUserGrantChange in db.js).
        function formatGrantChange(entry) {
            const bool = (v) => (v === 'true' ? t('main.changeHistoryGranted') : t('main.changeHistoryNotGranted'));
            return `${bool(entry.oldValue)} → ${bool(entry.newValue)}`;
        }
        // Mismo diálogo de Historial de cambios que todas las pantallas (tabla del
        // sistema con su barra de iconos y los embudos de cada columna). Registro es el
        // nombre del nodo; Solicitó/Autorizó, quien hizo el cambio, igual que en los
        // historiales de los otros dos árboles.
        function openHistoryDialog(nodeKey, label) {
            return Dashboard.openChangeHistoryWithRows(`${t('main.changeHistory')} — ${label}`, async () => {
                const params = new URLSearchParams({ ...historyParams, nodeKey });
                const res = await fetch(`${historyEndpoint}?${params}`, { credentials: 'include' });
                if (!res.ok) throw new Error('load failed');
                const data = await res.json();
                return (data.entries || []).map((entry) => [
                    entry.changedAt || '', entry.changedBy || '', label, formatGrantChange(entry),
                    entry.changedBy || '', entry.changedBy || '',
                ]);
            });
        }

        return {
            // clientGrants is only meaningful (and only fetched by callers)
            // in clientTricolor mode — ignored otherwise. sectorDefaultGrants
            // is the grantReadonlyCost analogue: a Plan's own Sector's raw
            // grants, ignored in every other mode.
            async init(initialGrants, initialCosts, clientGrants, sectorDefaultGrants, exclusions) {
                sectorDefaultSet = new Set((sectorDefaultGrants || []).map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
                const { sections: allSections, areaCategories, areaOverrides, areas, blankApartados } = await loadMenuData();
                const mainSection = allSections.find((s) => s.id === 'main');
                const generalItems = (mainSection?.items || []).filter((i) => ['home', 'panel', 'dashboard'].includes(i.id));
                const adminBusinessItem = mainSection?.items.find((i) => i.id === 'admin-business');
                const BUTTON_CONFIG_ITEM_IDS = ['btn-salir', 'btn-departamento', 'btn-area', 'btn-cc'];
                const buttonConfigItems = BUTTON_CONFIG_ITEM_IDS
                    .map((id) => mainSection?.items.find((i) => i.id === id))
                    .filter(Boolean)
                    .map((i) => ({ ...i, standalone: true }));

                const scopedSections = allowedSectionIds
                    ? allSections.filter((s) => s.id === 'main' || allowedSectionIds.includes(s.id))
                    : allSections;
                const ord = order || {};
                // General primero; los departamentos en el orden de este nivel (sin lista, el de menu.json).
                const orderedSections = [
                    ...scopedSections.filter((s) => s.id === 'main'),
                    ...applyOrder(scopedSections.filter((s) => s.id !== 'main'), ord.departmentOrder),
                ];
                sectionsData = orderedSections.map((s) => {
                    if (s.id !== 'main') {
                        const deptAreas = applyOrder((areas && areas[s.id]) || GENERIC_AREAS, ord.areaOrders && ord.areaOrders[s.id]);
                        const areaItems = deptAreas.map((area) => ({
                            id: area.id,
                            labelKey: area.labelKey,
                            labelParams: area.labelParams,
                            // Apartados, pantallas y columnas en su orden; cada uno se clona para no reordenar la plantilla compartida.
                            submenu: applyOrder(categoriesForArea(s.id, area.id, areaCategories || [], areaOverrides, blankApartados), ord.apartadoOrders && ord.apartadoOrders[`${s.id}::${area.id}`]).map((cat) => ({
                                ...cat,
                                submenu: cat.submenu
                                    ? [...applyOrder(cat.submenu, ord.pantallaOrders && ord.pantallaOrders[`${s.id}::${area.id}::${cat.id}`])].map((subSm) => {
                                        if (subSm.standalone || !subSm.submenu) return subSm;
                                        return {
                                            ...subSm,
                                            submenu: subSm.submenu.map((entry) => {
                                                if (!entry.isClassification || !entry.submenu) return entry;
                                                const colKey = `${s.id}::${area.id}::${cat.id}::${subSm.id}::${entry.id}`;
                                                return { ...entry, submenu: [...applyOrder(entry.submenu, ord.columnOrders && ord.columnOrders[colKey])] };
                                            }),
                                        };
                                    })
                                    : cat.submenu,
                            })),
                        }));
                        // clientTricolor mode deliberately drops generalItems
                        // (home/panel/dashboard) here, unlike costEdit/
                        // grantReadonlyCost — those two modes exist to feed a
                        // checkbox cascade that's self-consistent regardless
                        // of tree shape, but clientTricolor cross-checks its
                        // OWN leaf set against the server's
                        // buildPlanTreeSections() (db.js), which never
                        // includes generalItems under a non-main department.
                        // Keeping them here would make a fully-sold
                        // department register as "mixed" (missing 3 leaves
                        // the server never required) instead of green.
                        return { ...s, items: mode === 'clientTricolor' ? areaItems : [...generalItems, ...areaItems] };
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
                    // Los centros de costos se dan de alta por cliente (no están en menu.json): cada uno es una hoja con su texto «CÓDIGO - Nombre» (t() deja tal cual lo que no es una llave de idioma).
                    const costCentersItem = costCenters.length
                        ? { id: 'cc-list', labelKey: 'sidebar.costCenters', submenu: costCenters.map((cc) => ({ id: `cc-${cc.id}`, labelKey: `${cc.code} - ${cc.name}` })) }
                        : null;
                    return { ...s, items: costCentersItem ? [...items, costCentersItem] : items };
                });

                if (mode === 'clientTricolor' && visibleGrants) {
                    sectionsData = pruneToVisible(sectionsData, [...visibleGrants, ...(initialGrants || []), ...(clientGrants || [])]);
                }

                dataVersion += 1; // el árbol se arma de nuevo: lo guardado en los conjuntos calculados ya no vale
                pendingAdditions = new TrackedSet();
                pendingRemovals = new TrackedSet();
                if (mode === 'clientTricolor') {
                    grantSet = new TrackedSet();
                    planGrantSet = new PlanSet(buildExpandedSet(initialGrants));
                    planRawGrants = initialGrants || [];
                    mainLimited = mainIncluded && [...(initialGrants || []), ...(clientGrants || [])].some((g) => g.sectionId === 'main');
                    excludedKeys = new TrackedSet((allowRemove ? exclusions || [] : []).map((g) => keyOf(g.sectionId, g.itemId, g.submenuId)));
                    planGrantSet.excluded = excludedKeys;
                    clientGrantSet = buildExpandedSet(clientGrants);
                } else {
                    grantSet = new TrackedSet(buildExpandedSet(initialGrants));
                    planGrantSet = new PlanSet();
                    clientGrantSet = new Set();
                }
                dataVersion += 1;

                costMap = new Map((initialCosts || []).filter((c) => c.cost > 0).map((c) => [keyOf(c.sectionId, c.itemId, c.submenuId), c.cost]));

                // Read-only -- see classificationColor's own comment above.
                // Never in costEdit mode: that screen never shows a
                // classification group at all (see renderClassificationGroup's
                // own costEdit branch), so the round trip would be wasted.
                // The business-safe endpoint (not /api/admin/...) works from
                // every one of this file's callers regardless of role.
                classificationColors = new Map();
                classificationTextColors = new Map();
                if (mode !== 'costEdit') {
                    try {
                        const colorsRes = await fetch('/api/business/master-permission-classification-colors', { credentials: 'include' });
                        if (colorsRes.ok) {
                            const colorsData = await colorsRes.json();
                            (colorsData.colors || []).forEach((c) => {
                                if (c && c.classificationId && c.color) classificationColors.set(c.classificationId, c.color);
                                if (c && c.classificationId && c.textColor) classificationTextColors.set(c.classificationId, c.textColor);
                            });
                        }
                    } catch {
                        // offline/transient -- every classification badge
                        // just falls back to its own hashed default color.
                    }
                }

                expandedSections = new Set();
                expandedItems = new Set();
                accessReady = false;
                render();
                accessReady = true; // desde aquí, lo que entra solo se avisa
            },
            // Modal-wide "Igualar Visión APP con Web" button (grantReadonlyCost
            // only) -- a no-op call in any other mode.
            equalizeAllAppToWeb,
            // Modal-wide "Agregar Visión APP faltante" button -- same
            // grantReadonlyCost-only guard, additive-only.
            fillAllMissingAppToWeb,
            getGrants() {
                return Array.from(grantSet).map((k) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null };
                });
            },
            getCosts() {
                return Array.from(costMap.entries()).map(([k, cost]) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null, cost };
                });
            },
            // clientTricolor only — clientGrantSet plus any pending (unsaved)
            // red-checkbox additions, as the same {sectionId,itemId,
            // submenuId} tuple array the permission-grants PUT route expects.
            // allowRemove: lo que el puesto da y se le quitó a esta persona, y — cuando el puesto lo da con un permiso de contenedor (un departamento o un área completa, que no se puede quitar a medias) — lo que SÍ se conserva de ese
            // contenedor (lo que cubría menos lo quitado). El servidor resta lo primero y reemplaza esos contenedores por lo segundo (ver applyUserExclusions en db.js).
            getExclusions() {
                return Array.from(excludedKeys).map((k) => { const [sectionId, itemId, submenuId] = k.split('::'); return { sectionId, itemId: itemId || null, submenuId: submenuId || null }; });
            },
            getKeepGrants() {
                if (!excludedKeys.size) return [];
                const tuple = (k) => { const [sectionId, itemId, submenuId] = k.split('::'); return { sectionId, itemId: itemId || '', submenuId: submenuId || '' }; };
                const covers = (p, k) => {
                    if (p.sectionId === k.sectionId && p.itemId === k.itemId && p.submenuId === k.submenuId) return false;
                    if (p.sectionId !== k.sectionId) return false;
                    if (p.itemId && p.itemId !== k.itemId) return false;
                    if (!p.itemId || !p.submenuId) return true;
                    return !!k.submenuId && k.submenuId.startsWith(`${p.submenuId}/`);
                };
                const ex = Array.from(excludedKeys).map(tuple);
                const containers = (planRawGrants || []).map((g) => ({ sectionId: g.sectionId, itemId: g.itemId || '', submenuId: g.submenuId || '' })).filter((p) => ex.some((e) => covers(p, e)));
                if (!containers.length) return [];
                const keep = [];
                Set.prototype.forEach.call(planGrantSet, (k) => {
                    if (excludedKeys.has(k)) return;
                    const tk = tuple(k);
                    if (ex.some((e) => covers(tk, e))) return; // un contenedor que cubre lo quitado no se conserva (se reemplaza)
                    if (containers.some((p) => covers(p, tk))) keep.push({ sectionId: tk.sectionId, itemId: tk.itemId || null, submenuId: tk.submenuId || null });
                });
                return keep;
            },
            // ---- Replicar los accesos de otra persona (solo «Otorgar Accesos»; Daniel, 2026-11-30) ----
            // source = lo que devuelve GET /api/business/users/:id/grants de la OTRA persona. opts.what: 'all' (lo que ella tiene hoy: su puesto menos lo que se le quitó, más sus adicionales) o 'extras' (solo sus adicionales);
            // opts.how: 'add' (sumar a lo que esta persona ya tiene) o 'replace' (sus adicionales pasan a ser los de ella). Lo que esta persona no puede recibir (fuera de lo contratado, de su asignación, de su Estatus) no entra y se informa.
            // Nada se guarda: solo se marcan los cambios en el árbol, que se guardan con Guardar. previewReplicate no cambia nada; replicateFrom los aplica y getState/setState sirven para deshacerlos.
            // Expandir todo / Contraer todo (Otorgar Accesos) y el contador «N del puesto · M adicionales» (cuenta accesos, no niveles ni versiones de App)
            expandAll() {
                expandAllPass = true;
                try { render(); } finally { expandAllPass = false; }
            },
            collapseAll() { expandedSections = new Set(); expandedItems = new Set(); render(); },
            getCounts() {
                const planUnits = new Set();
                Set.prototype.forEach.call(planGrantSet, (k) => { if (!excludedKeys.has(k)) planUnits.add(unitOfKey(k)); });
                const extraUnits = new Set();
                effectiveClientSet().forEach((k) => { if (!planGrantSet.has(k)) extraUnits.add(unitOfKey(k)); });
                return { plan: planUnits.size, extra: extraUnits.size };
            },
            previewReplicate(source, opts) { return planReplicate(source, opts || {}, false); },
            replicateFrom(source, opts) { return planReplicate(source, opts || {}, true); },
            getState() {
                return { add: Array.from(pendingAdditions), rem: Array.from(pendingRemovals), exc: Array.from(excludedKeys) };
            },
            setState(state) {
                if (!state) return;
                pendingAdditions = new TrackedSet(state.add || []);
                pendingRemovals = new TrackedSet(state.rem || []);
                excludedKeys = new TrackedSet(state.exc || []);
                planGrantSet.excluded = excludedKeys;
                dataVersion += 1;
                render();
                container.dispatchEvent(new CustomEvent('perm-tree:changed', { bubbles: true }));
            },
            getClientGrants() {
                return Array.from(effectiveClientSet()).map((k) => {
                    const [sectionId, itemId, submenuId] = k.split('::');
                    return { sectionId, itemId: itemId || null, submenuId: submenuId || null };
                });
            },
            // clientTricolor + interactive only — live PAGO POR ADICIONALES
            // preview (permissions half only) before Guardar.
            getAdditionalCostTotal() {
                return computeAdditionalCostTotal();
            },
        };
    }

    // Los límites de «no habilitado para servicio» con los Estatus del Árbol Maestro (GET /api/admin/master-permission-status -> statuses): { reason(sectionId, itemId, submenuId) -> null | 'service:<estatus>' }. Mismo recorrido
    // del Árbol Maestro (db.js resolveMasterNodeStatus): el más amplio que tenga un Estatus decide; el sufijo #app es del nivel App, no del nodo. Lo usan el árbol de Permisos Adicionales del cliente y el del plan.
    function serviceLimits(masterStatuses) {
        const overrides = new Map((masterStatuses || []).filter((r) => r.status !== 'habilitado').map((r) => [`${r.sectionId}::${r.itemId || ''}::${r.submenuId || ''}`, r.status]));
        return {
            reason(sectionId, itemId, submenuId) {
                if (!overrides.size) return null;
                const keyOf = (s, i, sm) => `${s}::${i || ''}::${sm || ''}`;
                let status = overrides.get(keyOf(sectionId, null, null)) || (itemId ? overrides.get(keyOf(sectionId, itemId, null)) : null);
                if (!status && submenuId) {
                    const parts = String(submenuId).replace(/#app$/, '').split('/');
                    for (let i = 1; i <= parts.length && !status; i += 1) status = overrides.get(keyOf(sectionId, itemId, parts.slice(0, i).join('/')));
                }
                return status ? `service:${status}` : null;
            },
        };
    }

    window.PermissionCostTree = { create, serviceLimits };
})();
