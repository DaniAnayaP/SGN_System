// ---------------------------------------------------------------------------
// Política de contenido (CSP) sin 'unsafe-inline' en los scripts.
//
// Revisión de seguridad 2026-12-11. Las páginas del sistema solo traen unos cuantos bloques <script> en línea
// (el registro del service worker y el cuerpo de unas pocas pantallas) y NINGÚN manejador on*="…", ningún
// "javascript:" y ningún eval. En lugar de permitir TODO script en línea, la política deja pasar únicamente los
// que están escritos en los .html del propio proyecto, identificados por su huella (sha256). Así un <script>
// que alguien lograra colar en una página o en una plantilla del servidor ya no se ejecuta.
//
// La huella la calcula el navegador sobre el TEXTO del script ya leído por el analizador de HTML, que cambia
// CRLF y CR sueltos por LF antes de leerlo; por eso aquí se normaliza igual (en Windows los archivos están con
// CRLF y en Railway con LF, y la huella debe valer en los dos).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Los únicos <script> sin "src" que ejecutan código: sin type, JavaScript o módulo. (Los de datos —application/json,
// plantillas— no se ejecutan y la política no los mira.)
const EXECUTABLE_TYPE = /^(|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript|module)$/i;
const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

function normalizeNewlines(text) {
    return String(text).replace(/\r\n?/g, '\n');
}

// Fuente de la CSP para un texto de script: 'sha256-…' (con las comillas simples que la política exige).
function hashSource(text) {
    return `'sha256-${crypto.createHash('sha256').update(normalizeNewlines(text), 'utf8').digest('base64')}'`;
}

// Cuerpos de los <script> en línea que ejecutan código dentro de un texto HTML.
function inlineScriptBodies(html) {
    const bodies = [];
    let match;
    SCRIPT_RE.lastIndex = 0;
    while ((match = SCRIPT_RE.exec(html))) {
        const attrs = match[1] || '';
        if (/\bsrc\s*=/i.test(attrs)) continue;
        const type = (/\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs) || [])
            .slice(1).find((v) => v !== undefined);
        if (!EXECUTABLE_TYPE.test(String(type === undefined ? '' : type).trim())) continue;
        bodies.push(match[2]);
    }
    return bodies;
}

// Todas las huellas (sin repetir y en orden) de los .html de las carpetas dadas, más las de los textos extra
// (scripts en línea que el propio servidor escribe en alguna página, siempre con el mismo texto).
function collectHashSources(dirs, extraTexts = []) {
    const set = new Set();
    for (const dir of dirs) {
        let names = [];
        try { names = fs.readdirSync(dir); } catch (e) { continue; }
        for (const name of names) {
            if (!/\.html?$/i.test(name)) continue;
            let html = '';
            try { html = fs.readFileSync(path.join(dir, name), 'utf8'); } catch (e) { continue; }
            for (const body of inlineScriptBodies(html)) set.add(hashSource(body));
        }
    }
    for (const text of extraTexts) set.add(hashSource(text));
    return [...set].sort();
}

module.exports = { collectHashSources, hashSource, inlineScriptBodies, normalizeNewlines };
