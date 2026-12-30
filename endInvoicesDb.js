'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 1: las tablas y el acceso a ellas. db.js lo carga con UNA línea y exporta `endInvoices`.
//   ec_inv_state      una fila por persona que ya usó el servicio: su zona horaria (para saber qué día es «hoy» y cuándo vence una factura)
//   ec_inv_entities   las razones sociales de la persona (varios RFC): RFC, nombre, código postal, régimen, uso de la factura, correo opcional. Una razón con gastos se ARCHIVA, no se borra
//   ec_inv_expenses   los gastos (tickets) que quiere facturar: comercio, folio, importe en centavos, categoría, forma de pago, fecha de compra, fecha límite, estado y la razón social a la que se factura.
//                     `uid` lo genera el aparato: repetirlo no duplica (captura sin internet). Un comercio + un folio (normalizados) no se repiten por persona; un UUID de factura tampoco
//   ec_inv_files      los DOCUMENTOS de un gasto (llave: gasto + tipo + número): el XML y el PDF de la factura (el XML solo se guarda si pasó la revisión), ticket de compra, ticket de pago y hasta 8 fotos (endInvoicesDocsDb.js)
//   ec_inv_events     la bitácora de cada gasto (creado, pedida, facturada, con problema…), sin importes ni datos fiscales
//   ec_inv_csf_versions / ec_inv_csf_pending   el REGISTRO de la constancia de situación fiscal (todos sus datos y su archivo, CIFRADOS, una versión por constancia nueva): endInvoicesCsfDb.js
// Los datos son de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas (solo un agregado anónimo de conteos para el equipo de SGN). Toda lectura y escritura filtra por el id de la persona.
// CIFRADO (Daniel, 2026-12-12: «Sí, cífralos»): los datos fiscales y los archivos NO se guardan en claro. Llave INVOICES_ENC_KEY (fieldCrypto.js, AES-256-GCM); sin llave el servicio no abre y todo falla cerrado (503).
//   cifrado: RFC, nombre, CP, correo y apodo de la razón social · comercio, folio, nota, UUID y el resumen del XML del gasto · el comercio de los plazos y el apodo de las tarjetas · el detalle del historial · el XML y el PDF enteros.
//   en claro (la app los ordena, filtra y suma): importes, fechas, estado, categoría, forma de pago, régimen, uso, tipo, últimos 4 de la tarjeta, la zona horaria y los tamaños.
//   «¿ya existe?» (RFC, comercio+folio, UUID) se resuelve con un ÍNDICE CIEGO (columnas *_idx, *_key): un HMAC que no se puede volver al dato.
// El interruptor GLOBAL «Facturas para personas» y los topes (razones por persona, gastos por mes) viven en system_state (apagado por omisión). Reglas puras y validación: endInvoices.js.
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');
const { fromEnv } = require('./fieldCrypto');
const docsMod = require('./endInvoicesDocsDb'); // documentos de cada gasto (2026-12-22): la tabla ec_inv_files, su migración y sus consultas

const SWITCH_KEY = 'mi_inv_enabled';
const MAX_ENTITIES_KEY = 'mi_inv_max_entities';
const MAX_MONTH_KEY = 'mi_inv_max_month';
const MAX_RULES_KEY = 'mi_inv_max_rules';

module.exports = function createEndInvoicesDb(db, { endPersons, crypto: cryptoOverride } = {}) {
    // La llave se lee UNA vez, del entorno (o la pasa una prueba). Nunca se guarda en otro lado ni se escribe en logs.
    const fc = cryptoOverride || fromEnv('INVOICES_ENC_KEY');
    const AAD = (table, column, id) => `${table}|${column}|${id}`;
    const seal = (table, column, id, plain) => fc.seal(plain, AAD(table, column, id));
    const unseal = (table, column, id, stored) => fc.open(stored, AAD(table, column, id));
    const blind = (personId, scope, value) => fc.blind(`p${Number(personId) || 0}|${scope}`, value);
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_state (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            tz         TEXT NOT NULL DEFAULT 'America/Mexico_City',
            created_at TEXT NOT NULL,
            updated_at TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_inv_entities (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            rfc         TEXT NOT NULL,
            kind        TEXT NOT NULL CHECK (kind IN ('person', 'company')),
            name        TEXT NOT NULL,
            zip         TEXT NOT NULL,
            regime      TEXT NOT NULL,
            cfdi_use    TEXT NOT NULL DEFAULT 'G03',
            alias       TEXT NOT NULL DEFAULT '',
            email       TEXT NOT NULL DEFAULT '',
            archived_at TEXT,
            created_at  TEXT NOT NULL,
            updated_at  TEXT,
            UNIQUE (person_id, rfc)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_entities_person ON ec_inv_entities(person_id);
        CREATE TABLE IF NOT EXISTS ec_inv_expenses (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            entity_id    INTEGER NOT NULL REFERENCES ec_inv_entities(id),
            merchant     TEXT NOT NULL,
            merchant_key TEXT NOT NULL,
            folio        TEXT NOT NULL DEFAULT '',
            folio_key    TEXT NOT NULL DEFAULT '',
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            category     TEXT NOT NULL,
            pay_method   TEXT NOT NULL,
            purchased_on TEXT NOT NULL,
            deadline_on  TEXT NOT NULL,
            status       TEXT NOT NULL DEFAULT 'to_request' CHECK (status IN ('to_request', 'requested', 'invoiced', 'problem', 'no_invoice')),
            problem      TEXT NOT NULL DEFAULT '',
            note         TEXT NOT NULL DEFAULT '',
            uuid         TEXT NOT NULL DEFAULT '',
            cfdi_json    TEXT NOT NULL DEFAULT '',
            requested_at TEXT,
            invoiced_at  TEXT,
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (person_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_expenses_person_date ON ec_inv_expenses(person_id, purchased_on, id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_expenses_entity ON ec_inv_expenses(entity_id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_expenses_dup ON ec_inv_expenses(person_id, merchant_key, folio_key) WHERE folio_key <> '';
        ${docsMod.FILES_DDL('ec_inv_files')};
        CREATE TABLE IF NOT EXISTS ec_inv_events (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            expense_id INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
            at         TEXT NOT NULL,
            kind       TEXT NOT NULL,
            detail     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_events_expense ON ec_inv_events(expense_id, id);
    `);
    // PIEZA 2: tres datos más por gasto (solo sirven para que las reglas elijan la razón social): si es viático, los ÚLTIMOS 4 dígitos de la tarjeta (jamás el número) y qué regla eligió la razón social. Bases ya creadas: se agregan sin tocar lo que había.
    const addColumn = (table, column, ddl) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`); };
    addColumn('ec_inv_expenses', 'viatic', 'INTEGER NOT NULL DEFAULT 0');
    addColumn('ec_inv_expenses', 'card_last4', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_expenses', 'rule_via', "TEXT NOT NULL DEFAULT ''");
    // CIFRADO: columnas de índice ciego (RFC y UUID) y la huella de la llave con que se cifró cada archivo ('' = todavía en claro). El UNIQUE viejo de uuid iba sobre el dato en claro: se cambia por el del índice ciego.
    addColumn('ec_inv_entities', 'rfc_idx', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_expenses', 'uuid_idx', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_files', 'enc_kid', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_state', 'docs_notice', 'INTEGER NOT NULL DEFAULT 1'); // el aviso discreto «Faltan documentos» (viene prendido)
    docsMod.migrate(db); // base de ANTES de los documentos (llave gasto+tipo): pasa a gasto+tipo+número, sin tocar lo cifrado; una base nueva ya nace así
    // CONSTANCIA DE SITUACIÓN FISCAL (2026-12-21): de dónde salieron los datos de la razón social. cert_source = '' (capturada a mano: «Sin constancia») | 'pdf' (tomada de su constancia en PDF) | 'foto' (leída de una foto y revisada por la persona);
    // cert_read_at = cuándo se leyó; cert_issued_on = la fecha de emisión que traía la constancia (si se pudo leer). Aquí solo van esos tres datos; TODO lo demás que trae la constancia (CURP, domicilio, regímenes con fechas,
    // actividades, obligaciones) y el archivo se guardan, CIFRADOS, como versiones en ec_inv_csf_versions (2026-12-22, endInvoicesCsfDb.js). El TEXTO leído nunca se guarda. SGN no la valida ante el SAT.
    addColumn('ec_inv_entities', 'cert_source', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_entities', 'cert_read_at', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_entities', 'cert_issued_on', "TEXT NOT NULL DEFAULT ''");
    // «MI RFC» (2026-12-22, Daniel: «Mi RFC» y «Mis RFC»): is_self = 1 marca el RFC PROPIO de la persona (persona física); solo puede haber UNO por persona (índice único parcial). Todos los demás son «Mis RFC».
    // El tope de RFC activos (por omisión 20) cuenta solo a «Mis RFC»: el propio no cuenta. Archivar el propio le quita la marca (así se puede registrar otro).
    addColumn('ec_inv_entities', 'is_self', 'INTEGER NOT NULL DEFAULT 0');
    // PROYECTOS, VIAJES Y EMPRESAS (2026-12-22): el TIPO de cada RFC (rfc_scope: '' sin clasificar | business | work | other; work_rel: payroll | consulting, solo con «work») y, en cada gasto, de quién es (scope: personal | business | company),
    // su proyecto y su viaje, cómo se lo paga la empresa (pay_kind: own | reimburse | viatic) y el estado de su reembolso. Los gastos de antes quedan «Personal», sin proyecto ni viaje y «Es mío». Las tablas de proyectos y viajes: endInvoicesProjDb.js.
    addColumn('ec_inv_entities', 'rfc_scope', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_entities', 'work_rel', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_expenses', 'scope', "TEXT NOT NULL DEFAULT 'personal'");
    addColumn('ec_inv_expenses', 'project_id', 'INTEGER');
    addColumn('ec_inv_expenses', 'trip_id', 'INTEGER');
    addColumn('ec_inv_expenses', 'pay_kind', "TEXT NOT NULL DEFAULT 'own'");
    addColumn('ec_inv_expenses', 'reimb_status', "TEXT NOT NULL DEFAULT ''");
    addColumn('ec_inv_expenses', 'reimb_cents', 'INTEGER NOT NULL DEFAULT 0');
    addColumn('ec_inv_expenses', 'reimb_on', "TEXT NOT NULL DEFAULT ''");
    // GASTO RÁPIDO (2026-12-22): incomplete = 1 es la marca «Por completar» (se guardó con solo el total y el lugar); auto_fields = cuáles datos se pusieron solos (códigos: entity, category, pay; sin datos de la persona).
    // Mientras esté la marca no se puede pedir ni facturar. Los gastos de antes quedan sin marca.
    addColumn('ec_inv_expenses', 'incomplete', 'INTEGER NOT NULL DEFAULT 0');
    addColumn('ec_inv_expenses', 'auto_fields', "TEXT NOT NULL DEFAULT ''");
    db.exec(`
        CREATE INDEX IF NOT EXISTS idx_ec_inv_expenses_incomplete ON ec_inv_expenses(person_id) WHERE incomplete = 1;
        CREATE INDEX IF NOT EXISTS idx_ec_inv_expenses_project ON ec_inv_expenses(person_id, project_id) WHERE project_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_ec_inv_expenses_trip ON ec_inv_expenses(trip_id) WHERE trip_id IS NOT NULL;
    `);
    db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_entities_self ON ec_inv_entities(person_id) WHERE is_self = 1;
        DROP INDEX IF EXISTS idx_ec_inv_expenses_uuid;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_entities_rfc_idx ON ec_inv_entities(person_id, rfc_idx) WHERE rfc_idx <> '';
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_expenses_uuid_idx ON ec_inv_expenses(person_id, uuid_idx) WHERE uuid_idx <> '';
    `);

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (personId) => Number(personId) || 0;

    // ---- el interruptor global y los topes (sin fila = de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    // Sin llave de cifrado buena el servicio NO se abre (falla cerrado): el interruptor se queda como estaba y quien llama ve que no cambió
    function setEnabled(on) { if (on && !fc.ready()) return isEnabled(); writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
    const getLimits = () => ({
        maxEntities: clampInt(readSetting(MAX_ENTITIES_KEY), 1, iv.MAX_ENTITIES_CEIL, iv.MAX_ENTITIES_DEFAULT),
        maxPerMonth: clampInt(readSetting(MAX_MONTH_KEY), 1, iv.MAX_MONTH_CEIL, iv.MAX_MONTH_DEFAULT),
        maxRules: clampInt(readSetting(MAX_RULES_KEY), 1, iv.MAX_RULES_CEIL, iv.MAX_RULES_DEFAULT), // pieza 2: reglas de razón social y, por aparte, plazos, por persona
    });
    function setLimits({ maxEntities, maxPerMonth, maxRules }) {
        const cur = getLimits();
        if (maxEntities !== undefined) writeSetting(MAX_ENTITIES_KEY, clampInt(maxEntities, 1, iv.MAX_ENTITIES_CEIL, cur.maxEntities));
        if (maxPerMonth !== undefined) writeSetting(MAX_MONTH_KEY, clampInt(maxPerMonth, 1, iv.MAX_MONTH_CEIL, cur.maxPerMonth));
        if (maxRules !== undefined) writeSetting(MAX_RULES_KEY, clampInt(maxRules, 1, iv.MAX_RULES_CEIL, cur.maxRules));
        return getLimits();
    }

    // ---- zona horaria de la persona ----
    const getTz = (personId) => { const r = db.prepare('SELECT tz FROM ec_inv_state WHERE person_id = ?').get(pid(personId)); return r ? r.tz : 'America/Mexico_City'; };
    function setTz(personId, tz) {
        const now = nowIso();
        db.prepare('INSERT INTO ec_inv_state (person_id, tz, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET tz = excluded.tz, updated_at = excluded.updated_at').run(pid(personId), tz, now, now);
        return tz;
    }
    const todayOf = (personId, nowMs = Date.now()) => iv.todayIn(getTz(personId), nowMs);

    // ---- razones sociales ----
    // (las reglas y los plazos de la pieza 2 viven en endInvoicesRulesDb.js; `extras` se arma más abajo, antes de devolver, y estas funciones solo lo usan al ejecutarse)
    let extras = null;
    let mailX = null; // pieza 3: el correo al comercio (endInvoicesMailDb.js); igual que `extras`, se arma antes de devolver
    let csfX = null; // el registro de la constancia (endInvoicesCsfDb.js): versiones y archivo en espera; se arma antes de devolver
    let projX = null; // PROYECTOS, VIAJES Y EMPRESAS (endInvoicesProjDb.js); igual que `extras`, se arma antes de devolver
    let bizX = null; // «Negocios» (endInvoicesBizDb.js): los lugares de compra y lo que la persona guarda de cada uno; igual que `extras`, se arma antes de devolver
    let qrX = null; // pieza 4: comercios con SGN (endInvoicesQrDb.js); igual que `teamX`, se arma antes de devolver
    let portalX = null; // pieza 7: portales guiados (endInvoicesPortalDb.js); igual que `qrX`, se arma antes de devolver
    let teamX = null; // pieza 5: Facturas del equipo (endInvoicesTeamDb.js); igual que `waX`, se arma antes de devolver
    let waX = null; // pieza 6: pedir la factura por WhatsApp (endInvoicesWaDb.js); igual que `mailX`, se arma antes de devolver
    let docsX = null; // DOCUMENTOS DE CADA GASTO (endInvoicesDocsDb.js): tickets, fotos y PDF por gasto y el medidor de espacio; igual que `extras`, se arma antes de devolver
    const E = 'ec_inv_entities';
    const mapEntity = (r) => (r ? {
        expenseCount: r.expense_count || 0, id: r.id, rfc: unseal(E, 'rfc', r.id, r.rfc), kind: r.kind, name: unseal(E, 'name', r.id, r.name), zip: unseal(E, 'zip', r.id, r.zip), regime: r.regime, cfdiUse: r.cfdi_use, alias: unseal(E, 'alias', r.id, r.alias), email: unseal(E, 'email', r.id, r.email),
        archived: !!r.archived_at, archivedAt: r.archived_at || '', createdAt: r.created_at, updatedAt: r.updated_at || '', certSource: r.cert_source || '', certReadAt: r.cert_read_at || '', certIssuedOn: r.cert_issued_on || '',
        isSelf: !!r.is_self, scope: r.is_self ? 'personal' : (r.rfc_scope || ''), workRel: r.is_self ? '' : (r.work_rel || ''),
    } : null);
    const SELECT_ENTITY = 'SELECT *, (SELECT COUNT(*) FROM ec_inv_expenses x WHERE x.entity_id = ec_inv_entities.id) AS expense_count FROM ec_inv_entities';
    const getEntity = (personId, id) => mapEntity(db.prepare(`${SELECT_ENTITY} WHERE person_id = ? AND id = ?`).get(pid(personId), Number(id) || 0));
    const listEntities = (personId, { archived = false } = {}) => db.prepare(`${SELECT_ENTITY} WHERE person_id = ?${archived ? '' : ' AND archived_at IS NULL'} ORDER BY archived_at IS NOT NULL, id`).all(pid(personId)).map(mapEntity);
    // el tope es de «Mis RFC»: el RFC propio («Mi RFC», is_self = 1) no cuenta
    const countActiveEntities = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_entities WHERE person_id = ? AND archived_at IS NULL AND is_self = 0').get(pid(personId)).n;
    const entityExpenseCount = (personId, id) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ? AND entity_id = ?').get(pid(personId), Number(id) || 0).n;
    // Cifrado: la fila se crea con los campos vacíos y, ya con su id (que va en el AAD), se sellan; todo en UNA transacción
    const sealEntity = (id, f) => db.prepare('UPDATE ec_inv_entities SET rfc = ?, name = ?, zip = ?, alias = ?, email = ? WHERE id = ?')
        .run(seal(E, 'rfc', id, f.rfc), seal(E, 'name', id, f.name), seal(E, 'zip', id, f.zip), seal(E, 'alias', id, f.alias || ''), seal(E, 'email', id, f.email || ''), id);
    const createEntity = (personId, f) => db.transaction(() => {
        const rfcIdx = blind(personId, 'rfc', f.rfc);
        if (db.prepare('SELECT 1 FROM ec_inv_entities WHERE person_id = ? AND rfc_idx = ?').get(pid(personId), rfcIdx)) return { error: 'RFC_TAKEN' };
        const wantSelf = !!f.isSelf; // «Mi RFC»: solo persona física y solo uno por persona; no cuenta para el tope de «Mis RFC»
        if (wantSelf && f.kind !== 'person') return { error: 'SELF_KIND' };
        if (wantSelf && (f.scope || f.workRel)) return { error: 'SCOPE_SELF' }; // «Mi RFC» ya es «Personal»: no se clasifica
        if (wantSelf) { const cur = db.prepare('SELECT id FROM ec_inv_entities WHERE person_id = ? AND is_self = 1').get(pid(personId)); if (cur) return { error: 'SELF_EXISTS', currentId: cur.id }; }
        else if (countActiveEntities(personId) >= getLimits().maxEntities) return { error: 'TOO_MANY_ENTITIES' };
        const cert = f.cert || { source: '', readAt: '', issuedOn: '' };
        const id = db.prepare("INSERT INTO ec_inv_entities (person_id, rfc, rfc_idx, kind, name, zip, regime, cfdi_use, alias, email, created_at, cert_source, cert_read_at, cert_issued_on, is_self) VALUES (?, '', ?, ?, '', '', ?, ?, '', '', ?, ?, ?, ?, ?)")
            .run(pid(personId), rfcIdx, f.kind, f.regime, f.cfdiUse, nowIso(), cert.source || '', cert.readAt || '', cert.issuedOn || '', wantSelf ? 1 : 0).lastInsertRowid;
        sealEntity(id, f);
        if (f.scope !== undefined || f.workRel !== undefined) db.prepare('UPDATE ec_inv_entities SET rfc_scope = ?, work_rel = ? WHERE id = ?').run(f.scope || '', f.scope === 'work' ? (f.workRel || '') : '', id);
        return { entity: getEntity(personId, id) };
    })();
    function updateEntity(personId, id, f) {
        const cur = getEntity(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (f.scope !== undefined || f.workRel !== undefined) { const sc = projX.applyEntityScope(personId, cur.id, f); if (sc.error) return sc; } // el tipo del RFC (Mi negocio · Empresa donde trabajo · Otro)
        const next = { name: f.name !== undefined ? f.name : cur.name, zip: f.zip !== undefined ? f.zip : cur.zip, regime: f.regime !== undefined ? f.regime : cur.regime, cfdiUse: f.cfdiUse !== undefined ? f.cfdiUse : cur.cfdiUse, alias: f.alias !== undefined ? f.alias : cur.alias, email: f.email !== undefined ? f.email : cur.email };
        db.prepare('UPDATE ec_inv_entities SET name = ?, zip = ?, regime = ?, cfdi_use = ?, alias = ?, email = ?, updated_at = ? WHERE person_id = ? AND id = ?')
            .run(seal(E, 'name', cur.id, next.name), seal(E, 'zip', cur.id, next.zip), next.regime, next.cfdiUse, seal(E, 'alias', cur.id, next.alias), seal(E, 'email', cur.id, next.email), nowIso(), pid(personId), cur.id);
        // la constancia con la que se actualizó (si la hubo): de dónde salieron los datos y cuándo se leyó
        if (f.cert) db.prepare('UPDATE ec_inv_entities SET cert_source = ?, cert_read_at = ?, cert_issued_on = ? WHERE person_id = ? AND id = ?').run(f.cert.source || '', f.cert.readAt || '', f.cert.issuedOn || '', pid(personId), cur.id);
        return { entity: getEntity(personId, cur.id), before: cur };
    }
    function setEntityArchived(personId, id, archived) {
        const cur = getEntity(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!archived && cur.archived && countActiveEntities(personId) >= getLimits().maxEntities) return { error: 'TOO_MANY_ENTITIES' };
        db.prepare('UPDATE ec_inv_entities SET archived_at = ?, updated_at = ?, is_self = CASE WHEN ? = 1 THEN 0 ELSE is_self END WHERE person_id = ? AND id = ?').run(archived ? (cur.archivedAt || nowIso()) : null, nowIso(), archived ? 1 : 0, pid(personId), cur.id); // archivar el RFC propio le quita la marca «Mi RFC»
        // pieza 2: una razón social archivada no deja reglas colgadas (se quitan y se avisa cuántas) ni queda como la predeterminada
        const dropped = archived ? extras.dropForEntity(personId, cur.id) : { rules: 0, wasDefault: false };
        return { entity: getEntity(personId, cur.id), rulesRemoved: dropped.rules, wasDefault: dropped.wasDefault };
    }
    // Una razón social sin gastos se borra; con gastos NO (se archiva): sus facturas siguen necesitando sus datos
    function deleteEntity(personId, id) {
        const cur = getEntity(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (entityExpenseCount(personId, cur.id)) return { error: 'HAS_EXPENSES' };
        if (projX.projCountForEntity(personId, cur.id)) return { error: 'HAS_PROJECTS' };
        extras.dropForEntity(personId, cur.id);
        db.prepare('DELETE FROM ec_inv_entities WHERE person_id = ? AND id = ?').run(pid(personId), cur.id);
        return { ok: true, before: cur };
    }

    // ---- gastos ----
    const X = 'ec_inv_expenses';
    const mapExpense = (r) => (r ? {
        id: r.id, uid: r.uid, entityId: r.entity_id, merchant: unseal(X, 'merchant', r.id, r.merchant), folio: unseal(X, 'folio', r.id, r.folio), amountCents: r.amount_cents, category: r.category, payMethod: r.pay_method, purchasedOn: r.purchased_on, deadlineOn: r.deadline_on,
        status: r.status, problems: r.problem ? r.problem.split(',') : [], note: unseal(X, 'note', r.id, r.note), uuid: unseal(X, 'uuid', r.id, r.uuid), cfdi: r.cfdi_json ? safeJson(unseal(X, 'cfdi_json', r.id, r.cfdi_json)) : null, requestedAt: r.requested_at || '', invoicedAt: r.invoiced_at || '',
        hasXml: !!r.has_xml, hasPdf: !!r.has_pdf, hasTicketBuy: !!r.has_tbuy, hasTicketPay: !!r.has_tpay, photos: r.photos || 0, createdAt: r.created_at, updatedAt: r.updated_at || '', viatic: !!r.viatic, cardLast4: r.card_last4 || '', ruleVia: r.rule_via || '',
        scope: r.scope || 'personal', projectId: r.project_id || null, projectName: r.project_id ? unseal('ec_inv_projects', 'name', r.project_id, r.project_name || '') : '', tripId: r.trip_id || null, tripName: r.trip_id ? unseal('ec_inv_trips', 'name', r.trip_id, r.trip_name || '') : '',
        payKind: r.pay_kind || 'own', reimbStatus: r.reimb_status || '', reimbCents: r.reimb_cents || 0, reimbOn: r.reimb_on || '',
        incomplete: !!r.incomplete, autoFields: r.auto_fields ? String(r.auto_fields).split(',').filter(Boolean) : [],
    } : null);
    function safeJson(text) { try { return JSON.parse(text); } catch { return null; } }
    const SELECT_EXPENSE = `SELECT e.*, (SELECT COUNT(*) FROM ec_inv_files f WHERE f.expense_id = e.id AND f.kind = 'xml') AS has_xml, (SELECT COUNT(*) FROM ec_inv_files f WHERE f.expense_id = e.id AND f.kind = 'pdf') AS has_pdf,
        (SELECT COUNT(*) FROM ec_inv_files f WHERE f.expense_id = e.id AND f.kind = 'ticket_buy') AS has_tbuy, (SELECT COUNT(*) FROM ec_inv_files f WHERE f.expense_id = e.id AND f.kind = 'ticket_pay') AS has_tpay, (SELECT COUNT(*) FROM ec_inv_files f WHERE f.expense_id = e.id AND f.kind = 'photo') AS photos,
        (SELECT p.name FROM ec_inv_projects p WHERE p.id = e.project_id) AS project_name, (SELECT t.name FROM ec_inv_trips t WHERE t.id = e.trip_id) AS trip_name FROM ec_inv_expenses e`;
    const getExpense = (personId, id) => mapExpense(db.prepare(`${SELECT_EXPENSE} WHERE e.person_id = ? AND e.id = ?`).get(pid(personId), Number(id) || 0));
    const findByUid = (personId, uid) => mapExpense(db.prepare(`${SELECT_EXPENSE} WHERE e.person_id = ? AND e.uid = ?`).get(pid(personId), String(uid)));
    const findDuplicate = (personId, merchant, folio, exceptId = 0) => {
        const fk = iv.folioKey(folio);
        if (!fk) return null;
        return mapExpense(db.prepare(`${SELECT_EXPENSE} WHERE e.person_id = ? AND e.merchant_key = ? AND e.folio_key = ? AND e.id <> ?`).get(pid(personId), blind(personId, 'merchant', iv.merchantKey(merchant)), blind(personId, 'folio', fk), exceptId));
    };
    const countExpenses = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ?').get(pid(personId)).n;
    const countCreatedThisMonth = (personId, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ? AND substr(created_at, 1, 7) = ?').get(pid(personId), new Date(nowMs).toISOString().slice(0, 7)).n;
    // el detalle de la bitácora de un gasto son solo CÓDIGOS (de qué regla, qué campos cambiaron, qué razones): no lleva datos de la persona
    function addEvent(personId, expenseId, kind, detail = '') {
        db.prepare('INSERT INTO ec_inv_events (person_id, expense_id, at, kind, detail) VALUES (?, ?, ?, ?, ?)').run(pid(personId), expenseId, nowIso(), kind, String(detail).slice(0, 120));
    }
    const listEvents = (personId, expenseId) => db.prepare('SELECT at, kind, detail FROM ec_inv_events WHERE person_id = ? AND expense_id = ? ORDER BY id').all(pid(personId), Number(expenseId) || 0).map((r) => ({ at: r.at, kind: r.kind, detail: r.detail }));

    function createExpense(personId, f, nowMs = Date.now()) {
        return db.transaction(() => {
            const existing = findByUid(personId, f.uid);
            if (existing) return { expense: existing, already: true }; // el mismo id de captura: no se duplica
            const entity = getEntity(personId, f.entityId);
            if (!entity) return { error: 'ENTITY' };
            if (entity.archived) return { error: 'ENTITY_ARCHIVED' };
            if (countExpenses(personId) >= iv.MAX_EXPENSES_TOTAL) return { error: 'TOO_MANY_TOTAL' };
            if (countCreatedThisMonth(personId, nowMs) >= getLimits().maxPerMonth) return { error: 'TOO_MANY_MONTH' };
            const dup = findDuplicate(personId, f.merchant, f.folio);
            if (dup) return { error: 'DUPLICATE', existing: dup };
            // fecha límite: la que la persona puso; si no, la de su plazo (comercio o categoría); si no hay plazo, el fin del mes de la compra (pieza 1). «Sin límite» es una fecha especial que nunca vence.
            const deadline = f.deadlineOn || iv.windowDeadline(f.purchasedOn, extras.pickWindowFor(personId, f.merchant, f.category).window);
            if (f.deadlineOn && !iv.deadlineOk(deadline, f.purchasedOn)) return { error: 'DEADLINE' };
            // pieza 2: qué regla (viático, tarjeta, categoría o predeterminada) habría elegido esta razón social; solo se anota si la persona dejó la que la regla eligió
            const card = iv.cardOf(f.payMethod, f.cardLast4);
            // PROYECTOS Y VIAJES: ámbito, proyecto, viaje y cómo se lo paga la empresa; todo se revisa junto (la empresa del proyecto, el viaje del proyecto, «Reembolso» y «Viático» solo en empresas)
            const scope = f.scope || 'personal'; const projectId = f.projectId || null; const tripId = f.tripId || null;
            const payKind = f.payKind ? f.payKind : (scope === 'company' && f.viatic ? 'viatic' : 'own');
            const viatic = f.payKind ? payKind === 'viatic' : !!f.viatic;
            const linkBad = projX.projLinkCheck(personId, { scope, entity, projectId, tripId, payKind });
            if (linkBad) return { error: linkBad };
            const pick = pickEntityFor(personId, { viatic, cardLast4: card, category: f.category, projectId });
            const via = pick && pick.entityId === entity.id ? pick.via : '';
            const id = db.prepare(`INSERT INTO ec_inv_expenses (person_id, uid, entity_id, merchant, merchant_key, folio, folio_key, amount_cents, category, pay_method, purchased_on, deadline_on, note, viatic, card_last4, rule_via, created_at, scope, project_id, trip_id, pay_kind, reimb_status, incomplete, auto_fields)
                VALUES (?, ?, ?, '', ?, '', ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(pid(personId), f.uid, entity.id, blind(personId, 'merchant', iv.merchantKey(f.merchant)), blind(personId, 'folio', iv.folioKey(f.folio)), f.amountCents, f.category, f.payMethod, f.purchasedOn, deadline, viatic ? 1 : 0, card, via, nowIso(), scope, projectId, tripId, payKind, payKind === 'reimburse' ? 'pending' : '', f.incomplete ? 1 : 0, f.incomplete && Array.isArray(f.autoFields) ? f.autoFields.join(',') : '').lastInsertRowid;
            db.prepare('UPDATE ec_inv_expenses SET merchant = ?, folio = ?, note = ? WHERE id = ?').run(seal(X, 'merchant', id, f.merchant), seal(X, 'folio', id, f.folio || ''), seal(X, 'note', id, f.note || ''), id);
            addEvent(personId, id, f.incomplete ? 'quick_created' : 'created', via);
            return { expense: getExpense(personId, id) };
        })();
    }
    // GASTO RÁPIDO (2026-12-22): lo que se pone solo cuando la persona guarda solo el total y el lugar. El servidor decide (la pantalla solo ayuda):
    //   categoría → la última que la persona CONFIRMÓ en ese mismo lugar; si es un lugar nuevo, «Otros». Forma de pago → la última que confirmó; si no hay, efectivo.
    //   razón social → la de una regla de categoría o la predeterminada (si es de las que sirven para gastos personales); si no, «Mi RFC»; si no, la última que confirmó; si no, la primera activa.
    // «Confirmó» = no estaba marcada como «se puso sola»: así un dato puesto solo no se repite a sí mismo sin que nadie lo haya revisado. Un gasto «Personal» no puede llevar un RFC de negocio ni de empresa donde trabaja (por eso se saltan).
    const personalEnt = (e) => !!e && !e.archived && e.scope !== 'work' && e.scope !== 'business';
    const NOT_AUTO = (code) => `NOT (incomplete = 1 AND instr(auto_fields, '${code}') > 0)`;
    function quickPlan(personId, q) {
        const ents = listEntities(personId).filter(personalEnt);
        if (!ents.length) return { error: 'ENTITY' };
        const auto = [];
        const mkey = blind(personId, 'merchant', iv.merchantKey(q.merchant));
        let category = q.category;
        if (!category) {
            const r = db.prepare(`SELECT category FROM ec_inv_expenses WHERE person_id = ? AND merchant_key = ? AND ${NOT_AUTO('category')} ORDER BY id DESC LIMIT 1`).get(pid(personId), mkey);
            category = r && iv.CATEGORIES.includes(r.category) ? r.category : 'other'; auto.push('category');
        }
        let payMethod = q.payMethod;
        if (!payMethod) {
            const r = db.prepare(`SELECT pay_method FROM ec_inv_expenses WHERE person_id = ? AND ${NOT_AUTO('pay')} ORDER BY id DESC LIMIT 1`).get(pid(personId));
            payMethod = r && iv.PAY_METHODS.includes(r.pay_method) ? r.pay_method : 'cash'; auto.push('pay');
        }
        let entityId = q.entityId;
        if (!entityId) {
            const rule = pickEntityFor(personId, { viatic: false, cardLast4: '', category, projectId: 0 });
            const byRule = rule && rule.entityId && ents.find((e) => e.id === rule.entityId);
            const self = ents.find((e) => e.isSelf);
            const lastIds = db.prepare(`SELECT entity_id FROM ec_inv_expenses WHERE person_id = ? AND ${NOT_AUTO('entity')} ORDER BY id DESC LIMIT 30`).all(pid(personId)).map((r) => r.entity_id);
            const byLast = lastIds.map((id) => ents.find((e) => e.id === id)).find(Boolean); // el último RFC confirmado que sea de los personales
            entityId = (byRule || self || byLast || ents[0]).id; auto.push('entity');
        }
        return { entityId, category, payMethod, auto };
    }
    function createQuickExpense(personId, q, nowMs = Date.now()) {
        return db.transaction(() => {
            const existing = findByUid(personId, q.uid);
            if (existing) return { expense: existing, already: true }; // el mismo id de captura: no se duplica (cola sin internet)
            const plan = quickPlan(personId, q);
            if (plan.error) return plan;
            return createExpense(personId, { uid: q.uid, entityId: plan.entityId, merchant: q.merchant, folio: '', amountCents: q.amountCents, category: plan.category, payMethod: plan.payMethod, viatic: false, cardLast4: '', scope: 'personal', projectId: null, tripId: null,
                purchasedOn: q.purchasedOn || todayOf(personId, nowMs), note: '', incomplete: true, autoFields: plan.auto }, nowMs);
        })();
    }
    // Los últimos lugares donde compró (sin repetir, el más reciente primero) para los botones del gasto rápido. Solo el nombre del lugar y su categoría.
    function recentPlaces(personId, limit = 6) {
        const seen = new Set(); const out = [];
        for (const r of db.prepare('SELECT id, merchant, merchant_key, category FROM ec_inv_expenses WHERE person_id = ? ORDER BY id DESC LIMIT 120').all(pid(personId))) {
            if (seen.has(r.merchant_key)) continue;
            seen.add(r.merchant_key);
            out.push({ merchant: unseal(X, 'merchant', r.id, r.merchant), category: r.category });
            if (out.length >= limit) break;
        }
        return out;
    }
    // Qué se puede cambiar: con la factura ya archivada solo la nota, la categoría, la forma de pago y la fecha límite; la razón social queda FIJA desde «Pedida»
    function updateExpense(personId, id, f) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const next = {
                entityId: f.entityId !== undefined ? f.entityId : cur.entityId, merchant: f.merchant !== undefined ? f.merchant : cur.merchant, folio: f.folio !== undefined ? f.folio : cur.folio,
                amountCents: f.amountCents !== undefined ? f.amountCents : cur.amountCents, category: f.category !== undefined ? f.category : cur.category, payMethod: f.payMethod !== undefined ? f.payMethod : cur.payMethod,
                purchasedOn: f.purchasedOn !== undefined ? f.purchasedOn : cur.purchasedOn, note: f.note !== undefined ? f.note : cur.note,
                viatic: f.viatic !== undefined ? !!f.viatic : cur.viatic,
                scope: f.scope !== undefined ? f.scope : cur.scope, projectId: f.projectId !== undefined ? f.projectId : cur.projectId, tripId: f.tripId !== undefined ? f.tripId : cur.tripId, payKind: f.payKind !== undefined ? f.payKind : cur.payKind,
            };
            if (f.projectId !== undefined && f.projectId !== cur.projectId && f.tripId === undefined) next.tripId = null; // otro proyecto: el viaje de antes ya no le toca
            if (f.payKind !== undefined && f.payKind !== cur.payKind && f.viatic === undefined) next.viatic = next.payKind === 'viatic'; // «Viático» es la misma marca de siempre
            else if (f.viatic !== undefined && f.payKind === undefined && next.scope === 'company') next.payKind = f.viatic ? 'viatic' : (cur.payKind === 'viatic' ? 'own' : cur.payKind);
            next.cardLast4 = iv.cardOf(next.payMethod, f.cardLast4 !== undefined ? f.cardLast4 : cur.cardLast4); // los 4 dígitos solo van con tarjeta de débito o de crédito
            const changed = Object.keys(next).filter((k) => next[k] !== cur[k]);
            if (cur.status === 'invoiced' && changed.some((k) => !['category', 'payMethod', 'note', 'viatic', 'cardLast4', 'scope', 'projectId', 'tripId', 'payKind'].includes(k))) return { error: 'LOCKED_INVOICED' };
            if (changed.includes('entityId')) {
                if (cur.status === 'requested' || cur.status === 'invoiced') return { error: 'ENTITY_LOCKED' };
                const entity = getEntity(personId, next.entityId);
                if (!entity) return { error: 'ENTITY' };
                if (entity.archived) return { error: 'ENTITY_ARCHIVED' };
            }
            const clearing = f.complete === true && !!cur.incomplete; // «Todo bien»: se vuelve a revisar que el RFC puesto siga siendo de este ámbito (pudo reclasificarse mientras estaba «Por completar»)
            if (clearing || ['scope', 'projectId', 'tripId', 'payKind', 'entityId'].some((k) => changed.includes(k))) {
                const linkBad = projX.projLinkCheck(personId, { scope: next.scope, entity: getEntity(personId, next.entityId), projectId: next.projectId, tripId: next.tripId, payKind: next.payKind, projectChanged: changed.includes('projectId') });
                if (linkBad) return { error: linkBad };
            }
            // el reembolso: al pasar a «Reembolso» empieza «Por reembolsar»; al dejarlo se borra; si el importe baja de lo ya reembolsado, queda reembolsado completo
            let reimbStatus = cur.reimbStatus; let reimbCents = cur.reimbCents; let reimbOn = cur.reimbOn;
            if (changed.includes('payKind')) { reimbStatus = next.payKind === 'reimburse' ? 'pending' : ''; reimbCents = 0; reimbOn = ''; }
            else if (next.payKind === 'reimburse' && changed.includes('amountCents') && reimbCents > 0) { reimbCents = Math.min(reimbCents, next.amountCents); if (reimbCents >= next.amountCents) reimbStatus = 'paid'; }
            if (changed.includes('merchant') || changed.includes('folio')) {
                const dup = findDuplicate(personId, next.merchant, next.folio, cur.id);
                if (dup) return { error: 'DUPLICATE', existing: dup };
            }
            // la fecha límite: la que la persona puso; si no, y la que tenía era la de SU PLAZO (comercio, categoría o fin de mes), se vuelve a calcular cuando cambia la compra, el comercio o la categoría
            let deadline = cur.deadlineOn;
            if (f.deadlineOn) deadline = f.deadlineOn;
            else if (['purchasedOn', 'merchant', 'category'].some((k) => changed.includes(k)) && cur.deadlineOn === iv.windowDeadline(cur.purchasedOn, extras.pickWindowFor(personId, cur.merchant, cur.category).window)) {
                deadline = iv.windowDeadline(next.purchasedOn, extras.pickWindowFor(personId, next.merchant, next.category).window);
            }
            if (f.deadlineOn ? !iv.deadlineOk(deadline, next.purchasedOn) : (!iv.isNoLimit(deadline) && !iv.deadlineOk(deadline, next.purchasedOn))) return { error: 'DEADLINE' };
            if (deadline !== cur.deadlineOn) changed.push('deadlineOn');
            const clear = clearing; // la persona revisó lo que se puso solo: se quita «Por completar»
            const ruleVia = changed.includes('entityId') ? '' : cur.ruleVia; // si la persona cambió la razón social, ya no la eligió una regla
            db.prepare(`UPDATE ec_inv_expenses SET entity_id = ?, merchant = ?, merchant_key = ?, folio = ?, folio_key = ?, amount_cents = ?, category = ?, pay_method = ?, purchased_on = ?, deadline_on = ?, note = ?, viatic = ?, card_last4 = ?, rule_via = ?, scope = ?, project_id = ?, trip_id = ?, pay_kind = ?, reimb_status = ?, reimb_cents = ?, reimb_on = ?, incomplete = ?, auto_fields = ?, updated_at = ?
                WHERE person_id = ? AND id = ?`).run(next.entityId, seal(X, 'merchant', cur.id, next.merchant), blind(personId, 'merchant', iv.merchantKey(next.merchant)), seal(X, 'folio', cur.id, next.folio || ''), blind(personId, 'folio', iv.folioKey(next.folio)), next.amountCents, next.category, next.payMethod, next.purchasedOn, deadline,
                seal(X, 'note', cur.id, next.note || ''), next.viatic ? 1 : 0, next.cardLast4, ruleVia, next.scope, next.projectId || null, next.tripId || null, next.payKind, reimbStatus, reimbCents, reimbOn, clear ? 0 : (cur.incomplete ? 1 : 0), clear ? '' : cur.autoFields.join(','), nowIso(), pid(personId), cur.id);
            if (changed.length) addEvent(personId, cur.id, 'edited', changed.join(','));
            if (clear) addEvent(personId, cur.id, 'completed');
            return { expense: getExpense(personId, cur.id), changed };
        })();
    }
    function deleteExpense(personId, id) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            db.prepare('DELETE FROM ec_inv_files WHERE expense_id = ? AND person_id = ?').run(cur.id, pid(personId));
            db.prepare('DELETE FROM ec_inv_events WHERE expense_id = ? AND person_id = ?').run(cur.id, pid(personId));
            db.prepare('DELETE FROM ec_inv_alerts WHERE expense_id = ? AND person_id = ?').run(cur.id, pid(personId));
            db.prepare('DELETE FROM ec_inv_expenses WHERE id = ? AND person_id = ?').run(cur.id, pid(personId));
            return { ok: true };
        })();
    }
    // Los cambios de estado que hace la persona a mano (la factura «Facturada» solo sale de subir un XML que pase la revisión)
    function act(personId, id, action) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (action === 'request' && cur.incomplete) return { error: 'INCOMPLETE' }; // primero se revisa lo que se puso solo (RFC, categoría, forma de pago)
            const now = nowIso();
            const set = (status, extra = '') => db.prepare(`UPDATE ec_inv_expenses SET status = ?, ${extra} updated_at = ? WHERE person_id = ? AND id = ?`).run(status, now, pid(personId), cur.id);
            if (action === 'request' && ['to_request', 'problem'].includes(cur.status)) { db.prepare("UPDATE ec_inv_expenses SET status = 'requested', problem = '', requested_at = ?, updated_at = ? WHERE person_id = ? AND id = ?").run(now, now, pid(personId), cur.id); addEvent(personId, cur.id, 'requested'); }
            else if (action === 'unrequest' && cur.status === 'requested') { db.prepare("UPDATE ec_inv_expenses SET status = 'to_request', requested_at = NULL, updated_at = ? WHERE person_id = ? AND id = ?").run(now, pid(personId), cur.id); addEvent(personId, cur.id, 'unrequested'); }
            else if (action === 'no_invoice' && ['to_request', 'requested', 'problem'].includes(cur.status)) { db.prepare("UPDATE ec_inv_expenses SET status = 'no_invoice', problem = '', updated_at = ? WHERE person_id = ? AND id = ?").run(now, pid(personId), cur.id); addEvent(personId, cur.id, 'no_invoice'); }
            else if (action === 'reopen' && cur.status === 'no_invoice') { set('to_request'); addEvent(personId, cur.id, 'reopened'); }
            else return { error: 'STATE' };
            return { expense: getExpense(personId, cur.id), before: cur };
        })();
    }

    // ---- la factura de un gasto ----
    const storageUsed = (personId) => db.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM ec_inv_files WHERE person_id = ?').get(pid(personId)).n;
    // El archivo se guarda CIFRADO entero (AAD = tabla|tipo (con su número si es foto o ticket)|id del gasto: iv.fileAad); `size` es el tamaño del archivo de verdad (el tope de espacio cuenta eso), `mime` su tipo REAL (lo decide el servidor por su contenido) y `enc_kid` la huella de la llave que lo cerró
    const FILE_T = 'ec_inv_files';
    const putFile = (personId, expenseId, kind, data, number = 1, mime = '') => db.prepare('INSERT INTO ec_inv_files (expense_id, person_id, kind, number, mime, data, size, enc_kid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(expense_id, kind, number) DO UPDATE SET mime = excluded.mime, data = excluded.data, size = excluded.size, enc_kid = excluded.enc_kid, created_at = excluded.created_at')
        .run(expenseId, pid(personId), kind, number, mime || (kind === 'xml' ? iv.DOC_MIMES.xml : iv.DOC_MIMES.pdf), fc.sealBuf(data, AAD(FILE_T, iv.fileAad(kind, number), expenseId)), data.length, fc.kid(), nowIso());
    const openFile = (r) => (r && r.data ? { data: fc.openBuf(Buffer.from(r.data), AAD(FILE_T, iv.fileAad(r.kind, r.number), r.expense_id)), size: r.size, mime: r.mime } : null);
    const getFile = (personId, expenseId, kind, number = 1) => openFile(db.prepare('SELECT expense_id, kind, number, mime, data, size FROM ec_inv_files WHERE person_id = ? AND expense_id = ? AND kind = ? AND number = ?').get(pid(personId), Number(expenseId) || 0, kind, number));
    // problems = las razones por las que el XML NO coincide (ya revisadas en la ruta). Con razones: el gasto pasa a «Con problema» y NO se guarda ningún archivo. Sin razones: se archiva el XML (y el PDF si vino) y queda «Facturada».
    function attachInvoice(personId, id, { xml, pdf, cfdi, problems }) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (cur.status === 'invoiced') return { error: 'ALREADY_INVOICED' };
            if (cur.incomplete) return { error: 'INCOMPLETE' }; // una factura se revisa contra el RFC y el total: antes hay que completar el gasto
            const list = [...problems];
            const uuidIdx = cfdi && cfdi.uuid ? blind(personId, 'uuid', cfdi.uuid) : '';
            if (uuidIdx && db.prepare('SELECT 1 FROM ec_inv_expenses WHERE person_id = ? AND uuid_idx = ? AND id <> ?').get(pid(personId), uuidIdx, cur.id)) list.push('UUID_USED');
            const now = nowIso();
            if (list.length) {
                db.prepare("UPDATE ec_inv_expenses SET status = 'problem', problem = ?, updated_at = ? WHERE person_id = ? AND id = ?").run(list.join(','), now, pid(personId), cur.id);
                addEvent(personId, cur.id, 'problem', list.join(','));
                return { expense: getExpense(personId, cur.id), ok: false, problems: list };
            }
            if (storageUsed(personId) + xml.length + (pdf ? pdf.length : 0) > iv.STORAGE_MAX_BYTES) return { error: 'STORAGE_FULL' };
            putFile(personId, cur.id, 'xml', xml);
            if (pdf) putFile(personId, cur.id, 'pdf', pdf);
            const summary = JSON.stringify({ issuerRfc: cfdi.issuerRfc, issuerName: cfdi.issuerName, date: cfdi.date, totalCents: cfdi.totalCents, uuid: cfdi.uuid, use: cfdi.use, payForm: cfdi.payForm });
            db.prepare("UPDATE ec_inv_expenses SET status = 'invoiced', problem = '', uuid = ?, uuid_idx = ?, cfdi_json = ?, invoiced_at = ?, updated_at = ? WHERE person_id = ? AND id = ?").run(seal(X, 'uuid', cur.id, cfdi.uuid), uuidIdx, seal(X, 'cfdi_json', cur.id, summary), now, now, pid(personId), cur.id);
            addEvent(personId, cur.id, 'invoiced');
            return { expense: getExpense(personId, cur.id), ok: true, problems: [] };
        })();
    }
    // El PDF se agrega (o se cambia) solo a un gasto ya facturado
    function setPdf(personId, id, pdf) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (cur.status !== 'invoiced') return { error: 'NOT_INVOICED' };
            const old = getFile(personId, cur.id, 'pdf');
            if (storageUsed(personId) - (old ? old.size : 0) + pdf.length > iv.STORAGE_MAX_BYTES) return { error: 'STORAGE_FULL' };
            putFile(personId, cur.id, 'pdf', pdf);
            addEvent(personId, cur.id, 'pdf_added');
            return { expense: getExpense(personId, cur.id) };
        })();
    }
    function removePdf(personId, id) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (!cur.hasPdf) return { error: 'NO_FILE' };
            db.prepare("DELETE FROM ec_inv_files WHERE expense_id = ? AND person_id = ? AND kind = 'pdf'").run(cur.id, pid(personId));
            addEvent(personId, cur.id, 'pdf_removed');
            return { expense: getExpense(personId, cur.id) };
        })();
    }
    // Quitar la factura archivada (XML y PDF): el gasto vuelve a «Pedida» si ya se había pedido, o a «Falta pedirla»
    function removeInvoice(personId, id) {
        return db.transaction(() => {
            const cur = getExpense(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (cur.status !== 'invoiced') return { error: 'NOT_INVOICED' };
            db.prepare("DELETE FROM ec_inv_files WHERE expense_id = ? AND person_id = ? AND kind IN ('xml', 'pdf')").run(cur.id, pid(personId)); // los tickets y las fotos NO se quitan con la factura
            db.prepare("UPDATE ec_inv_expenses SET status = ?, uuid = '', uuid_idx = '', cfdi_json = '', problem = '', invoiced_at = NULL, updated_at = ? WHERE person_id = ? AND id = ?").run(cur.requestedAt ? 'requested' : 'to_request', nowIso(), pid(personId), cur.id);
            addEvent(personId, cur.id, 'invoice_removed');
            return { expense: getExpense(personId, cur.id) };
        })();
    }

    // ---- lista y resumen ----
    const OPEN = "e.status IN ('to_request', 'requested')";
    function listExpenses(personId, { filter = 'all', month = '', entityId = 0, limit = 50, offset = 0, today, sort = 'recent', scope = '', projectId = 0, tripId = 0, noTrip = false, reimb = '' }) {
        const lim = Math.min(iv.PAGE_SIZE_MAX, Math.max(1, Number(limit) || 50)); const off = Math.max(0, Math.min(1000000, Number(offset) || 0));
        const where = ['e.person_id = ?']; const args = [pid(personId)];
        if (filter === 'open') { where.push(`${OPEN} AND e.deadline_on >= ?`); args.push(today); }
        else if (filter === 'overdue') { where.push(`${OPEN} AND e.deadline_on < ?`); args.push(today); }
        else if (['invoiced', 'problem', 'no_invoice'].includes(filter)) { where.push('e.status = ?'); args.push(filter); }
        else if (filter === 'incomplete') where.push('e.incomplete = 1'); // «Por completar» (gasto rápido)
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { where.push('substr(e.purchased_on, 1, 7) = ?'); args.push(month); }
        if (Number(entityId) > 0) { where.push('e.entity_id = ?'); args.push(Number(entityId)); }
        // PROYECTOS Y VIAJES: por ámbito, proyecto, viaje (o «sin viaje» dentro de un proyecto) y estado del reembolso
        if (iv.SCOPES.includes(scope)) { where.push('e.scope = ?'); args.push(scope); }
        if (Number(projectId) > 0) { where.push('e.project_id = ?'); args.push(Number(projectId)); }
        if (Number(tripId) > 0) { where.push('e.trip_id = ?'); args.push(Number(tripId)); } else if (noTrip && Number(projectId) > 0) where.push('e.trip_id IS NULL');
        if (iv.REIMB_STATES.includes(reimb)) { where.push("e.pay_kind = 'reimburse' AND e.reimb_status = ?"); args.push(reimb); }
        const sql = where.join(' AND ');
        const total = db.prepare(`SELECT COUNT(*) AS n FROM ec_inv_expenses e WHERE ${sql}`).get(...args).n;
        // «por vencer» (pieza 2): lo que sigue por pedir va primero, el que vence antes arriba (los «sin límite» al final de lo abierto); lo demás, del más reciente al más viejo
        const order = filter === 'open' || filter === 'overdue' ? 'e.deadline_on, e.id'
            : sort === 'due' ? "CASE WHEN e.status IN ('to_request', 'requested') THEN 0 ELSE 1 END, CASE WHEN e.status IN ('to_request', 'requested') THEN e.deadline_on ELSE '' END, e.purchased_on DESC, e.id DESC" : 'e.purchased_on DESC, e.id DESC';
        const rows = db.prepare(`${SELECT_EXPENSE} WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, lim, off).map(mapExpense);
        return { expenses: rows, total, limit: lim, offset: off };
    }
    function summary(personId, today, filt = {}) {
        const sc = iv.SCOPES.includes(filt.scope) ? filt.scope : ''; const en = Number(filt.entityId) > 0 ? Number(filt.entityId) : 0; // el Resumen también se puede ver por ámbito o por empresa
        const extra = `${sc ? ' AND scope = ?' : ''}${en ? ' AND entity_id = ?' : ''}`; const extraArgs = [...(sc ? [sc] : []), ...(en ? [en] : [])];
        const rows = db.prepare(`SELECT status, CASE WHEN status IN ('to_request', 'requested') AND deadline_on < ? THEN 1 ELSE 0 END AS late, COUNT(*) AS n, SUM(amount_cents) AS cents FROM ec_inv_expenses WHERE person_id = ?${extra} GROUP BY status, late`).all(today, pid(personId), ...extraArgs);
        const counts = { to_request: 0, requested: 0, invoiced: 0, problem: 0, no_invoice: 0, overdue: 0 }; let pendingCents = 0; let invoicedCents = 0; let toAsk = 0; let toAskLate = 0; // toAsk: lo que de veras falta pedir (sin lo que ya pidió)
        for (const r of rows) {
            const key = r.late ? 'overdue' : r.status;
            counts[key] += r.n;
            if (r.status === 'to_request') { toAsk += r.n; if (r.late) toAskLate += r.n; }
            if (['to_request', 'requested'].includes(r.status)) pendingCents += r.cents; // lo que sigue por facturar (incluye lo vencido)
            if (r.status === 'invoiced') invoicedCents += r.cents;
        }
        const soon = db.prepare(`${SELECT_EXPENSE} WHERE e.person_id = ? AND ${OPEN} AND e.deadline_on >= ? AND e.deadline_on <= ?${extra.replace(/ AND (scope|entity_id)/g, ' AND e.$1')} ORDER BY e.deadline_on, e.id LIMIT 5`).all(pid(personId), today, require('./endCustomers').addDays(today, 7), ...extraArgs).map(mapExpense);
        const incomplete = db.prepare(`SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ? AND incomplete = 1${extra}`).get(pid(personId), ...extraArgs).n; // los que siguen «Por completar»
        const first = db.prepare(`SELECT MIN(deadline_on) AS d FROM ec_inv_expenses WHERE person_id = ? AND status = 'to_request' AND deadline_on >= ? AND deadline_on <= ?${extra}`).get(pid(personId), today, require('./endCustomers').addDays(today, 7), ...extraArgs); // la primera que vence en la semana y todavía no pide
        return { counts, toAsk, toAskLate, toAskNext: (first && first.d) || '', pendingCents, invoicedCents, soon, incomplete, total: Object.values(counts).reduce((a, b) => a + b, 0) };
    }
    const dataCounts = (personId) => {
        const one = (sql) => db.prepare(sql).get(pid(personId)).n;
        const entities = one('SELECT COUNT(*) AS n FROM ec_inv_entities WHERE person_id = ?');
        const expenses = one('SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ?');
        const files = one('SELECT COUNT(*) AS n FROM ec_inv_files WHERE person_id = ?');
        const merchants = bizX ? bizX.bizCount(personId) : 0; // Negocios guardados a mano (cuentan como datos de la persona: se descargan y se borran con «Mis datos de Facturas»)
        const projects = projX ? projX.projProjects(personId) : 0; const trips = projX ? projX.projTrips(personId) : 0; // proyectos y viajes también son datos de la persona
        return { entities, expenses, files, constancias: csfX.csfCount(personId), merchants, projects, trips, total: entities + expenses + merchants + projects + trips };
    };

    // ---- para descargar ----
    const allExpenses = (personId) => db.prepare(`${SELECT_EXPENSE} WHERE e.person_id = ? ORDER BY e.purchased_on DESC, e.id DESC`).all(pid(personId)).map(mapExpense);
    const allFiles = (personId) => db.prepare('SELECT expense_id, kind, number, mime, data, size FROM ec_inv_files WHERE person_id = ? ORDER BY expense_id, kind, number').all(pid(personId)).map((r) => ({ expenseId: r.expense_id, kind: r.kind, number: r.number, mime: r.mime, data: openFile(r).data }));

    // ---- el agregado ANÓNIMO para el equipo de SGN: solo conteos por mes; jamás nombres, RFC, comercios ni importes ----
    function aggregate(todayUtc = new Date().toISOString().slice(0, 10)) {
        const total = {
            people: db.prepare('SELECT COUNT(DISTINCT person_id) AS n FROM ec_inv_entities').get().n,
            entities: db.prepare('SELECT COUNT(*) AS n FROM ec_inv_entities').get().n,
            expenses: db.prepare('SELECT COUNT(*) AS n FROM ec_inv_expenses').get().n,
            files: db.prepare('SELECT COUNT(*) AS n FROM ec_inv_files').get().n,
            bytes: db.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM ec_inv_files').get().n,
        };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, people: 0, entities: 0, expenses: 0, invoiced: 0, problem: 0, noInvoice: 0, open: 0, overdue: 0, files: 0, bytes: 0 }); return months.get(m); };
        db.prepare(`SELECT substr(created_at, 1, 7) AS m, COUNT(DISTINCT person_id) AS people, COUNT(*) AS expenses, SUM(status = 'invoiced') AS invoiced, SUM(status = 'problem') AS problem, SUM(status = 'no_invoice') AS no_invoice,
            SUM(status IN ('to_request', 'requested')) AS open, SUM(status IN ('to_request', 'requested') AND deadline_on < ?) AS overdue FROM ec_inv_expenses GROUP BY m`).all(todayUtc).forEach((r) => {
            Object.assign(row(r.m), { people: r.people, expenses: r.expenses, invoiced: r.invoiced || 0, problem: r.problem || 0, noInvoice: r.no_invoice || 0, open: r.open || 0, overdue: r.overdue || 0 });
        });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_inv_entities GROUP BY m').all().forEach((r) => { row(r.m).entities = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM ec_inv_files GROUP BY m').all().forEach((r) => { Object.assign(row(r.m), { files: r.n, bytes: r.bytes }); });
        const list = Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12);
        return { total, months: list };
    }

    // ---- borrar TODO lo de Facturas de una persona (archivos, bitácora, gastos, razones sociales y su estado) ----
    const deleteAll = db.transaction((personId) => {
        csfX.csfDeleteAll(personId); // el registro de constancias (versiones y archivos) y los archivos en espera
        mailX.mailDeleteAll(personId); // pieza 3: consentimientos, solicitudes por correo y su registro de envíos
        waX.waDeleteAll(personId); // pieza 6: consentimientos, solicitudes por WhatsApp y su registro de envíos
        portalX.portalDeleteAll(personId); // pieza 7: sus avisos «algo no coincide» de las guías de portales
        qrX.qrDeleteAll(personId); // pieza 4: sus solicitudes de factura por QR de ticket (datos fiscales, archivos y su liga con ella)
        teamX.teamDeleteAll(personId); // pieza 5: sus membresías en el equipo de una empresa y los avisos de la empresa (apuntan a sus razones sociales y gastos, así que van antes)
        bizX.bizDeleteAll(personId); // Negocios guardados a mano
        projX.projDeleteAll(personId); // proyectos y viajes (apuntan a las razones sociales, así que van antes)
        extras.deleteAllExtras(personId); // pieza 2: avisos, reglas, plazos, preferencias e historial (las reglas apuntan a las razones sociales, así que van antes)
        db.prepare('DELETE FROM ec_inv_files WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_inv_events WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_inv_expenses WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_inv_entities WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_inv_state WHERE person_id = ?').run(pid(personId));
        return true;
    });
    // «Borrar mi cuenta» (pieza 1 de Mi cartera) también borra Facturas: se engancha a la transacción de endPersons
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    // PIEZA 2 (reglas, plazos y avisos): sus tablas y consultas viven en endInvoicesRulesDb.js
    extras = require('./endInvoicesRulesDb')(db, { getEntity, getTz, getLimits, todayOf, nowIso, pid, seal, unseal, blind });
    // PIEZA 3 (pedir la factura por correo al comercio, APAGADO por omisión): sus tablas, la cola de salida y el consentimiento viven en endInvoicesMailDb.js
    mailX = require('./endInvoicesMailDb')(db, { getEntity, getExpense, act, addEvent, getTz, todayOf, pid, seal, unseal, readSetting, writeSetting });
    // PIEZA 6 (pedir la factura por WhatsApp, APAGADO por omisión y SIN proveedor): abrir WhatsApp con el mensaje listo (lo manda la persona) y, con proveedor, el envío por SGN con consentimiento (endInvoicesWaDb.js)
    waX = require('./endInvoicesWaDb')(db, { getEntity, getExpense, act, addEvent, getTz, todayOf, pid, seal, unseal, readSetting, writeSetting, savedWhatsapp: (personId, name) => bizX.bizSavedWhatsapp(personId, name), saveWhatsapp: (personId, name, digits) => bizX.bizSave(personId, { name, whatsapp: digits }) });
    // PIEZA 5 (Facturas del equipo, APAGADO por omisión): lo que una empresa ve de los viáticos de las personas que aceptan (endInvoicesTeamDb.js); va después de proyectos/cifrado de entidades porque usa getEntity/createEntity/getFile
    teamX = require('./endInvoicesTeamDb')(db, { getEntity, createEntity, getFile, todayOf, addLog: (personId, kind, detail) => extras.addLog(personId, kind, detail), pid, seal, unseal, readSetting, writeSetting, nowIso });
    // PIEZA 4 (comercios con SGN, APAGADO por omisión): la factura de un ticket con QR la entrega el comercio que usa SGN (endInvoicesQrDb.js); usa createExpense/act/attachInvoice de esta persona
    qrX = require('./endInvoicesQrDb')(db, { fc, AAD, getEntity, createExpense, act, attachInvoice, pid, seal, unseal, readSetting, writeSetting, nowIso });
    // PIEZA 7 (portales guiados, APAGADO por omisión): la guía paso a paso del portal de un comercio sobre su entrada del directorio (endInvoicesPortalDb.js); va DESPUÉS del directorio (pieza 4); la página guardada en «Negocios» se lee con bizX (se arma más abajo)
    portalX = require('./endInvoicesPortalDb')(db, { pid, readSetting, writeSetting, nowIso, savedWeb: (personId, name) => bizX.bizSavedWeb(personId, name) });
    // GRÁFICOS DE INICIO (2026-12-22, solo lectura, sin tablas): la lectura única que dibuja el inicio de Facturas vive en endInvoicesChartsDb.js
    // PROYECTOS, VIAJES Y EMPRESAS (2026-12-22): sus tablas, sus sumas y el reembolso viven en endInvoicesProjDb.js
    projX = require('./endInvoicesProjDb')(db, { iv, getEntity, selectExpense: SELECT_EXPENSE, mapExpense, nowIso, pid, seal, unseal, blind });
    // DOCUMENTOS DE CADA GASTO (2026-12-22): subir, ver, reemplazar y borrar tickets, fotos y PDF; el medidor de espacio (endInvoicesDocsDb.js)
    docsX = require('./endInvoicesDocsDb')(db, { fc, AAD, pid, nowIso, getExpense, addEvent, putFile, storageUsed });
    // la razón social de un gasto: primero la regla «Proyecto» (si el proyecto la tiene encendida), luego viático > tarjeta > categoría > predeterminada (endInvoicesRulesDb.js)
    const pickEntityFor = (personId, x) => (x.projectId ? projX.projPickFor(personId, x.projectId) : null) || extras.pickEntityFor(personId, x);
    const chartsX = require('./endInvoicesChartsDb')(db, { pid, unseal, projects: (personId, today, range) => projX.projChartRows(personId, today, range), hasProjects: (personId) => projX.projProjects(personId) > 0 });
    // EL REGISTRO DE LA CONSTANCIA (2026-12-22): versiones con todos sus datos y su archivo, CIFRADOS, y el archivo que espera a que se guarde la razón social. Sus tablas se crean aquí, antes del cifrado de arranque.
    csfX = require('./endInvoicesCsfDb')(db, { fc, AAD, blind, nowIso, pid });
    // Crear o actualizar la razón social y guardar la versión de su constancia en UNA transacción (o ambas o ninguna)
    const createEntityWithConstancia = (personId, f, read, readId) => db.transaction(() => {
        const made = createEntity(personId, f);
        if (made.error) return made;
        return { ...made, csf: csfX.csfAdd(personId, made.entity.id, read, readId) };
    })();
    const updateEntityWithConstancia = (personId, id, f, read, readId) => db.transaction(() => {
        const out = updateEntity(personId, id, f);
        if (out.error) return out;
        return { ...out, csf: csfX.csfAdd(personId, out.entity.id, read, readId) };
    })();
    // NEGOCIOS (los lugares de compra y lo que la persona guarda de cada uno, 2026-12-22): su tabla y sus consultas viven en endInvoicesBizDb.js
    bizX = require('./endInvoicesBizDb')(db, { iv, extras, getExpense, nowIso, pid, seal, unseal, blind });
    // «MI RFC» (2026-12-22): marcar, cambiar o quitar el RFC propio de la persona (endInvoicesSelfDb.js; la columna is_self se crea arriba)
    const selfX = require('./endInvoicesSelfDb')(db, { getEntity, countActiveEntities, getLimits, nowIso, pid });
    // CIFRADO: al arrancar, vuelve a cifrar lo que estaba en claro o con una llave vieja (idempotente) y deja el estado para la pantalla de SaaS
    const crypt = require('./endInvoicesCrypto')(db, { fc, AAD });
    crypt.boot();

    return {
        isEnabled, setEnabled, getLimits, setLimits, getTz, setTz, todayOf, getEntity, listEntities, countActiveEntities, createEntity, updateEntity, setEntityArchived, deleteEntity, getExpense, findByUid, createExpense, createQuickExpense, recentPlaces, updateExpense, deleteExpense, act,
        listEvents, attachInvoice, setPdf, removePdf, removeInvoice, getFile, storageUsed, listExpenses, summary, dataCounts, allExpenses, allFiles, aggregate, deleteAll,
        cryptoState: fc.state, cryptoReady: fc.ready, cryptoStatus: crypt.status,
        createEntityWithConstancia, updateEntityWithConstancia,
        ...extras, ...mailX, ...waX, ...teamX, ...qrX, ...portalX, ...csfX, ...bizX, ...chartsX, ...selfX, ...projX, ...docsX, pickEntityFor,
    };
};
