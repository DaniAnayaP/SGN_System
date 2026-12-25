'use strict';
// ---------------------------------------------------------------------------
// «MIS TRABAJOS» (Daniel, 2026-12-23: «yo como auto empleo… electricistas, cositas donde trabaja solo una persona pero va a varios sitios… seguimiento a los tiempos que duro en cada uno… poder mandar el reporte al cliente…
// y que el cliente igual pueda ver si sigo ahí o ya me fui y se terminó el trabajo»; aclarado: VARIOS CLIENTES EN UN MISMO DÍA). Es parte del Checador PERSONAL de Umbral (App 2): mismas puertas (interruptor personal + prueba o
// contrato del Checador) y la persona es la dueña (person_id → ec_persons). Ni el negocio ni el equipo de SGN ven nada.
//
//   chkw_clients   sus clientes (nombre y contacto CIFRADOS).
//   chkw_visits    una visita = llegó → (pausas) → se fue. La visita es del día en que EMPEZÓ, también si pasa de la medianoche. Nota, sitio (solo con el aviso de ubicación aceptado) y enlace van CIFRADOS (CHECADOR_ENC_KEY).
//   chkw_actions   para no repetir una marca que llegó dos veces (sin señal se guardan en el celular y se mandan después).
//   chkw_prefs     cómo se presenta con el cliente («Juan · Electricista»).
// El ENLACE del cliente: un token al azar que genera su celular (así existe aun sin señal). Se busca por su huella (SHA-256) y se puede apagar. Enseña SOLO esa visita: nombre de quien visita, si sigue ahí o ya se fue, horas,
// cómo quedó y la nota. NUNCA el sitio, el nombre de otros clientes ni su celular. Deja de servir 30 días después de terminar (propuesta, [POR CONFIRMAR por Daniel]).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const { fromEnv } = require('./fieldCrypto');
const base = require('./endChecadorDb'); // solo las funciones sueltas de fecha y texto

const { addDays, hhmm, localOf, clampInt, oneLine } = base;
const MIN_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const STALE_MS = 16 * HOUR_MS; // una visita abierta más de 16 h: se quedó sin marcar la salida
const MAX_AGE_MS = 7 * DAY_MS; // una marca hecha sin señal se acepta hasta 7 días después
const MAX_FUTURE_MS = 5 * MIN_MS;
const SKEW_MS = 2 * MIN_MS;
const SHARE_DAYS = 30;
const OPEN_SHARE_MS = 2 * DAY_MS;
const MAX_CLIENTS = 300;
const MAX_VISITS_PER_DAY = 30;
const FIX_DAYS = 366; // se puede corregir una visita de hasta un año
const ADD_DAYS = 60; // y agregar una olvidada de hasta 60 días atrás
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const LIMITS = { name: 60, contact: 60, note: 300, publicName: 40 };
const RESULTS = ['done', 'return', 'failed'];
const GEO_REASONS = ['denied', 'unavailable', 'declined'];
const ACTION_RE = /^[A-Za-z0-9_-]{8,64}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const hashOf = (token) => crypto.createHash('sha256').update(token).digest('hex');
const AAD = (table, col, id) => `${table}|${col}|${id}`;

module.exports = function createEndChecadorJobsDb(db, deps = {}) {
    const fc = deps.crypto || fromEnv('CHECADOR_ENC_KEY');
    // El sitio se guarda solo si la persona lo activó AQUÍ (su propio permiso de «Mis trabajos»; apagado de fábrica)
    const savesSite = (pid) => { const r = db.prepare('SELECT save_site FROM chkw_prefs WHERE person_id = ?').get(Number(pid) || 0); return !!(r && r.save_site); };
    db.exec(`
        CREATE TABLE IF NOT EXISTS chkw_clients (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL DEFAULT '',
            contact    TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            last_at    TEXT NOT NULL,
            removed_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkw_clients_person ON chkw_clients(person_id, last_at);
        CREATE TABLE IF NOT EXISTS chkw_visits (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id     INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id     INTEGER NOT NULL,
            local_date    TEXT NOT NULL,
            tz_min        INTEGER NOT NULL,
            in_utc        TEXT NOT NULL,
            out_utc       TEXT NOT NULL DEFAULT '',
            pause_min     INTEGER NOT NULL DEFAULT 0,
            pause_at      TEXT NOT NULL DEFAULT '',
            result        TEXT NOT NULL DEFAULT '' CHECK (result IN ('', 'done', 'return', 'failed')),
            note          TEXT NOT NULL DEFAULT '',
            geo_in        TEXT NOT NULL DEFAULT '',
            geo_out       TEXT NOT NULL DEFAULT '',
            manual_out    INTEGER NOT NULL DEFAULT 0 CHECK (manual_out IN (0, 1)),
            action_in     TEXT NOT NULL DEFAULT '',
            token_hash    TEXT NOT NULL DEFAULT '',
            token         TEXT NOT NULL DEFAULT '',
            created_at    TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_chkw_visits_person ON chkw_visits(person_id, local_date);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkw_visits_open ON chkw_visits(person_id) WHERE out_utc = '';
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkw_visits_token ON chkw_visits(token_hash) WHERE token_hash <> '';
        CREATE TABLE IF NOT EXISTS chkw_actions (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            action_id  TEXT NOT NULL,
            created_at TEXT NOT NULL,
            PRIMARY KEY (person_id, action_id)
        );
        CREATE TABLE IF NOT EXISTS chkw_prefs (
            person_id   INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            public_name TEXT NOT NULL DEFAULT '',
            save_site   INTEGER NOT NULL DEFAULT 0 CHECK (save_site IN (0, 1))
        );
    `);
    // «Hora de llegada puesta a mano» (2026-12-24): columna nueva en una tabla que ya existe
    if (!db.prepare('PRAGMA table_info(chkw_visits)').all().some((c) => c.name === 'manual_in')) db.exec('ALTER TABLE chkw_visits ADD COLUMN manual_in INTEGER NOT NULL DEFAULT 0');

    // ------------------------------------------------------------------ cifrado
    const seal = (table, col, id, text) => (text ? fc.seal(String(text), AAD(table, col, id)) : '');
    const unseal = (table, col, id, value) => { if (!value) return ''; try { return fc.open(value, AAD(table, col, id)); } catch { return ''; } };
    const geoOf = (col, row) => { const t = unseal('chkw_visits', col, row.id, row[col]); if (!t) return null; try { return JSON.parse(t); } catch { return null; } };
    const keyError = () => ({ error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 });

    // ------------------------------------------------------------------ lecturas
    const clientRow = (pid, id) => db.prepare('SELECT * FROM chkw_clients WHERE person_id = ? AND id = ?').get(pid, id);
    const clientView = (c) => ({ id: c.id, name: unseal('chkw_clients', 'name', c.id, c.name), contact: unseal('chkw_clients', 'contact', c.id, c.contact), last: c.last_at.slice(0, 10) });
    const openRow = (pid) => db.prepare("SELECT * FROM chkw_visits WHERE person_id = ? AND out_utc = ''").get(pid);
    const visitRow = (pid, id) => db.prepare('SELECT * FROM chkw_visits WHERE person_id = ? AND id = ?').get(pid, id);
    // Minutos en el sitio: de la llegada a la salida (o a ahora) menos las pausas. Una visita que se quedó abierta de más no suma horas inventadas.
    function minutesOf(r, nowMs) {
        const inMs = Date.parse(r.in_utc); const end = r.out_utc ? Date.parse(r.out_utc) : nowMs;
        if (!r.out_utc && nowMs - inMs > STALE_MS) return 0;
        const openPause = !r.out_utc && r.pause_at ? Math.max(0, Math.round((end - Date.parse(r.pause_at)) / MIN_MS)) : 0;
        return Math.max(0, Math.round((end - inMs) / MIN_MS) - r.pause_min - openPause);
    }
    const timeOf = (iso, tz) => (iso ? hhmm(localOf(Date.parse(iso), tz).min) : '');
    function visitView(r, names, nowMs) {
        const open = !r.out_utc; const c = names.get(r.client_id) || { name: '', contact: '' };
        const gi = geoOf('geo_in', r); const go = geoOf('geo_out', r);
        return {
            id: r.id, ref: r.action_in, clientId: r.client_id, client: c.name, contact: c.contact, date: r.local_date, tz: r.tz_min,
            inAt: r.in_utc, inTime: timeOf(r.in_utc, r.tz_min), outAt: r.out_utc, outTime: timeOf(r.out_utc, r.tz_min), outNext: !!(r.out_utc && localOf(Date.parse(r.out_utc), r.tz_min).date > r.local_date),
            minutes: minutesOf(r, nowMs), pauseMin: r.pause_min, pauseAt: r.pause_at, paused: open && !!r.pause_at, open, stale: open && nowMs - Date.parse(r.in_utc) > STALE_MS,
            result: r.result, note: unseal('chkw_visits', 'note', r.id, r.note), manualIn: !!r.manual_in, manualOut: !!r.manual_out,
            geoIn: gi ? { lat: gi.lat, lng: gi.lng } : null, geoOut: go ? { lat: go.lat, lng: go.lng } : null,
            token: unseal('chkw_visits', 'token', r.id, r.token),
        };
    }
    const namesOf = (pid) => new Map(db.prepare('SELECT * FROM chkw_clients WHERE person_id = ?').all(pid).map((c) => [c.id, clientView(c)]));
    const clientsOf = (pid) => db.prepare("SELECT * FROM chkw_clients WHERE person_id = ? AND removed_at = '' ORDER BY last_at DESC, id DESC").all(pid).map(clientView);
    const prefName = (pid) => { const r = db.prepare('SELECT public_name FROM chkw_prefs WHERE person_id = ?').get(pid); return r ? r.public_name : ''; };
    // Sin nombre propio puesto, el cliente ve solo su primer nombre
    const publicName = (pid) => { const own = prefName(pid); if (own) return own; const p = db.prepare('SELECT name FROM ec_persons WHERE id = ?').get(pid); return p ? String(p.name).trim().split(/\s+/)[0] : ''; };

    const tzOf = (raw) => { const tz = clampInt(raw, -840, 840); return tz === null ? -360 : tz; };
    function stateOf(pid, q = {}, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const tz = tzOf(q.tz); const today = localOf(nowMs, tz).date;
        const names = namesOf(pid);
        // «Hoy»: lo que empezó hoy y, si pasó de la medianoche, lo que empezó ayer y terminó hoy
        const rows = db.prepare('SELECT * FROM chkw_visits WHERE person_id = ? AND local_date >= ? ORDER BY in_utc, id').all(pid, addDays(today, -1))
            .filter((r) => r.local_date === today || (r.out_utc && localOf(Date.parse(r.out_utc), r.tz_min).date === today));
        const open = openRow(pid);
        return {
            today, open: open ? visitView(open, names, nowMs) : null, visits: rows.filter((r) => r.out_utc).map((r) => visitView(r, names, nowMs)),
            clients: clientsOf(pid), name: prefName(pid), shownName: publicName(pid), saveSite: savesSite(pid), shareDays: SHARE_DAYS,
        };
    }
    function history(pid, from, to, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const names = namesOf(pid);
        const visits = db.prepare('SELECT * FROM chkw_visits WHERE person_id = ? AND local_date >= ? AND local_date <= ? ORDER BY local_date DESC, in_utc, id').all(pid, from, to).map((r) => visitView(r, names, nowMs));
        const by = new Map(); const days = new Map();
        visits.forEach((v) => {
            const c = by.get(v.clientId) || { clientId: v.clientId, client: v.client, minutes: 0, visits: 0 }; c.minutes += v.minutes; c.visits += 1; by.set(v.clientId, c);
            days.set(v.date, (days.get(v.date) || 0) + v.minutes);
        });
        return {
            from, to, visits, byClient: [...by.values()].sort((a, b) => b.minutes - a.minutes || a.client.localeCompare(b.client)),
            byDay: [...days.entries()].map(([date, minutes]) => ({ date, minutes })).sort((a, b) => a.date.localeCompare(b.date)),
            total: { minutes: visits.reduce((a, v) => a + v.minutes, 0), visits: visits.length, clients: by.size, done: visits.filter((v) => v.result === 'done').length, pending: visits.filter((v) => v.result === 'return').length },
        };
    }

    // ------------------------------------------------------------------ marcas (llegué · pausa · seguir · terminé)
    function readAt(b, nowMs, manual) {
        const raw = b.at === undefined || b.at === null ? '' : String(b.at);
        const claimed = raw ? Date.parse(raw) : NaN;
        if (raw && !Number.isFinite(claimed)) return { error: 'CHK_AT', status: 400 };
        if (!Number.isFinite(claimed) || claimed > nowMs + MAX_FUTURE_MS) return { atMs: nowMs };
        if (manual || b.offline === true) return claimed < nowMs - MAX_AGE_MS ? { error: 'CHK_TOO_OLD', status: 409 } : { atMs: claimed };
        return { atMs: Math.abs(claimed - nowMs) <= SKEW_MS ? claimed : nowMs };
    }
    function readGeo(pid, b) {
        if (b.geo === undefined || b.geo === null) return { geo: '' };
        const g = b.geo && typeof b.geo === 'object' ? b.geo : {};
        const lat = Number(g.lat); const lng = Number(g.lng);
        if (typeof g.lat !== 'number' || typeof g.lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { error: 'CHK_GEO', status: 400 };
        if (!savesSite(pid)) return { geo: '' }; // sin activarlo, el sitio NO se guarda aunque llegue
        return { geo: JSON.stringify({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 }) };
    }
    const actionOf = (b) => { const a = typeof b.actionId === 'string' ? b.actionId : ''; return ACTION_RE.test(a) ? a : ''; };
    const seen = (pid, a) => !!db.prepare('SELECT 1 FROM chkw_actions WHERE person_id = ? AND action_id = ?').get(pid, a);
    const mark = (pid, a) => db.prepare('INSERT OR IGNORE INTO chkw_actions (person_id, action_id, created_at) VALUES (?, ?, ?)').run(pid, a, isoOf(Date.now()));
    const done = (pid, b, nowMs, extra = {}) => ({ ok: true, ...extra, state: stateOf(pid, { tz: b.tz }, nowMs) });

    // De quién es la visita: uno de su lista, o uno nuevo por su nombre (si ya existe con ese nombre, es el mismo)
    function clientFor(pid, b) {
        if (b.clientId) { const c = clientRow(pid, Number(b.clientId) || 0); return !c || c.removed_at ? { error: 'CHKW_NOT_FOUND', status: 404 } : { client: c, name: '' }; }
        const name = oneLine(b.name, LIMITS.name); if (!name) return { error: 'CHKW_CLIENT', status: 400 };
        const same = clientsOf(pid).find((c) => c.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'));
        if (same) return { client: clientRow(pid, same.id), name };
        if (db.prepare("SELECT COUNT(*) AS n FROM chkw_clients WHERE person_id = ? AND removed_at = ''").get(pid).n >= MAX_CLIENTS) return { error: 'CHKW_CLIENTS_FULL', status: 409 };
        return { client: null, name };
    }
    function saveClient(pid, b, who, atIso) {
        if (who.client) { db.prepare('UPDATE chkw_clients SET last_at = ? WHERE id = ? AND last_at < ?').run(atIso, who.client.id, atIso); return who.client.id; }
        const cid = Number(db.prepare('INSERT INTO chkw_clients (person_id, created_at, last_at) VALUES (?, ?, ?)').run(pid, atIso, atIso).lastInsertRowid);
        db.prepare('UPDATE chkw_clients SET name = ?, contact = ? WHERE id = ?').run(seal('chkw_clients', 'name', cid, who.name), seal('chkw_clients', 'contact', cid, oneLine(b.contact, LIMITS.contact) || ''), cid);
        return cid;
    }
    function arrive(pid, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const action = actionOf(b); if (!action) return { error: 'CHK_ACTION_ID', status: 400 };
        if (seen(pid, action)) return done(pid, b, nowMs, { replayed: true });
        const t = readAt(b, nowMs); if (t.error) return t;
        const geo = readGeo(pid, b); if (geo.error) return geo;
        const open = openRow(pid);
        if (open) return { error: nowMs - Date.parse(open.in_utc) > STALE_MS ? 'CHKW_STALE' : 'CHKW_OPEN', status: 409 };
        const tz = tzOf(b.tz); const atIso = isoOf(t.atMs); const date = localOf(t.atMs, tz).date;
        if (db.prepare('SELECT COUNT(*) AS n FROM chkw_visits WHERE person_id = ? AND local_date = ?').get(pid, date).n >= MAX_VISITS_PER_DAY) return { error: 'CHKW_MANY', status: 429 };
        const who = clientFor(pid, b); if (who.error) return who;
        const token = typeof b.token === 'string' && TOKEN_RE.test(b.token) && !db.prepare('SELECT 1 FROM chkw_visits WHERE token_hash = ?').get(hashOf(b.token)) ? b.token : crypto.randomBytes(24).toString('base64url');
        db.transaction(() => {
            const cid = saveClient(pid, b, who, atIso);
            const vid = Number(db.prepare('INSERT INTO chkw_visits (person_id, client_id, local_date, tz_min, in_utc, action_in, token_hash, created_at) VALUES (?,?,?,?,?,?,?,?)').run(pid, cid, date, tz, atIso, action, hashOf(token), isoOf(nowMs)).lastInsertRowid);
            db.prepare('UPDATE chkw_visits SET token = ?, geo_in = ? WHERE id = ?').run(seal('chkw_visits', 'token', vid, token), seal('chkw_visits', 'geo_in', vid, geo.geo), vid);
            mark(pid, action);
        })();
        return done(pid, b, nowMs);
    }
    // La visita abierta a la que se refiere la marca; `ref` (la marca con la que llegó) evita cerrar OTRA si las marcas guardadas sin señal no entraron en orden
    function openFor(pid, b) {
        const r = openRow(pid); if (!r) return null;
        return typeof b.ref === 'string' && b.ref && r.action_in !== b.ref ? null : r;
    }
    function step(pid, body, nowMs, fn) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const action = actionOf(b); if (!action) return { error: 'CHK_ACTION_ID', status: 400 };
        if (seen(pid, action)) return done(pid, b, nowMs, { replayed: true });
        const r = openFor(pid, b); if (!r) return { error: 'CHKW_NOT_OPEN', status: 409 };
        const t = readAt(b, nowMs, b.manual === true); if (t.error) return t;
        const atMs = Math.max(t.atMs, Date.parse(r.in_utc));
        const out = fn(r, b, atMs); if (out && out.error) return out;
        mark(pid, action);
        return done(pid, b, nowMs);
    }
    const pause = (pid, body, nowMs = Date.now()) => step(pid, body, nowMs, (r, b, atMs) => {
        if (r.pause_at) return { error: 'CHKW_PAUSED', status: 409 };
        db.prepare('UPDATE chkw_visits SET pause_at = ? WHERE id = ?').run(isoOf(atMs), r.id); return null;
    });
    const resume = (pid, body, nowMs = Date.now()) => step(pid, body, nowMs, (r, b, atMs) => {
        if (!r.pause_at) return { error: 'CHKW_NOT_PAUSED', status: 409 };
        db.prepare("UPDATE chkw_visits SET pause_min = pause_min + ?, pause_at = '' WHERE id = ?").run(Math.max(0, Math.round((atMs - Date.parse(r.pause_at)) / MIN_MS)), r.id); return null;
    });
    const leave = (pid, body, nowMs = Date.now()) => step(pid, body, nowMs, (r, b, atMs) => {
        const result = RESULTS.includes(b.result) ? b.result : '';
        if (!result) return { error: 'CHKW_RESULT', status: 400 };
        if (atMs - Date.parse(r.in_utc) > 24 * HOUR_MS) return { error: 'CHKW_TIME', status: 400 };
        const geo = readGeo(pid, b); if (geo.error) return geo;
        const pauseMore = r.pause_at ? Math.max(0, Math.round((atMs - Date.parse(r.pause_at)) / MIN_MS)) : 0;
        db.prepare("UPDATE chkw_visits SET out_utc = ?, pause_min = pause_min + ?, pause_at = '', result = ?, note = ?, geo_out = ?, manual_out = ? WHERE id = ?")
            .run(isoOf(atMs), pauseMore, result, seal('chkw_visits', 'note', r.id, oneLine(b.note, LIMITS.note) || ''), seal('chkw_visits', 'geo_out', r.id, geo.geo), b.manual === true ? 1 : 0, r.id);
        return null;
    });

    // ------------------------------------------------------------------ corregir una visita o agregar la que se olvidó (2026-12-24)
    // Las horas escritas a mano quedan señaladas: el cliente lo lee en su enlace. Nadie puede estar en dos lugares a la vez: no se enciman.
    const utcOf = (date, time, tz) => Date.parse(`${date}T${time}:00Z`) - tz * MIN_MS;
    function readSpan(b, date, tz, nowMs) {
        const inTime = String(b.inTime || ''); const outTime = String(b.outTime || '');
        if (!TIME_RE.test(inTime) || !TIME_RE.test(outTime)) return { error: 'CHKW_TIMES', status: 400 };
        const inMs = utcOf(date, inTime, tz); let outMs = utcOf(date, outTime, tz);
        if (outMs === inMs) return { error: 'CHKW_ORDER', status: 400 };
        if (outMs < inMs) outMs += DAY_MS; // cruzó la medianoche
        if (outMs > nowMs + MAX_FUTURE_MS) return { error: 'CHKW_FUTURE', status: 400 };
        const pause = b.pauseMin === undefined || b.pauseMin === null || b.pauseMin === '' ? 0 : Number(b.pauseMin);
        if (!Number.isInteger(pause) || pause < 0 || pause >= Math.round((outMs - inMs) / MIN_MS)) return { error: 'CHKW_PAUSE_LONG', status: 400 };
        const result = RESULTS.includes(b.result) ? b.result : '';
        if (!result) return { error: 'CHKW_RESULT', status: 400 };
        return { inAt: isoOf(inMs), outAt: isoOf(outMs), pause, result };
    }
    const overlaps = (pid, inAt, outAt, skip) => !!db.prepare("SELECT 1 FROM chkw_visits WHERE person_id = ? AND id <> ? AND in_utc < ? AND (out_utc = '' OR out_utc > ?)").get(pid, skip, outAt, inAt);
    function fixVisit(pid, id, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const r = visitRow(pid, id); if (!r) return { error: 'CHKW_NOT_FOUND', status: 404 };
        if (!r.out_utc) return { error: 'CHKW_FIX_OPEN', status: 409 };
        if (r.local_date < addDays(localOf(nowMs, r.tz_min).date, -FIX_DAYS)) return { error: 'CHKW_FIX_OLD', status: 409 };
        const x = readSpan(b, r.local_date, r.tz_min, nowMs); if (x.error) return x;
        // la hora guardada tiene segundos; la que se escribe, no: solo es «cambio» si cambia el minuto que la persona ve
        const inChanged = String(b.inTime) !== timeOf(r.in_utc, r.tz_min);
        const nextDay = (iso) => localOf(Date.parse(iso), r.tz_min).date;
        const outChanged = String(b.outTime) !== timeOf(r.out_utc, r.tz_min) || nextDay(x.outAt) !== nextDay(r.out_utc);
        const inAt = inChanged ? x.inAt : r.in_utc; const outAt = outChanged ? x.outAt : r.out_utc;
        if (Date.parse(outAt) <= Date.parse(inAt)) return { error: 'CHKW_ORDER', status: 400 };
        if (x.pause >= Math.round((Date.parse(outAt) - Date.parse(inAt)) / MIN_MS)) return { error: 'CHKW_PAUSE_LONG', status: 400 };
        if ((inChanged || outChanged) && overlaps(pid, inAt, outAt, r.id)) return { error: 'CHKW_OVERLAP', status: 409 };
        db.prepare('UPDATE chkw_visits SET in_utc = ?, out_utc = ?, pause_min = ?, result = ?, note = ?, manual_in = ?, manual_out = ? WHERE id = ?')
            .run(inAt, outAt, x.pause, x.result, seal('chkw_visits', 'note', r.id, oneLine(b.note, LIMITS.note) || ''), r.manual_in || inChanged ? 1 : 0, r.manual_out || outChanged ? 1 : 0, r.id);
        return { ok: true, visit: visitView(visitRow(pid, r.id), namesOf(pid), nowMs), state: stateOf(pid, { tz: b.tz }, nowMs) };
    }
    function addVisit(pid, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const action = actionOf(b); if (!action) return { error: 'CHK_ACTION_ID', status: 400 };
        if (seen(pid, action)) return done(pid, b, nowMs, { replayed: true });
        const tz = tzOf(b.tz); const today = localOf(nowMs, tz).date;
        const date = String(b.date || '');
        if (!DATE_RE.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) || date > today || date < addDays(today, -ADD_DAYS)) return { error: 'CHKW_DATE', status: 400 };
        const x = readSpan(b, date, tz, nowMs); if (x.error) return x;
        if (overlaps(pid, x.inAt, x.outAt, 0)) return { error: 'CHKW_OVERLAP', status: 409 };
        if (db.prepare('SELECT COUNT(*) AS n FROM chkw_visits WHERE person_id = ? AND local_date = ?').get(pid, date).n >= MAX_VISITS_PER_DAY) return { error: 'CHKW_MANY', status: 429 };
        const who = clientFor(pid, b); if (who.error) return who;
        const token = crypto.randomBytes(24).toString('base64url');
        db.transaction(() => {
            const cid = saveClient(pid, b, who, x.inAt);
            const vid = Number(db.prepare('INSERT INTO chkw_visits (person_id, client_id, local_date, tz_min, in_utc, out_utc, pause_min, result, manual_in, manual_out, action_in, token_hash, created_at) VALUES (?,?,?,?,?,?,?,?,1,1,?,?,?)')
                .run(pid, cid, date, tz, x.inAt, x.outAt, x.pause, x.result, action, hashOf(token), isoOf(nowMs)).lastInsertRowid);
            db.prepare('UPDATE chkw_visits SET token = ?, note = ? WHERE id = ?').run(seal('chkw_visits', 'token', vid, token), seal('chkw_visits', 'note', vid, oneLine(b.note, LIMITS.note) || ''), vid);
            mark(pid, action);
        })();
        return done(pid, b, nowMs);
    }

    // ------------------------------------------------------------------ arreglos: enlace, borrar una visita, quitar un cliente, cómo me presento
    function setShare(pid, id, on) {
        if (!fc.ready()) return keyError();
        const r = visitRow(pid, id); if (!r) return { error: 'CHKW_NOT_FOUND', status: 404 };
        if (!on) { db.prepare("UPDATE chkw_visits SET token_hash = '', token = '' WHERE id = ?").run(r.id); return { ok: true, token: '' }; }
        let token = unseal('chkw_visits', 'token', r.id, r.token);
        if (!token) { token = crypto.randomBytes(24).toString('base64url'); db.prepare('UPDATE chkw_visits SET token_hash = ?, token = ? WHERE id = ?').run(hashOf(token), seal('chkw_visits', 'token', r.id, token), r.id); }
        return { ok: true, token };
    }
    function removeVisit(pid, id) {
        const n = db.prepare('DELETE FROM chkw_visits WHERE person_id = ? AND id = ?').run(pid, id).changes;
        return n ? { ok: true } : { error: 'CHKW_NOT_FOUND', status: 404 };
    }
    function removeClient(pid, id) {
        const c = clientRow(pid, id); if (!c || c.removed_at) return { error: 'CHKW_NOT_FOUND', status: 404 };
        db.prepare('UPDATE chkw_clients SET removed_at = ? WHERE id = ?').run(isoOf(Date.now()), c.id); // sus visitas anteriores conservan el nombre
        return { ok: true };
    }
    function setName(pid, raw) {
        const name = oneLine(raw, LIMITS.publicName) || '';
        db.prepare('INSERT INTO chkw_prefs (person_id, public_name) VALUES (?, ?) ON CONFLICT(person_id) DO UPDATE SET public_name = excluded.public_name').run(pid, name);
        return { ok: true, name, shownName: publicName(pid) };
    }

    function setSite(pid, on) {
        db.prepare('INSERT INTO chkw_prefs (person_id, save_site) VALUES (?, ?) ON CONFLICT(person_id) DO UPDATE SET save_site = excluded.save_site').run(pid, on ? 1 : 0);
        return { ok: true, saveSite: !!on };
    }

    // ------------------------------------------------------------------ lo que ve el CLIENTE (sin sesión): solo su visita
    function publicView(token, nowMs = Date.now()) {
        if (!fc.ready() || typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
        const r = db.prepare('SELECT * FROM chkw_visits WHERE token_hash = ?').get(hashOf(token)); if (!r) return null;
        const open = !r.out_utc;
        if (open ? nowMs - Date.parse(r.in_utc) > OPEN_SHARE_MS : nowMs - Date.parse(r.out_utc) > SHARE_DAYS * DAY_MS) return null;
        const stale = open && nowMs - Date.parse(r.in_utc) > STALE_MS;
        return {
            name: publicName(r.person_id), status: !open ? 'left' : stale ? 'stale' : r.pause_at ? 'pause' : 'here', result: open ? '' : r.result,
            date: r.local_date, inTime: timeOf(r.in_utc, r.tz_min), outTime: open ? '' : timeOf(r.out_utc, r.tz_min), outNext: !open && localOf(Date.parse(r.out_utc), r.tz_min).date > r.local_date,
            minutes: minutesOf(r, nowMs), pauseMin: r.pause_min, note: open ? '' : unseal('chkw_visits', 'note', r.id, r.note), manualIn: !!r.manual_in, manualOut: !!r.manual_out,
        };
    }

    // ------------------------------------------------------------------ «mis datos» y borrar la cuenta
    function dataCounts(pid) {
        const id = Number(pid) || 0;
        const visits = db.prepare('SELECT COUNT(*) AS n FROM chkw_visits WHERE person_id = ?').get(id).n;
        const clients = db.prepare('SELECT COUNT(*) AS n FROM chkw_clients WHERE person_id = ?').get(id).n;
        return { visits, clients, total: visits + clients };
    }
    function exportText(pid, en) {
        const names = namesOf(pid);
        const rows = db.prepare('SELECT * FROM chkw_visits WHERE person_id = ? ORDER BY local_date, in_utc LIMIT 20000').all(Number(pid) || 0).map((r) => visitView(r, names, Date.now()));
        const RES = en ? { done: 'Finished', return: 'I have to come back', failed: 'Could not be done' } : { done: 'Terminado', return: 'Falta, regreso', failed: 'No se pudo' };
        const hm = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
        const geo = (g) => (g ? ` (${g.lat}, ${g.lng})` : '');
        const lines = rows.map((v) => `· ${v.date} ${v.client} — ${v.inTime}${geo(v.geoIn)} → ${v.open ? '…' : `${v.outTime}${geo(v.geoOut)}`} · ${hm(v.minutes)}${v.result ? ` · ${RES[v.result]}` : ''}${v.manualIn || v.manualOut ? ` · ${en ? 'times written by hand' : 'horas escritas a mano'}` : ''}${v.note ? ` · “${v.note}”` : ''}`);
        const clients = [...names.values()].map((c) => `· ${c.name}${c.contact ? ` (${c.contact})` : ''}`);
        return `${en ? 'My jobs' : 'Mis trabajos'}\n${clients.length ? clients.join('\n') : `  ${en ? '(nothing)' : '(nada)'}`}\n\n${en ? 'My visits' : 'Mis visitas'}\n${lines.length ? lines.join('\n') : `  ${en ? '(nothing)' : '(nada)'}`}\n`;
    }
    function forgetPerson(pid) {
        const id = Number(pid) || 0;
        db.transaction(() => ['chkw_visits', 'chkw_clients', 'chkw_actions', 'chkw_prefs'].forEach((t) => db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).run(id)))();
    }
    if (deps.endPersons && typeof deps.endPersons.onDeletePerson === 'function') deps.endPersons.onDeletePerson(forgetPerson);

    // ------------------------------------------------------------------ al arrancar: vuelve a cerrar con la llave de ahora (rotación)
    const SEALED = [{ table: 'chkw_clients', cols: ['name', 'contact'] }, { table: 'chkw_visits', cols: ['note', 'geo_in', 'geo_out', 'token'] }];
    function boot(say = (line) => console.log(line)) {
        const stats = { sealed: 0, resealed: 0, errors: 0 };
        if (!fc.ready()) return stats;
        SEALED.forEach((p) => {
            const rows = db.prepare(`SELECT id, ${p.cols.join(', ')} FROM ${p.table}`).all();
            db.transaction(() => rows.forEach((r) => p.cols.forEach((c) => {
                const v = r[c]; if (!v || !fc.isSealed(v) || fc.textIsCurrent(v)) return;
                try { const aad = AAD(p.table, c, r.id); db.prepare(`UPDATE ${p.table} SET ${c} = ? WHERE id = ?`).run(fc.seal(fc.open(v, aad), aad), r.id); stats.resealed += 1; } catch { stats.errors += 1; }
            })))();
        });
        if (stats.errors) say(`[mis-trabajos] cifrado: ${stats.errors} dato(s) no se pudieron volver a cerrar.`);
        return stats;
    }

    return { LIMITS, RESULTS, SHARE_DAYS, stateOf, history, arrive, pause, resume, leave, fixVisit, addVisit, setShare, removeVisit, removeClient, setName, setSite, publicView, dataCounts, exportText, forgetPerson, boot };
};
