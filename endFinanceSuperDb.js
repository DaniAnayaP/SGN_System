'use strict';
// ---------------------------------------------------------------------------
// «Mi súper» de Finanzas personales (Daniel, 2027-01-01): el menú de la semana, la lista para la tienda, «lo de siempre», los platillos propios y los precios que la persona ha pagado.
// Es UN documento por persona (ec_fin_super). Todo es de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lo lee; se borra con sus datos de Finanzas y con su cuenta.
// El documento se rehace aquí campo por campo (nada que no se conozca se guarda) y cada parte trae la hora en que cambió: al juntar dos teléfonos (o lo hecho sin internet) gana lo más nuevo de cada parte.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const PARTS = ['setup', 'week', 'own', 'base', 'list', 'done'];
const MEALS = ['b', 'l', 'd'];
const UNITS = ['g', 'ml', 'pz'];
const MAX_OWN = 40; const MAX_ING = 15; const MAX_BASE = 40; const MAX_LIST = 200; const MAX_PRICES = 400; const MAX_CENTS = 100000000;

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const text = (v, max) => {
    if (typeof v !== 'string' || ef.looksLikeCardNumber(v)) return '';
    return Array.from(v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
};
const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,24}$/.test(v) ? v : '');
const keyOf = (v) => { const s = typeof v === 'string' ? v : ''; return s && s.length <= 60 && /^[\p{L}\p{N} _:.'()/&-]+$/u.test(s) && !ef.looksLikeCardNumber(s) ? s : ''; };
const cents = (v) => (Number.isInteger(v) && v >= 0 && v <= MAX_CENTS ? v : null);
const qty = (v) => (Number.isFinite(v) && v > 0 && v <= 1000000 ? Math.round(v * 1000) / 1000 : 1);
const date = (v) => (typeof v === 'string' && /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? v : '');
const subset = (v, all) => all.filter((x) => Array.isArray(v) && v.includes(x));
const one = (v, all) => (all.includes(v) ? v : '');
const meals = (v) => subset(v, MEALS);

function cleanSetup(v) {
    const s = obj(v);
    return { people: one(s.people, ['1', '2', '34', '5']), days: subset(s.days, [0, 1, 2, 3, 4, 5, 6]), meals: meals(s.meals), care: one(s.care, ['save', 'quick', 'vary']) };
}
function cleanWeek(v) {
    if (!v || typeof v !== 'object') return null;
    const seen = new Set(); const plan = [];
    for (const raw of arr(v.plan, 21)) {
        const p = obj(raw); const d = Number(p.d);
        if (!Number.isInteger(d) || d < 0 || d > 6 || !MEALS.includes(p.m) || !id(p.dish) || seen.has(`${d}${p.m}`)) continue;
        seen.add(`${d}${p.m}`); plan.push({ d, m: p.m, dish: p.dish });
    }
    return plan.length ? { plan } : null;
}
function cleanOwn(v) {
    const seen = new Set(); const out = [];
    for (const raw of arr(v, MAX_OWN)) {
        const d = obj(raw); const name = text(d.name, 60); const key = id(d.id);
        if (!name || !key.startsWith('u_') || seen.has(key)) continue;
        seen.add(key);
        out.push({ id: key, name, meals: meals(d.meals), ing: arr(d.ing, MAX_ING).map((x) => text(x, 40)).filter(Boolean) });
    }
    return out;
}
function cleanBase(v) {
    const seen = new Set(); const out = [];
    for (const raw of arr(v, MAX_BASE)) {
        const name = text(obj(raw).name, 40); const k = name.toLowerCase();
        if (name && !seen.has(k)) { seen.add(k); out.push({ name }); }
    }
    return out;
}
function cleanList(v) {
    if (!Array.isArray(v)) return null;
    const seen = new Set(); const out = [];
    for (const raw of arr(v, MAX_LIST)) {
        const it = obj(raw); const k = keyOf(it.k); const name = text(it.name, 40);
        if (!k || !name || seen.has(k)) continue;
        seen.add(k);
        out.push({ k, name, q: qty(it.q), unit: one(it.unit, UNITS) || 'pz', want: it.want === true, st: one(it.st, ['cart', 'home', 'drop']), cents: cents(it.cents), src: one(it.src, ['menu', 'base', 'extra']) || 'extra' });
    }
    return out.length ? out : null;
}
function cleanDone(v) {
    if (!v || typeof v !== 'object') return null;
    const when = date(v.date); const amount = cents(v.cents);
    return when && amount !== null ? { date: when, cents: amount } : null;
}
const CLEAN = { setup: cleanSetup, week: cleanWeek, own: cleanOwn, base: cleanBase, list: cleanList, done: cleanDone };
function cleanPrices(v, limit) {
    const out = [];
    for (const [k, raw] of Object.entries(obj(v))) {
        const p = obj(raw); const key = keyOf(k); const c = Number(p.c); const at = Number(p.at);
        if (!key || !UNITS.includes(p.u) || !Number.isFinite(c) || c <= 0 || c > MAX_CENTS) continue;
        out.push([key, { c: Math.round(c * 10000) / 10000, u: p.u, at: Number.isFinite(at) && at > 0 ? Math.min(at, limit) : 0 }]);
    }
    return Object.fromEntries(out.sort((a, b) => b[1].at - a[1].at).slice(0, MAX_PRICES));
}
// `now` = la hora del servidor: un teléfono con la hora adelantada no se queda ganando para siempre
function clean(input, now = Date.now()) {
    const b = obj(input); const t = obj(b.t); const limit = now + 60000;
    const out = { v: 1, t: {} };
    for (const part of PARTS) {
        out[part] = CLEAN[part](b[part]);
        const at = Number(t[part]);
        out.t[part] = Number.isFinite(at) && at > 0 ? Math.min(at, limit) : 0;
    }
    out.prices = cleanPrices(b.prices, limit);
    return out;
}
function merge(stored, incoming) {
    const out = { v: 1, t: {} };
    for (const part of PARTS) {
        const take = incoming.t[part] > stored.t[part] ? incoming : stored;
        out[part] = take[part]; out.t[part] = take.t[part];
    }
    const prices = { ...stored.prices };
    for (const [k, p] of Object.entries(incoming.prices)) if (!prices[k] || p.at >= prices[k].at) prices[k] = p;
    out.prices = cleanPrices(prices, Number.MAX_SAFE_INTEGER);
    return out;
}

module.exports = function createEndFinanceSuperDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_super (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            data       TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
    `);
    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
    function get(personId) {
        const r = db.prepare('SELECT data FROM ec_fin_super WHERE person_id = ?').get(pid(personId));
        if (!r) return clean({});
        try { return clean(JSON.parse(r.data)); } catch { return clean({}); }
    }
    const save = db.transaction((personId, input) => {
        const state = merge(get(personId), clean(input));
        db.prepare('INSERT INTO ec_fin_super (person_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(pid(personId), JSON.stringify(state), nowIso());
        return state;
    });
    const count = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_super WHERE person_id = ?').get(pid(personId)).n;
    const deleteAll = (personId) => { db.prepare('DELETE FROM ec_fin_super WHERE person_id = ?').run(pid(personId)); };
    return { get, save, count, deleteAll };
};
module.exports.clean = clean;
module.exports.merge = merge;
