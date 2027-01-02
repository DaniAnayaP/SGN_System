'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 1 (Daniel, 2026-12-11): la CUENTA ÚNICA DE PERSONA, «Mis servicios» y «Personalizar mi app». server.js solo llama a registerEndPersonsRoutes(app, deps) (una línea).
//
//   Página pública y neutral: /mi (instalable; manifiesto e ícono de SGN, SIN la marca de ningún negocio), /mi/manifest.webmanifest y /mi/icon-192.png|512.png.
//   API pública (sin sesión del sistema): /api/public/mi/*. La persona no es usuario del sistema ni cliente de un negocio: celular + PIN con hash, un token por aparato en localStorage
//   (Authorization: Bearer, sin cookies, por eso va bajo /api/public/ y no pide el token CSRF), bloqueo temporal por intentos y límites por IP, igual que la app del cliente final.
//   PIN perdido (Pulido, 2026-12-12): lo restablece SOLO el soporte de SGN (endPersonsSupportRoutes.js, pantalla «Soporte de Mi cartera»); ninguna cuenta de negocio o de trabajo puede. Soporte entrega un PIN TEMPORAL de
//   6 números (un solo uso, vence en 24 h, solo su hash en la base): /login lo acepta una vez, marca must_change_pin y mientras tanto TODA ruta con sesión contesta 403 MUST_CHANGE_PIN salvo /me y POST /pin (elegir el nuevo).
//
//   Qué ve cada negocio de la persona: SOLO el nombre real y el celular de su propio cliente final. El apodo, la foto y la personalización nunca salen de aquí: ninguna ruta de
//   /api/business/ec ni de la App del equipo lee las tablas de la persona.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ec = require('./endCustomers');
const ep = require('./endPersons');
const demoRules = require('./endDemoRules'); // la DEMO de Umbral (endDemo.js): qué puede hacer una persona demo
const userSessionsDb = require('./userSessionsDb'); // solo su describeUserAgent (navegador y sistema del User-Agent) para el aviso de la sesión única
const legalAccept = require('./legalAccept'); // «Acepto» (Privacidad y términos, Pieza 2): lo que la persona todavía no aceptó de los textos legales que SGN publicó (nada, mientras no publique ninguno)

const MESSAGES = {
    NAME: 'Escribe tu nombre (hasta 60 letras).', PHONE: 'Escribe tu celular completo, solo números (de 8 a 15 dígitos).', PIN: 'El PIN debe ser de 4 a 6 números.',
    DEMO_LIMIT: 'Esto no se puede en la demo. Con tu cuenta de Umbral sí.',
    SESSION_EXISTS: 'Ya tienes Umbral abierto en otro aparato.',
};

module.exports = function registerEndPersonsRoutes(app, deps) {
    const { rateLimit, endPersons: store, endCustomers, endFinance, endStore, endOpportunities, endAdvance, endInvoices, endLoan, endLearn, endOffers, endSpaces, endNotes, endNotesShare, endConnect, endConnectSpace, endConnectPeople, endConnectBiz, bizAccess, endCalendar, endTrain, endVerify, endPersonIcon, endPersonAbout, endPersonTickets, endUmbral, endProofReview, endUmbralProspects, endDates, endPhrases, endUpdates, endNews, endTips, endFrases, endChecadorPersonal, endChecadorJobs, endChecadorTeam, endActivity, endActivityPrefs, endSoon, verifySecret, logTableChange, logSaasTableChange, ecApi, getClientById, hashPassword, verifyPassword, PUBLIC_DIR, fs, path } = deps;
    // Actividad (Daniel, 2026-12-14): anota los cambios de la cuenta (PIN, sesiones, foto, ícono, celular, negocios quitados) en ec_person_events. Nunca lanza ni cambia lo que responde la ruta.
    const logAct = endActivity ? endActivity.logEvent : () => false;
    // Actividad completa (2026-12-22): UN observador anota lo que no deja huella en las tablas (editar, borrar, descargar…). Va aquí, ANTES de las rutas, porque Express corre sus pasos en el orden en que se registran.
    if (endActivity && endActivity.labelOf) require('./endActivityRecorder').install(app, { logEvent: endActivity.logEvent, labelOf: endActivity.labelOf, purgeKinds: endActivity.purgeKinds, peekPerson: (req) => { const t = bearer(req); const i = t ? store.getSessionInfo(t) : null; return i && !i.locked && !i.person.isDemo ? i.person : null; } });

    const pageLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const photoLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const SECURITY = { 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
    const secure = (req, res, next) => { res.set(SECURITY); next(); };

    // ---------- páginas ----------
    const assetVersion = (file) => { try { return Math.floor(fs.statSync(path.join(PUBLIC_DIR, file)).mtimeMs).toString(36); } catch { return '0'; } };
    const pageHtmlRaw = () => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer">
<title>${ep.DEFAULT_APP_NAME}</title><meta name="theme-color" content="#1F6F78">
<link rel="manifest" href="/mi/manifest.webmanifest"><link rel="icon" href="/mi/icon-192.png"><link rel="apple-touch-icon" href="/mi/icon-180.png">
<link rel="stylesheet" href="/mi-profile.css?v=${assetVersion('mi-profile.css')}"><script src="/mi-profile.js?v=${assetVersion('mi-profile.js')}"></script>
<link rel="stylesheet" href="/mi-chartkit.css?v=${assetVersion('mi-chartkit.css')}"><script src="/mi-chartkit.js?v=${assetVersion('mi-chartkit.js')}"></script><script src="/mi-space-charts.js?v=${assetVersion('mi-space-charts.js')}"></script><script src="/mi-notes-charts.js?v=${assetVersion('mi-notes-charts.js')}"></script><script src="/mi-cal-charts.js?v=${assetVersion('mi-cal-charts.js')}"></script>
<meta name="apple-mobile-web-app-title" content="${ep.DEFAULT_APP_NAME}"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="stylesheet" href="/mi-app.css?v=${assetVersion('mi-app.css')}"><link rel="stylesheet" href="/mi-amigo.css?v=${assetVersion('mi-amigo.css')}"><link rel="stylesheet" href="/mi-buy.css?v=${assetVersion('mi-buy.css')}"><link rel="stylesheet" href="/mi-shop.css?v=${assetVersion('mi-shop.css')}"><link rel="stylesheet" href="/mi-proj.css?v=${assetVersion('mi-proj.css')}"><link rel="stylesheet" href="/mi-income.css?v=${assetVersion('mi-income.css')}"><link rel="stylesheet" href="/mi-expense.css?v=${assetVersion('mi-expense.css')}"><link rel="stylesheet" href="/mi-super.css?v=${assetVersion('mi-super.css')}"><link rel="stylesheet" href="/mi-find.css?v=${assetVersion('mi-find.css')}"><link rel="stylesheet" href="/mi-svc-charts.css?v=${assetVersion('mi-svc-charts.css')}"><link rel="stylesheet" href="/mi-opp.css?v=${assetVersion('mi-opp.css')}"><link rel="stylesheet" href="/mi-adv.css?v=${assetVersion('mi-adv.css')}"><link rel="stylesheet" href="/mi-ln.css?v=${assetVersion('mi-ln.css')}"><link rel="stylesheet" href="/mi-inv.css?v=${assetVersion('mi-inv.css')}"><link rel="stylesheet" href="/mi-inv-charts.css?v=${assetVersion('mi-inv-charts.css')}"><link rel="stylesheet" href="/mi-inv-proj.css?v=${assetVersion('mi-inv-proj.css')}"><link rel="stylesheet" href="/mi-inv-docs.css?v=${assetVersion('mi-inv-docs.css')}"><link rel="stylesheet" href="/mi-inv-quick.css?v=${assetVersion('mi-inv-quick.css')}"><link rel="stylesheet" href="/mi-learn.css?v=${assetVersion('mi-learn.css')}"><link rel="stylesheet" href="/mi-space.css?v=${assetVersion('mi-space.css')}"><link rel="stylesheet" href="/mi-notes.css?v=${assetVersion('mi-notes.css')}"><link rel="stylesheet" href="/mi-notes-share.css?v=${assetVersion('mi-notes-share.css')}"><link rel="stylesheet" href="/mi-cal.css?v=${assetVersion('mi-cal.css')}"><link rel="stylesheet" href="/mi-train.css?v=${assetVersion('mi-train.css')}"><link rel="stylesheet" href="/Chk.css?v=${assetVersion('Chk.css')}"><link rel="stylesheet" href="/chk-today.css?v=${assetVersion('chk-today.css')}"><link rel="stylesheet" href="/mi-conn.css?v=${assetVersion('mi-conn.css')}"><link rel="stylesheet" href="/mi-conn-pref.css?v=${assetVersion('mi-conn-pref.css')}"><link rel="stylesheet" href="/mi-conn-people.css?v=${assetVersion('mi-conn-people.css')}"><link rel="stylesheet" href="/mi-conn-biz.css?v=${assetVersion('mi-conn-biz.css')}"><link rel="stylesheet" href="/mi-svcnav.css?v=${assetVersion('mi-svcnav.css')}"><link rel="stylesheet" href="/mi-verify.css?v=${assetVersion('mi-verify.css')}"><link rel="stylesheet" href="/mi-icon.css?v=${assetVersion('mi-icon.css')}"><link rel="stylesheet" href="/mi-look.css?v=${assetVersion('mi-look.css')}"><link rel="stylesheet" href="/mi-avatar.css?v=${assetVersion('mi-avatar.css')}"><link rel="stylesheet" href="/mi-act.css?v=${assetVersion('mi-act.css')}"><link rel="stylesheet" href="/mi-allies.css?v=${assetVersion('mi-allies.css')}"><link rel="stylesheet" href="/mi-lock.css?v=${assetVersion('mi-lock.css')}"><link rel="stylesheet" href="/mi-push.css?v=${assetVersion('mi-push.css')}"><link rel="stylesheet" href="/mi-help.css?v=${assetVersion('mi-help.css')}"><link rel="stylesheet" href="/mi-sup.css?v=${assetVersion('mi-sup.css')}"><link rel="stylesheet" href="/mi-open.css?v=${assetVersion('mi-open.css')}"><link rel="stylesheet" href="/mi-umbral.css?v=${assetVersion('mi-umbral.css')}"><link rel="stylesheet" href="/mi-report.css?v=${assetVersion('mi-report.css')}"><link rel="stylesheet" href="/mi-soon.css?v=${assetVersion('mi-soon.css')}"><link rel="stylesheet" href="/mi-home.css?v=${assetVersion('mi-home.css')}"><link rel="stylesheet" href="/mi-sheet.css?v=${assetVersion('mi-sheet.css')}"><link rel="stylesheet" href="/mi-pay.css?v=${assetVersion('mi-pay.css')}"><link rel="stylesheet" href="/mi-dates.css?v=${assetVersion('mi-dates.css')}"><link rel="stylesheet" href="/mi-upd.css?v=${assetVersion('mi-upd.css')}"><link rel="stylesheet" href="/mi-priv.css?v=${assetVersion('mi-priv.css')}"><link rel="stylesheet" href="/mi-tips.css?v=${assetVersion('mi-tips.css')}"><link rel="stylesheet" href="/mi-frases.css?v=${assetVersion('mi-frases.css')}"><link rel="stylesheet" href="/mi-mkt.css?v=${assetVersion('mi-mkt.css')}"><link rel="stylesheet" href="/mi-lib.css?v=${assetVersion('mi-lib.css')}"><link rel="stylesheet" href="/mi-demo.css?v=${assetVersion('mi-demo.css')}"><link rel="stylesheet" href="/mi-wide.css?v=${assetVersion('mi-wide.css')}"><script src="/mi-open.js?v=${assetVersion('mi-open.js')}"></script></head>
<body><div id="mi-root" aria-live="polite"></div><noscript><p style="padding:2rem;font-family:system-ui,sans-serif">Necesitas activar JavaScript / Please enable JavaScript.</p></noscript>
<script src="/SearchSyntax.js?v=${assetVersion('SearchSyntax.js')}"></script><script src="/mi-money.js?v=${assetVersion('mi-money.js')}"></script><script src="/mi-fin-charts.js?v=${assetVersion('mi-fin-charts.js')}"></script><script src="/mi-fin-st.js?v=${assetVersion('mi-fin-st.js')}"></script><script src="/mi-fin-more.js?v=${assetVersion('mi-fin-more.js')}"></script><script src="/mi-svc-charts.js?v=${assetVersion('mi-svc-charts.js')}"></script><link rel="stylesheet" href="/mi-res.css?v=${assetVersion('mi-res.css')}"><script src="/mi-res.js?v=${assetVersion('mi-res.js')}"></script><script src="/mi-proj.js?v=${assetVersion('mi-proj.js')}"></script><script src="/mi-income.js?v=${assetVersion('mi-income.js')}"></script><script src="/mi-expense.js?v=${assetVersion('mi-expense.js')}"></script><script src="/mi-fin.js?v=${assetVersion('mi-fin.js')}"></script><script src="/mi-buy-an.js?v=${assetVersion('mi-buy-an.js')}"></script><script src="/ShopSubcats.js?v=${assetVersion('ShopSubcats.js')}"></script><script src="/mi-find.js?v=${assetVersion('mi-find.js')}"></script><script src="/mi-shop.js?v=${assetVersion('mi-shop.js')}"></script><script src="/mi-super.js?v=${assetVersion('mi-super.js')}"></script><script src="/mi-buy.js?v=${assetVersion('mi-buy.js')}"></script><script src="/mi-opp-charts.js?v=${assetVersion('mi-opp-charts.js')}"></script><script src="/mi-opp.js?v=${assetVersion('mi-opp.js')}"></script><script src="/mi-adv.js?v=${assetVersion('mi-adv.js')}"></script><script src="/mi-ln-charts.js?v=${assetVersion('mi-ln-charts.js')}"></script><script src="/mi-ln.js?v=${assetVersion('mi-ln.js')}"></script><script src="/mi-inv-biz.js?v=${assetVersion('mi-inv-biz.js')}"></script><script src="/mi-inv-charts.js?v=${assetVersion('mi-inv-charts.js')}"></script><script src="/mi-inv-proj.js?v=${assetVersion('mi-inv-proj.js')}"></script><script src="/mi-inv-docs.js?v=${assetVersion('mi-inv-docs.js')}"></script><script src="/mi-inv-wa.js?v=${assetVersion('mi-inv-wa.js')}"></script><script src="/mi-inv-team.js?v=${assetVersion('mi-inv-team.js')}"></script><script src="/mi-inv-qr.js?v=${assetVersion('mi-inv-qr.js')}"></script><script src="/mi-inv-portal.js?v=${assetVersion('mi-inv-portal.js')}"></script><script src="/mi-inv-quick.js?v=${assetVersion('mi-inv-quick.js')}"></script><script src="/mi-inv.js?v=${assetVersion('mi-inv.js')}"></script><script src="/mi-learn-charts.js?v=${assetVersion('mi-learn-charts.js')}"></script><script src="/mi-learn.js?v=${assetVersion('mi-learn.js')}"></script><script src="/mi-space-st.js?v=${assetVersion('mi-space-st.js')}"></script><script src="/mi-space.js?v=${assetVersion('mi-space.js')}"></script><script src="/mi-notes-share.js?v=${assetVersion('mi-notes-share.js')}"></script><script src="/mi-notes.js?v=${assetVersion('mi-notes.js')}"></script><script src="/mi-cal.js?v=${assetVersion('mi-cal.js')}"></script><script src="/mi-train-charts.js?v=${assetVersion('mi-train-charts.js')}"></script><script src="/mi-train.js?v=${assetVersion('mi-train.js')}"></script><script src="/chk-today.js?v=${assetVersion('chk-today.js')}"></script><script src="/chk-fixes.js?v=${assetVersion('chk-fixes.js')}"></script><script src="/chk-personal.js?v=${assetVersion('chk-personal.js')}"></script><link rel="stylesheet" href="/chk-photo.css?v=${assetVersion('chk-photo.css')}"><script src="/chk-photo.js?v=${assetVersion('chk-photo.js')}"></script><script src="/chk-team.js?v=${assetVersion('chk-team.js')}"></script><script src="/chk-jobs.js?v=${assetVersion('chk-jobs.js')}"></script><script src="/chk-emp.js?v=${assetVersion('chk-emp.js')}"></script><script src="/ChkMine.js?v=${assetVersion('ChkMine.js')}"></script><link rel="stylesheet" href="/chk-home.css?v=${assetVersion('chk-home.css')}"><script src="/chk-spots.js?v=${assetVersion('chk-spots.js')}"></script>
<script src="/chk-home.js?v=${assetVersion('chk-home.js')}"></script><script src="/chk-year.js?v=${assetVersion('chk-year.js')}"></script><script src="/chk-plan.js?v=${assetVersion('chk-plan.js')}"></script><script src="/chk-jor.js?v=${assetVersion('chk-jor.js')}"></script><script src="/mi-face.js?v=${assetVersion('mi-face.js')}"></script><script src="/mi-files.js?v=${assetVersion('mi-files.js')}"></script><script src="/mi-report.js?v=${assetVersion('mi-report.js')}"></script><script src="/chk-report.js?v=${assetVersion('chk-report.js')}"></script><script src="/mi-reports.js?v=${assetVersion('mi-reports.js')}"></script>
<script src="/mi-chk.js?v=${assetVersion('mi-chk.js')}"></script><script src="/mi-conn.js?v=${assetVersion('mi-conn.js')}"></script><script src="/mi-conn-space.js?v=${assetVersion('mi-conn-space.js')}"></script><script src="/mi-conn-pref.js?v=${assetVersion('mi-conn-pref.js')}"></script><script src="/mi-conn-people.js?v=${assetVersion('mi-conn-people.js')}"></script><script src="/mi-conn-biz.js?v=${assetVersion('mi-conn-biz.js')}"></script><script src="/mi-svcnav.js?v=${assetVersion('mi-svcnav.js')}"></script><script src="/mi-phone.js?v=${assetVersion('mi-phone.js')}"></script><script src="/mi-verify.js?v=${assetVersion('mi-verify.js')}"></script><script src="/mi-icon.js?v=${assetVersion('mi-icon.js')}"></script><script src="/mi-look.js?v=${assetVersion('mi-look.js')}"></script><script src="/mi-amigo.js?v=${assetVersion('mi-amigo.js')}"></script><script src="/mi-avatar.js?v=${assetVersion('mi-avatar.js')}"></script><script src="/mi-actrec.js?v=${assetVersion('mi-actrec.js')}"></script><script src="/mi-act.js?v=${assetVersion('mi-act.js')}"></script><script src="/mi-actfilter.js?v=${assetVersion('mi-actfilter.js')}"></script><script src="/mi-allies.js?v=${assetVersion('mi-allies.js')}"></script><script src="/mi-lock.js?v=${assetVersion('mi-lock.js')}"></script><script src="/mi-push.js?v=${assetVersion('mi-push.js')}"></script><script src="/mi-help.js?v=${assetVersion('mi-help.js')}"></script><script src="/mi-sup.js?v=${assetVersion('mi-sup.js')}"></script><script src="/SearchSyntax.js?v=${assetVersion('SearchSyntax.js')}"></script><script src="/mi-umbral.js?v=${assetVersion('mi-umbral.js')}"></script><script src="/mi-prio.js?v=${assetVersion('mi-prio.js')}"></script><script src="/mi-prirules.js?v=${assetVersion('mi-prirules.js')}"></script><script src="/mi-soon.js?v=${assetVersion('mi-soon.js')}"></script><script src="/mi-sheet.js?v=${assetVersion('mi-sheet.js')}"></script><script src="/mi-home.js?v=${assetVersion('mi-home.js')}"></script><script src="/mi-pay.js?v=${assetVersion('mi-pay.js')}"></script><script src="/mi-quote.js?v=${assetVersion('mi-quote.js')}"></script><script src="/mi-dates.js?v=${assetVersion('mi-dates.js')}"></script><script src="/mi-upd.js?v=${assetVersion('mi-upd.js')}"></script><script src="/mi-priv.js?v=${assetVersion('mi-priv.js')}"></script><script src="/mi-tips.js?v=${assetVersion('mi-tips.js')}"></script><script src="/mi-frases.js?v=${assetVersion('mi-frases.js')}"></script><script src="/mi-mkt.js?v=${assetVersion('mi-mkt.js')}"></script><script src="/mi-lib.js?v=${assetVersion('mi-lib.js')}"></script><script src="/mi-demo.js?v=${assetVersion('mi-demo.js')}"></script><script src="/mi-app.js?v=${assetVersion('mi-app.js')}"></script></body></html>`;
    // «Hay una versión nueva» (Daniel, 2026-12-13): la versión de la página es una huella del CONTENIDO de todos los archivos que carga (los de la propia página, sin lista aparte que mantener), así que un cambio en cualquier archivo de /mi la cambia
    // y un despliegue que no toca /mi no (la fecha de los archivos cambia en cada despliegue; el contenido no). Va en un <meta name="mi-version"> de la página y se pregunta en GET /api/public/mi/version; la app compara las dos y, si difieren, se recarga sola en un momento seguro o muestra «Actualizar». No es un dato de nadie (no pide sesión).
    const versionCache = { key: '', value: '' };
    const pageVersion = (html) => {
        const files = [...html.matchAll(/(?:src|href)="\/([a-z0-9-]+\.(?:js|css))\?v=([0-9a-z]+)"/g)];
        const key = files.map((m) => `${m[1]}@${m[2]}`).join('|'); // el archivo y su fecha: solo se vuelve a leer lo que cambió de fecha
        if (versionCache.key === key) return versionCache.value;
        const hash = crypto.createHash('sha1');
        for (const m of files) { try { hash.update(m[1]); hash.update(fs.readFileSync(path.join(PUBLIC_DIR, m[1]))); } catch { hash.update('0'); } }
        versionCache.key = key; versionCache.value = hash.digest('hex').slice(0, 12);
        return versionCache.value;
    };
    const pageHtml = () => { const html = pageHtmlRaw(); return html.replace('<meta name="robots"', `<meta name="mi-version" content="${pageVersion(html)}"><meta name="robots"`); };
    // Visor de PDF de los documentos de un gasto (2026-12-23): el PDF se baja con la sesión de la persona (nunca con una liga abierta) y se muestra desde una dirección blob: dentro de un marco. Por eso, y SOLO en las páginas de Umbral, `frame-src` admite también blob: (sin eso Chrome
    // deja el marco con la carita triste; probado: `object-src 'none'` NO estorba, se queda como estaba). Nada más cambia en la política; las rutas de los archivos siguen con la suya (default-src 'none'; sandbox).
    const allowPdfFrames = (res) => { const csp = res.get('Content-Security-Policy'); if (typeof csp === 'string' && /(^|;)\s*frame-src\s/.test(csp)) res.set('Content-Security-Policy', csp.replace(/(^|;)(\s*)frame-src\s+([^;]*)/, '$1$2frame-src $3 blob:')); };
    app.get('/mi', pageLimiter, (req, res) => { allowPdfFrames(res); res.set({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }).send(pageHtml()); });
    // La misma página para la liga de una invitación (/i/…, endUmbralInviteRoutes.js): con la vista previa del chat y los datos del regalo en la cabecera
    const giftPage = (res, meta) => { allowPdfFrames(res); res.set({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }).send(pageHtml().replace('<meta name="robots"', () => `${meta}<meta name="robots"`)); };
    // La página con el NOMBRE y el ÍCONO de UNA persona ya puestos en la cabecera (Daniel, 2026-12-17: «me sigue descargando sin el nombre que le di»): el iPhone lee el manifiesto y el nombre cuando la página CARGA, y lo que la app cambiaba
    // después con JavaScript no le llegaba (proponía «Mi cartera» con el ícono propio). El token es el mismo de /mi/i/<token>/… y /mi/m/<token>.webmanifest (32 bytes al azar, solo lo trae la propia app de la persona); uno falso o viejo da la
    // página neutral de siempre, igual que /mi, sin distinguirse. Nada más cambia: la app arranca igual (entrar con celular y PIN) y su inicio sigue siendo /mi/.
    const escAttr = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    app.get('/mi/a/:token', pageLimiter, (req, res) => {
        let html = pageHtml();
        let icon = null;
        try { icon = endPersonIcon ? endPersonIcon.getByToken(String(req.params.token || '')) : null; } catch { icon = null; }
        if (icon) {
            const name = escAttr(ep.appNameOf(icon.appName));
            const swap = (from, to) => { if (html.includes(from)) html = html.replace(from, () => to); };
            swap(`<title>${ep.DEFAULT_APP_NAME}</title>`, `<title>${name}</title>`);
            swap('<link rel="manifest" href="/mi/manifest.webmanifest">', `<link rel="manifest" href="/mi/m/${icon.token}.webmanifest" data-neutral="/mi/manifest.webmanifest">`);
            if (icon.mode !== 'none') { // con ícono propio; sin él (solo el nombre) se quedan los neutrales
                swap('<link rel="icon" href="/mi/icon-192.png">', `<link rel="icon" href="/mi/i/${icon.token}/192.png" data-neutral="/mi/icon-192.png">`);
                swap('<link rel="apple-touch-icon" href="/mi/icon-180.png">', `<link rel="apple-touch-icon" href="/mi/i/${icon.token}/180.png" data-neutral="/mi/icon-180.png">`);
            }
            swap(`<meta name="apple-mobile-web-app-title" content="${ep.DEFAULT_APP_NAME}">`, `<meta name="apple-mobile-web-app-title" content="${name}" data-personal="1">`);
        }
        allowPdfFrames(res); res.set({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    });
    app.get('/api/public/mi/version', pageLimiter, secure, (req, res) => res.json({ version: pageVersion(pageHtmlRaw()) }));
    app.get('/mi/manifest.webmanifest', pageLimiter, (req, res) => {
        res.set({ ...SECURITY, 'Cache-Control': 'no-cache', 'Content-Type': 'application/manifest+json; charset=utf-8' });
        res.send(JSON.stringify({
            id: '/mi/', name: ep.DEFAULT_APP_NAME, short_name: ep.DEFAULT_APP_NAME, description: 'Todos tus servicios en una sola app', start_url: '/mi/', scope: '/mi/', display: 'standalone',
            background_color: '#ffffff', theme_color: '#1F6F78', lang: 'es',
            icons: [{ src: '/mi/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/mi/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
        }));
    });
    // El logo de Umbral (el ícono de fábrica), a su tamaño (el archivo del sistema es de 1024, cuadrado y sin transparencia: el iPhone y Android le ponen sus esquinas); se arma una vez
    const iconCache = new Map();
    app.get('/mi/icon-:size(180|192|512).png', pageLimiter, async (req, res) => {
        const size = Number(req.params.size);
        res.set({ ...SECURITY, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        const file = path.join(PUBLIC_DIR, 'icons', 'umbral-1024.png');
        try {
            if (!iconCache.has(size)) iconCache.set(size, await require('sharp')(file).resize(size, size).png().toBuffer());
            res.type('image/png').send(iconCache.get(size));
        } catch { res.sendFile(file); }
    });

    // ---------- API ----------
    const bearer = (req) => { const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : ''; };
    // Una sesión BLOQUEADA (Tiempo de inactividad: la persona o la inactividad la bloquearon, o pasó el tiempo que eligió para que le pidamos el PIN de nuevo) no abre ningún dato: toda ruta con sesión contesta
    // 401 SESSION_LOCKED (con el celular tapado, para que la pantalla de «Pon tu PIN» diga de quién es) menos /unlock, /lock y /logout. El aparato conserva su sesión: solo falta escribir el PIN.
    const authPersonOrLocked = (req, res, next, allowLocked) => {
        const token = bearer(req);
        const info = token ? store.getSessionInfo(token) : null;
        // SESIÓN ÚNICA: si ese token era de un aparato que otro aparato desplazó, el 401 lo dice (reason: 'replaced'; el code sigue siendo UNAUTHENTICATED para que ninguna pantalla vieja se confunda)
        if (!info) return res.status(401).json(token && store.wasReplaced(token) ? { code: 'UNAUTHENTICATED', reason: 'replaced' } : { code: 'UNAUTHENTICATED' });
        if (info.locked && !allowLocked) return res.status(401).json({ code: 'SESSION_LOCKED', why: info.locked, phone: ep.maskPhone(info.person.phone) });
        // DEMO de Umbral: una demo vencida se borra con todo lo suyo (401); una demo solo puede lo que dice la lista blanca de endDemoRules.js (lo demás: 403 DEMO_LIMIT, y toda ruta nueva queda bloqueada por omisión)
        const p = info.person;
        if (p.isDemo) {
            if (p.demoKind === 'helper') return res.status(401).json({ code: 'UNAUTHENTICATED' });
            if (p.demoExpiresAt && Date.parse(p.demoExpiresAt) <= Date.now()) { store.deleteDemoGroup(p.id); return res.status(401).json({ code: 'DEMO_EXPIRED' }); }
            if (demoRules.demoBlocks(req)) return res.status(403).json({ code: 'DEMO_LIMIT', message: MESSAGES.DEMO_LIMIT });
        }
        req.mi = { person: p, sessionToken: token };
        if (!req.miNoTouch) store.touchSession(token); // la última actividad de este aparato (como mucho una vez por minuto); la consulta de /session-status no cuenta como actividad
        next();
    };
    const authPerson = (req, res, next) => authPersonOrLocked(req, res, next, false);
    const authPersonLocked = (req, res, next) => authPersonOrLocked(req, res, next, true);
    // Quien entró con un PIN temporal (lo restableció el equipo de soporte) debe elegir uno nuevo ANTES de usar nada: toda ruta responde 403 MUST_CHANGE_PIN menos /me, /pin y /logout (que usan authPerson).
    const withPerson = (req, res, next) => authPerson(req, res, () => (req.mi.person.mustChangePin ? res.status(403).json({ code: 'MUST_CHANGE_PIN' }) : next()));
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    // El PIN con el que se compara cuando el celular no existe: tardar lo mismo no delata qué celulares tienen cuenta
    let dummyHash = null;
    const getDummyHash = async () => { if (!dummyHash) dummyHash = await hashPassword(crypto.randomBytes(8).toString('hex')); return dummyHash; };

    const giroLabels = (giro) => ep.GIRO_LABELS[giro] || ep.GIRO_LABELS[ec.DEFAULT_GIRO];
    // Un servicio de «Mis servicios», como lo ve la persona: el nombre y la marca PÚBLICOS del negocio (los mismos de su página /n/<clave>); si el negocio ya no está disponible, solo su nombre y «no disponible»
    function linkBody(link) {
        const view = ecApi.viewOfClient(link.clientId);
        const client = getClientById(link.clientId);
        const giro = view ? view.settings.giro : ec.DEFAULT_GIRO;
        return {
            id: link.id, name: view ? view.name : (client ? client.company_name : ''), shortName: view ? view.shortName : '', giro, giroLabel: giroLabels(giro), available: !!view,
            primary: view ? view.primary : '', ink: view ? view.ink : '', logoUrl: view && view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '', createdAt: link.createdAt,
        };
    }
    // «Mi negocio» (Daniel, 2026-12-14): los negocios de SGN de los que esta persona es DUEÑA = el celular de contacto que SGN anotó al dar de alta el negocio es el de su cuenta, el negocio ya contrató el servicio y no está inactivo.
    // Con la verificación del celular abierta, además hace falta que ese celular ya esté verificado (sin eso nadie puede probar que el celular es suyo). Solo el nombre y la marca PÚBLICOS del negocio; nada de sus clientes ni de sus datos.
    function ownedBody(person) {
        const v = verifyRoutes ? verifyRoutes.meSummary(person) : { enabled: false };
        if (v.enabled && !v.verified) return [];
        const out = [];
        for (const clientId of store.listClientIdsByContactPhone(person.phone)) {
            const view = ecApi.viewOfClient(clientId);
            if (!view) continue;
            const giro = view.settings.giro;
            out.push({ clientId, name: view.name, shortName: view.shortName, giro, giroLabel: giroLabels(giro), primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '' });
        }
        return out.slice(0, 5);
    }
    // Lo que la persona recibe de SU cuenta: nada de hash de PIN, intentos ni bytes de la foto
    function meBody(person) {
        const links = store.listLinks(person.id);
        return {
            mustChange: !!person.mustChangePin, // (la clave no lleva «pin»: la prueba de fugas la rechazaría) PIN temporal: la página solo enseña «Elige tu PIN nuevo» hasta que lo cambie
            person: {
                name: person.name, phone: person.isDemo ? '' : ec.showPhone(person.phone), nickname: person.nickname, greeting: person.greeting, appName: person.appName, accent: person.accent, theme: person.theme, size: person.size, showNext: person.showNext,
                order: person.order, hidden: person.hidden, hasPhoto: person.hasPhoto, photoVersion: person.photoUpdatedAt, photoVisibleToBusiness: person.photoVisibleToBusiness, avatarCfg: person.avatarCfg || null, onboarded: person.onboarded, toursSeen: person.toursSeen, createdAt: person.createdAt,
            },
            links: links.map(linkBody),
            owned: ownedBody(person), // «Mi negocio» (Servicios, parte 1): puede venir vacío
            // Finanzas personales (pieza 2): la página solo muestra el servicio si esto dice visible (interruptor global prendido + un negocio que lo ofrece, o datos guardados en pausa)
            finance: finance ? finance.meSummary(person) : { visible: false, active: false, paused: false },
            // UMBRAL (Daniel, 2026-12-15): el estado de cada uno de los siete servicios para ESTA persona (prueba, contratado, solicitud), chico: lo que pinta cada ficha sin otra llamada. La puerta de cada servicio ya lo usa
            umbral: umbralRoutes ? umbralRoutes.meSummary(person) : null,
            // Oportunidades (pieza 1, Invertir): la pestaña solo sale si el interruptor global está abierto
            // (pieza 2, Adelanto de quincena) dentro de Oportunidades: la sección solo sale con los DOS interruptores abiertos y si la empresa la dio de alta como trabajadora
            opportunities: opportunities ? { ...opportunities.meSummary(person), advance: advance ? advance.meSummary(person) : { visible: false }, loan: loanRoutes ? loanRoutes.meSummary(person) : { visible: false } } : { visible: false, advance: { visible: false }, loan: { visible: false } },
            // Facturas (pieza 1): el servicio solo sale si el interruptor global está abierto; con datos guardados «Yo» enseña «Mis datos de Facturas» (descargar y borrar) aunque esté cerrado
            invoices: invoices ? invoices.meSummary(person) : { visible: false, hasData: false, dataCount: 0 },
            // Aprender (pieza 3): la pestaña solo sale con el interruptor global abierto y al menos un negocio ligado y disponible; newCount = videos nuevos sin ver (solo el número)
            learn: learnRoutes ? learnRoutes.meSummary(person) : { visible: false, newCount: 0 },
            // Verificación del celular: apagada = no dice nada (la app se ve como siempre); abierta = si hay proveedor y si este celular ya quedó verificado
            verify: verifyRoutes ? verifyRoutes.meSummary(person) : { enabled: false },
            // Espacios compartidos (pieza 4), dentro de Finanzas: solo sale con su interruptor global y el de Finanzas abiertos y el aviso de Finanzas aceptado; notices = avisos sin ver (solo el número)
            spaces: spaceRoutes ? spaceRoutes.meSummary(person) : { visible: false, active: false, paused: false, notices: 0, hasData: false, count: 0 },
            // Notas (2026-12-18, pieza 1): el servicio solo sale si el interruptor global está abierto; con datos guardados Cuenta enseña «Mis datos de Notas» (descargar y borrar) aunque esté cerrado
            notes: noteRoutes ? noteRoutes.meSummary(person) : { visible: false, hasData: false, notes: 0, cats: 0 },
            // Calendario (2026-12-18): igual que Notas, solo sale si la persona lo prueba, lo contrata o está abierto para todas; con eventos guardados Cuenta enseña «Mis datos de Calendario» aunque esté cerrado
            calendar: calendarRoutes ? calendarRoutes.meSummary(person) : { visible: false, hasData: false, events: 0 },
            // Capacitación (2026-12-21): sale si la persona lo prueba, lo contrata o está abierto para todas, o si ya tiene planes recibidos; «invites» = invitaciones que esperan su respuesta (solo el número)
            training: trainRoutes ? trainRoutes.meSummary(person) : { visible: false, open: false, hasData: false, invites: 0, active: 0, plans: 0 },
            // Consejos (2026-12-21): un servicio como Notas y Calendario; solo sale si la persona lo prueba, lo contrata o está abierto para todas; con datos guardados Cuenta enseña «Mis datos de Consejos» aunque esté cerrado
            tips: tipsRoutes ? tipsRoutes.meSummary(person) : { visible: false, hasData: false, saved: 0, recent: 0, useful: 0 },
            frases: frasesRoutes ? frasesRoutes.meSummary(person) : { visible: false, hasData: false, saved: 0 },
            mkt: mktRoutes ? mktRoutes.meSummary(person) : { visible: false, hasData: false, items: 0 },
            // «Mi biblioteca y Análisis» (2026-12-24): solo conteos (cuántas cosas me comparten, cuántas sin ver, cuántos reportes); nunca un título ni un nombre
            ...(libraryRoutes ? libraryRoutes.meSummary(person) : { lib: { visible: false, open: false, received: 0, fresh: 0, hasData: false }, anl: { visible: false, open: false, reports: 0, hasData: false } }),
            chkt: chktRoutes ? chktRoutes.meSummary(person) : { on: false, owner: false, owned: 0, member: [], hasData: false, punches: 0 }, // Checador «Mi equipo»: solo conteos y los nombres de SUS grupos (nunca una hora, una persona ni una ubicación)
            chkp: chkpRoutes ? chkpRoutes.meSummary(person) : { on: false, visible: false, hasData: false, punches: 0, places: 0, jornada: false }, // Checador personal: solo conteos (nunca una hora ni una ubicación)
            // Conecta (2026-12-19, pieza 1): solo sale si su interruptor global está abierto y la persona lo prueba o lo contrata; unread = mensajes de negocios sin leer (solo el número)
            connect: connectRoutes ? connectRoutes.meSummary(person) : { visible: false, unread: 0 },
            // La campana de avisos (2026-12-13): solo el NÚMERO de avisos sin leer; la bandeja se pide aparte (/notices)
            notices: noticesRoutes ? noticesRoutes.meSummary(person) : { unread: 0 },
            // Tiempo de inactividad: lo que la persona eligió (idleMin: avisar a los N minutos sin usar la app, 0 = no avisar; askAgainMin: pedirle el PIN de nuevo cada N minutos) y los topes que valen
            lock: { idleMin: person.idleMin, askAgainMin: person.askAgainMin, warnSeconds: ep.IDLE_WARN_SECONDS, idleRange: [ep.IDLE_MIN, ep.IDLE_MAX], askAgainRange: [ep.ASK_AGAIN_MIN, ep.ASK_AGAIN_MAX], idleDefault: ep.IDLE_DEFAULT, askAgainDefault: ep.ASK_AGAIN_DEFAULT },
            limits: { name: ep.NAME_MAX, nickname: ep.NICK_MAX, appName: ep.APP_NAME_MAX, links: ep.MAX_LINKS, photoBytes: ep.PHOTO_MAX_BYTES, photoSide: ep.PHOTO_SIDE },
            about: aboutRoutes ? aboutRoutes.meSummary(person) : { hasData: false, optIn: false, ready: false, lifeStage: '', tastes: [] }, // «Sobre mí» (Mi perfil): solo un resumen suyo; lo completo se pide en /about
            link: iconRoutes ? iconRoutes.linkOf(person) : null, icon: iconRoutes ? iconRoutes.meSummary(person) : null, // su ícono propio de la pantalla de inicio (null = el neutral de siempre)
            demo: person.isDemo ? { kind: person.demoKind, expiresAt: person.demoExpiresAt, hours: demoRules.DEMO_HOURS } : undefined, // solo una persona DEMO lo trae (la banda «Estás en la demo»)
            legal: legalOf(person), // «Acepto» (Pieza 2): { pending: [{ kind, version }] }; vacío mientras SGN no publique textos (y siempre vacío en una demo)
        };
    }
    // Lo que la persona todavía no aceptó (solo tipo y versión; el texto se lee en /Privacidad.html y /Terminos.html). Nunca rompe /me: si algo falla, no pide nada.
    function legalOf(person) {
        try {
            if (person.isDemo) return { pending: [] };
            return { pending: legalAccept.pendingFor(require('./db'), 'person', person.id).map((p) => ({ kind: p.kind, version: p.version })) };
        } catch { return { pending: [] }; }
    }
    // SESIÓN ÚNICA (Daniel, 2026-12-22): una persona = UNA sesión; la nueva cierra la anterior. Se guarda desde qué aparato se abrió (navegador y sistema, sin dirección de red) para el aviso «¿continuar aquí?».
    const clientOf = (req) => { const d = userSessionsDb.describeUserAgent(req && req.headers ? req.headers['user-agent'] : ''); return { browser: d.browser, os: d.os }; };
    const newSession = (person, req) => ({ token: store.createSession(person.id, { client: clientOf(req), keep: person.isDemo ? ep.DEMO_MAX_SESSIONS : ep.MAX_SESSIONS }), ...meBody(person) });
    const newDemoSession = (person) => ({ token: store.createSession(person.id, { hours: demoRules.DEMO_HOURS, keep: ep.DEMO_MAX_SESSIONS }), ...meBody(person) }); // la sesión de una demo dura 24 h, como la demo
    // UMBRAL (Daniel, 2026-12-15): «Probar mes de prueba» / «Contratar» de cada servicio; sus rutas /api/public/mi/umbral* viven en endUmbralServicesRoutes.js. `endUmbral.can(personaId, servicio)` es la PUERTA que usan todos los servicios de abajo
    let frasesRoutes = null; // Frases: sus rutas se registran más abajo (el resumen de /me las pide con meSummary)
    let mktRoutes = null; // Mercadito (pieza 2): igual
    let libraryRoutes = null; // «Mi biblioteca y Análisis»: igual
    let chktRoutes = null; // Checador «Mi equipo» (Daniel, 2026-12-22): sus rutas se registran más abajo (el resumen de /me las pide con meSummary)
    let chkpRoutes = null; // Checador personal (Daniel, 2026-12-22): sus rutas se registran más abajo (el resumen de /me las pide con meSummary)
    let tipsRoutes = null; // Consejos: sus rutas se registran más abajo (el resumen de /me las pide con meSummary); su prueba y su contrato ya salen de endUmbral como los demás servicios
    const umbralRoutes = endUmbral ? require('./endUmbralServicesRoutes')(app, { rateLimit, endUmbral, endUmbralProspects, endProofReview, withPerson, secure, pageLimiter }) : null;
    if (deps.endInvite && endUmbral) require('./endUmbralInviteRoutes')(app, { rateLimit, endInvite: deps.endInvite, endUmbral, withPerson, secure, pageLimiter, giftPage, umbralSummary: (p) => umbralRoutes.meSummary(p) });
    // «Próximamente» (Daniel, 2026-12-22): las fichas y la pantalla «Qué es» de los servicios que aún no abren y el «Avísame cuando esté»; sus rutas /api/public/mi/soon* viven en endSoonRoutes.js (los textos los escribe SGN en SaaS › UMBRAL › Servicios próximos)
    const soonRoutes = endSoon ? require('./endSoonRoutes')(app, { rateLimit, endSoon, withPerson, secure, pageLimiter }) : null;
    // Finanzas personales «Solo yo» (pieza 2): sus rutas /api/public/mi/fin/* viven en endFinanceRoutes.js y usan la misma sesión de persona
    // Fechas especiales (Daniel, 2026-12-16): encabezado festivo de Servicios, «Fechas especiales» y «Ver celebración»; rutas /api/public/mi/dates* en endDatesRoutes.js
    // Pieza 4 (fechas de aliados): los aliados de la persona que siguen disponibles, con su nombre, su logo y su color (negocio vencido o cerrado = no sale = sus fechas se apagan)
    const alliesOfPerson = (personId) => {
        const list = [];
        for (const link of store.listLinks(personId)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (!view) continue;
            list.push({ linkId: link.id, clientId: link.clientId, name: view.name, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '', primary: view.primary || '' });
        }
        return list;
    };
    const datesRoutes = endDates ? require('./endDatesRoutes')(app, { rateLimit, endDates, withPerson, secure, pageLimiter, alliesOf: alliesOfPerson, activityOnce: endActivity ? endActivity.logEventOnce : null }) : null;
    // Frases del día (2026-12-16): lo que SGN programa para «Novedades»; ruta /api/public/mi/phrases en endPhrasesRoutes.js (la persona solo ve)
    const phrasesRoutes = endPhrases ? require('./endPhrasesRoutes')(app, { endPhrases, endPersons: store, withPerson, secure, pageLimiter }) : null; // (también da los avisos de la frase del día a la campana)
    // Actualizaciones del sistema (2026-12-20): lo que SGN puso en producción y marcó para las personas; ruta /api/public/mi/updates en endUpdatesRoutes.js (la persona solo lee)
    if (endUpdates) require('./endUpdatesRoutes')(app, { endUpdates, withPerson, secure, pageLimiter });
    // Noticias de SGN (2026-12-24): lo que se escribe para «Novedades»; ruta /api/public/mi/news en endNewsRoutes.js (la persona solo lee)
    if (endNews) require('./endNewsRoutes')(app, { endNews, bizNews: deps.endBizNews, people: store, ecApi, endCustomers, withPerson, secure, pageLimiter });
    const finance = endFinance ? require('./endFinanceRoutes')(app, { rateLimit, endPersons: store, endCustomers, endFinance, endStore, places: endChecadorPersonal, access: endUmbral, ecApi, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Oportunidades · Invertir (pieza 1): sus rutas /api/public/mi/opp/* viven en endOpportunitiesRoutes.js y usan la misma sesión de persona
    const opportunities = endOpportunities ? require('./endOpportunitiesRoutes')(app, { rateLimit, endOpportunities, endLoan, access: endUmbral, withPerson, secure, pageLimiter, logSaasTableChange, logAct }) : null;
    // Oportunidades · Adelanto de quincena (pieza 2): sus rutas /api/public/mi/adv/* viven en endAdvanceRoutes.js y usan la misma sesión de persona. Necesita los dos interruptores (Invertir y el suyo)
    const advance = endAdvance && endOpportunities ? require('./endAdvanceRoutes')(app, { rateLimit, endAdvance, endOpportunities, endLoan, access: endUmbral, endPersons: store, ecApi, getClientById, withPerson, secure, pageLimiter, verifyPassword, logTableChange }) : null;
    // Facturas para personas (pieza 1): sus rutas /api/public/mi/inv/* viven en endInvoicesRoutes.js y usan la misma sesión de persona
    const invoices = endInvoices ? require('./endInvoicesRoutes')(app, { rateLimit, endPersons: store, endInvoices, access: endUmbral, ecApi, getClientById, withPerson, secure, pageLimiter, authLimiter, verifyPassword, logAct }) : null;
    // Verificación del celular: sus rutas /api/public/mi/verify/* viven en endVerifyRoutes.js y usan la misma sesión de persona. Va ANTES de Préstamos, que le pide la puerta `requirePhoneVerified`
    const verifyRoutes = endVerify && verifySecret ? require('./endVerifyRoutes')(app, { rateLimit, endVerify, endPersons: store, withPerson, secure, pageLimiter, hashPassword, secret: verifySecret, logAct }) : null;
    // Oportunidades · Préstamos con un prestamista aliado (pieza 3): sus rutas /api/public/mi/loan/* viven en endLoanRoutes.js y usan la misma sesión de persona. Necesita los dos interruptores (Invertir y el suyo)
    const loanRoutes = endLoan && endOpportunities ? require('./endLoanRoutes')(app, { rateLimit, endLoan, endOpportunities, access: endUmbral, endPersons: store, withPerson, secure, pageLimiter, verifyPassword, logSaasTableChange, verifyGate: verifyRoutes ? verifyRoutes.requirePhoneVerified : null, verifyInfo: verifyRoutes ? verifyRoutes.meSummary : null }) : null;
    // Aprender (pieza 3): sus rutas /api/public/mi/learn/* viven en endLearnRoutes.js y usan la misma sesión de persona; los videos son de los negocios a los que la persona está ligada
    const learnRoutes = endLearn ? require('./endLearnRoutes')(app, { rateLimit, endLearn, endPersons: store, ecApi, withPerson, secure, pageLimiter }) : null;
    // Ofertas de mis aliados (2026-12-15): el aviso de «oferta nueva» (solo de los negocios a los que la persona está LIGADA, mientras la oferta sea nueva —menos de 14 días— y ella no la haya visto; nunca lleva montos) y la marca «ya la vi».
    // Las ofertas mismas viajan dentro de /api/public/mi/allies. Sin interruptor de SGN.
    const offerRoutes = endOffers ? require('./endOffersPersonRoutes')(app, { rateLimit, endOffers, endPersons: store, ecApi, withPerson, secure, pageLimiter }) : null;
    // Espacios compartidos (pieza 4): sus rutas /api/public/mi/space/* viven en endSpacesRoutes.js y usan la misma sesión de persona; viven DENTRO de Finanzas, así que reciben su puerta (`finance.info`)
    const spaceRoutes = endSpaces && endFinance && finance ? require('./endSpacesRoutes')(app, { rateLimit, endSpaces, endFinance, access: endUmbral, endPersons: store, finInfo: finance.info, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Notas (Daniel, 2026-12-18), pieza 1: notas y categorías solo de la persona; sus rutas /api/public/mi/notes/* viven en endNotesRoutes.js y usan la misma sesión de persona (con el interruptor global apagado solo sirven «Descargar mis notas» y «Borrar mis datos»)
    const noteRoutes = endNotes ? require('./endNotesRoutes')(app, { rateLimit, endPersons: store, endNotes, endNotesShare, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Consejos (Daniel, 2026-12-20; desde 2026-12-21 con su mes de prueba y su contrato): los consejos que escribe SGN; sus rutas /api/public/mi/tips/* viven en endTipsRoutes.js (sin acceso solo sirven el anzuelo de Inicio, «Descargar mis datos» y «Borrar mis datos»)
    tipsRoutes = endTips ? require('./endTipsRoutes')(app, { rateLimit, endPersons: store, endTips, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Frases (Daniel, 2026-12-21; construido 2026-12-22): el catálogo de frases, poemas y poesía; sus rutas /api/public/mi/frases/* viven en endFrasesRoutes.js (sin acceso solo sirven «Descargar mis datos» y «Borrar mis datos»)
    frasesRoutes = endFrases ? require('./endFrasesRoutes')(app, { rateLimit, endPersons: store, endFrases, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Mercadito, pieza 2 (2026-12-23): «Mis publicaciones»; sus rutas /api/public/mi/mkt/* y la del enlace /api/public/mercadito/ver viven en endMercaditoRoutes.js
    mktRoutes = deps.endMercadito ? require('./endMercaditoRoutes')(app, { rateLimit, endPersons: store, endMercadito: deps.endMercadito, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Checador PERSONAL (Daniel, 2026-12-22): el checador de la persona para ella sola (su jornada, sus lugares y su tiempo extra); sus rutas /api/public/mi/chkp/* viven en endChecadorPersonalRoutes.js (sin acceso solo sirven «Descargar mis datos» y «Borrar mis datos»)
    // Confirmar la checada con Face ID o huella (Daniel, 2026-12-24): activar y quitar; la firma la comprueba cada ruta de checar
    const endMiFace = deps.endMiFace || null;
    if (endMiFace) require('./endMiFaceRoutes')(app, { rateLimit, endMiFace, withPerson, secure, pageLimiter });
    chkpRoutes = endChecadorPersonal ? require('./endChecadorPersonalRoutes')(app, { face: endMiFace, rateLimit, endPersons: store, endChecadorPersonal, jobs: endChecadorJobs, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // «Mis trabajos» (Daniel, 2026-12-23): varios clientes en un día; parte del Checador personal. Sus rutas /api/public/mi/chkw/* y la del cliente (/api/public/visita) viven en endChecadorJobsRoutes.js
    if (endChecadorJobs && endChecadorPersonal) require('./endChecadorJobsRoutes')(app, { rateLimit, jobs: endChecadorJobs, personal: endChecadorPersonal, access: endUmbral, withPerson, secure, pageLimiter });
    // Checador «Mi equipo» (Daniel, 2026-12-22): grupos de checadas que una persona arma con su equipo; sus rutas /api/public/mi/chkt/* viven en endChecadorTeamRoutes.js
    chktRoutes = endChecadorTeam ? require('./endChecadorTeamRoutes')(app, { face: endMiFace, rateLimit, endPersons: store, endChecadorTeam, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Conecta (Daniel, 2026-12-19), pieza 1: la conversación de la persona con un negocio donde ya es cliente; sus rutas /api/public/mi/connect/* viven en endConnectRoutes.js (NACE APAGADO: mientras su interruptor global esté cerrado todo contesta 403 CONN_OFF)
    const connectRoutes = endConnect ? require('./endConnectRoutes')(app, { rateLimit, endPersons: store, endConnect, endConnectSpace, endConnectPeople, endConnectBiz, bizAccess, logTableChange, endCustomers, endLearn, endCalendar, endNotes, spaceInfo: spaceRoutes ? spaceRoutes.info : null, access: endUmbral, ecApi, withPerson, secure, pageLimiter }) : null;
    // Calendario (Daniel, 2026-12-18): el noveno servicio de UMBRAL; sus rutas /api/public/mi/calendar/* viven en endCalendarRoutes.js (usan la misma sesión de persona; sus capas leen de los demás servicios solo lo de ESTA persona)
    let activityApi = null; // la pestaña «Actividad» se arma más abajo; el Calendario la pide con una función porque sus rutas se registran antes
    const calendarRoutes = endCalendar ? require('./endCalendarRoutes')(app, { rateLimit, endPersons: store, endCalendar, access: endUmbral, activity: () => activityApi, withPerson, secure, pageLimiter, authLimiter, verifyPassword }) : null;
    // Pedir soporte (Daniel, 2026-12-14): las solicitudes de la persona al equipo de soporte de SGN; sus rutas /api/public/mi/support* viven en endPersonTicketsRoutes.js. Lo que soporte contesta llega a la campana
    const ticketRoutes = endPersonTickets ? require('./endPersonTicketsRoutes')(app, { rateLimit, endPersonTickets, withPerson, secure, pageLimiter, logAct }) : null;
    // «Reporte» en todos los servicios (Daniel, 2026-12-24): los registros de la persona, ya en palabras, para que la página arme la tabla y los archivos (endReportRoutes.js)
    require('./endReportRoutes')(app, { rateLimit, withPerson, secure, pageLimiter, endFinance, endInvoices, endOpportunities, endLoan, endAdvance, endSpaces, endNotes, endCalendar, endTrain, endTips, endFrases, endMercadito: deps.endMercadito });
    // La campana de avisos (2026-12-13): junta lo que ya existe (avisos de Espacios, cambios de TUS citas, videos nuevos de Aprender); sus rutas /api/public/mi/notices* viven en endNoticesRoutes.js
    // Capacitación (Daniel, 2026-12-21): el servicio de UMBRAL para armar planes de capacitación; sus rutas /api/public/mi/training/* viven en endTrainRoutes.js (misma sesión de persona; nada lo lee un negocio ni SGN)
    const trainRoutes = endTrain ? require('./endTrainRoutes')(app, { face: endMiFace, rateLimit, endPersons: store, endTrain, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword, hasSpace: (id) => !!(deps.endLibrary && deps.endLibrary.isOn('storage') && endUmbral && endUmbral.can(id, 'storage')) }) : null;
    // «Mi biblioteca y Análisis» (Daniel, 2026-12-24): lo que me comparten, mis reportes y mis copias; sus rutas /api/public/mi/lib/* y /anl/* viven en endLibraryRoutes.js (los archivos propios siguen en los de Capacitación)
    libraryRoutes = deps.endLibrary ? require('./endLibraryRoutes')(app, { rateLimit, endPersons: store, endLibrary: deps.endLibrary, endTrain, access: endUmbral, withPerson, secure, pageLimiter, authLimiter, verifyPassword, businessView: deps.libraryBusinessView }) : null;
    // «Sigue sin jornada» (Daniel, 2026-12-23): los avisos del Checador para la campana y el teléfono
    const checadorAlerts = require('./endChecadorAlerts')({ personal: endChecadorPersonal, access: endUmbral, biz: endTrain ? endTrain.biz : null, pushDevices: (id) => store.pushDevices(id), team: endChecadorTeam });
    // Lo pendiente de todos los servicios y lo nuevo de Novedades (Daniel, 2026-12-24; endPendingAlerts.js)
    const pendingAlerts = require('./endPendingAlerts')({ invite: deps.endInvite, access: endUmbral, calendarRoutes, trainRoutes, finance: endFinance, invoices: endInvoices, opp: endOpportunities, news: endNews, bizNews: deps.endBizNews, people: store, ecApi, updates: endUpdates, pushDevices: (id) => store.pushDevices(id) });
    const noticesRoutes = require('./endNoticesRoutes')(app, { pendingAlerts, checadorAlerts, shopRoutes: finance ? finance.shop : null, rateLimit, endPersons: store, endCustomers, ecApi, learnRoutes, offerRoutes, spaceRoutes, noteRoutes, ticketRoutes, umbralRoutes, soonRoutes, datesRoutes, phrasesRoutes, calendarRoutes, trainRoutes, connectRoutes, withPerson, secure, pageLimiter });
    // La pestaña «Actividad» (2026-12-14): el historial de la persona; junta lo de todos los servicios de arriba. Sus rutas /api/public/mi/activity* viven en endActivityRoutes.js
    // Notificaciones del teléfono (Daniel, 2026-12-14): avisos que llegan aunque la app esté cerrada, con su nivel por tipo y horario sin avisos; sus rutas /api/public/mi/push* y el envío viven en endPersonsPush.js
    const endPriority = require('./db').endPriority; // la importancia que la persona elige en cada renglón del Inicio (Hoy · Mañana · Lo próximo): sus rutas /api/public/mi/priority viven en endPriorityRoutes.js; los avisos de lo Urgente (endPersonsPush.js) usan sus reglas
    const pushRoutes = require('./endPersonsPush')(app, { rateLimit, endPersons: store, noticesRoutes, calendarRoutes, endPriority, endChecadorPersonal, withPerson, secure, pageLimiter, logAct });
    if (endActivity) activityApi = require('./endActivityRoutes')(app, { trainRoutes, endActivity, endInvoices, endUpdates, phrasesRoutes, noticesRoutes, spaceRoutes, learnRoutes, offerRoutes, ecApi, access: endUmbral, endConnect, chkpRoutes, chktRoutes, endChecadorTeam, endActivityPrefs, rateLimit, withPerson, secure, pageLimiter });

    // El nombre e ÍCONO propios de la pantalla de inicio (Daniel, 2026-12-12): sus rutas (/api/public/mi/icon, /mi/i/<token>/… y /mi/m/<token>.webmanifest) viven en endPersonIconRoutes.js
    const iconRoutes = endPersonIcon ? require('./endPersonIconRoutes')(app, { rateLimit, endPersonIcon, withPerson, secure, PUBLIC_DIR, fs, path, logAct }) : null;

    // Mi perfil › «Sobre mí» (Perfil único, Daniel 2026-12-20): sus rutas /api/public/mi/about* viven en endPersonAboutRoutes.js (solo la propia persona lo lee y lo escribe)
    const aboutRoutes = endPersonAbout ? require('./endPersonAboutRoutes')(app, { rateLimit, endPersonAbout, endActivityPrefs, endPriority, endSoon, withPerson, secure, persons: store, verifyPassword, logAct }) : null;
    if (endPriority) require('./endPriorityRoutes')(app, { rateLimit, endPriority, withPerson, secure });

    // DEMO de Umbral (2026-12-21): «Probar demo» en la pantalla de entrada; sus rutas /api/public/mi/demo* viven en endDemo.js
    require('./endDemo')(app, { rateLimit, store, secure, withPerson, newDemoSession, hashPassword, endFinance, endNotes, endCalendar, endTrain, endDates, logAct });

    app.post('/api/public/mi/register', authLimiter, secure, async (req, res) => {
        const body = req.body || {};
        const name = typeof body.name === 'string' ? ep.oneLine(body.name) : '';
        const phone = ec.cleanPhone(asText(body.phone)); const pin = asText(body.pin);
        if (!name || ep.chars(name) > ep.NAME_MAX) return res.status(400).json({ code: 'NAME', message: MESSAGES.NAME });
        if (!ec.validPhone(phone)) return res.status(400).json({ code: 'PHONE', message: MESSAGES.PHONE });
        if (!ec.validPin(pin)) return res.status(400).json({ code: 'PIN', message: MESSAGES.PIN });
        if (store.findByPhone(phone)) return res.status(409).json({ code: 'PHONE_TAKEN' });
        const made = store.createPerson({ name, phone, pinHash: await hashPassword(pin) });
        if (made.error) return res.status(409).json({ code: 'PHONE_TAKEN' });
        logAct(made.person.id, 'account_created');
        if (deps.endInvite) { try { deps.endInvite.link(made.person.id, body.invite); } catch (e) { console.error('[invitar]', e && e.message); } } // llegó con el enlace de alguien
        res.status(201).json(newSession(made.person, req));
    });
    app.post('/api/public/mi/login', authLimiter, secure, async (req, res) => {
        const body = req.body || {};
        const phone = ec.cleanPhone(asText(body.phone)); const pin = asText(body.pin);
        if (!ec.validPhone(phone) || !ec.validPin(pin)) return res.status(401).json({ code: 'BAD_CREDENTIALS' });
        const person = store.findByPhone(phone);
        // Un celular sin cuenta, un PIN equivocado, un PIN temporal usado, vencido o cerrado: la MISMA respuesta y el mismo trabajo (dos comparaciones), así no se sabe qué celulares tienen cuenta ni cuáles tienen un restablecimiento
        if (!person) { await verifyPassword(pin, await getDummyHash()); await verifyPassword(pin, await getDummyHash()); return res.status(401).json({ code: 'BAD_CREDENTIALS' }); }
        if (store.isLocked(person)) return res.status(429).json({ code: 'LOCKED', until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            // ¿es el PIN TEMPORAL que le dio soporte? Vale UNA vez y mientras no venza; entra obligada a elegir un PIN nuevo
            const live = store.getLiveTempHash(person.id);
            const tempMatches = await verifyPassword(pin, live ? live.hash : await getDummyHash());
            // (con el PIN temporal no se pregunta: soporte ya cerró TODAS sus sesiones al restablecerlo, así que no hay otra que desplazar)
            if (live && tempMatches && store.consumeTempPin(person.id, live.id)) return res.json(newSession(store.getPerson(person.id), req));
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) { pushRoutes.notifySecurity(person.id, 'locked'); return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil }); }
            return res.status(401).json({ code: 'BAD_CREDENTIALS', attemptsLeft: Math.max(0, ep.PIN_MAX_FAILS - after.failedAttempts) });
        }
        // SESIÓN ÚNICA (Daniel, 2026-12-22): hasta aquí ya se comprobaron celular y PIN, así que el aviso «ya tienes Umbral abierto en otro aparato» solo sale DESPUÉS: nunca ayuda a adivinar un PIN ni a saber qué celulares tienen cuenta.
        // Si hay otra sesión viva y la persona no confirmó (replaceSession: true, repitiendo celular y PIN) se contesta 409 SIN crear sesión y sin tocar nada (ni la otra sesión ni el contador de intentos). La demo queda exenta.
        // sessionPrompt: true = «esta pantalla sabe enseñar el aviso» (la de ahora lo manda siempre). Una página vieja que no lo manda no sabría qué hacer con un 409 y se quedaría sin poder entrar: a esa la sesión nueva la reemplaza directo.
        const other = person.isDemo ? null : store.liveOtherSession(person.id);
        if (other && body.sessionPrompt === true && body.replaceSession !== true) return res.status(409).json({ code: 'SESSION_EXISTS', message: MESSAGES.SESSION_EXISTS, other: { browser: other.browser, os: other.os, lastSeenAt: other.lastSeenAt } });
        store.resetFailedLogin(person);
        store.closePendingResets(person.id, 'old_pin'); // encontró su PIN de siempre: el temporal que estuviera vigente ya no hace falta
        pushRoutes.notifySecurity(person.id, 'new_device'); // sus otros teléfonos con avisos se enteran de que entraron a su cuenta (el desplazado también: aún no se le cierra)
        if (other) store.revokeBusinessSessions(person.id); // el aparato que se desplaza no se queda con negocios abiertos (igual que al cambiar el PIN)
        res.json(newSession(person, req));
    });
    // ¿Mi sesión sigue valiendo? La página lo pregunta cada minuto mientras se ve (y al volver a la app) para enterarse pronto de que otro aparato entró con su cuenta. No renueva ni cuenta como actividad; con la sesión bloqueada también contesta (no abre ningún dato).
    app.get('/api/public/mi/session-status', pageLimiter, secure, (req, res, next) => { req.miNoTouch = true; next(); }, authPersonLocked, (req, res) => res.json({ ok: true }));
    app.post('/api/public/mi/logout', pageLimiter, secure, (req, res) => { const token = bearer(req); if (token) { store.deleteSession(token); store.pruneOrphanPush(); } res.json({ ok: true }); });
    app.get('/api/public/mi/me', pageLimiter, secure, authPerson, (req, res) => res.json(meBody(req.mi.person)));
    // «Acepto» (Privacidad y términos, Pieza 2): el mismo trato que en la Web, para la persona de Umbral. GET = qué falta y qué ya aceptó (con la fecha); POST = aceptar TODO lo que falta con las versiones vigentes (409 STALE si SGN publicó otra
    // mientras leía; 409 INCOMPLETE si faltó una casilla). Una demo no acepta nada (nunca se le pide).
    const LEGAL_MSG = { NOTHING_PENDING: 'No tienes nada pendiente por aceptar.', BAD_REQUEST: 'La petición no es válida.', INCOMPLETE: 'Falta aceptar uno de los textos.', STALE: 'Los textos cambiaron mientras los leías: léelos de nuevo.' };
    app.get('/api/public/mi/legal', pageLimiter, secure, withPerson, (req, res) => {
        if (req.mi.person.isDemo) return res.json({ enabled: false, pending: [], accepted: [] });
        res.json(legalAccept.stateFor(require('./db'), 'person', req.mi.person.id));
    });
    app.post('/api/public/mi/legal/accept', authLimiter, secure, withPerson, (req, res) => {
        const result = legalAccept.accept(require('./db'), 'person', req.mi.person.id, (req.body || {}).accept, 'mi');
        if (result.error) return res.status(result.code === 'BAD_REQUEST' ? 400 : 409).json({ code: result.code, message: LEGAL_MSG[result.code] || 'No se pudo guardar.', pending: result.pending });
        res.json({ accepted: result.accepted, ...legalAccept.stateFor(require('./db'), 'person', req.mi.person.id) });
    });
    // Elegir el PIN nuevo tras entrar con el PIN temporal. Solo vale para quien está obligado (409 si no); no pide el viejo porque no lo tiene. Se cierran sus OTROS aparatos y el temporal vigente.
    app.post('/api/public/mi/pin', authLimiter, secure, authPerson, async (req, res) => {
        if (!req.mi.person.mustChangePin) return res.status(409).json({ code: 'NOT_REQUIRED' });
        const pin = asText((req.body || {}).newPin);
        if (!ec.validPin(pin)) return res.status(400).json({ code: 'PIN', message: MESSAGES.PIN });
        const updated = store.setNewPin(req.mi.person.id, await hashPassword(pin), req.mi.sessionToken);
        logAct(req.mi.person.id, 'pin_set');
        pushRoutes.notifySecurity(req.mi.person.id, 'pin_changed');
        res.json(meBody(updated));
    });
    // «Yo › Seguridad» (Daniel, 2026-12-13): cambiar el PIN por voluntad propia. Pide el PIN ACTUAL; un actual equivocado cuenta para el mismo bloqueo temporal que /login (mismos intentos y mismo aviso).
    // Al cambiarlo se cierran los OTROS aparatos (igual que al elegir el PIN nuevo tras un restablecimiento) y las sesiones de negocios que /mi abrió. Responde con la cuenta, como /pin.
    app.post('/api/public/mi/pin/change', authLimiter, secure, withPerson, async (req, res) => {
        const person = req.mi.person; const body = req.body || {};
        const current = asText(body.currentPin); const next = asText(body.newPin);
        if (!ec.validPin(next)) return res.status(400).json({ code: 'PIN', message: MESSAGES.PIN });
        if (store.isLocked(person)) return res.status(429).json({ code: 'LOCKED', until: person.lockedUntil });
        const right = ec.validPin(current) ? await verifyPassword(current, person.pinHash) : (await verifyPassword('0000', await getDummyHash()), false);
        if (!right) {
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) { pushRoutes.notifySecurity(person.id, 'locked'); return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil }); }
            return res.status(401).json({ code: 'BAD_PIN', attemptsLeft: Math.max(0, ep.PIN_MAX_FAILS - after.failedAttempts) });
        }
        if (current === next) return res.status(400).json({ code: 'PIN_SAME' });
        const updated = store.setNewPin(person.id, await hashPassword(next), req.mi.sessionToken);
        store.revokeBusinessSessions(person.id);
        logAct(person.id, 'pin_changed');
        pushRoutes.notifySecurity(person.id, 'pin_changed');
        res.json(meBody(updated));
    });
    // «Yo › Seguridad»: cerrar la sesión en todos los OTROS aparatos de ESTA persona (el actual se queda). También se cierran las sesiones de negocios que /mi abrió: nadie queda dentro con un aparato que ya no es tuyo.
    app.post('/api/public/mi/sessions/others', authLimiter, secure, withPerson, (req, res) => {
        const closed = store.deleteAllSessions(req.mi.person.id, req.mi.sessionToken);
        store.pruneOrphanPush(); // los otros aparatos dejan de recibir avisos
        store.revokeBusinessSessions(req.mi.person.id);
        logAct(req.mi.person.id, 'sessions_closed', { n: Number(closed) || 0 });
        res.json({ ok: true, closed });
    });
    // «Cuenta › Seguridad › Tiempo de inactividad» (Daniel, 2026-12-14): la persona elige a los cuántos minutos sin usar la app se le avisa y cada cuánto se le pide el PIN de nuevo. El servidor valida los topes (ver endPersons.js).
    app.put('/api/public/mi/lock-settings', pageLimiter, secure, withPerson, (req, res) => {
        const read = ep.readLockSettings(req.body);
        if (read.error) return res.status(400).json({ code: read.error });
        const updated = store.setLockSettings(req.mi.person.id, read);
        logAct(req.mi.person.id, 'lock_settings', { idle: updated.idleMin, again: updated.askAgainMin });
        res.json(meBody(updated));
    });
    // «Ayuda y soporte» (Daniel, 2026-12-14): la persona vio (o se saltó) un recorrido. Solo acepta los ids de ep.TOUR_IDS; el resto se ignora sin error para no romper una versión vieja de la página.
    app.put('/api/public/mi/tours', pageLimiter, secure, withPerson, (req, res) => {
        const id = req.body && typeof req.body.id === 'string' ? req.body.id : '';
        if (!ep.TOUR_IDS.includes(id)) return res.status(400).json({ code: 'TOUR' });
        res.json(meBody(store.markTourSeen(req.mi.person.id, id)));
    });
    // Bloquear ESTE aparato (la inactividad la dispara la página; también se puede a propósito): la sesión se conserva pero ya no abre ningún dato hasta escribir el PIN. Las sesiones de negocios que /mi abrió se cierran.
    app.post('/api/public/mi/lock', pageLimiter, secure, authPersonLocked, (req, res) => {
        store.lockSession(req.mi.sessionToken);
        store.revokeBusinessSessions(req.mi.person.id);
        res.json({ ok: true });
    });
    // Desbloquear con el PIN (solo el PIN: el celular ya lo sabe la sesión). Un PIN equivocado cuenta para el mismo bloqueo temporal que /login y /pin/change (mismos intentos y mismo aviso). Escribirlo bien reinicia la cuenta del tiempo.
    app.post('/api/public/mi/unlock', authLimiter, secure, authPersonLocked, async (req, res) => {
        const person = req.mi.person;
        if (store.isLocked(person)) return res.status(429).json({ code: 'LOCKED', until: person.lockedUntil });
        const pin = asText((req.body || {}).pin);
        const right = ec.validPin(pin) ? await verifyPassword(pin, person.pinHash) : (await verifyPassword('0000', await getDummyHash()), false);
        if (!right) {
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) { pushRoutes.notifySecurity(person.id, 'locked'); return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil }); }
            return res.status(401).json({ code: 'BAD_PIN', attemptsLeft: Math.max(0, ep.PIN_MAX_FAILS - after.failedAttempts) });
        }
        store.resetFailedLogin(person);
        store.unlockSession(req.mi.sessionToken);
        res.json(meBody(store.getPerson(person.id)));
    });

    // ---- personalizar: solo lo que viene, ya validado en el servidor ----
    app.put('/api/public/mi/me', pageLimiter, secure, withPerson, (req, res) => {
        const person = req.mi.person;
        const read = ep.readProfile(req.body, store.listLinks(person.id).map((l) => l.id));
        if (read.code) return res.status(400).json({ code: read.code });
        if (!Object.keys(read.fields).length) return res.status(400).json({ code: 'NOTHING' });
        const f = read.fields;
        const updated = store.updateProfile(person.id, f);
        // Actividad (2026-12-21): «cambiaste tu perfil» (nombre, apodo, saludo) y «cambiaste el nombre de tu app»; solo si de verdad cambió algo (la app manda el formulario completo)
        if (['name', 'nickname', 'greeting'].some((k) => f[k] !== undefined && f[k] !== person[k])) logAct(person.id, 'profile_basic');
        if (f.appName !== undefined && f.appName !== person.appName) logAct(person.id, 'app_renamed');
        res.json(meBody(updated));
    });

    // ---- Mis fotos guardadas (Daniel, 2026-12-14): lo que la persona usó antes queda guardado (hasta ep.PHOTO_SAVED_MAX, fotos y avatares) para volver a ponerlo. Solo la persona lo ve: ninguna ruta de negocio o de trabajo lo lee. ----
    const makeThumb = (buf) => require('sharp')(buf).resize(ep.PHOTO_THUMB, ep.PHOTO_THUMB, { fit: 'cover', position: 'centre' }).jpeg({ quality: 80 }).toBuffer();
    async function adoptCurrentPhoto(personId) {
        if (!store.photoNeedsAdopt(personId)) return;
        const cur = store.getPhoto(personId);
        if (!cur) return;
        try { store.adoptCurrentPhoto(personId, await makeThumb(cur.data)); } catch { /* sin miniatura no se guarda: la foto actual sigue como está */ }
    }

    // ---- foto: solo de la persona; el servidor la revisa (imagen de verdad, hasta 5 MB), la recorta cuadrada de 512 px y la guarda en JPEG sin los datos ocultos de la cámara ----
    app.put('/api/public/mi/photo', photoLimiter, secure, withPerson, async (req, res) => {
        const parsed = ep.parsePhoto((req.body || {}).image);
        if (!parsed) return res.status(400).json({ code: 'PHOTO' });
        // «Crear mi avatar»: el dibujo llega como imagen igual que una foto; avatarCfg (opcional) son las opciones con que se armó. Una foto normal no la lleva y limpia la de un avatar anterior.
        const avatarCfg = ep.readAvatarCfg((req.body || {}).avatarCfg);
        if (avatarCfg === null) return res.status(400).json({ code: 'AVATAR' });
        let data; let thumb;
        try {
            data = await require('sharp')(parsed.data, { limitInputPixels: 50e6, failOn: 'error' }).rotate().resize(ep.PHOTO_SIDE, ep.PHOTO_SIDE, { fit: 'cover', position: 'centre' }).flatten({ background: '#ffffff' }).jpeg({ quality: 86 }).toBuffer();
            thumb = await makeThumb(data);
        } catch { return res.status(400).json({ code: 'PHOTO' }); }
        await adoptCurrentPhoto(req.mi.person.id); // la que se veía antes (si era de antes de «Mis fotos guardadas») entra a la lista y no se pierde
        const saved = store.savePhoto(req.mi.person.id, { mime: 'image/jpeg', data, thumb, avatarCfg });
        logAct(req.mi.person.id, 'photo_set');
        res.json(meBody(saved));
    });
    app.delete('/api/public/mi/photo', pageLimiter, secure, withPerson, (req, res) => { const left = store.removePhoto(req.mi.person.id); logAct(req.mi.person.id, 'photo_removed'); res.json(meBody(left)); });
    app.get('/api/public/mi/photo', pageLimiter, secure, withPerson, (req, res) => {
        const photo = store.getPhoto(req.mi.person.id);
        if (!photo) return res.status(404).json({ code: 'NO_PHOTO' });
        res.json({ image: `data:${photo.mime};base64,${Buffer.from(photo.data).toString('base64')}` });
    });

    app.get('/api/public/mi/photos', pageLimiter, secure, withPerson, async (req, res) => {
        await adoptCurrentPhoto(req.mi.person.id);
        const photos = store.listSavedPhotos(req.mi.person.id).map((r) => ({ id: r.id, image: `data:image/jpeg;base64,${Buffer.from(r.thumb).toString('base64')}`, kind: r.isAvatar ? 'avatar' : 'photo', createdAt: r.createdAt, inUse: r.inUse }));
        res.json({ photos, max: ep.PHOTO_SAVED_MAX });
    });
    app.post('/api/public/mi/photos/:id/use', photoLimiter, secure, withPerson, (req, res) => {
        const out = store.useSavedPhoto(req.mi.person.id, req.params.id);
        if (out.error) return res.status(404).json({ code: out.error });
        logAct(req.mi.person.id, 'photo_set');
        res.json(meBody(out.person));
    });
    app.delete('/api/public/mi/photos/:id', photoLimiter, secure, withPerson, (req, res) => {
        const out = store.deleteSavedPhoto(req.mi.person.id, req.params.id);
        if (out.error) return res.status(out.error === 'IN_USE' ? 409 : 404).json({ code: out.error });
        logAct(req.mi.person.id, 'photo_deleted');
        res.json({ ok: true });
    });

    // ---- directorio: SOLO los negocios que prendieron «Aparecer en Mi cartera» (nombre y giro) y que están disponibles; los que ya tiene ligados no salen ----
    app.get('/api/public/mi/directory', pageLimiter, secure, withPerson, (req, res) => {
        const q = ep.oneLine(String(req.query.q || '')).toLowerCase().slice(0, 40);
        const linked = new Set(store.listLinks(req.mi.person.id).map((l) => l.clientId));
        const out = [];
        for (const s of endCustomers.listListed()) {
            if (linked.has(s.clientId)) continue;
            const view = ecApi.viewOf(s.token);
            if (!view || (q && !view.name.toLowerCase().includes(q))) continue;
            out.push({ code: s.token, name: view.name, giro: s.giro, giroLabel: giroLabels(s.giro) });
        }
        out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        res.json({ businesses: out.slice(0, ep.DIRECTORY_MAX) });
    });

    // ---- «ALIADOS» (Daniel, 2026-12-15): los negocios de SGN que prendieron «Aparecer en Mi cartera» y los servicios que tienen activos (nombre, duración y precio: lo mismo que ya ve cualquiera que abre su página /n/<clave>). ----
    // Solo salen los negocios disponibles que ofrecen al menos un servicio. Si la persona ya está ligada a un negocio, sale su `linkId` (y no su código) para abrirlo; si no, sale su código, que es el mismo que ya manda el directorio.
    // La persona los PIDE con el mismo vínculo de siempre (POST /links, que no pide PIN cuando el negocio todavía no la tiene) y luego abre la agenda del negocio con el servicio escogido: ahí se confirma la cita. Aquí no se cobra nada.
    app.get('/api/public/mi/allies', pageLimiter, secure, withPerson, (req, res) => {
        const linked = new Map(store.listLinks(req.mi.person.id).map((l) => [l.clientId, l]));
        const out = [];
        for (const s of endCustomers.listListed()) {
            const view = ecApi.viewOf(s.token);
            if (!view) continue;
            const services = endCustomers.listServices(s.clientId, { onlyActive: true }).slice(0, 20).map((x) => ({ id: x.id, name: x.name, durationMin: x.durationMin, price: x.price }));
            if (!services.length) continue;
            const link = linked.get(s.clientId);
            // Ofertas de mis aliados: quien ya está ligada ve TODAS las ofertas activas del negocio que puede usar; quien no, solo las marcadas «también en Descubre»
            const offers = endOffers ? endOffers.listPublic(s.clientId, link ? { personId: req.mi.person.id, customerId: link.customerId } : { personId: req.mi.person.id, discover: true }) : [];
            out.push({
                offers, code: link ? '' : s.token, linkId: link ? link.id : null, name: view.name, shortName: view.shortName, giro: s.giro, giroLabel: giroLabels(s.giro),
                primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '', currency: endCustomers.currencyOf(s.clientId), services,
            });
        }
        out.sort((a, b) => a.name.localeCompare(b.name, 'es'));

        // «MIS ALIADOS» (Daniel, 2026-12-16): lo que la persona lleva con CADA negocio al que ya está ligada, con datos que SGN ya guarda: la próxima cita, desde cuándo es cliente, sus visitas (citas hechas), la última y la que más pide,
        // los servicios activos con su precio, las últimas citas y «lo de la última vez» para pedirlo de nuevo en un toque. Todo sale de SU propio registro de cliente en ese negocio (nunca de otros clientes).
        // La marca y el nombre del negocio ya los trae /me (links); aquí solo va lo que cambia con el tiempo. Un negocio que ya no está disponible simplemente no sale.
        const nowMs = Date.now(); const mine = [];
        // «Este mes»: el mes y la zona horaria los manda la app (?m=2026-12&tz=360, con tz = new Date().getTimezoneOffset()); sin ellos, el mes de hoy en UTC. Los límites van en ISO, que es como se guardan las citas.
        const tzo = /^-?\d{1,3}$/.test(String(req.query.tz || '')) && Math.abs(Number(req.query.tz)) <= 840 ? Number(req.query.tz) : 0;
        const mq = /^(20\d\d)-(0[1-9]|1[0-2])$/.exec(String(req.query.m || ''));
        const base = new Date(nowMs - tzo * 60000); const my = mq ? Number(mq[1]) : base.getUTCFullYear(); const mm = mq ? Number(mq[2]) - 1 : base.getUTCMonth();
        const monthAt = (y, m) => ec.isoFromMs(Date.UTC(y, m, 1) + tzo * 60000);
        const bounds = { thisFrom: monthAt(my, mm), nextFrom: monthAt(my, mm + 1), prevFrom: monthAt(my, mm - 1) };
        const marks = store.getMarks(req.mi.person.id); const sinceIso = ec.isoFromMs(nowMs - ep.RECURRENT_DAYS * 86400000); // la estrella y la clasificación propias de cada negocio; «recurrente» cuenta las visitas de los últimos 90 días
        const brief = (a) => ({ id: a.id, status: a.status, date: a.date, time: a.time, startsAt: a.startsAt, serviceName: a.serviceName, staffName: a.staffName, siteName: a.siteName });
        for (const link of store.listLinks(req.mi.person.id)) {
            const view = ecApi.viewOfClient(link.clientId);
            const customer = view ? endCustomers.getCustomer(link.clientId, link.customerId) : null;
            if (!view || !customer) continue;
            const { upcoming, past } = endCustomers.listCustomerAppointments(link.clientId, link.customerId, nowMs);
            const stats = endCustomers.customerStats(link.clientId, link.customerId, sinceIso);
            const month = endCustomers.customerMonthStats(link.clientId, link.customerId, bounds);
            const mk = marks.get(link.id) || { favorite: false, classId: null };
            const services = endCustomers.listServices(link.clientId, { onlyActive: true }).slice(0, 20).map((x) => ({ id: x.id, name: x.name, durationMin: x.durationMin, price: x.price }));
            const lastSvcId = stats.last ? (stats.last.finalServiceId || stats.last.serviceId || 0) : 0;
            const again = lastSvcId ? services.find((x) => x.id === lastSvcId) : null; // solo si ese servicio todavía existe y está activo
            mine.push({
                offers: endOffers ? endOffers.listPublic(link.clientId, { personId: req.mi.person.id, customerId: link.customerId }) : [], ended: endOffers ? endOffers.listEnded(link.clientId) : [], linkId: link.id, since: customer.createdAt || link.createdAt || '', currency: endCustomers.currencyOf(link.clientId),
                visits: stats.visits, lastDate: stats.last ? stats.last.date : '', favorite: stats.favorite ? stats.favorite.name : '',
                starred: mk.favorite, classId: mk.classId, recent: stats.recent, recurrent: stats.recent >= ep.RECURRENT_VISITS,
                again: again ? { serviceId: again.id, name: again.name, price: again.price, durationMin: again.durationMin, staffId: stats.last.staffId || 0, staffName: stats.last.staffName || '' } : null,
                next: upcoming.length ? brief(upcoming[0]) : null, upcoming: upcoming.length, soon: upcoming.slice(0, 3).map(brief), month,
                history: past.filter((a) => a.status === 'done' || a.status === 'cancelled').slice(0, 5).map(brief), services,
            });
        }
        res.json({ allies: out.slice(0, ep.DIRECTORY_MAX), mine, classes: store.listClasses(req.mi.person.id) });
    });

    // ---- «MIS ALIADOS» (Daniel, 2026-12-16): la estrella (favorito) y la clasificación PROPIA de cada negocio. Es privado de la persona: el negocio no lo ve ni lo puede leer; se guarda en su cuenta y vale en todos sus aparatos. ----
    // Las clasificaciones: nombre de 1 a 24 letras y un color de la paleta (1 a 6); hasta 12 por persona. Crear una que ya existe (mismo nombre) devuelve la misma. Quitar una deja sin clasificar a los negocios que la tenían.
    const classesBody = (personId, extra) => ({ classes: store.listClasses(personId), ...extra });
    app.post('/api/public/mi/classes', pageLimiter, secure, withPerson, (req, res) => {
        const r = ep.readClassBody(req.body);
        if (r.code) return res.status(400).json({ code: r.code });
        const out = store.addClass(req.mi.person.id, r.fields.name, r.fields.color);
        if (out.error) return res.status(409).json({ code: 'CLASS_TOO_MANY' });
        res.json(classesBody(req.mi.person.id, { class: out.class, already: !!out.already }));
    });
    app.put('/api/public/mi/classes/:id', pageLimiter, secure, withPerson, (req, res) => {
        const r = ep.readClassBody(req.body, { partial: true });
        if (r.code) return res.status(400).json({ code: r.code });
        if (!Object.keys(r.fields).length) return res.status(400).json({ code: 'CLASS' });
        const out = store.updateClass(req.mi.person.id, req.params.id, r.fields);
        if (out.error === 'NOT_FOUND') return res.status(404).json({ code: 'NOT_FOUND' });
        if (out.error) return res.status(409).json({ code: 'CLASS_EXISTS' });
        res.json(classesBody(req.mi.person.id, { class: out.class }));
    });
    app.delete('/api/public/mi/classes/:id', pageLimiter, secure, withPerson, (req, res) => {
        const out = store.deleteClass(req.mi.person.id, req.params.id);
        if (out.error) return res.status(404).json({ code: 'NOT_FOUND' });
        res.json(classesBody(req.mi.person.id, { ok: true }));
    });
    app.put('/api/public/mi/links/:id/mark', pageLimiter, secure, withPerson, (req, res) => {
        const b = req.body;
        if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ code: 'MARK' });
        const fields = {};
        if (b.favorite !== undefined) { if (typeof b.favorite !== 'boolean') return res.status(400).json({ code: 'MARK' }); fields.favorite = b.favorite; }
        if (b.classId !== undefined) { if (b.classId !== null && !(Number.isInteger(b.classId) && b.classId > 0)) return res.status(400).json({ code: 'MARK' }); fields.classId = b.classId; }
        if (!Object.keys(fields).length) return res.status(400).json({ code: 'MARK' });
        const out = store.setMark(req.mi.person.id, req.params.id, fields);
        if (out.error === 'NOT_FOUND') return res.status(404).json({ code: 'NOT_FOUND' });
        if (out.error) return res.status(400).json({ code: 'NO_CLASS' });
        res.json({ mark: out.mark });
    });

    // ---- vincular un negocio (por su código o la dirección de su QR) ----
    // Si el negocio NO tiene ese celular, se crea su cliente final (con tu nombre real y el mismo PIN de tu cuenta). Si YA lo tiene, se exige el PIN que tenías EN ESE negocio: nunca se unen solos.
    // Todo lo que falla contesta lo mismo (LINK_FAILED): no se dice si el código no sirve, si el negocio no está disponible, si el celular ya existe ahí o si el PIN estaba mal.
    app.post('/api/public/mi/links', authLimiter, secure, withPerson, async (req, res) => {
        const person = req.mi.person; const body = req.body || {};
        const fail = () => res.status(400).json({ code: 'LINK_FAILED' });
        const token = ep.parseBusinessCode(body.code);
        const view = token ? ecApi.viewOf(token) : null;
        if (!view) return fail();
        const clientId = view.clientId;
        const already = store.findLinkByClient(person.id, clientId);
        if (already) return res.json({ link: linkBody(already), already: true, ...meBody(person) }); // vincular dos veces no duplica nada
        if (store.listLinks(person.id).length >= ep.MAX_LINKS) return res.status(409).json({ code: 'TOO_MANY' });
        const pin = asText(body.pin);
        const customer = endCustomers.findCustomerByPhone(clientId, person.phone);
        let customerId;
        if (customer) {
            if (endCustomers.isLocked(customer)) { await verifyPassword(pin || '0000', await getDummyHash()); return fail(); }
            if (!ec.validPin(pin)) { await verifyPassword('0000', await getDummyHash()); return fail(); }
            if (!(await verifyPassword(pin, customer.pinHash))) { endCustomers.registerFailedLogin(customer); return fail(); } // el PIN incorrecto cuenta para el bloqueo de ese negocio
            endCustomers.resetFailedLogin(customer);
            customerId = customer.id;
        } else {
            const made = endCustomers.createCustomer(clientId, { name: person.name, phone: person.phone, pinHash: person.pinHash });
            if (made.error) return fail();
            customerId = made.customer.id;
        }
        const added = store.addLink(person.id, clientId, customerId);
        if (added.error === 'TOO_MANY') return res.status(409).json({ code: 'TOO_MANY' });
        if (added.error) return fail();
        res.status(201).json({ link: linkBody(added.link), already: false, ...meBody(person) });
    });
    // Quitar un servicio: solo se desliga de tu cartera. El cliente del negocio, sus citas y sus datos se quedan donde están.
    app.delete('/api/public/mi/links/:id', pageLimiter, secure, withPerson, (req, res) => {
        const out = store.removeLink(req.mi.person.id, req.params.id);
        if (out.error) return res.status(404).json({ code: 'NOT_FOUND' });
        // Actividad: el negocio quitado deja su rastro (la hora en que se ligó y la de ahora); la fila de «ligado» desaparece con el vínculo
        let bizName = '';
        try { const v = ecApi.viewOfClient(out.link.clientId); bizName = v && v.name ? v.name : ''; } catch { /* sin nombre */ }
        logAct(req.mi.person.id, 'biz_linked', { name: bizName }, out.link.createdAt);
        logAct(req.mi.person.id, 'biz_unlinked', { name: bizName });
        res.json({ ok: true, ...meBody(store.getPerson(req.mi.person.id)) });
    });
    // Abrir un servicio: se acuña la sesión del cliente ligado y se abre su app (/n/<clave>) ya con sesión. La app del negocio sigue funcionando sola con su QR.
    app.post('/api/public/mi/links/:id/open', pageLimiter, secure, withPerson, (req, res) => {
        const link = store.getLink(req.mi.person.id, req.params.id);
        if (!link) return res.status(404).json({ code: 'NOT_FOUND' });
        const view = ecApi.viewOfClient(link.clientId);
        const customer = view ? endCustomers.getCustomer(link.clientId, link.customerId) : null;
        if (!view || !customer) return res.status(404).json({ code: 'NOT_AVAILABLE' });
        res.json({ url: `/n/${view.settings.token}`, session: { token: store.mintBusinessSession(req.mi.person.id, link.clientId, customer.id), name: customer.name, phone: ec.showPhone(customer.phone) } });
    });

    // «Ver como cliente» (Servicios, parte 1 «Mi negocio»): el DUEÑO entra a la página de cliente de SU negocio solo para mirarla. Se vuelve a comprobar aquí que el negocio es suyo (no se confía en lo que mande la página).
    // No acuña ninguna sesión de cliente ni toca nada del negocio: devuelve solo la dirección pública /n/<clave>; la página de cliente se pone en modo «solo mirar» con datos de ejemplo (sesión de esa pestaña) y no manda nada con sesión.
    app.post('/api/public/mi/owned/:clientId/preview', pageLimiter, secure, withPerson, (req, res) => {
        const id = Number(req.params.clientId);
        const mine = Number.isInteger(id) ? ownedBody(req.mi.person).find((b) => b.clientId === id) : null;
        const view = mine ? ecApi.viewOfClient(id) : null;
        if (!view) return res.status(404).json({ code: 'NOT_FOUND' });
        res.json({ url: `/n/${view.settings.token}` });
    });

    // ---- «Lo que sigue»: las próximas citas de TODOS los negocios ligados (lo mismo que cada negocio le enseña a su cliente: día, hora, servicio y estado) ----
    app.get('/api/public/mi/next', pageLimiter, secure, withPerson, (req, res) => {
        const nowMs = Date.now(); const out = [];
        for (const link of store.listLinks(req.mi.person.id)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (!view) continue;
            endCustomers.listCustomerAppointments(link.clientId, link.customerId, nowMs).upcoming.forEach((a) => out.push({
                linkId: link.id, businessName: view.name, appointmentId: a.id, status: a.status, date: a.date, time: a.time, endTime: a.endTime, serviceName: a.serviceName, siteName: a.siteName, startsAt: a.startsAt,
            }));
        }
        out.sort((a, b) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : 0));
        res.json({ next: out.slice(0, 10).map(({ startsAt, ...rest }) => rest) });
    });

    // ---- borrar mi cuenta: la persona, su foto, sus preferencias, sus sesiones y sus vínculos. Los clientes de cada negocio se quedan como estaban. Pide el PIN. ----
    app.delete('/api/public/mi/me', authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!ec.validPin(pin)) return res.status(400).json({ code: 'PIN' });
        const person = req.mi.person;
        if (store.isLocked(person)) return res.status(429).json({ code: 'LOCKED', until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) return res.status(429).json({ code: 'LOCKED', until: after.lockedUntil });
            return res.status(401).json({ code: 'BAD_CREDENTIALS' });
        }
        // los archivos de Capacitación (R2): se anotan las llaves ANTES de borrar la cuenta (la base se las lleva en cascada) y luego se quitan del almacenamiento, sin esperar
        const fileKeys = endTrain && endTrain.fileKeysOf ? endTrain.fileKeysOf(person.id) : [];
        store.deletePerson(person.id);
        if (fileKeys.length && require('./r2').isConfigured()) require('./r2').deleteKeys(fileKeys).catch((e) => console.error('Borrar cuenta: no se pudieron borrar archivos', e && e.message));
        res.json({ ok: true });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });

    const timer = setInterval(() => { try { store.purgeExpiredSessions(); store.purgeExpiredResets(); } catch { /* se reintenta en una hora */ } }, 3600 * 1000);
    if (timer.unref) timer.unref();
};
