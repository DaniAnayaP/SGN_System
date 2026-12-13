// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Código QR (Daniel, 2026-12-10).
// El QR PERMANENTE del negocio: lleva solo la dirección fija https://…/n/<clave> y lo que el cliente ve al escanearlo (servicios, equipo, horario, marca) se lee en ese momento, así que un QR impreso sigue sirviendo.
// Solo cambia si el negocio lo pide a propósito («Cambiar el QR», con confirmación): el anterior deja de servir. La cuadrícula viene del servidor y aquí solo se dibuja.
// Botones del árbol: Copiar enlace, Descargar QR y Cambiar el QR. Rutas en endCustomersRoutes.js (/api/business/ec/qr).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t } = C;
const API = '/api/business/ec/qr';
const st = { data: null };
const $ = (id) => document.getElementById(id);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        $('cli-qr-copy').addEventListener('click', copyLink);
        $('cli-qr-download').addEventListener('click', () => downloadQr(st.data.qrRows));
        $('cli-qr-change').addEventListener('click', changeQr);
        $('cli-qr-listed').addEventListener('change', toggleListed);
        $('cli-qr-finance').addEventListener('change', toggleFinance);
        $('cli-qr-history').addEventListener('click', () => Dashboard.openChangeHistory('ec-qr', st.data && st.data.clientId));
        await load();
    } catch (err) {
        console.error('Código QR: failed to initialize', err);
    }
})();

async function load() {
    try {
        st.data = await C.api('GET', API);
        draw();
    } catch (err) {
        console.error('Código QR: failed to load', err);
        Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
// El QR como imagen vectorial (mismo dibujo que el de «Enlace y QR» de SaaS): módulos negros sobre blanco con su margen
function qrSvg(rows) {
    const n = rows.length; const quiet = 4; const size = n + quiet * 2;
    let d = '';
    rows.forEach((row, y) => { let x = 0; while (x < n) { if (row[x] === '1') { let end = x; while (end < n && row[end] === '1') end += 1; d += `M${x + quiet} ${y + quiet}h${end - x}v1h-${end - x}z`; x = end; } else x += 1; } });
    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function downloadQr(rows) {
    const n = rows.length; const quiet = 4; const scale = 12; const size = (n + quiet * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#000';
    rows.forEach((row, y) => { for (let x = 0; x < n; x += 1) if (row[x] === '1') ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); });
    canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'qr-mis-clientes.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
}
async function copyLink() {
    const url = st.data && st.data.url;
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch {
        const probe = document.createElement('textarea'); probe.value = url; document.body.appendChild(probe); probe.select();
        try { document.execCommand('copy'); } catch { /* sin portapapeles: el enlace sigue a la vista para copiarlo a mano */ }
        probe.remove();
    }
    Dashboard.showToast(t('main.cliQrCopied'), 'success');
}
function draw() {
    const d = st.data; const ab = d.abilities || {};
    $('cli-qr-box').innerHTML = qrSvg(d.qrRows);
    $('cli-qr-url').textContent = d.url;
    $('cli-qr-copy').hidden = !ab.canCopyQr;
    $('cli-qr-download').hidden = !ab.canDownloadQr;
    const open = $('cli-qr-open'); open.href = d.url; open.hidden = false;
    $('cli-qr-danger').hidden = !ab.canChangeQr;
    // «Aparecer en Mi cartera»: sin el acceso del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual
    const listed = $('cli-qr-listed');
    listed.checked = !!d.listed; listed.disabled = !ab.canToggleListed;
    $('cli-qr-listed-locked').hidden = !!ab.canToggleListed;
    // «Finanzas personales» (Daniel, 2026-12-12): ya es un servicio de SGN para todas las personas; esta casilla queda SIEMPRE bloqueada (no oculta), con su valor guardado, y la pantalla lo explica. Ya no gobierna nada.
    const finance = $('cli-qr-finance');
    finance.checked = !!d.finance; finance.disabled = true;
    $('cli-qr-finance-locked').hidden = true;
    $('cli-qr-counts').textContent = t('main.cliQrCounts', { customers: d.counts.customers, appointments: d.counts.appointments });
    const last = $('cli-qr-lastchange');
    last.textContent = '';
    if (d.tokenChangedAt) {
        // la fecha se escribe en la hora del negocio con el mismo estilo del resto del sistema (se guarda en UTC y se muestra local)
        const when = document.createElement('span');
        Dashboard.renderTimeStamp(when, d.tokenChangedAt);
        const parts = t('main.cliQrLastChange', { when: '\u0000', who: d.tokenChangedBy || '—' }).split('\u0000');
        last.append(parts[0], when, parts[1] || '');
    } else {
        last.textContent = t('main.cliQrOriginal');
    }
}
// Prende o apaga «Aparecer en Mi cartera» (apagado por omisión). El cambio queda en el historial de esta pantalla.
async function toggleListed(event) {
    const box = event.target; const wanted = box.checked;
    box.disabled = true;
    try {
        st.data = await C.api('PUT', `${API}/listed`, { listed: wanted });
        draw();
        Dashboard.showToast(t(st.data.listed ? 'main.cliQrListedOn' : 'main.cliQrListedOff'), 'success');
    } catch (err) {
        box.checked = !wanted; box.disabled = false;
        Dashboard.showToast(C.errorText(err), 'error');
    }
}
// Prende o apaga «Ofrecer Finanzas personales» (apagado por omisión). El negocio no ve ningún dato de las finanzas de nadie; el cambio queda en el historial de esta pantalla.
async function toggleFinance(event) {
    const box = event.target; const wanted = box.checked;
    box.disabled = true;
    try {
        st.data = await C.api('PUT', `${API}/finance`, { finance: wanted });
        draw();
        Dashboard.showToast(t(st.data.finance ? 'main.cliQrFinanceOn' : 'main.cliQrFinanceOff'), 'success');
    } catch (err) {
        box.checked = !wanted; box.disabled = false;
        Dashboard.showToast(C.errorText(err), 'error');
    }
}
async function changeQr() {
    if (!(await Dashboard.confirm(t('main.cliQrChangeAsk')))) return;
    try {
        st.data = await C.api('POST', `${API}/regenerate`, { confirm: true });
        draw();
        Dashboard.showToast(t('main.cliQrChanged'), 'success');
    } catch (err) {
        Dashboard.showToast(C.errorText(err), 'error');
    }
}
})();
