// ---------------------------------------------------------------------------
// La página que abre el QR del ticket (/tk/<token>), SIN cuenta. Desde la pieza 4 de Facturas («comercios con SGN», 2026-12-23) además de decir de quién es el ticket deja PEDIR LA FACTURA de ese consumo: solo si SGN y el comercio abrieron el servicio
// (apagado por omisión: si no, sigue el mensaje de siempre). Reglas de esta página:
//   · La dirección es el token ALEATORIO del QR; el código corto del ticket no sirve para nada aquí. Se pide el TOTAL del ticket (la página nunca lo enseña) para saber que quien pide lo tiene en la mano.
//   · Quien pide recibe una CLAVE propia de esa solicitud (el servidor solo guarda su huella). Se guarda en este aparato (localStorage, solo de este ticket) y con ella ve cómo va y baja su XML y su PDF. Sin la clave no se ve nada.
//   · Nada de cookies, de estadísticas ni de servidores de fuera. Todo texto del servidor o escrito por la persona se escapa antes de pintarse.
//   · SGN no emite la factura ni la valida ante el SAT: la emite el comercio con su facturador. Los datos fiscales se borran a los 30 días. [POR CONFIRMAR con abogado/contador]
// Español por omisión; inglés solo si el aparato está en inglés.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const EN = /^en/i.test(navigator.language || '');
const TXT = {
    es: {
        loading: 'Cargando tu ticket…', nf_title: 'No encontramos este ticket', nf_text: 'Revisa que escaneaste el código completo del ticket. Si el problema sigue, pide ayuda en la sucursal.', nf_doc: 'Ticket no encontrado', ticket: 'Ticket {folio}',
        soon: 'Aquí podrás facturar este consumo y darnos tu opinión. Estamos terminando de prepararlo: tu código sigue siendo el mismo, vuelve a escanearlo más adelante.',
        expired: 'Ya pasó el mes de este ticket: ya no se puede pedir su factura.', taken: 'Ya se pidió la factura de este ticket. Si la pediste tú desde este aparato, escanea de nuevo el QR aquí mismo; si no, pide ayuda en la sucursal.',
        open_title: 'Pide la factura de este consumo', open_text: 'Llena tus datos fiscales y el comercio te la manda aquí en unos minutos. Te pedimos el total del ticket para saber que lo tienes en la mano.', until: 'Se puede pedir hasta el {date}.',
        f_total: 'Total del ticket', f_total_hint: 'Como sale impreso, por ejemplo 123.45', f_rfc: 'Tu RFC', f_name: 'Nombre o razón social (como en tu constancia fiscal)', f_zip: 'Código postal fiscal', f_regime: 'Régimen fiscal', f_use: 'Uso de la factura',
        f_email: 'Correo (opcional)', f_email_hint: 'Solo para que el comercio te escriba si hace falta. SGN no te manda nada.', f_pick: 'Elige…', f_consent: 'Acepto que SGN le mande estos datos al comercio para que emita mi factura. SGN los borra a los 30 días. SGN no emite la factura ni la valida ante el SAT. [POR CONFIRMAR con abogado/contador]',
        f_go: 'Pedir mi factura', f_busy: 'Pidiendo…', f_need_consent: 'Marca la casilla para continuar.', f_need_total: 'Escribe el total del ticket.', account: 'Tengo cuenta en Umbral', account_hint: 'Si ya tienes la app, pídela con tu cuenta y queda en tus gastos.',
        s_pending: 'Tu factura está en preparación: el comercio la emite y te llega aquí. Puedes cerrar esta página y volver a escanear el QR de tu ticket desde este mismo aparato para verla.', s_refresh: 'Ver cómo va',
        s_delivered: 'Tu factura está lista.', s_xml: 'Descargar XML', s_pdf: 'Descargar PDF', s_until: 'Podrás descargarla hasta el {date}.', s_gone: 'Los archivos de esta factura ya no están disponibles.', s_downloading: 'Descargando…',
        s_rejected: 'El comercio no pudo emitirla: {reason}.', s_retry: 'Corrige tus datos y vuelve a pedir (intento {n} de {max}).', s_retry_max: 'Ya llegaste al máximo de intentos. Habla con el comercio.', s_expired: 'Esta solicitud venció.',
        s_privacy: 'La clave de esta solicitud vive solo en este aparato. Si borras los datos del navegador no podrás ver la factura aquí.', s_nostore: 'Este navegador no deja guardar la clave: no cierres esta página hasta descargar tu factura.',
        reason_data: 'tus datos fiscales no están bien', reason_not_found: 'no encontró tu compra', reason_total: 'el total no coincide', reason_other: 'otro motivo',
        e_QR_TOTAL: 'El total no coincide con el del ticket.', e_QR_CLOSED: 'La factura de este ticket no se puede pedir por aquí.', e_QR_EXPIRED: 'Ya pasó el mes de este ticket: ya no se puede pedir su factura.', e_QR_TAKEN: 'Ya se pidió la factura de este ticket.',
        e_QR_RETRY_MAX: 'Ya llegaste al máximo de intentos. Habla con el comercio.', e_QR_TOO_MANY: 'El comercio tiene demasiadas solicitudes por atender. Intenta más tarde.', e_QR_RATE: 'Demasiados intentos. Espera un momento.', e_QR_SECRET: 'No encontramos esa solicitud en este aparato.', e_QR_STATE: 'Ese cambio ya no aplica. Actualiza la página.',
        e_NOT_FOUND: 'No encontramos este ticket.', e_default: 'No se pudo completar. Intenta de nuevo.', e_net: 'No hay conexión. Intenta de nuevo.',
        ef_rfc: 'Revisa el RFC (12 o 13 caracteres, sin el genérico).', ef_name: 'Escribe el nombre o la razón social.', ef_zip: 'El código postal debe tener 5 números.', ef_regime: 'Elige el régimen que corresponde a tu RFC.', ef_use: 'Elige el uso de la factura.', ef_email: 'Revisa el correo.',
    },
    en: {
        loading: 'Loading your ticket…', nf_title: 'We could not find this ticket', nf_text: 'Check that you scanned the whole code on the ticket. If the problem continues, ask for help at the branch.', nf_doc: 'Ticket not found', ticket: 'Ticket {folio}',
        soon: 'Here you will be able to invoice this purchase and give us your opinion. We are finishing getting it ready: your code stays the same, scan it again later.',
        expired: 'This ticket’s month has passed: its invoice can no longer be requested.', taken: 'The invoice for this ticket was already requested. If you requested it from this device, scan the QR here again; if not, ask for help at the branch.',
        open_title: 'Request the invoice for this purchase', open_text: 'Fill in your tax data and the business sends it to you here in a few minutes. We ask for the ticket total to know you have it in hand.', until: 'It can be requested until {date}.',
        f_total: 'Ticket total', f_total_hint: 'As printed, for example 123.45', f_rfc: 'Your RFC', f_name: 'Name or legal name (as on your tax certificate)', f_zip: 'Tax postal code', f_regime: 'Tax regime', f_use: 'Invoice use',
        f_email: 'Email (optional)', f_email_hint: 'Only so the business can write to you if needed. SGN sends you nothing.', f_pick: 'Choose…', f_consent: 'I agree that SGN sends this data to the business so it can issue my invoice. SGN deletes it after 30 days. SGN does not issue the invoice or validate it with the SAT. [TO BE CONFIRMED with lawyer/accountant]',
        f_go: 'Request my invoice', f_busy: 'Requesting…', f_need_consent: 'Tick the box to continue.', f_need_total: 'Type the ticket total.', account: 'I have an Umbral account', account_hint: 'If you already have the app, request it with your account and it lands in your expenses.',
        s_pending: 'Your invoice is being prepared: the business issues it and it arrives here. You can close this page and scan your ticket’s QR again from this same device to see it.', s_refresh: 'Check progress',
        s_delivered: 'Your invoice is ready.', s_xml: 'Download XML', s_pdf: 'Download PDF', s_until: 'You can download it until {date}.', s_gone: 'This invoice’s files are no longer available.', s_downloading: 'Downloading…',
        s_rejected: 'The business could not issue it: {reason}.', s_retry: 'Fix your data and request again (attempt {n} of {max}).', s_retry_max: 'You reached the maximum attempts. Talk to the business.', s_expired: 'This request expired.',
        s_privacy: 'This request’s key lives only on this device. If you clear the browser’s data you will not be able to see the invoice here.', s_nostore: 'This browser does not let the key be saved: do not close this page until you download your invoice.',
        reason_data: 'your tax data is not right', reason_not_found: 'it did not find your purchase', reason_total: 'the total does not match', reason_other: 'another reason',
        e_QR_TOTAL: 'The total does not match the ticket’s.', e_QR_CLOSED: 'The invoice for this ticket cannot be requested here.', e_QR_EXPIRED: 'This ticket’s month has passed: its invoice can no longer be requested.', e_QR_TAKEN: 'The invoice for this ticket was already requested.',
        e_QR_RETRY_MAX: 'You reached the maximum attempts. Talk to the business.', e_QR_TOO_MANY: 'The business has too many requests to handle. Try again later.', e_QR_RATE: 'Too many attempts. Wait a moment.', e_QR_SECRET: 'We could not find that request on this device.', e_QR_STATE: 'That change no longer applies. Refresh the page.',
        e_NOT_FOUND: 'We could not find this ticket.', e_default: 'It could not be completed. Try again.', e_net: 'No connection. Try again.',
        ef_rfc: 'Check the RFC (12 or 13 characters, not the generic one).', ef_name: 'Type the name or legal name.', ef_zip: 'The postal code must have 5 digits.', ef_regime: 'Choose the regime that matches your RFC.', ef_use: 'Choose the invoice use.', ef_email: 'Check the email.',
    },
};
// Nombres del catálogo del SAT [POR CONFIRMAR con contador]
const REGIME_NAMES = {
    es: { 601: 'General de Ley Personas Morales', 603: 'Personas Morales con Fines no Lucrativos', 605: 'Sueldos y Salarios e Ingresos Asimilados a Salarios', 606: 'Arrendamiento', 607: 'Enajenación o Adquisición de Bienes', 608: 'Demás ingresos',
        610: 'Residentes en el Extranjero sin Establecimiento Permanente en México', 611: 'Ingresos por Dividendos', 612: 'Personas Físicas con Actividades Empresariales y Profesionales', 614: 'Ingresos por intereses', 615: 'Ingresos por obtención de premios',
        616: 'Sin obligaciones fiscales', 620: 'Sociedades Cooperativas de Producción', 621: 'Incorporación Fiscal', 622: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', 623: 'Opcional para Grupos de Sociedades', 624: 'Coordinados',
        625: 'Plataformas Tecnológicas', 626: 'Régimen Simplificado de Confianza', 628: 'Hidrocarburos', 629: 'Regímenes Fiscales Preferentes y Empresas Multinacionales', 630: 'Enajenación de acciones en bolsa de valores' },
    en: { 601: 'General Law for Legal Entities', 603: 'Non-profit Legal Entities', 605: 'Wages and Salaries', 606: 'Leasing', 607: 'Sale or Acquisition of Goods', 608: 'Other income', 610: 'Foreign residents without a permanent establishment in Mexico',
        611: 'Dividend income', 612: 'Individuals with Business and Professional Activities', 614: 'Interest income', 615: 'Prize income', 616: 'No tax obligations', 620: 'Production Cooperatives', 621: 'Fiscal Incorporation', 622: 'Agriculture, Livestock, Forestry and Fishing',
        623: 'Optional for Groups of Companies', 624: 'Coordinated', 625: 'Technology Platforms', 626: 'Simplified Trust Regime (RESICO)', 628: 'Hydrocarbons', 629: 'Preferential Tax Regimes and Multinationals', 630: 'Stock exchange share sales' },
};
const REGIMES_PERSON = ['605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '621', '622', '625', '626', '629', '630'];
const REGIMES_COMPANY = ['601', '603', '610', '620', '622', '623', '624', '626', '628', '629', '630'];
const REGIMES_ALL = Array.from(new Set(REGIMES_PERSON.concat(REGIMES_COMPANY))).sort();
const USE_NAMES = {
    es: { G01: 'Adquisición de mercancías', G03: 'Gastos en general', I01: 'Construcciones', I02: 'Mobiliario y equipo de oficina por inversiones', I03: 'Equipo de transporte', I04: 'Equipo de cómputo y accesorios', I05: 'Dados, troqueles, moldes, matrices y herramental', I06: 'Comunicaciones telefónicas', I07: 'Comunicaciones satelitales', I08: 'Otra maquinaria y equipo',
        D01: 'Honorarios médicos, dentales y gastos hospitalarios', D02: 'Gastos médicos por incapacidad o discapacidad', D03: 'Gastos funerales', D04: 'Donativos', D05: 'Intereses reales por créditos hipotecarios', D06: 'Aportaciones voluntarias al SAR', D07: 'Primas por seguros de gastos médicos', D08: 'Gastos de transportación escolar obligatoria', D09: 'Depósitos en cuentas para el ahorro y planes de pensiones', D10: 'Pagos por servicios educativos (colegiaturas)', S01: 'Sin efectos fiscales' },
    en: { G01: 'Purchase of goods', G03: 'General expenses', I01: 'Construction', I02: 'Office furniture and equipment (investment)', I03: 'Transport equipment', I04: 'Computer equipment and accessories', I05: 'Dies, molds, matrices and tooling', I06: 'Telephone communications', I07: 'Satellite communications', I08: 'Other machinery and equipment',
        D01: 'Medical, dental and hospital expenses', D02: 'Medical expenses for incapacity or disability', D03: 'Funeral expenses', D04: 'Donations', D05: 'Real interest on mortgage loans', D06: 'Voluntary contributions to the SAR', D07: 'Medical expense insurance premiums', D08: 'Mandatory school transportation expenses', D09: 'Savings account deposits and pension plans', D10: 'Educational services (tuition)', S01: 'No tax effects' },
};
const USES = ['G01', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05', 'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'S01'];
const LANG = EN ? 'en' : 'es';
const T = (key, params) => { let text = TXT[LANG][key] != null ? TXT[LANG][key] : (TXT.es[key] != null ? TXT.es[key] : key); Object.keys(params || {}).forEach((k) => { text = text.split(`{${k}}`).join(String(params[k])); }); return text; };
const esc = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dateText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(EN ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''; };

const token = decodeURIComponent((location.pathname.split('/')[2] || '')).trim();
const card = document.getElementById('card');
document.documentElement.lang = LANG;
if (!/^[a-f0-9]{32}$/.test(token)) { document.title = T('nf_doc'); card.innerHTML = `<h1>${esc(T('nf_title'))}</h1><p class="msg">${esc(T('nf_text'))}</p>`; return; }
card.innerHTML = `<p class="msg" id="loading">${esc(T('loading'))}</p>`;
const KEY = `sgn.tk.${token}`;
let secret = '';
let canStore = true;
try { secret = localStorage.getItem(KEY) || ''; } catch (e) { canStore = false; }
const saveSecret = (value) => { secret = value; try { localStorage.setItem(KEY, value); } catch (e) { canStore = false; } };
const dropSecret = () => { secret = ''; try { localStorage.removeItem(KEY); } catch (e) { /* sin almacenamiento */ } };
let ticket = null; // lo que contestó /api/public/ticket/<token>
let pollTimer = 0; let polls = 0;

function notFound() {
    document.title = T('nf_doc');
    card.innerHTML = `<h1>${esc(T('nf_title'))}</h1><p class="msg">${esc(T('nf_text'))}</p>`;
}
const head = () => (ticket.hasLogo ? `<img class="logo" src="/api/public/ticket/${token}/logo" alt="">` : '')
    + `<h1>${esc(ticket.brand)}</h1>${ticket.branch ? `<p class="branch">${esc(ticket.branch)}</p>` : ''}<div class="folio">${esc(T('ticket', { folio: ticket.folio }))}</div>`;
const msg = (text, cls) => `<p class="msg${cls ? ` ${cls}` : ''}">${esc(text)}</p>`;
const errText = (code) => (TXT[LANG][`e_${code}`] != null ? T(`e_${code}`) : T('e_default'));

async function call(method, path, body, withSecret) {
    const headers = { 'Content-Type': 'application/json' };
    if (withSecret && secret) headers['x-inv-secret'] = secret;
    let res;
    try { res = await fetch(`/api/public/ticket/${token}${path}`, { method, cache: 'no-store', headers, body: body === undefined ? undefined : JSON.stringify(body) }); } catch (e) { throw Object.assign(new Error('net'), { code: 'NET' }); }
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { code: out.code || 'ERROR', field: out.field || '', status: res.status });
    return out;
}

// ---- cómo va la solicitud de este aparato ----
function stopPoll() { if (pollTimer) { clearTimeout(pollTimer); pollTimer = 0; } }
function renderStatus(r) {
    stopPoll();
    let body = '';
    if (r.state === 'delivered') {
        body = msg(T('s_delivered'), 'ok') + `<div class="actions">${r.hasXml ? `<button type="button" class="btn" data-dl="xml">${esc(T('s_xml'))}</button>` : ''}${r.hasPdf ? `<button type="button" class="btn" data-dl="pdf">${esc(T('s_pdf'))}</button>` : ''}</div>`
            + (r.hasXml || r.hasPdf ? (r.filesUntil ? msg(T('s_until', { date: dateText(r.filesUntil) })) : '') : msg(T('s_gone')));
    } else if (r.state === 'rejected') {
        const reason = TXT[LANG][`reason_${r.rejectCode}`] != null ? T(`reason_${r.rejectCode}`) : T('reason_other');
        body = msg(T('s_rejected', { reason }), 'bad') + (r.canRetry ? msg(T('s_retry', { n: Math.min(r.attempts + 1, r.maxAttempts), max: r.maxAttempts })) : msg(T('s_retry_max')));
    } else if (r.state === 'expired') {
        body = msg(T('s_expired'));
    } else {
        body = msg(T('s_pending')) + `<div class="actions"><button type="button" class="btn ghost" data-refresh="1">${esc(T('s_refresh'))}</button></div>`;
        if (document.visibilityState !== 'hidden' && polls < 40) pollTimer = setTimeout(() => { polls += 1; refresh(true); }, 15000);
    }
    card.innerHTML = `${head()}${body}${canStore ? msg(T('s_privacy'), 'small') : msg(T('s_nostore'), 'small bad')}<p class="err" id="err" role="alert" hidden></p>`;
    card.querySelectorAll('[data-dl]').forEach((b) => b.addEventListener('click', () => download(b.dataset.dl, b)));
    const again = card.querySelector('[data-refresh]'); if (again) again.addEventListener('click', () => refresh(false));
    if (r.state === 'rejected' && r.canRetry) renderForm(r);
}
function showErr(text) { const el = document.getElementById('err'); if (el) { el.textContent = text || ''; el.hidden = !text; } }
async function refresh(quiet) {
    try { renderStatus(await call('GET', '/invoice', undefined, true)); } catch (e) {
        if (!quiet) showErr(e.code === 'NET' ? T('e_net') : errText(e.code));
        if (e.code === 'QR_SECRET' || e.code === 'NOT_FOUND') { dropSecret(); stopPoll(); renderOpen(); }
    }
}
async function download(kind, btn) {
    const label = btn.textContent; btn.disabled = true; btn.textContent = T('s_downloading'); showErr('');
    try {
        const res = await fetch(`/api/public/ticket/${token}/invoice/file/${kind}`, { cache: 'no-store', headers: { 'x-inv-secret': secret } });
        if (!res.ok) { const out = await res.json().catch(() => ({})); throw Object.assign(new Error('failed'), { code: out.code || 'ERROR' }); }
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `factura-${String(ticket.folio).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 30)}.${kind}`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { showErr(e.code === 'QR_FILE_GONE' ? T('s_gone') : errText(e.code)); }
    btn.disabled = false; btn.textContent = label;
}

// ---- el formulario ----
function regimeOptions(list, chosen) {
    return `<option value="">${esc(T('f_pick'))}</option>${list.map((c) => `<option value="${c}"${c === chosen ? ' selected' : ''}>${esc(`${c} · ${REGIME_NAMES[LANG][c] || ''}`)}</option>`).join('')}`;
}
function renderForm(again) {
    const info = ticket.invoice || {};
    const holder = document.createElement('form'); holder.id = 'form'; holder.noValidate = true; holder.className = 'form';
    holder.innerHTML = `<h2>${esc(T('open_title'))}</h2>${msg(T('open_text'))}${info.expiresOn ? msg(T('until', { date: dateText(info.expiresOn) }), 'small') : ''}
        <label for="f-total">${esc(T('f_total'))}</label><input id="f-total" name="total" type="text" inputmode="decimal" autocomplete="off"><small>${esc(T('f_total_hint'))}</small>
        <label for="f-rfc">${esc(T('f_rfc'))}</label><input id="f-rfc" name="rfc" type="text" maxlength="13" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <label for="f-name">${esc(T('f_name'))}</label><input id="f-name" name="name" type="text" maxlength="120" autocomplete="off">
        <label for="f-zip">${esc(T('f_zip'))}</label><input id="f-zip" name="zip" type="text" inputmode="numeric" maxlength="5" autocomplete="off">
        <label for="f-regime">${esc(T('f_regime'))}</label><select id="f-regime" name="regime">${regimeOptions(REGIMES_ALL, '')}</select>
        <label for="f-use">${esc(T('f_use'))}</label><select id="f-use" name="use">${USES.map((u) => `<option value="${u}"${u === 'G03' ? ' selected' : ''}>${esc(`${u} · ${USE_NAMES[LANG][u] || ''}`)}</option>`).join('')}</select>
        <label for="f-email">${esc(T('f_email'))}</label><input id="f-email" name="email" type="email" maxlength="120" autocomplete="email" autocapitalize="off" spellcheck="false"><small>${esc(T('f_email_hint'))}</small>
        <label class="check" for="f-ok"><input id="f-ok" type="checkbox"> <span>${esc(T('f_consent'))}</span></label>
        <p class="err" id="ferr" role="alert" hidden></p>
        <button type="submit" class="btn" id="f-go">${esc(T('f_go'))}</button>
        ${again ? '' : `<a class="account" href="/mi#factura=${token}">${esc(T('account'))}</a><small>${esc(T('account_hint'))}</small>`}`;
    card.appendChild(holder);
    const rfc = holder.querySelector('#f-rfc'); const regime = holder.querySelector('#f-regime');
    rfc.addEventListener('input', () => {
        const value = rfc.value.replace(/[\s-]+/g, '').toUpperCase(); const kept = regime.value;
        const list = value.length === 12 ? REGIMES_COMPANY : value.length === 13 ? REGIMES_PERSON : REGIMES_ALL;
        regime.innerHTML = regimeOptions(list, list.indexOf(kept) >= 0 ? kept : '');
    });
    holder.addEventListener('submit', async (event) => {
        event.preventDefault();
        const ferr = holder.querySelector('#ferr'); const go = holder.querySelector('#f-go');
        const show = (text, field) => { ferr.textContent = text; ferr.hidden = !text; holder.querySelectorAll('.bad-field').forEach((el) => el.classList.remove('bad-field')); const el = field && holder.querySelector(`[name="${field}"]`); if (el) { el.classList.add('bad-field'); el.focus(); } };
        show('');
        const val = (name) => holder.querySelector(`[name="${name}"]`).value.trim();
        if (!val('total')) { show(T('f_need_total'), 'total'); return; }
        if (!holder.querySelector('#f-ok').checked) { show(T('f_need_consent')); return; }
        go.disabled = true; go.textContent = T('f_busy');
        try {
            const out = await call('POST', '/invoice-request', { total: val('total'), rfc: val('rfc').toUpperCase(), name: val('name'), zip: val('zip'), regime: val('regime'), cfdiUse: val('use'), email: val('email') }, true);
            if (out.secret) saveSecret(out.secret);
            polls = 0; renderStatus(out);
        } catch (e) {
            go.disabled = false; go.textContent = T('f_go');
            if (e.code === 'NET') { show(T('e_net')); return; }
            if (e.code === 'QR_FORM') { show(T(`ef_${e.field || 'rfc'}`), { rfc: 'rfc', name: 'name', zip: 'zip', regime: 'regime', use: 'use', email: 'email' }[e.field] || 'rfc'); return; }
            if (e.code === 'QR_TOTAL') { show(errText(e.code), 'total'); return; }
            if (e.code === 'QR_SECRET') { dropSecret(); }
            show(errText(e.code));
        }
    });
}

// ---- lo que se ve según el estado ----
function renderOpen() {
    const info = ticket.invoice || { state: 'closed' };
    let body = '';
    if (info.state === 'closed') body = msg(T('soon'));
    else if (info.state === 'expired') body = msg(T('expired'));
    else if (info.state === 'taken') body = msg(T('taken'));
    card.innerHTML = `${head()}${body}`;
    if (info.state === 'open') renderForm(null);
}
fetch(`/api/public/ticket/${token}`, { cache: 'no-store' }).then((res) => { if (!res.ok) throw new Error('not found'); return res.json(); }).then(async (data) => {
    ticket = data;
    document.title = `${T('ticket', { folio: data.folio })}${data.brand ? ` · ${data.brand}` : ''}`;
    if (secret) { // ya pidió desde este aparato: con su clave ve cómo va (también después del mes, o si el comercio apagó el servicio)
        try { renderStatus(await call('GET', '/invoice', undefined, true)); return; } catch (e) { if (e.code === 'QR_SECRET' || e.code === 'NOT_FOUND') dropSecret(); }
    }
    renderOpen();
}).catch(notFound);
})();
