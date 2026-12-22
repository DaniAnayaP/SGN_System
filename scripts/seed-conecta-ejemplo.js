'use strict';
// SOLO PARA PRUEBAS LOCALES. Deja datos de ejemplo de Conecta en una COPIA de la base y en un servidor que corre en ESTA computadora, para ver la bandeja con comunicados, el «Enterado» y los avisos.
// NUNCA se corre en producción: se niega si la dirección no es localhost/127.0.0.1/[::1] o si no le das el archivo .sqlite de la copia.
//   node scripts/seed-conecta-ejemplo.js <http://localhost:PUERTO> <copia.sqlite> <usuario_del_negocio>
//   La clave del usuario del negocio va en la variable de entorno SEED_PASSWORD (no se escribe en la línea de comandos ni se imprime). Ese usuario necesita en su árbol la hoja «Mensajes de clientes»
//   y los botones «Responder» y «Enviar comunicados» (o ser el administrador del negocio).
// Qué hace: abre el interruptor de Conecta en la copia, crea 3 personas inventadas ligadas al negocio (Ana, Beto y Carla; PIN de prueba), les da el mes de prueba, deja una conversación con respuesta del negocio y
// manda 2 comunicados (uno con «Enterado» de Ana). Todo con las rutas reales del servidor: nada se escribe en la base a mano salvo el interruptor.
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
    console.log('Listo: 3 personas de prueba (PIN de prueba 2468; celulares 5599200001 a 5599200003), 1 conversación y 2 comunicados.');
})().catch((e) => { console.error('Falló:', e && e.message ? e.message : e); process.exit(1); });
