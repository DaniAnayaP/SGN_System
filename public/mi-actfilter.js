// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD COMO CALENDARIO Y FILTROS (Daniel, 2026-12-21, App 2 «Umbral»): las piezas que COMPARTEN la pestaña Actividad (mi-act.js) y el Calendario (mi-cal.js). Este archivo NO hace nada al cargarse: solo define
// window.MiActFilter, y MiActivity lo arma con lo que necesita (igual que los demás módulos de /mi).
//   · Los SIETE TIPOS de actividad, cada uno con su color: Mis servicios · Aliados · Celebraciones · Frases · Actualizaciones · Mi perfil · App en el celular. Celebraciones y Frases nacen APAGADOS (se pueden encender).
//   · Los filtros: tipos (varios a la vez), servicio (solo de «Mis servicios»: Finanzas, Facturas, Plan Equipo, Préstamos, Inversiones, Notas, Calendario, Consejos y Conecta), cuándo, estado y monto, y buscar texto. Cada pantalla (Actividad y Calendario) acuerda los suyos en este aparato.
//   · «Mis filtros»: combinaciones con nombre que la persona guarda en ESTE aparato (nada va al servidor, no hay tabla nueva).
//   · La hoja «Filtros» es la misma en las dos pantallas (en el Calendario no tiene «Cuándo» ni monto: el calendario ya es el periodo y ahí no se muestran montos).
//   · El servidor filtra lo que puede (tipos, servicios, fechas, «por atender»); lo demás (texto, monto, sin leer, terminado) se filtra aquí con lo que ya bajó.
// Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TYPES = ['sv', 'al', 'ce', 'fr', 'ac', 'pe', 'ap'];
const COLOR = { sv: '#35b27a', al: '#e0a42a', ce: '#e0489a', fr: '#8b6cf0', ac: '#4c8dff', pe: '#9aa5b3', ap: '#f08a4b' };
const DEFAULT_ON = ['sv', 'al', 'ac', 'pe', 'ap']; // Celebraciones y Frases nacen apagadas
const SVCS = ['fin', 'inv', 'space', 'loan', 'opp', 'notes', 'cal', 'tips', 'conn', 'chk', 'trn']; // 2026-12-23: Notas, Calendario, Consejos y Conecta ya son servicio filtrable (GPS no: todavía no guarda nada)
const SVC_CATS = { fin: ['fin'], inv: ['inv'], space: ['space'], loan: ['adv', 'loan'], opp: ['opp'], notes: ['notes'], cal: ['cal'], tips: ['tips'], conn: ['conn'], chk: ['chk'], trn: ['trn'] }; // qué categorías del historial son de cada servicio
const WHENS = ['today', '7d', 'month', '3m', 'all', 'range'];
const SAVED_MAX = 12; const NAME_MAX = 30; const Q_MAX = 60;
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    sv: svg('<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 7l2-3h10M16 14h.01"/>'),
    al: svg('<path d="M4 9l1.5-5h13L20 9M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>'),
    ce: svg('<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
    fr: svg('<path d="M7 7h4v4H9c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5zm7 0h4v4h-2c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5z"/>'),
    ac: svg('<path d="M12 19V6M6 11l6-6 6 6"/>'),
    pe: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3.5-6 7-6s7 2 7 6"/>'),
    ap: svg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
    filter: svg('<path d="M4 6h16M7 12h10M10 18h4"/>'), dl: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'), check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};

const TXT = {
    es: {
        af_title: 'Filtros', af_close: 'Cerrar', af_clear: 'Limpiar', af_see: 'Ver {n} resultados', af_see1: 'Ver 1 resultado', af_see0: 'Ver resultados', af_btn: 'Filtros', af_btn_n: 'Filtros · {n}', af_excel: 'Excel',
        af_sec_saved: 'Mis filtros', af_save_add: '＋ Guardar este', af_save_name: 'Nombre del filtro', af_save_btn: 'Guardar', af_save_cancel: 'Cancelar', af_saved_del: 'Quitar el filtro «{name}»', af_saved_full: 'Ya tienes {n} filtros guardados. Quita uno para guardar otro.', af_saved_ok: 'Filtro guardado en este aparato.', af_saved_hint: 'Se guardan en este aparato.',
        af_sec_what: 'Qué', af_all: 'Todo', af_types_aria: 'Tipos de actividad', af_off_hint: 'Celebraciones y Frases están apagadas de entrada: enciéndelas si las quieres ver.',
        af_t_sv: 'Mis servicios', af_t_al: 'Aliados', af_t_ce: 'Celebraciones', af_t_fr: 'Frases', af_t_ac: 'Actualizaciones', af_t_pe: 'Mi perfil', af_t_ap: 'App en el celular',
        af_sec_svc: 'Servicio', af_svc_hint: 'solo de «Mis servicios»', af_s_fin: 'Finanzas personales', af_s_inv: 'Facturas', af_s_space: 'Plan Equipo', af_s_loan: 'Préstamos y adelantos', af_s_opp: 'Inversiones', af_s_notes: 'Notas', af_s_cal: 'Calendario', af_s_tips: 'Consejos', af_s_conn: 'Conecta', af_s_chk: 'Checador', af_s_trn: 'Capacitación',
        af_sec_when: 'Cuándo', af_w_today: 'Hoy', af_w_7d: '7 días', af_w_month: 'Este mes', af_w_3m: '3 meses', af_w_all: 'Todo', af_w_range: 'Elegir fechas…', af_from: 'Desde', af_to: 'Hasta',
        af_sec_state: 'Estado y monto', af_sec_state_cal: 'Estado', af_st_attn: 'Por atender', af_st_unread: 'Sin leer', af_st_done: 'Terminado', af_mo_with: 'Con monto', af_mo_without: 'Sin monto',
        af_sec_search: 'Buscar', af_search_ph: 'Buscar en mi actividad…', af_search_lbl: 'Buscar en mi actividad',
        m_af_open: 'Abre los filtros: tipo de actividad, servicio, fechas, estado, monto y un buscador. También puedes guardar una combinación con nombre en «Mis filtros».', m_af_open_e: 'Pones «Facturas» + «Este mes» + «Por atender» para ver qué te falta pedir.',
        m_af_ty: 'Enciende o apaga un tipo de actividad (cada uno tiene su color). Puedes ver varios a la vez.', m_af_ty_e: 'Apagas «Mi perfil» para ver solo lo de tus servicios.', m_af_all: 'Enciende los siete tipos a la vez. Si ya están todos, regresa a los de siempre (Celebraciones y Frases apagadas).', m_af_all_e: 'Quieres ver también las frases del día y las celebraciones.',
        m_af_saved: 'Pone en la hoja la combinación de filtros que guardaste. Luego toca «Ver resultados» para usarla.', m_af_saved_e: '«Mi dinero»: solo Mis servicios con monto.', m_af_saved_del: 'Quita ese filtro guardado de este aparato. No borra nada de tu actividad.', m_af_saved_del_e: 'Ya no usas «Lo de esta semana».',
        m_af_save: 'Guarda la combinación de filtros que tienes puesta con el nombre que elijas, en este aparato.', m_af_save_e: 'Guardas «Por atender de Facturas» para abrirlo en un toque.', m_af_save_do: 'Guarda el filtro con ese nombre.', m_af_save_do_e: 'Lo llamas «Mi dinero».', m_af_save_cancel: 'No guarda el filtro y cierra el nombre.', m_af_save_cancel_e: 'Te arrepentiste.',
        m_af_fty: 'Enciende o apaga ese tipo en la hoja. Se usa al tocar «Ver resultados».', m_af_fty_e: 'Dejas solo «Aliados».', m_af_fsvc: 'Limita «Mis servicios» a ese servicio. Si no eliges ninguno, salen todos.', m_af_fsvc_e: 'Solo Facturas.',
        m_af_fwhen: 'Elige desde cuándo ver la actividad. «Elegir fechas» te deja escoger desde qué día y hasta cuál.', m_af_fwhen_e: '«7 días» para lo de esta semana.', m_af_fst: 'Muestra solo lo que está por atender, lo que no has leído o lo que ya terminó. Toca otra vez para quitarlo.', m_af_fst_e: '«Por atender» para ver qué te falta.',
        m_af_fmo: 'Muestra solo lo que tiene un monto, o solo lo que no lo tiene. Toca otra vez para quitarlo.', m_af_fmo_e: '«Con monto» para ver tus gastos.', m_af_clear: 'Quita todos los filtros de la hoja y deja los de siempre.', m_af_clear_e: 'Quieres empezar de cero.',
        m_af_apply: 'Usa los filtros que dejaste en la hoja y muestra los resultados.', m_af_apply_e: 'Después de elegir tipo y fechas.', m_af_close: 'Cierra la hoja sin cambiar nada.', m_af_close_e: 'Cambiaste de idea.',
    },
    en: {
        af_title: 'Filters', af_close: 'Close', af_clear: 'Clear', af_see: 'See {n} results', af_see1: 'See 1 result', af_see0: 'See results', af_btn: 'Filters', af_btn_n: 'Filters · {n}', af_excel: 'Excel',
        af_sec_saved: 'My filters', af_save_add: '＋ Save this one', af_save_name: 'Filter name', af_save_btn: 'Save', af_save_cancel: 'Cancel', af_saved_del: 'Remove the filter “{name}”', af_saved_full: 'You already have {n} saved filters. Remove one to save another.', af_saved_ok: 'Filter saved on this device.', af_saved_hint: 'They are saved on this device.',
        af_sec_what: 'What', af_all: 'All', af_types_aria: 'Kinds of activity', af_off_hint: 'Celebrations and Phrases start turned off: turn them on if you want to see them.',
        af_t_sv: 'My services', af_t_al: 'Allies', af_t_ce: 'Celebrations', af_t_fr: 'Phrases', af_t_ac: 'Updates', af_t_pe: 'My profile', af_t_ap: 'App on the phone',
        af_sec_svc: 'Service', af_svc_hint: 'only for “My services”', af_s_fin: 'Personal finances', af_s_inv: 'Invoices', af_s_space: 'Team Plan', af_s_loan: 'Loans and advances', af_s_opp: 'Investments', af_s_notes: 'Notes', af_s_cal: 'Calendar', af_s_tips: 'Tips', af_s_conn: 'Connect', af_s_chk: 'Time clock', af_s_trn: 'Training',
        af_sec_when: 'When', af_w_today: 'Today', af_w_7d: '7 days', af_w_month: 'This month', af_w_3m: '3 months', af_w_all: 'All', af_w_range: 'Pick dates…', af_from: 'From', af_to: 'To',
        af_sec_state: 'Status and amount', af_sec_state_cal: 'Status', af_st_attn: 'Needs attention', af_st_unread: 'Unread', af_st_done: 'Finished', af_mo_with: 'With amount', af_mo_without: 'No amount',
        af_sec_search: 'Search', af_search_ph: 'Search my activity…', af_search_lbl: 'Search my activity',
        m_af_open: 'Opens the filters: kind of activity, service, dates, status, amount and a search box. You can also save a combination with a name in “My filters”.', m_af_open_e: 'You set “Invoices” + “This month” + “Needs attention” to see what you still have to request.',
        m_af_ty: 'Turns a kind of activity on or off (each one has its color). You can see several at once.', m_af_ty_e: 'You turn off “My profile” to see only your services.', m_af_all: 'Turns all seven kinds on at once. If they are all on already, it goes back to the usual ones (Celebrations and Phrases off).', m_af_all_e: 'You also want to see the phrases of the day and the celebrations.',
        m_af_saved: 'Puts in the sheet the combination of filters you saved. Then tap “See results” to use it.', m_af_saved_e: '“My money”: only My services with an amount.', m_af_saved_del: 'Removes that saved filter from this device. It does not delete anything from your activity.', m_af_saved_del_e: 'You no longer use “This week”.',
        m_af_save: 'Saves the combination of filters you have set with the name you choose, on this device.', m_af_save_e: 'You save “Invoices needing attention” to open it in one tap.', m_af_save_do: 'Saves the filter with that name.', m_af_save_do_e: 'You call it “My money”.', m_af_save_cancel: 'Does not save the filter and closes the name.', m_af_save_cancel_e: 'You changed your mind.',
        m_af_fty: 'Turns that kind on or off in the sheet. It is used when you tap “See results”.', m_af_fty_e: 'You keep only “Allies”.', m_af_fsvc: 'Limits “My services” to that service. If you pick none, all of them show.', m_af_fsvc_e: 'Only Invoices.',
        m_af_fwhen: 'Choose since when to see activity. “Pick dates” lets you choose from which day to which.', m_af_fwhen_e: '“7 days” for this week.', m_af_fst: 'Shows only what needs attention, what you have not read or what is already finished. Tap again to remove it.', m_af_fst_e: '“Needs attention” to see what is left.',
        m_af_fmo: 'Shows only what has an amount, or only what does not. Tap again to remove it.', m_af_fmo_e: '“With amount” to see your expenses.', m_af_clear: 'Removes all the filters in the sheet and leaves the usual ones.', m_af_clear_e: 'You want to start from zero.',
        m_af_apply: 'Uses the filters you left in the sheet and shows the results.', m_af_apply_e: 'After choosing kind and dates.', m_af_close: 'Closes the sheet without changing anything.', m_af_close_e: 'You changed your mind.',
    },
};

const blank = () => ({ types: DEFAULT_ON.slice(), svcs: [], when: 'all', from: '', to: '', st: '', mo: '', q: '' });
const YMD = /^\d{4}-\d{2}-\d{2}$/;
function norm(raw) {
    const b = blank(); if (!raw || typeof raw !== 'object') return b;
    const types = Array.isArray(raw.types) ? TYPES.filter((k) => raw.types.includes(k)) : [];
    if (types.length) b.types = types;
    if (Array.isArray(raw.svcs)) b.svcs = SVCS.filter((k) => raw.svcs.includes(k));
    b.when = WHENS.includes(raw.when) ? raw.when : 'all';
    b.from = YMD.test(raw.from || '') ? raw.from : ''; b.to = YMD.test(raw.to || '') ? raw.to : '';
    b.st = ['attn', 'unread', 'done'].includes(raw.st) ? raw.st : ''; b.mo = ['with', 'without'].includes(raw.mo) ? raw.mo : '';
    b.q = typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').slice(0, Q_MAX) : '';
    return b;
}
const clone = (f) => norm(JSON.parse(JSON.stringify(f)));
const fold = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const isoSec = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const ymdDate = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };

window.MiActFilter = function MiActFilter(H, opts) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const phoneKey = () => String((H.person() && H.person().phone) || '').replace(/\D/g, '');
    let mem = { phone: null, act: null, cal: null, saved: [] };
    let D = null;                 // la hoja abierta: { ctx, f (borrador), saving, name, n }
    let sum = null;               // lo último que dijo /activity/summary (qué categorías tienen historial)
    let sumSeq = 0;
    const read = (key) => { try { return norm(JSON.parse(H.store.get(key, '') || 'null')); } catch { return blank(); } };
    function ensure() {
        const p = phoneKey(); if (mem.phone === p) return; // otro teléfono (o la primera vez): se vuelve a leer de este aparato
        let saved = [];
        try { const raw = JSON.parse(H.store.get(`afs.${p}`, '') || '[]'); if (Array.isArray(raw)) saved = raw.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.f).slice(0, SAVED_MAX).map((s) => ({ id: s.id.slice(0, 24), name: s.name.slice(0, NAME_MAX), f: norm(s.f) })); } catch { saved = []; }
        mem = { phone: p, act: read(`afc.act.${p}`), cal: read(`afc.cal.${p}`), saved };
    }
    const get = (ctx) => { ensure(); return mem[ctx === 'cal' ? 'cal' : 'act']; };
    function set(ctx, f) { ensure(); const c = ctx === 'cal' ? 'cal' : 'act'; mem[c] = norm(f); if (mem.phone) H.store.set(`afc.${c}.${mem.phone}`, JSON.stringify(mem[c])); }
    const saved = () => { ensure(); return mem.saved; };
    function saveSaved() { if (mem.phone) H.store.set(`afs.${mem.phone}`, JSON.stringify(mem.saved)); }
    const reset = () => { mem = { phone: null, act: null, cal: null, saved: [] }; D = null; sum = null; sumSeq += 1; };

    // ---- qué se pide al servidor y qué se filtra aquí ----
    // «Por atender» no depende de las fechas en el servidor: si además se eligió un periodo, se recorta aquí
    const clientOnly = (f) => !!(f.q || f.mo || f.st === 'unread' || f.st === 'done' || (f.st === 'attn' && f.when !== 'all'));
    const activeCount = (f) => (f.svcs.length ? 1 : 0) + (f.when !== 'all' && !(f.when === 'range' && !f.from && !f.to) ? 1 : 0) + (f.st ? 1 : 0) + (f.mo ? 1 : 0) + (f.q ? 1 : 0);
    function whenRange(f) { // el inicio y el fin (sin incluirlo) en la hora del aparato, en UTC
        const n = new Date(); const day0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
        if (f.when === 'today') return { since: isoSec(day0) };
        if (f.when === '7d') return { since: isoSec(new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() - 6)) };
        if (f.when === 'month') return { since: isoSec(new Date(n.getFullYear(), n.getMonth(), 1)) };
        if (f.when === '3m') return { since: isoSec(new Date(n.getFullYear(), n.getMonth() - 2, 1)) };
        if (f.when === 'range') {
            const a = ymdDate(f.from); const b = ymdDate(f.to); const out = {};
            if (a) out.since = isoSec(a); if (b) out.until = isoSec(new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1));
            return out;
        }
        return {};
    }
    // los datos para la URL del servidor (sin `limit` ni `before`); con `noWhen` no se manda el periodo (Mes y Semana ponen el suyo)
    function params(f, o) {
        const p = {}; const opt = o || {};
        if (f.types.length < TYPES.length) p.type = f.types.join(',');
        if (f.svcs.length && f.types.includes('sv')) p.svc = f.svcs.join(',');
        if (!opt.noWhen) Object.assign(p, whenRange(f));
        if (f.st === 'attn') p.attn = '1';
        return p;
    }
    // lo que el servidor no sabe filtrar: texto, monto, «sin leer» y «terminado»
    function keep(ev, f) {
        if (f.st === 'attn' && !ev.attn) return false;
        if (f.st === 'unread' && !(ev.cat === 'note' && ev.attn)) return false;
        if (f.st === 'done' && ev.attn) return false;
        if (f.mo === 'with' && ev.amountCents == null) return false;
        if (f.mo === 'without' && ev.amountCents != null) return false;
        if (f.q) { const hay = fold(opts.text(ev)); if (!f.q.split(' ').filter(Boolean).every((w) => hay.includes(fold(w)))) return false; }
        return true;
    }
    // Calendario: lo mismo que arriba para una fila de la capa «Actividad» (tipos, servicio, estado y texto)
    function keepCal(it) {
        const f = get('cal');
        if (!f.types.includes(it.type)) return false;
        if (it.type === 'sv' && f.svcs.length && !f.svcs.includes(it.svc)) return false;
        return keep({ kind: it.evKind, cat: it.cat, type: it.type, svc: it.svc, params: it.params || {}, status: it.astatus || '', attn: !!it.attn, at: `${it.day}T${it.time || '00:00'}:00` }, { ...f, mo: '' });
    }
    const typeName = (k) => T(`af_t_${k}`);

    // ---- piezas que se pintan fuera de la hoja ----
    const allOn = (f) => f.types.length === TYPES.length;
    // La fila de tipos de Actividad: «Todo» y los siete (se pueden juntar varios)
    function typeRow(ctx) {
        const f = get(ctx);
        return `<div class="mi-actf-types" role="group" aria-label="${esc(T('af_types_aria'))}"><button type="button" class="mi-actf-t all${allOn(f) ? ' on' : ''}" data-act="act-ty" data-value="all" data-ctx="${ctx}" aria-pressed="${allOn(f) ? 'true' : 'false'}">${esc(T('af_all'))}</button>${TYPES.map((k) => { const on = f.types.includes(k); return `<button type="button" class="mi-actf-t${on ? ' on' : ''}" style="--c:${COLOR[k]}" data-act="act-ty" data-value="${k}" data-ctx="${ctx}" aria-pressed="${on ? 'true' : 'false'}"><i aria-hidden="true"></i>${esc(typeName(k))}</button>`; }).join('')}</div>`;
    }
    const toolsRow = (ctx, withExcel, busy) => {
        const n = activeCount(get(ctx));
        return `<div class="mi-actf-tools"><button type="button" class="mi-actf-pill${n ? ' on' : ''}" data-act="act-f-open" data-ctx="${ctx}" aria-haspopup="dialog">${ICON.filter}<span>${esc(n ? T('af_btn_n', { n }) : T('af_btn'))}</span></button>${withExcel ? `<button type="button" class="mi-actf-pill" data-act="act-download" ${busy ? 'disabled' : ''}>${ICON.dl}<span>${esc(T('af_excel'))}</span></button>` : ''}</div>`;
    };
    // Las siete filas con interruptor de la hoja «Capas» del Calendario
    function typeSwitches() {
        const f = get('cal');
        return TYPES.map((k) => { const on = f.types.includes(k); return `<button type="button" class="mi-actf-ls" data-act="act-ty" data-value="${k}" data-ctx="cal" role="switch" aria-checked="${on ? 'true' : 'false'}"><i class="mi-actf-dot" style="--c:${COLOR[k]}" aria-hidden="true"></i><span>${esc(typeName(k))}</span><i class="mi-act-sw${on ? ' on' : ''}" aria-hidden="true"></i></button>`; }).join('');
    }

    // ---- la hoja «Filtros» ----
    function renderKeep() { // repinta sin perder el botón con el foco ni dónde iba la hoja
        const a = document.activeElement; const act = a && a.dataset ? a.dataset.act : ''; const val = a && a.dataset ? a.dataset.value : '';
        const body = document.querySelector('.mi-actf-body'); const top = body ? body.scrollTop : 0;
        H.render();
        const b2 = document.querySelector('.mi-actf-body'); if (b2) b2.scrollTop = top;
        if (act) { const el = document.querySelector(`[data-act="${act}"]${val ? `[data-value="${val}"]` : ''}`); if (el && el !== document.activeElement) el.focus(); }
    }
    const svcOn = (key) => (opts.svcOn ? opts.svcOn(key) : true) || (sum && sum.has && SVC_CATS[key].some((c) => sum.has[c]));
    async function refreshCount() {
        if (!D) return; const seq = ++sumSeq; const d = D;
        const ask = new URLSearchParams(params(d.f, { noWhen: d.ctx === 'cal' }));
        try {
            const out = await H.api('GET', `/activity/summary${ask.toString() ? `?${ask.toString()}` : ''}`);
            if (seq !== sumSeq || D !== d) return;
            sum = { has: out.has || {} }; d.n = clientOnly(d.f) ? null : (d.f.st === 'attn' ? Number(out.attn) || 0 : Number(out.total) || 0);
        } catch (e) { if (seq === sumSeq && H.fail(e, true)) return; if (seq === sumSeq && D === d) d.n = null; }
        if (D === d && S.modal && S.modal.type === 'act-sheet') renderKeep();
    }
    function open(ctx) {
        const c = ctx === 'cal' ? 'cal' : 'act';
        D = { ctx: c, f: clone(get(c)), saving: false, name: '', n: null, msg: '' };
        S.modal = { type: 'act-sheet', ctx: c }; H.render(); refreshCount();
        setTimeout(() => { const el = document.querySelector('.mi-actf-sheet .mi-actf-c'); if (el) el.focus(); }, 30);
    }
    function sheet() {
        if (!D) return '';
        const f = D.f; const cal = D.ctx === 'cal';
        const chip = (act, value, label, on, extra) => `<button type="button" class="mi-actf-c${on ? ' on' : ''}" data-act="${act}" data-value="${esc(value)}" aria-pressed="${on ? 'true' : 'false'}"${extra && extra.style ? ` style="${extra.style}"` : ''}>${extra && extra.dot ? '<i class="mi-actf-dot" aria-hidden="true"></i>' : ''}<span>${esc(label)}</span>${on ? `<i class="mi-actf-ok" aria-hidden="true">${ICON.check}</i>` : ''}</button>`;
        const savedChips = saved().map((s) => `<span class="mi-actf-sv"><button type="button" class="mi-actf-c" data-act="act-f-saved" data-value="${esc(s.id)}"><span>${esc(s.name)}</span></button><button type="button" class="mi-actf-x" data-act="act-f-saved-del" data-value="${esc(s.id)}" aria-label="${esc(T('af_saved_del', { name: s.name }))}">${ICON.x}</button></span>`).join('');
        const saveBox = D.saving
            ? `<form class="mi-actf-name" id="mi-act-f-save"><label class="mi-sr" for="mi-act-f-name">${esc(T('af_save_name'))}</label><input id="mi-act-f-name" type="text" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${esc(T('af_save_name'))}" value="${esc(D.name)}" required><div class="row"><button type="button" class="mi-btn ghost small" data-act="act-f-save-cancel">${esc(T('af_save_cancel'))}</button><button type="submit" class="mi-btn small" data-act="act-f-save-do">${esc(T('af_save_btn'))}</button></div></form>`
            : (saved().length >= SAVED_MAX ? `<p class="mi-muted mi-actf-note">${esc(T('af_saved_full', { n: SAVED_MAX }))}</p>` : '');
        const addBtn = !D.saving && saved().length < SAVED_MAX ? `<button type="button" class="mi-actf-c add" data-act="act-f-save">${esc(T('af_save_add'))}</button>` : '';
        const what = `<button type="button" class="mi-actf-c${allOn(f) ? ' on' : ''}" data-act="act-f-ty" data-value="all" aria-pressed="${allOn(f) ? 'true' : 'false'}"><span>${esc(T('af_all'))}</span>${allOn(f) ? `<i class="mi-actf-ok" aria-hidden="true">${ICON.check}</i>` : ''}</button>${TYPES.map((k) => chip('act-f-ty', k, typeName(k), f.types.includes(k), { dot: true, style: `--c:${COLOR[k]}` })).join('')}`;
        const svcs = SVCS.filter((k) => svcOn(k) || f.svcs.includes(k)).map((k) => chip('act-f-svc', k, T(`af_s_${k}`), f.svcs.includes(k))).join('');
        const whens = ['today', '7d', 'month', '3m', 'all'].map((k) => chip('act-f-when', k, T(`af_w_${k}`), f.when === k)).join('') + chip('act-f-when', 'range', T('af_w_range'), f.when === 'range');
        const range = f.when === 'range' ? `<div class="mi-actf-range"><label>${esc(T('af_from'))}<input id="mi-act-f-from" type="date" value="${esc(f.from)}"></label><label>${esc(T('af_to'))}<input id="mi-act-f-to" type="date" value="${esc(f.to)}"></label></div>` : '';
        const states = [['attn', 'af_st_attn'], ['unread', 'af_st_unread'], ['done', 'af_st_done']].map(([k, key]) => chip('act-f-st', k, T(key), f.st === k)).join('');
        const money = cal ? '' : [['with', 'af_mo_with'], ['without', 'af_mo_without']].map(([k, key]) => chip('act-f-mo', k, T(key), f.mo === k)).join('');
        const label = D.n === null ? T('af_see0') : (D.n === 1 ? T('af_see1') : T('af_see', { n: D.n }));
        return `<div class="mi-modal-bg mi-act-bg" role="presentation"><button type="button" class="mi-act-scrim" data-act="modal-close" aria-label="${esc(T('af_close'))}"></button><div class="mi-modal mi-act-sheet mi-actf-sheet" role="dialog" aria-modal="true" aria-labelledby="mi-actf-h"><div class="mi-act-grab" aria-hidden="true"></div>
            <div class="mi-actf-head"><h2 id="mi-actf-h">${esc(T('af_title'))}</h2><button type="button" class="mi-actf-close" data-act="act-f-close" aria-label="${esc(T('af_close'))}">${ICON.x}</button></div>
            <div class="mi-actf-body">
                <h3 class="mi-actf-h">${esc(T('af_sec_saved'))}</h3><div class="mi-actf-cs">${savedChips}${addBtn}</div>${saveBox}${saved().length || D.saving ? '' : `<p class="mi-muted mi-actf-note">${esc(T('af_saved_hint'))}</p>`}
                <h3 class="mi-actf-h">${esc(T('af_sec_what'))}</h3><div class="mi-actf-cs">${what}</div>${f.types.includes('ce') && f.types.includes('fr') ? '' : `<p class="mi-muted mi-actf-note">${esc(T('af_off_hint'))}</p>`}
                ${svcs ? `<h3 class="mi-actf-h">${esc(T('af_sec_svc'))} <small>${esc(T('af_svc_hint'))}</small></h3><div class="mi-actf-cs">${svcs}</div>` : ''}
                ${cal ? '' : `<h3 class="mi-actf-h">${esc(T('af_sec_when'))}</h3><div class="mi-actf-cs">${whens}</div>${range}`}
                <h3 class="mi-actf-h">${esc(T(cal ? 'af_sec_state_cal' : 'af_sec_state'))}</h3><div class="mi-actf-cs">${states}${money}</div>
                <h3 class="mi-actf-h"><label for="mi-act-f-q">${esc(T('af_sec_search'))}</label></h3><input id="mi-act-f-q" class="mi-actf-q" type="search" maxlength="${Q_MAX}" autocomplete="off" placeholder="${esc(T('af_search_ph'))}" value="${esc(f.q)}">
            </div>
            <div class="row mi-actf-foot"><button type="button" class="mi-btn ghost" data-act="act-f-clear">${esc(T('af_clear'))}</button><button type="button" class="mi-btn" data-act="act-f-apply">${esc(label)}</button></div></div></div>`;
    }
    const modal = (m) => (m.type === 'act-sheet' ? sheet() : '');

    // ---- acciones ----
    const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : list.concat(v));
    function toggleTypes(f, v) {
        if (v === 'all') f.types = allOn(f) ? DEFAULT_ON.slice() : TYPES.slice();
        else if (TYPES.includes(v)) { const next = TYPES.filter((k) => (k === v ? !f.types.includes(k) : f.types.includes(k))); if (next.length) f.types = next; } // siempre queda al menos un tipo
        return f;
    }
    // → true si la acción era de los filtros (el resto de Actividad no la mira)
    function click(act, el) {
        const val = el && el.dataset ? el.dataset.value : ''; const ctx = el && el.dataset ? el.dataset.ctx : '';
        switch (act) {
            case 'act-ty': { const f = clone(get(ctx)); toggleTypes(f, val); set(ctx, f); if (opts.onChange) opts.onChange(ctx); return true; }
            case 'act-f-open': open(ctx); return true;
            case 'act-f-close': S.modal = null; D = null; sumSeq += 1; H.render(); return true;
            case 'act-f-ty': if (D) { toggleTypes(D.f, val); renderKeep(); refreshCount(); } return true;
            case 'act-f-svc': if (D && SVCS.includes(val)) { D.f.svcs = toggle(D.f.svcs, val); renderKeep(); refreshCount(); } return true;
            case 'act-f-when': if (D && WHENS.includes(val)) { D.f.when = D.f.when === val && val !== 'all' ? 'all' : val; renderKeep(); refreshCount(); } return true;
            case 'act-f-st': if (D && ['attn', 'unread', 'done'].includes(val)) { D.f.st = D.f.st === val ? '' : val; renderKeep(); refreshCount(); } return true;
            case 'act-f-mo': if (D && ['with', 'without'].includes(val)) { D.f.mo = D.f.mo === val ? '' : val; renderKeep(); refreshCount(); } return true;
            case 'act-f-clear': if (D) { D.f = blank(); D.saving = false; renderKeep(); refreshCount(); } return true;
            case 'act-f-apply': if (D) { const c = D.ctx; set(c, D.f); S.modal = null; D = null; sumSeq += 1; H.render(); if (opts.onChange) opts.onChange(c); } return true;
            case 'act-f-saved': if (D) { const s = saved().find((x) => x.id === val); if (s) { D.f = clone(s.f); renderKeep(); refreshCount(); } } return true;
            case 'act-f-saved-del': if (D) { mem.saved = mem.saved.filter((x) => x.id !== val); saveSaved(); renderKeep(); } return true;
            case 'act-f-save': if (D) { D.saving = true; D.name = ''; renderKeep(); setTimeout(() => { const el2 = document.getElementById('mi-act-f-name'); if (el2) el2.focus(); }, 30); } return true;
            case 'act-f-save-cancel': if (D) { D.saving = false; renderKeep(); } return true;
            case 'act-f-save-do': return true; // el botón manda el formulario (submit)
            default: return false;
        }
    }
    function submit(form) {
        if (form.id !== 'mi-act-f-save' || !D) return false;
        const name = String((document.getElementById('mi-act-f-name') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
        if (!name) return true;
        ensure();
        const entry = { id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, f: clone(D.f) };
        mem.saved = mem.saved.filter((x) => fold(x.name) !== fold(name)).concat(entry).slice(-SAVED_MAX);
        saveSaved(); D.saving = false; D.name = ''; H.toast(T('af_saved_ok')); renderKeep();
        return true;
    }
    function input(event) { // el cuadro de buscar y el nombre: se guardan sin repintar (así no se pierde el cursor)
        const t = event.target; if (!t || !t.id || !D) return false;
        if (t.id === 'mi-act-f-q') { D.f.q = t.value.replace(/\s+/g, ' ').slice(0, Q_MAX); D.n = clientOnly(D.f) ? null : D.n; if (!clientOnly(D.f)) refreshCount(); else { const b = document.querySelector('[data-act="act-f-apply"]'); if (b) b.textContent = T('af_see0'); } return true; }
        if (t.id === 'mi-act-f-name') { D.name = t.value.slice(0, NAME_MAX); return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t || !t.id || !D) return false;
        if (t.id === 'mi-act-f-from' || t.id === 'mi-act-f-to') { const v = YMD.test(t.value) ? t.value : ''; if (t.id === 'mi-act-f-from') D.f.from = v; else D.f.to = v; if (D.f.from && D.f.to && D.f.to < D.f.from) { if (t.id === 'mi-act-f-from') D.f.to = ''; else D.f.from = ''; renderKeep(); } refreshCount(); return true; }
        return false;
    }
    return { TYPES, COLOR, ICON, get, set, saved, reset, clientOnly, activeCount, params, whenRange, keep, keepCal, typeName, typeRow, toolsRow, typeSwitches, open, modal, click, submit, input, change, svcOn, SVC_CATS };
};
})();
