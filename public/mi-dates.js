// «Mi cartera» (App 2) · FECHAS ESPECIALES (Daniel, 2026-12-16, desde su maqueta «Servicios con encabezado festivo»): el encabezado de Servicios cambia de cara según el día.
//   · Un día FESTIVO de México (Posadas, Navidad, Reyes, Independencia, Día de Muertos…): la barra de arriba y un encabezado grande toman los colores y el dibujo de esa fecha, con su frase, el conteo («Noche 1 de 9 · 16 al 24 dic») y «Ver celebración».
//   · Una fecha PROPIA de la persona (aniversario, cumpleaños, meta…): «Personalizado por ti», con el estilo que ella eligió. Gana sobre la festiva del mismo día.
//   · Cualquier otro día: Servicios se ve igual que siempre (sin encabezado nuevo).
//   · Debajo, una franja «Próxima: 24 dic · Nochebuena» y «Mis fechas». «Fechas especiales»: el interruptor de las festivas automáticas, sus fechas (hasta 30) y las próximas festivas. «Nueva fecha»: título, mensaje, fecha, repetición y estilo, con vista previa.
//   · «Ver celebración»: qué se celebra, sus tradiciones, Compartir y Recordarme (un aviso en la campana cuando vuelva la fecha).
// El calendario festivo y las reglas viven en el servidor (endDatesCalendar.js / endDatesDb.js); aquí solo se dibuja. Lo que la persona escribe es SUYO: nadie más lo ve. «Hoy» es la fecha de su celular (el servidor la acepta si está a un día de la de la Ciudad de México).
//   · Fechas de un ALIADO (Pieza 4): el negocio aliado (o SGN por él) pone una fecha; la persona la ve en la tarjeta de ese aliado en «Mis aliados» y arriba de la pantalla del aliado, nunca en el encabezado de Servicios. Si el plan del aliado lo permite también sale en «Fechas especiales».
// mi-dates.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, Servicios queda como siempre).
(function () {
const TXT = {
    es: {
        dt_title: 'Fechas especiales', dt_new_t: 'Nueva fecha especial', dt_edit_t: 'Editar fecha', dt_celeb_t: 'Celebración',
        dt_kind_festive: 'Fecha festiva', dt_kind_sgn: 'Fecha especial', dt_kind_own: 'Personalizado por ti', dt_chip: '{date} · {kind}',
        dt_see: 'Ver celebración', dt_next: 'Próxima: {date} · {name}', dt_none: 'Sin fechas próximas', dt_mine: 'Mis fechas',
        dt_unit_day: 'Día', dt_unit_night: 'Noche', dt_counter: '{unit} {i} de {n} · {range}', dt_counter_s: '{unit} {i} de {n}', dt_left: 'Faltan {n}', dt_left1: 'Falta 1', dt_last_day: 'Último día', dt_last_night: 'Última noche',
        dt_today: 'Hoy', dt_tomorrow: 'Mañana', dt_in_days: 'Faltan {n} días', dt_starts: 'Empieza el {date}',
        dt_auto_t: 'Fechas festivas automáticas', dt_auto_s: 'Calendario de México y fechas especiales de la plataforma y de los servicios: Posadas, Navidad, Reyes, Independencia…',
        dt_auto_off: 'Las fechas festivas están apagadas. Tus propias fechas siguen funcionando.',
        dt_mine_t: 'Tus fechas', dt_mine_s: 'Tienen prioridad sobre las festivas.', dt_mine_count: '{n} de {max}',
        dt_mine_empty: 'Aún no tienes fechas propias. Agrega un aniversario, un cumpleaños o una meta.',
        dt_add: 'Agregar fecha', dt_full: 'Ya tienes {max} fechas. Borra una para agregar otra.', dt_up_t: 'Próximas festivas',
        dt_r_yearly: 'Cada año', dt_r_once: 'Solo una vez', dt_r_monthly: 'Cada mes',
        dt_h_yearly: 'Se repite cada año, el mismo día.', dt_h_once: 'Solo se muestra ese día.', dt_h_monthly: 'Se repite cada mes, el mismo número de día.',
        dt_f_date: 'Fecha', dt_f_repeat: 'Se repite', dt_f_title: 'Título', dt_f_title_ph: 'Aniversario de la empresa', dt_f_msg: 'Mensaje (opcional)', dt_f_msg_ph: 'Gracias al equipo por un año más.',
        dt_f_style: 'Estilo', dt_f_count: '{n} de {max}', dt_prev: 'Así se verá', dt_prev_title: 'Tu título',
        dt_s_fiesta: 'Fiesta', dt_s_celebracion: 'Celebración', dt_s_metas: 'Metas', dt_s_sobrio: 'Sobrio',
        dt_save: 'Guardar fecha', dt_saving: 'Guardando…', dt_delete: 'Eliminar fecha', dt_del_ask: '¿Eliminar «{name}»?', dt_del_sub: 'Se quita de tu lista y deja de aparecer en Servicios.', dt_del_yes: 'Sí, eliminar', dt_keep: 'No, dejarla',
        dt_saved: 'Fecha guardada', dt_deleted: 'Fecha eliminada',
        dt_c_what: '¿Qué se celebra?', dt_c_trad: 'Tradiciones', dt_c_share: 'Compartir', dt_c_remind: 'Recordarme', dt_c_remind_on: 'Te recordaremos', dt_c_remind_when: 'Te avisaremos en tu campana el {date}.',
        dt_c_remind_on_toast: 'Listo, te avisaremos en tu campana.', dt_c_remind_off_toast: 'Recordatorio quitado.', dt_c_foot_auto: 'Publicado por la plataforma · Fecha festiva automática', dt_c_foot_sgn: 'Publicado por la plataforma · Fecha especial', dt_c_foot_own: 'Tu fecha especial · Solo tú la ves',
        dt_shared: 'Copiado: ya puedes pegarlo para compartir.',
        dt_e_NAME: 'Escribe un título de hasta 60 letras, sin números de cuenta o de tarjeta.', dt_e_MESSAGE: 'El mensaje puede tener hasta 140 letras, sin números de cuenta o de tarjeta.', dt_e_STYLE: 'Elige un estilo.', dt_e_REPEAT: 'Elige cada cuánto se repite.',
        dt_e_DATE: 'Elige una fecha válida.', dt_e_LIMIT: 'Ya tienes 30 fechas propias. Borra una para agregar otra.', dt_e_NOT_FOUND: 'Esa fecha ya no existe.', dt_e_NO_DATE: 'Esa fecha ya pasó: no hay nada que recordar.', dt_e_PREF: 'No se pudo cambiar. Intenta de nuevo.',
        dt_e_load: 'No pudimos cargar tus fechas. Intenta de nuevo.', dt_e_RATE_LIMIT: 'Demasiados intentos. Espera unos minutos.',
        dt_back_prev: 'Volver', dt_bell: 'Fechas especiales', dt_n_remind: 'Te lo recordamos: {name}.', dt_back_dates: 'Fechas especiales',
        dt_c_foot_ally: 'Publicado por {name} · Fecha especial de tu aliado', dt_fest_ally: '{range} · {name}',
    },
    en: {
        dt_title: 'Special dates', dt_new_t: 'New special date', dt_edit_t: 'Edit date', dt_celeb_t: 'Celebration',
        dt_kind_festive: 'Holiday', dt_kind_sgn: 'Special date', dt_kind_own: 'Made by you', dt_chip: '{date} · {kind}',
        dt_see: 'See the celebration', dt_next: 'Next: {date} · {name}', dt_none: 'No upcoming dates', dt_mine: 'My dates',
        dt_unit_day: 'Day', dt_unit_night: 'Night', dt_counter: '{unit} {i} of {n} · {range}', dt_counter_s: '{unit} {i} of {n}', dt_left: '{n} to go', dt_left1: '1 to go', dt_last_day: 'Last day', dt_last_night: 'Last night',
        dt_today: 'Today', dt_tomorrow: 'Tomorrow', dt_in_days: '{n} days to go', dt_starts: 'Starts {date}',
        dt_auto_t: 'Automatic holidays', dt_auto_s: 'Mexico’s calendar and the special dates of the platform and its services: Las Posadas, Christmas, Three Kings, Independence…',
        dt_auto_off: 'Holidays are off. Your own dates keep working.',
        dt_mine_t: 'Your dates', dt_mine_s: 'They take priority over holidays.', dt_mine_count: '{n} of {max}',
        dt_mine_empty: 'You have no dates of your own yet. Add an anniversary, a birthday or a goal.',
        dt_add: 'Add a date', dt_full: 'You already have {max} dates. Delete one to add another.', dt_up_t: 'Upcoming holidays',
        dt_r_yearly: 'Every year', dt_r_once: 'Only once', dt_r_monthly: 'Every month',
        dt_h_yearly: 'Repeats every year, on the same day.', dt_h_once: 'Only shown on that day.', dt_h_monthly: 'Repeats every month, on the same day number.',
        dt_f_date: 'Date', dt_f_repeat: 'Repeats', dt_f_title: 'Title', dt_f_title_ph: 'Company anniversary', dt_f_msg: 'Message (optional)', dt_f_msg_ph: 'Thanks to the team for another year.',
        dt_f_style: 'Style', dt_f_count: '{n} of {max}', dt_prev: 'How it will look', dt_prev_title: 'Your title',
        dt_s_fiesta: 'Party', dt_s_celebracion: 'Celebration', dt_s_metas: 'Goals', dt_s_sobrio: 'Plain',
        dt_save: 'Save date', dt_saving: 'Saving…', dt_delete: 'Delete date', dt_del_ask: 'Delete “{name}”?', dt_del_sub: 'It leaves your list and stops showing in Services.', dt_del_yes: 'Yes, delete', dt_keep: 'No, keep it',
        dt_saved: 'Date saved', dt_deleted: 'Date deleted',
        dt_c_what: 'What is celebrated?', dt_c_trad: 'Traditions', dt_c_share: 'Share', dt_c_remind: 'Remind me', dt_c_remind_on: 'We will remind you', dt_c_remind_when: 'We will notify you in your bell on {date}.',
        dt_c_remind_on_toast: 'Done, we will notify you in your bell.', dt_c_remind_off_toast: 'Reminder removed.', dt_c_foot_auto: 'Published by the platform · Automatic holiday', dt_c_foot_sgn: 'Published by the platform · Special date', dt_c_foot_own: 'Your special date · Only you see it',
        dt_shared: 'Copied: you can paste it to share.',
        dt_e_NAME: 'Write a title of up to 60 letters, without account or card numbers.', dt_e_MESSAGE: 'The message can have up to 140 letters, without account or card numbers.', dt_e_STYLE: 'Choose a style.', dt_e_REPEAT: 'Choose how often it repeats.',
        dt_e_DATE: 'Choose a valid date.', dt_e_LIMIT: 'You already have 30 dates of your own. Delete one to add another.', dt_e_NOT_FOUND: 'That date no longer exists.', dt_e_NO_DATE: 'That date has passed: there is nothing to remind.', dt_e_PREF: 'It could not be changed. Try again.',
        dt_e_load: 'We could not load your dates. Try again.', dt_e_RATE_LIMIT: 'Too many attempts. Wait a few minutes.',
        dt_back_prev: 'Back', dt_bell: 'Special dates', dt_n_remind: 'Your reminder: {name}.', dt_back_dates: 'Special dates',
        dt_c_foot_ally: 'Published by {name} · Special date from your ally', dt_fest_ally: '{range} · {name}',
    },
};
const HEX = /^#[0-9a-fA-F]{6}$/;
const ST_OK = ['fiesta', 'celebracion', 'metas', 'sobrio'];
const MAX_NAME = 60; const MAX_MSG = 140; const MAX_OWN = 30;
const svg = (inner, sw) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
    chev: svg('<path d="M9 5l7 7-7 7"/>', 2.4),
    share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    bell: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.6),
    trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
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
    sparkle: svg('<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>'),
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
    const fresh = () => ({ today: null, todayAt: 0, todayDay: '', todayLang: '', todayErr: false, loading: false, list: null, listErr: '', celeb: null, edit: null, from: '', saving: false });
    let st = fresh();

    // ---------- fechas (todo en «AAAA-MM-DD»; se calcula con el calendario del celular, sin zonas horarias) ----------
    const pad = (n) => String(n).padStart(2, '0');
    const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const parts = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null; };
    const utc = (s) => { const p = parts(s); return p ? Date.UTC(p.y, p.m - 1, p.d) : NaN; };
    const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
    const fmt = (s, opts) => { const t = utc(s); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { ...opts, timeZone: 'UTC' }); };
    const shortDate = (s) => fmt(s, { day: 'numeric', month: 'short' });
    const longDate = (s) => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
    const rangeText = (a, b) => {
        const p = parts(a); const q = parts(b);
        if (!p || !q || a === b) return shortDate(a);
        if (p.y === q.y && p.m === q.m) { const mon = fmt(a, { month: 'short' }); return H.lang() === 'en' ? `${mon} ${p.d}–${q.d}` : `${p.d} al ${q.d} ${mon}`; }
        return H.lang() === 'en' ? `${shortDate(a)} – ${shortDate(b)}` : `${shortDate(a)} al ${shortDate(b)}`;
    };
    const qs = () => `d=${localDate()}&lang=${H.lang()}`;
    const kindOf = (c) => (c.source === 'own' ? T('dt_kind_own') : c.source === 'ally' ? c.allyName || T('dt_kind_sgn') : c.source === 'sgn' ? T('dt_kind_sgn') : T('dt_kind_festive'));
    const look = (c) => (c && HEX.test(c.bg || '') && HEX.test(c.accent || '') ? { bg: c.bg, accent: c.accent } : null);
    const codeText = (e) => (e && e.code === 'OFFLINE' ? T('offline') : e && TXT.es[`dt_e_${e.code}`] ? T(`dt_e_${e.code}`) : T('dt_e_PREF'));
    const unitOf = (c) => T(c.unit === 'night' ? 'dt_unit_night' : 'dt_unit_day');
    // la línea de abajo del encabezado de Servicios: el conteo si dura varios días; si no, la frase de la fecha
    const subtitle = (c) => (c.active && c.days > 1 && c.counter !== false ? T('dt_counter', { unit: unitOf(c), i: c.dayIndex, n: c.days, range: rangeText(c.startDate, c.endDate) }) : (c.tagline || ''));
    // la línea de abajo del título de «Ver celebración»: dónde va, cuánto falta y hasta cuándo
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

    // ---------- red ----------
    const stamp = (out) => { if (out && out.today) { st.today = out.today; st.todayAt = Date.now(); st.todayDay = localDate(); st.todayLang = H.lang(); st.todayErr = false; } };
    async function loadToday(force) {
        const fresher = st.today && st.todayDay === localDate() && st.todayLang === H.lang() && Date.now() - st.todayAt < 10 * 60 * 1000;
        const calm = st.todayErr && Date.now() - st.todayAt < 60 * 1000; // si falló, no se insiste cada vez que se dibuja
        if (st.loading || (!force && (fresher || calm))) return;
        st.loading = true;
        try { const out = await api('GET', `/dates/today?${qs()}`); st.today = out; st.todayAt = Date.now(); st.todayDay = localDate(); st.todayLang = H.lang(); st.todayErr = false; } catch (e) { if (fail(e, true)) { st.loading = false; return; } st.todayErr = true; st.todayAt = Date.now(); }
        st.loading = false;
        if ((S.tab === 'services' || S.tab === 'allies') && !S.view && !S.modal) render();
    }
    async function loadList() {
        st.listErr = '';
        try { const out = await api('GET', `/dates?${qs()}`); st.list = out; } catch (e) { if (fail(e, true)) return; st.listErr = e && e.code === 'OFFLINE' ? T('offline') : T('dt_e_load'); }
        if (S.view === 'dates') render();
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
    const artOf = (c) => { const f = ART[c.art] || ART.liso; return `<svg class="dt-art" viewBox="0 0 180 100" aria-hidden="true" focusable="false">${f()}</svg>`; };
    function hero(c, opts) {
        const l = look(c); if (!l) return '';
        const sub = opts.counter ? counterLine(c) : subtitle(c);
        const showBtn = !opts.counter && (c.source === 'auto' || c.source === 'sgn' || c.source === 'ally');
        return `<section class="dt-hero${opts.counter ? ' dt-big' : ''}${opts.svc ? ' dt-svc' : ''}" style="--fb:${l.bg};--fa:${l.accent}" aria-label="${esc(c.headline)}">${artOf(c)}
            <div class="dt-hd"><span class="dt-chip">${esc(T('dt_chip', { date: shortDate(c.active || !c.startDate ? (st.today && st.today.today) || localDate() : c.startDate), kind: c.serviceName || kindOf(c) }))}</span><h2 class="dt-h">${esc(c.headline)}</h2></div>
            ${sub ? `<p class="dt-sub">${esc(sub)}</p>` : ''}${showBtn ? `<button type="button" class="dt-see" data-act="dt-see" data-source="${esc(c.source)}" data-ref="${esc(c.key)}">${esc((c.source === 'sgn' || c.source === 'ally') && c.button ? c.button : T('dt_see'))}<i aria-hidden="true">${ICON.chev}</i></button>` : ''}</section>`;
    }
    const topLook = () => {
        if (S.view === 'celeb') return st.celeb && st.celeb.data ? look(st.celeb.data.celebration) : null;
        if (S.view || S.tab !== 'services') return null;
        return st.today && st.today.current ? look(st.today.current) : null;
    };
    // El encabezado grande de Servicios: solo en día festivo o con una fecha propia; un día normal, nada (Servicios igual que siempre)
    const banner = () => (!S.view && S.tab === 'services' && st.today && st.today.current ? hero(st.today.current, { counter: false }) : '');
    // La franja «Próxima: … | Mis fechas» (sale siempre en Servicios cuando ya se sabe qué día es)
    function strip() {
        if (!st.today && !st.todayErr) return '';
        const n = st.today && st.today.next;
        const nextBtn = n ? `<button type="button" class="dt-next" data-act="dt-next" data-source="${esc(n.source)}" data-ref="${esc(n.source === 'own' ? n.id : n.key)}"><i aria-hidden="true">${ICON.cal}</i><span>${esc(T('dt_next', { date: shortDate(n.date), name: n.name }))}</span></button>` : `<span class="dt-next none"><i aria-hidden="true">${ICON.cal}</i><span>${esc(T('dt_none'))}</span></span>`;
        return `<div class="dt-strip">${nextBtn}<button type="button" class="mi-btn ghost small" data-act="dt-open">${esc(T('dt_mine'))}</button></div>`;
    }
    // ---------- fechas de UN servicio (Pieza 3): la tira en su tarjeta de «Servicios» y el letrero al abrirlo ----------
    // Solo las de HOY: el servidor ya las filtró por idioma y por el interruptor «Fechas festivas automáticas»; si la hoja de «hoy» es de otro día, no se enseña nada viejo.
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
    const swatch = (style) => { const o = { fiesta: ['#0647C4', '#F72585'], celebracion: ['#8A1C4A', '#FFC300'], metas: ['#B35000', '#FFE08A'], sobrio: ['#1F2937', '#9CA3AF'] }[style] || ['#1F2937', '#9CA3AF']; return `<span class="dt-sw" style="--fb:${o[0]};--fa:${o[1]}" aria-hidden="true"></span>`; };
    const rowOwn = (r) => `<button type="button" class="dt-row" data-act="dt-edit" data-id="${r.id}">${swatch(r.style)}<span class="dt-rt"><b>${esc(r.name)}</b><small>${esc(shortDate(r.next || r.date))} · ${esc(T(`dt_r_${r.repeat}`))}</small></span>${r.next && st.list && r.next === st.list.today ? `<em class="dt-tag">${esc(T('dt_today'))}</em>` : ''}<i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    const rowFest = (f) => `<button type="button" class="dt-row" data-act="dt-fest" data-source="${esc(f.source || 'auto')}" data-ref="${esc(f.key)}"><span class="dt-sw dt-sw-c" aria-hidden="true">${ICON.cal}</span><span class="dt-rt"><b>${esc(f.name)}</b><small>${esc(f.allyName ? T('dt_fest_ally', { range: rangeText(f.start, f.end), name: f.allyName }) : rangeText(f.start, f.end))}</small></span>${f.today ? `<em class="dt-tag">${esc(T('dt_today'))}</em>` : f.tomorrow ? `<em class="dt-tag soft">${esc(T('dt_tomorrow'))}</em>` : ''}<i class="dt-chv" aria-hidden="true">${ICON.chev}</i></button>`;
    function datesView() {
        const back = backBar(T('navServices'));
        const L = st.list;
        if (!L && !st.listErr) return `<main class="mi-main">${back}${loader()}</main>`;
        if (!L) return `<main class="mi-main">${back}<p class="mi-empty">${esc(st.listErr)}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button></main>`;
        const max = (L.limits && L.limits.max) || MAX_OWN;
        const own = L.own || []; const full = own.length >= max;
        const festive = L.festiveOn ? `<section class="mi-card dt-sec"><h2>${esc(T('dt_up_t'))}</h2><div class="dt-list">${(L.festive || []).map(rowFest).join('')}</div></section>` : `<p class="mi-note">${esc(T('dt_auto_off'))}</p>`;
        return `<main class="mi-main dt-main">${back}
            <section class="mi-card"><label class="mi-switch"><span><strong>${esc(T('dt_auto_t'))}</strong><br><span class="mi-muted">${esc(T('dt_auto_s'))}</span></span><input type="checkbox" data-act="dt-festive" ${L.festiveOn ? 'checked' : ''}${st.saving ? ' disabled' : ''}></label></section>
            <section class="mi-card dt-sec"><div class="mi-card-title"><h2>${esc(T('dt_mine_t'))}</h2><span class="mi-muted">${esc(T('dt_mine_count', { n: own.length, max }))}</span></div><p class="mi-muted" style="margin:0">${esc(T('dt_mine_s'))}</p>
                ${own.length ? `<div class="dt-list">${own.map(rowOwn).join('')}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('dt_mine_empty'))}</p>`}
                ${full ? `<p class="mi-note">${esc(T('dt_full', { max }))}</p>` : `<button type="button" class="dt-add" data-act="dt-add"><i aria-hidden="true">${ICON.plus}</i>${esc(T('dt_add'))}</button>`}</section>
            ${festive}</main>`;
    }
    function previewHtml(e) {
        const o = { fiesta: ['#0647C4', '#F72585', 'papel'], celebracion: ['#8A1C4A', '#FFC300', 'confetti'], metas: ['#B35000', '#FFE08A', 'rayos'], sobrio: ['#1F2937', '#9CA3AF', 'liso'] }[e.style] || ['#1F2937', '#9CA3AF', 'liso'];
        return `<section class="dt-hero dt-prev" id="dt-prev" style="--fb:${o[0]};--fa:${o[1]}" aria-label="${esc(T('dt_prev'))}"><svg class="dt-art" viewBox="0 0 180 100" aria-hidden="true" focusable="false">${ART[o[2]]()}</svg>
            <div class="dt-hd"><span class="dt-chip">${esc(T('dt_chip', { date: shortDate(e.date) || shortDate(localDate()), kind: T('dt_kind_own') }))}</span><h2 class="dt-h" id="dt-prev-h">${esc(e.name.trim() || T('dt_prev_title'))}</h2></div><p class="dt-sub" id="dt-prev-s"${e.message.trim() ? '' : ' hidden'}>${esc(e.message.trim())}</p></section>`;
    }
    function editView() {
        const e = st.edit; if (!e) return `<main class="mi-main">${backBar(T('dt_back_dates'))}</main>`;
        const styles = ST_OK.map((s) => `<button type="button" class="dt-st" id="dt-st-${s}" data-act="dt-style" data-style="${s}" aria-pressed="${e.style === s ? 'true' : 'false'}">${swatch(s)}<span>${esc(T(`dt_s_${s}`))}</span></button>`).join('');
        const rep = ['yearly', 'once', 'monthly'].map((r) => `<option value="${r}"${e.repeat === r ? ' selected' : ''}>${esc(T(`dt_r_${r}`))}</option>`).join('');
        return `<main class="mi-main dt-main">${backBar(T('dt_back_dates'))}${previewHtml(e)}
            <form class="mi-card dt-form" id="dt-form" novalidate>
                <div class="mi-field"><label for="dt-date">${esc(T('dt_f_date'))}</label><input id="dt-date" type="date" value="${esc(e.date)}" required></div>
                <div class="mi-field"><label for="dt-repeat">${esc(T('dt_f_repeat'))}</label><select id="dt-repeat" aria-describedby="dt-rep-h">${rep}</select><span class="mi-muted" id="dt-rep-h">${esc(T(`dt_h_${e.repeat}`))}</span></div>
                <div class="mi-field"><label for="dt-name">${esc(T('dt_f_title'))}</label><input id="dt-name" type="text" maxlength="${MAX_NAME}" value="${esc(e.name)}" placeholder="${esc(T('dt_f_title_ph'))}" autocomplete="off" required><span class="mi-muted dt-cnt" id="dt-name-n">${esc(T('dt_f_count', { n: Array.from(e.name).length, max: MAX_NAME }))}</span></div>
                <div class="mi-field"><label for="dt-msg">${esc(T('dt_f_msg'))}</label><textarea id="dt-msg" maxlength="${MAX_MSG}" rows="3" placeholder="${esc(T('dt_f_msg_ph'))}">${esc(e.message)}</textarea><span class="mi-muted dt-cnt" id="dt-msg-n">${esc(T('dt_f_count', { n: Array.from(e.message).length, max: MAX_MSG }))}</span></div>
                <div class="mi-field"><span class="mi-label" id="dt-st-l">${esc(T('dt_f_style'))}</span><div class="dt-styles" role="group" aria-labelledby="dt-st-l">${styles}</div></div>
                <p class="mi-err" id="dt-err" role="alert"${e.err ? '' : ' hidden'}>${esc(e.err)}</p>
                <button type="submit" class="mi-btn block" id="dt-save" data-act="dt-save"${e.busy ? ' disabled' : ''}>${esc(T(e.busy ? 'dt_saving' : 'dt_save'))}</button>
                ${e.id ? `<button type="button" class="mi-btn danger block" data-act="dt-del-ask"><span class="dt-ti" aria-hidden="true">${ICON.trash}</span>${esc(T('dt_delete'))}</button>` : ''}</form></main>`;
    }
    function celebView() {
        const C = st.celeb; const cb = st.celebBack; // «‹ Aliados» si se abrió desde la tarjeta o la pantalla de un aliado; «‹ Volver» si venía de una pantalla de un servicio; si no, «‹ Servicios»
        const from = st.from === 'dates' ? backBar(T('dt_back_dates')) : backBar(T(cb && cb.view ? 'dt_back_prev' : cb && cb.tab === 'allies' ? 'navAllies' : 'navServices'));
        if (!C || (!C.data && !C.err)) return `<main class="mi-main">${from}${loader()}</main>`;
        if (!C.data) return `<main class="mi-main">${from}<p class="mi-empty">${esc(C.err)}</p><button type="button" class="mi-btn block" data-act="dt-retry">${esc(T('retry'))}</button></main>`;
        const c = C.data.celebration; const r = C.data.remind;
        const trad = (c.traditions || []).length ? `<section class="mi-card dt-sec"><h2>${esc(T('dt_c_trad'))}</h2><div class="dt-trad">${c.traditions.map((t) => `<article class="dt-tc"><i aria-hidden="true">${ICON[t.icon] || ICON.sparkle}</i><b>${esc(t.title)}</b><span>${esc(t.text)}</span></article>`).join('')}</div></section>` : '';
        const what = c.message ? `<section class="mi-card dt-sec"><h2>${esc(T('dt_c_what'))}</h2><p class="dt-txt">${esc(c.message)}</p></section>` : '';
        const remindOn = !!(r && r.on);
        const canShare = c.share !== false;
        const remind = r && canShare ? `<button type="button" class="mi-btn${remindOn ? '' : ' ghost'} block" data-act="dt-remind" aria-pressed="${remindOn ? 'true' : 'false'}"${C.busy ? ' disabled' : ''}><i class="dt-bi" aria-hidden="true">${remindOn ? ICON.check : ICON.bell}</i>${esc(T(remindOn ? 'dt_c_remind_on' : 'dt_c_remind'))}</button>` : '';
        return `<main class="mi-main dt-main">${from}${hero(c, { counter: true })}${what}${trad}
            ${canShare ? `<div class="dt-acts"><button type="button" class="mi-btn ghost block" data-act="dt-share"><i class="dt-bi" aria-hidden="true">${ICON.share}</i>${esc(T('dt_c_share'))}</button>${remind}</div>` : ''}
            ${canShare && remindOn && r.date ? `<p class="mi-note" role="status">${esc(T('dt_c_remind_when', { date: longDate(r.date) }))}</p>` : ''}
            <p class="mi-muted dt-foot">${esc(c.source === 'ally' ? T('dt_c_foot_ally', { name: c.allyName || '' }) : T(c.source === 'own' ? 'dt_c_foot_own' : c.source === 'sgn' ? 'dt_c_foot_sgn' : 'dt_c_foot_auto'))}</p></main>`;
    }
    const OWNED = ['dates', 'date-edit', 'celeb'];
    const view = () => (S.view === 'dates' ? datesView() : S.view === 'date-edit' ? editView() : celebView());
    const title = (v) => T(v === 'dates' ? 'dt_title' : v === 'date-edit' ? (st.edit && st.edit.id ? 'dt_edit_t' : 'dt_new_t') : 'dt_celeb_t');
    function modal(m) {
        if (m.type !== 'dt-del') return '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-labelledby="dt-del-t"><h2 id="dt-del-t">${esc(T('dt_del_ask', { name: m.name }))}</h2><p class="mi-muted" style="margin:0">${esc(T('dt_del_sub'))}</p><div class="row"><button type="button" class="mi-btn ghost" id="dt-del-keep" data-act="dt-del-keep">${esc(T('dt_keep'))}</button><button type="button" class="mi-btn danger" data-act="dt-del-yes">${esc(T('dt_del_yes'))}</button></div></div></div>`;
    }

    // ---------- acciones ----------
    const go = (v) => { S.view = v; S.modal = null; render(); window.scrollTo(0, 0); };
    async function openDates() { st.list = st.list || null; go('dates'); await loadList(); }
    function openEdit(id) {
        const row = id ? ((st.list && st.list.own) || []).find((r) => String(r.id) === String(id)) : null;
        if (id && !row) { toast(T('dt_e_NOT_FOUND')); return; }
        st.edit = row ? { id: row.id, name: row.name, message: row.message || '', style: row.style, repeat: row.repeat, date: row.date, busy: false, err: '' } : { id: null, name: '', message: '', style: 'celebracion', repeat: 'yearly', date: (st.today && st.today.today) || localDate(), busy: false, err: '' };
        go('date-edit');
    }
    function openCeleb(source, ref, from, back) {
        st.celeb = { source, ref, data: null, err: '', busy: false }; st.from = from || ''; st.celebBack = back && (back.view || (back.tab && back.tab !== 'services')) ? back : null; // de dónde vino (un servicio abierto), para volver ahí
        go('celeb'); loadCelebration(source, ref);
    }
    async function save() {
        const e = st.edit; if (!e || e.busy) return;
        const body = { name: e.name.trim(), message: e.message.trim(), style: e.style, repeat: e.repeat, date: e.date };
        const bad = !body.name ? 'NAME' : !parts(body.date) ? 'DATE' : '';
        if (bad) { e.err = T(`dt_e_${bad}`); render(); const f = document.getElementById(bad === 'NAME' ? 'dt-name' : 'dt-date'); if (f) f.focus(); return; }
        e.busy = true; e.err = ''; render();
        try {
            const out = e.id ? await api('PUT', `/dates/${e.id}?${qs()}`, body) : await api('POST', `/dates?${qs()}`, body);
            st.list = out.list; stamp(out); st.edit = null; toast(T('dt_saved')); go('dates');
        } catch (err) { if (fail(err, true)) return; e.busy = false; e.err = codeText(err); render(); }
    }
    async function remove() {
        const e = st.edit; if (!e || !e.id) return;
        try {
            const out = await api('DELETE', `/dates/${e.id}?${qs()}`);
            st.list = out.list; stamp(out); st.edit = null; toast(T('dt_deleted')); go('dates');
        } catch (err) { if (fail(err, true)) return; S.modal = null; e.err = codeText(err); render(); }
    }
    async function setFestive(on) {
        if (st.saving) return; st.saving = true; render();
        try { const out = await api('PUT', `/dates/prefs?${qs()}`, { festiveOn: !!on }); st.list = out.list; stamp(out); } catch (err) { if (!fail(err, true)) toast(codeText(err)); }
        st.saving = false; if (S.view === 'dates') render();
    }
    async function setRemind() {
        const C = st.celeb; if (!C || !C.data || !C.data.remind || C.busy) return;
        const on = !C.data.remind.on; C.busy = true; render();
        try {
            const out = await api('PUT', `/dates/remind?d=${localDate()}`, { source: C.source, ref: String(C.ref), on });
            if (st.celeb === C) { C.data.remind = out.remind; toast(T(on ? 'dt_c_remind_on_toast' : 'dt_c_remind_off_toast')); }
        } catch (err) { if (!fail(err, true)) toast(codeText(err)); }
        if (st.celeb === C) { C.busy = false; if (S.view === 'celeb') render(); }
    }
    async function share() {
        const c = st.celeb && st.celeb.data && st.celeb.data.celebration; if (!c) return;
        const text = [c.headline, c.tagline, c.source === 'ally' ? c.allyName : ''].filter(Boolean).join(' · ');
        try { if (navigator.share) { await navigator.share({ title: c.name, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } // la persona cerró la hoja de compartir: no es un error
        try { await navigator.clipboard.writeText(text); toast(T('dt_shared')); } catch { toast(text); }
    }
    async function click(act, el) {
        switch (act) {
            case 'dt-open': await openDates(); break;
            case 'dt-back': {
                if (S.view === 'date-edit') { st.edit = null; go('dates'); break; }
                if (S.view === 'celeb') { st.celeb = null; if (st.from === 'dates') { go('dates'); loadList(); } else { const b = st.celebBack; st.celebBack = null; S.tab = b && b.tab ? b.tab : 'services'; go(b ? b.view : ''); } break; }
                S.tab = 'services'; go(''); loadToday(false); break;
            }
            case 'dt-see': openCeleb(el.dataset.source || 'auto', el.dataset.ref || '', '', { view: S.view, tab: S.tab }); break;
            case 'dt-next': openCeleb(el.dataset.source || 'auto', el.dataset.ref || '', ''); break;
            case 'dt-fest': openCeleb(el.dataset.source || 'auto', el.dataset.ref || '', 'dates'); break;
            case 'dt-add': openEdit(null); break;
            case 'dt-edit': openEdit(el.dataset.id); break;
            case 'dt-style': if (st.edit) { st.edit.style = ST_OK.includes(el.dataset.style) ? el.dataset.style : st.edit.style; render(); const b = document.getElementById(`dt-st-${st.edit.style}`); if (b) b.focus(); } break;
            case 'dt-save': break; // se envía con el formulario (también con «Intro» desde el teclado)
            case 'dt-del-ask': if (st.edit && st.edit.id) { S.modal = { type: 'dt-del', name: st.edit.name }; render(); } break;
            case 'dt-del-keep': S.modal = null; render(); break;
            case 'dt-del-yes': await remove(); break;
            case 'dt-festive': break; // el interruptor guarda al cambiar
            case 'dt-remind': await setRemind(); break;
            case 'dt-share': await share(); break;
            case 'dt-retry': if (S.view === 'celeb' && st.celeb) { const C = st.celeb; C.err = ''; C.data = null; render(); loadCelebration(C.source, C.ref); } else { st.list = null; st.listErr = ''; render(); loadList(); } break;
            default: break;
        }
    }
    // Mientras se escribe NO se vuelve a dibujar la pantalla (se perdería el foco): solo se pone al día la vista previa y el contador
    function input(event) {
        const t = event.target; const e = st.edit;
        if (!e || !t || !t.id) return false;
        if (t.id === 'dt-name') { e.name = t.value; const h = document.getElementById('dt-prev-h'); if (h) h.textContent = e.name.trim() || T('dt_prev_title'); const n = document.getElementById('dt-name-n'); if (n) n.textContent = T('dt_f_count', { n: Array.from(e.name).length, max: MAX_NAME }); return true; }
        if (t.id === 'dt-msg') { e.message = t.value; const s = document.getElementById('dt-prev-s'); if (s) { s.textContent = e.message.trim(); s.hidden = !e.message.trim(); } const n = document.getElementById('dt-msg-n'); if (n) n.textContent = T('dt_f_count', { n: Array.from(e.message).length, max: MAX_MSG }); return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t) return false;
        if (t.dataset && t.dataset.act === 'dt-festive') { setFestive(t.checked); return true; }
        const e = st.edit; if (!e || !t.id) return false;
        if (t.id === 'dt-date') { e.date = t.value; const c = document.querySelector('#dt-prev .dt-chip'); if (c) c.textContent = T('dt_chip', { date: shortDate(e.date) || shortDate(localDate()), kind: T('dt_kind_own') }); return true; }
        if (t.id === 'dt-repeat') { e.repeat = ['yearly', 'once', 'monthly'].includes(t.value) ? t.value : 'yearly'; const h = document.getElementById('dt-rep-h'); if (h) h.textContent = T(`dt_h_${e.repeat}`); return true; }
        return false;
    }
    function submit(form) { // el formulario de «Nueva/Editar fecha» (mi-app.js ya frenó el envío normal del navegador)
        if (!form || form.id !== 'dt-form') return false;
        save(); return true;
    }
    return {
        owns: (v) => OWNED.includes(v), view, title, modal, click, input, change, submit, banner, strip, ribbon, svcBanner, allyRibbon, allyBanner,
        topClass: () => (topLook() ? ' dt-top' : ''),
        topAttrs: () => { const l = topLook(); return l ? ` style="--fb:${l.bg};--fa:${l.accent}"` : ''; },
        enter: () => { loadToday(false); },
        prefetch: () => { loadToday(false); },
        focus: () => { const b = document.getElementById('dt-del-keep'); if (b) b.focus(); },
        langChanged: () => { st.today = null; st.todayErr = false; st.list = null; if (S.view === 'celeb' && st.celeb) { const C = st.celeb; C.data = null; loadCelebration(C.source, C.ref); } if (S.view === 'dates') loadList(); if ((S.tab === 'services' || S.tab === 'allies') && !S.view) loadToday(true); },
        noticeText: (n) => T('dt_n_remind', { name: (H.lang() === 'en' ? n.nameEn : n.nameEs) || n.nameEs || n.nameEn || '' }),
        when: (n) => shortDate(String(n.at || '').slice(0, 10)), // el aviso de una fecha dice el día, no una hora
        icon: () => ICON.cal,
        reset: () => { st = fresh(); },
    };
};
})();
