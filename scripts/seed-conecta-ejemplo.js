'use strict';
// SOLO PARA PRUEBAS LOCALES. Deja datos de ejemplo de Conecta en una COPIA de la base y en un servidor que corre en ESTA computadora, para ver la bandeja con comunicados, el «Enterado» y los avisos.
// NUNCA se corre en producción: se niega si la dirección no es localhost/127.0.0.1/[::1] o si no le das el archivo .sqlite de la copia.
//   node scripts/seed-conecta-ejemplo.js <http://localhost:PUERTO> <copia.sqlite> <usuario_del_negocio>
//   La clave del usuario del negocio va en la variable de entorno SEED_PASSWORD (no se escribe en la línea de comandos ni se imprime). Ese usuario necesita en su árbol la hoja «Mensajes de clientes»
//   y los botones «Responder» y «Enviar comunicados» (o ser el administrador del negocio).
// Qué hace: abre el interruptor de Conecta en la copia, crea 3 personas inventadas ligadas al negocio (Ana, Beto y Carla; PIN de prueba), les da el mes de prueba, deja una conversación con respuesta del negocio y
// manda 2 comunicados (uno con «Enterado» de Ana). Todo con las rutas reales del servidor: nada se escribe en la base a mano salvo los interruptores (Conecta y «Compartir notas»). Además deja un espacio de ejemplo («Familia Pérez (ejemplo)») con chat y dos tarjetas: un evento del Calendario y una nota ya compartida con todos.
const fs = require('fs');
const path = require('path');

const [, , baseUrl, file, bizUser] = process.argv;
const fail = (msg) => { console.error(msg); process.exit(1); };
if (!baseUrl || !file || !bizUser) fail('Uso: SEED_PASSWORD=... node scripts/seed-conecta-ejemplo.js <http://localhost:PUERTO> <copia.sqlite> <usuario_del_negocio>');
let url;
try { url = new URL(baseUrl); } catch { fail('La dirección no es válida.'); }
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) fail('Solo se permite un servidor LOCAL (localhost). Esto nunca se corre en producción.');
if (!/\.sqlite$/i.test(file) || !fs.existsSync(file)) fail('Dame el archivo .sqlite de la COPIA de la base.');
const password = process.env.SEED_PASSWORD || '';
if (!password) fail('Falta la variable SEED_PASSWORD (la clave del usuario del negocio de prueba).');
const Database = require(path.join(__dirname, '..', 'node_modules', 'better-sqlite3'));

const BASE = `${url.protocol}//${url.host}`;
let hop = 0;
const ip = () => { hop += 1; return `10.7.7.${(hop % 250) + 1}`; };
async function call(method, route, { token, body } = {}) {
    const res = await fetch(BASE + route, { method, headers: { 'Content-Type': 'application/json', Origin: BASE, 'X-Forwarded-For': ip(), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    let json = {}; try { json = await res.json(); } catch { /* sin cuerpo */ }
    return { status: res.status, json };
}
(async () => {
    const db = new Database(file);
    const user = db.prepare('SELECT client_id FROM users WHERE username = ?').get(bizUser);
    if (!user) fail('Ese usuario no existe en la copia.');
    const settings = db.prepare('SELECT token FROM ec_settings WHERE client_id = ?').get(user.client_id);
    if (!settings) fail('Ese negocio todavía no tiene página de clientes (ec_settings).');
    db.prepare("INSERT INTO system_state (key, value) VALUES ('mi_connect_enabled', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
    db.close();

    const login = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip() }, body: JSON.stringify({ username: bizUser, password }) });
    const cookie = (login.headers.getSetCookie() || []).map((c) => /sgn_session=([^;]+)/.exec(c)).filter(Boolean)[0];
    if (!cookie) fail(`No se pudo entrar como ${bizUser} (¿la clave es la de esa cuenta de prueba?).`);
    const biz = cookie[1];

    const people = [['Ana de Prueba', '5599200001'], ['Beto de Prueba', '5599200002'], ['Carla de Prueba', '5599200003']];
    const tokens = [];
    for (const [name, phone] of people) {
        let r = await call('POST', '/api/public/mi/register', { body: { name, phone, pin: '2468' } });
        if (r.status >= 400) r = await call('POST', '/api/public/mi/login', { body: { phone, pin: '2468' } });
        const token = r.json.token; if (!token) fail(`No se pudo crear o entrar a ${name}.`);
        await call('PUT', '/api/public/mi/profile', { token, body: { onboarded: true } });
        await call('POST', '/api/public/mi/links', { token, body: { code: settings.token } });
        await call('POST', '/api/public/mi/umbral/connect/trial', { token, body: {} });
        tokens.push(token);
    }
    // Ana le escribe al negocio y el negocio le contesta
    await call('POST', `/api/public/mi/connect/with/${user.client_id}`, { token: tokens[0], body: { text: '¿Tienen lugar mañana por la tarde?', key: 'seed-0001' } });
    const overview = await call('GET', '/api/business/connect', { token: biz });
    const thread = (overview.json.threads || [])[0];
    if (thread) await call('POST', `/api/business/connect/threads/${thread.id}/messages`, { token: biz, body: { text: 'Sí, tenemos a las 5:30. ¿Te la apartamos?', key: 'seed-b-0001' } });
    // dos comunicados; Ana da «Enterado» al primero
    const a1 = await call('POST', '/api/business/connect/announcements', { token: biz, body: { title: 'Cerrado el lunes por mantenimiento', text: 'El lunes no abrimos para dar mantenimiento al local. Si tenías una cita, te escribimos para cambiarla. ¡Gracias por tu comprensión!', key: 'seed-ann-0001' } });
    await call('POST', '/api/business/connect/announcements', { token: biz, body: { title: 'Horario especial del sábado', text: 'Este sábado atendemos de 9:00 a 15:00. Agenda con tiempo.', key: 'seed-ann-0002' } });
    if (a1.json && a1.json.announcement) await call('POST', `/api/public/mi/connect/announcements/${a1.json.announcement.id}/enterado`, { token: tokens[0] });
    // LOTE 2 · un espacio de ejemplo con chat y tarjetas (un evento del Calendario y una nota ya compartida con todos). Todo con las rutas reales del servidor.
    const db2 = new Database(file);
    db2.prepare("INSERT INTO system_state (key, value) VALUES ('mi_notes_share_enabled', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
    const idOf = (phone) => db2.prepare('SELECT id FROM ec_persons WHERE phone = ?').get(phone).id;
    const ids = people.map(([, phone]) => idOf(phone));
    db2.close();
    for (const t of tokens) {
        for (const svc of ['finance', 'spaces', 'calendar', 'notes']) await call('POST', `/api/public/mi/umbral/${svc}/trial`, { token: t, body: {} });
        await call('POST', '/api/public/mi/fin/consent', { token: t, body: { accept: true } });
    }
    const sp = await call('POST', '/api/public/mi/space', { token: tokens[0], body: { name: 'Familia Pérez (ejemplo)', currency: 'MXN' } });
    const sid = sp.json.space && sp.json.space.id;
    if (!sid) fail('No se pudo crear el espacio de ejemplo.');
    for (const i of [1, 2]) {
        const inv = await call('POST', `/api/public/mi/space/${sid}/invites`, { token: tokens[0], body: { phone: people[i][1], role: 'edit' } });
        await call('POST', '/api/public/mi/space/join', { token: tokens[i], body: { code: inv.json.code } });
    }
    const say = (i, text, key) => call('POST', `/api/public/mi/connect/space/${sid}`, { token: tokens[i], body: { text, key } });
    await say(0, '¿Quién lleva el postre a la cena?', 'sp-seed-1');
    await say(1, 'Yo llevo el flan.', 'sp-seed-2');
    await say(2, 'Yo llevo las sillas y el hielo.', 'sp-seed-3');
    const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const ev = await call('POST', '/api/public/mi/calendar/events', { token: tokens[0], body: { title: 'Cena de Navidad', day, startTime: '20:00', endTime: '23:00', place: 'Casa de Mamá', uid: 'seed-cena-0001-abcdefghij' } });
    if (ev.json.event) await call('POST', `/api/public/mi/connect/space/${sid}`, { token: tokens[0], body: { card: { kind: 'event', id: ev.json.event.id }, key: 'sp-seed-ev' } });
    const note = await call('POST', '/api/public/mi/notes/notes', { token: tokens[0], body: { title: 'Compras de la cena', kind: 'list', body: '', items: [{ text: 'Refrescos' }, { text: 'Hielo' }], uid: 'seed-nota-0001-abcdefghij' } });
    if (note.json.note) {
        for (const i of [1, 2]) await call('POST', '/api/public/mi/notes/share', { token: tokens[0], body: { scope: 'note', noteId: note.json.note.id, personId: ids[i], role: 'view' } });
        await call('POST', `/api/public/mi/connect/space/${sid}`, { token: tokens[0], body: { card: { kind: 'note', id: note.json.note.id }, text: 'Para el súper', key: 'sp-seed-note' } });
    }
    await say(1, 'Ya agregué la cena a mi Calendario.', 'sp-seed-4');
    console.log('Listo: 3 personas de prueba (PIN de prueba 2468; celulares 5599200001 a 5599200003), 1 conversación, 2 comunicados y 1 espacio de ejemplo con chat y 2 tarjetas.');
})().catch((e) => { console.error('Falló:', e && e.message ? e.message : e); process.exit(1); });
