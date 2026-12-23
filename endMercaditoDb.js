'use strict';
// ---------------------------------------------------------------------------
// MERCADITO (Daniel, 2026-12-22: «algo parecido a Mercadito… donde los que contraten este servicio puedan subir lo que les sobra y venderlo o comprar lo que les guste»). PIEZA 1: la BASE del servicio de Umbral (App 2), APAGADA de fábrica.
//   · El interruptor global vive en system_state.mkt_enabled ('1' = abierto). Cerrado, el servicio sale como «Próximamente» (ficha con su «Qué es»); abierto, es un servicio como los demás de Umbral
//     (mes de prueba o contrato con el mecanismo genérico de endUmbralServicesDb.js). Este archivo no cobra nada: el precio, el plan y la prueba los captura SGN en «Cobro del servicio».
//   · PIEZA 2 (2026-12-23): mkt_items = las publicaciones de cada persona (foto, nombre, descripción, precio o «Cambio», estado). Las ve SOLO su dueño y quien reciba el ENLACE privado de una publicación
//     (share_token al azar; apagarlo lo borra y el enlace viejo deja de servir). No hay listado de publicaciones de otras personas, ni compra, ni pagos, ni chat.
//   · SGN nunca guarda tarjetas ni mueve dinero: Mercadito solo pone en contacto a quien ofrece con quien quiere; el trato y el pago los cierran ellas fuera de SGN.
//   · mkt_settings: los AJUSTES que SGN define para las piezas siguientes (publicar, ofertas y reglas de aliado). Una fila por ajuste (key/value), todo texto. NACEN SIN DEFINIR (vacíos): mientras estén vacíos no bloquean nada.
//       maxItems        tope de «muchas cosas»: cuántas publicaciones activas puede tener una persona antes de que se le recomiende ser aliada (entero 2 a 9999; vacío = sin definir)
//       constantRepeats cuántas veces repetida la misma cosa cuenta como «siempre vende lo mismo» (entero 2 a 99; vacío = sin definir)
//       validityDays    cuántos días vive una publicación (entero 1 a 365; vacío = sin definir; la sugerencia es 30)
//       forbidden       lista de artículos NO permitidos, uno por línea (hasta 60 líneas de 60 letras; vacía de fábrica)
//     Es configuración de SGN (no de una persona ni de un negocio): el Reinicio del Sistema la conserva. Todo se valida estricto y SIEMPRE se pinta como texto (nunca HTML).
//   · SUGERENCIAS (no activas; «sugerencia mía*», pendientes de confirmar con el abogado): vigencia de 30 días y una lista de artículos no permitidos. Solo se muestran; nunca se aplican solas.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const SWITCH_KEY = 'mkt_enabled';
const ITEM = { max: 30, name: 60, descr: 300, maxCents: 999999999, statuses: ['available', 'reserved', 'sold'] };
const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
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

// para comparar contra la lista de «no permitidos» de SGN: sin acentos ni mayúsculas, palabra completa
const plain = (t) => ` ${String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

module.exports = function createEndMercaditoDb(db, deps = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS mkt_settings (
            key        TEXT PRIMARY KEY,
            value      TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT '',
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS mkt_items (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name        TEXT NOT NULL,
            descr       TEXT NOT NULL DEFAULT '',
            price_cents INTEGER,
            swap        INTEGER NOT NULL DEFAULT 0 CHECK (swap IN (0, 1)),
            status      TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
            photo       BLOB,
            thumb       BLOB,
            share_token TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_mkt_items_person ON mkt_items(person_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_mkt_items_share ON mkt_items(share_token) WHERE share_token <> '';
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

    // ------------------------------------------------------------------ las publicaciones de cada persona (todo se filtra por SU id: lo ajeno contesta NOT_FOUND)
    const COLS = 'id, name, descr, price_cents, swap, status, share_token, created_at, updated_at';
    const dataUrl = (buf) => (buf && buf.length ? `data:image/jpeg;base64,${Buffer.from(buf).toString('base64')}` : '');
    const view = (r) => ({ id: r.id, name: r.name, descr: r.descr, priceCents: r.price_cents, swap: !!r.swap, status: r.status, photo: dataUrl(r.thumb), token: r.share_token, at: r.created_at });
    const itemsOf = (pid) => db.prepare(`SELECT ${COLS}, thumb FROM mkt_items WHERE person_id = ? ORDER BY status = 'sold', id DESC`).all(Number(pid) || 0).map(view);
    const itemOf = (pid, id) => db.prepare(`SELECT ${COLS}, thumb FROM mkt_items WHERE id = ? AND person_id = ?`).get(Number(id) || 0, Number(pid) || 0);
    const photoOf = (pid, id) => { const r = db.prepare('SELECT photo FROM mkt_items WHERE id = ? AND person_id = ?').get(Number(id) || 0, Number(pid) || 0); return r ? { photo: dataUrl(r.photo) } : null; };
    const countOf = (pid) => db.prepare('SELECT COUNT(*) AS n FROM mkt_items WHERE person_id = ?').get(Number(pid) || 0).n;
    const forbiddenHit = (text) => { const hay = plain(text); return linesOf(rawOf('forbidden')).some((l) => { const n = plain(l); return n.trim() !== '' && hay.includes(n); }); };

    // Lo que la persona manda al publicar o editar. `current` = la fila de ahora (editar: solo cambia lo que llega). La foto se valida aparte (la ruta la vuelve a escribir).
    function readItem(body, current = null) {
        const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
        const out = current ? { name: current.name, descr: current.descr, priceCents: current.price_cents, swap: !!current.swap, status: current.status } : { name: '', descr: '', priceCents: null, swap: false, status: 'available' };
        if (b.name !== undefined || !current) {
            if (typeof b.name !== 'string') return { error: 'NAME' };
            out.name = oneLine(b.name);
            if (!out.name || chars(out.name) > ITEM.name) return { error: 'NAME' };
        }
        if (b.descr !== undefined) {
            if (typeof b.descr !== 'string') return { error: 'DESCR' };
            out.descr = oneLine(b.descr);
            if (chars(out.descr) > ITEM.descr) return { error: 'DESCR' };
        }
        if (b.swap !== undefined) { if (typeof b.swap !== 'boolean') return { error: 'PRICE' }; out.swap = b.swap; }
        if (b.priceCents !== undefined) out.priceCents = b.priceCents;
        if (out.swap) out.priceCents = null;
        else if (!Number.isInteger(out.priceCents) || out.priceCents < 1 || out.priceCents > ITEM.maxCents) return { error: 'PRICE' };
        if (b.status !== undefined) { if (!ITEM.statuses.includes(b.status)) return { error: 'STATUS' }; out.status = b.status; }
        if ((b.name !== undefined || b.descr !== undefined || !current) && forbiddenHit(`${out.name} ${out.descr}`)) return { error: 'FORBIDDEN_ITEM' };
        return { fields: out };
    }
    // `image`: undefined = no se toca · null = quitar · { photo, thumb } = la nueva (ya reescritas por la ruta)
    function createItem(pid, fields, image) {
        if (countOf(pid) >= ITEM.max) return { error: 'LIMIT' };
        const at = isoNow();
        const r = db.prepare('INSERT INTO mkt_items (person_id, name, descr, price_cents, swap, status, photo, thumb, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(Number(pid), fields.name, fields.descr, fields.priceCents, fields.swap ? 1 : 0, fields.status, image ? image.photo : null, image ? image.thumb : null, at, at);
        return { item: view(itemOf(pid, r.lastInsertRowid)) };
    }
    function updateItem(pid, id, fields, image) {
        if (!itemOf(pid, id)) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE mkt_items SET name = ?, descr = ?, price_cents = ?, swap = ?, status = ?, updated_at = ? WHERE id = ? AND person_id = ?')
            .run(fields.name, fields.descr, fields.priceCents, fields.swap ? 1 : 0, fields.status, isoNow(), Number(id), Number(pid));
        if (image !== undefined) db.prepare('UPDATE mkt_items SET photo = ?, thumb = ? WHERE id = ? AND person_id = ?').run(image ? image.photo : null, image ? image.thumb : null, Number(id), Number(pid));
        return { item: view(itemOf(pid, id)) };
    }
    const deleteItem = (pid, id) => (db.prepare('DELETE FROM mkt_items WHERE id = ? AND person_id = ?').run(Number(id) || 0, Number(pid) || 0).changes ? { ok: true } : { error: 'NOT_FOUND' });
    // «Mandar»: crea el enlace si no lo hay (on) o lo apaga (el viejo deja de servir para siempre)
    function setShare(pid, id, on) {
        const row = itemOf(pid, id);
        if (!row) return { error: 'NOT_FOUND' };
        const token = on ? row.share_token || crypto.randomBytes(24).toString('base64url') : '';
        db.prepare('UPDATE mkt_items SET share_token = ? WHERE id = ? AND person_id = ?').run(token, Number(id), Number(pid));
        return { token };
    }
    // Para la página pública: por el enlace y nada más (trae de quién es para que la ruta revise que su servicio siga abierto)
    function sharedByToken(token) {
        if (typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
        const r = db.prepare("SELECT person_id, name, descr, price_cents, swap, status, photo FROM mkt_items WHERE share_token = ?").get(token);
        return r ? { personId: r.person_id, name: r.name, descr: r.descr, priceCents: r.price_cents, swap: !!r.swap, status: r.status, photo: dataUrl(r.photo) } : null;
    }
    const dataCounts = (pid) => { const n = countOf(pid); return { items: n, total: n }; };
    const exportAll = (pid) => db.prepare(`SELECT ${COLS}, photo IS NOT NULL AS has_photo FROM mkt_items WHERE person_id = ? ORDER BY id`).all(Number(pid) || 0);
    function forgetPerson(pid) { db.prepare('DELETE FROM mkt_items WHERE person_id = ?').run(Number(pid) || 0); }
    function eraseAll(pid) { const n = dataCounts(pid); forgetPerson(pid); return n; }
    if (deps.endPersons && typeof deps.endPersons.onDeletePerson === 'function') deps.endPersons.onDeletePerson(forgetPerson);

    return {
        SWITCH_KEY, LIMITS, FIELDS, SUGGESTED_FORBIDDEN, SUGGESTED_VALIDITY_DAYS, isEnabled, setEnabled, get, readInput, update, linesOf,
        ITEM, itemsOf, itemOf, photoOf, readItem, createItem, updateItem, deleteItem, setShare, sharedByToken, dataCounts, exportAll, eraseAll, forgetPerson,
    };
};
module.exports.SWITCH_KEY = SWITCH_KEY;
