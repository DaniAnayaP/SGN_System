// ---------------------------------------------------------------------------
// El diagrama POR PUESTO de Material de apoyo › Nuestros Procesos (Daniel, 2026-12-02: «Sí, empieza con el diagrama por puesto»).
// Toma un proceso ya escrito (support-processes.json) y lo que el cliente TIENE de verdad (puestos, personas y qué accesos tiene cada uno, del servidor) y arma lo que dibuja el motor
// (MaterialApoyoDiagrama.js): el carril ya no es «lo físico / el sistema» sino el PUESTO que lo hace, con sus personas dentro; el paso sigue siendo una pantalla o una acción.
//   · Un paso con pantalla cae en el carril del puesto que TIENE ese acceso (si varios lo tienen: con personas antes que vacante; el que está más abajo en el organigrama, porque quien opera no es quien manda; si hay empate, el que ya venía haciendo el paso anterior y luego el que tiene más pantallas del proceso).
//   · Un paso sin pantalla (algo físico, un inicio, un rombo que decide quien está en el lugar o el sistema) se queda en el carril de quien hace el paso de al lado.
//   · «Autoriza» y los avisos al jefe van al puesto del que depende el que hizo el paso anterior (Estructura Organizacional); si no tiene jefe, al administrador.
//   · El sistema y Soporte SGN siguen siendo carriles propios. Lo que NADIE puede hacer cae en el carril «Sin responsable» (rojo punteado) y sale en la lista de huecos con qué hacer para arreglarlo.
//   · Tres miradas del MISMO diagrama: por puesto (todo), por persona (se resalta lo que esa persona puede hacer) y por acceso (se resalta dónde se usa esa pantalla).
//   · «Todo el cliente» (resolveAll): los pasos de TODOS los procesos contra TODOS los puestos en una matriz, con los mismos filtros, los huecos de todo el cliente y las pantallas que ningún proceso usa.
// Este archivo no toca el DOM ni la red: recibe el proceso y los datos y devuelve el dibujo y los huecos. Sirve en el navegador (window.MaterialPuestos) y en node (pruebas).
// ---------------------------------------------------------------------------
(function (root, factory) {
    const api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.MaterialPuestos = api;
}(typeof window !== 'undefined' ? window : globalThis, function (root) {
'use strict';

const FIXED = ['adm', 'gap', 'sys', 'sup']; // carriles que no son un puesto, en el orden en que cierran el diagrama
const isPosLane = (id) => /^p\d+$/.test(id);
const lid = (positionId) => `p${positionId}`;
// qué pantalla de SGN arregla cada clase de hueco (el visor lo convierte en botón si la persona tiene esa pantalla)
const FIX = { noPuesto: ['roles'], extraOnly: ['roles'], vacant: ['people'], noAccount: ['users'], bossVacant: ['people'], noBoss: ['org'], personNoPosition: ['people'] };
const FIX_HREF = { roles: 'Business-Roles.html', people: 'OpRRHHMiRecursoHumano.html', users: 'Business-Usuarios.html', org: 'Business-EstructuraOrganizacional.html', positions: 'Business-PuestosTrabajo.html' };
// los textos que este archivo pide a i18n (las pruebas comprueban que existan en es y en en)
const KEYS = ['processes.pos.lane_adm', 'processes.pos.lane_gap', 'processes.pos.sub_gap', 'processes.pos.sub_adm', 'processes.pos.sub_one', 'processes.pos.sub_many', 'processes.pos.sub_vacant', 'processes.pos.sub_noaccount',
    'processes.pos.tag_one', 'processes.pos.tag_many', 'processes.pos.tag_nobody', 'processes.pos.tag_unassigned', 'processes.lane.sys', 'processes.lane.sup'];

function getD(o) {
    if (o && o.D) return o.D;
    if (typeof module === 'object' && module.exports) return require('./MaterialApoyoDiagrama.js'); // eslint-disable-line global-require
    return root.MaterialDiagrama;
}

// proc = un proceso de support-processes.json · data = { positions, workers, access } del servidor
// o = { T(clave, params) → texto o '' · pathOf(href) → ruta del árbol de esa pantalla o '' · view: 'puesto' | 'persona' | 'acceso' · personId · accessHref · D (el motor) }
function resolve(proc, data, o) {
    const opts = o || {};
    const D = getD(opts);
    const T = opts.T || (() => '');
    const tr = (key, params, fallback) => T(key, params) || fallback || '';
    const view = opts.view === 'persona' || opts.view === 'acceso' ? opts.view : 'puesto';

    const base = D.fromProcess(proc, (k) => T(k));
    const steps = proc.steps;
    const outSteps = base.steps.map((s) => ({ ...s }));
    const idxOf = new Map(steps.map((s, i) => [s.id, i]));

    const positionList = (data && data.positions) || [];
    const positions = new Map(positionList.map((p, i) => [p.id, { ...p, order: i }]));
    const workers = (data && data.workers) || [];
    const workerById = new Map(workers.map((w) => [String(w.id), w]));
    const byPos = new Map();
    workers.forEach((w) => { if (w.positionId != null && positions.has(w.positionId)) { if (!byPos.has(w.positionId)) byPos.set(w.positionId, []); byPos.get(w.positionId).push(w); } });
    const access = (data && data.access) || {};
    const withAccount = (id) => (byPos.get(id) || []).filter((w) => w.hasAccount);
    const staffed = (id) => withAccount(id).length > 0;

    const pathOf = (st) => { const href = st.screen || st.altScreen; return href && opts.pathOf ? (opts.pathOf(href) || '') : ''; };
    const paths = steps.map(pathOf);

    // ---- A · los pasos con pantalla caen en un puesto que la tiene ----------------------------------------------------------------------------------------------------
    const score = new Map(); const seen = new Set();
    paths.forEach((p) => { if (!p || seen.has(p)) return; seen.add(p); ((access[p] && access[p].positions) || []).forEach((id) => score.set(id, (score.get(id) || 0) + 1)); });
    // qué tan abajo está un puesto en el organigrama (cuántos jefes tiene por encima): quien tiene TODO el área (un jefe) no le quita el paso a quien lo opera
    const depthMemo = new Map();
    const depth = (id) => {
        if (depthMemo.has(id)) return depthMemo.get(id);
        let d = 0; let cur = positions.get(id); const seenUp = new Set([id]);
        while (cur && cur.reportsToId != null && positions.has(cur.reportsToId) && !seenUp.has(cur.reportsToId) && d < 50) { d += 1; seenUp.add(cur.reportsToId); cur = positions.get(cur.reportsToId); }
        depthMemo.set(id, d); return d;
    };
    const lane = new Array(steps.length).fill(null);
    const fixedOf = (st) => (st.lane === 'auth' ? 'boss' : st.lane === 'sup' ? 'sup' : (st.lane === 'sys' && (st.kind === 'auto' || st.kind === 'notice')) ? 'sys' : null);
    let lastDoer = null;
    steps.forEach((st, i) => {
        if (!paths[i] || fixedOf(st)) return;
        const all = ((access[paths[i]] && access[paths[i]].positions) || []).filter((id) => positions.has(id));
        if (!all.length) { lane[i] = 'gap'; return; }
        const live = all.filter(staffed);
        const cands = live.length ? live : all; // si alguien con cuenta lo tiene, los puestos vacíos no cuentan (el hueco, si lo hay, es de otro paso)
        const pick = cands.slice().sort((a, b) => depth(b) - depth(a) || (b === lastDoer ? 1 : 0) - (a === lastDoer ? 1 : 0) || (score.get(b) || 0) - (score.get(a) || 0) || positions.get(a).order - positions.get(b).order)[0];
        lane[i] = lid(pick); lastDoer = pick;
    });
    const laneA = lane.slice();
    const isDoer = (l) => !!l && (isPosLane(l) || l === 'gap');

    // ---- B · lo que no tiene pantalla se queda con quien hace el paso de al lado ---------------------------------------------------------------------------------------
    steps.forEach((st, i) => {
        if (lane[i]) return;
        const f = fixedOf(st);
        if (f === 'sys' || f === 'sup') { lane[i] = f; return; }
        if (f === 'boss') return; // lo resuelve el paso C
        let pick = null;
        for (let j = i - 1; j >= 0 && !pick; j -= 1) if (isDoer(lane[j])) pick = lane[j];
        for (let j = i + 1; j < steps.length && !pick; j += 1) if (isDoer(laneA[j])) pick = laneA[j];
        lane[i] = pick || 'gap';
    });

    // ---- C · el que autoriza: el jefe directo del puesto que hizo el paso anterior ------------------------------------------------------------------------------------------
    const bossInfo = {};
    steps.forEach((st, i) => {
        if (lane[i]) return;
        let from = null;
        for (let j = i - 1; j >= 0 && !from; j -= 1) if (isDoer(lane[j])) from = lane[j];
        for (let j = i + 1; j < steps.length && !from; j += 1) if (isDoer(lane[j])) from = lane[j];
        const fromPos = from && isPosLane(from) ? Number(from.slice(1)) : null;
        const boss = fromPos != null && positions.get(fromPos) ? positions.get(fromPos).reportsToId : null;
        if (boss != null && positions.has(boss)) { lane[i] = lid(boss); bossInfo[i] = { positionId: boss, fromPositionId: fromPos }; } else { lane[i] = 'adm'; bossInfo[i] = { positionId: null, fromPositionId: fromPos }; }
    });

    // ---- reglas del motor: un camino lateral va en otro carril y no cuelga de un rombo; el regreso va a un paso (no rombo) del mismo carril --------------------------------------------------
    outSteps.forEach((s, i) => {
        if (!s.side) return;
        const h = idxOf.get(s.side);
        if (h === undefined || outSteps[h].kind === 'decision' || outSteps[h].side) { delete s.side; delete s.sideLabel; return; }
        if (lane[i] === lane[h]) lane[i] = lane[h] === 'sys' ? 'sup' : 'sys';
    });
    const mainIdx = outSteps.map((s, i) => (s.side ? -1 : i)).filter((i) => i >= 0);
    outSteps.forEach((s, i) => {
        if (!s.noTo) return;
        const j = idxOf.get(s.noTo);
        const pos = mainIdx.indexOf(i); const posT = mainIdx.indexOf(j);
        let valid = j !== undefined && !outSteps[j].side && posT >= 0 && pos > posT && outSteps[j].kind !== 'decision' && lane[j] === lane[i];
        for (let k = posT + 1; valid && k < pos; k += 1) { const m = mainIdx[k]; if (outSteps[m].kind === 'decision' && lane[m] === lane[i]) valid = false; }
        if (!valid) { delete s.noTo; delete s.noToLabel; }
    });

    // ---- quién puede, paso por paso ---------------------------------------------------------------------------------------------------------------------------------------------
    const configured = workers.some((w) => w.positionId != null && w.hasAccount && positions.has(w.positionId));
    const info = {}; const gaps = [];
    const personOf = (w, extra) => ({ id: w.id, name: w.name, positionId: w.positionId == null ? null : w.positionId, hasAccount: !!w.hasAccount, extra: !!extra });
    steps.forEach((st, i) => {
        const s = outSteps[i];
        const it = { id: st.id, lane: lane[i], path: paths[i], href: st.screen || st.altScreen || '', cov: 'none', reason: '', people: [], positions: [], n: 0, boss: bossInfo[i] || null };
        let reason = '';
        if (paths[i]) {
            const a = access[paths[i]] || { positions: [], people: [] };
            it.positions = (a.positions || []).filter((id) => positions.has(id));
            const list = [];
            (a.people || []).forEach((p) => { const w = workerById.get(String(p.id)); if (w) list.push({ ...personOf(w, p.extra), noAccount: !!p.noAccount }); });
            it.people = list;
            it.n = list.filter((p) => !p.noAccount).length;
            if (it.n > 0) {
                it.cov = 'ok';
                // alguien puede, pero solo por permisos extra: ningún puesto con personas tiene el acceso (si esa persona se va, el paso se queda sin nadie)
                if (list.filter((p) => !p.noAccount).every((p) => p.extra)) gaps.push({ kind: 'extraOnly', stepId: st.id, label: s.label, positionIds: it.positions.slice(), href: it.href, n: it.n });
            } else { it.cov = 'gap'; reason = list.length ? 'noAccount' : it.positions.length ? 'vacant' : 'noPuesto'; }
        } else if (bossInfo[i]) {
            const b = bossInfo[i];
            if (b.positionId != null) {
                const people = (byPos.get(b.positionId) || []).map((w) => personOf(w, false));
                it.people = people; it.positions = [b.positionId]; it.n = people.filter((p) => p.hasAccount).length;
                if (it.n > 0) it.cov = 'ok'; else { it.cov = 'gap'; reason = people.length ? 'noAccount' : 'bossVacant'; }
            } else if (b.fromPositionId != null) gaps.push({ kind: 'noBoss', stepId: st.id, label: s.label, positionIds: [b.fromPositionId], href: '' });
        }
        if (it.cov === 'gap') { it.reason = reason; gaps.push({ kind: reason === 'noAccount' && bossInfo[i] ? 'noAccount' : reason, stepId: st.id, label: s.label, positionIds: it.positions.slice(), href: it.href }); }
        if (!configured && it.cov !== 'none') it.cov = 'idle'; // todavía no hay nadie con cuenta en ningún puesto: el diagrama existe, pero nadie puede ejecutar nada todavía
        info[st.id] = it;
        if (it.cov !== 'none') s.label = `${s.label} · ${it.cov === 'idle' ? tr('processes.pos.tag_unassigned', null, '—') : it.n === 0 ? tr('processes.pos.tag_nobody', null, '0') : it.n === 1 ? tr('processes.pos.tag_one', null, '1') : tr('processes.pos.tag_many', { n: it.n }, String(it.n))}`;
    });
    // personas que pueden hacer algo de este proceso sin tener puesto
    const noPos = new Map();
    Object.values(info).forEach((it) => it.people.forEach((p) => { if (p.positionId == null && !noPos.has(p.id)) noPos.set(p.id, p); }));
    noPos.forEach((p) => gaps.push({ kind: 'personNoPosition', stepId: '', label: '', personId: p.id, personName: p.name, positionIds: [], href: '' }));

    // ---- las miradas: por persona / por acceso resaltan y atenúan; el diagrama es el mismo -----------------------------------------------------------------------------------------------------
    let me = null; let myLane = null;
    if (view === 'persona' && opts.personId != null && opts.personId !== '') { me = workerById.get(String(opts.personId)) || null; myLane = me && me.positionId != null && positions.has(me.positionId) ? lid(me.positionId) : null; }
    steps.forEach((st, i) => {
        const it = info[st.id]; const s = outSteps[i];
        const cls = [];
        if (it.cov !== 'none') cls.push(`cov-${it.cov}`);
        if (view === 'persona' && me) {
            const mine = it.people.some((p) => String(p.id) === String(me.id)) || (it.cov === 'none' && !!myLane && lane[i] === myLane);
            cls.push(mine ? 'fl-hi' : 'fl-dim'); it.mine = mine;
        } else if (view === 'acceso' && opts.accessHref) {
            const hit = st.screen === opts.accessHref || st.altScreen === opts.accessHref;
            cls.push(hit ? 'fl-hi' : 'fl-dim'); it.mine = hit;
        }
        s.cls = cls.join(' ');
        s.lane = lane[i];
        if (s.kind === 'step' && st.kind === 'notice') s.tone = 'sup'; // aquí el borde dice si alguien puede; los avisos (rojo, verde…) no se confunden con eso: todos en el gris de «avisos y soporte»
    });

    // ---- los carriles: un puesto con sus personas dentro, y los carriles fijos que se usaron ---------------------------------------------------------------------------------------------
    const firstSeen = new Map();
    lane.forEach((l, i) => { if (!firstSeen.has(l)) firstSeen.set(l, i); });
    const used = [...firstSeen.keys()];
    const order = [...used.filter(isPosLane), ...FIXED.filter((f) => firstSeen.has(f))];
    const peopleCount = (id) => withAccount(id).length;
    const lanes = order.map((id) => {
        if (isPosLane(id)) {
            const pid = Number(id.slice(1)); const p = positions.get(pid); const all = byPos.get(pid) || []; const n = peopleCount(pid);
            const sub = !all.length ? tr('processes.pos.sub_vacant', null, '—') : !n ? tr('processes.pos.sub_noaccount', null, '—') : n === 1 ? tr('processes.pos.sub_one', null, '1') : tr('processes.pos.sub_many', { n }, String(n));
            return { id, tone: all.length ? 'pos' : 'vac', name: p ? p.name : id, sub, positionId: pid, people: all.map((w) => personOf(w, false)), vacant: !all.length };
        }
        if (id === 'adm') return { id, tone: 'adm', name: tr('processes.pos.lane_adm', null, 'Admin'), sub: tr('processes.pos.sub_adm', null, ''), people: [] };
        if (id === 'gap') return { id, tone: 'gap', name: tr('processes.pos.lane_gap', null, '—'), sub: tr('processes.pos.sub_gap', null, ''), people: [] };
        return { id, tone: id, name: tr(`processes.lane.${id}`, null, id), sub: '', people: [] };
    });
    // encabezados: dejan sitio para el nombre del puesto y su renglón de personas (las columnas miden al menos 190 de ancho; las filas, el ancho de su encabezado)
    const maxName = Math.max(8, ...lanes.map((l) => String(l.name).length));
    const headRows = Math.max(132, Math.min(190, Math.ceil((maxName * 7.6) / 2) + 18));
    const headCols = Math.max(46, ...lanes.map((l) => (D.wrap(l.name, Math.max(8, Math.floor((190 - 24) / 7.6))).length + (l.sub ? D.wrap(l.sub, Math.max(8, Math.floor((190 - 24) / 6.6))).length : 0)) * 16 + 20));
    const def = { lanes: lanes.map(({ id, tone, name, sub }) => ({ id, tone, name, sub })), steps: outSteps, yesLabel: base.yesLabel, noLabel: base.noLabel, headCols, headRows };

    const stats = { ok: 0, gap: 0, idle: 0, none: 0 };
    Object.values(info).forEach((it) => { stats[it.cov] += 1; });
    return { def, info, gaps, lanes, stats, configured, empty: !positionList.length, view, personId: me ? me.id : null };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// TODO EL CLIENTE (pieza 6b): los pasos de TODOS los procesos del área contra TODOS los puestos, en una matriz; lo mismo por persona y por acceso, los huecos de todo el cliente y las pantallas que ningún proceso usa.
//   procs = los procesos (support-processes.json) · data = lo del servidor · o = { T, pathOf, titleOf(procId, stepId), screens: [{ href, path, label, catLabel, allowed }], view, personId, accessHref }
//   columns: los puestos que participan (hacen un paso o tienen su acceso) + Administrador + Sin responsable (si se usaron) + los demás puestos (participates: false; el visor los esconde o los muestra)
//   groups: por proceso, sus pasos: { cov, n, laneId (quién lo hace), positions (quién TIENE el acceso), people, extraN (por permiso extra), mine }
//   unused: pantallas del área, con acceso, que ningún proceso usa (contra o.usedProcs = TODOS los procesos si se pide: el filtro por proceso) · gaps: los huecos de cada proceso (y cada persona sin puesto, una sola vez)
function resolveAll(procs, data, o) {
    const opts = o || {};
    const T = opts.T || (() => '');
    const tr = (key, params, fallback) => T(key, params) || fallback || '';
    const positionList = (data && data.positions) || [];
    const positions = new Map(positionList.map((p, i) => [p.id, { ...p, order: i }]));
    const workers = (data && data.workers) || [];
    const byPos = new Map();
    workers.forEach((w) => { if (w.positionId != null && positions.has(w.positionId)) { if (!byPos.has(w.positionId)) byPos.set(w.positionId, []); byPos.get(w.positionId).push(w); } });
    const subOf = (id) => {
        const all = byPos.get(id) || []; const n = all.filter((w) => w.hasAccount).length;
        return !all.length ? tr('processes.pos.sub_vacant', null, '—') : !n ? tr('processes.pos.sub_noaccount', null, '—') : n === 1 ? tr('processes.pos.sub_one', null, '1') : tr('processes.pos.sub_many', { n }, String(n));
    };

    const groups = []; const gaps = []; const seenNoPos = new Set(); let configured = false;
    const ownerOrder = []; // puestos en el orden en que aparecen como dueños de un paso
    const used = new Set();
    const usedHref = new Set();
    (procs || []).forEach((proc) => {
        const r = resolve(proc, data, { T: opts.T, pathOf: opts.pathOf, D: opts.D, view: opts.view, personId: opts.personId, accessHref: opts.accessHref });
        configured = r.configured;
        const rows = proc.steps.map((st) => {
            const it = r.info[st.id];
            if (st.screen) usedHref.add(st.screen); if (st.altScreen) usedHref.add(st.altScreen);
            if (isPosLane(it.lane) && !ownerOrder.includes(it.lane)) ownerOrder.push(it.lane);
            used.add(it.lane); it.positions.forEach((id) => used.add(lid(id)));
            const counted = it.people.filter((p) => !p.noAccount && p.hasAccount !== false);
            return { key: `${proc.id}:${st.id}`, procId: proc.id, stepId: st.id, kind: st.kind, title: opts.titleOf ? opts.titleOf(proc.id, st.id) : st.id, href: it.href, path: it.path, cov: it.cov, reason: it.reason, n: it.n,
                laneId: it.lane, positions: it.positions.slice(), people: it.people, extraN: counted.filter((p) => p.extra).length, mine: it.mine === true, boss: !!it.boss };
        });
        groups.push({ procId: proc.id, rows });
        r.gaps.forEach((g) => {
            if (g.kind === 'personNoPosition') { if (seenNoPos.has(g.personId)) return; seenNoPos.add(g.personId); gaps.push({ ...g, procId: '' }); } else gaps.push({ ...g, procId: proc.id });
        });
    });
    // columnas
    const cols = [];
    const mk = (pid, participates) => { const p = positions.get(pid); return { id: lid(pid), kind: 'pos', positionId: pid, name: p.name, sub: subOf(pid), tone: (byPos.get(pid) || []).length ? 'pos' : 'vac', participates }; };
    const seenCol = new Set();
    ownerOrder.forEach((l) => { const pid = Number(l.slice(1)); if (positions.has(pid)) { cols.push(mk(pid, true)); seenCol.add(l); } });
    positionList.filter((p) => used.has(lid(p.id)) && !seenCol.has(lid(p.id))).forEach((p) => { cols.push(mk(p.id, true)); seenCol.add(lid(p.id)); });
    if (used.has('adm')) cols.push({ id: 'adm', kind: 'adm', name: tr('processes.pos.lane_adm', null, 'Admin'), sub: tr('processes.pos.sub_adm', null, ''), tone: 'adm', participates: true });
    if (used.has('gap')) cols.push({ id: 'gap', kind: 'gap', name: tr('processes.pos.lane_gap', null, '—'), sub: tr('processes.pos.sub_gap', null, ''), tone: 'gap', participates: true });
    positionList.filter((p) => !seenCol.has(lid(p.id))).forEach((p) => cols.push(mk(p.id, false)));

    const screens = opts.screens || [];
    // «pantallas que ningún proceso usa»: contra TODOS los procesos (o.usedProcs) aunque aquí solo se pida uno (el filtro por proceso del visor); sin o.usedProcs, contra los que se pasaron
    if (opts.usedProcs) { usedHref.clear(); opts.usedProcs.forEach((proc) => proc.steps.forEach((st) => { if (st.screen) usedHref.add(st.screen); if (st.altScreen) usedHref.add(st.altScreen); })); }
    const unused = screens.filter((s) => s.allowed && !usedHref.has(s.href)).map((s) => ({ href: s.href, path: s.path, label: s.label, catLabel: s.catLabel }));
    const stats = { procs: groups.length, rows: 0, ok: 0, gap: 0, idle: 0, none: 0, extraOnly: gaps.filter((g) => g.kind === 'extraOnly').length };
    groups.forEach((g) => g.rows.forEach((r) => { stats.rows += 1; stats[r.cov] += 1; }));
    let me = null;
    if (opts.view === 'persona' && opts.personId != null && opts.personId !== '') me = workers.find((w) => String(w.id) === String(opts.personId)) || null;
    return { columns: cols, groups, gaps, unused, stats, configured, empty: !positionList.length, personId: me ? me.id : null, personLaneId: me && me.positionId != null && positions.has(me.positionId) ? lid(me.positionId) : '' };
}

// TODO EL CLIENTE como DIAGRAMA (pieza 6c): los procesos del área, uno tras otro, en UN solo diagrama con carriles por puesto. Cada proceso abre con su título y una raya (no hay flecha de un proceso al siguiente).
//   Devuelve { def (para D.layout), info[`${procId}~${stepId}`] = { …lo de resolve, procId, stepId }, personId, personLaneId, stats, empty, configured }
//   o = lo mismo que resolveAll + titleOf(procId) (el título del proceso) + showIdle (agrega los puestos que no hacen ningún paso como carriles vacíos)
function resolveAllDiagram(procs, data, o) {
    const opts = o || {}; const D = getD(opts);
    const tr = (key, params, fallback) => (opts.T ? opts.T(key, params) : '') || fallback || '';
    const laneDefs = new Map(); const posIds = []; const steps = []; const info = {};
    let yesLabel = ''; let noLabel = '';
    (procs || []).forEach((proc) => {
        const r = resolve(proc, data, { T: opts.T, pathOf: opts.pathOf, D: opts.D, view: opts.view, personId: opts.personId, accessHref: opts.accessHref });
        if (!yesLabel) { yesLabel = r.def.yesLabel; noLabel = r.def.noLabel; }
        r.def.lanes.forEach((l) => { if (!laneDefs.has(l.id)) { laneDefs.set(l.id, l); if (isPosLane(l.id)) posIds.push(l.id); } });
        const pre = (id) => `${proc.id}~${id}`;
        r.def.steps.forEach((s, i) => {
            const c = { ...s, id: pre(s.id) };
            if (s.side) c.side = pre(s.side);
            if (s.noTo) c.noTo = pre(s.noTo);
            if (i === 0) { c.group = opts.titleOf ? opts.titleOf(proc.id) : proc.id; if (steps.length) c.brk = true; }
            steps.push(c);
        });
        Object.keys(r.info).forEach((id) => { info[pre(id)] = { ...r.info[id], procId: proc.id, stepId: id }; });
    });
    const all = resolveAll(procs, data, opts);
    if (opts.showIdle) all.columns.filter((c) => c.kind === 'pos' && !posIds.includes(c.id)).forEach((c) => { posIds.push(c.id); laneDefs.set(c.id, { id: c.id, tone: c.tone, name: c.name, sub: c.sub }); });
    const lanes = [...posIds, ...FIXED.filter((f) => laneDefs.has(f))].map((id) => { const l = laneDefs.get(id); return { id, tone: l.tone, name: l.name, sub: l.sub || '' }; });
    // encabezados: la misma cuenta que en un solo proceso (nombre del puesto + renglón de personas)
    const maxName = Math.max(8, ...lanes.map((l) => String(l.name).length));
    const headRows = Math.max(132, Math.min(190, Math.ceil((maxName * 7.6) / 2) + 18));
    const headCols = Math.max(46, ...lanes.map((l) => (D.wrap(l.name, Math.max(8, Math.floor((190 - 24) / 7.6))).length + (l.sub ? D.wrap(l.sub, Math.max(8, Math.floor((190 - 24) / 6.6))).length : 0)) * 16 + 20));
    return { def: { lanes, steps, yesLabel: yesLabel || tr('processes.yes', null, 'Sí'), noLabel: noLabel || tr('processes.no', null, 'No'), headCols, headRows }, info, personId: all.personId, personLaneId: all.personLaneId, stats: all.stats, empty: all.empty, configured: all.configured };
}

// Las rutas que se le piden al servidor: primero las de los pasos de los procesos, luego las demás pantallas del área (para «acceso sin proceso» y el filtro por acceso), sin pasar de 800
function areaPaths(procs, screens, pathOf) {
    const out = new Set(pathsOf(procs, pathOf));
    (screens || []).forEach((s) => { if (s && s.path && s.allowed) out.add(s.path); });
    return [...out].slice(0, 800);
}

// Todas las rutas de pantalla (apartado/pantalla) que usan los procesos dados: lo que se le pide al servidor
function pathsOf(procs, pathOf) {
    const out = new Set();
    (procs || []).forEach((p) => p.steps.forEach((st) => { const href = st.screen || st.altScreen; const path = href && pathOf ? pathOf(href) : ''; if (path) out.add(path); }));
    return [...out];
}

return { resolve, resolveAll, resolveAllDiagram, pathsOf, areaPaths, FIX, FIX_HREF, FIXED, KEYS };
}));
