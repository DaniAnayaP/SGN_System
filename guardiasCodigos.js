'use strict';
// Guardias de PANTALLA (hoja del árbol) de los códigos y de sus catálogos (revisión de seguridad 2026-12-10, bloque S4b de «Lecturas y escrituras sin la hoja»).
// Hasta hoy casi todas estas rutas solo pedían estar dentro de la sesión y ser del cliente (o, en las de escritura, una comprobación de botones que no frena la LECTURA que devuelven): una persona SIN NINGUNA hoja
// recibía 200 con la lista completa de códigos, relaciones, presentaciones, habilitaciones… o un 200 con «rejectedFields» que además le devolvía el registro. Con esto, quien no tiene la pantalla del recurso recibe
// 403 SCREEN_NOT_GRANTED en el SERVIDOR; quien sí la tiene (hoja Web, su gemela «#app», una hoja que cuelgue de ella, el área completa o la administración del cliente) sigue EXACTAMENTE igual.
// Reglas de este archivo:
//   - Un guardia solo AÑADE una restricción: las comprobaciones propias de cada manejador (botones, «quien pidió», «quien autoriza la categoría», dueño o TI…) siguen después, intactas.
//   - Una lectura que usan varias pantallas deja pasar a CUALQUIERA de ellas (la lista de cada ruta está abajo y se sacó de leer a todos sus llamadores en public/ y mobile-app/www); una ESCRITURA solo a la pantalla
//     que escribe (sus botones cuelgan de esa misma hoja, así que quien de verdad puede escribir ya la «ve»).
//   - Mismos modos que las demás lecturas: READ_GUARDS=enforce (por omisión) | log (solo avisa) | off (apagado), porque la llave la lee requireScreenRead, que se pasa desde server.js.
//   - Rutas que NO se guardan a propósito (flujos de «quien pidió / dueño o TI», o personales): sku-requests/* y catalog-requests/* salvo el alta. Ver el informe del commit.
// Se crea UNA vez en server.js (antes de la primera ruta de códigos) y cada ruta usa el que le toca: app.get('/ruta', requireAuth, GUARD_CODIGOS.altaRead, …) (siempre después de requireAuth y ANTES de buscar el registro,
// para que un 403 no deje adivinar qué ids existen).
module.exports = function createGuardiasCodigos(deps) {
    const {
        READ_GUARDS_MODE, requireScreenOrNodeRead, userSeesAnyScreen, userSeesAnyNode, treeNode, READ_NODES,
        grantsWithAppTwins, getUserEffectiveGrants, hrAssignmentOptions, isTupleGranted, ARTICLE_CATEGORY_TYPES,
    } = deps;

    // Pantallas que no tienen entrada en TABLE_GRANT_PATHS (db.js) se nombran por su nodo del árbol (igual que READ_NODES de server.js).
    const NODES = {
        verificador: treeNode('supply-chain', 'sc-area-distribution-center', 'cat-operaciones/cat-operaciones-centro-dist-verificador-sku'),
        gesCodigos: READ_NODES.gesCodigos, // Gestión > Códigos: la misma tabla de Alta Artículos, solo lectura
        edicionCodigo: READ_NODES.edicionCodigo, // Operaciones > Edición Código: la misma tabla de Alta Artículos, se corrige ahí
    };

    // «Pedir alta de código» sale en CADA área (un mismo nodo por departamento/área): la pide quien tenga esa hoja en cualquiera de ellas. Mismo cálculo que skuReqCanRequest de server.js
    // (SKU_REQ_SCREEN): aquí se repite el valor porque esa constante se declara más abajo en server.js.
    const SKU_REQ_SCREEN = 'cat-operaciones/cat-operaciones-pedir-alta-codigo';
    function canAskForCodesAnywhere(req) {
        const grants = grantsWithAppTwins(getUserEffectiveGrants(req.user.sub));
        const options = hrAssignmentOptions(req.user.clientId, req.user.isTestAccount);
        return (options.departments || []).some((department) => (options.areas[department] || []).some((area) => isTupleGranted(grants, department, area.id, SKU_REQ_SCREEN)));
    }

    // Un guardia «basta cualquiera de estas pantallas / nodos». extra(req) (opcional) es un permiso más que no se puede nombrar como una sola pantalla; solo se mira cuando las pantallas no bastaron y solo en enforce
    // (en log y off manda el guardia de siempre, que deja pasar).
    function any(screens, nodes = [], extra = null) {
        const base = requireScreenOrNodeRead(screens, nodes);
        if (!extra) return base;
        return function guardiaCodigosConPermisoExtra(req, res, next) {
            if (READ_GUARDS_MODE === 'enforce' && req.user && req.user.clientId && !req.user.isClientAdmin
                && !userSeesAnyScreen(req, screens) && !userSeesAnyNode(req, nodes)) {
                try { if (extra(req)) return next(); } catch (err) { /* sin el permiso extra: sigue el 403 de siempre */ }
            }
            return base(req, res, next);
        };
    }

    // ---- Alta Artículos (sku-items): la tabla de Alta, Gestión > Códigos y Edición Código (la misma tabla), Web y App ----
    // Leen: Alta, Gestión > Códigos y Edición Código (lista, UPC existentes, descripción repetida y contexto de la plantilla; solo se llaman desde esas tres páginas y su gemela de la App).
    const altaRead = any(['nuestros-articulos'], [NODES.gesCodigos, NODES.edicionCodigo]);
    // Escriben (PATCH de un dato): Alta y Edición Código. Gestión > Códigos es de solo lectura: ahí se elige «Editar» para mandar el código a Edición Código.
    const altaWrite = any(['nuestros-articulos'], [NODES.edicionCodigo]);

    // ---- Catálogos (article-categories/:categoryType): cada tipo es una pantalla con su propia hoja (tableKey de ARTICLE_CATEGORY_TYPES, db.js) ----
    // Además de su pantalla, estos tipos los LEE otra pantalla (se encontró leyendo todos los llamadores): las clasificaciones, la categoría de Inventario; las evidencias, las categorías de Soporte; la clasificación
    // y el tipo de activo, el Layout (paso «Activos»); los criterios y avisos, los modelos de activos (que cuelgan de la misma pantalla que Activos Fijos). Escribir solo lo hace su propia pantalla.
    const CATEGORY_EXTRA_READERS = {
        clasificaciones: ['categorias-inventario'],
        'soporte-evidencias': ['soporte-categorias'],
        'activos-clasificacion': ['layout'],
        'activos-fijos': ['layout'],
        'activos-criterios': ['activos-modelos'],
        'activos-avisos': ['activos-modelos'],
    };
    const categoryRead = {};
    const categoryWrite = {};
    Object.entries(ARTICLE_CATEGORY_TYPES).forEach(([type, config]) => {
        categoryRead[type] = any([config.tableKey, ...(CATEGORY_EXTRA_READERS[type] || [])]);
        categoryWrite[type] = any([config.tableKey]);
    });
    // Un tipo que no existe no se guarda: el manejador contesta 404 «Unknown category type» como siempre (los nombres de los tipos no son secreto).
    const byCategoryType = (table) => function guardiaCodigosPorTipo(req, res, next) {
        const type = String(req.params.categoryType || '');
        return Object.prototype.hasOwnProperty.call(table, type) ? table[type](req, res, next) : next();
    };
    // Los valores ACTIVOS de todos los catálogos en una sola respuesta (los 7 selectores de categoría de Alta, Traslados, y «Pedir alta de código» en cualquier área, Web y App).
    const categoriesActive = any(['nuestros-articulos', 'nuestros-traslados', 'solicitudes-codigo'], [NODES.gesCodigos, NODES.edicionCodigo], canAskForCodesAnywhere);

    // ---- Relación Código (code-relations), Relación Código Envío (code-ship-relations) ----
    const relacionCodigo = any(['relacion-codigo']); // lista, opciones, cambiar y eliminar: solo esa pantalla (Web y App)
    const relacionEnvio = any(['relacion-envio']);
    // El buscador de códigos (code-relations/skus) lo usan seis pantallas: Relación Código, Relación Código Envío, Presentaciones (UDM Distribución), Capacidad de Almacenamiento, el Layout y el Verificador.
    const codigosBuscador = any(['relacion-codigo', 'relacion-envio', 'udm-distribucion', 'capacidad-almacenamiento', 'layout'], [NODES.verificador]);

    // ---- Habilitación de Códigos (sku-enablements) y Verificador ----
    const habilitacion = any(['habilitacion-codigos']);
    const verificador = any([], [NODES.verificador]);

    // ---- Presentaciones de distribución (sku-distribution) ----
    // Leen: UDM Distribución, Presentaciones Distribución (Gestión) y la ventana «Ver presentaciones» de Alta / Gestión > Códigos / Edición Código. Cambian y eliminan: solo UDM Distribución.
    const distribucionRead = any(['udm-distribucion', 'presentaciones-distribucion', 'nuestros-articulos'], [NODES.gesCodigos, NODES.edicionCodigo]);
    const distribucionWrite = any(['udm-distribucion']);

    // ---- «+ Solicitar nuevo X» (catalog-requests, POST): lo pide quien está en Nuestros Traslados (Web o App: hoy el único campo de catálogo con ese botón) o en el catálogo mismo.
    // No se usa sourceTableKey (lo manda el navegador): solo pantallas fijas. El resto de catalog-requests (to-act, mine, detalle, reenviar, autorizar, rechazar) es de quien la pidió / quien la tiene / quien autoriza
    // y ya lo decide su manejador.
    const requestDefault = any(['nuestros-traslados']);
    const requestByCategory = {};
    Object.entries(ARTICLE_CATEGORY_TYPES).forEach(([type, config]) => { requestByCategory[type] = any(['nuestros-traslados', config.tableKey]); });
    function catalogRequestCreate(req, res, next) {
        const type = req.body && typeof req.body.categoryType === 'string' ? req.body.categoryType : '';
        const guard = Object.prototype.hasOwnProperty.call(requestByCategory, type) ? requestByCategory[type] : requestDefault;
        return guard(req, res, next);
    }

    return {
        altaRead, altaWrite,
        categoryRead: byCategoryType(categoryRead), categoryWrite: byCategoryType(categoryWrite), categoriesActive,
        relacionCodigo, relacionEnvio, codigosBuscador, habilitacion, verificador,
        distribucionRead, distribucionWrite, catalogRequestCreate,
    };
};
