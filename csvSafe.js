'use strict';
// Celdas de CSV con FÓRMULAS (revisión de seguridad 2026-12-10, «CSV sin neutralizar»): un texto que empieza con = + - @ (o con tabulador / retorno de carro) lo abre Excel como una fórmula:
// quien llene un dato con =HYPERLINK(...) o =cmd|... podría ejecutar algo en la computadora de quien baja el archivo. La práctica de OWASP: anteponer una comilla simple «'» a esos TEXTOS.
// Los números NO se tocan: un número de verdad (typeof number) y un texto que es un número (-5, -5.00, 1,234.50, -1e5, 12%) salen como siempre.
// La misma cuenta la hace Dashboard.js (csvSafeText) en las descargas que arma el navegador: si se cambia aquí, se cambia allá.
const FORMULA_START = /^[=+\-@\t\r]/;
const NUMBER_LIKE = /^[+-]?\.?\d[\d.,' ]*(?:[eE][+-]?\d+)?%?$/;
function neutralize(value) {
    if (typeof value !== 'string') return value;
    if (!FORMULA_START.test(value) || NUMBER_LIKE.test(value)) return value;
    return `'${value}`;
}
// El texto de una celda ya neutralizado (lo que se pone en el CSV antes de las comillas de separador).
function cellText(value) {
    const safe = neutralize(value);
    return String(safe === null || safe === undefined ? '' : safe);
}
module.exports = { neutralize, cellText, FORMULA_START, NUMBER_LIKE };
