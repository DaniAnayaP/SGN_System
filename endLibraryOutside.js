'use strict';
// ---------------------------------------------------------------------------
// MI BIBLIOTECA (Daniel, 2026-12-24) · un NEGOCIO comparte un análisis con alguien de FUERA (una persona de Umbral). server.js lo registra con UNA llamada.
//   · Nace apagado: lo abre SGN (lib_outside_enabled). Solo la ADMINISTRACIÓN del negocio puede invitar, y solo un análisis que esa persona ve.
//   · Por fuera salen ÚNICAMENTE las cifras y el gráfico elegidos (agrupar por una columna, sumar otra). Las filas no salen, salvo que se marque «También mostrar las filas» (hasta 200).
//   · Lo que ve quien recibe se calcula en vivo A NOMBRE de quien lo compartió (con su recorte de sitios). Si esa persona deja de ver el análisis, ya no es administradora o la cuenta se bloquea, deja de verse.
//   · Cada invitación es para UNA persona; se puede quitar cuando sea, y queda en el historial del análisis.
//   GET    /api/business/manual-analyses/:id/outside            → { columns, chart, invites }
//   POST   /api/business/manual-analyses/:id/outside/preview    { group, value, agg } → { summary }
//   POST   /api/business/manual-analyses/:id/outside            { label, group, value, agg, allowCopy, withRows } → { link, qr, invites }
//   DELETE /api/business/manual-analyses/:id/outside/:invite    → { invites }
// ---------------------------------------------------------------------------
const data = require('./endLibraryData');

module.exports = function registerEndLibraryOutside(app, deps) {
    const { requireAuth, anScreen, anLoad, rateLimit, endLibrary: lib, tableFor, getAnalysis, anCanView, upgradeAnalysis, getSessionState, getClientById, logTableChange, changedByLabel, tableKey } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user.sub}` });

    const allowed = (req) => lib.isOn('outside') && !!req.user.isClientAdmin && !!req.user.clientId;
    const bad = (res, code, status = 400) => res.status(status).json({ code });
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    // Las columnas (con «es de números») y los renglones del análisis, tal como los ve `req`
    function rowsOf(req, analysis) {
        const out = tableFor(req, analysis);
        if (out.error) return out;
        return { columns: data.typeColumns(out.columns, out.rows), rows: out.rows, updatedAt: out.updatedAt || '' };
    }
    const sharedTable = (t, withRows) => (withRows ? { columns: t.columns.map((c) => c.name), rows: t.rows.slice(0, data.LIMITS.sharedRows).map((r) => r.map((v) => (typeof v === 'number' ? v : data.clean(v)))), more: Math.max(0, t.rows.length - data.LIMITS.sharedRows) } : null);

    // Lo que ve quien recibió (lo pide endLibraryRoutes.js)
    function view(share) {
        try {
            const session = getSessionState(share.by_id);
            if (session.reason || !session.fresh) return { error: 'GONE' };
            const fresh = session.fresh;
            if (Number(fresh.clientId) !== share.owner_id || !!fresh.isTestAccount !== !!share.is_test || !fresh.isClientAdmin) return { error: 'GONE' };
            const req = { user: { sub: share.by_id, ...fresh }, query: {}, headers: {}, method: 'GET' };
            const found = getAnalysis(share.ref, share.owner_id, !!share.is_test);
            if (!found || found.status !== 'active' || !anCanView(req, found)) return { error: 'GONE' };
            const analysis = upgradeAnalysis(found, share.owner_id, !!share.is_test);
            const t = rowsOf(req, analysis);
            if (t.error) return { error: 'GONE' };
            let chart = {};
            try { chart = JSON.parse(share.chart || '{}'); } catch { chart = {}; }
            // si la columna elegida ya no está en el análisis NO se cambia por otra: podría sacar algo que nadie eligió compartir
            const has = (k) => t.columns.some((c) => c.key === k);
            if (!has(chart.group) || (chart.value && !has(chart.value))) return { error: 'GONE' };
            return { title: analysis.name, updatedAt: t.updatedAt, summary: data.summarize(t.columns, t.rows, data.readChart(chart, t.columns, t.rows)), table: sharedTable(t, !!share.with_rows) };
        } catch (err) {
            console.error('[biblioteca] no se pudo armar un análisis compartido:', err && err.stack ? err.stack : err);
            return { error: 'GONE' };
        }
    }

    // Puerta de las rutas web: el análisis que esta persona ve (404 si no), abierto por SGN y solo la administración
    function gate(req, res) {
        const analysis = anLoad(req, res);
        if (!analysis) return null;
        if (!allowed(req)) { bad(res, 'LIB_OUT_OFF', 403); return null; }
        if (analysis.status !== 'active') { bad(res, 'AN_NOT_FOUND', 404); return null; }
        return analysis;
    }
    const invitesOf = (req, analysis) => lib.invitesOf('business', req.user.clientId, 'analysis', analysis.id, !!req.user.isTestAccount);
    const table = (req, res, analysis) => {
        const t = rowsOf(req, analysis);
        if (t.error) { bad(res, 'LIB_NO_DATA', 409); return null; }
        if (!t.columns.length) { bad(res, 'LIB_NO_DATA', 409); return null; }
        return t;
    };
    const readChartStrict = (body, t) => {
        const b = body && typeof body === 'object' ? body : {};
        const has = (k) => typeof k === 'string' && t.columns.some((c) => c.key === k);
        if (!has(b.group)) return null;
        if (b.value && !has(b.value)) return null;
        return data.readChart({ group: b.group, value: b.value || '', agg: b.agg }, t.columns, t.rows);
    };

    app.get('/api/business/manual-analyses/:id/outside', requireAuth, anScreen, (req, res) => {
        const analysis = gate(req, res);
        if (!analysis) return;
        const t = table(req, res, analysis);
        if (!t) return;
        noStore(res);
        res.json({ columns: t.columns, chart: data.suggestChart(t.columns, t.rows), rows: t.rows.length, invites: invitesOf(req, analysis), days: lib.INVITE_DAYS, maxRows: data.LIMITS.sharedRows });
    });
    app.post('/api/business/manual-analyses/:id/outside/preview', requireAuth, anScreen, (req, res) => {
        const analysis = gate(req, res);
        if (!analysis) return;
        const t = table(req, res, analysis);
        if (!t) return;
        const chart = readChartStrict(req.body, t);
        if (!chart) return bad(res, 'LIB_CHART');
        noStore(res);
        res.json({ summary: data.summarize(t.columns, t.rows, chart) });
    });
    app.post('/api/business/manual-analyses/:id/outside', requireAuth, anScreen, writeLimiter, async (req, res) => {
        const analysis = gate(req, res);
        if (!analysis) return;
        const t = table(req, res, analysis);
        if (!t) return;
        const chart = readChartStrict(req.body, t);
        if (!chart) return bad(res, 'LIB_CHART');
        const body = req.body || {};
        const client = getClientById(req.user.clientId);
        const made = lib.createShare({
            ownerType: 'business', ownerId: req.user.clientId, isTest: !!req.user.isTestAccount, byId: req.user.sub, byName: changedByLabel(req), ownerLabel: (client && client.company_name) || '',
            kind: 'analysis', ref: analysis.id, title: analysis.name, chart, label: body.label, allowCopy: body.allowCopy === true, withRows: body.withRows === true,
        });
        if (made.error) return bad(res, made.error === 'LABEL' ? 'LIB_LABEL' : made.error === 'LIMIT' ? 'LIB_LIMIT' : made.error, made.error === 'LIMIT' ? 409 : 400);
        const label = data.clean(body.label).slice(0, lib.LIMITS.label);
        logTableChange({ clientId: req.user.clientId, tableKey, recordId: analysis.id, recordLabel: analysis.name, action: 'update', fieldKey: 'main.anShareOutField', oldValue: '', newValue: `Invitó a: ${label}${body.withRows === true ? ' (con filas)' : ''}`, changedBy: changedByLabel(req) });
        const link = `${req.protocol}://${req.get('host')}/mi#compartido=${made.token}`;
        const qr = await require('qrcode').toDataURL(link, { width: 240, margin: 1 });
        noStore(res);
        res.status(201).json({ link, qr, expiresAt: made.expiresAt, invites: invitesOf(req, analysis) });
    });
    app.delete('/api/business/manual-analyses/:id/outside/:invite', requireAuth, anScreen, writeLimiter, (req, res) => {
        // quitar el acceso se puede aunque SGN haya cerrado el compartir
        const analysis = anLoad(req, res);
        if (!analysis) return;
        if (!req.user.isClientAdmin) return bad(res, 'LIB_OUT_OFF', 403);
        const row = lib.shareRow(req.params.invite);
        if (!row || row.ref !== analysis.id || row.kind !== 'analysis') return bad(res, 'NOT_FOUND', 404);
        if (!lib.revoke('business', req.user.clientId, row.id, !!req.user.isTestAccount)) return bad(res, 'NOT_FOUND', 404);
        logTableChange({ clientId: req.user.clientId, tableKey, recordId: analysis.id, recordLabel: analysis.name, action: 'update', fieldKey: 'main.anShareOutField', oldValue: `Invitado: ${row.invite_label}`, newValue: 'Quitado', changedBy: changedByLabel(req) });
        noStore(res);
        res.json({ invites: invitesOf(req, analysis) });
    });

    return { view, allowed };
};
