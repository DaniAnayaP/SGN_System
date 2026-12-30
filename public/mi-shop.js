// ---------------------------------------------------------------------------
// «TIENDAS», «CARRITO» y «MI PEDIDO» (Daniel, 2026-12-26: «que puedas comprar directo filtrando por aliados, y agregar así como en mi carrito»), dentro de Finanzas › Por comprar, en /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiShop y lo arma mi-buy.js.
//   · Solo se ve cuando algún aliado publicó productos (o ya hay un pedido). Sin eso, «Por comprar» queda igual que siempre.
//   · El carrito vive en el teléfono; al negocio solo le llega lo que se le manda a él. Los precios los pone el servidor: aquí solo se dice qué y cuántos.
//   · Se escoge cómo (recoger en tienda o a domicilio), qué día y a qué hora. A domicilio, la dirección sale de «Mis lugares» o se escribe.
//   · No se cobra nada: se paga directo al negocio. «Ya lo recibí» anota el gasto en tus Finanzas.
// Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        shop_tab_list: 'Mi lista', shop_tab_stores: 'Tiendas', shop_tab_cart: 'Posibles compras', shop_tabs: 'Secciones de Por comprar', shop_new: 'hay novedades en un pedido',
        shop_after: 'Cuando lo compres agregas ticket, factura, XML y foto, y queda como gasto.', shop_search: 'Buscar en tus aliados', shop_all: 'Todos', shop_allies: 'De qué negocio', shop_none: 'Nada con «{q}».', shop_no_products: 'Tus aliados no tienen productos a la venta por ahora.',
        shop_add: 'Agregar {n}', shop_minus: 'Quitar uno de {n}', shop_plus: 'Agregar otro de {n}', shop_each: '{p} c/u',
        shop_count1: '1 cosa', shop_count: '{n} cosas', shop_see_cart: 'Ver posibles compras', shop_total: 'Total aproximado',
        shop_empty_h: 'Todavía no hay posibles compras', shop_empty: 'Toca «Quiero comprar» y guarda lo que vayas a decidir después.', shop_go_stores: 'Ver qué comprar', shop_gone: 'Algo de tus posibles compras ya no está a la venta y se quitó.',
        shop_how_h: '¿Cómo lo quieres?', shop_pickup: 'Recoger en tienda', shop_delivery: 'A domicilio', shop_day_q: '¿Qué día?', shop_time_q: '¿A qué hora?', shop_today: 'Hoy', shop_tomorrow: 'Mañana',
        shop_where_q: '¿A dónde?', shop_other_addr: 'Otra', shop_addr_ph: 'Calle, número, colonia y referencias', shop_addr_ph_place: 'Escribe la dirección de {p}', shop_addr_note: '{b} verá esta dirección.', shop_items: 'Productos', shop_fee: 'Envío',
        shop_pick_time: 'Escoge la hora.', shop_pick_address: 'Escribe la dirección completa.', shop_no_days: 'El negocio no tiene horarios en los próximos 7 días.', shop_no_modes: 'Este negocio no recibe pedidos por ahora.', shop_st_onway: 'En camino', shop_step_onway: 'En camino',
        shop_send: 'Enviar pedido', shop_sending: 'Enviando…', shop_sent: 'Pedido enviado', shop_pay: 'Pagas directo al negocio. SGN no cobra ni guarda tarjetas.',
        shop_orders: 'Mis pedidos', shop_more: 'Ver todos ({n})', shop_less: 'Ver menos',
        shop_st_sent: 'Enviado', shop_st_confirmed: 'Confirmado', shop_st_ready: 'Listo para recoger', shop_st_delivered: 'Entregado', shop_st_received: 'Recibido', shop_st_rejected: 'No disponible', shop_st_cancelled: 'Cancelado',
        shop_order: 'Mi pedido', shop_order_of: 'Pedido del {d} · {c}', shop_back: 'Posibles compras',
        shop_step_sent: 'Enviado', shop_step_wait: 'Esperando que el negocio confirme', shop_step_conf: 'El negocio confirmó', shop_step_ready: 'Listo para recoger', shop_step_ready_h: 'Te avisamos', shop_step_got: 'Recibido', shop_step_got_h: 'Queda como gasto, con su ticket',
        shop_rejected: 'El negocio no puede surtir este pedido.', shop_reason: 'Motivo: {r}', shop_cancelled: 'Cancelaste este pedido.',
        shop_recv: 'Ya lo recibí', shop_cancel: 'Cancelar pedido', shop_cancel_ask: '¿Cancelar este pedido?', shop_cancel_no: 'No', shop_cancel_yes: 'Sí, cancelar', shop_cancel_done: 'Pedido cancelado', shop_see: 'Ver mi gasto y ponerle ticket',
        shop_paid: '¿Cuánto pagaste?', shop_paid_cur: 'El pedido está en {c}: escribe lo que pagaste en tu moneda.', shop_how: '¿Cómo pagaste?', shop_save: 'Guardar como gasto', shop_saved: 'Listo: quedó como gasto',
        n_shop_group: 'Tus pedidos', n_shop_confirmed: '{b} confirmó tu pedido.', n_shop_ready: 'Tu pedido en {b} ya está listo para recoger.', n_shop_onway: '{b} ya va en camino con tu pedido.', n_shop_delivered: '{b} marcó tu pedido como entregado: di «Ya lo recibí».', n_shop_rejected: '{b} no puede surtir tu pedido.', n_go_order: 'Ver pedido',
        e_SHOP_NOT_FOUND: 'Ese pedido o negocio ya no está disponible.', e_SHOP_STATE: 'El pedido ya cambió. Se volvió a leer.', e_SHOP_GONE: 'Algo ya no está a la venta. Revisa tus posibles compras.', e_SHOP_TOO_MANY_OPEN: 'Ya tienes 5 pedidos abiertos con este negocio. Espera a que avancen o cancela uno.', e_SHOP_LINES: 'Revisa tus posibles compras: hasta 30 cosas y 99 de cada una.', e_SHOP_UID: 'No se pudo enviar. Vuelve a intentar.', e_SHOP_SLOT: 'Esa hora ya no está disponible. Escoge otra.', e_SHOP_MODE: 'El negocio cambió cómo entrega. Revisa tus posibles compras.', e_SHOP_ADDRESS: 'Revisa la dirección: escríbela completa y sin números de tarjeta.',
        m_buy_s_tab: 'Abre tus posibles compras y tus pedidos.', m_buy_s_tab_e: 'Para revisar lo que vas a pedir.',
        m_buy_s_ally: 'Muestra solo los productos de ese negocio.', m_buy_s_ally_e: 'Solo lo de la tienda de la esquina.',
        m_buy_s_plus: 'Agrega uno a tus posibles compras. Todavía no se pide nada.', m_buy_s_plus_e: 'Dos veces «＋»: llevas 2 leches.',
        m_buy_s_minus: 'Quita uno de tus posibles compras.', m_buy_s_minus_e: 'Te arrepientes de una: la quitas.',
        m_buy_s_send: 'Manda el pedido a ese negocio con el día, la hora y cómo lo quieres. Aquí no se cobra: le pagas al negocio.', m_buy_s_send_e: 'Mandas tu súper y pasas por él mañana a las 10.',
        m_buy_s_mode: 'Di si pasas por tu pedido o quieres que te lo lleven.', m_buy_s_mode_e: '«A domicilio» cuando no puedes salir.',
        m_buy_s_day: 'Escoge el día en que lo quieres.', m_buy_s_day_e: 'Mañana.',
        m_buy_s_time: 'Escoge la hora. Son las del horario del negocio.', m_buy_s_time_e: 'De 10:00 a 11:00.',
        m_buy_s_place: 'Usa la dirección de uno de «Mis lugares», u «Otra» para escribir una.', m_buy_s_place_e: 'Tocas «Casa» y ya queda la dirección.',
        m_buy_s_order: 'Abre ese pedido: en qué va y qué pediste.', m_buy_s_order_e: 'Para saber si ya está listo.',
        m_buy_s_more: 'Muestra todos tus pedidos o solo los últimos.', m_buy_s_more_e: 'Para buscar uno anterior.',
        m_buy_s_cancel: 'Cancela el pedido. Solo mientras el negocio no lo tenga listo.', m_buy_s_cancel_e: 'Ya no vas a poder pasar: lo cancelas.',
        m_buy_s_recv: 'Dilo cuando ya lo tengas: anotas cuánto pagaste y queda como gasto.', m_buy_s_recv_e: 'Sales de la tienda con tu bolsa y lo marcas.',
        m_buy_s_acc: 'Di cómo pagaste.', m_buy_s_acc_e: 'En efectivo.',
        m_buy_s_save: 'Guarda la compra en tus gastos.', m_buy_s_save_e: 'Quedan $185 en «Mi súper».',
        m_buy_s_see: 'Abre ese gasto para agregarle ticket, factura o foto.', m_buy_s_see_e: 'Le tomas foto al ticket.',
        m_buy_s_open: 'Abre ese pedido.', m_buy_s_open_e: 'Desde el aviso de «ya está listo».',
        shop_w_one: '{price} en {store}', shop_w_many: '{n} en tiendas · desde {price}', shop_w_some: '{n} en tiendas', shop_w_cart: 'En posibles compras', shop_w_order: 'Pedido · {st}',
        shop_w_h: 'En las tiendas de tus aliados', shop_w_ordered: 'Ya lo pediste a {b}', shop_w_see: 'Ver mi pedido',
        shop_w_from: 'Lo que anotaste: {n}', shop_w_unlink: 'No es {n}: sepáralo', shop_w_notit: 'No es esto', shop_w_clear: 'Quitar de posibles compras: {n}',
        m_buy_s_unlink: 'Separa este producto de lo que anotaste.', m_buy_s_unlink_e: 'La leche es para alguien más: tu «Leche» sigue en el carrito.',
        shop_p_back: 'Regresar', shop_p_cart: 'Ver carrito ({n})', shop_p_pay: 'Se paga directo al negocio', shop_p_delivery: 'A domicilio +{v}', shop_p_slot: 'Tú escoges día y hora', shop_p_gone: 'Ese producto ya no está a la venta.',
        shop_p_qty: 'Cuántos', shop_p_less: 'Uno menos', shop_p_more: 'Uno más', shop_p_add: 'Agregar al carrito', shop_p_added: 'Agregado al carrito', shop_p_see: 'Ver carrito', shop_p_update: 'Actualizar carrito', shop_p_remove: 'Quitar del carrito', shop_p_choose: 'Escoger',
        m_buy_s_prod: 'Abre el producto: su foto, precio, cómo se recibe y descripción.', m_buy_s_prod_e: 'Tocas «Café molido» y ves su foto antes de pedirlo.',
        m_buy_s_prodqty: 'Cambia cuántos quieres.', m_buy_s_prodqty_e: 'Tocas «＋» para llevar 2.',
        m_buy_s_prodadd: 'Pone en tu carrito la cantidad que ves. Todavía no se pide nada.', m_buy_s_prodadd_e: 'Agregas 2 y lo pides cuando quieras.',
        m_buy_s_prodcart: 'Abre tu carrito.', m_buy_s_prodcart_e: 'Para pedir lo que ya agregaste.',
    },
    en: {
        shop_tab_list: 'My list', shop_tab_stores: 'Stores', shop_tab_cart: 'Maybe list', shop_tabs: 'To buy sections', shop_new: 'an order has news',
        shop_after: 'When you buy it you add the receipt, invoice, XML and photo, and it becomes an expense.', shop_search: 'Search your allies', shop_all: 'All', shop_allies: 'Which business', shop_none: 'Nothing with “{q}”.', shop_no_products: 'Your allies have no products for sale right now.',
        shop_add: 'Add {n}', shop_minus: 'Remove one {n}', shop_plus: 'Add another {n}', shop_each: '{p} each',
        shop_count1: '1 item', shop_count: '{n} items', shop_see_cart: 'View maybe list', shop_total: 'Approximate total',
        shop_empty_h: 'Nothing in your maybe list yet', shop_empty: 'Tap “I want to buy” and keep what you will decide later.', shop_go_stores: 'See what to buy', shop_gone: 'Something in your maybe list is no longer for sale and was removed.',
        shop_how_h: 'How do you want it?', shop_pickup: 'Pick up in store', shop_delivery: 'Home delivery', shop_day_q: 'Which day?', shop_time_q: 'What time?', shop_today: 'Today', shop_tomorrow: 'Tomorrow',
        shop_where_q: 'Where to?', shop_other_addr: 'Other', shop_addr_ph: 'Street, number, neighborhood and landmarks', shop_addr_ph_place: 'Type the address of {p}', shop_addr_note: '{b} will see this address.', shop_items: 'Products', shop_fee: 'Delivery',
        shop_pick_time: 'Choose the time.', shop_pick_address: 'Type the full address.', shop_no_days: 'The business has no hours in the next 7 days.', shop_no_modes: 'This business is not taking orders right now.', shop_st_onway: 'On the way', shop_step_onway: 'On the way',
        shop_send: 'Send order', shop_sending: 'Sending…', shop_sent: 'Order sent', shop_pay: 'You pay the business directly. SGN does not charge or keep cards.',
        shop_orders: 'My orders', shop_more: 'See all ({n})', shop_less: 'See less',
        shop_st_sent: 'Sent', shop_st_confirmed: 'Confirmed', shop_st_ready: 'Ready for pickup', shop_st_delivered: 'Delivered', shop_st_received: 'Received', shop_st_rejected: 'Not available', shop_st_cancelled: 'Cancelled',
        shop_order: 'My order', shop_order_of: 'Order of {d} · {c}', shop_back: 'Maybe list',
        shop_step_sent: 'Sent', shop_step_wait: 'Waiting for the business to confirm', shop_step_conf: 'The business confirmed', shop_step_ready: 'Ready for pickup', shop_step_ready_h: 'We will let you know', shop_step_got: 'Received', shop_step_got_h: 'Becomes an expense, with its receipt',
        shop_rejected: 'The business cannot fill this order.', shop_reason: 'Reason: {r}', shop_cancelled: 'You cancelled this order.',
        shop_recv: 'I got it', shop_cancel: 'Cancel order', shop_cancel_ask: 'Cancel this order?', shop_cancel_no: 'No', shop_cancel_yes: 'Yes, cancel', shop_cancel_done: 'Order cancelled', shop_see: 'See my expense and add the receipt',
        shop_paid: 'How much did you pay?', shop_paid_cur: 'The order is in {c}: type what you paid in your currency.', shop_how: 'How did you pay?', shop_save: 'Save as an expense', shop_saved: 'Done: saved as an expense',
        n_shop_group: 'Your orders', n_shop_confirmed: '{b} confirmed your order.', n_shop_ready: 'Your order at {b} is ready for pickup.', n_shop_onway: '{b} is on the way with your order.', n_shop_delivered: '{b} marked your order as delivered: tap “I got it”.', n_shop_rejected: '{b} cannot fill your order.', n_go_order: 'View order',
        e_SHOP_NOT_FOUND: 'That order or business is no longer available.', e_SHOP_STATE: 'The order already changed. It was reloaded.', e_SHOP_GONE: 'Something is no longer for sale. Check your maybe list.', e_SHOP_TOO_MANY_OPEN: 'You already have 5 open orders with this business. Wait for them to move or cancel one.', e_SHOP_LINES: 'Check your maybe list: up to 30 things and 99 of each.', e_SHOP_UID: 'It could not be sent. Try again.', e_SHOP_SLOT: 'That time is no longer available. Choose another one.', e_SHOP_MODE: 'The business changed how it delivers. Check your maybe list.', e_SHOP_ADDRESS: 'Check the address: type it in full and without card numbers.',
        m_buy_s_tab: 'Opens your maybe list and your orders.', m_buy_s_tab_e: 'To check what you are ordering.',
        m_buy_s_ally: 'Shows only that business’s products.', m_buy_s_ally_e: 'Only the corner store’s things.',
        m_buy_s_plus: 'Adds one to your maybe list. Nothing is ordered yet.', m_buy_s_plus_e: 'Tap “＋” twice: you have 2 milks.',
        m_buy_s_minus: 'Removes one from your maybe list.', m_buy_s_minus_e: 'You change your mind about one: remove it.',
        m_buy_s_send: 'Sends the order to that business with the day, time and how you want it. Nothing is charged here: you pay the business.', m_buy_s_send_e: 'You send your groceries and pick them up tomorrow at 10.',
        m_buy_s_mode: 'Say whether you pick it up or want it brought to you.', m_buy_s_mode_e: '“Home delivery” when you cannot go out.',
        m_buy_s_day: 'Choose the day you want it.', m_buy_s_day_e: 'Tomorrow.',
        m_buy_s_time: 'Choose the time. They come from the business hours.', m_buy_s_time_e: 'From 10:00 to 11:00.',
        m_buy_s_place: 'Uses the address of one of “My places”, or “Other” to type one.', m_buy_s_place_e: 'Tap “Home” and the address is set.',
        m_buy_s_order: 'Opens that order: where it stands and what you ordered.', m_buy_s_order_e: 'To know if it is ready.',
        m_buy_s_more: 'Shows all your orders or only the latest.', m_buy_s_more_e: 'To find an earlier one.',
        m_buy_s_cancel: 'Cancels the order. Only while the business has not marked it ready.', m_buy_s_cancel_e: 'You cannot go anymore: you cancel it.',
        m_buy_s_recv: 'Tap it once you have it: note what you paid and it becomes an expense.', m_buy_s_recv_e: 'You leave the store with your bag and mark it.',
        m_buy_s_acc: 'Say how you paid.', m_buy_s_acc_e: 'In cash.',
        m_buy_s_save: 'Saves the purchase in your expenses.', m_buy_s_save_e: '$185 lands under “Groceries”.',
        m_buy_s_see: 'Opens that expense to add the receipt, invoice or photo.', m_buy_s_see_e: 'You take a photo of the receipt.',
        m_buy_s_open: 'Opens that order.', m_buy_s_open_e: 'From the “ready” notice.',
        shop_w_one: '{price} at {store}', shop_w_many: '{n} in stores · from {price}', shop_w_some: '{n} in stores', shop_w_cart: 'In your maybe list', shop_w_order: 'Order · {st}',
        shop_w_h: 'In your allies’ stores', shop_w_ordered: 'You already ordered it from {b}', shop_w_see: 'See my order',
        shop_w_from: 'You wrote: {n}', shop_w_unlink: 'This is not {n}: split it', shop_w_notit: 'Not this', shop_w_clear: 'Take out of the maybe list: {n}',
        m_buy_s_unlink: 'Separates this product from what you wrote down.', m_buy_s_unlink_e: 'You buy milk for someone else: your “Milk” stays in the maybe list.',
        shop_p_back: 'Back', shop_p_cart: 'View cart ({n})', shop_p_pay: 'You pay the business directly', shop_p_delivery: 'Home delivery +{v}', shop_p_slot: 'You choose day and time', shop_p_gone: 'That product is no longer for sale.',
        shop_p_qty: 'How many', shop_p_less: 'One less', shop_p_more: 'One more', shop_p_add: 'Add to cart', shop_p_added: 'Added to cart', shop_p_see: 'View cart', shop_p_update: 'Update cart', shop_p_remove: 'Remove from cart', shop_p_choose: 'Choose',
        m_buy_s_prod: 'Opens the product: its photo, price, how you get it and description.', m_buy_s_prod_e: 'Tap “Ground coffee” and see its photo before ordering.',
        m_buy_s_prodqty: 'Changes how many you want.', m_buy_s_prodqty_e: 'Tap “＋” to take 2.',
        m_buy_s_prodadd: 'Puts the quantity you see in your cart. Nothing is ordered yet.', m_buy_s_prodadd_e: 'Add 2 and order whenever you like.',
        m_buy_s_prodcart: 'Opens your cart.', m_buy_s_prodcart_e: 'To order what you already added.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const BAG = svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>');
const CART = svg('<circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2.2l2.1 11.2h10.9L20.5 8H6"/>');
const BACK = svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>');
const SHOPFRONT = svg('<path d="M4 9l1.6-5h12.8L20 9"/><path d="M5 12v8h14v-8"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M10 20v-4.5h4V20"/>');
const TRUCK = svg('<path d="M3 6h11v10.5H3z"/><path d="M14 10h4l3 3.2v3.3h-7"/><circle cx="7" cy="17.6" r="1.7"/><circle cx="17" cy="17.6" r="1.7"/>');
const CLOCK = svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>');
const CASH = svg('<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/>');
const ACTIVE = ['sent', 'confirmed', 'ready'];
const pad = (n) => String(n).padStart(2, '0');
const localDay = (stamp) => { const d = new Date(stamp); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

window.MiShop = function MiShop(H, ctx) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ data: null, loading: false, stale: true, error: '', seq: 0, tab: 'list', q: '', ally: 0, cart: null, cartOwner: '', orderId: 0, recv: null, busy: '', uids: {}, gone: false, allOrders: false, opts: {}, photos: new Map() });
    let X = fresh();
    const F = () => H.fin();
    const offline = () => navigator.onLine === false;
    const fmt = (cents, currency) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: currency || 'MXN' }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)}`; } };
    const myCurrency = () => (ctx.sum() && ctx.sum().currency) || '';
    const clock = (stamp) => { const d = new Date(stamp); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }); };
    const when = (stamp) => (stamp ? `${F().dayLabel(localDay(stamp))}, ${clock(stamp)}` : '');
    const count = (n) => T(n === 1 ? 'shop_count1' : 'shop_count', { n });

    const stores = () => (X.data && X.data.stores) || [];
    const orders = () => (X.data && X.data.orders) || [];
    const tab = () => X.tab; // solo cambia con botones que se ven (la barra del carrito, «Mi pedido»)
    const hasNews = () => orders().some((o) => !o.receivedAt && ['confirmed', 'ready', 'delivered'].includes(o.status)); // hay un pedido que ya contestaron y falta recibir
    const statusOf = (o) => (o.receivedAt ? 'received' : o.status === 'ready' && o.mode === 'delivery' ? 'onway' : o.status);
    const places = () => (X.data && X.data.places) || [];
    // ---- día y hora ----
    const nextDate = (date) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const dayName = (date, short) => {
        const today = ctx.today();
        if (date === today) return T('shop_today');
        if (date === nextDate(today)) return T('shop_tomorrow');
        try { return new Intl.DateTimeFormat(H.locale(), short ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`)); } catch { return date; }
    };
    const slotText = (o) => (o.slotDate ? `${dayName(o.slotDate)} · ${o.slotFrom}–${o.slotTo}` : '');
    // lo que la persona va escogiendo para el pedido de un negocio; solo vale lo que siga existiendo
    function optOf(s) {
        const o = X.opts[s.linkId] || (X.opts[s.linkId] = { mode: '', date: '', from: '', placeId: 0, address: null, error: '' });
        if (!s.modes[o.mode]) o.mode = s.modes.pickup ? 'pickup' : s.modes.delivery ? 'delivery' : '';
        let day = s.days.find((d) => d.date === o.date);
        if (!day) { day = s.days[0]; o.date = day ? day.date : ''; o.from = ''; }
        if (day && !day.slots.some((x) => x[0] === o.from)) o.from = '';
        if (o.address === null) { // de entrada: la última dirección que usó, o la del primer lugar que la tenga
            const last = (X.data && X.data.lastAddress) || '';
            const place = places().find((p) => p.address && (!last || p.address === last));
            o.placeId = place ? place.id : 0; o.address = place ? place.address : last;
        }
        return o;
    }
    const feeOf = (g) => (optOf(g.store).mode === 'delivery' ? g.store.feeCents : 0);
    // cambió lo que se manda (o a quién, cuándo): es otro envío, no el mismo repetido
    const dropUid = (linkId) => { for (const k of Object.keys(X.uids)) if (k === String(linkId) || k.startsWith(`${linkId}:`)) delete X.uids[k]; };
    // «Comprar ya»: un pedido de una sola cosa, sin pasar por el carrito
    function oneGroup(linkId, productId, qty) {
        const s = stores().find((x) => x.linkId === linkId); const p = s && s.products.find((x) => x.id === productId);
        return p ? { store: s, lines: [{ ...p, qty }], totalCents: p.priceCents * qty } : null;
    }
    const pendingOrder = (o) => !o.receivedAt && (ACTIVE.includes(o.status) || o.status === 'delivered');

    // ---- carrito (vive en el teléfono, por persona) ----
    const cartKey = () => `shopcart.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
    function cart() {
        if (X.cart && X.cartOwner === cartKey()) return X.cart;
        let saved = null; try { saved = JSON.parse(H.store.get(cartKey(), '') || 'null'); } catch { saved = null; }
        X.cart = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}; X.cartOwner = cartKey();
        return X.cart;
    }
    const saveCart = () => H.store.set(cartKey(), JSON.stringify(cart()));
    const qtyOf = (linkId, productId) => (cart()[linkId] && cart()[linkId][productId]) || 0;
    // «Mi lista» y las tiendas (Daniel, 2026-12-26): se compara en el teléfono; a los negocios no se les manda la lista. Qué producto del carrito es cuál deseo también vive en el teléfono
    const linkKey = () => `shopwant.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
    function links() {
        if (X.links && X.linksOwner === linkKey()) return X.links;
        let saved = null; try { saved = JSON.parse(H.store.get(linkKey(), '') || 'null'); } catch { saved = null; }
        X.links = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}; X.linksOwner = linkKey();
        return X.links;
    }
    const saveLinks = () => H.store.set(linkKey(), JSON.stringify(links()));
    const wantById = (id) => (id && ctx.wants().find((w) => w.id === id)) || null;
    const wantOf = (linkId, productId) => wantById((links()[linkId] || {})[productId]);
    function setLink(linkId, productId, wantId) {
        const m = links(); if (!m[linkId]) m[linkId] = {};
        if (wantId) m[linkId][productId] = wantId; else delete m[linkId][productId];
        if (!Object.keys(m[linkId]).length) delete m[linkId];
        dropUid(linkId);
        saveLinks();
    }
    const SKIP = new Set(['para', 'por', 'con', 'sin', 'del', 'las', 'los', 'una', 'uno', 'unos', 'unas', 'mis', 'nuevo', 'nueva', 'comprar', 'compra', 'litro', 'litros', 'kilo', 'kilos', 'paquete', 'caja', 'bolsa', 'pieza', 'piezas', 'the', 'for', 'and', 'new', 'buy', 'pack', 'box', 'bag']);
    const keysOf = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !SKIP.has(w) && !/^\d/.test(w));
    // la misma palabra, en singular o plural («pan» no es «pañales»)
    const stems = (w) => [w, w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w, w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w];
    const sameWord = (a, b) => { const other = stems(b); return stems(a).some((x) => other.includes(x)) || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a))); };
    // cuántas palabras del deseo trae el producto; solo cuenta si trae la primera (lo que es) o al menos dos
    function score(wantName, productName) {
        const keys = keysOf(wantName); if (!keys.length) return 0;
        const words = keysOf(productName); const hit = keys.filter((k) => words.some((w) => sameWord(k, w)));
        const what = keysOf(String(productName).split(/\s(?:para|for)\s/i)[0]); // «Válvula para llanta» no es una llanta
        return hit.length >= 2 || what.some((w) => sameWord(keys[0], w)) ? hit.length : 0;
    }
    const matches = (w) => {
        const out = [];
        for (const s of stores()) for (const p of s.products) { const n = score(w.name, p.name); if (n) out.push({ s, p, n }); }
        return out.sort((a, b) => b.n - a.n || a.p.priceCents - b.p.priceCents);
    };
    const orderOfWant = (wantId) => orders().find((o) => pendingOrder(o) && o.lines.some((l) => l.wantId === wantId)) || null;
    // al agregar desde «Tiendas»: el deseo que más se parece y que no esté ya en el carrito ni en un pedido
    function autoWant(linkId, productId) {
        const s = stores().find((x) => x.linkId === linkId); const p = s && s.products.find((x) => x.id === productId); if (!p) return 0;
        const taken = new Set(groups().flatMap((g) => g.lines.map((l) => (wantOf(g.store.linkId, l.id) || {}).id).filter(Boolean)));
        let best = null; let top = 0;
        for (const w of ctx.wants()) { if (taken.has(w.id) || orderOfWant(w.id)) continue; const n = score(w.name, p.name); if (n > top) { best = w; top = n; } }
        return best ? best.id : 0;
    }
    function setQty(linkId, productId, qty) {
        const c = cart(); const n = Math.max(0, Math.min(99, qty));
        if (!c[linkId]) c[linkId] = {};
        if (n) c[linkId][productId] = n; else delete c[linkId][productId];
        if (!Object.keys(c[linkId]).length) delete c[linkId];
        if (!n) setLink(linkId, productId, 0);
        dropUid(linkId); // lo que se manda cambió: es otro pedido
        saveCart();
    }
    // «Al carrito» desde la ficha de un producto: deja la cantidad que escogió
    function put(linkId, productId, qty) {
        const first = !qtyOf(linkId, productId); setQty(linkId, productId, qty);
        if (first && qty) setLink(linkId, productId, autoWant(linkId, productId));
        X.gone = false;
    }
    // lo del carrito que sigue a la venta, agrupado por negocio
    const groups = () => stores().map((s) => {
        const lines = s.products.filter((p) => qtyOf(s.linkId, p.id)).map((p) => ({ ...p, qty: qtyOf(s.linkId, p.id) }));
        return { store: s, lines, totalCents: lines.reduce((n, l) => n + l.priceCents * l.qty, 0) };
    }).filter((g) => g.lines.length);
    const cartCount = () => groups().reduce((n, g) => n + g.lines.length, 0);
    // al llegar el catálogo nuevo, lo que ya no está a la venta sale del carrito (y se avisa)
    function prune() {
        const c = cart(); let dropped = false;
        for (const linkId of Object.keys(c)) {
            const s = stores().find((x) => String(x.linkId) === linkId);
            for (const productId of Object.keys(c[linkId] || {})) if (!s || !s.products.some((p) => String(p.id) === productId)) { delete c[linkId][productId]; dropped = true; }
            if (!Object.keys(c[linkId] || {}).length) delete c[linkId];
        }
        if (dropped) { X.gone = true; saveCart(); }
    }

    // ---- datos ----
    const searching = () => { const el = document.activeElement; return !!el && el.id === 'mi-shop-q'; };
    const typing = () => { const el = document.activeElement; return !!el && !!el.dataset && ['sq', 'spaid', 'saddr'].includes(el.dataset.bf); };
    const paint = () => { if (!ctx.onScreen() || S.modal || (ctx.holding && ctx.holding())) return; if (searching()) refresh(); else if (!typing()) H.render(); };
    async function load(force) {
        if (X.loading || (!force && !X.stale)) return;
        if (offline()) return;
        const seq = ++X.seq; X.loading = true; X.stale = false;
        try { const out = await H.api('GET', '/shop'); if (seq !== X.seq) return; X.data = { stores: out.stores || [], orders: out.orders || [], places: out.places || [], lastAddress: out.lastAddress || '' }; prune(); }
        catch (e) { if (seq !== X.seq) return; H.fail(e, true); } // sin tienda no se estorba a la lista: se vuelve a pedir al entrar otra vez
        finally { if (seq === X.seq) { X.loading = false; paint(); } }
    }
    function after() { if (ctx.onScreen() && X.stale && !X.loading) load(); }
    function enter() { Object.assign(X, { tab: 'list', q: '', ally: 0, orderId: 0, recv: null, error: '', stale: true, gone: false, allOrders: false }); }
    function reset() { X = fresh(); }

    // ---- piezas ----
    const stepper = (linkId, p, wantId) => {
        const q = qtyOf(linkId, p.id); const at = `data-id="${linkId}" data-value="${p.id}"${wantId ? ` data-want="${wantId}"` : ''}`;
        const plus = `<button type="button" data-act="buy-s-plus" ${at} aria-label="${esc(T(q ? 'shop_plus' : 'shop_add', { n: p.name }))}">＋</button>`;
        return `<span class="shop-step">${q ? `<button type="button" data-act="buy-s-minus" ${at} aria-label="${esc(T('shop_minus', { n: p.name }))}">−</button><b>${q}</b>` : ''}${plus}</span>`;
    };
    function results() {
        const q = X.q.trim();
        const hit = !q ? () => true : window.SearchSyntax ? window.SearchSyntax.compile('contains', q) : (v) => String(v).toLowerCase().includes(q.toLowerCase());
        const rows = [];
        for (const s of stores()) {
            if (X.ally && s.linkId !== X.ally) continue;
            for (const p of s.products) if (hit(`${p.name} ${s.name}`)) rows.push(`<div class="shop-row"><span class="by-ic">${F().catIcon(p.category)}</span><span class="by-body"><b>${esc(p.name)}</b><small>${esc(s.name)}</small><em>${esc(fmt(p.priceCents, s.currency))}</em></span>${stepper(s.linkId, p)}</div>`);
        }
        return rows.length ? rows.join('') : `<p class="mi-muted shop-none">${esc(q ? T('shop_none', { q }) : T('shop_no_products'))}</p>`;
    }
    function bar() {
        const g = groups(); if (!g.length) return '';
        const one = new Set(g.map((x) => x.store.currency)).size === 1;
        const text = [count(cartCount()), one ? fmt(g.reduce((n, x) => n + x.totalCents, 0), g[0].store.currency) : ''].filter(Boolean).join(' · ');
        return `<button type="button" class="shop-bar" data-act="buy-s-tab" data-value="cart"><b>${esc(text)}</b><span>${esc(T('shop_see_cart'))} ›</span></button>`;
    }
    function refresh() {
        const list = document.getElementById('mi-shop-results'); if (list) list.innerHTML = results();
        const foot = document.getElementById('mi-shop-foot'); if (foot) foot.innerHTML = bar();
    }
    function storesView() {
        const chips = stores().length > 1 ? `<div class="fin-chiprow" role="group" aria-label="${esc(T('shop_allies'))}" data-keepx="shally">${[{ linkId: 0, name: T('shop_all') }, ...stores()].map((s) => `<button type="button" data-act="buy-s-ally" data-value="${s.linkId}" aria-pressed="${X.ally === s.linkId}">${esc(s.name)}</button>`).join('')}</div>` : '';
        return `${stores().length ? `<input type="search" id="mi-shop-q" class="shop-q" data-bf="sq" value="${esc(X.q)}" placeholder="${esc(T('shop_search'))}" aria-label="${esc(T('shop_search'))}" autocomplete="off" enterkeyhint="search">${chips}` : ''}<div class="shop-list" id="mi-shop-results">${results()}</div><div class="shop-foot" id="mi-shop-foot">${bar()}</div>`;
    }
    // «¿Te cabe?»: lo del pedido por categoría, contra lo que queda de su tope del mes (solo si el negocio cobra en la moneda de la persona)
    function fits(g) {
        const sum = ctx.sum(); if (!sum || g.store.currency !== myCurrency()) return '';
        const by = new Map(); g.lines.forEach((l) => by.set(l.category, (by.get(l.category) || 0) + l.priceCents * l.qty));
        const rest = ctx.others ? ctx.others(g.store.linkId) : {}; // lo demás del carrito (otras tiendas y lo anotado de internet) también cuenta contra el tope
        if (feeOf(g)) { const top = [...by.entries()].sort((a, b) => b[1] - a[1])[0][0]; by.set(top, by.get(top) + feeOf(g)); } // el envío entra en la categoría donde más se va (igual que el servidor)
        return Array.from(by).map(([category, cents]) => {
            const c = (sum.categories || []).find((x) => x.category === category); if (!c || !c.budgetCents) return '';
            const unspent = c.budgetCents - c.spentCents; const left = unspent - (rest[category] || 0); const cat = ctx.catName(category);
            if (unspent < 0) return `<p class="by-fit bad">${esc(T('by_already', { cat, v: fmt(-unspent, g.store.currency) }))}</p>`;
            return cents <= left ? `<p class="by-fit ok">${esc(T('by_fit', { cat, v: fmt(left, g.store.currency) }))}</p>` : `<p class="by-fit bad">${esc(T('by_over', { cat, v: fmt(cents - left, g.store.currency) }))}</p>`;
        }).join('');
    }
    // «¿Cómo lo quieres?», día, hora y (a domicilio) a dónde. Las filas de opciones se deslizan: no se hacen dos renglones
    function howCard(g) {
        const s = g.store; const o = optOf(s); const id = s.linkId;
        if (!o.mode) return `<p class="shop-warn">${esc(T('shop_no_modes'))}</p>`;
        const pick = (act, value, label, on) => `<button type="button" data-act="${act}" data-id="${id}" data-value="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
        const label = (key) => `<span class="by-lbl">${esc(T(key))}</span>`;
        const chips = (key, keep, body) => `${label(key)}<div class="fin-chiprow" role="group" aria-label="${esc(T(key))}" data-keepx="${keep}-${id}">${body}</div>`;
        const modes = ['pickup', 'delivery'].filter((m) => s.modes[m]);
        const how = modes.length > 1 ? `${label('shop_how_h')}<div class="shop-modes" role="group" aria-label="${esc(T('shop_how_h'))}">${modes.map((m) => pick('buy-s-mode', m, T(`shop_${m}`), o.mode === m)).join('')}</div>` : `${label('shop_how_h')}<p class="shop-only">${esc(T(`shop_${o.mode}`))}</p>`;
        const day = s.days.find((d) => d.date === o.date);
        const when = !day ? `<p class="shop-warn">${esc(T('shop_no_days'))}</p>`
            : `${chips('shop_day_q', 'shday', s.days.map((d) => pick('buy-s-day', d.date, dayName(d.date, true), o.date === d.date)).join(''))}${chips('shop_time_q', 'shtime', day.slots.map((x) => pick('buy-s-time', x[0], `${x[0]}–${x[1]}`, o.from === x[0])).join(''))}`;
        let where = '';
        if (o.mode === 'delivery') {
            const place = places().find((p) => p.id === o.placeId);
            const list = places().length ? `<div class="fin-chiprow" role="group" aria-label="${esc(T('shop_where_q'))}" data-keepx="shplace-${id}">${places().map((p) => pick('buy-s-place', p.id, p.name, o.placeId === p.id)).join('')}${pick('buy-s-place', 0, T('shop_other_addr'), !o.placeId)}</div>` : '';
            where = `<label class="by-lbl" for="mi-shop-addr-${id}">${esc(T('shop_where_q'))}</label>${list}<textarea id="mi-shop-addr-${id}" class="shop-addr" data-bf="saddr" data-id="${id}" rows="2" maxlength="200" autocomplete="street-address" placeholder="${esc(place && !place.address ? T('shop_addr_ph_place', { p: place.name }) : T('shop_addr_ph'))}">${esc(o.address)}</textarea><p class="mi-muted shop-note">${esc(T('shop_addr_note', { b: s.name }))}</p>`;
        }
        return `<div class="shop-how">${how}${when}${where}</div>`;
    }
    function groupCard(g) {
        const s = g.store; const busy = X.busy === `send:${s.linkId}`; const o = optOf(s); const fee = feeOf(g);
        const sum = fee ? `<div class="shop-sub"><span>${esc(T('shop_items'))}</span><span>${esc(fmt(g.totalCents, s.currency))}</span></div><div class="shop-sub"><span>${esc(T('shop_fee'))}</span><span>${esc(fmt(fee, s.currency))}</span></div>` : '';
        return `<section class="mi-card shop-group"><h2>${esc(s.name)}</h2>
            ${g.lines.map((l) => { const w = wantOf(s.linkId, l.id); return `<div class="shop-line${w ? ' has-from' : ''}"><button type="button" class="shop-open" data-act="buy-s-prod" data-id="${s.linkId}" data-value="${l.id}"><span class="by-body"><b>${esc(l.name)}</b><small>${esc(T('shop_each', { p: fmt(l.priceCents, s.currency) }))}</small></span></button>${stepper(s.linkId, l)}<span class="by-amt">${esc(fmt(l.priceCents * l.qty, s.currency))}</span></div>${w ? `<div class="shop-from"><span>${esc(T('shop_w_from', { n: w.name }))}</span><button type="button" data-act="buy-s-unlink" data-id="${s.linkId}" data-value="${l.id}" aria-label="${esc(T('shop_w_unlink', { n: w.name }))}">${esc(T('shop_w_notit'))}</button></div>` : ''}`; }).join('')}
            ${howCard(g)}${sum}<div class="shop-total"><span>${esc(T('shop_total'))}</span><strong>${esc(fmt(g.totalCents + fee, s.currency))}</strong></div>${fits(g)}
            ${o.error ? `<p class="mi-err" role="alert">${esc(o.error)}</p>` : ''}
            <button type="button" class="mi-btn block" data-act="buy-s-send" data-id="${s.linkId}"${X.busy || !o.mode || !o.date ? ' disabled' : ''}>${esc(T(busy ? 'shop_sending' : 'shop_send'))}</button></section>`;
    }
    function directBlock(linkId, productId, qty) {
        const g = oneGroup(linkId, productId, qty); if (!g) return '';
        const s = g.store; const o = optOf(s); const fee = feeOf(g); const busy = X.busy === `send:${linkId}`;
        const sum = fee ? `<div class="shop-sub"><span>${esc(T('shop_fee'))}</span><span>${esc(fmt(fee, s.currency))}</span></div>` : '';
        return `<section class="mi-card shop-group fd-direct">${howCard(g)}${sum}<div class="shop-total"><span>${esc(T('shop_total'))}</span><strong>${esc(fmt(g.totalCents + fee, s.currency))}</strong></div>
            <p class="mi-muted shop-note">${esc(T('shop_pay'))}</p>${o.error || X.error ? `<p class="mi-err" role="alert">${esc(o.error || X.error)}</p>` : ''}
            <button type="button" class="mi-btn block" data-act="buy-s-now" data-id="${s.linkId}" data-value="${productId}" data-qty="${qty}"${X.busy || !o.mode || !o.date ? ' disabled' : ''}>${esc(T(busy ? 'shop_sending' : 'shop_send'))}</button></section>`;
    }
    // la etiqueta de un renglón de «Mi lista»: ya pedido, en el carrito o dónde lo venden
    function chip(w) {
        const tag = (text, on) => `<em class="by-chip shop-chip${on ? ' on' : ''}">${esc(text)}</em>`;
        const o = orderOfWant(w.id); if (o) return tag(T('shop_w_order', { st: T(`shop_st_${statusOf(o)}`) }), true);
        if (groups().some((g) => g.lines.some((l) => (wantOf(g.store.linkId, l.id) || {}).id === w.id))) return tag(T('shop_w_cart'), true);
        const m = matches(w); if (!m.length) return '';
        if (m.length === 1) return tag(T('shop_w_one', { price: fmt(m[0].p.priceCents, m[0].s.currency), store: m[0].s.name }), true);
        if (new Set(m.map((x) => x.s.currency)).size > 1) return tag(T('shop_w_some', { n: m.length }), true);
        return tag(T('shop_w_many', { n: m.length, price: fmt(Math.min(...m.map((x) => x.p.priceCents)), m[0].s.currency) }), true);
    }
    // en la ficha de un deseo: su pedido (si ya lo pidió) y lo que venden sus aliados, para agregarlo ahí mismo
    function itemBlock(w) {
        const o = orderOfWant(w.id); const m = matches(w);
        const ordered = o ? `<section class="mi-card shop-ordered"><b>${esc(T('shop_w_ordered', { b: o.businessName }))}</b><small>${esc([T(`shop_st_${statusOf(o)}`), slotText(o)].filter(Boolean).join(' · '))}</small><button type="button" class="mi-btn block" data-act="buy-s-order" data-id="${o.id}">${esc(T('shop_w_see'))}</button></section>` : '';
        const list = m.length ? `<h2 class="by-group">${esc(T('shop_w_h'))}</h2><div class="shop-list">${m.slice(0, 5).map(({ s, p }) => `<div class="shop-row"><button type="button" class="shop-open" data-act="buy-s-prod" data-id="${s.linkId}" data-value="${p.id}" data-want="${w.id}"><span class="by-ic">${F().catIcon(p.category)}</span><span class="by-body"><b>${esc(p.name)}</b><small>${esc(s.name)}</small><em>${esc(fmt(p.priceCents, s.currency))}</em></span></button>${stepper(s.linkId, p, w.id)}</div>`).join('')}</div><div class="shop-foot">${bar()}</div>` : '';
        return { html: `${X.error && (o || m.length) ? `<p class="mi-err" role="alert">${esc(X.error)}</p>` : ''}${ordered}${list}`, found: !!(o || m.length), ordered: !!o };
    }
    const orderRow = (o) => `<button type="button" class="by-row" data-act="buy-s-order" data-id="${o.id}"><span class="by-ic">${BAG}</span><span class="by-body"><b>${esc(o.businessName)}</b><small>${esc([pendingOrder(o) && o.slotDate ? `${dayName(o.slotDate)} ${o.slotFrom}` : F().dayLabel(localDay(o.createdAt)), count(o.lines.length)].join(' · '))}</small><em class="by-chip${['confirmed', 'ready', 'delivered'].includes(statusOf(o)) ? ' on' : ''}">${esc(T(`shop_st_${statusOf(o)}`))}</em></span><span class="by-amt">${esc(fmt(o.totalCents, o.currency))}</span></button>`;
    function cartView() {
        const g = groups(); const open = orders().filter(pendingOrder); const past = orders().filter((o) => !pendingOrder(o));
        const web = ctx.cartExtra ? ctx.cartExtra() : { html: '', n: 0 };
        const note = X.gone ? `<p class="mi-note" role="status">${esc(T('shop_gone'))}</p>` : '';
        const body = g.length || web.n ? `${g.map(groupCard).join('')}${web.html}<p class="mi-muted shop-pay">${esc(g.length ? T('shop_pay') : '')} ${esc(T('shop_after'))}</p>`
            : `<section class="mi-card by-empty"><span class="by-empty-ic">${BAG}</span><h2>${esc(T('shop_empty_h'))}</h2><p class="mi-muted">${esc(T('shop_empty'))}</p><button type="button" class="mi-btn" data-act="buy-back">${esc(T('shop_go_stores'))}</button></section>`;
        const list = [...open, ...(X.allOrders ? past : past.slice(0, 3))];
        const mine = orders().length ? `<h2 class="by-group">${esc(T('shop_orders'))}</h2><div class="by-list">${list.map(orderRow).join('')}</div>${past.length > 3 ? `<button type="button" class="fc-link" data-act="buy-s-more" aria-expanded="${X.allOrders}">${esc(X.allOrders ? T('shop_less') : T('shop_more', { n: orders().length }))}</button>` : ''}` : '';
        return (ctx.cartTop ? ctx.cartTop() : '') + note + (X.error ? `<p class="mi-err" role="alert">${esc(X.error)}</p>` : '') + body + mine + (ctx.cartTail ? ctx.cartTail() : '');
    }
    const step = (state, n, title, sub) => `<li class="${state}"><i aria-hidden="true">${state === 'done' ? '✓' : n}</i><span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></li>`;
    function orderView() {
        const o = orders().find((x) => x.id === X.orderId);
        const back = `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="buy-s-tab" data-value="cart">‹ ${esc(T('shop_back'))}</button><h1>${esc(T('shop_order'))}</h1></div>`;
        if (!o) return back + (X.loading || X.stale ? '<div class="mi-loading"><div class="mi-spin" role="status"></div></div>' : `<p class="mi-note">${esc(T('e_SHOP_NOT_FOUND'))}</p>`);
        const off = o.status === 'rejected' || o.status === 'cancelled';
        const confirmed = !!o.confirmedAt || ['confirmed', 'ready', 'delivered'].includes(o.status);
        const ready = !!o.readyAt || ['ready', 'delivered'].includes(o.status);
        const got = !!o.receivedAt;
        const readyKey = o.mode === 'delivery' ? 'shop_step_onway' : 'shop_step_ready';
        const how = o.slotDate ? `<div class="shop-when"><b>${esc(T(`shop_${o.mode}`))} · ${esc(slotText(o))}</b>${o.address ? `<small>${esc(o.address)}</small>` : ''}</div>` : '';
        const steps = off ? `<p class="shop-off">${esc(o.status === 'rejected' ? T('shop_rejected') : T('shop_cancelled'))}${o.status === 'rejected' && o.reason ? `<br>${esc(T('shop_reason', { r: o.reason }))}` : ''}</p>`
            : `<ol class="shop-steps">${step('done', 1, T('shop_step_sent'), when(o.createdAt))}${confirmed ? step('done', 2, `${T('shop_step_conf')}: ${fmt(o.totalCents, o.currency)}`, when(o.confirmedAt)) : step('now', 2, T('shop_step_wait'), '')}${ready ? step('done', 3, T(readyKey), when(o.readyAt)) : step(confirmed ? 'now' : '', 3, T(readyKey), T('shop_step_ready_h'))}${got ? step('done', 4, T('shop_step_got'), when(o.receivedAt)) : step(ready ? 'now' : '', 4, T('shop_step_got'), T('shop_step_got_h'))}</ol>`;
        const lines = `<div class="shop-lines">${o.lines.map((l) => `<div><span>${l.qty}× ${esc(l.name)}</span><span>${esc(fmt(l.priceCents * l.qty, o.currency))}</span></div>`).join('')}${o.feeCents ? `<div><span>${esc(T('shop_fee'))}</span><span>${esc(fmt(o.feeCents, o.currency))}</span></div>` : ''}<div class="sum"><span>${esc(T('shop_total'))}</span><span>${esc(fmt(o.totalCents, o.currency))}</span></div></div>`;
        let actions = '';
        if (got) actions = o.movementId ? `<button type="button" class="mi-btn ghost block" data-act="buy-s-see" data-id="${o.movementId}">${esc(T('shop_see'))}</button>` : '';
        else if (!off && X.recv && X.recv.id === o.id) actions = recvForm(o);
        else if (!off) actions = `${confirmed ? `<button type="button" class="mi-btn block" data-act="buy-s-recv">${esc(T('shop_recv'))}</button>` : ''}${o.status === 'sent' || o.status === 'confirmed' ? `<button type="button" class="mi-btn ghost block" data-act="buy-s-cancel">${esc(T('shop_cancel'))}</button>` : ''}`;
        return `${back}${X.error ? `<p class="mi-err" role="alert">${esc(X.error)}</p>` : ''}<section class="mi-card shop-order"><div><h2>${esc(o.businessName)}</h2><small class="mi-muted">${esc(T('shop_order_of', { d: F().dayLabel(localDay(o.createdAt)), c: count(o.lines.length) }))}</small></div>${how}${steps}${lines}${actions}</section>`;
    }
    function recvForm(o) {
        const r = X.recv;
        const mine = o.lines.map((l) => wantById(l.wantId)).filter(Boolean);
        const clear = mine.length ? `<label class="mi-switch"><strong>${esc(T('shop_w_clear', { n: mine.map((w) => w.name).join(', ') }))}</strong><input type="checkbox" data-bf="sclear"${r.clear ? ' checked' : ''}></label>` : '';
        return `<form id="mi-buy-shop-recv" class="shop-recv" novalidate><label class="by-lbl" for="mi-shop-paid">${esc(T('shop_paid'))}</label><input id="mi-shop-paid" data-bf="spaid" inputmode="decimal" data-money value="${esc(r.amount)}" autocomplete="off">
            ${o.currency !== myCurrency() ? `<p class="mi-muted">${esc(T('shop_paid_cur', { c: o.currency }))}</p>` : ''}
            <span class="by-lbl">${esc(T('shop_how'))}</span><div class="fin-chiprow" role="group" aria-label="${esc(T('shop_how'))}">${F().accounts().map((a) => `<button type="button" data-act="buy-s-acc" data-value="${a}" aria-pressed="${r.account === a}">${esc(F().accName(a))}</button>`).join('')}</div>
            ${clear}${r.error ? `<p class="mi-err" role="alert">${esc(r.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" data-act="buy-s-save"${X.busy ? ' disabled' : ''}>${esc(T('shop_save'))}</button></form>`;
    }
    // ---- la pantalla de un producto (se abre al tocarlo): foto grande, precio, cómo se recibe, descripción y cuántos ----
    const productOf = (linkId, productId) => { const s = stores().find((x) => x.linkId === linkId); const p = s && s.products.find((x) => x.id === productId); return p ? { s, p } : null; };
    const photoKey = (linkId, p) => `${linkId}:${p.id}:${p.photo}`;
    const heroInner = (linkId, p) => { const src = p.photo && X.photos.get(photoKey(linkId, p)); return src ? `<img src="${esc(src)}" alt="">` : F().catIcon(p.category); };
    // la foto se pide al abrir y se guarda mientras la app siga abierta; llega sin repintar la pantalla
    async function loadPhoto(linkId, productId) {
        const hit = productOf(linkId, productId); if (!hit || !hit.p.photo) return;
        const key = photoKey(linkId, hit.p); if (X.photos.has(key)) return;
        X.photos.set(key, '');
        try { const out = await H.api('GET', `/shop/photo/${linkId}/${productId}`); X.photos.set(key, /^data:image\/jpeg;base64,/.test(out.photo) ? out.photo : ''); }
        catch { X.photos.delete(key); return; } // sin señal se queda el icono y se vuelve a pedir al abrir otra vez
        const box = document.getElementById('mi-pd-hero');
        if (box && box.dataset.key === key) box.innerHTML = heroInner(linkId, hit.p);
    }
    // abajo: cuántos y el botón. Desde «¿Dónde?» (comprar paso a paso) el botón escoge; si no, va al carrito
    function prodBar(m) {
        const choose = m.from === 'wiz';
        const inCart = choose ? 0 : qtyOf(m.linkId, m.productId);
        const count = `<div class="mi-pd-qty" role="group" aria-label="${esc(T('shop_p_qty'))}"><button type="button" data-act="buy-s-pless" aria-label="${esc(T('shop_p_less'))}"${m.qty <= (inCart ? 0 : 1) ? ' disabled' : ''}>−</button><b aria-live="polite">${m.qty}</b><button type="button" data-act="buy-s-pplus" aria-label="${esc(T('shop_p_more'))}"${m.qty >= 99 ? ' disabled' : ''}>＋</button></div>`;
        const go = (act, key, ghost, extra) => `<button type="button" class="mi-btn mi-pd-go${ghost ? ' ghost' : ''}" data-act="${act}"${extra || ''}>${esc(T(key))}</button>`;
        if (choose) return `${m.single ? count : ''}${go('buy-f-pick', 'shop_p_choose', false, ` data-id="${m.linkId}" data-value="${m.productId}" data-qty="${m.single ? m.qty : ''}"`)}`;
        const main = !m.qty ? go('buy-s-prodadd', 'shop_p_remove', true) : !inCart ? go('buy-s-prodadd', 'shop_p_add') : inCart === m.qty ? go('buy-s-prodcart', 'shop_p_see') : go('buy-s-prodadd', 'shop_p_update');
        return `${count}${main}`;
    }
    const cartMark = () => { const n = cartCount(); return `${CART}${n ? `<b>${n}</b>` : ''}`; };
    function prodView(m) {
        const back = `<button type="button" class="mi-pd-round mi-pd-back" data-act="modal-close" aria-label="${esc(T('shop_p_back'))}">${BACK}</button>`;
        const shell = (label, inner) => `<div class="mi-pd" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="mi-pd-wrap">${back}${inner}</div></div>`;
        const hit = productOf(m.linkId, m.productId);
        if (!hit) return shell(T('shop_p_gone'), `<p class="mi-muted mi-pd-gone">${esc(T('shop_p_gone'))}</p>`);
        const { s, p } = hit;
        const fact = (icon, text) => `<li><i aria-hidden="true">${icon}</i><span>${esc(text)}</span></li>`;
        const any = s.modes.pickup || s.modes.delivery;
        const facts = [s.modes.pickup ? fact(SHOPFRONT, T('shop_pickup')) : '', s.modes.delivery ? fact(TRUCK, s.feeCents ? T('shop_p_delivery', { v: fmt(s.feeCents, s.currency) }) : T('shop_delivery')) : '', any && s.days.length ? fact(CLOCK, T('shop_p_slot')) : ''].join('');
        const cartBtn = m.from === 'wiz' ? '' : `<button type="button" class="mi-pd-round mi-pd-cart" id="mi-pd-cart" data-act="buy-s-prodcart" aria-label="${esc(T('shop_p_cart', { n: cartCount() }))}">${cartMark()}</button>`;
        return shell(p.name, `${cartBtn}<div class="mi-pd-scroll"><div class="mi-pd-hero" id="mi-pd-hero" data-key="${esc(photoKey(m.linkId, p))}">${heroInner(m.linkId, p)}</div>
            <div class="mi-pd-sheet"><i class="mi-pd-grab" aria-hidden="true"></i><h2>${esc(p.name)}</h2><p class="mi-pd-store">${esc(s.name)}</p><p class="mi-pd-price">${esc(fmt(p.priceCents, s.currency))}</p>
            <p class="mi-pd-pay">${CASH}<span>${esc(T('shop_p_pay'))}</span></p>${any ? `<ul class="mi-pd-facts">${facts}</ul>` : `<p class="shop-warn">${esc(T('shop_no_modes'))}</p>`}
            ${p.descr ? `<p class="mi-pd-descr">${esc(p.descr)}</p>` : ''}</div></div>
            <div class="mi-pd-bar" id="mi-pd-bar">${prodBar(m)}</div>`);
    }
    // cambiar cuántos no repinta la pantalla (la foto no parpadea ni se regresa arriba)
    function refreshProd() {
        const m = S.modal; const foot = document.getElementById('mi-pd-bar'); if (!m || !foot) return;
        foot.innerHTML = prodBar(m);
        const mark = document.getElementById('mi-pd-cart'); if (mark) { mark.innerHTML = cartMark(); mark.setAttribute('aria-label', T('shop_p_cart', { n: cartCount() })); }
    }
    function view() { return X.tab === 'order' ? orderView() : X.tab === 'stores' ? storesView() : cartView(); }
    function modal(m) {
        if (m.type === 'buy-s-prod') return prodView(m);
        if (m.type !== 'buy-s-cancel') return '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('shop_cancel_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('shop_cancel_no'))}</button><button type="button" class="mi-btn danger" data-act="buy-s-cancel-do" data-id="${m.id}">${esc(T('shop_cancel_yes'))}</button></div></div></div>`;
    }

    // ---- acciones ----
    const top = () => window.scrollTo(0, 0);
    function openOrder(id) { Object.assign(X, { tab: 'order', orderId: id, recv: null, error: '', stale: true }); H.render(); top(); load(); }
    async function send(linkId, only) {
        const g = only ? oneGroup(linkId, only.productId, only.qty) : groups().find((x) => x.store.linkId === linkId); if (!g || X.busy) return;
        const key = only ? `${linkId}:${only.productId}:${only.qty}` : String(linkId);
        const o = optOf(g.store); const address = String(o.address || '').trim();
        o.error = !o.mode ? T('shop_no_modes') : !o.date ? T('shop_no_days') : !o.from ? T('shop_pick_time') : o.mode === 'delivery' && address.length < 8 ? T('shop_pick_address') : '';
        if (o.error) { H.render(); return; }
        if (!X.uids[key]) X.uids[key] = F().newUid(); // el mismo envío repetido (mala señal) no duplica el pedido
        X.busy = `send:${linkId}`; X.error = ''; X.gone = false; H.render();
        try {
            const delivery = o.mode === 'delivery';
            const lines = g.lines.map((l) => ({ productId: l.id, qty: l.qty, wantId: (wantOf(linkId, l.id) || {}).id || (only ? autoWant(linkId, l.id) : 0) }));
            const out = await H.api('POST', '/shop/orders', { linkId, uid: X.uids[key], lines, mode: o.mode, date: o.date, from: o.from, address: delivery ? address : '', placeId: delivery ? o.placeId : 0 });
            if (only) setQty(linkId, only.productId, 0); else { delete cart()[linkId]; saveCart(); delete links()[linkId]; saveLinks(); }
            dropUid(linkId); delete X.opts[linkId];
            if (ctx.sent) ctx.sent(out.order, linkId, g.lines);
            X.data.orders = [out.order, ...orders().filter((o) => o.id !== out.order.id)];
            X.busy = ''; X.tab = 'order'; X.orderId = out.order.id; X.stale = true; H.toast(T('shop_sent')); paint(); top(); load();
        } catch (e) { X.busy = ''; if (H.fail(e, true)) return; X.error = H.errText(e); X.stale = true; paint(); load(); }
    }
    async function cancel(id) {
        try { const out = await H.api('POST', `/shop/orders/${id}/cancel`); X.data.orders = orders().map((o) => (o.id === id ? out.order : o)); H.toast(T('shop_cancel_done')); }
        catch (e) { if (H.fail(e, true)) return; X.error = H.errText(e); X.stale = true; }
        H.render(); load();
    }
    async function save() {
        const r = X.recv; if (!r || X.busy) return;
        if (F().parseAmount(r.amount) === null) { r.error = T('e_AMOUNT'); H.render(); return; }
        X.busy = 'recv'; r.error = ''; H.render();
        try {
            const out = await H.api('POST', `/shop/orders/${r.id}/received`, { amount: F().normAmount(r.amount), account: r.account, date: ctx.today(), keepList: !r.clear });
            X.data.orders = orders().map((o) => (o.id === r.id ? out.order : o));
            if (ctx.received) ctx.received(out.order);
            X.busy = ''; X.recv = null; F().touched(); ctx.stale(); H.toast(T('shop_saved')); paint(); ctx.reload();
        } catch (e) { X.busy = ''; if (H.fail(e, true)) return; if (X.recv) X.recv.error = H.errText(e); X.stale = true; paint(); load(); }
    }
    function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || 0;
        switch (act) {
            case 'buy-s-tab': Object.assign(X, { tab: v, recv: null, error: '', q: v === 'stores' ? X.q : '', stale: true }); H.render(); top(); load(); break;
            case 'buy-s-ally': X.ally = Number(v) || 0; H.render(); break;
            case 'buy-s-plus': {
                const product = Number(v); const first = !qtyOf(id, product); setQty(id, product, qtyOf(id, product) + 1);
                const wanted = Number(el.dataset.want) || 0; if (wanted) setLink(id, product, wanted); else if (first) setLink(id, product, autoWant(id, product));
                X.gone = false; H.render(); break;
            }
            case 'buy-s-unlink': setLink(id, Number(v), 0); H.render(); break;
            case 'buy-s-prod': {
                const product = Number(v); const choose = el.dataset.from === 'wiz';
                S.modal = { type: 'buy-s-prod', linkId: id, productId: product, from: choose ? 'wiz' : '', single: choose && el.dataset.single === '1', want: Number(el.dataset.want) || 0, qty: (choose && Number(el.dataset.qty)) || qtyOf(id, product) || 1 };
                H.render(); loadPhoto(id, product); break;
            }
            case 'buy-s-pless': case 'buy-s-pplus': {
                const m = S.modal; if (!m || m.type !== 'buy-s-prod') break;
                const min = m.from !== 'wiz' && qtyOf(m.linkId, m.productId) ? 0 : 1; // lo que ya está en el carrito se puede quitar desde aquí
                m.qty = Math.max(min, Math.min(99, m.qty + (act === 'buy-s-pplus' ? 1 : -1))); refreshProd(); break;
            }
            case 'buy-s-prodadd': {
                const m = S.modal; if (!m || m.type !== 'buy-s-prod') break;
                put(m.linkId, m.productId, m.qty); if (m.want && m.qty) setLink(m.linkId, m.productId, m.want);
                if (m.qty) H.toast(T('shop_p_added')); else m.qty = 1;
                refreshProd(); break;
            }
            case 'buy-s-prodcart': S.modal = null; ctx.goCart(); break;
            case 'buy-s-minus': setQty(id, Number(v), qtyOf(id, Number(v)) - 1); H.render(); break;
            case 'buy-s-send': send(id); break;
            case 'buy-s-now': send(id, { productId: Number(v), qty: Number(el.dataset.qty) || 1 }); break;
            case 'buy-s-mode': case 'buy-s-day': case 'buy-s-time': case 'buy-s-place': {
                const o = X.opts[id]; if (!o) break;
                if (act === 'buy-s-mode') o.mode = v; else if (act === 'buy-s-day') o.date = v; else if (act === 'buy-s-time') o.from = v;
                else { o.placeId = Number(v) || 0; const p = places().find((x) => x.id === o.placeId); o.address = p ? p.address : ''; }
                o.error = ''; X.error = ''; dropUid(id); H.render(); break;
            }
            case 'buy-s-order': openOrder(id); break;
            case 'buy-s-more': X.allOrders = !X.allOrders; H.render(); break;
            case 'buy-s-cancel': S.modal = { type: 'buy-s-cancel', id: X.orderId }; H.render(); break;
            case 'buy-s-cancel-do': S.modal = null; cancel(id); break;
            case 'buy-s-recv': { const o = orders().find((x) => x.id === X.orderId); if (!o) break; X.recv = { id: o.id, amount: o.currency === myCurrency() ? F().shortAmount(o.totalCents) : '', account: 'cash', clear: true, error: '' }; H.render(); break; }
            case 'buy-s-acc': if (X.recv) { X.recv.account = v; H.render(); } break;
            case 'buy-s-see': ctx.openBuy(id); break;
            default: break; // «buy-s-save» lo manda el formulario
        }
    }
    function input(el) {
        if (el.dataset.bf === 'sclear') { if (X.recv) X.recv.clear = el.checked; return; }
        if (el.dataset.bf === 'sq') { X.q = el.value; refresh(); } else if (el.dataset.bf === 'saddr') { const id = Number(el.dataset.id); const o = X.opts[id]; if (o) { o.address = el.value; dropUid(id); } } else if (el.dataset.bf === 'spaid' && X.recv) { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); X.recv.amount = el.value; }
    }

    const close = () => { X.tab = 'list'; X.recv = null; X.error = ''; };
    const openCart = () => { Object.assign(X, { tab: 'cart', recv: null, error: '', stale: true }); load(); };
    return { tab, view, modal, after, enter, reset, click, input, save, openOrder, typing, chip, itemBlock, refresh: () => { if (searching()) refresh(); },
        stores, orders, groups, qtyOf, put, stepper, fmt, directBlock, hasNews, close, openCart,
        hasWant: (id) => !!orderOfWant(id) || groups().some((g) => g.lines.some((l) => (wantOf(g.store.linkId, l.id) || {}).id === id)) };
};
})();
