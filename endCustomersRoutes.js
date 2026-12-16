'use strict';
// ---------------------------------------------------------------------------
// «Mis clientes» · app del CLIENTE FINAL (Daniel, 2026-12-10): las rutas. server.js solo llama a registerEndCustomersRoutes(app, deps) (una línea).
//
//   Negocio (con sesión del sistema, /api/business/ec/*): servicios y equipo, horario, código QR y la agenda de citas. Lo gobierna el árbol: el departamento «Mis clientes»
//   tiene que estar contratado y cada pantalla/botón se revisa como en el resto del sistema (la administración del cliente entra siempre a lo contratado).
//   Público (sin sesión del sistema): /n/<token> (la página instalable), /n/<token>/manifest.webmanifest, /n/<token>/icon-192.png|512.png, /n/<token>/logo y /api/public/ec/<token>/*.
//   El token del QR es aleatorio y PERMANENTE: solo cambia si el negocio lo pide («Cambiar el QR»). Un token que no existe, de un negocio sin el departamento o inactivo da SIEMPRE el mismo 404.
//   El cliente final no es usuario del sistema: celular + PIN (con hash), un token por aparato en localStorage (Authorization: Bearer, sin cookies, por eso no hay CSRF) y bloqueo temporal por intentos.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ec = require('./endCustomers');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = {
    citas: 'cat-clientes-agenda/cat-clientes-agenda-citas',
    servicios: 'cat-clientes-negocio/cat-clientes-negocio-servicios',
    qr: 'cat-clientes-negocio/cat-clientes-negocio-qr',
};
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes' };
const SCREEN_NAME = { citas: 'Agenda de citas', servicios: 'Servicios y equipo', qr: 'Código QR' };

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    EC_NAME: 'Escribe el nombre.',
    EC_DURATION: 'La duración va de 5 a 480 minutos.',
    EC_PRICE: 'El precio no es válido.',
    EC_NOT_FOUND: 'Eso ya no existe.',
    EC_IN_USE: 'Ya tiene citas: no se puede borrar. Márcalo como inactivo para que deje de ofrecerse.',
    EC_TOO_MANY: 'Ya llegaste al máximo.',
    EC_SCHEDULE: 'El horario no es válido: cada día abierto necesita hora de apertura y de cierre (al menos 30 minutos entre una y otra).',
    EC_BAD_TRANSITION: 'Esa cita ya no puede pasar a ese estado.',
    EC_NOTHING: 'No hay nada que cambiar.',
    EC_CONFIRM: 'Falta la confirmación.',
    EC_CHANGED: 'La cita ya había cambiado (la cancelaron, otra persona la tomó o ya avanzó). Lo que capturaste quedó anotado en el historial, sin efecto.',
    EC_ACTION_ID: 'Falta la clave de la acción o ya se usó para otra cosa.',
    EC_PHOTO: 'La foto no es válida: tiene que ser una imagen (JPG, PNG o WebP) de hasta 450 KB.',
    EC_PHOTO_KIND: 'Elige si la foto es de antes o de después.',
    EC_TOO_MANY_PHOTOS: 'La cita ya tiene el máximo de fotos.',
    EC_METHOD: 'Elige la forma de cobro: efectivo, terminal del negocio o transferencia.',
    EC_AMOUNT: 'El monto cobrado no es válido.',
    EC_SERVICE: 'Ese servicio ya no existe.',
    EC_USER: 'Esa cuenta no es de este negocio o está inactiva.',
    EC_USER_TAKEN: 'Esa cuenta ya está ligada a otra persona del equipo.',
    EC_LISTED: 'Elige si el negocio aparece o no en Mi cartera.',
    EC_FINANCE: 'Elige si el negocio ofrece o no Finanzas personales.',
};
// Lo que se contesta a la App del equipo en el idioma de su pantalla (la cola sin internet manda «lang» con cada acción): el resto de los mensajes se queda en español, como siempre.
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    EC_NOT_FOUND: 'That no longer exists.',
    EC_CHANGED: 'The appointment had already changed (it was cancelled, someone else took it or it already moved on). What you captured was saved in the history, with no effect.',
    EC_ACTION_ID: 'The action key is missing or was already used for something else.',
    EC_PHOTO: 'The photo is not valid: it must be an image (JPG, PNG or WebP) of up to 450 KB.',
    EC_PHOTO_KIND: 'Choose whether the photo is before or after.',
    EC_TOO_MANY_PHOTOS: 'The appointment already has the maximum number of photos.',
    EC_METHOD: 'Choose the payment method: cash, the business terminal or transfer.',
    EC_AMOUNT: 'The amount charged is not valid.',
    EC_SERVICE: 'That service no longer exists.',
    EC_USER: 'That account does not belong to this business or is inactive.',
    EC_USER_TAKEN: 'That account is already linked to another team member.',
    EC_LISTED: 'Choose whether the business appears in My wallet or not.',
    EC_FINANCE: 'Choose whether the business offers Personal finances or not.',
    EC_BAD_TRANSITION: 'That appointment can no longer move to that state.',
    EC_NOTHING: 'There is nothing to change.',
    EC_NAME: 'Enter the name.',
};
const langOf = (req) => (/^en/i.test(String((req && req.body && req.body.lang) || (req && req.query && req.query.lang) || '')) ? 'en' : 'es');
const ecFail = (res, code, status = 400, extra = {}, lang = 'es') => res.status(status).json({ code, message: (lang === 'en' && MESSAGES_EN[code]) || MESSAGES[code] || code, ...extra });

const STATUS_ES = { pending: 'Por confirmar', confirmed: 'Confirmada', cancelled: 'Cancelada', done: 'Realizada' };
const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const scheduleText = (schedule) => schedule.map((d, i) => `${WEEKDAYS_ES[i]} ${d ? `${d.open}–${d.close}` : 'cerrado'}`).join(' · ');

module.exports = function registerEndCustomersRoutes(app, deps) {
    const {
        requireAuth, rateLimit, endCustomers: store, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getColumnGrantLevel, getClientModuleKeys, getClientById, getClientBranding,
        getClientLogin, getClientLoginIconPng, logTableChange, getSystemColumnsForRecord, changedByLabel, layoutQrRows, hashPassword, verifyPassword, PUBLIC_DIR, fs, path,
        hasColumnGrant, getUserById, listBusinessUsers, endMembership: membership, endOffers: offers,
    } = deps;

    // =====================================================================================================================================================
    // NEGOCIO
    // =====================================================================================================================================================
    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canViewCitas: false, canViewServicios: false, canViewQr: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const view = (leaf) => admin || isTupleGranted(grants, DEPT, AREA, leaf);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        const edit = (table, col) => admin || getColumnGrantLevel(grants, table, col) === 'editar';
        // «Ver» de una columna del árbol: la cuenta tiene que tener ALGUNA hoja de esa columna (sin nada, no; la administración del cliente siempre)
        const seen = (table, col) => admin || hasColumnGrant(grants, table, col);
        return {
            contracted: true,
            canViewCitas: view(LEAF.citas), canViewServicios: view(LEAF.servicios), canViewQr: view(LEAF.qr),
            canConfirm: btn('ec-citas', 'colEcCitaConfirmAuth'), canCancel: btn('ec-citas', 'colEcCitaCancelAuth'), canDone: btn('ec-citas', 'colEcCitaDoneAuth'),
            // Los 5 accesos de la App del equipo (Atender la cita): confirmar o rechazar (canConfirm), tomar fotos, registrar cobros, ver la agenda de todos y ver el celular de los clientes. Se revisan EN EL SERVIDOR en cada acción.
            canPhoto: btn('ec-citas', 'colEcCitaPhotoAuth'), canCharge: btn('ec-citas', 'colEcCitaChargeAuth'), canSeeAll: seen('ec-citas', 'colEcCitaVerTodos'), canSeePhone: seen('ec-citas', 'colEcCitaCelular'),
            canCreateService: btn('ec-servicios', 'colEcSvCreateAuth'), canDeleteService: btn('ec-servicios', 'colEcSvDeleteAuth'),
            canCreateStaff: btn('ec-equipo', 'colEcEqCreateAuth'), canDeleteStaff: btn('ec-equipo', 'colEcEqDeleteAuth'),
            canSaveSchedule: btn('ec-horario', 'colEcHorarioAuth'),
            canCopyQr: btn('ec-qr', 'colEcQrCopyAuth'), canDownloadQr: btn('ec-qr', 'colEcQrDownloadAuth'), canChangeQr: btn('ec-qr', 'colEcQrChangeAuth'), canToggleListed: btn('ec-qr', 'colEcQrListedAuth'), canToggleFinance: btn('ec-qr', 'colEcQrFinanceAuth'),
            canEditServiceName: edit('ec-servicios', 'colEcSvNombre'), canEditServiceDuration: edit('ec-servicios', 'colEcSvDuracion'), canEditServicePrice: edit('ec-servicios', 'colEcSvPrecio'), canEditServiceStatus: edit('ec-servicios', 'colEcSvEstatus'),
            canEditStaffName: edit('ec-equipo', 'colEcEqNombre'), canEditStaffStatus: edit('ec-equipo', 'colEcEqEstatus'), canEditStaffUser: edit('ec-equipo', 'colEcEqUsuario'),
        };
    }
    // null si ya se contestó el error
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || (need && !ab[need])) { ecFail(res, 'EC_FORBIDDEN', 403, {}, langOf(req)); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos: lo del negocio es de toda la compañía).
    const ci = (req, screen, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, pantalla: SCREEN_NAME[screen], centroCostos: '', createdAt });
    const logChange = (req, tableKey, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const hostUrl = (req, token) => `${req.protocol}://${req.get('host')}/n/${token}`;
    const yesNo = (v) => (v ? 'Activo' : 'Inactivo');

    const mapService = (req, s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price, active: s.active, createdBy: s.createdBy, ...ci(req, 'servicios', s.createdAt) });
    const userName = (clientId, userId) => { if (!userId) return ''; const u = getUserById(userId, clientId); return u ? (u.name || u.username || '') : ''; };
    const mapStaff = (req, s) => ({ id: s.id, name: s.name, active: s.active, userId: s.userId || null, userName: userName(req.user.clientId, s.userId), createdBy: s.createdBy, ...ci(req, 'servicios', s.createdAt) });
    const rawCreated = (a) => a.createdAt;
    // El celular sale tapado desde aquí (el servidor) si la cuenta no tiene el acceso «ver el celular de los clientes»: la pantalla nunca lo recibe.
    const mapAppt = (req, a, ab) => ({
        id: a.id, status: a.status, date: a.date, time: a.time, endTime: a.endTime, serviceName: a.serviceName, price: a.price, currency: a.currency, durationMin: a.durationMin, staffName: a.staffName, staffId: a.staffId,
        siteId: a.siteId, siteName: a.siteName, customerName: a.customerName, customerPhone: a.customerPhone ? (ab && ab.canSeePhone ? ec.showPhone(a.customerPhone) : ec.maskPhone(a.customerPhone)) : '', phoneHidden: !!(a.customerPhone && !(ab && ab.canSeePhone)),
        startsAt: a.startsAt, cancelledBy: a.cancelledBy, updatedBy: a.updatedBy,
        offerTitle: a.offerId ? a.offerTitle : '', listPrice: a.offerId ? a.listPrice : null, // Ofertas de mis aliados: la agenda del negocio marca «Con oferta» junto al servicio (no es una columna nueva)
        arrivedAt: a.arrivedAt, arrivedTime: a.arrivedTime, arrivedDate: a.arrivedDate, arrivedBy: a.arrivedBy, onMyWayAt: a.onMyWayAt, onMyWayTime: a.onMyWayTime,
        serviceNote: a.serviceNote, finalServiceId: a.finalServiceId, finalServiceName: a.finalServiceName, chargeAmount: a.chargeAmount, chargeMethod: a.chargeMethod,
        finishedAt: a.finishedAt, finishedTime: a.finishedTime, finishedBy: a.finishedBy, photoCount: a.photoCount, photosShared: a.photosShared,
        ...ci(req, 'citas', rawCreated(a)),
    });

    // ---- Servicios y equipo ----
    app.get('/api/business/ec/overview', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        const clientId = req.user.clientId;
        const settings = store.ensureSettings(clientId);
        res.set('Cache-Control', 'no-store');
        res.json({
            abilities: ab, clientId, giro: settings.giro, vocab: ec.giroOf(settings.giro).vocab, timeZone: store.zoneOf(clientId), currency: store.currencyOf(clientId), schedule: settings.schedule, slotMinutes: ec.SLOT_MINUTES,
            services: store.listServices(clientId).map((s) => mapService(req, s)), staff: store.listStaff(clientId).map((s) => mapStaff(req, s)),
            users: ab.canEditStaffUser ? listBusinessUsers(clientId).filter((u) => u.active).map((u) => ({ id: u.id, name: u.name || u.username })) : [],
            limits: { services: ec.MAX_SERVICES, staff: ec.MAX_STAFF, name: ec.SERVICE_NAME_MAX },
        });
    });
    function readServiceFields(body, { partial }) {
        const out = {};
        if (!partial || body.name !== undefined) { const name = ec.cleanLabel(body.name, ec.SERVICE_NAME_MAX); if (!name) return { code: 'EC_NAME' }; out.name = name; }
        if (!partial || body.durationMin !== undefined) { const d = ec.cleanDuration(body.durationMin); if (d === null) return { code: 'EC_DURATION' }; out.durationMin = d; }
        if (!partial || body.price !== undefined) { const p = ec.cleanPrice(body.price); if (p === null) return { code: 'EC_PRICE' }; out.price = p; }
        if (body.active !== undefined) out.active = !!body.active;
        return { fields: out };
    }
    app.post('/api/business/ec/services', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        if (!ab.canCreateService) return ecFail(res, 'EC_FORBIDDEN', 403);
        const read = readServiceFields(req.body || {}, { partial: false });
        if (read.code) return ecFail(res, read.code);
        const made = store.createService(req.user.clientId, read.fields, changedByLabel(req));
        if (made.error) return ecFail(res, `EC_${made.error}`, 409);
        logChange(req, 'ec-servicios', made.service.id, made.service.name, 'create');
        res.status(201).json({ service: mapService(req, made.service) });
    });
    app.put('/api/business/ec/services/:id', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        const body = req.body || {};
        const read = readServiceFields(body, { partial: true });
        if (read.code) return ecFail(res, read.code);
        const need = { name: 'canEditServiceName', durationMin: 'canEditServiceDuration', price: 'canEditServicePrice', active: 'canEditServiceStatus' };
        if (Object.keys(read.fields).some((k) => !ab[need[k]])) return ecFail(res, 'EC_FORBIDDEN', 403);
        if (!Object.keys(read.fields).length) return ecFail(res, 'EC_NOTHING');
        const out = store.updateService(req.user.clientId, req.params.id, read.fields, changedByLabel(req));
        if (out.error) return ecFail(res, `EC_${out.error}`, 404);
        const col = { name: ['main.colEcSvNombre', (s) => s.name], durationMin: ['main.colEcSvDuracion', (s) => s.durationMin], price: ['main.colEcSvPrecio', (s) => s.price], active: ['main.colEcSvEstatus', (s) => yesNo(s.active)] };
        Object.entries(col).forEach(([k, [fieldKey, get]]) => { if (read.fields[k] !== undefined && String(get(out.before)) !== String(get(out.service))) logChange(req, 'ec-servicios', out.service.id, out.service.name, 'update', fieldKey, get(out.before), get(out.service)); });
        res.json({ service: mapService(req, out.service) });
    });
    app.delete('/api/business/ec/services/:id', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        if (!ab.canDeleteService) return ecFail(res, 'EC_FORBIDDEN', 403);
        const out = store.deleteService(req.user.clientId, req.params.id);
        if (out.error === 'NOT_FOUND') return ecFail(res, 'EC_NOT_FOUND', 404);
        if (out.error === 'IN_USE') return ecFail(res, 'EC_IN_USE', 409);
        logChange(req, 'ec-servicios', out.service.id, out.service.name, 'delete');
        res.json({ ok: true });
    });
    app.post('/api/business/ec/staff', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        if (!ab.canCreateStaff) return ecFail(res, 'EC_FORBIDDEN', 403);
        const name = ec.cleanLabel((req.body || {}).name, ec.SERVICE_NAME_MAX);
        if (!name) return ecFail(res, 'EC_NAME');
        const made = store.createStaff(req.user.clientId, { name }, changedByLabel(req));
        if (made.error) return ecFail(res, `EC_${made.error}`, 409);
        logChange(req, 'ec-equipo', made.member.id, made.member.name, 'create');
        res.status(201).json({ member: mapStaff(req, made.member) });
    });
    app.put('/api/business/ec/staff/:id', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        const body = req.body || {};
        const patch = {};
        if (body.name !== undefined) { const name = ec.cleanLabel(body.name, ec.SERVICE_NAME_MAX); if (!name) return ecFail(res, 'EC_NAME'); patch.name = name; if (!ab.canEditStaffName) return ecFail(res, 'EC_FORBIDDEN', 403); }
        if (body.active !== undefined) { patch.active = !!body.active; if (!ab.canEditStaffStatus) return ecFail(res, 'EC_FORBIDDEN', 403); }
        // La cuenta del sistema de esta persona del equipo (para que vea solo sus citas en la App): vacía = sin ligar; una cuenta solo puede estar ligada a una persona
        if (body.userId !== undefined) {
            if (!ab.canEditStaffUser) return ecFail(res, 'EC_FORBIDDEN', 403);
            const uid = body.userId === null || body.userId === '' ? 0 : Number(body.userId);
            if (!Number.isInteger(uid) || uid < 0) return ecFail(res, 'EC_USER');
            if (uid) {
                const account = getUserById(uid, req.user.clientId);
                if (!account || !account.active) return ecFail(res, 'EC_USER');
                if (store.listStaff(req.user.clientId).some((m) => m.userId === uid && String(m.id) !== String(req.params.id))) return ecFail(res, 'EC_USER_TAKEN', 409);
            }
            patch.userId = uid || null;
        }
        if (!Object.keys(patch).length) return ecFail(res, 'EC_NOTHING');
        const out = store.updateStaff(req.user.clientId, req.params.id, patch, changedByLabel(req));
        if (out.error) return ecFail(res, `EC_${out.error}`, 404);
        if (patch.name !== undefined && out.before.name !== out.member.name) logChange(req, 'ec-equipo', out.member.id, out.member.name, 'update', 'main.colEcEqNombre', out.before.name, out.member.name);
        if (patch.active !== undefined && out.before.active !== out.member.active) logChange(req, 'ec-equipo', out.member.id, out.member.name, 'update', 'main.colEcEqEstatus', yesNo(out.before.active), yesNo(out.member.active));
        if (patch.userId !== undefined && out.before.userId !== out.member.userId) logChange(req, 'ec-equipo', out.member.id, out.member.name, 'update', 'main.colEcEqUsuario', userName(req.user.clientId, out.before.userId), userName(req.user.clientId, out.member.userId));
        res.json({ member: mapStaff(req, out.member) });
    });
    app.delete('/api/business/ec/staff/:id', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        if (!ab.canDeleteStaff) return ecFail(res, 'EC_FORBIDDEN', 403);
        const out = store.deleteStaff(req.user.clientId, req.params.id);
        if (out.error === 'NOT_FOUND') return ecFail(res, 'EC_NOT_FOUND', 404);
        if (out.error === 'IN_USE') return ecFail(res, 'EC_IN_USE', 409);
        logChange(req, 'ec-equipo', out.member.id, out.member.name, 'delete');
        res.json({ ok: true });
    });
    app.put('/api/business/ec/schedule', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewServicios');
        if (!ab) return;
        if (!ab.canSaveSchedule) return ecFail(res, 'EC_FORBIDDEN', 403);
        const parsed = ec.normalizeSchedule((req.body || {}).schedule);
        if (parsed.error) return ecFail(res, 'EC_SCHEDULE');
        const before = store.ensureSettings(req.user.clientId);
        const after = store.saveSchedule(req.user.clientId, parsed.schedule, changedByLabel(req));
        const b = scheduleText(before.schedule); const a = scheduleText(after.schedule);
        if (a !== b) logChange(req, 'ec-horario', req.user.clientId, clientName(req.user.clientId), 'update', 'main.colEcHorarioAuth', b, a);
        res.json({ schedule: after.schedule });
    });

    // ---- Código QR ----
    function qrPayload(req, settings) {
        const url = hostUrl(req, settings.token);
        return {
            clientId: req.user.clientId, url, qrRows: layoutQrRows(url), tokenChangedAt: settings.tokenChangedAt, tokenChangedBy: settings.tokenChangedBy, listed: !!settings.listed, finance: !!settings.finance, businessName: clientName(req.user.clientId), counts: store.counts(req.user.clientId),
        };
    }
    app.get('/api/business/ec/qr', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewQr');
        if (!ab) return;
        res.set('Cache-Control', 'no-store');
        res.json({ ...qrPayload(req, store.ensureSettings(req.user.clientId)), abilities: ab });
    });
    app.post('/api/business/ec/qr/regenerate', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewQr');
        if (!ab) return;
        if (!ab.canChangeQr) return ecFail(res, 'EC_FORBIDDEN', 403);
        if (!(req.body || {}).confirm) return ecFail(res, 'EC_CONFIRM');
        store.ensureSettings(req.user.clientId);
        const settings = store.regenerateToken(req.user.clientId, changedByLabel(req));
        logChange(req, 'ec-qr', req.user.clientId, clientName(req.user.clientId), 'update', 'main.colEcQrChangeAuth', '', '');
        res.json({ ...qrPayload(req, settings), abilities: ab });
    });

    // «Aparecer en Mi cartera» (Mi cartera de servicios, pieza 1): apagado por omisión. Encendido, el negocio sale (solo su nombre y su giro) en «Negocios que puedes agregar» de las personas con cuenta de Mi cartera. Queda en el historial de Código QR.
    app.put('/api/business/ec/qr/listed', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewQr');
        if (!ab) return;
        if (!ab.canToggleListed) return ecFail(res, 'EC_FORBIDDEN', 403, {}, langOf(req));
        const wanted = (req.body || {}).listed;
        if (typeof wanted !== 'boolean') return ecFail(res, 'EC_LISTED', 400, {}, langOf(req));
        const before = store.ensureSettings(req.user.clientId);
        const after = before.listed === wanted ? before : store.setListed(req.user.clientId, wanted, changedByLabel(req));
        if (before.listed !== after.listed) logChange(req, 'ec-qr', req.user.clientId, clientName(req.user.clientId), 'update', 'main.colEcQrListedAuth', before.listed ? 'Aparece' : 'No aparece', after.listed ? 'Aparece' : 'No aparece');
        res.json({ ...qrPayload(req, after), abilities: ab });
    });
    // «Ofrecer Finanzas personales» (Mi cartera de servicios, pieza 2): apagado por omisión. Encendido, las personas ligadas a este negocio pueden usar Finanzas «Solo yo» en Mi cartera (cuando SGN abra el servicio).
    // El negocio NO ve ningún dato de sus finanzas: solo prende o apaga que se las ofrece. Queda en el historial de Código QR.
    app.put('/api/business/ec/qr/finance', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewQr');
        if (!ab) return;
        if (!ab.canToggleFinance) return ecFail(res, 'EC_FORBIDDEN', 403, {}, langOf(req));
        const wanted = (req.body || {}).finance;
        if (typeof wanted !== 'boolean') return ecFail(res, 'EC_FINANCE', 400, {}, langOf(req));
        const before = store.ensureSettings(req.user.clientId);
        const after = before.finance === wanted ? before : store.setFinance(req.user.clientId, wanted, changedByLabel(req));
        if (before.finance !== after.finance) logChange(req, 'ec-qr', req.user.clientId, clientName(req.user.clientId), 'update', 'main.colEcQrFinanceAuth', before.finance ? 'Ofrece' : 'No ofrece', after.finance ? 'Ofrece' : 'No ofrece');
        res.json({ ...qrPayload(req, after), abilities: ab });
    });

    // ---- Agenda de citas ----
    // Alcance de la agenda de esta cuenta: con «ver la agenda de todos» (o la administración del cliente) ve todas las citas; si no, solo las de la persona del equipo ligada a su cuenta (Servicios y equipo); sin ligar, ninguna.
    function scopeOf(req, ab) {
        if (ab.canSeeAll) return { all: true, staffId: null, linked: true };
        const member = store.findStaffByUser(req.user.clientId, req.user.sub);
        return { all: false, staffId: member ? member.id : 0, linked: !!member };
    }
    const inScope = (scope, a) => scope.all || (scope.staffId > 0 && a.staffId === scope.staffId);
    const serviceChoices = (clientId) => store.listServices(clientId, { onlyActive: true }).map((s) => ({ id: s.id, name: s.name, price: s.price, durationMin: s.durationMin }));
    app.get('/api/business/ec/appointments', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        res.set('Cache-Control', 'no-store');
        const clientId = req.user.clientId;
        const scope = scopeOf(req, ab);
        const list = store.listAppointments(clientId, { from: String(req.query.from || ''), to: String(req.query.to || ''), ...(scope.all ? {} : { staffId: scope.staffId }) });
        const tz = store.zoneOf(clientId);
        res.json({
            abilities: ab, scope: scope.all ? 'all' : 'mine', linked: scope.linked, today: ec.utcMsToLocal(tz, Date.now()).date, timeZone: tz, currency: store.currencyOf(clientId), branches: store.listBranches(clientId),
            services: serviceChoices(clientId), appointments: list.map((a) => mapAppt(req, a, ab)),
        });
    });
    // El detalle de una cita para la App del equipo: la cita y sus fotos (solo quien tiene «tomar fotos» ve cuáles son; los demás solo saben cuántas hay).
    app.get('/api/business/ec/appointments/:id', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        const clientId = req.user.clientId;
        const a = store.getAppointment(clientId, req.params.id);
        if (!a || !inScope(scopeOf(req, ab), a)) return ecFail(res, 'EC_NOT_FOUND', 404, {}, langOf(req));
        res.set('Cache-Control', 'no-store');
        res.json({ abilities: ab, appointment: mapAppt(req, a, ab), photos: ab.canPhoto ? store.listPhotos(clientId, a.id) : [], photosLocked: !ab.canPhoto, currency: a.currency, services: serviceChoices(clientId) });
    });
    // Una foto del servicio (o su miniatura con ?thumb=1): solo con sesión, con el acceso «tomar fotos» y de una cita que esta cuenta puede ver. El cliente final nunca entra por aquí.
    app.get('/api/business/ec/appointments/:id/photos/:photoId', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        if (!ab.canPhoto) return res.status(403).end();
        const clientId = req.user.clientId;
        const a = store.getAppointment(clientId, req.params.id);
        if (!a || !inScope(scopeOf(req, ab), a)) return res.status(404).end();
        const photo = store.getPhoto(clientId, a.id, req.params.photoId, { thumb: req.query.thumb === '1' });
        if (!photo) return res.status(404).end();
        res.set({ 'Content-Type': photo.mime, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        res.send(photo.data);
    });
    const TRANSITIONS = {
        confirmed: { from: ['pending'], need: 'canConfirm' },
        cancelled: { from: ['pending', 'confirmed'], need: 'canCancel' },
        done: { from: ['pending', 'confirmed'], need: 'canDone' },
    };
    app.post('/api/business/ec/appointments/:id/status', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        const status = String((req.body || {}).status || '');
        const rule = TRANSITIONS[status];
        if (!rule) return ecFail(res, 'EC_BAD_TRANSITION');
        if (!ab[rule.need]) return ecFail(res, 'EC_FORBIDDEN', 403);
        const cur = store.getAppointment(req.user.clientId, req.params.id);
        if (!cur || !inScope(scopeOf(req, ab), cur)) return ecFail(res, 'EC_NOT_FOUND', 404);
        if (!rule.from.includes(cur.status)) return ecFail(res, 'EC_BAD_TRANSITION', 409);
        if (status === 'done' && ec.msFromIso(cur.startsAt) > Date.now()) return ecFail(res, 'EC_BAD_TRANSITION', 409);
        const out = store.setAppointmentStatus(req.user.clientId, cur.id, status, changedByLabel(req), 'business');
        logChange(req, 'ec-citas', out.appointment.id, `${out.appointment.customerName || '—'} · ${out.appointment.date} ${out.appointment.time}`, 'update', 'main.colEcCitaEstatus', STATUS_ES[out.before.status], STATUS_ES[out.appointment.status]);
        res.json({ appointment: mapAppt(req, out.appointment, ab) });
    });

    // ---- Atender la cita (App del equipo; Daniel, 2026-12-11) ----
    // Cada acción lleva: «actionId» (la clave que el celular le puso: reintentar con la misma NO duplica nada), «at» (la hora real en que la persona la hizo, por si estaba sin internet) y «lang» (es/en, para los mensajes).
    // Si la cita ya cambió (la canceló el cliente, otra persona la tomó, ya avanzó) se contesta 409 y lo que se capturó NO se pierde: queda en el historial como «sin efecto: la cita ya había cambiado».
    // Quién puede qué se revisa AQUÍ, en cada acción: confirmar o rechazar (canConfirm), fotos (canPhoto), cobrar (canCharge), y recorte de la agenda por persona (scopeOf). El cliente final no usa estas rutas (no tiene sesión del sistema).
    const METHOD_ES = { cash: 'Efectivo', terminal: 'Terminal del negocio', transfer: 'Transferencia' };
    const KIND_ES = { before: 'antes', after: 'después' };
    const money = (amount, currency) => `${Number(amount || 0).toFixed(2)} ${currency || ''}`.trim();
    const apptLabel = (a) => `${a.customerName || '—'} · ${a.date} ${a.time}`;
    const offlineMark = (iso, nowMs) => (Math.abs(Date.parse(iso) - nowMs) > 120000 ? ' (hecho sin conexión)' : '');
    // Una acción que ya no vale porque la cita cambió: se anota en el historial con lo capturado y se contesta 409
    function changed(c, what, captured, current) {
        const now = current || store.getAppointment(c.clientId, c.appt.id) || c.appt;
        try { logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaSinEfecto', '', `${what}${captured ? ` · ${captured}` : ''} · la cita estaba: ${STATUS_ES[now.status] || now.status}`); } catch { /* el historial no debe frenar la respuesta */ }
        return { error: 'EC_CHANGED', status: 409, extra: { status: now.status } };
    }
    const ATTEND = {
        confirm: { need: 'canConfirm', run: (c) => {
            const out = store.transition(c.clientId, c.appt.id, ['pending'], 'confirmed', c.by, '');
            if (out.error === 'CHANGED') return changed(c, 'Confirmar cita', '', out.appointment);
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaEstatus', STATUS_ES[out.before.status], STATUS_ES.confirmed);
            return { appointment: out.appointment, result: {} };
        } },
        reject: { need: 'canConfirm', run: (c) => {
            const out = store.transition(c.clientId, c.appt.id, ['pending'], 'cancelled', c.by, 'business');
            if (out.error === 'CHANGED') return changed(c, 'Rechazar cita', '', out.appointment);
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaEstatus', STATUS_ES[out.before.status], `${STATUS_ES.cancelled} (rechazada)`);
            return { appointment: out.appointment, result: {} };
        } },
        arrive: { need: null, run: (c) => {
            const at = ec.actionTime(c.body.at, c.nowMs);
            const out = store.markArrived(c.clientId, c.appt.id, { at, by: c.by, userId: c.userId });
            if (out.error === 'CHANGED') {
                const cur = out.appointment;
                if (cur.status === 'confirmed' && cur.arrivedAt && cur.arrivedByUserId === c.userId) return { appointment: cur, result: {} }; // la misma persona ya la había marcado: no hay nada que cambiar
                return changed(c, 'Marcar llegada', ec.isValidDate(at.slice(0, 10)) ? `hora ${ec.utcMsToLocal(store.zoneOf(c.clientId), Date.parse(at)).time}` : '', cur);
            }
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaLlegada', '', `${out.appointment.arrivedTime}${offlineMark(at, c.nowMs)}`);
            return { appointment: out.appointment, result: {} };
        } },
        photo: { need: 'canPhoto', run: (c) => {
            const kind = String(c.body.kind || '');
            if (!ec.PHOTO_KINDS.includes(kind)) return { error: 'EC_PHOTO_KIND', status: 400, noRecord: true };
            const image = ec.parseImage(c.body.photo, ec.PHOTO_MAX_BYTES);
            if (!image) return { error: 'EC_PHOTO', status: 400, noRecord: true };
            const thumb = c.body.thumb ? ec.parseImage(c.body.thumb, ec.THUMB_MAX_BYTES) : null; // una miniatura que no sirve se ignora (no se rechaza la foto)
            const at = ec.actionTime(c.body.at, c.nowMs);
            const out = store.addPhoto(c.clientId, c.appt.id, { kind, image, thumb, at, by: c.by });
            if (out.error === 'CHANGED') return changed(c, `Subir foto de ${KIND_ES[kind]}`, '', out.appointment);
            if (out.error === 'TOO_MANY') { try { logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaSinEfecto', '', `Subir foto de ${KIND_ES[kind]} · la cita ya tiene el máximo de fotos`); } catch { /* igual */ } return { error: 'EC_TOO_MANY_PHOTOS', status: 409 }; }
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaFotos', '', `Foto de ${KIND_ES[kind]} (solo del negocio)${offlineMark(at, c.nowMs)}`);
            return { appointment: out.appointment, result: { photoId: out.photo.id }, extra: { photo: out.photo } };
        } },
        'photo-remove': { need: 'canPhoto', run: (c) => {
            const out = store.removePhoto(c.clientId, c.appt.id, c.photoId);
            if (out.error) return { error: 'EC_NOT_FOUND', status: 404 };
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaFotos', `Foto de ${KIND_ES[out.photo.kind]}`, 'Quitada');
            return { appointment: out.appointment, result: {} };
        } },
        share: { need: 'canPhoto', run: (c) => {
            const show = c.body.show === true || c.body.show === 'true';
            const ids = Array.isArray(c.body.photoIds) ? c.body.photoIds.slice(0, ec.MAX_PHOTOS_PER_APPT).map(Number).filter((n) => Number.isInteger(n) && n > 0) : null;
            const out = store.setPhotosShared(c.clientId, c.appt.id, ids, show);
            if (out.error) return { error: 'EC_NOT_FOUND', status: 404 };
            if (out.changed) logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaFotos', show ? 'Solo del negocio' : 'Mostradas al cliente', `${show ? 'Mostradas al cliente' : 'Solo del negocio'}: ${out.changed}`);
            return { appointment: out.appointment, result: { changed: out.changed } };
        } },
        finish: { need: 'canCharge', run: (c) => {
            const note = ec.cleanNote(c.body.note);
            const method = String(c.body.method || '');
            if (!ec.isChargeMethod(method)) return { error: 'EC_METHOD', status: 400, noRecord: true };
            let service = null;
            if (c.body.serviceId !== undefined && c.body.serviceId !== null && c.body.serviceId !== '') { service = store.getService(c.clientId, c.body.serviceId); if (!service) return { error: 'EC_SERVICE', status: 400, noRecord: true }; }
            const finalName = service ? service.name : c.appt.serviceName;
            // Ofertas de mis aliados: si la cita se pidió con una oferta y se atiende el MISMO servicio, el precio sigue siendo el de la oferta (el de la cita); si el equipo cambia de servicio, vale el precio normal del servicio nuevo.
            const keepsOffer = !!(c.appt.offerId && (!service || service.id === c.appt.serviceId));
            const finalPrice = service && !keepsOffer ? service.price : c.appt.price;
            let amount = finalPrice;
            if (c.body.amount !== undefined && c.body.amount !== null && c.body.amount !== '') { amount = ec.cleanPrice(c.body.amount); if (amount === null) return { error: 'EC_AMOUNT', status: 400, noRecord: true }; }
            const at = ec.actionTime(c.body.at, c.nowMs);
            const captured = `${finalName} · ${money(amount, c.appt.currency)} · ${METHOD_ES[method]}${note ? ` · nota: ${note}` : ''}`;
            const out = store.finishAppointment(c.clientId, c.appt.id, { at, by: c.by, note, serviceId: service ? service.id : c.appt.serviceId, serviceName: finalName, finalPrice, amount, method });
            if (out.error === 'CHANGED') return changed(c, 'Terminar y cobrar', captured, out.appointment);
            const shared = c.body.sharePhotos === true ? store.setPhotosShared(c.clientId, c.appt.id, null, true).changed : 0;
            const done = store.getAppointment(c.clientId, c.appt.id);
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaEstatus', STATUS_ES[out.before.status], `${STATUS_ES.done}${offlineMark(at, c.nowMs)}`);
            logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaCobro', '', `${money(amount, c.appt.currency)} · ${METHOD_ES[method]}`);
            if (note) logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaNota', '', note);
            if (finalName !== c.appt.serviceName) logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaServicioFinal', c.appt.serviceName, finalName);
            if (shared) logChange(c.req, 'ec-citas', c.appt.id, apptLabel(c.appt), 'update', 'main.colEcCitaFotos', 'Solo del negocio', `Mostradas al cliente: ${shared}`);
            // La visita (lealtad / historial del cliente) es esta misma cita ya realizada: lleva la nota y cuántas fotos se le muestran
            return { appointment: done, result: {}, extra: { visit: { appointmentId: done.id, note: done.serviceNote, photos: done.photoCount, photosShared: done.photosShared } } };
        } },
    };
    function attendRoute(action) {
        return (req, res) => {
            const lang = langOf(req);
            const fail = (code, status, extra) => ecFail(res, code, status, extra || {}, lang);
            const ab = gate(req, res, 'canViewCitas');
            if (!ab) return;
            const spec = ATTEND[action];
            if (spec.need && !ab[spec.need]) return fail('EC_FORBIDDEN', 403);
            const clientId = req.user.clientId; const userId = req.user.sub;
            const body = req.body && typeof req.body === 'object' ? req.body : {};
            const actionId = ec.cleanActionId(body.actionId);
            if (!actionId) return fail('EC_ACTION_ID', 400);
            const appt = store.getAppointment(clientId, req.params.id);
            if (!appt || !inScope(scopeOf(req, ab), appt)) return fail('EC_NOT_FOUND', 404);
            // reintento con la misma clave: la misma respuesta de la primera vez, sin hacer nada otra vez
            const prior = store.getAction(clientId, actionId);
            if (prior) {
                if (prior.action !== action || prior.appointment_id !== appt.id || prior.user_id !== userId) return fail('EC_ACTION_ID', 409);
                let saved = {}; try { saved = prior.result ? JSON.parse(prior.result) : {}; } catch { saved = {}; }
                if (prior.status >= 400) return fail(saved.code || 'EC_CHANGED', prior.status, { replayed: true });
                return res.json({ ...saved, appointment: mapAppt(req, appt, ab), replayed: true });
            }
            const nowMs = Date.now();
            const out = spec.run({ req, ab, appt, body, clientId, userId, nowMs, by: changedByLabel(req), photoId: req.params.photoId });
            if (out.error) {
                if (!out.noRecord) store.recordAction(clientId, actionId, appt.id, action, userId, out.status, { code: out.error });
                return fail(out.error, out.status, out.extra);
            }
            store.recordAction(clientId, actionId, appt.id, action, userId, 200, out.result);
            res.json({ ...(out.extra || {}), ...(out.result || {}), appointment: mapAppt(req, out.appointment, ab) });
        };
    }
    app.post('/api/business/ec/appointments/:id/confirm', requireAuth, attendRoute('confirm'));
    app.post('/api/business/ec/appointments/:id/reject', requireAuth, attendRoute('reject'));
    app.post('/api/business/ec/appointments/:id/arrive', requireAuth, attendRoute('arrive'));
    app.post('/api/business/ec/appointments/:id/photos', requireAuth, attendRoute('photo'));
    app.post('/api/business/ec/appointments/:id/photos/:photoId/remove', requireAuth, attendRoute('photo-remove'));
    app.post('/api/business/ec/appointments/:id/photos/share', requireAuth, attendRoute('share'));
    app.post('/api/business/ec/appointments/:id/finish', requireAuth, attendRoute('finish'));
    // Corregir lo anotado de una cita ya realizada (nota, servicio, forma y monto del cobro): quien registra cobros y la administración del cliente; queda en el historial.
    app.patch('/api/business/ec/appointments/:id/record', requireAuth, (req, res) => {
        const lang = langOf(req);
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        if (!ab.canCharge) return ecFail(res, 'EC_FORBIDDEN', 403, {}, lang);
        const clientId = req.user.clientId;
        const cur = store.getAppointment(clientId, req.params.id);
        if (!cur || !inScope(scopeOf(req, ab), cur)) return ecFail(res, 'EC_NOT_FOUND', 404, {}, lang);
        if (cur.status !== 'done') return ecFail(res, 'EC_BAD_TRANSITION', 409, {}, lang);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const patch = {};
        if (b.note !== undefined) patch.note = ec.cleanNote(b.note);
        if (b.method !== undefined) { if (!ec.isChargeMethod(String(b.method))) return ecFail(res, 'EC_METHOD', 400, {}, lang); patch.method = String(b.method); }
        if (b.amount !== undefined) { const n = ec.cleanPrice(b.amount); if (n === null) return ecFail(res, 'EC_AMOUNT', 400, {}, lang); patch.amount = n; }
        if (b.serviceId !== undefined && b.serviceId !== null && b.serviceId !== '') {
            const svc = store.getService(clientId, b.serviceId);
            if (!svc) return ecFail(res, 'EC_SERVICE', 400, {}, lang);
            patch.serviceId = svc.id; patch.serviceName = svc.name; patch.finalPrice = cur.offerId && svc.id === cur.serviceId ? cur.price : svc.price; // con oferta y el mismo servicio agendado: el precio de la oferta
        }
        if (!Object.keys(patch).length) return ecFail(res, 'EC_NOTHING', 400, {}, lang);
        const out = store.correctRecord(clientId, cur.id, patch, changedByLabel(req));
        if (out.error) return ecFail(res, 'EC_BAD_TRANSITION', 409, {}, lang);
        const a = out.before; const z = out.appointment;
        if (a.serviceNote !== z.serviceNote) logChange(req, 'ec-citas', z.id, apptLabel(z), 'update', 'main.colEcCitaNota', a.serviceNote, z.serviceNote);
        if (a.chargeAmount !== z.chargeAmount || a.chargeMethod !== z.chargeMethod) logChange(req, 'ec-citas', z.id, apptLabel(z), 'update', 'main.colEcCitaCobro', `${money(a.chargeAmount, a.currency)} · ${METHOD_ES[a.chargeMethod] || '—'}`, `${money(z.chargeAmount, z.currency)} · ${METHOD_ES[z.chargeMethod] || '—'}`);
        if (a.finalServiceName !== z.finalServiceName) logChange(req, 'ec-citas', z.id, apptLabel(z), 'update', 'main.colEcCitaServicioFinal', a.finalServiceName, z.finalServiceName);
        res.json({ appointment: mapAppt(req, z, ab) });
    });

    // =====================================================================================================================================================
    // PÚBLICO
    // =====================================================================================================================================================
    const pageLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const SECURITY = { 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
    const notFoundPage = (res) => res.status(404).set({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }).send('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>404</title></head><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#555"><p>404</p></body></html>');
    const notFoundApi = (res) => res.status(404).set(SECURITY).json({ code: 'NOT_FOUND' });

    const HEX = /^#[0-9a-f]{6}$/i;
    const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
    const DEFAULT_PRIMARY = '#1F6F78';
    // El negocio detrás de un token (null si no existe, no tiene el departamento o está inactivo): TODOS los casos dan el mismo 404.
    function viewOf(token) {
        const settings = store.getSettingsByToken(token);
        if (!settings) return null;
        const client = getClientById(settings.clientId);
        if (!client || client.status === 'inactivo' || !contracted(settings.clientId)) return null;
        const brand = getClientBranding(settings.clientId) || {};
        const primary = HEX.test(brand.primaryColor || '') ? brand.primaryColor.toLowerCase() : DEFAULT_PRIMARY;
        const login = getClientLogin(settings.clientId);
        const shortName = (login && login.live && login.live.identity && login.live.identity.shortName) || brand.companyNickname || brand.companyAbbreviation || Array.from(client.company_name).slice(0, 12).join('');
        const logo = brand.logoDataUrl || brand.logoInstitutionalDataUrl || brand.logoDarkDataUrl || '';
        const version = crypto.createHash('md5').update(`${client.company_name}|${primary}|${shortName}|${logo.length}|${login ? login.iconVersion : ''}`).digest('hex').slice(0, 8);
        return {
            settings, clientId: settings.clientId, name: client.company_name, shortName, primary, ink: luma(primary) > 0.6 ? '#1b1b1b' : '#ffffff', hasLogo: !!logo, logo, version,
            secondary: HEX.test(brand.secondaryColor || '') ? brand.secondaryColor.toLowerCase() : '',
        };
    }
    const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const assetVersion = (file) => { try { return Math.floor(fs.statSync(path.join(PUBLIC_DIR, file)).mtimeMs).toString(36); } catch { return '0'; } };
    function pageHtml(view) {
        const giro = ec.giroOf(view.settings.giro);
        const config = { token: view.settings.token, name: view.name, shortName: view.shortName, primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '', giro: giro.id, vocab: giro.vocab };
        const json = JSON.stringify(config).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        const base = `/n/${view.settings.token}`;
        return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer">
<title>${esc(view.name)}</title><meta name="theme-color" content="${view.primary}">
<link rel="manifest" href="${base}/manifest.webmanifest?v=${view.version}"><link rel="icon" href="${base}/icon-192.png?v=${view.version}"><link rel="apple-touch-icon" href="${base}/icon-192.png?v=${view.version}">
<meta name="apple-mobile-web-app-title" content="${esc(view.shortName)}"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<style>:root{--ec-primary:${view.primary};--ec-ink:${view.ink}}</style><link rel="stylesheet" href="/ec-app.css?v=${assetVersion('ec-app.css')}"></head>
<body><div id="ec-root" aria-live="polite"></div><noscript><p style="padding:2rem;font-family:system-ui,sans-serif">Necesitas activar JavaScript / Please enable JavaScript.</p></noscript>
<script type="application/json" id="ec-config">${json}</script><script src="/ec-app.js?v=${assetVersion('ec-app.js')}"></script></body></html>`;
    }
    app.get('/n/:token', pageLimiter, (req, res) => {
        const view = viewOf(req.params.token);
        if (!view) return notFoundPage(res);
        res.set({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }).send(pageHtml(view));
    });
    app.get('/n/:token/manifest.webmanifest', pageLimiter, (req, res) => {
        const view = viewOf(req.params.token);
        if (!view) return res.status(404).set(SECURITY).end();
        const base = `/n/${view.settings.token}/`;
        res.set({ ...SECURITY, 'Cache-Control': 'no-cache', 'Content-Type': 'application/manifest+json; charset=utf-8' });
        res.send(JSON.stringify({
            id: base, name: view.name, short_name: view.shortName || Array.from(view.name).slice(0, 12).join(''), description: view.name, start_url: base, scope: base, display: 'standalone',
            background_color: '#ffffff', theme_color: view.primary, lang: 'es',
            icons: [
                { src: `${base}icon-192.png?v=${view.version}`, sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: `${base}icon-512.png?v=${view.version}`, sizes: '512x512', type: 'image/png', purpose: 'any' },
            ],
        }));
    });
    // Imagen de la marca (data URL → bytes). Un SVG sirve como imagen de la página, pero abierto solo no puede ejecutar nada (sandbox y sin sniffing).
    const parseDataUrl = (data) => {
        const m = String(data || '').match(/^data:(image\/(?:png|jpe?g|webp|gif|svg\+xml))((?:;[A-Za-z0-9=._-]+)*),(.+)$/);
        if (!m) return null;
        try { return { mime: m[1], body: /;base64$/i.test(m[2]) ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3])) }; } catch { return null; }
    };
    app.get('/n/:token/logo', pageLimiter, (req, res) => {
        const view = viewOf(req.params.token);
        const img = view && view.hasLogo ? parseDataUrl(view.logo) : null;
        if (!img) return res.status(404).set(SECURITY).end();
        res.set({ ...SECURITY, 'Cache-Control': 'public, max-age=300', 'Content-Type': img.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }).send(img.body);
    });
    // El ícono con que se instala: el publicado en «Mi App» si lo hay; si no, su logo sobre un cuadro blanco redondeado; si no hay logo, el de SGN. Nunca una imagen rota.
    const iconCache = new Map();
    async function iconPng(view, size) {
        const published = getClientLoginIconPng(view.clientId, size);
        if (published) return published;
        const key = `${view.clientId}|${view.version}|${size}`;
        if (iconCache.has(key)) return iconCache.get(key);
        let out = null;
        const img = view.hasLogo ? parseDataUrl(view.logo) : null;
        if (img) {
            try {
                const sharp = require('sharp');
                const inner = Math.round(size * 0.64);
                const logo = await sharp(img.body, { density: 300 }).resize(inner, inner, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer();
                const radius = Math.round(size * 0.22);
                const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`);
                out = await sharp({ create: { width: size, height: size, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } })
                    .composite([{ input: logo, gravity: 'centre' }, { input: mask, blend: 'dest-in' }]).png().toBuffer();
            } catch { out = null; }
        }
        if (iconCache.size > 200) iconCache.clear();
        iconCache.set(key, out);
        return out;
    }
    app.get('/n/:token/icon-:size(192|512).png', pageLimiter, async (req, res) => {
        const view = viewOf(req.params.token);
        if (!view) return res.status(404).set(SECURITY).end();
        const png = await iconPng(view, Number(req.params.size));
        res.set({ ...SECURITY, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
        if (!png) return res.sendFile(path.join(PUBLIC_DIR, 'icons', 'icon-512.png'));
        res.type('image/png').send(png);
    });

    // ---- API pública ----
    // Pone req.ec = { view, clientId }; 404 igual para todo lo que no existe.
    const withBusiness = (req, res, next) => {
        const view = viewOf(req.params.token);
        if (!view) return notFoundApi(res);
        req.ec = { view, clientId: view.clientId };
        res.set(SECURITY);
        next();
    };
    const bearer = (req) => { const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : ''; };
    const withCustomer = (req, res, next) => {
        const token = bearer(req);
        const customer = token ? store.getSessionCustomer(req.ec.clientId, token) : null;
        if (!customer) return res.status(401).json({ code: 'UNAUTHENTICATED' });
        req.ec.customer = customer; req.ec.sessionToken = token;
        next();
    };
    // «Voy en camino»: se puede avisar de una cita confirmada que todavía no tiene llegada, de 3 horas antes a 2 horas después de que termina
    const canAnnounce = (a, nowMs) => a.status === 'confirmed' && !a.arrivedAt && !a.onMyWayAt && nowMs >= ec.msFromIso(a.startsAt) - ec.ON_MY_WAY_BEFORE_MS && nowMs <= ec.msFromIso(a.endsAt) + ec.ON_MY_WAY_AFTER_MS;
    // Lo que el cliente ve de su cita: si ya lo recibieron (la hora la marcó el trabajador), su aviso, y —de una cita ya realizada— la nota, lo cobrado y SOLO las fotos que el trabajador le mostró. Nunca quién atendió ni lo interno.
    const publicAppt = (a, nowMs, photos) => ({
        id: a.id, status: a.status, date: a.date, time: a.time, endTime: a.endTime, serviceName: a.serviceName, price: a.price, currency: a.currency, durationMin: a.durationMin, staffName: a.staffName, siteName: a.siteName,
        ...(a.offerId ? { offer: { title: a.offerTitle, listPrice: a.listPrice } } : {}), // Ofertas de mis aliados: con cuál oferta se pidió y el precio normal de ese día (`price` YA es el de la oferta)
        cancellable: ec.ACTIVE_STATUSES.includes(a.status) && ec.msFromIso(a.startsAt) > nowMs && !a.arrivedAt,
        arrived: !!a.arrivedAt && a.status === 'confirmed', arrivedTime: a.status === 'confirmed' ? a.arrivedTime : '', onMyWay: !!a.onMyWayAt && a.status === 'confirmed' && !a.arrivedAt, canOnMyWay: canAnnounce(a, nowMs),
        ...(a.status === 'done' ? { visit: { serviceName: a.finalServiceName || a.serviceName, note: a.serviceNote, amount: a.chargeAmount, photos: photos || [] } } : {}),
    });
    const meBody = (req) => {
        const nowMs = Date.now();
        const { upcoming, past } = store.listCustomerAppointments(req.ec.clientId, req.ec.customer.id, nowMs);
        const shared = (a) => (a.status === 'done' && a.photosShared > 0 ? store.listPhotos(req.ec.clientId, a.id, { onlyShared: true }).map((p) => ({ id: p.id, kind: p.kind })) : []);
        return {
            customer: { name: req.ec.customer.name, phone: ec.showPhone(req.ec.customer.phone), visits: past.filter((a) => a.status === 'done').length },
            // Cobro, pieza 3: su suscripción. Sin precio definido (state 'off') la app funciona como siempre. Nunca lleva quién cobra ni el porcentaje de SGN.
            membership: membership.membershipOf(req.ec.clientId, req.ec.customer.id),
            upcoming: upcoming.map((a) => publicAppt(a, nowMs)), past: past.map((a) => publicAppt(a, nowMs, shared(a))),
        };
    };

    app.get('/api/public/ec/:token/info', pageLimiter, withBusiness, (req, res) => {
        const { view, clientId } = req.ec;
        const giro = ec.giroOf(view.settings.giro);
        const tz = store.zoneOf(clientId); const nowMs = Date.now();
        const branches = store.listBranches(clientId);
        res.json({
            business: { name: view.name, shortName: view.shortName }, giro: giro.id, vocab: giro.vocab, timeZone: tz, currency: store.currencyOf(clientId), branches: branches.length >= 2 ? branches : [], schedule: view.settings.schedule, slotMinutes: ec.SLOT_MINUTES, bookingDays: ec.BOOKING_DAYS_AHEAD,
            today: ec.utcMsToLocal(tz, nowMs).date, dates: ec.bookableDates(tz, view.settings.schedule, nowMs),
            services: store.listServices(clientId, { onlyActive: true }).map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price })),
            staff: store.listStaff(clientId, { onlyActive: true }).map((s) => ({ id: s.id, name: s.name })),
        });
    });
    // El PIN con el que se compara cuando el celular no existe: así tardar lo mismo no delata qué celulares tienen cuenta.
    let dummyHash = null;
    const getDummyHash = async () => { if (!dummyHash) dummyHash = await hashPassword(crypto.randomBytes(8).toString('hex')); return dummyHash; };
    const newSession = (clientId, customer) => ({ token: store.createSession(clientId, customer.id), customer: { name: customer.name, phone: ec.showPhone(customer.phone) } });

    app.post('/api/public/ec/:token/register', authLimiter, withBusiness, async (req, res) => {
        const body = req.body || {};
        const name = ec.cleanName(body.name); const phone = ec.cleanPhone(body.phone); const pin = String(body.pin == null ? '' : body.pin);
        if (!name) return res.status(400).json({ code: 'NAME' });
        if (!ec.validPhone(phone)) return res.status(400).json({ code: 'PHONE' });
        if (!ec.validPin(pin)) return res.status(400).json({ code: 'PIN' });
        if (store.findCustomerByPhone(req.ec.clientId, phone)) return res.status(409).json({ code: 'PHONE_TAKEN' });
        const made = store.createCustomer(req.ec.clientId, { name, phone, pinHash: await hashPassword(pin) });
        if (made.error) return res.status(409).json({ code: 'PHONE_TAKEN' });
        res.status(201).json(newSession(req.ec.clientId, made.customer));
    });
    app.post('/api/public/ec/:token/login', authLimiter, withBusiness, async (req, res) => {
        const body = req.body || {};
        const phone = ec.cleanPhone(body.phone); const pin = String(body.pin == null ? '' : body.pin);
        if (!ec.validPhone(phone) || !ec.validPin(pin)) return res.status(401).json({ code: 'BAD_CREDENTIALS' });
        const customer = store.findCustomerByPhone(req.ec.clientId, phone);
        if (!customer) { await verifyPassword(pin, await getDummyHash()); return res.status(401).json({ code: 'BAD_CREDENTIALS' }); }
        if (store.isLocked(customer)) return res.status(429).json({ code: 'LOCKED', until: customer.lockedUntil });
        if (!(await verifyPassword(pin, customer.pinHash))) {
            const after = store.registerFailedLogin(customer);
            if (store.isLocked(after)) return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil });
            return res.status(401).json({ code: 'BAD_CREDENTIALS', attemptsLeft: Math.max(0, ec.PIN_MAX_FAILS - after.failedAttempts) });
        }
        store.resetFailedLogin(customer);
        res.json(newSession(req.ec.clientId, customer));
    });
    app.post('/api/public/ec/:token/logout', pageLimiter, withBusiness, (req, res) => { const token = bearer(req); if (token) store.deleteSession(token); res.json({ ok: true }); });
    app.get('/api/public/ec/:token/me', pageLimiter, withBusiness, withCustomer, (req, res) => res.json(meBody(req)));
    // Ofertas de mis aliados: la oferta con la que se abre la agenda (la persona viene de Mi cartera). Solo para quien tiene sesión Y está ligada a una persona de Mi cartera; si ya no vale, contesta con el motivo (la agenda deja pedir al precio normal).
    app.get('/api/public/ec/:token/offer/:id', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const id = /^[1-9]\d{0,11}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
        const out = id && offers ? offers.viewForCustomer(req.ec.clientId, req.ec.customer, id) : { error: 'NOT_FOUND' };
        if (out.error) return res.status(404).json({ code: 'OFFER_NA', reason: out.error });
        const o = out.offer;
        res.json({ offer: { id: o.id, title: o.title, description: o.description, serviceId: o.serviceId, price: o.price, listPrice: o.listPrice, from: o.from, to: o.to, days: o.days, once: o.once, remaining: o.remaining } });
    });
    app.get('/api/public/ec/:token/slots', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const out = store.slotsFor(req.ec.clientId, { serviceId: Number(req.query.serviceId), staffId: Number(req.query.staffId) || 0, date: String(req.query.date || '') });
        if (out.error) return res.status(400).json({ code: out.error });
        res.json({ slots: out.slots.map((s) => s.time), timeZone: out.tz });
    });
    // Cobro, pieza 3: «Pagaré en el negocio» / «Avisar que ya pagué». Solo AVISA al negocio (fase 1: el pago es a mano); quien confirma es el negocio. Sin precio definido no hay nada que avisar.
    app.post('/api/public/ec/:token/membership/request', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const out = membership.requestPayment(req.ec.clientId, req.ec.customer.id);
        if (out.error === 'OFF') return res.status(409).json({ code: 'MEMBERSHIP_OFF' });
        if (out.error) return res.status(409).json({ code: out.error, membership: out.membership });
        res.json({ membership: out.membership });
    });
    app.post('/api/public/ec/:token/appointments', pageLimiter, withBusiness, withCustomer, (req, res) => {
        // Cobro, pieza 3: con la membresía vencida o por confirmar no se piden citas nuevas (las que ya tenía se quedan). Con prueba o suscripción activa, o sin precio definido, todo sigue igual.
        if (!membership.canBook(req.ec.clientId, req.ec.customer.id)) return res.status(403).json({ code: 'MEMBERSHIP', membership: membership.membershipOf(req.ec.clientId, req.ec.customer.id) });
        const b = req.body || {};
        // sucursal: sin ella (vacía o 0) = no escogió; lo que no sea un entero positivo (número o su texto de dígitos) se manda como -1 y el almacén lo rechaza igual que a una sucursal que no existe
        const rawSite = b.siteId;
        const askedSite = rawSite !== undefined && rawSite !== null && rawSite !== '' && rawSite !== 0 && rawSite !== '0';
        const siteId = askedSite ? ((typeof rawSite === 'number' || typeof rawSite === 'string') && /^[1-9]\d{0,9}$/.test(String(rawSite)) ? Number(rawSite) : -1) : 0;
        // Ofertas de mis aliados: «offerId» (opcional, un entero positivo) pide la cita con el precio de una oferta; el servidor la vuelve a revisar al guardar y, si ya no vale, contesta 409 OFFER_NA con el motivo y NO crea la cita
        const rawOffer = b.offerId;
        const offerId = rawOffer === undefined || rawOffer === null || rawOffer === '' || rawOffer === 0 ? 0 : ((typeof rawOffer === 'number' || typeof rawOffer === 'string') && /^[1-9]\d{0,11}$/.test(String(rawOffer)) ? Number(rawOffer) : -1);
        if (offerId < 0) return res.status(400).json({ code: 'OFFER_BAD' });
        const out = store.book(req.ec.clientId, req.ec.customer, { serviceId: Number(b.serviceId), staffId: Number(b.staffId) || 0, siteId, date: String(b.date || ''), time: String(b.time || ''), offerId });
        if (out.error === 'OFFER_NA') return res.status(409).json({ code: 'OFFER_NA', reason: out.reason });
        if (out.error) return res.status(out.error === 'SLOT_TAKEN' || out.error === 'LIMIT' || out.error === 'CUSTOMER_BUSY' ? 409 : 400).json({ code: out.error });
        res.status(201).json({ appointment: publicAppt(out.appointment, Date.now()) });
    });
    app.post('/api/public/ec/:token/appointments/:id/cancel', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const a = store.getAppointment(req.ec.clientId, req.params.id);
        // una cita ajena se contesta como una que no existe
        if (!a || a.customerId !== req.ec.customer.id) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!ec.ACTIVE_STATUSES.includes(a.status) || ec.msFromIso(a.startsAt) <= Date.now() || a.arrivedAt) return res.status(409).json({ code: 'NOT_CANCELLABLE' });
        const out = store.setAppointmentStatus(req.ec.clientId, a.id, 'cancelled', req.ec.customer.name, 'customer');
        // el cambio también queda en el historial del negocio (quién la canceló: la persona misma)
        try { logTableChange({ clientId: req.ec.clientId, tableKey: 'ec-citas', recordId: a.id, recordLabel: `${a.customerName || '—'} · ${a.date} ${a.time}`, action: 'update', fieldKey: 'main.colEcCitaEstatus', oldValue: STATUS_ES[a.status], newValue: STATUS_ES.cancelled, changedBy: `${req.ec.customer.name} (app del cliente)` }); } catch { /* el historial no debe frenar la cancelación */ }
        res.json({ appointment: publicAppt(out.appointment, Date.now()) });
    });
    // «Voy en camino»: el cliente avisa que sale hacia el negocio. Se guarda la hora del SERVIDOR (el reloj del cliente no cuenta) y es independiente de la llegada, que marca el trabajador.
    app.post('/api/public/ec/:token/appointments/:id/on-my-way', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const a = store.getAppointment(req.ec.clientId, req.params.id);
        if (!a || a.customerId !== req.ec.customer.id) return res.status(404).json({ code: 'NOT_FOUND' });
        const nowMs = Date.now();
        if (a.status === 'confirmed' && a.onMyWayAt && !a.arrivedAt) return res.json({ appointment: publicAppt(a, nowMs) }); // ya había avisado: no se repite
        if (!canAnnounce(a, nowMs)) return res.status(409).json({ code: 'NOT_ON_MY_WAY' });
        const out = store.markOnMyWay(req.ec.clientId, a.id, req.ec.customer.id, ec.isoFromMs(nowMs));
        if (out.error) return res.status(409).json({ code: 'NOT_ON_MY_WAY' });
        try { logTableChange({ clientId: req.ec.clientId, tableKey: 'ec-citas', recordId: a.id, recordLabel: `${a.customerName || '—'} · ${a.date} ${a.time}`, action: 'update', fieldKey: 'main.colEcCitaEnCamino', oldValue: '', newValue: out.appointment.onMyWayTime, changedBy: `${req.ec.customer.name} (app del cliente)` }); } catch { /* el historial no debe frenar el aviso */ }
        res.json({ appointment: publicAppt(out.appointment, nowMs) });
    });
    // Una foto del servicio de ESTA persona, solo si el trabajador se la mostró (si no, es como si no existiera). Se baja con su sesión (Authorization), no por una dirección suelta.
    app.get('/api/public/ec/:token/appointments/:id/photos/:photoId', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const a = store.getAppointment(req.ec.clientId, req.params.id);
        if (!a || a.customerId !== req.ec.customer.id) return res.status(404).end();
        const photo = store.getPhoto(req.ec.clientId, a.id, req.params.photoId, { thumb: req.query.thumb === '1', onlyShared: true });
        if (!photo) return res.status(404).end();
        res.set({ 'Content-Type': photo.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        res.send(photo.data);
    });
    app.delete('/api/public/ec/:token/me', authLimiter, withBusiness, withCustomer, async (req, res) => {
        const pin = String((req.body || {}).pin == null ? '' : (req.body || {}).pin);
        if (!ec.validPin(pin)) return res.status(400).json({ code: 'PIN' });
        const customer = req.ec.customer;
        if (store.isLocked(customer)) return res.status(429).json({ code: 'LOCKED', until: customer.lockedUntil });
        if (!(await verifyPassword(pin, customer.pinHash))) {
            const after = store.registerFailedLogin(customer);
            if (store.isLocked(after)) return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil });
            return res.status(401).json({ code: 'BAD_CREDENTIALS' });
        }
        const nowMs = Date.now();
        const toCancel = store.listCustomerAppointments(req.ec.clientId, customer.id, nowMs).upcoming.filter((a) => ec.ACTIVE_STATUSES.includes(a.status) && ec.msFromIso(a.startsAt) > nowMs);
        store.deleteCustomer(req.ec.clientId, customer.id);
        // las citas que quedaron canceladas por esto se anotan en el historial del negocio, sin el nombre de la persona
        toCancel.forEach((a) => { try { logTableChange({ clientId: req.ec.clientId, tableKey: 'ec-citas', recordId: a.id, recordLabel: '(cuenta borrada)', action: 'update', fieldKey: 'main.colEcCitaEstatus', oldValue: STATUS_ES[a.status], newValue: STATUS_ES.cancelled, changedBy: '(cuenta borrada) (app del cliente)' }); } catch { /* el historial no debe frenar el borrado */ } });
        res.json({ ok: true });
    });
    // Un error en las rutas públicas nunca enseña detalles
    app.use('/api/public/ec', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        res.status(err && err.status === 400 ? 400 : 500).json({ code: 'ERROR' });
    });

    const timer = setInterval(() => { try { store.purgeExpiredSessions(); } catch { /* se reintenta en una hora */ } }, 3600 * 1000);
    if (timer.unref) timer.unref();
    // Lo que usa «Mi cartera» (endPersonsRoutes.js) para saber si un negocio está disponible y cómo se ve: el mismo criterio que la página /n/<clave>
    return { viewOf, viewOfClient: (clientId) => { const settings = store.getSettings(clientId); return settings ? viewOf(settings.token) : null; }, contracted };
};
