// ---------------------------------------------------------------------------
// «COMPRAS» (Daniel, 2026-12-28: «lo más importante primero: ¿tengo presupuesto?, ¿qué categoría?, y el botón de comprar flotando»), dentro de Finanzas personales en /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiFind y mi-buy.js lo arma.
//   · AL ENTRAR: cuánto queda para comprar este mes (contando lo de «Posibles compras»), una barra de iconos (Categorías · Posibles compras · Historial · Facturas) y las categorías.
//   · TOCAR UNA CATEGORÍA o «Quiero comprar»: tres pasos. 1) ¿qué? (escrito, foto, imagen o enlace) · 2) ¿dónde? (aliados o tiendas de internet) · 3) decidir: cómo queda el dinero y
//     «Comprar ahora» o «Guardar en Posibles compras».
//   · SGN no trae precios de otras tiendas: se abre SU búsqueda y la persona anota el precio. Lo que guarda es solo suyo.
//   · CON FOTO: se lee el código de barras EN EL TELÉFONO (el lector del navegador o ZXing de public/vendor; la foto no sale). Sin código, la foto se queda con el artículo.
//   · CON ENLACE: de la tienda no se trae nada: del propio enlace salen el nombre y la tienda.
// Todo texto de la persona o del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        fd_back: 'Compras', fd_q: '¿Qué quieres comprar?', fd_w_ph: 'Ej. bocina, llantas, despensa', fd_new: 'Quiero comprar',
        fd_t_cats: 'Categorías', fd_list: 'Posibles compras', fd_hist: 'Historial', fd_t_docs: 'Facturas', fd_tabs: 'Qué ver', fd_news: 'hay novedades en un pedido',
        fd_left_h: 'Para compras este mes te quedan', fd_left_of: 'de {v}', fd_cap: 'Tope {v}', fd_over_h: 'Este mes te pasas por', fd_no_budget: 'Pon tu presupuesto y aquí verás cuánto te queda para comprar.', fd_set_budget: 'Poner mi presupuesto',
        fd_k_spent: 'Gastado {v}', fd_k_cart: 'Posibles {v}', fd_k_free: 'Libre', fd_cats: 'Categorías', fd_nocap: 'sin tope', fd_tile_over: '{c}: te pasas por {v}', fd_tile_left: '{c}: te quedan {v}',
        fd_cart_h: 'Posibles compras', fd_cart_left: 'Con tus posibles compras te quedan', fd_cart_over: 'Con tus posibles compras te pasas por',
        fd_s_what: 'Qué', fd_s_where: 'Dónde', fd_s_decide: 'Decidir', fd_steps: 'Pasos', fd_next_btn: 'Seguir', fd_later: 'Lo decido después',
        fd_photo: 'Foto', fd_image: 'Imagen', fd_link: 'Enlace', fd_ph_read: 'Leyendo la foto…', fd_ph_code: 'Leí el código {code}. Escribe qué es y me acuerdo.', fd_ph_known: 'Ya lo conozco (código {code}).', fd_ph_none: 'No trae código de barras. Escribe qué es: la foto se queda con el artículo.', fd_ph_rm: 'Quitar foto', fd_ph_alt: 'Tu foto',
        fd_url: 'Enlace del producto', fd_paste: 'Pegar', fd_paste_no: 'No pude leer lo copiado: mantén presionado el campo y toca «Pegar».', fd_paste_none: 'En lo copiado no hay un enlace.', fd_url_rm: 'Quitar enlace',
        fd_in: 'Entra en', fd_guess: 'sugerida', fd_change: 'Cambiar', fd_pick: 'Elegir', fd_cat_q: '¿En qué entra?', fd_price: 'Cuánto cuesta', fd_price_ph: 'Puede ir vacío',
        fd_again: 'Comprar otra vez', fd_browse: 'Aún no sé: ver lo que venden mis aliados',
        fd_where: '¿Ya sabes dónde?', fd_src: 'Dónde buscar', fd_src_all: 'Todo', fd_src_allies: 'Aliados', fd_src_web: 'Externos', fd_h_allies: 'Tus aliados', fd_h_services: 'Servicios y ofertas', fd_h_web: 'Externos · se abren fuera de Umbral',
        fd_none_allies: 'Tus aliados no tienen «{q}» por ahora.', fd_none_yet: 'Tus aliados todavía no venden nada de esto.', fd_see_prices: 'Ver precios', fd_web_need: 'Escribe qué es en el paso 1 para buscarlo en internet.', fd_web_open: 'Buscar «{q}» en {s}', fd_own: 'Ya sé dónde: la escribo', fd_store: '¿Dónde?', fd_store_ph: 'Puede ir vacío',
        fd_w_has: 'En {g} tienes', fd_w_was: 'En {g} ya te pasas por', fd_w_month: 'Del mes te quedan {v}', fd_w_month_over: 'Del mes ya te pasas por {v}',
        fd_v_left: 'Si lo compras te quedarías con', fd_v_over: 'Si lo compras te pasarías por', fd_v_in: 'en {g}', fd_v_month: 'del mes te quedarían {v}', fd_v_month_over: 'pero del mes te pasarías por {v}', fd_v_month_also: 'y del mes por {v}', fd_v_all: 'del mes', fd_v_price: 'Pon el precio y te digo con cuánto te quedas.', fd_anyway: 'Comprar de todos modos',
        fd_nolimit: 'No tienes tope en {c}.', fd_next: 'Si lo dejas para {m}, te cabe.',
        fd_what: 'Qué', fd_cat: 'Categoría', fd_amount: 'Precio', fd_qty: 'Cuántos', fd_less: 'Uno menos', fd_more: 'Uno más', fd_at_l: 'Dónde', fd_when: 'Cuándo', fd_when_week: 'Esta semana', fd_when_month: 'Este mes', fd_when_later: 'Después',
        fd_ally: 'Aliado', fd_web: 'Internet', fd_fits: '✓ Cabe', fd_passes: '▲ Pasa {v}', fd_now: 'Comprar ahora', fd_save: 'Guardar en Posibles compras', fd_saved: 'Guardado en Posibles compras', fd_goal: 'Hacer meta de ahorro',
        fd_last: 'La última vez pagaste {v}{w}.', fd_at: ' en {m}', fd_pay_biz: '«Comprar ahora» le manda el pedido al negocio. Le pagas a él.', fd_gone: 'Eso ya no está a la venta.',
        fd_net_got: 'Comprar ya', fd_net_open: 'Abrir tienda ↗', fd_net_note: 'Precio que tú anotaste.', fd_net_other: 'Internet', fd_net_del: 'Quitar {n} de posibles compras',
        e_FD_NAME: 'Escribe qué es (hasta 80 letras).', e_FD_CARD: 'No escribas números de tarjeta ni de cuenta.',
        m_buy_f_new: 'Empieza una compra paso a paso: qué, dónde y decidir.', m_buy_f_new_e: 'Quieres una bocina y no sabes en qué categoría entra.',
        m_buy_f_cat: 'Empieza una compra en esa categoría.', m_buy_f_cat_e: 'Tocas «Transporte» para comprar llantas.',
        m_buy_f_tab: 'Cambia lo que se ve abajo: categorías, posibles compras, historial o facturas.', m_buy_f_tab_e: 'Tocas el carrito y ves lo que tienes pendiente.',
        m_buy_f_next: 'Pasa al siguiente paso. Todavía no se guarda nada.', m_buy_f_next_e: 'Ya escribiste qué es: sigues a dónde comprarlo.',
        m_buy_f_photo: 'Toma una foto: si trae código de barras, lo lee en tu teléfono; si no, la foto se queda con el artículo.', m_buy_f_photo_e: 'Fotografías el código de la caja de cereal.',
        m_buy_f_image: 'Elige una imagen que ya tienes en tu teléfono.', m_buy_f_image_e: 'La captura de unos tenis que viste.',
        m_buy_f_photo_clear: 'Quita la foto que pusiste.', m_buy_f_photo_clear_e: 'Salió borrosa.',
        m_buy_f_link: 'Pega la dirección del producto que viste en internet: se llenan el nombre y la tienda.', m_buy_f_link_e: 'Copias el enlace en la tienda y tocas «Enlace».',
        m_buy_f_paste: 'Pega lo que copiaste en la caja del enlace.', m_buy_f_paste_e: 'Se llenan la tienda y el nombre.',
        m_buy_f_nolink: 'Quita el enlace que pegaste.', m_buy_f_nolink_e: 'Era de otro producto.',
        m_buy_f_catopen: 'Muestra las categorías para cambiar en qué entra.', m_buy_f_catopen_e: 'La app sugirió «Diversión» y es un regalo.',
        m_buy_f_again: 'Pone en el paso 1 algo que ya compraste.', m_buy_f_again_e: 'Tocas «Café» y ya no lo escribes.',
        m_buy_f_allies: 'Muestra lo que venden tus aliados, para escoger.', m_buy_f_allies_e: 'No sabes la marca: ves lo que tiene tu tienda.',
        m_buy_f_src: 'Escoge dónde buscar: todo, tus aliados o tiendas de internet.', m_buy_f_src_e: '«Externos» deja solo las tiendas de internet.',
        m_buy_f_pick: 'Elige ese producto de tu aliado y pasas a decidir.', m_buy_f_pick_e: 'Tocas la llanta de tu taller.',
        m_buy_f_web: 'Abre esa tienda fuera de Umbral con lo que buscas. SGN no vende ni cobra ahí.', m_buy_f_web_e: 'Buscas «llantas» y ves precios en la tienda.',
        m_buy_f_own: 'Escribe tú el nombre del lugar.', m_buy_f_own_e: 'Lo vas a comprar en el mercado.',
        m_buy_f_when: 'Para cuándo lo quieres: así se ordenan tus posibles compras.', m_buy_f_when_e: 'Las llantas: este mes; los lentes: después.',
        m_buy_f_qminus: 'Quita uno de los que vas a comprar.', m_buy_f_qminus_e: 'Ibas por 4 llantas: ahora 3.',
        m_buy_f_qplus: 'Suma uno a los que vas a comprar.', m_buy_f_qplus_e: 'De 1 llanta pasas a 2.',
        m_buy_f_now: 'Compras ya: si es de un aliado le mandas el pedido y le pagas a él; si no, pones tus comprobantes y queda como gasto.', m_buy_f_now_e: 'Ya estás en la caja.',
        m_buy_f_save: 'Lo deja en Posibles compras para decidirlo después. Todavía no cuenta como gasto.', m_buy_f_save_e: 'Lo guardas y lo decides en la quincena.',
        m_buy_f_got: 'Úsalo cuando lo compras: agregas tus documentos y queda como gasto.', m_buy_f_got_e: 'Te llegó el paquete: subes el ticket y la foto.',
        m_buy_f_del: 'Quita eso de posibles compras. No borra gastos.', m_buy_f_del_e: 'Ya no lo vas a comprar.',
        m_buy_f_seenweb: 'Abre la tienda donde lo viste.', m_buy_f_seenweb_e: 'Para pagarlo allá.',
    },
    en: {
        fd_back: 'To buy', fd_q: 'What do you want to buy?', fd_w_ph: 'E.g. speaker, tires, groceries', fd_new: 'I want to buy',
        fd_t_cats: 'Categories', fd_list: 'Maybe list', fd_hist: 'History', fd_t_docs: 'Invoices', fd_tabs: 'What to see', fd_news: 'an order has news',
        fd_left_h: 'Left for shopping this month', fd_left_of: 'of {v}', fd_cap: 'Limit {v}', fd_over_h: 'This month you are over by', fd_no_budget: 'Set your budget and you will see here how much is left to shop.', fd_set_budget: 'Set my budget',
        fd_k_spent: 'Spent {v}', fd_k_cart: 'Maybe {v}', fd_k_free: 'Free', fd_cats: 'Categories', fd_nocap: 'no limit', fd_tile_over: '{c}: you are {v} over', fd_tile_left: '{c}: {v} left',
        fd_cart_h: 'Maybe list', fd_cart_left: 'With your maybe list you have left', fd_cart_over: 'With your maybe list you are over by',
        fd_s_what: 'What', fd_s_where: 'Where', fd_s_decide: 'Decide', fd_steps: 'Steps', fd_next_btn: 'Next', fd_later: 'I will decide later',
        fd_photo: 'Photo', fd_image: 'Image', fd_link: 'Link', fd_ph_read: 'Reading the photo…', fd_ph_code: 'I read code {code}. Type what it is and I will remember.', fd_ph_known: 'I know this one (code {code}).', fd_ph_none: 'No barcode there. Type what it is: the photo stays with the item.', fd_ph_rm: 'Remove photo', fd_ph_alt: 'Your photo',
        fd_url: 'Product link', fd_paste: 'Paste', fd_paste_no: 'I could not read the clipboard: press and hold the field and tap “Paste”.', fd_paste_none: 'There is no link in what you copied.', fd_url_rm: 'Remove link',
        fd_in: 'Goes in', fd_guess: 'suggested', fd_change: 'Change', fd_pick: 'Choose', fd_cat_q: 'Which category?', fd_price: 'How much', fd_price_ph: 'Can be left empty',
        fd_again: 'Buy again', fd_browse: 'Not sure yet: see what my allies sell',
        fd_where: 'Do you know where?', fd_src: 'Where to search', fd_src_all: 'All', fd_src_allies: 'Allies', fd_src_web: 'Outside', fd_h_allies: 'Your allies', fd_h_services: 'Services and offers', fd_h_web: 'Outside · they open out of Umbral',
        fd_none_allies: 'Your allies do not have “{q}” for now.', fd_none_yet: 'Your allies are not selling anything of this yet.', fd_see_prices: 'See prices', fd_web_need: 'Type what it is in step 1 to search it online.', fd_web_open: 'Search “{q}” on {s}', fd_own: 'I know where: I will type it', fd_store: 'Where?', fd_store_ph: 'Can be left empty',
        fd_w_has: 'In {g} you have', fd_w_was: 'In {g} you are already over by', fd_w_month: 'For the month you have {v} left', fd_w_month_over: 'For the month you are already {v} over',
        fd_v_left: 'If you buy it you would have', fd_v_over: 'If you buy it you would be over by', fd_v_in: 'in {g}', fd_v_month: '{v} left for the month', fd_v_month_over: 'but you would be {v} over for the month', fd_v_month_also: 'and {v} over for the month', fd_v_all: 'for the month', fd_v_price: 'Add the price and I will tell you what you would have left.', fd_anyway: 'Buy it anyway',
        fd_nolimit: 'You have no limit in {c}.', fd_next: 'If you leave it for {m}, it fits.',
        fd_what: 'What', fd_cat: 'Category', fd_amount: 'Price', fd_qty: 'How many', fd_less: 'One less', fd_more: 'One more', fd_at_l: 'Where', fd_when: 'When', fd_when_week: 'This week', fd_when_month: 'This month', fd_when_later: 'Later',
        fd_ally: 'Ally', fd_web: 'Internet', fd_fits: '✓ Fits', fd_passes: '▲ Over {v}', fd_now: 'Buy now', fd_save: 'Keep in my maybe list', fd_saved: 'Kept in your maybe list', fd_goal: 'Make a savings goal',
        fd_last: 'Last time you paid {v}{w}.', fd_at: ' at {m}', fd_pay_biz: '“Buy now” sends the order to the business. You pay them.', fd_gone: 'That is no longer for sale.',
        fd_net_got: 'Buy now', fd_net_open: 'Open store ↗', fd_net_note: 'Price you wrote down.', fd_net_other: 'Internet', fd_net_del: 'Remove {n} from the maybe list',
        e_FD_NAME: 'Write what it is (up to 80 letters).', e_FD_CARD: 'Do not type card or account numbers.',
        m_buy_f_new: 'Starts a purchase step by step: what, where and decide.', m_buy_f_new_e: 'You want a speaker and do not know its category.',
        m_buy_f_cat: 'Starts a purchase in that category.', m_buy_f_cat_e: 'You tap “Transport” to buy tires.',
        m_buy_f_tab: 'Changes what you see below: categories, maybe list, history or invoices.', m_buy_f_tab_e: 'You tap the cart and see what is pending.',
        m_buy_f_next: 'Goes to the next step. Nothing is saved yet.', m_buy_f_next_e: 'You typed what it is: now where to buy it.',
        m_buy_f_photo: 'Take a photo: if it has a barcode, your phone reads it; if not, the photo stays with the item.', m_buy_f_photo_e: 'You photograph the code on a cereal box.',
        m_buy_f_image: 'Choose an image you already have on your phone.', m_buy_f_image_e: 'The screenshot of some sneakers you saw.',
        m_buy_f_photo_clear: 'Removes the photo you added.', m_buy_f_photo_clear_e: 'It came out blurry.',
        m_buy_f_link: 'Paste the address of the product you saw online: name and store fill in.', m_buy_f_link_e: 'Copy the link in the store and tap “Link”.',
        m_buy_f_paste: 'Pastes what you copied into the link box.', m_buy_f_paste_e: 'The store and name fill in.',
        m_buy_f_nolink: 'Removes the link you pasted.', m_buy_f_nolink_e: 'It was another product.',
        m_buy_f_catopen: 'Shows the categories to change where it goes.', m_buy_f_catopen_e: 'The app suggested “Fun” and it is a gift.',
        m_buy_f_again: 'Puts something you already bought in step 1.', m_buy_f_again_e: 'You tap “Coffee” and skip typing it.',
        m_buy_f_allies: 'Shows what your allies sell, to choose.', m_buy_f_allies_e: 'You do not know the brand: see what your store has.',
        m_buy_f_src: 'Choose where to search: all, your allies or online stores.', m_buy_f_src_e: '“Outside” leaves only online stores.',
        m_buy_f_pick: 'Chooses that product from your ally and goes to decide.', m_buy_f_pick_e: 'You tap the tire at your workshop.',
        m_buy_f_web: 'Opens that store outside Umbral with what you are looking for. SGN does not sell or charge there.', m_buy_f_web_e: 'You search “tires” and see prices at the store.',
        m_buy_f_own: 'Type the name of the place yourself.', m_buy_f_own_e: 'You will buy it at the market.',
        m_buy_f_when: 'When you want it: your maybe list is sorted that way.', m_buy_f_when_e: 'Tires: this month; glasses: later.',
        m_buy_f_qminus: 'Takes one off what you are buying.', m_buy_f_qminus_e: 'You were getting 4 tires: now 3.',
        m_buy_f_qplus: 'Adds one to what you are buying.', m_buy_f_qplus_e: 'From 1 tire to 2.',
        m_buy_f_now: 'Buy now: from an ally you send the order and pay them; otherwise you add your receipts and it becomes an expense.', m_buy_f_now_e: 'You are at the checkout.',
        m_buy_f_save: 'Keeps it in your maybe list to decide later. It is not an expense yet.', m_buy_f_save_e: 'You keep it and decide on payday.',
        m_buy_f_got: 'Use it when you buy it: add your documents and it becomes an expense.', m_buy_f_got_e: 'The package arrived: you upload the receipt and photo.',
        m_buy_f_del: 'Removes it from the maybe list. It does not delete expenses.', m_buy_f_del_e: 'You are not buying it anymore.',
        m_buy_f_seenweb: 'Opens the store where you saw it.', m_buy_f_seenweb_e: 'To pay for it there.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    find: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    grid: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    cart: svg('<path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>'),
    chart: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    bill: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    cam: svg('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'),
    img: svg('<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l5-4 3 3 3-2 4 3"/>'),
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
    const fresh = () => ({ wiz: null });
    let photoRun = 0;
    let X = fresh();
    const F = () => H.fin();
    const sum = () => K.sum();
    const money = (c) => F().money(c);
    const short = (c) => money(c).replace(/[.,]00(?!\d)/, ''); // sin «.00», para lo que va apretado
    const catName = (c) => F().catName(c);
    const SH = () => K.shop();
    const stores = () => (SH() ? SH().stores() : []);
    const mine = () => (sum() && sum().currency) || '';

    // ---- lo que vive en el teléfono, por persona: lo anotado de internet (de antes), «necesario o gusto» y los códigos ----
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
    function totals(skip) {
        const s = sum(); if (!s || !s.budgetTotalCents) return null;
        const by = cartByCat(skip); const cap = s.budgetTotalCents; const spent = cap - s.budgetLeftCents;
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

    // ---- la barra: qué se ve debajo del presupuesto ----
    const cartCount = () => (SH() ? SH().groups().reduce((n, g) => n + g.lines.length, 0) : 0) + netItems().length + K.cartWants().length;
    function tabs(on) {
        const list = [['cats', 'grid', 'fd_t_cats', 0], ['cart', 'cart', 'fd_list', cartCount()], ['hist', 'chart', 'fd_hist', 0], ['docs', 'bill', 'fd_t_docs', K.missing()]];
        const news = SH() && SH().hasNews();
        return `<div class="fin-views fd-tabs" role="group" aria-label="${esc(T('fd_tabs'))}">${list.map(([id, icon, key, n]) => {
            const sel = id === on; const dot = id === 'cart' && news ? `<u class="fd-dot"><span class="mi-sr">${esc(T('fd_news'))}</span></u>` : '';
            const badge = n && !sel ? `<em aria-hidden="true">${n > 99 ? '99+' : n}</em>` : '';
            return `<button type="button" class="${id === 'docs' && n ? 'warn' : ''}" data-act="buy-f-tab" data-value="${id}" aria-pressed="${sel}" aria-label="${esc(n ? `${T(key)}: ${n}` : T(key))}">${IC[icon]}${badge}${dot}${sel ? `<span>${esc(n ? `${T(key)} · ${n}` : T(key))}</span>` : ''}</button>`;
        }).join('')}</div>`;
    }
    const fab = () => `<div class="fd-fabroom" aria-hidden="true"></div><button type="button" class="fd-fab" data-act="buy-f-new">${IC.plus}<span>${esc(T('fd_new'))}</span></button>`;
    const top = (on) => `${budgetCard(on === 'cart')}${tabs(on)}`;

    // ---- al entrar ----
    function home() {
        const by = cartByCat();
        const tiles = F().expenseCats().map((c) => {
            const row = catRow(c); const left = leftOf(c, by); const spent = row ? row.spentCents : 0;
            const sub = left !== null ? `<b>${left < 0 ? '▲ −' : ''}${esc(short(Math.abs(left)))}</b>` : spent ? `<b>${esc(short(spent))}</b>` : `<small>${esc(T('fd_nocap'))}</small>`;
            const label = left === null ? catName(c) : T(left < 0 ? 'fd_tile_over' : 'fd_tile_left', { c: catName(c), v: money(Math.abs(left)) });
            return `<button type="button" class="fd-cat${left !== null && left < 0 ? ' bad' : ''}" data-act="buy-f-cat" data-value="${c}" aria-label="${esc(label)}"><i aria-hidden="true">${F().catIcon(c)}</i><span>${esc(catName(c))}</span>${sub}</button>`;
        }).join('');
        return `<h1 class="mi-sr">${esc(T('fd_back'))}</h1>${top('cats')}${K.pending()}<h2 class="mi-sr">${esc(T('fd_cats'))}</h2><div class="fd-grid">${tiles}</div>${fab()}`;
    }

    // ---- lo de los aliados ----
    const findProduct = (linkId, productId) => { const s = stores().find((x) => x.linkId === linkId); const p = s && s.products.find((x) => x.id === productId); return p ? { s, p } : null; };
    function products(q, category) {
        const pred = q && window.SearchSyntax ? window.SearchSyntax.compile('contains', q) : null;
        const out = [];
        for (const s of stores()) for (const p of s.products) {
            if (category && p.category !== category) continue;
            if (pred && !pred(`${p.name} ${s.name} ${catName(p.category)}`)) continue;
            out.push({ s, p });
        }
        return out.slice(0, 40);
    }
    const clean = (text) => String(text || '').replace(/^\s*[$@]+/, '').replace(/\s+/g, ' ').trim();
    const guess = (name) => { const like = name ? products(name, '')[0] || K.similar(name)[0] : null; return like ? (like.p ? like.p.category : like.category) : 'other_exp'; };

    // ---- comprar, paso a paso ----
    const newWiz = (cat) => ({ step: 1, uid: F().newUid(), name: '', cat: cat || 'other_exp', picked: !!cat, fixed: cat || '', catOpen: false, price: '', store: '', autoStore: '', autoName: '', kind: '', linkId: 0, productId: 0, qty: 1, url: '', urlOpen: false, photo: '', code: '', known: false, reading: false, when: 'month', need: '', src: 'all', own: false, now: false, error: '' });
    const catChips = (w) => (w.catOpen ? `<div class="fin-chiprow" role="group" aria-label="${esc(T('fd_cat_q'))}" data-keepx="fd-wcat">${F().expenseCats().map((c) => `<button type="button" data-act="buy-cat" data-value="${c}" aria-pressed="${w.picked && w.cat === c}"><span class="by-ci">${F().catIcon(c)}</span>${esc(catName(c))}</button>`).join('')}</div>` : '');
    function catLine(w) {
        const known = w.picked || !!w.name.trim();
        return `${known ? `<b>${esc(catName(w.cat))}</b>${w.picked ? '' : ` <em class="fd-tag">${esc(T('fd_guess'))}</em>`}` : '<b>—</b>'}<button type="button" class="fc-link" data-act="buy-f-catopen" aria-expanded="${w.catOpen}">${esc(T(known ? 'fd_change' : 'fd_pick'))}</button>`;
    }
    const row = (label, inner, forId) => `<div class="fd-row">${forId ? `<label for="${forId}">${esc(label)}</label>` : `<span>${esc(label)}</span>`}<div class="fd-val">${inner}</div></div>`;
    const textInput = (id, key, value, extra) => `<input id="mi-find-${id}" type="text" data-bf="fw_${key}" value="${esc(value)}" autocomplete="off" ${extra}>`;
    const priceInput = (w) => textInput('price', 'price', w.price, `inputmode="decimal" maxlength="14" placeholder="${esc(T('fd_price_ph'))}"`);
    const stepsBar = (n) => `<ol class="fd-steps" aria-label="${esc(T('fd_steps'))}">${['fd_s_what', 'fd_s_where', 'fd_s_decide'].map((k, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}>${i + 1} ${esc(T(k))}</li>`).join('')}</ol>`;
    const wizHead = (w) => `<div class="fin-head"><button type="button" class="mi-btn ghost small fd-backb" data-act="buy-back">‹ ${esc(T(w.step === 1 ? 'fd_back' : w.step === 2 ? 'fd_s_what' : 'fd_s_where'))}</button></div>${stepsBar(w.step)}`;
    const err = (w) => (w.error ? `<p class="mi-err" role="alert">${esc(w.error)}</p>` : '');

    function photoCard(w) {
        if (!w.photo && !w.reading) return '';
        const pic = w.photo ? `<img src="${esc(w.photo)}" alt="${esc(T('fd_ph_alt'))}">` : `<span class="fd-ph-wait">${IC.cam}</span>`;
        if (w.reading) return `<section class="mi-card fd-photo">${pic}<p class="mi-muted" role="status">${esc(T('fd_ph_read'))}</p></section>`;
        const note = w.code ? T(w.known ? 'fd_ph_known' : 'fd_ph_code', { code: w.code }) : T('fd_ph_none');
        return `<section class="mi-card fd-photo">${pic}<div class="fd-ph-body"><small>${esc(note)}</small><button type="button" class="fc-link" data-act="buy-f-photo-clear">${esc(T('fd_ph_rm'))}</button></div></section>`;
    }
    function linkCard(w) {
        if (!w.urlOpen && !w.url) return '';
        return `<div class="mi-field"><label for="mi-find-url">${esc(T('fd_url'))}</label><div class="fd-urlrow">${textInput('url', 'url', w.url, 'inputmode="url" maxlength="900" placeholder="https://…" autocapitalize="off" spellcheck="false"')}<button type="button" class="mi-btn small ghost" data-act="buy-f-paste">${esc(T('fd_paste'))}</button><button type="button" class="by-x" data-act="buy-f-nolink" aria-label="${esc(T('fd_url_rm'))}">${IC.x}</button></div></div>`;
    }
    function againRow() {
        const past = K.past(); if (!past.length) return '';
        return `<div class="fd-again"><span class="fd-lbl">${esc(T('fd_again'))}</span><div class="fin-chiprow" data-keepx="fd-again">${past.map((name) => `<button type="button" data-act="buy-f-again" data-q="${esc(name)}">${esc(name)}</button>`).join('')}</div></div>`;
    }
    function step1(w) {
        const input = `<form class="fd-search" id="mi-buy-wiz" novalidate>${IC.find}<input type="search" id="mi-find-q" data-bf="fw_name" maxlength="80" autocomplete="off" enterkeyhint="next" value="${esc(w.name)}" placeholder="${esc(T('fd_w_ph'))}" aria-label="${esc(T('fd_q'))}"></form>`;
        const tool = (act, icon, key) => `<button type="button" data-act="${act}">${IC[icon]}<span>${esc(T(key))}</span></button>`;
        const tools = `<div class="fd-three">${tool('buy-f-photo', 'cam', 'fd_photo')}${tool('buy-f-image', 'img', 'fd_image')}${tool('buy-f-link', 'link', 'fd_link')}</div>`;
        const data = `<section class="mi-card fd-rows">${row(T('fd_in'), `<span class="fd-catline" id="mi-find-wcat">${catLine(w)}</span>`)}${catChips(w)}${row(T('fd_price'), priceInput(w), 'mi-find-price')}</section>`;
        const browse = stores().some((s) => s.products.length) ? `<button type="button" class="fc-link fd-center" data-act="buy-f-allies">${esc(T('fd_browse'))}</button>` : '';
        return `${wizHead(w)}<h1 class="fd-title">${esc(T('fd_q'))}</h1>${input}${tools}${photoCard(w)}${linkCard(w)}${data}${againRow()}${err(w)}<button type="button" class="mi-btn block" data-act="buy-f-next">${esc(T('fd_next_btn'))}</button>${browse}`;
    }

    const initials = (name) => Array.from(String(name).replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('')).join('').toUpperCase() || '·';
    function allyRow({ s, p }, w, by) {
        const left = s.currency === mine() ? leftOf(p.category, by) : null;
        const fit = left === null ? '' : p.priceCents <= left ? `<small class="fd-fit ok">${esc(T('fd_fits'))}</small>` : `<small class="fd-fit bad">${esc(T('fd_passes', { v: short(p.priceCents - Math.max(0, left)) }))}</small>`;
        const on = w.kind === 'ally' && w.linkId === s.linkId && w.productId === p.id;
        return `<button type="button" class="fd-store${on ? ' on' : ''}" data-act="buy-f-pick" data-id="${s.linkId}" data-value="${p.id}"><i aria-hidden="true">${esc(initials(s.name))}</i><span><b>${esc(p.name)}</b><small>${esc(s.name)}</small></span><em>${esc(SH().fmt(p.priceCents, s.currency))}${fit}</em></button>`;
    }
    const WEB_MARK = { ml: 'ML', az: 'A', go: 'G' };
    function step2(w) {
        const name = clean(w.name); const q = name || w.code;
        const seg = `<div class="fd-src" role="group" aria-label="${esc(T('fd_src'))}">${['all', 'allies', 'web'].map((v) => `<button type="button" data-act="buy-f-src" data-value="${v}" aria-pressed="${w.src === v}">${esc(T(`fd_src_${v}`))}</button>`).join('')}</div>`;
        let out = '';
        if (w.src !== 'web') {
            const list = products(name, name ? '' : w.fixed || (w.picked ? w.cat : '')); const by = cartByCat();
            const al = H.allies(); const svc = al && name ? al.wantHtml(name, T('by_ask_svc')) : '';
            out += `<h2 class="by-group">${esc(T('fd_h_allies'))}</h2>${list.length ? list.map((x) => allyRow(x, w, by)).join('') : `<p class="mi-muted">${esc(name ? T('fd_none_allies', { q: name }) : T('fd_none_yet'))}</p>`}`;
            if (svc) out += `<h2 class="by-group">${esc(T('fd_h_services'))}</h2><div class="al-off-list">${svc}</div>`;
        }
        if (w.src !== 'allies') {
            out += `<h2 class="by-group">${esc(T('fd_h_web'))}</h2>${q ? WEB.map((x) => `<a class="fd-store${w.store === x.name ? ' on' : ''}" href="${esc(x.url(q))}" target="_blank" rel="noopener noreferrer" data-act="buy-f-web" data-value="${x.id}" aria-label="${esc(T('fd_web_open', { q, s: x.name }))}"><i aria-hidden="true">${WEB_MARK[x.id]}</i><span><b>${esc(x.name)}</b><small>${esc(T('fd_see_prices'))}</small></span><em aria-hidden="true">↗</em></a>`).join('') : `<p class="mi-muted">${esc(T('fd_web_need'))}</p>`}`;
        }
        const own = w.own ? `<div class="mi-field"><label for="mi-find-store">${esc(T('fd_store'))}</label>${textInput('store', 'store', w.store, `maxlength="40" placeholder="${esc(T('fd_store_ph'))}"`)}</div>` : `<button type="button" class="fc-link fd-center" data-act="buy-f-own">${esc(T('fd_own'))}</button>`;
        return `${wizHead(w)}<h1 class="fd-title">${esc(T('fd_where'))}</h1>${seg}${out}${own}${err(w)}<button type="button" class="mi-btn block" data-act="buy-f-next" id="mi-find-wnext">${esc(T(w.store.trim() ? 'fd_next_btn' : 'fd_later'))}</button>`;
    }

    // cómo queda el dinero si se compra
    const hitOf = (w) => (w.kind === 'ally' ? findProduct(w.linkId, w.productId) : null);
    const centsOf = (w, hit) => (hit ? hit.p.priceCents * w.qty : w.price.trim() ? F().parseAmount(w.price) : null);
    function fitBox(w) {
        const none = { html: '', check: '', fits: null };
        const hit = hitOf(w); if (!sum() || (hit && hit.s.currency !== mine())) return none;
        const category = hit ? hit.p.category : w.cat; const need = K.needOf(category, w.need); const cents = centsOf(w, hit); const amount = cents || 0;
        const skip = hit ? `${w.linkId}:${w.productId}` : undefined;
        const t = totals(skip); const lim = K.limit(category, need);
        const month = t ? `<p class="fd-mline">${esc(t.free >= 0 ? T('fd_w_month', { v: money(t.free) }) : T('fd_w_month_over', { v: money(-t.free) }))}</p>` : '';
        const monthAfter = t ? t.free - amount : null; // lo que quedaría del mes con esta compra
        // la validación de antes de comprar: con cuánto se queda
        const verdict = (ok, label, value, foot) => `<section class="fd-check ${ok ? 'ok' : 'bad'}" role="status"><i aria-hidden="true">${ok ? '✓' : '▲'}</i><div><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(foot)}</small></div></section>`;
        const askPrice = `<p class="fd-check none">${esc(T('fd_v_price'))}</p>`;
        if (!lim) {
            const html = `<section class="mi-card fd-budget"><p class="mi-muted">${esc(T('fd_nolimit', { c: catName(category) }))}</p>${month}<button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('fd_set_budget'))}</button></section>`;
            if (monthAfter === null) return { html, check: '', fits: null };
            if (cents === null) return { html, check: askPrice, fits: null };
            const ok = monthAfter >= 0;
            return { html, check: verdict(ok, T(ok ? 'fd_v_left' : 'fd_v_over'), money(Math.abs(monthAfter)), T('fd_v_all')), fits: ok };
        }
        const by = cartByCat(skip); const cart = lim.own ? by[category] || 0 : Object.keys(by).reduce((n, c) => n + (K.needOf(c) === need ? by[c] : 0), 0);
        const now = lim.cap - lim.spent - cart; const left = now - amount; const inCat = left >= 0;
        // arriba, lo que hay hoy (la barra ya enseña lo que ocuparía esta compra); abajo, con cuánto se quedaría
        const head = T(now >= 0 ? 'fd_w_has' : 'fd_w_was', { g: lim.group });
        const html = `<section class="mi-card fd-budget"><span class="fd-lbl">${esc(head)}</span><p class="fd-big${now >= 0 ? '' : ' bad'}">${now >= 0 ? '' : '▲ '}${esc(money(Math.abs(now)))} <small>${esc(T('fd_left_of', { v: money(lim.cap) }))}</small></p>${meter(lim.cap, [['sp', lim.spent], ['ca', cart], [inCat ? 'me' : 'no', amount]], `${head} ${money(Math.abs(now))}`)}${month}</section>`;
        if (cents === null) return { html, check: askPrice, fits: null };
        const ok = inCat && (monthAfter === null || monthAfter >= 0);
        const monthText = monthAfter === null ? '' : monthAfter >= 0 ? T('fd_v_month', { v: money(monthAfter) }) : T(inCat ? 'fd_v_month_over' : 'fd_v_month_also', { v: money(-monthAfter) });
        const next = !inCat && amount <= lim.cap ? T('fd_next', { m: K.nextMonth() }) : '';
        const foot = [T('fd_v_in', { g: lim.group }), monthText].filter(Boolean).join(' · ') + (next ? `. ${next}` : '');
        return { html, check: verdict(ok, T(inCat ? 'fd_v_left' : 'fd_v_over'), money(Math.abs(left)), foot), fits: ok };
    }
    const goalBlock = (w) => { const fit = fitBox(w); const cents = centsOf(w, hitOf(w)); return fit.fits === false && cents && !hitOf(w) ? `${K.goalCard(cents)}<button type="button" class="fc-link fd-center" data-act="buy-goal">${esc(T('fd_goal'))}</button>` : ''; };
    const buyLabel = (w) => T(fitBox(w).fits === false ? 'fd_anyway' : 'fd_now');
    function step3(w) {
        const hit = hitOf(w);
        if (w.kind === 'ally' && !hit) return `${wizHead(w)}<p class="mi-note" role="status">${esc(T('fd_gone'))}</p>`;
        const category = hit ? hit.p.category : w.cat; const name = hit ? hit.p.name : clean(w.name);
        const last = K.similar(name)[0];
        const tip = last ? `<p class="fd-tip">${esc(T('fd_last', { v: money(last.amountCents), w: last.merchant ? T('fd_at', { m: last.merchant }) : '' }))}</p>` : '';
        const when = `<div class="fin-chiprow" role="group" aria-label="${esc(T('fd_when'))}" data-keepx="fd-when">${['week', 'month', 'later'].map((v) => `<button type="button" data-act="buy-f-when" data-value="${v}" aria-pressed="${w.when === v}">${esc(T(`fd_when_${v}`))}</button>`).join('')}</div>`;
        const data = hit
            ? `${row(T('fd_what'), `<b>${esc(hit.p.name)}</b>`)}${row(T('fd_cat'), `<b>${esc(catName(category))}</b>`)}${row(T('fd_amount'), `<b>${esc(SH().fmt(hit.p.priceCents * w.qty, hit.s.currency))}</b>`)}${row(T('fd_qty'), `<span class="shop-step" role="group" aria-label="${esc(T('fd_qty'))}"><button type="button" data-act="buy-f-qminus" aria-label="${esc(T('fd_less'))}" ${w.qty <= 1 ? 'disabled' : ''}>−</button><b>${w.qty}</b><button type="button" data-act="buy-f-qplus" aria-label="${esc(T('fd_more'))}" ${w.qty >= 99 ? 'disabled' : ''}>＋</button></span>`)}${row(T('fd_at_l'), `<b>${esc(hit.s.name)}</b> <em class="fd-tag">${esc(T('fd_ally'))}</em>`)}`
            : `${row(T('fd_what'), textInput('name', 'name', w.name, 'maxlength="80"'), 'mi-find-name')}${row(T('fd_cat'), `<span class="fd-catline" id="mi-find-wcat">${catLine(w)}</span>`)}${catChips(w)}${row(T('fd_amount'), priceInput(w), 'mi-find-price')}${row(T('fd_at_l'), textInput('store', 'store', w.store, `maxlength="40" placeholder="${esc(T('fd_store_ph'))}"`), 'mi-find-store')}<div class="fd-row col"><span>${esc(T('fd_when'))}</span>${when}</div>`;
        const pic = w.photo ? `<img class="by-photo" src="${esc(w.photo)}" alt="${esc(T('fd_ph_alt'))}">` : '';
        const buttons = `<button type="button" class="mi-btn block" id="mi-find-wbuy" data-act="buy-f-now"${hit ? ` aria-expanded="${w.now}"` : ''}>${esc(buyLabel(w))}</button><button type="button" class="mi-btn ghost block fd-keep" data-act="buy-f-save">${IC.cart}<span>${esc(T('fd_save'))}</span></button>`;
        const direct = hit ? (w.now ? SH().directBlock(w.linkId, w.productId, w.qty) : `<p class="mi-muted fd-note">${esc(T('fd_pay_biz'))}</p>`) : '';
        return `${wizHead(w)}<h1 class="mi-sr">${esc(T('fd_s_decide'))}</h1><div id="mi-find-wfit" class="fd-wfit">${fitBox(w).html}</div><section class="mi-card fd-rows">${pic}${data}</section>${tip}${K.needSeg(K.needOf(category, w.need))}<div id="mi-find-wgoal" class="fd-wfit">${goalBlock(w)}</div>${err(w)}<div id="mi-find-wcheck" class="fd-wfit">${fitBox(w).check}</div>${buttons}${direct}`;
    }
    function wizView() {
        const w = X.wiz; if (!w) return home();
        return w.step === 1 ? step1(w) : w.step === 2 ? step2(w) : step3(w);
    }

    // ---- lo que «Posibles compras» enseña además de los aliados ----
    const cartTop = () => `<h1 class="mi-sr">${esc(T('fd_cart_h'))}</h1>${top('cart')}`;
    const webUrlFor = (item) => { if (item.url) return item.url; const w = WEB.find((x) => x.name.toLowerCase() === String(item.store || '').toLowerCase()); return w ? w.url(item.name) : WEB[2].url(item.store ? `${item.name} ${item.store}` : item.name); };
    // la tienda de internet que se escogió (sin enlace pegado) se abre buscando ese artículo
    const storeUrl = (want) => { const w = WEB.find((x) => x.name === want.store); return want.url || (w ? w.url(want.name) : ''); };
    function cartExtra() {
        const items = netItems(); const mineList = K.wantsHtml(); if (!items.length) return mineList;
        const by = new Map(); items.forEach((i) => { const k = i.store || T('fd_net_other'); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
        const html = Array.from(by).map(([store, list]) => `<section class="mi-card shop-group fd-net"><h2>${esc(store)} <em class="fd-tag net">${esc(T('fd_web'))}</em></h2>
            ${list.map((i) => `<div class="fd-netline"><div class="fd-line">${i.photo ? `<img class="fd-netpic" src="${esc(i.photo)}" alt="">` : ''}<span class="by-body"><b>${esc(i.name)}</b><small>${esc(catName(i.category))}</small></span><span class="by-amt">${esc(money(i.priceCents))}</span><button type="button" class="by-x" data-act="buy-f-del" data-value="${esc(i.id)}" aria-label="${esc(T('fd_net_del', { n: i.name }))}">${IC.x}</button></div>
                <div class="fd-acts"><a class="mi-btn small ghost" href="${esc(webUrlFor(i))}" target="_blank" rel="noopener noreferrer" data-act="buy-f-seenweb">${esc(T('fd_net_open'))}</a><button type="button" class="mi-btn small" data-act="buy-f-got" data-value="${esc(i.id)}">${esc(T('fd_net_got'))}</button></div></div>`).join('')}
            <small class="mi-muted">${esc(T('fd_net_note'))}</small></section>`).join('');
        return { html: mineList.html + html, n: mineList.n + items.length };
    }

    // ---- escribir ----
    function fillFrom(u) {
        const w = X.wiz; if (!w) return;
        if (!w.store.trim() || w.store === w.autoStore) { w.store = storeOfLink(u); w.autoStore = w.store; }
        if (!w.name.trim() || w.name === w.autoName) { const name = nameOfLink(u); if (name) { w.name = name; w.autoName = name; } }
        if (!w.picked) w.cat = guess(clean(w.name));
    }
    const redo = (id, html) => { const box = document.getElementById(id); if (box) box.innerHTML = html; };
    function input(el) {
        const w = X.wiz; const key = String(el.dataset.bf || '').slice(3); if (!w || el.value === w[key]) return;
        if (key === 'price') el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 14);
        w[key] = el.value; w.error = '';
        const put = (id, v) => { const x = document.getElementById(`mi-find-${id}`); if (x && x !== el) x.value = v; };
        if (key === 'url') { const u = cleanLink(el.value); if (u) { fillFrom(u); put('q', w.name); } }
        if (key === 'name' && !w.picked) w.cat = guess(clean(w.name));
        if (key === 'name' || key === 'url') redo('mi-find-wcat', catLine(w));
        if (key === 'store') { const next = document.getElementById('mi-find-wnext'); if (next) next.textContent = T(w.store.trim() ? 'fd_next_btn' : 'fd_later'); if (w.kind !== 'ally') w.kind = ''; }
        if (w.step === 3) { const fit = fitBox(w); redo('mi-find-wfit', fit.html); redo('mi-find-wcheck', fit.check); redo('mi-find-wgoal', goalBlock(w)); const buy = document.getElementById('mi-find-wbuy'); if (buy) buy.textContent = buyLabel(w); }
    }
    function check(w) {
        const name = clean(w.name); const store = w.store.trim();
        if (!name) return T('e_FD_NAME');
        if (CARD_RE.test(`${name} ${store}`)) return T('e_FD_CARD');
        if (w.url.trim() && !cleanLink(w.url)) return T('e_LINK');
        if (w.price.trim() && F().parseAmount(w.price) === null) return T('e_AMOUNT');
        return '';
    }
    function next() {
        const w = X.wiz; if (!w) return;
        if (w.step === 1) { w.error = check(w); if (!w.error) { w.step = 2; w.src = 'all'; } return; }
        if (w.step === 2) {
            if (w.name.trim() || w.kind !== 'ally') { w.error = check(w); if (w.error) { if (!clean(w.name)) w.step = 1; return; } }
            w.kind = ''; w.linkId = 0; w.productId = 0; w.now = false; w.step = 3;
        }
    }
    // «‹»: un paso atrás; en el primero se sale
    function back() {
        const w = X.wiz; if (!w || w.step === 1) return false;
        w.step -= 1; w.error = ''; w.now = false; return true;
    }
    // escoger lo de un aliado llena lo demás y pasa a decidir
    function pick(linkId, productId) {
        const w = X.wiz; const hit = findProduct(linkId, productId); if (!w || !hit) return;
        const inCart = SH().qtyOf(linkId, productId);
        Object.assign(w, { kind: 'ally', linkId, productId, qty: inCart || 1, now: false, error: '', step: 3 });
        if (!clean(w.name)) w.name = hit.p.name;
    }
    function seen(id) { const w = X.wiz; const x = WEB.find((y) => y.id === id); if (!w || !x) return; w.store = x.name; w.autoStore = ''; w.kind = ''; w.linkId = 0; w.productId = 0; w.error = ''; }
    // «Pegar»: lo copiado en la tienda (se pide dentro del toque de la persona; si el teléfono no deja, se pega a mano)
    async function paste() {
        let text;
        try { text = await navigator.clipboard.readText(); } catch { return 'no'; }
        const u = cleanLink(text); if (!u) return 'none';
        if (!X.wiz) return 'ok';
        X.wiz.url = u.href; X.wiz.error = ''; fillFrom(u);
        return 'ok';
    }
    // la foto: se toma (cámara) o se elige (imagen), se reduce y se le busca el código de barras, todo en el teléfono
    function pickPhoto(camera, done) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*'; el.hidden = true; if (camera) el.setAttribute('capture', 'environment');
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) usePhoto(file, done); });
        document.body.appendChild(el); el.click();
    }
    async function usePhoto(file, done) {
        const w = X.wiz; if (!w) return;
        const run = ++photoRun; const live = () => run === photoRun && X.wiz === w;
        Object.assign(w, { reading: true, photo: '', code: '', known: false, error: '' }); done();
        let img;
        try { img = await imageOf(file); } catch { if (!live()) return; w.reading = false; H.toast(T('e_DOC_BAD')); done(); return; }
        if (!live()) return;
        w.photo = canvasOf(img, 240).toDataURL('image/jpeg', 0.65); done();
        const code = await readBarcode(img);
        if (!live()) return;
        const known = code ? codes()[code] || '' : '';
        Object.assign(w, { reading: false, code, known: !!known });
        if (known && !clean(w.name)) { w.name = known; if (!w.picked) w.cat = guess(known); }
        done();
    }
    const clearPhoto = () => { photoRun += 1; if (X.wiz) Object.assign(X.wiz, { reading: false, photo: '', code: '', known: false }); };

    // ---- decidir ----
    // «Guardar en Posibles compras»: lo de un aliado va a su pedido; lo demás se manda a la lista. null = falta algo
    function saveData() {
        const w = X.wiz; if (!w) return null;
        if (w.kind === 'ally') return { ally: { linkId: w.linkId, productId: w.productId, qty: w.qty } };
        w.error = check(w); if (w.error) return null;
        const link = w.url.trim() ? cleanLink(w.url) : null;
        return { body: { uid: w.uid, name: clean(w.name), amount: w.price.trim() ? F().normAmount(w.price) : '', due: K.dueFor(w.when), category: w.cat, need: w.need, url: link ? link.href : '', photo: w.photo || '', store: w.store.trim() } };
    }
    // «Comprar ahora»: lo de un aliado abre la forma del pedido ahí mismo; lo demás pasa a los comprobantes
    function buyData() {
        const w = X.wiz; if (!w) return null;
        if (w.kind === 'ally') { w.now = !w.now; return { ally: true }; }
        w.error = check(w); if (w.error) return null;
        return { name: clean(w.name), category: w.cat, cents: centsOf(w, null), store: w.store.trim(), need: w.need };
    }
    const goalData = () => { const w = X.wiz; if (!w || check(w) || !w.price.trim()) return null; return { name: clean(w.name), amount: w.price }; };
    // ya quedó: se recuerda el código con su nombre
    const done = () => { const w = X.wiz; if (w && w.code) remember(w.code, clean(w.name)); X.wiz = null; photoRun += 1; };
    function setNeed(value) {
        const w = X.wiz; if (!w) return;
        w.need = value; if (w.kind === 'ally') setNeedOf(`${w.linkId}:${w.productId}`, value);
    }
    function setCategory(value) { const w = X.wiz; if (w) { Object.assign(w, { cat: value, picked: true, catOpen: false, error: '' }); } }
    // «Ya lo compré» de algo anotado en el teléfono
    const bought = (id) => netItems().find((i) => i.id === id) || null;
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
        view: (page) => (page === 'wiz' ? wizView() : home()),
        top, fab, cartTop, cartExtra, storeUrl,
        start(cat) { X.wiz = newWiz(cat); photoRun += 1; },
        input, next, back, pick, seen, paste, pickPhoto, clearPhoto, saveData, buyData, goalData, done, setNeed, setCategory,
        removeNet, bought, sent, receivedNeed,
        step: () => (X.wiz ? X.wiz.step : 0),
        catOpen() { if (X.wiz) X.wiz.catOpen = !X.wiz.catOpen; },
        openLink() { if (X.wiz) X.wiz.urlOpen = true; },
        noLink() { const w = X.wiz; if (!w) return; if (w.store === w.autoStore) w.store = ''; Object.assign(w, { url: '', urlOpen: false, autoStore: '' }); },
        again(name) { const w = X.wiz; if (!w) return; w.name = clean(String(name || '').replace(/,/g, ' ')); w.error = ''; if (!w.picked) w.cat = guess(w.name); },
        browse() { const w = X.wiz; if (w) Object.assign(w, { step: 2, src: 'allies', error: '' }); },
        src(v) { if (X.wiz) X.wiz.src = v; },
        own() { if (X.wiz) X.wiz.own = true; },
        when(v) { if (X.wiz) X.wiz.when = v; },
        qty(delta) { const w = X.wiz; if (w) w.qty = Math.max(1, Math.min(99, w.qty + delta)); },
        fail(text) { if (X.wiz) X.wiz.error = text; },
        enter() { X = fresh(); }, reset() { X = fresh(); },
    };
};
})();
