// ---------------------------------------------------------------------------
// «Mi cartera» (App 2 «Umbral») · PRIVACIDAD de un vistazo (Daniel, 2026-12-28; maqueta «Privacidad y Actualizaciones»): Cuenta › Privacidad. De lo más importante a lo menos:
//   · «Así te ve un negocio»: la ficha con lo que de verdad recibe (nombre real y celular; la foto solo con tu permiso) y el permiso de la foto, que cambia la ficha al momento.
//   · «Quién te ve»: los negocios que agregaste, como iconos o lista; al tocar uno sale qué ve y «Quitar de mi cuenta» (pide confirmar, como siempre).
//   · «Tus permisos»: recomendarte cosas, ubicación al checar, quién ve tu estado en Conecta y tus datos. Nada nuevo se guarda: cada uno es el mismo permiso que ya existía en su pantalla.
// Este archivo NO hace nada al cargarse: solo define window.MiPrivacy y mi-app.js lo arma con lo que necesita. Todo texto del servidor o de la persona se escapa con esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        pv_sees_h: 'Así te ve un negocio', pv_c_name: 'Nombre', pv_c_phone: 'Celular', pv_c_photo: 'Foto', pv_c_nothing: 'Nada más',
        pv_photo_l: 'Mi foto', pv_hidden: 'Oculta', pv_allowed: 'Permitida', pv_photo_note: 'Hoy ningún negocio la muestra todavía; guardas tu permiso.', pv_photo_none: 'Primero pon tu foto.', pv_photo_add: 'Poner mi foto',
        pv_who_h: 'Quién te ve · {n}', pv_who_sub: 'Los negocios que agregaste.', pv_who_none: 'Todavía ningún negocio te ve.', pv_add: 'Agregar', pv_as_list: 'Ver como lista', pv_as_grid: 'Ver como iconos',
        pv_perm_h: 'Tus permisos', pv_reco: 'Recomendarme cosas', pv_reco_sub: 'Con lo que pones en «Sobre mí»',
        pv_loc: 'Ubicación al checar', pv_loc_on: 'Mi Checador: permitida', pv_loc_off: 'Mi Checador: no permitida', pv_loc_q: 'Ver tu permiso',
        pv_conn: 'Tu estado en Conecta', pv_conn_people: 'Lo ven: mis personas', pv_conn_nobody: 'No lo ve nadie', pv_conn_q: 'Quién lo ve', pv_conn_h: 'Quién ve tu estado',
        pv_conn_opt_people: 'Mis personas', pv_conn_opt_nobody: 'Nadie', pv_conn_note: 'Los negocios nunca ven tu estado.',
        pv_data: 'Mis datos', pv_data_sub: 'Descargar o borrar', pv_biz_sees: 'Ve de ti', pv_quit: 'Quitar de mi cuenta', pv_quit_note: 'El negocio conserva tus citas y tus datos.', pv_close: 'Cerrar', pv_saved: 'Listo, guardado',
    },
    en: {
        pv_sees_h: 'How a business sees you', pv_c_name: 'Name', pv_c_phone: 'Mobile', pv_c_photo: 'Photo', pv_c_nothing: 'Nothing else',
        pv_photo_l: 'My photo', pv_hidden: 'Hidden', pv_allowed: 'Allowed', pv_photo_note: 'No business shows it yet; you are saving your permission.', pv_photo_none: 'Add your photo first.', pv_photo_add: 'Add my photo',
        pv_who_h: 'Who sees you · {n}', pv_who_sub: 'The businesses you added.', pv_who_none: 'No business sees you yet.', pv_add: 'Add', pv_as_list: 'See as a list', pv_as_grid: 'See as icons',
        pv_perm_h: 'Your permissions', pv_reco: 'Recommend things to me', pv_reco_sub: 'From what you put in “About me”',
        pv_loc: 'Location when clocking', pv_loc_on: 'My time clock: allowed', pv_loc_off: 'My time clock: not allowed', pv_loc_q: 'See your permission',
        pv_conn: 'Your Connect status', pv_conn_people: 'Seen by: my people', pv_conn_nobody: 'Nobody sees it', pv_conn_q: 'Who sees it', pv_conn_h: 'Who sees your status',
        pv_conn_opt_people: 'My people', pv_conn_opt_nobody: 'Nobody', pv_conn_note: 'Businesses never see your status.',
        pv_data: 'My data', pv_data_sub: 'Download or delete', pv_biz_sees: 'Sees about you', pv_quit: 'Remove from my account', pv_quit_note: 'The business keeps your appointments and your data.', pv_close: 'Close', pv_saved: 'Done, saved',
    },
};
const svg = (inner, s) => `<svg viewBox="0 0 24 24" width="${s || 20}" height="${s || 20}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const PATH = {
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', plus: '<path d="M12 5v14M5 12h14"/>', go: '<path d="m9 6 6 6-6 6"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>', star: '<path d="m12 4 2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.8l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z"/>',
    pin: '<path d="M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    data: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
};
const VIEW_KEY = 'pvView';

window.MiPrivacy = function MiPrivacy(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const tt = (k, p) => { let s = T(k); Object.entries(p || {}).forEach(([a, b]) => { s = s.split(`{${a}}`).join(String(b)); }); return s; };
    const fresh = () => ({ pres: null, presBusy: false, saving: false });
    let P = fresh();
    const inView = () => S.tab === 'me' && S.view === 'me-privacy';
    const links = () => (S.me && S.me.links) || [];
    const person = () => (S.me && S.me.person) || {};
    const phone = () => { const p = person(); return p.phone ? H.phoneShow(p.phone) : '—'; };
    const isList = () => H.store.get(VIEW_KEY, 'grid') === 'list';

    // Quién ve tu estado en Conecta: se pregunta al entrar (sin eso no se afirma nada)
    async function loadPresence() {
        if (P.presBusy) return;
        P.presBusy = true;
        try { const out = await H.api('GET', '/connect/presence'); P.pres = out.presence || null; } catch (e) { P.pres = null; if (H.fail(e, true)) return; }
        P.presBusy = false;
        if (inView()) H.render();
    }
    function enter() { P = fresh(); if (H.connOn()) loadPresence(); }
    const reset = () => { P = fresh(); };

    // ---- la pantalla ----
    function ficha() {
        const p = person(); const allowed = !!p.photoVisibleToBusiness && p.hasPhoto; const photo = allowed ? H.photo() : '';
        const chip = (icon, text, yes) => `<span${yes ? ' class="yes"' : ''}>${svg(PATH[icon], 13)}${esc(text)}</span>`;
        const opt = (v, text, on) => `<button type="button" data-act="pv-photo" data-v="${v}" aria-pressed="${on ? 'true' : 'false'}"${p.hasPhoto ? '' : ' disabled'}>${esc(text)}</button>`;
        return `<section class="mi-card mi-pv"><h2>${esc(T('pv_sees_h'))}</h2>
            <div class="mi-pv-ficha"><span class="mi-pv-av">${photo ? `<img src="${esc(photo)}" alt="">` : esc(H.initial())}${allowed ? '' : `<u>${svg(PATH.lock, 11)}</u>`}</span><span><b>${esc(p.name)}</b><small>${esc(phone())}</small></span></div>
            <p class="mi-pv-chips">${chip('check', T('pv_c_name'), true)}${chip('check', T('pv_c_phone'), true)}${allowed ? chip('check', T('pv_c_photo'), true) : ''}${chip('x', T('pv_c_nothing'), false)}</p>
            <span class="mi-label" id="mi-pv-photo-l">${esc(T('pv_photo_l'))}</span>
            <div class="mi-pv-seg" role="group" aria-labelledby="mi-pv-photo-l">${opt('0', T('pv_hidden'), !p.photoVisibleToBusiness)}${opt('1', T('pv_allowed'), !!p.photoVisibleToBusiness)}</div>
            ${p.hasPhoto ? `<p class="mi-muted mi-pv-note">${esc(T('pv_photo_note'))}</p>` : `<p class="mi-muted mi-pv-note">${esc(T('pv_photo_none'))} <button type="button" class="mi-pv-link" data-act="pv-photo-add">${esc(T('pv_photo_add'))}</button></p>`}</section>`;
    }
    function who() {
        const all = links(); const list = isList(); const to = T(list ? 'pv_as_grid' : 'pv_as_list');
        const head = `<div class="mi-pv-head"><h2>${esc(tt('pv_who_h', { n: all.length }))}</h2>${all.length ? `<button type="button" class="mi-pv-swi" data-act="pv-view" aria-label="${esc(to)}" title="${esc(to)}">${svg(list ? PATH.grid : PATH.list)}</button>` : ''}</div>`;
        let body;
        if (!all.length) body = `<p class="mi-muted mi-pv-note">${esc(T('pv_who_none'))}</p><button type="button" class="mi-btn ghost mi-pv-one" data-act="pv-add">${svg(PATH.plus, 16)} ${esc(T('pv_add'))}</button>`;
        else if (list) {
            body = `<p class="mi-muted mi-pv-sub">${esc(T('pv_who_sub'))}</p><div class="mi-pv-rows">${all.map((l) => `<button type="button" class="mi-pv-row" data-act="pv-biz" data-id="${l.id}">${H.svcLogo(l)}<span><b>${esc(l.name)}</b></span><em aria-hidden="true">${svg(PATH.go, 16)}</em></button>`).join('')}
                <button type="button" class="mi-pv-row add" data-act="pv-add"><i aria-hidden="true">${svg(PATH.plus, 18)}</i><span><b>${esc(T('pv_add'))}</b></span><em aria-hidden="true">${svg(PATH.go, 16)}</em></button></div>`;
        } else {
            body = `<p class="mi-muted mi-pv-sub">${esc(T('pv_who_sub'))}</p><div class="mi-pv-grid">${all.map((l) => `<button type="button" class="mi-pv-cell" data-act="pv-biz" data-id="${l.id}">${H.svcLogo(l)}<span>${esc(l.name)}</span></button>`).join('')}
                <button type="button" class="mi-pv-cell add" data-act="pv-add"><i aria-hidden="true">${svg(PATH.plus)}</i><span>${esc(T('pv_add'))}</span></button></div>`;
        }
        return `<section class="mi-card mi-pv">${head}${body}</section>`;
    }
    function row(act, icon, title, sub) {
        return `<button type="button" class="mi-pv-row" data-act="${act}"><i aria-hidden="true">${svg(PATH[icon], 18)}</i><span><b>${esc(title)}</b><small>${esc(sub)}</small></span><em aria-hidden="true">${svg(PATH.go, 16)}</em></button>`;
    }
    function perms() {
        let out = '';
        const about = S.me && S.me.about;
        if (about && H.hasAbout()) out += `<label class="mi-pv-row sw"><i aria-hidden="true">${svg(PATH.star, 18)}</i><span><b>${esc(T('pv_reco'))}</b><small>${esc(T('pv_reco_sub'))}</small></span><input type="checkbox" role="switch" data-act="pv-reco" ${about.optIn ? 'checked' : ''}></label>`;
        if (H.locOn()) { const on = H.locState(); out += row('pv-loc', 'pin', T('pv_loc'), T(on === true ? 'pv_loc_on' : on === false ? 'pv_loc_off' : 'pv_loc_q')); }
        if (H.connOn()) out += row('pv-conn', 'chat', T('pv_conn'), T(!P.pres ? 'pv_conn_q' : P.pres.visibleTo === 'nobody' ? 'pv_conn_nobody' : 'pv_conn_people'));
        out += row('pv-data', 'data', T('pv_data'), T('pv_data_sub'));
        return `<section class="mi-card mi-pv"><h2>${esc(T('pv_perm_h'))}</h2><div class="mi-pv-rows">${out}</div></section>`;
    }
    const view = () => H.meScreen(ficha() + who() + perms());

    // ---- las hojas ----
    const sheet = (label, inner) => `<div class="mi-modal-bg mi-act-bg" role="presentation"><button type="button" class="mi-act-scrim" data-act="modal-close" aria-label="${esc(T('pv_close'))}"></button><div class="mi-modal mi-act-sheet mi-pv-sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="mi-act-grab" aria-hidden="true"></div>${inner}</div></div>`;
    const headSheet = (title, logo) => `<div class="mi-actf-head"><h2 class="mi-pv-bh">${logo || ''}<span>${esc(title)}</span></h2><button type="button" class="mi-actf-close" data-act="modal-close" aria-label="${esc(T('pv_close'))}">${svg(PATH.x, 18)}</button></div>`;
    function modal(m) {
        if (m.type === 'pv-biz') {
            const l = links().find((x) => String(x.id) === String(m.id)); if (!l) return '';
            const p = person(); const allowed = !!p.photoVisibleToBusiness && p.hasPhoto;
            return sheet(l.name, `${headSheet(l.name, H.svcLogo(l))}<span class="mi-label">${esc(T('pv_biz_sees'))}</span>
                <div class="mi-sum"><div><span>${esc(T('pv_c_name'))}</span><b>${esc(p.name)}</b></div><div><span>${esc(T('pv_c_phone'))}</span><b>${esc(phone())}</b></div><div><span>${esc(T('pv_c_photo'))}</span><b>${esc(T(allowed ? 'pv_allowed' : 'pv_hidden'))}</b></div></div>
                ${allowed ? `<p class="mi-muted mi-pv-note">${esc(T('pv_photo_note'))}</p>` : ''}
                <button type="button" class="mi-btn danger mi-pv-one" data-act="pv-quit" data-id="${l.id}">${esc(T('pv_quit'))}</button><p class="mi-muted mi-pv-note">${esc(T('pv_quit_note'))}</p>`);
        }
        if (m.type === 'pv-conn') {
            const cur = P.pres ? P.pres.visibleTo : '';
            const opt = (v) => `<button type="button" data-act="pv-conn-v" data-v="${v}" aria-pressed="${cur === v ? 'true' : 'false'}"${P.pres && !P.saving ? '' : ' disabled'}>${esc(T(`pv_conn_opt_${v}`))}</button>`;
            return sheet(T('pv_conn_h'), `${headSheet(T('pv_conn_h'))}<div class="mi-pv-seg" role="group" aria-label="${esc(T('pv_conn_h'))}">${opt('people')}${opt('nobody')}</div><p class="mi-muted mi-pv-note">${esc(T('pv_conn_note'))}</p>`);
        }
        return '';
    }

    // ---- lo que se toca ----
    async function saveReco(on) {
        const about = S.me && S.me.about; if (!about) return;
        const before = about.optIn; about.optIn = on;
        try {
            const out = await H.api('PUT', '/about', { recoOptIn: on });
            if (S.me && out.summary) S.me.about = out.summary;
            H.toast(T(on ? 'pf_reco_on_done' : 'pf_reco_off_done'));
        } catch (e) { about.optIn = before; if (H.fail(e, true)) return; H.toast(H.errText(e)); }
        H.render();
    }
    async function saveVisible(v) {
        if (!P.pres || P.saving || P.pres.visibleTo === v) return;
        const before = P.pres;
        const body = { state: before.state, visibleTo: v, ...(before.state === 'dnd' && before.until ? { until: before.until } : {}) };
        P.saving = true; P.pres = { ...before, visibleTo: v }; H.render();
        try { const out = await H.api('PUT', '/connect/presence', body); P.pres = (out && out.presence) || P.pres; P.saving = false; H.toast(T('pv_saved')); }
        catch (e) { P.pres = before; P.saving = false; if (H.fail(e, true)) return; H.toast(H.errText(e)); }
        H.render();
    }
    async function click(act, el) {
        switch (act) {
            case 'pv-view': H.store.set(VIEW_KEY, isList() ? 'grid' : 'list'); H.render(); break;
            case 'pv-photo': {
                const on = el.dataset.v === '1';
                if (!!person().photoVisibleToBusiness === on) break;
                if (await H.saveProfile({ photoVisibleToBusiness: on })) H.toast(T('pv_saved'));
                break;
            }
            case 'pv-photo-add': H.openPhoto(); break;
            case 'pv-biz': S.modal = { type: 'pv-biz', id: el.dataset.id }; H.render(); break;
            case 'pv-quit': { const l = links().find((x) => String(x.id) === el.dataset.id); S.modal = { type: 'remove', id: el.dataset.id, name: l ? l.name : '' }; H.render(); break; }
            case 'pv-add': H.addBiz(); break;
            case 'pv-reco': await saveReco(!!el.checked); break;
            case 'pv-loc': H.openLoc(); break;
            case 'pv-conn': S.modal = { type: 'pv-conn' }; H.render(); if (!P.pres) loadPresence(); break;
            case 'pv-conn-v': await saveVisible(el.dataset.v === 'nobody' ? 'nobody' : 'people'); break;
            default: break;
        }
    }
    return { view, modal, click, enter, reset, openData: () => H.openData() };
};
})();
