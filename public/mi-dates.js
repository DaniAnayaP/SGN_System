// «Mi cartera» (App 2) · FECHAS ESPECIALES y NOVEDADES (Daniel, 2026-12-16 y 2026-12-17, desde sus maquetas «Servicios con encabezado festivo» y «Novedades y encabezado festivo»).
//   · En App 2 la persona SOLO VE las fechas especiales: no las programa ni las configura (eso lo hacen SGN y los negocios en sus propias pantallas: App 1 y Web).
//   · Un día FESTIVO de México (Posadas, Navidad, Reyes, Independencia, Día de Muertos…) o con una fecha que SGN publicó para toda la plataforma: la barra de arriba de INICIO toma los colores y el dibujo de esa fecha,
//     con su frase corta («¡Posadas! · Noche 1 de 9») y un botón redondo (destello) que abre «Novedades». Cualquier otro día, Inicio se ve igual que siempre.
//   · «Novedades» es la sexta pestaña de abajo (con un puntito cuando hoy hay una celebración): la celebración de hoy en grande con «Ver celebración», la «Próxima», «De tus aliados» y las próximas festivas, todo solo para ver.
//   · «Ver celebración»: qué se celebra, sus tradiciones y Compartir. (Ya no hay «Recordarme», ni «Tus fechas», ni el interruptor de las festivas: eso quedó en el servidor apagado, sin borrar nada; ver endDatesDb.js.)
//   · Servicios y Aliados ya no cambian de encabezado; solo la tarjeta de un servicio o de un aliado lleva su tira cuando SGN o el negocio pusieron una fecha para ese servicio o ese aliado (Piezas 3 y 4).
//   · La fecha que empieza queda como un registro en «Actividad» (lo escribe el servidor al leer «hoy»): ahí no se programa nada, solo se ve.
//   · NOVEDADES CON CATEGORÍAS (Daniel, 2026-12-16, maqueta «Novedades: frases del día»): botones arriba (Todo · Celebraciones · Frases · Promociones; se escogen una o varias, como en Aliados) y, además de las celebraciones, la «Frase de hoy» de SGN
//     (una sola, con Compartir), «Frases anteriores» (las últimas 5 de SGN) y «Promociones» (las ofertas de MIS aliados, que ya se publican en Aliados: aquí se asoman, no se duplican; tocar una abre al negocio). Las frases las programa SGN en la Web (endPhrasesAdmin.js).
//     El puntito de «Novedades» también sale cuando hay una frase de hoy que todavía no abriste (localStorage «mi.phraseSeen» = el día de la última que viste). Todo solo para ver.
//   · «ESCAPARATE» (Daniel, 2026-12-24, maqueta «Novedades de Umbral», opción A: «aquí van todas las promociones de clientes, ofertas, igual cosas de los servicios como marketing, noticias»): la pestaña abre con una franja chica de «Hoy»
//     (la frase y la celebración), los botones Todo · Ofertas · Noticias · Servicios (uno a la vez), las ofertas grandes que se deslizan, «Más ofertas», las noticias de SGN (endNewsAdmin.js) y las de tus negocios (endBizNewsRoutes.js), «Nuevo en tus servicios» (las actualizaciones
//     que SGN ya puso en producción), una invitación a un servicio que no has probado, y al final, contraídos, «Días anteriores» y «Próximas fechas». La pantalla corta «Hoy» (el destello) sigue igual.
// El calendario festivo y las reglas viven en el servidor (endDatesCalendar.js / endDatesDb.js); aquí solo se dibuja. «Hoy» es la fecha de su celular (el servidor la acepta si está a un día de la de la Ciudad de México).
// mi-dates.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, no hay «Novedades» y la app queda como siempre).
(function () {
const TXT = {
    es: {
        navNews: 'Novedades', dt_celeb_t: 'Celebración', dt_n_open: 'Ver lo de hoy', dt_n_dot: 'hoy hay una celebración',
        dt_kind_festive: 'Fecha festiva', dt_kind_sgn: 'Fecha especial', dt_chip: '{date} · {kind}',
        dt_see: 'Ver celebración', dt_next: 'Próxima: {date} · {name}', dt_none: 'Sin fechas próximas',
        dt_unit_day: 'Día', dt_unit_night: 'Noche', dt_counter: '{unit} {i} de {n} · {range}', dt_counter_s: '{unit} {i} de {n}', dt_left: 'Faltan {n}', dt_left1: 'Falta 1', dt_last_day: 'Último día', dt_last_night: 'Última noche',
        dt_today: 'Hoy', dt_tomorrow: 'Mañana', dt_in_days: 'Faltan {n} días',
        dt_up_t: 'Próximas festivas', dt_n_allies: 'De tus aliados', dt_n_view: 'Solo para ver', dt_n_empty: 'No hay fechas próximas por ahora.',
        dt_n_none_t: 'Hoy no hay nada que celebrar', dt_n_none_s: 'Cuando haya una fecha especial de la plataforma o de tus aliados, aparece aquí.',
        dt_c_what: '¿Qué se celebra?', dt_c_trad: 'Tradiciones', dt_c_share: 'Compartir',
        dt_c_foot_auto: 'Publicado por la plataforma · Fecha festiva automática', dt_c_foot_sgn: 'Publicado por la plataforma · Fecha especial', dt_c_foot_ally: 'Publicado por {name} · Fecha especial de tu aliado', dt_fest_ally: '{range} · {name}',
        dt_shared: 'Copiado: ya puedes pegarlo para compartir.',
        dt_e_NOT_FOUND: 'Esa fecha ya no existe.', dt_e_load: 'No pudimos cargar las novedades. Intenta de nuevo.',
        dt_back_prev: 'Volver', dt_n_remind: 'Te lo recordamos: {name}.', dt_bell: 'Celebraciones', dt_n_started: 'Hoy empieza: {name}.',
        dt_n_dot_p: 'hay una frase nueva', dt_n_dot_b: 'hoy hay una celebración y una frase nueva',
        dt_cat_aria: 'Qué ver', dt_cat_all: 'Todo', dt_cat_ofe: 'Ofertas', dt_cat_not: 'Noticias', dt_cat_srv: 'Servicios',
        dt_p_phrase: 'Tu frase', dt_p_next: 'Próxima', dt_o_feat: 'Ofertas destacadas', dt_o_more: 'Más ofertas', dt_o_all: 'Ver todas', dt_o_see: 'Ver oferta', dt_o_ask: 'Pedir cita', dt_o_others: 'De otros negocios',
        dt_o_none: 'Todavía no hay ofertas', dt_o_none_s: 'Cuando un negocio publique una, aparece aquí.', dt_o_open: '{title}, {biz}, {price}',
        dt_nw_t: 'Noticias', dt_nw_tag: 'Noticia', dt_nw_none: 'Todavía no hay noticias.', dt_up_new: 'Nuevo en tus servicios', dt_up_none: 'Por ahora no hay cambios nuevos.', dt_up_get: 'Lo que ganas', dt_close: 'Cerrar',
        dt_inv_spaces: '¿Divides gastos con alguien?', dt_inv_notes: '¿Se te olvidan las ideas?', dt_inv_calendar: '¿Se te juntan las fechas?', dt_inv_frases: '¿Te gusta una buena frase?', dt_inv_tips: '¿Quieres un consejo cada día?',
        dt_inv_training: '¿Quieres aprender paso a paso?', dt_inv_checador: '¿Llevas la cuenta de tus horas?', dt_inv_finance: '¿Sabes en qué se va tu dinero?', dt_inv_invoices: '¿Se te pasan las facturas?', dt_inv_mercadito: '¿Tienes cosas que ya no usas?', dt_inv_library: '¿Te mandan reportes o archivos?', dt_inv_analysis: '¿Quieres ver tu hoja en gráficos?',
        dt_inv_try: 'Prueba {name}', dt_inv_go: 'Conocer', dt_past: 'Días anteriores', dt_past_s: 'Frases, celebraciones y ofertas que terminaron', dt_coming: 'Próximas fechas', dt_coming_s: 'Festivas y de tus aliados', dt_show: 'Ver', dt_hide: 'Ocultar',
        dt_q_tag: 'Frase de hoy', dt_hphr_tag: 'Frase del día', dt_q_by: 'SGN', dt_q_share: 'Compartir', dt_q_prev: 'Frases anteriores', dt_yesterday: 'Ayer',
        dt_promo_pill: 'Oferta', dt_promo_new: 'Nueva', dt_promo_all: 'Ver todas en Aliados',
        dt_disc_t: 'Para descubrir', dt_disc_s: 'Un negocio de Umbral', dt_ex: 'Ejemplo', dt_k_ended: 'Promoción · terminó', dt_hoy: 'Hoy', dt_hoy_allies: 'Hoy, de tus aliados', dt_more: 'Ver más en Novedades', dt_k_phrase: 'Frase', dt_k_cel: 'Celebración', dt_before_empty: 'Todavía no hay nada de días anteriores.',
    },
    en: {
        navNews: 'News', dt_celeb_t: 'Celebration', dt_n_open: 'See today’s news', dt_n_dot: 'there is a celebration today',
        dt_kind_festive: 'Holiday', dt_kind_sgn: 'Special date', dt_chip: '{date} · {kind}',
        dt_see: 'See the celebration', dt_next: 'Next: {date} · {name}', dt_none: 'No upcoming dates',
        dt_unit_day: 'Day', dt_unit_night: 'Night', dt_counter: '{unit} {i} of {n} · {range}', dt_counter_s: '{unit} {i} of {n}', dt_left: '{n} to go', dt_left1: '1 to go', dt_last_day: 'Last day', dt_last_night: 'Last night',
        dt_today: 'Today', dt_tomorrow: 'Tomorrow', dt_in_days: '{n} days to go',
        dt_up_t: 'Upcoming holidays', dt_n_allies: 'From your allies', dt_n_view: 'View only', dt_n_empty: 'No upcoming dates for now.',
        dt_n_none_t: 'Nothing to celebrate today', dt_n_none_s: 'When the platform or your allies have a special date, it shows up here.',
        dt_c_what: 'What is celebrated?', dt_c_trad: 'Traditions', dt_c_share: 'Share',
        dt_c_foot_auto: 'Published by the platform · Automatic holiday', dt_c_foot_sgn: 'Published by the platform · Special date', dt_c_foot_ally: 'Published by {name} · Special date from your ally', dt_fest_ally: '{range} · {name}',
        dt_shared: 'Copied: you can paste it to share.',
        dt_e_NOT_FOUND: 'That date no longer exists.', dt_e_load: 'We could not load the news. Try again.',
        dt_back_prev: 'Back', dt_n_remind: 'Your reminder: {name}.', dt_bell: 'Celebrations', dt_n_started: 'Starts today: {name}.',
        dt_n_dot_p: 'there is a new phrase', dt_n_dot_b: 'today there is a celebration and a new phrase',
        dt_cat_aria: 'What to see', dt_cat_all: 'All', dt_cat_ofe: 'Offers', dt_cat_not: 'News', dt_cat_srv: 'Services',
        dt_p_phrase: 'Your phrase', dt_p_next: 'Next', dt_o_feat: 'Featured offers', dt_o_more: 'More offers', dt_o_all: 'See all', dt_o_see: 'See offer', dt_o_ask: 'Book', dt_o_others: 'From other businesses',
        dt_o_none: 'No offers yet', dt_o_none_s: 'When a business posts one, it shows up here.', dt_o_open: '{title}, {biz}, {price}',
        dt_nw_t: 'News', dt_nw_tag: 'News', dt_nw_none: 'No news yet.', dt_up_new: 'New in your services', dt_up_none: 'Nothing new for now.', dt_up_get: 'What you get', dt_close: 'Close',
        dt_inv_spaces: 'Do you split expenses with someone?', dt_inv_notes: 'Do your ideas slip away?', dt_inv_calendar: 'Do your dates pile up?', dt_inv_frases: 'Do you enjoy a good phrase?', dt_inv_tips: 'Would you like a tip every day?',
        dt_inv_training: 'Would you like to learn step by step?', dt_inv_checador: 'Do you keep track of your hours?', dt_inv_finance: 'Do you know where your money goes?', dt_inv_invoices: 'Do you miss invoices?', dt_inv_mercadito: 'Do you have things you no longer use?', dt_inv_library: 'Do people send you reports or files?', dt_inv_analysis: 'Want to see your sheet as charts?',
        dt_inv_try: 'Try {name}', dt_inv_go: 'Learn more', dt_past: 'Previous days', dt_past_s: 'Phrases, celebrations and ended offers', dt_coming: 'Upcoming dates', dt_coming_s: 'Holidays and your allies', dt_show: 'Show', dt_hide: 'Hide',
        dt_q_tag: 'Phrase of the day', dt_hphr_tag: 'Phrase of the day', dt_q_by: 'SGN', dt_q_share: 'Share', dt_q_prev: 'Previous phrases', dt_yesterday: 'Yesterday',
        dt_promo_pill: 'Offer', dt_promo_new: 'New', dt_promo_all: 'See all in Allies',
        dt_disc_t: 'To discover', dt_disc_s: 'A business on Umbral', dt_ex: 'Example', dt_k_ended: 'Promotion · ended', dt_hoy: 'Today', dt_hoy_allies: 'Today, from your allies', dt_more: 'See more in News', dt_k_phrase: 'Phrase', dt_k_cel: 'Celebration', dt_before_empty: 'Nothing from previous days yet.',
    },
};
const HEX = /^#[0-9a-fA-F]{6}$/;
const svg = (inner, sw) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none"/>'),
    chev: svg('<path d="M9 5l7 7-7 7"/>', 2.4),
    tag: svg('<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/>'),
    share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    star: svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>'),
    cup: svg('<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3v2M12 3v2"/>'),
    gift: svg('<rect x="3" y="9" width="18" height="11" rx="1.5"/><path d="M12 9v11M3 13h18"/><path d="M12 9c-2-4-6-3-5 0 .5 1.5 3 1 5 0zM12 9c2-4 6-3 5 0-.5 1.5-3 1-5 0z"/>'),
    flower: svg('<circle cx="12" cy="12" r="2.4"/><path d="M12 9.6C10.5 6.600 11 3.500 12 3.500s1.500 3.100 0 6.100zM14.400 12c3-1.500 6.100-1 6.100 0s-3.100 1.500-6.100 0zM12 14.400c1.500 3 1 6.100 0 6.100s-1.500-3.100 0-6.100zM9.600 12c-3 1.500-6.100 1-6.100 0s3.100-1.500 6.100 0z"/>'),
    bread: svg('<path d="M4 11a4 4 0 0 1 3-3.900A5 5 0 0 1 17 7a4 4 0 0 1 3 4v1H4z"/><path d="M5 12v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
    heart: svg('<path d="M12 20s-7-4.400-9-9.200C1.800 7.600 3.800 4.500 7 4.500c2 0 3.600 1 5 3 1.400-2 3-3 5-3 3.200 0 5.200 3.100 4 6.300C19 15.600 12 20 12 20z"/>'),
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
    moon: svg('<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>'),
    flag: svg('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>'),
    candle: svg('<rect x="9" y="10" width="6" height="11" rx="1"/><path d="M12 3c2 2.500 2 4.500 0 6-2-1.500-2-3.500 0-6z"/>'),
    quote: svg('<path d="M7 7h4v4H9c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5zm7 0h4v4h-2c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5z" fill="currentColor" stroke="none"/>'),
    sparkle: svg('<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>'),
    news: svg('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7"/>'),
    grid: svg('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
};
// El dibujo de cada estilo (decorativo, arriba a la derecha del encabezado): usa el color de acento de la fecha
const ART = {
    papel: () => { let s = '<path d="M0 6h180" stroke="currentColor" stroke-width="1.5" fill="none" opacity=".7"/>'; for (let i = 0; i < 9; i += 1) { const x = 4 + i * 20; s += `<path d="M${x} 6h16l-8 24z" fill="${i % 2 ? '#fff' : 'currentColor'}" opacity="${i % 2 ? '.85' : '.95'}"/>`; } return s; },
    confetti: () => [[18, 14, 5], [44, 40, 3.5], [70, 12, 4], [98, 34, 5.5], [124, 10, 3.5], [150, 38, 4.5], [168, 16, 3], [30, 64, 3], [86, 62, 4], [140, 70, 3.5], [162, 56, 5], [60, 88, 3]]
        .map(([x, y, r], i) => (i % 3 === 0 ? `<rect x="${x - r}" y="${y - r / 2}" width="${r * 2.4}" height="${r}" rx="1" fill="currentColor" transform="rotate(${i * 27} ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 3 === 1 ? '#fff' : 'currentColor'}" opacity="${i % 3 === 1 ? '.8' : '.95'}"/>`)).join(''),
    rayos: () => { let s = ''; for (let i = 0; i < 9; i += 1) { const a = (Math.PI / 2) * (0.1 + i * 0.1125); s += `<path d="M180 0L${(180 - 150 * Math.cos(a)).toFixed(1)} ${(150 * Math.sin(a)).toFixed(1)}" stroke="${i % 2 ? '#fff' : 'currentColor'}" stroke-width="${i % 2 ? 2 : 3.5}" stroke-linecap="round" opacity="${i % 2 ? '.55' : '.85'}"/>`; } return `${s}<circle cx="180" cy="0" r="18" fill="currentColor" opacity=".9"/>`; },
    pinata: () => `<path d="M120 0v26" stroke="currentColor" stroke-width="2" opacity=".9"/><path d="M120 26l9.500 13 15.500-2.500-5.500 15 12 11-15.500 1-7 14.500-9-12.500-15 3 4-15.500L90 40l15.500 2.500z" fill="currentColor"/><path d="M120 34l5 12-10 0z" fill="#fff" opacity=".75"/><circle cx="120" cy="52" r="6" fill="#fff" opacity=".85"/><circle cx="164" cy="60" r="4" fill="currentColor" opacity=".9"/><rect x="30" y="64" width="9" height="4.500" rx="1" fill="currentColor" transform="rotate(-24 34 66)"/><rect x="150" y="14" width="9" height="4.500" rx="1" fill="#fff" opacity=".8" transform="rotate(30 154 16)"/>`,
    liso: () => '<circle cx="168" cy="14" r="46" fill="currentColor" opacity=".16"/><circle cx="168" cy="14" r="26" fill="currentColor" opacity=".14"/>',
};
window.MiDates = function MiDates(H) {
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const { S, T, esc, api, fail, toast, render } = H;
    const fresh = () => ({ today: null, todayAt: 0, todayDay: '', todayLang: '', todayErr: false, loading: false, list: null, listErr: '', celeb: null, celebBack: null, phr: null, phrAt: 0, phrDay: '', phrLang: '', phrErr: false, phrBusy: false, news: null, upds: null, feedAt: 0, feedDay: '', feedLang: '', feedBusy: false, feedDone: false, cat: 'all', past: false, coming: false, slide: 0, up: null, upAt: 0, upDay: '', upLang: '', upErr: false, upBusy: false });
    let st = fresh();

    // ---------- fechas (todo en «AAAA-MM-DD»; se calcula con el calendario del celular, sin zonas horarias) ----------
    const pad = (n) => String(n).padStart(2, '0');
    const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const parts = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null; };
    const utc = (s) => { const p = parts(s); return p ? Date.UTC(p.y, p.m - 1, p.d) : NaN; };
    const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
    const fmt = (s, opts) => { const t = utc(s); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { ...opts, timeZone: 'UTC' }); };
    const shortDate = (s) => fmt(s, { day: 'numeric', month: 'short' });
    const rangeText = (a, b) => {
        const p = parts(a); const q = parts(b);
        if (!p || !q || a === b) return shortDate(a);
        if (p.y === q.y && p.m === q.m) { const mon = fmt(a, { month: 'short' }); return H.lang() === 'en' ? `${mon} ${p.d}–${q.d}` : `${p.d} al ${q.d} ${mon}`; }
        return H.lang() === 'en' ? `${shortDate(a)} – ${shortDate(b)}` : `${shortDate(a)} al ${shortDate(b)}`;
    };
    const qs = () => `d=${localDate()}&lang=${H.lang()}`;
    const kindOf = (c) => (c.source === 'ally' ? c.allyName || T('dt_kind_sgn') : c.source === 'sgn' ? T('dt_kind_sgn') : T('dt_kind_festive'));
    const look = (c) => (c && HEX.test(c.bg || '') && HEX.test(c.accent || '') ? { bg: c.bg, accent: c.accent } : null);
    const unitOf = (c) => T(c.unit === 'night' ? 'dt_unit_night' : 'dt_unit_day');
    // la línea de abajo del encabezado: el conteo si dura varios días; si no, la frase de la fecha
    const subtitle = (c) => (c.active && c.days > 1 && c.counter !== false ? T('dt_counter', { unit: unitOf(c), i: c.dayIndex, n: c.days, range: rangeText(c.startDate, c.endDate) }) : (c.tagline || ''));
    // la línea de abajo del título de «Ver celebración» y de la celebración grande de «Novedades»: dónde va, cuánto falta y hasta cuándo
    const counterLine = (c) => {
        if (c.counter === false) return c.tagline || '';
        const today = (st.today && st.today.today) || localDate();
        if (c.active && c.days > 1) {
            const left = c.days - c.dayIndex;
            return [T('dt_counter_s', { unit: unitOf(c), i: c.dayIndex, n: c.days }), left > 0 ? (left === 1 ? T('dt_left1') : T('dt_left', { n: left })) : T(c.unit === 'night' ? 'dt_last_night' : 'dt_last_day'), shortDate(c.endDate)].join(' · ');
        }
        if (c.active) return `${T('dt_today')} · ${shortDate(c.startDate)}`;
        const n = diffDays(today, c.startDate);
        return [n === 1 ? T('dt_tomorrow') : n > 1 ? T('dt_in_days', { n }) : '', rangeText(c.startDate, c.endDate)].filter(Boolean).join(' · ');
    };
    // La celebración de HOY (festiva o de SGN para toda la plataforma); solo si la hoja de «hoy» es de este mismo día (si la app quedó abierta de ayer, no se enseña nada viejo)
    // «Frase de hoy»: la de la hoja de este día. El puntito de Novedades sale mientras no la hayas abierto (se acuerda el día de la última que viste).
    const SEEN_KEY = 'mi.phraseSeen';
    const phraseToday = () => (st.phr && st.phrDay === localDate() && st.phr.phrase ? st.phr.phrase : null);
    const prevPhrases = () => (st.phr && st.phrDay === localDate() && Array.isArray(st.phr.previous) ? st.phr.previous : []);
    const seenDay = () => { try { return localStorage.getItem(SEEN_KEY) || ''; } catch { return ''; } };
    const markSeen = () => { try { localStorage.setItem(SEEN_KEY, localDate()); } catch { /* sin almacenamiento: el puntito se queda hasta mañana */ } };
    const hasNewPhrase = () => !!phraseToday() && seenDay() !== localDate();
    const hasUnseen = () => (!!currentToday() || !!phraseToday()) && seenDay() !== localDate(); // la celebración o la frase de hoy que todavía no abres (Novedades o «Hoy»)
    // La hoja de «hoy» se recuerda en este teléfono (por persona, día e idioma): así el dibujo, la frase y el destello de la celebración salen desde el primer dibujo y no «aparecen de golpe» cuando llega la respuesta; si al volver a pedirla algo cambió, se repinta.
    // (La barra de arriba NO cambia de color con la celebración: se queda con el color que la persona eligió en Apariencia; Daniel, 2026-12-18.)
    const CACHE_KEY = 'mi.dtToday';
    const pid = () => (S.me && S.me.person && String(S.me.person.createdAt || '')) || ''; // /me no manda el id de la persona (privacidad): la fecha de alta de la cuenta basta para no mezclar una persona con otra
    function readCache() { try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && c.pid === pid() && c.day === localDate() && c.lang === H.lang() && c.today && typeof c.today === 'object' ? c : null; } catch { return null; } }
    function writeCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ pid: pid(), day: st.todayDay, lang: st.todayLang, today: st.today })); } catch { /* sin almacenamiento: solo se pierde el atajo */ } }
    function seedToday() {
        if (st.seeded || st.today || !pid()) return;
        st.seeded = true;
        const c = readCache();
        if (c) { st.today = c.today; st.todayDay = c.day; st.todayLang = c.lang; st.todayAt = 0; } // todayAt = 0: se vuelve a pedir igual
    }
    const currentToday = () => { seedToday(); return st.today && st.today.current && st.todayDay === localDate() ? st.today.current : null; };

    // ---------- red ----------
    const WATCH = ['home', 'news', 'services', 'allies', 'act', 'me']; // las pestañas que se vuelven a dibujar cuando llega la hoja de «hoy» (la barra festiva sale en todas, también en Actividad y en Cuenta)
    // repaint: dibujar aunque la persona esté en una subpantalla (al cambiar de idioma, para que la barra festiva no se quede sin su frase y su destello)
    async function loadToday(force, repaint) {
        const fresher = st.today && st.todayDay === localDate() && st.todayLang === H.lang() && Date.now() - st.todayAt < 10 * 60 * 1000;
        const calm = st.todayErr && Date.now() - st.todayAt < 60 * 1000; // si falló, no se insiste cada vez que se dibuja
        if (st.loading || (!force && (fresher || calm))) return;
        st.loading = true;
        const before = JSON.stringify(st.today);
        try { const out = await api('GET', `/dates/today?${qs()}`); st.today = out; st.todayAt = Date.now(); st.todayDay = localDate(); st.todayLang = H.lang(); st.todayErr = false; writeCache(); } catch (e) { if (fail(e, true)) { st.loading = false; return; } st.todayErr = true; st.todayAt = Date.now(); }
        st.loading = false;
        if (((S.tab === 'news' && !S.view) || S.view === 'today') && currentToday()) markSeen(); // lo de hoy ya se vio: se apaga el puntito
        if (!S.modal && (repaint || (WATCH.includes(S.tab) && !S.view) || S.view === 'today') && (before !== JSON.stringify(st.today) || st.todayErr)) render(); // solo si algo cambió: así no se mueve la pantalla sin necesidad
    }
    // La frase de hoy y las anteriores (de SGN). La hoja es de este día y de este idioma; si la app quedó abierta de ayer, no se enseña nada viejo.
    async function loadPhrases(force) {
        const fresher = st.phr && st.phrDay === localDate() && st.phrLang === H.lang() && Date.now() - st.phrAt < 10 * 60 * 1000;
        const calm = st.phrErr && Date.now() - st.phrAt < 60 * 1000; // si falló, no se insiste cada vez que se dibuja
        if (st.phrBusy || (!force && (fresher || calm))) return;
        st.phrBusy = true;
        const before = JSON.stringify(st.phr);
        try { const out = await api('GET', `/phrases?${qs()}`); st.phr = out; st.phrAt = Date.now(); st.phrDay = localDate(); st.phrLang = H.lang(); st.phrErr = false; } catch (e) { if (fail(e, true)) { st.phrBusy = false; return; } st.phrErr = true; st.phrAt = Date.now(); }
        st.phrBusy = false;
        if (((S.tab === 'news' && !S.view) || S.view === 'today') && (phraseToday() || currentToday())) markSeen(); // la persona está en Novedades o en «Hoy»: lo de hoy ya lo vio
        if (((WATCH.includes(S.tab) && !S.view) || S.view === 'today') && !S.modal && (before !== JSON.stringify(st.phr) || st.phrErr)) render();
    }
    // Las ofertas de mis aliados (Promociones) viven en mi-allies.js: se piden si todavía no se han pedido (como mucho cada 2 minutos) y se vuelve a dibujar
    function loadPromos() {
        const A = H.allies && H.allies(); if (!A || !A.newsLoad) return;
        A.newsLoad().then((did) => { if (did && ((S.tab === 'news' && !S.view) || S.view === 'today') && !S.modal) render(); }).catch(() => { /* sin ofertas por ahora */ });
    }
    // Las noticias de SGN y lo nuevo en los servicios (las actualizaciones que SGN ya puso en producción): se piden juntas y se recuerdan 10 minutos. Si una falla, se queda lo que ya había y la otra se enseña igual.
    async function loadFeed(force) {
        const same = st.feedDone && st.feedDay === localDate() && st.feedLang === H.lang();
        if (st.feedBusy || (!force && same && Date.now() - st.feedAt < 10 * 60 * 1000)) return;
        st.feedBusy = true;
        const before = JSON.stringify([st.news, st.upds, st.feedDone]);
        const got = await Promise.allSettled([api('GET', `/news?${qs()}`), api('GET', `/updates?lang=${H.lang()}`)]);
        const lost = got.find((r) => r.status === 'rejected' && fail(r.reason, true));
        st.feedBusy = false;
        if (lost) return; // la sesión se cerró: fail() ya llevó a la persona a donde toca
        if (got[0].status === 'fulfilled') st.news = Array.isArray(got[0].value.news) ? got[0].value.news : [];
        if (got[1].status === 'fulfilled') st.upds = Array.isArray(got[1].value.updates) ? got[1].value.updates.slice(0, 10) : [];
        st.feedDone = true; st.feedAt = Date.now(); st.feedDay = localDate(); st.feedLang = H.lang();
        if (S.tab === 'news' && !S.view && !S.modal && before !== JSON.stringify([st.news, st.upds, st.feedDone])) render();
    }
    async function loadList() {
        st.listErr = '';
        try { const out = await api('GET', `/dates?${qs()}`); st.list = out; } catch (e) { if (fail(e, true)) return; st.listErr = e && e.code === 'OFFLINE' ? T('offline') : T('dt_e_load'); }
        if (S.tab === 'news' && !S.view && !S.modal) render();
    }
    // «Lo próximo» de Inicio (Daniel, 2026-12-22): las próximas fechas festivas y las propias, para mezclarlas con lo demás por día. Se piden aparte de Novedades (su lista `st.list` no se toca) y se recuerdan 10 minutos. Devuelve true si algo cambió (para repintar Inicio).
    async function loadUp(force) {
        const same = st.up && st.upDay === localDate() && st.upLang === H.lang();
        if (st.upBusy || (!force && ((same && Date.now() - st.upAt < 10 * 60 * 1000) || (st.upErr && Date.now() - st.upAt < 60 * 1000)))) return false;
        st.upBusy = true; const before = JSON.stringify(st.up);
        try { st.up = await api('GET', `/dates?${qs()}`); st.upDay = localDate(); st.upLang = H.lang(); st.upErr = false; } catch (e) { if (fail(e, true)) { st.upBusy = false; return false; } st.upErr = true; }
        st.upAt = Date.now(); st.upBusy = false;
        return before !== JSON.stringify(st.up);
    }
    // Las fechas que vienen ya normalizadas: { date, source, ref, name, own, dayIndex, days, unit } (hoy: la celebración de hoy, la misma de la barra de arriba, y las demás que siguen en pie; luego las propias y las festivas que empiezan dentro de `maxDays`). Nada se pinta aquí: lo arma mi-home.js.
    function homeRows(today, maxDays) {
        const out = []; const lim = utc(today) + maxDays * 86400000;
        const cur = currentToday();
        if (cur) out.push({ date: today, source: cur.source, ref: String(cur.source === 'own' ? cur.id || '' : cur.key || ''), name: cur.name, own: cur.source === 'own', dayIndex: cur.days > 1 ? cur.dayIndex || 0 : 0, days: cur.days || 1, unit: cur.unit === 'night' ? 'night' : 'day' });
        const up = st.up && st.upDay === localDate() ? st.up : null;
        if (up) {
            (up.own || []).forEach((r) => {
                if (!r || !r.next || r.next < today || utc(r.next) > lim) return;
                if (cur && cur.source === 'own' && Number(cur.id) === Number(r.id) && r.next === today) return;
                out.push({ date: r.next, source: 'own', ref: String(r.id), name: r.name, own: true, dayIndex: 0, days: 1, unit: 'day' });
            });
            (up.festive || []).forEach((f) => {
                if (!f || (cur && cur.source === f.source && String(cur.key) === String(f.key))) return;
                const date = f.start > today ? f.start : (f.end >= today ? today : '');
                if (!date || utc(date) > lim) return;
                out.push({ date, source: f.source || 'auto', ref: String(f.key), name: f.name, own: false, dayIndex: 0, days: f.days || 1, unit: 'day', end: f.end });
            });
        }
        return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.own === b.own ? 0 : a.own ? -1 : 1)));
    }
    async function loadCelebration(source, ref) {
        const cur = st.celeb;
        try {
            const out = await api('GET', `/dates/celebration?source=${encodeURIComponent(source)}&ref=${encodeURIComponent(ref)}&${qs()}`);
            if (!st.celeb || st.celeb !== cur) return;
            st.celeb.data = out; st.celeb.err = '';
        } catch (e) { if (fail(e, true)) return; if (!st.celeb || st.celeb !== cur) return; st.celeb.err = e && e.code === 'NOT_FOUND' ? T('dt_e_NOT_FOUND') : T('dt_e_load'); }
        if (S.view === 'celeb') render();
    }

    // ---------- lo que se pinta ----------
    const artOf = (c, cls) => { const f = ART[c.art] || ART.liso; return `<svg class="${cls || 'dt-art'}" viewBox="0 0 180 100" aria-hidden="true" focusable="false">${f()}</svg>`; };
    function hero(c, opts) {
        const l = look(c); if (!l) return '';
        const big = !!(opts.counter || opts.news);
        const sub = big ? counterLine(c) : subtitle(c);
        const showBtn = !opts.counter && (c.source === 'auto' || c.source === 'sgn' || c.source === 'ally');
        return `<section class="dt-hero${big ? ' dt-big' : ''}${opts.svc ? ' dt-svc' : ''}" style="--fb:${l.bg};--fa:${l.accent}" aria-label="${esc(c.headline)}">${artOf(c)}
            <div class="dt-hd"><span class="dt-chip">${esc(T('dt_chip', { date: shortDate(c.active || !c.startDate ? (st.today && st.today.today) || localDate() : c.startDate), kind: c.serviceName || kindOf(c) }))}</span><h2 class="dt-h">${esc(c.headline)}</h2></div>
            ${sub ? `<p class="dt-sub">${esc(sub)}</p>` : ''}${showBtn ? `<button type="button" class="dt-see" data-act="dt-see" data-source="${esc(c.source)}" data-ref="${esc(c.key)}">${esc((c.source === 'sgn' || c.source === 'ally') && c.button ? c.button : T('dt_see'))}<i aria-hidden="true">${ICON.chev}</i></button>` : ''}</section>`;
    }
    // La barra de arriba se queda con el color que la persona eligió en Apariencia en TODAS las pantallas (Daniel, 2026-12-18: «debe cambiar al color de la apariencia; lo de las celebraciones va sobre el color: las luces o lo referente a la celebración»).
    // festLook = los colores de la celebración de hoy, que solo pintan lo que va ENCIMA de la barra (el dibujo con sus luces). En «Ver celebración» no hace falta: la celebración es la tarjeta grande de abajo.
    const festLook = () => (S.view === 'celeb' ? null : look(currentToday()));
    // Lo que se le suma a la barra en un día de celebración, en cualquier pantalla: el dibujo de la fecha, su frase corta y el botón redondo (destello) que abre «Novedades» (ahí mismo queda marcado como la pantalla actual)
    function topBits() {
        if (S.view === 'celeb' || S.view === 'today') return null; // «Ver celebración» y «Hoy» ya son lo de hoy: solo toman el color
        const dot = hasUnseen() ? '<em class="dt-top-dot" aria-hidden="true"></em>' : '';
        const btn = `<button type="button" class="mi-bell dt-top-btn" data-act="dt-news" aria-label="${esc(T('dt_n_open'))}">${ICON.sparkle}${dot}</button>`; // el destello sale TODOS los días: abre «Hoy» (2026-12-20)
        const c = currentToday(); if (!c || !look(c)) return { art: '', line: '', btn };
        const count = c.active && c.days > 1 && c.counter !== false ? T('dt_counter_s', { unit: unitOf(c), i: c.dayIndex, n: c.days }).replace(/ /g, '\u00a0') : '';
        const line = count ? `${c.name || c.headline}\u00a0· ${count}` : (c.name || c.headline || ''); // (el punto se queda pegado al nombre: si no cabe, baja «Noche 1 de 9» completo) // (sin cortar «Noche 1 de 9» entre renglones)
        return { art: artOf(c, 'dt-top-art'), line: esc(line), btn };
    }
    // ---------- fechas de UN servicio (Pieza 3): la tira en su tarjeta de «Servicios» y el letrero al abrirlo ----------
    // Solo las de HOY: el servidor ya las filtró por idioma; si la hoja de «hoy» es de otro día, no se enseña nada viejo.
    const serviceDate = (svc) => {
        const c = st.today && st.today.services && st.today.services[svc];
        return c && st.todayDay === localDate() && look(c) ? c : null;
    };
    function ribbon(svc) {
        const c = serviceDate(svc); if (!c) return '';
        const l = look(c);
        const sub = c.days > 1 && c.counter !== false ? T('dt_counter_s', { unit: unitOf(c), i: c.dayIndex, n: c.days }) : '';
        return `<button type="button" class="dt-rib" style="--fb:${l.bg};--fa:${l.accent}" data-act="dt-see" data-source="sgn" data-ref="${esc(c.key)}" aria-label="${esc([c.headline, sub, T('dt_see')].filter(Boolean).join('. '))}"><i aria-hidden="true">${ICON.sparkle}</i><span><b>${esc(c.headline)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><em aria-hidden="true">${ICON.chev}</em></button>`;
    }
    const svcBanner = (svc) => { const c = svc ? serviceDate(svc) : null; return c ? `<div class="dt-svcwrap">${hero(c, { counter: false, svc: true })}</div>` : ''; };
    // ---------- fechas de UN aliado (Pieza 4): la tira en su tarjeta de «Mis aliados» y el letrero arriba de su pantalla ----------
    // Igual que las de un servicio: solo las de HOY, y la hoja de «hoy» debe ser de este mismo día. Se busca por el número de la liga persona↔aliado.
    const allyDate = (linkId) => {
        const c = st.today && st.today.allies && st.today.allies[String(linkId)];
        return c && st.todayDay === localDate() && look(c) ? c : null;
    };
    // El logo del negocio solo si su plan lo permite (el servidor manda `logoUrl` vacío si no); si no, el destello de siempre
    const allyMark = (c) => (c.logoUrl ? `<img src="${esc(c.logoUrl)}" alt="" loading="lazy">` : ICON.sparkle);
    function allyRibbon(linkId) {
        const c = allyDate(linkId); if (!c) return '';
        const l = look(c);
        const sub = c.days > 1 && c.counter !== false ? T('dt_counter_s', { unit: unitOf(c), i: c.dayIndex, n: c.days }) : '';
        return `<div class="dt-rwrap"><button type="button" class="dt-rib" style="--fb:${l.bg};--fa:${l.accent}" data-act="dt-see" data-source="ally" data-ref="${esc(c.key)}" aria-label="${esc([c.headline, sub, T('dt_see')].filter(Boolean).join('. '))}"><i${c.logoUrl ? ' class="dt-lg"' : ''} aria-hidden="true">${allyMark(c)}</i><span><b>${esc(c.headline)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><em aria-hidden="true">${ICON.chev}</em></button></div>`;
    }
    const allyBanner = (linkId) => { const c = allyDate(linkId); return c ? `<div class="dt-awrap">${hero(c, { counter: false, svc: true })}</div>` : ''; };
    const backBar = (label) => `<div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="dt-back">‹ ${esc(label)}</button></div>`;
    const loader = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    const rowFest = (f) => `<button type="button" class="dt-row" data-act="dt-fest" data-source="${esc(f.source || 'auto')}" data-ref="${esc(f.key)}"><span class="dt-sw dt-sw-c" aria-hidden="true">${ICON.cal}</span><span class="dt-rt"><b>${esc(f.name)}</b><small>${esc(f.allyName ? T('dt_fest_ally', { range: rangeText(f.start, f.end), name: f.allyName }) : rangeText(f.start, f.end))}</small></span>${f.today ? `<em class="dt-tag">${esc(T('dt_today'))}</em>` : f.tomorrow ? `<em class="dt-tag soft">${esc(T('dt_tomorrow'))}</em>` : ''}<i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    const nextBtn = () => {
        const n = st.today && st.today.next;
        return n ? `<button type="button" class="dt-next" data-act="dt-next" data-source="${esc(n.source)}" data-ref="${esc(n.key)}"><i aria-hidden="true">${ICON.cal}</i><span>${esc(T('dt_next', { date: shortDate(n.date), name: n.name }))}</span></button>` : `<span class="dt-next none"><i aria-hidden="true">${ICON.cal}</i><span>${esc(T('dt_none'))}</span></span>`;
    };
    // ---- Novedades: la frase de hoy y las ofertas de mis aliados ----
    const allies = () => { const A = H.allies && H.allies(); return A && A.newsOffers ? A : null; };
    // «Ayer», o el día de la semana y el número («lunes 14»)
    const dayLabel = (date) => {
        const today = (st.phr && st.phr.today) || localDate();
        if (diffDays(today, date) === -1) return T('dt_yesterday');
        const p = parts(date);
        return p ? `${fmt(date, { weekday: 'long' })} ${p.d}` : '';
    };
    const quoteBy = (p) => (p && p.author ? String(p.author) : T('dt_q_by')); // de quién es la frase: su autor (si salió del catálogo de Frases y lo tiene) o SGN
    const quoteCard = (p) => `<section class="dt-quote" aria-label="${esc(T('dt_q_tag'))}"><span class="dt-q-tag"><i aria-hidden="true">${ICON.quote}</i>${esc(T('dt_q_tag'))}</span>${p.themeName ? `<span class="dt-q-cat">${esc(p.themeName)}</span>` : ''}<p class="dt-q-text">${esc(p.text)}</p>`
        + `<div class="dt-q-by"><span class="dt-q-lg" aria-hidden="true">${esc(Array.from(quoteBy(p))[0] || 'S')}</span><b>${esc(quoteBy(p))}</b><button type="button" class="dt-q-share" data-act="dt-phrase-share"><i aria-hidden="true">${ICON.share}</i>${esc(T('dt_q_share'))}</button></div></section>`;
    // «Frase del día» en Inicio (Daniel, 2026-12-22): una tarjeta chica en la zona «Del día», debajo de «Consejo del día»; es la MISMA frase de «Hoy» (la de SGN) y al tocarla abre «Hoy». Sin frase de hoy no se pinta nada (sin hueco ni parpadeo).
    function homeCard() {
        const p = phraseToday();
        if (!p) { loadPhrases(false); return ''; } // si aún no llegó, se pide (no repite: loadPhrases se frena sola) y Inicio se repinta al llegar
        return `<section class="dt-hphr-sec"><button type="button" class="dt-hphr" data-act="dt-phrase-open" aria-label="${esc(`${T('dt_hphr_tag')}: ${p.text}`)}"><span class="dt-hphr-ico" aria-hidden="true">${ICON.quote}</span><span class="dt-hphr-tx"><small>${esc(T('dt_hphr_tag'))}${p.themeName ? ` · ${esc(p.themeName)}` : ''}</small><b>${esc(p.text)}</b></span><span class="dt-hphr-go" aria-hidden="true">${ICON.chev}</span></button></section>`;
    }
    // La misma frase como DATOS para un renglón de la lista «Hoy» de Inicio (Daniel, 2026-12-22; lo dibuja mi-home.js): { text }; null mientras no llegue (se pide igual que la tarjeta)
    function homeItem() { const p = phraseToday(); if (!p) { loadPhrases(false); return null; } return { text: String(p.text || '') }; }
    const prevCard = (list) => `<section class="mi-card dt-sec"><div class="mi-card-title"><h2>${esc(T('dt_q_prev'))}</h2></div><div class="dt-prev">${list.map((x) => `<div class="dt-pv"><small>${esc(dayLabel(x.date))}${x.themeName ? ` · ${esc(x.themeName)}` : ''}</small><p>${esc(x.text)}</p></div>`).join('')}</div></section>`;
    const promoRow = (o) => `<button type="button" class="dt-row dt-promo" data-act="dt-promo" data-link="${esc(o.linkId)}"><span class="dt-pm">${o.mark}</span><span class="dt-rt"><b>${esc(o.title)}</b><small>${esc([o.biz, o.price].filter(Boolean).join(' · '))}</small></span><em class="dt-tag${o.isNew ? '' : ' soft'}">${esc(T(o.isNew ? 'dt_promo_new' : 'dt_promo_pill'))}</em><i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    // «HOY» (Daniel, 2026-12-20: «de cajón lo del día de hoy siempre»): la frase de hoy, la celebración de hoy (o «hoy no hay nada que celebrar» con la próxima fecha) y las promociones de tus aliados. Va SIEMPRE arriba de Novedades y es lo único que enseña la pantalla corta «Hoy» del destello.
    const todayLabel = () => fmt((st.today && st.today.today) || localDate(), { weekday: 'long', day: 'numeric', month: 'short' });
    const HOY_PROMOS = 3;
    function hoyBlock() {
        const c = currentToday(); const A = allies(); const offers = A ? A.newsOffers() : []; const phrase = phraseToday();
        const head = c ? hero(c, { news: true }) : `<section class="mi-card dt-none"><i aria-hidden="true">${ICON.cal}</i><div><b>${esc(T('dt_n_none_t'))}</b><span class="mi-muted">${esc(T('dt_n_none_s'))}</span></div></section>`;
        const promos = offers.length ? `<section class="mi-card dt-sec"><div class="mi-card-title"><h2>${esc(T('dt_hoy_allies'))}</h2><span class="mi-muted">${esc(T('dt_n_view'))}</span></div><div class="dt-list">${offers.slice(0, HOY_PROMOS).map(promoRow).join('')}</div>`
            + `${offers.length > HOY_PROMOS ? `<button type="button" class="mi-btn ghost block" data-act="dt-promo-all">${esc(T('dt_promo_all'))}</button>` : ''}</section>` : '';
        return `<section class="dt-hoy" aria-label="${esc(T('dt_hoy'))}"><div class="dt-hoyh"><h2>${esc(T('dt_hoy'))}</h2><span>${esc(todayLabel())}</span></div>${phrase ? quoteCard(phrase) : ''}${head}<div class="dt-strip">${nextBtn()}</div>${promos}</section>`;
    }
    // «PARA DESCUBRIR» (solo en Novedades; no en la pantalla corta «Hoy»): un negocio que todavía no es tu aliado, uno por día. Tocarlo abre su espacio en Aliados.
    function discoverCard() {
        const A = allies(); const d = A && A.newsDiscover ? A.newsDiscover() : null; if (!d) return '';
        return `<section class="mi-card dt-sec dt-dsc"><div class="mi-card-title"><h2>${esc(T('dt_disc_t'))}</h2><span class="mi-muted">${esc(T('dt_disc_s'))}</span></div>`
            + `<button type="button" class="dt-row dt-promo" data-act="dt-disc" data-i="${esc(d.i)}"><span class="dt-pm">${d.mark}</span><span class="dt-rt"><b>${esc(d.name)}</b><small>${esc(d.sub)}</small></span>${d.demo ? `<em class="dt-tag soft">${esc(T('dt_ex'))}</em>` : ''}<i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button></section>`;
    }
    // ---- «Novedades» (la sexta pestaña), opción A «Escaparate» (Daniel, 2026-12-24) ----
    const deck = () => { const A = H.allies && H.allies(); return A && A.newsDeck ? A.newsDeck() : { ready: true, mine: [], others: [] }; };
    const offerByKey = (key) => { const d = deck(); return d.mine.concat(d.others).find((x) => x.key === key) || null; };
    const hexOr = (c, fallback) => (HEX.test(c || '') ? c : fallback);
    // el color del negocio con un segundo tono: se oscurece si las letras son claras y se aclara si son oscuras (así siempre se leen)
    const tone = (o) => { const c = hexOr(o.primary, '#5d6673'); const ci = hexOr(o.ink, '#ffffff'); const h = (i) => parseInt(ci.slice(i, i + 2), 16); const light = h(1) * 0.299 + h(3) * 0.587 + h(5) * 0.114 > 140; return `--c1:${c};--c2:color-mix(in srgb,${c} 68%,${light ? '#000' : '#fff'});--ci:${ci};--b:${c};--bi:${ci}`; };
    const openLabel = (o) => esc(T('dt_o_open', { title: o.title, biz: o.biz, price: o.price }));
    const exTag = (o) => (o.demo ? `<em class="dt-tag soft">${esc(T('dt_ex'))}</em>` : '');
    const priceHtml = (o) => `<span class="dt-price"><strong>${esc(o.price)}</strong>${o.was ? `<s>${esc(o.was)}</s>` : ''}</span>`;
    const bigOffer = (o) => `<button type="button" class="dt-bof" style="${tone(o)}" data-act="dt-open" data-k="offer" data-id="${esc(o.key)}" aria-label="${openLabel(o)}"><span class="dt-bof-art" aria-hidden="true">${ICON.tag}</span>`
        + `<span class="dt-bof-who"><span class="dt-pm">${o.mark}</span><b>${esc(o.biz)}</b>${exTag(o)}</span><span class="dt-bof-t">${esc(o.title)}</span>${priceHtml(o)}`
        + `<span class="dt-bof-f"><small>${esc(o.until || o.service)}</small><em>${esc(T('dt_o_see'))}</em></span></button>`;
    const miniOffer = (o) => `<button type="button" class="dt-mini" style="${tone(o)}" data-act="dt-open" data-k="offer" data-id="${esc(o.key)}" aria-label="${openLabel(o)}"><span class="dt-pm">${o.mark}</span><b>${esc(o.title)}</b>${priceHtml(o)}<small>${esc(o.biz)}</small></button>`;
    const offerRow = (o) => `<button type="button" class="dt-row dt-promo" style="${tone(o)}" data-act="dt-open" data-k="offer" data-id="${esc(o.key)}" aria-label="${openLabel(o)}"><span class="dt-pm">${o.mark}</span><span class="dt-rt"><b>${esc(o.title)}</b><small>${esc(o.biz)}</small></span><em class="dt-tag soft">${esc(o.price)}</em></button>`;
    const newsWhen = (date) => { const n = diffDays(localDate(), date); return n === 0 ? T('dt_today') : n === -1 ? T('dt_yesterday') : shortDate(date); };
    // Una noticia de un NEGOCIO lleva su marca y su nombre; las de SGN, el icono de noticia y «Umbral»
    const bizMark = (n) => `<span class="al-logo" aria-hidden="true">${n.logoUrl ? `<img src="${esc(n.logoUrl)}" alt="">` : esc((Array.from(String(n.biz || '').trim())[0] || '?').toUpperCase())}</span>`;
    const newsRow = (n) => `<button type="button" class="dt-row dt-fr"${n.biz ? ` style="${tone(n)}"` : ''} data-act="dt-open" data-k="news" data-id="${esc(n.id)}">${n.biz ? `<span class="dt-pm">${bizMark(n)}</span>` : `<span class="dt-pic not" aria-hidden="true">${ICON.news}</span>`}<span class="dt-rt"><b>${esc(n.title)}</b><small>${esc([n.biz || 'Umbral', newsWhen(n.date)].join(' · '))}</small></span><i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    const updRow = (u) => `<button type="button" class="dt-row dt-fr" data-act="dt-open" data-k="upd" data-id="${esc(u.id)}"><span class="dt-pic srv" aria-hidden="true">${ICON.star}</span><span class="dt-rt"><b>${esc(u.title)}</b><small>${esc(shortDate(String(u.at || '').slice(0, 10)))}</small></span><i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    const block = (title, rows, side) => `<section class="mi-card dt-sec"><div class="mi-card-title"><h2>${esc(title)}</h2>${side || ''}</div><div class="dt-list">${rows}</div></section>`;
    const seeAll = (cat) => `<button type="button" class="dt-all" data-act="dt-cat" data-cat="${cat}" data-top="1">${esc(T('dt_o_all'))}</button>`;
    const nothing = (icon, title, text) => `<section class="mi-card dt-none"><i aria-hidden="true">${icon}</i><div><b>${esc(title)}</b>${text ? `<span class="mi-muted">${esc(text)}</span>` : ''}</div></section>`;
    // La invitación a UN servicio que la persona no ha probado (uno por día). Nunca préstamos ni inversiones (no se empuja a la gente a deber ni a invertir), ni los que todavía no abren.
    const INVITE = ['spaces', 'notes', 'calendar', 'frases', 'tips', 'training', 'checador', 'finance', 'invoices', 'mercadito', 'library', 'analysis'];
    function invite() {
        const all = (S.me && S.me.umbral) || {};
        const can = INVITE.filter((k) => { const u = all[k]; return u && u.state === 'none' && !u.trialUsed && Number(u.trialDays) > 0; });
        if (!can.length || !H.look) return '';
        const svc = can[Math.floor(utc(localDate()) / 86400000) % can.length]; const lk = H.look(svc);
        return `<section class="dt-invite"><span class="dt-inv-ic" aria-hidden="true">${lk.logo}</span><span class="dt-inv-tx"><b>${esc(T(`dt_inv_${svc}`))}</b><small>${esc(T('dt_inv_try', { name: lk.title }))}</small></span><button type="button" class="mi-btn small" data-act="um-info" data-svc="${svc}">${esc(T('dt_inv_go'))}</button></section>`;
    }
    // La franja de «Hoy»: la frase de hoy y la celebración de hoy (o la próxima), cada una en un botón chico
    function hoyPills() {
        const phrase = phraseToday(); const c = currentToday(); const n = st.today && st.today.next;
        const pill = (attrs, icon, kind, text, cls, style) => `<button type="button" class="dt-pill${cls}"${style} ${attrs}><i aria-hidden="true">${icon}</i><span><small>${esc(kind)}</small><b>${esc(text)}</b></span></button>`;
        const out = [];
        if (phrase) out.push(pill('data-act="dt-open" data-k="phrase"', ICON.quote, T('dt_today'), T('dt_p_phrase'), '', ''));
        if (c) { const l = look(c); out.push(pill(`data-act="dt-see" data-source="${esc(c.source)}" data-ref="${esc(c.key)}"`, ICON.sparkle, T('dt_today'), c.name || c.headline, ' fest', l ? ` style="--fb:${l.bg};--fa:${l.accent}"` : '')); }
        else if (n) out.push(pill(`data-act="dt-next" data-source="${esc(n.source)}" data-ref="${esc(n.key)}"`, ICON.cal, `${T('dt_p_next')} · ${shortDate(n.date)}`, n.name, '', ''));
        return out.length ? `<div class="dt-pills${out.length === 1 ? ' one' : ''}">${out.join('')}</div>` : '';
    }
    const CATS = [['all', ''], ['ofe', 'tag'], ['not', 'news'], ['srv', 'grid']];
    const chips = () => `<div class="dt-cats one" role="group" aria-label="${esc(T('dt_cat_aria'))}">${CATS.map(([k, icon]) => `<button type="button" class="dt-cat${st.cat === k ? ' on' : ''}" data-act="dt-cat" data-cat="${k}" aria-pressed="${st.cat === k ? 'true' : 'false'}">${icon ? `<i aria-hidden="true">${ICON[icon]}</i>` : ''}${esc(T(`dt_cat_${k}`))}</button>`).join('')}</div>`;
    // Las destacadas: primero las nuevas y las de mis aliados (hasta 3); las demás van en «Más ofertas»
    function offerParts(d) {
        const rank = (o) => (o.isNew ? 0 : 2) + (o.link ? 0 : 1);
        const sorted = d.mine.concat(d.others).map((o, i) => ({ o, i })).sort((x, y) => rank(x.o) - rank(y.o) || x.i - y.i).map((x) => x.o);
        return { featured: sorted.slice(0, 3), rest: sorted.slice(3) };
    }
    function featuredRail(list) {
        const at = st.slide < list.length ? st.slide : 0;
        const dots = list.length > 1 ? `<div class="dt-dots" aria-hidden="true">${list.map((x, i) => `<i${i === at ? ' class="on"' : ''}></i>`).join('')}</div>` : '';
        return `<section class="dt-feat" aria-label="${esc(T('dt_o_feat'))}"><div class="dt-rail${list.length === 1 ? ' one' : ''}">${list.map(bigOffer).join('')}</div>${dots}</section>`;
    }
    // «ANTES»: lo de los últimos 7 días, por día (la frase de cada día, la celebración que había y las ofertas que terminaron)
    function beforeDays() {
        const by = {};
        for (const x of prevPhrases()) { by[x.date] = by[x.date] || { date: x.date }; by[x.date].phrase = x.text; }
        for (const x of (st.today && Array.isArray(st.today.recent) ? st.today.recent : [])) { by[x.date] = by[x.date] || { date: x.date }; by[x.date].cel = x; }
        const A = allies(); const ended = A && A.newsEnded ? A.newsEnded() : [];
        for (const x of ended) { if (!x.to) continue; by[x.to] = by[x.to] || { date: x.to }; (by[x.to].ended = by[x.to].ended || []).push(x); }
        return Object.keys(by).sort().reverse().map((d) => by[d]);
    }
    const celLine = (x) => (x.days > 1 && x.dayIndex ? `${x.name} · ${T('dt_counter_s', { unit: T(x.unit === 'night' ? 'dt_unit_night' : 'dt_unit_day'), i: x.dayIndex, n: x.days })}` : x.name);
    const miniRow = (icon, kind, text) => `<div class="dt-mn"><i aria-hidden="true">${icon}</i><div><small>${esc(kind)}</small><p>${esc(text)}</p></div></div>`;
    // Un bloque contraído: un renglón que se abre y se cierra
    const fold = (act, open, icon, title, sub, body) => `<section class="dt-fold"><button type="button" class="dt-row dt-fr" data-act="${act}" aria-expanded="${open ? 'true' : 'false'}"><span class="dt-pic" aria-hidden="true">${icon}</span><span class="dt-rt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><em class="dt-tag soft">${esc(T(open ? 'dt_hide' : 'dt_show'))}</em></button>${open ? `<div class="dt-fold-body">${body()}</div>` : ''}</section>`;
    function pastBody() {
        const rows = beforeDays().map((d) => {
            const items = [];
            if (d.phrase) items.push(miniRow(ICON.quote, T('dt_k_phrase'), d.phrase));
            if (d.cel) items.push(miniRow(ICON.cal, T('dt_k_cel'), celLine(d.cel)));
            if (d.ended) d.ended.forEach((o) => items.push(miniRow(ICON.tag, T('dt_k_ended'), `${o.biz} · ${o.title}`)));
            return items.length ? `<div class="dt-day"><small>${esc(dayLabel(d.date))}</small>${items.join('')}</div>` : '';
        }).join('');
        return rows ? `<div class="dt-days">${rows}</div>` : `<p class="mi-muted dt-empty" role="status">${esc(T('dt_before_empty'))}</p>`;
    }
    function comingBody() {
        const section = (name, list, viewOnly) => block(name, list.map(rowFest).join(''), viewOnly ? `<span class="mi-muted">${esc(T('dt_n_view'))}</span>` : '');
        const L = st.list;
        if (!L && !st.listErr) return loader();
        if (!L) return `<p class="mi-empty">${esc(st.listErr)}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button>`;
        const all = L.festive || []; const mine = all.filter((f) => f.source === 'ally'); const rest = all.filter((f) => f.source !== 'ally');
        return `${mine.length ? section(T('dt_n_allies'), mine, false) : ''}${rest.length ? section(T('dt_up_t'), rest, true) : ''}${!mine.length && !rest.length ? `<p class="mi-muted dt-empty">${esc(T('dt_n_empty'))}</p>` : ''}`;
    }
    function newsView() {
        const d = deck();
        if ((!st.today && !st.todayErr) || (!st.phr && !st.phrErr) || !st.feedDone || !d.ready) return `<main class="mi-main dt-main">${loader()}</main>`; // todo llega junto: nada aparece «de golpe» ni se dice «no hay» antes de saberlo
        if (!st.today) return `<main class="mi-main dt-main"><p class="mi-empty">${esc(T('dt_e_load'))}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button></main>`;
        const news = st.news || []; const upds = st.upds || []; const offers = d.mine.length + d.others.length;
        const noOffers = `${nothing(ICON.tag, T('dt_o_none'), T('dt_o_none_s'))}${discoverCard()}`;
        const body = [hoyPills(), chips()];
        if (st.cat === 'ofe') {
            if (!offers) body.push(noOffers);
            else {
                if (d.mine.length) body.push(block(T('dt_n_allies'), d.mine.map(offerRow).join('')));
                if (d.others.length) body.push(block(T('dt_o_others'), d.others.map(offerRow).join('')));
                body.push(discoverCard());
            }
        } else if (st.cat === 'not') {
            body.push(news.length ? block(T('dt_nw_t'), news.map(newsRow).join('')) : nothing(ICON.news, T('dt_nw_none'), ''));
        } else if (st.cat === 'srv') {
            body.push(upds.length ? block(T('dt_up_new'), upds.map(updRow).join('')) : nothing(ICON.star, T('dt_up_none'), ''), invite());
        } else {
            if (offers) {
                const p = offerParts(d);
                body.push(featuredRail(p.featured));
                if (p.rest.length) body.push(`<section class="dt-more-o"><div class="dt-h2"><h2>${esc(T('dt_o_more'))}</h2>${seeAll('ofe')}</div><div class="dt-strip-o">${p.rest.slice(0, 6).map(miniOffer).join('')}</div></section>`);
            } else body.push(noOffers);
            if (news.length) body.push(block(T('dt_nw_t'), news.slice(0, 2).map(newsRow).join(''), news.length > 2 ? seeAll('not') : ''));
            if (upds.length) body.push(block(T('dt_up_new'), upds.slice(0, 2).map(updRow).join(''), upds.length > 2 ? seeAll('srv') : ''));
            body.push(invite(), fold('dt-past', st.past, ICON.quote, T('dt_past'), T('dt_past_s'), pastBody), fold('dt-coming', st.coming, ICON.cal, T('dt_coming'), T('dt_coming_s'), comingBody));
        }
        return `<main class="mi-main dt-main">${body.join('')}</main>`;
    }
    // ---- las ventanas: una oferta, una noticia, un cambio de los servicios y la frase de hoy ----
    const sheet = (label, inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal dt-sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}">${inner}</div></div>`;
    const closeBtn = () => `<button type="button" class="mi-btn ghost" data-act="modal-close" data-dt-first>${esc(T('dt_close'))}</button>`;
    const shareBtn = (act, id) => `<button type="button" class="mi-btn ghost" data-act="${act}" data-id="${esc(id)}">${esc(T('dt_c_share'))}</button>`;
    const newsById = (id) => (st.news || []).find((x) => String(x.id) === String(id)) || null;
    const updById = (id) => (st.upds || []).find((x) => String(x.id) === String(id)) || null;
    function modal(m) {
        if (m.type === 'dt-offer') {
            const o = offerByKey(m.id); if (!o) return '';
            const ask = o.link ? `data-act="al-offer" data-link="${o.link}"` : `data-act="al-ask" data-ally="${o.ally}"`; // por el mismo camino de Aliados: abre la agenda del negocio con la oferta ya escogida
            return sheet(o.title, `<div class="dt-sh-biz" style="${tone(o)}"><span class="dt-pm">${o.mark}</span><b>${esc(o.biz)}</b>${exTag(o)}</div><h2>${esc(o.title)}</h2>${o.desc ? `<p class="dt-txt">${esc(o.desc)}</p>` : ''}${priceHtml(o)}`
                + `${o.service ? `<p class="mi-muted dt-sh-svc">${esc(o.service)}</p>` : ''}${o.rules.length ? `<ul class="dt-rules">${o.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}`
                + `<button type="button" class="mi-btn block" ${ask} data-svc="${o.svc}" data-offer="${o.offer}">${esc(T('dt_o_ask'))}</button><div class="row">${closeBtn()}${shareBtn('dt-offer-share', o.key)}</div>`);
        }
        if (m.type === 'dt-news') {
            const n = newsById(m.id); if (!n) return '';
            const from = n.biz ? `<div class="dt-sh-biz" style="${tone(n)}"><span class="dt-pm">${bizMark(n)}</span><b>${esc(n.biz)}</b></div>` : '';
            return sheet(n.title, `${from}<em class="dt-tag soft dt-sh-tag">${esc(T('dt_nw_tag'))}</em><h2>${esc(n.title)}</h2><p class="dt-txt">${esc(n.body)}</p><p class="mi-muted dt-sh-svc">${esc((n.biz ? [newsWhen(n.date)] : ['Umbral', newsWhen(n.date)]).join(' · '))}</p><div class="row">${closeBtn()}${shareBtn('dt-news-share', n.id)}</div>`);
        }
        if (m.type === 'dt-upd') {
            const u = updById(m.id); if (!u) return '';
            const gains = Array.isArray(u.benefits) && u.benefits.length ? `<h3 class="dt-sh-h3">${esc(T('dt_up_get'))}</h3><ul class="dt-rules">${u.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
            return sheet(u.title, `<h2>${esc(u.title)}</h2>${u.what ? `<p class="dt-txt">${esc(u.what)}</p>` : ''}${gains}<p class="mi-muted dt-sh-svc">${esc(shortDate(String(u.at || '').slice(0, 10)))}</p><div class="row">${closeBtn()}</div>`);
        }
        if (m.type === 'dt-phrase') {
            const p = phraseToday(); if (!p) return '';
            return sheet(T('dt_q_tag'), `${quoteCard(p)}<div class="row">${closeBtn()}</div>`);
        }
        return '';
    }
    const focus = () => { const sh = document.querySelector('.dt-sheet'); if (sh && !sh.contains(document.activeElement)) { const f = sh.querySelector('[data-dt-first]'); if (f) f.focus({ preventScroll: true }); } };
    // Al volver a dibujar, las destacadas se quedan en la que la persona estaba viendo
    function after() {
        const rail = document.querySelector('.dt-rail'); if (!rail || !st.slide) return;
        const at = rail.children[st.slide]; if (at) rail.scrollLeft = at.offsetLeft - rail.children[0].offsetLeft; else st.slide = 0;
    }
    document.addEventListener('scroll', (e) => {
        const rail = e.target; if (!rail || !rail.classList || !rail.classList.contains('dt-rail') || rail.children.length < 2) return;
        const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft; if (step <= 0) return;
        const i = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 4 ? rail.children.length - 1 : Math.round(rail.scrollLeft / step);
        if (i === st.slide) return;
        st.slide = i;
        rail.parentElement.querySelectorAll('.dt-dots i').forEach((x, k) => x.classList.toggle('on', k === i));
    }, true);
    // La pantalla corta «Hoy» (el destello de la barra, en cualquier pantalla): solo lo de hoy, con «‹ atrás» a donde estabas y «Ver más en Novedades»
    function todayBackLabel() { const b = st.todayBack; if (b && b.view) return T('dt_back_prev'); return T({ home: 'navHome', services: 'navServices', allies: 'navAllies', news: 'navNews', act: 'navAct', me: 'navMe' }[b && b.tab] || 'navHome'); }
    function todayView() {
        const from = backBar(todayBackLabel());
        if ((!st.today && !st.todayErr) || (!st.phr && !st.phrErr)) return `<main class="mi-main dt-main">${from}${loader()}</main>`;
        if (!st.today) return `<main class="mi-main dt-main">${from}<p class="mi-empty">${esc(T('dt_e_load'))}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button></main>`;
        return `<main class="mi-main dt-main">${from}${hoyBlock()}<button type="button" class="mi-btn block" data-act="dt-more">${esc(T('dt_more'))} ›</button></main>`;
    }
    const backLabel = () => { const cb = st.celebBack; if (cb && cb.view) return T('dt_back_prev'); const tab = cb && cb.tab; return T(tab === 'allies' ? 'navAllies' : tab === 'news' ? 'navNews' : tab === 'home' ? 'navHome' : 'navServices'); };
    function celebView() {
        const C = st.celeb;
        const from = backBar(backLabel()); // «‹ Novedades», «‹ Aliados» si se abrió desde un aliado, «‹ Volver» si venía de la pantalla de un servicio; si no, «‹ Servicios»
        if (!C || (!C.data && !C.err)) return `<main class="mi-main">${from}${loader()}</main>`;
        if (!C.data) return `<main class="mi-main">${from}<p class="mi-empty">${esc(C.err)}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button></main>`;
        const c = C.data.celebration;
        const trad = (c.traditions || []).length ? `<section class="mi-card dt-sec"><h2>${esc(T('dt_c_trad'))}</h2><div class="dt-trad">${c.traditions.map((t) => `<article class="dt-tc"><i aria-hidden="true">${ICON[t.icon] || ICON.sparkle}</i><b>${esc(t.title)}</b><span>${esc(t.text)}</span></article>`).join('')}</div></section>` : '';
        const what = c.message ? `<section class="mi-card dt-sec"><h2>${esc(T('dt_c_what'))}</h2><p class="dt-txt">${esc(c.message)}</p></section>` : '';
        const canShare = c.share !== false;
        return `<main class="mi-main dt-main">${from}${hero(c, { counter: true })}${what}${trad}
            ${canShare ? `<div class="dt-acts"><button type="button" class="mi-btn ghost block" data-act="dt-share"><i class="dt-bi" aria-hidden="true">${ICON.share}</i>${esc(T('dt_c_share'))}</button></div>` : ''}
            <p class="mi-muted dt-foot">${esc(c.source === 'ally' ? T('dt_c_foot_ally', { name: c.allyName || '' }) : T(c.source === 'sgn' ? 'dt_c_foot_sgn' : 'dt_c_foot_auto'))}</p></main>`;
    }
    const OWNED = ['celeb', 'today']; // «Ver celebración» y la pantalla corta «Hoy»

    // ---------- acciones ----------
    const go = (v) => { S.view = v; S.modal = null; render(); window.scrollTo(0, 0); };
    function openCeleb(source, ref, back) {
        st.celeb = { source, ref, data: null, err: '' }; st.celebBack = back && (back.view || (back.tab && back.tab !== 'services')) ? back : null; // de dónde vino (Novedades, un aliado o un servicio abierto), para volver ahí
        go('celeb'); loadCelebration(source, ref);
    }
    // Compartir una oferta o una noticia: solo su texto (no se manda nada de la persona)
    async function shareText(title, text) {
        try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(text); toast(T('dt_shared')); } catch { toast(text); }
    }
    // El destello de la barra: abre «Hoy» encima de donde estabas (en Novedades solo sube al principio)
    function openToday() { st.todayBack = { view: S.view, tab: S.tab }; markSeen(); go('today'); loadToday(false); loadPhrases(false); loadPromos(); }
    async function share() {
        const c = st.celeb && st.celeb.data && st.celeb.data.celebration; if (!c) return;
        const text = [c.headline, c.tagline, c.source === 'ally' ? c.allyName : ''].filter(Boolean).join(' · ');
        try { if (navigator.share) { await navigator.share({ title: c.name, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } // la persona cerró la hoja de compartir: no es un error
        try { await navigator.clipboard.writeText(text); toast(T('dt_shared')); } catch { toast(text); }
    }
    // Compartir la frase de hoy: «la frase» · SGN (no se manda nada de la persona)
    async function sharePhrase() {
        const p = phraseToday(); if (!p) return;
        const text = `«${p.text}» · ${quoteBy(p)}`;
        if (window.MiQuote) { window.MiQuote.open({ text: p.text, by: quoteBy(p), theme: p.theme, themeName: p.themeName, lang: H.lang(), onText: () => sendPhrase(text) }); return; } // como imagen, con la marca (mi-quote.js)
        await sendPhrase(text);
    }
    async function sendPhrase(text) {
        try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } // la persona cerró la hoja de compartir: no es un error
        try { await navigator.clipboard.writeText(text); toast(T('dt_shared')); } catch { toast(text); }
    }
    async function click(act, el) {
        switch (act) {
            case 'dt-cat': { // Todo · Ofertas · Noticias · Servicios: uno a la vez («Ver todas» usa lo mismo y sube al principio)
                const k = el.dataset.cat || 'all'; const top = !!el.dataset.top;
                st.cat = k; st.slide = 0; render();
                if (top) window.scrollTo(0, 0);
                { const b = document.querySelector(`.dt-cat[data-cat="${k}"]`); if (b) b.focus({ preventScroll: true }); }
                break;
            }
            case 'dt-open': { const k = el.dataset.k; if (!/^(offer|news|upd|phrase)$/.test(k || '')) break; S.modal = { type: `dt-${k}`, id: el.dataset.id || '' }; render(); break; }
            case 'dt-past': case 'dt-coming': {
                const k = act === 'dt-past' ? 'past' : 'coming'; st[k] = !st[k]; render();
                { const b = document.querySelector(`[data-act="${act}"]`); if (b) b.focus({ preventScroll: true }); }
                break;
            }
            case 'dt-offer-share': { const o = offerByKey(el.dataset.id); if (o) await shareText(o.title, [o.title, o.price, o.biz].filter(Boolean).join(' · ')); break; }
            case 'dt-news-share': { const n = newsById(el.dataset.id); if (n) await shareText(n.title, [n.title, n.body, n.biz].filter(Boolean).join('\n\n')); break; }
            case 'dt-phrase-share': await sharePhrase(); break;
            case 'dt-promo': { const A = allies(); if (A && A.openFromNews) { A.openFromNews(el.dataset.link); H.gotoTab('allies', true); window.scrollTo(0, 0); } break; } // abre al negocio en Aliados
            case 'dt-promo-all': H.gotoTab('allies'); break;
            case 'dt-disc': { const A = allies(); if (A && A.openDiscover) { A.openDiscover(el.dataset.i); H.gotoTab('allies', true); window.scrollTo(0, 0); } break; } // abre el espacio de ese negocio en Aliados
            case 'dt-back': {
                if (S.view === 'today') { const b = st.todayBack; st.todayBack = null; S.tab = b && b.tab ? b.tab : 'home'; go(b ? b.view : ''); break; }
                if (S.view !== 'celeb') break;
                const b = st.celebBack; st.celeb = null; st.celebBack = null; S.tab = b && b.tab ? b.tab : 'services'; go(b ? b.view : '');
                if (S.tab === 'news') loadList();
                break;
            }
            case 'dt-see': case 'dt-next': case 'dt-fest': openCeleb(el.dataset.source || 'auto', el.dataset.ref || '', { view: S.view, tab: S.tab }); break;
            case 'dt-phrase-open': openToday(); break; // la tarjeta «Frase del día» de Inicio: abre «Hoy»
            case 'dt-news': if (S.tab === 'news' && !S.view) window.scrollTo({ top: 0, behavior: 'smooth' }); else openToday(); break; // el destello de la barra (sale todos los días y en todas las pantallas): abre «Hoy»
            case 'dt-more': st.todayBack = null; H.gotoTab('news'); break; // «Ver más en Novedades»: la pestaña completa, siempre arriba
            case 'dt-share': await share(); break;
            case 'dt-retry':
                if (S.view === 'celeb' && st.celeb) { const C = st.celeb; C.err = ''; C.data = null; render(); loadCelebration(C.source, C.ref); }
                else { st.today = null; st.todayErr = false; st.list = null; st.listErr = ''; st.phr = null; st.phrErr = false; st.feedDone = false; render(); loadToday(true); loadPhrases(true); loadFeed(true); loadList(); loadPromos(); }
                break;
            default: break;
        }
    }
    return {
        owns: (v) => OWNED.includes(v), view: () => (S.view === 'today' ? todayView() : celebView()), title: (v) => T(v === 'today' ? 'dt_hoy' : 'dt_celeb_t'), click, newsView, modal, focus, after, ribbon, svcBanner, allyRibbon, allyBanner, topBits,
        topClass: () => (festLook() ? ' dt-fest' : ''), // dt-fest: el color de la persona + la celebración encima
        topAttrs: () => { const l = festLook(); return l ? ` style="--fb:${l.bg};--fa:${l.accent}"` : ''; },
        hasToday: () => !!currentToday(), // ¿hoy hay una celebración?
        hasNews: () => hasUnseen(), // el puntito de «Novedades» y del destello: la celebración o la frase de hoy que todavía no abres (se apaga al ver Novedades o «Hoy»)
        dotText: () => (currentToday() && phraseToday() ? T('dt_n_dot_b') : phraseToday() ? T('dt_n_dot_p') : T('dt_n_dot')),
        tabIcon: () => ICON.sparkle,
        enter: () => {
            loadToday(false); loadPhrases(false);
            if (S.tab === 'news' && !S.view) { loadFeed(false); loadList(); loadPromos(); if (hasUnseen()) { markSeen(); render(); } } // al abrir Novedades lo de hoy ya se vio: se apaga el puntito
        },
        prefetch: () => { loadToday(false); loadPhrases(false); },
        homeCard, homeItem, // «Frase del día» en la zona «Del día» de Inicio (mi-home.js la apila debajo de «Consejo del día»)
        homeLoad: (force) => { loadToday(false); return loadUp(force); }, homeRows, // «Lo próximo» de Inicio (mi-home.js): leer y entregar las fechas que vienen
        // Al cambiar de idioma los textos de las fechas y las frases se piden otra vez, pero lo que ya se tenía SE QUEDA mientras llega lo nuevo: antes se borraba y, si la persona estaba en Cuenta (o en otra pantalla
        // que no es de las vigiladas), la barra festiva perdía su frase y su destello hasta que cambiara de pestaña (Daniel, 2026-12-17: «cuando cambié de idioma se quitó lo de novedades en el encabezado»).
        langChanged: () => {
            st.todayErr = false; st.phrErr = false; st.list = null; st.feedDone = false; st.feedLang = '';
            st.todayLang = ''; st.phrLang = ''; // «fresco» solo vale en el mismo idioma: así se vuelve a pedir
            if (S.view === 'celeb' && st.celeb) { const C = st.celeb; C.data = null; loadCelebration(C.source, C.ref); }
            loadToday(true, true); loadPhrases(true);
            loadUp(true).then((changed) => { if (changed && S.tab === 'home' && !S.view && !S.modal) render(); });
            if (S.tab === 'news' && !S.view) { loadList(); loadFeed(true); }
        },
        noticeText: (n) => T(n.kind === 'started' ? 'dt_n_started' : 'dt_n_remind', { name: (H.lang() === 'en' ? n.nameEn : n.nameEs) || n.nameEs || n.nameEn || '' }), // «Hoy empieza: …» (aviso de Novedades) o «Te lo recordamos: …» (lo que ella pidió)
        when: (n) => shortDate(String(n.at || '').slice(0, 10)), // el aviso de una fecha dice el día, no una hora
        icon: () => ICON.cal,
        reset: () => { st = fresh(); },
    };
};
})();
