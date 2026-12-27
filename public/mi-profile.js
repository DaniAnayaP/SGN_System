// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · MI PERFIL (Perfil único, Daniel 2026-12-20), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define `window.MiProfile`; mi-app.js
// lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado). Si el archivo no cargó, Cuenta › «Editar perfil» sigue como siempre (foto, nombre, apodo y saludo).
//   · Cuenta › «Mi perfil» es UNA lista de partes con «n de m partes»: Foto y nombre · Sobre mí · Perfil de inversionista · Mi RFC · Mis RFC · Celular verificado. Cada parte dice «Lo usa: …» y si está Lista o Falta.
//   · El perfil de inversionista y los RFC («Mi RFC» = el propio, persona física, uno solo; «Mis RFC» = los demás: empresa, familiar…) se llenan SOLO aquí (Daniel: «solo en mi perfil»): Inversiones y Facturas, si falta algo, mandan a Mi perfil y, al terminar, regresan. Sus datos y rutas
//     NO cambian (mi-opp.js y mi-inv.js los siguen leyendo y guardando igual; aquí solo se reubica su pantalla). El celular verificado se queda en Cuenta › Seguridad: aquí solo se ve si está listo.
//   · «Sobre mí» (nuevo): fecha de nacimiento, etapa de vida, ocupación, ciudad y estado y gustos, TODO opcional y solo de la persona (ningún negocio lo ve), para un sistema de recomendaciones que TODAVÍA NO EXISTE:
//     hoy solo se captura. El interruptor «Usar mi perfil para recomendarme cosas» viene APAGADO. Se descarga y se borra desde Cuenta › Almacenamiento y datos, y se borra con la cuenta.
//   · DATOS SENSIBLES: a propósito NO se pide nada de salud, religión, política, orientación sexual, origen étnico o racial, ni ingresos exactos (la pantalla avisa que no se escriban en «Ocupación»).
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Las rutas están en endPersonAboutRoutes.js (/api/public/mi/about*).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        pf_title: 'Mi perfil', pf_sub: 'Se llena una sola vez. Todos tus servicios leen de aquí y no te lo vuelven a pedir.',
        pf_progress: 'Tu perfil: {n} de {m} partes', pf_ok: 'Listo', pf_miss: 'Falta', pf_load: '…', pf_uses: 'Lo usa: {x}',
        pf_use_all: 'todos los servicios', pf_h_main: 'Perfil principal', pf_places: 'Mis lugares', pf_places_sum: 'Tu casa, tu trabajo, tu taller…', pf_use_places: 'Checador', m_pf_places: 'Tus lugares frecuentes: se guardan una sola vez, aquí.', m_pf_places_e: 'Hoy los usa el Checador para saber si checaste dentro o fuera.', pf_h_svc: 'Perfil de cada servicio', pf_back_acct: 'Cuenta', pf_svc_fac: 'Mi RFC y los de otros', pf_use_about: 'Consejos', pf_use_invest: 'Inversiones', pf_use_ents: 'Facturas', pf_use_phone: 'Préstamos y recuperar tu PIN',
        pf_chk: 'Checador', pf_chk_sum: 'Jornada, empleos y grupos',
        pf_fin: 'Finanzas personales', pf_fin_sum: 'Presupuesto, metas y deudas',
        pf_basic: 'Foto y nombre', pf_basic_none: 'Tu nombre, tu foto y cómo te saluda la app',
        pf_about: 'Sobre mí', pf_about_none: 'Cuéntanos de ti (todo es opcional)',
        pf_invest: 'Perfil de inversionista', pf_invest_none: 'Tres preguntas; solo tú ves tus respuestas',
        pf_ents: 'Mis RFC', pf_ents_none: 'Aún no registras ninguno', pf_ents_sum: '{n} de {max} activos', pf_ents_sum_one: '{n} activo',
        pf_rfc: 'Mi RFC', pf_rfc_none: 'Aún no lo registras', pf_opt: 'Opcional',
        pf_phone: 'Celular verificado', pf_phone_yes: 'Tu celular está verificado', pf_phone_no: 'Verifica tu celular con un código',
        pf_priv: 'Solo tú ves tus respuestas. Los negocios siguen viendo únicamente tu nombre real y tu celular.',
        pf_back: 'Mi perfil', pf_back_inv: 'Facturas', pf_back_opp: 'Inversiones', pf_back_tips: 'Consejos', pf_load_err: 'No pudimos cargar esta parte de tu perfil. Intenta de nuevo.',
        pf_invest_used: 'Inversiones lo usa para mostrarte solo ofertas que van contigo. Si muestras interés en una oferta, quien la publica ve tu nombre, tu celular, el monto y el resultado de tu perfil; nada más.',
        pf_a_intro: 'Todo es opcional y solo tú lo ves: ningún negocio lo ve. Sirve para que, más adelante, lo que te sugiramos te quede mejor.',
        pf_a_birth: 'Fecha de nacimiento', pf_a_birth_hint: 'Día, mes y año.',
        pf_a_stage: 'Etapa de vida', pf_s_single: 'Soltero/a', pf_s_couple: 'En pareja', pf_s_married: 'Casado/a', pf_s_kids: 'Con hijos', pf_s_retired: 'Retirado/a', pf_s_other: 'Otra',
        pf_a_occ: 'Ocupación', pf_a_occ_hint: 'Por ejemplo: maestra, comerciante, estudiante. No escribas aquí datos de salud, religión, política ni cuánto ganas.',
        pf_a_city: 'Ciudad', pf_a_state: 'Estado',
        pf_a_tastes: 'Mis gustos', pf_a_tastes_hint: 'Elige hasta {n}.', pf_a_tastes_count: '{n} de {max}',
        pf_t_food: 'Comida', pf_t_cooking: 'Cocinar', pf_t_music: 'Música', pf_t_movies: 'Cine y series', pf_t_reading: 'Lectura', pf_t_sports: 'Deportes', pf_t_travel: 'Viajes', pf_t_nature: 'Naturaleza', pf_t_pets: 'Mascotas', pf_t_tech: 'Tecnología',
        pf_t_games: 'Videojuegos', pf_t_art: 'Arte', pf_t_fashion: 'Moda', pf_t_cars: 'Autos', pf_t_home: 'Hogar y jardín', pf_t_finance: 'Finanzas', pf_t_startups: 'Emprender', pf_t_wellness: 'Bienestar', pf_t_family: 'Familia',
        pf_a_save: 'Guardar', pf_a_saving: 'Guardando…', pf_saved: 'Guardado.',
        pf_reco: 'Usar mi perfil para recomendarme cosas',
        pf_reco_off: 'Apagado: lo que cuentas aquí solo lo guardamos para ti y no se usa para recomendarte nada.',
        pf_reco_on: 'Prendido: SGN podrá usar «Sobre mí» para sugerirte consejos y servicios que te queden mejor. Nunca se lo mostramos a un negocio.',
        pf_reco_more: 'Lo puedes apagar, descargar o borrar cuando quieras (Cuenta › Almacenamiento y datos). Todavía no se hacen recomendaciones: por ahora solo se guarda.',
        pf_legal_pending: 'Aviso de privacidad completo: [POR CONFIRMAR con el abogado]',
        pf_reco_on_done: 'Listo, prendimos tus recomendaciones.', pf_reco_off_done: 'Listo, apagamos tus recomendaciones.',
        pf_data_title: 'Mis datos de «Sobre mí»', pf_data_hint: 'Descarga lo que contaste de ti (y cómo ves tu actividad recurrente) o bórralo. También se borra junto con tu cuenta.',
        pf_dl: 'Descargar mis datos de «Sobre mí»', pf_dl_done: 'Descargamos tus datos de «Sobre mí».', pf_del: 'Borrar mis datos de «Sobre mí»',
        pf_del_title: 'Borrar «Sobre mí»', pf_del_ask: 'Se borra todo lo que contaste de ti, se apaga el uso de tu perfil para recomendaciones y tu «Actividad recurrente» vuelve a como venía. No se puede deshacer. Escribe tu PIN para confirmar.',
        pf_del_no: 'No, conservar', pf_del_yes: 'Sí, borrar', pf_del_done: 'Borramos tus datos de «Sobre mí».',
        pf_e_ABOUT_BIRTH: 'Revisa la fecha de nacimiento.', pf_e_ABOUT_STAGE: 'Elige una etapa de vida de la lista.', pf_e_ABOUT_TEXT: 'La ocupación, la ciudad o el estado son demasiado largos.',
        pf_e_ABOUT_TASTES: 'Puedes elegir hasta {n} gustos.', pf_e_ABOUT_OPTIN: 'No pudimos cambiar tus recomendaciones. Intenta de nuevo.', pf_e_ABOUT_EMPTY: 'No hay nada que guardar.',
        pf_e_PIN: 'Escribe tu PIN (de 4 a 6 números).', pf_e_BAD_CREDENTIALS: 'Ese PIN no es el correcto.',
        m_pf_open: 'Abre esa parte de tu perfil.', m_pf_open_e: 'Para llenarla o cambiarla una sola vez.',
        m_pf_back: 'Regresa a donde estabas.', m_pf_back_e: 'A tu lista de Mi perfil o al servicio que te mandó aquí.',
        m_pf_stage: 'Elige tu etapa de vida (vuelve a tocarla para quitarla).', m_pf_stage_e: 'Soltero/a, en pareja, con hijos…',
        m_pf_taste: 'Marca o quita un gusto.', m_pf_taste_e: 'Viajes, música, mascotas…',
        m_pf_reco: 'Prende o apaga que SGN use tu perfil para recomendarte cosas.', m_pf_reco_e: 'Viene apagado; lo cambias cuando quieras.',
        m_pf_download: 'Baja un archivo con lo que contaste en «Sobre mí».', m_pf_download_e: 'Para guardarlo o llevártelo.',
        m_pf_erase: 'Borra todo lo de «Sobre mí» (pide tu PIN).', m_pf_erase_e: 'Si ya no quieres que se guarde.',
        m_pf_erase_do: 'Confirma que borramos lo de «Sobre mí».', m_pf_erase_do_e: 'No se puede deshacer.',
    },
    en: {
        pf_title: 'My profile', pf_sub: 'You fill it in once. All your services read from here and never ask again.',
        pf_progress: 'Your profile: {n} of {m} parts', pf_ok: 'Done', pf_miss: 'Missing', pf_load: '…', pf_uses: 'Used by: {x}',
        pf_use_all: 'all your services', pf_h_main: 'Main profile', pf_places: 'My places', pf_places_sum: 'Your home, your job, your workshop…', pf_use_places: 'Time clock', m_pf_places: 'Your frequent places: saved just once, here.', m_pf_places_e: 'Today the Time clock uses them to know if you punched inside or outside.', pf_h_svc: 'Profile for each service', pf_back_acct: 'Account', pf_svc_fac: 'My tax ID and other people’s', pf_use_about: 'Tips', pf_use_invest: 'Investments', pf_use_ents: 'Invoices', pf_use_phone: 'Préstamos and recovering your PIN',
        pf_chk: 'Time clock', pf_chk_sum: 'Schedule, jobs and groups',
        pf_fin: 'Personal finances', pf_fin_sum: 'Budget, goals and debts',
        pf_basic: 'Photo and name', pf_basic_none: 'Your name, your photo and how the app greets you',
        pf_about: 'About me', pf_about_none: 'Tell us about you (all optional)',
        pf_invest: 'Investor profile', pf_invest_none: 'Three questions; only you see your answers',
        pf_ents: 'My RFCs', pf_ents_none: 'You have not registered any yet', pf_ents_sum: '{n} of {max} active', pf_ents_sum_one: '{n} active',
        pf_rfc: 'My RFC', pf_rfc_none: 'You have not registered it yet', pf_opt: 'Optional',
        pf_phone: 'Verified mobile number', pf_phone_yes: 'Your mobile number is verified', pf_phone_no: 'Verify your mobile number with a code',
        pf_priv: 'Only you see your answers. Businesses still see only your real name and your mobile number.',
        pf_back: 'My profile', pf_back_inv: 'Invoices', pf_back_opp: 'Investments', pf_back_tips: 'Tips', pf_load_err: 'We could not load this part of your profile. Try again.',
        pf_invest_used: 'Inversiones uses it to show you only offers that fit you. If you show interest in an offer, whoever publishes it sees your name, your mobile number, the amount and your profile result; nothing else.',
        pf_a_intro: 'Everything is optional and only you see it: no business does. It is so that, later on, what we suggest fits you better.',
        pf_a_birth: 'Date of birth', pf_a_birth_hint: 'Day, month and year.',
        pf_a_stage: 'Life stage', pf_s_single: 'Single', pf_s_couple: 'In a relationship', pf_s_married: 'Married', pf_s_kids: 'With children', pf_s_retired: 'Retired', pf_s_other: 'Other',
        pf_a_occ: 'Occupation', pf_a_occ_hint: 'For example: teacher, shopkeeper, student. Do not write health, religion, politics or how much you earn here.',
        pf_a_city: 'City', pf_a_state: 'State',
        pf_a_tastes: 'My interests', pf_a_tastes_hint: 'Choose up to {n}.', pf_a_tastes_count: '{n} of {max}',
        pf_t_food: 'Food', pf_t_cooking: 'Cooking', pf_t_music: 'Music', pf_t_movies: 'Movies and series', pf_t_reading: 'Reading', pf_t_sports: 'Sports', pf_t_travel: 'Travel', pf_t_nature: 'Nature', pf_t_pets: 'Pets', pf_t_tech: 'Technology',
        pf_t_games: 'Video games', pf_t_art: 'Art', pf_t_fashion: 'Fashion', pf_t_cars: 'Cars', pf_t_home: 'Home and garden', pf_t_finance: 'Finance', pf_t_startups: 'Starting a business', pf_t_wellness: 'Wellness', pf_t_family: 'Family',
        pf_a_save: 'Save', pf_a_saving: 'Saving…', pf_saved: 'Saved.',
        pf_reco: 'Use my profile to recommend things to me',
        pf_reco_off: 'Off: what you tell us here is only kept for you and is not used to recommend anything.',
        pf_reco_on: 'On: SGN may use “About me” to suggest tips and services that fit you better. We never show it to a business.',
        pf_reco_more: 'You can turn it off, download it or delete it whenever you want (Account › Storage and data). No recommendations are made yet: for now it is only kept.',
        pf_legal_pending: 'Full privacy notice: [TO BE CONFIRMED with the lawyer]',
        pf_reco_on_done: 'Done, your recommendations are on.', pf_reco_off_done: 'Done, your recommendations are off.',
        pf_data_title: 'My “About me” data', pf_data_hint: 'Download what you told us about you (and how you see your recurring activity), or delete it. It is also deleted with your account.',
        pf_dl: 'Download my “About me” data', pf_dl_done: 'We downloaded your “About me” data.', pf_del: 'Delete my “About me” data',
        pf_del_title: 'Delete “About me”', pf_del_ask: 'Everything you told us about you is deleted, the use of your profile for recommendations is turned off and your “Recurring activity” goes back to how it came. It cannot be undone. Type your PIN to confirm.',
        pf_del_no: 'No, keep it', pf_del_yes: 'Yes, delete', pf_del_done: 'We deleted your “About me” data.',
        pf_e_ABOUT_BIRTH: 'Check the date of birth.', pf_e_ABOUT_STAGE: 'Choose a life stage from the list.', pf_e_ABOUT_TEXT: 'The occupation, city or state is too long.',
        pf_e_ABOUT_TASTES: 'You can choose up to {n} interests.', pf_e_ABOUT_OPTIN: 'We could not change your recommendations. Try again.', pf_e_ABOUT_EMPTY: 'There is nothing to save.',
        pf_e_PIN: 'Type your PIN (4 to 6 digits).', pf_e_BAD_CREDENTIALS: 'That PIN is not correct.',
        m_pf_open: 'Opens that part of your profile.', m_pf_open_e: 'To fill it in or change it just once.',
        m_pf_back: 'Goes back to where you were.', m_pf_back_e: 'To your My profile list or to the service that sent you here.',
        m_pf_stage: 'Chooses your life stage (tap it again to remove it).', m_pf_stage_e: 'Single, in a relationship, with children…',
        m_pf_taste: 'Adds or removes an interest.', m_pf_taste_e: 'Travel, music, pets…',
        m_pf_reco: 'Turns on or off SGN using your profile to recommend things to you.', m_pf_reco_e: 'It starts off; you change it whenever you want.',
        m_pf_download: 'Downloads a file with what you told us in “About me”.', m_pf_download_e: 'To keep it or take it with you.',
        m_pf_erase: 'Deletes everything in “About me” (asks for your PIN).', m_pf_erase_e: 'If you no longer want it kept.',
        m_pf_erase_do: 'Confirms that we delete “About me”.', m_pf_erase_do_e: 'It cannot be undone.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    user: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    heart: svg('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    invest: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    receipt: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    phone: svg('<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 18h2"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    warn: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
    wallet: svg('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/><path d="M21 9h-5a2 2 0 0 0 0 4h5z"/>'),
    repeat: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
    pin: svg('<path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>'),
    idcard: svg('<rect x="3" y="5" width="18" height="14" rx="2.2"/><circle cx="9" cy="11" r="2.1"/><path d="M5.8 16.2a3.4 3.4 0 0 1 6.4 0M14.5 10h3.5M14.5 13.5h2.5"/>'),
};
const DEFAULT_TASTES = ['food', 'cooking', 'music', 'movies', 'reading', 'sports', 'travel', 'nature', 'pets', 'tech', 'games', 'art', 'fashion', 'cars', 'home', 'finance', 'startups', 'wellness', 'family'];
const DEFAULT_STAGES = ['single', 'couple', 'married', 'kids', 'retired', 'other'];
const DEFAULT_LIMITS = { occupation: 60, city: 60, state: 60, maxTastes: 12 };

window.MiProfile = function MiProfile(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // about/cat/form: lo de «Sobre mí» (se pide al abrirlo) · back: de dónde llegó la persona ('' = de la lista de Mi perfil, 'opp' = Inversiones, 'inv' = Facturas) · seq: para ignorar respuestas viejas
    const P = { about: null, cat: null, form: null, error: '', busy: false, back: '', seq: 0, dlBusy: false };
    const mods = () => H.mods();
    const aboutSum = () => (S.me && S.me.about) || { hasData: false, optIn: false, ready: false, lifeStage: '', tastes: [] };
    const err = (e, extra) => { const k = `pf_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k, extra) : H.errText(e); };
    const lims = () => (P.cat && P.cat.limits) || DEFAULT_LIMITS;
    const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const tasteName = (key) => (T(`pf_t_${key}`) !== `pf_t_${key}` ? T(`pf_t_${key}`) : key);

    function reset() { P.about = null; P.cat = null; P.form = null; P.error = ''; P.busy = false; P.back = ''; P.seq += 1; P.dlBusy = false; }

    // ---- las partes de la lista ----
    // ok: true = Listo · false = Falta · null = todavía se está leyendo (no cuenta como lista)
    function parts() {
        const m = mods(); const p = H.person() || {}; const a = aboutSum(); const list = [];
        list.push({ id: 'basic', icon: 'user', title: T('pf_basic'), sum: p.name ? `${p.name}${p.nickname ? ` · «${p.nickname}»` : ''}` : T('pf_basic_none'), uses: T('pf_use_all'), ok: !!p.name });
        const stage = a.lifeStage ? T(`pf_s_${a.lifeStage}`) : '';
        const likes = (a.tastes || []).slice(0, 3).map(tasteName).join(', ');
        list.push({ id: 'about', icon: 'heart', title: T('pf_about'), sum: [stage, likes].filter(Boolean).join(' · ') || T('pf_about_none'), uses: T('pf_use_about'), ok: !!a.ready });
        // «Mis lugares» es del PERFIL PRINCIPAL (Daniel, 2026-12-23): los lugares frecuentes sirven a varios servicios; hoy los lee el Checador
        if (m.chk && m.chk.hasPlaces()) list.push({ id: 'places', icon: 'pin', title: T('pf_places'), sum: T('pf_places_sum'), uses: T('pf_use_places'), ok: 'opt', count: false });
        if (m.opp && m.opp.visible()) { const has = m.opp.hasProfile(); list.push({ id: 'invest', icon: 'invest', title: T('pf_invest'), sum: has ? m.opp.profileName() : T('pf_invest_none'), uses: T('pf_use_invest'), ok: has }); }
        if (m.inv && m.inv.visible()) {
            const s = m.inv.entSummary();
            // «Mi RFC» (el propio, persona física) cuenta para el avance; «Mis RFC» (los demás) es opcional y NO cuenta (count: false)
            list.push({ id: 'rfc', icon: 'idcard', title: T('pf_rfc'), sum: s && s.self ? `${s.self.label} · ${s.self.rfc}` : T('pf_rfc_none'), uses: T('pf_use_ents'), ok: s ? !!s.self : null });
            list.push({ id: 'ents', icon: 'receipt', title: T('pf_ents'), sum: s ? (s.active ? (s.max ? T('pf_ents_sum', { n: s.active, max: s.max }) : T('pf_ents_sum_one', { n: s.active })) : T('pf_ents_none')) : T('pf_ents_none'), uses: T('pf_use_ents'), ok: s ? (s.active > 0 ? true : 'opt') : null, count: false });
        }
        if (m.chk) list.push({ id: 'chk', icon: 'clock', title: T('pf_chk'), sum: T('pf_chk_sum'), uses: '', ok: 'opt', count: false }); // lo del Checador que se llena una sola vez (mi-chk.js)
        if (m.fin) { const set = m.fin.setupState(); list.push({ id: 'fin', icon: 'wallet', title: T('pf_fin'), sum: T('pf_fin_sum'), uses: '', ok: set, count: set !== 'opt' }); } // lo de Finanzas que se llena una sola vez (mi-fin.js); «Falta» mientras esté contratado o en prueba y sin presupuesto
        if (m.prio) list.push({ id: 'prio', icon: 'warn', title: T('pf_prio'), sum: T('pf_prio_sum'), uses: T('pf_use_prio'), ok: 'opt', count: false }); // Qué es urgente para mí (2026-12-22): opcional, no cuenta para el avance
        if (m.rec) list.push({ id: 'rec', icon: 'repeat', title: T('pf_rec'), sum: T('pf_rec_sum'), uses: T('pf_use_rec'), ok: 'opt', count: false }); // Actividad recurrente (2026-12-22): opcional, no cuenta para el avance
        const v = S.me && S.me.verify;
        if (v && v.enabled) list.push({ id: 'phone', icon: 'phone', title: T('pf_phone'), sum: v.verified ? T('pf_phone_yes') : T('pf_phone_no'), uses: T('pf_use_phone'), ok: !!v.verified });
        return list;
    }
    const pill = (ok) => (ok === null ? `<span class="pf-st" aria-hidden="true">${esc(T('pf_load'))}</span>` : ok === 'opt' ? `<span class="pf-st">${esc(T('pf_opt'))}</span>` : ok ? `<span class="pf-st ok"><i aria-hidden="true">${IC.check}</i>${esc(T('pf_ok'))}</span>` : `<span class="pf-st miss">${esc(T('pf_miss'))}</span>`);
    // «Todo lo del perfil, bien organizado» (Daniel, 2026-12-23): arriba el PERFIL PRINCIPAL y abajo UNA fila por servicio. Se ve igual en Cuenta (acct) y en Mi perfil
    const MAIN = ['basic', 'about', 'places', 'phone'];
    function groups(acct) {
        const list = parts();
        const SERVICE = { chk: () => [T('chk_title'), T('pf_chk_sum')], fin: () => [T('pf_fin'), T('pf_fin_sum')], rfc: () => [T('i_title'), T('pf_svc_fac')], invest: () => [T('pf_use_invest'), T('pf_invest')], prio: () => [T('pf_use_prio'), T('pf_prio')], rec: () => [T('pf_use_rec'), T('pf_rec')] };
        // en Cuenta solo se avisa lo que FALTA (también lo de cada servicio, 2026-12-26); en Mi perfil van todas las etiquetas
        const row = (x, title, sub, main) => `<button type="button" class="mi-wr pf-part" data-act="pf-open" data-part="${x.id}"${acct ? ' data-from="acct"' : ''}><i class="mi-wi" aria-hidden="true">${IC[x.icon]}</i><span class="mi-wt"><b>${esc(title)}</b><small>${esc(sub)}</small>${!acct && main && x.uses ? `<small class="pf-use">${esc(T('pf_uses', { x: x.uses }))}</small>` : ''}</span>${!acct || x.ok === false ? pill(x.ok) : ''}<i class="mi-chv" aria-hidden="true">${IC.chev}</i></button>`;
        const block = (key, rows) => (rows.length ? `<h2 class="pf-h">${esc(T(key))}</h2><div class="mi-wl">${rows.join('')}</div>` : '');
        const main = list.filter((x) => MAIN.includes(x.id)).map((x) => row(x, x.title, x.sum, true));
        const each = Object.keys(SERVICE).map((id) => list.find((x) => x.id === id)).filter(Boolean).map((x) => row(x, ...SERVICE[x.id](), false)); // «Mis RFC» se abre desde Facturas (dentro de «Mi RFC»)
        return `${block('pf_h_main', main)}${block('pf_h_svc', each)}`;
    }
    // La lista de Mi perfil (Cuenta › Mi perfil; a ella mandan los servicios)
    function overview() {
        const list = parts(); const counted = list.filter((x) => x.count !== false); const done = counted.filter((x) => x.ok === true).length; const pct = Math.round((done / counted.length) * 100);
        return H.meScreen(`<section class="mi-card pf-prog"><b>${esc(T('pf_progress', { n: done, m: counted.length }))}</b><div class="pf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${counted.length}" aria-valuenow="${done}" aria-label="${esc(T('pf_progress', { n: done, m: counted.length }))}"><i style="width:${pct}%"></i></div><small>${esc(T('pf_sub'))}</small></section>
            ${groups(false)}
            <p class="mi-note pf-priv"><i aria-hidden="true">${IC.lock}</i><span>${esc(T('pf_priv'))}</span></p>`);
    }
    // Se abre al entrar a la lista: se leen (en voz baja) las dos partes que viven en otros servicios para saber si están listas
    function enter() {
        P.back = '';
        const m = mods();
        if (m.opp && m.opp.visible()) m.opp.profileLoad();
        if (m.inv && m.inv.visible()) m.inv.entSummaryLoad();
        if (m.fin) m.fin.setupLoad();
    }

    // ---- ir y volver ----
    // El texto del botón «‹ …» de las pantallas que se abren desde un servicio: regresa a ese servicio (o a la lista de Mi perfil)
    const backLabel = () => (P.back === 'opp' ? T('pf_back_opp') : P.back === 'tips' ? T('pf_back_tips') : P.back === 'acct' ? T('pf_back_acct') : T('pf_back'));
    // De dónde vino la persona: a esa pantalla regresa al terminar (o al tocar «‹ Atrás»); si llegó desde la lista, regresa a la lista
    // «Mi RFC» y «Mis RFC» abiertos desde Facturas son Mi perfil de verdad (Daniel, 2026-12-22): su «‹ Mi perfil» regresa a la LISTA de Mi perfil, con la barra de siempre; lo único que sigue mandando a Facturas es terminar de guardar (saved)
    function leaveBack() { if (P.back === 'inv') { P.back = ''; H.openMe('me-profile'); return; } leave(); }
    function leave() {
        const back = P.back; P.back = '';
        if (back === 'opp') { H.goOpp(); return; }
        if (back === 'inv') { H.openInv(); return; }
        if (back === 'tips') { H.goTips(); return; }
        H.openMe(back === 'acct' ? '' : 'me-profile'); // '' = la pantalla de Cuenta
    }
    // Abre una parte. back: 'opp' | 'inv' | 'tips' cuando la manda un servicio ('' = desde la lista). opts.newForm: el RFC abre directo el formulario nuevo; opts.keepBack: pasar de «Mi RFC» a «Mis RFC» (o al revés) sin cambiar de dónde vino la persona
    function openPart(part, back, opts) {
        const m = mods();
        if (part === 'invest' && !(m.opp && m.opp.pfOpen)) return false;
        if ((part === 'ents' || part === 'rfc') && !(m.inv && m.inv.pfOpen)) return false;
        if (part === 'rec' && !m.rec) return false;
        if (part === 'prio' && !m.prio) return false;
        if (part === 'chk') { if (!m.chk) return false; m.chk.openPf(); return true; }
        if (part === 'fin') { if (!m.fin) return false; m.fin.openProfile(back === 'acct' ? '' : 'me-profile'); return true; }
        if (part === 'places') { if (!m.chk || !m.chk.hasPlaces()) return false; m.chk.openPf('places'); return true; } // recuerda solo si venía de Cuenta o de Mi perfil
        if (!(opts && opts.keepBack)) P.back = back || '';
        if (part === 'basic') H.openMe('me-pf-basic');
        else if (part === 'about') { P.form = null; P.error = ''; H.openMe('me-pf-about'); loadAbout(); }
        else if (part === 'invest') { m.opp.pfOpen(); H.openMe('me-pf-invest'); }
        else if (part === 'ents') m.inv.pfOpen(!!(opts && opts.newForm), 'ents');
        else if (part === 'rfc') m.inv.pfOpen(!!(opts && opts.newForm), 'rfc');
        else if (part === 'rec') H.openMe('me-pf-rec');
        else if (part === 'prio') H.openMe('me-pf-prio');
        else if (part === 'phone') H.openMe('me-security');
        else return false;
        return true;
    }
    // Una parte que vive en otro servicio ya quedó guardada: si venía de un servicio, regresa a él; si venía de la lista, regresa a la lista
    function saved(part) {
        if (part === 'ents' || part === 'rfc') { // un RFC dentro de Mi perfil: si llegó desde la lista se queda ahí; si lo mandó Facturas, regresa a Facturas en cuanto ya hay lo que faltaba («Mi RFC» marcado, o al menos un RFC activo en «Mis RFC»)
            const s = mods().inv && mods().inv.entSummary();
            if (!P.back || P.back === 'acct' || !(s && (part === 'rfc' ? s.self : s.active > 0))) return;
        }
        leave();
    }

    // ---- Sobre mí ----
    const formFrom = (a) => ({ birthDate: a ? a.birthDate : '', lifeStage: a ? a.lifeStage : '', occupation: a ? a.occupation : '', city: a ? a.city : '', state: a ? a.state : '', tastes: a ? a.tastes.slice() : [], recoOptIn: !!(a && a.recoOptIn) });
    async function loadAbout() {
        const seq = ++P.seq; P.error = '';
        try {
            const out = await H.api('GET', '/about');
            if (seq !== P.seq) return;
            P.cat = { lifeStages: out.lifeStages || DEFAULT_STAGES, tastes: out.tastes || DEFAULT_TASTES, limits: out.limits || DEFAULT_LIMITS };
            P.about = out.about || null; P.form = formFrom(out.about);
        } catch (e) {
            if (seq !== P.seq) return;
            if (H.fail(e, true)) return;
            P.error = e && e.code === 'OFFLINE' ? T('offline') : T('pf_load_err');
        }
        if (S.view === 'me-pf-about') H.render();
    }
    const chip = (act, value, label, on) => `<button type="button" data-act="${act}" data-value="${esc(value)}" aria-pressed="${on ? 'true' : 'false'}">${esc(label)}</button>`;
    function aboutView() {
        const f = P.form;
        if (!f) {
            return H.meScreen(P.error ? `<p class="mi-err" role="alert">${esc(P.error)}</p><button type="button" class="mi-btn block" data-act="pf-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`, 'pf-back');
        }
        const L = lims(); const stages = (P.cat && P.cat.lifeStages) || DEFAULT_STAGES; const tastes = (P.cat && P.cat.tastes) || DEFAULT_TASTES;
        const reco = `<section class="mi-card"><label class="mi-switch"><span><strong>${esc(T('pf_reco'))}</strong><br><span class="mi-muted">${esc(T(f.recoOptIn ? 'pf_reco_on' : 'pf_reco_off'))}</span></span><input type="checkbox" data-act="pf-reco" ${f.recoOptIn ? 'checked' : ''}></label>
            <p class="mi-muted" style="margin:0">${esc(T('pf_reco_more'))}</p><p class="mi-note" style="margin:0">${esc(T('pf_legal_pending'))}</p></section>`;
        return H.meScreen(`<p class="mi-note pf-priv"><i aria-hidden="true">${IC.lock}</i><span>${esc(T('pf_a_intro'))}</span></p>
            <form class="mi-card" id="mi-pf-about-form" novalidate>
                <div class="mi-field"><label for="mi-pf-birth">${esc(T('pf_a_birth'))}</label><input id="mi-pf-birth" type="date" data-pff="birthDate" min="1900-01-01" max="${esc(localToday())}" autocomplete="bday" value="${esc(f.birthDate)}"><span class="mi-muted">${esc(T('pf_a_birth_hint'))}</span></div>
                <div class="mi-field"><span class="mi-label">${esc(T('pf_a_stage'))}</span><div class="pf-chips" role="group" aria-label="${esc(T('pf_a_stage'))}">${stages.map((s) => chip('pf-stage', s, T(`pf_s_${s}`), f.lifeStage === s)).join('')}</div></div>
                <div class="mi-field"><label for="mi-pf-occ">${esc(T('pf_a_occ'))}</label><input id="mi-pf-occ" type="text" data-pff="occupation" maxlength="${L.occupation}" autocomplete="organization-title" value="${esc(f.occupation)}"><span class="mi-muted">${esc(T('pf_a_occ_hint'))}</span></div>
                <div class="pf-two"><div class="mi-field"><label for="mi-pf-city">${esc(T('pf_a_city'))}</label><input id="mi-pf-city" type="text" data-pff="city" maxlength="${L.city}" autocomplete="address-level2" value="${esc(f.city)}"></div>
                <div class="mi-field"><label for="mi-pf-state">${esc(T('pf_a_state'))}</label><input id="mi-pf-state" type="text" data-pff="state" maxlength="${L.state}" autocomplete="address-level1" value="${esc(f.state)}"></div></div>
                <div class="mi-field"><span class="mi-label">${esc(T('pf_a_tastes'))} <span class="pf-count">${esc(T('pf_a_tastes_count', { n: f.tastes.length, max: L.maxTastes }))}</span></span><span class="mi-muted">${esc(T('pf_a_tastes_hint', { n: L.maxTastes }))}</span>
                    <div class="pf-chips" role="group" aria-label="${esc(T('pf_a_tastes'))}">${tastes.map((k) => chip('pf-taste', k, tasteName(k), f.tastes.includes(k))).join('')}</div></div>
                ${P.error ? `<p class="mi-err" role="alert">${esc(P.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${P.busy ? 'disabled' : ''}>${esc(T(P.busy ? 'pf_a_saving' : 'pf_a_save'))}</button></form>${reco}`, 'pf-back');
    }
    async function saveAbout() {
        const f = P.form; if (!f || P.busy) return;
        P.busy = true; P.error = ''; H.render();
        try {
            const out = await H.api('PUT', '/about', { birthDate: f.birthDate, lifeStage: f.lifeStage, occupation: f.occupation, city: f.city, state: f.state, tastes: f.tastes });
            P.about = out.about || null; P.busy = false;
            if (S.me && out.summary) S.me.about = out.summary; // la lista de Mi perfil ya se ve al día; /me se vuelve a leer en voz baja
            H.toast(T('pf_saved')); H.reloadMe();
            leave();
        } catch (e) { P.busy = false; if (H.fail(e, true)) return; P.error = err(e, { n: lims().maxTastes }); H.render(); }
    }
    // El interruptor se guarda al instante (es una preferencia de privacidad, no un dato): se ve en el acto y, si el servidor dice que no, regresa a como estaba
    async function saveReco(on) {
        const f = P.form; if (!f) return;
        const before = f.recoOptIn; f.recoOptIn = on; P.error = ''; H.render();
        try {
            const out = await H.api('PUT', '/about', { recoOptIn: on });
            P.about = out.about || null; if (S.me && out.summary) S.me.about = out.summary;
            H.toast(T(on ? 'pf_reco_on_done' : 'pf_reco_off_done')); H.reloadMe();
        } catch (e) { f.recoOptIn = before; if (H.fail(e, true)) return; P.error = err(e); H.render(); }
    }

    // ---- Almacenamiento y datos ----
    // «Mis datos de Sobre mí»: solo si la persona guardó algo (o prendió el interruptor). Descargar y borrar siempre funcionan mientras haya sesión.
    function dataCard() {
        const a = S.me && S.me.about;
        if (!a || !(a.hasData || a.optIn || a.recCustom)) return '';
        return `<section class="mi-card" id="mi-pf-mydata"><h2>${esc(T('pf_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pf_data_hint'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="pf-download">${esc(T('pf_dl'))}</button><button type="button" class="mi-btn danger block" data-act="pf-erase-ask">${esc(T('pf_del'))}</button></section>`;
    }
    async function download() {
        if (P.dlBusy) return; P.dlBusy = true;
        try {
            const res = await H.rawGet(`/about/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'about-me.json' : 'sobre-mi.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('pf_dl_done'));
        } catch (e) { if (!H.fail(e, true)) H.toast(err(e)); } finally { P.dlBusy = false; }
    }
    async function submitErase() {
        const errEl = document.getElementById('mi-pf-erase-err'); if (errEl) errEl.hidden = true;
        const pin = (document.getElementById('mi-pf-erase-pin') || {}).value || '';
        try {
            await H.api('DELETE', '/about', { pin });
            S.modal = null; P.about = null; P.form = null; P.cat = null; P.seq += 1;
            H.toast(T('pf_del_done')); H.render(); H.reloadMe();
        } catch (e) { if (H.fail(e, true)) return; if (errEl) { errEl.textContent = err(e); errEl.hidden = false; } }
    }
    function modal(m) {
        if (m.type !== 'pf-erase') return '';
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-pf-erase-form" role="dialog" aria-modal="true"><h2>${esc(T('pf_del_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pf_del_ask'))}</p>
            <div class="mi-field"><label for="mi-pf-erase-pin">${esc(T('fPin'))}</label><input id="mi-pf-erase-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-pf-erase-err" role="alert" hidden></p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('pf_del_no'))}</button><button type="submit" class="mi-btn danger" data-act="pf-erase-do">${esc(T('pf_del_yes'))}</button></div></form></div>`;
    }

    // ---- las demás pantallas ----
    const investView = () => { const o = mods().opp; return H.meScreen(`${o ? o.pfForm() : ''}<p class="mi-note pf-priv"><i aria-hidden="true">${IC.lock}</i><span>${esc(T('pf_invest_used'))}</span></p>`, 'pf-back'); };
    const entsView = () => { const i = mods().inv; return i ? i.pfView() : ''; };
    const rfcView = () => { const i = mods().inv; return i ? i.pfView() : ''; }; // «Mi RFC»: la misma pantalla de Facturas dentro de Mi perfil (su página interna es 'self')
    const basicView = () => H.basicView();

    // ---- eventos que mi-app.js nos pasa ----
    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'pf-open': openPart(el.dataset.part, el.dataset.from === 'acct' ? 'acct' : ''); break;
            case 'pf-back': leave(); window.scrollTo(0, 0); break;
            case 'pf-retry': P.form = null; H.render(); loadAbout(); break;
            case 'pf-stage': if (P.form) { P.form.lifeStage = P.form.lifeStage === v ? '' : v; H.render(); } break;
            case 'pf-taste': if (P.form) {
                const i = P.form.tastes.indexOf(v);
                if (i >= 0) P.form.tastes.splice(i, 1);
                else if (P.form.tastes.length >= lims().maxTastes) { H.toast(T('pf_e_ABOUT_TASTES', { n: lims().maxTastes })); break; }
                else P.form.tastes.push(v);
                H.render();
            } break;
            case 'pf-reco': break; // el interruptor se guarda en el evento «change»
            case 'pf-download': await download(); break;
            case 'pf-erase-ask': S.modal = { type: 'pf-erase' }; H.render(); { const f = document.getElementById('mi-pf-erase-pin'); if (f) f.focus(); } break;
            case 'pf-erase-do': break; // el envío del formulario lo atiende submit()
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-pf-about-form') saveAbout();
        else if (form.id === 'mi-pf-erase-form') submitErase();
    }
    function input(event) {
        const t = event.target;
        if (t.id === 'mi-pf-erase-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (t.dataset && t.dataset.pff && P.form && t.dataset.pff in P.form) { P.form[t.dataset.pff] = t.value; return true; }
        return false;
    }
    function change(event) {
        const t = event.target;
        if (t.dataset && t.dataset.act === 'pf-reco') { saveReco(!!t.checked); return true; }
        if (t.dataset && t.dataset.pff && P.form && t.dataset.pff in P.form) { P.form[t.dataset.pff] = t.value; return true; }
        return false;
    }

    return { overview, groups, enter, openPart, saved, leave, leaveBack, backLabel, aboutView, investView, entsView, rfcView, basicView, dataCard, modal, click, submit, input, change, reset };
};
})();
