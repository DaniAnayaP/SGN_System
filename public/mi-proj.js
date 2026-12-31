// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28. Este archivo NO hace nada al cargarse: solo define window.MiProj y mi-fin.js lo arma con lo suyo.
//   · En «Anotar»: Me prestaron · Presté · Inversión · Tarjeta de crédito · Deuda (las mismas pantallas y datos de siempre) y Tanda (nueva).
//   · En «Anotar › Proyección» (2026-12-29, Daniel: primero el plan y todo junto): 1 Entra · 2 Reparto · 3 Gastos · Mi mes, con saldo corrido y quién paga (es privado: no se vincula ninguna cuenta).
//   · En «Análisis › Proyección»: solo se ve qué está pasando contra ese plan.
// Las rutas están en endFinanceProjRoutes.js. Todo texto de la persona se escapa con esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';
const ITEM_KINDS = ['loan_in', 'loan_out', 'invest', 'debt'];   // los que ya existían en Mi perfil
const TABS = ['loan_in', 'loan_out', 'invest', 'card', 'debt', 'tanda'];
const PART_OF = { loan_in: 'debt', debt: 'debt', loan_out: 'owed', invest: 'inv' };
const PERIODS = ['month', 'bimonth', 'quarter', 'half', 'fortnight', 'week', 'biweek', 'days', 'bymonth', 'nth', 'year'];
const EVERY = ['week', 'biweek', 'fortnight', 'month', 'bimonth', 'quarter', 'half', 'year'];   // «¿Cada cuánto?» del formulario corto
const EVERY_N = { bimonth: 2, quarter: 3, half: 6 };                                           // cada N meses
const TYPES = ['fixed', 'variable', 'partial', 'occasional', 'once'];                          // partial = fijo que termina (tanda, carro)
const isFix = (t) => t === 'fixed' || t === 'partial';                                         // en el calendario va relleno
const repeats = (t) => t === 'fixed' || t === 'variable' || t === 'partial';                   // lleva «cada cuánto» y puede tener fin
const PERS = ['day', 'week', 'biweek', 'half'];   // cómo ver el gráfico: por día, semana, catorcena o quincena (Daniel, 2026-12-29: «yo elegir como quiero verlo»)
const CONCEPTS = ['nomina', 'invret', 'apoyo', 'rentin', 'negocio'];  // conceptos de ingreso que se ofrecen (y los que la persona agregue)
const CONCEPT_CLASS = { nomina: 's_salary', rentin: 's_rentin' };
const MAX_PARTS = 12; const MAX_CLS = 100;
// dibujos de las fichas de «¿Qué te entra?» y «¿En qué gastas?» (trazos propios)
const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const WZ_IC = {
    nomina: ic('<path d="M3 7a2 2 0 0 1 2-2h12v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1M16 14h.01"/>'),
    invret: ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    apoyo: ic('<path d="M12 13s-4-2.5-4-5.6A2.2 2.2 0 0 1 12 6a2.2 2.2 0 0 1 4 1.4c0 3.1-4 5.6-4 5.6z"/><path d="M3 15h3l4 3h5a2 2 0 0 0 0-4h-4M15 16l4-2.5a1.7 1.7 0 0 1 2 2.6L16 21H9l-3-2H3"/>'),
    rentin: ic('<path d="M5 21V5h9v16M14 10h5v11M3 21h18M8 9h3M8 13h3"/>'),
    negocio: ic('<path d="M4 10v10h16V10M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0M10 20v-5h4v5"/>'),
    custom: ic('<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.4c-.5-.8-1.5-1.3-2.6-1.3-1.5 0-2.5.8-2.5 1.9 0 2.6 5.2 1.4 5.2 4 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.3-.5-2.8-1.4M12 6.5V8M12 16v1.5"/>'),
    other: ic('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    food: ic('<path d="M3 5h2l2 11h11l2-8H6M9 20h.01M17 20h.01"/>'),
    eating_out: ic('<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 8h3v10"/>'),
    transport: ic('<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01"/>'),
    home: ic('<path d="M3 11l9-7 9 7M6 10v10h12V10"/>'),
    health: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    fun: ic('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    clothes: ic('<path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>'),
    education: ic('<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>'),
    other_exp: ic('<path d="M4 8h16l-1.5 12h-13zM9 8V6a3 3 0 0 1 6 0v2"/>'),
    save: ic('<path d="M19 9c1.3.6 2 1.7 2 3v2h-2c-.5 1-1.3 1.8-2 2.3V20h-3v-2h-3v2H8v-3.2C6.2 15.6 5 13.9 5 12c0-3.3 3.1-6 7-6 1 0 2 .2 2.8.5L19 4zM16 11h.01M5 11H3"/>'),
};
// las clasificaciones sugeridas traen su propio dibujo, para que no se repitan en la misma pantalla
Object.assign(WZ_IC, {
    t_serv: ic('<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>'), t_food: WZ_IC.eating_out, t_super: WZ_IC.food, t_trans: WZ_IC.transport,
    t_fuel: ic('<path d="M5 21V4h9v17M3 21h13M5 10h9M14 8h3l2 3v7a1.5 1.5 0 0 1-3 0v-3h-2"/>'),
    t_laundry: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="13.5" r="4"/><path d="M8 6.5h.01M11 6.5h.01"/>'),
    t_phone: ic('<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>'),
    t_emerg: ic('<path d="M3 12h4l2-6 4 12 2-6h6"/>'), t_house: WZ_IC.home,
    t_car: ic('<path d="M4 16h16v-4l-2-5H6l-2 5zM4 12h16M6 16v3M18 16v3M7.5 14h.01M16.5 14h.01"/>'),
    t_trip: ic('<path d="M21 4 3 11l6 2 2 6zM9 13l12-9"/>'), t_edu: WZ_IC.education,
    t_books: ic('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>'),
    t_body: ic('<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>'),
    t_skills: ic('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.3 1 2.5h6c0-1.2.3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),
    t_tools: ic('<path d="M15 4a5 5 0 0 0-5.5 6.5L4 16a2.1 2.1 0 0 0 3 3l5.500-5.500A5 5 0 0 0 19 7l-3 3-2.5-.5L13 7z"/>'),
    t_ent: ic('<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10"/>'),
    t_vac: ic('<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5h6v3M9 8v12M15 8v12"/>'),
    t_events: WZ_IC.fun, t_activ: ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c4 4 4 14 0 18M12 3c-4 4-4 14 0 18"/>'),
    t_hobby: ic('<path d="M12 3a9 9 0 1 0 0 18c2 0 1-3 3-3h3c2 0 3-2 3-4a9 9 0 0 0-9-11zM7.5 12h.01M10 7.5h.01M15 7.5h.01"/>'),
    t_subsent: ic('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M10 8l5 2.500-5 2.500zM8 21h8"/>'),
    t_date: WZ_IC.health, t_social: ic('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c1-3.500 3.300-5 6-5s5 1.500 6 5M16 5.500a3 3 0 0 1 0 5.600M18 15.500c1.600.7 2.600 2.200 3 4.500"/>'),
    t_gastro: WZ_IC.eating_out,
    t_party: ic('<path d="M4 21h16M5 21v-8h14v8M5 16c2.300 2 4.700 2 7 0 2.300 2 4.700 2 7 0M12 13V9M12 5.500v.01"/>'),
    t_culture: ic('<path d="M3 9l9-5 9 5M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>'),
    t_shop: WZ_IC.other_exp, t_ownbiz: WZ_IC.negocio, t_thirdbiz: ic('<path d="M3 12l4-4 4 2 3-2 7 4-6 6-3-2-3 1zM11 10l-2 4"/>'),
    t_fininv: WZ_IC.invret, t_tips: WZ_IC.custom, t_help: WZ_IC.apoyo,
    t_charity: ic('<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 3 6 3 7 5.500S12 7 12 7s4 0 5-1.500S14 3 12 7"/>'),
    t_face: ic('<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.500 14.500c2 2 5 2 7 0"/>'),
    t_bodyc: ic('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'),
    t_hair: ic('<circle cx="6" cy="7" r="2.500"/><circle cx="6" cy="17" r="2.500"/><path d="M8 8.500 20 17M8 15.500 20 7"/>'),
    t_beauty: ic('<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>'),
    t_makeup: ic('<path d="M8 21h8v-7H8zM10 14V7l4-3v10"/>'), t_dress: WZ_IC.clothes,
    t_acc: ic('<circle cx="12" cy="12" r="5.500"/><path d="M9 7l1-4h4l1 4M9 17l1 4h4l1-4M12 10v2l1.500 1"/>'),
    t_perf: ic('<path d="M7 11h10v10H7zM10 11V8h4v3M10 5h4v3h-4zM17 4h.01M19 7h.01"/>'),
    t_wellf: ic('<circle cx="13" cy="4.500" r="1.800"/><path d="M6 11l4-3 4 1 2 4 3 1M13 10l-2 5 3 2v5M11 15l-3 6"/>'),
    t_welle: ic('<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14M5 19l8-8"/>'),
    t_aesth: ic('<path d="M10 4l1.500 5L17 11l-5.500 2L10 18l-1.500-5L3 11l5.500-2zM18 15v6M15 18h6"/>'),
});
const EXPENSE_CATS = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const INCOME_CATS = ['salary', 'extra', 'other_inc'];
const BASES = ['need', 'want', 'save', 'invest'];
const MONTHS_BACK = 24; const MONTHS_AHEAD = 12;

const TXT = {
    es: {
        fpj_t_loan_in: 'Me prestaron', fpj_t_loan_out: 'Presté', fpj_t_invest: 'Inversión', fpj_t_card: 'Tarjeta de crédito', fpj_t_debt: 'Deuda', fpj_t_tanda: 'Tanda',
        fpj_i_loan_in: 'Dinero que te prestaron y vas a devolver.', fpj_i_loan_out: 'Dinero que prestaste y te van a regresar.', fpj_i_invest: 'Dinero que pusiste a trabajar.', fpj_i_debt: 'Algo que quedaste a deber. No mueve tu dinero hasta que abones.',
        fpj_saw: 'Ver lo que ya anoté ({n})', f_d_kind_tanda: 'Tanda', f_d_kind_proj: 'Proyección',
        fpj_c_owe: 'Debes {v}', fpj_c_buy: 'Anotar compra', fpj_c_pay: 'Ver y pagar', fpj_c_new: '＋ Agregar tarjeta',
        fpj_ta_intro: 'Lo que pones cada turno y el turno en que te toca recibir.', fpj_ta_new: '＋ Nueva tanda', fpj_ta_name: 'Nombre de la tanda', fpj_ta_amount: '¿Cuánto pones en cada turno?', fpj_ta_every: 'Cada cuándo', fpj_ta_week: 'Semana', fpj_ta_fortnight: 'Quincena', fpj_ta_month: 'Mes',
        fpj_ta_turns: '¿Cuántos turnos son?', fpj_ta_mine: '¿En qué turno te toca?', fpj_ta_start: 'Primer turno', fpj_ta_save: 'Guardar tanda', fpj_ta_saved: 'Tanda guardada.', fpj_ta_line: 'Pones {v} cada {every} · {n} turnos', fpj_every_week: 'semana', fpj_every_fortnight: 'quincena', fpj_every_month: 'mes',
        fpj_ta_myturn: 'Te toca {v} en el turno {n}: {d}', fpj_ta_got: 'Ya recibiste {v}', fpj_ta_done: 'Llevas {a} de {n} aportaciones', fpj_ta_next: 'Sigue: {d}', fpj_ta_put: 'Anotar mi aportación', fpj_ta_get: 'Ya me tocó', fpj_ta_put_h: 'Aportación del turno {n}: {v}', fpj_ta_get_h: 'Recibes {v}',
        fpj_ta_from: '¿De dónde salió?', fpj_ta_to: '¿A dónde entró?', fpj_ta_date: 'Fecha', fpj_ta_saved_ev: 'Anotado también en Mis movimientos.', fpj_ta_del: 'Borrar tanda', fpj_ta_del_ask: '¿Borrar la tanda «{n}»?', fpj_ta_del_body: 'Lo que ya anotaste de ella se queda en Mis movimientos.', fpj_ta_deleted: 'Tanda borrada.', fpj_ta_over: 'Tanda terminada',
        fpj_tab: 'Proyección', fpj_close: 'Al cierre de {m} te quedan', fpj_short_close: 'Al cierre de {m} te faltan', fpj_in: 'Entra {v}', fpj_out: 'Sale {v}', fpj_closed: 'Al cierre de {m} te quedaron', fpj_r_now: 'Tienes hoy', fpj_r_toin: 'Falta entrar', fpj_r_toout: 'Falta salir', fpj_r_daily: 'Día a día', fpj_r_start: 'Empiezas con', fpj_r_started: 'Empezaste con', fpj_r_in: 'Entra', fpj_r_out: 'Sale', fpj_r_came: 'Entró', fpj_r_went: 'Salió', fpj_short_range: 'Del {a} al {b} te falta dinero, hasta {v}.', fpj_short_bud: 'Si gastas todo tu presupuesto, te faltaría hasta {v}.', fpj_start: 'Empiezas con {v}', fpj_start_edit: 'Cambiar', fpj_start_l: '¿Con cuánto empiezas este mes?', fpj_start_h: 'Déjalo vacío para que se calcule solo.', fpj_short: 'El {d} te faltarían {v}.',
        fpj_empty: 'Anota una vez lo que sabes que entra y sale (sueldo, renta, luz…) y aquí ves cómo te va a ir el mes.', fpj_view_aria: 'Qué dinero ver', fpj_mine: 'Lo mío', fpj_all: 'Quién paga',
        fpj_me: 'Yo', fpj_other: 'La otra persona', fpj_p_in: 'Entra', fpj_p_out: 'Le toca', fpj_p_left: 'Le queda', fpj_p_out_me: 'Me toca', fpj_p_left_me: 'Me queda', fpj_p_both: 'Entre los dos se comparten {v}.', fpj_private: 'Esto es solo tuyo: la otra persona no ve nada ni necesita cuenta.', fpj_p_hint: 'Para ver cuánto le queda, agrega lo que recibe (¿Quién lo recibe? Otra persona).',
        fpj_of: '{a} de {b}', fpj_noclass: 'Sin clasificar', fpj_saldo: 'Saldo {v}', fpj_moved: 'Se recorrió del {d}', fpj_late: 'Vencido', fpj_est: 'Aproximado', fpj_done: '✓ Anotado', fpj_skipped: 'No aplica', fpj_changed: 'Cambiado este día',
        fpj_who_other: 'Paga {n}', fpj_who_other_in: 'Recibe {n}', fpj_who_both: '{p} % tuyo', fpj_from_tanda: 'De tu tanda', fpj_from_card: 'Pago de tarjeta', fpj_from_debt: 'De lo que debes', fpj_from_owed: 'De lo que te deben',
        fpj_paid_with: '¿Con qué?', fpj_got_in: '¿A dónde entró?', fpj_happened: 'Ya pasó, anotarlo', fpj_undo: 'Deshacer lo anotado', fpj_amount_day: 'Cambiar monto de este día', fpj_amount_l: 'Monto de este día', fpj_amount_h: 'Vacío = el de siempre.', fpj_skip: 'Este día no aplica', fpj_unskip: 'Sí aplica', fpj_edit_item: 'Editar partida', fpj_open: 'Abrir', fpj_next_many: 'Próximos pagos', fpj_next_one: 'Próximo pago', fpj_close: 'Cerrar',
        fpj_done_t: 'Anotado en Mis movimientos.', fpj_undone_t: 'Se quitó de Mis movimientos.',
        fpj_new: 'Nueva partida', fpj_editing: 'Editar partida', fpj_dir_out: 'Gasto', fpj_dir_in: 'Ingreso', fpj_name: 'Concepto', fpj_amount: 'Monto', fpj_type: 'Tipo de monto', fpj_ty_fixed: 'Fijo', fpj_ty_variable: 'Variable', fpj_ty_occasional: 'Eventual', fpj_ty_once: 'Único',
        fpj_class: 'Clasificación', fpj_class_none: 'Sin clasificar', fpj_class_add: '＋ Agregar clasificación', fpj_class_name: 'Nombre de la clasificación', fpj_class_dist: '¿En qué parte del reparto va?',
        fpj_freq: '¿Cada cuánto?', fpj_f_month: 'Cada mes', fpj_f_fortnight: 'Cada quincena', fpj_f_week: 'Cada semana', fpj_f_biweek: 'Cada 14 días', fpj_f_days: 'Varios días del mes', fpj_f_bymonth: 'Un día distinto cada mes', fpj_f_nth: 'Un día de la semana (ej. último viernes)', fpj_f_year: 'Cada año', fpj_f_once: 'Una sola vez',
        fpj_day: 'Día del mes', fpj_day_h: '31 = el último día del mes.', fpj_day1: 'Primer día', fpj_day2: 'Segundo día', fpj_weekday: 'Día de la semana', fpj_days: 'Días del mes, separados por coma', fpj_days_h: 'Ej. 5, 12, 26', fpj_bymonth_h: 'El día que toca en cada mes. Vacío = ese mes no.', fpj_nth: '¿Cuál?', fpj_n_1: 'El primero', fpj_n_2: 'El segundo', fpj_n_3: 'El tercero', fpj_n_4: 'El cuarto', fpj_n_last: 'El último', fpj_month_l: 'Mes', fpj_date: 'Fecha',
        fpj_adjust: 'Si cae en fin de semana o festivo', fpj_a_prev: 'Se adelanta al día hábil anterior', fpj_a_same: 'Se queda ese día', fpj_a_next: 'Se pasa al siguiente día hábil',
        fpj_who: '¿Quién paga?', fpj_who_get: '¿Quién lo recibe?', fpj_w_me: 'Yo', fpj_w_other: 'Otra persona', fpj_w_both: 'Los dos', fpj_pct: 'Mi parte (%)', fpj_partner: 'Nombre de la otra persona (opcional)',
        fpj_from: 'Desde', fpj_to: 'Hasta (opcional)', fpj_save: 'Guardar', fpj_saved: 'Partida guardada.', fpj_del: 'Borrar partida', fpj_del_ask: '¿Borrar «{n}»?', fpj_del_body: 'Lo que ya anotaste con ella se queda en Mis movimientos.', fpj_deleted: 'Borrado.',
        fpj_s_month: 'Día {d} de cada mes', fpj_s_fortnight: 'Días {a} y {b}', fpj_s_week: 'Cada {w}', fpj_s_biweek: 'Cada 14 días', fpj_s_days: 'Días {l}', fpj_s_bymonth: 'Día distinto cada mes', fpj_s_nth: '{n} {w}', fpj_s_year: '{d} de cada año', fpj_s_once: '{d}', fpj_last_day: 'último',
        fpj_dist_name: 'Nombre de la distribución', fpj_counts: 'Cuenta como', fpj_dist_add: '＋ Otra distribución', fpj_dist_del: 'Quitar esta distribución',
        fpj_class_cat: 'En Mis movimientos se anota como', fpj_cat_none: 'Otros', fpj_class_ok: 'Listo', fpj_class_del: 'Quitar', fpj_add_short: '＋', fpj_suggested: 'Volver a lo sugerido', fpj_cfg_saved: 'Reparto y clasificaciones guardados.', fpj_new_dist: 'Nueva parte',
        fpj_cl_rent: 'Renta o hipoteca', fpj_cl_utilities: 'Luz, agua y gas', fpj_cl_phone: 'Internet y teléfono', fpj_cl_food: 'Súper y despensa', fpj_cl_transport: 'Transporte', fpj_cl_health: 'Salud', fpj_cl_school: 'Escuela', fpj_cl_insurance: 'Seguros', fpj_cl_eatout: 'Comidas fuera', fpj_cl_fun: 'Diversión', fpj_cl_clothes: 'Ropa y cuidado', fpj_cl_subs: 'Suscripciones',
        fpj_cl_rainy: 'Imprevistos', fpj_cl_goals: 'Mis metas', fpj_cl_debts: 'Pago de deudas', fpj_cl_invest: 'Inversiones', fpj_cl_salary: 'Sueldo', fpj_cl_extra: 'Ingreso extra', fpj_cl_rentin: 'Rentas que cobro', fpj_cl_otherin: 'Otros ingresos',
        e_PJ_CONFIG: 'Revisa el reparto y las clasificaciones.', e_PJ_DIST_NAME: 'Ponle nombre a la distribución (hasta 24 letras).', e_PJ_PCT: 'Las partes deben sumar 100.', e_PJ_CLASS_NAME: 'Ponle nombre a la clasificación (hasta 30 letras).', e_PJ_PARTNER: 'El nombre puede tener hasta 24 letras.',
        e_PJ_DIR: 'Elige si es gasto o ingreso.', e_PJ_NAME: 'Escribe un nombre (hasta 40 letras).', e_PJ_TYPE: 'Elige el tipo de monto.', e_PJ_FREQ: 'Elige cada cuánto.', e_PJ_DAY: 'Revisa el día.', e_PJ_DAYS: 'Escribe los días del 1 al 31, separados por coma.', e_PJ_MONTHS: 'Escribe el día en al menos un mes (1 a 31).', e_PJ_DATE: 'Revisa la fecha.', e_PJ_START: 'Elige desde qué fecha.', e_PJ_ADJUST: 'Elige qué pasa en fin de semana.', e_PJ_WHO: 'Elige quién paga.', e_PJ_SHARE: 'Tu parte va de 0 a 100.', e_PJ_TOO_MANY: 'Llegaste al máximo.', e_PJ_NOT_MINE: 'Eso no lo pagas tú: no se anota en tu dinero.', e_PJ_TURNS: 'Revisa los turnos (de 2 a 60) y el tuyo.', e_ACCOUNT: 'Elige la cuenta.',
        // ayuda (Modo ayuda)
        m_fin_pj_step: 'Ve el mes anterior o el siguiente de tu proyección.', m_fin_pj_step_e: 'Para saber cómo pinta el próximo mes.', m_fin_pj_view: 'Cambia entre lo que te toca a ti y el reparto con la otra persona.', m_fin_pj_view_e: 'La renta la pagan a la mitad: ves cuánto le queda a cada quien.',
        m_fin_pj_row: 'Abre ese renglón para anotarlo, cambiarlo o saltarlo.', m_fin_pj_row_e: 'Tocas la luz y le pones lo que llegó este mes.', m_fin_pj_acc: 'Escoge de qué cuenta sale o a cuál entra.', m_fin_pj_acc_e: 'Débito.', m_fin_pj_done: 'Ya pasó: se anota en Mis movimientos.', m_fin_pj_done_e: 'Pagaste la renta: un toque y queda anotada.',
        m_fin_pj_undone: 'Quita de Mis movimientos lo que anotaste desde aquí.', m_fin_pj_undone_e: 'Lo marcaste por error.', m_fin_pj_amount: 'Pone otro monto solo para ese día.', m_fin_pj_amount_e: 'La luz llegó más cara este mes.', m_fin_pj_amount_cancel: 'Cierra sin cambiar el monto.', m_fin_pj_amount_cancel_e: 'Te arrepentiste.',
        m_fin_pj_skip: 'Quita o regresa ese renglón solo ese día.', m_fin_pj_skip_e: 'Este mes no hay escuela.', m_fin_pj_edit: 'Cambia la partida para todos los meses.', m_fin_pj_edit_e: 'Subió la renta.', m_fin_pj_new: 'Agrega algo que entra o sale seguido.', m_fin_pj_new_e: 'Tu sueldo, los días 15 y último.',
        m_fin_pj_cancel: 'Regresa sin guardar.', m_fin_pj_cancel_e: 'Lo anotas después.', m_fin_pj_chip: 'Elige una opción.', m_fin_pj_chip_e: 'Gasto, fijo, los dos.',
        m_fin_pj_del_ask: 'Borra la partida de tu proyección.', m_fin_pj_del_ask_e: 'Cancelaste la suscripción.', m_fin_pj_del_do: 'Confirma que sí se borra.', m_fin_pj_del_do_e: 'Lo ya anotado se queda.',
        m_fin_pj_origin: 'Abre de dónde viene ese renglón.', m_fin_pj_origin_e: 'Tu tarjeta o tu tanda.', m_fin_pj_opening: 'Cambia con cuánto empiezas ese mes.', m_fin_pj_opening_e: 'Tienes 1,000 en el banco.', m_fin_pj_opening_cancel: 'Cierra sin cambiar.', m_fin_pj_opening_cancel_e: 'Lo dejas como estaba.',
        m_fin_pj_class: 'Abre esa clasificación para cambiarla.', m_fin_pj_class_e: 'Pasas «Suscripciones» a Gustos.', m_fin_pj_class_add: 'Agrega una clasificación tuya.', m_fin_pj_class_add_e: '«Mascota», en Necesidades.', m_fin_pj_class_del: 'Quita esa clasificación.', m_fin_pj_class_del_e: 'No tienes seguro.', m_fin_pj_class_ok: 'Cierra la clasificación.', m_fin_pj_class_ok_e: 'Luego tocas Guardar.',
        m_fin_pj_dist_add: 'Agrega otra distribución a tu reparto.', m_fin_pj_dist_add_e: 'Una para apoyar a tu familia.', m_fin_pj_dist_del: 'Quita la distribución que agregaste.', m_fin_pj_dist_del_e: 'Sus clasificaciones regresan a la distribución de la que venían.', m_fin_pj_suggested: 'Regresa el reparto a lo sugerido.', m_fin_pj_suggested_e: 'Luego tocas Guardar si te gusta.',
        m_fin_pj_card_buy: 'Anota una compra pagada con esa tarjeta.', m_fin_pj_card_buy_e: 'El súper de hoy.', m_fin_pj_card_open: 'Abre esa tarjeta: corte, cuadre y pago.', m_fin_pj_card_open_e: 'Para pagarla.', m_fin_pj_card_new: 'Agrega una tarjeta (nunca el número completo).', m_fin_pj_card_new_e: '«La azul».',
        m_fin_pj_t_new: 'Da de alta una tanda.', m_fin_pj_t_new_e: '10 turnos de 500 cada quincena.', m_fin_pj_t_cancel: 'Cierra sin guardar.', m_fin_pj_t_cancel_e: 'La anotas después.', m_fin_pj_t_put: 'Anota que ya pusiste tu parte.', m_fin_pj_t_put_e: 'Diste los 500 de este turno.', m_fin_pj_t_get: 'Anota que ya recibiste la tanda.', m_fin_pj_t_get_e: 'Te tocó el turno 4.',
        m_fin_pj_t_ev_cancel: 'Cierra sin anotar.', m_fin_pj_t_ev_cancel_e: 'Todavía no la pones.', m_fin_pj_t_acc: 'Escoge de qué cuenta salió o a cuál entró.', m_fin_pj_t_acc_e: 'Efectivo.', m_fin_pj_t_chip: 'Elige cada cuándo es la tanda.', m_fin_pj_t_chip_e: 'Cada quincena.', m_fin_pj_t_del_ask: 'Borra la tanda.', m_fin_pj_t_del_ask_e: 'Se deshizo.', m_fin_pj_t_del_do: 'Confirma que sí se borra.', m_fin_pj_t_del_do_e: 'Lo ya anotado se queda.',
        fpj_c_negocio: 'Negocio', fpj_wz_step1: 'Qué', fpj_wz_step2: 'Cuánto', fpj_wz_step3: 'Cuándo', fpj_wz_steps: 'Pasos para agregar', fpj_wz_what_in: '¿Qué te entra?', fpj_wz_what_out: '¿En qué gastas?', fpj_wz_other: 'Otro', fpj_wz_freq_in: '¿Cada cuánto te pagan?', fpj_wz_freq_out: '¿Cada cuánto lo pagas?', fpj_wz_per_q: 'La cantidad que escribo es…', fpj_wz_per_each: 'Cada quincena', fpj_wz_per_month: 'De todo el mes', fpj_wz_amt_in_week: '¿Cuánto te llega cada semana?', fpj_wz_amt_in_biweek: '¿Cuánto te llega cada catorcena?', fpj_wz_amt_in_fortnight: '¿Cuánto te llega cada quincena?', fpj_wz_amt_in_month: '¿Cuánto te llega al mes?', fpj_wz_amt_in_bimonth: '¿Cuánto te llega cada 2 meses?', fpj_wz_amt_in_once: '¿Cuánto te llega?', fpj_wz_amt_out_week: '¿Cuánto pagas cada semana?', fpj_wz_amt_out_biweek: '¿Cuánto pagas cada catorcena?', fpj_wz_amt_out_fortnight: '¿Cuánto pagas cada quincena?', fpj_wz_amt_out_month: '¿Cuánto pagas al mes?', fpj_wz_amt_out_bimonth: '¿Cuánto pagas cada 2 meses?', fpj_wz_amt_out_once: '¿Cuánto es?', fpj_wz_each_week: '{v} cada semana', fpj_wz_each_biweek: '{v} cada catorcena', fpj_wz_each_fortnight: '{v} cada quincena', fpj_wz_each_month: '{v} al mes', fpj_wz_each_bimonth: '{v} cada 2 meses', fpj_wz_each_once: '{v} una sola vez', fpj_wz_live_week: 'En un mes caen 4 o 5 pagos', fpj_wz_live_biweek: 'En un mes caen 2 o 3 pagos', fpj_wz_live_fortnight: '2 pagos · {v} al mes', fpj_wz_live_month: '1 pago al mes', fpj_wz_live_bimonth: '1 pago cada 2 meses', fpj_wz_live_once: 'No se repite', fpj_wz_tap_biweek_in: 'Toca un día en que te pagan', fpj_wz_tap_biweek_out: 'Toca un día en que lo pagas', fpj_wz_pickday: 'Toca un día', fpj_wz_total: '{v} en {m}', fpj_wz_count1: '1 pago de {v}', fpj_wz_countn: '{n} pagos de {v}', fpj_wz_add_in: 'Agregar ingreso', fpj_wz_add_out: 'Agregar gasto', fpj_wz_change: 'Arriba, toca «Qué» o «Cuánto» para cambiarlo.', fpj_wz_crumb_aria: '{s}: {v}', fpj_wz_from: 'desde {d}', fpj_wz_and: '{a} y {b}', fpj_wz_dayn: 'Día {d}', fpj_per_aria: 'Cómo ver el gráfico', fpj_per_day: 'Día', fpj_per_week: 'Semana', fpj_per_biweek: 'Catorcena', fpj_per_half: 'Quincena', fpj_per_h_day: 'Todos los días del mes.', fpj_per_h_week: 'De lunes a domingo.', fpj_per_h_biweek: 'Cada 14 días, contados desde tu día de pago.', fpj_per_h_biweek1: 'Cada 14 días, contados desde el 1 de enero.', fpj_per_h_half: 'Del 1 al 15 y del 16 al fin de mes.', m_fin_pj_per: 'Escoge cómo ver el gráfico.', m_fin_pj_per_e: 'Por día, semana, catorcena o quincena.', fpj_wz_same: 'Siempre igual', fpj_wz_varies: 'Cambia', fpj_wz_alias: '¿Cómo le dices? (opcional)', fpj_wz_next: 'Seguir', fpj_wz_pick: 'Elige qué es.', fpj_wz_two: 'Toca el segundo día', fpj_month_aria: 'Mes que se ve', fpj_first_q: '¿Qué te entra cada mes?', fpj_first_h: 'Lo pones una vez y se repite solo.', fpj_first_other: 'Otro', fpj_v_days: 'Faltan {n} días', fpj_v_last: 'Último día del mes', fpj_v_q: '¿{m} queda igual?', fpj_v_in: 'Entra', fpj_v_out: 'Sale', fpj_v_left: 'Te quedan', fpj_v_short: 'Te faltan', fpj_v_yes: 'Sí, queda igual', fpj_v_adjust: 'Ajustar', fpj_v_note: 'Si no contestas, se repite igual y queda «sin validar».', fpj_v_ok: '{m} ya está validado', fpj_v_change: 'Cambiar', fpj_v_done: 'Validado', fpj_v_short_ok: '{m} validado', ms_today: 'Hoy', ms_prev: 'Año anterior', ms_next: 'Año siguiente', ms_close: 'Cerrar', m_fin_pj_month: 'Abre los meses para ver otro.', m_fin_pj_month_e: 'Con las flechas cambias de año; el de hoy está marcado.', m_fin_pj_year: 'Cambia el año que se ve.', m_fin_pj_year_e: 'Puedes ver dos años atrás y uno adelante.', m_fin_pj_setmonth: 'Muestra ese mes.', m_fin_pj_setmonth_e: 'Lo de antes es lo que anotaste; lo que viene es tu plan.', mm_aria: 'Cómo ver tu mes', mm_top: 'Resultado', mm_steps: 'Escalera', mm_bar: 'Barra', mm_period: 'Del {a} al {b}', mm_ini: 'Inicias', mm_in: 'Entra', mm_out: 'Sale', mm_ini_p: 'Empezaste', mm_in_p: 'Entró', mm_out_p: 'Salió', mm_end_s: 'Cierras', mm_closed_s: 'Cerraste', mm_miss: 'Te faltan', mm_will: 'Vas a tener', mm_had: 'Tuviste', mm_end: 'Cierras con', mm_short: 'Te faltarían', mm_closed: 'Cerraste con', mm_since: 'Cuenta desde el {d}, cuando anotaste tu dinero. Lo de antes ya va dentro de lo que tienes.', mm_edit: 'Cambiar con cuánto empiezo', mm_stairs_aria: 'Con cuánto inicias, lo que entra, lo que sale y con cuánto cierras', m_fin_pj_mm: 'Cambia cómo ves tu mes: el resultado, en escalera o en una barra.', m_fin_pj_mm_e: 'La escalera enseña cómo sube con lo que entra y baja con lo que sale.', fpj_v_due: 'Falta validar', fpj_v_toast: '{m} validado', fpj_adj_title: 'Ajustar {m}', fpj_adj_hint: 'Toca lo que cambia. Los demás meses no se mueven.', fpj_adj_same: 'igual', fpj_adj_before: 'antes {v}', fpj_adj_new: 'nuevo', fpj_adj_skipped: 'no en {m}', fpj_adj_once: 'Solo {m}', fpj_adj_amount: '¿Cuánto en {m}?', fpj_adj_each: '¿Cuánto cada vez? ({n} en {m})', fpj_adj_skip: 'No en {m}', fpj_adj_unskip: 'Sí en {m}', fpj_adj_only: 'Algo que solo pasa en {m}', fpj_adj_add_in: '＋ Ingreso', fpj_adj_add_out: '＋ Gasto', fpj_adj_confirm: 'Validar {m}', fpj_adj_empty: 'Nada en {m}.', fpj_cmp_aria: 'Qué comparar', fpj_cmp_months: 'Mes contra mes', fpj_cmp_real: 'Contra lo real', fpj_cmp_now: 'Este mes', fpj_cmp_unval: 'sin validar', fpj_cmp_ok: 'validado', fpj_cmp_changes: 'Qué cambió', fpj_cmp_nochange: 'Queda igual.', fpj_cmp_up: 'subió', fpj_cmp_down: 'bajó', fpj_cmp_new: 'nuevo', fpj_cmp_gone: 'ya no está', fpj_cmp_inc: 'ingreso', fpj_cmp_exp: 'gasto', fpj_cmp_plan: 'Planeado', fpj_cmp_actual: 'Real', fpj_cmp_note_now: 'Lo real es lo que llevas anotado a hoy.', fpj_cmp_note_past: 'Lo real es lo que anotaste ese mes.', fpj_cmp_line: 'planeado {a} · real {b}', fpj_cmp_first: 'Todavía no hay con qué comparar.', fpj_cmp_empty: 'Primero anota lo que te entra y lo que gastas.', m_fin_pj_first: 'Empieza a anotar lo que te entra.', m_fin_pj_first_e: 'Escoge qué es y sigue con cuánto y cuándo.', m_fin_pj_valid: 'Valida el mes que viene tal como está.', m_fin_pj_valid_e: 'Se guarda para compararlo después.', m_fin_pj_adjust: 'Cambia algo solo del mes que viene.', m_fin_pj_adjust_e: 'Los demás meses quedan igual.', m_fin_pj_adj_row: 'Abre ese concepto para cambiarlo.', m_fin_pj_adj_row_e: 'El cambio es solo de ese mes.', m_fin_pj_adj_skip: 'Quita o regresa ese concepto en el mes.', m_fin_pj_adj_skip_e: 'No se borra de los demás meses.', m_fin_pj_adj_add: 'Agrega algo que solo pasa ese mes.', m_fin_pj_adj_add_e: 'Por ejemplo el predial.', m_fin_pj_adj_close: 'Regresa a la proyección.', m_fin_pj_adj_close_e: 'Lo que ya guardaste se queda.', m_fin_pj_cmp: 'Cambia qué se compara.', m_fin_pj_cmp_e: 'Mes contra mes, contra lo real o este mes.', m_fin_pj_cmp_step: 'Pasa a otro mes.', m_fin_pj_cmp_step_e: 'Las gráficas se actualizan.', fpj_look_aria: 'Cómo verlo', fpj_look_cal: 'Calendario', fpj_look_bars: 'Gráfico', fpj_bars_pick: 'Para cambiar los días, usa Calendario.', fpj_bars_aria: 'Cuánto cae cada día de {m}', fpj_bars_empty: 'Nada en este mes.', fpj_bars_ctx: 'Así queda tu mes: lo que agregas va resaltado.', m_fin_pj_look: 'Cambia entre calendario y gráfico.', m_fin_pj_look_e: 'En el gráfico comparas cuánto entra cada día.', fpj_wz_tap_week: 'Toca el día de la semana que toca', fpj_wz_tap_fortnight: 'Toca tus dos días del mes', fpj_wz_tap_month: 'Toca el día del mes', fpj_wz_tap_once: 'Toca la fecha', fpj_wz_last: 'Último día del mes', fpj_wz_sum0: 'En {m} no cae', fpj_wz_adj: 'Si cae en fin de semana o festivo, entra el día hábil anterior.', fpj_cal_aria: 'Calendario de {m}', fpj_new_tag: 'Nuevo', fpj_h_left: 'Te quedan', fpj_h_missing: 'Te faltan', fpj_h_out: 'Se te van',
        m_fin_pj_wiz: 'Va a ese paso: qué, cuánto o cuándo.', m_fin_pj_wiz_e: 'Regresas a cambiar el monto.', m_fin_pj_what: 'Elige qué es y pasa al monto.', m_fin_pj_what_e: 'Nómina.', m_fin_pj_day: 'Muestra qué cae ese día.', m_fin_pj_day_e: 'El 15: tu nómina.', m_fin_pj_pick: 'Marca el día en que cae.', m_fin_pj_pick_e: 'Te pagan el 15: tocas el 15.', m_fin_pj_last: 'Cae el último día de cada mes.', m_fin_pj_last_e: 'El 28, 30 o 31, según el mes.', m_fin_pj_calm: 'Ve el mes anterior o el siguiente.', m_fin_pj_calm_e: 'Para un pago de enero.',
        fpj_how_in: '¿Cómo te llega?', fpj_how_out: '¿Con qué lo pagas?', fpj_how_debit_in: 'Tarjeta de débito', fpj_how_debit_out: 'Débito', fpj_how_credit: 'Crédito', fpj_shifted: 'Cambiado: era el {d}', fpj_mv_t2: 'Del {a} al {d}', fpj_mv_less: '‹ Un día antes', fpj_mv_more: 'Un día después ›', fpj_mv_drag: 'O arrástralo en el calendario.', fpj_mv_one: 'Solo {m}', fpj_mv_month: 'Todos los meses', fpj_mv_next: 'Desde ahora', fpj_mv_save: 'Guardar día', fpj_mv_back: 'Regresar al {d}', fpj_mv_which: '¿Cuál vas a mover?', fpj_mv_done_one: 'Listo: solo esta vez cae otro día.', fpj_mv_done_all: 'Listo: desde ahora cae ese día.', e_PJ_MOVE: 'Ese pago no se puede mover así.', fpj_o_what: 'Qué y cuánto', fpj_o_when: 'Cada cuánto y qué día', fpj_o_adjust: 'Si cae en sábado o festivo', fpj_o_range: 'Desde y hasta cuándo', fpj_o_how_in: 'Cómo te llega', fpj_o_how_out: 'Con qué lo pagas', fpj_o_who_in: 'Quién lo recibe', fpj_o_who_out: 'Quién paga', fpj_o_class: 'Clasificación', fpj_o_type: 'Tipo de monto', fpj_o_adj_prev: 'Un día antes', fpj_o_adj_same: 'Se queda', fpj_o_adj_next: 'Un día después', fpj_o_always: 'Siempre', fpj_o_until: 'Hasta {d}', fpj_o_since: 'Desde {d}', m_fin_pj_sec: 'Abre o cierra esa opción especial.', m_fin_pj_sec_e: 'Desde y hasta cuándo, para un pago que termina en junio.', m_fin_pj_move: 'Recorre ese pago un día. Todavía no se guarda.', m_fin_pj_move_e: 'Te depositaron un día antes.', m_fin_pj_move_save: 'Guarda el día nuevo: solo esta vez o de aquí en adelante.', m_fin_pj_move_save_e: '«Solo diciembre» si fue por las fiestas.', m_fin_pj_move_back: 'Lo regresa al día que le tocaba.', m_fin_pj_move_back_e: 'Lo moviste por error.', m_fin_pj_move_cancel: 'Deja el día como estaba.', m_fin_pj_move_cancel_e: 'Solo estabas viendo.', m_fin_pj_move_pick: 'Escoge cuál de ese día vas a mover.', m_fin_pj_move_pick_e: 'La luz, no la renta.',
        fpj_mode_plan: 'Proyección', fpj_steps_aria: 'Pasos de la proyección', fpj_step_in: '1 Ingresos', fpj_step_split: '2 Reparto', fpj_step_out: '3 Egresos', fpj_step_mine: 'Mi mes', fpj_pl_start: 'Inicias {m} con', fpj_pl_start_day: 'Inicias el {d} con', fpj_pl_was: 'Según tu plan, cerrabas con', fpj_pl_in: 'Ingresos proyectados', fpj_pl_out: 'Egresos proyectados', fpj_pl_close: 'Si todo sale según tu plan, cierras con', fpj_pl_short: 'Si todo sale según tu plan, te faltarían', fpj_sec_in: 'Ingresos', fpj_sec_split: 'Reparto', fpj_sec_out: 'Egresos', fpj_tabs_aria: 'Mi proyección', fpj_h_in: 'Te va a entrar', fpj_h_in_past: 'Te entraba', fpj_in_empty: 'Empieza por lo que te entra: nómina, una inversión, un apoyo… Cada uno con lo que llega y cada cuánto.', fpj_add_in: '＋ Otro ingreso', fpj_add_out: '＋ Otro egreso', fpj_add_in_s: '＋ Ingreso', fpj_add_out_s: '＋ Gasto', fpj_next_split: 'Seguir: repartirlo', fpj_times: '{n} × {v}', fpj_not_month: 'Este mes no', fpj_h_split: 'Repartes', fpj_split_need_in: 'Pon primero lo que te entra y aquí ves cuánto toca a cada parte.', fpj_classes_1: '1 clasificación', fpj_classes_n: '{n} clasificaciones', fpj_save_next: 'Seguir: en qué se va', fpj_part_empty: 'Todavía no hay gastos en esta parte.', fpj_left_part: 'Te quedan {v} en esta parte', fpj_over_part: 'Te pasaste por {v}', fpj_caps: 'Topes por categoría', fpj_see_mine: 'Ver mi mes', fpj_auto_h: 'Lo que ya sabe la app', fpj_ask_in: '¿Cuánto llegó?', fpj_ask_full: 'Completa', fpj_ask_other: 'Otra cantidad', fpj_ask_amount: '¿Cuánto llegó?', fpj_ask_save: 'Anotar', fpj_a_go: 'Ver mi proyección', fpj_a_empty: 'Primero haz tu plan en Anotar › Proyección. Después aquí ves qué está pasando.', fpj_a_now: 'Día {d} · al cierre te quedarían', fpj_a_next_m: 'Al cierre de {m} te quedarían', fpj_a_past: 'Al cierre de {m} te quedaron', fpj_a_plan: 'tu plan decía {v}', fpj_a_in_less: 'Tu {n} llegó {v} menos', fpj_a_in_more: 'Tu {n} llegó {v} más', fpj_a_out_more: '{n} costó {v} más', fpj_a_out_less: '{n} costó {v} menos', fpj_a_in_line: 'Planeaste {a} y llegaron {b}', fpj_a_out_line: 'Planeaste {a} y fueron {b}', fpj_a_pending: 'Sin confirmar: {list}', fpj_a_pending_d: 'Ya pasó su día. Márcalo en Mi mes para que la cuenta salga bien.', fpj_a_part_over: '{n}: te pasaste por {v}', fpj_a_part_ok: '{n}, vas bien', fpj_a_part_line: 'Llevas {a} de {b}', fpj_a_daily: 'Todavía puedes gastar {v} al día', fpj_a_daily_d: 'Sin tocar lo que ya tienes comprometido.', fpj_a_how: 'Cómo se va llenando', fpj_a_s1: 'Haces tu plan', fpj_a_s1_d: 'Anotar › Proyección.', fpj_a_s2: 'Anotas lo que pasa', fpj_a_s2_d: 'O confirmas lo que llegó.', fpj_a_s3: 'Aquí te digo qué cambió', fpj_a_s3_d: 'Lo que llegó de más o de menos, y cómo va cada parte.', fpj_new_in: 'Nuevo ingreso', fpj_edit_in: 'Editar ingreso', fpj_new_out: 'Nuevo gasto', fpj_edit_out: 'Editar gasto', fpj_concept_l: 'Concepto', fpj_concept_new: '＋ Agregar nuevo', fpj_concept_name: 'Nombre del concepto', fpj_c_nomina: 'Nómina', fpj_c_invret: 'Inversión', fpj_c_apoyo: 'Apoyo Bienestar', fpj_c_rentin: 'Renta que cobro', fpj_part_l: 'Parte del reparto', fpj_what: '¿Qué es?', fpj_what_ph: 'Ej. Renta', fpj_amt_in: '¿Cuánto te llega cada vez?', fpj_amt_out: '¿Cuánto es cada vez?', fpj_always: '¿Siempre es igual?', fpj_q_week: 'Semana', fpj_q_biweek: 'Catorcena', fpj_q_fortnight: 'Quincena', fpj_q_month: 'Mes', fpj_q_bimonth: '2 meses', fpj_q_once: 'Una vez', fpj_q_next: '¿Cuándo toca el próximo?', fpj_q_this: 'Este mes', fpj_q_after: 'El siguiente', fpj_fill_aria: 'Cómo llenarlo', fpj_step_n: '{n} de {t}', fpj_step_change: 'Cambiar', fpj_days_other: 'Otros días', fpj_name_add: '＋ Ponerle nombre', fpj_part_ask: '¿De qué parte?', fpj_need_every: 'Falta elegir cada cuánto.', fpj_need_per: 'Falta elegir de qué es la cantidad que escribes.', fpj_need_type: 'Falta elegir si siempre es igual.', fpj_need_how_in: 'Falta elegir cómo te llega.', fpj_need_how_out: 'Falta elegir con qué lo pagas.', fpj_need_days: 'Falta tocar el día.', fpj_need_first: 'Falta elegir cuándo toca el próximo.', fpj_fill_fast: 'Paso a paso', fpj_fill_steps: 'Normal', fpj_fs_what_in: 'Concepto', fpj_fs_what_out: 'En qué', fpj_fs_every_in: 'Te pagan', fpj_fs_every_out: 'Se paga', fpj_fe_week: 'Cada semana', fpj_fe_biweek: 'Cada catorcena', fpj_fe_fortnight: 'Cada quincena', fpj_fe_month: 'Cada mes', fpj_fe_bimonth: 'Cada 2 meses', fpj_fe_once: 'Una sola vez', fpj_fs_amt_once_in: 'Te llegan', fpj_fs_amt_once_out: 'Pagas', fpj_fs_type_all: 'Escribir lo de todo el mes', fpj_fs_type_each: 'Escribir lo de cada vez', fpj_fs_l_day: 'Qué día', fpj_fs_l_days: 'Qué días', fpj_fs_l_from: 'Desde cuándo', fpj_fs_l_date: 'Qué fecha', fpj_fs_q_day: '¿Qué día?', fpj_fs_q_days: '¿Qué días?', fpj_fs_q_from: '¿Cuándo es un día de pago?', fpj_fs_q_date: '¿Qué fecha?', fpj_fs_lastday: 'Último día', fpj_fs_type: 'La cantidad', fpj_fs_first: 'El próximo', fpj_fs_name: 'Nombre', fpj_fs_new: '＋ Agregar nuevo', fpj_fs_next: 'Continuar', fpj_fs_total: 'En {m}', fpj_fs_nextpay: 'Próximo pago', fpj_fs_saved: 'Guardado', fpj_fs_month_in: 'Lo que entra en {m}', fpj_fs_month_out: 'Lo que sale en {m}', fpj_fs_newest: 'Lo nuevo va resaltado.', fpj_fs_ok: 'Listo', fpj_fs_again_in: 'Anotar otro ingreso', fpj_fs_again_out: 'Anotar otro gasto', fpj_fs_p1: '1 y 16', fpj_fs_p2: '10 y 25', fpj_fs_p3: '15 y último', m_fin_pj_fill: 'Cambia entre llenar paso a paso y normal.', m_fin_pj_fill_e: '«Paso a paso» enseña un apartado a la vez.', m_fin_pj_fs_open: 'Te deja ponerle un nombre propio.', m_fin_pj_fs_open_e: 'Ponerle «Renta del local».', m_fin_pj_redo: 'Cambia algo que ya habías elegido.', m_fin_pj_redo_e: 'Tocas «Te pagan» y escoges «Cada mes».', m_fin_pj_other: 'Enseña el calendario para tocar tus dos días.', m_fin_pj_other_e: 'Te pagan el 5 y el 20.', m_fin_pj_fs_set: 'Escoge esa opción.', m_fin_pj_fs_set_e: 'Cada quincena.', m_fin_pj_fs_per: 'Cambia si escribes lo de cada vez o lo de todo el mes.', m_fin_pj_fs_per_e: 'Cuando sabes cuánto ganas al mes.', m_fin_pj_fs_done: 'Termina y regresa a tu plan.', m_fin_pj_fs_done_e: 'Ya quedó guardado.', m_fin_pj_fs_again: 'Empieza a anotar otro.', m_fin_pj_fs_again_e: 'Un segundo ingreso del mismo mes.', fpj_lock_t: 'Primero, tu proyección', fpj_lock_b: 'Para que tus cuentas salgan bien, anota lo que te entra y lo que sale cada mes. Al terminar se abre todo.', fpj_lock_in: 'Tus ingresos', fpj_lock_out: 'Tus egresos', fpj_lock_ok: 'Confirmar que ya está completa', fpj_lock_go: 'Completar mi proyección', fpj_lock_aria: 'bloqueado', fpj_lock_sheet: 'Primero completa tu proyección.', fpj_ready_q: '¿Ya está completa?', fpj_ready_h: 'Revisa que estén todos tus ingresos y egresos. Al confirmarlo se abre todo Finanzas.', fpj_ready_need_in: 'Te falta anotar tus ingresos.', fpj_ready_need_out: 'Te falta anotar tus egresos.', fpj_ready_go_in: 'Anotar ingresos', fpj_ready_go_out: 'Anotar egresos', fpj_ready_yes: 'Mi proyección ya está completa', fpj_ready_done: 'Listo. Ya puedes usar todo Finanzas.', fpj_also_q: '¿Pagas tarjeta, deuda o tanda?', fpj_also_card: 'Tarjeta', e_PJ_INCOMPLETE: 'Antes anota al menos un ingreso y un egreso.', m_fin_pj_ready: 'Confirma que tu proyección ya está completa y abre el resto de Finanzas.', m_fin_pj_ready_e: 'Ya anotaste tu sueldo y tus gastos del mes.', m_fin_plan_go: 'Te lleva a completar tu proyección.', m_fin_plan_go_e: 'Cuando todavía te falta anotar un egreso.', fpj_all_set: 'Todo repartido ✓', fpj_left_n: 'Te falta {m} %', fpj_over_n: 'Te pasaste {m} %', fpj_keep_next: 'Así está bien, seguir', fpj_save_go: 'Guardar y seguir', fpj_miss_btn: 'Falta {m} %', fpj_extra_btn: 'Sobra {m} %', fpj_rest_here: 'Poner aquí el {m} %', fpj_detail: 'Detalle', fpj_less1: 'Quitar 1 %', fpj_more1: 'Sumar 1 %', m_fin_pj_nudge: 'Sube o baja esta parte de 1 en 1.', m_fin_pj_nudge_e: 'De 15 % pasa a 16 %.', m_fin_pj_rest: 'Pone en esta parte lo que falta para llegar al 100 %.', m_fin_pj_rest_e: 'Te falta 5 %: se suma aquí.', m_fin_pj_detail: 'Abre el nombre y las clasificaciones de esta parte.', m_fin_pj_detail_e: 'Para agregar una clasificación en Ocio.', fpj_more_opts: 'Más opciones', fpj_saved_in: 'Ingreso guardado.', fpj_saved_out: 'Gasto guardado.', fpj_save_in: 'Guardar ingreso', fpj_save_out: 'Guardar gasto', fpj_f_bimonth: 'Cada 2 meses', fpj_s_bimonth: 'Cada 2 meses, el día {d}', fpj_d_need: 'Necesidades básicas', fpj_d_save: 'Ahorros', fpj_d_dev: 'Desarrollo personal', fpj_d_want: 'Ocio', fpj_d_invest: 'Inversión', fpj_d_give: 'Donativos', fpj_d_care: 'Cuidado personal', m_fin_pj_go: 'Abre esa parte de tu proyección.', m_fin_pj_go_e: '«Mi mes» es tu resumen; Ingresos, Reparto y Egresos se abren para cambiarlos.', m_fin_pj_part: 'Abre o cierra esa parte del reparto.', m_fin_pj_part_e: 'Cambias su porcentaje o ves sus gastos.', m_fin_pj_new_in: 'Agrega algo que te entra.', m_fin_pj_new_in_e: 'Tu nómina, cada quincena.', m_fin_pj_new_out: 'Agrega un gasto a tu plan.', m_fin_pj_new_out_e: 'La renta, el día 1.', m_fin_pj_full: 'Abre todas las opciones: quién paga, fines de semana, desde y hasta.', m_fin_pj_full_e: 'Un pago que se divide con otra persona.', m_fin_pj_got: 'Anota que llegó completo.', m_fin_pj_got_e: 'Cayó tu nómina igual que siempre.', m_fin_pj_got_other: 'Para decir cuánto llegó de verdad.', m_fin_pj_got_other_e: 'Faltaste un día y llegaron $600 menos.', m_fin_pj_got_cancel: 'Cierra sin anotar.', m_fin_pj_got_cancel_e: 'Todavía no cae.', m_fin_pj_plan: 'Te lleva a tu plan para verlo o cambiarlo.', m_fin_pj_plan_e: 'Anotar › Proyección.', m_fin_mode: 'Abre tu proyección: lo que te entra, cómo lo repartes, tus gastos y tu mes.', m_fin_mode_e: 'Tu nómina y tu renta van aquí; el café de hoy, en «Gasto».', fpj_cl_t_serv: 'Servicios', fpj_cl_t_food: 'Alimentos', fpj_cl_t_super: 'Súper', fpj_cl_t_trans: 'Transporte', fpj_cl_t_fuel: 'Combustibles', fpj_cl_t_laundry: 'Lavandería', fpj_cl_t_phone: 'Telefonía y comunicación', fpj_cl_t_emerg: 'Emergencia médica', fpj_cl_t_house: 'Casa', fpj_cl_t_car: 'Vehículo', fpj_cl_t_trip: 'Viaje', fpj_cl_t_edu: 'Educación', fpj_cl_t_books: 'Libros', fpj_cl_t_body: 'Desarrollo físico', fpj_cl_t_skills: 'Habilidades personales', fpj_cl_t_tools: 'Herramientas de trabajo', fpj_cl_t_ent: 'Entretenimiento', fpj_cl_t_vac: 'Viajes y vacaciones', fpj_cl_t_events: 'Eventos y conciertos', fpj_cl_t_activ: 'Actividades recreativas', fpj_cl_t_hobby: 'Pasatiempos y hobbies', fpj_cl_t_subsent: 'Suscripciones de entretenimiento', fpj_cl_t_date: 'Salidas en pareja', fpj_cl_t_social: 'Reuniones sociales', fpj_cl_t_gastro: 'Experiencias gastronómicas', fpj_cl_t_party: 'Celebraciones', fpj_cl_t_culture: 'Actividades culturales', fpj_cl_t_shop: 'Compras recreativas', fpj_cl_t_ownbiz: 'Negocios propios', fpj_cl_t_thirdbiz: 'Negocios de terceros', fpj_cl_t_fininv: 'Inversiones financieras', fpj_cl_t_tips: 'Propinas', fpj_cl_t_help: 'Apoyo a terceros', fpj_cl_t_charity: 'Caridad', fpj_cl_t_face: 'Cuidado facial', fpj_cl_t_bodyc: 'Cuidado corporal', fpj_cl_t_hair: 'Cuidado capilar', fpj_cl_t_beauty: 'Belleza y estética', fpj_cl_t_makeup: 'Maquillaje', fpj_cl_t_dress: 'Vestimenta y calzado', fpj_cl_t_acc: 'Accesorios', fpj_cl_t_perf: 'Perfumería', fpj_cl_t_wellf: 'Bienestar físico', fpj_cl_t_welle: 'Bienestar emocional', fpj_cl_t_aesth: 'Tratamientos estéticos',
        fpj_ty_partial: 'Parcial', fpj_f_quarter: 'Cada 3 meses', fpj_f_half: 'Cada 6 meses', fpj_s_quarter: 'Cada 3 meses, el día {d}', fpj_s_half: 'Cada 6 meses, el día {d}', fpj_fe_quarter: 'Cada 3 meses', fpj_fe_half: 'Cada 6 meses', fpj_fe_year: 'Cada año', fpj_q_quarter: '3 meses', fpj_q_half: '6 meses', fpj_q_year: 'Año', fpj_wz_each_quarter: '{v} cada 3 meses', fpj_wz_each_half: '{v} cada 6 meses', fpj_wz_each_year: '{v} al año', fpj_wz_live_quarter: '1 pago cada 3 meses', fpj_wz_live_half: '1 pago cada 6 meses', fpj_wz_live_year: '1 pago al año', fpj_wz_tap_next_in: 'Toca el día del próximo pago que te llega', fpj_wz_tap_next_out: 'Toca el día del próximo pago', fpj_tyq_in: '¿Qué tipo de ingreso es?', fpj_tyq_out: '¿Qué tipo de gasto es?', fpj_tyl: 'Tipo', fpj_tys_fixed: 'Siempre igual', fpj_tys_variable: 'Cambia cada vez', fpj_tys_partial_out: 'Tanda, carro', fpj_tys_partial_in: 'Por un tiempo', fpj_tys_occasional: 'De vez en cuando', fpj_tys_once: 'Solo una vez', fpj_end_q: '¿Tiene fecha de término?', fpj_end_no: 'No, sigue igual', fpj_end_yes: 'Sí, termina', fpj_end_count_in: '¿Cuántos pagos te faltan por recibir?', fpj_end_count_out: '¿Cuántos pagos te faltan?', fpj_end_month: '¿En qué mes termina?', fpj_mcal_pick: 'Toca el mes del último pago', fpj_mcal_now: 'Termina este mes', fpj_mcal_sum1: '{m} · en 1 mes', fpj_mcal_sum: '{m} · en {n} meses', fpj_end_ph: 'Ej. 8', fpj_end_bymonth: 'Mejor elijo el mes', fpj_end_bycount: 'Mejor pongo cuántos pagos', fpj_end_l: 'Termina', fpj_end_l_partial: 'Te faltan', fpj_end_n: '{n} pagos', fpj_end_1: '1 pago', fpj_fs_ends_out: 'Terminas de pagar en {m}', fpj_fs_ends_in: 'Te llega hasta {m}', fpj_fs_apart: 'Para que no te pese: aparta {v} al mes', fpj_need_count: 'Falta cuántos pagos quedan.', fpj_need_class: 'Falta elegir la clasificación.', fpj_class_pick: 'Elige la clasificación', fpj_need_endmonth: 'Falta elegir el mes.', fpj_need_end: 'Falta decir si tiene fecha de término.', fpj_need_kind: 'Falta elegir el tipo.', fpj_need_scope: 'Falta elegir cómo cambia el monto y desde qué pago.', e_PJ_END: 'Falta cuándo termina.', e_PJ_DONE: 'Ese pago ya quedó anotado. Elige el siguiente.', fpj_amtq_in_fixed: '¿Cuánto te llega cada vez?', fpj_amtq_in_variable: '¿Cuánto calculas que llega cada vez?', fpj_amtq_in_occasional: '¿Cuánto calculas que llega?', fpj_amtq_in_once: '¿Cuánto te llega?', fpj_amtq_out_fixed: '¿Cuánto es cada pago?', fpj_amtq_out_variable: '¿Cuánto calculas cada pago?', fpj_amtq_out_occasional: '¿Cuánto calculas?', fpj_amtq_out_once: '¿Cuánto es?', fpj_aml_each_in: 'Cada vez', fpj_aml_each_out: 'Cada pago', fpj_aml_calc: 'Calculas', fpj_aml_once_in: 'Te llegan', fpj_aml_once_out: 'Pagas', fpj_scope_q: '¿Cómo cambia?', fpj_scope_once: 'Solo una vez', fpj_scope_forward: 'Ya se queda así', fpj_scope_l: 'Cambia', fpj_sfrom_q_once: '¿Cuál pago cambia?', fpj_sfrom_q_forward: '¿Desde cuál pago?', fpj_sfrom_l_once: 'El pago del', fpj_sfrom_l_forward: 'Desde el', fpj_dq_once: '¿Qué día es?', fpj_dq_occasional_in: '¿Cuándo calculas que llegue?', fpj_dq_occasional_out: '¿Cuándo calculas que toque?', fpj_dq_next_in: '¿Cuándo te llega el próximo?', fpj_dq_next_out: '¿Cuándo toca el próximo?', fpj_dl_next: 'El próximo', fpj_dl_date: 'Fecha', fpj_save_changes: 'Guardar cambios', fpj_saved_changes: 'Cambios guardados.', fpj_del_in: 'Borrar este ingreso', fpj_del_out: 'Borrar este gasto', fpj_edit_mark: 'Editar', fpj_togo: 'faltan {n}', fpj_togo1: 'falta 1', fpj_ended: 'ya terminó', fpj_n_pays: '{n} pagos', fpj_fo_q: '¿En qué se te va?', fpj_fo_h: 'Lo que se repite, lo pones una sola vez.', fpj_fo_phone: 'Telefonía', fpj_out_empty: 'Todavía no hay gastos aquí.', fpj_h_goes: 'En {m} te va a salir', fpj_h_goes_past: 'En {m} te salió', fpj_h_left_v: 'De tus ingresos de {m} te sobran {v}', fpj_h_miss_v: 'A tus ingresos de {m} les faltan {v}', fpj_h_left_v_past: 'De tus ingresos de {m} te sobraron {v}', fpj_h_miss_v_past: 'A tus ingresos de {m} les faltaron {v}', fpj_parts_open: 'Cómo va cada parte', fpj_goes_in: 'Va en {p}', fpj_reg: 'Registros', fpj_reg_due: '{n} por confirmar', fpj_reg_list: 'Lista', fpj_reg_cards: 'Tarjetas', fpj_reg_viewaria: 'Cómo verlos', fpj_reg_dir_aria: 'Qué registros ver', fpj_reg_dir_all: 'Todo', fpj_reg_dir_in: 'Ingresos', fpj_reg_dir_out: 'Egresos', fpj_reg_filters: 'Filtros', fpj_reg_q: 'Buscar', fpj_reg_q_ph: 'Buscar nombre o cantidad', fpj_reg_g_type: 'Tipo', fpj_reg_g_state: 'Estado', fpj_reg_g_acc: 'Cómo', fpj_reg_g_cls: 'Clasificación', fpj_reg_g_who: 'Quién', fpj_reg_st_due: 'Por confirmar', fpj_reg_st_next: 'Por venir', fpj_reg_st_done: 'Confirmado', fpj_reg_st_skip: 'Este mes no', fpj_reg_both: 'Ambos', fpj_reg_clear: 'Quitar filtros', fpj_reg_sum: '{n} de {t}', fpj_reg_none: 'Nada con esos filtros.', fpj_reg_ask: '¿Llegó?', fpj_fab: 'Editar registros', fpj_fab_q: '¿Qué quieres hacer?', fpj_fab_new_in: 'Agregar ingreso', fpj_fab_new_out: 'Agregar egreso', fpj_fab_ed_in: 'Editar ingreso', fpj_fab_ed_out: 'Editar egreso', fpj_fab_which_in: '¿Cuál ingreso quieres editar?', fpj_fab_which_out: '¿Cuál egreso quieres editar?', fpj_fab_back: 'Atrás', m_fin_pj_reg: 'Contrae o abre tus registros.', m_fin_pj_reg_e: 'Ciérralos para ver solo el calendario.', m_fin_pj_regview: 'Cambia entre lista y tarjetas.', m_fin_pj_regview_e: 'En lista cabe todo el mes.', m_fin_pj_regdir: 'Muestra todo, solo ingresos o solo egresos.', m_fin_pj_regdir_e: 'Solo lo que te entra.', m_fin_pj_regmore: 'Abre o cierra la búsqueda y los filtros.', m_fin_pj_regmore_e: 'Solo lo variable, o buscar «renta».', m_fin_pj_regf: 'Filtra por eso; tócalo otra vez para quitarlo.', m_fin_pj_regf_e: 'Por confirmar.', m_fin_pj_regclear: 'Quita todos los filtros.', m_fin_pj_regclear_e: 'Vuelves a ver todo el mes.', m_fin_pj_esheet_close: 'Cierra esta hoja y deja el dato como estaba.', m_fin_pj_esheet_close_e: 'Abriste «Qué días» y no quieres cambiarlos.', m_fin_pj_fab: 'Agrega o edita un ingreso o un egreso.', m_fin_pj_fab_e: 'Cambiar cuánto es tu renta.', m_fin_pj_regpick: 'Escoge cuál quieres editar.', m_fin_pj_regpick_e: 'Tu nómina.', fpj_both_in: 'Entra', fpj_both_out: 'Sale', fpj_both_a_in: 'entra {v}', fpj_both_a_out: 'sale {v}', fpj_both_aria: 'Lo que entra y lo que sale en {m}', fpj_newpart_q: '¿En qué parte va?', fpj_list_back: 'Ver la lista', m_fin_pj_first_out: 'Empieza un gasto con «en qué» ya elegido.', m_fin_pj_first_out_e: 'Tocas Servicios y sigues con la luz.', m_fin_pj_parts: 'Abre o cierra cuánto llevas en cada parte de tu reparto.', m_fin_pj_parts_e: 'Ves si ya te pasaste en Gustos.',
    },
    en: {
        fpj_t_loan_in: 'I borrowed', fpj_t_loan_out: 'I lent', fpj_t_invest: 'Investment', fpj_t_card: 'Credit card', fpj_t_debt: 'Debt', fpj_t_tanda: 'Savings circle',
        fpj_i_loan_in: 'Money someone lent you and you will pay back.', fpj_i_loan_out: 'Money you lent and will get back.', fpj_i_invest: 'Money you put to work.', fpj_i_debt: 'Something you still owe. It does not move your money until you pay.',
        fpj_saw: 'See what I already noted ({n})', f_d_kind_tanda: 'Savings circle', f_d_kind_proj: 'Projection',
        fpj_c_owe: 'You owe {v}', fpj_c_buy: 'Note a purchase', fpj_c_pay: 'View and pay', fpj_c_new: '＋ Add card',
        fpj_ta_intro: 'What you put in each turn, and the turn you receive the money.', fpj_ta_new: '＋ New circle', fpj_ta_name: 'Name of the circle', fpj_ta_amount: 'How much do you put in each turn?', fpj_ta_every: 'How often', fpj_ta_week: 'Week', fpj_ta_fortnight: 'Half month', fpj_ta_month: 'Month',
        fpj_ta_turns: 'How many turns?', fpj_ta_mine: 'Which turn is yours?', fpj_ta_start: 'First turn', fpj_ta_save: 'Save circle', fpj_ta_saved: 'Circle saved.', fpj_ta_line: 'You put {v} every {every} · {n} turns', fpj_every_week: 'week', fpj_every_fortnight: 'half month', fpj_every_month: 'month',
        fpj_ta_myturn: 'You get {v} on turn {n}: {d}', fpj_ta_got: 'You already received {v}', fpj_ta_done: '{a} of {n} contributions made', fpj_ta_next: 'Next: {d}', fpj_ta_put: 'Note my contribution', fpj_ta_get: 'I got it', fpj_ta_put_h: 'Contribution for turn {n}: {v}', fpj_ta_get_h: 'You receive {v}',
        fpj_ta_from: 'Where did it come from?', fpj_ta_to: 'Where did it go?', fpj_ta_date: 'Date', fpj_ta_saved_ev: 'Also noted in Entries.', fpj_ta_del: 'Delete circle', fpj_ta_del_ask: 'Delete the circle “{n}”?', fpj_ta_del_body: 'What you already noted stays in Entries.', fpj_ta_deleted: 'Circle deleted.', fpj_ta_over: 'Circle finished',
        fpj_tab: 'Projection', fpj_close: 'At the end of {m} you will have', fpj_short_close: 'At the end of {m} you will be short', fpj_in: 'In {v}', fpj_out: 'Out {v}', fpj_closed: 'At the end of {m} you had', fpj_r_now: 'You have today', fpj_r_toin: 'Still to come in', fpj_r_toout: 'Still to go out', fpj_r_daily: 'Day to day', fpj_r_start: 'You start with', fpj_r_started: 'You started with', fpj_r_in: 'In', fpj_r_out: 'Out', fpj_r_came: 'Came in', fpj_r_went: 'Went out', fpj_short_range: 'From the {a} to the {b} you run short, by up to {v}.', fpj_short_bud: 'If you spend your whole budget, you would be short by up to {v}.', fpj_start: 'You start with {v}', fpj_start_edit: 'Change', fpj_start_l: 'How much do you start this month with?', fpj_start_h: 'Leave it empty to calculate it automatically.', fpj_short: 'On {d} you would be short {v}.',
        fpj_empty: 'Note once what you know comes in and goes out (salary, rent, power…) and see here how your month will go.', fpj_view_aria: 'Which money to see', fpj_mine: 'Mine', fpj_all: 'Who pays',
        fpj_me: 'Me', fpj_other: 'The other person', fpj_p_in: 'In', fpj_p_out: 'Their part', fpj_p_left: 'They keep', fpj_p_out_me: 'My part', fpj_p_left_me: 'I keep', fpj_p_both: 'You share {v} between both.', fpj_private: 'This is only yours: the other person sees nothing and needs no account.', fpj_p_hint: 'To see what they keep, add what they receive (Who receives it? Another person).',
        fpj_of: '{a} of {b}', fpj_noclass: 'Unclassified', fpj_saldo: 'Balance {v}', fpj_moved: 'Moved from {d}', fpj_late: 'Overdue', fpj_est: 'Approximate', fpj_done: '✓ Noted', fpj_skipped: 'Does not apply', fpj_changed: 'Changed for this day',
        fpj_who_other: '{n} pays', fpj_who_other_in: '{n} receives', fpj_who_both: '{p}% yours', fpj_from_tanda: 'From your circle', fpj_from_card: 'Card payment', fpj_from_debt: 'From what you owe', fpj_from_owed: 'From what they owe you',
        fpj_paid_with: 'Paid with?', fpj_got_in: 'Where did it go?', fpj_happened: 'It happened, note it', fpj_undo: 'Undo what was noted', fpj_amount_day: 'Change this day’s amount', fpj_amount_l: 'Amount for this day', fpj_amount_h: 'Empty = the usual one.', fpj_skip: 'Not this day', fpj_unskip: 'It does apply', fpj_edit_item: 'Edit item', fpj_open: 'Open', fpj_next_many: 'Coming payments', fpj_next_one: 'Next payment', fpj_close: 'Close',
        fpj_done_t: 'Noted in Entries.', fpj_undone_t: 'Removed from Entries.',
        fpj_new: 'New item', fpj_editing: 'Edit item', fpj_dir_out: 'Expense', fpj_dir_in: 'Income', fpj_name: 'Concept', fpj_amount: 'Amount', fpj_type: 'Type of amount', fpj_ty_fixed: 'Fixed', fpj_ty_variable: 'Variable', fpj_ty_occasional: 'Occasional', fpj_ty_once: 'One time',
        fpj_class: 'Class', fpj_class_none: 'Unclassified', fpj_class_add: '＋ Add class', fpj_class_name: 'Name of the class', fpj_class_dist: 'Which part of the split?',
        fpj_freq: 'How often?', fpj_f_month: 'Every month', fpj_f_fortnight: 'Twice a month', fpj_f_week: 'Every week', fpj_f_biweek: 'Every 14 days', fpj_f_days: 'Several days a month', fpj_f_bymonth: 'A different day each month', fpj_f_nth: 'A weekday (e.g. last Friday)', fpj_f_year: 'Every year', fpj_f_once: 'Only once',
        fpj_day: 'Day of the month', fpj_day_h: '31 = last day of the month.', fpj_day1: 'First day', fpj_day2: 'Second day', fpj_weekday: 'Day of the week', fpj_days: 'Days of the month, separated by commas', fpj_days_h: 'E.g. 5, 12, 26', fpj_bymonth_h: 'The day for each month. Empty = not that month.', fpj_nth: 'Which one?', fpj_n_1: 'The first', fpj_n_2: 'The second', fpj_n_3: 'The third', fpj_n_4: 'The fourth', fpj_n_last: 'The last', fpj_month_l: 'Month', fpj_date: 'Date',
        fpj_adjust: 'If it falls on a weekend or holiday', fpj_a_prev: 'Move to the previous business day', fpj_a_same: 'Keep that day', fpj_a_next: 'Move to the next business day',
        fpj_who: 'Who pays?', fpj_who_get: 'Who receives it?', fpj_w_me: 'Me', fpj_w_other: 'Another person', fpj_w_both: 'Both', fpj_pct: 'My share (%)', fpj_partner: 'Name of the other person (optional)',
        fpj_from: 'From', fpj_to: 'Until (optional)', fpj_save: 'Save', fpj_saved: 'Item saved.', fpj_del: 'Delete item', fpj_del_ask: 'Delete “{n}”?', fpj_del_body: 'What you already noted with it stays in Entries.', fpj_deleted: 'Deleted.',
        fpj_s_month: 'Day {d} of each month', fpj_s_fortnight: 'Days {a} and {b}', fpj_s_week: 'Every {w}', fpj_s_biweek: 'Every 14 days', fpj_s_days: 'Days {l}', fpj_s_bymonth: 'A different day each month', fpj_s_nth: '{n} {w}', fpj_s_year: '{d} every year', fpj_s_once: '{d}', fpj_last_day: 'last',
        fpj_dist_name: 'Name of the part', fpj_counts: 'Counts as', fpj_dist_add: '＋ Add another part', fpj_dist_del: 'Remove this part',
        fpj_class_cat: 'In Entries it is noted as', fpj_cat_none: 'Other', fpj_class_ok: 'Done', fpj_class_del: 'Remove', fpj_add_short: '＋', fpj_suggested: 'Back to the suggestion', fpj_cfg_saved: 'Split and classes saved.', fpj_new_dist: 'New part',
        fpj_cl_rent: 'Rent or mortgage', fpj_cl_utilities: 'Power, water and gas', fpj_cl_phone: 'Internet and phone', fpj_cl_food: 'Groceries', fpj_cl_transport: 'Transport', fpj_cl_health: 'Health', fpj_cl_school: 'School', fpj_cl_insurance: 'Insurance', fpj_cl_eatout: 'Eating out', fpj_cl_fun: 'Fun', fpj_cl_clothes: 'Clothes and care', fpj_cl_subs: 'Subscriptions',
        fpj_cl_rainy: 'Unexpected costs', fpj_cl_goals: 'My goals', fpj_cl_debts: 'Debt payments', fpj_cl_invest: 'Investments', fpj_cl_salary: 'Salary', fpj_cl_extra: 'Extra income', fpj_cl_rentin: 'Rent I collect', fpj_cl_otherin: 'Other income',
        e_PJ_CONFIG: 'Check the split and the classes.', e_PJ_DIST_NAME: 'Give the part a name (up to 24 letters).', e_PJ_PCT: 'The parts must add up to 100.', e_PJ_CLASS_NAME: 'Give the class a name (up to 30 letters).', e_PJ_PARTNER: 'The name can have up to 24 letters.',
        e_PJ_DIR: 'Choose expense or income.', e_PJ_NAME: 'Write a name (up to 40 letters).', e_PJ_TYPE: 'Choose the type of amount.', e_PJ_FREQ: 'Choose how often.', e_PJ_DAY: 'Check the day.', e_PJ_DAYS: 'Write days from 1 to 31, separated by commas.', e_PJ_MONTHS: 'Write the day for at least one month (1 to 31).', e_PJ_DATE: 'Check the date.', e_PJ_START: 'Choose a starting date.', e_PJ_ADJUST: 'Choose what happens on weekends.', e_PJ_WHO: 'Choose who pays.', e_PJ_SHARE: 'Your share goes from 0 to 100.', e_PJ_TOO_MANY: 'You reached the maximum.', e_PJ_NOT_MINE: 'You do not pay that one: it is not noted in your money.', e_PJ_TURNS: 'Check the turns (2 to 60) and yours.', e_ACCOUNT: 'Choose the account.',
        m_fin_pj_step: 'Shows the previous or next month of your projection.', m_fin_pj_step_e: 'To see how next month looks.', m_fin_pj_view: 'Switches between your part and the split with the other person.', m_fin_pj_view_e: 'You pay rent half and half: see what each one keeps.',
        m_fin_pj_row: 'Opens that line to note it, change it or skip it.', m_fin_pj_row_e: 'Tap the power bill and type this month’s amount.', m_fin_pj_acc: 'Chooses the account it leaves or enters.', m_fin_pj_acc_e: 'Debit.', m_fin_pj_done: 'It happened: it is noted in Entries.', m_fin_pj_done_e: 'You paid the rent: one tap and it is noted.',
        m_fin_pj_undone: 'Removes from Entries what you noted here.', m_fin_pj_undone_e: 'You marked it by mistake.', m_fin_pj_amount: 'Sets another amount for that day only.', m_fin_pj_amount_e: 'The power bill was higher.', m_fin_pj_amount_cancel: 'Closes without changing the amount.', m_fin_pj_amount_cancel_e: 'You changed your mind.',
        m_fin_pj_skip: 'Removes or restores that line for that day.', m_fin_pj_skip_e: 'No school this month.', m_fin_pj_edit: 'Changes the item for every month.', m_fin_pj_edit_e: 'The rent went up.', m_fin_pj_new: 'Adds something that comes in or goes out regularly.', m_fin_pj_new_e: 'Your salary, on the 15th and last day.',
        m_fin_pj_cancel: 'Goes back without saving.', m_fin_pj_cancel_e: 'You will note it later.', m_fin_pj_chip: 'Chooses an option.', m_fin_pj_chip_e: 'Expense, fixed, both.',
        m_fin_pj_del_ask: 'Deletes the item from your projection.', m_fin_pj_del_ask_e: 'You cancelled the subscription.', m_fin_pj_del_do: 'Confirms the deletion.', m_fin_pj_del_do_e: 'What you noted stays.',
        m_fin_pj_origin: 'Opens where that line comes from.', m_fin_pj_origin_e: 'Your card or your circle.', m_fin_pj_opening: 'Changes what you start that month with.', m_fin_pj_opening_e: 'You have 1,000 in the bank.', m_fin_pj_opening_cancel: 'Closes without changing.', m_fin_pj_opening_cancel_e: 'You leave it as it was.',
        m_fin_pj_class: 'Opens that class to change it.', m_fin_pj_class_e: 'You move “Subscriptions” to Treats.', m_fin_pj_class_add: 'Adds your own class.', m_fin_pj_class_add_e: '“Pet”, under Needs.', m_fin_pj_class_del: 'Removes that class.', m_fin_pj_class_del_e: 'You have no insurance.', m_fin_pj_class_ok: 'Closes the class.', m_fin_pj_class_ok_e: 'Then tap Save.',
        m_fin_pj_dist_add: 'Adds another part to the split.', m_fin_pj_dist_add_e: 'A part to help your family.', m_fin_pj_dist_del: 'Removes a part you added.', m_fin_pj_dist_del_e: 'Its classes move to the part it counted as.', m_fin_pj_suggested: 'Returns the split to the suggestion.', m_fin_pj_suggested_e: 'Then tap Save if you like it.',
        m_fin_pj_card_buy: 'Notes a purchase paid with that card.', m_fin_pj_card_buy_e: 'Today’s groceries.', m_fin_pj_card_open: 'Opens that card: period, matching and payment.', m_fin_pj_card_open_e: 'To pay it.', m_fin_pj_card_new: 'Adds a card (never the full number).', m_fin_pj_card_new_e: '“The blue one”.',
        m_fin_pj_t_new: 'Adds a savings circle.', m_fin_pj_t_new_e: '10 turns of 500 every half month.', m_fin_pj_t_cancel: 'Closes without saving.', m_fin_pj_t_cancel_e: 'You add it later.', m_fin_pj_t_put: 'Notes that you put your part in.', m_fin_pj_t_put_e: 'You gave this turn’s 500.', m_fin_pj_t_get: 'Notes that you received the pot.', m_fin_pj_t_get_e: 'Turn 4 was yours.',
        m_fin_pj_t_ev_cancel: 'Closes without noting.', m_fin_pj_t_ev_cancel_e: 'You have not paid it yet.', m_fin_pj_t_acc: 'Chooses the account it left or entered.', m_fin_pj_t_acc_e: 'Cash.', m_fin_pj_t_chip: 'Chooses how often the circle runs.', m_fin_pj_t_chip_e: 'Every half month.', m_fin_pj_t_del_ask: 'Deletes the circle.', m_fin_pj_t_del_ask_e: 'It was called off.', m_fin_pj_t_del_do: 'Confirms the deletion.', m_fin_pj_t_del_do_e: 'What you noted stays.',
        fpj_c_negocio: 'Business', fpj_wz_step1: 'What', fpj_wz_step2: 'How much', fpj_wz_step3: 'When', fpj_wz_steps: 'Steps to add', fpj_wz_what_in: 'What comes in?', fpj_wz_what_out: 'What do you spend on?', fpj_wz_other: 'Other', fpj_wz_freq_in: 'How often are you paid?', fpj_wz_freq_out: 'How often do you pay it?', fpj_wz_per_q: 'The amount I type is…', fpj_wz_per_each: 'Each half month', fpj_wz_per_month: 'The whole month', fpj_wz_amt_in_week: 'How much arrives each week?', fpj_wz_amt_in_biweek: 'How much arrives every 14 days?', fpj_wz_amt_in_fortnight: 'How much arrives each half month?', fpj_wz_amt_in_month: 'How much arrives a month?', fpj_wz_amt_in_bimonth: 'How much arrives every 2 months?', fpj_wz_amt_in_once: 'How much arrives?', fpj_wz_amt_out_week: 'How much do you pay each week?', fpj_wz_amt_out_biweek: 'How much do you pay every 14 days?', fpj_wz_amt_out_fortnight: 'How much do you pay each half month?', fpj_wz_amt_out_month: 'How much do you pay a month?', fpj_wz_amt_out_bimonth: 'How much do you pay every 2 months?', fpj_wz_amt_out_once: 'How much is it?', fpj_wz_each_week: '{v} each week', fpj_wz_each_biweek: '{v} every 14 days', fpj_wz_each_fortnight: '{v} each half month', fpj_wz_each_month: '{v} a month', fpj_wz_each_bimonth: '{v} every 2 months', fpj_wz_each_once: '{v} only once', fpj_wz_live_week: '4 or 5 payments in a month', fpj_wz_live_biweek: '2 or 3 payments in a month', fpj_wz_live_fortnight: '2 payments · {v} a month', fpj_wz_live_month: '1 payment a month', fpj_wz_live_bimonth: '1 payment every 2 months', fpj_wz_live_once: 'It does not repeat', fpj_wz_tap_biweek_in: 'Tap a day you are paid', fpj_wz_tap_biweek_out: 'Tap a day you pay it', fpj_wz_pickday: 'Tap a day', fpj_wz_total: '{v} in {m}', fpj_wz_count1: '1 payment of {v}', fpj_wz_countn: '{n} payments of {v}', fpj_wz_add_in: 'Add income', fpj_wz_add_out: 'Add expense', fpj_wz_change: 'Above, tap “What” or “How much” to change it.', fpj_wz_crumb_aria: '{s}: {v}', fpj_wz_from: 'from {d}', fpj_wz_and: '{a} and {b}', fpj_wz_dayn: 'Day {d}', fpj_per_aria: 'How to see the chart', fpj_per_day: 'Day', fpj_per_week: 'Week', fpj_per_biweek: '14 days', fpj_per_half: 'Half', fpj_per_h_day: 'Every day of the month.', fpj_per_h_week: 'Monday to Sunday.', fpj_per_h_biweek: 'Every 14 days, counted from your pay day.', fpj_per_h_biweek1: 'Every 14 days, counted from January 1.', fpj_per_h_half: 'From 1 to 15 and from 16 to month end.', m_fin_pj_per: 'Chooses how to see the chart.', m_fin_pj_per_e: 'By day, week, 14 days or half month.', fpj_wz_same: 'Always the same', fpj_wz_varies: 'It changes', fpj_wz_alias: 'What do you call it? (optional)', fpj_wz_next: 'Continue', fpj_wz_pick: 'Choose what it is.', fpj_wz_two: 'Tap the second day', fpj_month_aria: 'Month shown', fpj_first_q: 'What comes in every month?', fpj_first_h: 'You add it once and it repeats by itself.', fpj_first_other: 'Other', fpj_v_days: '{n} days left', fpj_v_last: 'Last day of the month', fpj_v_q: 'Does {m} stay the same?', fpj_v_in: 'Coming in', fpj_v_out: 'Going out', fpj_v_left: 'You keep', fpj_v_short: 'You are short', fpj_v_yes: 'Yes, same', fpj_v_adjust: 'Adjust', fpj_v_note: 'If you do not answer, it repeats as is and stays “not validated”.', fpj_v_ok: '{m} is validated', fpj_v_change: 'Change', fpj_v_done: 'Validated', fpj_v_short_ok: '{m} validated', ms_today: 'Today', ms_prev: 'Previous year', ms_next: 'Next year', ms_close: 'Close', m_fin_pj_month: 'Opens the months so you can see another one.', m_fin_pj_month_e: 'Use the arrows to change the year; today is marked.', m_fin_pj_year: 'Changes the year shown.', m_fin_pj_year_e: 'You can see two years back and one ahead.', m_fin_pj_setmonth: 'Shows that month.', m_fin_pj_setmonth_e: 'Past months are what you wrote down; future ones are your plan.', mm_aria: 'How to see your month', mm_top: 'Result', mm_steps: 'Steps', mm_bar: 'Bar', mm_period: '{a} to {b}', mm_ini: 'Start', mm_in: 'In', mm_out: 'Out', mm_ini_p: 'Started', mm_in_p: 'Came in', mm_out_p: 'Went out', mm_end_s: 'End', mm_closed_s: 'Ended', mm_miss: 'Short', mm_will: 'You will have', mm_had: 'You had', mm_end: 'You end with', mm_short: 'You are short', mm_closed: 'You ended with', mm_since: 'Counts from {d}, when you wrote down your money. What came before is already in what you have.', mm_edit: 'Change what I start with', mm_stairs_aria: 'What you start with, what comes in, what goes out and what you end with', m_fin_pj_mm: 'Changes how you see your month: the result, steps or a single bar.', m_fin_pj_mm_e: 'Steps show how it goes up with what comes in and down with what goes out.', fpj_v_due: 'To validate', fpj_v_toast: '{m} validated', fpj_adj_title: 'Adjust {m}', fpj_adj_hint: 'Tap what changes. Other months stay put.', fpj_adj_same: 'same', fpj_adj_before: 'was {v}', fpj_adj_new: 'new', fpj_adj_skipped: 'not in {m}', fpj_adj_once: '{m} only', fpj_adj_amount: 'How much in {m}?', fpj_adj_each: 'How much each time? ({n} in {m})', fpj_adj_skip: 'Not in {m}', fpj_adj_unskip: 'Back in {m}', fpj_adj_only: 'Something that only happens in {m}', fpj_adj_add_in: '＋ Income', fpj_adj_add_out: '＋ Expense', fpj_adj_confirm: 'Validate {m}', fpj_adj_empty: 'Nothing in {m}.', fpj_cmp_aria: 'What to compare', fpj_cmp_months: 'Month vs month', fpj_cmp_real: 'Against actual', fpj_cmp_now: 'This month', fpj_cmp_unval: 'not validated', fpj_cmp_ok: 'validated', fpj_cmp_changes: 'What changed', fpj_cmp_nochange: 'Stays the same.', fpj_cmp_up: 'up', fpj_cmp_down: 'down', fpj_cmp_new: 'new', fpj_cmp_gone: 'gone', fpj_cmp_inc: 'income', fpj_cmp_exp: 'expense', fpj_cmp_plan: 'Planned', fpj_cmp_actual: 'Actual', fpj_cmp_note_now: 'Actual is what you have noted so far.', fpj_cmp_note_past: 'Actual is what you noted that month.', fpj_cmp_line: 'planned {a} · actual {b}', fpj_cmp_first: 'Nothing to compare yet.', fpj_cmp_empty: 'First note what comes in and what you spend.', m_fin_pj_first: 'Starts noting what comes in.', m_fin_pj_first_e: 'Pick what it is, then how much and when.', m_fin_pj_valid: 'Validates next month as it is.', m_fin_pj_valid_e: 'It is saved to compare later.', m_fin_pj_adjust: 'Changes something for next month only.', m_fin_pj_adjust_e: 'Other months stay the same.', m_fin_pj_adj_row: 'Opens that item to change it.', m_fin_pj_adj_row_e: 'The change is for that month only.', m_fin_pj_adj_skip: 'Removes or restores that item in the month.', m_fin_pj_adj_skip_e: 'Other months keep it.', m_fin_pj_adj_add: 'Adds something that only happens that month.', m_fin_pj_adj_add_e: 'For example a yearly tax.', m_fin_pj_adj_close: 'Goes back to the plan.', m_fin_pj_adj_close_e: 'What you saved stays.', m_fin_pj_cmp: 'Changes what is compared.', m_fin_pj_cmp_e: 'Month vs month, against actual, or this month.', m_fin_pj_cmp_step: 'Moves to another month.', m_fin_pj_cmp_step_e: 'The chart updates.', fpj_look_aria: 'How to see it', fpj_look_cal: 'Calendar', fpj_look_bars: 'Chart', fpj_bars_pick: 'To change the days, use Calendar.', fpj_bars_aria: 'How much falls on each day of {m}', fpj_bars_empty: 'Nothing this month.', fpj_bars_ctx: 'This is how your month looks: what you add is highlighted.', m_fin_pj_look: 'Switches between calendar and chart.', m_fin_pj_look_e: 'The chart compares how much comes in each day.', fpj_wz_tap_week: 'Tap the day of the week', fpj_wz_tap_fortnight: 'Tap your two days of the month', fpj_wz_tap_month: 'Tap the day of the month', fpj_wz_tap_once: 'Tap the date', fpj_wz_last: 'Last day of the month', fpj_wz_sum0: 'Nothing in {m}', fpj_wz_adj: 'If it falls on a weekend or holiday, it arrives the previous business day.', fpj_cal_aria: 'Calendar of {m}', fpj_new_tag: 'New', fpj_h_left: 'You keep', fpj_h_missing: 'You are short', fpj_h_out: 'Going out',
        m_fin_pj_wiz: 'Goes to that step: what, how much or when.', m_fin_pj_wiz_e: 'You go back to change the amount.', m_fin_pj_what: 'Chooses what it is and moves to the amount.', m_fin_pj_what_e: 'Salary.', m_fin_pj_day: 'Shows what falls on that day.', m_fin_pj_day_e: 'The 15th: your salary.', m_fin_pj_pick: 'Marks the day it falls on.', m_fin_pj_pick_e: 'You are paid on the 15th: tap 15.', m_fin_pj_last: 'It falls on the last day of each month.', m_fin_pj_last_e: 'The 28th, 30th or 31st, depending on the month.', m_fin_pj_calm: 'Shows the previous or next month.', m_fin_pj_calm_e: 'For a payment in January.',
        fpj_how_in: 'How does it arrive?', fpj_how_out: 'How do you pay it?', fpj_how_debit_in: 'Debit card', fpj_how_debit_out: 'Debit', fpj_how_credit: 'Credit', fpj_shifted: 'Changed: it was {d}', fpj_mv_t2: 'From {a} to {d}', fpj_mv_less: '‹ One day earlier', fpj_mv_more: 'One day later ›', fpj_mv_drag: 'Or drag it on the calendar.', fpj_mv_one: 'Only {m}', fpj_mv_month: 'Every month', fpj_mv_next: 'From now on', fpj_mv_save: 'Save day', fpj_mv_back: 'Back to {d}', fpj_mv_which: 'Which one are you moving?', fpj_mv_done_one: 'Done: just this time it falls on another day.', fpj_mv_done_all: 'Done: from now on it falls on that day.', e_PJ_MOVE: 'That payment cannot be moved that way.', fpj_o_what: 'What and how much', fpj_o_when: 'How often and which day', fpj_o_adjust: 'Weekend or holiday', fpj_o_range: 'From and until', fpj_o_how_in: 'How it arrives', fpj_o_how_out: 'How you pay it', fpj_o_who_in: 'Who receives it', fpj_o_who_out: 'Who pays', fpj_o_class: 'Class', fpj_o_type: 'Type of amount', fpj_o_adj_prev: 'One day earlier', fpj_o_adj_same: 'Stays', fpj_o_adj_next: 'One day later', fpj_o_always: 'Always', fpj_o_until: 'Until {d}', fpj_o_since: 'From {d}', m_fin_pj_sec: 'Opens or closes that special option.', m_fin_pj_sec_e: 'From and until, for a payment that ends in June.', m_fin_pj_move: 'Moves that payment one day. Not saved yet.', m_fin_pj_move_e: 'It was deposited a day early.', m_fin_pj_move_save: 'Saves the new day: just this time or from now on.', m_fin_pj_move_save_e: '“Only December” if it was the holidays.', m_fin_pj_move_back: 'Returns it to its usual day.', m_fin_pj_move_back_e: 'You moved it by mistake.', m_fin_pj_move_cancel: 'Leaves the day as it was.', m_fin_pj_move_cancel_e: 'You were only looking.', m_fin_pj_move_pick: 'Chooses which one of that day you are moving.', m_fin_pj_move_pick_e: 'The power bill, not the rent.',
        fpj_mode_plan: 'Plan', fpj_steps_aria: 'Plan steps', fpj_step_in: '1 Income', fpj_step_split: '2 Split', fpj_step_out: '3 Expenses', fpj_step_mine: 'My month', fpj_pl_start: 'You start {m} with', fpj_pl_start_day: 'You start on {d} with', fpj_pl_was: 'By your plan, you would have ended with', fpj_pl_in: 'Projected income', fpj_pl_out: 'Projected expenses', fpj_pl_close: 'If everything goes to plan, you end with', fpj_pl_short: 'If everything goes to plan, you are short', fpj_sec_in: 'Income', fpj_sec_split: 'Split', fpj_sec_out: 'Expenses', fpj_tabs_aria: 'My plan', fpj_h_in: 'Coming in', fpj_h_in_past: 'Was coming in', fpj_in_empty: 'Start with what comes in: salary, an investment, a grant… Each with how much and how often.', fpj_add_in: '＋ Another income', fpj_add_out: '＋ Another expense', fpj_add_in_s: '＋ Income', fpj_add_out_s: '＋ Expense', fpj_next_split: 'Next: split it', fpj_times: '{n} × {v}', fpj_not_month: 'Not this month', fpj_h_split: 'You split', fpj_split_need_in: 'First add what comes in and see here how much goes to each part.', fpj_classes_1: '1 class', fpj_classes_n: '{n} classes', fpj_save_next: 'Next: where it goes', fpj_part_empty: 'No expenses in this part yet.', fpj_left_part: '{v} left in this part', fpj_over_part: 'Over by {v}', fpj_caps: 'Limits by category', fpj_see_mine: 'See my month', fpj_auto_h: 'What the app already knows', fpj_ask_in: 'How much arrived?', fpj_ask_full: 'All of it', fpj_ask_other: 'Another amount', fpj_ask_amount: 'How much arrived?', fpj_ask_save: 'Note it', fpj_a_go: 'See my plan', fpj_a_empty: 'First make your plan in Add › Plan. Then you will see here what is happening.', fpj_a_now: 'Day {d} · you would end with', fpj_a_next_m: 'At the end of {m} you would have', fpj_a_past: 'At the end of {m} you had', fpj_a_plan: 'your plan said {v}', fpj_a_in_less: '{n} came in {v} short', fpj_a_in_more: '{n} came in {v} higher', fpj_a_out_more: '{n} cost {v} more', fpj_a_out_less: '{n} cost {v} less', fpj_a_in_line: 'You planned {a} and got {b}', fpj_a_out_line: 'You planned {a} and it was {b}', fpj_a_pending: 'Not confirmed: {list}', fpj_a_pending_d: 'Their day has passed. Mark them in My month so the figure is right.', fpj_a_part_over: '{n}: over by {v}', fpj_a_part_ok: '{n}, on track', fpj_a_part_line: '{a} of {b} so far', fpj_a_daily: 'You can still spend {v} a day', fpj_a_daily_d: 'Without touching what is already committed.', fpj_a_how: 'How this fills up', fpj_a_s1: 'You make your plan', fpj_a_s1_d: 'Add › Plan.', fpj_a_s2: 'You note what happens', fpj_a_s2_d: 'Or confirm what arrived.', fpj_a_s3: 'Here I tell you what changed', fpj_a_s3_d: 'What came in higher or lower, and how each part is going.', fpj_new_in: 'New income', fpj_edit_in: 'Edit income', fpj_new_out: 'New expense', fpj_edit_out: 'Edit expense', fpj_concept_l: 'Concept', fpj_concept_new: '＋ Add new', fpj_concept_name: 'Name of the concept', fpj_c_nomina: 'Salary', fpj_c_invret: 'Investment', fpj_c_apoyo: 'Welfare grant', fpj_c_rentin: 'Rent I collect', fpj_part_l: 'Part of the split', fpj_what: 'What is it?', fpj_what_ph: 'E.g. Rent', fpj_amt_in: 'How much arrives each time?', fpj_amt_out: 'How much is it each time?', fpj_always: 'Is it always the same?', fpj_q_week: 'Week', fpj_q_biweek: '14 days', fpj_q_fortnight: 'Twice a month', fpj_q_month: 'Month', fpj_q_bimonth: '2 months', fpj_q_once: 'Once', fpj_q_next: 'When is the next one?', fpj_q_this: 'This month', fpj_q_after: 'Next month', fpj_fill_aria: 'How to fill it in', fpj_step_n: '{n} of {t}', fpj_step_change: 'Change', fpj_days_other: 'Other days', fpj_name_add: '＋ Give it a name', fpj_part_ask: 'Which part?', fpj_need_every: 'Choose how often.', fpj_need_per: 'Choose what the amount you type is.', fpj_need_type: 'Choose whether it is always the same.', fpj_need_how_in: 'Choose how you receive it.', fpj_need_how_out: 'Choose what you pay it with.', fpj_need_days: 'Tap the day.', fpj_need_first: 'Choose when the next one is.', fpj_fill_fast: 'Step by step', fpj_fill_steps: 'Regular', fpj_fs_what_in: 'Concept', fpj_fs_what_out: 'What for', fpj_fs_every_in: 'You are paid', fpj_fs_every_out: 'It is paid', fpj_fe_week: 'Every week', fpj_fe_biweek: 'Every 14 days', fpj_fe_fortnight: 'Every half month', fpj_fe_month: 'Every month', fpj_fe_bimonth: 'Every 2 months', fpj_fe_once: 'Just once', fpj_fs_amt_once_in: 'You get', fpj_fs_amt_once_out: 'You pay', fpj_fs_type_all: 'Type the whole month instead', fpj_fs_type_each: 'Type each payment instead', fpj_fs_l_day: 'Which day', fpj_fs_l_days: 'Which days', fpj_fs_l_from: 'From when', fpj_fs_l_date: 'Which date', fpj_fs_q_day: 'Which day?', fpj_fs_q_days: 'Which days?', fpj_fs_q_from: 'When is one payday?', fpj_fs_q_date: 'Which date?', fpj_fs_lastday: 'Last day', fpj_fs_type: 'The amount', fpj_fs_first: 'The next one', fpj_fs_name: 'Name', fpj_fs_new: '＋ Add new', fpj_fs_next: 'Continue', fpj_fs_total: 'In {m}', fpj_fs_nextpay: 'Next payment', fpj_fs_saved: 'Saved', fpj_fs_month_in: 'What comes in in {m}', fpj_fs_month_out: 'What goes out in {m}', fpj_fs_newest: 'What is new is highlighted.', fpj_fs_ok: 'Done', fpj_fs_again_in: 'Add another income', fpj_fs_again_out: 'Add another expense', fpj_fs_p1: '1 and 16', fpj_fs_p2: '10 and 25', fpj_fs_p3: '15 and last', m_fin_pj_fill: 'Switches between step by step and regular filling.', m_fin_pj_fill_e: '“Step by step” shows one question at a time.', m_fin_pj_fs_open: 'Lets you give it your own name.', m_fin_pj_fs_open_e: 'Calling it “Shop rent”.', m_fin_pj_redo: 'Changes something you had already chosen.', m_fin_pj_redo_e: 'Tap “You are paid” and choose “Every month”.', m_fin_pj_other: 'Shows the calendar so you can tap your two days.', m_fin_pj_other_e: 'You are paid on the 5th and the 20th.', m_fin_pj_fs_set: 'Picks that choice.', m_fin_pj_fs_set_e: 'Every half month.', m_fin_pj_fs_per: 'Switches between each payment and the whole month.', m_fin_pj_fs_per_e: 'When you know your monthly pay.', m_fin_pj_fs_done: 'Finishes and goes back to your plan.', m_fin_pj_fs_done_e: 'It is already saved.', m_fin_pj_fs_again: 'Starts another one.', m_fin_pj_fs_again_e: 'A second income for the month.', fpj_lock_t: 'First, your plan', fpj_lock_b: 'So your numbers come out right, add what comes in and what goes out every month. Everything opens when you finish.', fpj_lock_in: 'Your income', fpj_lock_out: 'Your expenses', fpj_lock_ok: 'Confirm that it is complete', fpj_lock_go: 'Complete my plan', fpj_lock_aria: 'locked', fpj_lock_sheet: 'Complete your plan first.', fpj_ready_q: 'Is it complete?', fpj_ready_h: 'Check that all your income and expenses are there. Confirming it opens all of Finances.', fpj_ready_need_in: 'You still need to add your income.', fpj_ready_need_out: 'You still need to add your expenses.', fpj_ready_go_in: 'Add income', fpj_ready_go_out: 'Add expenses', fpj_ready_yes: 'My plan is complete', fpj_ready_done: 'Done. You can now use all of Finances.', fpj_also_q: 'Do you pay a card, a debt or a savings circle?', fpj_also_card: 'Card', e_PJ_INCOMPLETE: 'Add at least one income and one expense first.', m_fin_pj_ready: 'Confirms your plan is complete and opens the rest of Finances.', m_fin_pj_ready_e: 'You already added your pay and your monthly expenses.', m_fin_plan_go: 'Takes you to finish your plan.', m_fin_plan_go_e: 'When you still need to add an expense.', fpj_all_set: 'All assigned ✓', fpj_left_n: '{m}% left', fpj_over_n: '{m}% over', fpj_keep_next: 'Looks good, continue', fpj_save_go: 'Save and continue', fpj_miss_btn: '{m}% missing', fpj_extra_btn: '{m}% too much', fpj_rest_here: 'Put the {m}% here', fpj_detail: 'Details', fpj_less1: 'Remove 1%', fpj_more1: 'Add 1%', m_fin_pj_nudge: 'Raises or lowers this part by 1.', m_fin_pj_nudge_e: 'From 15% it goes to 16%.', m_fin_pj_rest: 'Puts what is missing to reach 100% into this part.', m_fin_pj_rest_e: '5% is missing: it is added here.', m_fin_pj_detail: 'Opens the name and categories of this part.', m_fin_pj_detail_e: 'To add a category under Leisure.', fpj_more_opts: 'More options', fpj_saved_in: 'Income saved.', fpj_saved_out: 'Expense saved.', fpj_save_in: 'Save income', fpj_save_out: 'Save expense', fpj_f_bimonth: 'Every 2 months', fpj_s_bimonth: 'Every 2 months, on day {d}', fpj_d_need: 'Basic needs', fpj_d_save: 'Savings', fpj_d_dev: 'Personal growth', fpj_d_want: 'Leisure', fpj_d_invest: 'Investment', fpj_d_give: 'Giving', fpj_d_care: 'Personal care', m_fin_pj_go: 'Opens that part of your plan.', m_fin_pj_go_e: '“My month” is your summary; open Income, Split or Expenses to change them.', m_fin_pj_part: 'Opens or closes that part of the split.', m_fin_pj_part_e: 'You change its percentage or see its expenses.', m_fin_pj_new_in: 'Adds something that comes in.', m_fin_pj_new_in_e: 'Your salary, twice a month.', m_fin_pj_new_out: 'Adds an expense to your plan.', m_fin_pj_new_out_e: 'The rent, on day 1.', m_fin_pj_full: 'Opens every option: who pays, weekends, from and until.', m_fin_pj_full_e: 'A payment shared with another person.', m_fin_pj_got: 'Notes that it arrived in full.', m_fin_pj_got_e: 'Your salary arrived as usual.', m_fin_pj_got_other: 'To say how much really arrived.', m_fin_pj_got_other_e: 'You missed a day and got $600 less.', m_fin_pj_got_cancel: 'Closes without noting.', m_fin_pj_got_cancel_e: 'It has not arrived yet.', m_fin_pj_plan: 'Takes you to your plan to see or change it.', m_fin_pj_plan_e: 'Add › Plan.', m_fin_mode: 'Opens your plan: what comes in, how you split it, your expenses and your month.', m_fin_mode_e: 'Your salary and rent go here; today’s coffee, in “Expense”.', fpj_cl_t_serv: 'Utilities', fpj_cl_t_food: 'Food', fpj_cl_t_super: 'Groceries', fpj_cl_t_trans: 'Transport', fpj_cl_t_fuel: 'Fuel', fpj_cl_t_laundry: 'Laundry', fpj_cl_t_phone: 'Phone and internet', fpj_cl_t_emerg: 'Medical emergency', fpj_cl_t_house: 'Home', fpj_cl_t_car: 'Vehicle', fpj_cl_t_trip: 'Travel', fpj_cl_t_edu: 'Education', fpj_cl_t_books: 'Books', fpj_cl_t_body: 'Physical training', fpj_cl_t_skills: 'Personal skills', fpj_cl_t_tools: 'Work tools', fpj_cl_t_ent: 'Entertainment', fpj_cl_t_vac: 'Trips and holidays', fpj_cl_t_events: 'Events and concerts', fpj_cl_t_activ: 'Recreational activities', fpj_cl_t_hobby: 'Hobbies', fpj_cl_t_subsent: 'Entertainment subscriptions', fpj_cl_t_date: 'Date nights', fpj_cl_t_social: 'Social gatherings', fpj_cl_t_gastro: 'Dining experiences', fpj_cl_t_party: 'Celebrations', fpj_cl_t_culture: 'Cultural activities', fpj_cl_t_shop: 'Leisure shopping', fpj_cl_t_ownbiz: 'Own businesses', fpj_cl_t_thirdbiz: 'Other people’s businesses', fpj_cl_t_fininv: 'Financial investments', fpj_cl_t_tips: 'Tips', fpj_cl_t_help: 'Helping others', fpj_cl_t_charity: 'Charity', fpj_cl_t_face: 'Face care', fpj_cl_t_bodyc: 'Body care', fpj_cl_t_hair: 'Hair care', fpj_cl_t_beauty: 'Beauty salon', fpj_cl_t_makeup: 'Makeup', fpj_cl_t_dress: 'Clothes and shoes', fpj_cl_t_acc: 'Accessories', fpj_cl_t_perf: 'Perfume', fpj_cl_t_wellf: 'Physical well-being', fpj_cl_t_welle: 'Emotional well-being', fpj_cl_t_aesth: 'Aesthetic treatments',
        fpj_ty_partial: 'Partial', fpj_f_quarter: 'Every 3 months', fpj_f_half: 'Every 6 months', fpj_s_quarter: 'Every 3 months, day {d}', fpj_s_half: 'Every 6 months, day {d}', fpj_fe_quarter: 'Every 3 months', fpj_fe_half: 'Every 6 months', fpj_fe_year: 'Every year', fpj_q_quarter: '3 months', fpj_q_half: '6 months', fpj_q_year: 'Year', fpj_wz_each_quarter: '{v} every 3 months', fpj_wz_each_half: '{v} every 6 months', fpj_wz_each_year: '{v} a year', fpj_wz_live_quarter: '1 payment every 3 months', fpj_wz_live_half: '1 payment every 6 months', fpj_wz_live_year: '1 payment a year', fpj_wz_tap_next_in: 'Tap the day of your next payment', fpj_wz_tap_next_out: 'Tap the day of the next payment', fpj_tyq_in: 'What kind of income is it?', fpj_tyq_out: 'What kind of expense is it?', fpj_tyl: 'Kind', fpj_tys_fixed: 'Always the same', fpj_tys_variable: 'Changes each time', fpj_tys_partial_out: 'Savings circle, car', fpj_tys_partial_in: 'For a while', fpj_tys_occasional: 'Once in a while', fpj_tys_once: 'Just one time', fpj_end_q: 'Does it have an end date?', fpj_end_no: 'No, it keeps going', fpj_end_yes: 'Yes, it ends', fpj_end_count_in: 'How many payments are still to come?', fpj_end_count_out: 'How many payments are left?', fpj_end_month: 'Which month does it end?', fpj_mcal_pick: 'Tap the month of the last payment', fpj_mcal_now: 'Ends this month', fpj_mcal_sum1: '{m} · in 1 month', fpj_mcal_sum: '{m} · in {n} months', fpj_end_ph: 'E.g. 8', fpj_end_bymonth: 'I’d rather pick the month', fpj_end_bycount: 'I’d rather say how many payments', fpj_end_l: 'Ends', fpj_end_l_partial: 'Left to go', fpj_end_n: '{n} payments', fpj_end_1: '1 payment', fpj_fs_ends_out: 'You finish paying in {m}', fpj_fs_ends_in: 'It keeps arriving until {m}', fpj_fs_apart: 'So it does not hurt: set aside {v} a month', fpj_need_count: 'Say how many payments are left.', fpj_need_class: 'Pick the class.', fpj_class_pick: 'Pick a class', fpj_need_endmonth: 'Pick the month.', fpj_need_end: 'Say whether it has an end date.', fpj_need_kind: 'Pick the kind.', fpj_need_scope: 'Say how the amount changes and from which payment.', e_PJ_END: 'Say when it ends.', e_PJ_DONE: 'That payment is already noted. Pick the next one.', fpj_amtq_in_fixed: 'How much do you get each time?', fpj_amtq_in_variable: 'About how much each time?', fpj_amtq_in_occasional: 'About how much will it be?', fpj_amtq_in_once: 'How much do you get?', fpj_amtq_out_fixed: 'How much is each payment?', fpj_amtq_out_variable: 'About how much is each payment?', fpj_amtq_out_occasional: 'About how much?', fpj_amtq_out_once: 'How much is it?', fpj_aml_each_in: 'Each time', fpj_aml_each_out: 'Each payment', fpj_aml_calc: 'Estimate', fpj_aml_once_in: 'You get', fpj_aml_once_out: 'You pay', fpj_scope_q: 'How does it change?', fpj_scope_once: 'Just this once', fpj_scope_forward: 'It stays like this', fpj_scope_l: 'Change', fpj_sfrom_q_once: 'Which payment changes?', fpj_sfrom_q_forward: 'Starting with which payment?', fpj_sfrom_l_once: 'Payment of', fpj_sfrom_l_forward: 'Starting', fpj_dq_once: 'Which day is it?', fpj_dq_occasional_in: 'When do you expect it?', fpj_dq_occasional_out: 'When do you expect it?', fpj_dq_next_in: 'When does the next one arrive?', fpj_dq_next_out: 'When is the next one?', fpj_dl_next: 'Next one', fpj_dl_date: 'Date', fpj_save_changes: 'Save changes', fpj_saved_changes: 'Changes saved.', fpj_del_in: 'Delete this income', fpj_del_out: 'Delete this expense', fpj_edit_mark: 'Edit', fpj_togo: '{n} to go', fpj_togo1: '1 to go', fpj_ended: 'finished', fpj_n_pays: '{n} payments', fpj_fo_q: 'Where does it go?', fpj_fo_h: 'What repeats, you enter just once.', fpj_fo_phone: 'Phone', fpj_out_empty: 'No expenses here yet.', fpj_h_goes: 'In {m} you will pay out', fpj_h_goes_past: 'In {m} you paid out', fpj_h_left_v: 'You have {v} left from your {m} income', fpj_h_miss_v: 'Your {m} income is short by {v}', fpj_h_left_v_past: 'You had {v} left from your {m} income', fpj_h_miss_v_past: 'Your {m} income was short by {v}', fpj_parts_open: 'How each part is going', fpj_goes_in: 'Counts in {p}', fpj_reg: 'Records', fpj_reg_due: '{n} to confirm', fpj_reg_list: 'List', fpj_reg_cards: 'Cards', fpj_reg_viewaria: 'How to see them', fpj_reg_dir_aria: 'Which records to show', fpj_reg_dir_all: 'All', fpj_reg_dir_in: 'Income', fpj_reg_dir_out: 'Expenses', fpj_reg_filters: 'Filters', fpj_reg_q: 'Search', fpj_reg_q_ph: 'Search name or amount', fpj_reg_g_type: 'Type', fpj_reg_g_state: 'Status', fpj_reg_g_acc: 'How', fpj_reg_g_cls: 'Class', fpj_reg_g_who: 'Who', fpj_reg_st_due: 'To confirm', fpj_reg_st_next: 'Coming', fpj_reg_st_done: 'Confirmed', fpj_reg_st_skip: 'Not this month', fpj_reg_both: 'Both', fpj_reg_clear: 'Clear filters', fpj_reg_sum: '{n} of {t}', fpj_reg_none: 'Nothing with those filters.', fpj_reg_ask: 'Arrived?', fpj_fab: 'Edit records', fpj_fab_q: 'What do you want to do?', fpj_fab_new_in: 'Add income', fpj_fab_new_out: 'Add expense', fpj_fab_ed_in: 'Edit income', fpj_fab_ed_out: 'Edit expense', fpj_fab_which_in: 'Which income do you want to edit?', fpj_fab_which_out: 'Which expense do you want to edit?', fpj_fab_back: 'Back', m_fin_pj_reg: 'Collapses or opens your records.', m_fin_pj_reg_e: 'Close them to see only the calendar.', m_fin_pj_regview: 'Switches between list and cards.', m_fin_pj_regview_e: 'The whole month fits as a list.', m_fin_pj_regdir: 'Shows everything, only income or only expenses.', m_fin_pj_regdir_e: 'Only what comes in.', m_fin_pj_regmore: 'Opens or closes search and filters.', m_fin_pj_regmore_e: 'Only variable ones, or search “rent”.', m_fin_pj_regf: 'Filters by that; tap again to remove it.', m_fin_pj_regf_e: 'To confirm.', m_fin_pj_regclear: 'Removes every filter.', m_fin_pj_regclear_e: 'You see the whole month again.', m_fin_pj_esheet_close: 'Closes this sheet and leaves the detail as it was.', m_fin_pj_esheet_close_e: 'You opened “Which days” and do not want to change them.', m_fin_pj_fab: 'Adds or edits an income or an expense.', m_fin_pj_fab_e: 'Change how much your rent is.', m_fin_pj_regpick: 'Pick which one to edit.', m_fin_pj_regpick_e: 'Your salary.', fpj_both_in: 'In', fpj_both_out: 'Out', fpj_both_a_in: '{v} in', fpj_both_a_out: '{v} out', fpj_both_aria: 'What comes in and goes out in {m}', fpj_newpart_q: 'Which part does it go in?', fpj_list_back: 'Back to the list', m_fin_pj_first_out: 'Starts an expense with “what” already picked.', m_fin_pj_first_out_e: 'Tap Utilities and go on with the power bill.', m_fin_pj_parts: 'Opens or closes what you have spent in each part of your split.', m_fin_pj_parts_e: 'You see whether Treats went over.',
    },
};

window.MiProj = function MiProj(K) {
    const { S, T, esc, H, F } = K;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const P = {};
    const leave = () => Object.assign(P, P.adj ? { month: K.curMonth() } : {}, { row: '', amtKey: '', opening: null, form: null, cfg: null, tanda: null, tev: null, error: '', busy: false, ask: null, partOpen: '', showParts: false, fresh: null, calDay: null, adj: null, move: null, accKey: '', flt: noFilter() });
    const startAdjust = (month) => { Object.assign(P, { adj: { month, row: '', amount: '', error: '' }, month, row: '', fresh: null, calDay: null, move: null }); }; // «Ajustar» desde el Inicio
    const reset = () => { leave(); Object.assign(P, { month: K.curMonth(), view: 'mine', acc: 'debit', drafts: {}, step: '', base: 0, cmp: { mode: 'months', month: '', real: '' } }); };
    reset();

    const money = (c) => K.money(c);
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const fmt = (date, opts) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Intl.DateTimeFormat(H.locale(), { timeZone: 'UTC', ...opts }).format(Date.UTC(+m[1], +m[2] - 1, +m[3])) : ''; };
    const weekday = (i) => fmt(`2027-01-${String(3 + i).padStart(2, '0')}`, { weekday: 'long' }); // el 3 de enero de 2027 es domingo
    const monthWord = (i) => fmt(`2027-${String(i).padStart(2, '0')}-01`, { month: 'short' }).replace(/\./g, '');
    const dayText = (d) => cap(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''));
    const shortDay = (d) => fmt(d, { day: 'numeric', month: 'short' }).replace(/\./g, '');
    const projUrl = (month) => `/fin/proj?month=${month}&today=${K.localDate()}`;
    const data = (month) => K.dget('proj', month || K.curMonth());
    const fieldInput = (id, ff, label, value, extra, hint) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><input id="${id}" type="text" data-ff="${ff}" autocomplete="off" value="${esc(value)}" ${extra || ''}>${hint ? `<span class="mi-muted">${esc(hint)}</span>` : ''}</div>`;
    const dateInput = (id, ff, label, value, extra) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><input id="${id}" type="date" data-ff="${ff}" value="${esc(value)}" ${extra || ''}></div>`;
    const select = (id, ff, label, options, value) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><select id="${id}" data-ff="${ff}">${options.map(([v, text]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
    const chips = (act, k, list, current, aria) => `<div class="fin-chiprow" role="group" aria-label="${esc(aria)}" data-keepx="pj-${k}">${list.map(([v, text]) => `<button type="button" data-act="${act}" data-k="${k}" data-value="${esc(v)}" aria-pressed="${String(current) === String(v)}">${esc(text)}</button>`).join('')}</div>`;
    const err = (text) => (text ? `<p class="mi-err" role="alert">${esc(text)}</p>` : '');
    const inc = (n) => `<span class="fpj-inc">${esc(n)}</span>`;

    // ---- nombres de clasificaciones y partes ----
    const distName = (d) => (d ? d.name || (d.tpl ? T(`fpj_d_${d.id}`) : BASES.includes(d.id) ? T(`f_split_${d.id}`) : T('fpj_new_dist')) : T('fpj_noclass'));
    const className = (c) => (c ? c.name || T(`fpj_cl_${c.key}`) : T('fpj_class_none'));

    // ============ ANOTAR ============
    const has = (tab) => TABS.includes(tab);
    const tabs = () => TABS.map((id) => [id, `fpj_t_${id}`]);
    function addView(tab) {
        if (K.offline()) return `<p class="mi-note" role="status">${esc(T('f_d_offline'))}</p>`;
        if (ITEM_KINDS.includes(tab)) return itemTab(tab);
        if (tab === 'card') return cardTab();
        return tandaTab();
    }
    // Me prestaron · Presté · Inversión · Deuda: el mismo formulario y los mismos datos de «Mi perfil»
    function itemTab(kind) {
        if (!F.itemForm || !F.itemForm.inline || F.itemForm.kind !== kind) { F.itemForm = P.drafts[kind] || { ...K.blankItemForm(kind), inline: true }; P.drafts[kind] = F.itemForm; }
        const items = K.dget('items', 'all'); const n = items ? items.items.filter((it) => it.kind === kind).length : 0;
        return `<p class="mi-muted" style="margin:0">${esc(T(`fpj_i_${kind}`))}</p>${K.itemFormHtml()}${n ? `<div class="fin-also"><button type="button" class="fc-link" data-act="fin-pf" data-value="${PART_OF[kind]}">${esc(T('fpj_saw', { n }))} ›</button></div>` : ''}`;
    }
    function cardTab() {
        const d = K.dget('cards', K.localDate());
        if (!d) return K.waiting('cards', K.localDate());
        const list = d.cards.map((c) => `<section class="mi-card fpj-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(K.MORE ? K.MORE.cardTitle(c) : c.name)}</b><span>${esc(T('fcd_dates', { c: c.cutDay, p: c.payDay }))}</span></div><span class="fin-amt">${esc(T('fpj_c_owe', { v: money(c.owedCents) }))}</span></div>
            <div class="fpj-acts"><button type="button" class="mi-btn small" data-act="fin-pj-card-buy" data-id="${c.id}">${esc(T('fpj_c_buy'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-card-open" data-id="${c.id}">${esc(T('fpj_c_pay'))}</button></div></section>`).join('');
        const form = F.cardForm && K.MORE ? K.MORE.cardForm(K.moreCtx(), F.cardForm) : `<button type="button" class="mi-btn fin-mid" data-act="fin-pj-card-new">${esc(T('fpj_c_new'))}</button>`;
        return `${list}${form}<p class="mi-muted" style="margin:0">${esc(T('fcd_privacy'))}</p>`;
    }
    // ---- tandas ----
    const blankTanda = () => ({ name: '', amount: '', freq: 'fortnight', turns: '10', myTurn: '1', start: K.localDate(), error: '', busy: false });
    function tandaTab() {
        const d = K.dget('tandas', 'all');
        if (!d) return K.waiting('tandas', 'all');
        if (!d.tandas.length && !P.tanda) P.tanda = blankTanda();
        const list = d.tandas.map(tandaCard).join('');
        const form = P.tanda ? tandaForm(d.tandas.length) : `<button type="button" class="mi-btn fin-mid" data-act="fin-pj-t-new">${esc(T('fpj_ta_new'))}</button>`;
        return `<p class="mi-muted" style="margin:0">${esc(T('fpj_ta_intro'))}</p>${list}${form}`;
    }
    function tandaCard(t) {
        const pct = t.turns ? Math.round(t.paidCount / t.turns * 100) : 0;
        const ev = P.tev && P.tev.id === t.id ? P.tev : null;
        const sub = `${T('fpj_ta_line', { v: money(t.amountCents), every: T(`fpj_every_${t.freq}`), n: t.turns })}`;
        const mine = t.gotCents ? T('fpj_ta_got', { v: money(t.gotCents) }) : T('fpj_ta_myturn', { v: money(t.potCents), n: t.myTurn, d: shortDay(t.myDate) });
        const evForm = ev ? `<form class="fin-panel" id="mi-fin-pj-tev-form" novalidate><b>${esc(ev.kind === 'get' ? T('fpj_ta_get_h', { v: money(t.potCents) }) : T('fpj_ta_put_h', { n: ev.turn, v: money(t.amountCents) }))}</b><p class="fin-lbl">${esc(T(ev.kind === 'get' ? 'fpj_ta_to' : 'fpj_ta_from'))}</p>${chips('fin-pj-t-acc', 'tacc', [['cash', K.accName('cash')], ['debit', K.accName('debit')]], ev.account, T('fpj_ta_from'))}${dateInput('mi-fin-pj-tev-date', 'pjTevDate', T('fpj_ta_date'), ev.date, `max="${K.localDate()}"`)}${err(ev.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small" ${ev.busy ? 'disabled' : ''}>${esc(T(ev.busy ? 'f_saving' : 'f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-t-ev-cancel">${esc(T('cancel'))}</button></div></form>` : '';
        const acts = ev || K.paused() ? '' : `<div class="fpj-acts">${t.next ? `<button type="button" class="mi-btn small" data-act="fin-pj-t-put" data-id="${t.id}">${esc(T('fpj_ta_put'))}</button>` : ''}${t.gotCents ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-pj-t-get" data-id="${t.id}">${esc(T('fpj_ta_get'))}</button>`}<button type="button" class="fc-link fpj-auto" data-act="fin-pj-t-del-ask" data-id="${t.id}">${esc(T('fpj_ta_del'))}</button></div>`;
        return `<section class="mi-card fpj-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(t.name)}</b><span>${esc(sub)}</span></div>${t.closed ? `<em class="fin-tag in">${esc(T('fpj_ta_over'))}</em>` : ''}</div>
            <p class="fpj-small">${esc(mine)}</p><div class="fin-bar" role="presentation"><i style="width:${pct}%"></i></div><p class="fpj-small">${esc(T('fpj_ta_done', { a: t.paidCount, n: t.turns }))}${t.next ? ` · ${esc(T('fpj_ta_next', { d: shortDay(t.next.date) }))}` : ''}</p>${evForm}${acts}</section>`;
    }
    function tandaForm(have) {
        const f = P.tanda;
        return `<form class="mi-card" id="mi-fin-pj-tanda-form" novalidate>${fieldInput('mi-fin-pj-t-name', 'pjTName', T('fpj_ta_name'), f.name, 'maxlength="40"')}${fieldInput('mi-fin-pj-t-amount', 'pjTAmount', T('fpj_ta_amount'), f.amount, 'class="fin-big" inputmode="decimal" data-money placeholder="$0" maxlength="20"')}
            <p class="fin-lbl">${esc(T('fpj_ta_every'))}</p>${chips('fin-pj-t-chip', 'tfreq', ['week', 'fortnight', 'month'].map((v) => [v, T(`fpj_ta_${v}`)]), f.freq, T('fpj_ta_every'))}
            <div class="fpj-two">${fieldInput('mi-fin-pj-t-turns', 'pjTTurns', T('fpj_ta_turns'), f.turns, 'inputmode="numeric" maxlength="2"')}${fieldInput('mi-fin-pj-t-mine', 'pjTMine', T('fpj_ta_mine'), f.myTurn, 'inputmode="numeric" maxlength="2"')}</div>${dateInput('mi-fin-pj-t-start', 'pjTStart', T('fpj_ta_start'), f.start)}${err(f.error)}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'fpj_ta_save'))}</button>${have ? `<button type="button" class="fc-link" data-act="fin-pj-t-cancel">${esc(T('cancel'))}</button>` : ''}</form>`;
    }

    // ============ ANOTAR › PROYECCIÓN (Daniel, 2026-12-29: primero el plan, todo junto) ============
    // Tres pasos (1 Ingresos · 2 Reparto · 3 Egresos) y «Mi mes», que es el resultado. Después, con lo que se anota, Análisis va diciendo qué está pasando.
    const STEPS = ['in', 'split', 'out', 'mine'];
    const formOpen = () => !!P.form || !!P.adj;
    const setStep = (s) => { P.step = STEPS.includes(s) ? s : ''; P.ask = null; };
    const sumOf = (list) => list.reduce((n, e) => n + e.mineCents, 0);
    // ---- el mes: un botoncito con el selector del teléfono (Daniel, 2026-12-29: las flechas grandes no le convencían) ----
    // «Enero validado · Cambiar» va en el mismo renglón que el mes (Daniel, 2026-12-30: «para no desperdiciar espacios»)
    const validated = (d) => { const n = d && d.next; return !!(n && !K.paused() && d.items.length && (P.month === K.curMonth() || P.month === n.month) && n.validatedAt); };
    // el mes se escoge en una hoja nuestra: el desplegable lo dibujaba el iPhone y no se podía cambiar (Daniel, 2026-12-30)
    const short3 = (month) => cap(K.monthName(month)).slice(0, 3);
    const monthChip = (d, row) => {
        const ok = !!row && validated(d);
        const label = ok ? `${short3(P.month)} ${P.month.slice(0, 4)}` : cap(K.monthLabel(P.month));
        const state = ok
            ? `<span class="fpj-okline"><span class="fpj-state ok">✓ ${esc(d.next.month === P.month ? T('fpj_v_done') : T('fpj_v_short_ok', { m: cap(K.monthName(d.next.month)) }))}</span><button type="button" class="fpj-chg" data-act="fin-pj-adjust">${esc(T('fpj_v_change'))}</button></span>`
            : d && d.validatedAt ? `<span class="fpj-state ok">✓ ${esc(T('fpj_v_done'))}</span>` : d && d.next && !d.next.validatedAt && d.next.month === P.month ? `<span class="fpj-state due">${esc(T('fpj_v_due'))}</span>` : '';
        return `<div class="fpj-monthbar${ok ? ' split' : ''}"><button type="button" class="fpj-msel" data-act="fin-pj-month" aria-haspopup="dialog" aria-label="${esc(`${T('fpj_month_aria')}: ${cap(K.monthLabel(P.month))}`)}">${esc(label)}</button>${state}</div>`;
    };
    const monthWordOf = (month) => K.monthName(month);
    const sumLine = (label, cents, cls, big) => `<p class="fpj-vline${big ? ' big' : ''}"><span>${esc(label)}</span><strong class="${cls || ''}">${esc(money(cents))}</strong></p>`;
    // ---- los últimos 3 días del mes: «¿enero queda igual?» ----
    function validCard(d) {
        const n = d.next;
        if (!n || K.paused() || !d.items.length || (P.month !== K.curMonth() && P.month !== n.month)) return '';
        const m = monthWordOf(n.month);
        if (n.validatedAt) return ''; // ya validado: va junto al mes (monthChip)
        const left = n.inCents - n.outCents;
        return `<section class="fpj-valid"><span class="fpj-days">${esc(n.daysLeft === 1 ? T('fpj_v_last') : T('fpj_v_days', { n: n.daysLeft }))}</span><p class="fpj-vq">${esc(T('fpj_v_q', { m: cap(m) }))}</p>
            <div>${sumLine(T('fpj_v_in'), n.inCents, 'fpj-inc')}${sumLine(T('fpj_v_out'), n.outCents, 'fpj-exp')}${sumLine(T(left < 0 ? 'fpj_v_short' : 'fpj_v_left'), Math.abs(left), left < 0 ? 'fpj-neg' : '', true)}</div>
            <div class="fpj-two">${bigBtn('fin-pj-valid', T('fpj_v_yes'))}${bigBtn('fin-pj-adjust', T('fpj_v_adjust'), '', true)}</div></section><p class="fpj-small fpj-mid">${esc(T('fpj_v_note'))}</p>`;
    }
    // ---- al empezar: sin mes ni párrafo, escoges y arrancas ----
    function firstCard() {
        if (K.paused()) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_in_empty'))}</p></section>`;
        const tile = (key, icon, label) => `<button type="button" class="fpj-tile" data-act="fin-pj-first" data-value="${key}">${ic(icon)}<span>${esc(label)}</span></button>`;
        return `<section class="fpj-calcard fpj-tone in fpj-first"><p class="fpj-vq">${esc(T('fpj_first_q'))}</p><p class="fpj-small fpj-mid">${esc(T('fpj_first_h'))}</p>
            <div class="fpj-tiles two">${['nomina', 'invret', 'apoyo'].map((k) => tile(k, WZ_IC[k], T(`fpj_c_${k}`))).join('')}${tile('', '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>', T('fpj_first_other'))}</div></section>`;
    }
    // «3 Egresos» vacío: una sola pregunta, como en Ingresos (Daniel, 2026-12-30)
    function firstOut(d) {
        if (K.paused()) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_out_empty'))}</p></section>`;
        const out = d.config.classes.filter((c) => c.dir === 'out');
        const usual = ['t_serv', 't_food', 't_super', 't_trans', 't_phone'].map((id) => out.find((c) => c.id === id)).filter(Boolean);
        const list = usual.length >= 3 ? usual : out.slice(0, 5);
        const tile = (value, icon, label) => `<button type="button" class="fpj-tile" data-act="fin-pj-first-out" data-value="${esc(value)}">${icon}<span>${esc(label)}</span></button>`;
        return `<section class="fpj-calcard fpj-tone out fpj-first"><p class="fpj-vq">${esc(T('fpj_fo_q'))}</p><p class="fpj-small fpj-mid">${esc(T('fpj_fo_h'))}</p>
            <div class="fpj-tiles two">${list.map((c) => tile(c.id, classIcon(c), c.id === 't_phone' && !c.name ? T('fpj_fo_phone') : className(c))).join('')}${tile('', ic('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>'), T('fpj_wz_other'))}</div></section>`;
    }
    // ---- ajustar solo ese mes ----
    const groupMonth = (entries) => {
        const map = new Map();
        for (const e of entries) {
            const key = `${e.src}:${e.id}`;
            const g = map.get(key) || { key, src: e.src, id: e.id, name: e.name || T(`fpj_from_${e.src}`), dir: e.dir, cents: 0, each: e.amountCents, n: 0, live: 0 };
            g.n += 1; if (!e.skipped) { g.cents += e.mineCents; g.live += 1; }
            map.set(key, g);
        }
        return Array.from(map.values());
    };
    const nameKey = (x) => `${x.dir}|${x.name.trim().toLowerCase()}`;
    function adjView() {
        const month = P.adj.month; const m = monthWordOf(month);
        const head = K.backRow('fin-pj-adj-close', T('back'), T('fpj_adj_title', { m }));
        const d = data(month); const before = K.dget('pjp', K.curMonth());
        if (!d || !before) return head + K.waiting(d ? 'pjp' : 'proj', d ? K.curMonth() : month);
        const was = new Map();
        for (const g of groupMonth(before.entries)) was.set(nameKey(g), (was.get(nameKey(g)) || 0) + g.cents);
        const rows = groupMonth(d.entries).sort((a, b) => (a.dir === b.dir ? b.cents - a.cents : a.dir === 'in' ? -1 : 1));
        const html = rows.map((g) => {
            const it = g.src === 'item' ? d.items.find((x) => x.id === g.id) : null;
            const off = !g.live; const old = was.get(nameKey(g));
            const once = it && it.freq === 'once';
            const changed = !off && old !== undefined && old !== g.cents;
            const sub = off ? T('fpj_adj_skipped', { m }) : once ? '' : old === undefined ? T('fpj_adj_new') : changed ? T('fpj_adj_before', { v: money(old) }) : T('fpj_adj_same');
            const open = P.adj.row === g.key;
            const tag = once ? `<em class="fpj-new">${esc(T('fpj_adj_once', { m }))}</em>` : '';
            const inner = `<span class="fpj-main"><b>${esc(g.name)}${tag}</b><small>${esc(sub || T('fpj_adj_new'))}</small></span><span class="fpj-amt"><strong class="${g.dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${esc(money(g.cents))}</strong></span>`;
            const line = it ? `<button type="button" class="fpj-li${off ? ' off' : ''}${changed || once ? ' chg' : ''}" data-act="fin-pj-adj-row" data-value="${esc(g.key)}" aria-expanded="${open}">${inner}</button>` : `<div class="fpj-li${off ? ' off' : ''}">${inner}</div>`;
            const edit = open && it ? `<form class="fin-panel" id="mi-fin-pj-adj-form" novalidate>${off ? '' : fieldInput('mi-fin-pj-adj', 'pjAdjAmt', g.n > 1 ? T('fpj_adj_each', { n: g.n, m }) : T('fpj_adj_amount', { m }), P.adj.amount, 'inputmode="decimal" data-money maxlength="20"')}${err(P.adj.error)}<div class="fpj-acts">${off ? '' : `<button type="submit" class="mi-btn small">${esc(T('f_save'))}</button>`}<button type="button" class="mi-btn small ghost" data-act="fin-pj-adj-skip" data-id="${g.id}" data-value="${off ? '0' : '1'}">${esc(T(off ? 'fpj_adj_unskip' : 'fpj_adj_skip', { m }))}</button></div></form>` : '';
            return line + edit;
        }).join('');
        const live = d.entries.filter((e) => !e.skipped);
        const left = sumOf(live.filter((e) => e.dir === 'in')) - sumOf(live.filter((e) => e.dir === 'out'));
        const add = `<p class="fin-lbl fpj-mid">${esc(T('fpj_adj_only', { m }))}</p><div class="fpj-two">${bigBtn('fin-pj-adj-add', T('fpj_adj_add_in'), 'in', true)}${bigBtn('fin-pj-adj-add', T('fpj_adj_add_out'), 'out', true)}</div>`;
        const confirm = d.next && d.next.month === month ? bigBtn('fin-pj-valid', T('fpj_adj_confirm', { m })) : '';
        return `${head}<p class="fpj-small fpj-mid">${esc(T('fpj_adj_hint'))}</p>${rows.length ? `<div class="fpj-box">${html}</div>` : `<p class="fpj-small fpj-mid">${esc(T('fpj_adj_empty', { m }))}</p>`}${add}${sumLine(T(left < 0 ? 'fpj_v_short' : 'fpj_v_left'), Math.abs(left), left < 0 ? 'fpj-neg' : '', true)}${confirm}`;
    }
    // ---- Análisis › Proyección: comparar ----
    const cmpKey = () => `${P.cmp.mode}|${(P.cmp.mode === 'real' ? P.cmp.real : P.cmp.month) || ''}`;
    const cmpUrl = () => `/fin/proj/compare?mode=${P.cmp.mode}&today=${K.localDate()}${(P.cmp.mode === 'real' ? P.cmp.real : P.cmp.month) ? `&month=${P.cmp.mode === 'real' ? P.cmp.real : P.cmp.month}` : ''}`;
    // dos barras por grupo (entra en verde, sale en rojo); lo fijo relleno y lo variable punteado
    function cmpChart(groups) {
        const max = Math.max(1, ...groups.flatMap((g) => g.bars.map((b) => b.fix + b.vari)));
        const bar = (b) => `<span class="fpj-tone ${b.dir}"><span class="fpj-stack" role="img" aria-label="${esc(`${b.label}: ${money(b.fix + b.vari)}`)}">${b.fix ? `<i class="fix" style="height:calc(var(--bar-h) * ${(b.fix / max).toFixed(4)})"></i>` : ''}${b.vari ? `<i class="var" style="height:calc(var(--bar-h) * ${(b.vari / max).toFixed(4)})"></i>` : ''}<strong>${esc(short(b.fix + b.vari))}</strong></span></span>`;
        return `<div class="fpj-cmp">${groups.map((g) => `<div class="fpj-grp"><div class="fpj-pair">${g.bars.map(bar).join('')}</div><b>${esc(g.title)}</b><small>${esc(g.sub)}</small></div>`).join('')}</div>`;
    }
    const cmpStep = (month, lo, hi, label) => `<div class="fpj-cmpnav"><button type="button" class="mi-icon-btn" data-act="fin-pj-cmp-step" data-value="-1" data-month="${month}" aria-label="${esc(T('f_prev'))}"${month <= lo ? ' disabled' : ''}>‹</button><b>${esc(label)}</b><button type="button" class="mi-icon-btn" data-act="fin-pj-cmp-step" data-value="1" data-month="${month}" aria-label="${esc(T('f_next_m'))}"${month >= hi ? ' disabled' : ''}>›</button></div>`;
    const signed = (cents) => `${cents < 0 ? '−' : '+'}${money(Math.abs(cents))}`;
    function cmpView() {
        const c = K.dget('pjc', cmpKey());
        if (!c) return K.waiting('pjc', cmpKey());
        const cur = c.current;
        if (!cur.items.length && !(c.previous && c.previous.items.length) && !(cur.real && (cur.real.inCents || cur.real.outCents))) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_cmp_empty'))}</p></section>`;
        if (P.cmp.mode === 'real') {
            const real = cur.real || { inCents: 0, outCents: 0 };
            const groups = [
                { title: T('fpj_cmp_plan'), sub: T(cur.validatedAt ? 'fpj_cmp_ok' : 'fpj_cmp_unval'), bars: [{ dir: 'in', label: T('fpj_v_in'), fix: cur.inFix, vari: cur.inVar }, { dir: 'out', label: T('fpj_v_out'), fix: cur.outFix, vari: cur.outVar }] },
                { title: T('fpj_cmp_actual'), sub: '', bars: [{ dir: 'in', label: T('fpj_v_in'), fix: real.inCents, vari: 0 }, { dir: 'out', label: T('fpj_v_out'), fix: real.outCents, vari: 0 }] },
            ];
            const row = (label, plan, done, cls) => `<div class="fpj-li"><span class="fpj-main"><b>${esc(label)}</b><small>${esc(T('fpj_cmp_line', { a: money(plan), b: money(done) }))}</small></span><span class="fpj-amt"><strong class="${cls}">${esc(signed(done - plan))}</strong></span></div>`;
            return `${cmpStep(c.month, c.first, K.curMonth(), cap(K.monthLabel(c.month)))}<section class="fpj-calcard">${cmpChart(groups)}</section><div class="fpj-box">${row(T('fpj_v_in'), cur.inCents, real.inCents, 'fpj-inc')}${row(T('fpj_v_out'), cur.outCents, real.outCents, 'fpj-exp')}</div><p class="fpj-small fpj-mid">${esc(T(c.month === K.curMonth() ? 'fpj_cmp_note_now' : 'fpj_cmp_note_past'))}</p>`;
        }
        const prev = c.previous;
        if (!prev) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_cmp_first'))}</p></section>`;
        const groups = [prev, cur].map((x) => ({ title: cap(monthWordOf(x.month)), sub: T(x.validatedAt ? 'fpj_cmp_ok' : 'fpj_cmp_unval'), bars: [{ dir: 'in', label: T('fpj_v_in'), fix: x.inFix, vari: x.inVar }, { dir: 'out', label: T('fpj_v_out'), fix: x.outFix, vari: x.outVar }] }));
        const left = (x) => x.inCents - x.outCents;
        const byName = new Map();
        const put = (list, key) => list.forEach((x) => { const k = nameKey(x); const row = byName.get(k) || { name: x.name || T(`fpj_from_${x.src}`), dir: x.dir, a: 0, b: 0, inA: false, inB: false }; row[key] += x.cents; row[key === 'a' ? 'inA' : 'inB'] = true; byName.set(k, row); });
        put(prev.items, 'a'); put(cur.items, 'b');
        const changes = Array.from(byName.values()).filter((r) => r.a !== r.b).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a));
        const list = changes.map((r) => `<div class="fpj-li"><span class="fpj-main"><b>${esc(r.name)}</b><small>${esc(`${T(r.dir === 'in' ? 'fpj_cmp_inc' : 'fpj_cmp_exp')} · ${T(!r.inA ? 'fpj_cmp_new' : !r.inB ? 'fpj_cmp_gone' : r.b > r.a ? 'fpj_cmp_up' : 'fpj_cmp_down')}`)}</small></span><span class="fpj-amt"><strong class="${r.dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${esc(signed(r.b - r.a))}</strong></span></div>`).join('');
        const diff = left(cur) - left(prev);
        const total = `<div class="fpj-li"><span class="fpj-main"><b>${esc(T('fpj_v_left'))}</b><small>${esc(`${money(left(prev))} → ${money(left(cur))}`)}</small></span><span class="fpj-amt"><strong>${esc(signed(diff))}</strong></span></div>`;
        const lo = K.monthShift(c.first, 1);
        return `${cmpStep(c.month, lo, c.max, `${cap(monthWordOf(prev.month))} vs ${monthWordOf(cur.month)}`)}<section class="fpj-calcard">${cmpChart(groups)}${total}</section><p class="fin-lbl">${esc(T('fpj_cmp_changes'))}</p>${list ? `<div class="fpj-box">${list}</div>` : `<p class="fpj-small fpj-mid">${esc(T('fpj_cmp_nochange'))}</p>`}`;
    }
    const monthIn = (d) => sumOf(d.entries.filter((e) => e.dir === 'in' && !e.skipped));
    const incomeOf = (d) => monthIn(d) || d.config.incomeCents || 0;   // con lo que se reparte: lo proyectado del mes
    const mineOf = (cents, who, pct) => (who === 'other' ? 0 : who === 'both' ? Math.round(cents * pct / 100) : cents);
    const monthNum = (month) => { const [y, m] = month.split('-').map(Number); return y * 12 + m - 1; };
    const classMap = (cfg) => new Map(cfg.classes.map((c) => [c.id, c]));
    const distOfClass = (cfg, classId) => { const c = classMap(cfg).get(classId); return c && c.dist && cfg.dists.some((x) => x.id === c.dist) ? c.dist : ''; };
    // lo de una partida en el mes que se ve: cuántas veces cae y cuánto suma (lo mío)
    function ofItem(d, it) {
        const list = d.entries.filter((e) => e.src === 'item' && e.id === it.id && !e.skipped);
        return { n: list.length, cents: sumOf(list), each: list.length ? list[0].mineCents : 0, same: list.every((e) => e.mineCents === list[0].mineCents) };
    }
    const togo = (n) => T(n === 1 ? 'fpj_togo1' : 'fpj_togo', { n });
    const itemSub = (it) => [T(`fpj_ty_${it.type}`), it.end ? (it.left ? togo(it.left) : T('fpj_ended')) : '', summaryOf(it)].filter(Boolean).join(' · ');
    const li = (attrs, name, sub, amount, small, cls, tag, mark) => {
        const inner = `<span class="fpj-main"><b>${esc(name)}${tag ? `<em class="fpj-new">${esc(tag)}</em>` : ''}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="fpj-amt"><strong>${amount}</strong>${small ? `<small>${esc(small)}</small>` : ''}</span>${mark || ''}`;
        return attrs ? `<button type="button" class="fpj-li${cls ? ` ${cls}` : ''}" ${attrs}>${inner}</button>` : `<div class="fpj-li${cls ? ` ${cls}` : ''}">${inner}</div>`;
    };
    // un renglón de lo que entra o sale: lo del mes y, a la vista, cómo cambiarlo (Daniel, 2026-12-30: «¡cómo lo edito!»)
    function itemRow(d, it) {
        const off = K.paused(); const m = ofItem(d, it); const nu = isFresh(it);
        const cents = m.n ? m.cents : mineOf(it.amountCents, it.who, it.pct);
        const small = !m.n ? T('fpj_not_month') : m.n > 1 ? (m.same ? T('fpj_times', { n: m.n, v: money(m.each) }) : T('fpj_n_pays', { n: m.n })) : '';
        return li(off ? '' : `data-act="fin-pj-edit" data-id="${it.id}"`, it.name, itemSub(it), `<span class="${it.dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${esc(money(cents))}</span>`, small, [m.n ? '' : 'off', nu ? 'fresh' : ''].join(' ').trim(), nu ? T('fpj_new_tag') : '',
            off ? '' : `<span class="fpj-pen">${PENCIL}<small>${esc(T('fpj_edit_mark'))}</small></span>`);
    }
    const heroLine = (label, value, under, neg, underCls) => `<div class="fpj-hero"><small>${esc(label)}</small><b class="${neg ? 'fpj-neg' : ''}">${esc(value)}</b>${under ? `<small class="${underCls || ''}">${esc(under)}</small>` : ''}</div>`;
    const bigBtn = (act, text, value, ghost) => `<button type="button" class="mi-btn ${ghost ? 'ghost ' : ''}block" data-act="${act}"${value ? ` data-value="${esc(value)}"` : ''}>${esc(text)}</button>`;

    // ---- el calendario del mes (Daniel, 2026-12-29: ver qué días entra el dinero y si es fijo o variable): fijo relleno, variable punteado ----
    const daysOf = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
    const leadOf = (month) => new Date(`${month}-01T00:00:00Z`).getUTCDay();
    const dayOf = (date) => Number(date.slice(8));
    // en la casilla va la cifra tal cual («12,500»); solo las muy grandes se abrevian
    const short = (cents) => {
        const v = Math.round(cents / 100);
        if (v >= 999500) return `${String(Math.round(v / 1e5) / 10)}M`;
        return v >= 100000 ? `${Math.round(v / 1000)}k` : new Intl.NumberFormat(H.locale()).format(v);
    };
    const putCell = (cells, day, cents, fixed, fresh) => { const c = cells[day] || (cells[day] = { cents: 0, fix: false, vari: false, fresh: false, parts: [] }); c.cents += cents; c[fixed ? 'fix' : 'vari'] = true; if (fresh) c.fresh = true; c.parts.push({ cents, fixed, fresh: !!fresh }); };
    const weekHead = () => [0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${esc(fmt(`2027-01-0${3 + i}`, { weekday: 'narrow' }))}</span>`).join('');
    function calendar({ month, cells, act, sel, pick, pop, extra, movable }) {
        const today = K.localDate();
        const head = weekHead();
        let grid = '<span></span>'.repeat(leadOf(month));
        for (let n = 1; n <= daysOf(month); n += 1) {
            const c = cells[n]; const date = `${month}-${String(n).padStart(2, '0')}`;
            const cls = [c ? (c.fix && c.vari ? 'mix' : c.vari ? 'var' : 'fix') : '', c && c.fresh ? 'fresh' : '', c && c.fresh && pop ? 'pop' : '', sel === n ? 'sel' : '', date === today ? 'today' : ''].filter(Boolean).join(' ');
            const inner = `<b>${n}</b><small>${c && c.cents ? esc(short(c.cents)) : ''}</small>`;
            const aria = `${fmt(date, { day: 'numeric', month: 'long' })}${c ? `: ${money(c.cents)}, ${[c.fix ? T('fpj_ty_fixed') : '', c.vari ? T('fpj_ty_variable') : ''].filter(Boolean).join(' + ')}` : ''}`;
            const key = movable && movable[n];
            grid += c || pick ? `<button type="button" class="${cls}${key ? ' mov' : ''}" data-act="${act}"${extra || ''} data-value="${n}" data-day="${n}"${key ? ` data-key="${esc(key)}"` : ''} aria-pressed="${pick ? !!c : sel === n}" aria-label="${esc(aria)}">${inner}</button>` : `<span class="${cls}" data-day="${n}">${inner}</span>`;
        }
        return `<div class="fpj-cal" data-month="${month}" role="group" aria-label="${esc(T('fpj_cal_aria', { m: K.monthLabel(month) }))}"><div class="fpj-cal-h" aria-hidden="true">${head}</div><div class="fpj-cal-g">${grid}</div></div>`;
    }
    // ---- la otra vista (Daniel, 2026-12-29: «agrega otra vista en tipo de gráfico»): una barra por cada día con dinero; el calendario dice cuándo, el gráfico cuánto ----
    const LOOK_KEY = 'fin.projlook'; const MM_KEY = 'fin.projmm'; const MM_VIEWS = ['top', 'steps', 'bar']; // las tres vistas de «Mi mes»
    const lookNow = () => (H.store.get(LOOK_KEY, 'cal') === 'bars' ? 'bars' : 'cal');
    const lookSwitch = (view) => `<div class="fpj-look" role="group" aria-label="${esc(T('fpj_look_aria'))}">${[['cal', ic('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>')], ['bars', ic('<path d="M5 20V10M12 20V4M19 20v-7M3 20h18"/>')]].map(([v, icon]) => `<button type="button" data-act="fin-pj-look" data-value="${v}" aria-pressed="${view === v}">${icon}${esc(T(`fpj_look_${v}`))}</button>`).join('')}</div>`;
    const PER_KEY = 'fin.projper';
    const perNow = () => { const v = H.store.get(PER_KEY, 'day'); return PERS.includes(v) ? v : 'day'; };
    const DAY_MS = 86400000;
    // los tramos del mes [desde, hasta]. La semana va de lunes a domingo y la catorcena cada 14 días desde su día ancla; los dos se recortan al mes
    function spans(month, per, anchor) {
        const n = daysOf(month);
        if (per === 'day') return Array.from({ length: n }, (_, i) => [i + 1, i + 1]);
        if (per === 'half') return [[1, 15], [16, n]];
        const len = per === 'week' ? 7 : 14;
        const gap = Math.round((Date.parse(`${month}-01T00:00:00Z`) - Date.parse(`${per === 'week' ? '2027-01-04' : anchor}T00:00:00Z`)) / DAY_MS); // el 4 de enero de 2027 es lunes
        const out = [];
        for (let a = 1 - (((gap % len) + len) % len); a <= n; a += len) out.push([Math.max(1, a), Math.min(n, a + len - 1)]);
        return out;
    }
    // context = en el paso «Cuándo»: lo que ya había se ve tenue y lo que se agrega, resaltado. anchor = un día de pago de catorcena, si lo hay
    function bars({ month, cells, act, sel, pop, extra, context, anchor }) {
        if (!Object.keys(cells).length) return `<p class="fpj-small fpj-mid">${esc(T('fpj_bars_empty'))}</p>`;
        const per = perNow(); const today = K.localDate(); const last = daysOf(month);
        const pad = (n) => String(n).padStart(2, '0');
        const groups = spans(month, per, anchor || `${month.slice(0, 4)}-01-01`).map(([a, b]) => {
            const parts = [];
            for (let n = a; n <= b; n += 1) if (cells[n]) parts.push(...cells[n].parts);
            return { a, b, parts, cents: parts.reduce((t, p) => t + p.cents, 0) };
        });
        const max = Math.max(1, ...groups.map((g) => g.cents));
        // con los 31 días las cifras no caben todas: se ponen las más grandes que no se encimen (al tocar un día dice lo suyo)
        const told = [];
        if (per === 'day') groups.filter((g) => g.cents).sort((x, y) => y.cents - x.cents).forEach((g) => { if (told.every((n) => Math.abs(n - g.a) >= 4)) told.push(g.a); });
        const axis = [1, 5, 10, 15, 20, 25, last];
        const cols = groups.map((g) => {
            // de abajo hacia arriba: lo que ya había y luego lo nuevo; en cada grupo, fijo y luego variable
            const stack = [[false, true], [false, false], [true, true], [true, false]].map(([fresh, fixed]) => {
                const cents = g.parts.filter((p) => p.fresh === fresh && p.fixed === fixed).reduce((t, p) => t + p.cents, 0);
                if (!cents) return '';
                const cls = [fixed ? 'fix' : 'var', fresh ? 'new' : context ? 'old' : '', fresh && pop ? 'pop' : ''].filter(Boolean).join(' ');
                return `<i class="${cls}" style="height:calc(var(--bar-h) * ${(cents / max).toFixed(4)})"></i>`;
            }).join('');
            const amount = g.cents && (per !== 'day' || told.includes(g.a)) ? `<strong class="${per !== 'day' ? '' : g.a <= 2 ? 'l' : g.a >= last - 1 ? 'r' : ''}">${esc(short(g.cents))}</strong>` : '';
            const date = `${month}-${pad(g.a)}`;
            const label = per === 'day' ? `<b>${axis.includes(g.a) ? g.a : '&nbsp;'}</b>` : `<b>${g.a === g.b ? g.a : `${g.a}–${g.b}`}</b><small>${esc(monthWord(Number(month.slice(5))))}</small>`;
            const inner = `<span class="fpj-stack">${stack}${amount}</span><span class="fpj-day-l">${label}</span>`;
            const when = g.a === g.b ? fmt(date, { day: 'numeric', month: 'long' }) : `${g.a}–${fmt(`${month}-${pad(g.b)}`, { day: 'numeric', month: 'long' })}`;
            const aria = g.cents ? `${when}: ${money(g.cents)}, ${[g.parts.some((p) => p.fixed) ? T('fpj_ty_fixed') : '', g.parts.some((p) => !p.fixed) ? T('fpj_ty_variable') : ''].filter(Boolean).join(' + ')}` : when;
            const on = !!sel && sel === g.a;
            const cls = ['fpj-col', on ? 'sel' : '', today >= date && today <= `${month}-${pad(g.b)}` ? 'today' : ''].filter(Boolean).join(' ');
            return act && g.cents ? `<button type="button" class="${cls}" data-act="${act}"${extra || ''} data-value="${g.a}" data-to="${g.b}" aria-pressed="${on}" aria-label="${esc(aria)}">${inner}</button>` : `<div class="${cls}" role="img" aria-label="${esc(aria)}">${inner}</div>`;
        }).join('');
        const chooser = `<div class="fpj-look tight" role="group" aria-label="${esc(T('fpj_per_aria'))}">${PERS.map((v) => `<button type="button" data-act="fin-pj-per" data-value="${v}" aria-pressed="${per === v}">${esc(T(`fpj_per_${v}`))}</button>`).join('')}</div>`;
        const hint = T(per === 'biweek' && !anchor ? 'fpj_per_h_biweek1' : `fpj_per_h_${per}`);
        return `${chooser}<div class="fpj-bars ${per}" role="group" aria-label="${esc(T('fpj_bars_aria', { m: K.monthName(month) }))}" data-keepx="pj-bars-${month}-${per}"><div class="fpj-bars-in" style="--n:${groups.length}">${cols}</div></div><p class="fpj-small fpj-mid">${esc(hint)}</p>`;
    }
    // lo del mes que se ve, en calendario o en gráfico; al tocar un día dice qué cae
    function calCard(d, dir) {
        const list = d.entries.filter((e) => e.dir === dir && !e.skipped);
        const freshId = P.fresh && P.fresh.dir === dir ? P.fresh.id : 0;
        if (freshId && !P.fresh.at) P.fresh.at = Date.now();
        const cells = {};
        const going = P.move ? list.find((e) => e.key === P.move.key) : null; // el que se está moviendo se pinta donde va a quedar
        const at = (e) => (going && e === going ? P.move.to : e.date);
        list.forEach((e) => { if (at(e).slice(0, 7) === P.month) putCell(cells, dayOf(at(e)), e.mineCents, isFix(e.type), !!freshId && e.src === 'item' && e.id === freshId); });
        const view = lookNow();
        const picked = P.calDay && P.calDay.dir === dir ? P.calDay : null;
        const inPick = (n) => !!picked && n >= picked.d && n <= (picked.to || picked.d);
        const sel = picked && (Object.keys(cells).some((n) => inPick(Number(n))) || going) ? picked.d : 0;
        const fix = sumOf(list.filter((e) => isFix(e.type)));
        const onDay = sel ? list.filter((e) => at(e).slice(0, 7) === P.month && inPick(dayOf(at(e)))) : [];
        const rows = onDay.length ? `<div class="fpj-day">${onDay.map((e) => `<p><span><b>${esc(e.name || T(`fpj_from_${e.src}`))}</b><small>${esc(`${dayText(at(e))} · ${T(isFix(e.type) ? 'fpj_ty_fixed' : 'fpj_ty_variable')}`)}</small></span><strong>${esc(money(e.mineCents))}</strong></p>`).join('')}</div>` : '';
        // se mueve uno a la vez: el que ya va en camino o el primero del día tocado (si hay varios, se escoge cuál)
        const can = onDay.filter(canMove);
        const one = going || can.find((e) => picked && e.key === picked.key) || can[0];
        const which = !going && can.length > 1 ? `<p class="fin-lbl fpj-mid">${esc(T('fpj_mv_which'))}</p>${chips('fin-pj-move-pick', 'mvpick', can.map((e) => [e.key, e.name]), one.key, T('fpj_mv_which'))}` : '';
        const mover = one ? `${which}${moveBox(one, view === 'cal')}` : '';
        // para arrastrar: los días con un solo pago que se pueda mover (o el escogido)
        const movable = {};
        list.filter(canMove).forEach((e) => { const n = at(e).slice(0, 7) === P.month ? dayOf(at(e)) : 0; if (!n) return; movable[n] = movable[n] === undefined ? e.key : ''; });
        if (one && at(one).slice(0, 7) === P.month) movable[dayOf(at(one))] = one.key;
        const legend = (cls, key, cents) => `<span><i class="${cls}"></i>${esc(T(key))} <b>${esc(money(cents))}</b></span>`;
        const paid = d.items.find((i) => i.dir === dir && i.freq === 'biweek' && i.start);
        const look = { month: P.month, cells, act: 'fin-pj-day', extra: ` data-dir="${dir}"`, sel, pop: !!freshId && Date.now() - P.fresh.at < 900, anchor: paid ? paid.start : '', movable };
        return `<section class="fpj-calcard fpj-tone ${dir}" data-dir="${dir}">${lookSwitch(view)}${view === 'bars' ? bars(look) : calendar(look)}<p class="fpj-leg">${legend('fix', 'fpj_ty_fixed', fix)}${legend('var', 'fpj_ty_variable', sumOf(list) - fix)}</p>${rows}${mover}</section>`;
    }
    // ---- cayó otro día (Daniel, 2026-12-29: «nada más sea arrastrar o algo para modificar») ----
    const MOVE_MAX = 10;
    const canMove = (e) => e.src === 'item' && !e.done && !e.skipped && e.mineCents > 0 && !K.paused();
    const ALL_FREQS = { month: 'fpj_mv_month', fortnight: 'fpj_mv_month', week: 'fpj_mv_next', biweek: 'fpj_mv_next', bimonth: 'fpj_mv_next', quarter: 'fpj_mv_next', half: 'fpj_mv_next' };
    const nearBase = (e, date) => Math.abs(Date.parse(`${date}T00:00:00Z`) - Date.parse(`${e.base}T00:00:00Z`)) <= MOVE_MAX * DAY_MS;
    function moveBox(e, canDrag) {
        const to = P.move && P.move.key === e.key ? P.move.to : e.date;
        const changed = to !== e.date;
        const d = data(P.month); const it = d && d.items.find((x) => x.id === e.id);
        const all = it && ALL_FREQS[it.freq];
        const long = (date) => fmt(date, { weekday: 'long', day: 'numeric' });
        const step = (n, key) => `<button type="button" class="mi-btn small ghost" data-act="fin-pj-move" data-value="${n}" data-key="${esc(e.key)}" ${nearBase(e, plusDays(to, n)) ? '' : 'disabled'}>${esc(T(key))}</button>`;
        const save = !changed ? (e.shifted ? `<button type="button" class="fc-link" data-act="fin-pj-move-back" data-key="${esc(e.key)}">${esc(T('fpj_mv_back', { d: shortDay(e.was) }))}</button>` : '') + (canDrag && !e.shifted ? `<p class="fpj-small fpj-mid">${esc(T('fpj_mv_drag'))}</p>` : '')
            : `<div class="fpj-mvacts">${it && it.freq === 'once' ? `<button type="button" class="mi-btn small" data-act="fin-pj-move-save" data-value="one">${esc(T('fpj_mv_save'))}</button>` : `<button type="button" class="mi-btn small" data-act="fin-pj-move-save" data-value="one">${esc(T('fpj_mv_one', { m: K.monthName(e.date.slice(0, 7)) }))}</button>${all ? `<button type="button" class="mi-btn small ghost" data-act="fin-pj-move-save" data-value="all">${esc(T(all))}</button>` : ''}`}</div><button type="button" class="fc-link" data-act="fin-pj-move-cancel">${esc(T('cancel'))}</button>`;
        const head = changed ? T('fpj_mv_t2', { a: shortDay(e.date), d: to.slice(0, 7) === e.date.slice(0, 7) ? long(to) : shortDay(to) }) : cap(long(to));
        return `<div class="fpj-move" role="group" aria-label="${esc(`${e.name}: ${head}`)}"><small>${esc(e.name)}</small><b role="status">${esc(head)}</b><div class="fpj-mvacts">${step(-1, 'fpj_mv_less')}${step(1, 'fpj_mv_more')}</div>${P.move && P.move.key === e.key ? err(P.error) : ''}${save}</div>`;
    }
    // «+$2,000 · Nómina» recién agregado
    function plusLine(d, dir) {
        if (!P.fresh || P.fresh.dir !== dir) return '';
        const it = d.items.find((x) => x.id === P.fresh.id);
        if (!it) return '';
        const m = ofItem(d, it);
        return m.cents ? `<p class="fpj-plus fpj-tone ${dir}" role="status">+${esc(money(m.cents))} · ${esc(it.name)}</p>` : '';
    }
    const isFresh = (it) => !!P.fresh && P.fresh.id === it.id;

    function stepFor(d) {
        if (P.step) return P.step;
        if (!d) return '';
        P.step = !d.items.some((i) => i.dir === 'in') ? 'in' : !d.items.some((i) => i.dir === 'out') ? 'split' : 'mine';
        return P.step;
    }
    // Arriba de la proyección. Mientras la llena por primera vez: pasos 1, 2 y 3. «Mi mes» NO es un paso: es el resumen y va aparte y primero;
    // ya completa (o viendo «Mi mes») los otros tres salen palomeados y se tocan para cambiarlos (Daniel, 2026-12-30, opción A)
    function stepsBar(step, d) {
        const done = { in: !!d && d.items.some((i) => i.dir === 'in'), split: !!d && !!d.config.custom, out: !!d && d.items.some((i) => i.dir === 'out') };
        const ready = planDone(); const cur = step || (ready ? 'mine' : '');
        const btn = (s, cls, inner) => `<button type="button" class="${cls}" data-act="fin-pj-go" data-value="${s}" aria-pressed="${cur === s}">${inner}</button>`;
        const parts = STEPS.filter((s) => s !== 'mine');
        if (!ready && cur !== 'mine') return `<div class="fpj-steps" role="group" aria-label="${esc(T('fpj_steps_aria'))}">${parts.map((s) => btn(s, done[s] ? 'done' : '', esc(T(`fpj_step_${s}`)))).join('')}</div>`;
        return `<div class="fpj-tabs" data-keepx="pjtabs" role="group" aria-label="${esc(T('fpj_tabs_aria'))}">${btn('mine', 'res', esc(T('fpj_step_mine')))}<i class="raya" aria-hidden="true"></i>${parts.map((s) => btn(s, 'ok', `<i aria-hidden="true">${ready || done[s] ? '✓' : '○'}</i>${esc(T(`fpj_sec_${s}`))}`)).join('')}</div>`;
    }
    function planView() {
        if (K.offline()) return `<p class="mi-note" role="status">${esc(T('f_d_offline'))}</p>`;
        if (P.form) return formView();
        if (P.adj) return adjView();
        const d = data(P.month);
        const step = stepFor(d);
        const nav = stepsBar(step, d);
        if (!d) return `${nav}${monthChip(null)}${K.waiting('proj', P.month)}`;
        if (d.items.length) K.markPlan();
        if (step === 'split') return `${nav}${splitStep(d)}`;
        if (step === 'in' && !d.items.some((i) => i.dir === 'in') && !d.entries.some((e) => e.dir === 'in')) return `${nav}${inStep(d)}`;
        if (step === 'out' && !d.items.some((i) => i.dir === 'out') && !d.entries.some((e) => e.dir === 'out')) return `${nav}${firstOut(d)}`;
        const top = F.status && F.status.plan && !F.status.plan.ready ? (step === 'mine' ? readyCard() : '') : validCard(d); // sin completar no se pregunta por el mes que viene
        return `<div class="fpj-headrow">${nav}${monthChip(d, !(F.status && F.status.plan && !F.status.plan.ready))}</div>${top}${step === 'in' ? inStep(d) : step === 'out' ? outStep(d) : mineStep(d)}`;
    }

    // ---- paso 1: lo que entra ----
    function inStep(d) {
        const items = d.items.filter((i) => i.dir === 'in');
        const auto = d.entries.filter((e) => e.dir === 'in' && e.src !== 'item' && !e.skipped);
        const off = K.paused();
        const some = items.length + auto.length > 0;
        const add = off ? '' : `<button type="button" class="fpj-more" data-act="fin-pj-new-in">${esc(T('fpj_add_in'))}</button>`;
        if (!some) return firstCard();
        const rows = items.map((it) => itemRow(d, it)).join('') + auto.map((e) => li('', e.name, T(`fpj_from_${e.src}`), `<span class="fpj-inc">${esc(money(e.mineCents))}</span>`, shortDay(e.date), '')).join('');
        return `${heroLine(T(P.month < K.curMonth() ? 'fpj_h_in_past' : 'fpj_h_in'), money(monthIn(d)))}${plusLine(d, 'in')}${calCard(d, 'in')}<div class="fpj-box fpj-rows">${rows}</div>${add}${bigBtn('fin-pj-go', T('fpj_next_split'), 'split')}`;
    }

    // ---- paso 2: cómo lo reparte ----
    const draftOf = (cfg) => ({ dists: cfg.dists.map((d) => ({ ...d, pct: String(d.pct) })), classes: cfg.classes.map((c) => ({ ...c })), partner: cfg.partner || '', edit: '', error: '', busy: false });
    const sumPct = () => P.cfg.dists.reduce((n, d) => n + (Number(d.pct) || 0), 0);
    const partMoney = (x) => (P.base ? money(Math.round(P.base * (Number(x.pct) || 0) / 100)) : '');
    const shape = (c) => JSON.stringify([c.dists.map((x) => [x.id, x.base, x.name.trim(), Number(x.pct) || 0]), c.classes.map((k) => [k.id, k.name.trim(), k.dist, k.cat])]);
    const dirty = (d) => !!P.cfg && shape(draftOf(d.config)) !== shape(P.cfg);
    function classPanel(c) {
        const cats = c.dir === 'in' ? INCOME_CATS : EXPENSE_CATS;
        return `<div class="fin-panel">${fieldInput('mi-fin-pj-cname', 'pjcName', T('fpj_class_name'), c.name, `maxlength="30" placeholder="${esc(c.key ? T(`fpj_cl_${c.key}`) : '')}"`)}${c.dir === 'out' ? select('mi-fin-pj-cdist', 'pjcDist', T('fpj_class_dist'), P.cfg.dists.map((x) => [x.id, distName(x)]), c.dist) : ''}${select('mi-fin-pj-ccat', 'pjcCat', T('fpj_class_cat'), [['', T('fpj_cat_none')]].concat(cats.map((x) => [x, K.catName(x)])), c.cat)}<div class="fpj-acts"><button type="button" class="mi-btn small" data-act="fin-pj-class-ok">${esc(T('fpj_class_ok'))}</button><button type="button" class="mi-btn small danger" data-act="fin-pj-class-del" data-value="${esc(c.id)}">${esc(T('fpj_class_del'))}</button></div></div>`;
    }
    function classChips(list, addTo) {
        const open = list.find((c) => c.id === P.cfg.edit);
        return `<div class="fpj-chips">${list.map((c) => `<button type="button" data-act="fin-pj-class" data-value="${esc(c.id)}" aria-pressed="${P.cfg.edit === c.id}">${esc(className(c))}</button>`).join('')}${K.paused() ? '' : `<button type="button" class="add" data-act="fin-pj-class-add" data-value="${esc(addTo)}" aria-label="${esc(T('fpj_class_add'))}">${esc(T('fpj_add_short'))}</button>`}</div>${open ? classPanel(open) : ''}`;
    }
    function partEditor(x) {
        const custom = !BASES.includes(x.id) && !x.tpl;
        const off = K.paused() ? 'disabled' : '';
        return `<div class="fpj-edit"><div class="mi-field"><label for="mi-fin-pj-dn">${esc(T('fpj_dist_name'))}</label><input id="mi-fin-pj-dn" type="text" data-ff="pjcDistName" data-i="${esc(x.id)}" maxlength="24" autocomplete="off" placeholder="${esc(distName({ ...x, name: '' }))}" value="${esc(x.name)}" ${off}></div>
            ${custom ? select(`mi-fin-pj-base-${x.id}`, `pjcBase:${x.id}`, T('fpj_counts'), BASES.map((b) => [b, T(`f_split_${b}`)]), x.base) : ''}
            ${classChips(P.cfg.classes.filter((k) => k.dir === 'out' && k.dist === x.id), x.id)}${!BASES.includes(x.id) && !K.paused() ? `<button type="button" class="fc-link fpj-auto" data-act="fin-pj-dist-del" data-value="${esc(x.id)}">${esc(T('fpj_dist_del'))}</button>` : ''}</div>`;
    }
    // «Falta / sobra» y los montos se repintan sin redibujar la pantalla (al escribir, al deslizar y con − ＋)
    const RING = 2 * Math.PI * 29;
    const clampPct = (n) => Math.max(0, Math.min(100, Math.round(n)));
    const rowMoney = (x) => partMoney(x).replace(/([.,])00(?=\D*$)/, ''); // en el renglón, sin «.00»
    const splitShape = (dists) => JSON.stringify(dists.map((x) => [x.id, (x.name || '').trim(), Number(x.pct) || 0]));
    function splitState() {
        const n = sumPct(); const left = 100 - n; const d = data(P.month);
        const cash = P.base && left ? ` · ${money(Math.round(P.base * Math.abs(left) / 100))}` : '';
        return { n, left, sug: !!d && splitShape(P.cfg.dists) !== splitShape(d.template.dists), cls: left > 0 ? 'less' : left < 0 ? 'over' : 'ok',
            text: left ? `${T(left > 0 ? 'fpj_left_n' : 'fpj_over_n', { m: Math.abs(left) })}${cash}` : T('fpj_all_set'),
            go: P.cfg.busy ? T('f_saving') : left ? T(left > 0 ? 'fpj_miss_btn' : 'fpj_extra_btn', { m: Math.abs(left) }) : T(d && dirty(d) ? 'fpj_save_go' : 'fpj_keep_next') };
    }
    const arcOf = (n) => `${Math.min(100, n) / 100 * RING} ${RING}`;
    function paintSplit() {
        if (!P.cfg) return;
        const s = splitState(); const el = (id) => document.getElementById(id);
        const put = (id, text) => { const x = el(id); if (x && x.textContent !== text) x.textContent = text; };
        const top = el('fpj-sl-top'); if (top) top.className = `fpj-sl-top ${s.cls}`;
        const arc = el('fpj-arc'); if (arc) arc.style.strokeDasharray = arcOf(s.n);
        put('fpj-tot', `${s.n}%`); put('fpj-sum', s.text); put('fpj-save-next', s.go);
        const go = el('fpj-save-next'); if (go) go.disabled = P.cfg.busy || s.n !== 100;
        const back = el('fpj-sug'); if (back) back.hidden = !s.sug;
        P.cfg.dists.forEach((x) => {
            put(`fpj-amt-${x.id}`, rowMoney(x));
            const bar = el(`fpj-bar-${x.id}`); if (bar) bar.style.setProperty('--p', String(Math.min(100, Number(x.pct) || 0) / 100));
            const input = document.querySelector(`input[data-ff="pjcPct"][data-i="${x.id}"]`); if (input && input !== document.activeElement) input.value = x.pct;
            const rest = el(`fpj-rest-${x.id}`); if (rest) { rest.hidden = s.left <= 0; rest.textContent = T('fpj_rest_here', { m: s.left }); }
        });
    }
    // Deslizar un renglón cambia su porcentaje; si el dedo va hacia arriba o abajo, la pantalla se mueve como siempre
    let slide = null; let slidAt = 0;
    document.addEventListener('pointerdown', (e) => {
        const row = e.target && e.target.closest ? e.target.closest('[data-pjslide]') : null;
        slide = null;
        if (!row || e.isPrimary === false || e.button > 0 || e.target.closest('label') || K.paused() || !P.cfg) return;
        const x = P.cfg.dists.find((d) => d.id === row.dataset.pjslide);
        if (x) slide = { id: x.id, pid: e.pointerId, sx: e.clientX, sy: e.clientY, from: Number(x.pct) || 0, w: row.clientWidth || 1, on: false };
    });
    document.addEventListener('pointermove', (e) => {
        if (!slide || e.pointerId !== slide.pid || !P.cfg) return;
        const dx = e.clientX - slide.sx;
        if (!slide.on) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - slide.sy)) return; slide.on = true; }
        const x = P.cfg.dists.find((d) => d.id === slide.id);
        if (x) { x.pct = String(clampPct(slide.from + dx / slide.w * 100)); paintSplit(); }
    });
    const slideEnd = (e) => { if (!slide || e.pointerId !== slide.pid) return; if (slide.on) slidAt = Date.now(); slide = null; };
    document.addEventListener('pointerup', slideEnd); document.addEventListener('pointercancel', slideEnd);
    // al soltar después de deslizar, ese toque no abre ni cierra la parte
    document.addEventListener('click', (e) => { if (Date.now() - slidAt < 400 && e.target && e.target.closest && e.target.closest('[data-pjslide]')) { slidAt = 0; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('focusin', (e) => { const t = e.target; if (t && t.dataset && t.dataset.ff === 'pjcPct') setTimeout(() => { if (document.activeElement === t) t.select(); }, 0); });
    function splitStep(d) {
        if (!P.cfg || (P.cfg.from !== d.config && !P.cfg.busy && !P.cfg.error && !dirty(d))) P.cfg = { ...draftOf(d.config), from: d.config };
        const c = P.cfg; const off = K.paused();
        P.base = incomeOf(d);
        const s = splitState();
        const rows = c.dists.map((x) => {
            const open = P.partOpen === x.id; const detail = open && P.partDetail === x.id; const id = esc(x.id);
            const nudge = (step, sign, key) => `<button type="button" class="fpj-sl-pm" data-act="fin-pj-nudge" data-value="${id}" data-d="${step}" aria-label="${esc(T(key))}">${sign}</button>`;
            const tools = !open ? '' : `<div class="fpj-sl-tools">${off ? '' : `${nudge(-1, '−', 'fpj_less1')}${nudge(1, '＋', 'fpj_more1')}<button type="button" class="fpj-sl-rest" id="fpj-rest-${id}" data-act="fin-pj-rest" data-value="${id}"${s.left <= 0 ? ' hidden' : ''}>${esc(T('fpj_rest_here', { m: s.left }))}</button>`}<button type="button" class="fpj-sl-more" data-act="fin-pj-detail" data-value="${id}" aria-expanded="${detail}">${esc(T('fpj_detail'))} ${detail ? '⌃' : '›'}</button></div>`;
            return `<div class="fpj-slice${open ? ' on' : ''}"><div class="fpj-sl-row" data-pjslide="${id}"><button type="button" class="fpj-sl-name" id="fpj-name-${id}" data-act="fin-pj-part" data-value="${id}" aria-expanded="${open}">${esc(distName(x))}</button><label class="fpj-sl-pct"><input type="text" inputmode="numeric" maxlength="3" data-ff="pjcPct" data-i="${id}" aria-label="${esc(distName(x))} %" value="${esc(x.pct)}"${off ? ' disabled' : ''}><span>%</span></label><strong id="fpj-amt-${id}">${esc(rowMoney(x))}</strong><i class="fpj-sl-track" aria-hidden="true"></i><i class="fpj-sl-fill" id="fpj-bar-${id}" style="--p:${Math.min(100, Number(x.pct) || 0) / 100}" aria-hidden="true"></i></div>${tools}${detail ? partEditor(x) : ''}</div>`;
        }).join('');
        const top = `<div class="fpj-sl-top ${s.cls}" id="fpj-sl-top"><div class="fpj-ring"><svg viewBox="0 0 68 68" aria-hidden="true"><circle class="t" cx="34" cy="34" r="29"/><circle class="v" id="fpj-arc" cx="34" cy="34" r="29" style="stroke-dasharray:${arcOf(s.n)}"/></svg><b id="fpj-tot">${s.n}%</b></div><div>${P.base ? `<small>${esc(T('fpj_h_split'))}</small><strong>${esc(money(P.base))}</strong>` : `<small>${esc(T('fpj_split_need_in'))}</small>`}<em id="fpj-sum" role="status">${esc(s.text)}</em></div></div>`;
        return `${top}<form class="fin-form" id="mi-fin-pj-cfg-form" novalidate><div class="fpj-slices">${rows}</div>${off || c.dists.length >= MAX_PARTS ? '' : `<button type="button" class="fpj-sl-add" data-act="fin-pj-dist-add">${esc(T('fpj_dist_add'))}</button>`}${err(c.error)}${off ? '' : `<button type="submit" class="mi-btn fpj-sl-go" id="fpj-save-next" ${c.busy || s.n !== 100 ? 'disabled' : ''}>${esc(s.go)}</button><button type="button" class="fc-link fpj-sl-sug" id="fpj-sug" data-act="fin-pj-suggested"${s.sug ? '' : ' hidden'}>${esc(T('fpj_suggested'))}</button>`}</form>`;
    }

    // ---- paso 3: en qué se va. Igual que Ingresos: total, calendario y una lista; el reparto queda guardado hasta que se pide ----
    function outStep(d) {
        const income = incomeOf(d); const off = K.paused();
        const items = d.items.filter((i) => i.dir === 'out');
        const auto = d.entries.filter((e) => e.dir === 'out' && e.src !== 'item' && !e.skipped);
        const rows = items.map((it) => itemRow(d, it)).join('') + auto.map((e) => li('', e.name || T('fpj_from_card'), `${T(`fpj_from_${e.src}`)} · ${shortDay(e.date)}`, `<span class="fpj-exp">${esc(money(e.mineCents))}</span>`, '', '')).join('');
        const goes = sumOf(d.entries.filter((e) => e.dir === 'out' && !e.skipped));
        const rest = income ? T(`${income < goes ? 'fpj_h_miss_v' : 'fpj_h_left_v'}${P.month < K.curMonth() ? '_past' : ''}`, { m: K.monthName(P.month), v: money(Math.abs(income - goes)) }) : '';
        const top = heroLine(T(P.month < K.curMonth() ? 'fpj_h_goes_past' : 'fpj_h_goes', { m: K.monthName(P.month) }), money(goes), rest, false, income && income < goes ? 'fpj-neg' : '');
        return `${top}${plusLine(d, 'out')}${calCard(d, 'out')}<div class="fpj-box fpj-rows">${rows}</div>${off ? '' : `<button type="button" class="fpj-more" data-act="fin-pj-new-out">${esc(T('fpj_add_out'))}</button>`}<button type="button" class="fc-link" data-act="fin-pj-parts" aria-expanded="${!!P.showParts}">${esc(T('fpj_parts_open'))} ${P.showParts ? '⌃' : '⌄'}</button>${P.showParts ? partsBox(d, items, income) : ''}${alsoRow()}${bigBtn('fin-pj-go', T('fpj_see_mine'), 'mine')}`;
    }
    // «Cómo va cada parte» del reparto
    function partsBox(d, items, income) {
        const cfg = d.config;
        const line = (name, spent, goal) => `<div class="fpj-part"><div class="fpj-pname two"><b>${esc(name)}</b><span class="${goal && spent > goal ? 'fpj-neg' : ''}">${esc(goal ? T('fpj_of', { a: money(spent), b: money(goal) }) : money(spent))}</span></div><div class="fin-bar" role="presentation"><i class="${goal && spent > goal ? 'over' : ''}" style="width:${goal ? Math.min(100, Math.round(spent / goal * 100)) : 0}%"></i></div></div>`;
        const spentOf = (list) => list.reduce((n, it) => n + ofItem(d, it).cents, 0);
        const rows = cfg.dists.map((x) => { const mine = items.filter((it) => distOfClass(cfg, it.classId) === x.id); return x.pct || mine.length ? line(distName(x), spentOf(mine), Math.round(income * x.pct / 100)) : ''; }).join('');
        const loose = items.filter((it) => !distOfClass(cfg, it.classId));
        return `<div class="fpj-box">${rows}${loose.length ? line(T('fpj_noclass'), spentOf(loose), 0) : ''}</div><button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('fpj_caps'))} ›</button>`;
    }

    // Mientras no diga «ya está completa», aquí está el botón que abre el resto de Finanzas
    function readyCard() {
        const p = F.status && F.status.plan; if (!p || p.ready || K.paused()) return '';
        const missing = !p.hasIn ? 'in' : !p.hasOut ? 'out' : '';
        const body = missing ? `<p>${esc(T(`fpj_ready_need_${missing}`))}</p>${bigBtn('fin-pj-go', T(`fpj_ready_go_${missing}`), missing)}`
            : `<p>${esc(T('fpj_ready_h'))}</p><button type="button" class="mi-btn block" data-act="fin-pj-ready">${esc(T('fpj_ready_yes'))}</button>`;
        return `<section class="mi-card fpj-ready"><h3>${esc(T('fpj_ready_q'))}</h3>${body}</section>`;
    }
    // tarjeta, deuda y tanda son parte de sus egresos: se anotan desde aquí
    function alsoRow() {
        const p = F.status && F.status.plan; if (!p || p.ready || K.paused()) return '';
        const chip = (v, key) => `<button type="button" data-act="fin-kind" data-value="${v}">${esc(T(key))}</button>`;
        return `<p class="fin-lbl fpj-mid">${esc(T('fpj_also_q'))}</p><div class="fpj-chips fpj-also">${chip('card', 'fpj_also_card')}${chip('debt', 'fpj_t_debt')}${chip('tanda', 'fpj_t_tanda')}</div>`;
    }

    // ---- «Mi mes»: lo que entra y lo que sale JUNTOS, en calendario o en gráfico (Daniel, 2026-12-30). Verde entra, rojo sale; relleno fijo, punteado variable ----
    const SIDES = ['in', 'out'];
    const toneOf = (dir) => (dir === 'out' ? 'fpj-tone out' : 'fpj-tone');
    const kindOf = (x) => (x.fix && x.vari ? 'mix' : x.vari ? 'var' : 'fix');
    const noSide = () => ({ cents: 0, fix: 0, vari: 0 });
    const addSide = (to, from) => { to.cents += from.cents; to.fix += from.fix; to.vari += from.vari; };
    function calendarBoth(month, cells, sel) {
        const today = K.localDate();
        let grid = '<span></span>'.repeat(leadOf(month));
        for (let n = 1; n <= daysOf(month); n += 1) {
            const c = cells[n]; const date = `${month}-${pad2(n)}`;
            const cls = [sel === n ? 'sel' : '', date === today ? 'today' : ''].filter(Boolean).join(' ');
            const chips2 = SIDES.map((dir) => (c && c[dir] ? `<i class="${toneOf(dir)} ${kindOf(c[dir])}">${esc(short(c[dir].cents))}</i>` : '')).join('');
            const said = c ? SIDES.filter((dir) => c[dir]).map((dir) => T(`fpj_both_a_${dir}`, { v: money(c[dir].cents) })).join(', ') : '';
            const aria = `${fmt(date, { day: 'numeric', month: 'long' })}${said ? `: ${said}` : ''}`;
            const inner = `<b>${n}</b>${chips2}`;
            grid += c ? `<button type="button" class="${cls}" data-act="fin-pj-day" data-dir="both" data-value="${n}" data-day="${n}" aria-pressed="${sel === n}" aria-label="${esc(aria)}">${inner}</button>` : `<span class="${cls}" data-day="${n}">${inner}</span>`;
        }
        return `<div class="fpj-cal both" data-month="${month}" role="group" aria-label="${esc(T('fpj_cal_aria', { m: K.monthLabel(month) }))}"><div class="fpj-cal-h" aria-hidden="true">${weekHead()}</div><div class="fpj-cal-g">${grid}</div></div>`;
    }
    // hacia arriba lo que entra y hacia abajo lo que sale, con la misma escala
    function barsBoth(month, cells, sel, anchor) {
        const per = perNow(); const today = K.localDate(); const last = daysOf(month);
        const groups = spans(month, per, anchor || `${month.slice(0, 4)}-01-01`).map(([a, b]) => {
            const g = { a, b, in: noSide(), out: noSide() };
            for (let n = a; n <= b; n += 1) if (cells[n]) SIDES.forEach((dir) => { if (cells[n][dir]) addSide(g[dir], cells[n][dir]); });
            return g;
        });
        const most = { in: Math.max(0, ...groups.map((g) => g.in.cents)), out: Math.max(0, ...groups.map((g) => g.out.cents)) };
        const all = most.in + most.out || 1;
        // con los 31 días las cifras no caben todas: se ponen las más grandes que no se encimen
        const toldOf = (dir) => { const told = []; groups.filter((g) => g[dir].cents).sort((x, y) => y[dir].cents - x[dir].cents).forEach((g) => { if (per !== 'day' || told.every((n) => Math.abs(n - g.a) >= 4)) told.push(g.a); }); return told; };
        const told = { in: toldOf('in'), out: toldOf('out') };
        const axis = [1, 5, 10, 15, 20, 25, last];
        const high = (cents) => `calc(var(--bar-h) * ${(cents / all).toFixed(4)})`;
        const cols = groups.map((g) => {
            const halves = SIDES.map((dir) => {
                const x = g[dir];
                const seg = (cls, cents) => (cents ? `<i class="${cls}" style="height:${high(cents)}"></i>` : '');
                const amount = x.cents && told[dir].includes(g.a) ? `<strong class="${per !== 'day' ? '' : g.a <= 2 ? 'l' : g.a >= last - 1 ? 'r' : ''}">${esc(short(x.cents))}</strong>` : '';
                return `<span class="fpj-half ${dir} ${toneOf(dir)}" style="height:calc(var(--bar-h) * ${(most[dir] / all).toFixed(4)} + 1.1rem)">${seg('fix', x.fix)}${seg('var', x.vari)}${amount}</span>`;
            }).join('');
            const date = `${month}-${pad2(g.a)}`; const to = `${month}-${pad2(g.b)}`;
            const label = per === 'day' ? `<b>${axis.includes(g.a) ? g.a : '&nbsp;'}</b>` : `<b>${g.a === g.b ? g.a : `${g.a}–${g.b}`}</b><small>${esc(monthWord(Number(month.slice(5))))}</small>`;
            const inner = `${halves}<span class="fpj-day-l">${label}</span>`;
            const when = g.a === g.b ? fmt(date, { day: 'numeric', month: 'long' }) : `${g.a}–${fmt(to, { day: 'numeric', month: 'long' })}`;
            const said = SIDES.filter((dir) => g[dir].cents).map((dir) => T(`fpj_both_a_${dir}`, { v: money(g[dir].cents) })).join(', ');
            const aria = said ? `${when}: ${said}` : when;
            const on = sel === g.a;
            const cls = ['fpj-col', 'two', on ? 'sel' : '', today >= date && today <= to ? 'today' : ''].filter(Boolean).join(' ');
            return said ? `<button type="button" class="${cls}" data-act="fin-pj-day" data-dir="both" data-value="${g.a}" data-to="${g.b}" aria-pressed="${on}" aria-label="${esc(aria)}">${inner}</button>` : `<div class="${cls}" role="img" aria-label="${esc(aria)}">${inner}</div>`;
        }).join('');
        const chooser = `<div class="fpj-look tight" role="group" aria-label="${esc(T('fpj_per_aria'))}">${PERS.map((v) => `<button type="button" data-act="fin-pj-per" data-value="${v}" aria-pressed="${per === v}">${esc(T(`fpj_per_${v}`))}</button>`).join('')}</div>`;
        const hint = T(per === 'biweek' && !anchor ? 'fpj_per_h_biweek1' : `fpj_per_h_${per}`);
        return `${chooser}<div class="fpj-bars both ${per}" role="group" aria-label="${esc(T('fpj_both_aria', { m: K.monthName(month) }))}" data-keepx="pj-both-${month}-${per}"><div class="fpj-bars-in" style="--n:${groups.length}">${cols}</div></div><p class="fpj-small fpj-mid">${esc(hint)}</p>`;
    }
    function calBoth(d, view) {
        const centsOf = (e) => (view === 'all' ? e.amountCents : e.mineCents);
        const list = d.entries.filter((e) => !e.skipped && e.date.slice(0, 7) === P.month && centsOf(e) > 0);
        if (!list.length) return '';
        const sideOf = (e) => (e.dir === 'in' ? 'in' : 'out');
        const cells = {}; const total = { in: noSide(), out: noSide() };
        list.forEach((e) => {
            const c = cells[dayOf(e.date)] || (cells[dayOf(e.date)] = {});
            const cents = centsOf(e); const one = { cents, fix: isFix(e.type) ? cents : 0, vari: isFix(e.type) ? 0 : cents };
            addSide(c[sideOf(e)] || (c[sideOf(e)] = noSide()), one);
            addSide(total[sideOf(e)], one);
        });
        const look = lookNow();
        const picked = P.calDay && P.calDay.dir === 'both' ? P.calDay : null;
        const inPick = (n) => !!picked && n >= picked.d && n <= (picked.to || picked.d);
        const sel = picked && Object.keys(cells).some((n) => inPick(Number(n))) ? picked.d : 0;
        const rows = sel ? `<div class="fpj-day">${list.filter((e) => inPick(dayOf(e.date))).map((e) => `<p><span><b>${esc(e.name || T(`fpj_from_${e.src}`))}</b><small>${esc(`${dayText(e.date)} · ${T(isFix(e.type) ? 'fpj_ty_fixed' : 'fpj_ty_variable')}`)}</small></span><strong class="${e.dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${e.dir === 'in' ? '+' : '−'}${esc(money(centsOf(e)))}</strong></p>`).join('')}</div>` : '';
        const paid = d.items.find((i) => i.freq === 'biweek' && i.start);
        const key = (dir) => { const x = total[dir]; const line = (cls, text, cents) => `<span><i class="${cls}"></i>${esc(T(text))} <b>${esc(money(cents))}</b></span>`; return `<div class="${toneOf(dir)}"><p><span>${esc(T(`fpj_both_${dir}`))}</span><strong class="${dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${esc(money(x.cents))}</strong></p>${line('fix', 'fpj_ty_fixed', x.fix)}${line('var', 'fpj_ty_variable', x.vari)}</div>`; };
        return `<section class="fpj-calcard">${lookSwitch(look)}${look === 'bars' ? barsBoth(P.month, cells, sel, paid ? paid.start : '') : calendarBoth(P.month, cells, sel)}<div class="fpj-leg two">${SIDES.map(key).join('')}</div>${rows}</section>`;
    }
    // ---- Mi mes › «Registros»: en lista o en tarjetas, se contraen y se filtran (Daniel, 2026-12-30) ----
    const REG_LOOK = 'fin.projrec'; const REG_OPEN = 'fin.projrecopen';
    const regLook = () => (H.store.get(REG_LOOK, 'cards') === 'list' ? 'list' : 'cards');
    const regOpen = () => H.store.get(REG_OPEN, '1') !== '0';
    function noFilter() { return { dir: 'all', type: '', state: '', acc: '', cls: '', who: '', q: '', more: false }; }
    const REG_KEYS = ['type', 'state', 'acc', 'cls', 'who'];
    const regVal = {
        type: (e) => e.type || '',
        state: (e) => (e.skipped ? 'skip' : e.done ? 'done' : e.date <= K.localDate() ? 'due' : 'next'),
        acc: (e) => e.account || '',
        cls: (e) => (e.dir === 'out' && e.classId ? e.classId : ''),
        who: (e) => e.who || 'mine',
    };
    const regActive = () => REG_KEYS.filter((k) => P.flt[k]).length + (P.flt.q.trim() ? 1 : 0);
    const askable = (e) => planDone() && due(e) && !K.paused();
    function regName(k, v, d, partner) {
        if (k === 'type') return T(`fpj_ty_${v}`);
        if (k === 'state') return T(`fpj_reg_st_${v}`);
        if (k === 'acc') return K.accName(v);
        if (k === 'cls') return className(d.config.classes.find((c) => c.id === v));
        return v === 'other' ? partner : T(v === 'both' ? 'fpj_reg_both' : 'fpj_me');
    }
    // lo que se puede buscar de un renglón: nombre, etiquetas, fecha y cantidad. La escritura es la de todo SGN (coma, $ antes, @ después)
    function regPasses(e, d, view, partner) {
        const f = P.flt;
        if (f.dir !== 'all' && e.dir !== f.dir) return false;
        if (REG_KEYS.some((k) => f[k] && regVal[k](e) !== f[k])) return false;
        if (!f.q.trim()) return true;
        const text = [e.name || T('fpj_from_card'), e.classId ? regName('cls', e.classId, d, partner) : '', tagsOf(e, d, partner), e.type ? T(`fpj_ty_${e.type}`) : '', dayText(e.date), fmt(e.date, { day: 'numeric', month: 'long' }), money(view === 'all' ? e.amountCents : e.mineCents)].join(' ');
        return window.SearchSyntax ? window.SearchSyntax.matches('contains', f.q, text) : text.toLowerCase().includes(f.q.trim().toLowerCase());
    }
    // lista compacta: un renglón por pago; lo demás se abre al tocarlo
    function regRows(list, view) {
        return `<div class="fpj-rlist">${list.map((e) => {
            const open = P.row === e.key; const inn = e.dir === 'in';
            return `<div class="fpj-r${e.skipped ? ' off' : ''}"><button type="button" class="fpj-rline" data-act="fin-pj-row" data-value="${esc(e.key)}" aria-expanded="${open}"><time datetime="${e.date}"><b>${dayOf(e.date)}</b><small>${esc(monthWord(Number(e.date.slice(5, 7))))}</small></time><span class="fpj-rn"><b>${esc(e.name || T('fpj_from_card'))}</b>${askable(e) ? `<em>${esc(T('fpj_reg_ask'))}</em>` : e.done ? `<i aria-label="${esc(T('fpj_done'))}">✓</i>` : ''}</span><strong class="${inn ? 'fpj-inc' : 'fpj-exp'}">${inn ? '+' : '−'}${e.estimate ? '≈' : ''}${esc(money(view === 'all' ? e.amountCents : e.mineCents))}</strong></button>${open ? actions(e) : ''}</div>`;
        }).join('')}</div>`;
    }
    function regList(d, view, partner) {
        const list = d.entries.filter((e) => regPasses(e, d, view, partner));
        const centsOf = (e) => (view === 'all' ? e.amountCents : e.mineCents);
        const sumDir = (dir) => list.filter((e) => e.dir === dir && !e.skipped).reduce((n, e) => n + centsOf(e), 0);
        const filtered = P.flt.dir !== 'all' || regActive() > 0;
        const sum = filtered ? `<p class="fpj-small fpj-mid" role="status">${esc(T('fpj_reg_sum', { n: list.length, t: d.entries.length }))}${['in', 'out'].map((dir) => (sumDir(dir) ? ` · <span class="${dir === 'in' ? 'fpj-inc' : 'fpj-exp'}">${dir === 'in' ? '+' : '−'}${esc(money(sumDir(dir)))}</span>` : '')).join('')}</p>` : '';
        if (!list.length) return `${sum}<p class="mi-muted fpj-mid">${esc(T('fpj_reg_none'))}</p>`;
        return `${sum}${regLook() === 'list' ? regRows(list, view) : entriesHtml(d, view, partner, list)}`;
    }
    const REG_IC = {
        all: '<path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"/>', in: '<path d="M12 4v10M7.5 10 12 14.5 16.5 10M5 19h14"/>', out: '<path d="M12 15V5M7.5 9 12 4.5 16.5 9M5 19h14"/>',
        funnel: '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>', list: '<path d="M4 6h16M4 12h16M4 18h16"/>', cards: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/>',
        pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    };
    function regFilters(d, partner) {
        const f = P.flt; const n = regActive();
        const dirs = `<div class="fin-views" role="group" aria-label="${esc(T('fpj_reg_dir_aria'))}">${['all', 'in', 'out'].map((v) => `<button type="button" data-act="fin-pj-regdir" data-value="${v}" aria-pressed="${f.dir === v}" aria-label="${esc(T(`fpj_reg_dir_${v}`))}">${ic(REG_IC[v])}${f.dir === v ? `<span>${esc(T(`fpj_reg_dir_${v}`))}</span>` : ''}</button>`).join('')}</div>`;
        const more = `<button type="button" class="fpj-reg-more" data-act="fin-pj-regmore" aria-expanded="${f.more}">${ic(REG_IC.funnel)}<span>${esc(T('fpj_reg_filters'))}</span>${n ? `<b>${n}</b>` : ''}</button>`;
        let panel = '';
        if (f.more) {
            const pool = d.entries.filter((e) => f.dir === 'all' || e.dir === f.dir);
            const groups = REG_KEYS.map((k) => {
                if (k === 'who' && !d.shared) return '';
                const values = Array.from(new Set(pool.map(regVal[k]).filter(Boolean)));
                if (f[k] && !values.includes(f[k])) values.push(f[k]);
                if (values.length < 2 && !f[k]) return '';
                return `<div class="fpj-reg-g"><small>${esc(T(`fpj_reg_g_${k}`))}</small><div class="fin-chiprow" role="group" aria-label="${esc(T(`fpj_reg_g_${k}`))}" data-keepx="pj-reg-${k}">${values.map((v) => `<button type="button" data-act="fin-pj-regf" data-k="${k}" data-value="${esc(v)}" aria-pressed="${f[k] === v}">${esc(regName(k, v, d, partner))}</button>`).join('')}</div></div>`;
            }).join('');
            panel = `<div class="fpj-reg-p"><input id="mi-fin-pj-regq" type="search" data-ff="pjRegQ" value="${esc(f.q)}" placeholder="${esc(T('fpj_reg_q_ph'))}" aria-label="${esc(T('fpj_reg_q'))}" autocomplete="off" enterkeyhint="search">${groups}${n || f.dir !== 'all' ? `<button type="button" class="fc-link" data-act="fin-pj-regclear">${esc(T('fpj_reg_clear'))}</button>` : ''}</div>`;
        }
        return `<div class="fpj-reg-f">${dirs}${more}</div>${panel}`;
    }
    function regHtml(d, view, partner) {
        if (!d.entries.length) return '';
        const open = regOpen(); const look = regLook();
        const waiting = d.entries.filter(askable).length;
        const sw = `<div class="fpj-look tight" role="group" aria-label="${esc(T('fpj_reg_viewaria'))}">${['list', 'cards'].map((v) => `<button type="button" data-act="fin-pj-regview" data-value="${v}" aria-pressed="${look === v}" aria-label="${esc(T(`fpj_reg_${v}`))}">${ic(REG_IC[v])}${look === v ? esc(T(`fpj_reg_${v}`)) : ''}</button>`).join('')}</div>`;
        const head = `<div class="fpj-reg-h"><button type="button" class="fpj-reg-t" data-act="fin-pj-reg" aria-expanded="${open}"><b>${esc(T('fpj_reg'))}</b><span>${d.entries.length}</span><i aria-hidden="true">${open ? '⌃' : '⌄'}</i></button>${open ? sw : waiting ? `<em>${esc(T('fpj_reg_due', { n: waiting }))}</em>` : ''}</div>`;
        return `<section class="fpj-reg">${head}${open ? `${regFilters(d, partner)}<div id="mi-fin-pj-reg">${regList(d, view, partner)}</div>` : ''}</section>`;
    }
    const fabBtn = () => (K.paused() ? '' : `<button type="button" class="fpj-fab" data-act="fin-pj-fab">${ic(REG_IC.pen)}<span>${esc(T('fpj_fab'))}</span></button>`);
    const fabSpace = () => (K.paused() ? '' : '<div class="fpj-fab-space" aria-hidden="true"></div>'); // el hueco del final, para que el botón flotante no tape lo último
    // el botón flotante pregunta qué y abre la pantalla que toca; al editar, si hay varios se escoge cuál
    function regSheet(m, shell) {
        const d = data(P.month); const items = (d && d.items) || [];
        const of = (dir) => items.filter((i) => i.dir === dir);
        if (m.pick) {
            const rows = of(m.pick).map((it) => `<button type="button" data-act="fin-pj-edit" data-id="${it.id}"><span><b>${esc(it.name)}</b><small>${esc(itemSub(it))}</small></span><strong class="${m.pick === 'in' ? 'fpj-inc' : 'fpj-exp'}">${esc(money(mineOf(it.amountCents, it.who, it.pct)))}</strong></button>`).join('');
            return shell(`<h2>${esc(T(`fpj_fab_which_${m.pick}`))}</h2><div class="fpj-pickl">${rows}</div><button type="button" class="mi-btn ghost block" data-act="fin-pj-fab">‹ ${esc(T('fpj_fab_back'))}</button>`);
        }
        const big = (act, dir, value, icon, key, none) => `<button type="button" class="fpj-choice fpj-tone ${dir}" data-act="${act}"${value ? ` data-value="${value}"` : ''}${none ? ' disabled' : ''}>${ic(icon)}<span>${esc(T(key))}</span></button>`;
        return shell(`<h2>${esc(T('fpj_fab_q'))}</h2><div class="fpj-choices">${big('fin-pj-new-in', 'in', '', REG_IC.plus, 'fpj_fab_new_in')}${big('fin-pj-new-out', 'out', '', REG_IC.plus, 'fpj_fab_new_out')}${big('fin-pj-regpick', 'in', 'in', REG_IC.pen, 'fpj_fab_ed_in', !of('in').length)}${big('fin-pj-regpick', 'out', 'out', REG_IC.pen, 'fpj_fab_ed_out', !of('out').length)}</div><button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('cancel'))}</button>`);
    }
    // ---- la tarjeta de «Mi mes»: tres vistas de las mismas cifras y ella escoge (Daniel, 2026-12-30): el resultado primero, en escalera o una sola barra ----
    const MM_IC = { top: ic('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10h8M8 14h5"/>'), steps: ic('<path d="M3 20h18M5 20v-5h3v5M11 20V9h3v11M17 20V4h3v16"/>'), bar: ic('<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M13 9v6"/>') };
    const MM_PEN = ic('<path d="M4 20h4L19 9l-4-4L4 16z"/>');
    const mmAmt = (cents) => money(cents).replace(/\.00$/, '');
    function mmStairs(x, names, texts) {
        const W = 340; const Hh = 180; const top = 22; const bot = 22; const total = x.ini + x.inn; const end = x.closing;
        let hi = Math.max(0, x.ini, total, end); let lo = Math.min(0, x.ini, total, end);
        if (hi === lo) hi = lo + 100;
        const gap = (hi - lo) * 0.04; hi += gap; if (lo < 0) lo -= gap;
        const y = (v) => Math.round((top + ((hi - v) * (Hh - top - bot)) / (hi - lo)) * 10) / 10;
        const cols = [
            [names[0], 0, x.ini, 'ini', mmAmt(x.ini), x.ini],
            [names[1], x.ini, total, 'in', texts[0], total],
            [names[2], end, total, 'out', texts[1], end],
            [T(x.past ? 'mm_closed_s' : end < 0 ? 'mm_miss' : 'mm_end_s'), 0, end, end < 0 ? 'short' : 'end', mmAmt(Math.abs(end)), end],
        ];
        const step = W / 4; const wid = 56;
        const parts = cols.map(([name, a, b, cls, text, link], i) => {
            const px = i * step + (step - wid) / 2; const y1 = y(Math.max(a, b)); const h = Math.max(2, y(Math.min(a, b)) - y1);
            const join = i < 3 ? `<line class="join" x1="${px + wid}" x2="${px + step}" y1="${y(link)}" y2="${y(link)}"/>` : '';
            return `<rect class="${cls}" x="${px}" y="${y1}" width="${wid}" height="${h}" rx="5"/>${join}<text class="v${text.length > 11 ? ' sm' : ''}" x="${px + wid / 2}" y="${y1 - 6}" text-anchor="middle">${esc(text)}</text><text x="${px + wid / 2}" y="${Hh - 5}" text-anchor="middle">${esc(name)}</text>`;
        }).join('');
        return `<svg class="fpj-stairs" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(T('mm_stairs_aria'))}"><line class="zero" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>${parts}</svg>`;
    }
    function mmCard(x) {
        const stored = H.store.get(MM_KEY, 'top'); const view = MM_VIEWS.includes(stored) ? stored : 'top';
        const neg = x.closing < 0; const end = x.past ? x.closing : Math.abs(x.closing); const total = x.ini + x.inn;
        const names = (x.past ? ['mm_ini_p', 'mm_in_p', 'mm_out_p'] : ['mm_ini', 'mm_in', 'mm_out']).map((k) => T(k));
        const texts = [`${x.inn > 0 ? '+' : ''}${mmAmt(x.inn)}`, `${x.out > 0 ? '−' : ''}${mmAmt(x.out)}`];
        const pick = `<span class="fpj-mmpick" role="group" aria-label="${esc(T('mm_aria'))}">${MM_VIEWS.map((v) => `<button type="button" data-act="fin-pj-mm" data-value="${v}" aria-pressed="${view === v}" aria-label="${esc(T(`mm_${v}`))}">${MM_IC[v]}${view === v ? `<span>${esc(T(`mm_${v}`))}</span>` : ''}</button>`).join('')}</span>`;
        const head = `<div class="fpj-mmhead"><span class="fpj-mmper">${esc(x.period)}</span>${pick}</div>`;
        const big = (label, cents, bad) => `<p class="fpj-mmlbl">${esc(label)}</p><p class="fc-big${bad ? ' neg' : ''}">${esc(money(cents))}</p>`;
        const split = (cls) => `<span class="fpj-mmbar ${cls}" aria-hidden="true"><i class="s" style="flex:${Math.max(0, Math.min(x.out, total))}"></i><i class="q" style="flex:${Math.max(0, x.closing)}"></i></span>`;
        // «Cambiar con cuánto empiezo» (mes que viene): en «Resultado» es la casilla misma, con lápiz; en las otras dos, un enlace abajo
        const change = x.edit && view !== 'top' ? `<button type="button" class="fpj-link" data-act="fin-pj-opening">${esc(T('mm_edit'))}</button>` : '';
        const tail = `${x.note ? `<p class="fpj-mmnote">${esc(x.note)}</p>` : ''}${change}${x.foot}`;
        let body;
        if (view === 'top') {
            const cell = (label, text, cls) => `<div><span>${esc(label)}</span><b class="${cls}">${esc(text)}</b></div>`;
            body = `<div class="fpj-mmtop${neg ? ' bad' : ''}">${head}${big(x.phrase, end, neg)}</div><div class="fpj-mm3">${x.edit ? `<button type="button" data-act="fin-pj-opening" aria-label="${esc(T('mm_edit'))}"><span>${esc(names[0])} ${MM_PEN}</span><b class="${x.ini < 0 ? 'fpj-exp' : ''}">${esc(mmAmt(x.ini))}</b></button>` : cell(names[0], mmAmt(x.ini), x.ini < 0 ? 'fpj-exp' : '')}${cell(names[1], texts[0], x.inn ? 'fpj-inc' : '')}${cell(names[2], texts[1], x.out ? 'fpj-exp' : '')}</div>${split('thin')}${tail ? `<div class="fpj-mmtail">${tail}</div>` : ''}`;
        } else if (view === 'steps') {
            body = `<div class="fpj-mmbody">${head}${big(x.phrase, end, neg)}${mmStairs(x, names, texts)}${tail}</div>`;
        } else {
            body = `<div class="fpj-mmbody">${head}${big(T(x.past ? 'mm_had' : 'mm_will'), total, total < 0)}<p class="fpj-mmsum">${esc(names[0])} <b>${esc(mmAmt(x.ini))}</b> + ${esc(names[1].toLowerCase())} <b>${esc(mmAmt(x.inn))}</b></p>${split('tall')}<div class="fpj-mmpar"><p><small>${esc(names[2])}</small><strong class="${x.out ? 'fpj-exp' : ''}">${x.out > 0 ? '−' : ''}${esc(money(x.out))}</strong></p><p class="r"><small>${esc(T(x.past ? 'mm_closed' : neg ? 'mm_short' : 'mm_end'))}</small><strong class="q ${neg ? 'fpj-exp' : 'fpj-inc'}">${esc(money(end))}</strong></p></div>${tail}</div>`;
        }
        return `<section class="mi-card fpj-mm">${body}</section>`;
    }
    // ---- Mi mes: día por día, y al llegar el día se dice cuánto fue ----
    function mineStep(d) {
        const off = K.paused(); const r = d.real; // `real`: la misma cuenta que el «Resumen»
        const adds = off ? '' : `<div class="fpj-two">${bigBtn('fin-pj-new-in', T('fpj_add_in_s'), '', true)}${bigBtn('fin-pj-new-out', T('fpj_add_out_s'), '', true)}</div>`;
        const empty = !d.items.length && !d.entries.length;
        const note = `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_empty'))}</p></section>`;
        if (empty && !r) return `${note}${adds}`;
        const partner = d.config.partner || T('fpj_other');
        const view = d.shared ? P.view : 'mine';
        // Daniel, 2026-12-30: «inicias con tanto, ingresos proyectados, egresos proyectados y, si sale según el plan, cierras con tanto».
        // Un mes que ya pasó sigue contando lo que de verdad pasó; lo de «hoy» vive en Análisis › Resumen
        const past = !!r && r.kind === 'past'; const closing = past ? r.closingCents : d.closingCents;
        const canEdit = !off && (!r || r.kind === 'next'); // «Empiezas con» solo se cambia en un mes que todavía no llega: en los demás manda lo anotado
        const opening = P.opening && canEdit
            ? `<form class="fin-panel" id="mi-fin-pj-open-form" novalidate>${fieldInput('mi-fin-pj-open', 'pjOpening', T('fpj_start_l'), P.opening.value, 'inputmode="decimal" data-money maxlength="20"', T('fpj_start_h'))}${err(P.opening.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small">${esc(T('f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-opening-cancel">${esc(T('cancel'))}</button></div></form>`
            : '';
        const m = K.monthName(P.month); const t = d.tally || d.totals; const since = (d.tally && d.tally.since) || '';
        const warn = !past && d.short ? T('fpj_short', { d: shortDay(d.short.date), v: money(d.short.cents) }) : '';
        const from = !past && since ? Number(since.slice(8)) : 1;
        const hero = mmCard({
            past, closing, ini: past ? r.openingCents : d.openingCents, inn: past ? r.inCents : t.inCents, out: past ? r.outCents : t.outCents,
            phrase: past ? T('fpj_closed', { m }) : T(closing < 0 ? 'fpj_pl_short' : P.month < K.curMonth() ? 'fpj_pl_was' : 'fpj_pl_close', { m }),
            period: T('mm_period', { a: from, b: new Date(Date.UTC(Number(P.month.slice(0, 4)), Number(P.month.slice(5, 7)), 0)).getUTCDate() }),
            note: from > 1 ? T('mm_since', { d: shortDay(since) }) : '',
            edit: canEdit && !P.opening, foot: `${opening}${warn ? `<div class="fin-warn" role="alert">${esc(warn)}</div>` : ''}`,
        });
        if (empty) return `${hero}${note}${adds}`;
        const toggle = d.shared ? chips('fin-pj-view', 'view', [['mine', T('fpj_mine')], ['all', T('fpj_all')]], view, T('fpj_view_aria')) : '';
        return `<div class="fpj-duo"><div class="fpj-side">${hero}${toggle}${view === 'all' ? people(d, partner) : ''}${fabBtn()}</div><div class="fpj-side">${calBoth(d, view)}</div></div>${regHtml(d, view, partner)}${fabSpace()}`;
    }
    function people(d, partner) {
        const t = d.totals; const r = d.real; const them = t.otherInCents - t.otherOutCents;
        const past = !!r && r.kind === 'past'; const me = past ? r.closingCents : d.closingCents; // lo mío: la misma cuenta que arriba
        const col = (name, rows) => `<div class="fpj-person"><b>${esc(name)}</b>${rows.map(([label, v, cls]) => `<p><span>${esc(label)}</span><strong class="${cls || ''}">${esc(money(v))}</strong></p>`).join('')}</div>`;
        return `<section class="mi-card"><div class="fpj-people">${col(T('fpj_me'), [[T('fpj_p_in'), past ? r.inCents : (d.tally || t).inCents], [T('fpj_p_out_me'), past ? r.outCents : (d.tally || t).outCents], [T('fpj_p_left_me'), me, me < 0 ? 'fpj-neg' : 'fpj-inc']])}${col(partner, t.otherInCents ? [[T('fpj_p_in'), t.otherInCents], [T('fpj_p_out'), t.otherOutCents], [T('fpj_p_left'), them, them < 0 ? 'fpj-neg' : 'fpj-inc']] : [[T('fpj_p_out'), t.otherOutCents]])}</div>${t.otherInCents ? '' : `<p class="fpj-small">${esc(T('fpj_p_hint'))}</p>`}${t.bothCents ? `<p class="fpj-small">${esc(T('fpj_p_both', { v: money(t.bothCents) }))}</p>` : ''}<p class="fpj-small">${esc(T('fpj_private'))}</p></section>`;
    }
    function tagsOf(e, d, partner) {
        const cfg = d.config; const tags = [];
        if (e.src !== 'item') tags.push(T(`fpj_from_${e.src}`));
        else if (e.dir === 'out') { const c = cfg.classes.find((x) => x.id === e.classId); if (c && className(c) !== e.name) tags.push(className(c)); }
        if (e.late) tags.push(T('fpj_late'));
        if (e.estimate) tags.push(T('fpj_est'));
        if (e.changed) tags.push(T('fpj_changed'));
        if (e.shifted) tags.push(T('fpj_shifted', { d: shortDay(e.was) }));
        else if (e.moved && !e.late) tags.push(T('fpj_moved', { d: shortDay(e.base) }));
        if (e.who === 'other') tags.push(T(e.dir === 'in' ? 'fpj_who_other_in' : 'fpj_who_other', { n: partner }));
        else if (e.who === 'both') tags.push(T('fpj_who_both', { p: e.pct }));
        if (e.done) tags.push(T('fpj_done'));
        if (e.skipped) tags.push(T('fpj_skipped'));
        return tags.join(' · ');
    }
    // lo que se escoge al confirmar ese renglón manda; si no, lo guardado en la partida; si no, lo último que se usó
    const accOf = (e) => (P.accKey === e.key ? P.acc : (e && e.account) || P.acc);
    const accIn = (e) => (accOf(e) === 'cash' ? 'cash' : 'debit');
    // El día que toca un ingreso: «¿Cuánto llegó?» (completo u otra cantidad); al confirmar queda anotado en Mis movimientos
    const due = (e) => e.src === 'item' && e.dir === 'in' && !e.done && !e.skipped && e.mineCents > 0 && e.date <= K.localDate() && e.date.slice(0, 7) === K.curMonth();
    // con la proyección sin completar no se anota lo que ya pasó: eso ya es operar (candado de mi-fin.js)
    const planDone = () => !(F.status && F.status.plan && !F.status.plan.ready);
    function askBox(e) {
        if (!planDone() || !due(e) || K.paused() || P.row === e.key) return '';
        if (P.ask && P.ask.key === e.key) return `<form class="fpj-ask" id="mi-fin-pj-got-form" novalidate>${fieldInput('mi-fin-pj-got', 'pjGot', T('fpj_ask_amount'), P.ask.value, 'inputmode="decimal" data-money maxlength="20"')}<p class="fin-lbl">${esc(T('fpj_got_in'))}</p>${chips('fin-pj-acc', 'acc', ['cash', 'debit'].map((a) => [a, K.accName(a)]), accIn(e), T('fpj_got_in'))}${err(P.ask.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small" ${P.ask.busy ? 'disabled' : ''}>${esc(T(P.ask.busy ? 'f_saving' : 'fpj_ask_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-got-cancel">${esc(T('cancel'))}</button></div></form>`;
        return `<div class="fpj-ask"><b>${esc(T('fpj_ask_in'))}</b><div class="fpj-acts"><button type="button" class="mi-btn small" data-act="fin-pj-got" data-value="${esc(e.key)}">${esc(T('fpj_ask_full'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-got-other" data-value="${esc(e.key)}">${esc(T('fpj_ask_other'))}</button></div></div>`;
    }
    function entriesHtml(d, view, partner, list) {
        let last = ''; let html = '';
        for (const e of list) {
            if (e.date !== last) { last = e.date; html += `<p class="fin-lbl">${esc(dayText(e.date))}</p>`; }
            const open = P.row === e.key;
            const cents = view === 'all' ? e.amountCents : e.mineCents;
            const inn = e.dir === 'in';
            const left = d.real && d.real.kind === 'past' ? e.afterCents : e.balanceCents; // «queda»: según el plan, como la cuenta de arriba
            html += `<div class="fpj-row${e.skipped ? ' off' : ''}"><button type="button" class="fpj-line" data-act="fin-pj-row" data-value="${esc(e.key)}" aria-expanded="${open}"><span class="fpj-main"><b>${esc(e.name || T('fpj_from_card'))}</b><small>${esc(tagsOf(e, d, partner))}</small></span><span class="fpj-amt"><strong class="${inn ? 'fpj-inc' : 'fpj-exp'}">${inn ? '+' : '−'}${e.estimate ? '≈' : ''}${esc(money(cents))}</strong>${view === 'mine' && left !== null ? `<small class="${left < 0 ? 'fpj-neg' : ''}">${esc(T('fpj_saldo', { v: money(left) }))}</small>` : ''}</span></button>${askBox(e)}${open ? actions(e) : ''}</div>`;
        }
        return `<div class="fpj-list">${html}</div>`;
    }
    function actions(e) {
        if (K.paused()) return '';
        if (e.src !== 'item') return `<div class="fpj-acts"><button type="button" class="mi-btn small ghost" data-act="fin-pj-origin" data-value="${e.src}" data-id="${e.id}">${esc(T('fpj_open'))}</button></div>`;
        if (P.amtKey === e.key) return `<form class="fin-panel" id="mi-fin-pj-amt-form" novalidate>${fieldInput('mi-fin-pj-amt', 'pjAmtDay', T('fpj_amount_l'), P.amt, 'inputmode="decimal" data-money maxlength="20"', T('fpj_amount_h'))}${err(P.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small">${esc(T('f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-amount-cancel">${esc(T('cancel'))}</button></div></form>`;
        const canDone = planDone() && !e.done && !e.skipped && e.date <= K.localDate() && e.mineCents > 0;
        const accounts = e.dir === 'in' ? ['cash', 'debit'] : ['cash', 'debit', 'credit'];
        const acc = accounts.includes(accOf(e)) ? accOf(e) : 'debit';
        const done = canDone ? `<p class="fin-lbl">${esc(T(e.dir === 'in' ? 'fpj_got_in' : 'fpj_paid_with'))}</p>${chips('fin-pj-acc', 'acc', accounts.map((a) => [a, K.accName(a)]), acc, T('fpj_paid_with'))}<button type="button" class="mi-btn small" data-act="fin-pj-done" data-value="${esc(e.key)}">${esc(T('fpj_happened'))}</button>` : '';
        const rest = e.done ? `<button type="button" class="mi-btn small ghost" data-act="fin-pj-undone" data-value="${esc(e.key)}">${esc(T('fpj_undo'))}</button>`
            : `<button type="button" class="mi-btn small ghost" data-act="fin-pj-amount" data-value="${esc(e.key)}">${esc(T('fpj_amount_day'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-skip" data-value="${esc(e.key)}">${esc(T(e.skipped ? 'fpj_unskip' : 'fpj_skip'))}</button>`;
        return `<div class="fpj-open">${done}${err(P.error)}${canMove(e) ? moveBox(e, false) : ''}<div class="fpj-acts">${rest}<button type="button" class="mi-btn small ghost" data-act="fin-pj-edit" data-id="${e.id}">${esc(T('fpj_edit_item'))}</button></div></div>`;
    }

    // ============ ANÁLISIS › PROYECCIÓN: qué está pasando (solo se ve) ============
    const plannedClosing = (d) => d.entries.filter((e) => !e.skipped && (!!d.real || !d.tally || e.date >= d.tally.since)).reduce((n, e) => {
        const cents = e.planCents === undefined ? e.mineCents : mineOf(e.planCents, e.who, e.pct);
        return n + (e.dir === 'in' ? cents : -cents);
    }, d.real ? d.real.openingCents : d.openingCents);
    function observations(d) {
        const out = []; const byId = new Map(d.items.map((i) => [i.id, i]));
        for (const e of d.entries) {
            const it = e.src === 'item' && e.done && e.changed ? byId.get(e.id) : null;
            if (!it) continue;
            const plan = mineOf(e.planCents === undefined ? it.amountCents : e.planCents, it.who, it.pct); const diff = e.mineCents - plan;
            if (!diff) continue;
            const inn = e.dir === 'in';
            out.push([inn ? diff < 0 : diff > 0, T(inn ? (diff < 0 ? 'fpj_a_in_less' : 'fpj_a_in_more') : (diff > 0 ? 'fpj_a_out_more' : 'fpj_a_out_less'), { n: e.name, v: money(Math.abs(diff)) }), T(inn ? 'fpj_a_in_line' : 'fpj_a_out_line', { a: money(plan), b: money(e.mineCents) })]);
        }
        if (P.month === K.curMonth()) {
            const late = Array.from(new Set(d.entries.filter((e) => e.src === 'item' && !e.done && !e.skipped && e.mineCents > 0 && e.date < K.localDate()).map((e) => e.name)));
            if (late.length) out.push([true, T('fpj_a_pending', { list: `${late.slice(0, 3).join(', ')}${late.length > 3 ? `… (+${late.length - 3})` : ''}` }), T('fpj_a_pending_d')]);
        }
        const income = incomeOf(d);
        if (income && d.actual) for (const x of d.config.dists) {
            const spent = d.actual.byDist[x.id] || 0;
            if (!spent) continue;
            const goal = Math.round(income * x.pct / 100); const over = spent > goal;
            out.push([over, T(over ? 'fpj_a_part_over' : 'fpj_a_part_ok', { n: distName(x), v: money(spent - goal) }), T('fpj_a_part_line', { a: money(spent), b: money(goal) })]);
        }
        if (d.real && d.real.dailyCents) out.push([false, T('fpj_a_daily', { v: money(d.real.dailyCents) }), T('fpj_a_daily_d')]);
        return out.sort((a, b) => Number(b[0]) - Number(a[0]));
    }
    const sayRow = (cls, mark, title, text) => `<div class="fpj-say"><i class="${cls}" aria-hidden="true">${mark}</i><div><b>${esc(title)}</b><span>${esc(text)}</span></div></div>`;
    function monthView() {
        const seg = chips('fin-pj-cmp', 'cmp', ['months', 'real', 'now'].map((v) => [v, T(`fpj_cmp_${v}`)]), P.cmp.mode, T('fpj_cmp_aria'));
        return `${seg}${P.cmp.mode === 'now' ? thisMonthView() : cmpView()}`;
    }
    function thisMonthView() {
        const d = data(P.month);
        if (!d) return `${monthChip(null)}${K.waiting('proj', P.month)}`;
        const go = K.paused() ? '' : bigBtn('fin-pj-plan', T('fpj_a_go'), '', true);
        if (!d.items.length && !d.entries.length) return `${monthChip(d)}<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_a_empty'))}</p></section>${go}`;
        const r = d.real; const now = K.curMonth();
        const closing = r ? r.closingCents : d.closingCents; const planned = plannedClosing(d);
        const label = P.month === now ? T('fpj_a_now', { d: Number(K.localDate().slice(8)) }) : T(P.month > now ? 'fpj_a_next_m' : 'fpj_a_past', { m: K.monthName(P.month) });
        const list = observations(d);
        const body = list.length ? `<div class="fpj-box">${list.map(([warn, title, text]) => sayRow(warn ? 'w' : '', warn ? '!' : '✓', title, text)).join('')}</div>`
            : `<p class="fin-lbl">${esc(T('fpj_a_how'))}</p><div class="fpj-box">${[1, 2, 3].map((n) => sayRow('', String(n), T(`fpj_a_s${n}`), T(`fpj_a_s${n}_d`))).join('')}</div>`;
        return `${monthChip(d)}${heroLine(label, money(closing), planned !== closing ? T('fpj_a_plan', { v: money(planned) }) : '', closing < 0)}${body}${go}`;
    }

    // ============ LAS PARTIDAS: el formulario corto y el de todas las opciones ============
    function summaryOf(it) {
        const r = it.rule || {}; const day = (d) => (d === 31 ? T('fpj_last_day') : d);
        if (it.freq === 'month') return T('fpj_s_month', { d: day(r.day) });
        if (EVERY_N[it.freq]) return T(`fpj_s_${it.freq}`, { d: day(r.day) });
        if (it.freq === 'fortnight') return T('fpj_s_fortnight', { a: day(r.days[0]), b: day(r.days[1]) });
        if (it.freq === 'week') return T('fpj_s_week', { w: weekday(r.weekday) });
        if (it.freq === 'biweek') return T('fpj_s_biweek');
        if (it.freq === 'days') return T('fpj_s_days', { l: r.days.map(day).join(', ') });
        if (it.freq === 'bymonth') return T('fpj_s_bymonth');
        if (it.freq === 'nth') return T('fpj_s_nth', { n: T(r.nth === -1 ? 'fpj_n_last' : `fpj_n_${r.nth}`), w: weekday(r.weekday) });
        if (it.freq === 'year') return T('fpj_s_year', { d: shortDay(`2024-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`) });
        return T('fpj_s_once', { d: K.dateLabel(r.date) });
    }
    const blankForm = (d) => ({ cfg: (d && d.config) || null, id: 0, dir: 'out', name: '', amount: '', type: 'fixed', classId: '', newName: '', newDist: 'need', freq: 'month', day: '1', day2: '31', weekday: '5', nth: '-1', month: '1', days: '', months: Array(12).fill(''), date: K.localDate(), start: '', end: '', adjust: 'prev', who: 'me', pct: '50', partner: (d && d.config.partner) || '', account: 'debit', anchor: '', hasEnd: '', endMode: 'month', count: '', endMonth: '', endPage: null, endTouched: false, scope: '', from: '', orig: 0, wasRepeats: false, left: 0, askScope: false, doneMonth: '', quick: false, concept: '', newConcept: '', distPick: '', per: 'each', said: {}, edit: '', other: false, error: '', busy: false });
    function formFrom(it, d) {
        const r = it.rule || {}; const f = blankForm(d);
        Object.assign(f, { id: it.id, dir: it.dir, name: it.name, amount: K.shortText(it.amountCents), type: it.type, classId: it.classId, freq: it.freq === 'once' && it.type === 'once' ? 'month' : it.freq, start: it.start, end: it.end, adjust: it.adjust, who: it.who, account: it.account || 'debit' });
        Object.assign(f, { said: { type: true }, orig: it.amountCents, wasRepeats: it.freq !== 'once', hasEnd: it.end ? 'yes' : repeats(it.type) ? 'no' : '', endMode: 'month', endMonth: it.end ? it.end.slice(0, 7) : '', left: it.left || 0 });
        if (it.who === 'both') f.pct = String(it.pct);
        if (r.day) f.day = String(r.day);
        if (EVERY_N[it.freq]) f.anchor = Array.from({ length: EVERY_N[it.freq] }, (_, i) => K.monthShift(K.curMonth(), i)).find((m) => monthNum(m) % EVERY_N[it.freq] === r.parity) || '';
        if (it.freq === 'fortnight') { f.day = String(r.days[0]); f.day2 = String(r.days[1]); }
        if (it.freq === 'days') f.days = r.days.join(', ');
        if (it.freq === 'bymonth') f.months = r.months.map((v) => (v ? String(v) : ''));
        if (r.weekday !== undefined) f.weekday = String(r.weekday);
        if (r.nth !== undefined) f.nth = String(r.nth);
        if (r.month) f.month = String(r.month);
        if (r.date) f.date = r.date;
        return f;
    }
    // ¿Cabe en el formulario corto sin perder nada de lo que ya tiene?
    const simple = (it) => (EVERY.includes(it.freq) || (it.freq === 'once' && !repeats(it.type))) && (it.type !== 'occasional' || it.freq === 'once') && it.who === 'me' && (it.adjust === 'prev' || (it.dir === 'out' && it.adjust === 'same')) && (it.freq === 'biweek' || !it.start);
    // los conceptos de ingreso: los suyos y los de siempre
    const concepts = (d) => Array.from(new Set((d ? d.items.filter((i) => i.dir === 'in').map((i) => i.name) : []).concat(CONCEPTS.map((k) => T(`fpj_c_${k}`)))));
    function quickForm(dir, distPick, item, d) {
        const f = item ? formFrom(item, d) : blankForm(d);
        Object.assign(f, { quick: true, dir, distPick: distPick || (item ? distOfClass(d.config, item.classId) : '') });
        // un gasto se queda en su día (el del 1 no se brinca al mes anterior); un ingreso sí se adelanta si cae en día inhábil
        // lo nuevo no trae NADA marcado: cada cosa la elige la persona (Daniel, 2026-12-30). `said` = lo que ya contestó
        if (!item) Object.assign(f, { day: '', day2: '', weekday: '', date: '', month: '' }, dir === 'out' ? { adjust: 'same' } : {});
        else if (dir === 'in') { f.concept = concepts(d).includes(item.name) ? item.name : '+'; f.newConcept = f.concept === '+' ? item.name : ''; }
        else { const c = classMap(d.config).get(item.classId); if (c && className(c) === item.name) f.name = ''; } // el nombre era el de la clasificación: si la cambia, cambia con ella
        // al editar se ve todo contestado de una vez, con «Cambiar» en cada cosa
        Object.assign(f, { wiz: item ? 2 : 1, calMonth: P.month, fast: !!item || fillNow() === 'fast', view: 'form', said: item ? { what: true, type: true, end: true, every: true, per: true, amount: true, days: true, how: true } : {} });
        if (item && dir === 'out' && !f.classId) delete f.said.what; // sin clasificación no está contestado: se pide al editar
        if (item && isNav(everyOf(f))) { const next = nextDate(f); if (next) f.calMonth = next.slice(0, 7); }
        return f;
    }
    function formView() {
        const f = P.form;
        const title = f.quick && f.view === 'done' ? T('fpj_fs_ok') : f.quick ? T(f.dir === 'in' ? (f.id ? 'fpj_edit_in' : 'fpj_new_in') : (f.id ? 'fpj_edit_out' : 'fpj_new_out')) : T(f.id ? 'fpj_editing' : 'fpj_new');
        const card = f.quick && f.fast && !!f.id && f.view !== 'done';
        const head = K.backRow('fin-pj-cancel', T('back'), card ? '' : title) + (card ? `<h1 class="mi-sr">${esc(title)}</h1>` : '');
        if (!f.cfg) { const d = data(P.month); if (d) { f.cfg = d.config; f.partner = d.config.partner || ''; } }
        if (!f.cfg) return head + K.waiting('proj', P.month);
        return head + (f.quick ? wizard(f) : fullFields(f));
    }
    const dayNum = (id, ff, key, value, hint) => fieldInput(id, ff, T(key), value, 'inputmode="numeric" maxlength="2"', hint ? T(hint) : '');
    const weekDays = () => [1, 2, 3, 4, 5, 6, 0].map((i) => [i, cap(weekday(i))]);
    const anchorChips = (f) => `<p class="fin-lbl">${esc(T('fpj_q_next'))}</p>${chips('fin-pj-chip', 'anchor', Array.from({ length: EVERY_N[f.freq] || 2 }, (_, i) => { const m = K.monthShift(K.curMonth(), i); return [m, cap(K.monthName(m))]; }), f.anchor, T('fpj_q_next'))}`;
    const saveRow = (f, label) => `${err(f.error)}<button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : f.id ? 'fpj_save_changes' : label))}</button>${wizEnd(f)}`;
    // ---- el corto, en tres pasos: qué es · cuánto · cuándo (tocando los días en el calendario) ----
    const whatName = (f) => (f.dir === 'in' ? (f.concept === '+' ? f.newConcept : f.concept).trim() : f.classId === '+' ? f.newName.trim() : f.name.trim() || (f.cfg.classes.some((c) => c.id === f.classId) ? className(f.cfg.classes.find((c) => c.id === f.classId)) : ''));
    const classIcon = (c) => WZ_IC[c.id] || WZ_IC[c.cat] || (c.dist === 'save' ? WZ_IC.save : c.dist === 'invest' ? WZ_IC.invret : WZ_IC.other_exp);
    const tile = (value, icon, label, on) => `<button type="button" class="fpj-tile" data-act="fin-pj-what" data-value="${esc(value)}" aria-pressed="${on}">${icon}<span>${esc(label)}</span></button>`;
    const PENCIL = ic('<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>');
    const tidy = (cents) => money(cents).replace(/\.00$/, '');
    function whenShort(f) {
        const every = everyOf(f);
        if (every === 'once') return shortDay(f.date);
        if (every === 'week') return cap(weekday(Number(f.weekday)));
        if (isNav(every)) return shortDay(nextDate(f)) || '—';
        if (every === 'fortnight') return f.day && f.day2 ? T('fpj_wz_and', { a: f.day, b: f.day2 }) : '—';
        return T('fpj_wz_dayn', { d: f.day });
    }
    function crumbValue(f, n) {
        if (n === 1) return whatName(f) || '—';
        if (n === 2) { const c = eachCents(f); return c ? tidy(c) : '—'; }
        return (f.id || f.wiz === 3) && f.said.days ? whenShort(f) : '—';
    }
    const wizTabs = (f) => `<div class="fpj-crumbs" role="group" aria-label="${esc(T('fpj_wz_steps'))}">${[1, 2, 3].map((n) => { const v = crumbValue(f, n); const done = f.wiz !== n && v !== '—'; return `<button type="button" class="${done ? 'done' : ''}" data-act="fin-pj-wiz" data-value="${n}" aria-pressed="${f.wiz === n}" aria-label="${esc(T('fpj_wz_crumb_aria', { s: T(`fpj_wz_step${n}`), v }))}"><small>${esc(T(`fpj_wz_step${n}`))}</small><b id="mi-fin-pj-crumb${n}">${esc(v)}</b>${done ? PENCIL : ''}</button>`; }).join('')}</div>`;
    const wizMain = (f, text) => `${err(f.error)}<button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(f.busy ? T('f_saving') : text)}</button>`;
    const wizEnd = (f) => (f.id ? `<button type="button" class="mi-btn danger block" data-act="fin-pj-del-ask">${esc(T(`fpj_del_${f.dir}`))}</button>` : '');
    function wizWhat(f) {
        if (f.dir === 'in') {
            const base = CONCEPTS.map((k) => [T(`fpj_c_${k}`), WZ_IC[k]]);
            const mine = concepts(data(P.month)).filter((n) => !base.some((b) => b[0] === n)).map((n) => [n, WZ_IC.custom]);
            const tiles = base.concat(mine).map(([n, icon]) => tile(n, icon, n, f.concept === n)).join('') + tile('+', WZ_IC.other, T('fpj_wz_other'), f.concept === '+');
            return `<h2 class="fpj-q">${esc(T('fpj_wz_what_in'))}</h2><div class="fpj-tiles">${tiles}</div>${f.concept === '+' ? `${fieldInput('mi-fin-pj-newconcept', 'pjNewConcept', T('fpj_concept_name'), f.newConcept, 'maxlength="40"')}${wizMain(f, T('fpj_wz_next'))}` : err(f.error)}`;
        }
        const cfg = f.cfg;
        const tiles = cfg.classes.filter((c) => c.dir === 'out' && c.dist === f.distPick).map((c) => tile(c.id, classIcon(c), className(c), f.classId === c.id)).join('') + tile('+', WZ_IC.other, T('fpj_wz_other'), f.classId === '+');
        return `<h2 class="fpj-q">${esc(T('fpj_wz_what_out'))}</h2>${chips('fin-pj-chip', 'distPick', cfg.dists.map((x) => [x.id, distName(x)]), f.distPick, T('fpj_part_l'))}${f.distPick ? `<div class="fpj-tiles">${tiles}</div>` : `<p class="fpj-small fpj-mid">${esc(T('fpj_part_ask'))}</p>`}${f.classId === '+' ? `${fieldInput('mi-fin-pj-newname', 'pjNewName', T('fpj_class_name'), f.newName, 'maxlength="30"')}${wizMain(f, T('fpj_wz_next'))}` : err(f.error)}`;
    }
    const howList = (dir) => (dir === 'in' ? [['cash', K.accName('cash')], ['debit', T('fpj_how_debit_in')]] : [['cash', K.accName('cash')], ['debit', T('fpj_how_debit_out')], ['credit', T('fpj_how_credit')]]);
    const howChips = (f) => chips('fin-pj-chip', 'account', howList(f.dir), f.account, T(`fpj_how_${f.dir}`));
    const wizPick = (k, opts, cur, title) => `<p class="fin-lbl fpj-mid">${esc(title)}</p><div class="fpj-look" role="group" aria-label="${esc(title)}">${opts.map(([v, l]) => `<button type="button" data-act="fin-pj-chip" data-k="${k}" data-value="${v}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
    // la pregunta de la cantidad cambia con el tipo y no supone cada cuánto (eso se elige después)
    const amountQ = (f) => T(perOf(f) === 2 ? `fpj_wz_amt_${f.dir}_month` : `fpj_amtq_${f.dir}_${!f.said.type || f.type === 'partial' ? 'fixed' : f.type}`);
    // «¿En qué mes termina?» se ve como calendario (Daniel, 2026-12-30: «más visual»): doce meses a partir de hoy y pintado lo que falta
    function monthCal(f) {
        const cur = K.curMonth(); const end = f.endMonth;
        const away = end ? monthNum(end) - monthNum(cur) : 0;
        const page = Math.min(19, Math.max(0, f.endPage === null ? Math.floor(away / 12) : Number(f.endPage)));
        const months = Array.from({ length: 12 }, (_, i) => K.monthShift(cur, page * 12 + i));
        const nav = (to, sign, key, off) => `<button type="button" class="mi-icon-btn" data-act="fin-pj-chip" data-k="endPage" data-value="${to}" aria-label="${esc(T(key))}"${off ? ' disabled' : ''}>${sign}</button>`;
        const cells = months.map((m) => `<button type="button" class="${[end && m <= end ? 'on' : '', m === end ? 'last' : '', m === cur ? 'now' : ''].join(' ').trim()}" data-act="fin-pj-chip" data-k="endMonth" data-value="${m}" aria-pressed="${m === end}" aria-label="${esc(K.monthLabel(m))}"><b>${esc(cap(monthWord(Number(m.slice(5)))))}</b><small>${m.slice(0, 4)}</small></button>`).join('');
        const years = Array.from(new Set([months[0].slice(0, 4), months[11].slice(0, 4)])).join(' – ');
        const said = !end ? T('fpj_mcal_pick') : away < 0 ? cap(K.monthLabel(end)) : away === 0 ? T('fpj_mcal_now') : T(away === 1 ? 'fpj_mcal_sum1' : 'fpj_mcal_sum', { m: cap(K.monthLabel(end)), n: away });
        return `<div class="fpj-mcal"><div class="fin-month">${nav(page - 1, '‹', 'f_prev', page === 0)}<b>${years}</b>${nav(page + 1, '›', 'f_next_m', page === 19)}</div><div class="fpj-mgrid">${cells}</div><p class="fpj-mcal-sum${end ? ' set' : ''}" role="status">${esc(said)}</p></div>`;
    }
    // «hasta cuándo»: el mes en que termina o cuántos pagos faltan (lo mismo en paso a paso y en los tres pasos)
    function endInputs(f) {
        const link = (mode, key) => `<button type="button" class="fc-link" data-act="fin-pj-chip" data-k="endMode" data-value="${mode}">${esc(T(key))}</button>`;
        if (f.endMode === 'month') return `<div class="fpj-bamt"><p class="fpj-mcal-q">${esc(T('fpj_end_month'))}</p>${monthCal(f)}</div>${link('count', 'fpj_end_bycount')}`;
        return `<div class="fpj-bamt">${fieldInput('mi-fin-pj-count', 'pjCount', T(`fpj_end_count_${f.dir}`), f.count, `inputmode="numeric" maxlength="3" enterkeyhint="next" placeholder="${esc(T('fpj_end_ph'))}"`)}</div>${link('month', 'fpj_end_bymonth')}`;
    }
    function wizAmount(f) {
        const inn = f.dir === 'in'; const every = everyOf(f); const rep = !f.said.type || repeats(f.type);
        const c = inn ? null : f.cfg.classes.find((x) => x.id === f.classId);
        const kind = `<p class="fin-lbl fpj-mid">${esc(T(`fpj_tyq_${f.dir}`))}</p>${chips('fin-pj-chip', 'type', TYPES.map((v) => [v, T(`fpj_ty_${v}`)]), f.said.type ? f.type : '', T(`fpj_tyq_${f.dir}`))}`;
        const end = f.said.type && repeats(f.type) ? `${f.type === 'partial' ? '' : wizPick('hasEnd', ['no', 'yes'].map((v) => [v, T(`fpj_end_${v}`)]), f.hasEnd, T('fpj_end_q'))}${f.hasEnd === 'yes' ? endInputs(f) : ''}` : '';
        const how = wizPick('account', howList(f.dir), f.said.how ? f.account : '', T(`fpj_how_${f.dir}`));
        const often = rep ? `<p class="fin-lbl fpj-mid">${esc(T(`fpj_wz_freq_${f.dir}`))}</p>${chips('fin-pj-chip', 'every', EVERY.map((v) => [v, T(`fpj_q_${v}`)]), f.said.every ? every : '', T(`fpj_wz_freq_${f.dir}`))}` : '';
        // cada cosa con su pregunta y sus opciones juntas, para que no se revuelvan (Daniel, 2026-12-29)
        const per = rep && f.said.every && every === 'fortnight' ? wizPick('per', ['each', 'month'].map((v) => [v, T(`fpj_wz_per_${v}`)]), f.said.per ? f.per : '', T('fpj_wz_per_q')) : '';
        const alias = inn ? '' : fieldInput('mi-fin-pj-name', 'pjName', T('fpj_wz_alias'), f.name, `maxlength="40" placeholder="${esc(f.classId === '+' ? f.newName : c ? className(c) : '')}"`);
        return `${kind}${end}${fieldInput('mi-fin-pj-amount', 'pjAmount', amountQ(f), f.amount, 'class="fin-big" inputmode="decimal" data-money placeholder="$0" maxlength="20"')}<div class="fpj-live" id="mi-fin-pj-live" role="status">${liveText(f)}</div>${how}${often}${per}${alias}${wizMain(f, T(f.id ? 'fpj_save' : 'fpj_wz_next'))}${wizEnd(f)}`;
    }
    // «$9,000 cada quincena · 2 pagos · $18,000 al mes»: así se nota de inmediato si la cantidad es la que iba
    function liveText(f) {
        const cents = eachCents(f); const every = everyOf(f);
        if (!cents || !f.said.every) return '';
        return `<b>${esc(T(`fpj_wz_each_${every}`, { v: tidy(cents) }))}</b><small>${esc(T(`fpj_wz_live_${every}`, { v: tidy(cents * 2) }))}</small>`;
    }
    const everyOf = (f) => (f.type === 'once' ? 'once' : f.freq);
    // con quincena se puede escribir lo de todo el mes: se parte en dos. Lo que se guarda siempre es lo de cada vez
    const perOf = (f) => (f.quick && f.per === 'month' && everyOf(f) === 'fortnight' ? 2 : 1);
    const eachCents = (f) => { const c = K.parseAmount(f.amount); return c === null ? null : Math.round(c / perOf(f)); };
    const eachText = (f) => (perOf(f) === 1 ? f.amount : K.shortText(eachCents(f)));
    const isNav = (every) => every === 'once' || every === 'biweek' || every === 'year' || !!EVERY_N[every]; // la fecha se escoge en un calendario que pasa de mes
    const firstMonth = (f) => f.anchor || K.curMonth(); // un mes en el que sí toca (para «cada 2, 3 o 6 meses»)
    const pickMonth = (f) => (isNav(everyOf(f)) ? f.calMonth : P.month);
    // los días del mes en que cae con lo que va elegido. Es la misma cuenta del servidor (monthDates): lo que cae en fin de semana o festivo se recorre
    const pad2 = (n) => String(n).padStart(2, '0');
    const plusDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
    const dowOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
    function adjusted(date, mode, off) {
        if (mode === 'same') return date;
        let d = date;
        for (let i = 0; i < 15 && (dowOf(d) % 6 === 0 || off.has(d)); i += 1) d = plusDays(d, mode === 'next' ? 1 : -1);
        return d;
    }
    // las fechas de calendario (sin recorrer) que le tocan a un mes (occurrences, en el servidor)
    function baseIn(f, month) {
        const every = everyOf(f); const n = daysOf(month);
        const on = (day) => `${month}-${pad2(Math.min(Number(day), n))}`;
        const all = () => Array.from({ length: n }, (_, i) => on(i + 1));
        if (every === 'once') return f.date && f.date.slice(0, 7) === month ? [f.date] : [];
        if (every === 'week') return f.weekday === '' ? [] : all().filter((d) => dowOf(d) === Number(f.weekday));
        if (every === 'nth') { const list = all().filter((d) => dowOf(d) === Number(f.weekday)); const at = Number(f.nth) === -1 ? list[list.length - 1] : list[Number(f.nth) - 1]; return at ? [at] : []; }
        if (every === 'biweek') {
            if (!f.start) return [];
            const out = []; let d = f.start; const lo = `${month}-01`;
            if (d < lo) d = plusDays(d, Math.ceil((Date.parse(`${lo}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86400000 / 14) * 14);
            for (; d <= on(n); d = plusDays(d, 14)) out.push(d);
            return out;
        }
        if (EVERY_N[every] && (monthNum(month) - monthNum(firstMonth(f))) % EVERY_N[every] !== 0) return [];
        if (every === 'year' && Number(month.slice(5)) !== Number(f.month)) return [];
        const list = every === 'fortnight' ? [f.day, f.day2] : every === 'days' ? String(f.days).split(/[\s,;]+/) : every === 'bymonth' ? [f.months[Number(month.slice(5)) - 1]] : [f.day];
        return Array.from(new Set(list.filter((day) => Number(day) >= 1).map(on))).sort();
    }
    // el día del pago número n contando desde hoy («me faltan 8»)
    function nthDate(f, n) {
        const today = K.localDate(); let left = n;
        for (let i = 0; i < 900; i += 1) for (const b of baseIn(f, K.monthShift(K.curMonth(), i))) { if (b >= today && !(f.start && b < f.start)) { left -= 1; if (!left) return b; } }
        return '';
    }
    const countOk = (f) => Number(f.count) >= 1 && Number(f.count) <= 600;
    const endReady = (f) => f.hasEnd === 'no' || (f.hasEnd === 'yes' && ((!!f.end && !f.endTouched) || (f.endMode === 'month' ? !!f.endMonth : countOk(f))));
    // hasta cuándo dura: '' = no termina (o todavía no se puede saber)
    function endOf(f) {
        if (!f.quick) return f.end || '';
        if (!repeats(f.type) || f.hasEnd !== 'yes') return '';
        if (f.end && !f.endTouched) return f.end;
        if (f.endMode === 'month') return f.endMonth ? `${f.endMonth}-${pad2(daysOf(f.endMonth))}` : '';
        return countOk(f) && daysDone(f) ? nthDate(f, Number(f.count)) : '';
    }
    // [{ day, moved }] de ese mes; dos pagos que terminan el mismo día se cuentan los dos
    function previewDays(f, month) {
        const d = data(P.month); const off = new Set((d && d.holidays) || []); const end = endOf(f); const once = everyOf(f) === 'once';
        const base = [-1, 0, 1].flatMap((i) => baseIn(f, K.monthShift(month, i))).filter((b) => once || ((!end || b <= end) && !(f.start && b < f.start)));
        return Array.from(new Set(base)).map((b) => ({ base: b, at: adjusted(b, f.adjust, off) })).filter((x) => x.at.slice(0, 7) === month).map((x) => ({ day: dayOf(x.at), moved: x.at !== x.base }));
    }
    // los próximos pagos: su fecha de calendario y el día en que de veras caen
    function upcoming(f, n) {
        if (everyOf(f) === 'once') return f.date ? [{ base: f.date, at: f.date }] : [];
        const d = data(P.month); const off = new Set((d && d.holidays) || []); const today = K.localDate(); const end = endOf(f);
        const paid = new Set(((d && d.entries) || []).filter((e) => e.done && e.src === 'item' && e.id === f.id).map((e) => e.base));
        const out = [];
        for (let i = -1; i < 60 && out.length < n; i += 1) for (const b of baseIn(f, K.monthShift(K.curMonth(), i))) {
            const at = adjusted(b, f.adjust, off);
            if (out.length < n && at >= today && !paid.has(b) && (!end || b <= end) && !(f.start && b < f.start)) out.push({ base: b, at });
        }
        return out;
    }
    const nextDate = (f) => { const x = upcoming(f, 1)[0]; return x ? x.at : ''; };
    const longDay = (date) => fmt(date, { day: 'numeric', month: 'short', year: date.slice(0, 4) !== K.localDate().slice(0, 4) ? 'numeric' : undefined }).replace(/\./g, '');
    const monthNav = (month) => `<div class="fin-month"><button type="button" class="mi-icon-btn" data-act="fin-pj-calm" data-value="-1" aria-label="${esc(T('f_prev'))}">‹</button><b>${esc(cap(K.monthLabel(month)))}</b><button type="button" class="mi-icon-btn" data-act="fin-pj-calm" data-value="1" aria-label="${esc(T('f_next_m'))}">›</button></div>`;
    const lastBtn = (f) => { const every = everyOf(f); return every === 'month' || every === 'fortnight' || EVERY_N[every] ? `<button type="button" class="fpj-last" data-act="fin-pj-last" aria-pressed="${f.day === '31' || (every === 'fortnight' && f.day2 === '31')}">${esc(T('fpj_wz_last'))}</button>` : ''; };
    function wizWhen(f) {
        const every = everyOf(f); const month = pickMonth(f);
        const cents = eachCents(f) || 0; const days = previewDays(f, month);
        const cells = {}; days.forEach((x) => putCell(cells, x.day, cents, isFix(f.type), false));
        const half = every === 'fortnight' && !(f.day && f.day2); // falta escoger el segundo día
        const head = isNav(every) ? monthNav(month) : `<p class="fpj-calm">${esc(cap(K.monthLabel(month)))}</p>`;
        const tap = T(every === 'biweek' ? `fpj_wz_tap_biweek_${f.dir}` : every === 'year' || EVERY_N[every] ? `fpj_wz_tap_next_${f.dir}` : `fpj_wz_tap_${every}`);
        const done = daysDone(f);
        const count = half && (f.day || f.day2) ? T('fpj_wz_two') : !done ? T('fpj_wz_pickday') : T('fpj_wz_sum0', { m: K.monthName(month) });
        const moved = f.dir === 'in' && f.adjust === 'prev' && days.some((x) => x.moved);
        const total = done ? cents * days.length : 0;
        const view = f.look || 'cal'; const byBars = view === 'bars';
        let picture = '';
        if (byBars) {
            const known = data(month); const all = {};
            const before = known ? known.entries.filter((e) => e.dir === f.dir && !e.skipped && !(e.src === 'item' && e.id === f.id)) : [];
            before.forEach((e) => putCell(all, dayOf(e.date), e.mineCents, isFix(e.type), false));
            days.forEach((x) => putCell(all, x.day, cents, isFix(f.type), true));
            const paid = known && known.items.find((i) => i.dir === f.dir && i.freq === 'biweek' && i.start);
            picture = `${bars({ month, cells: all, context: true, anchor: every === 'biweek' && f.start ? f.start : paid ? paid.start : '' })}${before.length ? `<p class="fpj-small fpj-mid">${esc(T('fpj_bars_ctx'))}</p>` : ''}`;
        } else picture = `${calendar({ month, cells, act: 'fin-pj-pick', pick: true })}${lastBtn(f)}`;
        const sum = total ? `<div class="fpj-live" role="status"><b>${esc(T('fpj_wz_total', { v: tidy(total), m: K.monthName(month) }))}</b><small>${esc(days.length === 1 ? T('fpj_wz_count1', { v: tidy(cents) }) : T('fpj_wz_countn', { n: days.length, v: tidy(cents) }))}</small></div>` : `<p class="fpj-total ok" role="status">${esc(count)}</p>`;
        return `<p class="fpj-small fpj-mid">${esc(byBars ? T('fpj_bars_pick') : tap)}</p><section class="fpj-calcard">${lookSwitch(view)}${head}${picture}</section>
            ${sum}${moved ? `<p class="fpj-small fpj-mid">${esc(T('fpj_wz_adj'))}</p>` : ''}
            ${wizMain(f, T(f.id ? 'fpj_save' : `fpj_wz_add_${f.dir}`))}${f.id ? '' : `<p class="fpj-small fpj-mid">${esc(T('fpj_wz_change'))}</p>`}<button type="button" class="fc-link" data-act="fin-pj-full">${esc(T('fpj_more_opts'))} ›</button>${wizEnd(f)}`;
    }
    // ============ «Paso a paso» (antes «Rápido»), como una transferencia del banco. Usa lo mismo que los tres pasos («Normal»): solo cambia cómo se ve ============
    const FILL_KEY = 'fin.projfill';
    const fillNow = () => (H.store.get(FILL_KEY, 'fast') === 'steps' ? 'steps' : 'fast');
    const fillSwitch = (f) => `<div class="fpj-look fpj-fill" role="group" aria-label="${esc(T('fpj_fill_aria'))}">${['fast', 'steps'].map((v) => `<button type="button" data-act="fin-pj-fill" data-value="${v}" aria-pressed="${(f.fast ? 'fast' : 'steps') === v}">${esc(T(`fpj_fill_${v}`))}</button>`).join('')}</div>`;
    const whenKey = (every) => (every === 'fortnight' ? 'days' : every === 'biweek' ? 'from' : every === 'once' ? 'date' : 'day');
    const howName = (f) => { const x = howList(f.dir).find((h) => h[0] === f.account); return x ? x[1] : ''; };
    const newName = (f) => (f.dir === 'in' ? f.concept === '+' : f.classId === '+');
    function kindName(f) {
        if (f.dir === 'in') return (f.concept === '+' ? f.newConcept : f.concept).trim();
        const c = f.cfg.classes.find((x) => x.id === f.classId);
        return f.classId === '+' ? f.newName.trim() : c ? className(c) : '';
    }
    function daysText(f) {
        const every = everyOf(f);
        const day = (d) => (Number(d) === 31 ? T('fpj_last_day') : d);
        if (every === 'once') return f.date ? longDay(f.date) : '';
        if (every === 'week') return cap(weekday(Number(f.weekday)));
        if (isNav(every)) { const next = nextDate(f); return next ? longDay(next) : '—'; }
        if (every === 'fortnight') return f.day && f.day2 ? T('fpj_wz_and', { a: day(f.day), b: day(f.day2) }) : '';
        return Number(f.day) === 31 ? T('fpj_fs_lastday') : f.day ? T('fpj_wz_dayn', { d: f.day }) : '';
    }
    // lo que suma en el mes del próximo pago, para que el total y «Próximo pago» hablen del mismo mes
    const monthSum = (f) => { const next = nextDate(f); const month = next ? next.slice(0, 7) : P.month; return { month, n: previewDays(f, month).length }; };
    function fsNote(f) { // con quincena se ve al momento la otra cuenta, para notar si la cantidad es la que iba
        const cents = eachCents(f); if (!cents || !f.said.every || everyOf(f) !== 'fortnight') return '';
        return perOf(f) === 2 ? T('fpj_wz_each_fortnight', { v: tidy(cents) }) : T('fpj_wz_live_fortnight', { v: tidy(cents * 2) });
    }
    // ============ «Paso a paso»: un apartado a la vez, de arriba hacia abajo, en el orden que dictó Daniel (2026-12-30):
    // en qué → tipo → hasta cuándo → cuánto → con qué → cada cuánto → qué día. Nada viene marcado y lo contestado se cambia cuando sea ============
    // cambió la cantidad de algo que ya se repetía: hay que saber si es solo una vez o ya se queda así
    const changed = (f) => { const c = f.id && f.wasRepeats && f.said.type && everyOf(f) !== 'once' ? eachCents(f) : 0; return !!c && c !== f.orig; };
    const needsScope = (f) => changed(f) && (!daysDone(f) || upcoming(f, 1).length > 0);
    const stepsOf = (f) => {
        const asks = needsScope(f) ? ['scope', 'from'] : []; const ready = daysDone(f); const rep = !f.said.type || repeats(f.type);
        return ['what', 'type', f.said.type && repeats(f.type) ? 'end' : '', 'amount', ...(ready ? asks : []), 'how', rep ? 'every' : '', 'days', ...(ready ? [] : asks)].filter(Boolean);
    };
    const curStep = (f) => { const steps = stepsOf(f); return steps.includes(f.edit) ? f.edit : steps.find((id) => !f.said[id]) || ''; };
    const STEP_OF = { concept: 'what', classId: 'what', type: 'type', hasEnd: 'end', every: 'every', pair: 'days', weekday: 'days', account: 'how', scope: 'scope', from: 'from' };
    const answer = (f, step) => { f.said[step] = true; f.edit = ''; f.error = ''; };
    function daysDone(f) {
        const every = everyOf(f);
        if (every === 'once') return !!f.date;
        if (every === 'week') return f.weekday !== '';
        if (every === 'biweek') return !!f.start;
        if (every === 'fortnight') return !!(f.day && f.day2);
        if (every === 'year') return !!(f.day && f.month);
        if (EVERY_N[every]) return !!(f.day && f.anchor);
        return !!f.day;
    }
    const whatShown = (f) => kindName(f);
    // lo que se dejó a medias al cambiar de apartado se vuelve a preguntar
    function tidySaid(f) {
        if (!whatShown(f)) delete f.said.what;
        if (!eachCents(f)) delete f.said.amount;
        if (!daysDone(f)) delete f.said.days;
        if (f.said.end && !endReady(f)) delete f.said.end;
    }
    const showAsk = () => { const el = document.getElementById('fpj-ask') || document.getElementById('fpj-end'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    function stepTitle(f, id) {
        const every = everyOf(f);
        if (id === 'what') return T(`fpj_wz_what_${f.dir}`);
        if (id === 'type') return T(`fpj_tyq_${f.dir}`);
        if (id === 'end') return T(f.type !== 'partial' ? 'fpj_end_q' : f.endMode === 'month' ? 'fpj_end_month' : `fpj_end_count_${f.dir}`);
        if (id === 'amount') return amountQ(f);
        if (id === 'scope') return T('fpj_scope_q');
        if (id === 'from') return T(`fpj_sfrom_q_${f.scope || 'forward'}`);
        if (id === 'every') return T(`fpj_wz_freq_${f.dir}`);
        if (id === 'how') return T(`fpj_how_${f.dir}`);
        if (f.type === 'once') return T('fpj_dq_once');
        if (every === 'once') return T(`fpj_dq_occasional_${f.dir}`);
        if (every === 'biweek') return T('fpj_fs_q_from');
        if (every === 'year' || EVERY_N[every]) return T(`fpj_dq_next_${f.dir}`);
        return T(every === 'fortnight' ? 'fpj_fs_q_days' : 'fpj_fs_q_day');
    }
    function endText(f) {
        if (f.hasEnd !== 'yes') return T('fpj_end_no');
        if (f.end && !f.endTouched) return `${cap(K.monthLabel(f.end.slice(0, 7)))}${f.left ? ` · ${togo(f.left)}` : ''}`;
        if (f.endMode === 'month') return f.endMonth ? cap(K.monthLabel(f.endMonth)) : '—';
        return Number(f.count) === 1 ? T('fpj_end_1') : T('fpj_end_n', { n: Number(f.count) });
    }
    const fromText = (f) => { const d = data(P.month); return f.from ? longDay(adjusted(f.from, f.adjust, new Set((d && d.holidays) || []))) : ''; };
    // la clasificación ya trae su parte del reparto: se dice ahí mismo
    const partNote = (f) => { const id = f.classId === '+' ? f.distPick : distOfClass(f.cfg, f.classId); const x = f.cfg.dists.find((d) => d.id === id); return x ? T('fpj_goes_in', { p: distName(x) }) : ''; };
    // [rótulo, lo elegido, nota] de un apartado ya contestado
    function stepText(f, id) {
        const every = everyOf(f); const dir = f.dir;
        if (id === 'what') return dir === 'out' ? [T('fpj_class'), whatShown(f), partNote(f)] : [T(`fpj_fs_what_${dir}`), whatShown(f)];
        if (id === 'type') return [T('fpj_tyl'), T(`fpj_ty_${f.type}`)];
        if (id === 'end') return [T(f.type === 'partial' && f.endTouched && f.endMode === 'count' ? 'fpj_end_l_partial' : 'fpj_end_l'), endText(f)];
        if (id === 'amount') return [T(f.type === 'once' ? `fpj_aml_once_${dir}` : f.type === 'variable' || f.type === 'occasional' ? 'fpj_aml_calc' : `fpj_aml_each_${dir}`), tidy(eachCents(f) || 0)];
        if (id === 'scope') return [T('fpj_scope_l'), T(`fpj_scope_${f.scope}`)];
        if (id === 'from') return [T(`fpj_sfrom_l_${f.scope || 'forward'}`), fromText(f)];
        if (id === 'every') return [T(`fpj_fs_every_${dir}`), T(`fpj_fe_${every}`)];
        if (id === 'days') return [T(every === 'once' ? 'fpj_dl_date' : isNav(every) ? 'fpj_dl_next' : `fpj_fs_l_${whenKey(every)}`), daysText(f)];
        return [T(`fpj_o_how_${dir}`), howName(f)];
    }
    const pickBtn = (k, v, label, on, sub) => `<button type="button" class="fpj-pickbtn" data-act="fin-pj-fs-set" data-k="${k}" data-value="${esc(v)}" aria-pressed="${!!on}">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
    const picks = (inner, cls) => `<div class="fpj-picks${cls ? ` ${cls}` : ''}">${inner}</div>`;
    const goBtn = (f, ok) => `<button type="submit" class="mi-btn fpj-go" id="mi-fin-pj-go" ${ok && !f.busy ? '' : 'disabled'}>${esc(T('fpj_fs_next'))}</button>`;
    function whatBody(f) {
        const own = (id, ff, label, value, max) => `${fieldInput(id, ff, label, value, `maxlength="${max}"`)}${goBtn(f, !!value.trim())}`;
        if (f.dir === 'in') {
            const base = CONCEPTS.map((k) => T(`fpj_c_${k}`));
            const all = base.concat(concepts(data(P.month)).filter((n) => !base.includes(n)));
            const list = all.map((n) => pickBtn('concept', n, n, f.concept === n)).join('') + pickBtn('concept', '+', T('fpj_fs_new'), f.concept === '+');
            return `${picks(list)}${f.concept === '+' ? own('mi-fin-pj-newconcept', 'pjNewConcept', T('fpj_concept_name'), f.newConcept, 40) : ''}`;
        }
        // en qué se gasta: se escoge la clasificación y la parte del reparto sale sola. Solo para algo nuevo se pregunta la parte
        if (f.classId === '+') {
            const parts = f.cfg.dists.map((x) => pickBtn('distPick', x.id, distName(x), f.distPick === x.id)).join('');
            return `${fieldInput('mi-fin-pj-newname', 'pjNewName', T('fpj_class_name'), f.newName, 'maxlength="30"')}<p class="fin-lbl">${esc(T('fpj_newpart_q'))}</p>${picks(parts)}${goBtn(f, !!(f.newName.trim() && f.distPick))}<button type="button" class="fc-link" data-act="fin-pj-fs-set" data-k="classId" data-value="">${esc(T('fpj_list_back'))}</button>`;
        }
        const open = f.openPart || f.distPick || (f.cfg.dists[0] || {}).id;
        const groups = f.cfg.dists.map((x) => {
            const list = f.cfg.classes.filter((c) => c.dir === 'out' && c.dist === x.id); if (!list.length) return '';
            const on = x.id === open;
            return `<button type="button" class="fpj-grph" data-act="fin-pj-chip" data-k="openPart" data-value="${esc(x.id)}" aria-expanded="${on}"><span>${esc(distName(x))}</span><i aria-hidden="true">${on ? '⌃' : '⌄'}</i></button>${on ? picks(list.map((c) => pickBtn('classId', c.id, className(c), f.classId === c.id)).join('')) : ''}`;
        }).join('');
        return `${groups}${picks(pickBtn('classId', '+', T('fpj_fs_new'), false), 'one')}`;
    }
    function dayCalendar(f) {
        const month = pickMonth(f); const cells = {};
        previewDays(f, month).forEach((x) => putCell(cells, x.day, eachCents(f) || 0, f.type !== 'variable' && f.type !== 'occasional', false));
        const head = isNav(everyOf(f)) ? monthNav(month) : `<p class="fpj-calm">${esc(cap(K.monthLabel(month)))}</p>`;
        return `<section class="fpj-calcard" data-dir="${f.dir}">${head}${calendar({ month, cells, act: 'fin-pj-pick', pick: true })}${lastBtn(f)}</section>`;
    }
    function daysBody(f) {
        const every = everyOf(f);
        if (every === 'week') return picks(weekDays().map(([i, name]) => pickBtn('weekday', String(i), name, f.weekday === String(i))).join(''));
        if (every !== 'fortnight') return dayCalendar(f);
        const usual = [['1,16', 'fpj_fs_p1'], ['10,25', 'fpj_fs_p2'], ['15,31', 'fpj_fs_p3']];
        const pair = f.day && f.day2 ? `${f.day},${f.day2}` : '';
        const open = f.other || (!!f.day && !usual.some(([v]) => v === pair)); // otros dos días: se tocan en el calendario
        const list = usual.map(([v, key]) => pickBtn('pair', v, T(key), pair === v)).join('') + (open ? '' : `<button type="button" class="fpj-pickbtn" data-act="fin-pj-other">${esc(T('fpj_days_other'))}</button>`);
        return `${picks(list, open ? 'three' : '')}${open ? `<p class="fpj-small fpj-mid" role="status">${esc(T(f.day && !f.day2 ? 'fpj_wz_two' : 'fpj_wz_tap_fortnight'))}</p>${dayCalendar(f)}` : ''}`;
    }
    function stepBody(f, id, title) {
        if (id === 'what') return whatBody(f);
        if (id === 'days') return daysBody(f);
        if (id === 'type') return picks(TYPES.map((v) => pickBtn('type', v, T(`fpj_ty_${v}`), f.said.type && f.type === v, T(v === 'partial' ? `fpj_tys_partial_${f.dir}` : `fpj_tys_${v}`))).join(''), 'odd');
        if (id === 'end') {
            const yesNo = f.type === 'partial' ? '' : picks(['no', 'yes'].map((v) => pickBtn('hasEnd', v, T(`fpj_end_${v}`), f.hasEnd === v)).join(''));
            return `${yesNo}${f.hasEnd === 'yes' ? `${f.type === 'partial' ? endInputs(f) : `<div class="fpj-endq">${endInputs(f)}</div>`}${goBtn(f, endReady(f))}` : ''}`;
        }
        if (id === 'every') return `${picks(EVERY.map((v) => pickBtn('every', v, T(`fpj_fe_${v}`), f.said.every && everyOf(f) === v)).join(''))}<button type="button" class="fc-link" data-act="fin-pj-full">${esc(T('fpj_more_opts'))} ›</button>`;
        if (id === 'amount') return `<div class="fpj-bamt">${fieldInput('mi-fin-pj-amount', 'pjAmount', title, f.amount, 'class="fin-big" inputmode="decimal" enterkeyhint="next" data-money placeholder="$0" maxlength="20"')}<p class="fpj-bnote" id="mi-fin-pj-fsnote" role="status">${esc(fsNote(f))}</p></div>${goBtn(f, eachCents(f) > 0)}`;
        if (id === 'scope') return picks(['once', 'forward'].map((v) => pickBtn('scope', v, T(`fpj_scope_${v}`), f.scope === v)).join(''));
        if (id === 'from') return picks(upcoming(f, 3).map((u) => pickBtn('from', u.base, longDay(u.at), f.from === u.base)).join(''), 'three');
        return picks(howList(f.dir).map(([v, label]) => pickBtn('account', v, label, f.said.how && f.account === v)).join(''));
    }
    // ya está todo: cuánto suma, cuándo toca, hasta cuándo y «Guardar»
    function stepEnd(f) {
        const every = everyOf(f); const once = every === 'once'; const cents = eachCents(f) || 0;
        const { month, n } = monthSum(f); const next = nextDate(f); const end = endOf(f);
        const months = EVERY_N[every] || (every === 'year' ? 12 : 0);
        const lines = [
            !once && n ? `${T('fpj_fs_total', { m: K.monthName(month) })}: ${tidy(cents * n)}` : '',
            !once && next ? `${T('fpj_fs_nextpay')}: ${cap(fmt(next, { weekday: 'long', day: 'numeric', month: 'short' }))}` : '',
            end ? T(`fpj_fs_ends_${f.dir}`, { m: K.monthLabel(end.slice(0, 7)) }) : '',
            months && f.dir === 'out' && cents ? T('fpj_fs_apart', { v: tidy(Math.round((changed(f) && f.scope === 'once' ? f.orig : cents) / months)) }) : '', // un cambio de una sola vez no cambia cuánto apartar
        ].filter(Boolean);
        const alias = f.dir !== 'out' ? '' : f.naming || f.name.trim() ? fieldInput('mi-fin-pj-name', 'pjName', T('fpj_wz_alias'), f.name, `maxlength="40" placeholder="${esc(kindName(f))}"`) : `<button type="button" class="fc-link" data-act="fin-pj-fs-open" data-value="name">${esc(T('fpj_name_add'))}</button>`;
        return `<div class="fpj-final" id="fpj-end">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}${alias}${err(f.error)}<button type="submit" class="mi-btn fpj-go" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : f.id ? 'fpj_save_changes' : 'fpj_save'))}</button><button type="button" class="fc-link" data-act="fin-pj-full">${esc(T('fpj_more_opts'))} ›</button></div>`;
    }
    // ============ «Editar»: como tarjeta (Daniel, 2026-12-31: «llevémoslo como lo de aliados… tipo app de Viva Aerobús») ============
    // Arriba la franja de color con el nombre y la cantidad; abajo cada dato en su casilla (no se quita ninguno). Tocar uno abre solo ese,
    // en una hoja. Abajo quedan fijos el total del mes y «Guardar cambios», que se enciende cuando algo cambió.
    const FACTS = ['every', 'days', 'how', 'type', 'end', 'scope', 'from'];
    const editSnap = (f) => JSON.stringify([snapOf(f), f.name.trim(), endOf(f), f.hasEnd, f.endMode, f.endMonth, f.count, f.scope, f.from, f.distPick, f.adjust, f.who, f.pct, f.partner, f.nth, f.days, f.months.join(',')]);
    const ticketIcon = (f) => {
        if (f.dir === 'in') { const k = CONCEPTS.find((c) => T(`fpj_c_${c}`) === f.concept); return k ? WZ_IC[k] : WZ_IC.custom; }
        const c = f.cfg.classes.find((x) => x.id === f.classId); return c ? classIcon(c) : WZ_IC.other_exp;
    };
    // la tarjeta de una captura: nombre y cantidad arriba, los datos en casillas, los próximos pagos y abajo el total con «Guardar cambios»
    function ticketCard(f) {
        const steps = stepsOf(f);
        const dirty = f.was !== editSnap(f);
        const [whatLabel, whatValue, whatNote] = stepText(f, 'what');
        const [amountLabel] = stepText(f, 'amount');
        const cents = eachCents(f) || 0;
        const alt = f.dir === 'out' && f.name.trim() && whatValue && f.name.trim() !== whatValue ? f.name.trim() : ''; // si le puso nombre propio, ese manda
        const fact = (id) => {
            const [label, value, note] = stepText(f, id);
            const fresh = id === 'scope' || id === 'from' || (f.wasText[id] !== undefined && f.wasText[id] !== value);
            return `<button type="button" class="fpj-fact${['end', 'scope', 'from'].includes(id) ? ' wide' : ''}${fresh ? ' new' : ''}" data-act="fin-pj-redo" data-value="${id}"><small>${esc(label)}</small><b>${esc(value || '—')}</b>${note ? `<i>${esc(note)}</i>` : ''}${PENCIL}</button>`;
        };
        const facts = FACTS.filter((id) => steps.includes(id) && f.said[id]).map(fact).join('');
        const card = `<article class="fpj-tk"><div class="fpj-tk-head">
            <button type="button" class="fpj-tk-who" data-act="fin-pj-redo" data-value="what"><span class="fpj-tk-logo">${ticketIcon(f)}</span><span class="fpj-tk-name"><b>${esc(alt || whatValue || f.name.trim() || '—')}</b><small>${esc(alt ? `${whatLabel}: ${whatValue}` : whatNote ? `${whatLabel} · ${whatNote}` : whatLabel)}</small></span>${PENCIL}</button>
            <button type="button" class="fpj-tk-amt" data-act="fin-pj-redo" data-value="amount"><b>${esc(tidy(cents))}</b><small>${esc(amountLabel.toLocaleLowerCase(H.locale()))}</small>${PENCIL}</button></div>
            <div class="fpj-tk-cut" aria-hidden="true"></div><div class="fpj-facts">${facts}</div></article>`;
        // los próximos pagos, con su fecha y lo que será cada uno (si la cantidad cambia solo una vez, solo ese día)
        const next = upcoming(f, 3);
        const amountAt = (u) => (!changed(f) ? cents : f.scope === 'once' ? (u.base === f.from ? cents : f.orig) : f.scope === 'forward' && f.from && u.base < f.from ? f.orig : cents);
        const soon = next.length ? `<section class="mi-card fpj-next"><h2>${esc(T(next.length > 1 ? 'fpj_next_many' : 'fpj_next_one'))}</h2><div class="fpj-dates">${next.map((u, i) => `<div class="fpj-date${i ? '' : ' first'}"><small>${esc(cap(fmt(u.at, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, '')))}</small><b>${esc(tidy(amountAt(u)))}</b></div>`).join('')}</div></section>` : '';
        const every = everyOf(f); const months = EVERY_N[every] || (every === 'year' ? 12 : 0);
        const apart = months && f.dir === 'out' && cents ? `<p class="fpj-apart">${esc(T('fpj_fs_apart', { v: tidy(Math.round((changed(f) && f.scope === 'once' ? f.orig : cents) / months)) }))}</p>` : '';
        const alias = f.dir !== 'out' ? '' : f.naming || f.name.trim() ? fieldInput('mi-fin-pj-name', 'pjName', T('fpj_wz_alias'), f.name, `maxlength="40" placeholder="${esc(kindName(f))}"`) : `<button type="button" class="fc-link fpj-alias" data-act="fin-pj-fs-open" data-value="name">${esc(T('fpj_name_add'))}</button>`;
        const links = `<div class="fpj-links"><button type="button" data-act="fin-pj-full">${esc(T('fpj_more_opts'))} ›</button><button type="button" class="del" data-act="fin-pj-del-ask">${esc(T(`fpj_del_${f.dir}`))}</button></div>`;
        const { month, n } = monthSum(f);
        const bar = `<div class="fpj-bar-space" aria-hidden="true"></div><div class="fpj-bar">${f.error && !curStep(f) ? `<p class="mi-err fpj-bar-err" role="alert">${esc(f.error)}</p>` : ''}<div><small>${esc(T('fpj_fs_total', { m: K.monthName(month) }))}</small><b>${esc(tidy(cents * n))}</b></div><button type="submit" class="mi-btn" ${dirty && !f.busy ? '' : 'disabled'}>${esc(T(f.busy ? 'f_saving' : 'fpj_save_changes'))}</button></div>`;
        return { card, soon, apart, alias, links, bar };
    }
    function ticketForm(f) {
        const steps = stepsOf(f); const cur = curStep(f);
        if (!cur) { f.undo = null; f.sheetShown = ''; }
        if (!f.was) { f.was = editSnap(f); f.wasText = {}; FACTS.concat(['what', 'amount']).forEach((id) => { if (steps.includes(id)) f.wasText[id] = stepText(f, id)[1]; }); }
        // con una hoja abierta, atrás se ve como estaba: los cambios aparecen al cerrarla (nada brinca)
        const behind = cur && f.undo ? { ...f.undo.form, said: f.undo.said, cfg: f.cfg, was: f.was, wasText: f.wasText } : f;
        const { card, soon, apart, alias, links, bar } = ticketCard(behind);
        let sheet = '';
        if (cur) { // la hoja de un solo dato
            const title = stepTitle(f, cur); const enter = f.sheetShown !== cur; f.sheetShown = cur;
            sheet = `<div class="fpj-esheet-bg" role="presentation"><button type="button" class="fpj-esheet-scrim" data-act="fin-pj-esheet-close" aria-label="${esc(T('fpj_close'))}"></button><section class="fpj-ask fpj-esheet${enter ? ' in' : ''}" id="fpj-ask" data-step="${cur}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button type="button" class="fpj-x" data-act="fin-pj-esheet-close" aria-label="${esc(T('fpj_close'))}">×</button></header>${stepBody(f, cur, title)}${err(f.error)}</section></div>`;
        }
        return `<form class="fin-form fpj-wiz fpj-fast fpj-ticket fpj-tone ${f.dir}" id="mi-fin-pj-form" novalidate>${sheet}${card}${soon}${apart}${alias}${links}${bar}</form>`;
    }
    function fastForm(f) {
        if (f.view === 'done') return fastDone(f);
        if (f.id) return ticketForm(f);
        const steps = stepsOf(f); const cur = curStep(f);
        const cards = steps.map((id, i) => {
            if (id === cur) { const title = stepTitle(f, id); return `<section class="fpj-ask" id="fpj-ask" data-step="${id}"><header><h3>${esc(title)}</h3><span>${esc(T('fpj_step_n', { n: i + 1, t: steps.length }))}</span></header>${stepBody(f, id, title)}${err(f.error)}</section>`; }
            if (!f.said[id]) return '';
            const [label, value, note] = stepText(f, id);
            return `<button type="button" class="fpj-done" data-act="fin-pj-redo" data-value="${id}"><span><small>${esc(label)}</small><b>${esc(value)}</b>${note ? `<i>${esc(note)}</i>` : ''}</span><em>${PENCIL}${esc(T('fpj_step_change'))}</em></button>`;
        }).join('');
        const top = !f.id && !steps.some((id) => id !== 'what' && f.said[id]) ? fillSwitch(f) : ''; // ya empezado, no estorba
        return `<form class="fin-form fpj-wiz fpj-fast fpj-tone ${f.dir}" id="mi-fin-pj-form" novalidate>${top}${cards}${cur ? '' : stepEnd(f)}${wizEnd(f)}</form>`;
    }
    // «‹ Atrás»: regresa un apartado (lo elegido se queda marcado)
    function backStep(f) {
        if (f.edit) { f.edit = ''; f.error = ''; tidySaid(f); H.render(); showAsk(); return true; }
        if (f.id) return false;
        const done = stepsOf(f).filter((id) => f.said[id]);
        if (!done.length) return false;
        delete f.said[done[done.length - 1]]; f.error = ''; f.other = false; H.render(); showAsk(); return true;
    }
    // «Guardado», con el mes a la vista: lo que ya había, tenue; lo nuevo, resaltado
    function fastDone(f) {
        const month = f.doneMonth || P.month; // lo que empieza en otro mes se enseña en el suyo, sin mover el mes que se veía
        const d = data(month);
        const head = `<div class="fpj-ok" role="status"><span class="fpj-check">${ic('<path d="M5 13l4.5 4.5L19 8"/>')}</span><div><b>${esc(T('fpj_fs_saved'))}</b><small>${esc(`${whatName(f)} · ${tidy(eachCents(f) || 0)} · ${T(`fpj_fe_${everyOf(f)}`)}`)}</small></div></div>`;
        let chart = K.waiting('proj', month);
        if (d) {
            const list = d.entries.filter((e) => e.dir === f.dir && !e.skipped);
            const fresh = (e) => e.src === 'item' && e.id === f.savedId;
            const cells = {}; list.forEach((e) => putCell(cells, dayOf(e.date), e.mineCents, isFix(e.type), fresh(e)));
            const view = f.look === 'cal' ? 'cal' : 'bars';
            const paid = d.items.find((i) => i.dir === f.dir && i.freq === 'biweek' && i.start);
            const look = { month, cells, act: '', context: true, pop: true, anchor: paid ? paid.start : '' };
            const fix = sumOf(list.filter((e) => isFix(e.type)));
            const legend = (cls, key, v) => `<span><i class="${cls}"></i>${esc(T(key))} <b>${esc(money(v))}</b></span>`;
            chart = `<section class="fpj-calcard" data-dir="${f.dir}"><h3 class="fpj-fs-h">${esc(T(`fpj_fs_month_${f.dir}`, { m: K.monthName(month) }))}</h3>${lookSwitch(view)}${view === 'bars' ? bars(look) : calendar(look)}<p class="fpj-leg">${legend('fix', 'fpj_ty_fixed', fix)}${legend('var', 'fpj_ty_variable', sumOf(list) - fix)}</p><p class="fpj-small fpj-mid">${esc(T('fpj_fs_newest'))}</p></section>`;
        }
        return `<div class="fin-form fpj-fast fpj-tone ${f.dir}">${head}${chart}<button type="button" class="mi-btn block" data-act="fin-pj-fs-done">${esc(T('fpj_fs_ok'))}</button><button type="button" class="fc-link" data-act="fin-pj-fs-again">${esc(T(`fpj_fs_again_${f.dir}`))}</button></div>`;
    }
    // «Continuar» (un nombre propio, hasta cuándo o la cantidad) y, con todo contestado, «Guardar»
    function fastNext() {
        const f = P.form; if (!f || f.busy || !f.cfg) return undefined;
        const step = curStep(f);
        if (!step) return submitItem();
        const no = (key) => { f.error = T(key); H.render(); return undefined; };
        if (step === 'what') {
            if (!newName(f) || !kindName(f)) return no('fpj_wz_pick');
            if (K.looksLikeCard(kindName(f))) return no('e_CARD_NUMBER');
            if (f.dir === 'out' && !f.distPick) return no('fpj_part_ask');
        } else if (step === 'end') {
            if (f.hasEnd !== 'yes' || !endReady(f)) return no(f.endMode === 'month' ? 'fpj_need_endmonth' : 'fpj_need_count');
        } else if (step === 'amount') {
            if (!eachCents(f)) return no('e_AMOUNT');
            f.scope = ''; f.from = ''; delete f.said.scope; delete f.said.from;
        } else return undefined;
        answer(f, step); H.render(); showAsk(); return undefined;
    }
    // al cambiar de ritmo o entre «se repite» y «una vez», el día que había ya no sirve
    function resetDays(f) {
        Object.assign(f, { day: '', day2: '', weekday: '', start: '', date: '', month: '', anchor: '', calMonth: P.month, lastPick: '', other: false, scope: '', from: '', per: 'each' });
        ['days', 'per', 'scope', 'from'].forEach((k) => delete f.said[k]);
    }
    function setType(f, v) {
        const was = f.said.type ? f.type : '';
        f.type = v; f.said.type = true;
        if (was === v) return;
        if (!repeats(v)) { delete f.said.end; if (!was || repeats(was)) { f.freq = 'once'; resetDays(f); delete f.said.every; } }
        else if (f.freq === 'once') { f.freq = 'month'; resetDays(f); delete f.said.every; }
        if (v === 'partial') { f.hasEnd = 'yes'; delete f.said.end; } else if (was === 'partial') { f.hasEnd = ''; delete f.said.end; }
    }
    function setEvery(f, v) {
        const before = f.said.every ? everyOf(f) : '';
        if (f.freq === 'biweek' && v !== 'biweek') f.start = ''; // el inicio era de la catorcena
        f.freq = v;
        if (v !== before) resetDays(f);
        f.said.every = true;
    }
    function wizard(f) {
        if (f.fast) return fastForm(f);
        return `<form class="fin-form fpj-wiz fpj-tone ${f.dir}" id="mi-fin-pj-form" novalidate>${fillSwitch(f)}${wizTabs(f)}${f.wiz === 3 ? wizWhen(f) : f.wiz === 2 ? wizAmount(f) : wizWhat(f)}</form>`;
    }
    function goWiz(n) {
        const f = P.form; f.wiz = n; f.error = ''; H.render(); window.scrollTo(0, 0);
    }
    // de «Más opciones» se regresa al paso «Cuándo» con lo cambiado, si el formulario corto lo puede mostrar
    function backToWiz() {
        const f = P.form;
        if (!f || f.quick || !f.back || !(EVERY.includes(everyOf(f)) || everyOf(f) === 'once') || (f.start && everyOf(f) !== 'biweek')) return false;
        if (f.dir === 'in') { const list = concepts(data(P.month)); f.concept = !f.name ? '' : list.includes(f.name) ? f.name : '+'; f.newConcept = f.concept === '+' ? f.name : ''; }
        Object.assign(f, { quick: true, wiz: 3, view: 'form', back: false, edit: '', error: '', askScope: false, hasEnd: f.end ? 'yes' : repeats(f.type) ? 'no' : '', endMode: 'month', endMonth: f.end ? f.end.slice(0, 7) : '', endTouched: false, distPick: f.dir === 'out' ? distOfClass(f.cfg, f.classId) || f.distPick : f.distPick });
        const now = snapOf(f); Object.keys(now).forEach((k) => { if (f.snap && now[k] !== f.snap[k]) f.said[k] = true; }); // lo que cambió en «Más opciones» ya está contestado
        tidySaid(f);
        H.render(); window.scrollTo(0, 0);
        return true;
    }
    // «Seguir» y «Agregar»: cada paso pide lo suyo antes de avanzar
    function wizNext(to) {
        const f = P.form; if (!f || f.busy || !f.cfg) return undefined;
        const no = (step, key) => { f.wiz = step; f.error = T(key); H.render(); };
        const want = to || (f.wiz < 3 && !(f.id && f.wiz === 2) ? f.wiz + 1 : 4);
        if (want === 1) return goWiz(1);
        if (!whatName(f)) return no(1, 'fpj_wz_pick');
        if (K.looksLikeCard(whatName(f)) || K.looksLikeCard(f.newName) || K.looksLikeCard(f.name)) return no(1, 'e_CARD_NUMBER');
        f.said.what = true;
        if (want === 2) return goWiz(2);
        if (!f.said.type) return no(2, 'fpj_need_kind');
        if (repeats(f.type)) {
            if (!f.hasEnd) return no(2, 'fpj_need_end');
            if (!endReady(f)) return no(2, f.endMode === 'month' ? 'fpj_need_endmonth' : 'fpj_need_count');
            f.said.end = true;
        }
        if (!eachCents(f)) return no(2, 'e_AMOUNT');
        if (!f.said.how) return no(2, `fpj_need_how_${f.dir}`);
        if (repeats(f.type) && !f.said.every) return no(2, 'fpj_need_every');
        if (everyOf(f) === 'fortnight' && !f.said.per) return no(2, 'fpj_need_per');
        f.said.amount = true;
        if (want === 3) return goWiz(3);
        if (!daysDone(f)) return no(3, everyOf(f) === 'fortnight' && f.day ? 'fpj_wz_two' : everyOf(f) === 'biweek' ? 'fpj_wz_pickday' : 'fpj_need_days');
        return submitItem();
    }
    // tocar un día del calendario: según cada cuánto, qué queda elegido. Tocar lo ya marcado no lo mueve
    function pickDay(day) {
        const f = P.form; const every = everyOf(f); const month = pickMonth(f); const date = `${month}-${pad2(day)}`;
        if (every === 'once') { f.date = date; return; }
        if (every === 'fortnight') { pickPair(f, day, month); return; }
        if (every === 'biweek') { // la serie empieza en su primer día de este mes, para que se vean todos
            if (previewDays(f, month).some((x) => x.day === day)) return;
            let first = date;
            while (plusDays(first, -14) >= `${K.curMonth()}-01`) first = plusDays(first, -14);
            f.start = first; return;
        }
        if (EVERY_N[every]) { f.day = String(day); f.anchor = month; return; }
        if (every === 'year') { f.month = String(Number(month.slice(5))); f.day = String(day); return; }
        if (previewDays(f, month).some((x) => x.day === day) || (every !== 'week' && Math.min(Number(f.day), daysOf(month)) === day)) return;
        if (every === 'week') f.weekday = String(dowOf(date));
        else f.day = String(day);
    }
    // quincena: los dos días. Tocar uno marcado lo quita; tocar otro cambia el que no acaba de escoger (la primera vez, el más cercano)
    function pickPair(f, day, month) {
        const n = daysOf(month); const val = (s) => Math.min(Number(s), n);
        const sel = [f.day, f.day2].filter(Boolean);
        const hit = sel.find((s) => val(s) === day || previewDays({ ...f, day: s, day2: '' }, month).some((x) => x.day === day));
        const keep = (a, b) => { f.day = a; f.day2 = b; };
        if (hit) { if (sel.length === 2) { const rest = sel.find((s) => s !== hit) || hit; keep(rest, ''); f.lastPick = rest; } return; }
        if (sel.length < 2) keep(sel[0] || String(day), sel[0] ? String(day) : '');
        else {
            const out = sel.includes(f.lastPick) ? sel.find((s) => s !== f.lastPick) : sel.reduce((a, b) => (Math.abs(val(b) - day) <= Math.abs(val(a) - day) ? b : a));
            keep(sel.find((s) => s !== out), String(day));
        }
        f.lastPick = String(day);
    }
    // «Qué y cuánto», «Cada cuánto»…: cada renglón dice lo que tiene y al tocarlo se abre solo ese
    const CHEV = ic('<path d="M9 6l6 6-6 6"/>');
    const sec = (f, id, label, value, body) => `<div class="fpj-sec"><button type="button" class="fpj-sech" data-act="fin-pj-sec" data-value="${id}" aria-expanded="${f.open === id}"><span>${esc(label)}</span><b>${esc(value)}</b>${CHEV}</button>${f.open === id ? `<div class="fpj-secb">${body()}</div>` : ''}</div>`;
    function whenValue(f) {
        if (f.type === 'once' || f.freq === 'once') return shortDay(f.date);
        const day = (d) => (Number(d) === 31 ? T('fpj_last_day') : d);
        if (f.freq === 'month') return T('fpj_s_month', { d: day(f.day) });
        if (EVERY_N[f.freq]) return T(`fpj_s_${f.freq}`, { d: day(f.day) });
        if (f.freq === 'fortnight') return T('fpj_s_fortnight', { a: day(f.day), b: day(f.day2) });
        if (f.freq === 'week') return T('fpj_s_week', { w: weekday(Number(f.weekday)) });
        return T(`fpj_f_${f.freq}`);
    }
    function fullFields(f) {
        const cfg = f.cfg;
        const classes = cfg.classes.filter((c) => c.dir === f.dir);
        const options = [['', T(f.dir === 'out' ? 'fpj_class_pick' : 'fpj_class_none')]].concat(classes.map((c) => [c.id, f.dir === 'out' ? `${distName(cfg.dists.find((x) => x.id === c.dist))} · ${className(c)}` : className(c)]), [['+', T('fpj_class_add')]]);
        const once = f.type === 'once' || f.freq === 'once';
        const mine = classes.find((c) => c.id === f.classId);
        const cents = K.parseAmount(f.amount);
        const what = () => `${fieldInput('mi-fin-pj-name', 'pjName', T('fpj_name'), f.name, 'maxlength="40"')}${fieldInput('mi-fin-pj-amount', 'pjAmount', T('fpj_amount'), f.amount, 'class="fin-big" inputmode="decimal" data-money placeholder="$0" maxlength="20"')}`;
        const when = () => {
            if (once) return dateInput('mi-fin-pj-date', 'pjDate', T('fpj_date'), f.date);
            let out = select('mi-fin-pj-freq', 'pjFreq', T('fpj_freq'), PERIODS.map((p) => [p, T(`fpj_f_${p}`)]), f.freq);
            if (f.freq === 'month') out += dayNum('mi-fin-pj-day', 'pjDay', 'fpj_day', f.day, 'fpj_day_h');
            else if (EVERY_N[f.freq]) out += dayNum('mi-fin-pj-day', 'pjDay', 'fpj_day', f.day, 'fpj_day_h') + anchorChips(f);
            else if (f.freq === 'fortnight') out += `<div class="fpj-two">${dayNum('mi-fin-pj-day', 'pjDay', 'fpj_day1', f.day)}${dayNum('mi-fin-pj-day2', 'pjDay2', 'fpj_day2', f.day2)}</div><p class="fpj-small">${esc(T('fpj_day_h'))}</p>`;
            else if (f.freq === 'week') out += select('mi-fin-pj-weekday', 'pjWeekday', T('fpj_weekday'), weekDays(), f.weekday);
            else if (f.freq === 'biweek') out += dateInput('mi-fin-pj-start', 'pjStart', T('fpj_from'), f.start);
            else if (f.freq === 'days') out += fieldInput('mi-fin-pj-days', 'pjDays', T('fpj_days'), f.days, 'inputmode="numeric" maxlength="60"', T('fpj_days_h'));
            else if (f.freq === 'bymonth') out += `<p class="fpj-small">${esc(T('fpj_bymonth_h'))}</p><div class="fpj-months">${f.months.map((v, i) => `<label><span>${esc(monthWord(i + 1))}</span><input type="text" inputmode="numeric" maxlength="2" data-ff="pjMonths" data-i="${i}" value="${esc(v)}"></label>`).join('')}</div>`;
            else if (f.freq === 'nth') out += `<div class="fpj-two">${select('mi-fin-pj-nth', 'pjNth', T('fpj_nth'), [['1', T('fpj_n_1')], ['2', T('fpj_n_2')], ['3', T('fpj_n_3')], ['4', T('fpj_n_4')], ['-1', T('fpj_n_last')]], f.nth)}${select('mi-fin-pj-weekday', 'pjWeekday', T('fpj_weekday'), weekDays(), f.weekday)}</div>`;
            else if (f.freq === 'year') out += `<div class="fpj-two">${select('mi-fin-pj-month', 'pjMonth', T('fpj_month_l'), Array.from({ length: 12 }, (_, i) => [i + 1, monthWord(i + 1)]), f.month)}${dayNum('mi-fin-pj-day', 'pjDay', 'fpj_day', f.day)}</div>`;
            return out;
        };
        const range = () => `<div class="fpj-two">${dateInput('mi-fin-pj-start', 'pjStart', T('fpj_from'), f.start)}${dateInput('mi-fin-pj-end', 'pjEnd', T('fpj_to'), f.end)}</div>`;
        const rangeValue = f.start && f.end ? `${shortDay(f.start)} – ${shortDay(f.end)}` : f.start ? T('fpj_o_since', { d: shortDay(f.start) }) : f.end ? T('fpj_o_until', { d: shortDay(f.end) }) : T('fpj_o_always');
        const share = () => `${chips('fin-pj-chip', 'who', [['me', T('fpj_w_me')], ['other', T('fpj_w_other')], ['both', T('fpj_w_both')]], f.who, T('fpj_who'))}${f.who === 'me' ? '' : `${f.who === 'both' ? fieldInput('mi-fin-pj-pct', 'pjPct', T('fpj_pct'), f.pct, 'inputmode="numeric" maxlength="3"') : ''}${fieldInput('mi-fin-pj-partner', 'pjPartner', T('fpj_partner'), f.partner, 'maxlength="24"')}<p class="fpj-small">${esc(T('fpj_private'))}</p>`}`;
        const cls = () => `${select('mi-fin-pj-class', 'pjClass', T('fpj_class'), options, f.classId)}${f.classId === '+' ? `<div class="fin-panel">${fieldInput('mi-fin-pj-newname', 'pjNewName', T('fpj_class_name'), f.newName, 'maxlength="30"')}${f.dir === 'out' ? select('mi-fin-pj-newdist', 'pjNewDist', T('fpj_class_dist'), cfg.dists.map((x) => [x.id, distName(x)]), f.newDist) : ''}</div>` : ''}`;
        const how = howList(f.dir).find((x) => x[0] === f.account);
        const rows = [
            sec(f, 'what', T('fpj_o_what'), [f.name, cents === null ? '' : tidy(cents)].filter(Boolean).join(' · ') || '—', what),
            sec(f, 'when', T('fpj_o_when'), whenValue(f), when),
            once ? '' : sec(f, 'adjust', T('fpj_o_adjust'), T(`fpj_o_adj_${f.adjust}`), () => select('mi-fin-pj-adjust', 'pjAdjust', T('fpj_adjust'), ['prev', 'same', 'next'].map((v) => [v, T(`fpj_a_${v}`)]), f.adjust)),
            once ? '' : sec(f, 'range', T('fpj_o_range'), rangeValue, range),
            sec(f, 'how', T(`fpj_o_how_${f.dir}`), how ? how[1] : '—', () => howChips(f)),
            sec(f, 'who', T(`fpj_o_who_${f.dir}`), T(`fpj_w_${f.who}`), share),
            sec(f, 'class', T('fpj_o_class'), f.classId === '+' ? f.newName || '—' : mine ? className(mine) : T('fpj_class_none'), cls),
            sec(f, 'type', T('fpj_o_type'), T(`fpj_ty_${f.type}`), () => chips('fin-pj-chip', 'type', TYPES.map((v) => [v, T(`fpj_ty_${v}`)]), f.type, T('fpj_type'))),
        ];
        // cambió la cantidad de algo que se repite: desde qué pago (al guardar se pide si falta)
        const asks = f.askScope && needsScope(f) ? `<div class="fpj-scope">${wizPick('scope', ['once', 'forward'].map((v) => [v, T(`fpj_scope_${v}`)]), f.scope, T('fpj_scope_q'))}${f.scope ? wizPick('from', upcoming(f, 3).map((u) => [u.base, longDay(u.at)]), f.from, T(`fpj_sfrom_q_${f.scope}`)) : ''}</div>` : '';
        return `<form class="fin-form fpj-full" id="mi-fin-pj-form" novalidate><div class="fpj-secs">${rows.join('')}</div>${asks}${saveRow(f, 'fpj_save')}</form>`;
    }

    // ---- lo que la pantalla necesita cargar ----
    function wants(list) {
        if (F.page !== 'main') return false;
        if (F.sec === 'ana' && F.ana === 'proj') {
            if (P.cmp.mode === 'now') list.push(['proj', P.month, projUrl(P.month)]); else list.push(['pjc', cmpKey(), cmpUrl()]);
            return true;
        }
        if (F.sec === 'add' && !(F.form && F.form.id)) {
            if (K.addMode() === 'plan') { if (P.adj && !P.form) P.month = P.adj.month; list.push(['proj', P.month, projUrl(P.month)]); if (P.adj) list.push(['pjp', K.curMonth(), projUrl(K.curMonth())]); return true; }
            if (has(F.addTab)) {
                if (ITEM_KINDS.includes(F.addTab)) list.push(['items', 'all', '/fin/items']);
                else if (F.addTab === 'card') list.push(['cards', K.localDate(), `/fin/cards?today=${K.localDate()}`]);
                else list.push(['tandas', 'all', '/fin/tandas']);
                return true;
            }
        }
        return false;
    }

    // ============ acciones ============
    const entryOf = (key) => { const d = data(P.month); return d && d.entries.find((e) => e.key === key); };
    const reload = () => { delete F.data.proj; K.invalidate(); };
    async function call(method, url, body, done) {
        try { const out = await H.api(method, url, body); if (done) done(out); return out; }
        catch (e) { if (!K.bad(e, true)) { P.error = H.errText(e); H.render(); } return null; }
    }
    function openForm(id, dir, distPick) {
        const d = data(P.month);
        if (!d) return;
        const it = id ? d.items.find((x) => x.id === id) : null;
        if (id && !it) return;
        P.form = it ? (simple(it) ? quickForm(it.dir, '', it, d) : formFrom(it, d)) : quickForm(dir, distPick, null, d);
        P.ask = null; P.fresh = null; P.calDay = null; P.move = null; H.render(); window.scrollTo(0, 0);
    }
    function closeForm() { P.form = null; H.render(); window.scrollTo(0, 0); }
    // el día nuevo se ve antes de guardarse; si vuelve a su día, ya no hay nada que guardar
    function moveTo(e, date) {
        if (!nearBase(e, date)) return;
        P.move = date === e.date ? null : { key: e.key, to: date }; P.error = '';
        if (date.slice(0, 7) === P.month) P.calDay = { d: dayOf(date), to: dayOf(date), dir: e.dir, key: e.key };
        else if (P.calDay) P.calDay.key = e.key;
        H.render();
    }
    async function saveMove(e, date, all) {
        if (P.busy) return;
        if (K.offline()) { P.error = T('f_d_offline'); H.render(); return; }
        P.busy = true;
        await call('PUT', `/fin/proj/items/${e.id}/move`, { base: e.base, date, all }, () => {
            H.toast(T(all ? 'fpj_mv_done_all' : 'fpj_mv_done_one'));
            if (P.calDay && date.slice(0, 7) === P.month) P.calDay = { d: dayOf(date), to: dayOf(date), dir: e.dir }; else P.calDay = null;
            P.move = null; P.row = ''; reload(); H.render();
        });
        P.busy = false;
    }
    // arrastrar en el calendario: el dedo lleva el pago y al soltarlo queda en ese día (luego se escoge «solo este mes» o todos)
    let drag = null; let draggedAt = 0;
    const cellUnder = (ev, card) => { const at = document.elementFromPoint(ev.clientX, ev.clientY); const c = at && at.closest ? at.closest('.fpj-cal-g > [data-day]') : null; return c && c.closest('.fpj-calcard') === card ? c : null; };
    const dragEnd = (ev, drop) => {
        const d = drag; drag = null; if (!d || !d.ghost) return;
        draggedAt = Date.now(); d.ghost.remove(); d.card.querySelectorAll('.over').forEach((x) => x.classList.remove('over'));
        const cell = drop ? cellUnder(ev, d.card) : null; const e = entryOf(d.key);
        if (cell && e) moveTo(e, `${d.month}-${pad2(Number(cell.dataset.day))}`);
    };
    document.addEventListener('pointerdown', (ev) => {
        const c = ev.target && ev.target.closest ? ev.target.closest('.fpj-cal-g > .mov[data-key]') : null;
        const e = c && ev.isPrimary !== false ? entryOf(c.dataset.key) : null;
        drag = e ? { key: e.key, x: ev.clientX, y: ev.clientY, card: c.closest('.fpj-calcard'), month: c.closest('.fpj-cal').dataset.month, text: `${e.name} · ${short(e.mineCents)}`, ghost: null } : null;
    });
    document.addEventListener('pointermove', (ev) => {
        if (!drag) return;
        if (!drag.ghost) {
            if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 9) return;
            drag.ghost = document.createElement('div'); drag.ghost.className = 'fpj-ghost'; drag.ghost.textContent = drag.text; document.body.appendChild(drag.ghost);
        }
        drag.ghost.style.left = `${Math.min(Math.max(ev.clientX, 70), window.innerWidth - 70)}px`; drag.ghost.style.top = `${ev.clientY}px`;
        drag.card.querySelectorAll('.over').forEach((x) => x.classList.remove('over'));
        const cell = cellUnder(ev, drag.card); if (cell) cell.classList.add('over');
    });
    document.addEventListener('pointerup', (ev) => dragEnd(ev, true));
    document.addEventListener('pointercancel', (ev) => dragEnd(ev, false));
    document.addEventListener('click', (ev) => { if (Date.now() - draggedAt < 350) { ev.stopPropagation(); ev.preventDefault(); } }, true); // lo que se arrastra no cuenta como toque
    // anota un renglón de la proyección como ya pasado (queda en Mis movimientos)
    async function markDone(e, account) {
        return call('POST', `/fin/proj/items/${e.id}/done`, { base: e.base, account, date: e.date <= K.localDate() ? e.date : K.localDate() }, () => { H.toast(T('fpj_done_t')); P.row = ''; P.ask = null; reload(); H.render(); });
    }
    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id);
        P.error = '';
        switch (act) {
            case 'fin-pj-first': {
                openForm(0, 'in');
                if (P.form && v) { Object.assign(P.form, { concept: T(`fpj_c_${v}`), wiz: 2 }); P.form.said.what = true; H.render(); }
            } break;
            case 'fin-pj-first-out': {
                openForm(0, 'out');
                if (P.form && v) { Object.assign(P.form, { classId: v, distPick: distOfClass(P.form.cfg, v), wiz: 2 }); P.form.said.what = true; H.render(); }
            } break;
            case 'fin-pj-parts': P.showParts = !P.showParts; H.render(); break;
            case 'fin-pj-valid': {
                const d = data(P.adj ? P.adj.month : P.month); const n = d && d.next;
                if (!n || P.busy) break;
                if (K.offline()) { H.toast(T('f_d_offline')); break; }
                P.busy = true;
                const out = await call('POST', '/fin/proj/validate', { month: n.month, today: K.localDate() });
                P.busy = false;
                if (out) { H.toast(T('fpj_v_toast', { m: cap(monthWordOf(n.month)) })); if (P.adj) { P.month = K.curMonth(); P.adj = null; } reload(); H.render(); window.scrollTo(0, 0); }
                break;
            }
            case 'fin-pj-ready': {
                if (P.busy) break;
                if (K.offline()) { H.toast(T('f_d_offline')); break; }
                P.busy = true;
                const out = await call('POST', '/fin/proj/ready', { today: K.localDate() });
                P.busy = false;
                if (out) { K.setPlan(out.plan); H.toast(T('fpj_ready_done')); reload(); H.render(); window.scrollTo(0, 0); }
                break;
            }
            case 'fin-pj-adjust': {
                const d = data(P.month); if (!d || !d.next) break;
                Object.assign(P, { adj: { month: d.next.month, row: '', amount: '', error: '' }, month: d.next.month, row: '', fresh: null, calDay: null });
                H.render(); window.scrollTo(0, 0); break;
            }
            case 'fin-pj-adj-close': P.adj = null; P.month = K.curMonth(); H.render(); window.scrollTo(0, 0); break;
            case 'fin-pj-adj-row': {
                if (!P.adj) break;
                const d = data(P.adj.month); const e = d && d.entries.find((x) => `${x.src}:${x.id}` === v);
                Object.assign(P.adj, { row: P.adj.row === v ? '' : v, amount: e ? K.shortText(e.amountCents) : '', error: '' });
                H.render(); break;
            }
            case 'fin-pj-adj-skip': {
                if (!P.adj || P.busy) break;
                if (K.offline()) { H.toast(T('f_d_offline')); break; }
                P.busy = true;
                const out = await call('PUT', `/fin/proj/items/${id}/month`, { month: P.adj.month, skip: v === '1', today: K.localDate() });
                P.busy = false;
                if (out && P.adj) { P.adj.row = ''; reload(); H.render(); }
                break;
            }
            case 'fin-pj-adj-add': {
                if (!P.adj) break;
                openForm(0, v === 'in' ? 'in' : 'out');
                if (P.form) { Object.assign(P.form, { type: 'once', freq: 'once', date: '', calMonth: P.adj.month }); P.form.said.type = true; H.render(); window.scrollTo(0, 0); }
                break;
            }
            case 'fin-pj-cmp': P.cmp.mode = ['months', 'real', 'now'].includes(v) ? v : 'months'; H.render(); break;
            case 'fin-pj-cmp-step': { const next = K.monthShift(el.dataset.month, Number(v)); if (P.cmp.mode === 'real') P.cmp.real = next; else P.cmp.month = next; H.render(); break; }
            case 'fin-pj-go': setStep(v); Object.assign(P, { row: '', amtKey: '', opening: null, fresh: null, calDay: null, move: null }); H.render(); window.scrollTo(0, 0); break;
            case 'fin-pj-detail': P.partDetail = P.partDetail === v ? '' : v; if (P.cfg) P.cfg.edit = ''; H.render(); break;
            case 'fin-pj-nudge': case 'fin-pj-rest': if (P.cfg) { // − ＋ y «poner aquí lo que falta»
                const x = P.cfg.dists.find((y) => y.id === v);
                if (x) { x.pct = String(clampPct((Number(x.pct) || 0) + (act === 'fin-pj-rest' ? 100 - sumPct() : Number(el.dataset.d)))); paintSplit(); }
            } break;
            case 'fin-pj-part': P.partOpen = P.partOpen === v ? '' : v; P.partDetail = ''; if (P.cfg) P.cfg.edit = ''; H.render(); break;
            case 'fin-pj-plan': K.openPlan(''); break;
            case 'fin-pj-view': P.view = v; H.render(); break;
            case 'fin-pj-row': P.row = P.row === v ? '' : v; P.amtKey = ''; P.move = null; H.render(); break;
            case 'fin-pj-acc': P.acc = v; P.accKey = P.ask ? P.ask.key : P.row; H.render(); break;
            case 'fin-pj-done': {
                const e = entryOf(v); if (!e || P.busy) break;
                if (K.offline()) { P.error = T('f_d_offline'); H.render(); break; }
                P.busy = true;
                const acc = ['cash', 'debit', 'credit'].includes(accOf(e)) ? accOf(e) : 'debit';
                await markDone(e, e.dir === 'in' && acc === 'credit' ? 'debit' : acc);
                P.busy = false; break;
            }
            case 'fin-pj-got': {
                const e = entryOf(v); if (!e || P.busy) break;
                if (K.offline()) { H.toast(T('f_d_offline')); break; }
                P.busy = true; await markDone(e, accIn(e)); P.busy = false; break;
            }
            case 'fin-pj-got-other': { const e = entryOf(v); if (e) { P.ask = { key: v, value: '', error: '', busy: false }; P.row = ''; H.render(); const input = document.getElementById('mi-fin-pj-got'); if (input) input.focus(); } break; }
            case 'fin-pj-got-cancel': P.ask = null; H.render(); break;
            case 'fin-pj-undone': { const e = entryOf(v); if (e) await call('DELETE', `/fin/proj/items/${e.id}/done?base=${e.base}`, undefined, () => { H.toast(T('fpj_undone_t')); reload(); H.render(); }); break; }
            case 'fin-pj-amount': { const e = entryOf(v); if (e) { P.amtKey = v; P.amt = e.changed ? K.shortText(e.amountCents) : ''; H.render(); } break; }
            case 'fin-pj-amount-cancel': P.amtKey = ''; H.render(); break;
            case 'fin-pj-skip': { const e = entryOf(v); if (e) await call('PUT', `/fin/proj/items/${e.id}/day`, { base: e.base, skip: !e.skipped }, () => { reload(); H.render(); }); break; }
            case 'fin-pj-edit': S.modal = null; openForm(id); break;
            case 'fin-pj-reg': H.store.set(REG_OPEN, regOpen() ? '0' : '1'); P.row = ''; H.render(); break;
            case 'fin-pj-regview': H.store.set(REG_LOOK, v === 'list' ? 'list' : 'cards'); P.row = ''; H.render(); break;
            case 'fin-pj-regdir': P.flt.dir = v; if (v === 'in') P.flt.cls = ''; P.row = ''; H.render(); break;
            case 'fin-pj-regmore': P.flt.more = !P.flt.more; H.render(); break;
            case 'fin-pj-regf': { const k = el.dataset.k; if (REG_KEYS.includes(k)) P.flt[k] = P.flt[k] === v ? '' : v; P.row = ''; H.render(); break; }
            case 'fin-pj-regclear': P.flt = { ...noFilter(), more: true }; H.render(); break;
            case 'fin-pj-fab': S.modal = { type: 'fin-pj-add', pick: '' }; H.render(); break;
            case 'fin-pj-regpick': { const d = data(P.month); const mine = ((d && d.items) || []).filter((i) => i.dir === v); if (mine.length === 1) { S.modal = null; openForm(mine[0].id); } else if (mine.length) { S.modal = { type: 'fin-pj-add', pick: v }; H.render(); } break; }
            case 'fin-pj-new-in': S.modal = null; openForm(0, 'in'); break;
            case 'fin-pj-new-out': S.modal = null; openForm(0, 'out', v); break;
            case 'fin-pj-cancel': // «‹ Atrás» regresa un paso
                if (P.form && P.form.quick && P.form.fast) { if (P.form.view !== 'form' || !backStep(P.form)) closeForm(); }
                else if (P.form && P.form.quick && !P.form.id && P.form.wiz > 1) goWiz(P.form.wiz - 1); else if (!backToWiz()) closeForm();
                break;
            case 'fin-pj-fill': if (P.form && P.form.quick && (v === 'fast') !== !!P.form.fast) {
                const f = P.form; const fast = v === 'fast'; H.store.set(FILL_KEY, fast ? 'fast' : 'steps');
                Object.assign(f, { fast, view: 'form', edit: '', naming: false, error: '', wiz: whatName(f) ? 2 : 1 });
                H.render(); window.scrollTo(0, 0);
            } break;
            case 'fin-pj-fs-open': if (P.form) { P.form.naming = true; H.render(); const input = document.getElementById('mi-fin-pj-name'); if (input) input.focus(); } break; // «Ponerle nombre»
            case 'fin-pj-fs-set': if (P.form) {
                const f = P.form; const k = el.dataset.k;
                const focus = (id) => { const input = document.getElementById(id); if (input) input.focus(); else showAsk(); };
                f.error = '';
                if (k === 'classId' && (v === '+' || !v)) { f.classId = v; f.distPick = ''; delete f.said.what; H.render(); focus('mi-fin-pj-newname'); break; } // algo nuevo (o regresar a la lista)
                if (k === 'distPick') { f.distPick = v; H.render(); showAsk(); break; }
                if (k === 'hasEnd' && v === 'yes') { f.hasEnd = v; f.endTouched = true; delete f.said.end; H.render(); showAsk(); break; }
                if (k === 'every') setEvery(f, v); else if (k === 'type') setType(f, v); else if (k === 'pair') { [f.day, f.day2] = v.split(','); f.other = false; } else f[k] = v;
                if (k === 'classId') f.distPick = distOfClass(f.cfg, v);
                if (k === 'hasEnd') f.endTouched = true;
                if (k === 'scope') { f.from = ''; delete f.said.from; }
                if (v === '+') delete f.said[STEP_OF[k]]; else answer(f, STEP_OF[k]);
                H.render();
                if (v === '+') focus('mi-fin-pj-newconcept'); else showAsk();
            } break;
            case 'fin-pj-redo': if (P.form) { // «Cambiar» un apartado ya contestado
                const f = P.form; tidySaid(f);
                if (f.id && !f.undo) f.undo = { form: { ...f }, said: { ...f.said } };
                Object.assign(f, { edit: v, error: '', other: false });
                if (v === 'days') { if (everyOf(f) === 'fortnight') { f.day = ''; f.day2 = ''; delete f.said.days; } f.calMonth = ((isNav(everyOf(f)) && nextDate(f)) || P.month).slice(0, 7); }
                H.render(); showAsk();
                if (f.id && v === 'amount') { const input = document.getElementById('mi-fin-pj-amount'); if (input) input.focus(); }
            } break;
            case 'fin-pj-esheet-close': if (P.form) {
                const f = P.form;
                if (f.undo) { const { form, said } = f.undo; Object.assign(f, form, { said, undo: null, edit: '', error: '', sheetShown: '' }); H.render(); }
                else if (f.edit) { f.edit = ''; f.error = ''; tidySaid(f); H.render(); }
                else closeForm(); // lo que faltaba contestar al abrirlo (un gasto sin clasificación): sin contestarlo no se edita
            } break;
            case 'fin-pj-other': if (P.form) { P.form.other = true; H.render(); showAsk(); } break;
            case 'fin-pj-fs-done': closeForm(); break;
            case 'fin-pj-fs-again': if (P.form) { const { dir } = P.form; P.form = null; openForm(0, dir); } break;
            case 'fin-pj-wiz': if (P.form && P.form.quick && Number(v) !== P.form.wiz) wizNext(Number(v)); break;
            case 'fin-pj-what': if (P.form && P.form.quick) {
                const f = P.form;
                if (f.dir === 'in') f.concept = v; else f.classId = v;
                f.error = '';
                if (v !== '+') { f.said.what = true; goWiz(2); }
                else { H.render(); const input = document.getElementById(f.dir === 'in' ? 'mi-fin-pj-newconcept' : 'mi-fin-pj-newname'); if (input) input.focus(); }
            } break;
            case 'fin-pj-look': { const look = v === 'bars' ? 'bars' : 'cal'; if (P.form) P.form.look = look; else H.store.set(LOOK_KEY, look); P.calDay = null; H.render(); break; }
            case 'fin-pj-month': S.modal = { type: 'fin-pj-month', year: Number(P.month.slice(0, 4)), anim: true }; H.render(); break;
            case 'fin-pj-year': if (S.modal && S.modal.type === 'fin-pj-month') { S.modal.year += Number(v) < 0 ? -1 : 1; H.render(); } break;
            case 'fin-pj-setmonth': S.modal = null; goMonth(v || ''); H.render(); break;
            case 'fin-pj-mm': H.store.set(MM_KEY, MM_VIEWS.includes(v) ? v : 'top'); H.render(); break;
            case 'fin-pj-per': H.store.set(PER_KEY, PERS.includes(v) ? v : 'day'); P.calDay = null; H.render(); break;
            case 'fin-pj-day': { const day = Number(v); const dir = el.dataset.dir; P.move = null; P.calDay = P.calDay && P.calDay.d === day && P.calDay.dir === dir ? null : { d: day, to: Number(el.dataset.to) || day, dir }; H.render(); break; }
            case 'fin-pj-sec': if (P.form) { P.form.open = P.form.open === v ? '' : v; H.render(); } break;
            case 'fin-pj-move': { const e = entryOf(el.dataset.key); if (e) moveTo(e, plusDays(P.move && P.move.key === e.key ? P.move.to : e.date, Number(v))); break; }
            case 'fin-pj-move-pick': if (P.calDay) { P.calDay.key = v; P.move = null; H.render(); } break;
            case 'fin-pj-move-cancel': { const e = P.move && entryOf(P.move.key); P.move = null; if (e && P.calDay) Object.assign(P.calDay, { d: dayOf(e.date), to: dayOf(e.date) }); H.render(); break; }
            case 'fin-pj-move-save': { const e = P.move && entryOf(P.move.key); if (e) await saveMove(e, P.move.to, v === 'all'); break; }
            case 'fin-pj-move-back': { const e = entryOf(el.dataset.key); if (e) await saveMove(e, e.was, false); break; }
            case 'fin-pj-pick': case 'fin-pj-last': if (P.form) {
                const f = P.form;
                if (act === 'fin-pj-pick') pickDay(Number(v));
                else if (everyOf(f) === 'fortnight') pickPair(f, 31, `${P.month.slice(0, 4)}-01`); else { f.day = '31'; if (EVERY_N[everyOf(f)]) f.anchor = pickMonth(f); } // «31» es el último: se compara en un mes de 31 días
                f.error = ''; f.from = ''; delete f.said.from;
                const done = daysDone(f);
                if (!done) delete f.said.days; else if (f.fast) answer(f, 'days'); else f.said.days = true;
                H.render(); if (done && f.fast) showAsk();
            } break;
            case 'fin-pj-calm': if (P.form) { const next = K.monthShift(P.form.calMonth, Number(v)); if (next >= K.monthShift(K.curMonth(), -MONTHS_BACK) && next <= K.monthShift(K.curMonth(), MONTHS_AHEAD)) { P.form.calMonth = next; H.render(); } } break;
            case 'fin-pj-full': if (P.form) {
                const f = P.form;
                if (f.dir === 'in') { f.name = f.concept === '+' ? f.newConcept.trim() : f.concept; if (!f.id) f.classId = conceptClass(f.concept); }
                if (f.classId === '+') f.newDist = f.distPick || f.newDist;
                f.end = endOf(f); f.amount = eachText(f); f.per = 'each';
                if (f.weekday === '') f.weekday = '5';
                if (!f.month) f.month = '1';
                if (!f.date) f.date = K.localDate();
                f.snap = snapOf(f);
                f.quick = false; f.back = true; f.open = ''; f.error = ''; H.render(); window.scrollTo(0, 0);
            } break;
            case 'fin-pj-chip': if (P.form) {
                const k = el.dataset.k; const f = P.form;
                const other = f[k] !== v;
                if (k === 'every') setEvery(f, v); else if (k === 'type' && f.quick) setType(f, v); else f[k] = v;
                if (k === 'dir' || (k === 'distPick' && other)) { f.classId = ''; delete f.said.what; }
                if (k === 'type' && !f.quick) { f.said.type = true; if (repeats(v) && f.freq === 'once') f.freq = 'month'; }
                if (k === 'per') f.said.per = true; else if (k === 'account') f.said.how = true; else if (k === 'hasEnd' || (k === 'endMonth' && other)) f.endTouched = true; else if (k === 'scope') f.from = '';
                f.error = ''; H.render();
            } break;
            case 'fin-pj-del-ask': if (P.form && P.form.id) { S.modal = { type: 'fin-pj-del', id: P.form.id, name: whatName(P.form) || P.form.name }; H.render(); } break;
            case 'fin-pj-del-do': S.modal = null; await call('DELETE', `/fin/proj/items/${id}`, undefined, () => { H.toast(T('fpj_deleted')); reload(); closeForm(); }); break;
            case 'fin-pj-origin':
                if (v === 'tanda') { F.addTab = 'tanda'; K.goSec('add', 'done'); }
                else if (v === 'card') { K.goSec('ana'); F.ana = 'card'; F.cardId = id; F.cardCut = ''; F.cardUi = K.blankCardUi(); H.render(); }
                else K.openPart(v === 'owed' ? 'owed' : 'debt');
                break;
            case 'fin-pj-opening': { const d = data(P.month); P.opening = { value: d && d.openingSet ? K.shortText(d.openingCents) : '', error: '' }; H.render(); break; }
            case 'fin-pj-opening-cancel': P.opening = null; H.render(); break;
            case 'fin-pj-class': if (P.cfg) { P.cfg.edit = P.cfg.edit === v ? '' : v; H.render(); } break;
            case 'fin-pj-class-add': if (P.cfg && P.cfg.classes.length < MAX_CLS) { const c = { id: `c${Date.now().toString(36).slice(-9)}`, key: '', name: '', dist: v, dir: v ? 'out' : 'in', cat: '' }; P.cfg.classes.push(c); P.cfg.edit = c.id; H.render(); const input = document.getElementById('mi-fin-pj-cname'); if (input) input.focus(); } break;
            case 'fin-pj-class-ok': if (P.cfg) { P.cfg.classes = P.cfg.classes.filter((c) => c.name.trim() || c.key); P.cfg.edit = ''; H.render(); } break;
            case 'fin-pj-class-del': if (P.cfg) { P.cfg.classes = P.cfg.classes.filter((c) => c.id !== v); P.cfg.edit = ''; H.render(); } break;
            case 'fin-pj-dist-add': if (P.cfg && P.cfg.dists.length < MAX_PARTS) { const id2 = `d${Date.now().toString(36).slice(-9)}`; P.cfg.dists.push({ id: id2, base: 'need', name: '', pct: '0' }); P.partOpen = id2; P.partDetail = id2; H.render(); const input = document.getElementById('mi-fin-pj-dn'); if (input) input.focus(); } break;
            case 'fin-pj-dist-del': if (P.cfg) {
                const gone = P.cfg.dists.find((x) => x.id === v); if (!gone) break;
                const main = P.cfg.dists.find((x) => x.id === gone.base);
                main.pct = String((Number(main.pct) || 0) + (Number(gone.pct) || 0));
                P.cfg.classes.forEach((c) => { if (c.dist === v) c.dist = gone.base; });
                P.cfg.dists = P.cfg.dists.filter((x) => x.id !== v); H.render();
            } break;
            case 'fin-pj-suggested': if (P.cfg) {
                const d = data(P.month);
                if (!d) break;
                // la plantilla, sin perder las clasificaciones que ya usan sus gastos
                const ids = new Set(d.template.classes.map((c) => c.id));
                const have = new Set(d.template.dists.map((x) => x.id));
                const used = new Set(d.items.map((i) => i.classId));
                const mine = P.cfg.classes.filter((c) => used.has(c.id) && !ids.has(c.id)).map((c) => ({ ...c, dist: c.dir === 'out' && !have.has(c.dist) ? 'need' : c.dist }));
                P.cfg = { ...draftOf({ dists: d.template.dists, classes: d.template.classes.concat(mine), partner: P.cfg.partner }), from: d.config };
                P.partOpen = ''; P.partDetail = ''; H.render();
            } break;
            case 'fin-pj-card-new': F.cardForm = { id: 0, name: '', bank: '', last4: '', cutDay: '', payDay: '', error: '', busy: false }; H.render(); break;
            case 'fin-pj-card-buy': F.addMode = 'done'; F.form = K.blankForm('expense'); Object.assign(F.form, { account: 'credit', card: id }); F.addTab = 'expense'; F.cardForm = null; H.render(); window.scrollTo(0, 0); break;
            case 'fin-pj-card-open': K.goSec('ana'); F.ana = 'card'; F.cardId = id; F.cardCut = ''; F.cardUi = K.blankCardUi(); H.render(); break;
            case 'fin-pj-t-new': P.tanda = blankTanda(); H.render(); break;
            case 'fin-pj-t-cancel': P.tanda = null; H.render(); break;
            case 'fin-pj-t-chip': if (P.tanda) { P.tanda.freq = v; H.render(); } break;
            case 'fin-pj-t-put': case 'fin-pj-t-get': {
                const d = K.dget('tandas', 'all'); const t = d && d.tandas.find((x) => x.id === id);
                if (t) { P.tev = { id, kind: act === 'fin-pj-t-get' ? 'get' : 'put', turn: t.next ? t.next.turn : t.myTurn, account: 'cash', date: K.localDate(), error: '', busy: false }; H.render(); }
                break;
            }
            case 'fin-pj-t-acc': if (P.tev) { P.tev.account = v; H.render(); } break;
            case 'fin-pj-t-ev-cancel': P.tev = null; H.render(); break;
            case 'fin-pj-t-del-ask': { const d = K.dget('tandas', 'all'); const t = d && d.tandas.find((x) => x.id === id); if (t) { S.modal = { type: 'fin-pj-tdel', id, name: t.name }; H.render(); } break; }
            case 'fin-pj-t-del-do': S.modal = null; await call('DELETE', `/fin/tandas/${id}`, undefined, () => { H.toast(T('fpj_ta_deleted')); delete F.data.tandas; reload(); H.render(); }); break;
            default: break;
        }
    }
    // ---- guardar ----
    const putConfig = (cfg) => H.api('PUT', '/fin/proj/config', cfg);
    const configBody = (cfg, extra) => ({ dists: cfg.dists, classes: cfg.classes, partner: cfg.partner || '', income: cfg.incomeCents ? K.shortText(cfg.incomeCents) : '', ...extra });
    const SEC_OF = { PJ_DAY: 'when', PJ_DAYS: 'when', PJ_MONTHS: 'when', PJ_FREQ: 'when', PJ_START: 'when', PJ_DATE: 'range', PJ_SHARE: 'who', PJ_PARTNER: 'who', AMOUNT: 'what', PJ_NAME: 'what', ACCOUNT: 'how', PJ_END: 'range' };
    const snapOf = (f) => ({ what: `${f.concept}|${f.newConcept}|${f.classId}|${f.newName}`, type: f.type, end: f.end, every: everyOf(f), amount: String(f.amount), days: `${f.day}|${f.day2}|${f.weekday}|${f.start}|${f.date}|${f.month}|${f.anchor}`, how: f.account });
    const conceptClass = (name) => { const k = CONCEPTS.find((c) => T(`fpj_c_${c}`) === name); return CONCEPT_CLASS[k] || 's_otherin'; };
    async function submitItem() {
        const f = P.form; if (!f || f.busy || !f.cfg) return;
        const d = { config: f.cfg };
        const no = (key, at) => { f.error = T(key); if (at) f.open = at; if (f.fast) f.view = 'form'; H.render(); };
        if (K.offline()) return no('f_d_offline');
        // en el formulario corto el nombre sale del concepto (ingreso) o, si no se escribe, de la clasificación (gasto)
        let name = f.name.trim();
        if (f.quick && f.dir === 'in') name = (f.concept === '+' ? f.newConcept : f.concept).trim();
        else if (f.quick && !name) { const c = f.cfg.classes.find((x) => x.id === f.classId); name = f.classId === '+' ? f.newName.trim() : c ? className(c) : ''; }
        name = name.slice(0, 40);
        if (f.dir === 'out' && !f.classId) return no('fpj_need_class', 'class');
        if (!name) return no('e_PJ_NAME', 'what');
        if (K.looksLikeCard(name)) return no('e_CARD_NUMBER', 'what');
        if (K.looksLikeCard(f.newName)) return no('e_CARD_NUMBER', 'class');
        if (K.looksLikeCard(f.partner)) return no('e_CARD_NUMBER', 'who');
        if (K.parseAmount(f.amount) === null) return no('e_AMOUNT', 'what');
        if (f.classId === '+' && !f.newName.trim()) return no('e_PJ_CLASS_NAME', 'class');
        if (EVERY_N[everyOf(f)] && !f.anchor) return no('fpj_need_first', 'when');
        const end = endOf(f);
        if (f.quick && repeats(f.type) && f.hasEnd === 'yes' && !end) return no('fpj_need_count');
        if (f.type === 'partial' && !end) return no('e_PJ_END', 'range');
        const asks = needsScope(f); // se calcula antes de guardar: los próximos pagos salen de lo que está escrito
        if (asks && !(f.scope && f.from)) { f.askScope = true; return no('fpj_need_scope'); }
        f.error = ''; f.busy = true; H.render();
        try {
            let classId = f.quick && f.dir === 'in' && !f.id ? conceptClass(f.concept) : f.classId;
            const newDist = f.quick ? f.distPick : f.newDist;
            const partner = f.who === 'me' ? d.config.partner || '' : f.partner.trim();
            if (classId === '+' || partner !== (d.config.partner || '')) {
                let classes = d.config.classes;
                if (classId === '+') { classId = `c${Date.now().toString(36).slice(-9)}`; classes = classes.concat([{ id: classId, name: f.newName.trim(), dist: f.dir === 'out' ? newDist : '', dir: f.dir, cat: '' }]); }
                await putConfig(configBody(d.config, { classes, partner }));
                P.cfg = null; // lo que se estuviera cambiando del reparto se vuelve a leer: si no, se perdería la clasificación nueva
            }
            const first = firstMonth(f);
            const body = { first, dir: f.dir, name, amount: K.normAmount(eachText(f)), type: f.type, freq: f.freq, day: f.day, day2: f.day2, weekday: f.weekday, nth: f.nth, month: f.month, days: f.days, months: f.months, date: f.date, start: f.start, end, adjust: f.adjust, who: f.who, pct: f.pct, classId, account: f.dir === 'in' && f.account === 'credit' ? 'debit' : f.account, ...(asks ? { change: { mode: f.scope, base: f.from } } : {}) };
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/proj/items/${f.id}` : '/fin/proj/items', body);
            // lo recién agregado se ve: su renglón, sus días en el calendario y cuánto sumó
            P.fresh = !f.id && out && out.item ? { id: out.item.id, dir: f.dir, at: 0 } : null; P.calDay = null;
            if (everyOf(f) === 'once' && f.date.slice(0, 7) >= K.monthShift(K.curMonth(), -MONTHS_BACK) && f.date.slice(0, 7) <= K.monthShift(K.curMonth(), MONTHS_AHEAD)) P.month = f.date.slice(0, 7);
            if (f.quick && f.fast && !f.id) { // lo nuevo se queda para enseñar su mes; al salir se regresa al que se veía
                const next = everyOf(f) !== 'once' && isNav(everyOf(f)) ? nextDate(f) : '';
                if (next && next.slice(0, 7) <= K.monthShift(K.curMonth(), MONTHS_AHEAD)) f.doneMonth = next.slice(0, 7);
                Object.assign(f, { view: 'done', busy: false, sheet: '', savedId: f.id || (out && out.item && out.item.id) || 0 }); reload(); H.render(); window.scrollTo(0, 0); return undefined;
            }
            H.toast(T(f.id ? 'fpj_saved_changes' : f.quick ? (f.dir === 'in' ? 'fpj_saved_in' : 'fpj_saved_out') : 'fpj_saved')); reload(); closeForm();
        } catch (e) { if (K.bad(e, true)) return; f.busy = false; f.error = H.errText(e); if (f.fast) f.view = 'form'; const at = !f.quick && SEC_OF[e.code]; if (at) f.open = at; H.render(); }
        return undefined;
    }
    async function submitConfig() {
        const c = P.cfg; if (!c || c.busy) return;
        const no = (key) => { c.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (sumPct() !== 100) return no('e_PJ_PCT');
        // lo que ganas: lo que dice la proyección del mes que se ve
        const d = data(P.month); const income = d ? incomeOf(d) : 0;
        const classes = c.classes.filter((k) => k.name.trim() || k.key);
        c.error = ''; c.busy = true; H.render();
        try {
            await putConfig({ dists: c.dists.map((x) => ({ id: x.id, base: x.base, name: x.name.trim(), pct: Number(x.pct) || 0, tpl: x.tpl === true })), classes, partner: c.partner, income: income ? K.normAmount(K.shortText(income)) : '' });
            P.cfg = null; H.toast(T('fpj_cfg_saved')); reload(); delete F.data.now; delete F.data.sum; setStep('out'); P.partOpen = ''; P.partDetail = ''; H.render(); window.scrollTo(0, 0);
        } catch (e) { if (K.bad(e, true)) return; c.busy = false; c.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitAmount() {
        const e = entryOf(P.amtKey); if (!e) return;
        if (P.amt.trim() && K.parseAmount(P.amt) === null) { P.error = T('e_AMOUNT'); H.render(); return; }
        await call('PUT', `/fin/proj/items/${e.id}/day`, { base: e.base, amount: P.amt.trim() ? K.normAmount(P.amt) : '' }, () => { P.amtKey = ''; reload(); H.render(); });
    }
    async function submitOpening() {
        const o = P.opening; if (!o) return;
        try { await H.api('PUT', '/fin/proj/opening', { month: P.month, amount: o.value.trim() }); P.opening = null; reload(); H.render(); }
        catch (e) { if (K.bad(e, true)) return; o.error = H.errText(e); H.render(); }
    }
    async function submitTanda() {
        const f = P.tanda; if (!f || f.busy) return;
        const no = (key) => { f.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (!f.name.trim()) return no('e_PJ_NAME');
        if (K.looksLikeCard(f.name)) return no('e_CARD_NUMBER');
        if (K.parseAmount(f.amount) === null) return no('e_AMOUNT');
        const turns = Number(f.turns); const mine = Number(f.myTurn);
        if (!(turns >= 2 && turns <= 60 && mine >= 1 && mine <= turns)) return no('e_PJ_TURNS');
        f.error = ''; f.busy = true; H.render();
        try {
            await H.api('POST', '/fin/tandas', { name: f.name.trim(), amount: K.normAmount(f.amount), freq: f.freq, turns: f.turns, myTurn: f.myTurn, start: f.start });
            P.tanda = null; H.toast(T('fpj_ta_saved')); delete F.data.tandas; reload(); H.render();
        } catch (e) { if (K.bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitTandaEvent() {
        const ev = P.tev; if (!ev || ev.busy) return;
        ev.error = ''; ev.busy = true; H.render();
        try {
            await H.api('POST', `/fin/tandas/${ev.id}/events`, { kind: ev.kind, turn: ev.turn, account: ev.account, date: ev.date });
            P.tev = null; H.toast(T('fpj_ta_saved_ev')); delete F.data.tandas; reload(); H.render();
        } catch (e) { if (K.bad(e, true)) return; ev.busy = false; ev.error = H.errText(e); H.render(); }
    }
    // «¿Cuánto llegó?»: otra cantidad para ese día y se anota
    async function submitGot() {
        const a = P.ask; if (!a || a.busy) return;
        const e = entryOf(a.key); if (!e) return;
        const no = (text) => { a.error = text; a.busy = false; H.render(); };
        if (K.offline()) return no(T('f_d_offline'));
        if (K.parseAmount(a.value) === null) return no(T('e_AMOUNT'));
        a.error = ''; a.busy = true; H.render();
        try {
            await H.api('PUT', `/fin/proj/items/${e.id}/day`, { base: e.base, amount: K.normAmount(a.value) });
            await H.api('POST', `/fin/proj/items/${e.id}/done`, { base: e.base, account: accIn(e), date: e.date <= K.localDate() ? e.date : K.localDate() });
            P.ask = null; H.toast(T('fpj_done_t')); reload(); H.render();
        } catch (err2) { if (K.bad(err2, true)) return; no(H.errText(err2)); }
        return undefined;
    }
    async function submitAdjust() {
        const a = P.adj; if (!a || !a.row || P.busy) return;
        const no = (key) => { a.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (K.parseAmount(a.amount) === null) return no('e_AMOUNT');
        const id = Number(a.row.split(':')[1]);
        P.busy = true;
        try { await H.api('PUT', `/fin/proj/items/${id}/month`, { month: a.month, amount: K.normAmount(a.amount), today: K.localDate() }); a.row = ''; a.error = ''; H.toast(T('fpj_saved')); reload(); H.render(); }
        catch (e) { if (!K.bad(e, true)) { a.error = H.errText(e); H.render(); } }
        P.busy = false;
        return undefined;
    }
    function submit(form) {
        if (form.id === 'mi-fin-pj-got-form') submitGot();
        else if (form.id === 'mi-fin-pj-form') { if (P.form && P.form.quick) { if (P.form.fast) fastNext(); else wizNext(); } else submitItem(); }
        else if (form.id === 'mi-fin-pj-cfg-form') submitConfig();
        else if (form.id === 'mi-fin-pj-amt-form') submitAmount();
        else if (form.id === 'mi-fin-pj-adj-form') submitAdjust();
        else if (form.id === 'mi-fin-pj-open-form') submitOpening();
        else if (form.id === 'mi-fin-pj-tanda-form') submitTanda();
        else if (form.id === 'mi-fin-pj-tev-form') submitTandaEvent();
    }
    // Lo que se escribe se guarda sin repintar (no se pierde el cursor); los desplegables que cambian lo que se ve, sí repintan
    function field(ff, el) {
        const v = el.value;
        const digits = (n) => { el.value = el.value.replace(/\D+/g, '').slice(0, n); return el.value; };
        const f = P.form; const c = P.cfg;
        if (ff === 'pjRegQ') {
            P.flt.q = v; P.row = '';
            const box = document.getElementById('mi-fin-pj-reg'); const d = data(P.month);
            if (box && d) box.innerHTML = regList(d, d.shared ? P.view : 'mine', d.config.partner || T('fpj_other'));
            return true;
        }
        if (f) {
            if (ff === 'pjCount') { f.count = digits(3); f.endTouched = true; const go = document.getElementById('mi-fin-pj-go'); if (go) go.disabled = !countOk(f); return true; }
            const plain = { pjName: 'name', pjAmount: 'amount', pjNewName: 'newName', pjNewDist: 'newDist', pjDays: 'days', pjDate: 'date', pjStart: 'start', pjEnd: 'end', pjPartner: 'partner', pjAdjust: 'adjust', pjNewConcept: 'newConcept' };
            if (plain[ff]) {
                f[plain[ff]] = v;
                if (ff === 'pjName' && f.was) { const save = document.querySelector('.fpj-bar button'); if (save) save.disabled = f.was === editSnap(f); }
                if (ff === 'pjAmount') { // lo de abajo y lo de arriba se actualizan sin repintar (no se pierde el cursor)
                    const live = document.getElementById('mi-fin-pj-live'); if (live) live.innerHTML = liveText(f);
                    const top = document.getElementById('mi-fin-pj-crumb2'); if (top) top.textContent = crumbValue(f, 2);
                    const note = document.getElementById('mi-fin-pj-fsnote'); if (note) note.textContent = fsNote(f);
                }
                const go = document.getElementById('mi-fin-pj-go');
                if (go && (ff === 'pjAmount' || ff === 'pjNewConcept' || ff === 'pjNewName')) go.disabled = ff === 'pjAmount' ? !(eachCents(f) > 0) : ff === 'pjNewName' && f.fast ? !(v.trim() && f.distPick) : !v.trim();
                return true;
            }
            if (ff === 'pjDay') { f.day = digits(2); return true; }
            if (ff === 'pjDay2') { f.day2 = digits(2); return true; }
            if (ff === 'pjPct') { f.pct = digits(3); return true; }
            if (ff === 'pjMonths') { f.months[Number(el.dataset.i)] = digits(2); return true; }
            if (ff === 'pjWeekday') { f.weekday = v; return true; }
            if (ff === 'pjNth') { f.nth = v; return true; }
            if (ff === 'pjMonth') { f.month = v; return true; }
            if (ff === 'pjClass') { if (f.classId !== v) { f.classId = v; H.render(); } return true; }
            if (ff === 'pjFreq') { if (f.freq !== v) { f.freq = v; H.render(); } return true; }
            if (ff === 'pjConcept') { if (f.concept !== v) { f.concept = v; H.render(); } return true; }
            if (ff === 'pjPart') { if (f.distPick !== v) { f.distPick = v; f.classId = ''; H.render(); } return true; }
        }
        if (c) {
            if (ff === 'pjcPct') { const x = c.dists.find((d) => d.id === el.dataset.i); if (x) x.pct = digits(3); paintSplit(); return true; }
            if (ff === 'pjcDistName') { const x = c.dists.find((d) => d.id === el.dataset.i); if (x) { x.name = v; const title = document.getElementById(`fpj-name-${x.id}`); if (title) title.textContent = distName(x); } return true; }
            if (ff.startsWith('pjcBase:')) { const x = c.dists.find((d) => d.id === ff.slice(8)); if (x) x.base = v; return true; }
            const k = c.classes.find((x) => x.id === c.edit);
            if (k && ff === 'pjcName') { k.name = v; return true; }
            if (k && ff === 'pjcDist') { if (k.dist !== v) { k.dist = v; H.render(); } return true; }
            if (k && ff === 'pjcCat') { k.cat = v; return true; }
        }
        if (ff === 'pjAdjAmt') { if (P.adj) P.adj.amount = v; return true; }
        if (ff === 'pjAmtDay') { P.amt = v; return true; }
        if (ff === 'pjGot' && P.ask) { P.ask.value = v; return true; }
        if (ff === 'pjOpening' && P.opening) { P.opening.value = v; return true; }
        const t = P.tanda;
        if (t) {
            if (ff === 'pjTName') { t.name = v; return true; }
            if (ff === 'pjTAmount') { t.amount = v; return true; }
            if (ff === 'pjTTurns') { t.turns = digits(2); return true; }
            if (ff === 'pjTMine') { t.myTurn = digits(2); return true; }
            if (ff === 'pjTStart') { t.start = v; return true; }
        }
        if (ff === 'pjTevDate' && P.tev) { P.tev.date = v; return true; }
        return true;
    }
    const goMonth = (month) => { if (/^\d{4}-\d{2}$/.test(month) && month !== P.month) Object.assign(P, { month, row: '', amtKey: '', opening: null, ask: null, fresh: null, calDay: null, move: null }); };
    // hoja para escoger el mes: el año con sus flechas y los doce meses; el de hoy marcado
    function monthSheet(m) {
        const now = K.curMonth(); const min = K.monthShift(now, -MONTHS_BACK); const max = K.monthShift(now, MONTHS_AHEAD);
        const y = Math.min(Number(max.slice(0, 4)), Math.max(Number(min.slice(0, 4)), m.year));
        const enter = m.anim; m.anim = false; // solo entra deslizándose al abrir; al cambiar de año no parpadea
        const cells = Array.from({ length: 12 }, (_, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; return `<button type="button"${k === now ? ' class="now"' : ''} data-act="fin-pj-setmonth" data-value="${k}" aria-pressed="${k === P.month}" aria-label="${esc(cap(K.monthLabel(k)))}"${k < min || k > max ? ' disabled' : ''}>${esc(short3(k))}${k === now ? `<small>${esc(T('ms_today'))}</small>` : ''}</button>`; }).join('');
        const arrow = (step, label, path, off) => `<button type="button" data-act="fin-pj-year" data-value="${step}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${ic(path)}</button>`;
        return `<div class="mi-modal-bg fpj-ms-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="modal-close" aria-label="${esc(T('ms_close'))}"></button><div class="mi-modal fpj-ms${enter ? ' in' : ''}" role="dialog" aria-modal="true" aria-label="${esc(T('fpj_month_aria'))}"><div class="fpj-ms-grip" aria-hidden="true"></div><div class="fpj-ms-year">${arrow(-1, T('ms_prev'), '<path d="m15 18-6-6 6-6"/>', `${y - 1}-12` < min)}<b>${y}</b>${arrow(1, T('ms_next'), '<path d="m9 18 6-6-6-6"/>', `${y + 1}-01` > max)}</div><div class="fpj-ms-grid">${cells}</div></div></div>`;
    }
    function modal(m) {
        if (m.type === 'fin-pj-month') return monthSheet(m);
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, body, act) => shell(`<h2>${esc(title)}</h2><p class="mi-muted" style="margin:0">${esc(body)}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${act}" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-pj-add') return regSheet(m, shell);
        if (m.type === 'fin-pj-del') return ask(T('fpj_del_ask', { n: m.name }), T('fpj_del_body'), 'fin-pj-del-do');
        if (m.type === 'fin-pj-tdel') return ask(T('fpj_ta_del_ask', { n: m.name }), T('fpj_ta_del_body'), 'fin-pj-t-del-do');
        return '';
    }
    // al cambiar de pestaña en «Anotar», lo abierto de la anterior se deja
    const tabChanged = () => { P.tev = null; F.cardForm = null; };
    const saved = (kind) => { delete P.drafts[kind]; };

    return { has, tabs, addView, planView, formOpen, setStep, monthView, wants, click, submit, field, modal, leave, reset, startAdjust, tabChanged, saved };
};
})();
