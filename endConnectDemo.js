'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA en la DEMO de Umbral (Daniel, 2026-12-21): una persona demo (endDemo.js) ve Conecta con UN negocio de mentiras, «Clínica Sonrisa Norte», una conversación y dos comunicados (uno todavía sin «Enterado»).
//
//   · Todo es INVENTADO y vive SOLO en la memoria del servidor: no se crea ningún negocio, cliente, vínculo ni mensaje en la base (la demo no toca negocios de verdad ni aparece en ningún total). Lo único que se recuerda por demo es qué comunicados ya dio «Enterado»
//     y si abrió la conversación; si el servidor se reinicia, la demo vuelve a verse como al empezar (la demo dura 24 h y es de mentiras).
//   · La demo SOLO puede dar «Enterado» (endDemoRules.js); escribir mensajes o cambiar el aviso del celular le contesta DEMO_LIMIT, como el resto de lo que mandaría algo fuera de su cuenta.
//   · Los ids de esta demo (negocio 990000001, comunicados 1 y 2) solo existen para una persona DEMO: ninguna ruta los confunde con datos reales.
// ---------------------------------------------------------------------------
const DEMO_CLIENT_ID = 990000001;
const DEMO_SPACE_ID = 990000002; // el espacio de mentiras (lote 2): «Familia Pérez», con tres personas inventadas y una tarjeta de evento
const MAX_STATES = 400; // demos vivas con algo recordado (tope de memoria)

const TXT = {
    es: {
        name: 'Clínica Sonrisa Norte', shortName: 'Sonrisa Norte', giro: { es: 'Clínica dental', en: 'Dental clinic' }, by: 'Lorena',
        m1: '¿Tienen estacionamiento?', m2: 'Sí, atrás del edificio. La entrada es por la calle Puerto.', m3: 'Te esperamos mañana a las 10:30 para tu limpieza.',
        a1t: 'Horario especial del sábado', a1: 'Este sábado la clínica cierra a las 2:00 p. m. El lunes abrimos con horario normal.\n\nSi tienes una cita ese día, escríbenos en tu chat para cambiarla.',
        a2t: 'Cerrado por mantenimiento', a2: 'Hicimos mejoras en la sala de espera. Ya está abierta de nuevo con horario normal.',
        spName: 'Familia Pérez (ejemplo)', s1: '¿Quién lleva el postre?', s2: 'Yo llevo el flan.', s3: 'Yo llevo las sillas y el hielo.', s4: 'Les llevo ponche.', s5: 'Ya agregué la cena a mi Calendario.', evTitle: 'Cena de Navidad',
        ana: 'Ana', luis: 'Luis', rosa: 'Tía Rosa',
    },
    en: {
        name: 'Clínica Sonrisa Norte', shortName: 'Sonrisa Norte', giro: { es: 'Clínica dental', en: 'Dental clinic' }, by: 'Lorena',
        m1: 'Do you have parking?', m2: 'Yes, behind the building. The entrance is on Puerto street.', m3: 'We are waiting for you tomorrow at 10:30 for your cleaning.',
        a1t: 'Special Saturday hours', a1: 'This Saturday the clinic closes at 2:00 p.m. On Monday we open with our normal hours.\n\nIf you have an appointment that day, write to us in your chat to change it.',
        a2t: 'Closed for maintenance', a2: 'We improved the waiting room. It is open again with normal hours.',
        spName: 'Pérez family (example)', s1: 'Who brings dessert?', s2: 'I bring the flan.', s3: 'I bring the chairs and the ice.', s4: 'I bring punch.', s5: 'I added the dinner to my Calendar.', evTitle: 'Christmas dinner',
        ana: 'Ana', luis: 'Luis', rosa: 'Aunt Rosa',
    },
};
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const clip = (s, n) => { const a = Array.from(String(s).replace(/\s+/g, ' ').trim()); return a.length > n ? `${a.slice(0, n - 1).join('')}…` : a.join(''); };

module.exports = function createConnectDemo() {
    const states = new Map(); // personId → { enterado: Set<id>, opened: bool }
    const stateOf = (personId) => {
        const id = Number(personId) || 0;
        if (!states.has(id)) { if (states.size >= MAX_STATES) states.clear(); states.set(id, { enterado: new Set([2]), at1: '', opened: false }); } // el comunicado 2 ya viene con su «Enterado»
        return states.get(id);
    };
    const tx = (lang) => TXT[lang === 'en' ? 'en' : 'es'];
    const isDemoClient = (clientId) => Number(clientId) === DEMO_CLIENT_ID;

    const business = (lang) => { const x = tx(lang); return { clientId: DEMO_CLIENT_ID, name: x.name, shortName: x.shortName, giro: 'demo', giroLabel: x.giro, primary: '#0F8A7A', ink: '#ffffff', logoUrl: '' }; };
    // Los comunicados: el 1 es de hoy y espera su «Enterado»; el 2 es de hace unos días y ya lo tiene
    const annRows = (lang, personId, now = Date.now()) => {
        const x = tx(lang); const st = stateOf(personId);
        return [
            { id: 1, clientId: DEMO_CLIENT_ID, title: x.a1t, text: x.a1, at: iso(now - 95 * 60000), enteradoAt: st.enterado.has(1) ? (st.at1 || iso(now)) : '' },
            { id: 2, clientId: DEMO_CLIENT_ID, title: x.a2t, text: x.a2, at: iso(now - 9 * 86400000), enteradoAt: iso(now - 9 * 86400000 + 3600000) },
        ];
    };
    const annBody = (a, lang, full) => ({ id: a.id, clientId: a.clientId, business: business(lang), title: a.title, ...(full ? { text: a.text } : { preview: clip(a.text, 100) }), at: a.at, enterado: !!a.enteradoAt, enteradoAt: a.enteradoAt });

    function messages(lang, now = Date.now()) {
        const x = tx(lang);
        return [
            { id: 1, side: 'person', text: x.m1, at: iso(now - 70 * 60000), by: '' },
            { id: 2, side: 'biz', text: x.m2, at: iso(now - 62 * 60000), by: x.by },
            { id: 3, side: 'biz', text: x.m3, at: iso(now - 40 * 60000), by: x.by },
        ];
    }
    const pending = (person) => annRows('es', person.id).filter((a) => !a.enteradoAt).length;
    const unreadMessages = (person) => (stateOf(person.id).opened ? 0 : 1);
    // El espacio de mentiras: cinco mensajes (uno mío y una tarjeta de evento) que cuentan una cena; nadie escribe de verdad. Los días se calculan al pedirlo (siempre «en tres días»)
    const isDemoSpace = (spaceId) => Number(spaceId) === DEMO_SPACE_ID;
    const spaceMessages = (lang, now = Date.now()) => {
        const x = tx(lang);
        const day = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
        return [
            { id: 1, mine: false, by: x.ana, anonymous: false, text: x.s1, at: iso(now - 190 * 60000), card: null },
            { id: 2, mine: true, by: '', anonymous: false, text: x.s2, at: iso(now - 185 * 60000), card: null, tick: 'seen' },
            { id: 3, mine: false, by: x.luis, anonymous: false, text: x.s3, at: iso(now - 170 * 60000), card: null },
            { id: 4, mine: false, by: x.rosa, anonymous: false, text: x.s4, at: iso(now - 150 * 60000), card: null },
            { id: 5, mine: false, by: x.ana, anonymous: false, text: '', at: iso(now - 140 * 60000), card: { kind: 'event', id: 1, title: x.evTitle, day, endDay: '', startTime: '20:00', endTime: '23:00', allDay: false } },
        ];
    };
    const spaceRow = (lang, now = Date.now()) => {
        const x = tx(lang); const last = spaceMessages(lang, now).pop();
        return { spaceId: DEMO_SPACE_ID, name: x.spName, members: 4, unread: 0, level: '', at: last.at, last: { mine: false, by: x.ana, text: '', card: 'event', cardTitle: x.evTitle, at: last.at } };
    };

    return {
        DEMO_CLIENT_ID, isDemoClient,
        business,
        isDemoSpace, DEMO_SPACE_ID,
        unread: (person) => unreadMessages(person) + pending(person),
        spaceInbox: (person, lang) => ({ spaces: [spaceRow(lang)] }),
        space: (person, lang) => ({ space: { id: DEMO_SPACE_ID, name: tx(lang).spName, members: 4 }, messages: spaceMessages(lang), hasMore: false, notify: { level: 'name', custom: false }, receipts: true }),
        inbox(person, lang) {
            const last = messages(lang).pop();
            const rows = annRows(lang, person.id);
            return {
                threads: [{ ...business(lang), unread: unreadMessages(person), last: { side: last.side, text: clip(last.text, 80), at: last.at }, at: last.at }],
                starters: [], unread: unreadMessages(person),
                announcements: rows.map((a) => annBody(a, lang, false)), pending: rows.filter((a) => !a.enteradoAt).length,
            };
        },
        thread(person, lang) { stateOf(person.id).opened = true; return { business: business(lang), messages: messages(lang), hasMore: false, unread: 0, notify: { level: 'name', custom: false } }; },
        announcements(person, lang) { return { business: business(lang), announcements: annRows(lang, person.id).map((a) => annBody(a, lang, true)) }; },
        announcement(person, id, lang) { const a = annRows(lang, person.id).find((r) => r.id === Number(id)); return a ? { announcement: annBody(a, lang, true) } : null; },
        enterado(person, id, lang) {
            const n = Number(id);
            if (n !== 1 && n !== 2) return null;
            const st = stateOf(person.id);
            if (n === 1 && !st.enterado.has(1)) st.at1 = iso(Date.now()); // la hora del «Enterado» se guarda: otra vez no la cambia
            st.enterado.add(n);
            return this.announcement(person, n, lang);
        },
        // Para la campana y el teléfono: una demo no recibe avisos del teléfono (endDemoRules.js los bloquea); en la campana sale solo el comunicado que espera su «Enterado»
        notices(person) {
            return annRows('es', person.id).filter((a) => !a.enteradoAt).map((a) => ({ key: `connect:a:demo${a.id}`, source: 'connect', kind: 'announcement', at: a.at, read: false, clientId: DEMO_CLIENT_ID, businessName: TXT.es.name, title: '' }));
        },
    };
};
module.exports.DEMO_CLIENT_ID = DEMO_CLIENT_ID;
module.exports.DEMO_SPACE_ID = DEMO_SPACE_ID;
