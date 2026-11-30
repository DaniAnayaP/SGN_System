// ---------------------------------------------------------------------------
// Conecta en pantalla completa (Daniel, 2026-11-30, «Sí a lo recomendado», etapa 1): tres columnas como en Teams. A la izquierda la lista de siempre del panel (Todo · Chats · Grupos · Planes · Avisos, con «Nuevo mensaje»),
// al centro la conversación abierta y a la derecha el detalle (las personas del grupo). Todo lo dibuja Messages.js (Messages.mountFull) con las mismas rutas de /api/business/messages/*: aquí solo se revisa que la persona tenga la hoja
// «Pantalla completa» del árbol y se arma la pantalla. La dirección acepta #chat=ID o #group=ID (así llega el panel flotante al tocar «Abrir en pantalla completa»).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);

function lock(message) {
    $('conecta-root').innerHTML = '';
    const note = $('conecta-error');
    note.textContent = message;
    note.hidden = false;
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        let summary = null;
        try {
            const res = await fetch('/api/business/messages/summary', { credentials: 'include' });
            if (res.ok) summary = await res.json();
        } catch (err) { /* sin conexión: se avisa abajo */ }
        if (!summary) { lock(t('main.msgLoadError')); return; }
        // «Pantalla completa» es una hoja del árbol bajo el botón Conecta; el botón completo (o la administración del cliente) la trae
        if (!summary.can || !summary.can.fullScreen) { lock(t('main.msgFullNoAccess')); return; }
        await window.Messages.mountFull($('conecta-root'));
    } catch (err) {
        console.error('Conecta: no se pudo iniciar', err);
        lock(t('main.msgLoadError'));
    }
})();
})();
