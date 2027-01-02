// ---------------------------------------------------------------------------
// «Mi súper» (Daniel, 2027-01-01), dentro de Finanzas personales › Compras (App 2, «Umbral»): armas tu semana, sale el menú con lo que cuesta, y en la tienda vas palomeando.
//   · Los precios son SOLO los que la persona ha pagado: lo que no tiene precio se dice («sin precio»), no se inventa.
//   · Funciona sin señal en la tienda: todo se guarda en el teléfono y se manda al volver (cada parte con su hora: gana lo más nuevo).
//   · «Guardar en Gasto» anota UN gasto en «Mi súper» con el mismo guardado de Anotar (también sin internet), ligado a la proyección si la persona dice cuál es.
// Este archivo NO hace nada al cargarse: solo define window.MiSuper y mi-buy.js lo arma con lo suyo.
// Todo texto que escribe la persona se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sm_tab: 'Mi súper', sm_h: 'Mi súper', sm_week_money: 'Tu súper de esta semana, según tu proyección', sm_week_cap: 'Tu súper de esta semana, según tu presupuesto', sm_month: 'En el mes: {p} · llevas {s}', sm_month_over: 'Ya pasaste tu súper del mes por {v}', sm_nomoney: 'No tienes súper en tu proyección: igual te armo el menú y la lista.',
        sm_q_people: '¿Para cuántos?', sm_p1: '1', sm_p2: '2', sm_p34: '3 o 4', sm_p5: '5 o más', sm_q_days: '¿Qué días cocinas?', sm_q_meals: '¿Qué comidas?', sm_b: 'Desayuno', sm_l: 'Comida', sm_d: 'Cena', sm_q_care: '¿Qué te importa más esta semana?', sm_save: 'Gastar menos', sm_quick: 'Cocinar rápido', sm_vary: 'Variar',
        sm_make: 'Armar mi menú', sm_keep_old: 'Dejar el menú que tenía', sm_views: 'Qué ver', sm_v_menu: 'Mi menú', sm_v_store: 'En la tienda',
        sm_total_about: 'La semana te sale aproximadamente en', sm_total_part: 'Con los precios que ya tengo', sm_total_none: 'Todavía no tengo tus precios', sm_total_none_h: 'Anótalos en la tienda y la próxima vez te calculo antes de ir.', sm_missing1: 'Falta el precio de 1 cosa: el total va a subir.', sm_missing: 'Falta el precio de {n} cosas: el total va a subir.',
        sm_over: 'Te pasas {v} de {t}.', sm_lower: 'Bajar mi total', sm_fits: 'Te cabe. Te sobran {v} de {t}.', sm_fits_part: 'De {t} te quedan {v} para lo que falta.', sm_done: 'Tu súper de esta semana ({v}) ya está en Gasto.',
        sm_lowered: 'Cambié {a} por {b}: ahorras {v}.', sm_lower_none: 'No encontré uno más barato con precio conocido. Prueba «Cambiar».',
        sm_today: 'Hoy', sm_change: 'Cambiar', sm_cost: '{v} aprox.', sm_cost_part: '{v} + {n} sin precio', sm_noprice: 'sin precio', sm_gone: 'Platillo quitado',
        sm_base: 'Lo de siempre', sm_base_empty: 'Lo que compras casi cada semana', sm_base_edit: 'Escoger', sm_base_h: 'Lo de siempre', sm_base_q: 'Toca lo que compras casi cada semana', sm_base_other: 'Otra cosa', sm_base_add: 'Agregar', sm_ready: 'Listo', sm_rm: 'Quitar {n}',
        sm_list_make: 'Hacer mi lista', sm_list_see: 'Ir a la tienda', sm_note_prices: 'Se calcula con lo que tú has pagado antes. Lo que no tenga precio se avisa, no se inventa.', sm_again: 'Armar otra semana',
        sm_pick_h: '¿Qué cocinas?', sm_pick_add: '＋ Agregar platillo', sm_pick_rm: 'Quitar', sm_now: 'El de ahora',
        sm_own_h: 'Nuevo platillo', sm_own_name: '¿Cómo se llama?', sm_own_meals: '¿Cuándo se come?', sm_own_ing: '¿Qué lleva?', sm_own_ing_add: 'Agregar', sm_own_save: 'Guardar platillo', sm_own_max: 'Ya son muchos platillos tuyos: quita alguno.',
        sm_cart_now: 'Llevas en el carrito', sm_left: 'Te quedan', sm_carry_over: 'Si llevas todo te pasas {v}.', sm_wants_first: 'Deja primero los gustos.', sm_wants_rm: 'Quitarlos ({v})', sm_check_big: 'Revisa «¿Cuál?» en lo más caro.', sm_carry_ok: 'Si llevas lo que falta, te sobran {v}.', sm_carry_part1: 'Lo que tiene precio te cabe. Falta el precio de 1 cosa.', sm_carry_part: 'Lo que tiene precio te cabe. Falta el precio de {n} cosas.', sm_left_about: 'Te falta por echar {v} aprox.', sm_first_time: 'Escribe el precio al echar cada cosa: así la próxima vez te calculo antes.',
        sm_which: '¿Cuál?', sm_have: 'Ya tengo', sm_home: 'Ya tengo en casa', sm_drop: 'Lo dejo', sm_back: 'Sí lo llevo', sm_want: 'Gusto', sm_need: 'Necesario', sm_base_tag: 'De siempre', sm_menu_asks: 'menú: {q}', sm_del: 'Quitar', sm_price_of: 'Precio de {n}', sm_wants_gone: 'Dejé los gustos. Puedes regresarlos.',
        sm_add: '＋ Agregar algo', sm_add_h: 'Agregar algo', sm_add_name: '¿Qué es?', sm_add_kind: '¿Necesario o gusto?', sm_add_go: 'Agregar', sm_add_dup: 'Eso ya está en tu lista.',
        sm_cmp_h: '¿Cuál me conviene?', sm_cmp_for: 'Para: {n}. Copia lo que dicen las dos etiquetas.', sm_g: 'Gramos', sm_ml: 'Mililitros', sm_pz: 'Piezas', sm_price: 'Precio $', sm_opt_a: 'Opción A', sm_opt_b: 'Opción B', sm_cmp_wait: 'Escribe las dos y te digo cuál sale más barata.', sm_cmp_same: 'Salen igual. Lleva la que vayas a terminar.', sm_cmp_best: 'Conviene la {x}: {a} {per} contra {b}.', sm_per_g: 'por kilo', sm_per_ml: 'por litro', sm_per_pz: 'por pieza', sm_cmp_more: 'Hoy pagas {v} más: llévala solo si la vas a terminar.', sm_cmp_less: 'Y además pagas menos hoy.', sm_take: 'Llevo la {x}',
        sm_finish: 'Terminar mi súper', sm_end_h: '¿Cuánto pagaste?', sm_end_total: 'Total pagado', sm_end_acc: '¿Con qué pagaste?', sm_end_card: '¿Con cuál tarjeta?', sm_end_card_other: 'Otra', sm_end_plan: '¿Cuál de tu proyección es?', sm_end_plan_other: 'Otro, no proyectado', sm_end_plan_note: 'Queda como pagado en tu proyección.', sm_end_save: 'Guardar en Gasto', sm_end_dup: 'Ya anotaste {v} en Mi súper hoy. ¿Es el mismo?', sm_end_same: 'Sí, es ese', sm_end_other: 'No, es otro',
        sm_saved: 'Quedó en Gasto › Mi súper. No lo anotas otra vez.', sm_saved_off: 'Guardado sin internet: se manda al volver la señal.', sm_note: 'Mi súper', sm_offline: 'Sin internet: sigue palomeando, se guarda en tu teléfono.', sm_retry: 'Reintentar',
        m_buy_sm_people: 'Di para cuántos cocinas: las cantidades de la lista salen de eso.', m_buy_sm_people_e: 'Son tú y tu pareja: «2».',
        m_buy_sm_day: 'Marca los días que cocinas.', m_buy_sm_day_e: 'De lunes a viernes; el fin de semana comes fuera.',
        m_buy_sm_meal: 'Marca las comidas que vas a preparar.', m_buy_sm_meal_e: 'Solo la comida.',
        m_buy_sm_care: 'Di qué te importa más: así se escogen los platillos.', m_buy_sm_care_e: '«Gastar menos» antes de la quincena.',
        m_buy_sm_make: 'Arma el menú con lo que contestaste.', m_buy_sm_make_e: 'Salen cinco comidas para la semana.',
        m_buy_sm_cancel: 'Regresa al menú que ya tenías, sin cambiarlo.', m_buy_sm_cancel_e: 'Tocaste «Armar otra semana» sin querer.',
        m_buy_sm_view: 'Cambia entre tu menú y la lista de la tienda.', m_buy_sm_view_e: 'En la tienda ves la lista.',
        m_buy_sm_swap: 'Escoge otro platillo para ese día.', m_buy_sm_swap_e: 'El martes no quieres lentejas.',
        m_buy_sm_pick: 'Pone ese platillo en el día que escogiste.', m_buy_sm_pick_e: 'Tocas «Enfrijoladas».',
        m_buy_sm_lower: 'Cambia el platillo más caro por uno más barato de los que ya tienen precio.', m_buy_sm_lower_e: 'Te pasas por $100: un toque y baja.',
        m_buy_sm_base: 'Escoge lo que compras casi cada semana: entra solo en tu lista.', m_buy_sm_base_e: 'Leche, huevo, tortillas.',
        m_buy_sm_bchip: 'La pone o la quita de «Lo de siempre».', m_buy_sm_bchip_e: 'Tocas «Café».',
        m_buy_sm_badd: 'Agrega lo que escribiste a «Lo de siempre».', m_buy_sm_badd_e: 'Escribes «croquetas».',
        m_buy_sm_list: 'Junta lo que lleva tu menú y lo de siempre en una lista.', m_buy_sm_list_e: 'Antes de salir al súper.',
        m_buy_sm_again: 'Vuelve a hacerte las preguntas para un menú nuevo.', m_buy_sm_again_e: 'Empieza otra semana.',
        m_buy_sm_own: 'Agrega un platillo tuyo.', m_buy_sm_own_e: 'El mole de tu casa.',
        m_buy_sm_omeal: 'Di en qué comida va tu platillo.', m_buy_sm_omeal_e: 'Comida y cena.',
        m_buy_sm_oadd: 'Agrega un ingrediente a tu platillo.', m_buy_sm_oadd_e: 'Escribes «pollo».',
        m_buy_sm_odel: 'Quita ese ingrediente.', m_buy_sm_odel_e: 'Lo escribiste dos veces.',
        m_buy_sm_osave: 'Guarda tu platillo para escogerlo cuando quieras.', m_buy_sm_osave_e: 'Ya aparece en «Cambiar».',
        m_buy_sm_orm: 'Quita un platillo que tú agregaste.', m_buy_sm_orm_e: 'Ya no lo cocinas.',
        m_buy_sm_check: 'Palomea lo que ya echaste al carrito; escribe ahí su precio.', m_buy_sm_check_e: 'Echas el pollo y pones $118.',
        m_buy_sm_home: 'Ya lo tienes en casa: no se cuenta.', m_buy_sm_home_e: 'Hay arroz en la alacena.',
        m_buy_sm_back: 'Lo regresa a tu lista.', m_buy_sm_back_e: 'Siempre sí lo vas a llevar.',
        m_buy_sm_remove: 'Quita de la lista algo que tú agregaste.', m_buy_sm_remove_e: 'Lo escribiste por error.',
        m_buy_sm_nowants: 'Deja fuera los gustos que faltan para que te alcance.', m_buy_sm_nowants_e: 'Galletas y refresco se quedan.',
        m_buy_sm_cmp: 'Compara dos presentaciones por kilo, litro o pieza.', m_buy_sm_cmp_e: 'La bolsa de 500 g contra la de 1 kg.',
        m_buy_sm_take: 'Echa al carrito la que escogiste, con su precio.', m_buy_sm_take_e: '«Llevo la B».',
        m_buy_sm_add: 'Agrega algo que no estaba en la lista.', m_buy_sm_add_e: 'Se te antojó un chocolate.',
        m_buy_sm_xkind: 'Di si es necesario o un gusto: si no te alcanza, se dejan primero los gustos.', m_buy_sm_xkind_e: 'El refresco es gusto.',
        m_buy_sm_xsave: 'Lo agrega a tu lista.', m_buy_sm_xsave_e: 'Aparece abajo para palomearlo.',
        m_buy_sm_end: 'Cierra tu súper y lo anota como gasto.', m_buy_sm_end_e: 'Saliste de la caja.',
        m_buy_sm_acc: 'Di con qué pagaste.', m_buy_sm_acc_e: '«Débito».',
        m_buy_sm_card: 'Di con cuál de tus tarjetas pagaste.', m_buy_sm_card_e: 'La de todos los días.',
        m_buy_sm_plan: 'Di cuál de tu proyección es, para no contarlo dos veces.', m_buy_sm_plan_e: 'El súper de esta semana.',
        m_buy_sm_save: 'Anota el gasto en «Mi súper». Ya no lo anotas en otro lado.', m_buy_sm_save_e: 'Queda en Gasto y en tu mes.',
        m_buy_sm_same: 'Ya lo habías anotado: no se anota otra vez, solo se cierra la lista.', m_buy_sm_same_e: 'Lo anotaste con el Registro rápido.',
        m_buy_sm_other: 'Es otro gasto: se anota.', m_buy_sm_other_e: 'Fuiste dos veces al súper.',
        m_buy_sm_retry: 'Vuelve a pedir tus datos.', m_buy_sm_retry_e: 'Falló la señal.',
    },
    en: {
        sm_tab: 'Groceries', sm_h: 'My groceries', sm_week_money: 'Your groceries this week, from your projection', sm_week_cap: 'Your groceries this week, from your budget', sm_month: 'This month: {p} · spent {s}', sm_month_over: 'You are already {v} over your monthly groceries', sm_nomoney: 'Your projection has no groceries: I still build the menu and the list.',
        sm_q_people: 'For how many?', sm_p1: '1', sm_p2: '2', sm_p34: '3 or 4', sm_p5: '5 or more', sm_q_days: 'Which days do you cook?', sm_q_meals: 'Which meals?', sm_b: 'Breakfast', sm_l: 'Lunch', sm_d: 'Dinner', sm_q_care: 'What matters most this week?', sm_save: 'Spend less', sm_quick: 'Cook fast', sm_vary: 'Variety',
        sm_make: 'Build my menu', sm_keep_old: 'Keep the menu I had', sm_views: 'What to see', sm_v_menu: 'My menu', sm_v_store: 'In the store',
        sm_total_about: 'Your week costs about', sm_total_part: 'With the prices I already have', sm_total_none: 'I do not have your prices yet', sm_total_none_h: 'Note them in the store and next time I estimate before you go.', sm_missing1: 'One thing has no price yet: the total will go up.', sm_missing: '{n} things have no price yet: the total will go up.',
        sm_over: 'You go {v} over {t}.', sm_lower: 'Lower my total', sm_fits: 'It fits. You have {v} left of {t}.', sm_fits_part: 'Of {t} you have {v} left for the rest.', sm_done: 'This week’s groceries ({v}) are already in Expenses.',
        sm_lowered: 'Swapped {a} for {b}: you save {v}.', sm_lower_none: 'I found nothing cheaper with a known price. Try “Change”.',
        sm_today: 'Today', sm_change: 'Change', sm_cost: 'about {v}', sm_cost_part: '{v} + {n} without price', sm_noprice: 'no price', sm_gone: 'Dish removed',
        sm_base: 'The usual', sm_base_empty: 'What you buy almost every week', sm_base_edit: 'Choose', sm_base_h: 'The usual', sm_base_q: 'Tap what you buy almost every week', sm_base_other: 'Something else', sm_base_add: 'Add', sm_ready: 'Done', sm_rm: 'Remove {n}',
        sm_list_make: 'Make my list', sm_list_see: 'Go to the store', sm_note_prices: 'It is worked out from what you have paid before. Anything without a price is flagged, never made up.', sm_again: 'Plan another week',
        sm_pick_h: 'What will you cook?', sm_pick_add: '＋ Add a dish', sm_pick_rm: 'Remove', sm_now: 'Current',
        sm_own_h: 'New dish', sm_own_name: 'What is it called?', sm_own_meals: 'When do you eat it?', sm_own_ing: 'What goes in it?', sm_own_ing_add: 'Add', sm_own_save: 'Save dish', sm_own_max: 'You have many dishes: remove one first.',
        sm_cart_now: 'In your cart', sm_left: 'Left', sm_carry_over: 'If you take everything you go {v} over.', sm_wants_first: 'Drop the treats first.', sm_wants_rm: 'Drop them ({v})', sm_check_big: 'Check “Which?” on the expensive ones.', sm_carry_ok: 'If you take the rest, you have {v} left.', sm_carry_part1: 'What has a price fits. One thing has no price.', sm_carry_part: 'What has a price fits. {n} things have no price.', sm_left_about: 'About {v} still to pick up.', sm_first_time: 'Type the price as you pick each thing: next time I estimate before you go.',
        sm_which: 'Which?', sm_have: 'I have it', sm_home: 'Already at home', sm_drop: 'Skipping', sm_back: 'I will take it', sm_want: 'Treat', sm_need: 'Need', sm_base_tag: 'The usual', sm_menu_asks: 'menu: {q}', sm_del: 'Remove', sm_price_of: 'Price of {n}', sm_wants_gone: 'Treats dropped. You can bring them back.',
        sm_add: '＋ Add something', sm_add_h: 'Add something', sm_add_name: 'What is it?', sm_add_kind: 'Need or treat?', sm_add_go: 'Add', sm_add_dup: 'That is already on your list.',
        sm_cmp_h: 'Which is better?', sm_cmp_for: 'For: {n}. Copy what both labels say.', sm_g: 'Grams', sm_ml: 'Milliliters', sm_pz: 'Pieces', sm_price: 'Price $', sm_opt_a: 'Option A', sm_opt_b: 'Option B', sm_cmp_wait: 'Fill both and I tell you which is cheaper.', sm_cmp_same: 'Same price. Take the one you will finish.', sm_cmp_best: '{x} is better: {a} {per} against {b}.', sm_per_g: 'per kilo', sm_per_ml: 'per liter', sm_per_pz: 'per piece', sm_cmp_more: 'Today you pay {v} more: only if you will finish it.', sm_cmp_less: 'And you also pay less today.', sm_take: 'I take {x}',
        sm_finish: 'Finish shopping', sm_end_h: 'How much did you pay?', sm_end_total: 'Total paid', sm_end_acc: 'How did you pay?', sm_end_card: 'Which card?', sm_end_card_other: 'Other', sm_end_plan: 'Which one in your projection is it?', sm_end_plan_other: 'Other, not projected', sm_end_plan_note: 'It is marked as paid in your projection.', sm_end_save: 'Save to Expenses', sm_end_dup: 'You already noted {v} in Groceries today. Is it the same?', sm_end_same: 'Yes, that one', sm_end_other: 'No, another one',
        sm_saved: 'Saved in Expenses › Groceries. No need to note it again.', sm_saved_off: 'Saved without internet: it is sent when the signal returns.', sm_note: 'Groceries', sm_offline: 'No internet: keep checking off, it is kept on your phone.', sm_retry: 'Try again',
        m_buy_sm_people: 'Say how many you cook for: list quantities come from it.', m_buy_sm_people_e: 'You and your partner: “2”.',
        m_buy_sm_day: 'Mark the days you cook.', m_buy_sm_day_e: 'Monday to Friday; you eat out on weekends.',
        m_buy_sm_meal: 'Mark the meals you will make.', m_buy_sm_meal_e: 'Only lunch.',
        m_buy_sm_care: 'Say what matters most: dishes are picked that way.', m_buy_sm_care_e: '“Spend less” before payday.',
        m_buy_sm_make: 'Builds the menu with your answers.', m_buy_sm_make_e: 'Five meals for the week.',
        m_buy_sm_cancel: 'Goes back to the menu you had, unchanged.', m_buy_sm_cancel_e: 'You tapped “Plan another week” by mistake.',
        m_buy_sm_view: 'Switches between your menu and the store list.', m_buy_sm_view_e: 'In the store you see the list.',
        m_buy_sm_swap: 'Choose another dish for that day.', m_buy_sm_swap_e: 'No lentils on Tuesday.',
        m_buy_sm_pick: 'Puts that dish on the day you chose.', m_buy_sm_pick_e: 'You tap “Enfrijoladas”.',
        m_buy_sm_lower: 'Swaps the most expensive dish for a cheaper one with a known price.', m_buy_sm_lower_e: 'You are $100 over: one tap.',
        m_buy_sm_base: 'Choose what you buy almost every week: it goes on your list by itself.', m_buy_sm_base_e: 'Milk, eggs, tortillas.',
        m_buy_sm_bchip: 'Adds or removes it from “The usual”.', m_buy_sm_bchip_e: 'You tap “Coffee”.',
        m_buy_sm_badd: 'Adds what you typed to “The usual”.', m_buy_sm_badd_e: 'You type “pet food”.',
        m_buy_sm_list: 'Puts your menu and the usual into one list.', m_buy_sm_list_e: 'Before going to the store.',
        m_buy_sm_again: 'Asks you the questions again for a new menu.', m_buy_sm_again_e: 'A new week starts.',
        m_buy_sm_own: 'Add a dish of your own.', m_buy_sm_own_e: 'Your family mole.',
        m_buy_sm_omeal: 'Say which meal your dish is for.', m_buy_sm_omeal_e: 'Lunch and dinner.',
        m_buy_sm_oadd: 'Adds an ingredient to your dish.', m_buy_sm_oadd_e: 'You type “chicken”.',
        m_buy_sm_odel: 'Removes that ingredient.', m_buy_sm_odel_e: 'You typed it twice.',
        m_buy_sm_osave: 'Saves your dish so you can pick it any time.', m_buy_sm_osave_e: 'It shows up under “Change”.',
        m_buy_sm_orm: 'Removes a dish you added.', m_buy_sm_orm_e: 'You do not cook it anymore.',
        m_buy_sm_check: 'Check off what is in your cart; type its price there.', m_buy_sm_check_e: 'You take the chicken and type $118.',
        m_buy_sm_home: 'You have it at home: it is not counted.', m_buy_sm_home_e: 'There is rice in the pantry.',
        m_buy_sm_back: 'Puts it back on your list.', m_buy_sm_back_e: 'You will take it after all.',
        m_buy_sm_remove: 'Removes from the list something you added.', m_buy_sm_remove_e: 'You typed it by mistake.',
        m_buy_sm_nowants: 'Leaves out the treats still missing so you can afford it.', m_buy_sm_nowants_e: 'Cookies and soda stay behind.',
        m_buy_sm_cmp: 'Compares two sizes per kilo, liter or piece.', m_buy_sm_cmp_e: 'The 500 g bag against the 1 kg one.',
        m_buy_sm_take: 'Puts the one you chose in the cart, with its price.', m_buy_sm_take_e: '“I take B”.',
        m_buy_sm_add: 'Adds something that was not on the list.', m_buy_sm_add_e: 'You fancied a chocolate.',
        m_buy_sm_xkind: 'Say if it is a need or a treat: if money is short, treats are dropped first.', m_buy_sm_xkind_e: 'Soda is a treat.',
        m_buy_sm_xsave: 'Adds it to your list.', m_buy_sm_xsave_e: 'It shows at the bottom.',
        m_buy_sm_end: 'Closes your shopping and notes it as an expense.', m_buy_sm_end_e: 'You left the checkout.',
        m_buy_sm_acc: 'Say how you paid.', m_buy_sm_acc_e: '“Debit”.',
        m_buy_sm_card: 'Say which of your cards you used.', m_buy_sm_card_e: 'Your everyday one.',
        m_buy_sm_plan: 'Say which projected item it is, so it is not counted twice.', m_buy_sm_plan_e: 'This week’s groceries.',
        m_buy_sm_save: 'Notes the expense under Groceries. Do not note it anywhere else.', m_buy_sm_save_e: 'It goes to Expenses and to your month.',
        m_buy_sm_same: 'You had already noted it: it is not added again, the list just closes.', m_buy_sm_same_e: 'You noted it with Quick entry.',
        m_buy_sm_other: 'It is another expense: it gets noted.', m_buy_sm_other_e: 'You went shopping twice.',
        m_buy_sm_retry: 'Asks for your data again.', m_buy_sm_retry_e: 'The signal dropped.',
    },
};

// ingrediente: [español, inglés, unidad, cuánto por persona cuando se usa en un platillo propio]
const ING = {
    chicken: ['Pollo', 'Chicken', 'g', 150], beef_ground: ['Carne molida', 'Ground beef', 'g', 120], beef: ['Bistec', 'Beef steak', 'g', 130], fish: ['Pescado', 'Fish', 'g', 150], tuna: ['Atún en lata', 'Canned tuna', 'pz', 1],
    egg: ['Huevo', 'Eggs', 'pz', 2], cheese: ['Queso', 'Cheese', 'g', 50], ham: ['Jamón', 'Ham', 'g', 40], cream: ['Crema', 'Cream', 'ml', 20], milk: ['Leche', 'Milk', 'ml', 200], yogurt: ['Yogur', 'Yogurt', 'g', 150], beans: ['Frijol', 'Beans', 'g', 60], lentils: ['Lentejas', 'Lentils', 'g', 70],
    rice: ['Arroz', 'Rice', 'g', 60], noodles: ['Fideo', 'Soup noodles', 'g', 50], spaghetti: ['Espagueti', 'Spaghetti', 'g', 80], oats: ['Avena', 'Oats', 'g', 40], granola: ['Granola', 'Granola', 'g', 30], pancake: ['Harina para hot cakes', 'Pancake mix', 'g', 80],
    tortilla: ['Tortillas', 'Tortillas', 'g', 120], tostada: ['Tostadas', 'Tostadas', 'pz', 3], chips: ['Totopos', 'Tortilla chips', 'g', 80], bread: ['Pan de caja', 'Sliced bread', 'g', 60], bolillo: ['Bolillo', 'Bread rolls', 'pz', 1],
    tomato: ['Jitomate', 'Tomatoes', 'g', 80], tomatillo: ['Tomate verde', 'Tomatillos', 'g', 120], onion: ['Cebolla', 'Onion', 'g', 30], chile: ['Chile serrano', 'Serrano chile', 'g', 10], zucchini: ['Calabacita', 'Zucchini', 'g', 150], corn: ['Elote', 'Corn', 'pz', 0.5],
    carrot: ['Zanahoria', 'Carrots', 'g', 50], potato: ['Papa', 'Potatoes', 'g', 80], lettuce: ['Lechuga', 'Lettuce', 'pz', 0.25], avocado: ['Aguacate', 'Avocado', 'pz', 0.25], fruit: ['Fruta', 'Fruit', 'g', 150], chipotle: ['Chile chipotle (lata)', 'Chipotle (can)', 'pz', 0.2], puree: ['Puré de tomate', 'Tomato purée', 'ml', 100],
};
// platillos para empezar: [id, español, inglés, comidas, rápido, económico, [[ingrediente, por persona]]]
const DISHES = [
    ['b_eggs', 'Huevos a la mexicana', 'Mexican-style eggs', 'b', 1, 1, [['egg', 2], ['tomato', 60], ['onion', 20], ['chile', 10], ['tortilla', 90]]],
    ['b_oats', 'Avena con fruta', 'Oats with fruit', 'b', 1, 1, [['oats', 40], ['milk', 200], ['fruit', 120]]],
    ['b_molletes', 'Molletes', 'Molletes', 'bd', 1, 1, [['bolillo', 1], ['beans', 40], ['cheese', 40], ['tomato', 40]]],
    ['b_chilaq', 'Chilaquiles', 'Chilaquiles', 'b', 0, 0, [['chips', 80], ['tomatillo', 120], ['cream', 30], ['cheese', 30], ['onion', 15]]],
    ['b_ques', 'Quesadillas', 'Quesadillas', 'bd', 1, 1, [['tortilla', 150], ['cheese', 60]]],
    ['b_yogurt', 'Yogur con fruta y granola', 'Yogurt, fruit and granola', 'b', 1, 0, [['yogurt', 150], ['fruit', 100], ['granola', 30]]],
    ['b_hotcake', 'Hot cakes', 'Pancakes', 'b', 1, 0, [['pancake', 80], ['egg', 0.5], ['milk', 80], ['fruit', 60]]],
    ['b_sandw', 'Sándwich de huevo', 'Egg sandwich', 'bd', 1, 0, [['bread', 60], ['egg', 1], ['tomato', 30], ['avocado', 0.25]]],
    ['l_tinga', 'Tinga de pollo', 'Chicken tinga', 'l', 1, 0, [['chicken', 150], ['tomato', 100], ['onion', 40], ['chipotle', 0.2], ['tostada', 3]]],
    ['l_lentil', 'Lentejas con verdura', 'Lentils with vegetables', 'l', 0, 1, [['lentils', 70], ['tomato', 60], ['onion', 30], ['carrot', 50]]],
    ['l_picad', 'Picadillo con arroz', 'Beef picadillo with rice', 'l', 0, 0, [['beef_ground', 120], ['rice', 60], ['tomato', 80], ['potato', 60], ['carrot', 40]]],
    ['l_fideo', 'Sopa de fideo y quesadillas', 'Noodle soup and quesadillas', 'l', 1, 1, [['noodles', 50], ['tomato', 70], ['tortilla', 120], ['cheese', 50]]],
    ['l_fish', 'Pescado empanizado', 'Breaded fish', 'l', 0, 0, [['fish', 150], ['bread', 30], ['egg', 0.5], ['lettuce', 0.25], ['rice', 60]]],
    ['l_enfri', 'Enfrijoladas', 'Enfrijoladas', 'ld', 1, 1, [['tortilla', 150], ['beans', 60], ['cheese', 40], ['cream', 20]]],
    ['l_squash', 'Calabacitas con elote', 'Zucchini with corn', 'l', 1, 1, [['zucchini', 150], ['corn', 0.5], ['tomato', 60], ['onion', 30], ['cheese', 40], ['tortilla', 90]]],
    ['l_tunar', 'Arroz con atún', 'Rice with tuna', 'l', 1, 1, [['rice', 70], ['tuna', 1], ['tomato', 50], ['onion', 20]]],
    ['l_meatb', 'Albóndigas en salsa', 'Meatballs in sauce', 'l', 0, 0, [['beef_ground', 130], ['tomato', 120], ['rice', 60], ['onion', 30], ['egg', 0.25]]],
    ['l_green', 'Pollo en salsa verde', 'Chicken in green sauce', 'l', 0, 0, [['chicken', 170], ['tomatillo', 150], ['onion', 30], ['chile', 10], ['rice', 60], ['tortilla', 90]]],
    ['l_spag', 'Espagueti a la boloñesa', 'Spaghetti bolognese', 'l', 1, 0, [['spaghetti', 80], ['beef_ground', 100], ['puree', 100], ['onion', 20]]],
    ['l_bistec', 'Bistec a la mexicana', 'Mexican-style beef', 'l', 1, 0, [['beef', 130], ['tomato', 80], ['onion', 40], ['chile', 10], ['tortilla', 120]]],
    ['d_tostad', 'Tostadas de frijol', 'Bean tostadas', 'd', 1, 1, [['tostada', 3], ['beans', 50], ['cheese', 30], ['lettuce', 0.2], ['cream', 15]]],
    ['d_sincro', 'Sincronizadas', 'Ham and cheese sincronizadas', 'd', 1, 0, [['tortilla', 150], ['ham', 40], ['cheese', 50], ['tomato', 30], ['avocado', 0.25]]],
    ['d_tunas', 'Ensalada de atún', 'Tuna salad', 'd', 1, 0, [['tuna', 1], ['lettuce', 0.25], ['tomato', 60], ['avocado', 0.25], ['tostada', 3]]],
    ['d_soup', 'Sopa de verduras', 'Vegetable soup', 'd', 0, 1, [['zucchini', 80], ['carrot', 60], ['potato', 80], ['tomato', 60], ['onion', 20]]],
];
const BASICS = [['Leche', 'Milk'], ['Huevo', 'Eggs'], ['Tortillas', 'Tortillas'], ['Fruta', 'Fruit'], ['Pan', 'Bread'], ['Café', 'Coffee'], ['Aceite', 'Oil'], ['Azúcar', 'Sugar'], ['Jabón', 'Soap'], ['Papel de baño', 'Toilet paper']];
const PARTS = ['setup', 'week', 'own', 'base', 'list', 'done'];
const MEALS = ['b', 'l', 'd'];
const FACTOR = { 1: 1, 2: 2, 34: 4, 5: 6 };

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const monday = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const floor10 = (cents) => Math.floor(Math.max(0, cents) / 1000) * 1000; // a los $10 de abajo: el presupuesto no presume centavos
const blank = () => ({ v: 1, t: { setup: 0, week: 0, own: 0, base: 0, list: 0, done: 0 }, setup: { people: '', days: [], meals: [], care: '' }, week: null, own: [], base: [], list: null, done: null, prices: {} });
// juntar dos copias: gana lo más nuevo de cada parte (igual que en el servidor)
function merge(a, b) {
    const out = blank();
    for (const part of PARTS) { const take = ((b.t && b.t[part]) || 0) > ((a.t && a.t[part]) || 0) ? b : a; out[part] = take[part] === undefined ? out[part] : take[part]; out.t[part] = (take.t && take.t[part]) || 0; }
    out.prices = { ...(a.prices || {}) };
    for (const [k, p] of Object.entries(b.prices || {})) if (!out.prices[k] || p.at >= out.prices[k].at) out.prices[k] = p;
    return out;
}

window.MiSuper = function MiSuper(H, ctx) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ data: null, food: null, loading: false, error: '', show: '', draft: null, rev: 0, dirty: false, sending: false, sheet: null });
    let U = fresh(); let timer = 0;
    const F = () => H.fin();
    const en = () => String(H.locale() || '').toLowerCase().startsWith('en');
    const money = (cents) => F().money(Math.round(cents)).replace(/[.,]00(?=\D*$)/, ''); // sin centavos cuando van en cero
    const offline = () => navigator.onLine === false;
    const phone = () => String((H.person() && H.person().phone) || '').replace(/\D/g, '');
    const cacheKey = () => `super.${phone()}`;
    const typing = () => { const el = document.activeElement; return !!(el && el.dataset && String(el.dataset.bf || '').startsWith('sm_')); };
    const paint = () => { if (ctx.onScreen() && !S.modal && !typing()) H.render(); };
    const dayName = (d, style) => { const s = new Date(Date.UTC(2024, 0, 1 + d)).toLocaleDateString(H.locale(), { weekday: style, timeZone: 'UTC' }).replace(/\./g, ''); return s.charAt(0).toLocaleUpperCase(H.locale()) + s.slice(1); };

    // ---- guardar: primero en el teléfono; al servidor un momento después ----
    function writeCache() { if (!phone() || !U.data) return; try { H.store.set(cacheKey(), JSON.stringify({ state: U.data, food: U.food, dirty: U.dirty })); } catch { /* sin caché */ } }
    function readCache() { try { const c = JSON.parse(H.store.get(cacheKey(), '') || 'null'); if (c && c.state) { U.data = merge(blank(), c.state); U.food = c.food || null; U.dirty = !!c.dirty; } } catch { /* caché dañada: se pide de nuevo */ } }
    function save(...parts) {
        const now = Date.now(); parts.forEach((p) => { U.data.t[p] = now; });
        U.rev += 1; U.dirty = true; writeCache(); clearTimeout(timer); timer = setTimeout(push, 1500);
    }
    async function push() {
        if (U.sending || offline() || !U.dirty || !U.data || !phone()) return;
        const mine = U; const rev = U.rev; mine.sending = true;
        try {
            const out = await H.api('PUT', '/fin/super', { state: mine.data });
            if (U !== mine) return;
            if (rev === mine.rev) mine.dirty = false;
            mine.data = merge(merge(blank(), out.state), mine.data); writeCache();
        } catch (e) { if (e.code === 'UNAUTHENTICATED') H.fail(e, true); /* sin señal o error: se queda pendiente */ }
        finally { mine.sending = false; if (U === mine && mine.dirty && rev !== mine.rev) { clearTimeout(timer); timer = setTimeout(push, 1500); } }
    }
    async function load() {
        if (!U.data) { readCache(); if (U.data) paint(); }
        if (U.loading) return;
        if (offline()) { if (!U.data) { U.data = blank(); paint(); } return; }
        const mine = U; mine.loading = true; mine.error = '';
        try {
            const out = await H.api('GET', `/fin/super?today=${today()}`); if (U !== mine) return;
            const server = merge(blank(), out.state);
            // sin nada pendiente manda el servidor: lo que la persona borró no vuelve desde la copia del teléfono
            mine.data = mine.dirty && mine.data ? merge(server, mine.data) : server; mine.food = out.food; writeCache();
            if (mine.dirty) push();
        } catch (e) { if (U !== mine) return; if (!H.fail(e, true) && !mine.data) mine.error = H.errText(e); }
        finally { mine.loading = false; if (U === mine) paint(); }
    }
    window.addEventListener('online', () => push());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });

    // ---- cuentas ----
    function budget() {
        const d = new Date(); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const weeks = Math.max(1, Math.ceil((last - d.getDate() + 1) / 7));
        const food = U.food;
        if (food && food.planned > 0) return { cents: floor10((food.planned - food.spent) / weeks), planned: food.planned, spent: food.spent, src: 'proj' };
        const sum = ctx.sum(); const row = sum && sum.categories ? sum.categories.find((c) => c.category === 'food') : null;
        if (row && row.budgetCents) return { cents: floor10((row.budgetCents - row.spentCents) / weeks), planned: row.budgetCents, spent: row.spentCents, src: 'cap' };
        return null;
    }
    const factor = () => FACTOR[U.data.setup.people] || 2;
    const keyByName = (name) => { const n = norm(name); return Object.keys(ING).find((k) => norm(ING[k][0]) === n || norm(ING[k][1]) === n) || ''; };
    // un platillo propio: el ingrediente que reconozco usa su cantidad por persona; el demás cuenta como «1»
    const ownIng = (name) => { const k = keyByName(name); return k ? { k, name: ING[k][en() ? 1 : 0], unit: ING[k][2], per: ING[k][3] } : { k: `x:${norm(name).replace(/[^\p{L}\p{N} _:.'()/&-]/gu, '').slice(0, 56) || '1'}`, name, unit: 'pz', per: 0 }; };
    const dishes = () => DISHES.map(([id, es, english, meals, quick, eco, ing]) => ({ id, name: en() ? english : es, meals: meals.split(''), quick: !!quick, eco: !!eco, own: false, ing: ing.map(([k, per]) => ({ k, name: ING[k][en() ? 1 : 0], unit: ING[k][2], per })) }))
        .concat(U.data.own.map((o) => ({ id: o.id, name: o.name, meals: o.meals, quick: false, eco: false, own: true, ing: o.ing.map(ownIng) })));
    const dishOf = (id) => dishes().find((d) => d.id === id) || null;
    const unitPrice = (k, unit) => { const p = U.data.prices[k]; return p && p.u === unit ? p.c : null; };
    const estimate = (it) => { const p = unitPrice(it.k, it.unit); return p === null ? null : Math.round(p * it.q); };
    function dishCost(d) {
        let cents = 0; let miss = 0;
        for (const i of d.ing) { const p = unitPrice(i.k, i.unit); if (p === null) miss += 1; else cents += p * (i.per ? i.per * factor() : 1); }
        return { cents: Math.round(cents), miss, n: d.ing.length };
    }
    const known = (c) => c.n > 0 && c.miss === 0;
    const costText = (c) => (!c.n || c.miss === c.n ? T('sm_noprice') : c.miss ? T('sm_cost_part', { v: money(c.cents), n: c.miss }) : T('sm_cost', { v: money(c.cents) }));
    const buyQty = (unit, q) => (unit === 'g' ? Math.ceil(q / 50 - 1e-9) * 50 : unit === 'ml' ? Math.ceil(q / 250 - 1e-9) * 250 : Math.max(1, Math.ceil(q - 1e-9)));
    const num = (n) => Number(n.toFixed(2)).toLocaleString(H.locale());
    const qtyText = (unit, q) => (unit === 'g' ? (q >= 1000 ? `${num(q / 1000)} kg` : `${num(q)} g`) : unit === 'ml' ? (q >= 1000 ? `${num(q / 1000)} L` : `${num(q)} ml`) : `${num(q)} pz`);
    function needs() {
        const map = new Map(); const all = dishes();
        for (const slot of U.data.week ? U.data.week.plan : []) {
            const d = all.find((x) => x.id === slot.dish); if (!d) continue;
            for (const i of d.ing) { const cur = map.get(i.k) || { k: i.k, name: i.name, unit: i.unit, q: 0 }; cur.q += i.per ? i.per * factor() : 1; map.set(i.k, cur); }
        }
        return [...map.values()];
    }
    const baseKey = (name) => `b:${norm(name).replace(/[^\p{L}\p{N} _:.'()/&-]/gu, '').slice(0, 56) || '1'}`;
    // el nombre de «lo de siempre» contra lo que pide el menú («Leche» es la misma cosa: un solo renglón)
    const sameThing = (a, b) => norm(a) === norm(b) || (!!keyByName(a) && keyByName(a) === keyByName(b));
    // la lista: lo de siempre + lo del menú + lo que agregó a mano. Lo ya palomeado se conserva
    function buildList(prev) {
        const before = new Map((prev || []).map((i) => [i.k, i])); const out = [];
        const add = (item) => {
            if (out.some((x) => x.k === item.k)) return;
            const old = before.get(item.k); const same = !!old && old.q === item.q && old.unit === item.unit;
            out.push({ ...item, st: old ? old.st : '', want: old ? old.want : !!item.want, cents: same ? old.cents : null });
        };
        for (const b of U.data.base) add({ k: baseKey(b.name), name: b.name, q: 1, unit: 'pz', src: 'base' });
        for (const n of needs()) if (!U.data.base.some((b) => sameThing(b.name, n.name))) add({ k: n.k, name: n.name, q: buyQty(n.unit, n.q), unit: n.unit, src: 'menu' });
        for (const i of prev || []) if (i.src === 'extra') add(i);
        return out;
    }
    const amountOf = (it) => (it.cents !== null && it.cents !== undefined ? it.cents : estimate(it));
    function totals(list) {
        const out = { got: 0, left: 0, unknown: 0, wants: 0, priced: 0, count: 0 };
        for (const it of list) {
            if (it.st === 'home' || it.st === 'drop') continue;
            const v = amountOf(it); out.count += 1;
            if (v === null) { out.unknown += 1; continue; }
            out.priced += 1;
            if (it.st === 'cart') out.got += v; else { out.left += v; if (it.want) out.wants += v; }
        }
        return out;
    }
    // si el menú cambia y ya hay lista, la lista se pone al día sola
    function menuChanged() { if (U.data.list) { U.data.list = buildList(U.data.list); save('week', 'list'); } else save('week'); }

    // ---- armar el menú ----
    function generate() {
        const s = U.data.setup; const all = dishes(); const used = new Map(); const plan = []; let lastMain = '';
        const prices = all.map(dishCost).filter(known).map((c) => c.cents).sort((a, b) => a - b);
        const mid = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
        for (const d of [...s.days].sort((a, b) => a - b)) {
            for (const m of MEALS.filter((x) => s.meals.includes(x))) {
                const score = (x) => {
                    const c = dishCost(x); let v = (used.get(x.id) || 0) * 1000000000;
                    if (s.care === 'save') v += known(c) ? c.cents : mid ? mid * (x.eco ? 0.8 : 1.2) : (x.eco ? 0 : 10000);
                    else if (s.care === 'quick') v += x.quick || x.own ? 0 : 10000;
                    if (x.ing.length && x.ing[0].k === lastMain) v += s.care === 'save' ? Math.max(mid, 5000) * 0.25 : 5000; // no lo mismo dos veces seguidas
                    return v + Math.random() * (s.care === 'save' ? Math.max(mid * 0.15, 3000) : 3000);
                };
                const pick = all.filter((x) => x.meals.includes(m)).map((x) => ({ x, v: score(x) })).sort((a, b) => a.v - b.v)[0];
                if (!pick) continue;
                plan.push({ d, m, dish: pick.x.id }); used.set(pick.x.id, (used.get(pick.x.id) || 0) + 1); lastMain = pick.x.ing.length ? pick.x.ing[0].k : '';
            }
        }
        return plan;
    }
    // «Bajar mi total»: el platillo más caro se cambia por el más barato de esa comida (solo con precios conocidos)
    function lower() {
        const plan = U.data.week.plan; const all = dishes(); const inUse = new Set(plan.map((p) => p.dish));
        const priced = plan.map((p, i) => { const d = all.find((x) => x.id === p.dish); const c = d ? dishCost(d) : null; return c && known(c) ? { i, d, c: c.cents } : null; }).filter(Boolean).sort((a, b) => b.c - a.c);
        for (const top of priced) {
            const other = all.filter((x) => x.meals.includes(plan[top.i].m) && !inUse.has(x.id)).map((x) => ({ x, c: dishCost(x) })).filter((o) => known(o.c) && o.c.cents < top.c).sort((a, b) => a.c.cents - b.c.cents)[0];
            if (!other) continue;
            plan[top.i] = { ...plan[top.i], dish: other.x.id }; menuChanged();
            H.toast(T('sm_lowered', { a: top.d.name, b: other.x.name, v: money(top.c - other.c.cents) })); H.render(); return;
        }
        H.toast(T('sm_lower_none'));
    }

    // ---- piezas ----
    const chips = (act, list, on, aria, keep) => `<div class="sm-chips" role="group" aria-label="${esc(aria)}"${keep ? ` data-keepx="${keep}"` : ''}>${list.map(([value, label, long]) => `<button type="button" data-act="${act}" data-value="${esc(value)}" aria-pressed="${on(value)}"${long ? ` aria-label="${esc(long)}"` : ''}>${esc(label)}</button>`).join('')}</div>`;
    const viewSwitch = (on) => (U.data.list ? chips('buy-sm-view', [['menu', T('sm_v_menu')], ['store', T('sm_v_store')]], (v) => v === on, T('sm_views')) : '');
    function budgetHead() {
        const b = budget();
        if (!b) return `<section class="mi-card sm-money"><p class="sm-cap">${esc(T('sm_nomoney'))}</p></section>`;
        const over = b.spent - b.planned;
        return `<section class="mi-card sm-money"><p class="sm-cap">${esc(T(b.src === 'proj' ? 'sm_week_money' : 'sm_week_cap'))}</p><p class="sm-big">${esc(money(b.cents))}</p><p class="sm-cap${over > 0 ? ' bad' : ''}">${esc(over > 0 ? T('sm_month_over', { v: money(over) }) : T('sm_month', { p: money(b.planned), s: money(b.spent) }))}</p></section>`;
    }
    function setupView() {
        const d = U.draft; const seen = U.level || (d.care ? 5 : 1); let level = 0;
        const q = (label, body, show) => { if (!show) return ''; level += 1; if (level > seen) U.reveal = true; return `<section class="mi-card sm-q${level > seen ? ' new' : ''}"><p class="sm-lbl">${esc(label)}</p>${body}</section>`; };
        const s1 = !!d.people; const s2 = s1 && d.days.length > 0; const s3 = s2 && d.meals.length > 0; const s4 = s3 && !!d.care;
        const days = [0, 1, 2, 3, 4, 5, 6].map((i) => [String(i), dayName(i, 'narrow'), dayName(i, 'long')]);
        const questions = q(T('sm_q_people'), chips('buy-sm-people', ['1', '2', '34', '5'].map((v) => [v, T(`sm_p${v}`)]), (v) => d.people === v, T('sm_q_people'), 'sm-people'), true)
            + q(T('sm_q_days'), chips('buy-sm-day', days, (v) => d.days.includes(Number(v)), T('sm_q_days'), 'sm-days'), s1)
            + q(T('sm_q_meals'), chips('buy-sm-meal', MEALS.map((v) => [v, T(`sm_${v}`)]), (v) => d.meals.includes(v), T('sm_q_meals'), 'sm-meals'), s2)
            + q(T('sm_q_care'), chips('buy-sm-care', ['save', 'quick', 'vary'].map((v) => [v, T(`sm_${v}`)]), (v) => d.care === v, T('sm_q_care'), 'sm-care'), s3);
        if (s4) { level += 1; if (level > seen) U.reveal = true; }
        const make = s4 ? `<button type="button" class="mi-btn sm-main${level > seen ? ' new' : ''}" data-act="buy-sm-make">${esc(T('sm_make'))}</button>` : '';
        U.level = level;
        return budgetHead() + questions + make + (U.data.week ? `<button type="button" class="sm-link sm-center" data-act="buy-sm-cancel">${esc(T('sm_keep_old'))}</button>` : '');
    }
    const bar = (value, cap) => `<div class="sm-bar${value > cap ? ' over' : ''}" aria-hidden="true"><i style="width:${cap > 0 ? Math.min(100, (value / cap) * 100) : value > 0 ? 100 : 0}%"></i></div>`;
    function menuSum() {
        const done = U.data.done && U.data.done.date >= monday() ? U.data.done : null;
        if (done) return `<section class="mi-card sm-sum"><p class="sm-note good">${esc(T('sm_done', { v: money(done.cents) }))}</p></section>`;
        const t = totals(buildList(U.data.list)); const b = budget(); const all = t.priced + t.unknown;
        const head = !t.priced ? `<p class="sm-big sm-none">${esc(T('sm_total_none'))}</p><p class="sm-cap">${esc(T('sm_total_none_h'))}</p>`
            : `<p class="sm-cap">${esc(T(t.unknown ? 'sm_total_part' : 'sm_total_about'))}</p><p class="sm-big">${esc(money(t.got + t.left))}</p>`;
        const miss = t.priced && t.unknown && t.unknown < all ? `<p class="sm-cap">${esc(t.unknown === 1 ? T('sm_missing1') : T('sm_missing', { n: t.unknown }))}</p>` : '';
        let note = '';
        if (b && t.priced) {
            const over = t.got + t.left - b.cents;
            note = over > 0 ? `<div class="sm-note bad"><span>${esc(T('sm_over', { v: money(over), t: money(b.cents) }))}</span><button type="button" class="sm-link" data-act="buy-sm-lower">${esc(T('sm_lower'))}</button></div>`
                : `<p class="sm-note good">${esc(T(t.unknown ? 'sm_fits_part' : 'sm_fits', { v: money(-over), t: money(b.cents) }))}</p>`;
        }
        return `<section class="mi-card sm-sum">${head}${b && t.priced ? bar(t.got + t.left, b.cents) : ''}${miss}${note}</section>`;
    }
    function menuView() {
        const s = U.data.setup; const all = dishes(); const now = (new Date().getDay() + 6) % 7; const many = s.meals.length > 1;
        const slots = [...U.data.week.plan].sort((a, b) => a.d - b.d || MEALS.indexOf(a.m) - MEALS.indexOf(b.m));
        const rows = slots.map((p) => {
            const d = all.find((x) => x.id === p.dish);
            const sub = [many ? T(`sm_${p.m}`) : '', d ? costText(dishCost(d)) : ''].filter(Boolean).join(' · ');
            return `<div class="sm-li${p.d === now ? ' today' : ''}"><span class="sm-day">${esc(p.d === now ? T('sm_today') : dayName(p.d, 'short'))}</span><span class="sm-t"><b>${esc(d ? d.name : T('sm_gone'))}</b><small>${esc(sub)}</small></span><button type="button" class="sm-link" data-act="buy-sm-swap" data-value="${p.d}${p.m}">${esc(T('sm_change'))}</button></div>`;
        }).join('');
        const baseCost = totals(U.data.base.map((b) => ({ k: baseKey(b.name), name: b.name, q: 1, unit: 'pz', st: '', want: false, cents: null })));
        const base = `<section class="mi-card"><div class="sm-li"><span class="sm-t"><b>${esc(T('sm_base'))}</b><small>${esc(U.data.base.length ? U.data.base.map((b) => b.name).join(', ') : T('sm_base_empty'))}</small></span>${baseCost.priced ? `<em class="sm-amt">${esc(money(baseCost.left))}</em>` : ''}<button type="button" class="sm-link" data-act="buy-sm-base">${esc(T(U.data.base.length ? 'sm_change' : 'sm_base_edit'))}</button></div></section>`;
        return viewSwitch('menu') + menuSum() + `<section class="mi-card">${rows}</section>` + base
            + `<button type="button" class="mi-btn sm-main" data-act="buy-sm-list">${esc(T(U.data.list ? 'sm_list_see' : 'sm_list_make'))}</button>`
            + `<p class="sm-cap sm-center">${esc(T('sm_note_prices'))}</p><button type="button" class="sm-link sm-center" data-act="buy-sm-again">${esc(T('sm_again'))}</button>`;
    }
    function storeSum() {
        const t = totals(U.data.list); const b = budget();
        const part = t.unknown === 1 ? T('sm_carry_part1') : T('sm_carry_part', { n: t.unknown });
        let note = '';
        if (!t.priced) note = `<p class="sm-note">${esc(T('sm_first_time'))}</p>`;
        else if (b) {
            const over = t.got + t.left - b.cents;
            note = over > 0 ? `<div class="sm-note bad"><span>${esc(`${T('sm_carry_over', { v: money(over) })} ${T(t.wants ? 'sm_wants_first' : 'sm_check_big')}`)}</span>${t.wants ? `<button type="button" class="sm-link" data-act="buy-sm-nowants">${esc(T('sm_wants_rm', { v: money(t.wants) }))}</button>` : ''}</div>`
                : `<p class="sm-note${t.unknown ? '' : ' good'}">${esc(t.unknown ? part : T('sm_carry_ok', { v: money(-over) }))}</p>`;
        } else if (t.left) note = `<p class="sm-note">${esc(T('sm_left_about', { v: money(t.left) }))}</p>`;
        const right = b ? `<span class="sm-right"><small class="sm-cap">${esc(T('sm_left'))}</small><b class="${b.cents - t.got < 0 ? 'bad' : ''}">${esc(money(b.cents - t.got))}</b></span>` : '';
        return `<div class="sm-two"><span><small class="sm-cap">${esc(T('sm_cart_now'))}</small><span class="sm-big">${esc(money(t.got))}</span></span>${right}</div>${b ? bar(t.got, b.cents) : ''}${note}`;
    }
    const shown = (it) => (it.src === 'menu' && ING[it.k] ? ING[it.k][en() ? 1 : 0] : it.name);
    function storeRow(it, asks) {
        const off = it.st === 'home' || it.st === 'drop';
        const sub = it.st === 'home' ? T('sm_home') : it.st === 'drop' ? T('sm_drop')
            : [it.src === 'base' ? asks || T('sm_base_tag') : it.src === 'menu' ? qtyText(it.unit, it.q) : '', it.want ? T('sm_want') : ''].filter(Boolean).join(' · ');
        const link = (act, key) => `<button type="button" class="sm-link" data-act="${act}" data-value="${esc(it.k)}">${esc(T(key))}</button>`;
        const acts = off ? '' : `${it.st === '' ? link('buy-sm-cmp', 'sm_which') + link('buy-sm-home', 'sm_have') : ''}${it.src === 'extra' && it.st === '' ? link('buy-sm-remove', 'sm_del') : ''}`;
        const v = amountOf(it); const guess = estimate(it);
        const right = off ? link('buy-sm-back', 'sm_back')
            : it.st === 'cart' ? `<label class="sm-price"><span aria-hidden="true">$</span><input type="text" inputmode="decimal" data-money="bare" data-bf="sm_price" data-k="${esc(it.k)}" autocomplete="off" maxlength="12" placeholder="${esc(guess === null ? '0' : `≈ ${F().shortAmount(guess)}`)}" value="${it.cents === null ? '' : esc(F().shortAmount(it.cents))}" aria-label="${esc(T('sm_price_of', { n: shown(it) }))}"></label>`
                : `<em class="sm-amt${v === null ? ' none' : ''}">${esc(v === null ? T('sm_noprice') : money(v))}</em>`;
        return `<div class="sm-li${off ? ' off' : ''}"><button type="button" class="sm-check" data-act="buy-sm-check" data-value="${esc(it.k)}" aria-pressed="${it.st === 'cart'}" aria-label="${esc(shown(it))}"${off ? ' disabled' : ''}>${it.st === 'cart' ? '✓' : ''}</button><span class="sm-t"><b>${esc(shown(it))}</b><span class="sm-sub"><small class="${it.want && !off ? 'want' : ''}">${esc(sub)}</small>${acts}</span></span>${right}</div>`;
    }
    function storeView() {
        const need = needs();
        const rows = U.data.list.map((it) => { const n = it.src === 'base' ? need.find((x) => sameThing(it.name, x.name)) : null; return storeRow(it, n ? T('sm_menu_asks', { q: qtyText(n.unit, buyQty(n.unit, n.q)) }) : ''); }).join('');
        return viewSwitch('store') + `<section class="mi-card sm-sum sm-stick" id="sm-sum">${storeSum()}</section>` + `<section class="mi-card">${rows}</section>`
            + `<button type="button" class="sm-link sm-center" data-act="buy-sm-add">${esc(T('sm_add'))}</button><button type="button" class="mi-btn sm-main" data-act="buy-sm-end">${esc(T('sm_finish'))}</button>`;
    }
    function view() {
        const head = `<h1 class="mi-sr">${esc(T('sm_h'))}</h1>${ctx.tabs()}`;
        if (!U.data) { if (!U.loading && !U.error) load(); return `<div class="sm">${head}${U.error ? `<p class="mi-err" role="alert">${esc(U.error)}</p><button type="button" class="mi-btn ghost sm-main" data-act="buy-sm-retry">${esc(T('sm_retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</div>`; }
        let show = U.show;
        if (show !== 'setup' && !U.data.week) show = 'setup';
        if (show === 'store' && !U.data.list) show = 'menu';
        if (!show) show = U.data.list ? 'store' : 'menu';
        if (show === 'setup' && !U.draft) { U.draft = JSON.parse(JSON.stringify(U.data.setup)); U.level = 0; }
        const body = show === 'setup' ? setupView() : show === 'store' ? storeView() : menuView();
        return `<div class="sm">${head}${offline() ? `<p class="mi-note" role="status">${esc(T('sm_offline'))}</p>` : ''}${body}</div>`;
    }

    // ---- las hojas ----
    const sheet = (title, body, enter) => `<div class="mi-modal-bg inc-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="modal-close" aria-label="${esc(T('by_close'))}"></button><div class="mi-modal inc-sheet sm sm-sheet${enter ? ' in' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="inc-shead"><h2>${esc(title)}</h2><button type="button" class="inc-x" data-act="modal-close" aria-label="${esc(T('by_close'))}">×</button></div>${body}</div></div>`;
    const textForm = (id, bf, label, value, go, goText, disabled) => `<form class="sm-add" id="mi-buy-sm-${id}" novalidate><label class="sm-lbl" for="sm-${id}-in">${esc(label)}</label><span class="sm-row"><input id="sm-${id}-in" type="text" data-bf="${bf}" maxlength="40" autocomplete="off" value="${esc(value)}"><button type="submit" class="mi-btn ghost" data-act="${go}"${disabled ? ' disabled' : ''}>${esc(goText)}</button></span></form>`;
    const err = (text) => (text ? `<p class="mi-err" role="alert">${esc(text)}</p>` : '');
    function pickSheet(m) {
        const w = U.data.week; const slot = w && w.plan.find((p) => `${p.d}${p.m}` === m.slot); if (!slot) return '';
        const rows = dishes().filter((d) => d.meals.includes(slot.m)).map((d) => `<div class="sm-li"><button type="button" class="sm-dish" data-act="buy-sm-pick" data-value="${esc(d.id)}" aria-pressed="${d.id === slot.dish}"><b>${esc(d.name)}</b><small>${esc(d.id === slot.dish ? `${T('sm_now')} · ${costText(dishCost(d))}` : costText(dishCost(d)))}</small></button>${d.own ? `<button type="button" class="sm-link" data-act="buy-sm-orm" data-value="${esc(d.id)}">${esc(T('sm_pick_rm'))}</button>` : ''}</div>`).join('');
        return `<div class="sm-scroll">${rows}</div><button type="button" class="sm-link sm-center" data-act="buy-sm-own">${esc(T('sm_pick_add'))}</button>`;
    }
    function baseSheet() {
        const has = (name) => U.data.base.some((b) => sameThing(b.name, name));
        const mine = U.data.base.filter((b) => !BASICS.some((x) => sameThing(b.name, x[0]) || sameThing(b.name, x[1])));
        const list = BASICS.map(([es, english]) => { const n = en() ? english : es; return [n, n]; }).concat(mine.map((b) => [b.name, b.name]));
        return `<p class="sm-lbl">${esc(T('sm_base_q'))}</p><div class="sm-chips wrap" role="group" aria-label="${esc(T('sm_base_q'))}">${list.map(([value, label]) => `<button type="button" data-act="buy-sm-bchip" data-value="${esc(value)}" aria-pressed="${has(value)}">${esc(label)}</button>`).join('')}</div>`
            + textForm('base', 'sm_bname', T('sm_base_other'), U.sheet.name, 'buy-sm-badd', T('sm_base_add'), !U.sheet.name.trim()) + `<button type="button" class="mi-btn sm-main" data-act="modal-close">${esc(T('sm_ready'))}</button>`;
    }
    function ownSheet() {
        const o = U.sheet;
        return `<label class="sm-lbl" for="sm-oname">${esc(T('sm_own_name'))}</label><input id="sm-oname" class="sm-input" type="text" data-bf="sm_oname" maxlength="60" autocomplete="off" value="${esc(o.name)}">`
            + `<p class="sm-lbl">${esc(T('sm_own_meals'))}</p>${chips('buy-sm-omeal', MEALS.map((v) => [v, T(`sm_${v}`)]), (v) => o.meals.includes(v), T('sm_own_meals'))}`
            + textForm('ing', 'sm_oing', T('sm_own_ing'), o.ing1, 'buy-sm-oadd', T('sm_own_ing_add'), !o.ing1.trim())
            + (o.ing.length ? `<div class="sm-chips wrap">${o.ing.map((x, i) => `<button type="button" data-act="buy-sm-odel" data-value="${i}" aria-label="${esc(T('sm_rm', { n: x }))}">${esc(x)} ×</button>`).join('')}</div>` : '')
            + `${err(o.error)}<button type="button" class="mi-btn sm-main" id="sm-osave" data-act="buy-sm-osave"${o.name.trim() && o.meals.length ? '' : ' disabled'}>${esc(T('sm_own_save'))}</button>`;
    }
    function addSheet() {
        const x = U.sheet;
        return `<form class="sm-add" id="mi-buy-sm-extra" novalidate><label class="sm-lbl" for="sm-xname">${esc(T('sm_add_name'))}</label><input id="sm-xname" class="sm-input" type="text" data-bf="sm_xname" maxlength="40" autocomplete="off" value="${esc(x.name)}"></form>`
            + `<p class="sm-lbl">${esc(T('sm_add_kind'))}</p>${chips('buy-sm-xkind', [['need', T('sm_need')], ['want', T('sm_want')]], (v) => x.kind === v, T('sm_add_kind'))}`
            + `${err(x.error)}<button type="button" class="mi-btn sm-main" id="sm-xsave" data-act="buy-sm-xsave"${x.name.trim() && x.kind ? '' : ' disabled'}>${esc(T('sm_add_go'))}</button>`;
    }
    function cmpResult() {
        const c = U.sheet; const it = (U.data.list || []).find((i) => i.k === c.k); if (!it) return '';
        const n = (s) => { const v = Number(String(s).replace(/,/g, '')); return Number.isFinite(v) && v > 0 ? v : 0; };
        const qa = n(c.qa); const pa = n(c.pa); const qb = n(c.qb); const pb = n(c.pb);
        if (!(qa && pa && qb && pb)) return `<p class="sm-note">${esc(T('sm_cmp_wait'))}</p>`;
        const per = it.unit === 'pz' ? 1 : 1000; const a = (pa / qa) * per; const b = (pb / qb) * per;
        const take = `<div class="sm-take">${['A', 'B'].map((x) => `<button type="button" class="mi-btn ghost" data-act="buy-sm-take" data-value="${x}">${esc(T('sm_take', { x }))}</button>`).join('')}</div>`;
        if (Math.abs(a - b) < 0.005) return `<p class="sm-note">${esc(T('sm_cmp_same'))}</p>${take}`;
        const x = a < b ? 'A' : 'B'; const bestPay = a < b ? pa : pb; const otherPay = a < b ? pb : pa;
        const line = T('sm_cmp_best', { x, a: money(Math.min(a, b) * 100), per: T(`sm_per_${it.unit}`), b: money(Math.max(a, b) * 100) });
        return `<p class="sm-note good">${esc(`${line} ${bestPay > otherPay ? T('sm_cmp_more', { v: money((bestPay - otherPay) * 100) }) : T('sm_cmp_less')}`)}</p>${take}`;
    }
    function cmpSheet() {
        const c = U.sheet; const it = (U.data.list || []).find((i) => i.k === c.k); if (!it) return '';
        const box = (id, label) => `<input type="text" inputmode="decimal" data-bf="sm_${id}" autocomplete="off" maxlength="9" aria-label="${esc(label)}" value="${esc(c[id])}">`;
        const unit = T(`sm_${it.unit}`);
        return `<p class="sm-cap">${esc(T('sm_cmp_for', { n: shown(it) }))}</p><div class="sm-cmp"><span></span><b>${esc(unit)}</b><b>${esc(T('sm_price'))}</b>
            <b>${esc(T('sm_opt_a'))}</b>${box('qa', `${unit} A`)}${box('pa', `${T('sm_price')} A`)}<b>${esc(T('sm_opt_b'))}</b>${box('qb', `${unit} B`)}${box('pb', `${T('sm_price')} B`)}</div><div id="sm-cmp-out">${cmpResult()}</div>`;
    }
    // los renglones de súper de la proyección que ya tocan (los de los próximos seis días y los atrasados)
    const openPlan = () => { const until = new Date(); until.setDate(until.getDate() + 6); return ((U.food && U.food.open) || []).filter((p) => p.date <= iso(until)); };
    const endReady = () => { const e = U.sheet; return !!e && F().parseAmount(e.total) > 0 && !!e.account && (e.account !== 'credit' || !F().cards().length || e.card !== null) && (!openPlan().length || !!e.plan) && !e.busy; };
    function endSheet() {
        const e = U.sheet; const cards = F().cards(); const plan = openPlan();
        const dup = e.dup ? `<div class="sm-note bad"><span>${esc(T('sm_end_dup', { v: money(e.dup.amountCents) }))}</span></div><div class="sm-take"><button type="button" class="mi-btn ghost" data-act="buy-sm-same">${esc(T('sm_end_same'))}</button><button type="button" class="mi-btn ghost" data-act="buy-sm-other">${esc(T('sm_end_other'))}</button></div>` : '';
        return `<form id="mi-buy-sm-endform" novalidate><label class="fin-amount" for="sm-total"><span aria-hidden="true">$</span><input id="sm-total" class="fin-big" type="text" inputmode="decimal" data-money="bare" data-bf="sm_total" placeholder="0" autocomplete="off" maxlength="12" value="${esc(e.total)}" aria-label="${esc(T('sm_end_total'))}" style="width:${Math.max(2, String(e.total).length + 1)}ch"></label></form>`
            + `<p class="sm-lbl">${esc(T('sm_end_acc'))}</p>${chips('buy-sm-acc', F().accounts().map((a) => [a, F().accName(a)]), (v) => e.account === v, T('sm_end_acc'), 'sm-acc')}`
            + (e.account === 'credit' && cards.length ? `<p class="sm-lbl">${esc(T('sm_end_card'))}</p>${chips('buy-sm-card', cards.map((c) => [String(c.id), c.name]).concat([['0', T('sm_end_card_other')]]), (v) => e.card !== null && String(e.card) === v, T('sm_end_card'), 'sm-card')}` : '')
            + (plan.length ? `<p class="sm-lbl">${esc(T('sm_end_plan'))}</p>${chips('buy-sm-plan', plan.map((p) => [`${p.id}|${p.base}`, `${p.name} · ${F().dayLabel(p.date)}`]).concat([['no', T('sm_end_plan_other')]]), (v) => e.plan === v, T('sm_end_plan'), 'sm-plan')}${e.plan && e.plan !== 'no' ? `<p class="sm-cap">${esc(T('sm_end_plan_note'))}</p>` : ''}` : '')
            + `${err(e.error)}${dup || `<button type="button" class="mi-btn sm-main" id="sm-save" data-act="buy-sm-save"${endReady() ? '' : ' disabled'}>${esc(T('sm_end_save'))}</button>`}`;
    }
    function modal(m) {
        if (!U.data || !U.sheet) return '';
        const enter = m.anim; m.anim = false;
        if (m.type === 'buy-sm-pick') return sheet(T('sm_pick_h'), pickSheet(m), enter);
        if (m.type === 'buy-sm-base') return sheet(T('sm_base_h'), baseSheet(), enter);
        if (m.type === 'buy-sm-own') return sheet(T('sm_own_h'), ownSheet(), enter);
        if (m.type === 'buy-sm-add') return sheet(T('sm_add_h'), addSheet(), enter);
        if (m.type === 'buy-sm-cmp') return sheet(T('sm_cmp_h'), cmpSheet(), enter);
        if (m.type === 'buy-sm-end') return sheet(T('sm_end_h'), endSheet(), enter);
        return '';
    }
    const openSheet = (type, sheetState, extra) => { U.sheet = sheetState; S.modal = { type, anim: true, ...(extra || {}) }; H.render(); };
    const closeSheet = () => { S.modal = null; U.sheet = null; H.render(); };
    const focus = (id) => { const el = document.getElementById(id); if (el) el.focus(); };

    // ---- guardar en Gasto ----
    function finish(cents) {
        U.data.done = { date: today(), cents }; U.data.list = null; U.show = 'menu'; save('done', 'list');
        S.modal = null; U.sheet = null;
    }
    async function saveExpense(force) {
        const e = U.sheet; if (!e || !endReady()) return;
        const cents = F().parseAmount(e.total); const p = e.plan && e.plan !== 'no' ? openPlan().find((x) => `${x.id}|${x.base}` === e.plan) : null;
        e.busy = true; e.error = ''; H.render();
        const out = await F().quickSave({ kind: 'expense', amount: F().normAmount(e.total), category: 'food', account: e.account, card: e.card || 0, note: T('sm_note'), uid: e.uid, force, ...(p ? { plan: { id: p.id, base: p.base, take: true } } : {}) });
        if (U.sheet !== e) return;
        e.busy = false;
        if (out.gone) return;
        if (out.dup) { e.dup = out.dup; H.render(); return; }
        if (out.error) { e.error = out.error; H.render(); return; }
        finish(cents); F().touched(); ctx.stale(); H.toast(T(out.queued ? 'sm_saved_off' : 'sm_saved')); H.render(); window.scrollTo(0, 0);
        if (!out.queued) load();
    }

    // ---- toques ----
    const item = (k) => (U.data.list || []).find((i) => i.k === k);
    const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : list.concat(value));
    const listChanged = () => { save('list'); H.render(); };
    function click(act, el) {
        const v = el.dataset.value; const name = act.slice('buy-sm-'.length);
        if (name === 'retry') { U.error = ''; load(); H.render(); return; }
        if (!U.data) return;
        const d = U.draft; const it = item(v);
        switch (name) {
            case 'people': if (d) { d.people = v; H.render(); } break;
            case 'day': if (d) { d.days = toggle(d.days, Number(v)); H.render(); } break;
            case 'meal': if (d) { d.meals = toggle(d.meals, v); H.render(); } break;
            case 'care': if (d) { d.care = v; H.render(); } break;
            case 'make': if (d && d.people && d.days.length && d.meals.length && d.care) {
                U.data.setup = d; U.draft = null; U.data.week = { plan: generate() }; U.data.list = null; U.data.done = null;
                U.show = 'menu'; save('setup', 'week', 'list', 'done'); H.render(); window.scrollTo(0, 0);
            } break;
            case 'again': U.draft = JSON.parse(JSON.stringify(U.data.setup)); U.level = 0; U.show = 'setup'; H.render(); window.scrollTo(0, 0); break;
            case 'cancel': U.draft = null; U.show = 'menu'; H.render(); window.scrollTo(0, 0); break;
            case 'view': U.show = v === 'store' ? 'store' : 'menu'; H.render(); window.scrollTo(0, 0); break;
            case 'list': if (!U.data.list) { U.data.list = buildList(null); U.data.done = null; save('list', 'done'); } U.show = 'store'; H.render(); window.scrollTo(0, 0); break;
            case 'lower': lower(); break;
            case 'swap': openSheet('buy-sm-pick', {}, { slot: v }); break;
            case 'pick': {
                const m = S.modal; const slot = m && U.data.week && U.data.week.plan.find((p) => `${p.d}${p.m}` === m.slot);
                if (slot && dishOf(v)) { slot.dish = v; menuChanged(); } closeSheet(); break;
            }
            case 'own': openSheet('buy-sm-own', { name: '', meals: [], ing: [], ing1: '', error: '', slot: (S.modal && S.modal.slot) || '' }); break;
            case 'omeal': if (U.sheet) { U.sheet.meals = toggle(U.sheet.meals, v); H.render(); } break;
            case 'oadd': addIng(); break;
            case 'odel': if (U.sheet) { U.sheet.ing.splice(Number(v), 1); H.render(); } break;
            case 'osave': saveOwn(); break;
            case 'orm': U.data.own = U.data.own.filter((o) => o.id !== v); save('own'); H.render(); break;
            case 'base': openSheet('buy-sm-base', { name: '' }); break;
            case 'bchip': {
                if (U.data.base.some((b) => sameThing(b.name, v))) U.data.base = U.data.base.filter((b) => !sameThing(b.name, v)); else U.data.base = U.data.base.concat({ name: v }).slice(0, 40);
                save('base'); if (U.data.list) { U.data.list = buildList(U.data.list); save('list'); } H.render(); break;
            }
            case 'badd': addBase(); break;
            case 'check': if (it) { it.st = it.st === 'cart' ? '' : 'cart'; listChanged(); } break;
            case 'home': if (it) { it.st = 'home'; listChanged(); } break;
            case 'back': if (it) { it.st = ''; listChanged(); } break;
            case 'remove': U.data.list = U.data.list.filter((i) => i.k !== v); if (!U.data.list.length) U.data.list = null; listChanged(); break;
            case 'nowants': (U.data.list || []).forEach((i) => { if (i.want && i.st === '') i.st = 'drop'; }); H.toast(T('sm_wants_gone')); listChanged(); break;
            case 'cmp': if (it) openSheet('buy-sm-cmp', { k: it.k, qa: '', pa: '', qb: '', pb: '' }); break;
            case 'take': {
                const c = U.sheet; const row = c && item(c.k); if (!row) break;
                const q = Number(String(v === 'A' ? c.qa : c.qb).replace(/,/g, '')); const cents = F().parseAmount(v === 'A' ? c.pa : c.pb);
                if (!(q > 0) || !(cents > 0)) break;
                row.q = q; row.cents = cents; row.st = 'cart'; U.data.prices[row.k] = { c: cents / q, u: row.unit, at: Date.now() }; save('list'); closeSheet(); break;
            }
            case 'add': openSheet('buy-sm-add', { name: '', kind: '', error: '' }); focus('sm-xname'); break;
            case 'xkind': if (U.sheet) { U.sheet.kind = v; H.render(); } break;
            case 'xsave': addExtra(); break;
            case 'end': { const t = totals(U.data.list || []); openSheet('buy-sm-end', { total: t.got ? F().shortAmount(t.got) : '', account: '', card: null, plan: '', dup: null, busy: false, error: '', uid: F().newUid() }); break; }
            case 'acc': if (U.sheet) { Object.assign(U.sheet, { account: v, card: null, dup: null, error: '' }); H.render(); } break;
            case 'card': if (U.sheet) { U.sheet.card = Number(v); H.render(); } break;
            case 'plan': if (U.sheet) { U.sheet.plan = v; H.render(); } break;
            case 'save': break; // lo manda submit / abajo
            case 'same': if (U.sheet) { finish(F().parseAmount(U.sheet.total) || 0); H.render(); window.scrollTo(0, 0); } break;
            case 'other': if (U.sheet) { U.sheet.dup = null; saveExpense(true); } break;
            default: break;
        }
        if (name === 'save') saveExpense(false);
    }
    function addIng() {
        const o = U.sheet; if (!o || !o.ing1 || !o.ing1.trim()) return;
        const text = o.ing1.trim(); if (o.ing.length < 15 && !o.ing.some((x) => norm(x) === norm(text))) o.ing.push(text);
        o.ing1 = ''; H.render(); focus('sm-ing-in');
    }
    function saveOwn() {
        const o = U.sheet; if (!o || !o.name.trim() || !o.meals.length) return;
        if (U.data.own.length >= 40) { o.error = T('sm_own_max'); H.render(); return; }
        const id = `u_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
        const ing = o.ing1.trim() ? o.ing.concat(o.ing1.trim()) : o.ing; // lo que quedó escrito sin tocar «Agregar» también cuenta
        U.data.own = U.data.own.concat({ id, name: o.name.trim(), meals: o.meals, ing: ing.slice(0, 15) }); save('own');
        const slot = U.data.week && U.data.week.plan.find((p) => `${p.d}${p.m}` === o.slot);
        if (slot && o.meals.includes(slot.m)) { slot.dish = id; menuChanged(); }
        closeSheet();
    }
    function addBase() {
        const s = U.sheet; const name = s && String(s.name || '').trim(); if (!name) return;
        if (!U.data.base.some((b) => sameThing(b.name, name))) U.data.base = U.data.base.concat({ name }).slice(0, 40);
        s.name = ''; save('base'); if (U.data.list) { U.data.list = buildList(U.data.list); save('list'); } H.render(); focus('sm-base-in');
    }
    function addExtra() {
        const x = U.sheet; if (!x || !x.name.trim() || !x.kind || !U.data.list) return;
        const name = x.name.trim();
        if (U.data.list.some((i) => sameThing(i.name, name))) { x.error = T('sm_add_dup'); H.render(); return; }
        const k = `e:${norm(name).replace(/[^\p{L}\p{N} _:.'()/&-]/gu, '').slice(0, 56) || Date.now().toString(36)}`;
        U.data.list = U.data.list.concat({ k, name, q: 1, unit: 'pz', want: x.kind === 'want', st: '', cents: null, src: 'extra' }); save('list'); closeSheet();
    }
    function submit(form) {
        if (form.id === 'mi-buy-sm-ing') addIng();
        else if (form.id === 'mi-buy-sm-base') addBase();
        else if (form.id === 'mi-buy-sm-extra') addExtra();
        else if (form.id === 'mi-buy-sm-endform') { const a = document.activeElement; if (a && a.blur) a.blur(); }
    }
    // al escribir no se repinta: solo se pone al día lo que cambia, para no perder el cursor
    function input(el) {
        const bf = el.dataset.bf; if (!U.data) return;
        const set = (id, on) => { const b = document.getElementById(id); if (b) b.disabled = !on; };
        if (bf === 'sm_price') {
            const it = item(el.dataset.k); if (!it) return;
            const cents = F().parseAmount(el.value); it.cents = cents > 0 ? cents : null;
            if (cents > 0) U.data.prices[it.k] = { c: cents / it.q, u: it.unit, at: Date.now() };
            save('list'); const box = document.getElementById('sm-sum'); if (box) box.innerHTML = storeSum(); return;
        }
        const s = U.sheet; if (!s) return;
        if (bf === 'sm_total') { s.total = el.value; s.dup = null; el.style.width = `${Math.max(2, el.value.length + 1)}ch`; set('sm-save', endReady()); }
        else if (bf === 'sm_bname') { s.name = el.value; const b = el.form && el.form.querySelector('button'); if (b) b.disabled = !el.value.trim(); }
        else if (bf === 'sm_oname') { s.name = el.value; set('sm-osave', !!el.value.trim() && s.meals.length > 0); }
        else if (bf === 'sm_oing') { s.ing1 = el.value; const b = el.form && el.form.querySelector('button'); if (b) b.disabled = !el.value.trim(); }
        else if (bf === 'sm_xname') { s.name = el.value; s.error = ''; set('sm-xsave', !!el.value.trim() && !!s.kind); }
        else if (['sm_qa', 'sm_pa', 'sm_qb', 'sm_pb'].includes(bf)) { el.value = el.value.replace(/[^\d.,]/g, ''); s[bf.slice(3)] = el.value; const out = document.getElementById('sm-cmp-out'); if (out) out.innerHTML = cmpResult(); }
    }

    // después de pintar: lo fijo de la tienda queda justo abajo de la cabecera, y la pregunta nueva se asoma
    function after() {
        const head = document.querySelector('.mi-top'); if (head) document.documentElement.style.setProperty('--sm-top', `${head.offsetHeight}px`);
        if (!U.reveal) return; U.reveal = false;
        const next = document.querySelector('.sm-main.new') || document.querySelector('.sm-q.new'); if (next && next.scrollIntoView) next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // al entrar a la pestaña: se vuelve a pedir (lo del teléfono se enseña de una vez)
    function open() { U.show = ''; U.draft = null; U.error = ''; load(); }
    function reset() { clearTimeout(timer); U = fresh(); }

    return { view, modal, click, submit, input, open, reset, after };
};
})();
