// ---------------------------------------------------------------------------
// «TIENDAS», «CARRITO» y «MI PEDIDO» (Daniel, 2026-12-26: «que puedas comprar directo filtrando por aliados, y agregar así como en mi carrito»), dentro de Finanzas › Por comprar, en /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiShop y lo arma mi-buy.js.
//   · Solo se ve cuando algún aliado publicó productos (o ya hay un pedido). Sin eso, «Por comprar» queda igual que siempre.
//   · El carrito vive en el teléfono; al negocio solo le llega lo que se le manda a él. Los precios los pone el servidor: aquí solo se dice qué y cuántos.
//   · No se cobra nada: se paga en el negocio al recoger. «Ya lo recibí» anota el gasto en tus Finanzas.
// Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        shop_tab_list: 'Mi lista', shop_tab_stores: 'Tiendas', shop_tab_cart: 'Carrito', shop_tabs: 'Secciones de Por comprar', shop_new: 'hay novedades en un pedido',
        shop_search: 'Buscar en tus aliados', shop_all: 'Todos', shop_allies: 'De qué negocio', shop_none: 'Nada con «{q}».', shop_no_products: 'Tus aliados no tienen productos a la venta por ahora.',
        shop_add: 'Agregar {n}', shop_minus: 'Quitar uno de {n}', shop_plus: 'Agregar otro de {n}', shop_each: '{p} c/u',
        shop_count1: '1 cosa', shop_count: '{n} cosas', shop_see_cart: 'Ver carrito', shop_total: 'Total aproximado',
        shop_empty_h: 'Tu carrito está vacío', shop_empty: 'Agrega cosas de tus aliados y mándales el pedido.', shop_go_stores: 'Ver tiendas', shop_gone: 'Algo de tu carrito ya no está a la venta y se quitó.',
        shop_send: 'Enviar pedido', shop_sending: 'Enviando…', shop_sent: 'Pedido enviado', shop_pay: 'Pagas directo al negocio. SGN no cobra ni guarda tarjetas.',
        shop_orders: 'Mis pedidos', shop_more: 'Ver todos ({n})', shop_less: 'Ver menos',
        shop_st_sent: 'Enviado', shop_st_confirmed: 'Confirmado', shop_st_ready: 'Listo para recoger', shop_st_delivered: 'Entregado', shop_st_received: 'Recibido', shop_st_rejected: 'No disponible', shop_st_cancelled: 'Cancelado',
        shop_order: 'Mi pedido', shop_order_of: 'Pedido del {d} · {c}', shop_back: 'Carrito',
        shop_step_sent: 'Enviado', shop_step_wait: 'Esperando que el negocio confirme', shop_step_conf: 'El negocio confirmó', shop_step_ready: 'Listo para recoger', shop_step_ready_h: 'Te avisamos', shop_step_got: 'Recibido', shop_step_got_h: 'Queda como gasto, con su ticket',
        shop_rejected: 'El negocio no puede surtir este pedido.', shop_reason: 'Motivo: {r}', shop_cancelled: 'Cancelaste este pedido.',
        shop_recv: 'Ya lo recibí', shop_cancel: 'Cancelar pedido', shop_cancel_ask: '¿Cancelar este pedido?', shop_cancel_no: 'No', shop_cancel_yes: 'Sí, cancelar', shop_cancel_done: 'Pedido cancelado', shop_see: 'Ver mi gasto y ponerle ticket',
        shop_paid: '¿Cuánto pagaste?', shop_paid_cur: 'El pedido está en {c}: escribe lo que pagaste en tu moneda.', shop_how: '¿Cómo pagaste?', shop_save: 'Guardar como gasto', shop_saved: 'Listo: quedó como gasto',
        n_shop_group: 'Tus pedidos', n_shop_confirmed: '{b} confirmó tu pedido.', n_shop_ready: 'Tu pedido en {b} ya está listo para recoger.', n_shop_delivered: '{b} marcó tu pedido como entregado: di «Ya lo recibí».', n_shop_rejected: '{b} no puede surtir tu pedido.', n_go_order: 'Ver pedido',
        e_SHOP_NOT_FOUND: 'Ese pedido o negocio ya no está disponible.', e_SHOP_STATE: 'El pedido ya cambió. Se volvió a leer.', e_SHOP_GONE: 'Algo ya no está a la venta. Revisa tu carrito.', e_SHOP_TOO_MANY_OPEN: 'Ya tienes 5 pedidos abiertos con este negocio. Espera a que avancen o cancela uno.', e_SHOP_LINES: 'Revisa tu carrito: hasta 30 cosas y 99 de cada una.', e_SHOP_UID: 'No se pudo enviar. Vuelve a intentar.',
        m_buy_s_tab: 'Cambia entre tu lista, las tiendas de tus aliados y tu carrito.', m_buy_s_tab_e: 'Entras a «Tiendas» para echar la leche al carrito.',
        m_buy_s_ally: 'Muestra solo los productos de ese negocio.', m_buy_s_ally_e: 'Solo lo de la tienda de la esquina.',
        m_buy_s_plus: 'Agrega uno a tu carrito. Todavía no se pide nada.', m_buy_s_plus_e: 'Dos veces «＋»: llevas 2 leches.',
        m_buy_s_minus: 'Quita uno de tu carrito.', m_buy_s_minus_e: 'Te arrepientes de una: la quitas.',
        m_buy_s_send: 'Manda el pedido a ese negocio para que te lo aparte. No se cobra: pagas al recoger.', m_buy_s_send_e: 'Mandas tu súper y pasas por él en la tarde.',
        m_buy_s_order: 'Abre ese pedido: en qué va y qué pediste.', m_buy_s_order_e: 'Para saber si ya está listo.',
        m_buy_s_more: 'Muestra todos tus pedidos o solo los últimos.', m_buy_s_more_e: 'Para buscar uno anterior.',
        m_buy_s_cancel: 'Cancela el pedido. Solo mientras el negocio no lo tenga listo.', m_buy_s_cancel_e: 'Ya no vas a poder pasar: lo cancelas.',
        m_buy_s_recv: 'Dilo cuando ya lo tengas: anotas cuánto pagaste y queda como gasto.', m_buy_s_recv_e: 'Sales de la tienda con tu bolsa y lo marcas.',
        m_buy_s_acc: 'Di cómo pagaste.', m_buy_s_acc_e: 'En efectivo.',
        m_buy_s_save: 'Guarda la compra en tus gastos.', m_buy_s_save_e: 'Quedan $185 en «Mi súper».',
        m_buy_s_see: 'Abre ese gasto para agregarle ticket, factura o foto.', m_buy_s_see_e: 'Le tomas foto al ticket.',
        m_buy_s_open: 'Abre ese pedido.', m_buy_s_open_e: 'Desde el aviso de «ya está listo».',
    },
    en: {
        shop_tab_list: 'My list', shop_tab_stores: 'Stores', shop_tab_cart: 'Cart', shop_tabs: 'To buy sections', shop_new: 'an order has news',
        shop_search: 'Search your allies', shop_all: 'All', shop_allies: 'Which business', shop_none: 'Nothing with “{q}”.', shop_no_products: 'Your allies have no products for sale right now.',
        shop_add: 'Add {n}', shop_minus: 'Remove one {n}', shop_plus: 'Add another {n}', shop_each: '{p} each',
        shop_count1: '1 item', shop_count: '{n} items', shop_see_cart: 'View cart', shop_total: 'Approximate total',
        shop_empty_h: 'Your cart is empty', shop_empty: 'Add things from your allies and send them the order.', shop_go_stores: 'See stores', shop_gone: 'Something in your cart is no longer for sale and was removed.',
        shop_send: 'Send order', shop_sending: 'Sending…', shop_sent: 'Order sent', shop_pay: 'You pay the business directly. SGN does not charge or keep cards.',
        shop_orders: 'My orders', shop_more: 'See all ({n})', shop_less: 'See less',
        shop_st_sent: 'Sent', shop_st_confirmed: 'Confirmed', shop_st_ready: 'Ready for pickup', shop_st_delivered: 'Delivered', shop_st_received: 'Received', shop_st_rejected: 'Not available', shop_st_cancelled: 'Cancelled',
        shop_order: 'My order', shop_order_of: 'Order of {d} · {c}', shop_back: 'Cart',
        shop_step_sent: 'Sent', shop_step_wait: 'Waiting for the business to confirm', shop_step_conf: 'The business confirmed', shop_step_ready: 'Ready for pickup', shop_step_ready_h: 'We will let you know', shop_step_got: 'Received', shop_step_got_h: 'Becomes an expense, with its receipt',
        shop_rejected: 'The business cannot fill this order.', shop_reason: 'Reason: {r}', shop_cancelled: 'You cancelled this order.',
        shop_recv: 'I got it', shop_cancel: 'Cancel order', shop_cancel_ask: 'Cancel this order?', shop_cancel_no: 'No', shop_cancel_yes: 'Yes, cancel', shop_cancel_done: 'Order cancelled', shop_see: 'See my expense and add the receipt',
        shop_paid: 'How much did you pay?', shop_paid_cur: 'The order is in {c}: type what you paid in your currency.', shop_how: 'How did you pay?', shop_save: 'Save as an expense', shop_saved: 'Done: saved as an expense',
        n_shop_group: 'Your orders', n_shop_confirmed: '{b} confirmed your order.', n_shop_ready: 'Your order at {b} is ready for pickup.', n_shop_delivered: '{b} marked your order as delivered: tap “I got it”.', n_shop_rejected: '{b} cannot fill your order.', n_go_order: 'View order',
        e_SHOP_NOT_FOUND: 'That order or business is no longer available.', e_SHOP_STATE: 'The order already changed. It was reloaded.', e_SHOP_GONE: 'Something is no longer for sale. Check your cart.', e_SHOP_TOO_MANY_OPEN: 'You already have 5 open orders with this business. Wait for them to move or cancel one.', e_SHOP_LINES: 'Check your cart: up to 30 things and 99 of each.', e_SHOP_UID: 'It could not be sent. Try again.',
        m_buy_s_tab: 'Switches between your list, your allies’ stores and your cart.', m_buy_s_tab_e: 'You open “Stores” to put milk in the cart.',
        m_buy_s_ally: 'Shows only that business’s products.', m_buy_s_ally_e: 'Only the corner store’s things.',
        m_buy_s_plus: 'Adds one to your cart. Nothing is ordered yet.', m_buy_s_plus_e: 'Tap “＋” twice: you have 2 milks.',
        m_buy_s_minus: 'Removes one from your cart.', m_buy_s_minus_e: 'You change your mind about one: remove it.',
        m_buy_s_send: 'Sends the order to that business so they set it aside. Nothing is charged: you pay on pickup.', m_buy_s_send_e: 'You send your groceries and pick them up in the afternoon.',
        m_buy_s_order: 'Opens that order: where it stands and what you ordered.', m_buy_s_order_e: 'To know if it is ready.',
        m_buy_s_more: 'Shows all your orders or only the latest.', m_buy_s_more_e: 'To find an earlier one.',
        m_buy_s_cancel: 'Cancels the order. Only while the business has not marked it ready.', m_buy_s_cancel_e: 'You cannot go anymore: you cancel it.',
        m_buy_s_recv: 'Tap it once you have it: note what you paid and it becomes an expense.', m_buy_s_recv_e: 'You leave the store with your bag and mark it.',
        m_buy_s_acc: 'Say how you paid.', m_buy_s_acc_e: 'In cash.',
        m_buy_s_save: 'Saves the purchase in your expenses.', m_buy_s_save_e: '$185 lands under “Groceries”.',
        m_buy_s_see: 'Opens that expense to add the receipt, invoice or photo.', m_buy_s_see_e: 'You take a photo of the receipt.',
        m_buy_s_open: 'Opens that order.', m_buy_s_open_e: 'From the “ready” notice.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const BAG = svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>');
const ACTIVE = ['sent', 'confirmed', 'ready'];
const pad = (n) => String(n).padStart(2, '0');
const localDay = (stamp) => { const d = new Date(stamp); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

window.MiShop = function MiShop(H, ctx) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ data: null, loading: false, stale: true, error: '', seq: 0, tab: 'list', q: '', ally: 0, cart: null, cartOwner: '', orderId: 0, recv: null, busy: '', uids: {}, gone: false, allOrders: false });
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
    const has = () => !!(stores().length || orders().length);
    const tab = () => (has() ? X.tab : 'list');
    const statusOf = (o) => (o.receivedAt ? 'received' : o.status);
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
    function setQty(linkId, productId, qty) {
        const c = cart(); const n = Math.max(0, Math.min(99, qty));
        if (!c[linkId]) c[linkId] = {};
        if (n) c[linkId][productId] = n; else delete c[linkId][productId];
        if (!Object.keys(c[linkId]).length) delete c[linkId];
        delete X.uids[linkId]; // lo que se manda cambió: es otro pedido
        saveCart();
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
    const typing = () => { const el = document.activeElement; return !!el && (el.id === 'mi-shop-q' || el.id === 'mi-shop-paid'); };
    const paint = () => { if (!ctx.onScreen() || S.modal) return; if (searching()) refresh(); else if (!typing()) H.render(); };
    async function load(force) {
        if (X.loading || (!force && !X.stale)) return;
        if (offline()) return;
        const seq = ++X.seq; X.loading = true; X.stale = false;
        try { const out = await H.api('GET', '/shop'); if (seq !== X.seq) return; X.data = { stores: out.stores || [], orders: out.orders || [] }; prune(); }
        catch (e) { if (seq !== X.seq) return; H.fail(e, true); } // sin tienda no se estorba a la lista: se vuelve a pedir al entrar otra vez
        finally { if (seq === X.seq) { X.loading = false; paint(); } }
    }
    function after() { if (ctx.onScreen() && X.stale && !X.loading) load(); }
    function enter() { Object.assign(X, { tab: 'list', q: '', ally: 0, orderId: 0, recv: null, error: '', stale: true, gone: false, allOrders: false }); }
    function reset() { X = fresh(); }

    // ---- piezas ----
    function tabs() {
        if (!has()) return '';
        const n = cartCount(); const news = orders().some((o) => !o.receivedAt && ['confirmed', 'ready', 'delivered'].includes(o.status)); // un punto: hay un pedido que ya contestaron y falta recibir
        const b = (value, label, extra) => `<button type="button" data-act="buy-s-tab" data-value="${value}" aria-pressed="${(X.tab === 'order' ? 'cart' : X.tab) === value}">${esc(label)}${extra || ''}</button>`;
        return `<div class="shop-tabs" role="group" aria-label="${esc(T('shop_tabs'))}">${b('list', T('shop_tab_list'))}${b('stores', T('shop_tab_stores'))}${b('cart', T('shop_tab_cart'), `${n ? `<i>${n}</i>` : ''}${news ? `<span class="shop-dot"><span class="mi-sr">${esc(T('shop_new'))}</span></span>` : ''}`)}</div>`;
    }
    const stepper = (linkId, p) => {
        const q = qtyOf(linkId, p.id); const at = `data-id="${linkId}" data-value="${p.id}"`;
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
        return Array.from(by).map(([category, cents]) => {
            const c = (sum.categories || []).find((x) => x.category === category); if (!c || !c.budgetCents) return '';
            const left = c.budgetCents - c.spentCents; const cat = ctx.catName(category);
            if (left < 0) return `<p class="by-fit bad">${esc(T('by_already', { cat, v: fmt(-left, g.store.currency) }))}</p>`;
            return cents <= left ? `<p class="by-fit ok">${esc(T('by_fit', { cat, v: fmt(left, g.store.currency) }))}</p>` : `<p class="by-fit bad">${esc(T('by_over', { cat, v: fmt(cents - left, g.store.currency) }))}</p>`;
        }).join('');
    }
    function groupCard(g) {
        const s = g.store; const busy = X.busy === `send:${s.linkId}`;
        return `<section class="mi-card shop-group"><h2>${esc(s.name)}</h2>
            ${g.lines.map((l) => `<div class="shop-line"><span class="by-body"><b>${esc(l.name)}</b><small>${esc(T('shop_each', { p: fmt(l.priceCents, s.currency) }))}</small></span>${stepper(s.linkId, l)}<span class="by-amt">${esc(fmt(l.priceCents * l.qty, s.currency))}</span></div>`).join('')}
            <div class="shop-total"><span>${esc(T('shop_total'))}</span><strong>${esc(fmt(g.totalCents, s.currency))}</strong></div>${fits(g)}
            <button type="button" class="mi-btn block" data-act="buy-s-send" data-id="${s.linkId}"${X.busy ? ' disabled' : ''}>${esc(T(busy ? 'shop_sending' : 'shop_send'))}</button></section>`;
    }
    const orderRow = (o) => `<button type="button" class="by-row" data-act="buy-s-order" data-id="${o.id}"><span class="by-ic">${BAG}</span><span class="by-body"><b>${esc(o.businessName)}</b><small>${esc([F().dayLabel(localDay(o.createdAt)), count(o.lines.length)].join(' · '))}</small><em class="by-chip${['confirmed', 'ready', 'delivered'].includes(statusOf(o)) ? ' on' : ''}">${esc(T(`shop_st_${statusOf(o)}`))}</em></span><span class="by-amt">${esc(fmt(o.totalCents, o.currency))}</span></button>`;
    function cartView() {
        const g = groups(); const open = orders().filter(pendingOrder); const past = orders().filter((o) => !pendingOrder(o));
        const note = X.gone ? `<p class="mi-note" role="status">${esc(T('shop_gone'))}</p>` : '';
        const body = g.length ? `${g.map(groupCard).join('')}<p class="mi-muted shop-pay">${esc(T('shop_pay'))}</p>`
            : `<section class="mi-card by-empty"><span class="by-empty-ic">${BAG}</span><h2>${esc(T('shop_empty_h'))}</h2><p class="mi-muted">${esc(T('shop_empty'))}</p>${stores().length ? `<button type="button" class="mi-btn" data-act="buy-s-tab" data-value="stores">${esc(T('shop_go_stores'))}</button>` : ''}</section>`;
        const list = [...open, ...(X.allOrders ? past : past.slice(0, 3))];
        const mine = orders().length ? `<h2 class="by-group">${esc(T('shop_orders'))}</h2><div class="by-list">${list.map(orderRow).join('')}</div>${past.length > 3 ? `<button type="button" class="fc-link" data-act="buy-s-more" aria-expanded="${X.allOrders}">${esc(X.allOrders ? T('shop_less') : T('shop_more', { n: orders().length }))}</button>` : ''}` : '';
        return note + (X.error ? `<p class="mi-err" role="alert">${esc(X.error)}</p>` : '') + body + mine;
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
        const steps = off ? `<p class="shop-off">${esc(o.status === 'rejected' ? T('shop_rejected') : T('shop_cancelled'))}${o.status === 'rejected' && o.reason ? `<br>${esc(T('shop_reason', { r: o.reason }))}` : ''}</p>`
            : `<ol class="shop-steps">${step('done', 1, T('shop_step_sent'), when(o.createdAt))}${confirmed ? step('done', 2, `${T('shop_step_conf')}: ${fmt(o.totalCents, o.currency)}`, when(o.confirmedAt)) : step('now', 2, T('shop_step_wait'), '')}${ready ? step('done', 3, T('shop_step_ready'), when(o.readyAt)) : step(confirmed ? 'now' : '', 3, T('shop_step_ready'), T('shop_step_ready_h'))}${got ? step('done', 4, T('shop_step_got'), when(o.receivedAt)) : step(ready ? 'now' : '', 4, T('shop_step_got'), T('shop_step_got_h'))}</ol>`;
        const lines = `<div class="shop-lines">${o.lines.map((l) => `<div><span>${l.qty}× ${esc(l.name)}</span><span>${esc(fmt(l.priceCents * l.qty, o.currency))}</span></div>`).join('')}<div class="sum"><span>${esc(T('shop_total'))}</span><span>${esc(fmt(o.totalCents, o.currency))}</span></div></div>`;
        let actions = '';
        if (got) actions = o.movementId ? `<button type="button" class="mi-btn ghost block" data-act="buy-s-see" data-id="${o.movementId}">${esc(T('shop_see'))}</button>` : '';
        else if (!off && X.recv && X.recv.id === o.id) actions = recvForm(o);
        else if (!off) actions = `${confirmed ? `<button type="button" class="mi-btn block" data-act="buy-s-recv">${esc(T('shop_recv'))}</button>` : ''}${o.status === 'sent' || o.status === 'confirmed' ? `<button type="button" class="mi-btn ghost block" data-act="buy-s-cancel">${esc(T('shop_cancel'))}</button>` : ''}`;
        return `${back}${X.error ? `<p class="mi-err" role="alert">${esc(X.error)}</p>` : ''}<section class="mi-card shop-order"><div><h2>${esc(o.businessName)}</h2><small class="mi-muted">${esc(T('shop_order_of', { d: F().dayLabel(localDay(o.createdAt)), c: count(o.lines.length) }))}</small></div>${steps}${lines}${actions}</section>`;
    }
    function recvForm(o) {
        const r = X.recv;
        return `<form id="mi-buy-shop-recv" class="shop-recv" novalidate><label class="by-lbl" for="mi-shop-paid">${esc(T('shop_paid'))}</label><input id="mi-shop-paid" data-bf="spaid" inputmode="decimal" value="${esc(r.amount)}" autocomplete="off">
            ${o.currency !== myCurrency() ? `<p class="mi-muted">${esc(T('shop_paid_cur', { c: o.currency }))}</p>` : ''}
            <span class="by-lbl">${esc(T('shop_how'))}</span><div class="fin-chiprow" role="group" aria-label="${esc(T('shop_how'))}">${F().accounts().map((a) => `<button type="button" data-act="buy-s-acc" data-value="${a}" aria-pressed="${r.account === a}">${esc(F().accName(a))}</button>`).join('')}</div>
            ${r.error ? `<p class="mi-err" role="alert">${esc(r.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" data-act="buy-s-save"${X.busy ? ' disabled' : ''}>${esc(T('shop_save'))}</button></form>`;
    }
    function view() { return X.tab === 'order' ? orderView() : X.tab === 'stores' ? storesView() : cartView(); }
    function modal(m) {
        if (m.type !== 'buy-s-cancel') return '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('shop_cancel_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('shop_cancel_no'))}</button><button type="button" class="mi-btn danger" data-act="buy-s-cancel-do" data-id="${m.id}">${esc(T('shop_cancel_yes'))}</button></div></div></div>`;
    }

    // ---- acciones ----
    const top = () => window.scrollTo(0, 0);
    function openOrder(id) { Object.assign(X, { tab: 'order', orderId: id, recv: null, error: '', stale: true }); H.render(); top(); load(); }
    async function send(linkId) {
        const g = groups().find((x) => x.store.linkId === linkId); if (!g || X.busy) return;
        if (!X.uids[linkId]) X.uids[linkId] = F().newUid(); // el mismo envío repetido (mala señal) no duplica el pedido
        X.busy = `send:${linkId}`; X.error = ''; X.gone = false; H.render();
        try {
            const out = await H.api('POST', '/shop/orders', { linkId, uid: X.uids[linkId], lines: g.lines.map((l) => ({ productId: l.id, qty: l.qty })) });
            delete cart()[linkId]; delete X.uids[linkId]; saveCart();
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
            const out = await H.api('POST', `/shop/orders/${r.id}/received`, { amount: F().normAmount(r.amount), account: r.account, date: ctx.today() });
            X.data.orders = orders().map((o) => (o.id === r.id ? out.order : o));
            X.busy = ''; X.recv = null; F().touched(); ctx.stale(); H.toast(T('shop_saved')); paint(); ctx.reload();
        } catch (e) { X.busy = ''; if (H.fail(e, true)) return; if (X.recv) X.recv.error = H.errText(e); X.stale = true; paint(); load(); }
    }
    function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || 0;
        switch (act) {
            case 'buy-s-tab': Object.assign(X, { tab: v, recv: null, error: '', q: v === 'stores' ? X.q : '', stale: true }); H.render(); top(); load(); break;
            case 'buy-s-ally': X.ally = Number(v) || 0; H.render(); break;
            case 'buy-s-plus': setQty(id, Number(v), qtyOf(id, Number(v)) + 1); X.gone = false; H.render(); break;
            case 'buy-s-minus': setQty(id, Number(v), qtyOf(id, Number(v)) - 1); H.render(); break;
            case 'buy-s-send': send(id); break;
            case 'buy-s-order': openOrder(id); break;
            case 'buy-s-more': X.allOrders = !X.allOrders; H.render(); break;
            case 'buy-s-cancel': S.modal = { type: 'buy-s-cancel', id: X.orderId }; H.render(); break;
            case 'buy-s-cancel-do': S.modal = null; cancel(id); break;
            case 'buy-s-recv': { const o = orders().find((x) => x.id === X.orderId); if (!o) break; X.recv = { id: o.id, amount: o.currency === myCurrency() ? F().shortAmount(o.totalCents) : '', account: 'cash', error: '' }; H.render(); break; }
            case 'buy-s-acc': if (X.recv) { X.recv.account = v; H.render(); } break;
            case 'buy-s-see': ctx.openBuy(id); break;
            default: break; // «buy-s-save» lo manda el formulario
        }
    }
    function input(el) {
        if (el.dataset.bf === 'sq') { X.q = el.value; refresh(); } else if (el.dataset.bf === 'spaid' && X.recv) { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); X.recv.amount = el.value; }
    }

    return { tabs, tab, view, modal, after, enter, reset, click, input, save, openOrder, typing, refresh: () => { if (searching()) refresh(); } };
};
})();
