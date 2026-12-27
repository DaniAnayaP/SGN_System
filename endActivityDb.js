'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14): el historial de TODO lo que le pasa a la persona dentro de la app (como la pestaña «Actividad» de Uber). Este archivo SOLO LEE lo que ya guardan los demás servicios
// (por eso no duplica nada) y guarda UNA tabla pequeña propia, ec_person_events, para lo que hoy no deja rastro: los cambios de la cuenta («Mi cuenta») y los negocios que la persona quitó.
//   Fuentes que lee (todas con SU person_id; nunca nada de otras personas ni de los negocios):
//     fin    ec_fin_movements (gastos e ingresos propios, sin los de Espacios) y ec_fin_goals (metas)
//     inv    ec_inv_expenses (gastos con factura: estado y plazo) y ec_inv_mail_req (pedidos de factura por correo)
//     adv    ec_adv_requests (adelantos de quincena)            loan  ec_loan_requests (solicitudes de préstamo)
//     opp    ec_opp_interests (ofertas donde mostró interés)    space ec_space_log (solo lo que ella hizo o le hicieron, solo mientras es miembro)
//     notes ec_notes (una tarjeta por nota, lista, plan o evento de Notas; sin el texto)   cal ec_cal_events (un evento del Calendario: título y día)   tips ec_tip_saves y ec_tip_useful (consejos que guardó o marcó «Me sirvió»)
//     conn ec_conn_threads (una tarjeta por conversación, sin los mensajes) y ec_conn_ann_recipients (comunicados con «Enterado»)  (estos cuatro solo cuando el servicio está abierto para la persona)
//     biz    ec_person_links (negocios ligados) y ec_person_events (negocios quitados)
//     learn  ec_learn_seen (videos que marcó como vistos, de negocios que sigue ligados)
//     acct   ec_person_events (PIN, sesiones cerradas, foto, ícono, celular verificado)
//     dates  ec_person_events (la fecha especial que empezó: festiva o de SGN; solo registro, se escribe una vez desde endDatesRoutes.js)
//     chk    (2026-12-22) el CHECADOR en sus tres modos, solo lo PROPIO de la persona: chkp_punches y chkp_consents (personal), chkt_punches/chkt_members (como integrante de un grupo), chkt_groups/chkt_invites/chkt_members quitados (como dueña de un grupo),
//            chk_punches/chk_tt_requests/chk_consents por la liga ec_person_employee_links (de su negocio). Una tarjeta por checada (con su «quitada»), por pertenencia a un grupo, por grupo, por invitación y por solicitud de «tiempo por tiempo».
//            NUNCA lleva coordenadas ni la hora de lo que checó otra persona: el dueño de un grupo no ve aquí las checadas de sus integrantes (eso es de su pantalla Hoy/Horas).
//     note   los avisos de la campana (los arma endActivityRoutes.js con endNoticesRoutes.collect: no viven aquí)
//   Cada fuente da UNA tarjeta por cosa (un adelanto = una tarjeta que cambia de estado, no una por cambio) y devuelve CÓDIGOS y datos (kind, status, amountCents, params, steps): el idioma lo pone la página.
//   Las fechas se leen en el formato de cada tabla (ISO con «Z» o «2026-12-12 10:30:00») y salen SIEMPRE en UTC con «Z». «Por atender» (attn) = lo que pide una acción de la persona (ver `attn` de cada fuente).
// Lo único que ESCRIBE es logEvent (ec_person_events, hasta 1000 por persona, se borra con la cuenta) y la limpieza de «Borrar mis datos» (purgeKinds). Nunca lanza: un fallo al anotar no puede romper la acción de verdad.
//     (2026-12-22, «Actividad completa»): el observador de endActivityRecorder.js anota ahí lo que no deja huella en las tablas (editar, borrar, apagar, descargar, firmar…): fin, inv, notes, cal, tips, phr, conn, chk, trn, acct, biz y dates. El nombre de lo suyo lo lee labelOf (lista cerrada, solo de la persona).
// ---------------------------------------------------------------------------
// 2026-12-21 (Actividad como calendario y filtros): 'app' = App en el celular (aviso en un teléfono, ícono, nombre, instalación), 'phr' = la frase del día y 'upd' = actualizaciones del sistema; las dos últimas no viven en una tabla: las arma endActivityRoutes.js
// 2026-12-23: notes (Notas), cal (Calendario), tips (Consejos) y conn (Conecta) se suman a «Mis servicios»; GPS no está aquí porque todavía no guarda nada (es «Próximamente»)
// 'mkt' (Mercadito): desde la pieza 2 (2026-12-23) salen sus publicaciones (agregar, editar, quitar, mandar).
const CATS = ['fin', 'inv', 'adv', 'loan', 'opp', 'space', 'notes', 'cal', 'tips', 'conn', 'chk', 'trn', 'mkt', 'biz', 'learn', 'acct', 'app', 'dates', 'phr', 'upd', 'note'];
// Los SIETE TIPOS que ve la persona (cada uno con su color) y el SERVICIO de cada fuente (solo los de «Mis servicios»). Un tipo junta varias categorías; el tipo de un aviso de la campana se decide por su origen (endActivityRoutes.js)
const TYPES = ['sv', 'al', 'ce', 'fr', 'ac', 'pe', 'ap'];
const SVCS = ['fin', 'inv', 'space', 'loan', 'opp', 'notes', 'cal', 'tips', 'conn', 'chk', 'trn', 'mkt'];
const recorder = require('./endActivityRecorder');
// Lo que se anota en ec_person_events y a qué categoría pertenece (cualquier otro tipo se rechaza). Los kinds del observador (editar, borrar, descargar…) vienen de endActivityRecorder.js
const EVENT_CAT = {
    account_created: 'acct', pin_set: 'acct', pin_changed: 'acct', pin_reset_code: 'acct', pin_reset_support: 'acct', sessions_closed: 'acct', photo_set: 'acct', photo_removed: 'acct', photo_deleted: 'acct', lock_settings: 'acct', push_on: 'app', push_off: 'app', push_prefs: 'app', icon_set: 'app', icon_removed: 'app', phone_verified: 'acct', support_sent: 'acct', support_reply: 'acct', support_resolved: 'acct', support_reopened: 'acct', app_installed: 'app', app_renamed: 'app', profile_basic: 'acct', profile_about: 'acct', profile_invest: 'acct', profile_entity: 'acct',
    biz_linked: 'biz', biz_unlinked: 'biz',
    date_started: 'dates', // Novedades (2026-12-17): la fecha especial que empezó (festiva o de SGN); solo se mira
    ...recorder.KIND_CAT,
};
// Los kinds que salen de LEER una tabla (no de ec_person_events) o de la campana, y su categoría: junto con EVENT_CAT son TODOS los kinds que existen (Actividad recurrente los usa para saber cuáles se pueden juntar). space_* (Espacios) se reconoce por su prefijo
const TABLE_KIND_CAT = {
    fin_goal: 'fin', fin_income: 'fin', fin_expense: 'fin', inv_expense: 'inv', inv_mail: 'inv', adv_request: 'adv', loan_request: 'loan', opp_interest: 'opp', notes_item: 'notes', cal_event: 'cal', tip_saved: 'tips', tip_useful: 'tips',
    conn_thread: 'conn', conn_ack: 'conn', chk_punch: 'chk', chk_consent: 'chk', chk_team_member: 'chk', chk_team_group: 'chk', chk_team_invite: 'chk', chk_team_removed: 'chk', chk_tt: 'chk', learn_seen: 'learn',
    note_appt_confirmed: 'note', note_appt_cancelled: 'note', note_video: 'note', note_offer: 'note', phrase_daily: 'phr', system_update: 'upd',
};
const KIND_CAT = { ...TABLE_KIND_CAT, ...EVENT_CAT };
const catOfKind = (kind) => {
    const k = String(kind || '');
    if (Object.prototype.hasOwnProperty.call(KIND_CAT, k)) return KIND_CAT[k];
    return k.startsWith('note_space_') ? 'note' : k.startsWith('space_') ? 'space' : null;
};
const MAX_EVENTS = 1000; // (2026-12-22: eran 300; con «cada acción» una persona activa los llenaba en semanas)
const NO_LIMIT = '9999-12-31'; // «sin límite»: así guarda Facturas la fecha límite de lo que nunca vence
const SOON_DAYS = 7; // «por atender» en Facturas: el plazo se cierra en 7 días o menos

const isoA = (s) => (s ? `${String(s).slice(0, 19)}Z` : '');                       // «2026-12-12T10:30:00Z» (ya viene así) → igual
const isoB = (s) => (s ? `${String(s).slice(0, 19).replace(' ', 'T')}Z` : '');     // «2026-12-12 10:30:00» → «2026-12-12T10:30:00Z»
const toB = (iso) => String(iso).slice(0, 19).replace('T', ' ');
const dayNum = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : NaN; };
const addDays = (ymd, n) => new Date((dayNum(ymd) + n) * 86400000).toISOString().slice(0, 10);
const steps = (list) => list.filter((s) => s && s.at).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
const parseJson = (text) => { try { const v = text ? JSON.parse(text) : {}; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };

module.exports = function createEndActivityDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_events (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL,
            params     TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_events_person ON ec_person_events(person_id, created_at, id);
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

    // ---- lo único que se escribe ----
    // params: solo texto corto, números y sí/no (nada más se guarda); `at` solo para anotar algo que ya había pasado (p. ej. cuándo se ligó un negocio que ahora se quita)
    function logEvent(personId, kind, params, at) {
        try {
            const pid = Number(personId) || 0;
            if (!pid || !EVENT_CAT[kind]) return false;
            const clean = {};
            for (const [k, v] of Object.entries(params && typeof params === 'object' ? params : {})) {
                if (!/^[a-zA-Z]{1,20}$/.test(k)) continue;
                if (typeof v === 'string') clean[k] = v.replace(/\s+/g, ' ').trim().slice(0, 80);
                else if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
                else if (typeof v === 'boolean') clean[k] = v;
            }
            const stamp = typeof at === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(at) ? at : nowIso();
            db.prepare('INSERT INTO ec_person_events (person_id, kind, params, created_at) VALUES (?, ?, ?, ?)').run(pid, kind, Object.keys(clean).length ? JSON.stringify(clean) : '', stamp);
            db.prepare('DELETE FROM ec_person_events WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_person_events WHERE person_id = ? ORDER BY id DESC LIMIT ?)').run(pid, pid, MAX_EVENTS);
            return true;
        } catch { return false; }
    }

    // El nombre corto de algo SUYO, para que la tarjeta de un borrado diga «Borraste la nota Compras» y no solo «una nota». Lista CERRADA de consultas fijas (nunca se arma una consulta con lo que llega) y cada una exige que la
    // fila sea de esa persona; si no lo es, o la tabla no existe, o ya no está, devuelve ''. Solo lee.
    const LABELS = {
        note: 'SELECT title AS t FROM ec_notes WHERE id = @id AND person_id = @pid',
        note_cat: 'SELECT name AS t FROM ec_note_cats WHERE id = @id AND person_id = @pid',
        cal_event: 'SELECT title AS t FROM ec_cal_events WHERE id = @id AND person_id = @pid',
        fin_goal: 'SELECT name AS t FROM ec_fin_goals WHERE id = @id AND person_id = @pid',
        fin_item: 'SELECT name AS t FROM ec_fin_items WHERE id = @id AND person_id = @pid',
        chkp_place: 'SELECT name AS t FROM chkp_places WHERE id = @id AND person_id = @pid',
        mkt_item: 'SELECT name AS t FROM mkt_items WHERE id = @id AND person_id = @pid',
        chkt_group: 'SELECT name AS t FROM chkt_groups WHERE id = @id AND owner_person_id = @pid',
        chkt_group_any: 'SELECT g.name AS t FROM chkt_groups g WHERE g.id = @id AND (g.owner_person_id = @pid OR EXISTS (SELECT 1 FROM chkt_members m WHERE m.group_id = g.id AND m.person_id = @pid))',
        chkt_place: 'SELECT p.name AS t FROM chkt_places p JOIN chkt_groups g ON g.id = p.group_id WHERE p.id = @id AND g.owner_person_id = @pid',
        chkt_member: 'SELECT m.label AS t FROM chkt_members m JOIN chkt_groups g ON g.id = m.group_id WHERE m.id = @id AND g.owner_person_id = @pid',
        trn_plan: 'SELECT name AS t FROM ec_train_plans WHERE id = @id AND owner_id = @pid',
        class: 'SELECT name AS t FROM ec_person_classes WHERE id = @id AND person_id = @pid',
        date: 'SELECT name AS t FROM umbral_person_dates WHERE id = @id AND person_id = @pid',
    };
    function labelOf(table, personId, id) {
        try {
            const sql = Object.prototype.hasOwnProperty.call(LABELS, table) ? LABELS[table] : '';
            const pid = Number(personId) || 0; const rid = Number(id) || 0;
            if (!sql || !pid || !rid) return '';
            const row = prep(sql).get({ id: rid, pid });
            return row && typeof row.t === 'string' ? row.t : '';
        } catch { return ''; }
    }
    // «Borrar mis datos» de un servicio: los renglones viejos de ESE servicio se borran también (solo kinds de la lista cerrada EVENT_CAT)
    function purgeKinds(personId, kinds) {
        try {
            const pid = Number(personId) || 0;
            const list = (Array.isArray(kinds) ? kinds : []).filter((k) => Object.prototype.hasOwnProperty.call(EVENT_CAT, k));
            if (!pid || !list.length) return 0;
            return db.prepare(`DELETE FROM ec_person_events WHERE person_id = ? AND kind IN (${list.map(() => '?').join(', ')})`).run(pid, ...list).changes;
        } catch { return 0; }
    }

    // ---- las fuentes (una por tabla) ----
    // ts = expresión SQL de la hora del evento; key = expresión SQL del identificador estable (también desempata el orden); base = filtro de la persona (los «?» se llenan con baseArgs)
    const eventIn = (cat, pred) => Object.keys(EVENT_CAT).filter((k) => EVENT_CAT[k] === cat && (!pred || pred(k))).map((k) => `'${k}'`).join(', ');
    // Una fuente de lo que anota el observador: los renglones de ec_person_events de esa categoría (y, si hace falta, solo los kinds que cumplan `pred`)
    const evSource = (id, type, svc, cat, evCat, gate, pred, target) => ({ id, type, svc, cat, fmt: 'A', gate: gate || undefined, from: 'ec_person_events', base: `person_id = ? AND kind IN (${eventIn(evCat, pred)})`, baseArgs: (p) => [p], ts: 'created_at', key: "('ev:' || id)",
        select: 'id, kind, params', map: (r) => ({ kind: r.kind, attn: false, target: { service: target || svc || cat }, params: parseJson(r.params) }) });
    const SOURCES = [
        { id: 'fin_mov', type: 'sv', svc: 'fin', cat: 'fin', fmt: 'A', from: 'ec_fin_movements', base: "person_id = ? AND space_id IS NULL AND pair_id = ''", baseArgs: (p) => [p], ts: 'created_at', key: "('fin:' || id)",
            select: 'id, kind, amount_cents, category, account, note, occurred_on, has_receipt',
            map: (r) => ({ kind: r.kind === 'income' ? 'fin_income' : 'fin_expense', amountCents: r.amount_cents, attn: false, target: { service: 'fin' }, params: { category: r.category, account: r.account, note: r.note || '', date: r.occurred_on, receipt: !!r.has_receipt } }) },
        { id: 'fin_goal', type: 'sv', svc: 'fin', cat: 'fin', fmt: 'A', from: 'ec_fin_goals', base: 'person_id = ? AND space_id IS NULL', baseArgs: (p) => [p], ts: 'created_at', key: "('fing:' || id)",
            select: 'id, name, target_cents, saved_cents',
            map: (r) => ({ kind: 'fin_goal', amountCents: r.target_cents, attn: false, target: { service: 'fin' }, params: { name: r.name, savedCents: r.saved_cents } }) },
        // Facturas: la tarjeta cambia de hora cuando la persona la toca (updated_at). «Por atender»: sigue por pedir/pedida y el plazo se cierra en ≤7 días (los «sin límite» no cuentan), o tiene un problema.
        { id: 'inv_exp', type: 'sv', svc: 'inv', cat: 'inv', fmt: 'A', from: 'ec_inv_expenses', base: 'person_id = ?', baseArgs: (p) => [p], ts: 'COALESCE(updated_at, created_at)', key: "('inv:' || id)",
            select: 'id, amount_cents, category, status, purchased_on, deadline_on, requested_at, invoiced_at, created_at, updated_at, problem',
            // Cuenta › Notificaciones › «Facturas» apagada (ctx.invoiceAttn === false): la factura sigue en el historial pero ya no «pide atención» ni cuenta en el número
            attn: (ctx) => (ctx.invoiceAttn === false ? { sql: '0', args: [] } : { sql: `(status IN ('to_request', 'requested') AND deadline_on <> '${NO_LIMIT}' AND deadline_on >= ? AND deadline_on <= ?) OR status = 'problem'`, args: [ctx.today, ctx.soon] }),
            map: (r, ctx) => {
                const open = r.status === 'to_request' || r.status === 'requested';
                const noLimit = r.deadline_on === NO_LIMIT || !r.deadline_on;
                const daysLeft = open && !noLimit ? Math.round(dayNum(r.deadline_on) - dayNum(ctx.today)) : null;
                const attn = ctx.invoiceAttn !== false && ((open && !noLimit && r.deadline_on >= ctx.today && r.deadline_on <= ctx.soon) || r.status === 'problem');
                return {
                    kind: 'inv_expense', amountCents: r.amount_cents, status: r.status, attn, target: { service: 'inv' }, refId: r.id,
                    params: { category: r.category, purchasedOn: r.purchased_on, deadline: noLimit ? '' : r.deadline_on, daysLeft, problems: r.problem ? String(r.problem).split(',').slice(0, 5) : [] },
                    steps: steps([{ code: 'inv_created', at: isoA(r.created_at) }, { code: 'inv_requested', at: isoA(r.requested_at) }, { code: 'inv_invoiced', at: isoA(r.invoiced_at) },
                        r.status === 'problem' || r.status === 'no_invoice' ? { code: `inv_${r.status}`, at: isoA(r.updated_at || r.created_at) } : null]),
                };
            } },
        { id: 'inv_mail', type: 'sv', svc: 'inv', cat: 'inv', fmt: 'A', from: 'ec_inv_mail_req', base: 'person_id = ?', baseArgs: (p) => [p], ts: 'created_at', key: "('invm:' || id)",
            select: 'id, expense_id, state, stop_reason, created_at, first_sent_at, stopped_at',
            map: (r) => ({
                kind: 'inv_mail', status: r.state, attn: false, target: { service: 'inv' }, params: { reason: r.stop_reason || '', sent: !!r.first_sent_at },
                steps: steps([{ code: 'mail_created', at: isoA(r.created_at) }, { code: 'mail_sent', at: isoA(r.first_sent_at) }, { code: 'mail_stopped', at: isoA(r.stopped_at) }]),
            }) },
        // Adelanto de quincena (hora en formato «B»): la hora de la tarjeta es la del último cambio
        { id: 'adv', type: 'sv', svc: 'loan', cat: 'adv', fmt: 'B', from: 'ec_adv_requests', base: 'person_id = ?', baseArgs: (p) => [p],
            ts: 'MAX(requested_at, COALESCE(decided_at, requested_at), COALESCE(deducted_at, requested_at), COALESCE(cancelled_at, requested_at))', key: "('adv:' || id)",
            select: 'id, status, amount_pesos, cost_pesos, pay_date, requested_at, decided_at, deducted_at, cancelled_at',
            map: (r) => ({
                kind: 'adv_request', amountCents: r.amount_pesos * 100, status: r.status, attn: false, target: { service: 'adv' }, params: { payDate: r.pay_date, costCents: r.cost_pesos * 100 },
                steps: steps([{ code: 'adv_requested', at: isoB(r.requested_at) }, { code: r.status === 'rejected' ? 'adv_rejected' : 'adv_approved', at: isoB(r.decided_at) }, { code: 'adv_deducted', at: isoB(r.deducted_at) }, { code: 'adv_cancelled', at: isoB(r.cancelled_at) }]),
            }) },
        // Préstamos con aliado. «Por atender»: con atraso (la persona tiene que pagar)
        { id: 'loan', type: 'sv', svc: 'loan', cat: 'loan', fmt: 'B', from: 'ec_loan_requests', base: 'person_id = ?', baseArgs: (p) => [p],
            ts: 'MAX(requested_at, COALESCE(reviewed_at, requested_at), COALESCE(human_review_at, requested_at), COALESCE(decided_at, requested_at), COALESCE(deposited_at, requested_at), COALESCE(closed_at, requested_at), COALESCE(cancelled_at, requested_at))', key: "('loan:' || id)",
            select: 'id, status, ally_name, amount_pesos, terms, cuota_pesos, requested_at, reviewed_at, human_review_at, decided_at, deposited_at, closed_at, cancelled_at',
            attn: () => ({ sql: "status = 'late'", args: [] }),
            map: (r) => ({
                kind: 'loan_request', amountCents: r.amount_pesos * 100, status: r.status, attn: r.status === 'late', target: { service: 'loan' }, params: { allyName: r.ally_name || '', terms: r.terms, cuotaCents: r.cuota_pesos * 100 },
                steps: steps([{ code: 'loan_requested', at: isoB(r.requested_at) }, { code: 'loan_review', at: isoB(r.human_review_at || r.reviewed_at) }, { code: r.status === 'rejected' ? 'loan_rejected' : 'loan_approved', at: isoB(r.decided_at) },
                    { code: 'loan_deposited', at: isoB(r.deposited_at) }, { code: 'loan_paid', at: r.status === 'paid' ? isoB(r.closed_at) : '' }, { code: 'loan_cancelled', at: isoB(r.cancelled_at) }]),
            }) },
        // Oportunidades: ofertas donde mostró interés. «Por atender»: la invitaron a conversar
        { id: 'opp', type: 'sv', svc: 'opp', cat: 'opp', fmt: 'A', from: 'ec_opp_interests i JOIN ec_opp_offers o ON o.id = i.offer_id', base: 'i.person_id = ?', baseArgs: (p) => [p],
            ts: 'MAX(i.created_at, COALESCE(i.updated_at, i.created_at), COALESCE(i.handled_at, i.created_at))', key: "('opp:' || i.id)",
            select: 'i.id AS id, i.status AS status, i.amount_cents AS amount_cents, i.created_at AS created_at, i.updated_at AS updated_at, i.handled_at AS handled_at, o.name AS offer_name, o.issuer_name AS issuer_name',
            attn: () => ({ sql: "i.status = 'invited'", args: [] }),
            map: (r) => ({
                kind: 'opp_interest', amountCents: r.amount_cents, status: r.status, attn: r.status === 'invited', target: { service: 'opp' }, params: { offerName: r.offer_name, issuerName: r.issuer_name },
                steps: steps([{ code: 'opp_interest', at: isoA(r.created_at) }, r.status === 'interest' ? null : { code: `opp_${r.status}`, at: isoA(r.status === 'withdrawn' ? (r.updated_at || r.handled_at) : (r.handled_at || r.updated_at)) }]),
            }) },
        // Espacios: solo lo que la persona hizo (actor) o le hicieron (subject), y solo mientras fue miembro (como su historial: hasta que salió o la quitaron). Sin nombres de otras personas.
        { id: 'space', type: 'sv', svc: 'space', cat: 'space', fmt: 'B', gate: (ctx) => !!ctx.spacesVisible,
            from: 'ec_space_log l JOIN ec_space_members m ON m.space_id = l.space_id JOIN ec_space_spaces s ON s.id = l.space_id',
            base: "m.person_id = ? AND (l.actor_id = ? OR l.subject_id = ?) AND (m.status = 'active' OR m.left_at IS NULL OR l.at <= m.left_at)", baseArgs: (p) => [p, p, p], ts: 'l.at', key: "('sp:' || l.id)",
            select: 'l.id AS id, l.kind AS kind, l.actor_id AS actor_id, l.subject_id AS subject_id, l.detail AS detail, l.space_id AS space_id, s.name AS space_name, s.currency AS space_currency',
            map: (r, ctx) => {
                const mine = r.actor_id === ctx.personId;
                const d = parseJson(r.detail);
                return {
                    kind: `space_${r.kind}`, attn: false, target: { service: 'space', id: r.space_id },
                    amountCents: mine && Number.isFinite(d.amountCents) ? d.amountCents : undefined,
                    params: { spaceId: r.space_id, spaceName: r.space_name, currency: r.space_currency || 'MXN', mine, aboutMe: r.subject_id === ctx.personId },
                };
            } },
        // Notas, Calendario, Consejos y Conecta (2026-12-23): solo lo que cada servicio YA guarda con su hora; nada de textos ni de mensajes. Cada uno solo sale si el servicio está abierto para la persona (ctx.notesVisible…).
        // La hora se corta a segundos («…Z») para que el cursor de «Mostrar más» no repita tarjetas cuando la tabla guarda milisegundos.
        // Notas: una tarjeta por nota/lista/plan/evento (la hora es la del último cambio); «made» = nunca se ha vuelto a guardar (se dice «Creaste» y no «Cambiaste»). Solo las PROPIAS (person_id): lo que otra persona comparte no es actividad de esta
        { id: 'notes', type: 'sv', svc: 'notes', cat: 'notes', fmt: 'A', gate: (ctx) => !!ctx.notesVisible, from: 'ec_notes', base: 'person_id = ?', baseArgs: (p) => [p], ts: "(substr(updated_at, 1, 19) || 'Z')", key: "('nt:' || id)",
            select: 'id, kind, title, status, created_at, updated_at',
            map: (r) => ({ kind: 'notes_item', status: r.status, attn: false, target: { service: 'notes' }, params: { title: r.title || '', nkind: r.kind, made: String(r.created_at).slice(0, 19) === String(r.updated_at).slice(0, 19) } }) },
        { id: 'cal', type: 'sv', svc: 'cal', cat: 'cal', fmt: 'A', gate: (ctx) => !!ctx.calendarVisible, from: 'ec_cal_events', base: 'person_id = ?', baseArgs: (p) => [p], ts: "(substr(updated_at, 1, 19) || 'Z')", key: "('ca:' || id)",
            select: 'id, title, day, end_day, start_time, created_at, updated_at',
            map: (r) => ({ kind: 'cal_event', attn: false, target: { service: 'cal' }, params: { title: r.title || '', day: r.day, endDay: r.end_day || '', time: r.start_time || '', made: String(r.created_at).slice(0, 19) === String(r.updated_at).slice(0, 19) } }) },
        // Consejos: lo que la persona HIZO (guardar, «Me sirvió»); solo de consejos que siguen publicados. Lo que leyó no entra: la tabla guarda nada más los últimos y los reescribe cada vez
        { id: 'tip_save', type: 'sv', svc: 'tips', cat: 'tips', fmt: 'A', gate: (ctx) => !!ctx.tipsVisible, from: 'ec_tip_saves s JOIN umbral_tips t ON t.id = s.tip_id', base: "s.person_id = ? AND t.status = 'published'", baseArgs: (p) => [p], ts: 's.at', key: "('tps:' || s.tip_id)",
            select: 's.tip_id AS id, t.title_es AS title_es, t.title_en AS title_en',
            map: (r) => ({ kind: 'tip_saved', attn: false, target: { service: 'tips' }, params: { titleEs: r.title_es || '', titleEn: r.title_en || '' } }) },
        { id: 'tip_useful', type: 'sv', svc: 'tips', cat: 'tips', fmt: 'A', gate: (ctx) => !!ctx.tipsVisible, from: 'ec_tip_useful u JOIN umbral_tips t ON t.id = u.tip_id', base: "u.person_id = ? AND t.status = 'published'", baseArgs: (p) => [p], ts: 'u.at', key: "('tpu:' || u.tip_id)",
            select: 'u.tip_id AS id, t.title_es AS title_es, t.title_en AS title_en',
            map: (r) => ({ kind: 'tip_useful', attn: false, target: { service: 'tips' }, params: { titleEs: r.title_es || '', titleEn: r.title_en || '' } }) },
        // Conecta (hoy APAGADO para todas las personas: la puerta es ctx.connectVisible): una tarjeta por conversación con un negocio (la hora es la del último mensaje; NUNCA el texto) y una por cada comunicado donde dio «Enterado». Los negocios que bloqueó no salen.
        { id: 'conn_thread', type: 'sv', svc: 'conn', cat: 'conn', fmt: 'A', gate: (ctx) => !!ctx.connectVisible, from: 'ec_conn_threads', base: 'person_id = ? AND client_id NOT IN (SELECT client_id FROM ec_conn_blocks WHERE person_id = ?)', baseArgs: (p) => [p, p], ts: 'last_at', key: "('cn:' || id)",
            select: 'id, client_id',
            map: (r) => ({ kind: 'conn_thread', attn: false, target: { service: 'conn' }, params: {}, clientId: r.client_id }) },
        { id: 'conn_ack', type: 'sv', svc: 'conn', cat: 'conn', fmt: 'A', gate: (ctx) => !!ctx.connectVisible, from: 'ec_conn_ann_recipients r JOIN ec_conn_announcements a ON a.id = r.announcement_id', base: "r.person_id = ? AND r.enterado_at <> '' AND a.client_id NOT IN (SELECT client_id FROM ec_conn_blocks WHERE person_id = ?)", baseArgs: (p) => [p, p], ts: 'r.enterado_at', key: "('cna:' || a.id)",
            select: 'a.id AS id, a.client_id AS client_id',
            map: (r) => ({ kind: 'conn_ack', attn: false, target: { service: 'conn' }, params: {}, clientId: r.client_id }) },
        // CHECADOR (2026-12-22). Cada fuente se abre solo si ese modo está encendido para la persona (ctx.chkpVisible / chktVisible / chkbVisible). La hora es la REAL de la checada (UTC, cortada a segundos); jamás coordenadas.
        // Personal: una tarjeta por checada (entrada, salida, descanso); si la quitó (Deshacer) la MISMA tarjeta dice «Quitada» y guarda esa hora como paso. «abrió la app» (kind open) no es una acción de la persona y no sale.
        { id: 'chkp_punch', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chkpVisible, from: 'chkp_punches p LEFT JOIN chkp_places pl ON pl.id = p.place_id',
            base: "p.person_id = ? AND p.kind IN ('in', 'out', 'break_start', 'break_end') AND p.flags <> 'extra'", baseArgs: (p) => [p], ts: "(substr(p.at_utc, 1, 19) || 'Z')", key: "('chp:' || p.id)",
            select: 'p.id AS id, p.kind AS pk, p.meal AS meal, p.inside AS inside, p.at_utc AS at_utc, p.voided_at AS voided_at, pl.name AS place',
            map: (r) => ({ kind: 'chk_punch', status: r.voided_at ? 'voided' : 'ok', attn: false, target: { service: 'chk' }, params: { mode: 'p', pk: r.pk, meal: !!r.meal, place: r.inside === 1 && r.place ? String(r.place).slice(0, 60) : '', outside: r.inside === 0 },
                steps: steps([{ code: 'chk_punched', at: isoA(r.at_utc) }, r.voided_at ? { code: 'chk_voided', at: isoA(r.voided_at) } : null]) }) },
        { id: 'chkp_consent', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chkpVisible, from: 'chkp_consents', base: 'person_id = ?', baseArgs: (p) => [p], ts: "(substr(at_utc, 1, 19) || 'Z')", key: "('chpc:' || person_id)",
            select: 'person_id AS id',
            map: () => ({ kind: 'chk_consent', attn: false, target: { service: 'chk' }, params: { mode: 'p' } }) },
        // Como INTEGRANTE de un grupo: sus propias checadas (con el nombre del grupo) y su pertenencia (una tarjeta por grupo: se unió, salió o la quitaron). Solo lo suyo: ningún integrante ve a otro.
        { id: 'chkt_punch', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chktVisible, from: 'chkt_punches p JOIN chkt_members m ON m.id = p.member_id JOIN chkt_groups g ON g.id = p.group_id',
            base: "m.person_id = ? AND p.kind IN ('in', 'out', 'break_start', 'break_end')", baseArgs: (p) => [p], ts: "(substr(p.at_utc, 1, 19) || 'Z')", key: "('cht:' || p.id)",
            select: 'p.id AS id, p.kind AS pk, p.meal AS meal, p.inside AS inside, p.at_utc AS at_utc, p.voided_at AS voided_at, g.name AS gname',
            map: (r) => ({ kind: 'chk_punch', status: r.voided_at ? 'voided' : 'ok', attn: false, target: { service: 'chk' }, params: { mode: 't', pk: r.pk, meal: !!r.meal, group: String(r.gname || '').slice(0, 60), outside: r.inside === 0 },
                steps: steps([{ code: 'chk_punched', at: isoA(r.at_utc) }, r.voided_at ? { code: 'chk_voided', at: isoA(r.voided_at) } : null]) }) },
        { id: 'chkt_member', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chktVisible, from: 'chkt_members m JOIN chkt_groups g ON g.id = m.group_id', base: 'm.person_id = ?', baseArgs: (p) => [p],
            ts: "(substr(CASE WHEN m.left_at <> '' THEN m.left_at ELSE m.joined_at END, 1, 19) || 'Z')", key: "('chtm:' || m.id)",
            select: 'm.id AS id, m.state AS state, g.name AS gname, m.joined_at AS joined_at, m.left_at AS left_at',
            map: (r) => ({ kind: 'chk_team_member', status: r.state, attn: false, target: { service: 'chk' }, params: { group: String(r.gname || '').slice(0, 60) },
                steps: steps([{ code: 'chk_joined', at: isoA(r.joined_at) }, r.state !== 'active' && r.left_at ? { code: r.state === 'removed' ? 'chk_removed' : 'chk_left', at: isoA(r.left_at) } : null]) }) },
        // Como DUEÑA de un grupo: el grupo, sus invitaciones (el código nunca sale; solo el nombre que ELLA le puso a la persona) y a quién quitó. Lo que checó cada integrante NO entra aquí.
        { id: 'chkt_group', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chktVisible, from: 'chkt_groups g', base: 'g.owner_person_id = ?', baseArgs: (p) => [p], ts: "(substr(MAX(g.created_at, g.updated_at), 1, 19) || 'Z')", key: "('chtg:' || g.id)",
            select: 'g.id AS id, g.name AS name, g.created_at AS created_at, g.updated_at AS updated_at',
            map: (r) => ({ kind: 'chk_team_group', attn: false, target: { service: 'chk' }, params: { name: String(r.name || '').slice(0, 60), made: String(r.created_at).slice(0, 19) === String(r.updated_at).slice(0, 19) } }) },
        { id: 'chkt_invite', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chktVisible, from: 'chkt_invites i JOIN chkt_groups g ON g.id = i.group_id', base: 'g.owner_person_id = ?', baseArgs: (p) => [p],
            ts: "(substr(MAX(i.created_at, i.used_at, i.revoked_at), 1, 19) || 'Z')", key: "('chti:' || i.id)",
            select: 'i.id AS id, i.label AS label, g.name AS gname, i.created_at AS created_at, i.expires_at AS expires_at, i.used_at AS used_at, i.revoked_at AS revoked_at',
            map: (r, ctx) => {
                const status = r.used_at ? 'used' : r.revoked_at ? 'revoked' : (r.expires_at && r.expires_at <= ctx.nowIso ? 'expired' : 'open');
                return { kind: 'chk_team_invite', status, attn: false, target: { service: 'chk' }, params: { group: String(r.gname || '').slice(0, 60), label: String(r.label || '').slice(0, 60) },
                    steps: steps([{ code: 'chk_invite_created', at: isoA(r.created_at) }, r.used_at ? { code: 'chk_invite_used', at: isoA(r.used_at) } : null, r.revoked_at ? { code: 'chk_invite_revoked', at: isoA(r.revoked_at) } : null]) };
            } },
        { id: 'chkt_removed', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chktVisible, from: 'chkt_members m JOIN chkt_groups g ON g.id = m.group_id', base: "g.owner_person_id = ? AND m.state = 'removed' AND m.left_at <> ''", baseArgs: (p) => [p],
            ts: "(substr(m.left_at, 1, 19) || 'Z')", key: "('chtr:' || m.id)", select: 'm.id AS id, m.label AS label, g.name AS gname',
            map: (r) => ({ kind: 'chk_team_removed', attn: false, target: { service: 'chk' }, params: { group: String(r.gname || '').slice(0, 60), label: String(r.label || '').slice(0, 60) } }) },
        // De su NEGOCIO (cuando ligó su Umbral con su cuenta de empleado): solo sus propias checadas y sus solicitudes de «tiempo por tiempo» (minutos y día, nunca el texto de la respuesta). Si su negocio corrigió una checada (fixed_by) la tarjeta lo dice.
        { id: 'chkb_punch', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chkbVisible, from: 'chk_punches p JOIN ec_person_employee_links l ON l.user_id = p.user_id AND l.client_id = p.client_id JOIN clients c ON c.id = p.client_id',
            base: "l.person_id = ? AND p.kind IN ('in', 'out', 'break_start', 'break_end')", baseArgs: (p) => [p], ts: "(substr(p.at_utc, 1, 19) || 'Z')", key: "('chb:' || p.id)",
            select: 'p.id AS id, p.kind AS pk, p.inside AS inside, p.at_utc AS at_utc, p.voided_at AS voided_at, p.fixed_by AS fixed_by, c.company_name AS biz',
            map: (r) => ({ kind: 'chk_punch', status: r.voided_at ? 'voided' : 'ok', attn: false, target: { service: 'chk' }, params: { mode: 'b', pk: r.pk, business: String(r.biz || '').slice(0, 60), outside: r.inside === 0, fixed: !!r.fixed_by },
                steps: steps([{ code: 'chk_punched', at: isoA(r.at_utc) }, r.voided_at ? { code: 'chk_voided', at: isoA(r.voided_at) } : null]) }) },
        { id: 'chkb_tt', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chkbVisible, from: 'chk_tt_requests t JOIN ec_person_employee_links l ON l.user_id = t.user_id AND l.client_id = t.client_id JOIN clients c ON c.id = t.client_id',
            base: 'l.person_id = ?', baseArgs: (p) => [p], ts: "(substr(MAX(t.asked_at, t.decided_at), 1, 19) || 'Z')", key: "('chbt:' || t.id)",
            select: 't.id AS id, t.status AS status, t.day AS day, t.minutes AS minutes, t.asked_at AS asked_at, t.decided_at AS decided_at, c.company_name AS biz',
            map: (r) => ({ kind: 'chk_tt', status: r.status, attn: false, target: { service: 'chk' }, params: { business: String(r.biz || '').slice(0, 60), day: r.day, minutes: r.minutes },
                steps: steps([{ code: 'chk_tt_asked', at: isoA(r.asked_at) }, r.decided_at ? { code: `chk_tt_${r.status === 'pending' ? 'asked' : r.status}`, at: isoA(r.decided_at) } : null]) }) },
        { id: 'chkb_consent', type: 'sv', svc: 'chk', cat: 'chk', fmt: 'A', gate: (ctx) => !!ctx.chkbVisible, from: 'chk_consents k JOIN ec_person_employee_links l ON l.user_id = k.user_id AND l.client_id = k.client_id JOIN clients c ON c.id = k.client_id',
            base: 'l.person_id = ?', baseArgs: (p) => [p], ts: "(substr(k.at_utc, 1, 19) || 'Z')", key: "('chbc:' || k.user_id)",
            select: 'k.user_id AS id, c.company_name AS biz',
            map: (r) => ({ kind: 'chk_consent', attn: false, target: { service: 'chk' }, params: { mode: 'b', business: String(r.biz || '').slice(0, 60) } }) },
        // Negocios ligados (los que ya se quitaron quedan en ec_person_events)
        { id: 'biz_link', type: 'al', svc: '', cat: 'biz', fmt: 'A', from: 'ec_person_links', base: 'person_id = ?', baseArgs: (p) => [p], ts: 'created_at', key: "('biz:' || id)",
            select: 'id, client_id',
            map: (r) => ({ kind: 'biz_linked', attn: false, target: { service: 'biz' }, params: { linkId: r.id }, clientId: r.client_id }) },
        { id: 'biz_ev', type: 'al', svc: '', cat: 'biz', fmt: 'A', from: 'ec_person_events', base: `person_id = ? AND kind IN (${eventIn('biz')})`, baseArgs: (p) => [p], ts: 'created_at', key: "('ev:' || id)",
            select: 'id, kind, params',
            map: (r) => ({ kind: r.kind, attn: false, target: { service: 'biz' }, params: parseJson(r.params) }) },
        // Aprender: los videos que marcó como vistos (solo de negocios que sigue teniendo ligados y que no ocultaron el video)
        { id: 'learn', type: 'al', svc: '', cat: 'learn', fmt: 'B', gate: (ctx) => !!ctx.learnVisible,
            from: 'ec_learn_seen s JOIN ec_learn_videos v ON v.id = s.video_id',
            base: 's.person_id = ? AND v.hidden = 0 AND v.client_id IN (SELECT client_id FROM ec_person_links WHERE person_id = ?)', baseArgs: (p) => [p, p], ts: 's.seen_at', key: "('ln:' || s.video_id)",
            select: 's.video_id AS id, v.title AS title',
            map: (r) => ({ kind: 'learn_seen', attn: false, target: { service: 'learn' }, params: { title: r.title } }) },
        // Celebraciones (2026-12-21: vuelven como tipo FILTRABLE y apagado de entrada): el registro de «la fecha especial que empezó», anotado una sola vez cuando la persona la vio en Novedades (kind date_started)
        { id: 'dates_ev', type: 'ce', svc: '', cat: 'dates', fmt: 'A', from: 'ec_person_events', base: `person_id = ? AND kind IN (${eventIn('dates')})`, baseArgs: (p) => [p], ts: 'created_at', key: "('ev:' || id)",
            select: 'id, kind, params',
            map: (r) => ({ kind: r.kind, attn: false, target: { service: 'dates' }, params: parseJson(r.params) }) },
        // Mi perfil (pe): cuenta, PIN, foto, «Sobre mí», razones sociales, soporte… y App en el celular (ap): avisos del teléfono, ícono, nombre, instalación. Las dos salen de ec_person_events, separadas por tipo de registro
        { id: 'acct_ev', type: 'pe', svc: '', cat: 'acct', fmt: 'A', from: 'ec_person_events', base: `person_id = ? AND kind IN (${eventIn('acct')})`, baseArgs: (p) => [p], ts: 'created_at', key: "('ev:' || id)",
            select: 'id, kind, params',
            map: (r) => ({ kind: r.kind, attn: false, target: { service: 'acct' }, params: parseJson(r.params) }) },
        { id: 'app_ev', type: 'ap', svc: '', cat: 'app', fmt: 'A', from: 'ec_person_events', base: `person_id = ? AND kind IN (${eventIn('app')})`, baseArgs: (p) => [p], ts: 'created_at', key: "('ev:' || id)",
            select: 'id, kind, params',
            map: (r) => ({ kind: r.kind, attn: false, target: { service: 'app' }, params: parseJson(r.params) }) },
        // «Actividad completa» (2026-12-22): lo que la persona hizo en cada servicio y no deja huella en sus tablas (editar, borrar, descargar, firmar…), anotado por el observador (endActivityRecorder.js). Una tarjeta por renglón, sin
        // montos ni ubicaciones. Cada servicio sale SOLO si está abierto para la persona (la misma puerta que sus pantallas); Finanzas y Facturas, como sus otras tarjetas, siguen saliendo con lo que ya hizo.
        evSource('ev_fin', 'sv', 'fin', 'fin', 'fin'),
        evSource('ev_inv', 'sv', 'inv', 'inv', 'inv'),
        evSource('ev_notes', 'sv', 'notes', 'notes', 'notes', (ctx) => !!ctx.notesVisible),
        evSource('ev_cal', 'sv', 'cal', 'cal', 'cal', (ctx) => !!ctx.calendarVisible),
        evSource('ev_tips', 'sv', 'tips', 'tips', 'tips', (ctx) => !!ctx.tipsVisible),
        evSource('ev_mkt', 'sv', 'mkt', 'mkt', 'mkt', (ctx) => !!ctx.mktVisible),
        evSource('ev_conn', 'sv', 'conn', 'conn', 'conn', (ctx) => !!ctx.connectVisible),
        evSource('ev_trn', 'sv', 'trn', 'trn', 'trn', (ctx) => !!ctx.trainVisible),
        evSource('ev_space', 'sv', 'space', 'space', 'space', (ctx) => !!ctx.spacesVisible),
        evSource('ev_chkp', 'sv', 'chk', 'chk', 'chk', (ctx) => !!ctx.chkpVisible, (k) => k.startsWith('chkp_') || k.startsWith('chkw_')),
        evSource('ev_chkt', 'sv', 'chk', 'chk', 'chk', (ctx) => !!ctx.chktVisible, (k) => k.startsWith('chkt_')),
        evSource('ev_chkb', 'sv', 'chk', 'chk', 'chk', (ctx) => !!ctx.chkbVisible || !!ctx.chkpVisible, (k) => k.startsWith('chk_job_')), // «Mis empleos»: agregar o quitar un empleo
        evSource('ev_phr', 'fr', '', 'phr', 'phr', null, null, 'dates'),
    ];

    const cache = new Map();
    const prep = (sql) => { let st = cache.get(sql); if (!st) { st = db.prepare(sql); if (cache.size > 300) cache.clear(); cache.set(sql, st); } return st; };
    const conv = (src, iso) => (src.fmt === 'B' ? toB(iso) : iso);
    function where(src, personId, o) {
        const parts = [src.base]; const args = src.baseArgs(personId);
        if (o.since) { parts.push(`${src.ts} >= ?`); args.push(conv(src, o.since)); }
        if (o.until) { parts.push(`${src.ts} < ?`); args.push(conv(src, o.until)); } // «hasta» (sin incluirlo): lo usan Mes, Semana y las fechas a elegir
        if (o.before) { const t = conv(src, o.before.ts); parts.push(`(${src.ts} < ? OR (${src.ts} = ? AND ${src.key} < ?))`); args.push(t, t, o.before.key); }
        if (src.attn && o.attn !== 'all') { const a = src.attn(o.ctx); parts.push(o.attn === 'only' ? `COALESCE((${a.sql}), 0)` : `NOT COALESCE((${a.sql}), 0)`); args.push(...a.args); }
        return { sql: parts.join(' AND '), args };
    }
    // Los servicios (o.svcs) solo recortan lo del tipo «Mis servicios»: los demás tipos no tienen servicio
    const typeOk = (type, svc, o) => (!o.types || o.types.includes(type)) && !(type === 'sv' && o.svcs && o.svcs.length && !o.svcs.includes(svc));
    const usable = (src, o) => (!o.cats || o.cats.includes(src.cat)) && typeOk(src.type, src.svc, o) && (!src.gate || src.gate(o.ctx)) && !(o.attn === 'only' && !src.attn);

    // Las tarjetas más nuevas de cada fuente (hasta `limit` de cada una), ya juntas y ordenadas de la más nueva a la más vieja.
    //   o = { cats?: [...], since?: ISO, before?: { ts, key }, attn: 'all'|'only'|'exclude', limit, ctx: { personId, today, soon, spacesVisible, learnVisible } }
    function list(personId, o) {
        const out = []; let capped = false;
        for (const src of SOURCES) {
            if (!usable(src, o)) continue;
            const w = where(src, personId, o);
            const rows = prep(`SELECT ${src.select}, ${src.ts} AS _ts, ${src.key} AS _key FROM ${src.from} WHERE ${w.sql} ORDER BY ${src.ts} DESC, ${src.key} DESC LIMIT ?`).all(...w.args, o.limit);
            if (rows.length >= o.limit) capped = true;
            for (const r of rows) {
                const ev = src.map(r, o.ctx);
                out.push({ ...ev, key: r._key, cat: src.cat, type: src.type, svc: src.svc, at: src.fmt === 'B' ? isoB(r._ts) : isoA(r._ts), attn: o.attn === 'only' ? true : o.attn === 'exclude' ? false : !!ev.attn });
            }
        }
        out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : (a.key < b.key ? 1 : a.key > b.key ? -1 : 0)));
        if (capped) out.capped = true; // alguna fuente llegó a su tope: hay más atrás (Actividad recurrente no junta nada cuando pasa)
        return out;
    }
    // Cuántas tarjetas hay por categoría: n = «anteriores» (dentro del periodo) y attn = «por atender» (sin periodo). Las de la campana (note) las suma la ruta.
    function counts(personId, o) {
        const by = {};
        for (const cat of CATS) by[cat] = { n: 0, attn: 0 };
        for (const src of SOURCES) {
            if (o.cats && !o.cats.includes(src.cat)) continue;
            if (!typeOk(src.type, src.svc, o)) continue;
            if (src.gate && !src.gate(o.ctx)) continue;
            const wn = where(src, personId, { since: o.since, until: o.until, attn: 'exclude', ctx: o.ctx });
            by[src.cat].n += prep(`SELECT COUNT(*) AS n FROM ${src.from} WHERE ${wn.sql}`).get(...wn.args).n;
            if (src.attn) {
                const wa = where(src, personId, { attn: 'only', ctx: o.ctx });
                by[src.cat].attn += prep(`SELECT COUNT(*) AS n FROM ${src.from} WHERE ${wa.sql}`).get(...wa.args).n;
            }
        }
        return by;
    }
    // Cuántas tarjetas hay por DÍA y por TIPO (2026-12-21, vista «Año» y «Este día en otros años»): SOLO cuentas, nunca la lista. `localDay(iso)` dice a qué día de la persona cae cada hora (la pone la ruta, con la zona horaria del aparato).
    //   o = { cats?, types?, svcs?, since?, until?, attn: 'all'|'only', ctx } → { 'YYYY-MM-DD': { sv: n, al: n, … } }. Son las MISMAS fuentes y filtros que list(): lo contado aquí es lo que sale en la lista de ese periodo.
    function dayCounts(personId, o, localDay) {
        const out = {};
        for (const src of SOURCES) {
            if (!usable(src, o)) continue;
            const w = where(src, personId, o);
            const rows = prep(`SELECT ${src.ts} AS _ts FROM ${src.from} WHERE ${w.sql}`).all(...w.args);
            for (const r of rows) {
                const iso = src.fmt === 'B' ? isoB(r._ts) : isoA(r._ts);
                const day = iso ? localDay(iso) : '';
                if (!day) continue;
                const slot = out[day] || (out[day] = {});
                slot[src.type] = (slot[src.type] || 0) + 1;
            }
        }
        return out;
    }
    // La hora más vieja y la más nueva de TODO lo que tiene la persona (sin filtros): de ahí salen los años que se pueden comparar. { first, last } en UTC («» si no hay nada)
    function span(personId, ctx) {
        let first = ''; let last = '';
        for (const src of SOURCES) {
            if (src.gate && !src.gate(ctx)) continue;
            const row = prep(`SELECT MIN(${src.ts}) AS a, MAX(${src.ts}) AS b FROM ${src.from} WHERE ${src.base}`).get(...src.baseArgs(personId));
            if (!row || !row.a) continue;
            const a = src.fmt === 'B' ? isoB(row.a) : isoA(row.a); const b = src.fmt === 'B' ? isoB(row.b) : isoA(row.b);
            if (a && (!first || a < first)) first = a;
            if (b && (!last || b > last)) last = b;
        }
        return { first, last };
    }
    // Como logEvent, pero UNA sola vez por persona y por `uniq` (letras, números, «-», «_»): lo usan las fechas especiales para no repetir el registro cada vez que la app lee «hoy»
    function logEventOnce(personId, kind, uniq, params, at) {
        try {
            const pid = Number(personId) || 0; const u = String(uniq || '');
            if (!pid || !EVENT_CAT[kind] || !/^[A-Za-z0-9_.-]{1,80}$/.test(u)) return false;
            if (db.prepare('SELECT 1 FROM ec_person_events WHERE person_id = ? AND kind = ? AND instr(params, ?) > 0 LIMIT 1').get(pid, kind, `"u":${JSON.stringify(u)}`)) return false;
            return logEvent(pid, kind, { ...(params || {}), u }, at);
        } catch { return false; }
    }
    return { logEvent, logEventOnce, labelOf, purgeKinds, list, counts, dayCounts, span, CATS, TYPES, SVCS, typeOk, EVENT_CAT, SOURCE_CATS: Array.from(new Set(SOURCES.map((x) => x.cat))), MAX_EVENTS, SOON_DAYS, NO_LIMIT, addDays };
};
module.exports.CATS = CATS;
module.exports.TYPES = TYPES;
module.exports.SVCS = SVCS;
module.exports.EVENT_CAT = EVENT_CAT;
module.exports.KIND_CAT = KIND_CAT;
module.exports.catOfKind = catOfKind;
