'use strict';
// ---------------------------------------------------------------------------
// MERCADITO (Daniel, 2026-12-22: «algo parecido a Mercadito… donde los que contraten este servicio puedan subir lo que les sobra y venderlo o comprar lo que les guste»). PIEZA 1: la BASE del servicio de Umbral (App 2), APAGADA de fábrica.
//   · El interruptor global vive en system_state.mkt_enabled ('1' = abierto). Cerrado, el servicio sale como «Próximamente» (ficha con su «Qué es»); abierto, es un servicio como los demás de Umbral
//     (mes de prueba o contrato con el mecanismo genérico de endUmbralServicesDb.js). Este archivo no cobra nada: el precio, el plan y la prueba los captura SGN en «Cobro del servicio».
//   · SGN nunca guarda tarjetas ni mueve dinero: Mercadito solo pone en contacto a quien ofrece con quien quiere; el trato y el pago los cierran ellas fuera de SGN.
//   · mkt_settings: los AJUSTES que SGN define para las piezas siguientes (publicar, ofertas y reglas de aliado). Una fila por ajuste (key/value), todo texto. NACEN SIN DEFINIR (vacíos): mientras estén vacíos no bloquean nada.
//       maxItems        tope de «muchas cosas»: cuántas publicaciones activas puede tener una persona antes de que se le recomiende ser aliada (entero 2 a 9999; vacío = sin definir)
//       constantRepeats cuántas veces repetida la misma cosa cuenta como «siempre vende lo mismo» (entero 2 a 99; vacío = sin definir)
//       validityDays    cuántos días vive una publicación (entero 1 a 365; vacío = sin definir; la sugerencia es 30)
//       forbidden       lista de artículos NO permitidos, uno por línea (hasta 60 líneas de 60 letras; vacía de fábrica)
//     Es configuración de SGN (no de una persona ni de un negocio): el Reinicio del Sistema la conserva. Todo se valida estricto y SIEMPRE se pinta como texto (nunca HTML).
//   · SUGERENCIAS (no activas; «sugerencia mía*», pendientes de confirmar con el abogado): vigencia de 30 días y una lista de artículos no permitidos. Solo se muestran; nunca se aplican solas.
// ---------------------------------------------------------------------------
const SWITCH_KEY = 'mkt_enabled';
const LIMITS = {
    maxItems: { min: 2, max: 9999 },
    constantRepeats: { min: 2, max: 99 },
    validityDays: { min: 1, max: 365 },
    forbiddenLines: 60,
    forbiddenLineChars: 60,
};
const NUMERIC = ['maxItems', 'constantRepeats', 'validityDays'];
const FIELDS = [...NUMERIC, 'forbidden'];
// La sugerencia de SGN para la lista de «no permitidos» (NO está activa; hay que confirmarla con el abogado antes de usarla)
const SUGGESTED_FORBIDDEN = ['Armas', 'Drogas', 'Medicamentos con receta', 'Animales vivos', 'Cosas robadas'];
const SUGGESTED_VALIDITY_DAYS = 30;

const isoNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const chars = (text) => Array.from(text).length;
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

module.exports = function createEndMercaditoDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS mkt_settings (
            key        TEXT PRIMARY KEY,
            value      TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT '',
            updated_by TEXT NOT NULL DEFAULT ''
        );
    `);
    const readState = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeState = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readState(SWITCH_KEY) === '1';
    function setEnabled(on) { writeState(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }

    const rawOf = (key) => { const r = db.prepare('SELECT value FROM mkt_settings WHERE key = ?').get(key); return r ? String(r.value) : ''; };
    const linesOf = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
    // Los ajustes tal como los ve la pantalla: números (o null = sin definir) y la lista como texto + cuántas líneas trae
    function get() {
        const out = {};
        for (const key of NUMERIC) { const raw = rawOf(key); const n = /^\d+$/.test(raw) ? Number(raw) : null; out[key] = n; }
        out.forbidden = rawOf('forbidden');
        out.forbiddenCount = linesOf(out.forbidden).length;
        const meta = db.prepare('SELECT MAX(updated_at) AS at FROM mkt_settings').get();
        out.updatedAt = meta && meta.at ? meta.at : '';
        return out;
    }

    // Lo que SGN manda al guardar: cada campo es opcional (solo se cambia lo que llega). Devuelve { value } o { error: CÓDIGO }. Un campo desconocido se rechaza.
    function readInput(body) {
        const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
        if (!b) return { error: 'FIELDS' };
        const keys = Object.keys(b);
        if (!keys.length || keys.some((k) => !FIELDS.includes(k))) return { error: 'FIELDS' };
        const value = {};
        for (const key of NUMERIC) {
            if (b[key] === undefined) continue;
            const v = b[key];
            const code = key === 'maxItems' ? 'MAX_ITEMS' : key === 'constantRepeats' ? 'CONSTANT_REPEATS' : 'VALIDITY_DAYS';
            if (v === null || v === '') { value[key] = null; continue; } // vacío = sin definir
            if (typeof v !== 'number' || !Number.isInteger(v) || v < LIMITS[key].min || v > LIMITS[key].max) return { error: code };
            value[key] = v;
        }
        if (b.forbidden !== undefined) {
            if (b.forbidden === null || b.forbidden === '') value.forbidden = '';
            else {
                if (typeof b.forbidden !== 'string' || b.forbidden.length > 8000) return { error: 'FORBIDDEN_LIST' };
                const lines = b.forbidden.split(/\r?\n/).map(oneLine).filter(Boolean);
                if (lines.length > LIMITS.forbiddenLines || lines.some((l) => chars(l) > LIMITS.forbiddenLineChars)) return { error: 'FORBIDDEN_LIST' };
                const seen = new Set(); const uniq = [];
                for (const l of lines) { const k = l.toLowerCase(); if (!seen.has(k)) { seen.add(k); uniq.push(l); } }
                value.forbidden = uniq.join('\n');
            }
        }
        return { value };
    }
    // Guarda y devuelve lo que cambió de verdad: [{ key, before, after }] (vacío = nada cambió)
    function update(value, by) {
        const before = get();
        const at = isoNow();
        const changes = [];
        const stmt = db.prepare(`INSERT INTO mkt_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`);
        for (const key of FIELDS) {
            if (value[key] === undefined) continue;
            const prev = key === 'forbidden' ? before.forbidden : before[key];
            const next = value[key];
            const same = key === 'forbidden' ? String(prev) === String(next) : prev === next;
            if (same) continue;
            stmt.run(key, next === null ? '' : String(next), at, String(by || '').slice(0, 120));
            changes.push({ key, before: prev, after: next });
        }
        return { changes, settings: get() };
    }

    return { SWITCH_KEY, LIMITS, FIELDS, SUGGESTED_FORBIDDEN, SUGGESTED_VALIDITY_DAYS, isEnabled, setEnabled, get, readInput, update, linesOf };
};
module.exports.SWITCH_KEY = SWITCH_KEY;
