'use strict';
// ---------------------------------------------------------------------------
// Fuentes para dibujar texto en el servidor («Explicar este análisis», video, pieza 2.3).
// El video se arma dibujando cada lámina con sharp (SVG → PNG) y ese texto lo pinta fontconfig con las fuentes que haya EN EL SERVIDOR; en un contenedor de Linux casi no hay ninguna y
// Calibri (la letra de las láminas) no existe: el texto saldría vacío o con otra letra. Por eso el proyecto trae sus propias fuentes en ./fonts y aquí se le dice a fontconfig que use SOLO esas:
//   · Carlito (SIL Open Font License) = mismas medidas que Calibri, así los renglones se parten igual que en PowerPoint;
//   · DejaVu Sans (licencia libre de Bitstream Vera) = respaldo para símbolos que Carlito no trae (→ ≥ ≤ Σ π ✓ ★ …).
// Se llama una vez, ANTES de que sharp dibuje el primer texto. No toca el PPTX (PowerPoint usa Calibri de quien lo abre).
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');

const FONT_DIR = path.join(__dirname, 'fonts');
let done = false;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setup() {
    if (done) return true;
    if (process.env.EXPLAIN_FONTS === 'system') { done = true; return false; } // quien quiera las del sistema (solo pruebas)
    try {
        if (!fs.existsSync(path.join(FONT_DIR, 'Carlito-Regular.ttf'))) return false;
        const base = path.join(os.tmpdir(), 'sgn-fontconfig');
        fs.mkdirSync(path.join(base, 'cache'), { recursive: true });
        const conf = path.join(base, 'fonts.conf');
        const alias = (family, prefer) => `<alias binding="same"><family>${family}</family><prefer>${prefer.map((p) => `<family>${p}</family>`).join('')}</prefer></alias>`;
        fs.writeFileSync(conf, [
            '<?xml version="1.0"?>',
            '<!DOCTYPE fontconfig SYSTEM "fonts.dtd">',
            '<fontconfig>',
            `<dir>${esc(FONT_DIR)}</dir>`,
            `<cachedir>${esc(path.join(base, 'cache'))}</cachedir>`,
            alias('Calibri', ['Carlito', 'DejaVu Sans']),
            alias('Arial', ['Carlito', 'DejaVu Sans']),
            alias('Segoe UI', ['Carlito', 'DejaVu Sans']),
            alias('sans-serif', ['Carlito', 'DejaVu Sans']),
            alias('serif', ['Carlito', 'DejaVu Sans']),
            alias('monospace', ['DejaVu Sans']),
            '</fontconfig>',
        ].join('\n'), 'utf8');
        process.env.FONTCONFIG_FILE = conf;
        process.env.FONTCONFIG_PATH = base;
        done = true;
        return true;
    } catch (err) {
        console.error('[explainFonts] no se pudieron preparar las fuentes:', err.message);
        return false;
    }
}

// Prueba de humo: dibuja una letra grande negra sobre blanco y revisa que de verdad haya píxeles oscuros. Si el servidor no tiene con qué dibujar texto, el video NO se ofrece (mejor eso que un video en blanco).
let canaryResult = null;
async function canary() {
    if (canaryResult) return canaryResult;
    canaryResult = (async () => {
        try {
            setup();
            const sharp = require('sharp');
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="100%" height="100%" fill="#fff"/><text x="10" y="60" font-family="Calibri, Arial, sans-serif" font-size="56" font-weight="700" fill="#000">Aá→</text></svg>';
            const { data } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
            let dark = 0;
            for (let i = 0; i < data.length; i += 1) if (data[i] < 100) dark += 1;
            return dark > 150; // una letra de ese tamaño pinta cientos de píxeles; en blanco no hay ninguno
        } catch (err) {
            console.error('[explainFonts] la prueba de texto falló:', err.message);
            return false;
        }
    })();
    return canaryResult;
}

module.exports = { setup, canary, FONT_DIR };
