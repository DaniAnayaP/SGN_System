// ---------------------------------------------------------------------------
// Dashboard (home) page. All shell logic (sidebar, i18n, settings, logout,
// auth guard) lives in Dashboard.js, loaded before this file.
// ---------------------------------------------------------------------------
// «Revisión de tus accesos nuevos» (Material de apoyo › Evaluación de 15 preguntas; APAGADA por omisión): si las evaluaciones están encendidas y a esta persona le toca revisar alguna ficha, Inicio siempre lo dice y lleva a «Mis evaluaciones».
// Apagadas, sin nada pendiente o sin sesión de una compañía: no se dibuja nada (sin parpadeo).
async function showEvalCard() {
    const root = document.getElementById('home-eval-root');
    if (!root) return;
    try {
        const res = await fetch('/api/business/material-eval/me', { credentials: 'include', cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.enabled) return;
        const pending = (data.items || []).filter((i) => i.status === 'pending' && i.published);
        if (!pending.length) return;
        const en = localStorage.getItem('lang') === 'en';
        const nameOf = (item) => (en ? (item.label.en || item.label.es) : item.label.es);
        const required = pending.filter((i) => i.mode === 'screen' || i.mode === 'system').length;
        const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
        const card = make('aside', 'ev-home-card');
        card.setAttribute('role', 'status');
        card.dataset.helpKey = 'evInicio';
        const icon = make('i', 'bx bx-task'); icon.setAttribute('aria-hidden', 'true');
        const names = pending.slice(0, 3).map(nameOf).join(', ');
        const more = pending.length - 3;
        const text = make('div', 'ev-home-text');
        text.append(make('h2', '', Dashboard.t('main.evHomeTitle')), make('p', 'ev-home-names', more > 0 ? `${names} ${Dashboard.t('main.evHomeMore', { n: more })}` : names), make('p', 'ev-home-hint', Dashboard.t(required ? 'main.evHomeHintRequired' : 'main.evHomeHint', { n: required })));
        const go = make('a', 'btn', Dashboard.t('main.evHomeGo'));
        go.href = 'MaterialApoyo-Evaluacion.html';
        card.append(icon, text, go);
        root.replaceChildren(card);
    } catch { /* sin respuesta: no se dibuja nada */ }
}

(async function init() {
    try {
        await Dashboard.initDashboard({ activePage: 'home' });
        showEvalCard();
        // Primer ingreso de un usuario nuevo: el recorrido de la pantalla (un instante después, para que el menú ya esté dibujado)
        if (Dashboard.maybeStartTour) setTimeout(() => { Dashboard.maybeStartTour(); }, 900);
    } catch (err) {
        console.error('Dashboard failed to initialize:', err);
    }
})();
