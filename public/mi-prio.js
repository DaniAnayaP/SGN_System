// «Mi cartera» (App 2) · PRIORIDAD de lo que sale en el Inicio de Umbral: HOY · MAÑANA · LO PRÓXIMO (Daniel, 2026-12-22: «poder filtrar por urgente / importante / no importante»).
//   · Tres niveles: Urgente · Importante · No importante. Cada renglón se muestra con ÍCONO + PALABRA (nunca solo color).
//   · AUTOMÁTICA: unas reglas sencillas deciden solas (RULES, abajo; es el ÚNICO lugar donde se afinan los tiempos). La persona manda con el «⋮» de cada renglón: lo que ella elige se guarda en el servidor
//     (PUT /api/public/mi/priority; ver endPriorityRoutes.js) y ya no cambia solo hasta que toca «Volver a automático».
//   · QUIÉN MANDA (de mayor a menor): 1) el «⋮» de la persona (marks) → 2) lo que ELLA puso al crear o editar el evento o la nota con fecha («¿Qué tan importante es?», `importance` del renglón; vacío = «Automática») → 3) las reglas automáticas de abajo. `origin` dice cuál de las tres valió.
//   · Todo se calcula en el teléfono con la HORA LOCAL de la persona (lo guardado va en UTC; lo que se ve, en su hora): «Hoy» y «Mañana» cambian a las 12 de la noche de SU hora.
//   · Este archivo NO dibuja nada ni hace nada por su cuenta: solo define `window.MiPrio` (reglas puras + el cliente de las elecciones; en el SERVIDOR se carga con require y es lo mismo: endUrgentPush.js usa sus reglas para los avisos de lo Urgente). mi-home.js lo usa; sin él, el Inicio de siempre no cambia.
//   · Las reglas son funciones PURAS (reciben `now` = { today: 'AAAA-MM-DD', min: minutos desde las 12 de la noche }): se pueden probar con cualquier reloj.
(function () {
'use strict';

const LEVELS = ['urgent', 'important', 'low'];
const RANK = { urgent: 0, important: 1, low: 2 };
// ---------- LAS REGLAS (todo lo que se afina vive aquí; son propuesta de Daniel/Claude 2026-12-22 y se ajustan con el uso) ----------
const RULES = {
    URGENT_MINUTES: 180, // una cita o evento CON HORA que empieza en menos de 3 horas (o ya empezó) es Urgente
    FAR_DAYS: 7,         // algo que vence en más de 7 días es No importante
    HOY_MAX: 5,          // cuántos renglones caben en «Hoy» antes de «Ver N más» (lo Urgente SIEMPRE entra)
    MANANA_MAX: 3,       // …en «Mañana»
    PROXIMO_MAX: 5,      // …en «Lo próximo»
    PROXIMO_DAYS: 30,    // «Lo próximo» mira hasta 30 días hacia adelante (las citas con tus aliados, sin tope de días)
};
// Lo que la persona ajusta en Cuenta › Mi perfil › «Qué es urgente para mí» (2026-12-22): SOLO tres reglas, con opciones cortas (nada de números sueltos). FACTORY = lo de siempre (lo que pasa si no toca nada); el servidor
// guarda lo mismo (endPriorityDb.js) y rechaza cualquier otro valor. El «⋮» de cada renglón siempre manda sobre estas reglas. Las fechas festivas no se ajustan: siempre son No importantes.
//   payDays: cuántos días ANTES de que venza un pago o factura ya es Urgente (0 = el día que vence) · eventMinutes: cuánto antes de la hora una cita o evento con hora es Urgente (1440 = todo el día) · ownLevel: la importancia de sus fechas especiales
const FACTORY = { payDays: 0, eventMinutes: RULES.URGENT_MINUTES, ownLevel: 'important' };
const OPTIONS = { payDays: [0, 1, 3], eventMinutes: [60, 180, 1440], ownLevel: ['important', 'low'] };
// Una configuración limpia: lo que no sea una opción de la lista vuelve a lo de fábrica
function rulesOf(x) { const o = { ...FACTORY }; if (x && typeof x === 'object') for (const k of Object.keys(OPTIONS)) if (OPTIONS[k].includes(x[k])) o[k] = x[k]; return o; }
let ACTIVE = { ...FACTORY }; // las reglas que valen ahora (las de la persona, o las de fábrica mientras no se hayan leído)
const setRules = (x) => { ACTIVE = rulesOf(x); return { ...ACTIVE }; };
const getRules = () => ({ ...ACTIVE });
// De qué tipo es cada renglón → qué regla le toca. pay = pago de Finanzas · inv = facturas por pedir · trial = fin de una prueba · trn = fecha límite de Capacitación · event = evento del Calendario ·
// appt = cita con un aliado · note = nota con fecha · own = fecha especial tuya · fest = fecha festiva · invite = invitación de Capacitación · spaces = avisos nuevos de Plan Equipo ·
// tip / phrase = el «Consejo del día» y la «Frase del día» (Daniel, 2026-12-22: «son de hoy»): renglones de «Hoy», No importantes de fábrica; solo el «⋮» de la persona los sube
const KINDS = ['pay', 'valid', 'inv', 'trial', 'trn', 'event', 'appt', 'note', 'own', 'fest', 'invite', 'spaces', 'tip', 'phrase'];

const utc = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const daysTo = (ymd, today) => Math.round((utc(ymd) - utc(today)) / 86400000);
const addDays = (ymd, n) => { const t = utc(ymd); if (Number.isNaN(t)) return ''; const d = new Date(t + n * 86400000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
// El «ahora» de la persona, en SU hora local (el teléfono lo da con `new Date()`; las pruebas pasan cualquier otro)
const nowOf = (d = new Date()) => ({ today: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, min: d.getHours() * 60 + d.getMinutes() });

// ¿Qué importancia le toca SOLA a este renglón? → { level, why } (why = la razón, para decírsela a la persona en «Ahora Umbral decide solo…»)
function auto(r, now) {
    const d = r.date ? daysTo(r.date, now.today) : 0;
    const deadline = (late, lead) => {
        if (late || d < 0) return { level: 'urgent', why: 'late' };
        if (d === 0) return { level: 'urgent', why: 'due0' };
        if (d <= (lead || 0)) return { level: 'urgent', why: 'rule' }; // «Un pago o factura es urgente… 1 / 3 días antes» (la regla de la persona)
        if (d <= RULES.FAR_DAYS) return { level: 'important', why: 'week' };
        return { level: 'low', why: 'far' };
    };
    switch (r.kind) {
        case 'pay': return deadline(!!r.late, ACTIVE.payDays);
        case 'valid': return { level: 'important', why: 'week' }; // validar el mes que viene (solo sale en los últimos 3 días del mes)
        case 'trial': return deadline(!!r.late, 0); // el fin de una prueba no es un pago: sigue como siempre
        case 'inv': return r.late ? { level: 'urgent', why: 'late' } : r.noDeadline ? { level: 'important', why: 'new' } : deadline(false, ACTIVE.payDays); // facturas por pedir: con fecha límite cercana, como un pago; sin una cercana, Importante
        case 'trn': { // una fecha límite de Capacitación: hoy o antes de una semana es Importante; ya vencida, Urgente
            if (r.late || d < 0) return { level: 'urgent', why: 'late' };
            return d <= RULES.FAR_DAYS ? { level: 'important', why: d === 0 ? 'due0' : 'week' } : { level: 'low', why: 'far' };
        }
        case 'event': case 'appt': {
            const m = toMin(r.time);
            if (Number.isNaN(m)) return r.kind === 'event' || r.allDay ? { level: 'low', why: 'day' } : { level: 'important', why: 'later' }; // un evento de todo el día es No importante; una cita sin hora, Importante
            if (d <= 0 && (ACTIVE.eventMinutes >= 1440 || m - now.min < ACTIVE.eventMinutes)) return { level: 'urgent', why: ACTIVE.eventMinutes >= 1440 ? 'rule' : ACTIVE.eventMinutes === RULES.URGENT_MINUTES ? 'soon' : 'soon1' }; // «Una cita o evento con hora es urgente… 1 hora / 3 horas antes / todo el día»
            return { level: 'important', why: 'later' };
        }
        case 'note': return { level: 'important', why: 'note' };
        case 'own': return { level: ACTIVE.ownLevel, why: 'own' }; // «Mis fechas especiales son… importantes / no importantes»
        case 'fest': return { level: 'low', why: 'fest' };
        case 'tip': case 'phrase': return { level: 'low', why: 'daily' }; // nunca urgentes por regla (ni las reglas de «Qué es urgente para mí» los tocan)
        case 'invite': case 'spaces': return { level: 'important', why: 'new' };
        default: return { level: 'important', why: 'new' };
    }
}
// Menos minutos que faltan para una cosa con hora de HOY (para decir «en 2 h»); null si no aplica o ya empezó
function minutesLeft(r, now) {
    if (!r.date || daysTo(r.date, now.today) > 0) return null;
    const m = toMin(r.time); if (Number.isNaN(m)) return null;
    return m - now.min;
}

const hm = (r) => (Number.isNaN(toMin(r.time)) ? '00:00' : String(r.time).padStart(5, '0'));
// Hoy y Mañana: primero lo Urgente, luego lo Importante, al final lo No importante; dentro de cada grupo, por hora (lo de todo el día, al principio). `tail` (el Consejo y la Frase del día) va al final de SU grupo
function compare(a, b) {
    return (RANK[a.level] - RANK[b.level]) || ((a.tail ? 1 : 0) - (b.tail ? 1 : 0)) || hm(a).localeCompare(hm(b)) || ((a.ord || 0) - (b.ord || 0)) || String(a.title || '').localeCompare(String(b.title || ''));
}
// Lo próximo: por DÍA, y dentro de cada día igual que arriba
const compareNext = (a, b) => String(a.date).localeCompare(String(b.date)) || compare(a, b);

// Lo que la persona puso al CREAR el evento o la nota («¿Qué tan importante es?»): 'urgent' | 'important' | 'low', o '' si dejó «Automática» (o si el renglón no lo trae: pagos, facturas, fechas…)
const ownOf = (r) => (r && LEVELS.includes(r.importance) ? r.importance : '');

// rows → { late, today, tomorrow, next } ya con su nivel (el de la persona si lo eligió con el «⋮»; si no, el automático), ordenados.
//   Cada renglón: { key, kind, date (AAAA-MM-DD local), time ('HH:MM' o ''), late (¿tenía una acción y no se hizo?), ord, … lo que dibuja el Inicio }
//   Sale con: level (el que vale), auto (el automático), why (la razón del automático), manual (true si ella lo eligió con el «⋮»), origin ('mark' = el «⋮» · 'own' = lo puso al crearlo · 'auto' = lo decidió Umbral).
function build(rows, marks, now, o) {
    const proxMax = (o && o.proximoDays) || RULES.PROXIMO_DAYS;
    const out = { late: [], today: [], tomorrow: [], next: [] };
    const has = (obj, k) => !!obj && Object.prototype.hasOwnProperty.call(obj, k);
    for (const r of rows || []) {
        if (!r || !r.key || !r.date) continue;
        const a = auto(r, now);
        const mark = has(marks, r.key) && LEVELS.includes(marks[r.key]) ? marks[r.key] : '';
        const d = daysTo(r.date, now.today);
        const mine = ownOf(r);
        const x = { ...r, level: mark || mine || a.level, auto: a.level, why: a.why, manual: !!mark, origin: mark ? 'mark' : mine ? 'own' : 'auto' };
        if (r.late) out.late.push(x);
        else if (d <= 0) out.today.push(x);
        else if (d === 1) out.tomorrow.push(x);
        else if (d <= proxMax || r.kind === 'appt') out.next.push(x);
    }
    out.late.sort((a, b) => String(a.date).localeCompare(String(b.date)) || compare(a, b));
    out.today.sort(compare); out.tomorrow.sort(compare); out.next.sort(compareNext);
    return out;
}
// Cuántos hay de cada nivel (los contadores de los botones del filtro de «Hoy»)
function counts(list) {
    const c = { all: list.length, urgent: 0, important: 0, low: 0 };
    list.forEach((r) => { c[r.level] += 1; });
    return c;
}
const FILTERS = ['all', ...LEVELS];
const filtered = (list, f) => (LEVELS.includes(f) ? list.filter((r) => r.level === f) : list);
// Hasta `max` renglones; lo Urgente SIEMPRE entra (aunque pasen de `max`). `open` = «Ver N más» ya tocado
function cap(list, max, open) {
    if (open) return { shown: list, hidden: 0 };
    const urgent = list.filter((r) => r.level === 'urgent').length;
    const n = Math.max(max, urgent);
    return { shown: list.slice(0, n), hidden: Math.max(0, list.length - n) };
}
// Una huella corta de lo que se ve (para saber si hay que volver a pintar cuando cambia la hora)
const signature = (b) => ['late', 'today', 'tomorrow', 'next'].map((k) => b[k].map((r) => `${r.key}~${r.level}`).join(',')).join('|');

// ---------- los textos (es/en) ----------
const SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    urgent: SVG('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
    important: SVG('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z"/>'),
    low: SVG('<circle cx="12" cy="12" r="8"/><path d="M8.5 12h7"/>'),
    all: SVG('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>'),
    dots: SVG('<circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>'),
    pen: SVG('<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M13.5 7.5l3 3"/>'),
    late: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    check: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};
const TXT = {
    es: {
        hp_late: 'Atrasado', hp_late_s: 'Tenía una acción y no se hizo', hp_f_aria: 'Filtrar lo de hoy por importancia',
        hp_f_all: 'Todo', hp_f_urgent: 'Urgente', hp_f_important: 'Importante', hp_f_low: 'No importante',
        hp_showing: 'Mostrando {n} de {t}', hp_f_clear: 'Quitar filtro',
        hp_nof_urgent: 'Nada urgente hoy', hp_nof_important: 'Nada importante hoy', hp_nof_low: 'Nada sin importancia hoy', hp_nof_rest1: 'Tienes 1 cosa más, sin prisa.', hp_nof_rest: 'Tienes {n} cosas más, sin prisa.', hp_nof_all: 'Ver todo lo de hoy',
        hp_none_today: 'Nada para hoy', hp_none_today_s: 'Cuando algo caiga hoy, lo verás aquí.', hp_none_tom: 'Nada para mañana', hp_none_tom_s: 'Cuando algo caiga mañana, lo verás aquí.', hp_none_next: 'Nada más en los próximos 30 días',
        hp_more: 'Ver {n} más', hp_less: 'Ver menos',
        hp_lv_urgent: 'Urgente', hp_lv_important: 'Importante', hp_lv_low: 'No importante',
        hp_lvs_urgent: 'Va primero y se ve arriba.', hp_lvs_important: 'Va después de lo urgente.', hp_lvs_low: 'Va al final, sin prisa.',
        hp_manual: 'elegido por ti', hp_dots_aria: 'Cambiar qué tan importante es: {title}',
        hp_sheet_t: '¿Qué tan importante es?', hp_now_auto: 'Ahora Umbral decide solo: {level} ({why}).', hp_you: 'Tú elegiste: {level}. Ya no cambia solo.', hp_auto: 'Volver a automático', hp_done: 'Listo',
        hp_saving: 'Guardando…', hp_err: 'No pudimos guardar el cambio. Intenta de nuevo.', hp_demo: 'En la demo no se puede cambiar.',
        hp_why_late: 'ya venció', hp_why_due0: 'vence hoy', hp_why_week: 'vence en menos de una semana', hp_why_far: 'falta más de una semana', hp_why_soon: 'empieza en menos de 3 horas', hp_why_later: 'es más tarde', hp_why_day: 'es de todo el día', hp_why_fest: 'es una fecha festiva', hp_why_own: 'es una fecha tuya', hp_why_note: 'es una nota con fecha', hp_why_new: 'hay algo nuevo por revisar', hp_why_rule: 'así lo pediste en «Qué es urgente para mí»', hp_why_soon1: 'empieza en menos de 1 hora', hp_why_daily: 'es lo del día, sin prisa',
        hp_due0: 'vence hoy', hp_dueon: 'vence el {date}', hp_duelate: 'venció el {date}', hp_in_min: 'en {n} min', hp_in_h: 'en {h} h', hp_in_hm: 'en {h} h {m} min', hp_now: 'en curso', hp_rel_days: 'en {n} días',
       
        m_home_flt: 'Muestra solo lo de hoy con esta importancia. Los íconos son: todo, urgente (triángulo), importante (estrella) y no importante (círculo con raya); el número chiquito dice cuántos hay. El elegido se pinta con un aro y su nombre sale debajo del título. Mañana y Lo próximo no cambian.', m_home_flt_e: 'Tocas el triángulo y ves solo lo que no puede esperar.',
        m_home_prio: 'Abre una hoja para cambiar qué tan importante es este renglón. Lo que elijas manda sobre lo que Umbral decide solo.', m_home_prio_e: 'Tu cita con el doctor no es urgente para ti: la pasas a Importante.',
        m_home_prio_set: 'Deja este renglón con la importancia que elegiste. Ya no cambia solo.', m_home_prio_set_e: 'Eliges «Urgente» y sube al principio de Hoy.',
        m_home_prio_auto: 'Quita lo que elegiste y deja que Umbral decida solo otra vez.', m_home_prio_auto_e: 'Cambiaste de idea y quieres que vuelva a acomodarse solo.',
        m_home_more: 'Muestra el resto de los renglones de esta lista, aquí mismo.', m_home_more_e: 'Hoy tienes 11 cosas y ves solo 5: tocas «Ver 6 más».',
    },
    en: {
        hp_late: 'Overdue', hp_late_s: 'It needed an action and it was not done', hp_f_aria: 'Filter today by importance',
        hp_f_all: 'All', hp_f_urgent: 'Urgent', hp_f_important: 'Important', hp_f_low: 'Not important',
        hp_showing: 'Showing {n} of {t}', hp_f_clear: 'Clear filter',
        hp_nof_urgent: 'Nothing urgent today', hp_nof_important: 'Nothing important today', hp_nof_low: 'Nothing unimportant today', hp_nof_rest1: 'You have 1 more thing, no rush.', hp_nof_rest: 'You have {n} more things, no rush.', hp_nof_all: 'See everything for today',
        hp_none_today: 'Nothing for today', hp_none_today_s: 'When something lands today, you will see it here.', hp_none_tom: 'Nothing for tomorrow', hp_none_tom_s: 'When something lands tomorrow, you will see it here.', hp_none_next: 'Nothing else in the next 30 days',
        hp_more: 'See {n} more', hp_less: 'See less',
        hp_lv_urgent: 'Urgent', hp_lv_important: 'Important', hp_lv_low: 'Not important',
        hp_lvs_urgent: 'Goes first and shows at the top.', hp_lvs_important: 'Goes after the urgent ones.', hp_lvs_low: 'Goes last, no rush.',
        hp_manual: 'chosen by you', hp_dots_aria: 'Change how important it is: {title}',
        hp_sheet_t: 'How important is it?', hp_now_auto: 'Right now Umbral decides on its own: {level} ({why}).', hp_you: 'You chose: {level}. It no longer changes on its own.', hp_auto: 'Back to automatic', hp_done: 'Done',
        hp_saving: 'Saving…', hp_err: 'We could not save the change. Please try again.', hp_demo: 'In the demo this cannot be changed.',
        hp_why_late: 'it is overdue', hp_why_due0: 'it is due today', hp_why_week: 'it is due within a week', hp_why_far: 'it is more than a week away', hp_why_soon: 'it starts in less than 3 hours', hp_why_later: 'it is later', hp_why_day: 'it is all day', hp_why_fest: 'it is a holiday', hp_why_own: 'it is a date of yours', hp_why_note: 'it is a note with a date', hp_why_new: 'there is something new to check', hp_why_rule: 'you set it that way in “What is urgent for me”', hp_why_soon1: 'it starts in less than 1 hour', hp_why_daily: 'it is the daily one, no rush',
        hp_due0: 'due today', hp_dueon: 'due {date}', hp_duelate: 'was due {date}', hp_in_min: 'in {n} min', hp_in_h: 'in {h} h', hp_in_hm: 'in {h} h {m} min', hp_now: 'happening now', hp_rel_days: 'in {n} days',
        m_home_flt: 'Shows only today’s items with this importance. The icons are: all, urgent (triangle), important (star) and not important (circle with a line); the small number says how many there are. The chosen one gets a ring and its name shows under the title. Tomorrow and Coming up do not change.', m_home_flt_e: 'You tap the triangle and see only what cannot wait.',
        m_home_prio: 'Opens a sheet to change how important this line is. What you pick wins over what Umbral decides on its own.', m_home_prio_e: 'Your doctor visit is not urgent for you: you move it to Important.',
        m_home_prio_set: 'Leaves this line with the importance you picked. It no longer changes on its own.', m_home_prio_set_e: 'You pick “Urgent” and it goes to the top of Today.',
        m_home_prio_auto: 'Removes what you picked and lets Umbral decide on its own again.', m_home_prio_auto_e: 'You changed your mind and want it to sort itself again.',
        m_home_more: 'Shows the rest of the lines in this list, right here.', m_home_more_e: 'Today you have 11 things and see only 5: you tap “See 6 more”.',
    },
};

// ---------- el cliente de las elecciones de la persona (lo que guarda el servidor) ----------
function create(H) {
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const st = { marks: {}, loaded: false, at: 0 };
    const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
    // Lee las elecciones (si falla, se queda con las que había; si se leyeron hace menos de un minuto no se vuelven a pedir, salvo con `force`). Devuelve { ok (false = la sesión terminó), changed }
    async function load(force) {
        if (!force && st.loaded && Date.now() - st.at < 60000) return { ok: true, changed: false };
        try {
            const r = await H.api('GET', '/priority');
            const marks = r && r.marks && typeof r.marks === 'object' ? r.marks : {};
            const before = JSON.stringify(ACTIVE); if (r && r.rules) setRules(r.rules); // las reglas de «Qué es urgente para mí» vienen en la misma respuesta (sin una petición de más; si no vienen, quedan las que había)
            const changed = !st.loaded || !same(marks, st.marks) || JSON.stringify(ACTIVE) !== before;
            st.marks = marks; st.loaded = true; st.at = Date.now();
            return { ok: true, changed };
        } catch (e) { return { ok: !H.fail(e, true), changed: false }; }
    }
    // Elige la importancia de UN renglón (level = 'urgent'|'important'|'low') o vuelve a automático (level = ''). Se ve al instante; si el servidor no lo guarda, se regresa a como estaba.
    // Devuelve '' si se guardó, o el código del error (para decírselo a la persona dentro de la hoja)
    async function set(key, level) {
        const before = Object.prototype.hasOwnProperty.call(st.marks, key) ? st.marks[key] : '';
        const put = (v) => { const next = { ...st.marks }; if (v) next[key] = v; else delete next[key]; st.marks = next; };
        put(level);
        try {
            if (level) await H.api('PUT', '/priority', { key, level }); else await H.api('DELETE', '/priority', { key });
            return '';
        } catch (e) {
            put(before);
            if (H.fail(e, true)) return 'SESSION';
            return (e && e.code) || 'ERROR';
        }
    }
    return { st, load, set, marks: () => st.marks };
}

const API = { LEVELS, RANK, RULES, FACTORY, OPTIONS, rulesOf, setRules, getRules, KINDS, FILTERS, ICON, TXT, utc, daysTo, addDays, toMin, nowOf, auto, minutesLeft, compare, compareNext, build, counts, filtered, cap, signature, create };
if (typeof module === 'object' && module && module.exports) module.exports = API; // el servidor (avisos de lo Urgente) lo carga con require
if (typeof window !== 'undefined') window.MiPrio = API;
})();
