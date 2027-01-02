// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · pieza 2 (Daniel, 2026-12-11): FINANZAS PERSONALES «Solo yo», dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiFin, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endFinanceRoutes.js (/api/public/mi/fin/*) y los datos son SOLO de la persona.
//   · ORDENADA COMO EL CHECADOR (Daniel, 2026-12-25): cuatro partes.
//       Análisis (General · En qué gasto · Tengo y debo): solo gráficas, no se captura nada.
//       Anotar (Gasto · Ingreso · Abonar): el ÚNICO lugar donde se meten los datos del día.
//       Mis movimientos: el historial por quincena, mes o año, con los días cerrados (tocas uno y se abre).
//       Mi perfil · Finanzas: lo que se llena una vez (presupuesto con un solo «Guardar», metas, lo que debo, me deben, lo que invertí y mis datos).
//   · La barra de abajo (Umbral · Análisis · Anotar · Movimientos) la pone mi-svcnav.js.
//   · Sin internet SOLO aquí: la captura se guarda en este aparato (localStorage, con un id que genera el aparato) y se manda sola al volver la conexión; el servidor no duplica si se repite el id.
//   · Cuentas: SOLO el tipo (efectivo, débito o crédito); nunca números de tarjeta.
//   · Solo se muestra si el servidor dice finance.visible en /me (es un servicio de SGN para todas las personas). Pausado (solo datos heredados): se ve y se descarga, no se captura.
//   · Todo texto de la persona se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
//   · Los dibujos salen de mi-fin-charts.js (barras y columnas propias, sin librerías; cada gráfico con su cifra escrita).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const EXPENSE = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const BUDGET_ORDER = ['home', 'food', 'transport', 'eating_out', 'fun', 'health', 'education', 'clothes', 'other_exp']; // en «Mi presupuesto»: primero lo grande
const INCOME = ['salary', 'extra', 'other_inc'];
const ACCOUNTS = ['cash', 'debit', 'credit'];
const LINKED_INCOME = ['loan_back', 'invest_out']; // categorías que solo crea un registro de deuda, inversión o préstamo (no se eligen a mano)
const ITEM_NAME_MAX = 40;
const NOTE_MAX = 120; const GOAL_NAME_MAX = 40; const MAX_CENTS = 9999999999; const KEEP_DAYS = 90;
const BACK = { q: 119, m: 59, y: 4, w: 259, c: 129 };   // cuánto se puede ir atrás (la captura acepta hasta 5 años)
const DAY_MAX = 200;                    // movimientos de un día que se piden al abrirlo
const PARTS = ['books', 'start', 'cards', 'met', 'debt', 'owed', 'inv', 'data'];   // la proyección, el reparto y el presupuesto viven en Anotar › Proyección (2026-12-29)
const SPLIT_KEYS = ['need', 'want', 'save', 'invest'];
// «Mis libros» (Daniel, 2026-12-26): en un libro de negocio cada «¿En qué?» ya trae su clase (costo, operación, administración o financiero); igual que endFinance.js
const BIZ_CLASS = { merch: 'cost', rent: 'oper', payroll: 'oper', utilities: 'oper', shipping: 'oper', ads: 'oper', other_oper: 'oper', accounting: 'admin', office: 'admin', taxes: 'admin', interest: 'fin' };
const BIZ_EXPENSE = Object.keys(BIZ_CLASS);
const BIZ_INCOME = ['sales', 'salary', 'extra', 'other_inc'];
const INCOME_ORDER = ['sales'].concat(INCOME, LINKED_INCOME, ['move_in']);
const CLASSES = ['cost', 'oper', 'admin', 'fin'];
const BOOK_KINDS = ['trade', 'commerce', 'venture', 'company', 'job'];
const BOOK_NAME_MAX = 24;
const expenseOf = (book) => (book ? BIZ_EXPENSE : EXPENSE);
const incomeOf = (book) => (book ? BIZ_INCOME : INCOME);
const PART_KINDS = { debt: ['debt', 'loan_in'], owed: ['loan_out'], inv: ['invest'] }; // qué registros enseña cada parte de Mi perfil

const TXT = {
    es: {
        f_title: 'Finanzas personales', f_tile_sub: 'Tus ingresos, gastos, presupuesto y metas', f_tile_paused: 'En pausa: solo puedes ver y descargar', f_offered_by: 'Lo ofrece {name}',
        f_sec_ana: 'Análisis', f_sec_add: 'Anotar', f_sec_mov: 'Mis movimientos', f_a_gen: 'Resumen', f_res_mine: 'Tu dinero personal', f_flow: 'Entró menos salió', f_a_more: 'Más vistas', f_a_st_short: 'Estados', f_a_cat: 'En qué gasto', f_a_have: 'Tengo y debo', f_ana_aria: 'Qué quieres ver',
        f_r_aria: 'Periodo', f_r_w: 'Semana', f_r_c: 'Catorcena', f_r_q: 'Quincena', f_r_m: 'Mes', f_r_y: 'Año', f_prev: 'Anterior', f_next_m: 'Siguiente', f_q_label: '{a} al {b} de {month}',
        f_left_w: 'Te quedan esta semana', f_left_c: 'Te quedan esta catorcena', f_left_m: 'Te quedan este mes', f_left_q: 'Te quedan esta quincena', f_left_y: 'Te quedan este año', f_left_past: 'Te quedaron', f_short: 'Salió más de lo que entró',
        f_none_period: 'No hay nada anotado en este periodo.', f_go_add: 'Anotar', f_set_budget: 'Poner mi presupuesto', f_change_budget: 'Cambiar mis topes', f_report: 'Reporte', f_profile: 'Mi perfil',
        f_paused_title: 'Servicio pausado.', f_paused_body: 'Tus datos siguen contigo {n} días más. Puedes ver y descargar, no capturar.', f_offline: 'Sin conexión. Lo que captures se guarda en este aparato y se envía solo al volver la señal.',
        f_pending: 'Pendiente de enviar ({n})', f_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', f_pending_discard: 'Descartar pendientes', f_pending_ask: '¿Descartar los movimientos que no se han enviado? No se podrán recuperar.',
        f_mydata_title: 'Mis datos de Finanzas', f_mydata_body: 'Guardaste {n} registros de Finanzas personales (movimientos, presupuesto, metas, deudas e inversiones). Son tuyos aunque el servicio no esté disponible: puedes descargarlos o borrarlos cuando quieras.',
        f_logout_title: 'Hay {n} movimientos sin enviar', f_logout_body: 'Si cierras sesión se pierden: al salir, lo de Finanzas guardado en este aparato se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', f_logout_cancel: 'Cancelar, seguir aquí', f_logout_yes: 'Cerrar sesión y perderlos',
        f_failed_title: 'No se pudieron guardar ({n})', f_failed_hint: 'El servidor no los aceptó. Revisa los datos y vuelve a capturarlos.', f_failed_discard: 'Quitar', f_sync_done: 'Movimientos guardados que ya se enviaron: {n}.', f_sync_blocked: 'Los pendientes no se pueden enviar ahora: {why}',
        f_consent_title: 'Antes de empezar', f_consent_p1: 'Finanzas personales es un espacio solo tuyo: ningún negocio, ni los que agregaste en tu cartera, ve lo que captures.', f_consent_p2: 'La app no se conecta a tu banco ni guarda números de tarjeta ni de cuenta: solo anotas montos y el tipo de cuenta (efectivo, débito o crédito).',
        f_consent_legal: '[POR CONFIRMAR con abogado] Aquí irá el aviso de privacidad de Finanzas personales.', f_consent_link: 'Ver el aviso de privacidad de SGN', f_consent_check: 'Leí y acepto', f_consent_btn: 'Aceptar y empezar',
        f_inc_by_cat: 'De dónde entró', f_no_exp: 'No hay gastos en este mes.', f_filter_label: 'Mostrar', f_mov_all: 'Todos los movimientos', f_filter_all: 'Todos', f_filter_inc: 'Ingresos', f_filter_exp: 'Gastos', f_pending_tag: 'Pendiente de enviar',
        f_acc_cash: 'Efectivo', f_acc_debit: 'Débito', f_acc_credit: 'Tarjeta de crédito',
        f_mov_none: 'No hay movimientos en este periodo.', f_edit: 'Editar', f_del: 'Borrar', f_ticket: 'Ticket', f_docs: 'Documentos', f_with_ticket: 'con ticket', f_download_plan: 'Descargar mi proyección y tandas', f_download: 'Descargar mis movimientos', f_downloaded: 'Descarga lista.',
        f_del_ask: '¿Borrar este movimiento? No se puede deshacer.', f_del_yes: 'Sí, borrar', f_deleted: 'Movimiento borrado.',
        f_edit_title: 'Editar movimiento', f_kind_exp: 'Gasto', f_kind_inc: 'Ingreso', f_kind_pay: 'Abonar', f_kind_label: 'Qué vas a anotar',
        f_amount: 'Monto', f_in_q: '¿En qué?', f_from_q: '¿De qué?', f_paid_with: '¿Con qué pagaste?', f_went_to: '¿A dónde entró?',
        f_today: 'Hoy', f_yesterday: 'Ayer', f_note_short: 'Nota', f_note: 'Nota (opcional)', f_note_hint: 'Ej. comida con Ana. No escribas números de tarjeta.', f_date: 'Fecha',
        f_save: 'Guardar', f_save_exp: 'Guardar gasto', f_save_inc: 'Guardar ingreso', f_saving: 'Guardando…',
        f_saved: 'Movimiento guardado.', f_saved_offline: 'Guardado en este aparato. Se enviará al volver la conexión.', f_edited: 'Movimiento actualizado.', f_edit_offline: 'Para editar necesitas conexión.',
        f_photo_remove: 'Quitar la foto', f_photo_off: 'La foto del ticket necesita conexión.', f_photo_failed: 'El movimiento se guardó, pero la foto del ticket no se pudo subir.',
        f_dup_title: '¿Es el mismo?', f_dup_text: 'Ya tienes un movimiento igual ese día: {amount} en «{cat}».', f_dup_same: 'Es el mismo, no guardar', f_dup_other: 'No, es otro. Guardar',
        f_book: 'Libro', f_b_all: 'Todo junto', f_b_me: 'Personal', f_b_new: '＋ Agregar libro', f_b_gone: 'Libro borrado',
        f_pf_books: 'Mis libros', f_pf_books_sub0: 'Solo Personal', f_pf_books_sub: 'Personal y {n} más', f_books_intro: 'Separa el dinero de tu negocio del tuyo. Cada libro lleva sus ingresos, costos y gastos.',
        f_b_me_sub: 'Tu sueldo, tu casa y tus gastos', f_b_count0: 'sin movimientos', f_b_count1: '1 movimiento', f_b_countn: '{n} movimientos', f_b_new_t: 'Nuevo libro', f_b_edit_t: 'Cambiar libro',
        f_b_name: 'Nombre del libro', f_b_name_hint: 'Ej. Mi taller, La tiendita.', f_b_kind_l: '¿De qué es?', f_b_save: 'Guardar libro', f_b_saved: 'Libro guardado.', f_b_deleted: 'Libro borrado.',
        f_bk_trade: 'Oficio', f_bk_commerce: 'Comercio', f_bk_venture: 'Emprendimiento', f_bk_company: 'Empresa', f_bk_job: 'Empleo',
        f_b_del_ask: '¿Borrar el libro «{name}»?', f_b_del_body: 'También se borran sus movimientos ({n}). Lo que pasaste a otro libro se queda ahí. No se puede deshacer.', f_b_del_items: 'También se borran sus deudas, préstamos e inversiones ({n}).', f_b_del_empty: 'No tiene movimientos.',
        f_c_sales: 'Ventas', f_c_merch: 'Mercancía', f_c_rent: 'Renta', f_c_payroll: 'Sueldos', f_c_utilities: 'Luz y agua', f_c_shipping: 'Envíos', f_c_ads: 'Publicidad', f_c_other_oper: 'Otros', f_c_accounting: 'Contador', f_c_office: 'Papelería', f_c_taxes: 'Impuestos', f_c_interest: 'Intereses', f_c_move_out: 'Pasa a otro libro', f_c_move_in: 'Viene de otro libro',
        f_c_opening: 'Con lo que empecé', f_c_opening_adj: 'Ajuste para cuadrar', f_c_loan_new: 'Préstamo que recibí', f_c_loan_give: 'Dinero que presté',
        f_pf_start: 'Con cuánto empiezo', f_pf_start_none: 'Falta: escribe lo que tienes hoy', f_pf_start_sub: 'Efectivo {cash} · Débito {debit}', f_start_intro: 'Escribe lo que tienes hoy. Lo que anotes de días anteriores ya va incluido: no cambia este saldo.', f_start_cash: 'En efectivo, hoy', f_start_debit: 'En tu tarjeta de débito o banco, hoy', f_start_have: 'Según lo anotado: {amount}', f_start_again: 'Si algún día no cuadra, vuelve aquí y escribe lo que tienes. Deja vacío lo que no quieras cambiar.', f_start_need: 'Escribe al menos uno de los dos.', f_start_saved: 'Listo: tus saldos quedaron cuadrados.',
        f_d_move_in: '¿A dónde entró el dinero?', f_d_move_out: '¿De dónde salió el dinero?', f_d_move_none: 'No mover', f_d_move_hint: 'Si ya lo tenías contado antes de empezar a anotar, escoge «No mover».', f_d_move_ask: 'Elige si el dinero entró o salió de tus cuentas.', f_d_move_lbl: 'Movió la cuenta',
        f_class_cost: 'Costo de lo vendido', f_class_oper: 'Gasto de operación', f_class_admin: 'Gasto administrativo', f_class_fin: 'Gasto financiero', f_class_line: 'Se anota como {c}.', f_by_class: 'En qué se fue',
        f_profit_w: 'Utilidad de la semana', f_profit_c: 'Utilidad de la catorcena', f_profit_m: 'Utilidad del mes', f_profit_q: 'Utilidad de la quincena', f_profit_y: 'Utilidad del año', f_profit_past: 'Utilidad', f_loss: 'Pérdida',
        f_kind_move: 'Pasar', f_mv_from: 'De', f_mv_to: 'A', f_mv_how: '¿Cómo pasó?', f_mv_hint: 'Sale de un libro y entra en el otro. En «Todo junto» no cuenta como ingreso ni gasto.', f_mv_save: 'Pasar dinero', f_mv_saved: 'Listo: el dinero pasó de libro.',
        f_mv_row: 'De {a} a {b}', f_mv_row_in: 'Llegó de {b}', f_mv_row_out: 'Pasó a {b}', f_mv_tag: 'Entre libros',
        f_a_st: 'Estados financieros', f_a_t: 'Cuentas T', fst_tabs_aria: 'Qué estado quieres ver', fst_res: 'Resultados', fst_bal: 'Balance', fst_flow: 'Flujo de efectivo',
        fst_empty: 'No hay nada anotado en este periodo.', fst_income: 'Ingresos', fst_gross: 'Utilidad bruta', fst_needs: 'Necesidades', fst_wants: 'Gustos', fst_personal: 'Gastos personales', fst_biz_exp: 'Gastos del negocio',
        fst_profit: 'Utilidad', fst_loss: 'Pérdida', fst_left: 'Me quedó', fst_short: 'Me faltó',
        fst_note_apart: 'Además salieron {amount} en abonos, inversiones o traspasos: no son gasto. Los ves en Flujo de efectivo.', fst_note_cost: 'La mercancía cuenta como costo cuando la pagas.',
        fst_all_have: 'Todo lo que tengo', fst_all_owe: 'Todo lo que debo', fst_net: 'Lo mío de verdad', fst_as_of: 'Así queda al {date}.', fst_result: 'Resultado', fst_clients: 'Clientes que me deben', fst_equipment: 'Equipo e inversiones', fst_stock: 'Mercancía', fst_suppliers: 'Proveedores y otras deudas', fst_biz_loans: 'Préstamos del negocio',
        fst_goals_note: 'De tu dinero, {amount} es ahorro de tus metas.', fst_money: 'Efectivo y bancos', fst_negative: 'Si tu dinero sale en negativo, falta anotar lo que ya tenías o lo que entró.',
        fst_start: 'Con lo que empecé', fst_ins: 'Entradas', fst_outs: 'Salidas', fst_end: 'Con lo que termino', fst_other_in: 'Otros ingresos', fst_collects: 'Cobros de lo que me deben', fst_inv_out: 'Retiros de inversiones', fst_debt_pay: 'Abonos a deudas', fst_invest: 'Inversiones',
        fst_card_note: 'De lo comprado con tarjeta, {amount} todavía no sale de tu dinero.', fst_card_pay: 'Pago de tarjetas', fst_loan_new: 'Préstamos que recibí', fst_loan_give: 'Dinero que presté', fst_flow_note: 'Solo efectivo y banco, con lo que has anotado.',
        fst_t_aria: 'Qué cuenta quieres ver', fst_t_owe: 'Lo que debo', fst_debe: 'Debe (entra)', fst_haber: 'Haber (sale)', fst_debe_owe: 'Debe (pagas)', fst_haber_owe: 'Haber (debes más)', fst_total: 'Total',
        fst_t_note: 'Tú no haces cargos ni abonos: la app acomoda lo que anotas.',
        fst_l_paid: 'Abonos', fst_l_new_debt: 'Deudas nuevas', fst_l_new_loan: 'Préstamos nuevos', fst_l_lent: 'Presté', fst_l_collected: 'Me pagaron', fst_l_put: 'Puse', fst_l_gain: 'Subió de valor', fst_l_taken: 'Retiré', fst_l_drop: 'Bajó de valor',
        fst_control: 'Cómo voy', fst_good: 'Bien', fst_warn: 'Cuidar', fst_bad: 'Atención', fst_guide: 'Los avisos son una guía, no una regla.', fst_over100: 'más de 100 %', fst_months_v: '{n} meses', fst_no_income: 'Sin ingresos en este periodo', fst_no_spend: 'Todavía no hay gastos para calcularlo',
        fst_i_save: 'Para ahorrar e invertir', fst_h_save: 'Lo que te queda de cada $100 que entran', fst_i_debt: 'Deudas contra lo que tengo', fst_h_debt: 'Entre más bajo, mejor', fst_i_debt_biz: 'Deudas contra lo que tiene', fst_h_debt_biz: 'Cuida que no suba',
        fst_i_months: 'Meses que aguanto sin ingreso', fst_h_months: 'Con efectivo y banco', fst_i_margin: 'Margen bruto', fst_h_margin: 'Lo que deja cada $100 vendidos, quitando su costo', fst_i_profit: 'Utilidad', fst_h_profit: 'Lo que queda de cada $100 vendidos',
        fst_i_result: 'Resultado', fst_h_result: 'Ingresos menos gastos; abonar deudas no es gasto', fst_i_net: 'Lo mío de verdad', fst_h_net: 'Lo que tengo menos lo que debo',
        fst_where100: 'De cada $100 que entran', fst_of100: '{n} de cada $100', fst_over_spent: 'Gastaste {amount} más de lo que entró.', fst_aside: 'Aparte: no es gasto',
        f_cardpay_del_ask: '¿Borrar este pago de tarjeta? Vuelves a deber esa cantidad. No se puede deshacer.', f_d_book: 'Libro', f_mv_del_ask: '¿Borrar este paso entre libros? Se quita de los dos. No se puede deshacer.',
        e_BOOK: 'Ese libro ya no existe.', e_BOOK_NAME: 'Escribe un nombre para el libro (hasta 24 letras).', e_BOOK_KIND: 'Elige de qué es.', e_BOOK_TAKEN: 'Ya tienes un libro con ese nombre.', e_TOO_MANY_BOOKS: 'Llegaste al máximo de libros.', e_BOOK_SAME: 'Elige dos libros distintos.', e_PAIR: 'Es dinero que pasaste entre libros: para cambiarlo, bórralo y vuelve a pasarlo.',
        f_quincena: 'Quincena', f_q1: '1.ª (día 15)', f_q2: '2.ª (fin de mes)', f_q_note: 'Quincena', f_q_future: 'Esa fecha todavía no llega: se puso la de hoy.',
        f_c_food: 'Mi súper', f_c_eating_out: 'Comida hecha', f_c_transport: 'Transporte', f_c_home: 'Casa y servicios', f_c_health: 'Salud', f_c_fun: 'Diversión', f_c_clothes: 'Ropa y cuidado', f_c_education: 'Educación', f_c_other_exp: 'Otros gastos',
        f_c_salary: 'Sueldo o quincena', f_c_extra: 'Ingreso extra', f_c_other_inc: 'Otros ingresos',
        f_c_debt_pay: 'Pago de deuda', f_c_invest: 'Inversión', f_c_loan_back: 'Préstamo cobrado', f_c_invest_out: 'Inversión retirada',
        f_ab_owe: 'Lo que debo', f_ab_owed: 'Me deben', f_ab_goals: 'Mis metas', f_ab_inv: 'Lo que invertí', f_ab_inv_sub: 'Aportar, retirar o poner su valor de hoy', f_ab_back: 'Abonar',
        f_ab_empty: 'Aquí salen lo que debes, lo que te deben, tus metas y lo que invertiste. Primero dalos de alta en Mi perfil.', f_ab_to_profile: 'Ir a Mi perfil',
        f_pf_title: 'Finanzas personales', f_pf_bud: 'Mi presupuesto', f_pf_bud_sub1: '{amount} al mes · 1 categoría', f_pf_bud_sub: '{amount} al mes · {n} categorías', f_pf_bud_none: 'Sin topes todavía',
        f_pf_met1: '1 meta', f_pf_metn: '{n} metas', f_pf_met0: 'Sin metas todavía', f_pf_rec1: '1 registro', f_pf_recn: '{n} registros', f_pf_rec0: 'Sin registros', f_pf_data_sub: 'Descargar o borrar',
        f_pf_split: 'Mi reparto', f_split_intro: 'De lo que ganas, cuánto va a cada cosa. Los cuatro suman 100.', f_split_need: 'Necesidades', f_split_want: 'Gustos', f_split_save: 'Ahorro', f_split_invest: 'Inversión o deudas', f_split_income: '¿Cuánto ganas al mes?', f_split_income_hint: 'Si lo dejas vacío, uso los ingresos que anotes en el mes.', f_split_sum: 'Suma: {n} de 100', f_split_saved: 'Reparto guardado.', e_SPLIT: 'Los cuatro números deben sumar 100.',
        f_pf_note: 'Aquí das de alta una deuda, una meta o una inversión. Después, los abonos se hacen en Anotar.',
        f_bud_total: 'Tope al mes (suma de abajo)', f_bud_nocap: 'sin tope', f_bud_hint: 'Deja vacío lo que no quieras limitar.', f_bud_saved_all: 'Presupuesto guardado.',
        f_d_title: 'Deudas e inversiones', f_d_owe: 'Lo que debo', f_d_owed: 'Me deben', f_d_net: 'Neto', f_d_net_hint: 'Lo que invertí + lo que me deben − lo que debo. Solo cuenta lo que sigue abierto.',
        f_d_debts: 'Deudas', f_d_debts_sub: 'Lo que debes a un banco, una tarjeta o una tienda.', f_d_invs_sub: 'Dinero que pusiste a trabajar.',
        f_d_loan_in: 'Me prestaron', f_d_loan_out: 'Yo presté', f_d_add_debt: '＋ Agregar deuda', f_d_add_invest: '＋ Agregar inversión', f_d_add_loan_in: '＋ Me prestaron', f_d_add_loan_out: '＋ Yo presté',
        f_d_empty_debt: 'No tienes deudas anotadas.', f_d_empty_invest: 'No tienes inversiones anotadas.', f_d_empty_loan_in: 'Nadie te ha prestado, o ya lo liquidaste.', f_d_empty_loan_out: 'No has prestado, o ya te pagaron.',
        f_d_kind_debt: 'Deuda', f_d_kind_invest: 'Inversión', f_d_kind_loan_in: 'Préstamo adquirido', f_d_kind_loan_out: 'Préstamo ofrecido',
        f_d_of: 'de {amount}', f_d_left: 'Falta {amount}', f_d_left_out: 'Falta cobrar {amount}', f_d_worth: 'Hoy vale {amount}', f_d_invested_of: 'Invertido {amount}', f_d_tag_paid: 'Liquidada', f_d_tag_collected: 'Cobrado', f_d_tag_closed: 'Cerrada', f_d_tag_overdue: 'Vencida', f_d_due: 'Vence {date}',
        f_d_settled_pay: 'Pagado', f_d_settled_collect: 'Cobrado', f_d_remaining: 'Pendiente', f_d_invested: 'Invertido', f_d_cur_value: 'Valor actual', f_d_withdrawn: 'Retirado', f_d_gain: 'Ganancia', f_d_loss: 'Pérdida',
        f_d_value_set: 'Lo capturaste tú.', f_d_value_calc: 'Calculado con lo que has aportado y retirado.', f_d_who_debt: 'Le debes a', f_d_who_loan_in: 'Te prestó', f_d_who_loan_out: 'Le prestaste a', f_d_who_invest: 'Dónde la tienes', f_d_start: 'Desde', f_d_due_lbl: 'Vence', f_d_note_lbl: 'Nota',
        f_d_amount_debt: 'Monto de la deuda', f_d_amount_loan_in: 'Monto que te prestaron', f_d_amount_loan_out: 'Monto que prestaste', f_d_amount_invest: 'Monto invertido al inicio',
        f_d_do_pay: 'Registrar abono', f_d_do_collect: 'Registrar cobro', f_d_do_add: 'Aportar más', f_d_do_withdraw: 'Retirar', f_d_do_value: 'Actualizar valor', f_d_edit: 'Editar', f_d_delete: 'Borrar este registro',
        f_d_go_pay: 'Abonar en Anotar', f_d_go_collect: 'Cobrar en Anotar', f_d_go_inv: 'Aportar o retirar en Anotar', f_goal_go: 'Abonar en Anotar',
        f_d_ev_pay: 'Abono', f_d_ev_collect: 'Cobro', f_d_ev_add: 'Aporte', f_d_ev_withdraw: 'Retiro', f_d_ev_amount: 'Monto', f_d_ev_acc_out: '¿De qué cuenta sale?', f_d_ev_acc_in: '¿A qué cuenta entra?', f_d_ev_date: 'Fecha', f_d_ev_note: 'Nota (opcional)',
        f_d_ev_hint_out: 'Se anota también en Mis movimientos como gasto.', f_d_ev_hint_in: 'Se anota también en Mis movimientos como ingreso.', f_d_ev_save: 'Guardar', f_d_ev_saved: 'Anotado en tu registro y en Mis movimientos.',
        f_d_hist: 'Historial', f_d_hist_empty: 'Aún no hay movimientos en este registro.', f_d_ev_del: 'Quitar', f_d_ev_del_ask: '¿Quitar este movimiento? También se quita de Mis movimientos y lo pendiente se vuelve a calcular.', f_d_ev_del_yes: 'Sí, quitar', f_d_ev_deleted: 'Movimiento quitado.',
        f_d_val_title: 'Actualizar valor', f_d_val_label: 'Valor de hoy', f_d_val_hint: 'Escribe cuánto vale hoy según tu banco o plataforma. Si lo dejas vacío, se calcula con lo que has aportado y retirado.', f_d_val_save: 'Guardar valor', f_d_val_saved: 'Valor actualizado.',
        f_d_form_debt: 'Agregar deuda', f_d_form_invest: 'Agregar inversión', f_d_form_loan_in: 'Agregar préstamo que me hicieron', f_d_form_loan_out: 'Agregar préstamo que hice', f_d_form_edit: 'Editar registro',
        f_d_name: 'Nombre', f_d_name_hint: 'Ej. Tarjeta de la tienda, CETES, Préstamo a Luis.',
        f_d_trade_loan_out: 'Es de una venta que me van a pagar', f_d_trade_loan_out_hint: 'Cada cobro cuenta como venta de tu negocio.', f_d_trade_debt: 'Es mercancía que me fiaron', f_d_trade_debt_hint: 'Cada pago cuenta como costo de tu mercancía.', f_d_trade_tag: 'Cuenta como', f_d_trade_v_loan_out: 'Venta', f_d_trade_v_debt: 'Mercancía',
        f_d_biz_invest: 'En tu negocio esto es tu Equipo: vitrina, refrigerador, computadora…', f_d_biz_debt: 'En tu negocio aquí van tus proveedores y lo que debes.',
        f_stock_btn: 'Anotar mi mercancía', f_stock_l: 'Mercancía que tengo hoy', f_stock_hint: 'Cuánto te costó lo que tienes para vender. No mueve tu dinero.', f_stock_saved: 'Mercancía anotada.',
        f_split_names_btn: 'Ponerles mis nombres', f_split_name_l: 'Nombre de «{n}»',
        f_c_opening_card: 'Lo que ya debías en la tarjeta', f_ok_tag: '✓ Cuadrado', f_add_card: 'Cuadrar mi tarjeta ›', f_d_who_l_debt: '¿A quién le debes? (opcional)', f_d_who_l_loan_in: '¿Quién te prestó? (opcional)', f_d_who_l_loan_out: '¿A quién le prestaste? (opcional)', f_d_who_l_invest: '¿Dónde la tienes? (opcional)',
        f_d_start_l: 'Fecha de inicio', f_d_due_l: 'Fecha límite (opcional)', f_d_value_l: 'Valor actual (opcional)', f_d_value_form_hint: 'Si no lo pones, se usa lo invertido.', f_d_note_l: 'Nota (opcional)', f_d_nocard: 'No escribas números de tarjeta ni de cuenta.',
        f_d_form_hint: 'Lo que abones, cobres, aportes o retires también se anotará en Mis movimientos.', f_d_save: 'Guardar',
        f_d_created: 'Registro guardado.', f_d_updated: 'Registro actualizado.', f_d_deleted: 'Registro borrado.', f_d_del_ask: '¿Borrar este registro? Si ya tiene abonos o cobros, lo anotado se queda en tu historial. Si no tiene, también se quita el dinero que movió al crearlo. No se puede deshacer.', f_d_del_yes: 'Sí, borrar',
        f_d_offline: 'Para esto necesitas conexión.', f_d_download: 'Descargar mis deudas e inversiones', f_d_gone: 'Ese registro ya no existe.',
        e_ITEM_KIND: 'Elige qué quieres agregar.', e_ITEM_NAME: 'Escribe un nombre (hasta 40 letras, sin números de tarjeta).', e_ITEM_WHO: 'Ese dato puede tener hasta 40 letras.', e_ITEM_DATE: 'Elige una fecha de inicio válida (hasta mañana).', e_ITEM_DUE: 'Elige una fecha límite válida.',
        e_ROLE: 'Esa acción no corresponde a este registro.', e_OVER_REMAINING: 'Ese monto es más de lo que falta. Revisa la cantidad.', e_OVER_VALUE: 'Ese monto es más que el valor actual de la inversión.', e_TOO_MANY_ITEMS: 'Llegaste al máximo de registros.',
        e_LINKED: 'Este movimiento viene de una deuda, una inversión o un préstamo. Para quitarlo, entra a su registro; ahí puedes quitarlo y volver a anotarlo.', e_UID_TAKEN: 'Algo salió mal al guardar. Intenta de nuevo.',
        f_goal_title: 'Mis metas', f_goal_empty: 'Aún no tienes metas. Crea una para ahorrar con calma.', f_goal_new: '＋ Nueva meta', f_goal_name: 'Nombre de la meta', f_goal_target: 'Monto objetivo', f_goal_saved: 'Ya llevo (opcional)', f_goal_create: 'Crear meta',
        f_goal_add: 'Abonar', f_goal_add_amount: 'Monto a abonar', f_goal_done: '¡Meta cumplida!', f_goal_llevas: 'Llevas {saved} de {target}', f_goal_del_ask: '¿Borrar esta meta? No se puede deshacer.', f_goal_created: 'Meta creada.', f_goal_added: 'Abono guardado.', f_goal_deleted: 'Meta borrada.',
        f_del_data: 'Borrar mis datos de Finanzas', f_data_hint: 'Tus datos de Finanzas son solo tuyos. Puedes descargarlos o borrarlos cuando quieras.',
        f_del_data_ask: 'Se borrarán TODOS tus movimientos, libros, fotos de tickets, presupuesto, metas, deudas, inversiones, préstamos y el aviso que aceptaste. Tu cuenta de Umbral y tus demás servicios se quedan. Esto no se puede deshacer. Escribe tu PIN para confirmar.', f_del_data_btn: 'Borrar mis datos', f_del_data_done: 'Se borraron tus datos de Finanzas.',
        f_ticket_title: 'Ticket', f_ticket_remove: 'Quitar el ticket', f_ticket_removed: 'Ticket quitado.', f_loading_err: 'No se pudo cargar. Revisa tu conexión.',
        e_FIN_OFF: 'Finanzas personales no está disponible por ahora.', e_FIN_UNAVAILABLE: 'Este servicio no está disponible para ti por ahora.', e_FIN_CONSENT: 'Primero acepta el aviso para usar Finanzas.', e_FIN_PAUSED: 'El servicio está en pausa: puedes ver y descargar, pero no capturar.',
        e_AMOUNT: 'Escribe un monto mayor a cero, con máximo dos decimales.', e_KIND: 'Elige si es gasto o ingreso.', e_CATEGORY: 'Elige una categoría.', e_ACCOUNT: 'Elige la cuenta.', e_DATE: 'Elige una fecha válida (hasta mañana y no de hace más de 5 años).',
        e_NOTE: 'La nota puede tener hasta 120 letras.', e_CARD_NUMBER: 'Quita los números largos: la app nunca guarda números de tarjeta ni de cuenta.', e_UID: 'Algo salió mal al guardar. Intenta de nuevo.', e_TOO_MANY_MOVEMENTS: 'Llegaste al máximo de movimientos guardados.',
        e_TOO_MANY_RECEIPTS: 'Llegaste al máximo de tickets con foto.', e_TOO_MANY_GOALS: 'Llegaste al máximo de metas.', e_GOAL_NAME: 'Escribe el nombre de la meta (hasta 40 letras, sin números de tarjeta).', e_RECEIPT: 'La foto no sirve: usa una imagen JPG, PNG o WebP.',
        e_CONSENT: 'Marca que aceptas para continuar.', e_NOTHING: 'No hay nada que cambiar.', e_NO_RECEIPT: 'Este movimiento no tiene ticket.', e_DUPLICATE_SUSPECT: 'Ya hay un movimiento igual ese día.',
        // textos de mi-fin-charts.js
        fg_in: 'Entró', fg_out: 'Salió', fg_of_income: '{pct} % de lo que entró', fg_overspent: 'Gastaste {amount} más de lo que entró',
        fg_empty_title: 'Aquí verás cómo va tu dinero.', fg_empty_body: 'Anota tu primer ingreso o gasto y esto se dibuja solo.', fg_empty_btn: 'Anotar mi primer movimiento',
        fg_bud_used: 'Presupuesto usado', fg_bud_of: '{spent} de {total}', fg_today_mark: 'la raya es hoy: el mes va en {pct} %', fg_over: 'Te pasaste {amount}', fg_near_cap: 'Casi llegas al tope de {amount}', fg_cap: 'tope {amount}', fg_no_cap: 'sin tope',
        fg_inc_aria: 'Ingresos por categoría: {list}',
        fg_trend_title: 'Últimos {n} meses', fg_trend_year: 'Los meses de {year}', fg_trend_unit_k: 'cifras en miles', fg_trend_unit_m: 'cifras en millones', fg_unit_k: '{n} mil', fg_unit_m: '{n} M', fg_trend_aria: 'Lo que entró y salió de {from} a {to}',
        fg_trend_tight: 'El mes más ajustado fue {month}: te quedaron {amount}.', fg_trend_tight_neg: 'El mes más ajustado fue {month}: gastaste {amount} más de lo que entró.',
        fg_trend_table: 'Ver como tabla', fg_trend_chart: 'Ver como gráfico', fg_th_month: 'Mes', fg_th_balance: 'Saldo',
        fg_avail: 'Disponible hoy', fg_credit_owe: 'Tarjeta (lo que debes)', fg_credit_favor: 'Tarjeta (a tu favor)', fg_inv_now: 'Lo que invertí (hoy vale)', fg_acc_note: 'Sale de lo que anotas. La app no se conecta a tu banco.',
        fg_goal_name: 'Meta: {name}', fg_goal_of: '{saved} de {target}',
    },
    en: {
        f_title: 'Personal finances', f_tile_sub: 'Your income, expenses, budget and goals', f_tile_paused: 'Paused: you can only view and download', f_offered_by: 'Offered by {name}',
        f_sec_ana: 'Analysis', f_sec_add: 'Add', f_sec_mov: 'My entries', f_a_gen: 'Summary', f_res_mine: 'Your personal money', f_flow: 'In minus out', f_a_more: 'More views', f_a_st_short: 'Statements', f_a_cat: 'Where it goes', f_a_have: 'Have and owe', f_ana_aria: 'What you want to see',
        f_r_aria: 'Period', f_r_w: 'Week', f_r_c: '14 days', f_r_q: 'Half month', f_r_m: 'Month', f_r_y: 'Year', f_prev: 'Previous', f_next_m: 'Next', f_q_label: '{month}, {a}–{b}',
        f_left_w: 'Left this week', f_left_c: 'Left these 14 days', f_left_m: 'Left this month', f_left_q: 'Left this half month', f_left_y: 'Left this year', f_left_past: 'You had left', f_short: 'More went out than came in',
        f_none_period: 'Nothing noted in this period.', f_go_add: 'Add an entry', f_set_budget: 'Set my budget', f_change_budget: 'Change my caps', f_report: 'Report', f_profile: 'My profile',
        f_paused_title: 'Service paused.', f_paused_body: 'Your data stays with you for {n} more days. You can view and download, not capture.', f_offline: 'No connection. What you capture is saved on this device and sent by itself when the signal returns.',
        f_pending: 'Waiting to send ({n})', f_pending_hint: 'They are saved on this device and sent by themselves when the connection returns.', f_pending_discard: 'Discard pending entries', f_pending_ask: 'Discard the entries that have not been sent? They cannot be recovered.',
        f_mydata_title: 'My Finance data', f_mydata_body: 'You saved {n} Personal finances records (entries, budget, goals, debts and investments). They are yours even if the service is not available: you can download or delete them whenever you want.',
        f_logout_title: '{n} entries have not been sent', f_logout_body: 'If you log out they are lost: when you log out, the Finance data kept on this device is deleted. You can cancel, wait until you have internet so they are sent, and log out afterwards.', f_logout_cancel: 'Cancel, stay here', f_logout_yes: 'Log out and lose them',
        f_failed_title: 'Could not be saved ({n})', f_failed_hint: 'The server did not accept them. Check the data and capture them again.', f_failed_discard: 'Remove', f_sync_done: 'Saved entries that were sent: {n}.', f_sync_blocked: 'Pending entries cannot be sent right now: {why}',
        f_consent_title: 'Before you start', f_consent_p1: 'Personal finances is a space just for you: no business, not even the ones you added to your wallet, sees what you capture.', f_consent_p2: 'The app does not connect to your bank or keep card or account numbers: you only note amounts and the type of account (cash, debit or credit).',
        f_consent_legal: '[POR CONFIRMAR con abogado] The Personal finances privacy notice will go here.', f_consent_link: 'See the SGN privacy notice', f_consent_check: 'I have read and accept', f_consent_btn: 'Accept and start',
        f_inc_by_cat: 'Where it came from', f_no_exp: 'There are no expenses this month.', f_filter_label: 'Show', f_mov_all: 'All transactions', f_filter_all: 'All', f_filter_inc: 'Income', f_filter_exp: 'Expenses', f_pending_tag: 'Waiting to send',
        f_acc_cash: 'Cash', f_acc_debit: 'Debit', f_acc_credit: 'Credit card',
        f_mov_none: 'There are no entries in this period.', f_edit: 'Edit', f_del: 'Delete', f_ticket: 'Receipt', f_docs: 'Documents', f_with_ticket: 'with receipt', f_download_plan: 'Download my projection and savings circles', f_download: 'Download my entries', f_downloaded: 'Download ready.',
        f_del_ask: 'Delete this entry? It cannot be undone.', f_del_yes: 'Yes, delete', f_deleted: 'Entry deleted.',
        f_edit_title: 'Edit entry', f_kind_exp: 'Expense', f_kind_inc: 'Income', f_kind_pay: 'Pay or add', f_kind_label: 'What you are going to note',
        f_amount: 'Amount', f_in_q: 'What on?', f_from_q: 'From what?', f_paid_with: 'How did you pay?', f_went_to: 'Where did it go?',
        f_today: 'Today', f_yesterday: 'Yesterday', f_note_short: 'Note', f_note: 'Note (optional)', f_note_hint: 'E.g. lunch with Ana. Do not write card numbers.', f_date: 'Date',
        f_save: 'Save', f_save_exp: 'Save expense', f_save_inc: 'Save income', f_saving: 'Saving…',
        f_saved: 'Entry saved.', f_saved_offline: 'Saved on this device. It will be sent when the connection returns.', f_edited: 'Entry updated.', f_edit_offline: 'You need a connection to edit.',
        f_photo_remove: 'Remove the photo', f_photo_off: 'The receipt photo needs a connection.', f_photo_failed: 'The entry was saved, but the receipt photo could not be uploaded.',
        f_dup_title: 'Is it the same one?', f_dup_text: 'You already have a matching entry that day: {amount} in “{cat}”.', f_dup_same: 'It is the same, do not save', f_dup_other: 'No, it is another one. Save',
        f_book: 'Book', f_b_all: 'All together', f_b_me: 'Personal', f_b_new: '＋ Add a book', f_b_gone: 'Deleted book',
        f_pf_books: 'My books', f_pf_books_sub0: 'Personal only', f_pf_books_sub: 'Personal and {n} more', f_books_intro: 'Keep your business money apart from yours. Each book has its own income, costs and expenses.',
        f_b_me_sub: 'Your salary, your home and your expenses', f_b_count0: 'no entries', f_b_count1: '1 entry', f_b_countn: '{n} entries', f_b_new_t: 'New book', f_b_edit_t: 'Change book',
        f_b_name: 'Book name', f_b_name_hint: 'E.g. My workshop, The corner shop.', f_b_kind_l: 'What is it?', f_b_save: 'Save book', f_b_saved: 'Book saved.', f_b_deleted: 'Book deleted.',
        f_bk_trade: 'Trade', f_bk_commerce: 'Shop', f_bk_venture: 'Venture', f_bk_company: 'Company', f_bk_job: 'Job',
        f_b_del_ask: 'Delete the book “{name}”?', f_b_del_body: 'Its entries are deleted too ({n}). What you moved to another book stays there. It cannot be undone.', f_b_del_items: 'Its debts, loans and investments are deleted too ({n}).', f_b_del_empty: 'It has no entries.',
        f_c_sales: 'Sales', f_c_merch: 'Merchandise', f_c_rent: 'Rent', f_c_payroll: 'Payroll', f_c_utilities: 'Power and water', f_c_shipping: 'Shipping', f_c_ads: 'Advertising', f_c_other_oper: 'Other', f_c_accounting: 'Accountant', f_c_office: 'Office', f_c_taxes: 'Taxes', f_c_interest: 'Interest', f_c_move_out: 'Moved to another book', f_c_move_in: 'Came from another book',
        f_c_opening: 'What I started with', f_c_opening_adj: 'Balance adjustment', f_c_loan_new: 'Loan I received', f_c_loan_give: 'Money I lent',
        f_pf_start: 'What I start with', f_pf_start_none: 'Missing: write what you have today', f_pf_start_sub: 'Cash {cash} · Debit {debit}', f_start_intro: 'Write what you have today. Anything you note from earlier days is already in it: it does not change this balance.', f_start_cash: 'In cash, today', f_start_debit: 'In your debit card or bank, today', f_start_have: 'From what you noted: {amount}', f_start_again: 'If one day it does not match, come back here and write what you have. Leave empty what you do not want to change.', f_start_need: 'Write at least one of the two.', f_start_saved: 'Done: your balances now match.',
        f_d_move_in: 'Where did the money go?', f_d_move_out: 'Where did the money come from?', f_d_move_none: 'Do not move', f_d_move_hint: 'If you had already counted it before you started noting, choose “Do not move”.', f_d_move_ask: 'Choose whether the money moved your accounts.', f_d_move_lbl: 'Account moved',
        f_class_cost: 'Cost of goods sold', f_class_oper: 'Operating expense', f_class_admin: 'Administrative expense', f_class_fin: 'Financial expense', f_class_line: 'Recorded as {c}.', f_by_class: 'Where it went',
        f_profit_w: 'Profit this week', f_profit_c: 'Profit these 14 days', f_profit_m: 'Profit this month', f_profit_q: 'Profit this half month', f_profit_y: 'Profit this year', f_profit_past: 'Profit', f_loss: 'Loss',
        f_kind_move: 'Move', f_mv_from: 'From', f_mv_to: 'To', f_mv_how: 'How did it move?', f_mv_hint: 'It leaves one book and enters the other. In “All together” it is neither income nor expense.', f_mv_save: 'Move money', f_mv_saved: 'Done: the money changed books.',
        f_mv_row: 'From {a} to {b}', f_mv_row_in: 'Came from {b}', f_mv_row_out: 'Moved to {b}', f_mv_tag: 'Between books',
        f_a_st: 'Financial statements', f_a_t: 'T accounts', fst_tabs_aria: 'Which statement', fst_res: 'Results', fst_bal: 'Balance sheet', fst_flow: 'Cash flow',
        fst_empty: 'Nothing noted in this period.', fst_income: 'Income', fst_gross: 'Gross profit', fst_needs: 'Needs', fst_wants: 'Treats', fst_personal: 'Personal expenses', fst_biz_exp: 'Business expenses',
        fst_profit: 'Profit', fst_loss: 'Loss', fst_left: 'Left over', fst_short: 'Short',
        fst_note_apart: '{amount} also left as debt payments, investments or transfers: not an expense. See Cash flow.', fst_note_cost: 'Merchandise counts as cost when you pay it.',
        fst_all_have: 'Everything I have', fst_all_owe: 'Everything I owe', fst_net: 'Truly mine', fst_as_of: 'This is how it stands on {date}.', fst_result: 'Result', fst_clients: 'Customers who owe me', fst_equipment: 'Equipment and investments', fst_stock: 'Merchandise', fst_suppliers: 'Suppliers and other debts', fst_biz_loans: 'Business loans',
        fst_goals_note: 'Of your money, {amount} is saved for your goals.', fst_money: 'Cash and bank', fst_negative: 'If your money shows a negative figure, what you already had or received is missing.',
        fst_start: 'Started with', fst_ins: 'Money in', fst_outs: 'Money out', fst_end: 'Ends with', fst_other_in: 'Other income', fst_collects: 'Collected from others', fst_inv_out: 'Investment withdrawals', fst_debt_pay: 'Debt payments', fst_invest: 'Investments',
        fst_card_note: 'Of what you bought by card, {amount} has not left your money yet.', fst_card_pay: 'Card payments', fst_loan_new: 'Loans I received', fst_loan_give: 'Money I lent', fst_flow_note: 'Cash and bank only, from what you noted.',
        fst_t_aria: 'Which account', fst_t_owe: 'What I owe', fst_debe: 'Debit (in)', fst_haber: 'Credit (out)', fst_debe_owe: 'Debit (you pay)', fst_haber_owe: 'Credit (you owe more)', fst_total: 'Total',
        fst_t_note: 'You never post debits or credits: the app sorts what you note.',
        fst_l_paid: 'Payments', fst_l_new_debt: 'New debts', fst_l_new_loan: 'New loans', fst_l_lent: 'Lent', fst_l_collected: 'Paid back to me', fst_l_put: 'Put in', fst_l_gain: 'Gained value', fst_l_taken: 'Withdrawn', fst_l_drop: 'Lost value',
        fst_control: 'How I am doing', fst_good: 'Good', fst_warn: 'Watch', fst_bad: 'Attention', fst_guide: 'These signals are a guide, not a rule.', fst_over100: 'over 100 %', fst_months_v: '{n} months', fst_no_income: 'No income in this period', fst_no_spend: 'No expenses yet to work it out',
        fst_i_save: 'To save and invest', fst_h_save: 'What is left of every $100 that comes in', fst_i_debt: 'Debts against what I have', fst_h_debt: 'The lower the better', fst_i_debt_biz: 'Debts against what it has', fst_h_debt_biz: 'Keep it from rising',
        fst_i_months: 'Months I can last without income', fst_h_months: 'With cash and bank', fst_i_margin: 'Gross margin', fst_h_margin: 'What every $100 sold leaves after its cost', fst_i_profit: 'Profit', fst_h_profit: 'What is left of every $100 sold',
        fst_i_result: 'Result', fst_h_result: 'Income minus expenses; paying debt is not an expense', fst_i_net: 'Truly mine', fst_h_net: 'What I have minus what I owe',
        fst_where100: 'Of every $100 that comes in', fst_of100: '{n} of every $100', fst_over_spent: 'You spent {amount} more than came in.', fst_aside: 'Apart: not an expense',
        f_cardpay_del_ask: 'Delete this card payment? You will owe that amount again. It cannot be undone.', f_d_book: 'Book', f_mv_del_ask: 'Delete this move between books? It is removed from both. It cannot be undone.',
        e_BOOK: 'That book no longer exists.', e_BOOK_NAME: 'Enter a name for the book (up to 24 letters).', e_BOOK_KIND: 'Choose what it is.', e_BOOK_TAKEN: 'You already have a book with that name.', e_TOO_MANY_BOOKS: 'You reached the maximum number of books.', e_BOOK_SAME: 'Choose two different books.', e_PAIR: 'This is money you moved between books: to change it, delete it and move it again.',
        f_quincena: 'Paycheck', f_q1: '1st (the 15th)', f_q2: '2nd (month end)', f_q_note: 'Paycheck', f_q_future: 'That date has not arrived yet: today’s date was used.',
        f_c_food: 'Groceries', f_c_eating_out: 'Ready-made food', f_c_transport: 'Transport', f_c_home: 'Home and bills', f_c_health: 'Health', f_c_fun: 'Fun', f_c_clothes: 'Clothes and care', f_c_education: 'Education', f_c_other_exp: 'Other expenses',
        f_c_salary: 'Salary or paycheck', f_c_extra: 'Extra income', f_c_other_inc: 'Other income',
        f_c_debt_pay: 'Debt payment', f_c_invest: 'Investment', f_c_loan_back: 'Loan collected', f_c_invest_out: 'Investment withdrawn',
        f_ab_owe: 'What I owe', f_ab_owed: 'Owed to me', f_ab_goals: 'My goals', f_ab_inv: 'What I invested', f_ab_inv_sub: 'Add, withdraw or enter its value today', f_ab_back: 'Pay or add',
        f_ab_empty: 'Here you will see what you owe, what you are owed, your goals and what you invested. Add them in My profile first.', f_ab_to_profile: 'Go to My profile',
        f_pf_title: 'Personal finances', f_pf_bud: 'My budget', f_pf_bud_sub1: '{amount} a month · 1 category', f_pf_bud_sub: '{amount} a month · {n} categories', f_pf_bud_none: 'No caps yet',
        f_pf_met1: '1 goal', f_pf_metn: '{n} goals', f_pf_met0: 'No goals yet', f_pf_rec1: '1 record', f_pf_recn: '{n} records', f_pf_rec0: 'No records', f_pf_data_sub: 'Download or delete',
        f_pf_split: 'My split', f_split_intro: 'How much of what you earn goes to each thing. The four add up to 100.', f_split_need: 'Needs', f_split_want: 'Treats', f_split_save: 'Savings', f_split_invest: 'Investment or debts', f_split_income: 'How much do you earn a month?', f_split_income_hint: 'If left empty, I use the income you note in the month.', f_split_sum: 'Total: {n} of 100', f_split_saved: 'Split saved.', e_SPLIT: 'The four numbers must add up to 100.',
        f_pf_note: 'Here you add a debt, a goal or an investment. Later, you note payments in Add.',
        f_bud_total: 'Monthly cap (sum of the ones below)', f_bud_nocap: 'no cap', f_bud_hint: 'Leave empty what you do not want to limit.', f_bud_saved_all: 'Budget saved.',
        f_d_title: 'Debts and investments', f_d_owe: 'What I owe', f_d_owed: 'Owed to me', f_d_net: 'Net', f_d_net_hint: 'What I invested + what I am owed − what I owe. Only what is still open counts.',
        f_d_debts: 'Debts', f_d_debts_sub: 'What you owe a bank, a card or a store.', f_d_invs_sub: 'Money you put to work.',
        f_d_loan_in: 'They lent me', f_d_loan_out: 'I lent', f_d_add_debt: '＋ Add a debt', f_d_add_invest: '＋ Add an investment', f_d_add_loan_in: '＋ They lent me', f_d_add_loan_out: '＋ I lent',
        f_d_empty_debt: 'You have no debts noted.', f_d_empty_invest: 'You have no investments noted.', f_d_empty_loan_in: 'Nobody has lent you money, or you already paid it off.', f_d_empty_loan_out: 'You have not lent money, or you were already paid back.',
        f_d_kind_debt: 'Debt', f_d_kind_invest: 'Investment', f_d_kind_loan_in: 'Loan taken', f_d_kind_loan_out: 'Loan given',
        f_d_of: 'of {amount}', f_d_left: '{amount} left', f_d_left_out: '{amount} left to collect', f_d_worth: 'Worth {amount} today', f_d_invested_of: 'Invested {amount}', f_d_tag_paid: 'Paid off', f_d_tag_collected: 'Collected', f_d_tag_closed: 'Closed', f_d_tag_overdue: 'Overdue', f_d_due: 'Due {date}',
        f_d_settled_pay: 'Paid', f_d_settled_collect: 'Collected', f_d_remaining: 'Pending', f_d_invested: 'Invested', f_d_cur_value: 'Current value', f_d_withdrawn: 'Withdrawn', f_d_gain: 'Gain', f_d_loss: 'Loss',
        f_d_value_set: 'You entered it.', f_d_value_calc: 'Worked out from what you added and withdrew.', f_d_who_debt: 'You owe', f_d_who_loan_in: 'Lent to you by', f_d_who_loan_out: 'You lent to', f_d_who_invest: 'Where you keep it', f_d_start: 'Since', f_d_due_lbl: 'Due', f_d_note_lbl: 'Note',
        f_d_amount_debt: 'Debt amount', f_d_amount_loan_in: 'Amount they lent you', f_d_amount_loan_out: 'Amount you lent', f_d_amount_invest: 'Amount invested at the start',
        f_d_do_pay: 'Add a payment', f_d_do_collect: 'Add a collection', f_d_do_add: 'Add more money', f_d_do_withdraw: 'Withdraw', f_d_do_value: 'Update value', f_d_edit: 'Edit', f_d_delete: 'Delete this record',
        f_d_go_pay: 'Pay it in Add', f_d_go_collect: 'Collect it in Add', f_d_go_inv: 'Add or withdraw in Add', f_goal_go: 'Add savings in Add',
        f_d_ev_pay: 'Payment', f_d_ev_collect: 'Collection', f_d_ev_add: 'Deposit', f_d_ev_withdraw: 'Withdrawal', f_d_ev_amount: 'Amount', f_d_ev_acc_out: 'Which account does it come out of?', f_d_ev_acc_in: 'Which account does it go into?', f_d_ev_date: 'Date', f_d_ev_note: 'Note (optional)',
        f_d_ev_hint_out: 'It is also noted in My entries as an expense.', f_d_ev_hint_in: 'It is also noted in My entries as an income.', f_d_ev_save: 'Save', f_d_ev_saved: 'Noted in your record and in My entries.',
        f_d_hist: 'History', f_d_hist_empty: 'There are no entries in this record yet.', f_d_ev_del: 'Remove', f_d_ev_del_ask: 'Remove this entry? It is also removed from My entries and what is pending is worked out again.', f_d_ev_del_yes: 'Yes, remove', f_d_ev_deleted: 'Entry removed.',
        f_d_val_title: 'Update value', f_d_val_label: 'Value today', f_d_val_hint: 'Enter what it is worth today according to your bank or platform. If you leave it empty, it is worked out from what you added and withdrew.', f_d_val_save: 'Save value', f_d_val_saved: 'Value updated.',
        f_d_form_debt: 'Add a debt', f_d_form_invest: 'Add an investment', f_d_form_loan_in: 'Add a loan they gave me', f_d_form_loan_out: 'Add a loan I gave', f_d_form_edit: 'Edit record',
        f_d_name: 'Name', f_d_name_hint: 'E.g. Store card, Treasury bills, Loan to Luis.',
        f_d_trade_loan_out: 'It is a sale I will be paid for', f_d_trade_loan_out_hint: 'Every collection counts as a sale of your business.', f_d_trade_debt: 'It is merchandise bought on credit', f_d_trade_debt_hint: 'Every payment counts as cost of your merchandise.', f_d_trade_tag: 'Counts as', f_d_trade_v_loan_out: 'Sale', f_d_trade_v_debt: 'Merchandise',
        f_d_biz_invest: 'In your business this is your Equipment: showcase, fridge, computer…', f_d_biz_debt: 'In your business, your suppliers and what you owe go here.',
        f_stock_btn: 'Note my merchandise', f_stock_l: 'Merchandise I have today', f_stock_hint: 'What everything you have to sell cost you. It does not move your money.', f_stock_saved: 'Merchandise noted.',
        f_split_names_btn: 'Give them my names', f_split_name_l: 'Name for “{n}”',
        f_c_opening_card: 'What you already owed on the card', f_ok_tag: '✓ Checked', f_add_card: 'Check my card ›', f_d_who_l_debt: 'Who do you owe? (optional)', f_d_who_l_loan_in: 'Who lent you the money? (optional)', f_d_who_l_loan_out: 'Who did you lend to? (optional)', f_d_who_l_invest: 'Where do you keep it? (optional)',
        f_d_start_l: 'Start date', f_d_due_l: 'Due date (optional)', f_d_value_l: 'Current value (optional)', f_d_value_form_hint: 'If you leave it empty, the invested amount is used.', f_d_note_l: 'Note (optional)', f_d_nocard: 'Do not write card or account numbers.',
        f_d_form_hint: 'What you pay, collect, add or withdraw will also be noted in My entries.', f_d_save: 'Save',
        f_d_created: 'Record saved.', f_d_updated: 'Record updated.', f_d_deleted: 'Record deleted.', f_d_del_ask: 'Delete this record? If it has payments or collections, what you noted stays in your history. If it has none, the money it moved when you created it is removed too. It cannot be undone.', f_d_del_yes: 'Yes, delete',
        f_d_offline: 'You need a connection for this.', f_d_download: 'Download my debts and investments', f_d_gone: 'That record no longer exists.',
        e_ITEM_KIND: 'Choose what you want to add.', e_ITEM_NAME: 'Enter a name (up to 40 letters, no card numbers).', e_ITEM_WHO: 'That detail can have up to 40 letters.', e_ITEM_DATE: 'Choose a valid start date (up to tomorrow).', e_ITEM_DUE: 'Choose a valid due date.',
        e_ROLE: 'That action does not belong to this record.', e_OVER_REMAINING: 'That amount is more than what is left. Check the amount.', e_OVER_VALUE: 'That amount is more than the current value of the investment.', e_TOO_MANY_ITEMS: 'You reached the maximum number of records.',
        e_LINKED: 'This entry comes from a debt, an investment or a loan. To remove it, open its record; there you can remove it and note it again.', e_UID_TAKEN: 'Something went wrong while saving. Please try again.',
        f_goal_title: 'My goals', f_goal_empty: 'You have no goals yet. Create one to save calmly.', f_goal_new: '＋ New goal', f_goal_name: 'Goal name', f_goal_target: 'Target amount', f_goal_saved: 'Saved so far (optional)', f_goal_create: 'Create goal',
        f_goal_add: 'Add savings', f_goal_add_amount: 'Amount to add', f_goal_done: 'Goal reached!', f_goal_llevas: '{saved} of {target} saved', f_goal_del_ask: 'Delete this goal? It cannot be undone.', f_goal_created: 'Goal created.', f_goal_added: 'Savings added.', f_goal_deleted: 'Goal deleted.',
        f_del_data: 'Delete my Finances data', f_data_hint: 'Your Finances data is only yours. You can download it or delete it whenever you want.',
        f_del_data_ask: 'ALL your entries, books, receipt photos, budget, goals, debts, investments, loans and the notice you accepted will be deleted. Your Umbral account and your other services stay. This cannot be undone. Enter your PIN to confirm.', f_del_data_btn: 'Delete my data', f_del_data_done: 'Your Finances data was deleted.',
        f_ticket_title: 'Receipt', f_ticket_remove: 'Remove the receipt', f_ticket_removed: 'Receipt removed.', f_loading_err: 'Could not load. Check your connection.',
        e_FIN_OFF: 'Personal finances is not available right now.', e_FIN_UNAVAILABLE: 'This service is not available for you right now.', e_FIN_CONSENT: 'First accept the notice to use Finances.', e_FIN_PAUSED: 'The service is paused: you can view and download, but not capture.',
        e_AMOUNT: 'Enter an amount greater than zero, with at most two decimals.', e_KIND: 'Choose expense or income.', e_CATEGORY: 'Choose a category.', e_ACCOUNT: 'Choose the account.', e_DATE: 'Choose a valid date (up to tomorrow and not older than 5 years).',
        e_NOTE: 'The note can have up to 120 letters.', e_CARD_NUMBER: 'Remove the long numbers: the app never keeps card or account numbers.', e_UID: 'Something went wrong while saving. Please try again.', e_TOO_MANY_MOVEMENTS: 'You reached the maximum number of saved entries.',
        e_TOO_MANY_RECEIPTS: 'You reached the maximum number of receipts with a photo.', e_TOO_MANY_GOALS: 'You reached the maximum number of goals.', e_GOAL_NAME: 'Enter the goal name (up to 40 letters, no card numbers).', e_RECEIPT: 'The photo is not valid: use a JPG, PNG or WebP image.',
        e_CONSENT: 'Check that you accept to continue.', e_NOTHING: 'There is nothing to change.', e_NO_RECEIPT: 'This entry has no receipt.', e_DUPLICATE_SUSPECT: 'There is already a matching entry that day.',
        // texts of mi-fin-charts.js
        fg_in: 'Came in', fg_out: 'Went out', fg_of_income: '{pct}% of what came in', fg_overspent: 'You spent {amount} more than what came in',
        fg_empty_title: 'Here you will see how your money is doing.', fg_empty_body: 'Add your first income or expense and this draws itself.', fg_empty_btn: 'Add my first entry',
        fg_bud_used: 'Budget used', fg_bud_of: '{spent} of {total}', fg_today_mark: 'the mark is today: the month is at {pct}%', fg_over: 'Over by {amount}', fg_near_cap: 'Almost at the {amount} cap', fg_cap: 'cap {amount}', fg_no_cap: 'no cap',
        fg_inc_aria: 'Income by category: {list}',
        fg_trend_title: 'Last {n} months', fg_trend_year: 'The months of {year}', fg_trend_unit_k: 'figures in thousands', fg_trend_unit_m: 'figures in millions', fg_unit_k: '{n}k', fg_unit_m: '{n}M', fg_trend_aria: 'What came in and went out from {from} to {to}',
        fg_trend_tight: 'The tightest month was {month}: you kept {amount}.', fg_trend_tight_neg: 'The tightest month was {month}: you spent {amount} more than what came in.',
        fg_trend_table: 'See as a table', fg_trend_chart: 'See as a chart', fg_th_month: 'Month', fg_th_balance: 'Balance',
        fg_avail: 'Available today', fg_credit_owe: 'Card (what you owe)', fg_credit_favor: 'Card (in your favor)', fg_inv_now: 'What I invested (worth today)', fg_acc_note: 'It comes from what you note. The app does not connect to your bank.',
        fg_goal_name: 'Goal: {name}', fg_goal_of: '{saved} of {target}',
    },
};

// ---- dibujos (trazos propios) ----
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="24" height="24"><circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.2c-.5-.8-1.5-1.2-2.6-1.2-1.5 0-2.6.8-2.6 1.9 0 2.7 5.3 1.3 5.3 4 0 1.1-1.2 2-2.7 2-1.2 0-2.3-.5-2.8-1.4M12 6.6V8m0 8v1.4"/></svg>';
const DOTS = '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>';
const CLIP_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5l7.8-7.8"/></svg>';
const CAT_IC = {
    food: svg('<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 8h3v10"/>'),
    eating_out: svg('<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3"/>'),
    transport: svg('<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01"/>'),
    home: svg('<path d="M3 11l9-7 9 7M6 10v10h12V10"/>'),
    health: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    fun: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    clothes: svg('<path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>'),
    education: svg('<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>'),
    other_exp: svg(DOTS),
    salary: svg('<path d="M3 7a2 2 0 0 1 2-2h12v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1M16 14h.01"/>'),
    extra: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    other_inc: svg(DOTS),
    sales: svg('<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 8.5h.01"/>'),
    merch: svg('<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>'),
    rent: svg('<path d="M5 21V5h9v16M14 10h5v11M3 21h18M8 9h3M8 13h3"/>'),
    payroll: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c1-3.5 3.3-5 6-5s5 1.5 6 5M16 5.5a3 3 0 0 1 0 5.6M18 15.5c1.6.7 2.6 2.2 3 4.5"/>'),
    utilities: svg('<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>'),
    shipping: svg('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>'),
    ads: svg('<path d="M4 10v4h3l7 5V5l-7 5zM18 9a4 4 0 0 1 0 6"/>'),
    other_oper: svg(DOTS),
    accounting: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 15h.01M12 15h.01M15.5 15h.01"/>'),
    office: svg('<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 13h7M9 17h5"/>'),
    taxes: svg('<path d="M6 18 18 6"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>'),
    interest: svg('<path d="M3 9l9-5 9 5M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>'),
};
const IC = {
    card: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    rep: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h4"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-3.8 4.5-5.5 8-5.5s6.5 1.7 8 5.5"/>'),
    cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
    note: svg('<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>'),
    cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    wallet: svg('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/><path d="M21 9h-5a2 2 0 0 0 0 4h5z"/>'),
    out: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    in: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    data: svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    start: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/>'),
};
// Análisis: un dibujo distinto por cada vista (la fila de arriba y el «⋯»)
const ANA_IC = {
    gen: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    cat: svg('<path d="M11 3.5a8.5 8.5 0 1 0 9.5 9.5H11z"/><path d="M15 3.6A8.5 8.5 0 0 1 20.4 9H15z"/>'),
    have: IC.wallet,
    proj: IC.trend,
    st: svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 10v10"/>'),
    t: svg('<path d="M4 6h16M12 6v14"/>'),
    pe: svg('<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>'),
    rep: svg('<rect x="4" y="4" width="7" height="16" rx="2"/><rect x="15" y="4" width="5" height="7" rx="1.5"/><rect x="15" y="15" width="5" height="5" rx="1.5"/>'),
    card: IC.card,
    more: svg(DOTS),
};
const PF_ICON = { proj: IC.cal, books: IC.book, start: IC.start, bud: IC.wallet, cards: IC.card, split: IC.data, met: IC.target, debt: IC.out, owed: IC.in, inv: IC.trend, data: IC.data };

// ---- reglas de captura que el servidor vuelve a revisar (aquí solo ayudan a avisar antes) ----
// COMA DECIMAL (Pulido de Mi cartera): «12,50» vale 12.50 (UNA coma, 1 o 2 dígitos al final y sin punto). «1,250» sigue siendo mil doscientos cincuenta; «1.250,50» y «1,2,3» se rechazan. Igual que endFinance.js parseAmount.
function parseAmount(raw) {
    let text = String(raw == null ? '' : raw).replace(/[\s$]/g, '');
    if (/^\d{1,10},\d{1,2}$/.test(text)) text = text.replace(',', '.');
    else text = text.replace(/,(?=\d{3}(\D|$))/g, '');
    const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const cents = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return cents > 0 && cents <= MAX_CENTS ? cents : null;
}
const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const shortText = (cents) => (cents % 100 ? centsText(cents) : String(cents / 100)); // «2500» en vez de «2500.00» en los campos que ya vienen llenos
// Lo que se manda al servidor: el monto ya con punto decimal («12,50» → «12.50»); si no se entiende se manda tal cual y el servidor lo rechaza
const normAmount = (raw) => { const cents = parseAmount(raw); return cents === null ? String(raw == null ? '' : raw).replace(/[\s$]/g, '') : centsText(cents); };
const looksLikeCard = (text) => /\d{13,}/.test(String(text || '').replace(/(\d)[ -](?=\d)/g, '$1')); // 13 o más dígitos, aunque vengan en grupos
const pad2 = (n) => String(n).padStart(2, '0');
const localDate = (d) => { const x = d || new Date(); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const curMonth = () => localDate().slice(0, 7);
const dayShift = (days) => { const x = new Date(); x.setDate(x.getDate() + days); return localDate(x); };
const validDate = (text) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && text <= dayShift(1) && text >= dayShift(-365 * 5 + 5);
};
const monthShift = (month, delta) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + delta, 1)); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`; };
const lastDay = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
// El periodo que se ve: semana (de lunes a domingo), catorcena, quincena (del 1 al 15 o del 16 al final), mes o año; off = 0 es el de hoy, -1 el anterior…
// La catorcena se cuenta desde el día en que le pagan cada 14 días; si no cobra así, desde el mismo lunes que en Checador
const CAT_ANCHOR = '2025-12-29';
function periodOf(range, off, today, payDay) {
    if (range === 'w' || range === 'c') {
        const len = range === 'w' ? 7 : 14; const dayNum = (d) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86400000);
        const day = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
        const anchor = dayNum(range === 'c' && /^\d{4}-\d{2}-\d{2}$/.test(payDay || '') ? payDay : CAT_ANCHOR);
        const start = anchor + (Math.floor((dayNum(today) - anchor) / len) + off) * len; const to = day(start + len - 1);
        return { range, month: to.slice(0, 7) < today.slice(0, 7) ? to.slice(0, 7) : today.slice(0, 7), from: day(start), to };
    }
    if (range === 'y') { const year = Number(today.slice(0, 4)) + off; return { range, year, from: `${year}-01-01`, to: `${year}-12-31` }; }
    if (range === 'q') {
        const index = (Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1) * 2 + (Number(today.slice(8, 10)) > 15 ? 1 : 0) + off;
        const half = ((index % 2) + 2) % 2; const months = (index - half) / 2; const month = `${Math.floor(months / 12)}-${pad2((months % 12) + 1)}`;
        return { range, month, half, from: `${month}-${half ? '16' : '01'}`, to: `${month}-${half ? pad2(lastDay(month)) : '15'}` };
    }
    const month = monthShift(today.slice(0, 7), off);
    return { range: 'm', month, from: `${month}-01`, to: `${month}-${pad2(lastDay(month))}` };
}
const newUid = () => {
    try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch { /* sigue con el azar de abajo */ }
    const bytes = new Uint8Array(16); (window.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};
const VALIDATION = ['AMOUNT', 'KIND', 'CATEGORY', 'ACCOUNT', 'DATE', 'NOTE', 'CARD_NUMBER', 'UID', 'BOOK'];

window.MiFin = function MiFin(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const MORE = window.MiFinMore;   // equilibrio, reparto y tarjetas (mi-fin-more.js)
    if (MORE) { H.addTexts('es', MORE.TXT.es); H.addTexts('en', MORE.TXT.en); }
    let INC = null; // «Anotar › Ingreso» (mi-income.js): se arma al final
    let EXP = null; // «Anotar › Gasto» (mi-expense.js): igual
    let PJ = null; // proyección, tandas y lo nuevo de «Anotar» (mi-proj.js): se arma al final, con lo de este archivo
    const PF_VIEW = 'me-pf-fin'; // «Mi perfil › Finanzas personales»: se pinta como parte de la cuenta
    const here = () => S.view === 'fin' || S.view === PF_VIEW;
    const F = {
        status: null, loading: false, error: '', currency: 'MXN', consentChecked: false, seq: 0, ver: 0,
        sec: 'ana', ana: 'gen', anaMore: false, part: '', page: 'main',     // qué se ve
        cardId: 0, cardCut: '', cardForm: null, cardUi: { total: '', totalKey: '', totalError: '', busy: false, pay: null }, splitBusy: false,
        range: 'm', off: 0, catMonth: curMonth(), filter: 'all', trendTable: false, openDays: {}, openMonths: {},
        cmp: { mode: '', month: '' },                      // contra qué se compara la línea del «Resumen»: nada viene escogido
        setup: null,
        book: 'all', lastBook: 0, bookForm: null, bookAfter: '', mv: null,   // qué libro se ve, en cuál se anotó al último, el libro que se está creando y lo que se va a pasar
        stTab: 'res', tAcc: '',   // qué estado financiero y qué cuenta T se están viendo
        from: null, direct: false,      // de dónde se entró a Mi perfil y si fue directo a una parte (para «‹ Atrás»)
        data: {}, busy: {},                                // lo pedido al servidor, cada cosa con su llave
        form: null, addTab: 'expense', addMode: '', panel: '', editFrom: 'mov',
        item: null, itemForm: null, pay: null, goalNew: null, goalAdd: null, bud: null, split: null,
        queue: { items: [], failed: [] }, syncing: false, syncBlocked: '',
    };
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `finq.${phoneKey()}`;
    const sKey = () => `fin.status.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.finance && S.me.finance.visible);
    const paused = () => !!(F.status ? F.status.paused : (S.me && S.me.finance && S.me.finance.paused));
    const offline = () => navigator.onLine === false;
    // Si el servidor dice que Finanzas ya no está (interruptor cerrado o negocio fuera y sin datos), se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; cualquier otro error lo atiende la página
    function bad(e, quiet) {
        if (e && (e.code === 'FIN_OFF' || e.code === 'FIN_UNAVAILABLE')) {
            S.modal = null; S.view = ''; S.tab = 'home'; F.form = null; F.page = 'main'; F.seq += 1; F.busy = {};
            H.reloadMe();
            return true;
        }
        return H.fail(e, quiet);
    }

    // ---- la cola de capturas sin internet (en este aparato) ----
    // lo guardado en el aparato se vuelve a revisar al leerlo: lo que no tenga la forma de un movimiento se descarta (así un dato dañado no rompe la pantalla)
    const okItem = (it) => !!it && typeof it === 'object' && typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && (it.kind === 'expense' || it.kind === 'income') && (it.kind === 'income' ? incomeOf(it.book || 0) : expenseOf(it.book || 0)).includes(it.category)
        && ACCOUNTS.includes(it.account) && typeof it.amount === 'string' && typeof it.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.date) && typeof it.note === 'string';
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            F.queue = { items: Array.isArray(q.items) ? q.items.filter(okItem) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okItem(it) && typeof it.code === 'string') : [] };
        } catch { F.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!F.queue.items.length && !F.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(F.queue)); };
    function cacheStatus(st) { try { H.store.set(sKey(), JSON.stringify({ books: st.books || [], cards: st.cards || [], consent: !!st.consent, currency: st.currency, paused: !!st.paused, active: !!st.active, provider: st.provider || null, daysLeft: st.daysLeft, plan: st.plan || null, payAnchor: st.payAnchor || '' })); } catch { /* sin caché */ } }
    function cachedStatus() { try { const c = JSON.parse(H.store.get(sKey(), '') || 'null'); return c && typeof c === 'object' ? c : null; } catch { return null; } }

    // ---- formato ----
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: F.currency || 'MXN' }).format(cents / 100); } catch { return `$${centsText(Math.abs(cents))}`; } };
    const utc = (date, opts) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { ...opts, timeZone: 'UTC' }) : ''; };
    const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const monthLabel = (month) => utc(`${month}-01`, { month: 'long', year: 'numeric' });
    const monthName = (month) => utc(`${month}-01`, { month: 'long' });
    const monthShort = (month) => utc(`${month}-01`, { month: 'short' }).replace(/\./g, '');
    const dayShort = (date) => cap1(utc(date, { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, ''));
    const dayLabel = (date) => utc(date, { day: 'numeric', month: 'short' });
    const dateLabel = (date) => utc(date, { day: 'numeric', month: 'short', year: 'numeric' });
    const catName = (key) => T(`f_c_${key}`);
    const accName = (key) => T(`f_acc_${key}`);
    // Lo que mi-fin-charts.js necesita para dibujar: textos, dinero y meses en el idioma de la persona
    const RES = window.MiRes ? window.MiRes(H) : null; // «Resumen»: cómo estoy hoy y cómo llego al cierre
    const CH = window.MiFinCharts;
    const ST = window.MiFinSt;   // estados financieros, cuentas T e indicadores (mi-fin-st.js)
    const numText = (n) => { try { return new Intl.NumberFormat(H.locale(), { maximumFractionDigits: 1 }).format(n); } catch { return String(n); } };
    const chartCtx = () => ({ T, esc, money, catName, monthLabel, monthName, monthShort, num: numText, unitText: (unit, n) => T(unit === 'M' ? 'fg_unit_m' : 'fg_unit_k', { n }) });

    // ---- «Mis libros»: el 0 es Personal; los demás llegan con /fin/status (y se guardan en el aparato para anotar sin internet) ----
    const books = () => (F.status && Array.isArray(F.status.books) ? F.status.books : []);
    const hasBook = (id) => id === 0 || books().some((b) => b.id === id);
    const bookName = (id) => (!id ? T('f_b_me') : (books().find((b) => b.id === id) || {}).name || T('f_b_gone'));
    const viewBook = () => (F.book === 'all' || hasBook(F.book) ? F.book : 'all');
    const bizView = () => viewBook() !== 'all' && viewBook() > 0;
    const bk = () => (viewBook() === 'all' ? '' : `@${viewBook()}`);
    const bq = () => (viewBook() === 'all' ? '' : `&book=${viewBook()}`);
    function firstCat(kind, book) {
        if (kind !== 'income') return book ? 'merch' : 'food';
        const b = books().find((x) => x.id === book);
        return !book || (b && b.kind === 'job') ? 'salary' : 'sales';
    }
    // El selector de libro: un desplegable chico, con «＋ Agregar libro» como última opción
    function bookOptions(current, { all = false, add = true } = {}) {
        const mine = books();
        const opt = (v, text) => `<option value="${v}"${String(current) === String(v) ? ' selected' : ''}>${esc(text)}</option>`;
        const first = !all ? [opt(0, T('f_b_me'))] : mine.length ? [opt('all', T('f_b_all')), opt(0, T('f_b_me'))] : [opt('all', T('f_b_me'))];
        return first.concat(mine.map((b) => opt(b.id, b.name)), add && !paused() ? [`<option value="new">${esc(T('f_b_new'))}</option>`] : []).join('');
    }
    function bookSelect(ff, current, { all = false, add = true, label = 'f_book' } = {}) {
        return `<label class="fin-book"><span>${esc(T(label))}</span><span class="fin-sel"><select data-ff="${ff}">${bookOptions(current, { all, add })}</select></span></label>`;
    }
    const blankBook = () => ({ id: null, name: '', kind: 'trade', error: '', busy: false });
    function openBooks(after) { F.bookForm = blankBook(); openPart('books'); F.bookAfter = after; }

    // ---- datos ----
    const period = () => periodOf(F.range, F.off, localDate(), F.status && F.status.payAnchor);
    const perKey = (p) => `${p.from}_${p.to}`;
    const trendAsk = (p) => { const months = p.range === 'y' ? 12 : 6; const to = p.range === 'y' ? `${p.year}-12` : p.month; return { key: `${months}_${to}${bk()}`, url: `/fin/trend?months=${months}&to=${to}${bq()}` }; };
    // El «Resumen» (mi-res.js): solo del dinero personal. Semana, catorcena y segunda quincena piden sus propios días (pueden cruzar de mes);
    // en «Año» enseña con cuánto cerró cada mes
    const resAsk = (p) => {
        if (!RES || !(viewBook() === 'all' || viewBook() === 0)) return null;
        if (p.range === 'y') return p.year > Number(localDate().slice(0, 4)) ? null : { key: `y_${localDate()}`, url: `/fin/outlook?today=${localDate()}` };
        const half = p.range === 'q' && Number(p.from.slice(8)) === 1;
        if (p.range === 'w' || p.range === 'c' || (p.range === 'q' && !half)) return { key: `${p.from}_${p.to}_${localDate()}`, url: `/fin/outlook?from=${p.from}&to=${p.to}&today=${localDate()}` };
        return { key: `${p.month}_${half ? 15 : 0}_${localDate()}`, url: `/fin/outlook?month=${p.month}&today=${localDate()}${half ? '&end=15' : ''}` };
    };
    // Con qué se compara la línea: los meses cerrados y su plan para estos días (en «Año», los meses para dibujar el año)
    const cmpAsk = (p) => {
        const from = p.range === 'y' ? `${localDate().slice(0, 7)}-01` : p.from; const to = p.range === 'y' ? `${localDate().slice(0, 7)}-${pad2(lastDay(localDate().slice(0, 7)))}` : p.to;
        return { key: `${from}_${to}_${localDate()}`, url: `/fin/compare?from=${from}&to=${to}&today=${localDate()}`, from, to };
    };
    const resView = () => {
        const p = period(); const r = resAsk(p); const d = r && dget('res', r.key); if (!d) return '';
        const mine = viewBook() === 'all' && books().length ? T('f_res_mine') : ''; const data = dget('cmp', cmpAsk(p).key);
        if (p.range === 'y') return d.setup.start && data ? RES.year(d, data, p.year, { money }, mine) : '';
        if (d.past && !d.inCents && !d.outCents) return '';
        return RES.analysis(d, { money }, { actKind: 'fin-res-kind', actGo: 'fin-res-go', mine, cmp: { sel: F.cmp, data } });
    };
    const dayUrl = (date) => `/fin/movements?from=${date}&to=${date}&kind=${F.filter === 'all' ? '' : F.filter}&limit=${DAY_MAX}&offset=0${bq()}`;
    const dget = (name, key) => { const d = F.data[name]; return d && d.key === key ? d.value : null; };
    // Lo que la pantalla de ahora necesita: [nombre, llave, dirección, si puede faltar]
    function wants() {
        const list = []; const p = period(); const now = curMonth();
        const per = () => list.push(['per', perKey(p) + bk(), `/fin/days?from=${p.from}&to=${p.to}${bq()}`]);
        const sum = (name, month) => list.push([name, month, `/fin/summary?month=${month}`]);
        const bookSum = (month) => list.push(['sum', month + bk(), `/fin/summary?month=${month}${bq()}`]);
        const statements = (optional) => list.push(['st', perKey(p) + bk(), `/fin/statements?from=${p.from}&to=${p.to}&today=${localDate()}${bq()}`, optional]);
        const goals = () => list.push(['goals', 'all', '/fin/goals']);
        const items = () => list.push(['items', 'all', '/fin/items']);
        if (F.page === 'pay') { if (F.pay && F.pay.type === 'goal') goals(); return list; }
        if (F.page !== 'main') return list;
        if (locked() && LOCK_SECS.includes(F.sec)) return list;
        if (PJ && PJ.wants(list)) return list;
        if (INC && INC.wants(list)) return list;
        if (EXP && EXP.wants(list)) return list;
        if (F.sec === 'ana') {
            if (F.ana === 'gen') { const r = resAsk(p); if (r) { list.push(['res', r.key, r.url, true]); const c = cmpAsk(p); if (p.range === 'y' || RES.kind() === 'l') list.push(['cmp', c.key, c.url, true]); } per(); const t = trendAsk(p); list.push(['trend', t.key, t.url, true]); if (p.range === 'm') bookSum(p.month); statements(true); }
            else if (F.ana === 'st' || F.ana === 't') statements(false);
            else if (F.ana === 'cat') bookSum(F.catMonth);
            else if (F.ana === 'pe') list.push(['be', localDate() + bk(), `/fin/breakeven?today=${localDate()}${bq()}`]);
            else if (F.ana === 'rep') { list.push(['rep', now, `/fin/summary?month=${now}&book=0`]); list.push(['buy', 'all', '/fin/buy']); }
            else if (F.ana === 'card') {
                if (F.cardId) list.push(['card', cardKey(), `/fin/cards/${F.cardId}?cut=${F.cardCut}&today=${localDate()}`]);
                else list.push(['cards', localDate(), `/fin/cards?today=${localDate()}`]);
            }
            else { sum('now', now); goals(); }
        } else if (F.sec === 'mov') {
            per();
            Object.keys(F.openDays).filter((d) => F.openDays[d] && d >= p.from && d <= p.to).forEach((d) => list.push([`day:${d}`, F.filter + bk(), dayUrl(d)]));
        } else if (F.sec === 'add') { if (F.addTab === 'pay' && !(F.form && F.form.id)) { items(); goals(); } }
        else if (!F.part) { items(); goals(); sum('now', now); list.push(['start', '0', '/fin/opening?book=0', true]); }
        else if (F.part === 'bud' || F.part === 'split') sum('now', now);
        else if (F.part === 'met') goals();
        else if (F.part === 'start') list.push(['start', String(startBookNow()), `/fin/opening?book=${startBookNow()}`]);
        else if (F.part === 'cards') list.push(['cards', localDate(), `/fin/cards?today=${localDate()}`]);
        else if (F.part === 'books') list.push(['books', 'all', '/fin/status']);
        else items();
        return list;
    }
    // Pide solo lo que falta o quedó viejo; lo ya cargado se sigue viendo mientras llega lo nuevo (sin parpadeos)
    async function load() {
        const st = F.status;
        if (!st || !st.consent || st.offlineCache || offline()) return;
        const busy = F.busy; const seq = F.seq;
        const todo = wants().filter(([name, key]) => { const d = F.data[name]; return (!d || d.key !== key || d.stale) && !busy[`${name}|${key}`]; });
        if (!todo.length) return;
        await Promise.all(todo.map(async ([name, key, url, optional]) => {
            const tag = `${name}|${key}`; const ver = F.ver; busy[tag] = true;
            try { const value = await H.api('GET', url); if (seq === F.seq) { F.data[name] = { key, value, stale: ver !== F.ver }; if (name === 'proj' && value.plan && F.status) F.status.plan = value.plan; } }
            catch (e) { if (seq === F.seq && (optional || !bad(e, true))) F.data[name] = { key, value: dget(name, key), err: e.code === 'OFFLINE' ? T('f_loading_err') : H.errText(e) }; }
            finally { delete busy[tag]; }
        }));
        if (seq === F.seq && here() && (!S.modal || S.modal.type === 'fin-inc-new' || S.modal.type === 'fin-exp-new')) H.render(); // la hoja de ingreso o de gasto se completa al llegar su proyección
    }
    // Después de guardar o borrar: todo lo cargado quedó viejo (se vuelve a pedir cuando se vea)
    const invalidate = () => { F.ver += 1; Object.values(F.data).forEach((d) => { d.stale = true; d.err = ''; }); if (H.buy && H.buy()) H.buy().stale(); };
    const changed = () => { invalidate(); if (here() && !S.modal) H.render(); };
    function waiting(name, key) {
        const d = F.data[name];
        if (d && d.key === key && d.err) return `<section class="mi-card"><p class="mi-err" role="alert">${esc(d.err)}</p><button type="button" class="mi-btn small ghost" data-act="fin-data-retry" data-value="${esc(name)}">${esc(T('retry'))}</button></section>`;
        if (offline() || (F.status && F.status.offlineCache)) return `<p class="mi-muted">${esc(T('f_loading_err'))}</p>`;
        return `<div class="fin-wait"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    }

    async function refresh() {
        const seq = ++F.seq; F.busy = {};
        F.loading = true; F.error = '';
        try {
            let st;
            try { st = await H.api('GET', '/fin/status'); cacheStatus(st); } catch (e) {
                if (e.code === 'OFFLINE' && cachedStatus()) st = { ...cachedStatus(), offlineCache: true }; else throw e;
            }
            if (seq !== F.seq) return;
            F.status = st; F.currency = st.currency || 'MXN';
            toPlanIfLocked(); F.autoPlan = false;
        } catch (e) {
            if (seq !== F.seq) return;
            if (!bad(e, true)) F.error = e.code === 'OFFLINE' ? T('f_loading_err') : H.errText(e);
        } finally { if (seq === F.seq) { F.loading = false; if (here() && !S.modal) H.render(); } }
    }
    // Las filas que se deslizan de lado (categorías, fichas) vuelven a donde estaban al volver a pintar
    const keptX = {};
    document.addEventListener('scroll', (e) => { const t = e.target; if (t && t.dataset && t.dataset.keepx) keptX[t.dataset.keepx] = t.scrollLeft; }, true);
    function after() {
        document.querySelectorAll('[data-keepx]').forEach((row) => {
            const x = keptX[row.dataset.keepx] || 0;
            if (Math.abs(row.scrollLeft - x) > 1) row.scrollLeft = x;
            const on = row.querySelector('[aria-pressed="true"]');
            if (on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) { row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2); keptX[row.dataset.keepx] = row.scrollLeft; }
        });
        if (!here()) return;
        if (INC) INC.after();
        if (F.sec === 'buy') { if (H.buy && H.buy() && F.status && F.status.consent && !locked()) H.buy().after(); } else load();
    }

    // Deja la pantalla como al entrar. opts = { sec, tab, part } cuando se llega directo (Inicio: «Gasto» o «Ingreso»; Cuenta: «Mi perfil»).
    // sec 'prof' no abre el servicio: abre «Mi perfil › Finanzas personales», dentro de la cuenta (Daniel, 2026-12-26: lo del perfil va en el perfil de la app)
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && F.anaMore) { F.anaMore = false; H.render(); } });
    function open(opts) {
        const o = opts || {};
        const prof = o.sec === 'prof'; const from = { view: S.view, tab: S.tab, sec: 'ana' };
        if (prof) Object.assign(S, { view: PF_VIEW, tab: 'me', secOpen: false, modal: null }); else S.view = 'fin';
        Object.assign(F, { cardId: 0, cardCut: '', cardForm: null, cardUi: blankCardUi(), sec: o.sec || 'ana', ana: 'gen', anaMore: false, part: (prof && o.part) || '', from: prof ? from : null, direct: !!(prof && o.part), page: 'main', range: 'm', off: 0, catMonth: curMonth(), filter: 'all', openDays: {}, openMonths: {}, form: null, addTab: o.tab || 'expense', addMode: o.tab ? 'done' : o.mode || '', panel: '', item: null, itemForm: null, pay: null, goalNew: null, goalAdd: null, bud: null, split: null, start: null, startBook: 0, error: '', book: 'all', bookForm: null, bookAfter: '', mv: null, stock: null });
        Object.keys(keptX).forEach((k) => delete keptX[k]);
        if (PJ) PJ.leave(); if (INC) INC.leave(); if (EXP) EXP.leave();
        invalidate(); loadQueue();
        if (o.sec === 'buy' && H.buy && H.buy()) H.buy().enter();
        const c = cachedStatus();
        if (c && !F.status) F.status = { ...c, offlineCache: true };
        if (F.status) F.currency = F.status.currency || 'MXN';
        F.autoPlan = !o.sec && !o.tab; toPlanIfLocked();
        H.render(); window.scrollTo(0, 0);
        return refresh().then(() => sync());
    }
    // El Inicio (Gasto / Ingreso): abre directo en «Anotar»
    const quickAdd = (kind) => {
        const ready = open({ sec: 'add', tab: kind === 'income' ? 'income' : 'expense' });
        // «Gasto» o «Ingreso» desde el Inicio caen en su pantalla con la hoja ya abierta
        const tab = kind === 'income' ? 'income' : 'expense'; const M = tab === 'income' ? INC : EXP;
        if (M) ready.then(() => { if (here() && F.sec === 'add' && F.addTab === tab && !locked() && !S.modal && !F.form) M.start(''); });
    };
    // Desde Cuenta › Mi perfil: las mismas pantallas de «Mi perfil · Finanzas»; back = '' (Cuenta) o 'me-profile' (la lista de Mi perfil)
    function openProfile(back) { open({ sec: 'prof' }); F.from = { view: back === 'me-profile' ? 'me-profile' : '', tab: 'me', sec: 'ana' }; }

    // ¿Ya tiene su presupuesto? Para la fila de Mi perfil: 'opt' = el servicio no está contratado ni en prueba · null = leyendo · true / false
    const paidFin = () => { const u = S.me && S.me.umbral && S.me.umbral.finance; return !!u && (u.state === 'trial' || u.state === 'contracted'); };
    const setupState = () => (!paidFin() ? 'opt' : F.setup);
    async function setupLoad() {
        if (!paidFin()) return;
        let has = null;
        // «presupuesto» ya es el plan de Anotar › Proyección (o los topes de antes)
        try { has = ((await H.api('GET', '/fin/budgets')).budgets.length > 0 || (await H.api('GET', `/fin/proj?month=${curMonth()}&today=${localDate()}`)).items.some((i) => i.dir === 'in')) && (await H.api('GET', '/fin/opening?book=0')).set; } catch (e) { if (e.code === 'FIN_CONSENT') has = false; else return; }
        if (has === F.setup) return;
        F.setup = has; if ((S.view === 'me-profile' || (!S.view && S.tab === 'me')) && !S.modal) H.render();
    }

    // ---- cola: enviar lo guardado sin internet (el servidor no duplica si el id se repite) ----
    async function sync() {
        if (F.syncing || !visible() || !F.queue.items.length || offline()) return;
        F.syncing = true; F.syncBlocked = ''; let sent = 0;
        try {
            while (F.queue.items.length) {
                const it = F.queue.items[0];
                try {
                    await H.api('POST', '/fin/movements', { uid: it.uid, kind: it.kind, amount: it.amount, category: it.category, account: it.account, note: it.note, date: it.date, book: it.book || 0, ...(it.card ? { card: it.card } : {}), ...(it.plan ? { plan: it.plan } : {}), force: true });
                    F.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e.code === 'UNAUTHENTICATED') { bad(e, true); break; }
                    if (e.code === 'OFFLINE') break;
                    if (e.code === 'RATE_LIMIT') { setTimeout(sync, 30000); break; }
                    if (e.status === 400 && VALIDATION.includes(e.code)) { F.queue.failed.push({ ...it, code: e.code }); F.queue.items.shift(); saveQueue(); continue; }
                    F.syncBlocked = e.code || 'ERROR'; break; // 403 (pausa, interruptor…) o error del servidor: se conservan y se reintenta después
                }
            }
        } finally { F.syncing = false; }
        if (sent) { H.toast(T('f_sync_done', { n: sent })); changed(); }
        else if (here()) H.render();
    }
    function afterMe() { if (visible()) { loadQueue(); if (F.queue.items.length) sync(); } }
    function reset() { Object.assign(F, { cardId: 0, cardCut: '', cardForm: null, cardUi: blankCardUi(), book: 'all', lastBook: 0, bookForm: null, bookAfter: '', mv: null, setup: null, from: null, direct: false, status: null, data: {}, busy: {}, form: null, item: null, itemForm: null, pay: null, goalNew: null, goalAdd: null, bud: null, split: null, sec: 'ana', ana: 'gen', part: '', page: 'main', openDays: {}, openMonths: {}, queue: { items: [], failed: [] }, error: '' }); F.seq += 1; if (PJ) PJ.reset(); }
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`finq.${k}`); H.store.del(`fin.status.${k}`); H.store.del(`fin.addmode.${k}`); } }
    // Cuántos movimientos guardados sin internet siguen sin enviarse (se lee del aparato: sirve aunque Finanzas no se haya abierto en esta sesión). Cerrar sesión los borra, así que antes se avisa.
    function pendingCount() { loadQueue(); return F.queue.items.length; }
    // «Mis datos de Finanzas» en «Yo» (Pulido de Mi cartera): solo si la persona tiene datos guardados (conteo > 0), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión.
    function dataCard() {
        const fin = S.me && S.me.finance;
        if (!fin || !fin.hasData) return '';
        return `<section class="mi-card" id="mi-fin-mydata"><h2>${esc(T('f_mydata_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_mydata_body', { n: fin.dataCount }))}</p><button type="button" class="mi-btn ghost block" data-act="fin-download">${esc(T('f_download'))}</button><button type="button" class="mi-btn danger block" data-act="fin-data-ask">${esc(T('f_del_data'))}</button></section>`;
    }

    // ---- piezas de pantalla ----
    const logo = `<span class="mi-svc-logo fin-logo" style="--svc:#23744A;--svc-ink:#ffffff" aria-hidden="true">${COIN}</span>`;
    // soon = el servicio todavía no está abierto para esta persona (interruptor del SaaS cerrado): la ficha se ve atenuada con «Próximamente» y sin «Abrir» (Daniel, 2026-12-15, Detalle 5)
    function tile(soon) {
        if (soon) return `<article class="mi-svc fin-tile mi-cart-tile off" data-svc-tile="fin" data-act="svc-soon">${logo}<div class="mi-svc-body"><strong>${esc(T('f_title'))} <span class="mi-badge">${esc(T('svcSoon'))}</span></strong><small>${esc(T('f_tile_sub'))}</small></div></article>`;
        const p = S.me.finance.paused;
        return `<article class="mi-svc fin-tile">${logo}<div class="mi-svc-body"><strong>${esc(T('f_title'))}</strong><small>${esc(T(p ? 'f_tile_paused' : 'f_tile_sub'))}</small></div><div class="mi-svc-actions"><button type="button" class="mi-btn small" data-act="fin-open">${esc(T('open'))}</button></div></article>`;
    }
    const bar = (pct) => `<div class="fin-bar" role="presentation"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
    const rowHtml = (title, sub, right, rightClass) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><span class="fin-amt ${rightClass || ''}">${esc(right)}</span></div>`;
    const chipRow = (act, list, current, aria, keep) => `<div class="fin-chiprow" role="group" aria-label="${esc(aria)}"${keep ? ` data-keepx="${keep}"` : ''}>${list.map(([id, label]) => `<button type="button" data-act="${act}" data-value="${id}" aria-pressed="${current === id}">${esc(label)}</button>`).join('')}</div>`;
    const stepper = (label, noPrev, noNext) => `<div class="fin-month"><button type="button" class="mi-icon-btn" data-act="fin-step" data-delta="-1" aria-label="${esc(T('f_prev'))}" ${noPrev ? 'disabled' : ''}>‹</button><strong aria-live="polite">${esc(label)}</strong><button type="button" class="mi-icon-btn" data-act="fin-step" data-delta="1" aria-label="${esc(T('f_next_m'))}" ${noNext ? 'disabled' : ''}>›</button></div>`;
    // «28 dic–3 ene» (semana y catorcena)
    const spanText = (p) => (p.from.slice(5, 7) === p.to.slice(5, 7) ? `${Number(p.from.slice(8))}–${Number(p.to.slice(8))} ${monthShort(p.to.slice(0, 7))}` : `${Number(p.from.slice(8))} ${monthShort(p.from.slice(0, 7))}–${Number(p.to.slice(8))} ${monthShort(p.to.slice(0, 7))}`)
        + ([p.from, p.to].some((d) => d.slice(0, 4) === curMonth().slice(0, 4)) ? '' : ` ${p.to.slice(2, 4)}`);
    const periodLabel = (p) => (p.range === 'w' || p.range === 'c' ? spanText(p) : p.range === 'y' ? String(p.year) : p.range === 'q' ? T('f_q_label', { a: Number(p.from.slice(8)), b: Number(p.to.slice(8)), month: monthLabel(p.month) }) : monthLabel(p.month));
    // Mis movimientos (Daniel, 2026-12-29: «La B»): los dos filtros con la pastilla de siempre (la de «Hoy» en Inicio, .hp-flt/.hp-fc de mi-home.css): solo iconos del mismo ancho y el elegido relleno.
    // El periodo lo dice la fecha de abajo; el tipo dice su nombre a la izquierda de su pastilla. En el calendario: 15 = Quincena, 30 = Mes, 12 = Año.
    const calIcon = (n) => svg(`<rect x="2.5" y="4" width="19" height="18" rx="4"/><path d="M8 2v3.5M16 2v3.5"/><text x="12" y="17.6" text-anchor="middle" fill="currentColor" stroke="none" font-size="10.5" font-weight="800">${n}</text>`);
    const MOV_RANGE = [['q', calIcon(15)], ['m', calIcon(30)], ['y', calIcon(12)]];
    const MOV_KIND = [['all', svg('<path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"/>')], ['income', svg('<path d="M12 4v10M7.5 10 12 14.5 16.5 10M5 19h14"/>')], ['expense', svg('<path d="M12 15V5M7.5 9 12 4.5 16.5 9M5 19h14"/>')]];
    const KIND_KEY = { all: 'f_filter_all', income: 'f_filter_inc', expense: 'f_filter_exp' };
    const pillBar = (act, list, current, aria, name) => `<div class="hp-flt" role="group" aria-label="${esc(aria)}">${list.map(([id, icon]) => `<button type="button" class="hp-fc fin-f-${id}" data-act="${act}" data-value="${id}" aria-pressed="${current === id}" aria-label="${esc(name(id))}" title="${esc(name(id))}"><span class="hp-fi">${icon}</span></button>`).join('')}</div>`;
    const movFilters = () => `<div class="fin-movrow">${bookSelect('bookView', viewBook(), { all: true })}${pillBar('fin-range', MOV_RANGE, F.range, T('f_r_aria'), (r) => T(`f_r_${r}`))}</div>${stepper(periodLabel(period()), F.off <= -BACK[F.range], F.off >= 0)}<div class="fin-movrow"><b aria-live="polite">${esc(T(F.filter === 'all' ? 'f_mov_all' : KIND_KEY[F.filter]))}</b>${pillBar('fin-filter', MOV_KIND, F.filter, T('f_filter_label'), (k) => T(KIND_KEY[k]))}</div>`;
    const iconBtn = (act, label, icon) => `<button type="button" class="fin-ic" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}">${icon}</button>`;
    const repBtn = () => (window.MiReport && window.MiReports ? iconBtn('rpx-finance-open', T('f_report'), IC.rep) : '');
    const profBtn = () => iconBtn('fin-prof', T('f_profile'), IC.user);
    const headRow = (title, tools) => `<div class="fin-head"><h1>${esc(title)}</h1>${tools || ''}</div>`;
    // Con el apartado arriba (Daniel, 2026-12-29: «Me gusta, hazlo»), los iconos de cada apartado van en la barra de arriba (topTools) y su renglón de título ya no ocupa lugar
    const lifted = () => !!(H.lifted && H.lifted());
    const toolsOf = (sec) => (locked() && LOCK_SECS.includes(sec) ? profBtn() : sec === 'ana' ? `${H.spaceEntry ? H.spaceEntry() : ''}${repBtn()}${profBtn()}` : sec === 'mov' ? `${repBtn()}${profBtn()}` : sec === 'add' && !(F.form && F.form.id) ? profBtn() : '');
    const topTools = () => toolsOf(F.sec);
    const titleRow = (title, tools) => (lifted() ? `<h1 class="mi-sr">${esc(title)}</h1>` : headRow(title, tools));
    const backRow = (act, label, title) => `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="${act}">‹ ${esc(label)}</button>${title ? `<h1>${esc(title)}</h1>` : ''}</div>`;
    const link = (part, key) => `<button type="button" class="fc-link" data-act="fin-pf" data-value="${part}">${esc(T(key))}</button>`;

    // ---- Análisis ordenado (Daniel, 2026-12-28): como el filtro del Inicio. Puros dibujos y solo lo elegido dice su nombre; lo de poco uso vive en «⋯» ----
    const ANA_MAIN = ['gen', 'cat', 'have', 'proj'];
    const ANA_MORE = ['st', 't', 'pe', 'rep', 'card'];
    const ANA_KEY = { gen: 'f_a_gen', cat: 'f_a_cat', have: 'f_a_have', proj: 'fpj_tab', st: 'f_a_st', t: 'f_a_t', pe: 'f_a_pe', rep: 'f_a_rep', card: 'f_a_card' };
    function anaViews() {
        const tab = (id) => { const on = F.ana === id; const name = T(ANA_KEY[id]); return `<button type="button" data-act="fin-ana" data-value="${id}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name)}">${ANA_IC[id]}${on ? `<span>${esc(name)}</span>` : ''}</button>`; };
        const sel = ANA_MORE.includes(F.ana) ? F.ana : '';
        const more = `<button type="button" data-act="fin-ana-more" aria-expanded="${F.anaMore}" aria-pressed="${!!sel}" aria-label="${esc(sel ? `${T(ANA_KEY[sel])} · ${T('f_a_more')}` : T('f_a_more'))}" title="${esc(T('f_a_more'))}">${sel ? `${ANA_IC[sel]}<span>${esc(T(sel === 'st' ? 'f_a_st_short' : ANA_KEY[sel]))}</span><i aria-hidden="true"></i>` : ANA_IC.more}</button>`;
        const menu = F.anaMore ? `<button type="button" class="fin-menu-back" data-act="fin-ana-more" tabindex="-1" aria-label="${esc(T('cancel'))}"></button><div class="fin-menu">${ANA_MORE.map((id) => `<button type="button" data-act="fin-ana" data-value="${id}" aria-pressed="${F.ana === id}">${ANA_IC[id]}<span>${esc(T(ANA_KEY[id]))}</span></button>`).join('')}</div>` : '';
        return `<div class="fin-viewwrap"><div class="fin-views" role="group" aria-label="${esc(T('f_ana_aria'))}">${ANA_MAIN.filter((id) => id !== 'proj' || PJ).map(tab).join('')}${more}</div>${menu}</div>`;
    }
    // Cuándo y de qué libro: ‹ Dic 2026 › · libro, y abajo Semana · Catorcena · Quincena · Mes · Año (se desliza si no cabe)
    const shortMonth = (month) => `${cap1(monthShort(month))} ${month.slice(0, 4)}`;
    const shortPeriod = (p) => (p.range === 'w' || p.range === 'c' ? spanText(p) : p.range === 'y' ? String(p.year) : p.range === 'q' ? `${Number(p.from.slice(8))}–${Number(p.to.slice(8))} ${monthShort(p.month)}${p.month.slice(0, 4) === curMonth().slice(0, 4) ? '' : ` ${p.month.slice(2, 4)}`}` : shortMonth(p.month));
    const rangeSeg = () => `<div class="fin-per" role="group" aria-label="${esc(T('f_r_aria'))}" data-keepx="finper">${['w', 'c', 'q', 'm', 'y'].map((r) => `<button type="button" data-act="fin-range" data-value="${r}" aria-pressed="${F.range === r}">${esc(T(`f_r_${r}`))}</button>`).join('')}</div>`;
    const viewName = () => (viewBook() === 'all' ? T(books().length ? 'f_b_all' : 'f_b_me') : bookName(viewBook()));
    const oneBook = () => viewBook() !== 'all' && books().length > 0;   // está mirando UN libro: el dibujo se rellena y se dice cuál
    const bookIcon = () => `<label class="fin-bookic${oneBook() ? ' on' : ''}" title="${esc(viewName())}">${IC.book}<select data-ff="bookView" aria-label="${esc(`${T('f_book')}: ${viewName()}`)}">${bookOptions(viewBook(), { all: true })}</select></label>`;
    const whenRow = (inner) => `<div class="fin-when">${inner}${bookIcon()}</div>${oneBook() ? `<p class="fin-bookon">${esc(viewName())}</p>` : ''}`;
    const anaWhen = () => `${whenRow(stepper(shortPeriod(period()), F.off <= -BACK[F.range], F.off >= 0))}<div class="fin-perrow">${rangeSeg()}</div>`;

    function pendingBox() {
        const n = F.queue.items.length; const f = F.queue.failed;
        let html = '';
        if (n) html += `<section class="mi-card fin-pending"><h3>${esc(T('f_pending', { n }))}</h3><p class="mi-muted" style="margin:0">${esc(T('f_pending_hint'))}</p>${F.syncBlocked ? `<p class="mi-muted" style="margin:0">${esc(T('f_sync_blocked', { why: H.errText({ code: F.syncBlocked }) }))}</p>` : ''}<button type="button" class="mi-btn small ghost" data-act="fin-queue-discard">${esc(T('f_pending_discard'))}</button></section>`;
        if (f.length) html += `<section class="mi-card fin-failed"><h3>${esc(T('f_failed_title', { n: f.length }))}</h3><p class="mi-muted" style="margin:0">${esc(T('f_failed_hint'))}</p>${f.map((it, i) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(catName(it.category))} · ${esc(it.amount)}</b><span>${esc(H.errText({ code: it.code }))}</span></div><button type="button" class="mi-btn small ghost" data-act="fin-failed-discard" data-id="${i}">${esc(T('f_failed_discard'))}</button></div>`).join('')}</section>`;
        return html;
    }
    function consentView() {
        return `<form class="mi-card" id="mi-fin-consent-form" novalidate><h2>${esc(T('f_consent_title'))}</h2><p style="margin:0">${esc(T('f_consent_p1'))}</p><p style="margin:0">${esc(T('f_consent_p2'))}</p>
            <p class="mi-note">${esc(T('f_consent_legal'))}</p><a class="fin-link" href="/Privacidad.html" target="_blank" rel="noopener">${esc(T('f_consent_link'))}</a>
            <label class="mi-switch"><strong>${esc(T('f_consent_check'))}</strong><input type="checkbox" id="mi-fin-consent-check" data-ff="consentCheck" ${F.consentChecked ? 'checked' : ''}></label>
            <p class="mi-err" id="mi-fin-consent-err" role="alert" hidden></p><button type="submit" class="mi-btn block" id="mi-fin-consent-go" ${F.consentChecked ? '' : 'disabled'}>${esc(T('f_consent_btn'))}</button></form>`;
    }

    // ============ ANÁLISIS: solo gráficas, aquí no se captura nada ============
    const stCtx = () => ({ T, esc, money, catName, dateLabel, hasBooks: books().length > 0 });
    // «Mercancía que tengo»: se escribe desde el balance de un negocio (solo en el periodo de hoy); no mueve dinero
    function stockBox() {
        if (!(viewBook() > 0) || paused() || F.off !== 0) return '';
        const s = F.stock && F.stock.book === viewBook() ? F.stock : null;
        if (!s) return `<button type="button" class="mi-btn ghost fin-mid" data-act="fin-stock">${esc(T('f_stock_btn'))}</button>`;
        return `<form class="mi-card" id="mi-fin-stock-form" novalidate><div class="mi-field"><label for="mi-fin-stock">${esc(T('f_stock_l'))}</label><input id="mi-fin-stock" class="fin-big" type="text" inputmode="decimal" data-money data-ff="stockAmount" placeholder="$0" maxlength="20" autocomplete="off" value="${esc(s.amount)}"><span class="mi-muted">${esc(T('f_stock_hint'))}</span></div>${s.error ? `<p class="mi-err" role="alert">${esc(s.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn" ${s.busy ? 'disabled' : ''}>${esc(T(s.busy ? 'f_saving' : 'f_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-stock-cancel">${esc(T('cancel'))}</button></div></form>`;
    }
    function openStock() {
        const st = dget('st', perKey(period()) + bk());
        F.stock = { book: viewBook(), amount: st && st.stockCents ? shortText(st.stockCents) : '', error: '', busy: false };
        H.render();
        const el = document.getElementById('mi-fin-stock'); if (el) el.focus();
    }
    async function submitStock() {
        const s = F.stock; if (!s || s.busy) return;
        const no = (text) => { s.error = text; s.busy = false; H.render(); };
        if (offline()) return no(T('f_d_offline'));
        const zero = /^0+([.,]0{0,2})?$/.test(s.amount.trim());
        if (!zero && parseAmount(s.amount) === null) return no(T('e_AMOUNT'));
        s.error = ''; s.busy = true; H.render();
        try {
            await H.api('PUT', '/fin/stock', { book: s.book, amount: zero ? '0' : normAmount(s.amount), today: localDate() });
            F.stock = null; H.toast(T('f_stock_saved')); changed();
        } catch (e) { if (bad(e, true)) return; no(H.errText(e)); }
        return undefined;
    }
    // Estados financieros (Resultados, Balance, Flujo) y cuentas T: el libro y el periodo se eligen igual que en General
    function stView(kind) {
        const p = period(); const key = perKey(p) + bk(); const st = dget('st', key);
        const top = anaWhen();
        const tabs = kind === 'st' ? chipRow('fin-st', ['res', 'bal', 'flow'].map((k) => [k, T(`fst_${k}`)]), F.stTab, T('fst_tabs_aria'), 'sttab') : '';
        if (!st || !ST) return `${top}${tabs}${waiting('st', key)}`;
        const c = stCtx();
        if (kind === 't') return `${top}${ST.tCard(st, c, F.tAcc)}`;
        return `${top}${tabs}${F.stTab === 'bal' ? `${ST.balanceCard(st, c)}${stockBox()}` : F.stTab === 'flow' ? ST.flowCard(st, c) : ST.resultsCard(st, c)}`;
    }
    function genView() {
        const p = period(); const key = perKey(p) + bk(); const per = dget('per', key); const when = anaWhen();
        if (!per || !CH) return when + resView() + waiting('per', key);
        const c = chartCtx(); const biz = bizView(); const res = resView();
        const sumOf = (map, keys) => keys.reduce((n, k) => n + (map[k] || 0), 0);
        const inc = per.totals.incomeCents - (biz ? sumOf(per.earned, ['move_in', 'loan_back', 'invest_out']) : 0); const exp = per.totals.expenseCents - (biz ? sumOf(per.spent, ['move_out', 'debt_pay', 'invest']) : 0);
        const label = biz ? (inc - exp < 0 ? T('f_loss') : T(F.off === 0 ? `f_profit_${p.range}` : 'f_profit_past')) : inc - exp < 0 ? T('f_short') : res ? T('f_flow') : T(F.off === 0 ? `f_left_${p.range}` : 'f_left_past'); // con el «Resumen» arriba, dos «te quedan» distintos confunden
        const top = inc || exp ? CH.keptCard({ label, incomeCents: inc, expenseCents: exp }, c)
            : CH.emptyCard({ title: T(per.movementCount ? 'f_none_period' : 'fg_empty_title'), body: per.movementCount ? '' : T('fg_empty_body'), button: paused() ? '' : T(per.movementCount ? 'f_go_add' : 'fg_empty_btn') }, c);
        let budget = '';
        const sum = p.range === 'm' && !biz ? dget('sum', p.month + bk()) : null;
        if (sum) budget = sum.budgetTotalCents > 0 ? CH.budgetCard(sum, c, { today: localDate() }) : (paused() || !per.movementCount ? '' : link('bud', 'f_set_budget'));
        const trend = dget('trend', trendAsk(p).key);
        const earned = { ...per.earned }; if (biz) { delete earned.move_in; delete earned.loan_back; delete earned.invest_out; }
        // «Cómo voy» (indicadores) y «De cada $100» salen de los mismos datos que los estados financieros
        const st = dget('st', key); const control = st && ST ? `${ST.controlCard(st, stCtx())}${ST.hundredCard(st, stCtx())}` : '';
        return `${when}${res}${top}${control}${budget}${trend ? CH.trendCard(trend, c, { table: F.trendTable, title: p.range === 'y' ? T('fg_trend_year', { year: p.year }) : '' }) : ''}${CH.incomeCard(earned, c, INCOME_ORDER)}`;
    }
    function catView() {
        const month = F.catMonth; const sum = dget('sum', month + bk());
        const nav = whenRow(stepper(shortMonth(month), month <= monthShift(curMonth(), -BACK.m), month >= curMonth()));
        if (!sum || !CH) return nav + waiting('sum', month + bk());
        return `${nav}${CH.capCard(sum, { ...chartCtx(), noCap: bizView() })}${paused() || bizView() ? '' : link('bud', sum.budgetTotalCents > 0 ? 'f_change_budget' : 'f_set_budget')}`;
    }
    function haveView() {
        const now = curMonth(); const sum = dget('now', now); const goals = dget('goals', 'all');
        if (!sum || !goals || !CH) return waiting(!sum ? 'now' : 'goals', !sum ? now : 'all');
        const c = chartCtx();
        return `${CH.haveCard(sum, c)}${CH.owedCard(sum.position, c)}${CH.goalsCard(goals.goals, c)}`;
    }
    // ---- equilibrio, reparto y tarjetas (el dibujo está en mi-fin-more.js) ----
    const cards = () => (F.status && Array.isArray(F.status.cards) ? F.status.cards : []);
    const moreCtx = () => ({ T, esc, money, catName, dateLabel, dayLabel, num: numText, unitText: (unit, n) => T(unit === 'M' ? 'fg_unit_m' : 'fg_unit_k', { n }) });
    const cardKey = () => `${F.cardId}_${F.cardCut}_${localDate()}`;
    const blankCardUi = () => ({ total: '', totalKey: '', totalError: '', busy: false, pay: null });
    function peView() {
        const key = localDate() + bk(); const d = dget('be', key); const pick = `<div class="fin-when"><span class="fin-whentxt">${esc(viewName())}</span>${bookIcon()}</div>`;
        if (!d || !MORE) return pick + waiting('be', key);
        const name = viewBook() === 'all' ? (books().length === 1 ? books()[0].name : T('fpe_biz_all')) : bookName(viewBook());
        return pick + MORE.beView(moreCtx(), d, { bizName: name, paused: paused() });
    }
    function repView() {
        const now = curMonth(); const sum = dget('rep', now); const buy = dget('buy', 'all');
        if (!sum || !MORE) return waiting('rep', now);
        if (!buy) return waiting('buy', 'all');
        return MORE.repView(moreCtx(), { split: sum.split, sum, wants: buy.wants, history: buy.history, month: now, paused: paused() });
    }
    function cardsView() {
        if (!MORE) return '';
        if (!F.cardId) {
            const data = dget('cards', localDate());
            return data ? MORE.cardList(moreCtx(), data.cards, { paused: paused() }) : waiting('cards', localDate());
        }
        const d = dget('card', cardKey());
        if (!d) return backRow('fin-card-back', T('fcd_h')) + waiting('card', cardKey());
        const totalKey = `${d.card.id}_${d.cycle.to}_${d.totalCents}`;   // el total que ya guardó se pone una vez; lo que esté escribiendo no se pisa
        if (F.cardUi.totalKey !== totalKey) Object.assign(F.cardUi, { totalKey, total: d.totalCents === null ? '' : shortText(d.totalCents), totalError: '' });
        return `${backRow('fin-card-back', T('fcd_h'), MORE.cardTitle(d.card))}${MORE.cardDetail(moreCtx(), d, { ...F.cardUi, books: books(), maxDate: dayShift(1), paused: paused() })}`;
    }
    // «Mi perfil › Mis tarjetas»: se agregan, se cambian y se borran aquí
    function cardsPart() {
        const data = dget('cards', localDate());
        if (data && F.status) F.status.cards = data.cards.map((c) => ({ id: c.id, name: c.name, bank: c.bank, last4: c.last4, cutDay: c.cutDay, payDay: c.payDay, openingCents: c.openingCents }));
        const head = backRow('fin-pf-back', T('back'), T('fcd_mine'));
        if (!MORE) return head;
        const rows = cards().map((c) => `<div class="fin-li"><div><b>${esc(MORE.cardTitle(c))}</b><small>${esc(T('fcd_dates', { c: c.cutDay, p: c.payDay }))}</small>${paused() ? '' : `<div class="fin-acts"><button type="button" data-act="fin-card-edit" data-id="${c.id}">${esc(T('f_edit'))}</button><button type="button" class="danger" data-act="fin-card-del-ask" data-id="${c.id}">${esc(T('f_del'))}</button></div>`}</div></div>`).join('');
        // lo que ya debías sale lleno solo si la persona no lo ha tocado
        if (F.cardForm && !F.cardForm.owedTouched) { const cur = cards().find((x) => x.id === F.cardForm.id); F.cardForm.owed = cur && cur.openingCents ? shortText(cur.openingCents) : ''; }
        const form = F.cardForm ? MORE.cardForm(moreCtx(), F.cardForm) : (paused() ? '' : `<button type="button" class="mi-btn fin-mid" data-act="fin-card-add">${esc(T('fcd_add'))}</button>`);
        return `${head}${rows ? `<section class="mi-card">${rows}</section>` : `<p class="mi-muted" style="margin:0">${esc(T('fcd_empty'))}</p>`}${form}<p class="mi-muted" style="margin:0">${esc(T('fcd_privacy'))}</p>`;
    }
    function openCardForm(id) {
        const c = cards().find((x) => x.id === id);
        if (F.sec !== 'prof') openPart('cards');
        F.cardForm = c ? { id: c.id, name: c.name, bank: c.bank, last4: c.last4, cutDay: String(c.cutDay), payDay: String(c.payDay), error: '', busy: false } : { id: 0, name: '', bank: '', last4: '', cutDay: '', payDay: '', error: '', busy: false };
        H.render();
        const el = document.getElementById('mi-fin-card-form'); if (el) el.scrollIntoView({ block: 'nearest' });
    }
    async function submitCard() {
        const f = F.cardForm; if (!f || f.busy) return;
        const no = (key) => { f.error = T(key); H.render(); };
        const day = (t) => /^\d{1,2}$/.test(t) && Number(t) >= 1 && Number(t) <= 31;
        const name = f.name.trim();
        if (offline()) return no('fcd_offline');
        if (!name) return no('e_CARD_NAME');
        if (looksLikeCard(name) || looksLikeCard(f.bank)) return no('e_CARD_NUMBER');
        if (f.last4 && !/^\d{4}$/.test(f.last4)) return no('e_LAST4');
        if (!day(f.cutDay)) return no('e_CUT_DAY');
        if (!day(f.payDay)) return no('e_PAY_DAY');
        const owedZero = /^0*([.,]0{0,2})?$/.test(String(f.owed || '').trim());
        if (f.owedTouched && !owedZero && parseAmount(f.owed) === null) return no('e_AMOUNT');
        f.error = ''; f.busy = true; H.render();
        try {
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/cards/${f.id}` : '/fin/cards', { name, bank: f.bank.trim(), last4: f.last4, cutDay: Number(f.cutDay), payDay: Number(f.payDay), today: localDate(), ...(f.owedTouched ? { owed: owedZero ? '' : normAmount(f.owed) } : {}) });
            F.status.cards = out.cards; cacheStatus(F.status); F.cardForm = null; delete F.data.cards; delete F.data.card; H.toast(T('fcd_saved')); invalidate();
            if (F.direct) leaveProfile(); else H.render();
            window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function deleteCard(id) {
        S.modal = null;
        try {
            const out = await H.api('DELETE', `/fin/cards/${id}`);
            F.status.cards = out.cards; cacheStatus(F.status); delete F.data.cards; delete F.data.card;
            if (F.cardId === id) { F.cardId = 0; F.cardCut = ''; }
            if (F.cardForm && F.cardForm.id === id) F.cardForm = null;
            if (F.form && F.form.card === id) F.form.card = 0;
            H.toast(T('fcd_deleted'));
        } catch (e) { if (bad(e)) return; }
        changed();
    }
    async function cardTick(movementId, ok) {
        const d = dget('card', cardKey()); if (!d || paused()) return;
        const m = d.movements.find((x) => x.id === movementId); if (!m) return;
        const paint = (value) => { m.ok = value; d.checkedCents = d.movements.filter((x) => x.ok).reduce((n, x) => n + x.cents, 0); H.render(); };
        paint(ok);
        try { await H.api('PUT', `/fin/cards/${d.card.id}/check`, { movement: movementId, ok }); }
        catch (e) { if (bad(e, true)) return; paint(!ok); H.toast(H.errText(e)); }
    }
    async function submitCardTotal() {
        const ui = F.cardUi; const d = dget('card', cardKey()); if (!d || ui.busy) return;
        const text = ui.total.trim(); const zero = /^\$?\s*0+([.,]0{1,2})?$/.test(text);
        if (offline()) { ui.totalError = T('fcd_offline'); H.render(); return; }
        if (text && !zero && parseAmount(text) === null) { ui.totalError = T('e_AMOUNT'); H.render(); return; }
        ui.totalError = ''; ui.busy = true; H.render();
        try {
            await H.api('PUT', `/fin/cards/${d.card.id}/total`, { cut: d.cycle.to, amount: !text ? '' : zero ? 0 : normAmount(text) });
            ui.busy = false; ui.totalKey = ''; H.toast(T('fcd_total_saved')); changed();
        } catch (e) { if (bad(e, true)) return; ui.busy = false; ui.totalError = H.errText(e); H.render(); }
    }
    async function submitCardPay() {
        const f = F.cardUi.pay; if (!f || f.busy || !F.cardId) return;
        const no = (key) => { f.error = T(key); H.render(); };
        if (offline()) return no('fcd_offline');
        if (parseAmount(f.amount) === null) return no('e_AMOUNT');
        if (!validDate(f.date)) return no('e_DATE');
        f.error = ''; f.busy = true; H.render();
        try {
            await H.api('POST', `/fin/cards/${F.cardId}/pay`, { uid: f.uid, amount: normAmount(f.amount), account: f.account, date: f.date, book: f.book });
            F.cardUi.pay = null; H.toast(T('fcd_paid_ok')); changed();
        } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }
    // «Anotar lo que falta»: la hoja de Anotar ya llena con la diferencia, con esa tarjeta
    function cardMissing(diff) {
        const d = dget('card', cardKey()); if (!d || !(diff > 0)) return;
        newExpense({ amount: shortText(diff), category: 'other_exp', account: 'credit', card: d.card.id, note: T('fcd_missing_note'), date: d.cycle.to > localDate() ? localDate() : d.cycle.to });
    }
    // Un gasto que ya viene con datos desde otra pantalla (la tarjeta, lo que falta): «Anotar › Gasto» con su hoja abierta
    function newExpense(given) {
        F.form = null; F.addTab = 'expense'; goSec('add', 'done');
        if (EXP) { EXP.start('', given); return; }
        F.form = Object.assign(blankForm('expense', 0), given); H.render();
    }
    // Cambiar de reparto: 50-30-10-10, 50-30-20 o «La mía» (la que ella puso)
    async function useSplit(id) {
        const sum = dget('rep', curMonth()); if (!sum || !MORE || F.splitBusy || paused()) return;
        const s = sum.split; const on = MORE.presetOf(s);
        const target = id === 'mine' ? (on === 'mine' ? null : s.mine) : MORE.PRESETS[id];
        if (id === 'mine' && !target) { openPart('split'); return; }
        if (!target || on === id) return;
        if (offline()) { H.toast(T('f_d_offline')); return; }
        F.splitBusy = true;
        try {
            await H.api('PUT', '/fin/split', { need: target.need, want: target.want, save: target.save, invest: target.invest, income: s.incomeCents ? normAmount(shortText(s.incomeCents)) : '' });
            H.toast(T('frp_applied')); changed();
        } catch (e) { if (!bad(e, true)) H.toast(H.errText(e)); }
        finally { F.splitBusy = false; }
    }

    function anaView() {
        return `${titleRow(T('f_sec_ana'), `<div class="fin-tools">${toolsOf('ana')}</div>`)}${anaViews()}${F.ana === 'proj' && PJ ? PJ.monthView() : F.ana === 'cat' ? catView() : F.ana === 'have' ? haveView() : F.ana === 'st' || F.ana === 't' ? stView(F.ana) : F.ana === 'pe' ? peView() : F.ana === 'rep' ? repView() : F.ana === 'card' ? cardsView() : genView()}`;
    }

    // ============ MIS MOVIMIENTOS: el historial, con los días cerrados ============
    // Lo que se pasó entre libros: en «Todo junto» una sola línea «De X a Y»; en un libro, a dónde fue o de dónde llegó
    function moveItem(m) {
        const all = viewBook() === 'all'; const out = m.kind === 'expense';
        if (m.category === 'card_pay' || m.category === 'card_paid') { // pago de tarjeta: de efectivo o débito a la tarjeta
            const sub2 = [m.note, accName(m.account)].filter(Boolean).join(' · ');
            return `<div class="fin-li"><div><b>${esc(T('fcd_row_pay', { n: m.cardName || '' }))}</b><small>${esc(sub2)}</small><div class="fin-acts"><button type="button" class="danger" data-act="fin-del-ask" data-id="${m.id}">${esc(T('f_del'))}</button></div></div><span class="fin-amt">${esc(money(m.amountCents))}</span></div>`;
        }
        const title = all ? T('f_mv_row', { a: bookName(out ? m.book : m.other), b: bookName(out ? m.other : m.book) }) : T(out ? 'f_mv_row_out' : 'f_mv_row_in', { b: bookName(m.other) });
        const sub = [m.note, accName(m.account)].filter(Boolean).join(' · ');
        return `<div class="fin-li"><div><b>${esc(title)}</b><small><em class="fin-tag link">${esc(T('f_mv_tag'))}</em>${esc(sub)}</small><div class="fin-acts"><button type="button" class="danger" data-act="fin-del-ask" data-id="${m.id}">${esc(T('f_del'))}</button></div></div><span class="fin-amt ${!all && !out ? 'in' : ''}">${all ? '' : out ? '−' : '+'}${esc(money(m.amountCents))}</span></div>`;
    }
    function movItem(m) {
        if (m.pair) return moveItem(m);
        const sign = m.kind === 'income' ? '+' : '−';
        const label = m.category === 'opening' && m.kind === 'expense' ? T(m.account === 'credit' ? 'f_c_opening_card' : 'f_c_opening_adj') : catName(m.category);
        const sub = [m.note ? label : '', m.cardName ? `${accName(m.account)} ${m.cardName}` : accName(m.account), m.hasReceipt ? T('f_with_ticket') : ''].filter(Boolean).join(' · ');
        const tag = (m.book && viewBook() === 'all' ? `<em class="fin-tag">${esc(bookName(m.book))}</em>` : '') + (m.item ? `<em class="fin-tag link">${esc(m.note === m.item.name ? T(`f_d_kind_${m.item.kind}`) : m.item.name)}</em>` : '') + (m.cardOk ? `<em class="fin-tag in">${esc(T('f_ok_tag'))}</em>` : '');
        const act = (name, key, cls) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-act="${name}" data-id="${m.id}">${esc(T(key))}</button>`;
        // una compra de «Por comprar»: desde aquí se abren sus documentos
        const bought = typeof m.buyDocs === 'number' && H.buy ? `<button type="button" class="by-clip" data-act="buy-open-buy" data-id="${m.id}" aria-label="${esc(T('f_docs'))}">${CLIP_IC}${m.buyDocs ? `<span>${m.buyDocs}</span>` : ''}</button>` : ''; // clip + cuántos: cabe junto a Editar y Borrar
        const acts = `${paused() || m.item || m.category === 'opening' ? '' : act('fin-edit', 'f_edit')}${m.hasReceipt ? act('fin-ticket', 'f_ticket') : ''}${bought}${act('fin-del-ask', 'f_del', 'danger')}`;
        return `<div class="fin-li"><div><b>${esc(m.note || label)}</b><small>${tag}${esc(sub)}</small><div class="fin-acts">${acts}</div></div><span class="fin-amt ${m.kind === 'income' ? 'in' : ''}">${sign}${esc(money(m.amountCents))}</span></div>`;
    }
    // Un renglón cerrado (un día o, en «Año», un mes): su nombre, una barra contra el más grande y cuánto
    function foldRow(act, value, name, inc, exp, max, open, moved) {
        const out = exp > 0; const cents = out ? exp : inc; const scale = out ? max.out : max.in;
        const amounts = `${inc ? `<b class="in">+${esc(money(inc))}</b>` : ''}${exp ? `<b>−${esc(money(exp))}</b>` : ''}${moved && !inc && !exp ? `<b>⇄ ${esc(money(moved))}</b>` : ''}`;
        return `<button type="button" class="fin-day" data-act="${act}" data-value="${value}" aria-expanded="${open}"><span class="fin-day-d">${esc(name)}</span><span class="fc-tr" aria-hidden="true"><i class="fc-fl ${out ? 'out' : 'in'}" style="width:${CH ? CH.widthPct(cents, scale) : 0}%"></i></span><span class="fin-day-a">${amounts}</span><i class="fin-chev" aria-hidden="true">${IC.chev}</i></button>`;
    }
    const shownOf = (d) => ({ inc: F.filter === 'expense' ? 0 : d.incomeCents, exp: F.filter === 'income' ? 0 : d.expenseCents, moved: F.filter === 'all' ? d.movedCents || 0 : 0 });
    const maxOf = (list) => list.reduce((a, x) => ({ in: Math.max(a.in, x.inc), out: Math.max(a.out, x.exp) }), { in: 1, out: 1 });
    function dayBlock(d, max) {
        const open = !!F.openDays[d.date]; const v = shownOf(d);
        const head = foldRow('fin-day', d.date, dayShort(d.date), v.inc, v.exp, max, open, v.moved);
        if (!open) return head;
        const name = `day:${d.date}`; const list = dget(name, F.filter + bk()); const all = viewBook() === 'all';
        return `<section class="fin-dayopen">${head}<div class="fin-daybody">${list ? list.movements.filter((m) => !(m.pair && (m.category === 'card_paid' || (all && m.kind === 'income')))).map(movItem).join('') : waiting(name, F.filter + bk())}</div></section>`;
    }
    function pendingRows(p) {
        const list = F.queue.items.filter((it) => (F.filter === 'all' || it.kind === F.filter) && it.date >= p.from && it.date <= p.to && (viewBook() === 'all' || (it.book || 0) === viewBook()));
        if (!list.length) return '';
        return `<section class="mi-card fin-pending">${list.map((it) => `<div class="fin-li"><div><b>${esc(it.note || catName(it.category))}</b><small>${esc(dayLabel(it.date))} · ${esc(accName(it.account))} · ${esc(T('f_pending_tag'))}</small></div><span class="fin-amt ${it.kind === 'income' ? 'in' : ''}">${it.kind === 'income' ? '+' : '−'}${esc(money(parseAmount(it.amount) || 0))}</span></div>`).join('')}</section>`;
    }
    function daysHtml(p, per) {
        const days = per.days.filter((d) => { const v = shownOf(d); return v.inc > 0 || v.exp > 0 || v.moved > 0; });
        if (!days.length) return `<p class="mi-muted">${esc(T('f_mov_none'))}</p>`;
        const max = maxOf(days.map(shownOf));
        if (p.range !== 'y') return `<div class="fin-days">${days.map((d) => dayBlock(d, max)).join('')}</div>`;
        // «Año»: igual que el mes, pero primero por meses cerrados
        const months = new Map();
        days.forEach((d) => { const ym = d.date.slice(0, 7); if (!months.has(ym)) months.set(ym, []); months.get(ym).push(d); });
        const sums = Array.from(months, ([ym, list]) => ({ ym, list, ...list.map(shownOf).reduce((a, x) => ({ inc: a.inc + x.inc, exp: a.exp + x.exp, moved: a.moved + x.moved }), { inc: 0, exp: 0, moved: 0 }) }));
        const top = maxOf(sums);
        return `<div class="fin-days">${sums.map((m) => {
            const open = !!F.openMonths[m.ym];
            return `${foldRow('fin-mopen', m.ym, cap1(monthShort(m.ym)), m.inc, m.exp, top, open, m.moved)}${open ? `<div class="fin-inner">${m.list.map((d) => dayBlock(d, max)).join('')}</div>` : ''}`;
        }).join('')}</div>`;
    }
    function movView() {
        const p = period(); const key = perKey(p) + bk(); const per = dget('per', key);
        const top = `${titleRow(T('f_sec_mov'), toolsOf('mov'))}${pendingBox()}${movFilters()}`;
        if (!per || !CH) return top + pendingRows(p) + waiting('per', key); // sin conexión, lo pendiente se sigue viendo
        return `${top}<section class="mi-card">${CH.flowBars(per.totals.incomeCents, per.totals.expenseCents, chartCtx())}</section>${pendingRows(p)}${daysHtml(p, per)}`;
    }

    // ============ ANOTAR: el único lugar donde se meten los datos del día ============
    // si está mirando un libro en especial, se anota en ese; si no, en el último que usó
    function blankForm(kind, at) { const want = at !== undefined ? at : viewBook() === 'all' ? F.lastBook : viewBook(); const book = hasBook(want) ? want : 0; return { id: null, uid: newUid(), kind, book, amount: '', category: firstCat(kind, book), account: 'cash', card: 0, note: '', date: localDate(), receipt: '', hadReceipt: false, removeReceipt: false, error: '', busy: false, dup: null, qNote: '' }; }
    const amountWidth = (text) => Math.max(1, Math.min(13, String(text || '').length || 1));
    const amountBox = (id, ff, value) => `<label class="fin-amount" for="${id}"><span aria-hidden="true">$</span><input id="${id}" class="fin-big" type="text" inputmode="decimal" data-money="bare" data-ff="${ff}" placeholder="0" autocomplete="off" maxlength="20" value="${esc(value)}" aria-label="${esc(T('f_amount'))}" style="width:${amountWidth(value)}ch"></label>`;
    const dayWord = (date) => (date === localDate() ? T('f_today') : date === dayShift(-1) ? T('f_yesterday') : dayLabel(date) || T('f_date'));
    // fecha · nota · ticket, la foto y el aviso «¿Es el mismo?» (del formulario y de la hoja «Nuevo ingreso»)
    function extrasOf(f) {
        const hasPhoto = f.receipt || (f.hadReceipt && !f.removeReceipt);
        const tool = (act, value, icon, label, on) => `<button type="button" data-act="${act}"${value ? ` data-value="${value}" aria-expanded="${F.panel === value}"` : ''}${on ? ' class="on"' : ''}${act === 'fin-photo-pick' && offline() ? ' disabled' : ''}>${icon}<span>${esc(label)}</span></button>`;
        const tools = `<div class="fin-three">${tool('fin-panel', 'date', IC.cal, dayWord(f.date), f.date !== localDate())}${tool('fin-panel', 'note', IC.note, f.note ? `${T('f_note_short')} ✓` : T('f_note_short'), !!f.note)}${tool('fin-photo-pick', '', IC.cam, hasPhoto ? `${T('f_ticket')} ✓` : T('f_ticket'), !!hasPhoto)}</div>`;
        const panel = F.panel === 'date'
            ? `<div class="fin-panel"><div class="fin-chiprow"><button type="button" data-act="fin-when" data-value="0" aria-pressed="${f.date === localDate()}">${esc(T('f_today'))}</button><button type="button" data-act="fin-when" data-value="-1" aria-pressed="${f.date === dayShift(-1)}">${esc(T('f_yesterday'))}</button></div><div class="mi-field"><label for="mi-fin-date">${esc(T('f_date'))}</label><input id="mi-fin-date" type="date" data-ff="date" max="${dayShift(1)}" value="${esc(f.date)}"></div></div>`
            : F.panel === 'note' ? `<div class="fin-panel"><div class="mi-field"><label for="mi-fin-note">${esc(T('f_note'))}</label><input id="mi-fin-note" type="text" data-ff="note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('f_note_hint'))}</span></div></div>` : '';
        const photo = f.receipt ? `<img class="fin-thumb" src="${esc(f.receipt)}" alt="${esc(T('f_ticket'))}">` : '';
        const photoOff = hasPhoto ? `<button type="button" class="fc-link" data-act="fin-photo-clear">${esc(T('f_photo_remove'))}</button>` : '';
        const dup = f.dup ? `<div class="fin-warn" role="alert"><b>${esc(T('f_dup_title'))}</b> ${esc(T('f_dup_text', { amount: money(f.dup.amountCents), cat: catName(f.dup.category) }))}<div class="mi-actions"><button type="button" class="mi-btn small ghost" data-act="fin-dup-same">${esc(T('f_dup_same'))}</button><button type="button" class="mi-btn small" data-act="fin-dup-other">${esc(T('f_dup_other'))}</button></div></div>` : '';
        return `${tools}${panel}${photo}${photoOff}${dup}`;
    }
    const sheetEnd = (f) => `${extrasOf(f)}<button type="submit" class="mi-btn inc-save" id="mi-fin-save" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : f.kind === 'income' ? 'f_save_inc' : 'f_save_exp'))}</button>`;
    function formHtml() {
        const f = F.form; const income = f.kind === 'income'; const biz = f.book > 0;
        const bookRow = books().length ? bookSelect('fbook', f.book) : '';
        const cls = !income && biz && BIZ_CLASS[f.category] ? `<p class="mi-muted" style="margin:0">${esc(T('f_class_line', { c: T(`f_class_${BIZ_CLASS[f.category]}`).toLocaleLowerCase(H.locale()) }))}</p>` : '';
        const picks = `<div class="fin-picks" role="group" aria-label="${esc(T(income ? 'f_from_q' : 'f_in_q'))}" data-keepx="cat-${f.kind}-${biz ? 'b' : 'p'}">${(income ? incomeOf(f.book) : expenseOf(f.book)).map((c) => `<button type="button" class="fin-pick" data-act="fin-cat" data-value="${c}" aria-pressed="${f.category === c}">${CAT_IC[c]}<span>${esc(catName(c))}</span></button>`).join('')}</div>`;
        const quincena = income && f.category === 'salary' && !f.id ? `<div class="fin-chiprow fin-quin" role="group" aria-label="${esc(T('f_quincena'))}"><span>${esc(T('f_quincena'))}</span><button type="button" data-act="fin-q" data-value="1">${esc(T('f_q1'))}</button><button type="button" data-act="fin-q" data-value="2">${esc(T('f_q2'))}</button></div>${f.qNote ? `<p class="mi-muted" style="margin:0">${esc(f.qNote)}</p>` : ''}` : '';
        const accounts = chipRow('fin-acc', ACCOUNTS.map((a) => [a, accName(a)]), f.account, T(income ? 'f_went_to' : 'f_paid_with'), 'acc');
        const cardPick = f.account === 'credit' && cards().length ? `<p class="fin-lbl">${esc(T('fcd_which'))}</p>${chipRow('fin-card-pick', cards().map((c) => [String(c.id), c.name]).concat([['0', T('fcd_other')]]), String(f.card || 0), T('fcd_which'), 'cardpick')}` : '';
        const save = f.busy ? 'f_saving' : f.id ? 'f_save' : income ? 'f_save_inc' : 'f_save_exp';
        return `<form class="fin-form" id="mi-fin-form" novalidate>${bookRow}${amountBox('mi-fin-amount', 'amount', f.amount)}
            <p class="fin-lbl">${esc(T(income ? 'f_from_q' : 'f_in_q'))}</p>${picks}${cls}${quincena}
            <p class="fin-lbl">${esc(T(income ? 'f_went_to' : 'f_paid_with'))}</p>${accounts}${cardPick}
            ${extrasOf(f)}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" id="mi-fin-save" ${f.busy ? 'disabled' : ''}>${esc(T(save))}</button></form>`;
    }
    // «Abonar»: lo que ya está dado de alta; tocas uno y pones cuánto
    const openItems = (items, kinds) => items.filter((it) => kinds.includes(it.kind) && !it.closed);
    function payList() {
        const items = dget('items', 'all'); const goals = dget('goals', 'all');
        if (!items || !goals) return waiting(!items ? 'items' : 'goals', 'all');
        const row = (type, id, title, sub) => `<button type="button" class="mi-wr" data-act="fin-pay" data-type="${type}" data-id="${id}"><span class="mi-wt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><i class="mi-chv" aria-hidden="true">${IC.chev}</i></button>`;
        const block = (key, rows) => (rows.length ? `<p class="fin-lbl">${esc(T(key))}</p><div class="mi-wl fin-noic">${rows.join('')}</div>` : '');
        const left = (key) => (it) => row('item', it.id, it.name, [it.book ? bookName(it.book) : '', T(key, { amount: money(it.remainingCents) }), it.due ? T('f_d_due', { date: dayLabel(it.due) }) : ''].filter(Boolean).join(' · '));
        const html = block('f_ab_owe', openItems(items.items, PART_KINDS.debt).map(left('f_d_left')))
            + block('f_ab_owed', openItems(items.items, PART_KINDS.owed).map(left('f_d_left_out')))
            + block('f_ab_goals', goals.goals.filter((g) => g.savedCents < g.targetCents).map((g) => row('goal', g.id, g.name, T('f_goal_llevas', { saved: money(g.savedCents), target: money(g.targetCents) }))))
            + block('f_ab_inv', openItems(items.items, PART_KINDS.inv).map((it) => row('item', it.id, it.name, [it.book ? bookName(it.book) : '', T('f_ab_inv_sub')].filter(Boolean).join(' · '))));
        return html || `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('f_ab_empty'))}</p><button type="button" class="mi-btn block" data-act="fin-prof">${esc(T('f_ab_to_profile'))}</button></section>`;
    }
    // «Pasar»: el dinero sale de un libro y entra en otro (lo que saca del negocio para su casa, o lo que mete)
    const blankMove = () => ({ uid: newUid(), amount: '', from: books()[0] ? books()[0].id : 0, to: 0, account: 'cash', date: localDate(), note: '', error: '', busy: false });
    function moveForm() {
        if (!F.mv) F.mv = blankMove();
        const v = F.mv; if (!hasBook(v.from)) v.from = books()[0].id; if (!hasBook(v.to)) v.to = 0; if (v.from === v.to) v.to = v.from ? 0 : books()[0].id;
        return `<form class="fin-form" id="mi-fin-mv-form" novalidate>${amountBox('mi-fin-mv-amount', 'mvAmount', v.amount)}
            <div class="fin-mv">${bookSelect('mvFrom', v.from, { add: false, label: 'f_mv_from' })}${bookSelect('mvTo', v.to, { add: false, label: 'f_mv_to' })}</div>
            <p class="fin-lbl">${esc(T('f_mv_how'))}</p>${chipRow('fin-mv-acc', [['cash', accName('cash')], ['debit', accName('debit')]], v.account, T('f_mv_how'), 'mvacc')}
            <div class="mi-field"><label for="mi-fin-mv-date">${esc(T('f_date'))}</label><input id="mi-fin-mv-date" type="date" data-ff="mvDate" max="${dayShift(1)}" value="${esc(v.date)}"></div>
            <div class="mi-field"><label for="mi-fin-mv-note">${esc(T('f_note'))}</label><input id="mi-fin-mv-note" type="text" data-ff="mvNote" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(v.note)}"></div>
            <p class="mi-muted" style="margin:0">${esc(T('f_mv_hint'))}</p>${v.error ? `<p class="mi-err" role="alert">${esc(v.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${v.busy ? 'disabled' : ''}>${esc(T(v.busy ? 'f_saving' : 'f_mv_save'))}</button></form>`;
    }
    async function submitMove() {
        const v = F.mv; if (!v || v.busy) return;
        const fail = (key) => { v.error = T(key); H.render(); };
        if (offline()) return fail('f_d_offline');
        if (parseAmount(v.amount) === null) return fail('e_AMOUNT');
        if (!validDate(v.date)) return fail('e_DATE');
        if (looksLikeCard(v.note)) return fail('e_CARD_NUMBER');
        v.error = ''; v.busy = true; H.render();
        try {
            await H.api('POST', '/fin/transfers', { uid: v.uid, from: v.from, to: v.to, amount: normAmount(v.amount), account: v.account, date: v.date, note: v.note });
            F.mv = null; H.toast(T('f_mv_saved')); changed(); window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; v.busy = false; v.error = H.errText(e); H.render(); }
        return undefined;
    }
    // ---- el candado (Daniel, 2026-12-30): sin la proyección completa no se opera Finanzas. Se ve bloqueado, no se esconde ----
    const locked = () => !!(PJ && F.status && F.status.consent && F.status.plan && !F.status.plan.ready);
    const LOCK_OPEN = ['card', 'debt', 'tanda']; // lo que es parte de sus ingresos y egresos sí se puede anotar
    const LOCK_SECS = ['ana', 'mov', 'buy'];
    const LOCK_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
    function lockView() {
        const p = F.status.plan;
        const li = (ok, key) => `<li${ok ? ' class="ok"' : ''}><i aria-hidden="true">${ok ? '✓' : ''}</i>${esc(T(key))}</li>`;
        return `<section class="mi-card fin-lock"><span class="fin-lock-ic">${LOCK_IC}</span><h2>${esc(T('fpj_lock_t'))}</h2><p>${esc(T('fpj_lock_b'))}</p><ul>${li(p.hasIn, 'fpj_lock_in')}${li(p.hasOut, 'fpj_lock_out')}${li(false, 'fpj_lock_ok')}</ul><button type="button" class="mi-btn block" data-act="fin-plan-go">${esc(T('fpj_lock_go'))}</button></section>`;
    }
    // al entrar al servicio con el candado puesto se cae directo en la proyección
    function toPlanIfLocked() { if (F.autoPlan && locked() && F.sec === 'ana' && F.page === 'main') Object.assign(F, { sec: 'add', addMode: 'plan' }); }

    // En «Anotar» la fila empieza con «Proyección» (el plan) y sigue con lo que ya pasó. Se recuerda cuál de las dos cosas hizo al último; la primera vez, el plan
    const addModeKey = () => `fin.addmode.${phoneKey()}`;
    const addMode = () => (!PJ ? 'done' : F.addMode || (H.store.get(addModeKey(), '') === 'done' ? 'done' : 'plan'));
    function addView() {
        const editing = !!(F.form && F.form.id);
        if (F.addTab === 'move' && !books().length) F.addTab = 'expense';
        const head = editing ? backRow('fin-add-back', T('back'), T('f_edit_title')) : titleRow(T('f_sec_add'), profBtn());
        if (paused()) return head; // el aviso de arriba ya lo explica
        const mode = editing ? 'done' : addMode();
        if (mode === 'plan' && PJ.formOpen()) return PJ.planView(); // el formulario de la proyección trae su propio «‹ Atrás»
        const tab = editing ? F.form.kind : F.addTab;
        const tabs = [['expense', 'f_kind_exp'], ['income', 'f_kind_inc']].concat(editing ? [] : [['pay', 'f_kind_pay']], !editing && books().length ? [['move', 'f_kind_move']] : [], PJ && !editing ? PJ.tabs() : []);
        const first = PJ && !editing ? `<button type="button" data-act="fin-mode" data-value="plan" aria-pressed="${mode === 'plan'}">${esc(T('fpj_mode_plan'))}</button>` : '';
        const shut = (id) => !editing && locked() && !LOCK_OPEN.includes(id);
        const seg = `<div class="fin-seg n${tabs.length + (first ? 1 : 0)}${first ? ' fpj-seg" data-keepx="kind' : ''}" role="group" aria-label="${esc(T('f_kind_label'))}">${first}${tabs.map(([id, key]) => `<button type="button" data-act="fin-kind" data-value="${id}" aria-pressed="${mode === 'done' && tab === id}"${shut(id) ? ` class="fin-shut" aria-label="${esc(`${T(key)} (${T('fpj_lock_aria')})`)}"` : ''}>${shut(id) ? LOCK_IC : ''}${esc(T(key))}</button>`).join('')}</div>`;
        if (mode === 'plan') return `${head}${pendingBox()}${seg}${PJ.planView()}`;
        if (shut(tab)) return `${head}${seg}${lockView()}`;
        if (PJ && PJ.has(tab)) return `${head}${seg}${PJ.addView(tab)}`;
        if (tab === 'pay') return `${head}${seg}${payList()}`;
        if (tab === 'move') return `${head}${seg}${moveForm()}`;
        const also = !editing && cards().length ? `<div class="fin-also"><button type="button" class="fc-link" data-act="fin-sec" data-value="ana" data-ana="card">${esc(T('f_add_card'))}</button></div>` : '';
        if (tab === 'income' && INC && !editing) return `${head}${pendingBox()}${seg}${INC.view(also)}`;
        if (!F.form) F.form = blankForm(F.addTab === 'income' ? 'income' : 'expense');
        const todo = !editing && tab === 'expense' && H.buy && H.buy() ? H.buy().todoCard() : ''; // «Por completar» (mi-buy.js): lo anotado que aún no tiene sus evidencias
        if (tab === 'expense' && EXP && !editing) return `${head}${pendingBox()}${seg}${EXP.view(todo, also)}`;
        return `${head}${pendingBox()}${seg}${formHtml()}${todo}${also}`;
    }

    // ---- la pantalla chica de un abono: a qué, cuánto y Guardar ----
    function payView() {
        const pay = F.pay; const back = backRow('fin-pay-back', F.sec === 'add' ? T('f_ab_back') : T('back'));
        if (pay.type === 'goal') {
            const goals = dget('goals', 'all'); const g = goals && goals.goals.find((x) => x.id === pay.id);
            if (!g) return back + waiting('goals', 'all');
            const a = F.goalAdd;
            return `${back}<h1>${esc(g.name)}</h1><p class="mi-muted" style="margin:0">${esc(T('f_goal_llevas', { saved: money(g.savedCents), target: money(g.targetCents) }))}</p>${a && !paused() ? `<form class="fin-form" id="mi-fin-goaladd-form" novalidate>${amountBox('mi-fin-goaladd-input', 'gAdd', a.amount)}${a.error ? `<p class="mi-err" role="alert">${esc(a.error)}</p>` : ''}<button type="submit" class="mi-btn block">${esc(T('f_goal_add'))}</button></form>` : ''}`;
        }
        const cur = F.item; const d = cur && cur.data;
        if (!d) return `${back}${cur && cur.err ? `<p class="mi-err" role="alert">${esc(cur.err)}</p><button type="button" class="mi-btn block" data-act="fin-item-retry">${esc(T('retry'))}</button>` : `<div class="fin-wait"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}`;
        const it = d.item; const inv = it.kind === 'invest';
        const line = inv ? T('f_d_worth', { amount: money(it.valueCents) }) : it.closed ? T(it.kind === 'loan_out' ? 'f_d_tag_collected' : 'f_d_tag_paid') : T(it.kind === 'loan_out' ? 'f_d_left_out' : 'f_d_left', { amount: money(it.remainingCents) });
        const head = `${back}<h1>${esc(it.name)}</h1><p class="mi-muted" style="margin:0">${esc(line)}</p>`;
        if (paused() || (it.closed && !inv)) return head;
        const ev = cur.ev;
        const choose = inv ? `<div class="fin-seg" role="group" aria-label="${esc(T('f_kind_label'))}">${[['add', 'f_d_do_add'], ['withdraw', 'f_d_do_withdraw']].map(([r, k]) => `<button type="button" data-act="fin-ev-open" data-value="${r}" aria-pressed="${!!ev && ev.role === r}">${esc(T(k))}</button>`).join('')}<button type="button" data-act="fin-val-open" aria-pressed="${!!cur.val}">${esc(T('f_d_do_value'))}</button></div>` : '';
        if (cur.val) return `${head}${choose}<form class="fin-form" id="mi-fin-val-form" novalidate><p class="fin-lbl">${esc(T('f_d_val_label'))}</p>${amountBox('mi-fin-val-input', 'vValue', cur.val.value)}<p class="mi-muted" style="margin:0">${esc(T('f_d_val_hint'))}</p>${cur.val.error ? `<p class="mi-err" role="alert">${esc(cur.val.error)}</p>` : ''}<button type="submit" class="mi-btn block" ${cur.val.busy ? 'disabled' : ''}>${esc(T('f_d_val_save'))}</button></form>`;
        if (!ev) return head + choose;
        const out = outRole(ev.role);
        const accounts = chipRow('fin-eacc', ACCOUNTS.map((a) => [a, accName(a)]), ev.account, T(out ? 'f_d_ev_acc_out' : 'f_d_ev_acc_in'), 'eacc');
        return `${head}${choose}<form class="fin-form" id="mi-fin-ev-form" novalidate>${amountBox('mi-fin-ev-amount', 'eAmount', ev.amount)}
            <p class="fin-lbl">${esc(T(out ? 'f_d_ev_acc_out' : 'f_d_ev_acc_in'))}</p>${accounts}
            <div class="mi-field"><label for="mi-fin-ev-date">${esc(T('f_d_ev_date'))}</label><input id="mi-fin-ev-date" type="date" data-ff="eDate" max="${dayShift(1)}" value="${esc(ev.date)}"></div>
            <div class="mi-field"><label for="mi-fin-ev-note">${esc(T('f_d_ev_note'))}</label><input id="mi-fin-ev-note" type="text" data-ff="eNote" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(ev.note)}"></div>
            <p class="mi-muted" style="margin:0">${esc(T(out ? 'f_d_ev_hint_out' : 'f_d_ev_hint_in'))}</p>${ev.error ? `<p class="mi-err" role="alert">${esc(ev.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${ev.busy ? 'disabled' : ''}>${esc(T(ev.busy ? 'f_saving' : 'f_d_ev_save'))}</button></form>`;
    }

    // ============ MI PERFIL · FINANZAS: lo que se llena una vez ============
    const capsOf = (sum) => Object.fromEntries((sum.categories || []).filter((x) => x.budgetCents > 0).map((x) => [x.category, x.budgetCents]));
    const countSub = (n, one, many, none) => (n === 0 ? T(none) : n === 1 ? T(one) : T(many, { n }));
    function pfList() {
        const sum = dget('now', curMonth()); const goals = dget('goals', 'all'); const items = dget('items', 'all'); const mine = dget('start', '0');
        const caps = sum ? Object.values(capsOf(sum)) : [];
        const count = (part) => (items ? countSub(items.items.filter((it) => PART_KINDS[part].includes(it.kind)).length, 'f_pf_rec1', 'f_pf_recn', 'f_pf_rec0') : '…');
        const subs = {
            start: !mine ? '…' : mine.set ? T('f_pf_start_sub', { cash: money(mine.cash.balanceCents), debit: money(mine.debit.balanceCents) }) : T('f_pf_start_none'),   // los saldos de su libro Personal
            bud: !sum ? '…' : caps.length ? T(caps.length === 1 ? 'f_pf_bud_sub1' : 'f_pf_bud_sub', { amount: money(sum.budgetTotalCents), n: caps.length }) : T('f_pf_bud_none'),
            met: goals ? countSub(goals.goals.length, 'f_pf_met1', 'f_pf_metn', 'f_pf_met0') : '…',
            debt: count('debt'), owed: count('owed'), inv: count('inv'), data: T('f_pf_data_sub'),
            split: !sum || !sum.split ? '…' : SPLIT_KEYS.map((k) => sum.split[k]).join(' · '),
            cards: !cards().length ? T('fcd_pf_sub0') : cards().length === 1 ? T('fcd_pf_sub1') : T('fcd_pf_sub', { n: cards().length }),
            books: books().length ? T('f_pf_books_sub', { n: books().length }) : T('f_pf_books_sub0'),
        };
        const titles = { books: T('f_pf_books'), start: T('f_pf_start'), cards: T('fcd_mine'), met: T('f_goal_title'), debt: T('f_d_owe'), owed: T('f_d_owed'), inv: T('f_ab_inv'), data: T('f_mydata_title') };
        const rows = PARTS.map((id) => `<button type="button" class="mi-wr" data-act="fin-pf" data-value="${id}"><i class="mi-wi" aria-hidden="true">${PF_ICON[id]}</i><span class="mi-wt"><b>${esc(titles[id])}</b><small>${esc(subs[id])}</small></span><i class="mi-chv" aria-hidden="true">${IC.chev}</i></button>`).join('');
        return `${backRow('fin-pf-back', T('back'))}<h1 class="fin-h">${esc(T('f_pf_title'))}</h1><div class="mi-wl">${rows}</div><p class="mi-muted" style="margin:0">${esc(T('f_pf_note'))}</p>`;
    }
    // «Con cuánto empiezo» (2026-12-27): escribe lo que tiene HOY en efectivo y débito; el servidor calcula con cuánto empezó, así los saldos cuadran
    const startBookNow = () => (hasBook(F.startBook) ? F.startBook : 0);
    function startView() {
        const book = startBookNow(); const d = dget('start', String(book));
        const head = `${backRow('fin-pf-back', T('back'), T('f_pf_start'))}<p class="mi-muted" style="margin:0">${esc(T('f_start_intro'))}</p>${books().length ? bookSelect('stBook', book, { add: false, label: 'f_d_book' }) : ''}`;
        if (!d) return head + waiting('start', String(book));
        if (!F.start) F.start = { cash: '', debit: '', error: '', busy: false };
        const field = (account) => `<div class="mi-field"><label for="mi-fin-start-${account}">${esc(T(`f_start_${account}`))}</label><input id="mi-fin-start-${account}" type="text" inputmode="decimal" data-money data-ff="start" data-cat="${account}" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(F.start[account])}" ${paused() ? 'disabled' : ''}><span class="mi-muted">${esc(T('f_start_have', { amount: money(d[account].balanceCents) }))}</span></div>`;
        return `${head}<form class="fin-form" id="mi-fin-start-form" novalidate><section class="mi-card">${field('cash')}${field('debit')}</section><p class="mi-muted" style="margin:0">${esc(T('f_start_again'))}</p>${F.start.error ? `<p class="mi-err" role="alert">${esc(F.start.error)}</p>` : ''}${paused() ? '' : `<button type="submit" class="mi-btn block" ${F.start.busy ? 'disabled' : ''}>${esc(T(F.start.busy ? 'f_saving' : 'f_save'))}</button>`}</form>`;
    }
    async function submitStart() {
        const s = F.start; if (!s || s.busy) return;
        const fail = (key) => { s.error = T(key); H.render(); };
        if (offline()) return fail('f_d_offline');
        const zero = (t) => /^\$?\s*0+([.,]0{1,2})?$/.test(t);
        const body = { book: startBookNow(), today: localDate() };
        for (const account of ['cash', 'debit']) {
            const text = s[account].trim(); if (!text) continue;
            if (!zero(text) && parseAmount(text) === null) return fail('e_AMOUNT');
            body[account] = zero(text) ? '0' : normAmount(text);
        }
        if (body.cash === undefined && body.debit === undefined) return fail('f_start_need');
        s.error = ''; s.busy = true; H.render();
        try {
            await H.api('PUT', '/fin/opening', body);
            F.start = null; F.setup = null; H.toast(T('f_start_saved')); leavePart(); invalidate(); delete F.data.now; delete F.data.sum; delete F.data.start; H.render(); window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; s.busy = false; s.error = H.errText(e); H.render(); }
        return undefined;
    }
    const budTotal = () => EXPENSE.reduce((a, c) => a + (parseAmount(F.bud && F.bud.vals[c]) || 0), 0);
    function budView() {
        const sum = dget('now', curMonth());
        if (!F.bud && sum) { const caps = capsOf(sum); F.bud = { vals: Object.fromEntries(EXPENSE.map((c) => [c, caps[c] ? shortText(caps[c]) : ''])), error: '', busy: false }; }
        const head = backRow('fin-pf-back', T('back'), T('f_pf_bud'));
        if (!F.bud) return head + waiting('now', curMonth());
        const fields = BUDGET_ORDER.map((c) => `<label class="fin-field" for="mi-fin-bud-${c}"><span>${esc(catName(c))}</span><input id="mi-fin-bud-${c}" type="text" inputmode="decimal" data-money data-ff="bud" data-cat="${c}" autocomplete="off" maxlength="20" placeholder="${esc(T('f_bud_nocap'))}" value="${esc(F.bud.vals[c])}" ${paused() ? 'disabled' : ''}></label>`).join('');
        return `${head}<form class="fin-form" id="mi-fin-bud-form" novalidate><section class="mi-card"><div class="fc-hero"><small>${esc(T('f_bud_total'))}</small><div class="fc-big" id="mi-fin-bud-total">${esc(money(budTotal()))}</div></div></section>
            <section class="mi-card fin-fields">${fields}</section><p class="mi-muted" style="margin:0">${esc(T('f_bud_hint'))}</p>${F.bud.error ? `<p class="mi-err" role="alert">${esc(F.bud.error)}</p>` : ''}${paused() ? '' : `<button type="submit" class="mi-btn block" ${F.bud.busy ? 'disabled' : ''}>${esc(T(F.bud.busy ? 'f_saving' : 'f_save'))}</button>`}</form>`;
    }
    // «Mi reparto» (2026-12-26): de lo que gana, cuánto va a necesidades, gustos, ahorro e inversión o deudas; con eso «Por comprar» dice cuánto queda de cada cosa
    const splitSum = () => SPLIT_KEYS.reduce((n, k) => n + (Number(F.split && F.split.vals[k]) || 0), 0);
    function splitView() {
        const sum = dget('now', curMonth());
        if (!F.split && sum && sum.split) F.split = { vals: Object.fromEntries(SPLIT_KEYS.map((k) => [k, String(sum.split[k])])), names: Object.fromEntries(SPLIT_KEYS.map((k) => [k, (sum.split.names && sum.split.names[k]) || ''])), namesOpen: false, income: sum.split.incomeCents ? shortText(sum.split.incomeCents) : '', error: '', busy: false };
        const head = backRow('fin-pf-back', T('back'), T('f_pf_split'));
        if (!F.split) return head + waiting('now', curMonth());
        const fields = SPLIT_KEYS.map((k) => `<label class="fin-field" for="mi-fin-split-${k}"><span>${esc(F.split.names[k].trim() || T(`f_split_${k}`))} %</span><input id="mi-fin-split-${k}" type="text" inputmode="numeric" data-ff="split" data-cat="${k}" autocomplete="off" maxlength="3" value="${esc(F.split.vals[k])}" ${paused() ? 'disabled' : ''}></label>`).join('');
        const names = F.split.namesOpen ? `<section class="mi-card">${SPLIT_KEYS.map((k) => `<div class="mi-field"><label for="mi-fin-sn-${k}">${esc(T('f_split_name_l', { n: T(`f_split_${k}`) }))}</label><input id="mi-fin-sn-${k}" type="text" data-ff="splitName" data-cat="${k}" maxlength="20" autocomplete="off" placeholder="${esc(T(`f_split_${k}`))}" value="${esc(F.split.names[k])}" ${paused() ? 'disabled' : ''}></div>`).join('')}</section>` : '';
        const namesBtn = `<button type="button" class="fc-link" data-act="fin-split-names" aria-expanded="${F.split.namesOpen}">${esc(T('f_split_names_btn'))}</button>`;
        return `${head}<form class="fin-form" id="mi-fin-split-form" novalidate><p class="mi-muted" style="margin:0">${esc(T('f_split_intro'))}</p><section class="mi-card fin-fields">${fields}</section>${namesBtn}${names}<p class="mi-muted" style="margin:0" id="mi-fin-split-total">${esc(T('f_split_sum', { n: splitSum() }))}</p>
            <div class="mi-field"><label for="mi-fin-split-income">${esc(T('f_split_income'))}</label><input id="mi-fin-split-income" type="text" inputmode="decimal" data-money data-ff="splitIncome" autocomplete="off" maxlength="20" value="${esc(F.split.income)}" ${paused() ? 'disabled' : ''}></div><p class="mi-muted" style="margin:0">${esc(T('f_split_income_hint'))}</p>${F.split.error ? `<p class="mi-err" role="alert">${esc(F.split.error)}</p>` : ''}${paused() ? '' : `<button type="submit" class="mi-btn block" ${F.split.busy ? 'disabled' : ''}>${esc(T(F.split.busy ? 'f_saving' : 'f_save'))}</button>`}</form>`;
    }
    async function submitSplit() {
        const s = F.split; if (!s || s.busy) return;
        if (splitSum() !== 100) { s.error = T('e_SPLIT'); H.render(); return; }
        if (s.income.trim() && parseAmount(s.income) === null) { s.error = T('e_AMOUNT'); H.render(); return; }
        if (SPLIT_KEYS.some((k) => looksLikeCard(s.names[k]))) { s.error = T('e_CARD_NUMBER'); H.render(); return; }
        s.error = ''; s.busy = true; H.render();
        try {
            await H.api('PUT', '/fin/split', { ...Object.fromEntries(SPLIT_KEYS.map((k) => [k, Number(s.vals[k]) || 0])), income: s.income.trim() ? normAmount(s.income) : '', names: Object.fromEntries(SPLIT_KEYS.map((k) => [k, s.names[k].trim()])) });
            F.split = null; H.toast(T('f_split_saved')); leavePart(); invalidate(); delete F.data.now; delete F.data.sum; H.render(); window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; s.busy = false; s.error = H.errText(e); H.render(); }
    }
    function metView() {
        const goals = dget('goals', 'all'); const head = backRow('fin-pf-back', T('back'), T('f_goal_title'));
        if (!goals || !CH) return head + waiting('goals', 'all');
        const c = chartCtx();
        const list = goals.goals.map((g) => CH.goalRow(g, c, `<div class="fin-acts">${paused() || g.savedCents >= g.targetCents ? '' : `<button type="button" data-act="fin-pay" data-type="goal" data-id="${g.id}">${esc(T('f_goal_go'))}</button>`}<button type="button" class="danger" data-act="fin-goal-del-ask" data-id="${g.id}">${esc(T('f_del'))}</button></div>`)).join('');
        const g = F.goalNew;
        const form = g ? `<form class="mi-card" id="mi-fin-goal-form" novalidate><h3>${esc(T('f_goal_new'))}</h3><div class="mi-field"><label for="mi-fin-g-name">${esc(T('f_goal_name'))}</label><input id="mi-fin-g-name" type="text" data-ff="gName" maxlength="${GOAL_NAME_MAX}" autocomplete="off" value="${esc(g.name)}"></div>
            <div class="mi-field"><label for="mi-fin-g-target">${esc(T('f_goal_target'))}</label><input id="mi-fin-g-target" type="text" inputmode="decimal" data-money data-ff="gTarget" maxlength="20" autocomplete="off" value="${esc(g.target)}"></div>
            <div class="mi-field"><label for="mi-fin-g-saved">${esc(T('f_goal_saved'))}</label><input id="mi-fin-g-saved" type="text" inputmode="decimal" data-money data-ff="gSaved" maxlength="20" autocomplete="off" value="${esc(g.saved)}"></div>
            ${g.error ? `<p class="mi-err" role="alert">${esc(g.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn">${esc(T('f_goal_create'))}</button><button type="button" class="mi-btn ghost" data-act="fin-goal-cancel">${esc(T('cancel'))}</button></div></form>` : (paused() ? '' : `<button type="button" class="mi-btn block" data-act="fin-goal-new">${esc(T('f_goal_new'))}</button>`);
        return `${head}<section class="mi-card">${list || `<p class="mi-muted" style="margin:0">${esc(T('f_goal_empty'))}</p>`}</section>${form}`;
    }
    // ---- deudas, inversiones y préstamos (Daniel, 2026-12-15) ----
    // Cuatro tipos de registro: deuda, inversión, préstamo adquirido (me prestaron) y préstamo ofrecido (yo presté). Crear el registro NO toca Movimientos; un abono, cobro, aporte o retiro SÍ se anota también ahí (el servidor lo crea y lo liga).
    // Estas escrituras necesitan conexión (no entran a la cola sin internet). Lo pagado, cobrado y el valor siempre vienen calculados del servidor.
    const rangeDateOk = (text, max) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && text >= '1990-01-01' && text <= max; };
    const partOfKind = (kind) => (kind === 'invest' ? 'inv' : kind === 'loan_out' ? 'owed' : 'debt');
    function itemRow(it) {
        const inv = it.kind === 'invest'; const overdue = !it.closed && it.due && it.due < localDate();
        const doneKey = inv ? 'f_d_tag_closed' : (it.kind === 'loan_out' ? 'f_d_tag_collected' : 'f_d_tag_paid');
        const tags = `${it.closed ? `<em class="fin-tag in">${esc(T(doneKey))}</em>` : ''}${overdue ? `<em class="fin-tag bad">${esc(T('f_d_tag_overdue'))}</em>` : ''}`;
        const sub = [it.book ? bookName(it.book) : '', it.who, inv ? T('f_d_invested_of', { amount: money(it.investedCents) }) : T('f_d_of', { amount: money(it.amountCents) }), !it.closed && it.due ? T('f_d_due', { date: dateLabel(it.due) }) : ''].filter(Boolean).join(' · ');
        const right = inv ? (it.closed ? money(it.withdrawnCents) : money(it.valueCents)) : (it.closed ? money(it.amountCents) : money(it.remainingCents));
        const progress = inv ? '' : bar(it.amountCents ? it.settledCents / it.amountCents * 100 : 0);
        return `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(it.name)}</b><span>${tags}${esc(sub)}</span></div><span class="fin-amt">${esc(right)}</span></div>${progress}<div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="fin-item-open" data-id="${it.id}">${esc(T('open'))}</button></div></article>`;
    }
    const TITLE_OF = { debt: 'f_d_owe', owed: 'f_d_owed', inv: 'f_ab_inv' };
    const KIND_HEAD = { debt: ['f_d_debts', 'f_d_debts_sub'], loan_in: ['f_d_loan_in', ''], loan_out: ['f_d_loan_out', ''], invest: ['f_ab_inv', 'f_d_invs_sub'] };
    function itemsView(part) {
        const data = dget('items', 'all'); const head = backRow('fin-pf-back', T('back'), T(TITLE_OF[part]));
        if (!data) return head + waiting('items', 'all');
        const block = (kind) => {
            const list = data.items.filter((it) => it.kind === kind); const [title, sub] = KIND_HEAD[kind];
            return `<section class="mi-card"><h2>${esc(T(title))}</h2>${sub ? `<p class="mi-muted" style="margin:0">${esc(T(sub))}</p>` : ''}${list.length ? list.map(itemRow).join('') : `<p class="mi-muted" style="margin:0">${esc(T(`f_d_empty_${kind}`))}</p>`}${paused() ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-item-new" data-value="${kind}">${esc(T(`f_d_add_${kind}`))}</button>`}</section>`;
        };
        return head + PART_KINDS[part].map(block).join('');
    }
    function dataView() {
        const data = dget('items', 'all');
        return `${backRow('fin-pf-back', T('back'), T('f_mydata_title'))}<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('f_data_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="fin-download">${esc(T('f_download'))}</button><button type="button" class="mi-btn ghost block" data-act="fin-download-plan">${esc(T('f_download_plan'))}</button>${data && data.items.length ? `<button type="button" class="mi-btn ghost block" data-act="fin-download-items">${esc(T('f_d_download'))}</button>` : ''}<button type="button" class="mi-btn danger block" data-act="fin-data-ask">${esc(T('f_del_data'))}</button></section>`;
    }
    // ---- «Mis libros»: Personal siempre está; los demás se agregan, se cambian o se borran aquí ----
    function booksView() {
        const got = dget('books', 'all'); if (got && got.books && F.status) F.status.books = got.books;
        const countText = (n) => countSub(n, 'f_b_count1', 'f_b_countn', 'f_b_count0');
        const row = (title, sub, acts) => `<div class="fin-li"><div><b>${esc(title)}</b><small>${esc(sub)}</small>${acts ? `<div class="fin-acts">${acts}</div>` : ''}</div></div>`;
        const list = row(T('f_b_me'), T('f_b_me_sub')) + books().map((b) => row(b.name, `${T(`f_bk_${b.kind}`)} · ${countText(b.count)}`,
            paused() ? '' : `<button type="button" data-act="fin-book-edit" data-id="${b.id}">${esc(T('f_edit'))}</button><button type="button" class="danger" data-act="fin-book-del-ask" data-id="${b.id}">${esc(T('f_del'))}</button>`)).join('');
        const g = F.bookForm;
        const form = g ? `<form class="mi-card" id="mi-fin-book-form" novalidate><h3>${esc(T(g.id ? 'f_b_edit_t' : 'f_b_new_t'))}</h3><div class="mi-field"><label for="mi-fin-bk-name">${esc(T('f_b_name'))}</label><input id="mi-fin-bk-name" type="text" data-ff="bkName" maxlength="${BOOK_NAME_MAX}" autocomplete="off" value="${esc(g.name)}"><span class="mi-muted">${esc(T('f_b_name_hint'))}</span></div>
            <p class="fin-lbl">${esc(T('f_b_kind_l'))}</p>${chipRow('fin-book-kind', BOOK_KINDS.map((k) => [k, T(`f_bk_${k}`)]), g.kind, T('f_b_kind_l'), 'bkind')}${g.error ? `<p class="mi-err" role="alert">${esc(g.error)}</p>` : ''}
            <div class="mi-actions"><button type="submit" class="mi-btn" ${g.busy ? 'disabled' : ''}>${esc(T(g.busy ? 'f_saving' : 'f_b_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-book-cancel">${esc(T('cancel'))}</button></div></form>` : (paused() ? '' : `<button type="button" class="mi-btn fin-mid" data-act="fin-book-new">${esc(T('f_b_new'))}</button>`);
        return `${backRow('fin-pf-back', T('back'), T('f_pf_books'))}<p class="mi-muted" style="margin:0">${esc(T('f_books_intro'))}</p><section class="mi-card">${list}</section>${form}`;
    }
    async function submitBook() {
        const g = F.bookForm; if (!g || g.busy) return;
        const fail = (key) => { g.error = T(key); H.render(); };
        const name = g.name.trim();
        if (offline()) return fail('f_d_offline');
        if (!name || Array.from(name).length > BOOK_NAME_MAX) return fail('e_BOOK_NAME');
        if (looksLikeCard(name)) return fail('e_CARD_NUMBER');
        g.error = ''; g.busy = true; H.render();
        try {
            const out = await H.api(g.id ? 'PUT' : 'POST', g.id ? `/fin/books/${encodeURIComponent(g.id)}` : '/fin/books', { name, kind: g.kind });
            F.status.books = out.books; cacheStatus(F.status); delete F.data.books;
            const after = g.id ? '' : F.bookAfter; F.bookForm = null; F.bookAfter = '';
            // si venía de anotar o de mirar, regresa ahí con el libro nuevo ya elegido
            if (after === 'form') { F.lastBook = out.id; if (F.form) Object.assign(F.form, F.form.sheet ? { book: out.id, category: '', src: '', plan: null, shown: {} } : { book: out.id, category: firstCat(F.form.kind, out.id) }); }
            if (after === 'view') F.book = out.id;
            H.toast(T('f_b_saved')); invalidate();
            if (after && F.direct) leaveProfile(); else H.render();
            if (after === 'form' && F.form && F.form.sheet) { S.modal = { type: F.form.kind === 'income' ? 'fin-inc-new' : 'fin-exp-new' }; H.render(); }
            window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; g.busy = false; g.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function deleteBook(id) {
        S.modal = null;
        try {
            const out = await H.api('DELETE', `/fin/books/${encodeURIComponent(id)}`);
            F.status.books = out.books; cacheStatus(F.status); delete F.data.books;
            if (F.book === id) F.book = 'all';
            if (F.lastBook === id) F.lastBook = 0;
            if (F.form && F.form.book === id) F.form = null;
            if (F.bookForm && F.bookForm.id === id) F.bookForm = null;
            F.mv = null; H.toast(T('f_b_deleted'));
        } catch (e) { if (bad(e)) return; }
        changed();
    }
    const profView = () => (!F.part ? pfList() : F.part === 'books' ? booksView() : F.part === 'start' ? startView() : F.part === 'bud' ? budView() : F.part === 'split' ? splitView() : F.part === 'cards' ? cardsPart() : F.part === 'met' ? metView() : F.part === 'data' ? dataView() : itemsView(F.part));

    function mainView() {
        const st = F.status; const prov = st && st.provider ? st.provider.name : '';
        // La barra de arriba ya dice «Finanzas personales» (Daniel, 2026-12-22: no repetir el nombre debajo): aquí cada parte pone su propio título
        const pill = prov ? `<span class="fin-pill">${esc(T('f_offered_by', { name: prov }))}</span>` : '';
        const up = S.view === PF_VIEW ? backRow('fin-pf-back', T('back')) : '';
        if (!st) return `<main class="mi-main">${up}<h1 class="mi-sr">${esc(T('f_title'))}</h1>${F.error ? `<p class="mi-err" role="alert">${esc(F.error)}</p><button type="button" class="mi-btn block" data-act="fin-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const banner = st.paused ? `<div class="fin-banner" role="status"><b>${esc(T('f_paused_title'))}</b> ${esc(T('f_paused_body', { n: st.daysLeft == null ? KEEP_DAYS : st.daysLeft }))}</div>` : '';
        const off = offline() ? `<p class="mi-note" role="status">${esc(T('f_offline'))}</p>` : '';
        if (!st.consent) return `<main class="mi-main">${up}<h1 class="mi-sr">${esc(T('f_title'))}</h1>${pill}${banner}${off}${consentView()}</main>`;
        const shut = locked() && LOCK_SECS.includes(F.sec);
        const buy = !shut && F.sec === 'buy' && H.buy ? H.buy() : null; // «Por comprar» vive en mi-buy.js
        const body = shut ? lockView() : buy ? buy.view() : F.sec === 'add' ? addView() : F.sec === 'mov' ? movView() : F.sec === 'prof' ? profView() : anaView();
        return `<main class="mi-main">${pill}${banner}${off}${F.error ? `<p class="mi-err" role="alert">${esc(F.error)}</p>` : ''}${body}</main>`;
    }

    // ---- la ficha de una deuda, inversión o préstamo (se abre desde Mi perfil) ----
    const outRole = (role) => role === 'pay' || role === 'add';
    async function loadItem(quiet) {
        const cur = F.item; if (!cur) return; const id = cur.id;
        try {
            const out = await H.api('GET', `/fin/items/${encodeURIComponent(id)}`);
            if (!F.item || F.item.id !== id) return;
            F.item.data = out; F.item.err = '';
            // en la pantalla de abonar, el formulario de un préstamo o deuda ya sale puesto
            if (F.page === 'pay' && !F.item.ev && !F.item.val) F.item.ev = blankEvent(firstRole(out.item.kind));
        } catch (e) {
            if (bad(e, true) || !F.item || F.item.id !== id) return;
            if (e.code === 'NOT_FOUND') { F.item = null; F.pay = null; F.page = 'main'; H.toast(T('f_d_gone')); changed(); return; }
            if (!quiet || !F.item.data) F.item.err = H.errText(e);
        }
        if (here() && !S.modal) H.render();
    }
    function itemView() {
        const cur = F.item; const d = cur.data;
        const back = (it) => `<div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="fin-item-back">‹ ${esc(T('back'))}</button>${it ? `<span class="fin-pill">${esc(T(`f_d_kind_${it.kind}`))}</span>` : ''}</div>`;
        if (!d) return `<main class="mi-main">${back(null)}${cur.err ? `<p class="mi-err" role="alert">${esc(cur.err)}</p><button type="button" class="mi-btn block" data-act="fin-item-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const it = d.item; const inv = it.kind === 'invest'; const open = !paused();
        const detail = (label, value) => (value ? rowHtml(label, value, '') : '');
        let numbers;
        if (inv) {
            numbers = `${rowHtml(T('f_d_invested'), '', money(it.investedCents))}${rowHtml(T('f_d_cur_value'), T(it.valueSet ? 'f_d_value_set' : 'f_d_value_calc'), money(it.valueCents))}${it.withdrawnCents ? rowHtml(T('f_d_withdrawn'), '', money(it.withdrawnCents), 'in') : ''}${rowHtml(T(it.gainCents >= 0 ? 'f_d_gain' : 'f_d_loss'), '', money(Math.abs(it.gainCents)), it.gainCents >= 0 ? 'in' : 'bad')}`;
        } else {
            const pct = it.amountCents ? Math.round(it.settledCents / it.amountCents * 100) : 0;
            numbers = `${rowHtml(T(`f_d_amount_${it.kind}`), '', money(it.amountCents))}${rowHtml(T(it.kind === 'loan_out' ? 'f_d_settled_collect' : 'f_d_settled_pay'), '', money(it.settledCents), 'in')}${rowHtml(T('f_d_remaining'), it.closed ? T(it.kind === 'loan_out' ? 'f_d_tag_collected' : 'f_d_tag_paid') : '', money(it.remainingCents))}${bar(pct)}`;
        }
        const goKey = inv ? 'f_d_go_inv' : it.kind === 'loan_out' ? 'f_d_go_collect' : 'f_d_go_pay';
        const actions = `<div class="fin-mov-actions">${it.closed && !inv ? '' : `<button type="button" class="mi-btn small" data-act="fin-pay" data-type="item" data-id="${it.id}">${esc(T(goKey))}</button>`}<button type="button" class="mi-btn small ghost" data-act="fin-item-edit">${esc(T('f_d_edit'))}</button></div>`;
        const summary = `<section class="mi-card">${numbers}${detail(T(`f_d_who_${it.kind}`), it.who)}${detail(T('f_d_start'), dateLabel(it.start))}${detail(T('f_d_move_lbl'), it.move && it.move !== 'none' ? accName(it.move) : '')}${detail(T('f_d_due_lbl'), it.due ? dateLabel(it.due) : '')}${detail(T('f_d_trade_tag'), it.trade ? T(`f_d_trade_v_${it.kind}`) : '')}${detail(T('f_d_note_lbl'), it.note)}${open ? actions : ''}</section>`;
        const hist = d.events.length ? d.events.map((e) => { const out = outRole(e.role); return `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(e.note || T(`f_d_ev_${e.role}`))}</b><span><em class="fin-tag ${out ? '' : 'in'}">${esc(T(`f_d_ev_${e.role}`))}</em>${esc(dayLabel(e.date))} · ${esc(accName(e.account))}</span></div><span class="fin-amt ${out ? '' : 'in'}">${out ? '−' : '+'}${esc(money(e.amountCents))}</span></div><div class="fin-mov-actions"><button type="button" class="mi-btn small danger" data-act="fin-ev-del-ask" data-id="${e.id}">${esc(T('f_d_ev_del'))}</button></div></article>`; }).join('') : `<p class="mi-muted" style="margin:0">${esc(T('f_d_hist_empty'))}</p>`;
        return `<main class="mi-main">${back(it)}<h1>${esc(it.name)}</h1>${summary}<section class="mi-card"><h2>${esc(T('f_d_hist'))}</h2>${hist}</section><button type="button" class="mi-btn danger block" data-act="fin-item-del-ask">${esc(T('f_d_delete'))}</button></main>`;
    }
    const blankItemForm = (kind) => ({ id: null, kind, book: viewBook() === 'all' ? 0 : viewBook(), name: '', who: '', amount: '', start: localDate(), due: '', value: '', note: '', move: '', trade: false, error: '', busy: false });
    const canTrade = (f) => (f.kind === 'debt' || f.kind === 'loan_out') && f.book > 0;
    const MOVE_Q = { loan_in: 'f_d_move_in', loan_out: 'f_d_move_out', invest: 'f_d_move_out' };   // una deuda no mueve dinero
    function startItemEdit(it) {
        F.itemForm = { id: it.id, kind: it.kind, book: it.book || 0, name: it.name, who: it.who, amount: centsText(it.amountCents), start: it.start, due: it.due || '', value: it.kind === 'invest' && it.valueSet ? centsText(it.valueCents) : '', note: it.note, move: it.move || 'none', trade: !!it.trade, error: '', busy: false };
        F.page = 'itemform'; H.render(); window.scrollTo(0, 0);
    }
    function itemFormView() {
        const f = F.itemForm; const kind = f.kind;
        return `<main class="mi-main"><div class="mi-card-title"><h1>${esc(T(f.id ? 'f_d_form_edit' : `f_d_form_${kind}`))}</h1><button type="button" class="mi-btn ghost small" data-act="fin-item-form-back">${esc(T('back'))}</button></div>
            ${itemFormHtml()}</main>`;
    }
    function itemFormHtml() {
        const f = F.itemForm; const kind = f.kind; const inv = kind === 'invest';
        return `<form class="mi-card" id="mi-fin-item-form" novalidate>
                ${books().length ? bookSelect('iBook', f.book, { add: false, label: 'f_d_book' }) : ''}
                <div class="mi-field"><label for="mi-fin-i-name">${esc(T('f_d_name'))}</label><input id="mi-fin-i-name" type="text" data-ff="iName" maxlength="${ITEM_NAME_MAX}" autocomplete="off" value="${esc(f.name)}"><span class="mi-muted">${esc(T('f_d_name_hint'))}</span></div>
                <div class="mi-field"><label for="mi-fin-i-who">${esc(T(`f_d_who_l_${kind}`))}</label><input id="mi-fin-i-who" type="text" data-ff="iWho" maxlength="${ITEM_NAME_MAX}" autocomplete="off" value="${esc(f.who)}"></div>
                <div class="mi-field"><label for="mi-fin-i-amount">${esc(T(`f_d_amount_${kind}`))}</label><input id="mi-fin-i-amount" class="fin-big" type="text" inputmode="decimal" data-money data-ff="iAmount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}"></div>
                ${f.book > 0 && (kind === 'invest' || kind === 'debt') ? `<p class="mi-muted" style="margin:0">${esc(T(`f_d_biz_${kind}`))}</p>` : ''}
                ${canTrade(f) ? `<label class="mi-switch"><strong>${esc(T(`f_d_trade_${kind}`))}<small class="mi-muted" style="display:block;font-weight:400">${esc(T(`f_d_trade_${kind}_hint`))}</small></strong><input type="checkbox" data-ff="iTrade" ${f.trade ? 'checked' : ''}></label>` : ''}
                ${MOVE_Q[kind] && !(canTrade(f) && f.trade) ? `<p class="fin-lbl">${esc(T(MOVE_Q[kind]))}</p>${chipRow('fin-imove', [['cash', accName('cash')], ['debit', accName('debit')], ['none', T('f_d_move_none')]], f.move, T(MOVE_Q[kind]), 'imove')}<p class="mi-muted" style="margin:0">${esc(T('f_d_move_hint'))}</p>` : ''}
                <div class="mi-field"><label for="mi-fin-i-start">${esc(T('f_d_start_l'))}</label><input id="mi-fin-i-start" type="date" data-ff="iStart" min="1990-01-01" max="${dayShift(1)}" value="${esc(f.start)}"></div>
                ${inv ? `<div class="mi-field"><label for="mi-fin-i-value">${esc(T('f_d_value_l'))}</label><input id="mi-fin-i-value" type="text" inputmode="decimal" data-money data-ff="iValue" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.value)}"><span class="mi-muted">${esc(T('f_d_value_form_hint'))}</span></div>` : `<div class="mi-field"><label for="mi-fin-i-due">${esc(T('f_d_due_l'))}</label><input id="mi-fin-i-due" type="date" data-ff="iDue" min="1990-01-01" max="2100-12-31" value="${esc(f.due)}"></div>`}
                <div class="mi-field"><label for="mi-fin-i-note">${esc(T('f_d_note_l'))}</label><input id="mi-fin-i-note" type="text" data-ff="iNote" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('f_d_nocard'))}</span></div>
                <p class="mi-muted" style="margin:0">${esc(T('f_d_form_hint'))}</p>${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'f_d_save'))}</button></form>`;
    }
    async function submitItem() {
        const f = F.itemForm; if (!f || f.busy) return;
        const fail = (key) => { f.error = T(key); H.render(); };
        if (offline()) return fail('f_d_offline');
        const name = f.name.trim(); const who = f.who.trim(); const note = f.note.trim();
        if (!name || Array.from(name).length > ITEM_NAME_MAX) return fail('e_ITEM_NAME');
        if (Array.from(who).length > ITEM_NAME_MAX) return fail('e_ITEM_WHO');
        if (looksLikeCard(name) || looksLikeCard(who) || looksLikeCard(note)) return fail('e_CARD_NUMBER');
        if (parseAmount(f.amount) === null) return fail('e_AMOUNT');
        const trade = canTrade(f) && f.trade;
        if (MOVE_Q[f.kind] && !trade && !f.move) return fail('f_d_move_ask');
        if (!rangeDateOk(f.start, dayShift(1))) return fail('e_ITEM_DATE');
        if (f.kind !== 'invest' && f.due && !rangeDateOk(f.due, '2100-12-31')) return fail('e_ITEM_DUE');
        if (f.kind === 'invest' && f.value.trim() && parseAmount(f.value) === null) return fail('e_AMOUNT');
        if (Array.from(note).length > NOTE_MAX) return fail('e_NOTE');
        const body = { name, who, book: hasBook(f.book) ? f.book : 0, amount: normAmount(f.amount), start: f.start, note, ...(MOVE_Q[f.kind] ? { move: trade ? 'none' : f.move } : {}), ...(f.kind === 'debt' || f.kind === 'loan_out' ? { trade } : {}), ...(f.kind === 'invest' ? { value: f.value.trim() ? normAmount(f.value) : '' } : { due: f.due || '' }) };
        if (!f.id) body.kind = f.kind;
        f.error = ''; f.busy = true; H.render();
        try {
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/items/${encodeURIComponent(f.id)}` : '/fin/items', body);
            F.itemForm = null; H.toast(T(f.id ? 'f_d_updated' : 'f_d_created'));
            if (f.inline) { if (PJ) PJ.saved(f.kind); changed(); return undefined; } // se anotó desde «Anotar»: ahí se queda
            if (f.id && F.item) { F.item.data = out; F.page = 'item'; } else { enterProfile(); F.page = 'main'; F.sec = 'prof'; F.part = partOfKind(f.kind); }
            changed();
        } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }

    // ---- abonar, cobrar, aportar, retirar y abonar a una meta ----
    const firstRole = (kind) => (kind === 'invest' ? 'add' : kind === 'loan_out' ? 'collect' : 'pay'); // la pantalla de abonar ya sale lista
    const blankEvent = (role) => ({ role, uid: newUid(), amount: '', account: 'cash', date: localDate(), note: '', error: '', busy: false });
    function openPay(type, id, from) {
        F.pay = { type, id, from }; F.page = 'pay'; F.goalAdd = type === 'goal' ? { id, amount: '', error: '' } : null;
        if (type === 'item') { F.item = { id, data: from === 'item' && F.item ? F.item.data : null, err: '', ev: null, val: null }; const it = F.item.data && F.item.data.item; if (it) F.item.ev = blankEvent(firstRole(it.kind)); }
        H.render(); window.scrollTo(0, 0);
        if (type === 'item') loadItem(true);
    }
    function closePay() { F.goalAdd = null; const toItem = F.pay && F.pay.from === 'item' && F.item; F.pay = null; if (toItem) { F.item.ev = null; F.item.val = null; F.page = 'item'; } else { F.item = null; F.page = 'main'; } }
    async function submitEvent() {
        const cur = F.item; const ev = cur && cur.ev; if (!ev || ev.busy) return;
        const fail = (key) => { ev.error = T(key); H.render(); };
        if (offline()) return fail('f_d_offline');
        if (parseAmount(ev.amount) === null) return fail('e_AMOUNT');
        if (!validDate(ev.date)) return fail('e_DATE');
        if (Array.from(ev.note).length > NOTE_MAX) return fail('e_NOTE');
        if (looksLikeCard(ev.note)) return fail('e_CARD_NUMBER');
        const id = cur.id;
        ev.error = ''; ev.busy = true; H.render();
        try {
            const out = await H.api('POST', `/fin/items/${encodeURIComponent(id)}/events`, { uid: ev.uid, ...(cur.data && cur.data.item.kind === 'invest' ? { role: ev.role } : {}), amount: normAmount(ev.amount), account: ev.account, date: ev.date, note: ev.note });
            if (F.item && F.item.id === id) { F.item.data = { item: out.item, events: out.events }; if (F.page === 'pay') closePay(); else F.item.ev = null; }
            H.toast(T('f_d_ev_saved')); changed(); window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; ev.busy = false; ev.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitValue() {
        const cur = F.item; const val = cur && cur.val; if (!val || val.busy) return;
        const fail = (key) => { val.error = T(key); H.render(); };
        if (offline()) return fail('f_d_offline');
        const text = val.value.trim();
        if (text && parseAmount(text) === null) return fail('e_AMOUNT');
        const id = cur.id;
        val.error = ''; val.busy = true; H.render();
        try {
            const out = await H.api('PUT', `/fin/items/${encodeURIComponent(id)}`, { value: text ? normAmount(text) : '' });
            if (F.item && F.item.id === id) { F.item.data = out; if (F.page === 'pay') closePay(); else F.item.val = null; }
            H.toast(T('f_d_val_saved')); changed();
        } catch (e) { if (bad(e, true)) return; val.busy = false; val.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function deleteEvent(eid) {
        S.modal = null; const id = F.item && F.item.id; if (!id) { H.render(); return; }
        try { const out = await H.api('DELETE', `/fin/items/${encodeURIComponent(id)}/events/${encodeURIComponent(eid)}`); if (F.item && F.item.id === id) F.item.data = out; H.toast(T('f_d_ev_deleted')); } catch (e) { if (bad(e)) return; }
        changed();
    }
    async function deleteItem() {
        S.modal = null; const id = F.item && F.item.id; if (!id) { H.render(); return; }
        const kind = F.item.data && F.item.data.item && F.item.data.item.kind;
        try { await H.api('DELETE', `/fin/items/${encodeURIComponent(id)}`); H.toast(T('f_d_deleted')); F.item = null; enterProfile(); F.page = 'main'; F.sec = 'prof'; if (kind) F.part = partOfKind(kind); changed(); } catch (e) { if (bad(e)) return; H.render(); }
    }
    async function downloadFile(path, es, en) {
        try {
            const res = await H.rawGet(`${path}?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? en : es;
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('f_downloaded'));
        } catch (e) { if (!bad(e)) { /* ya se avisó */ } }
    }

    function view() { if (F.page === 'item' && F.item) return itemView(); if (F.page === 'itemform' && F.itemForm) return itemFormView(); if (F.page === 'pay' && F.pay) return `<main class="mi-main">${payView()}</main>`; return mainView(); }

    // ---- ventanas ----
    function modal(m) {
        if (PJ && m.type.startsWith('fin-pj')) return PJ.modal(m);
        if (INC && m.type.startsWith('fin-inc')) return INC.modal(m);
        if (EXP && m.type.startsWith('fin-exp')) return EXP.modal(m);
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        if (m.type === 'fin-bookdel') return shell(`<h2>${esc(T('f_b_del_ask', { name: m.name }))}</h2><p class="mi-muted" style="margin:0">${esc(m.n ? T('f_b_del_body', { n: m.n }) : T('f_b_del_empty'))}${m.i ? ` ${esc(T('f_b_del_items', { n: m.i }))}` : ''}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-book-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-carddel') return shell(`<h2>${esc(T('fcd_del_ask', { n: m.name }))}</h2><p class="mi-muted" style="margin:0">${esc(T('fcd_del_body'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-card-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-del') return shell(`<h2>${esc(T(m.cardPay ? 'f_cardpay_del_ask' : m.pair ? 'f_mv_del_ask' : 'f_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-goaldel') return shell(`<h2>${esc(T('f_goal_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-goal-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-logout') return shell(`<h2>${esc(T('f_logout_title', { n: m.n }))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_logout_body'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('f_logout_cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-logout-do">${esc(T('f_logout_yes'))}</button></div>`);
        if (m.type === 'fin-queue') return shell(`<h2>${esc(T('f_pending_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-queue-discard-do">${esc(T('f_pending_discard'))}</button></div>`);
        if (m.type === 'fin-ticket') return shell(`<h2>${esc(T('f_ticket_title'))}</h2><div class="fin-ticket">${m.image ? `<img src="${esc(m.image)}" alt="${esc(T('f_ticket_title'))}">` : `<div class="mi-loading"><div class="mi-spin" role="status"></div></div>`}</div>${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('close'))}</button>${paused() ? '' : `<button type="button" class="mi-btn danger" data-act="fin-ticket-del" data-id="${esc(m.id)}">${esc(T('f_ticket_remove'))}</button>`}</div>`);
        if (m.type === 'fin-evdel') return shell(`<h2>${esc(T('f_d_ev_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-ev-del-do" data-id="${esc(m.id)}">${esc(T('f_d_ev_del_yes'))}</button></div>`);
        if (m.type === 'fin-itemdel') return shell(`<h2>${esc(T('f_d_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-item-del-do">${esc(T('f_d_del_yes'))}</button></div>`);
        if (m.type === 'fin-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-fin-data-form" role="dialog" aria-modal="true"><h2>${esc(T('f_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_del_data_ask'))}</p><div class="mi-field"><label for="mi-fin-data-pin">${esc(T('fPin'))}</label><input id="mi-fin-data-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-fin-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="mi-btn danger">${esc(T('f_del_data_btn'))}</button></div></form></div>`;
        return '';
    }

    // ---- registrar / editar un movimiento ----
    function validateForm(f) {
        if (parseAmount(f.amount) === null) return 'e_AMOUNT';
        if (!f.category) return 'e_CATEGORY';
        if (!f.account) return 'e_ACCOUNT';
        if (!validDate(f.date)) return 'e_DATE';
        if (Array.from(f.note).length > NOTE_MAX) return 'e_NOTE';
        if (looksLikeCard(f.note)) return 'e_CARD_NUMBER';
        return '';
    }
    const sameDay = (a, f) => (a.book || 0) === (f.book || 0) && a.kind === f.kind && a.category === f.category && a.date === f.date && parseAmount(a.amount) === parseAmount(f.amount);
    const payloadOf = (f, force) => ({ book: f.book || 0, uid: f.uid, kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, note: f.note, date: f.date, ...(f.account === 'credit' && f.card ? { card: f.card } : {}), ...(f.plan && !f.book ? { plan: f.plan } : {}), ...(force ? { force: true } : {}) });
    // pone el ticket (foto) de un movimiento ya guardado; si falla se avisa pero el movimiento queda
    async function uploadReceipt(id, f) {
        try {
            if (f.receipt) await H.api('PUT', `/fin/receipts/${encodeURIComponent(id)}`, { image: f.receipt });
            else if (f.removeReceipt && f.hadReceipt) await H.api('DELETE', `/fin/receipts/${encodeURIComponent(id)}`);
        } catch (e) { if (!bad(e, true)) H.toast(T('f_photo_failed')); }
    }
    // Guardado uno nuevo, se queda en «Anotar» con la hoja limpia (para anotar el siguiente); uno editado regresa a su día en «Mis movimientos»
    function saved(f, toastKey) {
        if (!f.id) F.lastBook = f.book;
        if (f.sheet) S.modal = null;
        F.form = null; F.panel = ''; H.toast(T(f.sheet && toastKey === 'f_saved' ? 'finc_saved' : toastKey));
        if (f.id) { F.sec = F.editFrom; F.openDays[f.date] = true; F.openMonths[f.date.slice(0, 7)] = true; }
        changed(); window.scrollTo(0, 0);
    }
    async function saveForm(force) {
        const f = F.form; if (!f || f.busy) return;
        const wrong = validateForm(f);
        if (wrong) { f.error = T(wrong); H.render(); return; }
        f.error = ''; f.dup = null;
        if (f.id) {
            if (offline()) { f.error = T('f_edit_offline'); H.render(); return; }
            f.busy = true; H.render();
            try {
                await H.api('PUT', `/fin/movements/${encodeURIComponent(f.id)}`, { book: f.book || 0, kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, note: f.note, date: f.date, card: f.account === 'credit' ? f.card || 0 : 0 });
                await uploadReceipt(f.id, f);
                saved(f, 'f_edited');
            } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
            return;
        }
        // el aviso «¿Es el mismo?» también funciona sin internet: se compara con lo que está pendiente y con el día ya cargado
        if (!force) {
            const day = F.data[`day:${f.date}`];
            const loaded = day && day.value && day.value.movements.find((m) => m.book === f.book && m.kind === f.kind && m.category === f.category && m.amountCents === parseAmount(f.amount));
            if (F.queue.items.some((it) => sameDay(it, f)) || (offline() && loaded)) { f.dup = { amountCents: parseAmount(f.amount), category: f.category }; H.render(); return; }
        }
        if (offline()) { enqueue(f); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/fin/movements', payloadOf(f, force));
            await uploadReceipt(out.movement.id, f);
            saved(f, 'f_saved');
        } catch (e) {
            if (e.code === 'OFFLINE') { f.busy = false; enqueue(f); return; }
            if (bad(e, true)) return;
            f.busy = false;
            if (e.code === 'DUPLICATE_SUSPECT' && e.existing) f.dup = { amountCents: e.existing.amountCents, category: e.existing.category }; else f.error = H.errText(e);
            H.render();
        }
    }
    const pushQueue = (f) => {
        F.lastBook = f.book;
        if (!F.queue.items.some((it) => it.uid === f.uid)) F.queue.items.push({ book: f.book || 0, uid: f.uid, kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, card: f.account === 'credit' ? f.card || 0 : 0, note: f.note, date: f.date, ...(f.plan && !f.book ? { plan: f.plan } : {}), ts: Date.now() });
        saveQueue();
    };
    function enqueue(f) { pushQueue(f); if (f.sheet) S.modal = null; F.form = null; F.panel = ''; H.toast(T('f_saved_offline')); H.render(); window.scrollTo(0, 0); }

    // «Anotar» desde la hoja de Inicio (mi-sheet.js): las MISMAS reglas que el formulario (validación, «¿Es el mismo?», cola sin internet), con la fecha de hoy, sin nota y sin ticket.
    // Devuelve { ok } | { queued } | { dup, uid } | { error } | { gone } (Finanzas ya no está: la página ya regresó a Inicio). El mismo uid en un reintento no duplica.
    async function quickSave(q) {
        const f = { ...blankForm(q.kind === 'income' ? 'income' : 'expense', 0), amount: String(q.amount || '') }; // la hoja de Inicio anota en Personal
        if (q.uid) f.uid = q.uid;
        if ((f.kind === 'income' ? INCOME : EXPENSE).includes(q.category)) f.category = q.category;
        if (ACCOUNTS.includes(q.account)) f.account = q.account;
        if (q.plan) f.plan = q.plan; // «es de tu proyección»: queda ligado a ese día (también sin internet)
        if (q.note) f.note = String(q.note).slice(0, NOTE_MAX);
        if (f.account === 'credit' && q.card) f.card = Number(q.card) || 0;
        const wrong = validateForm(f);
        if (wrong) return { error: T(wrong) };
        loadQueue();
        const same = () => ({ dup: { amountCents: parseAmount(f.amount), category: f.category }, uid: f.uid });
        if (!q.force) {
            const day = F.data[`day:${f.date}`];
            const loaded = day && day.value && day.value.movements.find((m) => !m.book && m.kind === f.kind && m.category === f.category && m.amountCents === parseAmount(f.amount));
            if (F.queue.items.some((it) => sameDay(it, f)) || (offline() && loaded)) return same();
        }
        if (offline()) { pushQueue(f); return { queued: true, uid: f.uid, cents: parseAmount(f.amount) }; }
        try {
            await H.api('POST', '/fin/movements', payloadOf(f, q.force));
            invalidate(); return { ok: true, uid: f.uid, cents: parseAmount(f.amount) };
        } catch (e) {
            if (e.code === 'OFFLINE') { pushQueue(f); return { queued: true, uid: f.uid, cents: parseAmount(f.amount) }; }
            if (bad(e, true)) return { gone: true };
            if (e.code === 'DUPLICATE_SUSPECT' && e.existing) return { dup: { amountCents: e.existing.amountCents, category: e.existing.category }, uid: f.uid };
            return { error: H.errText(e), uid: f.uid };
        }
    }
    // los días de la proyección que ya van en algo por enviar: la hoja de Inicio no los vuelve a ofrecer
    const queuedPlans = () => { loadQueue(); return F.queue.items.filter((x) => x.plan).map((x) => `${x.plan.id}:${x.plan.base}`); };
    // ---- lo que se confirma desde el Inicio (mi-sheet.js): las MISMAS rutas y reglas que las pantallas de Finanzas ----
    // «Sí, ya lo pagué»: un abono como el de «Abonar», con la fecha de hoy y sin nota; solo con internet; el mismo uid en un reintento no duplica. { ok, eventId, cents } | { error } | { gone }
    async function payItem({ id, uid, amount, account }) {
        if (offline()) return { error: T('f_d_offline') };
        const cents = parseAmount(amount); if (cents === null) return { error: T('e_AMOUNT') };
        try {
            const out = await H.api('POST', `/fin/items/${encodeURIComponent(id)}/events`, { uid, amount: normAmount(amount), account: ACCOUNTS.includes(account) ? account : 'cash', date: localDate(), note: '' });
            invalidate();
            return { ok: true, cents, eventId: Math.max(0, ...((out && out.events) || []).map((e) => Number(e.id) || 0)) }; // el recién creado es el de número más alto
        } catch (e) { if (bad(e, true)) return { gone: true }; return { error: H.errText(e) }; }
    }
    // una llamada que cambia algo: { ok } | { error } | { gone }
    async function change(method, url, body) {
        if (offline()) return { error: T('f_d_offline') };
        try { await H.api(method, url, body); invalidate(); return { ok: true }; } catch (e) { if (bad(e, true)) return { gone: true }; return { error: H.errText(e) }; }
    }
    const undoPay = (itemId, eventId) => change('DELETE', `/fin/items/${encodeURIComponent(itemId)}/events/${encodeURIComponent(eventId)}`);
    const validateNext = (month) => change('POST', '/fin/proj/validate', { month, today: localDate() }); // «Sí, queda igual»
    // «Ajustar»: abre Anotar › Proyección ya ajustando ese mes
    function openAdjust(month) { const done = open({ sec: 'add', mode: 'plan' }); if (PJ) { PJ.startAdjust(month); H.render(); } return done; }

    // Lo que la hoja de Inicio necesita para dibujar el mismo «Anotar»: categorías, sus dibujos, las cuentas y los nombres
    const quickKit = { cats: (kind) => (kind === 'income' ? INCOME : EXPENSE).slice(), icon: (c) => CAT_IC[c] || '', accounts: () => ACCOUNTS.slice(), accName: (a) => accName(a), newUid: () => newUid() };
    function quincena(which) {
        const f = F.form; if (!f) return;
        const base = validDate(f.date) ? f.date.slice(0, 7) : curMonth();
        let date = `${base}-${pad2(which === '1' ? 15 : lastDay(base))}`; f.qNote = '';
        if (date > dayShift(1)) { date = localDate(); f.qNote = T('f_q_future'); }
        f.date = date; f.category = 'salary'; f.kind = 'income'; if (!f.note) f.note = T('f_q_note');
        H.render();
    }
    function pickReceipt() {
        const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*'; el.hidden = true;
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) readReceipt(file); });
        document.body.appendChild(el); el.click();
    }
    // la foto se reduce en el aparato (máx. 1600 px, JPEG) y el servidor la revisa otra vez
    function readReceipt(file) {
        if (!/^image\//.test(file.type || '')) { H.toast(T('e_RECEIPT')); return; }
        const fr = new FileReader();
        fr.onload = () => {
            const img = new Image();
            img.onload = () => {
                const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)); const cv = document.createElement('canvas');
                cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
                const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
                if (F.form) { F.form.receipt = cv.toDataURL('image/jpeg', 0.82); F.form.removeReceipt = false; H.render(); }
            };
            img.onerror = () => H.toast(T('e_RECEIPT'));
            img.src = fr.result; // data: (la página no deja blob:)
        };
        fr.onerror = () => H.toast(T('e_RECEIPT'));
        fr.readAsDataURL(file);
    }
    async function deleteMovement(id) {
        S.modal = null;
        try { await H.api('DELETE', `/fin/movements/${encodeURIComponent(id)}`); H.toast(T('f_deleted')); } catch (e) { if (bad(e)) return; }
        changed();
    }
    async function showTicket(id) {
        S.modal = { type: 'fin-ticket', id, image: '', error: '' }; H.render();
        try { const out = await H.api('GET', `/fin/receipts/${encodeURIComponent(id)}`); if (S.modal && S.modal.type === 'fin-ticket') { S.modal.image = out.image; H.render(); } } catch (e) { if (bad(e, true)) return; if (S.modal) { S.modal.error = H.errText(e); H.render(); } }
    }
    async function removeTicket(id) {
        try { await H.api('DELETE', `/fin/receipts/${encodeURIComponent(id)}`); S.modal = null; H.toast(T('f_ticket_removed')); changed(); } catch (e) { if (bad(e, true)) return; if (S.modal) { S.modal.error = H.errText(e); H.render(); } }
    }
    async function submitConsent() {
        const err = document.getElementById('mi-fin-consent-err'); const go = document.getElementById('mi-fin-consent-go');
        if (!F.consentChecked) { err.textContent = T('e_CONSENT'); err.hidden = false; return; }
        go.disabled = true;
        try { const st = await H.api('POST', '/fin/consent', { accept: true }); cacheStatus(st); F.status = st; F.currency = st.currency || 'MXN'; F.autoPlan = true; toPlanIfLocked(); F.autoPlan = false; H.render(); window.scrollTo(0, 0); } catch (e) { go.disabled = false; if (!bad(e, true)) { err.textContent = H.errText(e); err.hidden = false; } }
    }
    // «Mi presupuesto»: todos los topes con un solo «Guardar»
    async function submitBudget() {
        const b = F.bud; if (!b || b.busy) return;
        if (EXPENSE.some((c) => b.vals[c].trim() && parseAmount(b.vals[c]) === null)) { b.error = T('e_AMOUNT'); H.render(); return; }
        const budgets = Object.fromEntries(EXPENSE.map((c) => [c, b.vals[c].trim() ? normAmount(b.vals[c]) : null]));
        b.error = ''; b.busy = true; H.render();
        try {
            await H.api('PUT', '/fin/budgets', { budgets });
            F.setup = Object.values(budgets).some((v) => v !== null); F.bud = null; H.toast(T('f_bud_saved_all')); leavePart(); invalidate(); delete F.data.now; delete F.data.sum; H.render(); window.scrollTo(0, 0);
        } catch (e) { if (bad(e, true)) return; b.busy = false; b.error = H.errText(e); H.render(); }
    }
    async function submitGoal() {
        const g = F.goalNew;
        if (!g.name.trim() || Array.from(g.name).length > GOAL_NAME_MAX) { g.error = T('e_GOAL_NAME'); H.render(); return; }
        if (looksLikeCard(g.name)) { g.error = T('e_CARD_NUMBER'); H.render(); return; }
        if (parseAmount(g.target) === null || (g.saved.trim() && parseAmount(g.saved) === null)) { g.error = T('e_AMOUNT'); H.render(); return; }
        try { await H.api('POST', '/fin/goals', { name: g.name, target: normAmount(g.target), ...(g.saved.trim() ? { saved: normAmount(g.saved) } : {}) }); F.goalNew = null; H.toast(T('f_goal_created')); changed(); } catch (e) { if (bad(e, true)) return; g.error = H.errText(e); H.render(); }
    }
    async function submitGoalAdd() {
        const a = F.goalAdd;
        if (parseAmount(a.amount) === null) { a.error = T('e_AMOUNT'); H.render(); return; }
        try { await H.api('PUT', `/fin/goals/${encodeURIComponent(a.id)}`, { add: normAmount(a.amount) }); closePay(); H.toast(T('f_goal_added')); changed(); window.scrollTo(0, 0); } catch (e) { if (bad(e, true)) return; a.error = H.errText(e); H.render(); }
    }
    async function submitData() {
        const err = document.getElementById('mi-fin-data-err'); err.hidden = true;
        try {
            await H.api('DELETE', '/fin/data', { pin: document.getElementById('mi-fin-data-pin').value });
            const inFin = S.view === 'fin'; const inPf = S.view === PF_VIEW; // se borró desde Finanzas, desde Mi perfil o desde «Yo»
            S.modal = null; purgeLocal(); reset();
            H.toast(T('f_del_data_done'));
            if (inFin) open(); else { if (inPf) H.openMe('me-profile'); else H.render(); H.reloadMe(); } // desde «Yo» no se abre el servicio: solo se vuelve a leer la cuenta para que «Mis datos de Finanzas» desaparezca
        } catch (e) { if (bad(e, true)) return; err.textContent = H.errText(e); err.hidden = false; }
    }

    // ---- moverse ----
    function step(delta) {
        if (F.sec === 'ana' && F.ana === 'cat') { const next = monthShift(F.catMonth, delta); if (next > curMonth() || next < monthShift(curMonth(), -BACK.m)) return; F.catMonth = next; }
        else { const next = F.off + delta; if (next > 0 || next < -BACK[F.range]) return; F.off = next; F.openDays = {}; F.openMonths = {}; }
        H.render();
    }
    function goSec(sec, mode) {
        if (mode) F.addMode = mode;
        if (F.form && (F.form.id || !F.form.amount)) F.form = null; // una edición a medias o una captura sin monto se deja (así «Anotar» toma el libro que está mirando)
        Object.assign(F, { page: 'main', item: null, itemForm: null, pay: null, goalNew: null, goalAdd: null, bud: null, split: null, start: null, part: '', panel: '', direct: false, bookForm: null, bookAfter: '', stock: null, cardForm: null, cardId: 0, cardCut: '', anaMore: false, sec });
        if (sec === 'mov' && (F.range === 'w' || F.range === 'c')) Object.assign(F, { range: 'm', off: 0 }); // «Movimientos» solo tiene quincena, mes y año
        if (sec === 'buy' && H.buy && H.buy()) H.buy().enter();
        if (PJ) PJ.leave(); if (INC) INC.leave(); if (EXP) EXP.leave();
        H.render(); window.scrollTo(0, 0);
    }
    // Entra a «Mi perfil › Finanzas personales» desde donde se esté (el servicio, un enlace de Compras…), recordando a dónde regresar
    function enterProfile() {
        if (S.view === PF_VIEW) return;
        F.from = { view: S.view, tab: S.tab, sec: F.sec === 'prof' ? 'ana' : F.sec };
        Object.assign(S, { view: PF_VIEW, tab: 'me', secOpen: false, modal: null });
        Object.assign(F, { sec: 'prof', part: '', page: 'main', direct: false });
    }
    // A la proyección (Anotar › Proyección), en el paso que se pida ('' = el que le toca), desde donde se esté
    function openPlan(step) {
        if (S.view !== 'fin' && S.view !== PF_VIEW) { open({ sec: 'add', mode: 'plan' }); PJ.setStep(step); H.render(); return; }
        if (S.view === PF_VIEW) { const from = F.from || {}; S.view = 'fin'; S.tab = from.tab && from.tab !== 'me' ? from.tab : 'home'; F.from = null; }
        goSec('add', 'plan'); PJ.setStep(step); H.render();
    }
    function openPart(part) {
        if (PJ && (part === 'proj' || part === 'split')) { openPlan(part === 'split' ? 'split' : ''); return; }
        if (S.view !== PF_VIEW) { enterProfile(); F.direct = true; }
        Object.assign(F, { sec: 'prof', part, page: 'main', bud: null, split: null, start: null, goalNew: null, cardForm: null });
        if (PJ) PJ.leave(); if (INC) INC.leave(); if (EXP) EXP.leave();
        H.render(); window.scrollTo(0, 0);
    }
    // Sale de Mi perfil: a la parte del servicio, a la pestaña o a la lista desde donde se entró
    function leaveProfile() {
        const from = F.from || {};
        Object.assign(F, { from: null, part: '', direct: false, bud: null, split: null, start: null, goalNew: null, bookForm: null, bookAfter: '', cardForm: null });
        if (from.view === 'fin') { S.view = 'fin'; S.tab = from.tab; F.sec = from.sec || 'ana'; H.render(); window.scrollTo(0, 0); return; }
        if (from.tab && from.tab !== 'me') { S.view = from.view || ''; S.tab = from.tab; F.sec = 'ana'; H.render(); window.scrollTo(0, 0); return; }
        H.openMe(from.view === '' ? '' : 'me-profile'); // '' = la pantalla de Cuenta
    }
    // Después de guardar en una parte: si se llegó directo, se regresa a donde se estaba; si no, a la lista
    function leavePart() { if (F.direct) { leaveProfile(); return; } F.part = ''; F.goalNew = null; F.bud = null; F.split = null; F.start = null; F.bookForm = null; F.cardForm = null; }
    // «‹ Atrás»: de una parte a la lista; de la lista (o de una parte abierta directo), a donde se estaba
    function profileBack() {
        if (F.part && !F.direct) { leavePart(); H.render(); window.scrollTo(0, 0); return; }
        leaveProfile();
    }

    // ---- eventos que mi-app.js nos pasa (devuelven true si los atendieron) ----
    // Para la barra de abajo del servicio (mi-svcnav.js): si ya aceptó el aviso y en qué parte está
    const navState = () => ({ ready: !!(F.status && F.status.consent), locked: locked(), main: F.page === 'main', sec: F.sec, tab: F.sec === 'buy' && H.buy && H.buy() && H.buy().inTodo() ? 'add' : F.sec }); // completar un gasto se abre desde «Anotar»: abajo sigue marcado «Anotar»
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        switch (act) {
            case 'fin-open': open(); break;
            case 'fin-plan-go': openPlan(''); break;
            case 'fin-retry': F.error = ''; F.status = null; H.render(); refresh(); break;
            case 'fin-data-retry': delete F.data[v]; H.render(); break;
            case 'fin-sec': goSec(v); if (el.dataset.ana) { F.ana = el.dataset.ana; H.render(); } break;
            case 'fin-stock': openStock(); break;
            case 'fin-stock-cancel': F.stock = null; H.render(); break;
            case 'fin-split-names': if (F.split) { F.split.namesOpen = !F.split.namesOpen; H.render(); } break;
            case 'fin-ana': F.ana = v; F.anaMore = false; F.cardId = 0; F.cardCut = ''; H.render(); break;
            case 'fin-ana-more': F.anaMore = !F.anaMore; H.render(); break;
            case 'fin-split-use': await useSplit(v); break;
            case 'fin-card-open': F.cardId = Number(id); F.cardCut = ''; F.cardUi = blankCardUi(); H.render(); window.scrollTo(0, 0); break;
            case 'fin-card-back': F.cardId = 0; F.cardCut = ''; H.render(); window.scrollTo(0, 0); break;
            case 'fin-card-cut': if (v) { F.cardCut = v; F.cardUi = blankCardUi(); H.render(); } break;
            case 'fin-card-ok': await cardTick(Number(id), v === '1'); break;
            case 'fin-card-missing': cardMissing(Number(v)); break;
            case 'fin-card-payopen': { const d = dget('card', cardKey()); if (!d) break; F.cardUi.pay = { uid: newUid(), amount: d.card.owedCents > 0 ? shortText(d.card.owedCents) : '', account: 'debit', date: localDate(), book: 0, error: '', busy: false }; H.render(); const el2 = document.getElementById('mi-fin-cardpay-form'); if (el2) el2.scrollIntoView({ block: 'nearest' }); break; }
            case 'fin-card-payacc': if (F.cardUi.pay) { F.cardUi.pay.account = v; H.render(); } break;
            case 'fin-card-paycancel': F.cardUi.pay = null; H.render(); break;
            case 'fin-card-add': openCardForm(0); break;
            case 'fin-card-edit': openCardForm(Number(id)); break;
            case 'fin-card-cancel': F.cardForm = null; if (F.direct) leaveProfile(); else H.render(); break;
            case 'fin-card-del-ask': { const c = cards().find((x) => x.id === Number(id)); if (c) { S.modal = { type: 'fin-carddel', id: c.id, name: c.name }; H.render(); } break; }
            case 'fin-card-del-do': await deleteCard(Number(id)); break;
            case 'fin-card-pick': if (F.form) { F.form.card = Number(v); H.render(); } break;
            case 'fin-st': if (F.stTab !== v) { F.stTab = v; H.render(); } break;
            case 'fin-t': if (F.tAcc !== v) { F.tAcc = v; H.render(); } break;
            case 'fin-range': if (F.range !== v) { Object.assign(F, { range: v, off: 0, openDays: {}, openMonths: {} }); H.render(); } break;
            case 'fin-step': step(Number(el.dataset.delta)); break;
            case 'fin-filter': if (F.filter !== v) { F.filter = v; H.render(); } break;
            case 'fin-day': F.openDays[v] = !F.openDays[v]; H.render(); break;
            case 'fin-mopen': F.openMonths[v] = !F.openMonths[v]; H.render(); break;
            case 'fin-trend-table': F.trendTable = !F.trendTable; H.render(); break;
            case 'fin-prof': enterProfile(); Object.assign(F, { part: '', direct: false }); H.render(); window.scrollTo(0, 0); break;
            case 'fin-setup': if (PJ) { open({ sec: 'add', mode: 'plan' }); } else open({ sec: 'prof', part: 'bud' }); break; // «Llenar ahora» del aviso «te falta tu presupuesto»
            case 'fin-start': open({ sec: 'prof', part: 'start' }); break; // «Llenar ahora» del aviso «Con cuánto empiezo»
            case 'fin-cards-go': open(); F.ana = 'card'; H.render(); break; // «Abrir Finanzas» del aviso del pago de la tarjeta
            case 'fin-imove': if (F.itemForm) { Object.assign(F.itemForm, { move: v, error: '' }); H.render(); } break;
            case 'fin-pf': openPart(v); break;
            case 'fin-res-kind': if (RES) RES.setKind(v); H.render(); break;
            case 'fin-cmp': F.cmp = F.cmp.mode === v ? { mode: '', month: '' } : { mode: v, month: '' }; H.render(); break; // tocar otra vez la quita
            case 'fin-res-go': // un renglón del «Resumen»: lleva a su detalle
                if (v === 'start' || v === 'bud') openPart(v);
                else if (v === 'partidas' || v === 'fixed') { if (PJ) openPlan(v === 'fixed' ? 'out' : 'in'); }
                else { F.ana = v === 'proj' && !PJ ? 'have' : v; F.anaMore = false; H.render(); window.scrollTo(0, 0); }
                break;
            case 'fin-pf-back': profileBack(); break;
            case 'fin-mode': F.addMode = v === 'done' ? 'done' : 'plan'; H.store.set(addModeKey(), F.addMode); if (PJ) PJ.tabChanged(); H.render(); window.scrollTo(0, 0); break;
            case 'fin-kind':
                if (F.form && F.form.sheet) F.form = null;
                if (PJ && !(F.form && F.form.id)) { F.addMode = 'done'; H.store.set(addModeKey(), 'done'); }
                F.addTab = v; if (PJ) PJ.tabChanged();
                if ((v === 'expense' && (!EXP || (F.form && F.form.id))) || (v === 'income' && (!INC || (F.form && F.form.id)))) {
                    if (!F.form) F.form = blankForm(v);
                    else if (F.form.kind !== v) Object.assign(F.form, { kind: v, category: firstCat(v, F.form.book), dup: null, error: '', qNote: '' });
                }
                H.render(); break;
            case 'fin-cat': if (F.form) { F.form.category = v; F.form.dup = null; H.render(); } break;
            case 'fin-acc': if (F.form) { F.form.account = v; if (v === 'credit' && !F.form.card && !F.form.id && cards().length === 1) F.form.card = cards()[0].id; H.render(); } break;
            case 'fin-panel': F.panel = F.panel === v ? '' : v; H.render(); if (F.panel === 'note') { const input = document.getElementById('mi-fin-note'); if (input) input.focus(); } break;
            case 'fin-when': if (F.form) { F.form.date = dayShift(Number(v)); F.form.qNote = ''; F.panel = ''; H.render(); } break;
            case 'fin-q': quincena(v); break;
            case 'fin-photo-pick': pickReceipt(); break;
            case 'fin-photo-clear': if (F.form) { F.form.receipt = ''; F.form.removeReceipt = true; H.render(); } break;
            case 'fin-dup-same': if (F.form && F.form.sheet) S.modal = null; F.form = null; H.render(); break;
            case 'fin-dup-other': await saveForm(true); break;
            case 'fin-add-back': F.form = null; F.panel = ''; F.sec = F.editFrom; H.render(); window.scrollTo(0, 0); break;
            case 'fin-edit': {
                const m = Object.keys(F.data).filter((k) => k.startsWith('day:')).reduce((found, k) => found || (F.data[k].value && F.data[k].value.movements.find((x) => String(x.id) === id)), null);
                if (!m) break;
                F.form = Object.assign(blankForm(m.kind, m.book || 0), { id: m.id, uid: m.uid, amount: shortText(m.amountCents), category: m.category, account: m.account, card: m.card || 0, note: m.note, date: m.date, hadReceipt: !!m.hasReceipt });
                F.editFrom = F.sec; F.sec = 'add'; F.panel = ''; H.render(); window.scrollTo(0, 0); break;
            }
            case 'fin-del-ask': { const mv = Object.keys(F.data).filter((k) => k.startsWith('day:') && F.data[k].value).map((k) => F.data[k].value.movements.find((x) => String(x.id) === id)).find(Boolean); S.modal = { type: 'fin-del', id, pair: !!(mv && mv.pair), cardPay: !!(mv && mv.category === 'card_pay') }; H.render(); break; }
            case 'fin-book-new': F.bookForm = blankBook(); F.bookAfter = ''; H.render(); break;
            case 'fin-book-edit': { const b = books().find((x) => x.id === Number(id)); if (b) { F.bookForm = { ...blankBook(), id: b.id, name: b.name, kind: b.kind }; H.render(); } break; }
            case 'fin-book-kind': if (F.bookForm) { F.bookForm.kind = v; H.render(); } break;
            case 'fin-book-cancel': F.bookForm = null; if (F.bookAfter && F.direct) leaveProfile(); else H.render(); break;
            case 'fin-book-del-ask': { const b = books().find((x) => x.id === Number(id)); if (b) { S.modal = { type: 'fin-bookdel', id: b.id, name: b.name, n: b.count, i: b.items }; H.render(); } break; }
            case 'fin-book-del-do': await deleteBook(Number(id)); break;
            case 'fin-mv-acc': if (F.mv) { F.mv.account = v; H.render(); } break;
            case 'fin-del-do': await deleteMovement(id); break;
            case 'fin-ticket': await showTicket(id); break;
            case 'fin-ticket-del': await removeTicket(id); break;
            case 'fin-pay': openPay(el.dataset.type, Number(id), F.page === 'item' ? 'item' : 'list'); break;
            case 'fin-pay-back': closePay(); H.render(); window.scrollTo(0, 0); break;
            case 'fin-eacc': if (F.item && F.item.ev) { F.item.ev.account = v; H.render(); } break;
            case 'fin-goal-new': F.goalNew = { name: '', target: '', saved: '', error: '' }; H.render(); break;
            case 'fin-goal-cancel': F.goalNew = null; H.render(); break;
            case 'fin-goal-del-ask': S.modal = { type: 'fin-goaldel', id }; H.render(); break;
            case 'fin-goal-del-do': S.modal = null; try { await H.api('DELETE', `/fin/goals/${encodeURIComponent(id)}`); H.toast(T('f_goal_deleted')); } catch (e) { if (bad(e)) return; } changed(); break;
            case 'fin-download': await downloadFile('/fin/export', 'mis-movimientos.csv', 'my-movements.csv'); break;
            case 'fin-download-items': await downloadFile('/fin/export-items', 'mis-deudas-e-inversiones.csv', 'my-debts-and-investments.csv'); break;
            case 'fin-download-plan': await downloadFile('/fin/export-plan', 'mi-proyeccion.csv', 'my-projection.csv'); break;
            case 'fin-item-open': F.item = { id: Number(id), data: null, err: '', ev: null, val: null }; F.page = 'item'; H.render(); window.scrollTo(0, 0); loadItem(); break;
            case 'fin-item-retry': if (F.item) { F.item.err = ''; H.render(); loadItem(); } break;
            case 'fin-item-back': F.item = null; F.page = 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'fin-item-new': F.itemForm = blankItemForm(v); F.page = 'itemform'; H.render(); window.scrollTo(0, 0); break;
            case 'fin-item-edit': if (F.item && F.item.data) startItemEdit(F.item.data.item); break;
            case 'fin-item-form-back': { const editing = F.itemForm && F.itemForm.id; F.itemForm = null; F.page = editing && F.item ? 'item' : 'main'; H.render(); break; }
            case 'fin-ev-open': if (F.item) { F.item.ev = blankEvent(v); F.item.val = null; H.render(); } break;
            case 'fin-val-open': if (F.item && F.item.data) { const it = F.item.data.item; F.item.val = { value: it.valueSet ? shortText(it.valueCents) : '', error: '', busy: false }; F.item.ev = null; H.render(); } break;
            case 'fin-ev-del-ask': S.modal = { type: 'fin-evdel', id }; H.render(); break;
            case 'fin-ev-del-do': await deleteEvent(id); break;
            case 'fin-item-del-ask': S.modal = { type: 'fin-itemdel' }; H.render(); break;
            case 'fin-item-del-do': await deleteItem(); break;
            case 'fin-data-ask': S.modal = { type: 'fin-data' }; H.render(); break;
            case 'fin-logout-do': await H.doLogout(); break;
            case 'fin-queue-discard': S.modal = { type: 'fin-queue' }; H.render(); break;
            case 'fin-queue-discard-do': F.queue.items = []; saveQueue(); S.modal = null; H.render(); break;
            case 'fin-failed-discard': F.queue.failed.splice(Number(id), 1); saveQueue(); H.render(); break;
            default: if (INC && act.startsWith('fin-inc')) { INC.click(act, el); break; } if (EXP && act.startsWith('fin-exp')) { EXP.click(act, el); break; } if (PJ) await PJ.click(act, el); break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-fin-form') saveForm(false);
        else if (form.id === 'mi-fin-consent-form') submitConsent();
        else if (form.id === 'mi-fin-bud-form') submitBudget();
        else if (form.id === 'mi-fin-split-form') submitSplit();
        else if (form.id === 'mi-fin-stock-form') submitStock();
        else if (form.id === 'mi-fin-start-form') submitStart();
        else if (form.id === 'mi-fin-card-form') submitCard();
        else if (form.id === 'mi-fin-cardtotal-form') submitCardTotal();
        else if (form.id === 'mi-fin-cardpay-form') submitCardPay();
        else if (form.id === 'mi-fin-goal-form') submitGoal();
        else if (form.id === 'mi-fin-goaladd-form') submitGoalAdd();
        else if (form.id === 'mi-fin-item-form') submitItem();
        else if (form.id === 'mi-fin-ev-form') submitEvent();
        else if (form.id === 'mi-fin-val-form') submitValue();
        else if (form.id === 'mi-fin-data-form') submitData();
        else if (form.id === 'mi-fin-book-form') submitBook();
        else if (form.id === 'mi-fin-mv-form') submitMove();
        else if (form.id === 'mi-fin-inc-form') { if (INC) INC.submit(); }
        else if (form.id === 'mi-fin-exp-form') { if (EXP) EXP.submit(); }
        else if (PJ) PJ.submit(form);
    }
    // Se eligió un libro en un desplegable (o «＋ Agregar libro»)
    function pickBook(ff, v) {
        if (ff === 'cmpMonth') {
            F.cmp = { mode: 'month', month: v };
        } else if (ff === 'bookView') {
            if (v === 'new') { openBooks('view'); return; }
            F.book = v === 'all' ? 'all' : Number(v); F.openDays = {}; F.openMonths = {};
        } else if (ff === 'fbook' && F.form) {
            if (v === 'new') { if (F.form.sheet) S.modal = null; openBooks('form'); return; }
            Object.assign(F.form, { book: Number(v), category: firstCat(F.form.kind, Number(v)), dup: null, error: '' });
            if (F.form.sheet) Object.assign(F.form, { category: '', src: '', plan: null, shown: {} }); // en la hoja nada viene marcado
        } else if (ff === 'cdPayBook' && F.cardUi.pay) {
            F.cardUi.pay.book = Number(v);
        } else if (ff === 'stBook') {
            F.startBook = Number(v); F.start = null;
        } else if (ff === 'iBook' && F.itemForm) {
            F.itemForm.book = Number(v);
        } else if (F.mv && (ff === 'mvFrom' || ff === 'mvTo')) {
            const key = ff === 'mvFrom' ? 'from' : 'to'; const other = key === 'from' ? 'to' : 'from'; const before = F.mv[key];
            F.mv[key] = Number(v); if (F.mv[other] === F.mv[key]) F.mv[other] = before; // nunca el mismo libro de los dos lados
        }
        H.render();
    }
    // al escribir solo se actualiza lo que se guarda (sin repintar la pantalla, así no se pierde el cursor)
    function field(el) {
        if (el.id === 'mi-fin-data-pin') { el.value = el.value.replace(/\D+/g, '').slice(0, 6); return true; }
        const ff = el.dataset && el.dataset.ff;
        if (!ff) return false;
        if (PJ && ff.startsWith('pj')) return PJ.field(ff, el);
        if (el.tagName === 'SELECT') { pickBook(ff, el.value); return true; }
        const cash = () => { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); return el.value; };
        const big = () => { const text = cash(); if (el.parentElement && el.parentElement.classList.contains('fin-amount')) el.style.width = `${amountWidth(text)}ch`; return text; };
        const f = F.form;
        if (ff === 'amount' && f) { f.amount = big(); if (f.sheet && INC) INC.typed(); }
        else if (ff === 'note' && f) f.note = el.value;
        else if (ff === 'date' && f) { f.date = el.value; f.qNote = ''; }
        else if (ff === 'bud' && F.bud) { F.bud.vals[el.dataset.cat] = cash(); const total = document.getElementById('mi-fin-bud-total'); if (total) total.textContent = money(budTotal()); }
        else if (ff === 'split' && F.split) { el.value = el.value.replace(/\D+/g, '').slice(0, 3); F.split.vals[el.dataset.cat] = el.value; const total = document.getElementById('mi-fin-split-total'); if (total) total.textContent = T('f_split_sum', { n: splitSum() }); }
        else if (ff === 'splitIncome' && F.split) F.split.income = cash();
        else if (ff === 'splitName' && F.split) F.split.names[el.dataset.cat] = el.value;
        else if (ff === 'stockAmount' && F.stock) F.stock.amount = cash();
        else if (ff === 'start' && F.start) F.start[el.dataset.cat] = cash();
        else if (F.cardForm && ['cdName', 'cdBank', 'cdLast4', 'cdCut', 'cdPay'].includes(ff)) { const g = F.cardForm; const digits = (n) => { el.value = el.value.replace(/\D+/g, '').slice(0, n); return el.value; }; if (ff === 'cdName') g.name = el.value; else if (ff === 'cdBank') g.bank = el.value; else if (ff === 'cdLast4') g.last4 = digits(4); else if (ff === 'cdCut') g.cutDay = digits(2); else g.payDay = digits(2); }
        else if (ff === 'cdOwed' && F.cardForm) { F.cardForm.owed = cash(); F.cardForm.owedTouched = true; }
        else if (ff === 'cdTotal') F.cardUi.total = cash();
        else if (ff === 'cdPayAmount' && F.cardUi.pay) F.cardUi.pay.amount = cash();
        else if (ff === 'cdPayDate' && F.cardUi.pay) F.cardUi.pay.date = el.value;
        else if (ff === 'gName' && F.goalNew) F.goalNew.name = el.value;
        else if (ff === 'gTarget' && F.goalNew) F.goalNew.target = cash();
        else if (ff === 'gSaved' && F.goalNew) F.goalNew.saved = cash();
        else if (ff === 'gAdd' && F.goalAdd) F.goalAdd.amount = big();
        else if (F.itemForm && ['iName', 'iWho', 'iAmount', 'iStart', 'iDue', 'iValue', 'iNote'].includes(ff)) { const g = F.itemForm; if (ff === 'iName') g.name = el.value; else if (ff === 'iWho') g.who = el.value; else if (ff === 'iAmount') g.amount = cash(); else if (ff === 'iStart') g.start = el.value; else if (ff === 'iDue') g.due = el.value; else if (ff === 'iValue') g.value = cash(); else g.note = el.value; }
        else if (F.item && F.item.ev && ['eAmount', 'eDate', 'eNote'].includes(ff)) { const g = F.item.ev; if (ff === 'eAmount') g.amount = big(); else if (ff === 'eDate') g.date = el.value; else g.note = el.value; }
        else if (F.item && F.item.val && ff === 'vValue') F.item.val.value = big();
        else if (ff === 'mvAmount' && F.mv) F.mv.amount = big();
        else if (ff === 'mvDate' && F.mv) F.mv.date = el.value;
        else if (ff === 'mvNote' && F.mv) F.mv.note = el.value;
        else if (ff === 'bkName' && F.bookForm) F.bookForm.name = el.value;
        else if (ff === 'iTrade' && F.itemForm) { F.itemForm.trade = !!el.checked; F.itemForm.error = ''; H.render(); }
        else if (ff === 'consentCheck') { F.consentChecked = el.checked; const go = document.getElementById('mi-fin-consent-go'); if (go) go.disabled = !el.checked; }
        return true;
    }
    // al volver la señal: si lo que se veía venía de la memoria del aparato, se vuelve a preguntar
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); if (here()) { if (F.status && F.status.offlineCache) refresh(); else H.render(); } } });
    window.addEventListener('offline', () => { if (here()) H.render(); });
    // lo que mi-proj.js usa de Finanzas (el mismo dinero, las mismas pantallas)
    if (window.MiProj) PJ = window.MiProj({ S, T, esc, H, F, MORE, curMonth, localDate, money, monthShift, monthLabel, monthName, dateLabel, catName, accName, shortText, parseAmount, normAmount, looksLikeCard, dget, waiting, paused, offline, bad, invalidate, backRow, openPart, leaveProfile, leavePart, goSec, openPlan, addMode, markPlan: () => { if (F.setup === false) F.setup = null; }, setPlan: (plan) => { if (F.status && plan) { F.status.plan = plan; cacheStatus(F.status); } }, blankForm, blankItemForm, itemFormHtml, blankCardUi, moreCtx, newExpense });
    // «Anotar › Ingreso» (mi-income.js): el mismo dinero y el mismo guardado (también sin internet)
    if (window.MiIncome) INC = window.MiIncome({ S, T, esc, H, F, curMonth, localDate, money, monthShift, monthLabel, monthShort, dayLabel, catName, accName, shortText, parseAmount, lastDay, dget, waiting, paused, books, bookSelect, amountBox, blankForm, cards, chipRow, incomeOf, addMode, NOTE_MAX, catIcon: (c) => CAT_IC[c] || '', accounts: () => ACCOUNTS.slice(), save: () => saveForm(false), extrasHtml: sheetEnd });
    // «Anotar › Gasto» (mi-expense.js): lo mismo, con sus categorías y «Por completar»
    if (window.MiExpense) EXP = window.MiExpense({ S, T, esc, H, F, curMonth, localDate, money, monthShift, monthLabel, monthShort, dayLabel, catName, accName, shortText, parseAmount, lastDay, dget, waiting, paused, locked, books, bookSelect, amountBox, blankForm, cards, chipRow, expenseOf, addMode, catIcon: (c) => CAT_IC[c] || '', accounts: () => ACCOUNTS.slice(), classWord: (c) => (BIZ_CLASS[c] ? T(`f_class_${BIZ_CLASS[c]}`) : ''), todoOn: () => !!(H.buy && H.buy() && H.buy().todoOn()), save: () => saveForm(false), extrasHtml: sheetEnd });
    // lo que «Por comprar» (mi-buy.js) usa de Finanzas: el mismo dinero, las mismas categorías y cuentas; `touched` = algo cambió (lo cargado se vuelve a pedir)
    const kit = { money, accName, dateLabel, dayLabel, monthName, monthShort, catIcon: (c) => CAT_IC[c] || '', expenseCats: () => EXPENSE.slice(), accounts: () => ACCOUNTS.slice(), cards: () => cards().map((c) => ({ id: c.id, name: c.name })), shortAmount: (cents) => shortText(cents), parseAmount, normAmount, newUid: () => newUid(), goSec, touched: invalidate };
    return { visible, tile, logo, view, modal, click, submit, after, catName, input: (event) => (event.target.tagName === 'SELECT' && event.target.dataset.ff ? true : field(event.target)), change: (event) => field(event.target), afterMe, reset, purgeLocal, open, openProfile, quickAdd, quickSave, queuedPlans, quickKit, payItem, undoPay, validateNext, openAdjust, sync, pendingCount, dataCard, navState, topTools, setupState, setupLoad, ...kit };
};
})();
