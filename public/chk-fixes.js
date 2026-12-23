// ---------------------------------------------------------------------------
// CHECADOR PERSONAL · pasos 2 y 4 (Daniel, 2026-12-22: «Sigue con los pasos 2 a 5 del Checador»). Lo que SOLO tiene la persona en Umbral (App 2, /mi), encima de «Mis checadas», «Análisis» y «Mi jornada»:
//   · «Análisis»: «Días cumplidos» (positivo, sin regaños ni puntos) y los descansos del periodo.
//   · «Mi jornada»: el recuadro «Opcionales · todo apagado» (hora de entrada, aviso de tiempo extra, recordatorio de descanso y «Pregúntame si se me olvida checar»). Las cifras son OPCIONES CERRADAS de ejemplo [POR DEFINIR por Daniel].
// Este archivo NO hace nada al cargarse: solo define window.ChkFixes; chk-personal.js lo arma (nunca en el Checador de EQUIPO) y se lo da a ChkMine por su complemento. Todo lo que viene del servidor pasa por esc().
// Nada de esto es nómina ni calcula sueldos; nadie más lo ve: ni el negocio ni el equipo de SGN.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        fxDone: 'Días cumplidos',
        fxDoneOf: '{n} de {m}',
        fxDoneNote: 'Cuentan los días en que llegaste a tus horas. Sin presión: no hay regaños ni puntos.',
        fxBreaks: 'Descansos',
        fxColBreak: 'Descanso',
        fxOptTitle: 'Opcionales · todo apagado',
        fxOptText: 'Nada de esto funciona hasta que tú lo prendas. Son avisos tuyos, para cuidarte: no se comparten con nadie.',
        fxOptOff: 'SGN todavía no abre los avisos de olvido. Puedes dejar tus opciones listas: empezarán a funcionar cuando los abra.',
        fxEntry: 'Mi hora de entrada',
        fxEntryH: 'Sirve para avisarte si se te pasó checar. Déjala vacía si no la quieres.',
        fxForget: 'Pregúntame si se me olvida checar',
        fxForgetH: '«¿Ya checaste hoy?» (necesita tu hora de entrada) y «¿Sigues trabajando?» cuando tu turno lleva este tiempo abierto:',
        fxExtra: 'Avísame si paso de cierto tiempo extra a la semana',
        fxExtraH: 'Un aviso tuyo, para cuidarte. Una vez por semana, como mucho:',
        fxRest: 'Recuérdame descansar',
        fxRestH: 'Un aviso corto después de tantas horas seguidas:',
        fxOptSave: 'Guardar mis opciones',
        fxOptSaved: 'Tus opciones quedaron guardadas.',
        fxOptHow: 'Los avisos llegan a tu teléfono solo si los prendes aquí y escoges un nivel en Cuenta › Notificaciones › Checador. Nunca llevan nombres ni dinero. «Mi jornada» no calcula sueldo.',
        fxHours: '{n} h',
    },
    en: {
        fxDone: 'Days met',
        fxDoneOf: '{n} of {m}',
        fxDoneNote: 'Days you reached your hours count. No pressure: no scolding and no points.',
        fxBreaks: 'Breaks',
        fxColBreak: 'Break',
        fxOptTitle: 'Optional · everything off',
        fxOptText: 'None of this works until you turn it on. They are your own reminders, to look after you: they are not shared with anyone.',
        fxOptOff: 'SGN has not opened the forgot-to-clock reminders yet. You can leave your options ready: they start working when it does.',
        fxEntry: 'My start time',
        fxEntryH: 'Used to warn you if you forgot to clock. Leave it empty if you do not want it.',
        fxForget: 'Ask me if I forget to clock',
        fxForgetH: '“Did you clock in today?” (needs your start time) and “Are you still working?” when your shift has been open this long:',
        fxExtra: 'Warn me if I go over some overtime in a week',
        fxExtraH: 'Your own reminder, to look after you. Once a week at most:',
        fxRest: 'Remind me to rest',
        fxRestH: 'A short reminder after this many hours in a row:',
        fxOptSave: 'Save my options',
        fxOptSaved: 'Your options were saved.',
        fxOptHow: 'Reminders reach your phone only if you turn them on here and pick a level in Account › Notifications › Time clock. They never carry names or money. “My schedule” does not calculate pay.',
        fxHours: '{n} h',
    },
};
const toMin = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const toHm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

function make(opts = {}) {
    const X = { prefs: null };
    // ---------- cargas ----------
    async function loadPrefs(c) {
        const r = await c.call('GET', `/prefs?lang=${c.L()}`);
        if (r.status === 200) X.prefs = r.json;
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

    // ---------- acciones ----------
    const mine = (a) => a === 'fxprefs';
    async function click() { return undefined; }
    async function submit(a, f, c) {
        if (a !== 'fxprefs') return;
        const e = f.elements; const entry = e.entry.value ? toMin(e.entry.value) : null;
        const body = { entryMin: entry, forgetOn: !!e.forgetOn.checked, forgetAfterH: Number(e.forgetAfterH.value), extraOn: !!e.extraOn.checked, extraLimitH: Number(e.extraLimitH.value), restOn: !!e.restOn.checked, restAfterH: Number(e.restAfterH.value), lang: c.L() };
        const r = await c.call('PUT', '/prefs', body);
        if (r.status === 200) { X.prefs = r.json; c.S.notice = { kind: 'ok', text: c.T('fxOptSaved') }; c.S.st = null; } else c.S.notice = { kind: 'bad', text: c.errText(r) };
        c.draw();
    }
    return { mine, loadPrefs, statsExtra, optionsHtml, click, submit };
}
const api = { make, TEXTS };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkFixes = api;
})();
