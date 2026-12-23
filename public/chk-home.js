// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · «Resumen» y «Mis checadas» de los CUATRO registros: Personal, Equipo, Empleos y Trabajos (Daniel, 2026-12-23: «ocupo ver de inicio mis KPIs y gráficos de los 4 tipos de registros, después sí
// registrar mi checada, luego mis checadas, de una forma más dinámica»). Este archivo NO hace nada al cargarse: solo define `window.ChkHome`; mi-chk.js lo arma. No tiene rutas propias: junta lo que ya dan las de cada registro
// (/chkp/days, /chkt/*, /chk/:id/days, /chkw/visits y /chkp/jornadas). Colores fijos por registro (validados para daltonismo): el nombre y las horas van SIEMPRE escritos, nunca solo el color.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        ch_week: 'Semana', ch_month: 'Mes', ch_prev: 'Anterior', ch_next: 'Siguiente', ch_loading: 'Juntando tus checadas…', ch_retry: 'Volver a intentar', ch_fail: 'No pudimos traer esta parte.',
        ch_all: 'Suma de tus registros', ch_t_personal: 'Personal', ch_t_team: 'Equipo', ch_t_biz: 'Empleos', ch_t_jobs: 'Trabajos', ch_filter_all: 'Todas',
        ch_kpi_days: 'Días con checada', ch_kpi_avg: 'Promedio por día', ch_kpi_extra: 'Tiempo extra', ch_kpi_late: 'Llegadas tarde',
        ch_table: 'Ver como tabla', ch_table_off: 'Ocultar la tabla', ch_col_type: 'Registro', ch_col_worked: 'Trabajado', ch_col_target: 'Jornada', ch_col_total: 'Total', ch_chart: 'Horas por día y por registro', ch_chart_w: 'Horas por semana y por registro',
        ch_of: 'de {t} de tu jornada', ch_of_group: 'de {t} del horario del grupo', ch_of_biz: 'de {t} de tu turno', ch_nojor: 'Sin jornada', ch_setjor: 'Ponla en tu perfil', ch_extra: 'Extra {t}', ch_late: 'Tarde: {n}', ch_absent: 'Faltas: {n}',
        ch_go: 'Checar', ch_more: 'Ver análisis', ch_sample: 'Ejemplo: así se verá cuando cheques', ch_none: 'Sin checadas en este periodo.',
        ch_team_today: '«{g}» hoy', ch_st_in: 'En turno', ch_st_break: 'En descanso', ch_st_out: 'Ya salieron', ch_st_none: 'Sin checar', ch_team_hours: 'Horas de tu gente en este periodo', ch_team_nogroup: 'Todavía no estás en un equipo. Crea uno o entra con un código.', ch_team_go: 'Ir a Equipo',
        ch_biz_none: 'Todavía no agregas un empleo. Escanea el código QR que te dé RH.', ch_biz_go: 'Agregar mi empleo', ch_jobs_go: 'Llegué con un cliente', ch_jobs_sum: '{v} visita(s) · {c} cliente(s)', ch_jobs_clients: 'Tiempo por cliente',
        ch_log_h: 'Mis checadas', ch_day_none: 'Ese día no hay checadas.', ch_line: 'Línea del día', ch_ongoing: 'En curso', ch_absent_day: 'Falta', ch_abs_key: 'Borde rojo: falta en tu empleo', ch_where: 'Dónde estuve', ch_detail: 'Ver detalle y corregir', ch_detail_o: 'Ver detalle',
        ch_k_in: 'Entrada', ch_k_out: 'Salida', ch_k_break_start: 'Descanso', ch_k_break_end: 'Regreso', ch_k_meal: 'Comida', ch_site: 'sitio', ch_close: 'Cerrar',
        m_chk_h_range: 'Cambia entre ver la semana o el mes.', m_chk_h_range_e: 'Tocas «Mes» para ver todo diciembre.',
        m_chk_h_prev: 'Va al periodo anterior.', m_chk_h_prev_e: 'La semana pasada.', m_chk_h_next: 'Va al periodo siguiente.', m_chk_h_next_e: 'Regresas a esta semana.',
        m_chk_h_table: 'Enseña las mismas cifras en una tabla.', m_chk_h_table_e: 'Para leer las horas exactas.',
        m_chk_h_go: 'Te lleva a checar en ese registro.', m_chk_h_go_e: '«Checar» en Personal.', m_chk_h_stats: 'Abre el análisis completo de ese registro.', m_chk_h_stats_e: 'Ver tus semanas y tu tiempo extra.',
        m_chk_h_day: 'Enseña las checadas de ese día.', m_chk_h_day_e: 'Tocas el lunes y ves a qué hora entraste.', m_chk_h_filter: 'Enseña solo las checadas de un registro.', m_chk_h_filter_e: 'Solo «Trabajos».',
        m_chk_h_map: 'Abre el mapa con los puntos donde checaste ese día.', m_chk_h_map_e: 'Para ver en qué calle estabas.', m_chk_h_detail: 'Abre la lista completa de ese registro.', m_chk_h_detail_e: 'Ahí puedes corregir una checada olvidada.', m_chk_h_retry: 'Vuelve a pedir los datos.', m_chk_h_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        ch_week: 'Week', ch_month: 'Month', ch_prev: 'Previous', ch_next: 'Next', ch_loading: 'Gathering your punches…', ch_retry: 'Try again', ch_fail: 'We could not load this part.',
        ch_all: 'All your records added up', ch_t_personal: 'Personal', ch_t_team: 'Team', ch_t_biz: 'Jobs', ch_t_jobs: 'Gigs', ch_filter_all: 'All',
        ch_kpi_days: 'Days with punches', ch_kpi_avg: 'Average per day', ch_kpi_extra: 'Overtime', ch_kpi_late: 'Late arrivals',
        ch_table: 'View as a table', ch_table_off: 'Hide the table', ch_col_type: 'Record', ch_col_worked: 'Worked', ch_col_target: 'Schedule', ch_col_total: 'Total', ch_chart: 'Hours by day and record', ch_chart_w: 'Hours by week and record',
        ch_of: 'of {t} of your schedule', ch_of_group: 'of {t} of the group schedule', ch_of_biz: 'of {t} of your shift', ch_nojor: 'No schedule', ch_setjor: 'Set it in your profile', ch_extra: 'Overtime {t}', ch_late: 'Late: {n}', ch_absent: 'Absences: {n}',
        ch_go: 'Clock', ch_more: 'View analysis', ch_sample: 'Sample: this is how it will look once you clock', ch_none: 'No punches in this period.',
        ch_team_today: '“{g}” today', ch_st_in: 'On shift', ch_st_break: 'On break', ch_st_out: 'Left', ch_st_none: 'Not clocked', ch_team_hours: 'Your people’s hours in this period', ch_team_nogroup: 'You are not in a team yet. Create one or join with a code.', ch_team_go: 'Go to Team',
        ch_biz_none: 'You have not added a job yet. Scan the QR code HR gives you.', ch_biz_go: 'Add my job', ch_jobs_go: 'I arrived at a client', ch_jobs_sum: '{v} visit(s) · {c} client(s)', ch_jobs_clients: 'Time per client',
        ch_log_h: 'My punches', ch_day_none: 'No punches that day.', ch_line: 'Day line', ch_ongoing: 'In progress', ch_absent_day: 'Absent', ch_abs_key: 'Red border: absence at your job', ch_where: 'Where I was', ch_detail: 'Details and corrections', ch_detail_o: 'View details',
        ch_k_in: 'Clock in', ch_k_out: 'Clock out', ch_k_break_start: 'Break', ch_k_break_end: 'Back', ch_k_meal: 'Meal', ch_site: 'place', ch_close: 'Close',
        m_chk_h_range: 'Switches between week and month.', m_chk_h_range_e: 'Tap “Month” to see all of December.',
        m_chk_h_prev: 'Goes to the previous period.', m_chk_h_prev_e: 'Last week.', m_chk_h_next: 'Goes to the next period.', m_chk_h_next_e: 'Back to this week.',
        m_chk_h_table: 'Shows the same figures as a table.', m_chk_h_table_e: 'To read the exact hours.',
        m_chk_h_go: 'Takes you to clock in that record.', m_chk_h_go_e: '“Clock” in Personal.', m_chk_h_stats: 'Opens the full analysis of that record.', m_chk_h_stats_e: 'See your weeks and overtime.',
        m_chk_h_day: 'Shows the punches of that day.', m_chk_h_day_e: 'Tap Monday to see when you clocked in.', m_chk_h_filter: 'Shows only the punches of one record.', m_chk_h_filter_e: 'Only “Gigs”.',
        m_chk_h_map: 'Opens the map with the points where you clocked that day.', m_chk_h_map_e: 'To see on which street you were.', m_chk_h_detail: 'Opens the full list of that record.', m_chk_h_detail_e: 'There you can fix a forgotten punch.', m_chk_h_retry: 'Asks for the data again.', m_chk_h_retry_e: 'When the signal is back.',
    },
};

const TYPES = ['personal', 'team', 'biz', 'jobs'];
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    personal: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
    team: svg('<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.4 3.4 0 0 1 0 6.8M18 14.6a6.5 6.5 0 0 1 3.5 5.4"/>'),
    biz: svg('<rect x="3.5" y="7.5" width="17" height="12.5" rx="2.5"/><path d="M9 7.5V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.7M3.5 13h17"/>'),
    jobs: svg('<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.5 2.5 0 0 1-3.5-3.5L16 8"/><path d="M14.5 6.5l1.8-3a4.4 4.4 0 0 1 4.2 4.2l-3 1.8"/>'),
};

const isoDay = (d) => d.toISOString().slice(0, 10);
const addDays = (date, n) => isoDay(new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000));
const localToday = () => isoDay(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dowOf = (date) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
const minOf = (time, nextDay) => { const m = /^(\d{1,2}):(\d{2})$/.exec(time || ''); return m ? Number(m[1]) * 60 + Number(m[2]) + (nextDay ? 1440 : 0) : null; };
const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function periodOf(range, offset, today) {
    if (range === 'month') {
        const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + offset);
        const from = isoDay(d); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
        return { from, to: isoDay(d) };
    }
    const from = addDays(today, -dowOf(today) + 7 * offset);
    return { from, to: addDays(from, 6) };
}
const datesOf = (p) => { const out = []; for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.push(d); return out; };
// los tramos trabajados de un día (entre Entrada/Regreso y Descanso/Salida); si sigue abierto y es hoy, llega hasta ahorita
function segsOf(punches, date, today) {
    const out = []; let start = null;
    (punches || []).forEach((p) => {
        const t = minOf(p.time, p.nextDay); if (t === null) return;
        if (p.kind === 'in' || p.kind === 'break_end') { if (start === null) start = t; } else if ((p.kind === 'break_start' || p.kind === 'out') && start !== null) { out.push([start, Math.max(t, start)]); start = null; }
    });
    if (start !== null) out.push([start, date === today ? Math.max(nowMin(), start) : start, true]);
    return out;
}

window.ChkHome = { make(H, O) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const X = { range: 'week', offset: 0, key: '', loading: '', m: null, at: 0, table: false, day: '', filter: 'all', seq: 0 };
    const reset = () => { Object.assign(X, { range: 'week', offset: 0, key: '', loading: '', m: null, at: 0, table: false, day: '', filter: 'all' }); X.seq += 1; };
    const loc = () => H.locale();
    const modes = () => TYPES.filter((t) => O.modes().includes(t));
    const hm = (m) => { const v = Math.round(n0(m)); const h = Math.floor(v / 60); const r = v % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
    const short = (m) => (m >= 60 ? `${Math.round(m / 6) / 10}h` : `${Math.round(m)}m`);
    const fmt = (date, o) => new Date(`${date}T00:00:00Z`).toLocaleDateString(loc(), { timeZone: 'UTC', ...o }).replace(/\./g, '');
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(loc(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const period = () => periodOf(X.range, X.offset, localToday());
    const periodLabel = (p) => (X.range === 'month' ? cap(fmt(p.from, { month: 'long', year: 'numeric' })) : `${fmt(p.from, { day: 'numeric', month: 'short' })} – ${fmt(p.to, { day: 'numeric', month: 'short' })}`);
    const inHome = () => S.view === 'checador' && !!O.top();
    const paint = () => { if (inHome() && !S.modal) H.render(); };

    // ------------------------------------------------------------ juntar lo de los cuatro
    async function get(path) { try { return await H.api('GET', path); } catch (e) { if (e && e.code === 'UNAUTHENTICATED') { H.fail(e, true); throw e; } return { failed: true }; } }
    async function loadTeam(q, p, tz) {
        const g = await get('/chkt/groups'); if (g.failed) return { failed: true };
        const member = []; const owned = [];
        for (const x of (g.member || []).slice(0, 3)) member.push({ id: x.id, name: x.name, data: await get(`/chkt/g/${encodeURIComponent(x.id)}/days?${q}`) });
        const today = localToday();
        for (const x of (g.owned || []).slice(0, 3)) {
            const id = encodeURIComponent(x.id);
            owned.push({ id: x.id, name: x.name, sum: await get(`/chkt/groups/${id}/summary?${q}`), today: today >= p.from && today <= p.to ? await get(`/chkt/groups/${id}/today?tz=${tz}`) : null });
        }
        return { member, owned };
    }
    async function loadBiz(q) {
        const out = [];
        for (const l of (O.links() || []).slice(0, 5)) out.push({ id: l.id, name: l.business, data: await get(`/chk/${encodeURIComponent(l.id)}/days?${q}`) });
        return out;
    }
    async function load() {
        const p = period(); const has = modes(); const key = `${p.from}|${p.to}|${has.join(',')}`;
        if (X.loading === key) return; X.loading = key; const seq = X.seq;
        const tz = -new Date().getTimezoneOffset(); const q = `from=${p.from}&to=${p.to}&tz=${tz}`; const mine = O.persAccess();
        try {
            const [personal, team, biz, jobs, kinds] = await Promise.all([
                has.includes('personal') && mine ? get(`/chkp/days?${q}`) : null,
                has.includes('team') ? loadTeam(q, p, tz) : null,
                has.includes('biz') ? loadBiz(q) : null,
                has.includes('jobs') && mine ? get(`/chkw/visits?from=${p.from}&to=${p.to}`) : null,
                mine ? get('/chkp/jornadas') : null,
            ]);
            if (seq !== X.seq) return;
            X.m = build(p, has, { personal, team, biz, jobs, kinds }); X.key = key; X.at = Date.now();
        } catch { /* la sesión ya no vale: H.fail enseña la entrada */ }
        if (X.loading === key) X.loading = '';
        paint();
    }
    // un solo modelo para las dos pantallas: minutos por día y registro, sus cifras y los bloques de cada día
    function build(p, has, raw) {
        const today = localToday(); const dates = datesOf(p);
        const days = Object.fromEntries(dates.map((d) => [d, {}])); const blocks = Object.fromEntries(dates.map((d) => [d, []]));
        const types = Object.fromEntries(has.map((t) => [t, { worked: 0, target: 0, extra: 0, late: 0, absent: 0, failed: false, src: '' }]));
        const kinds = (raw.kinds && raw.kinds.kinds) || {};
        const ownTarget = (kind) => { const j = kinds[kind]; return j && j.defined ? dates.reduce((a, d) => a + n0(j.minutes[dowOf(d)]), 0) : 0; };
        const add = (type, date, minutes) => { if (days[date] && minutes > 0) days[date][type] = (days[date][type] || 0) + minutes; };
        const dayBlocks = (type, ref, ctx, list) => (list || []).forEach((d) => {
            if (!blocks[d.date]) return;
            const punches = (d.punches || []).filter((x) => x.kind !== 'open');
            if (d.absent) { blocks[d.date].push({ type, ref, ctx, date: d.date, absent: true, worked: 0, segs: [], punches: [] }); return; }
            if (!punches.length && !n0(d.workedMin)) return;
            const segs = segsOf(punches, d.date, today);
            blocks[d.date].push({ type, ref, ctx, date: d.date, worked: n0(d.workedMin), segs, punches, ongoing: !!d.ongoing || segs.some((s) => s[2] && d.date === today) });
        });
        // Personal
        if (types.personal) {
            const o = raw.personal; const t = types.personal;
            if (!o || o.failed) t.failed = !!o;
            else {
                (o.series || []).forEach((s) => add('personal', s.date, n0(s.workedMin)));
                const tt = o.total || {}; Object.assign(t, { worked: n0(tt.workedMin), target: n0(tt.targetMin), extra: n0(tt.extraDayMin), late: n0(tt.lateCount), src: 'own' });
                dayBlocks('personal', 0, '', o.days);
            }
        }
        // Equipo: SUS checadas en los grupos donde es integrante; lo de los grupos que dirige se enseña aparte en su tarjeta
        if (types.team) {
            const o = raw.team; const t = types.team; t.owned = []; t.groups = 0;
            t.member = [];
            if (!o || o.failed) t.failed = !!o;
            else {
                o.member.forEach((g) => {
                    t.groups += 1; t.member.push(g.id);
                    if (g.data.failed) { t.failed = true; return; }
                    (g.data.series || []).forEach((s) => add('team', s.date, n0(s.workedMin)));
                    const tt = g.data.total || {}; t.worked += n0(tt.workedMin); t.target += n0(tt.targetMin); t.extra += n0(tt.extraDayMin); t.late += n0(tt.lateCount);
                    if (n0(tt.targetMin)) t.src = 'group';
                    dayBlocks('team', g.id, g.name, g.data.days);
                });
                t.owned = o.owned.map((g) => ({
                    id: g.id, name: g.name,
                    summary: g.today && !g.today.failed ? g.today.summary || null : null,
                    people: g.sum && !g.sum.failed ? (g.sum.members || []).filter((x) => x.state === 'active').map((x) => ({ name: x.label, min: n0(x.workedMin) })) : [],
                }));
                if (!t.target) { t.target = ownTarget('team'); if (t.target) t.src = 'own'; }
            }
        }
        // Empleos: lo de cada negocio que lo ligó
        if (types.biz) {
            const o = raw.biz || []; const t = types.biz; t.links = o.map((l) => ({ id: l.id, name: l.name, min: 0 }));
            o.forEach((l, i) => {
                if (l.data.failed) { t.failed = true; return; }
                (l.data.days || []).forEach((d) => add('biz', d.date, n0(d.workedMin)));
                const tt = l.data.total || {}; t.worked += n0(tt.workedMin); t.extra += n0(tt.extraMin); t.late += n0(tt.lateCount); t.absent += n0(tt.absentCount); t.links[i].min = n0(tt.workedMin);
                const sh = l.data.shift;
                if (sh && Array.isArray(sh.dayList)) { const len = (n0(sh.endMin) - n0(sh.startMin) + 1440) % 1440; t.target += dates.filter((d) => sh.dayList.includes(dowOf(d))).length * len; t.src = 'biz'; }
                dayBlocks('biz', l.id, l.name, l.data.days);
            });
            if (!t.target) { t.target = ownTarget('biz'); if (t.target) t.src = 'own'; }
        }
        // Trabajos: cada visita a un cliente
        if (types.jobs) {
            const o = raw.jobs; const t = types.jobs; t.visits = 0; t.clients = 0; t.byClient = [];
            if (!o || o.failed) t.failed = !!o;
            else {
                const tt = o.total || {}; t.worked = n0(tt.minutes); t.visits = n0(tt.visits); t.clients = n0(tt.clients); t.byClient = (o.byClient || []).slice(0, 5);
                (o.visits || []).forEach((v) => {
                    add('jobs', v.date, n0(v.minutes));
                    if (!blocks[v.date]) return;
                    const a = minOf(v.inTime); const b = v.open ? (v.date === today ? nowMin() : a) : minOf(v.outTime, v.outNext);
                    const punches = [{ kind: 'in', time: v.inTime, geo: v.geoIn }].concat(v.open ? [] : [{ kind: 'out', time: v.outTime, geo: v.geoOut, nextDay: v.outNext }]);
                    blocks[v.date].push({ type: 'jobs', ref: v.id, ctx: v.client, date: v.date, worked: n0(v.minutes), segs: a === null || b === null ? [] : [[a, Math.max(a, b), !!v.open]], punches, ongoing: !!v.open });
                });
                t.target = ownTarget('jobs'); if (t.target) t.src = 'own';
            }
        }
        dates.forEach((d) => blocks[d].sort((a, b) => (a.segs[0] ? a.segs[0][0] : 9999) - (b.segs[0] ? b.segs[0][0] : 9999)));
        return { p, dates, days, blocks, types, today };
    }

    // ------------------------------------------------------------ dibujos
    // columnas apiladas por registro; `mark` = la jornada de cada columna (rayita), `sample` = ejemplo punteado
    function columns(cols, keys, o = {}) {
        const W = 340; const Hh = 164; const L = 30; const R = 338; const Tp = 18; const Bm = 138;
        const sum = (c) => keys.reduce((a, k) => a + n0(c.v[k]), 0);
        const maxH = Math.max(1, ...cols.map((c) => Math.max(sum(c), n0(c.mark)) / 60));
        const step = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 40].find((s) => maxH / s <= 3) || Math.ceil(maxH / 3);
        const top = Math.ceil(maxH / step) * step; const y = (h) => Bm - (h / top) * (Bm - Tp);
        let body = '';
        for (let h = 0; h <= top + 0.001; h += step) body += `<line x1="${L}" x2="${R}" y1="${y(h).toFixed(1)}" y2="${y(h).toFixed(1)}" class="${h ? 'gr' : 'ax'}"/><text x="${L - 5}" y="${(y(h) + 3.5).toFixed(1)}" class="tx r">${Math.round(h * 10) / 10}</text>`;
        const gw = (R - L) / cols.length; const bw = Math.min(24, gw * 0.62);
        cols.forEach((c, i) => {
            const cx = L + gw * i + gw / 2; const x = (cx - bw / 2).toFixed(1); const total = sum(c);
            let base = Bm;
            keys.forEach((k) => {
                const v = n0(c.v[k]); if (v <= 0) return;
                const h = Math.max(2.5, (v / 60 / top) * (Bm - Tp));
                body += `<rect x="${x}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, h - 1.5).toFixed(1)}" rx="3" class="${o.sample ? 'smp' : `f-${k}`}"/>`;
                base -= h;
            });
            if (!total && !o.sample) body += `<line x1="${(cx - bw / 2 + 2).toFixed(1)}" x2="${(cx + bw / 2 - 2).toFixed(1)}" y1="${Bm - 2}" y2="${Bm - 2}" class="ex"/>`;
            if (n0(c.mark) > 0) body += `<line x1="${(cx - bw / 2 - 2).toFixed(1)}" x2="${(cx + bw / 2 + 2).toFixed(1)}" y1="${y(c.mark / 60).toFixed(1)}" y2="${y(c.mark / 60).toFixed(1)}" class="mk"/>`;
            if (total && !o.sample) body += `<text x="${cx.toFixed(1)}" y="${(Math.min(base, n0(c.mark) ? y(c.mark / 60) : base) - 4).toFixed(1)}" class="tx c b">${esc(short(total))}</text>`;
            body += `<text x="${cx.toFixed(1)}" y="${Bm + 16}" class="tx c${c.today ? ' b' : ''}">${esc(c.label)}</text>`;
        });
        return `<svg class="chkh-svg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.aria || '')}">${body}</svg>`;
    }
    // las columnas del periodo: por día en la semana; por semana en el mes
    function colsOf(m, keys) {
        const one = (dates, label, today) => ({ label, today, v: Object.fromEntries(keys.map((k) => [k, dates.reduce((a, d) => a + n0(m.days[d][k]), 0)])) });
        if (X.range === 'week') return m.dates.map((d) => one([d], cap(fmt(d, { weekday: 'short' })).slice(0, 2), d === m.today));
        const weeks = [];
        m.dates.forEach((d) => { if (!weeks.length || dowOf(d) === 0) weeks.push([]); weeks[weeks.length - 1].push(d); });
        return weeks.map((w) => one(w, `${Number(w[0].slice(8))}–${Number(w[w.length - 1].slice(8))}`, w.includes(m.today)));
    }
    const sample = (type) => `<div class="chkh-sample">${columns([310, 420, 380, 470, 400, 180, 0].map((v, i) => ({ label: cap(fmt(addDays('2024-01-01', i), { weekday: 'short' })).slice(0, 2), v: { [type]: v } })), [type], { sample: true, aria: T('ch_sample') })}<p>${esc(T('ch_sample'))}</p></div>`;
    const hbars = (rows, type) => { const max = Math.max(1, ...rows.map((r) => r.min)); return `<ul class="chkh-hb">${rows.map((r) => `<li><div><span>${esc(r.name)}</span><b>${esc(hm(r.min))}</b></div><i class="chkh-tr" aria-hidden="true"><i class="b-${type}" style="width:${r.min ? Math.max(3, Math.round((r.min / max) * 100)) : 0}%"></i></i></li>`).join('')}</ul>`; };
    const dot = (t) => `<i class="chkh-dot b-${t}" aria-hidden="true"></i>`;
    const btn = (cls, act, label, extra) => `<button type="button" class="${cls}" data-act="${act}"${extra || ''}>${label}</button>`;

    const periodBar = () => {
        const p = period();
        return `<div class="chkh-per"><div class="chkh-seg" role="group">${['week', 'month'].map((r) => btn('', 'chk-h-range', esc(T(r === 'week' ? 'ch_week' : 'ch_month')), ` data-v="${r}" aria-pressed="${X.range === r}"`)).join('')}</div>
            <div class="chkh-nav">${btn('', 'chk-h-prev', '‹', ` aria-label="${esc(T('ch_prev'))}"`)}<b>${esc(periodLabel(p))}</b>${btn('', 'chk-h-next', '›', ` aria-label="${esc(T('ch_next'))}"${X.offset >= 0 ? ' disabled' : ''}`)}</div></div>`;
    };

    // ------------------------------------------------------------ Resumen
    function allCard(m, has) {
        const total = has.reduce((a, t) => a + m.types[t].worked, 0);
        const cols = colsOf(m, has); const chartAria = T(X.range === 'week' ? 'ch_chart' : 'ch_chart_w');
        const legend = `<ul class="chkh-leg">${has.map((t) => `<li>${dot(t)}<span>${esc(T(`ch_t_${t}`))}</span><b>${esc(hm(m.types[t].worked))}</b></li>`).join('')}</ul>`;
        const table = X.table ? `<div class="chkh-tblw"><table class="chkh-tbl"><thead><tr><th scope="col">${esc(T('ch_col_type'))}</th><th scope="col">${esc(T('ch_col_worked'))}</th><th scope="col">${esc(T('ch_col_target'))}</th></tr></thead><tbody>${has.map((t) => `<tr><th scope="row">${esc(T(`ch_t_${t}`))}</th><td>${esc(hm(m.types[t].worked))}</td><td>${m.types[t].target ? esc(hm(m.types[t].target)) : '—'}</td></tr>`).join('')}<tr><th scope="row">${esc(T('ch_col_total'))}</th><td>${esc(hm(total))}</td><td></td></tr></tbody></table></div>` : '';
        const chart = total ? columns(cols, has, { aria: chartAria }) : sample(has[0]);
        return `<section class="mi-card chkh-all"><span class="chkh-eye">${esc(T('ch_all'))}</span><div class="chkh-big">${esc(hm(total))}</div>${chart}${legend}${btn('chkh-tblbtn', 'chk-h-table', esc(T(X.table ? 'ch_table_off' : 'ch_table')), ` aria-expanded="${X.table}"`)}${table}</section>`;
    }
    function kpis(m, has) {
        const total = has.reduce((a, t) => a + m.types[t].worked, 0);
        const worked = m.dates.filter((d) => has.some((t) => n0(m.days[d][t]) > 0)).length;
        const sum = (k) => has.reduce((a, t) => a + n0(m.types[t][k]), 0);
        const tile = (v, l, cls) => `<div class="chkh-k${cls || ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`;
        return `<div class="chkh-kpis">${tile(String(worked), T('ch_kpi_days'))}${tile(worked ? hm(total / worked) : '—', T('ch_kpi_avg'))}${tile(sum('extra') ? hm(sum('extra')) : '0', T('ch_kpi_extra'))}${tile(String(sum('late')), T('ch_kpi_late'), sum('late') ? ' warn' : '')}</div>`;
    }
    function targetLine(t, info) {
        if (!info.target) return t === 'personal' || t === 'jobs' || info.worked ? `<p class="chkh-sub">${esc(T('ch_nojor'))} · ${btn('chk-link', 'chk-j-open', esc(T('ch_setjor')), ` data-v="${t}"`)}</p>` : '';
        const key = info.src === 'group' ? 'ch_of_group' : info.src === 'biz' ? 'ch_of_biz' : 'ch_of';
        const pct = Math.min(100, Math.round((info.worked / info.target) * 100));
        return `<p class="chkh-sub">${esc(T(key, { t: hm(info.target) }))} · <b>${pct} %</b></p><i class="chkh-tr big" aria-hidden="true"><i class="b-${t}" style="width:${pct}%"></i></i>`;
    }
    function teamExtra(info) {
        return info.owned.map((g) => {
            const s = g.summary;
            const states = s ? [['in', n0(s.in)], ['break', n0(s.break)], ['out', n0(s.out)], ['none', n0(s.none) + n0(s.forgot)]] : [];
            const n = states.reduce((a, x) => a + x[1], 0);
            const today = n ? `<h4>${esc(T('ch_team_today', { g: g.name }))}</h4><div class="chkh-st" aria-hidden="true">${states.filter((x) => x[1]).map(([k, v]) => `<i class="s-${k}" style="flex:${v}"></i>`).join('')}</div><ul class="chkh-stl">${states.map(([k, v]) => `<li><i class="chkh-dot s-${k}" aria-hidden="true"></i><b>${v}</b> ${esc(T(`ch_st_${k}`))}</li>`).join('')}</ul>` : '';
            const people = g.people.filter((x) => x.name).sort((a, b) => b.min - a.min).slice(0, 5);
            const hours = people.some((x) => x.min) ? `<h4>${esc(n ? T('ch_team_hours') : `«${g.name}» · ${T('ch_team_hours')}`)}</h4>${hbars(people, 'team')}` : '';
            return today + hours;
        }).join('');
    }
    function typeCard(m, t) {
        const info = m.types[t];
        const head = `<header><span class="chkh-ic t-${t}">${ICON[t]}</span><h3>${esc(T(`ch_t_${t}`))}</h3>${info.worked ? `<b>${esc(hm(info.worked))}</b>` : ''}</header>`;
        const wrap = (body) => `<section class="mi-card chkh-type" data-type="${t}">${head}${body}</section>`;
        const go = (label, ref) => btn('mi-btn small', 'chk-h-go', esc(label), ` data-type="${t}" data-ref="${esc(ref || '')}"`);
        const more = (ref) => btn('mi-btn ghost small', 'chk-h-stats', esc(T('ch_more')), ` data-type="${t}" data-ref="${esc(ref || '')}"`);
        const acts = (a, b) => `<div class="chkh-acts">${a}${b || ''}</div>`;
        if (info.failed && !info.worked) return wrap(`<p class="chkh-sub">${esc(T('ch_fail'))}</p>${acts(btn('mi-btn ghost small', 'chk-h-retry', esc(T('ch_retry'))))}`);
        if (t === 'team' && !info.groups && !info.owned.length) return wrap(`<p class="chkh-sub">${esc(T('ch_team_nogroup'))}</p>${acts(go(T('ch_team_go')))}`);
        if (t === 'biz' && !(info.links && info.links.length)) return wrap(`<p class="chkh-sub">${esc(T('ch_biz_none'))}</p>${sample(t)}${acts(go(T('ch_biz_go')))}`);
        const cols = colsOf(m, [t]);
        const chart = info.worked ? columns(cols, [t], { aria: `${T(`ch_t_${t}`)}: ${hm(info.worked)}` }) : '';
        const chips = [info.extra ? `<span class="chk-chip chk-good">${esc(T('ch_extra', { t: hm(info.extra) }))}</span>` : '', info.late ? `<span class="chk-chip chk-warn">${esc(T('ch_late', { n: info.late }))}</span>` : '', info.absent ? `<span class="chk-chip chk-bad">${esc(T('ch_absent', { n: info.absent }))}</span>` : ''].join('');
        const chipRow = chips ? `<div class="chkh-chips">${chips}</div>` : '';
        if (t === 'team') {
            const owner = teamExtra(info);
            const own = info.groups ? `${targetLine(t, info)}${chart || `<p class="chkh-sub">${esc(T('ch_none'))}</p>`}${chipRow}` : '';
            const only = info.groups ? info.member[0] : info.owned[0].id;
            return wrap(`${own}${owner}${acts(go(info.groups ? T('ch_go') : T('ch_team_go'), only), more(only))}`);
        }
        const body = info.worked ? `${targetLine(t, info)}${chart}${chipRow}` : `${targetLine(t, info)}${sample(t)}`;
        const extra = t === 'jobs' && info.byClient.length ? `<p class="chkh-sub">${esc(T('ch_jobs_sum', { v: info.visits, c: info.clients }))}</p><h4>${esc(T('ch_jobs_clients'))}</h4>${hbars(info.byClient.map((c) => ({ name: c.client, min: n0(c.minutes) })), t)}`
            : t === 'biz' && info.links.length > 1 ? hbars(info.links, t) : '';
        return wrap(`${body}${extra}${acts(go(t === 'jobs' ? T('ch_jobs_go') : T('ch_go')), info.worked ? more() : '')}`);
    }
    function sumView() {
        const has = modes();
        const body = X.m && X.m.p.from === period().from && X.m.p.to === period().to
            ? `${allCard(X.m, has.filter((t) => X.m.types[t]))}${kpis(X.m, has.filter((t) => X.m.types[t]))}${has.filter((t) => X.m.types[t]).map((t) => typeCard(X.m, t)).join('')}`
            : `<p class="chk-muted" role="status">${esc(T('ch_loading'))}</p>`;
        return `<div class="chk chkh">${periodBar()}${body}</div>`;
    }

    // ------------------------------------------------------------ Mis checadas
    function pickDay(m) {
        if (X.day >= m.p.from && X.day <= m.p.to) return X.day;
        if (m.today >= m.p.from && m.today <= m.p.to && m.blocks[m.today].length) return m.today;
        const last = [...m.dates].reverse().find((d) => m.blocks[d].length);
        return last || (m.today >= m.p.from && m.today <= m.p.to ? m.today : m.p.from);
    }
    const shown = (m, date) => m.blocks[date].filter((b) => X.filter === 'all' || b.type === X.filter);
    function calendar(m, sel, has) {
        const mins = (d) => has.reduce((a, t) => a + (X.filter === 'all' || X.filter === t ? n0(m.days[d][t]) : 0), 0);
        const max = Math.max(60, ...m.dates.map(mins));
        const label = (d) => `${cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}: ${mins(d) ? hm(mins(d)) : T('ch_none')}`;
        const cell = (d) => {
            const list = shown(m, d); const v = mins(d);
            const attrs = ` data-v="${d}" aria-pressed="${d === sel}" aria-label="${esc(label(d))}"`;
            if (X.range === 'week') {
                const stack = has.filter((t) => (X.filter === 'all' || X.filter === t) && n0(m.days[d][t]) > 0).map((t) => `<i class="b-${t}" style="height:${Math.max(3, Math.round((n0(m.days[d][t]) / max) * 100))}%"></i>`).join('');
                return btn(`chkh-d${d === m.today ? ' today' : ''}`, 'chk-h-day', `<span>${esc(cap(fmt(d, { weekday: 'short' })).slice(0, 2))}</span><b>${Number(d.slice(8))}</b><span class="chkh-col" aria-hidden="true">${stack}</span><small>${v ? esc(short(v)) : '·'}</small>`, attrs);
            }
            const dots = [...new Set(list.filter((b) => !b.absent).map((b) => b.type))].map(dot).join('');
            const heat = v ? ` h${Math.min(4, Math.ceil((v / max) * 4))}` : '';
            return btn(`chkh-c${d === m.today ? ' today' : ''}${heat}${list.some((b) => b.absent) ? ' abs' : ''}`, 'chk-h-day', `<b>${Number(d.slice(8))}</b><span aria-hidden="true">${dots}</span>`, attrs);
        };
        if (X.range === 'week') return `<div class="chkh-strip">${m.dates.map(cell).join('')}</div>`;
        const heads = [0, 1, 2, 3, 4, 5, 6].map((i) => `<span aria-hidden="true">${esc(cap(fmt(addDays('2024-01-01', i), { weekday: 'short' })).slice(0, 2))}</span>`).join('');
        const key = m.dates.some((d) => shown(m, d).some((b) => b.absent)) ? `<p class="chkh-abskey"><i aria-hidden="true"></i>${esc(T('ch_abs_key'))}</p>` : ''; // el borde rojo se explica solo si hay alguno
        return `<div class="chkh-month">${heads}${'<i></i>'.repeat(dowOf(m.p.from))}${m.dates.map(cell).join('')}</div>${key}`;
    }
    function timeline(list) {
        const segs = list.flatMap((b) => b.segs); if (!segs.length) return '';
        let a = Math.floor(Math.min(...segs.map((s) => s[0])) / 60); let b = Math.ceil(Math.max(...segs.map((s) => s[1])) / 60);
        while (b - a < 4) { if (a > 0) a -= 1; if (b - a < 4) b += 1; }
        const span = (b - a) * 60; const pct = (v) => Math.max(0, Math.min(100, ((v - a * 60) / span) * 100));
        const stepH = b - a > 12 ? 4 : b - a > 6 ? 2 : 1;
        const ticks = []; for (let h = a; h <= b; h += stepH) ticks.push(`<span style="left:${pct(h * 60)}%">${h % 24}h</span>`);
        const lanes = list.filter((x) => x.segs.length).map((x) => `<div class="chkh-lane">${dot(x.type)}<div>${x.segs.map((s) => `<i class="b-${x.type}${s[2] ? ' live' : ''}" style="left:${pct(s[0]).toFixed(2)}%;width:${Math.max(1.2, pct(s[1]) - pct(s[0])).toFixed(2)}%"></i>`).join('')}</div></div>`).join('');
        return `<div class="chkh-line" role="img" aria-label="${esc(T('ch_line'))}">${lanes}<div class="chkh-ticks">${ticks.join('')}</div></div>`;
    }
    function blockHtml(b) {
        const name = `${T(`ch_t_${b.type}`)}${b.ctx ? ` · ${b.ctx}` : ''}`;
        if (b.absent) return `<li class="chkh-b t-${b.type}"><div class="chkh-bh"><span class="chkh-ic t-${b.type}">${ICON[b.type]}</span><b>${esc(name)}</b><span class="chk-chip chk-bad">${esc(T('ch_absent_day'))}</span></div></li>`;
        const first = b.punches.find((p) => p.kind === 'in') || b.punches[0]; const lastOut = [...b.punches].reverse().find((p) => p.kind === 'out');
        const range = first ? `${clock(minOf(first.time))} – ${b.ongoing ? T('ch_ongoing') : lastOut ? clock(minOf(lastOut.time)) : '—'}` : '';
        const items = b.punches.map((p) => {
            const word = T(p.meal && (p.kind === 'break_start' || p.kind === 'break_end') ? 'ch_k_meal' : `ch_k_${p.kind}`);
            const site = p.geo ? `<a href="https://www.openstreetmap.org/?mlat=${Number(p.geo.lat)}&mlon=${Number(p.geo.lng)}#map=18/${Number(p.geo.lat)}/${Number(p.geo.lng)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${word}: ${T('ch_site')}`)}">${esc(p.place || T('ch_site'))} ↗</a>` : '';
            return `<li><b>${esc(clock(minOf(p.time)))}</b><span>${esc(word)}</span>${site}</li>`;
        }).join('');
        const hasGeo = b.type !== 'jobs' && b.punches.some((p) => p.geo);
        const map = hasGeo ? btn('mi-btn ghost small', 'chk-h-map', esc(T('ch_where')), ` data-type="${b.type}" data-ref="${esc(b.ref)}" data-v="${b.date}"`) : '';
        const det = btn('chk-link', 'chk-h-detail', esc(T(b.type === 'personal' ? 'ch_detail' : 'ch_detail_o')), ` data-type="${b.type}" data-ref="${esc(b.ref)}"`);
        return `<li class="chkh-b t-${b.type}"><div class="chkh-bh"><span class="chkh-ic t-${b.type}">${ICON[b.type]}</span><b>${esc(name)}</b><span>${esc(hm(b.worked))}</span></div><p class="chkh-sub">${esc(range)}</p><ul class="chkh-pl">${items}</ul><div class="chkh-acts">${map}${det}</div></li>`;
    }
    function logView() {
        const has = modes();
        const m = X.m && X.m.p.from === period().from && X.m.p.to === period().to ? X.m : null;
        if (!m) return `<div class="chk chkh">${periodBar()}<p class="chk-muted" role="status">${esc(T('ch_loading'))}</p></div>`;
        const known = has.filter((t) => m.types[t]);
        const sel = pickDay(m); const list = shown(m, sel);
        const total = list.reduce((a, b) => a + b.worked, 0);
        const chips = known.length > 1 ? `<div class="chkh-filter" role="group">${['all', ...known].map((t) => btn('', 'chk-h-filter', `${t === 'all' ? '' : dot(t)}${esc(T(t === 'all' ? 'ch_filter_all' : `ch_t_${t}`))}`, ` data-v="${t}" aria-pressed="${X.filter === t}"`)).join('')}</div>` : '';
        const day = `<h3>${esc(cap(fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })))}${total ? ` <span class="chk-muted">· ${esc(hm(total))}</span>` : ''}</h3>`;
        const body = list.length ? `${timeline(list)}<ul class="chkh-blocks">${list.map(blockHtml).join('')}</ul>` : `<p class="chk-muted">${esc(T('ch_day_none'))}</p>`;
        return `<div class="chk chkh"><h2 class="mi-sr">${esc(T('ch_log_h'))}</h2>${periodBar()}${chips}${calendar(m, sel, known)}<section class="mi-card chkh-day">${day}${body}</section></div>`;
    }

    // ------------------------------------------------------------ acciones
    async function showMap(type, ref, date) {
        const path = type === 'personal' ? `/chkp/where?date=${date}` : type === 'biz' ? `/chk/${encodeURIComponent(ref)}/where?date=${date}` : `/chkt/g/${encodeURIComponent(ref)}/where?date=${date}`;
        const r = await get(`${path}&lang=${H.lang()}`);
        if (r.failed || !window.ChkMine) { H.toast(T('ch_fail')); return; }
        S.modal = { type: 'chk-h-where', title: `${T('ch_where')} · ${fmt(date, { weekday: 'short', day: 'numeric', month: 'short' })}`, html: window.ChkMine.where(r, () => H.lang(), { tiles: true }) };
        H.render();
    }
    const modal = (m) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal chk chkh-map" role="dialog" aria-modal="true"><h2>${esc(m.title)}</h2>${m.html}<button type="button" class="mi-btn block" data-act="modal-close">${esc(T('ch_close'))}</button></div></div>`;
    async function click(act, el) {
        const v = el.dataset.v; const type = el.dataset.type; const ref = el.dataset.ref || '';
        if (act === 'chk-h-range') { if (X.range !== v) { X.range = v; X.offset = 0; X.day = ''; H.render(); } return; }
        if (act === 'chk-h-prev' || act === 'chk-h-next') { const next = X.offset + (act === 'chk-h-prev' ? -1 : 1); if (next <= 0 && next >= -24) { X.offset = next; X.day = ''; H.render(); } return; }
        if (act === 'chk-h-table') { X.table = !X.table; H.render(); return; }
        if (act === 'chk-h-day') { X.day = v; H.render(); return; }
        if (act === 'chk-h-filter') { X.filter = v; H.render(); return; }
        if (act === 'chk-h-retry') { X.key = ''; X.m = null; H.render(); return; }
        if (act === 'chk-h-go') { await O.open(type, 'punch', ref); return; }
        if (act === 'chk-h-stats') { await O.open(type, 'stats', ref); return; }
        if (act === 'chk-h-detail') { await O.open(type, 'days', ref); return; }
        if (act === 'chk-h-map') await showMap(type, ref, v);
    }
    function afterRender() {
        const p = period(); const key = `${p.from}|${p.to}|${modes().join(',')}`;
        if (X.loading !== key && (X.key !== key || Date.now() - X.at > 30000)) load();
    }
    // al volver a entrar se piden de nuevo (una checada recién hecha debe verse)
    const stale = () => { X.at = 0; };
    return { sumView, logView, click, modal, afterRender, reset, stale };
} };
})();
