'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 5 («Facturas del equipo»): las rutas del NEGOCIO (/api/business/inv-team/*) de la pantalla «Facturas del equipo» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endInvoicesTeamRoutes.js y el interruptor global de SGN en endInvoicesAdmin.js; toda la lógica en endInvoicesTeamDb.js.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado); cada botón (activar o apagar,
//     datos de la empresa, invitar, quitar, recordar, descargar el .zip) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada.
//   · Con el interruptor global de SGN apagado TODAS las rutas contestan 403 TEAM_OFF; sin la llave de cifrado de Facturas contestan 503 (INV_KEY_MISSING / INV_KEY_BAD): jamás se abre un dato sin ella.
//   · La empresa ve y toca SOLO lo suyo: todo se filtra por SU cliente (req.user.clientId). De cada persona que aceptó ve únicamente sus VIÁTICOS de la razón social que ella eligió (quién, comercio, categoría, monto, fecha y
//     estado): jamás finanzas personales, otras razones sociales, gastos sin marcar, notas, tickets ni fotos. La persona puede salir cuando quiera y entonces la empresa deja de ver todo.
//   · «Recordar» manda un aviso DENTRO de la app de la persona (nunca un push ni un mensaje con montos); el .zip del contador lleva solo el XML y el PDF de las facturas ya obtenidas.
//   · SGN no emite facturas ni valida nada ante el SAT [POR CONFIRMAR con abogado/contador]. Toda acción queda en el historial de su tabla (ec-inv-team-members / ec-inv-team-expenses).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ef = require('./endFinance');
const iv = require('./endInvoices');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-facturas-equipo';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Facturas del equipo' };
const TABLE_M = 'ec-inv-team-members';
const TABLE_E = 'ec-inv-team-expenses';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    TEAM_OFF: 'El servicio «Facturas del equipo» todavía no está abierto.',
    INV_KEY_MISSING: 'Facturas todavía no está listo en el servidor.', INV_KEY_BAD: 'Facturas todavía no está listo en el servidor.',
    TEAM_COMPANY_OFF: 'Primero activa «Facturas del equipo» para tu empresa.', TEAM_NOT_LINKED: 'Esa persona no está ligada a tu negocio.', TEAM_EXISTS: 'Esa persona ya está invitada o ya es parte del equipo.',
    TEAM_REINVITE_SOON: 'Esa persona dijo que no hace poco. Espera unos días antes de invitarla otra vez.', TEAM_TOO_MANY: 'Ya llegaste al máximo de personas en el equipo.', TEAM_STATE: 'Ese cambio ya no aplica.',
    NOT_FOUND: 'Eso ya no existe.', TEAM_NUDGE_STATE: 'Solo se recuerda un gasto que todavía no tiene su factura.', TEAM_NUDGE_RECENT: 'Ya le recordaste este gasto hoy. Espera 24 horas.', TEAM_NUDGE_MANY: 'Esa persona ya tiene muchos recordatorios sin ver.',
    TEAM_MONTH: 'Elige un mes válido.', TEAM_ZIP_EMPTY: 'Ese mes no tiene facturas de viáticos para descargar.', TEAM_ENABLED: 'Elige si queda activado o apagado.', TEAM_NAME: 'Escribe el nombre de la empresa (hasta 120 letras).',
    TEAM_RFC: 'Escribe un RFC válido, de 12 o 13 caracteres.', TEAM_ZIP: 'El código postal debe tener 5 números.', TEAM_REGIME: 'Elige un régimen fiscal de la lista.', TEAM_REGIME_KIND: 'Ese régimen no corresponde al RFC (persona física o moral).', TEAM_NOTHING: 'No hay nada que cambiar.', TEAM_CUSTOMER: 'Elige a la persona.',
    TEAM_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || code, ...extra });
const STATUS = { NOT_FOUND: 404, TEAM_COMPANY_OFF: 409, TEAM_NOT_LINKED: 409, TEAM_EXISTS: 409, TEAM_REINVITE_SOON: 409, TEAM_TOO_MANY: 409, TEAM_STATE: 409, TEAM_NUDGE_STATE: 409, TEAM_NUDGE_RECENT: 409, TEAM_NUDGE_MANY: 409, TEAM_ZIP_EMPTY: 404 };
// «2026-12-23T10:30:00Z» → «2026-12-23 10:30:00» (como lo espera getSystemColumnsForRecord)
const ciTime = (iso) => String(iso || '').replace('T', ' ').replace(/Z$/, '');
const CSV_HEAD = {
    es: ['Fecha de compra', 'Quién', 'Comercio', 'Categoría', 'Monto', 'Estado', 'UUID', 'Archivos'],
    en: ['Purchase date', 'Who', 'Merchant', 'Category', 'Amount', 'Status', 'UUID', 'Files'],
};

module.exports = function registerEndInvoicesTeamBizRoutes(app, deps) {
    const { requireAuth, rateLimit, endInvoices: inv, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'TEAM_RATE', message: MESSAGES.TEAM_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const zipLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'TEAM_RATE', message: MESSAGES.TEAM_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);

    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        return {
            contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF),
            canSwitch: btn(TABLE_M, 'colInvTeamSwitchAuth'), canData: btn(TABLE_M, 'colInvTeamDataAuth'), canInvite: btn(TABLE_M, 'colInvTeamInviteAuth'), canRemove: btn(TABLE_M, 'colInvTeamRemoveAuth'),
            canRemind: btn(TABLE_E, 'colInvTeamRemindAuth'), canZip: btn(TABLE_E, 'colInvTeamZipAuth'),
        };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        if (!inv.teamGlobalOn()) { fail(res, 'TEAM_OFF', 403); return null; }
        if (!inv.cryptoReady()) { fail(res, inv.cryptoState() === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING', 503); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const logChange = (req, table, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: table, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue,
    });
    const FIELD = {
        enabled: 'main.invTeamFldEnabled', coName: 'main.invTeamFldCoName', coRfc: 'main.invTeamFldCoRfc', coZip: 'main.invTeamFldCoZip', coRegime: 'main.invTeamFldCoRegime',
        member: 'main.invTeamFldMember', nudge: 'main.invTeamFldNudge', zip: 'main.invTeamFldDownload',
    };

    const memberRow = (req, m, shared) => ({
        id: m.id, customerId: m.customerId, name: m.name, phone: ec.maskPhone(m.phone), state: m.state, linked: m.linked, shared: shared || 0, invitedAt: m.invitedAt, acceptedAt: m.acceptedAt, endedAt: m.endedAt, endedBy: m.endedBy,
        ...ci(req, ciTime(m.invitedAt)),
    });
    const expenseRow = (req, r) => ({
        id: r.id, memberId: r.memberId, who: r.who, merchant: r.merchant, category: r.category, amountCents: r.amountCents, purchasedOn: r.purchasedOn, deadlineOn: r.deadlineOn, noLimit: r.noLimit, status: r.status, state: r.state,
        canRemind: ['to_request', 'requested'].includes(r.status), ...ci(req, `${r.purchasedOn} 12:00:00`),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const cfg = inv.teamCfg(clientId) || { enabled: false, coName: '', coRfc: '', coZip: '', coRegime: '' };
        const rows = cfg.enabled ? inv.teamVisible(clientId, {}) : [];
        const total = cfg.enabled ? inv.teamVisibleCount(clientId, 0) : 0;
        const counts = inv.teamVisibleCounts(clientId);
        return {
            abilities: ab, clientId,
            company: { enabled: cfg.enabled, coName: cfg.coName, coRfc: cfg.coRfc, coZip: cfg.coZip, coRegime: cfg.coRegime },
            members: inv.teamMembers(clientId).map((m) => memberRow(req, m, counts[m.id])),
            candidates: ab.canInvite && cfg.enabled ? inv.teamCandidates(clientId).map((c) => ({ customerId: c.customerId, name: c.name, phone: ec.maskPhone(c.phone) })) : [],
            rows: rows.map((r) => expenseRow(req, r)), summary: inv.teamSummary(rows, total), regimes: iv.REGIMES,
            limits: { maxMembers: inv.TEAM_LIMITS.maxMembers, maxRows: inv.TEAM_LIMITS.maxRows, nudgeHours: inv.TEAM_LIMITS.nudgeHours, name: iv.NAME_MAX },
        };
    }
    const failFrom = (res, out) => fail(res, out.error, STATUS[out.error] || 400);

    app.get('/api/business/inv-team/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    // Activar o apagar «Facturas del equipo» y los datos de la razón social de la empresa. Cada campo pide SU botón: { enabled } → «Activar o apagar»; { coName, coRfc, coZip, coRegime } → «Datos de la empresa».
    app.put('/api/business/inv-team/settings', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        const read = inv.teamReadCompany(req.body);
        if (read.code) return fail(res, read.code);
        const f = read.fields;
        if (!Object.keys(f).length) return fail(res, 'TEAM_NOTHING');
        const curCfg = inv.teamCfg(req.user.clientId) || { coRfc: '', coRegime: '' };
        const nextRfc = f.coRfc !== undefined ? f.coRfc : curCfg.coRfc; const nextRegime = f.coRegime !== undefined ? f.coRegime : curCfg.coRegime;
        if (nextRfc && nextRegime) { const parsed = iv.parseRfc(nextRfc); if (!parsed || !iv.regimesFor(parsed.kind).includes(nextRegime)) return fail(res, 'TEAM_REGIME_KIND'); } // el régimen debe ser de persona física o moral según el RFC
        if (f.enabled !== undefined && !ab.canSwitch) return fail(res, 'EC_FORBIDDEN', 403);
        if (['coName', 'coRfc', 'coZip', 'coRegime'].some((k) => f[k] !== undefined) && !ab.canData) return fail(res, 'EC_FORBIDDEN', 403);
        const out = inv.teamSetCfg(req.user.clientId, f, changedByLabel(req));
        const { before, cfg } = out;
        const note = (key, a, b) => { if (String(a) !== String(b)) logChange(req, TABLE_M, 0, clientName(req.user.clientId), 'update', FIELD[key], String(a), String(b)); };
        if (before.enabled !== cfg.enabled) logChange(req, TABLE_M, 0, clientName(req.user.clientId), 'update', FIELD.enabled, before.enabled ? 'Activado' : 'Apagado', cfg.enabled ? 'Activado' : 'Apagado');
        note('coName', before.coName, cfg.coName); note('coRfc', before.coRfc, cfg.coRfc); note('coZip', before.coZip, cfg.coZip); note('coRegime', before.coRegime, cfg.coRegime);
        noStore(res);
        res.json(overview(req, ab));
    });
    // Invitar a una persona ligada al negocio: { customerId }
    app.post('/api/business/inv-team/members', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canInvite');
        if (!ab) return;
        const customerId = idOf((req.body || {}).customerId);
        if (!customerId) return fail(res, 'TEAM_CUSTOMER');
        const out = inv.teamInvite(req.user.clientId, customerId, changedByLabel(req));
        if (out.error) return failFrom(res, out);
        logChange(req, TABLE_M, out.member.id, out.member.name, 'create', FIELD.member, '', 'Invitada');
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    // Quitar a una persona o retirar su invitación
    app.delete('/api/business/inv-team/members/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canRemove');
        if (!ab) return;
        const out = inv.teamRemoveMember(req.user.clientId, idOf(req.params.id), changedByLabel(req));
        if (out.error) return failFrom(res, out);
        logChange(req, TABLE_M, out.before.id, out.before.name, 'update', FIELD.member, out.before.state === 'active' ? 'Activa' : 'Invitada', 'Quitada');
        noStore(res);
        res.json(overview(req, ab));
    });
    // «Recordar»: un aviso dentro de la app de la persona
    app.post('/api/business/inv-team/expenses/:id/remind', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canRemind');
        if (!ab) return;
        const out = inv.teamRemind(req.user.clientId, idOf(req.params.id), changedByLabel(req));
        if (out.error) return failFrom(res, out);
        logChange(req, TABLE_E, out.row.id, `${out.row.who} · ${out.row.merchant}`, 'update', FIELD.nudge, '', 'Recordatorio');
        noStore(res);
        res.json(overview(req, ab));
    });
    // Las facturas de los viáticos de un mes (por fecha de compra) para el contador: SOLO XML y PDF + un resumen CSV. Se arma de a un archivo (no todo en memoria).
    app.get('/api/business/inv-team/export.zip', requireAuth, zipLimiter, (req, res) => {
        const ab = gate(req, res, 'canZip');
        if (!ab) return;
        const month = String(req.query.month || '');
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        const plan = inv.teamZipPlan(req.user.clientId, month);
        if (plan.error) return fail(res, plan.error, STATUS[plan.error] || 400);
        const w = iv.CSV_WORDS[lang];
        const folderOf = (r) => `${lang === 'en' ? 'invoices' : 'facturas'}/${r.purchasedOn}_${String(r.id).padStart(4, '0')}`;
        const files = []; // { name, data } de lo que sí se encontró
        const lines = [CSV_HEAD[lang].map(ef.csvCell).join(',')];
        for (const r of plan.rows) {
            const have = [];
            for (const kind of ['xml', 'pdf']) {
                const f = inv.teamZipFile(r, kind);
                if (f && f.data) { files.push({ name: `${folderOf(r)}.${kind}`, data: f.data, store: kind === 'pdf' }); have.push(kind.toUpperCase()); }
            }
            lines.push([r.purchasedOn, r.who, r.merchant, w[r.category] || r.category, ef.centsText(r.amountCents), w[r.state] || r.state, r.uuid || '', have.join(' + ')].map(ef.csvCell).join(','));
        }
        const summary = Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
        const z = iv.createZipWriter();
        const fileName = `${lang === 'en' ? 'team-invoices' : 'facturas-del-equipo'}-${month}.zip`;
        res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${fileName}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        logChange(req, TABLE_E, 0, month, 'update', FIELD.zip, '', month);
        const write = (chunks) => { let full = false; for (const c of chunks) if (res.write(c) === false) full = true; return full; };
        const drain = () => new Promise((resolve) => { const done = () => { res.off('drain', done); res.off('close', done); resolve(); }; res.once('drain', done); res.once('close', done); });
        (async () => {
            try {
                if (write(z.add(lang === 'en' ? 'summary.csv' : 'resumen.csv', summary))) await drain();
                for (const f of files) {
                    if (write(z.add(f.name, f.data, { store: f.store }))) await drain();
                    if (res.destroyed || res.writableEnded) return;
                }
                res.end(z.finish());
            } catch { res.destroy(); } // algo falló a la mitad: se corta la descarga, jamás se manda un .zip a medias como si estuviera completo
        })();
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/inv-team', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (err && err.name === 'FieldCryptoError') return res.status(503).json({ code: 'INV_KEY_BAD' });
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[facturas-equipo] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_M, TABLE_E };
};
