'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · «NEGOCIOS»: las rutas de la persona (/api/public/mi/inv/merchants*). endInvoicesRoutes.js las registra con UNA llamada y le pasa sus ayudantes
// (sesión de persona, puerta del interruptor global y de la llave de cifrado, límites). Todo es de la PERSONA y filtra por SU id; con el servicio apagado contestan 403 INV_OFF como el resto de Facturas.
//   · La lista se arma con sus gastos (mismo nombre normalizado), lo que guardó a mano y los plazos propios por comercio. El identificador que viaja en la URL es la clave ciega del nombre (un HMAC): no revela el nombre.
//   · Lo guardado de un negocio (página, WhatsApp, correo, nota) es SU libreta de apoyo: SGN no se comunica con el negocio. Se valida el FORMATO (http/https, 8–15 dígitos, correo) y se rechaza todo campo de más.
//   · Una persona que pide la clave de otra recibe 404, igual que si no existiera.
// ---------------------------------------------------------------------------
const biz = require('./endInvoicesBizDb');

module.exports = function registerEndInvoicesBizRoutes(app, { iv, inv, mid, midWrite, bad, idOf, personId, todayFor, expenseBody }) {
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'TOO_MANY_BIZ' ? 409 : 400);
    const savedBody = (m) => ({ id: m.id, key: m.key, name: m.name, web: m.web, whatsapp: m.whatsapp, email: m.email, note: m.note, createdAt: m.createdAt, updatedAt: m.updatedAt });
    const readOpts = { merchantMax: iv.MERCHANT_MAX, emailMax: iv.EMAIL_MAX, keyOf: iv.merchantKey };

    // La lista de negocios (los gastos agrupados ∪ los guardados ∪ los que tienen plazo propio), con sus conteos al día de HOY de la persona
    app.get('/api/public/mi/inv/merchants', ...mid, (req, res) => res.json(inv.bizList(personId(req), todayFor(req))));

    // Un negocio por su clave opaca, con la primera página de sus gastos (?offset=&limit=). Clave que no existe para esta persona = 404.
    app.get('/api/public/mi/inv/merchants/:key', ...mid, (req, res) => {
        const key = String(req.params.key);
        if (!biz.KEY_RE.test(key)) return bad(res, 'NOT_FOUND', 404);
        const today = todayFor(req);
        const out = inv.bizGet(personId(req), key, today, { offset: req.query.offset, limit: req.query.limit });
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.json({ merchant: out.merchant, expenses: out.expenses.map((e) => expenseBody(e, today)), total: out.total, offset: out.offset, limit: out.limit });
    });

    // Guardar un negocio por su nombre (alta a mano o guardar «cómo pedir su factura» de uno que ya existe por sus gastos). Idempotente: mismo nombre normalizado = el mismo negocio.
    app.post('/api/public/mi/inv/merchants', ...midWrite, (req, res) => {
        const parsed = biz.readBiz(req.body, { ...readOpts, partial: true }); // «partial»: lo que no venga se queda como estaba (guardar de nuevo con solo el nombre no borra lo anotado)
        if (parsed.code) return bad(res, parsed.code);
        if (!parsed.fields.name) return bad(res, 'MERCHANT');
        // Agregar un negocio que ya existía NO borra lo que ya tenía guardado: un dato que llega vacío se toma como «no escribí nada» (para quitar un dato se usa PUT)
        for (const k of ['web', 'whatsapp', 'email', 'note']) if (parsed.fields[k] === '') delete parsed.fields[k];
        const out = inv.bizSave(personId(req), parsed.fields);
        if (out.error) return fail(res, out);
        res.status(out.created ? 201 : 200).json({ merchant: savedBody(out.merchant), created: !!out.created });
    });
    app.put('/api/public/mi/inv/merchants/:id', ...midWrite, (req, res) => {
        const existing = inv.bizGetSaved(personId(req), idOf(req.params.id));
        if (!existing) return bad(res, 'NOT_FOUND', 404);
        const parsed = biz.readBiz(req.body, { ...readOpts, partial: true, nameAllowed: false });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.bizUpdate(personId(req), existing.id, parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ merchant: savedBody(out.merchant) });
    });
    // «Quitar lo guardado»: borra solo lo que la persona anotó; sus gastos y su plazo no se tocan
    app.delete('/api/public/mi/inv/merchants/:id', ...midWrite, (req, res) => {
        const out = inv.bizRemove(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });
};
