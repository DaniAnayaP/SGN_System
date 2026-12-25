'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Cobro del servicio» (Daniel, 2026-12-15): una pantalla de la Web por servicio (los 11 de la App 2) y, desde 2026-12-21, una pantalla GENERAL para todos juntos («Cobro · Todos los servicios», UMBRAL › Para todos › Administración),
// donde el equipo de SGN captura lo que ve la persona en la hoja de cobro de su app (App 2) y atiende las solicitudes de «Contratar». UNA página (Admin-Cobro.html?servicio=…) y UNA familia de rutas, parametrizadas por servicio;
// cada servicio tiene su propia hoja en el árbol de Equipo SaaS (saas-charge-<servicio>, apartado «tabla»). Los datos viven en endUmbralServicesDb.js (umbral_service_settings y umbral_service_access).
//
//   GET  /api/admin/umbral-charge                                    → la VISTA GENERAL (2026-12-21, «Cobro para todos juntos»): { general, canAll, services:[{ service, ready, can, settings, oldSwitch, counts }], pending, recent, account, retentionDays } solo de los servicios que la cuenta ve
//                                                                       (?rows=0 trae solo los servicios, sin renglones de solicitudes); cada renglón de pending/recent lleva su `service`
//   PUT  /api/admin/umbral-charge/account                             → { bank?, holder?, clabe?, prefix? }   la misma cuenta, desde la pantalla general (pide la hoja general «saas-charge-all» y su botón a0)
//   GET  /api/admin/umbral-charge/:service                           → { service, ready, can:{settings,close,decide}, settings, oldSwitch, counts, pending:[{ id, name, phoneMasked, requestedAt }] }
//   PUT  /api/admin/umbral-charge/:service/settings                  → { plan?, price?, trialDays?, howToPay?, closedAll? }   plan/precio/días/«cómo se paga» = a0; «Cerrar este servicio a todas las personas» = a1
//   POST /api/admin/umbral-charge/:service/requests/:id/confirm      → { until: 'AAAA-MM-DD' }   (a2: queda «contratado hasta» esa fecha)
//   POST /api/admin/umbral-charge/:service/requests/:id/reject       → { reason? }   (a2; el motivo opcional lo ve la persona: «El monto no coincide»)
//   PUT  /api/admin/umbral-charge/:service/account                   → { bank?, holder?, clabe?, prefix? }   la CUENTA DE DEPÓSITO (la misma para todos los servicios; a0). Sin banco, titular y CLABE la app dice «Por definir» y no deja subir comprobante.
//   GET  /api/admin/umbral-charge/:service/requests/:id/proof        → { image, uploadedAt, status, concept }   el comprobante de pago de esa solicitud (a2; se conserva 60 días después de confirmar o rechazar)
//   POST /api/admin/umbral-charge/:service/requests/:id/review       → { id, service, review }   REVISIÓN AUTOMÁTICA del comprobante (a2 de ese servicio; 404 si la solicitud no es de ese servicio; 409 UNAVAILABLE sin comprobante): lee la imagen guardada y compara cuenta,
//                                                                       concepto, monto, fecha y «ya se usó». Solo AVISA, jamás confirma ni rechaza. Los renglones de pending/recent traen `review` (compacta) SOLO para quien tiene a2 en ese servicio.
//                                                                       «Qué revisar» (5 interruptores, todos encendidos de inicio) viaja en `account.checks` y se guarda con las mismas rutas de la cuenta (PUT …/account con { checks:{ account?, concept?, amount?, date?, repeat? } }, hoja a0).
//
//   · Ver la pantalla = tener cualquier hoja de «saas-charge-<servicio>» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     COBRO GENERAL (2026-12-21): la hoja `saas-charge-all` («Cobro · Todos los servicios») vale como la hoja de CADA servicio, con los mismos tres botones en las mismas posiciones (a0, a1, a2): quien la tiene ve y atiende los 11 servicios en una sola pantalla.
//     Cada acción se revisa por servicio (el permiso efectivo = su hoja propia O la general) y se anota en el historial de su tabla (charge-<servicio>) Y en el de la general (charge-all, que solo lee quien tiene la hoja general).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0, a1 y a2. Lo nuevo va al final.
//   · A quien atiende solicitudes se le enseña lo MÍNIMO de la persona, igual que en el Soporte de Mi cartera: su nombre y su celular TAPADO (••••1234). Nunca datos financieros ni nada de lo que la persona captura en sus servicios.
//   · SGN no cobra ni guarda tarjetas: «Cómo se paga» es un texto libre (máx. 300 caracteres) que NO admite números largos (13 o más dígitos seguidos). Contratar solo crea una solicitud; aquí se confirma a mano con una fecha «hasta».
//     La CUENTA DE DEPÓSITO (banco, titular y CLABE de 18 dígitos con su dígito verificador; un número de tarjeta se rechaza) es el único lugar donde hay un número largo, y es la cuenta de SGN para recibir transferencias: SGN nunca mueve dinero.
//     El comprobante que sube la persona es una imagen sensible: solo lo ve quien tiene la hoja de decidir solicitudes (a2) y el historial guarda solo «se confirmó/rechazó», nunca la imagen ni la CLABE completa (••••1234).
//   · Todo cambio y toda decisión queda en el historial de su tabla (charge-<servicio>). Un precio vacío es «Sin definir»: nunca se inventa un precio.
// ---------------------------------------------------------------------------
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'checador', 'mercadito', 'library', 'storage', 'analysis'];
const LEAVES = { settings: 'tabla::a0', close: 'tabla::a1', decide: 'tabla::a2' };
const ALL_ITEM = 'saas-charge-all'; // la hoja de «Cobro · Todos los servicios» (UMBRAL › Para todos › Administración); sus tres botones van en las mismas posiciones que los de cada servicio
const ALL_TABLE = 'charge-all'; // su tabla (y su historial): las solicitudes de TODOS los servicios, con la columna «Servicio»
const SERVICE_NAMES = { finance: 'Finanzas personales', invoices: 'Facturas', connect: 'Conecta', gps: 'GPS', invest: 'Inversiones', loans: 'Préstamos', spaces: 'Plan Equipo', notes: 'Notas', calendar: 'Calendario', training: 'Capacitación', tips: 'Consejos', frases: 'Frases', checador: 'Checador', mercadito: 'Mercadito', library: 'Mi biblioteca', storage: 'Espacio propio', analysis: 'Análisis' };
const MESSAGES = {
    PLAN: 'Escribe un nombre de plan corto (hasta 30 letras).',
    PRICE: 'El precio debe ser un monto en pesos, como 199 o 199.50 (déjalo vacío para «Sin definir»).',
    TRIAL_DAYS: 'Los días de prueba deben ser un número entero de 1 a 90.',
    HOW: '«Cómo se paga» debe ser un texto.',
    HOW_LONG: '«Cómo se paga» admite hasta 300 caracteres.',
    HOW_NUMBER: 'No escribas números de tarjeta ni de cuenta: aquí solo va una explicación, sin números largos.',
    CLOSED: 'Elige si el servicio queda abierto o cerrado.',
    EMPTY: 'No hay nada que guardar.',
    DATE: 'Elige la fecha «hasta» en que queda contratado.',
    DATE_PAST: 'La fecha «hasta» ya pasó. Elige una fecha de hoy en adelante.',
    DATE_FAR: 'La fecha «hasta» es demasiado lejana (máximo 10 años).',
    NOT_FOUND: 'Esa solicitud ya no está pendiente.',
    SERVICE: 'Ese servicio no existe.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
    BANK: 'Escribe el nombre del banco (hasta 40 letras, sin números largos).',
    HOLDER: 'Escribe el nombre del titular de la cuenta (hasta 60 letras, sin números largos).',
    CLABE: 'La CLABE debe tener 18 dígitos y ser válida. No escribas un número de tarjeta.',
    PREFIX: 'El prefijo del concepto lleva solo letras y números (hasta 12) y sin números largos.',
    REASON: 'El motivo debe ser un texto corto (hasta 120 caracteres) y sin números largos.',
    NO_PROOF: 'Esa solicitud no tiene comprobante (o ya se borró: se conserva 60 días).',
    CHECKS: 'Elige qué revisar: cada revisión se enciende o se apaga (sí o no).',
    UNAVAILABLE: 'La revisión automática no está disponible por ahora. Revisa el comprobante a mano.',
};

module.exports = function registerEndUmbralChargeAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endUmbral, endProofReview: reviewer } = deps;
    const { readSettings, readAccount, readReason, maskClabe } = require('./endUmbralServicesDb');
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(60);

    const itemOf = (service) => `saas-charge-${service}`;
    const tableKeyOf = (service) => `charge-${service}`;
    const isService = (service) => Object.prototype.hasOwnProperty.call(SERVICE_NAMES, String(service));
    // Ver un servicio = su hoja propia O la general; poder hacer algo en él = ese botón de su hoja propia O el mismo botón de la general (el administrador principal siempre)
    const hasAllScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ALL_ITEM);
    const hasScreen = (req, service) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === itemOf(service) || g.itemId === ALL_ITEM);
    const can = (req, service, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), itemOf(service), LEAVES[key]) || hasSaasGrant(getSaasUserGrants(req.user.sub), ALL_ITEM, LEAVES[key]);
    const canAll = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ALL_ITEM, LEAVES[key]);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, status, code) => res.status(status).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const priceText = (cents) => (cents == null ? 'Sin definir' : `$${(cents / 100).toFixed(2)} MXN`);

    // La cuenta de depósito tal cual la capturó el equipo (la CLABE completa solo la ven quienes tienen la pantalla, que son quienes la capturan)
    const accountOf = () => { const a = endUmbral.getAccount(); return { bank: a.bank, holder: a.holder, clabe: a.clabe, prefix: a.prefix, defined: a.defined, updatedAt: a.updatedAt, checks: a.checks }; };
    // Un renglón de solicitud ya listo para la Web del equipo: la revisión automática (`_rv`) se quita SIEMPRE y solo vuelve como `review` (compacta: códigos, monto y fecha leídos, posiciones) para quien puede DECIDIR en ese servicio (a2).
    // Sin esa hoja no se manda ni se pinta nada de la revisión. Con comprobante y sin revisión todavía: { st: 'new' } (la ventana de Decidir la pide al abrirse).
    const rowOut = (req, service, row) => {
        const { _rv: rv, ...rest } = row;
        if (!rv || !can(req, service, 'decide')) return rest;
        const view = reviewer ? reviewer.viewOf(service, row.id, rv) : null;
        return { ...rest, review: view || { st: 'new' } };
    };
    // Lo de UN servicio que no son renglones: lo mismo en la vista de un servicio y en la general
    const head = (req, service) => {
        const set = endUmbral.getSettings(service);
        return {
            service,
            ready: !!set.ready,
            can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, service, k)])),
            settings: { planName: set.planName, priceCents: set.priceCents, currency: set.currency, trialDays: set.trialDays, howToPay: set.howToPay, closedAll: set.closedAll, updatedAt: set.updatedAt },
            // El interruptor viejo del servicio, solo para que se vea: 'open' (abierto para todas), 'closed' (apagado; ya no bloquea la prueba ni el contrato) o 'unset' (nunca se tocó)
            oldSwitch: endUmbral.oldSwitch(service),
            counts: endUmbral.counts(service),
        };
    };
    const withService = (req, service) => (row) => ({ ...rowOut(req, service, row), service });
    const full = (req, service) => ({
        ...head(req, service),
        pending: endUmbral.listPending(service).map(withService(req, service)),
        recent: endUmbral.listRecent(service).map(withService(req, service)), // lo decidido en los últimos 60 días (mientras se conserva su comprobante)
        account: accountOf(),
        retentionDays: endUmbral.payLimits.PROOF_KEEP_DAYS,
    });
    // La vista general: SOLO los servicios que la cuenta ve (su hoja propia o la general), con sus renglones juntos (pendientes del más viejo al más nuevo; decididas, las más recientes primero)
    const visibleServices = (req) => SERVICES.filter((service) => hasScreen(req, service));
    const overview = (req, withRows) => {
        const services = visibleServices(req);
        const pending = []; const recent = [];
        if (withRows) {
            services.forEach((service) => {
                pending.push(...endUmbral.listPending(service).map(withService(req, service)));
                recent.push(...endUmbral.listRecent(service).map(withService(req, service)));
            });
            pending.sort((a, b) => (a.requestedAt < b.requestedAt ? -1 : a.requestedAt > b.requestedAt ? 1 : a.id - b.id));
            recent.sort((a, b) => (a.decidedAt < b.decidedAt ? 1 : a.decidedAt > b.decidedAt ? -1 : b.id - a.id));
        }
        return {
            general: hasAllScreen(req),
            canAll: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, canAll(req, k)])),
            services: services.map((service) => head(req, service)),
            pending, recent,
            account: accountOf(),
            retentionDays: endUmbral.payLimits.PROOF_KEEP_DAYS,
        };
    };
    // Todo cambio y toda decisión queda en el historial de su servicio Y en el de la vista general
    const logBoth = (req, service, recordId, recordLabel, fieldKey, oldValue, newValue) => {
        logSaasChange(req, tableKeyOf(service), recordId, recordLabel, fieldKey, oldValue, newValue, 'update');
        logSaasChange(req, ALL_TABLE, recordId, recordLabel, fieldKey, oldValue, newValue, 'update');
    };

    // Los cambios de la cuenta de depósito: con un servicio van a su historial y al general; desde la pantalla general (service = null), solo al general
    const logAccountChanges = (req, service, before, after, fields) => {
        const log = (fieldKey, oldValue, newValue) => {
            if (String(oldValue) === String(newValue)) return;
            if (service) logBoth(req, service, 'account', 'Cuenta de depósito', fieldKey, oldValue, newValue);
            else logSaasChange(req, ALL_TABLE, 'account', 'Cuenta de depósito', fieldKey, oldValue, newValue, 'update');
        };
        if (fields.bank !== undefined) log('main.chargeFieldBank', before.bank, after.bank);
        if (fields.holder !== undefined) log('main.chargeFieldHolder', before.holder, after.holder);
        if (fields.clabe !== undefined) log('main.chargeFieldClabe', maskClabe(before.clabe) || '—', maskClabe(after.clabe) || '—'); // el historial nunca guarda la CLABE completa
        if (fields.prefix !== undefined) log('main.chargeFieldPrefix', before.prefix, after.prefix);
        // «Qué revisar» (la revisión automática del comprobante): cada interruptor que cambió, con su nombre (sin datos sensibles)
        if (fields.checks !== undefined) {
            const keys = { account: 'main.chargeFieldCheckAccount', concept: 'main.chargeFieldCheckConcept', amount: 'main.chargeFieldCheckAmount', date: 'main.chargeFieldCheckDate', repeat: 'main.chargeFieldCheckRepeat' };
            Object.keys(fields.checks).forEach((k) => log(keys[k], before.checks[k] ? 'Encendida' : 'Apagada', after.checks[k] ? 'Encendida' : 'Apagada'));
        }
    };

    // Los dos pasos de cada ruta: que el servicio exista y que la persona del equipo vea la pantalla
    const guard = (req, res) => {
        const service = String(req.params.service || '');
        if (!isService(service)) { fail(res, 404, 'SERVICE'); return null; }
        if (!hasScreen(req, service)) { fail(res, 403, 'FORBIDDEN'); return null; }
        return service;
    };

    // La vista general: cualquier cuenta con al menos un servicio la puede pedir; solo trae los servicios que ve
    app.get('/api/admin/umbral-charge', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!visibleServices(req).length) return fail(res, 403, 'FORBIDDEN');
        noStore(res);
        return res.json(overview(req, String(req.query.rows || '1') !== '0'));
    });

    app.get('/api/admin/umbral-charge/:service', requireAuth, requireAdmin, readLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        noStore(res);
        return res.json(full(req, service));
    });

    // La cuenta de depósito desde la pantalla GENERAL: es de todos los servicios, así que pide la hoja general (no la de un servicio) y su botón a0. Queda solo en el historial general.
    app.put('/api/admin/umbral-charge/account', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasAllScreen(req)) return fail(res, 403, 'FORBIDDEN');
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const read = readAccount({ bank: body.bank, holder: body.holder, clabe: body.clabe, prefix: body.prefix, checks: body.checks });
        if (read.error) return fail(res, 400, read.error);
        if (!Object.keys(read.fields).length) return fail(res, 400, 'EMPTY');
        if (!canAll(req, 'settings')) return fail(res, 403, 'FORBIDDEN');
        const before = endUmbral.getAccount();
        const after = endUmbral.saveAccount(read.fields, changedByLabel(req));
        logAccountChanges(req, null, before, after, read.fields);
        noStore(res);
        return res.json(overview(req, true));
    });

    // La cuenta de depósito: la misma para los 11 servicios, pero se captura desde la pantalla de cualquiera de ellos con su hoja «Cambiar plan, precio, días de prueba y cómo se paga» (a0)
    app.put('/api/admin/umbral-charge/:service/account', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const read = readAccount({ bank: body.bank, holder: body.holder, clabe: body.clabe, prefix: body.prefix, checks: body.checks });
        if (read.error) return fail(res, 400, read.error);
        const keys = Object.keys(read.fields);
        if (!keys.length) return fail(res, 400, 'EMPTY');
        if (!can(req, service, 'settings')) return fail(res, 403, 'FORBIDDEN');
        const before = endUmbral.getAccount();
        const after = endUmbral.saveAccount(read.fields, changedByLabel(req));
        logAccountChanges(req, service, before, after, read.fields);
        noStore(res);
        return res.json(full(req, service));
    });

    app.put('/api/admin/umbral-charge/:service/settings', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const read = readSettings({ planName: body.plan, price: body.price, trialDays: body.trialDays, howToPay: body.howToPay, closedAll: body.closedAll });
        if (read.error) return fail(res, 400, read.error);
        const fields = read.fields;
        const keys = Object.keys(fields);
        if (!keys.length) return fail(res, 400, 'EMPTY');
        // cada grupo de campos pide su propia hoja
        const touchesClose = Object.prototype.hasOwnProperty.call(fields, 'closedAll');
        const touchesOther = keys.some((k) => k !== 'closedAll');
        if (touchesOther && !can(req, service, 'settings')) return fail(res, 403, 'FORBIDDEN');
        if (touchesClose && !can(req, service, 'close')) return fail(res, 403, 'FORBIDDEN');
        const before = endUmbral.getSettings(service);
        const after = endUmbral.saveSettings(service, fields, changedByLabel(req));
        const label = SERVICE_NAMES[service];
        const log = (fieldKey, oldValue, newValue) => { if (String(oldValue) !== String(newValue)) logBoth(req, service, service, label, fieldKey, oldValue, newValue); };
        if (fields.planName !== undefined) log('main.chargeFieldPlan', before.planName, after.planName);
        if (fields.priceCents !== undefined) log('main.chargeFieldPrice', priceText(before.priceCents), priceText(after.priceCents));
        if (fields.trialDays !== undefined) log('main.chargeFieldTrial', before.trialDays, after.trialDays);
        if (fields.howToPay !== undefined) log('main.chargeFieldHow', before.howToPay, after.howToPay);
        if (fields.closedAll !== undefined) log('main.chargeFieldClosed', before.closedAll ? 'Cerrado a todas' : 'Abierto', after.closedAll ? 'Cerrado a todas' : 'Abierto');
        noStore(res);
        return res.json(full(req, service));
    });

    // El comprobante de una solicitud (pendiente o decidida hace menos de 60 días): una imagen sensible, así que pide la hoja de decidir (a2), no solo ver la pantalla
    app.get('/api/admin/umbral-charge/:service/requests/:id/proof', requireAuth, requireAdmin, readLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        if (!can(req, service, 'decide')) return fail(res, 403, 'FORBIDDEN');
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1) return fail(res, 404, 'NO_PROOF');
        const proof = endUmbral.getProofOfRequest(id, service);
        if (!proof) return fail(res, 404, 'NO_PROOF');
        noStore(res);
        return res.json({ image: `data:${proof.mime};base64,${Buffer.from(proof.data).toString('base64')}`, uploadedAt: proof.uploadedAt, status: proof.status, concept: proof.concept });
    });

    // REVISIÓN AUTOMÁTICA del comprobante, a pedido (a2 de ESE servicio): vuelve a leer la imagen guardada y devuelve el resultado. Lo usa la ventana de Decidir cuando la solicitud no tiene revisión (anteriores a esta función)
    // o cuando la cuenta, el precio o «Qué revisar» cambiaron desde que se revisó. Solo AVISA: nunca confirma ni rechaza. Tarda unos segundos (la lectura de la imagen); si el lector no está, responde 200 con st:'na' y el resto sigue igual.
    app.post('/api/admin/umbral-charge/:service/requests/:id/review', requireAuth, requireAdmin, writeLimiter, async (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        if (!can(req, service, 'decide')) return fail(res, 403, 'FORBIDDEN');
        const id = Number(req.params.id);
        const row = Number.isInteger(id) && id > 0 ? endUmbral.getRequestAny(id) : null;
        if (!row || row.service !== service) return fail(res, 404, 'NOT_FOUND');
        if (!reviewer || !endUmbral.proofForReview(row.id)) return fail(res, 409, 'UNAVAILABLE');
        try {
            const view = await reviewer.review(row.id);
            noStore(res);
            return res.json({ id: row.id, service, review: view && view.st ? view : { st: 'na', why: 'FAILED', overall: '', c: {}, stale: false } });
        } catch { return res.status(500).json({ code: 'ERROR' }); } // el detalle nunca sale en la respuesta
    });

    // La solicitud debe ser de ESTE servicio (el id solo no basta: una pantalla no atiende las solicitudes de otro servicio)
    const requestOf = (req, res, service) => {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1) { fail(res, 404, 'NOT_FOUND'); return null; }
        const row = endUmbral.getRequest(id);
        if (!row || row.service !== service) { fail(res, 404, 'NOT_FOUND'); return null; }
        return row;
    };
    app.post('/api/admin/umbral-charge/:service/requests/:id/confirm', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        if (!can(req, service, 'decide')) return fail(res, 403, 'FORBIDDEN');
        const row = requestOf(req, res, service); if (!row) return undefined;
        const until = String((req.body || {}).until || '');
        const out = endUmbral.confirmRequest(row.id, until, changedByLabel(req));
        if (out.error) return fail(res, out.error === 'NOT_FOUND' ? 404 : 400, out.error);
        logBoth(req, service, row.id, `${SERVICE_NAMES[service]} · ${row.name}`, 'main.chargeFieldDecision', 'Solicitada', `Contratado hasta ${until}`);
        noStore(res);
        return res.json(full(req, service));
    });
    app.post('/api/admin/umbral-charge/:service/requests/:id/reject', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        const service = guard(req, res); if (!service) return undefined;
        if (!can(req, service, 'decide')) return fail(res, 403, 'FORBIDDEN');
        const row = requestOf(req, res, service); if (!row) return undefined;
        const why = readReason((req.body || {}).reason);
        if (why.error) return fail(res, 400, why.error);
        const out = endUmbral.rejectRequest(row.id, changedByLabel(req), why.reason);
        if (out.error) return fail(res, out.error === 'NOT_FOUND' ? 404 : 400, out.error);
        logBoth(req, service, row.id, `${SERVICE_NAMES[service]} · ${row.name}`, 'main.chargeFieldDecision', 'Solicitada', why.reason ? `Rechazada: ${why.reason}` : 'Rechazada');
        noStore(res);
        return res.json(full(req, service));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-charge', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-cobro] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { SERVICES, LEAVES, ALL_ITEM, ALL_TABLE, hasScreen, hasAllScreen, tableKeyOf, tableKeys: [...SERVICES.map(tableKeyOf), ALL_TABLE], isTableKey: (key) => SERVICES.some((s) => tableKeyOf(s) === key), serviceOfTableKey: (key) => SERVICES.find((s) => tableKeyOf(s) === key) || null };
};
module.exports.SERVICES = SERVICES;
module.exports.LEAVES = LEAVES;
module.exports.ALL_ITEM = ALL_ITEM;
module.exports.ALL_TABLE = ALL_TABLE;
