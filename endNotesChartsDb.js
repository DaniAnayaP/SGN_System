'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// SOLO LECTURA, sin tablas nuevas: una lectura (`overview`) arma lo que dibuja public/mi-notes-charts.js, con el «hoy» y la zona de la persona, SOLO de SUS notas (las compartidas con ella no cuentan, igual que el resumen de arriba):
//   · cómo van sus notas «con seguimiento» (las que tienen fecha, estado o son plan/evento): por hacer · en curso · hecho · en pausa, y el % hecho; las notas sueltas se cuentan aparte;
//   · lo que viene en los próximos 7 días (cuántas notas activas tocan cada día);
//   · la actividad de las últimas 8 semanas (notas creadas y notas hechas por semana, semana = lunes a domingo);
//   · sus categorías con cuántas notas y cuántas pendientes.
// Solo CUENTAS: ningún título, ningún texto, ninguna casilla viaja en esta lectura. Las reglas de fechas son las mismas de endNotesDb.js (se las pasa con `sql`).
// ---------------------------------------------------------------------------
const kit = require('./endChartsKit');

const WEEKS_BACK = 8;
const NEXT_DAYS = 7;
const CATS_CAP = 30;
const NEXT_CAP = 5000;
const STATES = ['todo', 'doing', 'done', 'paused'];

module.exports = function createEndNotesChartsDb(db, { pid, sql }) {
    const { TRACKED, LATE, ACTIVE, inWindow } = sql;
    const one = (q, ...a) => db.prepare(q).get(...a).n;

    // tz = minutos como getTimezoneOffset (México = 360): día local = UTC − tz
    function overview(personId, today, tz) {
        const me = pid(personId); const zone = kit.readTz(tz);
        const total = one('SELECT COUNT(*) AS n FROM ec_notes WHERE person_id = ?', me);
        const base = { today, empty: total === 0, total, tracked: 0, loose: 0, states: { todo: 0, doing: 0, done: 0, paused: 0 }, pct: null, late: 0, next: Array.from({ length: NEXT_DAYS }, (_, i) => ({ day: kit.addDays(today, i), n: 0 })), weeks: [], cats: [], noCat: { n: 0, pending: 0 }, catsMore: 0 };
        if (!total) return base;
        // 1) las notas con seguimiento por estado
        db.prepare(`SELECT n.status AS s, COUNT(*) AS n FROM ec_notes n WHERE n.person_id = ? AND ${TRACKED} GROUP BY n.status`).all(me).forEach((r) => { if (STATES.includes(r.s)) base.states[r.s] = r.n; });
        base.tracked = STATES.reduce((a, k) => a + base.states[k], 0);
        base.loose = total - base.tracked;
        base.pct = base.tracked > 0 ? Math.min(100, Math.round((base.states.done / base.tracked) * 100)) : null;
        if (base.pct === 100 && base.states.done < base.tracked) base.pct = 99;
        if (base.pct === 0 && base.states.done > 0) base.pct = 1;
        base.late = one(`SELECT COUNT(*) AS n FROM ec_notes n WHERE n.person_id = ? AND ${LATE}`, me, today);
        // 2) lo que viene: las notas activas con fecha que tocan cada uno de los próximos 7 días
        const to = kit.addDays(today, NEXT_DAYS - 1);
        const rows = db.prepare(`SELECT n.start_on AS s, n.end_on AS e FROM ec_notes n WHERE n.person_id = ? AND ${inWindow} AND ${ACTIVE} LIMIT ${NEXT_CAP}`).all(me, to, today);
        rows.forEach((r) => {
            const s = r.s || r.e; const e = r.e || r.s;
            base.next.forEach((d) => { if (s <= d.day && d.day <= e) d.n += 1; });
        });
        // 3) actividad por semana (lunes a domingo, las últimas 8 contando la actual)
        const mondays = kit.lastWeeks(today, WEEKS_BACK);
        base.weeks = mondays.map((from) => ({ from, created: 0, done: 0 }));
        const first = mondays[0]; const lower = `${kit.addDays(first, -1)}T00:00:00Z`; const mod = `${-zone} minutes`;
        const bucket = (day, key, n) => { const k = Math.floor(kit.daysBetween(first, day) / 7); if (k >= 0 && k < WEEKS_BACK) base.weeks[k][key] += n; };
        db.prepare('SELECT date(n.created_at, ?) AS d, COUNT(*) AS n FROM ec_notes n WHERE n.person_id = ? AND n.created_at >= ? GROUP BY d').all(mod, me, lower).forEach((r) => { if (r.d) bucket(r.d, 'created', r.n); });
        db.prepare("SELECT date(n.done_at, ?) AS d, COUNT(*) AS n FROM ec_notes n WHERE n.person_id = ? AND n.status = 'done' AND n.done_at IS NOT NULL AND n.done_at >= ? GROUP BY d").all(mod, me, lower).forEach((r) => { if (r.d) bucket(r.d, 'done', r.n); });
        // 4) categorías: cuántas notas y cuántas pendientes (con seguimiento y sin terminar)
        const pend = `(${TRACKED} AND n.status IN ('todo', 'doing'))`;
        const cats = db.prepare(`SELECT n.cat_id AS id, c.name AS name, c.color AS color, c.icon AS icon, COUNT(*) AS n, SUM(CASE WHEN ${pend} THEN 1 ELSE 0 END) AS pending
            FROM ec_notes n LEFT JOIN ec_note_cats c ON c.id = n.cat_id AND c.person_id = n.person_id WHERE n.person_id = ? GROUP BY n.cat_id ORDER BY n DESC, c.name`).all(me);
        const named = cats.filter((c) => c.id && c.name); const none = cats.filter((c) => !c.id || !c.name);
        base.noCat = { n: none.reduce((a, c) => a + c.n, 0), pending: none.reduce((a, c) => a + (c.pending || 0), 0) };
        base.cats = named.slice(0, CATS_CAP).map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon, n: c.n, pending: c.pending || 0 }));
        base.catsMore = Math.max(0, named.length - CATS_CAP);
        return base;
    }
    return { overview };
};
module.exports.pure = { WEEKS_BACK, NEXT_DAYS, CATS_CAP };
