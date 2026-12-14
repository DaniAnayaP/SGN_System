// ---------------------------------------------------------------------------
// «Historial de cambios de este registro» en la App 1 (la del equipo) — Daniel, 2026-12-13, diseño A de la maqueta «Historial de cambios en la App 1».
// Un círculo de reloj a la DERECHA del título del formulario (mismo estilo que el «Regresar») abre una hoja que sube desde abajo con lo que cambió en ese registro:
// quién, cuándo (hora de tu zona y, debajo, la hora base UTC), qué campo y «antes → después». Es SOLO LECTURA: un GET normal a
// /api/business/table-changes/:tableKey?recordId= (el mismo historial que ya ve la Web). NO usa la cola sin conexión: sin señal la hoja lo dice y ya.
//
// Lo comparten las 7 pantallas de formulario de la App 1 (Carga de combustible, Categorías de artículo —y sus 8 páginas—, Cotizaciones, Nuestras unidades,
// Nuestros artículos, Tipos de unidad y Traslados). Cada pantalla solo llama, al final de su render():
//     window.AppRowHistory.sync({ tableKey, recordId, t, titleEl, fields: FIELDS });
// (fields es opcional: con él, un valor de lista guardado como código —«premium»— se muestra con el texto de la pantalla —«Premium»—)
// con recordId = null en la lista y en un registro nuevo que todavía no se guarda (no hay historial que ver): ahí el botón no sale.
// Va en public/ y en FILES de mobile-app/sync-web-assets.js (el build del APK lo copia a mobile-app/www); los estilos están al final de AppInicio.css (.app-row-history-*).
// Las etiquetas de los campos salen del diccionario que ya trae cada pantalla (la clave que guarda el servidor, p. ej. «main.colCotRuta»): nunca se muestra una clave cruda.
// ---------------------------------------------------------------------------
(function () {
    'use strict';

    // Textos de respaldo: solo se usan si el diccionario de la pantalla no los trae (p. ej. el JSON de idioma no cargó sin señal). Los de siempre viven en i18n/es.json y en.json.
    const FALLBACK = {
        es: {
            'main.changeHistoryTitleRecord': 'Historial de cambios de este registro', 'main.changeHistoryCreated': 'Registro creado', 'main.changeHistoryDeleted': 'Registro eliminado',
            'main.changeHistoryRequestedBy': 'Solicitó', 'main.changeHistoryAuthorizedBy': 'Autorizó',
            'home.rowHistorySubtitle': 'Tu hora local; debajo, la hora base (UTC).', 'home.rowHistoryEmpty': 'Este registro todavía no tiene cambios.',
            'home.rowHistoryOffline': 'Sin conexión: el historial se ve cuando vuelva la señal.', 'home.rowHistoryError': 'No se pudo cargar el historial. Intenta de nuevo.',
            'home.rowHistoryNoAccess': 'Tu cuenta no tiene acceso al historial de esta pantalla.', 'home.rowHistoryRetry': 'Reintentar', 'home.rowHistoryClose': 'Cerrar',
            'home.rowHistoryLoading': 'Cargando…', 'home.rowHistoryField': 'Un campo', 'home.rowHistoryUnknownUser': 'Alguien',
        },
        en: {
            'main.changeHistoryTitleRecord': 'Change history for this record', 'main.changeHistoryCreated': 'Record created', 'main.changeHistoryDeleted': 'Record deleted',
            'main.changeHistoryRequestedBy': 'Requested by', 'main.changeHistoryAuthorizedBy': 'Authorized by',
            'home.rowHistorySubtitle': 'Your local time; below it, the base time (UTC).', 'home.rowHistoryEmpty': 'This record has no changes yet.',
            'home.rowHistoryOffline': 'No connection: the history shows when your signal is back.', 'home.rowHistoryError': "The history couldn't be loaded. Try again.",
            'home.rowHistoryNoAccess': "Your account doesn't have access to this screen's history.", 'home.rowHistoryRetry': 'Retry', 'home.rowHistoryClose': 'Close',
            'home.rowHistoryLoading': 'Loading…', 'home.rowHistoryField': 'A field', 'home.rowHistoryUnknownUser': 'Someone',
        },
    };
    const BTN_ID = 'app-row-history-btn';
    const OVERLAY_ID = 'app-row-history-overlay';
    const TABLE_KEY_RE = /^[a-z0-9-]{1,60}$/;
    let openToken = 0;       // cada apertura de la hoja trae el suyo: una respuesta tardía de una apertura anterior no pisa a la actual
    let onKeyDown = null;
    let opener = null;

    const currentLang = () => (document.documentElement.lang === 'es' ? 'es' : 'en');
    // texto de la pantalla; si no lo trae (la función t devuelve la misma clave), el de respaldo; nunca una clave cruda
    function tx(t, key, params) {
        let value = typeof t === 'function' ? t(key, params) : key;
        if (typeof value !== 'string' || value === key) {
            value = (FALLBACK[currentLang()] || {})[key] || '';
            if (params) value = value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '');
        }
        return value;
    }
    // etiqueta de un campo ("main.colCotRuta" → «Nombre / Ruta»); si la pantalla no la conoce, «Un campo», jamás la clave
    function fieldLabel(t, fieldKey) {
        if (!fieldKey) return '';
        const value = typeof t === 'function' ? t(fieldKey) : fieldKey;
        return typeof value === 'string' && value !== fieldKey ? value : tx(t, 'home.rowHistoryField');
    }

    // un valor de lista que el servidor guardó como código («premium», «active») se muestra con el mismo texto que la pantalla (Premium, Activo); si no se reconoce, queda tal cual
    function valueText(t, fields, fieldKey, value) {
        if (!value) return '';
        const field = Array.isArray(fields) ? fields.find((f) => f && f.labelKey === fieldKey) : null;
        if (field && Array.isArray(field.optionGroups)) {
            for (const group of field.optionGroups) {
                for (const option of (group && group.options) || []) {
                    if (String(option.value) !== String(value)) continue;
                    const text = option.labelKey ? t(option.labelKey) : option.label;
                    if (typeof text === 'string' && text && text !== option.labelKey) return text;
                }
            }
        }
        return value;
    }

    // ---- hora: se guarda en UTC y se muestra en la zona de quien mira, con la hora base debajo (misma regla que formatLocalStamp / formatUtcStamp de la Web) ----
    function parseUtc(value) {
        const s = String(value ?? '').trim();
        if (!s) return null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; // una fecha sola no es un sello UTC
        const iso = s.replace(' ', 'T');
        const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`);
        return Number.isNaN(date.getTime()) ? null : date;
    }
    function viewerZone() {
        try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
    }
    const pad2 = (n) => String(n).padStart(2, '0');
    function localStamp(date) {
        const zone = viewerZone();
        const p = {};
        new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
            .formatToParts(date).forEach((x) => { if (x.type !== 'literal') p[x.type] = Number(x.value); });
        let month = String(p.month);
        try { month = new Intl.DateTimeFormat(currentLang(), { timeZone: zone, month: 'short' }).format(date).replace('.', '').toLowerCase(); } catch { /* se queda el número */ }
        return `${pad2(p.day)}/${month}/${p.year} ${pad2(p.hour % 24)}:${pad2(p.minute)}:${pad2(p.second)}`;
    }
    function utcStamp(date) {
        const iso = date.toISOString();
        return `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`;
    }

    // ---- la hoja ----
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function closeSheet() {
        openToken += 1;
        const overlay = document.getElementById(OVERLAY_ID);
        if (overlay) overlay.remove();
        if (onKeyDown) { document.removeEventListener('keydown', onKeyDown, true); onKeyDown = null; }
        if (opener && document.contains(opener)) { try { opener.focus(); } catch { /* sin foco */ } }
        opener = null;
    }
    function buildItem(t, fields, change) {
        const li = el('li', 'app-row-history-item');
        const top = el('div', 'app-row-history-when');
        top.appendChild(el('span', 'app-row-history-who', change.changed_by || tx(t, 'home.rowHistoryUnknownUser')));
        const date = parseUtc(change.changed_at);
        const time = el('span', 'app-row-history-time');
        if (date) {
            time.appendChild(el('span', 'app-row-history-local', localStamp(date)));
            time.appendChild(el('small', 'app-row-history-utc', utcStamp(date)));
        } else {
            time.appendChild(el('span', 'app-row-history-local', change.changed_at ? String(change.changed_at) : '—'));
        }
        top.appendChild(time);
        li.appendChild(top);

        const what = el('p', 'app-row-history-what');
        if (change.action === 'create') {
            what.appendChild(el('b', '', tx(t, 'main.changeHistoryCreated')));
        } else if (change.action === 'delete') {
            what.appendChild(el('b', '', tx(t, 'main.changeHistoryDeleted')));
        } else {
            const label = fieldLabel(t, change.field_key);
            const hasValues = !!(change.old_value || change.new_value);
            what.appendChild(el('span', 'app-row-history-field', hasValues ? `${label}: ` : label));
            if (hasValues) {
                what.appendChild(el('span', change.old_value ? 'app-row-history-old' : 'app-row-history-none', valueText(t, fields, change.field_key, change.old_value) || '—')); // sin valor anterior: guion normal, sin tachar
                what.appendChild(el('span', 'app-row-history-arrow', ' → '));
                what.appendChild(change.new_value ? el('b', 'app-row-history-new', valueText(t, fields, change.field_key, change.new_value)) : el('span', 'app-row-history-none', '—'));
            }
        }
        li.appendChild(what);

        const by = [];
        if (change.requested_by) by.push(`${tx(t, 'main.changeHistoryRequestedBy')} ${change.requested_by}`);
        if (change.authorized_by) by.push(`${tx(t, 'main.changeHistoryAuthorizedBy')} ${change.authorized_by}`);
        if (by.length) li.appendChild(el('small', 'app-row-history-approval', by.join(' · ')));
        return li;
    }
    function openSheet(tableKey, recordId, t, fields, openerEl) {
        closeSheet();
        const token = openToken;
        opener = openerEl || null;
        const overlay = el('div', 'home-sheet-overlay app-row-history-overlay');
        overlay.id = OVERLAY_ID;
        const sheet = el('div', 'home-sheet app-row-history-sheet');
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.setAttribute('aria-labelledby', 'app-row-history-title');
        sheet.appendChild(el('div', 'home-sheet-handle'));
        const title = el('h3', 'home-sheet-title', tx(t, 'main.changeHistoryTitleRecord'));
        title.id = 'app-row-history-title';
        sheet.appendChild(title);
        sheet.appendChild(el('p', 'home-sheet-subtitle', tx(t, 'home.rowHistorySubtitle')));
        const body = el('div', 'app-row-history-body');
        body.tabIndex = 0;
        sheet.appendChild(body);
        const close = el('button', 'app-row-history-close', tx(t, 'home.rowHistoryClose'));
        close.type = 'button';
        close.addEventListener('click', closeSheet);
        sheet.appendChild(close);
        overlay.appendChild(sheet);
        overlay.addEventListener('click', (event) => { if (event.target === overlay) closeSheet(); });
        onKeyDown = (event) => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeSheet(); return; }
            if (event.key !== 'Tab') return;
            // el foco se queda dentro de la hoja: solo hay dos paradas (la lista, que se desplaza con el teclado, y «Cerrar»; más «Reintentar» si sale)
            const stops = Array.from(sheet.querySelectorAll('button, [tabindex="0"]'));
            if (!stops.length) return;
            const first = stops[0]; const last = stops[stops.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            else if (!sheet.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKeyDown, true);
        document.body.appendChild(overlay);
        close.focus();

        const showMessage = (key, withRetry) => {
            body.textContent = '';
            const box = el('div', 'app-row-history-state');
            box.setAttribute('role', 'status');
            box.appendChild(el('i', 'bx bx-history'));
            box.lastChild.setAttribute('aria-hidden', 'true');
            box.appendChild(el('p', '', tx(t, key)));
            if (withRetry) {
                const retry = el('button', 'app-row-history-retry', tx(t, 'home.rowHistoryRetry'));
                retry.type = 'button';
                retry.addEventListener('click', load);
                box.appendChild(retry);
            }
            body.appendChild(box);
        };
        async function load() {
            if (token !== openToken) return;
            body.textContent = '';
            body.appendChild(el('p', 'app-row-history-loading', tx(t, 'home.rowHistoryLoading')));
            if (navigator.onLine === false) { showMessage('home.rowHistoryOffline', true); return; }
            let res;
            try {
                const path = `/api/business/table-changes/${encodeURIComponent(tableKey)}?recordId=${encodeURIComponent(recordId)}`;
                res = await fetch(typeof window.apiUrl === 'function' ? window.apiUrl(path) : path, { credentials: 'include', cache: 'no-store' });
            } catch {
                if (token === openToken) showMessage('home.rowHistoryOffline', true); // no llegó al servidor: sin señal
                return;
            }
            if (token !== openToken) return;
            if (res.status === 403 || res.status === 404) { showMessage('home.rowHistoryNoAccess', false); return; }
            if (!res.ok) { showMessage('home.rowHistoryError', true); return; }
            let data;
            try { data = await res.json(); } catch { if (token === openToken) showMessage('home.rowHistoryError', true); return; }
            if (token !== openToken) return;
            const changes = Array.isArray(data && data.changes) ? data.changes : [];
            if (!changes.length) { showMessage('home.rowHistoryEmpty', false); return; }
            body.textContent = '';
            const list = el('ul', 'app-row-history-list');
            changes.forEach((change) => list.appendChild(buildItem(t, fields, change)));
            body.appendChild(list);
        }
        load();
    }

    // ---- el botón del encabezado ----
    function removeButton() {
        const old = document.getElementById(BTN_ID);
        if (!old) return;
        if (old.parentElement) old.parentElement.classList.remove('has-row-history');
        old.remove();
    }
    function sync(config) {
        const { tableKey, recordId, t, titleEl, fields } = config || {};
        const id = Number(recordId);
        const valid = TABLE_KEY_RE.test(String(tableKey || '')) && Number.isInteger(id) && id > 0;
        if (!valid || !titleEl || !titleEl.parentElement) { removeButton(); closeSheetIfOrphaned(); return; }
        const header = titleEl.parentElement;
        let btn = document.getElementById(BTN_ID);
        const label = tx(t, 'main.changeHistoryTitleRecord');
        if (!btn) {
            btn = el('button', 'home-subscreen-back app-row-history-btn');
            btn.type = 'button';
            btn.id = BTN_ID;
            btn.setAttribute('data-help-key', 'changeHistory');
            btn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
            header.appendChild(btn);
        }
        btn.setAttribute('aria-label', label);
        btn.title = label;
        // el botón siempre abre el historial del registro que está abierto ahora (la pantalla vuelve a llamar sync() en cada render)
        btn.onclick = () => openSheet(tableKey, id, t, fields, btn);
        header.classList.add('has-row-history');
    }
    // si la pantalla vuelve a la lista (o el registro se borra) con la hoja abierta, la hoja ya no tiene de qué hablar
    function closeSheetIfOrphaned() {
        if (document.getElementById(OVERLAY_ID)) closeSheet();
    }

    window.AppRowHistory = { sync, close: closeSheet };
})();
