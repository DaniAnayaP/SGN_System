'use strict';
// ---------------------------------------------------------------------------
// Administrador de un PROCESO HIJO de lectura (Facturas · constancia de situación fiscal). Es el mismo patrón del lector de comprobantes (endProofOcr.js): UN proceso por tarea, perezoso (nace con el primer trabajo y se TERMINA solo
// tras un rato sin trabajo para devolver su memoria), trabajos uno por uno, cola con tope, tiempo máximo por trabajo (si se pasa, se termina el proceso) y SIN salida estándar ni de errores: el proceso hijo no puede escribir el texto leído
// en ningún registro. Este archivo no guarda nada.
//
//   const w = createWorker({ file, jobMs, idleMs, maxQueue, env, tag });  w.run(payload) → { ok:true, ... } | { ok:false, reason:'UNAVAILABLE'|'BUSY'|'TIMEOUT'|'FAILED'|... }
// ---------------------------------------------------------------------------
const { fork } = require('child_process');

const RETRY_AFTER_MS = 5 * 60 * 1000; // tras un fallo al arrancar, no se reintenta de inmediato

function createWorker({ file, jobMs = 25000, idleMs = 60000, maxQueue = 6, env = {}, tag = 'constancia' }) {
    let child = null; let idleTimer = null; let seq = 0; let pending = 0; let chain = Promise.resolve(); let brokenUntil = 0;
    const waiting = new Map(); // id → resolve (solo el trabajo que corre ahora)
    const failWaiting = () => { for (const [id, resolve] of waiting) { waiting.delete(id); resolve({ ok: false, reason: 'FAILED' }); } };
    function killChild() {
        clearTimeout(idleTimer); idleTimer = null;
        const c = child; child = null;
        if (c) { try { c.removeAllListeners(); c.on('error', () => {}); c.kill(); } catch { /* ya terminó */ } }
        failWaiting();
    }
    const touchIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (!pending) killChild(); }, idleMs); if (idleTimer.unref) idleTimer.unref(); };
    function getChild() {
        if (child) return child;
        const c = fork(file, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], serialization: 'advanced', env: { ...process.env, ...env } });
        let served = false;
        c.on('message', (msg) => {
            if (!msg || typeof msg.id !== 'number') return;
            const resolve = waiting.get(msg.id);
            if (!resolve) return;
            waiting.delete(msg.id);
            if (msg.result && msg.result.ok) served = true;
            resolve(msg.result || { ok: false, reason: 'FAILED' });
        });
        const gone = () => {
            if (child !== c) return;
            child = null;
            if (!served) { brokenUntil = Date.now() + RETRY_AFTER_MS; console.error(`[${tag}] el lector se detuvo antes de leer: se reintenta en 5 minutos`); }
            failWaiting();
        };
        c.on('exit', gone); c.on('error', gone);
        child = c;
        return c;
    }
    function job(payload) {
        return new Promise((resolve) => {
            let c;
            try { c = getChild(); } catch { brokenUntil = Date.now() + RETRY_AFTER_MS; resolve({ ok: false, reason: 'UNAVAILABLE' }); return; }
            seq += 1; const id = seq;
            const timer = setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); killChild(); resolve({ ok: false, reason: 'TIMEOUT' }); } }, jobMs);
            waiting.set(id, (result) => { clearTimeout(timer); resolve(result); });
            try { c.send({ id, ...payload }); } catch { clearTimeout(timer); waiting.delete(id); killChild(); resolve({ ok: false, reason: 'FAILED' }); }
        });
    }
    function run(payload) {
        if (Date.now() < brokenUntil) return Promise.resolve({ ok: false, reason: 'UNAVAILABLE' });
        if (pending >= maxQueue) return Promise.resolve({ ok: false, reason: 'BUSY' });
        pending += 1;
        const result = chain.then(() => job(payload));
        chain = result.catch(() => {}).then(() => { pending -= 1; touchIdle(); });
        return result.catch(() => ({ ok: false, reason: 'FAILED' }));
    }
    return { run, shutdown: async () => killChild(), stats: () => ({ pending, running: !!child }), resetBroken: () => { brokenUntil = 0; } };
}

module.exports = { createWorker };
