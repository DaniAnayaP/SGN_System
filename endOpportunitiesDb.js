'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR. Las tablas y el interruptor global; db.js lo carga con UNA línea y exporta `endOpportunities`.
//   ec_opp_offers      las ofertas que SGN (o GEIPSA) publica: quién la hace, mínimo, plazo, rendimiento OBJETIVO, riesgo, modalidad, cupo y sus tres textos. Son de SGN, no de una persona
//   ec_opp_profiles    el perfil de inversionista de una persona (3 respuestas + el resultado). SOLO la persona ve sus respuestas; el emisor ve nada más el resultado en cada interés
//   ec_opp_interests   cada «Me interesa»: la oferta, el monto en centavos y una COPIA de lo único que ve el emisor (nombre, celular, resultado del perfil), con la versión del aviso que aceptó y cuándo.
//                      Al borrar la cuenta de la persona la copia se borra y el renglón queda anónimo (el emisor conserva solo la cuenta: cuántos y cuánto)
// SGN no mueve dinero: «Registrar inversión» solo anota que el emisor y la persona cerraron su trato FUERA de la app. Ninguna tabla guarda tarjetas, cuentas ni finanzas de la persona.
// El interruptor GLOBAL «Oportunidades para clientes» vive en system_state (apagado por omisión). Reglas puras y validación: endOpportunities.js.
// ---------------------------------------------------------------------------
const eo = require('./endOpportunities');

const SWITCH_KEY = 'mi_opp_enabled';

module.exports = function createEndOpportunitiesDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_opp_offers (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            name           TEXT NOT NULL,
            issuer_kind    TEXT NOT NULL CHECK (issuer_kind IN ('geipsa', 'sgn', 'other')),
            issuer_name    TEXT NOT NULL,
            is_example     INTEGER NOT NULL DEFAULT 1,
            min_cents      INTEGER NOT NULL CHECK (min_cents > 0),
            term_months    INTEGER NOT NULL CHECK (term_months > 0),
            return_bp      INTEGER NOT NULL CHECK (return_bp > 0),
            risk           TEXT NOT NULL CHECK (risk IN ('low', 'medium', 'high')),
            mode           TEXT NOT NULL CHECK (mode IN ('open', 'invite')),
            capacity_cents INTEGER,
            what_text      TEXT NOT NULL,
            use_text       TEXT NOT NULL,
            exit_text      TEXT NOT NULL,
            status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
            created_at     TEXT NOT NULL,
            created_by     TEXT NOT NULL DEFAULT '',
            updated_at     TEXT,
            updated_by     TEXT NOT NULL DEFAULT '',
            published_at   TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_opp_profiles (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            horizon    INTEGER NOT NULL,
            tolerance  INTEGER NOT NULL,
            savings    TEXT NOT NULL,
            result     TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_opp_interests (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            offer_id        INTEGER NOT NULL REFERENCES ec_opp_offers(id),
            person_id       INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            person_name     TEXT NOT NULL DEFAULT '',
            person_phone    TEXT NOT NULL DEFAULT '',
            profile_result  TEXT NOT NULL DEFAULT '',
            amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
            status          TEXT NOT NULL DEFAULT 'interest' CHECK (status IN ('interest', 'invited', 'invested', 'declined', 'withdrawn')),
            consent_version TEXT NOT NULL,
            consent_at      TEXT NOT NULL,
            consent_shared  TEXT NOT NULL,
            created_at      TEXT NOT NULL,
            updated_at      TEXT,
            handled_by      TEXT NOT NULL DEFAULT '',
            handled_at      TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_opp_interests_offer ON ec_opp_interests(offer_id, status);
        CREATE INDEX IF NOT EXISTS idx_ec_opp_interests_person ON ec_opp_interests(person_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_opp_interests_one_live ON ec_opp_interests(offer_id, person_id) WHERE person_id IS NOT NULL AND status != 'withdrawn';
    `);

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

    // ---- el interruptor global (apagado por omisión: sin fila = apagado) ----
    const isEnabled = () => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(SWITCH_KEY); return !!r && r.value === '1'; };
    function setEnabled(on) {
        db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(SWITCH_KEY, on ? '1' : '0');
        return isEnabled();
    }

    // ---- ofertas ----
    const investedCents = (offerId) => db.prepare("SELECT COALESCE(SUM(amount_cents), 0) AS n FROM ec_opp_interests WHERE offer_id = ? AND status = 'invested'").get(offerId).n;
    const liveCount = (offerId) => db.prepare("SELECT COUNT(*) AS n FROM ec_opp_interests WHERE offer_id = ? AND status IN ('interest', 'invited')").get(offerId).n;
    const lockingCount = (offerId) => db.prepare("SELECT COUNT(*) AS n FROM ec_opp_interests WHERE offer_id = ? AND status IN ('interest', 'invited', 'invested')").get(offerId).n;
    const usedPct = (capacity, used) => (capacity ? Math.min(100, Math.round((used * 100) / capacity)) : null);
    function mapOffer(r) {
        if (!r) return null;
        const used = investedCents(r.id);
        return {
            id: r.id, name: r.name, issuerKind: r.issuer_kind, issuerName: r.issuer_name, isExample: !!r.is_example, minCents: r.min_cents, termMonths: r.term_months, returnBp: r.return_bp, risk: r.risk, mode: r.mode,
            capacityCents: r.capacity_cents, investedCents: used, usedPct: usedPct(r.capacity_cents, used), whatText: r.what_text, useText: r.use_text, exitText: r.exit_text, status: r.status,
            createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by, publishedAt: r.published_at || '',
        };
    }
    const getOffer = (id) => mapOffer(db.prepare('SELECT * FROM ec_opp_offers WHERE id = ?').get(Number(id) || 0));
    const listOffers = () => db.prepare('SELECT * FROM ec_opp_offers ORDER BY id DESC').all().map(mapOffer);
    const countOffers = () => db.prepare('SELECT COUNT(*) AS n FROM ec_opp_offers').get().n;
    function createOffer(f, by) {
        if (countOffers() >= eo.MAX_OFFERS) return { error: 'TOO_MANY_OFFERS' };
        const now = nowIso();
        const id = db.prepare(`INSERT INTO ec_opp_offers (name, issuer_kind, issuer_name, is_example, min_cents, term_months, return_bp, risk, mode, capacity_cents, what_text, use_text, exit_text, status, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`)
            .run(f.name, f.issuerKind, f.issuerName, f.isExample ? 1 : 0, f.minCents, f.termMonths, f.returnBp, f.risk, f.mode, f.capacityCents, f.whatText, f.useText, f.exitText, now, by || '').lastInsertRowid;
        return { offer: getOffer(id) };
    }
    // Los campos que cambian lo que la persona vio al mostrar interés no se tocan con interés vivo o con inversión registrada: hay que cerrar la oferta y abrir otra.
    const LOCKED_FIELDS = ['issuerKind', 'issuerName', 'minCents', 'termMonths', 'returnBp', 'risk', 'mode'];
    function updateOffer(id, f, by) {
        const cur = getOffer(id);
        if (!cur) return { error: 'NOT_FOUND' };
        const changed = Object.keys(f).filter((k) => f[k] !== undefined && f[k] !== cur[k]);
        if (!changed.length) return { error: 'NOTHING' };
        if (changed.some((k) => LOCKED_FIELDS.includes(k)) && lockingCount(cur.id) > 0) return { error: 'OFFER_LOCKED' };
        if (changed.includes('capacityCents') && f.capacityCents != null && f.capacityCents < cur.investedCents) return { error: 'CAPACITY_BELOW_INVESTED' };
        const next = { ...cur, ...f };
        if (next.capacityCents != null && next.capacityCents < next.minCents) return { error: 'CAPACITY_BELOW_MIN' };
        db.prepare(`UPDATE ec_opp_offers SET name = ?, issuer_kind = ?, issuer_name = ?, is_example = ?, min_cents = ?, term_months = ?, return_bp = ?, risk = ?, mode = ?, capacity_cents = ?, what_text = ?, use_text = ?, exit_text = ?, updated_at = ?, updated_by = ? WHERE id = ?`)
            .run(next.name, next.issuerKind, next.issuerName, next.isExample ? 1 : 0, next.minCents, next.termMonths, next.returnBp, next.risk, next.mode, next.capacityCents, next.whatText, next.useText, next.exitText, nowIso(), by || '', cur.id);
        return { offer: getOffer(cur.id), before: cur, changed };
    }
    // borrador → publicada, publicada → cerrada, cerrada → publicada (reabrir). Una oferta publicada ya no vuelve a borrador.
    const STATUS_FLOW = { draft: ['published'], published: ['closed'], closed: ['published'] };
    function setOfferStatus(id, status, by) {
        const cur = getOffer(id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!(STATUS_FLOW[cur.status] || []).includes(status)) return { error: 'STATUS' };
        const now = nowIso();
        db.prepare('UPDATE ec_opp_offers SET status = ?, updated_at = ?, updated_by = ?, published_at = COALESCE(published_at, ?) WHERE id = ?').run(status, now, by || '', status === 'published' ? now : null, cur.id);
        return { offer: getOffer(cur.id), before: cur };
    }

    // ---- perfil de inversionista (solo la persona lo lee completo) ----
    const mapProfile = (r) => (r ? { horizon: r.horizon, tolerance: r.tolerance, savings: r.savings, result: r.result, updatedAt: r.updated_at } : null);
    const getProfile = (personId) => mapProfile(db.prepare('SELECT * FROM ec_opp_profiles WHERE person_id = ?').get(Number(personId) || 0));
    function saveProfile(personId, f) {
        const now = nowIso();
        db.prepare(`INSERT INTO ec_opp_profiles (person_id, horizon, tolerance, savings, result, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(person_id) DO UPDATE SET horizon = excluded.horizon, tolerance = excluded.tolerance, savings = excluded.savings, result = excluded.result, updated_at = excluded.updated_at`)
            .run(personId, f.horizon, f.tolerance, f.savings, f.result, now, now);
        return getProfile(personId);
    }

    // ---- intereses ----
    function mapInterest(r) {
        if (!r) return null;
        return {
            id: r.id, offerId: r.offer_id, offerName: r.offer_name !== undefined ? r.offer_name : '', issuerName: r.issuer_name !== undefined ? r.issuer_name : '', personName: r.person_name, personPhone: r.person_phone, profile: r.profile_result,
            amountCents: r.amount_cents, status: r.status, consentVersion: r.consent_version, consentAt: r.consent_at, createdAt: r.created_at, updatedAt: r.updated_at || '', handledBy: r.handled_by, handledAt: r.handled_at || '',
            anonymous: r.person_id == null,
        };
    }
    const INTEREST_SELECT = 'SELECT i.*, o.name AS offer_name, o.issuer_name AS issuer_name FROM ec_opp_interests i JOIN ec_opp_offers o ON o.id = i.offer_id';
    const getInterestAny = (id) => mapInterest(db.prepare(`${INTEREST_SELECT} WHERE i.id = ?`).get(Number(id) || 0));
    const getInterestOf = (personId, id) => mapInterest(db.prepare(`${INTEREST_SELECT} WHERE i.id = ? AND i.person_id = ?`).get(Number(id) || 0, Number(personId) || 0));
    const listInterestsOf = (personId) => db.prepare(`${INTEREST_SELECT} WHERE i.person_id = ? ORDER BY i.id DESC`).all(Number(personId) || 0).map(mapInterest);
    const liveInterestOf = (personId, offerId) => mapInterest(db.prepare(`${INTEREST_SELECT} WHERE i.person_id = ? AND i.offer_id = ? AND i.status != 'withdrawn' ORDER BY i.id DESC LIMIT 1`).get(Number(personId) || 0, Number(offerId) || 0));
    const listInterestsAdmin = () => db.prepare(`${INTEREST_SELECT} ORDER BY i.id DESC LIMIT 2000`).all().map(mapInterest);
    const countInterestsOf = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_opp_interests WHERE person_id = ?').get(personId).n;
    // Manda el interés: copia el nombre y el celular de la persona y el resultado de su perfil (lo ÚNICO que ve el emisor), con el aviso que aceptó. Todo en una transacción.
    const createInterest = db.transaction((person, offerId, amountPesos, shownPhone) => {
        const offer = getOffer(offerId);
        if (!offer) return { error: 'NOT_FOUND' };
        if (offer.status !== 'published') return { error: 'OFFER_CLOSED' };
        const profile = getProfile(person.id);
        if (!profile) return { error: 'NO_PROFILE' };
        if (liveInterestOf(person.id, offer.id)) return { error: 'ALREADY' };
        if (countInterestsOf(person.id) >= eo.MAX_INTERESTS_PER_PERSON) return { error: 'TOO_MANY_INTERESTS' };
        const cents = amountPesos * 100;
        if (offer.capacityCents && offer.investedCents >= offer.capacityCents) return { error: 'FULL' };
        const now = nowIso();
        const id = db.prepare(`INSERT INTO ec_opp_interests (offer_id, person_id, person_name, person_phone, profile_result, amount_cents, status, consent_version, consent_at, consent_shared, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'interest', ?, ?, ?, ?)`).run(offer.id, person.id, person.name, shownPhone, profile.result, cents, eo.CONSENT_VERSION, now, eo.CONSENT_SHARED, now).lastInsertRowid;
        return { interest: getInterestOf(person.id, id), offer };
    });
    const withdrawInterest = db.transaction((personId, id, nowMs) => {
        const cur = getInterestOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!eo.ACTIVE_INTEREST.includes(cur.status)) return { error: 'NOT_WITHDRAWABLE' };
        if (!eo.canWithdraw(cur, nowMs)) return { error: 'WITHDRAW_EXPIRED' };
        db.prepare("UPDATE ec_opp_interests SET status = 'withdrawn', updated_at = ? WHERE id = ? AND person_id = ?").run(nowIso(), cur.id, personId);
        return { interest: getInterestOf(personId, cur.id), before: cur };
    });
    // Lo que hace el emisor (invitar a conversar, «Sin cupo», registrar la inversión). Solo anota: no mueve dinero.
    const handleInterest = db.transaction((id, action, by, amountPesos) => {
        const cur = getInterestAny(id);
        if (!cur) return { error: 'NOT_FOUND' };
        const rule = eo.TRANSITIONS[action];
        if (!rule) return { error: 'ACTION' };
        if (cur.anonymous) return { error: 'ANONYMOUS' };
        if (!rule.from.includes(cur.status)) return { error: 'STATE' };
        let cents = cur.amountCents;
        if (action === 'invest') {
            const offer = getOffer(cur.offerId);
            if (amountPesos != null) {
                if (amountPesos * 100 < offer.minCents) return { error: 'AMOUNT_MIN' };
                cents = amountPesos * 100;
            }
            if (offer.capacityCents && offer.investedCents + cents > offer.capacityCents) return { error: 'NO_CAPACITY' };
        }
        const now = nowIso();
        db.prepare('UPDATE ec_opp_interests SET status = ?, amount_cents = ?, updated_at = ?, handled_by = ?, handled_at = ? WHERE id = ?').run(rule.to, cents, now, by || '', now, cur.id);
        return { interest: getInterestAny(cur.id), before: cur };
    });

    // ---- borrar todo lo de una persona al borrar su cuenta: su perfil y la copia de sus datos en cada interés (el renglón queda anónimo; un interés vivo queda retirado) ----
    const deleteAll = db.transaction((personId) => {
        db.prepare("UPDATE ec_opp_interests SET person_id = NULL, person_name = '', person_phone = '', profile_result = '', status = CASE WHEN status IN ('interest', 'invited') THEN 'withdrawn' ELSE status END, updated_at = ? WHERE person_id = ?").run(nowIso(), personId);
        db.prepare('DELETE FROM ec_opp_profiles WHERE person_id = ?').run(personId);
        return true;
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    return {
        isEnabled, setEnabled, getOffer, listOffers, createOffer, updateOffer, setOfferStatus, investedCents, liveCount, lockingCount, getProfile, saveProfile,
        getInterestAny, getInterestOf, listInterestsOf, liveInterestOf, listInterestsAdmin, createInterest, withdrawInterest, handleInterest, deleteAll,
    };
};
