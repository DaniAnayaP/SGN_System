// ---------------------------------------------------------------------------
// «REPORTE» del Checador de Umbral: qué se puede pedir y cómo se vuelve cada día un renglón. La pantalla (filtros, tabla, hoja, descargas) es la de mi-report.js, que sirve para cualquier servicio.
// Las checadas son las mismas de «Análisis» y «Mis checadas» (chk-home.js). Solo define `window.ChkReport`; mi-chk.js lo arma. No tiene rutas propias.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cr_title: 'Registro de horas', cr_foot: 'Es un registro de horas: no calcula sueldo ni es una nómina.', cr_file: 'checador',
        cr_date: 'Día', cr_kind: 'Registro', cr_ctx: 'Detalle', cr_in: 'Entrada', cr_mealout: 'Salió a comer', cr_mealin: 'Regresó', cr_out: 'Salida', cr_meal: 'Comida', cr_break: 'Descanso', cr_worked: 'Horas', cr_target: 'Jornada', cr_extra: 'Extra', cr_late: 'Tarde', cr_place: 'Lugar', cr_note: 'Notas',
        cr_f_extra: 'Con tiempo extra', cr_f_late: 'Con llegada tarde', cr_f_noout: 'Sin salida', cr_f_absent: 'Faltas', cr_absent: 'Falta', cr_noout: 'Sin salida', cr_open: 'Sigue abierto', cr_added: 'Tiempo agregado', cr_fixed: 'Corregida',
        cr_by_kind: 'Registro', cr_by_place: 'Lugar', cr_chart: 'Horas trabajadas',
    },
    en: {
        cr_title: 'Time record', cr_foot: 'This is a record of hours: it does not calculate pay and it is not a payroll.', cr_file: 'time-clock',
        cr_date: 'Day', cr_kind: 'Record', cr_ctx: 'Detail', cr_in: 'Clock in', cr_mealout: 'Meal out', cr_mealin: 'Back', cr_out: 'Clock out', cr_meal: 'Meal', cr_break: 'Break', cr_worked: 'Hours', cr_target: 'Schedule', cr_extra: 'Extra', cr_late: 'Late', cr_place: 'Place', cr_note: 'Notes',
        cr_f_extra: 'With overtime', cr_f_late: 'With late arrival', cr_f_noout: 'No clock out', cr_f_absent: 'Absences', cr_absent: 'Absent', cr_noout: 'No clock out', cr_open: 'Still open', cr_added: 'Added time', cr_fixed: 'Corrected',
        cr_by_kind: 'Record', cr_by_place: 'Place', cr_chart: 'Hours worked',
    },
};

const RANGES = [['week', 'ch_week'], ['fortnight', 'ch_fortnight'], ['half', 'ch_half'], ['month', 'ch_month'], ['year', 'ch_year']];
const minOf = (time, nextDay) => { const m = /^(\d{1,2}):(\d{2})$/.exec(time || ''); return m ? Number(m[1]) * 60 + Number(m[2]) + (nextDay ? 1440 : 0) : null; };
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// cada bloque del modelo de chk-home.js => un renglón
function rowsOf(m, lang, T) {
    const spots = window.ChkSpots;
    const all = m.dates.flatMap((d) => m.blocks[d].flatMap((b) => (b.punches || []).filter((p) => !p.extra)));
    const grouped = spots ? spots.group(all, m.places) : null;
    const placeOf = (b) => {
        const names = (b.punches || []).map((p) => { const s = grouped && grouped.of.get(p); return (s && spots.nameOf(s, lang)) || p.place || ''; }).filter(Boolean);
        return [...new Set(names.map((x) => x.replace(/[\s,]+/g, ' ').trim()))].slice(0, 2).join(', ');
    };
    return m.dates.flatMap((date) => m.blocks[date].map((b) => {
        const d = b.day || {}; const punches = b.punches || [];
        const first = punches.find((p) => p.kind === 'in'); const out = [...punches].reverse().find((p) => p.kind === 'out');
        const mealOut = punches.find((p) => p.kind === 'break_start' && p.meal); const mealIn = punches.find((p) => p.kind === 'break_end' && p.meal);
        const meal = num(d.mealMin); const brk = Math.max(0, num(d.breakMin) - meal); const extra = num(d.extraMin); const late = num(d.lateMin);
        const where = placeOf(b); const visit = b.visit || null;
        const notes = [b.absent ? T('cr_absent') : '', d.noOut ? T('cr_noout') : '', b.ongoing ? T('cr_open') : '', d.fixed ? T('cr_fixed') : '', num(d.addedMin) > 0 ? T('cr_added') : '', visit && visit.note ? visit.note : ''].filter(Boolean).join(' · ');
        return {
            date, kind: b.type, where,
            flags: { extra: extra > 0, late: late > 0, noout: !!d.noOut, absent: !!b.absent },
            c: {
                date, kind: T(`ch_t_${b.type}`), ctx: b.ctx || '',
                in: first ? minOf(first.time, first.nextDay) : null, mealout: mealOut ? minOf(mealOut.time, mealOut.nextDay) : null, mealin: mealIn ? minOf(mealIn.time, mealIn.nextDay) : null, out: out && !b.ongoing ? minOf(out.time, out.nextDay) : null,
                meal: meal || null, break: brk || null, worked: b.absent ? 0 : b.worked, target: (m.tgt[b.type] && m.tgt[b.type][date]) || null, extra: extra || null, late: late || null, place: where, note: notes,
            },
        };
    }));
}

window.ChkReport = { make(H, O) {
    const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const kinds = () => O.modes().map((id) => ({ id, label: T(`ch_t_${id}`) }));
    const col = (id, type, on, total) => ({ id, label: T(`cr_${id}`), type, on, total });
    const provider = {
        prefix: 'chk-r',
        scope: () => { const p = O.person() || {}; return String(p.id || p.publicId || 'me'); },
        title: () => T('cr_title'), foot: () => T('cr_foot'), file: () => T('cr_file'),
        who: () => (O.person() || {}).name || '',
        ranges: RANGES, period: (r, o) => O.home.period(r, o), periodTitle: (r, o) => O.home.periodText(r, o), minOffset: (r) => O.home.minOffset(r),
        kinds,
        filters: () => ['extra', 'late', 'noout', 'absent'].map((id) => ({ id, label: T(`cr_f_${id}`) })),
        columns: () => [col('date', 'date', true), col('kind', 'text', false), col('ctx', 'text', false), col('in', 'clock', true), col('mealout', 'clock', false), col('mealin', 'clock', false), col('out', 'clock', true), col('meal', 'dur', true, true), col('break', 'dur', false, true), col('worked', 'dur', true, true), col('target', 'dur', false, true), col('extra', 'dur', true, true), col('late', 'dur', false, true), col('place', 'text', true), col('note', 'text', false)],
        groups: () => [...(kinds().length > 1 ? [{ id: 'kind', label: T('cr_by_kind') }] : []), { id: 'place', label: T('cr_by_place') }],
        chart: { col: 'worked', title: () => T('cr_chart') },
        load: async ({ from, to, kinds: want }) => { const m = await O.home.load({ from, to }, want); return { rows: rowsOf(m, H.lang(), T) }; },
        paint: () => O.paint(), close: () => O.close(),
    };
    const ui = window.MiReport.make(H, provider);
    const open = () => { const now = O.home.now(); ui.open({ range: now.range, offset: now.offset, kinds: now.filter === 'all' ? [] : [now.filter] }); H.render(); window.scrollTo(0, 0); };
    return {
        isOpen: ui.isOpen, close: ui.close, view: ui.view, modal: ui.modal, afterRender: ui.afterRender,
        click: (act, el) => { if (act === 'chk-r-open') { open(); return; } ui.click(act, el); },
    };
} };
})();
