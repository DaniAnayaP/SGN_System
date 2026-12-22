'use strict';
// ---------------------------------------------------------------------------
// REGISTRO DEL SISTEMA — PIEZA 3: notas de siembra (Daniel, 2026-12-22). Se siembran UNA sola vez, solo si la tabla dev_registry_notes está vacía (ver endDevNotesDb.js).
// Cada nota va ligada a una fila de la matriz por su clave de siembra (seedKey = la de endDevRegistrySeed.js). Textos breves y fieles a lo dicho: NO se inventa ninguna decisión.
// `at` es el momento real (UTC); nunca una fecha futura. El autor de lo sembrado es «sistema».
// kind: recommendation = «Mi recomendación» · answer = «Tu respuesta» · agreement = «Acuerdo final» (el último acuerdo de una fila es el vigente).
// ---------------------------------------------------------------------------
const DAY = '2026-12-22T18:00:00Z';
const at = (seconds) => new Date(Date.parse(DAY) + seconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');

module.exports = [
    // CHECADOR (el módulo del Checador; fila «Recursos Humanos › Checador › Mi checador y equipo»): la conversación y el acuerdo vigente
    { seedKey: 'reg-024', kind: 'recommendation', at: at(0), text: 'Tres modos: personal (con prueba de 30 días y tiempo extra), de un negocio contratado y de un grupo de equipo.' },
    { seedKey: 'reg-024', kind: 'answer', at: at(1), text: 'Sí, con prueba de 30 días y con tiempo extra. Sí a las recomendaciones. Termina y súbelo.' },
    { seedKey: 'reg-024', kind: 'agreement', at: at(2), text: 'Checador de la persona, del negocio y de su equipo, con prueba de 30 días y tiempo extra; subido el 22 dic 2026 (personal 7f1928a9, equipo 0a6f8810); apagado hasta que SGN abra los interruptores; el cobro del equipo va dentro del servicio Checador (precio aparte = decisión de Daniel).' },

    // PENDIENTES QUE ESPERAN SU DECISIÓN: una recomendación en cada parte, sin acuerdo
    { seedKey: 'reg-045', kind: 'recommendation', at: at(10), text: 'Respaldos del sistema: la pantalla está aparcada y falta decidir si se retoma.' },
    { seedKey: 'reg-023', kind: 'recommendation', at: at(11), text: 'El error de «hr-status-catalog» es una migración de esquema en producción: se hace con respaldo previo y espera tu OK.' },
    { seedKey: 'reg-025', kind: 'recommendation', at: at(12), text: 'Pasar Capacitación a la Web y a la App 1 es una migración: espera tu OK.' },
    { seedKey: 'reg-036', kind: 'recommendation', at: at(13), text: 'Los 5 archivos congelados de la App (Admin-ArbolMaestroSaaS.js, PermissionCostTree.js, SaasAdminCatalog.js, BusinessSectorIcons.js y MobileTreeNav.js): descongelarlos espera tu OK.' },
    { seedKey: 'reg-041', kind: 'recommendation', at: at(14), text: 'El recorte de permisos por sitio y por centro de costos lo decides tú.' },
    // App SaaS: no hay una fila propia en la matriz; depende de descongelar los mismos archivos, y va con la fila del Árbol Maestro (SGN · Administración)
    { seedKey: 'reg-036', kind: 'recommendation', at: at(15), text: 'App SaaS: 13 de 67 pantallas SaaS aún no tienen baldosa, y tampoco las nuevas del Desarrollo Web; depende de descongelar los archivos de la App.' },

    // SESIÓN ÚNICA en Umbral: pedida por Daniel el 22 dic 2026; construida, probada y SUBIDA tras su «Sí, súbelo» (4945186a)
    { seedKey: 'reg-041', kind: 'answer', at: at(20), text: 'Solo una sesión abierta: si se abre en otro lado, que pida el cambio de sesión, como en la App 1.' },
    { seedKey: 'reg-041', kind: 'recommendation', at: at(21), text: 'Sesión única en Umbral: ya está construida y probada, lista para subir.' },
    { seedKey: 'reg-041', kind: 'answer', at: at(22), text: 'Sí, súbelo.' },
    { seedKey: 'reg-041', kind: 'agreement', at: at(23), text: 'Umbral (App 2) deja una sola sesión abierta por persona y pide «Continuar aquí» al entrar desde otro aparato, como la App 1; subida el 22 dic 2026 (4945186a); falta probarla en iPhone y en la APK.' },
];
