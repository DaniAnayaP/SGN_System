'use strict';
// «Acepto» (Privacidad y términos, Pieza 2; Daniel, 2026-12-11, decisiones 2 y 4): la constancia de que una persona aceptó una VERSIÓN de cada texto legal que SGN publicó (legalDocs.js).
//   · TODO es INERTE mientras SGN no publique ningún texto: pendingFor() contesta vacío y a nadie se le pide nada (el inicio de sesión y las Apps quedan exactamente como siempre).
//   · Cuando SGN publica un texto (o una versión nueva) a cada persona le falta aceptar esa versión: se le pide en su siguiente inicio de sesión (Web y App del equipo) o al abrir Umbral, y la campana le avisa mientras tanto.
//   · Se acepta TODO lo pendiente junto (las dos casillas del Aviso de privacidad y de los Términos) y solo la versión vigente: si SGN publicó otra mientras la persona leía, el servidor contesta STALE con lo que falta.
//   · La constancia guarda persona, tipo, versión, texto (document_id), por dónde entró y la fecha en UTC (tabla legal_acceptances: nunca se cambia).
// Este módulo no sabe de rutas ni de sesiones: server.js (cuentas del sistema) y endPersonsRoutes.js (personas de Umbral) deciden quién es quién. `d` es el módulo db.js.

const legalDocs = require('./legalDocs');

const SUBJECTS = ['user', 'person'];
const SURFACES = ['web', 'app', 'mi'];
const isoOf = (stamp) => (stamp ? `${String(stamp).replace(' ', 'T')}Z` : '');

// Lo que la persona todavía no aceptó: la versión vigente de cada tipo publicado, si no consta su aceptación. [{ kind, version, id, title, publishedAt }]
function pendingFor(d, subject, subjectId) {
    if (!SUBJECTS.includes(subject) || !Number.isInteger(Number(subjectId)) || Number(subjectId) <= 0) return [];
    const have = d.db.prepare('SELECT doc_kind, version FROM legal_acceptances WHERE subject_kind = ? AND subject_id = ?').all(subject, Number(subjectId));
    const done = new Set(have.map((r) => `${r.doc_kind}:${r.version}`));
    const out = [];
    legalDocs.KINDS.forEach((kind) => {
        const row = legalDocs.current(d, kind);
        if (row && !done.has(`${kind}:${row.version}`)) out.push({ kind, version: row.version, id: row.id, title: row.title, publishedAt: isoOf(row.published_at) });
    });
    return out;
}

// Lo que sí aceptó (la última versión de cada tipo): para que la persona lo vea en «Seguridad de mi cuenta». [{ kind, version, acceptedAt, current }]
function acceptedFor(d, subject, subjectId) {
    if (!SUBJECTS.includes(subject) || !Number.isInteger(Number(subjectId)) || Number(subjectId) <= 0) return [];
    const rows = d.db.prepare('SELECT doc_kind, version, accepted_at FROM legal_acceptances WHERE subject_kind = ? AND subject_id = ? ORDER BY version DESC, id DESC').all(subject, Number(subjectId));
    const seen = new Set();
    const out = [];
    rows.forEach((r) => {
        if (seen.has(r.doc_kind)) return;
        seen.add(r.doc_kind);
        const cur = legalDocs.current(d, r.doc_kind);
        out.push({ kind: r.doc_kind, version: r.version, acceptedAt: isoOf(r.accepted_at), current: !!cur && cur.version === r.version });
    });
    return out;
}

// El estado completo que usan las pantallas: { enabled (SGN ya publicó algo), pending, accepted }.
function stateFor(d, subject, subjectId) {
    const published = legalDocs.status(d);
    return { enabled: !!(published.privacy || published.terms), pending: pendingFor(d, subject, subjectId), accepted: acceptedFor(d, subject, subjectId) };
}

// Registra la aceptación. `items` = [{ kind, version }]; tiene que cubrir EXACTAMENTE lo que falta (todo junto) y con las versiones vigentes.
// → { ok: true, accepted: [...] } o { error: true, code: 'NOTHING_PENDING' | 'BAD_REQUEST' | 'INCOMPLETE' | 'STALE', pending }.
function accept(d, subject, subjectId, items, surface) {
    const pending = pendingFor(d, subject, subjectId);
    if (!pending.length) return { error: true, code: 'NOTHING_PENDING', pending };
    if (!Array.isArray(items) || items.length === 0 || items.length > legalDocs.KINDS.length) return { error: true, code: 'BAD_REQUEST', pending };
    const wanted = new Map();
    for (const item of items) {
        if (!item || typeof item !== 'object' || !legalDocs.KINDS.includes(item.kind) || !Number.isInteger(item.version) || wanted.has(item.kind)) return { error: true, code: 'BAD_REQUEST', pending };
        wanted.set(item.kind, item.version);
    }
    // una versión que ya no es la vigente: la persona leyó una anterior (SGN publicó otra mientras tanto) → que vuelva a leer
    for (const [kind, version] of wanted) {
        const cur = legalDocs.current(d, kind);
        if (!cur || cur.version !== version) return { error: true, code: 'STALE', pending };
    }
    // todo lo que falta, junto: aceptar solo uno de los dos no deja pasar
    if (pending.some((p) => !wanted.has(p.kind))) return { error: true, code: 'INCOMPLETE', pending };
    const place = SURFACES.includes(surface) ? surface : '';
    const insert = d.db.prepare('INSERT OR IGNORE INTO legal_acceptances (subject_kind, subject_id, doc_kind, version, document_id, surface) VALUES (?, ?, ?, ?, ?, ?)');
    d.db.transaction(() => { pending.forEach((p) => insert.run(subject, Number(subjectId), p.kind, p.version, p.id, place)); })();
    return { ok: true, accepted: pending.map((p) => ({ kind: p.kind, version: p.version })) };
}

// Cuántas personas aceptaron cada versión publicada (para la pantalla «Textos legales» de SaaS): { 'privacy:1': { users, persons } }. Solo números.
function counts(d) {
    const out = {};
    d.db.prepare('SELECT doc_kind, version, subject_kind, COUNT(*) AS n FROM legal_acceptances GROUP BY doc_kind, version, subject_kind').all().forEach((r) => {
        const key = `${r.doc_kind}:${r.version}`;
        out[key] = out[key] || { users: 0, persons: 0 };
        out[key][r.subject_kind === 'person' ? 'persons' : 'users'] = r.n;
    });
    return out;
}

module.exports = { SUBJECTS, SURFACES, pendingFor, acceptedFor, stateFor, accept, counts };
