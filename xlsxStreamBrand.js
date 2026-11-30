'use strict';
// El logo y el nombre de la compañía arriba del Excel que se escribe POR TRAMOS (Registros de tabla libre, Registros de siempre y Análisis) — Daniel, 2026-11-28, «arma el logo para el Excel grande».
// Mismo aspecto que en el Excel normal (addXlsxBrand de server.js): logo (o las iniciales) a la izquierda; tipo, sitio y empresa a su lado; una línea del color; el título del documento.
// ExcelJS en flujo no sabe poner imágenes en una hoja, así que el dibujo se arma a mano con las MISMAS partes que escribe ExcelJS en el libro normal (xl/drawings/drawingN.xml y su rels, la relación de la hoja,
// el <drawing r:id> al final de la hoja y el tipo de contenido) y se mete en el libro que se está escribiendo; la imagen la sube el propio libro (wb.addImage).
const RT_DRAWING = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing';
const RT_IMAGE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
const EMU = 9525; // por pixel
const LOGO_MAX_W = 96;
const LOGO_MAX_H = 50;
const ROW_H = [16, 24, 16]; // alto de los tres renglones de la marca (puntos)

const hexOf = (brand, i) => `FF${brand.scale[i].slice(1).toUpperCase()}`;
const logoSize = (brand) => { const k = Math.min(LOGO_MAX_W / brand.logo.w, LOGO_MAX_H / brand.logo.h); return { w: Math.max(1, Math.round(brand.logo.w * k)), h: Math.max(1, Math.round(brand.logo.h * k)) }; };
// Cuántos renglones ocupa la marca arriba de la hoja: tres de marca, uno en blanco y, con título del documento, el título y otro en blanco.
const rowsAbove = (brand) => (brand ? 4 + (brand.docTitle ? 2 : 0) : 0);
const pixelsOf = (chars) => Math.round((Number(chars) > 0 ? Number(chars) : 8.43) * 7 + 5); // ancho de una columna de Excel en pixeles

// La primera columna donde puede empezar el texto sin pisar el logo (las columnas de la izquierda deben sumar más que el logo); sin logo, la 2 (las iniciales van en la 1).
function textColumn(brand, widths) {
    if (!brand || !brand.logo) return 2;
    const need = logoSize(brand).w + 8;
    let sum = 0;
    let col = 1;
    while (sum < need && col <= 30) { sum += pixelsOf(Array.isArray(widths) ? widths[col - 1] : undefined); col += 1; }
    return Math.max(2, col);
}

// Escribe los renglones de la marca arriba de la hoja (la hoja todavía sin renglones) y los cierra: devuelve cuántos puso. colCount: hasta dónde llega la línea del color; widths: anchos (en letras) de las columnas.
function writeBrandRows(sheet, brand, colCount, widths, look = null) {
    const titleInk = look && look.titleInk ? `FF${look.titleInk.slice(1).toUpperCase()}` : null; // el color de letra del título que eligió la persona (null = los de siempre)
    if (!brand) return 0;
    const at = textColumn(brand, widths);
    const rows = ROW_H.map((height) => { const r = sheet.addRow([]); r.height = height; return r; });
    rows[0].getCell(at).value = String(brand.kind || '').toUpperCase();
    rows[0].getCell(at).font = { size: 9, bold: true, color: { argb: hexOf(brand, 9) } };
    if (brand.siteName) {
        rows[1].getCell(at).value = brand.siteName;
        rows[1].getCell(at).font = { size: 16, bold: true, color: { argb: titleInk || hexOf(brand, 7) } };
        rows[2].getCell(at).value = String(brand.companyName || '').toUpperCase();
        rows[2].getCell(at).font = { size: 9, bold: true, color: { argb: 'FF6B6B7B' } };
    } else {
        rows[1].getCell(at).value = brand.companyName;
        rows[1].getCell(at).font = { size: 13, bold: true, ...(titleInk ? { color: { argb: titleInk } } : {}) };
    }
    if (!brand.logo) { // sin logo: las iniciales de la compañía en un cuadro del color (se combinan ANTES de cerrar los renglones)
        sheet.mergeCells('A1:A3');
        const mark = rows[0].getCell(1);
        mark.value = brand.initials;
        mark.font = { size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
        mark.alignment = { horizontal: 'center', vertical: 'middle' };
        mark.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexOf(brand, 7) } };
    }
    for (let c = 1; c <= Math.max(1, colCount); c += 1) rows[2].getCell(c).border = { bottom: { style: 'medium', color: { argb: hexOf(brand, 3) } } };
    rows.forEach((r) => r.commit());
    sheet.addRow([]).commit();
    if (brand.docTitle) {
        const t = sheet.addRow([brand.docTitle]);
        t.getCell(1).font = { size: 13, bold: true, ...(titleInk ? { color: { argb: titleInk } } : {}) };
        t.height = 20;
        t.commit();
        sheet.addRow([]).commit();
    }
    return rowsAbove(brand);
}

// Prepara el logo en un libro que se escribe por tramos: sube la imagen UNA vez y devuelve attach(sheet) para dibujarla en cada hoja (antes de cerrarla). Sin logo no hace nada.
function prepareLogo(wb, brand) {
    if (!brand || !brand.logo) return { attach() {} };
    const imageId = wb.addImage({ buffer: brand.logo.buffer, extension: brand.logo.ext });
    const medium = wb.getImage(imageId);
    const size = logoSize(brand);
    const drawings = []; // los dibujos que lleva el libro (uno por hoja), para el tipo de contenido
    if (!wb._brandContentTypes) {
        wb._brandContentTypes = true;
        const ContentTypesXform = require('exceljs/lib/xlsx/xform/core/content-types-xform');
        // ExcelJS en flujo no declara los dibujos en [Content_Types].xml: se arma igual que él, sumando los de esta marca
        wb.addContentTypes = function addContentTypes() {
            return new Promise((resolve) => {
                const xml = new ContentTypesXform().toXml({ worksheets: this._worksheets.filter(Boolean), sharedStrings: this.sharedStrings, commentRefs: this.commentRefs, media: this.media, drawings: drawings.map((name) => ({ name })) });
                this.zip.append(xml, { name: '[Content_Types].xml' });
                resolve();
            });
        };
    }
    return {
        attach(sheet) {
            const name = `drawing${drawings.length + 1}`;
            drawings.push(name);
            const rId = sheet._sheetRelsWriter.addRelationship({ Type: RT_DRAWING, Target: `../drawings/${name}.xml` });
            const cx = size.w * EMU;
            const cy = size.h * EMU;
            const part = wb._openStream(`/xl/drawings/${name}.xml`);
            part.write(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${4 * EMU}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${5 * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1" cstate="print"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`);
            part.end();
            const rels = wb._openStream(`/xl/drawings/_rels/${name}.xml.rels`);
            rels.write(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RT_IMAGE}" Target="../media/${medium.name}"/></Relationships>`);
            rels.end();
            // <drawing r:id="…"/> va justo antes de lo de los comentarios, al final de la hoja
            const original = sheet._writeLegacyData.bind(sheet);
            sheet._writeLegacyData = function writeLegacyData() { this.stream.write(`<drawing r:id="${rId}"/>`); original(); };
        },
    };
}

module.exports = { rowsAbove, writeBrandRows, prepareLogo, textColumn, logoSize };
