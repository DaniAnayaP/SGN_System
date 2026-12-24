// DÓNDE CHECÓ, en Umbral (Daniel, 2026-12-23: «colocar el mapa abajo… el apodo, ejemplo casa, trabajo; si no hay registro colocar la ubicación escrita; doy clic en el nombre y se filtra el mapa», «y mismo caso en checar» y en mis registros «por día, o varios días»).
// Junta las checadas en lugares, les pone nombre (sus «Mis lugares»; si no, la calle según OpenStreetMap) y dibuja el mapa. Lo usan «Mis checadas» (chk-home.js) y «Checar» (chk-today.js). No hace nada al cargarse: solo define `window.ChkSpots`.
// PRIVACIDAD: la calle se pide DESDE el teléfono con el punto redondeado (unos 11 m), sin nombre ni cuenta; se guarda en el teléfono (`chk.addr`) para no volver a preguntar y se borra al cerrar sesión.
(function () {
    'use strict';
    const ADDR_URL = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1'; // en UN solo lugar, para poder cambiar de proveedor
    const STORE = 'chk.addr'; const KEEP = 150;
    const NEAR_M = 60; // dos checadas a menos de esto son el mismo lugar
    const TOL_M = 30; // holgura del GPS para un lugar guardado (la misma del servidor)
    const NEW_RADIUS_M = 100;
    const PRESETS = ['n_home', 'n_work', 'n_school'];
    const TEXTS = {
        es: { title: 'Dónde checaste', titleToday: 'Dónde checaste hoy', all: 'Ver todos', hint: 'Toca un nombre para acercar el mapa.', looking: 'Buscando la calle…', noname: 'Lugar {n}', ask: 'Ponle nombre a este lugar', n_home: 'Casa', n_work: 'Trabajo', n_school: 'Escuela', other: 'Otro…', name: 'Nombre del lugar', save: 'Guardar', saved: 'Guardado: {n}', dup: 'Ya tienes un lugar con ese nombre.', max: 'Ya tienes el máximo de lugares. Puedes borrar uno en Mi perfil.', big: 'Abrir en grande', fail: 'No se pudo guardar. Intenta de nuevo.', note: 'Mapa y calles de OpenStreetMap: tu celular le manda el punto donde checaste, no tu nombre ni tu cuenta.', seen1: 'Aquí checaste 1 vez: {d}', seen: 'Aquí checaste {n} veces: {d}' },
        en: { title: 'Where you punched', titleToday: 'Where you punched today', all: 'Show all', hint: 'Tap a name to zoom the map.', looking: 'Looking up the street…', noname: 'Place {n}', ask: 'Name this place', n_home: 'Home', n_work: 'Work', n_school: 'School', other: 'Other…', name: 'Place name', save: 'Save', saved: 'Saved: {n}', dup: 'You already have a place with that name.', max: 'You already have the maximum number of places. You can delete one in My profile.', big: 'Open large', fail: 'It could not be saved. Try again.', note: 'Map and streets from OpenStreetMap: your phone sends it the point where you punched, not your name or account.', seen1: 'You punched here once: {d}', seen: 'You punched here {n} times: {d}' },
    };

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const meters = (a, b) => { const r = Math.PI / 180; const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r); const y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371000; };
    const geoOf = (p) => (p && p.geo && p.geo.lat !== null && Number.isFinite(Number(p.geo.lat)) && Number.isFinite(Number(p.geo.lng)) ? { lat: Number(p.geo.lat), lng: Number(p.geo.lng) } : null);
    const centerOf = (s) => ({ lat: s.points.reduce((a, p) => a + p.lat, 0) / s.points.length, lng: s.points.reduce((a, p) => a + p.lng, 0) / s.points.length });
    // «Av. Juárez 12, Centro»: calle y número (o el nombre del sitio, si ahí no hay calle), y la colonia o el pueblo
    function addressText(j) {
        const a = (j && j.address) || {};
        const road = a.road || a.pedestrian || a.footway || a.square || '';
        const street = road || (j && j.name) || a.amenity || a.leisure || a.tourism || '';
        const area = a.neighbourhood || a.suburb || a.quarter || a.village || a.town || a.city || '';
        const full = String((j && j.display_name) || '').split(',').map((x) => x.trim()).filter(Boolean);
        const text = street ? [`${street}${road && a.house_number ? ` ${a.house_number}` : ''}`, area].filter(Boolean).join(', ') : full.slice(0, 2).join(', ') || area;
        return String(text).trim().slice(0, 120);
    }
    // en el renglón va solo la calle (la dirección completa sale debajo del mapa al tocarla)
    const shortText = (t) => String(t).split(',')[0].replace(/^Calle /i, '').replace(/^Avenida /i, 'Av. ');
    // las checadas con ubicación, juntas por lugar y numeradas en el orden en que aparecen
    function group(punches, places) {
        const saved = (places || []).filter((p) => p.readable && Number.isFinite(p.lat) && Number.isFinite(p.lng));
        const list = []; const of = new Map();
        punches.forEach((p) => {
            const g = geoOf(p); if (!g) return;
            let own = null; let best = Infinity;
            saved.forEach((s) => { const d = meters(g, s); if (d <= s.radiusM + TOL_M && d < best) { best = d; own = s; } });
            let spot = own ? list.find((s) => s.id === own.id) : list.find((s) => !s.id && meters(g, s) <= NEAR_M);
            if (!spot) {
                spot = own ? { id: own.id, key: `p${own.id}`, name: own.name, lat: own.lat, lng: own.lng, radiusM: own.radiusM, points: [], days: [] } : { id: 0, key: `@${g.lat.toFixed(4)},${g.lng.toFixed(4)}`, name: '', lat: g.lat, lng: g.lng, radiusM: 0, points: [], days: [] };
                spot.n = list.length + 1; list.push(spot);
            }
            if (!spot.id && !spot.name && p.place && p.inside === true) spot.name = p.place; // el lugar del negocio o del grupo, si checó dentro
            if (p.day && !spot.days.includes(p.day)) spot.days.push(p.day);
            spot.points.push(g); of.set(p, spot);
        });
        return { list, of };
    }

    // lo que ven las pantallas; `rev` sube cada vez que se guarda un lugar
    // el nombre de un lugar para un archivo: su apodo, o la calle que ya se había buscado (aquí no se pregunta nada a nadie)
    const nameOf = (s, lang) => { if (!s) return ''; if (s.name) return s.name; try { const c = centerOf(s); const t = (JSON.parse(localStorage.getItem(STORE) || '{}') || {})[`${lang}:${c.lat.toFixed(4)},${c.lng.toFixed(4)}`]; return t ? shortText(t) : ''; } catch { return ''; } };
    const shared = { make, group, addressText, meters, TEXTS, nameOf, rev: 0 };

    // ctx: { api(method, path, body), lang(), toast(msg), paint(), fail(e, keep), saved(place), attrs(kind, value) }
    function make(ctx) {
        const T = (k, p) => String((TEXTS[ctx.lang() === 'en' ? 'en' : 'es'][k]) || k).replace(/\{(\w+)\}/g, (_, n) => (p && p[n] !== undefined ? p[n] : `{${n}}`));
        // por defecto los toques son de «Mis checadas»; «Checar» pasa los suyos
        const attrs = ctx.attrs || ((kind, value) => `data-act="chk-h-${kind}"${value === undefined ? '' : ` data-v="${esc(value)}"`}`);
        let sel = ''; let other = false; let draft = ''; let scope = ''; let busy = false; let scroll = false; let last = null; let full = false;
        let gen = 0; let cache = null; const failed = new Set(); const pending = new Set(); let queue = Promise.resolve(); let lastAt = 0;
        const read = () => { if (!cache) { try { cache = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { cache = {}; } } return cache; };
        const remember = (k, v) => { cache = null; const c = read(); c[k] = v; const keys = Object.keys(c); keys.slice(0, Math.max(0, keys.length - KEEP)).forEach((x) => delete c[x]); try { localStorage.setItem(STORE, JSON.stringify(c)); } catch { /* sin almacenamiento: vale para esta vez */ } };
        async function lookUp(ck, lat, lng, lang, at) {
            if (at !== gen) return;
            const wait = lastAt + 1100 - Date.now(); // su regla: una pregunta por segundo
            if (wait > 0) await new Promise((r) => setTimeout(r, wait));
            if (at !== gen) return;
            lastAt = Date.now(); let text = '';
            const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), 8000);
            try {
                const res = await fetch(`${ADDR_URL}&lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&accept-language=${lang}`, { referrerPolicy: 'origin', credentials: 'omit', signal: stop.signal });
                if (res.ok) text = addressText(await res.json());
            } catch { /* sin señal: queda sin nombre */ }
            clearTimeout(timer); pending.delete(ck);
            if (at !== gen) return;
            if (text) remember(ck, text); else failed.add(ck);
            ctx.paint();
        }
        // la calle: el texto, null mientras se busca, '' si no se pudo
        function address(s) {
            const lang = ctx.lang(); const c = centerOf(s); const ck = `${lang}:${c.lat.toFixed(4)},${c.lng.toFixed(4)}`;
            if (read()[ck]) return read()[ck];
            if (failed.has(ck)) return '';
            if (!pending.has(ck)) { pending.add(ck); const at = gen; queue = queue.then(() => lookUp(ck, c.lat, c.lng, lang, at)).catch(() => {}); }
            return null;
        }
        const label = (s) => { if (s.name) return s.name; const a = address(s); return a === null ? T('looking') : a || T('noname', { n: s.n }); };

        // antes de dibujar: sus lugares (otro día u otros días empiezan viendo todos)
        function begin(day, punches, places) {
            if (day !== scope) { scope = day; sel = ''; other = false; draft = ''; }
            last = group(punches, places); full = (places || []).length >= 20;
            if (sel && !last.list.some((s) => s.key === sel)) sel = '';
            return last;
        }
        // el nombre de la checada: tocarlo acerca el mapa de abajo
        function row(spots, p) {
            const s = spots.of.get(p); if (!s) return '';
            return `<button type="button" class="chkh-spot" ${attrs('spot', s.key)} aria-pressed="${sel === s.key}"><i aria-hidden="true">${s.n}</i><span>${esc(s.name ? s.name : shortText(label(s)))}</span></button>`;
        }
        function map(spots, focus) {
            const tileView = window.ChkMine && window.ChkMine.tileView; if (!tileView) return '';
            const W = 340; const H = 260; const lats = []; const lngs = [];
            (focus ? [focus] : spots.list).forEach((s) => {
                s.points.forEach((p) => { lats.push(p.lat); lngs.push(p.lng); });
                if (focus && s.radiusM) { const dy = s.radiusM / 110540; const dx = s.radiusM / (111320 * Math.cos((s.lat * Math.PI) / 180)); lats.push(s.lat - dy, s.lat + dy); lngs.push(s.lng - dx, s.lng + dx); }
            });
            const view = tileView(lats, lngs, W, H); let svg = '';
            if (focus && focus.radiusM) { const [x, y] = view.at(focus.lat, focus.lng); svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(focus.radiusM * view.pxPerM).toFixed(1)}" class="chkh-zone"/>`; }
            // el elegido se dibuja al final, para que quede encima
            [...spots.list].sort((a, b) => (a === focus) - (b === focus)).forEach((s) => {
                const c = centerOf(s); const [x, y] = view.at(c.lat, c.lng);
                svg += `<g class="chkh-pin${s === focus ? ' on' : ''}" ${attrs('spot', s.key)}><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s === focus ? 15 : 12}"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle">${s.n}</text></g>`;
            });
            const attr = (window.ChkMine.DICT[ctx.lang() === 'en' ? 'en' : 'es'] || {}).whereAttr || '© OpenStreetMap';
            return `<div class="chk-map-box">${view.imgs}<svg class="chk-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('title'))}">${svg}</svg><a class="chk-map-attr" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">${esc(attr)}</a></div>`;
        }
        // ponerle nombre al lugar elegido (queda en «Mis lugares»)
        function naming(s, places) {
            if (s.id) return '';
            if (full) return `<p class="chk-muted chk-small">${esc(T('max'))}</p>`;
            const used = new Set((places || []).map((p) => String(p.name).toLowerCase()));
            const chips = PRESETS.map((k) => T(k)).filter((n) => !used.has(n.toLowerCase())).map((n) => `<button type="button" class="chkh-chip" ${attrs('name', n)}${busy ? ' disabled' : ''}>${esc(n)}</button>`).join('');
            const input = other ? `<div class="chkh-wh-other"><input id="chkh-newname" type="text" maxlength="60" autocomplete="off" value="${esc(draft)}" placeholder="${esc(T('name'))}" aria-label="${esc(T('name'))}"><button type="button" class="mi-btn small" ${attrs('save')}${busy ? ' disabled' : ''}>${esc(T('save'))}</button></div>` : '';
            return `<div class="chkh-wh-name"><span>${esc(T('ask'))}</span><div>${chips}<button type="button" class="chkh-chip" ${attrs('other')} aria-expanded="${other}">${esc(T('other'))}</button></div>${input}</div>`;
        }
        // o: { today: true } cambia el título; { when(days) } dice en qué días estuvo ahí (al ver varios)
        function card(spots, places, o = {}) {
            if (!spots.list.length) return '';
            const focus = spots.list.find((s) => s.key === sel) || null; const c = focus && centerOf(focus);
            const all = focus && spots.list.length > 1 ? `<button type="button" class="chk-link" ${attrs('all')}>${esc(T('all'))}</button>` : '';
            const seen = focus && o.when ? `<p class="chk-muted chk-small">${esc(T(focus.points.length === 1 ? 'seen1' : 'seen', { n: focus.points.length, d: o.when(focus.days) }))}</p>` : '';
            const info = focus
                ? `<div class="chkh-wh-sel"><span><i aria-hidden="true">${focus.n}</i><b>${esc(label(focus))}</b></span><a href="https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lng}#map=18/${c.lat}/${c.lng}" target="_blank" rel="noopener noreferrer">${esc(T('big'))} ↗</a></div>${seen}${naming(focus, places)}`
                : `<p class="chk-muted">${esc(T('hint'))}</p>`;
            return `<div class="chkh-where"><div class="chkh-wh-top"><h4>${esc(T(o.today ? 'titleToday' : 'title'))}</h4>${all}</div>${map(spots, focus)}${info}<p class="chk-muted chk-small">${esc(T('note'))}</p></div>`;
        }
        async function save(name) {
            const s = last && last.list.find((x) => x.key === sel); const n = String(name || '').trim();
            if (!s || !n || busy) return;
            busy = true; const c = centerOf(s);
            try {
                const out = await ctx.api('POST', '/chkp/places', { name: n, radiusM: NEW_RADIUS_M, lat: c.lat, lng: c.lng, lang: ctx.lang() });
                other = false; draft = '';
                if (out && out.place) { sel = `p${out.place.id}`; ctx.saved(out.place); shared.rev += 1; }
                ctx.toast(T('saved', { n }));
            } catch (e) {
                if (e && e.code === 'UNAUTHENTICATED') { busy = false; ctx.fail(e, true); return; }
                ctx.toast(T(e && e.code === 'CHKP_PLACE_DUP' ? 'dup' : e && e.code === 'CHKP_PLACE_LIMIT' ? 'max' : 'fail'));
            }
            busy = false; ctx.paint();
        }
        // kind: 'spot' | 'all' | 'name' | 'other' | 'save'
        async function click(kind, el) {
            if (kind === 'spot') { sel = sel === el.dataset.v ? '' : el.dataset.v; other = false; draft = ''; scroll = !!sel; ctx.paint(); return; }
            if (kind === 'all') { sel = ''; other = false; draft = ''; ctx.paint(); return; }
            if (kind === 'other') { other = !other; ctx.paint(); return; }
            if (kind === 'name') { await save(el.dataset.v); return; }
            if (kind === 'save') await save((document.getElementById('chkh-newname') || {}).value);
        }
        // después de dibujar: la casilla del nombre y, si tocó un nombre, bajar al mapa
        function after() {
            const input = document.getElementById('chkh-newname');
            if (input && !input.dataset.on) {
                input.dataset.on = '1';
                input.addEventListener('input', () => { draft = input.value; });
                input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(input.value); } });
                input.focus({ preventScroll: true });
            }
            if (scroll) { scroll = false; const box = document.querySelector('.chkh-where'); if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        }
        // al cerrar sesión: nada de lugares ni calles se queda en el teléfono
        function reset() { gen += 1; sel = ''; other = false; draft = ''; scope = ''; busy = false; scroll = false; last = null; cache = null; failed.clear(); pending.clear(); try { localStorage.removeItem(STORE); } catch { /* sin acceso */ } }
        return { begin, row, card, click, after, reset };
    }
    if (typeof window !== 'undefined') window.ChkSpots = shared;
    if (typeof module !== 'undefined' && module.exports) module.exports = shared;
})();
