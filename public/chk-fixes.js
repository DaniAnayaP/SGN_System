// ---------------------------------------------------------------------------
// CHECADOR PERSONAL · pasos 2 y 4 (Daniel, 2026-12-22: «Sigue con los pasos 2 a 5 del Checador»). Lo que SOLO tiene la persona en Umbral (App 2, /mi), encima de «Checar» y «Mi jornada»:
//   · «Checar»: el botón «Corregir una checada» (la persona pone la hora real de la entrada o salida que se le olvidó, con un motivo). Desde «Mis checadas» (chk-home.js, que solo se lee) se llega aquí con SOLO esa corrección abierta, y al terminar se regresa (Daniel, 2026-12-23).
//   · «Mi jornada»: el recuadro «Opcionales · todo apagado» (hora de entrada, aviso de tiempo extra, recordatorio de descanso y «Pregúntame si se me olvida checar»). Las cifras son OPCIONES CERRADAS de ejemplo [POR DEFINIR por Daniel].
//   · «Checar»: la tarjeta «¿Sigues trabajando?» cuando el turno lleva muchas horas abierto (solo si SGN abrió los avisos y la persona los prendió).
// Este archivo NO hace nada al cargarse: solo define window.ChkFixes; chk-personal.js lo arma (nunca en el Checador de EQUIPO) y se lo da a ChkMine por su complemento. Todo lo que viene del servidor pasa por esc().
// Nada de esto es nómina ni calcula sueldos; nadie más lo ve: ni el negocio ni el equipo de SGN.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        fxOpen: 'Corregir una checada', fxNothing: 'Por ahora no hay nada que corregir. Si se te olvida checar, aquí lo arreglas.',
        fxTitle: 'Corregir una checada', fxWhich: '¿Cuál se te olvidó?', fxReal: 'Hora real', fxReason: 'Motivo', fxNote: 'Cuéntanos en pocas palabras (opcional)', fxNextDay: 'Salí ya del día siguiente',
        fxR_forgot: 'Se me olvidó', fxR_nosignal: 'No tuve señal', fxR_other: 'Otro', fxMark: 'Queda marcada como «Corregida por ti» y con tu motivo, y se ve en Mis checadas. Lo que ya estaba guardado no se borra.',
        fxSave: 'Guardar la corrección', fxCancel: 'Cancelar', fxSaved: 'Listo: tu checada quedó corregida.', fxNeedTime: 'Escribe la hora real.', fxNeedWhich: 'Escoge cuál checada se te olvidó.',
        fxKIn: 'Entrada', fxKOut: 'Salida', fxToday: 'Hoy', fxYesterday: 'Ayer', fxEnteredAt: 'Entraste a las {h}.', fxRemove: 'Quitar', fxRemoveAsk: '¿Quitar esta corrección?', fxRemoveYes: 'Sí, quitar', fxRemoveNo: 'No', fxRemoved: 'La corrección se quitó. Queda en tu historial.',
        fxLineOf: '{k} {h} · {r}',
        fxOptTitle: 'Opcionales · todo apagado', fxOptText: 'Nada de esto funciona hasta que tú lo prendas. Son avisos tuyos, para cuidarte: no se comparten con nadie.',
        fxOptOff: 'SGN todavía no abre los avisos de olvido. Puedes dejar tus opciones listas: empezarán a funcionar cuando los abra.',
        fxSched: 'Mi horario', fxEntry: 'Entro a las', fxExit: 'Salgo a las', fxSchedH: 'Se sombrea en «Tu día en 24 horas» de Checar y sirve para el aviso de olvido. Déjalo vacío si no lo quieres.',
        fxForget: 'Pregúntame si se me olvida checar', fxForgetH: '«¿Ya checaste hoy?» (necesita tu hora de entrada) y «¿Sigues trabajando?» cuando tu turno lleva este tiempo abierto:',
        fxExtra: 'Avísame si paso de cierto tiempo extra a la semana', fxExtraH: 'Un aviso tuyo, para cuidarte. Una vez por semana, como mucho:', fxRest: 'Recuérdame descansar', fxRestH: 'Un aviso corto después de tantas horas seguidas:',
        fxOptHow: 'Los avisos llegan a tu teléfono solo si los prendes aquí y escoges un nivel en Cuenta › Notificaciones › Checador. Nunca llevan nombres ni dinero. «Mi jornada» no calcula sueldo.',
        fxHours: '{n} h', fxOn: 'Prendido', fxOff: 'Apagado',
        fxAskTitle: '¿Sigues trabajando?', fxAskText: 'Tu turno lleva {t} abierto. Si ya terminaste, pon tu salida con la hora real.', fxAskYes: 'Sí, sigo trabajando', fxAskNo: 'Ya terminé: poner mi salida',
        fxBack: 'Volver',
        xtOpen: 'Agregar tiempo extra', xtTitle: 'Agregar tiempo extra', xtText: 'Un rato que ya trabajaste y no checaste.', xtDay: '¿Qué día?', xtFrom: 'Desde', xtTo: 'Hasta',
        xtDur: 'Son {t}.', xtNext: 'Termina al día siguiente: son {t}.', xtSame: 'Las dos horas son iguales.', xtNote: '¿Qué hiciste? (opcional)', xtSave: 'Guardar tiempo extra', xtNeed: 'Escribe de qué hora a qué hora.',
        xtMark: 'Queda marcado «Agregado por ti». Es tiempo extra lo que pase de tu jornada de ese día.', xtList: 'Lo que has agregado', xtRemoveAsk: '¿Quitar este tiempo extra?', xtRemoved: 'Se quitó el tiempo extra.',
        xtDone: 'Listo: se sumaron {t}.', xtDoneExtra: 'Ese día llevas {w} de {j}: {x} de tiempo extra.', xtDoneUnder: 'Ese día llevas {w} de {j}: todavía no pasas tu jornada.', xtDoneRest: 'Era tu día de descanso: todo cuenta como tiempo extra.', xtDoneNoJor: 'Pon tu jornada para ver cuánto es tiempo extra.',
    },
    en: {
        fxOpen: 'Correct a punch', fxNothing: 'Nothing to correct for now. If you forget to clock, you fix it here.',
        fxTitle: 'Correct a punch', fxWhich: 'Which one did you forget?', fxReal: 'Real time', fxReason: 'Reason', fxNote: 'Tell us in a few words (optional)', fxNextDay: 'I clocked out the next day',
        fxR_forgot: 'I forgot', fxR_nosignal: 'I had no signal', fxR_other: 'Other', fxMark: 'It is marked “Corrected by you” with your reason, and it shows in My punches. What was already saved is not deleted.',
        fxSave: 'Save the correction', fxCancel: 'Cancel', fxSaved: 'Done: your punch was corrected.', fxNeedTime: 'Write the real time.', fxNeedWhich: 'Choose which punch you forgot.',
        fxKIn: 'Clock in', fxKOut: 'Clock out', fxToday: 'Today', fxYesterday: 'Yesterday', fxEnteredAt: 'You clocked in at {h}.', fxRemove: 'Remove', fxRemoveAsk: 'Remove this correction?', fxRemoveYes: 'Yes, remove', fxRemoveNo: 'No', fxRemoved: 'The correction was removed. It stays in your history.',
        fxLineOf: '{k} {h} · {r}',
        fxOptTitle: 'Optional · everything off', fxOptText: 'None of this works until you turn it on. They are your own reminders, to look after you: they are not shared with anyone.',
        fxOptOff: 'SGN has not opened the forgot-to-clock reminders yet. You can leave your options ready: they start working when it does.',
        fxSched: 'My hours', fxEntry: 'Start at', fxExit: 'Finish at', fxSchedH: 'It is shaded in “Your day in 24 hours” on the clock screen and used by the forgot-to-clock reminder. Leave it empty if you do not want it.',
        fxForget: 'Ask me if I forget to clock', fxForgetH: '“Did you clock in today?” (needs your start time) and “Are you still working?” when your shift has been open this long:',
        fxExtra: 'Warn me if I go over some overtime in a week', fxExtraH: 'Your own reminder, to look after you. Once a week at most:', fxRest: 'Remind me to rest', fxRestH: 'A short reminder after this many hours in a row:',
        fxOptHow: 'Reminders reach your phone only if you turn them on here and pick a level in Account › Notifications › Time clock. They never carry names or money. “My schedule” does not calculate pay.',
        fxHours: '{n} h', fxOn: 'On', fxOff: 'Off',
        fxAskTitle: 'Are you still working?', fxAskText: 'Your shift has been open for {t}. If you are done, set your clock-out with the real time.', fxAskYes: 'Yes, I am still working', fxAskNo: 'I am done: set my clock-out',
        fxBack: 'Back',
        xtOpen: 'Add overtime', xtTitle: 'Add overtime', xtText: 'Time you already worked and did not clock.', xtDay: 'Which day?', xtFrom: 'From', xtTo: 'To',
        xtDur: 'That is {t}.', xtNext: 'It ends the next day: {t}.', xtSame: 'Both times are the same.', xtNote: 'What did you do? (optional)', xtSave: 'Save overtime', xtNeed: 'Write from what time to what time.',
        xtMark: 'It is marked “Added by you”. What goes over your schedule that day is overtime.', xtList: 'What you have added', xtRemoveAsk: 'Remove this overtime?', xtRemoved: 'The overtime was removed.',
        xtDone: 'Done: {t} added.', xtDoneExtra: 'That day you have {w} of {j}: {x} of overtime.', xtDoneUnder: 'That day you have {w} of {j}: you have not passed your schedule yet.', xtDoneRest: 'It was your rest day: all of it counts as overtime.', xtDoneNoJor: 'Set your schedule to see how much is overtime.',
    },
};
const REASONS = ['forgot', 'nosignal', 'other'];
const newId = () => { try { const b = new Uint8Array(12); window.crypto.getRandomValues(b); return `fx${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`; } catch { return `fx${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`; } };
const toMin = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const toHm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const ASK_MS = 2 * 3600000; // «Sí, sigo trabajando» calla la pregunta 2 horas (de ese turno)

function make(opts = {}) {
    const KEY = `chkp.ask.${opts.scope || 'x'}`;
    const X = { fx: null, prefs: null, form: null, focus: null, busy: false, xi: null, xt: null, xtDel: 0 }; // focus = lo único que «Checar» enseña: corregir, quitar una corrección o agregar tiempo extra
    const read = () => { try { return JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch { return null; } };
    const write = (o) => { try { window.localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* sin almacenamiento: solo se vuelve a preguntar */ } };
    const dismissed = (inId) => { const o = read(); return !!o && o.inId === inId && o.until > Date.now(); };
    const notice = (c) => (c.S.notice ? `<div class="chk-notice chk-${c.S.notice.kind}" role="status">${c.S.notice.kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${c.esc(c.S.notice.text)}</span></div>` : '');
    const fresh = (c) => { c.S.st = null; };

    // ---------- cargas ----------
    async function loadFixes(c) {
        const r = await c.call('GET', `/fixes?tz=${c.tzNow()}&lang=${c.L()}`);
        if (r.status === 200) X.fx = r.json;
        if (X.form && X.fx) pickDefault(c);
    }
    async function loadPrefs(c) {
        const r = await c.call('GET', `/prefs?lang=${c.L()}`);
        if (r.status === 200) X.prefs = r.json;
    }
    // lo que se le puede corregir ahora; con el turno abierto ya no falta la entrada de hoy
    const candidates = (c) => {
        const list = (X.fx && X.fx.candidates) || [];
        return c && c.S.st && c.S.st.open ? list.filter((k) => !(k.kind === 'in' && k.date === X.fx.today)) : list;
    };
    // las del día que se pidió desde «Mis checadas»; sin día, todas
    const formList = (c) => { const day = X.focus && X.focus.date; return day ? candidates(c).filter((k) => k.date === day) : candidates(c); };
    // si no ha escogido (o viene de «Ya terminé: poner mi salida»), se escoge la salida pendiente más reciente
    function pickDefault(c) {
        const list = formList(c);
        if (!X.form) return;
        if (X.form.cand && list.some((k) => k.id === X.form.cand)) return;
        const prefer = X.form.prefer ? list.filter((k) => k.kind === X.form.prefer) : [];
        const pick = (prefer.length ? prefer : list)[prefer.length ? prefer.length - 1 : 0];
        X.form.cand = pick ? pick.id : '';
    }
    const newForm = (prefer) => ({ cand: '', prefer: prefer || '', time: '', next: false, reason: 'forgot', note: '', actionId: newId() });
    // «Mis checadas» pide abrir aquí SOLO una cosa: { fix: { date } } o { unfix: corrección }. Sin nada, se cierra lo que hubiera.
    function focus(opt) {
        X.focus = null; X.form = null; X.xt = null; X.xtDel = 0;
        if (opt && opt.unfix) X.focus = { kind: 'unfix', from: 'log', fix: opt.unfix };
        else if (opt && opt.fix) { X.focus = { kind: 'fix', from: 'log', date: opt.fix.date || '' }; X.form = newForm(); }
    }
    const focused = () => !!X.focus;
    // cerrar: si se llegó desde «Mis checadas» se regresa allá (con el aviso, si lo hay)
    function leave(c, message) {
        const from = X.focus && X.focus.from; X.focus = null; X.form = null; X.xt = null; X.xtDel = 0;
        if (from === 'log' && opts.backToLog) opts.backToLog(message || ''); else c.draw();
    }

    // ---------- «Checar»: corregir ----------
    const rel = (c, date) => (X.fx && date === X.fx.today ? c.T('fxToday') : X.fx && date === c.addDays(X.fx.today, -1) ? c.T('fxYesterday') : c.dayText(date, true));
    function formHtml(c) {
        const T = c.T; const esc = c.esc; const f = X.form;
        if (!X.fx) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const list = formList(c);
        if (!f || !list.length) return `<p class="chk-muted">${esc(T('fxNothing'))}</p>`;
        const cand = list.find((k) => k.id === f.cand) || list[0];
        const what = (k) => `${rel(c, k.date)} · ${T(k.kind === 'out' ? 'fxKOut' : 'fxKIn')}`;
        const which = list.length === 1
            ? `<p class="cfx-one"><b>${esc(what(cand))}</b></p><input type="hidden" name="cand" value="${esc(cand.id)}">`
            : `<label>${esc(T('fxWhich'))}<select name="cand">${list.map((k) => `<option value="${esc(k.id)}"${k.id === cand.id ? ' selected' : ''}>${esc(what(k))}</option>`).join('')}</select></label>`;
        const hint = cand.kind === 'out' && cand.inTime ? `<small class="chk-muted">${esc(T('fxEnteredAt', { h: c.hhmm(cand.inTime) }).replace(/\.\.$/, '.'))}</small>` : '';
        const next = cand.kind === 'out' && cand.dateAlt ? `<label class="cfx-chk"><input type="checkbox" name="next"${f.next ? ' checked' : ''}><span>${esc(T('fxNextDay'))}</span></label>` : '';
        const reasons = REASONS.map((r) => `<button type="button" class="cfx-reason" role="radio" aria-checked="${f.reason === r}" data-a="p:fxreason:${r}" data-act="chk-p-fxreason">${esc(T(`fxR_${r}`))}</button>`).join('');
        const note = f.reason === 'other' ? `<label>${esc(T('fxNote'))}<input type="text" name="note" maxlength="80" autocomplete="off" value="${esc(f.note || '')}"></label>` : '';
        return `<form class="chk-form cfx-form" data-a="p:fxsave" data-act="chk-p-fxsave"><h3>${esc(T('fxTitle'))}</h3>
            ${which}${hint}${next}
            <label>${esc(T('fxReal'))}<input type="time" name="time" step="60" required value="${esc(f.time || '')}"></label>
            <div class="cfx-rgrp" role="radiogroup" aria-label="${esc(T('fxReason'))}"><span class="cfx-lbl">${esc(T('fxReason'))}</span><div>${reasons}</div></div>${note}
            <p class="chk-muted chk-small">${esc(T('fxMark'))}</p>
            <button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('fxSave'))}</button>
            <button type="button" class="chk-btn" data-a="p:fxcancel" data-act="chk-p-fxcancel">${esc(T('fxCancel'))}</button></form>`;
    }
    // quitar una corrección: se ve cuál y se confirma
    function removeHtml(c) {
        const T = c.T; const esc = c.esc; const x = X.focus.fix;
        const line = T('fxLineOf', { k: T(x.kind === 'out' ? 'fxKOut' : 'fxKIn'), h: c.hhmm(x.time), r: T(`fxR_${x.reason}`) });
        return `<div class="cfx-ask" role="group" aria-label="${esc(T('fxRemoveAsk'))}"><b><span>${esc(c.dayText(x.date, true))}</span></b><p>${esc(line)}${x.note ? ` · “${esc(x.note)}”` : ''}</p><p><b>${esc(T('fxRemoveAsk'))}</b></p>
            <div class="cfx-ask-b"><button type="button" class="chk-btn" data-a="p:fxdelno" data-act="chk-p-fxdelno">${esc(T('fxRemoveNo'))}</button><button type="button" class="chk-btn chk-primary" data-a="p:fxdelyes:${esc(x.id)}" data-act="chk-p-fxdelyes">${esc(T('fxRemoveYes'))}</button></div></div>`;
    }
    const focusHtml = (c) => `<button type="button" class="chk-link cfx-back" data-a="p:fxback" data-act="chk-p-fxback">‹ ${c.esc(c.T('fxBack'))}</button>${notice(c)}${X.focus.kind === 'unfix' ? removeHtml(c) : X.focus.kind === 'extra' ? extraHtml(c) : formHtml(c)}`;
    // el botón de «Checar»: solo cuando hay algo que corregir
    const openBtn = (c) => (X.fx && candidates(c).length ? `<button type="button" class="chk-btn cfx-open" data-a="p:fxopen" data-act="chk-p-fxopen">${c.ICONS.warn}<span>${c.esc(c.T('fxOpen'))}</span></button>` : '');

    // ---------- «Mi jornada»: Opcionales. Son campos del formulario de la jornada (Daniel, 2026-12-23: un solo «Guardar») ----------
    function optionsFields(c) {
        const T = c.T; const esc = c.esc; const P = X.prefs;
        if (!P) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const p = P.prefs; const o = P.options;
        const sel = (name, list, cur) => `<select name="${name}" aria-label="${esc(T('fxOptTitle'))}">${list.map((h) => `<option value="${h}"${h === cur ? ' selected' : ''}>${esc(T('fxHours', { n: h }))}</option>`).join('')}</select>`;
        const sw = (name, on, label) => `<label class="cfx-sw"><input type="checkbox" role="switch" name="${name}"${on ? ' checked' : ''}><span class="cfx-knob" aria-hidden="true"></span><b>${esc(label)}</b></label>`;
        const off = P.remindersOn ? '' : `<p class="chk-notice chk-warn cfx-off" role="status">${c.ICONS.warn}<span>${esc(T('fxOptOff'))}</span></p>`;
        return `<section class="cfx-opt"><h3>${esc(T('fxOptTitle'))}</h3><p class="chk-muted">${esc(T('fxOptText'))}</p>${off}
              <div class="cfx-row">${sw('forgetOn', p.forgetOn, T('fxForget'))}<small class="chk-muted">${esc(T('fxForgetH'))}</small>${sel('forgetAfterH', o.forgetAfterH, p.forgetAfterH)}</div>
              <div class="cfx-row">${sw('extraOn', p.extraOn, T('fxExtra'))}<small class="chk-muted">${esc(T('fxExtraH'))}</small>${sel('extraLimitH', o.extraLimitH, p.extraLimitH)}</div>
              <div class="cfx-row">${sw('restOn', p.restOn, T('fxRest'))}<small class="chk-muted">${esc(T('fxRestH'))}</small>${sel('restAfterH', o.restAfterH, p.restAfterH)}</div>
              <p class="chk-muted chk-small">${esc(T('fxOptHow'))}</p></section>`;
    }
    // «Mi horario»: de qué hora a qué hora trabaja (arriba del formulario; se guarda con el mismo «Guardar»)
    function scheduleFields(c) {
        const T = c.T; const esc = c.esc; const P = X.prefs;
        if (!P) return '';
        const p = P.prefs;
        const field = (name, label, v) => `<label>${esc(label)}<input type="time" name="${name}" step="300" value="${Number.isInteger(v) ? toHm(v) : ''}"></label>`;
        return `<section class="cfx-hor"><h4>${esc(T('fxSched'))}</h4><div class="cfx-hor-2">${field('entry', T('fxEntry'), p.entryMin)}${field('exit', T('fxExit'), p.exitMin)}</div><small class="chk-muted">${esc(T('fxSchedH'))}</small></section>`;
    }
    // guarda las opciones que vienen en ese formulario; devuelve el texto del error, o '' si quedó (o si todavía no se veían)
    async function savePrefs(f, c) {
        const e = f.elements; if (!e.entry) return '';
        const entry = e.entry.value ? toMin(e.entry.value) : null;
        const exit = e.exit && e.exit.value ? toMin(e.exit.value) : null;
        const body = { entryMin: entry, exitMin: exit, forgetOn: !!e.forgetOn.checked, forgetAfterH: Number(e.forgetAfterH.value), extraOn: !!e.extraOn.checked, extraLimitH: Number(e.extraLimitH.value), restOn: !!e.restOn.checked, restAfterH: Number(e.restAfterH.value), lang: c.L() };
        const r = await c.call('PUT', '/prefs', body);
        if (r.status !== 200) return c.errText(r);
        X.prefs = r.json; fresh(c); return '';
    }

    // ---------- «Checar»: ¿Sigues trabajando? ----------
    function askHtml(c) {
        const st = c.S.st;
        if (!st || !st.ask || !st.ask.on || !st.open || st.ask.openMin < st.ask.afterH * 60 || dismissed(st.ask.inId)) return '';
        return `<div class="cfx-ask" role="group" aria-label="${c.esc(c.T('fxAskTitle'))}"><b>${c.ICONS.warn}<span>${c.esc(c.T('fxAskTitle'))}</span></b><p>${c.esc(c.T('fxAskText', { t: c.minText(st.ask.openMin) }))}</p>
            <div class="cfx-ask-b"><button type="button" class="chk-btn" data-a="p:askyes" data-act="chk-p-askyes">${c.esc(c.T('fxAskYes'))}</button><button type="button" class="chk-btn chk-primary" data-a="p:askno" data-act="chk-p-askno">${c.esc(c.T('fxAskNo'))}</button></div></div>`;
    }

    // ---------- «Checar»: agregar tiempo extra ya trabajado (Daniel, 2026-12-23: «a veces después de la salida se puede tener horas extras… ¿cómo lo coloco?») ----------
    const nowHm = () => { const d = new Date(); return toHm(d.getHours() * 60 + d.getMinutes()); };
    const newXt = () => ({ day: '', from: '', to: '', note: '', actionId: newId() });
    // al escoger el día se propone «Desde» = la hora en que salió ese día y, si es hoy, «Hasta» = ahora
    function setDay(day) {
        const d = X.xi && X.xi.days.find((k) => k.date === day); if (!d || !X.xt) return;
        X.xt.day = day; X.xt.from = d.lastOut || ''; X.xt.to = d.lastOut && day === X.xi.today && nowHm() > d.lastOut ? nowHm() : '';
    }
    async function loadExtra(c) {
        const r = await c.call('GET', `/extra?tz=${c.tzNow()}&lang=${c.L()}`);
        if (r.status !== 200) { c.S.notice = { kind: 'bad', text: c.errText(r) }; return; }
        X.xi = r.json; if (X.xt && !X.xt.day) setDay(X.xi.today);
    }
    const durText = (c) => {
        const a = toMin(X.xt && X.xt.from); const b = toMin(X.xt && X.xt.to);
        if (a === null || b === null) return '';
        if (a === b) return c.T('xtSame');
        return c.T(b < a ? 'xtNext' : 'xtDur', { t: c.minText((b - a + 1440) % 1440) });
    };
    const snapXt = (f) => { if (!X.xt || !f || !f.elements.from) return; const e = f.elements; X.xt.from = e.from.value; X.xt.to = e.to.value; X.xt.note = e.note.value; };
    // mientras escribe las horas se le dice cuánto es, sin volver a pintar (no se cierra el selector de hora)
    function wireXt(c) {
        const r = c.root && c.root(); const f = r && r.querySelector('.cfx-xt'); if (!f || f.dataset.wired) return;
        f.dataset.wired = '1';
        f.addEventListener('input', () => { snapXt(f); const el = f.querySelector('.cfx-dur'); if (el) el.textContent = durText(c); });
        const on = f.querySelector('.cfx-days [aria-checked="true"]'); if (on && on.parentNode) on.parentNode.scrollLeft = Math.max(0, on.offsetLeft - on.parentNode.offsetLeft - 8);
    }
    const dayChip = (c, date) => (date === X.xi.today ? c.T('fxToday') : date === c.addDays(X.xi.today, -1) ? c.T('fxYesterday') : new Date(`${date}T00:00:00Z`).toLocaleDateString(c.loc(), { weekday: 'short', day: 'numeric', timeZone: 'UTC' }));
    function addedHtml(c) {
        const T = c.T; const esc = c.esc; const list = (X.xi && X.xi.list) || []; if (!list.length) return '';
        const rows = list.map((b) => {
            const head = `<div><b>${esc(c.dayText(b.date, true))}</b><small>${esc(`${c.hhmm(b.from)} – ${c.hhmm(b.to)} · ${c.minText(b.min)}`)}${b.note ? ` · “${esc(b.note)}”` : ''}</small></div>`;
            if (X.xtDel !== b.id) return `<li>${head}<button type="button" class="chk-link" data-a="p:xtdel:${esc(b.id)}" data-act="chk-p-xtdel">${esc(T('fxRemove'))}</button></li>`;
            return `<li class="cfx-xt-ask">${head}<p><b>${esc(T('xtRemoveAsk'))}</b></p><div class="cfx-ask-b"><button type="button" class="chk-btn" data-a="p:xtdelno" data-act="chk-p-xtdelno">${esc(T('fxRemoveNo'))}</button><button type="button" class="chk-btn chk-primary" data-a="p:xtdelyes:${esc(b.id)}" data-act="chk-p-xtdelyes"${X.busy ? ' disabled' : ''}>${esc(T('fxRemoveYes'))}</button></div></li>`;
        }).join('');
        return `<section class="cfx-added"><h4>${esc(T('xtList'))}</h4><ul>${rows}</ul></section>`;
    }
    function extraHtml(c) {
        const T = c.T; const esc = c.esc; const f = X.xt;
        if (!X.xi || !f) return c.S.notice ? '' : `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const days = X.xi.days.map((d) => `<button type="button" class="cfx-reason" role="radio" aria-checked="${f.day === d.date}" data-a="p:xtday:${esc(d.date)}" data-act="chk-p-xtday">${esc(dayChip(c, d.date))}</button>`).join('');
        if (typeof setTimeout === 'function') setTimeout(() => wireXt(c), 0);
        return `<form class="chk-form cfx-form cfx-xt" data-a="p:xtsave" data-act="chk-p-xtsave"><h3>${esc(T('xtTitle'))}</h3><p class="chk-muted cfx-one">${esc(T('xtText'))}</p>
            <div class="cfx-rgrp"><span class="cfx-lbl">${esc(T('xtDay'))}</span><div class="cfx-days" role="radiogroup" aria-label="${esc(T('xtDay'))}">${days}</div></div>
            <div class="cfx-xt-2"><label>${esc(T('xtFrom'))}<input type="time" name="from" step="60" required value="${esc(f.from)}"></label><label>${esc(T('xtTo'))}<input type="time" name="to" step="60" required value="${esc(f.to)}"></label></div>
            <p class="cfx-dur" aria-live="polite">${esc(durText(c))}</p>
            <label>${esc(T('xtNote'))}<input type="text" name="note" maxlength="200" autocomplete="off" value="${esc(f.note)}"></label>
            <button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('xtSave'))}</button>
            <button type="button" class="chk-btn" data-a="p:fxcancel" data-act="chk-p-fxcancel">${esc(T('fxCancel'))}</button>
            <p class="chk-muted chk-small">${esc(T('xtMark'))}</p></form>${addedHtml(c)}`;
    }
    // lo que se le dice al guardar: cuánto se sumó y cómo quedó ese día
    function doneText(c, block, day) {
        const added = c.T('xtDone', { t: c.minText(block ? block.min : 0) });
        if (!day.defined) return `${added} ${c.T('xtDoneNoJor')}`;
        if (!day.targetMin) return `${added} ${c.T('xtDoneRest')}`;
        return `${added} ${c.T(day.extraMin > 0 ? 'xtDoneExtra' : 'xtDoneUnder', { w: c.minText(day.workedMin), j: c.minText(day.targetMin), x: c.minText(day.extraMin) })}`;
    }
    async function saveExtra(f, c) {
        if (X.busy || !X.xt) return;
        snapXt(f);
        if (toMin(X.xt.from) === null || toMin(X.xt.to) === null) { c.S.notice = { kind: 'warn', text: c.T('xtNeed') }; c.draw(); top(); return; }
        X.busy = true; c.S.notice = null; c.draw();
        const r = await c.call('POST', '/extra', { date: X.xt.day, from: X.xt.from, to: X.xt.to, tz: c.tzNow(), note: X.xt.note, actionId: X.xt.actionId, lang: c.L() });
        X.busy = false;
        if (r.status !== 201 && r.status !== 200) { c.S.notice = { kind: 'bad', text: c.errText(r) }; c.draw(); top(); return; }
        const text = doneText(c, r.json.block, r.json.day);
        X.focus = null; X.xt = null; fresh(c);
        await Promise.all([c.loadState(), loadFixes(c)]);
        c.S.notice = { kind: 'ok', text }; c.draw(); top();
    }

    // ---------- acciones ----------
    const mine = (a) => /^(fx(open|back|cancel|reason|delno|delyes|save)|ask(yes|no)|xt(open|day|save|del|delyes|delno))(:|$)/.test(a);
    const snap = (el) => {
        const f = el && el.closest ? el.closest('form') : null; if (!f || !X.form) return;
        const e = f.elements;
        if (e.cand) X.form.cand = e.cand.value;
        if (e.time) X.form.time = e.time.value;
        if (e.note) X.form.note = e.note.value;
        X.form.next = !!(e.next && e.next.checked);
    };
    const top = () => { if (window.scrollTo) window.scrollTo(0, 0); };
    async function click(a, el, c) {
        if (a === 'xtopen') { X.focus = { kind: 'extra', from: 'punch' }; X.xi = null; X.xt = newXt(); X.xtDel = 0; c.S.notice = null; c.draw(); top(); await loadExtra(c); c.draw(); return undefined; }
        if (a.startsWith('xtday:')) { snapXt(el.closest('form')); setDay(a.slice(6)); c.S.notice = null; c.draw(); return undefined; }
        if (a.startsWith('xtdel:')) { snapXt(c.root().querySelector('.cfx-xt')); X.xtDel = Number(a.slice(6)); c.draw(); return undefined; }
        if (a === 'xtdelno') { snapXt(c.root().querySelector('.cfx-xt')); X.xtDel = 0; c.draw(); return undefined; }
        if (a.startsWith('xtdelyes:')) {
            if (X.busy) return undefined; X.busy = true; snapXt(c.root().querySelector('.cfx-xt'));
            const r = await c.call('DELETE', `/extra/${Number(a.slice(9))}`, { tz: c.tzNow(), lang: c.L() });
            X.busy = false; X.xtDel = 0;
            if (r.status !== 200) { c.S.notice = { kind: 'bad', text: c.errText(r) }; c.draw(); top(); return undefined; }
            fresh(c); await Promise.all([c.loadState(), loadExtra(c), loadFixes(c)]);
            c.S.notice = { kind: 'ok', text: c.T('xtRemoved') }; c.draw(); top(); return undefined;
        }
        if (a === 'fxopen') { X.focus = { kind: 'fix', from: 'punch', date: '' }; X.form = newForm(); c.S.notice = null; pickDefault(c); c.draw(); top(); return undefined; }
        if (a === 'fxback' || a === 'fxcancel' || a === 'fxdelno') { c.S.notice = null; leave(c); return undefined; }
        if (a.startsWith('fxreason:')) { snap(el); if (X.form) X.form.reason = REASONS.includes(a.slice(9)) ? a.slice(9) : 'forgot'; c.draw(); return undefined; }
        if (a.startsWith('fxdelyes:')) {
            if (X.busy) return undefined; X.busy = true;
            const r = await c.call('DELETE', `/fixes/${Number(a.slice(9))}`, { tz: c.tzNow(), lang: c.L() });
            X.busy = false;
            if (r.status !== 200) { c.S.notice = { kind: 'bad', text: c.errText(r) }; c.draw(); return undefined; }
            fresh(c); c.S.notice = { kind: 'ok', text: c.T('fxRemoved') }; leave(c, c.T('fxRemoved')); return undefined;
        }
        if (a === 'askyes') { const st = c.S.st; if (st && st.ask) write({ inId: st.ask.inId, until: Date.now() + ASK_MS }); c.draw(); return undefined; }
        if (a === 'askno') {
            X.focus = { kind: 'fix', from: 'punch', date: '' }; X.form = newForm('out'); c.S.notice = null; pickDefault(c); c.draw(); top();
            if (!X.fx) { await loadFixes(c); c.draw(); }
            return undefined;
        }
        return undefined;
    }
    async function submit(a, f, c) {
        if (a === 'xtsave') { await saveExtra(f, c); return; }
        if (a === 'fxsave') {
            if (X.busy || !X.form) return;
            snap(f);
            const cand = formList(c).find((k) => k.id === X.form.cand);
            if (!cand) { c.S.notice = { kind: 'warn', text: c.T('fxNeedWhich') }; c.draw(); return; }
            if (toMin(X.form.time) === null) { c.S.notice = { kind: 'warn', text: c.T('fxNeedTime') }; c.draw(); return; }
            X.busy = true; c.S.notice = null; c.draw();
            const date = X.form.next && cand.dateAlt ? cand.dateAlt : cand.date;
            const r = await c.call('POST', '/fixes', { kind: cand.kind, date, time: X.form.time, tz: c.tzNow(), reason: X.form.reason, note: X.form.reason === 'other' ? X.form.note : '', actionId: X.form.actionId, lang: c.L() });
            X.busy = false;
            if (r.status !== 201 && r.status !== 200) { c.S.notice = { kind: 'bad', text: c.errText(r) }; c.draw(); return; }
            const back = X.focus && X.focus.from === 'log';
            fresh(c);
            if (back) { X.fx = null; leave(c, c.T('fxSaved')); return; }
            X.focus = null; X.form = null; c.S.notice = { kind: 'ok', text: c.T('fxSaved') };
            await Promise.all([c.loadState(), loadFixes(c)]);
            c.draw();
        }
    }
    return { mine, loadFixes, loadPrefs, optionsFields, scheduleFields, savePrefs, askHtml, openBtn, focus, focused, focusHtml, click, submit };
}
const api = { make, TEXTS, REASONS };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkFixes = api;
})();
