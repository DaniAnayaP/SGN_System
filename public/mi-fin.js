// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · pieza 2 (Daniel, 2026-12-11): FINANZAS PERSONALES «Solo yo», dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiFin, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endFinanceRoutes.js (/api/public/mi/fin/*) y los datos son SOLO de la persona.
//   · 5 pestañas: Resumen (mes, «Mis cuentas» con saldos que la persona captura), Movimientos (historial, editar, borrar, ticket), Presupuesto (tope por categoría), Metas (abonar) y Deudas e inversiones (deudas, inversiones y préstamos adquiridos y ofrecidos; un abono, cobro, aporte o retiro se anota también como movimiento).
//   · Registrar movimiento: egreso o ingreso, monto, categoría, cuenta (SOLO el tipo: efectivo, débito o crédito; nunca números de tarjeta), nota, fecha, foto del ticket y «¿Es el mismo?» ante un posible duplicado.
//   · Sin internet SOLO aquí: la captura se guarda en este aparato (localStorage, con un id que genera el aparato) y se manda sola al volver la conexión; el servidor no duplica si se repite el id.
//   · Solo se muestra si el servidor dice finance.visible en /me (interruptor global abierto; es un servicio de SGN para todas las personas, ya no depende de un negocio). Pausado (solo datos heredados): se ve y se descarga, no se captura.
//   · Todo texto de la persona se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
//   · GRÁFICOS (2026-12-21): el Resumen, el Presupuesto, las Metas y el total de Movimientos se dibujan con mi-fin-charts.js (barras y columnas propias, sin librerías; cada gráfico con su cifra escrita). Aquí solo se piden los datos (incluye «Últimos meses»: GET /fin/trend) y se arma la pantalla con los botones de siempre.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const EXPENSE = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const INCOME = ['salary', 'extra', 'other_inc'];
const ACCOUNTS = ['cash', 'debit', 'credit'];
const LINKED_INCOME = ['loan_back', 'invest_out']; // categorías que solo crea un registro de deuda, inversión o préstamo (no se eligen a mano)
const ITEM_NAME_MAX = 40;
const TREND_MONTHS = 6; // meses del gráfico «Últimos meses»
const NOTE_MAX = 120; const GOAL_NAME_MAX = 40; const PAGE = 50; const MAX_CENTS = 9999999999; const KEEP_DAYS = 90;

const TXT = {
    es: {
        f_title: 'Finanzas personales', f_tile_sub: 'Tus ingresos, egresos, presupuesto y metas', f_tile_paused: 'En pausa: solo puedes ver y descargar', f_offered_by: 'Lo ofrece {name}', f_home: 'Inicio',
        f_tab_res: 'Resumen', f_tab_mov: 'Movimientos', f_tab_pre: 'Presupuesto', f_tab_met: 'Metas', f_prev: 'Mes anterior', f_next_m: 'Mes siguiente',
        f_paused_title: 'Servicio pausado.', f_paused_body: 'Tus datos siguen contigo {n} días más. Puedes ver y descargar, no capturar.', f_offline: 'Sin conexión. Lo que captures se guarda en este aparato y se envía solo al volver la señal.',
        f_pending: 'Pendiente de enviar ({n})', f_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', f_pending_tag: 'Pendiente de enviar', f_pending_discard: 'Descartar pendientes', f_pending_ask: '¿Descartar los movimientos que no se han enviado? No se podrán recuperar.',
        f_mydata_title: 'Mis datos de Finanzas', f_mydata_body: 'Guardaste {n} registros de Finanzas personales (movimientos, presupuesto, metas, deudas e inversiones). Son tuyos aunque el servicio no esté disponible: puedes descargarlos o borrarlos cuando quieras.',
        f_logout_title: 'Hay {n} movimientos sin enviar', f_logout_body: 'Si cierras sesión se pierden: al salir, lo de Finanzas guardado en este aparato se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', f_logout_cancel: 'Cancelar, seguir aquí', f_logout_yes: 'Cerrar sesión y perderlos',
        f_failed_title: 'No se pudieron guardar ({n})', f_failed_hint: 'El servidor no los aceptó. Revisa los datos y vuelve a capturarlos.', f_failed_discard: 'Quitar', f_sync_done: 'Movimientos guardados que ya se enviaron: {n}.', f_sync_blocked: 'Los pendientes no se pueden enviar ahora: {why}',
        f_consent_title: 'Antes de empezar', f_consent_p1: 'Finanzas personales es un espacio solo tuyo: ningún negocio, ni los que agregaste en tu cartera, ve lo que captures.', f_consent_p2: 'La app no se conecta a tu banco ni guarda números de tarjeta ni de cuenta: solo anotas montos y el tipo de cuenta (efectivo, débito o crédito).',
        f_consent_legal: '[POR CONFIRMAR con abogado] Aquí irá el aviso de privacidad de Finanzas personales.', f_consent_link: 'Ver el aviso de privacidad de SGN', f_consent_check: 'Leí y acepto', f_consent_btn: 'Aceptar y empezar',
        f_month_title: 'Resumen de {month}', f_income: 'Ingresos', f_expense: 'Egresos', f_balance: 'Saldo del mes', f_left_budget: 'Queda del presupuesto', f_by_cat: 'Egresos por categoría', f_inc_by_cat: 'Ingresos por categoría', f_no_inc: 'Aún no hay ingresos este mes.', f_hist_title: 'Historial de movimientos', f_hist_balance: 'Saldo total', f_hist_empty: 'Aún no hay movimientos.', f_filter_label: 'Mostrar', f_filter_all: 'Todos', f_filter_inc: 'Ingresos', f_filter_exp: 'Egresos', f_tag_inc: 'Ingreso', f_tag_exp: 'Egreso', f_no_exp: 'Aún no hay egresos este mes.',
        f_accounts: 'Mis cuentas', f_acc_cash: 'Efectivo', f_acc_debit: 'Débito', f_acc_credit: 'Tarjeta de crédito', f_acc_credit_sub: 'Lo que debes', f_acc_note: 'Son saldos que tú capturas. La app no se conecta a tu banco ni guarda números de tarjeta.',
        f_mov_title: 'Movimientos de {month}', f_mov_empty: 'Aún no hay movimientos en este mes.', f_more: 'Ver más', f_edit: 'Editar', f_del: 'Borrar', f_ticket: 'Ticket', f_with_ticket: 'con ticket',
        f_del_ask: '¿Borrar este movimiento? No se puede deshacer.', f_del_yes: 'Sí, borrar', f_deleted: 'Movimiento borrado.',
        f_add_btn: '＋ Registrar movimiento', f_add_title: 'Registrar movimiento', f_edit_title: 'Editar movimiento', f_kind_exp: 'Egreso', f_kind_inc: 'Ingreso', f_kind_label: 'Tipo',
        f_amount: 'Monto', f_cat: 'Categoría', f_acc: 'Cuenta o tarjeta (solo el nombre, nunca el número)', f_note: 'Nota (opcional)', f_note_hint: 'Ej. comida con Ana. No escribas números de tarjeta.', f_date: 'Fecha', f_save: 'Guardar', f_saving: 'Guardando…',
        f_saved: 'Movimiento guardado.', f_saved_offline: 'Guardado en este aparato. Se enviará al volver la conexión.', f_edited: 'Movimiento actualizado.', f_edit_offline: 'Para editar necesitas conexión.',
        f_photo_add: 'Adjuntar foto del ticket', f_photo_change: 'Cambiar foto del ticket', f_photo_remove: 'Quitar la foto', f_photo_off: 'La foto del ticket necesita conexión.', f_photo_failed: 'El movimiento se guardó, pero la foto del ticket no se pudo subir.',
        f_dup_title: '¿Es el mismo?', f_dup_text: 'Ya tienes un movimiento igual ese día: {amount} en «{cat}».', f_dup_same: 'Es el mismo, no guardar', f_dup_other: 'No, es otro. Guardar',
        f_quincena: 'Ayudante de quincena', f_q1: '1.ª quincena (día 15)', f_q2: '2.ª quincena (último día)', f_q_note: 'Quincena', f_q_future: 'Esa fecha todavía no llega: se puso la de hoy.',
        f_c_food: 'Comida', f_c_eating_out: 'Comida fuera', f_c_transport: 'Transporte', f_c_home: 'Casa y servicios', f_c_health: 'Salud', f_c_fun: 'Diversión', f_c_clothes: 'Ropa y cuidado', f_c_education: 'Educación', f_c_other_exp: 'Otros egresos',
        f_c_salary: 'Sueldo o quincena', f_c_extra: 'Ingreso extra', f_c_other_inc: 'Otros ingresos',
        f_c_debt_pay: 'Pago de deuda', f_c_invest: 'Inversión', f_c_loan_back: 'Préstamo cobrado', f_c_invest_out: 'Inversión retirada',
        f_tab_debt: 'Deudas', f_tab_inv: 'Inversiones', f_tab_loan: 'Préstamos', f_d_title: 'Deudas e inversiones', f_d_sit: 'Mi situación', f_d_owe: 'Lo que debo', f_d_owed: 'Me deben', f_d_inv: 'Mis inversiones', f_d_net: 'Neto', f_d_net_hint: 'Mis inversiones + lo que me deben − lo que debo. Solo cuenta lo que sigue abierto.',
        f_d_sum_go: 'Ver deudas e inversiones', f_d_debts: 'Deudas', f_d_debts_sub: 'Lo que debes a un banco, una tarjeta o una tienda.', f_d_invs: 'Inversiones', f_d_invs_sub: 'Dinero que pusiste a trabajar.', f_d_loans: 'Préstamos', f_d_loans_sub: 'Entre tú y otras personas.',
        f_d_loan_in: 'Adquiridos: me prestaron', f_d_loan_out: 'Ofrecidos: yo presté', f_d_add_debt: '＋ Agregar deuda', f_d_add_invest: '＋ Agregar inversión', f_d_add_loan_in: '＋ Me prestaron', f_d_add_loan_out: '＋ Yo presté',
        f_d_empty_debt: 'No tienes deudas anotadas.', f_d_empty_invest: 'No tienes inversiones anotadas.', f_d_empty_loan_in: 'Nadie te ha prestado, o ya lo liquidaste.', f_d_empty_loan_out: 'No has prestado, o ya te pagaron.',
        f_d_kind_debt: 'Deuda', f_d_kind_invest: 'Inversión', f_d_kind_loan_in: 'Préstamo adquirido', f_d_kind_loan_out: 'Préstamo ofrecido',
        f_d_of: 'de {amount}', f_d_left: 'Falta {amount}', f_d_left_out: 'Falta cobrar {amount}', f_d_invested_of: 'Invertido {amount}', f_d_tag_paid: 'Liquidada', f_d_tag_collected: 'Cobrado', f_d_tag_closed: 'Cerrada', f_d_tag_overdue: 'Vencida', f_d_due: 'Vence {date}',
        f_d_back: 'Deudas e inversiones', f_d_settled_pay: 'Pagado', f_d_settled_collect: 'Cobrado', f_d_remaining: 'Pendiente', f_d_invested: 'Invertido', f_d_cur_value: 'Valor actual', f_d_withdrawn: 'Retirado', f_d_gain: 'Ganancia', f_d_loss: 'Pérdida',
        f_d_value_set: 'Lo capturaste tú.', f_d_value_calc: 'Calculado con lo que has aportado y retirado.', f_d_who_debt: 'Le debes a', f_d_who_loan_in: 'Te prestó', f_d_who_loan_out: 'Le prestaste a', f_d_who_invest: 'Dónde la tienes', f_d_start: 'Desde', f_d_due_lbl: 'Vence', f_d_note_lbl: 'Nota',
        f_d_amount_debt: 'Monto de la deuda', f_d_amount_loan_in: 'Monto que te prestaron', f_d_amount_loan_out: 'Monto que prestaste', f_d_amount_invest: 'Monto invertido al inicio',
        f_d_do_pay: 'Registrar abono', f_d_do_collect: 'Registrar cobro', f_d_do_add: 'Aportar más', f_d_do_withdraw: 'Retirar', f_d_do_value: 'Actualizar valor', f_d_edit: 'Editar', f_d_delete: 'Borrar este registro',
        f_d_ev_pay: 'Abono', f_d_ev_collect: 'Cobro', f_d_ev_add: 'Aporte', f_d_ev_withdraw: 'Retiro', f_d_ev_amount: 'Monto', f_d_ev_acc_out: 'Cuenta de donde sale el dinero', f_d_ev_acc_in: 'Cuenta a donde entra el dinero', f_d_ev_date: 'Fecha', f_d_ev_note: 'Nota (opcional)',
        f_d_ev_hint_out: 'Se anota también en Movimientos como egreso.', f_d_ev_hint_in: 'Se anota también en Movimientos como ingreso.', f_d_ev_save: 'Guardar', f_d_ev_saved: 'Anotado en tu registro y en Movimientos.',
        f_d_hist: 'Historial', f_d_hist_empty: 'Aún no hay movimientos en este registro.', f_d_ev_del: 'Quitar', f_d_ev_del_ask: '¿Quitar este movimiento? También se quita de Movimientos y lo pendiente se vuelve a calcular.', f_d_ev_del_yes: 'Sí, quitar', f_d_ev_deleted: 'Movimiento quitado.',
        f_d_val_title: 'Actualizar valor', f_d_val_label: 'Valor de hoy', f_d_val_hint: 'Escribe cuánto vale hoy según tu banco o plataforma. Si lo dejas vacío, se calcula con lo que has aportado y retirado.', f_d_val_save: 'Guardar valor', f_d_val_saved: 'Valor actualizado.',
        f_d_form_debt: 'Agregar deuda', f_d_form_invest: 'Agregar inversión', f_d_form_loan_in: 'Agregar préstamo que me hicieron', f_d_form_loan_out: 'Agregar préstamo que hice', f_d_form_edit: 'Editar registro',
        f_d_name: 'Nombre', f_d_name_hint: 'Ej. Tarjeta de la tienda, CETES, Préstamo a Luis.', f_d_who_l_debt: '¿A quién le debes? (opcional)', f_d_who_l_loan_in: '¿Quién te prestó? (opcional)', f_d_who_l_loan_out: '¿A quién le prestaste? (opcional)', f_d_who_l_invest: '¿Dónde la tienes? (opcional)',
        f_d_start_l: 'Fecha de inicio', f_d_due_l: 'Fecha límite (opcional)', f_d_value_l: 'Valor actual (opcional)', f_d_value_form_hint: 'Si no lo pones, se usa lo invertido.', f_d_note_l: 'Nota (opcional)', f_d_nocard: 'No escribas números de tarjeta ni de cuenta.',
        f_d_form_hint: 'Esto solo anota el registro. Lo que abones, cobres, aportes o retires se anotará también en Movimientos.', f_d_save: 'Guardar',
        f_d_created: 'Registro guardado.', f_d_updated: 'Registro actualizado.', f_d_deleted: 'Registro borrado.', f_d_del_ask: '¿Borrar este registro? Los movimientos que ya anotaste se quedan en tu historial. No se puede deshacer.', f_d_del_yes: 'Sí, borrar',
        f_d_offline: 'Para esto necesitas conexión.', f_d_download: 'Descargar mis deudas e inversiones', f_d_gone: 'Ese registro ya no existe.',
        e_ITEM_KIND: 'Elige qué quieres agregar.', e_ITEM_NAME: 'Escribe un nombre (hasta 40 letras, sin números de tarjeta).', e_ITEM_WHO: 'Ese dato puede tener hasta 40 letras.', e_ITEM_DATE: 'Elige una fecha de inicio válida (hasta mañana).', e_ITEM_DUE: 'Elige una fecha límite válida.',
        e_ROLE: 'Esa acción no corresponde a este registro.', e_OVER_REMAINING: 'Ese monto es más de lo que falta. Revisa la cantidad.', e_OVER_VALUE: 'Ese monto es más que el valor actual de la inversión.', e_TOO_MANY_ITEMS: 'Llegaste al máximo de registros.',
        e_LINKED: 'Este movimiento viene de una deuda, una inversión o un préstamo. Para quitarlo, entra a su registro; ahí puedes quitarlo y volver a anotarlo.', e_UID_TAKEN: 'Algo salió mal al guardar. Intenta de nuevo.',
        f_bud_title: 'Presupuesto del mes', f_bud_sub: 'Pon un tope por categoría y mira cuánto llevas en el mes que ves arriba.', f_bud_of: '{spent} de {cap} · {pct}%', f_bud_none: '{spent} · sin tope', f_bud_over: 'Se pasaron {amount}', f_bud_set: 'Poner tope', f_bud_change: 'Cambiar tope',
        f_bud_save: 'Guardar tope', f_bud_remove: 'Quitar tope', f_bud_cap: 'Tope del mes', f_bud_saved: 'Tope guardado.', f_bud_removed: 'Tope quitado.',
        f_goal_title: 'Mis metas', f_goal_empty: 'Aún no tienes metas. Crea una para ahorrar con calma.', f_goal_new: '＋ Nueva meta', f_goal_name: 'Nombre de la meta', f_goal_target: 'Monto objetivo', f_goal_saved: 'Ya llevo (opcional)', f_goal_create: 'Crear meta',
        f_goal_progress: '{saved} de {target} · {pct}%', f_goal_add: 'Abonar', f_goal_add_amount: 'Monto a abonar', f_goal_done: '¡Meta cumplida!', f_goal_del_ask: '¿Borrar esta meta? No se puede deshacer.', f_goal_created: 'Meta creada.', f_goal_added: 'Abono guardado.', f_goal_deleted: 'Meta borrada.',
        f_download: 'Descargar mis movimientos', f_downloaded: 'Descarga lista.', f_data_title: 'Mis datos', f_data_hint: 'Tus datos de Finanzas son solo tuyos. Puedes descargarlos o borrarlos cuando quieras.', f_del_data: 'Borrar mis datos de Finanzas',
        f_del_data_ask: 'Se borrarán TODOS tus movimientos, fotos de tickets, presupuesto, metas, deudas, inversiones, préstamos y el aviso que aceptaste. Tu cuenta de Umbral y tus demás servicios se quedan. Esto no se puede deshacer. Escribe tu PIN para confirmar.', f_del_data_btn: 'Borrar mis datos', f_del_data_done: 'Se borraron tus datos de Finanzas.',
        f_ticket_title: 'Ticket', f_ticket_remove: 'Quitar el ticket', f_ticket_removed: 'Ticket quitado.', f_loading_err: 'No se pudo cargar. Revisa tu conexión.',
        e_FIN_OFF: 'Finanzas personales no está disponible por ahora.', e_FIN_UNAVAILABLE: 'Este servicio no está disponible para ti por ahora.', e_FIN_CONSENT: 'Primero acepta el aviso para usar Finanzas.', e_FIN_PAUSED: 'El servicio está en pausa: puedes ver y descargar, pero no capturar.',
        e_AMOUNT: 'Escribe un monto mayor a cero, con máximo dos decimales.', e_KIND: 'Elige si es egreso o ingreso.', e_CATEGORY: 'Elige una categoría.', e_ACCOUNT: 'Elige la cuenta.', e_DATE: 'Elige una fecha válida (hasta mañana y no de hace más de 5 años).',
        e_NOTE: 'La nota puede tener hasta 120 letras.', e_CARD_NUMBER: 'Quita los números largos: la app nunca guarda números de tarjeta ni de cuenta.', e_UID: 'Algo salió mal al guardar. Intenta de nuevo.', e_TOO_MANY_MOVEMENTS: 'Llegaste al máximo de movimientos guardados.',
        e_TOO_MANY_RECEIPTS: 'Llegaste al máximo de tickets con foto.', e_TOO_MANY_GOALS: 'Llegaste al máximo de metas.', e_GOAL_NAME: 'Escribe el nombre de la meta (hasta 40 letras, sin números de tarjeta).', e_RECEIPT: 'La foto no sirve: usa una imagen JPG, PNG o WebP.',
        e_CONSENT: 'Marca que aceptas para continuar.', e_NOTHING: 'No hay nada que cambiar.', e_NO_RECEIPT: 'Este movimiento no tiene ticket.', e_DUPLICATE_SUSPECT: 'Ya hay un movimiento igual ese día.',
        // Gráficos (2026-12-21): textos de mi-fin-charts.js
        fg_kept: 'Te quedó el {pct} % de lo que ganaste', fg_overspent: 'Gastaste {amount} más de lo que ganaste', fg_budget_left: 'Te quedan del presupuesto', fg_budget_over: 'Te pasaste del presupuesto',
        fg_budget_used: 'Llevas el {pct} % de tu presupuesto', fg_budget_used_day: 'Llevas el {pct} % de tu presupuesto y el mes va en el {mpct} % (marca «Hoy», {day} de {days})', fg_month_empty: 'Este mes todavía no registras movimientos.',
        fg_empty_title: 'Aquí verás cómo se reparte tu dinero.', fg_empty_body: 'Registra tu primer ingreso o gasto y esta tarjeta empieza a dibujarse sola.', fg_empty_btn: 'Registrar mi primer movimiento', fg_acc_empty: 'Captura cuánto tienes hoy en efectivo, débito y tarjeta para ver cuánto tienes disponible.',
        fg_tope_legend: 'La rayita negra es tu tope del presupuesto', fg_cap: 'tope {amount}', fg_over: 'Te pasaste {amount}', fg_near: 'Casi llegas al tope', fg_rest: 'Otras {n} categorías', fg_cats_all: 'Ver todas las categorías', fg_cats_less: 'Ver menos categorías',
        fg_inc_total: 'Total del mes', fg_inc_aria: 'Ingresos del mes por categoría: {list}',
        fg_trend_title: 'Últimos {n} meses', fg_trend_unit_k: 'cifras en miles', fg_trend_unit_m: 'cifras en millones', fg_unit_k: '{n} mil', fg_unit_m: '{n} M', fg_trend_aria: 'Ingresos y egresos de {from} a {to}',
        fg_trend_tight: 'El mes más ajustado fue {month}: te quedaron {amount}.', fg_trend_tight_neg: 'El mes más ajustado fue {month}: gastaste {amount} más de lo que ganaste.', fg_trend_tight_this: 'Este es el mes más ajustado de los últimos {n}.',
        fg_vs_better: '{month} va mejor que {prev}.', fg_vs_worse: '{month} va peor que {prev}.', fg_vs_same: '{month} va igual que {prev}.', fg_vs_better_p: '{month} salió mejor que {prev}.', fg_vs_worse_p: '{month} salió peor que {prev}.', fg_vs_same_p: '{month} salió igual que {prev}.',
        fg_trend_table: 'Ver como tabla', fg_trend_chart: 'Ver como gráfico', fg_th_month: 'Mes', fg_th_balance: 'Saldo',
        fg_avail: 'Disponible hoy', fg_avail_sub: 'efectivo + débito − lo que debes en la tarjeta',
        fg_bud_left: 'Te quedan', fg_bud_over_hero: 'Te pasaste', fg_bud_of_total: 'de {total} · gastaste {spent}', fg_bud_month: 'El mes va en el {pct} % (marca «Hoy»)', fg_bud_by_cat: 'Por categoría', fg_bud_cap_legend: 'La punta roja con rayas = te pasaste del tope', fg_bud_row_of: '{spent} de {cap}',
        fg_goals_saved: 'Llevo ahorrado', fg_goals_of: 'de {total} en mis {n} metas', fg_goals_pct: '{pct} % de todo lo que quieres juntar', fg_goals_each: 'Cada meta', fg_goal_of: '{saved} de {target}', fg_goal_left: 'faltan {amount}',
    },
    en: {
        f_title: 'Personal finances', f_tile_sub: 'Your income, expenses, budget and goals', f_tile_paused: 'Paused: you can only view and download', f_offered_by: 'Offered by {name}', f_home: 'Home',
        f_tab_res: 'Summary', f_tab_mov: 'Entries', f_tab_pre: 'Budget', f_tab_met: 'Goals', f_prev: 'Previous month', f_next_m: 'Next month',
        f_paused_title: 'Service paused.', f_paused_body: 'Your data stays with you for {n} more days. You can view and download, not capture.', f_offline: 'No connection. What you capture is saved on this device and sent by itself when the signal returns.',
        f_pending: 'Waiting to send ({n})', f_pending_hint: 'They are saved on this device and sent by themselves when the connection returns.', f_pending_tag: 'Waiting to send', f_pending_discard: 'Discard pending entries', f_pending_ask: 'Discard the entries that have not been sent? They cannot be recovered.',
        f_mydata_title: 'My Finance data', f_mydata_body: 'You saved {n} Personal finances records (entries, budget, goals, debts and investments). They are yours even if the service is not available: you can download or delete them whenever you want.',
        f_logout_title: '{n} entries have not been sent', f_logout_body: 'If you log out they are lost: when you log out, the Finance data kept on this device is deleted. You can cancel, wait until you have internet so they are sent, and log out afterwards.', f_logout_cancel: 'Cancel, stay here', f_logout_yes: 'Log out and lose them',
        f_failed_title: 'Could not be saved ({n})', f_failed_hint: 'The server did not accept them. Check the data and capture them again.', f_failed_discard: 'Remove', f_sync_done: 'Saved entries that were sent: {n}.', f_sync_blocked: 'Pending entries cannot be sent right now: {why}',
        f_consent_title: 'Before you start', f_consent_p1: 'Personal finances is a space just for you: no business, not even the ones you added to your wallet, sees what you capture.', f_consent_p2: 'The app does not connect to your bank or keep card or account numbers: you only note amounts and the type of account (cash, debit or credit).',
        f_consent_legal: '[POR CONFIRMAR con abogado] The Personal finances privacy notice will go here.', f_consent_link: 'See the SGN privacy notice', f_consent_check: 'I have read and accept', f_consent_btn: 'Accept and start',
        f_month_title: 'Summary of {month}', f_income: 'Income', f_expense: 'Expenses', f_balance: 'Balance of the month', f_left_budget: 'Left in the budget', f_by_cat: 'Expenses by category', f_inc_by_cat: 'Income by category', f_no_inc: 'There is no income this month yet.', f_hist_title: 'Entry history', f_hist_balance: 'Total balance', f_hist_empty: 'There are no entries yet.', f_filter_label: 'Show', f_filter_all: 'All', f_filter_inc: 'Income', f_filter_exp: 'Expenses', f_tag_inc: 'Income', f_tag_exp: 'Expense', f_no_exp: 'There are no expenses this month yet.',
        f_accounts: 'My accounts', f_acc_cash: 'Cash', f_acc_debit: 'Debit', f_acc_credit: 'Credit card', f_acc_credit_sub: 'What you owe', f_acc_note: 'These are balances you capture. The app does not connect to your bank or keep card numbers.',
        f_mov_title: 'Entries of {month}', f_mov_empty: 'There are no entries this month yet.', f_more: 'Show more', f_edit: 'Edit', f_del: 'Delete', f_ticket: 'Receipt', f_with_ticket: 'with receipt',
        f_del_ask: 'Delete this entry? It cannot be undone.', f_del_yes: 'Yes, delete', f_deleted: 'Entry deleted.',
        f_add_btn: '＋ Add an entry', f_add_title: 'Add an entry', f_edit_title: 'Edit entry', f_kind_exp: 'Expense', f_kind_inc: 'Income', f_kind_label: 'Type',
        f_amount: 'Amount', f_cat: 'Category', f_acc: 'Account or card (the name only, never the number)', f_note: 'Note (optional)', f_note_hint: 'E.g. lunch with Ana. Do not write card numbers.', f_date: 'Date', f_save: 'Save', f_saving: 'Saving…',
        f_saved: 'Entry saved.', f_saved_offline: 'Saved on this device. It will be sent when the connection returns.', f_edited: 'Entry updated.', f_edit_offline: 'You need a connection to edit.',
        f_photo_add: 'Attach a photo of the receipt', f_photo_change: 'Change the receipt photo', f_photo_remove: 'Remove the photo', f_photo_off: 'The receipt photo needs a connection.', f_photo_failed: 'The entry was saved, but the receipt photo could not be uploaded.',
        f_dup_title: 'Is it the same one?', f_dup_text: 'You already have a matching entry that day: {amount} in “{cat}”.', f_dup_same: 'It is the same, do not save', f_dup_other: 'No, it is another one. Save',
        f_quincena: 'Paycheck helper', f_q1: '1st half (the 15th)', f_q2: '2nd half (last day)', f_q_note: 'Paycheck', f_q_future: 'That date has not arrived yet: today’s date was used.',
        f_c_food: 'Food', f_c_eating_out: 'Eating out', f_c_transport: 'Transport', f_c_home: 'Home and bills', f_c_health: 'Health', f_c_fun: 'Fun', f_c_clothes: 'Clothes and care', f_c_education: 'Education', f_c_other_exp: 'Other expenses',
        f_c_salary: 'Salary or paycheck', f_c_extra: 'Extra income', f_c_other_inc: 'Other income',
        f_c_debt_pay: 'Debt payment', f_c_invest: 'Investment', f_c_loan_back: 'Loan collected', f_c_invest_out: 'Investment withdrawn',
        f_tab_debt: 'Debts', f_tab_inv: 'Investments', f_tab_loan: 'Loans', f_d_title: 'Debts and investments', f_d_sit: 'My situation', f_d_owe: 'What I owe', f_d_owed: 'Owed to me', f_d_inv: 'My investments', f_d_net: 'Net', f_d_net_hint: 'My investments + what I am owed − what I owe. Only what is still open counts.',
        f_d_sum_go: 'See debts and investments', f_d_debts: 'Debts', f_d_debts_sub: 'What you owe a bank, a card or a store.', f_d_invs: 'Investments', f_d_invs_sub: 'Money you put to work.', f_d_loans: 'Loans', f_d_loans_sub: 'Between you and other people.',
        f_d_loan_in: 'Taken: they lent me', f_d_loan_out: 'Given: I lent', f_d_add_debt: '＋ Add a debt', f_d_add_invest: '＋ Add an investment', f_d_add_loan_in: '＋ They lent me', f_d_add_loan_out: '＋ I lent',
        f_d_empty_debt: 'You have no debts noted.', f_d_empty_invest: 'You have no investments noted.', f_d_empty_loan_in: 'Nobody has lent you money, or you already paid it off.', f_d_empty_loan_out: 'You have not lent money, or you were already paid back.',
        f_d_kind_debt: 'Debt', f_d_kind_invest: 'Investment', f_d_kind_loan_in: 'Loan taken', f_d_kind_loan_out: 'Loan given',
        f_d_of: 'of {amount}', f_d_left: '{amount} left', f_d_left_out: '{amount} left to collect', f_d_invested_of: 'Invested {amount}', f_d_tag_paid: 'Paid off', f_d_tag_collected: 'Collected', f_d_tag_closed: 'Closed', f_d_tag_overdue: 'Overdue', f_d_due: 'Due {date}',
        f_d_back: 'Debts & investments', f_d_settled_pay: 'Paid', f_d_settled_collect: 'Collected', f_d_remaining: 'Pending', f_d_invested: 'Invested', f_d_cur_value: 'Current value', f_d_withdrawn: 'Withdrawn', f_d_gain: 'Gain', f_d_loss: 'Loss',
        f_d_value_set: 'You entered it.', f_d_value_calc: 'Worked out from what you added and withdrew.', f_d_who_debt: 'You owe', f_d_who_loan_in: 'Lent to you by', f_d_who_loan_out: 'You lent to', f_d_who_invest: 'Where you keep it', f_d_start: 'Since', f_d_due_lbl: 'Due', f_d_note_lbl: 'Note',
        f_d_amount_debt: 'Debt amount', f_d_amount_loan_in: 'Amount they lent you', f_d_amount_loan_out: 'Amount you lent', f_d_amount_invest: 'Amount invested at the start',
        f_d_do_pay: 'Add a payment', f_d_do_collect: 'Add a collection', f_d_do_add: 'Add more money', f_d_do_withdraw: 'Withdraw', f_d_do_value: 'Update value', f_d_edit: 'Edit', f_d_delete: 'Delete this record',
        f_d_ev_pay: 'Payment', f_d_ev_collect: 'Collection', f_d_ev_add: 'Deposit', f_d_ev_withdraw: 'Withdrawal', f_d_ev_amount: 'Amount', f_d_ev_acc_out: 'Account the money comes out of', f_d_ev_acc_in: 'Account the money goes into', f_d_ev_date: 'Date', f_d_ev_note: 'Note (optional)',
        f_d_ev_hint_out: 'It is also noted in Entries as an expense.', f_d_ev_hint_in: 'It is also noted in Entries as an income.', f_d_ev_save: 'Save', f_d_ev_saved: 'Noted in your record and in Entries.',
        f_d_hist: 'History', f_d_hist_empty: 'There are no entries in this record yet.', f_d_ev_del: 'Remove', f_d_ev_del_ask: 'Remove this entry? It is also removed from Entries and what is pending is worked out again.', f_d_ev_del_yes: 'Yes, remove', f_d_ev_deleted: 'Entry removed.',
        f_d_val_title: 'Update value', f_d_val_label: 'Value today', f_d_val_hint: 'Enter what it is worth today according to your bank or platform. If you leave it empty, it is worked out from what you added and withdrew.', f_d_val_save: 'Save value', f_d_val_saved: 'Value updated.',
        f_d_form_debt: 'Add a debt', f_d_form_invest: 'Add an investment', f_d_form_loan_in: 'Add a loan they gave me', f_d_form_loan_out: 'Add a loan I gave', f_d_form_edit: 'Edit record',
        f_d_name: 'Name', f_d_name_hint: 'E.g. Store card, Treasury bills, Loan to Luis.', f_d_who_l_debt: 'Who do you owe? (optional)', f_d_who_l_loan_in: 'Who lent you the money? (optional)', f_d_who_l_loan_out: 'Who did you lend to? (optional)', f_d_who_l_invest: 'Where do you keep it? (optional)',
        f_d_start_l: 'Start date', f_d_due_l: 'Due date (optional)', f_d_value_l: 'Current value (optional)', f_d_value_form_hint: 'If you leave it empty, the invested amount is used.', f_d_note_l: 'Note (optional)', f_d_nocard: 'Do not write card or account numbers.',
        f_d_form_hint: 'This only notes the record. What you pay, collect, add or withdraw will also be noted in Entries.', f_d_save: 'Save',
        f_d_created: 'Record saved.', f_d_updated: 'Record updated.', f_d_deleted: 'Record deleted.', f_d_del_ask: 'Delete this record? The entries you already noted stay in your history. It cannot be undone.', f_d_del_yes: 'Yes, delete',
        f_d_offline: 'You need a connection for this.', f_d_download: 'Download my debts and investments', f_d_gone: 'That record no longer exists.',
        e_ITEM_KIND: 'Choose what you want to add.', e_ITEM_NAME: 'Enter a name (up to 40 letters, no card numbers).', e_ITEM_WHO: 'That detail can have up to 40 letters.', e_ITEM_DATE: 'Choose a valid start date (up to tomorrow).', e_ITEM_DUE: 'Choose a valid due date.',
        e_ROLE: 'That action does not belong to this record.', e_OVER_REMAINING: 'That amount is more than what is left. Check the amount.', e_OVER_VALUE: 'That amount is more than the current value of the investment.', e_TOO_MANY_ITEMS: 'You reached the maximum number of records.',
        e_LINKED: 'This entry comes from a debt, an investment or a loan. To remove it, open its record; there you can remove it and note it again.', e_UID_TAKEN: 'Something went wrong while saving. Please try again.',
        f_bud_title: 'Budget of the month', f_bud_sub: 'Set a cap per category and see how much you have spent in the month shown above.', f_bud_of: '{spent} of {cap} · {pct}%', f_bud_none: '{spent} · no cap', f_bud_over: 'Over by {amount}', f_bud_set: 'Set a cap', f_bud_change: 'Change the cap',
        f_bud_save: 'Save the cap', f_bud_remove: 'Remove the cap', f_bud_cap: 'Cap for the month', f_bud_saved: 'Cap saved.', f_bud_removed: 'Cap removed.',
        f_goal_title: 'My goals', f_goal_empty: 'You have no goals yet. Create one to save calmly.', f_goal_new: '＋ New goal', f_goal_name: 'Goal name', f_goal_target: 'Target amount', f_goal_saved: 'Saved so far (optional)', f_goal_create: 'Create goal',
        f_goal_progress: '{saved} of {target} · {pct}%', f_goal_add: 'Add savings', f_goal_add_amount: 'Amount to add', f_goal_done: 'Goal reached!', f_goal_del_ask: 'Delete this goal? It cannot be undone.', f_goal_created: 'Goal created.', f_goal_added: 'Savings added.', f_goal_deleted: 'Goal deleted.',
        f_download: 'Download my entries', f_downloaded: 'Download ready.', f_data_title: 'My data', f_data_hint: 'Your Finances data is only yours. You can download it or delete it whenever you want.', f_del_data: 'Delete my Finances data',
        f_del_data_ask: 'ALL your entries, receipt photos, budget, goals, debts, investments, loans and the notice you accepted will be deleted. Your Umbral account and your other services stay. This cannot be undone. Enter your PIN to confirm.', f_del_data_btn: 'Delete my data', f_del_data_done: 'Your Finances data was deleted.',
        f_ticket_title: 'Receipt', f_ticket_remove: 'Remove the receipt', f_ticket_removed: 'Receipt removed.', f_loading_err: 'Could not load. Check your connection.',
        e_FIN_OFF: 'Personal finances is not available right now.', e_FIN_UNAVAILABLE: 'This service is not available for you right now.', e_FIN_CONSENT: 'First accept the notice to use Finances.', e_FIN_PAUSED: 'The service is paused: you can view and download, but not capture.',
        e_AMOUNT: 'Enter an amount greater than zero, with at most two decimals.', e_KIND: 'Choose expense or income.', e_CATEGORY: 'Choose a category.', e_ACCOUNT: 'Choose the account.', e_DATE: 'Choose a valid date (up to tomorrow and not older than 5 years).',
        e_NOTE: 'The note can have up to 120 letters.', e_CARD_NUMBER: 'Remove the long numbers: the app never keeps card or account numbers.', e_UID: 'Something went wrong while saving. Please try again.', e_TOO_MANY_MOVEMENTS: 'You reached the maximum number of saved entries.',
        e_TOO_MANY_RECEIPTS: 'You reached the maximum number of receipts with a photo.', e_TOO_MANY_GOALS: 'You reached the maximum number of goals.', e_GOAL_NAME: 'Enter the goal name (up to 40 letters, no card numbers).', e_RECEIPT: 'The photo is not valid: use a JPG, PNG or WebP image.',
        e_CONSENT: 'Check that you accept to continue.', e_NOTHING: 'There is nothing to change.', e_NO_RECEIPT: 'This entry has no receipt.', e_DUPLICATE_SUSPECT: 'There is already a matching entry that day.',
        // Charts (2026-12-21): texts of mi-fin-charts.js
        fg_kept: 'You kept {pct}% of what you earned', fg_overspent: 'You spent {amount} more than you earned', fg_budget_left: 'Left in your budget', fg_budget_over: 'Over your budget',
        fg_budget_used: 'You have used {pct}% of your budget', fg_budget_used_day: 'You have used {pct}% of your budget and the month is at {mpct}% (the "Today" mark, day {day} of {days})', fg_month_empty: 'You have no entries this month yet.',
        fg_empty_title: 'Here you will see how your money is split.', fg_empty_body: 'Add your first income or expense and this card starts drawing itself.', fg_empty_btn: 'Add my first entry', fg_acc_empty: 'Enter how much you have today in cash, debit and card to see how much is available.',
        fg_tope_legend: 'The black mark is your budget cap', fg_cap: 'cap {amount}', fg_over: 'Over by {amount}', fg_near: 'Almost at the cap', fg_rest: '{n} other categories', fg_cats_all: 'See all categories', fg_cats_less: 'See fewer categories',
        fg_inc_total: 'Total for the month', fg_inc_aria: 'Income of the month by category: {list}',
        fg_trend_title: 'Last {n} months', fg_trend_unit_k: 'figures in thousands', fg_trend_unit_m: 'figures in millions', fg_unit_k: '{n}k', fg_unit_m: '{n}M', fg_trend_aria: 'Income and expenses from {from} to {to}',
        fg_trend_tight: 'The tightest month was {month}: you kept {amount}.', fg_trend_tight_neg: 'The tightest month was {month}: you spent {amount} more than you earned.', fg_trend_tight_this: 'This is the tightest of the last {n} months.',
        fg_vs_better: '{month} is going better than {prev}.', fg_vs_worse: '{month} is going worse than {prev}.', fg_vs_same: '{month} is going the same as {prev}.', fg_vs_better_p: '{month} turned out better than {prev}.', fg_vs_worse_p: '{month} turned out worse than {prev}.', fg_vs_same_p: '{month} turned out the same as {prev}.',
        fg_trend_table: 'See as a table', fg_trend_chart: 'See as a chart', fg_th_month: 'Month', fg_th_balance: 'Balance',
        fg_avail: 'Available today', fg_avail_sub: 'cash + debit − what you owe on the card',
        fg_bud_left: 'Left', fg_bud_over_hero: 'Over by', fg_bud_of_total: 'of {total} · you spent {spent}', fg_bud_month: 'The month is at {pct}% (the "Today" mark)', fg_bud_by_cat: 'By category', fg_bud_cap_legend: 'The striped red end = you went over the cap', fg_bud_row_of: '{spent} of {cap}',
        fg_goals_saved: 'Saved so far', fg_goals_of: 'of {total} across my {n} goals', fg_goals_pct: '{pct}% of everything you want to save', fg_goals_each: 'Each goal', fg_goal_of: '{saved} of {target}', fg_goal_left: '{amount} to go',
    },
};
const COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="24" height="24"><circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.2c-.5-.8-1.5-1.2-2.6-1.2-1.5 0-2.6.8-2.6 1.9 0 2.7 5.3 1.3 5.3 4 0 1.1-1.2 2-2.7 2-1.2 0-2.3-.5-2.8-1.4M12 6.6V8m0 8v1.4"/></svg>';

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
// Lo que se manda al servidor: el monto ya con punto decimal («12,50» → «12.50»); si no se entiende se manda tal cual y el servidor lo rechaza
const normAmount = (raw) => { const cents = parseAmount(raw); return cents === null ? String(raw == null ? '' : raw).replace(/[\s$]/g, '') : centsText(cents); };
const looksLikeCard = (text) => /\d{13,}/.test(String(text || '').replace(/(\d)[ -](?=\d)/g, '$1')); // 13 o más dígitos, aunque vengan en grupos
const pad2 = (n) => String(n).padStart(2, '0');
const localDate = (d) => { const x = d || new Date(); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const dayShift = (days) => { const x = new Date(); x.setDate(x.getDate() + days); return localDate(x); };
const validDate = (text) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && text <= dayShift(1) && text >= dayShift(-365 * 5 + 5);
};
const monthShift = (month, delta) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + delta, 1)); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`; };
const newUid = () => {
    try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch { /* sigue con el azar de abajo */ }
    const bytes = new Uint8Array(16); (window.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};
const VALIDATION = ['AMOUNT', 'KIND', 'CATEGORY', 'ACCOUNT', 'DATE', 'NOTE', 'CARD_NUMBER', 'UID'];

window.MiFin = function MiFin(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const F = {
        status: null, loading: false, error: '', page: 'main', sub: 'res', month: localDate().slice(0, 7), summary: null, mov: null, budgets: null, goals: null, form: null, budgetEdit: '', budgetVal: '', budgetErr: '',
        goalNew: null, goalAdd: null, trend: null, trendTable: false, catsAll: false, items: null, itemTotals: null, itemsErr: '', item: null, itemForm: null, consentChecked: false, queue: { items: [], failed: [] }, syncing: false, syncBlocked: '', seq: 0, currency: 'MXN', retry: 0,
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
            S.modal = null; S.view = ''; S.tab = 'home'; F.form = null; F.page = 'main'; F.seq += 1;
            H.reloadMe();
            return true;
        }
        return H.fail(e, quiet);
    }
    const waiting = () => `<p class="mi-muted">${esc(T(F.status && F.status.offlineCache ? 'f_loading_err' : 'loading'))}</p>`;

    // ---- la cola de capturas sin internet (en este aparato) ----
    // lo guardado en el aparato se vuelve a revisar al leerlo: lo que no tenga la forma de un movimiento se descarta (así un dato dañado no rompe la pantalla)
    const okItem = (it) => !!it && typeof it === 'object' && typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && (it.kind === 'expense' || it.kind === 'income') && (it.kind === 'income' ? INCOME : EXPENSE).includes(it.category)
        && ACCOUNTS.includes(it.account) && typeof it.amount === 'string' && typeof it.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.date) && typeof it.note === 'string';
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            F.queue = { items: Array.isArray(q.items) ? q.items.filter(okItem) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okItem(it) && typeof it.code === 'string') : [] };
        } catch { F.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!F.queue.items.length && !F.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(F.queue)); };
    function cacheStatus(st) { try { H.store.set(sKey(), JSON.stringify({ consent: !!st.consent, currency: st.currency, paused: !!st.paused, active: !!st.active, provider: st.provider || null, daysLeft: st.daysLeft })); } catch { /* sin caché */ } }
    function cachedStatus() { try { const c = JSON.parse(H.store.get(sKey(), '') || 'null'); return c && typeof c === 'object' ? c : null; } catch { return null; } }

    // ---- formato ----
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: F.currency || 'MXN' }).format(cents / 100); } catch { return `$${centsText(Math.abs(cents))}`; } };
    const monthLabel = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(H.locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
    const dayLabel = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
    const catName = (key) => T(`f_c_${key}`);
    const accName = (key) => T(`f_acc_${key}`);
    // Lo que mi-fin-charts.js necesita para dibujar: textos, dinero y meses en el idioma de la persona
    const CH = window.MiFinCharts;
    const monthName = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(H.locale(), { month: 'long', timeZone: 'UTC' }); };
    const monthShort = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(H.locale(), { month: 'short', timeZone: 'UTC' }).replace(/\./g, ''); };
    const numText = (n) => { try { return new Intl.NumberFormat(H.locale(), { maximumFractionDigits: 1 }).format(n); } catch { return String(n); } };
    const chartCtx = () => ({ T, esc, money, catName, monthLabel, monthName, monthShort, num: numText, unitText: (unit, n) => T(unit === 'M' ? 'fg_unit_m' : 'fg_unit_k', { n }) });

    // ---- datos ----
    async function refresh() {
        const seq = ++F.seq;
        F.loading = true; F.error = '';
        try {
            let st;
            try { st = await H.api('GET', '/fin/status'); cacheStatus(st); } catch (e) {
                if (e.code === 'OFFLINE' && cachedStatus()) st = { ...cachedStatus(), offlineCache: true }; else throw e;
            }
            if (seq !== F.seq) return;
            F.status = st; F.currency = st.currency || 'MXN';
            if (st.consent && !st.offlineCache) await loadMonth(seq);
        } catch (e) {
            if (seq !== F.seq) return;
            if (!bad(e, true)) F.error = e.code === 'OFFLINE' ? T('f_loading_err') : H.errText(e);
        } finally { if (seq === F.seq) { F.loading = false; if (S.view === 'fin' && !S.modal) H.render(); } }
    }
    async function loadMonth(seq) {
        const month = F.month;
        const [summary, mov, budgets, goals, trend] = await Promise.all([
            H.api('GET', `/fin/summary?month=${month}`), H.api('GET', `/fin/movements?month=${month}&limit=${PAGE}&offset=0`), H.api('GET', '/fin/budgets'), H.api('GET', '/fin/goals'),
            H.api('GET', `/fin/trend?months=${TREND_MONTHS}&to=${month}`).catch(() => null), // si esta lectura falla, solo falta la tarjeta «Últimos meses»; lo demás se ve igual
        ]);
        if (seq !== undefined && seq !== F.seq) return;
        F.summary = summary; F.mov = mov; F.budgets = budgets.budgets; F.goals = goals.goals; F.trend = trend && Array.isArray(trend.months) ? trend : null;
    }
    async function reloadData(quiet) {
        try { await loadMonth(); } catch (e) { if (!bad(e, true) && !quiet) H.toast(H.errText(e)); }
        if (F.sub === 'mov') loadHist(true);
        if (S.view === 'fin' && !S.modal) H.render();
    }
    // La fila de pestañas se desliza de lado. Cada vez que la pantalla se vuelve a dibujar, vuelve a donde estaba; si acabas de elegir una pestaña (o entrar), se centra la elegida.
    let tabX = 0; let tabCenter = true; let wasMain = false;
    document.addEventListener('scroll', (e) => { const t = e.target; if (t && t.classList && t.classList.contains('fin-scroll')) tabX = t.scrollLeft; }, true);
    function after() {
        const bar = document.querySelector('.fin-scroll');
        if (!bar) { wasMain = false; return; }
        if (!wasMain) tabCenter = true; // la pantalla principal de Finanzas acaba de aparecer (entrar, o volver de un registro)
        wasMain = true;
        if (Math.abs(bar.scrollLeft - tabX) > 1) bar.scrollLeft = tabX;
        const on = bar.querySelector('[aria-pressed="true"]');
        if (!tabCenter || !on) return;
        tabCenter = false;
        const to = Math.max(0, Math.min(bar.scrollWidth - bar.clientWidth, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2));
        const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (Math.abs(to - bar.scrollLeft) > 1) { if (calm || !bar.scrollTo) bar.scrollLeft = to; else bar.scrollTo({ left: to, behavior: 'smooth' }); }
        tabX = to;
    }
    function open() {
        tabX = 0; tabCenter = true;
        S.view = 'fin'; F.page = 'main'; F.sub = 'res'; F.month = localDate().slice(0, 7); F.form = null; F.error = ''; F.item = null; F.itemForm = null; F.items = null; F.itemsErr = '';
        loadQueue();
        const c = cachedStatus();
        if (c && !F.status) { F.status = { ...c, offlineCache: true }; F.currency = c.currency || 'MXN'; F.status.consent = c.consent; F.status.provider = c.provider; }
        H.render(); window.scrollTo(0, 0);
        return refresh().then(() => sync());
    }
    // El Inicio (Gasto / Ingreso): abre Finanzas y, si ya aceptó el aviso de privacidad y no está en pausa, deja listo el formulario de un movimiento nuevo (sin pasar por la pantalla del servicio)
    function quickAdd(kind) {
        const p = open();
        const go = () => {
            if (S.view !== 'fin' || F.page === 'add' || S.modal || !F.status || !F.status.consent || paused()) return;
            startForm(null);
            if (kind === 'income' && F.form) { F.form.kind = 'income'; F.form.category = 'salary'; H.render(); }
        };
        if (F.status && F.status.consent) go(); else p.then(go);
    }

    // ---- cola: enviar lo guardado sin internet (el servidor no duplica si el id se repite) ----
    async function sync() {
        if (F.syncing || !visible() || !F.queue.items.length || offline()) return;
        F.syncing = true; F.syncBlocked = ''; let sent = 0;
        try {
            while (F.queue.items.length) {
                const it = F.queue.items[0];
                try {
                    await H.api('POST', '/fin/movements', { uid: it.uid, kind: it.kind, amount: it.amount, category: it.category, account: it.account, note: it.note, date: it.date, force: true });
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
        if (sent) { H.toast(T('f_sync_done', { n: sent })); if (S.view === 'fin') await reloadData(true); }
        else if (S.view === 'fin') H.render();
    }
    function afterMe() { if (visible()) { loadQueue(); if (F.queue.items.length) sync(); } }
    function reset() { F.status = null; F.summary = null; F.mov = null; F.hist = null; F.histErr = ''; F.filter = 'all'; F.budgets = null; F.goals = null; F.trend = null; F.trendTable = false; F.catsAll = false; F.items = null; F.itemTotals = null; F.itemsErr = ''; F.item = null; F.itemForm = null; F.form = null; F.page = 'main'; F.queue = { items: [], failed: [] }; F.error = ''; F.seq += 1; }
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`finq.${k}`); H.store.del(`fin.status.${k}`); } }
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
    const bar = (pct, over) => `<div class="fin-bar" role="presentation"><i class="${over ? 'over' : ''}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
    const rowHtml = (title, sub, right, rightClass) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><span class="fin-amt ${rightClass || ''}">${esc(right)}</span></div>`;
    const catOptions = (kind, current) => (kind === 'income' ? INCOME : EXPENSE).map((c) => `<option value="${c}" ${c === current ? 'selected' : ''}>${esc(catName(c))}</option>`).join('');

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
    function summaryTab() {
        const s = F.summary;
        if (!s || !CH) return waiting();
        const c = chartCtx(); const today = localDate(); const pos = s.position; const posCount = pos ? Object.values(pos.counts).reduce((a, b) => a + b, 0) : 0;
        // Orden: saldo del mes · egresos por categoría · ingresos por categoría · últimos meses · mis cuentas · mi situación (deudas e inversiones)
        const situation = posCount ? CH.situationCard(pos, c) : '';
        if (!s.movementCount) return `${CH.summaryHero(s, c, { today, canAdd: !paused() })}${CH.accountsCard(s, c)}${situation}`; // todavía no hay nada capturado: solo la invitación, sin tarjetas vacías
        return `${CH.summaryHero(s, c, { today, canAdd: !paused() })}${CH.expenseCard(s, c, { all: F.catsAll })}${CH.incomeCard(s, c, INCOME.concat(LINKED_INCOME))}${CH.trendCard(F.trend, c, { table: F.trendTable, now: F.month === today.slice(0, 7) })}${CH.accountsCard(s, c)}${situation}`;
    }
    function movementRow(m) {
        const sign = m.kind === 'income' ? '+' : '−';
        return `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(m.note || catName(m.category))}</b><span><em class="fin-tag ${m.kind === 'income' ? 'in' : ''}">${esc(T(m.kind === 'income' ? 'f_tag_inc' : 'f_tag_exp'))}</em>${m.item ? `<em class="fin-tag link">${esc(m.note === m.item.name ? T(`f_d_kind_${m.item.kind}`) : m.item.name)}</em>` : ''}${esc(dayLabel(m.date))} · ${esc(catName(m.category))} · ${esc(accName(m.account))}${m.hasReceipt ? ` · ${esc(T('f_with_ticket'))}` : ''}</span></div><span class="fin-amt ${m.kind === 'income' ? 'in' : ''}">${sign}${esc(money(m.amountCents))}</span></div>
            <div class="fin-mov-actions">${paused() || m.item ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-edit" data-id="${m.id}">${esc(T('f_edit'))}</button>`}${m.hasReceipt ? `<button type="button" class="mi-btn small ghost" data-act="fin-ticket" data-id="${m.id}">${esc(T('f_ticket'))}</button>` : ''}<button type="button" class="mi-btn small danger" data-act="fin-del-ask" data-id="${m.id}">${esc(T('f_del'))}</button></div></article>`;
    }
    function pendingRow(it) {
        return `<article class="fin-mov pend"><div class="fin-row"><div class="fin-row-body"><b>${esc(it.note || catName(it.category))}</b><span><em class="fin-tag ${it.kind === 'income' ? 'in' : ''}">${esc(T(it.kind === 'income' ? 'f_tag_inc' : 'f_tag_exp'))}</em>${esc(dayLabel(it.date))} · ${esc(catName(it.category))} · ${esc(accName(it.account))} · ${esc(T('f_pending_tag'))}</span></div><span class="fin-amt ${it.kind === 'income' ? 'in' : ''}">${it.kind === 'income' ? '+' : '−'}${esc(money(parseAmount(it.amount) || 0))}</span></div></article>`;
    }
    // Movimientos = el HISTORIAL (Daniel, 2026-12-15): todos los meses, del más nuevo al más viejo, con el total de ingresos y egresos arriba y un filtro Todos · Ingresos · Egresos.
    function movementsTab() {
        const h = F.hist;
        if (!h) return F.histErr ? `<p class="mi-err" role="alert">${esc(F.histErr)}</p>` : waiting();
        const filter = F.filter || 'all';
        const chips = [['all', 'f_filter_all'], ['income', 'f_filter_inc'], ['expense', 'f_filter_exp']].map(([id, key]) => `<button type="button" data-act="fin-filter" data-value="${id}" aria-pressed="${filter === id}">${esc(T(key))}</button>`).join('');
        const sums = h.totals || { incomeCents: 0, expenseCents: 0 };
        const head = `<section class="mi-card"><h2>${esc(T('f_hist_title'))}</h2>${CH ? CH.totalsBars(sums, chartCtx()) : ''}<div class="fin-chips" role="group" aria-label="${esc(T('f_filter_label'))}">${chips}</div></section>`;
        const pending = F.queue.items.filter((it) => filter === 'all' || it.kind === filter).map(pendingRow).join('');
        let lastMonth = '';
        const rows = h.movements.map((m) => { const mo = String(m.date).slice(0, 7); const title = mo !== lastMonth ? `<h3 class="fin-mon">${esc(monthLabel(mo))}</h3>` : ''; lastMonth = mo; return title + movementRow(m); }).join('');
        const more = h.movements.length < h.total ? `<button type="button" class="mi-btn small ghost" data-act="fin-more">${esc(T('f_more'))}</button>` : '';
        return `${head}<section class="mi-card">${pending}${rows || (pending ? '' : `<p class="mi-muted" style="margin:0">${esc(T('f_hist_empty'))}</p>`)}${more}</section>`;
    }
    function budgetTab() {
        const s = F.summary; const caps = Object.fromEntries((F.budgets || []).map((b) => [b.category, b.amountCents]));
        if (!s || !CH) return waiting();
        const c = chartCtx();
        const spent = Object.fromEntries(s.categories.map((x) => [x.category, x.spentCents]));
        const list = CH.budgetOrder(EXPENSE.map((cat) => ({ category: cat, capCents: caps[cat] || 0, spentCents: spent[cat] || 0 })));
        const hero = CH.budgetHero(s, c, { today: localDate() });
        const rows = list.map((r) => {
            const cat = r.category; const cap = r.capCents; const editing = F.budgetEdit === cat;
            const form = editing ? `<form class="fin-inline" id="mi-fin-bud-form" novalidate><div class="mi-field"><label for="mi-fin-bud-input">${esc(T('f_bud_cap'))}</label><input id="mi-fin-bud-input" type="text" inputmode="decimal" data-ff="budgetVal" autocomplete="off" maxlength="20" value="${esc(F.budgetVal)}"></div>${F.budgetErr ? `<p class="mi-err" role="alert">${esc(F.budgetErr)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn small">${esc(T('f_bud_save'))}</button>${cap ? `<button type="button" class="mi-btn small ghost" data-act="fin-bud-remove">${esc(T('f_bud_remove'))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="fin-bud-cancel">${esc(T('cancel'))}</button></div></form>` : (paused() ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-bud-edit" data-id="${cat}">${esc(T(cap ? 'f_bud_change' : 'f_bud_set'))}</button>`);
            return CH.budgetRow(r, c, form);
        }).join('');
        return `${hero}<section class="mi-card"><h2>${esc(T(hero ? 'fg_bud_by_cat' : 'f_bud_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_bud_sub'))}</p>${list.some((r) => r.capCents > 0) ? CH.budgetLegend(c) : ''}${rows}</section>`;
    }
    function goalsTab() {
        if (!F.goals || !CH) return waiting();
        const goalsHero = CH.goalsHero(F.goals, chartCtx());
        const list = F.goals.map((g) => {
            const pct = Math.round(g.savedCents / g.targetCents * 100); const adding = F.goalAdd && F.goalAdd.id === g.id;
            const addForm = adding ? `<form class="fin-inline" id="mi-fin-goaladd-form" novalidate><div class="mi-field"><label for="mi-fin-goaladd-input">${esc(T('f_goal_add_amount'))}</label><input id="mi-fin-goaladd-input" type="text" inputmode="decimal" data-ff="gAdd" autocomplete="off" maxlength="20" value="${esc(F.goalAdd.amount)}"></div>${F.goalAdd.error ? `<p class="mi-err" role="alert">${esc(F.goalAdd.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn small">${esc(T('f_goal_add'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-goal-add-cancel">${esc(T('cancel'))}</button></div></form>` : '';
            const actions = `<div class="fin-mov-actions">${paused() || pct >= 100 ? '' : `<button type="button" class="mi-btn small" data-act="fin-goal-add-open" data-id="${g.id}">${esc(T('f_goal_add'))}</button>`}<button type="button" class="mi-btn small danger" data-act="fin-goal-del-ask" data-id="${g.id}">${esc(T('f_del'))}</button></div>${addForm}`;
            return CH.goalRow(g, chartCtx(), actions);
        }).join('');
        const g = F.goalNew;
        const newForm = g ? `<form class="mi-card" id="mi-fin-goal-form" novalidate><h3>${esc(T('f_goal_new'))}</h3><div class="mi-field"><label for="mi-fin-g-name">${esc(T('f_goal_name'))}</label><input id="mi-fin-g-name" type="text" data-ff="gName" maxlength="${GOAL_NAME_MAX}" autocomplete="off" value="${esc(g.name)}"></div>
            <div class="mi-field"><label for="mi-fin-g-target">${esc(T('f_goal_target'))}</label><input id="mi-fin-g-target" type="text" inputmode="decimal" data-ff="gTarget" maxlength="20" autocomplete="off" value="${esc(g.target)}"></div>
            <div class="mi-field"><label for="mi-fin-g-saved">${esc(T('f_goal_saved'))}</label><input id="mi-fin-g-saved" type="text" inputmode="decimal" data-ff="gSaved" maxlength="20" autocomplete="off" value="${esc(g.saved)}"></div>
            ${g.error ? `<p class="mi-err" role="alert">${esc(g.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn">${esc(T('f_goal_create'))}</button><button type="button" class="mi-btn ghost" data-act="fin-goal-cancel">${esc(T('cancel'))}</button></div></form>` : (paused() ? '' : `<button type="button" class="mi-btn block" data-act="fin-goal-new">${esc(T('f_goal_new'))}</button>`);
        return `${goalsHero}<section class="mi-card"><h2>${esc(T(goalsHero ? 'fg_goals_each' : 'f_goal_title'))}</h2>${list || `<p class="mi-muted" style="margin:0">${esc(T('f_goal_empty'))}</p>`}</section>${newForm}`;
    }
    function mainView() {
        const st = F.status; const prov = st && st.provider ? st.provider.name : '';
        // La barra de arriba ya dice «Finanzas personales» (Daniel, 2026-12-22: no repetir el nombre debajo): el h1 queda solo para el lector de pantalla (mi-sr) y el acceso a «Espacios» sube a la fila de «‹ Inicio», así no queda una fila suelta
        const head = `<div class="mi-card-title fin-top"><button type="button" class="mi-btn ghost small" data-act="fin-home">‹ ${esc(T('f_home'))}</button>${prov ? `<span class="fin-pill">${esc(T('f_offered_by', { name: prov }))}</span>` : ''}${H.spaceEntry && st && st.consent ? H.spaceEntry() : ''}</div><h1 class="mi-sr">${esc(T('f_title'))}</h1>`;
        if (!st) return `<main class="mi-main">${head}${F.error ? `<p class="mi-err" role="alert">${esc(F.error)}</p><button type="button" class="mi-btn block" data-act="fin-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const banner = st.paused ? `<div class="fin-banner" role="status"><b>${esc(T('f_paused_title'))}</b> ${esc(T('f_paused_body', { n: st.daysLeft == null ? KEEP_DAYS : st.daysLeft }))}</div>` : '';
        const off = offline() ? `<p class="mi-note" role="status">${esc(T('f_offline'))}</p>` : '';
        if (!st.consent) return `<main class="mi-main">${head}${banner}${off}${consentView()}</main>`;
        const tabs = [['res', 'f_tab_res'], ['mov', 'f_tab_mov'], ['pre', 'f_tab_pre'], ['met', 'f_tab_met'], ['debt', 'f_tab_debt'], ['inv', 'f_tab_inv'], ['loan', 'f_tab_loan']].map(([id, key]) => `<button type="button" data-act="fin-sub" data-value="${id}" aria-pressed="${F.sub === id}">${esc(T(key))}</button>`).join('');
        const monthBar = F.sub === 'res' || F.sub === 'pre' ? `<div class="fin-month"><button type="button" class="mi-icon-btn" data-act="fin-month" data-delta="-1" aria-label="${esc(T('f_prev'))}">‹</button><strong>${esc(monthLabel(F.month))}</strong><button type="button" class="mi-icon-btn" data-act="fin-month" data-delta="1" aria-label="${esc(T('f_next_m'))}" ${F.month >= localDate().slice(0, 7) ? 'disabled' : ''}>›</button></div>` : '';
        const body = F.sub === 'res' ? summaryTab() : F.sub === 'mov' ? movementsTab() : F.sub === 'pre' ? budgetTab() : isItemSub(F.sub) ? itemsTab(F.sub) : goalsTab();
        const emptyRes = F.sub === 'res' && !!F.summary && !F.summary.movementCount; // la pantalla vacía del Resumen ya trae su botón grande
        const add = st.paused || isItemSub(F.sub) || emptyRes ? '' : `<button type="button" class="mi-btn block fin-add" data-act="fin-add">${esc(T('f_add_btn'))}</button>`; // en pausa no hay botón: el aviso de arriba ya lo explica
        return `<main class="mi-main">${head}${banner}${off}${pendingBox()}<div class="fin-tabs fin-scroll" role="group">${tabs}</div>${(F.sub === 'res' || F.sub === 'mov') && window.MiReports ? window.MiReports.button('finance') : ''}${monthBar}${F.error ? `<p class="mi-err" role="alert">${esc(F.error)}</p>` : ''}${body}${add}
            <section class="mi-card"><h3>${esc(T('f_data_title'))}</h3><p class="mi-muted" style="margin:0">${esc(T('f_data_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="fin-download">${esc(T('f_download'))}</button><button type="button" class="mi-btn danger block" data-act="fin-data-ask">${esc(T('f_del_data'))}</button></section></main>`;
    }
    // ---- deudas, inversiones y préstamos (Daniel, 2026-12-15) ----
    // Cuatro tipos de registro: deuda, inversión, préstamo adquirido (me prestaron) y préstamo ofrecido (yo presté). Crear el registro NO toca Movimientos; un abono, cobro, aporte o retiro SÍ se anota también ahí (el servidor lo crea y lo liga).
    // Estas escrituras necesitan conexión (no entran a la cola sin internet). Lo pagado, cobrado y el valor siempre vienen calculados del servidor.
    const dateLabel = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const rangeDateOk = (text, max) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && text >= '1990-01-01' && text <= max; };
    const ofKind = (kind) => (F.items || []).filter((it) => it.kind === kind);
    async function loadItems(quiet) {
        try { const out = await H.api('GET', '/fin/items'); F.items = out.items; F.itemTotals = out.totals; F.itemsErr = ''; } catch (e) { if (bad(e, true)) return; if (!quiet || !F.items) F.itemsErr = H.errText(e); }
        if (S.view === 'fin' && !S.modal) H.render();
    }
    async function loadItem(quiet) {
        const cur = F.item; if (!cur) return; const id = cur.id;
        try { const out = await H.api('GET', `/fin/items/${encodeURIComponent(id)}`); if (!F.item || F.item.id !== id) return; F.item.data = out; F.item.err = ''; } catch (e) {
            if (bad(e, true) || !F.item || F.item.id !== id) return;
            if (e.code === 'NOT_FOUND') { F.item = null; F.page = 'main'; if (!isItemSub(F.sub)) F.sub = 'debt'; H.toast(T('f_d_gone')); loadItems(true); return; }
            if (!quiet || !F.item.data) F.item.err = H.errText(e);
        }
        if (S.view === 'fin' && !S.modal) H.render();
    }
    function itemRow(it) {
        const inv = it.kind === 'invest'; const overdue = !it.closed && it.due && it.due < localDate();
        const doneKey = inv ? 'f_d_tag_closed' : (it.kind === 'loan_out' ? 'f_d_tag_collected' : 'f_d_tag_paid');
        const tags = `${it.closed ? `<em class="fin-tag in">${esc(T(doneKey))}</em>` : ''}${overdue ? `<em class="fin-tag bad">${esc(T('f_d_tag_overdue'))}</em>` : ''}`;
        const sub = [it.who, inv ? T('f_d_invested_of', { amount: money(it.investedCents) }) : T('f_d_of', { amount: money(it.amountCents) }), !it.closed && it.due ? T('f_d_due', { date: dateLabel(it.due) }) : ''].filter(Boolean).join(' · ');
        const right = inv ? (it.closed ? money(it.withdrawnCents) : money(it.valueCents)) : (it.closed ? money(it.amountCents) : money(it.remainingCents));
        const progress = inv ? '' : bar(it.amountCents ? it.settledCents / it.amountCents * 100 : 0, false);
        return `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(it.name)}</b><span>${tags}${esc(sub)}</span></div><span class="fin-amt">${esc(right)}</span></div>${progress}<div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="fin-item-open" data-id="${it.id}">${esc(T('open'))}</button></div></article>`;
    }
    const ITEM_SUB = { debt: ['debt'], inv: ['invest'], loan: ['loan_in', 'loan_out'] }; // qué registros muestra cada pestaña
    const isItemSub = (v) => Object.prototype.hasOwnProperty.call(ITEM_SUB, v);
    const subOfKind = (kind) => (kind === 'invest' ? 'inv' : kind === 'loan_in' || kind === 'loan_out' ? 'loan' : 'debt');
    function itemsTab(sub) {
        if (!F.items) return F.itemsErr ? `<p class="mi-err" role="alert">${esc(F.itemsErr)}</p><button type="button" class="mi-btn small ghost" data-act="fin-items-retry">${esc(T('retry'))}</button>` : waiting();
        const list = (kind) => { const l = ofKind(kind); return l.length ? l.map(itemRow).join('') : `<p class="mi-muted" style="margin:0">${esc(T(`f_d_empty_${kind}`))}</p>`; };
        const add = (kind) => (paused() ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-item-new" data-value="${kind}">${esc(T(`f_d_add_${kind}`))}</button>`);
        const debts = `<section class="mi-card"><h2>${esc(T('f_d_debts'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_d_debts_sub'))}</p>${list('debt')}${add('debt')}</section>`;
        const invs = `<section class="mi-card"><h2>${esc(T('f_d_invs'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_d_invs_sub'))}</p>${list('invest')}${add('invest')}</section>`;
        const loans = `<section class="mi-card"><h2>${esc(T('f_d_loans'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_d_loans_sub'))}</p><h3 class="fin-mon">${esc(T('f_d_loan_in'))}</h3>${list('loan_in')}${add('loan_in')}<h3 class="fin-mon">${esc(T('f_d_loan_out'))}</h3>${list('loan_out')}${add('loan_out')}</section>`;
        const dl = F.items.length ? `<button type="button" class="mi-btn ghost block" data-act="fin-download-items">${esc(T('f_d_download'))}</button>` : '';
        return `${sub === 'inv' ? invs : sub === 'loan' ? loans : debts}${dl}`; // «Mi situación» (el neto de todo) queda en el Resumen
    }
    const outRole = (role) => role === 'pay' || role === 'add';
    function itemView() {
        const cur = F.item; const d = cur.data;
        const back = (it) => `<div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="fin-item-back">‹ ${esc(T('f_d_back'))}</button>${it ? `<span class="fin-pill">${esc(T(`f_d_kind_${it.kind}`))}</span>` : ''}</div>`;
        if (!d) return `<main class="mi-main">${back(null)}${cur.err ? `<p class="mi-err" role="alert">${esc(cur.err)}</p><button type="button" class="mi-btn block" data-act="fin-item-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const it = d.item; const inv = it.kind === 'invest'; const open = !paused();
        const detail = (label, value) => (value ? rowHtml(label, value, '') : '');
        let numbers;
        if (inv) {
            numbers = `${rowHtml(T('f_d_invested'), '', money(it.investedCents))}${rowHtml(T('f_d_cur_value'), T(it.valueSet ? 'f_d_value_set' : 'f_d_value_calc'), money(it.valueCents))}${it.withdrawnCents ? rowHtml(T('f_d_withdrawn'), '', money(it.withdrawnCents), 'in') : ''}${rowHtml(T(it.gainCents >= 0 ? 'f_d_gain' : 'f_d_loss'), '', money(Math.abs(it.gainCents)), it.gainCents >= 0 ? 'in' : 'bad')}`;
        } else {
            const pct = it.amountCents ? Math.round(it.settledCents / it.amountCents * 100) : 0;
            numbers = `${rowHtml(T(`f_d_amount_${it.kind}`), '', money(it.amountCents))}${rowHtml(T(it.kind === 'loan_out' ? 'f_d_settled_collect' : 'f_d_settled_pay'), '', money(it.settledCents), 'in')}${rowHtml(T('f_d_remaining'), it.closed ? T(it.kind === 'loan_out' ? 'f_d_tag_collected' : 'f_d_tag_paid') : '', money(it.remainingCents))}${bar(pct, false)}`;
        }
        const roles = inv ? ['add', 'withdraw'] : it.kind === 'loan_out' ? ['collect'] : ['pay'];
        const actions = `<div class="fin-mov-actions">${open ? `${it.closed && !inv ? '' : roles.map((r) => `<button type="button" class="mi-btn small" data-act="fin-ev-open" data-value="${r}">${esc(T(`f_d_do_${r}`))}</button>`).join('')}${inv ? `<button type="button" class="mi-btn small ghost" data-act="fin-val-open">${esc(T('f_d_do_value'))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="fin-item-edit">${esc(T('f_d_edit'))}</button>` : ''}</div>`;
        const summary = `<section class="mi-card">${numbers}${detail(T(`f_d_who_${it.kind}`), it.who)}${detail(T('f_d_start'), dateLabel(it.start))}${detail(T('f_d_due_lbl'), it.due ? dateLabel(it.due) : '')}${detail(T('f_d_note_lbl'), it.note)}${open ? actions : ''}</section>`;
        const ev = cur.ev; let evForm = '';
        if (ev) {
            const out = outRole(ev.role);
            evForm = `<form class="mi-card" id="mi-fin-ev-form" novalidate><h3>${esc(T(`f_d_do_${ev.role}`))}</h3>
                <div class="mi-field"><label for="mi-fin-ev-amount">${esc(T('f_d_ev_amount'))}</label><input id="mi-fin-ev-amount" class="fin-big" type="text" inputmode="decimal" data-ff="eAmount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(ev.amount)}"></div>
                <div class="mi-field"><label for="mi-fin-ev-acc">${esc(T(out ? 'f_d_ev_acc_out' : 'f_d_ev_acc_in'))}</label><select id="mi-fin-ev-acc" data-ff="eAccount">${ACCOUNTS.map((a) => `<option value="${a}" ${a === ev.account ? 'selected' : ''}>${esc(accName(a))}</option>`).join('')}</select></div>
                <div class="mi-field"><label for="mi-fin-ev-date">${esc(T('f_d_ev_date'))}</label><input id="mi-fin-ev-date" type="date" data-ff="eDate" max="${dayShift(1)}" value="${esc(ev.date)}"></div>
                <div class="mi-field"><label for="mi-fin-ev-note">${esc(T('f_d_ev_note'))}</label><input id="mi-fin-ev-note" type="text" data-ff="eNote" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(ev.note)}"><span class="mi-muted">${esc(T('f_d_nocard'))}</span></div>
                <p class="mi-muted" style="margin:0">${esc(T(out ? 'f_d_ev_hint_out' : 'f_d_ev_hint_in'))}</p>${ev.error ? `<p class="mi-err" role="alert">${esc(ev.error)}</p>` : ''}
                <div class="mi-actions"><button type="submit" class="mi-btn" ${ev.busy ? 'disabled' : ''}>${esc(T(ev.busy ? 'f_saving' : 'f_d_ev_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-ev-cancel">${esc(T('cancel'))}</button></div></form>`;
        }
        const val = cur.val;
        const valForm = val ? `<form class="mi-card" id="mi-fin-val-form" novalidate><h3>${esc(T('f_d_val_title'))}</h3><div class="mi-field"><label for="mi-fin-val-input">${esc(T('f_d_val_label'))}</label><input id="mi-fin-val-input" class="fin-big" type="text" inputmode="decimal" data-ff="vValue" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(val.value)}"><span class="mi-muted">${esc(T('f_d_val_hint'))}</span></div>${val.error ? `<p class="mi-err" role="alert">${esc(val.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn" ${val.busy ? 'disabled' : ''}>${esc(T('f_d_val_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-val-cancel">${esc(T('cancel'))}</button></div></form>` : '';
        const hist = d.events.length ? d.events.map((e) => { const out = outRole(e.role); return `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(e.note || T(`f_d_ev_${e.role}`))}</b><span><em class="fin-tag ${out ? '' : 'in'}">${esc(T(`f_d_ev_${e.role}`))}</em>${esc(dayLabel(e.date))} · ${esc(accName(e.account))}</span></div><span class="fin-amt ${out ? '' : 'in'}">${out ? '−' : '+'}${esc(money(e.amountCents))}</span></div><div class="fin-mov-actions"><button type="button" class="mi-btn small danger" data-act="fin-ev-del-ask" data-id="${e.id}">${esc(T('f_d_ev_del'))}</button></div></article>`; }).join('') : `<p class="mi-muted" style="margin:0">${esc(T('f_d_hist_empty'))}</p>`;
        return `<main class="mi-main">${back(it)}<h1>${esc(it.name)}</h1>${summary}${evForm}${valForm}<section class="mi-card"><h2>${esc(T('f_d_hist'))}</h2>${hist}</section><button type="button" class="mi-btn danger block" data-act="fin-item-del-ask">${esc(T('f_d_delete'))}</button></main>`;
    }
    const blankItemForm = (kind) => ({ id: null, kind, name: '', who: '', amount: '', start: localDate(), due: '', value: '', note: '', error: '', busy: false });
    function startItemEdit(it) {
        F.itemForm = { id: it.id, kind: it.kind, name: it.name, who: it.who, amount: centsText(it.amountCents), start: it.start, due: it.due || '', value: it.kind === 'invest' && it.valueSet ? centsText(it.valueCents) : '', note: it.note, error: '', busy: false };
        F.page = 'itemform'; H.render(); window.scrollTo(0, 0);
    }
    function itemFormView() {
        const f = F.itemForm; const kind = f.kind; const inv = kind === 'invest';
        return `<main class="mi-main"><div class="mi-card-title"><h1>${esc(T(f.id ? 'f_d_form_edit' : `f_d_form_${kind}`))}</h1><button type="button" class="mi-btn ghost small" data-act="fin-item-form-back">${esc(T('back'))}</button></div>
            <form class="mi-card" id="mi-fin-item-form" novalidate>
                <div class="mi-field"><label for="mi-fin-i-name">${esc(T('f_d_name'))}</label><input id="mi-fin-i-name" type="text" data-ff="iName" maxlength="${ITEM_NAME_MAX}" autocomplete="off" value="${esc(f.name)}"><span class="mi-muted">${esc(T('f_d_name_hint'))}</span></div>
                <div class="mi-field"><label for="mi-fin-i-who">${esc(T(`f_d_who_l_${kind}`))}</label><input id="mi-fin-i-who" type="text" data-ff="iWho" maxlength="${ITEM_NAME_MAX}" autocomplete="off" value="${esc(f.who)}"></div>
                <div class="mi-field"><label for="mi-fin-i-amount">${esc(T(`f_d_amount_${kind}`))}</label><input id="mi-fin-i-amount" class="fin-big" type="text" inputmode="decimal" data-ff="iAmount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}"></div>
                <div class="mi-field"><label for="mi-fin-i-start">${esc(T('f_d_start_l'))}</label><input id="mi-fin-i-start" type="date" data-ff="iStart" min="1990-01-01" max="${dayShift(1)}" value="${esc(f.start)}"></div>
                ${inv ? `<div class="mi-field"><label for="mi-fin-i-value">${esc(T('f_d_value_l'))}</label><input id="mi-fin-i-value" type="text" inputmode="decimal" data-ff="iValue" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.value)}"><span class="mi-muted">${esc(T('f_d_value_form_hint'))}</span></div>` : `<div class="mi-field"><label for="mi-fin-i-due">${esc(T('f_d_due_l'))}</label><input id="mi-fin-i-due" type="date" data-ff="iDue" min="1990-01-01" max="2100-12-31" value="${esc(f.due)}"></div>`}
                <div class="mi-field"><label for="mi-fin-i-note">${esc(T('f_d_note_l'))}</label><input id="mi-fin-i-note" type="text" data-ff="iNote" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('f_d_nocard'))}</span></div>
                <p class="mi-muted" style="margin:0">${esc(T('f_d_form_hint'))}</p>${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'f_d_save'))}</button></form></main>`;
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
        if (!rangeDateOk(f.start, dayShift(1))) return fail('e_ITEM_DATE');
        if (f.kind !== 'invest' && f.due && !rangeDateOk(f.due, '2100-12-31')) return fail('e_ITEM_DUE');
        if (f.kind === 'invest' && f.value.trim() && parseAmount(f.value) === null) return fail('e_AMOUNT');
        if (Array.from(note).length > NOTE_MAX) return fail('e_NOTE');
        const body = { name, who, amount: normAmount(f.amount), start: f.start, note, ...(f.kind === 'invest' ? { value: f.value.trim() ? normAmount(f.value) : '' } : { due: f.due || '' }) };
        if (!f.id) body.kind = f.kind;
        f.error = ''; f.busy = true; H.render();
        try {
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/items/${encodeURIComponent(f.id)}` : '/fin/items', body);
            F.itemForm = null; H.toast(T(f.id ? 'f_d_updated' : 'f_d_created'));
            if (f.id && F.item) { F.item.data = out; F.page = 'item'; H.render(); loadItems(true); } else { F.page = 'main'; F.sub = subOfKind(f.kind); H.render(); loadItems(true); }
            reloadData(true);
        } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
    }
    function openEv(role) {
        if (!F.item) return;
        F.item.ev = { role, uid: newUid(), amount: '', account: 'cash', date: localDate(), note: '', error: '', busy: false }; F.item.val = null; H.render();
        setTimeout(() => { const el = document.getElementById('mi-fin-ev-amount'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 0);
    }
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
            if (F.item && F.item.id === id) { F.item.data = { item: out.item, events: out.events }; F.item.ev = null; }
            H.toast(T('f_d_ev_saved')); H.render(); reloadData(true);
        } catch (e) { if (bad(e, true)) return; ev.busy = false; ev.error = H.errText(e); H.render(); }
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
            if (F.item && F.item.id === id) { F.item.data = out; F.item.val = null; }
            H.toast(T('f_d_val_saved')); H.render(); reloadData(true);
        } catch (e) { if (bad(e, true)) return; val.busy = false; val.error = H.errText(e); H.render(); }
    }
    async function deleteEvent(eid) {
        S.modal = null; const id = F.item && F.item.id; if (!id) { H.render(); return; }
        try { const out = await H.api('DELETE', `/fin/items/${encodeURIComponent(id)}/events/${encodeURIComponent(eid)}`); if (F.item && F.item.id === id) F.item.data = out; H.toast(T('f_d_ev_deleted')); } catch (e) { if (bad(e)) return; }
        H.render(); reloadData(true);
    }
    async function deleteItem() {
        S.modal = null; const id = F.item && F.item.id; if (!id) { H.render(); return; }
        const back = F.item.data && F.item.data.item ? subOfKind(F.item.data.item.kind) : (isItemSub(F.sub) ? F.sub : 'debt');
        try { await H.api('DELETE', `/fin/items/${encodeURIComponent(id)}`); H.toast(T('f_d_deleted')); F.item = null; F.page = 'main'; F.sub = back; F.items = null; H.render(); loadItems(true); reloadData(true); } catch (e) { if (bad(e)) return; H.render(); }
    }
    async function downloadItems() {
        try {
            const res = await H.rawGet(`/fin/export-items?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-debts-and-investments.csv' : 'mis-deudas-e-inversiones.csv';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('f_downloaded'));
        } catch (e) { if (!bad(e)) { /* ya se avisó */ } }
    }

    // ---- registrar / editar un movimiento ----
    function blankForm() { return { id: null, uid: newUid(), kind: 'expense', amount: '', category: 'food', account: 'cash', note: '', date: localDate(), receipt: '', hadReceipt: false, removeReceipt: false, error: '', busy: false, dup: null, qNote: '' }; }
    function formView() {
        const f = F.form; const income = f.kind === 'income';
        const seg = `<div class="mi-seg" role="group" aria-label="${esc(T('f_kind_label'))}"><button type="button" data-act="fin-kind" data-value="expense" aria-pressed="${!income}">${esc(T('f_kind_exp'))}</button><button type="button" data-act="fin-kind" data-value="income" aria-pressed="${income}">${esc(T('f_kind_inc'))}</button></div>`;
        const quincena = income ? `<div class="mi-field"><span class="mi-label">${esc(T('f_quincena'))}</span><div class="mi-photo-row"><button type="button" class="mi-btn small ghost" data-act="fin-q" data-value="1">${esc(T('f_q1'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-q" data-value="2">${esc(T('f_q2'))}</button></div>${f.qNote ? `<span class="mi-muted">${esc(f.qNote)}</span>` : ''}</div>` : '';
        const hasPhoto = f.receipt || (f.hadReceipt && !f.removeReceipt);
        const photo = `<div class="mi-field">${f.receipt ? `<img class="fin-thumb" src="${esc(f.receipt)}" alt="${esc(T('f_ticket'))}">` : ''}<div class="mi-photo-row"><button type="button" class="mi-btn small ghost" data-act="fin-photo-pick" ${offline() ? 'disabled' : ''}>${esc(T(hasPhoto ? 'f_photo_change' : 'f_photo_add'))}</button>${hasPhoto ? `<button type="button" class="mi-btn small ghost" data-act="fin-photo-clear">${esc(T('f_photo_remove'))}</button>` : ''}</div>${offline() ? `<span class="mi-muted">${esc(T('f_photo_off'))}</span>` : ''}</div>`;
        const dup = f.dup ? `<div class="fin-warn" role="alert"><b>${esc(T('f_dup_title'))}</b> ${esc(T('f_dup_text', { amount: money(f.dup.amountCents), cat: catName(f.dup.category) }))}<div class="mi-actions"><button type="button" class="mi-btn small ghost" data-act="fin-dup-same">${esc(T('f_dup_same'))}</button><button type="button" class="mi-btn small" data-act="fin-dup-other">${esc(T('f_dup_other'))}</button></div></div>` : '';
        return `<main class="mi-main"><div class="mi-card-title"><h1>${esc(T(f.id ? 'f_edit_title' : 'f_add_title'))}</h1><button type="button" class="mi-btn ghost small" data-act="fin-add-back">${esc(T('back'))}</button></div>
            <form class="mi-card" id="mi-fin-form" novalidate>${seg}
                <div class="mi-field"><label for="mi-fin-amount">${esc(T('f_amount'))}</label><input id="mi-fin-amount" class="fin-big" type="text" inputmode="decimal" data-ff="amount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}"></div>
                <div class="mi-field"><label for="mi-fin-cat">${esc(T('f_cat'))}</label><select id="mi-fin-cat" data-ff="category">${catOptions(f.kind, f.category)}</select></div>
                <div class="mi-field"><label for="mi-fin-acc">${esc(T('f_acc'))}</label><select id="mi-fin-acc" data-ff="account">${ACCOUNTS.map((a) => `<option value="${a}" ${a === f.account ? 'selected' : ''}>${esc(accName(a))}</option>`).join('')}</select></div>
                <div class="mi-field"><label for="mi-fin-note">${esc(T('f_note'))}</label><input id="mi-fin-note" type="text" data-ff="note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('f_note_hint'))}</span></div>
                <div class="mi-field"><label for="mi-fin-date">${esc(T('f_date'))}</label><input id="mi-fin-date" type="date" data-ff="date" max="${dayShift(1)}" value="${esc(f.date)}"></div>
                ${quincena}${photo}${dup}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" id="mi-fin-save" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'f_save'))}</button></form></main>`;
    }
    function view() { if (F.page === 'add' && F.form) return formView(); if (F.page === 'item' && F.item) return itemView(); if (F.page === 'itemform' && F.itemForm) return itemFormView(); return mainView(); }

    // ---- ventanas ----
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        if (m.type === 'fin-del') return shell(`<h2>${esc(T('f_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-goaldel') return shell(`<h2>${esc(T('f_goal_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-goal-del-do" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-logout') return shell(`<h2>${esc(T('f_logout_title', { n: m.n }))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_logout_body'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('f_logout_cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-logout-do">${esc(T('f_logout_yes'))}</button></div>`);
        if (m.type === 'fin-queue') return shell(`<h2>${esc(T('f_pending_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-queue-discard-do">${esc(T('f_pending_discard'))}</button></div>`);
        if (m.type === 'fin-ticket') return shell(`<h2>${esc(T('f_ticket_title'))}</h2><div class="fin-ticket">${m.image ? `<img src="${esc(m.image)}" alt="${esc(T('f_ticket_title'))}">` : `<div class="mi-loading"><div class="mi-spin" role="status"></div></div>`}</div>${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('close'))}</button>${paused() ? '' : `<button type="button" class="mi-btn danger" data-act="fin-ticket-del" data-id="${esc(m.id)}">${esc(T('f_ticket_remove'))}</button>`}</div>`);
        if (m.type === 'fin-evdel') return shell(`<h2>${esc(T('f_d_ev_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-ev-del-do" data-id="${esc(m.id)}">${esc(T('f_d_ev_del_yes'))}</button></div>`);
        if (m.type === 'fin-itemdel') return shell(`<h2>${esc(T('f_d_del_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="fin-item-del-do">${esc(T('f_d_del_yes'))}</button></div>`);
        if (m.type === 'fin-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-fin-data-form" role="dialog" aria-modal="true"><h2>${esc(T('f_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('f_del_data_ask'))}</p><div class="mi-field"><label for="mi-fin-data-pin">${esc(T('fPin'))}</label><input id="mi-fin-data-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-fin-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="mi-btn danger">${esc(T('f_del_data_btn'))}</button></div></form></div>`;
        return '';
    }

    // ---- acciones ----
    function startForm(movement) {
        const f = blankForm();
        if (movement) Object.assign(f, { id: movement.id, uid: movement.uid, kind: movement.kind, amount: centsText(movement.amountCents), category: movement.category, account: movement.account, note: movement.note, date: movement.date, hadReceipt: !!movement.hasReceipt });
        F.form = f; F.page = 'add'; H.render(); window.scrollTo(0, 0);
    }
    function validateForm(f) {
        if (parseAmount(f.amount) === null) return 'e_AMOUNT';
        if (!validDate(f.date)) return 'e_DATE';
        if (Array.from(f.note).length > NOTE_MAX) return 'e_NOTE';
        if (looksLikeCard(f.note)) return 'e_CARD_NUMBER';
        return '';
    }
    const sameDay = (a, f) => a.kind === f.kind && a.category === f.category && a.date === f.date && parseAmount(a.amount) === parseAmount(f.amount);
    const payloadOf = (f, force) => ({ uid: f.uid, kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, note: f.note, date: f.date, ...(force ? { force: true } : {}) });
    // pone el ticket (foto) de un movimiento ya guardado; si falla se avisa pero el movimiento queda
    async function uploadReceipt(id, f) {
        try {
            if (f.receipt) await H.api('PUT', `/fin/receipts/${encodeURIComponent(id)}`, { image: f.receipt });
            else if (f.removeReceipt && f.hadReceipt) await H.api('DELETE', `/fin/receipts/${encodeURIComponent(id)}`);
        } catch (e) { if (!bad(e, true)) H.toast(T('f_photo_failed')); }
    }
    async function saveForm(force) {
        const f = F.form; if (!f || f.busy) return;
        const bad = validateForm(f);
        if (bad) { f.error = T(bad); H.render(); return; }
        f.error = ''; f.dup = null;
        if (f.id) {
            if (offline()) { f.error = T('f_edit_offline'); H.render(); return; }
            f.busy = true; H.render();
            try {
                await H.api('PUT', `/fin/movements/${encodeURIComponent(f.id)}`, { kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, note: f.note, date: f.date });
                await uploadReceipt(f.id, f);
                F.form = null; F.page = 'main'; H.toast(T('f_edited')); H.render(); reloadData(true);
            } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
            return;
        }
        // el aviso «¿Es el mismo?» también funciona sin internet: se compara con lo ya cargado y con lo pendiente
        if (!force) {
            const local = (F.mov && F.mov.movements.find((m) => m.kind === f.kind && m.category === f.category && m.date === f.date && m.amountCents === parseAmount(f.amount))) || F.queue.items.find((it) => sameDay(it, f));
            if (local && (offline() || F.queue.items.includes(local))) { f.dup = { amountCents: parseAmount(f.amount), category: f.category }; H.render(); return; }
        }
        if (offline()) { enqueue(f); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/fin/movements', payloadOf(f, force));
            await uploadReceipt(out.movement.id, f);
            F.form = null; F.page = 'main'; H.toast(T('f_saved')); H.render(); reloadData(true);
        } catch (e) {
            if (e.code === 'OFFLINE') { f.busy = false; enqueue(f); return; }
            if (bad(e, true)) return;
            f.busy = false;
            if (e.code === 'DUPLICATE_SUSPECT' && e.existing) f.dup = { amountCents: e.existing.amountCents, category: e.existing.category }; else f.error = H.errText(e);
            H.render();
        }
    }
    function enqueue(f) {
        if (!F.queue.items.some((it) => it.uid === f.uid)) F.queue.items.push({ uid: f.uid, kind: f.kind, amount: normAmount(f.amount), category: f.category, account: f.account, note: f.note, date: f.date, ts: Date.now() });
        saveQueue(); F.form = null; F.page = 'main'; F.sub = 'mov'; H.toast(T('f_saved_offline')); H.render();
    }
    function quincena(which) {
        const f = F.form; if (!f) return;
        const base = validDate(f.date) ? f.date.slice(0, 7) : localDate().slice(0, 7); const [y, m] = base.split('-').map(Number);
        const day = which === '1' ? 15 : new Date(Date.UTC(y, m, 0)).getUTCDate();
        let date = `${base}-${pad2(day)}`; f.qNote = '';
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
    async function download() {
        try {
            const res = await H.rawGet(`/fin/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-movements.csv' : 'mis-movimientos.csv';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('f_downloaded'));
        } catch (e) { if (!bad(e)) { /* ya se avisó */ } }
    }
    async function deleteMovement(id) {
        S.modal = null;
        try { await H.api('DELETE', `/fin/movements/${encodeURIComponent(id)}`); H.toast(T('f_deleted')); } catch (e) { if (bad(e)) return; }
        H.render(); reloadData(true);
    }
    async function showTicket(id) {
        S.modal = { type: 'fin-ticket', id, image: '', error: '' }; H.render();
        try { const out = await H.api('GET', `/fin/receipts/${encodeURIComponent(id)}`); if (S.modal && S.modal.type === 'fin-ticket') { S.modal.image = out.image; H.render(); } } catch (e) { if (bad(e, true)) return; if (S.modal) { S.modal.error = H.errText(e); H.render(); } }
    }
    async function removeTicket(id) {
        try { await H.api('DELETE', `/fin/receipts/${encodeURIComponent(id)}`); S.modal = null; H.toast(T('f_ticket_removed')); H.render(); reloadData(true); } catch (e) { if (bad(e, true)) return; if (S.modal) { S.modal.error = H.errText(e); H.render(); } }
    }
    async function submitConsent() {
        const err = document.getElementById('mi-fin-consent-err'); const go = document.getElementById('mi-fin-consent-go');
        if (!F.consentChecked) { err.textContent = T('e_CONSENT'); err.hidden = false; return; }
        go.disabled = true;
        try { const st = await H.api('POST', '/fin/consent', { accept: true }); cacheStatus(st); F.status = st; F.currency = st.currency || 'MXN'; await loadMonth(); H.render(); } catch (e) { go.disabled = false; if (!bad(e, true)) { err.textContent = H.errText(e); err.hidden = false; } }
    }
    async function submitBudget() {
        const cat = F.budgetEdit; const val = F.budgetVal.trim();
        if (val && parseAmount(val) === null) { F.budgetErr = T('e_AMOUNT'); H.render(); return; }
        try { const out = await H.api('PUT', '/fin/budgets', { category: cat, amount: val ? normAmount(val) : null }); F.budgets = out.budgets; F.budgetEdit = ''; F.budgetErr = ''; H.toast(T(val ? 'f_bud_saved' : 'f_bud_removed')); H.render(); reloadData(true); } catch (e) { if (bad(e, true)) return; F.budgetErr = H.errText(e); H.render(); }
    }
    async function submitGoal() {
        const g = F.goalNew;
        if (!g.name.trim() || Array.from(g.name).length > GOAL_NAME_MAX) { g.error = T('e_GOAL_NAME'); H.render(); return; }
        if (looksLikeCard(g.name)) { g.error = T('e_CARD_NUMBER'); H.render(); return; }
        if (parseAmount(g.target) === null || (g.saved.trim() && parseAmount(g.saved) === null)) { g.error = T('e_AMOUNT'); H.render(); return; }
        try { await H.api('POST', '/fin/goals', { name: g.name, target: normAmount(g.target), ...(g.saved.trim() ? { saved: normAmount(g.saved) } : {}) }); F.goalNew = null; H.toast(T('f_goal_created')); await reloadData(true); } catch (e) { if (bad(e, true)) return; g.error = H.errText(e); H.render(); }
    }
    async function submitGoalAdd() {
        const a = F.goalAdd;
        if (parseAmount(a.amount) === null) { a.error = T('e_AMOUNT'); H.render(); return; }
        try { await H.api('PUT', `/fin/goals/${encodeURIComponent(a.id)}`, { add: normAmount(a.amount) }); F.goalAdd = null; H.toast(T('f_goal_added')); await reloadData(true); } catch (e) { if (bad(e, true)) return; a.error = H.errText(e); H.render(); }
    }
    async function submitData() {
        const err = document.getElementById('mi-fin-data-err'); err.hidden = true;
        try {
            await H.api('DELETE', '/fin/data', { pin: document.getElementById('mi-fin-data-pin').value });
            const inFin = S.view === 'fin'; // se borró desde Finanzas o desde «Yo» (Mis datos de Finanzas)
            S.modal = null; purgeLocal(); F.queue = { items: [], failed: [] }; F.status = null; F.summary = null; F.mov = null; F.budgets = null; F.goals = null; F.trend = null; F.items = null; F.item = null; F.itemForm = null; F.form = null; F.page = 'main';
            H.toast(T('f_del_data_done'));
            if (inFin) open(); else { H.render(); H.reloadMe(); } // desde «Yo» no se abre el servicio: solo se vuelve a leer la cuenta para que «Mis datos de Finanzas» desaparezca
        } catch (e) { if (bad(e, true)) return; err.textContent = H.errText(e); err.hidden = false; }
    }
    function changeMonth(delta) {
        const next = monthShift(F.month, delta); if (next > localDate().slice(0, 7)) return;
        F.month = next; F.summary = null; F.mov = null; F.trend = null; H.render(); reloadData(false);
    }
    // El historial de Movimientos: todos los meses y, si hay filtro, solo ingresos o solo egresos. reset = desde el principio; si no, la página que sigue.
    async function loadHist(reset) {
        const filter = F.filter || 'all'; const seq = F.seq;
        try {
            const offset = reset || !F.hist ? 0 : F.hist.movements.length;
            const out = await H.api('GET', `/fin/movements?month=all&kind=${filter === 'all' ? '' : filter}&limit=${PAGE}&offset=${offset}`);
            if (seq !== F.seq || filter !== (F.filter || 'all')) return;
            F.histErr = ''; F.hist = reset || !F.hist ? out : { ...out, movements: F.hist.movements.concat(out.movements) };
        } catch (e) { if (bad(e, true)) return; F.histErr = H.errText(e); }
        if (S.view === 'fin' && !S.modal) H.render();
    }
    async function moreMovements() { await loadHist(false); }

    // ---- eventos que mi-app.js nos pasa (devuelven true si los atendieron) ----
    // Para la barra de abajo del servicio (mi-svcnav.js): si ya aceptó el aviso y en qué sección está
    const navState = () => ({ ready: !!(F.status && F.status.consent), sub: F.sub });
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        switch (act) {
            case 'fin-open': open(); break;
            case 'fin-home': S.view = ''; S.tab = 'home'; F.page = 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'fin-retry': F.error = ''; F.status = null; H.render(); refresh(); break;
            case 'fin-sub': F.page = 'main'; F.form = null; F.item = null; F.itemForm = null; /* también desde la barra de abajo: sale de un formulario o de un registro */ F.sub = v; F.budgetEdit = ''; F.goalNew = null; F.goalAdd = null; if (v === 'mov') { F.hist = null; F.histErr = ''; } if (isItemSub(v)) F.itemsErr = ''; tabCenter = true; H.render(); if (v === 'mov') loadHist(true); if (isItemSub(v)) { loadItems(true); window.scrollTo(0, 0); } break;
            case 'fin-filter': if ((F.filter || 'all') !== v) { F.filter = v; F.hist = null; F.histErr = ''; H.render(); loadHist(true); } break;
            case 'fin-month': changeMonth(Number(el.dataset.delta)); break;
            case 'fin-trend-table': F.trendTable = !F.trendTable; H.render(); break;
            case 'fin-cats-all': F.catsAll = !F.catsAll; H.render(); break;
            case 'fin-more': await moreMovements(); break;
            case 'fin-add': startForm(null); break;
            case 'fin-add-back': F.form = null; F.page = 'main'; H.render(); break;
            case 'fin-kind': if (F.form && F.form.kind !== v) { F.form.kind = v; F.form.category = v === 'income' ? 'salary' : 'food'; F.form.dup = null; H.render(); } break;
            case 'fin-q': quincena(v); break;
            case 'fin-photo-pick': pickReceipt(); break;
            case 'fin-photo-clear': if (F.form) { F.form.receipt = ''; F.form.removeReceipt = true; H.render(); } break;
            case 'fin-dup-same': F.form = null; F.page = 'main'; H.render(); break;
            case 'fin-dup-other': await saveForm(true); break;
            case 'fin-edit': { const m = (F.hist && F.hist.movements.find((x) => String(x.id) === id)) || (F.mov && F.mov.movements.find((x) => String(x.id) === id)); if (m) startForm(m); break; }
            case 'fin-del-ask': S.modal = { type: 'fin-del', id }; H.render(); break;
            case 'fin-del-do': await deleteMovement(id); break;
            case 'fin-ticket': await showTicket(id); break;
            case 'fin-ticket-del': await removeTicket(id); break;
            case 'fin-bud-edit': F.budgetEdit = id; F.budgetVal = ''; F.budgetErr = ''; { const cur = (F.budgets || []).find((b) => b.category === id); if (cur) F.budgetVal = centsText(cur.amountCents); } H.render(); break;
            case 'fin-bud-cancel': F.budgetEdit = ''; F.budgetErr = ''; H.render(); break;
            case 'fin-bud-remove': F.budgetVal = ''; await submitBudget(); break;
            case 'fin-goal-new': F.goalNew = { name: '', target: '', saved: '', error: '' }; H.render(); break;
            case 'fin-goal-cancel': F.goalNew = null; H.render(); break;
            case 'fin-goal-add-open': F.goalAdd = { id: Number(id), amount: '', error: '' }; H.render(); break;
            case 'fin-goal-add-cancel': F.goalAdd = null; H.render(); break;
            case 'fin-goal-del-ask': S.modal = { type: 'fin-goaldel', id }; H.render(); break;
            case 'fin-goal-del-do': S.modal = null; try { await H.api('DELETE', `/fin/goals/${encodeURIComponent(id)}`); H.toast(T('f_goal_deleted')); } catch (e) { if (bad(e)) return; } H.render(); reloadData(true); break;
            case 'fin-download': await download(); break;
            case 'fin-download-items': await downloadItems(); break;
            case 'fin-items-retry': F.itemsErr = ''; F.items = null; H.render(); loadItems(); break;
            case 'fin-item-open': F.item = { id: Number(id), data: null, err: '', ev: null, val: null }; F.page = 'item'; H.render(); window.scrollTo(0, 0); loadItem(); break;
            case 'fin-item-retry': if (F.item) { F.item.err = ''; H.render(); loadItem(); } break;
            case 'fin-item-back': F.page = 'main'; F.sub = F.item && F.item.data && F.item.data.item ? subOfKind(F.item.data.item.kind) : (isItemSub(F.sub) ? F.sub : 'debt'); F.item = null; H.render(); window.scrollTo(0, 0); loadItems(true); break;
            case 'fin-item-new': F.itemForm = blankItemForm(v); F.page = 'itemform'; H.render(); window.scrollTo(0, 0); break;
            case 'fin-item-edit': if (F.item && F.item.data) startItemEdit(F.item.data.item); break;
            case 'fin-item-form-back': { const editing = F.itemForm && F.itemForm.id; F.itemForm = null; F.page = editing && F.item ? 'item' : 'main'; H.render(); break; }
            case 'fin-ev-open': openEv(v); break;
            case 'fin-ev-cancel': if (F.item) { F.item.ev = null; H.render(); } break;
            case 'fin-val-open': if (F.item && F.item.data) { const it = F.item.data.item; F.item.val = { value: it.valueSet ? centsText(it.valueCents) : '', error: '', busy: false }; F.item.ev = null; H.render(); } break;
            case 'fin-val-cancel': if (F.item) { F.item.val = null; H.render(); } break;
            case 'fin-ev-del-ask': S.modal = { type: 'fin-evdel', id }; H.render(); break;
            case 'fin-ev-del-do': await deleteEvent(id); break;
            case 'fin-item-del-ask': S.modal = { type: 'fin-itemdel' }; H.render(); break;
            case 'fin-item-del-do': await deleteItem(); break;
            case 'fin-data-ask': S.modal = { type: 'fin-data' }; H.render(); break;
            case 'fin-logout-do': await H.doLogout(); break;
            case 'fin-queue-discard': S.modal = { type: 'fin-queue' }; H.render(); break;
            case 'fin-queue-discard-do': F.queue.items = []; saveQueue(); S.modal = null; H.render(); break;
            case 'fin-failed-discard': F.queue.failed.splice(Number(id), 1); saveQueue(); H.render(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-fin-form') saveForm(false);
        else if (form.id === 'mi-fin-consent-form') submitConsent();
        else if (form.id === 'mi-fin-bud-form') submitBudget();
        else if (form.id === 'mi-fin-goal-form') submitGoal();
        else if (form.id === 'mi-fin-goaladd-form') submitGoalAdd();
        else if (form.id === 'mi-fin-item-form') submitItem();
        else if (form.id === 'mi-fin-ev-form') submitEvent();
        else if (form.id === 'mi-fin-val-form') submitValue();
        else if (form.id === 'mi-fin-data-form') submitData();
    }
    // al escribir solo se actualiza lo que se guarda (sin repintar la pantalla, así no se pierde el cursor)
    function field(el) {
        if (el.id === 'mi-fin-data-pin') { el.value = el.value.replace(/\D+/g, '').slice(0, 6); return true; }
        const ff = el.dataset && el.dataset.ff;
        if (!ff) return false;
        const money = () => { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); return el.value; };
        const f = F.form;
        if (ff === 'amount' && f) f.amount = money();
        else if (ff === 'note' && f) f.note = el.value;
        else if (ff === 'category' && f) f.category = el.value;
        else if (ff === 'account' && f) f.account = el.value;
        else if (ff === 'date' && f) { f.date = el.value; f.qNote = ''; }
        else if (ff === 'budgetVal') F.budgetVal = money();
        else if (ff === 'gName' && F.goalNew) F.goalNew.name = el.value;
        else if (ff === 'gTarget' && F.goalNew) F.goalNew.target = money();
        else if (ff === 'gSaved' && F.goalNew) F.goalNew.saved = money();
        else if (ff === 'gAdd' && F.goalAdd) F.goalAdd.amount = money();
        else if (F.itemForm && ['iName', 'iWho', 'iAmount', 'iStart', 'iDue', 'iValue', 'iNote'].includes(ff)) { const g = F.itemForm; if (ff === 'iName') g.name = el.value; else if (ff === 'iWho') g.who = el.value; else if (ff === 'iAmount') g.amount = money(); else if (ff === 'iStart') g.start = el.value; else if (ff === 'iDue') g.due = el.value; else if (ff === 'iValue') g.value = money(); else g.note = el.value; }
        else if (F.item && F.item.ev && ['eAmount', 'eAccount', 'eDate', 'eNote'].includes(ff)) { const g = F.item.ev; if (ff === 'eAmount') g.amount = money(); else if (ff === 'eAccount') g.account = el.value; else if (ff === 'eDate') g.date = el.value; else g.note = el.value; }
        else if (F.item && F.item.val && ff === 'vValue') F.item.val.value = money();
        else if (ff === 'consentCheck') { F.consentChecked = el.checked; const go = document.getElementById('mi-fin-consent-go'); if (go) go.disabled = !el.checked; }
        return true;
    }
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); if (S.view === 'fin') H.render(); } });
    window.addEventListener('offline', () => { if (S.view === 'fin') H.render(); });
    return { visible, tile, logo, view, modal, click, submit, after, catName, input: (event) => field(event.target), change: (event) => field(event.target), afterMe, reset, purgeLocal, open, quickAdd, pendingCount, dataCard, navState };
};
})();
