// ---------------------------------------------------------------------------
// CHECADOR PERSONAL (Daniel, 2026-12-22: «un checador personal y un checador de un empleador»): lo que SOLO tiene el Checador de la persona en Umbral (App 2, /mi), encima de la pantalla «Mi checador» que ya usan la Web, la App 1 y Umbral (ChkMine.js).
// Este archivo NO hace nada al cargarse: solo define window.ChkPersonal; mi-chk.js lo arma y se lo da a ChkMine.mount como `ext` (+ `texts` y `tabs`). Sin él, la pantalla del negocio sigue exactamente igual.
//   · «Checar»: lo mismo (entrada, descanso, salida, deshacer, sin señal) pero con SU jornada: «Hoy · tu jornada: 8 h», lo que lleva de tiempo extra, y el aviso si dejó un turno abierto más de 16 horas.
//     Con chk-today.js cargado (Umbral) la pestaña «Checar» de la PERSONA se dibuja distinto: el estado del día en grande, el anillo de su jornada, UN botón principal, la línea de tiempo de hoy y lo de la ubicación plegado (ver chk-today.js). La de quien checa en un grupo de EQUIPO usa la misma, con el horario del grupo. Sin él sale como siempre.
//   · «Análisis» y «Mis checadas» ya NO salen de aquí: son una sola pantalla para los cuatro registros (chk-home.js). Aquí queda lo que se CAPTURA (Daniel, 2026-12-23: «Operación - donde se ingresa todo lo manual»).
//   · «Mi jornada»: cuántas horas trabaja cada día (con un atajo «8 h de lunes a viernes») y sus opciones, con un solo «Guardar». «Mis lugares» (opcionales, para saber si checó dentro o fuera; el punto se guarda cifrado y solo ella lo ve)
//     es otra pantalla de Mi perfil: make({ section: 'places' }). Las dos viven en Mi perfil (Daniel, 2026-12-23: lo que se llena una sola vez).
//   · Pasos 2 y 4 (2026-12-22): con chk-fixes.js cargado (Umbral, nunca en el equipo) «Checar» gana «Corregir una checada» y la pregunta «¿Sigues trabajando?», y «Mi jornada», «Opcionales · todo apagado».
// Todo lo que viene del servidor pasa por esc(). Nadie más ve nada de esto: ni el negocio ni el equipo de SGN. No es una nómina ni sustituye a un contrato.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        tabPunch: 'Checar', tabDays: 'Mis checadas', tabStats: 'Análisis', tabTime: 'Mi jornada',
        closedTitle: 'Tu Checador personal no está disponible ahora', closedText: 'Puede que tu mes de prueba haya terminado o que SGN lo tenga cerrado por ahora. Revisa la tarjeta del Checador en Servicios.',
        consentText: 'Para saber si checas dentro de uno de tus lugares, tu celular puede decir dónde estás en dos momentos: cuando checas y cuando abres «Checar» durante tu turno.',
        consentNever: 'Fuera de tu turno nunca se guarda tu ubicación. SGN no guarda tu cara ni tu huella, no se te toman fotos y no se te sigue con el celular bloqueado. Nadie más la ve: ni tu negocio ni SGN. Solo tú.',
        privacy: 'Tu ubicación se guarda al checar y también cuando abres el Checador con tu turno abierto. Fuera de tu turno, nunca. Nadie más la ve.',
        privacyBody: 'La ubicación solo se guarda al checar Entrada, Salida o Descanso y cuando abres la app dentro de tu turno abierto. Va cifrada y solo tú puedes verla: ni tu negocio ni SGN. Puedes quitar el permiso cuando quieras: seguirás pudiendo checar, marcado «Sin ubicación».',
        gpsHint: 'Si tu celular no da la ubicación, igual se guarda tu checada como «Sin ubicación».',
        inside: 'Dentro de tu lugar', outside: 'Fuera de tus lugares', fuera: 'Fuera de tus lugares', placeIn: 'dentro de tu lugar', placeOut: 'fuera de tus lugares', noDays: 'Todavía no hay checadas en este periodo.',
        whereEmpty: 'Ese día no hay ubicaciones guardadas.', wherePlace: 'Tu lugar', meters: '{m} m de tu lugar', statWorked: 'Trabajado', statExtra: 'Tiempo extra',
        pLegal: 'Es tu cuenta personal: no es una nómina ni sustituye a tu contrato.',
        pNoJorTitle: 'Pon tu jornada', pNoJorText: 'Dinos cuántas horas trabajas cada día y te decimos cuándo haces tiempo extra.', pNoJorBtn: 'Poner mi jornada',
        pToday: 'Hoy · tu jornada: {t}', pRest: 'Hoy es tu día de descanso', pRestText: 'Lo que trabajes hoy cuenta como tiempo extra.', pExtraToday: 'Llevas {t} de tiempo extra hoy',
        pForgot: 'Tu turno anterior se quedó abierto más de 16 horas, así que no cuenta. Empieza uno nuevo con «Entrada».',
        pJorTitle: 'Mi jornada', pJorText: 'Cuántas horas trabajas cada día. Lo que pases de esas horas cuenta como tiempo extra.', pJorQuick: 'Atajo', pJorHours: 'Horas por día', pJorDays: 'Días', pJorApply: 'Aplicar',
        pDaysMF: 'Lunes a viernes', pDaysMS: 'Lunes a sábado', pDaysAll: 'Todos los días', pRestWord: 'Descanso', pJorSave: 'Guardar', pJorSaved: 'Tu jornada quedó guardada.', pJorWeek: 'Tu semana: {t} en {n} día(s)',
        pDay0: 'Lunes', pDay1: 'Martes', pDay2: 'Miércoles', pDay3: 'Jueves', pDay4: 'Viernes', pDay5: 'Sábado', pDay6: 'Domingo',
        pPlText: 'Tus lugares frecuentes. El Checador los usa para saber si checaste dentro o fuera, y su dirección sirve para tus pedidos a domicilio. Es opcional.', pPlAddr: 'Dirección para entregas (opcional)', pPlAddrAdd: 'Agregar dirección', pPlAddrEdit: 'Cambiar dirección', pPlAddrSave: 'Guardar dirección', pPlAddrCancel: 'Cancelar', pPlAddrSaved: 'Dirección guardada.', pPlNone: 'Todavía no tienes lugares.', pPlName: 'Nombre del lugar', pPlRadius: 'Qué tan cerca cuenta como «dentro»', pPlAdd: 'Guardar con mi ubicación actual',
        pPlNote: 'Tu celular te pedirá permiso. El lugar se guarda cifrado y solo tú lo ves; si pides a domicilio, ese negocio ve la dirección.', pPlSaved: 'Lugar guardado.', pPlNoGeo: 'No pudimos saber dónde estás. Revisa el permiso de ubicación de tu celular.', pPlRemove: 'Quitar', pPlRemoved: 'Lugar quitado.',
        pPlAsk: '¿Quitar «{name}»?', pPlYes: 'Sí, quitar', pPlNo: 'No', pPlMax: 'Ya tienes 20 lugares. Quita uno para agregar otro.', pPlM: '{m} m',
    },
    en: {
        tabPunch: 'Clock', tabDays: 'My punches', tabStats: 'Analysis', tabTime: 'My schedule',
        closedTitle: 'Your personal time clock is not available now', closedText: 'Your trial month may have ended or SGN may have it closed for now. Check the time clock card in Services.',
        consentText: 'To know whether you clock inside one of your places, your phone can tell where you are at two moments: when you clock and when you open the time clock during your shift.',
        consentNever: 'Outside your shift your location is never saved. SGN does not keep your face or fingerprint, no photos are taken and you are not followed with a locked phone. Nobody else sees it: not your business and not SGN. Only you.',
        privacy: 'Your location is saved when you clock and also when you open the time clock during your open shift. Outside your shift, never. Nobody else sees it.',
        privacyBody: 'Location is saved only when you clock in, out or take a break, and when you open the app during your open shift. It is stored encrypted and only you can see it: not your business and not SGN. You can remove the permission any time: you can still clock, marked “No location”.',
        gpsHint: 'If your phone does not give the location, your punch is still saved as “No location”.',
        inside: 'Inside your place', outside: 'Outside your places', fuera: 'Outside your places', placeIn: 'inside your place', placeOut: 'outside your places', noDays: 'There are no punches in this period yet.',
        whereEmpty: 'There are no saved locations that day.', wherePlace: 'Your place', meters: '{m} m from your place', statWorked: 'Worked', statExtra: 'Overtime',
        pLegal: 'This is your personal account: it is not a payroll and does not replace your contract.',
        pNoJorTitle: 'Set your schedule', pNoJorText: 'Tell us how many hours you work each day and we tell you when you work overtime.', pNoJorBtn: 'Set my schedule',
        pToday: 'Today · your schedule: {t}', pRest: 'Today is your rest day', pRestText: 'What you work today counts as overtime.', pExtraToday: 'You have {t} of overtime today',
        pForgot: 'Your previous shift stayed open for more than 16 hours, so it does not count. Start a new one with “Clock in”.',
        pJorTitle: 'My schedule', pJorText: 'How many hours you work each day. What goes over those hours counts as overtime.', pJorQuick: 'Shortcut', pJorHours: 'Hours per day', pJorDays: 'Days', pJorApply: 'Apply',
        pDaysMF: 'Monday to Friday', pDaysMS: 'Monday to Saturday', pDaysAll: 'Every day', pRestWord: 'Rest', pJorSave: 'Save', pJorSaved: 'Your schedule was saved.', pJorWeek: 'Your week: {t} in {n} day(s)',
        pDay0: 'Monday', pDay1: 'Tuesday', pDay2: 'Wednesday', pDay3: 'Thursday', pDay4: 'Friday', pDay5: 'Saturday', pDay6: 'Sunday',
        pPlText: 'Your frequent places. The Time clock uses them to know if you punched inside or outside, and their address works for your home delivery orders. It is optional.', pPlAddr: 'Delivery address (optional)', pPlAddrAdd: 'Add address', pPlAddrEdit: 'Change address', pPlAddrSave: 'Save address', pPlAddrCancel: 'Cancel', pPlAddrSaved: 'Address saved.', pPlNone: 'You do not have places yet.', pPlName: 'Name of the place', pPlRadius: 'How close counts as “inside”', pPlAdd: 'Save with my current location',
        pPlNote: 'Your phone will ask for permission. The place is stored encrypted and only you see it; if you order home delivery, that business sees the address.', pPlSaved: 'Place saved.', pPlNoGeo: 'We could not tell where you are. Check the location permission of your phone.', pPlRemove: 'Remove', pPlRemoved: 'Place removed.',
        pPlAsk: 'Remove “{name}”?', pPlYes: 'Yes, remove', pPlNo: 'No', pPlMax: 'You already have 20 places. Remove one to add another.', pPlM: '{m} m',
    },
};
// las palabras de «Checar» de chk-today.js (si cargó) se suman a las de aquí
if (typeof window !== 'undefined' && window.ChkToday && window.ChkToday.TEXTS) { Object.assign(TEXTS.es, window.ChkToday.TEXTS.es); Object.assign(TEXTS.en, window.ChkToday.TEXTS.en); }
// las de «Corregir» y «Mi jornada» de los pasos 2 y 4 (chk-fixes.js) también
if (typeof window !== 'undefined' && window.ChkFixes && window.ChkFixes.TEXTS) { Object.assign(TEXTS.es, window.ChkFixes.TEXTS.es); Object.assign(TEXTS.en, window.ChkFixes.TEXTS.en); }
const TABS = [['punch', 'tabPunch', 'punch'], ['days', 'tabDays', 'days'], ['stats', 'tabStats', 'stats'], ['time', 'tabTime', 'time']];
const MONDAY = (ymd) => { const d = new Date(`${ymd}T00:00:00Z`); const dow = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10); };
// la semana personal va de lunes a hoy y el mes del día 1 a hoy
const rangeOf = (range, today) => (range === 'week' ? MONDAY(today) : `${today.slice(0, 8)}01`);
const RADIUS = [50, 100, 200, 500, 1000];

// opts.team (Checador «MI EQUIPO», 2026-12-22): «Checar» contra el horario DEL GRUPO: sin «Pon tu jornada» y con su aviso legal (chk-team.js le pasa gname()). opts.backToLog: regresar a «Mis checadas» tras corregir.
function make(opts = {}) {
    const TEAM = !!opts.team; const LEGAL = TEAM ? 'tmLegal' : 'pLegal';
    const X = { places: null, confirmDel: 0, msg: null, busy: false };
    // «Checar» (la de la persona y la de quien checa en un grupo de equipo): la dibuja chk-today.js si cargó
    const TODAY = typeof window !== 'undefined' && window.ChkToday && typeof window.ChkToday.make === 'function' ? window.ChkToday.make({ scope: opts.scope, team: TEAM, gname: opts.gname, where: opts.where, canExtra: TEAM ? 'send' : !!window.ChkFixes }) : null; // en un grupo se PIDE (la hoja de ChkMine.js) y lo autoriza quien administra
    // correcciones y opciones de la PERSONA (pasos 2 y 4): las arma chk-fixes.js si cargó
    const FX = !TEAM && typeof window !== 'undefined' && window.ChkFixes && typeof window.ChkFixes.make === 'function' ? window.ChkFixes.make({ scope: opts.scope, backToLog: opts.backToLog }) : null;

    const owns = (tab) => tab === 'time' || (!!TODAY && tab === 'punch');
    async function load(tab, c) {
        if (tab === 'punch') { await Promise.all([c.loadState(), FX ? FX.loadFixes(c) : null]); return; }
        if (opts.section === 'loc') { await c.loadState(); return; }
        const p = await c.call('GET', `/places?lang=${c.L()}`);
        if (p.status === 200) X.places = p.json.places; else if (p.status === 403) c.S.closed = 'closed';
    }
    const infoBox = (c, title, text, btn) => `<div class="chk-info"><b>${c.esc(title)}</b><span>${c.esc(text)}</span>${btn || ''}</div>`;

    // ---------- Checar: el encabezado con SU jornada ----------
    function punchHead(c) {
        const st = c.S.st; const T = c.T; const parts = [];
        if (st.forgot) parts.push(`<div class="chk-notice chk-warn" role="status">${c.ICONS.warn}<span>${c.esc(T('pForgot'))}</span></div>`);
        if (!st.jornadaDefined) parts.push(infoBox(c, T('pNoJorTitle'), T('pNoJorText'), `<button type="button" class="chk-link" data-a="p:tojor" data-act="chk-p-tojor">${c.esc(T('pNoJorBtn'))}</button>`));
        else if (st.targetMin > 0) parts.push(`<p class="chk-shift">${c.esc(T('pToday', { t: c.minText(st.targetMin) }))}</p>`);
        else parts.push(`<p class="chk-shift">${c.esc(T('pRest'))}</p><p class="chk-muted">${c.esc(T('pRestText'))}</p>`);
        if (st.jornadaDefined && st.extraMin > 0) parts.push(`<p class="chk-state chk-extra">${c.esc(T('pExtraToday', { t: c.minText(st.extraMin) }))}</p>`);
        return parts.join('');
    }
    const punchFoot = (c) => `<p class="chk-muted chk-small">${c.esc(c.T(LEGAL))}</p>`;

    // ---------- Mis lugares, en su propia pantalla («Mi jornada» se edita en Mi perfil: chk-jor.js y chk-plan.js) ----------
    const noticeHtml = (c) => (c.S.notice ? `<div class="chk-notice chk-${c.S.notice.kind}" role="status">${c.S.notice.kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${c.esc(c.S.notice.text)}</span></div>` : '');
    function placesHtml(c) {
        const T = c.T; const esc = c.esc;
        const addrForm = (p) => `<form class="chk-form" data-a="p:addrsave" data-act="chk-p-placeaddrsave"><label>${esc(T('pPlAddr'))}<input type="text" name="address" maxlength="200" autocomplete="street-address" value="${esc(p.address || '')}"></label><button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('pPlAddrSave'))}</button><button type="button" class="chk-link" data-a="p:addrno" data-act="chk-p-placeaddrno">${esc(T('pPlAddrCancel'))}</button></form>`;
        const list = (X.places || []).map((p) => `<li class="chk-req"><div><b>${esc(p.name)}</b> · <span class="chk-muted">${esc(T('pPlM', { m: p.radiusM }))}</span>${p.address && X.editAddr !== p.id ? `<br><span class="chk-muted chk-small">${esc(p.address)}</span>` : ''}</div>${X.editAddr === p.id ? addrForm(p) : ''}<div>${X.confirmDel === p.id
            ? `<span>${esc(T('pPlAsk', { name: p.name }))}</span> <button type="button" class="chk-link" data-a="p:delyes:${p.id}" data-act="chk-p-placedelyes">${esc(T('pPlYes'))}</button> <button type="button" class="chk-link" data-a="p:delno" data-act="chk-p-placedelno">${esc(T('pPlNo'))}</button>`
            : `${X.editAddr === p.id ? '' : `<button type="button" class="chk-link" data-a="p:addr:${p.id}" data-act="chk-p-placeaddr">${esc(T(p.address ? 'pPlAddrEdit' : 'pPlAddrAdd'))}</button> `}<button type="button" class="chk-link" data-a="p:del:${p.id}" data-act="chk-p-placedel">${esc(T('pPlRemove'))}</button>`}</div></li>`).join('');
        const full = (X.places || []).length >= 20;
        const add = full ? `<p class="chk-muted">${esc(T('pPlMax'))}</p>` : `<form class="chk-form" data-a="p:place" data-act="chk-p-placeadd"><label>${esc(T('pPlName'))}<input type="text" name="name" maxlength="60" required autocomplete="off"></label><label>${esc(T('pPlRadius'))}<select name="radius">${RADIUS.map((r) => `<option value="${r}"${r === 200 ? ' selected' : ''}>${esc(T('pPlM', { m: r }))}</option>`).join('')}</select></label><label>${esc(T('pPlAddr'))}<input type="text" name="address" maxlength="200" autocomplete="street-address"></label><button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('pPlAdd'))}</button><p class="chk-muted chk-small">${esc(T('pPlNote'))}</p></form>`;
        return `<p class="chk-muted">${esc(T('pPlText'))}</p>${noticeHtml(c)}${list ? `<ul class="chk-reqs">${list}</ul>` : (X.places ? `<p class="chk-muted">${esc(T('pPlNone'))}</p>` : `<p class="chk-muted">${esc(T('loading'))}</p>`)}${add}<p class="chk-muted chk-small">${esc(T('pLegal'))}</p>`;
    }
    // ---------- «Mi ubicación» (Mi perfil): se ve cómo está el permiso, qué se guarda, y se quita o se vuelve a dar. En «Checar» solo se avisa si está apagada ----------
    function locHtml(c) {
        const T = c.T; const esc = c.esc; const st = c.S.st;
        if (!st) return `${noticeHtml(c)}<p class="chk-muted">${esc(T('loading'))}</p>`;
        let stopped = false; try { stopped = localStorage.getItem(`chk.noloc.${opts.scope}`) === '1'; } catch { /* sin acceso */ }
        const on = !!st.consent && !stopped;
        return `${noticeHtml(c)}<p><b>${esc(on ? T('locSettingOn') : T('locSettingOff'))}</b></p><p>${esc(T('privacy'))}</p>
            <button type="button" class="chk-link" data-a="privacy" data-act="chk-privacy">${esc(T('privacyMore'))}</button>
            <button type="button" class="chk-btn" data-a="${on ? 'locoff' : 'locon'}" data-act="chk-loc">${esc(on ? T('locStop') : T('locAllowNow'))}</button>
            <p class="chk-muted chk-small">${esc(T('gpsHint'))}</p><p class="chk-muted chk-small">${esc(T('pLegal'))}</p>`;
    }
    // «Checar» es solo para capturar: si se pidió corregir algo, se enseña solo eso
    const punchHtml = (c) => (FX && FX.focused() ? FX.focusHtml(c) : `${FX ? FX.askHtml(c) : ''}${TODAY.html(c, FX ? FX.openBtn(c) : '')}`);
    const html = (tab, c) => (tab === 'punch' ? punchHtml(c) : opts.section === 'loc' ? locHtml(c) : placesHtml(c));

    // ---------- acciones ----------
    async function click(a, el, c) {
        if (TODAY && TODAY.owns(a)) { TODAY.click(a, el, c); return undefined; }
        if (FX && FX.mine(a)) return FX.click(a, el, c);
        if (a === 'tojor') return opts.openJornada ? opts.openJornada() : c.go('time'); // en Umbral, «Mi jornada» vive en Mi perfil
        if (a.startsWith('del:')) { X.confirmDel = Number(a.slice(4)); c.draw(); return undefined; }
        if (a === 'delno') { X.confirmDel = 0; c.draw(); return undefined; }
        if (a.startsWith('addr:')) { X.editAddr = Number(a.slice(5)); X.confirmDel = 0; c.S.notice = null; c.draw(); return undefined; }
        if (a === 'addrno') { X.editAddr = 0; c.draw(); return undefined; }
        if (a.startsWith('delyes:')) {
            const id = Number(a.slice(7)); X.confirmDel = 0;
            const r = await c.call('DELETE', `/places/${id}`, { lang: c.L() });
            if (r.status === 200) { c.S.notice = { kind: 'ok', text: c.T('pPlRemoved') }; X.places = (X.places || []).filter((p) => p.id !== id); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return undefined;
        }
        return undefined;
    }
    async function submit(a, f, c) {
        if (FX && FX.mine(a)) return FX.submit(a, f, c);
        if (a === 'addrsave') {
            const id = X.editAddr; if (!id || X.busy) return;
            const address = String(f.elements.address.value || '').trim();
            X.busy = true; c.S.notice = null; c.draw();
            const r = await c.call('PUT', `/places/${id}`, { address, lang: c.L() });
            X.busy = false;
            if (r.status === 200) { X.editAddr = 0; X.places = (X.places || []).map((p) => (p.id === id ? r.json.place : p)); c.S.notice = { kind: 'ok', text: c.T('pPlAddrSaved') }; } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return;
        }
        if (a === 'place') {
            const name = String(f.elements.name.value || '').trim(); const radiusM = Number(f.elements.radius.value);
            const address = String((f.elements.address && f.elements.address.value) || '').trim();
            if (!name || X.busy) return;
            X.busy = true; c.S.notice = null; c.draw();
            const pos = await c.getPos();
            if (!pos.geo) { X.busy = false; c.S.notice = { kind: 'warn', text: c.T('pPlNoGeo') }; c.draw(); return; }
            const r = await c.call('POST', '/places', { name, radiusM, lat: pos.geo.lat, lng: pos.geo.lng, address, lang: c.L() });
            X.busy = false;
            if (r.status === 201 || r.status === 200) { X.places = [...(X.places || []), r.json.place].sort((p, q) => String(p.name).localeCompare(String(q.name))); c.S.notice = { kind: 'ok', text: c.T('pPlSaved') }; } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw();
        }
    }
    // al entrar: lo que se puede corregir; y lo que «Mis checadas» pida abrir aquí
    const ready = FX ? (c) => FX.loadFixes(c).then(() => c.draw()) : null;
    const focus = (opt) => { if (FX) FX.focus(opt); };
    return { owns, load, html, click, submit, punchHead, punchFoot, beforeOut: TODAY ? TODAY.beforeOut : null, ready, focus };
}
const api = { make, TEXTS, TABS, rangeOf, MONDAY };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkPersonal = api;
})();
