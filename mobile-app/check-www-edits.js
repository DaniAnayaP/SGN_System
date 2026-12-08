// Protección del build del APK: ningún archivo que sync-web-assets.js copia de public/ puede editarse SOLO en mobile-app/www.
//
// Por qué existe: el build corre sync-web-assets.js, que copia public/ -> mobile-app/www y PISA lo que hubiera ahí. En septiembre de 2026 el filtro
// de Estatus, la redirección de GEIPSA, los estilos del árbol y el marco fijo de la App se escribieron solo en mobile-app/www; el sync del 1 de octubre
// (8f90f5b0) los borró y nadie se enteró hasta diciembre. Con esta revisión ese commit habría fallado el build, con el nombre del archivo.
//
// Qué revisa: de los archivos de mobile-app/www que cambió el push (base..HEAD), los que están en la lista FILES de sync-web-assets.js deben quedar
// IGUALES a su copia en public/. (No compara todo www contra public/: los archivos de www que no se tocaron quedan desfasados de forma normal, porque
// el build no los commitea de vuelta, y eso daría falsos positivos.) Los archivos propios de la App (AppAdminInicio.*, MobileTreeNav.*, ...) no están
// en FILES y no se revisan.
//
// Uso: node mobile-app/check-www-edits.js [base]
//   base = commit anterior al push (github.event.before). Si falta, no existe o es el 0000..., se usa HEAD~1; si tampoco hay, se avisa y se sale bien.
// Sale con 1 y escribe ::error:: por archivo cuando encuentra una edición que el sync borraría.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { FILES } = require('./sync-web-assets');

const ROOT = path.join(__dirname, '..');
const WWW_PREFIX = 'mobile-app/www/';

function git(args, opts = {}) {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}
function commitExists(ref) {
    try { git(['cat-file', '-e', `${ref}^{commit}`]); return true; } catch { return false; }
}

// El commit contra el que se compara: el de antes del push, o HEAD~1.
function resolveBase(arg) {
    const ref = (arg || '').trim();
    if (ref && !/^0+$/.test(ref)) {
        if (commitExists(ref)) return ref;
        try { git(['fetch', '--no-tags', '--depth=1', 'origin', ref]); } catch { /* sin red o sin acceso: se prueba HEAD~1 */ }
        if (commitExists(ref)) return ref;
    }
    return commitExists('HEAD~1') ? 'HEAD~1' : null;
}

const norm = (buf) => buf.toString('utf8').replace(/\r\n/g, '\n');

function main() {
    const base = resolveBase(process.argv[2]);
    if (!base) {
        console.log('check-www-edits: no hay commit anterior contra el cual comparar; se omite la revisión.');
        return 0;
    }
    const synced = new Set(FILES.map((rel) => rel.split(path.sep).join('/')));
    const changed = git(['diff', '--name-only', '--diff-filter=AM', base, 'HEAD', '--', 'mobile-app/www'])
        .split('\n').map((s) => s.trim()).filter((s) => s.startsWith(WWW_PREFIX));
    const bad = [];
    for (const file of changed) {
        const rel = file.slice(WWW_PREFIX.length);
        if (!synced.has(rel)) continue; // archivo propio de la App: el sync no lo toca
        const pub = path.join(ROOT, 'public', rel);
        const www = path.join(ROOT, file);
        const publicText = fs.existsSync(pub) ? norm(fs.readFileSync(pub)) : null;
        const wwwText = fs.existsSync(www) ? norm(fs.readFileSync(www)) : null;
        if (publicText !== wwwText) bad.push(rel);
    }
    if (!bad.length) {
        console.log(`check-www-edits: bien (${changed.length} archivo(s) de mobile-app/www cambiaron desde ${base}; ninguno sincronizado difiere de public/).`);
        return 0;
    }
    for (const rel of bad) {
        console.log(`::error file=mobile-app/www/${rel}::mobile-app/www/${rel} se copia de public/${rel} en cada build (sync-web-assets.js) y lo que tenga distinto se pierde. Haz el cambio en public/${rel}.`);
    }
    console.log('');
    console.log('check-www-edits: FALLÓ. Estos archivos de mobile-app/www se sincronizan desde public/, pero el push los dejó distintos:');
    for (const rel of bad) console.log(`  - ${rel}`);
    console.log('El sync del build los sobrescribiría con la copia de public/ y el cambio desaparecería del APK.');
    console.log('Solución: pasa el cambio a public/<archivo> (y deja mobile-app/www/<archivo> igual a él), o, si el archivo es solo de la App, quítalo de FILES en mobile-app/sync-web-assets.js.');
    return 1;
}

process.exit(main());
