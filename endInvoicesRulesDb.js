'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 2 (reglas, plazos y avisos dentro de la app; Daniel, 2026-12-12). Las tablas y el acceso a ellas; endInvoicesDb.js lo carga con UNA línea y junta lo que exporta.
//   ec_inv_rules    las reglas que eligen la razón social al capturar un gasto: «es viático», «pago con la tarjeta ••4242» (SOLO los últimos 4 dígitos y un apodo, jamás el número) o «es gasolina» → una razón social
//   ec_inv_windows  los plazos para pedir la factura: por comercio o por categoría, «solo en el mes», «N días» o «sin límite»
//   ec_inv_alerts   los avisos dentro de la app (por vencer, vence hoy, vencida, con problema, falta pedirla, posible duplicado); se recalculan al leer y «visto» se guarda por aviso
//   ec_inv_prefs    las preferencias de la persona: razón social predeterminada, avisos apagados y horas tranquilas
//   ec_inv_log      el historial de cambios de todo lo anterior (quién: la propia persona; sin importes ni RFC)
// Igual que en la pieza 1, los datos son de la PERSONA: toda lectura y escritura filtra por su id y ninguna ruta de un negocio, de administración o de SaaS las lee. Cálculo de fechas SIEMPRE aquí, en el servidor (zona horaria de la persona).
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');
const ec = require('./endCustomers');

const LOG_KEEP = 100;

module.exports = function createEndInvoicesRulesDb(db, { getEntity, getTz, getLimits, todayOf, nowIso, pid, seal, unseal, blind }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_rules (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('viatic', 'card', 'category')),
            card_last4 TEXT NOT NULL DEFAULT '',
            card_alias TEXT NOT NULL DEFAULT '',
            category   TEXT NOT NULL DEFAULT '',
            entity_id  INTEGER NOT NULL REFERENCES ec_inv_entities(id),
            enabled    INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT,
            UNIQUE (person_id, kind, card_last4, category)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_rules_person ON ec_inv_rules(person_id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_rules_entity ON ec_inv_rules(entity_id);
        CREATE TABLE IF NOT EXISTS ec_inv_windows (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            scope        TEXT NOT NULL CHECK (scope IN ('merchant', 'category')),
            merchant_key TEXT NOT NULL DEFAULT '',
            merchant     TEXT NOT NULL DEFAULT '',
            category     TEXT NOT NULL DEFAULT '',
            mode         TEXT NOT NULL CHECK (mode IN ('month', 'days', 'none')),
            days         INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (person_id, scope, merchant_key, category)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_windows_person ON ec_inv_windows(person_id);
        CREATE TABLE IF NOT EXISTS ec_inv_alerts (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            expense_id INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL,
            created_at TEXT NOT NULL,
            seen_at    TEXT,
            UNIQUE (expense_id, kind)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_alerts_person ON ec_inv_alerts(person_id, seen_at);
        CREATE TABLE IF NOT EXISTS ec_inv_prefs (
            person_id         INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            default_entity_id INTEGER REFERENCES ec_inv_entities(id),
            muted             TEXT NOT NULL DEFAULT '',
            quiet_on          INTEGER NOT NULL DEFAULT 0,
            quiet_from        INTEGER NOT NULL DEFAULT 22,
            quiet_to          INTEGER NOT NULL DEFAULT 7,
            updated_at        TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_inv_log (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            at        TEXT NOT NULL,
            kind      TEXT NOT NULL,
            detail    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_log_person ON ec_inv_log(person_id, id);
    `);

    // ---- historial de cambios (la propia persona; el detalle no lleva importes ni RFC: «clase;llave;id de la razón social») ----
    // (el detalle del historial se guarda CIFRADO: puede llevar la llave del comercio de un plazo)
    function addLog(personId, kind, detail = '') {
        const logId = db.prepare("INSERT INTO ec_inv_log (person_id, at, kind, detail) VALUES (?, ?, ?, '')").run(pid(personId), nowIso(), kind).lastInsertRowid;
        db.prepare('UPDATE ec_inv_log SET detail = ? WHERE id = ?').run(seal('ec_inv_log', 'detail', logId, String(detail).slice(0, 120)), logId);
        db.prepare('DELETE FROM ec_inv_log WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_inv_log WHERE person_id = ? ORDER BY id DESC LIMIT ?)').run(pid(personId), pid(personId), LOG_KEEP);
    }
    const listLog = (personId, limit = 30) => db.prepare('SELECT id, at, kind, detail FROM ec_inv_log WHERE person_id = ? ORDER BY id DESC LIMIT ?').all(pid(personId), Math.min(LOG_KEEP, Math.max(1, Number(limit) || 30))).map((r) => ({ at: r.at, kind: r.kind, detail: unseal('ec_inv_log', 'detail', r.id, r.detail) }));

    // ---- preferencias ----
    const mapPrefs = (r) => ({
        defaultEntityId: r && r.default_entity_id ? r.default_entity_id : null,
        muted: r && r.muted ? r.muted.split(',').filter((k) => iv.ALERT_KINDS.includes(k)) : [],
        quietOn: !!(r && r.quiet_on), quietFrom: r ? r.quiet_from : 22, quietTo: r ? r.quiet_to : 7,
    });
    const getPrefs = (personId) => mapPrefs(db.prepare('SELECT * FROM ec_inv_prefs WHERE person_id = ?').get(pid(personId)));
    // la predeterminada solo vale si sigue siendo una razón social ACTIVA de la persona (si se archivó, se limpia al archivar; esto es la red de seguridad)
    function activeDefault(personId) {
        const id = getPrefs(personId).defaultEntityId;
        const ent = id ? getEntity(personId, id) : null;
        return ent && !ent.archived ? ent.id : null;
    }
    function setPrefs(personId, f) {
        return db.transaction(() => {
            const cur = getPrefs(personId);
            const next = { ...cur, ...f };
            if (f.defaultEntityId !== undefined && f.defaultEntityId !== null) {
                const ent = getEntity(personId, f.defaultEntityId);
                if (!ent) return { error: 'ENTITY' };
                if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
            }
            if (next.quietOn && next.quietFrom === next.quietTo) return { error: 'QUIET' };
            db.prepare(`INSERT INTO ec_inv_prefs (person_id, default_entity_id, muted, quiet_on, quiet_from, quiet_to, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(person_id) DO UPDATE SET default_entity_id = excluded.default_entity_id, muted = excluded.muted, quiet_on = excluded.quiet_on, quiet_from = excluded.quiet_from, quiet_to = excluded.quiet_to, updated_at = excluded.updated_at`)
                .run(pid(personId), next.defaultEntityId, next.muted.join(','), next.quietOn ? 1 : 0, next.quietFrom, next.quietTo, nowIso());
            if (f.defaultEntityId !== undefined && f.defaultEntityId !== cur.defaultEntityId) addLog(personId, f.defaultEntityId ? 'default_set' : 'default_cleared', f.defaultEntityId ? `default;;${f.defaultEntityId}` : '');
            if (f.muted !== undefined && f.muted.join(',') !== cur.muted.join(',')) addLog(personId, 'alerts_changed', `muted;${f.muted.join('+')};`);
            if ((f.quietOn !== undefined && f.quietOn !== cur.quietOn) || (f.quietFrom !== undefined && f.quietFrom !== cur.quietFrom) || (f.quietTo !== undefined && f.quietTo !== cur.quietTo)) addLog(personId, 'quiet_changed', `quiet;${next.quietOn ? `${next.quietFrom}-${next.quietTo}` : 'off'};`);
            return { prefs: getPrefs(personId) };
        })();
    }

    // ---- reglas de razón social ----
    const mapRule = (r) => (r ? { id: r.id, kind: r.kind, cardLast4: r.card_last4, cardAlias: unseal('ec_inv_rules', 'card_alias', r.id, r.card_alias), category: r.category, entityId: r.entity_id, enabled: !!r.enabled, createdAt: r.created_at, updatedAt: r.updated_at || '' } : null);
    const getRule = (personId, id) => mapRule(db.prepare('SELECT * FROM ec_inv_rules WHERE person_id = ? AND id = ?').get(pid(personId), Number(id) || 0));
    const listRules = (personId) => db.prepare("SELECT * FROM ec_inv_rules WHERE person_id = ? ORDER BY CASE kind WHEN 'viatic' THEN 1 WHEN 'card' THEN 2 ELSE 3 END, id").all(pid(personId)).map(mapRule);
    const countRules = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_rules WHERE person_id = ?').get(pid(personId)).n;
    const ruleKey = (r) => (r.kind === 'card' ? `card;${r.cardLast4}` : r.kind === 'category' ? `category;${r.category}` : 'viatic;');
    function createRule(personId, f) {
        return db.transaction(() => {
            const ent = getEntity(personId, f.entityId);
            if (!ent) return { error: 'ENTITY' };
            if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
            if (db.prepare('SELECT 1 FROM ec_inv_rules WHERE person_id = ? AND kind = ? AND card_last4 = ? AND category = ?').get(pid(personId), f.kind, f.cardLast4 || '', f.category || '')) return { error: 'RULE_EXISTS' };
            if (countRules(personId) >= getLimits().maxRules) return { error: 'TOO_MANY_RULES' };
            const id = db.prepare("INSERT INTO ec_inv_rules (person_id, kind, card_last4, card_alias, category, entity_id, enabled, created_at) VALUES (?, ?, ?, '', ?, ?, ?, ?)")
                .run(pid(personId), f.kind, f.cardLast4 || '', f.category || '', ent.id, f.enabled === false ? 0 : 1, nowIso()).lastInsertRowid;
            db.prepare('UPDATE ec_inv_rules SET card_alias = ? WHERE id = ?').run(seal('ec_inv_rules', 'card_alias', id, f.cardAlias || ''), id);
            const rule = getRule(personId, id);
            addLog(personId, 'rule_added', `${ruleKey(rule)};${ent.id}`);
            return { rule };
        })();
    }
    function updateRule(personId, id, f) {
        return db.transaction(() => {
            const cur = getRule(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            let entityId = cur.entityId;
            if (f.entityId !== undefined) {
                const ent = getEntity(personId, f.entityId);
                if (!ent) return { error: 'ENTITY' };
                if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
                entityId = ent.id;
            }
            const next = { entityId, cardAlias: f.cardAlias !== undefined ? f.cardAlias : cur.cardAlias, enabled: f.enabled !== undefined ? f.enabled : cur.enabled };
            if (next.entityId === cur.entityId && next.cardAlias === cur.cardAlias && next.enabled === cur.enabled) return { rule: cur, same: true };
            db.prepare('UPDATE ec_inv_rules SET entity_id = ?, card_alias = ?, enabled = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(next.entityId, seal('ec_inv_rules', 'card_alias', cur.id, next.cardAlias), next.enabled ? 1 : 0, nowIso(), pid(personId), cur.id);
            addLog(personId, next.enabled !== cur.enabled && next.entityId === cur.entityId && next.cardAlias === cur.cardAlias ? (next.enabled ? 'rule_on' : 'rule_off') : 'rule_changed', `${ruleKey(cur)};${next.entityId}`);
            return { rule: getRule(personId, cur.id) };
        })();
    }
    function deleteRule(personId, id) {
        return db.transaction(() => {
            const cur = getRule(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            db.prepare('DELETE FROM ec_inv_rules WHERE person_id = ? AND id = ?').run(pid(personId), cur.id);
            addLog(personId, 'rule_removed', `${ruleKey(cur)};${cur.entityId}`);
            return { ok: true };
        })();
    }
    // Una razón social que se archiva (o se borra) no deja reglas colgadas: sus reglas se quitan, y si era la predeterminada, ya no lo es. Devuelve cuántas reglas se quitaron.
    function dropForEntity(personId, entityId) {
        const rules = db.prepare('SELECT * FROM ec_inv_rules WHERE person_id = ? AND entity_id = ?').all(pid(personId), Number(entityId) || 0).map(mapRule);
        rules.forEach((r) => { db.prepare('DELETE FROM ec_inv_rules WHERE id = ?').run(r.id); addLog(personId, 'rule_auto_removed', `${ruleKey(r)};${r.entityId}`); });
        const wasDefault = getPrefs(personId).defaultEntityId === Number(entityId);
        if (wasDefault) { db.prepare('UPDATE ec_inv_prefs SET default_entity_id = NULL, updated_at = ? WHERE person_id = ?').run(nowIso(), pid(personId)); addLog(personId, 'default_cleared', `default;;${entityId}`); }
        return { rules: rules.length, wasDefault };
    }
    const ruleCountByEntity = (personId) => Object.fromEntries(db.prepare('SELECT entity_id, COUNT(*) AS n FROM ec_inv_rules WHERE person_id = ? GROUP BY entity_id').all(pid(personId)).map((r) => [r.entity_id, r.n]));
    // Qué razón social le toca a un gasto (viático > tarjeta > categoría > predeterminada). Solo cuentan reglas ENCENDIDAS cuya razón social sigue activa. → { entityId, via, rule } o null
    function pickEntityFor(personId, expense) {
        const rules = db.prepare('SELECT r.* FROM ec_inv_rules r JOIN ec_inv_entities e ON e.id = r.entity_id WHERE r.person_id = ? AND e.archived_at IS NULL').all(pid(personId)).map(mapRule);
        return iv.pickRule(rules, activeDefault(personId), expense);
    }

    // ---- plazos ----
    const mapWindow = (r) => (r ? { id: r.id, scope: r.scope, merchant: unseal('ec_inv_windows', 'merchant', r.id, r.merchant), category: r.category, mode: r.mode, days: r.days, createdAt: r.created_at, updatedAt: r.updated_at || '' } : null);
    const getWindow = (personId, id) => mapWindow(db.prepare('SELECT * FROM ec_inv_windows WHERE person_id = ? AND id = ?').get(pid(personId), Number(id) || 0));
    const listWindows = (personId) => db.prepare("SELECT * FROM ec_inv_windows WHERE person_id = ? ORDER BY CASE scope WHEN 'merchant' THEN 1 ELSE 2 END, id").all(pid(personId)).map(mapWindow);
    const countWindows = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_windows WHERE person_id = ?').get(pid(personId)).n;
    const windowKey = (w) => (w.scope === 'merchant' ? `merchant;${iv.merchantKey(w.merchant)}` : `category;${w.category}`);
    function createWindow(personId, f) {
        return db.transaction(() => {
            const key = f.scope === 'merchant' ? blind(personId, 'merchant', iv.merchantKey(f.merchant)) : '';
            if (db.prepare('SELECT 1 FROM ec_inv_windows WHERE person_id = ? AND scope = ? AND merchant_key = ? AND category = ?').get(pid(personId), f.scope, key, f.category || '')) return { error: 'RULE_EXISTS' };
            if (countWindows(personId) >= getLimits().maxRules) return { error: 'TOO_MANY_RULES' };
            const id = db.prepare("INSERT INTO ec_inv_windows (person_id, scope, merchant_key, merchant, category, mode, days, created_at) VALUES (?, ?, ?, '', ?, ?, ?, ?)")
                .run(pid(personId), f.scope, key, f.category || '', f.mode, f.days || 0, nowIso()).lastInsertRowid;
            db.prepare('UPDATE ec_inv_windows SET merchant = ? WHERE id = ?').run(seal('ec_inv_windows', 'merchant', id, f.merchant || ''), id);
            const win = getWindow(personId, id);
            addLog(personId, 'window_added', `${windowKey(win)};${win.mode}${win.mode === 'days' ? win.days : ''}`);
            return { window: win };
        })();
    }
    function updateWindow(personId, id, f) {
        return db.transaction(() => {
            const cur = getWindow(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const mode = f.mode !== undefined ? f.mode : cur.mode; const days = f.mode !== undefined ? f.days : cur.days;
            if (mode === cur.mode && days === cur.days) return { window: cur, same: true };
            db.prepare('UPDATE ec_inv_windows SET mode = ?, days = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(mode, days, nowIso(), pid(personId), cur.id);
            addLog(personId, 'window_changed', `${windowKey(cur)};${mode}${mode === 'days' ? days : ''}`);
            return { window: getWindow(personId, cur.id) };
        })();
    }
    function deleteWindow(personId, id) {
        return db.transaction(() => {
            const cur = getWindow(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            db.prepare('DELETE FROM ec_inv_windows WHERE person_id = ? AND id = ?').run(pid(personId), cur.id);
            addLog(personId, 'window_removed', `${windowKey(cur)};`);
            return { ok: true };
        })();
    }
    const pickWindowFor = (personId, merchant, category) => iv.pickWindow(listWindows(personId), { merchant, category });
    // La fecha límite que le tocaría a un gasto (sin darla de alta): para el aviso del formulario y para crear el gasto. → { deadlineOn, noLimit, via, mode, days }
    function previewDeadline(personId, { merchant, category, purchasedOn }) {
        const { window: win, via } = pickWindowFor(personId, merchant, category);
        const deadlineOn = iv.windowDeadline(purchasedOn, win);
        return { deadlineOn: iv.isNoLimit(deadlineOn) ? '' : deadlineOn, noLimit: iv.isNoLimit(deadlineOn), via, mode: win ? win.mode : 'month', days: win ? win.days : 0 };
    }

    // ---- avisos ----
    // Se recalculan al leer (sin reloj externo): lo que ya no aplica se quita, lo nuevo se agrega SIN ver, y lo que sigue igual conserva su «visto». Solo escribe si algo cambió.
    function refreshAlerts(personId, nowMs = Date.now()) {
        const today = todayOf(personId, nowMs);
        return db.transaction(() => {
            const want = new Set();
            db.prepare("SELECT id, status, deadline_on, purchased_on FROM ec_inv_expenses WHERE person_id = ? AND status IN ('to_request', 'requested', 'problem')").all(pid(personId)).forEach((e) => {
                const kind = iv.alertKind(e.status, e.deadline_on, e.purchased_on, today);
                if (kind) want.add(`${e.id}:${kind}`);
            });
            // posible duplicado: otro gasto (más viejo) con el mismo comercio, el mismo importe y la misma fecha de compra (aunque el folio sea distinto o falte)
            db.prepare(`SELECT e.id FROM ec_inv_expenses e WHERE e.person_id = ? AND e.status IN ('to_request', 'requested', 'problem') AND EXISTS (
                SELECT 1 FROM ec_inv_expenses o WHERE o.person_id = e.person_id AND o.id < e.id AND o.merchant_key = e.merchant_key AND o.amount_cents = e.amount_cents AND o.purchased_on = e.purchased_on)`)
                .all(pid(personId)).forEach((e) => want.add(`${e.id}:duplicate`));
            const have = new Set();
            const del = db.prepare('DELETE FROM ec_inv_alerts WHERE id = ?');
            db.prepare('SELECT id, expense_id, kind FROM ec_inv_alerts WHERE person_id = ?').all(pid(personId)).forEach((a) => { const key = `${a.expense_id}:${a.kind}`; if (want.has(key)) have.add(key); else del.run(a.id); });
            const ins = db.prepare('INSERT INTO ec_inv_alerts (person_id, expense_id, kind, created_at) VALUES (?, ?, ?, ?)');
            const now = nowIso();
            want.forEach((key) => { if (!have.has(key)) { const [id, kind] = key.split(':'); ins.run(pid(personId), Number(id), kind, now); } });
            return today;
        })();
    }
    const mutedSql = (muted) => (muted.length ? ` AND a.kind NOT IN (${muted.map(() => '?').join(',')})` : '');
    function listAlerts(personId, { today, limit = 100 } = {}) {
        const prefs = getPrefs(personId);
        const rows = db.prepare(`SELECT a.id, a.kind, a.expense_id, a.created_at, a.seen_at, e.merchant, e.amount_cents, e.deadline_on, e.status FROM ec_inv_alerts a JOIN ec_inv_expenses e ON e.id = a.expense_id
            WHERE a.person_id = ?${mutedSql(prefs.muted)}`).all(pid(personId), ...prefs.muted);
        const list = rows.map((r) => ({
            id: r.id, kind: r.kind, expenseId: r.expense_id, merchant: unseal('ec_inv_expenses', 'merchant', r.expense_id, r.merchant), amountCents: r.amount_cents, noLimit: iv.isNoLimit(r.deadline_on), deadlineOn: iv.isNoLimit(r.deadline_on) ? '' : r.deadline_on,
            daysLeft: r.deadline_on && !iv.isNoLimit(r.deadline_on) && (r.status === 'to_request' || r.status === 'requested') ? iv.daysBetween(today, r.deadline_on) : null, seen: !!r.seen_at, createdAt: r.created_at,
        }));
        list.sort((a, b) => (a.seen - b.seen) || (iv.ALERT_RANK[a.kind] - iv.ALERT_RANK[b.kind]) || ((a.deadlineOn || '9') < (b.deadlineOn || '9') ? -1 : 1) || (a.id - b.id));
        const unseen = list.filter((a) => !a.seen).length;
        return { alerts: list.slice(0, Math.min(200, Math.max(1, Number(limit) || 100))), total: list.length, unseen };
    }
    function unseenCount(personId) {
        const prefs = getPrefs(personId);
        return db.prepare(`SELECT COUNT(*) AS n FROM ec_inv_alerts a WHERE a.person_id = ? AND a.seen_at IS NULL${mutedSql(prefs.muted)}`).get(pid(personId), ...prefs.muted).n;
    }
    function markSeen(personId, id) {
        const r = db.prepare('UPDATE ec_inv_alerts SET seen_at = COALESCE(seen_at, ?) WHERE person_id = ? AND id = ?').run(nowIso(), pid(personId), Number(id) || 0);
        return r.changes ? { ok: true } : { error: 'NOT_FOUND' };
    }
    const markAllSeen = (personId) => ({ ok: true, count: db.prepare('UPDATE ec_inv_alerts SET seen_at = ? WHERE person_id = ? AND seen_at IS NULL').run(nowIso(), pid(personId)).changes });
    // ¿Es hora tranquila para la persona ahora mismo? (hora local de SU zona horaria)
    function isQuietNow(personId, nowMs = Date.now()) {
        const prefs = getPrefs(personId);
        if (!prefs.quietOn) return false;
        const hour = Number(ec.utcMsToLocal(ec.safeZone(getTz(personId)), nowMs).time.slice(0, 2));
        return iv.inQuietHours(prefs, hour);
    }
    // El número de la ficha de Facturas en «Inicio»: avisos sin ver, y NADA en horas tranquilas. Nunca tumba la lectura de «Yo».
    function alertBadge(personId, nowMs = Date.now()) {
        try { refreshAlerts(personId, nowMs); return isQuietNow(personId, nowMs) ? 0 : unseenCount(personId); } catch { return 0; }
    }

    // ---- borrar TODO lo de la pieza 2 de una persona (lo llama deleteAll de endInvoicesDb.js, antes de borrar gastos y razones sociales) ----
    function deleteAllExtras(personId) {
        ['ec_inv_alerts', 'ec_inv_rules', 'ec_inv_windows', 'ec_inv_prefs', 'ec_inv_log'].forEach((table) => db.prepare(`DELETE FROM ${table} WHERE person_id = ?`).run(pid(personId)));
    }

    return {
        getPrefs, setPrefs, activeDefault, getRule, listRules, countRules, createRule, updateRule, deleteRule, dropForEntity, ruleCountByEntity, pickEntityFor,
        getWindow, listWindows, countWindows, createWindow, updateWindow, deleteWindow, pickWindowFor, previewDeadline, listLog, addLog,
        refreshAlerts, listAlerts, unseenCount, markSeen, markAllSeen, isQuietNow, alertBadge, deleteAllExtras,
    };
};
