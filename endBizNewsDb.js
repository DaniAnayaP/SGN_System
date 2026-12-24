'use strict';
// ---------------------------------------------------------------------------
// NOTICIAS DE LOS NEGOCIOS (Daniel, 2026-12-24: «También los negocios!»): lo que cada negocio escribe para que salga en la pestaña «Novedades» de la App 2, junto a las noticias de SGN (endNewsDb.js).
// La pantalla del negocio es «Noticias» (Mis clientes › Atención a clientes › Mi negocio); sus rutas, endBizNewsRoutes.js; lo que ve la persona sale en GET /api/public/mi/news (endNewsRoutes.js).
//
//   ec_biz_news   una noticia del negocio: título, texto, DESDE qué día sale, HASTA cuándo (vacío = sin fin), quién la ve («allies» = solo sus aliados; «discover» = también quien aún no lo es) y si está oculta.
//
// REGLAS (las mismas de las ofertas):
//   · La ven las personas LIGADAS al negocio; «también quien aún no es tu aliado» solo si el negocio prendió «Aparecer en Mi cartera».
//   · El día es el del negocio (su zona horaria). Lo oculto, lo que no empieza y lo que ya pasó no se ve.
//   · Es texto y nada más: sin enlaces que se puedan tocar, sin fotos y sin números largos (tarjetas, cuentas ni teléfonos).
//   · Tope fijo de 20 por negocio. La persona SOLO lee y comparte.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const { text } = require('./endNewsDb');

const MAX_NEWS = 20;
const AUDIENCES = ['allies', 'discover'];

// Lo que manda el negocio al escribir o cambiar. `partial`: en un cambio solo se revisan los campos que vienen.
// Devuelve { fields } o { code } del primer campo malo (TITLE, BODY, FROM, TO, AUDIENCE, HIDDEN, DATES).
function readNews(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const fields = {};
    if (!partial || has('title')) { const v = text.clean(b.title, text.TITLE_MAX, text.oneLine); if (!v) return { code: 'TITLE' }; fields.title = v; }
    if (!partial || has('body')) { const v = text.clean(b.body, text.BODY_MAX, text.paragraphs); if (!v) return { code: 'BODY' }; fields.body = v; }
    const date = (raw) => (typeof raw === 'string' && ec.isValidDate(raw.trim()) ? raw.trim() : null);
    if (!partial || has('from')) { const d = date(b.from); if (!d) return { code: 'FROM' }; fields.from = d; }
    if (has('to')) { if (b.to === '' || b.to === null || b.to === undefined) fields.to = ''; else { const d = date(b.to); if (!d) return { code: 'TO' }; fields.to = d; } }
    if (has('audience')) { if (!AUDIENCES.includes(b.audience)) return { code: 'AUDIENCE' }; fields.audience = b.audience; }
    if (has('hidden')) { if (typeof b.hidden !== 'boolean') return { code: 'HIDDEN' }; fields.hidden = b.hidden; }
    if (fields.from && fields.to && fields.to < fields.from) return { code: 'DATES' };
    return { fields };
}

module.exports = function createEndBizNewsDb(db, { endCustomers }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_biz_news (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            title       TEXT NOT NULL,
            body        TEXT NOT NULL,
            start_date  TEXT NOT NULL,
            end_date    TEXT NOT NULL DEFAULT '',
            audience    TEXT NOT NULL DEFAULT 'allies',
            hidden      INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_biz_news ON ec_biz_news (client_id, hidden, start_date);
    `);
    const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' '); // en UTC, como las demás tablas ec_*
    const pid = (v) => Number(v) || 0;
    const todayOf = (clientId) => ec.utcMsToLocal(endCustomers.zoneOf(clientId), Date.now()).date;
    const stateOf = (r, today) => (r.hidden ? 'hidden' : r.start_date > today ? 'scheduled' : r.end_date && r.end_date < today ? 'expired' : 'active');
    const map = (r, today) => (r ? {
        id: r.id, clientId: r.client_id, title: r.title, body: r.body, from: r.start_date, to: r.end_date || '', audience: r.audience, hidden: !!r.hidden, state: stateOf(r, today),
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
    } : null);

    const listOfClient = (clientId) => { const today = todayOf(clientId); return db.prepare('SELECT * FROM ec_biz_news WHERE client_id = ? ORDER BY start_date DESC, id DESC').all(pid(clientId)).map((r) => map(r, today)); };
    const getOfClient = (clientId, id) => map(db.prepare('SELECT * FROM ec_biz_news WHERE client_id = ? AND id = ?').get(pid(clientId), pid(id)), todayOf(clientId));
    const countOfClient = (clientId) => db.prepare('SELECT COUNT(*) AS n FROM ec_biz_news WHERE client_id = ?').get(pid(clientId)).n;
    const listed = (clientId) => { const s = endCustomers.getSettings(pid(clientId)); return !!(s && s.listed); };

    function create(clientId, fields, by) {
        if (countOfClient(clientId) >= MAX_NEWS) return { error: 'TOO_MANY' };
        const audience = fields.audience || 'allies';
        if (audience === 'discover' && !listed(clientId)) return { error: 'NEEDS_LISTED' };
        const info = db.prepare('INSERT INTO ec_biz_news (client_id, title, body, start_date, end_date, audience, hidden, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(clientId), fields.title, fields.body, fields.from, fields.to || '', audience, fields.hidden ? 1 : 0, nowIso(), by || '');
        return { news: getOfClient(clientId, info.lastInsertRowid) };
    }
    function update(clientId, id, fields, by) {
        const before = getOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        const next = { ...before, ...fields };
        if (next.to && next.to < next.from) return { error: 'DATES' };
        if (fields.audience === 'discover' && before.audience !== 'discover' && !listed(clientId)) return { error: 'NEEDS_LISTED' };
        db.prepare('UPDATE ec_biz_news SET title = ?, body = ?, start_date = ?, end_date = ?, audience = ?, hidden = ?, updated_at = ?, updated_by = ? WHERE client_id = ? AND id = ?')
            .run(next.title, next.body, next.from, next.to || '', next.audience, next.hidden ? 1 : 0, nowIso(), by || '', pid(clientId), pid(id));
        return { before, news: getOfClient(clientId, id) };
    }
    function remove(clientId, id) {
        const news = getOfClient(clientId, id);
        if (!news) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_biz_news WHERE client_id = ? AND id = ?').run(pid(clientId), pid(id));
        return { news };
    }

    // Para la persona: qué negocios tienen algo que no esté oculto y, de cada uno, lo que hoy se ve (`discoverOnly` = quien aún no es su aliado)
    const clientsWithNews = () => db.prepare('SELECT DISTINCT client_id AS id FROM ec_biz_news WHERE hidden = 0').all().map((r) => r.id);
    function listPublic(clientId, { discoverOnly = false } = {}) {
        const today = todayOf(clientId);
        return db.prepare(`SELECT * FROM ec_biz_news WHERE client_id = ? AND hidden = 0 AND start_date <= ? AND (end_date = '' OR end_date >= ?)${discoverOnly ? " AND audience = 'discover'" : ''} ORDER BY start_date DESC, id DESC`)
            .all(pid(clientId), today, today).map((r) => map(r, today));
    }

    return { readNews, listOfClient, getOfClient, create, update, remove, clientsWithNews, listPublic, todayOf, limits: { titleMax: text.TITLE_MAX, bodyMax: text.BODY_MAX, maxNews: MAX_NEWS } };
};
