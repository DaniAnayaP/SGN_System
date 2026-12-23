// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiTrainCharts (y module.exports para las pruebas de Node). mi-train.js lo arma con lo que necesita (textos, planes ya leídos, navegación) y lo muestra arriba de «Para mí».
//   · SIN RUTA NUEVA: las actividades salen de los planes que /training/mine ya trae; los certificados, de GET /training/certificates y GET /training/ext-certs (las mismas lecturas de la pantalla «Certificados»). Todo es de SOLO LECTURA.
//   · LO QUE YA HAY ARRIBA (planes terminados / pendientes, objetivo y las dos rueditas) NO se repite: este panel cuenta ACTIVIDADES (no planes), lo que sigue con fecha y los certificados.
//   · NO INVENTA: los certificados de la app no tienen fecha de vencimiento, así que los «vencimientos» salen SOLO de los certificados externos que la persona anotó con fecha de vigencia (y se dice). La ventana de «por vencer» (60 días*) es de este panel.
//   · Rojo solo para lo malo (vencida, certificado vencido, no aprobada), siempre con icono y palabra, nunca solo color. Sin actividades ni certificados NO se grafican ceros, pero el panel NO desaparece (Daniel, 2026-12-22: «lo primero que quisiera ver, así como en todos los servicios, son los gráficos»):
//     se queda el mismo cuadro de «sin datos» de Inversiones y Préstamos, con una invitación («Aquí verás cómo vas en tus capacitaciones») y, si la persona puede armar planes, el botón «Armar un plan».
//   · GRÁFICOS DE CADA PLAN (planView): arriba de la pantalla de un plan, «Cómo va este plan» con las MISMAS piezas y la misma cuenta, pero solo de las actividades de ESE plan (anillo, barra por estado, cifras que abren su lista, lo que sigue con fecha y la
//     calificación promedio si ya tiene). Sin ruta nueva: el plan ya trae todo lo que hace falta. Un plan sin actividades tuyas no grafica nada y lo dice. Un plan terminado dice «Terminado», sin regaños.
//   · «Indagar»: tocar una cifra abre abajo la lista de esas actividades (cada una abre su pantalla de siempre); los certificados llevan a «Certificados». Las piezas de dibujo son las compartidas (mi-svc-charts.js).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const SOON_DAYS = 60;   // un certificado externo se marca «por vencer» desde 60 días antes (decisión de este panel)
const LIST_TOP = 8;     // cuántas actividades se listan al tocar una cifra; las demás se dicen («Y N más»)
const NEXT_TOP = 5;     // cuántas actividades con fecha salen en «Lo que sigue»
const EXP_TOP = 5;      // cuántos certificados salen en «Vencimientos»
const PL_NEXT_TOP = 3;  // cuántas actividades con fecha salen en «Lo que sigue» DENTRO de un plan
const KINDS = ['done', 'todo', 'review', 'overdue', 'failed'];

const TXT = {
    es: {
        trc_empty_title: 'Aquí verás cómo vas en tus capacitaciones.', trc_empty_make: 'Arma tu primer plan, o acepta el que alguien te dé, y verás cuánto llevas, lo que sigue y tus certificados.',
        trc_empty_closed: 'Cuando alguien te dé un plan y lo aceptes, verás cuánto llevas, lo que sigue y tus certificados.', trc_empty_list: 'No hay actividades tuyas en esta lista. Cuando las haya, verás cuánto llevas y lo que sigue.',
        trc_pl_how: 'Cómo va este plan', trc_pl_ring_done: 'Terminado', trc_pl_ring_aria: 'Has terminado el {p} por ciento de las actividades de este plan', trc_pl_ring_aria_done: 'Terminaste este plan: el 100 por ciento de sus actividades',
        trc_pl_of_total: '{done} de {total} actividades hechas', trc_pl_finished: 'Plan terminado', trc_pl_grade: 'Calificación promedio: {g}', trc_pl_next_sub: 'Lo próximo de este plan, con fecha límite',
        trc_pl_empty_title: 'Este plan aún no tiene actividades tuyas.', trc_pl_empty_body: 'Cuando las tengas, aquí verás cuánto llevas y lo que sigue.',
        trc_how: 'Cómo vas en tus capacitaciones', trc_ring_word: 'hecho', trc_ring_aria: 'Has terminado el {p} por ciento de tus actividades', trc_left: 'Por hacer', trc_of_total: 'de {total} actividades · terminaste {done}',
        trc_sub: 'Actividades de tus planes: {done} de {total} terminadas', trc_overdue_one: 'Hay 1 vencida', trc_overdue_n: 'Hay {n} vencidas', trc_all_done: 'Terminaste todo lo de tus planes',
        trc_c_done: 'Terminadas', trc_c_todo: 'Por hacer', trc_c_review: 'En revisión', trc_c_overdue: 'Vencidas', trc_c_failed: 'Sin aprobar', trc_lg_attn: 'Vencidas o sin aprobar', trc_tap_tiles: 'Toca una cifra para ver esas actividades abajo',
        trc_list_more: 'Y {n} más (están en tus planes)', trc_act_abbr: 'Act.', trc_row_undated: 'Sin fecha límite',
        trc_next_title: 'Lo que sigue', trc_next_sub: 'Actividades por hacer con fecha límite', trc_late_1: 'Vencida desde ayer', trc_late_n: 'Vencida hace {n} días', trc_next_0: 'Es hoy', trc_next_1: 'Es mañana', trc_next_n: 'En {n} días',
        trc_next_undated_one: 'Otra más no tiene fecha límite', trc_next_undated_n: '{n} más no tienen fecha límite', trc_tap_next: 'Toca una actividad para abrirla',
        trc_cert_title: 'Tus certificados', trc_cert_sub: 'Los que te dio la app y los que tú anotaste', trc_cert_got: 'Obtenidos', trc_cert_ext: 'Externos', trc_cert_by_area: 'Por tipo', trc_a_work: 'Laboral', trc_a_personal: 'Personal',
        trc_cert_last: 'El más reciente', trc_cert_issued: 'Emitido el {d}', trc_tap_certs: 'Toca para ver tus certificados', trc_cert_n_one: '1 certificado', trc_cert_n_many: '{n} certificados',
        trc_ext_note: 'Los externos los anotaste tú: la app no los verifica. Los certificados de la app no tienen fecha de vencimiento.',
        trc_exp_title: 'Vencimientos de certificados', trc_exp_sub: 'Solo los externos que anotaste con fecha de vigencia', trc_exp_late_1: 'Venció ayer', trc_exp_late_n: 'Vencido hace {n} días', trc_exp_0: 'Vence hoy', trc_exp_1: 'Vence mañana', trc_exp_soon: 'Vence en {n} días', trc_exp_ok: 'Vigente hasta {d}',
        trc_exp_note: 'Se marca «por vencer» desde {n} días antes.', trc_exp_nodate_one: '1 certificado externo no tiene fecha de vigencia.', trc_exp_nodate_n: '{n} certificados externos no tienen fecha de vigencia.',
        trc_th_what: 'Qué', trc_th_n: 'Cantidad', trc_th_act: 'Actividad', trc_th_plan: 'Plan', trc_th_due: 'Fecha límite', trc_th_cert: 'Certificado', trc_th_inst: 'Institución', trc_th_until: 'Vigente hasta', trc_th_state: 'Estado',
        // Modo ayuda (mi-help.js los enlaza por su data-act: BY_ACT['tr-ic-…'] = 'tr_ic_…')
        m_tr_ic_go: 'Abre abajo la lista de esas actividades; tócala otra vez para cerrarla.', m_tr_ic_go_e: 'Tocas «Vencidas» y ves cuáles son.',
        m_tr_ic_pgo: 'Abre abajo la lista de las actividades de ESTE plan que están en ese estado; tócala otra vez para cerrarla.', m_tr_ic_pgo_e: 'Tocas «Por hacer» y ves qué le falta a este plan.',
        m_tr_ic_certs: 'Te lleva a «Certificados», con los de la app y los externos que anotaste.', m_tr_ic_certs_e: 'Quieres ver cuándo vence un certificado.',
        m_tr_ic_table: 'Muestra u oculta las mismas cifras del gráfico en una tabla.', m_tr_ic_table_e: 'Para leer cada dato con calma.',
    },
    en: {
        trc_empty_title: 'Here you will see how your training is going.', trc_empty_make: 'Make your first plan, or accept the one someone gives you, and you will see how far you are, what is next and your certificates.',
        trc_empty_closed: 'When someone gives you a plan and you accept it, you will see how far you are, what is next and your certificates.', trc_empty_list: 'There are no activities of yours in this list. When there are, you will see how far you are and what is next.',
        trc_pl_how: 'How this plan is going', trc_pl_ring_done: 'Finished', trc_pl_ring_aria: 'You have finished {p} percent of the activities in this plan', trc_pl_ring_aria_done: 'You finished this plan: 100 percent of its activities',
        trc_pl_of_total: '{done} of {total} activities done', trc_pl_finished: 'Plan finished', trc_pl_grade: 'Average grade: {g}', trc_pl_next_sub: 'What is next in this plan, with a due date',
        trc_pl_empty_title: 'This plan has no activities of yours yet.', trc_pl_empty_body: 'When you have some, you will see here how far you are and what is next.',
        trc_how: 'How your training is going', trc_ring_word: 'done', trc_ring_aria: 'You have finished {p} percent of your activities', trc_left: 'To do', trc_of_total: 'of {total} activities · you finished {done}',
        trc_sub: 'Activities of your plans: {done} of {total} finished', trc_overdue_one: '1 is overdue', trc_overdue_n: '{n} are overdue', trc_all_done: 'You finished everything in your plans',
        trc_c_done: 'Finished', trc_c_todo: 'To do', trc_c_review: 'In review', trc_c_overdue: 'Overdue', trc_c_failed: 'Not passed', trc_lg_attn: 'Overdue or not passed', trc_tap_tiles: 'Tap a figure to see those activities below',
        trc_list_more: 'And {n} more (they are in your plans)', trc_act_abbr: 'Task', trc_row_undated: 'No due date',
        trc_next_title: 'What is next', trc_next_sub: 'Activities to do that have a due date', trc_late_1: 'Overdue since yesterday', trc_late_n: 'Overdue by {n} days', trc_next_0: 'It is today', trc_next_1: 'It is tomorrow', trc_next_n: 'In {n} days',
        trc_next_undated_one: '1 more has no due date', trc_next_undated_n: '{n} more have no due date', trc_tap_next: 'Tap an activity to open it',
        trc_cert_title: 'Your certificates', trc_cert_sub: 'The ones the app gave you and the ones you added', trc_cert_got: 'Earned', trc_cert_ext: 'External', trc_cert_by_area: 'By type', trc_a_work: 'Work', trc_a_personal: 'Personal',
        trc_cert_last: 'The most recent', trc_cert_issued: 'Issued on {d}', trc_tap_certs: 'Tap to see your certificates', trc_cert_n_one: '1 certificate', trc_cert_n_many: '{n} certificates',
        trc_ext_note: 'You added the external ones yourself: the app does not verify them. The certificates from the app have no expiry date.',
        trc_exp_title: 'Certificate expirations', trc_exp_sub: 'Only the external ones you added with a valid-until date', trc_exp_late_1: 'Expired yesterday', trc_exp_late_n: 'Expired {n} days ago', trc_exp_0: 'Expires today', trc_exp_1: 'Expires tomorrow', trc_exp_soon: 'Expires in {n} days', trc_exp_ok: 'Valid until {d}',
        trc_exp_note: 'A certificate is marked “expiring soon” from {n} days before.', trc_exp_nodate_one: '1 external certificate has no valid-until date.', trc_exp_nodate_n: '{n} external certificates have no valid-until date.',
        trc_th_what: 'What', trc_th_n: 'Count', trc_th_act: 'Activity', trc_th_plan: 'Plan', trc_th_due: 'Due date', trc_th_cert: 'Certificate', trc_th_inst: 'Institution', trc_th_until: 'Valid until', trc_th_state: 'Status',
        // Help mode (mi-help.js links them by data-act: BY_ACT['tr-ic-…'] = 'tr_ic_…')
        m_tr_ic_go: 'Opens below the list of those activities; tap it again to close it.', m_tr_ic_go_e: 'You tap “Overdue” and see which ones they are.',
        m_tr_ic_pgo: 'Opens below the list of the activities of THIS plan that are in that state; tap it again to close it.', m_tr_ic_pgo_e: 'You tap “To do” and see what this plan still needs.',
        m_tr_ic_certs: 'Takes you to “Certificates”, with the ones from the app and the external ones you added.', m_tr_ic_certs_e: 'You want to see when a certificate expires.',
        m_tr_ic_table: 'Shows or hides the same figures of the chart as a table.', m_tr_ic_table_e: 'To read each piece of data calmly.',
    },
};

// ---------------------------------------------------------------- piezas puras (se prueban solas)
const dayNum = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000 : NaN; };
const daysTo = (iso, today) => dayNum(iso) - dayNum(today);
// En qué grupo cae una actividad MÍA: terminada, en revisión (ya la entregó), sin aprobar o por hacer (empezada o no). «Vencida» = por hacer con fecha límite que ya pasó.
function kindOf(it, today) {
    if (it.status === 'done') return 'done';
    if (it.status === 'submitted') return 'review';
    if (it.status === 'failed') return 'failed';
    return it.due && it.due < today ? 'overdue' : 'todo';
}
// La frase de «cuándo toca»: { key, params, late } (days negativo = ya pasó)
function whenKey(days) {
    if (days < 0) return days === -1 ? { key: 'trc_late_1', params: {}, late: true } : { key: 'trc_late_n', params: { n: -days }, late: true };
    if (days === 0) return { key: 'trc_next_0', params: {}, late: false };
    if (days === 1) return { key: 'trc_next_1', params: {}, late: false };
    return { key: 'trc_next_n', params: { n: days }, late: false };
}
// Un certificado externo según su vigencia: 'expired' | 'soon' (dentro de SOON_DAYS) | 'ok'
function expState(days) { return days < 0 ? 'expired' : days <= SOON_DAYS ? 'soon' : 'ok'; }
function expKey(days) {
    if (days < 0) return days === -1 ? { key: 'trc_exp_late_1', params: {} } : { key: 'trc_exp_late_n', params: { n: -days } };
    if (days === 0) return { key: 'trc_exp_0', params: {} };
    if (days === 1) return { key: 'trc_exp_1', params: {} };
    return { key: 'trc_exp_soon', params: { n: days } };
}
const byDueThenId = (a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')) || a.id - b.id;
// Todo el panel sale de los planes (ya filtrados por el tipo que eligió la persona), los certificados y los externos. certs / ext = null mientras no han llegado (ese bloque no se dibuja).
function summarize(plans, certs, ext, today, area) {
    const items = [];
    (Array.isArray(plans) ? plans : []).forEach((p) => (p.sections || []).forEach((s) => (s.items || []).forEach((it) => {
        if (it && it.mine) items.push({ id: it.id, num: it.num, title: it.title || '', plan: p.name || '', status: it.status, due: it.due || '', kind: kindOf(it, today) });
    })));
    const out = { total: items.length, lists: { done: [], todo: [], review: [], overdue: [], failed: [] } };
    items.forEach((x) => out.lists[x.kind].push(x));
    Object.values(out.lists).forEach((l) => l.sort(byDueThenId));
    const n = (k) => out.lists[k].length;
    out.done = n('done'); out.review = n('review'); out.failed = n('failed'); out.overdue = n('overdue'); out.todoAll = n('todo') + n('overdue'); out.todoOk = n('todo');
    out.lists.todo = out.lists.overdue.concat(out.lists.todo); // «Por hacer» incluye las vencidas (primero)
    out.pct = out.total ? Math.round((out.done / out.total) * 100) : null;
    const dated = out.lists.todo.filter((x) => x.due); // ya viene ordenado por fecha (las vencidas primero)
    out.next = dated.slice(0, NEXT_TOP).map((x) => ({ ...x, days: daysTo(x.due, today) }));
    out.undated = out.lists.todo.length - dated.length;
    const inArea = (c) => !area || area === 'all' || c.area === area;
    if (Array.isArray(certs)) {
        const mine = certs.filter(inArea);
        const sorted = mine.slice().sort((a, b) => String(b.issuedAt).localeCompare(String(a.issuedAt)) || b.id - a.id);
        out.certs = { n: mine.length, work: mine.filter((c) => c.area === 'work').length, personal: mine.filter((c) => c.area === 'personal').length, last: sorted[0] || null };
    } else out.certs = null;
    if (Array.isArray(ext)) {
        const mine = ext.filter(inArea);
        const dated2 = mine.filter((c) => c.validUntil).map((c) => ({ id: c.id, name: c.name, institution: c.institution, validUntil: c.validUntil, days: daysTo(c.validUntil, today) })).map((c) => ({ ...c, state: expState(c.days) }));
        dated2.sort((a, b) => a.days - b.days || a.id - b.id);
        out.ext = { n: mine.length, rows: dated2, expired: dated2.filter((c) => c.state === 'expired').length, soon: dated2.filter((c) => c.state === 'soon').length, ok: dated2.filter((c) => c.state === 'ok').length, nodate: mine.length - dated2.length };
    } else out.ext = null;
    return out;
}

// ---------------------------------------------------------------- el módulo que usa mi-train.js
// C = { today(), goCerts() }  (abrir una actividad o un certificado lo hace el data-act de siempre: tr-act / tr-cert-open)
function MiTrainCharts(H, C) {
    const K = (typeof window !== 'undefined' && window.MiSvcCharts) || require('./mi-svc-charts.js');
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const ST = { certs: null, ext: null, kind: '', open: {}, busy: false, seq: 0, loaded: false, loading: false, pkind: '', pplan: 0 };
    const k = K.kit(H, 'tr-ic', ST); const P = K.pure;
    const certsTxt = (n) => T(n === 1 ? 'trc_cert_n_one' : 'trc_cert_n_many', { n });
    const dayParts = (d) => P.dayLabel(d, H.locale()).split(' ');
    const KIND_ICON = { done: 'check', todo: 'hourglass', review: 'clock', overdue: 'clock', failed: 'ban' };

    // una actividad que se toca (abre su pantalla de siempre: data-act="tr-act")
    function actRow(x, today, showPlan) {
        const w = x.due ? whenKey(daysTo(x.due, today)) : null; const late = x.kind === 'overdue';
        const [dd, mm] = x.due ? dayParts(x.due) : [String(x.num), T('trc_act_abbr')];
        const when = x.due && x.kind !== 'done' && x.kind !== 'review' && x.kind !== 'failed' ? (w.late ? `<span class="sc-st bad">${k.ic('clock')}${esc(T(w.key, w.params))}</span>` : esc(T(w.key, w.params))) : x.kind === 'failed' ? `<span class="sc-st bad">${k.ic('ban')}${esc(T('trc_c_failed'))}</span>` : x.kind === 'review' ? `${k.ic('clock', 'sc-ni')}${esc(T('trc_c_review'))}` : x.kind === 'done' ? `${k.ic('check', 'sc-g')}${esc(T('trc_c_done'))}` : esc(T('trc_row_undated'));
        const bad = late || x.kind === 'failed';
        return `<li><button type="button" class="sc-dr${bad ? ' bad' : ''}" data-act="tr-act" data-id="${esc(x.id)}" aria-label="${esc(`${x.title} · ${x.plan}`)}"><span class="sc-dd"><b>${esc(dd || '')}</b><small>${esc(mm || '')}</small></span><span class="sc-dt"><b>${esc(x.title)}</b><small>${showPlan ? `${esc(x.plan)} · ` : ''}${when}</small></span></button></li>`;
    }

    // las cinco cifras (una por estado) y la lista que se abre al tocar una; las usan el panel de arriba y el de cada plan
    const defsOf = (s) => [
        { kind: 'g', icon: 'check', key: 'done', label: T('trc_c_done'), n: s.done }, { kind: 'b', icon: 'hourglass', key: 'todo', label: T('trc_c_todo'), n: s.todoAll }, { kind: 'ni', icon: 'clock', key: 'review', label: T('trc_c_review'), n: s.review },
        { kind: 'r', icon: 'clock', key: 'overdue', label: T('trc_c_overdue'), n: s.overdue, bad: true }, { kind: 'r', icon: 'ban', key: 'failed', label: T('trc_c_failed'), n: s.failed, bad: true },
    ];
    function openList(kind, s, today, id, showPlan) {
        if (!kind || !s.lists[kind] || !s.lists[kind].length) return '';
        const l = s.lists[kind]; const more = l.length > LIST_TOP ? `<p class="sc-mu">${esc(T('trc_list_more', { n: l.length - LIST_TOP }))}</p>` : '';
        return `<ul class="sc-dl" id="${id}">${l.slice(0, LIST_TOP).map((x) => actRow(x, today, showPlan)).join('')}</ul>${more}`;
    }

    // ---- bloque 1: cómo vas (anillo + por hacer + barra + cifras que abren su lista)
    function hero(s, today) {
        const attn = s.overdue + s.failed;
        const clean = s.todoAll === 0 && s.review === 0 && s.failed === 0;
        const status = s.overdue ? `<span class="sc-st bad">${k.ic('clock')}${esc(T(s.overdue === 1 ? 'trc_overdue_one' : 'trc_overdue_n', { n: s.overdue }))}</span>` : clean ? `<span class="sc-st">${k.ic('check')}${esc(T('trc_all_done'))}</span>` : '';
        const right = `<div class="sc-rt"><small>${esc(T('trc_left'))}</small><div class="sc-big">${esc(s.todoAll)}</div>${status}<span class="sc-mu">${esc(T('trc_of_total', { total: s.total, done: s.done }))}</span></div>`;
        const defs = defsOf(s);
        const tiles = defs.filter((d) => d.n > 0).map((d) => k.tile({ ...d, act: 'tr-ic-go', value: d.key, extra: ` aria-expanded="${ST.kind === d.key}"` })).join('');
        const legend = k.legend([['gg', T('trc_c_done')], ['bl', T('trc_c_todo')], ...(s.review ? [['sf', T('trc_c_review')]] : []), ...(attn ? [['at', T('trc_lg_attn')]] : [])]);
        const list = openList(ST.kind, s, today, 'mi-tr-open-list', true);
        const stack = k.stack([['g', s.done], ['b', s.todoOk], ['s', s.review], ['a', attn]], 100);
        return k.card(T('trc_how'), `<div class="sc-rh">${k.ring(s.pct, T('trc_ring_word'), T('trc_ring_aria', { p: s.pct }))}${right}</div><p class="sc-mu">${esc(T('trc_sub', { done: s.done, total: s.total }))}</p>${stack}${legend}<div class="sc-fi">${tiles}</div>${list || k.hint(T('trc_tap_tiles'))}`, 'sc-hero');
    }

    // ---- bloque 2: lo que sigue (por hacer, con fecha límite; las vencidas primero, con icono y palabra)
    function next(s, today, o) {
        const top = (o && o.top) || NEXT_TOP; const showPlan = !o || o.showPlan !== false; const list = s.next.slice(0, top);
        if (!list.length) return '';
        const rows = list.map((x) => { const w = whenKey(x.days); const [dd, mm] = dayParts(x.due); return `<li><button type="button" class="sc-dr${w.late ? ' bad' : ''}" data-act="tr-act" data-id="${esc(x.id)}" aria-label="${esc(`${x.title} · ${x.plan} · ${T(w.key, w.params)}`)}"><span class="sc-dd"><b>${esc(dd || '')}</b><small>${esc(mm || '')}</small></span><span class="sc-dt"><b>${esc(x.title)}</b><small>${showPlan ? `${esc(x.plan)} · ` : ''}${w.late ? `<span class="sc-st bad">${k.ic('clock')}${esc(T(w.key, w.params))}</span>` : esc(T(w.key, w.params))}</small></span></button></li>`; }).join('');
        const und = s.undated > 0 ? `<p class="sc-mu">${esc(T(s.undated === 1 ? 'trc_next_undated_one' : 'trc_next_undated_n', { n: s.undated }))}</p>` : '';
        const table = showPlan ? k.table('next', [T('trc_th_act'), T('trc_th_plan'), T('trc_th_due')], list.map((x) => [esc(x.title), esc(x.plan), esc(x.due)])) : k.table('pnext', [T('trc_th_act'), T('trc_th_due')], list.map((x) => [esc(x.title), esc(x.due)]));
        return k.card(T('trc_next_title'), `<p class="sc-sub">${esc(T(showPlan ? 'trc_next_sub' : 'trc_pl_next_sub'))}</p><ul class="sc-dl">${rows}</ul>${und}${k.hint(T('trc_tap_next'))}${table}`);
    }

    // ---- bloque 3: tus certificados (los de la app y los externos que anotó)
    function certs(s) {
        const c = s.certs; const e = s.ext;
        if (!c && !e) return '';
        const cn = c ? c.n : 0; const en = e ? e.n : 0;
        if (!cn && !en) return '';
        const tiles = [{ kind: 'g', icon: 'award', label: T('trc_cert_got'), n: cn, value: 'certs' }, { kind: 'b', icon: 'shield', label: T('trc_cert_ext'), n: en, value: 'certs' }].filter((t) => t.n > 0).map((t) => k.tile({ ...t, act: 'tr-ic-certs' })).join('');
        const max = Math.max(c ? c.work : 0, c ? c.personal : 0);
        const areas = c && c.work > 0 && c.personal > 0 ? `<p class="sc-sub"><b>${esc(T('trc_cert_by_area'))}</b></p>${[['work', 'bl'], ['personal', 'gg']].map(([a, cls]) => k.row({ label: esc(T(`trc_a_${a}`)), value: certsTxt(c[a]), width: P.barWidth(c[a], max, 6), cls })).join('')}` : '';
        const last = c && c.last ? `<p class="sc-sub"><b>${esc(T('trc_cert_last'))}</b></p><ul class="sc-dl"><li><button type="button" class="sc-dr" data-act="tr-cert-open" data-id="${esc(c.last.id)}" aria-label="${esc(`${c.last.plan.name} · ${c.last.section.title || c.last.section.num}`)}"><span class="sc-dd">${k.ic('award', 'sc-g')}</span><span class="sc-dt"><b>${esc(c.last.section.title || `${c.last.plan.name} · ${c.last.section.num}`)}</b><small>${esc(c.last.plan.name)} · ${esc(T('trc_cert_issued', { d: P.dayLabel(String(c.last.issuedAt).slice(0, 10), H.locale(), true) }))}</small></span></button></li></ul>` : '';
        const rows = [[T('trc_cert_got'), cn], [T('trc_cert_ext'), en]].filter((r) => r[1] > 0);
        const table = k.table('certs', [T('trc_th_what'), T('trc_th_n')], rows.map((r) => [esc(r[0]), r[1]]));
        return k.card(T('trc_cert_title'), `<p class="sc-sub">${esc(T('trc_cert_sub'))}</p><div class="sc-fi">${tiles}</div>${areas}${last}${k.hint(T('trc_tap_certs'))}${en ? k.note(T('trc_ext_note'), 'shield') : ''}${table}`);
    }

    // ---- bloque 4: vencimientos (SOLO externos con fecha de vigencia)
    function expiries(s) {
        const e = s.ext; if (!e || !e.rows.length) return '';
        const rows = e.rows.slice(0, EXP_TOP).map((x) => {
            const [dd, mm] = dayParts(x.validUntil); const bad = x.state === 'expired'; const w = expKey(x.days);
            const word = x.state === 'ok' ? esc(T('trc_exp_ok', { d: P.dayLabel(x.validUntil, H.locale(), true) })) : `<span class="sc-st${bad ? ' bad' : ''}">${k.ic(bad ? 'ban' : 'clock')}${esc(T(w.key, w.params))}</span>`;
            const label = `${x.name} · ${x.state === 'ok' ? T('trc_exp_ok', { d: P.dayLabel(x.validUntil, H.locale(), true) }) : T(w.key, w.params)}`;
            return `<li><button type="button" class="sc-dr${bad ? ' bad' : ''}" data-act="tr-ic-certs" data-value="certs" aria-label="${esc(label)}"><span class="sc-dd"><b>${esc(dd || '')}</b><small>${esc(mm || '')}</small></span><span class="sc-dt"><b>${esc(x.name)}</b><small>${esc(x.institution)} · ${word}</small></span></button></li>`;
        }).join('');
        const nod = e.nodate > 0 ? `<p class="sc-mu">${esc(T(e.nodate === 1 ? 'trc_exp_nodate_one' : 'trc_exp_nodate_n', { n: e.nodate }))}</p>` : '';
        const stateWord = (x) => (x.state === 'expired' ? T(expKey(x.days).key, expKey(x.days).params) : x.state === 'soon' ? T(expKey(x.days).key, expKey(x.days).params) : T('trc_exp_ok', { d: P.dayLabel(x.validUntil, H.locale(), true) }));
        const table = k.table('exp', [T('trc_th_cert'), T('trc_th_inst'), T('trc_th_until'), T('trc_th_state')], e.rows.map((x) => [esc(x.name), esc(x.institution), esc(x.validUntil), esc(stateWord(x))]));
        return k.card(T('trc_exp_title'), `<p class="sc-sub">${esc(T('trc_exp_sub'))}</p><ul class="sc-dl">${rows}</ul>${nod}${k.hint(T('trc_tap_certs'))}${k.note(T('trc_exp_note', { n: SOON_DAYS }), 'clock')}${table}`);
    }

    // ---- el panel de UN plan (pantalla del plan): «Cómo va este plan». La misma cuenta que arriba, pero solo con las actividades de ESE plan (las que son de la persona).
    function planHero(s, p, today) {
        const finished = !!p.finished; const attn = s.overdue + s.failed;
        const hasGrade = p.grade !== null && p.grade !== undefined;
        const status = s.overdue ? `<span class="sc-st bad">${k.ic('clock')}${esc(T(s.overdue === 1 ? 'trc_overdue_one' : 'trc_overdue_n', { n: s.overdue }))}</span>` : finished ? `<span class="sc-st">${k.ic('check')}${esc(T('trc_pl_finished'))}</span>` : '';
        const grade = hasGrade ? `<span class="sc-st">${k.ic('award', 'sc-g')}${esc(T('trc_pl_grade', { g: p.grade }))}</span>` : '';
        // un plan terminado no muestra «Por hacer: 0» (suena a reclamo): dice cuántas hizo
        const right = finished ? `<div class="sc-rt">${status}${grade}<span class="sc-mu">${esc(T('trc_pl_of_total', { done: s.done, total: s.total }))}</span></div>`
            : `<div class="sc-rt"><small>${esc(T('trc_left'))}</small><div class="sc-big">${esc(s.todoAll)}</div>${status}${grade}<span class="sc-mu">${esc(T('trc_pl_of_total', { done: s.done, total: s.total }))}</span></div>`;
        const defs = defsOf(s);
        const tiles = defs.filter((d) => d.n > 0).map((d) => k.tile({ ...d, act: 'tr-ic-pgo', value: d.key, extra: ` aria-expanded="${ST.pkind === d.key}"` })).join('');
        const legend = k.legend([...(s.done ? [['gg', T('trc_c_done')]] : []), ...(s.todoOk ? [['bl', T('trc_c_todo')]] : []), ...(s.review ? [['sf', T('trc_c_review')]] : []), ...(attn ? [['at', T('trc_lg_attn')]] : [])]); // solo lo que tiene algo en ESTE plan
        const stack = k.stack([['g', s.done], ['b', s.todoOk], ['s', s.review], ['a', attn]], 100);
        const list = openList(ST.pkind, s, today, 'mi-tr-plan-list', false);
        const table = k.table('plan', [T('trc_th_what'), T('trc_th_n')], defs.filter((d) => d.n > 0).map((d) => [esc(d.label), d.n]));
        const ring = k.ring(s.pct, T(finished ? 'trc_pl_ring_done' : 'trc_ring_word'), T(finished ? 'trc_pl_ring_aria_done' : 'trc_pl_ring_aria', { p: s.pct }));
        return k.card(T('trc_pl_how'), `<div class="sc-rh">${ring}${right}</div>${stack}${legend}<div class="sc-fi">${tiles}</div>${list || k.hint(T('trc_tap_tiles'))}${table}`, 'sc-hero');
    }
    // p = un plan de /training/mine (con sus secciones y actividades). Sin actividades tuyas no se grafica nada y se dice. Siempre devuelve algo para que la pantalla del plan lo ponga arriba.
    function planView(p) {
        if (!p) return '';
        if (ST.pplan !== p.id) { ST.pplan = p.id; ST.pkind = ''; ST.open.plan = false; ST.open.pnext = false; } // otro plan: se cierra lo que se había abierto en el anterior
        const today = C.today();
        const s = summarize([p], null, null, today, 'all');
        if (!s.total) return `<div class="sc-panel trc-pl" id="mi-tr-plan-panel">${k.empty(T('trc_pl_how'), { title: T('trc_pl_empty_title'), body: T('trc_pl_empty_body') })}</div>`;
        return `<div class="sc-panel trc-pl" id="mi-tr-plan-panel">${planHero(s, p, today)}${next(s, today, { top: PL_NEXT_TOP, showPlan: false })}</div>`;
    }

    // ---- sin actividades ni certificados: el panel NO desaparece. Mismo cuadro de «sin datos» de Inversiones y Préstamos (nada de ceros): una invitación y, si la persona puede armar planes, el botón de siempre.
    // Mientras las dos lecturas de certificados no terminan (y hay señal) se ve el cuadro cargando, para que una persona que solo tiene certificados no vea primero la invitación y luego otra cosa.
    function emptyView(d) {
        const online = navigator.onLine !== false;
        if (!ST.loaded && online) { ensure(); return `<div class="sc-panel" id="mi-tr-panel">${k.loading(T('trc_how'))}</div>`; }
        const hasAny = !!(d && d.hasAny); const make = !!(d && d.canMake);
        const body = hasAny ? T('trc_empty_list') : T(make ? 'trc_empty_make' : 'trc_empty_closed');
        return `<div class="sc-panel" id="mi-tr-panel">${k.empty(T('trc_how'), { title: T('trc_empty_title'), body, ctaAct: make && !hasAny ? 'tr-new' : '', ctaText: T('tr_new') })}</div>`;
    }

    // ---- el panel completo. d = { plans (ya filtrados por tipo), area, hasAny (¿tiene planes en alguna lista?), canMake (¿puede armar planes?) }. Siempre dibuja algo: con datos, los bloques; sin ellos, la invitación.
    function view(d) {
        const today = C.today();
        const s = summarize(d && d.plans, ST.certs, ST.ext, today, d && d.area);
        const any = s.total > 0 || (s.certs && s.certs.n > 0) || (s.ext && s.ext.n > 0);
        if (!any) return emptyView(d);
        return `<div class="sc-panel" id="mi-tr-panel">${s.total ? hero(s, today) + next(s, today) : ''}${certs(s)}${expiries(s)}</div>`;
    }

    // ---- datos: las dos lecturas de «Certificados» (si fallan, ese bloque no se dibuja y lo demás sigue igual). `loaded` = ya se intentaron las dos (con o sin éxito).
    async function load() {
        const seq = ++ST.seq; ST.loading = true;
        const [a, b] = await Promise.allSettled([H.api('GET', '/training/certificates'), H.api('GET', '/training/ext-certs')]);
        if (seq !== ST.seq) return;
        if (a.status === 'fulfilled' && a.value && Array.isArray(a.value.certs)) ST.certs = a.value.certs;
        if (b.status === 'fulfilled' && b.value && Array.isArray(b.value.certs)) ST.ext = b.value.certs;
        ST.loaded = true; ST.loading = false;
    }
    // Si la pantalla se dibuja sin que nadie haya pedido las lecturas (por ejemplo, la persona volvió de un plan antes de que llegara /training/mine), se piden aquí, una sola vez, y al llegar se vuelve a dibujar.
    function ensure() { if (ST.loaded || ST.loading) return; load().then(() => H.render()); }
    function reset() { ST.certs = null; ST.ext = null; ST.kind = ''; ST.open = {}; ST.busy = false; ST.seq += 1; ST.loaded = false; ST.loading = false; ST.pkind = ''; ST.pplan = 0; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'tr-ic-go': if (KINDS.includes(v)) { ST.kind = ST.kind === v ? '' : v; H.render(); } break;
            case 'tr-ic-pgo': if (KINDS.includes(v)) { ST.pkind = ST.pkind === v ? '' : v; H.render(); } break;
            case 'tr-ic-certs': C.goCerts(); break;
            case 'tr-ic-table': if (['next', 'certs', 'exp', 'plan', 'pnext'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            default: break;
        }
    }
    return { view, planView, load, reset, click, state: () => ST };
}

const api = { TXT, KINDS, SOON_DAYS, pure: { kindOf, whenKey, expState, expKey, summarize, daysTo }, MiTrainCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiTrainCharts = MiTrainCharts;
})();
