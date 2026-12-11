'use strict';
// ---- Guardias de «Operación» por hoja del árbol (revisión de seguridad 2026-12-11, bloque S4c) ----
// Hasta hoy estas rutas solo pedían estar dentro de la sesión y ser del cliente: una persona SIN ninguna hoja en su árbol (o con otras hojas, pero no la de la pantalla) podía leer sus datos y, en varias, escribir
// (corregir o borrar registros, cambiar el Mapa de soporte, mover actividades de la implementación…). Aquí viven los guardias que usan los mismos ayudantes de server.js (`requireScreenRead`, `userSeesAnyScreen`…) y los
// mismos modos de READ_GUARDS (enforce | log | off): la MISMA llave que ya retrocede los guardias de lecturas retrocede también estos.
// Regla de oro: un guardia solo AÑADE restricción. El manejador de cada ruta sigue haciendo sus propias comprobaciones (columnas, nivel, «quién lo ve»…); quien tiene la pantalla (Web, su gemela #app, cualquier hoja que
// cuelgue de ella, el área o el departamento completo) o es administrador del cliente pasa igual que antes.
// Los guardias que dependen de la petición (Material de apoyo según su departamento/área/categoría, los casos de Soporte según quién los abrió) se arman aquí; los de una sola pantalla usan requireScreenRead tal cual.
module.exports = function createGuardiasOperacion(deps) {
    const { mode, requireScreenRead, requireScreenOrNodeRead, userSeesAnyScreen, userSeesAnyNode, treeNode, getSupportCase, getSupportPerson, getSupportMaterialById } = deps;
    const warned = new Map();

    // Decide con el mismo criterio de requireScreenRead: 'log' solo avisa (una vez por minuto por persona y ruta) y deja pasar; 'enforce' contesta 403 SCREEN_NOT_GRANTED.
    function decide(req, res, next, label, ok) {
        if (ok) return next();
        if (mode === 'log') {
            const mark = `${req.user.sub}|${req.method}|${req.originalUrl.split('?')[0]}`;
            if (!warned.has(mark) || Date.now() - warned.get(mark) > 60000) {
                if (warned.size > 500) warned.clear();
                warned.set(mark, Date.now());
                console.warn(`[operacion] sin la pantalla (solo aviso, READ_GUARDS=log): usuario ${req.user.sub} ${req.method} ${req.originalUrl.split('?')[0]} pide ${label}`);
            }
            return next();
        }
        return res.status(403).json({ code: 'SCREEN_NOT_GRANTED', message: 'Esta pantalla no está en tu árbol de accesos.' });
    }
    // Un guardia que depende de la petición: allow(req) dice si pasa. Pasan siempre el modo 'off', las cuentas sin cliente (esas rutas ya les contestan que no hay cliente) y la administración del cliente.
    function dynamicGuard(label, allow) {
        return function operationGuard(req, res, next) {
            if (mode === 'off') return next();
            if (!req.user || !req.user.clientId || req.user.isClientAdmin) return next();
            return decide(req, res, next, label, allow(req));
        };
    }
    // Los permisos de la persona, leídos una sola vez por petición (la misma memoria que usa userSeesAnyScreen), con las gemelas #app.
    function grantsOf(req) {
        userSeesAnyScreen(req, []);
        return req.screenSeen.get('grants');
    }
    // ¿Tiene ALGUNA hoja que cuelgue de ese tramo del árbol en cualquier área (p. ej. «cat-reportes/reportes-programados»), o un permiso de departamento o de área completos que la cubra? Es el «basta alguna» de las pantallas
    // genéricas que se repiten en cada área. El botón de Configuración (departamento «main») no cuenta aquí: sus pantallas se preguntan por su nombre en TABLE_GRANT_PATHS.
    function holdsAreaNode(req, prefixes) {
        return grantsOf(req).some((g) => g.sectionId !== 'main' && (!g.itemId || !g.submenuId || prefixes.some((p) => g.submenuId === p || String(g.submenuId).startsWith(`${p}/`))));
    }

    // ---- una sola pantalla ----
    const readings = requireScreenRead(['lecturas']); // GET /readings (su alta ya pedía la columna)
    const hrWorkers = requireScreenRead(['mi-recurso-humano']); // GET y PATCH de hr-workers: solo las abre «Mi Recurso Humano»
    const supportMap = requireScreenRead(['mapa-soporte']); // Admin › Mapa de soporte (TI): su lectura trae la lista de personas de la empresa, su cambio mueve la atención de todos los casos
    const implementationScreen = requireScreenRead(['implementacion']); // Cronograma (actividades y notas de cada nivel); la hoja de «Agregar actividades, notas y comentarios» cuelga de él
    const intelligentReports = requireScreenRead(['transacciones-inteligentes']); // crear, editar, autorizar y borrar reportes inteligentes: solo desde Transacciones Inteligentes
    // Nuestra Estructura Organizacional: Recursos Humanos › Administración de Personal › Catálogos (no tiene entrada en TABLE_GRANT_PATHS: se nombra por su nodo)
    const orgChart = requireScreenOrNodeRead([], [treeNode('human-resources', 'hr-area-personnel-admin', 'cat-catalogos/cat-catalogos-estructura-organizacional')]);

    // ---- Reportes: los resultados y los envíos programados salen en cada área (nodo genérico) y, los envíos, también en Configuración ----
    const reportResults = dynamicGuard('transacciones-inteligentes/reportes-personalizados', (req) => userSeesAnyScreen(req, ['transacciones-inteligentes']) || holdsAreaNode(req, ['cat-reportes/reportes-personalizados']));
    const scheduledReports = dynamicGuard('reportes-programados', (req) => userSeesAnyScreen(req, ['reportes-programados']) || holdsAreaNode(req, ['cat-reportes/reportes-programados']));

    // ---- Material de apoyo: la hoja es una por área y por categoría (cat-material-apoyo/cat-material-apoyo-<categoría> dentro de su departamento y área) ----
    const MATERIAL_SLUGS = { 'funcionalidad-pantallas': 'cat-material-apoyo-funcionalidad', 'flujo-sistema': 'cat-material-apoyo-flujo', 'nuestros-procesos': 'cat-material-apoyo-procesos' };
    const materialNode = (department, area, category) => {
        const slug = MATERIAL_SLUGS[category];
        return slug && typeof department === 'string' && department && typeof area === 'string' && area ? treeNode(department, area, `cat-material-apoyo/${slug}`) : null;
    };
    const holdsAnyMaterial = (req) => holdsAreaNode(req, ['cat-material-apoyo']);
    // Con la carpeta en la petición (lista y subir): la hoja de ESA carpeta; si la petición no trae una carpeta válida basta tener alguna hoja de Material de apoyo (el manejador contesta 400).
    const materialByScope = (source) => dynamicGuard('material-apoyo', (req) => {
        const scope = (source === 'body' ? req.body : req.query) || {};
        const node = materialNode(scope.department, scope.area, scope.category);
        return node ? userSeesAnyNode(req, [node]) : holdsAnyMaterial(req);
    });
    // Con el id del material (descargar y borrar): sin ninguna hoja de Material de apoyo contesta igual exista o no el id (no se adivinan ids); con alguna, un id que no existe sigue siendo 404 del manejador y uno
    // de otra carpeta es 403.
    const materialById = dynamicGuard('material-apoyo', (req) => {
        if (!holdsAnyMaterial(req)) return false;
        const material = getSupportMaterialById(Number(req.query.id || req.params.id), req.user.clientId);
        return !material || userSeesAnyNode(req, [materialNode(material.department, material.area, material.category)].filter(Boolean));
    });

    // ---- Vista previa de impacto (Modelo vivo): un modal compartido por cinco pantallas; cada cambio la abre solo quien lo puede hacer ----
    // Sitio, centro de costos y puesto: solo la administración (el manejador ya lo exige con su 403); persona: «Mi Recurso Humano»; activo: «Alta de Activos» (o Gestión de Activos, que muestra su tabla). Un cambio desconocido no es de nadie más.
    const impactPreview = dynamicGuard('implementation/impact-preview', (req) => {
        const change = String((req.body && req.body.change) || '');
        if (change === 'personStatus') return userSeesAnyScreen(req, ['mi-recurso-humano']);
        if (change === 'assetDeactivate') return userSeesAnyScreen(req, ['alta-activos', 'gestion-activos']);
        return false;
    });

    // ---- Reglas de orden de llenado: se crean y se autorizan desde el icono de cada pantalla (hoja <pantalla>/iconFieldRules) o desde la pantalla de Reglas (columna de autorización) ----
    const fieldRulesWrite = dynamicGuard('reglas-orden-llenado', (req) => userSeesAnyScreen(req, ['reglas-orden-llenado']) || grantsOf(req).some((g) => /\/iconFieldRules$/.test(String(g.submenuId || ''))));

    // ---- Casos de Soporte (por niveles 0–4): TODA persona de la empresa puede abrir y seguir SUS casos, así que no hay una hoja única ----
    // Pasa quien tiene la pantalla Casos de soporte (ella, sus columnas o botones, el área o el departamento completos), la de Soportes cerrados, o quien tiene que ver con ESE caso: lo abrió, lo atiende, o lo avisaron o invitaron
    // (pendiente, aceptado o rechazado). Los manejadores siguen decidiendo con sus columnas y su nivel. Un id que no existe o que no es de la persona contesta lo mismo (403): no se pueden adivinar los folios.
    const supportCase = dynamicGuard('casos-soporte', (req) => {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return true; // «screens», «form»…: no son de un caso; el manejador contesta
        if (userSeesAnyScreen(req, ['casos-soporte', 'soportes-cerrados'])) return true;
        const rec = getSupportCase(id, req.user.clientId, req.user.isTestAccount);
        return !!rec && (rec.reporter_user_id === req.user.sub || rec.assignee_user_id === req.user.sub || !!getSupportPerson(rec.id, req.user.sub));
    });

    return { readings, hrWorkers, supportMap, implementationScreen, intelligentReports, orgChart, reportResults, scheduledReports, materialList: materialByScope('query'), materialWrite: materialByScope('body'), materialById, impactPreview, fieldRulesWrite, supportCase };
};
