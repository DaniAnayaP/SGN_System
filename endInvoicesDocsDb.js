'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · DOCUMENTOS DE CADA GASTO (2026-12-22), dentro de la base de Facturas (endInvoicesDb.js lo carga con UNA línea).
//   Cada gasto puede llevar hasta 5 clases de documentos, TODOS opcionales: ticket de compra (ticket_buy), ticket de pago (ticket_pay), factura en PDF (pdf), XML (xml) y hasta 8 FOTOS (photo, número 1 a 8).
//   Todo vive en la MISMA tabla `ec_inv_files`, que ahora tiene por llave (gasto, tipo, número): sin tablas nuevas. El XML y el PDF de siempre quedan como el número 1.
//   · El archivo se guarda CIFRADO entero con INVOICES_ENC_KEY (fieldCrypto.js), con el tipo y el NÚMERO como dato asociado (iv.fileAad): una foto no se puede pasar por otra, ni un ticket por una factura.
//   · El tipo REAL del archivo (columna `mime`) lo decide el servidor por sus primeros bytes (iv.sniffDoc), nunca por el nombre ni por lo que diga el navegador.
//   · `size` es el tamaño del archivo de verdad: el tope de espacio (500 MB por persona, iv.STORAGE_MAX_BYTES) cuenta TODOS los documentos.
//   · La MIGRACIÓN de la tabla vieja (llave gasto+tipo, solo xml y pdf) se hace UNA vez, dentro de una transacción, sin tocar el contenido cifrado de nadie: los archivos de antes pasan tal cual con el número 1.
//   · Aquí NADA se loguea con contenido: los errores son códigos.
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');

const T = 'ec_inv_files';
const FILES_DDL = (name) => `CREATE TABLE IF NOT EXISTS ${name} (
    expense_id INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
    person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('xml', 'pdf', 'ticket_buy', 'ticket_pay', 'photo')),
    number     INTEGER NOT NULL DEFAULT 1,
    mime       TEXT NOT NULL DEFAULT '',
    data       BLOB NOT NULL,
    size       INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    enc_kid    TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (expense_id, kind, number),
    CHECK ((kind = 'photo' AND number BETWEEN 1 AND ${iv.DOC_PHOTO_MAX}) OR (kind <> 'photo' AND number = 1))
)`;
const ensureIndex = (db) => db.exec('CREATE INDEX IF NOT EXISTS idx_ec_inv_files_person ON ec_inv_files(person_id, kind, size)');

// La tabla de antes (llave gasto+tipo, solo xml y pdf) pasa a la nueva sin perder nada. IDEMPOTENTE: si ya tiene la columna `number`, no hace nada. Todo dentro de UNA transacción (si algo no cuadra, se deshace y la tabla vieja queda como estaba).
function migrate(db) {
    const cols = db.prepare(`PRAGMA table_info(${T})`).all().map((c) => c.name);
    if (cols.includes('number')) { ensureIndex(db); return { migrated: false, rows: 0 }; }
    let rows = 0;
    db.transaction(() => {
        const before = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM ${T}`).get();
        db.exec(`ALTER TABLE ${T} RENAME TO ${T}_v1`);
        db.exec(FILES_DDL(T));
        db.exec(`INSERT INTO ${T} (expense_id, person_id, kind, number, mime, data, size, created_at, enc_kid)
            SELECT expense_id, person_id, kind, 1, CASE kind WHEN 'xml' THEN 'application/xml' ELSE 'application/pdf' END, data, size, created_at, enc_kid FROM ${T}_v1`);
        const after = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM ${T}`).get();
        if (after.n !== before.n || after.bytes !== before.bytes) throw new Error('FILES_MIGRATION_MISMATCH'); // algo no cuadra: se deshace todo
        db.exec(`DROP TABLE ${T}_v1`);
        rows = after.n;
    })();
    ensureIndex(db);
    return { migrated: true, rows };
}

module.exports = function createEndInvoicesDocsDb(db, { fc, AAD, pid, nowIso, getExpense, addEvent, putFile, storageUsed }) {
    // los documentos de un gasto SIN abrir ninguno (solo lo que se necesita para dibujar la sección): tipo, número, tipo real, tamaño y cuándo
    const docList = (personId, expenseId) => db.prepare(`SELECT kind, number, mime, size, created_at FROM ${T} WHERE person_id = ? AND expense_id = ? ORDER BY kind, number`).all(pid(personId), Number(expenseId) || 0)
        .map((r) => ({ kind: r.kind, number: r.number, mime: r.mime, size: r.size, createdAt: r.created_at }));
    // un documento abierto (descifrado): { data, size, mime } o null
    const docGet = (personId, expenseId, kind, number = 1) => {
        const r = db.prepare(`SELECT expense_id, kind, number, mime, data, size FROM ${T} WHERE person_id = ? AND expense_id = ? AND kind = ? AND number = ?`).get(pid(personId), Number(expenseId) || 0, kind, Number(number) || 0);
        return r && r.data ? { data: fc.openBuf(Buffer.from(r.data), AAD(T, iv.fileAad(r.kind, r.number), r.expense_id)), size: r.size, mime: r.mime || (r.kind === 'xml' ? iv.DOC_MIMES.xml : iv.DOC_MIMES.pdf) } : null;
    };
    // subir (o reemplazar) un documento. `number` 0 = «la primera foto libre». Devuelve { number, expense } o { error }.
    function docPut(personId, expenseId, kind, number, buf, mime) {
        return db.transaction(() => {
            const cur = getExpense(personId, expenseId);
            if (!cur) return { error: 'NOT_FOUND' };
            if (!iv.DOC_UPLOAD_KINDS.includes(kind)) return { error: 'DOC_KIND' };
            let n = Number(number) || 0;
            if (kind === 'photo') {
                if (n === 0) {
                    const taken = new Set(db.prepare(`SELECT number FROM ${T} WHERE expense_id = ? AND person_id = ? AND kind = 'photo'`).all(cur.id, pid(personId)).map((r) => r.number));
                    for (let i = 1; i <= iv.DOC_PHOTO_MAX; i += 1) if (!taken.has(i)) { n = i; break; }
                    if (!n) return { error: 'DOC_PHOTOS_MAX' };
                } else if (n < 1 || n > iv.DOC_PHOTO_MAX) return { error: 'DOC_NUMBER' };
            } else if (n !== 1) return { error: 'DOC_NUMBER' };
            const old = db.prepare(`SELECT size FROM ${T} WHERE expense_id = ? AND person_id = ? AND kind = ? AND number = ?`).get(cur.id, pid(personId), kind, n);
            if (storageUsed(personId) - (old ? old.size : 0) + buf.length > iv.STORAGE_MAX_BYTES) return { error: 'STORAGE_FULL' };
            putFile(personId, cur.id, kind, buf, n, mime);
            addEvent(personId, cur.id, old ? 'doc_replaced' : 'doc_added', kind);
            return { number: n, expense: getExpense(personId, cur.id) };
        })();
    }
    // quitar un documento (el XML NO se quita de aquí: se quita con la factura entera, que además regresa el gasto a «pedida»)
    function docDelete(personId, expenseId, kind, number) {
        return db.transaction(() => {
            const cur = getExpense(personId, expenseId);
            if (!cur) return { error: 'NOT_FOUND' };
            if (!iv.DOC_UPLOAD_KINDS.includes(kind)) return { error: 'DOC_KIND' };
            const n = kind === 'photo' ? Number(number) || 0 : 1;
            const out = db.prepare(`DELETE FROM ${T} WHERE expense_id = ? AND person_id = ? AND kind = ? AND number = ?`).run(cur.id, pid(personId), kind, n);
            if (!out.changes) return { error: 'NO_FILE' };
            addEvent(personId, cur.id, 'doc_removed', kind);
            return { expense: getExpense(personId, cur.id) };
        })();
    }
    // el medidor «Mi espacio»: lo usado y lo que más pesa, por clase (sin abrir ningún archivo)
    function docUsage(personId) {
        const by = { photo: { count: 0, bytes: 0 }, ticket: { count: 0, bytes: 0 }, pdf: { count: 0, bytes: 0 }, xml: { count: 0, bytes: 0 } };
        let used = 0; let files = 0;
        for (const r of db.prepare(`SELECT kind, COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM ${T} WHERE person_id = ? GROUP BY kind`).all(pid(personId))) {
            const k = r.kind === 'ticket_buy' || r.kind === 'ticket_pay' ? 'ticket' : r.kind;
            by[k].count += r.n; by[k].bytes += r.bytes; used += r.bytes; files += r.n;
        }
        return { used, max: iv.STORAGE_MAX_BYTES, files, by };
    }
    // el índice de TODOS los documentos de la persona (sin abrir ninguno): para armar el .zip de a un archivo
    const docIndex = (personId) => db.prepare(`SELECT expense_id, kind, number FROM ${T} WHERE person_id = ? ORDER BY expense_id, kind, number`).all(pid(personId)).map((r) => ({ expenseId: r.expense_id, kind: r.kind, number: r.number }));
    // el aviso discreto «Faltan documentos»: viene PRENDIDO; la persona lo apaga o lo prende (vive en su fila de ec_inv_state, la misma de su zona horaria)
    const docsNotice = (personId) => { const r = db.prepare('SELECT docs_notice FROM ec_inv_state WHERE person_id = ?').get(pid(personId)); return r ? !!r.docs_notice : true; };
    function setDocsNotice(personId, on) {
        db.prepare('INSERT INTO ec_inv_state (person_id, created_at, docs_notice) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET docs_notice = excluded.docs_notice').run(pid(personId), nowIso(), on ? 1 : 0);
        return docsNotice(personId);
    }
    return { docList, docGet, docPut, docDelete, docUsage, docIndex, docsNotice, setDocsNotice };
};
module.exports.FILES_DDL = FILES_DDL;
module.exports.migrate = migrate;
