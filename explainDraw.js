// «Explicar este análisis» (Daniel, 2026-12-10): primitivas de dibujo compartidas. El mismo diseño sale en PPTX (pptxgenjs) y en cuadros PNG (SVG -> PNG con sharp; después, los cuadros del video).
// Todo en pulgadas sobre una lámina de 13.333 x 7.5. En el cuadro 1 pulgada = 144 px (1920 x 1080). Nació del PPTX y el video que se armaron a mano para «Distribución Stock entre Sitios».
const sharp = require('sharp');

const W = 13.333;
const H = 7.5;
const PX = 144;
const FONT = 'Calibri';

const C = {
    plum: '2E1240', plum2: '4A1D5E', mag: 'C13FAE', magSoft: 'EBC9E6', pink: 'F7ECF7', pinkLine: 'E3CBE3',
    paper: 'FBF7FB', ink: '2A2030', mute: '6B5F73', white: 'FFFFFF', grey: 'E9E3EA',
    blue: '3B7DC4', fx: 'B24BB5', crit: 'D4921A', reg: '7C8392', green: '2E8B6A', red: 'C0392B', amber: 'D4921A',
};

// ---------- medir texto (Calibri) para partir renglones en el video ----------
function charEm(ch) {
    if (ch === ' ') return 0.226;
    if ('iljtf.,:;\'|!()[]'.includes(ch)) return 0.27;
    if (ch === 'm' || ch === 'w') return 0.78;
    if (ch === 'M' || ch === 'W') return 0.9;
    if (/[A-ZÁÉÍÓÚÑ]/.test(ch)) return 0.58;
    if (/[0-9]/.test(ch)) return 0.507;
    if ('«»'.includes(ch)) return 0.45;
    if ('÷×≥≤→=+−-—–'.includes(ch)) return 0.55;
    return 0.49;
}
function textW(text, sizePt, bold) {
    let em = 0;
    for (const ch of text) em += charEm(ch);
    return em * sizePt * 2 * (bold ? 1.06 : 1) * 1.03; // px
}

// "texto **negrita** normal" -> runs
function runsOf(str, base = {}) {
    const out = [];
    String(str).split(/(\*\*[^*]+\*\*)/).forEach((p) => {
        if (!p) return;
        if (p.startsWith('**')) out.push({ ...base, t: p.slice(2, -2), b: true });
        else out.push({ ...base, t: p });
    });
    return out;
}
// párrafos: string | {t:'..', bullet, size, color, after, b, align}
function parasOf(list, base = {}) {
    return (Array.isArray(list) ? list : [list]).map((p) => {
        const o = typeof p === 'string' ? { t: p } : p;
        const style = { ...base };
        if (o.color) style.c = o.color;
        if (o.b) style.b = true;
        if (o.i) style.i = true;
        if (o.size) style.s = o.size;
        return { runs: runsOf(o.t, style), bullet: !!o.bullet, after: o.after, align: o.align, size: o.size };
    });
}

// Parte los renglones de un párrafo (para el video)
function wrapPara(para, maxPx, size, indentPx) {
    const tokens = [];
    para.runs.forEach((r) => {
        r.t.split(/(\s+)/).forEach((w) => { if (w !== '') tokens.push({ ...r, t: w, space: /^\s+$/.test(w) }); });
    });
    const lines = [];
    let cur = []; let curW = 0;
    const lim = maxPx - indentPx;
    tokens.forEach((tk) => {
        const sz = tk.s || size;
        const w = textW(tk.t, sz, tk.b);
        if (tk.space) { if (cur.length) { cur.push(tk); curW += w; } return; }
        if (curW + w > lim && cur.length) {
            while (cur.length && cur[cur.length - 1].space) { curW -= textW(cur[cur.length - 1].t, cur[cur.length - 1].s || size, false); cur.pop(); }
            lines.push(cur); cur = []; curW = 0;
        }
        cur.push(tk); curW += w;
    });
    if (cur.length) { while (cur.length && cur[cur.length - 1].space) cur.pop(); lines.push(cur); }
    return lines.length ? lines : [[]];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hex = (c) => '#' + c;

// ---------- constructores de primitivas ----------
const rect = (x, y, w, h, o = {}) => ({ k: 'rect', x, y, w, h, ...o }); // fill, line, lw, r, tr (transparencia 0-100)
const ell = (x, y, w, h, o = {}) => ({ k: 'ell', x, y, w, h, ...o });
const line = (x1, y1, x2, y2, o = {}) => ({ k: 'line', x1, y1, x2, y2, ...o }); // color, lw, arrow
const text = (x, y, w, h, paras, o = {}) => ({ k: 'text', x, y, w, h, paras: parasOf(paras, {}), size: 14, color: C.ink, valign: 'top', align: 'left', lh: 1.18, ...o });
const img = (x, y, w, h, path, o = {}) => ({ k: 'img', x, y, w, h, path, ...o });
const raw = (svg) => ({ k: 'raw', svg });

// ---------- SVG ----------
function textSvg(p) {
    const size = p.size; const lhPx = size * 2 * p.lh;
    const maxPx = p.w * PX;
    const out = [];
    let totalH = 0;
    const blocks = p.paras.map((para, i) => {
        const psz = para.size || size;
        const ind = para.bullet ? psz * 2 * 0.9 : 0;
        const lines = wrapPara(para, maxPx, psz, ind);
        const h = lines.length * psz * 2 * p.lh;
        const after = (para.after != null ? para.after : (i < p.paras.length - 1 ? 4 : 0)) * 2;
        totalH += h + after;
        return { para, lines, psz, ind, h, after };
    });
    let y0 = p.y * PX;
    if (p.valign === 'middle') y0 += (p.h * PX - totalH) / 2;
    else if (p.valign === 'bottom') y0 += p.h * PX - totalH;
    let y = y0;
    blocks.forEach((b) => {
        const al = b.para.align || p.align;
        if (b.para.bullet) out.push(`<circle cx="${p.x * PX + b.psz * 0.45}" cy="${y + b.psz * 2 * p.lh * 0.5}" r="${b.psz * 0.34}" fill="${hex(C.mag)}"/>`);
        b.lines.forEach((ln, li) => {
            const lw = ln.reduce((s, t) => s + textW(t.t, t.s || b.psz, t.b), 0);
            let x = p.x * PX + b.ind;
            if (al === 'center') x = p.x * PX + (maxPx - lw) / 2;
            else if (al === 'right') x = p.x * PX + maxPx - lw;
            const base = y + li * b.psz * 2 * p.lh + b.psz * 2 * (p.lh * 0.5 + 0.28);
            const tsp = ln.map((t) => `<tspan font-weight="${(t.b || p.bold) ? 700 : 400}" font-style="${t.i ? 'italic' : 'normal'}" fill="${hex(t.c || p.color)}" font-size="${(t.s || b.psz) * 2}">${esc(t.t)}</tspan>`).join('');
            out.push(`<text x="${x.toFixed(1)}" y="${base.toFixed(1)}" font-family="${FONT}, Arial, sans-serif" xml:space="preserve">${tsp}</text>`);
        });
        y += b.h + b.after;
    });
    return out.join('');
}
function primSvg(p, defs) {
    const s = PX;
    if (p.k === 'raw') return p.svg;
    if (p.k === 'rect') {
        const fill = p.fill ? `fill="${hex(p.fill)}"${p.tr ? ` fill-opacity="${(100 - p.tr) / 100}"` : ''}` : 'fill="none"';
        const stroke = p.line ? `stroke="${hex(p.line)}" stroke-width="${(p.lw || 1) * 2}"` : '';
        const r = p.r ? `rx="${p.r * s}" ry="${p.r * s}"` : '';
        return `<rect x="${p.x * s}" y="${p.y * s}" width="${p.w * s}" height="${p.h * s}" ${r} ${fill} ${stroke}/>`;
    }
    if (p.k === 'ell') {
        const fill = p.fill ? `fill="${hex(p.fill)}"` : 'fill="none"';
        const stroke = p.line ? `stroke="${hex(p.line)}" stroke-width="${(p.lw || 1) * 2}"` : '';
        return `<ellipse cx="${(p.x + p.w / 2) * s}" cy="${(p.y + p.h / 2) * s}" rx="${p.w * s / 2}" ry="${p.h * s / 2}" ${fill} ${stroke}/>`;
    }
    if (p.k === 'line') {
        const col = hex(p.color || C.mute);
        if (p.arrow) defs.arrow = true;
        return `<line x1="${p.x1 * s}" y1="${p.y1 * s}" x2="${p.x2 * s}" y2="${p.y2 * s}" stroke="${col}" stroke-width="${(p.lw || 1.5) * 2}" ${p.arrow ? 'marker-end="url(#ah)"' : ''}/>`;
    }
    if (p.k === 'img') return `<image x="${p.x * s}" y="${p.y * s}" width="${p.w * s}" height="${p.h * s}" href="${p.dataUri}" preserveAspectRatio="none"/>`;
    if (p.k === 'text') return textSvg(p);
    return '';
}
async function toSvg(prims, bg) {
    const fs = require('fs');
    const defs = {};
    const body = [];
    for (const p of prims) {
        if (p.k === 'img' && !p.dataUri) {
            const buf = p.buf || fs.readFileSync(p.path);
            p.dataUri = 'data:image/jpeg;base64,' + buf.toString('base64');
        }
        body.push(primSvg(p, defs));
    }
    const marker = defs.arrow ? `<defs><marker id="ah" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L7,3.5 L0,7 z" fill="${hex(C.mute)}"/></marker></defs>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * PX}" height="${H * PX}" viewBox="0 0 ${W * PX} ${H * PX}">${marker}<rect width="100%" height="100%" fill="${hex(bg)}"/>${body.join('')}</svg>`;
}
async function renderPng(prims, bg, outPath) {
    const svg = await toSvg(prims, bg);
    await sharp(Buffer.from(svg)).png({ compressionLevel: 6 }).toFile(outPath);
}

// ---------- PPTX ----------
function addPrimsPptx(pres, slide, prims) {
    prims.forEach((p) => {
        if (p.k === 'raw') return; // los efectos del video no van en la lámina
        if (p.k === 'rect') {
            const shape = p.r ? pres.shapes.ROUNDED_RECTANGLE : pres.shapes.RECTANGLE;
            const o = { x: p.x, y: p.y, w: p.w, h: p.h };
            if (p.fill) o.fill = { color: p.fill, transparency: p.tr || 0 }; else o.fill = { type: 'none' };
            if (p.line) o.line = { color: p.line, width: p.lw || 1 }; else o.line = { type: 'none' };
            if (p.r) o.rectRadius = Math.min(p.r, Math.min(p.w, p.h) / 2);
            slide.addShape(shape, o);
        } else if (p.k === 'ell') {
            const o = { x: p.x, y: p.y, w: p.w, h: p.h };
            if (p.fill) o.fill = { color: p.fill }; else o.fill = { type: 'none' };
            if (p.line) o.line = { color: p.line, width: p.lw || 1 }; else o.line = { type: 'none' };
            slide.addShape(pres.shapes.OVAL, o);
        } else if (p.k === 'line') {
            const o = { x: Math.min(p.x1, p.x2), y: Math.min(p.y1, p.y2), w: Math.abs(p.x2 - p.x1), h: Math.abs(p.y2 - p.y1), line: { color: p.color || C.mute, width: p.lw || 1.5 } };
            if (p.arrow) o.line.endArrowType = 'triangle';
            if (p.x2 < p.x1) o.flipH = true;
            if (p.y2 < p.y1) o.flipV = true;
            slide.addShape(pres.shapes.LINE, o);
        } else if (p.k === 'img') {
            slide.addImage({ ...(p.buf ? { data: `image/jpeg;base64,${p.buf.toString('base64')}` } : { path: p.path }), x: p.x, y: p.y, w: p.w, h: p.h, altText: p.alt || 'Captura del sistema' });
        } else if (p.k === 'text') {
            const runs = [];
            p.paras.forEach((para, pi) => {
                const last = pi === p.paras.length - 1;
                para.runs.forEach((r, ri) => {
                    const o = { bold: !!(r.b || p.bold), italic: !!r.i, color: r.c || p.color, fontSize: r.s || para.size || p.size, fontFace: FONT };
                    if (para.bullet) o.bullet = { indent: 14 };
                    if (para.align) o.align = para.align;
                    o.paraSpaceAfter = para.after != null ? para.after : (last ? 0 : 4);
                    if (ri === para.runs.length - 1 && !last) o.breakLine = true;
                    runs.push({ text: r.t, options: o });
                });
            });
            slide.addText(runs, { x: p.x, y: p.y, w: p.w, h: p.h, margin: 0, valign: p.valign, align: p.align, isTextBox: true, fontFace: FONT, fontSize: p.size, color: p.color, lineSpacingMultiple: 1.0, fit: 'none' });
        }
    });
}

module.exports = { W, H, PX, C, FONT, rect, ell, line, text, img, raw, renderPng, toSvg, addPrimsPptx, textW, parasOf, runsOf, wrapPara };
