'use strict';
// ---------------------------------------------------------------------------
// ACTUALIZACIONES DEL SISTEMA (Daniel, 2026-12-20; maqueta «Perfil único y Actualizaciones», sección 2): la bitácora de cada cambio que se pone en producción: CUÁNDO se autorizó, QUÉ cambió y PARA QUÉ sirve.
// El equipo de SGN la lleva en la Web (Configuración SaaS › Plataforma › «Actualizaciones del sistema»); las personas de la App 2 leen una versión corta en Cuenta › «Actualizaciones».
//
//   system_updates   una actualización: título, qué cambió y beneficios (español obligatorio, inglés opcional), dónde se nota (Web / App 1 / App 2), su estado y su autorización.
//     status 'pending'   Por autorizar: solo SGN la ve.
//     status 'live'      En producción: ya está en el sistema; si SGN marcó «las personas de la App 2», ellas la leen en Cuenta › Actualizaciones.
//     status 'reverted'  Revertido: se quitó del sistema; queda escrita (las entradas NO se borran).
//
// REGLAS:
//   · Es una BITÁCORA INTERNA, no una firma electrónica ni un documento legal: «Autorizó» es texto libre (por omisión «Dirección») y las fechas las anota quien llena la entrada. Se guardan en UTC y cada pantalla las muestra en la hora del aparato.
//   · Quién la ve (lo decide quien autoriza: al ponerla en producción y después con las casillas del detalle): SGN siempre. Las personas de la App 2 SOLO si la entrada está «En producción» y SGN marcó «visible_users». La casilla «administradores de clientes» (visible_clients) guarda la decisión; todavía no hay una pantalla para esos
//     administradores que la lea (la hoja «Próximas Actualizaciones» del menú de TI de cada negocio aún es un marcador sin pantalla).
//   · Es configuración de SGN, no de una persona ni de un negocio: el Reinicio del Sistema la conserva.
//   · Texto plano (nunca HTML): cada pantalla lo escapa al pintarlo. Límites de largo en cada campo; sin números largos (tarjetas ni cuentas): aquí no se piden ni se muestran datos de pago.
//   · SIEMBRA (idempotente, por seed_key): las tres actualizaciones reales del 2026-12-20. Las horas son las de la maqueta que Daniel aprobó (hora de la Ciudad de México = UTC−6); SGN las puede corregir en la pantalla.
// ---------------------------------------------------------------------------
const TITLE_MAX = 90;
const WHAT_MAX = 600;
const BENEFIT_MAX = 160;
const BENEFITS_MAX = 6;
const NAME_MAX = 60;
const ROWS_MAX = 500;
const PUBLIC_MAX = 50;
const SCOPES = ['web', 'app1', 'app2'];
const STATUSES = ['pending', 'live', 'reverted'];
const DEFAULT_AUTHORIZER = 'Dirección';
const FUTURE_SLACK_MS = 10 * 60 * 1000; // una hora un poco adelantada del aparato no se rechaza

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
// Un texto corto de una línea: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
// Una lista de beneficios: acepta un arreglo de textos o un texto con un beneficio por renglón; devuelve el arreglo limpio o null si algo no es válido
const cleanLines = (raw) => {
    if (raw == null || raw === '') return [];
    const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/\r?\n/) : null;
    if (!list) return null;
    const out = [];
    for (const item of list) {
        if (typeof item !== 'string') return null;
        const line = clean(item, BENEFIT_MAX);
        if (line === null) return null;
        if (line) out.push(line);
    }
    return out.length > BENEFITS_MAX ? null : out;
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Un instante en UTC («AAAA-MM-DDTHH:MM:SSZ»): '' si viene vacío, null si no es una fecha válida
const readInstant = (raw) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string' || raw.length > 40) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(raw)) return null;
    const ms = Date.parse(raw);
    if (Number.isNaN(ms)) return null;
    const year = new Date(ms).getUTCFullYear();
    return year < 2020 || year > 2100 ? null : isoNow(ms);
};
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
const splitLines = (text) => (text ? String(text).split('\n').filter(Boolean) : []);
const scopesOf = (csv) => SCOPES.filter((s) => String(csv || '').split(',').includes(s));

// Las actualizaciones reales: las tres del 2026-12-20 y las del 2026-12-21 (hora de Ciudad de México = UTC−6; ver el encabezado). Van del más viejo al más nuevo: con la misma hora de autorización, la lista pone arriba la que se sembró después.
// A PARTIR DE AHORA cada cambio que se sube y que la persona nota lleva aquí su entrada (clave nueva, «Qué cambió» y «Para qué te sirve»); si no, la lista de Cuenta › Actualizaciones no lo muestra.
const SEEDS = [
    {
        key: 'almanac-list-2026-12-20', authorizedAt: '2026-12-21T03:40:00Z', liveAt: '2026-12-21T03:45:00Z', scopes: ['app2'],
        title: { es: 'Pestaña «Lista» en el Calendario', en: 'A “List” tab in Calendar' },
        what: {
            es: 'Dentro del Calendario, una de las pestañas pasó a llamarse Lista.',
            en: 'Inside Calendar, one of the tabs is now called List.',
        },
        benefits: {
            es: ['Se entiende de un vistazo que ahí ves tus eventos en lista.'],
            en: ['You can tell at a glance that your events are shown as a list.'],
        },
    },
    {
        key: 'greeting-by-hour-2026-12-20', authorizedAt: '2026-12-21T05:15:00Z', liveAt: '2026-12-21T05:18:00Z', scopes: ['app2'],
        title: { es: 'Saludo según la hora', en: 'Greeting by the hour' },
        what: {
            es: 'Puedes pedir que la app te salude con «Buenos días», «Buenas tardes» o «Buenas noches», y la fecha pasó junto a «Lo que viene».',
            en: 'You can ask the app to greet you with “Good morning”, “Good afternoon” or “Good evening”, and the date now sits next to “What is next”.',
        },
        benefits: {
            es: ['Inicio se ve más limpio y el saludo se lee completo.'],
            en: ['Home looks cleaner and the greeting is read in full.'],
        },
    },
    {
        key: 'names-2026-12-20', authorizedAt: '2026-12-21T05:15:00Z', liveAt: '2026-12-21T05:18:00Z', scopes: ['web', 'app2'],
        title: { es: 'Los servicios conservan sus nombres de siempre', en: 'The services keep their usual names' },
        what: {
            es: 'Se probaron otros nombres para los nueve servicios de la App 2 y se regresaron a los de siempre: Finanzas personales, Facturas, Plan Equipo, Notas, Calendario, Préstamos, Inversiones, Conecta y GPS.',
            en: 'Other names were tried for the nine services in App 2 and then put back to the usual ones: Personal finances, Invoices, Team plan, Notes, Calendar, Loans, Investments, Connect and GPS.',
        },
        benefits: {
            es: ['Cada servicio se sigue reconociendo por el nombre de siempre.'],
            en: ['Each service is still recognised by its usual name.'],
        },
    },
    // ---- Lo que se subió el 2026-12-21 (hora de Ciudad de México = UTC−6; las horas son aproximadas, tomadas de cuando entró cada cambio: SGN las puede corregir en la pantalla). Solo lo que ya está encendido y lo ve la persona ----
    {
        key: 'umbral-name-2026-12-21', authorizedAt: '2026-12-21T16:30:00Z', liveAt: '2026-12-21T16:34:00Z', scopes: ['app2'],
        title: { es: 'La app ahora se llama Umbral', en: 'The app is now called Umbral' },
        what: {
            es: 'La app de la persona arranca con el nombre Umbral y con su logo, una U. Puedes cambiar el nombre y el logo cuando quieras, como antes.',
            en: 'Your app now starts with the name Umbral and its logo, a U. You can still change the name and the logo whenever you want.',
        },
        benefits: {
            es: ['La app se reconoce de un vistazo desde el primer día.'],
            en: ['You recognise the app at a glance from day one.'],
        },
    },
    {
        key: 'training-service-2026-12-21', authorizedAt: '2026-12-21T21:25:00Z', liveAt: '2026-12-21T21:30:00Z', scopes: ['app2'],
        title: { es: 'Capacitación: planes con objetivo, secciones y pruebas', en: 'Training: plans with a goal, sections and tests' },
        what: {
            es: 'Capacitación es un servicio con dos pestañas: «Para mí» (lo que te asignaron) y «Que asigné» (lo que armas para otras personas). Cada plan tiene objetivo, secciones y actividades, con pruebas que se califican solas, y muestra el avance con números y gráficos.',
            en: 'Training is a service with two tabs: “For me” (what was assigned to you) and “Assigned by me” (what you build for other people). Each plan has a goal, sections and activities, with tests that grade themselves, and shows progress with numbers and charts.',
        },
        benefits: {
            es: ['Ves qué te toca y cuánto llevas.', 'Quien arma un plan ve el avance de cada persona.'],
            en: ['You see what is yours and how far along you are.', 'Whoever builds a plan sees each person’s progress.'],
        },
    },
    {
        key: 'home-urgent-first-2026-12-21', authorizedAt: '2026-12-21T22:25:00Z', liveAt: '2026-12-21T22:30:00Z', scopes: ['app2'],
        title: { es: 'Inicio: lo urgente primero y una tira de iconos que se desliza', en: 'Home: urgent things first and a strip of icons that slides' },
        what: {
            es: 'En Inicio, «Necesita tu atención» va arriba con lo que vence pronto. La tira de iconos ahora avisa que se desliza (flechas y un empujoncito), y al tocar «Inicio» abajo o el nombre del servicio regresas al resumen.',
            en: 'On Home, “Needs your attention” sits at the top with what is due soon. The strip of icons now shows that it slides (arrows and a small nudge), and tapping “Home” below or the service name takes you back to the summary.',
        },
        benefits: {
            es: ['Lo que vence se ve primero.', 'Sabes que hay más iconos a los lados.', 'Siempre puedes volver al resumen con un toque.'],
            en: ['What is due is seen first.', 'You can tell there are more icons to the sides.', 'You can always get back to the summary with one tap.'],
        },
    },
    {
        key: 'finance-charts-2026-12-21', authorizedAt: '2026-12-21T22:40:00Z', liveAt: '2026-12-21T22:45:00Z', scopes: ['app2'],
        title: { es: 'Finanzas personales con gráficos', en: 'Personal finances with charts' },
        what: {
            es: 'Resumen, Presupuesto, Metas y Movimientos ahora muestran gráficos: barras de los últimos 6 meses, una raya con tu tope, la marca de hoy y cuánto te queda «Disponible hoy».',
            en: 'Summary, Budget, Goals and Transactions now show charts: bars for the last 6 months, a line for your limit, today’s mark and how much you have left “Available today”.',
        },
        benefits: {
            es: ['Entiendes de un vistazo cómo vas con tu dinero.', 'Ves cuánto te queda por gastar hoy.'],
            en: ['You understand at a glance how you are doing with your money.', 'You see how much you have left to spend today.'],
        },
    },
    {
        key: 'invoices-tax-certificate-2026-12-21', authorizedAt: '2026-12-21T23:15:00Z', liveAt: '2026-12-21T23:20:00Z', scopes: ['app2'],
        title: { es: 'Facturas: empieza con tu constancia de situación fiscal', en: 'Invoices: start with your tax status certificate' },
        what: {
            es: 'Al dar de alta tus datos fiscales, la app te pide primero tu constancia de situación fiscal (PDF o foto) y llena los datos por ti. Los que vienen del PDF quedan bloqueados; si no la tienes, eliges «Sin constancia» y los escribes a mano. También puedes actualizarlos con una constancia nueva.',
            en: 'When you add your tax details, the app first asks for your tax status certificate (PDF or photo) and fills in the details for you. The ones that come from the PDF are locked; if you do not have it, choose “No certificate” and type them in. You can also update them with a new certificate.',
        },
        benefits: {
            es: ['Menos datos que escribir y menos errores.', 'La lectura se hace en el servidor de SGN y el archivo no se guarda.'],
            en: ['Less to type and fewer mistakes.', 'It is read on SGN’s own server and the file is not kept.'],
        },
    },
    {
        key: 'training-certificates-2026-12-21', authorizedAt: '2026-12-21T23:25:00Z', liveAt: '2026-12-21T23:30:00Z', scopes: ['app2'],
        title: { es: 'Capacitación: certificados por sección con firma y QR', en: 'Training: certificates per section with signature and QR' },
        what: {
            es: 'Al terminar una sección de un plan puedes recibir un certificado firmado por quien da la capacitación y por ti, con un código QR para verificarlo y descarga en PDF. Es una constancia de SGN sin valor oficial.',
            en: 'When you finish a section of a plan you can receive a certificate signed by whoever gives the training and by you, with a QR code to verify it and a PDF download. It is an SGN record with no official value.',
        },
        benefits: {
            es: ['Guardas una prueba de lo que ya terminaste.', 'Con el QR cualquiera puede comprobar que el certificado es verdadero.'],
            en: ['You keep proof of what you have finished.', 'With the QR anyone can check that the certificate is genuine.'],
        },
    },
    {
        key: 'activity-views-2026-12-21', authorizedAt: '2026-12-22T00:15:00Z', liveAt: '2026-12-22T00:20:00Z', scopes: ['app2'],
        title: { es: 'Actividad: vistas Día, Semana y Año', en: 'Activity: Day, Week and Year views' },
        what: {
            es: 'En Actividad ahora puedes ver tu día, la semana completa con su número, el año entero, comparar un año contra otro y ver «Este día en otros años». Al descargar el Excel baja solo el periodo que estás viendo.',
            en: 'In Activity you can now see your day, the whole week with its number, the whole year, compare one year with another and see “This day in other years”. Downloading the Excel file now gives only the period you are viewing.',
        },
        benefits: {
            es: ['Encuentras un día o una semana más rápido.', 'Comparas cómo te fue en años distintos.'],
            en: ['You find a day or a week faster.', 'You compare how things went in different years.'],
        },
    },
    {
        key: 'training-library-2026-12-21', authorizedAt: '2026-12-22T00:55:00Z', liveAt: '2026-12-22T01:00:00Z', scopes: ['app2'],
        title: { es: 'Capacitación: Mi biblioteca, archivos y videos', en: 'Training: My library, files and videos' },
        what: {
            es: 'Nueva pestaña «Biblioteca» para guardar tus videos, documentos e imágenes (hasta 100 MB cada uno y 1 GB en total). Puedes usarlos como material de una actividad, entregar archivos o videos en una actividad y guardar certificados de otras instituciones. Solo tú ves tu biblioteca.',
            en: 'A new “Library” tab to keep your videos, documents and images (up to 100 MB each and 1 GB in total). You can use them as material for an activity, hand in files or videos in an activity and keep certificates from other institutions. Only you see your library.',
        },
        benefits: {
            es: ['Todo tu material queda en un solo lugar.', 'Quien arma un plan solo ve lo que tú entregas en sus actividades.'],
            en: ['All your material stays in one place.', 'Whoever builds a plan only sees what you hand in for their activities.'],
        },
    },
    {
        key: 'training-from-my-business-2026-12-21', authorizedAt: '2026-12-22T01:35:00Z', liveAt: '2026-12-22T01:40:00Z', scopes: ['web', 'app1', 'app2'],
        title: { es: 'Capacitación: «De mi negocio»', en: 'Training: “From my business”' },
        what: {
            es: 'Si trabajas en un negocio que usa SGN, puedes ligar tu Umbral con tu cuenta de empleado con un código de un solo uso (dura 15 minutos) que generas tú en la Web o en la app del negocio. Así ves y haces aquí las capacitaciones que tu negocio te asignó. El negocio solo sabe que ligaste; nunca ve tu biblioteca, tus planes ni tus certificados de Umbral. Puedes quitar la liga cuando quieras.',
            en: 'If you work at a business that uses SGN, you can link your Umbral with your employee account using a one-time code (it lasts 15 minutes) that you generate on the Web or in the business app. That way you see and do here the training your business assigned to you. The business only knows that you linked; it never sees your library, your plans or your Umbral certificates. You can remove the link whenever you want.',
        },
        benefits: {
            es: ['Haces las capacitaciones del trabajo desde tu app.', 'Tú decides cuándo ligar y cuándo quitar la liga.'],
            en: ['You do your work training from your own app.', 'You decide when to link and when to remove the link.'],
        },
    },
    {
        key: 'home-next-2026-12-21', authorizedAt: '2026-12-22T01:55:00Z', liveAt: '2026-12-22T02:05:00Z', scopes: ['app2'],
        title: { es: 'Inicio: tarjeta «Lo próximo»', en: 'Home: “What is next” card' },
        what: {
            es: 'En Inicio, debajo de «Necesita tu atención», hay una tarjeta «Lo próximo» con hasta 5 filas ordenadas por día: la fecha festiva de hoy y las que vienen, tus fechas especiales, los eventos de tu Calendario, los pagos que vencen en Finanzas y las fechas límite de Capacitación. «Próximamente» quedó como una línea chica al final.',
            en: 'On Home, below “Needs your attention”, there is a “What is next” card with up to 5 rows ordered by day: today’s holiday and the coming ones, your special dates, your Calendar events, the payments due in Finances and the deadlines in Training. “Coming soon” is now a small line at the end.',
        },
        benefits: {
            es: ['Ves de un vistazo lo que viene, sin entrar a cada servicio.', 'Con el ojito cerrado se esconden los montos.'],
            en: ['You see at a glance what is coming, without opening each service.', 'With the eye closed the amounts are hidden.'],
        },
    },
    {
        key: 'calendar-new-event-2026-12-21', authorizedAt: '2026-12-22T02:05:00Z', liveAt: '2026-12-22T02:15:00Z', scopes: ['app2'],
        title: { es: 'Calendario: agregar un evento es más fácil', en: 'Calendar: adding an event is easier' },
        what: {
            es: '«Nuevo evento» abre una hoja corta con título, cuándo (Hoy, Mañana u otro día), a qué hora (Todo el día, una hora sugerida u otra), cuánto dura y color; «Guardar» queda siempre a la vista. «Más detalles» abre la lista completa (lugar, notas, hasta qué día, aviso). En Día y Semana puedes tocar una hora vacía para empezar un evento ahí, y en Mes sale «Agregar a este día». Además, «Seguir escribiendo» ya no pierde lo que escribiste.',
            en: '“New event” opens a short sheet with title, when (Today, Tomorrow or another day), what time (All day, a suggested time or another), how long it lasts and colour; “Save” is always in view. “More details” opens the full list (place, notes, until which day, reminder). In Day and Week you can tap an empty hour to start an event there, and in Month there is “Add to this day”. Also, “Keep writing” no longer loses what you typed.',
        },
        benefits: {
            es: ['Un evento sencillo se agrega en pocos toques.', 'Los datos del evento son los mismos y los eventos que ya tienes no cambian.'],
            en: ['A simple event takes only a few taps.', 'The event details are the same and your existing events do not change.'],
        },
    },
    {
        key: 'training-library-chart-2026-12-21', authorizedAt: '2026-12-22T02:30:00Z', liveAt: '2026-12-22T02:45:00Z', scopes: ['app2'],
        title: { es: 'Mi biblioteca: gráfico de espacio y archivos ligados a capacitaciones', en: 'My library: space chart and files linked to trainings' },
        what: {
            es: 'En Mi biblioteca, el espacio ahora se ve como un anillo con cuánto llevas usado y cuatro escalones por tipo (Videos, Documentos, Imágenes y Otros); tocas un escalón para ver solo ese tipo. «Subir archivo» queda ancho dentro del mismo cuadro. Cuando falta poco para llenarse sale «Casi lleno» y al llegar al tope sale «Lleno». Además, cada archivo puede ligarse a las capacitaciones que armaste: a todo el plan o a una actividad, desde «Usar en…», al subirlo o al armar el plan («Material de todo el plan»).',
            en: 'In My library, space now shows as a ring with how much you have used and four steps by type (Videos, Documents, Images and Other); tap a step to see only that type. “Upload file” is wide inside the same box. When it is almost full you see “Almost full” and at the limit “Full”. Also, each file can be linked to the trainings you built: to the whole plan or to one activity, from “Use in…”, when uploading it or when building the plan (“Material for the whole plan”).',
        },
        benefits: {
            es: ['Ves de un vistazo cuánto espacio te queda y qué ocupa más.', 'Quien recibe tu plan encuentra el material justo donde lo necesita.'],
            en: ['You see at a glance how much space is left and what takes the most.', 'Whoever receives your plan finds the material right where it is needed.'],
        },
    },
    {
        key: 'home-daily-phrase-2026-12-21', authorizedAt: '2026-12-22T02:40:00Z', liveAt: '2026-12-22T02:50:00Z', scopes: ['app2'],
        title: { es: 'Inicio: la frase del día', en: 'Home: the phrase of the day' },
        what: {
            es: 'En Inicio, al final, debajo de «Consejo del día», ahora sale una tarjeta con la frase del día: la misma que ves en «Hoy». Al tocarla se abre «Hoy», donde puedes leerla completa y compartirla.',
            en: 'On Home, at the bottom, below “Tip of the day”, there is now a card with the phrase of the day: the same one you see in “Today”. Tap it to open “Today”, where you can read it in full and share it.',
        },
        benefits: {
            es: ['La frase del día ya no está escondida: la ves apenas entras.', 'Si no hay frase para hoy, no sale ninguna tarjeta.'],
            en: ['The phrase of the day is no longer hidden: you see it as soon as you open the app.', 'If there is no phrase for today, no card is shown.'],
        },
    },
    {
        key: 'home-order-daily-first-2026-12-22', authorizedAt: '2026-12-22T02:35:00Z', liveAt: '2026-12-22T02:55:00Z', scopes: ['app2'],
        title: { es: 'Inicio: primero lo del día, luego lo próximo', en: 'Home: the day first, then what is next' },
        what: {
            es: 'En Inicio, las tarjetas «Consejo del día» y «Frase del día» ahora salen justo debajo de «Necesita tu atención» y antes de «Lo próximo». Antes estaban al final de la pantalla.',
            en: 'On Home, the “Tip of the day” and “Phrase of the day” cards now show right below “Needs your attention” and before “What is next”. Before, they were at the bottom of the screen.',
        },
        benefits: {
            es: ['Lo del día se ve sin tener que bajar.', 'Lo urgente sigue arriba de todo.'],
            en: ['You see the day’s cards without scrolling down.', 'Urgent things stay at the very top.'],
        },
    },    {
        key: 'invoices-merchants-2026-12-22', authorizedAt: '2026-12-22T03:00:00Z', liveAt: '2026-12-22T03:02:00Z', scopes: ['app2'],
        title: { es: 'Facturas: «Negocios», los lugares donde compras', en: 'Invoices: “Merchants”, the places where you buy' },
        what: {
            es: 'En Facturas, «Negocios» muestra cada lugar donde compras (gasolineras, restaurantes, tiendas…), armado solo con tus gastos. En cada uno ves cuántas facturas faltan por pedir, puedes guardar cómo pedir su factura (página, WhatsApp o correo y una nota) y cambiar su plazo. También puedes agregar un negocio antes de comprar ahí. Son tus datos de apoyo: SGN no se comunica con el negocio.',
            en: 'In Invoices, “Merchants” shows each place where you buy (gas stations, restaurants, stores…), built on its own from your expenses. For each one you see how many invoices are still to request, you can save how to ask for its invoice (website, WhatsApp or email and a note) and change its deadline. You can also add a merchant before buying there. This is your own support data: SGN does not contact the merchant.',
        },
        benefits: {
            es: ['Ves en qué negocios te falta pedir factura.', 'Guardas dónde y cómo pedirla, y lo abres con un toque.', 'Cada negocio puede tener su propio plazo.', 'Lo guardado va cifrado y puedes quitarlo cuando quieras.'],
            en: ['You see at which merchants you still have to ask for an invoice.', 'You save where and how to ask for it, and open it with one tap.', 'Each merchant can have its own deadline.', 'What is saved is encrypted and you can remove it whenever you want.'],
        },
    },
    {
        key: 'invoices-tax-registry-2026-12-22', authorizedAt: '2026-12-22T03:20:00Z', liveAt: '2026-12-22T03:20:00Z', scopes: ['app2'],
        title: { es: 'Facturas: guarda tu constancia fiscal completa y su historial', en: 'Invoices: keep your full tax certificate and its history' },
        what: {
            es: 'Al subir tu constancia de situación fiscal en Facturas ahora se guardan todos sus datos (RFC, domicilio, todos tus regímenes con fechas, actividades y obligaciones) y el archivo, cifrados, como registro. Cada constancia nueva con cambios queda como una versión en «Historial de constancias» de cada razón social (se conservan las últimas 20), con lo que cambió. SGN no la valida ante el SAT.',
            en: 'When you upload your tax situation certificate in Invoices, all its details (RFC, address, every regime with dates, activities and obligations) and the file are now saved, encrypted, as a record. Each new certificate with changes becomes a version in the “Certificate history” of each tax profile (the last 20 are kept), showing what changed. SGN does not validate it with the SAT.',
        },
        benefits: {
            es: ['Ves todos los regímenes de tu constancia, con sus fechas, y eliges con cuál facturas.', 'Cada constancia nueva se guarda como una versión y ves qué cambió.', 'Puedes descargar el archivo de cualquier versión o borrarla.', 'Tus datos y tus archivos se guardan cifrados.'],
            en: ['You see every regime on your certificate, with dates, and choose which one you invoice with.', 'Each new certificate is saved as a version and you see what changed.', 'You can download the file of any version or delete it.', 'Your details and files are saved encrypted.'],
        },
    },    {
        key: 'profile-my-rfc-2026-12-22', authorizedAt: '2026-12-22T04:10:00Z', liveAt: '2026-12-22T04:10:00Z', scopes: ['app2'],
        title: { es: 'Mi perfil y Facturas: «Mi RFC» y «Mis RFC»', en: 'My profile and Invoices: “My RFC” and “My RFCs”' },
        what: {
            es: 'Ahora tu RFC y los demás van separados, en Mi perfil y en Facturas. «Mi RFC» es el tuyo (persona física): lo registras una vez, leyendo tu constancia de situación fiscal o escribiéndolo a mano, y es el primero que te ofrecemos al capturar un gasto. «Mis RFC» son los demás (una empresa, un familiar…), con un tope de activos. Si ya tenías un RFC registrado, sigue en «Mis RFC» y puedes marcarlo como tuyo con «Elegir uno que ya tengo». SGN no valida tus datos ante el SAT.',
            en: 'Your RFC and the others are now kept apart, in My profile and in Invoices. “My RFC” is yours (individual): you register it once, by reading your tax situation certificate or typing it by hand, and it is the first one we offer when you enter an expense. “My RFCs” are the others (a company, a relative…), with a limit of active ones. If you already had an RFC registered, it stays in “My RFCs” and you can mark it as yours with “Choose one I already have”. SGN does not validate your details with the SAT.',
        },
        benefits: {
            es: ['Tu RFC propio queda aparte de los demás.', 'Lo registras una vez y se te ofrece primero al capturar un gasto.', 'Puedes leerlo de tu constancia (PDF o foto) o escribirlo a mano.', 'Si ya tenías RFC registrados, eliges cuál es el tuyo y no se borra nada.'],
            en: ['Your own RFC is kept apart from the others.', 'You register it once and it is offered first when you enter an expense.', 'You can read it from your certificate (PDF or photo) or type it by hand.', 'If you already had RFCs registered, you choose which one is yours and nothing is deleted.'],
        },
    },
    {
        key: 'invoices-home-charts-2026-12-22', authorizedAt: '2026-12-22T03:10:00Z', liveAt: '2026-12-22T03:15:00Z', scopes: ['app2'],
        title: { es: 'Facturas: gráficos para ver cómo vas de un vistazo', en: 'Invoices: charts to see how you are doing at a glance' },
        what: {
            es: 'Al abrir Facturas ahora ves, arriba, un anillo con lo que ya está facturado, cuánto falta por facturar y cuatro cifras que puedes tocar (por pedir, vencidos, con problema y facturados). Más abajo: qué se vence pronto, tus gastos por categoría, los negocios donde más gastas y los últimos 6 meses. Tocas una cifra o una barra y ves esos gastos en tu lista. Cada gráfico se puede ver también como tabla.',
            en: 'When you open Invoices you now see, at the top, a ring with what is already invoiced, how much is left to invoice and four figures you can tap (to request, overdue, with a problem and invoiced). Further down: what expires soon, your expenses by category, the merchants where you spend the most and the last 6 months. Tap a figure or a bar and you see those expenses in your list. Every chart can also be viewed as a table.',
        },
        benefits: {
            es: ['Sabes cómo vas sin recorrer toda la lista.', 'Lo vencido se ve con icono y palabra, no solo con color.', 'Cambias entre este mes, 3 meses y el año.', 'Funciona con texto grande, en modo oscuro y en inglés.'],
            en: ['You know how you are doing without going through the whole list.', 'What is overdue shows with an icon and a word, not just a color.', 'You switch between this month, 3 months and the year.', 'It works with large text, in dark mode and in English.'],
        },
    },
    {
        key: 'invoices-bar-stays-2026-12-22', authorizedAt: '2026-12-22T04:45:00Z', liveAt: '2026-12-22T04:45:00Z', scopes: ['app2'],
        title: { es: 'Facturas: la barra de abajo se queda en «Mi RFC» y «Mis RFC»', en: 'Invoices: the bottom bar stays in “My RFC” and “My RFCs”' },
        what: {
            es: 'Cuando abres «Mi RFC» o «Mis RFC» desde Facturas, ahora la barra de abajo sigue siendo la de Facturas (Facturas, Avisos, Negocios y Reglas), con el botón de Umbral para salir. Antes cambiaba a la barra general y había que volver con «‹» para regresar. Si tocas uno de sus botones, sales de esa pantalla y sigues en Facturas; lo que estabas escribiendo sin guardar no se guarda, igual que con «‹».',
            en: 'When you open “My RFC” or “My RFCs” from Invoices, the bottom bar is now still the Invoices one (Invoices, Alerts, Merchants and Rules), with the Umbral button to leave. Before, it switched to the general bar and you had to use “‹” to go back. If you tap one of its buttons you leave that screen and stay in Invoices; what you were typing without saving is not saved, just like with “‹”.',
        },
        benefits: {
            es: ['No pierdes la barra de Facturas al ver tus RFC.', 'Pasas de tus RFC a Avisos, Negocios o Reglas con un toque.', 'El «‹» sigue regresándote a Facturas.'],
            en: ['You keep the Invoices bar while you look at your RFCs.', 'You go from your RFCs to Alerts, Merchants or Rules with one tap.', 'The “‹” still takes you back to Invoices.'],
        },
    },
    {
        key: 'invoices-projects-2026-12-22', authorizedAt: '2026-12-22T05:30:00Z', liveAt: '2026-12-22T05:30:00Z', scopes: ['app2'],
        title: { es: 'Facturas: proyectos, viajes y empresas, con reembolsos y viáticos', en: 'Invoices: projects, trips and companies, with reimbursements and work-expense advances' },
        what: {
            es: 'En Facturas, cada gasto ahora puede ser Personal, de Mi negocio o de una empresa donde trabajas (Nómina o Consultoría). Puedes crear proyectos y, dentro de ellos, viajes: ves cuánto cuesta cada uno, qué falta facturar y qué te deben regresar. En un viaje con viático ves tu anticipo y tu saldo; en uno de reembolso anotas si ya lo enviaste y cuánto te regresaron (SGN solo lo anota: no paga ni se comunica con tu empresa). Cada proyecto o viaje tiene su «Reporte para entregar». En «Mis RFC» ahora eliges el tipo de cada RFC.',
            en: 'In Invoices, each expense can now be Personal, from My business or from a company where you work (Payroll or Consulting). You can create projects and, inside them, trips: you see what each one costs, what is left to invoice and what you are owed. On an advance trip you see your advance and your balance; on a reimbursement trip you note whether you already sent it and how much you were paid back (SGN only notes it down: it does not pay or contact your company). Each project or trip has its “Report to hand in”. In “My RFCs” you now pick the type of each RFC.',
        },
        benefits: {
            es: ['Separas lo personal, lo de tu negocio y lo de cada empresa.', 'Ves el costo de un proyecto o de un viaje en un solo lugar.', 'Sabes cuánto te falta que te regresen y qué viajes ya están pagados.', 'Descargas un reporte listo para entregar a tu empresa.', 'Capturar un gasto de un viaje te deja el proyecto y el viaje ya elegidos.'],
            en: ['You keep personal, business and each company separate.', 'You see the cost of a project or a trip in one place.', 'You know how much you are still owed and which trips are already paid.', 'You download a report ready to hand in to your company.', 'Logging an expense of a trip leaves the project and the trip already picked.'],
        },
    },
    {
        key: 'profile-rfc-in-profile-2026-12-22', authorizedAt: '2026-12-22T06:00:00Z', liveAt: '2026-12-22T06:00:00Z', scopes: ['app2'],
        title: { es: '«Mi RFC» y «Mis RFC» se abren en Mi perfil', en: '“My RFC” and “My RFCs” open in My profile' },
        what: {
            es: 'Al tocar «Mi RFC», «Mis RFC» o «Registra tu RFC» desde Facturas, ahora llegas a Mi perfil (Cuenta › Mi perfil), que es donde viven tus datos, con su «‹ Mi perfil» y la barra de siempre. Cuando guardas tu RFC por primera vez, regresas a Facturas. Con esto la barra de Facturas ya no se queda en esas pantallas, como se había puesto antes.',
            en: 'When you tap “My RFC”, “My RFCs” or “Register your RFC” from Invoices, you now land in My profile (Account › My profile), where your details live, with its “‹ My profile” and the usual bar. When you save your RFC for the first time, you go back to Invoices. Because of this, the Invoices bar no longer stays on those screens, as was set up before.',
        },
        benefits: {
            es: ['Tus datos están en un solo lugar: Mi perfil.', 'El «‹ Mi perfil» te regresa a la lista de tu perfil.', 'Al guardar tu RFC vuelves a Facturas.'],
            en: ['Your details are in one place: My profile.', 'The “‹ My profile” takes you back to your profile list.', 'When you save your RFC you return to Invoices.'],
        },
    },
    {
        key: 'invoices-quick-capture-2026-12-22', authorizedAt: '2026-12-22T06:40:00Z', liveAt: '2026-12-22T06:40:00Z', scopes: ['app2'],
        title: { es: 'Facturas: «Gasto rápido» y «Por completar»', en: 'Invoices: “Quick expense” and “To complete”' },
        what: {
            es: 'En Facturas, el botón «Gasto rápido» guarda un gasto con solo el total y el lugar: la fecha es hoy y tu RFC, la categoría y la forma de pago se ponen solos. El gasto queda marcado «Por completar»: lo revisas cuando puedas, abriéndolo o con «Completar uno por uno», y tocas «Todo bien». Tu plazo para pedir la factura sigue corriendo desde la compra, y mientras esté por completar no se puede marcar como pedido ni subir su factura. Las gráficas cuentan lo que se puso solo; esas cifras pueden cambiar.',
            en: 'In Invoices, the “Quick expense” button saves an expense with just the total and the place: the date is today and your RFC, category and payment method fill themselves in. The expense is marked “To complete”: you review it when you can, by opening it or with “Complete one by one”, and tap “All good”. Your time to request the invoice keeps running from the purchase, and while it is to complete it cannot be marked as requested or have its invoice uploaded. The charts count what was filled in; those figures may change.',
        },
        benefits: {
            es: ['Guardas un gasto en 3 toques: total, lugar y Guardar.', 'Tus últimos lugares salen como botones; no los vuelves a escribir.', 'Sin internet también se guarda y se envía solo al volver la señal.', 'Cada gasto dice qué se puso solo: RFC, categoría o pago.', 'En el iPhone, el campo de fecha ya no se sale de su cuadro.'],
            en: ['You save an expense in 3 taps: total, place and Save.', 'Your latest places show up as buttons; you do not type them again.', 'Without internet it is also saved and sent by itself when the signal returns.', 'Each expense says what was filled in: RFC, category or payment.', 'On the iPhone, the date field no longer spills out of its box.'],
        },
    },
    {
        key: 'invoices-documents-2026-12-22', authorizedAt: '2026-12-22T09:00:00Z', liveAt: '2026-12-22T09:00:00Z', scopes: ['app2'],
        title: { es: 'Facturas: documentos de cada gasto (tickets, factura, XML y hasta 8 fotos)', en: 'Invoices: documents for each expense (receipts, invoice, XML and up to 8 photos)' },
        what: {
            es: 'En Facturas, cada gasto ahora puede llevar sus documentos: el ticket de compra, el ticket de pago, la factura en PDF, el XML y hasta 8 fotos. Todo es opcional. Las fotos se reducen en tu teléfono antes de subir. Tienes 500 MB para todos tus documentos y ves cuánto llevas en «Mi espacio». Si no hay internet, los documentos esperan en tu teléfono y suben solos al volver la red; si cierras sesión antes, se pierden. En la lista ves qué documentos tiene cada gasto, y un aviso discreto «Faltan documentos» que puedes apagar.',
            en: 'In Invoices, each expense can now carry its documents: the purchase receipt, the payment receipt, the PDF invoice, the XML and up to 8 photos. All of it is optional. Photos are shrunk on your phone before uploading. You get 500 MB for all your documents and you see how much you use in “My space”. With no internet, the documents wait on your phone and upload by themselves when the connection is back; if you sign out first, they are lost. The list shows which documents each expense has, plus a discreet “Documents missing” notice you can turn off.',
        },
        benefits: {
            es: ['Guardas el ticket y la foto junto al gasto, sin buscarlos después.', 'Subes hasta 8 fotos por gasto, tomadas con la cámara o de tu galería.', 'Ves cuánto espacio llevas de tus 500 MB y qué es lo que más pesa.', 'Si no hay internet, el gasto y sus documentos suben solos al volver la red.', 'Al descargar tus datos, cada gasto trae su propia carpeta con sus documentos.', 'El aviso «Faltan documentos» es discreto y lo prendes o apagas cuando quieras.'],
            en: ['You keep the receipt and the photo next to the expense, with nothing to hunt for later.', 'You upload up to 8 photos per expense, taken with the camera or from your gallery.', 'You see how much of your 500 MB you use and what takes the most.', 'With no internet, the expense and its documents upload by themselves when the connection is back.', 'When you download your data, each expense comes with its own folder of documents.', 'The “Documents missing” notice is discreet and you turn it on or off whenever you like.'],
        },
    },
    {
        key: 'spaces-charts-2026-12-22', authorizedAt: '2026-12-22T10:00:00Z', liveAt: '2026-12-22T10:00:00Z', scopes: ['app2'],
        title: { es: 'Espacios: gráficos de inicio para ver cómo van tus cuentas de un vistazo', en: 'Spaces: home charts to see how your shared accounts are doing at a glance' },
        what: {
            es: 'Al abrir «Mis espacios» ahora ves primero cómo vas: lo que te deben, lo que debes, los pagos que te toca confirmar, los que esperas y las metas que ya lograron. Cada tarjeta de espacio muestra su saldo en una barra y los gastos de la semana. Más abajo ves en qué se va tu parte (este mes, 3 meses o el año), tu parte mes a mes y el avance de cada meta compartida. Todo se puede ver también como tabla. Solo cuenta tu parte de cada gasto, no el total del grupo.',
            en: 'When you open “My spaces” you now see how you are doing first: what you are owed, what you owe, the payments you have to confirm, the ones you are waiting for and the goals already reached. Each space card shows its balance as a bar and the week’s expenses. Further down you see where your share goes (this month, 3 months or the year), your share month by month and the progress of each shared goal. Everything can also be read as a table. Only your share of each expense counts, not the group total.',
        },
        benefits: {
            es: ['Ves de un vistazo cuánto te deben y cuánto debes, sin abrir cada espacio.', 'Los pagos que te toca confirmar salen marcados con un icono y su palabra, para que no se te pasen.', 'Tocas una cifra y llegas directo a «Cuentas» o a «Metas» del espacio que toca.', 'Ves en qué categorías se va tu parte y cómo cambia mes a mes.', 'Cada meta compartida muestra su avance y cuáles ya se lograron.', 'Todo se puede leer también como tabla, con letra grande y en claro u oscuro.'],
            en: ['You see at a glance how much you are owed and how much you owe, without opening each space.', 'Payments you have to confirm are marked with an icon and a word, so none slips by.', 'You tap a figure and land right on “Balances” or “Goals” of the space that matters.', 'You see which categories your share goes to and how it changes month by month.', 'Each shared goal shows its progress and which ones are already reached.', 'Everything can also be read as a table, with large text and in light or dark.'],
        },
    },
    {
        key: 'notes-charts-2026-12-22', authorizedAt: '2026-12-22T10:10:00Z', liveAt: '2026-12-22T10:10:00Z', scopes: ['app2'],
        title: { es: 'Notas: gráficos de inicio para ver cómo van tus notas de un vistazo', en: 'Notes: home charts to see how your notes are doing at a glance' },
        what: {
            es: 'Al abrir Notas ahora ves primero cómo van: un anillo con el porcentaje hecho de tus notas con fecha, estado, plan o evento, y cuatro cifras (por hacer, en curso, hecho, en pausa) que puedes tocar para ver solo esas notas. Con «Ver más gráficos» aparecen lo que viene en los próximos 7 días, tu actividad de las últimas 8 semanas (notas creadas y hechas) y tus categorías; toca una para filtrar la lista. Todo se puede ver también como tabla. Solo se cuentan notas: ningún texto sale en los gráficos.',
            en: 'When you open Notes you now see how they are doing first: a ring with the percentage done of your notes with a date, status, plan or event, and four figures (to do, in progress, done, on hold) you can tap to see only those notes. With “See more charts” you get what is coming in the next 7 days, your activity over the last 8 weeks (notes created and done) and your categories; tap one to filter the list. Everything can also be read as a table. Only notes are counted: no text appears in the charts.',
        },
        benefits: {
            es: ['Ves de un vistazo cuántas notas llevas hechas y cuántas faltan.', 'Tocas un estado o una categoría y la lista de abajo se filtra sola.', 'Ves cuántas notas tocan cada día de la semana, para planear con calma.', 'Ves cuántas notas creas y terminas cada semana.', 'Las gráficas solo cuentan notas: tus textos no aparecen en ellas.', 'Todo se puede leer también como tabla, con letra grande y en claro u oscuro.'],
            en: ['You see at a glance how many notes you have done and how many are left.', 'You tap a status or a category and the list below filters by itself.', 'You see how many notes fall on each day of the week, to plan calmly.', 'You see how many notes you create and finish each week.', 'The charts only count notes: your texts do not appear in them.', 'Everything can also be read as a table, with large text and in light or dark.'],
        },
    },
    {
        key: 'calendar-charts-2026-12-22', authorizedAt: '2026-12-22T10:20:00Z', liveAt: '2026-12-22T10:20:00Z', scopes: ['app2'],
        title: { es: 'Calendario: tu semana de un vistazo, con lo que sigue y lo que ya se te pasó', en: 'Calendar: your week at a glance, with what is next and what has already slipped' },
        what: {
            es: 'Al abrir la vista Mes del Calendario ahora ves primero cuatro cifras: lo pendiente de hoy, de mañana y de los próximos 7 días, y lo que ya venció y sigue sin hacerse. Tócalas para abrir ese día, la semana o lo vencido. Con «Ver más gráficos» aparecen el día por día de la semana, lo que sigue en orden, en qué se va tu semana por tipo (eventos, notas, facturas, préstamos…) y la lista de lo por atender, donde cada fila abre su servicio. Todo se puede ver también como tabla. Los gráficos no muestran montos.',
            en: 'When you open the Month view of the Calendar you now see four figures first: what is pending today, tomorrow and over the next 7 days, and what is already overdue and still not done. Tap them to open that day, the week or what is overdue. With “See more charts” you get the day-by-day of the week, what is next in order, where your week goes by type (events, notes, invoices, loans…) and the list of what to handle, where each row opens its service. Everything can also be read as a table. The charts show no amounts.',
        },
        benefits: {
            es: ['Ves de un vistazo cuántas cosas tienes hoy, mañana y en la semana.', 'Lo vencido sale marcado con un icono y su palabra, para que no se te pase.', 'Tocas una cifra o una fila y llegas directo a ese día o a su servicio.', 'Ves qué día de la semana está más cargado y en qué tipo de cosas se va.', 'Si no tienes nada pendiente, te lo dice en una frase, sin tablas vacías.', 'Todo se puede leer también como tabla, con letra grande y en claro u oscuro.'],
            en: ['You see at a glance how many things you have today, tomorrow and this week.', 'What is overdue is marked with an icon and a word, so it does not slip by.', 'You tap a figure or a row and land right on that day or its service.', 'You see which day of the week is the busiest and what kind of things take it.', 'If nothing is pending, it tells you in one sentence, with no empty tables.', 'Everything can also be read as a table, with large text and in light or dark.'],
        },
    },
    {
        key: 'mis-botones-marcadores-2026-12-23', authorizedAt: '2026-12-22T10:00:00Z', liveAt: '2026-12-22T10:00:00Z', scopes: ['web'],
        title: { es: 'Marcadores: tus pantallas más usadas y tus favoritas, a un clic', en: 'Bookmarks: your most used and favorite screens, one click away' },
        what: {
            es: 'El icono Marcadores de la barra de arriba ahora abre «Mis accesos». Arriba ves «Los que más uso»: las 5 pantallas que más abres (últimos 30 días). Abajo, «Mis favoritos», que ya no se limitan a 12: guardas hasta 500, los buscas, los ordenas, les cambias el nombre o los quitas desde «Editar». Con la ★ guardas una pantalla en un toque, y «★ Guardar esta pantalla» guarda la que tienes abierta, con o sin filtros. La pantalla «Todos mis botones» quedó solo para programar tus botones, organizada como tu día en el sistema (cuando entro, mientras trabajo, cuando autorizo, cuando salgo).',
            en: 'The Bookmarks icon in the top bar now opens “My shortcuts”. At the top you see “Most used”: the 5 screens you open most (last 30 days). Below, “My favorites”, no longer capped at 12: you can save up to 500, search them, reorder them, rename them or remove them from “Edit”. The ★ saves a screen in one tap, and “★ Save this screen” saves the one you have open, with or without filters. The “All my buttons” screen is now only for programming your buttons, laid out as your day in the system (when I sign in, while I work, when I authorize, when I leave).',
        },
        benefits: {
            es: ['Llegas a tus pantallas de siempre sin buscar en el menú.', 'Guardas una pantalla con la ★ en un solo toque.', 'Tus favoritos ya no se acaban: hasta 500, con buscador.', '«Todos mis botones» te dice cuántos clics ahorras cada día.', 'Puedes borrar tu historial de pantallas cuando quieras.'],
            en: ['You reach your usual screens without hunting through the menu.', 'You save a screen with the ★ in a single tap.', 'Your favorites no longer run out: up to 500, with search.', '“All my buttons” tells you how many clicks you save each day.', 'You can clear your screen history whenever you want.'],
        },
    },
    {
        key: 'frases-servicio-2026-12-22', authorizedAt: '2026-12-22T10:00:00Z', liveAt: '2026-12-22T10:00:00Z', scopes: ['app2'],
        title: { es: 'Servicio nuevo: Frases, poemas y poesía para explorar', en: 'New service: Phrases, poems and poetry to explore' },
        what: {
            es: 'Ya está «Frases» en Servicios, con su mes de prueba. Ves la frase del día con su autor y exploras un catálogo de frases, poemas y poesía por autor, tema, tipo, época, país u ocasión; también puedes buscar una palabra o mezclar filtros. Cada texto dice de dónde sale y bajo qué permiso se muestra. Guardas los que te gustan y los compartes o copias como texto. Tus guardadas son solo tuyas y puedes descargarlas o borrarlas.',
            en: '“Phrases” is now in Services, with its free trial month. You see the phrase of the day with its author and explore a catalog of phrases, poems and poetry by author, topic, type, epoch, country or occasion; you can also search a word or mix filters. Each text says where it comes from and under which permission it is shown. You save the ones you like and share or copy them as text. What you save is only yours and you can download or delete it.',
        },
        benefits: {
            es: ['Encuentras un poema o una frase por autor, tema u ocasión.', 'Cada texto muestra su fuente y su sello de permiso.', 'Guardas, compartes o copias solo el texto, sin ligas.', 'Funciona sin internet para leer lo último que abriste.'],
            en: ['You find a poem or a phrase by author, topic or occasion.', 'Each text shows its source and its permission seal.', 'You save, share or copy only the text, with no links.', 'It works without internet to read what you opened last.'],
        },
    },
    {
        key: 'analisis-traer-clasificacion-2026-12-23', authorizedAt: '2026-12-22T04:00:00Z', liveAt: '2026-12-22T04:00:00Z', scopes: ['web'],
        title: { es: 'Análisis: traer columnas de otro análisis por clasificación', en: 'Analysis: bring columns from another analysis by classification' },
        what: {
            es: 'Al agregar una columna «De otro análisis» ahora puedes elegir «Por clasificación»: marcas una clasificación y se marcan todas sus columnas (con la × quitas las que no quieras). Las columnas nuevas pueden conservar la clasificación y el color de origen, o llevar otra. La Previsualización muestra todas juntas y cuántos renglones tiene cada una.',
            en: 'When you add a “From another analysis” column you can now pick “By classification”: tick a classification and all its columns get ticked (remove any you do not want with the ×). The new columns can keep the source classification and color, or get another one. The Preview shows them all together and how many rows each has.',
        },
        benefits: {
            es: ['Traes un grupo de columnas con una sola marca, sin elegir una por una.', 'Cada columna queda suelta: la puedes editar o quitar por separado.', 'Ves cuántos renglones tendrá cada columna antes de agregarlas.'],
            en: ['You bring a group of columns with one tick, without picking them one by one.', 'Each column stands on its own: you can edit or remove it separately.', 'You see how many rows each column will have before adding them.'],

        },
    },
    {
        key: 'analisis-centro-costos-sistema-2026-12-23', authorizedAt: '2026-12-22T07:00:00Z', liveAt: '2026-12-22T07:00:00Z', scopes: ['web'],
        title: { es: 'Análisis Centralizados: columna «Centro de costos Sistema»', en: 'Centralized analyses: “System Cost Center” column' },
        what: {
            es: 'En un análisis Centralizado ahora puedes agregar, junto a «Sitio Sistema», la columna «Centro de costos Sistema»: en «＋ Otra columna › Del sistema» eliges en cada archivo la columna que trae el centro de costos y el sistema reconoce el código del sistema (HAESPCDI) o la abreviatura de tu reporte (CD) con la Relación de Centros de costos. Los códigos que no reconoce los ligas ahí mismo y los recuerdas para todos los análisis. «Filtros del sistema» la toma sola.',
            en: 'In a Centralized analysis you can now add, next to “System Site”, the “System Cost Center” column: in “＋ Another column › From the system” you choose in each file the column that brings the cost center and the system recognizes the system code (HAESPCDI) or the abbreviation in your report (CD) using the Cost Center Relation. Codes it does not recognize are linked right there and remembered for every analysis. “System filters” takes it by itself.',
        },
        benefits: {
            es: ['Una columna de solo lectura con el centro de costos del sistema de cada renglón.', 'El reporte puede decir CD y el sistema lo reconoce como HAESPCDI.', 'Lo que ligas una vez se recuerda en la Relación de Centros de costos.', 'Cada persona ve solo los centros de costos de su «Asignación a laborar».'],
            en: ['A read-only column with the system cost center of each row.', 'The report can say CD and the system recognizes it as HAESPCDI.', 'What you link once is remembered in the Cost Center Relation.', 'Each person sees only the cost centers of their “Work assignment”.'],
        },
    },
    {
        key: 'analisis-arbol-sin-relleno-2026-12-23', authorizedAt: '2026-12-22T08:00:00Z', liveAt: '2026-12-22T08:00:00Z', scopes: ['web'],
        title: { es: 'Árbol de accesos de Análisis: sin pantallas de relleno', en: 'Analysis access tree: no filler screens' },
        what: {
            es: 'En los árboles de accesos y permisos, las áreas de Análisis (Registros, Centralizados, Específicos y Compartidos) ya no muestran Catálogos, Operaciones, Gestión ni Admin con pantallas de ejemplo (Cat 1, Ope 1, «Pedir alta de código», «Reglas de Orden de Llenado»…): esas pantallas nunca existieron en Análisis y no se podían abrir. Ahora el árbol muestra solo lo que de verdad hay en cada área, igual que el menú lateral. No cambia ningún permiso que ya estuviera dado.',
            en: 'In the access and permission trees, the Analysis areas (Records, Centralized, Specific and Shared) no longer show Catalogs, Operations, Management or Admin with sample screens (Cat 1, Ope 1, “Request code registration”, “Fill order rules”…): those screens never existed in Analysis and could not be opened. The tree now shows only what each area really has, just like the side menu. No permission already granted changes.',
        },
        benefits: {
            es: ['El árbol de Análisis muestra solo pantallas que sí existen.', 'Ya no hay cuatro copias de las mismas pantallas de relleno.', 'El árbol y el menú lateral cuentan la misma historia.', 'Los permisos ya dados no cambian.'],
            en: ['The Analysis tree shows only screens that exist.', 'There are no longer four copies of the same filler screens.', 'The tree and the side menu tell the same story.', 'Permissions already granted do not change.'],
        },
    },
    {
        key: 'analisis-paso-condiciones-2026-12-23', authorizedAt: '2026-12-22T05:00:00Z', liveAt: '2026-12-22T05:00:00Z', scopes: ['web'],
        title: { es: 'Análisis: condiciones en «Paso a paso»', en: 'Analysis: conditions in “Step by step”' },
        what: {
            es: 'En una columna de operación, después de los pasos ahora puedes pulsar «Según el resultado, pongo…» y agregar reglas «si… entonces…»: miran el cálculo de arriba o cualquier columna y ponen un texto, un número, otra columna o el mismo cálculo. La primera que se cumple gana; si ninguna, queda el cálculo. En «Fórmula» y en Excel se ve como un SI. Además, el aviso rojo de un intento de pasar de pestaña ya no se queda al cambiar de pestaña.',
            en: 'In an operation column, after the steps you can now press “Depending on the result, I put…” and add “if… then…” rules: they look at the calculation above or any column and put a text, a number, another column or the calculation itself. The first one that holds wins; if none does, the calculation stays. In “Formula” and in Excel it shows as an IF. Also, the red notice from a failed attempt to move to the next tab no longer stays when you change tabs.',
        },
        benefits: {
            es: ['Cambias el resultado según lo que dé, sin salir de «Paso a paso».', 'Hasta 20 reglas, cada una con hasta 5 condiciones.', 'Lo que armas aquí se ve igual en «Fórmula» y en Excel.', 'Si la fórmula no cabe en Excel, el aviso sale antes de guardar.'],
            en: ['You change the result depending on what comes out, without leaving “Step by step”.', 'Up to 20 rules, each with up to 5 conditions.', 'What you build here looks the same in “Formula” and in Excel.', 'If the formula does not fit in Excel, you are told before saving.'],
        },
    },
    {
        key: 'capacitacion-graficos-2026-12-22', authorizedAt: '2026-12-22T08:30:00Z', liveAt: '2026-12-22T08:30:00Z', scopes: ['app2'],
        title: { es: 'Capacitación: un panel al entrar con tus actividades y certificados', en: 'Training: a panel on entry with your activities and certificates' },
        what: {
            es: 'Al abrir Capacitación ves arriba, en 5 segundos, cómo vas: cuántas actividades de tus planes ya terminaste, cuántas faltan, cuáles están en revisión y cuáles ya vencieron (con su palabra y su icono, no solo en rojo). Tocas una cifra y se abre la lista de esas actividades. También ves «Lo que sigue» con su fecha límite y tus certificados: los de la app y los externos que anotaste, con aviso de los vencidos o por vencer (solo los externos con fecha de vigencia). Cada gráfica tiene su «Ver como tabla». Es solo para mirar: no cambia nada de tus planes.',
            en: 'When you open Training you see at the top, in 5 seconds, how you are doing: how many activities of your plans you finished, how many are left, which are in review and which are already overdue (with a word and an icon, not just red). Tap a figure and the list of those activities opens. You also see “What is next” with its due date and your certificates: the ones from the app and the external ones you added, with a notice of expired or expiring ones (only external ones with a valid-until date). Every chart has its “View as a table”. It only shows things: nothing in your plans changes.',
        },
        benefits: {
            es: ['Sabes en 5 segundos cuántas actividades te faltan y cuáles ya vencieron.', 'Tocas una cifra y ves justo esas actividades, sin buscarlas en cada plan.', '«Lo que sigue» te muestra primero lo vencido y luego lo que viene, con su fecha.', 'Ves tus certificados y cuándo vence cada externo, para renovarlo a tiempo.', 'Cada gráfica se puede leer también como tabla.', 'Respeta tu tipo de plan: Todo, Personal o Laboral.'],
            en: ['You know in 5 seconds how many activities are left and which ones are overdue.', 'You tap a figure and see exactly those activities, without hunting through each plan.', '“What is next” shows what is overdue first and then what is coming, with its date.', 'You see your certificates and when each external one expires, so you can renew it on time.', 'Every chart can also be read as a table.', 'It follows your plan type: All, Personal or Work.'],
        },
    },
    {
        key: 'marcadores-app-2026-12-23', authorizedAt: '2026-12-22T05:00:00Z', liveAt: '2026-12-22T05:00:00Z', scopes: ['app1'],
        title: { es: 'App: «Marcadores» abre tus pantallas más usadas y tus favoritas', en: 'App: “Bookmarks” opens your most used and favorite screens' },
        what: {
            es: 'En la App, «Marcadores» del menú ☰ ya no dice «Próximamente»: abre «Mis accesos». Arriba ves «Los que más uso» (las 5 pantallas de la App que más abres, últimos 30 días) y abajo «Mis favoritos». Con la ★ guardas o quitas una pantalla en un toque, también desde la ★ nueva del encabezado de cada pantalla. En «Editar» ordenas (↑ ↓), cambias el nombre o quitas. Sin señal se muestra lo último que se supo y lo que guardes se sube solo al volver la red.',
            en: 'In the App, “Bookmarks” in the ☰ menu no longer says “Coming soon”: it opens “My shortcuts”. At the top you see “Most used” (the 5 App screens you open most, last 30 days) and below, “My favorites”. The ★ saves or removes a screen in one tap, also from the new ★ in the header of every screen. In “Edit” you reorder (↑ ↓), rename or remove. With no signal it shows the last thing it knew and whatever you save uploads on its own when the network returns.',
        },
        benefits: {
            es: ['Llegas a tus pantallas de siempre sin buscar entre áreas y departamentos.', 'Guardas la pantalla donde estás con la ★ del encabezado.', 'Funciona sin señal y se sincroniza solo después.', 'Puedes borrar tu historial de pantallas cuando quieras.'],
            en: ['You reach your usual screens without hunting through areas and departments.', 'You save the screen you are on with the ★ in the header.', 'It works with no signal and syncs on its own later.', 'You can clear your screen history whenever you want.'],
        },
    },
    {
        key: 'actividad-filtros-servicios-2026-12-23', authorizedAt: '2026-12-22T09:20:00Z', liveAt: '2026-12-22T09:20:00Z', scopes: ['app2'],
        title: { es: 'Actividad: ahora también filtra por Notas, Calendario y Consejos', en: 'Activity: you can now also filter by Notes, Calendar and Tips' },
        what: {
            es: 'En Actividad, la hoja «Filtros» tiene tres servicios más en «Servicio»: Notas, Calendario y Consejos. Ya salen sus tarjetas: cuando creas o cambias una nota, lista, plan o evento de Notas; cuando creas o cambias un evento del Calendario; y cuando guardas un consejo o marcas «Me sirvió». Solo ves los servicios que tienes abiertos. Las tarjetas nunca llevan el texto de tus notas ni montos, y también aparecen en la capa «Actividad» del Calendario.',
            en: 'In Activity, the “Filters” sheet has three more services under “Service”: Notes, Calendar and Tips. Their cards now show up: when you create or change a note, list, plan or event in Notes; when you create or change a Calendar event; and when you save a tip or mark “It helped me”. You only see the services you have open. The cards never carry the text of your notes or any amounts, and they also appear in the “Activity” layer of the Calendar.',
        },
        benefits: {
            es: ['Ves de un vistazo lo que hiciste en Notas, Calendario y Consejos.', 'Filtras por un solo servicio con un toque.', 'Tus notas no se muestran: solo que las creaste o cambiaste.', 'Solo salen los servicios que tienes abiertos.'],
            en: ['See at a glance what you did in Notes, Calendar and Tips.', 'Filter by a single service with one tap.', 'Your notes are not shown: only that you created or changed them.', 'Only the services you have open show up.'],
        },
    },
    {
        key: 'facturas-visor-pdf-2026-12-23', authorizedAt: '2026-12-22T09:35:00Z', liveAt: '2026-12-22T09:35:00Z', scopes: ['app2'],
        title: { es: 'Facturas: ahora ves el PDF de tu factura dentro de la app', en: 'Invoices: you can now see your invoice PDF inside the app' },
        what: {
            es: 'En los documentos de un gasto, al tocar «Ver» en una factura (PDF), o en un ticket que subiste como PDF, ya se abre en la misma pantalla donde ves las fotos, sin descargarlo antes. Si tu teléfono no puede mostrar un PDF dentro de la app, te lo dice y te deja tocar «Abrir» para verlo en el visor de tu teléfono, o «Descargar» para guardarlo. El XML se sigue descargando. Tus archivos siguen protegidos y solo tú los ves.',
            en: 'In an expense’s documents, tapping “View” on an invoice (PDF), or on a receipt you uploaded as a PDF, now opens it on the same screen where you see photos, without downloading it first. If your phone cannot show a PDF inside the app, it tells you and lets you tap “Open” to see it in your phone’s viewer, or “Download” to save it. The XML is still downloaded. Your files stay protected and only you can see them.',
        },
        benefits: {
            es: ['Revisas tu factura sin salir de la app.', 'Los mismos botones que con las fotos: reemplazar o borrar.', 'Si tu teléfono no la muestra aquí, «Abrir» la ve en su propio visor.', 'No se instala nada ni se usa ningún servicio externo.'],
            en: ['Check your invoice without leaving the app.', 'The same buttons as with photos: replace or delete.', 'If your phone does not show it here, “Open” sees it in its own viewer.', 'Nothing to install and no outside service is used.'],
        },
    },
    {
        key: 'activos-por-colocar-2026-12-23', authorizedAt: '2026-12-22T09:10:00Z', liveAt: '2026-12-22T09:10:00Z', scopes: ['web'],
        title: { es: 'Operaciones: «Activos por colocar» te dice qué ya puedes poner en el Layout', en: 'Operations: “Assets to place” tells you what you can already put in the Layout' },
        what: {
            es: 'Nueva pantalla en Operaciones, después de Alta Activos. Con el sitio que elegiste arriba, muestra los activos de Alta Activos que aparecen en su Layout y aún no están colocados, en dos pestañas: «Listos para colocar» (completos, autorizados y con medidas) y «Aún no listos» (con lo que les falta). Cada listo dice cuántos días lleva sin colocarse (desde 7, en ámbar). «Colocar en el Layout» abre el Layout en Editar con el activo ya marcado: solo eliges la huella. Un número rojo en la barra lateral dice cuántos hay listos. Solo se lee.',
            en: 'A new screen in Operations, after Asset Registration. With the site you chose above, it shows the assets from Asset Registration that appear in its Layout and are not placed yet, in two tabs: “Ready to place” (complete, authorized and with measures) and “Not ready yet” (with what they are missing). Each ready one says how many days it has waited (from 7, in amber). “Place in the Layout” opens the Layout in Edit mode with the asset already ticked: you only pick the footprint. A red number in the sidebar says how many are ready. It is read-only.',
        },
        benefits: {
            es: ['Ves de un vistazo qué activos ya se pueden colocar y cuáles todavía no, y por qué.', 'Los listos que llevan una semana o más sin colocarse se notan en ámbar.', 'Un toque te lleva al Layout con el activo ya elegido.', 'El número rojo de la barra lateral te avisa sin abrir la pantalla.', 'Solo se lee: no mueve ni cambia nada de Alta Activos ni del Layout.'],
            en: ['You see at a glance which assets can be placed and which cannot yet, and why.', 'Ready ones that have waited a week or more stand out in amber.', 'One tap takes you to the Layout with the asset already chosen.', 'The red number in the sidebar tells you without opening the screen.', 'It is read-only: it does not move or change anything in Asset Registration or the Layout.'],
        },
    },
    {
        key: 'calibracion-puntos-2026-12-23', authorizedAt: '2026-12-22T09:45:00Z', liveAt: '2026-12-22T09:45:00Z', scopes: ['web', 'app1'],
        title: { es: 'Calibraciones: ahora guardas los puntos medidos de cada certificado', en: 'Calibrations: you can now save the measured points of each certificate' },
        what: {
            es: 'En Calibraciones, cada certificado ahora puede traer sus puntos medidos: el valor patrón, lo que leyó el sensor y la tolerancia que declara el laboratorio. Los capturas a mano desde la columna nueva «Puntos medidos» (Web y App); ves cuántos hay y cuántos quedaron fuera, y la lista completa con la diferencia y «Dentro» o «Fuera». Solo compara con la tolerancia declarada: no cambia el resultado del certificado ni el estado del activo. Quien reparte los accesos debe dar la columna nueva a quien deba verla o capturarla.',
            en: 'In Calibrations, each certificate can now carry its measured points: the reference value, what the sensor read and the tolerance the laboratory declares. You capture them by hand from the new “Measured points” column (Web and App); you see how many there are and how many fell outside, and the full list with the difference and “Within” or “Outside”. It only compares with the declared tolerance: it does not change the certificate result or the asset status. Whoever hands out access must give the new column to whoever should see or capture it.',
        },
        benefits: {
            es: ['Tienes a la mano lo que midió el laboratorio en cada punto, sin buscarlo en el PDF.', 'Ves de un vistazo cuántos puntos quedaron fuera de su tolerancia.', 'Dentro o Fuera siempre con icono y palabra, no solo con color.', 'En el celular también se capturan y, sin señal, se envían solos al volver.', 'Cada alta, corrección o baja queda en el historial de cambios.', 'Cada persona ve o captura según el permiso de la columna Puntos medidos.'],
            en: ['You have at hand what the laboratory measured at each point, without searching the PDF.', 'You see at a glance how many points fell outside their tolerance.', 'Within or Outside always with an icon and a word, not only color.', 'They can be captured on the phone too and, without signal, are sent by themselves when it returns.', 'Every addition, correction or removal is kept in the change history.', 'Each person sees or captures according to the permission of the Measured points column.'],
        },
    },
    {
        key: 'config-botones-todos-2026-12-23', authorizedAt: '2026-12-22T06:00:00Z', liveAt: '2026-12-22T06:00:00Z', scopes: ['web', 'app1'],
        title: { es: 'Configuración de botones: ahora incluye Idioma, Estilo y más', en: 'Button settings: now includes Language, Style and more' },
        what: {
            es: 'En TI › Configuración de botones, «Agregar nueva configuración» lista todos los botones y selecciones donde una persona decide algo: Idioma, Estilo, Letra de las tablas, Barra de arriba, Ruta de acceso y Vista de las categorías (App), además de los de siempre (sin «Guardar» ni «Cancelar»). Dejas un valor puesto para quien no eligió, o lo fijas con candado; «Que cada persona elija» no cambia nada. Lo que cada persona ya eligió sigue mandando. Lo que aún no se puede fijar sale con «Próximamente».',
            en: 'In IT › Button settings, “Add a new button setting” lists every button and choice where a person decides something: Language, Style, Table text size, Top bar, Route and Category view (App), besides the usual ones (no “Save” or “Cancel”). You leave a value set for anyone who has not chosen, or fix it with a lock; “Let each person choose” changes nothing. What each person already chose still wins. What cannot be fixed yet shows “Coming soon”.',
        },
        benefits: {
            es: ['Dejas el idioma o el estilo de toda tu compañía en un solo lugar.', 'Quien ya eligió lo suyo lo conserva, salvo lo que marques con candado.', 'Cada selección solo se ofrece donde existe: Web, App o las dos.', 'Ves lo que falta por llegar: lo que dice «Próximamente».'],
            en: ['You set the language or style for your whole company in one place.', 'Whoever already chose their own keeps it, except what you lock.', 'Each choice is only offered where it exists: Web, App or both.', 'You see what is still to come: whatever says “Coming soon”.'],
        },
    },
    {
        key: 'soporte-una-ventana-2026-12-23', authorizedAt: '2026-12-22T06:00:00Z', liveAt: '2026-12-22T06:00:00Z', scopes: ['web'],
        title: { es: 'Soporte: una sola ventana a la vez y «Cargando…» al instante', en: 'Support: one window at a time and an instant “Loading…”' },
        what: {
            es: 'En Soporte, cuando abres una ventana o panel (la solicitud de soporte, el «¿Qué pasó?» de un aviso, o «Subir de nivel», «Devolver» y «Marcar como resuelto» de un caso), la que estaba abierta se cierra sola: ya no se encima una sobre otra ni se queda la pantalla pasmada. Lo que escribías en la solicitud queda de borrador. Si la otra ventana todavía está enviando, te avisa y espera a que termine. Además, «Pedir soporte» muestra «Cargando…» enseguida si tarda en abrir.',
            en: 'In Support, when you open a window or panel (the support request, the “What happened?” of a notice, or “Move up a level”, “Send back” and “Mark as solved” of a case), the one that was open closes by itself: they no longer pile up and the screen no longer looks frozen. What you were writing in the request is kept as a draft. If the other window is still sending, you are told and it waits until it finishes. Also, “Ask for support” shows “Loading…” right away if it takes a moment to open.',
        },
        benefits: {
            es: ['Ya no se encima una ventana sobre otra.', 'Lo que escribías queda de borrador: no se pierde.', 'Si algo se está enviando, te avisa en vez de quedarse pasmado.', 'Ves «Cargando…» al instante si la solicitud tarda en abrir.'],
            en: ['One window no longer piles on top of another.', 'What you were writing is kept as a draft: it is not lost.', 'If something is being sent, you are told instead of the screen freezing.', 'You see “Loading…” right away if the request takes a moment to open.'],
        },
    },
    {
        key: 'sensores-repisa-2026-12-23', authorizedAt: '2026-12-22T10:32:00Z', liveAt: '2026-12-22T10:32:00Z', scopes: ['web', 'app1'],
        title: { es: 'Sensores de frío: eliges repisa y lado, y los de ambiente van «Sobre un activo»', en: 'Cold sensors: you pick the shelf and side, and ambient ones go “On an asset”' },
        what: {
            es: 'En Catálogos › Activos Fijos, los modelos de refrigerador y cámara fría ahora traen las columnas «Repisas» y «Puerta de cristal». En el Layout, al colocar un sensor de frío dentro de un refrigerador tocas en un dibujo de frente la repisa y el lado (izquierda, centro o derecha) donde va. Un sensor de ambiente puede ir «Sobre un activo»: eliges el activo, la cara, a qué distancia de la esquina izquierda y a qué altura. Lo que ya estaba colocado sigue igual, como «Repisa sin elegir».',
            en: 'In Catalogs › Fixed Assets, the refrigerator and cold-room models now have the “Shelves” and “Glass door” columns. In the Layout, when you place a cold sensor inside a refrigerator you tap, on a front-view drawing, the shelf and the side (left, center or right) where it goes. An ambient sensor can go “On an asset”: you choose the asset, the face, how far from the left corner and how high. What was already placed stays as it was, as “Shelf not chosen”.',
        },
        benefits: {
            es: ['Dices en qué repisa y de qué lado está cada sensor de frío, sin adivinar.', 'Tocas un dibujo del refrigerador visto de frente: sencillo también en el celular.', 'Un sensor de ambiente puede ir pegado a un rack o refrigerador, por la cara que elijas.', 'Si quitas un activo, antes te avisa cuántos sensores se van con él.', 'Alta Activos y la App muestran el lugar exacto: «Dentro de F001, repisa 2 izquierda».', 'Lo ya colocado no cambia; repisas y puerta de cristal quedan en el historial de cambios.'],
            en: ['You say on which shelf and which side each cold sensor sits, without guessing.', 'You tap a front-view drawing of the refrigerator: simple on the phone too.', 'An ambient sensor can sit on a rack or refrigerator, on the face you choose.', 'If you remove an asset, you are first told how many sensors go with it.', 'Asset Registration and the App show the exact spot: “Inside F001, shelf 2 left”.', 'What was already placed does not change; shelves and glass door are kept in the change history.'],
        },
    },
    {
        key: 'sensores-3d-2026-12-23', authorizedAt: '2026-12-22T11:09:00Z', liveAt: '2026-12-22T11:09:00Z', scopes: ['web', 'app1'],
        title: { es: 'Layout 3D: ve adentro de los refrigeradores, con sus repisas y la lectura de cada sensor', en: '3D Layout: see inside the refrigerators, with their shelves and each sensor’s reading' },
        what: {
            es: 'En el Layout 3D de la Web y de la App puedes abrir los refrigeradores como si fueran de vidrio: ves sus repisas y los sensores que van adentro, cada uno con su código y su última temperatura y humedad capturadas en Temperaturas. Los de puerta de cristal ya se ven abiertos; los demás se abren al tocarlos, al elegirlos en una tabla o con el botón «Ver adentro de los refrigeradores» (apagado de entrada; el administrador lo reparte desde el árbol). Los sensores «Sobre un activo» se ven como un disco pegado a su cara.',
            en: 'In the Web and App 3D Layout you can open the refrigerators as if they were glass: you see their shelves and the sensors inside, each with its code and its latest temperature and humidity captured in Temperatures. Glass-door ones already show open; the others open when you tap them, pick them in a table or use the “See inside the fridges” button (off by default; the administrator hands it out from the tree). “On an asset” sensors show as a disc stuck to their face.',
        },
        benefits: {
            es: ['Ves de un vistazo en qué repisa está cada sensor y qué marca su última lectura.', 'Tocas un refrigerador en el 3D y se abre; tocas otra cosa y se cierra.', 'Los de puerta de cristal ya se ven abiertos, sin tocar nada.', 'El 3D sigue ligero: solo se abren los que tocas, eliges o pides ver.', 'Los sensores pegados a un rack o refrigerador se ven como un disco en su cara.'],
            en: ['You see at a glance which shelf each sensor is on and what its latest reading says.', 'Tap a refrigerator in the 3D and it opens; tap something else and it closes.', 'Glass-door ones already show open, with no tapping.', 'The 3D stays light: only the ones you tap, pick or ask to see are opened.', 'Sensors stuck to a rack or refrigerator show as a disc on its face.'],
        },
    },
    {
        key: 'umbral-actividad-completa-2026-12-22', authorizedAt: '2026-12-22T19:00:00Z', liveAt: '2026-12-22T19:00:00Z', scopes: ['app2'],
        title: { es: 'Actividad completa: cada cosa que haces en tus servicios deja su renglón', en: 'Full Activity: everything you do in your services leaves its line' },
        what: {
            es: 'La pestaña Actividad ahora anota cada cosa que haces en tus servicios, no solo lo que creas: cambiar, borrar, descargar tus datos, firmar, guardar tu jornada o quitar un lugar también dejan su tarjeta. Cuando tienes abiertos Capacitación o el Checador (personal, Mi equipo o el de tu negocio), también salen, cada uno con su filtro. Las tarjetas nunca llevan montos ni ubicaciones y se ven igual en el Calendario.',
            en: 'The Activity tab now records everything you do in your services, not only what you create: changing, deleting, downloading your data, signing, saving your workday or removing a place also leave their card. When Training or the Time clock (personal, My team or your business’s) are open for you, they show up too, each with its own filter. Cards never carry amounts or locations and they also appear in the Calendar.',
        },
        benefits: {
            es: ['Ves qué hiciste y cuándo, también lo que borraste o cambiaste.', 'Filtras por servicio, incluidos Capacitación y Checador.', 'Si borras todos tus datos de un servicio, sus tarjetas viejas se borran y queda una sola que lo dice.', 'Nada de montos ni de ubicaciones exactas en las tarjetas.'],
            en: ['You see what you did and when, including what you deleted or changed.', 'You filter by service, including Training and Time clock.', 'If you delete all your data of a service, its old cards are removed and a single one says so.', 'No amounts and no exact locations on the cards.'],
        },
    },
    {
        key: 'umbral-calendario-profundo-2026-12-22', authorizedAt: '2026-12-22T19:00:00Z', liveAt: '2026-12-22T19:05:00Z', scopes: ['app2'],
        title: { es: 'Calendario más profundo: toca algo para ver su detalle y mira tu año de un vistazo', en: 'A deeper Calendar: tap anything to see its details, and see your year at a glance' },
        what: {
            es: 'En el Calendario de Umbral, al tocar cualquier cosa (un evento, una nota, una fecha de otro servicio o algo que ya pasó) se abre su detalle: de qué servicio viene, el día y la hora exacta, su estado, su historia paso a paso y lo demás de ese día, con un botón para ir a ese servicio. Lo que ya pasó aparece como un aro en su hora dentro de Semana y Día. El Año cuenta las cosas de cada día, con más color cuantas más haya, y cada vista explica en una línea para qué sirve.',
            en: 'In the Umbral Calendar, tapping anything (an event, a note, a date from another service or something that already happened) opens its details: which service it comes from, the day and exact time, its status, its story step by step and the rest of that day, with a button to go to that service. What already happened shows as a ring at its hour in Week and Day. Year counts the things on each day, with stronger color the more there are, and each view explains in one line what it is for.',
        },
        benefits: {
            es: ['Sabes qué es cada cosa, de dónde viene y a qué hora pasó, sin salir del Calendario.', 'Ves en qué días del año tienes más cosas.', 'Desde el detalle vas directo al servicio que corresponde.'],
            en: ['You know what each thing is, where it comes from and when it happened, without leaving the Calendar.', 'You see which days of the year are busiest.', 'From the details you go straight to the right service.'],
        },
    },
    {
        key: 'umbral-sesion-unica-2026-12-22', authorizedAt: '2026-12-22T18:45:00Z', liveAt: '2026-12-22T18:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: una sola sesión abierta a la vez', en: 'Umbral: one open session at a time' },
        what: {
            es: 'Ahora Umbral solo puede estar abierto en un aparato a la vez. Si entras desde otro celular o desde otro ícono, la app te avisa «Ya tienes Umbral abierto en otro aparato» y te pregunta si quieres continuar aquí; si dices que sí, el otro se cierra y te lo dice con un mensaje claro. Las checadas que hayas hecho en ese momento se guardan en el celular y se mandan solas cuando vuelvas a entrar.',
            en: 'Umbral can now be open on one device at a time. If you log in from another phone or another icon, the app tells you “Umbral is already open on another device” and asks whether you want to continue here; if you say yes, the other one closes and shows you a clear message. Any punches you made at that moment are saved on the phone and sent by themselves when you log in again.',
        },
        benefits: {
            es: ['Nadie sigue usando tu cuenta en un aparato viejo sin que lo sepas.', 'Si pierdes tu celular, basta con entrar desde otro: el anterior se cierra solo.', 'Tus checadas no se pierden cuando cambia la sesión.'],
            en: ['Nobody keeps using your account on an old device without you knowing.', 'If you lose your phone, just log in from another one: the old one closes by itself.', 'Your punches are not lost when the session changes.'],
        },
    },
    {
        key: 'umbral-actividad-recurrente-2026-12-22', authorizedAt: '2026-12-22T19:30:00Z', liveAt: '2026-12-22T19:30:00Z', scopes: ['app2'],
        title: { es: 'Actividad recurrente: lo que se repite sale una sola vez, con su contador', en: 'Recurring activity: what repeats shows just once, with its counter' },
        what: {
            es: 'En Actividad, lo que haces una y otra vez ahora puede salir en un solo renglón con su contador, por ejemplo «Cambiaste tu foto · 5 veces · desde 20 dic». Tocas el renglón y ves cada vez con su fecha y su hora. Tú decides qué se junta en Cuenta › Mi perfil › Actividad recurrente: eliges desde cuántas veces cuenta como recurrente (de 2 a 10) y qué tipos quieres ver una sola vez. De inicio solo se juntan lo de tu cuenta, la app en el celular y los avisos. Lo que lleva dinero nunca se junta ni lo que está por atender.',
            en: 'In Activity, what you do again and again can now show on a single line with its counter, for example “You changed your photo · 5 times · since Dec 20”. Tap the line and you see every time with its date and hour. You decide what is put together in Account › My profile › Recurring activity: you choose from how many times it counts as recurring (2 to 10) and which kinds you want to see just once. At first only your account, the phone app and notices are put together. Anything with money is never put together, and neither is what needs your attention.',
        },
        benefits: {
            es: ['Tu Actividad ya no se llena de lo mismo.', 'Tocas el renglón y ves cada vez con su fecha y su hora.', 'Tú eliges qué se junta y desde cuántas veces, y puedes volver a lo de inicio.', 'Los gastos, préstamos y lo por atender siempre se ven completos.'],
            en: ['Your Activity no longer fills up with the same thing.', 'Tap the line and you see every time with its date and hour.', 'You choose what is put together and from how many times, and you can go back to the defaults.', 'Expenses, loans and anything needing your attention always show in full.'],
        },
    },
    {
        key: 'umbral-checador-proximamente-2026-12-22', authorizedAt: '2026-12-22T19:00:00Z', liveAt: '2026-12-22T19:05:00Z', scopes: ['app2'],
        title: { es: 'Umbral: el Checador ya aparece en Servicios como «Próximamente»', en: 'Umbral: the Time clock now shows in Services as “Coming soon”' },
        what: {
            es: 'El Checador ya sale en tus Servicios y en el anillo de Inicio, junto a Conecta y GPS, con la etiqueta «Próximamente». Todavía no se puede abrir: en cuanto SGN lo abra, la misma ficha te deja empezar tu mes de prueba y checar con un botón grande. Mientras tanto puedes tocar la «i» para leer qué hace.',
            en: 'The Time clock now shows in your Services and in the ring on Home, next to Connect and GPS, with the “Coming soon” label. It cannot be opened yet: as soon as SGN opens it, the same card lets you start your trial month and clock in with one big button. Meanwhile you can tap the “i” to read what it does.',
        },
        benefits: {
            es: ['Ya sabes que el Checador viene en camino y qué va a hacer.', 'No tienes que buscarlo: aparecerá en el mismo lugar cuando esté listo.', 'No se guarda nada tuyo mientras esté cerrado.'],
            en: ['You already know the Time clock is on its way and what it will do.', 'You do not have to look for it: it will appear in the same place when it is ready.', 'Nothing of yours is saved while it is closed.'],
        },
    },
    {
        key: 'umbral-inicio-hoy-manana-2026-12-22', authorizedAt: '2026-12-22T20:30:00Z', liveAt: '2026-12-22T20:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: Inicio ahora separa Hoy, Mañana y Lo próximo, y los ordena por importancia', en: 'Umbral: Home now splits Today, Tomorrow and Coming up, sorted by importance' },
        what: {
            es: 'En Inicio, «Necesita tu atención» se juntó con «Hoy»: ahí ves lo de hoy ordenado en Urgente, Importante y No importante, y puedes filtrarlo con un botón. Abajo está «Mañana» y después «Lo próximo». Lo que se te pasó (un pago o una factura sin atender) sale arriba como «Atrasado». Umbral decide solo qué tan importante es cada cosa (por ejemplo, un pago que vence hoy es Urgente), y con el «⋮» de cada renglón tú puedes cambiarlo o volver a dejarlo en automático. Hoy y Mañana cambian a las 12 de la noche de tu hora.',
            en: 'On Home, “Needs your attention” is now part of “Today”: you see today sorted into Urgent, Important and Not important, and you can filter it with one button. Below it are “Tomorrow” and then “Coming up”. Anything you missed (an unpaid bill or an invoice you did not handle) shows on top as “Overdue”. Umbral decides on its own how important each thing is (for example, a payment due today is Urgent), and with the “⋮” on each line you can change it or leave it automatic again. Today and Tomorrow change at midnight of your own time.',
        },
        benefits: {
            es: ['Ves primero lo que no puede esperar.', 'Filtras lo de hoy por Urgente, Importante o No importante con un toque.', 'Si no estás de acuerdo con la importancia que puso Umbral, la cambias tú con el «⋮».', 'Tus pagos, citas, eventos, notas con fecha y fechas especiales están en un solo lugar.', 'Nada de lo que ya veías en Inicio se perdió: solo cambió de lugar.'],
            en: ['You see first what cannot wait.', 'You filter today by Urgent, Important or Not important with one tap.', 'If you do not agree with the importance Umbral chose, you change it with the “⋮”.', 'Your payments, appointments, events, dated notes and special dates are in one place.', 'Nothing you used to see on Home was lost: it only moved.'],
        },
    },
    {
        key: 'umbral-proximamente-fichas-2026-12-22', authorizedAt: '2026-12-22T22:00:00Z', liveAt: '2026-12-22T22:05:00Z', scopes: ['app2'],
        title: { es: 'Próximamente ahora con logo: toca un servicio y mira qué es y qué te dará', en: 'Coming soon now with a logo: tap a service and see what it is and what you will get' },
        what: {
            es: 'Al final del Inicio, «Próximamente» ahora muestra el logo de cada servicio que aún no abre, en fichas chicas. Toca una ficha y se abre «Qué es»: de qué se trata, sus beneficios y cuándo llega. La misma pantalla se abre desde la tarjeta «Próximamente» de Servicios. Si quieres, toca «Avísame cuando esté»: solo se guarda que quieres el aviso y, cuando el servicio abra, te lo decimos en la campana, una sola vez. Lo puedes quitar cuando quieras.',
            en: 'At the bottom of Home, “Coming soon” now shows the logo of each service that is not open yet, as small cards. Tap a card and “What it is” opens: what it is about, its benefits and when it arrives. The same screen opens from the “Coming soon” card in Services. If you like, tap “Tell me when it is ready”: we only save that you want the alert and, when the service opens, we tell you in the bell, just once. You can remove it any time.',
        },
        benefits: {
            es: ['Ves de un vistazo qué servicios vienen en camino.', 'Un toque y sabes qué es cada uno y qué te dará.', 'Pides el aviso sin dar ningún dato más.', 'Quitas el aviso cuando quieras.'],
            en: ['You see at a glance which services are on their way.', 'One tap and you know what each one is and what you will get.', 'You ask for the alert without giving any more data.', 'You can remove the alert any time.'],
        },
    },
    {
        key: 'umbral-importancia-al-crear-2026-12-22', authorizedAt: '2026-12-22T22:00:00Z', liveAt: '2026-12-22T22:00:00Z', scopes: ['app2'],
        title: { es: 'Umbral: elige qué tan importante es un evento o una nota al crearlos', en: 'Umbral: choose how important an event or a note is when you create it' },
        what: {
            es: 'Ahora, al crear o editar un evento del Calendario o una nota con fecha, puedes elegir «¿Qué tan importante es?»: Automática, Urgente, Importante o No importante. Lo que elijas sale así en el Inicio (Hoy, Mañana y Lo próximo) y en el Calendario, con el mismo ícono y la misma palabra. «Automática» deja que Umbral decida solo, como hasta ahora. Si después la cambias con el «⋮» del Inicio, manda lo que elijas ahí. La importancia es solo tuya: si compartes una nota, las demás personas no la ven.',
            en: 'Now, when you create or edit a Calendar event or a dated note, you can choose “How important is it?”: Automatic, Urgent, Important or Not important. What you choose shows the same way on Home (Today, Tomorrow and Coming up) and in the Calendar, with the same icon and the same word. “Automatic” lets Umbral decide on its own, as before. If you later change it with the “⋮” on Home, what you pick there wins. The importance is yours alone: if you share a note, the other people do not see it.',
        },
        benefits: {
            es: ['Decides desde el principio qué va primero en tu Inicio.', '«Automática» sigue igual que antes: Umbral decide solo.', 'Ves el mismo ícono y la misma palabra en el Inicio y en el Calendario.', 'Con el «⋮» del Inicio siempre puedes cambiarla después.', 'Es solo tuya: no se comparte con nadie.'],
            en: ['You decide from the start what goes first on your Home.', '“Automatic” works as before: Umbral decides on its own.', 'You see the same icon and the same word on Home and in the Calendar.', 'With the “⋮” on Home you can always change it later.', 'It is yours alone: it is not shared with anyone.'],
        },
    },
    {
        key: 'umbral-que-es-urgente-2026-12-22', authorizedAt: '2026-12-22T22:00:00Z', liveAt: '2026-12-22T22:10:00Z', scopes: ['app2'],
        title: { es: 'Umbral: en Mi perfil eliges qué es urgente para ti', en: 'Umbral: in My profile you choose what is urgent for you' },
        what: {
            es: 'En Cuenta › Mi perfil hay una pantalla nueva, «Qué es urgente para mí». Tiene solo tres reglas con opciones cortas: cuándo un pago o factura pasa a Urgente (el día que vence, 1 día antes o 3 días antes), cuándo una cita o evento con hora pasa a Urgente (1 hora antes, 3 horas antes o todo el día) y si tus fechas especiales son Importantes o No importantes. Al cambiar una regla, tu Inicio se acomoda al instante. Si no tocas nada, todo sigue como siempre, y el ⋮ de cada renglón siempre manda sobre estas reglas.',
            en: 'In Account › My profile there is a new screen, “What is urgent for me”. It has just three rules with short options: when a payment or invoice becomes Urgent (the day it is due, 1 day before or 3 days before), when an appointment or event with a time becomes Urgent (1 hour before, 3 hours before or all day) and whether your special dates are Important or Not important. When you change a rule, your Home sorts itself right away. If you touch nothing, everything stays as always, and the ⋮ on each line always wins over these rules.',
        },
        benefits: {
            es: ['Tú decides cuándo algo ya es urgente para ti.', 'Solo tres reglas, con opciones cortas y sin números sueltos.', 'Tu Inicio se acomoda al instante cuando cambias una regla.', 'El ⋮ de cada renglón siempre manda sobre las reglas.', 'Con «Restablecer a lo recomendado» vuelves a lo de siempre.'],
            en: ['You decide when something is already urgent for you.', 'Just three rules, with short options and no loose numbers.', 'Your Home sorts itself right away when you change a rule.', 'The ⋮ on each line always wins over the rules.', 'With “Reset to recommended” you go back to how it always was.'],
        },
    },
    {
        key: 'umbral-avisos-urgente-2026-12-22', authorizedAt: '2026-12-22T23:00:00Z', liveAt: '2026-12-22T23:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: avisos en tu teléfono solo para lo urgente', en: 'Umbral: phone alerts only for what is urgent' },
        what: {
            es: 'En Cuenta › Notificaciones hay un tipo nuevo, «Lo urgente». Viene apagado: si lo enciendes (con «Completa» o «Solo un aviso»), Umbral te manda como máximo dos avisos al día: un resumen entre las 8:00 y las 11:00 de tu hora, con cuántas cosas urgentes tienes, y un aviso corto cuando algo urgente con hora empieza en una hora o menos. Usa las mismas reglas de tu Inicio: tu ⋮, lo que elegiste al crear y lo que pusiste en «Qué es urgente para mí». Nunca lleva nombres ni montos y respeta tu horario sin avisos.',
            en: 'In Account › Notifications there is a new type, “What is urgent”. It comes turned off: if you turn it on (with “Full” or “Just a heads-up”), Umbral sends you at most two alerts a day: a summary between 8:00 and 11:00 your time, with how many urgent things you have, and a short alert when something urgent with a time starts in an hour or less. It uses the same rules as your Home: your ⋮, what you chose when creating it and what you set in “What is urgent for me”. It never has names or amounts and it respects your quiet hours.',
        },
        benefits: {
            es: ['Solo te avisa de lo urgente: nada de ruido de más.', 'Como máximo dos avisos al día y nunca el mismo dos veces.', 'Usa las mismas reglas de tu Inicio y de «Qué es urgente para mí».', 'Nunca lleva nombres ni montos: solo cuántas cosas son.', 'Respeta tu horario sin avisos.', 'Viene apagado: tú decides si lo quieres.'],
            en: ['It only alerts you about what is urgent: no extra noise.', 'At most two alerts a day and never the same one twice.', 'It uses the same rules as your Home and “What is urgent for me”.', 'It never has names or amounts: just how many things there are.', 'It respects your quiet hours.', 'It comes turned off: you decide whether you want it.'],
        },
    },
    {
        key: 'umbral-mercadito-proximamente-2026-12-22', authorizedAt: '2026-12-22T23:30:00Z', liveAt: '2026-12-22T23:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: «Mercadito» viene en camino y ya aparece en Servicios', en: 'Umbral: “Mercadito” is on its way and now shows in Services' },
        what: {
            es: 'Mercadito ya sale en tus Servicios y en el Inicio como «Próximamente». Todavía no se puede abrir: será el lugar para subir lo que ya no quieres, venderlo o cambiarlo, y comprar lo que te guste. Solo participará quien contrate el servicio. Toca su ficha para leer qué es y pide que te avisemos en la campana cuando abra.',
            en: 'Mercadito now shows in your Services and on Home as “Coming soon”. It cannot be opened yet: it will be the place to post what you no longer want, sell it or swap it, and buy what you like. Only people who sign up for the service will take part. Tap its card to read what it is and ask us to tell you in the bell when it opens.',
        },
        benefits: {
            es: ['Ya sabes que Mercadito viene en camino y qué va a hacer.', 'Puedes pedir que te avisemos en la campana cuando abra.', 'SGN nunca guarda tarjetas ni mueve tu dinero.', 'No se guarda nada tuyo mientras esté cerrado.'],
            en: ['You already know Mercadito is on its way and what it will do.', 'You can ask us to tell you in the bell when it opens.', 'SGN never keeps cards or moves your money.', 'Nothing of yours is saved while it is closed.'],
        },
    },
    {
        key: 'umbral-checador-checar-claro-2026-12-22', authorizedAt: '2026-12-22T23:30:00Z', liveAt: '2026-12-22T23:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: la pantalla «Checar» del Checador, más clara y de un vistazo', en: 'Umbral: the Time clock “Clock” screen, clearer at a glance' },
        what: {
            es: 'Si ya tienes el Checador en Umbral, la pantalla «Checar» cambió. Arriba ves en grande en qué estás (fuera de turno, trabajando, en descanso o terminaste por hoy) y, si pusiste tu jornada, un anillo con lo que llevas y lo que te falta, con la hora en que podrías salir. Hay un solo botón grande que dice justo lo que toca (Entrada, Salida, Descanso o Regresé), una línea con tu día y dos tarjetas con tu semana y tu tiempo extra. Lo de tu ubicación quedó a un toque, en «Cómo cuidamos tu ubicación». Checar, Deshacer y checar sin señal funcionan igual.',
            en: 'If you already have the Time clock in Umbral, the “Clock” screen changed. On top you see in big letters where you are (off shift, working, on break or done for today) and, if you set your schedule, a ring with what you have done and what is left, with the time you could leave. There is one big button that says exactly what comes next (Clock in, Clock out, Break or I am back), a line with your day and two cards with your week and your overtime. Your location notes are one tap away, in “How we protect your location”. Clocking, Undo and clocking without signal work the same.',
        },
        benefits: {
            es: ['Ves tu día de un vistazo: el estado, lo que llevas y lo que te falta.', 'Un solo botón grande que cambia según el momento: no hay que buscarlo.', 'Una línea de tiempo con tu entrada, tu descanso y tu salida de hoy.', 'Al checar ves la hora y dónde quedó, y tienes 30 segundos para deshacer.', 'Tu ubicación se guarda igual que antes: solo al checar y nadie más la ve.'],
            en: ['You see your day at a glance: the status, what you have done and what is left.', 'One big button that changes with the moment: nothing to look for.', 'A timeline with your clock-in, your break and your clock-out of today.', 'When you clock you see the time and where it was saved, and you have 30 seconds to undo.', 'Your location is saved just like before: only when you clock and nobody else sees it.'],
        },
    },
    {
        key: 'umbral-inicio-consejo-frase-en-hoy-2026-12-22', authorizedAt: '2026-12-22T23:50:00Z', liveAt: '2026-12-22T23:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: el Consejo y la Frase del día ahora salen en tu lista de «Hoy»', en: 'Umbral: the Tip and the Phrase of the day now show in your “Today” list' },
        what: {
            es: 'En el Inicio, el «Consejo del día» y la «Frase del día» ya no son dos tarjetas aparte: salen como dos renglones al final de tu lista de «Hoy», como un pendiente más (No importantes, a menos que tú los subas con el ⋮). Tócalos para leerlos completos. Además, el filtro de «Hoy» ahora son cuatro íconos (Todo, Urgente, Importante y No importante) en la misma línea del título: el elegido se marca con un aro y su nombre sale debajo del título, y cada uno trae su número.',
            en: 'On Home, the “Tip of the day” and the “Phrase of the day” are no longer two separate cards: they show as two rows at the end of your “Today” list, like one more to-do (Not important, unless you raise them with the ⋮). Tap them to read them in full. Also, the “Today” filter is now four icons (All, Urgent, Important and Not important) on the same line as the title: the chosen one gets a ring and its name shows under the title, and each one carries its number.',
        },
        benefits: {
            es: ['Lo de hoy queda junto, en una sola lista.', 'Se tocan igual que antes: abren el consejo o la frase completos.', 'Puedes subirlos de importancia con el ⋮ si te interesan más.', 'El filtro ocupa menos espacio y se alcanza con el pulgar.'],
            en: ['Everything for today sits together, in one list.', 'You tap them just like before: they open the full tip or phrase.', 'You can raise their importance with the ⋮ if you care more about them.', 'The filter takes less room and is easy to reach with your thumb.'],
        },
    },
    {
        key: 'umbral-inicio-anillo-sin-empalmes-2026-12-22', authorizedAt: '2026-12-22T23:55:00Z', liveAt: '2026-12-22T23:55:00Z', scopes: ['app2'],
        title: { es: 'Umbral: los nombres de los servicios en el anillo ya no se empalman', en: 'Umbral: service names around the ring no longer overlap' },
        what: {
            es: 'Al abrir el ojito del Inicio, los letreros con el nombre y el estado de cada servicio ya no se encimaban con las tarjetas de arriba ni con la barra de abajo, y cada línea llega ahora a su letrero. El anillo se hace un poco más alto cuando hacen falta más letreros (con 14 servicios); con menos servicios se ve igual que antes. El anillo limpio (con el ojito cerrado) no cambia.',
            en: 'When you open the eye on Home, the labels with the name and status of each service no longer piled on top of the cards above or the bar below, and each line now reaches its label. The ring grows a little taller when more labels are needed (with 14 services); with fewer services it looks the same as before. The clean ring (eye closed) does not change.',
        },
        benefits: {
            es: ['Se leen todos los nombres y estados sin que se pisen.', 'Cada línea guía llega a su letrero.', 'Con pocos servicios, todo se ve como antes.'],
            en: ['You can read every name and status without them overlapping.', 'Each guide line reaches its label.', 'With few services, everything looks as before.'],
        },
    },
    {
        key: 'umbral-checador-semana-2026-12-22', authorizedAt: '2026-12-22T23:45:00Z', liveAt: '2026-12-22T23:45:00Z', scopes: ['app2'],
        title: { es: 'Umbral: tu semana de un vistazo en el Checador', en: 'Umbral: your week at a glance in the Time clock' },
        what: {
            es: 'En el Checador de Umbral, la tarjeta «Esta semana» de la pantalla «Checar» ahora se toca y te lleva a tu análisis. Ahí, además de tus horas y tu tiempo extra, ves cuántos «Días cumplidos» llevas (los días en que llegaste a tus horas; sin presión: no hay regaños ni puntos) y cuánto descansaste. La tabla del análisis suma una columna de descanso. Nada de esto calcula sueldos: es tu cuenta personal.',
            en: 'In the Umbral Time clock, the “This week” card on the “Clock” screen can now be tapped and takes you to your analysis. There, besides your hours and your overtime, you see how many “Days met” you have (the days you reached your hours; no pressure: no scolding and no points) and how much you rested. The analysis table adds a break column. None of this calculates pay: it is your personal account.',
        },
        benefits: {
            es: ['Tocas «Esta semana» y ves tu semana completa, día por día.', '«Días cumplidos» cuenta lo bueno: los días en que llegaste a tus horas.', 'Ves cuánto descansaste cada día y en el periodo.', 'Sin regaños, sin puntos y sin sueldos: es solo para ti.'],
            en: ['Tap “This week” and see your whole week, day by day.', '“Days met” counts the good: the days you reached your hours.', 'You see how much you rested each day and in the period.', 'No scolding, no points and no pay: it is only for you.'],
        },
    },
    {
        key: 'umbral-checador-olvidos-2026-12-22', authorizedAt: '2026-12-22T23:50:00Z', liveAt: '2026-12-22T23:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: si se te olvida checar, lo corriges tú', en: 'Umbral: if you forget to clock, you fix it yourself' },
        what: {
            es: 'En «Mis checadas» del Checador de Umbral hay un botón nuevo, «Corregir una checada»: si se te olvidó checar tu salida (o la entrada de hoy), pones la hora real y un motivo (se me olvidó, no tuve señal u otro). Queda marcada «Corregida por ti», no se borra nada de lo que ya estaba y puedes quitar la corrección. Hasta 7 días atrás. Cada día de «Mis checadas» muestra también su descanso. En «Mi jornada» hay opciones (tu hora de entrada y avisos de olvido, tiempo extra y descanso): todas nacen apagadas y los avisos solo funcionan cuando SGN los abra y tú los prendas.',
            en: 'In “My punches” of the Umbral Time clock there is a new button, “Correct a punch”: if you forgot to clock out (or today\'s clock-in), you set the real time and a reason (I forgot, I had no signal or other). It is marked “Corrected by you”, nothing that was already there is deleted and you can remove the correction. Up to 7 days back. Each day in “My punches” also shows its break. In “My schedule” there are options (your start time and reminders for forgetting, overtime and rest): all start off and the reminders only work once SGN opens them and you turn them on.',
        },
        benefits: {
            es: ['Corriges una salida o entrada olvidada con la hora real y tu motivo.', 'Queda marcada «Corregida por ti»; lo anterior no se borra.', 'Puedes quitar tu corrección si te equivocaste de hora.', 'Los avisos de olvido nacen apagados: tú decides si los quieres.', 'Nada de esto calcula sueldo ni lo ve nadie más.'],
            en: ['You fix a forgotten clock-out or clock-in with the real time and your reason.', 'It is marked “Corrected by you”; what was there is not deleted.', 'You can remove your correction if you got the time wrong.', 'Forgot-to-clock reminders start off: you decide if you want them.', 'None of this calculates pay and nobody else sees it.'],
        },
    },
    {
        key: 'umbral-checador-panel-hoy-2026-12-22', authorizedAt: '2026-12-22T23:45:00Z', liveAt: '2026-12-22T23:45:00Z', scopes: ['app2'],
        title: { es: 'Umbral: «Mi equipo» del Checador ahora te dice quién ya checó hoy', en: 'Umbral: the Time clock “My team” now tells you who has clocked today' },
        what: {
            es: 'Si administras un grupo en «Mi equipo» del Checador, la pestaña «Hoy» cambió. Arriba ves en grande cuántas personas ya checaron («7 de 9») y debajo, primero, a quien falta por checar, a quien trae un turno abierto de más, a quien checó fuera del lugar y a quien llegó tarde. Cada persona trae su estado y desde qué hora; con «Ver su día» abres su entrada, descanso y salida de hoy. Si tienes varios grupos los cambias ahí mismo.',
            en: 'If you run a group in the Time clock “My team”, the “Today” tab changed. On top you see in big letters how many people have clocked already (“7 of 9”) and below, first, whoever is missing, whoever has a shift open too long, whoever clocked outside the place and whoever arrived late. Each person shows their status and since what time; with “See their day” you open their clock-in, break and clock-out of today. If you have several groups you switch between them right there.',
        },
        benefits: {
            es: ['Ves de un vistazo cuántas personas ya llegaron.', 'Quien falta o trae algo raro sale primero.', 'Cada persona muestra su estado, desde qué hora y si está dentro del lugar.', 'Con «Ver su día» ves su línea de hoy con la duración del descanso.', 'Solo ves lo que se checa en el lugar y el horario del grupo: nunca su Checador personal.', 'Cambias de grupo sin salir de la pantalla.'],
            en: ['You see at a glance how many people have arrived.', 'Whoever is missing or has something odd comes first.', 'Each person shows their status, since what time and whether they are inside the place.', 'With “See their day” you see their line for today with the length of the break.', 'You only see what is clocked in the place and the schedule of the group: never their personal time clock.', 'You switch groups without leaving the screen.'],
        },
    },
    {
        key: 'umbral-checador-resumenes-2026-12-22', authorizedAt: '2026-12-22T23:45:00Z', liveAt: '2026-12-22T23:45:00Z', scopes: ['app2'],
        title: { es: 'Umbral: resúmenes del equipo en el Checador, con cumplimiento y comparación', en: 'Umbral: team summaries in the Time clock, with schedule met and comparison' },
        what: {
            es: 'En «Mi equipo» del Checador, la pestaña «Horas» ahora te dice por persona cuánto trabajó contra lo que pedía el horario hasta hoy («38 h de 40 h») y qué porcentaje del horario cumplió, en orden alfabético y sin ranking. Con «Comparar con el periodo anterior» ves lo mismo del tramo equivalente de la semana, quincena o mes pasado. Puedes bajar un segundo archivo CSV con el cumplimiento; el CSV de horas de siempre no cambia.',
            en: 'In the Time clock “My team”, the “Hours” tab now tells you, per person, how much they worked against what the schedule asked for up to today (“38 h of 40 h”) and what percentage of the schedule they met, in alphabetical order and with no ranking. With “Compare with the previous period” you see the same for the equivalent stretch of the previous week, fortnight or month. You can download a second CSV file with the schedule met; the usual hours CSV does not change.',
        },
        benefits: {
            es: ['Ves horas trabajadas contra horas del horario, por persona y del grupo.', 'El cumplimiento va a la par del día: a media jornada no sale «menos» por lo que aún no toca.', 'Comparas con el mismo tramo del periodo anterior, sin buenos ni malos.', 'La lista va en orden alfabético: no hay podio ni «los peores».', 'Un segundo CSV con el cumplimiento; el de horas sigue igual.', 'Es un registro de horas, no una nómina.'],
            en: ['You see hours worked against scheduled hours, per person and for the group.', 'The schedule met keeps pace with the day: at mid-day it does not show “less” for what is not due yet.', 'You compare with the same stretch of the previous period, with no good or bad.', 'The list is in alphabetical order: there is no podium and no “the worst”.', 'A second CSV with the schedule met; the hours one stays the same.', 'It is a record of hours, not payroll.'],
        },
    },
    {
        key: 'umbral-avatar-detallado-2026-12-22', authorizedAt: '2026-12-23T00:30:00Z', liveAt: '2026-12-23T00:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: «Crear mi avatar» ahora es mucho más detallado y va por apartados', en: 'Umbral: “Create my avatar” is now far more detailed and works by sections' },
        what: {
            es: 'El constructor de avatar de Umbral pasó de 7 a 27 rasgos y ahora va por apartados: Cara, Pelo, Ojos, Cejas, Nariz, Boca, Barba, Lentes, Ropa, Cabeza y Fondo. Eliges forma de cara, 8 tonos de piel, 12 peinados con canas, ojos de varias formas y colores, cejas, nariz y boca con su tamaño, bigote, perilla, lentes de sol, gorra, gorro, aretes y un color propio para pelo, ropa y fondo. Puedes deshacer y rehacer tus cambios. El avatar que ya tenías se abre igual para seguir mejorándolo.',
            en: 'The Umbral avatar builder went from 7 to 27 traits and now works by sections: Face, Hair, Eyes, Brows, Nose, Mouth, Beard, Glasses, Clothes, Head and Background. You choose face shape, 8 skin tones, 12 hairstyles with gray hair, eyes in several shapes and colors, eyebrows, nose and mouth with their size, mustache, goatee, sunglasses, cap, beanie, earrings and your own color for hair, clothes and background. You can undo and redo your changes. The avatar you already had opens the same, so you can keep improving it.',
        },
        benefits: {
            es: ['Once apartados con miniaturas que muestran cómo te quedaría cada opción.', 'Barras para ajustar la separación y el tamaño de los ojos, el grosor de las cejas, la nariz, la boca y las canas.', 'Colores propios para el pelo, la ropa y el fondo.', 'Deshacer y Rehacer hasta 20 pasos, y «Al azar» para ver ideas.', 'Tu avatar de antes se abre exactamente igual y lo puedes seguir mejorando.', 'Si luego subes una foto normal, tu avatar queda en «Mis fotos guardadas» y puedes volver a él.'],
            en: ['Eleven sections with thumbnails that show how each option would look on you.', 'Bars to adjust eye spacing and size, eyebrow thickness, nose, mouth and gray hair.', 'Your own colors for hair, clothes and background.', 'Undo and Redo up to 20 steps, and “Random” to see ideas.', 'Your earlier avatar opens exactly the same and you can keep improving it.', 'If you later upload a normal photo, your avatar stays in “My saved photos” and you can go back to it.'],
        },
    },
    {
        key: 'umbral-barra-delgada-2026-12-22', authorizedAt: '2026-12-23T01:30:00Z', liveAt: '2026-12-23T01:30:00Z', scopes: ['app2'],
        title: { es: 'Umbral: la barra de arriba vuelve a ser delgada en los días de celebración', en: 'Umbral: the top bar is slim again on celebration days' },
        what: {
            es: 'En las pantallas de adentro de Umbral (Capacitación, Calendario, Finanzas, Notas y las demás), la frase corta de la celebración de hoy (por ejemplo «Las Posadas · Noche 7 de 9») ya cabe en un solo renglón, y la barra morada vuelve a medir lo mismo que en el Inicio. Antes la frase se partía en dos y la barra se hacía más gruesa. El nombre de la pantalla sigue dejando libre el dibujo de la fecha: si es muy largo, baja a un segundo renglón en vez de montarse encima. El Inicio y la Cuenta no cambian.',
            en: 'On the inner screens of Umbral (Training, Calendar, Finance, Notes and the rest), the short phrase of today\'s celebration (for example “Las Posadas · Night 7 of 9”) now fits on a single line, and the purple bar is the same height as on Home again. Before, the phrase split in two and the bar got thicker. The screen name still leaves the drawing of the date clear: if it is very long, it goes to a second line instead of sitting on top of it. Home and Account do not change.',
        },
        benefits: {
            es: ['La barra de arriba ocupa menos y deja más lugar a lo tuyo.', 'La frase de la fecha se lee completa, en un renglón.', 'Todas las pantallas de adentro se ven con la misma barra delgada.'],
            en: ['The top bar takes less room and leaves more space for your things.', 'The phrase of the date reads in full, on one line.', 'All the inner screens show the same slim bar.'],
        },
    },
    {
        key: 'umbral-capacitacion-compacta-2026-12-22', authorizedAt: '2026-12-23T01:35:00Z', liveAt: '2026-12-23T01:35:00Z', scopes: ['app2'],
        title: { es: 'Umbral: Capacitación queda más compacta arriba, con «De mi negocio» en una fila', en: 'Umbral: Training is more compact at the top, with “From my business” in one row' },
        what: {
            es: 'En Capacitación, el nombre de la pantalla ya no se repite en grande debajo de la barra de arriba (sigue ahí para los lectores de pantalla), y «De mi negocio» pasó de ser una tarjeta alta a una fila pequeña: ícono, el nombre, una frase corta y «Abrir ›». Toda la fila se toca y abre lo mismo que antes; la explicación larga la ves en el Modo ayuda. Así tus conteos de «Todas», «Pendientes» y «Terminadas» y tu objetivo suben y se ven más cosas sin bajar. «Certificados» y «Biblioteca» conservan su título.',
            en: 'In Training, the name of the screen is no longer repeated in big letters under the top bar (it is still there for screen readers), and “From my business” went from a tall card to a small row: an icon, the name, a short phrase and “Open ›”. The whole row is tappable and opens the same thing as before; the long explanation is in Help mode. So your “All”, “Pending” and “Finished” counts and your goal move up and more things show without scrolling. “Certificates” and “Library” keep their title.',
        },
        benefits: {
            es: ['Ves más de tus capacitaciones sin bajar la pantalla.', '«De mi negocio» sigue a un toque, en una fila pequeña con su «Abrir ›».', 'Toda la fila se toca, no solo el botón.', 'La explicación completa de «De mi negocio» está en el Modo ayuda y la lee el lector de pantalla.'],
            en: ['You see more of your trainings without scrolling.', '“From my business” stays one tap away, in a small row with its “Open ›”.', 'The whole row is tappable, not just the button.', 'The full explanation of “From my business” is in Help mode and screen readers read it.'],
        },
    },
    {
        key: 'umbral-finanzas-titulo-unico-2026-12-22', authorizedAt: '2026-12-23T03:10:00Z', liveAt: '2026-12-23T03:10:00Z', scopes: ['app2'],
        title: { es: 'Umbral: Finanzas personales ya no repite su nombre debajo de la barra', en: 'Umbral: Personal finances no longer repeats its name under the top bar' },
        what: {
            es: 'En Finanzas personales, el nombre de la pantalla ya no se repite en grande debajo de la barra de arriba (sigue ahí para los lectores de pantalla). Si tienes «Mis espacios», su botón sube a la misma línea que «‹ Inicio» y no ocupa una fila aparte.',
            en: 'In Personal finances, the name of the screen is no longer repeated in big letters under the top bar (it is still there for screen readers). If you use “My spaces”, its button moves up to the same line as “‹ Home” instead of taking a row of its own.',
        },
        benefits: {
            es: ['Ves más de tus finanzas sin bajar la pantalla.', '«Mis espacios» sigue a un toque, a la derecha de «‹ Inicio».', 'El lector de pantalla sigue anunciando el nombre de la pantalla.'],
            en: ['You see more of your finances without scrolling.', '“My spaces” stays one tap away, on the right of “‹ Home”.', 'Screen readers still announce the name of the screen.'],
        },
    },
    {
        key: 'umbral-capacitacion-graficos-primero-2026-12-22', authorizedAt: '2026-12-23T00:10:00Z', liveAt: '2026-12-23T00:10:00Z', scopes: ['app2'],
        title: { es: 'Umbral: en Capacitación, los gráficos van primero y cada plan tiene los suyos', en: 'Umbral: in Training, the charts come first and each plan has its own' },
        what: {
            es: 'En Capacitación, lo primero que ves ahora son los gráficos de cómo vas, y siempre están: aunque todavía no tengas planes, el cuadro no desaparece y te invita a armar tu primero (si puedes armarlos). Debajo siguen tus números y tu lista de planes, y «De mi negocio» quedó al final de la pantalla. Además, al abrir un plan ves arriba «Cómo va este plan»: el avance de sus actividades, cuántas están por hacer, en revisión o vencidas (tócalas y ves cuáles son), lo próximo con fecha límite y tu calificación promedio si ya tiene. Si el plan terminó, lo dice con calma.',
            en: 'In Training you now see the charts of how you are doing first, and they are always there: even with no plans yet, the box stays and invites you to make your first one (if you can make plans). Your numbers and your list of plans follow below, and “From my business” moved to the end of the screen. Also, when you open a plan you see “How this plan is going” on top: the progress of its activities, how many are to do, in review or overdue (tap them and you see which ones), what is next with a due date and your average grade if it has one. If the plan is finished, it says so calmly.',
        },
        benefits: {
            es: ['Lo primero que ves son los gráficos de cómo vas, igual que en los demás servicios.', 'Si aún no tienes planes, el cuadro no desaparece: te invita a armar el primero.', 'Cada plan trae su propio panel: avance, estado de sus actividades y lo que sigue.', 'Tocas una cifra y ves qué actividades de ese plan son, por ejemplo las vencidas.', '«De mi negocio» sigue ahí, al final de la pantalla.'],
            en: ['The first thing you see is the charts of how you are doing, just like in the other services.', 'If you have no plans yet, the box does not disappear: it invites you to make the first one.', 'Each plan has its own panel: progress, the state of its activities and what is next.', 'You tap a figure and see which activities of that plan they are, for example the overdue ones.', '“From my business” is still there, at the end of the screen.'],
        },
    },
    {
        key: 'umbral-inicio-tarjeta-servicio-2026-12-22', authorizedAt: '2026-12-23T03:15:00Z', liveAt: '2026-12-23T03:15:00Z', scopes: ['app2'],
        title: { es: 'Umbral: la tarjeta de cada servicio en Inicio, más clara y sin huecos', en: 'Umbral: each service card on Home, clearer and with no empty gaps' },
        what: {
            es: 'Al tocar un servicio en Inicio, su tarjeta ahora tiene una sola fila arriba (volver, su nombre y el ojo) y ya no repite el nombre. Siempre trae su gráfico general: Facturas y Finanzas, y Notas con sus notas por estado; si aún no hay datos sale un gráfico punteado que dice «Aún no hay datos». Si el servicio apenas está en prueba, un anillo grande cuenta tus días. Si todavía no tiene pantalla, abajo dice «Qué es este servicio».',
            en: 'When you tap a service on Home, its card now has a single row at the top (back, its name and the eye) and no longer repeats the name. It always has its main chart: Invoices and Finances, and Notes with your notes by status; if there is no data yet, a dotted chart says “No data yet”. If the service is only in its trial, a big ring counts your days. If it has no screen yet, the bottom says “What this service is”.',
        },
        benefits: {
            es: ['Ves el gráfico más importante de cada servicio nada más abrir su tarjeta.', 'Ya no hay un hueco grande en las tarjetas que aún no tienen datos.', 'Un anillo grande te dice cuántos días te quedan de prueba.', 'Notas muestra cómo van tus notas, sin mostrar su contenido.', '«Qué es este servicio» cuenta de qué trata uno que aún no tiene pantalla.', 'Todo está explicado en el Modo ayuda.'],
            en: ['You see the most important chart of each service as soon as you open its card.', 'There is no big gap left in cards that have no data yet.', 'A big ring tells you how many trial days you have left.', 'Notes shows how your notes are doing, without showing their content.', '“What this service is” tells you what a service with no screen yet is about.', 'Everything is explained in Help mode.'],
        },
    },
    {
        key: 'umbral-inicio-calendario-grafico-2026-12-22', authorizedAt: '2026-12-23T03:50:00Z', liveAt: '2026-12-23T03:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: la tarjeta de Calendario en Inicio ahora muestra tu semana de un vistazo', en: 'Umbral: the Calendar card on Home now shows your week at a glance' },
        what: {
            es: 'En Inicio, al tocar Calendario en la tira de íconos, su tarjeta ya no es solo un número: muestra «Tu semana de un vistazo», con siete columnas (una por día) y cuatro cifras: Hoy, Mañana, Próx. 7 días y Por atender, lo que ya venció y sigue sin hacerse, con aviso y rayas. Son las mismas cifras de la pantalla Calendario y respetan las capas que dejaste encendidas allá. Si no hay nada pendiente, sale el mismo gráfico en gris de muestra y dice «Tu semana está libre». Solo son conteos: nunca se ven los nombres de tus eventos.',
            en: 'On Home, when you tap Calendar in the icon strip, its card is no longer just a number: it shows “Your week at a glance”, with seven columns (one per day) and four figures: Today, Tomorrow, Next 7 days and To handle, which is what is overdue and still not done, with a warning sign and stripes. They are the same figures as on the Calendar screen and follow the layers you left on there. If nothing is pending, the same chart appears in grey as a sample and says “Your week is free”. They are only counts: the names of your events are never shown.',
        },
        benefits: {
            es: ['Ves de un vistazo qué día de la semana está más cargado.', 'Las mismas cifras que en Calendario: Hoy, Mañana, Próx. 7 días y Por atender.', 'Lo vencido se distingue con aviso, rayas y palabra, no solo con color.', 'Sin nada pendiente, el gráfico de muestra dice «Tu semana está libre».', 'Nunca se muestran los nombres de tus eventos, solo cuántos son.'],
            en: ['You see at a glance which day of the week is the busiest.', 'The same figures as in Calendar: Today, Tomorrow, Next 7 days and To handle.', 'What is overdue stands out with a warning sign, stripes and a word, not just color.', 'With nothing pending, the sample chart says “Your week is free”.', 'The names of your events are never shown, only how many there are.'],
        },
    },
    {
        key: 'umbral-titulos-sin-repetir-2026-12-22', authorizedAt: '2026-12-23T03:50:00Z', liveAt: '2026-12-23T03:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: los servicios ya no repiten su nombre debajo de la barra de arriba', en: 'Umbral: services no longer repeat their name under the top bar' },
        what: {
            es: 'En Facturas, Inversiones, Préstamos, Adelanto de quincena, Aprender y Mis espacios, el nombre de la pantalla ya no se repite en grande debajo de la barra de arriba (sigue ahí para los lectores de pantalla). Lo que venía justo abajo sube unos 40 píxeles, así que ves más de tu información sin bajar la pantalla. Las pantallas de adentro que tienen su propio título (por ejemplo «Mis conversaciones» en Conecta) lo conservan.',
            en: 'In Invoices, Investments, Loans, Payroll advance, Learn and My spaces, the name of the screen is no longer repeated in big letters under the top bar (it is still there for screen readers). What was right below moves up about 40 pixels, so you see more of your information without scrolling. Inner screens that have a title of their own (for example “My conversations” in Connect) keep it.',
        },
        benefits: {
            es: ['Ves más de tu información sin bajar la pantalla.', 'Todo se queda igual: solo desaparece el nombre repetido.', 'Los lectores de pantalla siguen anunciando el nombre de cada pantalla.'],
            en: ['You see more of your information without scrolling.', 'Everything else stays the same: only the repeated name goes away.', 'Screen readers still announce the name of each screen.'],
        },
    },
    {
        key: 'umbral-avatar-foto-looks-2026-12-22', authorizedAt: '2026-12-23T03:50:00Z', liveAt: '2026-12-23T03:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: «Crear mi avatar» ahora puede partir de tu foto y trae tres looks', en: 'Umbral: “Create my avatar” can now start from your photo and has three looks' },
        what: {
            es: 'Al abrir «Crear mi avatar» eliges cómo empezar: «Armarlo yo», «Partir de mi foto» o «Al azar», o un look listo (Clásico, Formal o Casual). Con «Partir de mi foto» eliges o tomas una foto, acomodas un óvalo sobre tu cara y tu celular lee los colores de piel, pelo, ropa y fondo; cada uno se cambia al color más parecido de las listas (o a un color propio) y tú eliges el peinado, la barba y los lentes. La foto se queda en tu celular: no se sube, no se guarda y no entra en tu avatar. También puedes ponerla de guía para ajustar el dibujo.',
            en: 'When you open “Create my avatar” you choose how to start: “Build it myself”, “Start from my photo” or “Random”, or a ready-made look (Classic, Formal or Casual). With “Start from my photo” you choose or take a photo, place an oval over your face and your phone reads the skin, hair, clothes and background colors; each one is changed to the closest color in the lists (or to an own color) and you choose the hairstyle, beard and glasses. The photo stays on your phone: it is not uploaded, not saved and does not go into your avatar. You can also use it as a guide to adjust the drawing.',
        },
        benefits: {
            es: ['Tu foto se lee en tu celular: no se sube a ningún lado ni se guarda.', 'El óvalo se mueve y se agranda con el dedo o con botones, y ves lo que se leyó al instante.', 'El peinado, la barba y los lentes no se adivinan: los eliges tú.', '«Mi foto» la deja semitransparente sobre el dibujo, con una barra para mezclar; tu avatar guardado nunca lleva la foto.', 'Tres looks listos que conservan tu tono de piel, y «Deshacer» regresa tu avatar.', 'Todo está explicado en el Modo ayuda.'],
            en: ['Your photo is read on your phone: it is not uploaded anywhere or saved.', 'You move and enlarge the oval with your finger or with buttons, and you see what was read right away.', 'The hairstyle, beard and glasses are not guessed: you choose them.', '“My photo” leaves it semi-transparent over the drawing, with a bar to mix; your saved avatar never carries the photo.', 'Three ready-made looks that keep your skin tone, and “Undo” brings your avatar back.', 'Everything is explained in Help mode.'],
        },
    },
    {
        key: 'umbral-avatar-foto-desde-looks-2026-12-23', authorizedAt: '2026-12-23T06:45:00Z', liveAt: '2026-12-23T06:45:00Z', scopes: ['app2'],
        title: { es: 'Umbral: ya puedes sumar tu foto desde «Looks» al armar tu avatar', en: 'Umbral: you can now add your photo from “Looks” while building your avatar' },
        what: {
            es: 'Si empezaste tu avatar sin foto, en el apartado «Looks» ahora está «Agregar mi foto»: ya no tienes que cancelar y volver a empezar. Puedes usar los colores que tu celular lea de ella, o dejarla solo como guía para calcar sin cambiar los colores que ya elegiste. La foto se queda en tu celular.',
            en: 'If you started your avatar without a photo, the “Looks” section now has “Add my photo”: no need to cancel and start over. You can use the colors your phone reads from it, or keep it only as a tracing guide without changing the colors you already chose. The photo stays on your phone.',
        },
        benefits: {
            es: ['No pierdes lo que ya habías armado.', 'Puedes usarla solo como guía, sin que cambie tus colores.', 'Con «Atrás» la foto se olvida; no se sube ni se guarda.'],
            en: ['You keep what you had already built.', 'You can use it only as a guide, without changing your colors.', '“Back” forgets the photo; it is not uploaded or saved.'],
        },
    },
    {
        key: 'umbral-checar-equipo-2026-12-23', authorizedAt: '2026-12-23T14:50:00Z', liveAt: '2026-12-23T14:50:00Z', scopes: ['app2'],
        title: { es: 'Umbral: quien checa en «Mi equipo» ya ve su día de un vistazo', en: 'Umbral: if you clock in “My team” you now see your day at a glance' },
        what: {
            es: 'La pantalla «Checar» de quien checa en un grupo de «Mi equipo» quedó igual de clara que la personal: en grande si estás trabajando, en descanso o fuera de turno; el anillo del día con el horario del grupo; un solo botón con lo que toca; la línea de tiempo de hoy y la semana. No pide poner jornada: manda el horario de quien administra el grupo.',
            en: 'The “Clock” screen for people who clock in a “My team” group is now as clear as the personal one: large status (working, on break or off shift), a day ring using the group schedule, one button with what is next, today’s timeline and your week. It never asks you to set a schedule: the group administrator’s schedule applies.',
        },
        benefits: {
            es: ['Ves a qué hora entra el grupo y cuánto te falta.', 'Un solo botón grande: Entrada, Descanso o Salida.', 'Si llegaste tarde, se ve junto a tu entrada, en horas y minutos.'],
            en: ['You see the group’s start time and how much is left.', 'One big button: Clock in, Break or Clock out.', 'If you arrived late, it shows next to your clock-in, in hours and minutes.'],
        },
    },
    {
        key: 'umbral-checador-comida-noche-2026-12-23', authorizedAt: '2026-12-23T15:33:00Z', liveAt: '2026-12-23T15:33:00Z', scopes: ['app2'],
        title: { es: 'Checador de Umbral: comida, salida temprana, turnos de noche y el sitio de cada registro', en: 'Umbral clock: meal break, leaving early, night shifts and the place of each record' },
        what: {
            es: 'Al pausar eliges Descanso o Comida. Si sales antes de tiempo se te pide el motivo; en «Mi equipo», quien dirige el grupo lo autoriza. Las jornadas que pasan de la medianoche cuentan en el día en que empezaron. Y en «Mis checadas» cada registro muestra su sitio: al tocarlo se abre el mapa.',
            en: 'When you pause you choose Break or Meal. If you leave early you are asked why; in “My team”, whoever runs the group approves it. Shifts that go past midnight count on the day they started. And in “My punches” each record shows its place: tap it to open the map.',
        },
        benefits: {
            es: ['La comida queda aparte del descanso.', 'Quien trabaja de noche ya no aparece con 0 minutos ni «Sin checar».', 'Ves dónde checaste cada registro, sin salir de la lista.'],
            en: ['Meals are kept apart from breaks.', 'Night workers no longer show 0 minutes or “Not clocked in”.', 'You see where each record was made, right in the list.'],
        },
    },
    {
        key: 'umbral-inicio-checador-semana-2026-12-23', authorizedAt: '2026-12-23T16:18:00Z', liveAt: '2026-12-23T16:18:00Z', scopes: ['app2'],
        title: { es: "Umbral: en Inicio ves tu semana de trabajo de un vistazo", en: "Umbral: your work week at a glance on Home" },
        what: {
            es: "La tarjeta del Checador en Inicio ahora muestra «Tu semana de trabajo»: las horas de cada día contra tu jornada, el tiempo extra y cómo vas frente a la semana pasada. Si diriges un grupo en «Mi equipo», también ves cómo va el equipo hoy.",
            en: "The Time clock card on Home now shows “Your work week”: hours per day against your workday, overtime, and how you compare with last week. If you run a group in “My team”, you also see how the team is doing today.",
        },
        benefits: {
            es: ["Ves de un vistazo qué días trabajaste más o menos.", "El tiempo extra queda a la vista.", "Comparas con la semana pasada sin entrar al Checador."],
            en: ["See at a glance which days were longer or shorter.", "Overtime is visible.", "Compare with last week without opening the Time clock."],
        },
    },
    {
        key: 'umbral-mis-trabajos-2026-12-23', authorizedAt: '2026-12-23T16:18:00Z', liveAt: '2026-12-23T16:18:00Z', scopes: ['app2'],
        title: { es: "Umbral: «Mis trabajos», para quien va con varios clientes en un día", en: "Umbral: “My jobs”, for people who visit several clients in a day" },
        what: {
            es: "En el Checador hay «Trabajos»: marcas cuando llegas con un cliente y cuando terminas, ves cuánto tiempo llevas con cada uno y le mandas un enlace para que vea si sigues ahí, ya te fuiste o quedó terminado. El selector de arriba muestra cómo va cada apartado.",
            en: "The Time clock now has “Jobs”: mark when you arrive at a client and when you finish, see the time spent with each one, and send a link so they can see whether you are still there, already left or finished. The top selector shows how each section is going.",
        },
        benefits: {
            es: ["Varios clientes en un mismo día.", "El cliente no necesita cuenta para ver el enlace.", "Funciona sin señal y se manda cuando regresa.", "El lugar se guarda solo si tú lo activas.", "Puedes apagar el enlace cuando quieras."],
            en: ["Several clients in one day.", "The client needs no account to open the link.", "Works without signal and sends when it returns.", "The place is saved only if you turn it on.", "You can turn the link off at any time."],
        },
    },
    {
        key: 'umbral-mercadito-publicaciones-2026-12-23', authorizedAt: '2026-12-23T16:18:00Z', liveAt: '2026-12-23T16:18:00Z', scopes: ['app2'],
        title: { es: "Mercadito ya abre: publica lo que ya no usas y mándalo por un enlace", en: "Mercadito now opens: post what you no longer use and share it with a link" },
        what: {
            es: "Mercadito se abre como los demás servicios, en «Mis publicaciones»: agregas algo con foto, nombre y precio (o «Cambio») y lo mandas a quien quieras con un enlace privado. Nadie más ve tus publicaciones; SGN no cobra ni mueve dinero.",
            en: "Mercadito opens like the other services, in “My posts”: add something with a photo, name and price (or “Swap”) and send it to whoever you want with a private link. No one else sees your posts; SGN does not charge or move money.",
        },
        benefits: {
            es: ["Publicas con una foto de tu celular.", "Tú decides a quién le mandas cada cosa.", "Marcas si está disponible, apartado o vendido.", "El enlace se puede apagar cuando quieras."],
            en: ["Post with a photo from your phone.", "You decide who receives each item.", "Mark it available, set aside or sold.", "You can turn the link off at any time."],
        },
    },
    {
        key: 'umbral-mapa-donde-estuve-2026-12-23', authorizedAt: '2026-12-23T16:29:00Z', liveAt: '2026-12-23T16:29:00Z', scopes: ['app2'],
        title: { es: "«Dónde estuve» del Checador ya se ve en un mapa", en: "The time clock’s “Where I was” now shows on a map" },
        what: {
            es: "En tu Checador de Umbral, «Dónde estuve» ahora dibuja tus marcas sobre un mapa con sus calles (de OpenStreetMap), en lugar de un cuadro vacío. Las marcas del mismo punto se juntan en una sola, y ya no dice «Sin ubicación» cuando la marca sí la tiene.",
            en: "In your Umbral time clock, “Where I was” now draws your punches on a map with its streets (from OpenStreetMap) instead of an empty box. Punches at the same spot are grouped into one, and it no longer says “No location” when the punch does have one.",
        },
        benefits: {
            es: ["Ves de un vistazo en qué calle checaste.", "Las marcas juntas se leen como 1–4.", "Tu lugar de trabajo se ve como un círculo en el mapa."],
            en: ["See at a glance on which street you punched.", "Grouped punches read like 1–4.", "Your workplace shows as a circle on the map."],
        },
    },
    {
        key: 'umbral-checador-resumen-2026-12-23', authorizedAt: '2026-12-23T16:47:00Z', liveAt: '2026-12-23T16:47:00Z', scopes: ['app2'],
        title: { es: "Checador: tus gráficas primero y «Mi jornada» en tu perfil", en: "Time clock: your charts first, and “My schedule” in your profile" },
        what: {
            es: "Al abrir el Checador de Umbral ahora ves un «Resumen» con las horas de tus registros (Personal, Equipo, Empleos y Trabajos) en gráficas. «Mis checadas» junta todo en un calendario con la línea de cada día. «Mi jornada» pasó a Mi perfil, con una para cada tipo de registro.",
            en: "Opening the Umbral time clock now shows a “Summary” with the hours of your records (Personal, Team, Jobs and Gigs) as charts. “My punches” brings everything into one calendar with a timeline for each day. “My schedule” moved to My profile, with one for each kind of record.",
        },
        benefits: {
            es: ["Ves tus horas de un vistazo antes de checar.", "Cada día muestra en qué horario estuviste en cada registro.", "Pones tu meta de horas por cada tipo de registro."],
            en: ["See your hours at a glance before you clock in.", "Each day shows when you were on each record.", "Set your hour goal for each kind of record."],
        },
    },
    {
        key: 'umbral-checador-analisis-checar-2026-12-23', authorizedAt: '2026-12-23T17:14:00Z', liveAt: '2026-12-23T17:14:00Z', scopes: ['app2'],
        title: { es: "Checador: Análisis para ver, Checar para hacer y Mis checadas de historial", en: "Time clock: Analysis to see, Clock to act and My punches as history" },
        what: {
            es: "En el Checador de Umbral, «Análisis» junta tus gráficas y, al filtrar por un registro, enseña su detalle. «Checar» queda solo para marcar, pedir tiempo libre y corregir una checada. «Mis checadas» es tu historial, y desde ahí un botón te lleva a «Checar» con lo que quieres cambiar.",
            en: "In the Umbral time clock, “Analysis” brings your charts together and, when you filter one record, shows its detail. “Clock” is now only for punching, asking for time off and correcting a punch. “My punches” is your history, and a button there takes you to “Clock” with what you want to change.",
        },
        benefits: {
            es: ["Ves el detalle de cada registro sin cambiar de pantalla.", "«Checar» ya no está lleno de tarjetas.", "Corriges desde tu historial sin buscar el formulario."],
            en: ["See the detail of each record without changing screens.", "“Clock” is no longer full of cards.", "Correct from your history without hunting for the form."],
        },
    },
    {
        key: 'umbral-checador-barra-2026-12-23', authorizedAt: '2026-12-23T17:24:00Z', liveAt: '2026-12-23T17:24:00Z', scopes: ['app2'],
        title: { es: "Checador: la barra de abajo con el color de tu app", en: "Time clock: the bottom bar in your app color" },
        what: {
            es: "En el Checador de Umbral, las opciones de abajo (Análisis, Checar y Mis checadas) ahora tienen un fondo difuminado del color de tu app. El botón «Umbral» queda aparte, como siempre.",
            en: "In the Umbral time clock, the bottom options (Analysis, Clock and My punches) now sit on a soft fade of your app color. The “Umbral” button stays apart, as before.",
        },
        benefits: {
            es: ["Distingues de un vistazo lo del servicio y el botón para salir a Umbral."],
            en: ["Tell at a glance the service options from the button back to Umbral."],
        },
    },
    {
        key: 'umbral-checador-una-vez-2026-12-23', authorizedAt: '2026-12-23T17:42:00Z', liveAt: '2026-12-23T17:42:00Z', scopes: ['app2'],
        title: { es: "Checador: lo que se llena una sola vez, junto en Mi perfil", en: "Time clock: what you fill in once, together in My profile" },
        what: {
            es: "En Umbral, en Cuenta › Mi perfil › Checador están juntos «Mi jornada», «Mis lugares», «Mis empleos y grupos» y «Mi nombre para clientes». «Checar» queda para marcar. Si administras un grupo, lo de hoy se ve en «Checar», las horas se abren desde «Análisis» y «Administrar grupo» junta personas y reglas con un solo «Guardar».",
            en: "In Umbral, Account › My profile › Time clock brings together “My schedule”, “My places”, “My jobs and groups” and “My name for clients”. “Clock” is for punching. If you run a group, today shows in “Clock”, hours open from “Analysis” and “Manage group” joins people and rules with a single “Save”.",
        },
        benefits: {
            es: ["Llenas cada cosa una vez y después solo checas.", "«Checar» quedó más corto en el celular.", "Cambias tu jornada y tus avisos con un solo «Guardar»."],
            en: ["Fill in each thing once and then just clock.", "“Clock” is shorter on the phone.", "Change your schedule and reminders with a single “Save”."],
        },
    },
    {
        key: 'umbral-servicios-barra-color-2026-12-23', authorizedAt: '2026-12-23T17:42:00Z', liveAt: '2026-12-23T17:42:00Z', scopes: ['app2'],
        title: { es: "Tus servicios: la barra de abajo con el color de tu app", en: "Your services: the bottom bar in your app color" },
        what: {
            es: "Dentro de cada servicio de Umbral, las opciones de abajo tienen ahora el mismo fondo difuminado del color de tu app que el Checador. El botón «Umbral» queda aparte.",
            en: "Inside every Umbral service, the bottom options now sit on the same soft fade of your app color as the time clock. The “Umbral” button stays apart.",
        },
        benefits: {
            es: ["En todos los servicios distingues igual lo del servicio y el botón que te regresa a Umbral."],
            en: ["In every service you tell the service options from the button back to Umbral."],
        },
    },
    {
        key: 'umbral-checador-hoja-rapida-2026-12-23', authorizedAt: '2026-12-23T19:29:00Z', liveAt: '2026-12-23T19:29:00Z', scopes: ['app2'],
        title: { es: "Checador: checa desde Inicio y elige registro con íconos", en: "Time clock: punch from Home and pick a record with icons" },
        what: {
            es: "Al tocar «Checador» en el anillo de Inicio se abre una hoja que dice cómo va tu día y te deja checar tu registro personal ahí mismo. En Análisis y Mis checadas, el filtro por registro es ahora una fila de íconos con su número.",
            en: "Tapping “Time clock” on the Home ring opens a sheet that shows how your day is going and lets you punch your personal record right there. In Analysis and My punches, the record filter is now a row of icons with their counts.",
        },
        benefits: {
            es: ["Ves si ya checaste y cuánto llevas, y checas entrada, salida o tu regreso sin entrar al servicio.", "La hoja sale al tocar «Checador» en el anillo o «Abrir Checador», y desde ella entras directo a Análisis o a Mis checadas.", "El filtro dice cuántas checadas tiene cada registro y el nombre del que elegiste.", "En modo oscuro, el botón para comparar con el periodo anterior ya no se ve blanco."],
            en: ["You see whether you already punched and for how long, and you clock in, out or back without opening the service.", "The sheet opens from “Time clock” on the ring or from its open button, and takes you straight to Analysis or My punches.", "The filter shows how many punches each record has and the name of the one you picked.", "In dark mode, the button to compare with the previous period no longer looks white."],
        },
    },
    {
        key: 'umbral-checador-periodos-2026-12-23', authorizedAt: '2026-12-23T19:59:00Z', liveAt: '2026-12-23T19:59:00Z', scopes: ['app2'],
        title: { es: "Checador: ver por catorcena, quincena y año", en: "Time clock: view by 14 days, half month and year" },
        what: {
            es: "En Análisis y Mis checadas del Checador de Umbral ahora eliges Semana, Catorcena, Quincena, Mes o Año. Arriba de las fechas sale el número de semana, y al cambiar de periodo la pantalla entra suave, sin brincar. La barra de abajo quedó con un tono muy tenue.",
            en: "In Analysis and My punches of the Umbral time clock you now choose Week, 14 days, Half month, Month or Year. The week number shows above the dates, and changing periods is now smooth. The bottom bar has a very soft tone.",
        },
        benefits: {
            es: ["Ves tus horas como te pagan: por semana, catorcena o quincena.", "Si tu catorcena empieza otra semana, la cambias con un toque.", "En Año ves tus 12 meses y al tocar uno se abre día por día.", "La jornada de tu registro personal, al ver el año, se cuenta desde tu primera checada."],
            en: ["You see your hours the way you are paid: by week, 14 days or half month.", "If your two-week period starts on another week, one tap switches it.", "In Year you see your 12 months, and tapping one opens it day by day.", "In the year view, your personal schedule counts from your first punch."],
        },
    },
    {
        key: 'umbral-checador-dia-24h-2026-12-23', authorizedAt: '2026-12-23T20:48:00Z', liveAt: '2026-12-23T20:48:00Z', scopes: ['app2'],
        title: { es: "Checador: tu día en una línea de 24 horas", en: "Time clock: your day on a 24-hour line" },
        what: {
            es: "En Checar del Checador de Umbral ahora ves tu día en una línea de 24 horas: tu horario sombreado y encima lo trabajado, las pausas y la hora de ahora. En Mi jornada puedes poner a qué hora entras y a qué hora sales.",
            en: "On the Umbral time clock screen you now see your day on a 24-hour line: your hours shaded, with work, pauses and the current time on top. In My schedule you can set when you start and when you finish.",
        },
        benefits: {
            es: ["Ves de un vistazo tu día contra tu horario.", "Te dice si entraste antes o después de tu hora.", "Separa lo trabajado dentro y fuera de tu horario."],
            en: ["See your day against your hours at a glance.", "It tells you if you started before or after your time.", "It splits the work done within and outside your hours."],
        },
    },
    {
        key: 'umbral-checador-grafica-mes-2026-12-23', authorizedAt: '2026-12-23T20:48:00Z', liveAt: '2026-12-23T20:48:00Z', scopes: ['app2'],
        title: { es: "Checador: el mes día por día y comparar tus quincenas", en: "Time clock: the month day by day and compare half months" },
        what: {
            es: "En Análisis del Checador de Umbral, el Mes muestra todos sus días y puedes verlo por fecha o por día de la semana. En Quincena comparas las dos del mes y en Catorcena las que terminan en ese mes.",
            en: "In the Umbral time clock Analysis, the Month shows every day and you can view it by date or by weekday. Half month compares both halves, and 14 days compares the periods ending in that month.",
        },
        benefits: {
            es: ["Ves todos los días del mes.", "Comparas cómo te va los lunes, martes y los demás días.", "Comparas tus quincenas o catorcenas sin sacar cuentas."],
            en: ["See every day of the month.", "Compare how Mondays, Tuesdays and the other days go.", "Compare your half months or two-week periods without doing the math."],
        },
    },
    {
        key: 'umbral-checador-mes-desliza-2026-12-23', authorizedAt: '2026-12-23T21:10:00Z', liveAt: '2026-12-23T21:10:00Z', scopes: ['app2'],
        title: { es: "Checador: el mes ya no se encima, se desliza", en: "Time clock: the month no longer overlaps, you swipe it" },
        what: {
            es: "En Análisis del Checador de Umbral, la gráfica del mes se desliza de lado para ver cada día en su lugar. En «Por día de semana» salen juntos todos tus lunes, luego tus martes, y así.",
            en: "In the Umbral time clock Analysis, the month chart swipes sideways so each day has its own space. In “By weekday” all your Mondays come together, then your Tuesdays, and so on.",
        },
        benefits: {
            es: ["Lees cada día sin que los números se encimen.", "Comparas tus lunes entre sí, y lo mismo con los demás días."],
            en: ["Read every day without overlapping numbers.", "Compare your Mondays with each other, and the same for the other days."],
        },
    },
    {
        key: 'umbral-checador-donde-checaste-2026-12-23', authorizedAt: '2026-12-23T21:10:00Z', liveAt: '2026-12-23T21:10:00Z', scopes: ['app2'],
        title: { es: "Checador: dónde checaste, con apodo o calle y mapa", en: "Time clock: where you punched, with nickname or street" },
        what: {
            es: "En Mis checadas del Checador de Umbral, cada marca dice tu apodo del lugar (Casa, Trabajo…) o la calle, y abajo sale el mapa. Al tocar un nombre, el mapa se acerca. La calle y el mapa vienen de OpenStreetMap.",
            en: "In My punches of the Umbral time clock, each punch shows your nickname for the place (Home, Work…) or the street, with a map below. Tap a name to zoom the map. Street and map come from OpenStreetMap.",
        },
        benefits: {
            es: ["Sabes de un vistazo dónde checaste.", "Le pones apodo a un lugar con un toque.", "Ves en el mapa todos los lugares de tu día."],
            en: ["See at a glance where you punched.", "Name a place with one tap.", "See all the places of your day on the map."],
        },
    },
    {
        key: 'umbral-checador-checar-lugares-2026-12-23', authorizedAt: '2026-12-23T21:20:00Z', liveAt: '2026-12-23T21:20:00Z', scopes: ['app2'],
        title: { es: "Checador: al checar ves dónde fue cada marca de hoy", en: "Time clock: see where each punch of today was" },
        what: {
            es: "En Checar, del Checador de Umbral, cada marca de hoy dice tu apodo del lugar o la calle, y abajo sale el mapa del día. Al tocar un nombre, el mapa se acerca. La calle y el mapa vienen de OpenStreetMap.",
            en: "In Punch, in the Umbral time clock, each punch of today shows your nickname for the place or the street, with the day’s map below. Tap a name to zoom the map. Street and map come from OpenStreetMap.",
        },
        benefits: {
            es: ["Ves al momento dónde quedó tu checada.", "Le pones apodo al lugar sin salir de Checar.", "También sale cuando checas en un grupo."],
            en: ["See right away where your punch landed.", "Name the place without leaving Punch.", "It also shows when you punch in a group."],
        },
    },
    {
        key: 'umbral-checador-varios-dias-2026-12-23', authorizedAt: '2026-12-23T21:20:00Z', liveAt: '2026-12-23T21:20:00Z', scopes: ['app2'],
        title: { es: "Checador: en Mis checadas ves un día o varios juntos", en: "Time clock: in My punches see one day or several" },
        what: {
            es: "En Mis checadas del Checador de Umbral puedes elegir «Varios días» y tocar en el calendario los que quieras ver. La lista y el mapa muestran esos días, y al tocar un lugar te dice en cuáles checaste ahí.",
            en: "In My punches of the Umbral time clock you can choose “Several days” and tap the days you want on the calendar. The list and the map show those days, and tapping a place tells you which days you punched there.",
        },
        benefits: {
            es: ["Juntas los días que te interesan.", "Ves las horas sumadas de esos días.", "Sabes en qué días estuviste en cada lugar."],
            en: ["Put together the days you care about.", "See the hours of those days added up.", "Know which days you were at each place."],
        },
    },
    {
        key: 'umbral-checador-mi-jornada-periodos-2026-12-23', authorizedAt: '2026-12-23T21:48:00Z', liveAt: '2026-12-23T21:48:00Z', scopes: ['app2'],
        title: { es: "Checador: Mi jornada por semana, catorcena, quincena o mes", en: "Time clock: My workday by week, 14 days, half month or month" },
        what: {
            es: "En Umbral, en Mi perfil, «Mi jornada» ahora se arma como trabajas: por semana, catorcena, quincena o mes. Marcas los días, pones tu hora de entrada, tu hora de comida y tu salida, y puedes dejar un horario distinto en un día. En Checar ves a qué hora puedes comer.",
            en: "In Umbral, under My profile, “My workday” is now set the way you work: by week, 14 days, half month or month. You mark the days, set your start time, meal time and end time, and can give one day different hours. Check in shows when you can have your meal.",
        },
        benefits: {
            es: ["Eliges los días que de verdad te tocan.", "Pones tu comida a una hora fija o dentro de un rango.", "Un día puede tener su propio horario.", "Sirve para cada tipo de registro que tengas."],
            en: ["Choose the days you actually work.", "Set your meal at a fixed time or within a range.", "One day can have its own hours.", "Works for each record type you have."],
        },
    },
    {
        key: 'umbral-checador-lista-una-linea-2026-12-23', authorizedAt: '2026-12-23T21:48:00Z', liveAt: '2026-12-23T21:48:00Z', scopes: ['app2'],
        title: { es: "Checador: cada checada en una sola línea", en: "Time clock: each punch on a single line" },
        what: {
            es: "En Checar, del Checador de Umbral, la hora, el tipo y el lugar de cada marca ya van en un solo renglón. Si no caben, deslizas la lista hacia el lado y una barrita te dice por dónde vas.",
            en: "In Check in of the Umbral time clock, the time, type and place of each punch now stay on one line. If they do not fit, slide the list sideways and a small bar shows where you are.",
        },
        benefits: {
            es: ["La lista se lee de un vistazo.", "Nada se parte en dos renglones."],
            en: ["Read the list at a glance.", "Nothing breaks into two lines."],
        },
    },
    {
        key: 'umbral-mi-codigo-2026-12-23', authorizedAt: '2026-12-23T22:20:00Z', liveAt: '2026-12-23T22:20:00Z', scopes: ['web', 'app2'],
        title: { es: "Mi código: el negocio lo lee y tú decides si te agrega", en: "My code: the business reads it and you decide" },
        what: {
            es: "Para agregarte a un trabajo ya no te dan un código: tú enseñas «Mi código» de Umbral, que cambia cada minuto. En Recursos Humanos, con «Enlazar Umbral», lo escanean o lo escriben, y a tu celular llega la solicitud con el nombre del negocio. Solo si tocas «Acepto y agrego» se enlaza; antes de eso no se comparte nada.",
            en: "To add you to a job they no longer give you a code: you show “My code” in Umbral, which changes every minute. At Human Resources, with “Link Umbral”, they scan or type it, and the request reaches your phone with the business name. It is linked only if you tap “I accept, add it”; nothing is shared before that.",
        },
        benefits: {
            es: ["Nadie te agrega sin que lo aceptes.", "El código cambia cada minuto: una foto vieja no sirve.", "Está en Mi perfil, en Checador, «Mis empleos y grupos».", "En el negocio se lee con la cámara o se escribe."],
            en: ["Nobody adds you unless you accept.", "The code changes every minute: an old photo is useless.", "Find it in My profile, Time clock, “My jobs and groups”.", "The business reads it with a camera or types it."],
        },
    },
    {
        key: 'umbral-mi-ubicacion-2026-12-23', authorizedAt: '2026-12-23T22:20:00Z', liveAt: '2026-12-23T22:20:00Z', scopes: ['app2'],
        title: { es: "Checador: tu permiso de ubicación ahora está en Mi perfil", en: "Time clock: your location permission is now in My profile" },
        what: {
            es: "«Checar» quedó para checar: el permiso de ubicación pasó a Mi perfil, en Checador, «Mi ubicación». Ahí ves si está permitida, qué se guarda, y la quitas o la das cuando quieras. Si está apagada, «Checar» solo te lo recuerda en un renglón. También corregimos el texto: la ubicación se guarda al checar y cuando abres «Checar» con tu turno abierto.",
            en: "“Check in” is now just for checking in: the location permission moved to My profile, Time clock, “My location”. There you see whether it is allowed and what is saved, and you give or remove it any time. If it is off, “Check in” just reminds you in one line. We also fixed the text: your location is saved when you clock and when you open the time clock during your open shift.",
        },
        benefits: {
            es: ["La pantalla de Checar queda más limpia.", "El permiso se cambia en un solo lugar.", "El texto dice exactamente cuándo se guarda."],
            en: ["The Check in screen is cleaner.", "Change the permission in one place.", "The text says exactly when it is saved."],
        },
    },
    {
        key: 'checador-aviso-ubicacion-2026-12-23', authorizedAt: '2026-12-23T22:27:00Z', liveAt: '2026-12-23T22:27:00Z', scopes: ['web', 'app1', 'app2'],
        title: { es: "Checador: el aviso de ubicación ahora dice completo cuándo se guarda", en: "Time clock: the location notice now says fully when it is saved" },
        what: {
            es: "El aviso del Checador decía que tu ubicación se guardaba solo al checar. En realidad también se guarda cuando abres el Checador con tu turno abierto, y ahora el aviso lo dice así. Fuera de tu turno no se guarda nunca. No cambia lo que se guarda, solo el texto.",
            en: "The time clock notice said your location was saved only when you clock. In fact it is also saved when you open the time clock during your open shift, and the notice now says so. Outside your shift it is never saved. What is saved does not change, only the text.",
        },
        benefits: {
            es: ["El aviso dice exactamente lo que pasa.", "Fuera de tu turno, nunca se guarda."],
            en: ["The notice says exactly what happens.", "Outside your shift it is never saved."],
        },
    },
    {
        key: 'umbral-grupos-aviso-ubicacion-2026-12-23', authorizedAt: '2026-12-23T22:36:00Z', liveAt: '2026-12-23T22:36:00Z', scopes: ['app2'],
        title: { es: "Checador de grupo: el aviso de ubicación dice quién la ve", en: "Group time clock: the location notice says who sees it" },
        what: {
            es: "En un grupo, al volver a permitir tu ubicación, el aviso decía que solo tú la veías. Eso no era correcto: la ve quien administra el grupo, y los demás integrantes no. El aviso ya lo dice así, y que solo se guarda al checar. No cambia lo que se guarda ni quién lo ve, solo el texto.",
            en: "In a group, when you allowed your location again, the notice said only you could see it. That was not right: whoever runs the group sees it, and the other members do not. The notice now says so, and that it is saved only when you clock. What is saved and who sees it do not change, only the text.",
        },
        benefits: {
            es: ["Sabes quién ve dónde checaste.", "Los demás integrantes no la ven."],
            en: ["You know who sees where you clocked.", "The other members do not see it."],
        },
    },
    {
        key: 'checar-renglon-por-marca-2026-12-23', authorizedAt: '2026-12-23T22:46:00Z', liveAt: '2026-12-23T22:46:00Z', scopes: ['app2'],
        title: { es: "Checar: descanso y comida en dos renglones, con cuánto duró", en: "Clock: break and meal on two lines, with how long they lasted" },
        what: {
            es: "En «Checar», cada descanso y cada comida se ven ahora en dos renglones: cuando empieza y cuando termina. El renglón que cierra dice cuánto duró, y la salida dice cuánto trabajaste en ese turno, sin pausas. También se arregló que, al jalar la lista o una gráfica de lado, se movía toda la pantalla.",
            en: "On “Clock”, every break and meal now takes two lines: when it starts and when it ends. The closing line says how long it lasted, and clocking out says how long you worked in that shift, without pauses. We also fixed the whole screen moving sideways when you dragged the list or a chart.",
        },
        benefits: {
            es: ["Ves a qué hora empezó y a qué hora terminó cada cosa.", "La duración sale donde algo se cierra.", "La pantalla ya no se mueve de lado al deslizar."],
            en: ["You see when each thing started and when it ended.", "The duration shows where something closes.", "The screen no longer moves sideways when you swipe."],
        },
    },
    {
        key: 'checar-aviso-sin-comida-2026-12-23', authorizedAt: '2026-12-23T22:58:00Z', liveAt: '2026-12-23T22:58:00Z', scopes: ['app2'],
        title: { es: "Checar: aviso si marcas salida sin comida registrada", en: "Clock: a warning when you clock out without a logged meal" },
        what: {
            es: "Al checar tu salida, si no has registrado comida, Umbral te pregunta si de verdad quieres salir. Puedes confirmar la salida, irte a comer o seguir trabajando. Si además sales antes de tiempo, todo va en la misma ventana. No cambia tus horas ni bloquea la salida.",
            en: "When you clock out without having logged a meal, Umbral asks whether you really want to leave. You can confirm, go to eat or keep working. If you are also leaving early, it is all in the same window. It does not change your hours or block clocking out.",
        },
        benefits: {
            es: ["No se te pasa marcar tu comida.", "Tú decides: la salida nunca se bloquea.", "También avisa a quien checa en un grupo."],
            en: ["You do not forget to log your meal.", "You decide: clocking out is never blocked.", "People who clock in a group get it too."],
        },
    },
    {
        key: 'mis-checadas-todo-el-mes-2026-12-23', authorizedAt: '2026-12-23T22:58:00Z', liveAt: '2026-12-23T22:58:00Z', scopes: ['app2'],
        title: { es: "Mis checadas: todo el mes, con resumen, gráfica e historial", en: "My punches: the whole month, with summary, chart and history" },
        what: {
            es: "Al entrar a un mes en «Mis checadas» ahora viene elegido «Todo el mes»: arriba el resumen y la gráfica por día, y abajo el historial completo, lo más reciente primero. «Un día» y «Varios días» siguen igual. En la lista, el regreso del descanso o de comer dice cuánto duró.",
            en: "When you open a month in “My punches”, “Whole month” is now selected: the summary and the chart by day on top, and the full history below, newest first. “One day” and “Several days” stay as before. In the list, coming back from a break or a meal says how long it lasted.",
        },
        benefits: {
            es: ["Ves el mes completo sin tocar día por día.", "El resumen y la gráfica salen juntos.", "Cada regreso dice cuánto duró."],
            en: ["You see the whole month without tapping day by day.", "The summary and the chart come together.", "Each return says how long it lasted."],
        },
    },
    {
        key: 'mis-checadas-dias-cerrados-2026-12-23', authorizedAt: '2026-12-23T23:10:00Z', liveAt: '2026-12-23T23:10:00Z', scopes: ['app2'],
        title: { es: "Mis checadas: el mes se ve día por día, con los registros cerrados", en: "My punches: the month day by day, with the records closed" },
        what: {
            es: "En «Mis checadas» › Mes › «Todo el mes», cada día sale cerrado: la fecha, las horas trabajadas y su gráfica. Al tocar el día o su gráfica se abren sus checadas, y al volver a tocarlo se cierran. El mapa sigue abajo con los lugares de todo el mes.",
            en: "In “My punches” › Month › “Whole month”, each day shows closed: the date, the hours worked and its chart. Tap the day or its chart to open its punches, and tap again to close them. The map stays below with the places of the whole month.",
        },
        benefits: {
            es: ["Ves todo el mes de un vistazo, sin una lista larga.", "Abres solo el día que te interesa.", "La gráfica de cada día queda siempre a la vista."],
            en: ["You see the whole month at a glance, without a long list.", "You open only the day you care about.", "The chart of each day is always in view."],
        },
    },
    {
        key: 'mis-checadas-anio-como-mes-2026-12-23', authorizedAt: '2026-12-23T23:24:00Z', liveAt: '2026-12-23T23:24:00Z', scopes: ['app2'],
        title: { es: "Mis checadas: el año se ve como el mes, con resumen y meses cerrados", en: "My punches: the year works like the month, with summary and closed months" },
        what: {
            es: "En «Mis checadas» › Año ahora sale arriba el resumen del año (horas, días y promedio) con la gráfica por mes, y abajo el historial: cada mes cerrado, con sus días en barritas. Al tocar un mes salen sus días y al tocar un día salen sus checadas. Los doce cuadros de los meses ya no salen, porque repetían lo mismo.",
            en: "In “My punches” › Year you now see the summary of the year on top (hours, days and average) with the chart by month, and the history below: each month closed, with its days as small bars. Tap a month to see its days and tap a day to see its punches. The twelve month boxes are gone, since they repeated the same.",
        },
        benefits: {
            es: ["Ves los registros de todo el año en un solo lugar.", "Se usa igual que el mes: tocas y se abre.", "Las gráficas quedan siempre a la vista."],
            en: ["You see the records of the whole year in one place.", "It works like the month: tap and it opens.", "The charts are always in view."],
        },
    },
    {
        key: 'cuenta-perfil-ordenado-2026-12-23', authorizedAt: '2026-12-23T23:57:00Z', liveAt: '2026-12-23T23:57:00Z', scopes: ['app2'],
        title: { es: "Cuenta: tu perfil a la vista y ordenado, y «Mis lugares» en el perfil principal", en: "Account: your profile in plain sight, and “My places” in the main profile" },
        what: {
            es: "En «Cuenta» ahora ves tres apartados: «Perfil principal» (foto y nombre, sobre mí y mis lugares), «Perfil de cada servicio» (una fila por cada uno) y «Ajustes». «Mis lugares» ya no está dentro del Checador: se guardan una sola vez en tu perfil principal; hoy los usa el Checador para saber si checaste dentro o fuera. Cada fila abre su pantalla y «Atrás» te regresa a Cuenta.",
            en: "In “Account” you now see three sections: “Main profile” (photo and name, about me and my places), “Profile for each service” (one row for each) and “Settings”. “My places” is no longer inside the Time clock: you save them just once in your main profile; today the Time clock uses them to know if you punched inside or outside. Each row opens its screen and “Back” returns you to Account.",
        },
        benefits: {
            es: ["Encuentras todo lo de tu perfil en un solo lugar.", "Sabes qué es de tu perfil y qué es de cada servicio.", "Tus lugares frecuentes se capturan una sola vez."],
            en: ["You find everything about your profile in one place.", "You know what belongs to your profile and what to each service.", "Your frequent places are saved just once."],
        },
    },
    {
        key: 'actualizaciones-cerradas-2026-12-23', authorizedAt: '2026-12-23T23:57:00Z', liveAt: '2026-12-23T23:57:00Z', scopes: ['app2'],
        title: { es: "Actualizaciones: tarjetas cerradas, visto cuando tú lo marcas y fecha de tu app", en: "Updates: closed cards, seen when you say so, and your app’s date" },
        what: {
            es: "En «Actualizaciones» cada cambio sale cerrado: lo tocas y se abre. La marca «Nuevo» ya no se quita solo por entrar; se quita cuando tocas «Marcar como visto», o «Marcar todas como vistas». Además, los cambios nuevos dicen cuándo se actualizó tu app, con día y hora. Lo que marcas y esa fecha se guardan en tu teléfono.",
            en: "In “Updates” each change comes closed: tap it and it opens. The “New” mark no longer goes away just by entering; it goes away when you tap “Mark as seen”, or “Mark all as seen”. New changes also say when your app updated, with day and time. Your marks and that date are kept on your phone.",
        },
        benefits: {
            es: ["La lista se lee de un vistazo.", "No se te pasa ningún cambio sin verlo.", "Sabes desde cuándo lo tienes en tu app."],
            en: ["You can scan the list at a glance.", "No change slips by unseen.", "You know since when your app has it."],
        },
    },
    {
        key: 'checador-agregar-tiempo-extra-2026-12-23', authorizedAt: '2026-12-24T03:23:00Z', liveAt: '2026-12-24T03:23:00Z', scopes: ['app2'],
        title: { es: "Checador: agrega el tiempo extra que ya hiciste y no checaste", en: "Time clock: add the overtime you worked and did not clock" },
        what: {
            es: "En «Checar», cuando no tienes un turno abierto, hay un botón nuevo: «Agregar tiempo extra». Escoges el día (hoy o hasta 7 días atrás), de qué hora a qué hora y, si quieres, qué hiciste. Se suma a las horas de ese día, queda marcado «Agregado por ti» y lo puedes quitar. No deja encimar un horario que ya tienes registrado ni anotar horas que todavía no pasan.",
            en: "In “Clock”, when you do not have an open shift, there is a new button: “Add overtime”. Pick the day (today or up to 7 days back), from what time to what time and, if you like, what you did. It is added to the hours of that day, marked “Added by you”, and you can remove it. It does not let you overlap time you already have recorded or add time that has not passed yet.",
        },
        benefits: {
            es: ["No pierdes las horas que trabajaste después de checar tu salida.", "Te propone la hora en que saliste, para escribir menos.", "Siempre se ve cuáles checaste y cuáles agregaste."],
            en: ["You do not lose the hours you worked after clocking out.", "It suggests the time you left, so you type less.", "You can always tell what you clocked and what you added."],
        },
    },
    {
        key: 'checador-historial-por-periodo-2026-12-23', authorizedAt: '2026-12-24T03:29:00Z', liveAt: '2026-12-24T03:29:00Z', scopes: ['app2'],
        title: { es: "Mis checadas: semana, catorcena y quincena con su historial, como el mes", en: "My punches: week, 14 days and half month with their history, like the month" },
        what: {
            es: "En «Mis checadas», semana, catorcena y quincena ahora abren con todo el periodo: arriba el resumen con su gráfica y abajo el historial, un renglón por día con sus horas. Cada día sale cerrado: lo tocas y ves sus checadas. «Un día» y «Varios días» siguen ahí.",
            en: "In “My punches”, week, 14 days and half month now open with the whole period: the summary with its chart on top and the history below, one row per day with its hours. Each day comes closed: tap it to see its punches. “One day” and “Several days” are still there.",
        },
        benefits: {
            es: ["Ves todo el periodo sin tocar día por día.", "Todos los periodos se leen igual.", "Abres solo el día que te interesa."],
            en: ["You see the whole period without tapping day by day.", "Every period reads the same way.", "You open only the day you care about."],
        },
    },
    {
        key: 'checador-reporte-2026-12-24', authorizedAt: '2026-12-24T15:45:00Z', liveAt: '2026-12-24T15:45:00Z', scopes: ['app2'],
        title: { es: "Checador: botón «Reporte» para descargar tus registros", en: "Time clock: a “Report” button to download your records" },
        what: {
            es: "En Checador hay un botón «Reporte». Eliges las fechas y qué quieres ver, lo revisas como tabla o como hoja antes de descargar, y lo bajas en Excel, PDF, Word, CSV o imagen; también puedes compartirlo o imprimirlo. En la tabla puedes ordenar, ocultar, mover y agrupar las columnas, y guardar tus filtros para la próxima vez. Es un registro de horas: no calcula sueldo ni es una nómina. Reemplaza «Ver como tabla».",
            en: "Time clock now has a “Report” button. Pick the dates and what to show, check it as a table or as a page before downloading, and save it as Excel, PDF, Word, CSV or image; you can also share or print it. In the table you can sort, hide, move and group the columns, and keep your filters for next time. It is a record of hours: it does not calculate pay and is not a payroll. It replaces “View as table”.",
        },
        benefits: {
            es: ["Ves cómo queda antes de descargarlo.", "El mismo registro en el formato que te pidan.", "Eliges solo las columnas que te sirven.", "Guardas tus filtros y no los armas otra vez."],
            en: ["You see how it looks before downloading.", "The same record in whatever format they ask for.", "You keep only the columns you need.", "Save your filters instead of building them again."],
        },
    },
    {
        key: 'checador-tu-ano-2026-12-24', authorizedAt: '2026-12-24T15:59:00Z', liveAt: '2026-12-24T15:59:00Z', scopes: ['app2'],
        title: { es: "Mi jornada: ahora con todo tu año (festivos, vacaciones, asueto)", en: "My schedule: now with your whole year (holidays, vacation, days off)" },
        what: {
            es: "En Cuenta › Mi perfil › Checador › Mi jornada ahora ves el año completo. Tocas un mes, luego un día, y dices qué es: trabajo, descanso, descanso obligatorio, festivo, asueto, vacaciones, incapacidad o permiso. También puedes marcar varios días seguidos. Los descansos obligatorios de ley ya vienen marcados y los puedes cambiar. Un día marcado como descanso no cuenta como falta, y si ese día trabajas cuenta como tiempo extra. No cambia el horario de tu grupo ni de tu empresa.",
            en: "Under Account › My profile › Time clock › My schedule you now see the whole year. Tap a month, then a day, and say what it is: work, rest, official holiday, holiday, day off given, vacation, sick leave or permission. You can also mark several days in a row. Official holidays come already marked and you can change them. A day marked as rest is not an absence, and if you work it, it counts as overtime. It does not change your group’s or company’s hours.",
        },
        benefits: {
            es: ["Ves todo tu año de un vistazo.", "Los descansos de ley ya vienen puestos.", "Tus vacaciones no cuentan como falta.", "Tus reportes y gráficas ya toman en cuenta esos días."],
            en: ["You see your whole year at a glance.", "Official holidays are already there.", "Your vacation is not counted as absence.", "Your reports and charts already take those days into account."],
        },
    },
    {
        key: 'checador-aviso-jornada-2026-12-24', authorizedAt: '2026-12-24T16:22:00Z', liveAt: '2026-12-24T16:22:00Z', scopes: ['app2'],
        title: { es: "Checador: Umbral te avisa si todavía no pones tu jornada", en: "Time clock: Umbral tells you when your schedule is missing" },
        what: {
            es: "Si usas tu Checador y todavía no pones tu jornada, ahora te sale un aviso en la campana de Umbral, y vuelve cada lunes mientras falte. En diciembre, si no has marcado nada del año que sigue, también te lo recuerda. El aviso se quita solo en cuanto lo llenas, en Cuenta › Checador › Mi jornada. Si quieres que además llegue al teléfono, prende los avisos del Checador en Cuenta › Notificaciones; de fábrica están apagados.",
            en: "If you use your Time clock and have not set your schedule, a notice now appears on the Umbral bell, and it comes back every Monday while it is missing. In December, if you have not marked anything for the coming year, it reminds you too. The notice goes away by itself once you fill it in, under Account › Time clock › My schedule. To also get it on your phone, turn on the Time clock notices under Account › Notifications; they are off by default.",
        },
        benefits: {
            es: ["Ya no se te olvida poner tu jornada.", "Sin ella no se calculan tus retardos ni tus faltas.", "En diciembre te recuerda preparar el año que sigue.", "Tú decides si también llega al teléfono."],
            en: ["You no longer forget to set your schedule.", "Without it, late arrivals and absences are not calculated.", "In December it reminds you to prepare the coming year.", "You choose whether it also reaches your phone."],
        },
    },
    {
        key: 'reporte-todos-los-servicios-2026-12-24', authorizedAt: '2026-12-24T17:43:00Z', liveAt: '2026-12-24T17:43:00Z', scopes: ['app2'],
        title: { es: "«Reporte» en tus servicios: míralo en tabla u hoja y descárgalo", en: "“Report” in your services: see it as a table or page and download it" },
        what: {
            es: "El botón «Reporte» del Checador ya está también en tus demás servicios de Umbral, como tus finanzas, tus gastos, tus notas o tu calendario. Eliges de cuándo, qué incluir y cómo agrupar; lo ves antes como tabla o como hoja y lo descargas en Excel, PDF, Word, CSV o imagen. Lo encuentras en la parte de arriba de cada servicio; en Consejos y Frases, dentro de «Guardados».",
            en: "The “Report” button from the Time clock is now also in your other Umbral services, such as your finances, your expenses, your notes or your calendar. Choose from when, what to include and how to group it; preview it as a table or a page and download it as Excel, PDF, Word, CSV or image. You will find it near the top of each service; in Tips and Quotes, under “Saved”.",
        },
        benefits: {
            es: ["Sacas tus registros sin copiarlos a mano.", "Ves cómo va a quedar antes de descargar.", "En Excel, los totales ya vienen con fórmulas.", "Guardas tus filtros para la próxima vez."],
            en: ["Take your records out without copying them by hand.", "See how it will look before downloading.", "In Excel, the totals already come with formulas.", "Save your filters for next time."],
        },
    },
    {
        key: 'novedades-escaparate-2026-12-24', authorizedAt: '2026-12-24T20:09:00Z', liveAt: '2026-12-24T20:09:00Z', scopes: ['app2'],
        title: { es: "«Novedades» se ve como un escaparate: ofertas, noticias y lo nuevo", en: "“News” now looks like a showcase: offers, news and what is new" },
        what: {
            es: "La pestaña «Novedades» de Umbral cambió. Arriba tienes tu frase y la celebración de hoy; con los botones Todo, Ofertas, Noticias y Servicios escoges qué ver. Las ofertas de los negocios salen grandes y se deslizan; debajo están las noticias de Umbral y lo nuevo en tus servicios. Los días anteriores y las próximas fechas quedan cerrados al final. Toca una oferta o una noticia para verla completa; desde una oferta puedes pedir tu cita.",
            en: "The “News” tab in Umbral has changed. At the top are today’s phrase and celebration; with the All, Offers, News and Services buttons you choose what to see. Offers from businesses appear large and you can swipe them; below are Umbral news and what is new in your services. Previous days and upcoming dates stay closed at the end. Tap an offer or a news item to see it in full; from an offer you can book your appointment.",
        },
        benefits: {
            es: ["Ves primero las ofertas, con su precio y el precio normal.", "Escoges con un toque qué quieres ver.", "Desde la oferta pides tu cita.", "Puedes compartir una oferta o una noticia."],
            en: ["Offers come first, with their price and the normal price.", "Choose what to see with one tap.", "Book your appointment from the offer.", "You can share an offer or a news item."],
        },
    },
    {
        key: 'novedades-noticias-negocios-2026-12-24', authorizedAt: '2026-12-24T20:21:00Z', liveAt: '2026-12-24T20:21:00Z', scopes: ['app2'],
        title: { es: "Tus negocios aliados ya pueden contarte sus noticias", en: "Your allied businesses can now tell you their news" },
        what: {
            es: "En «Novedades» de Umbral, junto a las noticias de Umbral, ahora salen las que escriben tus negocios aliados: un horario de fiestas, un servicio nuevo, un cambio de dirección. Cada una lleva el color, el logo o la inicial y el nombre del negocio. Si tienes un negocio en SGN, las escribes en Mis clientes, Atención a clientes, Mi negocio, Noticias: título, texto, desde y hasta qué día, y si la ven solo tus aliados o también quien te descubre.",
            en: "In Umbral’s “News”, next to Umbral’s own news, you now see what your allied businesses write: holiday hours, a new service, a change of address. Each one carries the business color, its logo or initial and its name. If you run a business in SGN, you write them in My customers, Customer service, My business, News: title, text, start and end day, and whether only your allies see it or also people who discover you.",
        },
        benefits: {
            es: ["Te enteras de los avisos de tus negocios sin salir de Umbral.", "Se ve claro de qué negocio es cada noticia.", "El negocio elige desde y hasta qué día se ve.", "Puedes compartir una noticia."],
            en: ["Get your businesses’ notices without leaving Umbral.", "It is clear which business wrote each one.", "The business chooses the days it shows.", "You can share a news item."],
        },
    },
    {
        key: 'checador-inicio-todos-los-registros-2026-12-24', authorizedAt: '2026-12-24T20:38:00Z', liveAt: '2026-12-24T20:38:00Z', scopes: ['app2'],
        title: { es: "Checador en Inicio: ahora ves todos tus registros juntos", en: "Time clock on Home: now all your records together" },
        what: {
            es: "En Inicio, la tarjeta del Checador ya no enseña solo tu registro Personal. Con «Todas» suma tus horas de la semana de Personal, Equipo, Empleos y Trabajos, cada uno con su color y sus horas. Toca un ícono para ver solo uno; en Personal salen además tu jornada, el extra y los días cumplidos. Solo aparecen los registros que usas, y se acuerda del que elegiste. Si alguno no carga, te dice cuál y los demás se siguen viendo.",
            en: "On Home, the Time clock card no longer shows only your Personal record. “All” adds up your week’s hours from Personal, Team, Jobs and Gigs, each with its color and hours. Tap an icon to see just one; Personal also shows your schedule, overtime and days met. Only the records you use appear, and the card remembers your choice. If one does not load, it tells you which and the others stay visible.",
        },
        benefits: {
            es: ["Todas tus horas de la semana en una sola gráfica.", "Un color y un ícono por cada registro.", "Con un toque ves uno solo.", "Se acuerda del que elegiste."],
            en: ["All your hours of the week in one chart.", "One color and one icon per record.", "One tap shows just one.", "It remembers your choice."],
        },
    },
    {
        key: 'checador-avisos-pendientes-2026-12-24', authorizedAt: '2026-12-24T20:49:00Z', liveAt: '2026-12-24T20:49:00Z', scopes: ['app2'],
        title: { es: "Checador: te avisamos lo que falta de tu jornada", en: "Time clock: we tell you what is missing in your schedule" },
        what: {
            es: "Si tu jornada va por quincena o por mes y todavía no marcas los días del periodo, Umbral ahora te lo avisa. Además, lo pendiente del Checador (poner o marcar tu jornada) ya llega a tu teléfono como tus demás avisos, si los tienes activados en él: los lunes por la mañana y al empezar la quincena o el mes. Puedes apagarlo en Cuenta › Notificaciones › Checador.",
            en: "If your schedule runs by half month or by month and you have not marked the days for the current period, Umbral now tells you. What is pending in the Time clock (setting or marking your schedule) also reaches your phone like your other notices, if you have them on there: on Monday mornings and when the half month or month starts. You can turn it off under Account › Notifications › Time clock.",
        },
        benefits: {
            es: ["Aviso cuando falta marcar tu quincena o tu mes.", "Lo pendiente llega también a tu teléfono.", "Desaparece solo en cuanto lo arreglas.", "Se puede apagar en Notificaciones."],
            en: ["A notice when your half month or month is not marked.", "Pending items also reach your phone.", "It disappears as soon as you fix it.", "You can turn it off in Notifications."],
        },
    },
    {
        key: 'avisos-pendientes-todo-2026-12-24', authorizedAt: '2026-12-24T23:50:00Z', liveAt: '2026-12-25T00:00:00Z', scopes: ['app2'],
        title: { es: "La campana te avisa lo pendiente de tus servicios", en: "The bell now tells you what is pending in your services" },
        what: {
            es: "Umbral te avisa en la campana lo pendiente de lo que tienes contratado o en prueba: pagos vencidos o por vencer, fechas límite de Capacitación, tickets por facturar, si te falta tu RFC y pruebas o contratos por terminar, casi siempre con un botón para ir a arreglarlo. No muestra montos ni nombres. Si tienes los avisos en tu teléfono, también te llegan ahí, junto con las noticias nuevas y los cambios en tus servicios. Se ajusta en Cuenta › Notificaciones.",
            en: "Umbral now tells you in the bell what is pending in what you have subscribed or are trying: overdue or upcoming payments, training deadlines, receipts to invoice, a missing tax ID, and trials or contracts about to end, almost always with a button to go and fix it. No amounts or names are shown. If you have notices on your phone, they also reach you there, along with new news and changes to your services. Set it under Account › Notifications.",
        },
        benefits: {
            es: ["Lo pendiente de tus servicios en un solo lugar.", "Un botón para ir directo a arreglarlo.", "Sin montos ni nombres de deudas o comercios.", "Desaparece solo en cuanto lo arreglas.", "Las noticias y los cambios llegan a tu teléfono."],
            en: ["What is pending in your services, in one place.", "A button to go straight and fix it.", "No amounts or names of debts or stores.", "It disappears as soon as you fix it.", "News and changes reach your phone."],
        },
    },
    {
        key: 'mis-trabajos-corregir-2026-12-24', authorizedAt: '2026-12-25T00:45:00Z', liveAt: '2026-12-25T00:45:00Z', scopes: ['app2'],
        title: { es: "Mis trabajos: corrige una visita o agrega la que olvidaste", en: "My jobs: fix a visit or add one you forgot" },
        what: {
            es: "En Umbral, Checador › Trabajos, ahora puedes corregir la hora de llegada o de salida de una visita y agregar la que se te olvidó marcar. Las que pongas o corrijas quedan señaladas como puestas a mano, para que se sepa, y no se pueden encimar con otra.",
            en: "In Umbral, Time clock › Jobs, you can now fix the arrival or leaving time of a visit and add one you forgot to mark. The ones you add or fix are marked as entered by hand, so it is clear, and they cannot overlap another visit.",
        },
        benefits: {
            es: ["Ya no se pierde la visita que olvidaste marcar.", "Corriges una hora que quedó mal.", "Se ve cuáles se pusieron a mano."],
            en: ["The visit you forgot to mark is not lost.", "You can fix a wrong time.", "It shows which ones were entered by hand."],
        },
    },
    {
        key: 'noticias-negocios-retirar-2026-12-24', authorizedAt: '2026-12-25T00:45:00Z', liveAt: '2026-12-25T00:45:00Z', scopes: ['web'],
        title: { es: "Noticias: SGN puede retirar una noticia de un negocio", en: "News: SGN can take down a business’s news item" },
        what: {
            es: "Desde Noticias, SGN ve también lo que publican los negocios y puede retirar una noticia que no deba verse, o devolverla. El negocio la ve en su pantalla como «Retirada por SGN». Todo queda en el registro de cambios.",
            en: "From News, SGN also sees what businesses publish and can take down an item that should not be shown, or put it back. The business sees it on its screen as “Removed by SGN”. Everything stays in the change history.",
        },
        benefits: {
            es: ["Una noticia indebida deja de verse al instante.", "El negocio sabe que fue retirada.", "Se puede devolver."],
            en: ["An improper item stops showing right away.", "The business knows it was taken down.", "It can be put back."],
        },
    },
    {
        key: 'checador-negocio-comida-extra-2026-12-24', authorizedAt: '2026-12-25T01:09:00Z', liveAt: '2026-12-25T01:09:00Z', scopes: ['web', 'app1', 'app2'],
        title: { es: "Checador del negocio: comida, salida antes de tiempo y tiempo extra", en: "Business time clock: meals, early clock-outs and overtime" },
        what: {
            es: "En el Checador del negocio (web, app del equipo y «Mis empleos» en Umbral) la salida a comer se marca aparte del descanso; si te vas antes de tiempo, te avisa y puedes escribir el motivo para que se autorice; puedes pedir un rato de tiempo extra que no checaste, cuando el extra está encendido en las reglas; y recibes el aviso «¿ya checaste?» cuando tienes turno.",
            en: "In the business time clock (web, team app and “My jobs” in Umbral) a meal is punched apart from a break; if you leave early it warns you and you can write the reason so it can be approved; you can ask for overtime you did not punch, when overtime is on in the rules; and you get a “did you clock in?” notice when you have a shift.",
        },
        benefits: {
            es: ["La comida queda aparte del descanso.", "Si sales antes, queda el motivo y se autoriza o no.", "El extra que no checaste se puede pedir.", "Un aviso te recuerda checar."],
            en: ["The meal stays apart from the break.", "If you leave early, the reason is kept and approved or not.", "Overtime you did not punch can be requested.", "A notice reminds you to clock in."],
        },
    },
    {
        key: 'checador-grupo-festivos-extra-2026-12-24', authorizedAt: '2026-12-25T01:26:00Z', liveAt: '2026-12-25T01:26:00Z', scopes: ['app2'],
        title: { es: "Checador de grupo: festivos, vacaciones y tiempo extra por autorizar", en: "Group time clock: holidays, vacation and overtime to approve" },
        what: {
            es: "En «Mi equipo», quien administra el grupo marca el año: obligatorios, festivos y asuetos para todos, y vacaciones, incapacidad o permiso por persona; esos días ya no cuentan como falta. Cada quien puede pedir tiempo extra desde «Checar»: entra a sus horas cuando quien administra lo autoriza, y en «Mis checadas» ve en qué quedó. El año marcado se ve en «Mi jornada».",
            en: "In “My team”, whoever manages the group marks the year: official holidays and days off for everyone, and vacation, sick leave or permits per person; those days no longer count as absences. Anyone can ask for overtime from “Clock”: it counts once the manager approves it, and “My punches” shows where it stands. The marked year appears in “My schedule”.",
        },
        benefits: {
            es: ["Un festivo o tus vacaciones ya no salen como falta.", "El tiempo extra cuenta solo cuando se autoriza.", "Ves en qué quedó tu solicitud y la cancelas si sigue pendiente.", "Quien administra ve en «Hoy» lo que falta por autorizar."],
            en: ["A holiday or your vacation no longer shows as an absence.", "Overtime counts only once it is approved.", "You see where your request stands and can cancel it while pending.", "The manager sees what is waiting for approval on “Today”."],
        },
    },
    {
        key: 'checador-face-id-2026-12-24', authorizedAt: '2026-12-25T01:48:00Z', liveAt: '2026-12-25T01:48:00Z', scopes: ['web', 'app1', 'app2'],
        title: { es: "Checador: confirma tu checada con Face ID o huella", en: "Time clock: confirm your punch with Face ID or fingerprint" },
        what: {
            es: "Es opcional y cada quien lo activa en su celular, en su perfil: «Checador» › «Face ID o huella». Al checar, el celular pide la cara, la huella o su código y la checada queda como «Confirmada»; quien revisa las horas ve la marca. SGN no ve ni guarda la cara ni la huella. Si falla o se cancela, la checada se guarda igual, sin la marca. Confirma que alguien pudo desbloquear ese celular, no quién fue.",
            en: "It is optional and each person turns it on in their own phone, in their profile: “Time clock” › “Face ID or fingerprint”. When you clock, the phone asks for your face, fingerprint or passcode and the punch is marked “Confirmed”; whoever reviews the hours sees the mark. SGN never sees or keeps your face or fingerprint. If it fails or is cancelled, the punch is still saved, without the mark. It confirms that someone could unlock that phone, not who it was.",
        },
        benefits: {
            es: ["Se ve qué checadas se hicieron desbloqueando el celular.", "No se guardan caras ni huellas.", "Nunca te impide checar.", "Lo activas y lo quitas cuando quieras."],
            en: ["You can see which punches were made by unlocking the phone.", "No faces or fingerprints are stored.", "It never stops you from clocking.", "Turn it on or off whenever you want."],
        },
    },
    {
        key: 'checador-pestana-al-checar-2026-12-24', authorizedAt: '2026-12-25T02:09:00Z', liveAt: '2026-12-25T02:09:00Z', scopes: ['app2'],
        title: { es: "Checador: la pestaña de arriba ya cambia al momento de checar", en: "Time clock: the top tab now changes as soon as you punch" },
        what: {
            es: "En «Personal», «Empleos» y «Equipo», lo que dice la pestaña de arriba se actualiza en cuanto checas o deshaces; antes podía seguir en «Sin checar» hasta recargar. La hora de salida se ve igual que en la pantalla, con a.m. o p.m.",
            en: "In “Personal”, “Employers” and “Team”, the text on the top tab updates as soon as you punch or undo; before, it could stay on “No punch” until you reloaded. The clock-out time now looks like the one on screen, with a.m. or p.m.",
        },
        benefits: {
            es: ["La pestaña dice lo mismo que la pantalla.", "Ya no hace falta recargar."],
            en: ["The tab says the same as the screen.", "No need to reload."],
        },
    },
    {
        key: 'umbral-servicios-a-la-vista-2026-12-25', authorizedAt: '2026-12-26T04:27:00Z', liveAt: '2026-12-26T04:27:00Z', scopes: ['app2'],
        title: { es: "Umbral: en «Servicios» ves todo de un vistazo y puedes buscar", en: "Umbral: “Services” now shows everything at a glance, with search" },
        what: {
            es: "Los servicios se ven como íconos ordenados en cuatro grupos. Puedes escribir lo que quieres hacer («gasto», «horario») y te dice en cuál. Al tocar un ícono se abre su hoja con «Abrir» y lo demás que ya tenías. Si prefieres lista, cámbiala arriba: se recuerda. Lo que te pide algo, como subir un comprobante, sale primero.",
            en: "Services appear as icons in four groups. Type what you want to do (“expense”, “schedule”) and it tells you which one does it. Tap an icon to open its sheet with “Open” and everything you had before. Prefer a list? Switch at the top: it is remembered. Anything that needs you, such as uploading a receipt, comes first.",
        },
        benefits: {
            es: ["Menos deslizar para encontrar algo.", "Buscas por lo que quieres hacer.", "Ves los días de prueba que quedan en cada ícono.", "Cuadrícula o lista, como te guste."],
            en: ["Less scrolling to find something.", "Search by what you want to do.", "Trial days left show on each icon.", "Grid or list, as you like."],
        },
    },
    {
        key: 'umbral-finanzas-ordenada-2026-12-25', authorizedAt: '2026-12-26T05:02:00Z', liveAt: '2026-12-26T05:05:00Z', scopes: ['app2'],
        title: { es: "Umbral: Finanzas personales en Análisis, Anotar, Movimientos y Mi perfil", en: "Umbral: Personal finances in Analysis, Add, Entries and My profile" },
        what: {
            es: "Finanzas quedó como el Checador. «Análisis» son solo gráficas: en general, en qué gastas y lo que tienes y debes. «Anotar» es el único lugar para capturar un gasto, un ingreso o un abono. «Movimientos» es tu historial por quincena, mes o año, con los días cerrados hasta que los tocas. En «Mi perfil» llenas una vez tu presupuesto, metas, lo que debes, lo que te deben y lo que invertiste; también se abre desde tu cuenta.",
            en: "Finances now works like the Time clock. “Analysis” is charts only: overview, where your money goes, and what you have and owe. “Add” is the only place to record an expense, income or payment. “Entries” is your history by half month, month or year, with days closed until you tap them. In “My profile” you fill in your budget, goals, debts, money owed to you and investments once; it also opens from your account.",
        },
        benefits: {
            es: ["Cada cosa se captura en un solo lugar.", "El presupuesto de todas las categorías se guarda de una vez.", "Ves en qué categoría vas cerca del tope o ya te pasaste.", "En el historial abres solo el día que quieres ver."],
            en: ["Each thing is recorded in one place.", "The budget for all categories is saved at once.", "You see which category is close to its limit or over it.", "In your history, you open only the day you want."],
        },
    },
    {
        key: 'umbral-hoja-dos-vistas-2026-12-26', authorizedAt: '2026-12-26T21:45:00Z', liveAt: '2026-12-26T21:50:00Z', scopes: ['app2'],
        title: { es: "Umbral: la hoja de cada servicio en Inicio se renueva y anota al momento", en: "Umbral: each service sheet on Home is new, and you can record right there" },
        what: {
            es: "Al tocar un servicio en Inicio sale una hoja más ordenada. En Finanzas personales escribes el monto, eliges en qué y con qué, y guardas sin salir de Inicio. Con el icono junto a la × cambias a un tablero con cuánto llevas de tu presupuesto y tus accesos. Checador, Facturas, Calendario, Notas, Plan Equipo y Capacitación también tienen dos vistas. La que elijas se recuerda en tu teléfono.",
            en: "Tap a service on Home and a tidier sheet opens. In Personal finances you type the amount, pick the category and the account, and save without leaving Home. The icon next to the × switches to a board with how much of your budget you have used, and your shortcuts. Time clock, Invoices, Calendar, Notes, Team plan and Training have two views too. Your choice is remembered on your phone.",
        },
        benefits: {
            es: ["Anotas un gasto o ingreso en pocos toques.", "Si parece repetido, te pregunta antes de guardar.", "Sin internet se guarda y se envía después.", "Eliges entre anotar o ver el tablero."],
            en: ["Record an expense or income in a few taps.", "If it looks repeated, it asks before saving.", "Offline, it is kept and sent later.", "Choose between recording and the board."],
        },
    },
    {
        key: 'umbral-por-comprar-2026-12-26', authorizedAt: '2026-12-26T22:37:00Z', liveAt: '2026-12-26T22:39:00Z', scopes: ['app2'],
        title: { es: "Umbral: «Por comprar», tu lista de compras con lo que ofrecen tus aliados", en: "Umbral: “To buy”, your shopping list with what your allies offer" },
        what: {
            es: "En Finanzas personales hay una pestaña nueva, Compras. Anotas lo que quieres comprar, cuánto y para cuándo; te dice si te cabe en tu presupuesto y qué de eso ofrecen tus aliados. El negocio no ve tu lista. En «Ya lo compré» agregas lo que tengas: ticket de compra, ticket de pago, factura, XML y foto. SGN lee el total, el lugar, la fecha y cómo pagaste, tú confirmas y queda como gasto con sus documentos.",
            en: "Personal finances has a new tab, To buy. Write what you want to buy, how much and by when; it tells you whether it fits your budget and what your allies offer for it. The business does not see your list. In “I bought it” you add what you have: purchase receipt, payment receipt, invoice, XML and photo. SGN reads the total, place, date and how you paid, you confirm and it is saved as an expense with its documents.",
        },
        benefits: {
            es: ["Antes de comprar sabes si te cabe.", "Ves lo que tus aliados ofrecen de lo que necesitas.", "Los documentos quedan juntos, en la misma compra.", "Si a una compra le falta la factura, te avisa."],
            en: ["Know before buying whether it fits.", "See what your allies offer for what you need.", "The documents stay together, in the same purchase.", "If a purchase is missing its invoice, you get a reminder."],
        },
    },
    {
        key: 'umbral-encabezado-fijo-2026-12-26', authorizedAt: '2026-12-26T22:55:00Z', liveAt: '2026-12-26T22:58:00Z', scopes: ['app2'],
        title: { es: "Umbral: el encabezado se queda fijo al escribir en el iPhone", en: "Umbral: the header stays put while you type on iPhone" },
        what: {
            es: "Al salir el teclado en el iPhone, la barra de arriba se subía y quedaba cortada. Ahora se queda en su lugar mientras escribes, en todas las pantallas de Umbral. Cierra la app y vuelve a abrirla para verlo.",
            en: "When the keyboard opened on iPhone, the top bar slid up and got cut off. It now stays in place while you type, on every Umbral screen. Close the app and open it again to see it.",
        },
        benefits: {
            es: ["El título y los avisos siempre a la vista.", "Aplica a todas las pantallas de Umbral."],
            en: ["Title and notices always in view.", "Applies to every Umbral screen."],
        },
    },
    {
        key: 'umbral-por-comprar-historial-2026-12-26', authorizedAt: '2026-12-26T23:07:00Z', liveAt: '2026-12-26T23:12:00Z', scopes: ['app2'],
        title: { es: "Por comprar: tu historial y un análisis de cada compra", en: "To buy: your history and a review of each purchase" },
        what: {
            es: "Al anotar algo ves si te cabe en tu presupuesto, si es necesario o un gusto y cuánto has gastado antes en eso. Cada compra tiene su análisis y «Mi historial» junta tus gastos por mes. En Mi perfil está «Mi reparto» (50-30-10-10 o el tuyo). «Comida» ahora es «Mi súper» y «Comida fuera» es «Comida hecha». Cierra la app y vuelve a abrirla.",
            en: "When you add something you see whether it fits your budget, whether it is needed or a treat and what you spent on it before. Each purchase has its review and “My history” groups your expenses by month. My profile has “My split” (50-30-10-10 or yours). “Food” is now “Groceries” and “Eating out” is “Ready-made food”. Close the app and open it again.",
        },
        benefits: {
            es: ["Sabes si te cabe antes de comprar.", "Separa lo necesario de los gustos.", "Si no cabe, la guardas como meta."],
            en: ["You know if it fits before buying.", "Splits needs from treats.", "If it does not fit, save it as a goal."],
        },
    },
    {
        key: 'tienda-carrito-aliados-2026-12-26', authorizedAt: '2026-12-26T23:25:00Z', liveAt: '2026-12-26T23:30:00Z', scopes: ['web', 'app2'],
        title: { es: "Tienda y carrito: pide a tus aliados y pasa a recoger", en: "Store and cart: order from your allies and pick up" },
        what: {
            es: "Un negocio publica sus productos con precio en la Web (Mis clientes › Mi negocio › Tienda). Sus aliados los ven en Umbral, en Por comprar: los echan al carrito, mandan el pedido y reciben aviso cuando está listo. Se paga en el negocio; aquí no se cobra. «Ya lo recibí» lo anota como gasto. En Umbral aparece cuando un aliado ya publicó productos; cierra la app y vuelve a abrirla.",
            en: "A business publishes its products with prices on the Web (My customers › My business › Store). Its allies see them in Umbral, under To buy: they add them to the cart, send the order and get a notice when it is ready. Payment is at the business; nothing is charged here. “I got it” records the expense. It shows in Umbral once an ally has published products; close the app and open it again.",
        },
        benefits: {
            es: ["El negocio confirma y avisa cuando está listo.", "Ves si te cabe en tu presupuesto antes de pedir.", "Lo que recibes queda en tus gastos."],
            en: ["The business confirms and says when it is ready.", "You see if it fits your budget before ordering.", "What you receive lands in your expenses."],
        },
    },
    {
        key: 'tienda-entrega-2026-12-26', authorizedAt: '2026-12-26T23:54:00Z', liveAt: '2026-12-26T23:57:00Z', scopes: ['web', 'app2'],
        title: { es: "Tienda: escoge día y hora, para recoger o a domicilio", en: "Store: choose day and time, pickup or home delivery" },
        what: {
            es: "En Umbral, al pedir a un aliado escoges el día y la hora dentro de su horario. Si el negocio ofrece envío a domicilio, escoges un lugar de «Mis lugares» o escribes la dirección. En la Web, el negocio prende cómo entrega en Mis clientes › Mi negocio › Tienda (el envío nace apagado) y la campana le avisa los pedidos nuevos. En Umbral cierra la app y vuelve a abrirla.",
            en: "In Umbral, when you order from an ally you choose the day and time within their hours. If the business offers home delivery, pick a place from “My places” or type the address. On the Web, the business turns on how it delivers under My customers › My business › Store (delivery starts off) and the bell announces new orders. In Umbral, close the app and open it again.",
        },
        benefits: {
            es: ["Tú escoges cuándo y dónde recibirlo.", "La dirección se guarda una vez, en Mis lugares.", "El negocio se entera de los pedidos nuevos en su campana."],
            en: ["You choose when and where you get it.", "The address is saved once, in My places.", "The business learns about new orders in its bell."],
        },
    },
    {
        key: 'perfil-finanzas-2026-12-26', authorizedAt: '2026-12-27T00:32:40Z', liveAt: '2026-12-27T00:38:40Z', scopes: ['app2'],
        title: { es: "Finanzas: lo que llenas una vez ya está en tu cuenta, con recordatorio", en: "Finances: what you fill in once now lives in your account, with a reminder" },
        what: {
            es: "En Umbral, lo que se llena una sola vez de Finanzas ahora es parte de tu cuenta: entres por donde entres, se ve en Mi perfil y «Atrás» te regresa a donde estabas. Al empezar una prueba, si a ese servicio le faltan datos, sale «Completa tu perfil». En tu cuenta dice «Falta» y la campana te lo recuerda cada lunes, como tu presupuesto. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, what you fill in once for Finances is now part of your account: however you get there, it shows under My profile and “Back” returns you to where you were. When a trial starts and that service is missing details, you see “Complete your profile”. Your account says “Missing” and the bell reminds you every Monday, for example about your budget. Close the app and open it again.",
        },
        benefits: {
            es: ["Todo tu perfil en un solo lugar.", "En tu cuenta se ve a qué servicio le falta algo.", "La campana te lo recuerda hasta que lo llenes."],
            en: ["Your whole profile in one place.", "Your account shows which service is missing something.", "The bell reminds you until you fill it in."],
        },
    },
    {
        key: 'lista-tiendas-2026-12-26', authorizedAt: '2026-12-27T01:18:26Z', liveAt: '2026-12-27T01:41:26Z', scopes: ['app2'],
        title: { es: "Tu lista te dice dónde comprarlo, y tu pedido avisa al teléfono", en: "Your list tells you where to buy it, and your order notifies your phone" },
        what: {
            es: "En Umbral, «Por comprar» ahora junta tu lista con las tiendas de tus aliados: cada cosa dice quién la vende y en cuánto, la agregas al carrito desde ahí y, si ya la pediste, te lo dice. Al marcar «Ya lo recibí» sale de tu lista. Los avisos de tu pedido (confirmado, listo, en camino) también pueden llegar a tu teléfono; escoge cuánto se ve en Cuenta › Notificaciones. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, “To buy” now joins your list with your allies’ stores: each item shows who sells it and for how much, you add it to the cart right there and, if you already ordered it, it tells you. When you tap “I got it” it leaves your list. Notices about your order (confirmed, ready, on the way) can also reach your phone; choose how much they show in Account › Notifications. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves dónde comprar cada cosa de tu lista.", "No la anotas dos veces.", "Te enteras cuando tu pedido está listo."],
            en: ["See where to buy each item on your list.", "No need to note it twice.", "Know when your order is ready."],
        },
    },
    {
        key: 'finanzas-libros-2026-12-26', authorizedAt: '2026-12-27T04:28:41Z', liveAt: '2026-12-27T04:28:41Z', scopes: ['app2'],
        title: { es: "Separa tu dinero del de tu negocio: Finanzas ahora tiene libros", en: "Keep your money apart from your business: Finances now has books" },
        what: {
            es: "En Umbral, Finanzas ahora tiene libros: «Personal» y uno por cada oficio, comercio, emprendimiento, empresa o empleo. En el libro de tu negocio cada gasto se acomoda solo (costo, operación, administrativo o financiero) y ves tu utilidad. Con «Pasar» mueves dinero entre libros sin contarlo dos veces. Elige en la lista «Libro»; ahí mismo está «＋ Agregar libro», y también en Mi perfil › Finanzas. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Finances now has books: “Personal” and one for each trade, shop, venture, company or job. In your business book every expense sorts itself (cost, operating, administrative or financial) and you see your profit. “Move” takes money between books without counting it twice. Pick from the “Book” list; “＋ Add a book” is right there, and also in My profile › Finances. Close the app and open it again.",
        },
        benefits: {
            es: ["Tu casa y tu negocio ya no se revuelven.", "Ves la utilidad de tu negocio sin hacer cuentas.", "Lo que te llevas del negocio no se cuenta dos veces."],
            en: ["Home and business no longer get mixed.", "See your business profit without doing the math.", "What you take from the business is not counted twice."],
        },
    },
    {
        key: 'finanzas-completas-2026-12-26', authorizedAt: '2026-12-27T05:33:00Z', liveAt: '2026-12-27T05:33:00Z', scopes: ['app2'],
        title: { es: "Tus finanzas completas: estados, equilibrio, reparto y tarjetas", en: "Your full finances: statements, break-even, split and cards" },
        what: {
            es: "En Umbral, Finanzas › Análisis ahora trae estados financieros, cuentas T y gráficas de control; tu punto de equilibrio (lo mínimo que necesitas al mes, o lo que debe vender tu negocio); tu reparto (50-30-10-10, 50-30-20 o la tuya) con lo que tienes por comprar; y tus tarjetas por banco: anotas lo que dice tu estado de cuenta, palomeas cargos, ves la diferencia y registras el pago. La app no se conecta a tu banco ni guarda números completos. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Finances › Analysis now has financial statements, T accounts and control charts; your break-even point (the least you need each month, or what your business must sell); your split (50-30-10-10, 50-30-20 or your own) next to what you plan to buy; and your cards by bank: type what your statement says, tick charges, see the difference and record the payment. The app does not connect to your bank or keep full numbers. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves tu dinero como lo vería una empresa.", "Sabes cuánto necesitas o cuánto debes vender.", "Cuadras tu tarjeta contra el estado de cuenta.", "Pagar la tarjeta no se cuenta como gasto dos veces."],
            en: ["See your money the way a company would.", "Know how much you need or must sell.", "Match your card against the statement.", "Paying the card is not counted as a second expense."],
        },
    },
    {
        key: 'compartido-compras-cuenta-2026-12-26', authorizedAt: '2026-12-27T05:33:00Z', liveAt: '2026-12-27T05:33:00Z', scopes: ['app2'],
        title: { es: "Compartido: compras juntos y una cuenta entre todos", en: "Shared: buy together and keep one common account" },
        what: {
            es: "En Umbral, el botón «Compartido» de Finanzas abre tus espacios, que ahora traen «Por comprar» (quién compra qué y si alcanza), «Cuenta compartida» (cuánto ha puesto cada quien y en qué se gastó) y «Gráficas» (en qué se va, quién ha puesto y mes por mes). La pestaña «Cuentas» ahora se llama «Saldos». La app solo lleva la cuenta: el dinero no se mueve aquí. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, the “Shared” button in Finances opens your spaces, which now have “To buy” (who buys what and whether there is enough), “Shared account” (what each one put in and what it paid for) and “Charts” (where it goes, who put in and month by month). Who owes whom stays under “Balances”. The app only keeps the count: no money moves here. Close the app and open it again.",
        },
        benefits: {
            es: ["Una sola lista de compras para la casa o el grupo.", "Todos ven cuánto queda en la cuenta compartida.", "Lo comprado se anota solo en el espacio."],
            en: ["One shopping list for the home or the group.", "Everyone sees what is left in the shared account.", "What gets bought is recorded in the space by itself."],
        },
    },
    {
        key: 'finanzas-cuadre-2026-12-27', authorizedAt: '2026-12-27T22:36:00Z', liveAt: '2026-12-27T22:36:00Z', scopes: ['app2'],
        title: { es: "Cuadra tu dinero: con cuánto empiezas, préstamos y aviso de tarjeta", en: "Match your money: what you start with, loans and card reminder" },
        what: {
            es: "En Umbral, Mi perfil › Finanzas trae «Con cuánto empiezo»: escribes lo que tienes hoy en efectivo y débito y tus saldos quedan iguales. Al registrar un préstamo, dinero que prestaste o una inversión, eliges si movió tu efectivo, tu débito o nada; un préstamo no cuenta como ingreso ni como gasto. Y la campana te avisa cuando se acerca la fecha de pago de una tarjeta, sin mostrar montos. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, My profile › Finances now has “What I start with”: write what you have today in cash and debit and your balances match. When you record a loan, money you lent or an investment, you choose whether it moved your cash, your debit or neither; a loan does not count as income or expense. And the bell warns you when a card payment date is coming, with no amounts. Close the app and open it again.",
        },
        benefits: {
            es: ["Tus saldos cuadran con lo que de verdad tienes.", "Un préstamo mueve tu saldo sin hacerse pasar por sueldo ni por gasto.", "No se te pasa la fecha de pago de tu tarjeta."],
            en: ["Your balances match what you really have.", "A loan moves your balance without posing as salary or expense.", "You do not miss your card payment date."],
        },
    },
    {
        key: 'finanzas-completas-2026-12-27', authorizedAt: '2026-12-28T00:09:00Z', liveAt: '2026-12-28T00:12:00Z', scopes: ['app2'],
        title: { es: "Finanzas completas: análisis del grupo, mercancía, fiado y tarjetas", en: "Complete finances: group analysis, merchandise, credit sales and cards" },
        what: {
            es: "En Umbral, Compartido trae «Análisis»: lo que hay en la cuenta compartida, lo que pusiste, lo que te deben, resultados, balance, flujo, cuentas T y lo mínimo del mes del grupo. En tu negocio, el balance suma tu mercancía, y las ventas y compras fiadas cuentan al cobrarlas o pagarlas. Además: tus propios nombres en Mi reparto, lo que ya debías en cada tarjeta, «✓ Cuadrado» en Movimientos y atajos en Anotar.",
            en: "In Umbral, Shared now has “Analysis”: what is in the shared account, what you put in, what you are owed, results, balance sheet, cash flow, T accounts and the group’s monthly minimum. In your business, the balance sheet adds your merchandise, and sales and purchases on credit count when collected or paid. Also: your own names in My split, what you already owed on each card, “✓ Checked” in Entries and shortcuts in Add.",
        },
        benefits: {
            es: ["Ves el dinero del grupo igual de claro que el tuyo.", "El balance de tu negocio incluye lo que tienes para vender.", "Lo que vendes fiado cuenta como venta cuando te pagan.", "Tu reparto habla con tus palabras.", "Tus reportes ya no cuentan préstamos ni saldo inicial como ingreso o gasto."],
            en: ["You see the group’s money as clearly as your own.", "Your business balance sheet includes what you have to sell.", "What you sell on credit counts as a sale when you are paid.", "Your split speaks in your own words.", "Your reports no longer count loans or starting balances as income or expense."],
        },
    },
    {
        key: 'compras-buscador-2026-12-27', authorizedAt: '2026-12-28T01:40:00Z', liveAt: '2026-12-28T01:43:00Z', scopes: ['web', 'app2'],
        title: { es: "Compras: busca lo que quieres y ve si te alcanza", en: "Shopping: search what you want and see if it fits" },
        what: {
            es: "En Umbral, Finanzas personales › Compras empieza con un buscador: lo que venden tus aliados y accesos a Mercado Libre, Amazon y Google, con categorías y subcategorías. Antes de decidir ves cómo queda tu presupuesto y escoges «Comprar ya» o «Al carrito». Si viste un precio en internet, lo anotas y se mide igual. En la Tienda de la Web, el negocio escoge la subcategoría de cada producto. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › To buy now starts with a search box: what your allies sell plus shortcuts to Mercado Libre, Amazon and Google, with categories and subcategories. Before deciding you see how your budget would look and choose “Buy now” or “Add to cart”. If you saw a price online, note it and it is measured the same way. In the web Store, the business picks a subcategory for each product. Close the app and open it again.",
        },
        benefits: {
            es: ["Buscas en un solo lugar; con comas buscas varias cosas.", "Sabes si te cabe antes de comprar.", "Compras directo o lo dejas en tu carrito.", "El precio de internet también cuenta contra tu presupuesto.", "El negocio que pone subcategoría se encuentra más fácil."],
            en: ["You search in one place; commas search several things.", "You know if it fits before buying.", "Buy it right away or leave it in your cart.", "Online prices also count against your budget.", "A business that sets a subcategory is easier to find."],
        },
    },
    {
        key: 'umbral-ir-registro-rapido-2026-12-28', authorizedAt: '2026-12-28T06:30:00Z', liveAt: '2026-12-28T07:08:00Z', scopes: ['app2'],
        title: { es: "Umbral: «Ir» y «Registro rápido» en cada servicio", en: "Umbral: “Go” and “Quick add” on each service" },
        what: {
            es: "En Inicio, la tarjeta de cada servicio ya no dice «Abrir»: tiene dos botones. «Ir» entra directo al servicio y «Registro rápido» anota sin entrar (un gasto, una checada, un evento, una nota, un archivo). Los servicios donde no hay nada que anotar solo tienen «Ir». Cierra la app y vuelve a abrirla.",
            en: "On Home, each service card no longer says “Open”: it has two buttons. “Go” goes straight into the service and “Quick add” records without going in (an expense, a punch, an event, a note, a file). Services with nothing to record only have “Go”. Close the app and open it again.",
        },
        benefits: {
            es: ["Entras a cualquier servicio con un solo toque.", "Anotas sin buscar dónde.", "La hoja quedó limpia: solo lo que vas a anotar.", "En Finanzas eliges gasto, ingreso o abonar ahí mismo."],
            en: ["One tap takes you into any service.", "Record things without looking for where.", "The sheet is clean: only what you are adding.", "In Finance you choose expense, income or payment right there."],
        },
    },
    {
        key: 'widget-checador-app1-2026-12-28', authorizedAt: '2026-12-28T07:20:00Z', liveAt: '2026-12-28T07:25:00Z', scopes: ['app1'],
        title: { es: "App de Android: widget de «Mi checador»", en: "Android app: “My time clock” widget" },
        what: {
            es: "Puedes poner en la pantalla de inicio de tu teléfono un widget con tu jornada de hoy. Muestra el paso que sigue (entrada, comida, salida) y el número de la campana. Al tocarlo se abre «Mi checador» y ahí confirmas, como siempre. Requiere instalar la versión nueva de la App.",
            en: "You can place a widget with your shift today on your phone's home screen. It shows the next step (clock in, meal, clock out) and the bell number. Tapping it opens “My time clock”, where you confirm as usual. You need to install the new version of the app.",
        },
        benefits: {
            es: ["Ves tu jornada sin abrir la App.", "Con un toque llegas a checar.", "Hay dos tamaños: mediano y chico.", "No muestra importes ni nombres."],
            en: ["See your shift without opening the app.", "One tap takes you to punch.", "Two sizes: medium and small.", "It shows no amounts or names."],
        },
    },
    {
        key: 'umbral-avisos-al-abrir-2026-12-28', authorizedAt: '2026-12-28T07:26:00Z', liveAt: '2026-12-28T07:34:00Z', scopes: ['app2'],
        title: { es: "Umbral: al abrir la app eliges tus avisos", en: "Umbral: you choose your notifications when you open the app" },
        what: {
            es: "Si en este teléfono todavía no elegiste, al abrir Umbral aparece una pantalla para activar los avisos o seguir sin ellos. No se puede saltar: hay que elegir una. La elección se cambia en tu perfil, en Notificaciones. Sale en la app instalada en la pantalla de inicio.",
            en: "If you have not chosen on this phone yet, opening Umbral shows a screen to turn notifications on or continue without them. It cannot be skipped: you pick one. You can change it in your profile, under Notifications. It appears in the app installed on the home screen.",
        },
        benefits: {
            es: ["No te quedas sin avisos por descuido.", "Seguir sin avisos también es una opción.", "Solo se pregunta hasta que eliges."],
            en: ["You will not miss notifications by accident.", "Continuing without them is also an option.", "It only asks until you choose."],
        },
    },
    {
        key: 'frases-imagen-estilos-categorias-2026-12-28', authorizedAt: '2026-12-28T07:36:00Z', liveAt: '2026-12-28T07:45:00Z', scopes: ['web', 'app2'],
        title: { es: "Frases: por categoría y como imagen en cinco estilos", en: "Quotes: by category and as an image in five styles" },
        what: {
            es: "Cada frase tiene su categoría (liderazgo, convivencia, finanzas, familia, sociedad y más). Al compartir se arma una imagen con la marca Umbral · SGN en el estilo que elijas: ilustrada, elegante, cómica, del autor o seria o casi. En la Web, al escribir una frase del día se elige su categoría y se puede filtrar por ella.",
            en: "Every quote has its category (leadership, living together, money, family, society and more). Sharing builds an image with the Umbral · SGN mark in the style you pick: illustrated, elegant, comic, author or serious-ish. On the Web you choose the category of each phrase of the day and can filter by it.",
        },
        benefits: {
            es: ["Eliges el tono según a quién se la mandes.", "Varias versiones de cada estilo.", "Encuentras frases por tema.", "Se arma en tu teléfono; también puedes mandar solo el texto."],
            en: ["Pick the tone for whoever you send it to.", "Several versions of each style.", "Find quotes by topic.", "Built on your phone; you can also send just the text."],
        },
    },
    {
        key: 'umbral-rueda-activos-2026-12-28', authorizedAt: '2026-12-28T07:47:00Z', liveAt: '2026-12-28T07:54:00Z', scopes: ['app2'],
        title: { es: "Umbral: en el Inicio, la rueda trae solo lo que tienes", en: "Umbral: the Home wheel shows only what you have" },
        what: {
            es: "La rueda de «Tu Umbral» muestra solo tus servicios activos y los que están en prueba, y los números de arriba cuentan esos. Debajo hay una tarjeta «Todavía no lo tienes» que va cambiando sola entre los servicios que aún no sumas, con sus días de prueba. Al tocarla se abre qué es y cómo probarlo.",
            en: "The “Your Umbral” wheel shows only your active services and those in trial, and the figures on top count them. Below, a “You do not have it yet” card moves on its own through the services you have not added, with their trial days. Tapping it opens what each one is and how to try it.",
        },
        benefits: {
            es: ["Ves de un vistazo lo tuyo.", "Descubres un servicio nuevo sin ir a buscarlo.", "Puedes cambiar de servicio con los puntitos.", "No muestra precios ni promociones que no existan."],
            en: ["See what is yours at a glance.", "Discover a new service without looking for it.", "Switch with the little dots.", "No made-up prices or promotions."],
        },
    },
    {
        key: 'umbral-por-completar-y-buscar-2026-12-28', authorizedAt: '2026-12-28T06:50:00Z', liveAt: '2026-12-28T08:02:00Z', scopes: ['app2'],
        title: { es: "Umbral: completa tus gastos y busca tus compras de más formas", en: "Umbral: complete your expenses and search purchases in more ways" },
        what: {
            es: "En Finanzas, al anotar un gasto queda en «Por completar» hasta que subes sus 5 evidencias (o marcas «No tengo») y los datos del ticket, que puedes elegir de compras anteriores. En Compras puedes buscar escribiendo, con una foto o desde lo que ya compraste, y pegar el enlace de un producto de internet para mandarlo a tu lista o al carrito.",
            en: "In Finances, a new expense stays in “To complete” until you add its 5 proofs (or mark “I do not have it”) and the receipt details, which you can pick from earlier purchases. In Purchases you can search by typing, with a photo or from what you bought before, and paste a product link from the internet to send it to your list or cart.",
        },
        benefits: {
            es: ["No se te olvidan tickets ni facturas.", "No vuelves a escribir el mismo lugar.", "Compras de nuevo con un toque.", "Lo que ves en internet llega a tu lista."],
            en: ["No forgotten receipts or invoices.", "No retyping the same place.", "Buy again with one tap.", "What you see online lands on your list."],
        },
    },
    {
        key: 'umbral-finanzas-proyeccion-2026-12-28', authorizedAt: '2026-12-28T06:50:00Z', liveAt: '2026-12-28T08:02:00Z', scopes: ['app2'],
        title: { es: "Umbral: préstamos, tandas y la proyección de tu mes", en: "Umbral: loans, savings circles and your month ahead" },
        what: {
            es: "En Finanzas, «Anotar» suma Me prestaron, Presté, Inversión, Tarjeta de crédito, Deuda y Tanda. En tu perfil ajustas tu reparto y clasificaciones, con sugeridos que puedes cambiar. En Análisis › Proyección anotas una vez lo que entra y sale, con sus fechas, y ves cómo cierra el mes, quién paga cada cosa y cuándo te faltaría. También puedes descargarlo.",
            en: "In Finances, “Note” adds Borrowed, Lent, Investment, Credit card, Debt and Savings circle. In your profile you set your split and categories, with suggestions you can change. In Analysis › Projection you write once what comes in and goes out, with their dates, and see how the month ends, who pays what and when you would fall short. You can also download it.",
        },
        benefits: {
            es: ["Ves si el mes te alcanza antes de que pase.", "Las fechas en fin de semana o festivo se ajustan.", "Separas lo tuyo de lo que paga otra persona.", "Tus tandas con su turno y aportaciones."],
            en: ["See whether the month works before it happens.", "Dates on weekends or holidays move.", "Separate what you pay from what others pay.", "Your savings circles with turns and payments."],
        },
    },
    {
        key: 'umbral-carrito-comprar-ya-2026-12-28', authorizedAt: '2026-12-28T14:10:00Z', liveAt: '2026-12-28T14:18:53Z', scopes: ['app2'],
        title: { es: "Compras: «Al carrito» o «Comprar ya», y un solo «Mi carrito»", en: "Shopping: “Add to cart” or “Buy now”, and a single “My cart”" },
        what: {
            es: "En Umbral, Finanzas personales, al agregar una compra eliges ahí mismo «Al carrito» o «Comprar ya», desde el buscador, el formulario o un enlace pegado. «Mi lista» y el carrito ahora son uno solo: «Mi carrito». Lo comprado que tiene comprobantes pendientes está en «Mis compras». En «Anotar» ya no aparece «Por comprar». Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances, when you add a purchase you choose right there “Add to cart” or “Buy now”, from the search box, the form or a pasted link. “My list” and the cart are now one: “My cart”. Purchases with missing receipts are under “My purchases”. “Add” no longer shows “To buy”. Close the app and open it again.",
        },
        benefits: {
            es: ["Decides en el momento, sin dar vueltas.", "Todo lo que quieres comprar está en un solo lugar.", "«Anotar» queda solo para anotar."],
            en: ["Decide on the spot, without going around.", "Everything you want to buy is in one place.", "“Add” is only for recording."],
        },
    },
    {
        key: 'umbral-analisis-encabezado-2026-12-28', authorizedAt: '2026-12-28T15:08:40Z', liveAt: '2026-12-28T15:09:24Z', scopes: ['app2'],
        title: { es: "Análisis de Finanzas, más ordenado", en: "A cleaner Finance Analysis" },
        what: {
            es: "En Umbral, Finanzas personales › Análisis, las vistas ahora son dibujos y solo la que estás viendo dice su nombre; Estados financieros, Cuentas T, Equilibrio, Reparto y Tarjetas están en «⋯». La fecha, el periodo («15» es quincena) y el libro van en un solo renglón, y Compartido, reporte y perfil quedan juntos arriba. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › Analysis, views are now pictures and only the one you are on shows its name; Financial statements, T accounts, Break-even, Split and Cards are under “⋯”. Date, period (“15” is half a month) and book share one row, and Shared, report and profile sit together at the top. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves tu resultado sin bajar la pantalla.", "Menos botones a la vista.", "Sabes qué libro estás viendo."],
            en: ["You see your result without scrolling.", "Fewer buttons on screen.", "You know which book you are looking at."],
        },
    },
    {
        key: 'umbral-pantalla-corrida-2026-12-28', authorizedAt: '2026-12-28T15:36:35Z', liveAt: '2026-12-28T15:37:47Z', scopes: ['app2'],
        title: { es: "Finanzas ya no se corre de lado en iPhone", en: "Finance no longer slides sideways on iPhone" },
        what: {
            es: "En Umbral, Finanzas personales, la pantalla se podía mover de lado en iPhone y se veía cortada. Ya quedó fija. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances, the screen could be dragged sideways on iPhone and looked cut off. It now stays put. Close the app and open it again.",
        },
        benefits: { es: ["La pantalla se queda en su lugar."], en: ["The screen stays in place."] },
    },
    {
        key: 'umbral-compras-pasos-2026-12-28', authorizedAt: '2026-12-28T15:36:35Z', liveAt: '2026-12-28T15:53:37Z', scopes: ['app2'],
        title: { es: "Compras: primero tu presupuesto y luego tres pasos", en: "Shopping: your budget first, then three steps" },
        what: {
            es: "En Umbral, Finanzas personales › Compras, primero ves cuánto te queda; abajo, en dibujos: Categorías, Posibles compras (antes «carrito»), Historial y Facturas. Toca una categoría o «Quiero comprar»: dices qué, dónde y decides. Antes de comprar te dice con cuánto te quedarías. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › Shopping, you first see what you have left; below, as pictures: Categories, Maybe list (formerly “cart”), History and Invoices. Tap a category or “I want to buy”: say what, where, and decide. Before buying it tells you what you would have left. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves tu presupuesto antes de gastar.", "Sabes con cuánto te quedas si lo compras.", "Comparas tus aliados y tiendas de fuera en el mismo paso."],
            en: ["You see your budget before spending.", "You know what you would have left if you buy it.", "Compare your partners and outside stores in one step."],
        },
    },
    {
        key: 'umbral-compra-motivo-servicios-2026-12-28', authorizedAt: '2026-12-28T16:23:37Z', liveAt: '2026-12-28T16:38:33Z', scopes: ['app2'],
        title: { es: "Compras: para qué es, y servicios y artículos en una sola compra", en: "Shopping: what it is for, and services and items in one purchase" },
        what: {
            es: "En Umbral, Finanzas personales › Compras › «Quiero comprar»: primero dices para qué es (se descompuso, se acabó, regalo…). Luego anotas cada servicio y cada artículo con su precio, escoges dónde (todo junto o cada cosa aparte) y ves con cuánto te quedas. Cuenta como una sola compra y se guarda el detalle. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › Shopping › “I want to buy”: first say what it is for (it broke, ran out, a gift…). Then add each service and item with its price, choose where (all together or each separately) and see what you would have left. It counts as one purchase and the detail is kept. Close the app and open it again.",
        },
        benefits: {
            es: ["Sabes cuánto fue en servicios y cuánto en artículos.", "Un solo total contra tu presupuesto.", "Queda anotado por qué compraste."],
            en: ["See how much went to services and how much to items.", "One total against your budget.", "The reason for buying stays on record."],
        },
    },
    {
        key: 'umbral-finanzas-resumen-2026-12-28', authorizedAt: '2026-12-28T17:31:11Z', liveAt: '2026-12-28T19:24:00Z', scopes: ['app2'],
        title: { es: "Finanzas: de un vistazo cómo estás hoy y cómo llegas a fin de mes", en: "Finances: at a glance, where you are today and how you reach month end" },
        what: {
            es: "En Umbral, la tarjeta de Finanzas personales en Inicio y la pestaña «Resumen» de Análisis (antes «General») te dicen cuánto te quedará al cierre del mes o si no te alcanza, con lo que tienes hoy, lo que falta recibir, lo que falta pagar y lo que queda de tu presupuesto. Escoges verlo en «Línea» o en «Barra» y se queda como lo dejes. La primera vez te pide solo lo que falta. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, the Personal finances card on Home and the “Summary” tab of Analysis (formerly “Overview”) tell you how much you will have at month end, or whether it will not be enough, from what you have today, what is still to come in, what is still to pay and what is left of your budget. Choose “Line” or “Bar” and it stays the way you leave it. The first time it asks only for what is missing. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves a tiempo qué días te va a faltar dinero.", "No capturas nada dos veces.", "El ojito sigue tapando tus montos."],
            en: ["See in time which days you will run short.", "Nothing is written down twice.", "The eye button still hides your amounts."],
        },
    },
    {
        key: 'umbral-finanzas-proyeccion-igual-2026-12-28', authorizedAt: '2026-12-29T00:41:38Z', liveAt: '2026-12-29T00:49:00Z', scopes: ['app2'],
        title: { es: "Finanzas: la Proyección da la misma cifra que el Resumen", en: "Finances: the Projection shows the same figure as the Summary" },
        what: {
            es: "En Umbral, Finanzas personales › Análisis › «Proyección»: el cierre del mes ahora parte de lo que tienes hoy, suma lo que falta entrar y resta lo que falta salir y el día a día de tu presupuesto, igual que el «Resumen». Los meses que siguen arrancan con esa cifra. Si todavía no has puesto «Con cuánto empiezo», se ve como antes. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › Analysis › “Projection”: the month-end figure now starts from what you have today, adds what is still to come in and subtracts what is still to go out and the day to day of your budget, just like the “Summary”. The following months start from that figure. If you have not set what you start with yet, it looks as before. Close the app and open it again.",
        },
        benefits: {
            es: ["Una sola cifra al cierre, la veas donde la veas.", "Ves de qué renglones sale.", "Los meses que siguen ya consideran tu gasto de todos los días."],
            en: ["One month-end figure, wherever you look.", "You see which lines it comes from.", "The following months already include your everyday spending."],
        },
    },
    {
        key: 'umbral-finanzas-inicio-y-precios-2026-12-28', authorizedAt: '2026-12-29T01:24:40Z', liveAt: '2026-12-29T01:31:00Z', scopes: ['app2'],
        title: { es: "Finanzas en Inicio y «Quiero comprar» más claros", en: "Clearer Finances card and “I want to buy”" },
        what: {
            es: "En Umbral, en Inicio, la tarjeta de Finanzas personales vuelve a enseñar tu gráfica aunque no hayas puesto «Con cuánto empiezo»: abajo hay un renglón que te lleva directo a ponerlo. Y en «Quiero comprar», el paso «Qué» ya no te pide cuánto cuesta: tocas «Buscar precios». Cierra la app y vuelve a abrirla.",
            en: "In Umbral, on Home, the Personal finances card shows your chart again even if you have not set what you start with: a line below takes you straight there. And in “I want to buy”, the “What” step no longer asks how much it costs: you tap “Find prices”. Close the app and open it again.",
        },
        benefits: {
            es: ["Ves tu gráfica desde el principio.", "No te pide un precio que todavía no sabes.", "Si ya lo sabes, tocas «Ya sé cuánto cuesta»."],
            en: ["You see your chart from the start.", "It no longer asks for a price you do not know yet.", "If you already know it, tap “I already know the price”."],
        },
    },
    {
        key: 'umbral-compras-categoria-sugerida-2026-12-28', authorizedAt: '2026-12-29T02:02:12Z', liveAt: '2026-12-29T02:05:00Z', scopes: ['app2'],
        title: { es: "«Quiero comprar» sugiere mejor la categoría", en: "“I want to buy” suggests the category better" },
        what: {
            es: "En Umbral, Finanzas personales › Compras › «Quiero comprar»: al escribir cosas comunes, la categoría sale bien. Por ejemplo, pantalón en «Ropa y cuidado», llanta en «Transporte» y leche en «Mi súper». Si no es la que quieres, tocas «Cambiar». Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances › Purchases › “I want to buy”: when you type common things, the category comes out right. For example, trousers under “Clothes and care”, a tyre under “Transport” and milk under “Groceries”. If it is not the one you want, tap “Change”. Close the app and open it again.",
        },
        benefits: {
            es: ["Menos cosas en «Otros gastos».", "El presupuesto se mide en la categoría correcta.", "No tienes que escogerla tú cada vez."],
            en: ["Fewer things under “Other”.", "Your budget is measured in the right category.", "You do not have to pick it every time."],
        },
    },
    {
        key: 'umbral-saldo-declarado-2026-12-28', authorizedAt: '2026-12-29T04:16:44Z', liveAt: '2026-12-29T04:28:00Z', scopes: ['app2'],
        title: { es: "Finanzas: un sueldo que ya tenías contado no se vuelve a sumar", en: "Finances: a salary you had already counted is not added again" },
        what: {
            es: "En Umbral, Finanzas personales: cuando dices «Con cuánto empiezo», eso es lo que tienes ese día. Si después anotas, cambias o borras algo con fecha anterior (un sueldo, una renta), tu saldo de hoy no se mueve. Lo de ese día en adelante sí cuenta. Si tu saldo ya salía de más, entra a Mi perfil › Con cuánto empiezo y escribe lo que tienes hoy. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, Personal finances: when you set “What I start with”, that is what you have that day. If you later add, change or delete something dated earlier (a salary, a rent payment), today's balance does not move. From that day on it does count. If your balance already showed too much, go to My profile › What I start with and write what you have today. Close the app and open it again.",
        },
        benefits: {
            es: ["El saldo de hoy ya no sale inflado.", "Puedes anotar lo atrasado sin descuadrar tu dinero.", "La cifra de fin de mes parte de lo que de verdad tienes."],
            en: ["Today's balance no longer shows too much.", "You can note past items without upsetting your money.", "The month-end figure starts from what you really have."],
        },
    },
    {
        key: 'umbral-avisos-horarios-2026-12-28', authorizedAt: '2026-12-29T04:34:56Z', liveAt: '2026-12-29T04:46:59Z', scopes: ['app2'],
        title: { es: "Notificaciones: tus avisos a tu horario", en: "Notifications: your notices on your schedule" },
        what: {
            es: "En Umbral, Mi perfil › Notificaciones se ve distinto. Arriba, tu día en un anillo: si ahora te llegan avisos y hasta qué hora. Puedes poner varios horarios, con días: «Cuándo sí» (8 a 2 y 3 a 6) o «Cuándo no» (9 p.m. a 8 a.m. y 2 a 3). Luego ves cómo sale en tu pantalla y, en «Qué te avisa», escoges tema por tema. Lo que llega fuera de tu horario se guarda y llega después. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, My profile › Notifications looks different. At the top, your day in a ring: whether notices reach you now and until when. You can set several times, with days: “When yes” or “When no”. Then you see how it looks on your screen and, under “What notifies you”, you choose topic by topic. What arrives outside your schedule is kept and reaches you later. Close the app and open it again.",
        },
        benefits: {
            es: ["De un vistazo sabes si en este momento te llegan avisos.", "Más de un horario: para dormir, para comer o solo en tu turno.", "Cada tema se ajusta en un solo lugar."],
            en: ["At a glance you know whether notices reach you right now.", "More than one schedule: sleep, meals or only your shift.", "Each topic is adjusted in one place."],
        },
    },
    {
        key: 'umbral-avisos-por-tema-2026-12-28', authorizedAt: '2026-12-29T04:58:00Z', liveAt: '2026-12-29T05:10:00Z', scopes: ['app2'],
        title: { es: "Notificaciones: un horario para cada tema", en: "Notifications: hours for each topic" },
        what: {
            es: "En Umbral, Mi perfil › Notificaciones › «Qué te avisa», cada tema puede seguir tu horario general, avisarte siempre o tener uno propio. Si ese horario suena en tu silencio, tú decides: «Que sí suene» o «Respetar el general», y el anillo lo dibuja por dentro. En el general está «Permitir sobrescribir»: al apagarlo, te pregunta tema por tema y se lo quita solo a los que digas. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, My profile › Notifications › “What notifies you”, each topic can follow your general hours, always notify you or have its own. If those hours sound during your quiet time, you decide: “Let it sound” or “Follow the general one”, and the ring draws it inside. The general card has “Allow overriding”: when you turn it off, it asks topic by topic and removes it only from the ones you say. Close the app and open it again.",
        },
        benefits: {
            es: ["Lo importante puede sonar sin abrir todo tu silencio.", "Un tema puede ser más estricto que los demás.", "Ves cuántos temas pasan sobre tu horario y los quitas cuando quieras."],
            en: ["What matters can sound without opening up all your quiet time.", "A topic can be stricter than the rest.", "You see how many topics go over your hours and can remove them any time."],
        },
    },
    {
        key: 'umbral-que-te-avisa-iconos-2026-12-28', authorizedAt: '2026-12-29T05:19:00Z', liveAt: '2026-12-29T05:24:00Z', scopes: ['app2'],
        title: { es: "Notificaciones: tus temas a la vista", en: "Notifications: your topics at a glance" },
        what: {
            es: "En Umbral, Mi perfil › Notificaciones, «Qué te avisa» ya no abre otra pantalla: ves tus temas como iconos y, con el icono de arriba a la derecha, como lista. Los iconos marcan cuál tiene horario propio, cuál suena en tu silencio y cuál está apagado. Al tocar un tema sale su anillo de 24 horas y cuántas horas suena hoy; escoges el horario y el anillo cambia al momento. Cierra la app y vuelve a abrirla.",
            en: "In Umbral, My profile › Notifications, “What notifies you” no longer opens another screen: you see your topics as icons and, with the icon at the top right, as a list. The icons show which has its own hours, which sounds during your quiet time and which is off. Tap a topic to see its 24-hour ring and how many hours it sounds today; pick the hours and the ring changes right away. Close the app and open it again.",
        },
        benefits: {
            es: ["Todos tus temas de un vistazo, sin cambiar de pantalla.", "Iconos o lista, como prefieras.", "Ves el efecto de cada horario antes de salir del tema."],
            en: ["All your topics at a glance, without leaving the screen.", "Icons or list, as you prefer.", "You see the effect of each schedule before leaving the topic."],
        },
    },
    { key: 'umbral-privacidad-actualizaciones-2026-12-28', authorizedAt: '2026-12-29T05:36:00Z', liveAt: '2026-12-29T05:50:00Z', scopes: ['app2'],
        title: { es: 'Privacidad de un vistazo y Actualizaciones con buscador', en: 'Privacy at a glance and searchable Updates' },
        what: { es: 'En Umbral, Mi perfil › Privacidad empieza con «Así te ve un negocio» (tu nombre, tu celular y tu foto solo si la permites), sigue con «Quién te ve», tus negocios como iconos o lista, y junta «Tus permisos». Actualizaciones ahora tiene buscador, temas y filtro por fecha. La flecha de regresar subió a la barra de arriba en todo Mi perfil. Cierra la app y vuelve a abrirla.', en: 'In Umbral, My profile › Privacy starts with “How a business sees you” (your name, your mobile and your photo only if you allow it), then “Who sees you”, your businesses as icons or a list, and gathers “Your permissions”. Updates now has a search box, topics and a date filter. The back arrow moved into the top bar across My profile. Close the app and open it again.' },
        benefits: { es: ['Sabes de un vistazo qué ve de ti un negocio.', 'Cambias tus permisos en un solo lugar.', 'Encuentras una actualización por palabra, tema o fecha.'], en: ['See at a glance what a business sees about you.', 'Change your permissions in one place.', 'Find an update by word, topic or date.'] } },
    { key: 'umbral-apariencia-2026-12-29', authorizedAt: '2026-12-29T05:55:00Z', liveAt: '2026-12-29T06:17:00Z', scopes: ['app2'],
        title: { es: 'Apariencia: ves el cambio antes de salir', en: 'Appearance: see the change before leaving' },
        what: { es: 'En Umbral, Mi perfil › Apariencia tiene arriba una vista previa de tu app y abajo una cosa a la vez: Color, Tema, Letra o Inicio.', en: 'In Umbral, My profile › Appearance shows a preview of your app on top and one thing at a time below: Color, Theme, Text or Home.' },
        benefits: { es: ['Ves el resultado mientras lo cambias.', 'Menos cosas en la pantalla, más fácil de usar.'], en: ['You see the result while you change it.', 'Fewer things on screen, easier to use.'] },
    },
    { key: 'umbral-invita-y-gana-2026-12-29', authorizedAt: '2026-12-29T05:55:00Z', liveAt: '2026-12-29T06:17:00Z', scopes: ['app2'],
        title: { es: 'Invita y gana 1 mes gratis del servicio que escojas', en: 'Invite and get 1 free month of the service you choose' },
        what: { es: 'En Umbral, «Invitar a un amigo» te da tu propio enlace y tu QR. Por cada amigo que crea su cuenta con él y activa un servicio ganas 1 mes gratis, hasta 12 al año. Quien llega elige por dónde empezar, y «Descubre Umbral» enseña los primeros pasos.', en: 'In Umbral, “Invite a friend” gives you your own link and QR. For each friend who creates an account with it and activates a service you get 1 free month, up to 12 a year. New people pick where to start, and “Discover Umbral” shows the first steps.' },
        benefits: { es: ['Tú escoges en qué servicio usar tu mes gratis.', 'Tu amigo sabe desde el inicio qué puede hacer con la app.', 'El mes gratis no gasta tu prueba.'], en: ['You choose which service gets your free month.', 'Your friend knows right away what the app can do.', 'The free month does not use up your trial.'] },
    },
    { key: 'umbral-invitacion-regalo-2026-12-29', authorizedAt: '2026-12-29T06:25:00Z', liveAt: '2026-12-29T06:50:00Z', scopes: ['app2'],
        title: { es: 'Tu invitación ahora llega como regalo', en: 'Your invitation now arrives as a gift' },
        what: { es: 'En Umbral, «Invita y gana» arma una tarjeta que se ve en el chat: «Ana te regaló 30 días gratis». Quien la toca abre una caja de regalo, puede probar la app con un ejemplo antes de crear su cuenta, y lee tu mensaje. Puedes poner tu foto en la tarjeta.', en: 'In Umbral, “Invite & earn” builds a card that shows in the chat: “Ana gave you 30 days free”. Whoever taps it opens a gift box, can try the app with an example before creating an account, and reads your message. You can put your photo on the card.' },
        benefits: { es: ['Se ve como un regalo, no como un enlace largo.', 'Tu amigo prueba antes de registrarse.', 'Escribes tu propio mensaje y decides si va tu foto.'], en: ['It looks like a gift, not a long link.', 'Your friend tries it before signing up.', 'You write your own message and decide whether your photo goes in it.'] },
    },
    { key: 'umbral-filtros-movimientos-2026-12-29', authorizedAt: '2026-12-29T16:29:00Z', liveAt: '2026-12-29T16:36:00Z', scopes: ['app2'],
        title: { es: 'Filtros más chicos en Mis movimientos', en: 'Smaller filters in My entries' },
        what: { es: 'En Umbral, Finanzas personales › Movimientos: el periodo (quincena, mes o año) y el tipo (todos, ingresos o gastos) ahora son pastillas de iconos; el elegido se rellena.', en: 'In Umbral, Personal finances › Entries: the period (half month, month or year) and the type (all, income or expenses) are now icon pills; the chosen one is filled.' },
        benefits: { es: ['Ocupan menos y ves antes tus movimientos.', 'Se usan igual que los filtros de Inicio y del Checador.'], en: ['They take less room, so your entries show sooner.', 'They work like the filters in Home and the time clock.'] },
    },
    { key: 'umbral-apartado-arriba-2026-12-29', authorizedAt: '2026-12-29T16:43:00Z', liveAt: '2026-12-29T16:50:00Z', scopes: ['app2'],
        title: { es: 'En Finanzas, arriba dice en qué apartado estás', en: 'In Finances, the top now says which part you are in' },
        what: { es: 'En Umbral, Finanzas personales: la barra de arriba muestra Análisis, Anotar, Compras o Movimientos, con sus iconos a un lado. El nombre del servicio va chiquito debajo del menú.', en: 'In Umbral, Personal finances: the top bar shows Analysis, Add, To buy or Entries, with its icons next to it. The service name sits small below the menu.' },
        benefits: { es: ['Sabes de un vistazo en qué apartado estás.', 'Ves antes tu información: se quitó un renglón.'], en: ['You see at a glance which part you are in.', 'Your information shows sooner: one row was removed.'] },
    },
    { key: 'umbral-apartado-arriba-servicios-2026-12-29', authorizedAt: '2026-12-29T16:54:00Z', liveAt: '2026-12-29T17:13:00Z', scopes: ['app2'],
        title: { es: 'En todos los servicios, arriba dice en qué apartado estás', en: 'In every service, the top now says which part you are in' },
        what: { es: 'En Umbral, dentro de cada servicio: la barra de arriba muestra el apartado (por ejemplo Categorías, Lista o Mis checadas), «Reporte» está junto a la campana y el nombre del servicio va chiquito debajo del menú.', en: 'In Umbral, inside each service: the top bar shows the part you are in (for example Categories, List or My punches), “Report” sits next to the bell and the service name is small below the menu.' },
        benefits: { es: ['Sabes de un vistazo en qué servicio y apartado estás.', 'Ves antes tu información: se quitó el renglón de «Reporte».'], en: ['You see at a glance which service and part you are in.', 'Your information shows sooner: the “Report” row was removed.'] },
    },
    { key: 'umbral-proyeccion-en-anotar-2026-12-29', authorizedAt: '2026-12-29T23:02:00Z', liveAt: '2026-12-29T23:27:00Z', scopes: ['app2'],
        title: { es: 'Tu proyección del mes, toda junta en Anotar', en: 'Your month plan, all together in Add' },
        what: { es: 'En Umbral, Finanzas personales: en Anotar hay «Proyección» y «Ya pasó». La proyección va en orden: lo que te entra, cómo lo repartes, tus gastos y tu mes. El día que te cae un ingreso pregunta cuánto llegó, y en Análisis ves qué está pasando.', en: 'In Umbral, Personal finances: Add now has “Plan” and “Happened”. The plan goes in order: what comes in, how you split it, your expenses and your month. On income day it asks how much arrived, and Analysis shows what is happening.' },
        benefits: { es: ['Haces tu plan en un solo lugar y en orden.', 'Traes de sugerencia las 7 partes con sus clasificaciones, y las cambias como quieras.', 'Nuevo: ingresos cada 2 meses.'], en: ['You make your plan in one place and in order.', 'It suggests the 7 parts with their classes, and you change them as you like.', 'New: income every 2 months.'] },
    },
    { key: 'umbral-proyeccion-en-la-fila-2026-12-29', authorizedAt: '2026-12-29T23:35:00Z', liveAt: '2026-12-29T23:41:00Z', scopes: ['app2'],
        title: { es: 'En Anotar, «Proyección» va antes de «Gasto»', en: 'In Add, “Plan” now sits before “Expense”' },
        what: { es: 'En Umbral, Finanzas personales › Anotar: quedó una sola fila de opciones y la primera es «Proyección», seguida de Gasto, Ingreso, Abonar y las demás. Ya no hay que escoger antes entre «Proyección» y «Ya pasó».', en: 'In Umbral, Personal finances › Add: there is now a single row of options and the first one is “Plan”, followed by Expense, Income, Pay or add and the rest. You no longer choose between “Plan” and “Happened” first.' },
        benefits: { es: ['Todo lo que anotas está en la misma fila.', 'Ves antes tu información: se quitó un renglón.'], en: ['Everything you note is in the same row.', 'Your information shows sooner: one row was removed.'] },
    },
    { key: 'umbral-cantidades-como-dinero-2026-12-29', authorizedAt: '2026-12-30T00:19:00Z', liveAt: '2026-12-30T00:21:00Z', scopes: ['app2'],
        title: { es: 'Las cantidades se ven como dinero al escribirlas', en: 'Amounts look like money as you type' },
        what: { es: 'En Umbral, Finanzas personales y Compras: al teclear una cantidad ya se ve con el signo de pesos y las comas, por ejemplo $24,000.', en: 'In Umbral, Personal finances and Shopping: as you type an amount it now shows the currency sign and commas, for example $24,000.' },
        benefits: { es: ['Se lee de un vistazo cuánto estás anotando.', 'Menos errores con los ceros.'], en: ['You read at a glance how much you are noting.', 'Fewer mistakes with zeros.'] },
    },
    { key: 'umbral-agregar-con-calendario-2026-12-29', authorizedAt: '2026-12-30T00:53:00Z', liveAt: '2026-12-30T00:54:00Z', scopes: ['app2'],
        title: { es: 'Agregar ingresos y gastos: tres pasos y calendario del mes', en: 'Add income and expenses: three steps and a month calendar' },
        what: { es: 'En Umbral, Finanzas personales › Anotar › Proyección: escoges qué es, luego cuánto y al final tocas los días. Un calendario del mes marca cuándo entra o sale el dinero: lo fijo va relleno y lo variable punteado. Lo recién agregado se ve como «Nuevo».', en: 'In Umbral, Personal finances › Add › Plan: you choose what it is, then how much, and finally you tap the days. A month calendar shows when money comes in or goes out: fixed is filled and variable is dashed. What you just added shows as “New”.' },
        benefits: { es: ['Ves de un vistazo qué días del mes entra y sale dinero.', 'Distingues lo fijo de lo variable.', 'Antes de guardar ya ves cuántas veces cae y cuánto suma.'], en: ['See at a glance which days of the month money comes in and goes out.', 'Tell fixed from variable.', 'Before saving you already see how many times it falls and how much it adds up to.'] },
    },
    { key: 'umbral-proyeccion-vista-grafico-2026-12-29', authorizedAt: '2026-12-30T01:18:01Z', liveAt: '2026-12-30T01:18:00Z', scopes: ['app2'],
        title: { es: 'Tu mes también en gráfico', en: 'Your month as a chart too' },
        what: { es: 'En Umbral, Finanzas personales › Anotar › Proyección: arriba del calendario hay un interruptor «Calendario | Gráfico». El gráfico pone una barra por cada día con dinero: lo fijo relleno y lo variable punteado. Al tocar una barra ves qué cae ese día.', en: 'In Umbral, Personal finances › Add › Plan: above the calendar there is a “Calendar | Chart” switch. The chart shows one bar for each day with money: fixed is filled and variable is dashed. Tap a bar to see what falls that day.' },
        benefits: { es: ['Comparas de un vistazo cuánto entra o sale cada día.', 'Escoges la vista que te acomode y la app la recuerda.'], en: ['Compare at a glance how much comes in or goes out each day.', 'Pick the view you like and the app remembers it.'] },
    },
    { key: 'umbral-proyeccion-verde-y-rojo-2026-12-29', authorizedAt: '2026-12-30T01:31:08Z', liveAt: '2026-12-30T01:32:00Z', scopes: ['app2'],
        title: { es: 'Verde lo que entra, rojo lo que sale', en: 'Green for money in, red for money out' },
        what: { es: 'En Umbral, Finanzas personales › Anotar › Proyección: los ingresos se ven en verde y los gastos en rojo, en el calendario, en el gráfico y en las listas. Lo fijo va relleno y lo variable punteado.', en: 'In Umbral, Personal finances › Add › Plan: income shows in green and expenses in red, on the calendar, the chart and the lists. Fixed is filled and variable is dashed.' },
        benefits: { es: ['Distingues de un vistazo lo que entra de lo que sale.', 'El color dice la dirección y el relleno dice si es fijo o variable.'], en: ['Tell money in from money out at a glance.', 'Colour shows the direction and the fill shows whether it is fixed or variable.'] },
    },
    { key: 'umbral-proyeccion-validar-y-comparar-2026-12-29', authorizedAt: '2026-12-30T01:52:44Z', liveAt: '2026-12-30T02:12:57Z', scopes: ['app2'],
        title: { es: 'Valida el mes que viene y compáralo', en: 'Validate next month and compare it' },
        what: { es: 'En Umbral, Finanzas personales: los últimos 3 días del mes, en Anotar › Proyección, te pregunta si el mes que viene queda igual. Contestas «Sí, queda igual» o tocas «Ajustar» para cambiar solo ese mes. En Análisis › Proyección comparas mes contra mes y lo planeado contra lo real. Además, «1 Entra» empieza con botones para escoger qué te entra, y el mes se cambia con un selector chico.', en: 'In Umbral, Personal finances: on the last 3 days of the month, Add › Plan asks whether next month stays the same. Answer “Yes, same” or tap “Adjust” to change that month only. In Analysis › Projection you compare month against month, and plan against actual. Also, “1 Income” starts with buttons to pick what comes in, and the month is changed with a small picker.' },
        benefits: { es: ['Revisas tu mes en un toque antes de que empiece.', 'Un cambio de un solo mes no mueve los demás.', 'Ves qué cambió de un mes a otro y si cumpliste lo planeado.'], en: ['Check your month in one tap before it starts.', 'A change for one month leaves the others alone.', 'See what changed between months and whether you kept to the plan.'] },
    },
    { key: 'umbral-portada-pendientes-y-mas-2026-12-29', authorizedAt: '2026-12-30T03:10:43Z', liveAt: '2026-12-30T03:41:00Z', scopes: ['app2'],
        title: { es: 'Umbral: tus pendientes en el anillo y un botón ＋', en: 'Umbral: your to-dos on the ring and a ＋ button' },
        what: { es: 'En la portada, cada color con algo pendiente lleva su número y al tocarlo lo confirmas ahí mismo: un pago, el mes que viene o una factura. El botón ＋ abre «¿Qué anotas?» y el aviso de abajo dice el mismo total.', en: 'On the home screen, each color with something pending shows its number, and tapping it lets you confirm right there: a payment, next month or an invoice. The ＋ button opens “What are you adding?” and the bottom notice shows the same total.' },
        benefits: { es: ['De un vistazo sabes qué te toca y en qué servicio', 'Confirmas sin entrar al servicio, y puedes deshacer un pago o una factura marcada', 'Anotas algo desde la portada con dos toques'], en: ['At a glance you know what is yours to do and in which service', 'You confirm without opening the service, and can undo a payment or a marked invoice', 'You add something from the home screen in two taps'] } },
    { key: 'umbral-nuevo-ingreso-claro-2026-12-29', authorizedAt: '2026-12-30T04:04:45Z', liveAt: '2026-12-30T04:18:00Z', scopes: ['app2'],
        title: { es: 'Umbral: anotar un ingreso ya dice de cuánto tiempo es', en: 'Umbral: adding income now says which period it is' },
        what: { es: 'En Finanzas, al agregar un ingreso o un gasto primero dices cada cuánto (también por catorcena) y con quincena puedes escribir lo de todo el mes. Arriba ves qué, cuánto y cuándo, y los tocas para cambiarlos. El gráfico se ve por día, semana, catorcena o quincena. La foto de la portada es más grande.', en: 'In Finances, when adding income or an expense you first say how often (also every 14 days), and with half months you can type the whole month. What, how much and when show at the top and you tap them to change them. The chart can be seen by day, week, 14 days or half month. The home photo is bigger.' },
        benefits: { es: ['No se duplica lo que ganas por poner la cantidad del mes en cada quincena', 'Corriges cualquier dato con un toque', 'Ves el dinero del mes como tú lo cobras'], en: ['Your income is not doubled by typing the monthly amount for each half', 'Fix anything with one tap', 'See the month the way you get paid'] } },
    { key: 'umbral-mover-dia-y-como-llega-2026-12-29', authorizedAt: '2026-12-30T04:38:59Z', liveAt: '2026-12-30T04:59:00Z', scopes: ['app2'],
        title: { es: 'Umbral: mueve el día de un pago y guarda cómo lo recibes', en: 'Umbral: move a payment day and save how you receive it' },
        what: { es: 'En Finanzas, al agregar un ingreso o gasto escoges efectivo o tarjeta y se queda guardado. Si un pago cayó otro día, lo arrastras en el calendario o tocas «Un día antes / después», para ese mes o de ahí en adelante. «Más opciones» ahora es una lista corta.', en: 'In Finances, when adding income or an expense you choose cash or card and it stays saved. If a payment fell on another day, drag it on the calendar or tap “One day earlier / later”, for that month or from then on. “More options” is now a short list.' },
        benefits: { es: ['Al confirmar ya viene puesto cómo llegó', 'Tu calendario queda con el día real', 'Ves de un vistazo lo especial de cada pago'], en: ['When confirming, how it arrived is already set', 'Your calendar keeps the real day', 'See the special settings of each payment at a glance'] } },
    { key: 'app2-llenar-rapido-o-normal-2026-12-29', authorizedAt: '2026-12-30T05:19:26Z', liveAt: '2026-12-30T05:37:00Z', scopes: ['app2'],
        title: { es: 'Umbral: anota rápido, como en el banco', en: 'Umbral: add it quickly, like at your bank' },
        what: { es: 'Al anotar un ingreso o un gasto del plan puedes escoger «Rápido» (cada dato en un renglón y un resumen antes de guardar) o «Normal» (paso por paso). Al guardar ves tu mes con lo nuevo resaltado. Además, en el iPhone el encabezado ya no tiembla al deslizar con el teclado abierto.', en: 'When you add a planned income or expense you can choose “Quick” (each detail on one line and a summary before saving) or “Regular” (step by step). After saving you see your month with the new entry highlighted. Also, on iPhone the header no longer shakes when you swipe with the keyboard open.' },
        benefits: { es: ['Llenas como te acomode', 'Revisas antes de guardar', 'Ves enseguida cómo queda tu mes'], en: ['Fill it in your own way', 'Check before saving', 'See right away how your month looks'] } },
    { key: 'app2-selector-mes-plan-2026-12-29', authorizedAt: '2026-12-30T05:41:24Z', liveAt: '2026-12-30T05:42:50Z', scopes: ['app2'],
        title: { es: 'Umbral: el mes de tu plan, más limpio', en: 'Umbral: a cleaner month picker in your plan' },
        what: { es: 'El selector del mes en la proyección ahora va centrado, más pequeño y con la misma letra que el resto de la pantalla. Al tocarlo se abre la lista de meses, igual que antes.', en: 'The month picker in your plan is now centered, smaller and in the same type as the rest of the screen. Tapping it opens the list of months, as before.' },
        benefits: { es: ['La pantalla se ve más ordenada', 'Tus cantidades resaltan más'], en: ['A tidier screen', 'Your amounts stand out more'] } },
    { key: 'app2-reparto-sin-clases-ingreso-2026-12-29', authorizedAt: '2026-12-30T05:53:44Z', liveAt: '2026-12-30T05:56:00Z', scopes: ['app2'],
        title: { es: 'Umbral: «Reparto» más claro', en: 'Umbral: a clearer “Split” step' },
        what: { es: 'Quitamos de «Reparto» la lista «Clases de ingreso», que repetía lo que ya escoges en «Concepto» y confundía. La app sigue clasificando tus ingresos sola y no se pierde nada de lo anotado.', en: 'We removed the “Income types” list from the split step: it repeated what you already choose as concept and was confusing. The app still classifies your income by itself and nothing you added is lost.' },
        benefits: { es: ['Solo ves lo que sí repartes', 'Menos cosas que entender'], en: ['You only see what you actually split', 'Fewer things to figure out'] } },
    { key: 'app2-finanzas-candado-proyeccion-2026-12-30', authorizedAt: '2026-12-30T06:23:24Z', liveAt: '2026-12-30T06:25:55Z', scopes: ['app2'],
      title: { es: 'Finanzas personales empieza por tu proyección', en: 'Personal finances starts with your plan' },
      what: { es: 'Mientras tu proyección no esté completa, el resto de Finanzas se ve con candado. Anota tus ingresos y tus egresos y toca «Mi proyección ya está completa». Los pasos ahora se llaman «Ingresos» y «Egresos».', en: 'Until your plan is complete, the rest of Finances shows a padlock. Add your income and expenses and tap «My plan is complete». The steps are now called «Income» and «Expenses».' },
      benefits: { es: ['Tus cuentas salen con la información completa', 'Sabes en todo momento qué te falta'], en: ['Your numbers are worked out with complete information', 'You always know what is still missing'] } },
    { key: 'app2-reparto-para-deslizar-2026-12-30', authorizedAt: '2026-12-30T06:52:47Z', liveAt: '2026-12-30T06:54:23Z', scopes: ['app2'],
      title: { es: '«Reparto» ahora se llena deslizando', en: 'Fill in your split by sliding' },
      what: { es: 'En Finanzas personales, cada parte del reparto es un renglón con su barra: deslízalo, usa − ＋ o escribe el número. Arriba ves al momento cuánto falta o cuánto te pasaste.', en: 'In Personal finances, each part of your split is a row with its own bar: slide it, use − ＋ or type the number. At the top you see right away how much is left or over.' },
      benefits: { es: ['Si te gusta lo sugerido, es un solo toque', 'Ves las partes juntas y comparas de un vistazo'], en: ['If you like the suggestion, it takes a single tap', 'You see the parts together and compare at a glance'] } },
    { key: 'app2-proyeccion-paso-a-paso-2026-12-30', authorizedAt: '2026-12-30T06:52:47Z', liveAt: '2026-12-30T07:12:22Z', scopes: ['app2'],
      title: { es: 'Anotar un ingreso o un gasto, paso a paso', en: 'Add income or an expense step by step' },
      what: { es: 'En Finanzas personales, al agregar un ingreso o un gasto a tu proyección ahora se pregunta un apartado a la vez, de arriba hacia abajo. Lo que ya contestaste se queda a la vista y lo cambias cuando quieras. Nada viene marcado.', en: 'In Personal finances, adding income or an expense to your plan now asks one thing at a time, from top to bottom. What you already answered stays in view and you can change it at any time. Nothing comes pre-selected.' },
      benefits: { es: ['Solo queda lo que tú elegiste', 'Antes de guardar ya estás viendo todo junto'], en: ['Only what you chose is saved', 'Before saving you already see everything together'] } },
    { key: 'app2-egresos-como-ingresos-2026-12-30', authorizedAt: '2026-12-30T07:42:09Z', liveAt: '2026-12-30T08:23:00Z', scopes: ['app2'],
        title: { es: 'Umbral: tus gastos se llenan igual que tus ingresos', en: 'Umbral: expenses are filled in just like income' },
        what: { es: 'En Finanzas personales, «3 Egresos» empieza con una sola pregunta y va paso a paso: en qué, qué tipo (fijo, variable, parcial, eventual o único), hasta cuándo si termina, cuánto, con qué pagas, cada cuánto y qué día. Cada renglón trae «Editar». El mismo orden quedó en «1 Ingresos».', en: 'In Personal finances, “3 Expenses” starts with one question and goes step by step: what for, what kind (fixed, variable, partial, occasional or one time), until when if it ends, how much, how you pay, how often and which day. Every line has “Edit”. “1 Income” follows the same order.' },
        benefits: { es: ['Puedes anotar pagos cada 2, 3 o 6 meses y cada año, con la idea de cuánto apartar al mes.', 'Lo que termina (una tanda, el carro) dice cuántos pagos faltan y deja de contar solo.', 'Si cambia un monto eliges si es solo una vez o de ahí en adelante; los meses de antes no se mueven.'], en: ['You can note payments every 2, 3 or 6 months and yearly, with how much to set aside each month.', 'What ends (a savings circle, the car) shows how many payments are left and stops counting by itself.', 'When an amount changes you choose just once or from then on; past months stay as they were.'] } },
    { key: 'app2-mi-mes-junto-2026-12-30', authorizedAt: '2026-12-30T09:12:11Z', liveAt: '2026-12-30T09:18:00Z', scopes: ['app2'],
        title: { es: 'Umbral: tu mes completo, en calendario, gráfico y lista', en: 'Umbral: your whole month as calendar, chart and list' },
        what: { es: 'En Finanzas personales, «Mi mes» muestra juntos lo que entra y lo que sale, en calendario o en gráfico. Sus registros se ven en lista o en tarjetas, se contraen y se filtran, y el botón «Editar registros» pregunta si quieres agregar o editar. Además, «¿En qué mes termina?» ahora es un calendario y cada gasto dice su clasificación.', en: 'In Personal finances, “My month” shows what comes in and what goes out together, as a calendar or a chart. Records show as a list or as cards, collapse and filter, and “Edit records” asks whether you want to add or edit. Also, “Which month does it end?” is now a calendar and every expense shows its class.' },
        benefits: { es: ['Ves de un vistazo qué días entra y qué días sale dinero, y cuánto.', 'Encuentras un pago por tipo, estado, forma de pago, clasificación o escribiendo su nombre.', 'Agregas o editas sin bajar hasta el final de la pantalla.'], en: ['See at a glance which days money comes in or goes out, and how much.', 'Find a payment by type, status, how you pay, class or by typing its name.', 'Add or edit without scrolling to the bottom.'] } },
    { key: 'app2-pantalla-producto-2026-12-30', authorizedAt: '2026-12-30T19:18:30Z', liveAt: '2026-12-30T19:21:00Z', scopes: ['web', 'app2'],
        title: { es: 'Umbral: los productos de tus aliados, con foto y en su propia pantalla', en: 'Umbral: your allies’ products, with a photo and their own screen' },
        what: { es: 'En Compras, al tocar el producto de un aliado ves su foto en grande, el precio, cómo se recibe y su descripción; escoges cuántos y lo agregas al carrito. El negocio pone la foto y la descripción en la «Tienda» de su Web.', en: 'In Purchases, tapping an ally’s product shows a large photo, the price, how you can get it and its description; you pick how many and add it to the cart. The business adds the photo and description in the “Store” screen on the web.' },
        benefits: { es: ['Ves lo que vas a pedir antes de pedirlo.', 'El negocio enseña cada producto con su foto y con sus palabras.'], en: ['You see what you are ordering before you order it.', 'The business shows each product with its own photo and words.'] } },
    { key: 'app2-mi-mes-cuenta-2026-12-30', authorizedAt: '2026-12-30T20:54:39Z', liveAt: '2026-12-30T20:57:00Z', scopes: ['app2'],
        title: { es: 'Finanzas: «Mi mes» dice con cuánto inicias y con cuánto cierras', en: 'Finances: “My month” shows what you start and end with' },
        what: { es: 'En Umbral, al abrir «Mi mes» ves tu plan como una cuenta: con cuánto inicias, los ingresos proyectados, los egresos proyectados y, si todo sale según tu plan, con cuánto cierras. Arriba, «Mi mes» va aparte de Ingresos, Reparto y Egresos.', en: 'In Umbral, “My month” now reads as a simple sum: what you start with, projected income, projected expenses and, if everything goes to plan, what you end with. At the top, “My month” sits apart from Income, Split and Expenses.' },
        benefits: { es: ['Entiendes tu mes leyendo de arriba hacia abajo.', 'Ya no parece que te falte terminar de llenar.', 'Si anotaste tu dinero a medio mes, no se cuenta dos veces.'], en: ['You read your month from top to bottom.', 'It no longer looks as if you still have something to fill in.', 'If you noted your money mid-month, it is not counted twice.'] } },
    { key: 'app2-analisis-comparar-2026-12-30', authorizedAt: '2026-12-30T20:54:39Z', liveAt: '2026-12-30T21:15:58Z', scopes: ['app2'],
        title: { es: 'Análisis: compara tu mes con otro', en: 'Analysis: compare your month with another' },
        what: { es: 'En Finanzas personales, el resumen ya se ve por semana, catorcena, quincena, mes o año, y en la gráfica puedes poner encima otro mes para compararlo.',
            en: 'In Personal finances, the summary now works by week, 14 days, half month, month or year, and you can lay another month over the chart to compare.' },
        benefits: { es: ['Compara contra el mes que elijas, el que más te sobró, el que más gastaste, tu promedio o tu plan', 'Toca la gráfica y ve cuánto había cada día', 'En «Año» ves con cuánto cerró cada mes'],
            en: ['Compare with any month, the one you kept the most, the one you spent the most, your average or your plan', 'Tap the chart to see what you had each day', 'In “Year” you see how each month closed'] } },
    { key: 'app2-mi-mes-tres-vistas-2026-12-30', authorizedAt: '2026-12-30T21:29:24Z', liveAt: '2026-12-30T21:41:14Z', scopes: ['app2'],
        title: { es: 'Mi mes: escoge cómo verlo', en: 'My month: pick how to see it' },
        what: { es: 'En Finanzas personales, «Mi mes» se puede ver como Resultado, Escalera o Barra, y el mes quedó en el mismo renglón que «validado».',
            en: 'In Personal finances, “My month” can be seen as Result, Steps or Bar, and the month now shares one line with “validated”.' },
        benefits: { es: ['Escoge la vista que entiendas más rápido y la app la recuerda', 'La escalera enseña cómo sube y baja tu dinero', 'Menos espacio perdido arriba'],
            en: ['Pick the view you read fastest and the app remembers it', 'Steps show how your money goes up and down', 'Less wasted space at the top'] } },
    { key: 'app2-egresos-te-sobran-2026-12-30', authorizedAt: '2026-12-30T23:09:59Z', liveAt: '2026-12-30T23:11:32Z', scopes: ['app2'],
      title: { es: 'Egresos: más claro lo que te sobra', en: 'Expenses: what you have left, clearer' },
      what: { es: 'En Proyección › Egresos el renglón ahora dice «De tus ingresos de [mes] te sobran» o «A tus ingresos de [mes] les faltan», con la cantidad.', en: 'In Plan › Expenses the line now says how much you have left from that month’s income, or how much is missing.' },
      benefits: { es: ['Se entiende de qué mes es el dinero.', 'No se confunde con lo que tienes hoy.'], en: ['You can tell which month’s money it is.', 'It is not mistaken for what you have today.'] } },
    { key: 'app2-elegir-mes-2026-12-30', authorizedAt: '2026-12-30T23:09:59Z', liveAt: '2026-12-30T23:19:01Z', scopes: ['app2'],
      title: { es: 'Cambiar de mes, ahora con botones grandes', en: 'Switching month, now with big buttons' },
      what: { es: 'Al tocar el mes en tu Proyección se abre una hoja con el año arriba y los doce meses para escoger.', en: 'Tapping the month in your Plan opens a sheet with the year on top and all twelve months to choose from.' },
      benefits: { es: ['Escoges el mes de un toque.', '«Hoy» te marca en qué mes estás.'], en: ['Pick a month with one tap.', '“Today” shows you the current month.'] } },
    { key: 'app2-acostado-tableta-2026-12-30', authorizedAt: '2026-12-30T23:09:59Z', liveAt: '2026-12-30T23:37:13Z', scopes: ['app2'],
      title: { es: 'Voltea tu celular o usa tableta', en: 'Turn your phone, or use a tablet' },
      what: { es: 'Con el celular acostado o en tableta, la pantalla se acomoda: la barra pasa al lado y en «Mi mes» ves tu resultado junto al calendario.', en: 'With your phone sideways or on a tablet the screen rearranges: the bar moves to the side and “My month” shows your result next to the calendar.' },
      benefits: { es: ['Ves más de un vistazo.', 'Los gráficos ya no se estiran.'], en: ['See more at a glance.', 'Charts are no longer stretched.'] } },
    { key: 'app2-ingreso-grafico-2026-12-31', authorizedAt: '2026-12-31T06:55:00Z', liveAt: '2026-12-31T07:24:54Z', scopes: ['app2'],
      title: { es: 'Ingreso: lo que te ha entrado contra lo que esperabas', en: 'Income: what has come in against what you expected' },
      what: { es: 'En Anotar › Ingreso ves un gráfico de lo recibido contra lo proyectado, lo que falta por llegar y lo que ya llegó. Con «Agregar ingreso» se anota en una hoja que avanza de arriba hacia abajo.', en: 'Record › Income now shows a chart of what you received against what you projected, what is still due and what already arrived. “Add income” opens a sheet that moves from top to bottom.' },
      benefits: { es: ['Sabes cuánto te falta por llegar.', 'Con «Ya llegó» anotas lo proyectado sin volver a escribirlo.'], en: ['You know how much is still due.', '“It arrived” records what you projected without typing it again.'] } },
    { key: 'app2-editar-proyeccion-tarjeta-2026-12-31', authorizedAt: '2026-12-31T06:55:00Z', liveAt: '2026-12-31T07:24:54Z', scopes: ['app2'],
      title: { es: 'Editar un ingreso o egreso, ahora como tarjeta', en: 'Editing an income or expense, now as a card' },
      what: { es: 'Al editar en tu Proyección ves una tarjeta con el nombre, la cantidad y cada dato en su casilla. Tocas solo el que quieres cambiar.', en: 'Editing in your Plan shows a card with the name, the amount and each detail in its own box. Tap only the one you want to change.' },
      benefits: { es: ['Se ve todo de un vistazo, con los próximos pagos.', '«Guardar cambios» queda siempre abajo.'], en: ['See everything at a glance, with the coming payments.', '“Save changes” is always at the bottom.'] } },
    { key: 'app2-registro-rapido-proyeccion-2026-12-31', authorizedAt: '2026-12-31T20:22:47Z', liveAt: '2026-12-31T20:24:20Z', scopes: ['app2'],
        title: { es: 'Registro rápido: reconoce lo que ya proyectaste', en: 'Quick record: it knows what you already planned' },
        what: { es: 'Al anotar desde Inicio te pregunta «¿Es de tu proyección?» y muestra tus pendientes. Tocas uno y se llena solo.', en: 'When you record from Home it asks “Is it from your plan?” and shows what is pending. Tap one and it fills in.' },
        benefits: { es: ['Ya no queda doble: uno proyectado y otro anotado.', 'Si escribes el mismo monto sin elegirlo, te pregunta una vez.'], en: ['No more doubles: one planned and one recorded.', 'If you type the same amount without picking it, it asks once.'] } },
    { key: 'app2-anotar-gasto-2027-01-01', authorizedAt: '2027-01-01T01:13:31Z', liveAt: '2027-01-01T01:15:12Z', scopes: ['app2'],
        title: { es: 'Anotar › Gasto: nuevo, contra lo que proyectaste', en: 'Record › Expense: new, against your plan' },
        what: { es: 'Gasto ahora muestra cuánto llevas contra lo proyectado, lo que falta por pagar con su botón «Ya pagué» y lo ya pagado. Al agregar te pregunta en qué, cuál, cuánto y con qué.', en: 'Expense now shows what you have spent against your plan, what is still to pay with its “I paid it” button, and what is already paid. Adding asks what for, which one, how much and how you paid.' },
        benefits: { es: ['Sabes antes de que termine el mes si vas a gastar de más.', 'Un toque en «Ya pagué» y no queda doble.', 'Nada viene marcado: tú eliges cada paso y lo puedes cambiar.'], en: ['You know before the month ends if you will overspend.', 'One tap on “I paid it” and nothing is doubled.', 'Nothing comes preselected: you choose each step and can change it.'] } },
    { key: 'app2-mi-super-2027-01-01', authorizedAt: '2027-01-02T02:14:45Z', liveAt: '2027-01-02T02:39:23Z', scopes: ['app2'],
        title: { es: 'Compras › Mi súper: del menú a la caja', en: 'Shopping › My groceries: from menu to checkout' },
        what: { es: 'Contestas cuatro preguntas y te arma el menú de la semana y la lista. En la tienda palomeas, anotas precios y ves cuánto te queda; al terminar queda en Gasto.', en: 'Answer four questions and get your week’s menu and list. In the store you check off, note prices and see what is left; when you finish it goes to Expenses.' },
        benefits: { es: ['Mientras palomeas ves si te alcanza.', 'Compara dos presentaciones por kilo o litro.', 'Un solo gasto: no lo anotas dos veces.'], en: ['See if it fits while you check off.', 'Compare two sizes per kilo or liter.', 'One expense only: no double entry.'] } },
    { key: 'web-ticket-casilla-2027-01-01', authorizedAt: '2027-01-02T04:21:09Z', liveAt: '2027-01-02T04:24:33Z', scopes: ['web'],
        title: { es: 'Factura de ticket: casilla más clara', en: 'Receipt invoice: clearer checkbox' },
        what: { es: 'En la página para pedir la factura de un ticket, la casilla de aceptación ya no muestra una nota interna pendiente.', en: 'On the page to request a receipt’s invoice, the consent checkbox no longer shows an internal pending note.' },
        benefits: { es: ['Tus clientes leen solo lo que van a aceptar.'], en: ['Your customers read only what they are accepting.'] } },
];

module.exports = function createEndUpdatesDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS system_updates (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            seed_key        TEXT NOT NULL DEFAULT '',
            status          TEXT NOT NULL DEFAULT 'pending',
            title_es        TEXT NOT NULL,
            title_en        TEXT NOT NULL DEFAULT '',
            what_es         TEXT NOT NULL DEFAULT '',
            what_en         TEXT NOT NULL DEFAULT '',
            benefits_es     TEXT NOT NULL DEFAULT '',
            benefits_en     TEXT NOT NULL DEFAULT '',
            scopes          TEXT NOT NULL DEFAULT '',
            authorized_by   TEXT NOT NULL DEFAULT '',
            authorized_at   TEXT NOT NULL DEFAULT '',
            live_at         TEXT NOT NULL DEFAULT '',
            reverted_at     TEXT NOT NULL DEFAULT '',
            visible_users   INTEGER NOT NULL DEFAULT 0,
            visible_clients INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            created_by      TEXT NOT NULL DEFAULT '',
            updated_at      TEXT NOT NULL,
            updated_by      TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_system_updates_state ON system_updates (status, live_at);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_system_updates_seed ON system_updates (seed_key) WHERE seed_key <> '';
    `);

    const rowOf = (r) => (r ? {
        id: r.id, status: r.status,
        titles: { es: r.title_es, en: r.title_en },
        what: { es: r.what_es, en: r.what_en },
        benefits: { es: splitLines(r.benefits_es), en: splitLines(r.benefits_en) },
        scopes: scopesOf(r.scopes),
        authorizedBy: r.authorized_by, authorizedAt: r.authorized_at, liveAt: r.live_at, revertedAt: r.reverted_at,
        visibleUsers: !!r.visible_users, visibleClients: !!r.visible_clients,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
    } : null);
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM system_updates WHERE id = ?').get(id));
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM system_updates').get().n;

    // Lo que SGN manda al crear o editar: valida cada campo y devuelve { value } o { error: CÓDIGO }
    function readInput(body) {
        const b = obj(body);
        const titles = obj(b.titles); const what = obj(b.what); const benefits = obj(b.benefits);
        const titleEs = clean(titles.es, TITLE_MAX);
        const titleEn = clean(titles.en, TITLE_MAX);
        if (!titleEs) return { error: 'TITLE' };
        if (titleEn === null) return { error: 'TITLE_EN' };
        const whatEs = clean(what.es, WHAT_MAX);
        const whatEn = clean(what.en, WHAT_MAX);
        if (!whatEs) return { error: 'WHAT' };
        if (whatEn === null) return { error: 'WHAT_EN' };
        const benEs = cleanLines(benefits.es);
        const benEn = cleanLines(benefits.en);
        if (benEs === null) return { error: 'BENEFITS' };
        if (benEn === null) return { error: 'BENEFITS_EN' };
        const scopesIn = Array.isArray(b.scopes) ? b.scopes : null;
        if (!scopesIn || scopesIn.some((s) => !SCOPES.includes(s))) return { error: 'SCOPES' };
        const scopes = SCOPES.filter((s) => scopesIn.includes(s));
        if (!scopes.length) return { error: 'SCOPES' };
        const by = b.authorizedBy === undefined ? undefined : clean(b.authorizedBy, NAME_MAX);
        if (by === null) return { error: 'BY' };
        const authorizedAt = b.authorizedAt === undefined ? undefined : readInstant(b.authorizedAt);
        const liveAt = b.liveAt === undefined ? undefined : readInstant(b.liveAt);
        if (authorizedAt === null || liveAt === null) return { error: 'DATE' };
        return {
            value: {
                titles: { es: titleEs, en: titleEn }, what: { es: whatEs, en: whatEn }, benefits: { es: benEs, en: benEn }, scopes,
                authorizedBy: by, authorizedAt, liveAt,
            },
        };
    }
    // Las fechas de autorización no van al futuro y «en producción» no puede ser antes de «autorizada»
    function checkDates(authorizedAt, liveAt, now) {
        const limit = now + FUTURE_SLACK_MS;
        if (authorizedAt && Date.parse(authorizedAt) > limit) return 'FUTURE';
        if (liveAt && Date.parse(liveAt) > limit) return 'FUTURE';
        if (authorizedAt && liveAt && Date.parse(liveAt) < Date.parse(authorizedAt)) return 'ORDER';
        return '';
    }

    function create(value, by, now = Date.now()) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        const at = isoNow(now);
        const info = db.prepare(`INSERT INTO system_updates (status, title_es, title_en, what_es, what_en, benefits_es, benefits_en, scopes, created_at, created_by, updated_at, updated_by)
            VALUES ('pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(value.titles.es, value.titles.en, value.what.es, value.what.en, value.benefits.es.join('\n'), value.benefits.en.join('\n'), value.scopes.join(','), at, by, at, by);
        return { row: getRow(Number(info.lastInsertRowid)) };
    }
    // Cambia los textos, el «dónde» y quién la ve; la autorización (quién, cuándo, en producción) solo se corrige cuando ya no está «Por autorizar»
    function update(id, value, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const authorizedBy = before.status === 'pending' || value.authorizedBy === undefined ? before.authorizedBy : value.authorizedBy;
        const authorizedAt = before.status === 'pending' || value.authorizedAt === undefined ? before.authorizedAt : value.authorizedAt;
        const liveAt = before.status === 'pending' || value.liveAt === undefined ? before.liveAt : value.liveAt;
        if (before.status !== 'pending') {
            if (!authorizedAt) return { error: 'DATE' };
            if (before.status === 'live' && !liveAt) return { error: 'DATE' };
            const bad = checkDates(authorizedAt, liveAt, now);
            if (bad) return { error: bad };
        }
        if (before.status === 'live' && !value.benefits.es.length) return { error: 'NEED_BENEFITS' };
        db.prepare(`UPDATE system_updates SET title_es = ?, title_en = ?, what_es = ?, what_en = ?, benefits_es = ?, benefits_en = ?, scopes = ?, authorized_by = ?, authorized_at = ?, live_at = ?,
            updated_at = ?, updated_by = ? WHERE id = ?`)
            .run(value.titles.es, value.titles.en, value.what.es, value.what.en, value.benefits.es.join('\n'), value.benefits.en.join('\n'), value.scopes.join(','), authorizedBy, authorizedAt, liveAt,
                isoNow(now), by, id);
        return { before, row: getRow(id) };
    }
    // Quién la ve (las personas de la App 2 y, más adelante, los administradores de los clientes): lo decide quien autoriza; las dos casillas son opcionales y cada una debe ser sí o no
    function setVisibility(id, extra, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const e = obj(extra);
        if ((e.visibleUsers !== undefined && typeof e.visibleUsers !== 'boolean') || (e.visibleClients !== undefined && typeof e.visibleClients !== 'boolean')) return { error: 'SCOPES' };
        if (e.visibleUsers === undefined && e.visibleClients === undefined) return { error: 'SCOPES' };
        const users = e.visibleUsers === undefined ? before.visibleUsers : e.visibleUsers;
        const clients = e.visibleClients === undefined ? before.visibleClients : e.visibleClients;
        db.prepare('UPDATE system_updates SET visible_users = ?, visible_clients = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(users ? 1 : 0, clients ? 1 : 0, isoNow(now), by, id);
        return { before, row: getRow(id) };
    }
    // Los pasos del estado: pending → live («En producción», con quién y cuándo se autorizó) · live → reverted · reverted → live (se vuelve a poner)
    function setStatus(id, status, extra, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!STATUSES.includes(status) || status === 'pending') return { error: 'STATUS' };
        const e = obj(extra);
        if (status === 'live') {
            if (before.status === 'live') return { error: 'STATUS' };
            if (!before.benefits.es.length) return { error: 'NEED_BENEFITS' };
            const nameIn = e.authorizedBy === undefined ? undefined : clean(e.authorizedBy, NAME_MAX);
            const authIn = e.authorizedAt === undefined ? undefined : readInstant(e.authorizedAt);
            const liveIn = e.liveAt === undefined ? undefined : readInstant(e.liveAt);
            if (nameIn === null) return { error: 'BY' };
            if (authIn === null || liveIn === null) return { error: 'DATE' };
            const authorizedBy = nameIn || before.authorizedBy || DEFAULT_AUTHORIZER;
            const authorizedAt = authIn || before.authorizedAt || isoNow(now);
            const liveAt = liveIn || isoNow(now);
            const bad = checkDates(authorizedAt, liveAt, now);
            if (bad) return { error: bad };
            if ((e.visibleUsers !== undefined && typeof e.visibleUsers !== 'boolean') || (e.visibleClients !== undefined && typeof e.visibleClients !== 'boolean')) return { error: 'SCOPES' };
            const users = e.visibleUsers === undefined ? before.visibleUsers : e.visibleUsers;
            const clients = e.visibleClients === undefined ? before.visibleClients : e.visibleClients;
            db.prepare("UPDATE system_updates SET status = 'live', authorized_by = ?, authorized_at = ?, live_at = ?, reverted_at = '', visible_users = ?, visible_clients = ?, updated_at = ?, updated_by = ? WHERE id = ?")
                .run(authorizedBy, authorizedAt, liveAt, users ? 1 : 0, clients ? 1 : 0, isoNow(now), by, id);
        } else {
            if (before.status !== 'live') return { error: 'STATUS' };
            db.prepare("UPDATE system_updates SET status = 'reverted', reverted_at = ?, updated_at = ?, updated_by = ? WHERE id = ?").run(isoNow(now), isoNow(now), by, id);
        }
        return { before, row: getRow(id) };
    }

    // La lista de SGN: primero lo que ya se autorizó (lo más reciente arriba) y al final lo que está «Por autorizar»
    function adminList() {
        const rows = db.prepare("SELECT * FROM system_updates ORDER BY (authorized_at = '') ASC, authorized_at DESC, id DESC").all().map(rowOf);
        const counts = {
            total: rows.length,
            pending: rows.filter((r) => r.status === 'pending').length,
            live: rows.filter((r) => r.status === 'live').length,
            reverted: rows.filter((r) => r.status === 'reverted').length,
            users: rows.filter((r) => r.status === 'live' && r.visibleUsers).length,
        };
        return { rows, counts, limits: { titleMax: TITLE_MAX, whatMax: WHAT_MAX, benefitMax: BENEFIT_MAX, benefitsMax: BENEFITS_MAX, nameMax: NAME_MAX, rowsMax: ROWS_MAX }, defaultAuthorizer: DEFAULT_AUTHORIZER };
    }
    // Lo que lee la PERSONA de la App 2: solo lo «En producción» que SGN marcó para ellas, la más nueva primero, en el idioma de la pantalla (el inglés vacío cae al español)
    function publicList(lang, all) {
        const l = langOf(lang);
        const pick = (pair) => (l === 'en' && pair.en ? pair.en : pair.es);
        // `all` (pantalla «Actualizaciones»): a las 50 más nuevas de siempre se suman las antiguas DE ESTA APP, para poder buscarlas; la campana y Actividad siguen con las 50
        const rows = db.prepare("SELECT * FROM system_updates WHERE status = 'live' AND visible_users = 1 ORDER BY live_at DESC, id DESC LIMIT ?").all(all ? ROWS_MAX : PUBLIC_MAX).map(rowOf)
            .filter((r, i) => i < PUBLIC_MAX || r.scopes.includes('app2'));
        const updates = rows.map((r) => ({
            id: r.id, at: r.liveAt || r.authorizedAt, title: pick(r.titles), what: pick(r.what),
            benefits: l === 'en' && r.benefits.en.length ? r.benefits.en : r.benefits.es,
        }));
        return { updates, latest: updates.length ? updates[0].at : '' };
    }

    // La siembra: INSERT OR IGNORE por seed_key; si SGN corrigió una entrada sembrada, no se vuelve a pisar
    function seed() {
        const now = isoNow();
        // Una entrada sembrada nace «En producción» ya: su fecha nunca puede ser futura (si lo es, sale con la fecha de hoy y la lista la enseñaría con un día que todavía no llega)
        const seedAt = (iso) => (iso > now ? now : iso);
        const ins = db.prepare(`INSERT OR IGNORE INTO system_updates (seed_key, status, title_es, title_en, what_es, what_en, benefits_es, benefits_en, scopes, authorized_by, authorized_at, live_at, visible_users, visible_clients, created_at, created_by, updated_at, updated_by)
            VALUES (?, 'live', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?)`);
        db.transaction(() => {
            for (const s of SEEDS) {
                ins.run(s.key, s.title.es, s.title.en, s.what.es, s.what.en, s.benefits.es.join('\n'), s.benefits.en.join('\n'), s.scopes.join(','), DEFAULT_AUTHORIZER, seedAt(s.authorizedAt), seedAt(s.liveAt), now, 'sistema', now, 'sistema');
            }
            // Corrección única (2026-12-23): el botón «Abrir Checador» abre la hoja rápida, no entra directo
            const hoja = SEEDS.find((s) => s.key === 'umbral-checador-hoja-rapida-2026-12-23');
            if (hoja) db.prepare("UPDATE system_updates SET benefits_es = ?, benefits_en = ? WHERE seed_key = ? AND updated_by = 'sistema'").run(hoja.benefits.es.join('\n'), hoja.benefits.en.join('\n'), hoja.key);
            // Corrección única de las que YA estaban sembradas con una fecha futura (sin que SGN las haya tocado: updated_by sigue en «sistema»): quedan con el momento en que de verdad entraron
            db.prepare("UPDATE system_updates SET live_at = created_at, authorized_at = CASE WHEN authorized_at > created_at THEN created_at ELSE authorized_at END WHERE status = 'live' AND updated_by = 'sistema' AND seed_key <> '' AND live_at > ?").run(now);
        })();
    }
    seed();

    return { readInput, create, update, setStatus, setVisibility, get: getRow, adminList, publicList, constants: { SCOPES, STATUSES, DEFAULT_AUTHORIZER }, SEEDS };
};
module.exports.SCOPES = SCOPES;
module.exports.STATUSES = STATUSES;
