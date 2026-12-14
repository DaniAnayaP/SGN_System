// ---------------------------------------------------------------------------
// "Mis Accesos y Permisos" (Servicio Contratado) — a self-service, read-only
// view of what the CURRENTLY LOGGED-IN business user can actually see today:
// grants from their own Puesto de Trabajo (green) + Permisos Adicionales
// (yellow) + neither (red/locked). Same PermissionCostTree "clientTricolor"
// tree Usuarios' own "Permisos Activados" modal already uses for looking up
// ANOTHER user (admin-only there) — this page is the same tree pointed at
// GET /api/business/me/grants instead, open to any authenticated user since
// it's their own data. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------

const container = document.getElementById('my-access-container');
const errorBanner = document.getElementById('my-access-error');

// Para el administrador, el subtítulo y la leyenda hablan del contrato (no de un perfil). Se cambia la clave de traducción, así el
// texto también sigue al cambiar de idioma.
const ADMIN_TEXT_KEYS = {
    'business.myAccessSubtitle': 'business.myAccessAdminSubtitle',
    'business.accesosLegendProfile': 'business.accesosLegendPlan',
    'business.accesosLegendExtra': 'business.accesosLegendAdditional',
    'business.accesosLegendNone': 'business.accesosLegendNotContracted',
};
function useAdminTexts() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
        const adminKey = ADMIN_TEXT_KEYS[el.dataset.i18n];
        if (!adminKey) return;
        el.dataset.i18n = adminKey;
        el.textContent = Dashboard.t(adminKey);
    });
}

// Cobro, Pieza 1: el nivel contratado, solo lectura y solo para la administración del cliente (el servidor también lo exige). Lo que no está definido se ve «—»;
// si no hay plan o falla la lectura, la tarjeta simplemente no sale (no estorba al árbol de abajo).
async function loadServiceLevel() {
    const card = document.getElementById('service-level-card');
    if (!card) return;
    const dash = '—';
    try {
        const res = await fetch('/api/business/me/service-level', { credentials: 'include' });
        if (!res.ok) { card.hidden = true; return; }
        const data = await res.json();
        const plan = data && data.plan ? data.plan : null;
        const used = Number(data && data.usersInUse);
        const included = plan ? Number(plan.usersLimit) : 0;
        const fee = plan ? Number(plan.monthlyFee) : 0;
        document.getElementById('service-level-name').textContent = plan && plan.name ? plan.name : dash;
        document.getElementById('service-level-fee').textContent = plan && fee > 0 ? Dashboard.formatCurrency(fee, plan.currency) : dash;
        document.getElementById('service-level-included').textContent = plan && included > 0 ? String(included) : dash;
        const usedEl = document.getElementById('service-level-used');
        usedEl.textContent = Number.isFinite(used) ? String(used) : dash;
        // Solo se marca (no se cobra ni se bloquea nada aquí) cuando ya hay más usuarios en uso que los incluidos.
        const over = plan && included > 0 && Number.isFinite(used) && used > included;
        usedEl.classList.toggle('service-level-over', !!over);
        usedEl.title = over ? Dashboard.t('business.serviceLevelOver') : '';
        card.hidden = false;
    } catch {
        card.hidden = true;
    }
}

// Cobro, Pieza 2: el estado de cuenta del mes (solo lectura y solo para la administración del cliente; el servidor también lo exige y siempre es el de SU compañía). Si no hay datos o falla la lectura, la tarjeta no sale.
let lastStatement = null;
async function loadStatement(month) {
    const card = document.getElementById('statement-card');
    if (!card) return;
    try {
        const res = await fetch(`/api/business/me/statement${month ? `?month=${encodeURIComponent(month)}` : ''}`, { credentials: 'include' });
        if (!res.ok) { card.hidden = true; return; }
        lastStatement = await res.json();
        window.BillingStatement.render(document.getElementById('statement-body'), lastStatement, { onMonth: loadStatement });
        card.hidden = false;
    } catch {
        card.hidden = true;
    }
}
document.addEventListener('dashboard:language-changed', () => {
    if (lastStatement) window.BillingStatement.render(document.getElementById('statement-body'), lastStatement, { onMonth: loadStatement });
});

async function loadMyAccess() {
    errorBanner.hidden = true;
    container.innerHTML = '';
    try {
        const res = await fetch('/api/business/me/grants', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        const order = await fetch('/api/business/permission-order', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classOverrides = await fetch('/api/business/permission-classifications', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.overrides) || null).catch(() => null);
        // El administrador del cliente ve todo su contrato (verde = en el plan, amarillo = adicional) y, bloqueado, lo que existe en su
        // giro y no contrató. Un usuario ve lo contratado por su empresa: lo de su perfil y sus extras normal, lo demás bloqueado.
        const isAdmin = !!data.isClientAdmin;
        if (isAdmin) { useAdminTexts(); loadServiceLevel(); loadStatement(''); }
        const tree = window.PermissionCostTree.create(container, {
            order, classOverrides, mode: 'clientTricolor', interactive: false,
            historyEndpoint: isAdmin ? '/api/business/me/contract-change-log' : '/api/business/me/grant-change-log',
            visibleGrants: isAdmin ? data.giroGrants : data.contractGrants,
            mainIncluded: isAdmin,
            // El diseño de tabla del «Otorgar Accesos» (Daniel, 2026-12-03): Acceso · En Web · En App · Quién lo da. El administrador ve su contrato (Plan / Adicional / No contratado); un usuario, de dónde le viene cada acceso (Puesto / Adicional).
            tableLayout: true, tableSource: isAdmin ? 'contract' : 'person',
        });
        await tree.init(data.jobPositionGrants || [], [], data.grants || []);
    } catch {
        errorBanner.textContent = Dashboard.t('admin.loadError');
        errorBanner.hidden = false;
    }
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'ab-my-access' });
        if (!role) return;
        await loadMyAccess();
    } catch (err) {
        console.error('Mis Accesos y Permisos failed to initialize:', err);
    }
})();
