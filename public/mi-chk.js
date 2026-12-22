// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CHECADOR (Daniel, 2026-12-22), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiChk, y mi-app.js lo arma con lo que necesita (sin él, la app sigue como siempre).
//   · Es el servicio del NEGOCIO de la persona: se usa cuando ya ligó su Umbral con su cuenta de empleado («De mi negocio» de Capacitación). El negocio lo ve en la Web (RH › Checador).
//   · Una tarjeta en Servicios solo sale si el servidor dice que el servicio está abierto Y la persona tiene una liga (sin parpadeo: apagado, ni se pinta).
//   · La pantalla es ChkMine.js (la misma de la Web y de la App 1); aquí solo se le dice cómo hablarle al servidor (/api/public/mi/chk/<liga>/…) y se pone la barra de abajo del servicio: Umbral · Checar · Mis checadas · Análisis · Tiempo.
//   · Ubicación: solo al checar y al abrir la pantalla DENTRO del turno abierto, con el permiso de la persona; nada en segundo plano. Sin señal, la checada se guarda en el celular con su hora real y se manda sola.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        chk_title: 'Checador', chk_card_h: 'Checador de tu negocio', chk_card_p: 'Tu negocio te deja checar desde aquí: entrada, descanso y salida.', chk_card_open: 'Abrir el Checador',
        chk_nav_umbral: 'Umbral', chk_nav_umbral_aria: 'Volver a Umbral, el menú inicial', chk_nav_punch: 'Checar', chk_nav_days: 'Mis checadas', chk_nav_stats: 'Análisis', chk_nav_time: 'Tiempo',
        chk_which: 'Tu negocio', chk_loading: 'Cargando…', chk_gone: 'Este servicio no está disponible ahora.',
        m_chk_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_chk_umbral_e: 'Terminas de checar y regresas a Inicio.',
        m_chk_tab: 'Cambia de sección del Checador: Checar, Mis checadas, Análisis o Tiempo.', m_chk_tab_e: 'Para pasar de checar a ver cuántas horas llevas.',
        m_chk_in: 'Registra tu entrada ahora. Si dejaste la ubicación activa, se guarda dónde estás en ese momento.', m_chk_in_e: 'Llegas, tocas «Entrada» y ves «Entrada registrada».',
        m_chk_out: 'Registra tu salida. La ubicación deja de guardarse.', m_chk_out_e: 'Terminas tu turno y tocas «Salida».',
        m_chk_break: 'Marca que sales a descanso (o que ya regresaste). Ese tiempo no cuenta como trabajado.', m_chk_break_e: 'Sales a comer: «Descanso»; al volver, «Regresé del descanso».',
        m_chk_undo: 'Si te equivocaste, deshace tu última checada durante los primeros 30 segundos.', m_chk_undo_e: 'Tocaste «Entrada» por error: «Deshacer» y listo.',
        m_chk_privacy: 'Te explica qué se guarda de tu ubicación y quién la ve.', m_chk_privacy_e: 'Antes de aceptar, lees que solo se guarda al checar.',
        m_chk_loc: 'Permite o quita el permiso de ubicación. Sin permiso sigues pudiendo checar, marcado «Sin ubicación».', m_chk_loc_e: 'Cambias de opinión y quitas el permiso: tu checada ya no guarda dónde estás.',
        m_chk_range: 'Cambia entre ver la semana o el mes.', m_chk_range_e: 'Para ver todo el mes de un vistazo.',
        m_chk_where: 'Te enseña en un dibujo dónde estuviste ese día (donde checaste). Es tu propia ruta.', m_chk_where_e: 'Revisas que checaste dentro del lugar.',
        m_chk_ttsend: 'Manda tu solicitud de tiempo libre a RH, a cambio de tu tiempo extra.', m_chk_ttsend_e: 'Pides el viernes con 2 h de tu saldo.',
        m_chk_ttcancel: 'Cancela una solicitud que todavía no contesta RH.', m_chk_ttcancel_e: 'Cambió tu plan: cancelas la solicitud.',
        m_chk_sheet: 'Un botón de esta ventana.', m_chk_sheet_e: 'Eliges y la ventana se cierra.',
        m_chk_link: 'Cambia de negocio (si tienes ligado más de uno).', m_chk_link_e: 'Trabajas en dos negocios: eliges con cuál checar.',
    },
    en: {
        chk_title: 'Time clock', chk_card_h: 'Time clock of your business', chk_card_p: 'Your business lets you clock from here: clock-in, break and clock-out.', chk_card_open: 'Open the time clock',
        chk_nav_umbral: 'Umbral', chk_nav_umbral_aria: 'Back to Umbral, the main menu', chk_nav_punch: 'Clock', chk_nav_days: 'My punches', chk_nav_stats: 'Analysis', chk_nav_time: 'Time',
        chk_which: 'Your business', chk_loading: 'Loading…', chk_gone: 'This service is not available right now.',
        m_chk_umbral: 'Goes back to Umbral, the main menu of the app.', m_chk_umbral_e: 'You finish clocking and return to Home.',
        m_chk_tab: 'Changes the section of the time clock: Clock, My punches, Analysis or Time.', m_chk_tab_e: 'To go from clocking to seeing how many hours you have.',
        m_chk_in: 'Records your clock-in now. If you allowed location, where you are at that moment is saved.', m_chk_in_e: 'You arrive, tap “Clock in” and see “Clock-in saved”.',
        m_chk_out: 'Records your clock-out. Location stops being saved.', m_chk_out_e: 'You finish your shift and tap “Clock out”.',
        m_chk_break: 'Marks that you go on break (or that you are back). That time does not count as worked.', m_chk_break_e: 'You go to eat: “Break”; when back, “I am back from break”.',
        m_chk_undo: 'If you made a mistake, undoes your last clock-in during the first 30 seconds.', m_chk_undo_e: 'You tapped “Clock in” by mistake: “Undo” and done.',
        m_chk_privacy: 'Explains what is saved of your location and who sees it.', m_chk_privacy_e: 'Before accepting, you read that it is only saved when you clock.',
        m_chk_loc: 'Allows or removes the location permission. Without it you can still clock, marked “No location”.', m_chk_loc_e: 'You change your mind and remove the permission: your clock-in no longer saves where you are.',
        m_chk_range: 'Switches between the week and the month.', m_chk_range_e: 'To see the whole month at a glance.',
        m_chk_where: 'Shows you in a drawing where you were that day (where you clocked). It is your own route.', m_chk_where_e: 'You check that you clocked inside the place.',
        m_chk_ttsend: 'Sends your time-off request to HR, in exchange for your overtime.', m_chk_ttsend_e: 'You ask for Friday with 2 h of your balance.',
        m_chk_ttcancel: 'Cancels a request HR has not answered yet.', m_chk_ttcancel_e: 'Your plan changed: you cancel the request.',
        m_chk_sheet: 'A button of this window.', m_chk_sheet_e: 'You choose and the window closes.',
        m_chk_link: 'Switches business (if you have more than one linked).', m_chk_link_e: 'You work at two businesses: you choose which one to clock with.',
    },
};
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const NAV = [['punch', 'chk_nav_punch', svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>')], ['days', 'chk_nav_days', svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')], ['stats', 'chk_nav_stats', svg('<path d="M5 20V10M12 20V4M19 20v-7"/>')], ['time', 'chk_nav_time', svg('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')]];

window.MiChk = function MiChk(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const C = { info: null, linkId: 0, ctl: null, loading: false };
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const visible = () => !!(C.info && C.info.on && C.info.links && C.info.links.length);
    const owns = (view) => view === 'checador';
    const logo = `<span class="mi-svc-logo" style="--svc:#1F6F78;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;
    const link = () => (C.info && C.info.links ? C.info.links.find((l) => l.id === C.linkId) || C.info.links[0] : null);

    async function load() {
        if (C.loading) return; C.loading = true;
        try { C.info = await H.api('GET', `/chk?lang=${H.lang()}`); } catch (e) { C.info = null; }
        C.loading = false;
    }
    function afterMe() { load().then(() => { if (S.tab === 'home' && !S.view && !S.modal) H.render(); else if (S.view === 'checador' && !visible()) H.render(); }); }
    function reset() { if (C.ctl) C.ctl.destroy(); C.ctl = null; C.info = null; C.linkId = 0; }
    function purgeLocal() { try { Object.keys(localStorage).filter((k) => k.startsWith('chk.')).forEach((k) => localStorage.removeItem(k)); } catch { /* sin acceso */ } reset(); }

    // La tarjeta en Servicios: solo con el servicio abierto y una liga
    function receiveCard() {
        if (!visible()) return '';
        return `<section class="mi-card chk-recv"><h2>${esc(T('chk_card_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('chk_card_p'))}</p><button type="button" class="mi-btn" data-act="chk-open">${esc(T('chk_card_open'))}</button></section>`;
    }
    function open() {
        if (!visible()) return;
        S.view = 'checador'; S.modal = null;
        if (!C.linkId || !C.info.links.some((l) => l.id === C.linkId)) C.linkId = C.info.links[0].id;
        if (C.ctl) C.ctl.destroy(); C.ctl = null; // se vuelve a armar con la liga de ahora
        H.render();
    }
    function leave() { S.view = ''; S.modal = null; if (C.ctl) C.ctl.destroy(); C.ctl = null; H.goUmbral(); }

    function view() {
        const l = link();
        if (!visible() || !l) return `<main class="mi-main chk-main"><p class="mi-muted" role="status">${esc(T('chk_gone'))}</p></main>`;
        const links = C.info.links;
        const chips = links.length > 1 ? `<div class="chk-links" role="group" aria-label="${esc(T('chk_which'))}">${links.map((x) => `<button type="button" class="mi-btn ${x.id === l.id ? '' : 'ghost '}small" data-act="chk-link" data-id="${esc(x.id)}">${esc(x.business)}</button>`).join('')}</div>` : '';
        return `<main class="mi-main chk-main"><h1>${esc(T('chk_title'))}</h1><p class="mi-muted" style="margin:0 0 .5rem">${esc(l.business)}</p>${chips}<div id="chk-host"></div></main>`;
    }
    function afterRender() {
        const host = document.getElementById('chk-host'); const l = link(); if (!host || !l || !window.ChkMine) return;
        if (!C.ctl) {
            const base = `/chk/${encodeURIComponent(l.id)}`;
            C.ctl = window.ChkMine.mount(host, {
                lang: () => H.lang(), scope: `${phoneKey()}.${l.id}`, ownNav: false, helpActs: true, toast: (m) => H.toast(m),
                api: async (method, sub, body) => {
                    try { const json = await H.api(method, `${base}${sub}`, body); return { status: 200, json }; } catch (e) { return { status: e && e.status ? e.status : 0, json: e || {}, net: !!(e && e.code === 'OFFLINE') }; }
                },
            });
        } else C.ctl.attach(host);
    }
    function nav() {
        const cur = C.ctl ? C.ctl.tab() : 'punch';
        const tabs = NAV.map(([id, key, icon]) => `<button type="button" class="mi-tab" data-act="chk-tab" data-tab="${id}"${cur === id ? ' aria-current="page"' : ''}><span class="mi-ti">${icon}</span><span>${esc(T(key))}</span></button>`).join('');
        return `<nav class="mi-nav chk-nav" aria-label="${esc(T('chk_title'))}"><div class="mi-nav-in n5"><button type="button" class="mi-tab mi-umb chk-umbral" data-act="chk-umbral" aria-label="${esc(T('chk_nav_umbral_aria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('chk_nav_umbral'))}</span></button>${tabs}</div></nav>`;
    }
    async function click(act, el) {
        if (act === 'chk-open') { if (!C.info) await load(); open(); return; }
        if (act === 'chk-umbral') { leave(); return; }
        if (act === 'chk-tab') { if (C.ctl) { await C.ctl.go(el.dataset.tab); H.render(); } return; }
        if (act === 'chk-link') { const id = el.dataset.id; if (String(C.linkId) !== String(id)) { C.linkId = id; if (C.ctl) C.ctl.destroy(); C.ctl = null; H.render(); } }
        // los demás chk-* (chk-in, chk-out, chk-break…) los atiende ChkMine por dentro; aquí solo existen para que el Modo ayuda los explique
    }
    return { visible, owns, logo, view, nav, click, afterMe, afterRender, reset, purgeLocal, receiveCard, open, leave, icon: ICON, pendingCount: () => 0 };
};
})();
