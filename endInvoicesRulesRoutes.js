'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 2 (reglas, plazos y avisos dentro de la app): las rutas de la persona (/api/public/mi/inv/rules*, /windows*, /alerts*, /prefs). endInvoicesRoutes.js las registra
// con UNA llamada y le pasa sus ayudantes (sesión de persona, puerta del interruptor global, límites). Todo es de la PERSONA y filtra por SU id; con el interruptor global apagado contestan 403 INV_OFF como el resto de Facturas.
//   · Las reglas eligen la razón social al capturar un gasto con PRIORIDAD FIJA: viático > tarjeta > categoría > razón social predeterminada. La tarjeta es SOLO el apodo y los últimos 4 dígitos que la persona escribe: jamás el número completo.
//   · El servidor revisa que la razón social exista, sea de la persona y esté activa; una razón social que se archiva se lleva sus reglas (no quedan colgadas).
//   · Los plazos (por comercio o categoría) y los avisos se calculan SIEMPRE aquí, con el día de la persona (su zona horaria). Nada sale de la app: no hay correo, WhatsApp ni avisos al celular en esta pieza.
//   · Los datos que llegan en la URL no llevan nada personal: elegir regla y calcular el plazo van por POST.
// ---------------------------------------------------------------------------
module.exports = function registerEndInvoicesRulesRoutes(app, { iv, inv, mid, midWrite, bad, fail, idOf, personId, todayFor }) {
    const ruleBody = (r) => ({ id: r.id, kind: r.kind, cardLast4: r.cardLast4, cardAlias: r.cardAlias, category: r.category, entityId: r.entityId, enabled: r.enabled });
    const windowBody = (w) => ({ id: w.id, scope: w.scope, merchant: w.merchant, category: w.category, mode: w.mode, days: w.days });
    const prefsBody = (id) => { const p = inv.getPrefs(id); return { defaultEntityId: inv.activeDefault(id), muted: p.muted, quietOn: p.quietOn, quietFrom: p.quietFrom, quietTo: p.quietTo, quietNow: inv.isQuietNow(id) }; };
    const rulesBody = (id) => ({ rules: inv.listRules(id).map(ruleBody), windows: inv.listWindows(id).map(windowBody), prefs: prefsBody(id), max: inv.getLimits().maxRules, log: inv.listLog(id, 30) });

    // ---- reglas y plazos (una sola lectura para la pantalla «Mis reglas») ----
    app.get('/api/public/mi/inv/rules', ...mid, (req, res) => res.json(rulesBody(personId(req))));

    // ¿Qué razón social le tocaría a un gasto con estos datos? Se pregunta mientras se captura (por POST: la URL no lleva datos de la persona). → { pick: null | { entityId, via } }
    app.post('/api/public/mi/inv/rules/pick', ...midWrite, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const card = iv.readCardLast4(b.cardLast4);
        if (card.code) return bad(res, card.code);
        if (b.category !== undefined && b.category !== '' && !iv.CATEGORIES.includes(b.category)) return bad(res, 'CATEGORY');
        const pick = inv.pickEntityFor(personId(req), { viatic: b.viatic === true || b.payKind === 'viatic', cardLast4: iv.cardOf(b.payMethod, card.value), category: b.category || '', projectId: Number.isInteger(b.projectId) && b.projectId > 0 ? b.projectId : 0 }); // «Proyecto» (2026-12-22): si el gasto lleva proyecto con la regla encendida, ese RFC va primero
        res.json({ pick: pick ? { entityId: pick.entityId, via: pick.via } : null });
    });
    app.post('/api/public/mi/inv/rules', ...midWrite, (req, res) => {
        const parsed = iv.readRule(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.createRule(personId(req), parsed.fields);
        if (out.error) return fail(res, out);
        res.status(201).json({ rule: ruleBody(out.rule) });
    });
    app.put('/api/public/mi/inv/rules/:id', ...midWrite, (req, res) => {
        const existing = inv.getRule(personId(req), idOf(req.params.id));
        if (!existing) return bad(res, 'NOT_FOUND', 404);
        const parsed = iv.readRule(req.body, { partial: true, existing });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.updateRule(personId(req), existing.id, parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ rule: ruleBody(out.rule) });
    });
    app.delete('/api/public/mi/inv/rules/:id', ...midWrite, (req, res) => {
        const out = inv.deleteRule(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });

    // ---- plazos para pedir la factura ----
    // La fecha límite que le tocaría a un gasto (para el aviso del formulario). El día de «hoy» y las cuentas son del servidor.
    app.post('/api/public/mi/inv/windows/preview', ...midWrite, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const merchant = typeof b.merchant === 'string' ? iv.oneLine(b.merchant).slice(0, iv.MERCHANT_MAX) : '';
        const category = iv.CATEGORIES.includes(b.category) ? b.category : '';
        const today = todayFor(req);
        const purchasedOn = typeof b.purchasedOn === 'string' && iv.purchaseInRange(b.purchasedOn, today) ? b.purchasedOn : today;
        const out = inv.previewDeadline(personId(req), { merchant, category, purchasedOn });
        res.json({ ...out, daysLeft: out.noLimit ? null : iv.daysLeft(out.deadlineOn, today) });
    });
    app.post('/api/public/mi/inv/windows', ...midWrite, (req, res) => {
        const parsed = iv.readWindow(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.createWindow(personId(req), parsed.fields);
        if (out.error) return fail(res, out);
        res.status(201).json({ window: windowBody(out.window) });
    });
    app.put('/api/public/mi/inv/windows/:id', ...midWrite, (req, res) => {
        const existing = inv.getWindow(personId(req), idOf(req.params.id));
        if (!existing) return bad(res, 'NOT_FOUND', 404);
        const parsed = iv.readWindow(req.body, { partial: true, existing });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.updateWindow(personId(req), existing.id, parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ window: windowBody(out.window) });
    });
    app.delete('/api/public/mi/inv/windows/:id', ...midWrite, (req, res) => {
        const out = inv.deleteWindow(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });

    // ---- preferencias: razón social predeterminada, avisos apagados y horas tranquilas ----
    app.get('/api/public/mi/inv/prefs', ...mid, (req, res) => res.json({ prefs: prefsBody(personId(req)) }));
    app.put('/api/public/mi/inv/prefs', ...midWrite, (req, res) => {
        const parsed = iv.readPrefs(req.body);
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.setPrefs(personId(req), parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ prefs: prefsBody(personId(req)) });
    });

    // ---- avisos dentro de la app (se recalculan al leer; «visto» se guarda por aviso) ----
    app.get('/api/public/mi/inv/alerts', ...mid, (req, res) => {
        const id = personId(req);
        inv.refreshAlerts(id);
        const today = todayFor(req);
        const out = inv.listAlerts(id, { today, limit: req.query.limit });
        res.json({ today, quiet: inv.isQuietNow(id), unseen: out.unseen, total: out.total, alerts: out.alerts, muted: inv.getPrefs(id).muted });
    });
    app.post('/api/public/mi/inv/alerts/seen', ...midWrite, (req, res) => res.json(inv.markAllSeen(personId(req))));
    app.post('/api/public/mi/inv/alerts/:id/seen', ...midWrite, (req, res) => {
        const out = inv.markSeen(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });
};
