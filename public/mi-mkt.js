// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · MERCADITO, pieza 2 (Daniel, 2026-12-23), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiMkt, y mi-app.js lo arma con lo que
// necesita. Las rutas están en endMercaditoRoutes.js (/api/public/mi/mkt/*).
//   · «Mis publicaciones»: la lista (foto, nombre, precio o «Cambio» y estado) y UN botón principal, «Publicar». Lo publicado lo ve SOLO su dueño.
//   · Cada publicación: foto, estado (Disponible · Apartado · Vendido), «Mandar», Editar y Borrar.
//   · «Mandar»: un enlace privado de ESA publicación (mercadito.html#…), que se comparte o se copia, y se puede apagar.
//   · No hay listado de otras personas, ni comprar, ni pagos, ni chat: SGN nunca mueve dinero.
//   · La foto se reduce aquí, en el aparato, antes de mandarla (el servidor la revisa y la vuelve a escribir).
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        mk_navUmbral: 'Umbral', mk_navUmbralAria: 'Volver al menú de Umbral', mk_navList: 'Mis publicaciones',
        mk_h: 'Mis publicaciones', mk_sub: 'Solo tú las ves. Para enseñar una, ábrela y toca «Mandar».', mk_new: 'Publicar',
        mk_empty_t: 'Aún no publicas nada', mk_empty_b: 'Toma una foto de algo que ya no uses, ponle nombre y precio (o «Cambio») y toca «Publicar».',
        mk_loading: 'Cargando…', mk_load_err: 'No pudimos cargar tus publicaciones.', mk_retry: 'Reintentar', mk_back: 'Mis publicaciones', mk_cancel: 'Cancelar',
        mk_swap: 'Cambio', mk_st_available: 'Disponible', mk_st_reserved: 'Apartado', mk_st_sold: 'Vendido', mk_state: '¿Cómo va?', mk_linked: 'Con enlace',
        mk_send: 'Mandar', mk_edit: 'Editar', mk_del: 'Borrar',
        mk_f_new: 'Publicar', mk_f_edit: 'Editar publicación', mk_photo_add: 'Poner una foto', mk_photo_change: 'Cambiar foto', mk_photo_rm: 'Quitar foto', mk_photo_busy: 'Preparando la foto…', mk_photo_alt: 'Foto de la publicación',
        mk_name: 'Nombre', mk_name_ph: 'Ej. Bicicleta de niño', mk_descr: 'Descripción (si quieres)', mk_descr_ph: 'Ej. Poco uso, rodada 16',
        mk_how: '¿Cómo la das?', mk_how_price: 'Con precio', mk_how_swap: 'Cambio', mk_price: 'Precio en pesos', mk_swap_hint: 'En la publicación dirá «Cambio».',
        mk_publish: 'Publicar', mk_save: 'Guardar', mk_published: 'Publicada. Ya puedes mandarla.', mk_saved: 'Guardada.', mk_deleted: 'Se borró la publicación.',
        mk_del_h: '¿Borrar «{name}»?', mk_del_b: 'Se borra la publicación y su enlace deja de funcionar. No se puede deshacer.',
        mk_send_h: 'Mandar «{name}»', mk_send_b: 'Quien abra este enlace ve la foto, el nombre, la descripción, el precio y tu nombre de pila. Nada más.', mk_send_wait: 'Creando el enlace…',
        mk_link: 'Enlace privado', mk_share: 'Compartir', mk_copy: 'Copiar enlace', mk_copied: 'Enlace copiado: pégalo donde quieras.', mk_copy_manual: 'Mantén presionado el enlace para copiarlo.',
        mk_off: 'Apagar el enlace', mk_off_done: 'Enlace apagado: quien lo tenga ya no la ve.', mk_close: 'Cerrar',
        mk_data_link: 'Descargar o borrar mis datos', mk_data_title: 'Mis datos de Mercadito', mk_data_hint: 'Tus publicaciones y sus fotos. Puedes descargar la lista o borrarlo todo.', mk_data_off: 'Aunque el servicio esté cerrado, tus datos siguen contigo. Puedes descargarlos o borrarlos.',
        mk_dl: 'Descargar mis datos', mk_dl_done: 'Descarga lista.', mk_del_data: 'Borrar mis datos', mk_del_data_ask: 'Se borran todas tus publicaciones, sus fotos y sus enlaces. No se puede deshacer. Escribe tu PIN para confirmar.',
        mk_pin: 'PIN', mk_del_data_done: 'Listo: se borraron tus publicaciones.',
        mk_e_NAME: 'Ponle un nombre (hasta 60 letras).', mk_e_DESCR: 'La descripción es muy larga (hasta 300 letras).', mk_e_PRICE: 'Escribe un precio mayor que cero o elige «Cambio».', mk_e_STATUS: 'Ese estado no existe.',
        mk_e_PHOTO: 'No se pudo usar esa foto. Prueba con otra.', mk_e_FORBIDDEN_ITEM: 'Eso no se puede publicar en Mercadito.', mk_e_LIMIT: 'Llegaste al máximo de publicaciones. Borra alguna para publicar otra.',
        mk_e_NOT_FOUND: 'Esta publicación ya no está.', mk_e_MKT_OFF: 'Mercadito no está disponible por ahora.',
    },
    en: {
        mk_navUmbral: 'Umbral', mk_navUmbralAria: 'Back to the Umbral menu', mk_navList: 'My posts',
        mk_h: 'My posts', mk_sub: 'Only you see them. To show one, open it and tap “Send”.', mk_new: 'Post',
        mk_empty_t: 'You have not posted anything yet', mk_empty_b: 'Take a photo of something you no longer use, give it a name and a price (or “Swap”) and tap “Post”.',
        mk_loading: 'Loading…', mk_load_err: 'We could not load your posts.', mk_retry: 'Try again', mk_back: 'My posts', mk_cancel: 'Cancel',
        mk_swap: 'Swap', mk_st_available: 'Available', mk_st_reserved: 'Set aside', mk_st_sold: 'Sold', mk_state: 'How is it going?', mk_linked: 'Has a link',
        mk_send: 'Send', mk_edit: 'Edit', mk_del: 'Delete',
        mk_f_new: 'Post', mk_f_edit: 'Edit post', mk_photo_add: 'Add a photo', mk_photo_change: 'Change photo', mk_photo_rm: 'Remove photo', mk_photo_busy: 'Preparing the photo…', mk_photo_alt: 'Photo of the post',
        mk_name: 'Name', mk_name_ph: 'E.g. Kids’ bicycle', mk_descr: 'Description (optional)', mk_descr_ph: 'E.g. Barely used, 16 inch',
        mk_how: 'How are you offering it?', mk_how_price: 'With a price', mk_how_swap: 'Swap', mk_price: 'Price in pesos', mk_swap_hint: 'The post will say “Swap”.',
        mk_publish: 'Post', mk_save: 'Save', mk_published: 'Posted. You can send it now.', mk_saved: 'Saved.', mk_deleted: 'The post was deleted.',
        mk_del_h: 'Delete “{name}”?', mk_del_b: 'The post is deleted and its link stops working. It cannot be undone.',
        mk_send_h: 'Send “{name}”', mk_send_b: 'Whoever opens this link sees the photo, the name, the description, the price and your first name. Nothing else.', mk_send_wait: 'Creating the link…',
        mk_link: 'Private link', mk_share: 'Share', mk_copy: 'Copy link', mk_copied: 'Link copied: paste it wherever you want.', mk_copy_manual: 'Press and hold the link to copy it.',
        mk_off: 'Turn off the link', mk_off_done: 'Link turned off: whoever has it can no longer see it.', mk_close: 'Close',
        mk_data_link: 'Download or delete my data', mk_data_title: 'My Mercadito data', mk_data_hint: 'Your posts and their photos. You can download the list or delete everything.', mk_data_off: 'Even if the service is closed, your data stays with you. You can download or delete it.',
        mk_dl: 'Download my data', mk_dl_done: 'Download ready.', mk_del_data: 'Delete my data', mk_del_data_ask: 'This deletes all your posts, their photos and their links. It cannot be undone. Type your PIN to confirm.',
        mk_pin: 'PIN', mk_del_data_done: 'Done: your posts were deleted.',
        mk_e_NAME: 'Give it a name (up to 60 letters).', mk_e_DESCR: 'The description is too long (up to 300 letters).', mk_e_PRICE: 'Type a price above zero or pick “Swap”.', mk_e_STATUS: 'That state does not exist.',
        mk_e_PHOTO: 'That photo could not be used. Try another one.', mk_e_FORBIDDEN_ITEM: 'That cannot be posted in Mercadito.', mk_e_LIMIT: 'You reached the maximum of posts. Delete one to post another.',
        mk_e_NOT_FOUND: 'This post is no longer there.', mk_e_MKT_OFF: 'Mercadito is not available right now.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_LIST = svg('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_CAMERA = svg('<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>');
const ICON_CHEV = svg('<path d="m9 6 6 6-6 6"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_SEND = svg('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
const ICON_COPY = svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>');
const ICON_EDIT = svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>');
const ICON_TRASH = svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>');
const STATUS_ICON = { available: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), reserved: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'), sold: svg('<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 8h.01"/>') };
const STATUSES = ['available', 'reserved', 'sold'];
const SIDE = 1100; // el lado mayor de la foto que se manda

window.MiMkt = function MiMkt(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const visible = () => !!(S.me && S.me.mkt && S.me.mkt.visible);
    const owns = (view) => view === 'mercadito';
    const fresh = () => ({ screen: 'list', items: null, max: 30, error: '', busy: false, loading: false, cur: 0, full: {}, form: null, seq: 0 });
    let K = fresh();
    const live = () => S.view === 'mercadito' && !S.modal;
    const repaint = () => { if (live()) H.render(); };
    const say = (e) => { const k = `mk_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    // true = ya se atendió (la sesión terminó, o el servicio se cerró y la pantalla vuelve sola a Inicio)
    const bad = (e) => { if (e && e.code === 'MKT_OFF') { H.toast(T('mk_e_MKT_OFF')); H.reloadMe(); return true; } return H.fail(e, true); };
    const money = (cents) => { const n = (Number(cents) || 0) / 100; const d = Number.isInteger(n) ? 0 : 2; return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN', minimumFractionDigits: d, maximumFractionDigits: d }).format(n); };
    const priceText = (it) => (it.swap ? T('mk_swap') : money(it.priceCents));
    const item = (id) => (K.items || []).find((x) => x.id === id) || null;
    const linkOf = (token) => `${window.location.origin}/mercadito.html#${token}`;

    // ---- leer ----
    async function load() {
        const seq = ++K.seq; K.loading = true; K.error = '';
        try {
            const out = await H.api('GET', '/mkt/items');
            if (seq !== K.seq) return;
            K.items = out.items || []; K.max = out.max || 30;
        } catch (e) { if (seq !== K.seq) return; if (bad(e)) { K.loading = false; return; } K.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('mk_load_err'); }
        K.loading = false; repaint();
    }
    async function loadPhoto(id) {
        if (K.full[id] !== undefined) return;
        K.full[id] = '';
        try { const out = await H.api('GET', `/mkt/items/${id}/photo`); K.full[id] = out.photo || ''; } catch (e) { delete K.full[id]; bad(e); return; }
        if (K.screen === 'item' && K.cur === id) repaint();
    }

    // ---- las pantallas ----
    const chip = (status) => `<span class="mk-st mk-st-${status}">${STATUS_ICON[status]}<span>${esc(T(`mk_st_${status}`))}</span></span>`;
    const thumb = (it) => (it.photo ? `<img src="${esc(it.photo)}" alt="">` : ICON_CAMERA);
    const backLink = (label, act) => `<button type="button" class="mk-backlink" data-act="${act}">${ICON_BACK}<span>${esc(label)}</span></button>`;
    function listView() {
        let body;
        if (!K.items) body = K.error ? `<p class="mi-empty">${esc(K.error)}</p><button type="button" class="mi-btn ghost block" data-act="mk-retry">${esc(T('mk_retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('mk_loading'))}"></div></div>`;
        else if (!K.items.length) body = `<div class="mk-empty"><span class="mk-empty-i" aria-hidden="true">${ICON_CAMERA}</span><b>${esc(T('mk_empty_t'))}</b><span>${esc(T('mk_empty_b'))}</span></div>`;
        else {
            body = `<div class="mk-list">${K.items.map((it) => `<button type="button" class="mk-row${it.status === 'sold' ? ' mk-row-sold' : ''}" data-act="mk-item" data-id="${it.id}"><span class="mk-th" aria-hidden="true">${thumb(it)}</span><span class="mk-rt"><b>${esc(it.name)}</b><span class="mk-price">${esc(priceText(it))}</span><span class="mk-tags">${chip(it.status)}${it.token ? `<span class="mk-tag">${esc(T('mk_linked'))}</span>` : ''}</span></span><span class="mk-go" aria-hidden="true">${ICON_CHEV}</span></button>`).join('')}</div>`;
        }
        return `<h1>${esc(T('mk_h'))}</h1><p class="mi-muted mk-sub">${esc(T('mk_sub'))}</p>${window.MiReports ? window.MiReports.button('mercadito') : ''}<button type="button" class="mi-btn block mk-cta" data-act="mk-new">${ICON_PLUS}<span>${esc(T('mk_new'))}</span></button>${body}${S.me && S.me.mkt && S.me.mkt.hasData ? `<button type="button" class="mk-linkbtn" data-act="me-open" data-view="me-data">${esc(T('mk_data_link'))}</button>` : ''}`;
    }
    function itemView() {
        const it = item(K.cur);
        if (!it) { K.screen = 'list'; return listView(); }
        if (it.photo) loadPhoto(it.id);
        const src = K.full[it.id] || it.photo;
        const states = `<div class="mk-field"><p class="mk-label" id="mi-mk-stl">${esc(T('mk_state'))}</p><div class="mk-seg" role="group" aria-labelledby="mi-mk-stl">${STATUSES.map((v) => `<button type="button" class="mk-segb mk-segb-${v}" data-act="mk-status" data-v="${v}" aria-pressed="${it.status === v}"${K.busy ? ' disabled' : ''}>${STATUS_ICON[v]}<span>${esc(T(`mk_st_${v}`))}</span></button>`).join('')}</div></div>`;
        return `${backLink(T('mk_back'), 'mk-list')}<article class="mk-art">${src ? `<img class="mk-big" src="${esc(src)}" alt="${esc(T('mk_photo_alt'))}">` : `<div class="mk-big mk-nophoto" aria-hidden="true">${ICON_CAMERA}</div>`}
            <h1>${esc(it.name)}</h1><p class="mk-bigprice">${esc(priceText(it))}</p>${it.descr ? `<p class="mk-descr">${esc(it.descr)}</p>` : ''}</article>${states}
            <button type="button" class="mi-btn block mk-cta" data-act="mk-send">${ICON_SEND}<span>${esc(T('mk_send'))}</span></button>
            <div class="mk-two"><button type="button" class="mi-btn ghost" data-act="mk-edit">${ICON_EDIT}<span>${esc(T('mk_edit'))}</span></button><button type="button" class="mi-btn danger" data-act="mk-del">${ICON_TRASH}<span>${esc(T('mk_del'))}</span></button></div>`;
    }
    const newForm = (it) => (it
        ? { id: it.id, name: it.name, descr: it.descr, swap: it.swap, price: it.swap ? '' : (it.priceCents % 100 ? (it.priceCents / 100).toFixed(2) : String(it.priceCents / 100)), image: undefined, preview: K.full[it.id] || it.photo, preparing: false, error: '' }
        : { id: 0, name: '', descr: '', swap: false, price: '', image: undefined, preview: '', preparing: false, error: '' });
    function formView() {
        const f = K.form;
        const seg = (v, label, on) => `<button type="button" class="mk-segb" data-act="mk-mode" data-v="${v}" aria-pressed="${on}"><span>${esc(label)}</span></button>`;
        return `${backLink(T('mk_cancel'), 'mk-form-back')}<h1>${esc(T(f.id ? 'mk_f_edit' : 'mk_f_new'))}</h1>
            <form id="mi-mk-form" class="mk-form" novalidate>
                <label class="mk-photo${f.preview ? ' has' : ''}"><input type="file" id="mi-mk-file" class="mi-sr" accept="image/*" data-act="mk-photo" aria-label="${esc(T(f.preview ? 'mk_photo_change' : 'mk_photo_add'))}">${f.preparing ? `<span>${esc(T('mk_photo_busy'))}</span>` : f.preview ? `<img src="${esc(f.preview)}" alt="${esc(T('mk_photo_alt'))}"><span class="mk-photo-change">${ICON_CAMERA}${esc(T('mk_photo_change'))}</span>` : `${ICON_CAMERA}<span>${esc(T('mk_photo_add'))}</span>`}</label>
                ${f.preview && !f.preparing ? `<button type="button" class="mk-linkbtn" data-act="mk-photo-rm">${esc(T('mk_photo_rm'))}</button>` : ''}
                <div class="mi-field"><label for="mi-mk-name">${esc(T('mk_name'))}</label><input id="mi-mk-name" type="text" maxlength="60" autocomplete="off" placeholder="${esc(T('mk_name_ph'))}" value="${esc(f.name)}"></div>
                <div class="mi-field"><label for="mi-mk-descr">${esc(T('mk_descr'))}</label><textarea id="mi-mk-descr" maxlength="300" rows="3" placeholder="${esc(T('mk_descr_ph'))}">${esc(f.descr)}</textarea></div>
                <div class="mk-field"><p class="mk-label" id="mi-mk-how">${esc(T('mk_how'))}</p><div class="mk-seg mk-seg2" role="group" aria-labelledby="mi-mk-how">${seg('price', T('mk_how_price'), !f.swap)}${seg('swap', T('mk_how_swap'), f.swap)}</div></div>
                ${f.swap ? `<p class="mi-muted mk-sub">${esc(T('mk_swap_hint'))}</p>` : `<div class="mi-field"><label for="mi-mk-price">${esc(T('mk_price'))}</label><input id="mi-mk-price" type="text" inputmode="decimal" maxlength="14" autocomplete="off" placeholder="0" value="${esc(f.price)}"></div>`}
                <p class="mi-err" id="mi-mk-err" role="alert"${f.error ? '' : ' hidden'}>${esc(f.error)}</p>
                <button type="submit" class="mi-btn block mk-cta" data-act="mk-save"${K.busy || f.preparing ? ' disabled' : ''}>${esc(T(f.id ? 'mk_save' : 'mk_publish'))}</button>
            </form>`;
    }
    function view() {
        if (K.items === null && !K.loading && !K.error) load(); // entró sin pasar por open() (tras reiniciar el estado)
        const body = K.screen === 'form' && K.form ? formView() : K.screen === 'item' ? itemView() : listView();
        return `<main class="mi-main mk">${body}</main>`;
    }
    function nav() {
        return `<nav class="mi-nav mk-nav" aria-label="Mercadito"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb" data-act="mk-umbral" aria-label="${esc(T('mk_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('mk_navUmbral'))}</span></button><button type="button" class="mi-tab" data-act="mk-list"${K.screen === 'list' ? ' aria-current="page"' : ''}>${ICON_LIST}<span>${esc(T('mk_navList'))}</span></button></div></nav>`;
    }

    // «Mis datos de Mercadito»: solo si hay publicaciones, aunque el servicio esté apagado
    function dataCard() {
        const c = S.me && S.me.mkt;
        if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-mk-mydata"><h2>${esc(T('mk_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible ? T('mk_data_hint') : T('mk_data_off'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="mk-download">${esc(T('mk_dl'))}</button><button type="button" class="mi-btn danger block" data-act="mk-data-ask">${esc(T('mk_del_data'))}</button></section>`;
    }

    // ---- ventanas: mandar, borrar una publicación y borrar mis datos ----
    function modal(m) {
        if (m.type === 'mk-send') {
            const it = item(m.id); if (!it) return '';
            const url = it.token ? linkOf(it.token) : '';
            const canShare = typeof navigator.share === 'function';
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mk-sheet" role="dialog" aria-modal="true" aria-labelledby="mi-mk-sh"><h2 id="mi-mk-sh">${esc(T('mk_send_h', { name: it.name }))}</h2><p class="mi-muted" style="margin:0">${esc(T('mk_send_b'))}</p>
                ${url ? `<div class="mi-field"><label for="mi-mk-link">${esc(T('mk_link'))}</label><input id="mi-mk-link" type="text" readonly value="${esc(url)}"></div>
                ${canShare ? `<button type="button" class="mi-btn block mk-cta" data-act="mk-share">${ICON_SEND}<span>${esc(T('mk_share'))}</span></button>` : ''}
                <button type="button" class="mi-btn block${canShare ? ' ghost' : ' mk-cta'}" data-act="mk-copy">${ICON_COPY}<span>${esc(T('mk_copy'))}</span></button>
                <button type="button" class="mk-linkbtn mk-off" data-act="mk-off">${esc(T('mk_off'))}</button>` : m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : `<p class="mi-muted" role="status">${esc(T('mk_send_wait'))}</p>`}
                <button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('mk_close'))}</button></div></div>`;
        }
        if (m.type === 'mk-del') {
            const it = item(m.id); if (!it) return '';
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-labelledby="mi-mk-dh"><h2 id="mi-mk-dh">${esc(T('mk_del_h', { name: it.name }))}</h2><p class="mi-muted" style="margin:0">${esc(T('mk_del_b'))}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('mk_cancel'))}</button><button type="button" class="mi-btn danger" data-act="mk-del-do">${esc(T('mk_del'))}</button></div></div></div>`;
        }
        if (m.type === 'mk-data') {
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-mk-data-form" role="dialog" aria-modal="true"><h2>${esc(T('mk_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('mk_del_data_ask'))}</p>
                <div class="mi-field"><label for="mi-mk-data-pin">${esc(T('mk_pin'))}</label><input id="mi-mk-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-mk-data-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('mk_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('mk_del'))}</button></div></form></div>`;
        }
        return '';
    }
    function focus() { const m = S.modal; if (m && m.type === 'mk-data') { const el = document.getElementById('mi-mk-data-pin'); if (el) el.focus(); } }

    // ---- acciones ----
    async function openSend(id) {
        const it = item(id); if (!it) return;
        const m = { type: 'mk-send', id, error: '' }; S.modal = m; H.render();
        if (it.token) return;
        try { const out = await H.api('POST', `/mkt/items/${id}/share`, {}); it.token = out.token; }
        catch (e) { if (bad(e)) return; m.error = say(e); }
        if (S.modal === m) H.render();
    }
    async function copyLink() {
        const el = document.getElementById('mi-mk-link'); if (!el) return;
        try { await navigator.clipboard.writeText(el.value); H.toast(T('mk_copied')); return; } catch { /* sin permiso de portapapeles: se intenta a la antigua */ }
        el.focus(); el.select(); el.setSelectionRange(0, el.value.length);
        let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
        H.toast(T(ok ? 'mk_copied' : 'mk_copy_manual'));
    }
    async function shareLink() {
        const m = S.modal; const it = m && item(m.id); if (!it || !it.token) return;
        try { await navigator.share({ title: it.name, text: `${it.name} · ${priceText(it)}`, url: linkOf(it.token) }); }
        catch (e) { if (e && e.name !== 'AbortError') copyLink(); }
    }
    async function linkOff() {
        const m = S.modal; const it = m && item(m.id); if (!it) return;
        try { await H.api('DELETE', `/mkt/items/${it.id}/share`); it.token = ''; S.modal = null; H.render(); H.toast(T('mk_off_done')); }
        catch (e) { if (bad(e)) return; H.toast(say(e)); }
    }
    async function setStatus(status) {
        const it = item(K.cur); if (!it || it.status === status || K.busy) return;
        K.busy = true;
        try { const out = await H.api('PUT', `/mkt/items/${it.id}`, { status }); Object.assign(it, out.item); }
        catch (e) { if (!bad(e)) H.toast(say(e)); }
        K.busy = false; repaint();
    }
    async function removeItem() {
        const m = S.modal; if (!m || K.busy) return;
        K.busy = true;
        try {
            await H.api('DELETE', `/mkt/items/${m.id}`);
            K.items = (K.items || []).filter((x) => x.id !== m.id); delete K.full[m.id];
            S.modal = null; K.screen = 'list'; K.busy = false; H.render(); H.toast(T('mk_deleted')); H.reloadMe();
        } catch (e) { K.busy = false; if (bad(e)) return; S.modal = null; H.render(); H.toast(say(e)); load(); }
    }
    // La foto se reduce aquí (el lado mayor a 1100 px, en JPEG): así pesa poco y no lleva los datos del teléfono
    async function shrink(file) {
        const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(file); });
        const img = await new Promise((ok, no) => { const el = new Image(); el.onload = () => ok(el); el.onerror = no; el.src = url; });
        const scale = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.82);
    }
    async function pickPhoto(file) {
        const f = K.form; if (!f || !file) return;
        f.preparing = true; f.error = ''; H.render();
        try { const data = await shrink(file); if (K.form !== f) return; f.image = data; f.preview = data; }
        catch { if (K.form !== f) return; f.error = T('mk_e_PHOTO'); }
        f.preparing = false; repaint();
    }
    // «150», «1,500» o «99.50» → centavos; otra cosa → null
    function cents(text) {
        const t = String(text || '').replace(/[$\s,]/g, '');
        return /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
    }
    function formError(text) { const f = K.form; f.error = text; const el = document.getElementById('mi-mk-err'); if (el) { el.textContent = text; el.hidden = !text; if (text) el.scrollIntoView({ block: 'center' }); } }
    async function save() {
        const f = K.form; if (!f || K.busy || f.preparing) return;
        const name = f.name.trim(); const price = f.swap ? null : cents(f.price);
        if (!name) return formError(T('mk_e_NAME'));
        if (!f.swap && !(price > 0)) return formError(T('mk_e_PRICE'));
        const body = { name, descr: f.descr.trim(), swap: f.swap, priceCents: price };
        if (f.image !== undefined) body.image = f.image;
        K.busy = true; formError('');
        const go = document.querySelector('#mi-mk-form [type="submit"]'); if (go) go.disabled = true;
        try {
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/mkt/items/${f.id}` : '/mkt/items', body);
            const list = K.items || [];
            K.items = f.id ? list.map((x) => (x.id === f.id ? out.item : x)) : [out.item, ...list];
            delete K.full[out.item.id];
            K.form = null; K.cur = out.item.id; K.screen = 'item'; K.busy = false; H.render(); window.scrollTo(0, 0);
            H.toast(T(f.id ? 'mk_saved' : 'mk_published'));
            H.reloadMe();
        } catch (e) { K.busy = false; if (go) go.disabled = false; if (bad(e)) return; formError(say(e)); }
        return undefined;
    }
    async function download() {
        try {
            const res = await H.rawGet(`/mkt/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-mercadito.txt' : 'mi-mercadito.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('mk_dl_done'));
        } catch (e) { if (!bad(e)) H.toast(say(e)); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-mk-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/mkt/data', { pin: document.getElementById('mi-mk-data-pin').value });
            const inside = S.view === 'mercadito';
            S.modal = null; reset();
            H.toast(T('mk_del_data_done'));
            if (inside) open(); else H.render();
            H.reloadMe();
        } catch (e) { if (bad(e)) return; errEl.textContent = say(e); errEl.hidden = false; }
    }

    // ---- entrar, salir y moverse ----
    function reset() { const seq = K.seq + 1; K = fresh(); K.seq = seq; }
    function show(screen) { K.screen = screen; H.render(); window.scrollTo(0, 0); }
    function open() {
        S.view = 'mercadito'; S.modal = null; K.screen = 'list'; K.form = null;
        if (!K.loading) load();
        H.render(); window.scrollTo(0, 0);
    }
    async function click(act, el) {
        if (act === 'mkt-open') { if (visible()) open(); return; }
        if (act === 'mk-download') { download(); return; }
        if (act === 'mk-data-ask') { S.modal = { type: 'mk-data' }; H.render(); return; }
        if (act === 'mk-umbral') { H.goUmbral(); return; }
        if (act === 'mk-list') { K.form = null; show('list'); return; }
        if (act === 'mk-retry') { K.error = ''; load(); H.render(); return; }
        if (act === 'mk-new') { K.form = newForm(null); show('form'); return; }
        if (act === 'mk-item') { K.cur = Number(el.dataset.id); show('item'); return; }
        if (act === 'mk-edit') { const it = item(K.cur); if (it) { K.form = newForm(it); show('form'); } return; }
        if (act === 'mk-form-back') { const to = K.form && K.form.id ? 'item' : 'list'; K.form = null; show(to); return; }
        if (act === 'mk-photo-rm') { K.form.image = null; K.form.preview = ''; H.render(); return; }
        if (act === 'mk-mode') { K.form.swap = el.dataset.v === 'swap'; K.form.error = ''; H.render(); return; }
        if (act === 'mk-status') { setStatus(el.dataset.v); return; }
        if (act === 'mk-send') { openSend(K.cur); return; }
        if (act === 'mk-share') { shareLink(); return; }
        if (act === 'mk-copy') { copyLink(); return; }
        if (act === 'mk-off') { linkOff(); return; }
        if (act === 'mk-del') { S.modal = { type: 'mk-del', id: K.cur }; H.render(); return; }
        if (act === 'mk-del-do') removeItem();
    }
    function submit(form) { if (form.id === 'mi-mk-form') save(); else if (form.id === 'mi-mk-data-form') submitData(); }
    // lo escrito se guarda al vuelo: así volver a pintar (la foto, «Cambio») no lo borra
    function input(event) {
        const t = event.target; const f = K.form;
        if (!f || !t || !/^mi-mk-(name|descr|price)$/.test(t.id)) return false;
        f[t.id.slice(6)] = t.value;
        if (f.error) formError('');
        return true;
    }
    function change(event) {
        const t = event.target;
        if (!t || t.id !== 'mi-mk-file') return false;
        pickPhoto(t.files && t.files[0]);
        return true;
    }

    return { visible, owns, open, view, nav, modal, focus, click, submit, input, change, dataCard, reset, purgeLocal: () => {} };
};
})();
