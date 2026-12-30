// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28: «Mi reparto y clasificaciones», «Proyección del mes» (con quién paga cada cosa) y «Tandas».
// Aquí solo hay funciones puras (sin base de datos): revisar lo que llega, calcular las fechas, el saldo corrido y el calendario de una tanda.
// Dinero en centavos enteros. Fechas 'AAAA-MM-DD' de calendario (sin horas). Nada se conecta a un banco ni guarda números de tarjeta o de cuenta.
// Las tablas están en endFinanceProjDb.js y las rutas en endFinanceProjRoutes.js.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const { officialDays } = require('./endChecadorPlan'); // descansos obligatorios (art. 74 de la LFT), los mismos del checador

const TYPES = ['fixed', 'variable', 'partial', 'occasional', 'once']; // partial = fijo que termina (tanda, carro), 2026-12-30
const FREQS = ['month', 'fortnight', 'week', 'biweek', 'days', 'bymonth', 'nth', 'year', 'once', 'bimonth', 'quarter', 'half']; // cada 2, 3 y 6 meses
const EVERY_N = { bimonth: 2, quarter: 3, half: 6 };
const ADJUST = ['prev', 'same', 'next'];   // si cae en fin de semana o festivo: un día hábil antes · se queda · el siguiente hábil
const WHO = ['me', 'other', 'both'];
const BASES = ['need', 'want', 'save', 'invest']; // las cuatro de «Mi reparto»: cada distribución propia cuenta dentro de una
const TANDA_FREQS = ['week', 'fortnight', 'month'];
const MAX_ITEMS = 80; const MAX_DISTS = 12; const MAX_CLASSES = 100; const MAX_TANDAS = 12; const MAX_TURNS = 60;
const NAME_MAX = 40; const CLASS_NAME_MAX = 30; const DIST_NAME_MAX = 24; const PARTNER_MAX = 24; const AHEAD_MONTHS = 12;

// Las clasificaciones sugeridas. `key` = su nombre lo pone la pantalla en el idioma de la persona (si la persona le pone otro, se guarda); `cat` = con qué categoría se anota en Mis movimientos
const SUGGESTED = [
    ['s_rent', 'rent', 'need', 'home'], ['s_util', 'utilities', 'need', 'home'], ['s_phone', 'phone', 'need', 'home'], ['s_food', 'food', 'need', 'food'],
    ['s_trans', 'transport', 'need', 'transport'], ['s_health', 'health', 'need', 'health'], ['s_school', 'school', 'need', 'education'], ['s_insur', 'insurance', 'need', 'other_exp'],
    ['s_eatout', 'eatout', 'want', 'eating_out'], ['s_fun', 'fun', 'want', 'fun'], ['s_clothes', 'clothes', 'want', 'clothes'], ['s_subs', 'subs', 'want', 'fun'],
    ['s_rainy', 'rainy', 'save', ''], ['s_goals', 'goals', 'save', ''],
    ['s_debts', 'debts', 'invest', 'other_exp'], ['s_invest', 'invest', 'invest', ''],
].map(([id, key, dist, cat]) => ({ id, key, name: '', dist, dir: 'out', cat }));
const SUGGESTED_IN = [['s_salary', 'salary', 'salary'], ['s_extra', 'extra', 'extra'], ['s_rentin', 'rentin', 'other_inc'], ['s_otherin', 'otherin', 'other_inc']]
    .map(([id, key, cat]) => ({ id, key, name: '', dist: '', dir: 'in', cat }));

// La plantilla (Daniel, 2026-12-29: «nuestro planteamiento es el que te pasé en el Excel»): 7 partes con su porcentaje y sus clasificaciones.
// Quien no ha guardado nada la ve como sugerencia y la cambia o le agrega lo que quiera. Las de arriba (SUGGESTED) se quedan para lo que ya estaba anotado con ellas.
const TEMPLATE_DISTS = [['need', 'need', 50], ['save', 'save', 8], ['dev', 'want', 15], ['want', 'want', 5], ['invest', 'invest', 7], ['give', 'want', 5], ['care', 'want', 10]]
    .map(([id, base, pct]) => ({ id, base, name: '', pct, tpl: true }));
const TPL_IDS = TEMPLATE_DISTS.map((d) => d.id);
const TEMPLATE = [
    ['need', [['t_serv', 'home'], ['t_food', 'food'], ['t_super', 'food'], ['t_trans', 'transport'], ['t_fuel', 'transport'], ['t_laundry', 'home'], ['t_phone', 'home']]],
    ['save', [['t_emerg', ''], ['t_house', ''], ['t_car', ''], ['t_trip', '']]],
    ['dev', [['t_edu', 'education'], ['t_books', 'education'], ['t_body', 'health'], ['t_skills', 'education'], ['t_tools', 'other_exp']]],
    ['want', [['t_ent', 'fun'], ['t_vac', 'fun'], ['t_events', 'fun'], ['t_activ', 'fun'], ['t_hobby', 'fun'], ['t_subsent', 'fun'], ['t_date', 'fun'], ['t_social', 'fun'], ['t_gastro', 'eating_out'], ['t_party', 'fun'], ['t_culture', 'fun'], ['t_shop', 'other_exp']]],
    ['invest', [['t_ownbiz', ''], ['t_thirdbiz', ''], ['t_fininv', '']]],
    ['give', [['t_tips', 'other_exp'], ['t_help', 'other_exp'], ['t_charity', 'other_exp']]],
    ['care', [['t_face', 'clothes'], ['t_bodyc', 'clothes'], ['t_hair', 'clothes'], ['t_beauty', 'clothes'], ['t_makeup', 'clothes'], ['t_dress', 'clothes'], ['t_acc', 'clothes'], ['t_perf', 'clothes'], ['t_wellf', 'health'], ['t_welle', 'health'], ['t_aesth', 'health']]],
].flatMap(([dist, list]) => list.map(([id, cat]) => ({ id, key: id, name: '', dist, dir: 'out', cat })));

// ---- fechas ----
const parts = (date) => String(date).split('-').map(Number);
const ymd = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
const addDays = (date, n) => { const [y, m, d] = parts(date); return ymd(y, m, d + n); };
const dowOf = (date) => { const [y, m, d] = parts(date); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const lastDayOf = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const onDay = (y, m, day) => ymd(y, m, Math.min(day, lastDayOf(y, m)));   // el 31 = el último día de ese mes
const monthShift = (month, delta) => { const [y, m] = parts(month); return ymd(y, m + delta, 1).slice(0, 7); };
const isDate = (t) => typeof t === 'string' && /^(19|20)\d{2}-\d{2}-\d{2}$/.test(t) && ymd(...parts(t)) === t;
const isMonth = (t) => typeof t === 'string' && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(t);
const monthIndex = (y, m) => y * 12 + m - 1;   // para «cada 2 meses»: los meses pares o nones contados de corrido

const holidayCache = new Map();
const holidaysOf = (year) => { if (!holidayCache.has(year)) holidayCache.set(year, new Set(officialDays(year))); return holidayCache.get(year); };
const holidaysAround = (month) => { const y = Number(month.slice(0, 4)); return [y - 1, y, y + 1].flatMap((n) => Array.from(holidaysOf(String(n)))); };   // la pantalla los usa para la vista previa
const isOff = (date) => { const w = dowOf(date); return w === 0 || w === 6 || holidaysOf(date.slice(0, 4)).has(date); };
function adjustDate(date, mode) {
    if (mode === 'same') return date;
    let d = date; const step = mode === 'next' ? 1 : -1;
    for (let i = 0; i < 15 && isOff(d); i += 1) d = addDays(d, step);
    return d;
}
// El n-ésimo (1 a 4) o el último (-1) «viernes» (weekday 0 = domingo) de un mes
function nthOfMonth(y, m, nth, weekday) {
    if (nth === -1) { let d = onDay(y, m, 31); while (dowOf(d) !== weekday) d = addDays(d, -1); return d; }
    let d = ymd(y, m, 1); while (dowOf(d) !== weekday) d = addDays(d, 1);
    return addDays(d, 7 * (nth - 1));
}

// Las fechas «de calendario» (sin recorrer) de una partida entre `from` y `to`
function occurrences(item, from, to) {
    const rule = item.rule || {};
    const lo = item.start && item.start > from ? item.start : from;
    const hi = item.end && item.end < to ? item.end : to;
    const out = new Set();
    if (lo > hi) return [];
    const add = (d) => { if (d >= lo && d <= hi) out.add(d); };
    if (item.freq === 'once') add(rule.date);
    else if (EVERY_N[item.freq]) {
        let [y, m] = parts(lo); const [hy, hm] = parts(hi);
        while (y < hy || (y === hy && m <= hm)) {
            if (monthIndex(y, m) % EVERY_N[item.freq] === rule.parity) add(onDay(y, m, rule.day));
            m += 1; if (m > 12) { m = 1; y += 1; }
        }
    }
    else if (item.freq === 'week') { let d = lo; while (dowOf(d) !== rule.weekday) d = addDays(d, 1); for (; d <= hi; d = addDays(d, 7)) add(d); }
    else if (item.freq === 'biweek') {
        if (!item.start) return [];
        let d = item.start; if (d < lo) d = addDays(d, Math.ceil(daysBetween(d, lo) / 14) * 14);
        for (; d <= hi; d = addDays(d, 14)) add(d);
    } else {
        let [y, m] = parts(lo); const [hy, hm] = parts(hi);
        while (y < hy || (y === hy && m <= hm)) {
            if (item.freq === 'month') add(onDay(y, m, rule.day));
            else if (item.freq === 'fortnight' || item.freq === 'days') (rule.days || []).forEach((day) => add(onDay(y, m, day)));
            else if (item.freq === 'bymonth') { const day = (rule.months || [])[m - 1]; if (day) add(onDay(y, m, day)); }
            else if (item.freq === 'nth') add(nthOfMonth(y, m, rule.nth, rule.weekday));
            else if (item.freq === 'year' && m === rule.month) add(onDay(y, m, rule.day));
            m += 1; if (m > 12) { m = 1; y += 1; }
        }
    }
    return Array.from(out).sort();
}
// Las que CAEN en ese mes ya recorridas: un sueldo del día 1 que se adelanta cuenta en el mes anterior.
// Si la persona movió un pago (marks.movedOn, a lo más MOVE_MAX días de su fecha), manda el día que puso
const MOVE_MAX = 10;
function monthDates(item, month, marks) {
    const [y, m] = parts(month);
    return occurrences(item, addDays(`${month}-01`, -MOVE_MAX), addDays(onDay(y, m, 31), MOVE_MAX))
        .map((base) => {
            const was = adjustDate(base, item.adjust);
            const mark = marks && marks.get(`${item.id}|${base}`);
            return { base, was, date: (mark && mark.movedOn) || was };
        })
        .filter((x) => x.date.slice(0, 7) === month);
}

// ---- «todos los meses»: la regla nueva cuando un pago se cambia de día para siempre ----
const MOVE_ALL = ['month', 'fortnight', 'week', 'biweek', 'bimonth', 'quarter', 'half', 'once'];   // los ritmos donde «ese día» se entiende para los que siguen
const sameSlot = (base, day) => { const [y, m] = parts(base); return onDay(y, m, day) === base; };
// Devuelve { rule, start, end, rebase(baseVieja) } o { code }. `base` es la del pago que se movió y `date` el día que quedó
function moveRule(item, base, date) {
    if (!MOVE_ALL.includes(item.freq)) return { code: 'PJ_MOVE' };
    const rule = { ...item.rule };
    const day = parts(date)[2]; const delta = daysBetween(base, date);
    // con día del mes: el pago que antes era el de `b` es ahora el del mes donde cae `b` recorrido (del 1 al 31: el de enero pasa a diciembre)
    const onMonth = (b, d) => { const [y, m] = parts(addDays(b, delta)); return onDay(y, m, d); };
    let rebase = (b) => b;
    if (item.freq === 'month') { rule.day = day; rebase = (b) => onMonth(b, day); }
    else if (EVERY_N[item.freq]) { const [y, m] = parts(date); rule.day = day; rule.parity = monthIndex(y, m) % EVERY_N[item.freq]; rebase = (b) => onMonth(b, day); }
    else if (item.freq === 'fortnight') {
        const old = (rule.days || []).find((d) => sameSlot(base, d));
        const other = (rule.days || []).find((d) => d !== old);
        if (old === undefined || day === other) return { code: 'PJ_DAY' };
        rule.days = [other, day].sort((a, b) => a - b);
        rebase = (b) => (sameSlot(b, old) ? onMonth(b, day) : b);
    } else if (item.freq === 'week') { rule.weekday = dowOf(date); rebase = (b) => addDays(b, delta); }
    else if (item.freq === 'biweek') rebase = (b) => addDays(b, delta);
    else { rule.date = date; rebase = () => date; }
    const start = item.freq === 'biweek' ? addDays(item.start, delta) : item.start && item.start > date ? date : item.start;
    const end = item.end && item.end < date ? date : item.end;
    if (rule.past) rule.past = rule.past.map((p) => ({ ...p, to: rebase(p.to) })); // desde qué pago cambió el monto se recorre igual
    return { rule, start, end, rebase };
}

// Quién paga (o recibe): lo mío y lo de la otra persona, sin perder un centavo
function shareOf(cents, who, pct) {
    const mine = who === 'other' ? 0 : who === 'both' ? Math.round(cents * pct / 100) : cents;
    return { mineCents: mine, otherCents: cents - mine };
}

// ---- el monto puede cambiar sin tocar lo que ya pasó (Daniel, 2026-12-30: «ya se queda así») ----
// rule.past = [{ to, cents }] en orden: lo que caía ANTES de `to` era de `cents`; desde ahí manda el monto de la partida
function amountAt(item, base) {
    const hit = ((item.rule && item.rule.past) || []).find((p) => base < p.to);
    return hit ? hit.cents : item.amountCents;
}
// El historial nuevo cuando, desde el pago `from`, la partida pasa a otro monto (`current` = el que tenía)
function pastWith(past, from, current) {
    const kept = past.filter((p) => p.to <= from);
    const last = kept.length ? kept[kept.length - 1].to : '';
    if (last < from) { const next = past.find((p) => p.to > last); kept.push({ to: from, cents: next ? next.cents : current }); }
    return kept.slice(-24);
}

// ---- el mes proyectado ----
// items = partidas; marks = Map «id|fecha» → { amountCents, skip, movementId }; extra = renglones automáticos ya armados (tanda, tarjeta, deudas)
// since = el día en que anotó «con cuánto empiezo», si fue dentro del mes: lo de antes ya venía dentro de esa cifra y no se vuelve a sumar
function buildMonth({ month, items, marks = new Map(), extra = [], openingCents = 0, since = '' }) {
    const entries = [];
    for (const item of items) {
        for (const { base, was, date } of monthDates(item, month, marks)) {
            const mark = marks.get(`${item.id}|${base}`) || {};
            const changed = mark.amountCents !== null && mark.amountCents !== undefined;
            const planCents = amountAt(item, base);
            const amountCents = changed ? mark.amountCents : planCents;
            entries.push({
                key: `i${item.id}:${base}`, src: 'item', id: item.id, base, date, dir: item.dir, name: item.name, type: item.type, classId: item.classId || '', amountCents, planCents,
                estimate: item.type === 'variable' && !changed, changed, moved: was !== base, was, shifted: date !== was, account: item.account || '', who: item.who, pct: item.pct, ...shareOf(amountCents, item.who, item.pct),
                done: !!mark.movementId, skipped: !!mark.skip,
            });
        }
    }
    for (const e of extra) entries.push({ type: 'fixed', classId: '', estimate: false, changed: false, moved: e.date !== e.base, who: 'me', pct: 100, done: false, skipped: false, ...e, ...shareOf(e.amountCents, 'me', 100) });
    // dentro de un mismo día primero entra y luego sale: el saldo no se ve en negativo por el puro orden
    entries.sort((a, b) => a.date.localeCompare(b.date) || (a.dir === b.dir ? 0 : a.dir === 'in' ? -1 : 1) || a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
    const totals = { inCents: 0, outCents: 0, otherInCents: 0, otherOutCents: 0, bothCents: 0 };
    let balance = openingCents; let short = null; const byClass = {}; let shared = false;
    const tally = { since, inCents: 0, outCents: 0 }; // la cuenta «inicias · entra · sale · cierras»
    for (const e of entries) {
        if (e.who !== 'me') shared = true;
        const counts = !since || e.date >= since;
        if (!e.skipped) {
            const inn = e.dir === 'in';
            totals[inn ? 'inCents' : 'outCents'] += e.mineCents;
            totals[inn ? 'otherInCents' : 'otherOutCents'] += e.otherCents;
            if (!inn && e.who === 'both') totals.bothCents += e.amountCents;
            if (!inn) byClass[e.classId] = (byClass[e.classId] || 0) + e.mineCents;
            if (counts) { tally[inn ? 'inCents' : 'outCents'] += e.mineCents; balance += inn ? e.mineCents : -e.mineCents; }
        }
        e.balanceCents = counts ? balance : null;
        if (counts && balance < 0 && !short) short = { date: e.date, cents: -balance };
    }
    return { month, entries, openingCents, closingCents: balance, totals, tally, short, shared, byClass };
}

// ---- validar el mes que viene (Daniel, 2026-12-29: «las proyecciones son casi iguales siempre, debe tener la opción de validar en los últimos 3 días») ----
const VALID_DAYS = 3;
function validationWindow(today) {
    const [y, m, d] = parts(today);
    const left = lastDayOf(y, m) - d + 1;   // hoy cuenta: el último día queda 1
    return { open: left <= VALID_DAYS, daysLeft: left, month: monthShift(today.slice(0, 7), 1) };
}
// Lo que se guarda al validar (y con lo que se compara): un renglón por concepto, con lo mío de todo el mes
function monthShot(entries) {
    const items = new Map(); const totals = { inFix: 0, inVar: 0, outFix: 0, outVar: 0 };
    for (const e of entries) {
        if (e.skipped || !e.mineCents) continue;
        const key = `${e.src}:${e.id}`;
        const row = items.get(key) || { key, name: e.name || '', src: e.src, dir: e.dir, cents: 0 };
        row.cents += e.mineCents; items.set(key, row);
        totals[`${e.dir === 'in' ? 'in' : 'out'}${e.type === 'fixed' || e.type === 'partial' ? 'Fix' : 'Var'}`] += e.mineCents;
    }
    return { ...totals, inCents: totals.inFix + totals.inVar, outCents: totals.outFix + totals.outVar, items: Array.from(items.values()) };
}

// ---- clasificación ----
// Lo sugerido, partiendo de «Mi reparto» que la persona ya tenga (no se captura dos veces)
function defaultConfig(split) {
    const names = (split && split.names) || {};
    // si ya había escogido su reparto de cuatro, se respeta (y sus clasificaciones caen en esas cuatro); si no, las 7 partes de la plantilla
    const own = !!(split && split.custom);
    const dists = own ? BASES.map((b) => ({ id: b, base: b, name: names[b] || '', pct: split[b] })) : TEMPLATE_DISTS.map((d) => ({ ...d }));
    const baseOf = Object.fromEntries(TEMPLATE_DISTS.map((d) => [d.id, d.base]));
    const classes = TEMPLATE.map((c) => ({ ...c, dist: own ? baseOf[c.dist] : c.dist }));
    return { dists, classes: classes.concat(SUGGESTED_IN.map((c) => ({ ...c }))), partner: '', opening: {} };
}
const splitFrom = (dists) => Object.fromEntries(BASES.map((b) => [b, dists.filter((d) => d.base === b).reduce((n, d) => n + d.pct, 0)]));
// Si «Mi reparto» cambió desde otro lado (p. ej. se escogió 50-30-20), las distribuciones se acomodan en la misma proporción dentro de cada grupo
function reconcile(cfg, split) {
    const dists = cfg.dists.map((d) => ({ ...d }));
    for (const b of BASES) {
        const group = dists.filter((d) => d.base === b); const have = group.reduce((n, d) => n + d.pct, 0); const want = split[b];
        if (have === want || !group.length) continue;
        const main = group.find((d) => d.id === b) || group[0];
        for (const d of group) d.pct = have ? Math.floor(d.pct * want / have) : 0;
        main.pct += want - group.reduce((n, d) => n + d.pct, 0);
    }
    return { ...cfg, dists };
}

const fail = (code) => ({ code });
const text = (raw, max) => { if (typeof raw !== 'string') return raw === undefined || raw === null ? '' : null; const s = ef.oneLine(raw); return ef.chars(s) > max ? null : s; };
const int = (raw, min, max) => (/^-?\d{1,4}$/.test(String(raw)) && Number(raw) >= min && Number(raw) <= max ? Number(raw) : null);

// Guardar «Mi reparto y clasificaciones» completo: { dists: [...], classes: [...], partner }
function readConfig(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (!Array.isArray(b.dists) || !Array.isArray(b.classes) || b.dists.length > MAX_DISTS || b.classes.length > MAX_CLASSES) return fail('PJ_CONFIG');
    const dists = []; const seen = new Set();
    for (const raw of b.dists) {
        const d = raw && typeof raw === 'object' ? raw : {};
        const id = typeof d.id === 'string' && /^[a-z0-9_]{1,12}$/.test(d.id) ? d.id : '';
        const base = BASES.includes(id) ? id : BASES.includes(d.base) ? d.base : '';
        const name = text(d.name, DIST_NAME_MAX); const pct = int(d.pct, 0, 100);
        const tpl = d.tpl === true && TPL_IDS.includes(id);   // una parte de la plantilla puede ir sin nombre: se lo pone la pantalla en su idioma
        if (!id || !base || seen.has(id)) return fail('PJ_CONFIG');
        if (name === null || (!name && !tpl && !BASES.includes(id))) return fail('PJ_DIST_NAME');
        if (ef.looksLikeCardNumber(name)) return fail('CARD_NUMBER');
        if (pct === null) return fail('PJ_PCT');
        seen.add(id); dists.push(tpl ? { id, base, name, pct, tpl } : { id, base, name, pct });
    }
    if (!BASES.every((id) => seen.has(id))) return fail('PJ_CONFIG');
    if (dists.reduce((n, d) => n + d.pct, 0) !== 100) return fail('PJ_PCT');
    const classes = []; const ids = new Set();
    const known = new Map(SUGGESTED.concat(SUGGESTED_IN, TEMPLATE).map((c) => [c.id, c]));
    for (const raw of b.classes) {
        const c = raw && typeof raw === 'object' ? raw : {};
        const id = typeof c.id === 'string' && /^[a-z0-9_]{1,16}$/.test(c.id) ? c.id : '';
        const dir = c.dir === 'in' ? 'in' : 'out'; const name = text(c.name, CLASS_NAME_MAX); const base = known.get(id);
        if (!id || ids.has(id)) return fail('PJ_CONFIG');
        if (name === null || (!name && !base)) return fail('PJ_CLASS_NAME');
        if (ef.looksLikeCardNumber(name)) return fail('CARD_NUMBER');
        const dist = dir === 'in' ? '' : String(c.dist || '');
        if (dir === 'out' && !seen.has(dist)) return fail('PJ_CONFIG');
        const cats = dir === 'in' ? ef.INCOME_CATEGORIES : ef.EXPENSE_CATEGORIES;
        ids.add(id); classes.push({ id, key: base ? base.key : '', name, dist, dir, cat: cats.includes(c.cat) ? c.cat : '' });
    }
    const partner = text(b.partner, PARTNER_MAX);
    if (partner === null) return fail('PJ_PARTNER');
    if (ef.looksLikeCardNumber(partner)) return fail('CARD_NUMBER');
    return { fields: { dists, classes, partner } };
}

// Una partida de la proyección
function readItem(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (b.dir !== 'in' && b.dir !== 'out') return fail('PJ_DIR');
    const name = text(b.name, NAME_MAX);
    if (!name) return fail('PJ_NAME');
    if (ef.looksLikeCardNumber(name)) return fail('CARD_NUMBER');
    const amountCents = ef.parseAmount(b.amount);
    if (amountCents === null) return fail('AMOUNT');
    if (!TYPES.includes(b.type)) return fail('PJ_TYPE');
    const freq = b.type === 'once' ? 'once' : b.freq;
    if (!FREQS.includes(freq)) return fail('PJ_FREQ');
    const day = (raw) => int(raw, 1, 31);
    let rule = {};
    if (freq === 'month') { const d = day(b.day); if (d === null) return fail('PJ_DAY'); rule = { day: d }; }
    else if (freq === 'fortnight') { const a = day(b.day); const c = day(b.day2); if (a === null || c === null || a === c) return fail('PJ_DAY'); rule = { days: [a, c].sort((x, y) => x - y) }; }
    else if (freq === 'week') { const w = int(b.weekday, 0, 6); if (w === null) return fail('PJ_DAY'); rule = { weekday: w }; }
    else if (freq === 'days') {
        const list = String(b.days || '').split(/[\s,;]+/).filter(Boolean).map(day);
        if (!list.length || list.length > 12 || list.includes(null)) return fail('PJ_DAYS');
        rule = { days: Array.from(new Set(list)).sort((x, y) => x - y) };
    } else if (freq === 'bymonth') {
        if (!Array.isArray(b.months) || b.months.length !== 12) return fail('PJ_MONTHS');
        const list = b.months.map((v) => (v === '' || v === null || v === 0 || v === undefined ? 0 : day(v)));
        if (list.includes(null) || !list.some(Boolean)) return fail('PJ_MONTHS');
        rule = { months: list };
    } else if (freq === 'nth') { const n = int(b.nth, -1, 4); const w = int(b.weekday, 0, 6); if (n === null || n === 0 || w === null) return fail('PJ_DAY'); rule = { nth: n, weekday: w }; }
    else if (freq === 'year') { const m = int(b.month, 1, 12); const d = day(b.day); if (m === null || d === null || d > lastDayOf(2024, m)) return fail('PJ_DAY'); rule = { month: m, day: d }; }
    else if (freq === 'once') { if (!isDate(b.date)) return fail('PJ_DATE'); rule = { date: b.date }; }
    else if (EVERY_N[freq]) { const d = day(b.day); if (d === null) return fail('PJ_DAY'); if (!isMonth(b.first)) return fail('PJ_DATE'); const [y, m] = parts(b.first); rule = { day: d, parity: monthIndex(y, m) % EVERY_N[freq] }; }
    const start = b.start ? b.start : ''; const end = b.end ? b.end : '';
    if ((start && !isDate(start)) || (end && !isDate(end)) || (start && end && end < start)) return fail('PJ_DATE');
    if (freq === 'biweek' && !start) return fail('PJ_START');
    if (b.type === 'partial' && (freq === 'once' || !end)) return fail('PJ_END'); // lo parcial siempre termina
    // cambió el monto de algo que se repite: «solo una vez» (ese pago) o «ya se queda así» (desde ese pago)
    let change = null;
    if (b.change !== undefined && b.change !== null) {
        const c = typeof b.change === 'object' ? b.change : {};
        if (!['once', 'forward'].includes(c.mode) || !isDate(c.base)) return fail('PJ_DATE');
        change = { mode: c.mode, base: c.base };
    }
    const adjust = b.adjust === undefined || b.adjust === '' ? 'prev' : b.adjust;
    if (!ADJUST.includes(adjust)) return fail('PJ_ADJUST');
    const who = b.who === undefined || b.who === '' ? 'me' : b.who;
    if (!WHO.includes(who)) return fail('PJ_WHO');
    const pct = who === 'both' ? int(b.pct === undefined || b.pct === '' ? 50 : b.pct, 0, 100) : who === 'me' ? 100 : 0;
    if (pct === null) return fail('PJ_SHARE');
    const classId = typeof b.classId === 'string' && /^[a-z0-9_]{1,16}$/.test(b.classId) ? b.classId : '';
    // cómo llega o con qué se paga: solo el tipo, nunca un número. Si no viene (versión anterior de la app) se queda como estaba
    const account = b.account === undefined || b.account === null ? null : b.account;
    if (account !== null && account !== '' && !(b.dir === 'in' ? ['cash', 'debit'] : ['cash', 'debit', 'credit']).includes(account)) return fail('ACCOUNT');
    return { fields: { dir: b.dir, name, amountCents, type: b.type, freq, rule, start: freq === 'once' ? '' : start, end: freq === 'once' ? '' : end, adjust, who, pct, classId, account }, change };
}

// Con qué categoría se anota en Mis movimientos lo que se marcó como «Ya pasó»
function movementCategory(dir, cls, dist) {
    if (dir === 'in') return cls && ef.INCOME_CATEGORIES.includes(cls.cat) ? cls.cat : 'other_inc';
    if (cls && ef.EXPENSE_CATEGORIES.includes(cls.cat)) return cls.cat;
    return dist && (dist.base === 'save' || dist.base === 'invest') ? 'invest' : 'other_exp';
}

// ---- tandas ----
function readTanda(input) {
    const b = input && typeof input === 'object' ? input : {};
    const name = text(b.name, NAME_MAX);
    if (!name) return fail('PJ_NAME');
    const note = text(b.note, ef.NOTE_MAX);
    if (note === null) return fail('NOTE');
    if (ef.looksLikeCardNumber(name) || ef.looksLikeCardNumber(note)) return fail('CARD_NUMBER');
    const amountCents = ef.parseAmount(b.amount);
    if (amountCents === null) return fail('AMOUNT');
    if (!TANDA_FREQS.includes(b.freq)) return fail('PJ_FREQ');
    const turns = int(b.turns, 2, MAX_TURNS); const myTurn = int(b.myTurn, 1, MAX_TURNS);
    if (turns === null || myTurn === null || myTurn > turns) return fail('PJ_TURNS');
    if (amountCents * turns > ef.AMOUNT_MAX_CENTS) return fail('AMOUNT');
    if (!isDate(b.start)) return fail('PJ_DATE');
    return { fields: { name, note, amountCents, freq: b.freq, turns, myTurn, start: b.start } };
}
// Las fechas de cada turno: cada 7 días, cada quincena (día 15 y último) o cada mes el mismo día; en fin de semana o festivo, el hábil anterior
function tandaDates(t) {
    const out = []; let d = t.start; const [sy, sm, sd] = parts(t.start);
    for (let k = 0; k < t.turns; k += 1) {
        out.push({ turn: k + 1, base: d, date: adjustDate(d, 'prev') });
        if (t.freq === 'week') d = addDays(t.start, 7 * (k + 1));
        else if (t.freq === 'month') { const [y, m] = parts(monthShift(`${sy}-${String(sm).padStart(2, '0')}`, k + 1)); d = onDay(y, m, sd); }
        else { const [y, m, day] = parts(d); if (day <= 15 && d !== onDay(y, m, 31)) d = onDay(y, m, 31); else { const [ny, nm] = parts(monthShift(d.slice(0, 7), 1)); d = onDay(ny, nm, 15); } }
    }
    return out;
}

module.exports = {
    validationWindow, monthShot, VALID_DAYS,
    TYPES, FREQS, ADJUST, WHO, BASES, TANDA_FREQS, MAX_ITEMS, MAX_DISTS, MAX_CLASSES, MAX_TANDAS, MAX_TURNS, NAME_MAX, CLASS_NAME_MAX, DIST_NAME_MAX, PARTNER_MAX, AHEAD_MONTHS, SUGGESTED, SUGGESTED_IN, TEMPLATE, TEMPLATE_DISTS,
    addDays, dowOf, onDay, monthShift, isDate, isMonth, isOff, holidaysAround, adjustDate, nthOfMonth, occurrences, monthDates, moveRule, MOVE_MAX, daysBetween, shareOf, buildMonth, amountAt, pastWith, EVERY_N,
    defaultConfig, splitFrom, reconcile, readConfig, readItem, movementCategory, readTanda, tandaDates,
};
