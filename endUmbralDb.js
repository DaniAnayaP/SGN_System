'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Base de datos» de cada servicio (Daniel, 2026-12-15, Detalle 6). Una pantalla de SOLO LECTURA por servicio (Soporte, Finanzas personales, Facturas, Conecta, GPS, Inversiones, Préstamos y Plan Equipo) en el
// apartado «Administración» del grupo UMBRAL de la barra de SaaS. Una sola página (Admin-BaseDatos.html?servicio=…) y una sola ruta, parametrizadas por servicio; cada servicio tiene su propia hoja en el árbol de Equipo SaaS
// (saas-db-<servicio>, apartado «tabla»).
//
//   GET /api/admin/umbral-db/:service   →   { service, hasDb, tables:[{ name, rows, bytes, state }], totals, db:{ totalBytes, lastBackupAt } }
//
// Lo que el equipo ve es SOLO CONTEO ANÓNIMO: por cada tabla del servicio, cuántas filas tiene, cuánto pesa (aproximado) y si tiene datos, está vacía o todavía no existe. Jamás una fila, un nombre, un monto, un teléfono ni nada
// que identifique a una persona: esta ruta nunca hace un SELECT de columnas, solo COUNT(*) y la suma del tamaño de las páginas. Los nombres de tabla salen de la lista fija de abajo (nunca de la petición).
//   · Ver la pantalla = tener cualquier hoja de «saas-db-<servicio>» en el árbol de Equipo SaaS; el administrador principal siempre. Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo SaaS).
//   · Conecta y GPS todavía no tienen tablas propias de las personas: la ruta responde `hasDb:false` y la pantalla lo dice. (Las tablas de mensajes y llamadas de Conecta son de cada negocio y guardan conversaciones: no se listan.)
//   · «Última copia de respaldo» es la de TODA la base (el respaldo manual de Reinicio del Sistema, VACUUM INTO); no existe respaldo por servicio. Solo se devuelve la fecha, nunca el nombre ni la ruta del archivo.
//   · No crea ni cambia ninguna tabla y no escribe nada: no lleva historial de cambios. Lo nuevo va al final de cada lista (el orden no se guarda, pero así queda estable).
// ---------------------------------------------------------------------------

// Servicio → hoja del árbol y tablas (las que hoy existen en db.js / end*Db.js). Una tabla pertenece a UN solo servicio.
const SERVICES = {
    support: {
        item: 'saas-db-support',
        tables: ['ec_person_pin_resets', 'ec_person_tickets', 'ec_person_ticket_msgs', 'ec_person_ticket_files'],
    },
    finance: {
        item: 'saas-db-finance',
        tables: ['ec_fin_state', 'ec_fin_books', 'ec_fin_cards', 'ec_fin_card_totals', 'ec_fin_movements', 'ec_fin_receipts', 'ec_fin_budgets', 'ec_fin_goals'],
    },
    invoices: {
        item: 'saas-db-invoices',
        tables: ['ec_inv_state', 'ec_inv_entities', 'ec_inv_expenses', 'ec_inv_files', 'ec_inv_events', 'ec_inv_mail_consent', 'ec_inv_mail_req', 'ec_inv_mail_out', 'ec_inv_wa_consent', 'ec_inv_wa_req', 'ec_inv_wa_out', 'ec_inv_team_cfg', 'ec_inv_team_members', 'ec_inv_team_nudges', 'ec_inv_qr_cfg', 'ec_inv_qr_requests', 'ec_inv_qr_files', 'ec_inv_directory', 'ec_inv_portal_guides', 'ec_inv_portal_reports',
            'ec_inv_rules', 'ec_inv_windows', 'ec_inv_alerts', 'ec_inv_prefs', 'ec_inv_log'],
    },
    connect: { item: 'saas-db-connect', tables: [] },
    gps: { item: 'saas-db-gps', tables: [] },
    invest: {
        item: 'saas-db-invest',
        tables: ['ec_opp_offers', 'ec_opp_profiles', 'ec_opp_interests'],
    },
    loans: {
        item: 'saas-db-loans',
        tables: ['ec_loan_allies', 'ec_loan_people', 'ec_loan_requests', 'ec_loan_payments', 'ec_loan_events'],
    },
    spaces: {
        item: 'saas-db-spaces',
        tables: ['ec_space_spaces', 'ec_space_members', 'ec_space_invites', 'ec_space_expenses', 'ec_space_parts', 'ec_space_payments', 'ec_space_goals', 'ec_space_contribs', 'ec_space_wants', 'ec_space_pot',
            'ec_space_log', 'ec_space_notices', 'ec_space_erasures'],
    },
    notes: {
        item: 'saas-db-notes',
        tables: ['ec_note_cats', 'ec_notes', 'ec_note_items'],
    },
    calendar: {
        item: 'saas-db-calendar',
        tables: ['ec_cal_events'],
    },
    training: {
        item: 'saas-db-training',
        tables: ['ec_train_plans', 'ec_train_items', 'ec_train_assign', 'ec_train_prog', 'ec_train_blocks'],
    },
    tips: {
        item: 'saas-db-tips',
        tables: ['ec_tip_saves', 'ec_tip_recent', 'ec_tip_useful'],
    },
    frases: {
        item: 'saas-db-frases',
        tables: ['ec_frase_saves'],
    },
    checador: {
        item: 'saas-db-checador',
        tables: ['chkp_places', 'chkp_jornada', 'chkp_jornada_kinds', 'chkp_plans', 'chkp_plan_periods', 'chkp_days', 'chkp_punches', 'chkp_consents', 'chkw_clients', 'chkw_visits', 'chkt_groups', 'chkt_shifts', 'chkt_places', 'chkt_members', 'chkt_invites', 'chkt_punches', 'chkt_days', 'chkt_extra', 'chkt_faces', 'chkt_photos', 'mi_face_keys'],
    },
    // Mercadito (pieza 2, 2026-12-23): las publicaciones de cada persona (mkt_items); sus ajustes (mkt_settings) son de SGN, no de una persona.
    mercadito: { item: 'saas-db-mercadito', tables: ['mkt_items'] },
    // «Mi biblioteca y Análisis» (2026-12-24): las invitaciones (lo compartido), los reportes de las personas y las copias guardadas
    library: { item: 'saas-db-library', tables: ['lib_shares', 'lib_reports', 'lib_copies'] },
};

// Por encima de este tamaño de base no se mide cada tabla (recorrer las páginas de una base grande bloquea el servidor un rato): solo se cuentan filas.
const MAX_DB_BYTES_FOR_TABLE_SIZES = 1024 * 1024 * 1024;
const PAYLOAD_TTL_MS = 30 * 1000;
const SIZES_TTL_MS = 10 * 60 * 1000;

module.exports = function registerEndUmbralDb(app, deps) {
    const { requireAuth, requireAdmin, getSaasUserGrants, db, systemReset } = deps;
    const payloadCache = new Map(); // servicio → { at, data }
    const sizesCache = new Map(); // servicio → { at, sizes: { tabla: bytes|null } }

    const hasScreen = (req, service) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === SERVICES[service].item);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a esta base de datos.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    const tableExists = (name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name);
    // Los nombres de tabla salen de SERVICES (fijos), jamás de la petición: por eso pueden ir entre comillas dentro del SQL.
    const countRows = (name) => db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n;
    const dbTotalBytes = () => {
        try { return db.pragma('page_count', { simple: true }) * db.pragma('page_size', { simple: true }); } catch { return null; }
    };
    // Tamaño aproximado de una tabla con sus índices: suma de las páginas que usa (tabla virtual dbstat). Si esta compilación de SQLite no la trae, o falla, queda null («—»).
    const tableBytes = (name) => {
        try {
            const row = db.prepare('SELECT SUM(pgsize) AS bytes FROM dbstat WHERE name IN (SELECT name FROM sqlite_master WHERE tbl_name = ?)').get(name);
            return row && row.bytes != null ? Number(row.bytes) : null;
        } catch { return null; }
    };
    const sizesFor = (service, total) => {
        const hit = sizesCache.get(service);
        if (hit && Date.now() - hit.at < SIZES_TTL_MS) return hit.sizes;
        const sizes = {};
        const measure = total != null && total <= MAX_DB_BYTES_FOR_TABLE_SIZES;
        SERVICES[service].tables.forEach((name) => { sizes[name] = measure ? tableBytes(name) : null; });
        sizesCache.set(service, { at: Date.now(), sizes });
        return sizes;
    };
    const lastBackupAt = () => {
        try { const last = systemReset && systemReset.lastBackup(); return last && last.createdAt ? String(last.createdAt) : null; } catch { return null; }
    };
    const build = (service) => {
        const def = SERVICES[service];
        const total = dbTotalBytes();
        const sizes = sizesFor(service, total);
        const tables = def.tables.map((name) => {
            if (!tableExists(name)) return { name, rows: null, bytes: null, state: 'missing' };
            const rows = countRows(name);
            return { name, rows, bytes: sizes[name] == null ? null : sizes[name], state: rows > 0 ? 'data' : 'empty' };
        });
        const sumBytes = tables.every((t) => t.bytes == null) ? null : tables.reduce((n, t) => n + (t.bytes || 0), 0);
        return {
            service,
            hasDb: def.tables.length > 0,
            tables,
            totals: { tables: tables.length, rows: tables.reduce((n, t) => n + (t.rows || 0), 0), bytes: sumBytes },
            db: { totalBytes: total, lastBackupAt: lastBackupAt() },
        };
    };

    app.get('/api/admin/umbral-db/:service', requireAuth, requireAdmin, (req, res) => {
        const service = String(req.params.service || '');
        if (!Object.prototype.hasOwnProperty.call(SERVICES, service)) return res.status(404).json({ code: 'NOT_FOUND', message: 'Ese servicio no existe.' });
        if (!hasScreen(req, service)) return noScreen(res);
        noStore(res);
        const hit = payloadCache.get(service);
        if (hit && Date.now() - hit.at < PAYLOAD_TTL_MS) return res.json(hit.data);
        const data = build(service);
        payloadCache.set(service, { at: Date.now(), data });
        return res.json(data);
    });

    // Un error en esta ruta nunca enseña detalles
    app.use('/api/admin/umbral-db', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        console.error('[umbral-db] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(500).json({ code: 'ERROR' });
    });
    return { SERVICES, hasScreen };
};
module.exports.SERVICES = SERVICES;
