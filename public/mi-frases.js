// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FRASES (Daniel, 2026-12-22), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiFrases, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endFrasesRoutes.js (/api/public/mi/frases/*); el catálogo lo arma SGN desde la Web (UMBRAL › Frases › Catálogo).
//   · EL NOMBRE del servicio está en UNA sola llave de texto: `fr_title` (es «Frases», en «Phrases»). Para cambiarlo basta esa llave (y, en el servidor, SERVICE_NAME de endFrasesDb.js).
//   · Es un servicio como Notas, Calendario y Consejos: su mes de prueba y su contrato salen de mi-umbral.js (S.me.umbral.frases); «Abrir» y todo lo de abajo solo funcionan con acceso (S.me.frases.visible).
//     La «frase del día» de Inicio y de Novedades NO es este servicio: sigue abierta para todas (mi-dates.js). Aquí, además, se puede guardar.
//   · Dentro del servicio la barra de abajo cambia (como en Notas, Calendario y Consejos): Umbral · Hoy · Explorar · Guardadas.
//       - Hoy: la frase del día (con su autor si lo tiene) y las SEIS PUERTAS para explorar: Autor, Tema, Tipo, Época, País y Ocasión.
//       - Explorar: las seis puertas, un buscador de una palabra y «Filtros» (se mezclan: poema + amor, por ejemplo). Cada puerta lleva a su lista; un autor tiene su ficha.
//       - Guardadas: lo que la persona guardó, con búsqueda, y «Mis datos de Frases» (descargar o borrar con el PIN).
//   · Leer un texto: el texto completo, su autor, su obra, su fuente y su SELLO legal (ícono + palabra: Dominio público, Cita breve, Con permiso o Propia de SGN). Guardar, Compartir y Copiar (solo texto, sin ligas).
//   · Solo se enseña lo PUBLICADO con estado legal permitido: lo «Por revisar» no sale jamás (lo decide el servidor, no esta pantalla).
//   · Sin internet se puede LEER lo último visto y guardar o quitar: queda en este aparato y se manda solo al volver la señal.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        fr_title: 'Frases', fr_tile_sub: 'Frases, poemas y poesía de todos los tiempos',
        fr_navUmbral: 'Umbral', fr_navUmbralAria: 'Volver al menú de Umbral', fr_navToday: 'Hoy', fr_navExplore: 'Explorar', fr_navSaved: 'Guardadas',
        fr_today_label: 'Frase del día', fr_by_sgn: 'SGN', fr_explore_by: 'Explora por', fr_total1: 'Hay 1 texto para leer', fr_total: 'Hay {n} textos para leer',
        fr_d_author: 'Autor', fr_d_theme: 'Tema', fr_d_kind: 'Tipo', fr_d_epoch: 'Época', fr_d_country: 'País', fr_d_occasion: 'Ocasión',
        fr_door_aria: '{name}: {n}', fr_doors_aria: 'Por dónde explorar',
        fr_ex_h: 'Explorar', fr_ex_sub: 'Elige por dónde empezar o busca una palabra.',
        fr_search: 'Buscar una palabra o un autor', fr_search_aria: 'Buscar en las frases', fr_filters: 'Filtros', fr_filters_n: 'Filtros ({n})',
        fr_filters_h: 'Filtros', fr_filters_hint: 'Mezcla lo que quieras: por ejemplo poema y amor. Cada grupo deja elegir una sola opción.', fr_filters_clear: 'Quitar todo', fr_filters_apply: 'Ver resultados', fr_filters_show1: 'Ver 1 resultado', fr_filters_show: 'Ver {n} resultados', fr_filters_zero: 'Sin resultados', fr_filters_count_wait: 'Contando…',
        fr_len: 'Largo', fr_len_line: 'Una línea', fr_len_short: 'Corto', fr_len_long: 'Largo', fr_chip_remove: 'Quitar {name}', fr_active_aria: 'Lo que estás viendo',
        fr_a_search: 'Buscar un autor', fr_a_search_aria: 'Buscar entre los autores', fr_sort_aria: 'Cómo ordenar los autores', fr_sort_az: 'A–Z', fr_sort_epoch: 'Época', fr_sort_country: 'País', fr_a_empty: 'No hay autores con ese nombre.', fr_facet_empty: 'Todavía no hay nada aquí.',
        fr_born: 'n.', fr_died: 'f.', fr_count1: '1 texto', fr_count: '{n} textos', fr_showing: 'Se ven {shown} de {total}', fr_more: 'Ver más', fr_back: 'Volver',
        fr_author_all: 'Todo', fr_author_kinds_aria: 'Qué tipo de texto ver', fr_author_about: 'Sobre este autor', fr_author_open: 'Ver todo de {name}',
        fr_k_frase: 'Frase', fr_k_poema: 'Poema', fr_k_poesia: 'Poesía', fr_k_refran: 'Refrán', fr_k_proverbio: 'Proverbio',
        fr_legal_public: 'Dominio público', fr_legal_quote: 'Cita breve', fr_legal_permission: 'Con permiso', fr_legal_sgn: 'Propia de SGN', fr_legal_aria: 'Estado legal: {name}',
        fr_work: 'Obra', fr_source: 'Fuente', fr_topics: 'Temas', fr_occasions: 'Ocasiones', fr_epoch: 'Época', fr_country: 'País', fr_popular: 'Tradición popular',
        fr_save: 'Guardar', fr_saved: 'Guardada', fr_share: 'Compartir', fr_copy: 'Copiar', fr_actions_aria: 'Qué hacer con este texto', fr_saved_mark: 'Guardada',
        fr_copied: 'Copiado: ya puedes pegarlo donde quieras.', fr_shared_copy: 'Copiado para compartir.', fr_queued: 'Listo. Se enviará cuando haya internet.', fr_offline_shown: 'Sin internet: se ve lo último que abriste.', fr_save_none: 'Esta frase de hoy no está en el catálogo, así que no se puede guardar. Puedes copiarla o compartirla.',
        fr_empty_all: 'Todavía no hay textos. Vuelve pronto.', fr_empty_list: 'No hay textos con esta mezcla. Prueba quitando un filtro.', fr_empty_saved: 'Aún no guardas ninguno. Abre un texto y toca «Guardar».', fr_empty_search: 'No encontramos «{q}».',
        fr_saved_h: 'Guardadas', fr_saved_search: 'Buscar en lo guardado', fr_saved_search_aria: 'Buscar en las guardadas', fr_no_phrase: 'Hoy no hay frase del día. Explora el catálogo.',
        fr_loading: 'Cargando…', fr_load_err: 'No pudimos cargar. Intenta de nuevo.', fr_retry: 'Reintentar',
        fr_e_ERROR: 'Algo salió mal. Intenta de nuevo.', fr_e_LIMIT: 'Ya llegaste al máximo de guardadas. Quita alguna para guardar más.', fr_e_NOT_FOUND: 'Este texto ya no está.', fr_e_FRASES_OFF: 'Frases no está disponible por ahora.',
        fr_data_title: 'Mis datos de {name}', fr_data_hint: 'Los textos que guardaste. Puedes descargarlos o borrarlos cuando quieras.', fr_data_yo: 'Aunque el servicio esté cerrado, tus datos siguen contigo. Puedes descargarlos o borrarlos cuando quieras.',
        fr_dl: 'Descargar mis datos', fr_dl_done: 'Descarga lista.', fr_del_data: 'Borrar mis datos', fr_del_data_ask: 'Se borran tus guardadas. No se puede deshacer. Escribe tu PIN para confirmar.',
        fr_pin: 'PIN', fr_cancel: 'Cancelar', fr_del_do: 'Borrar', fr_del_data_done: 'Listo: se borraron tus datos de {name}.',
        um_hook_frases: 'Poemas y frases para explorar',
        um_about_frases_w: 'Un catálogo de frases, poemas y poesía de todos los tiempos para leer, guardar y compartir.',
        um_about_frases_1: 'Mira la frase del día y guarda las que te gusten.', um_about_frases_2: 'Explora por autor, tema, tipo, época, país u ocasión, o mézclalos con Filtros.', um_about_frases_3: 'Cada texto dice de dónde sale y bajo qué permiso se muestra.',
        um_about_frases_n: 'Solo se muestran textos que se pueden mostrar. Lo que guardas es solo tuyo y puedes descargarlo o borrarlo cuando quieras.',
    },
    en: {
        fr_title: 'Phrases', fr_tile_sub: 'Phrases, poems and poetry from every age',
        fr_navUmbral: 'Umbral', fr_navUmbralAria: 'Back to the Umbral menu', fr_navToday: 'Today', fr_navExplore: 'Explore', fr_navSaved: 'Saved',
        fr_today_label: 'Phrase of the day', fr_by_sgn: 'SGN', fr_explore_by: 'Explore by', fr_total1: 'There is 1 text to read', fr_total: 'There are {n} texts to read',
        fr_d_author: 'Author', fr_d_theme: 'Topic', fr_d_kind: 'Type', fr_d_epoch: 'Epoch', fr_d_country: 'Country', fr_d_occasion: 'Occasion',
        fr_door_aria: '{name}: {n}', fr_doors_aria: 'Where to explore',
        fr_ex_h: 'Explore', fr_ex_sub: 'Pick where to start or search for a word.',
        fr_search: 'Search a word or an author', fr_search_aria: 'Search the phrases', fr_filters: 'Filters', fr_filters_n: 'Filters ({n})',
        fr_filters_h: 'Filters', fr_filters_hint: 'Mix what you like: for example poem and love. Each group lets you pick one option.', fr_filters_clear: 'Clear all', fr_filters_apply: 'See results', fr_filters_show1: 'See 1 result', fr_filters_show: 'See {n} results', fr_filters_zero: 'No results', fr_filters_count_wait: 'Counting…',
        fr_len: 'Length', fr_len_line: 'One line', fr_len_short: 'Short', fr_len_long: 'Long', fr_chip_remove: 'Remove {name}', fr_active_aria: 'What you are seeing',
        fr_a_search: 'Search an author', fr_a_search_aria: 'Search among the authors', fr_sort_aria: 'How to sort the authors', fr_sort_az: 'A–Z', fr_sort_epoch: 'Epoch', fr_sort_country: 'Country', fr_a_empty: 'No authors with that name.', fr_facet_empty: 'There is nothing here yet.',
        fr_born: 'b.', fr_died: 'd.', fr_count1: '1 text', fr_count: '{n} texts', fr_showing: 'Showing {shown} of {total}', fr_more: 'Show more', fr_back: 'Back',
        fr_author_all: 'All', fr_author_kinds_aria: 'Which kind of text to see', fr_author_about: 'About this author', fr_author_open: 'See everything by {name}',
        fr_k_frase: 'Phrase', fr_k_poema: 'Poem', fr_k_poesia: 'Poetry', fr_k_refran: 'Saying', fr_k_proverbio: 'Proverb',
        fr_legal_public: 'Public domain', fr_legal_quote: 'Short quote', fr_legal_permission: 'With permission', fr_legal_sgn: 'By SGN', fr_legal_aria: 'Legal status: {name}',
        fr_work: 'Work', fr_source: 'Source', fr_topics: 'Topics', fr_occasions: 'Occasions', fr_epoch: 'Epoch', fr_country: 'Country', fr_popular: 'Popular tradition',
        fr_save: 'Save', fr_saved: 'Saved', fr_share: 'Share', fr_copy: 'Copy', fr_actions_aria: 'What to do with this text', fr_saved_mark: 'Saved',
        fr_copied: 'Copied: you can paste it anywhere.', fr_shared_copy: 'Copied to share.', fr_queued: 'Done. It will be sent when there is internet.', fr_offline_shown: 'No internet: you see what you opened last.', fr_save_none: 'Today’s phrase is not in the catalog, so it cannot be saved. You can copy or share it.',
        fr_empty_all: 'There are no texts yet. Come back soon.', fr_empty_list: 'No texts with this mix. Try removing a filter.', fr_empty_saved: 'You have not saved any yet. Open a text and tap “Save”.', fr_empty_search: 'We found nothing for “{q}”.',
        fr_saved_h: 'Saved', fr_saved_search: 'Search what you saved', fr_saved_search_aria: 'Search your saved texts', fr_no_phrase: 'There is no phrase of the day today. Explore the catalog.',
        fr_loading: 'Loading…', fr_load_err: 'We could not load. Try again.', fr_retry: 'Try again',
        fr_e_ERROR: 'Something went wrong. Try again.', fr_e_LIMIT: 'You reached the maximum of saved texts. Remove one to save more.', fr_e_NOT_FOUND: 'This text is no longer there.', fr_e_FRASES_OFF: 'Phrases is not available right now.',
        fr_data_title: 'My {name} data', fr_data_hint: 'The texts you saved. You can download or delete them whenever you want.', fr_data_yo: 'Even if the service is closed, your data stays with you. You can download or delete it whenever you want.',
        fr_dl: 'Download my data', fr_dl_done: 'Download ready.', fr_del_data: 'Delete my data', fr_del_data_ask: 'This deletes what you saved. It cannot be undone. Type your PIN to confirm.',
        fr_pin: 'PIN', fr_cancel: 'Cancel', fr_del_do: 'Delete', fr_del_data_done: 'Done: your {name} data was deleted.',
        um_hook_frases: 'Poems and phrases to explore',
        um_about_frases_w: 'A catalog of phrases, poems and poetry from every age to read, save and share.',
        um_about_frases_1: 'See the phrase of the day and save the ones you like.', um_about_frases_2: 'Explore by author, topic, type, epoch, country or occasion, or mix them with Filters.', um_about_frases_3: 'Each text says where it comes from and under which permission it is shown.',
        um_about_frases_n: 'Only texts that may be shown are shown. What you save is only yours and you can download or delete it whenever you want.',
    },
};

const COLOR = '#4A5D7A'; // el azul pizarra del servicio (el anillo, el mosaico y la tarjeta); el fondo con letra blanca usa este mismo tono
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<path d="M7 7h4v4c0 3-1.5 5-4 6"/><path d="M15 7h4v4c0 3-1.5 5-4 6"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_TODAY = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const ICON_EXPLORE = svg('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>');
const ICON_SAVED = svg('<path d="M6 3h12v18l-6-4-6 4z"/>');
const ICON_CHEV = svg('<path d="m9 6 6 6-6 6"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_SHARE = svg('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
const ICON_COPY = svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>');
const ICON_FILTER = svg('<path d="M4 6h16M7 12h10M10 18h4"/>');
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const ICON_SEARCH = svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
const DOOR_ICON = {
    author: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    theme: svg('<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 8h.01"/>'),
    kind: svg('<path d="M20 4 9 15l-1 5 5-1L24 8"/><path d="M14 6 18 10"/>'),
    epoch: svg('<path d="M6 3h12M6 21h12"/><path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>'),
    country: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
    occasion: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
};
const KIND_ICON = {
    frase: ICON,
    poema: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>'),
    poesia: svg('<path d="M20 4C10 4 5 9 5 16v4"/><path d="M5 20c0-6 4-10 11-12"/><path d="M9 14l-4 2"/>'),
    refran: svg('<path d="M4 5h16v11H11l-5 4v-4H4z"/>'),
    proverbio: svg('<path d="M12 3v18"/><path d="M5 8c3 0 5 1 7 3 2-2 4-3 7-3"/><path d="M5 16c3 0 5 1 7 3 2-2 4-3 7-3"/>'),
};
const LEGAL_ICON = {
    public: svg('<path d="M3 5.5C5 4 8 4 12 6c4-2 7-2 9-.5V19c-2-1.5-5-1.5-9 .5-4-2-7-2-9-.5z"/><path d="M12 6v13.5"/>'),
    quote: svg('<path d="M8 8H5v4h3v2c0 1-1 2-3 2M18 8h-3v4h3v2c0 1-1 2-3 2"/>'),
    permission: svg('<path d="M12 3l2.4 2 3.1-.2.9 3 2.6 1.7-1.3 2.8 1.3 2.8-2.6 1.7-.9 3-3.1-.2L12 21l-2.4-2-3.1.2-.9-3L3 14.5l1.3-2.8L3 9l2.6-1.7.9-3 3.1.2z"/><path d="m8.8 12 2.3 2.3 4.1-4.6"/>'),
    sgn: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
};
const DOORS = ['author', 'theme', 'kind', 'epoch', 'country', 'occasion'];
const EPOCH_ORDER = ['ancient', 'medieval', 'goldenage', 'enlightenment', 'romanticism', 'modernism', 'xx', 'contemporary'];
const SHEET_GROUPS = ['kind', 'theme', 'epoch', 'country', 'occasion'];
const LENS = ['line', 'short', 'long'];
const LIST_MAX = 40;

window.MiFrases = function MiFrases(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `frq.${phoneKey()}`; const cKey = () => `frc.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.frases && S.me.frases.visible);
    const offline = () => navigator.onLine === false;
    const owns = (view) => view === 'frases';
    const L = () => H.lang();
    const err = (e) => { const k = `fr_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const pad2 = (v) => String(v).padStart(2, '0');
    const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
    const fold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const rootX = () => ({ mode: 'doors', door: '', f: {}, q: '', authorId: 0, sort: 'az' });
    const K = {
        screen: 'today', x: rootX(), stack: [], aq: '', sq: '', qT: 0, aqT: 0,
        home: null, homeLang: '', homeDay: '', homeP: null, homeTry: 0, base: 'idle', error: '',
        facets: {}, facetErr: {}, facetBusy: {}, author: null, authorErr: '', authorBusy: false, lists: { explore: null, saved: null }, lseq: { explore: 0, saved: 0 },
        reader: null, readerId: 0, seq: 0, bSeq: 0, queue: { items: [] }, syncing: false, cache: null, offlineShown: false, sheetSeq: 0,
    };
    const live = () => S.view === 'frases' && !K.reader && !S.modal;

    // Si el servidor dice que Frases ya no está, se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && e.code === 'FRASES_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; K.seq += 1; K.reader = null; K.home = null; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // ---- lo guardado en este aparato: la cola de «Guardar» sin enviar y lo último que se vio ----
    const okQ = (it) => !!it && typeof it === 'object' && Number.isInteger(it.id) && it.id > 0 && typeof it.on === 'boolean';
    function loadQueue() { try { const q = JSON.parse(H.store.get(qKey(), '') || '{}'); K.queue = { items: Array.isArray(q.items) ? q.items.filter(okQ) : [] }; } catch { K.queue = { items: [] }; } }
    const saveQueue = () => { if (!phoneKey()) return; if (!K.queue.items.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(K.queue)); };
    function loadCache() {
        if (K.cache) return K.cache;
        try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); K.cache = c && typeof c === 'object' ? c : {}; } catch { K.cache = {}; }
        for (const k of ['home', 'saved', 'entries']) if (!K.cache[k] || typeof K.cache[k] !== 'object') K.cache[k] = {};
        return K.cache;
    }
    function cachePut(kind, key, value) {
        if (!phoneKey()) return; const c = loadCache(); c[kind][key] = kind === 'entries' ? { v: value, ts: Date.now() } : value;
        if (kind === 'entries') { const keys = Object.keys(c.entries).sort((a, b) => c.entries[b].ts - c.entries[a].ts); keys.slice(25).forEach((k) => delete c.entries[k]); }
        try { H.store.set(cKey(), JSON.stringify(c)); } catch { /* sin espacio: se sigue sin guardar lo visto */ }
    }
    const cacheGet = (kind, key) => { const c = loadCache()[kind][key]; return kind === 'entries' ? (c && c.v) || null : c || null; };
    const flagOf = (id, fallback) => { for (let i = K.queue.items.length - 1; i >= 0; i--) { const q = K.queue.items[i]; if (q.id === id) return q.on; } return fallback; };
    const overItem = (it) => ({ ...it, saved: flagOf(it.id, it.saved) });
    const overItems = (list) => list.map(overItem);

    // ---- datos ----
    function loadHome(force) { // una sola petición a la vez: Hoy y las puertas esperan la misma
        const day = todayStr();
        if (!force && K.home && K.homeLang === L() && K.homeDay === day) return Promise.resolve();
        if (K.homeP) return K.homeP;
        K.homeTry = Date.now();
        K.homeP = (async () => {
            try {
                const out = await H.api('GET', `/frases/home?d=${day}&lang=${L()}`);
                K.home = out; K.homeLang = L(); K.homeDay = day; K.offlineShown = false; K.error = ''; cachePut('home', L(), { ...out, day });
            } catch (e) {
                if (bad(e, true)) return;
                const c = cacheGet('home', L());
                if (c) { K.home = c; K.homeLang = L(); K.homeDay = c.day || day; K.offlineShown = true; } else K.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('fr_load_err');
            }
        })().finally(() => { K.homeP = null; });
        return K.homeP;
    }
    async function loadBase() {
        const seq = ++K.bSeq; K.base = 'loading'; K.error = '';
        await loadHome(true);
        if (seq !== K.bSeq) return;
        K.base = K.home ? 'ok' : 'err'; repaint();
    }
    function repaint() { if (live()) H.render(); }
    // el lector abierto SÍ se repinta (live() lo excluye a propósito: lo de las listas no debe tocarlo)
    function repaintOpen() { if (S.view === 'frases' && !S.modal) H.render(); }

    const facetKey = (door) => `${door}|${L()}`;
    async function loadFacet(door) {
        const key = facetKey(door); if (K.facets[key] || K.facetBusy[key]) return;
        K.facetBusy[key] = true; delete K.facetErr[key];
        try {
            const out = await H.api('GET', `/frases/facet/${door}?lang=${L()}`);
            K.facets[key] = out.items || [];
        } catch (e) { if (!bad(e, true)) K.facetErr[key] = e && e.code === 'OFFLINE' ? H.T('offline') : T('fr_load_err'); }
        delete K.facetBusy[key];
        patchExplore();
    }

    // Las listas de textos: «explore» (lo que se ve en Explorar) y «saved» (Guardadas). La llave guarda qué se pidió; una respuesta vieja que llega tarde se tira.
    const specOf = (slot) => (slot === 'saved' ? { scope: 'saved', q: K.sq.trim() } : { ...K.x.f, q: K.x.q.trim() });
    const qs = (spec) => Object.entries(spec).filter(([, v]) => v !== '' && v != null && v !== 0).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    async function loadList(slot, more) {
        const spec = specOf(slot); const key = `${L()}|${JSON.stringify(spec)}`; const cur = K.lists[slot];
        if (!more && cur && cur.key === key) return; // ya se pidió (o ya llegó, o falló: «Reintentar» la borra para pedirla otra vez)
        if (more && (!cur || cur.busy || cur.items.length >= cur.total)) return;
        const seq = ++K.lseq[slot];
        if (!more) K.lists[slot] = { key, items: [], total: 0, busy: true, error: '' }; else cur.busy = true; // sin repintar aquí: quien llama (o la propia pantalla) ya pinta «Cargando»
        try {
            const offset = more ? cur.items.length : 0;
            const out = await H.api('GET', `/frases/list?lang=${L()}&${qs({ ...spec, offset })}`);
            if (seq !== K.lseq[slot]) return;
            const l = K.lists[slot]; l.items = more ? l.items.concat(out.items || []) : (out.items || []); l.total = out.total || 0; l.busy = false; l.error = '';
            if (slot === 'saved' && !spec.q && !more) { K.offlineShown = false; cachePut('saved', L(), { items: l.items, total: l.total }); }
        } catch (e) {
            if (seq !== K.lseq[slot]) return;
            if (bad(e, true)) return;
            const l = K.lists[slot]; l.busy = false;
            const c = slot === 'saved' && !spec.q && !more ? cacheGet('saved', L()) : null;
            if (c) { l.items = c.items || []; l.total = c.total || 0; l.error = ''; K.offlineShown = true; } else l.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('fr_load_err');
        }
        patchSlot(slot);
    }
    function patchSlot(slot) { if (!live()) return; if (slot === 'saved') patchSaved(); else patchExplore(); }

    // ---- el lector ----
    async function readEntry(id) {
        if (!(id > 0)) return;
        const seq = ++K.seq; K.readerId = id; K.reader = { id, loading: true }; K.offlineShown = false; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/frases/${id}?lang=${L()}`);
            if (seq !== K.seq) return;
            cachePut('entries', `${id}.${L()}`, out.entry); K.reader = { ...out.entry, saved: flagOf(id, out.entry.saved) }; repaintOpen();
        } catch (e) {
            if (seq !== K.seq || bad(e, true)) return;
            const c = cacheGet('entries', `${id}.${L()}`);
            if (c) { K.reader = { ...c, saved: flagOf(id, c.saved) }; K.offlineShown = true; repaintOpen(); return; }
            K.reader = { id, error: e && e.code === 'NOT_FOUND' ? T('fr_e_NOT_FOUND') : e && e.code === 'OFFLINE' ? H.T('offline') : T('fr_load_err') }; repaintOpen();
        }
    }
    const closeReader = () => { K.seq += 1; K.reader = null; K.readerId = 0; H.render(); };

    // ---- guardar: se ve al instante y se manda (o espera en la cola si no hay internet) ----
    function curSaved(id) {
        if (K.reader && K.reader.id === id && !K.reader.loading && !K.reader.error) return !!K.reader.saved;
        const p = K.home && K.home.phrase; if (p && p.entryId === id) return flagOf(id, !!p.saved);
        for (const slot of ['explore', 'saved']) { const l = K.lists[slot]; const it = l && l.items.find((x) => x.id === id); if (it) return flagOf(id, !!it.saved); }
        return false;
    }
    function patchFlag(id, on) { // «guardada» en todas las copias que hay a la vista
        if (K.reader && K.reader.id === id && !K.reader.loading) K.reader.saved = on;
        if (K.home && K.home.phrase && K.home.phrase.entryId === id) K.home.phrase.saved = on;
        for (const slot of ['explore', 'saved']) { const l = K.lists[slot]; if (l) l.items.forEach((it) => { if (it.id === id) it.saved = on; }); }
        const sv = K.lists.saved;
        if (sv) { if (!on) { const n = sv.items.length; sv.items = sv.items.filter((it) => it.id !== id); sv.total = Math.max(0, sv.total - (n - sv.items.length)); } else if (!sv.items.some((it) => it.id === id)) K.lists.saved = null; }
        const c = cacheGet('entries', `${id}.${L()}`); if (c) { c.saved = on; cachePut('entries', `${id}.${L()}`, c); }
        if (K.lists.saved && !K.lists.saved.busy && !K.sq.trim()) cachePut('saved', L(), { items: K.lists.saved.items, total: K.lists.saved.total });
        if (K.home) cachePut('home', L(), { ...K.home, day: K.homeDay });
    }
    function enqueue(item) { item.ts = Date.now(); K.queue.items = K.queue.items.filter((q) => q.id !== item.id); K.queue.items.push(item); saveQueue(); }
    function toggleSave(id) {
        if (!(id > 0)) { H.toast(T('fr_save_none')); return; }
        const on = !curSaved(id);
        patchFlag(id, on); enqueue({ id, on }); H.render(); sync();
    }
    async function sync() {
        if (K.syncing || !visible() || !K.queue.items.length || offline()) return;
        K.syncing = true; let sent = 0;
        try {
            while (K.queue.items.length) {
                const it = K.queue.items[0];
                try {
                    await H.api('PUT', `/frases/${it.id}/save`, { on: it.on });
                    K.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e && (e.code === 'OFFLINE' || e.code === 'FRASES_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED' || e.code === 'MUST_CHANGE_PIN' || e.code === 'RATE_LIMIT')) { if (e.code !== 'OFFLINE' && e.code !== 'RATE_LIMIT') bad(e, true); break; }
                    K.queue.items.shift(); saveQueue();
                    if (e && e.code === 'LIMIT' && it.on) { patchFlag(it.id, false); H.toast(T('fr_e_LIMIT')); repaintOpen(); }
                }
            }
        } finally { K.syncing = false; }
        if (sent && visible()) H.reloadMe(); // «Mis datos de Frases» aparece o desaparece según lo que haya guardado
    }

    // ---- compartir y copiar: solo el texto (sin ligas) ----
    const byOf = (t) => (t.author && t.author.name) || t.authorNote || '';
    function shareText(t) {
        const lines = [t.text];
        const by = byOf(t);
        if (by) lines.push('', `— ${by}${t.work ? ` (${t.work}${t.workYear ? `, ${t.workYear}` : ''})` : ''}`);
        if (t.source) lines.push(`${T('fr_source')}: ${t.source}`);
        return lines.join('\n');
    }
    const currentText = () => {
        if (K.reader && !K.reader.loading && !K.reader.error) return { text: shareText(K.reader), title: byOf(K.reader), quote: String(K.reader.text || ''), theme: (K.reader.themes && K.reader.themes[0] && K.reader.themes[0].key) || '', themeName: (K.reader.themes && K.reader.themes[0] && K.reader.themes[0].name) || '', work: K.reader.work ? String(K.reader.work) : '' };
        const p = K.home && K.home.phrase; if (!p) return null;
        return { text: `«${p.text}»\n\n— ${p.author || T('fr_by_sgn')}`, title: p.author || T('fr_by_sgn'), quote: String(p.text), theme: p.theme || '', themeName: p.themeName || '' };
    };
    async function share(copyOnly) {
        const c = currentText(); if (!c) return;
        if (!copyOnly && window.MiQuote && c.quote && c.quote.length <= 220) { window.MiQuote.open({ text: c.quote, by: c.title || T('fr_by_sgn'), work: c.work, theme: c.theme, themeName: c.themeName, lang: H.lang(), onText: () => sendText(c, false) }); return; } // las frases cortas, como imagen; los textos largos, como texto
        await sendText(c, copyOnly);
    }
    async function sendText(c, copyOnly) {
        try {
            if (!copyOnly && navigator.share) { await navigator.share({ title: c.title, text: c.text }); return; }
            if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(c.text); H.toast(T(copyOnly ? 'fr_copied' : 'fr_shared_copy')); return; }
            H.toast(T('fr_e_ERROR'));
        } catch (e) { if (e && e.name === 'AbortError') return; H.toast(T('fr_e_ERROR')); }
    }

    // ---- pintado ----
    const kindName = (k) => (TXT.es[`fr_k_${k}`] ? T(`fr_k_${k}`) : '');
    const countText = (n) => T(n === 1 ? 'fr_count1' : 'fr_count', { n });
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('fr_loading'))}"></div></div>`;
    const offlineNote = () => (K.offlineShown ? `<p class="mi-note" role="status">${esc(T('fr_offline_shown'))}</p>` : '');
    const failBox = (msg, act) => `<p class="mi-empty">${esc(msg || T('fr_load_err'))}</p><button type="button" class="mi-btn block" data-act="${act || 'fr-retry'}">${esc(T('fr_retry'))}</button>`;
    const yearsOf = (a) => (a.born && a.died ? `${a.born}–${a.died}` : a.born ? `${T('fr_born')} ${a.born}` : a.died ? `${T('fr_died')} ${a.died}` : '');
    const metaOfAuthor = (a) => [yearsOf(a), a.country].filter(Boolean).join(' · ');
    const initial = (name) => esc(Array.from(String(name || '?').trim())[0] || '?').toUpperCase();
    const seal = (legal) => (LEGAL_ICON[legal] ? `<span class="fr-seal fr-seal-${esc(legal)}" role="img" aria-label="${esc(T('fr_legal_aria', { name: T(`fr_legal_${legal}`) }))}"><i aria-hidden="true">${LEGAL_ICON[legal]}</i><span>${esc(T(`fr_legal_${legal}`))}</span></span>` : '');
    const doorName = (d) => T(`fr_d_${d}`);

    function row(it) {
        const by = (it.author && it.author.name) || it.authorNote || '';
        const meta = [kindName(it.kind), by].filter(Boolean).join(' · ');
        return `<button type="button" class="fr-row" data-act="fr-read" data-id="${it.id}"><span class="fr-ri" aria-hidden="true">${KIND_ICON[it.kind] || ICON}</span><span class="fr-rt"><b class="fr-rp${it.kind === 'poema' || it.kind === 'poesia' ? ' fr-rpoem' : ''}">${esc(it.preview)}</b><small>${esc(meta)}</small></span>${it.saved ? `<span class="fr-rs" role="img" aria-label="${esc(T('fr_saved_mark'))}">${ICON_SAVED}</span>` : ''}</button>`;
    }
    // Una lista de textos con su «Ver más»: el mismo bloque para Explorar y para Guardadas
    function listBlock(slot) {
        const l = K.lists[slot];
        if (!l || (l.busy && !l.items.length)) return spin();
        if (l.error && !l.items.length) return failBox(l.error, 'fr-list-retry');
        const q = (slot === 'saved' ? K.sq : K.x.q).trim();
        if (!l.items.length) return `<p class="mi-empty">${esc(slot === 'saved' ? (q ? T('fr_empty_search', { q }) : T('fr_empty_saved')) : (q && !Object.keys(K.x.f).length ? T('fr_empty_search', { q }) : T('fr_empty_list')))}</p>`;
        const items = overItems(l.items);
        const more = l.items.length < l.total ? `<p class="fr-showing">${esc(T('fr_showing', { shown: l.items.length, total: l.total }))}</p><button type="button" class="mi-btn ghost block" data-act="fr-more" data-slot="${slot}"${l.busy ? ' disabled' : ''}>${esc(T('fr_more'))}</button>` : '';
        return `<div class="fr-list">${items.map(row).join('')}</div>${more}`;
    }

    // ---- HOY ----
    function doorGrid(big) {
        const h = K.home; const doors = (h && h.doors) || {};
        const list = DOORS.filter((d) => Number(doors[d]) > 0);
        if (!list.length) return '';
        return `<div class="fr-doors${big ? ' fr-doors-big' : ''}" role="group" aria-label="${esc(T('fr_doors_aria'))}">${list.map((d) => `<button type="button" class="fr-door" data-act="fr-door" data-value="${d}" aria-label="${esc(T('fr_door_aria', { name: doorName(d), n: doors[d] }))}"><span class="fr-di" aria-hidden="true">${DOOR_ICON[d]}</span><b>${esc(doorName(d))}</b><small>${esc(String(doors[d]))}</small></button>`).join('')}</div>`;
    }
    function todayView() {
        if (K.base === 'loading' && !K.home) return spin();
        if (K.base === 'err' && !K.home) return failBox(K.error);
        const h = K.home; if (!h) return spin();
        const p = h.phrase;
        const flag = p && p.entryId ? flagOf(p.entryId, !!p.saved) : false;
        const hero = p
            ? `<article class="fr-hero" aria-label="${esc(T('fr_today_label'))}"><span class="fr-hero-top"><span class="fr-hero-ico" aria-hidden="true">${ICON}</span><span class="fr-hero-lab">${esc(T('fr_today_label'))}${p.themeName ? ` · ${esc(p.themeName)}` : ''}</span></span>
                <p class="fr-hero-t">${esc(p.text)}</p><p class="fr-hero-by">${esc(p.author || T('fr_by_sgn'))}</p>
                <div class="fr-acts fr-acts-hero" role="group" aria-label="${esc(T('fr_actions_aria'))}">${p.entryId ? `<button type="button" class="fr-act" data-act="fr-save" data-id="${p.entryId}" aria-pressed="${flag}">${ICON_SAVED}<span>${esc(T(flag ? 'fr_saved' : 'fr_save'))}</span></button>` : ''}<button type="button" class="fr-act" data-act="fr-share">${ICON_SHARE}<span>${esc(T('fr_share'))}</span></button><button type="button" class="fr-act" data-act="fr-copy">${ICON_COPY}<span>${esc(T('fr_copy'))}</span></button></div></article>`
            : `<p class="mi-empty">${esc(T('fr_no_phrase'))}</p>`;
        const grid = doorGrid(false);
        const total = Number(h.total) || 0;
        return `${offlineNote()}${hero}${grid ? `<h2 class="fr-h">${esc(T('fr_explore_by'))}</h2>${grid}` : ''}${total ? `<p class="fr-total">${esc(T(total === 1 ? 'fr_total1' : 'fr_total', { n: total }))}</p>` : `<p class="mi-empty">${esc(T('fr_empty_all'))}</p>`}`;
    }

    // ---- EXPLORAR ----
    const hasFilters = (f) => Object.keys(f).some((k) => f[k]);
    const filterCount = () => Object.keys(K.x.f).filter((k) => k !== 'author' && K.x.f[k]).length;
    function nameOfOption(group, value) {
        if (group === 'len') return T(`fr_len_${value}`);
        if (group === 'kind') return kindName(value) || value;
        const items = K.facets[facetKey(group)]; const it = items && items.find((o) => o.key === value);
        return it ? it.name : value;
    }
    function activeChips() {
        const chips = []; const f = K.x.f;
        for (const g of ['kind', 'theme', 'epoch', 'country', 'occasion', 'len']) if (f[g]) { const name = nameOfOption(g, f[g]); chips.push(`<button type="button" class="fr-chip fr-chip-on" data-act="fr-chip-off" data-group="${g}" aria-label="${esc(T('fr_chip_remove', { name }))}"><span>${esc(name)}</span>${ICON_X}</button>`); }
        return chips.length ? `<div class="fr-chips" role="group" aria-label="${esc(T('fr_active_aria'))}">${chips.join('')}</div>` : '';
    }
    function searchBox() {
        return `<div class="fr-sb"><div class="mi-field fr-search"><label class="mi-sr" for="mi-fr-q">${esc(T('fr_search_aria'))}</label><input id="mi-fr-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${esc(T('fr_search'))}" value="${esc(K.x.q)}"></div>
            <button type="button" class="fr-fbtn" data-act="fr-filters">${ICON_FILTER}<span id="mi-fr-fbtn-t">${esc(filterCount() ? T('fr_filters_n', { n: filterCount() }) : T('fr_filters'))}</span></button></div>`;
    }
    const backLink = () => `<button type="button" class="fr-backlink" data-act="fr-x-back">${ICON_BACK}<span>${esc(T('fr_back'))}</span></button>`;

    function authorFacet() {
        const key = facetKey('author'); const items = K.facets[key];
        if (!items) return K.facetErr[key] ? failBox(K.facetErr[key], 'fr-facet-retry') : spin();
        const q = fold(K.aq); const sort = K.x.sort;
        let list = items.filter((a) => !q || fold(`${a.name} ${a.country || ''}`).includes(q));
        const cmp = (a, b) => fold(a.name).localeCompare(fold(b.name));
        if (sort === 'epoch') list = list.slice().sort((a, b) => ((EPOCH_ORDER.indexOf(a.epoch) + 1) || 99) - ((EPOCH_ORDER.indexOf(b.epoch) + 1) || 99) || (a.born || 9999) - (b.born || 9999) || cmp(a, b));
        else if (sort === 'country') list = list.slice().sort((a, b) => fold(a.country || '~').localeCompare(fold(b.country || '~')) || cmp(a, b));
        else list = list.slice().sort(cmp);
        if (!items.length) return `<p class="mi-empty">${esc(T('fr_facet_empty'))}</p>`;
        return list.length ? `<div class="fr-list">${list.map((a) => `<button type="button" class="fr-row fr-arow" data-act="fr-author" data-id="${a.id}"><span class="fr-av" aria-hidden="true">${initial(a.name)}</span><span class="fr-rt"><b>${esc(a.name)}</b><small>${esc(metaOfAuthor(a))}</small></span><span class="fr-n">${esc(String(a.count))}</span><span class="fr-go" aria-hidden="true">${ICON_CHEV}</span></button>`).join('')}</div>` : `<p class="mi-empty">${esc(T('fr_a_empty'))}</p>`;
    }
    function facetView() {
        const door = K.x.door;
        const head = `${backLink()}<h1 class="fr-h1"><span class="fr-di" aria-hidden="true">${DOOR_ICON[door] || ICON}</span>${esc(doorName(door))}</h1>`;
        if (door === 'author') {
            const sortBtn = (v, label) => `<button type="button" class="fr-chip" data-act="fr-sort" data-value="${v}" aria-pressed="${K.x.sort === v}">${esc(label)}</button>`;
            return `${head}<div class="mi-field fr-search"><label class="mi-sr" for="mi-fr-aq">${esc(T('fr_a_search_aria'))}</label><input id="mi-fr-aq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${esc(T('fr_a_search'))}" value="${esc(K.aq)}"></div>
                <div class="fr-chips" role="group" aria-label="${esc(T('fr_sort_aria'))}">${sortBtn('az', T('fr_sort_az'))}${sortBtn('epoch', T('fr_sort_epoch'))}${sortBtn('country', T('fr_sort_country'))}</div><div id="mi-fr-flist" aria-live="polite">${authorFacet()}</div>`;
        }
        const key = facetKey(door); const items = K.facets[key];
        let body;
        if (!items) body = K.facetErr[key] ? failBox(K.facetErr[key], 'fr-facet-retry') : spin();
        else if (!items.length) body = `<p class="mi-empty">${esc(T('fr_facet_empty'))}</p>`;
        else body = `<div class="fr-list">${items.map((o) => `<button type="button" class="fr-row fr-orow" data-act="fr-opt" data-door="${esc(door)}" data-value="${esc(o.key)}"><span class="fr-rt"><b>${esc(o.name)}</b></span><span class="fr-n">${esc(String(o.count))}</span><span class="fr-go" aria-hidden="true">${ICON_CHEV}</span></button>`).join('')}</div>`;
        return `${head}<div id="mi-fr-flist" aria-live="polite">${body}</div>`;
    }
    function authorPage() {
        const a = K.author;
        const back = backLink();
        if (!a) return `${back}${K.authorErr ? failBox(K.authorErr, 'fr-author-retry') : spin()}`;
        const kinds = a.kinds || [];
        const kindBar = kinds.length > 1 ? `<div class="fr-chips" role="group" aria-label="${esc(T('fr_author_kinds_aria'))}"><button type="button" class="fr-chip" data-act="fr-akind" data-value="" aria-pressed="${!K.x.f.kind}">${esc(T('fr_author_all'))} ${esc(String(a.total))}</button>${kinds.map((k) => `<button type="button" class="fr-chip" data-act="fr-akind" data-value="${esc(k.key)}" aria-pressed="${K.x.f.kind === k.key}">${esc(k.name)} ${esc(String(k.count))}</button>`).join('')}</div>` : '';
        return `${back}<section class="fr-ahead"><span class="fr-av fr-av-big" aria-hidden="true">${initial(a.name)}</span><div class="fr-at"><h1>${esc(a.name)}</h1><small>${esc(metaOfAuthor(a))}</small></div></section>
            ${a.bio ? `<p class="fr-bio">${esc(a.bio)}</p>` : ''}${kindBar}<div id="mi-fr-xlist" aria-live="polite">${listBlock('explore')}</div>`;
    }
    function listView() {
        const l = K.lists.explore;
        const count = l && !l.busy && l.total ? `<p class="fr-total fr-total-s">${esc(countText(l.total))}</p>` : '';
        return `${K.stack.length ? backLink() : ''}${activeChips()}${count}<div id="mi-fr-xlist" aria-live="polite">${listBlock('explore')}</div>`;
    }
    function exploreBody() { // lo de abajo del buscador: se repinta solo cuando llega una respuesta, sin tocar la caja
        const x = K.x;
        if (x.mode === 'doors') return `${doorGrid(true) || `<p class="mi-empty">${esc(T('fr_empty_all'))}</p>`}`;
        return listView();
    }
    function exploreView() {
        const x = K.x;
        if (K.base === 'loading' && !K.home) return spin();
        if (x.mode === 'facet') { loadFacet(x.door); return `${offlineNote()}${facetView()}`; }
        if (x.mode === 'author') { if (!K.author && !K.authorErr && !K.authorBusy) loadAuthor(x.authorId); loadList('explore'); return `${offlineNote()}${authorPage()}`; }
        if (x.mode === 'doors' && !K.home) return K.base === 'err' ? failBox(K.error) : spin();
        if (x.mode === 'list') loadList('explore');
        return `${offlineNote()}<h1>${esc(T('fr_ex_h'))}</h1>${x.mode === 'doors' ? `<p class="mi-muted fr-sub">${esc(T('fr_ex_sub'))}</p>` : ''}${searchBox()}<div id="mi-fr-xb">${exploreBody()}</div>`;
    }
    // Cuando llega una respuesta: en las puertas y en la lista solo se repinta lo de abajo del buscador (así la caja no pierde el cursor); en una puerta o en la ficha de un autor se repinta la pantalla
    function patchExplore() {
        if (!live() || K.screen !== 'explore') return;
        if (K.x.mode === 'facet' || K.x.mode === 'author') { H.render(); return; }
        const el = document.getElementById('mi-fr-xb'); if (!el) { H.render(); return; }
        el.innerHTML = exploreBody();
    }
    function patchSaved() { const el = document.getElementById('mi-fr-slist'); if (el) el.innerHTML = listBlock('saved'); else if (live()) H.render(); }
    async function loadAuthor(id) {
        if (!(id > 0) || K.authorBusy) return;
        K.author = null; K.authorErr = ''; K.authorBusy = true;
        try {
            const out = await H.api('GET', `/frases/author/${id}?lang=${L()}`);
            if (K.x.mode === 'author' && K.x.authorId === id) K.author = out.author;
        } catch (e) {
            if (bad(e, true)) { K.authorBusy = false; return; }
            K.authorErr = e && e.code === 'NOT_FOUND' ? T('fr_e_NOT_FOUND') : e && e.code === 'OFFLINE' ? H.T('offline') : T('fr_load_err');
        }
        K.authorBusy = false; repaint();
    }

    // ---- GUARDADAS ----
    function savedView() {
        if (!K.lists.saved) loadList('saved');
        const box = `<div class="mi-field fr-search"><label class="mi-sr" for="mi-fr-sq">${esc(T('fr_saved_search_aria'))}</label><input id="mi-fr-sq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${esc(T('fr_saved_search'))}" value="${esc(K.sq)}"></div>`;
        return `${offlineNote()}<h1>${esc(T('fr_saved_h'))}</h1>${window.MiReports ? window.MiReports.button('frases') : ''}${box}<div id="mi-fr-slist" aria-live="polite">${listBlock('saved')}</div>${dataCard(true)}`;
    }

    // ---- EL LECTOR ----
    function readerView() {
        const t = K.reader;
        const back = `<button type="button" class="fr-backlink" data-act="fr-reader-back">${ICON_BACK}<span>${esc(T('fr_back'))}</span></button>`;
        if (t.loading) return `${back}${spin()}`;
        if (t.error) return `${back}<p class="mi-empty">${esc(t.error)}</p>`;
        const poem = t.kind === 'poema' || t.kind === 'poesia';
        const stanzas = String(t.text || '').split(/\n\s*\n/).map((s) => s.split('\n').map((l) => esc(l)).join('<br>')).filter(Boolean).map((s) => `<p>${s}</p>`).join('');
        const a = t.author;
        const byLine = a ? `<button type="button" class="fr-by" data-act="fr-author-open" data-id="${a.id}"><span class="fr-av" aria-hidden="true">${initial(a.name)}</span><span class="fr-rt"><b>${esc(a.name)}</b><small>${esc(metaOfAuthor(a))}</small></span><span class="fr-go" aria-hidden="true">${ICON_CHEV}</span></button>`
            : t.authorNote ? `<p class="fr-by-note">${esc(t.authorNote)}</p>` : '';
        const facts = [];
        if (t.work) facts.push([T('fr_work'), `${t.work}${t.workYear ? `, ${t.workYear}` : ''}`]);
        if (t.source) facts.push([T('fr_source'), t.source]);
        if (t.epochName) facts.push([T('fr_epoch'), t.epochName]);
        if (t.country) facts.push([T('fr_country'), t.country]);
        const tags = (list) => list.map((x) => x.name).join(', ');
        if (t.themes && t.themes.length) facts.push([T('fr_topics'), tags(t.themes)]);
        if (t.occasions && t.occasions.length) facts.push([T('fr_occasions'), tags(t.occasions)]);
        const factHtml = facts.length ? `<dl class="fr-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
        const acts = `<div class="fr-acts" role="group" aria-label="${esc(T('fr_actions_aria'))}">
            <button type="button" class="fr-act" data-act="fr-save" data-id="${t.id}" aria-pressed="${!!t.saved}">${ICON_SAVED}<span>${esc(T(t.saved ? 'fr_saved' : 'fr_save'))}</span></button>
            <button type="button" class="fr-act" data-act="fr-share">${ICON_SHARE}<span>${esc(T('fr_share'))}</span></button>
            <button type="button" class="fr-act" data-act="fr-copy">${ICON_COPY}<span>${esc(T('fr_copy'))}</span></button></div>`;
        return `${back}${offlineNote()}<article class="fr-art"><div class="fr-art-meta"><span class="fr-kind"><i aria-hidden="true">${KIND_ICON[t.kind] || ICON}</i>${esc(kindName(t.kind))}</span>${seal(t.legal)}</div>
            <div class="fr-body${poem ? ' fr-poem' : ' fr-quote'}">${stanzas}</div>${byLine}${factHtml}</article>${acts}`;
    }

    function view() {
        if (K.base === 'idle') { K.base = 'loading'; loadBase(); } // entró sin pasar por open() (por ejemplo, tras reiniciar el estado): se lee lo del día
        const body = K.reader ? readerView() : K.screen === 'explore' ? exploreView() : K.screen === 'saved' ? savedView() : todayView();
        return `<main class="mi-main fr">${body}</main>`;
    }
    // La barra de abajo DENTRO de Frases: «Umbral» como círculo aparte (para volver al menú inicial) y las tres pantallas del servicio
    function nav() {
        const tab = (screen, label, icon) => `<button type="button" class="mi-tab" data-act="fr-tab" data-screen="${screen}"${K.screen === screen ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav fr-nav" aria-label="${esc(T('fr_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb fr-umbral" data-act="fr-umbral" aria-label="${esc(T('fr_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('fr_navUmbral'))}</span></button>${tab('today', T('fr_navToday'), ICON_TODAY)}${tab('explore', T('fr_navExplore'), ICON_EXPLORE)}${tab('saved', T('fr_navSaved'), ICON_SAVED)}</div></nav>`;
    }
    // El mosaico de Servicios (mi-app.js le pone el marco): azul pizarra
    const logo = `<span class="mi-svc-logo" style="--svc:${COLOR};--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;

    // «Mis datos de Frases»: solo si hay algo guardado (conteo > 0), aunque el servicio esté apagado. Descargar y borrar siempre funcionan mientras haya sesión
    function dataCard(inService) {
        const c = S.me && S.me.frases;
        if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-fr-mydata"><h2>${esc(T('fr_data_title', { name: T('fr_title') }))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible || inService ? T('fr_data_hint') : T('fr_data_yo'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="fr-download">${esc(T('fr_dl'))}</button><button type="button" class="mi-btn danger block" data-act="fr-data-ask">${esc(T('fr_del_data'))}</button></section>`;
    }

    // ---- ventanas: los filtros y borrar mis datos ----
    function sheetGroup(g, m) {
        let items;
        if (g === 'len') items = LENS.map((v) => ({ key: v, name: T(`fr_len_${v}`) }));
        else if (g === 'kind') items = ['frase', 'poema', 'poesia', 'refran', 'proverbio'].map((v) => ({ key: v, name: kindName(v) }));
        else items = K.facets[facetKey(g)] || [];
        if (!items.length) return '';
        const label = g === 'len' ? T('fr_len') : doorName(g);
        return `<fieldset class="fr-fg"><legend>${esc(label)}</legend><div class="fr-chips">${items.map((o) => `<button type="button" class="fr-chip" data-act="fr-f-chip" data-group="${g}" data-value="${esc(o.key)}" aria-pressed="${m.f[g] === o.key}">${esc(o.name)}</button>`).join('')}</div></fieldset>`;
    }
    const sheetCountText = (m) => (m.n == null ? T('fr_filters_count_wait') : m.n < 0 ? T('fr_filters_apply') : m.n === 0 ? T('fr_filters_zero') : T(m.n === 1 ? 'fr_filters_show1' : 'fr_filters_show', { n: m.n }));
    function sheetBody(m) { return [...SHEET_GROUPS, 'len'].map((g) => sheetGroup(g, m)).join(''); }
    function modal(m) {
        if (m.type === 'fr-filters') {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal fr-sheet" role="dialog" aria-modal="true" aria-labelledby="mi-fr-fh"><h2 id="mi-fr-fh">${esc(T('fr_filters_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('fr_filters_hint'))}</p>
                <div id="mi-fr-sheet-body">${sheetBody(m)}</div>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="fr-f-clear">${esc(T('fr_filters_clear'))}</button><button type="button" class="mi-btn" id="mi-fr-f-apply" data-act="fr-f-apply"${m.n === 0 ? ' disabled' : ''}>${esc(sheetCountText(m))}</button></div>
                <button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('fr_cancel'))}</button></div></div>`;
        }
        if (m.type === 'fr-data') {
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-fr-data-form" role="dialog" aria-modal="true"><h2>${esc(T('fr_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('fr_del_data_ask'))}</p>
                <div class="mi-field"><label for="mi-fr-data-pin">${esc(T('fr_pin'))}</label><input id="mi-fr-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-fr-data-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('fr_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('fr_del_do'))}</button></div></form></div>`;
        }
        return '';
    }
    function focus() { const m = S.modal; if (m && m.type === 'fr-data') { const el = document.getElementById('mi-fr-data-pin'); if (el) el.focus(); } }
    function paintSheet() { // se repinta solo lo de adentro: así la hoja no pierde dónde iba el dedo
        const m = S.modal; if (!m || m.type !== 'fr-filters') return;
        const body = document.getElementById('mi-fr-sheet-body'); if (body) body.innerHTML = sheetBody(m);
        const btn = document.getElementById('mi-fr-f-apply'); if (btn) { btn.textContent = sheetCountText(m); btn.disabled = m.n === 0; }
    }
    async function sheetCount() {
        const m = S.modal; if (!m || m.type !== 'fr-filters') return;
        const seq = ++K.sheetSeq; m.n = null; paintSheet();
        try {
            const out = await H.api('GET', `/frases/list?lang=${L()}&${qs({ ...m.f, q: K.x.q.trim(), limit: 1 })}`);
            if (seq !== K.sheetSeq || S.modal !== m) return;
            m.n = Number(out.total) || 0;
        } catch (e) { if (seq !== K.sheetSeq || S.modal !== m) return; if (bad(e, true)) return; m.n = -1; } // sin poder contar, el botón dice solo «Ver resultados»
        paintSheet();
    }
    function openSheet() {
        const f = { ...K.x.f }; delete f.author; // en la ficha de un autor no hay hoja: aquí solo llegan las mezclas
        S.modal = { type: 'fr-filters', f, n: null }; H.render();
        Promise.all(SHEET_GROUPS.filter((g) => g !== 'kind').map((g) => loadFacetQuiet(g))).then(() => { if (S.modal && S.modal.type === 'fr-filters') paintSheet(); });
        sheetCount();
    }
    async function loadFacetQuiet(g) {
        const key = facetKey(g); if (K.facets[key]) return;
        try { const out = await H.api('GET', `/frases/facet/${g}?lang=${L()}`); K.facets[key] = out.items || []; } catch (e) { bad(e, true); }
    }
    async function download() {
        try {
            const res = await H.rawGet(`/frases/export?lang=${L()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = L() === 'en' ? 'my-phrases.txt' : 'mis-frases.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('fr_dl_done'));
        } catch (e) { bad(e); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-fr-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/frases/data', { pin: document.getElementById('mi-fr-data-pin').value });
            const inside = S.view === 'frases';
            S.modal = null; purgeLocal(); reset();
            H.toast(T('fr_del_data_done', { name: T('fr_title') }));
            if (inside) open(); else H.render();
            H.reloadMe();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }

    // ---- entrar, salir y moverse ----
    function resetExplore() { K.x = rootX(); K.stack = []; K.aq = ''; K.author = null; K.authorErr = ''; K.lists.explore = null; K.lseq.explore += 1; }
    const pushX = () => { K.stack.push(JSON.parse(JSON.stringify(K.x))); };
    function go(screen) {
        const same = K.screen === screen && !K.reader;
        K.seq += 1; K.reader = null; K.screen = screen;
        if (screen === 'explore' && same) resetExplore();
        if (screen === 'saved') { K.sq = ''; K.lists.saved = null; K.lseq.saved += 1; }
        H.render(); window.scrollTo(0, 0);
    }
    function open() {
        S.view = 'frases'; S.modal = null; K.screen = 'today'; K.reader = null; K.offlineShown = false; resetExplore(); K.sq = ''; K.lists.saved = null;
        loadQueue(); K.base = 'loading'; H.render(); window.scrollTo(0, 0); loadBase().then(() => sync());
    }
    const leave = () => { K.seq += 1; K.reader = null; S.view = ''; S.modal = null; H.goUmbral(); };
    function enterDoor(door) { // desde Hoy o desde Explorar
        if (K.screen !== 'explore') { K.screen = 'explore'; resetExplore(); }
        pushX(); K.x = { ...rootX(), mode: 'facet', door, sort: 'az' }; K.aq = '';
        H.render(); window.scrollTo(0, 0);
    }
    function openOption(door, value) {
        pushX(); K.x = { ...rootX(), mode: 'list', f: { [door]: value } }; K.lists.explore = null; K.lseq.explore += 1;
        H.render(); window.scrollTo(0, 0);
    }
    function openAuthor(id, fromReader) {
        if (fromReader) { K.seq += 1; K.reader = null; if (K.screen !== 'explore') { K.screen = 'explore'; resetExplore(); } }
        pushX(); K.x = { ...rootX(), mode: 'author', authorId: id, f: { author: id } }; K.author = null; K.authorErr = ''; K.lists.explore = null; K.lseq.explore += 1;
        H.render(); window.scrollTo(0, 0);
    }
    function backX() {
        K.x = K.stack.pop() || rootX(); K.lists.explore = null; K.lseq.explore += 1; K.authorErr = '';
        H.render(); window.scrollTo(0, 0);
    }
    function applyFilters(f) {
        const had = K.x.mode;
        if (had === 'doors') pushX();
        K.x = { ...K.x, mode: hasFilters(f) || K.x.q.trim() ? 'list' : 'doors', door: '', f: { ...f } };
        if (K.x.mode === 'doors') K.stack = [];
        K.lists.explore = null; K.lseq.explore += 1; S.modal = null; H.render(); window.scrollTo(0, 0);
    }
    function exploreSearch() { // la palabra ya se escribió: de las puertas pasa a la lista (y de la lista, si se vacía todo, vuelve a las puertas)
        K.qT = 0; const q = K.x.q.trim();
        if (K.x.mode === 'doors' && q) K.x.mode = 'list';
        else if (K.x.mode === 'list' && !q && !hasFilters(K.x.f)) { K.x.mode = 'doors'; K.stack = []; }
        K.lists.explore = null; K.lseq.explore += 1;
        if (K.x.mode === 'list') loadList('explore');
        patchExplore();
    }

    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || 0;
        switch (act) {
            case 'fr-open': open(); break;
            case 'fr-umbral': leave(); break;
            case 'fr-tab': go(el.dataset.screen === 'explore' || el.dataset.screen === 'saved' ? el.dataset.screen : 'today'); break;
            case 'fr-door': enterDoor(DOORS.includes(v) ? v : 'author'); break;
            case 'fr-opt': openOption(el.dataset.door, v); break;
            case 'fr-author': openAuthor(id, false); break;
            case 'fr-author-open': openAuthor(id, true); break;
            case 'fr-akind': K.x.f = { author: K.x.authorId, ...(v ? { kind: v } : {}) }; K.lists.explore = null; K.lseq.explore += 1; H.render(); break;
            case 'fr-sort': K.x.sort = v === 'epoch' || v === 'country' ? v : 'az'; H.render(); break;
            case 'fr-x-back': backX(); break;
            case 'fr-filters': openSheet(); break;
            case 'fr-f-chip': { const m = S.modal; if (!m || m.type !== 'fr-filters') break; const g = el.dataset.group; if (m.f[g] === v) delete m.f[g]; else m.f[g] = v; paintSheet(); sheetCount(); break; }
            case 'fr-f-clear': { const m = S.modal; if (!m || m.type !== 'fr-filters') break; m.f = {}; paintSheet(); sheetCount(); break; }
            case 'fr-f-apply': { const m = S.modal; if (!m || m.type !== 'fr-filters') break; applyFilters(m.f); break; }
            case 'fr-chip-off': { const f = { ...K.x.f }; delete f[el.dataset.group]; K.x.f = f; if (!hasFilters(f) && !K.x.q.trim()) { K.x.mode = 'doors'; K.stack = []; } K.lists.explore = null; K.lseq.explore += 1; H.render(); break; }
            case 'fr-more': { const slot = el.dataset.slot === 'saved' ? 'saved' : 'explore'; loadList(slot, true); patchSlot(slot); break; }
            case 'fr-read': readEntry(id); break;
            case 'fr-reader-back': closeReader(); break;
            case 'fr-save': toggleSave(id); break;
            case 'fr-share': share(false); break;
            case 'fr-copy': share(true); break;
            case 'fr-retry': if (S.view === 'frases') { K.error = ''; if (K.reader && K.reader.error) readEntry(K.reader.id); else { loadBase(); H.render(); } } break;
            case 'fr-list-retry': { const slot = K.screen === 'saved' ? 'saved' : 'explore'; K.lists[slot] = null; K.lseq[slot] += 1; H.render(); break; }
            case 'fr-facet-retry': { delete K.facetErr[facetKey(K.x.door)]; H.render(); break; }
            case 'fr-author-retry': loadAuthor(K.x.authorId); H.render(); break;
            case 'fr-download': download(); break;
            case 'fr-data-ask': S.modal = { type: 'fr-data' }; H.render(); break;
            default: break;
        }
    }
    function submit(form) { if (form.id === 'mi-fr-data-form') submitData(); }
    function input(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (t.id === 'mi-fr-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (t.id === 'mi-fr-q') { K.x.q = t.value.slice(0, 60); clearTimeout(K.qT); K.qT = setTimeout(exploreSearch, 300); return true; }
        if (t.id === 'mi-fr-sq') { K.sq = t.value.slice(0, 60); clearTimeout(K.qT); K.qT = setTimeout(() => { K.qT = 0; K.lists.saved = null; K.lseq.saved += 1; loadList('saved'); patchSaved(); }, 300); return true; }
        if (t.id === 'mi-fr-aq') { K.aq = t.value.slice(0, 60); clearTimeout(K.aqT); K.aqT = setTimeout(() => { K.aqT = 0; const el = document.getElementById('mi-fr-flist'); if (el && K.x.door === 'author') el.innerHTML = authorFacet(); }, 150); return true; }
        return false;
    }
    const change = () => false;
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); } });

    function afterMe() { if (visible()) { loadQueue(); if (K.queue.items.length) sync(); } }
    function reset() {
        K.screen = 'today'; resetExplore(); K.sq = ''; clearTimeout(K.qT); clearTimeout(K.aqT); K.lists.saved = null; K.lseq.saved += 1; K.home = null; K.homeLang = ''; K.homeDay = ''; K.homeP = null; K.homeTry = 0;
        K.base = 'idle'; K.bSeq += 1; K.seq += 1; K.reader = null; K.readerId = 0; K.facets = {}; K.facetErr = {}; K.facetBusy = {}; K.offlineShown = false; K.error = ''; K.queue = { items: [] };
    }
    // Al CERRAR la sesión a propósito, lo de Frases guardado en este aparato (la cola sin enviar y lo último visto) se borra con ella; si la sesión terminó sola, se queda para mandarse al volver a entrar
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`frq.${k}`); H.store.del(`frc.${k}`); } K.cache = null; }
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, leave, purgeLocal, dataCard: () => dataCard(false), icon: ICON, color: COLOR };
};
})();
