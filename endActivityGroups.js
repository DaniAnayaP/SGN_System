'use strict';
// ---------------------------------------------------------------------------
// ACTIVIDAD RECURRENTE en Umbral (App 2) (Daniel, 2026-12-22: «Haz algo con el que podamos clasificar como actividad recurrente, solo una vez… la regla de que es recurrente debe de ir desde el apartado de perfil»).
// Reglas PURAS (sin base de datos): qué tarjetas de Actividad pueden juntarse en UN solo renglón con contador y cómo se juntan. Las usa endActivityRoutes.js (la lista, los totales y las vistas Día/Semana/Mes) y
// endActivityPrefsDb.js (lo que la persona elige en Mi perfil › Actividad recurrente). Aquí no se lee ni se escribe nada.
//
//   «Mismo renglón» = misma categoría + mismo kind (la acción) + mismo estado + los mismos datos que se ven (params, la cosa a la que se refiere y el negocio). Lo que cambia el texto que se ve NO se junta.
//   Nunca se juntan: (1) las tarjetas «Por atender» (attn): piden una acción de la persona y cada una cuenta; (2) las que llevan un monto (amountCents) ni los kinds de dinero (NO_GROUP): un contador jamás esconde
//   cifras; (3) lo que ella no encendió en Mi perfil. Una tarjeta juntada se pone en la fecha de su ÚLTIMA vez; guarda la primera fecha y las horas de cada vez (hasta OCC_MAX).
// ---------------------------------------------------------------------------
const MIN_MIN = 2; const MIN_MAX = 10; const MIN_DEFAULT = 2; // cuántas veces cuenta como «recurrente»
const OCC_MAX = 50;       // cuántas horas de cada vez se mandan en una tarjeta juntada (el resto va en `more`)
const SCAN_CAP = 3000;    // lo más que se lee de CADA fuente para juntar; si una fuente llega a este tope no se junta nada (la lista sale como siempre)
const KINDS_MAX = 400;    // lo más que se guarda de elecciones por persona (hay unos 250 kinds; el tope es solo contra abusos)
// De inicio se juntan solo las cosas «de ruido»: lo de la cuenta (PIN, foto, soporte…), la App en el celular (avisos, ícono…) y los avisos de la campana. Todo lo demás sale una por una hasta que ella lo prenda
const DEFAULT_ON_CATS = ['acct', 'app', 'note'];
// Kinds que NUNCA se juntan: dinero (monto) y los que traen un dato propio cada vez (la frase de cada día, cada actualización, cada fecha especial). Los de Espacios (space_*) también llevan dinero
const NO_GROUP = new Set(['fin_expense', 'fin_income', 'fin_goal', 'inv_expense', 'adv_request', 'loan_request', 'opp_interest', 'phrase_daily', 'system_update', 'date_started']);
const noGroup = (kind) => NO_GROUP.has(kind) || String(kind).startsWith('space_');
const defaultOn = (cat) => DEFAULT_ON_CATS.includes(cat);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

// ¿Este kind se junta para esta persona? Su elección (si la hizo) manda; si no, la de inicio de su categoría
function isOn(prefs, kind, cat) {
    const k = prefs && prefs.kinds;
    if (k && has(k, kind)) return k[kind] === true;
    return defaultOn(cat);
}
// Los datos que se ven, siempre en el mismo orden (para comparar dos tarjetas)
const canon = (v) => JSON.stringify(v, (key, val) => (val && typeof val === 'object' && !Array.isArray(val) ? Object.keys(val).sort().reduce((o, k) => { o[k] = val[k]; return o; }, {}) : val));
const eligible = (ev) => !!ev && !ev.attn && ev.amountCents == null && !noGroup(ev.kind);
// bucket: '' (todo el periodo junto: la lista) o el día de la persona (Día, Semana y Mes juntan lo de CADA día por separado)
const groupKey = (ev, bucket) => [bucket || '', ev.cat, ev.kind, ev.status || '', ev.refId || '', ev.clientId || '', (ev.target && ev.target.id) || '', canon(ev.params || {})].join('|');

// rows: tarjetas de la más nueva a la más vieja. opts: { on(ev) → bool, min, bucket(ev) → texto | null }
// → las mismas tarjetas pero con cada grupo de `min` o más reducido a UNA (la más nueva) con `rec: { n, first, occ: [horas, la más nueva primero], more }`. El orden y las claves de las demás no cambian.
function apply(rows, opts) {
    const min = Math.max(MIN_MIN, Math.min(MIN_MAX, Number(opts.min) || MIN_DEFAULT));
    const bucketOf = typeof opts.bucket === 'function' ? (ev) => String(opts.bucket(ev.at) || '') : () => '';
    const ok = (ev) => eligible(ev) && opts.on(ev);
    const counts = new Map();
    for (const ev of rows) { if (!ok(ev)) continue; const k = groupKey(ev, bucketOf(ev)); counts.set(k, (counts.get(k) || 0) + 1); }
    const seen = new Map(); const out = [];
    for (const ev of rows) {
        if (!ok(ev)) { out.push(ev); continue; }
        const k = groupKey(ev, bucketOf(ev));
        if ((counts.get(k) || 0) < min) { out.push(ev); continue; }
        let g = seen.get(k);
        if (!g) { const card = { ...ev, steps: undefined, rec: { n: 0, first: ev.at, occ: [], more: 0 } }; g = card.rec; seen.set(k, g); out.push(card); }
        g.n += 1; g.first = ev.at; // de la más nueva a la más vieja: la última que se ve es la primera vez
        if (g.occ.length < OCC_MAX) g.occ.push(ev.at); else g.more += 1;
    }
    return out;
}

// Lo que llega en PUT /activity/recurrence → { minCount?, kinds? } ya revisado, o { code }
// kindOk(kind) dice si ese kind existe y se puede juntar. Solo acepta las dos claves, el entero 2–10 y verdadero/falso de verdad (nunca textos)
function readBody(body, kindOk) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { code: 'BAD_BODY' };
    const keys = Object.keys(body);
    if (!keys.length || keys.some((k) => k !== 'minCount' && k !== 'kinds')) return { code: 'BAD_BODY' };
    const out = {};
    if (has(body, 'minCount')) {
        const n = body.minCount;
        if (typeof n !== 'number' || !Number.isInteger(n) || n < MIN_MIN || n > MIN_MAX) return { code: 'BAD_MIN' };
        out.minCount = n;
    }
    if (has(body, 'kinds')) {
        const k = body.kinds;
        if (!k || typeof k !== 'object' || Array.isArray(k)) return { code: 'BAD_KINDS' };
        const entries = Object.entries(k);
        if (!entries.length || entries.length > KINDS_MAX) return { code: 'BAD_KINDS' };
        out.kinds = {};
        for (const [kind, v] of entries) {
            if (!/^[a-z][a-z0-9_]{0,40}$/.test(kind) || !kindOk(kind)) return { code: 'BAD_KIND' };
            if (typeof v !== 'boolean') return { code: 'BAD_VALUE' };
            out.kinds[kind] = v;
        }
    }
    return out;
}

module.exports = { MIN_MIN, MIN_MAX, MIN_DEFAULT, OCC_MAX, SCAN_CAP, KINDS_MAX, DEFAULT_ON_CATS, NO_GROUP, noGroup, defaultOn, isOn, eligible, groupKey, apply, readBody, has };
