// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · «Mi jornada» en Mi perfil, UNA por cada tipo de registro (Daniel, 2026-12-23: «mi jornada, si es un registro, me gustaría que vaya en mi perfil… un registro de jornada por cada tipo»).
// Este archivo NO hace nada al cargarse: solo define `window.ChkJor`; mi-chk.js lo arma. La personal es la de siempre (con «Mis lugares» y sus opciones): se arma con ChkMine sobre /chkp. Si el grupo o la empresa ya
// pusieron el horario, se enseña el suyo (solo lectura); si no, la persona pone el suyo (/chkp/jornadas/:kind).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cj_intro: 'Cuántas horas esperas trabajar cada día. Cada tipo de registro tiene la suya: con ella se mide tu avance y tu tiempo extra.',
        cj_from_group: 'Del grupo', cj_from_hr: 'De RH', cj_missing: 'Falta', cj_week: '{t} a la semana', cj_rest: 'Descanso', cj_loading: 'Cargando tu jornada…', cj_retry: 'Volver a intentar', cj_fail: 'No pudimos traer tu jornada.',
        cj_team_h: 'La pone quien administra «{g}»', cj_own_h: 'La pones tú en tu grupo «{g}»', cj_own_btn: 'Cambiarla en Administrar grupo', cj_hr_h: 'La pone RH de {b}', cj_hr_none: '{b} todavía no te asignó turno.',
        cj_mine_team: 'Tu meta para Equipo', cj_mine_biz: 'Tu meta para Empleos', cj_mine_jobs: 'Tu meta para Trabajos', cj_mine_p: 'Pon cuántas horas quieres trabajar cada día.',
        cj_quick: 'Atajo', cj_hours: 'Horas por día', cj_days: 'Días', cj_apply: 'Aplicar', cj_mf: 'Lunes a viernes', cj_ms: 'Lunes a sábado', cj_allw: 'Todos los días', cj_save: 'Guardar', cj_saved: 'Tu jornada quedó guardada.',
        cj_d0: 'Lunes', cj_d1: 'Martes', cj_d2: 'Miércoles', cj_d3: 'Jueves', cj_d4: 'Viernes', cj_d5: 'Sábado', cj_d6: 'Domingo',
        m_chk_j_open: 'Abre «Mi jornada» en tu perfil.', m_chk_j_open_e: 'Para poner tus horas de Trabajos.', m_chk_j_type: 'Elige de cuál registro es la jornada.', m_chk_j_type_e: '«Empleos» enseña el turno que te puso RH.',
        m_chk_j_fill: 'Llena los días de un jalón.', m_chk_j_fill_e: '8 horas, lunes a viernes.', m_chk_j_save: 'Guarda tu jornada de ese registro.', m_chk_j_save_e: 'Desde hoy tus gráficos la usan.', m_chk_j_team: 'Abre «Administrar grupo» para cambiar el horario.', m_chk_j_team_e: 'Ahí pones las horas del grupo.', m_chk_j_back: 'Regresa a donde estabas.', m_chk_j_back_e: 'A Mi perfil o al Checador, según de dónde llegaste.', m_chk_j_retry: 'Vuelve a pedir los datos.', m_chk_j_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        cj_intro: 'How many hours you expect to work each day. Each kind of record has its own: it measures your progress and overtime.',
        cj_from_group: 'Group', cj_from_hr: 'From HR', cj_missing: 'Missing', cj_week: '{t} a week', cj_rest: 'Rest', cj_loading: 'Loading your schedule…', cj_retry: 'Try again', cj_fail: 'We could not load your schedule.',
        cj_team_h: 'Set by whoever runs “{g}”', cj_own_h: 'You set it in your group “{g}”', cj_own_btn: 'Change it in Manage group', cj_hr_h: 'Set by HR of {b}', cj_hr_none: '{b} has not assigned you a shift yet.',
        cj_mine_team: 'Your goal for Team', cj_mine_biz: 'Your goal for Jobs', cj_mine_jobs: 'Your goal for Gigs', cj_mine_p: 'Set how many hours you want to work each day.',
        cj_quick: 'Shortcut', cj_hours: 'Hours per day', cj_days: 'Days', cj_apply: 'Apply', cj_mf: 'Monday to Friday', cj_ms: 'Monday to Saturday', cj_allw: 'Every day', cj_save: 'Save', cj_saved: 'Your schedule was saved.',
        cj_d0: 'Monday', cj_d1: 'Tuesday', cj_d2: 'Wednesday', cj_d3: 'Thursday', cj_d4: 'Friday', cj_d5: 'Saturday', cj_d6: 'Sunday',
        m_chk_j_open: 'Opens “My schedule” in your profile.', m_chk_j_open_e: 'To set your hours for Gigs.', m_chk_j_type: 'Choose which record the schedule belongs to.', m_chk_j_type_e: '“Jobs” shows the shift HR gave you.',
        m_chk_j_fill: 'Fills the days at once.', m_chk_j_fill_e: '8 hours, Monday to Friday.', m_chk_j_save: 'Saves the schedule of that record.', m_chk_j_save_e: 'Your charts use it from today.', m_chk_j_team: 'Opens “Manage group” to change the schedule.', m_chk_j_team_e: 'There you set the group hours.', m_chk_j_back: 'Goes back to where you were.', m_chk_j_back_e: 'To My profile or the time clock, depending on where you came from.', m_chk_j_retry: 'Asks for the data again.', m_chk_j_retry_e: 'When the signal is back.',
    },
};

const TYPES = ['personal', 'team', 'biz', 'jobs'];
const STEPS = (() => { const a = [0]; for (let m = 30; m <= 960; m += 30) a.push(m); return a; })();

window.ChkJor = { make(H, O) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const X = { type: 'personal', data: null, loading: false, fail: false, busy: false, fillH: 480, fillD: 'mf', ctl: null, seq: 0 };
    const drop = () => { if (X.ctl) X.ctl.destroy(); X.ctl = null; };
    const reset = () => { drop(); Object.assign(X, { type: 'personal', data: null, loading: false, fail: false, busy: false }); X.seq += 1; };
    const modes = () => TYPES.filter((t) => O.modes().includes(t));
    const inView = () => S.tab === 'me' && S.view === 'me-pf-jor';
    const paint = () => { if (inView() && !S.modal) H.render(); };
    const hm = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(H.locale(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const sum = (a) => (a || []).reduce((x, y) => x + y, 0);
    const current = () => (modes().includes(X.type) ? X.type : modes()[0]);

    async function get(path) { try { return await H.api('GET', path); } catch (e) { if (e && e.code === 'UNAUTHENTICATED') { H.fail(e, true); throw e; } return { failed: true }; } }
    async function load() {
        if (X.loading) return; X.loading = true; const seq = X.seq;
        try {
            const has = modes(); const out = { kinds: {}, personal: null, member: [], owned: [], biz: [] };
            const [kinds, personal, groups] = await Promise.all([get('/chkp/jornadas'), get('/chkp/jornada'), has.includes('team') ? get('/chkt/groups') : null]);
            out.kinds = (kinds && kinds.kinds) || {}; out.personal = (personal && personal.jornada) || null;
            if (groups && !groups.failed) {
                for (const g of (groups.member || []).slice(0, 3)) { const r = await get(`/chkt/g/${encodeURIComponent(g.id)}/rules`); if (!r.failed && r.schedule && r.schedule.defined) out.member.push({ name: g.name, schedule: r.schedule }); }
                for (const g of (groups.owned || []).slice(0, 3)) { const r = await get(`/chkt/groups/${encodeURIComponent(g.id)}`); if (!r.failed && r.schedule && r.schedule.defined) out.owned.push({ id: g.id, name: g.name, schedule: r.schedule }); }
            }
            if (has.includes('biz')) for (const l of (O.links() || []).slice(0, 5)) { const r = await get(`/chk/${encodeURIComponent(l.id)}/state?tz=${-new Date().getTimezoneOffset()}`); out.biz.push({ name: l.business, shift: r.failed ? null : r.shift || null }); }
            if (seq !== X.seq) return;
            X.data = out; X.fail = !!(kinds && kinds.failed);
        } catch { /* la sesión ya no vale */ }
        X.loading = false; paint();
    }

    const official = (t) => { const d = X.data; if (!d) return false; return t === 'team' ? !!(d.member.length || d.owned.length) : t === 'biz' ? d.biz.some((b) => b.shift) : false; };
    function subOf(t) {
        const d = X.data; if (!d) return '…';
        if (official(t)) return T(t === 'team' ? 'cj_from_group' : 'cj_from_hr');
        const min = t === 'personal' ? (d.personal && d.personal.weekMin) || 0 : (d.kinds[t] && d.kinds[t].weekMin) || 0;
        return min ? hm(min) : T('cj_missing');
    }
    const weekList = (minutes, starts) => `<ul class="chkj-week">${minutes.map((m, i) => `<li><span>${esc(T(`cj_d${i}`))}</span><b>${m ? esc(starts ? `${clock(starts[i])} – ${clock(starts[i] + m)}` : hm(m)) : esc(T('cj_rest'))}</b></li>`).join('')}</ul>`;
    function grid(t) {
        const j = (X.data.kinds && X.data.kinds[t]) || { minutes: [0, 0, 0, 0, 0, 0, 0], weekMin: 0, defined: false };
        const sel = (name, value) => `<select name="${name}">${(STEPS.includes(value) ? STEPS : [...STEPS, value].sort((a, b) => a - b)).map((m) => `<option value="${m}"${m === value ? ' selected' : ''}>${esc(m ? hm(m) : T('cj_rest'))}</option>`).join('')}</select>`;
        return `<section class="mi-card"><h3>${esc(T(`cj_mine_${t}`))}</h3><p class="chk-muted">${esc(T('cj_mine_p'))}</p><form id="mi-chk-j-form" class="chk-form" data-kind="${t}"><h4>${esc(T('cj_quick'))}</h4>
            <div class="chkp-quick"><label>${esc(T('cj_hours'))}<select name="qh">${[120, 240, 360, 420, 480, 540, 600, 720].map((m) => `<option value="${m}"${m === X.fillH ? ' selected' : ''}>${esc(hm(m))}</option>`).join('')}</select></label>
            <label>${esc(T('cj_days'))}<select name="qd">${[['mf', 'cj_mf'], ['ms', 'cj_ms'], ['all', 'cj_allw']].map(([v, k]) => `<option value="${v}"${v === X.fillD ? ' selected' : ''}>${esc(T(k))}</option>`).join('')}</select></label>
            <button type="button" class="chk-btn" data-act="chk-j-fill">${esc(T('cj_apply'))}</button></div>
            ${j.minutes.map((m, i) => `<label class="chkp-jrow"><span>${esc(T(`cj_d${i}`))}</span>${sel(`m${i}`, m)}</label>`).join('')}
            ${j.defined ? `<p class="chk-muted chk-small">${esc(T('cj_week', { t: hm(j.weekMin) }))}</p>` : ''}<button type="submit" class="chk-btn" data-act="chk-j-save" ${X.busy ? 'disabled' : ''}>${esc(T('cj_save'))}</button></form></section>`;
    }
    function body(t) {
        if (t === 'personal') return '<div id="chk-jor-host" class="chk-main"></div>';
        const d = X.data;
        if (!d) return `<p class="chk-muted" role="status">${esc(T('cj_loading'))}</p>`;
        if (X.fail) return `<p class="chk-muted">${esc(T('cj_fail'))}</p><button type="button" class="mi-btn ghost" data-act="chk-j-retry">${esc(T('cj_retry'))}</button>`;
        if (t === 'team' && official(t)) {
            return d.member.map((g) => `<section class="mi-card"><h3>${esc(T('cj_team_h', { g: g.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(sum(g.schedule.minutes)) }))}</p>${weekList(g.schedule.minutes, g.schedule.starts)}</section>`).join('')
                + d.owned.map((g) => `<section class="mi-card"><h3>${esc(T('cj_own_h', { g: g.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(sum(g.schedule.minutes)) }))}</p>${weekList(g.schedule.minutes, g.schedule.starts)}<button type="button" class="mi-btn ghost block" data-act="chk-j-team" data-id="${esc(g.id)}">${esc(T('cj_own_btn'))}</button></section>`).join('');
        }
        if (t === 'biz' && official(t)) {
            return d.biz.map((b) => {
                if (!b.shift) return `<section class="mi-card"><p class="chk-muted">${esc(T('cj_hr_none', { b: b.name }))}</p></section>`;
                const len = (b.shift.endMin - b.shift.startMin + 1440) % 1440; const list = b.shift.dayList || [];
                return `<section class="mi-card"><h3>${esc(T('cj_hr_h', { b: b.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(len * list.length) }))}</p>${weekList([0, 1, 2, 3, 4, 5, 6].map((i) => (list.includes(i) ? len : 0)), [0, 1, 2, 3, 4, 5, 6].map(() => b.shift.startMin))}</section>`;
            }).join('');
        }
        return grid(t);
    }
    function view() {
        const has = modes(); const t = current();
        const tabs = `<div class="chkj-types" role="group">${has.map((k) => `<button type="button" data-act="chk-j-type" data-v="${k}" aria-pressed="${k === t}"><span>${esc(T(`ch_t_${k}`))}</span><small>${esc(subOf(k))}</small></button>`).join('')}</div>`;
        return `<div class="chk chkh chkj"><p class="chk-muted">${esc(T('cj_intro'))}</p>${tabs}${body(t)}</div>`;
    }
    function afterRender() {
        if (!X.data && !X.loading) load();
        const host = document.getElementById('chk-jor-host'); if (!host || !window.ChkMine || !window.ChkPersonal) return;
        if (!X.ctl) { X.ctl = window.ChkMine.mount(host, O.personalAdapter()); X.ctl.go('time'); } else X.ctl.attach(host);
    }
    // al entrar a la pantalla: datos de ahora (y la personal se vuelve a armar)
    function enter(type) { drop(); X.data = null; X.loading = false; X.fail = false; X.seq += 1; if (type && TYPES.includes(type)) X.type = type; }
    async function click(act, el) {
        if (act === 'chk-j-type') { const v = el.dataset.v; if (v !== X.type) { X.type = v; if (v === 'personal') enter('personal'); H.render(); } return; }
        if (act === 'chk-j-retry') { enter(); H.render(); return; }
        if (act === 'chk-j-team') { O.openTeam(Number(el.dataset.id) || 0); return; }
        if (act === 'chk-j-fill') {
            const f = el.closest('form'); const h = Number(f.elements.qh.value); const mode = f.elements.qd.value; X.fillH = h; X.fillD = mode;
            const on = mode === 'all' ? 7 : mode === 'ms' ? 6 : 5;
            for (let i = 0; i < 7; i += 1) f.elements[`m${i}`].value = String(i < on ? h : 0);
        }
    }
    async function submit(form) {
        if (X.busy) return; const kind = form.dataset.kind;
        const minutes = [0, 1, 2, 3, 4, 5, 6].map((i) => Number(form.elements[`m${i}`].value));
        X.busy = true;
        try { const r = await H.api('PUT', `/chkp/jornadas/${kind}`, { minutes, lang: H.lang() }); if (X.data) X.data.kinds = r.kinds; H.toast(T('cj_saved')); } catch (e) { if (!H.fail(e, true)) H.toast(H.errText(e)); }
        X.busy = false; paint();
    }
    return { view, afterRender, enter, click, submit, reset, drop, summary: () => (X.data ? subOf('personal') : '') };
} };
})();
