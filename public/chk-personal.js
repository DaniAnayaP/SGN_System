// ---------------------------------------------------------------------------
// CHECADOR PERSONAL (Daniel, 2026-12-22: «un checador personal y un checador de un empleador»): lo que SOLO tiene el Checador de la persona en Umbral (App 2, /mi), encima de la pantalla «Mi checador» que ya usan la Web, la App 1 y Umbral (ChkMine.js).
// Este archivo NO hace nada al cargarse: solo define window.ChkPersonal; mi-chk.js lo arma y se lo da a ChkMine.mount como `ext` (+ `texts` y `tabs`). Sin él, la pantalla del negocio sigue exactamente igual.
//   · «Checar»: lo mismo (entrada, descanso, salida, deshacer, sin señal) pero con SU jornada: «Hoy · tu jornada: 8 h», lo que lleva de tiempo extra, y el aviso si dejó un turno abierto más de 16 horas.
//     Con chk-today.js cargado (Umbral) la pestaña «Checar» de la PERSONA se dibuja distinto: el estado del día en grande, el anillo de su jornada, UN botón principal, la línea de tiempo de hoy y lo de la ubicación plegado (ver chk-today.js). La de quien checa en un grupo de EQUIPO usa la misma, con el horario del grupo. Sin él sale como siempre.
//   · «Mis checadas»: la lista de días (de ChkMine) con la semana de lunes a hoy y el mes del 1 a hoy.
//   · «Análisis»: lo trabajado contra su jornada, el TIEMPO EXTRA por día y por semana, una gráfica de columnas (la caja de gráficas de Umbral) y «Ver como tabla».
//   · «Mi jornada»: cuántas horas trabaja cada día (con un atajo «8 h de lunes a viernes») y «Mis lugares» (opcionales, para saber si checó dentro o fuera; el punto se guarda cifrado y solo ella lo ve).
//   · Pasos 2 y 4 (2026-12-22): con chk-fixes.js cargado (Umbral, nunca en el equipo) «Mis checadas» lleva la marca «Corregida por ti» y «Corregir una checada», «Análisis» suma «Días cumplidos» y descansos, «Mi jornada» gana «Opcionales · todo apagado» y «Checar» la pregunta «¿Sigues trabajando?».
// Todo lo que viene del servidor pasa por esc(). Nadie más ve nada de esto: ni el negocio ni el equipo de SGN. No es una nómina ni sustituye a un contrato.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        tabPunch: 'Checar', tabDays: 'Mis checadas', tabStats: 'Análisis', tabTime: 'Mi jornada',
        closedTitle: 'Tu Checador personal no está disponible ahora', closedText: 'Puede que tu mes de prueba haya terminado o que SGN lo tenga cerrado por ahora. Revisa la tarjeta del Checador en Servicios.',
        consentText: 'Para saber si checas dentro de uno de tus lugares, tu celular puede decir dónde estás en dos momentos: cuando checas y cuando abres esta pantalla durante tu turno.',
        consentNever: 'Fuera de tu turno nunca se guarda tu ubicación. No hay huella ni selfie y no se te sigue con el celular bloqueado. Nadie más la ve: ni tu negocio ni SGN. Solo tú.',
        privacy: 'Tu ubicación se guarda solo en el momento de checar. Fuera de tu turno, nunca. Nadie más la ve.',
        privacyBody: 'La ubicación solo se guarda al checar Entrada, Salida o Descanso y cuando abres la app dentro de tu turno abierto. Va cifrada y solo tú puedes verla: ni tu negocio ni SGN. Puedes quitar el permiso cuando quieras: seguirás pudiendo checar, marcado «Sin ubicación».',
        gpsHint: 'Si tu celular no da la ubicación, igual se guarda tu checada como «Sin ubicación».',
        inside: 'Dentro de tu lugar', outside: 'Fuera de tus lugares', fuera: 'Fuera de tus lugares', placeIn: 'dentro de tu lugar', placeOut: 'fuera de tus lugares', noDays: 'Todavía no hay checadas en este periodo.',
        whereEmpty: 'Ese día no hay ubicaciones guardadas.', wherePlace: 'Tu lugar', meters: '{m} m de tu lugar', statWorked: 'Trabajado', statExtra: 'Tiempo extra',
        pLegal: 'Es tu cuenta personal: no es una nómina ni sustituye a tu contrato.',
        pNoJorTitle: 'Pon tu jornada', pNoJorText: 'Dinos cuántas horas trabajas cada día y te decimos cuándo haces tiempo extra.', pNoJorBtn: 'Poner mi jornada',
        pToday: 'Hoy · tu jornada: {t}', pRest: 'Hoy es tu día de descanso', pRestText: 'Lo que trabajes hoy cuenta como tiempo extra.', pExtraToday: 'Llevas {t} de tiempo extra hoy',
        pForgot: 'Tu turno anterior se quedó abierto más de 16 horas, así que no cuenta. Empieza uno nuevo con «Entrada».',
        pTarget: 'Tu jornada', pExtraDay: 'Extra por día', pExtraWeek: 'Extra de la semana', pWorked: 'Trabajado',
        pExtraNote: '«Extra por día» es lo que pasas de tu jornada cada día. «Extra de la semana» es lo que pasas del total de tu semana. Son dos formas de contarlo; no se suman.',
        pNoJorStats: 'Pon tu jornada para ver tu tiempo extra.', pChartAria: 'Horas trabajadas y tiempo extra', pLegWorked: 'Trabajado', pLegExtra: 'Extra', pChartDays: 'Por día', pChartWeeks: 'Por semana',
        pTableShow: 'Ver como tabla', pTableHide: 'Ocultar la tabla', pColDay: 'Día', pColWeek: 'Semana', pColWorked: 'Trabajado', pColTarget: 'Jornada', pColExtra: 'Extra',
        pWeeks: 'Tus semanas', pWeekLine: '{w} · {worked} de {target}', pWeekExtra: 'extra {t}', pWeekNow: 'en curso',
        pJorTitle: 'Mi jornada', pJorText: 'Cuántas horas trabajas cada día. Lo que pases de esas horas cuenta como tiempo extra.', pJorQuick: 'Atajo', pJorHours: 'Horas por día', pJorDays: 'Días', pJorApply: 'Aplicar',
        pDaysMF: 'Lunes a viernes', pDaysMS: 'Lunes a sábado', pDaysAll: 'Todos los días', pRestWord: 'Descanso', pJorSave: 'Guardar mi jornada', pJorSaved: 'Tu jornada quedó guardada.', pJorWeek: 'Tu semana: {t} en {n} día(s)',
        pDay0: 'Lunes', pDay1: 'Martes', pDay2: 'Miércoles', pDay3: 'Jueves', pDay4: 'Viernes', pDay5: 'Sábado', pDay6: 'Domingo',
        pPlTitle: 'Mis lugares', pPlText: 'Marca dónde trabajas para saber si checas dentro o fuera. Es opcional.', pPlNone: 'Todavía no tienes lugares.', pPlName: 'Nombre del lugar', pPlRadius: 'Qué tan cerca cuenta como «dentro»', pPlAdd: 'Guardar con mi ubicación actual',
        pPlNote: 'Tu celular te pedirá permiso. El lugar se guarda cifrado y solo tú lo ves.', pPlSaved: 'Lugar guardado.', pPlNoGeo: 'No pudimos saber dónde estás. Revisa el permiso de ubicación de tu celular.', pPlRemove: 'Quitar', pPlRemoved: 'Lugar quitado.',
        pPlAsk: '¿Quitar «{name}»?', pPlYes: 'Sí, quitar', pPlNo: 'No', pPlMax: 'Ya tienes 20 lugares. Quita uno para agregar otro.', pPlM: '{m} m',
    },
    en: {
        tabPunch: 'Clock', tabDays: 'My punches', tabStats: 'Analysis', tabTime: 'My schedule',
        closedTitle: 'Your personal time clock is not available now', closedText: 'Your trial month may have ended or SGN may have it closed for now. Check the time clock card in Services.',
        consentText: 'To know whether you clock inside one of your places, your phone can tell where you are at two moments: when you clock and when you open this screen during your shift.',
        consentNever: 'Outside your shift your location is never saved. There is no fingerprint, no selfie and you are not followed with a locked phone. Nobody else sees it: not your business and not SGN. Only you.',
        privacy: 'Your location is saved only at the moment you clock. Outside your shift, never. Nobody else sees it.',
        privacyBody: 'Location is saved only when you clock in, out or take a break, and when you open the app during your open shift. It is stored encrypted and only you can see it: not your business and not SGN. You can remove the permission any time: you can still clock, marked “No location”.',
        gpsHint: 'If your phone does not give the location, your punch is still saved as “No location”.',
        inside: 'Inside your place', outside: 'Outside your places', fuera: 'Outside your places', placeIn: 'inside your place', placeOut: 'outside your places', noDays: 'There are no punches in this period yet.',
        whereEmpty: 'There are no saved locations that day.', wherePlace: 'Your place', meters: '{m} m from your place', statWorked: 'Worked', statExtra: 'Overtime',
        pLegal: 'This is your personal account: it is not a payroll and does not replace your contract.',
        pNoJorTitle: 'Set your schedule', pNoJorText: 'Tell us how many hours you work each day and we tell you when you work overtime.', pNoJorBtn: 'Set my schedule',
        pToday: 'Today · your schedule: {t}', pRest: 'Today is your rest day', pRestText: 'What you work today counts as overtime.', pExtraToday: 'You have {t} of overtime today',
        pForgot: 'Your previous shift stayed open for more than 16 hours, so it does not count. Start a new one with “Clock in”.',
        pTarget: 'Your schedule', pExtraDay: 'Overtime per day', pExtraWeek: 'Overtime of the week', pWorked: 'Worked',
        pExtraNote: '“Overtime per day” is what you go over your schedule each day. “Overtime of the week” is what you go over your weekly total. They are two ways to count it; they do not add up.',
        pNoJorStats: 'Set your schedule to see your overtime.', pChartAria: 'Hours worked and overtime', pLegWorked: 'Worked', pLegExtra: 'Overtime', pChartDays: 'By day', pChartWeeks: 'By week',
        pTableShow: 'View as a table', pTableHide: 'Hide the table', pColDay: 'Day', pColWeek: 'Week', pColWorked: 'Worked', pColTarget: 'Schedule', pColExtra: 'Overtime',
        pWeeks: 'Your weeks', pWeekLine: '{w} · {worked} of {target}', pWeekExtra: 'overtime {t}', pWeekNow: 'in progress',
        pJorTitle: 'My schedule', pJorText: 'How many hours you work each day. What goes over those hours counts as overtime.', pJorQuick: 'Shortcut', pJorHours: 'Hours per day', pJorDays: 'Days', pJorApply: 'Apply',
        pDaysMF: 'Monday to Friday', pDaysMS: 'Monday to Saturday', pDaysAll: 'Every day', pRestWord: 'Rest', pJorSave: 'Save my schedule', pJorSaved: 'Your schedule was saved.', pJorWeek: 'Your week: {t} in {n} day(s)',
        pDay0: 'Monday', pDay1: 'Tuesday', pDay2: 'Wednesday', pDay3: 'Thursday', pDay4: 'Friday', pDay5: 'Saturday', pDay6: 'Sunday',
        pPlTitle: 'My places', pPlText: 'Mark where you work to know whether you clock inside or outside. It is optional.', pPlNone: 'You do not have places yet.', pPlName: 'Name of the place', pPlRadius: 'How close counts as “inside”', pPlAdd: 'Save with my current location',
        pPlNote: 'Your phone will ask for permission. The place is stored encrypted and only you see it.', pPlSaved: 'Place saved.', pPlNoGeo: 'We could not tell where you are. Check the location permission of your phone.', pPlRemove: 'Remove', pPlRemoved: 'Place removed.',
        pPlAsk: 'Remove “{name}”?', pPlYes: 'Yes, remove', pPlNo: 'No', pPlMax: 'You already have 20 places. Remove one to add another.', pPlM: '{m} m',
    },
};
// las palabras de «Checar» de chk-today.js (si cargó) se suman a las de aquí
if (typeof window !== 'undefined' && window.ChkToday && window.ChkToday.TEXTS) { Object.assign(TEXTS.es, window.ChkToday.TEXTS.es); Object.assign(TEXTS.en, window.ChkToday.TEXTS.en); }
// las de «Mis checadas», «Análisis» y «Mi jornada» de los pasos 2 y 4 (chk-fixes.js) también
if (typeof window !== 'undefined' && window.ChkFixes && window.ChkFixes.TEXTS) { Object.assign(TEXTS.es, window.ChkFixes.TEXTS.es); Object.assign(TEXTS.en, window.ChkFixes.TEXTS.en); }
const TABS = [['punch', 'tabPunch', 'punch'], ['days', 'tabDays', 'days'], ['stats', 'tabStats', 'stats'], ['time', 'tabTime', 'time']];
const MONDAY = (ymd) => { const d = new Date(`${ymd}T00:00:00Z`); const dow = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10); };
// la semana personal va de lunes a hoy y el mes del día 1 a hoy
const rangeOf = (range, today) => (range === 'week' ? MONDAY(today) : `${today.slice(0, 8)}01`);
const HOUR_STEPS = (() => { const a = [0]; for (let m = 30; m <= 960; m += 30) a.push(m); return a; })();
const RADIUS = [50, 100, 200, 500, 1000];

// opts.team (Checador «MI EQUIPO», 2026-12-22): lo mismo de «Análisis» pero contra el horario DEL GRUPO: sin «Pon tu jornada» y con su aviso legal (chk-team.js le pasa gname())
function make(opts = {}) {
    const TEAM = !!opts.team; const LEGAL = TEAM ? 'tmLegal' : 'pLegal'; const gname = () => (opts.gname ? opts.gname() : '');
    const X = { jor: null, places: null, table: false, confirmDel: 0, msg: null, busy: false, fillH: 480, fillD: 'mf' };
    // «Checar» (la de la persona y la de quien checa en un grupo de equipo): la dibuja chk-today.js si cargó
    const TODAY = typeof window !== 'undefined' && window.ChkToday && typeof window.ChkToday.make === 'function' ? window.ChkToday.make({ scope: opts.scope, team: TEAM, gname: opts.gname }) : null;
    // correcciones, días cumplidos y opciones de la PERSONA (pasos 2 y 4): las arma chk-fixes.js si cargó
    const FX = !TEAM && typeof window !== 'undefined' && window.ChkFixes && typeof window.ChkFixes.make === 'function' ? window.ChkFixes.make({ scope: opts.scope }) : null;

    const owns = (tab) => tab === 'stats' || tab === 'time' || (!!TODAY && tab === 'punch') || (!!FX && tab === 'days');
    async function load(tab, c) {
        if (tab === 'punch') { TODAY.touch(); await c.loadState(); return; }
        if (tab === 'days') { await FX.loadDays(c); return; }
        if (tab === 'stats') { await c.loadDays(); return; }
        const [j, p] = await Promise.all([c.call('GET', `/jornada?lang=${c.L()}`), c.call('GET', `/places?lang=${c.L()}`), FX ? FX.loadPrefs(c) : null]);
        if (j.status === 200) X.jor = j.json.jornada; else if (j.status === 403) { c.S.closed = 'closed'; return; }
        if (p.status === 200) X.places = p.json.places;
    }
    const kpi = (c, n, l, cls) => `<div class="chk-kpi ${cls || ''}"><b>${c.esc(n)}</b><span>${c.esc(l)}</span></div>`;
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

    // ---------- Análisis ----------
    function statsHtml(c) {
        const d = c.S.days; const T = c.T; const esc = c.esc;
        if (!d) return `<p class="chk-muted">${esc(T('loading'))}</p>`;
        const seg = `<div class="chk-seg" role="tablist"><button type="button" role="tab" aria-selected="${c.S.range === 'week'}" data-a="range:week">${esc(T('week'))}</button><button type="button" role="tab" aria-selected="${c.S.range === 'month'}" data-a="range:month">${esc(T('month'))}</button></div>`;
        const t = d.total; const def = !!(d.jornada && d.jornada.defined);
        const tiles = `<div class="chk-kpis">${kpi(c, c.minText(t.workedMin), T('pWorked'))}${kpi(c, def ? c.minText(t.targetMin) : '—', T('pTarget'))}${kpi(c, def ? c.minText(t.extraDayMin) : '—', T('pExtraDay'), t.extraDayMin > 0 ? 'chk-good' : '')}${kpi(c, def ? c.minText(t.extraWeekMin) : '—', T('pExtraWeek'), t.extraWeekMin > 0 ? 'chk-good' : '')}</div>`;
        const head = def ? `<p class="chk-muted chk-small">${esc(T('pExtraNote'))}</p>` : TEAM ? `<p class="chk-muted chk-small">${esc(T('tmNoSched', { g: gname() }))}</p>` : infoBox(c, T('pNoJorStats'), T('pNoJorText'), `<button type="button" class="chk-link" data-a="p:tojor" data-act="chk-p-tojor">${esc(T('pNoJorBtn'))}</button>`);
        const any = d.series.some((s) => s.workedMin > 0);
        if (!any) return `${seg}${tiles}${head}<p class="chk-muted">${esc(T('noDays'))}</p><p class="chk-muted chk-small">${esc(T(LEGAL))}</p>`;
        return `${seg}${tiles}${FX ? FX.statsExtra(c, d) : ''}${head}${chartHtml(c, d)}${weeksHtml(c, d)}<p class="chk-muted chk-small">${esc(T(LEGAL))}</p>`;
    }
    const hrs = (m) => Math.round((m / 60) * 10) / 10;
    function chartHtml(c, d) {
        const T = c.T; const esc = c.esc; const byWeek = c.S.range === 'month';
        const rows = byWeek
            ? d.weeks.map((w) => ({ key: w.start, label: new Date(`${w.start}T00:00:00Z`).toLocaleDateString(c.loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, ''), worked: w.workedMin, extra: w.extraMin, target: w.targetMin, head: c.dayText(w.start), brk: d.series.filter((s) => s.date >= w.start && s.date <= w.end).reduce((a, s) => a + (s.breakMin || 0), 0) }))
            : d.series.map((s) => ({ key: s.date, label: (c.dayText(s.date).split(/[ ,]/)[0] || '').slice(0, 3), worked: s.workedMin, extra: s.extraMin, target: s.targetMin, head: c.dayText(s.date), brk: s.breakMin || 0 }));
        const K = window.MiChartKit; let svg = '';
        if (K && K.ui && rows.length <= 12) {
            const U = K.ui({ T: c.T, esc, lang: c.L, locale: c.loc });
            const max = Math.max(1, ...rows.map((r) => hrs(Math.max(r.worked, r.extra))));
            svg = U.columns({ cols: rows.map((r) => ({ key: r.key, label: r.label, values: { w: hrs(r.worked), e: hrs(r.extra) } })), series: [{ key: 'w', cls: 's1' }, { key: 'e', cls: 's2' }], scale: K.pure.niceScale(max, false), fmt: (v) => `${v}`, tick: (v) => `${v}`, aria: T('pChartAria'), labels: rows.length <= 8 ? 'all' : 'none' });
            svg = `<h4>${esc(T(byWeek ? 'pChartWeeks' : 'pChartDays'))}</h4>${svg}<ul class="chkp-leg"><li>${U.sw('pb')}${esc(T('pLegWorked'))}</li><li>${U.sw('gg')}${esc(T('pLegExtra'))}</li></ul>`;
        } else {
            const max = Math.max(60, ...rows.map((r) => r.worked));
            svg = `<h4>${esc(T(byWeek ? 'pChartWeeks' : 'pChartDays'))}</h4><ul class="chk-bars">${rows.map((r) => `<li><span class="chk-bar-d">${esc(r.head)}</span><span class="chk-bar" role="img" aria-label="${esc(c.minText(r.worked))}"><i style="width:${Math.round((r.worked / max) * 100)}%"></i></span><span class="chk-bar-v">${esc(c.minText(r.worked))}</span></li>`).join('')}</ul>`;
        }
        const btn = `<button type="button" class="chkp-tblbtn" data-a="p:table" data-act="chk-p-table" aria-expanded="${X.table}">${esc(T(X.table ? 'pTableHide' : 'pTableShow'))}</button>`;
        const table = X.table ? `<div class="chkp-tblw"><table class="chkp-tbl"><thead><tr><th scope="col">${esc(T(byWeek ? 'pColWeek' : 'pColDay'))}</th><th scope="col">${esc(T('pColWorked'))}</th><th scope="col">${esc(T('pColTarget'))}</th><th scope="col">${esc(T('pColExtra'))}</th>${FX ? `<th scope="col">${esc(T('fxColBreak'))}</th>` : ''}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.head)}</th><td>${esc(c.minText(r.worked))}</td><td>${esc(c.minText(r.target))}</td><td>${esc(c.minText(r.extra))}</td>${FX ? `<td>${esc(c.minText(r.brk))}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '';
        return `${svg}${btn}${table}`;
    }
    function weeksHtml(c, d) {
        if (c.S.range !== 'month' || !d.weeks.length) return '';
        const T = c.T; const esc = c.esc;
        const items = d.weeks.map((w) => `<li class="chk-req"><div><b>${esc(T('pWeekLine', { w: `${c.dayText(w.start)} – ${c.dayText(w.end)}`, worked: c.minText(w.workedMin), target: c.minText(w.targetMin) }))}</b></div><div>${w.extraMin > 0 ? `<span class="chk-chip chk-good">${esc(T('pWeekExtra', { t: c.minText(w.extraMin) }))}</span>` : ''}${w.inProgress ? ` <span class="chk-chip chk-info">${esc(T('pWeekNow'))}</span>` : ''}</div></li>`).join('');
        return `<h4>${esc(T('pWeeks'))}</h4><ul class="chk-reqs">${items}</ul>`;
    }

    // ---------- Mi jornada + Mis lugares ----------
    const hoursSelect = (c, name, value, rest) => {
        const list = HOUR_STEPS.includes(value) ? HOUR_STEPS : [...HOUR_STEPS, value].sort((a, b) => a - b);
        return `<select name="${name}">${list.map((m) => `<option value="${m}"${m === value ? ' selected' : ''}>${c.esc(m === 0 && rest ? c.T('pRestWord') : c.minText(m))}</option>`).join('')}</select>`;
    };
    function jornadaHtml(c) {
        const T = c.T; const esc = c.esc; const j = X.jor || { minutes: [0, 0, 0, 0, 0, 0, 0], defined: false, weekMin: 0, daysPerWeek: 0 };
        const rows = j.minutes.map((m, i) => `<label class="chkp-jrow"><span>${esc(T(`pDay${i}`))}</span>${hoursSelect(c, `m${i}`, m, true)}</label>`).join('');
        const quick = `<div class="chkp-quick"><label>${esc(T('pJorHours'))}<select name="qh">${[240, 300, 360, 420, 450, 480, 540, 600, 720].map((m) => `<option value="${m}"${m === X.fillH ? ' selected' : ''}>${esc(c.minText(m))}</option>`).join('')}</select></label>
            <label>${esc(T('pJorDays'))}<select name="qd">${[['mf', 'pDaysMF'], ['ms', 'pDaysMS'], ['all', 'pDaysAll']].map(([v, k]) => `<option value="${v}"${v === X.fillD ? ' selected' : ''}>${esc(T(k))}</option>`).join('')}</select></label>
            <button type="button" class="chk-btn" data-a="p:fill" data-act="chk-p-fill">${esc(T('pJorApply'))}</button></div>`;
        const form = `<form class="chk-form" data-a="p:jor" data-act="chk-p-jorsave"><h4>${esc(T('pJorQuick'))}</h4>${quick}${rows}${j.defined ? `<p class="chk-muted chk-small">${esc(T('pJorWeek', { t: c.minText(j.weekMin), n: j.daysPerWeek }))}</p>` : ''}<button type="submit" class="chk-btn chk-primary">${esc(T('pJorSave'))}</button></form>`;
        const list = (X.places || []).map((p) => `<li class="chk-req"><div><b>${esc(p.name)}</b> · <span class="chk-muted">${esc(T('pPlM', { m: p.radiusM }))}</span></div><div>${X.confirmDel === p.id
            ? `<span>${esc(T('pPlAsk', { name: p.name }))}</span> <button type="button" class="chk-link" data-a="p:delyes:${p.id}" data-act="chk-p-placedelyes">${esc(T('pPlYes'))}</button> <button type="button" class="chk-link" data-a="p:delno" data-act="chk-p-placedelno">${esc(T('pPlNo'))}</button>`
            : `<button type="button" class="chk-link" data-a="p:del:${p.id}" data-act="chk-p-placedel">${esc(T('pPlRemove'))}</button>`}</div></li>`).join('');
        const full = (X.places || []).length >= 20;
        const add = full ? `<p class="chk-muted">${esc(T('pPlMax'))}</p>` : `<form class="chk-form" data-a="p:place" data-act="chk-p-placeadd"><label>${esc(T('pPlName'))}<input type="text" name="name" maxlength="60" required autocomplete="off"></label><label>${esc(T('pPlRadius'))}<select name="radius">${RADIUS.map((r) => `<option value="${r}"${r === 200 ? ' selected' : ''}>${esc(T('pPlM', { m: r }))}</option>`).join('')}</select></label><button type="submit" class="chk-btn chk-primary"${X.busy ? ' disabled' : ''}>${esc(T('pPlAdd'))}</button><p class="chk-muted chk-small">${esc(T('pPlNote'))}</p></form>`;
        const notice = c.S.notice ? `<div class="chk-notice chk-${c.S.notice.kind}" role="status">${c.S.notice.kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${esc(c.S.notice.text)}</span></div>` : '';
        return `<h3>${esc(T('pJorTitle'))}</h3><p class="chk-muted">${esc(T('pJorText'))}</p>${notice}${X.jor ? form : `<p class="chk-muted">${esc(T('loading'))}</p>`}
            ${FX ? FX.optionsHtml(c) : ''}<h3>${esc(T('pPlTitle'))}</h3><p class="chk-muted">${esc(T('pPlText'))}</p>${list ? `<ul class="chk-reqs">${list}</ul>` : (X.places ? `<p class="chk-muted">${esc(T('pPlNone'))}</p>` : '')}${add}<p class="chk-muted chk-small">${esc(T('pLegal'))}</p>`;
    }
    const html = (tab, c) => (tab === 'punch' ? `${FX ? FX.askHtml(c) : ''}${TODAY.html(c)}` : tab === 'days' ? FX.daysHtml(c) : tab === 'stats' ? statsHtml(c) : jornadaHtml(c));

    // ---------- acciones ----------
    async function click(a, el, c) {
        if (TODAY && TODAY.owns(a)) { TODAY.click(a, el, c); return undefined; }
        if (FX && FX.mine(a)) return FX.click(a, el, c);
        if (a === 'tojor') return opts.openJornada ? opts.openJornada() : c.go('time'); // en Umbral, «Mi jornada» vive en Mi perfil
        if (a === 'table') { X.table = !X.table; c.draw(); return undefined; }
        if (a.startsWith('del:')) { X.confirmDel = Number(a.slice(4)); c.draw(); return undefined; }
        if (a === 'delno') { X.confirmDel = 0; c.draw(); return undefined; }
        if (a.startsWith('delyes:')) {
            const id = Number(a.slice(7)); X.confirmDel = 0;
            const r = await c.call('DELETE', `/places/${id}`, { lang: c.L() });
            if (r.status === 200) { c.S.notice = { kind: 'ok', text: c.T('pPlRemoved') }; X.places = (X.places || []).filter((p) => p.id !== id); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return undefined;
        }
        if (a === 'fill') {
            const f = el.closest('form'); const h = Number(f.elements.qh.value); const mode = f.elements.qd.value; X.fillH = h; X.fillD = mode;
            const on = mode === 'all' ? 7 : mode === 'ms' ? 6 : 5;
            for (let i = 0; i < 7; i += 1) f.elements[`m${i}`].value = String(i < on ? h : 0);
            return undefined;
        }
        return undefined;
    }
    async function submit(a, f, c) {
        if (FX && FX.mine(a)) return FX.submit(a, f, c);
        if (a === 'jor') {
            const minutes = [0, 1, 2, 3, 4, 5, 6].map((i) => Number(f.elements[`m${i}`].value));
            const r = await c.call('PUT', '/jornada', { minutes, lang: c.L() });
            if (r.status === 200) { X.jor = r.json.jornada; c.S.notice = { kind: 'ok', text: c.T('pJorSaved') }; c.S.st = null; } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw(); return;
        }
        if (a === 'place') {
            const name = String(f.elements.name.value || '').trim(); const radiusM = Number(f.elements.radius.value);
            if (!name || X.busy) return;
            X.busy = true; c.S.notice = null; c.draw();
            const pos = await c.getPos();
            if (!pos.geo) { X.busy = false; c.S.notice = { kind: 'warn', text: c.T('pPlNoGeo') }; c.draw(); return; }
            const r = await c.call('POST', '/places', { name, radiusM, lat: pos.geo.lat, lng: pos.geo.lng, lang: c.L() });
            X.busy = false;
            if (r.status === 201) { X.places = [...(X.places || []), r.json.place].sort((p, q) => String(p.name).localeCompare(String(q.name))); c.S.notice = { kind: 'ok', text: c.T('pPlSaved') }; } else c.S.notice = { kind: 'bad', text: c.errText(r) };
            c.draw();
        }
    }
    return { owns, load, html, click, submit, punchHead, punchFoot, beforeOut: TODAY ? TODAY.beforeOut : null };
}
const api = { make, TEXTS, TABS, rangeOf, MONDAY };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkPersonal = api;
})();
