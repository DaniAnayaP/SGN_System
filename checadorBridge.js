'use strict';
// Puente entre las rutas del NEGOCIO del Checador (endChecadorRoutes.js) y las de la persona en Umbral (endChecadorPersonRoutes.js, «De mi negocio»).
// endChecadorRoutes.js registra aquí su lógica al arrancar; la App 2 la pide al atender cada solicitud (así el orden en que se cargan las rutas no importa).
let impl = null;
module.exports = { set(next) { impl = next; }, get() { return impl; } };
