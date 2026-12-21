'use strict';
// Arma public/icons/umbral-1024.png (el ícono de fábrica de la app de la persona, «Umbral») a partir de public/icons/umbral-logo.svg.
// Cuadrado, SIN transparencia y SIN esquinas redondeadas: el iPhone y Android le ponen las suyas. Correr: node scripts/make-umbral-icon.js
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const dir = path.join(__dirname, '..', 'public', 'icons');
(async () => {
    const svg = fs.readFileSync(path.join(dir, 'umbral-logo.svg'));
    const out = path.join(dir, 'umbral-1024.png');
    await sharp(svg, { density: 144 }).resize(1024, 1024).flatten({ background: '#0d3a6b' }).png({ compressionLevel: 9 }).toFile(out);
    const m = await sharp(out).metadata();
    console.log('umbral-1024.png', m.width, m.height, 'alfa:', m.hasAlpha);
})();
