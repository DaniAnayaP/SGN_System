'use strict';
// ---------------------------------------------------------------------------
// «Facturas para personas» · CIFRADO, la migración y el estado (Daniel, 2026-12-12: «Sí, cífralos»). endInvoicesDb.js lo carga con UNA línea, después de crear todas las tablas.
//   · Al ARRANCAR, con llave buena, vuelve a cifrar lo que estaba en claro (datos de antes del cifrado) y lo que se cifró con una llave vieja (rotación). Es IDEMPOTENTE: la segunda vez no cambia nada.
//   · Antes de tocar nada revisa que la llave puesta sea la que cerró los datos: si hay datos cerrados con una llave que NO está (ni como vieja), la llave se marca «no sirve» y NO se toca nada (falla cerrado).
//   · Los logs llevan SOLO conteos y códigos: jamás un dato ni la llave.
//   · Lo que se cifra por tabla (PLAN) y qué índice ciego sale de cada dato vive aquí, en un solo lugar.
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');
const csfDb = require('./endInvoicesCsfDb'); // el registro de la constancia: su huella ciega se calcula sobre el contenido canónico

const BATCH = 300;
const PLAN = [
    { table: 'ec_inv_entities', label: 'entities', text: ['rfc', 'name', 'zip', 'alias', 'email'], blind: [{ col: 'rfc_idx', from: 'rfc', scope: 'rfc', norm: (v) => v }] },
    {
        table: 'ec_inv_expenses', label: 'expenses', text: ['merchant', 'folio', 'note', 'uuid', 'cfdi_json'],
        blind: [{ col: 'merchant_key', from: 'merchant', scope: 'merchant', norm: iv.merchantKey }, { col: 'folio_key', from: 'folio', scope: 'folio', norm: iv.folioKey }, { col: 'uuid_idx', from: 'uuid', scope: 'uuid', norm: (v) => v }],
    },
    { table: 'ec_inv_windows', label: 'windows', text: ['merchant'], blind: [{ col: 'merchant_key', from: 'merchant', scope: 'merchant', norm: iv.merchantKey }] },
    { table: 'ec_inv_rules', label: 'rules', text: ['card_alias'], blind: [] },
    { table: 'ec_inv_log', label: 'log', text: ['detail'], blind: [] },
    { table: 'ec_inv_mail_req', label: 'mail', text: ['to_email', 'reply_email'], blind: [] }, // pieza 3: el correo del comercio y el correo donde la persona recibe la factura
    { table: 'ec_inv_wa_req', label: 'wa', text: ['to_phone', 'reply_email'], blind: [] }, // pieza 6: el WhatsApp del comercio y el correo donde la persona recibe la factura (lo que va por WhatsApp de SGN)
    { table: 'ec_inv_team_cfg', label: 'team', text: ['co_name', 'co_rfc', 'co_zip'], blind: [] }, // pieza 5: los datos de la razón social de la empresa (nombre, RFC y CP) que comparte con su equipo
    { table: 'ec_inv_qr_requests', label: 'qr', text: ['rfc', 'name', 'zip', 'email', 'uuid'], blind: [{ col: 'uuid_idx', from: 'uuid', scope: 'qruuid', by: 'client_id', norm: (v) => v }] }, // pieza 4: lo que la persona pidió por el QR de un ticket (RFC, nombre, CP, correo) y el UUID de lo entregado; el índice ciego del UUID es por comercio
    { table: 'ec_inv_csf_versions', label: 'csf', text: ['data'], blind: [{ col: 'data_idx', from: 'data', scope: 'csf', norm: csfDb.canonText }] }, // el registro de la constancia: todos sus datos (JSON) y la huella ciega de su contenido
    { table: 'ec_inv_projects', label: 'projects', text: ['name', 'note'], blind: [{ col: 'name_key', from: 'name', scope: 'project', norm: iv.merchantKey }] }, // Proyectos (2026-12-22): su nombre y su nota; la llave ciega del nombre es única por persona y empresa
    { table: 'ec_inv_trips', label: 'trips', text: ['name', 'note'], blind: [{ col: 'name_key', from: 'name', scope: 'trip', norm: iv.merchantKey }] }, // Viajes: su nombre y su nota; la llave ciega del nombre es única por proyecto
    { table: 'ec_inv_merchants', label: 'merchants', text: ['name', 'web', 'whatsapp', 'email', 'note'], blind: [{ col: 'merchant_key', from: 'name', scope: 'merchant', norm: iv.merchantKey }] }, // Negocios: cómo pedir su factura (misma clave ciega que los gastos y los plazos)
];
const FILES = 'ec_inv_files';
const CSF_T = 'ec_inv_csf_versions'; // sus archivos (columna `file`, llave en `enc_kid`) y los que esperan en ec_inv_csf_pending (no se rotan: duran 15 minutos, se borran)
const CSF_P = 'ec_inv_csf_pending';
const QR_F = 'ec_inv_qr_files'; // pieza 4: el XML y el PDF que entregó un comercio (llave en `enc_kid`; llave primaria compuesta request_id + kind)

module.exports = function createEndInvoicesCrypto(db, { fc, AAD, say = (line) => console.log(line) }) {
    let last = { at: '', sealed: 0, resealed: 0, files: 0, plainFiles: 0, errors: 0, scrubbed: false, skipped: '' };

    // Las huellas de llave que aparecen en los datos y que NO tengo (ni como llave vieja)
    function unknownKids() {
        const kids = new Set();
        for (const plan of PLAN) {
            for (const col of plan.text) {
                db.prepare(`SELECT DISTINCT substr(${col}, 8, 8) AS k FROM ${plan.table} WHERE ${col} LIKE 'enc:v1:%'`).all().forEach((r) => { if (/^[0-9a-f]{8}$/.test(r.k)) kids.add(r.k); });
            }
        }
        db.prepare(`SELECT DISTINCT enc_kid AS k FROM ${FILES} WHERE enc_kid <> ''`).all().forEach((r) => kids.add(r.k));
        db.prepare(`SELECT DISTINCT enc_kid AS k FROM ${CSF_T} WHERE file IS NOT NULL AND enc_kid <> ''`).all().forEach((r) => kids.add(r.k));
        db.prepare(`SELECT DISTINCT enc_kid AS k FROM ${QR_F} WHERE enc_kid <> ''`).all().forEach((r) => kids.add(r.k));
        return [...kids].filter((k) => !fc.knows(k));
    }

    // Lo que falta por cifrar o por volver a cifrar con la llave de ahora (para la pantalla de SaaS y los logs)
    function pending() {
        const byTable = {};
        let total = 0;
        for (const plan of PLAN) {
            const clauses = plan.text.map((c) => `(${c} <> '' AND ${c} NOT LIKE 'enc:v1:%')`);
            const args = [];
            if (fc.ready()) plan.text.forEach((c) => { clauses.push(`(${c} LIKE 'enc:v1:%' AND substr(${c}, 8, 8) <> ?)`); args.push(fc.kid()); });
            const n = db.prepare(`SELECT COUNT(*) AS n FROM ${plan.table} WHERE ${clauses.join(' OR ')}`).get(...args).n;
            byTable[plan.label] = n; total += n;
        }
        const files = fc.ready() ? db.prepare(`SELECT COUNT(*) AS n FROM ${FILES} WHERE enc_kid <> ?`).get(fc.kid()).n : db.prepare(`SELECT COUNT(*) AS n FROM ${FILES} WHERE enc_kid = ''`).get().n;
        const csfFiles = fc.ready() ? db.prepare(`SELECT COUNT(*) AS n FROM ${CSF_T} WHERE file IS NOT NULL AND enc_kid <> ?`).get(fc.kid()).n : 0;
        const qrFiles = fc.ready() ? db.prepare(`SELECT COUNT(*) AS n FROM ${QR_F} WHERE enc_kid <> ?`).get(fc.kid()).n : 0;
        byTable.files = files + csfFiles + qrFiles; total += files + csfFiles + qrFiles;
        return { total, byTable };
    }

    function fixRow(plan, r, stats) {
        const plain = {}; const sets = {};
        for (const col of plan.text) {
            const v = r[col];
            const aad = AAD(plan.table, col, r.id);
            if (v === '') { plain[col] = ''; continue; }
            if (fc.isSealed(v)) {
                plain[col] = fc.open(v, aad);
                if (!fc.textIsCurrent(v)) { sets[col] = fc.seal(plain[col], aad); stats.resealed += 1; }
            } else { plain[col] = v; sets[col] = fc.seal(v, aad); stats.sealed += 1; }
        }
        for (const b of plan.blind) {
            const want = b.norm(plain[b.from]);
            if (want === '') { if (r[b.col] !== '') sets[b.col] = ''; continue; }
            if (!fc.blindIsCurrent(r[b.col])) sets[b.col] = fc.blind(b.by === 'client_id' ? `c${r.client_id}|${b.scope}` : `p${r.person_id}|${b.scope}`, want); // por persona (lo de siempre) o, en los comercios, por cliente
        }
        const names = Object.keys(sets);
        if (names.length) db.prepare(`UPDATE ${plan.table} SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`).run(...names.map((n) => sets[n]), r.id);
    }
    function migrateTable(plan, stats) {
        const cols = ['id', ...(plan.blind.length ? [plan.blind[0].by === 'client_id' ? 'client_id' : 'person_id'] : []), ...plan.text, ...plan.blind.map((b) => b.col)]; // person_id solo hace falta para las llaves ciegas (la tabla de las empresas no lo tiene)
        let lastId = 0;
        for (;;) {
            const rows = db.prepare(`SELECT ${cols.join(', ')} FROM ${plan.table} WHERE id > ? ORDER BY id LIMIT ${BATCH}`).all(lastId);
            if (!rows.length) break;
            db.transaction(() => { for (const r of rows) { lastId = r.id; try { fixRow(plan, r, stats); } catch { stats.errors += 1; } } })();
        }
    }
    function migrateFiles(stats) {
        const todo = db.prepare(`SELECT expense_id, kind, number, enc_kid FROM ${FILES} WHERE enc_kid <> ? ORDER BY expense_id, kind, number`).all(fc.kid());
        for (const t of todo) {
            try {
                db.transaction(() => {
                    const row = db.prepare(`SELECT data FROM ${FILES} WHERE expense_id = ? AND kind = ? AND number = ?`).get(t.expense_id, t.kind, t.number);
                    const aad = AAD(FILES, iv.fileAad(t.kind, t.number), t.expense_id); // el tipo y el número van en el dato asociado (documentos de cada gasto)
                    const raw = Buffer.from(row.data);
                    const plain = t.enc_kid === '' ? raw : fc.openBuf(raw, aad);
                    db.prepare(`UPDATE ${FILES} SET data = ?, enc_kid = ? WHERE expense_id = ? AND kind = ? AND number = ?`).run(fc.sealBuf(plain, aad), fc.kid(), t.expense_id, t.kind, t.number);
                })();
                stats.files += 1;
                if (t.enc_kid === '') stats.plainFiles += 1;
            } catch { stats.errors += 1; }
        }
    }

    // Los archivos de las versiones de constancia: se vuelven a cerrar con la llave de ahora (AAD = tabla|file|id de la versión)
    function migrateCsfFiles(stats) {
        const todo = db.prepare(`SELECT id, enc_kid FROM ${CSF_T} WHERE file IS NOT NULL AND enc_kid <> ? ORDER BY id`).all(fc.kid());
        for (const t of todo) {
            try {
                db.transaction(() => {
                    const row = db.prepare(`SELECT file FROM ${CSF_T} WHERE id = ?`).get(t.id);
                    const aad = AAD(CSF_T, 'file', t.id);
                    const raw = Buffer.from(row.file);
                    const plain = t.enc_kid === '' ? raw : fc.openBuf(raw, aad);
                    db.prepare(`UPDATE ${CSF_T} SET file = ?, enc_kid = ? WHERE id = ?`).run(fc.sealBuf(plain, aad), fc.kid(), t.id);
                })();
                stats.files += 1;
            } catch { stats.errors += 1; }
        }
    }

    // Los archivos que entregaron los comercios (pieza 4): se vuelven a cerrar con la llave de ahora (AAD = tabla|tipo|id de la solicitud)
    function migrateQrFiles(stats) {
        const todo = db.prepare(`SELECT request_id, kind, enc_kid FROM ${QR_F} WHERE enc_kid <> ? ORDER BY request_id, kind`).all(fc.kid());
        for (const t of todo) {
            try {
                db.transaction(() => {
                    const row = db.prepare(`SELECT data FROM ${QR_F} WHERE request_id = ? AND kind = ?`).get(t.request_id, t.kind);
                    const aad = AAD(QR_F, t.kind, t.request_id);
                    const raw = Buffer.from(row.data);
                    const plain = t.enc_kid === '' ? raw : fc.openBuf(raw, aad);
                    db.prepare(`UPDATE ${QR_F} SET data = ?, enc_kid = ? WHERE request_id = ? AND kind = ?`).run(fc.sealBuf(plain, aad), fc.kid(), t.request_id, t.kind);
                })();
                stats.files += 1;
            } catch { stats.errors += 1; }
        }
    }

    // Al arrancar. Devuelve el resumen (también queda en `status().last`).
    function boot() {
        const stats = { at: new Date().toISOString(), sealed: 0, resealed: 0, files: 0, plainFiles: 0, errors: 0, scrubbed: false, skipped: '' };
        if (!fc.ready()) {
            const p = pending();
            stats.skipped = fc.state();
            say(`[facturas] cifrado: ${fc.state() === 'bad' ? `la llave ${fc.name} no sirve (se espera 32 bytes en base64)` : `falta la llave ${fc.name}`}; el servicio no abrirá hasta ponerla.${p.total ? ` Datos aún en claro: ${p.total}.` : ''}`);
            last = stats; return stats;
        }
        // lo que espera su guardado dura 15 minutos: con otra llave simplemente se tira (la persona vuelve a subir su constancia)
        try { db.prepare(`DELETE FROM ${CSF_P} WHERE enc_kid <> ?`).run(fc.kid()); } catch { stats.errors += 1; }
        const unknown = unknownKids();
        if (unknown.length) {
            fc.markBad('unknown_kid'); stats.skipped = 'unknown_kid';
            say(`[facturas] cifrado: hay datos cerrados con ${unknown.length} llave(s) que NO están puestas en ${fc.name} ni en ${fc.name}_OLD; no se toca nada y el servicio no abrirá.`);
            last = stats; return stats;
        }
        // SQLite no borra lo viejo al reescribir: con «secure_delete» lo que se libera se llena de ceros, así el dato en claro no se queda en páginas sueltas del archivo
        const secureBefore = db.pragma('secure_delete', { simple: true });
        db.pragma('secure_delete = ON');
        try { PLAN.forEach((plan) => migrateTable(plan, stats)); migrateFiles(stats); migrateCsfFiles(stats); migrateQrFiles(stats); } finally { db.pragma(`secure_delete = ${secureBefore ? 'ON' : 'OFF'}`); }
        // Si había datos en claro: se vacía el diario (WAL) y se reconstruye el archivo para que no quede ninguna copia vieja en claro (solo la primera vez)
        if (stats.sealed > 0 || stats.plainFiles > 0) {
            try { db.pragma('wal_checkpoint(TRUNCATE)'); db.exec('VACUUM'); db.pragma('wal_checkpoint(TRUNCATE)'); stats.scrubbed = true; } catch { stats.errors += 1; }
        }
        last = stats;
        say(`[facturas] cifrado listo.${stats.sealed || stats.resealed || stats.files || stats.errors ? ` Se cifraron ${stats.sealed} datos, se volvieron a cifrar ${stats.resealed} y ${stats.files} archivos${stats.errors ? `; ${stats.errors} con error (se reintentan en el próximo arranque)` : ''}.${stats.scrubbed ? ' Se limpió el archivo de la base de copias viejas.' : ''}` : ''}`);
        return stats;
    }

    const status = () => { const p = pending(); return { state: fc.state(), ready: fc.ready(), hasOld: fc.hasOld(), pending: p.total, pendingByTable: p.byTable, last }; };
    return { boot, status, pending, unknownKids };
};
