// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · «Mi jornada» en Mi perfil, UNA por cada tipo de registro (Daniel, 2026-12-23: «mi jornada, si es un registro, me gustaría que vaya en mi perfil… un registro de jornada por cada tipo»).
// Este archivo NO hace nada al cargarse: solo define `window.ChkJor`; mi-chk.js lo arma. Cada registro se edita con chk-plan.js (semana, catorcena, quincena o mes, con la hora de comida). Si el grupo o la empresa ya
// pusieron el horario, se enseña el suyo (solo lectura), y abajo el año que armó su negocio (descansos, festivos, vacaciones…).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cj_intro: 'Qué días y en qué horario trabajas. Cada tipo de registro tiene la suya: con ella se mide tu avance y tu tiempo extra.',
        cj_from_group: 'Del grupo', cj_team_ro: 'El año lo marca quien administra el grupo. Aquí solo lo ves; si algo no está bien, avísale.', cj_from_hr: 'De RH', cj_missing: 'Falta', cj_week: '{t} a la semana', cj_rest: 'Descanso', cj_loading: 'Cargando tu jornada…', cj_retry: 'Volver a intentar', cj_fail: 'No pudimos traer tu jornada.',
        cj_team_h: 'La pone quien administra «{g}»', cj_own_h: 'La pones tú en tu grupo «{g}»', cj_own_btn: 'Cambiarla en Administrar grupo', cj_hr_h: 'La pone RH de {b}', cj_which: 'De cuál negocio', cj_hr_none: '{b} todavía no te asignó turno.',
        cj_d0: 'Lunes', cj_d1: 'Martes', cj_d2: 'Miércoles', cj_d3: 'Jueves', cj_d4: 'Viernes', cj_d5: 'Sábado', cj_d6: 'Domingo',
        m_chk_j_open: 'Abre «Mi jornada» en tu perfil.', m_chk_j_open_e: 'Para poner tus horas de Trabajos.', m_chk_j_type: 'Elige de cuál registro es la jornada.', m_chk_j_type_e: '«Empleos» enseña el turno que te puso RH.',
        m_chk_j_team: 'Abre «Administrar grupo» para cambiar el horario.', m_chk_j_team_e: 'Ahí pones las horas del grupo.', m_chk_j_link: 'Elige de cuál negocio quieres ver el año.', m_chk_j_link_e: 'Trabajas en dos lugares: cada uno tiene su calendario.', m_chk_j_back: 'Regresa a donde estabas.', m_chk_j_back_e: 'A Mi perfil o al Checador, según de dónde llegaste.', m_chk_j_retry: 'Vuelve a pedir los datos.', m_chk_j_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        cj_intro: 'Which days and hours you work. Each kind of record has its own: it measures your progress and overtime.',
        cj_from_group: 'Group', cj_team_ro: 'Whoever runs the group marks the year. You can only view it here; if something is wrong, tell them.', cj_from_hr: 'From HR', cj_missing: 'Missing', cj_week: '{t} a week', cj_rest: 'Rest', cj_loading: 'Loading your schedule…', cj_retry: 'Try again', cj_fail: 'We could not load your schedule.',
        cj_team_h: 'Set by whoever runs “{g}”', cj_own_h: 'You set it in your group “{g}”', cj_own_btn: 'Change it in Manage group', cj_hr_h: 'Set by HR of {b}', cj_which: 'Which business', cj_hr_none: '{b} has not assigned you a shift yet.',
        cj_d0: 'Monday', cj_d1: 'Tuesday', cj_d2: 'Wednesday', cj_d3: 'Thursday', cj_d4: 'Friday', cj_d5: 'Saturday', cj_d6: 'Sunday',
        m_chk_j_open: 'Opens “My schedule” in your profile.', m_chk_j_open_e: 'To set your hours for Gigs.', m_chk_j_type: 'Choose which record the schedule belongs to.', m_chk_j_type_e: '“Jobs” shows the shift HR gave you.',
        m_chk_j_team: 'Opens “Manage group” to change the schedule.', m_chk_j_team_e: 'There you set the group hours.', m_chk_j_link: 'Choose which business’s year to see.', m_chk_j_link_e: 'You work at two places: each has its own calendar.', m_chk_j_back: 'Goes back to where you were.', m_chk_j_back_e: 'To My profile or the time clock, depending on where you came from.', m_chk_j_retry: 'Asks for the data again.', m_chk_j_retry_e: 'When the signal is back.',
    },
};

const TYPES = ['personal', 'team', 'biz', 'jobs'];

window.ChkJor = { make(H, O) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const X = { type: 'personal', data: null, loading: false, fail: false, seq: 0, edit: false, link: 0 };
    // el editor de la jornada propia (chk-plan.js); al guardar se vuelven a pedir los resúmenes de las pestañas
    const plan = window.ChkPlan.make(H, { saved: () => { if (O.saved) O.saved(); X.edit = false; load(); if (year) year.stale(); window.scrollTo(0, 0); } });
    // «Tu año» (chk-year.js): los días festivos, vacaciones… Al marcar, los resúmenes se vuelven a pedir
    const year = window.ChkYear && typeof window.ChkYear.make === 'function' ? window.ChkYear.make(H, { changed: () => { if (O.saved) O.saved(); } }) : null;
    // el año que armó el negocio: el mismo dibujo, solo para leer
    const bizYear = window.ChkYear && typeof window.ChkYear.make === 'function' ? window.ChkYear.make(H, { readOnly: true, source: (id, y, tz) => `/chk/${encodeURIComponent(id)}/year?y=${y}&tz=${tz}` }) : null;
    // el año de un grupo donde checo, como me toca (lo marca quien administra)
    const teamYear = window.ChkYear && typeof window.ChkYear.make === 'function' ? window.ChkYear.make(H, { readOnly: true, source: (id, y, tz) => `/chkt/g/${encodeURIComponent(id)}/year?y=${y}&tz=${tz}`, note: () => T('cj_team_ro') }) : null;
    const teamShown = () => { const d = X.data; if (current() !== 'team' || !d || X.fail || !d.member.length) return null; return d.member[X.link] || d.member[0]; };
    const bizShown = () => { const d = X.data; if (current() !== 'biz' || !d || X.fail || mine('biz')) return null; return d.biz[X.link] || d.biz[0] || null; };
    const drop = () => {};
    const reset = () => { plan.reset(); if (year) year.reset(); if (bizYear) bizYear.reset(); if (teamYear) teamYear.reset(); Object.assign(X, { type: 'personal', data: null, loading: false, fail: false, edit: false, link: 0 }); X.seq += 1; };
    // sin Checador personal (solo empleo o grupo) no hay nada propio que capturar: se ve lo que puso su negocio o su grupo
    const modes = () => TYPES.filter((t) => O.modes().includes(t) && (O.persAccess() || t === 'biz' || (t === 'team' && official(t))));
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
            const own = O.persAccess();
            const [kinds, personal, groups] = await Promise.all([own ? get('/chkp/jornadas') : null, own ? get('/chkp/jornada') : null, O.modes().includes('team') ? get('/chkt/groups') : null]);
            out.kinds = (kinds && kinds.kinds) || {}; out.personal = (personal && personal.jornada) || null;
            if (groups && !groups.failed) {
                for (const g of (groups.member || []).slice(0, 3)) { const r = await get(`/chkt/g/${encodeURIComponent(g.id)}/rules`); if (!r.failed && r.schedule && r.schedule.defined) out.member.push({ id: g.id, name: g.name, schedule: r.schedule }); }
                for (const g of (groups.owned || []).slice(0, 3)) { const r = await get(`/chkt/groups/${encodeURIComponent(g.id)}`); if (!r.failed && r.schedule && r.schedule.defined) out.owned.push({ id: g.id, name: g.name, schedule: r.schedule }); }
            }
            if (has.includes('biz')) for (const l of (O.links() || []).slice(0, 5)) { const r = await get(`/chk/${encodeURIComponent(l.id)}/state?tz=${-new Date().getTimezoneOffset()}`); out.biz.push({ id: l.id, name: l.business, shift: r.failed ? null : r.shift || null }); }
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
    // ¿este registro lo edita la persona? (no, si su grupo o su empresa ya pusieron el horario)
    const mine = (t) => O.persAccess() && (t === 'personal' || (!!X.data && !X.fail && !official(t)));
    // ¿ya tiene jornada propia de ese registro?
    const has = (t) => !!X.data && !!(t === 'personal' ? X.data.personal && X.data.personal.defined : X.data.kinds[t] && X.data.kinds[t].defined);
    // qué se ve: 'year' (con su horario arriba) · 'edit' (su horario) · 'new' (todavía no tiene: el horario y debajo su año)
    const screen = (t) => (!year ? 'edit' : !X.data ? 'wait' : !has(t) ? 'new' : X.edit ? 'edit' : 'year');
    function body(t) {
        if (mine(t)) {
            const s = screen(t);
            if (s === 'wait') return `<p class="chk-muted" role="status">${esc(T('cj_loading'))}</p>`;
            if (s === 'year') return year.view(t, { summary: true });
            const back = s === 'edit' && year ? `<button type="button" class="chk-link chky-back" data-act="chk-j-view">‹ ${esc(T('cy_back'))}</button>` : '';
            return `${back}${plan.view(t)}${s === 'new' ? year.view(t) : ''}`;
        }
        const d = X.data;
        if (!d) return `<p class="chk-muted" role="status">${esc(T('cj_loading'))}</p>`;
        if (X.fail) return `<p class="chk-muted">${esc(T('cj_fail'))}</p><button type="button" class="mi-btn ghost" data-act="chk-j-retry">${esc(T('cj_retry'))}</button>`;
        if (t === 'team' && official(t)) {
            const shownG = teamShown();
            const pickG = d.member.length > 1 && shownG ? `<div class="chkj-types" role="group">${d.member.map((g, i) => `<button type="button" data-act="chk-j-link" data-v="${i}" aria-pressed="${g === shownG}"><span>${esc(g.name)}</span></button>`).join('')}</div>` : '';
            const yearG = teamYear && shownG ? pickG + teamYear.view(shownG.id, { by: shownG.name }) : '';
            return d.member.map((g) => `<section class="mi-card"><h3>${esc(T('cj_team_h', { g: g.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(sum(g.schedule.minutes)) }))}</p>${weekList(g.schedule.minutes, g.schedule.starts)}</section>`).join('')
                + d.owned.map((g) => `<section class="mi-card"><h3>${esc(T('cj_own_h', { g: g.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(sum(g.schedule.minutes)) }))}</p>${weekList(g.schedule.minutes, g.schedule.starts)}<button type="button" class="mi-btn ghost block" data-act="chk-j-team" data-id="${esc(g.id)}">${esc(T('cj_own_btn'))}</button></section>`).join('') + yearG;
        }
        if (t === 'biz') {
            const cards = d.biz.map((b) => {
                if (!b.shift) return `<section class="mi-card"><p class="chk-muted">${esc(T('cj_hr_none', { b: b.name }))}</p></section>`;
                const len = (b.shift.endMin - b.shift.startMin + 1440) % 1440; const list = b.shift.dayList || [];
                return `<section class="mi-card"><h3>${esc(T('cj_hr_h', { b: b.name }))}</h3><p class="chk-muted">${esc(T('cj_week', { t: hm(len * list.length) }))}</p>${weekList([0, 1, 2, 3, 4, 5, 6].map((i) => (list.includes(i) ? len : 0)), [0, 1, 2, 3, 4, 5, 6].map(() => b.shift.startMin))}</section>`;
            }).join('');
            const shown = bizShown();
            const pick = d.biz.length > 1 && shown ? `<div class="chkj-types" role="group" aria-label="${esc(T('cj_which'))}">${d.biz.map((b, i) => `<button type="button" data-act="chk-j-link" data-v="${i}" aria-pressed="${b === shown}"><span>${esc(b.name)}</span></button>`).join('')}</div>` : '';
            return cards + pick + (bizYear && shown ? bizYear.view(shown.id, { by: shown.name }) : '');
        }
        return '';
    }
    function view() {
        const has = modes(); const t = current();
        const tabs = `<div class="chkj-types" role="group">${has.map((k) => `<button type="button" data-act="chk-j-type" data-v="${k}" aria-pressed="${k === t}"><span>${esc(T(`ch_t_${k}`))}</span><small>${esc(subOf(k))}</small></button>`).join('')}</div>`;
        return `<div class="chk chkh chkj"><p class="chk-muted">${esc(T('cj_intro'))}</p>${tabs}${body(t)}</div>`;
    }
    function afterRender() {
        if (!X.data && !X.loading) load();
        const t = current(); if (bizShown() && bizYear) bizYear.bind(); if (teamShown() && teamYear) teamYear.bind();
        if (!mine(t)) return;
        const s = screen(t);
        if (s === 'edit' || s === 'new') plan.bind(t);
        if (year && (s === 'year' || s === 'new')) year.bind();
    }
    // al entrar a la pantalla: datos de ahora
    function enter(type) { plan.reset(); if (year) year.enter(); if (bizYear) bizYear.enter(); if (teamYear) teamYear.enter(); X.link = 0; X.data = null; X.loading = false; X.fail = false; X.edit = false; X.seq += 1; if (type && TYPES.includes(type)) X.type = type; }
    async function click(act, el) {
        if (/^chk-j-pl-/.test(act)) { await plan.click(current(), act, el); return; }
        if (act === 'chk-j-type') { const v = el.dataset.v; if (v !== X.type) { X.type = v; X.edit = false; H.render(); } return; }
        if (act === 'chk-j-edit' || act === 'chk-j-view') { X.edit = act === 'chk-j-edit'; H.render(); window.scrollTo(0, 0); return; }
        if (act === 'chk-j-link') { X.link = Number(el.dataset.v) || 0; H.render(); return; }
        if (/^chk-y-/.test(act)) { const y = current() === 'biz' && bizShown() ? bizYear : current() === 'team' && teamShown() ? teamYear : year; if (y) await y.click(act, el); return; }
        if (act === 'chk-j-retry') { enter(); H.render(); return; }
        if (act === 'chk-j-team') { O.openTeam(Number(el.dataset.id) || 0); return; }
    }
    return { view, afterRender, enter, click, reset, drop, modal: (m) => (year ? year.modal(m) : ''), summary: () => (X.data && O.persAccess() ? subOf('personal') : '') };
} };
})();
