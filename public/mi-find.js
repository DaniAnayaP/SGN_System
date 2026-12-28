// ---------------------------------------------------------------------------
// «COMPRAS» · BUSCADOR (Daniel, 2026-12-27: «primero una búsqueda general de todo, de nuestros aliados o externos… de ahí elijas si es comprar ya o agregar a carrito; búsqueda por categorías, subcategorías»),
// dentro de Finanzas personales en /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiFind y mi-buy.js lo arma.
//   · AL ABRIR: el buscador, cuánto queda para comprar este mes (contando ya lo del carrito) y las categorías del presupuesto, cada una con lo que le queda.
//   · BUSCAR: lo de los aliados (productos, servicios y ofertas), lo ya comprado y, para internet, un toque que abre la búsqueda en la tienda. SGN no trae precios de otras tiendas: la persona anota el que vio.
//   · ANTES DE DECIDIR: cómo queda el presupuesto si se compra; «Al carrito» o «Comprar ya» (el pedido directo al negocio aliado, con la misma forma de entrega de siempre).
//   · LO DE INTERNET (lo que la persona anotó) vive en el teléfono, como el carrito; a nadie se le manda.
//   · CON FOTO (2026-12-28): se lee el código de barras EN EL TELÉFONO (el lector del navegador o ZXing de public/vendor; la foto no sale). Sin código, la foto se queda con el artículo. Ningún servicio de reconocimiento.
//   · EL ENLACE: después de buscar en internet se pega la dirección del producto y se escoge «Mi lista» o «Carrito». De la tienda no se trae nada: del propio enlace salen el nombre y la tienda.
// Todo texto de la persona o del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        fd_back: 'Compras', fd_q: '¿Qué quieres comprar?', fd_q_in: 'Buscar en {c}', fd_clear: 'Borrar la búsqueda', fd_hint: 'Con comas buscas varias cosas: llantas, leche',
        fd_left_h: 'Para compras este mes te quedan', fd_left_of: 'de {v}', fd_over_h: 'Este mes te pasas por', fd_no_budget: 'Pon tu presupuesto y aquí verás cuánto te queda para comprar.', fd_set_budget: 'Poner mi presupuesto',
        fd_k_spent: 'Gastado {v}', fd_k_cart: 'Carrito {v}', fd_k_this: 'Esta compra {v}', fd_k_free: 'Libre', fd_cats: 'Categorías', fd_nocap: 'sin tope', fd_tile_over: '{c}: te pasas por {v}', fd_tile_left: '{c}: te quedan {v}',
        fd_list: 'Mi carrito', fd_hist: 'Historial', fd_cart: 'Carrito · {c}', fd_cart_see: 'Ver', fd_orders: 'Mis pedidos ({n})', fd_news: 'hay novedades en un pedido',
        fd_src: 'Dónde buscar', fd_src_all: 'Todo', fd_src_allies: 'Aliados', fd_src_web: 'Internet', fd_src_done: 'Comprado',
        fd_sub: 'Subcategoría', fd_sub_all: 'Todo', fd_h_allies: 'De tus aliados', fd_h_services: 'Servicios y ofertas', fd_h_web: 'En internet', fd_h_done: 'Lo que ya compraste',
        fd_ally: 'Aliado', fd_web: 'Internet', fd_none_allies: 'Tus aliados no tienen «{q}» por ahora.', fd_none_cat: 'Tus aliados todavía no venden nada de esto.', fd_none_done: 'No lo has comprado antes.',
        fd_fits: '✓ Cabe', fd_passes: '▲ Pasa {v}', fd_cart_add: '＋ Carrito', fd_now: 'Comprar ya', fd_to_cart: 'Al carrito', fd_added: 'En tu carrito',
        fd_web_hint: 'Se abre fuera de Umbral.', fd_web_pick: 'Escoge una subcategoría o escribe algo para buscarlo en internet.', fd_saw: '¿Encontraste uno?', fd_saw_2: 'Pega su enlace o anota el precio.', fd_price_btn: 'Anotar precio', fd_web_open: 'Buscar «{q}» en {s}',
        fd_photo: 'Foto', fd_photo_q: 'Buscar con foto', fd_ph_read: 'Leyendo la foto…', fd_ph_code: 'Leí el código {code}. Búscalo en internet, o escribe qué es y me acuerdo.', fd_ph_known: 'Ya lo conozco (código {code}).', fd_ph_none: 'No trae código de barras. Escribe qué es: la foto se queda con el artículo.', fd_ph_add: 'Agregar', fd_ph_rm: 'Quitar foto', fd_ph_alt: 'Tu foto',
        fd_again: 'Comprar otra vez', fd_link: 'Pegar enlace', fd_link_home: 'Pegar el enlace de un producto', fd_net_url: 'Enlace del producto', fd_paste: 'Pegar', fd_paste_no: 'No pude leer lo copiado: mantén presionado el campo y toca «Pegar».', fd_paste_none: 'En lo copiado no hay un enlace.', fd_net_opt: 'Puede ir vacío', fd_put_cart: '✓ En tu carrito', fd_put_h: '¿Qué hago con «{q}»?',
        fd_qty: 'Cuántos', fd_less: 'Uno menos', fd_more: 'Uno más', fd_after: 'Así queda tu {g}', fd_cap: 'Tope {v}', fd_ok: '✓ Te cabe: te quedarían {v}', fd_bad: '▲ Te pasas por {v}', fd_nolimit: 'No tienes tope en {c}.',
        fd_last: 'La última vez pagaste {v}{w}.', fd_at: ' en {m}', fd_next: 'Si la dejas para {m}, te cabe.', fd_pay_biz: '«Comprar ya» le manda el pedido al negocio. Le pagas a él.', fd_gone: 'Eso ya no está a la venta.',
        fd_net_h: 'Agregar artículo', fd_net_what: '¿Qué es?', fd_net_price: '¿Cuánto cuesta?', fd_net_store: '¿Dónde lo viste?', fd_net_store_ph: 'Ej. Mercado Libre', fd_net_cat: '¿En qué entra?', fd_net_add: 'Al carrito', fd_net_got: 'Comprar ya',
        fd_net_open: 'Abrir tienda ↗', fd_net_note: 'Precio que tú anotaste.', fd_net_other: 'Internet', fd_net_del: 'Quitar {n} del carrito', fd_net_full: 'Ya son muchas cosas de internet: quita alguna.',
        fd_cart_h: 'Mi carrito', fd_cart_left: 'Con tu carrito te quedan', fd_cart_over: 'Con tu carrito te pasas por',
        e_FD_NAME: 'Escribe qué es (hasta 80 letras).', e_FD_CARD: 'No escribas números de tarjeta ni de cuenta.',
        m_buy_f_photo: 'Toma o elige una foto: si trae código de barras, lo lee en tu teléfono; si no, la foto se queda con el artículo.', m_buy_f_photo_e: 'Fotografías el código de la caja de cereal.',
        m_buy_f_photo_add: 'Le pones nombre a ese artículo y lo mandas al carrito o lo compras ya, con su foto.', m_buy_f_photo_add_e: 'Fotografías unos tenis y los dejas en el carrito.',
        m_buy_f_photo_clear: 'Quita la foto que tomaste.', m_buy_f_photo_clear_e: 'Salió borrosa.',
        m_buy_f_again: 'Busca otra vez algo que ya compraste.', m_buy_f_again_e: 'Tocas «Café» y ves dónde comprarlo.',
        m_buy_f_link: 'Pega la dirección del producto que viste en internet para agregarlo.', m_buy_f_link_e: 'Copias el enlace en la tienda y lo pegas aquí.',
        m_buy_f_paste: 'Pega lo que copiaste en la caja del enlace.', m_buy_f_paste_e: 'Se llenan la tienda y el nombre.',
        m_buy_f_cat: 'Abre esa categoría: lo que te queda y lo que venden tus aliados.', m_buy_f_cat_e: 'Tocas «Transporte» para ver llantas y aceite.',
        m_buy_f_sub: 'Deja solo lo de esa parte de la categoría.', m_buy_f_sub_e: '«Llantas» dentro de Transporte.',
        m_buy_f_src: 'Escoge dónde buscar: tus aliados, internet o lo que ya compraste.', m_buy_f_src_e: '«Internet» deja solo las otras tiendas.',
        m_buy_f_clear: 'Borra lo que escribiste en el buscador.', m_buy_f_clear_e: 'Para buscar otra cosa.',
        m_buy_f_list: 'Tu carrito: lo que vas a comprar, lo de tus aliados y lo que anotaste de internet.', m_buy_f_list_e: 'Revisas lo pendiente antes de la quincena.',
        m_buy_f_open: 'Abre ese producto para ver si te cabe antes de decidir.', m_buy_f_open_e: 'Tocas la llanta y ves cómo queda tu mes.',
        m_buy_f_add: 'Pone en tu carrito la cantidad que escogiste. Todavía no se pide nada.', m_buy_f_add_e: 'Escoges 2 llantas y las dejas en el carrito.',
        m_buy_f_now: 'Pide solo esto al negocio: escoges día y hora y lo mandas. Aquí no se cobra: le pagas al negocio.', m_buy_f_now_e: 'Ocupas la batería hoy: la pides y pasas por ella.',
        m_buy_f_qminus: 'Quita uno de los que vas a comprar.', m_buy_f_qminus_e: 'Ibas por 4 llantas: ahora 3.',
        m_buy_f_qplus: 'Suma uno a los que vas a comprar.', m_buy_f_qplus_e: 'De 1 llanta pasas a 2.',
        m_buy_f_web: 'Abre esa tienda fuera de Umbral con lo que buscas. SGN no vende ni cobra ahí.', m_buy_f_web_e: 'Buscas «llantas» y ves precios en la tienda.',
        m_buy_f_price: 'Anota el precio que viste en internet: se mide contra tu presupuesto.', m_buy_f_price_e: 'Viste un aceite en $600: lo anotas y ves si cabe.',
        m_buy_f_netadd: 'Guarda eso en tu carrito, con el precio, el enlace y la foto que pusiste. Solo lo ves tú.', m_buy_f_netadd_e: 'Lo dejas en el carrito para decidirlo en la quincena.',
        m_buy_f_got: 'Úsalo cuando lo compras: agregas tus documentos y queda como gasto.', m_buy_f_got_e: 'Te llegó el paquete: subes el ticket y la foto.',
        m_buy_f_del: 'Quita eso de tu carrito. No borra gastos.', m_buy_f_del_e: 'Ya no lo vas a comprar.',
        m_buy_f_seenweb: 'Abre la tienda donde lo viste.', m_buy_f_seenweb_e: 'Para pagarlo allá.',
    },
    en: {
        fd_back: 'To buy', fd_q: 'What do you want to buy?', fd_q_in: 'Search in {c}', fd_clear: 'Clear the search', fd_hint: 'Use commas to search several things: tires, milk',
        fd_left_h: 'Left for shopping this month', fd_left_of: 'of {v}', fd_over_h: 'This month you are over by', fd_no_budget: 'Set your budget and you will see here how much is left to shop.', fd_set_budget: 'Set my budget',
        fd_k_spent: 'Spent {v}', fd_k_cart: 'Cart {v}', fd_k_this: 'This purchase {v}', fd_k_free: 'Free', fd_cats: 'Categories', fd_nocap: 'no limit', fd_tile_over: '{c}: you are {v} over', fd_tile_left: '{c}: {v} left',
        fd_list: 'My cart', fd_hist: 'History', fd_cart: 'Cart · {c}', fd_cart_see: 'View', fd_orders: 'My orders ({n})', fd_news: 'an order has news',
        fd_src: 'Where to search', fd_src_all: 'All', fd_src_allies: 'Allies', fd_src_web: 'Internet', fd_src_done: 'Bought',
        fd_sub: 'Subcategory', fd_sub_all: 'All', fd_h_allies: 'From your allies', fd_h_services: 'Services and offers', fd_h_web: 'On the internet', fd_h_done: 'What you already bought',
        fd_ally: 'Ally', fd_web: 'Internet', fd_none_allies: 'Your allies do not have “{q}” for now.', fd_none_cat: 'Your allies are not selling anything of this yet.', fd_none_done: 'You have not bought it before.',
        fd_fits: '✓ Fits', fd_passes: '▲ Over {v}', fd_cart_add: '＋ Cart', fd_now: 'Buy now', fd_to_cart: 'To cart', fd_added: 'In your cart',
        fd_web_hint: 'Opens outside Umbral.', fd_web_pick: 'Choose a subcategory or type something to search it on the internet.', fd_saw: 'Found one?', fd_saw_2: 'Paste its link or write the price.', fd_price_btn: 'Write price', fd_web_open: 'Search “{q}” on {s}',
        fd_photo: 'Photo', fd_photo_q: 'Search with a photo', fd_ph_read: 'Reading the photo…', fd_ph_code: 'I read code {code}. Search it online, or type what it is and I will remember.', fd_ph_known: 'I know this one (code {code}).', fd_ph_none: 'No barcode there. Type what it is: the photo stays with the item.', fd_ph_add: 'Add', fd_ph_rm: 'Remove photo', fd_ph_alt: 'Your photo',
        fd_again: 'Buy again', fd_link: 'Paste link', fd_link_home: 'Paste a product link', fd_net_url: 'Product link', fd_paste: 'Paste', fd_paste_no: 'I could not read the clipboard: press and hold the field and tap “Paste”.', fd_paste_none: 'There is no link in what you copied.', fd_net_opt: 'Can be left empty', fd_put_cart: '✓ In your cart', fd_put_h: 'What do I do with “{q}”?',
        fd_qty: 'How many', fd_less: 'One less', fd_more: 'One more', fd_after: 'Your {g} would be', fd_cap: 'Limit {v}', fd_ok: '✓ It fits: you would have {v} left', fd_bad: '▲ You go {v} over', fd_nolimit: 'You have no limit in {c}.',
        fd_last: 'Last time you paid {v}{w}.', fd_at: ' at {m}', fd_next: 'If you leave it for {m}, it fits.', fd_pay_biz: '“Buy now” sends the order to the business. You pay them.', fd_gone: 'That is no longer for sale.',
        fd_net_h: 'Add an item', fd_net_what: 'What is it?', fd_net_price: 'How much is it?', fd_net_store: 'Where did you see it?', fd_net_store_ph: 'E.g. Mercado Libre', fd_net_cat: 'Which category?', fd_net_add: 'To cart', fd_net_got: 'Buy now',
        fd_net_open: 'Open store ↗', fd_net_note: 'Price you wrote down.', fd_net_other: 'Internet', fd_net_del: 'Remove {n} from the cart', fd_net_full: 'That is a lot of internet things: remove some.',
        fd_cart_h: 'My cart', fd_cart_left: 'With your cart you have left', fd_cart_over: 'With your cart you are over by',
        e_FD_NAME: 'Write what it is (up to 80 letters).', e_FD_CARD: 'Do not type card or account numbers.',
        m_buy_f_photo: 'Take or choose a photo: if it has a barcode, your phone reads it; if not, the photo stays with the item.', m_buy_f_photo_e: 'You photograph the code on a cereal box.',
        m_buy_f_photo_add: 'Name that item and send it to the cart or buy it now, with its photo.', m_buy_f_photo_add_e: 'You photograph sneakers and keep them in the cart.',
        m_buy_f_photo_clear: 'Removes the photo you took.', m_buy_f_photo_clear_e: 'It came out blurry.',
        m_buy_f_again: 'Searches again for something you already bought.', m_buy_f_again_e: 'You tap “Coffee” and see where to buy it.',
        m_buy_f_link: 'Paste the address of the product you saw online to add it.', m_buy_f_link_e: 'Copy the link in the store and paste it here.',
        m_buy_f_paste: 'Pastes what you copied into the link box.', m_buy_f_paste_e: 'The store and name fill in.',
        m_buy_f_cat: 'Opens that category: what you have left and what your allies sell.', m_buy_f_cat_e: 'You tap “Transport” to see tires and oil.',
        m_buy_f_sub: 'Shows only that part of the category.', m_buy_f_sub_e: '“Tires” inside Transport.',
        m_buy_f_src: 'Choose where to search: your allies, the internet or what you already bought.', m_buy_f_src_e: '“Internet” leaves only other stores.',
        m_buy_f_clear: 'Clears what you typed in the search box.', m_buy_f_clear_e: 'To search something else.',
        m_buy_f_list: 'Your cart: what you are going to buy, from your allies and from the internet.', m_buy_f_list_e: 'You check what is pending before payday.',
        m_buy_f_open: 'Opens that product to see if it fits before deciding.', m_buy_f_open_e: 'You tap the tire and see how your month ends up.',
        m_buy_f_add: 'Puts the quantity you chose in your cart. Nothing is ordered yet.', m_buy_f_add_e: 'You pick 2 tires and leave them in the cart.',
        m_buy_f_now: 'Orders only this from the business: choose day and time and send it. Nothing is charged here: you pay the business.', m_buy_f_now_e: 'You need the battery today: order it and pick it up.',
        m_buy_f_qminus: 'Takes one off what you are buying.', m_buy_f_qminus_e: 'You were getting 4 tires: now 3.',
        m_buy_f_qplus: 'Adds one to what you are buying.', m_buy_f_qplus_e: 'From 1 tire to 2.',
        m_buy_f_web: 'Opens that store outside Umbral with what you are looking for. SGN does not sell or charge there.', m_buy_f_web_e: 'You search “tires” and see prices at the store.',
        m_buy_f_price: 'Write down the price you saw online: it is measured against your budget.', m_buy_f_price_e: 'You saw oil at $600: write it and see if it fits.',
        m_buy_f_netadd: 'Keeps it in your cart with the price, link and photo you added. Only you see it.', m_buy_f_netadd_e: 'You leave it in the cart to decide on payday.',
        m_buy_f_got: 'Use it when you buy it: add your documents and it becomes an expense.', m_buy_f_got_e: 'The package arrived: you upload the receipt and photo.',
        m_buy_f_del: 'Removes it from your cart. It does not delete expenses.', m_buy_f_del_e: 'You are not buying it anymore.',
        m_buy_f_seenweb: 'Opens the store where you saw it.', m_buy_f_seenweb_e: 'To pay for it there.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    find: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    list: svg('<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
    chart: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    cam: svg('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
};
// las tiendas de internet: solo se abre SU búsqueda (nada se trae de ellas ni se les manda más que lo que la persona busca, y solo cuando toca)
const WEB = [
    { id: 'ml', name: 'Mercado Libre', url: (q) => `https://listado.mercadolibre.com.mx/${encodeURIComponent(q.replace(/\s+/g, '-'))}` },
    { id: 'az', name: 'Amazon', url: (q) => `https://www.amazon.com.mx/s?k=${encodeURIComponent(q)}` },
    { id: 'go', name: 'Google', url: (q) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}` },
];
const NET_MAX = 30;
const CARD_RE = /\d(?:[ -]?\d){12,}/;
const pct = (n) => `${Math.max(0, Math.min(100, n)).toFixed(1)}%`;

// ---- la foto: el código de barras se lee en el teléfono ----
const CODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];
const ZXING_URL = '/vendor/zxing/zxing-library.min.js';
let zxingLoad = null;
function loadZxing() {
    if (window.ZXing) return Promise.resolve(window.ZXing);
    if (!zxingLoad) zxingLoad = new Promise((ok, no) => { const el = document.createElement('script'); el.src = ZXING_URL; el.onload = () => (window.ZXing ? ok(window.ZXing) : no(new Error('zxing'))); el.onerror = () => { el.remove(); zxingLoad = null; no(new Error('zxing')); }; document.head.appendChild(el); });
    return zxingLoad;
}
function canvasOf(img, max, turned) {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const w = Math.max(1, Math.round(img.naturalWidth * k)); const h = Math.max(1, Math.round(img.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = turned ? h : w; cv.height = turned ? w : h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    if (turned) { cx.translate(h, 0); cx.rotate(Math.PI / 2); }
    cx.drawImage(img, 0, 0, w, h);
    return cv;
}
const cleanCode = (text) => String(text || '').trim().replace(/[^0-9A-Za-z-]/g, '').slice(0, 32);
async function readBarcode(img) {
    if ('BarcodeDetector' in window) {
        try { const found = await new window.BarcodeDetector({ formats: CODE_FORMATS }).detect(canvasOf(img, 1600)); if (found && found[0]) return cleanCode(found[0].rawValue); } catch { /* se intenta con ZXing */ }
    }
    try {
        const ZX = await loadZxing();
        const hints = new Map();
        hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, CODE_FORMATS.map((f) => ZX.BarcodeFormat[f.toUpperCase()]));
        hints.set(ZX.DecodeHintType.TRY_HARDER, true);
        const reader = new ZX.MultiFormatReader(); reader.setHints(hints);
        for (const [max, turned] of [[1600, false], [1000, false], [640, false], [1600, true], [1000, true]]) {
            try { const result = reader.decodeWithState(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(canvasOf(img, max, turned))))); if (result) return cleanCode(result.getText()); } catch { /* con este tamaño no se lee */ }
        }
    } catch { /* sin lector: la foto se queda con el artículo */ }
    return '';
}
// como `data:` (la política de la página no deja cargar imágenes `blob:`)
const imageOf = (file) => new Promise((ok, no) => { const fr = new FileReader(); fr.onerror = () => no(new Error('file')); fr.onload = () => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img')); i.src = fr.result; }; fr.readAsDataURL(file); });

// ---- el enlace del producto: de la propia dirección salen la tienda y el nombre (no se abre ni se trae nada) ----
const STORES = [[/mercadolibre|mercadolivre|meli\.la/, 'Mercado Libre'], [/amazon\.|amzn\./, 'Amazon'], [/walmart/, 'Walmart'], [/liverpool/, 'Liverpool'], [/coppel/, 'Coppel'], [/homedepot/, 'Home Depot'], [/aliexpress/, 'AliExpress'], [/temu\./, 'Temu'], [/shein/, 'Shein'], [/(^|\.)google\./, 'Google']];
function cleanLink(text) {
    const found = String(text || '').match(/https?:\/\/[^\s<>"']+/i);
    if (!found) return null;
    try { const u = new URL(found[0]); if (u.username || u.password) return null; if (u.href.length > 600) u.search = ''; u.hash = ''; return u.href.length > 600 ? null : u; } catch { return null; }
}
const storeOfLink = (u) => { const host = u.hostname.toLowerCase(); const known = STORES.find(([re]) => re.test(host)); return (known ? known[1] : host.replace(/^www\./, '')).slice(0, 40); };
function nameOfLink(u) {
    const parts = u.pathname.split('/').map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
    const dp = parts.indexOf('dp');
    const pick = dp > 1 ? parts[dp - 1] : parts.filter((p) => p.includes('-')).sort((a, b) => b.length - a.length)[0] || '';
    const words = pick.replace(/\.(html?|aspx?|php)$/i, '').replace(/^ML[A-Z]-?\d+-?/i, '').replace(/_JM$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (words.length < 3 || !/[a-záéíóúñ]{3}/i.test(words)) return '';
    return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 80);
}
const isCode = (text) => /^\d{8,14}$/.test(String(text || '').trim());

window.MiFind = function MiFind(H, K) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ q: '', src: 'all', cat: '', sub: '', prod: null, net: null, ret: 'home', store: '', photo: null });
    let photoRun = 0;
    let X = fresh();
    const F = () => H.fin();
    const sum = () => K.sum();
    const money = (c) => F().money(c);
    const short = (c) => money(c).replace(/[.,]00(?!\d)/, ''); // sin «.00», para lo que va apretado
    const catName = (c) => F().catName(c);
    const subName = (s) => (window.ShopSubcats ? window.ShopSubcats.name(s, H.locale()) : '');
    const subsOf = (c) => (window.ShopSubcats ? window.ShopSubcats.list(c) : []);
    const SH = () => K.shop();
    const stores = () => (SH() ? SH().stores() : []);
    const mine = () => (sum() && sum().currency) || '';

    // ---- lo anotado de internet y «necesario o gusto»: viven en el teléfono, por persona ----
    const phone = () => String((H.person() && H.person().phone) || '').replace(/\D/g, '');
    const read = (key, fallback) => { try { const v = JSON.parse(H.store.get(`${key}.${phone()}`, '') || 'null'); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; } };
    const write = (key, value) => H.store.set(`${key}.${phone()}`, JSON.stringify(value));
    const netItems = () => { const list = read('netcart', []); return Array.isArray(list) ? list.filter((i) => i && i.id && Number.isInteger(i.priceCents)) : []; };
    const removeNet = (id) => write('netcart', netItems().filter((i) => i.id !== id));
    const needs = () => read('shopneed', {});
    const setNeedOf = (key, value) => { const m = needs(); if (value) m[key] = value; else delete m[key]; write('shopneed', m); };

    // los códigos que la persona ya nombró (para reconocerlos la próxima vez)
    const codes = () => read('barcodes', {});
    const remember = (code, name) => { if (!code || !name || isCode(name)) return; const m = codes(); m[code] = String(name).slice(0, 80); const keys = Object.keys(m); if (keys.length > 200) delete m[keys[0]]; write('barcodes', m); };

    // ---- cuentas contra el presupuesto ----
    const catRow = (c) => { const s = sum(); return s && s.categories ? s.categories.find((x) => x.category === c) : null; };
    // todo lo que ya está en el carrito (aliados en la misma moneda + internet), por categoría. skip = no contar ese producto («tienda:producto», se está decidiendo) o esa tienda entera («tienda:»)
    function cartByCat(skip) {
        const by = {}; const add = (c, cents) => { by[c] = (by[c] || 0) + cents; };
        if (SH()) for (const g of SH().groups()) { if (g.store.currency !== mine()) continue; for (const l of g.lines) if (!skip || (skip !== `${g.store.linkId}:${l.id}` && skip !== `${g.store.linkId}:`)) add(l.category, l.priceCents * l.qty); }
        for (const i of netItems()) add(i.category, i.priceCents);
        for (const w of K.cartWants()) if (w.cents && w.now) add(w.category, w.cents);
        return by;
    }
    function totals() {
        const s = sum(); if (!s || !s.budgetTotalCents) return null;
        const by = cartByCat(); const cap = s.budgetTotalCents; const spent = cap - s.budgetLeftCents;
        const cart = Object.keys(by).reduce((n, c) => { const row = catRow(c); return n + (row && row.budgetCents ? by[c] : 0); }, 0);
        return { cap, spent, cart, free: cap - spent - cart };
    }
    const leftOf = (category, by) => { const row = catRow(category); return row && row.budgetCents ? row.budgetCents - row.spentCents - ((by || cartByCat())[category] || 0) : null; };
    function meter(cap, parts, label) {
        const used = parts.reduce((n, p) => n + p[1], 0); const scale = Math.max(cap, used, 1);
        return `<div class="fd-track" role="img" aria-label="${esc(label)}"><div class="fd-meter">${parts.map(([cls, v]) => (v > 0 ? `<i class="${cls}" style="width:${pct((v / scale) * 100)}"></i>` : '')).join('')}</div>${used > cap ? `<span class="fd-tope" style="left:${pct((cap / scale) * 100)}"></span>` : ''}</div>`;
    }
    const legend = (list) => `<div class="fd-keys">${list.map(([cls, text]) => `<span><b class="${cls}"></b>${esc(text)}</span>`).join('')}</div>`;
    function budgetCard(cartPage) {
        const t = totals();
        if (!sum()) return '';
        if (!t) return `<section class="mi-card fd-budget"><p class="mi-muted">${esc(T('fd_no_budget'))}</p><button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('fd_set_budget'))}</button></section>`;
        const over = t.free < 0;
        const head = T(cartPage ? (over ? 'fd_cart_over' : 'fd_cart_left') : (over ? 'fd_over_h' : 'fd_left_h'));
        const keys = [['sp', T('fd_k_spent', { v: money(t.spent) })], ...(t.cart ? [['ca', T('fd_k_cart', { v: money(t.cart) })]] : []), ...(over ? [] : [['fr', T('fd_k_free')]])];
        return `<section class="mi-card fd-budget"><span class="fd-lbl">${esc(head)}</span><p class="fd-big${over ? ' bad' : ''}">${over ? '▲ ' : ''}${esc(money(Math.abs(t.free)))} <small>${esc(over ? T('fd_cap', { v: money(t.cap) }) : T('fd_left_of', { v: money(t.cap) }))}</small></p>${meter(t.cap, [['sp', t.spent], ['ca', t.cart]], `${head} ${money(Math.abs(t.free))}`)}${legend(keys)}</section>`;
    }

    // ---- piezas comunes ----
    const back = (label) => `<div class="fin-head"><button type="button" class="mi-btn ghost small fd-backb" data-act="buy-back">‹ ${esc(label || T('fd_back'))}</button></div>`;
    const from = () => (X.ret === 'cat' && X.cat ? catName(X.cat) : X.q.trim() ? `«${X.q.trim()}»` : ''); // desde dónde se abrió la ficha
    const search = (placeholder) => `<form class="fd-search" id="mi-buy-find-go" role="search" novalidate>${IC.find}<input type="search" id="mi-find-q" data-bf="fq" maxlength="80" autocomplete="off" enterkeyhint="search" value="${esc(X.q)}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">${X.q ? `<button type="button" data-act="buy-f-clear" aria-label="${esc(T('fd_clear'))}">${IC.x}</button>` : ''}<button type="button" class="fd-cam" data-act="buy-f-photo" aria-label="${esc(T('fd_photo_q'))}">${IC.cam}<span>${esc(T('fd_photo'))}</span></button></form>`;
    function photoCard() {
        const p = X.photo; if (!p) return '';
        const pic = p.thumb ? `<img src="${esc(p.thumb)}" alt="${esc(T('fd_ph_alt'))}">` : `<span class="fd-ph-wait">${IC.cam}</span>`;
        if (p.busy) return `<section class="mi-card fd-photo">${pic}<p class="mi-muted" role="status">${esc(T('fd_ph_read'))}</p></section>`;
        const note = p.code ? T(p.known ? 'fd_ph_known' : 'fd_ph_code', { code: p.code }) : T('fd_ph_none');
        return `<section class="mi-card fd-photo">${pic}<div class="fd-ph-body"><small>${esc(note)}</small><div class="fd-ph-acts"><button type="button" class="mi-btn small" data-act="buy-f-photo-add">${esc(T('fd_ph_add'))}</button><button type="button" class="fc-link" data-act="buy-f-photo-clear">${esc(T('fd_ph_rm'))}</button></div></div></section>`;
    }
    function againRow() {
        const past = K.past(); if (!past.length) return '';
        return `<div class="fd-again"><span class="fd-lbl">${esc(T('fd_again'))}</span><div class="fin-chiprow" data-keepx="fd-again">${past.map((name) => `<button type="button" data-act="buy-f-again" data-q="${esc(name)}">${esc(name)}</button>`).join('')}</div></div>`;
    }
    const linkBtn = (key, cls) => `<button type="button" class="${cls}" data-act="buy-f-link">${IC.link}<span>${esc(T(key))}</span></button>`;
    const seg = (values) => `<div class="fd-src" role="group" aria-label="${esc(T('fd_src'))}">${values.map((v) => `<button type="button" data-act="buy-f-src" data-value="${v}" aria-pressed="${X.src === v}">${esc(T(`fd_src_${v}`))}</button>`).join('')}</div>`;
    const sec = (key) => `<h2 class="by-group">${esc(T(key))}</h2>`;
    function cartBar() {
        if (!SH()) return '';
        const groups = SH().groups(); const net = netItems(); const wants = K.cartWants(); const n = groups.reduce((a, g) => a + g.lines.length, 0) + net.length + wants.length; const news = SH().hasNews();
        const dot = news ? `<i class="fd-dot"><span class="mi-sr">${esc(T('fd_news'))}</span></i>` : '';
        const bar = (text) => `<button type="button" class="shop-bar fd-bar" data-act="buy-s-tab" data-value="cart"><b>${esc(text)}${dot}</b><span>${esc(T('fd_cart_see'))} ›</span></button>`;
        if (!n) return SH().orders().length ? bar(T('fd_orders', { n: SH().orders().length })) : '';
        const same = groups.every((g) => g.store.currency === mine());
        const total = groups.reduce((a, g) => a + g.totalCents, 0) + net.reduce((a, i) => a + i.priceCents, 0) + wants.reduce((a, w) => a + w.cents, 0);
        return bar([T('fd_cart', { c: T(n === 1 ? 'shop_count1' : 'shop_count', { n }) }), same && total ? money(total) : ''].filter(Boolean).join(' · '));
    }
    const findProduct = (linkId, productId) => { const s = stores().find((x) => x.linkId === linkId); const p = s && s.products.find((x) => x.id === productId); return p ? { s, p } : null; };
    // lo de los aliados que cumple la búsqueda (y la categoría y subcategoría, si se está dentro de una)
    function products(q, category, sub) {
        const pred = q && window.SearchSyntax ? window.SearchSyntax.compile('contains', q) : null;
        const out = [];
        for (const s of stores()) for (const p of s.products) {
            if (category && p.category !== category) continue;
            if (sub && p.subcategory !== sub) continue;
            if (pred && !pred(`${p.name} ${s.name} ${catName(p.category)} ${subName(p.subcategory)}`)) continue;
            out.push({ s, p });
        }
        return out.slice(0, 40);
    }
    function productRow({ s, p }, by) {
        const at = `data-id="${s.linkId}" data-value="${p.id}"`;
        const inCart = SH().qtyOf(s.linkId, p.id); const amount = p.priceCents * (inCart || 1);
        const left = s.currency === mine() ? leftOf(p.category, inCart ? cartByCat(`${s.linkId}:${p.id}`) : by) : null;
        const fit = left === null ? '' : amount <= left ? `<em class="fd-fit ok">${esc(T('fd_fits'))}</em>` : `<em class="fd-fit bad">${esc(T('fd_passes', { v: short(amount - Math.max(0, left)) }))}</em>`;
        return `<div class="fd-prod"><button type="button" class="fd-main" data-act="buy-f-open" ${at}><span class="by-ic">${F().catIcon(p.category)}</span><span class="by-body"><b>${esc(p.name)}</b><small><em class="fd-tag">${esc(T('fd_ally'))}</em>${esc(s.name)}</small></span><span class="fd-price"><span class="by-amt">${esc(SH().fmt(p.priceCents, s.currency))}</span>${fit}</span></button>
            <div class="fd-acts">${inCart ? SH().stepper(s.linkId, p) : `<button type="button" class="mi-btn small ghost" data-act="buy-s-plus" ${at}>${esc(T('fd_cart_add'))}</button>`}<button type="button" class="mi-btn small" data-act="buy-f-now" ${at}>${esc(T('fd_now'))}</button></div></div>`;
    }
    const terms = () => X.q.split(',').map((t) => t.replace(/^\s*[$@]+/, '').trim()).filter(Boolean).slice(0, 3);
    function webCard(list) {
        const row = (q) => `<div class="fd-webrow">${list.length > 1 ? `<span class="fd-term">${esc(q)}</span>` : ''}<div class="fin-chiprow" data-keepx="fd-web-${esc(q)}">${WEB.map((w) => `<a class="fd-web" href="${esc(w.url(q))}" target="_blank" rel="noopener noreferrer" data-act="buy-f-web" data-value="${w.id}" data-q="${esc(q)}" aria-label="${esc(T('fd_web_open', { q, s: w.name }))}">${esc(w.name)} ↗</a>`).join('')}</div></div>`;
        const price = `<div class="fd-saw col"><small class="mi-muted">${esc(T('fd_saw'))} ${esc(T('fd_saw_2'))}</small><div class="fd-saw-acts">${linkBtn('fd_link', 'mi-btn small ghost fd-linkb')}<button type="button" class="mi-btn small ghost" data-act="buy-f-price">${esc(T('fd_price_btn'))}</button></div></div>`;
        return `<section class="mi-card fd-webc">${list.length ? `${list.map(row).join('')}<small class="mi-muted">${esc(T('fd_web_hint'))}</small>` : `<p class="mi-muted">${esc(T('fd_web_pick'))}</p>`}${price}</section>`;
    }

    // ---- lo escrito: al carrito o comprarlo ya ----
    const guess = (term, page) => { if (page === 'cat' && X.cat) return X.cat; const like = products(term, '', '')[0] || K.similar(term)[0]; return like ? (like.p ? like.p.category : like.category) : 'other_exp'; };
    function putCard() {
        const have = new Set(K.cartWants().map((w) => w.name.trim().toLowerCase()));
        const list = terms().filter((q) => !isCode(q) && !CARD_RE.test(q));
        if (!list.length) return '';
        return `<section class="mi-card fd-put">${list.map((q) => `<div class="fd-putrow"><b>${esc(T('fd_put_h', { q }))}</b><div class="fd-end">${have.has(q.toLowerCase())
            ? `<button type="button" class="mi-btn small ghost" data-act="buy-open-cart">${esc(T('fd_put_cart'))}</button>`
            : `<button type="button" class="mi-btn small ghost" data-act="buy-f-cart" data-q="${esc(q)}">${esc(T('fd_to_cart'))}</button>`}<button type="button" class="mi-btn small" data-act="buy-f-buy" data-q="${esc(q)}">${esc(T('fd_now'))}</button></div></div>`).join('')}</section>`;
    }

    // ---- al abrir y al buscar ----
    function homeBody() {
        if (!X.q.trim()) {
            const by = cartByCat();
            const tiles = sum() ? F().expenseCats().map((c) => {
                const left = leftOf(c, by); const name = catName(c);
                const value = left === null ? `<small>${esc(T('fd_nocap'))}</small>` : left < 0 ? `<b>▲ −${esc(short(-left))}</b>` : `<b>${esc(short(left))}</b>`;
                const label = left === null ? name : T(left < 0 ? 'fd_tile_over' : 'fd_tile_left', { c: name, v: money(Math.abs(left)) });
                return `<button type="button" class="fd-cat${left !== null && left < 0 ? ' bad' : ''}" data-act="buy-f-cat" data-value="${c}" aria-label="${esc(label)}"><i>${F().catIcon(c)}</i><span>${esc(name)}</span>${value}</button>`;
            }).join('') : '';
            const pending = K.cartWants().length + netItems().length + (SH() ? SH().groups().reduce((a, g) => a + g.lines.length, 0) : 0);
            const duo = `<div class="fd-duo"><button type="button" data-act="buy-f-list">${IC.list}<span>${esc(T('fd_list'))}</span><small>${pending || ''} ›</small></button>${K.hasHist() ? `<button type="button" data-act="buy-hist">${IC.chart}<span>${esc(T('fd_hist'))}</span><small>›</small></button>` : ''}</div>`;
            return `${X.photo ? photoCard() : `<p class="fd-hint">${esc(T('fd_hint'))}</p>`}${againRow()}${budgetCard(false)}${K.pending()}<h2 class="mi-sr">${esc(T('fd_cats'))}</h2><div class="fd-grid">${tiles}</div>${duo}${linkBtn('fd_link_home', 'fc-link fd-linkh')}`;
        }
        const q = X.q.trim(); const by = cartByCat(); let out = photoCard() + putCard() + seg(['all', 'allies', 'web', 'done']);
        if (X.src === 'all' || X.src === 'allies') {
            const list = products(q, '', ''); const al = H.allies(); const svc = al ? al.wantHtml(terms().join(' '), T('by_ask_svc')) : '';
            out += sec('fd_h_allies') + (list.length ? `<div class="mi-card fd-list">${list.map((x) => productRow(x, by)).join('')}</div>` : `<p class="mi-muted">${esc(T('fd_none_allies', { q }))}</p>`);
            if (svc) out += `${sec('fd_h_services')}<div class="al-off-list">${svc}</div>`;
        }
        if (X.src === 'all' || X.src === 'web') out += sec('fd_h_web') + webCard(terms());
        if (X.src === 'all' || X.src === 'done') {
            const rows = K.historyRows(q);
            if (rows || X.src === 'done') out += sec('fd_h_done') + (rows ? `<div class="by-list">${rows}</div>` : `<p class="mi-muted">${esc(T('fd_none_done'))}</p>`);
        }
        return out + cartBar();
    }
    function catBody() {
        const c = X.cat; const by = cartByCat(); const row = catRow(c); const left = leftOf(c, by);
        const card = row && row.budgetCents
            ? `<section class="mi-card fd-budget"><div class="fd-line"><span class="fd-lbl">${esc(T(left < 0 ? 'fd_over_h' : 'fd_left_h'))}</span><strong class="${left < 0 ? 'bad' : ''}">${esc(money(Math.abs(left)))} <small>${esc(left < 0 ? T('fd_cap', { v: money(row.budgetCents) }) : T('fd_left_of', { v: money(row.budgetCents) }))}</small></strong></div>${meter(row.budgetCents, [['sp', row.spentCents], ['ca', by[c] || 0]], catName(c))}</section>`
            : `<section class="mi-card fd-budget"><p class="mi-muted">${esc(T('fd_nolimit', { c: catName(c) }))}</p><button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('fd_set_budget'))}</button></section>`;
        const chips = `<div class="fin-chiprow" role="group" aria-label="${esc(T('fd_sub'))}" data-keepx="fd-sub-${c}">${['', ...subsOf(c)].map((s) => `<button type="button" data-act="buy-f-sub" data-value="${s}" aria-pressed="${X.sub === s}">${esc(s ? subName(s) : T('fd_sub_all'))}</button>`).join('')}</div>`;
        const q = X.q.trim(); let out = `${photoCard()}${card}${chips}${seg(['all', 'allies', 'web'])}`;
        if (X.src !== 'web') {
            const list = products(q, c, X.sub);
            out += list.length ? `<div class="mi-card fd-list">${list.map((x) => productRow(x, by)).join('')}</div>` : `<p class="mi-muted">${esc(q ? T('fd_none_allies', { q }) : T('fd_none_cat'))}</p>`;
        }
        if (X.src !== 'allies') out += sec('fd_h_web') + webCard(terms().length ? terms() : X.sub ? [subName(X.sub)] : []);
        return out + cartBar();
    }

    // ---- antes de decidir ----
    function prodView() {
        const d = X.prod; const hit = d && findProduct(d.linkId, d.productId);
        if (!hit) return `${back(from())}<p class="mi-note" role="status">${esc(T('fd_gone'))}</p>`;
        const { s, p } = hit; const total = p.priceCents * d.qty; const key = `${d.linkId}:${d.productId}`;
        const need = K.needOf(p.category, needs()[key]);
        let fit = '';
        if (sum() && s.currency === mine()) {
            const by = cartByCat(key); const lim = K.limit(p.category, need);
            if (lim) {
                const cart = lim.own ? by[p.category] || 0 : Object.keys(by).reduce((n, c) => n + (K.needOf(c) === need ? by[c] : 0), 0);
                const left = lim.cap - lim.spent - cart; const fits = total <= left;
                const next = !fits && total <= lim.cap ? `<p>${esc(T('fd_next', { m: K.nextMonth() }))}</p>` : '';
                fit = `<section class="mi-card fd-budget"><div class="fd-line"><span class="fd-lbl">${esc(T('fd_after', { g: lim.group }))}</span><span class="fd-lbl">${esc(T('fd_cap', { v: money(lim.cap) }))}</span></div>${meter(lim.cap, [['sp', lim.spent], ['ca', cart], [fits ? 'me' : 'no', total]], T(fits ? 'fd_ok' : 'fd_bad', { v: money(Math.abs(left - total)) }))}${legend([['sp', T('fd_k_spent', { v: money(lim.spent) })], ...(cart ? [['ca', T('fd_k_cart', { v: money(cart) })]] : []), [fits ? 'me' : 'no', T('fd_k_this', { v: money(total) })]])}<p class="fd-verdict ${fits ? 'ok' : 'bad'}">${esc(T(fits ? 'fd_ok' : 'fd_bad', { v: money(Math.abs(left - total)) }))}</p>${next}</section>`;
            } else fit = `<section class="mi-card fd-budget"><p class="mi-muted">${esc(T('fd_nolimit', { c: catName(p.category) }))}</p><button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('fd_set_budget'))}</button></section>`;
        }
        const last = K.similar(p.name)[0];
        const tip = last ? `<p class="fd-tip">${esc(T('fd_last', { v: money(last.amountCents), w: last.merchant ? T('fd_at', { m: last.merchant }) : '' }))}</p>` : '';
        const at = `data-id="${s.linkId}" data-value="${p.id}"`;
        return `${back(from())}<section class="mi-card fd-one"><div class="fd-main"><span class="by-ic">${F().catIcon(p.category)}</span><span class="by-body"><b>${esc(p.name)}</b><small><em class="fd-tag">${esc(T('fd_ally'))}</em>${esc(s.name)}</small></span><span class="by-amt">${esc(SH().fmt(p.priceCents, s.currency))}</span></div>
            <div class="fd-line"><span class="shop-step" role="group" aria-label="${esc(T('fd_qty'))}"><button type="button" data-act="buy-f-qminus" aria-label="${esc(T('fd_less'))}" ${d.qty <= 1 ? 'disabled' : ''}>−</button><b>${d.qty}</b><button type="button" data-act="buy-f-qplus" aria-label="${esc(T('fd_more'))}" ${d.qty >= 99 ? 'disabled' : ''}>＋</button></span><strong class="fd-total">${esc(SH().fmt(total, s.currency))}</strong></div></section>
            ${fit}${tip}${K.needSeg(need)}
            <div class="fd-end"><button type="button" class="mi-btn ghost" data-act="buy-f-add" ${at}>${esc(T('fd_to_cart'))}</button><button type="button" class="mi-btn${d.now ? ' ghost' : ''}" data-act="buy-f-now" ${at} aria-expanded="${d.now}">${esc(T('fd_now'))}</button></div>
            ${d.now ? SH().directBlock(d.linkId, d.productId, d.qty) : `<p class="mi-muted fd-note">${esc(T('fd_pay_biz'))}</p>`}`;
    }

    // ---- anotar un precio de internet ----
    function netFit() {
        const f = X.net; const cents = f.price.trim() ? F().parseAmount(f.price) : null; const row = catRow(f.category);
        if (!sum()) return '';
        if (!row || !row.budgetCents) return `<section class="mi-card fd-budget"><p class="mi-muted">${esc(T('fd_nolimit', { c: catName(f.category) }))}</p></section>`;
        const cart = cartByCat()[f.category] || 0; const left = row.budgetCents - row.spentCents - cart; const amount = cents || 0; const fits = amount <= left;
        const verdict = cents === null ? '' : `<p class="fd-verdict ${fits ? 'ok' : 'bad'}">${esc(T(fits ? 'fd_ok' : 'fd_bad', { v: money(Math.abs(left - amount)) }))}</p>`;
        return `<section class="mi-card fd-budget"><div class="fd-line"><span class="fd-lbl">${esc(T('fd_after', { g: catName(f.category) }))}</span><span class="fd-lbl">${esc(T('fd_cap', { v: money(row.budgetCents) }))}</span></div>${meter(row.budgetCents, [['sp', row.spentCents], ['ca', cart], [fits ? 'me' : 'no', amount]], catName(f.category))}${verdict}</section>`;
    }
    function netView() {
        const f = X.net; if (!f) return back();
        const cats = `<div class="fin-chiprow" role="group" aria-label="${esc(T('fd_net_cat'))}" data-keepx="fd-ncat">${F().expenseCats().map((c) => `<button type="button" data-act="buy-cat" data-value="${c}" aria-pressed="${f.category === c}"><span class="by-ci">${F().catIcon(c)}</span>${esc(catName(c))}</button>`).join('')}</div>`;
        const field = (id, key, value, extra) => `<div class="mi-field"><label for="mi-find-${id}">${esc(T(key))}</label><input id="mi-find-${id}" type="text" data-bf="fn_${id}" value="${esc(value)}" autocomplete="off" ${extra}></div>`;
        const link = `<div class="mi-field"><label for="mi-find-url">${esc(T('fd_net_url'))}</label><div class="fd-urlrow"><input id="mi-find-url" type="text" inputmode="url" data-bf="fn_url" value="${esc(f.url)}" maxlength="900" placeholder="https://…" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="mi-btn small ghost" data-act="buy-f-paste">${esc(T('fd_paste'))}</button></div></div>`;
        const pic = f.photo ? `<img class="by-photo" src="${esc(f.photo)}" alt="${esc(T('fd_ph_alt'))}">` : '';
        return `${back(from())}<form class="by-flow" id="mi-buy-find-net" novalidate><section class="mi-card by-form"><h2>${esc(T('fd_net_h'))}</h2>${pic}${link}
            ${field('name', 'fd_net_what', f.name, 'maxlength="80"')}${field('price', 'fd_net_price', f.price, `inputmode="decimal" maxlength="14" placeholder="${esc(T('fd_net_opt'))}"`)}${field('store', 'fd_net_store', f.store, `maxlength="40" placeholder="${esc(T('fd_net_store_ph'))}"`)}
            <div class="mi-field"><span class="by-lbl">${esc(T('fd_net_cat'))}</span>${cats}</div></section>
            <div id="mi-find-netfit">${netFit()}</div>${K.needSeg(K.needOf(f.category, f.need))}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <div class="fd-end"><button type="submit" class="mi-btn ghost" data-act="buy-f-netadd">${esc(T('fd_net_add'))}</button><button type="button" class="mi-btn" data-act="buy-f-got">${esc(T('fd_net_got'))}</button></div></form>`;
    }
    function checkNet() {
        const f = X.net; const name = f.name.trim(); const store = f.store.trim();
        const link = f.url.trim() ? cleanLink(f.url) : null;
        const price = f.price.trim() ? F().parseAmount(f.price) : null;
        f.error = !name ? T('e_FD_NAME') : CARD_RE.test(`${name} ${store}`) ? T('e_FD_CARD') : f.url.trim() && !link ? T('e_LINK') : (price === null && f.price.trim()) ? T('e_AMOUNT') : '';
        return f.error ? null : { id: F().newUid(), name, store: store || '', priceCents: price, category: f.category, need: f.need, wantId: 0, url: link ? link.href : '', photo: f.photo || '' };
    }

    // ---- lo que el carrito enseña además de los aliados ----
    const cartTop = () => `<div class="fin-head"><button type="button" class="mi-btn ghost small fd-backb" data-act="buy-back">‹ ${esc(T('fd_back'))}</button><h1 class="mi-sr">${esc(T('fd_cart_h'))}</h1><span class="fd-grow"></span>${K.addBtn()}</div>${budgetCard(true)}`;
    const webUrlFor = (item) => { if (item.url) return item.url; const w = WEB.find((x) => x.name.toLowerCase() === item.store.toLowerCase()); return w ? w.url(item.name) : WEB[2].url(item.store ? `${item.name} ${item.store}` : item.name); };
    function cartExtra() {
        const items = netItems(); const mineList = K.wantsHtml(); if (!items.length) return mineList;
        const by = new Map(); items.forEach((i) => { const k = i.store || T('fd_net_other'); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
        const html = Array.from(by).map(([store, list]) => `<section class="mi-card shop-group fd-net"><h2>${esc(store)} <em class="fd-tag net">${esc(T('fd_web'))}</em></h2>
            ${list.map((i) => `<div class="fd-netline"><div class="fd-line">${i.photo ? `<img class="fd-netpic" src="${esc(i.photo)}" alt="">` : ''}<span class="by-body"><b>${esc(i.name)}</b><small>${esc(catName(i.category))}</small></span><span class="by-amt">${esc(money(i.priceCents))}</span><button type="button" class="by-x" data-act="buy-f-del" data-value="${esc(i.id)}" aria-label="${esc(T('fd_net_del', { n: i.name }))}">${IC.x}</button></div>
                <div class="fd-acts"><a class="mi-btn small ghost" href="${esc(webUrlFor(i))}" target="_blank" rel="noopener noreferrer" data-act="buy-f-seenweb">${esc(T('fd_net_open'))}</a><button type="button" class="mi-btn small" data-act="buy-f-got" data-value="${esc(i.id)}">${esc(T('fd_net_got'))}</button></div></div>`).join('')}
            <small class="mi-muted">${esc(T('fd_net_note'))}</small></section>`).join('');
        return { html: mineList.html + html, n: mineList.n + items.length };
    }

    // ---- pantallas ----
    function view(page) {
        if (page === 'cat') return `${back()}<h1 class="fd-title">${esc(catName(X.cat))}</h1>${search(T('fd_q_in', { c: catName(X.cat) }))}<div id="mi-find-body" class="fd-body">${catBody()}</div>`;
        if (page === 'prod') return prodView();
        if (page === 'net') return netView();
        return `<h1 class="mi-sr">${esc(T('fd_back'))}</h1>${search(T('fd_q'))}<div id="mi-find-body" class="fd-body">${homeBody()}</div>`;
    }
    // al escribir en el buscador solo se rehace lo de abajo (así no se pierde el cursor)
    function refresh(page) {
        const body = document.getElementById('mi-find-body'); if (!body) return;
        body.innerHTML = page === 'cat' ? catBody() : homeBody();
        const box = body.parentNode.querySelector('.fd-search'); if (!box) return;
        const clear = box.querySelector('[data-act="buy-f-clear"]');
        if (X.q && !clear) box.querySelector('.fd-cam').insertAdjacentHTML('beforebegin', `<button type="button" data-act="buy-f-clear" aria-label="${esc(T('fd_clear'))}">${IC.x}</button>`); else if (!X.q && clear) clear.remove();
    }
    function input(el, page) {
        const bf = el.dataset.bf;
        if (bf === 'fq') { if (el.value === X.q) return; X.q = el.value; if (!X.q.trim()) X.src = 'all'; refresh(page); return; }
        const f = X.net; if (!f || el.value === f[bf.slice(3)]) return;
        if (bf === 'fn_url') {
            f.url = el.value; const u = cleanLink(el.value);
            if (u) { fillFrom(u); const put = (id, v) => { const x = document.getElementById(`mi-find-${id}`); if (x && x !== el) x.value = v; }; put('name', f.name); put('store', f.store); }
        }
        else if (bf === 'fn_name') f.name = el.value;
        else if (bf === 'fn_store') f.store = el.value;
        else if (bf === 'fn_price') { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 14); f.price = el.value; const box = document.getElementById('mi-find-netfit'); if (box) box.innerHTML = netFit(); }
        f.error = '';
    }

    // ---- acciones: devuelven a qué pantalla ir (o nada si solo se vuelve a pintar) ----
    const openCat = (c) => { Object.assign(X, { cat: c, sub: '', q: '', src: 'all' }); };
    function openProd(linkId, productId, from, now) {
        const inCart = SH() ? SH().qtyOf(linkId, productId) : 0;
        X.prod = { linkId, productId, qty: inCart || 1, now: !!now }; X.ret = from === 'prod' ? X.ret : from;
    }
    function openNet(from) {
        const first = terms()[0] || (X.sub ? subName(X.sub) : '');
        const term = isCode(first) ? '' : first; // un código de barras no es el nombre del artículo
        const like = term ? products(term, '', '')[0] || K.similar(term)[0] : null; // la categoría se adivina de lo que venden sus aliados o de lo que ya compró
        const photo = X.photo && !X.photo.busy ? X.photo : null;
        X.net = { name: term, price: '', store: X.store, url: '', photo: photo ? photo.thumb : '', code: photo ? photo.code : '', category: from === 'cat' ? X.cat : like ? (like.p ? like.p.category : like.category) : 'other_exp', need: '', error: '' };
        X.ret = from;
    }
    // lo que dice el enlace: la tienda y el nombre (sin pisar lo que la persona ya escribió)
    function fillFrom(u) {
        const f = X.net; if (!f) return;
        if (!f.store.trim() || f.store === f.autoStore) { f.store = storeOfLink(u); f.autoStore = f.store; }
        if (!f.name.trim() || f.name === f.autoName) { const name = nameOfLink(u); if (name) { f.name = name; f.autoName = name; } }
    }
    // «Pegar»: lo copiado en la tienda (se pide dentro del toque de la persona; si el teléfono no deja, se pega a mano)
    async function paste() {
        let text;
        try { text = await navigator.clipboard.readText(); } catch { return 'no'; }
        const u = cleanLink(text); if (!u) return 'none';
        if (!X.net) return 'ok';
        X.net.url = u.href; X.net.error = ''; fillFrom(u);
        return 'ok';
    }
    // la foto: se elige, se reduce y se le busca el código de barras, todo en el teléfono
    function pickPhoto(done) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*'; el.hidden = true;
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) usePhoto(file, done); });
        document.body.appendChild(el); el.click();
    }
    async function usePhoto(file, done) {
        const run = ++photoRun; X.photo = { busy: true, thumb: '', code: '', known: false }; done();
        let img;
        try { img = await imageOf(file); } catch { if (run !== photoRun) return; X.photo = null; H.toast(T('e_DOC_BAD')); done(); return; }
        if (run !== photoRun || !X.photo) return;
        const thumb = canvasOf(img, 240).toDataURL('image/jpeg', 0.65);
        X.photo.thumb = thumb; done();
        const code = await readBarcode(img);
        if (run !== photoRun || !X.photo) return;
        const known = code ? codes()[code] || '' : '';
        X.photo = { busy: false, thumb, code, known: !!known };
        if (code) { X.q = known || code; X.src = 'all'; }
        done(!code);
    }
    const clearPhoto = () => { photoRun += 1; if (X.photo && X.photo.code && X.q === X.photo.code) X.q = ''; X.photo = null; };
    // ya quedó guardado: se recuerda el código con su nombre y la foto sale del buscador
    const keep = (item) => { remember(X.net && X.net.code, item.name); X.photo = null; photoRun += 1; if (isCode(X.q)) X.q = ''; };
    function setNeed(page, value) {
        if (page === 'net' && X.net) X.net.need = value;
        else if (page === 'prod' && X.prod) setNeedOf(`${X.prod.linkId}:${X.prod.productId}`, value);
    }
    function setCategory(value) { if (X.net) { X.net.category = value; X.net.error = ''; } }
    // «Al carrito»: lo que se manda al servidor (el precio puede ir vacío). Devuelve null si falta algo
    const listBody = () => {
        const item = checkNet(); if (!item) return null;
        return { uid: item.id, name: item.name, amount: item.priceCents === null ? '' : F().normAmount(X.net.price), due: K.monthEnd(), category: item.category, need: item.need, url: item.url, photo: item.photo };
    };
    const listed = (body) => { keep(body); X.net = null; };
    // «Ya lo compré» de algo de internet: desde el carrito (ya guardado) o desde la forma (todavía no)
    const bought = (id) => (id ? netItems().find((i) => i.id === id) || null : X.net ? checkNet() : null);
    // al mandar un pedido se recuerda si era necesario o gusto, para ponérselo al gasto cuando se reciba
    function sent(order, linkId, lines) {
        const m = needs(); const top = [...lines].sort((a, b) => b.priceCents * b.qty - a.priceCents * a.qty)[0];
        const need = top && m[`${linkId}:${top.id}`];
        if (need) { const o = read('ordneed', {}); o[order.id] = need; write('ordneed', o); }
        lines.forEach((l) => delete m[`${linkId}:${l.id}`]); write('shopneed', m);
    }
    const receivedNeed = (orderId) => { const o = read('ordneed', {}); const need = o[orderId] || ''; if (need) { delete o[orderId]; write('ordneed', o); } return need; };

    return {
        others: (linkId) => cartByCat(`${linkId}:`),
        hasCart: () => Object.keys(cartByCat()).length > 0,
        view, refresh, input, openCat, openProd, openNet, setNeed, setCategory, guess, removeNet, bought, sent, receivedNeed, cartTop, cartExtra,
        pickPhoto, clearPhoto, paste, listBody, listed, q: () => X.q,
        netError(text) { if (X.net) X.net.error = text; },
        again(name) { X.q = String(name || '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim(); X.src = 'all'; },
        clear() { X.q = ''; X.src = 'all'; if (X.photo && X.photo.code) X.photo = null; },
        src(v) { X.src = v; }, sub(v) { X.sub = v; },
        qty(delta) { if (X.prod) X.prod.qty = Math.max(1, Math.min(99, X.prod.qty + delta)); },
        now() { if (X.prod) X.prod.now = !X.prod.now; },
        seen(id) { const w = WEB.find((x) => x.id === id); X.store = w ? w.name : ''; }, // «Anotar precio» ya trae la tienda que abrió
        prod: () => X.prod, ret: () => X.ret,
        enter() { X = fresh(); }, reset() { X = fresh(); },
    };
};
})();
