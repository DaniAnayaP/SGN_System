// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONSEJOS (Daniel, 2026-12-21), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiTips, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endTipsRoutes.js (/api/public/mi/tips/*); los consejos los escribe SGN desde la Web (UMBRAL › Consejos).
//   · EL NOMBRE del servicio está en UNA sola llave de texto: `tp_title` (es «Consejos», en «Tips»). Para cambiarlo basta esa llave (y, en el servidor, SERVICE_NAME de endTipsDb.js).
//   · Es un servicio como Notas y Calendario (Daniel, 2026-12-21: «al final del día es un servicio»): su mes de prueba y su contrato salen de mi-umbral.js (S.me.umbral.tips); «Abrir» y todo lo de abajo solo funcionan con acceso (S.me.tips.visible).
//     Quien NO lo tiene ve en Inicio el ANZUELO: el título del consejo del día (nada más) y, al tocarlo, la hoja «Conocer» de Consejos con «Probar mes de prueba» y «Contratar» (data-act="um-info"; la hoja la pinta mi-umbral.js).
//   · Dentro del servicio la barra de abajo cambia (como en Notas y Calendario): Umbral · Hoy · Temas · Guardados.
//       - Hoy: el «Consejo del día» (el que SGN marcó para hoy o, si no hay, uno que rota por día) y debajo «Para todos» / «Para mí».
//       - Temas: Vida diaria, Trabajo, Casa… → sus apartados → la lista. Un consejo es «Consejo» (se lee rápido) o «Paso a paso» (con pasos numerados).
//       - Guardados: los que guardaste y los que leíste hace poco, con búsqueda por palabra, y «Mis datos de Consejos» (descargar o borrar con el PIN).
//   · «Mi etapa» y «Me interesa» NO se guardan aquí: viven en «Mi perfil › Sobre mí». profileTips() es la ÚNICA función que los lee (S.me.about); si no hay nada, «Para mí» enseña la fila «Completar en Mi perfil».
//   · Sin internet se puede LEER lo último visto y guardar o marcar «Me sirvió»: queda en este aparato y se manda solo al volver la señal.
//   · Aviso corto debajo de cada consejo («Es una guía general.»): lo escribe SGN en la Web; aquí solo se pinta. Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        tp_title: 'Consejos', tp_tile_sub: 'Ideas sencillas para la casa, el trabajo y el día a día',
        tp_navUmbral: 'Umbral', tp_navUmbralAria: 'Volver al menú de Umbral', tp_navToday: 'Hoy', tp_navTopics: 'Temas', tp_navSaved: 'Guardados',
        tp_today_label: 'Consejo del día', tp_read: 'Leer', tp_for_all: 'Para todos', tp_for_me: 'Para mí', tp_scope_aria: 'Qué consejos ver',
        tp_h_all: 'Más consejos', tp_h_me: 'Elegidos para ti', tp_all_topics: 'Ver todos los temas',
        tp_prof_t: 'Completar en Mi perfil', tp_prof_s: 'Cuéntanos tu etapa y lo que te interesa para ver primero lo más útil para ti. Es opcional.',
        tp_min: '{n} min', tp_kind_tip: 'Consejo', tp_kind_steps: 'Paso a paso', tp_steps1: '1 paso', tp_steps: '{n} pasos', tp_example: 'Ejemplo',
        tp_topics_h: 'Elige un tema', tp_count1: '1 consejo', tp_count: '{n} consejos', tp_sub_all: 'Todos', tp_kind_all: 'Todos', tp_back_topics: 'Todos los temas', tp_subs_aria: 'Apartados', tp_kinds_aria: 'Tipo de consejo',
        tp_empty_all: 'Todavía no hay consejos. Vuelve pronto.', tp_empty_topic: 'No hay consejos con este filtro.', tp_empty_saved: 'Aún no guardas ninguno. Abre un consejo y toca «Guardar».', tp_empty_recent: 'Todavía no has leído ninguno.', tp_empty_search: 'No encontramos nada con «{q}».',
        tp_seg_saved: 'Guardados', tp_seg_recent: 'Leídos hace poco', tp_seg_aria: 'Qué lista ver', tp_search: 'Buscar por una palabra', tp_search_aria: 'Buscar en esta lista',
        tp_back: 'Volver', tp_needs: 'Necesitas', tp_steps_h: 'Paso a paso', tp_watch: 'Ojo', tp_reviewed: 'Revisado por {name}',
        tp_save: 'Guardar', tp_saved: 'Guardado', tp_useful: 'Me sirvió', tp_share: 'Compartir', tp_actions_aria: 'Qué hacer con este consejo',
        tp_copied: 'Copiado: ya puedes pegarlo donde quieras.', tp_queued: 'Listo. Se enviará cuando haya internet.', tp_offline_shown: 'Sin internet: se ve lo último que abriste.',
        tp_loading: 'Cargando…', tp_load_err: 'No pudimos cargar. Intenta de nuevo.', tp_retry: 'Reintentar',
        tp_e_ERROR: 'Algo salió mal. Intenta de nuevo.', tp_e_LIMIT: 'Ya llegaste al máximo de guardados. Quita alguno para guardar más.', tp_e_NOT_FOUND: 'Este consejo ya no está.', tp_e_TIPS_OFF: 'Consejos no está disponible por ahora.',
        tp_data_title: 'Mis datos de {name}', tp_data_hint: 'Tus guardados, lo que leíste hace poco y lo que te sirvió. Puedes descargarlos o borrarlos cuando quieras.', tp_data_yo: 'Aunque el servicio esté cerrado, tus datos siguen contigo. Puedes descargarlos o borrarlos.',
        tp_dl: 'Descargar mis datos', tp_dl_done: 'Descarga lista.', tp_del_data: 'Borrar mis datos', tp_del_data_ask: 'Se borran tus guardados, lo que leíste y lo que marcaste «Me sirvió». No se puede deshacer. Escribe tu PIN para confirmar.',
        tp_pin: 'PIN', tp_cancel: 'Cancelar', tp_del_do: 'Borrar', tp_del_data_done: 'Listo: se borraron tus datos de {name}.',
        tp_home_aria: 'Abrir el consejo del día', tp_teaser_aria: 'Conocer el servicio Consejos: {title}', um_hook_tips: 'Un consejo corto cada día',
        um_about_tips_w: 'Consejos cortos y fáciles de leer para la casa, el trabajo y el día a día.', um_about_tips_1: 'Cada día hay un consejo nuevo para ti.', um_about_tips_2: 'Guarda los que te sirven y búscalos después por una palabra.', um_about_tips_3: 'Algunos van paso a paso, con una lista de lo que necesitas.',
        um_about_tips_n: 'Es una guía general. Tus guardados son solo tuyos y puedes descargarlos o borrarlos cuando quieras.',
    },
    en: {
        tp_title: 'Tips', tp_tile_sub: 'Simple ideas for home, work and everyday life',
        tp_navUmbral: 'Umbral', tp_navUmbralAria: 'Back to the Umbral menu', tp_navToday: 'Today', tp_navTopics: 'Topics', tp_navSaved: 'Saved',
        tp_today_label: 'Tip of the day', tp_read: 'Read', tp_for_all: 'For everyone', tp_for_me: 'For me', tp_scope_aria: 'Which tips to see',
        tp_h_all: 'More tips', tp_h_me: 'Picked for you', tp_all_topics: 'See all topics',
        tp_prof_t: 'Complete in My profile', tp_prof_s: 'Tell us your stage of life and what you like to see the most useful tips first. It is optional.',
        tp_min: '{n} min', tp_kind_tip: 'Tip', tp_kind_steps: 'Step by step', tp_steps1: '1 step', tp_steps: '{n} steps', tp_example: 'Example',
        tp_topics_h: 'Pick a topic', tp_count1: '1 tip', tp_count: '{n} tips', tp_sub_all: 'All', tp_kind_all: 'All', tp_back_topics: 'All topics', tp_subs_aria: 'Sections', tp_kinds_aria: 'Kind of tip',
        tp_empty_all: 'There are no tips yet. Come back soon.', tp_empty_topic: 'There are no tips with this filter.', tp_empty_saved: 'You have not saved any yet. Open a tip and tap “Save”.', tp_empty_recent: 'You have not read any yet.', tp_empty_search: 'We found nothing with “{q}”.',
        tp_seg_saved: 'Saved', tp_seg_recent: 'Read recently', tp_seg_aria: 'Which list to see', tp_search: 'Search by a word', tp_search_aria: 'Search this list',
        tp_back: 'Back', tp_needs: 'You will need', tp_steps_h: 'Step by step', tp_watch: 'Watch out', tp_reviewed: 'Reviewed by {name}',
        tp_save: 'Save', tp_saved: 'Saved', tp_useful: 'It helped me', tp_share: 'Share', tp_actions_aria: 'What to do with this tip',
        tp_copied: 'Copied: you can paste it anywhere.', tp_queued: 'Done. It will be sent when there is internet.', tp_offline_shown: 'No internet: you see what you opened last.',
        tp_loading: 'Loading…', tp_load_err: 'We could not load. Try again.', tp_retry: 'Try again',
        tp_e_ERROR: 'Something went wrong. Try again.', tp_e_LIMIT: 'You reached the maximum of saved tips. Remove one to save more.', tp_e_NOT_FOUND: 'This tip is no longer there.', tp_e_TIPS_OFF: 'Tips is not available right now.',
        tp_data_title: 'My {name} data', tp_data_hint: 'What you saved, what you read recently and what helped you. You can download or delete it whenever you want.', tp_data_yo: 'Even if the service is closed, your data stays with you. You can download or delete it.',
        tp_dl: 'Download my data', tp_dl_done: 'Download ready.', tp_del_data: 'Delete my data', tp_del_data_ask: 'This deletes what you saved, what you read and what you marked “It helped me”. It cannot be undone. Type your PIN to confirm.',
        tp_pin: 'PIN', tp_cancel: 'Cancel', tp_del_do: 'Delete', tp_del_data_done: 'Done: your {name} data was deleted.',
        tp_home_aria: 'Open the tip of the day', tp_teaser_aria: 'Learn about the Tips service: {title}', um_hook_tips: 'A short tip every day',
        um_about_tips_w: 'Short, easy-to-read tips for home, work and everyday life.', um_about_tips_1: 'A new tip for you every day.', um_about_tips_2: 'Save the ones that help and find them later by a word.', um_about_tips_3: 'Some go step by step, with a list of what you need.',
        um_about_tips_n: 'It is a general guide. What you save is only yours and you can download or delete it whenever you want.',
    },
};

const COLOR = '#6B8E23'; // el verde oliva del servicio (el anillo, el mosaico y la tarjeta de Inicio)
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_TODAY = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const ICON_TOPICS = svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>');
const ICON_SAVED = svg('<path d="M6 3h12v18l-6-4-6 4z"/>');
const ICON_STEPS = svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>');
const ICON_CHEV = svg('<path d="m9 6 6 6-6 6"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_SHARE = svg('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
const ICON_THUMB = svg('<path d="M7 11v9H4v-9z"/><path d="M7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 17.5 20H7"/>');
const ICON_USER = svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>');
const ICON_EYE = svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const TOPIC_ICON = {
    work: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
    home: svg('<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    life: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0"/><path d="M9 9h.01M15 9h.01"/>'),
    health: svg('<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>'),
    law: svg('<path d="M12 3v18M6 21h12"/><path d="M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>'),
    money: svg('<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2 0 0 0-2.5-1.5c-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2A2.5 2 0 0 1 9.5 15M12 6.5v1.5M12 16v1.5"/>'),
};
// Lo que la persona dice de sí en «Mi perfil › Sobre mí» (S.me.about) → lo que entiende este servicio. Cada tema de gusto cae en un tema de Consejos; lo que no cae en ninguno se ignora.
const STAGE_OF = { single: 'single', couple: 'couple', married: 'couple', kids: 'kids', retired: 'retired' };
const TOPIC_OF = { home: 'home', cooking: 'home', startups: 'work', finance: 'money', wellness: 'health', family: 'life' };
const STEP_MAX = 99; const LIST_MAX = 200;

window.MiTips = function MiTips(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `tpq.${phoneKey()}`; const cKey = () => `tpc.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.tips && S.me.tips.visible);
    const offline = () => navigator.onLine === false;
    const owns = (view) => view === 'tips';
    const err = (e) => { const k = `tp_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const pad2 = (v) => String(v).padStart(2, '0');
    const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
    const fold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const K = {
        screen: 'today', scope: 'all', topic: '', sub: '', kindF: '', seg: 'saved', q: '', qT: 0,
        home: null, homeLang: '', homeDay: '', homeP: null, homeTry: 0, teaser: null, teaserLang: '', teaserDay: '', teaserP: null, teaserTry: 0, base: 'idle', all: null, saved: null, recent: null, search: null,
        reader: null, readerId: 0, queue: { items: [] }, syncing: false, seq: 0, bSeq: 0, sSeq: 0, sFlight: '', cache: null, offlineShown: false, error: '', // seq: el lector · bSeq: Hoy y Temas · sSeq: Guardados
    };
    const repaint = () => { if (S.view === 'tips' && !S.modal) H.render(); };

    // Si el servidor dice que Consejos ya no está, se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && e.code === 'TIPS_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; K.seq += 1; K.reader = null; K.all = null; K.home = null; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // ---- «Para mí»: lo único que se lee del perfil (S.me.about). Sin datos o sin permiso de la persona, no se usa nada: sale «Completar en Mi perfil». ----
    function profileTips() {
        const a = S.me && S.me.about;
        const stage = a && typeof a === 'object' ? STAGE_OF[a.lifeStage] || '' : '';
        const topics = a && Array.isArray(a.tastes) ? Array.from(new Set(a.tastes.map((x) => TOPIC_OF[x]).filter(Boolean))) : [];
        return { stage, topics, usable: !!(a && a.optIn && (stage || topics.length)) };
    }
    function meScore(it, p) {
        let n = 0;
        if (p.stage) n += it.stages.includes(p.stage) ? 2 : it.stages.length ? 0 : 1; // sin etapas = vale para todas
        if (p.topics.includes(it.topic)) n += 1;
        return n;
    }

    // ---- lo guardado en este aparato: la cola de «Guardar» / «Me sirvió» sin enviar y lo último que se vio ----
    const okQ = (it) => !!it && typeof it === 'object' && (it.kind === 'save' || it.kind === 'useful') && Number.isInteger(it.id) && it.id > 0 && typeof it.on === 'boolean';
    function loadQueue() { try { const q = JSON.parse(H.store.get(qKey(), '') || '{}'); K.queue = { items: Array.isArray(q.items) ? q.items.filter(okQ) : [] }; } catch { K.queue = { items: [] }; } }
    const saveQueue = () => { if (!phoneKey()) return; if (!K.queue.items.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(K.queue)); };
    function loadCache() {
        if (K.cache) return K.cache;
        try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); K.cache = c && typeof c === 'object' ? c : {}; } catch { K.cache = {}; }
        for (const k of ['home', 'all', 'saved', 'recent', 'tips', 'teaser']) if (!K.cache[k] || typeof K.cache[k] !== 'object') K.cache[k] = {};
        return K.cache;
    }
    function cachePut(kind, key, value) {
        if (!phoneKey()) return; const c = loadCache(); c[kind][key] = kind === 'tips' ? { v: value, ts: Date.now() } : value;
        if (kind === 'tips') { const keys = Object.keys(c.tips).sort((a, b) => c.tips[b].ts - c.tips[a].ts); keys.slice(25).forEach((k) => delete c.tips[k]); }
        try { H.store.set(cKey(), JSON.stringify(c)); } catch { /* sin espacio: se sigue sin guardar lo visto */ }
    }
    const cacheGet = (kind, key) => { const c = loadCache()[kind][key]; return kind === 'tips' ? (c && c.v) || null : c || null; };

    // Lo que quedó en la cola se ve encima de lo que trae el servidor (así se ve al instante, igual que si ya se hubiera enviado)
    const flagOf = (kind, id, fallback) => { for (let i = K.queue.items.length - 1; i >= 0; i--) { const q = K.queue.items[i]; if (q.kind === kind && q.id === id) return q.on; } return fallback; };
    const overItem = (it) => ({ ...it, saved: flagOf('save', it.id, it.saved) });
    const overTip = (t) => ({ ...t, saved: flagOf('save', t.id, t.saved), useful: flagOf('useful', t.id, t.useful) });
    const overItems = (list) => list.map(overItem);

    // ---- datos ----
    const L = () => H.lang();
    function loadHome(force) { // una sola petición a la vez: Inicio, Hoy y Temas esperan la misma
        const day = todayStr();
        if (!force && K.home && K.homeLang === L() && K.homeDay === day) return Promise.resolve();
        if (K.homeP) return K.homeP;
        K.homeTry = Date.now();
        K.homeP = (async () => {
            try {
                const out = await H.api('GET', `/tips/home?d=${day}&lang=${L()}`);
                K.home = out; K.homeLang = L(); K.homeDay = day; cachePut('home', L(), { ...out, day });
            } catch (e) {
                if (bad(e, true)) return;
                const c = cacheGet('home', L()); if (c) { K.home = c; K.homeLang = L(); K.homeDay = c.day || day; }
            }
        })().finally(() => { K.homeP = null; });
        return K.homeP;
    }
    async function loadAll() {
        try {
            const out = await H.api('GET', `/tips/list?lang=${L()}`);
            K.all = { items: out.items || [], total: out.total || 0, lang: L() }; cachePut('all', L(), K.all); K.offlineShown = false; return true;
        } catch (e) {
            if (bad(e, true)) return false;
            const c = cacheGet('all', L());
            if (c) { K.all = c; K.offlineShown = true; return true; }
            K.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('tp_load_err'); return false;
        }
    }
    async function loadBase() {
        const seq = ++K.bSeq; K.base = 'loading'; K.error = '';
        await Promise.all([loadHome(true), loadAll()]);
        if (seq !== K.bSeq) return;
        K.base = K.all ? 'ok' : 'err'; if (K.base === 'ok') K.error = ''; repaint();
    }
    const listPath = (scope, q) => `/tips/list?lang=${L()}&scope=${scope}${q ? `&q=${encodeURIComponent(q)}` : ''}`;
    async function loadScope(scope) { // Guardados o Leídos hace poco (sin palabra: se guarda para leer sin internet)
        const q = K.q.trim(); const key = `${scope}|${q}`; if (K.sFlight === key) return;
        K.sFlight = key; const seq = ++K.sSeq; let res;
        try {
            const out = await H.api('GET', listPath(scope, q));
            res = { items: out.items || [], total: out.total || 0 };
        } catch (e) {
            if (bad(e, true)) { if (K.sFlight === key) K.sFlight = ''; return; }
            const base = K[scope] || cacheGet(scope, L());
            if (q) res = { items: base ? base.items.filter((it) => fold(it.title).includes(fold(q))) : [], total: 0, local: true };
            else res = base || { items: [], total: 0, failed: true };
        }
        if (K.sFlight === key) K.sFlight = '';
        if (seq !== K.sSeq) return;
        if (q) K.search = { q, scope, ...res }; else { K[scope] = res; if (!res.failed) cachePut(scope, L(), res); K.search = null; }
        if (S.view === 'tips' && K.screen === 'saved' && !K.reader && !S.modal) { if (!patchList()) H.render(); }
    }
    const searchNow = () => { K.qT = 0; loadScope(K.seg); };

    // ---- el lector ----
    async function readTip(id) {
        if (!(id > 0)) return;
        const seq = ++K.seq; K.readerId = id; K.reader = { id, loading: true }; K.offlineShown = false; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/tips/${id}?lang=${L()}`);
            if (seq !== K.seq) return;
            cachePut('tips', `${id}.${L()}`, out.tip); K.reader = overTip(out.tip); repaint();
            if (!offline()) H.api('POST', `/tips/${id}/seen`).then(() => { K.recent = null; }, () => { /* no era nada importante */ });
        } catch (e) {
            if (seq !== K.seq || bad(e, true)) return;
            const c = cacheGet('tips', `${id}.${L()}`);
            if (c) { K.reader = overTip(c); K.offlineShown = true; repaint(); return; }
            K.reader = { id, error: e && e.code === 'NOT_FOUND' ? T('tp_e_NOT_FOUND') : e && e.code === 'OFFLINE' ? H.T('offline') : T('tp_load_err') }; repaint();
        }
    }
    // Abrir el consejo desde Inicio: se entra al servicio y se lee de una vez
    function openAt(id) { S.view = 'tips'; S.modal = null; K.screen = 'today'; K.topic = ''; loadQueue(); H.render(); window.scrollTo(0, 0); readTip(id); if (K.base !== 'ok') loadBase(); }
    const closeReader = () => { K.seq += 1; K.reader = null; K.readerId = 0; H.render(); };

    // ---- guardar y «Me sirvió»: se ven al instante y se mandan (o esperan en la cola si no hay internet) ----
    function patchFlag(id, on) { // «guardado» en todas las copias que hay a la vista
        const touch = (list) => { if (list && list.items) list.items.forEach((it) => { if (it.id === id) it.saved = on; }); };
        touch(K.all); touch(K.saved); touch(K.recent); touch(K.search); if (K.home && K.home.tip && K.home.tip.id === id) K.home.tip.saved = on;
        if (K.reader && K.reader.id === id && !K.reader.loading) K.reader.saved = on;
        if (K.saved) {
            const has = K.saved.items.some((it) => it.id === id);
            if (!on) K.saved.items = K.saved.items.filter((it) => it.id !== id);
            else if (!has) { const src = (K.all && K.all.items.find((it) => it.id === id)) || (K.reader && K.reader.id === id && K.reader); if (src) K.saved.items.unshift({ id: src.id, kind: src.kind, topic: src.topic, sub: src.sub, stages: src.stages, title: src.title, minutes: src.minutes, steps: src.steps, example: src.example, saved: true }); }
            cachePut('saved', L(), K.saved);
        }
        if (K.all) cachePut('all', L(), K.all);
        for (const lg of ['es', 'en']) { const c = cacheGet('tips', `${id}.${lg}`); if (c) { c.saved = on; cachePut('tips', `${id}.${lg}`, c); } } // lo guardado para leer sin internet también se pone al día
    }
    function enqueue(item) {
        item.ts = Date.now(); K.queue.items = K.queue.items.filter((q) => !(q.kind === item.kind && q.id === item.id)); K.queue.items.push(item); saveQueue();
    }
    function toggleSave(id) {
        const cur = K.reader && K.reader.id === id ? !!K.reader.saved : false; const on = !cur;
        patchFlag(id, on); enqueue({ kind: 'save', id, on }); H.render(); sync();
    }
    function toggleUseful(id) {
        if (!K.reader || K.reader.id !== id || K.reader.loading) return;
        const on = !K.reader.useful; K.reader.useful = on;
        for (const lg of ['es', 'en']) { const c = cacheGet('tips', `${id}.${lg}`); if (c) { c.useful = on; cachePut('tips', `${id}.${lg}`, c); } }
        enqueue({ kind: 'useful', id, on }); H.render(); sync();
    }
    async function sync() {
        if (K.syncing || !visible() || !K.queue.items.length || offline()) return;
        K.syncing = true; let sent = 0;
        try {
            while (K.queue.items.length) {
                const it = K.queue.items[0];
                try {
                    await H.api('PUT', `/tips/${it.id}/${it.kind}`, { on: it.on });
                    K.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e && (e.code === 'OFFLINE' || e.code === 'TIPS_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED' || e.code === 'MUST_CHANGE_PIN' || e.code === 'RATE_LIMIT')) { if (e.code !== 'OFFLINE' && e.code !== 'RATE_LIMIT') bad(e, true); break; }
                    K.queue.items.shift(); saveQueue();
                    if (e && e.code === 'LIMIT' && it.kind === 'save') { patchFlag(it.id, false); H.toast(T('tp_e_LIMIT')); repaint(); }
                }
            }
        } finally { K.syncing = false; }
        if (sent && visible()) H.reloadMe(); // «Mis datos de Consejos» aparece o desaparece según lo que haya guardado
    }

    // ---- compartir: solo el texto del consejo (sin ligas) ----
    function shareText(t) {
        const parts = [t.title, ''];
        String(t.body || '').split('\n').filter(Boolean).forEach((p) => parts.push(p));
        if (t.materials && t.materials.length) { parts.push('', `${T('tp_needs')}:`); t.materials.forEach((m) => parts.push(`- ${m}`)); }
        if (t.stepList && t.stepList.length) { parts.push('', `${T('tp_steps_h')}:`); t.stepList.forEach((s, i) => parts.push(`${i + 1}. ${s}`)); }
        if (t.watch) parts.push('', `${T('tp_watch')}: ${t.watch}`);
        return parts.join('\n');
    }
    async function share() {
        const t = K.reader; if (!t || t.loading || t.error) return; const text = shareText(t);
        try {
            if (navigator.share) { await navigator.share({ title: t.title, text }); return; }
            if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); H.toast(T('tp_copied')); return; }
            H.toast(T('tp_e_ERROR'));
        } catch (e) { if (e && e.name === 'AbortError') return; H.toast(T('tp_e_ERROR')); }
    }

    // ---- pintado ----
    const minutes = (n) => T('tp_min', { n: Math.max(1, Number(n) || 1) });
    const metaOf = (it) => [T(it.kind === 'steps' ? 'tp_kind_steps' : 'tp_kind_tip'), it.kind === 'steps' && it.steps ? T(it.steps === 1 ? 'tp_steps1' : 'tp_steps', { n: Math.min(it.steps, STEP_MAX) }) : '', minutes(it.minutes)].filter(Boolean).join(' · ');
    const exTag = (it) => (it.example ? `<span class="tp-ex">${esc(T('tp_example'))}</span>` : '');
    const countText = (n) => T(n === 1 ? 'tp_count1' : 'tp_count', { n });
    const topicIcon = (key) => TOPIC_ICON[key] || ICON;
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('tp_loading'))}"></div></div>`;
    const offlineNote = () => (K.offlineShown ? `<p class="mi-note" role="status">${esc(T('tp_offline_shown'))}</p>` : '');
    const failBox = () => `<p class="mi-empty">${esc(K.error || T('tp_load_err'))}</p><button type="button" class="mi-btn block" data-act="tp-retry">${esc(T('tp_retry'))}</button>`;
    function row(it) {
        return `<button type="button" class="tp-row" data-act="tp-read" data-id="${it.id}"><span class="tp-ri" aria-hidden="true">${it.kind === 'steps' ? ICON_STEPS : ICON}</span><span class="tp-rt"><b>${esc(it.title)}</b><small>${esc(metaOf(it))}</small></span>${exTag(it)}${it.saved ? `<span class="tp-rs" role="img" aria-label="${esc(T('tp_saved'))}">${ICON_SAVED}</span>` : ''}<span class="tp-go" aria-hidden="true">${ICON_CHEV}</span></button>`;
    }
    const rows = (list) => `<div class="tp-list">${list.map(row).join('')}</div>`;

    function todayView() {
        if (K.base === 'loading' && !K.home) return spin();
        if (K.base === 'err' && !K.home) return failBox();
        const h = K.home; const t = h && h.tip;
        if (!t) return `${offlineNote()}<p class="mi-empty">${esc(T('tp_empty_all'))}</p>`;
        const tip = overItem(t);
        const hero = `<button type="button" class="tp-hero" data-act="tp-read" data-id="${tip.id}"><span class="tp-hero-top"><span class="tp-hero-ico" aria-hidden="true">${ICON}</span><span class="tp-hero-lab">${esc(T('tp_today_label'))}</span>${tip.example ? `<span class="tp-ex tp-ex-on">${esc(T('tp_example'))}</span>` : ''}</span>
            <strong class="tp-hero-t">${esc(tip.title)}</strong>${t.lead ? `<span class="tp-hero-lead">${esc(t.lead)}</span>` : ''}
            <span class="tp-hero-foot"><span>${esc(metaOf(tip))}</span><span class="tp-hero-go">${esc(T('tp_read'))}${ICON_CHEV}</span></span></button>`;
        const p = profileTips(); const all = K.all ? overItems(K.all.items).filter((it) => it.id !== tip.id) : [];
        let list = all.slice().sort((a, b) => b.id - a.id); let head = T('tp_h_all'); let prof = '';
        if (K.scope === 'me') {
            if (p.usable) { head = T('tp_h_me'); list = all.slice().sort((a, b) => meScore(b, p) - meScore(a, p) || b.id - a.id); } // sin datos del perfil no se finge que están elegidos para ella: se queda «Más consejos»
            else prof = `<button type="button" class="tp-prof" data-act="tp-profile"><span class="tp-prof-ico" aria-hidden="true">${ICON_USER}</span><span class="tp-prof-tx"><b>${esc(T('tp_prof_t'))}</b><small>${esc(T('tp_prof_s'))}</small></span><span class="tp-go" aria-hidden="true">${ICON_CHEV}</span></button>`;
        }
        const seg = `<div class="tp-seg" role="group" aria-label="${esc(T('tp_scope_aria'))}"><button type="button" data-act="tp-scope" data-value="all" aria-pressed="${K.scope === 'all'}">${esc(T('tp_for_all'))}</button><button type="button" data-act="tp-scope" data-value="me" aria-pressed="${K.scope === 'me'}">${esc(T('tp_for_me'))}</button></div>`;
        const picks = list.slice(0, 6);
        return `${offlineNote()}${hero}${seg}${prof}${picks.length ? `<h2 class="tp-h">${esc(head)}</h2>${rows(picks)}` : ''}
            <button type="button" class="mi-btn ghost block" data-act="tp-tab" data-screen="topics">${esc(T('tp_all_topics'))}</button>`;
    }

    function topicsView() {
        if (K.base === 'loading' && !K.all) return spin();
        if (!K.home || !K.all) return K.base === 'err' ? failBox() : spin();
        const topics = K.home.topics || [];
        if (!K.topic) {
            return `${offlineNote()}<h1>${esc(T('tp_topics_h'))}</h1><div class="tp-grid">${topics.map((t) => `<button type="button" class="tp-tcard" data-act="tp-topic" data-value="${esc(t.key)}"><span class="tp-ti" aria-hidden="true">${topicIcon(t.key)}</span><b>${esc(t.name)}</b><small>${esc(countText(t.count))}</small></button>`).join('')}</div>`;
        }
        const tp = topics.find((t) => t.key === K.topic) || { key: K.topic, name: K.topic, subs: [] };
        const mine = overItems(K.all.items.filter((it) => it.topic === K.topic));
        const subs = (tp.subs || []).filter((s) => s.count > 0);
        const kinds = Array.from(new Set(mine.map((it) => it.kind)));
        const chip = (act, val, label, on) => `<button type="button" class="tp-chip" data-act="${act}" data-value="${esc(val)}" aria-pressed="${on}">${esc(label)}</button>`;
        const subBar = subs.length > 1 ? `<div class="tp-chips" role="group" aria-label="${esc(T('tp_subs_aria'))}">${chip('tp-sub', '', T('tp_sub_all'), !K.sub)}${subs.map((s) => chip('tp-sub', s.key, s.name, K.sub === s.key)).join('')}</div>` : '';
        const kindBar = kinds.length > 1 ? `<div class="tp-chips" role="group" aria-label="${esc(T('tp_kinds_aria'))}">${chip('tp-kindf', '', T('tp_kind_all'), !K.kindF)}${chip('tp-kindf', 'tip', T('tp_kind_tip'), K.kindF === 'tip')}${chip('tp-kindf', 'steps', T('tp_kind_steps'), K.kindF === 'steps')}</div>` : '';
        const shown = mine.filter((it) => (!K.sub || it.sub === K.sub) && (!K.kindF || it.kind === K.kindF)).sort((a, b) => b.id - a.id);
        return `${offlineNote()}<button type="button" class="tp-backlink" data-act="tp-topics-back">${ICON_BACK}<span>${esc(T('tp_back_topics'))}</span></button><h1 class="tp-h1"><span class="tp-ti" aria-hidden="true">${topicIcon(tp.key)}</span>${esc(tp.name)}</h1>${subBar}${kindBar}
            ${shown.length ? rows(shown) : `<p class="mi-empty">${esc(T('tp_empty_topic'))}</p>`}`;
    }

    // la lista de Guardados (o de lo leído hace poco, o el resultado de la búsqueda): se repinta sola cuando llega la respuesta, sin tocar la caja de búsqueda
    function savedList() {
        const q = K.q.trim(); const src = q ? K.search : K[K.seg];
        if (!src || (q && K.search && K.search.scope !== K.seg)) return spin();
        if (src.failed) return failBox();
        const items = overItems(src.items);
        if (!items.length) return `<p class="mi-empty">${esc(q ? T('tp_empty_search', { q }) : T(K.seg === 'recent' ? 'tp_empty_recent' : 'tp_empty_saved'))}</p>`;
        return rows(items);
    }
    function patchList() { const el = document.getElementById('mi-tp-list'); if (!el) return false; el.innerHTML = savedList(); return true; }
    function savedView() {
        const wantQ = K.q.trim(); if (wantQ ? !(K.search && K.search.scope === K.seg && K.search.q === wantQ) : !K[K.seg]) loadScope(K.seg);
        const seg = `<div class="tp-seg" role="group" aria-label="${esc(T('tp_seg_aria'))}"><button type="button" data-act="tp-seg" data-value="saved" aria-pressed="${K.seg === 'saved'}">${esc(T('tp_seg_saved'))}</button><button type="button" data-act="tp-seg" data-value="recent" aria-pressed="${K.seg === 'recent'}">${esc(T('tp_seg_recent'))}</button></div>`;
        const box = `<div class="mi-field tp-search"><label class="mi-sr" for="mi-tp-q">${esc(T('tp_search_aria'))}</label><input id="mi-tp-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${esc(T('tp_search'))}" value="${esc(K.q)}"></div>`;
        return `${offlineNote()}<h1>${esc(T('tp_navSaved'))}</h1>${window.MiReports ? window.MiReports.button('tips') : ''}${seg}${box}<div id="mi-tp-list" aria-live="polite">${savedList()}</div>${dataCard(true)}`;
    }

    function readerView() {
        const t = K.reader;
        const back = `<button type="button" class="tp-backlink" data-act="tp-reader-back">${ICON_BACK}<span>${esc(T('tp_back'))}</span></button>`;
        if (t.loading) return `${back}${spin()}`;
        if (t.error) return `${back}<p class="mi-empty">${esc(t.error)}</p>`;
        const paras = String(t.body || '').split('\n').filter((x) => x.trim()).map((x) => `<p>${esc(x)}</p>`).join('');
        const mats = t.materials && t.materials.length ? `<section class="tp-blk"><h2>${esc(T('tp_needs'))}</h2><ul class="tp-mats">${t.materials.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></section>` : '';
        const steps = t.stepList && t.stepList.length ? `<section class="tp-blk"><h2>${esc(T('tp_steps_h'))}</h2><ol class="tp-steps">${t.stepList.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol></section>` : '';
        const watch = t.watch ? `<aside class="tp-watch"><b>${esc(T('tp_watch'))}</b><p>${esc(t.watch)}</p></aside>` : '';
        const acts = `<div class="tp-acts" role="group" aria-label="${esc(T('tp_actions_aria'))}">
            <button type="button" class="tp-act" data-act="tp-save" data-id="${t.id}" aria-pressed="${!!t.saved}">${ICON_SAVED}<span>${esc(T(t.saved ? 'tp_saved' : 'tp_save'))}</span></button>
            <button type="button" class="tp-act" data-act="tp-useful" data-id="${t.id}" aria-pressed="${!!t.useful}">${ICON_THUMB}<span>${esc(T('tp_useful'))}</span></button>
            <button type="button" class="tp-act" data-act="tp-share" data-id="${t.id}">${ICON_SHARE}<span>${esc(T('tp_share'))}</span></button></div>`;
        return `${back}${offlineNote()}<article class="tp-art"><div class="tp-art-meta"><span>${esc(metaOf(t))}</span>${exTag(t)}</div><h1 class="tp-art-t">${esc(t.title)}</h1>
            <div class="tp-body">${paras}</div>${mats}${steps}${watch}</article>${acts}
            ${t.reviewedBy ? `<p class="tp-rev">${ICON_EYE}<span>${esc(T('tp_reviewed', { name: t.reviewedBy }))}</span></p>` : ''}${t.notice ? `<p class="tp-notice">${esc(t.notice)}</p>` : ''}`;
    }

    function view() {
        if (K.base === 'idle') { K.base = 'loading'; loadBase(); } // entró sin pasar por open() (por ejemplo, tras reiniciar el estado): se lee lo del día
        const body = K.reader ? readerView() : K.screen === 'topics' ? topicsView() : K.screen === 'saved' ? savedView() : todayView();
        return `<main class="mi-main tp">${body}</main>`;
    }

    // La barra de abajo DENTRO de Consejos: «Umbral» como círculo aparte (para volver al menú inicial) y las tres pantallas del servicio
    function nav() {
        const tab = (screen, label, icon) => `<button type="button" class="mi-tab" data-act="tp-tab" data-screen="${screen}"${K.screen === screen ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav tp-nav" aria-label="${esc(T('tp_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb tp-umbral" data-act="tp-umbral" aria-label="${esc(T('tp_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('tp_navUmbral'))}</span></button>${tab('today', T('tp_navToday'), ICON_TODAY)}${tab('topics', T('tp_navTopics'), ICON_TOPICS)}${tab('saved', T('tp_navSaved'), ICON_SAVED)}</div></nav>`;
    }
    // El mosaico de Servicios (mi-app.js le pone el marco): verde oliva
    const logo = `<span class="mi-svc-logo" style="--svc:${COLOR};--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;

    // «El consejo del día» en Inicio, en la zona «Del día» de abajo (mi-home.js): una tarjeta corta. Sin parpadeo: no se pinta nada hasta saber cuál es.
    //   · CON acceso (prueba, contrato o abierto para todas): abre el consejo completo.
    //   · SIN acceso (nunca probó, prueba o contrato terminados): el ANZUELO. Solo el título del consejo del día (GET /tips/teaser: jamás el cuerpo) y, al tocarla, la hoja «Conocer» de Consejos con «Probar mes de prueba» y «Contratar».
    //     No sale si SGN cerró el servicio a todas las personas, si no hay consejos publicados o si mi-umbral.js no cargó (no habría a dónde llevar).
    function loadTeaser() { // una sola petición a la vez, y el título de hoy se guarda en este aparato para verlo sin internet
        const day = todayStr();
        if (K.teaserP) return K.teaserP;
        K.teaserTry = Date.now();
        K.teaserP = (async () => {
            try {
                const out = await H.api('GET', `/tips/teaser?d=${day}&lang=${L()}`);
                K.teaser = out && out.tip && out.tip.id > 0 ? { id: out.tip.id, title: String(out.tip.title || '') } : { id: 0, title: '' };
                K.teaserLang = L(); K.teaserDay = day; cachePut('teaser', L(), { ...K.teaser, day });
            } catch (e) {
                const c = cacheGet('teaser', L());
                if (c && c.day === day) { K.teaser = { id: c.id, title: c.title }; K.teaserLang = L(); K.teaserDay = day; }
            }
        })().finally(() => { K.teaserP = null; });
        return K.teaserP;
    }
    function teaserCard() {
        const u = S.me && S.me.umbral && S.me.umbral.tips;
        if (!u || !u.ready || u.state === 'closed' || u.state === 'not_ready' || !H.canPitch()) return '';
        if (!K.teaser) { const c = cacheGet('teaser', L()); if (c && c.day === todayStr()) { K.teaser = { id: c.id, title: c.title }; K.teaserLang = L(); K.teaserDay = c.day; } }
        if ((!K.teaser || K.teaserLang !== L() || K.teaserDay !== todayStr()) && !K.teaserP && Date.now() - K.teaserTry > 60000) {
            loadTeaser().then(() => { if (S.token && !S.view && S.tab === 'home' && !S.modal) H.render(); });
        }
        const t = K.teaser && K.teaserLang === L() && K.teaserDay === todayStr() && K.teaser.id > 0 && K.teaser.title ? K.teaser : null; if (!t) return '';
        const cta = u.state === 'requested' ? 'um_st_requested' : u.trialUsed || u.state === 'trial_ended' || u.state === 'contract_ended' || u.state === 'rejected' ? 'um_sub' : 'um_try'; // lo mismo que dicen las tarjetas de Servicios
        return `<section class="tp-hsec"><button type="button" class="tp-hc tp-hc-teaser" data-act="um-info" data-svc="tips" aria-label="${esc(T('tp_teaser_aria', { title: t.title }))}"><span class="tp-hc-ico" aria-hidden="true">${ICON}</span><span class="tp-hc-tx"><small>${esc(T('tp_today_label'))}</small><b>${esc(t.title)}</b><span class="tp-hc-cta">${esc(T(cta))}</span></span><span class="tp-go" aria-hidden="true">${ICON_CHEV}</span></button></section>`;
    }
    // El consejo de hoy ya leído (null mientras no llegue; se pide solo): lo comparten la tarjeta de Inicio (homeCard) y el renglón de «Hoy» (homeItem)
    function homeTip() {
        if (!K.home) { const c = cacheGet('home', L()); if (c && c.day === todayStr()) { K.home = c; K.homeLang = L(); K.homeDay = c.day; } }
        if ((!K.home || K.homeLang !== L() || K.homeDay !== todayStr()) && !K.homeP && Date.now() - K.homeTry > 60000) {
            loadHome(true).then(() => { if (S.token && !S.view && S.tab === 'home' && !S.modal) H.render(); });
        }
        return K.home && K.home.tip && K.homeLang === L() && K.homeDay === todayStr() ? K.home.tip : null;
    }
    function homeCard() {
        if (!visible()) return teaserCard();
        const t = homeTip(); if (!t) return '';
        return `<section class="tp-hsec"><button type="button" class="tp-hc" data-act="tp-home-read" data-id="${t.id}" aria-label="${esc(`${T('tp_home_aria')}: ${t.title}`)}"><span class="tp-hc-ico" aria-hidden="true">${ICON}</span><span class="tp-hc-tx"><small>${esc(T('tp_today_label'))}</small><b>${esc(t.title)}</b></span><span class="tp-go" aria-hidden="true">${ICON_CHEV}</span></button></section>`;
    }
    // «Consejo del día» como DATOS para un renglón de la lista «Hoy» de Inicio (Daniel, 2026-12-22: «son de hoy»; lo dibuja mi-home.js): { id, title }; null si no tiene el servicio o aún no llega (entonces Inicio no pinta nada: sin hueco ni parpadeo)
    function homeItem() { if (!visible()) return null; const t = homeTip(); return t ? { id: t.id, title: String(t.title || '') } : null; }

    // «Mis datos de Consejos»: solo si hay algo guardado (conteo > 0), aunque el servicio esté apagado. Descargar y borrar siempre funcionan mientras haya sesión
    function dataCard(inService) {
        const c = S.me && S.me.tips;
        if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-tp-mydata"><h2>${esc(T('tp_data_title', { name: T('tp_title') }))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible || inService ? T('tp_data_hint') : T('tp_data_yo'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="tp-download">${esc(T('tp_dl'))}</button><button type="button" class="mi-btn danger block" data-act="tp-data-ask">${esc(T('tp_del_data'))}</button></section>`;
    }

    // ---- ventanas ----
    function modal(m) {
        if (m.type === 'tp-data') {
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-tp-data-form" role="dialog" aria-modal="true"><h2>${esc(T('tp_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tp_del_data_ask'))}</p>
                <div class="mi-field"><label for="mi-tp-data-pin">${esc(T('tp_pin'))}</label><input id="mi-tp-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-tp-data-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tp_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('tp_del_do'))}</button></div></form></div>`;
        }
        return '';
    }
    function focus() { const m = S.modal; if (m && m.type === 'tp-data') { const el = document.getElementById('mi-tp-data-pin'); if (el) el.focus(); } }
    async function download() {
        try {
            const res = await H.rawGet(`/tips/export?lang=${L()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = L() === 'en' ? 'my-tips.txt' : 'mis-consejos.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('tp_dl_done'));
        } catch (e) { bad(e); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-tp-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/tips/data', { pin: document.getElementById('mi-tp-data-pin').value });
            const inTips = S.view === 'tips';
            S.modal = null; purgeLocal(); reset();
            H.toast(T('tp_del_data_done', { name: T('tp_title') }));
            if (inTips) open(); else H.render();
            H.reloadMe();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }

    // ---- entrar y salir ----
    function go(screen) {
        const same = K.screen === screen && !K.reader;
        K.seq += 1; K.reader = null; K.screen = screen;
        if (screen === 'topics' && same) K.topic = '';
        if (screen === 'saved') { K.q = ''; K.search = null; K.saved = null; K.recent = null; K.sSeq += 1; K.sFlight = ''; }
        H.render(); window.scrollTo(0, 0);
    }
    function open() {
        S.view = 'tips'; S.modal = null; K.screen = 'today'; K.scope = 'all'; K.topic = ''; K.sub = ''; K.kindF = ''; K.reader = null; K.q = ''; K.search = null; K.saved = null; K.recent = null; K.offlineShown = false;
        loadQueue(); K.base = 'loading'; H.render(); window.scrollTo(0, 0); loadBase().then(() => sync());
    }
    const leave = () => { K.seq += 1; K.reader = null; S.view = ''; S.modal = null; H.goUmbral(); };

    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || 0;
        switch (act) {
            case 'tp-open': open(); break;
            case 'tp-umbral': leave(); break;
            case 'tp-tab': go(el.dataset.screen === 'topics' || el.dataset.screen === 'saved' ? el.dataset.screen : 'today'); break;
            case 'tp-scope': K.scope = v === 'me' ? 'me' : 'all'; H.render(); break;
            case 'tp-profile': S.modal = null; S.view = ''; H.goProfile(); break; // «Mi perfil › Sobre mí» (ahí viven la etapa y lo que le interesa)
            case 'tp-topic': K.topic = v; K.sub = ''; K.kindF = ''; H.render(); window.scrollTo(0, 0); break;
            case 'tp-topics-back': K.topic = ''; K.sub = ''; K.kindF = ''; H.render(); window.scrollTo(0, 0); break;
            case 'tp-sub': K.sub = v || ''; H.render(); break;
            case 'tp-kindf': K.kindF = v === 'tip' || v === 'steps' ? v : ''; H.render(); break;
            case 'tp-read': readTip(id); break;
            case 'tp-home-read': openAt(id); break;
            case 'tp-reader-back': closeReader(); break;
            case 'tp-save': toggleSave(id); break;
            case 'tp-useful': toggleUseful(id); break;
            case 'tp-share': share(); break;
            case 'tp-seg': K.seg = v === 'recent' ? 'recent' : 'saved'; K.search = null; K[K.seg] = null; K.sSeq += 1; K.sFlight = ''; H.render(); break;
            case 'tp-retry': if (S.view === 'tips') { K.error = ''; if (K.reader && K.reader.error) readTip(K.reader.id); else { loadBase(); H.render(); } } break;
            case 'tp-download': download(); break;
            case 'tp-data-ask': S.modal = { type: 'tp-data' }; H.render(); break;
            default: break;
        }
    }
    function submit(form) { if (form.id === 'mi-tp-data-form') submitData(); }
    function input(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (t.id === 'mi-tp-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (t.id === 'mi-tp-q') { K.q = t.value.slice(0, 60); clearTimeout(K.qT); K.search = null; K.qT = setTimeout(searchNow, 300); return true; }
        return false;
    }
    const change = () => false;
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); } });

    function afterMe() { if (visible()) { loadQueue(); if (K.queue.items.length) sync(); } }
    function reset() { K.screen = 'today'; K.scope = 'all'; K.topic = ''; K.sub = ''; K.kindF = ''; K.seg = 'saved'; K.q = ''; clearTimeout(K.qT); K.home = null; K.homeLang = ''; K.homeDay = ''; K.homeP = null; K.homeTry = 0; K.teaser = null; K.teaserLang = ''; K.teaserDay = ''; K.teaserP = null; K.teaserTry = 0; K.base = 'idle'; K.bSeq += 1; K.sSeq += 1; K.sFlight = ''; K.all = null; K.saved = null; K.recent = null; K.search = null; K.reader = null; K.readerId = 0; K.queue = { items: [] }; K.seq += 1; K.cache = null; K.offlineShown = false; K.error = ''; }
    // Al CERRAR la sesión a propósito, lo de Consejos guardado en este aparato (la cola sin enviar y lo último visto) se borra con ella; si la sesión terminó sola, se queda para mandarse al volver a entrar
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`tpq.${k}`); H.store.del(`tpc.${k}`); } K.cache = null; }
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, leave, purgeLocal, dataCard: () => dataCard(false), homeCard, homeItem, profileTips, icon: ICON, color: COLOR };
};
})();
