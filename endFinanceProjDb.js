// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28: las tablas de «Mi reparto y clasificaciones», la proyección del mes y las tandas.
// Todo es SOLO de la persona. Los nombres de «la otra persona» son texto libre: no se vincula ninguna cuenta ni se le avisa a nadie.
// Lo arma endFinanceDb.js, que le presta sus funciones de movimientos. «Ya pasó» y las aportaciones de una tanda crean un movimiento normal (así el dinero se anota una sola vez).
// ---------------------------------------------------------------------------
const pj = require('./endFinanceProj');

module.exports = function endFinanceProjDb(db, deps) {
    const { ef, nowIso, createMovement, getMovement, countMovements, dropOne, getSplit, setSplit, hasStart, listItems, cards } = deps;
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_proj_cfg (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            config     TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_fin_proj_items (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            dir          TEXT NOT NULL,
            name         TEXT NOT NULL,
            class_id     TEXT NOT NULL DEFAULT '',
            type         TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            freq         TEXT NOT NULL,
            rule         TEXT NOT NULL DEFAULT '{}',
            start_on     TEXT NOT NULL DEFAULT '',
            end_on       TEXT NOT NULL DEFAULT '',
            adjust       TEXT NOT NULL DEFAULT 'prev',
            who          TEXT NOT NULL DEFAULT 'me',
            my_pct       INTEGER NOT NULL DEFAULT 100,
            created_at   TEXT NOT NULL,
            updated_at   TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_proj_items_person ON ec_fin_proj_items(person_id);
        CREATE TABLE IF NOT EXISTS ec_fin_proj_marks (
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            item_id      INTEGER NOT NULL,
            base_on      TEXT NOT NULL,
            amount_cents INTEGER,
            skip         INTEGER NOT NULL DEFAULT 0,
            movement_id  INTEGER NOT NULL DEFAULT 0,
            updated_at   TEXT NOT NULL,
            PRIMARY KEY (person_id, item_id, base_on)
        );
        CREATE TABLE IF NOT EXISTS ec_fin_proj_valid (
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            month        TEXT NOT NULL,
            validated_at TEXT NOT NULL,
            snapshot     TEXT NOT NULL,
            PRIMARY KEY (person_id, month)
        );
        CREATE TABLE IF NOT EXISTS ec_fin_tandas (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name         TEXT NOT NULL,
            note         TEXT NOT NULL DEFAULT '',
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            freq         TEXT NOT NULL,
            turns        INTEGER NOT NULL,
            my_turn      INTEGER NOT NULL,
            start_on     TEXT NOT NULL,
            created_at   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_tandas_person ON ec_fin_tandas(person_id);
        CREATE TABLE IF NOT EXISTS ec_fin_proj_ready (
            person_id    INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            ready_at     TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_fin_tanda_events (
            tanda_id    INTEGER NOT NULL REFERENCES ec_fin_tandas(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL,
            turn        INTEGER NOT NULL,
            movement_id INTEGER NOT NULL,
            created_at  TEXT NOT NULL,
            PRIMARY KEY (tanda_id, kind, turn)
        );
    `);
    // columnas que llegaron después (2026-12-30): cómo llega o se paga, y el día al que la persona movió un pago
    const column = (table, name, def) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`); };
    column('ec_fin_proj_items', 'account', "TEXT NOT NULL DEFAULT ''");
    column('ec_fin_proj_marks', 'moved_on', "TEXT NOT NULL DEFAULT ''");
    const pid = (v) => Number(v) || 0;
    const json = (s, fallback) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; } };

    // ---- reparto y clasificaciones ----
    const rawConfig = (personId) => { const r = db.prepare('SELECT config FROM ec_fin_proj_cfg WHERE person_id = ?').get(pid(personId)); return r ? json(r.config, null) : null; };
    const writeConfig = (personId, cfg) => db.prepare('INSERT INTO ec_fin_proj_cfg (person_id, config, updated_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at').run(pid(personId), JSON.stringify(cfg), nowIso());
    function getConfig(personId) {
        const split = getSplit(personId);
        const saved = rawConfig(personId);
        if (!saved || !Array.isArray(saved.dists)) {
            const cfg = pj.defaultConfig(split);
            // lo que ya anotó con las clasificaciones de antes (Renta, Luz…) las conserva aunque la sugerencia nueva sea otra
            const used = new Set(db.prepare('SELECT DISTINCT class_id FROM ec_fin_proj_items WHERE person_id = ?').all(pid(personId)).map((r) => r.class_id));
            const have = new Set(cfg.dists.map((d) => d.id));
            const old = pj.SUGGESTED.filter((c) => used.has(c.id)).map((c) => ({ ...c, dist: have.has(c.dist) ? c.dist : 'need' }));
            return { ...cfg, classes: cfg.classes.concat(old), opening: (saved && saved.opening) || {}, custom: false, incomeCents: split.incomeCents || null };
        }
        const names = split.names || {};
        const dists = saved.dists.map((d) => (pj.BASES.includes(d.id) ? { ...d, name: names[d.id] || d.name || '' } : d));
        return { ...pj.reconcile({ partner: '', opening: {}, ...saved, dists }, split), custom: true, incomeCents: split.incomeCents || null };
    }
    // Un solo «Guardar»: las distribuciones y clasificaciones, lo que gana al mes y, de paso, «Mi reparto» (las cuatro de siempre son la suma de su grupo)
    const saveConfig = db.transaction((personId, fields, incomeCents) => {
        const cur = rawConfig(personId) || {};
        writeConfig(personId, { ...fields, opening: cur.opening || {} });
        const names = Object.fromEntries(pj.BASES.map((b) => [b, (fields.dists.find((d) => d.id === b) || {}).name || '']));
        setSplit(personId, { ...pj.splitFrom(fields.dists), incomeCents, names });
        return getConfig(personId);
    });
    function setOpening(personId, month, cents) {
        const cur = rawConfig(personId) || {};
        const opening = { ...(cur.opening || {}) };
        if (cents === null) delete opening[month]; else opening[month] = cents;
        for (const m of Object.keys(opening).sort().slice(0, -36)) delete opening[m]; // con 36 meses basta
        writeConfig(personId, { ...cur, opening });
    }

    // ---- partidas ----
    const mapItem = (r) => ({ id: r.id, dir: r.dir, name: r.name, classId: r.class_id, type: r.type, amountCents: r.amount_cents, freq: r.freq, rule: json(r.rule, {}), start: r.start_on, end: r.end_on, adjust: r.adjust, who: r.who, pct: r.my_pct, account: r.account || '' });
    const listPlan = (personId) => db.prepare('SELECT * FROM ec_fin_proj_items WHERE person_id = ? ORDER BY dir, name, id').all(pid(personId)).map(mapItem);
    const getPlan = (personId, id) => { const r = db.prepare('SELECT * FROM ec_fin_proj_items WHERE person_id = ? AND id = ?').get(pid(personId), pid(id)); return r ? mapItem(r) : null; };
    const values = (f) => [f.dir, f.name, f.classId, f.type, f.amountCents, f.freq, JSON.stringify(f.rule), f.start, f.end, f.adjust, f.who, f.pct];
    function createPlan(personId, f) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_fin_proj_items WHERE person_id = ?').get(pid(personId)).n >= pj.MAX_ITEMS) return { error: 'PJ_TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_fin_proj_items (person_id, dir, name, class_id, type, amount_cents, freq, rule, start_on, end_on, adjust, who, my_pct, account, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(pid(personId), ...values(f), f.account || '', nowIso()).lastInsertRowid;
        return { item: getPlan(personId, id) };
    }
    // `change` = { mode, base } cuando cambió el monto de algo que se repite: los meses de antes NO se reescriben
    const updatePlan = db.transaction((personId, id, f, change) => {
        const was = getPlan(personId, id);
        if (!was) return { error: 'NOT_FOUND' };
        const repeats = f.freq !== 'once';
        const past = repeats ? was.rule.past || [] : [];
        const fields = { ...f, rule: past.length ? { ...f.rule, past } : f.rule };
        let touch = null; // { base, amountCents }: lo que cambia en ese pago en especial
        if (change && repeats) {
            if (!pj.occurrences({ ...fields, start: f.start, end: f.end }, change.base, change.base).length) return { error: 'PJ_DAY' };
            const cur = markOf(personId, was.id, change.base);
            if (cur.movementId) return { error: 'PJ_DONE' }; // ese ya se anotó como pagado
            if (change.mode === 'once') { fields.amountCents = was.amountCents; touch = { base: change.base, amountCents: f.amountCents }; }
            else {
                fields.rule = { ...fields.rule, past: pj.pastWith(past, change.base, was.amountCents) };
                touch = { base: change.base, amountCents: null };
            }
        }
        db.prepare('UPDATE ec_fin_proj_items SET dir = ?, name = ?, class_id = ?, type = ?, amount_cents = ?, freq = ?, rule = ?, start_on = ?, end_on = ?, adjust = ?, who = ?, my_pct = ?, account = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(...values(fields), f.account === null ? was.account : f.account, nowIso(), pid(personId), pid(id));
        if (touch) writeMark(personId, was.id, touch.base, { ...markOf(personId, was.id, touch.base), amountCents: touch.amountCents });
        return { item: getPlan(personId, id) };
    });
    // Quitar una partida no borra lo que ya se anotó con ella en Mis movimientos
    const deletePlan = db.transaction((personId, id) => {
        if (!getPlan(personId, id)) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_fin_proj_marks WHERE person_id = ? AND item_id = ?').run(pid(personId), pid(id));
        db.prepare('DELETE FROM ec_fin_proj_items WHERE person_id = ? AND id = ?').run(pid(personId), pid(id));
        return { ok: true };
    });

    // ---- un día en especial: otro monto, no aplica, o «Ya pasó» ----
    const marksOf = (personId) => new Map(db.prepare(`SELECT k.item_id, k.base_on, k.amount_cents, k.skip, k.moved_on, m.id AS movement_id FROM ec_fin_proj_marks k LEFT JOIN ec_fin_movements m ON m.id = k.movement_id AND m.person_id = k.person_id WHERE k.person_id = ?`)
        .all(pid(personId)).map((r) => [`${r.item_id}|${r.base_on}`, { amountCents: r.amount_cents, skip: !!r.skip, movementId: r.movement_id || 0, movedOn: r.moved_on || '' }]));
    function writeMark(personId, itemId, base, mark) {
        if (mark.amountCents === null && !mark.skip && !mark.movementId && !mark.movedOn) { db.prepare('DELETE FROM ec_fin_proj_marks WHERE person_id = ? AND item_id = ? AND base_on = ?').run(pid(personId), pid(itemId), base); return; }
        db.prepare('INSERT INTO ec_fin_proj_marks (person_id, item_id, base_on, amount_cents, skip, movement_id, moved_on, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(person_id, item_id, base_on) DO UPDATE SET amount_cents = excluded.amount_cents, skip = excluded.skip, movement_id = excluded.movement_id, moved_on = excluded.moved_on, updated_at = excluded.updated_at')
            .run(pid(personId), pid(itemId), base, mark.amountCents, mark.skip ? 1 : 0, mark.movementId || 0, mark.movedOn || '', nowIso());
    }
    const markOf = (personId, itemId, base) => marksOf(personId).get(`${pid(itemId)}|${base}`) || { amountCents: null, skip: false, movementId: 0, movedOn: '' };
    // ¿Ese día de verdad le toca a esa partida?
    const hasDay = (item, base) => pj.isDate(base) && pj.occurrences(item, base, base).length > 0;
    function setDay(personId, itemId, base, change) {
        const item = getPlan(personId, itemId);
        if (!item || !hasDay(item, base)) return { error: 'NOT_FOUND' };
        const cur = markOf(personId, item.id, base);
        writeMark(personId, item.id, base, { ...cur, ...change });
        return { ok: true };
    }
    const markDone = db.transaction((personId, itemId, base, { account, date }) => {
        const item = getPlan(personId, itemId);
        if (!item || !hasDay(item, base)) return { error: 'NOT_FOUND' };
        const cur = markOf(personId, item.id, base);
        if (cur.movementId) return { ok: true, already: true };
        const mine = pj.shareOf(cur.amountCents !== null ? cur.amountCents : pj.amountAt(item, base), item.who, item.pct).mineCents;
        if (!mine) return { error: 'PJ_NOT_MINE' };
        const cfg = getConfig(personId);
        const cls = cfg.classes.find((c) => c.id === item.classId);
        const dist = cls && cfg.dists.find((d) => d.id === cls.dist);
        const made = createMovement(pid(personId), { uid: `projday-${String(item.id).padStart(8, '0')}-${base}`, kind: item.dir === 'in' ? 'income' : 'expense', amountCents: mine, category: pj.movementCategory(item.dir, cls, dist), account, note: item.name, date, book: 0 });
        if (made.error) return { error: made.error };
        writeMark(personId, item.id, base, { ...cur, skip: false, movementId: made.movement.id });
        return { ok: true };
    });
    // Cambiar de día un pago que todavía no pasa: solo ese (queda en su marca) o de ahí en adelante (cambia la regla de la partida)
    const moveDay = db.transaction((personId, itemId, base, date, all) => {
        const item = getPlan(personId, itemId);
        if (!item || !hasDay(item, base)) return { error: 'NOT_FOUND' };
        if (Math.abs(pj.daysBetween(base, date)) > pj.MOVE_MAX) return { error: 'DATE' };
        const cur = markOf(personId, item.id, base);
        if (cur.movementId) return { error: 'PJ_MOVE' };
        if (!all) {
            writeMark(personId, item.id, base, { ...cur, movedOn: date === pj.adjustDate(base, item.adjust) ? '' : date });
            return { ok: true };
        }
        const next = pj.moveRule(item, base, date);
        if (next.code) return { error: next.code };
        // las marcas (ya pasó, otro monto, saltado) se pasan a la fecha que les toca con la regla nueva; lo ya anotado conserva el día que tenía
        const marks = [...marksOf(personId)].filter(([key]) => key.startsWith(`${item.id}|`)).map(([key, mark]) => ({ old: key.split('|')[1], mark }));
        db.prepare('DELETE FROM ec_fin_proj_marks WHERE person_id = ? AND item_id = ?').run(pid(personId), item.id);
        db.prepare('UPDATE ec_fin_proj_items SET rule = ?, start_on = ?, end_on = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(JSON.stringify(next.rule), next.start, next.end, nowIso(), pid(personId), item.id);
        const moved = next.rebase(base);
        for (const { old, mark } of marks) {
            if (old === base) continue;
            const to = next.rebase(old);
            const kept = mark.movementId ? mark.movedOn || pj.adjustDate(old, item.adjust) : mark.movedOn;
            const near = kept && Math.abs(pj.daysBetween(to, kept)) <= pj.MOVE_MAX ? kept : '';
            writeMark(personId, item.id, to, { ...mark, movedOn: near === pj.adjustDate(to, item.adjust) ? '' : near });
        }
        // el que se arrastró queda justo donde se puso, aunque ese mes caiga en fin de semana o festivo
        writeMark(personId, item.id, moved, { ...cur, movedOn: date === pj.adjustDate(moved, item.adjust) ? '' : date });
        return { ok: true };
    });
    function undoDone(personId, itemId, base) {
        const cur = markOf(personId, itemId, base);
        if (!cur.movementId || !getMovement(pid(personId), cur.movementId)) return { error: 'NOT_FOUND' };
        dropOne(pid(personId), cur.movementId); // dropOne también le quita la marca (dropMovement)
        return { ok: true };
    }

    // ---- validar el mes y comparar ----
    // Cambiar (o quitar) algo SOLO en ese mes: se marca cada uno de sus días; los demás meses no se mueven
    const setMonth = db.transaction((personId, itemId, month, change) => {
        const item = getPlan(personId, itemId);
        const bases = item ? pj.monthDates(item, month, marksOf(personId)).map((x) => x.base) : [];
        if (!bases.length) return { error: 'NOT_FOUND' };
        for (const base of bases) {
            const cur = markOf(personId, item.id, base);
            if (!cur.movementId) writeMark(personId, item.id, base, { ...cur, ...change });
        }
        return { ok: true };
    });
    const validOf = (personId, month) => {
        const r = db.prepare('SELECT validated_at, snapshot FROM ec_fin_proj_valid WHERE person_id = ? AND month = ?').get(pid(personId), month);
        return r ? { validatedAt: r.validated_at, shot: json(r.snapshot, null) } : null;
    };
    const shotNow = (personId, month, today) => pj.monthShot(planMonth(personId, month, today).entries);
    function validate(personId, month, today) {
        if (!listPlan(personId).length) return { error: 'PJ_EMPTY' };
        const at = nowIso();
        db.prepare('INSERT INTO ec_fin_proj_valid (person_id, month, validated_at, snapshot) VALUES (?, ?, ?, ?) ON CONFLICT(person_id, month) DO UPDATE SET validated_at = excluded.validated_at, snapshot = excluded.snapshot')
            .run(pid(personId), month, at, JSON.stringify(shotNow(personId, month, today)));
        db.prepare('DELETE FROM ec_fin_proj_valid WHERE person_id = ? AND month < ?').run(pid(personId), pj.monthShift(month, -36));
        return { ok: true, validatedAt: at };
    }
    // Desde qué mes hay proyección que comparar: antes de la primera partida no había nada planeado
    const firstMonth = (personId, today) => {
        const r = db.prepare('SELECT MIN(created_at) AS a FROM ec_fin_proj_items WHERE person_id = ?').get(pid(personId));
        const v = db.prepare('SELECT MIN(month) AS a FROM ec_fin_proj_valid WHERE person_id = ?').get(pid(personId));
        const made = r && r.a ? String(r.a).slice(0, 7) : today.slice(0, 7);
        return v && v.a && v.a < made ? v.a : made > today.slice(0, 7) ? today.slice(0, 7) : made;
    };
    // Un mes para comparar: lo validado tal como quedó; si no se validó, lo que dicen las partidas hoy
    function shotOf(personId, month, today) {
        const v = validOf(personId, month);
        return { month, validatedAt: v && v.shot ? v.validatedAt : null, ...(v && v.shot ? v.shot : shotNow(personId, month, today)) };
    }

    // ---- tandas ----
    const eventsOf = (personId) => db.prepare('SELECT e.tanda_id, e.kind, e.turn, m.id AS movement_id, m.amount_cents, m.occurred_on FROM ec_fin_tanda_events e JOIN ec_fin_movements m ON m.id = e.movement_id AND m.person_id = e.person_id WHERE e.person_id = ?').all(pid(personId));
    const mapTanda = (r, events) => {
        const t = { id: r.id, name: r.name, note: r.note, amountCents: r.amount_cents, freq: r.freq, turns: r.turns, myTurn: r.my_turn, start: r.start_on };
        const mine = events.filter((e) => e.tanda_id === r.id);
        const paid = new Set(mine.filter((e) => e.kind === 'put').map((e) => e.turn));
        const got = mine.find((e) => e.kind === 'get');
        const dates = pj.tandaDates(t).map((d) => ({ turn: d.turn, date: d.date, paid: paid.has(d.turn) }));
        const next = dates.find((d) => !d.paid);
        return { ...t, potCents: t.amountCents * t.turns, dates, paidCount: paid.size, putCents: mine.filter((e) => e.kind === 'put').reduce((n, e) => n + e.amount_cents, 0), gotCents: got ? got.amount_cents : 0, next: next || null, myDate: dates[t.myTurn - 1].date, closed: !next && !!got };
    };
    function listTandas(personId) {
        const events = eventsOf(personId);
        return db.prepare('SELECT * FROM ec_fin_tandas WHERE person_id = ? ORDER BY id').all(pid(personId)).map((r) => mapTanda(r, events));
    }
    const getTanda = (personId, id) => listTandas(personId).find((t) => t.id === pid(id)) || null;
    function createTanda(personId, f) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_fin_tandas WHERE person_id = ?').get(pid(personId)).n >= pj.MAX_TANDAS) return { error: 'PJ_TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_fin_tandas (person_id, name, note, amount_cents, freq, turns, my_turn, start_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(pid(personId), f.name, f.note, f.amountCents, f.freq, f.turns, f.myTurn, f.start, nowIso()).lastInsertRowid;
        return { tanda: getTanda(personId, id) };
    }
    // Quitar una tanda no borra lo que ya se anotó de ella en Mis movimientos
    const deleteTanda = db.transaction((personId, id) => {
        if (!getTanda(personId, id)) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_fin_tanda_events WHERE person_id = ? AND tanda_id = ?').run(pid(personId), pid(id));
        db.prepare('DELETE FROM ec_fin_tandas WHERE person_id = ? AND id = ?').run(pid(personId), pid(id));
        return { ok: true };
    });
    // «Aporté» (put) sale de su dinero; «Ya me tocó» (get) entra: se anotan como ahorro que se guarda y que regresa
    const tandaEvent = db.transaction((personId, id, { kind, turn, account, date }) => {
        const t = getTanda(personId, id);
        if (!t) return { error: 'NOT_FOUND' };
        const n = kind === 'get' ? t.myTurn : turn;
        if (!(n >= 1 && n <= t.turns)) return { error: 'PJ_TURNS' };
        if (kind === 'get' ? t.gotCents > 0 : t.dates[n - 1].paid) return { tanda: t, already: true };
        if (countMovements(pid(personId)) >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        db.prepare('DELETE FROM ec_fin_tanda_events WHERE person_id = ? AND tanda_id = ? AND kind = ? AND turn = ?').run(pid(personId), t.id, kind, n);
        const made = createMovement(pid(personId), { uid: `tandaev-${String(t.id).padStart(8, '0')}-${kind}-${String(n).padStart(2, '0')}`, kind: kind === 'get' ? 'income' : 'expense', amountCents: kind === 'get' ? t.potCents : t.amountCents, category: kind === 'get' ? 'invest_out' : 'invest', account, note: t.name, date, book: 0 });
        if (made.error) return { error: made.error };
        db.prepare('INSERT INTO ec_fin_tanda_events (tanda_id, person_id, kind, turn, movement_id, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(t.id, pid(personId), kind, n, made.movement.id, nowIso());
        return { tanda: getTanda(personId, t.id) };
    });

    // ---- el mes proyectado ----
    // Lo que se trae a la proyección sin capturarlo dos veces: tandas, pago de tarjetas y deudas o préstamos con fecha límite
    function automatic(personId, month, today) {
        const out = [];
        const add = (e) => { if (e.date.slice(0, 7) === month && e.amountCents > 0) out.push(e); };
        for (const t of listTandas(personId)) {
            const got = t.gotCents > 0;
            for (const d of pj.tandaDates(t)) add({ key: `t${t.id}:${d.turn}`, src: 'tanda', id: t.id, base: d.base, date: d.date, dir: 'out', name: t.name, amountCents: t.amountCents, done: t.dates[d.turn - 1].paid });
            const mine = pj.tandaDates(t)[t.myTurn - 1];
            add({ key: `g${t.id}`, src: 'tanda', id: t.id, base: mine.base, date: mine.date, dir: 'in', name: t.name, amountCents: t.potCents, done: got });
        }
        for (const c of cards.dueList(pid(personId), today)) {
            const card = cards.list(pid(personId)).find((x) => x.id === c.id);
            add({ key: `c${c.id}:${c.payOn}`, src: 'card', id: c.id, base: c.payOn, date: pj.adjustDate(c.payOn, 'prev'), dir: 'out', name: card ? card.name : '', amountCents: c.pendingCents });
        }
        for (const it of listItems(pid(personId))) {
            if (it.closed || it.kind === 'invest' || !it.due) continue;
            const late = it.due < today && month === today.slice(0, 7);
            add({ key: `d${it.id}`, src: it.kind === 'loan_out' ? 'owed' : 'debt', id: it.id, base: it.due, date: late ? today : pj.adjustDate(it.due, 'prev'), dir: it.kind === 'loan_out' ? 'in' : 'out', name: it.name, amountCents: it.remainingCents, late });
        }
        return out;
    }
    // Lo que tenía en efectivo y débito (libro Personal) antes de que empezara el mes: solo si ya dijo «Con cuánto empiezo»
    function balanceBefore(personId, month, day = `${month}-01`) {
        if (!hasStart(personId)) return 0;
        return db.prepare("SELECT COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND book_id = 0 AND account IN ('cash', 'debit') AND (occurred_on < ? OR category = ?)")
            .get(pid(personId), day, ef.START_CATEGORY).c;
    }
    // el día de ese mes en que anotó «con cuánto empiezo» (cuenta principal), o '' si no fue en ese mes
    function declaredDay(personId, month) {
        const r = db.prepare('SELECT start_days FROM ec_fin_state WHERE person_id = ?').get(pid(personId));
        let days = {}; try { days = JSON.parse((r && r.start_days) || '{}'); } catch { /* sin fecha anotada */ }
        return ['0:cash', '0:debit'].map((k) => String(days[k] || '')).filter((d) => d.slice(0, 7) === month).sort().pop() || '';
    }
    // Lo que de verdad ha gastado en el mes, por parte del reparto (para «qué está pasando»). Lo confirmado desde la proyección cae en su clasificación;
    // lo anotado suelto, en la parte que más usa esa categoría. Lo que no se puede saber queda aparte (no se adivina).
    function actualByDist(personId, month, cfg) {
        const classOf = new Map(cfg.classes.map((c) => [c.id, c]));
        const votes = {};
        for (const c of cfg.classes) if (c.dir === 'out' && c.cat && c.cat !== 'other_exp') { votes[c.cat] = votes[c.cat] || {}; votes[c.cat][c.dist] = (votes[c.cat][c.dist] || 0) + 1; }
        const byCat = Object.fromEntries(Object.entries(votes).map(([cat, v]) => [cat, Object.keys(v).sort((a, b) => v[b] - v[a])[0]]));
        const invest = cfg.dists.find((d) => d.id === 'invest'); if (invest) byCat.invest = byCat.invest || invest.id;
        const out = ef.NOT_FLOW_CATEGORIES.concat([ef.MOVE_CATEGORIES.expense]);
        const rows = db.prepare(`SELECT m.category, m.amount_cents AS cents, i.class_id FROM ec_fin_movements m LEFT JOIN ec_fin_proj_marks k ON k.movement_id = m.id AND k.person_id = m.person_id LEFT JOIN ec_fin_proj_items i ON i.id = k.item_id AND i.person_id = m.person_id
            WHERE m.person_id = ? AND m.space_id IS NULL AND m.book_id = 0 AND m.kind = 'expense' AND substr(m.occurred_on, 1, 7) = ? AND m.category NOT IN (${out.map(() => '?').join(',')})`).all(pid(personId), month, ...out);
        const byDist = {}; let none = 0;
        for (const r of rows) {
            const cls = r.class_id ? classOf.get(r.class_id) : null;
            const dist = (cls && cls.dist) || byCat[r.category] || '';
            if (dist) byDist[dist] = (byDist[dist] || 0) + r.cents; else none += r.cents;
        }
        return { byDist, noneCents: none };
    }
    // Los renglones de UN mes, sin arrastrar saldos desde hoy: es lo que usan las cuentas del «Resumen» (endFinanceDb.js)
    function planMonth(personId, month, today) {
        const items = listPlan(personId);
        return { ...pj.buildMonth({ month, items, marks: marksOf(personId), extra: automatic(personId, month, today) }), items, config: getConfig(personId) };
    }
    function monthView(personId, month, today) {
        const cfg = getConfig(personId);
        const items = listPlan(personId);
        const marks = marksOf(personId);
        const nowMonth = today.slice(0, 7);
        const build = (m, openingCents) => {
            const since = cfg.opening[m] === undefined ? declaredDay(personId, m) : '';
            return pj.buildMonth({ month: m, items, marks, extra: automatic(personId, m, today), openingCents: since ? balanceBefore(personId, m, since) : openingCents, since });
        };
        const openingOf = (m, carried) => (cfg.opening[m] !== undefined ? cfg.opening[m] : carried);
        let view;
        if (month <= nowMonth) view = build(month, openingOf(month, balanceBefore(personId, month)));
        else {
            // un mes que viene empieza con lo que quedaría al cierre del anterior
            let m = nowMonth; view = build(m, openingOf(m, balanceBefore(personId, m)));
            while (m < month) { m = pj.monthShift(m, 1); view = build(m, openingOf(m, view.closingCents)); }
        }
        const template = pj.defaultConfig(null);
        // lo que termina dice cuántos pagos le faltan (de hoy en adelante, sin contar lo ya anotado)
        const counted = items.map((i) => (i.end ? { ...i, left: pj.occurrences(i, today, i.end).filter((base) => !(marks.get(`${i.id}|${base}`) || {}).movementId).length } : i));
        return { ...view, openingSet: cfg.opening[month] !== undefined, items: counted, config: cfg, spentOk: hasStart(personId), actual: actualByDist(personId, month, cfg), template: { dists: template.dists, classes: template.classes } };
    }

    // ---- ¿ya cargó su proyección? (Daniel, 2026-12-30: sin ella completa no se opera Finanzas) ----
    // Está completa cuando hay algo que entra y algo que sale (también cuenta una tanda, una deuda con fecha o el pago de una tarjeta) y la persona lo confirma.
    function planState(personId, today) {
        const items = listPlan(personId);
        const hasIn = items.some((i) => i.dir === 'in');
        const hasOut = items.some((i) => i.dir === 'out') || listTandas(personId).length > 0
            || listItems(pid(personId)).some((i) => !i.closed && i.kind !== 'invest' && i.kind !== 'loan_out' && !!i.due) || cards.dueList(pid(personId), today).length > 0;
        const ready = !!db.prepare('SELECT 1 FROM ec_fin_proj_ready WHERE person_id = ?').get(pid(personId));
        return { ready, hasIn, hasOut };
    }
    function markReady(personId, today, sample) { // sample: la demo con datos de ejemplo abre todo, para que se pueda ver
        const state = planState(personId, today);
        if (!sample && (!state.hasIn || !state.hasOut)) return { error: 'PJ_INCOMPLETE' };
        db.prepare('INSERT OR IGNORE INTO ec_fin_proj_ready (person_id, ready_at) VALUES (?, ?)').run(pid(personId), nowIso());
        return { plan: { ...state, ready: true } };
    }

    // ---- «Anotar › Ingreso» (2026-12-31): lo proyectado contra lo que ya llegó ----
    // Lo que se anota como ingreso se liga a su día de la proyección (una sola vez): así no se cuenta dos veces ni se dice que falta algo que ya llegó
    const dirOf = (kind) => (kind === 'income' ? 'in' : 'out');
    function linkPlan(personId, movementId, plan) {
        const item = getPlan(personId, Number(plan && plan.id) || 0);
        const base = String((plan && plan.base) || '');
        if (!item || !hasDay(item, base)) return false;
        const m = getMovement(pid(personId), movementId);
        if (!m || m.book || item.dir !== dirOf(m.kind)) return false;
        const cur = markOf(personId, item.id, base);
        if (cur.movementId) return cur.movementId === m.id;
        if (db.prepare('SELECT 1 FROM ec_fin_proj_marks WHERE person_id = ? AND movement_id = ?').get(pid(personId), m.id)) return false; // ese movimiento ya es de otro día
        writeMark(personId, item.id, base, { ...cur, skip: false, movementId: m.id });
        return true;
    }
    // ---- «Registro rápido» (2026-12-31): lo proyectado que sigue abierto, para no anotarlo dos veces ----
    const categoryOf = (cfg, item) => { const cls = cfg.classes.find((c) => c.id === item.classId); return pj.movementCategory(item.dir, cls, cls && cfg.dists.find((d) => d.id === cls.dist)); };
    // El día proyectado que se quiere anotar, si sigue abierto: con qué categoría y nombre queda (lo mismo que «Ya pasó»)
    function planTarget(personId, kind, plan) {
        const item = getPlan(personId, Number(plan && plan.id) || 0);
        const base = String((plan && plan.base) || '');
        if (!item || item.dir !== dirOf(kind) || !hasDay(item, base) || markOf(personId, item.id, base).movementId) return null;
        return { category: categoryOf(getConfig(personId), item), name: item.name };
    }
    // Pendientes de la proyección: los de este mes y los que caen a 7 días (aunque sean del mes de junto)
    function openDays(personId, today) {
        const month = today.slice(0, 7); const cfg = getConfig(personId); const first = firstMonth(personId, today);
        const near = (date) => Math.abs(pj.daysBetween(today, date)) <= 7;
        const months = new Set([month, pj.addDays(today, -7).slice(0, 7), pj.addDays(today, 7).slice(0, 7)]);
        const out = [];
        for (const m of months) {
            if (m < first) continue;
            for (const e of planMonth(personId, m, today).entries) {
                if (e.src !== 'item' || e.done || e.skipped || !(e.mineCents > 0) || (m !== month && !near(e.date))) continue;
                const item = getPlan(personId, e.id); if (!item) continue;
                out.push({ id: e.id, base: e.base, dir: e.dir, name: e.name, cents: e.mineCents, date: e.date, cat: categoryOf(cfg, item) });
            }
        }
        const far = (x) => Math.abs(pj.daysBetween(today, x.date)); // primero lo más cercano a hoy: es lo que más probablemente se esté anotando
        return out.sort((a, b) => far(a) - far(b) || a.date.localeCompare(b.date) || a.id - b.id);
    }
    // si lo anotado deja de ser ese ingreso (se volvió gasto o se pasó a un negocio), su día vuelve a quedar pendiente
    function unlinkMovement(personId, movementId) {
        db.prepare('UPDATE ec_fin_proj_marks SET movement_id = 0 WHERE movement_id = ? AND person_id = ?').run(movementId, pid(personId));
    }
    // Un mes: cada cosa proyectada que entra, y cada ingreso de su libro Personal. «Recibido» de un mes = lo de sus días proyectados (aunque
    // haya caído en otro mes) más lo que entró ese mes sin estar proyectado. Se usa la misma cuenta que en «Mis movimientos».
    function incomeOfMonth(personId, month, today) {
        const who = pid(personId);
        const cfg = getConfig(personId);
        const classOf = new Map(cfg.classes.map((c) => [c.id, c]));
        const marks = marksOf(personId);
        const linked = new Map(); // movimiento → renglón proyectado de ESTE mes
        const planned = [];
        for (const e of planMonth(personId, month, today).entries) {
            if (e.dir !== 'in' || e.skipped || !(e.mineCents > 0)) continue;
            planned.push({ key: e.key, src: e.src, id: e.id, base: e.base, date: e.date, name: e.name, cents: e.mineCents, done: !!e.done, late: !!e.late, cat: e.src === 'item' ? pj.movementCategory('in', classOf.get(e.classId)) : '' });
            if (e.src === 'item') { const mark = marks.get(`${e.id}|${e.base}`); if (mark && mark.movementId) linked.set(mark.movementId, e.key); }
            else if (e.src === 'tanda') db.prepare("SELECT movement_id AS id FROM ec_fin_tanda_events WHERE tanda_id = ? AND person_id = ? AND kind = 'get'").all(e.id, who).forEach((r) => linked.set(r.id, e.key));
        }
        // lo que le debían (con fecha) y ya cobró este mes: también estaba proyectado
        const got = db.prepare(`SELECT i.id, i.name, i.due_on AS due, m.id AS movement, m.amount_cents AS cents FROM ec_fin_item_events e
            JOIN ec_fin_items i ON i.id = e.item_id JOIN ec_fin_movements m ON m.id = e.movement_id
            WHERE e.person_id = ? AND e.role = 'collect' AND i.kind = 'loan_out' AND m.book_id = 0 AND substr(m.occurred_on, 1, 7) = ? AND i.due_on <> '' AND substr(i.due_on, 1, 7) <= ?`).all(who, month, month);
        for (const r of got) {
            const key = `o${r.id}:${r.movement}`;
            planned.push({ key, src: 'owed', id: r.id, base: r.due, date: r.due, name: r.name, cents: r.cents, done: true, late: false, cat: '' });
            linked.set(r.movement, key);
        }
        // los que son de un día proyectado de OTRO mes no se cuentan aquí
        const elsewhere = new Set();
        marks.forEach((mark) => { if (mark.movementId && !linked.has(mark.movementId)) elsewhere.add(mark.movementId); });
        db.prepare("SELECT movement_id AS id FROM ec_fin_tanda_events WHERE person_id = ? AND kind = 'get'").all(who).forEach((r) => { if (!linked.has(r.id)) elsewhere.add(r.id); });
        const out = ef.NOT_FLOW_CATEGORIES;
        const cols = 'id, occurred_on AS date, amount_cents AS cents, category, account, note';
        const flow = `person_id = ? AND space_id IS NULL AND book_id = 0 AND kind = 'income' AND category NOT IN (${out.map(() => '?').join(',')})`;
        const rows = db.prepare(`SELECT ${cols} FROM ec_fin_movements WHERE ${flow} AND substr(occurred_on, 1, 7) = ?`).all(who, ...out, month).filter((r) => !elsewhere.has(r.id));
        const have = new Set(rows.map((r) => r.id));
        for (const id of linked.keys()) if (!have.has(id)) { const r = db.prepare(`SELECT ${cols} FROM ec_fin_movements WHERE ${flow} AND id = ?`).get(who, ...out, id); if (r) rows.push(r); }
        rows.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
        const names = new Map(planned.map((p) => [p.key, p.name]));
        const received = rows.map((r) => ({ ...r, planKey: linked.get(r.id) || '', name: names.get(linked.get(r.id)) || '' }));
        return { planned, received };
    }
    function incomeView(personId, month, today) {
        const planFirst = firstMonth(personId, today);
        const out = ef.NOT_FLOW_CATEGORIES;
        const r = db.prepare(`SELECT MIN(occurred_on) AS a FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND book_id = 0 AND kind = 'income' AND category NOT IN (${out.map(() => '?').join(',')})`).get(pid(personId), ...out);
        const moved = r && r.a ? String(r.a).slice(0, 7) : planFirst;
        const first = moved < planFirst ? moved : planFirst; // desde cuándo hay algo que ver
        // antes de que tuviera su proyección no hay «proyectado» que enseñar: solo lo que entró
        const of = (m) => { const x = incomeOfMonth(personId, m, today); return m < planFirst ? { planned: [], received: x.received.map((y) => ({ ...y, planKey: '', name: '' })) } : x; };
        const view = of(month);
        const sum = (list) => list.reduce((n, x) => n + x.cents, 0);
        const months = []; // los últimos seis, sin pasarse de donde empieza lo que hay
        for (let i = 5; i >= 0; i -= 1) {
            const m = pj.monthShift(month, -i);
            if (i && m < first) continue;
            const x = i ? of(m) : view;
            months.push({ month: m, plannedCents: sum(x.planned), receivedCents: sum(x.received) });
        }
        return { month, first, planFirst, ...view, months };
    }

    // ---- «Anotar › Gasto» (2026-12-31): lo proyectado contra lo que ya se gastó, igual que el ingreso ----
    // El pago de una tarjeta NO suma: lo que se compró con ella ya cuenta como gasto (va aparte, solo para que no se le olvide pagarla)
    const isFix = (type) => type === 'fixed' || type === 'partial';
    function expenseOfMonth(personId, month, today) {
        const who = pid(personId);
        const cfg = getConfig(personId);
        const marks = marksOf(personId);
        const linked = new Map(); // movimiento → renglón proyectado de ESTE mes
        const planned = [];
        for (const e of planMonth(personId, month, today).entries) {
            if (e.dir !== 'out' || e.skipped || !(e.mineCents > 0)) continue;
            planned.push({ key: e.key, src: e.src, id: e.id, base: e.base, date: e.date, name: e.name, cents: e.mineCents, done: !!e.done, late: !!e.late, fix: isFix(e.type), noSum: e.src === 'card', cat: e.src === 'item' ? categoryOf(cfg, e) : '' });
            if (e.src === 'item') { const mark = marks.get(`${e.id}|${e.base}`); if (mark && mark.movementId) linked.set(mark.movementId, e.key); }
            else if (e.src === 'tanda') { const turn = Number(e.key.split(':')[1]); db.prepare("SELECT movement_id AS id FROM ec_fin_tanda_events WHERE tanda_id = ? AND person_id = ? AND kind = 'put' AND turn = ?").all(e.id, who, turn).forEach((r) => linked.set(r.id, e.key)); }
        }
        // lo que debía (con fecha) y ya abonó este mes: también estaba proyectado
        const paid = db.prepare(`SELECT i.id, i.name, i.due_on AS due, m.id AS movement, m.amount_cents AS cents FROM ec_fin_item_events e
            JOIN ec_fin_items i ON i.id = e.item_id JOIN ec_fin_movements m ON m.id = e.movement_id
            WHERE e.person_id = ? AND e.role = 'pay' AND i.kind NOT IN ('loan_out', 'invest') AND m.book_id = 0 AND substr(m.occurred_on, 1, 7) = ? AND i.due_on <> '' AND substr(i.due_on, 1, 7) <= ?`).all(who, month, month);
        for (const r of paid) {
            const key = `o${r.id}:${r.movement}`;
            planned.push({ key, src: 'debt', id: r.id, base: r.due, date: r.due, name: r.name, cents: r.cents, done: true, late: false, fix: true, noSum: false, cat: '' });
            linked.set(r.movement, key);
        }
        // los que son de un día proyectado de OTRO mes no se cuentan aquí
        const elsewhere = new Set();
        marks.forEach((mark) => { if (mark.movementId && !linked.has(mark.movementId)) elsewhere.add(mark.movementId); });
        db.prepare("SELECT movement_id AS id FROM ec_fin_tanda_events WHERE person_id = ? AND kind = 'put'").all(who).forEach((r) => { if (!linked.has(r.id)) elsewhere.add(r.id); });
        const out = ef.NOT_FLOW_CATEGORIES;
        const cols = 'id, occurred_on AS date, amount_cents AS cents, category, account, card_id AS card, note';
        const flow = `person_id = ? AND space_id IS NULL AND book_id = 0 AND kind = 'expense' AND category NOT IN (${out.map(() => '?').join(',')})`;
        const rows = db.prepare(`SELECT ${cols} FROM ec_fin_movements WHERE ${flow} AND substr(occurred_on, 1, 7) = ?`).all(who, ...out, month).filter((r) => !elsewhere.has(r.id));
        const have = new Set(rows.map((r) => r.id));
        for (const id of linked.keys()) if (!have.has(id)) { const r = db.prepare(`SELECT ${cols} FROM ec_fin_movements WHERE ${flow} AND id = ?`).get(who, ...out, id); if (r) rows.push(r); }
        rows.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
        const byKey = new Map(planned.map((p) => [p.key, p]));
        const spent = rows.map((r) => { const p = byKey.get(linked.get(r.id)); return { ...r, planKey: p ? p.key : '', name: p ? p.name : '', fix: p ? p.fix : false }; });
        return { planned, spent };
    }
    function expenseView(personId, month, today) {
        const planFirst = firstMonth(personId, today);
        const out = ef.NOT_FLOW_CATEGORIES;
        const r = db.prepare(`SELECT MIN(occurred_on) AS a FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND book_id = 0 AND kind = 'expense' AND category NOT IN (${out.map(() => '?').join(',')})`).get(pid(personId), ...out);
        const moved = r && r.a ? String(r.a).slice(0, 7) : planFirst;
        const first = moved < planFirst ? moved : planFirst;
        // antes de que tuviera su proyección no hay «proyectado» que enseñar: solo lo que salió
        const of = (m) => { const x = expenseOfMonth(personId, m, today); return m < planFirst ? { planned: [], spent: x.spent.map((y) => ({ ...y, planKey: '', name: '', fix: false })) } : x; };
        const view = of(month);
        const sum = (list) => list.reduce((n, x) => n + (x.noSum ? 0 : x.cents), 0);
        const months = [];
        for (let i = 5; i >= 0; i -= 1) {
            const m = pj.monthShift(month, -i);
            if (i && m < first) continue;
            const x = i ? of(m) : view;
            months.push({ month: m, plannedCents: sum(x.planned), spentCents: sum(x.spent) });
        }
        return { month, first, planFirst, ...view, months };
    }

    // ---- para Mis movimientos y para borrar ----
    // Los movimientos que vienen de una tanda (o de «Ya pasó» como ahorro) se cambian donde se anotaron, no con «Editar»
    function movementMarks(ids) {
        const out = new Map(); if (!ids.length) return out;
        const holes = ids.map(() => '?').join(',');
        db.prepare(`SELECT e.movement_id, t.id, t.name FROM ec_fin_tanda_events e JOIN ec_fin_tandas t ON t.id = e.tanda_id WHERE e.movement_id IN (${holes})`).all(...ids).forEach((r) => out.set(r.movement_id, { id: r.id, name: r.name, kind: 'tanda' }));
        db.prepare(`SELECT k.movement_id, i.id, i.name FROM ec_fin_proj_marks k JOIN ec_fin_proj_items i ON i.id = k.item_id JOIN ec_fin_movements m ON m.id = k.movement_id AND m.category = 'invest' WHERE k.movement_id IN (${holes})`).all(...ids).forEach((r) => out.set(r.movement_id, { id: r.id, name: r.name, kind: 'proj' }));
        return out;
    }
    function dropMovement(personId, movementId) {
        db.prepare('DELETE FROM ec_fin_tanda_events WHERE movement_id = ? AND person_id = ?').run(movementId, pid(personId));
        db.prepare('UPDATE ec_fin_proj_marks SET movement_id = 0 WHERE movement_id = ? AND person_id = ?').run(movementId, pid(personId));
    }
    const count = (personId) => db.prepare('SELECT (SELECT COUNT(*) FROM ec_fin_proj_items WHERE person_id = ?) + (SELECT COUNT(*) FROM ec_fin_tandas WHERE person_id = ?) + (SELECT COUNT(*) FROM ec_fin_proj_cfg WHERE person_id = ?) AS n').get(pid(personId), pid(personId), pid(personId)).n;
    function deleteAll(personId) {
        for (const table of ['ec_fin_tanda_events', 'ec_fin_tandas', 'ec_fin_proj_valid', 'ec_fin_proj_marks', 'ec_fin_proj_items', 'ec_fin_proj_cfg', 'ec_fin_proj_ready']) db.prepare(`DELETE FROM ${table} WHERE person_id = ?`).run(pid(personId));
    }

    return { planState, markReady, planMonth, linkPlan, planTarget, openDays, unlinkMovement, incomeView, expenseView, getConfig, saveConfig, setOpening, listPlan, getPlan, createPlan, updatePlan, deletePlan, setDay, markDone, undoDone, moveDay, listTandas, getTanda, createTanda, deleteTanda, tandaEvent, monthView, movementMarks, dropMovement, count, deleteAll, setMonth, validOf, validate, firstMonth, shotOf };
};
