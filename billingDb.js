'use strict';
// ---------------------------------------------------------------------------
// COBRO, PIEZA 2 (Daniel, 2026-12-10/13): la LISTA DE PRECIOS por apartado y el ESTADO DE CUENTA mensual de cada negocio. db.js lo carga con UNA línea y exporta `billing`.
//
//   saas_price_list       un precio por apartado (llave de MODULE_CATALOG): lo que SGN cobra al mes por un apartado que NO viene en el nivel del cliente. 0 = «sin definir».
//   saas_price_settings   una sola fila: la moneda de la lista y la cuota fija por cliente final («Parte de SGN», decisión A). 0 = «sin definir». Pieza 3: también quién les cobra a los clientes finales
//                         (final_mode: 'sgn' «Cobra SGN» de fábrica | 'biz' «Cobra el negocio») y el porcentaje de SGN (sgn_percent, 0 = «sin definir», decisión D; la cifra es de Daniel).
//   billing_usage_peaks   el MÁXIMO de usuarios activos y de centros de costo que un negocio llegó a tener en cada mes (regla E: «lo de más = el máximo del mes»).
//
// REGLAS (decisiones A y E aprobadas por Daniel; C y D siguen sin dato):
//   · NINGUNA cifra viene sembrada: todo precio nace en 0 («sin definir») y SGN lo escribe a mano. Una línea con cantidad pero sin precio sale como «sin definir» y vale 0 (el total queda «incompleto»).
//   · SGN no guarda tarjetas ni mueve dinero: esto solo CALCULA lo que se le cobrará al negocio. No hay «pagar ahora» ni pasarela.
//   · SGN ve CUÁNTOS clientes finales tiene un negocio, nunca quiénes (decisión F): aquí solo se cuenta.
//   · El estado de cuenta se calcula con lo vigente (plan, apartados y precios de hoy) y el uso del mes: no hay prorrateo por cambios a mitad de mes (eso es de la pieza de «Cobros»).
//   · Mes calendario en la zona horaria de SGN. El mes en curso queda «abierto» (el máximo todavía puede subir); los anteriores, «cerrados».
// Las cantidades de dinero son números normales (como en Nuestros Planes) con 2 decimales como máximo.
// ---------------------------------------------------------------------------
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MAX_MONEY = 1000000000;
const CURRENCIES = ['MXN', 'USD'];
// COBRO, PIEZA 3 (Daniel, 2026-12-13): ¿quién les cobra a los clientes finales de un negocio? 'sgn' = «Cobra SGN» (una cuota fija por cliente final: la «Parte de SGN», decisión A; es el modo de la pieza 2 y por eso es el de
// fábrica) y 'biz' = «Cobra el negocio» (el negocio vende su membresía y SGN se queda un PORCENTAJE de lo que el negocio registró como cobrado; decisión D). El porcentaje es de Daniel: nace en 0 = «sin definir».
const FINAL_MODES = ['sgn', 'biz'];
const MAX_PERCENT = 100;
// «Tecnología de la información» se abre en todo contrato (ver applyEffectiveEntitlements): nunca se cobra como apartado suelto.
const ALWAYS_INCLUDED_MODULES = ['information-technology'];
const MAX_MONTHS_LISTED = 24;

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
// Dinero válido: número finito, de 0 a MAX_MONEY, con centavos como máximo. null si no lo es.
function cleanMoney(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_MONEY) return null;
    if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return null;
    return round2(value);
}
// Porcentaje válido: número finito de 0 a 100 con 2 decimales como máximo. null si no lo es.
function cleanPercent(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_PERCENT) return null;
    if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return null;
    return round2(value);
}

module.exports = function createBillingDb(db, deps) {
    const { getClientById, getPlanByName, getClientAddenda, countClientActiveUsers, countCostCenters, getModuleCatalog, timeZone } = deps;
    // Lo que el negocio registró como cobrado a sus clientes finales en un mes (membresías pagadas a mano): lo da endMembershipDb.js. Sin él (pruebas sueltas) no hay pagos.
    const paymentsOfMonth = (clientId, month) => (deps.membership && deps.membership.paymentsOfMonth ? deps.membership.paymentsOfMonth(clientId, month) : []);

    db.exec(`
        CREATE TABLE IF NOT EXISTS saas_price_list (
            module_key TEXT PRIMARY KEY,
            price      REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS saas_price_settings (
            id                 INTEGER PRIMARY KEY CHECK (id = 1),
            currency           TEXT NOT NULL DEFAULT 'MXN',
            final_customer_fee REAL NOT NULL DEFAULT 0 CHECK (final_customer_fee >= 0),
            updated_at         TEXT NOT NULL DEFAULT (datetime('now')),
            updated_by         TEXT NOT NULL DEFAULT ''
        );
        INSERT OR IGNORE INTO saas_price_settings (id) VALUES (1);
        CREATE TABLE IF NOT EXISTS billing_usage_peaks (
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            month        TEXT NOT NULL,
            users_peak   INTEGER NOT NULL DEFAULT 0,
            centers_peak INTEGER NOT NULL DEFAULT 0,
            updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (client_id, month)
        );
    `);
    // Pieza 3: el modo («Cobra SGN» de fábrica) y el porcentaje de SGN (0 = sin definir). Una base de la pieza 2 recibe las columnas aquí.
    const settingsColumns = db.prepare('PRAGMA table_info(saas_price_settings)').all().map((c) => c.name);
    if (!settingsColumns.includes('final_mode')) db.exec("ALTER TABLE saas_price_settings ADD COLUMN final_mode TEXT NOT NULL DEFAULT 'sgn'");
    if (!settingsColumns.includes('sgn_percent')) db.exec('ALTER TABLE saas_price_settings ADD COLUMN sgn_percent REAL NOT NULL DEFAULT 0 CHECK (sgn_percent >= 0 AND sgn_percent <= 100)');

    // ---- meses (calendario en la zona horaria de SGN) ----------------------------------------------------------------------------------------------
    const monthFormatter = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' });
    function monthOf(date) {
        const parts = monthFormatter.formatToParts(date instanceof Date ? date : new Date(date));
        const year = parts.find((p) => p.type === 'year').value;
        const month = parts.find((p) => p.type === 'month').value;
        return `${year}-${month}`;
    }
    const currentMonth = () => monthOf(new Date());
    const isValidMonth = (value) => typeof value === 'string' && MONTH_RE.test(value);
    function nextMonth(month) {
        const [y, m] = month.split('-').map(Number);
        return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    }
    function prevMonth(month) {
        const [y, m] = month.split('-').map(Number);
        return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    }
    // Los meses de un negocio, del más reciente al más viejo: desde el mes en que se dio de alta hasta el actual (tope de 24).
    // El primer mes con estado de cuenta: el mes en que se dio de alta la compañía (nunca después del mes actual).
    function firstMonthOf(client) {
        const now = currentMonth();
        const created = client.created_at ? monthOf(new Date(`${String(client.created_at).replace(' ', 'T')}Z`)) : now;
        return created > now ? now : created;
    }
    function listMonths(clientId) {
        const client = getClientById(clientId);
        if (!client) return [];
        const now = currentMonth();
        const first = firstMonthOf(client);
        const months = [];
        for (let m = now; m >= first && months.length < MAX_MONTHS_LISTED; m = prevMonth(m)) months.push(m);
        return months;
    }

    // ---- la lista de precios ------------------------------------------------------------------------------------------------------------------------
    function getSettings() {
        const row = db.prepare('SELECT * FROM saas_price_settings WHERE id = 1').get();
        return {
            currency: row.currency, finalCustomerFee: row.final_customer_fee || 0, finalMode: FINAL_MODES.includes(row.final_mode) ? row.final_mode : 'sgn', sgnPercent: row.sgn_percent || 0,
            updatedAt: row.updated_at, updatedBy: row.updated_by,
        };
    }
    // Pieza 3: quién les cobra a los clientes finales ('sgn' | 'biz') y el porcentaje de SGN (0 = sin definir). Devuelven { before, after } o null si el valor no es válido.
    function setFinalMode(mode, by) {
        if (!FINAL_MODES.includes(mode)) return null;
        const before = getSettings();
        db.prepare("UPDATE saas_price_settings SET final_mode = ?, updated_at = datetime('now'), updated_by = ? WHERE id = 1").run(mode, by || '');
        return { before: before.finalMode, after: getSettings().finalMode };
    }
    function setSgnPercent(percent, by) {
        const clean = cleanPercent(percent);
        if (clean === null) return null;
        const before = getSettings();
        db.prepare("UPDATE saas_price_settings SET sgn_percent = ?, updated_at = datetime('now'), updated_by = ? WHERE id = 1").run(clean, by || '');
        return { before: before.sgnPercent, after: getSettings().sgnPercent };
    }
    function setCurrency(currency, by) {
        if (!CURRENCIES.includes(currency)) return null;
        const before = getSettings();
        db.prepare("UPDATE saas_price_settings SET currency = ?, updated_at = datetime('now'), updated_by = ? WHERE id = 1").run(currency, by || '');
        return { before: before.currency, after: getSettings().currency };
    }
    function setFinalCustomerFee(fee, by) {
        const clean = cleanMoney(fee);
        if (clean === null) return null;
        const before = getSettings();
        db.prepare("UPDATE saas_price_settings SET final_customer_fee = ?, updated_at = datetime('now'), updated_by = ? WHERE id = 1").run(clean, by || '');
        return { before: before.finalCustomerFee, after: getSettings().finalCustomerFee };
    }
    function priceMap() {
        return new Map(db.prepare('SELECT module_key, price, updated_at, updated_by FROM saas_price_list').all().map((r) => [r.module_key, r]));
    }
    // Una fila por apartado del catálogo, en el orden del catálogo, con su precio (0 = sin definir).
    function listPrices() {
        const prices = priceMap();
        return getModuleCatalog().map((m) => {
            const row = prices.get(m.key);
            return { key: m.key, labelKey: m.labelKey, group: String(m.labelKey).startsWith('menu.') ? 'department' : 'button', price: row ? row.price : 0, updatedAt: row ? row.updated_at : '', updatedBy: row ? row.updated_by : '' };
        });
    }
    const isModuleKey = (key) => typeof key === 'string' && getModuleCatalog().some((m) => m.key === key);
    function setPrice(key, price, by) {
        const clean = cleanMoney(price);
        if (clean === null || !isModuleKey(key)) return null;
        const prices = priceMap();
        const before = prices.has(key) ? prices.get(key).price : 0;
        db.prepare(`INSERT INTO saas_price_list (module_key, price, updated_at, updated_by) VALUES (?, ?, datetime('now'), ?)
            ON CONFLICT(module_key) DO UPDATE SET price = excluded.price, updated_at = datetime('now'), updated_by = excluded.updated_by`).run(key, clean, by || '');
        return { before, after: clean };
    }

    // ---- el uso máximo del mes (regla E) -----------------------------------------------------------------------------------------------------------
    // Se anota cada vez que sube el uso (alta de usuario o de centro de costo, reactivaciones) y cada vez que se pide un estado de cuenta del mes en curso: así «el máximo del mes» no se pierde aunque después se dé de baja a alguien.
    function recordUsagePeak(clientId, month) {
        if (!clientId || !getClientById(clientId)) return;
        db.prepare(`INSERT INTO billing_usage_peaks (client_id, month, users_peak, centers_peak, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
            ON CONFLICT(client_id, month) DO UPDATE SET users_peak = MAX(users_peak, excluded.users_peak), centers_peak = MAX(centers_peak, excluded.centers_peak), updated_at = datetime('now')`)
            .run(clientId, month || currentMonth(), countClientActiveUsers(clientId), countCostCenters(clientId));
    }
    function usageOf(clientId, month) {
        const stored = db.prepare('SELECT users_peak, centers_peak FROM billing_usage_peaks WHERE client_id = ? AND month = ?').get(clientId, month);
        const live = { users: countClientActiveUsers(clientId), centers: countCostCenters(clientId) };
        if (month === currentMonth()) {
            return { users: Math.max(live.users, stored ? stored.users_peak : 0), centers: Math.max(live.centers, stored ? stored.centers_peak : 0), estimated: false };
        }
        // un mes cerrado sin máximo guardado (anterior a esta función): se usa lo de hoy y se avisa que es aproximado
        return stored ? { users: stored.users_peak, centers: stored.centers_peak, estimated: false } : { ...live, estimated: true };
    }
    // Clientes finales de un negocio dados de alta hasta el fin del mes: SOLO el conteo (SGN no ve quiénes son).
    function countFinalCustomers(clientId, month) {
        const upto = `${nextMonth(month)}-01`;
        return db.prepare('SELECT COUNT(*) AS n FROM ec_customers WHERE client_id = ? AND created_at < ?').get(clientId, upto).n;
    }

    // ---- el estado de cuenta ------------------------------------------------------------------------------------------------------------------------
    // Devuelve datos, no texto: la pantalla pone las palabras en el idioma de la persona. Cada línea: kind (plan | module | users | centers | finals), cantidad, precio unitario, importe, moneda y
    // estado ('priced' = trae precio; 'undefined' = hay cantidad pero SGN todavía no puso el precio, vale 0).
    function statement(clientId, month) {
        const client = getClientById(clientId);
        if (!client || !isValidMonth(month) || month > currentMonth() || month < firstMonthOf(client)) return null;
        const open = month === currentMonth();
        if (open) recordUsagePeak(clientId, month);
        const plan = client.plan ? getPlanByName(client.plan) : null;
        const settings = getSettings();
        const prices = priceMap();
        const lines = [];
        const line = (kind, extra) => {
            const unit = round2(extra.unit);
            const amount = round2(extra.qty * unit);
            lines.push({ kind, key: extra.key || '', labelKey: extra.labelKey || '', qty: extra.qty, unit, amount, currency: extra.currency, state: unit > 0 ? 'priced' : 'undefined' });
        };
        const planCurrency = plan ? (plan.currency || 'MXN') : settings.currency;

        // 1) la cuota del nivel (el plan del cliente)
        if (plan) line('plan', { qty: 1, unit: plan.monthlyFee || 0, currency: planCurrency });

        // 2) los apartados que contrató ADEMÁS de lo que trae su nivel (anexos; TI viene en todo contrato)
        const addenda = getClientAddenda(clientId) || { extraModules: [] };
        const included = new Set([...(plan ? plan.modules : []), ...ALWAYS_INCLUDED_MODULES]);
        const extras = new Set(addenda.extraModules);
        getModuleCatalog().forEach((m) => {
            if (!extras.has(m.key) || included.has(m.key)) return;
            const row = prices.get(m.key);
            line('module', { key: m.key, labelKey: m.labelKey, qty: 1, unit: row ? row.price : 0, currency: settings.currency });
        });

        // 3) usuarios y centros de costo de más (máximo del mes). Sin nivel no hay tope ni precio de dónde sacarlos.
        const usage = usageOf(clientId, month);
        const usageOut = { users: { peak: usage.users, included: null, extra: 0 }, centers: { peak: usage.centers, included: null, extra: 0 }, estimated: usage.estimated };
        if (plan) {
            if ((plan.usersLimit || 0) > 0) {
                const extra = Math.max(0, usage.users - plan.usersLimit);
                usageOut.users = { peak: usage.users, included: plan.usersLimit, extra };
                if (extra > 0) line('users', { qty: extra, unit: plan.extraUserPrice || 0, currency: planCurrency });
            }
            const centersIncluded = plan.costCentersLimit || 0;
            const extraCenters = Math.max(0, usage.centers - centersIncluded);
            usageOut.centers = { peak: usage.centers, included: centersIncluded, extra: extraCenters };
            if (extraCenters > 0) line('centers', { qty: extraCenters, unit: plan.costPerCostCenter || 0, currency: planCurrency });
        }

        // 4) los clientes finales del negocio. «Cobra SGN» (de fábrica): la «Parte de SGN» por cada cliente final dado de alta (decisión A: el negocio cobra en mostrador y SGN le cobra esto en su estado de cuenta).
        // «Cobra el negocio» (pieza 3, decisión D): SGN se queda su PORCENTAJE de lo que el negocio REGISTRÓ como cobrado en el mes (una línea por moneda). Sin porcentaje definido, la línea sale «Sin definir» y vale 0.
        const finals = countFinalCustomers(clientId, month);
        if (settings.finalMode === 'biz') {
            paymentsOfMonth(clientId, month).forEach((p) => {
                const percent = settings.sgnPercent;
                lines.push({ kind: 'commission', key: '', labelKey: '', qty: p.count, base: round2(p.total), percent, unit: 0, amount: round2(p.total * percent / 100), currency: p.currency, state: percent > 0 ? 'priced' : 'undefined' });
            });
        } else if (finals > 0) line('finals', { qty: finals, unit: settings.finalCustomerFee, currency: settings.currency });

        const totalsByCurrency = new Map();
        lines.forEach((l) => totalsByCurrency.set(l.currency, round2((totalsByCurrency.get(l.currency) || 0) + l.amount)));
        if (!totalsByCurrency.size) totalsByCurrency.set(planCurrency, 0);
        return {
            clientId: client.id, clientName: client.company_name, month, status: open ? 'open' : 'closed',
            plan: plan ? { name: plan.name, currency: planCurrency } : null,
            usage: usageOut, finalCustomers: finals, finalMode: settings.finalMode,
            lines,
            totals: [...totalsByCurrency.entries()].map(([currency, amount]) => ({ currency, amount })),
            incomplete: lines.some((l) => l.state === 'undefined'),
        };
    }

    return {
        CURRENCIES, MAX_MONEY, FINAL_MODES, MAX_PERCENT, cleanMoney, cleanPercent, currentMonth, isValidMonth, listMonths,
        getSettings, setCurrency, setFinalCustomerFee, setFinalMode, setSgnPercent, listPrices, isModuleKey, setPrice,
        recordUsagePeak, statement,
    };
};
