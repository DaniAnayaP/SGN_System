// Lo que ve el CLIENTE de «Mis trabajos» (Umbral): solo SU visita. El token va después del «#» (no viaja en la dirección al servidor) y se manda en el cuerpo. Todo se pinta con textContent.
(function () {
'use strict';
const en = /^en/i.test(navigator.language || '');
const T = en
    ? { load: 'Loading…', gone: 'This link is no longer available.', gone2: 'Ask the person who sent it for a new one.', off: 'No connection. Try again.', retry: 'Try again', here: 'Still there', pause: 'On a short pause', left: 'Already left', stale: 'No leaving time yet', arr: 'Arrived', dep: 'Left', time: 'Time there', res: 'How it ended', done: 'Finished', return: 'Not finished: will come back', failed: 'Could not be done', note: 'Note', next: 'next day', who: 'Visit by {name}', whoNone: 'Visit report', live: 'This updates by itself.', foot: 'The times are marked by that person from their phone: it is not GPS tracking. It is not an invoice or a charge.', manual: 'The leaving time was written afterwards.', manualIn: 'The arrival time was written afterwards.', manualBoth: 'The times were written afterwards.', h: 'h', min: 'min' }
    : { load: 'Cargando…', gone: 'Este enlace ya no está disponible.', gone2: 'Pídele uno nuevo a quien te lo mandó.', off: 'Sin conexión. Vuelve a intentar.', retry: 'Reintentar', here: 'Sigue en el lugar', pause: 'En una pausa', left: 'Ya se fue', stale: 'Todavía sin hora de salida', arr: 'Llegó', dep: 'Salió', time: 'Tiempo en el lugar', res: 'Cómo quedó', done: 'Terminado', return: 'Falta: regresa otro día', failed: 'No se pudo', note: 'Nota', next: 'día siguiente', who: 'Visita de {name}', whoNone: 'Reporte de visita', live: 'Se actualiza solo.', foot: 'Las horas las marca esa persona desde su teléfono: no es seguimiento por GPS. No es factura ni cobro.', manual: 'La hora de salida se escribió después.', manualIn: 'La hora de llegada se escribió después.', manualBoth: 'Las horas se escribieron después.', h: 'h', min: 'min' };
document.documentElement.lang = en ? 'en' : 'es';
document.title = `${T.whoNone} · Umbral`;
const root = document.getElementById('vs');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const hm = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} ${T.h}${r ? ` ${r} ${T.min}` : ''}` : `${r} ${T.min}`; };
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(en ? 'en-US' : 'es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const row = (label, value) => { const r = el('div', 'vs-row'); r.append(el('span', 'vs-muted', label), el('b', '', value)); return r; };
let timer = 0;
let shown = null;
function message(title, sub, retry) {
    const card = el('section', 'vs-card');
    card.append(el('h1', '', title)); if (sub) card.append(el('p', 'vs-muted', sub));
    if (retry) { const b = el('button', 'vs-btn', T.retry); b.type = 'button'; b.addEventListener('click', load); card.append(b); }
    root.replaceChildren(el('p', 'vs-brand', 'Umbral'), card);
}
function paint(v) {
    const card = el('section', 'vs-card');
    const glyph = v.status === 'left' ? '✓' : v.status === 'pause' ? '❚❚' : v.status === 'stale' ? '?' : '●';
    const badge = el('p', `vs-status vs-${v.status}`); const g = el('span', '', glyph); g.setAttribute('aria-hidden', 'true'); badge.append(g, el('span', '', T[v.status]));
    card.append(badge, el('h1', '', v.name ? T.who.replace('{name}', v.name) : T.whoNone), el('p', 'vs-muted', day(v.date)));
    card.append(row(T.arr, v.inTime));
    if (v.status === 'left') card.append(row(T.dep, v.outNext ? `${v.outTime} (${T.next})` : v.outTime));
    if (v.status !== 'stale') card.append(row(T.time, hm(v.minutes)));
    if (v.result) card.append(row(T.res, T[v.result]));
    if (v.note) { const n = el('div', 'vs-note'); n.append(el('span', 'vs-muted', T.note), el('p', '', v.note)); card.append(n); }
    const hand = v.manualIn && v.manualOut ? T.manualBoth : v.manualIn ? T.manualIn : v.manualOut ? T.manual : '';
    if (hand) card.append(el('p', 'vs-muted vs-small', hand));
    if (v.status !== 'left') card.append(el('p', 'vs-muted vs-small', T.live));
    root.replaceChildren(el('p', 'vs-brand', 'Umbral'), card, el('p', 'vs-muted vs-small vs-foot', T.foot));
}
async function load() {
    clearTimeout(timer);
    const token = location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) { message(T.gone, T.gone2); return; }
    let res; let data;
    try { res = await fetch('/api/public/visita', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, lang: en ? 'en' : 'es' }), cache: 'no-store' }); data = await res.json(); }
    catch { if (!shown) message(T.off, '', true); else timer = setTimeout(load, 60000); return; }
    if (!res.ok) { if (res.status === 404) { shown = null; message(T.gone, T.gone2); } else if (!shown) message(T.off, '', true); else timer = setTimeout(load, 60000); return; }
    shown = data; paint(data);
    if (data.status !== 'left') timer = setTimeout(load, 60000);
}
window.addEventListener('hashchange', () => { shown = null; load(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
load();
})();
