// ---------------------------------------------------------------------------
// MERCADITO · lo que ve quien RECIBE el enlace de una publicación (mercadito.html#<enlace>), sin cuenta. El enlace va en el «#» (no viaja en la dirección que queda en los registros) y se manda por POST.
// Solo esa publicación: foto, nombre, descripción, precio o «Cambio», estado y el primer nombre de quien la puso. Todo se escribe con textContent. Ver endMercaditoRoutes.js.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const en = /^en/i.test(navigator.language || '');
const T = en
    ? { load: 'Loading…', gone_t: 'This link is no longer available', gone_b: 'The person may have deleted the post or turned the link off.', busy: 'Too many tries. Wait a minute and try again.', net: 'We could not load it. Check your connection.', retry: 'Try again', swap: 'Swap', available: 'Available', reserved: 'Set aside', sold: 'Sold', by: 'Posted by {name}', ask: 'Interested? Reply to whoever sent you this link.', photo: 'Photo of the post', foot: 'Mercadito · SGN' }
    : { load: 'Cargando…', gone_t: 'Este enlace ya no está disponible', gone_b: 'Puede que la persona haya borrado la publicación o apagado el enlace.', busy: 'Fueron muchos intentos. Espera un minuto e inténtalo de nuevo.', net: 'No pudimos cargarla. Revisa tu conexión.', retry: 'Reintentar', swap: 'Cambio', available: 'Disponible', reserved: 'Apartado', sold: 'Vendido', by: 'Publicado por {name}', ask: '¿Te interesa? Contéstale a quien te mandó este enlace.', photo: 'Foto de la publicación', foot: 'Mercadito · SGN' };
document.documentElement.lang = en ? 'en' : 'es';
const box = document.getElementById('mv');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const show = (...nodes) => { box.textContent = ''; nodes.forEach((n) => n && box.appendChild(n)); };
function message(title, body, again) {
    let btn = null;
    if (again) { btn = el('button', 'mv-btn', T.retry); btn.type = 'button'; btn.addEventListener('click', load); }
    show(el('h1', 'mv-h', title), body ? el('p', 'mv-msg', body) : null, btn);
}
function paint(it) {
    const art = el('article', 'mv-card');
    if (it.photo && /^data:image\/jpeg;base64,/.test(it.photo)) { const img = el('img', 'mv-photo'); img.src = it.photo; img.alt = T.photo; art.appendChild(img); }
    const info = el('div', 'mv-info');
    const status = ['available', 'reserved', 'sold'].includes(it.status) ? it.status : 'available';
    info.appendChild(el('span', `mv-st mv-st-${status}`, T[status]));
    info.appendChild(el('h1', 'mv-h', it.name));
    const price = (Number(it.priceCents) || 0) / 100; const d = Number.isInteger(price) ? 0 : 2;
    info.appendChild(el('p', 'mv-price', it.swap ? T.swap : new Intl.NumberFormat(en ? 'en-US' : 'es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: d, maximumFractionDigits: d }).format(price)));
    if (it.descr) info.appendChild(el('p', 'mv-descr', it.descr));
    if (it.seller) info.appendChild(el('p', 'mv-by', T.by.replace('{name}', it.seller)));
    art.appendChild(info);
    document.title = `${it.name} · Mercadito`;
    show(art, status === 'sold' ? null : el('p', 'mv-ask', T.ask), el('p', 'mv-foot', T.foot));
}
let seq = 0;
async function load() {
    const mine = ++seq;
    const token = window.location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return message(T.gone_t, T.gone_b);
    show(el('p', 'mv-msg', T.load));
    let res; let data = null;
    try {
        res = await fetch('/api/public/mercadito/ver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
        data = await res.json();
    } catch { data = null; }
    if (mine !== seq) return undefined;
    if (res && res.status === 404) return message(T.gone_t, T.gone_b);
    if (res && res.status === 429) return message(T.busy, '', true);
    if (!res || !res.ok || !data) return message(T.net, '', true);
    return paint(data);
}
window.addEventListener('hashchange', load);
load();
})();
