// Pestañas que se reparten el ancho (Daniel, 2026-11-28, «Sí a las recomendadas»): cuando se llena de archivos, la tira de pestañas se acomoda en UNA línea:
//   · si caben completas → tal cual (modo «fit»);
//   · si no caben → cada pestaña recibe una parte igual del ancho (las cortas no gastan de más; lo que les sobra se reparte entre las largas) y su nombre se ABREVIA (modo «share»);
//   · si ni abreviadas caben (cada una ya tiene su ancho mínimo legible) → la tira se DESLIZA de lado a lado (modo «scroll»).
// La pestaña activa pide su nombre completo (hasta un tope). Todo es cálculo puro: la pantalla (CmAnalisis.js) mide con el navegador y le pasa los números; aquí no se toca el DOM, así se prueba en Node.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.TabStrip = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    // Abreviar por palabras: se acortan primero las palabras más largas («Consumo» → «Cons.») hasta que quepa; los números (año, versión) no se tocan.
    // Si ni así cabe, se corta por el medio con «…». textW(texto) → ancho en píxeles.
    function shortenCut(str, budget, textW, style) {
        if (textW(str) <= budget) return str;
        let lo = 1; let hi = str.length - 1; let best = '…';
        while (lo <= hi) {
            const k = (lo + hi) >> 1;
            let txt;
            if (style === 'end') txt = `${str.slice(0, k).replace(/\s+$/, '')}…`;
            else { const tail = Math.max(1, Math.round(k * 0.4)); const head = Math.max(1, k - tail); txt = `${str.slice(0, head).replace(/\s+$/, '')}…${str.slice(str.length - tail).replace(/^\s+/, '')}`; }
            if (textW(txt) <= budget) { best = txt; lo = k + 1; } else hi = k - 1;
        }
        return best;
    }
    function shortenWords(str, budget, textW) {
        const parts = str.split(/([ _-]+)/);
        const cur = parts.slice();
        const idx = [];
        parts.forEach((p, i) => { if (i % 2 === 0 && /[A-Za-zÁ-ú]/.test(p) && !/^\d+$/.test(p)) idx.push(i); });
        const join = () => cur.join('').replace(/_/g, ' ').replace(/\s+/g, ' ');
        for (const lim of [6, 5, 4, 3]) {
            const cand = idx.filter((i) => parts[i].length > lim + 1).sort((a, b) => parts[b].length - parts[a].length);
            for (const i of cand) {
                cur[i] = `${parts[i].slice(0, lim)}.`;
                if (textW(join()) <= budget) return join();
            }
        }
        return shortenCut(join(), budget, textW, 'mid');
    }
    // style: 'words' (por palabras, de fábrica), 'mid' (por el medio) o 'end' (por el final)
    function shorten(str, budget, textW, style) {
        const s = String(str === null || str === undefined ? '' : str);
        if (textW(s) <= budget) return s;
        if (!style || style === 'words') return shortenWords(s, budget, textW);
        return shortenCut(s, budget, textW, style);
    }

    // El reparto. naturals = ancho de cada pestaña con su nombre completo; avail = ancho de la tira; gap = separación entre pestañas; minW = ancho mínimo legible de una pestaña abreviada;
    // active = posición de la pestaña activa (o -1 si la activa es otra, fuera de la tira); activeMax = tope del ancho de la activa.
    // Devuelve { mode: 'fit' | 'share' | 'scroll', widths: [px] | null } (null = cada una con su ancho natural).
    function plan({ naturals, avail, gap, minW, active, activeMax }) {
        const n = naturals.length;
        if (!n) return { mode: 'fit', widths: null };
        const total = naturals.reduce((s, w) => s + w, 0) + gap * (n - 1);
        if (total <= avail) return { mode: 'fit', widths: null };
        const want = naturals.map((w, i) => (i === active ? Math.min(w, activeMax) : w));
        const others = naturals.map((_, i) => i).filter((i) => i !== active);
        let room = avail - gap * (n - 1) - (active >= 0 && active < n ? want[active] : 0);
        const sorted = others.slice().sort((a, b) => want[a] - want[b]);
        const got = {};
        let left = sorted.length;
        sorted.forEach((i) => { const w = Math.min(want[i], room / left); got[i] = w; room -= w; left -= 1; });
        // solo cuentan las pestañas que hubo que ENCOGER: una que ya es corta de por sí no obliga a deslizar
        const shrunk = others.filter((i) => got[i] < want[i] - 0.5);
        const smallest = shrunk.length ? Math.min(...shrunk.map((i) => got[i])) : avail;
        if (shrunk.length && smallest < minW) {
            return { mode: 'scroll', widths: naturals.map((w, i) => (i === active ? Math.min(w, activeMax) : Math.min(w, minW))) };
        }
        return { mode: 'share', widths: naturals.map((_, i) => Math.floor(i === active ? want[i] : got[i])) };
    }
    return { shorten, shortenWords, shortenCut, plan };
}));
