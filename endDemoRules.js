'use strict';
// ---------------------------------------------------------------------------
// DEMO de Umbral (Daniel, 2026-12-21): las REGLAS PURAS de lo que una persona demo puede hacer. Las usa endPersonsRoutes.js (en la puerta de TODA ruta con sesión de persona) y scripts/audit-demo-routes.js (que arma la tabla permitida/bloqueada).
//
//   · Una persona demo SIEMPRE puede leer (GET/HEAD) lo suyo.
//   · De las escrituras (POST/PUT/PATCH/DELETE) SOLO pasan las de esta LISTA BLANCA: cosas «puramente locales a su propia cuenta» (notas, calendario, fechas, finanzas propias, un plan de Capacitación para ella sola, preferencias).
//     TODO lo demás —y cualquier ruta nueva que se agregue algún día— contesta 403 DEMO_LIMIT hasta que alguien la revise y la agregue aquí a propósito (por defecto, NO).
//   · Nada de lo que sale de la cuenta: sin invitar por celular (sería un oráculo para saber qué celulares tienen cuenta), sin ligar negocios, sin subir fotos/archivos/ícono, sin soporte, sin avisos al teléfono, sin Espacios ni notas compartidas,
//     sin Conecta, sin cobros, facturas, préstamos ni inversiones, sin cambiar PIN o celular, sin borrar la cuenta con PIN.
// ---------------------------------------------------------------------------
const BASE = '/api/public/mi';
const ID = '\\d{1,12}';
const DEMO_HOURS = 24;          // cuánto vive una demo
const DEMO_MAX_LIVE = 150;      // demos vivas a la vez en todo el sistema
const DEMO_PER_HOUR = 6;        // por IP
const DEMO_PER_DAY = 20;        // por IP

const rule = (methods, path, why, check) => ({ methods, re: new RegExp(`^${BASE}${path}/?$`), path, why, check: check || null });
// Un plan de Capacitación de la demo es SOLO para ella: sin otras personas (ni invitar por celular)
const noPeople = (req) => !(req && req.body && typeof req.body === 'object' && ((Array.isArray(req.body.people) && req.body.people.length > 0) || req.body.people === true));

const ALLOW = [
    rule(['PUT'], '/me', 'personalizar su cuenta (apodo, color, tema, tamaño, orden)'),
    rule(['PUT'], '/tours', 'marcar un recorrido como visto'),
    rule(['POST'], '/notices/read', 'marcar los avisos como leídos'),
    rule(['PUT'], '/notices/prefs', 'sus categorías de avisos'),
    rule(['POST'], '/demo/(?:reset|exit)', 'reiniciar o salir de la demo'),
    // Notas (sin compartir)
    rule(['POST'], '/notes/(?:notes|cats)', 'crear nota o categoría propia'),
    rule(['PUT', 'DELETE'], `/notes/(?:notes|cats)/${ID}`, 'editar o borrar una nota o categoría propia'),
    rule(['POST'], `/notes/notes/${ID}/pin`, 'fijar una nota propia'),
    rule(['POST'], `/notes/notes/${ID}/items/${ID}`, 'marcar una casilla de una nota propia'),
    // Calendario
    rule(['POST'], '/calendar/events', 'crear un evento propio'),
    rule(['PUT', 'DELETE'], `/calendar/events/${ID}`, 'editar o borrar un evento propio'),
    // Fechas importantes
    rule(['POST'], '/dates', 'crear una fecha propia'),
    rule(['PUT', 'DELETE'], `/dates/${ID}`, 'editar o borrar una fecha propia'),
    rule(['PUT'], '/dates/(?:prefs|remind)', 'sus preferencias y recordatorios de fechas'),
    // Finanzas personales (sin tickets con foto ni «borrar todo»)
    rule(['POST'], '/fin/(?:consent|movements|goals|items)', 'aviso de privacidad, movimientos, metas y cuentas propias'),
    rule(['PUT', 'DELETE'], `/fin/(?:movements|goals|items)/${ID}`, 'editar o borrar un movimiento, meta o cuenta propia'),
    rule(['PUT'], '/fin/budgets', 'sus presupuestos'),
    rule(['PUT'], '/fin/opening', 'con cuánto empieza'),
    rule(['PUT'], '/fin/stock', 'la mercancía que tiene un negocio'),
    rule(['POST'], `/fin/items/${ID}/events`, 'abonos de una cuenta propia'),
    rule(['DELETE'], `/fin/items/${ID}/events/${ID}`, 'borrar un abono propio'),
    // Consejos
    rule(['POST'], `/tips/${ID}/seen`, 'marcar un consejo como visto'),
    rule(['PUT'], `/tips/${ID}/(?:save|useful)`, 'guardar un consejo o marcarlo útil'),
    // Frases
    rule(['PUT'], `/frases/${ID}/save`, 'guardar una frase o un poema'),
    // Mi perfil «Sobre mí» (solo suyo)
    rule(['PUT', 'DELETE'], '/about', 'su perfil «Sobre mí»'),
    // Capacitación: SOLO planes para ella misma
    rule(['POST'], '/training/plans', 'armar un plan solo para ella (sin otras personas)', noPeople),
    rule(['PUT', 'DELETE'], `/training/plans/${ID}`, 'editar o cerrar un plan propio'),
    rule(['POST'], `/training/items/${ID}/(?:start|done|undo|submit|test/start)`, 'avanzar en una actividad propia'),
    rule(['POST'], `/training/attempts/${ID}/(?:answer|finish)`, 'contestar una prueba'),
    rule(['POST'], `/training/assigns/${ID}/main`, 'marcar su objetivo principal'),
    // Conecta (2026-12-21): la demo solo puede dar «Enterado» al comunicado de mentiras (vive en la memoria, endConnectDemo.js); escribir mensajes y cambiar el aviso de una conversación siguen bloqueados
    rule(['POST'], `/connect/announcements/${ID}/enterado`, 'dar «Enterado» al comunicado de la demo'),
];

const READ = new Set(['GET', 'HEAD']);
const pathOf = (req) => String((req && (req.originalUrl || req.url)) || '').split('?')[0];
// ¿Se bloquea esta petición de una persona demo? (true = bloquear con 403 DEMO_LIMIT)
function demoBlocks(req) {
    const method = String((req && req.method) || '').toUpperCase();
    if (READ.has(method)) return false;
    const path = pathOf(req);
    const hit = ALLOW.find((r) => r.methods.includes(method) && r.re.test(path));
    if (!hit) return true;
    return hit.check ? !hit.check(req) : false;
}

module.exports = { ALLOW, demoBlocks, pathOf, DEMO_HOURS, DEMO_MAX_LIVE, DEMO_PER_HOUR, DEMO_PER_DAY, BASE };
