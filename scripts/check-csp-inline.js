// Revisa que lo que la política de contenido (CSP) ya no deja pasar no se vuelva a colar en el front.
//
//   node scripts/check-csp-inline.js
//
// La política (server.js + cspInlineScripts.js) permite solo los <script> en línea que están en los .html del proyecto (por su
// huella) y cierra los manejadores on*="…" ('script-src-attr none'). Un onclick="…" escrito dentro de un innerHTML, un
// href="javascript:…", un eval() o un new Function() NO fallan con ruido: el navegador los ignora y el botón queda muerto.
// Este revisor los busca en public/ y en mobile-app/www y sale con código 1 si encuentra alguno.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIRS = [path.join(ROOT, 'public'), path.join(ROOT, 'mobile-app', 'www')];
const CHECKS = [
    { name: 'manejador on*="…" escrito en el HTML/JS (la política lo ignora)', re: /\son(?:click|dblclick|change|input|submit|load|error|keydown|keyup|keypress|focus|blur|mouseover|mouseout|mousedown|mouseup|touchstart|touchend)\s*=\s*["'`$\\]/i },
    { name: 'href/src con "javascript:"', re: /(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i },
    { name: 'eval() o new Function()', re: /(?:^|[^.\w$])eval\s*\(|new\s+Function\s*\(/ },
    { name: 'setTimeout/setInterval con texto en lugar de función', re: /\bset(?:Timeout|Interval)\s*\(\s*["'`]/ },
];
const EXT = /\.(?:js|html?)$/i;
const SKIP = /(?:\.min\.js|^i18n$|^fonts$|^icons$|^node_modules$)/;

function walk(dir, out) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
    for (const entry of entries) {
        if (SKIP.test(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (EXT.test(entry.name)) out.push(full);
    }
    return out;
}

let problems = 0;
let files = 0;
for (const file of DIRS.flatMap((dir) => walk(dir, []))) {
    files += 1;
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
        // un comentario que explica el problema no es el problema
        if (/^\s*(?:\/\/|\*|<!--)/.test(line)) return;
        for (const check of CHECKS) {
            if (check.re.test(line)) {
                problems += 1;
                console.log(`${path.relative(ROOT, file)}:${i + 1}  ${check.name}\n    ${line.trim().slice(0, 150)}`);
            }
        }
    });
}
console.log(`\n${files} archivos revisados, ${problems} hallazgos.`);
process.exit(problems ? 1 : 0);
