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
};
const ecFail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || code, ...extra });

const STATUS_ES = { pending: 'Por confirmar', confirmed: 'Confirmada', cancelled: 'Cancelada', done: 'Realizada' };
const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const scheduleText = (schedule) => schedule.map((d, i) => `${WEEKDAYS_ES[i]} ${d ? `${d.open}–${d.close}` : 'cerrado'}`).join(' · ');

module.exports = function registerEndCustomersRoutes(app, deps) {
    const {
        requireAuth, rateLimit, endCustomers: store, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getColumnGrantLevel, getClientModuleKeys, getClientById, getClientBranding,
        getClientLogin, getClientLoginIconPng, logTableChange, getSystemColumnsForRecord, changedByLabel, layoutQrRows, hashPassword, verifyPassword, PUBLIC_DIR, fs, path,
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
        return {
            contracted: true,
            canViewCitas: view(LEAF.citas), canViewServicios: view(LEAF.servicios), canViewQr: view(LEAF.qr),
            canConfirm: btn('ec-citas', 'colEcCitaConfirmAuth'), canCancel: btn('ec-citas', 'colEcCitaCancelAuth'), canDone: btn('ec-citas', 'colEcCitaDoneAuth'),
            canCreateService: btn('ec-servicios', 'colEcSvCreateAuth'), canDeleteService: btn('ec-servicios', 'colEcSvDeleteAuth'),
            canCreateStaff: btn('ec-equipo', 'colEcEqCreateAuth'), canDeleteStaff: btn('ec-equipo', 'colEcEqDeleteAuth'),
            canSaveSchedule: btn('ec-horario', 'colEcHorarioAuth'),
            canCopyQr: btn('ec-qr', 'colEcQrCopyAuth'), canDownloadQr: btn('ec-qr', 'colEcQrDownloadAuth'), canChangeQr: btn('ec-qr', 'colEcQrChangeAuth'),
            canEditServiceName: edit('ec-servicios', 'colEcSvNombre'), canEditServiceDuration: edit('ec-servicios', 'colEcSvDuracion'), canEditServicePrice: edit('ec-servicios', 'colEcSvPrecio'), canEditServiceStatus: edit('ec-servicios', 'colEcSvEstatus'),
            canEditStaffName: edit('ec-equipo', 'colEcEqNombre'), canEditStaffStatus: edit('ec-equipo', 'colEcEqEstatus'),
        };
    }
    // null si ya se contestó el error
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || (need && !ab[need])) { ecFail(res, 'EC_FORBIDDEN', 403); return null; }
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
    const mapStaff = (req, s) => ({ id: s.id, name: s.name, active: s.active, createdBy: s.createdBy, ...ci(req, 'servicios', s.createdAt) });
    const rawCreated = (a) => a.createdAt;
    const mapAppt = (req, a) => ({
        id: a.id, status: a.status, date: a.date, time: a.time, endTime: a.endTime, serviceName: a.serviceName, price: a.price, currency: a.currency, durationMin: a.durationMin, staffName: a.staffName,
        siteId: a.siteId, siteName: a.siteName, customerName: a.customerName, customerPhone: a.customerPhone ? ec.showPhone(a.customerPhone) : '', startsAt: a.startsAt, cancelledBy: a.cancelledBy, updatedBy: a.updatedBy,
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
        if (!Object.keys(patch).length) return ecFail(res, 'EC_NOTHING');
        const out = store.updateStaff(req.user.clientId, req.params.id, patch, changedByLabel(req));
        if (out.error) return ecFail(res, `EC_${out.error}`, 404);
        if (patch.name !== undefined && out.before.name !== out.member.name) logChange(req, 'ec-equipo', out.member.id, out.member.name, 'update', 'main.colEcEqNombre', out.before.name, out.member.name);
        if (patch.active !== undefined && out.before.active !== out.member.active) logChange(req, 'ec-equipo', out.member.id, out.member.name, 'update', 'main.colEcEqEstatus', yesNo(out.before.active), yesNo(out.member.active));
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
            clientId: req.user.clientId, url, qrRows: layoutQrRows(url), tokenChangedAt: settings.tokenChangedAt, tokenChangedBy: settings.tokenChangedBy, businessName: clientName(req.user.clientId), counts: store.counts(req.user.clientId),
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

    // ---- Agenda de citas ----
    app.get('/api/business/ec/appointments', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canViewCitas');
        if (!ab) return;
        res.set('Cache-Control', 'no-store');
        const list = store.listAppointments(req.user.clientId, { from: String(req.query.from || ''), to: String(req.query.to || '') });
        res.json({ abilities: ab, timeZone: store.zoneOf(req.user.clientId), currency: store.currencyOf(req.user.clientId), branches: store.listBranches(req.user.clientId), appointments: list.map((a) => mapAppt(req, a)) });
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
        if (!cur) return ecFail(res, 'EC_NOT_FOUND', 404);
        if (!rule.from.includes(cur.status)) return ecFail(res, 'EC_BAD_TRANSITION', 409);
        if (status === 'done' && ec.msFromIso(cur.startsAt) > Date.now()) return ecFail(res, 'EC_BAD_TRANSITION', 409);
        const out = store.setAppointmentStatus(req.user.clientId, cur.id, status, changedByLabel(req), 'business');
        logChange(req, 'ec-citas', out.appointment.id, `${out.appointment.customerName || '—'} · ${out.appointment.date} ${out.appointment.time}`, 'update', 'main.colEcCitaEstatus', STATUS_ES[out.before.status], STATUS_ES[out.appointment.status]);
        res.json({ appointment: mapAppt(req, out.appointment) });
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
    const publicAppt = (a, nowMs) => ({
        id: a.id, status: a.status, date: a.date, time: a.time, endTime: a.endTime, serviceName: a.serviceName, price: a.price, currency: a.currency, durationMin: a.durationMin, staffName: a.staffName, siteName: a.siteName,
        cancellable: ec.ACTIVE_STATUSES.includes(a.status) && ec.msFromIso(a.startsAt) > nowMs,
    });
    const meBody = (req) => {
        const nowMs = Date.now();
        const { upcoming, past } = store.listCustomerAppointments(req.ec.clientId, req.ec.customer.id, nowMs);
        return { customer: { name: req.ec.customer.name, phone: ec.showPhone(req.ec.customer.phone) }, upcoming: upcoming.map((a) => publicAppt(a, nowMs)), past: past.map((a) => publicAppt(a, nowMs)) };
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
    app.get('/api/public/ec/:token/slots', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const out = store.slotsFor(req.ec.clientId, { serviceId: Number(req.query.serviceId), staffId: Number(req.query.staffId) || 0, date: String(req.query.date || '') });
        if (out.error) return res.status(400).json({ code: out.error });
        res.json({ slots: out.slots.map((s) => s.time), timeZone: out.tz });
    });
    app.post('/api/public/ec/:token/appointments', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const b = req.body || {};
        // sucursal: sin ella (vacía o 0) = no escogió; lo que no sea un entero positivo (número o su texto de dígitos) se manda como -1 y el almacén lo rechaza igual que a una sucursal que no existe
        const rawSite = b.siteId;
        const askedSite = rawSite !== undefined && rawSite !== null && rawSite !== '' && rawSite !== 0 && rawSite !== '0';
        const siteId = askedSite ? ((typeof rawSite === 'number' || typeof rawSite === 'string') && /^[1-9]\d{0,9}$/.test(String(rawSite)) ? Number(rawSite) : -1) : 0;
        const out = store.book(req.ec.clientId, req.ec.customer, { serviceId: Number(b.serviceId), staffId: Number(b.staffId) || 0, siteId, date: String(b.date || ''), time: String(b.time || '') });
        if (out.error) return res.status(out.error === 'SLOT_TAKEN' || out.error === 'LIMIT' || out.error === 'CUSTOMER_BUSY' ? 409 : 400).json({ code: out.error });
        res.status(201).json({ appointment: publicAppt(out.appointment, Date.now()) });
    });
    app.post('/api/public/ec/:token/appointments/:id/cancel', pageLimiter, withBusiness, withCustomer, (req, res) => {
        const a = store.getAppointment(req.ec.clientId, req.params.id);
        // una cita ajena se contesta como una que no existe
        if (!a || a.customerId !== req.ec.customer.id) return res.status(404).json({ code: 'NOT_FOUND' });
        if (!ec.ACTIVE_STATUSES.includes(a.status) || ec.msFromIso(a.startsAt) <= Date.now()) return res.status(409).json({ code: 'NOT_CANCELLABLE' });
        const out = store.setAppointmentStatus(req.ec.clientId, a.id, 'cancelled', req.ec.customer.name, 'customer');
        // el cambio también queda en el historial del negocio (quién la canceló: la persona misma)
        try { logTableChange({ clientId: req.ec.clientId, tableKey: 'ec-citas', recordId: a.id, recordLabel: `${a.customerName || '—'} · ${a.date} ${a.time}`, action: 'update', fieldKey: 'main.colEcCitaEstatus', oldValue: STATUS_ES[a.status], newValue: STATUS_ES.cancelled, changedBy: `${req.ec.customer.name} (app del cliente)` }); } catch { /* el historial no debe frenar la cancelación */ }
        res.json({ appointment: publicAppt(out.appointment, Date.now()) });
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
};
