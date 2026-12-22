'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 7 («Portales guiados»): las rutas de la PERSONA. Toda la lógica vive en endInvoicesPortalDb.js; el interruptor global y las guías (equipo de SGN) en endInvoicesAdmin.js.
//   · GET  /api/public/mi/inv/portal/guide?merchant=<nombre>  → la guía del portal de ese comercio (pasos, página, datos que pide) o { guide: null }. Con el interruptor apagado: 403 PORTAL_OFF.
//   · POST /api/public/mi/inv/portal/report { merchant, kind }  → «Algo no coincide» (la página ya no abre o los pasos cambiaron). Una por persona, comercio y tipo.
//   · Estas rutas NO abren, leen ni piden nada a la página del comercio, no reciben ni guardan datos fiscales, ni claves, ni usuarios: solo el nombre del comercio. Los datos para copiar los arma la página con lo que ya tiene.
//   · «Ya la pedí» y «Ya tengo mi factura» usan las rutas de siempre del gasto (POST /inv/expenses/:id/status y PUT /inv/expenses/:id/invoice).
// ---------------------------------------------------------------------------
function registerPerson(app, { inv, mid, midWrite, bad, personId, limiter }) {
    const readLimiter = limiter(60 * 1000, 60);
    const reportLimiter = limiter(60 * 60 * 1000, 30);
    const STATUS = { PORTAL_OFF: 403, NOT_FOUND: 404, PORTAL_REPORT_MAX: 409, PORTAL_KIND: 400 };
    const asName = (v) => (typeof v === 'string' ? v : '');

    app.get('/api/public/mi/inv/portal/guide', ...mid, readLimiter, (req, res) => {
        if (!inv.portalGlobalOn()) return bad(res, 'PORTAL_OFF', STATUS.PORTAL_OFF);
        res.set('Cache-Control', 'no-store');
        res.json(inv.portalGuideFor(personId(req), asName(req.query.merchant)));
    });
    app.post('/api/public/mi/inv/portal/report', ...midWrite, reportLimiter, (req, res) => {
        if (!inv.portalGlobalOn()) return bad(res, 'PORTAL_OFF', STATUS.PORTAL_OFF);
        const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        const out = inv.portalReport(personId(req), asName(b.merchant), b.kind);
        if (out.error) return bad(res, out.error, STATUS[out.error] || 400);
        res.status(201).json({ ok: true });
    });
}

module.exports = { registerPerson };
