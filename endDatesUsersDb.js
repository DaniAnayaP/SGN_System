'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES del EQUIPO · «Mis fechas» de quien usa el sistema por dentro: el equipo de SGN y los usuarios de cada negocio (App 1 y Web). Daniel, 2026-12-17: en la App 2 la persona solo VE las fechas
// especiales; poner las propias, apagar las festivas y personalizar es de quien trabaja con el sistema (maqueta «Novedades y encabezado festivo», Artifact 1pEJqecLFEZoDRgkGdEStW).
//
//   user_special_dates       las fechas que cada USUARIO se pone a sí mismo (hasta 30): título, mensaje, estilo y cuándo cae (cada año, cada mes o una sola vez). Iguales a las de la persona de la App 2.
//   user_special_date_prefs  su interruptor «Fechas festivas automáticas» (encendido de inicio).
//
// REGLAS (las mismas del encabezado de Servicios de la App 2, sin servicios ni aliados):
//   · Lo que pone el usuario es SUYO: solo él lo ve (ni SGN ni su administrador). Va escapado al dibujarlo y nunca lleva números largos (tarjetas o cuentas).
//   · «Hoy» gana la fecha PROPIA; después la que PUBLICÓ SGN para toda la plataforma; después la festiva de fábrica (si SGN no la apagó). Sin ninguna, el encabezado es el de siempre.
//   · El interruptor «Fechas festivas automáticas» apaga las festivas de fábrica Y las de la plataforma; sus fechas propias siguen.
//   · «Hoy» es el día del equipo del usuario (la pantalla manda su fecha local; el servidor solo la acepta si está a un día de la de la Ciudad de México).
//   · Las de un servicio o de un aliado NO salen aquí: son de la App 2.
//   · Son CAPTURAS del usuario: se borran con él (ON DELETE CASCADE) y con el Reinicio del Sistema.
// Las vistas (qué se pinta) y las ventanas de cada fecha vienen de endDatesDb.js (`core`) y de endDatesCalendar.js: aquí solo cambia de quién son las fechas propias.
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const base = require('./endDatesDb');

const LIST_FESTIVE = 6;
const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');

module.exports = function createEndDatesUsersDb(db, { dates } = {}) {
    if (!dates || !dates.core) throw new Error('endDatesUsersDb necesita endDates (con core)');
    const core = dates.core;
    const { NAME_MAX, MSG_MAX, OWN_MAX } = base.limits;

    db.exec(`
        CREATE TABLE IF NOT EXISTS user_special_dates (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            message    TEXT NOT NULL DEFAULT '',
            style      TEXT NOT NULL DEFAULT 'celebracion',
            repeat     TEXT NOT NULL DEFAULT 'yearly',
            month      INTEGER NOT NULL DEFAULT 0,
            day        INTEGER NOT NULL DEFAULT 1,
            year       INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_user_special_dates ON user_special_dates (user_id, id);
        CREATE TABLE IF NOT EXISTS user_special_date_prefs (
            user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            festive_on INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS user_special_date_actions (
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action_id  TEXT NOT NULL,
            action     TEXT NOT NULL,
            status     INTEGER NOT NULL,
            code       TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            PRIMARY KEY (user_id, action_id)
        );
    `);

    // ---------- interruptor «Fechas festivas automáticas» ----------
    const festiveOn = (userId) => { const r = db.prepare('SELECT festive_on FROM user_special_date_prefs WHERE user_id = ?').get(userId); return r ? !!r.festive_on : true; };
    const setFestiveOn = (userId, on) => {
        db.prepare('INSERT INTO user_special_date_prefs (user_id, festive_on, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET festive_on = excluded.festive_on, updated_at = excluded.updated_at').run(userId, on ? 1 : 0, isoNow());
        return !!on;
    };

    // ---------- fechas PROPIAS ----------
    const ownRow = (r) => ({ id: r.id, name: r.name, message: r.message, style: r.style, repeat: r.repeat, month: r.month, day: r.day, year: r.year });
    const listOwnRows = (userId) => db.prepare('SELECT * FROM user_special_dates WHERE user_id = ? ORDER BY id').all(userId).map(ownRow);
    const getOwnRow = (userId, id) => { const r = db.prepare('SELECT * FROM user_special_dates WHERE user_id = ? AND id = ?').get(userId, Number(id) || 0); return r ? ownRow(r) : null; };
    function createOwn(userId, value) {
        const n = db.prepare('SELECT COUNT(*) AS n FROM user_special_dates WHERE user_id = ?').get(userId).n;
        if (n >= OWN_MAX) return { error: 'LIMIT' };
        const now = isoNow();
        const info = db.prepare('INSERT INTO user_special_dates (user_id, name, message, style, repeat, month, day, year, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(userId, value.name, value.message, value.style, value.repeat, value.month, value.day, value.year, now, now);
        return { date: getOwnRow(userId, info.lastInsertRowid) };
    }
    function updateOwn(userId, id, value) {
        if (!getOwnRow(userId, id)) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE user_special_dates SET name = ?, message = ?, style = ?, repeat = ?, month = ?, day = ?, year = ?, updated_at = ? WHERE user_id = ? AND id = ?')
            .run(value.name, value.message, value.style, value.repeat, value.month, value.day, value.year, isoNow(), userId, Number(id));
        return { date: getOwnRow(userId, id) };
    }
    function deleteOwn(userId, id) {
        const before = getOwnRow(userId, id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM user_special_dates WHERE user_id = ? AND id = ?').run(userId, Number(id));
        return { ok: true, date: before };
    }
    const ownHitsOn = (userId, date) => listOwnRows(userId).filter((r) => cal.ownOccursOn(r, date)).sort((a, b) => b.id - a.id);

    // ---------- «Hoy» (el encabezado festivo) y la «Próxima» ----------
    function todayFor(userId, clientDate, lang, nowMs) {
        const today = base.todayOf(clientDate, nowMs); lang = langOf(lang);
        const on = festiveOn(userId);
        const own = ownHitsOn(userId, today);
        let current = null;
        if (own.length) current = core.ownView(own[0], today, today);
        else if (on) current = core.platformCurrent(today, lang, true);
        // la próxima: la que EMPIEZA más cerca después de hoy (propia, de SGN o festiva)
        const tomorrow = cal.addDays(today, 1); const cands = [];
        for (const r of listOwnRows(userId)) { const d = cal.ownNextOn(r, tomorrow); if (d) cands.push({ date: d, order: 0, view: core.ownView(r, d, today) }); }
        if (on) {
            for (const row of core.sgnRows()) { const w = cal.sgnStartAfter(row, tomorrow); if (w) cands.push({ date: w.start, order: 1, view: core.sgnView(row, { ...w, dayIndex: 0 }, lang, today) }); }
            for (const hit of cal.upcomingAuto(tomorrow, 8, core.offKeys())) if (hit.start >= tomorrow) cands.push({ date: hit.start, order: 2, view: core.autoView({ ...hit, dayIndex: 0 }, lang, today) });
        }
        cands.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
        const next = cands[0] ? { source: cands[0].view.source, key: cands[0].view.key || '', id: cands[0].view.id || 0, date: cands[0].date, name: cands[0].view.name } : null;
        return { today, festiveOn: on, current, next };
    }

    // ---------- «Fechas especiales»: el interruptor, sus fechas y las próximas festivas ----------
    function listFor(userId, clientDate, lang, nowMs) {
        const today = base.todayOf(clientDate, nowMs); lang = langOf(lang);
        const on = festiveOn(userId);
        const own = listOwnRows(userId).map((r) => ({ ...r, date: core.dateText(r, today), next: cal.ownNextOn(r, today), look: core.lookOf(r.style) }))
            .sort((a, b) => ((a.next || '9999') < (b.next || '9999') ? -1 : (a.next || '9999') > (b.next || '9999') ? 1 : a.id - b.id));
        const tomorrow = cal.addDays(today, 1);
        const mark = (x) => ({ ...x, today: today >= x.start && today <= x.end, tomorrow: x.start === tomorrow });
        const festive = on ? [
            ...cal.upcomingAuto(today, LIST_FESTIVE, core.offKeys()).map((h) => mark({ source: 'auto', key: h.entry.key, name: core.L(h.entry.name, lang), start: h.start, end: h.end, days: h.days })),
            ...core.sgnRows().map((row) => ({ row, w: cal.sgnUpcoming(row, today) })).filter((x) => x.w).map(({ row, w }) => mark({ source: 'sgn', key: String(row.id), name: core.sgnText(row, lang, 'title'), start: w.start, end: w.end, days: w.days })),
        ].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.days - b.days)).slice(0, LIST_FESTIVE) : [];
        return { today, festiveOn: on, own, festive, limits: { nameMax: NAME_MAX, messageMax: MSG_MAX, max: OWN_MAX }, styles: cal.STYLE_IDS.map((id) => ({ id, ...cal.STYLES[id] })) };
    }

    // ---------- «Ver celebración»: el detalle de una fecha (festiva, de SGN o propia) ----------
    function celebration(userId, source, ref, clientDate, lang, nowMs) {
        const today = base.todayOf(clientDate, nowMs); lang = langOf(lang);
        let view;
        if (source === 'auto') {
            const e = cal.festiveByKey(String(ref || ''));
            if (!e || core.offKeys().includes(e.key)) return { error: 'NOT_FOUND' };
            const act = cal.activeAuto(today, core.offKeys()).find((h) => h.entry.key === e.key);
            const w = act || { ...cal.nextStart(e, today), entry: e, dayIndex: 0 };
            view = core.autoView({ entry: e, start: w.start, end: w.end, days: w.days, dayIndex: act ? act.dayIndex : 0 }, lang, today);
        } else if (source === 'sgn') {
            const row = core.sgnRows().find((r) => String(r.id) === String(ref)); // solo las de nivel plataforma, publicadas: las de un servicio o de un aliado no son de aquí
            if (!row) return { error: 'NOT_FOUND' };
            const act = cal.sgnActiveOn(row, today);
            const w = act || cal.sgnUpcoming(row, today) || cal.sgnWindow(row, 0);
            view = core.sgnView(row, { ...w, dayIndex: act ? act.dayIndex : 0 }, lang, today);
        } else if (source === 'own') {
            const row = getOwnRow(userId, ref);
            if (!row) return { error: 'NOT_FOUND' };
            const next = cal.ownOccursOn(row, today) ? today : cal.ownNextOn(row, today);
            view = core.ownView(row, next || today, today);
            view.dayIndex = cal.ownOccursOn(row, today) ? 1 : 0;
        } else return { error: 'NOT_FOUND' };
        return { today, celebration: { ...view, allies: [] }, festiveOn: festiveOn(userId) };
    }

    // ---------- reintentos seguros de la App sin internet: la clave que el celular le puso a cada acción (se borran a los 90 días) ----------
    const getAction = (userId, actionId) => db.prepare('SELECT action, status, code FROM user_special_date_actions WHERE user_id = ? AND action_id = ?').get(userId, actionId) || null;
    function recordAction(userId, actionId, action, status, code) {
        db.prepare('INSERT OR IGNORE INTO user_special_date_actions (user_id, action_id, action, status, code, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, actionId, action, status, String(code || ''), isoNow());
        db.prepare('DELETE FROM user_special_date_actions WHERE created_at < ?').run(isoNow(Date.now() - 90 * 86400000));
    }

    // Borrar al usuario: sus filas se van con ON DELETE CASCADE; el enganche es por si una base vieja no tuviera activas las llaves foráneas
    const deleteAllOf = (userId) => {
        db.prepare('DELETE FROM user_special_date_actions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM user_special_date_prefs WHERE user_id = ?').run(userId);
        return db.prepare('DELETE FROM user_special_dates WHERE user_id = ?').run(userId);
    };

    return { festiveOn, setFestiveOn, listOwnRows, getOwnRow, readOwnInput: dates.readOwnInput, createOwn, updateOwn, deleteOwn, todayFor, listFor, celebration, getAction, recordAction, deleteAllOf, limits: { NAME_MAX, MSG_MAX, OWN_MAX } };
};
