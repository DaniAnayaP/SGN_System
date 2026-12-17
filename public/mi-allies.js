// «Mi cartera» (App 2) · ALIADOS (Daniel, 2026-12-15 y 2026-12-16): la pestaña de los negocios de SGN.
//   · «MIS ALIADOS» (2026-12-16, maqueta «Mis aliados»): los negocios donde la persona ya es cliente, cada uno como una tarjeta con SU marca (color y logo del negocio): su próxima cita, desde cuándo es cliente, sus visitas,
//     la última y su favorito, y un botón «Pedir de nuevo» que abre la agenda del negocio con lo de la última vez (servicio y, si sigue en el equipo, quien la atendió) ya escogido. Arriba, su próxima cita más cercana.
//     Tocar un aliado abre su pantalla: su cita, pedir de nuevo, su historial, sus servicios con precio, sus videos de Aprender y «Administrar» (ocultar de Inicio o quitar). Todo sale de datos que SGN ya guarda; no se inventa nada
//     Las OFERTAS de cada negocio (2026-12-15, «Ofertas de mis aliados»): cada aliado puede ponerle su precio propio a un servicio; aquí salen en una franja de su tarjeta, en la sección «Ofertas de mis aliados», en la pantalla del aliado y, si el negocio lo eligió, en «Descubre»;
//     «Pedir con esta oferta» abre su agenda con el servicio y la oferta ya escogidos (la cita queda con el precio de la oferta; aquí no se paga). Sin ningún aliado: una pantalla de bienvenida con «Tengo su código» y «Buscarlo».
//   · «DESCUBRE MÁS ALIADOS» (2026-12-15): los negocios que prendieron «Aparecer en Mi cartera» (Web › Código QR) y tienen servicios activos, con nombre del servicio, duración y precio (si no hay precio, no se dice nada de precio).
//     «Pedir» abre una hoja que explica qué pasa; al continuar se liga el negocio con el vínculo de siempre (POST /links: sin PIN si el negocio todavía no tiene ese celular) y se abre su agenda con el servicio escogido.
//     Si el negocio ya tenía ese celular, la hoja manda a «＋ Agregar un aliado» con el código puesto (ahí se pide el PIN que usaba).
//   · «＋ Agregar un aliado» (código o dirección del QR + PIN) vive aquí (antes estaba en Servicios) y lo pinta mi-app.js (H.addBlock).
//   · Aquí no se cobra ni se guardan tarjetas, y lo que ofrece cada negocio lo decide cada negocio. Este archivo no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, la pestaña no sale).
//   · TARJETA CHICA + ESPACIO DEL NEGOCIO (2026-12-16, «al darle clic abra el espacio de ese aliado; el icono de promociones deja escoger entre verlas o ir al negocio y ver todo su catálogo»): en «Descubre» cada negocio es una tarjeta de una fila (logo, nombre, tipo y cuántos servicios). Tocarla abre su ESPACIO (A.sp = su lugar en la lista): portada con su marca y pestañas «Promociones» / «Catálogo» (las promociones solo si tiene); de ahí se pide con la misma hoja de siempre. El icono de promociones (con su número; solo si tiene) abre una hoja con dos opciones: «Ver promociones» o «Ir al negocio» (las dos abren el espacio, en su pestaña). Ya no hay «Ver los N servicios».
//   · BUSCADOR Y FILTROS (2026-12-16,«el buscador arriba y que se filtre por categoría»): con negocios para descubrir, el buscador (nombre, tipo de negocio, servicio u oferta; sin mayúsculas ni acentos) va hasta arriba de la pantalla, con los filtros «Todos», «Con ofertas» y cada tipo de negocio (con cuántos hay); si hay búsqueda o filtro, sale cuántos negocios quedaron y «Quitar filtros».
//   · NEGOCIOS DE EJEMPLO (2026-12-16, «agrégalo solo para ver cómo se ve de prueba»): mientras NO haya ningún negocio de verdad (ni para descubrir ni como aliado de la persona) salen tres inventados, marcados «Ejemplo», en «Descubre más aliados».
//     «Pedir» → «Continuar» vuelve «aliado» a uno SOLO en pantalla (la tarjeta completa, su cita, sus ofertas, su pantalla) y «Quitar el ejemplo» lo regresa. No se guarda nada ni se le pide nada al servidor; se apagan con DEMO_ON = false y se van solos en cuanto hay un negocio real.
(function () {
const TXT = {
    es: {
        navAllies: 'Aliados',
        al_region: 'Aliados: tus negocios y los que ofrecen sus servicios',
        al_n1: '1 aliado', al_n: '{n} aliados', al_c1: '1 cita próxima', al_c: '{n} citas próximas', al_v1: '1 video nuevo', al_v: '{n} videos nuevos', al_sum: 'Resumen de tus aliados',
        al_next: 'Tu próxima cita', al_today: 'Hoy', al_tomorrow: 'Mañana', al_in_min: 'en {n} min', al_in_h: 'en {n} h', al_in_d1: 'en 1 día', al_in_d: 'en {n} días', al_see: 'Ver mi cita', al_with: 'con {name}',
        al_h_mine: 'Mis aliados', al_since: 'Cliente desde {date}', al_new: 'Nuevo', al_p_today: 'Cita hoy', al_p_tomorrow: 'Cita mañana', al_p_date: 'Cita {date}', al_gone: 'No disponible por ahora',
        al_f_visits: 'Visitas', al_f_last: 'Última', al_f_fav: 'Tu favorito', al_f_start: 'Para empezar',
        al_again_one: 'Pedir de nuevo · {svc}', al_first: 'Pedir mi primera cita', al_book: 'Pedir una cita', al_open_app: 'Abrir', al_open_of: 'Abrir {biz}',
        al_h_vids: 'Videos de mis aliados', al_v_tag: 'Nuevo', al_v_all: 'Ver todos los videos',
        al_h_disc: 'Descubre más aliados', al_p: 'Negocios de SGN que ofrecen sus servicios. Elige uno, mira lo que ofrece y pídelo.', al_nc: 'Aquí no se paga ni se guardan tarjetas.',
        al_search: 'Buscar un negocio o un servicio', al_giro: 'Tipo de negocio', al_all: 'Todos',
        al_ask: 'Pedir', al_ask_for: 'Pedir {svc} a {biz}', al_more: 'Ver los {n} servicios', al_less: 'Ver menos',
        al_min: '{n} min', al_hour: '{n} h', al_hour_min: '{h} h {m} min',
        al_loading: 'Cargando…', al_err: 'No pudimos cargar los aliados. Revisa tu internet e intenta de nuevo.', al_retry: 'Intentar de nuevo',
        al_empty: 'Todavía no hay aliados disponibles.', al_empty_p: 'Cuando un negocio de SGN ofrezca sus servicios, lo verás aquí.', al_none: 'Ningún negocio coincide con lo que buscas.', al_disc_mine: 'Ya eres cliente de todos los aliados disponibles.',
        al_e_h: 'Los negocios de SGN, en tu bolsillo', al_e_p: 'Descubre negocios y pide sus servicios en un toque.',
        // la tarjeta de «solicitud» de la bienvenida: para qué sirve agregar el negocio donde ya eres cliente (2026-12-16)
        al_rq_eye: 'Solicitud', al_rq_h: 'Agrega el negocio donde ya eres cliente', al_rq_p: 'Pide tu lugar con su código o con el QR que te dio, y tendrás:',
        al_rq_b1: 'Tus citas', al_rq_b1_s: 'Tu próxima cita, a la mano', al_rq_b2: 'Tu historial', al_rq_b2_s: 'Cada visita y lo que pediste',
        al_rq_b3: 'Pide de nuevo', al_rq_b3_s: 'En un toque, como la última vez', al_rq_b4: 'Ofertas', al_rq_b4_s: 'Los precios especiales de tu negocio',
        al_rq_pin: 'Si ya eras su cliente, te pediremos el PIN que usabas.',
        al_e_code: 'Tengo su código', al_e_code_s: 'Con el código o la dirección de su QR', al_e_find: 'Buscarlo', al_e_find_s: 'Entre los negocios que ofrecen sus servicios',
        al_d_open: 'Abrir su app', al_d_next: 'Tu próxima cita', al_d_again: 'Pedir de nuevo', al_d_again_p: 'Lo que pediste la última vez, sin volver a elegir.', al_d_pick: 'Elegir día y hora',
        al_d_hist: 'Tu historial', al_d_hist_none: 'Todavía no tienes citas hechas con este aliado.', al_st_done: 'Hecha', al_st_cancelled: 'Cancelada',
        al_d_svcs: 'Sus servicios', al_d_vids: 'Sus videos', al_d_vall: 'Ver sus videos', al_d_admin: 'Administrar', al_d_hide: 'Ocultar de Inicio', al_d_hide_p: 'Sigue aquí; solo deja de salir en Inicio.', al_d_show: 'Mostrar en Inicio', al_d_remove: 'Quitar este aliado',
        al_sh_t: 'Pedir {svc}', al_sh_new: '{biz} recibirá tu nombre y tu celular para atenderte, y se agregará a tus aliados. Después eliges el día y la hora en su agenda y el negocio la confirma.',
        al_sh_old: 'Abriremos la agenda de {biz} con este servicio ya escogido. Tú eliges el día y la hora y el negocio la confirma.',
        al_sh_go: 'Continuar', al_sh_busy: 'Un momento…', al_sh_cancel: 'Cancelar', al_sh_pin: 'Agregarlo con mi PIN',
        // Ofertas de mis aliados (2026-12-15): el precio propio que un negocio le pone a un servicio para sus aliados
        al_o_h: 'Ofertas de mis aliados', al_o_n1: '1 activa', al_o_n: '{n} activas', al_o_chip1: '1 oferta', al_o_chip: '{n} ofertas', al_o_new: 'Nueva',
        al_o_was: 'antes {price}', al_o_free: 'Gratis', al_o_only: 'Solo {days}', al_o_until: 'Hasta el {date}', al_o_once: 'Una vez por persona', al_o_left1: 'Queda 1 lugar', al_o_left: 'Quedan {n} lugares',
        al_o_ask: 'Pedir con esta oferta', al_o_pay: 'Tu cita queda con el precio de oferta. Aquí no se paga: pagas en el negocio.', al_o_of: 'Ofertas de {biz}', al_o_more: 'Ver las {n} ofertas', al_o_disc: 'Ofertas de este negocio', al_o_sh: 'Con la oferta «{title}»: {price}',
        al_e_link: 'No pudimos agregar este negocio. Si ya eras cliente suyo, agrégalo con «＋ Agregar un aliado» y el PIN que usabas allí.', al_e_gone: 'Este negocio ya no está disponible.',
        // Negocio de EJEMPLO (Daniel, 2026-12-16): solo para ver cómo se ve un aliado; no existe en ninguna base, no manda nada y desaparece solo cuando hay negocios o aliados de verdad
        al_dm_tag: 'Ejemplo', al_dm_note: 'Es un negocio de ejemplo para que veas cómo se ve. Toca «Pedir» para probarlo: no se envía nada.',
        al_dm_banner: 'Estás viendo un negocio de ejemplo. Nada de esto es real.', al_dm_off: 'Quitar el ejemplo', al_dm_off_p: 'Vuelve la lista como estaba.',
        al_dm_toast: 'Es un ejemplo: aquí no se pide nada.', al_dm_sheet: 'Es un ejemplo: no se envía tu nombre ni tu celular, y no se agrega ningún negocio de verdad.',
        al_cnt1: '1 negocio', al_cnt: '{n} negocios', al_clear: 'Quitar filtros', al_f_offers: 'Con ofertas',
        // la tarjeta chica, el icono de promociones y el espacio de un negocio (2026-12-16)
        al_svc_n1: '1 servicio', al_svc_n: '{n} servicios', al_sp_open: 'Abrir el espacio de {biz}', al_pr_aria: 'Promociones de {biz}: {n}',
        al_pr_n1: 'Tiene 1 promoción activa.', al_pr_n: 'Tiene {n} promociones activas.', al_pr_see: 'Ver promociones', al_pr_more: '+{n} más', al_pr_go: 'Ir al negocio', al_pr_go_s: 'Ver todo su catálogo · {svc}',
        al_sp_tab_p: 'Promociones', al_sp_tab_c: 'Catálogo',
    },
    en: {
        navAllies: 'Allies',
        al_region: 'Allies: your businesses and the ones that offer their services',
        al_n1: '1 ally', al_n: '{n} allies', al_c1: '1 upcoming appointment', al_c: '{n} upcoming appointments', al_v1: '1 new video', al_v: '{n} new videos', al_sum: 'Summary of your allies',
        al_next: 'Your next appointment', al_today: 'Today', al_tomorrow: 'Tomorrow', al_in_min: 'in {n} min', al_in_h: 'in {n} h', al_in_d1: 'in 1 day', al_in_d: 'in {n} days', al_see: 'See my appointment', al_with: 'with {name}',
        al_h_mine: 'My allies', al_since: 'Customer since {date}', al_new: 'New', al_p_today: 'Appointment today', al_p_tomorrow: 'Appointment tomorrow', al_p_date: 'Appointment {date}', al_gone: 'Not available right now',
        al_f_visits: 'Visits', al_f_last: 'Last', al_f_fav: 'Your favorite', al_f_start: 'To start',
        al_again_one: 'Ask again · {svc}', al_first: 'Ask for my first appointment', al_book: 'Ask for an appointment', al_open_app: 'Open', al_open_of: 'Open {biz}',
        al_h_vids: 'Videos from my allies', al_v_tag: 'New', al_v_all: 'See all videos',
        al_h_disc: 'Discover more allies', al_p: 'SGN businesses that offer their services. Pick one, see what it offers and ask for it.', al_nc: 'Nothing is paid here and no cards are stored.',
        al_search: 'Search a business or a service', al_giro: 'Type of business', al_all: 'All',
        al_ask: 'Ask for it', al_ask_for: 'Ask {biz} for {svc}', al_more: 'See all {n} services', al_less: 'See less',
        al_min: '{n} min', al_hour: '{n} h', al_hour_min: '{h} h {m} min',
        al_loading: 'Loading…', al_err: 'We could not load the allies. Check your internet and try again.', al_retry: 'Try again',
        al_empty: 'There are no allies available yet.', al_empty_p: 'When an SGN business offers its services, you will see it here.', al_none: 'No business matches what you are looking for.', al_disc_mine: 'You are already a customer of every available ally.',
        al_e_h: 'SGN businesses, in your pocket', al_e_p: 'Discover businesses and ask for their services in one tap.',
        // the “request” card of the welcome: what you get by adding the business where you are already a customer (2026-12-16)
        al_rq_eye: 'Request', al_rq_h: 'Add the business where you are already a customer', al_rq_p: 'Ask for your spot with its code or the QR it gave you, and you will have:',
        al_rq_b1: 'Bookings', al_rq_b1_s: 'Your next appointment, at hand', al_rq_b2: 'Your history', al_rq_b2_s: 'Every visit and what you asked for',
        al_rq_b3: 'Ask again', al_rq_b3_s: 'In one tap, like last time', al_rq_b4: 'Offers', al_rq_b4_s: 'Your business’s special prices',
        al_rq_pin: 'If you were already its customer, we will ask for the PIN you used.',
        al_e_code: 'I have its code', al_e_code_s: 'With the code or the address of its QR', al_e_find: 'Find it', al_e_find_s: 'Among the businesses that offer their services',
        al_d_open: 'Open its app', al_d_next: 'Your next appointment', al_d_again: 'Ask again', al_d_again_p: 'What you asked for last time, without choosing again.', al_d_pick: 'Pick day and time',
        al_d_hist: 'Your history', al_d_hist_none: 'You have no completed appointments with this ally yet.', al_st_done: 'Done', al_st_cancelled: 'Cancelled',
        al_d_svcs: 'Its services', al_d_vids: 'Its videos', al_d_vall: 'See its videos', al_d_admin: 'Manage', al_d_hide: 'Hide from Home', al_d_hide_p: 'It stays here; it just stops showing on Home.', al_d_show: 'Show on Home', al_d_remove: 'Remove this ally',
        al_sh_t: 'Ask for {svc}', al_sh_new: '{biz} will receive your name and your phone number to serve you, and it will be added to your allies. Then you pick the day and time in its schedule and the business confirms it.',
        al_sh_old: 'We will open the schedule of {biz} with this service already chosen. You pick the day and time and the business confirms it.',
        al_sh_go: 'Continue', al_sh_busy: 'One moment…', al_sh_cancel: 'Cancel', al_sh_pin: 'Add it with my PIN',
        // Offers from my allies (2026-12-15): the own price a business sets on a service for its allies
        al_o_h: 'Offers from my allies', al_o_n1: '1 active', al_o_n: '{n} active', al_o_chip1: '1 offer', al_o_chip: '{n} offers', al_o_new: 'New',
        al_o_was: 'was {price}', al_o_free: 'Free', al_o_only: 'Only {days}', al_o_until: 'Until {date}', al_o_once: 'Once per person', al_o_left1: '1 place left', al_o_left: '{n} places left',
        al_o_ask: 'Ask with this offer', al_o_pay: 'Your appointment keeps the offer price. Nothing is paid here: you pay at the business.', al_o_of: 'Offers from {biz}', al_o_more: 'See all {n} offers', al_o_disc: 'Offers from this business', al_o_sh: 'With the offer “{title}”: {price}',
        al_e_link: 'We could not add this business. If you were already its customer, add it with “＋ Add an ally” and the PIN you used there.', al_e_gone: 'This business is no longer available.',
        // SAMPLE business (Daniel, 2026-12-16): only to see how an ally looks; it exists in no database, sends nothing and goes away by itself when there are real businesses or allies
        al_dm_tag: 'Example', al_dm_note: 'This is a sample business so you can see how it looks. Tap “Ask for it” to try it: nothing is sent.',
        al_dm_banner: 'You are looking at a sample business. None of this is real.', al_dm_off: 'Remove the example', al_dm_off_p: 'The list goes back to how it was.',
        al_dm_toast: 'This is an example: nothing is requested here.', al_dm_sheet: 'This is an example: your name and phone are not sent, and no real business is added.',
        al_cnt1: '1 business', al_cnt: '{n} businesses', al_clear: 'Clear filters', al_f_offers: 'With offers',
        // the small card, the promotions icon and a business's space (2026-12-16)
        al_svc_n1: '1 service', al_svc_n: '{n} services', al_sp_open: 'Open the space of {biz}', al_pr_aria: 'Promotions from {biz}: {n}',
        al_pr_n1: 'It has 1 active promotion.', al_pr_n: 'It has {n} active promotions.', al_pr_see: 'See promotions', al_pr_more: '+{n} more', al_pr_go: 'Go to the business', al_pr_go_s: 'See its whole catalog · {svc}',
        al_sp_tab_p: 'Promotions', al_sp_tab_c: 'Catalog',
    },
};
const SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15 10"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const AGAIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
const CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>';
const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>';
const KEY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/></svg>';
const TAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>';
const STORE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3M10 20v-4h4v4"/></svg>';
const FIND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/></svg>';
window.MiAllies = function MiAllies(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ data: null, mine: [], vids: [], seq: 0, error: false, q: '', giros: [], open: {}, sel: 0, y: 0, demoMine: 0, onlyOffers: false, sp: -1, spTab: 'promos' });
    let A = fresh();
    const visible = () => !!(S.token && S.me && !S.me.mustChange);
    const shown = () => !!document.querySelector('.al-main'); // mi pantalla está en pantalla (así un dato que llega tarde no repinta otra)
    const reset = () => { const seq = A.seq + 1; A = fresh(); A.seq = seq; };

    // ---- Negocios de EJEMPLO (Daniel, 2026-12-16: «agrega el negocio solo para ver cómo se ve de prueba»; después, para probar el buscador y los filtros, son tres) ----
    // No existen en ninguna base de datos y no mandan nada al servidor: son negocios inventados, marcados «Ejemplo», para ver cómo se ve un aliado y probar la búsqueda.
    // Salen SOLO cuando no hay ningún negocio de verdad (ni para descubrir ni como aliado de esta persona) y se quitan solos en cuanto aparece uno. DEMO_ON = false los apaga por completo.
    const DEMO_ON = true;
    const isDemoId = (id) => id < 0; // las ligas de mentira son negativas: nunca chocan con una de verdad
    const demoOn = () => !!(A.data && A.data.some((a) => a.demo));
    const demoAt = (add, h, m) => { const d = new Date(); d.setDate(d.getDate() + add); if (h !== undefined) d.setHours(h, m || 0, 0, 0); return d; };
    const demoKey = (add) => { const d = demoAt(add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const langKey = () => (H.lang() === 'en' ? 'en' : 'es');
    // cada negocio de ejemplo: su número, su tipo, su color, sus nombres [es, en], sus servicios [es, en, minutos, precio] y, si tiene, una oferta
    const DEMOS = [
        {
            id: -7, giro: 'demo-beauty', primary: '#7a3b6e', name: ['Estética Ejemplo', 'Sample Salon'], giroLabel: { es: 'Belleza y cuidado personal', en: 'Beauty and personal care' },
            svcs: [['Corte de cabello', 'Haircut', 30, 180], ['Tinte', 'Hair color', 90, 650], ['Manicure', 'Manicure', 45, 220], ['Peinado', 'Styling', 40, 260]],
            offer: { svc: 2, es: ['Martes de manicure', 'Tu manicure a precio especial todos los martes.'], en: ['Manicure Tuesday', 'Your manicure at a special price every Tuesday.'], price: 150, list: 220, days: [2], remaining: 5, once: false, isNew: true },
        },
        {
            id: -8, giro: 'demo-auto', primary: '#2f5d73', name: ['Taller Ejemplo', 'Sample Garage'], giroLabel: { es: 'Automotriz', en: 'Automotive' },
            svcs: [['Cambio de aceite', 'Oil change', 30, 450], ['Revisión de frenos', 'Brake check', 45, 300], ['Alineación y balanceo', 'Alignment and balancing', 60, 600]],
            offer: null,
        },
        {
            id: -9, giro: 'demo-health', primary: '#3d7a4f', name: ['Consultorio Ejemplo', 'Sample Clinic'], giroLabel: { es: 'Salud', en: 'Health' },
            svcs: [['Consulta general', 'General checkup', 30, 400], ['Limpieza dental', 'Dental cleaning', 45, 500]],
            offer: { svc: 0, es: ['Primera consulta', 'Tu primera consulta a precio de bienvenida.'], en: ['First visit', 'Your first visit at a welcome price.'], price: 300, list: 400, days: null, remaining: null, once: true, isNew: false },
        },
    ];
    function demoAlly(d) {
        const svcs = () => d.svcs.map((s, n) => ({ id: n + 1, name: s[langKey() === 'en' ? 1 : 0], durationMin: s[2], price: s[3] }));
        return {
            demo: true, id: d.id, code: '', linkId: 0, giro: d.giro, currency: 'MXN', primary: d.primary, ink: '#ffffff', logoUrl: '', giroLabel: d.giroLabel,
            get name() { return d.name[langKey() === 'en' ? 1 : 0]; },
            get services() { return svcs(); },
            get offers() {
                const o = d.offer; if (!o) return [];
                const k = langKey();
                return [{ id: 1, serviceId: o.svc + 1, serviceName: svcs()[o.svc].name, title: o[k][0], description: o[k][1], price: o.price, listPrice: o.list, days: o.days || [], to: o.days ? demoKey(30) : '', once: o.once, remaining: o.remaining, isNew: o.isNew, seen: true }];
            },
        };
    }
    // lo que «ya es tuyo» de un negocio de ejemplo: una cita para mañana, tres visitas, su favorito y su oferta (todo inventado, y siempre con fechas de hoy en adelante)
    function demoMine(a) {
        const s = a.services; const who = 'Laura'; const third = s[Math.min(2, s.length - 1)];
        return {
            linkId: a.id, demo: true, currency: a.currency, upcoming: 1,
            next: { date: demoKey(1), time: '10:30', startsAt: demoAt(1, 10, 30).toISOString(), serviceName: s[0].name, staffName: who, siteName: '', status: 'confirmed' },
            visits: 3, lastDate: demoKey(-21), favorite: s[0].name, since: demoAt(-120).toISOString(),
            history: [{ date: demoKey(-21), serviceName: s[0].name, staffName: who, status: 'done' }, { date: demoKey(-49), serviceName: third.name, staffName: '', status: 'done' }, { date: demoKey(-77), serviceName: s[0].name, staffName: who, status: 'cancelled' }],
            services: s, again: { serviceId: s[0].id, name: s[0].name, price: s[0].price, staffId: 0, staffName: who, durationMin: s[0].durationMin }, offers: a.offers,
        };
    }
    // se llama cada vez que llega la lista de verdad: si no hay nada real, los ejemplos se suman; si ya hay algo, se van
    function injectDemo() {
        const real = ((S.me && S.me.links) || []).length;
        if (!DEMO_ON || !A.data || A.data.length || real) { A.demoMine = 0; return; }
        DEMOS.forEach((d) => { const a = demoAlly(d); a.linkId = A.demoMine === d.id ? d.id : 0; A.data.push(a); });
    }
    const demoBanner = () => `<section class="al-dm-banner" role="note"><p>${esc(T('al_dm_banner'))}</p><button type="button" class="mi-btn ghost small" data-act="al-dm-off">${esc(T('al_dm_off'))}</button></section>`;
    const demoNote = () => `<p class="al-dm-note">${esc(T('al_dm_note'))}</p>`;
    // «Pedir» en un ejemplo: lo vuelve «aliado» solo en pantalla (sin pedirle nada al servidor); uno a la vez
    function demoAdd(a) {
        A.data.forEach((x) => { if (x.demo) x.linkId = 0; });
        a.linkId = a.id; A.demoMine = a.id;
        S.modal = null; A.sel = 0; A.sp = -1; H.render(); window.scrollTo(0, 0);
    }
    function demoOff() {
        A.data.forEach((x) => { if (x.demo) x.linkId = 0; });
        A.demoMine = 0; A.sel = 0; H.render(); window.scrollTo(0, 0);
    }

    // ---- formato ----
    const money = (price, currency) => { const n = Number(price) || 0; if (n <= 0) return ''; try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: currency || 'MXN', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); } catch { return `$${n}`; } };
    const dur = (min) => { const n = Math.round(Number(min) || 0); if (n <= 0) return ''; if (n < 60) return T('al_min', { n }); return n % 60 ? T('al_hour_min', { h: Math.floor(n / 60), m: n % 60 }) : T('al_hour', { n: n / 60 }); };
    const meta = (s, currency) => [dur(s.durationMin), money(s.price, currency)].filter(Boolean).join(' · ');
    const giroText = (a) => (a.giroLabel && a.giroLabel[H.lang()]) || '';
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    const pad = (n) => String(n).padStart(2, '0');
    const parseDay = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null; };
    const todayKey = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
    const dayDiff = (d) => { const a = parseDay(d); const b = parseDay(todayKey()); return a && b ? Math.round((a - b) / 864e5) : NaN; };
    const shortDay = (d) => { const x = parseDay(d); if (!x) return ''; const opts = { day: 'numeric', month: 'short', timeZone: 'UTC' }; if (x.getUTCFullYear() !== new Date().getFullYear()) opts.year = 'numeric'; return x.toLocaleDateString(H.locale(), opts); };
    const dayWord = (d) => { const n = dayDiff(d); if (n === 0) return T('al_today'); if (n === 1) return T('al_tomorrow'); const x = parseDay(d); return x ? cap(x.toLocaleDateString(H.locale(), { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })) : ''; };
    const whenText = (a) => `${dayWord(a.date)} · ${H.fmtTime(a.time)}`;
    const sinceText = (iso) => { const t = Date.parse(String(iso || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(iso || '')) ? '' : 'Z')); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { month: 'long', year: 'numeric' }); };
    const countdown = (startsAt) => {
        const ms = Date.parse(startsAt) - Date.now(); if (!Number.isFinite(ms) || ms <= 0) return '';
        const min = Math.round(ms / 60000); if (min < 60) return T('al_in_min', { n: Math.max(1, min) });
        const h = Math.round(min / 60); if (h < 36) return T('al_in_h', { n: h });
        const d = Math.round(h / 24); return T(d === 1 ? 'al_in_d1' : 'al_in_d', { n: d });
    };

    // ---- Ofertas de mis aliados ----
    const dayNames = (days) => {
        const names = days.map((d) => new Date(Date.UTC(2024, 0, d)).toLocaleDateString(H.locale(), { weekday: 'long', timeZone: 'UTC' })); // el 1 de enero de 2024 fue lunes: 1 = lunes … 7 = domingo
        try { return new Intl.ListFormat(H.locale(), { style: 'long', type: 'conjunction' }).format(names); } catch { return names.join(', '); }
    };
    const offerPrice = (o, currency) => (o.price > 0 ? money(o.price, currency) : T('al_o_free'));
    const wasText = (o, currency) => { const w = money(o.listPrice, currency); return w ? T('al_o_was', { price: w }) : ''; };
    const offerRules = (o) => {
        const r = [];
        if (o.days && o.days.length) r.push(T('al_o_only', { days: dayNames(o.days) }));
        if (o.to) r.push(T('al_o_until', { date: shortDay(o.to) }));
        if (o.once) r.push(T('al_o_once'));
        if (o.remaining !== null && o.remaining !== undefined) r.push(T(o.remaining === 1 ? 'al_o_left1' : 'al_o_left', { n: o.remaining }));
        return r;
    };
    const offersOf = (st) => (st && st.offers) || [];
    // las ofertas de todos mis aliados, con la marca de su negocio; las nuevas primero
    function allOffers() {
        const out = [];
        rows().forEach((r) => { offersOf(r.st).forEach((o) => out.push({ o, l: r.l, cur: r.st.currency })); });
        return out.sort((a, b) => Number(!!b.o.isNew) - Number(!!a.o.isNew));
    }
    // al abrir a un aliado (o pedir con su oferta) sus ofertas nuevas se dan por vistas: el aviso de la campana deja de salir. Es un solo aviso por oferta y nunca lleva el precio.
    const markSeen = (linkId) => {
        if (isDemoId(linkId)) return; // el ejemplo no le avisa nada al servidor
        offersOf(mineBy()[linkId]).filter((o) => !o.seen).forEach((o) => { o.seen = true; o.isNew = false; H.api('POST', `/offers/${o.id}/seen`, {}).catch(() => { /* se vuelve a intentar la próxima vez que la abra */ }); });
    };
    // «ally» (el número del negocio en la lista de descubrir): si viene, el botón pide con la hoja de «Pedir»; si no, abre la agenda de un aliado que ya es tuyo
    function offerCard(o, l, cur, withBiz, ally) {
        const rules = offerRules(o); const was = wasText(o, cur);
        return `<article class="al-off">`
            + (withBiz ? `<div class="al-off-biz" ${brand(l)}>${logo(l)}<b>${esc(l.name)}</b></div>` : '')
            + `<div class="al-off-top"><b class="al-off-t">${esc(o.title)}</b>${o.isNew ? `<span class="al-tag">${esc(T('al_o_new'))}</span>` : ''}</div>`
            + (o.description ? `<p class="al-off-d">${esc(o.description)}</p>` : '')
            + `<div class="al-off-p"><strong>${esc(offerPrice(o, cur))}</strong>${was ? `<s>${esc(was)}</s>` : ''}<small>${esc(o.serviceName)}</small></div>`
            + (rules.length ? `<ul class="al-off-r">${rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '')
            + `<button type="button" class="mi-btn al-off-go" ${ally === undefined ? `data-act="al-offer" data-link="${l.id}"` : `data-act="al-ask" data-ally="${ally}"`} data-svc="${o.serviceId}" data-offer="${o.id}">${esc(T('al_o_ask'))}</button></article>`;
    }
    // la franja de la tarjeta de un aliado: su oferta más reciente (y cuántas más hay); tocarla abre la pantalla del aliado
    function offerStrip(l, st) {
        const offs = offersOf(st); if (!offs.length) return '';
        const o = offs[0]; const was = wasText(o, st.currency);
        return `<button type="button" class="al-ostrip" data-act="al-open" data-link="${l.id}"><span class="al-otag">${TAG}</span><span class="al-ot2"><b>${esc(o.title)}</b><small>${esc([offerPrice(o, st.currency), was].filter(Boolean).join(' · '))}</small></span>`
            + `${offs.length > 1 ? `<span class="al-pill2">${esc(T('al_o_chip', { n: offs.length }))}</span>` : ''}<i class="al-chev">${CHEV}</i></button>`;
    }
    function offersSection() {
        const all = allOffers(); if (!all.length) return '';
        const open = !!A.open.offers; const list = open ? all : all.slice(0, 3);
        return `<section class="al-block al-offers" aria-label="${esc(T('al_o_h'))}">${sec(T('al_o_h'), T(all.length === 1 ? 'al_o_n1' : 'al_o_n', { n: all.length }))}<div class="al-off-list">${list.map((x) => offerCard(x.o, x.l, x.cur, true)).join('')}</div>`
            + `${all.length > 3 ? `<button type="button" class="al-link" data-act="al-offers-more" aria-expanded="${open}">${esc(open ? T('al_less') : T('al_o_more', { n: all.length }))}</button>` : ''}<p class="al-nc">${SHIELD}<span>${esc(T('al_o_pay'))}</span></p></section>`;
    }

    // ---- carga: cada vez que se abre la pestaña se vuelve a pedir (así la cita, las visitas y los servicios son los de hoy) ----
    async function load() {
        const seq = ++A.seq; A.error = false;
        let data = null; let mine = [];
        try { const out = await H.api('GET', '/allies'); data = out.allies || []; mine = out.mine || []; } catch (e) { if (H.fail(e, true)) return; A.error = true; }
        if (seq !== A.seq) return; // llegó otra lectura después: esta ya no vale
        if (data) { A.data = data; A.mine = mine; injectDemo(); }
        const L = H.learn();
        if (L && L.visible()) { try { const v = await H.api('GET', '/learn'); if (seq === A.seq) A.vids = v.videos || []; } catch { /* sin videos por ahora: se queda con lo que había */ } } else A.vids = [];
        if (seq !== A.seq) return;
        if (shown()) H.render();
    }
    const enter = (keep) => { if (!keep) { A.sel = 0; A.sp = -1; } load(); };
    // se agregó o se quitó un negocio: si el aliado abierto ya no está, se regresa a la lista, y todo se vuelve a leer
    function afterLinks() { A.sp = -1; if (A.sel && !(S.me.links || []).some((l) => l.id === A.sel)) A.sel = 0; load(); }

    // ---- piezas ----
    const demoAllyNow = () => (A.demoMine && A.data ? A.data.find((a) => a.demo && a.id === A.demoMine) : null); // el negocio de ejemplo, ya como aliado en pantalla
    const links = () => { const real = (S.me && S.me.links) || []; const d = demoAllyNow(); return d ? real.concat([d]) : real; };
    const mineBy = () => { const m = {}; A.mine.forEach((x) => { m[x.linkId] = x; }); const d = demoAllyNow(); if (d) m[d.id] = demoMine(d); return m; };
    // los aliados con su cita más próxima primero; después, en el orden que la persona eligió; los que ya no están disponibles al final
    function rows() {
        const by = mineBy(); const order = H.person().order || [];
        const rank = (l) => { const i = order.indexOf(l.id); return i < 0 ? 1e6 + l.id : i; };
        const when = (r) => (r.st && r.st.next ? Date.parse(r.st.next.startsAt) : Infinity);
        return links().map((l) => ({ l, st: by[l.id] || null })).sort((a, b) => {
            const ua = a.st ? 0 : 1; const ub = b.st ? 0 : 1; if (ua !== ub) return ua - ub;
            const wa = when(a); const wb = when(b); if (wa !== wb) return wa < wb ? -1 : 1;
            return rank(a.l) - rank(b.l);
        });
    }
    const brand = (l) => `style="--b:${esc(l.primary || '#5d6673')};--bi:${esc(l.ink || '#ffffff')}"`;
    const initial = (l) => esc((Array.from(l.name || '?')[0] || '?').toUpperCase());
    const logo = (l, big) => `<span class="al-logo${big ? ' big' : ''}" aria-hidden="true">${l.logoUrl ? `<img src="${esc(l.logoUrl)}" alt="">` : initial(l)}</span>`;
    const hiddenIds = () => ((H.person() && H.person().hidden) || []);
    const sec = (title, right) => `<div class="al-sec"><h2>${esc(title)}</h2>${right ? `<span>${esc(right)}</span>` : ''}</div>`;
    const pillOf = (st) => {
        if (st.next) { const n = dayDiff(st.next.date); return n === 0 ? T('al_p_today') : n === 1 ? T('al_p_tomorrow') : T('al_p_date', { date: shortDay(st.next.date) }); }
        return !st.visits && !st.history.length ? T('al_new') : '';
    };
    const newVideos = () => { const L = H.learn(); return L && L.visible() ? L.newCount() : 0; };

    function chips(rs) {
        const up = rs.reduce((n, r) => n + (r.st ? r.st.upcoming : 0), 0); const nv = newVideos();
        const items = [T(rs.length === 1 ? 'al_n1' : 'al_n', { n: rs.length })];
        if (up) items.push(T(up === 1 ? 'al_c1' : 'al_c', { n: up }));
        if (nv) items.push(T(nv === 1 ? 'al_v1' : 'al_v', { n: nv }));
        const no = allOffers().length; if (no) items.push(T(no === 1 ? 'al_o_chip1' : 'al_o_chip', { n: no }));
        return `<ul class="al-chips" aria-label="${esc(T('al_sum'))}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    }
    function spotlight(rs) {
        const r = rs.find((x) => x.st && x.st.next); if (!r) return '';
        const n = r.st.next; const cd = countdown(n.startsAt);
        const who = n.staffName ? ` · ${T('al_with', { name: n.staffName })}` : '';
        return `<section class="al-next" ${brand(r.l)} aria-label="${esc(T('al_next'))}"><span class="al-lbl">${esc(T('al_next'))}</span>`
            + `<div class="al-when"><b>${esc(whenText(n))}</b>${cd ? `<span class="al-in">${esc(cd)}</span>` : ''}</div><p>${esc(n.serviceName)}${esc(who)}</p>`
            + `<div class="al-row"><small>${esc([r.l.name, n.siteName].filter(Boolean).join(' · '))}</small><button type="button" class="al-on" data-act="al-app" data-link="${r.l.id}">${esc(T('al_see'))}</button></div></section>`;
    }
    function allyCard(l, st) {
        if (!st) { // el negocio ya no está disponible: solo se puede quitar
            return `<article class="al-mine off"><div class="al-hd static" ${brand(l)}>${logo(l)}<div class="al-nm"><b>${esc(l.name)}</b><small>${esc(T('al_gone'))}</small></div></div>`
                + `<div class="al-acts"><button type="button" class="mi-btn danger small" data-act="remove-ask" data-id="${l.id}">${esc(T('remove'))}</button></div></article>`;
        }
        const pill = pillOf(st); const off = hiddenIds().includes(l.id);
        const sub = [giroText(l), st.since ? T('al_since', { date: sinceText(st.since) }) : ''].filter(Boolean).join(' · ');
        const head = `<button type="button" class="al-hd" ${brand(l)} data-act="al-open" data-link="${l.id}">${logo(l)}<span class="al-nm"><b>${esc(l.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`
            + `${pill ? `<span class="al-pill">${esc(pill)}</span>` : ''}${off ? `<span class="al-pill">${esc(T('hiddenTag'))}</span>` : ''}<i class="al-chev">${CHEV}</i></button>`;
        const first = st.services[0];
        const dts = H.dates && H.dates(); const dateRibbon = dts ? dts.allyRibbon(l.id) : ''; // la fecha especial de este negocio, si hoy tiene una
        const facts = st.visits > 0
            ? `<dl class="al-facts"><div><dt>${esc(T('al_f_visits'))}</dt><dd>${st.visits}</dd></div><div><dt>${esc(T('al_f_last'))}</dt><dd>${esc(shortDay(st.lastDate))}</dd></div><div><dt>${esc(T('al_f_fav'))}</dt><dd>${esc(st.favorite || '—')}</dd></div></dl>`
            : `<dl class="al-facts two"><div><dt>${esc(T('al_f_visits'))}</dt><dd>0</dd></div>${first ? `<div><dt>${esc(T('al_f_start'))}</dt><dd>${esc(first.name)}${meta(first, st.currency) ? `<small>${esc(meta(first, st.currency))}</small>` : ''}</dd></div>` : ''}</dl>`;
        const a = st.again; const price = a ? money(a.price, st.currency) : '';
        const primary = a
            ? `<button type="button" class="mi-btn al-again" data-act="al-again" data-link="${l.id}" data-svc="${a.serviceId}" data-staff="${a.staffId || 0}">${AGAIN}<span>${esc(T('al_again_one', { svc: a.name }))}${price ? ` · ${esc(price)}` : ''}</span></button><button type="button" class="mi-btn ghost" data-act="al-app" data-link="${l.id}" aria-label="${esc(T('al_open_of', { biz: l.name }))}">${esc(T('al_open_app'))}</button>`
            : `<button type="button" class="mi-btn al-wide" data-act="al-app" data-link="${l.id}">${esc(T(st.visits ? 'al_book' : 'al_first'))}</button>`;
        return `<article class="al-mine">${head}${dateRibbon}${facts}${offerStrip(l, st)}<div class="al-acts${a ? '' : ' one'}">${primary}</div></article>`;
    }
    function videosSection() {
        const L = H.learn(); if (!(L && L.visible())) return '';
        const nv = L.newCount();
        const top = A.vids.slice().sort((x, y) => Number(!!y.isNew) - Number(!!x.isNew)).slice(0, 2);
        const head = sec(T('al_h_vids'), nv ? T(nv === 1 ? 'al_v1' : 'al_v', { n: nv }) : '');
        if (!top.length) return `<section class="al-block">${head}<div class="mi-list">${H.learnTile()}</div></section>`;
        return `<section class="al-block">${head}<div class="al-card flat">${top.map((v) => vidRow(v, true)).join('')}<button type="button" class="al-link" data-act="al-videos" data-link="0">${esc(T('al_v_all'))}</button></div></section>`;
    }
    const vidRow = (v, withBiz) => `<button type="button" class="al-vid" data-act="al-videos" data-link="${v.linkId}"><span class="al-play">${PLAY}</span><span class="al-vt"><b>${esc(v.title)}</b>${withBiz ? `<small>${esc(v.businessName)}</small>` : ''}</span>${v.isNew ? `<span class="al-tag">${esc(T('al_v_tag'))}</span>` : ''}</button>`;

    // ---- «Descubre más aliados»: los que todavía no son tuyos ----
    // el buscador (nombre, tipo de negocio, servicio u oferta; sin importar mayúsculas ni acentos) y los filtros (tipo de negocio y «Con ofertas») trabajan juntos
    const lc = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const filtering = () => !!(A.q.trim() || A.giros.length || A.onlyOffers);
    const matches = (a) => {
        if (A.giros.length && !A.giros.includes(a.giro)) return false; // varios tipos a la vez: sale el negocio que sea de CUALQUIERA de los escogidos
        if (A.onlyOffers && !(a.offers || []).length) return false;
        const q = lc(A.q.trim()); if (!q) return true;
        return lc(a.name).includes(q) || lc(giroText(a)).includes(q) || a.services.some((s) => lc(s.name).includes(q)) || (a.offers || []).some((o) => lc(o.title).includes(q));
    };
    const discoverList = () => A.data.map((a, i) => ({ a, i })).filter((x) => !x.a.linkId);
    // un botón-etiqueta de los filtros (y de las pestañas del espacio de un negocio)
    const chip = (on, act, extra, label, n) => `<button type="button" class="al-chip${on ? ' on' : ''}" data-act="${act}"${extra} aria-pressed="${on}">${esc(label)}${n ? `<small>${n}</small>` : ''}</button>`;
    // La tarjeta de un negocio para descubrir (Daniel, 2026-12-16): chica, en una fila. Tocarla abre el ESPACIO del negocio; el icono de promociones (si tiene) deja escoger entre verlas o ir al negocio.
    function card(a, i) {
        const q = lc(A.q.trim()); const offs = a.offers || [];
        const hit = q ? (a.services.find((s) => lc(s.name).includes(q)) || null) : null; // si se buscó un servicio o una oferta, se ve cuál fue
        const hitOff = q && !hit ? (offs.find((o) => lc(o.title).includes(q)) || null) : null;
        const nSvc = a.services.length;
        const sub = [giroText(a), T(nSvc === 1 ? 'al_svc_n1' : 'al_svc_n', { n: nSvc })].filter(Boolean).join(' · ');
        const hitLine = hit ? `<small class="al-dc-hit">${esc([hit.name, meta(hit, a.currency)].filter(Boolean).join(' · '))}</small>`
            : hitOff ? `<small class="al-dc-hit">${esc([hitOff.title, offerPrice(hitOff, a.currency)].join(' · '))}</small>` : '';
        const promo = offs.length ? `<button type="button" class="al-dc-promo" data-act="al-promo" data-ally="${i}" aria-label="${esc(T('al_pr_aria', { biz: a.name, n: offs.length }))}">${TAG}<em>${offs.length}</em></button>` : '';
        return `<article class="al-dc"><button type="button" class="al-dc-main" data-act="al-space" data-ally="${i}" aria-label="${esc(T('al_sp_open', { biz: a.name }))}">${H.svcLogo(a)}`
            + `<span class="al-dc-tx"><b>${esc(a.name)}${a.demo ? ` <span class="al-tag al-demo-tag">${esc(T('al_dm_tag'))}</span>` : ''}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${hitLine}</span>${promo ? '' : `<i class="al-chev">${CHEV}</i>`}</button>${promo}</article>`;
    }
    // La hoja del icono de promociones: o ves sus promociones, o vas al negocio a ver todo su catálogo (los dos abren su espacio; cambia la pestaña)
    function promoSheet(m) {
        const a = A.data && A.data[m.ally]; const offs = (a && a.offers) || []; if (!a || !offs.length) return '';
        const o = offs[0]; const nSvc = a.services.length;
        const first = [o.title, offerPrice(o, a.currency)].join(' · ') + (offs.length > 1 ? ` · ${T('al_pr_more', { n: offs.length - 1 })}` : '');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal al-sheet" role="dialog" aria-modal="true" aria-labelledby="al-sh-t"><h2 id="al-sh-t">${esc(a.name)}</h2>`
            + `<p class="mi-muted" style="margin:0">${esc(T(offs.length === 1 ? 'al_pr_n1' : 'al_pr_n', { n: offs.length }))}</p>`
            + `<div class="al-opts"><button type="button" class="al-opt" data-act="al-promo-go" data-ally="${m.ally}" data-t="promos" data-al-first><span class="al-oi al-oi-offer">${TAG}</span><span class="al-ot"><b>${esc(T('al_pr_see'))}</b><small>${esc(first)}</small></span><i class="al-chev">${CHEV}</i></button>`
            + `<button type="button" class="al-opt" data-act="al-promo-go" data-ally="${m.ally}" data-t="catalog"><span class="al-oi">${STORE}</span><span class="al-ot"><b>${esc(T('al_pr_go'))}</b><small>${esc(T('al_pr_go_s', { svc: T(nSvc === 1 ? 'al_svc_n1' : 'al_svc_n', { n: nSvc }) }))}</small></span><i class="al-chev">${CHEV}</i></button></div>`
            + `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('al_sh_cancel'))}</button></div></div></div>`;
    }
    // El ESPACIO de un negocio para descubrir: su portada con su marca, y dos pestañas, «Promociones» (si tiene) y «Catálogo» (todo lo que ofrece); de ahí se pide con la misma hoja de siempre
    function space(a, i) {
        const offs = a.offers || []; const tab = offs.length && A.spTab !== 'catalog' ? 'promos' : 'catalog';
        const back = `<div class="al-back"><button type="button" class="mi-btn ghost small" data-act="al-back">‹ ${esc(T('navAllies'))}</button></div>`;
        const hero = `<section class="al-hero2" ${brand(a)}><div class="al-h2top">${logo(a, true)}<div><h2>${esc(a.name)}</h2>${giroText(a) ? `<small>${esc(giroText(a))}</small>` : ''}</div></div></section>`;
        const tabs = offs.length ? `<div class="al-fil al-sp-tabs" role="group" aria-label="${esc(a.name)}">${chip(tab === 'promos', 'al-sp-tab', ' data-t="promos"', T('al_sp_tab_p'), offs.length)}${chip(tab === 'catalog', 'al-sp-tab', ' data-t="catalog"', T('al_sp_tab_c'), a.services.length)}</div>` : '';
        const panel = tab === 'promos'
            ? `<section class="mi-card al-offcard"><div class="al-off-list">${offs.map((o) => offerCard(o, a, a.currency, false, i)).join('')}</div><p class="al-nc">${SHIELD}<span>${esc(T('al_o_pay'))}</span></p></section>`
            : `<section class="mi-card"><ul class="al-svcs">${a.services.map((s) => `<li><div class="al-st"><b>${esc(s.name)}</b>${meta(s, a.currency) ? `<small>${esc(meta(s, a.currency))}</small>` : ''}</div><button type="button" class="mi-btn al-ask" data-act="al-ask" data-ally="${i}" data-svc="${s.id}" aria-label="${esc(T('al_ask_for', { svc: s.name, biz: a.name }))}">${esc(T('al_ask'))}</button></li>`).join('')}</ul></section>`;
        return `${back}${hero}${a.demo ? demoNote() : ''}${tabs}${panel}${note()}`;
    }
    function listHtml() {
        const disc = discoverList();
        if (!disc.length) return `<p class="mi-empty">${esc(A.data.length ? T('al_disc_mine') : T('al_empty'))}${A.data.length ? '' : `<br>${esc(T('al_empty_p'))}`}</p>`;
        const shownAllies = disc.filter((x) => matches(x.a));
        // con una búsqueda o un filtro puesto: cuántos negocios salieron y una forma rápida de quitarlo todo
        const bar = filtering() ? `<div class="al-count"><span role="status">${esc(T(shownAllies.length === 1 ? 'al_cnt1' : 'al_cnt', { n: shownAllies.length }))}</span><button type="button" class="al-link" data-act="al-clear">${esc(T('al_clear'))}</button></div>` : '';
        if (!shownAllies.length) return `${bar}<p class="mi-empty">${esc(T('al_none'))}</p>`;
        return `${bar}<div class="al-list">${shownAllies.map((x) => card(x.a, x.i)).join('')}</div>`;
    }
    // el buscador y los filtros: salen siempre que haya negocios que descubrir (si no hay ninguno, no hay nada que buscar). Los filtros: «Todos», «Con ofertas» y cada tipo de negocio, con cuántos hay
    function tools() {
        const disc = discoverList(); if (!disc.length) return '';
        const giros = []; disc.forEach((x) => { const g = giros.find((y) => y.id === x.a.giro); if (g) g.n += 1; else giros.push({ id: x.a.giro, label: giroText(x.a), n: 1 }); });
        const offN = disc.filter((x) => (x.a.offers || []).length).length;
        const search = `<div class="al-qbox"><i aria-hidden="true">${FIND}</i><input id="mi-al-q" type="search" data-al="q" placeholder="${esc(T('al_search'))}" aria-label="${esc(T('al_search'))}" maxlength="40" autocomplete="off" enterkeyhint="search" value="${esc(A.q)}"></div>`;
        const fil = giros.length >= 2 || offN
            ? `<div class="al-fil" role="group" aria-label="${esc(T('al_giro'))}">${chip(!A.giros.length && !A.onlyOffers, 'al-giro', ' data-g="all"', T('al_all'), disc.length)}`
                + `${offN ? chip(A.onlyOffers, 'al-offers-only', '', T('al_f_offers'), offN) : ''}`
                + `${giros.length >= 2 ? giros.map((g) => chip(A.giros.includes(g.id), 'al-giro', ` data-g="${esc(g.id)}"`, g.label || g.id, g.n)).join('') : ''}</div>`
            : '';
        return `<div class="al-tools">${search}${fil}</div>`;
    }
    // «inline»: con el buscador dentro de la sección (cuando ya tienes aliados); sin él, el buscador va hasta arriba de la pantalla (ver welcome)
    function discover(inline) {
        return `<section class="al-block" id="al-disc" tabindex="-1">${sec(T('al_h_disc'))}${inline ? `<p class="al-hp">${esc(T('al_p'))}</p>${tools()}` : ''}<div id="al-list">${listHtml()}</div></section>`;
    }
    const note = () => `<p class="al-nc">${SHIELD}<span>${esc(T('al_nc'))}</span></p>`;
    const main = (inner) => `<main class="mi-main al-main" aria-label="${esc(T('al_region'))}">${inner}</main>`;

    // ---- sin ningún aliado todavía: la bienvenida chica, el buscador con sus filtros hasta arriba, «Tengo su código» y los negocios para descubrir ----
    function welcome() {
        const logos = A.data.slice(0, 1).map((a) => `<span class="al-bubble" ${brand(a)}>${logo(a)}</span>`).join('');
        // la «solicitud» (Daniel, 2026-12-16): en vez de un renglón, una tarjeta que dice para qué sirve agregar tu negocio (citas, historial, pedir de nuevo, ofertas) y el botón «Tengo su código». Con el formulario abierto, el formulario ocupa su lugar; mientras se busca o se filtra, se esconde para que los resultados queden justo debajo de los filtros
        const perks = [[CAL, 'al_rq_b1'], [CLOCK, 'al_rq_b2'], [AGAIN, 'al_rq_b3'], [TAG, 'al_rq_b4']].map(([ic, k]) => `<li><i aria-hidden="true">${ic}</i><span><b>${esc(T(k))}</b><small>${esc(T(`${k}_s`))}</small></span></li>`).join('');
        const code = S.addOpen ? '' : `<section class="al-rq" aria-labelledby="al-rq-t"${filtering() ? ' hidden' : ''}><div class="al-rq-hd"><span class="al-rq-ic" aria-hidden="true">${KEY}</span><div><small class="al-rq-eye">${esc(T('al_rq_eye'))}</small><h3 id="al-rq-t">${esc(T('al_rq_h'))}</h3></div></div>`
            + `<p class="al-rq-p">${esc(T('al_rq_p'))}</p><ul class="al-rq-grid">${perks}</ul><button type="button" class="mi-btn block" data-act="al-add">${esc(T('al_e_code'))}</button><p class="al-rq-hint">${esc(T('al_rq_pin'))}</p></section>`;
        return `<section class="al-welcome">${logos ? `<div class="al-stack" aria-hidden="true">${logos}</div>` : ''}<div class="al-wtxt"><h2>${esc(T('al_e_h'))}</h2><p>${esc(T('al_e_p'))}</p></div></section>${tools()}${code}${S.addOpen ? H.addBlock() : ''}`;
    }

    // ---- la pantalla principal ----
    function home() {
        const rs = rows();
        if (!rs.length) return main(`${welcome()}${discover(false)}${note()}`);
        return main(`${A.demoMine ? demoBanner() : ''}${chips(rs)}${spotlight(rs)}<section class="al-block">${sec(T('al_h_mine'))}<div class="al-mine-list">${rs.map((r) => allyCard(r.l, r.st)).join('')}</div></section>${offersSection()}${videosSection()}${discover(true)}${H.addBlock()}${note()}`);
    }

    // ---- la pantalla de UN aliado ----
    function detail(l) {
        const st = mineBy()[l.id] || null; const off = hiddenIds().includes(l.id);
        const back = `<div class="al-back"><button type="button" class="mi-btn ghost small" data-act="al-back">‹ ${esc(T('navAllies'))}</button></div>`;
        const sub = [giroText(l), st && st.since ? T('al_since', { date: sinceText(st.since) }) : ''].filter(Boolean).join(' · ');
        const hero = `<section class="al-hero2" ${brand(l)}><div class="al-h2top">${logo(l, true)}<div><h2>${esc(l.name)}</h2>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>${st ? `<button type="button" class="al-on block" data-act="al-app" data-link="${l.id}">${esc(T('al_d_open'))}</button>` : `<p class="al-gone">${esc(T('al_gone'))}</p>`}</section>`;
        let body = '';
        if (st) {
            const dts = H.dates && H.dates();
            if (dts) body += dts.allyBanner(l.id); // la fecha especial de este negocio, arriba de todo
            if (st.next) {
                const n = st.next;
                body += `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_next'))}</h3><div class="al-line"><div><b>${esc(whenText(n))}</b><small>${esc([n.serviceName, n.staffName ? T('al_with', { name: n.staffName }) : '', n.siteName].filter(Boolean).join(' · '))}</small></div><span class="mi-status ${esc(n.status)}">${esc(T(`st_${n.status}`))}</span></div></section>`;
            }
            const offs = offersOf(st);
            if (offs.length) body += `<section class="mi-card al-offcard"><h3 class="al-h3">${esc(T('al_o_of', { biz: l.name }))}</h3><div class="al-off-list">${offs.map((o) => offerCard(o, l, st.currency, false)).join('')}</div><p class="al-nc">${SHIELD}<span>${esc(T('al_o_pay'))}</span></p></section>`;
            if (st.again) {
                const a = st.again; const price = money(a.price, st.currency);
                body += `<section class="mi-card al-again-card"><h3 class="al-h3">${esc(T('al_d_again'))}</h3><p class="mi-muted" style="margin:0">${esc(T('al_d_again_p'))}</p>`
                    + `<div class="al-line"><div><b>${esc(a.name)}</b><small>${esc([a.staffName ? T('al_with', { name: a.staffName }) : '', dur(a.durationMin)].filter(Boolean).join(' · '))}</small></div>${price ? `<b>${esc(price)}</b>` : ''}</div>`
                    + `<button type="button" class="mi-btn block al-again" data-act="al-again" data-link="${l.id}" data-svc="${a.serviceId}" data-staff="${a.staffId || 0}">${AGAIN}<span>${esc(T('al_d_pick'))}</span></button></section>`;
            }
            const hist = st.history.map((h) => `<li class="al-hrow"><div><b>${esc(shortDay(h.date))} · ${esc(h.serviceName)}</b>${h.staffName ? `<small>${esc(h.staffName)}</small>` : ''}</div><span class="al-sc ${h.status === 'done' ? 'ok' : 'no'}">${esc(T(h.status === 'done' ? 'al_st_done' : 'al_st_cancelled'))}</span></li>`).join('');
            const facts = st.visits > 0 ? `<dl class="al-facts"><div><dt>${esc(T('al_f_visits'))}</dt><dd>${st.visits}</dd></div><div><dt>${esc(T('al_f_last'))}</dt><dd>${esc(shortDay(st.lastDate))}</dd></div><div><dt>${esc(T('al_f_fav'))}</dt><dd>${esc(st.favorite || '—')}</dd></div></dl>` : '';
            body += `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_hist'))}</h3>${facts}${hist ? `<ul class="al-hlist">${hist}</ul>` : `<p class="mi-muted" style="margin:0">${esc(T('al_d_hist_none'))}</p>`}</section>`;
            if (st.services.length) {
                const key = `s${l.id}`; const many = st.services.length > 3; const open = !!A.open[key];
                const list = open || !many ? st.services : st.services.slice(0, 3);
                body += `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_svcs'))}</h3><ul class="al-svcs">${list.map((s) => `<li><div class="al-st"><b>${esc(s.name)}</b>${meta(s, st.currency) ? `<small>${esc(meta(s, st.currency))}</small>` : ''}</div><button type="button" class="mi-btn al-ask" data-act="al-svc" data-link="${l.id}" data-svc="${s.id}" aria-label="${esc(T('al_ask_for', { svc: s.name, biz: l.name }))}">${esc(T('al_ask'))}</button></li>`).join('')}</ul>`
                    + `${many ? `<button type="button" class="al-link" data-act="al-svcs-more" data-link="${l.id}" aria-expanded="${open}">${esc(open ? T('al_less') : T('al_more', { n: st.services.length }))}</button>` : ''}</section>`;
            }
            const vids = A.vids.filter((v) => v.linkId === l.id).sort((x, y) => Number(!!y.isNew) - Number(!!x.isNew));
            if (vids.length) body += `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_vids'))}</h3><div class="al-vlist">${vids.slice(0, 2).map((v) => vidRow(v, false)).join('')}</div><button type="button" class="al-link" data-act="al-videos" data-link="${l.id}">${esc(T('al_d_vall'))}</button></section>`;
        }
        const admin = l.demo ? `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_admin'))}</h3><div class="al-line"><div><b>${esc(T('al_dm_off'))}</b><small>${esc(T('al_dm_off_p'))}</small></div><button type="button" class="mi-btn ghost small" data-act="al-dm-off">${esc(T('al_dm_off'))}</button></div></section>` : `<section class="mi-card"><h3 class="al-h3">${esc(T('al_d_admin'))}</h3>`
            + (st ? `<div class="al-line"><div><b>${esc(T(off ? 'al_d_show' : 'al_d_hide'))}</b>${off ? '' : `<small>${esc(T('al_d_hide_p'))}</small>`}</div><button type="button" class="mi-btn ghost small" data-act="hide-toggle" data-id="${l.id}">${esc(T(off ? 'show' : 'hide'))}</button></div>` : '')
            + `<div class="al-line"><div><b>${esc(T('al_d_remove'))}</b></div><button type="button" class="mi-btn danger small" data-act="remove-ask" data-id="${l.id}">${esc(T('remove'))}</button></div></section>`;
        return main(`${back}${l.demo ? demoBanner() : ''}${hero}${body}${admin}`);
    }

    function view() {
        if (A.data === null) {
            return main(A.error
                ? `<div class="al-state"><p class="mi-empty">${esc(T('al_err'))}</p><button type="button" class="mi-btn block" data-act="al-retry">${esc(T('al_retry'))}</button></div>`
                : `<p class="mi-muted" style="margin:0" role="status">${esc(T('al_loading'))}</p>`);
        }
        const sel = A.sel ? links().find((l) => l.id === A.sel) : null;
        if (A.sel && !sel) A.sel = 0;
        if (sel) return detail(sel);
        const sp = A.sp >= 0 && A.data[A.sp] && !A.data[A.sp].linkId ? A.data[A.sp] : null; // el espacio de un negocio para descubrir (si ya no está, de vuelta a la lista)
        if (A.sp >= 0 && !sp) A.sp = -1;
        return sp ? main(space(sp, A.sp)) : home();
    }

    // ---- la hoja de «Pedir» (Descubre más aliados) ----
    function modal(m) {
        if (m.type === 'al-promo') return promoSheet(m);
        const a = A.data && A.data[m.ally]; const s = a && a.services.find((x) => x.id === m.svc);
        if (!a || !s) return '';
        const o = m.offer ? (a.offers || []).find((x) => x.id === m.offer) : null;
        const info = o ? [dur(s.durationMin), T('al_o_sh', { title: o.title, price: offerPrice(o, a.currency) }), wasText(o, a.currency)].filter(Boolean).join(' · ') : meta(s, a.currency);
        const body = a.demo ? T('al_dm_sheet') : T(a.linkId ? 'al_sh_old' : 'al_sh_new', { biz: a.name });
        const pin = m.needPin ? `<button type="button" class="mi-btn ghost block" data-act="al-pin" data-ally="${m.ally}">${esc(T('al_sh_pin'))}</button>` : '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal al-sheet" role="dialog" aria-modal="true" aria-labelledby="al-sh-t"><h2 id="al-sh-t">${esc(T('al_sh_t', { svc: s.name }))}</h2>`
            + `<p class="al-sh-biz"><b>${esc(a.name)}</b>${info ? ` · ${esc(info)}` : ''}</p><p class="mi-muted" style="margin:0">${esc(body)}</p><p class="al-nc">${SHIELD}<span>${esc(T('al_nc'))}</span></p>`
            + `${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}${pin}`
            + `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close"${m.busy ? ' disabled' : ''}>${esc(T('al_sh_cancel'))}</button><button type="button" class="mi-btn" data-act="al-go" data-al-first${m.busy ? ' disabled' : ''}>${esc(T(m.busy ? 'al_sh_busy' : 'al_sh_go'))}</button></div></div></div>`;
    }
    const focus = () => { const f = document.querySelector('.al-sheet [data-al-first]'); if (f && !document.querySelector('.al-sheet').contains(document.activeElement)) f.focus(); };
    async function go() {
        const m = S.modal; if (!m || m.busy) return;
        const a = A.data && A.data[m.ally]; if (!a) return;
        if (a.demo) { demoAdd(a); return; } // el ejemplo: se vuelve aliado solo en pantalla, sin pedirle nada al servidor
        m.busy = true; m.error = ''; m.needPin = false; H.render();
        try {
            let linkId = a.linkId;
            if (!linkId) linkId = (await H.link(a.code)).link.id; // el negocio todavía no la tiene: se liga con el vínculo de siempre
            await H.openBiz(linkId, m.svc, undefined, m.offer || undefined); // abre la agenda del negocio con el servicio escogido (sale de esta página)
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false;
            if (e && e.code === 'LINK_FAILED') { m.error = T('al_e_link'); m.needPin = true; } else if (e && (e.code === 'NOT_AVAILABLE' || e.code === 'NOT_FOUND')) m.error = T('al_e_gone'); else m.error = H.errText(e);
            if (S.modal === m) H.render();
        }
    }
    // «Pedir de nuevo» y «Pedir» de un aliado ya tuyo: abre la agenda del negocio con el servicio (y quien te atendió) ya escogidos; si algo falla, un aviso corto
    async function openWith(link, svc, staff, offer) {
        if (isDemoId(link)) { H.toast(T('al_dm_toast')); return; } // el ejemplo no tiene agenda de verdad
        try { await H.openBiz(link, svc, staff > 0 ? staff : undefined, offer > 0 ? offer : undefined); } catch (e) { if (H.fail(e, true)) return; H.toast(e && (e.code === 'NOT_AVAILABLE' || e.code === 'NOT_FOUND') ? T('al_e_gone') : H.errText(e)); }
    }

    // ---- clics y búsqueda ----
    // al repintar, el cursor vuelve al mismo botón (así quien usa teclado o lector de pantalla no pierde el lugar)
    const keep = (match) => { const b = [...document.querySelectorAll('.al-main button')].find(match); if (b) b.focus(); };
    async function click(act, el) {
        switch (act) {
            case 'al-open': A.y = window.scrollY || 0; A.sel = Number(el.dataset.link); H.render(); window.scrollTo(0, 0); { const b = document.querySelector('.al-back button'); if (b) b.focus({ preventScroll: true }); } markSeen(A.sel); break;
            case 'al-offer': { const link = Number(el.dataset.link); markSeen(link); await openWith(link, Number(el.dataset.svc), 0, Number(el.dataset.offer) || 0); break; } // abre su agenda con el servicio y la oferta ya escogidos
            case 'al-offers-more': A.open.offers = !A.open.offers; H.render(); keep((b) => b.dataset.act === 'al-offers-more'); break;
            case 'al-space': { A.y = window.scrollY || 0; A.sp = Number(el.dataset.ally); A.spTab = 'promos'; H.render(); window.scrollTo(0, 0); const b = document.querySelector('.al-back button'); if (b) b.focus({ preventScroll: true }); break; } // tocar la tarjeta: abre el espacio del negocio
            case 'al-promo': { const i = Number(el.dataset.ally); if (A.data && A.data[i]) { S.modal = { type: 'al-promo', ally: i }; H.render(); } break; } // el icono de promociones: ver promociones o ir al negocio
            case 'al-promo-go': { A.y = window.scrollY || 0; A.sp = Number(el.dataset.ally); A.spTab = el.dataset.t === 'catalog' ? 'catalog' : 'promos'; S.modal = null; H.render(); window.scrollTo(0, 0); const b = document.querySelector('.al-back button'); if (b) b.focus({ preventScroll: true }); break; }
            case 'al-sp-tab': A.spTab = el.dataset.t === 'catalog' ? 'catalog' : 'promos'; H.render(); keep((b) => b.dataset.act === 'al-sp-tab' && b.dataset.t === A.spTab); break;
            case 'al-back': if (!A.sel && A.sp >= 0) { const i = A.sp; A.sp = -1; H.render(); window.scrollTo(0, A.y || 0); keep((b) => b.dataset.act === 'al-space' && Number(b.dataset.ally) === i); break; } { const id = A.sel; A.sel = 0; H.render(); window.scrollTo(0, A.y || 0); keep((b) => b.dataset.act === 'al-open' && Number(b.dataset.link) === id); break; }
            case 'al-dm-off': demoOff(); break; // «Quitar el ejemplo»: el negocio vuelve a la lista de «Descubre»
            case 'al-app': if (isDemoId(Number(el.dataset.link))) { H.toast(T('al_dm_toast')); break; } await H.openBiz(Number(el.dataset.link)); break; // abre la app del negocio (el error, si hay, lo enseña mi-app.js)
            case 'al-again': case 'al-svc': await openWith(Number(el.dataset.link), Number(el.dataset.svc), Number(el.dataset.staff) || 0); break;
            case 'al-videos': H.openLearn(Number(el.dataset.link) || 0); break;
            case 'al-svcs-more': { const k = `s${el.dataset.link}`; A.open[k] = !A.open[k]; H.render(); const l = el.dataset.link; keep((b) => b.dataset.act === 'al-svcs-more' && b.dataset.link === l); break; }
            case 'al-add': S.addOpen = true; H.render(); H.focusAdd(); break; // «Tengo su código»: el formulario abierto y el cursor en el código
            case 'al-offers-only': A.onlyOffers = !A.onlyOffers; H.render(); keep((b) => b.dataset.act === 'al-offers-only'); break; // el filtro «Con ofertas»
            case 'al-clear': A.q = ''; A.giros = []; A.onlyOffers = false; H.render(); break; // «Quitar filtros»: la búsqueda y los filtros, todo
            case 'al-ask': { const i = Number(el.dataset.ally); const a = A.data && A.data[i]; if (!a) break; S.modal = { type: 'al-sheet', ally: i, svc: Number(el.dataset.svc), offer: Number(el.dataset.offer) || 0, busy: false, error: '', needPin: false }; H.render(); break; }
            case 'al-go': await go(); break;
            case 'al-pin': { const a = A.data && A.data[Number(el.dataset.ally)]; S.modal = null; if (a && a.code) H.goAdd(a.code); else H.render(); break; }
            case 'al-giro': { // cada tipo se prende y se apaga (uno o varios a la vez); «Todos» los apaga todos
                const g = el.dataset.g || 'all';
                if (g === 'all') { A.giros = []; A.onlyOffers = false; } else A.giros = A.giros.includes(g) ? A.giros.filter((x) => x !== g) : A.giros.concat(g);
                H.render(); keep((b) => b.dataset.act === 'al-giro' && (b.dataset.g || 'all') === g); break;
            }
            case 'al-retry': A.error = false; load(); H.render(); break;
            default: break;
        }
    }
    function input(event) {
        const t = event.target;
        if (!t || t.dataset.al !== 'q') return false;
        A.q = t.value; const box = document.getElementById('al-list'); if (box) box.innerHTML = listHtml();
        const rq = document.querySelector('.al-rq'); if (rq) rq.hidden = filtering(); // la «solicitud» se esconde mientras se busca
        return true;
    }
    // «Novedades» › Promociones (Daniel, 2026-12-16): las ofertas de MIS aliados se asoman ahí, sin duplicarlas; tocar una abre al negocio en Aliados. Solo lee lo que ya está cargado: newsLoad() pide a los aliados si todavía no se han pedido.
    const newsOffers = () => (visible() ? allOffers().map((x) => ({ linkId: x.l.id, biz: x.l.name, title: x.o.title, price: offerPrice(x.o, x.cur), isNew: !!x.o.isNew, mark: `<span ${brand(x.l)}>${logo(x.l)}</span>` })) : []);
    async function newsLoad() { if (!visible() || A.newsBusy || (A.data && Date.now() - (A.newsAt || 0) < 120000)) return false; A.newsBusy = true; try { await load(); A.newsAt = Date.now(); } finally { A.newsBusy = false; } return true; } // (cada 2 minutos como mucho)
    const openFromNews = (linkId) => { A.sel = Number(linkId) || 0; A.sp = -1; A.y = 0; }; // después se llama a gotoTab('allies', true): así el aliado queda abierto
    return { visible, view, enter, afterLinks, modal, focus, click, input, reset, newsOffers, newsLoad, openFromNews };
};
})();
