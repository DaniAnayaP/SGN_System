'use strict';
// Audita TODAS las rutas de ESCRITURA de /api/public/mi/* contra la lista blanca de la demo de Umbral (endDemoRules.js) y arma la tabla permitida/bloqueada.
//   node scripts/audit-demo-routes.js            → tabla en markdown (stdout) + resumen; sale con 1 si una regla de la lista blanca no corresponde a NINGUNA ruta real (regla muerta) o si hay una ruta de escritura de /mi cuyo archivo no se pudo leer
//   node scripts/audit-demo-routes.js --json     → lo mismo en JSON
// Se vuelve a correr cada vez que se agrega una ruta de escritura de /mi: una ruta nueva sale «BLOQUEADA» (por defecto, no) hasta que alguien la agregue a propósito a endDemoRules.js.
const fs = require('fs');
const path = require('path');
const rules = require('../endDemoRules');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(ROOT).filter((f) => /^end.*\.js$/.test(f));
const RE = /app\.(post|put|patch|delete)\(\s*(['"`])(\/api\/public\/mi[^'"`]*)\2/g;
const routes = [];
for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let m;
    while ((m = RE.exec(text))) routes.push({ file: f, method: m[1].toUpperCase(), route: m[3] });
}
// una muestra de ruta con parámetros llenos (:id → 1, :action(a|b) → a, :id(\\d+) → 1)
const sample = (route) => route.replace(/:(\w+)\(([^)]*)\)/g, (_, n, alt) => (/\\d/.test(alt) ? '1' : alt.split('|')[0])).replace(/:\w+/g, '1');
// Rutas de /mi que no pasan por la puerta de sesión (entrar, crear cuenta, salir…): no aplican a una persona demo
const NO_SESSION = new Set(['POST /api/public/mi/register', 'POST /api/public/mi/login', 'POST /api/public/mi/logout', 'POST /api/public/mi/demo', 'POST /api/public/mi/verify/reset/request', 'POST /api/public/mi/verify/reset/confirm']);

const rows = routes.filter((r) => !NO_SESSION.has(`${r.method} ${r.route}`)).map((r) => {
    const s = sample(r.route);
    const req = { method: r.method, originalUrl: s, body: {} };
    const blocked = rules.demoBlocks(req);
    const hit = rules.ALLOW.find((x) => x.methods.includes(r.method) && x.re.test(s));
    return { ...r, sample: s, blocked, why: hit ? hit.why : '', check: !!(hit && hit.check) };
});
const dead = rules.ALLOW.filter((x) => !rows.some((r) => x.methods.includes(r.method) && x.re.test(r.sample)));
const uniq = [];
const seen = new Set();
rows.forEach((r) => { const k = `${r.method} ${r.route}`; if (!seen.has(k)) { seen.add(k); uniq.push(r); } });
uniq.sort((a, b) => a.route.localeCompare(b.route) || a.method.localeCompare(b.method));
const allowed = uniq.filter((r) => !r.blocked);
const blocked = uniq.filter((r) => r.blocked);

if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ total: uniq.length, allowed: allowed.length, blocked: blocked.length, dead: dead.map((d) => d.path), rows: uniq }, null, 1));
} else {
    console.log(`# Escrituras de /api/public/mi/* para una persona DEMO: ${uniq.length} rutas · ${allowed.length} permitidas · ${blocked.length} bloqueadas (403 DEMO_LIMIT)\n`);
    console.log('## Permitidas\n\n| Método | Ruta | Archivo | Por qué |\n|---|---|---|---|');
    allowed.forEach((r) => console.log(`| ${r.method} | ${r.route} | ${r.file} | ${r.why}${r.check ? ' (con restricción)' : ''} |`));
    console.log('\n## Bloqueadas\n\n| Método | Ruta | Archivo |\n|---|---|---|');
    blocked.forEach((r) => console.log(`| ${r.method} | ${r.route} | ${r.file} |`));
    console.log(`\nReglas de la lista blanca sin ninguna ruta real (muertas): ${dead.length}${dead.length ? ` → ${dead.map((d) => d.path).join(', ')}` : ''}`);
}
process.exit(dead.length ? 1 : 0);
