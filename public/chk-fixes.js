// ---------------------------------------------------------------------------
// CHECADOR PERSONAL · pasos 2 y 4 (Daniel, 2026-12-22: «Sigue con los pasos 2 a 5 del Checador»). Lo que SOLO tiene la persona en Umbral (App 2, /mi), encima de «Mis checadas», «Análisis» y «Mi jornada»:
//   · «Mis checadas» con la marca «Corregida por ti», los minutos de descanso de cada día y el formulario «Corregir una checada» (la persona pone la hora real de la entrada o salida que se le olvidó, con un motivo).
//   · «Análisis»: «Días cumplidos» (positivo, sin regaños ni puntos) y los descansos del periodo.
//   · «Mi jornada»: el recuadro «Opcionales · todo apagado» (hora de entrada, aviso de tiempo extra, recordatorio de descanso y «Pregúntame si se me olvida checar»). Las cifras son OPCIONES CERRADAS de ejemplo [POR DEFINIR por Daniel].
//   · «Checar»: la tarjeta «¿Sigues trabajando?» cuando el turno lleva muchas horas abierto (solo si SGN abrió los avisos y la persona los prendió).
// Este archivo NO hace nada al cargarse: solo define window.ChkFixes; chk-personal.js lo arma (nunca en el Checador de EQUIPO) y se lo da a ChkMine por su complemento. Todo lo que viene del servidor pasa por esc().
// Nada de esto es nómina ni calcula sueldos; nadie más lo ve: ni el negocio ni el equipo de SGN.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        fxChip: 'Corregida por ti', fxBreak: 'Descanso {t}', fxOpen: 'Corregir una checada', fxNothing: 'Por ahora no hay nada que corregir. Si se te olvida checar, aquí lo arreglas.',
        fxTitle: 'Corregir una checada', fxWhich: '¿Cuál se te olvidó?', fxReal: 'Hora real', fxReason: 'Motivo', fxNote: 'Cuéntanos en pocas palabras (opcional)', fxNextDay: 'Salí ya del día siguiente',
        fxR_forgot: 'Se me olvidó', fxR_nosignal: 'No tuve señal', fxR_other: 'Otro', fxMark: 'Queda marcada como «Corregida por ti» y con tu motivo, y se ve en Mis checadas. Lo que ya estaba guardado no se borra.',
        fxSave: 'Guardar la corrección', fxCancel: 'Cancelar', fxSaved: 'Listo: tu checada quedó corregida.', fxNeedTime: 'Escribe la hora real.', fxNeedWhich: 'Escoge cuál checada se te olvidó.',
        fxKIn: 'Entrada', fxKOut: 'Salida', fxToday: 'Hoy', fxYesterday: 'Ayer', fxEnteredAt: 'Entraste a las {h}.', fxRemove: 'Quitar', fxRemoveAsk: '¿Quitar esta corrección?', fxRemoveYes: 'Sí, quitar', fxRemoveNo: 'No', fxRemoved: 'La corrección se quitó. Queda en tu historial.',
        fxLineOf: '{k} {h} · {r}',
        fxDone: 'Días cumplidos', fxDoneOf: '{n} de {m}', fxDoneNote: 'Cuentan los días en que llegaste a tus horas. Sin presión: no hay regaños ni puntos.', fxBreaks: 'Descansos y comidas', fxColBreak: 'Descanso',
        fxOptTitle: 'Opcionales · todo apagado', fxOptText: 'Nada de esto funciona hasta que tú lo prendas. Son avisos tuyos, para cuidarte: no se comparten con nadie.',
        fxOptOff: 'SGN todavía no abre los avisos de olvido. Puedes dejar tus opciones listas: empezarán a funcionar cuando los abra.',
        fxEntry: 'Mi hora de entrada', fxEntryH: 'Sirve para avisarte si se te pasó checar. Déjala vacía si no la quieres.',
        fxForget: 'Pregúntame si se me olvida checar', fxForgetH: '«¿Ya checaste hoy?» (necesita tu hora de entrada) y «¿Sigues trabajando?» cuando tu turno lleva este tiempo abierto:',
        fxExtra: 'Avísame si paso de cierto tiempo extra a la semana', fxExtraH: 'Un aviso tuyo, para cuidarte. Una vez por semana, como mucho:', fxRest: 'Recuérdame descansar', fxRestH: 'Un aviso corto después de tantas horas seguidas:',
        fxOptSave: 'Guardar mis opciones', fxOptSaved: 'Tus opciones quedaron guardadas.', fxOptHow: 'Los avisos llegan a tu teléfono solo si los prendes aquí y escoges un nivel en Cuenta › Notificaciones › Checador. Nunca llevan nombres ni dinero. «Mi jornada» no calcula sueldo.',
        fxHours: '{n} h', fxOn: 'Prendido', fxOff: 'Apagado',
        fxAskTitle: '¿Sigues trabajando?', fxAskText: 'Tu turno lleva {t} abierto. Si ya terminaste, pon tu salida con la hora real.', fxAskYes: 'Sí, sigo trabajando', fxAskNo: 'Ya terminé: poner mi salida',
        fxWeekGo: 'Ver el análisis de mi semana',
    },
    en: {
        fxChip: 'Corrected by you', fxBreak: 'Break {t}', fxOpen: 'Correct a punch', fxNothing: 'Nothing to correct for now. If you forget to clock, you fix it here.',
        fxTitle: 'Correct a punch', fxWhich: 'Which one did you forget?', fxReal: 'Real time', fxReason: 'Reason', fxNote: 'Tell us in a few words (optional)', fxNextDay: 'I clocked out the next day',
        fxR_forgot: 'I forgot', fxR_nosignal: 'I had no signal', fxR_other: 'Other', fxMark: 'It is marked “Corrected by you” with your reason, and it shows in My punches. What was already saved is not deleted.',
        fxSave: 'Save the correction', fxCancel: 'Cancel', fxSaved: 'Done: your punch was corrected.', fxNeedTime: 'Write the real time.', fxNeedWhich: 'Choose which punch you forgot.',
        fxKIn: 'Clock in', fxKOut: 'Clock out', fxToday: 'Today', fxYesterday: 'Yesterday', fxEnteredAt: 'You clocked in at {h}.', fxRemove: 'Remove', fxRemoveAsk: 'Remove this correction?', fxRemoveYes: 'Yes, remove', fxRemoveNo: 'No', fxRemoved: 'The correction was removed. It stays in your history.',
        fxLineOf: '{k} {h} · {r}',
        fxDone: 'Days met', fxDoneOf: '{n} of {m}', fxDoneNote: 'Days you reached your hours count. No pressure: no scolding and no points.', fxBreaks: 'Breaks and meals', fxColBreak: 'Break',
        fxOptTitle: 'Optional · everything off', fxOptText: 'None of this works until you turn it on. They are your own reminders, to look after you: they are not shared with anyone.',
        fxOptOff: 'SGN has not opened the forgot-to-clock reminders yet. You can leave your options ready: they start working when it does.',
        fxEntry: 'My start time', fxEntryH: 'Used to warn you if you forgot to clock. Leave it empty if you do not want it.',
        fxForget: 'Ask me if I forget to clock', fxForgetH: '“Did you clock in today?” (needs your start time) and “Are you still working?” when your shift has been open this long:',
        fxExtra: 'Warn me if I go over some overtime in a week', fxExtraH: 'Your own reminder, to look after you. Once a week at most:', fxRest: 'Remind me to rest', fxRestH: 'A short reminder after this many hours in a row:',
        fxOptSave: 'Save my options', fxOptSaved: 'Your options were saved.', fxOptHow: 'Reminders reach your phone only if you turn them on here and pick a level in Account › Notifications › Time clock. They never carry names or money. “My schedule” does not calculate pay.',
        fxHours: '{n} h', fxOn: 'On', fxOff: 'Off',
        fxAskTitle: 'Are you still working?', fxAskText: 'Your shift has been open for {t}. If you are done, set your clock-out with the real time.', fxAskYes: 'Yes, I am still working', fxAskNo: 'I am done: set my clock-out',
        fxWeekGo: 'See my week analysis',
    },
};
const REASONS = ['forgot', 'nosignal', 'other'];
const newId = () => { try { const b = new Uint8Array(12); window.crypto.getRandomValues(b); return `fx${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`; } catch { return `fx${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`; } };
const toMin = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const toHm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const ASK_MS = 2 * 3600000; // «Sí, sigo trabajando» calla la pregunta 2 horas (de ese turno)

function make(opts = {}) {
    const KEY = `chkp.ask.${opts.scope || 'x'}`;
    const X = { fx: null, prefs: null, form: null, confirmDel: 0, busy: false };
    const read = () => { try { return JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch { return null; } };
    const write = (o) => { try { window.localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* sin almacenamiento: solo se vuelve a preguntar */ } };
    const dismissed = (inId) => { const o = read(); return !!o && o.inId === inId && o.until > Date.now(); };
    const notice = (c) => (c.S.notice ? `<div class="chk-notice chk-${c.S.notice.kind}" role="status">${c.S.notice.kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${c.esc(c.S.notice.text)}</span></div>` : '');
    const fresh = (c) => { c.S.st = null; };

    // ---------- cargas ----------
    async function loadDays(c) {
        await c.loadDays();
        const r = await c.call('GET', `/fixes?tz=${c.tzNow()}&lang=${c.L()}`);
        if (r.status === 200) X.fx = r.json;
        if (X.form && X.form.open && X.fx) pickDefault(c);
    }
    async function loadPrefs(c) {
        const r = await c.call('GET', `/prefs?lang=${c.L()}`);
        if (r.status === 200) X.prefs = r.json;
    }
    // si el formulario quedó abierto sin escoger (viene de «Ya terminé: poner mi salida»), se escoge la salida pendiente más reciente
    function pickDefault(c) {
        const list = (X.fx && X.fx.candidates) || [];
        if (!X.form) return;
        if (X.form.cand && list.some((k) => k.id === X.form.cand)) return;
        const prefer = X.form.prefer ? list.filter((k) => k.kind === X.form.prefer) : [];
        const pick = (prefer.length ? prefer : list)[prefer.length ? prefer.length - 1 : 0];
        X.form.cand = pick ? pick.id : '';
    }

    // ---------- «Mis checadas» ----------
    const rel = (c, date) => (X.fx && date === X.fx.today ? c.T('fxToday') : X.fx && date === c.addDays(X.fx.today, -1) ? c.T('fxYesterday') : c.dayText(date, true));
    function chips(c, d) {
        const T = c.T; const out = [];
        if (d.absent) out.push(['bad', T('absent')]);
        if (d.ongoing) out.push(['info', T('ongoing')]);
        if (d.noOut) out.push(['warn', T('noOut')]);
        if (d.lateMin > 0) out.push(['warn', `${T('late')} ${d.lateMin} ${T('min')}`]);
        if (d.extraMin > 0) out.push(['good', `${T('extra')} ${c.minText(d.extraMin)}`]);
        if (!(d.punches && d.punches.length)) { if (d.outside) out.push(['bad', T('fuera')]); else if (d.noLoc && !d.absent) out.push(['muted', T('noLoc')]); }
        if (d.fixed) out.push(['info', T('fxChip')]);
        return out.map(([k, s]) => `<span class="chk-chip chk-${k}">${c.esc(s)}</span>`).join('');
    }
    function fixLines(c, d, fixes) {
        const mine = fixes.filter((f) => f.date === d.date);
        if (!mine.length) return '';
        return `<ul class="cfx-lines">${mine.map((f) => {
            const line = c.T('fxLineOf', { k: c.T(f.kind === 'out' ? 'fxKOut' : 'fxKIn'), h: c.hhmm(f.time), r: c.T(`fxR_${f.reason}`) });
            const note = f.note ? ` · “${f.note}”` : '';
            const act = X.confirmDel === f.id
                ? `<span>${c.esc(c.T('fxRemoveAsk'))}</span> <button type="button" class="chk-link" data-a="p:fxdelyes:${f.id}" data-act="chk-p-fxdelyes">${c.esc(c.T('fxRemoveYes'))}</button> <button type="button" class="chk-link" data-a="p:fxdelno" data-act="chk-p-fxdelno">${c.esc(c.T('fxRemoveNo'))}</button>`
                : `<button type="button" class="chk-link" data-a="p:fxdel:${f.id}" data-act="chk-p-fxdel">${c.esc(c.T('fxRemove'))}</button>`;
            return `<li><span>${c.esc(`${line}${note}`)}</span> ${act}</li>`;
        }).join('')}</ul>`;
    }
    function formHtml(c) {
        const T = c.T; const esc = c.esc; const list = (X.fx && X.fx.candidates) || []; const f = X.form;
        if (!f || !f.open) {
            if (!X.fx) return '';
            return list.length
                ? `<button type="button" class="chk-btn cfx-open" data-a="p:fxopen" data-act="chk-p-fxopen">${c.ICONS.warn}<span>${esc(T('fxOpen'))}</span></button>`
                : `<p class="chk-muted chk-small">${esc(T('fxNothing'))}</p>`;
        }
        const cand = list.find((k) => k.id === f.cand) || list[0] || null;
        const opts2 = list.map((k) => `<option value="${esc(k.id)}"${cand && k.id === cand.id ? ' selected' : ''}>${esc(`${rel(c, k.date)} · ${T(k.kind === 'out' ? 'fxKOut' : 'fxKIn')}`)}</option>`).join('');
        const hint = cand && cand.kind === 'out' && cand.inTime ? `<small class="chk-muted">${esc(T('fxEnteredAt', { h: c.hhmm(cand.inTime) }))}</small>` : '';
        const next = cand && cand.kind === 'out' && cand.dateAlt ? `<label class="cfx-chk"><input type="checkbox" name="next"${f.next ? ' checked' : ''}><span>${esc(T('fxNextDay'))}</span></label>` : '';
        const reasons = REASONS.map((r) => `<button type="button" class="cfx-reason" role="radio" aria-checked="${f.reason === r}" data-a="p:fxreason:${r}" data-act="chk-p-fxreason">${esc(T(`fxR_${r}`))}</button>`).join('');
        const note = f.reason === 'other' ? `<label>${esc(T('fxNote'))}<input type="text" name="note" maxlength="80" autocomplete="off" value="${esc(f.note || '')}"></label>` : '';
        return `<form class="chk-form cfx-form" data-a="p:fxsave" data-act="chk-p-fxsave"><h3>${esc(T('fxTitle'))}</h3>
            <label>${esc(T('fxWhich'))}<select name="cand">${opts2}</select></label>${hint}${next}
            <label>${esc(T('fxReal'))}<input type="time" name="time" step="60" required value="${esc(f.time || '')}"></label>
            <div class="cfx-rgrp" role="radiogroup" aria-label="${esc(T('fxReason'))}"><span class="cfx-lbl">${esc(T('fxReason'))}</span><div>${reasons}</div></div>${note}
            <p class="chk-muted chk-small">${esc(T('fxMark'))}</p>
            <button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('fxSave'))}</button>
            <button type="button" class="chk-btn" data-a="p:fxcancel" data-act="chk-p-fxcancel">${esc(T('fxCancel'))}</button></form>`;
    }
    function daysHtml(c) {
        const d = c.S.days; const T = c.T; const esc = c.esc;
        if (!d) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const seg = `<div class="chk-seg" role="tablist"><button type="button" role="tab" aria-selected="${c.S.range === 'week'}" data-a="range:week">${esc(T('week'))}</button><button type="button" role="tab" aria-selected="${c.S.range === 'month'}" data-a="range:month">${esc(T('month'))}</button></div>`;
        const fixes = d.corrections || [];
        const rows = [...d.days].reverse().map((x) => `<li class="chk-day"><div class="chk-day-top"><b>${esc(c.dayText(x.date))}</b><span>${x.absent ? '—' : esc(`${x.inTime ? c.hhmm(x.inTime) : ''} → ${x.outTime ? c.hhmm(x.outTime) : '…'}`)}${!x.absent && c.outNextTag ? c.outNextTag(x) : ''}</span></div><div class="chk-day-bot"><span class="chk-total">${x.absent ? '' : esc(c.minText(x.workedMin))}</span><span class="chk-chips">${chips(c, x)}</span>${x.absent ? '' : `<button type="button" class="chk-link" data-a="where:${x.date}">${esc(T('whereBtn'))}</button>`}</div>${c.punchList ? c.punchList(x) : ''}${x.breakMin - (x.mealMin || 0) > 0 ? `<p class="chk-muted chk-small cfx-brk">${esc(T('fxBreak', { t: c.minText(x.breakMin - (x.mealMin || 0)) }))}</p>` : ''}${c.dayExtra ? c.dayExtra(d, x) : ''}${fixLines(c, x, fixes)}</li>`).join('');
        return `${notice(c)}${formHtml(c)}${seg}${rows ? `<ul class="chk-days">${rows}</ul>` : `<p class="chk-muted">${esc(T('noDays'))}</p>`}`;
    }

    // ---------- «Análisis»: días cumplidos y descansos ----------
    function statsExtra(c, d) {
        const t = d.total; const T = c.T; const esc = c.esc; const def = !!(d.jornada && d.jornada.defined);
        const kpi = (n, l, note) => `<div class="chk-kpi"><b>${esc(n)}</b><span>${esc(l)}</span>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
        const tiles = [];
        if (def) tiles.push(kpi(t.goalDays > 0 ? T('fxDoneOf', { n: t.metDays, m: t.goalDays }) : '—', T('fxDone'), T('fxDoneNote')));
        if (t.breakMin > 0) tiles.push(kpi(c.minText(t.breakMin), T('fxBreaks')));
        return tiles.length ? `<div class="chk-kpis cfx-kpis">${tiles.join('')}</div>` : '';
    }

    // ---------- «Mi jornada»: Opcionales ----------
    function optionsHtml(c) {
        const T = c.T; const esc = c.esc; const P = X.prefs;
        if (!P) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const p = P.prefs; const o = P.options;
        const sel = (name, list, cur) => `<select name="${name}" aria-label="${esc(T('fxOptTitle'))}">${list.map((h) => `<option value="${h}"${h === cur ? ' selected' : ''}>${esc(T('fxHours', { n: h }))}</option>`).join('')}</select>`;
        const sw = (name, on, label) => `<label class="cfx-sw"><input type="checkbox" role="switch" name="${name}"${on ? ' checked' : ''}><span class="cfx-knob" aria-hidden="true"></span><b>${esc(label)}</b></label>`;
        const off = P.remindersOn ? '' : `<p class="chk-notice chk-warn cfx-off" role="status">${c.ICONS.warn}<span>${esc(T('fxOptOff'))}</span></p>`;
        return `<section class="cfx-opt"><h3>${esc(T('fxOptTitle'))}</h3><p class="chk-muted">${esc(T('fxOptText'))}</p>${off}
            <form class="chk-form" data-a="p:fxprefs" data-act="chk-p-fxprefs">
              <div class="cfx-row"><label>${esc(T('fxEntry'))}<input type="time" name="entry" step="300" value="${p.entryMin === null ? '' : toHm(p.entryMin)}"></label><small class="chk-muted">${esc(T('fxEntryH'))}</small></div>
              <div class="cfx-row">${sw('forgetOn', p.forgetOn, T('fxForget'))}<small class="chk-muted">${esc(T('fxForgetH'))}</small>${sel('forgetAfterH', o.forgetAfterH, p.forgetAfterH)}</div>
              <div class="cfx-row">${sw('extraOn', p.extraOn, T('fxExtra'))}<small class="chk-muted">${esc(T('fxExtraH'))}</small>${sel('extraLimitH', o.extraLimitH, p.extraLimitH)}</div>
              <div class="cfx-row">${sw('restOn', p.restOn, T('fxRest'))}<small class="chk-muted">${esc(T('fxRestH'))}</small>${sel('restAfterH', o.restAfterH, p.restAfterH)}</div>
              <button type="submit" class="chk-btn chk-primary">${esc(T('fxOptSave'))}</button>
              <p class="chk-muted chk-small">${esc(T('fxOptHow'))}</p>
            </form></section>`;
    }

    // ---------- «Checar»: ¿Sigues trabajando? ----------
    function askHtml(c) {
        const st = c.S.st;
        if (!st || !st.ask || !st.ask.on || !st.open || st.ask.openMin < st.ask.afterH * 60 || dismissed(st.ask.inId)) return '';
        return `<div class="cfx-ask" role="group" aria-label="${c.esc(c.T('fxAskTitle'))}"><b>${c.ICONS.warn}<span>${c.esc(c.T('fxAskTitle'))}</span></b><p>${c.esc(c.T('fxAskText', { t: c.minText(st.ask.openMin) }))}</p>
            <div class="cfx-ask-b"><button type="button" class="chk-btn" data-a="p:askyes" data-act="chk-p-askyes">${c.esc(c.T('fxAskYes'))}</button><button type="button" class="chk-btn chk-primary" data-a="p:askno" data-act="chk-p-askno">${c.esc(c.T('fxAskNo'))}</button></div></div>`;
    }

    // ---------- acciones ----------
    const mine = (a) => /^(fx(open|cancel|reason|del|delno|delyes|save|prefs)|ask(yes|no))(:|$)/.test(a);
    const snap = (el) => {
        const f = el && el.closest ? el.closest('form') : null; if (!f || !X.form) return;
        const e = f.elements;
        if (e.cand) X.form.cand = e.cand.value;
        if (e.time) X.form.time = e.time.value;
        if (e.note) X.form.note = e.note.value;
        X.form.next = !!(e.next && e.next.checked);
    };
    async function click(a, el, c) {
        if (a === 'fxopen') { X.form = { open: true, cand: '', prefer: '', time: '', next: false, reason: 'forgot', note: '', actionId: newId() }; c.S.notice = null; pickDefault(c); c.draw(); return undefined; }
        if (a === 'fxcancel') { X.form = null; c.draw(); return undefined; }
        if (a.startsWith('fxreason:')) { snap(el); if (X.form) X.form.reason = REASONS.includes(a.slice(9)) ? a.slice(9) : 'forgot'; c.draw(); return undefined; }
        if (a.startsWith('fxdel:')) { X.confirmDel = Number(a.slice(6)); c.draw(); return undefined; }
        if (a === 'fxdelno') { X.confirmDel = 0; c.draw(); return undefined; }
        if (a.startsWith('fxdelyes:')) {
            const id = Number(a.slice(9)); X.confirmDel = 0;
            const r = await c.call('DELETE', `/fixes/${id}`, { tz: c.tzNow(), lang: c.L() });
            if (r.status === 200) { c.S.notice = { kind: 'ok', text: c.T('fxRemoved') }; fresh(c); await loadDays(c); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return undefined;
        }
        if (a === 'askyes') { const st = c.S.st; if (st && st.ask) write({ inId: st.ask.inId, until: Date.now() + ASK_MS }); c.draw(); return undefined; }
        if (a === 'askno') {
            X.form = { open: true, cand: '', prefer: 'out', time: '', next: false, reason: 'forgot', note: '', actionId: newId() }; c.S.notice = null;
            c.go('days'); return undefined;
        }
        return undefined;
    }
    async function submit(a, f, c) {
        if (a === 'fxprefs') {
            const e = f.elements; const entry = e.entry.value ? toMin(e.entry.value) : null;
            const body = { entryMin: entry, forgetOn: !!e.forgetOn.checked, forgetAfterH: Number(e.forgetAfterH.value), extraOn: !!e.extraOn.checked, extraLimitH: Number(e.extraLimitH.value), restOn: !!e.restOn.checked, restAfterH: Number(e.restAfterH.value), lang: c.L() };
            const r = await c.call('PUT', '/prefs', body);
            if (r.status === 200) { X.prefs = r.json; c.S.notice = { kind: 'ok', text: c.T('fxOptSaved') }; fresh(c); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return;
        }
        if (a === 'fxsave') {
            if (X.busy || !X.form) return;
            snap(f);
            const list = (X.fx && X.fx.candidates) || []; const cand = list.find((k) => k.id === X.form.cand);
            if (!cand) { c.S.notice = { kind: 'warn', text: c.T('fxNeedWhich') }; c.draw(); return; }
            if (toMin(X.form.time) === null) { c.S.notice = { kind: 'warn', text: c.T('fxNeedTime') }; c.draw(); return; }
            X.busy = true; c.S.notice = null; c.draw();
            const date = X.form.next && cand.dateAlt ? cand.dateAlt : cand.date;
            const r = await c.call('POST', '/fixes', { kind: cand.kind, date, time: X.form.time, tz: c.tzNow(), reason: X.form.reason, note: X.form.reason === 'other' ? X.form.note : '', actionId: X.form.actionId, lang: c.L() });
            X.busy = false;
            if (r.status === 201 || r.status === 200) { c.S.notice = { kind: 'ok', text: c.T('fxSaved') }; X.form = null; fresh(c); await loadDays(c); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw();
        }
    }
    return { mine, loadDays, loadPrefs, daysHtml, statsExtra, optionsHtml, askHtml, click, submit };
}
const api = { make, TEXTS, REASONS };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkFixes = api;
})();
