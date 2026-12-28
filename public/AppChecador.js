// ---------------------------------------------------------------------------
// App 1 · «Mi checador» (Recursos Humanos › Checador): la misma pantalla «Mi checador» de la Web y la misma que la persona ve en Umbral (ChkMine.js), hecha para el celular de la persona del negocio.
//   · Checar (Entrada / Descanso / Salida), Mis checadas, Análisis y Tiempo extra y tiempo libre; «Fuera del lugar» se marca pero NUNCA se bloquea.
//   · La ubicación solo se pide al checar y al abrir esta pantalla dentro de su turno, con su permiso, con aviso visible; fuera del turno no se guarda nada, y nada corre en segundo plano.
//   · Sirve sin señal: si al checar no hay señal, la checada se guarda en la cola de la App (AppOfflineSync.js) con su hora REAL y se manda sola al volver la señal; si ya no valía (por ejemplo ya tenía la entrada)
//     sale en «No se aplicó» y el servidor la anota. Al abrir sin señal se ofrece lo último que se vio (hoy) para poder checar.
//   · Los botones son del árbol (Checar, Pedir tiempo libre, …): el servidor los revisa en cada acción. Con el servicio cerrado por SGN solo se ve el aviso «todavía no está disponible».
// Mismas rutas y reglas que la Web (/api/business/checador/mine*). Lo compartido (idioma, estilo, cola, avisos) vive en AppBizCommon.js; la pantalla en sí vive en ChkMine.js.
// ---------------------------------------------------------------------------
(function () {
const { t, lang, showToast, el, sync, createScreen } = window.AppBiz;
const API = '/api/business/checador';
const S = createScreen({
    api: API, overviewPath: '/mine/state', cachePrefix: 'sgn-am-chk-', recordPrefix: 'am-chk', titleKey: 'menu.chkMi', offCode: 'CHK_OFF',
});
// La pantalla de la persona decide sola si está cerrada o sin acceso (ChkMine.js): aquí no se pide nada aparte.
S.load = async () => { S.offlineView = false; S.mode = 'ok'; };
let ctl = null;
let lastQueued = 0;
const HEADERS = { 'Content-Type': 'application/json' };

async function call(method, sub, body) {
    const res = await fetch(window.apiUrl(`${API}/mine${sub}`), { method, credentials: 'include', headers: HEADERS, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 401) { window.location.replace('Login.html'); return { status: 401, json: {} }; }
    return { status: res.status, json: await res.json().catch(() => ({})) };
}
// La checada: con señal va directo (la hora la pone el servidor); sin señal se guarda en la cola de la App con su hora real y la marca «offline» para que el servidor la respete.
async function punch(body) {
    try { return await call('POST', '/punch', body); } catch { /* sin señal: va a la cola */ }
    const KT = window.ChkMine.tools(lang).T; const desc = `${t('menu.chkMi')} · ${KT(body.meal ? 'mealStart' : ({ in: 'in', out: 'out', break_start: 'breakStart', break_end: 'breakEnd' }[body.kind] || 'in'))}`;
    let r;
    try { r = await sync().offlineAwareFetch(`${API}/mine/punch`, { method: 'POST', headers: HEADERS, credentials: 'include', body: JSON.stringify({ ...body, offline: true }) }, desc, `am-chk:${body.actionId}`, null, { rejectable: true }); } catch { return { status: 0, json: {}, net: true }; }
    if (r.queued) { await S.refreshQueue(); return { queued: true, status: 0, json: {} }; }
    return { status: r.status, json: r.body || {} };
}

// «Agregar tiempo extra»: igual que la checada, sin señal se queda en la cola de la App (el servidor no la repite: lleva su clave)
async function extra(body) {
    try { return await call('POST', '/extra', body); } catch { /* sin señal: va a la cola */ }
    const desc = `${t('menu.chkMi')} · ${window.ChkMine.tools(lang).T('xtOpen')} · ${body.date} ${body.from}–${body.to}`;
    let r;
    try { r = await sync().offlineAwareFetch(`${API}/mine/extra`, { method: 'POST', headers: HEADERS, credentials: 'include', body: JSON.stringify(body) }, desc, `am-chkx:${body.actionId}`, null, { rejectable: true }); } catch { return { status: 0, json: {}, net: true }; }
    if (r.queued) { await S.refreshQueue(); return { queued: true, status: 0, json: {} }; }
    return { status: r.status, json: r.body || {} };
}

function render() {
    S.titleEl.textContent = t('menu.chkMi');
    S.bodyEl.innerHTML = '';
    S.banners();
    const host = el('div', 'chk-app-host');
    host.id = 'chk-host';
    S.bodyEl.appendChild(host);
    const scope = `app.${S.user && S.user.sub !== undefined && S.user.sub !== null ? `${S.user.clientId || 0}-${S.user.sub}` : 'anon'}`;
    if (!ctl) {
        ctl = window.ChkMine.mount(host, {
            lang, scope, toast: (m) => showToast(m), api: async (method, sub, body) => { try { return await call(method, sub, body); } catch { return { status: 0, json: {}, net: true }; } }, punch, extra,
            changed: (st) => { if (window.SgnWidget) window.SgnWidget.state(st); },
        });
    } else {
        ctl.attach(host);
        // al reconectar la cola se vacía: se vuelve a leer «hoy» para verlo como quedó en el servidor
        if (lastQueued && !S.queuedCount()) ctl.reload();
    }
    lastQueued = S.queuedCount();
}
S.boot(render);
})();
