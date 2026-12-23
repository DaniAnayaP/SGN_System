'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · AVISOS AL TELÉFONO SOLO PARA LO URGENTE (Daniel, 2026-12-22, pieza 3C del Inicio de Umbral). Este archivo SOLO decide «cuántas cosas urgentes tiene esta persona hoy» y «si alguna empieza pronto»; el envío vive en endPersonsPush.js.
//   · Usa las MISMAS reglas que el Inicio: es public/mi-prio.js (auto + build), cargado aquí con require (el archivo sirve igual en el teléfono y en el servidor). Así «urgente» dice lo mismo en la pantalla y en el aviso.
//     Manda, de mayor a menor: el «⋮» de la persona → lo que puso al crear el evento o la nota («¿Qué tan importante es?») → la regla automática con SUS reglas de «Qué es urgente para mí».
//   · Qué mira (lo mínimo, solo LECTURA y solo lo de esa persona): sus eventos y notas con fecha de HOY (si tiene el Calendario abierto), sus deudas de Finanzas que vencen hoy o se atrasaron hasta 7 días y las facturas por pedir que vencen hoy o se atrasaron.
//     Nunca trae textos ni montos: solo id, día, hora, importancia y el tipo. Citas con aliados, Capacitación y fechas especiales NO entran todavía (no viven en el servidor del Calendario).
//   · Cuenta SOLO lo urgente que está en «Atrasado» o «Hoy» (lo mismo que ve con el filtro «Urgente» del Inicio). «Empieza pronto» = urgente de hoy con hora que empieza en 0 a 60 minutos.
//   · Todo se calcula con la HORA LOCAL de la persona (la zona de su teléfono). Este archivo no toca la base ni manda nada.
// ---------------------------------------------------------------------------
const prio = require('./public/mi-prio.js');

const SUMMARY_FROM = 8 * 60;  // el resumen sale desde las 8:00 de SU hora…
const SUMMARY_TO = 11 * 60;   // …y hasta las 11:00 (si el servidor estuvo apagado o el horario sin avisos lo detuvo, sale al terminar; pasadas las 11:00 ya no)
const SOON_MIN = 60;          // «empieza pronto» = en una hora o menos

const safe = (v) => String(v == null ? '' : v).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 34); // la misma regla de llaves que el Inicio (public/mi-home.js)
const two = (n) => String(n).padStart(2, '0');

// «AAAA-MM-DD» y minutos desde las 12 de la noche, en la zona de la persona
function localNow(nowMs, tz) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const o = {};
    for (const p of f.formatToParts(new Date(nowMs))) o[p.type] = p.value;
    return { today: `${o.year}-${o.month}-${o.day}`, min: (Number(o.hour) % 24) * 60 + Number(o.minute) };
}

// Lo que leyó el Calendario (endCalendarRoutes.urgentSource) → los renglones mínimos que entiende mi-prio.js. Mismas llaves que el Inicio, para que el «⋮» de la persona aplique igual.
function rowsOf(src, now) {
    const rows = [];
    const today = now.today; const nowHm = `${two(Math.floor(now.min / 60))}:${two(now.min % 60)}`;
    const s = src && typeof src === 'object' ? src : {};
    for (const e of s.events || []) {
        if (!e || !e.day) continue;
        const last = e.endDay && e.endDay > e.day ? e.endDay : e.day;
        if (last < today || e.day > today) continue;
        if (last === today && (e.endTime || e.time) && (e.endTime || e.time) < nowHm) continue; // el de hoy que ya pasó, ya no cuenta
        rows.push({ key: `cal:${safe(e.id)}:${e.day}`, kind: 'event', importance: e.importance, date: today, time: e.time || '', endTime: e.endTime || '', allDay: !e.time });
    }
    for (const n of s.notes || []) {
        if (!n || !n.day || n.done || n.kind === 'done' || n.kind === 'stepdone') continue;
        const last = n.endDay && n.endDay > n.day ? n.endDay : n.day;
        if (last < today || n.day > today) continue;
        if (last === today && n.time && n.time < nowHm) continue;
        rows.push({ key: `note:${safe(n.id)}:${safe(n.itemId)}:${n.day}`, kind: 'note', importance: n.importance, date: today, time: n.time || '', allDay: false });
    }
    for (const f of s.finance || []) {
        if (!f || !f.day || f.day > today) continue;
        rows.push({ key: `fin:${safe(f.id)}`, kind: 'pay', date: f.day, late: f.day < today });
    }
    const inv = (s.invoices || []).filter((x) => x && x.day && x.day <= today).map((x) => x.day).sort();
    if (inv.length) rows.push({ key: 'inv:open', kind: 'inv', date: inv[0] < today ? today : inv[0], late: inv[0] < today, noDeadline: false });
    return rows;
}

// { count: cuántas cosas urgentes hay en Atrasado + Hoy, soon: cuántas de ellas (con hora) empiezan en 0 a 60 minutos }
// `deps`: calendarRoutes.urgentSource(person, today) y endPriority (list = sus «⋮», rulesOf = sus reglas)
function evaluate({ person, now, calendarRoutes, endPriority }) {
    const src = calendarRoutes && typeof calendarRoutes.urgentSource === 'function' ? calendarRoutes.urgentSource(person, now.today) : {};
    const rows = rowsOf(src, now);
    const marks = endPriority ? endPriority.list(person.id) : {};
    const rules = endPriority ? endPriority.rulesOf(person.id).rules : null;
    let b;
    prio.setRules(rules); // las reglas de ESTA persona (todo es síncrono: nadie más usa el motor mientras tanto)
    try { b = prio.build(rows, marks, now); } finally { prio.setRules(null); }
    const urgent = [...b.late, ...b.today].filter((r) => r.level === 'urgent');
    const soon = urgent.filter((r) => { if (r.kind !== 'event' && r.kind !== 'note') return false; const m = prio.minutesLeft(r, now); return m !== null && m >= 0 && m <= SOON_MIN; });
    return { count: urgent.length, soon: soon.length };
}

module.exports = { evaluate, rowsOf, localNow, SUMMARY_FROM, SUMMARY_TO, SOON_MIN };
