// ---------------------------------------------------------------------------
// CHECADOR en la Web · el CALENDARIO DEL AÑO que arma la empresa (Daniel, 2026-12-23: «la empresa también debe de hacer y mostrarme a mí como empleado cuál es la jornada y todo el año los días de descanso
// y demás»). Vive en «Turnos»: se elige «Toda la empresa» o una persona, se toca un día y se dice qué es. Cada persona lo ve (sin poder cambiarlo) solo en su Umbral.
// Arriba de la tabla salen los avisos de «falta algo»: quién sigue sin turno y, en diciembre, que no se ha armado el año que sigue.
// Este archivo no hace nada al cargarse: Chk.js llama a ChkCal.show() cuando ya hay sesión y permisos. Los datos y las reglas son del servidor (endChecadorRoutes.js).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const MARKS = ['work', 'rest', 'obl', 'fes', 'asu', 'vac', 'inc', 'per'];
const COMPANY = ['work', 'rest', 'obl', 'fes', 'asu', 'vac'];
const LETTER = { obl: 'O', fes: 'F', asu: 'A', vac: 'V', inc: 'I', per: 'P' };
const FAM = { work: 'w', rest: 'r', obl: 'c', fes: 'c', asu: 'c', vac: 'p', inc: 'p', per: 'p' };

const pad = (n) => String(n).padStart(2, '0');
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dowOf = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
const monthDays = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

let A = null; // { C, url, fail }
// en diciembre se abre el año que sigue: es el que hay que preparar
const X = { open: false, year: new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0), userId: 0, data: null, seq: 0 };

const host = () => document.getElementById('chkc');
const t = (k, p) => A.C.t(k, p);
const esc = (s) => A.C.esc(s);
const fmt = (ymd, o) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString(A.C.lang(), { timeZone: 'UTC', ...o });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const thisYear = () => new Date().getFullYear();

function markOf(D, date) {
    if (D.marks[date]) return D.marks[date];
    if (D.company[date]) return D.company[date];
    if (D.official.includes(date)) return 'obl';
    const c = D.days[Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${D.year}-01-01T00:00:00Z`)) / 86400000)];
    return c === 'w' ? 'work' : c === 'r' ? 'rest' : '';
}

function monthHtml(D, m) {
    const first = `${D.year}-${pad(m)}-01`;
    const head = [0, 1, 2, 3, 4, 5, 6].map((i) => `<i aria-hidden="true">${esc(cap(fmt(addDays('2024-01-01', i), { weekday: 'narrow' })))}</i>`).join('');
    let cells = '<span></span>'.repeat(dowOf(first));
    for (let d = 1; d <= monthDays(D.year, m); d += 1) {
        const date = `${D.year}-${pad(m)}-${pad(d)}`; const mark = markOf(D, date);
        const label = `${cap(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }))}${mark ? `: ${t(`main.chkMark_${mark}`)}` : ''}`;
        const own = D.userId && D.marks[date] ? ' own' : '';
        cells += `<button type="button" class="chkc-d${mark ? ` f-${FAM[mark]}` : ''}${own}" data-date="${date}" data-help-key="chkCalDay" aria-label="${esc(label)}" title="${esc(label)}">${d}<small aria-hidden="true">${LETTER[mark] || ''}</small></button>`;
    }
    return `<div class="chkc-m"><h3>${esc(cap(fmt(`${D.year}-${pad(m)}-15`, { month: 'long' })))}</h3><div class="chkc-g">${head}${cells}</div></div>`;
}

function draw() {
    const el = host(); if (!el) return;
    const toggle = `<button type="button" class="btn btn-secondary" data-chkc="toggle" data-help-key="chkCalOpen" aria-expanded="${X.open}">${esc(t(X.open ? 'main.chkCalClose' : 'main.chkCalOpen'))}</button>`;
    let body = '';
    if (X.open) {
        const D = X.data;
        if (!D) body = `<p class="admin-hint" role="status">${esc(t('main.chkCalLoading'))}</p>`;
        else {
            const who = `<option value="0">${esc(t('main.chkCalAll'))}</option>${D.people.map((p) => `<option value="${p.userId}"${p.userId === D.userId ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}`;
            const yearBtn = (dir, key, glyph) => `<button type="button" class="btn btn-secondary" data-chkc="${dir}" data-help-key="${key}" aria-label="${esc(t(`main.${key}`))}"${Math.abs(D.year + (dir === 'next' ? 1 : -1) - thisYear()) <= 1 ? '' : ' disabled'}>${glyph}</button>`;
            const legend = [['w', 'chkCalKeyWork'], ['r', 'chkCalKeyRest'], ['c', 'chkCalKeyCal'], ['p', 'chkCalKeyPer']].map(([f, k]) => `<span><i class="f-${f}" aria-hidden="true"></i>${esc(t(`main.${k}`))}</span>`).join('');
            body = `<div class="chkc-bar"><label>${esc(t('main.chkCalFor'))} <select data-chkc="who" data-help-key="chkCalWho">${who}</select></label><div class="chkc-yr">${yearBtn('prev', 'chkCalPrev', '‹')}<b>${D.year}</b>${yearBtn('next', 'chkCalNext', '›')}</div></div>
                ${D.canSave ? '' : `<p class="admin-hint">${esc(t('main.chkCalReadOnly'))}</p>`}
                <div class="chkc-year">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => monthHtml(D, m)).join('')}</div>
                <p class="chkc-leg">${legend}${D.userId ? `<span><i class="own" aria-hidden="true"></i>${esc(t('main.chkCalKeyOwn'))}</span>` : ''}</p>
                <p class="admin-hint">${esc(t('main.chkCalOfficial'))}</p>`;
        }
    }
    el.innerHTML = `<h2 class="cli-h">${esc(t('main.chkCalTitle'))}</h2><p class="admin-hint">${esc(t('main.chkCalHint'))}</p>${toggle}${body}`;
}

async function load() {
    const seq = ++X.seq;
    try {
        const r = await A.C.api('GET', A.url('/calendario', `&y=${X.year}&userId=${X.userId}`));
        if (seq !== X.seq) return;
        X.data = r;
    } catch (e) {
        if (seq !== X.seq) return;
        A.fail(e);
        // si la persona elegida ya no está, se vuelve a toda la empresa
        if (X.userId) { X.userId = 0; load(); return; }
        X.open = false; X.data = null;
    }
    draw();
}

function openDay(date) {
    const D = X.data; if (!D || !D.canSave) return;
    const now = markOf(D, date); const list = D.userId ? MARKS : COMPANY;
    const opt = (v, text, on) => `<label class="chkc-opt"><input type="radio" name="chkc-mark" value="${v}"${on ? ' checked' : ''}> <span>${esc(text)}</span></label>`;
    const options = list.map((k) => opt(k, t(`main.chkMark_${k}`), k === now)).join('') + (D.marks[date] ? opt('', t('main.chkCalNone'), false) : '');
    const who = D.userId ? (D.people.find((p) => p.userId === D.userId) || {}).name || '' : t('main.chkCalAll');
    A.C.modal(`<h3>${esc(cap(fmt(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })))}</h3><p class="admin-hint">${esc(who)} · ${esc(t('main.chkCalQ'))}</p>
        <div class="chkc-opts">${options}</div>
        <label for="chkc-to">${esc(t('main.chkCalTo'))}</label><input type="date" id="chkc-to" min="${date}" max="${addDays(date, 61)}" value="${date}">
        <p class="admin-error" id="chkc-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chkc-go data-help-key="chkCalSave">${esc(t('main.chkSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        const go = ov.querySelector('[data-chkc-go]');
        go.addEventListener('click', async () => {
            const picked = ov.querySelector('input[name="chkc-mark"]:checked'); const err = ov.querySelector('#chkc-error');
            if (!picked) { err.textContent = t('main.chkCalPick'); err.hidden = false; return; }
            const body = { userId: D.userId, from: date, to: ov.querySelector('#chkc-to').value || date, mark: picked.value, tz: -new Date().getTimezoneOffset(), lang: A.C.lang().slice(0, 2) };
            go.disabled = true;
            try {
                const r = await A.C.api('PUT', A.url('/calendario'), body);
                close(); window.Dashboard.showToast(r.days ? t('main.chkCalSaved', { n: r.days }) : t('main.chkCalNothing'), 'success'); load(); checkNext();
            } catch (e) { go.disabled = false; err.textContent = (e && e.body && e.body.message) || A.C.errorText(e); err.hidden = false; }
        });
    });
}

function bind(el) {
    el.addEventListener('click', (e) => {
        const day = e.target.closest('[data-date]'); if (day) { openDay(day.dataset.date); return; }
        const b = e.target.closest('button[data-chkc]'); if (!b) return;
        const act = b.dataset.chkc;
        if (act === 'toggle') { X.open = !X.open; if (X.open) { X.data = null; draw(); load(); } else draw(); return; }
        if (act === 'prev' || act === 'next') { const y = X.year + (act === 'next' ? 1 : -1); if (Math.abs(y - thisYear()) <= 1) { X.year = y; load(); } }
    });
    el.addEventListener('change', (e) => { const s = e.target.closest('select[data-chkc="who"]'); if (s) { X.userId = Number(s.value) || 0; load(); } });
}

// ---- «falta algo»: una tarjeta por cada cosa pendiente; sin pendientes no sale nada ----
const N = { missing: [], who: false, next: 0 }; // next = el año que falta armar (0 = ninguno)
const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

function card(title, sub, button, extra) {
    return `<section class="chkc-alert">${CLOCK}<div><strong>${esc(title)}</strong><span>${esc(sub)}</span>${extra || ''}</div>${button}</section>`;
}
function drawAlerts() {
    const el = document.getElementById('chkc-alerts'); if (!el) return;
    let html = '';
    if (N.missing.length) {
        const btn = `<button type="button" class="btn btn-secondary" data-chkc="who-missing" data-help-key="chkAlertWho" aria-expanded="${N.who}">${esc(t(N.who ? 'main.chkAlertHide' : 'main.chkAlertWho'))}</button>`;
        html += card(t('main.chkAlertNoShift', { n: N.missing.length }), t('main.chkAlertNoShiftSub'), btn, N.who ? `<ul>${N.missing.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '');
    }
    if (N.next) html += card(t('main.chkAlertYear', { y: N.next }), t('main.chkAlertYearSub'), `<button type="button" class="btn btn-secondary" data-chkc="open-next" data-help-key="chkAlertOpen">${esc(t('main.chkAlertOpen'))}</button>`);
    el.innerHTML = html;
}
// en diciembre: ¿ya se marcó algo del año que sigue?
async function checkNext() {
    const now = new Date();
    if (now.getMonth() !== 11) { N.next = 0; return; }
    const y = now.getFullYear() + 1;
    try { const r = await A.C.api('GET', A.url('/calendario', `&y=${y}&userId=0`)); N.next = r.canSave && !Object.keys(r.marks).length ? y : 0; } catch { N.next = 0; }
    drawAlerts();
}
function bindAlerts(el) {
    el.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-chkc]'); if (!b) return;
        if (b.dataset.chkc === 'who-missing') { N.who = !N.who; drawAlerts(); return; }
        if (b.dataset.chkc === 'open-next') { X.open = true; X.userId = 0; X.year = N.next; X.data = null; draw(); load(); host().scrollIntoView({ block: 'start' }); }
    });
}

window.ChkCal = {
    // api = { C, url, fail, missing: [nombres sin turno] }
    show(api) {
        A = api; const el = host(); if (!el) return;
        if (!el.dataset.bound) { el.dataset.bound = '1'; bind(el); }
        const alerts = document.getElementById('chkc-alerts');
        if (alerts && !alerts.dataset.bound) { alerts.dataset.bound = '1'; bindAlerts(alerts); }
        N.missing = api.missing || [];
        el.hidden = false; draw(); drawAlerts(); checkNext();
    },
};
})();
