// Revisa que ninguna ruta NUEVA de /api quede abierta a cualquier persona con sesión sin que alguien lo haya decidido.
//
//   node scripts/check-route-guards.js            revisa y sale con código 1 si hay una ruta sin guardia que no está en la lista aprobada
//   node scripts/check-route-guards.js --list     imprime TODAS las rutas sin guardia (para armar o revisar la lista)
//
// Por qué: casi todas las rutas del cliente piden algo más que «tener sesión» (la hoja de su pantalla en el árbol, un botón, ser administración…), pero eso se escribe a mano en cada ruta: una ruta nueva
// que se olvida de pedirlo queda abierta a TODA persona del cliente, aunque su árbol no le dé esa pantalla (revisión de seguridad 2026-12-10/13). Este revisor es estático (no arranca el servidor):
// para cada app.get/post/put/patch/delete('/api/…') mira (1) los middlewares de la cadena después de requireAuth y (2) si el manejador (y las funciones del mismo archivo que llama, un nivel) comprueba
// algún permiso adentro (administración, hoja, botón/columna, abilities, gate…). Una ruta SIN ninguna de las dos cosas tiene que estar en scripts/route-guards-approved.json con su motivo.
// Quedan fuera /api/admin (administración SaaS: cada ruta pide su hoja con denySaasLeaf/denySaasScreen), /api/public (sin sesión, por diseño) y /api/auth.
// Es una ayuda, no una prueba de seguridad: que haya una comprobación NO dice que sea la correcta (para eso están las matrices persona × ruta que se corren contra un servidor local).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const APPROVED_FILE = path.join(__dirname, 'route-guards-approved.json');
const LIST_ALL = process.argv.includes('--list');
const NL = '\n';

// Quita /* */ (solo los que empiezan una línea) y los comentarios de línea; no toca las cadenas (las llaves en cadenas casi siempre van balanceadas).
function stripComments(src) {
    const noBlock = src.replace(/(^|\n)([ \t]*)\/\*[\s\S]*?\*\//g, (mm) => mm.replace(/[^\n]/g, ' '));
    return noBlock.split(NL).map((ln) => {
        let from = 0;
        for (;;) {
            const idx = ln.indexOf('//', from);
            if (idx < 0) return ln;
            const before = ln.slice(0, idx);
            const quotes = (before.match(/'/g) || []).length + (before.match(/"/g) || []).length + (before.match(/`/g) || []).length;
            if (quotes % 2 === 0 && before.slice(-1) !== ':') return before;
            from = idx + 2;
        }
    }).join(NL);
}
// Desde pos hasta cerrar el primer grupo de paréntesis/llaves/corchetes.
function endOfGroup(text, pos, maxLen) {
    let depth = 0; let started = false; let i = pos;
    for (; i < text.length && i - pos < maxLen; i += 1) {
        const c = text[i];
        if (c === '(' || c === '{' || c === '[') { depth += 1; started = true; } else if (c === ')' || c === '}' || c === ']') { depth -= 1; if (started && depth <= 0) { i += 1; break; } }
    }
    return i;
}

// Lo que cuenta como comprobación de permiso DENTRO de un manejador.
const INLINE = /isClientAdmin|isTupleGranted|userSeesAnyScreen|userSeesAnyNode|canCreateColumn|canDeleteColumn|getColumnGrantLevel|hasColumnGrant|\bcan[A-Z]\w*\(|Abilities\(|[A-Za-z]*Gate\(|hasGrant|treeOk|TreeOk|isSaasSuperAdmin|isSaasUser|saasUserCan|status\(403\)|FORBIDDEN|NOT_GRANTED|createdByUserId|req\.user\.sub/;
// Middlewares de la cadena que NO son un guardia de permisos.
const NOT_A_GUARD = /^requireAuth$|^rateLimit|^limiter|Limiter$|^upload|^express\.|^jsonParser|^multer|^bodyParser/i;

function scan() {
    const rows = [];
    const files = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && !f.startsWith('.'));
    for (const f of files) {
        const text = stripComments(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, ''));
        const fnBodies = new Map();
        const fnRe = /(?:^|\n)[ \t]*(?:async[ \t]+)?function[ \t]+([A-Za-z_$][\w$]*)[ \t]*\(|(?:^|\n)[ \t]*(?:const|let)[ \t]+([A-Za-z_$][\w$]*)[ \t]*=[ \t]*(?:async[ \t]*)?(?:function\b|\([^)]*\)[ \t]*=>|[A-Za-z_$][\w$]*[ \t]*=>)/g;
        let m;
        while ((m = fnRe.exec(text))) {
            const name = m[1] || m[2];
            if (fnBodies.has(name)) continue;
            let end;
            if (m[1]) { // function X(...) {...}
                const afterParams = endOfGroup(text, m.index + m[0].length - 1, 40000);
                const brace = text.indexOf('{', afterParams);
                end = brace > 0 && brace - afterParams < 80 ? endOfGroup(text, brace, 40000) : afterParams;
            } else { // const X = (...) => {...}  |  const X = function (...) {...}
                const arrow = text.indexOf('=>', m.index);
                const brace = text.indexOf('{', arrow > 0 && arrow - m.index < 300 ? arrow : m.index);
                end = brace > 0 && brace - m.index < 400 ? endOfGroup(text, brace, 40000) : Math.min(text.length, m.index + 1500);
            }
            fnBodies.set(name, text.slice(m.index, end));
        }
        const routeRe = /\bapp\.(get|post|put|patch|delete)\(\s*(['"`])(\/api\/[^'"`]*)\2/g;
        while ((m = routeRe.exec(text))) {
            const route = m[3];
            const callOpen = m.index + 'app.'.length + m[1].length;
            const full = text.slice(callOpen, endOfGroup(text, callOpen, 80000));
            const line = text.slice(0, m.index).split(NL).length;
            const after = text.slice(m.index + m[0].length, m.index + m[0].length + 800);
            const chain = [];
            const mwRe = /^\s*,\s*([A-Za-z_$][\w$.]*(?:\((?:[^()]|\([^()]*\))*\))?)\s*(?=,)/;
            let rest = after; let mm;
            while ((mm = mwRe.exec(rest))) { chain.push(mm[1]); rest = rest.slice(mm[0].length); }
            const called = new Set(); let cm;
            const idRe = /([A-Za-z_$][\w$]*)\s*\(/g; while ((cm = idRe.exec(full))) if (fnBodies.has(cm[1])) called.add(cm[1]);
            const refRe = /[,(]\s*([A-Za-z_$][\w$]*)\s*[,)]/g; while ((cm = refRe.exec(full))) if (fnBodies.has(cm[1])) called.add(cm[1]);
            const extra = [...called].map((n) => fnBodies.get(n)).join(NL);
            rows.push({ file: f, line, method: m[1].toUpperCase(), route, guarded: chain.some((c) => !NOT_A_GUARD.test(c)), inline: INLINE.test(full + NL + extra) });
        }
    }
    return rows;
}

const rows = scan();
const MIN_ROUTES = 900; // si el revisor encuentra muchas menos, está roto (un cambio de estilo en el código) y no se puede confiar en él
if (rows.length < MIN_ROUTES) {
    console.error(`El revisor solo encontró ${rows.length} rutas /api (se esperaban al menos ${MIN_ROUTES}): hay que arreglar scripts/check-route-guards.js.`);
    process.exit(2);
}
const SKIP_PREFIX = /^\/api\/(admin|public|auth)\b/;
const open = rows.filter((r) => !SKIP_PREFIX.test(r.route) && !r.guarded && !r.inline);
const key = (r) => `${r.method} ${r.route}`;
if (LIST_ALL) {
    open.forEach((r) => console.log(`${key(r)}   ${r.file}:${r.line}`));
    console.log(`${open.length} rutas sin guardia de ${rows.length} (${rows.filter((r) => !SKIP_PREFIX.test(r.route)).length} fuera de /api/admin, /api/public y /api/auth)`);
    process.exit(0);
}
const approved = JSON.parse(fs.readFileSync(APPROVED_FILE, 'utf8'));
const approvedKeys = new Set(Object.keys(approved.routes));
const unreviewed = open.filter((r) => !approvedKeys.has(key(r)));
const stale = [...approvedKeys].filter((k) => !open.some((r) => key(r) === k));
if (unreviewed.length) {
    console.error('Rutas /api SIN guardia (solo requireAuth y ninguna comprobación de permiso adentro) que nadie ha aprobado:');
    unreviewed.forEach((r) => console.error(`  ${key(r)}   ${r.file}:${r.line}`));
    console.error('\nPide la hoja de su pantalla (requireScreenRead / requireScreenOrNodeRead / requireAnyTreeAccess en server.js), pide ser administración, o comprueba el permiso dentro del manejador.');
    console.error('Si de verdad debe quedar abierta a toda persona con sesión (dato personal, catálogo público…), agrégala a scripts/route-guards-approved.json con su motivo.');
}
if (stale.length) {
    console.log('Aviso (no falla): estas rutas ya traen guardia o ya no existen; quítalas de scripts/route-guards-approved.json:');
    stale.forEach((k) => console.log(`  ${k}`));
}
console.log(`${rows.length} rutas /api; ${open.length} sin guardia, ${open.length - unreviewed.length} aprobadas, ${unreviewed.length} sin aprobar.`);
process.exit(unreviewed.length ? 1 : 0);
