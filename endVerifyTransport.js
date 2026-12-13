'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · VERIFICACIÓN DEL CELULAR (Daniel, 2026-12-12): el ADAPTADOR DE ENVÍO. Es lo ÚNICO que sabría hablar con un proveedor de mensajes (SMS o WhatsApp); el resto del sistema solo
// llama a `transport.send({ to, text, lang })`. Hoy NO hay proveedor real: SGN no contrató ninguno y este archivo NO crea cuentas ni llaves con nadie.
//
//   · VERIFY_TRANSPORT=none (o sin variable)  → NO HAY PROVEEDOR. Es lo de fábrica: `ready` es falso y `send` falla con VERIFY_NO_PROVIDER. Con el interruptor abierto y sin proveedor, la app dice con claridad que todavía
//                                                no se puede verificar y NADIE queda verificado.
//   · VERIFY_TRANSPORT=test                    → SOLO PARA PRUEBAS. No manda nada a nadie: guarda el mensaje en memoria y, si existe VERIFY_TEST_OUTBOX_FILE, en ese archivo (una línea JSON por mensaje) para que una
//                                                prueba automática lea el código. Se niega a existir si NODE_ENV=production o si hay variables de Railway (RAILWAY_*), y además exige NODE_ENV=test o VERIFY_TEST_TRANSPORT=1.
//                                                Un número que termina en 0000 simula que el proveedor falló (para probar ese camino).
//   · VERIFY_TRANSPORT=<nombre>                → un proveedor real, cuando exista: un archivo `verifyProviders/<nombre>.js` que exporte `create(env)` y devuelva `{ send({ to, text, lang }) }` (async; lanza si falla).
//                                                Las llaves del proveedor van en variables de entorno que ESE archivo lee (nunca en el código ni en la base). Si el archivo no existe, se trata como «sin proveedor».
//   Nada de lo que pasa por aquí se escribe en bitácoras: ni el número, ni el texto, ni el código.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');

const NAME_RE = /^[a-z][a-z0-9-]{1,23}$/;
const coded = (code, message) => Object.assign(new Error(message || code), { code });

// ¿Este proceso es el de producción? NODE_ENV=production o cualquier variable de Railway
function looksLikeProduction(env) {
    return String(env.NODE_ENV || '').toLowerCase() === 'production' || Object.keys(env).some((k) => /^RAILWAY_/i.test(k));
}

function createNoneTransport() {
    return { name: 'none', ready: false, testOnly: false, async send() { throw coded('VERIFY_NO_PROVIDER', 'No hay proveedor de mensajes configurado.'); } };
}

function createTestTransport(env) {
    if (looksLikeProduction(env)) throw new Error('El transporte de prueba de la verificación del celular NO puede usarse en producción (VERIFY_TRANSPORT=test). Quítalo de las variables.');
    if (String(env.NODE_ENV || '').toLowerCase() !== 'test' && env.VERIFY_TEST_TRANSPORT !== '1') throw new Error('El transporte de prueba de la verificación del celular solo se permite con NODE_ENV=test o VERIFY_TEST_TRANSPORT=1.');
    const outbox = [];
    const file = env.VERIFY_TEST_OUTBOX_FILE ? path.resolve(String(env.VERIFY_TEST_OUTBOX_FILE)) : '';
    return {
        name: 'test', ready: true, testOnly: true, outbox,
        async send({ to, text, lang }) {
            if (String(to || '').endsWith('0000')) throw coded('SEND_FAILED', 'Fallo simulado del proveedor de prueba.');
            const entry = { to: String(to || ''), text: String(text || ''), lang: lang === 'en' ? 'en' : 'es', at: new Date().toISOString() };
            outbox.push(entry);
            if (outbox.length > 200) outbox.shift();
            if (file) fs.appendFileSync(file, `${JSON.stringify(entry)}\n`);
            return { ok: true };
        },
    };
}

// Un proveedor real: `verifyProviders/<nombre>.js` (hoy no hay ninguno). Si no existe o no sirve, queda como «sin proveedor» (nunca tumba el arranque por eso).
function createProviderTransport(name, env) {
    if (!NAME_RE.test(name)) return { ...createNoneTransport(), name: 'none', invalid: name };
    let mod = null;
    try { mod = require(path.join(__dirname, 'verifyProviders', name)); } catch { mod = null; }
    if (!mod || typeof mod.create !== 'function') return { ...createNoneTransport(), name, missing: true };
    let impl = null;
    try { impl = mod.create(env); } catch { impl = null; }
    if (!impl || typeof impl.send !== 'function') return { ...createNoneTransport(), name, missing: true };
    return { name, ready: true, testOnly: false, async send(msg) { return impl.send(msg); } };
}

function createTransport(env = process.env) {
    const wanted = String(env.VERIFY_TRANSPORT || 'none').trim().toLowerCase() || 'none';
    if (wanted === 'none') return createNoneTransport();
    if (wanted === 'test') return createTestTransport(env);
    return createProviderTransport(wanted, env);
}

let shared = null;
// Un solo adaptador por proceso (lo comparten la página /mi y la pantalla de soporte). Si pide el de prueba en producción, esto lanza y el servidor no arranca.
const getTransport = () => { if (!shared) shared = createTransport(process.env); return shared; };

module.exports = { createTransport, getTransport, looksLikeProduction, coded };
