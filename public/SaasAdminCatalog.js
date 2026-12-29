// ---------------------------------------------------------------------------
// Catálogo de profundidad completa para las 9 pantallas de administración
// SaaS (Servicio a Cliente + Configuración SaaS) -- el equivalente de
// menu.json para el lado SaaS, usado por Admin-ArbolMaestroSaaS.js para
// renderizar el árbol con la misma estructura visual que el Árbol de
// Permisos Maestro (PermissionTree.js statusMode): Grupo -> Pantalla ->
// Apartado/Tabla/Modal -> Columna/Acción.
//
// itemId de cada Pantalla reutiliza el mismo namespace plano que ya usan
// SAAS_PERMISSION_CATALOG (Admin-EquipoSaaS.js) y saasItemId (Dashboard.js)
// -- 'saas-clients', 'saas-plans', etc. -- para que el día que el árbol de
// permisos POR CUENTA de Equipo SaaS también profundice, ambos compartan
// el mismo id de pantalla. 'saas-master-permissions-tree' y
// 'saas-business-sectors' son ids nuevos -- esas 2 pantallas todavía no
// tenían gate individual en ningún lado.
//
// ids de columnas/acciones se generan en tiempo de render a partir de la
// posición (ver buildLeafId en Admin-ArbolMaestroSaaS.js) -- no hace falta
// escribir un id único a mano por cada una de las ~150 hojas de este
// catálogo, solo que el ORDEN de este arreglo no cambie una vez guardado
// en producción (cambiar el orden movería el estatus guardado a la hoja
// equivocada).
// ---------------------------------------------------------------------------

// tableActions -- unlike `acciones` (real screen-level buttons, e.g. "+
// Nuevo Cliente", which combine into the screen's own single "Botones"
// row), these are the generic PER-ROW action icons every real Tabla shows
// in its own unnamed trailing actions column (e.g. Editar/Activar-
// Desactivar) -- confirmed live, 2026-09-24, against the real per-row icon
// strip on Admin-SaaS.html: "cómo activaré cada ícono al usuario?" -- an
// admin needs to enable/disable each one individually, not as one bundled
// Botones group. Rendered as ordinary leaves (kind: 'table-action') that
// default into the "Acciones" classification instead of "Por Definir",
// same 2-level Ver-y-Operar/Autorizar grant as any other acción.
function tablaApartado(id, columnas, acciones, tableActions) {
    return { id, label: 'Tabla principal', columnas, controlInterno: true, acciones, tableActions };
}

window.SAAS_ADMIN_CATALOG = [
    {
        groupId: 'customerService', labelKey: 'menu.customerService',
        screens: [
            {
                itemId: 'saas-clients', labelKey: 'menu.clientesRegistrados', href: 'Admin-SaaS.html',
                apartados: [
                    tablaApartado('tabla', [
                        'No. Único de Fecha', '# Registro Único (Contable)', 'RFC', 'Razón Social', 'Nombre comercial',
                        'Abreviación de empresa', 'Logo', 'Color institucional', 'Propietario', 'Nombre de contacto',
                        'Email de facturación', 'Inicio de contrato', 'Contrato (PDF)', 'Contrato (Word)', 'Plan/paquete',
                        'Giro de negocio', 'Recomendaciones de equipo', 'Costo contratado $', 'Pago inicial', 'Pago mensual',
                        'Centros de costo', 'Centros de costo contratados', 'Cambios de anexos', 'Fecha registro de contrato',
                        'Fin de contrato', 'Plazo de contrato', 'Permisos contratados', 'Pago por adicionales', 'Username', 'Status',
                    ], [
                        '+ Nuevo Cliente',
                    ], [
                        // Las 2 últimas son de "Orden y clasificación" del cliente (ta6 Personalizar, ta7 Autorizar). Lo nuevo va al final: las hojas
                        // guardadas dependen de la posición. ta8 y ta9 son lo mismo para el administrador del cliente.
                        'Acceso Administrador', '+ Permisos Adicionales', 'Editar',
                        'Activar/Desactivar', 'Toggle APP', 'Reiniciar cliente de prueba',
                        'Personalizar orden y clasificación (cliente)', 'Autorizar orden y clasificación (cliente)',
                        'Personalizar orden y clasificación (administrador)', 'Autorizar orden y clasificación (administrador)',
                        // Cobro, pieza 2 (ta10): ver el estado de cuenta mensual del negocio. Lo nuevo va al final: las hojas guardadas dependen de la posición.
                        'Estado de cuenta',
                    ]),
                    { id: 'modal-permisos', label: 'Modal: Permisos Contratados / Adicionales', acciones: ['Ver árbol', 'Editar árbol'], nestUnder: { host: 'tabla', column: 'Permisos contratados' } },
                    { id: 'modal-anexos', label: 'Modal: Cambios de Anexos', columnas: ['Módulo', 'Acción', 'Solicitado por', 'Fecha solicitud', 'Fecha cambio', 'Duración contratada'], nestUnder: { host: 'tabla', column: 'Cambios de anexos' } },
                    { id: 'modal-color', label: 'Modal: Color Institucional', acciones: ['Editar color'], nestUnder: { host: 'tabla', column: 'Color institucional' } },
                    { id: 'modal-admin-access', label: 'Modal: Acceso Administrador (solo lectura)', acciones: ['Ver'], nestUnder: { host: 'tabla', column: 'Acceso Administrador' } },
                ],
            },
            {
                itemId: 'saas-plans', labelKey: 'menu.plansRegistered', href: 'Admin-Planes.html',
                apartados: [
                    tablaApartado('tabla', [
                        'Nombre del plan', 'Descripción', 'Giro de negocio', 'Fecha de creación', 'Creado por',
                        'Límite centros de costo', 'Costo accesos/permisos', 'Total por centro de costo', 'Fecha fin', 'Status', 'Bloqueado',
                        // Cobro, Pieza 1 (niveles): al final, porque las hojas guardadas dependen de la posición (c11, c12, c13).
                        'Cuota mensual', 'Usuarios incluidos', 'Precio usuario de más',
                    ], [
                        '+ Nuevo Plan',
                    ], [
                        // Las 2 últimas son de "Orden y clasificación" del plan (Personalizar propone; quien no tiene Autorizar deja una solicitud). Lo nuevo va al
                        // final: las hojas guardadas dependen de la posición.
                        'Árbol de acceso', 'Registro de Cambios', 'Editar', 'Activar', 'Eliminar', 'Personalizar orden y clasificación', 'Autorizar orden y clasificación',
                    ]),
                    { id: 'modal-arbol-plan', label: 'Modal: Árbol de Plan (accesos + costo)', acciones: ['Ver árbol', 'Editar árbol', 'Igualar visibilidad APP', 'Agregar visibilidad APP faltante'], nestUnder: { host: 'tabla', column: 'Árbol de acceso' } },
                ],
            },
            {
                itemId: 'saas-apps', labelKey: 'menu.ourApps', href: 'Admin-NuestrasApps.html',
                apartados: [
                    tablaApartado('catalogo', ['Nombre de App', 'Giro de negocio', 'Pantalla asignada', 'Status', 'Fecha de creación', 'Creado por'],
                        ['+ Crear Nueva App', 'Editar']),
                    { id: 'detalle', label: 'Vista Detalle', acciones: ['Editar (header)', 'Eliminar App', '+ Agregar pantalla operativa', 'Eliminar pantalla', 'Guardar checklist de campos'] },
                ],
            },
            {
                itemId: 'saas-master-permissions-tree', labelKey: 'menu.masterPermissionsTree', href: 'Admin-ArbolMaestro.html',
                apartados: [
                    // Los controles reales del Árbol de Permisos Maestro (el de clientes), uno por acceso. Las 4 primeras ya
                    // existían (a0..a3) y no se mueven; lo nuevo va al final (el orden no debe cambiar una vez en
                    // producción). Admin-ArbolMaestro.js y PermissionTree.js los revisan en pantalla y server.js en
                    // cada ruta (denyMasterPermissionsTreeControl).
                    { id: 'controles', label: 'Controles del árbol', acciones: [
                        'Pestaña Árbol', 'Pestaña Resumen', 'Guardar', 'Cambiar moneda',
                        'Cambiar estatus', 'Cambiar Web y App', 'Cambiar costos', 'Cambiar clasificación',
                        'Personalizar colores', 'Reordenar', 'Navegar', 'Ver cambios', 'Autorizar colores',
                    ],
                    // Solo cambia CÓMO SE DIBUJA esta pantalla en el árbol de accesos de una cuenta (Admin-EquipoSaaS.js, renderPresentedApartado): un nivel por cada clic,
                    // Botones y Tabla principal > columna > permiso, en vez de los 13 controles sueltos bajo "Controles del árbol". Los ids a0..a12 NO cambian, así que los
                    // accesos ya guardados siguen valiendo. `botones` y `columnas[].accion` son posiciones de `acciones`; lo que no se nombre aquí cae en Botones.
                    // Cambiar estatus / Web y App / costos / clasificación son las columnas de la tabla del árbol, y "cambiar" es el permiso Modificar registro de cada una.
                    presentacion: {
                        botones: [0, 1, 2, 3, 8, 9, 10, 11, 12],
                        columnas: [
                            { label: 'Estatus', accion: 4 }, { label: 'Web y App', accion: 5 }, { label: 'Costos', accion: 6 }, { label: 'Clasificación', accion: 7 },
                        ],
                    } },
                ],
            },
            {
                itemId: 'saas-business-sectors', labelKey: 'menu.businessSectors', href: 'Admin-BusinessSectors.html',
                apartados: [
                    tablaApartado('tabla', ['Icono', 'Nombre del giro', 'Tipo de giro', 'Descripción', 'Permisos asignados', 'Status', 'Creado por', 'Fecha de creación'],
                        ['+ Crear Giro'],
                        // 'Reorden Personalizado' (ta1) es ahora "Personalizar orden y clasificación" del giro; quien no tiene "Autorizar orden y clasificación" (ta6,
                        // lo nuevo va al final) deja una solicitud que autoriza quien sí. No cambiar el orden de esta lista: las hojas guardadas dependen de la posición.
                        ['Accesos Globales', 'Personalizar orden y clasificación', 'Vista Previa', 'Editar', 'Registro de Cambios', 'Activar/Desactivar', 'Autorizar orden y clasificación']),
                    { id: 'modal-tipo-giro', label: 'Modal: Tipo de Giro', acciones: ['Crear/editar tipo'], nestUnder: { host: 'tabla', classification: 'saas-class-acciones' } },
                    { id: 'modal-permisos-asignados', label: 'Modal: Permisos Asignados (solo lectura)', acciones: ['Ver resumen'], nestUnder: { host: 'tabla', column: 'Permisos asignados' } },
                ],
            },
            {
                // Soporte (Nivel 4, el proveedor): los casos de los clientes que llegaron hasta GEIPSA (Admin-SoporteCasos.html y el caso por dentro, Admin-SoporteCaso.html). El ORDEN de columnas y botones no debe
                // cambiar una vez guardado: server.js los lee por su posición (SAAS_SUPPORT_LEAVES). Lo nuevo va al final.
                itemId: 'saas-support', labelKey: 'menu.saasSupport', href: 'Admin-SoporteCasos.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Folio', 'Cliente', 'Giro', 'Tipo', 'Viene de', 'Motivo de la derivación', 'Prioridad', 'Estatus', 'Lo atiende', 'Evidencias', 'Chat y recorrido'],
                        ['Tomar casos', 'Escribir en el chat', 'Notas internas', 'Cambiar estatus', 'Marcar resuelto', 'Devolver al nivel anterior', 'Calificar traspasos', 'Subir evidencias', 'Cerrar casos de clientes sin TI']),
                    // La pestaña «KPI del Nivel 4» de la misma pantalla (GET /api/admin/support-kpi): cada sección se ve con su botón (posiciones kpi::a0 a a4 en SAAS_SUPPORT_KPI_LEAVES de server.js: no cambiar el orden). Lo nuevo va al final.
                    { id: 'kpi', label: 'KPI del Nivel 4 (pestaña)', acciones: ['Indicadores', 'Casos sin tomar', 'Por cliente', 'Por persona', 'Por qué llegan'] },
                    // La pestaña «Reglas de atención» (GET/PATCH /api/admin/support-rules): las reglas con que GEIPSA atiende los casos de todas las empresas. Cada grupo se ve con su columna y se cambia con su botón (reglas::c0..c3 y reglas::a0..a3 en
                    // SAAS_RULES_GROUPS de server.js: no cambiar el orden). Quien cambia un grupo necesita también verlo. Lo nuevo va al final.
                    { id: 'reglas', label: 'Reglas de atención (pestaña)', columnas: ['Plazos de GEIPSA (Nivel 4)', 'Horario de atención', 'Aviso de Urgente sin tomar', 'Cierre y reapertura'], acciones: ['Cambiar plazos de GEIPSA', 'Cambiar horario de atención', 'Cambiar aviso de Urgente', 'Cambiar cierre y reapertura'] },
                ],
            },
            {
                // Expansiones (Servicio a Cliente): las solicitudes de ampliar el contrato de TODOS los clientes (Admin-Expansiones.html). El ORDEN de columnas y botones no debe cambiar una vez guardado: server.js los lee por su
                // posición (SAAS_EXP_LEAVES). Lo nuevo va al final.
                itemId: 'saas-expansions', labelKey: 'menu.saasExpansions', href: 'Admin-Expansiones.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Folio', 'Cliente', 'Qué se pide', 'Estatus', 'Costo estimado', 'Costo final', 'Nota de SaaS'],
                        ['Pasar a negociación', 'Fijar costo final', 'Aprobar', 'Marcar aplicada al contrato', 'Rechazar']),
                ],
            },
            {
                // Sesiones de capacitación (Servicio a Cliente): el implementador registra las sesiones de TODAS las compañías (Admin-Capacitacion.html). El ORDEN de columnas y botones no debe cambiar una vez guardado:
                // server.js lee los botones por su posición (SAAS_TRAIN_LEAVES). Lo nuevo va al final.
                itemId: 'saas-training', labelKey: 'menu.saasTraining', href: 'Admin-Capacitacion.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Folio', 'Cliente', 'Módulo', 'Tema', 'Fecha y hora', 'Duración', 'Modalidad', 'Capacita', 'Estatus', 'Asistentes', 'Notas'],
                        ['Programar sesión', 'Editar sesión', 'Registrar asistencia', 'Cancelar sesión']),
                ],
            },
            {
                // Implementaciones (Servicio a Cliente): el implementador inicia la implementación de cada compañía, fija las fechas de sus niveles y marca lo terminado (Admin-Implementaciones.html). El ORDEN de columnas y botones no
                // debe cambiar una vez guardado: server.js lee los botones por su posición (SAAS_IMPL_LEAVES). Lo nuevo va al final.
                itemId: 'saas-implementations', labelKey: 'menu.saasImplementations', href: 'Admin-Implementaciones.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Cliente', 'Estatus', 'Implementador', 'Inicio', 'Fin', 'Nivel actual', 'Avance'],
                        ['Iniciar implementación', 'Fijar implementador y fechas', 'Marcar nivel y renglones', 'Reabrir nivel', 'Confirmar finalización', 'Rechazar finalización']),
                ],
            },
            {
                // Reglas de cambio (Servicio a Cliente; Modelo vivo, decisión 2): SGN edita el texto de la tabla de reglas del Modelo y de la vista previa de cada cambio, oculta líneas que solo informan y agrega notas (Admin-ReglasCambio.html,
                // server.js /api/admin/change-rules). Ver = a0, Editar = a1: no cambiar el orden. Por defecto solo admin_saas. Las compañías no la ven: solo ven el resultado.
                itemId: 'saas-change-rules', labelKey: 'menu.saasChangeRules', href: 'Admin-ReglasCambio.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Ver las reglas', 'Editar las reglas'] },
                ],
            },
            {
                // Adelanto de quincena (Servicio a Cliente; Oportunidades de Mi cartera, pieza 2, Daniel, 2026-12-12): SGN abre o cierra el servicio (apagado por omisión; solo funciona con «Oportunidades para clientes» abierto) y fija el tope (% de la quincena),
                // el costo y el mínimo de ejemplo. Admin-AdelantoQuincena.html + server.js/endAdvanceAdmin.js. El ORDEN de los controles no debe cambiar una vez guardado: el servidor los lee por su posición
                // (LEAVES de endAdvanceAdmin.js: controles::a0 abrir o cerrar el servicio, a1 cambiar el tope, el costo y el mínimo). Lo nuevo va al final.
                itemId: 'saas-advance', labelKey: 'menu.saasAdvance', href: 'Admin-AdelantoQuincena.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Abrir o cerrar el servicio', 'Cambiar el tope, el costo y el mínimo'] },
                ],
            },
            {
                // Apps Nuestros Clientes (Servicio a Cliente): el inicio de sesión personalizado de cada cliente, para computadora y celular (Admin-AppsClientes.html). El ORDEN de columnas y botones no debe cambiar una vez guardado:
                // server.js lee los botones por su posición (SAAS_CL_LEAVES). Lo nuevo va al final.
                itemId: 'saas-client-logins', labelKey: 'menu.saasClientLogins', href: 'Admin-AppsClientes.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Cliente', 'Inicio en computadora', 'Inicio en celular', 'Clave del cliente', 'Estado'],
                        ['Personalizar y guardar borrador', 'Publicar', 'Quitar personalización', 'Cambiar la clave del cliente', 'Enlace y QR', 'Descargar ícono de la app']),
                ],
            },
        ],
    },
    {
        // UMBRAL (Daniel, 2026-12-15, Detalle 6): el grupo de TODO lo que SGN ofrece a las personas (Mi cartera), con una sección por servicio y, adentro, sus cuatro apartados: Catálogos, Operaciones, Administración y Material de apoyo.
        // Las pantallas que ya existían (9) llegaron de «Servicio a Cliente» CON SU MISMO itemId y su mismo permiso: nadie gana ni pierde acceso por el cambio de lugar, y lo ya guardado (Estatus, orden de hojas) sigue valiendo porque sus llaves
        // son por pantalla, no por grupo. Las 8 «Base de datos» (una por servicio) son nuevas. El reparto en servicios y apartados está en SAAS_SIDEBAR_SUBGROUPS.umbral (Dashboard.js), el mismo que usa la barra lateral.
        groupId: 'umbral', labelKey: 'menu.umbral',
        screens: [
            {
                // Soporte de Mi cartera (Servicio a Cliente; Pulido de Mi cartera, 2026-12-12): PIN perdido. Lo restablece SOLO el equipo de soporte de SGN (nunca un negocio): busca a la persona por su celular, verifica su identidad y entrega un PIN temporal
                // de un solo uso que vence en 24 horas (Admin-SoporteMiCartera.html, server.js/endPersonsSupportRoutes.js). Ver la pantalla = cualquier hoja de esta pantalla; buscar y restablecer = a0, abrir o cerrar la verificación del celular = a1 (ITEM saas-wallet-support): no cambiar el orden; lo nuevo va al final. Por omisión solo admin_saas.
                itemId: 'saas-wallet-support', labelKey: 'menu.saasWalletSupport', href: 'Admin-SoporteMiCartera.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Estado', 'Soporte', 'Generado el', 'Vence el', 'Usado el'],
                        ['Restablecer el PIN de una persona', 'Abrir o cerrar la verificación del celular']),
                    // Pedir soporte (2026-12-14): las solicitudes que las personas mandan desde su app; ver sus capturas y contestarlas = solicitudes::a0 (LEAVES.tickets de endPersonsSupportRoutes.js). Lo nuevo va al final.
                    tablaApartado('solicitudes',
                        ['Persona', 'Qué tanto frena', 'Dónde', 'Estado', 'Recibida', 'Última respuesta'],
                        ['Atender las solicitudes de las personas']),
                ],
            },
            {
                // «Base de datos» de Soporte (UMBRAL › Soporte › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de las solicitudes de soporte y los restablecimientos de PIN de las personas. SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=support) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-support', labelKey: 'menu.saasDbSupport', href: 'Admin-BaseDatos.html?servicio=support',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Finanzas personales (Servicios generales; Daniel, 2026-12-13: «Sí» a su pantalla propia): SGN abre o cierra el servicio para TODAS las personas con cuenta en Mi cartera (apagado por omisión; antes el interruptor vivía dentro de Textos legales) y ve solo
                // totales ANÓNIMOS por mes (personas que empezaron, movimientos, tickets con foto y metas): jamás quién, qué monto ni qué comercio. Admin-Finanzas.html + server.js/endFinanceAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado:
                // el servidor lee los botones por su posición (LEAVES de endFinanceAdmin.js: tabla::a0 abrir o cerrar Finanzas personales). Lo nuevo va al final.
                itemId: 'saas-finance', labelKey: 'menu.saasFinance', href: 'Admin-Finanzas.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Personas que empezaron', 'Movimientos registrados', 'Tickets con foto', 'Metas creadas'],
                        ['Abrir o cerrar Finanzas personales']),
                ],
            },
            {
                // «Base de datos» de Finanzas personales (UMBRAL › Finanzas personales › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de Finanzas personales de Mi cartera. SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=finance) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-finance', labelKey: 'menu.saasDbFinance', href: 'Admin-BaseDatos.html?servicio=finance',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Facturas para personas (Mi cartera de servicios, 2026-12-12): SGN abre o cierra el servicio para todas las personas (apagado por omisión) y fija los topes (razones sociales por persona y gastos por mes).
                // La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, RFC, comercios, importes ni archivos de las personas. Admin-Facturas.html + server.js/endInvoicesAdmin.js. El ORDEN de columnas y botones no debe cambiar
                // una vez guardado: el servidor lee los botones por su posición (LEAVES de endInvoicesAdmin.js: tabla::a0 abrir o cerrar el servicio, a1 cambiar los topes, y del correo por pedir facturas (pieza 3): a2 abrir o cerrar el correo de Mi cartera, a3 abrir o cerrar el correo de Facturas, a4 cambiar los topes del correo; y del WhatsApp por pedir facturas (pieza 6): a5 abrir o cerrar el WhatsApp de Mi cartera, a6 abrir o cerrar el WhatsApp de Facturas, a7 cambiar los topes del WhatsApp; y de Facturas del equipo (pieza 5): a8 abrir o cerrar Facturas del equipo). Lo nuevo va al final.
                itemId: 'saas-invoices', labelKey: 'menu.saasInvoices', href: 'Admin-Facturas.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Personas', 'Razones sociales', 'Gastos', 'Por pedir', 'Vencidos', 'Facturados', 'Con problema', 'Sin factura', 'Archivos', 'Tamaño (MB)'],
                        ['Abrir o cerrar Facturas para personas', 'Cambiar los topes de Facturas', 'Abrir o cerrar el correo de Mi cartera', 'Abrir o cerrar el correo de Facturas', 'Cambiar los topes del correo de Facturas', 'Abrir o cerrar el WhatsApp de Mi cartera', 'Abrir o cerrar el WhatsApp de Facturas', 'Cambiar los topes del WhatsApp de Facturas', 'Abrir o cerrar Facturas del equipo', 'Abrir o cerrar Facturas de tickets (comercios con SGN)', 'Revisar el directorio de comercios', 'Abrir o cerrar las guías de portales', 'Revisar las guías de portales de los comercios']),
                ],
            },
            {
                // Checador (Daniel, 2026-12-22; UMBRAL › Checador): SGN abre o cierra el servicio «Checador» para todos (cerrado por omisión; para abrirlo hace falta la llave CHECADOR_ENC_KEY en el servidor).
                // La pantalla solo muestra totales ANÓNIMOS de todo el sistema: SGN nunca ve un negocio, una persona, una hora ni una ubicación. Admin-Checador.html + server.js/endChecadorAdmin.js. El ORDEN de columnas y botones no debe
                // cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endChecadorAdmin.js: tabla::a0 abrir o cerrar el servicio del negocio; tabla::a1 abrir o cerrar el Checador PERSONAL de Umbral, su propio interruptor; tabla::a2 abrir o cerrar el Checador «MI EQUIPO» de Umbral, su propio interruptor; tabla::a4 abrir o cerrar la FOTO AL CHECAR de los grupos; tabla::a3 abrir o cerrar los AVISOS DE OLVIDO del Checador personal, su propio interruptor).
                itemId: 'saas-checador', labelKey: 'menu.saasChecador', href: 'Admin-Checador.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Checadas en total', 'Checadas en los últimos 30 días', 'Lugares de trabajo', 'Turnos', 'Solicitudes de tiempo libre'],
                        ['Abrir o cerrar Checador', 'Abrir o cerrar Checador personal', 'Abrir o cerrar Checador de equipo', 'Abrir o cerrar avisos de olvido del Checador', 'Abrir o cerrar la foto al checar del equipo']),
                ],
            },
            {
                // «Mi biblioteca y Análisis» (Daniel, 2026-12-24): SGN abre o cierra cada parte (todas cerradas de fábrica). Admin-Biblioteca.html + endLibraryAdmin.js (LEAVES: tabla::a0 abrir o cerrar). Lo nuevo va al final.
                itemId: 'saas-biblioteca', labelKey: 'menu.saasBiblioteca', href: 'Admin-Biblioteca.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Parte', 'Qué hace', 'Estado'],
                        ['Abrir o cerrar cada parte']),
                ],
            },
            {
                // «Base de datos» de Mi biblioteca (2026-12-24): solo CONTEOS ANÓNIMOS de lib_shares, lib_reports y lib_copies; jamás un título ni un nombre. SOLO LECTURA.
                itemId: 'saas-db-library', labelKey: 'menu.saasDbLibrary', href: 'Admin-BaseDatos.html?servicio=library',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Cobro del servicio» de Mi biblioteca (UMBRAL › Mi biblioteca; 2026-12-24): misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar. El precio lo captura SGN aquí: no trae ninguna cifra.
                itemId: 'saas-charge-library', labelKey: 'menu.saasChargeLibrary', href: 'Admin-Cobro.html?servicio=library',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Espacio propio (UMBRAL › Mi biblioteca; 2026-12-24): misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar. El precio lo captura SGN aquí: no trae ninguna cifra.
                itemId: 'saas-charge-storage', labelKey: 'menu.saasChargeStorage', href: 'Admin-Cobro.html?servicio=storage',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Análisis (UMBRAL › Mi biblioteca; 2026-12-24): misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar. El precio lo captura SGN aquí: no trae ninguna cifra.
                itemId: 'saas-charge-analysis', labelKey: 'menu.saasChargeAnalysis', href: 'Admin-Cobro.html?servicio=analysis',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // Mercadito (Daniel, 2026-12-22; UMBRAL › Mercadito, pieza 1): SGN abre o cierra el servicio «Mercadito» (donde quien lo contrata sube lo que ya no quiere para venderlo o cambiarlo, y compra lo que le guste) para todas las personas de Umbral (cerrado por omisión: en Umbral sale «Próximamente») y define sus ajustes (tope de «muchas cosas», repeticiones de «constante», vigencia y artículos no permitidos; todos nacen SIN DEFINIR).
                // La pantalla no muestra personas ni publicaciones y SGN nunca guarda tarjetas ni mueve dinero. Admin-Mercadito.html + server.js/endMercaditoAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endMercaditoAdmin.js: tabla::a0 abrir o cerrar el servicio; tabla::a1 cambiar los ajustes). Lo nuevo va al final.
                itemId: 'saas-mercadito', labelKey: 'menu.saasMercadito', href: 'Admin-Mercadito.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Estado del servicio', 'Tope de «muchas cosas»', 'Repeticiones de «constante»', 'Vigencia (días)', 'Artículos no permitidos'],
                        ['Abrir o cerrar Mercadito', 'Cambiar los ajustes de Mercadito']),
                ],
            },
            {
                // «Base de datos» de Facturas (UMBRAL › Facturas › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de Facturas para personas (gastos, archivos, reglas, avisos y correos). SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=invoices) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-invoices', labelKey: 'menu.saasDbInvoices', href: 'Admin-BaseDatos.html?servicio=invoices',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Conecta (Mi cartera de servicios, Conecta pieza 1, 2026-12-19): el chat entre una persona y los negocios con los que trata. SGN abre o cierra el servicio para todas las personas (apagado por omisión: cerrado, sale «Próximamente» en Servicios de la App 2); ABRIR exige la llave de cifrado CONNECT_ENC_KEY en el servidor. Sin topes. La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, negocios ni textos. Admin-Conecta.html + server.js/endConnectAdmin.js.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endConnectAdmin.js: tabla::a0 abrir o cerrar Conecta, tabla::a1 definir el tope de comunicados por mes). Lo nuevo va al final.
                itemId: 'saas-connect', labelKey: 'menu.saasConnect', href: 'Admin-Conecta.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Conversaciones nuevas', 'Mensajes', 'Comunicados'],
                        ['Abrir o cerrar Conecta', 'Definir el tope de comunicados']),
                    // Lote 3 (2026-12-22): los reportes de «Bloquear y reportar» (sin quién los mandó). Su hoja va por posición: reportes::a0 = marcar un reporte como atendido
                    { id: 'reportes', label: 'Tabla: Reportes', columnas: ['Fecha', 'Negocio', 'Motivo', 'Nota', 'Estado'], controlInterno: true, acciones: ['Marcar un reporte como atendido'] },
                ],
            },
            {
                // «Base de datos» de Conecta (UMBRAL › Conecta › Administración; Daniel, 2026-12-15, Detalle 6): Conecta todavía no tiene tablas propias de las personas: la pantalla lo dice. SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=connect) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-connect', labelKey: 'menu.saasDbConnect', href: 'Admin-BaseDatos.html?servicio=connect',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de GPS (UMBRAL › GPS › Administración; Daniel, 2026-12-15, Detalle 6): GPS todavía no tiene tablas: la pantalla lo dice. SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=gps) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-gps', labelKey: 'menu.saasDbGps', href: 'Admin-BaseDatos.html?servicio=gps',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Ofertas de inversión (Servicio a Cliente; Oportunidades de Mi cartera, pieza 1 «Invertir», Daniel, 2026-12-12): SGN o GEIPSA crean y publican las ofertas que las personas ven en su app, abren o cierran «Oportunidades para clientes»
                // y atienden los «Me interesa» (invitar a conversar, «Sin cupo», registrar la inversión: solo ANOTA, SGN no mueve dinero). Admin-OfertasInversion.html + server.js/endOpportunitiesAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez
                // guardado: el servidor lee los botones por su posición (LEAVES de endOpportunitiesAdmin.js: tabla::a0 crear, a1 editar, a2 publicar o cerrar, a3 abrir o cerrar Oportunidades; intereses::a0 invitar, a1 sin cupo, a2 registrar inversión). Lo nuevo va al final.
                itemId: 'saas-invest-offers', labelKey: 'menu.saasInvestOffers', href: 'Admin-OfertasInversion.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Oferta', 'Emisor', 'Mínimo', 'Plazo', 'Rendimiento objetivo', 'Riesgo', 'Modalidad', 'Cupo usado', 'Estado'],
                        ['Crear una oferta', 'Editar una oferta', 'Publicar o cerrar una oferta', 'Abrir o cerrar Oportunidades para clientes']),
                    { id: 'intereses', label: 'Tabla: Intereses recibidos', columnas: ['Oferta', 'Persona', 'Celular', 'Perfil', 'Monto', 'Estado', 'Enviado el', 'Atendido por'], controlInterno: true, acciones: ['Invitar a conversar', 'Marcar «Sin cupo»', 'Registrar inversión'] },
                ],
            },
            {
                // «Base de datos» de Inversiones (UMBRAL › Inversiones › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de Inversiones (ofertas, perfiles e intereses). SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=invest) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-invest', labelKey: 'menu.saasDbInvest', href: 'Admin-BaseDatos.html?servicio=invest',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Préstamos con aliados (Servicio a Cliente; Oportunidades de Mi cartera, pieza 3, Daniel, 2026-12-12): SGN abre o cierra el servicio (apagado por omisión; solo funciona con «Oportunidades para clientes» abierto), fija los 5 niveles,
                // la cuota máxima y los meses mínimos de ejemplo, da de alta a los prestamistas ALIADOS y ANOTA lo que el aliado le dice (revisar, aprobar o rechazar, depósito, pagos y atrasos). SGN no presta ni mueve dinero. Admin-PrestamosAliados.html +
                // server.js/endLoanAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endLoanAdmin.js: controles::a0 abrir o cerrar, a1 niveles/cuota/meses; aliados::a0 crear, a1 editar,
                // a2 activar o pausar; solicitudes::a0 revisar, a1 aprobar, a2 rechazar; prestamos::a0 depósito, a1 pago, a2 atraso). Lo nuevo va al final.
                itemId: 'saas-loans', labelKey: 'menu.saasLoans', href: 'Admin-PrestamosAliados.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Abrir o cerrar Préstamos con aliados', 'Cambiar niveles, cuota máxima y meses mínimos'] },
                    { id: 'aliados', label: 'Tabla: Aliados', columnas: ['Aliado', 'Costo por quincena', 'Plazos (quincenas)', 'Monto más alto', 'En curso', 'Estado'], controlInterno: true, acciones: ['Crear un aliado', 'Editar un aliado', 'Activar o pausar un aliado'] },
                    { id: 'solicitudes', label: 'Tabla: Solicitudes', columnas: ['Aliado', 'Persona', 'Celular', 'Nivel', 'Monto', 'Plazo (quincenas)', 'Cuota', 'Total a pagar', 'Ingreso mensual (resumen)', 'Estado', 'Pedida el', 'Resumen vigente hasta'], controlInterno: true, acciones: ['Pasar a revisión', 'Aprobar', 'Rechazar'] },
                    { id: 'prestamos', label: 'Tabla: Préstamos', columnas: ['Aliado', 'Persona', 'Celular', 'Monto', 'Total a pagar', 'Pagado', 'Falta', 'Próxima cuota', 'Atrasos', 'Estado', 'Depositado el'], controlInterno: true, acciones: ['Anotar el depósito', 'Anotar un pago', 'Marcar un atraso'] },
                    { id: 'pagos', label: 'Tabla: Pagos (solo lectura)', columnas: ['Préstamo', 'Aliado', 'Persona', 'Pago', 'Fecha del pago', 'Anotado el', 'Anotado por'], controlInterno: true, acciones: [] },
                ],
            },
            {
                // «Base de datos» de Préstamos (UMBRAL › Préstamos › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de Préstamos con aliados. SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=loans) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-loans', labelKey: 'menu.saasDbLoans', href: 'Admin-BaseDatos.html?servicio=loans',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Espacios compartidos en Mi cartera (Mi cartera de servicios, pieza 4, 2026-12-12): SGN abre o cierra el servicio para todas las personas (apagado por omisión) y fija los topes (espacios por persona y personas por espacio). La pantalla solo muestra
                // totales ANÓNIMOS por mes: SGN nunca ve nombres, celulares ni montos. Admin-Espacios.html + server.js/endSpacesAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición
                // (LEAVES de endSpacesAdmin.js: tabla::a0 abrir o cerrar Espacios, a1 cambiar los topes). Lo nuevo va al final.
                itemId: 'saas-spaces', labelKey: 'menu.saasSpaces', href: 'Admin-Espacios.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Espacios creados', 'Personas que entraron', 'Gastos registrados', 'Pagos confirmados'],
                        ['Abrir o cerrar Espacios compartidos', 'Cambiar los topes de Espacios compartidos']),
                ],
            },
            {
                // «Base de datos» de Plan Equipo (UMBRAL › Plan Equipo › Administración; Daniel, 2026-12-15, Detalle 6): las tablas de Espacios compartidos (Plan Equipo). SOLO LECTURA y solo CONTEOS ANÓNIMOS por tabla (filas, tamaño aproximado y estado) más la última copia de respaldo de TODA la base;
                // jamás una fila, un nombre ni un monto. Una sola página para los 8 servicios (Admin-BaseDatos.html?servicio=spaces) y una sola ruta (server.js → endUmbralDb.js). Sin botones: ver la pantalla = tener cualquier hoja suya.
                // El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-spaces', labelKey: 'menu.saasDbSpaces', href: 'Admin-BaseDatos.html?servicio=spaces',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» del Calendario (UMBRAL › Calendario › Administración; Daniel, 2026-12-18: el noveno servicio de Umbral): ver el de Plan Equipo (saas-db-spaces). Solo CONTEOS ANÓNIMOS de ec_cal_events; jamás un título, un lugar ni un nombre. Misma página
                // (Admin-BaseDatos.html?servicio=calendar) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-calendar', labelKey: 'menu.saasDbCalendar', href: 'Admin-BaseDatos.html?servicio=calendar',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de Capacitación (UMBRAL › Capacitación › Administración; Daniel, 2026-12-21): ver el del Calendario (saas-db-calendar). Solo CONTEOS ANÓNIMOS de ec_train_* (planes, capacitaciones, personas y avance); jamás un nombre de plan ni un nombre de persona. Misma página
                // (Admin-BaseDatos.html?servicio=training) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-training', labelKey: 'menu.saasDbTraining', href: 'Admin-BaseDatos.html?servicio=training',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de Consejos (UMBRAL › Consejos › Administración; Daniel, 2026-12-21: Consejos es un servicio como los demás): ver el de Plan Equipo (saas-db-spaces). Solo CONTEOS ANÓNIMOS de ec_tip_saves, ec_tip_recent y ec_tip_useful (lo que HIZO cada persona);
                // jamás quién guardó qué. Misma página (Admin-BaseDatos.html?servicio=tips) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-tips', labelKey: 'menu.saasDbTips', href: 'Admin-BaseDatos.html?servicio=tips',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de Frases (UMBRAL › Frases › Administración; 2026-12-22): ver el de Consejos (saas-db-tips). Solo CONTEOS ANÓNIMOS de ec_frase_saves (lo que HIZO cada persona); jamás quién guardó qué. Misma página (Admin-BaseDatos.html?servicio=frases) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-frases', labelKey: 'menu.saasDbFrases', href: 'Admin-BaseDatos.html?servicio=frases',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» del Checador personal (UMBRAL › Checador › Administración; 2026-12-22): ver el de Frases (saas-db-frases). Solo CONTEOS ANÓNIMOS de chkp_places, chkp_jornada, chkp_punches y chkp_consents (lo que HIZO cada persona); jamás quién checó, cuándo ni dónde.
                // Misma página (Admin-BaseDatos.html?servicio=checador) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-checador', labelKey: 'menu.saasDbChecador', href: 'Admin-BaseDatos.html?servicio=checador',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de Mercadito (UMBRAL › Mercadito › Administración; 2026-12-22, pieza 1): Mercadito todavía no guarda nada de las personas (las publicaciones llegan en la pieza 2): la pantalla lo dice, como la de Conecta y GPS. SOLO LECTURA y solo CONTEOS ANÓNIMOS. Misma página (Admin-BaseDatos.html?servicio=mercadito) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-mercadito', labelKey: 'menu.saasDbMercadito', href: 'Admin-BaseDatos.html?servicio=mercadito',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // «Base de datos» de Notas (UMBRAL › Notas › Administración; Daniel, 2026-12-18: Notas es un servicio como Finanzas): ver el de Plan Equipo (saas-db-spaces). Solo CONTEOS ANÓNIMOS de ec_note_cats, ec_notes y ec_note_items;
                // jamás un título, un texto ni un nombre. Misma página (Admin-BaseDatos.html?servicio=notes) y misma ruta. El ORDEN de columnas no debe cambiar una vez guardado.
                itemId: 'saas-db-notes', labelKey: 'menu.saasDbNotes', href: 'Admin-BaseDatos.html?servicio=notes',
                apartados: [
                    tablaApartado('tabla',
                        ['Qué guarda', 'Tabla', 'Filas', 'Tamaño aproximado', 'Estado'],
                        []),
                ],
            },
            {
                // Textos legales (Servicio a Cliente; Daniel, 2026-12-11, Pieza 1): SGN escribe y publica el Aviso de privacidad y los Términos y condiciones que valen para TODAS las compañías (Admin-TextosLegales.html,
                // server.js /api/admin/legal-texts y las páginas públicas Privacidad.html / Terminos.html). Cada publicación es una versión nueva que no se cambia. Ver la pantalla = tener esta hoja; Publicar un texto = a0
                // (server.js LEGAL_LEAVES): no cambiar el orden. Por defecto solo admin_saas. Las compañías no la ven: solo ven los enlaces del Login y de «Seguridad de mi cuenta».
                // Mi cartera de servicios, pieza 2: «Abrir o cerrar Finanzas personales» = a1 (el interruptor global de Finanzas personales para clientes, apagado por omisión). Lo nuevo va al final.
                itemId: 'saas-legal-texts', labelKey: 'menu.saasLegalTexts', href: 'Admin-TextosLegales.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Tipo', 'Versión', 'Título', 'Largo del texto', 'Publicado el', 'Publicado por'],
                        ['Publicar un texto', 'Abrir o cerrar Finanzas personales']),
                ],
            },
            {
                // Lista de precios (Cobro, pieza 2; Servicio a Cliente › Preparar; Daniel, 2026-12-13): SGN escribe lo que cobra al mes por cada apartado que un negocio contrata además de su nivel, la moneda de la lista y la cuota por cliente final («Parte de SGN»).
                // Nada viene escrito de fábrica (todo nace «sin definir» = 0). SGN no guarda tarjetas ni mueve dinero. Admin-Precios.html + server.js/billingRoutes.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su
                // posición (LEAVES de billingRoutes.js: tabla::a0 cambiar el precio de un apartado, a1 cambiar la moneda, a2 cambiar la cuota por cliente final, a3 cambiar quién les cobra a los clientes finales y a4 cambiar el porcentaje de SGN: Cobro, pieza 3). Lo nuevo va al final.
                itemId: 'saas-prices', labelKey: 'menu.saasPrices', href: 'Admin-Precios.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Tipo', 'Apartado', 'Precio al mes', 'Moneda', 'Último cambio'],
                        ['Cambiar el precio de un apartado', 'Cambiar la moneda de la lista', 'Cambiar la cuota por cliente final', 'Cambiar quién les cobra a los clientes finales', 'Cambiar el porcentaje de SGN']),
                ],
            },
            {
                // Aprender en Mi cartera (Mi cartera de servicios, pieza 3, 2026-12-12): SGN abre o cierra «Aprender» para todas las personas (apagado por omisión) y fija el tope de videos por negocio. Los videos los publica cada NEGOCIO (solo enlaces);
                // la pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve qué negocio, qué persona ni qué video. Admin-Aprender.html + server.js/endLearnAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor
                // lee los botones por su posición (LEAVES de endLearnAdmin.js: tabla::a0 abrir o cerrar Aprender, a1 cambiar el tope). Lo nuevo va al final.
                itemId: 'saas-learn', labelKey: 'menu.saasLearn', href: 'Admin-Aprender.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Negocios que publicaron', 'Videos publicados', 'Personas que vieron', 'Vistas'],
                        ['Abrir o cerrar Aprender', 'Cambiar el tope de videos por negocio']),
                ],
            },
            {
                // «Prospectos» (UMBRAL › Para todos › Operaciones; Daniel, 2026-12-16): quién pidió que SGN lo contacte («Que me contacten» en la App 2), quién probó un servicio y quién pidió contratarlo, con su seguimiento. Admin-Prospectos.html + server.js/endUmbralProspectsAdmin.js.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endUmbralProspectsAdmin.js: tabla::a0 registrar contacto, a1 programar seguimiento, a2 cambiar el estado). Lo nuevo va al final.
                // Por omisión solo admin_saas; de la persona solo se ve el celular tapado y, si ella pidió que la contacten y aceptó, el celular completo y el correo.
                itemId: 'saas-prospects', labelKey: 'menu.saasProspects', href: 'Admin-Prospectos.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Servicio', 'Cómo llegó', 'Estado', 'Próximo seguimiento', 'Llegó el'],
                        ['Registrar contacto', 'Programar seguimiento', 'Cambiar el estado']),
                ],
            },
            {
                // «Fechas especiales» (UMBRAL › Para todos › Administración; Daniel, 2026-12-16): las fechas que ve TODA la gente en el encabezado de «Servicios» de la App 2 (nivel «Plataforma») y las festivas de fábrica que se encienden o apagan.
                // Admin-FechasEspeciales.html + server.js/endDatesAdmin.js. Niveles: Plataforma, Servicio y Aliado (las de un aliado pasan por aprobación; «Aplica en» dice cuál servicio o aliado). La pestaña «Permisos de aliados» (lo que cada plan permite) vive en la misma pantalla.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endDatesAdmin.js: tabla::a0 crear y editar, a1 programar y retirar (también aprueba o pide cambios a las de aliados), a2 eliminar, a3 encender o apagar las de fábrica, a4 cambiar los permisos de aliados por plan). Lo nuevo va al final.
                // Por omisión solo admin_saas. Lo que se publica lo ve toda la gente en su app, así que «Programar» (a1) va aparte de «Crear y editar» (a0).
                itemId: 'saas-dates', labelKey: 'menu.saasDates', href: 'Admin-FechasEspeciales.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Fecha', 'Nombre', 'Nivel', 'Aplica en', 'Se repite', 'Estado', 'Origen'],
                        ['Crear y editar fechas', 'Programar y retirar fechas', 'Eliminar fechas', 'Encender o apagar las de fábrica', 'Cambiar los permisos de aliados por plan']),
                ],
            },
            {
                // «Servicios próximos» (UMBRAL › Para todos; Daniel, 2026-12-22: «el logo en pequeño y al dar clic te mande a qué es, beneficios, etc.»): lo que dice la pantalla «Qué es» de la App 2 (Umbral) de cada servicio que aún no abre: una línea de qué es,
                // hasta tres beneficios y «Cuándo», en español y en inglés, y si su ficha se ve en el Inicio. Qué servicio sale como «Próximamente» lo decide el sistema (sus interruptores), no esta pantalla. Una fila nunca se borra (se oculta su ficha).
                // Admin-ServiciosProximos.html + server.js/endSoonAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endSoonAdmin.js: tabla::a0 escribir los textos, a1 mostrar u ocultar la ficha). Lo nuevo va al final.
                // Los textos son de UNA línea y siempre se muestran como texto (nunca HTML). Por omisión solo admin_saas. Lo que se escribe lo ve toda la gente en su app, así que «Mostrar u ocultar la ficha» (a1) va aparte de «Escribir los textos» (a0).
                itemId: 'saas-soon', labelKey: 'menu.saasSoon', href: 'Admin-ServiciosProximos.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Servicio', 'Qué es (español)', 'Qué es (inglés)', 'Beneficios (español)', 'Beneficios (inglés)', 'Cuándo (español)', 'Cuándo (inglés)', 'Ficha en el Inicio', 'Estado'],
                        ['Escribir los textos', 'Mostrar u ocultar la ficha']),
                ],
            },
            {
                // «Noticias» (UMBRAL › Para todos › Administración; Daniel, 2026-12-24): las noticias que ve toda la gente en «Novedades» de la App 2.
                // Admin-Noticias.html + server.js/endNewsAdmin.js. Solo SGN las escribe; solo las PUBLICADAS las ve la gente, desde su día y hasta el «Hasta» (vacío = se quedan).
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endNewsAdmin.js: tabla::a0 crear y editar, a1 publicar y retirar, a2 eliminar). Lo nuevo va al final.
                // Por omisión solo admin_saas. Lo que se publica lo ve toda la gente en su app, así que «Publicar y retirar» (a1) va aparte de «Crear y editar» (a0).
                itemId: 'saas-news', labelKey: 'menu.saasNews', href: 'Admin-Noticias.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Título', 'Noticia', 'Sale', 'Estado'],
                        ['Crear y editar noticias', 'Publicar y retirar noticias', 'Eliminar noticias']),
                ],
            },
            {
                // «Frases del día» (UMBRAL › Para todos › Administración; Daniel, 2026-12-16): las frases cortas que ve toda la gente en «Novedades» de la App 2 (la tarjeta «Frase de hoy» y «Frases anteriores»).
                // Admin-Frases.html + server.js/endPhrasesAdmin.js. Cada frase sale cada día (rotación), un día concreto o varios días seguidos; solo las PROGRAMADAS las ve la gente. Pieza 1: solo las de SGN.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endPhrasesAdmin.js: tabla::a0 crear y editar, a1 programar y retirar, a2 eliminar). Lo nuevo va al final.
                // Por omisión solo admin_saas. Lo que se programa lo ve toda la gente en su app, así que «Programar» (a1) va aparte de «Crear y editar» (a0).
                itemId: 'saas-phrases', labelKey: 'menu.saasPhrases', href: 'Admin-Frases.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Frase', 'Sale', 'Estado', 'Firma'],
                        ['Crear y editar frases', 'Programar y retirar frases', 'Eliminar frases']),
                ],
            },
            {
                // «Consejos» (UMBRAL › Consejos › Administración; Daniel, 2026-12-20; desde 2026-12-21 es un servicio con su prueba y su contrato, como Notas): los consejos que ve quien lo usa en el servicio «Consejos» de la App 2 (Hoy, Temas y Guardados). Admin-Consejos.html + server.js/endTipsAdmin.js.
                // Estados: borrador, en revisión y publicado; solo los PUBLICADOS los ve la gente. Un tema delicado (salud, leyes o dinero) no se publica sin «Revisado por» un profesional.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endTipsAdmin.js: tabla::a0 crear y editar, a1 publicar y retirar, a2 eliminar, a3 abrir para todas las personas y cambiar el aviso). Lo nuevo va al final.
                // Por omisión solo admin_saas. Lo que se publica lo ve toda la gente en su app, así que «Publicar y retirar» (a1) va aparte de «Crear y editar» (a0).
                itemId: 'saas-tips', labelKey: 'menu.saasTips', href: 'Admin-Consejos.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Consejo', 'Tema', 'Etapas', 'Tipo', 'Estado', 'Cuándo sale', 'Revisado por', 'Me sirvió'],
                        ['Crear y editar consejos', 'Publicar y retirar consejos', 'Eliminar consejos', 'Abrir para todas las personas y cambiar el aviso']),
                ],
            },
            {
                // «Catálogo» de Frases (UMBRAL › Frases › Administración; Daniel, 2026-12-21 «catálogo inmenso de frases, poemas y poesía»; construido 2026-12-22): cada texto con su autor, tipo, temas, ocasiones, época, país, FUENTE y ESTADO LEGAL (dominio público, cita breve con fuente, con permiso, por revisar o propia de SGN).
                // Admin-FrasesCatalogo.html + server.js/endFrasesAdmin.js. Lo que entra por Excel nace «Por revisar» y no se publica solo; solo los PUBLICADOS con estado legal permitido los ve la gente en el servicio Frases de la App 2.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endFrasesAdmin.js: tabla::a0 crear y editar, a1 publicar y retirar, a2 eliminar, a3 importar de Excel). Lo nuevo va al final.
                // Por omisión solo admin_saas. Lo que se publica lo ve toda la gente que usa el servicio, así que «Publicar y retirar» (a1) y «Importar de Excel» (a3) van aparte de «Crear y editar» (a0).
                itemId: 'saas-frases-catalog', labelKey: 'menu.saasFrasesCatalog', href: 'Admin-FrasesCatalogo.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Texto', 'Autor', 'Tipo', 'Temas', 'Idioma', 'Estado legal', 'Estado'],
                        ['Crear y editar textos', 'Publicar y retirar textos', 'Eliminar textos', 'Importar de Excel']),
                ],
            },
            {
                // «Autores» de Frases (UMBRAL › Frases › Administración; 2026-12-22): cada autor con sus años, país, época y una ficha corta; Admin-FrasesAutores.html + server.js/endFrasesAdmin.js. Un autor solo se enseña a la gente si tiene al menos un texto publicado.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado (LEAVES de endFrasesAdmin.js: tabla::a0 crear y editar autores, a1 eliminar autores). Por omisión solo admin_saas.
                itemId: 'saas-frases-authors', labelKey: 'menu.saasFrasesAuthors', href: 'Admin-FrasesAutores.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Autor', 'Años', 'País', 'Época', 'Textos', 'Publicados'],
                        ['Crear y editar autores', 'Eliminar autores']),
                ],
            },
            {
                // «Cobro del servicio» (UMBRAL › cada servicio › Administración; Daniel, 2026-12-15): lo que la persona ve en la hoja de cobro de su app (plan, precio al mes, días de prueba y «cómo se paga»), cerrar el servicio a todas las personas y atender las solicitudes de «Contratar» (confirmar con una fecha «hasta» o rechazar).
                // Una sola página para los 11 servicios (Admin-Cobro.html?servicio=…) y una sola familia de rutas (server.js → endUmbralChargeAdmin.js); cada servicio con su propia hoja. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición
                // (LEAVES de endUmbralChargeAdmin.js: tabla::a0 cambiar plan, precio, días y «cómo se paga»; a1 cerrar o abrir el servicio a todas; a2 confirmar o rechazar solicitudes). Por omisión solo admin_saas. A quien atiende solo se le enseña el nombre y el celular tapado; nunca datos de sus servicios. Lo nuevo va al final.
                itemId: 'saas-charge-finance', labelKey: 'menu.saasChargeFinance', href: 'Admin-Cobro.html?servicio=finance',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Facturas (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-invoices', labelKey: 'menu.saasChargeInvoices', href: 'Admin-Cobro.html?servicio=invoices',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Conecta (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-connect', labelKey: 'menu.saasChargeConnect', href: 'Admin-Cobro.html?servicio=connect',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de GPS (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-gps', labelKey: 'menu.saasChargeGps', href: 'Admin-Cobro.html?servicio=gps',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Inversiones (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-invest', labelKey: 'menu.saasChargeInvest', href: 'Admin-Cobro.html?servicio=invest',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Préstamos (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-loans', labelKey: 'menu.saasChargeLoans', href: 'Admin-Cobro.html?servicio=loans',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Plan Equipo (UMBRAL; Daniel, 2026-12-15): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-spaces', labelKey: 'menu.saasChargeSpaces', href: 'Admin-Cobro.html?servicio=spaces',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» del Calendario (UMBRAL; Daniel, 2026-12-18): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-calendar', labelKey: 'menu.saasChargeCalendar', href: 'Admin-Cobro.html?servicio=calendar',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Capacitación (UMBRAL; Daniel, 2026-12-21): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-training', labelKey: 'menu.saasChargeTraining', href: 'Admin-Cobro.html?servicio=training',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Consejos (UMBRAL; Daniel, 2026-12-21: «al final del día es un servicio»): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-tips', labelKey: 'menu.saasChargeTips', href: 'Admin-Cobro.html?servicio=tips',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Frases (UMBRAL; 2026-12-22): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-frases', labelKey: 'menu.saasChargeFrases', href: 'Admin-Cobro.html?servicio=frases',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» del Checador (UMBRAL; 2026-12-22): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado. El mes de prueba y el contrato son los de todos los servicios.
                itemId: 'saas-charge-checador', labelKey: 'menu.saasChargeChecador', href: 'Admin-Cobro.html?servicio=checador',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Mercadito (UMBRAL; 2026-12-22, pieza 1): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado. El precio, el plan y el mes de prueba los captura SGN aquí: Mercadito no trae ninguna cifra inventada. SGN nunca guarda tarjetas ni mueve dinero.
                itemId: 'saas-charge-mercadito', labelKey: 'menu.saasChargeMercadito', href: 'Admin-Cobro.html?servicio=mercadito',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // «Cobro del servicio» de Notas (UMBRAL; Daniel, 2026-12-18: Notas es un servicio como Finanzas): ver el primero de esta lista (saas-charge-finance). Misma página y mismas rutas; el ORDEN de columnas y botones no debe cambiar una vez guardado.
                itemId: 'saas-charge-notes', labelKey: 'menu.saasChargeNotes', href: 'Admin-Cobro.html?servicio=notes',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
            {
                // Notas en Mi cartera (Mi cartera de servicios, pieza 1, 2026-12-18): SGN abre o cierra el servicio para todas las personas (apagado por omisión); Notas NO tiene topes (Daniel, 2026-12-18) y el precio lo define Daniel. La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, textos ni qué nota es de quién. Admin-Notas.html + server.js/endNotesAdmin.js. El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor
                // lee los botones por su posición (LEAVES de endNotesAdmin.js: tabla::a0 abrir o cerrar Notas; tabla::a1 abrir o cerrar Compartir notas). Lo nuevo va al final.
                itemId: 'saas-notes', labelKey: 'menu.saasNotes', href: 'Admin-Notas.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Mes', 'Personas nuevas', 'Notas', 'Categorías'],
                        ['Abrir o cerrar Notas', 'Abrir o cerrar Compartir notas']),
                ],
            },
            {
                // «Cobro · Todos los servicios» (UMBRAL › Para todos › Administración; Daniel, 2026-12-21: «una sola pantalla de Cobro para todos juntos»): la MISMA página del Cobro sin ?servicio=, con las solicitudes de los 11 servicios en una tabla y una fila de servicios
                // para elegir cuál ver, cobrar o cerrar. Sus tres botones van en las MISMAS posiciones que los de cada servicio (LEAVES de endUmbralChargeAdmin.js: tabla::a0 cambiar plan, precio, días y «cómo se paga», y la cuenta de depósito; a1 cerrar o abrir
                // un servicio a todas; a2 confirmar o rechazar solicitudes y ver su comprobante) y valen para CADA servicio. Por omisión solo admin_saas. El ORDEN de columnas y botones no debe cambiar una vez guardado. Lo nuevo va al final.
                itemId: 'saas-charge-all', labelKey: 'menu.saasChargeAll', href: 'Admin-Cobro.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Persona', 'Celular', 'Servicio', 'Solicitada el'],
                        ['Cambiar el plan, el precio, los días de prueba y «cómo se paga»', 'Cerrar o abrir el servicio a todas las personas', 'Confirmar o rechazar solicitudes de contratación']),
                ],
            },
        ],
    },
    {
        groupId: 'saasConfig', labelKey: 'menu.saasConfig',
        screens: [
            // saas-module-costs (Costo Accesos-Permisos) removed, 2026-09-30
            // -- replaced by the cost cascade (Árbol Maestro -> Giro -> Plan,
            // see db.js's resolveCostAdjustment). Its own $ icon now lives on
            // Nuestras Giros/Nuestros Planes themselves (saas-business-sectors/
            // saas-plans), not a separate catalog entry.
            // Primera de Configuración SaaS (Daniel, 2026-12-07: «Árbol Maestro SaaS sigue primera» en «Accesos y equipo»): es el orden de fábrica, el que usa la barra lateral sin orden guardado;
            // así un Guardar sin reordenar no la baja. Con un orden guardado en el Árbol Maestro SaaS manda ese orden, como siempre.
            // "Árbol Maestro SaaS" describing itself -- same self-referential
            // pattern the client tree's own "Árbol de Permisos Maestro" uses
            // above (saas-master-permissions-tree). Moved here from a
            // GENERAL_ITEMS leaf, confirmed live, 2026-09-30: "porque en el
            // árbol del saas no se ve el árbol Maestro del saas?" -- it needs
            // to sit alongside its REAL sidebar siblings (Costo Accesos-
            // Permisos, Equipo SaaS, Nuestros Respaldos, Material de Apoyo,
            // see saasConfigSubmenu in Dashboard.js), not under Accesos
            // Generales next to Inicio/Panel/Tablero, which is a different
            // grouping than the real sidebar ever had.
            {
                itemId: 'saas-master-tree', labelKey: 'menu.saasMasterTree', href: 'Admin-ArbolMaestroSaaS.html',
                apartados: [
                    // Los controles reales del Árbol Maestro SaaS, uno por acceso. El ORDEN no debe cambiar una vez
                    // guardado en producción (cada posición es el id a0..a7 que usan las cuentas): Guardar
                    // ya era a0, lo nuevo va al final. Admin-ArbolMaestroSaaS.js los revisa en pantalla
                    // (canUse) y server.js en cada ruta (requireSaasMasterTreeControl).
                    { id: 'controles', label: 'Controles del árbol', acciones: [
                        'Guardar', 'Cambiar estatus', 'Cambiar Web y App', 'Cambiar clasificación',
                        'Personalizar colores', 'Reordenar', 'Navegar', 'Ver cambios', 'Autorizar colores',
                    ] },
                ],
            },
            {
                itemId: 'saas-team', labelKey: 'menu.saasTeam', href: 'Admin-EquipoSaaS.html',
                apartados: [
                    // controlInterno: true (via tablaApartado) -- confirmed
                    // live, 2026-09-28. Column/action list kept as-is here (not
                    // backfilling the Status column or the 3 newer row
                    // icons added later this session -- separate, narrower
                    // catalog-accuracy cleanup, not part of this fix).
                    // Lo nuevo va al final (las hojas guardadas dependen de la posición): c4 y c5 son las columnas del Soporte (Nivel 4) y a1 el botón que las cambia (server.js: PUT /api/admin/saas-users/:id/support-scope).
                    tablaApartado('tabla', ['Username', 'Nombre', 'Email', 'Fecha de creación', 'Giros que atiende', 'Departamentos que atiende'], ['+ Nuevo Admin SaaS', 'Elegir giros y departamentos que atiende'], ['Acceso de esta cuenta']),
                    // Modal: Acceso de la cuenta -- un árbol propio (ver
                    // SAAS_PERMISSION_CATALOG en Admin-EquipoSaaS.js), una
                    // pantalla por Apartado en vez de una sola fila con el
                    // texto embarrado -- confirmado con el usuario que cada
                    // acción debe ir en su propia fila, no agrupada. Los 6
                    // anidan bajo el ícono real "Acceso de esta cuenta"
                    // (ahora su propia fila en Acciones) en vez de flotar
                    // sueltos bajo la clasificación en general.
                    { id: 'modal-acceso-clientes', label: 'Modal: Acceso de cuenta → Nuestros Clientes', acciones: ['Ver', 'Editar', 'Crear', 'Activar/Desactivar', 'Reset'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                    { id: 'modal-acceso-planes', label: 'Modal: Acceso de cuenta → Nuestros Planes', acciones: ['Ver', 'Editar', 'Crear', 'Activar/Desactivar'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                    { id: 'modal-acceso-costos', label: 'Modal: Acceso de cuenta → Costos de Módulos', acciones: ['Ver', 'Editar'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                    { id: 'modal-acceso-apps', label: 'Modal: Acceso de cuenta → Nuestras Apps', acciones: ['Ver', 'Editar', 'Crear'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                    { id: 'modal-acceso-respaldos', label: 'Modal: Acceso de cuenta → Nuestros Respaldos', acciones: ['Ver', 'Descargar'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                    { id: 'modal-acceso-apoyo', label: 'Modal: Acceso de cuenta → Material de Apoyo', acciones: ['Ver', 'Subir'], nestUnder: { host: 'tabla', column: 'Acceso de esta cuenta' } },
                ],
            },
            {
                itemId: 'saas-backups', labelKey: 'menu.ourBackups', href: 'Admin-NuestrosRespaldos.html',
                apartados: [
                    tablaApartado('tabla', ['Nombre de archivo', 'Pantalla', 'Tipo de evidencia', 'Fecha de registro'], ['Seleccionar cliente', 'Descargar']),
                ],
            },
            {
                itemId: 'saas-material-apoyo', labelKey: 'menu.ourSupportMaterial', href: 'Admin-MaterialApoyo.html',
                apartados: [
                    tablaApartado('tabla', ['Título', 'Nombre de archivo', 'Subido por', 'Fecha de subida'], ['Filtros en cascada (Cliente/Depto/Área/Categoría)', '+ Subir archivo', 'Descargar', 'Eliminar']),
                ],
            },
            {
                // «Fichas de acceso» (Configuración SaaS › Plataforma; Daniel, maqueta «Material de apoyo por acceso» 2026-12-02; construido 2026-12-23): la ficha de cada pantalla y sus 15 preguntas de evaluación (una sola vez para todas las compañías) y el interruptor que
                // enciende o apaga las evaluaciones (APAGADAS por omisión). Admin-FichasAcceso.html + server.js/materialEvalAdmin.js. No se publica con menos de 15 preguntas completas.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de materialEvalAdmin.js: tabla::a0 crear y editar fichas, a1 publicar y retirar fichas, a2 eliminar fichas, a3 encender y apagar las evaluaciones). Lo nuevo va al final.
                // Por omisión solo admin_saas: publicar y encender afectan a todas las compañías, por eso van aparte de «Crear y editar» (a0).
                itemId: 'saas-eval-sheets', labelKey: 'menu.saasEvalSheets', href: 'Admin-FichasAcceso.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Pantalla', 'Resumen', 'Preguntas', 'Estado'],
                        ['Crear y editar fichas', 'Publicar y retirar fichas', 'Eliminar fichas', 'Encender y apagar las evaluaciones']),
                ],
            },
            {
                // Auditoría de Límites: solo lectura (server.js /api/admin/limits-audit). Por defecto solo admin_saas.
                itemId: 'saas-limits-audit', labelKey: 'menu.limitsAudit', href: 'Admin-AuditoriaLimites.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Ver la auditoría'] },
                ],
            },
            {
                // Relación de Accesos (pieza 5 de Códigos desde TI): por cada acceso, su mínimo indispensable y lo que toca (server.js /api/admin/access-relations). Ver = a0, Guardar = a1; por defecto solo admin_saas.
                itemId: 'saas-access-relations', labelKey: 'menu.accessRelations', href: 'Admin-RelacionAccesos.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Ver la relación', 'Guardar relaciones'] },
                ],
            },
            {
                // «Actualizaciones del sistema» (Configuración SaaS › Plataforma; Daniel, 2026-12-20): la bitácora de cada cambio puesto en producción: cuándo se autorizó, qué cambió y para qué sirve.
                // Admin-Actualizaciones.html + server.js/endUpdatesAdmin.js. Nunca se borra una entrada (si se quita del sistema queda «Revertido»). Es una bitácora interna, no una firma electrónica.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endUpdatesAdmin.js: tabla::a0 crear y editar, a1 autorizar). Lo nuevo va al final.
                // Por omisión solo admin_saas. Quién la autoriza, la pone en producción, la revierte y decide quién la ve (a1) va aparte de «Crear y editar» (a0).
                itemId: 'saas-updates', labelKey: 'menu.saasUpdates', href: 'Admin-Actualizaciones.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Autorizada el', 'Autorizó', 'Cambio', 'Dónde', 'Estado'],
                        ['Crear y editar actualizaciones', 'Autorizar, poner en producción, revertir y decidir quién la ve']),
                ],
            },
            {
                // Reinicio del Sistema: borra los registros de uso y deja la configuración (server.js /api/admin/system-reset/*). El servidor
                // además exige ser admin_saas, así que este acceso solo decide quién VE la pantalla; por defecto solo admin_saas.
                itemId: 'saas-system-reset', labelKey: 'menu.systemReset', href: 'Admin-ReinicioSistema.html',
                apartados: [
                    { id: 'controles', label: 'Controles de la pantalla', acciones: ['Ver el reinicio'] },
                ],
            },
            {
                // «Registro del sistema» (Configuración SaaS › Desarrollo Web; Daniel, 2026-12-22): la matriz de TODO lo construido y lo que falta, con su % de avance (Web, App 1, App 2, tu prueba y encendida).
                // Admin-RegistroSistema.html + server.js/endDevRegistryAdmin.js. Una fila nunca se borra (se desactiva y deja de contar). Es un registro interno de trabajo, no un documento legal.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endDevRegistryAdmin.js: tabla::a0 crear y editar, a1 desactivar y reactivar, a2 comentar y dejar el acuerdo). Lo nuevo va al final.
                // «Comentarios y acuerdo» (PIEZA 3): la línea de tiempo de lo que SGN recomienda, lo que responde Daniel y el acuerdo final; solo se agrega (endDevNotesAdmin.js). Por omisión solo admin_saas.
                itemId: 'saas-dev-registry', labelKey: 'menu.saasDevRegistry', href: 'Admin-RegistroSistema.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Parte del sistema', 'Ruta', 'Web', 'App 1', 'App 2', 'Tu prueba', 'Encendida', 'Avance', 'Qué falta', 'Comentarios y acuerdo'],
                        ['Crear y editar filas del registro', 'Desactivar y reactivar filas', 'Comentar y dejar el acuerdo']),
                ],
            },
            {
                // «Accesos del sistema» (Configuración SaaS › Desarrollo Web; Daniel, 2026-12-22; Registro del sistema PIEZA 2): el Registro del sistema ACCESO POR ACCESO, sobre el árbol real de accesos (departamentos, áreas, apartados,
                // pantallas, bloques de columnas, columnas, botones e iconos), un nivel por vez, con marcas que se heredan y las «reglas que se quedaron». Admin-AccesosSistema.html + server.js/endDevTreeAdmin.js.
                // El ORDEN de columnas y botones no debe cambiar una vez guardado: el servidor lee los botones por su posición (LEAVES de endDevTreeAdmin.js: tabla::a0 marcar accesos, a1 anotar qué hace y reglas, a2 comentar y dejar el acuerdo). Lo nuevo va al final.
                // Es un registro interno de trabajo, no un documento legal. Por omisión solo admin_saas.
                itemId: 'saas-dev-tree', labelKey: 'menu.saasDevTree', href: 'Admin-AccesosSistema.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Tipo', 'Acceso', 'Qué es o qué hace', 'Web', 'App 1', 'App 2', 'Tu prueba', 'Encendida', 'Avance', 'Reglas que se quedaron', 'Cuántos hay adentro', 'Comentarios'],
                        ['Marcar accesos', 'Anotar qué hace y reglas', 'Comentar y dejar el acuerdo']),
                ],
            },
            {
                // «Mapa de relaciones» (Configuración SaaS › Desarrollo Web; Daniel, 2026-12-22; Registro del sistema PIEZA 4): el mapa general (SGN, cliente contratado, persona) y la cadena de cada servicio de UMBRAL. SOLO LECTURA:
                // no guarda nada. Admin-MapaRelaciones.html + server.js/endDevMapAdmin.js. Una hoja: tabla::a0 «Ver y actualizar el cálculo» (el servidor la lee por su posición: NO cambiar el orden). Por omisión solo admin_saas.
                itemId: 'saas-dev-map', labelKey: 'menu.saasDevMap', href: 'Admin-MapaRelaciones.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Servicio', 'Interruptor', 'Pantalla en SGN', 'Base de datos', 'Cobro', 'Actividad', 'Calendario', 'Modo ayuda', 'Estado'],
                        ['Ver y actualizar el cálculo']),
                ],
            },
            {
                // «Sueltos» (Configuración SaaS › Desarrollo Web; Daniel, 2026-12-22; Registro del sistema PIEZA 4): lo que quedó suelto o a medias, detectado AUTOMÁTICAMENTE por el servidor (11 reglas). SOLO LECTURA: no guarda nada.
                // Admin-Sueltos.html + server.js/endDevMapAdmin.js. Una hoja: tabla::a0 «Ver y actualizar el cálculo» (por posición: NO cambiar el orden). Por omisión solo admin_saas.
                itemId: 'saas-dev-loose', labelKey: 'menu.saasDevLoose', href: 'Admin-Sueltos.html',
                apartados: [
                    tablaApartado('tabla',
                        ['Regla', 'Qué es', 'Dónde está', 'Por qué importa', 'Qué hacer', 'Estado'],
                        ['Ver y actualizar el cálculo']),
                ],
            },
        ],
    },
];
