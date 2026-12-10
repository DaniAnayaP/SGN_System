'use strict';
// ---------------------------------------------------------------------------
// «Explicar este análisis» (Daniel, 2026-12-10, pieza 2): las láminas de «Cómo funciona» a partir del modelo de analysisExplain.js. El mismo dibujo (explainDraw.js) sale como presentación de PowerPoint y como cuadros PNG
// (los cuadros sirven para revisar el diseño y, en la siguiente pieza, para el video). El diseño es el de la presentación que se armó a mano para «Distribución Stock entre Sitios».
// Cada lámina lleva su guion en las notas del orador (la misma frase que después narrará la voz).
// ---------------------------------------------------------------------------
const { W, H, PX, C, rect, ell, line, text, img, textW, parasOf, wrapPara, addPrimsPptx, renderPng } = require('./explainDraw');
const { fill } = require('./analysisExplain');

const MARGIN = 0.55;
const CW = W - MARGIN * 2; // 12.233
const BOTTOM = 6.8; // hasta dónde llega el contenido (el pie va en 7.05)
const GROUP_COLOR = { ref: C.reg, consulted: C.blue, formula: C.fx, criterion: C.crit, written: C.green };

const clip = (s, n) => { const v = String(s == null ? '' : s); return v.length > n ? `${v.slice(0, n - 1).trimEnd()}…` : v; };

// ---- guion (notas del orador) -----------------------------------------------------------------------------------------------------------------------------------
const N = {
    es: {
        cover: 'Esta presentación explica cómo funciona el análisis {name}: de dónde salen sus datos, qué trae cada columna y cómo se calcula cada fórmula y cada criterio.',
        purpose: 'Para qué sirve este análisis. {text}', reading: 'Cómo leerlo para decidir. {text}',
        flow: 'Primero, de dónde salen los datos. {base} Después trae las columnas de {files} y calcula {formulas} fórmulas y {criteria} criterios. El resultado es una tabla con {cols} columnas por cada renglón.',
        columns: 'Estas son las {n} columnas de cada renglón, agrupadas por su origen.',
        file: 'Esto es lo que trae del archivo {file}: cada columna, qué valor toma y cómo lo combina cuando hay varios datos.',
        files: 'Esto es lo que trae de cada uno de los {n} archivos: cada columna, qué valor toma y cómo lo combina cuando hay varios datos.',
        formulas: 'Estas son las fórmulas. Se calculan renglón por renglón con las columnas que ya están a su izquierda.',
        criterion: 'El criterio {name} revisa sus reglas de arriba hacia abajo y se queda con la primera que se cumple.',
        written: 'Estas columnas no se calculan: las escribe una persona.',
        example: 'Un ejemplo con un renglón real: cada cuenta, con sus números.',
        inside: 'Por dentro, el análisis lee los archivos, arma los renglones, trae las columnas, calcula las fórmulas y los criterios, y lo muestra.',
    },
    en: {
        cover: 'This presentation explains how the analysis {name} works: where its data comes from, what each column brings and how each formula and criterion is calculated.',
        purpose: 'What this analysis is for. {text}', reading: 'How to read it to decide. {text}',
        flow: 'First, where the data comes from. {base} Then it brings the columns from {files} and calculates {formulas} formulas and {criteria} criteria. The result is a table with {cols} columns for each row.',
        columns: 'These are the {n} columns of each row, grouped by where they come from.',
        file: 'This is what it brings from the file {file}: each column, which value it takes and how it combines it when there are several values.',
        files: 'This is what it brings from each of the {n} files: each column, which value it takes and how it combines it when there are several values.',
        formulas: 'These are the formulas. They are calculated row by row with the columns already to their left.',
        criterion: 'The criterion {name} checks its rules from top to bottom and keeps the first one that is met.',
        written: 'These columns are not calculated: a person writes them.',
        example: 'An example with a real row: each calculation, with its numbers.',
        inside: 'Inside, the analysis reads the files, builds the rows, brings the columns, calculates the formulas and criteria, and shows it.',
    },
};

// ---- partes comunes ---------------------------------------------------------------------------------------------------------------------------------------------
function chrome(model, kicker, title, n) {
    const p = [];
    p.push(text(MARGIN, 0.3, 9, 0.25, [kicker || ''], { size: 11, bold: true, color: C.mag }));
    p.push(text(MARGIN, 0.56, CW - 1.5, 0.75, [clip(title, 64)], { size: 25, bold: true, color: C.plum, valign: 'top' }));
    [C.reg, C.blue, C.fx, C.crit].forEach((col, i) => p.push(ell(W - MARGIN - 0.9 + i * 0.24, 0.36, 0.14, 0.14, { fill: col })));
    p.push(text(MARGIN, 7.05, 10, 0.25, [fill(model.T.footer, { client: model.client || 'SGN', name: clip(model.title, 50) })], { size: 9, color: C.mute }));
    p.push(text(W - MARGIN - 1, 7.05, 1, 0.25, [String(n)], { size: 9, color: C.mute, align: 'right' }));
    return p;
}
// una franja con un texto corto debajo del contenido
function noteBar(p, y, textLines, h = 0.6) {
    p.push(rect(MARGIN, y, CW, h, { fill: C.pink, r: 0.1 }));
    p.push(text(MARGIN + 0.25, y, CW - 0.5, h, textLines, { size: 12.5, color: C.plum, valign: 'middle' }));
}

// ---- tabla (con salto a otra lámina cuando no cabe) -------------------------------------------------------------------------------------------------------------
const HEAD_H = 0.4;
function rowHeight(cols, ws, cells, size, padY) {
    const padX = 0.12;
    return Math.max(...cells.map((c, i) => {
        const o = typeof c === 'string' ? { t: c } : c;
        const paras = parasOf([{ t: o.t, b: o.b }], {});
        const lines = paras.reduce((a, pa) => a + wrapPara(pa, (ws[i] - padX * 2 - (o.chip ? 0.2 : 0)) * 144, size, 0).length, 0);
        return lines * size * 2 * 1.18 / 144 + padY * 2;
    }));
}
function colWidths(cols, tw) { const sum = cols.reduce((a, c) => a + c.w, 0); return cols.map((c) => c.w * tw / sum); }
function drawTable(p, cols, rows, x0, y0, tw, size, padY) {
    const ws = colWidths(cols, tw);
    const padX = 0.12;
    let y = y0;
    p.push(rect(x0, y, tw, HEAD_H, { fill: C.plum, r: 0.06 }));
    let x = x0;
    cols.forEach((c, i) => { p.push(text(x + padX, y, ws[i] - padX * 2, HEAD_H, [c.h], { size, bold: true, color: C.white, valign: 'middle' })); x += ws[i]; });
    y += HEAD_H;
    rows.forEach((row, ri) => {
        const h = rowHeight(cols, ws, row, size, padY);
        p.push(rect(x0, y, tw, h, { fill: ri % 2 ? C.pink : C.white }));
        let cx = x0;
        row.forEach((c, i) => {
            const o = typeof c === 'string' ? { t: c } : c;
            const bold = o.b || cols[i].bold;
            if (o.chip) {
                const w = Math.min(ws[i] - padX * 2, textW(o.t, size, true) / 144 + 0.28);
                p.push(rect(cx + padX, y + (h - 0.3) / 2, w, 0.3, { fill: o.chip, r: 0.15 }));
                p.push(text(cx + padX, y + (h - 0.3) / 2, w, 0.3, [o.t], { size: size - 0.5, bold: true, color: C.white, align: 'center', valign: 'middle' }));
            } else {
                p.push(text(cx + padX, y, ws[i] - padX * 2, h, [o.t], { size, bold, color: o.color || C.ink, valign: 'middle' }));
            }
            cx += ws[i];
        });
        y += h;
    });
    p.push(line(x0, y, x0 + tw, y, { color: C.pinkLine, lw: 1 }));
    return y;
}
// reparte los renglones en láminas: cada una cabe entre y0 y BOTTOM
function paginate(cols, rows, tw, size, padY, y0, reserve = 0) {
    const ws = colWidths(cols, tw);
    const room = BOTTOM - y0 - HEAD_H - reserve;
    const pages = [];
    let cur = []; let used = 0;
    rows.forEach((row) => {
        const h = rowHeight(cols, ws, row, size, padY);
        if (cur.length && used + h > room) { pages.push(cur); cur = []; used = 0; }
        cur.push(row); used += h;
    });
    if (cur.length || !pages.length) pages.push(cur);
    return pages;
}
// una o varias láminas de tabla
function tableScenes(model, o) {
    const size = o.size || 12; const padY = o.padY || 0.09;
    const y0 = o.intro ? 1.9 : 1.4;
    const pages = paginate(o.cols, o.rows, CW, size, padY, y0, o.note ? 0.8 : 0.1);
    return pages.map((rows, pi) => ({
        id: `${o.id}${pages.length > 1 ? `-${pi + 1}` : ''}`,
        notes: pi === 0 ? o.notes : '',
        make: (n) => {
            const p = chrome(model, o.kicker, pi ? `${o.title}${o.more}` : o.title, n);
            if (o.intro) p.push(text(MARGIN, 1.32, CW, 0.5, [o.intro], { size: 13.5, color: C.mute }));
            const y = drawTable(p, o.cols, rows, MARGIN, y0, CW, size, padY);
            if (o.note && pi === pages.length - 1) noteBar(p, Math.min(y + 0.18, BOTTOM - 0.6), o.note);
            return { bg: C.paper, prims: p };
        },
    }));
}

// ---- cajas de texto con alto propio -----------------------------------------------------------------------------------------------------------------------------
function boxHeight(t, d, w, tSize, dSize) {
    const lines = (str, size, bold) => (str ? wrapPara(parasOf([{ t: str, b: bold }], {})[0], (w - 0.3) * 144, size, 0).length : 0);
    return Math.max(0.5, lines(t, tSize, true) * tSize * 2 * 1.18 / 144 + lines(d, dSize, false) * dSize * 2 * 1.18 / 144 + 0.2);
}
function drawBox(p, x, y, w, t, d, col, tSize = 12, dSize = 10.5) {
    const h = boxHeight(t, d, w, tSize, dSize);
    p.push(rect(x, y, w, h, { fill: C.white, line: col, lw: 1.5, r: 0.08 }));
    const paras = [{ t, b: true, size: tSize, color: C.plum, after: d ? 1 : 0 }];
    if (d) paras.push({ t: d, size: dSize, color: C.mute });
    p.push(text(x + 0.15, y, w - 0.3, h, paras, { size: tSize, valign: 'middle' }));
    return h;
}

// ---- las láminas ------------------------------------------------------------------------------------------------------------------------------------------------
function coverScene(model) {
    return {
        id: 'portada', notes: fill(N[model.lang].cover, { name: model.title }),
        make: () => {
            const p = [];
            p.push(rect(0, 0, W, H, { fill: C.plum }));
            const chips = [[model.T.gRef.split(' (')[0], C.reg], [model.T.gConsulted, C.blue], [model.T.gFormula, C.fx], [model.T.gCriterion, C.crit]];
            let x = 0.9;
            chips.forEach(([lab, col]) => {
                const w = Math.max(1.4, textW(lab, 11, true) / 144 + 0.5);
                p.push(rect(x, 1.5, w, 0.36, { fill: col, r: 0.18 }));
                p.push(text(x, 1.5, w, 0.36, [lab], { size: 11, bold: true, color: C.white, align: 'center', valign: 'middle' }));
                x += w + 0.2;
            });
            p.push(text(0.9, 2.45, 11.5, 1.5, [clip(model.title, 90)], { size: model.title.length > 44 ? 38 : 46, bold: true, color: C.white, valign: 'top', lh: 1.08 }));
            p.push(text(0.9, 4.05, 11.5, 0.6, [model.T.howItWorks], { size: 26, color: C.magSoft, valign: 'top' }));
            p.push(rect(0.9, 4.85, 1.2, 0.05, { fill: C.mag }));
            p.push(text(0.9, 5.1, 11.5, 0.4, [[model.client, model.when].filter(Boolean).join('  ·  ')], { size: 15, bold: true, color: C.white }));
            p.push(text(0.9, 5.55, 11.5, 0.4, [model.date], { size: 12, color: 'BFA9CC' }));
            return { bg: C.plum, prims: p };
        },
    };
}
// un texto que escribió una persona (para qué sirve / cómo leerlo)
function messageScene(model, id, kicker, title, body, notes) {
    return {
        id, notes,
        make: (n) => {
            const p = chrome(model, kicker, title, n);
            p.push(rect(MARGIN, 1.7, CW, 3.6, { fill: C.white, line: C.pinkLine, lw: 1, r: 0.14 }));
            p.push(rect(MARGIN + 0.35, 2.05, 0.08, 2.9, { fill: C.mag }));
            p.push(text(MARGIN + 0.8, 1.9, CW - 1.4, 3.2, [body], { size: body.length > 260 ? 20 : 24, color: C.plum, valign: 'middle', lh: 1.25 }));
            return { bg: C.paper, prims: p };
        },
    };
}
function flowScene(model) {
    const T = model.T;
    const m = model.flow;
    const kicker = T.howItWorks.toUpperCase();
    const notes = fill(N[model.lang].flow, { base: m.baseLines.join(' '), files: model.files.length ? model.files.map((f) => f.name).join(', ') : T.flowFiles.toLowerCase(), formulas: model.counts.formulas, criteria: model.counts.criteria, cols: model.counts.total });
    return {
        id: 'datos', notes,
        make: (n) => {
            const p = chrome(model, kicker, T.flowTitle, n);
            const LX = MARGIN; const LW = 4.6; const CXp = 5.75; const CWd = 2.7; const RX = 9.65; const RW = W - MARGIN - RX;
            const top = 1.4;
            // izquierda: los renglones y los archivos; si no cabe, se acorta la lista de archivos
            const baseBoxes = m.baseLines.map((l, i) => [l, i === 0 && m.baseFiles.length ? m.baseFiles.join('  ·  ') : '']);
            const fileBoxes = model.files.map((f) => [f.fromAnalysis ? fill(T.fromAnalysis, { file: f.name }) : fill(T.fromFile, { file: f.name }), `${f.columns.length} ${T.colCount.toLowerCase()}`]);
            const room = BOTTOM - top;
            const stackH = (bb, fb) => 0.3 * ((bb.length ? 1 : 0) + (fb.length ? 1 : 0)) + [...bb, ...fb].reduce((a, [t, d]) => a + boxHeight(t, d, LW, 11.5, 10.5) + 0.08, 0);
            let bb = baseBoxes.slice(0, 4);
            const withMore = (k) => (k >= fileBoxes.length ? fileBoxes.slice() : fileBoxes.slice(0, k).concat([[fill(T.moreFiles, { n: fileBoxes.length - k }), '']]));
            let fb = withMore(fileBoxes.length);
            for (let k = fileBoxes.length; k >= 1 && stackH(bb, fb) > room; k -= 1) fb = withMore(k - 1);
            while (bb.length > 1 && stackH(bb, fb) > room) bb = bb.slice(0, bb.length - 1);
            let y = top;
            const head = (t0) => { p.push(text(LX, y, LW, 0.28, [t0.toUpperCase()], { size: 10.5, bold: true, color: C.mag })); y += 0.3; };
            const arrows = [];
            if (bb.length) { head(T.flowBase); bb.forEach(([t0, d]) => { const h = drawBox(p, LX, y, LW, t0, d, C.reg, 11.5); arrows.push(y + h / 2); y += h + 0.08; }); }
            if (fb.length) { head(T.flowFiles); fb.forEach(([t0, d]) => { const h = drawBox(p, LX, y, LW, t0, d, C.blue, 11.5); arrows.push(y + h / 2); y += h + 0.08; }); }
            const bot = Math.max(y - 0.08, top + 3.2);
            // centro: el análisis
            p.push(rect(CXp, top, CWd, bot - top, { fill: C.plum, r: 0.12 }));
            p.push(text(CXp + 0.25, top + 0.35, CWd - 0.5, 1.6, [{ t: clip(model.title, 60), b: true, size: 17, color: C.white, align: 'center', after: 8 }, { t: T.flowCalc, size: 12, color: C.magSoft, align: 'center' }], { size: 14, valign: 'top' }));
            const chips = [[T.gRef.split(' (')[0], C.reg, model.counts.reference], [T.gConsulted, C.blue, model.counts.consulted], [T.gFormula, C.fx, model.counts.formulas], [T.gCriterion, C.crit, model.counts.criteria]].filter((c) => c[2] > 0);
            chips.forEach(([lab, col, k], i) => {
                const cy = bot - 0.2 - (chips.length - i) * 0.37;
                p.push(rect(CXp + 0.25, cy, CWd - 0.5, 0.29, { fill: col, r: 0.145 }));
                p.push(text(CXp + 0.25, cy, CWd - 0.5, 0.29, [`${lab}: ${k}`], { size: 10, bold: true, color: C.white, align: 'center', valign: 'middle' }));
            });
            arrows.forEach((ay) => p.push(line(LX + LW + 0.03, ay, CXp - 0.03, ay, { color: C.mag, lw: 1.5, arrow: true })));
            // derecha: lo que sale
            const right = [[fill(T.resultLine, { cols: model.counts.total }), T.flowResult, C.mag]];
            if (model.rowsCount !== null) right.push([model.rowsCount === 1 ? T.resultRowsOne : fill(T.resultRows, { n: model.rowsCount.toLocaleString(model.lang === 'en' ? 'en-US' : 'es-MX') }), '', C.reg]);
            const rh = Math.min(1.6, (bot - top - 0.2 * (right.length - 1)) / right.length);
            right.forEach(([t0, d, col], i) => {
                const by = top + i * (rh + 0.2);
                p.push(rect(RX, by, RW, rh, { fill: C.white, line: col, lw: 1.5, r: 0.08 }));
                p.push(text(RX + 0.2, by, RW - 0.4, rh, [{ t: t0, b: true, size: 14, color: C.plum, after: d ? 3 : 0 }, ...(d ? [{ t: d, size: 11.5, color: C.mute }] : [])], { size: 12, valign: 'middle' }));
                p.push(line(CXp + CWd + 0.03, by + rh / 2, RX - 0.03, by + rh / 2, { color: C.mag, lw: 1.5, arrow: true }));
            });
            return { bg: C.paper, prims: p };
        },
    };
}
function columnsScenes(model) {
    const T = model.T;
    const rows = model.groups.map((g) => [{ t: g.name, chip: GROUP_COLOR[g.key], b: true }, { t: String(g.count), b: true }, g.list]);
    return tableScenes(model, {
        id: 'columnas', kicker: T.howItWorks.toUpperCase(), title: fill(T.columnsTitle, { n: model.counts.total }), more: T.filesTitleMore,
        cols: [{ h: T.colGroup, w: 3.2 }, { h: T.colCount, w: 1.2 }, { h: T.colWhich, w: 7.8 }], rows, size: 13, padY: 0.13,
        notes: fill(N[model.lang].columns, { n: model.counts.total }),
    });
}
function filesScenes(model) {
    const T = model.T;
    if (!model.files.length) return [];
    const kicker = T.howItWorks.toUpperCase();
    // un solo archivo: su propia tabla; varios: una tabla con todos (cada archivo marcado en su primer renglón), que salta de lámina si no cabe
    if (model.files.length === 1) {
        const f = model.files[0];
        const rows = f.columns.map((c) => [{ t: c.label, b: true }, c.brings, c.how, c.when || '—']);
        return tableScenes(model, {
            id: 'archivo', kicker, title: fill(f.fromAnalysis ? T.filesTitleAn : T.filesTitle, { file: f.name }), more: T.filesTitleMore,
            cols: [{ h: T.thColumn, w: 2.8 }, { h: T.thBrings, w: 3.6 }, { h: T.thHow, w: 1.5 }, { h: T.thWhen, w: 4.3 }], rows, size: 12, padY: 0.085,
            notes: fill(N[model.lang].file, { file: f.name }),
        });
    }
    const rows = [];
    model.files.forEach((f) => {
        f.columns.forEach((c, i) => rows.push([i === 0 ? { t: f.fromAnalysis ? `${T.analysisPrefix} ${f.name}` : f.name, b: true, color: C.blue } : '', { t: c.label, b: true }, c.brings, c.how, c.when || '—']));
    });
    return tableScenes(model, {
        id: 'archivos', kicker, title: T.filesTitleAll, more: T.filesTitleMore,
        cols: [{ h: T.thFile, w: 2.9 }, { h: T.thColumn, w: 2.4 }, { h: T.thBrings, w: 2.9 }, { h: T.thHow, w: 1.3 }, { h: T.thWhen, w: 2.7 }], rows, size: 11.5, padY: 0.08,
        notes: fill(N[model.lang].files, { n: model.files.length }),
    });
}
function formulasScenes(model) {
    const T = model.T;
    if (!model.formulas.length) return [];
    const rows = model.formulas.map((f) => [{ t: f.name, b: true }, f.text]);
    return tableScenes(model, {
        id: 'formulas', kicker: T.howItWorks.toUpperCase(), title: model.formulas.length === 1 ? T.formulasTitleOne : fill(T.formulasTitle, { n: model.formulas.length }), more: T.formulasTitleMore,
        cols: [{ h: T.thColumn, w: 3.3 }, { h: T.thFormula, w: 8.9 }], rows, size: 13, padY: 0.12,
        notes: N[model.lang].formulas,
    });
}
function criteriaScenes(model) {
    const T = model.T;
    const out = [];
    model.criteria.forEach((c, i) => {
        const rows = c.rules.map((r, k) => [`${k + 1}.  ${r.cond}`, { t: r.result, b: true }]);
        if (c.otherwise) rows.push([{ t: T.otherwise, color: C.mute }, { t: c.otherwise, b: true }]);
        out.push(...tableScenes(model, {
            id: `criterio${i + 1}`, kicker: T.howItWorks.toUpperCase(), title: fill(T.criterionTitle, { name: c.name }), more: T.criterionTitleMore, intro: T.criterionIntro,
            cols: [{ h: T.thIf, w: 8 }, { h: T.thThen, w: 4.2 }], rows, size: 13, padY: 0.1,
            notes: fill(N[model.lang].criterion, { name: c.name }),
        }));
    });
    return out;
}
function writtenScene(model) {
    if (!model.written.length) return [];
    const T = model.T;
    return [{
        id: 'escritas', notes: N[model.lang].written,
        make: (n) => {
            const p = chrome(model, T.howItWorks.toUpperCase(), T.writtenTitle, n);
            let y = 1.5;
            model.written.slice(0, 6).forEach((w) => {
                const h = drawBox(p, MARGIN, y, CW, w.name, w.text, C.green, 14, 12);
                y += h + 0.15;
            });
            return { bg: C.paper, prims: p };
        },
    }];
}
function exampleScenes(model) {
    const ex = model.example;
    if (!ex) return [];
    const T = model.T;
    const cols = [{ h: T.thColumn, w: 3.0 }, { h: T.thCount, w: 6.2 }, { h: T.thResult, w: 3.0 }];
    const rows = ex.rows.map((r) => [{ t: r.label, b: true }, r.count, { t: r.result, b: true, color: C.plum }]);
    const stripH = 1.0;
    const y0 = 1.4 + stripH + 0.2;
    const notesList = [ex.hidden ? T.exampleNoteHidden : '', ex.alias ? T.exampleNoteAlias : ''].filter(Boolean);
    const pages = paginate(cols, rows, CW, 12, 0.09, y0, notesList.length ? 0.55 : 0.1);
    return pages.map((pageRows, pi) => ({
        id: `ejemplo${pages.length > 1 ? `-${pi + 1}` : ''}`, notes: pi === 0 ? N[model.lang].example : '',
        make: (n) => {
            const p = chrome(model, T.howItWorks.toUpperCase(), pi ? `${T.exampleTitle}${T.exampleTitleMore}` : T.exampleTitle, n);
            // el renglón elegido
            const k = Math.max(1, ex.ref.length);
            const gap = 0.15; const bw = (CW - gap * (k - 1)) / k;
            ex.ref.forEach((r, i) => {
                const x = MARGIN + i * (bw + gap);
                p.push(rect(x, 1.4, bw, stripH, { fill: C.white, line: C.pinkLine, lw: 1, r: 0.1 }));
                p.push(text(x + 0.15, 1.48, bw - 0.3, 0.3, [clip(r.label, 28)], { size: 10.5, color: C.mute }));
                p.push(text(x + 0.15, 1.78, bw - 0.3, 0.55, [clip(r.value, 40)], { size: 15, bold: true, color: C.plum, valign: 'middle' }));
            });
            const y = drawTable(p, cols, pageRows, MARGIN, y0, CW, 12, 0.09);
            if (notesList.length && pi === pages.length - 1) noteBar(p, Math.min(y + 0.15, BOTTOM - 0.5), [notesList.join('  ')], 0.45);
            return { bg: C.paper, prims: p };
        },
    }));
}
function insideScene(model) {
    const T = model.T;
    const steps = [[T.insideStep1, T.insideStep1b], [T.insideStep2, T.insideStep2b], [T.insideStep3, T.insideStep3b], [T.insideStep4, T.insideStep4b], [T.insideStep5, T.insideStep5b]];
    return {
        id: 'interno', notes: N[model.lang].inside,
        make: (n) => {
            const p = chrome(model, T.howItWorks.toUpperCase(), T.insideTitle, n);
            const k = steps.length; const gap = 0.42; const cw = (CW - gap * (k - 1)) / k; const top = 1.65; const h = 3.1;
            steps.forEach(([head, body], i) => {
                const x = MARGIN + i * (cw + gap);
                p.push(rect(x, top, cw, h, { fill: C.white, line: C.pinkLine, lw: 1, r: 0.12 }));
                p.push(ell(x + 0.25, top + 0.25, 0.46, 0.46, { fill: C.mag }));
                p.push(text(x + 0.25, top + 0.25, 0.46, 0.46, [String(i + 1)], { size: 16, bold: true, color: C.white, align: 'center', valign: 'middle' }));
                p.push(text(x + 0.2, top + 0.9, cw - 0.4, 0.8, [head], { size: 16, bold: true, color: C.plum, valign: 'top' }));
                p.push(text(x + 0.2, top + 1.7, cw - 0.4, h - 1.8, [body], { size: 13, color: C.ink, valign: 'top' }));
                if (i < k - 1) p.push(line(x + cw + 0.04, top + h / 2, x + cw + gap - 0.04, top + h / 2, { color: C.mag, lw: 2, arrow: true }));
            });
            noteBar(p, top + h + 0.3, [T.insideNote], 0.75);
            return { bg: C.paper, prims: p };
        },
    };
}

// ---- todo el guion de láminas ---------------------------------------------------------------------------------------------------------------------------------
// ---- «Cómo se opera» (pieza 2.2): portada, qué vas a ver, una lámina por cada botón o zona con su foto y lo que dice el Modo ayuda, y cómo seguir ---------------------------------
const NOP = {
    es: { cover: 'Esta presentación explica cómo se opera el análisis {name}: qué hace cada botón y cada zona de la pantalla, con su foto.', coverScreen: 'Esta presentación explica cómo se opera la pantalla {name}: qué hace cada botón y cada zona de ella, con su foto.', agenda: 'Estas son las {n} partes de la pantalla que vas a ver: {list}.' },
    en: { cover: 'This presentation explains how to operate the analysis {name}: what each button and each area of the screen does, with its photo.', coverScreen: 'This presentation explains how to operate the screen {name}: what each button and each area of it does, with its photo.', agenda: 'These are the {n} parts of the screen you will see: {list}.' },
};
function operateCover(model) {
    return {
        id: 'portada', notes: fill(NOP[model.lang][model.subject === 'screen' ? 'coverScreen' : 'cover'], { name: model.title }),
        make: () => {
            const p = [];
            p.push(rect(0, 0, W, H, { fill: C.plum }));
            p.push(text(0.9, 2.2, 11.5, 1.6, [clip(model.title, 90)], { size: model.title.length > 44 ? 38 : 46, bold: true, color: C.white, valign: 'top', lh: 1.08 }));
            p.push(text(0.9, 3.95, 11.5, 0.6, [model.T.howToOperate], { size: 26, color: C.magSoft, valign: 'top' }));
            p.push(rect(0.9, 4.75, 1.2, 0.05, { fill: C.mag }));
            p.push(text(0.9, 5.0, 11.5, 0.4, [[model.client, model.date].filter(Boolean).join('  ·  ')], { size: 15, bold: true, color: C.white }));
            return { bg: C.plum, prims: p };
        },
    };
}
function operateAgenda(model) {
    const names = model.steps.map((s) => s.name);
    return {
        id: 'que-vas-a-ver', notes: fill(NOP[model.lang].agenda, { n: names.length, list: names.join(', ') }),
        make: (n) => {
            const p = chrome(model, model.T.howToOperate.toUpperCase(), model.T.opAgendaTitle, n);
            const perCol = Math.ceil(names.length / 2) || 1;
            names.forEach((name, i) => {
                const col = Math.floor(i / perCol);
                const x = MARGIN + col * (CW / 2);
                const y = 1.7 + (i % perCol) * 0.72;
                p.push(ell(x, y, 0.46, 0.46, { fill: C.mag }));
                p.push(text(x, y, 0.46, 0.46, [String(i + 1)], { size: 14, bold: true, color: C.white, align: 'center', valign: 'middle' }));
                p.push(text(x + 0.65, y, CW / 2 - 0.9, 0.46, [clip(name, 46)], { size: 16, color: C.plum, valign: 'middle' }));
            });
            return { bg: C.paper, prims: p };
        },
    };
}
// lo que mide un texto (pulgadas) al partirlo en renglones del ancho dado
const measureIn = (str, size, w, lh = 1.18) => parasOf([str]).reduce((h, para) => h + wrapPara(para, w * PX, size, 0).length * size * 2 * lh / PX, 0);
function operateStep(model, step, i, total) {
    const T = model.T;
    const what = step.what || T.opNoText;
    return {
        id: `paso-${String(i + 1).padStart(2, '0')}`, notes: [step.name + '.', what, step.example ? `${T.opExample}: ${step.example}` : ''].filter(Boolean).join(' '),
        make: (n) => {
            const p = chrome(model, fill(T.opStepOf, { n: i + 1, total }), step.name, n);
            // la foto, completa y centrada en su recuadro
            const bx = MARGIN; const by = 1.5; const bw = 8.0; const bh = 5.3;
            const ratio = step.w && step.h ? step.w / step.h : 16 / 9;
            const fw = Math.min(bw, bh * ratio); const fh = fw / ratio;
            const fx = bx + (bw - fw) / 2; const fy = by + Math.min((bh - fh) / 2, 0.5);
            p.push(rect(fx - 0.04, fy - 0.04, fw + 0.08, fh + 0.08, { fill: C.white, line: C.pinkLine, lw: 1, r: 0.06 }));
            p.push(img(fx, fy, fw, fh, null, { buf: step.buf, alt: `${step.name}` }));
            // el texto, a la derecha: número, para qué sirve y ejemplo (el tamaño baja hasta que cabe)
            const tx = 8.85; const tw = W - MARGIN - tx;
            p.push(ell(tx, 1.5, 0.62, 0.62, { fill: C.mag }));
            p.push(text(tx, 1.5, 0.62, 0.62, [String(i + 1)], { size: 18, bold: true, color: C.white, align: 'center', valign: 'middle' }));
            let size = 15;
            const room = BOTTOM - 2.5;
            const need = (sz) => 0.3 + measureIn(what, sz, tw) + (step.example ? 0.55 + measureIn(step.example, sz - 1.5, tw) : 0);
            while (size > 10.5 && need(size) > room) size -= 0.5;
            let y = 2.5;
            p.push(text(tx, y, tw, 0.3, [T.opWhat], { size: 12, bold: true, color: C.mag }));
            const wh = measureIn(what, size, tw) + 0.1;
            p.push(text(tx, y + 0.3, tw, wh, [what], { size, color: C.ink }));
            y += 0.3 + wh + 0.25;
            if (step.example) {
                p.push(text(tx, y, tw, 0.3, [T.opExample], { size: 12, bold: true, color: C.mag }));
                p.push(text(tx, y + 0.3, tw, measureIn(step.example, size - 1.5, tw) + 0.1, [{ t: step.example, i: true }], { size: size - 1.5, color: C.mute }));
            }
            return { bg: C.paper, prims: p };
        },
    };
}
function buildOperateScenes(model) {
    const T = model.T;
    const scenes = [operateCover(model), operateAgenda(model)];
    model.steps.forEach((s, i) => scenes.push(operateStep(model, s, i, model.steps.length)));
    scenes.push(messageScene(model, 'como-seguir', T.howToOperate.toUpperCase(), T.opCloseTitle, T.opCloseBody, T.opCloseBody));
    return scenes.map((s, i) => ({ ...s, ...s.make(i + 1), make: undefined }));
}

// ---- «Explicar esta sección» (pieza 4): portada de la sección, índice de sus pantallas, y por cada pantalla un divisor y sus láminas de «Cómo se opera» (las mismas de operateStep); al final, cómo seguir ----
const NSEC = {
    es: {
        cover: 'Esta presentación explica cómo se opera la sección {name}: {n} pantallas, una tras otra, cada una con la foto de sus botones y lo que dice el Modo ayuda.',
        index: 'Estas son las pantallas de la sección: {list}.',
        divider: 'Pantalla {i} de {total}: {name}. Tiene {n} partes: {list}.',
        dividerMissing: 'Pantalla {i} de {total}: {name}. {why}.',
    },
    en: {
        cover: 'This presentation explains how to operate the section {name}: {n} screens, one after another, each with the photo of its buttons and what Help mode says.',
        index: 'These are the screens of the section: {list}.',
        divider: 'Screen {i} of {total}: {name}. It has {n} parts: {list}.',
        dividerMissing: 'Screen {i} of {total}: {name}. {why}.',
    },
};
const sectionWhy = (T, status) => (status === 'stale' ? T.secStale : (status === 'noaccess' ? T.secNoAccess : T.secMissing));
function sectionCover(model) {
    const T = model.T;
    const done = model.screens.filter((s) => s.status === 'ok').length;
    return {
        id: 'portada', notes: fill(NSEC[model.lang].cover, { name: model.title, n: done }),
        make: () => {
            const p = [];
            p.push(rect(0, 0, W, H, { fill: C.plum }));
            p.push(text(0.9, 2.2, 11.5, 1.6, [clip(model.title, 90)], { size: model.title.length > 44 ? 38 : 46, bold: true, color: C.white, valign: 'top', lh: 1.08 }));
            p.push(text(0.9, 3.95, 11.5, 0.6, [T.howToOperate], { size: 26, color: C.magSoft, valign: 'top' }));
            p.push(rect(0.9, 4.75, 1.2, 0.05, { fill: C.mag }));
            p.push(text(0.9, 5.0, 11.5, 0.4, [[model.client, model.date].filter(Boolean).join('  ·  ')], { size: 15, bold: true, color: C.white }));
            p.push(text(0.9, 5.45, 11.5, 0.4, [fill(T.secCountScreens, { n: model.screens.length })], { size: 13, color: 'BFA9CC' }));
            return { bg: C.plum, prims: p };
        },
    };
}
function sectionIndex(model) {
    const T = model.T;
    const names = model.screens.map((s) => s.name);
    return {
        id: 'pantallas', notes: fill(NSEC[model.lang].index, { list: names.join(', ') }),
        make: (n) => {
            const p = chrome(model, T.howToOperate.toUpperCase(), T.secIndexTitle, n);
            const cols = model.screens.length > 7 ? 2 : 1;
            const perCol = Math.ceil(model.screens.length / cols) || 1;
            const colW = CW / cols;
            model.screens.forEach((s, i) => {
                const col = Math.floor(i / perCol);
                const x = MARGIN + col * colW;
                const y = 1.65 + (i % perCol) * 0.78;
                p.push(ell(x, y, 0.46, 0.46, { fill: s.status === 'ok' ? C.mag : C.mute }));
                p.push(text(x, y, 0.46, 0.46, [String(i + 1)], { size: 14, bold: true, color: C.white, align: 'center', valign: 'middle' }));
                p.push(text(x + 0.65, y - 0.08, colW - 0.9, 0.36, [clip(s.name, cols === 1 ? 60 : 36)], { size: 16, bold: true, color: C.plum, valign: 'middle' }));
                const sub = s.status === 'ok' ? fill(T.secParts, { n: s.steps.length }) : clip(sectionWhy(T, s.status), cols === 1 ? 110 : 52);
                p.push(text(x + 0.65, y + 0.26, colW - 0.9, 0.3, [sub], { size: 11.5, color: s.status === 'ok' ? C.mute : C.mag }));
            });
            return { bg: C.paper, prims: p };
        },
    };
}
function sectionDivider(model, screen, i, total) {
    const T = model.T;
    const ok = screen.status === 'ok';
    const names = screen.steps.map((s) => s.name);
    const shown = names.slice(0, 8);
    const list = shown.join(', ') + (names.length > shown.length ? `, ${fill(T.secMore, { n: names.length - shown.length })}` : '');
    return {
        id: `pantalla-${String(i + 1).padStart(2, '0')}`,
        notes: ok ? fill(NSEC[model.lang].divider, { i: i + 1, total, name: screen.name, n: names.length, list }) : fill(NSEC[model.lang].dividerMissing, { i: i + 1, total, name: screen.name, why: sectionWhy(T, screen.status) }),
        make: () => {
            const p = [];
            p.push(rect(0, 0, W, H, { fill: C.plum }));
            p.push(text(0.9, 1.6, 11.5, 0.4, [fill(T.secScreenOf, { n: i + 1, total })], { size: 15, bold: true, color: C.magSoft }));
            p.push(text(0.9, 2.2, 11.5, 1.6, [clip(screen.name, 90)], { size: screen.name.length > 44 ? 36 : 44, bold: true, color: C.white, valign: 'top', lh: 1.08 }));
            p.push(rect(0.9, 3.95, 1.2, 0.05, { fill: C.mag }));
            if (ok) {
                p.push(text(0.9, 4.2, 11.5, 0.4, [fill(T.secParts, { n: names.length })], { size: 15, bold: true, color: C.white }));
                p.push(text(0.9, 4.65, 11.5, 1.6, [list], { size: 14, color: 'BFA9CC', valign: 'top' }));
            } else {
                p.push(text(0.9, 4.2, 11.5, 1.2, [sectionWhy(T, screen.status)], { size: 20, bold: true, color: C.magSoft, valign: 'top' }));
            }
            return { bg: C.plum, prims: p };
        },
    };
}
function buildSectionScenes(model) {
    const T = model.T;
    const scenes = [sectionCover(model), sectionIndex(model)];
    model.screens.forEach((screen, i) => {
        scenes.push(sectionDivider(model, screen, i, model.screens.length));
        // las láminas de cada pantalla son las de «Cómo se opera» de esa pantalla (el pie de página lleva su nombre)
        const sub = { ...model, kind: 'operate', subject: 'screen', title: screen.name, steps: screen.steps };
        screen.steps.forEach((step, j) => { const sc = operateStep(sub, step, j, screen.steps.length); scenes.push({ ...sc, id: `p${String(i + 1).padStart(2, '0')}-${sc.id}` }); });
    });
    scenes.push(messageScene(model, 'como-seguir', T.howToOperate.toUpperCase(), T.opCloseTitle, T.opCloseBody, T.opCloseBody));
    return scenes.map((s, i) => ({ ...s, ...s.make(i + 1), make: undefined }));
}

function buildScenes(model) {
    if (model.kind === 'section') return buildSectionScenes(model);
    if (model.kind === 'operate') return buildOperateScenes(model);
    const T = model.T;
    const scenes = [coverScene(model)];
    if (model.purpose) scenes.push(messageScene(model, 'para-que-sirve', T.howItWorks.toUpperCase(), T.purposeTitle, model.purpose, fill(N[model.lang].purpose, { text: model.purpose })));
    scenes.push(flowScene(model));
    scenes.push(...columnsScenes(model));
    scenes.push(...filesScenes(model));
    scenes.push(...formulasScenes(model));
    scenes.push(...criteriaScenes(model));
    scenes.push(...writtenScene(model));
    scenes.push(...exampleScenes(model));
    scenes.push(insideScene(model));
    if (model.reading) scenes.push(messageScene(model, 'como-leerlo', T.howItWorks.toUpperCase(), T.readingTitle, model.reading, fill(N[model.lang].reading, { text: model.reading })));
    // número de lámina (la portada no lleva)
    return scenes.map((s, i) => ({ ...s, ...s.make(i + 1), make: undefined }));
}

// El .pptx sale sin las entradas de carpeta del ZIP (algunos servicios en la nube no las toleran); lo demás queda igual.
async function withoutFolders(buffer) {
    const JSZip = require('jszip');
    const zip = await JSZip.loadAsync(buffer);
    const out = new JSZip();
    for (const [name, entry] of Object.entries(zip.files)) {
        if (!entry.dir) out.file(name, await entry.async('nodebuffer'), { compression: 'DEFLATE', createFolders: false });
    }
    return out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
async function buildPptx(model) {
    const PptxGenJS = require('pptxgenjs');
    const scenes = buildScenes(model);
    const pres = new PptxGenJS();
    pres.layout = 'LAYOUT_WIDE';
    pres.title = `${model.title} · ${model.T.howItWorks}`;
    pres.author = model.client || 'SGN';
    pres.company = 'SGN';
    scenes.forEach((sc) => {
        const slide = pres.addSlide();
        slide.background = { color: sc.bg };
        addPrimsPptx(pres, slide, sc.prims);
        if (sc.notes) slide.addNotes(sc.notes);
    });
    const data = await pres.write({ outputType: 'nodebuffer' });
    return { buffer: await withoutFolders(Buffer.isBuffer(data) ? data : Buffer.from(data)), slides: scenes.length };
}
// cuadros PNG de cada lámina (para revisar el diseño y, después, el video)
async function renderScenes(model, dir, { prefix = 'lamina' } = {}) {
    const fs = require('fs');
    const path = require('path');
    fs.mkdirSync(dir, { recursive: true });
    const scenes = buildScenes(model);
    const files = [];
    for (let i = 0; i < scenes.length; i += 1) {
        const out = path.join(dir, `${prefix}-${String(i + 1).padStart(2, '0')}-${scenes[i].id}.png`);
        await renderPng(scenes[i].prims, scenes[i].bg, out);
        files.push(out);
    }
    return files;
}

module.exports = { buildScenes, buildPptx, renderScenes, GROUP_COLOR };
