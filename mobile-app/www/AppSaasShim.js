// Archivo PROPIO de la App móvil (no está en la lista de sync-web-assets.js: el APK no lo pisa).
//
// Las pantallas de SGN (SaaS) de la App usan la MISMA versión de los archivos de la Web (Admin-ArbolMaestroSaaS.js, PermissionCostTree.js, SaasAdminCatalog.js,
// BusinessSectorIcons.js); esos archivos le piden unas pocas cosas a Dashboard.js, que la App no carga (es el marco de la Web). Aquí se les da esa parte, y solo esa:
//   - hasSaasScreenGrant: qué accesos tiene la cuenta (GET /api/me/saas-grants; la cuenta «admin_saas» puede todo). Es solo para mostrar o apagar controles; quien manda es el servidor.
//   - saasSidebarSubgroups / orderSaasSubgroupDefs: el reparto en subgrupos del menú de SaaS (copia de Dashboard.js; as-api.js comprueba que sigan iguales).
//   - openChangeHistoryWithRows: el diálogo de «Historial de cambios» de los árboles.
//   - showToast: el aviso emergente de la App.
(function () {
    // --- COPIA de SAAS_SIDEBAR_SUBGROUPS de public/Dashboard.js (si allá cambia, as-api.js avisa) ----------------------------------------------
    const SAAS_SIDEBAR_SUBGROUPS = {
        // Servicio a Cliente (Daniel, 2026-12-07): tres ETAPAS en el orden en que se trabaja a un cliente: preparar lo que se necesita antes de crearlo, configurarlo y darle seguimiento. Reemplazan a los tres subgrupos
        // de ejemplo (sg-classification / sg-config / sg-implementation): sus ids ya no existen, así que un orden de subgrupos o un «abierto» guardado con ellos se ignora y la barra arranca en este orden de fábrica.
        customerService: [
            {
                id: 'sg-preparation', labelKey: 'menu.saasSgPreparation',
                abbrKeys: ['menu.saasSgPreparationAbbr1'],
                screens: ['saas-plans', 'saas-apps', 'saas-business-sectors', 'saas-master-permissions-tree'],
            },
            {
                id: 'sg-client-config', labelKey: 'menu.saasSgClientConfig',
                abbrKeys: ['menu.saasSgClientConfigAbbr1', 'menu.saasSgClientConfigAbbr2'],
                screens: ['saas-clients', 'saas-client-logins', 'saas-implementations', 'saas-change-rules', 'saas-advance', 'saas-training'],
            },
            {
                id: 'sg-followup', labelKey: 'menu.saasSgFollowup',
                abbrKeys: ['menu.saasSgFollowupAbbr1', 'menu.saasSgFollowupAbbr2'],
                screens: ['saas-support', 'saas-expansions'],
            },
        ],
        // UMBRAL (Daniel, 2026-12-15, Detalle 6): el grupo de lo que SGN ofrece a las personas, una sección por servicio con sus cuatro apartados (en la App 1 las pantallas siguen saliendo como baldosas planas; esto solo lo usa el Árbol Maestro SaaS).
        umbral: [
            {
                id: 'um-support', labelKey: 'menu.umbSvcSupport',
                abbrKeys: [],
                apartados: { operations: ['saas-wallet-support'], admin: ['saas-db-support'] },
                screens: ['saas-wallet-support', 'saas-db-support'],
            },
            {
                id: 'um-finance', labelKey: 'menu.umbSvcFinance',
                abbrKeys: ['menu.umbSvcFinanceAbbr1', 'menu.umbSvcFinanceAbbr2'],
                apartados: { admin: ['saas-finance', 'saas-db-finance', 'saas-charge-finance'] },
                screens: ['saas-finance', 'saas-db-finance', 'saas-charge-finance'],
            },
            {
                id: 'um-invoices', labelKey: 'menu.umbSvcInvoices',
                abbrKeys: [],
                apartados: { admin: ['saas-invoices', 'saas-db-invoices', 'saas-charge-invoices'] },
                screens: ['saas-invoices', 'saas-db-invoices', 'saas-charge-invoices'],
            },
            {
                id: 'um-connect', labelKey: 'menu.umbSvcConnect',
                abbrKeys: [],
                apartados: { admin: ['saas-connect', 'saas-db-connect', 'saas-charge-connect'] },
                screens: ['saas-connect', 'saas-db-connect', 'saas-charge-connect'],
            },
            {
                id: 'um-gps', labelKey: 'menu.umbSvcGps',
                abbrKeys: [],
                apartados: { admin: ['saas-db-gps', 'saas-charge-gps'] },
                screens: ['saas-db-gps', 'saas-charge-gps'],
            },
            {
                id: 'um-invest', labelKey: 'menu.umbSvcInvest',
                abbrKeys: ['menu.umbSvcInvestAbbr1'],
                apartados: { catalogs: ['saas-invest-offers'], admin: ['saas-db-invest', 'saas-charge-invest'] },
                screens: ['saas-invest-offers', 'saas-db-invest', 'saas-charge-invest'],
            },
            {
                id: 'um-loans', labelKey: 'menu.umbSvcLoans',
                abbrKeys: ['menu.umbSvcLoansAbbr1'],
                apartados: { catalogs: ['saas-loans'], admin: ['saas-db-loans', 'saas-charge-loans'] },
                screens: ['saas-loans', 'saas-db-loans', 'saas-charge-loans'],
            },
            {
                id: 'um-spaces', labelKey: 'menu.umbSvcSpaces',
                abbrKeys: ['menu.umbSvcSpacesAbbr1', 'menu.umbSvcSpacesAbbr2'],
                apartados: { admin: ['saas-spaces', 'saas-db-spaces', 'saas-charge-spaces'] },
                screens: ['saas-spaces', 'saas-db-spaces', 'saas-charge-spaces'],
            },
            {
                id: 'um-notes', labelKey: 'menu.umbSvcNotes',
                abbrKeys: ['menu.umbSvcNotesAbbr1'],
                apartados: { admin: ['saas-notes', 'saas-db-notes', 'saas-charge-notes'] },
                screens: ['saas-notes', 'saas-db-notes', 'saas-charge-notes'],
            },
            {
                id: 'um-calendar', labelKey: 'menu.umbSvcCalendar',
                abbrKeys: ['menu.umbSvcCalendarAbbr1'],
                apartados: { admin: ['saas-db-calendar', 'saas-charge-calendar'] },
                screens: ['saas-db-calendar', 'saas-charge-calendar'],
            },
            {
                id: 'um-mercadito', labelKey: 'menu.umbSvcMercadito', // Mercadito (2026-12-22, pieza 1)
                abbrKeys: ['menu.umbSvcMercaditoAbbr1'],
                apartados: { admin: ['saas-mercadito', 'saas-db-mercadito', 'saas-charge-mercadito'] },
                screens: ['saas-mercadito', 'saas-db-mercadito', 'saas-charge-mercadito'],
            },
            {
                id: 'um-library', labelKey: 'menu.umbSvcLibrary', // «Mi biblioteca y Análisis» (2026-12-24)
                abbrKeys: ['menu.umbSvcLibraryAbbr1'],
                apartados: { admin: ['saas-biblioteca', 'saas-db-library', 'saas-charge-library', 'saas-charge-storage', 'saas-charge-analysis'] },
                screens: ['saas-biblioteca', 'saas-db-library', 'saas-charge-library', 'saas-charge-storage', 'saas-charge-analysis'],
            },
            {
                id: 'um-all', labelKey: 'menu.umbSvcAll',
                abbrKeys: ['menu.umbSvcAllAbbr1'],
                apartados: { operations: ['saas-prospects'], admin: ['saas-legal-texts', 'saas-prices', 'saas-dates', 'saas-soon', 'saas-news', 'saas-phrases', 'saas-tips'], support: ['saas-learn'] },
                screens: ['saas-prospects', 'saas-legal-texts', 'saas-prices', 'saas-dates', 'saas-soon', 'saas-news', 'saas-phrases', 'saas-tips', 'saas-learn'],
            },
        ],
        // Configuración SaaS (Daniel, 2026-12-07): dos subgrupos. Árbol Maestro SaaS va primero en «Accesos y equipo» mientras no haya un orden guardado (con uno guardado manda el orden del Árbol Maestro SaaS, como siempre).
        saasConfig: [
            {
                id: 'sg-access', labelKey: 'menu.saasSgAccess',
                abbrKeys: ['menu.saasSgAccessAbbr1', 'menu.saasSgAccessAbbr2'],
                screens: ['saas-master-tree', 'saas-team', 'saas-limits-audit', 'saas-access-relations'],
            },
            {
                id: 'sg-platform', labelKey: 'menu.saasSgPlatform',
                abbrKeys: ['menu.saasSgPlatformAbbr1'],
                screens: ['saas-backups', 'saas-material-apoyo', 'saas-updates', 'saas-system-reset'],
            },
            // Desarrollo Web (2026-12-22): copia del subgrupo de Dashboard.js. Su pantalla todavía NO tiene tarjeta en la App SaaS (llega después), así que en la App no se ve.
            {
                id: 'sg-dev', labelKey: 'menu.saasSgDev',
                abbrKeys: ['menu.saasSgDevAbbr1', 'menu.saasSgDevAbbr2'],
                screens: ['saas-dev-registry', 'saas-dev-tree', 'saas-dev-map', 'saas-dev-loose'],
            },
        ],
    };

    // COPIA de UMBRAL_APARTADOS de public/Dashboard.js: los cuatro apartados de cada servicio de UMBRAL, en orden (los usa el Árbol Maestro SaaS).
    const UMBRAL_APARTADOS = [
        { key: 'catalogs', labelKey: 'menu.umbApCatalogs', abbrKeys: ['menu.umbApCatalogsAbbr1'] },
        { key: 'operations', labelKey: 'menu.umbApOperations', abbrKeys: ['menu.umbApOperationsAbbr1', 'menu.umbApOperationsAbbr2'] },
        { key: 'admin', labelKey: 'menu.umbApAdmin', abbrKeys: ['menu.umbApAdminAbbr1', 'menu.umbApAdminAbbr2'] },
        { key: 'support', labelKey: 'menu.umbApSupport', abbrKeys: ['menu.umbApSupportAbbr1', 'menu.umbApSupportAbbr2'] },
    ];

    function orderSaasSubgroupDefs(groupId, savedIds) {
        const defs = SAAS_SIDEBAR_SUBGROUPS[groupId] || [];
        const byId = new Map(defs.map((def) => [def.id, def]));
        const ordered = [];
        (Array.isArray(savedIds) ? savedIds : []).forEach((id) => {
            const def = byId.get(id);
            if (def && !ordered.includes(def)) ordered.push(def);
        });
        defs.forEach((def) => { if (!ordered.includes(def)) ordered.push(def); });
        return ordered;
    }

    // --- Accesos de SaaS de la cuenta (mismo criterio que hasSaasScreenGrant de Dashboard.js) ---------------------------------------------------
    let grants = null;           // null = aún no se leyeron
    let visibleStatuses = ['habilitado'];
    let statusOverrides = [];
    let isSuper = false;

    function resolveSaasNodeStatus(itemId) {
        if (!statusOverrides.length) return 'habilitado';
        const parts = String(itemId).split('::');
        for (let i = 1; i <= parts.length; i += 1) {
            const prefix = parts.slice(0, i).join('::');
            const hit = statusOverrides.find((r) => r.itemId === prefix);
            if (hit) return hit.status;
        }
        return 'habilitado';
    }
    // `apiUrl` viene de AppConfig.js (la dirección del servidor en el APK). Si falla la lectura, la cuenta queda SIN accesos (solo se apagan controles; el servidor sigue mandando).
    async function loadGrants(user) {
        isSuper = !!(user && user.isSaasSuperAdmin);
        try {
            const res = await fetch(window.apiUrl ? window.apiUrl('/api/me/saas-grants') : '/api/me/saas-grants', { credentials: 'include' });
            if (!res.ok) { grants = []; return; }
            const data = await res.json();
            grants = data.grants || [];
            visibleStatuses = data.visibleStatuses || ['habilitado'];
            statusOverrides = data.saasStatusOverrides || [];
        } catch {
            grants = [];
        }
    }
    function hasSaasScreenGrant(itemId, subItemId = null) {
        if (isSuper) return true;
        const fullKey = subItemId ? `${itemId}::${subItemId}` : itemId;
        if (!visibleStatuses.includes(resolveSaasNodeStatus(fullKey))) return false;
        return (grants || []).some((g) => g.itemId === itemId && (subItemId ? g.subItemId === subItemId : true));
    }

    // --- Historial de cambios de los árboles (mismo contenido que el diálogo de la Web: fecha, usuario, registro, cambio, solicitó, autorizó) -------
    let historyDialogEl = null;
    function ensureHistoryDialog(t) {
        if (historyDialogEl) return historyDialogEl;
        historyDialogEl = document.createElement('div');
        historyDialogEl.className = 'modal-overlay';
        historyDialogEl.hidden = true;
        historyDialogEl.innerHTML = `
            <div class="modal-panel" style="max-width: 40rem;" role="dialog" aria-modal="true" aria-labelledby="app-tree-history-title">
                <h3 id="app-tree-history-title" data-role="title"></h3>
                <div class="admin-table-wrap">
                    <table class="admin-table">
                        <thead><tr>
                            <th>${t('main.changeHistoryDate')}</th>
                            <th>${t('main.changeHistoryUser')}</th>
                            <th>${t('main.changeHistoryRecord')}</th>
                            <th>${t('main.changeHistoryChange')}</th>
                            <th>${t('main.changeHistoryRequestedBy')}</th>
                            <th>${t('main.changeHistoryAuthorizedBy')}</th>
                        </tr></thead>
                        <tbody data-role="list"></tbody>
                    </table>
                </div>
                <div class="admin-form-actions" style="margin-top: 1.25rem;">
                    <button type="button" class="btn btn-secondary" data-role="close">${t('admin.cancel')}</button>
                </div>
            </div>
        `;
        document.body.appendChild(historyDialogEl);
        const close = () => { historyDialogEl.hidden = true; };
        historyDialogEl.querySelector('[data-role="close"]').addEventListener('click', close);
        historyDialogEl.addEventListener('click', (event) => { if (event.target === historyDialogEl) close(); });
        document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !historyDialogEl.hidden) close(); });
        return historyDialogEl;
    }
    async function openChangeHistoryWithRows(t, title, loadRows, { htmlColumns = [] } = {}) {
        const dialog = ensureHistoryDialog(t);
        dialog.querySelector('[data-role="title"]').textContent = title;
        const list = dialog.querySelector('[data-role="list"]');
        list.innerHTML = `<tr><td colspan="6">${t('admin.loading')}</td></tr>`;
        dialog.hidden = false;
        try {
            const rows = await loadRows();
            list.innerHTML = '';
            if (!rows.length) {
                list.innerHTML = `<tr><td colspan="6">${t('main.changeHistoryEmpty')}</td></tr>`;
                return;
            }
            rows.forEach((row) => {
                const cells = Array.isArray(row) ? row : row.cells;
                const tr = document.createElement('tr');
                cells.forEach((value, i) => {
                    const td = document.createElement('td');
                    if (htmlColumns.includes(i)) td.innerHTML = String(value ?? '');
                    else td.textContent = String(value ?? '');
                    tr.appendChild(td);
                });
                list.appendChild(tr);
            });
        } catch {
            list.innerHTML = `<tr><td colspan="6">${t('admin.loadError')}</td></tr>`;
        }
    }

    // --- Historial de las tablas de SaaS que guardan sus cambios en saas_table_changes (copia de saasTableChangesLoader/saasHistoryRow de Dashboard.js) -----------------
    const SAAS_HISTORY_COUNT_FIELDS = { 'admin.activeTree': 'main.historyCountTree', 'admin.accessPermissionsCost': 'main.historyCountCosts', 'admin.sectorCostAdjust': 'main.historyCountSectorCosts' };
    function saasHistoryRow(t, change) {
        let description;
        if (change.action === 'create') description = t('main.changeHistoryCreated');
        else if (change.action === 'delete') description = t('main.changeHistoryDeleted');
        else if (SAAS_HISTORY_COUNT_FIELDS[change.field_key]) description = t(SAAS_HISTORY_COUNT_FIELDS[change.field_key], { count: change.new_value });
        else if (!change.field_key) description = t('main.changeHistoryUpdated');
        else if (!change.old_value && !change.new_value) description = t(change.field_key);
        else description = `${t(change.field_key) || change.field_key}: "${change.old_value || '—'}" → "${change.new_value || '—'}"`;
        return [change.changed_at, change.changed_by || '—', change.record_label ?? '', description, '—', '—'];
    }
    function saasTableChangesLoader(t, tableKey, recordId) {
        return async () => {
            const query = recordId != null ? `?recordId=${encodeURIComponent(recordId)}` : '';
            const url = `/api/admin/saas-table-changes/${encodeURIComponent(tableKey)}${query}`;
            const res = await fetch(window.apiUrl ? window.apiUrl(url) : url, { credentials: 'include' });
            if (!res.ok) throw new Error('load failed');
            const { changes } = await res.json();
            return (changes || []).map((change) => saasHistoryRow(t, change));
        };
    }

    // `dashboard` es window.Dashboard de AppAdminInicio.js (que ya trae t, confirm y formatCurrency); ctx = { t, showToast }.
    function install(dashboard, ctx) {
        Object.assign(dashboard, {
            showToast: (message) => ctx.showToast(message),
            hasSaasScreenGrant,
            saasSidebarSubgroups: SAAS_SIDEBAR_SUBGROUPS,
            umbralApartados: UMBRAL_APARTADOS,
            orderSaasSubgroupDefs,
            saasTableChangesLoader: (tableKey, recordId) => saasTableChangesLoader(ctx.t, tableKey, recordId),
            openChangeHistoryWithRows: (title, loadRows, options) => openChangeHistoryWithRows(ctx.t, title, loadRows, options),
        });
    }

    window.AppSaasShim = { install, loadGrants, hasSaasScreenGrant, SAAS_SIDEBAR_SUBGROUPS };
})();
