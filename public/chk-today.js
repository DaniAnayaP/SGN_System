// ---------------------------------------------------------------------------
// CHECADOR PERSONAL · «CHECAR» CLARO Y DE UN VISTAZO (Daniel, 2026-12-22: «Está pantalla no termina de convencerme... potencialicemos esto de checador»).
// Solo para «Checar» en Umbral (App 2, /mi): la de la PERSONA y la de quien checa en un grupo de «Mi equipo» (opts.team, 2026-12-23: horario DEL GRUPO, sin «Pon tu jornada»). La Web y la App 1 siguen con la pantalla de siempre (ChkMine.js): este archivo NO hace nada al cargarse; solo define window.ChkToday.
// chk-personal.js lo usa (si cargó) para pintar la pestaña «Checar»; ChkMine.js sigue haciendo todo lo de verdad: checar, deshacer, ubicación, sin señal y la cola. Aquí solo se DIBUJA distinto:
//   · el estado del día en grande (Fuera de turno / Trabajando desde… / En descanso desde… / Terminaste por hoy) con palabra e ícono (nunca solo color);
//   · el anillo de la jornada («llevas 5 h 12 min de 8 h», «te faltan 2 h 48 min · saldrías a las 5:32 p. m.») SOLO si la persona puso su jornada;
//   · UN botón principal que dice justo lo que toca (Entrada → Salida → Regresé) y, trabajando, dos chicos: «Descanso» y «Comida» (2026-12-23);
//   · al tocar «Salida» faltando horas del día, pide escribir por qué (en un grupo queda «Por autorizar»); nunca bloquea la checada;
//   · la línea de tiempo de hoy. Lo de la semana y el tiempo extra se ve en «Análisis»: aquí solo se captura (Daniel, 2026-12-23);
//   · lo de la ubicación y «no es una nómina» plegado en «Cómo cuidamos tu ubicación» (el texto no cambia, solo está a un toque);
//   · la confirmación al checar (hora, dónde, «Deshacer» 30 s). Sin confeti, sin puntos, sin medallas: solo claridad.
// Todo lo que viene del servidor pasa por esc(). Al servidor solo se le suma `meal` (comida) y `note` (la observación de una salida antes de tiempo).
// ---------------------------------------------------------------------------
(function (root) {
'use strict';
const TEXTS = {
    es: {
        tdStOff: 'Fuera de turno', tdStWork: 'Trabajando', tdStBreak: 'En descanso', tdStDone: 'Terminaste por hoy',
        tdSince: 'desde las {t}', tdSince1: 'desde la {t}',
        tdRingOf: 'de {t} hoy', tdRingBreak: 'de {t} · el descanso no cuenta', tdRingDone: 'jornada cumplida', tdRingToday: 'llevas hoy', tdMark_obl: 'Hoy es descanso obligatorio', tdMark_fes: 'Hoy es festivo', tdMark_asu: 'Hoy es asueto', tdMark_vac: 'Hoy estás de vacaciones', tdMark_inc: 'Hoy tienes incapacidad', tdMark_per: 'Hoy tienes permiso',
        tdRingAria: 'Llevas {w} de {t}', tdRingAriaBreak: 'Llevas {w} de {t}, en descanso', tdRingAriaNo: 'Llevas {w} hoy',
        tdLeft: 'Te faltan {t}', tdExit: 'saldrías a las {h}', tdExit1: 'saldrías a la {h}',
        tdBreakFor: 'Llevas {t} de descanso.', tdOver: 'Ya cumpliste tu jornada. Llevas {t} de tiempo extra.', tdOverZero: 'Ya cumpliste tu jornada.',
        tdGreetAm: 'Buen día.', tdGreetPm: 'Buenas tardes.', tdGreetNight: 'Buenas noches.',
        tdIdleJor: 'Hoy es {d} y tu jornada es de {t}.', tdIdleNoJor: 'Hoy llevas {t}. Cuando pongas tu jornada verás aquí cuánto te falta.',
        tdMeal: 'Comida', tdMealBack: 'Regresé de comer', tdStMeal: 'En comida', tdRingMeal: 'de {t} · la comida no cuenta', tdRingAriaMeal: 'Llevas {w} de {t}, en comida', tdMealFor: 'Llevas {t} de comida.',
        tdTlMeal: 'Comida', tdTlMealOn: 'Comida · llevas {t}', tdTlMealBack: 'Regreso de comer', tdDoneMeal: 'Salida a comer registrada', tdDoneMealBack: 'Regreso de comer registrado',
        tdEarlyH: 'Sales antes de tiempo', tdEarlyP: 'Te faltan {t} para completar tu día. Escribe por qué te vas antes.', tdEarlyPTeam: 'Te faltan {t} para completar tu día. Escribe por qué; quien administra «{g}» lo va a revisar para autorizarlo.',
        tdEarlyL: 'Observación', tdEarlyPh: 'Escribe solo lo necesario', tdEarlyQ1: 'Permiso', tdEarlyQ2: 'Cita', tdEarlyQ3: 'Asunto personal', tdEarlyGo: 'Registrar salida', tdEarlyStay: 'Seguir trabajando', tdEarlyMeal: 'Solo voy a comer', tdNoMealH: 'No has registrado comida', tdNoMealP: '¿Seguro quieres checar tu salida?', tdNoMealGo: 'Sí, checar salida', tdNoMealAlso: 'Además, no has registrado comida hoy.', tdEarlyNeed: 'Escribe la observación para registrar tu salida.',
        tdEarlyTl: 'Faltaron {t}',
        tdDoneLine: 'Hoy trabajaste {t}.', tdDoneExtra: 'Hoy: {t} de tiempo extra.', tdAnother: 'Empezar otro turno',
        tdSetup: 'Termina de configurar · 1 paso', tdSetupBtn: 'Pon tu jornada',
        tdTeamDay: 'Hoy en el grupo: entrada {h} · jornada de {t}', tdTeamIdle: 'Hoy es {d}.', tdTeamIdleWorked: 'Hoy llevas {t}.', tdLate: '{t} tarde',
        tdTlAria: 'Tu día', tdTlIn: 'Entrada', tdYesterday: 'ayer', tdSinceY: 'desde ayer, {t}', tdStDonePrev: 'Turno terminado', tdRingShift: 'en este turno', tdRingOfShift: 'de {t} del turno', tdDoneLineShift: 'En este turno trabajaste {t}.', tdShiftWorked: 'En este turno', tdTlBreak: 'Descanso', tdTlBack: 'Regreso', tdTlDur: 'duró {t}', tdTlWorked: 'trabajaste {t}', tdTlOut: 'Salida', tdTlNow: 'Ahora · {h}', tdTlNowSub: 'llevas {t}', tdTlExit: 'Salida (calculada)', tdTlBreakOn: 'Descanso · llevas {t}', tdTlFrom: 'Desde {h}',
        tdDayH: 'Tu día en 24 horas', tdDayGoal: 'Tu horario: {a} – {b}', tdDayWork: 'Trabajando', tdDayPause: 'Pausa', tdDayWin: 'Horario', tdDayNow: 'Ahora',
        tdDayEmpty: 'Aún no tienes registros hoy.', tdDayOnTime: 'Entraste a tiempo.', tdDayLate: 'Entraste {t} después de tu hora.', tdDayEarly: 'Entraste {t} antes de tu hora.', tdDayIn: 'Trabajado en tu horario: {t}', tdDayOut: 'Fuera: {t}',
        tdDayMeal: 'Comida', tdDayMealWin: 'Puedes comer', tdMealAt: 'Tu comida: {a} – {b}.', tdMealCan: 'Comida: puedes salir de {a} a {b} ({t}).', tdMealNowFixed: 'En comida: regresa a las {h}.', tdMealNowRange: 'En comida: llevas {t} de {l}.', tdMealOver: 'Llevas {t} de comida: {o} más de lo tuyo.', tdMealTook: 'Comida: {t} de {l}.', tdMealTookOver: 'Comida: {t} de {l}; te pasaste {o}.', tdMealOutside: 'Saliste a comer fuera de tu hora.', tdMealPast: 'Ya pasó tu hora de comida.', tdMarkHalf: 'Marca los días de esta quincena', tdMarkMonth: 'Marca los días de este mes', tdMarkBtn: 'Marcarlos', tdIdleUnmarked: 'Hoy llevas {t}.',
        tdTlSwipe: 'Tus marcas de hoy; desliza hacia el lado para ver todo', tdDayNoSched: 'Cuando pongas tu horario se sombrea aquí.', tdDaySetSched: 'Poner mi horario',
        tdExtra: 'Tiempo extra', tdTlExtra: 'Tiempo extra', tdAdded: 'Agregado por ti', tdFace: 'Confirmada', tdNoFace: 'Sin confirmar', tdDayExtra: 'Extra agregado',
        tdFoldOn: 'Ubicación permitida', tdFoldOff: 'Ubicación no permitida', tdLocOn: 'Activar', tdLocOff: 'Ubicación apagada', tdFoldHow: 'Cómo cuidamos tu ubicación',
        tdDoneIn: 'Entrada registrada', tdDoneOut: 'Salida registrada', tdDoneBreak: 'Descanso registrado', tdDoneBack: 'Regreso registrado',
        tdGreetIn: 'Que tengas un buen turno.', tdGreetOut: 'Buen trabajo. Descansa.', tdTodayWorked: 'Hoy trabajaste',
        tdNoGeo: 'Tu celular no dio la ubicación, pero tu checada quedó guardada y cuenta igual.', tdSeeDay: 'Ver mi día', tdBusy: 'Guardando…',
    },
    en: {
        tdStOff: 'Off shift', tdStWork: 'Working', tdStBreak: 'On break', tdStDone: 'You are done for today',
        tdSince: 'since {t}', tdSince1: 'since {t}',
        tdRingOf: 'of {t} today', tdRingBreak: 'of {t} · break time does not count', tdRingDone: 'schedule done', tdRingToday: 'so far today', tdMark_obl: 'Today is an official holiday', tdMark_fes: 'Today is a holiday', tdMark_asu: 'Today is a day off given', tdMark_vac: 'You are on vacation today', tdMark_inc: 'You are on sick leave today', tdMark_per: 'You have permission today',
        tdRingAria: 'You have {w} of {t}', tdRingAriaBreak: 'You have {w} of {t}, on break', tdRingAriaNo: 'You have {w} today',
        tdLeft: '{t} to go', tdExit: 'you could leave at {h}', tdExit1: 'you could leave at {h}',
        tdBreakFor: 'You have been on break for {t}.', tdOver: 'You finished your schedule. You have {t} of overtime.', tdOverZero: 'You finished your schedule.',
        tdGreetAm: 'Good morning.', tdGreetPm: 'Good afternoon.', tdGreetNight: 'Good evening.',
        tdIdleJor: 'Today is {d} and your schedule is {t}.', tdIdleNoJor: 'Today you have {t}. When you set your schedule you will see here how much is left.',
        tdMeal: 'Meal', tdMealBack: 'I am back from my meal', tdStMeal: 'At your meal', tdRingMeal: 'of {t} · meal time does not count', tdRingAriaMeal: 'You have {w} of {t}, at your meal', tdMealFor: 'You have been eating for {t}.',
        tdTlMeal: 'Meal', tdTlMealOn: 'Meal · {t} so far', tdTlMealBack: 'Back from the meal', tdDoneMeal: 'Meal started', tdDoneMealBack: 'Back from the meal saved',
        tdEarlyH: 'You are leaving early', tdEarlyP: 'You are {t} short of your day. Write why you are leaving early.', tdEarlyPTeam: 'You are {t} short of your day. Write why; whoever runs “{g}” will review it to approve it.',
        tdEarlyL: 'Note', tdEarlyPh: 'Write only what is needed', tdEarlyQ1: 'Permission', tdEarlyQ2: 'Appointment', tdEarlyQ3: 'Personal matter', tdEarlyGo: 'Clock out', tdEarlyStay: 'Keep working', tdEarlyMeal: 'I am only going to eat', tdNoMealH: 'You have not logged a meal', tdNoMealP: 'Do you really want to clock out?', tdNoMealGo: 'Yes, clock out', tdNoMealAlso: 'Also, you have not logged a meal today.', tdEarlyNeed: 'Write the note to clock out.',
        tdEarlyTl: '{t} short',
        tdDoneLine: 'Today you worked {t}.', tdDoneExtra: 'Today: {t} of overtime.', tdAnother: 'Start another shift',
        tdSetup: 'Finish setting up · 1 step', tdSetupBtn: 'Set your schedule',
        tdTeamDay: 'Today in the group: starts {h} · {t} day', tdTeamIdle: 'Today is {d}.', tdTeamIdleWorked: 'Today you have {t}.', tdLate: '{t} late',
        tdTlAria: 'Your day', tdTlIn: 'Clock in', tdYesterday: 'yesterday', tdSinceY: 'since yesterday, {t}', tdStDonePrev: 'Shift finished', tdRingShift: 'in this shift', tdRingOfShift: 'of {t} this shift', tdDoneLineShift: 'You worked {t} in this shift.', tdShiftWorked: 'In this shift', tdTlBreak: 'Break', tdTlBack: 'Back', tdTlDur: 'lasted {t}', tdTlWorked: 'you worked {t}', tdTlOut: 'Clock out', tdTlNow: 'Now · {h}', tdTlNowSub: '{t} so far', tdTlExit: 'Clock out (estimated)', tdTlBreakOn: 'Break · {t} so far', tdTlFrom: 'Since {h}',
        tdDayH: 'Your day in 24 hours', tdDayGoal: 'Your hours: {a} – {b}', tdDayWork: 'Working', tdDayPause: 'Pause', tdDayWin: 'Hours', tdDayNow: 'Now',
        tdDayEmpty: 'No punches yet today.', tdDayOnTime: 'You clocked in on time.', tdDayLate: 'You clocked in {t} after your start time.', tdDayEarly: 'You clocked in {t} before your start time.', tdDayIn: 'Worked within your hours: {t}', tdDayOut: 'Outside: {t}',
        tdDayMeal: 'Meal', tdDayMealWin: 'You can eat', tdMealAt: 'Your meal: {a} – {b}.', tdMealCan: 'Meal: you can leave between {a} and {b} ({t}).', tdMealNowFixed: 'At your meal: be back at {h}.', tdMealNowRange: 'At your meal: {t} of {l}.', tdMealOver: 'You have been {t} at your meal: {o} over yours.', tdMealTook: 'Meal: {t} of {l}.', tdMealTookOver: 'Meal: {t} of {l}; {o} over.', tdMealOutside: 'You left for your meal outside your time.', tdMealPast: 'Your meal time has passed.', tdMarkHalf: 'Mark the days of this half month', tdMarkMonth: 'Mark the days of this month', tdMarkBtn: 'Mark them', tdIdleUnmarked: 'Today you have {t}.',
        tdTlSwipe: 'Your punches today; slide sideways to see it all', tdDayNoSched: 'When you set your hours they are shaded here.', tdDaySetSched: 'Set my hours',
        tdExtra: 'Overtime', tdTlExtra: 'Overtime', tdAdded: 'Added by you', tdFace: 'Confirmed', tdNoFace: 'Not confirmed', tdDayExtra: 'Added overtime',
        tdFoldOn: 'Location allowed', tdFoldOff: 'Location not allowed', tdLocOn: 'Turn on', tdLocOff: 'Location off', tdFoldHow: 'How we protect your location',
        tdDoneIn: 'Clock-in saved', tdDoneOut: 'Clock-out saved', tdDoneBreak: 'Break saved', tdDoneBack: 'Back from break saved',
        tdGreetIn: 'Have a good shift.', tdGreetOut: 'Good work. Rest well.', tdTodayWorked: 'Today you worked',
        tdNoGeo: 'Your phone did not give the location, but your punch was saved and counts the same.', tdSeeDay: 'See my day', tdBusy: 'Saving…',
    },
};
const MIN = 60000;

// ============================== LO QUE SE CALCULA (puro: se prueba en Node) ==============================
// Las checadas de «Hoy» que el servidor ya manda (st.punches). Con el turno cerrado solo cuentan las de hoy (un turno viejo que se olvidó abierto no se mezcla).
const todayPunches = (st) => {
    const all = (Array.isArray(st.punches) ? st.punches : []).filter((p) => p && p.kind !== 'open');
    return st.open ? all : all.filter((p) => !p.localDate || p.localDate >= (st.shiftDate || st.today)); // la jornada que empezó ayer conserva su entrada
};
// Un rato que la persona anotó a mano («Agregar tiempo extra»): cuenta en las horas, pero no es su entrada ni su salida del turno
const isExtra = (p) => Array.isArray(p.flags) && p.flags.includes('extra');
const faceOf = (p) => (Array.isArray(p.flags) && p.flags.includes('face') ? { face: true } : {}); // confirmada con Face ID o huella
// ¿Ya marcó comida hoy? (`mealMarked`: la marcada sin señal, que todavía no viene en la lista)
const hadMeal = (st) => !!st.mealMarked || !!st.onMeal || todayPunches(st).some((p) => p.kind === 'break_start' && !!p.meal);
const lastIn = (punches) => { for (let i = punches.length - 1; i >= 0; i -= 1) if (punches[i].kind === 'in') return i; return -1; };
// Minutos trabajados del turno que sigue abierto, sumando solo los tramos fuera de descanso (para el turno que empezó otro día: el servidor cuenta por día de entrada)
function sessionWorkedMin(punches, now) {
    const i = lastIn(punches); if (i < 0) return 0;
    let t0 = Date.parse(punches[i].at); let running = true; let ms = 0;
    for (let k = i + 1; k < punches.length; k += 1) {
        const p = punches[k]; const at = Date.parse(p.at);
        if (!Number.isFinite(at)) continue;
        if (p.kind === 'break_start' && running) { ms += at - t0; running = false; } else if (p.kind === 'break_end' && !running) { t0 = at; running = true; } else if (p.kind === 'out' && running) { ms += at - t0; running = false; }
    }
    if (running && Number.isFinite(t0)) ms += now - t0;
    return Math.max(0, Math.floor(ms / MIN));
}
// Las horas de la línea de tiempo: un renglón por marca, y el que CIERRA algo dice cuánto duró (Daniel, 2026-12-23: «que estén separados, y que cuando algo cierre es donde pone cuánto duró»):
// «Regreso» → lo que duró el descanso o la comida; «Salida» → lo trabajado desde su entrada, sin pausas
function timelineOf(punches, m) {
    const items = [];
    let pause = NaN; let from = NaN; let worked = 0; let inside = false; // inside = hay una entrada abierta
    const used = new Set();
    for (let i = 0; i < punches.length; i += 1) {
        const p = punches[i]; const at = Date.parse(p.at);
        if (isExtra(p)) {
            if (p.kind !== 'in' || used.has(p.id)) continue;
            const end = punches.find((q, k) => k > i && q.kind === 'out' && isExtra(q) && !used.has(q.id)); if (!end) continue;
            used.add(p.id); used.add(end.id);
            items.push({ k: 'extra', pid: end.id, from: p.localMin, to: end.localMin, dur: Math.max(0, Math.round((Date.parse(end.at) - at) / MIN)), note: end.note || '', ...(p.localDate && m.today && p.localDate < m.today ? { prev: true } : {}) });
            continue;
        }
        if (p.kind === 'in') { inside = true; from = at; worked = 0; pause = NaN; }
        else if (p.kind === 'break_start') { pause = at; if (from <= at) worked += at - from; from = NaN; }
        else if (p.kind === 'break_end') from = at;
        if (p.kind === 'in') items.push({ k: 'in', ...faceOf(p), pid: p.id, min: p.localMin, inside: p.inside, geoState: p.geoState, ...(p.localDate && m.today && p.localDate < m.today ? { prev: true } : {}) });
        else if (p.kind === 'break_start') {
            const n = punches[i + 1];
            const meal = p.meal ? { meal: true } : {};
            if (n && n.kind === 'break_end') items.push({ k: 'break', ...faceOf(p), pid: p.id, from: p.localMin, ...meal }); else items.push({ k: 'break', ...faceOf(p), pid: p.id, from: p.localMin, min: Math.max(0, Math.floor((m.now - at) / MIN)), ongoing: true, ...meal });
        }
        if (p.kind === 'break_end') { items.push({ k: 'back', ...faceOf(p), pid: p.id, min: p.localMin, ...(Number.isFinite(pause) ? { dur: Math.max(0, Math.round((at - pause) / MIN)) } : {}), ...(p.meal ? { meal: true } : {}) }); pause = NaN; }
        else if (p.kind === 'out') {
            if (inside && from <= at) worked += at - from;
            items.push({ k: 'out', ...faceOf(p), pid: p.id, min: p.localMin, inside: p.inside, geoState: p.geoState, ...(inside ? { worked: Math.max(0, Math.floor(worked / MIN)) } : {}), ...(p.earlyMin > 0 ? { earlyMin: p.earlyMin, note: p.note || '', auth: p.auth || '', covered: !!p.covered } : {}) });
            inside = false; from = NaN; worked = 0; pause = NaN;
        }
    }
    if (m.phase === 'working') { items.push({ k: 'now', at: m.now, worked: m.workedMin }); if (m.exitAt) items.push({ k: 'exit', at: m.exitAt }); }
    return items;
}
// ---- «Tu día en 24 horas» (Daniel, 2026-12-23: «ver el comportamiento del día con el objetivo») ----
// Los tramos del día en minutos 0..1440: trabajando ('w') y en pausa ('p', descanso o comida). Lo que venía de ayer empieza en 0; lo que sigue abierto llega hasta «ahora».
function dayBars(punches, today, nowMin, open) {
    const out = []; let cur = null;
    const at = (p) => Number(p.localMin) + (p.localDate && today && p.localDate < today ? -1440 : 0);
    const close = (to, running) => { if (!cur) return; if (to >= 0) { const from = Math.max(0, cur.from); const end = Math.min(1440, to); if (end >= from) out.push({ k: cur.k, from, to: end, ...(running ? { open: true } : {}) }); } cur = null; };
    punches.forEach((p) => {
        const t = at(p); if (!Number.isFinite(t)) return;
        close(t);
        if (p.kind === 'in' || p.kind === 'break_end') cur = { k: isExtra(p) ? 'x' : 'w', from: t }; else if (p.kind === 'break_start') cur = { k: 'p', from: t };
    });
    if (open) close(nowMin, true);
    // un tramo de 0 minutos pegado al anterior no se distingue (y taparía al que sí se ve); uno suelto (entró y salió en el mismo minuto) se queda como rayita
    return out.filter((b, i) => b.to > b.from || b.open || !out.slice(0, i).some((a) => a.to === b.from));
}
// El horario objetivo y cuánto de lo trabajado cayó dentro. Persona: st.sched (lo que puso en «Mi horario»; sin hora de salida, entrada + sus horas). Grupo: la entrada y las horas del grupo.
function dayOf(st, punches, now) {
    const d = new Date(now); const nowMin = d.getHours() * 60 + d.getMinutes();
    const target = Math.max(0, Number(st.targetMin) || 0);
    const team = !st.sched && Number.isInteger(st.startMin);
    const rest = !!st.jornadaDefined && !target;
    let win = null;
    if (team) { if (st.jornadaDefined && target) win = { from: st.startMin, to: (st.startMin + target) % 1440 }; }
    else if (st.sched && Number.isInteger(st.sched.startMin) && !rest) {
        const from = st.sched.startMin; const to = Number.isInteger(st.sched.endMin) ? st.sched.endMin : target ? (from + target) % 1440 : null;
        if (to !== null && to !== from) win = { from, to };
    }
    const bands = !win ? [] : win.to > win.from ? [[win.from, win.to]] : [[0, win.to], [win.from, 1440]].filter((b) => b[1] > b[0]); // turno de noche: dos pedazos
    const bars = dayBars(punches, st.today, nowMin, !!st.open);
    const worked = bars.filter((b) => b.k !== 'p');
    const total = worked.reduce((a, b) => a + (b.to - b.from), 0);
    const inside = worked.reduce((a, b) => a + bands.reduce((s, w) => s + Math.max(0, Math.min(b.to, w[1]) - Math.max(b.from, w[0])), 0), 0);
    const first = punches.find((p) => p.kind === 'in' && !isExtra(p) && (!p.localDate || p.localDate === st.today));
    const delta = win && first ? ((Number(first.localMin) - win.from + 2160) % 1440) - 720 : null; // − antes · + después
    const meal = !team && win && st.sched.meal ? st.sched.meal : null; // { mode: 'fixed'|'range', from, to, len }
    return { nowMin, team, rest, win, meal, bands, bars, inside, outside: win ? Math.max(0, total - inside) : 0, delta, hasSched: !!(st.sched && Number.isInteger(st.sched.startMin)) };
}
// Qué decir de la comida: solo avisa, nunca bloquea (Daniel: «un tiempo para poder tomar la comida, ejemplo desde las 10 am hasta las 3 pm solo 1 hr»). `meals` = los tramos de comida de hoy (de la lista de marcas).
// Devuelve { key, warn, ... } o null. Los minutos se cuentan desde la entrada del horario, para que un turno de noche no se voltee.
function mealNote(d, meals, phase) {
    const ml = d.meal; if (!ml) return null;
    const rel = (t) => (t - d.win.from + 1440) % 1440;
    const taken = meals.reduce((a, b) => a + b.min, 0);
    if (meals.some((x) => x.ongoing)) {
        if (taken > ml.len + 5) return { key: 'tdMealOver', warn: true, t: taken, o: taken - ml.len };
        return ml.mode === 'fixed' ? { key: 'tdMealNowFixed', h: ml.to } : { key: 'tdMealNowRange', t: taken, l: ml.len };
    }
    if (meals.length) {
        const out = rel(meals[0].from) < rel(ml.from) - 10 || rel(meals[0].from) > rel(ml.to) + 10;
        return taken > ml.len + 5 ? { key: 'tdMealTookOver', warn: true, t: taken, o: taken - ml.len, l: ml.len } : { key: 'tdMealTook', t: taken, l: ml.len, outside: out };
    }
    if (phase === 'done') return null;
    const passed = phase === 'working' && rel(d.nowMin) > rel(ml.to) && rel(d.nowMin) <= rel(d.win.to);
    if (passed) return { key: 'tdMealPast' };
    return ml.mode === 'fixed' ? { key: 'tdMealAt', a: ml.from, b: ml.to } : { key: 'tdMealCan', a: ml.from, b: ml.to, t: ml.len };
}
// st = lo que contesta /state; o = { now, stAt (cuándo se vio ese st) }
function model(st, o) {
    const now = o.now; const stAt = o.stAt || now;
    const punches = todayPunches(st);
    const open = !!st.open; const onBreak = open && !!st.onBreak;
    const defined = !!st.jornadaDefined; const target = Math.max(0, Number(st.targetMin) || 0);
    const real = punches.filter((p) => !isExtra(p));
    const li = lastIn(real); const inP = li >= 0 ? real[li] : null;
    const last = real.length ? real[real.length - 1] : null;
    const done = !open && !!last && last.kind === 'out';
    const phase = open ? (onBreak ? 'break' : 'working') : done ? 'done' : 'idle';
    const startedToday = !open || !inP || !inP.localDate || inP.localDate === st.today;
    const base = Math.max(0, Number(st.workedMin) || 0);
    let workedMin;
    if (open && !startedToday) workedMin = sessionWorkedMin(real, now);
    else workedMin = open && !onBreak ? base + Math.max(0, Math.floor((now - stAt) / MIN)) : base;
    const prevDay = !!(st.shiftDate && st.today && st.shiftDate < st.today); // la jornada que se ve empezó ayer (pasó de la medianoche)
    const ring = defined && target > 0 && (startedToday || prevDay);
    const pct = ring ? Math.min(1, workedMin / target) : 0;
    const over = ring && workedMin >= target && workedMin > 0;
    const overMin = ring ? Math.max(0, workedMin - target) : 0;
    const leftMin = ring ? Math.max(0, target - workedMin) : 0;
    const exitAt = phase === 'working' && ring && leftMin > 0 ? now + leftMin * MIN : 0;
    const bs = onBreak ? [...real].reverse().find((p) => p.kind === 'break_start') : null;
    const breakMin = onBreak ? Math.max(0, Math.floor((now - Date.parse(bs ? bs.at : st.since || '')) / MIN) || 0) : 0;
    const m = { prevDay, today: st.today, now, phase, meal: onBreak && !!st.onMeal, workedMin, targetMin: target, defined, ring, pct, over, overMin, leftMin, exitAt, breakMin, startedToday, sinceMin: inP ? inP.localMin : null, breakFromMin: bs ? bs.localMin : null, doneMin: done ? last.localMin : null, extraMin: Math.max(0, Number(st.extraMin) || 0), lateMin: startedToday || prevDay ? Math.max(0, Number(st.lateMin) || 0) : 0 };
    m.timeline = timelineOf(punches, m);
    m.day = dayOf(st, punches, now);
    return m;
}
// ¿Cuánto le faltaría si sale AHORA? 0 = nada que preguntar (sin jornada ese día, ya cumplió, o le falta menos que la tolerancia). El servidor manda lo que faltaba al verlo (shiftLeftMin) y aquí se le resta lo que ha corrido.
function shortNow(st, now) {
    if (!st || !st.open || !(st.shiftTarget > 0)) return 0;
    const ran = st.onBreak ? 0 : Math.max(0, Math.floor((now - (st.seenAt || now)) / MIN));
    const left = st.shiftLeftMin - ran;
    return left > (Number(st.earlyTolMin) || 0) ? left : 0;
}
const RING_C = 2 * Math.PI * 50;
const ringOffset = (pct) => Math.round(RING_C * (1 - Math.max(0, Math.min(1, pct))) * 10) / 10;
const hour12 = (min) => (Math.floor(min / 60) % 12) || 12;
const greetKey = (hour) => (hour < 12 ? 'tdGreetAm' : hour < 19 ? 'tdGreetPm' : 'tdGreetNight');

// ============================== LO QUE SE DIBUJA ==============================
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    off: svg('<circle cx="12" cy="12" r="7"/>'),
    meal: svg('<path d="M6 3v5.5a3 3 0 0 0 6 0V3M9 3v18M18 3c-2 1.5-3 4.5-3 9h3v9"/>'),
    work: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>'),
    brk: svg('<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M12 3.5v2"/>'),
    ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    inn: svg('<path d="M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/>'),
    out: svg('<path d="M14 7l5 5-5 5M19 12H8M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/>'),
    pin: svg('<path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>'),
    warn: svg('<path d="M12 4l9 16H3z M12 10v4.5M12 17.5h.01"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
};

function make(opts = {}) {
    const scope = opts.scope || 'x';
    const TEAM = !!opts.team; const gname = () => (opts.gname ? opts.gname() : ''); // quien checa en un grupo: manda el horario del grupo
    const X = { stRef: null, stAt: 0, fold: false, dismissed: null, timer: 0, miss: 0 };
    // DÓNDE CHECÓ HOY (chk-spots.js; Daniel, 2026-12-23: «y mismo caso en checar»): la lista de hoy no trae la ubicación, así que se pide aparte y NO se guarda en el teléfono
    const where = opts.where && typeof window !== 'undefined' && window.ChkSpots ? opts.where : null;
    const W = { key: '', at: 0, loading: '', punches: [], places: [], failedAt: 0, c: null };
    const attr = (v) => String(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
    const repaint = () => { const c = W.c; if (!c || c.S.tab !== 'punch') return; const r = c.root(); if (r && r.isConnected && r.querySelector('.ctd')) c.draw(); };
    const spots = where ? window.ChkSpots.make({ api: where.api, lang: where.lang, toast: where.toast, fail: where.fail, paint: repaint, saved: (place) => { W.places = [...W.places, place]; }, attrs: (kind, value) => `data-a="p:w-${kind}" data-act="chk-p-w${kind}"${value === undefined ? '' : ` data-v="${attr(value)}"`}` }) : null;
    function loadWhere(c, st) {
        const from = st.shiftDate || st.today; const list = st.punches || [];
        if (!spots || !from || !st.today || !list.length) return;
        const key = `${from}|${st.today}|${list.map((p) => p.id).join(',')}|${window.ChkSpots.rev}`;
        // también se vuelve a preguntar pasado un rato: pudo cambiar sus lugares en Mi perfil
        if ((W.key === key && Date.now() - W.at < 30000) || W.loading === key || Date.now() - W.failedAt < 30000) return;
        W.loading = key;
        Promise.all([where.api('GET', where.daysPath(`from=${from}&to=${st.today}&tz=${c.tzNow()}`)), where.api('GET', '/chkp/places')]).then(([d, p]) => {
            W.punches = ((d && d.days) || []).flatMap((day) => (day.punches || []).filter((x) => !x.extra).map((x) => ({ ...x, day: day.date })));
            W.places = (p && p.places) || []; W.key = key; W.at = Date.now(); W.loading = ''; repaint();
        }, (e) => { W.loading = ''; W.failedAt = Date.now(); if (e && e.code === 'UNAUTHENTICATED') where.fail(e, true); });
    }
    // los lugares de las marcas que se ven hoy (null mientras no se sabe dónde fueron)
    function spotsNow(st) {
        if (!spots || !W.punches.length) return null;
        const ids = new Set((st.punches || []).map((p) => p.id));
        const mine = W.punches.filter((p) => ids.has(p.id)); if (!mine.length) return null;
        const sp = spots.begin(`${st.shiftDate}|${st.today}`, mine, W.places);
        const byId = new Map(mine.map((p) => [p.id, p]));
        return { sp, row: (id) => (byId.has(id) ? spots.row(sp, byId.get(id)) : ''), key: (id) => { const s = byId.has(id) && sp.of.get(byId.get(id)); return s ? s.key : ''; } };
    }
    function whereHtml(at, m) {
        const card = at ? spots.card(at.sp, W.places, { today: !m.prevDay }) : '';
        return card ? `<section class="ctd-day ctd-where">${card}</section>` : '';
    }
    const noLoc = () => { try { return localStorage.getItem(`chk.noloc.${scope}`) === '1'; } catch { return false; } };
    const clock12 = (c, ms) => new Date(ms).toLocaleTimeString(c.loc(), { hour: 'numeric', minute: '2-digit' });
    const sinceText = (c, min) => c.T(hour12(min) === 1 ? 'tdSince1' : 'tdSince', { t: c.clock(min) });
    const fromText = (c, h) => c.T('tdTlFrom', { h });

    // ---- piezas ----
    function pillHtml(c, m) {
        const esc = c.esc; let cls = 'o'; let icon = IC.off; let label = c.T('tdStOff'); let more = '';
        if (m.phase === 'working') { cls = 'w'; icon = IC.work; label = c.T('tdStWork'); more = m.sinceMin != null ? (m.prevDay ? c.T('tdSinceY', { t: c.clock(m.sinceMin) }) : sinceText(c, m.sinceMin)) : ''; } else if (m.phase === 'break') { cls = 'b'; icon = m.meal ? IC.meal : IC.brk; label = c.T(m.meal ? 'tdStMeal' : 'tdStBreak'); more = m.breakFromMin != null ? sinceText(c, m.breakFromMin) : ''; } else if (m.phase === 'done') { cls = 'w'; icon = IC.ok; label = c.T(m.prevDay ? 'tdStDonePrev' : 'tdStDone'); more = m.doneMin != null ? c.clock(m.doneMin) : ''; }
        return `<p class="ctd-st ctd-st-${cls}">${icon}<span>${esc(label)}${more ? ` <em>${esc(more)}</em>` : ''}</span></p>`;
    }
    function ringHtml(c, m) {
        const esc = c.esc; const tone = m.phase === 'break' ? 'bl' : (m.phase === 'done' || m.pct >= 1) ? 'g' : '';
        const sub = m.phase === 'break' ? c.T(m.meal ? 'tdRingMeal' : 'tdRingBreak', { t: c.minText(m.targetMin) }) : m.over ? c.T('tdRingDone') : c.T(m.prevDay ? 'tdRingOfShift' : 'tdRingOf', { t: c.minText(m.targetMin) });
        const aria = m.phase === 'break' ? c.T(m.meal ? 'tdRingAriaMeal' : 'tdRingAriaBreak', { w: c.minText(m.workedMin), t: c.minText(m.targetMin) }) : c.T('tdRingAria', { w: c.minText(m.workedMin), t: c.minText(m.targetMin) });
        const dash = m.pct > 0 ? `<circle class="ctd-pg${tone ? ` ctd-pg-${tone}` : ''}" cx="60" cy="60" r="50" stroke-dasharray="${RING_C.toFixed(2)}" stroke-dashoffset="${ringOffset(m.pct)}"/>` : '';
        return `<div class="ctd-ringw"><svg class="ctd-ring" viewBox="0 0 120 120" role="img" aria-label="${esc(aria)}"><circle class="ctd-tr" cx="60" cy="60" r="50"/>${dash}</svg><div class="ctd-rc"><b${c.minText(m.workedMin).length > 10 ? ' class="ctd-long"' : ''}>${esc(c.minText(m.workedMin))}</b><span>${esc(sub)}</span></div></div>`;
    }
    function leftHtml(c, m, st) {
        const esc = c.esc;
        if (m.phase === 'break') return `<p class="ctd-left">${esc(c.T(m.meal ? 'tdMealFor' : 'tdBreakFor', { t: c.minText(m.breakMin) }))}</p>`;
        if (m.phase === 'working') {
            // sin jornada ya se ve en grande «llevas hoy»: no se repite. En un día que marcó en su año (vacaciones, festivo…) sí se dice
            if (!m.ring) return st.dayMark && st.dayMark !== 'rest' ? `<p class="ctd-left"><b>${esc(c.T(`tdMark_${st.dayMark}`))}.</b> ${esc(c.T('pRestText'))}</p>` : '';
            if (m.over) return `<p class="ctd-left">${esc(m.overMin > 0 ? c.T('tdOver', { t: c.minText(m.overMin) }) : c.T('tdOverZero'))}</p>`;
            const h = clock12(c, m.exitAt); const one = new Date(m.exitAt).getHours() % 12 === 1;
            return `<p class="ctd-left">${esc(c.T('tdLeft', { t: c.minText(m.leftMin) }))} · ${esc(c.T(one ? 'tdExit1' : 'tdExit', { h }))}</p>`;
        }
        if (m.phase === 'done') return m.extraMin > 0 || m.ring ? `<p class="ctd-left">${esc(m.extraMin > 0 ? c.T('tdDoneExtra', { t: c.minText(m.extraMin) }) : c.T(m.prevDay ? 'tdDoneLineShift' : 'tdDoneLine', { t: c.minText(m.workedMin) }))}</p>` : '';
        // fuera de turno
        if (TEAM) {
            const line = m.workedMin > 0 ? c.T('tdTeamIdleWorked', { t: c.minText(m.workedMin) }) : c.T('tdTeamIdle', { d: new Date().toLocaleDateString(c.loc(), { weekday: 'long' }) });
            return `<p class="ctd-left"><b>${esc(c.T(greetKey(new Date().getHours())))}</b> ${esc(line)}</p>`;
        }
        if (m.ring) {
            const d = new Date().toLocaleDateString(c.loc(), { weekday: 'long' });
            return `<p class="ctd-left"><b>${esc(c.T(greetKey(new Date().getHours())))}</b> ${esc(c.T('tdIdleJor', { d, t: c.minText(m.targetMin) }))}</p>`;
        }
        if (st.jornadaDefined && !(Number(st.targetMin) > 0)) return `<p class="ctd-left"><b>${esc(st.dayMark && st.dayMark !== 'rest' ? c.T(`tdMark_${st.dayMark}`) : c.T('pRest'))}.</b> ${esc(c.T('pRestText'))}</p>`;
        return `<p class="ctd-left">${esc(c.T(st.planUnmarked ? 'tdIdleUnmarked' : 'tdIdleNoJor', { t: c.minText(m.workedMin) }))}</p>`;
    }
    function heroHtml(c, m, st) {
        const big = m.ring ? ringHtml(c, m) : (m.phase !== 'idle' || m.workedMin > 0) ? `<div class="ctd-bigw"><b>${c.esc(c.minText(m.workedMin))}</b><span>${c.esc(c.T(m.prevDay ? 'tdRingShift' : 'tdRingToday'))}</span></div>` : '';
        return `<section class="ctd-hero" data-ctd-blk="hero">${pillHtml(c, m)}${big}${leftHtml(c, m, st)}</section>`;
    }
    function actsHtml(c, m) {
        const T = c.T; const esc = c.esc; const busy = !!c.S.busy; const dis = busy ? ' disabled' : '';
        const lab = (k) => (busy ? T('tdBusy') : T(k));
        const bb = (a, cls, icon, key, act) => `<button type="button" class="ctd-bb ${cls}" data-a="${a}" data-act="${act}"${dis}>${icon}<span>${esc(lab(key))}</span></button>`;
        const bs = (a, icon, key, act) => `<button type="button" class="ctd-bs" data-a="${a}" data-act="${act}"${dis}>${icon}<span>${esc(T(key))}</span></button>`;
        if (m.phase === 'working') return `<div class="ctd-acts ctd-three">${bb('out', 'ctd-out', IC.out, 'out', 'chk-out')}${bs('break_start', IC.brk, 'breakStart', 'chk-break')}${bs('meal_start', IC.meal, 'tdMeal', 'chk-meal')}</div>`;
        if (m.phase === 'break') return `<div class="ctd-acts">${bb('break_end', 'ctd-ret', IC.inn, m.meal ? 'tdMealBack' : 'breakEnd', 'chk-break')}${bs('out', IC.out, 'out', 'chk-out')}</div>`;
        // «Agregar tiempo extra» (sin turno abierto): chico, debajo del botón principal. La persona lo anota ('p:xtopen'); en un grupo se manda a autorizar ('extra')
        const xt = opts.canExtra ? `<button type="button" class="ctd-xt" data-a="${opts.canExtra === 'send' ? 'extra' : 'p:xtopen'}" data-act="${opts.canExtra === 'send' ? 'chk-extra' : 'chk-p-xtopen'}"${dis}>${IC.plus}<span>${esc(T('xtOpen'))}</span></button>` : '';
        if (m.phase === 'done') return `<div class="ctd-acts ctd-one"><button type="button" class="ctd-bb ctd-quiet" data-a="in" data-act="chk-in"${dis}>${IC.inn}<span>${esc(lab('tdAnother'))}</span></button></div>${xt}`;
        return `<div class="ctd-acts ctd-one">${bb('in', '', IC.inn, 'in', 'chk-in')}</div>${xt}`;
    }
    function chipOf(c, p) {
        const esc = c.esc;
        if (!p) return '';
        if (p.inside === true) return `<span class="ctd-chip ctd-chip-ok">${IC.pin}${esc(c.T('inside'))}</span>`;
        if (p.inside === false) return `<span class="ctd-chip ctd-chip-wn">${IC.pin}${esc(c.T('outside'))}</span>`;
        if (p.geoState && p.geoState !== 'ok') return `<span class="ctd-chip ctd-chip-wn">${IC.pin}${esc(c.T('noLoc'))}</span>`;
        return '';
    }
    // la salida antes de tiempo: cuánto faltó, la observación y (en un grupo) si ya la autorizaron
    const whyHtml = (c, p) => (p.earlyMin > 0 ? `<p class="ctd-why${p.note ? ' ctd-why-note' : ''}">${c.esc(c.T('tdEarlyTl', { t: c.minText(p.earlyMin) }))}${p.note ? ` · “${c.esc(p.note)}”` : ''} ${c.earlyChip ? c.earlyChip(p) : ''}</p>` : '');
    function tlHtml(c, m, at) {
        const esc = c.esc; if (!m.timeline.length) return '';
        // en cada marca, su apodo o su calle; «Dentro/Fuera» solo sale si no se sabe el lugar (en un grupo, «Fuera» se avisa igual)
        const spot = (id) => (at && id ? at.row(id) : '');
        const ok = (it) => (it.face ? ` <span class="ctd-chip ctd-chip-ok">✓ ${esc(c.T('tdFace'))}</span>` : '');
        const tag = (it) => { const s = spot(it.pid); return `${ok(it)}${s ? `${TEAM && it.inside === false ? chipOf(c, it) : ''}${s}` : chipOf(c, it)}`; };
        const firstIn = m.timeline.find((x) => x.k === 'in');
        const late = (it) => (TEAM && it === firstIn && m.lateMin > 0 ? ` <span class="ctd-chip ctd-chip-wn">${esc(c.T('tdLate', { t: c.minText(m.lateMin) }))}</span>` : '');
        const li = m.timeline.map((it) => {
            if (it.k === 'in') return `<li><span class="ctd-dt"></span><div><b>${esc(c.clock(it.min))}</b> ${esc(c.T('tdTlIn'))}${it.prev ? ` <span class="ctd-tm">· ${esc(c.T('tdYesterday'))}</span>` : ''} ${late(it)}${tag(it)}</div></li>`;
            if (it.k === 'out') return `<li><span class="ctd-dt"></span><div><b>${esc(c.clock(it.min))}</b> ${esc(c.T('tdTlOut'))}${it.worked === undefined ? '' : ` <span class="ctd-tm">· ${esc(c.T('tdTlWorked', { t: c.minText(it.worked) }))}</span>`} ${tag(it)}${whyHtml(c, it)}</div></li>`;
            if (it.k === 'back') return `<li><span class="ctd-dt ctd-dt-br"></span><div><b>${esc(c.clock(it.min))}</b> ${esc(c.T(it.meal ? 'tdTlMealBack' : 'tdTlBack'))}${it.dur === undefined ? '' : ` <span class="ctd-tm">· ${esc(c.T('tdTlDur', { t: c.minText(it.dur) }))}</span>`}${ok(it)}${spot(it.pid)}</div></li>`;
            if (it.k === 'break') {
                if (it.ongoing) return `<li><span class="ctd-dt ctd-dt-br ctd-dt-now"></span><div><b>${esc(fromText(c, c.clock(it.from)))}</b> <span class="ctd-tm">${esc(c.T(it.meal ? 'tdTlMealOn' : 'tdTlBreakOn', { t: c.minText(it.min) }))}</span>${spot(it.pid)}</div></li>`;
                return `<li><span class="ctd-dt ctd-dt-br"></span><div><b>${esc(c.clock(it.from))}</b> ${esc(c.T(it.meal ? 'tdTlMeal' : 'tdTlBreak'))}${ok(it)}${spot(it.pid)}</div></li>`;
            }
            if (it.k === 'extra') return `<li><span class="ctd-dt ctd-dt-xt"></span><div><b>${esc(`${c.clock(it.from)} – ${c.clock(it.to)}`)}</b> ${esc(c.T('tdTlExtra'))} <span class="ctd-tm">· ${esc(c.minText(it.dur))}${it.prev ? ` · ${esc(c.T('tdYesterday'))}` : ''}</span> <span class="ctd-chip ctd-chip-xt">${esc(c.T('tdAdded'))}</span>${it.note ? ` <span class="ctd-tm">“${esc(it.note)}”</span>` : ''}</div></li>`;
            if (it.k === 'now') return `<li><span class="ctd-dt ctd-dt-now"></span><div><b>${esc(c.T('tdTlNow', { h: clock12(c, it.at) }))}</b> <span class="ctd-tm">${esc(c.T('tdTlNowSub', { t: c.minText(it.worked) }))}</span></div></li>`;
            return `<li class="ctd-fut"><span class="ctd-dt ctd-dt-fut"></span><div><b>${esc(clock12(c, it.at))}</b> ${esc(c.T('tdTlExit'))}</div></li>`;
        }).join('');
        // una línea por marca: si no cabe, la lista se desliza hacia el lado (Daniel, 2026-12-23: «que no se hagan 2 líneas, sino que se haga la barra desplazable»); la barrita dice por dónde va (el iPhone esconde la suya)
        return `<div class="ctd-tlw" data-ctd-blk="tl"><div class="ctd-tlsc" tabindex="0" role="region" aria-label="${esc(c.T('tdTlSwipe'))}"><ol class="ctd-tl" aria-label="${esc(c.T('tdTlAria'))}">${li}</ol></div><div class="ctd-sbar" aria-hidden="true" hidden><i></i></div></div>`;
    }
    // se queda donde la dejó aunque la pantalla se vuelva a pintar; la barrita también se puede arrastrar
    function wireTl(c) {
        const r = c.root(); const sc = r && r.querySelector('.ctd-tlsc'); const bar = sc && sc.nextElementSibling; const th = bar && bar.firstElementChild;
        if (!sc || !th || sc.dataset.wired) return;
        sc.dataset.wired = '1';
        const move = () => {
            const all = sc.scrollWidth; const see = sc.clientWidth;
            bar.hidden = all <= see + 1;
            if (bar.hidden) return;
            th.style.width = `${(see / all) * 100}%`;
            // al jalar más allá del final el iPhone da posiciones fuera de rango: la barrita no se sale de su carril (si se sale, ensancha la página y toda la pantalla se mueve de lado)
            th.style.left = `${Math.max(0, Math.min(1, sc.scrollLeft / (all - see))) * Math.max(0, bar.clientWidth - th.offsetWidth)}px`;
        };
        sc.scrollLeft = X.tlx || 0; move();
        sc.addEventListener('scroll', () => { X.tlx = sc.scrollLeft; move(); }, { passive: true });
        const drag = (e) => {
            const box = bar.getBoundingClientRect(); const tw = th.getBoundingClientRect().width;
            sc.scrollLeft = Math.max(0, Math.min(1, (e.clientX - box.left - tw / 2) / Math.max(1, box.width - tw))) * (sc.scrollWidth - sc.clientWidth);
        };
        bar.addEventListener('pointerdown', (e) => { try { bar.setPointerCapture(e.pointerId); } catch { /* sin captura: el toque igual salta ahí */ } drag(e); });
        bar.addEventListener('pointermove', (e) => { if (e.buttons) drag(e); });
    }
    // la línea del día: de fondo el horario objetivo, encima lo registrado y la marca de «ahora»
    function dayHtml(c, m, st) {
        const d = m.day; const esc = c.esc; const T = c.T;
        if (!d || (TEAM && !d.win && !d.bars.length)) return '';
        const pc = (min) => Math.round((min / 14.4) * 100) / 100;
        const hourText = (h) => new Date(Date.UTC(2000, 0, 1, h % 24)).toLocaleTimeString(c.loc(), { timeZone: 'UTC', hour: 'numeric' });
        const head = d.win && !d.team ? T('tdDayGoal', { a: c.clock(d.win.from), b: c.clock(d.win.to) }) : ''; // en un grupo, su horario ya se dice arriba de los botones
        const grid = [6, 12, 18].map((h) => `<i class="ctd-day-gl" style="left:${pc(h * 60)}%"></i>`).join('');
        const goal = d.bands.map(([a, b]) => `<i class="ctd-day-goal" style="left:${pc(a)}%;width:${pc(b - a)}%"></i>`).join('');
        const mealBand = d.meal ? (d.meal.from < d.meal.to ? [[d.meal.from, d.meal.to]] : [[0, d.meal.to], [d.meal.from, 1440]]).filter((b) => b[1] > b[0]).map(([a, b]) => `<i class="ctd-day-meal ctd-day-m-${d.meal.mode}" style="left:${pc(a)}%;width:${pc(b - a)}%"></i>`).join('') : '';
        const bars = d.bars.map((x) => `<i class="ctd-day-bar ctd-day-${x.k}" style="left:${pc(x.from)}%;width:${pc(x.to - x.from)}%" title="${esc(`${T({ w: 'tdDayWork', p: 'tdDayPause', x: 'tdDayExtra' }[x.k])} ${c.clock(x.from)} – ${x.open ? T('tdDayNow') : c.clock(x.to)}`)}"></i>`).join('');
        const axis = [0, 6, 12, 18, 24].map((h) => `<span style="left:${pc(h * 60)}%">${esc(hourText(h))}</span>`).join('');
        const keys = [d.bars.some((x) => x.k === 'w') ? ['w', 'tdDayWork'] : null, d.bars.some((x) => x.k === 'p') ? ['p', 'tdDayPause'] : null, d.bars.some((x) => x.k === 'x') ? ['x', 'tdDayExtra'] : null, d.win ? ['g', 'tdDayWin'] : null, d.meal ? (d.meal.mode === 'fixed' ? ['m', 'tdDayMeal'] : ['r', 'tdDayMealWin']) : null, ['n', 'tdDayNow']].filter(Boolean)
            .map(([k, t]) => `<span><i class="ctd-day-k ctd-day-k-${k}"></i>${esc(T(t))}</span>`).join('');
        const say = [];
        if (!d.bars.length) say.push(`<span>${esc(T('tdDayEmpty'))}</span>`);
        else if (d.win) {
            if (!d.team && d.delta !== null) say.push(`<span>${esc(Math.abs(d.delta) <= 5 ? T('tdDayOnTime') : T(d.delta > 0 ? 'tdDayLate' : 'tdDayEarly', { t: c.minText(Math.abs(d.delta)) }))}</span>`);
            say.push(`<span><b>${esc(T('tdDayIn', { t: c.minText(d.inside) }))}</b>${d.outside ? ` · ${esc(T('tdDayOut', { t: c.minText(d.outside) }))}` : ''}</span>`);
        }
        const note = mealNote(d, m.timeline.filter((x) => x.k === 'break' && x.meal), m.phase);
        if (note) {
            const txt = T(note.key, { a: note.a !== undefined ? c.clock(note.a) : '', b: note.b !== undefined ? c.clock(note.b) : '', h: note.h !== undefined ? c.clock(note.h) : '', t: note.t !== undefined ? c.minText(note.t) : '', l: note.l !== undefined ? c.minText(note.l) : '', o: note.o !== undefined ? c.minText(note.o) : '' });
            say.push(`<span class="ctd-day-mealsay${note.warn || note.outside ? ' warn' : ''}">${note.warn || note.outside ? IC.warn : IC.meal}<span>${esc(txt)}${note.outside ? ` ${esc(T('tdMealOutside'))}` : ''}</span></span>`);
        }
        // sin horario: si tampoco tiene jornada, arriba ya está «Pon tu jornada» (mismo lugar): aquí solo se explica
        const ask = d.win || d.team || d.rest || d.hasSched ? '' : `<span class="ctd-day-ask">${esc(T('tdDayNoSched'))}${st.jornadaDefined ? ` <button type="button" class="chk-link" data-a="p:tojor" data-act="chk-p-tojor">${esc(T('tdDaySetSched'))}</button>` : ''}</span>`;
        const aria = [T('tdDayH'), head, d.win && d.bars.length ? `${T('tdDayIn', { t: c.minText(d.inside) })} · ${T('tdDayOut', { t: c.minText(d.outside) })}` : ''].filter(Boolean).join('. ');
        return `<section class="ctd-day" data-ctd-blk="day"><p class="ctd-day-h"><b>${esc(T('tdDayH'))}</b>${head ? `<span>${esc(head)}</span>` : ''}</p>
            <div class="ctd-day-plot" role="img" aria-label="${esc(aria)}">${grid}${goal}${mealBand}${bars}<i class="ctd-day-now" style="left:${pc(d.nowMin)}%"></i></div>
            <div class="ctd-day-axis" aria-hidden="true">${axis}</div><p class="ctd-day-key" aria-hidden="true">${keys}</p>${say.length || ask ? `<p class="ctd-day-say">${say.join('')}${ask}</p>` : ''}</section>`;
    }
    function foldHtml(c, st) {
        const esc = c.esc; const on = !!st.consent && !noLoc(); const open = X.fold;
        // lo de la persona (Daniel, 2026-12-23: «¿ya no es necesario verdad?»): permitida no dice nada; apagada, un renglón. Todo lo demás vive en Mi perfil › Checador › Mi ubicación
        if (!TEAM) return on ? '' : `<div class="ctd-locoff">${IC.pin}<span>${esc(c.T('tdLocOff'))}</span><button type="button" class="chk-link" data-a="locon" data-act="chk-loc">${esc(c.T('tdLocOn'))}</button></div>`;
        const live = st.open && on ? `<p class="chk-live">${c.ICONS.pin}<span>${esc(c.T('locOn'))}</span></p>` : '';
        const body = open ? `<div class="ctd-foldbody" id="ctd-fold-body"><p>${esc(c.T('privacy'))} <button type="button" class="chk-link" data-a="privacy" data-act="chk-privacy">${esc(c.T('privacyMore'))}</button></p>${live}<p class="chk-locset">${esc(on ? c.T('locSettingOn') : c.T('locSettingOff'))} · <button type="button" class="chk-link" data-a="${on ? 'locoff' : 'locon'}" data-act="chk-loc">${esc(on ? c.T('locStop') : c.T('locAllowNow'))}</button></p><p class="chk-muted chk-small">${esc(c.T('gpsHint'))}</p><p class="chk-muted chk-small">${esc(c.T(TEAM ? 'tmLegal' : 'pLegal'))}</p></div>` : '';
        return `<div class="ctd-foldw"><button type="button" class="ctd-fold" data-a="p:fold" data-act="chk-p-fold" aria-expanded="${open}" aria-controls="ctd-fold-body">${IC.pin}<span>${esc(on ? c.T('tdFoldOn') : c.T('tdFoldOff'))} · <b>${esc(c.T('tdFoldHow'))}</b></span><i class="ctd-chev${open ? ' ctd-chev-open' : ''}">${IC.chev}</i></button>${body}</div>`;
    }
    function setupHtml(c, st) {
        if (TEAM || st.jornadaDefined) return '';
        if (st.planUnmarked) return `<div class="ctd-setup">${IC.info}<b>${c.esc(c.T(st.planUnmarked === 'month' ? 'tdMarkMonth' : 'tdMarkHalf'))}</b><button type="button" class="chk-link" data-a="p:tojor" data-act="chk-p-tojor">${c.esc(c.T('tdMarkBtn'))}</button></div>`;
        return `<div class="ctd-setup">${IC.info}<b>${c.esc(c.T('tdSetup'))}</b><button type="button" class="chk-link" data-a="p:tojor" data-act="chk-p-tojor">${c.esc(c.T('tdSetupBtn'))}</button></div>`;
    }
    function teamHtml(c, st) {
        if (!TEAM) return '';
        const esc = c.esc;
        if (!st.jornadaDefined) return `<p class="ctd-sched">${esc(c.T('tmNoSched', { g: gname() }))}</p>`;
        if (Number(st.targetMin) > 0) return `<p class="ctd-sched">${esc(c.T('tdTeamDay', { h: c.clock(st.startMin), t: c.minText(st.targetMin) }))}</p>`;
        const mark = st.dayMark && st.dayMark !== 'rest' && st.dayMark !== 'work' ? c.T(`tdMark_${st.dayMark}`) : c.T('tmRest', { g: gname() });
        return `<p class="ctd-sched"><b>${esc(mark)}.</b> ${esc(c.T('tmRestText'))}</p>`;
    }
    const noticeBox = (c, kind, text, extra) => `<div class="chk-notice chk-${kind}" role="status">${kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${c.esc(text)}</span>${extra || ''}</div>`;
    const undoBtn = (c) => {
        const s = Math.max(0, Math.ceil((c.S.undoUntil - Date.now()) / 1000));
        return `<button type="button" class="chk-link ctd-undo" data-a="undo" data-act="chk-undo" id="chk-undo">${c.esc(c.T('undo', { s }))}</button>`;
    };
    // la confirmación de lo que se acaba de checar (30 s, mientras se puede deshacer)
    function confirmHtml(c, st, m) {
        const esc = c.esc; const p = st.last; const key = (p.meal && { break_start: 'tdDoneMeal', break_end: 'tdDoneMealBack' }[p.kind]) || { in: 'tdDoneIn', out: 'tdDoneOut', break_start: 'tdDoneBreak', break_end: 'tdDoneBack' }[p.kind] || 'tdDoneIn';
        // Face ID o huella: si quedó confirmada se ve junto a la hora; si se canceló o falló, se dice (la checada ya quedó guardada)
        const notFaced = !!(c.S.notice && String(c.S.notice.text || '').includes(c.T('savedNoFace')));
        const faceChip = faceOf(p).face ? ` <span class="ctd-chip ctd-chip-ok">✓ ${esc(c.T('tdFace'))}</span>` : notFaced ? ` <span class="ctd-chip ctd-chip-wn">${esc(c.T('tdNoFace'))}</span>` : '';
        const chip = `${chipOf(c, p)}${faceChip}`; const noGeo = p.geoState && p.geoState !== 'ok' && p.inside == null;
        const noGeoNote = noGeo ? `<div class="chk-notice chk-warn" role="note">${c.ICONS.warn}<span>${esc(c.T('tdNoGeo'))}</span></div>` : '';
        const seeDay = `<button type="button" class="chk-link" data-a="p:seeday" data-act="chk-p-seeday">${esc(c.T('tdSeeDay'))}</button>`;
        if (p.kind === 'out') {
            const greet = `<p class="ctd-greet">${esc(c.T('tdGreetOut'))}</p>`;
            const extra = m.defined ? c.minText(m.extraMin) : '—';
            return `<section class="ctd-done" role="status"><span class="ctd-bigck">${IC.ok}</span><b>${esc(c.T(key))}</b><span class="ctd-time">${esc(c.hhmm(p.time))}</span>${chip}${whyHtml(c, p)}</section>${noGeoNote}${greet}<div class="ctd-tiles"><div class="ctd-tile"><span>${esc(c.T(m.prevDay ? 'tdShiftWorked' : 'tdTodayWorked'))}</span><b>${esc(c.minText(m.workedMin))}</b></div><div class="ctd-tile"><span>${esc(c.T('tdExtra'))}</span><b>${esc(extra)}</b></div></div><div class="ctd-after">${undoBtn(c)}${seeDay}</div>`;
        }
        return `<div class="ctd-ok" role="status">${c.ICONS.ok}<span><b>${esc(c.T(key))}</b> · ${esc(c.hhmm(p.time))} ${chip}</span>${undoBtn(c)}</div>${noGeoNote}`;
    }
    function startTick(c) {
        if (X.timer || typeof setInterval !== 'function') return;
        X.timer = setInterval(() => tick(c), 30000);
    }
    function stopTick() { if (X.timer) { clearInterval(X.timer); X.timer = 0; } X.miss = 0; }
    // Cada medio minuto, con el turno abierto: se repinta SOLO lo que cambia con el tiempo (el estado y la línea de tiempo); los botones ni se tocan
    function tick(c) {
        const r = c.root();
        if (!r || !r.isConnected) { X.miss += 1; if (X.miss > 3) stopTick(); return; }
        X.miss = 0;
        const st = c.S.st; if (c.S.tab !== 'punch' || !st || typeof document === 'undefined' || document.hidden) return;
        const now = Date.now();
        const okNote = r.querySelector('[data-ctd-oknote]'); if (okNote && now - X.stAt > 31000) okNote.remove();
        if (!st.open || c.S.busy) return;
        const m = model(st, { now, stAt: X.stAt });
        const parts = { hero: heroHtml(c, m, st), day: dayHtml(c, m, st), tl: tlHtml(c, m, spotsNow(st)) };
        Object.keys(parts).forEach((k) => { const el = r.querySelector(`[data-ctd-blk="${k}"]`); if (el && parts[k]) el.outerHTML = parts[k]; });
        wireTl(c);
    }

    // Salida antes de tiempo: pide la observación. {} = sale normal · { note } = sale con su motivo · { meal: true } = solo va a comer · null = sigue trabajando
    function askEarly(c, left, onBreak, noMeal) {
        return new Promise((resolve) => {
            const T = c.T; const esc = c.esc;
            const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
            const quick = ['tdEarlyQ1', 'tdEarlyQ2', 'tdEarlyQ3'].map((k) => `<button type="button" class="ctd-quick" data-q="1">${esc(T(k))}</button>`).join('');
            sheet.innerHTML = `<div class="chk-sheet ctd-early" role="dialog" aria-modal="true" aria-labelledby="ctd-early-h"><h3 id="ctd-early-h">${esc(T('tdEarlyH'))}</h3><p>${esc(TEAM ? T('tdEarlyPTeam', { t: c.minText(left), g: gname() }) : T('tdEarlyP', { t: c.minText(left) }))}</p>
                ${noMeal ? `<p class="ctd-nomeal">${IC.warn}<span>${esc(T('tdNoMealAlso'))}</span></p>` : ''}<div class="ctd-quicks">${quick}</div><label class="ctd-why-l"><span>${esc(T('tdEarlyL'))}</span><textarea name="note" rows="2" maxlength="200" placeholder="${esc(T('tdEarlyPh'))}"></textarea></label><p class="ctd-why-err" role="alert" hidden>${esc(T('tdEarlyNeed'))}</p>
                <button type="button" class="chk-btn chk-primary" data-e="go">${esc(T('tdEarlyGo'))}</button><button type="button" class="chk-btn" data-e="stay">${esc(T('tdEarlyStay'))}</button>${onBreak ? '' : `<button type="button" class="chk-link" data-e="meal">${esc(T('tdEarlyMeal'))}</button>`}</div>`;
            c.root().appendChild(sheet);
            const ta = sheet.querySelector('textarea');
            const done = (v) => { sheet.remove(); resolve(v); };
            sheet.addEventListener('click', (e) => {
                if (e.target === sheet) return done(null);
                const q = e.target.closest('[data-q]'); if (q) { ta.value = q.textContent; sheet.querySelector('.ctd-why-err').hidden = true; return undefined; }
                const b = e.target.closest('[data-e]'); if (!b) return undefined;
                if (b.dataset.e !== 'go') return done(b.dataset.e === 'meal' ? { meal: true } : null);
                const note = ta.value.trim();
                if (!note) { sheet.querySelector('.ctd-why-err').hidden = false; ta.focus(); return undefined; }
                return done({ note });
            });
        });
    }
    // Salida sin comida marcada (Daniel, 2026-12-23: «no has tenido comidas, ¿seguro quieres checar salida?»). {} = sale · { meal: true } = mejor va a comer · null = sigue trabajando
    function askMeal(c, onBreak) {
        return new Promise((resolve) => {
            const T = c.T; const esc = c.esc;
            const sheet = document.createElement('div'); sheet.className = 'chk-sheet-wrap';
            sheet.innerHTML = `<div class="chk-sheet ctd-early" role="alertdialog" aria-modal="true" aria-labelledby="ctd-meal-h" aria-describedby="ctd-meal-p"><span class="ctd-warnico">${IC.warn}</span><h3 id="ctd-meal-h">${esc(T('tdNoMealH'))}</h3><p id="ctd-meal-p">${esc(T('tdNoMealP'))}</p>
                <button type="button" class="chk-btn chk-primary" data-e="go">${esc(T('tdNoMealGo'))}</button>${onBreak ? '' : `<button type="button" class="chk-btn" data-e="meal">${esc(T('tdEarlyMeal'))}</button>`}<button type="button" class="chk-link" data-e="stay">${esc(T('tdEarlyStay'))}</button></div>`;
            c.root().appendChild(sheet);
            sheet.addEventListener('click', (e) => {
                const b = e.target.closest('[data-e]'); if (!b && e.target !== sheet) return;
                sheet.remove();
                resolve(!b ? null : b.dataset.e === 'go' ? {} : b.dataset.e === 'meal' ? { meal: true } : null);
            });
        });
    }
    async function beforeOut(c) {
        const st = c.S.st; const left = shortNow(st, Date.now()); const noMeal = !hadMeal(st);
        if (left) return askEarly(c, left, !!st.onBreak, noMeal);
        return noMeal ? askMeal(c, !!st.onBreak) : {};
    }

    // Una pantalla mínima por si algo raro pasara al dibujar: nunca se queda en blanco
    function fallback(c, st) {
        const esc = c.esc; const T = c.T;
        const b = !st.open ? `<button type="button" class="chk-big" data-a="in">${esc(T('in'))}</button>` : `<button type="button" class="chk-big chk-out" data-a="out">${esc(T('out'))}</button><button type="button" class="chk-btn" data-a="${st.onBreak ? 'break_end' : 'break_start'}">${esc(T(st.onBreak ? 'breakEnd' : 'breakStart'))}</button>`;
        return `<div class="chk-actions">${b}</div>`;
    }
    // `extra` = lo que se captura además de checar (p. ej. «Corregir una checada»): va debajo de la línea de tiempo
    function html(c, extra) {
        const st = c.S.st; if (!st) return `<p class="chk-muted">${c.esc(c.T('loading'))}</p>`;
        try {
            const now = Date.now();
            if (c.S.st !== X.stRef) { X.stRef = c.S.st; X.stAt = now; }
            if (!st.seenAt) st.seenAt = now; // desde cuándo corre lo que falta del turno
            startTick(c);
            const m = model(st, { now, stAt: X.stAt });
            const justPunched = !!(st.canUndoId && st.last && now < c.S.undoUntil && X.dismissed !== c.S.st);
            const parts = [];
            if (TEAM && st.paused) parts.push(noticeBox(c, 'warn', c.T('tmPaused')));
            if (st.forgot) parts.push(noticeBox(c, 'warn', c.T('pForgot')));
            if (justPunched) parts.push(confirmHtml(c, st, m));
            else if (c.S.notice) {
                // los avisos de errores y de «sin señal / sesión cerrada» se quedan; los de «lo que acabas de checar» o «se deshizo» duran lo mismo que el «Deshacer» (y se van con «Ver mi día»)
                const n = c.S.notice; const stays = n.kind === 'bad' || ['savedAuth', 'offlineOld', 'savedOffline'].some((k) => n.text === c.T(k));
                const fresh = now - X.stAt < 31000 && X.dismissed !== c.S.st;
                if (stays) parts.push(noticeBox(c, n.kind, n.text)); else if (fresh) parts.push(`<div data-ctd-oknote="1">${noticeBox(c, n.kind, n.text)}</div>`);
            }
            if (c.S.pending && c.S.pending.length) parts.push(`<p class="chk-pending">${c.esc(c.T('pendingN', { n: c.S.pending.length }))}</p>`);
            const full = justPunched && st.last.kind === 'out';
            if (!full) {
                parts.push(setupHtml(c, st));
                parts.push(heroHtml(c, m, st));
                parts.push(teamHtml(c, st));
                parts.push(actsHtml(c, m));
                parts.push(dayHtml(c, m, st));
                W.c = c; loadWhere(c, st);
                const at = spotsNow(st);
                parts.push(tlHtml(c, m, at));
                if (typeof setTimeout === 'function') setTimeout(() => wireTl(c), 0); // ya dibujada: su barrita
                parts.push(whereHtml(at, m));
                if (spots) setTimeout(() => spots.after(), 0); // ya dibujado: la casilla del nombre y bajar al mapa
                if (extra) parts.push(extra);
            }
            parts.push(foldHtml(c, st));
            return `<div class="ctd">${parts.join('')}</div>`;
        } catch (e) { return `<div class="ctd">${fallback(c, st)}</div>`; }
    }
    function click(a, el, c) {
        if (a === 'fold') { X.fold = !X.fold; c.draw(); return true; }
        if (a === 'seeday') { X.dismissed = c.S.st; c.draw(); return true; }
        if (a.startsWith('w-') && spots) { W.c = c; spots.click(a.slice(2), el); return true; }
        return false;
    }
    const owns = (a) => a === 'fold' || a === 'seeday' || (!!spots && a.startsWith('w-'));
    return { html, click, owns, tick, stop: stopTick, beforeOut };
}

const api = { make, TEXTS, model, hadMeal, shortNow, timelineOf, dayBars, dayOf, mealNote, sessionWorkedMin, ringOffset, todayPunches, RING_C };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkToday = api;
})(typeof window !== 'undefined' ? window : globalThis);
