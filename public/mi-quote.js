// «La frase como imagen» de Umbral (Daniel, 2026-12-28: «que tenga algo que identifique a UMBRAL-SGN, y no solo la frase sino una imagen que haga juego»). Los dibujos son propios y se pintan
// en el mismo teléfono (canvas): sin servicios de fuera ni costo. Se ve primero y la persona decide: compartir la imagen, cambiar el dibujo o mandar solo el texto. No lleva nada de la persona.
(function () {
    const TXT = {
        es: { h: 'Tu frase', send: 'Compartir imagen', save: 'Guardar imagen', other: 'Otro dibujo', text: 'Solo el texto', close: 'Cerrar', making: 'Dibujando…', alt: 'Imagen de la frase', fail: 'No se pudo armar la imagen.' },
        en: { h: 'Your quote', send: 'Share image', save: 'Save image', other: 'Another drawing', text: 'Text only', close: 'Close', making: 'Drawing…', alt: 'Quote image', fail: 'The image could not be made.' },
    };
    const W = 1080; const H = 1350;
    const SERIF = 'Georgia, "Times New Roman", serif';
    const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    // ---------- pinceles ----------
    const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
    function sky(c, top, bottom) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    function disc(c, x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
    function oval(c, x, y, rx, ry, color, turn) { c.beginPath(); c.ellipse(x, y, rx, ry, turn || 0, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
    function glow(c, x, y, r, color) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    function hill(c, y, lift, color, shift) {
        c.beginPath(); c.moveTo(0, y + (shift || 0));
        c.bezierCurveTo(W * 0.25, y - lift, W * 0.45, y + lift * 0.6, W * 0.62, y);
        c.bezierCurveTo(W * 0.8, y - lift * 0.7, W * 0.92, y + lift * 0.2, W, y - (shift || 0));
        c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = color; c.fill();
    }
    function box(c, x, y, w, h, r, color) {
        c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = color; c.fill();
    }
    function line(c, points, color, width, dash) {
        c.beginPath(); points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
    }
    function poly(c, points, color) { c.beginPath(); points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = color; c.fill(); }
    function star(c, x, y, r, color) { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const k = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } poly(c, pts, color); }
    function spark(c, x, y, r, color) { poly(c, [[x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y], [x + r * 0.22, y + r * 0.22], [x, y + r], [x - r * 0.22, y + r * 0.22], [x - r, y], [x - r * 0.22, y - r * 0.22]], color); }
    function scatter(c, n, seed, top, bottom, color) { const r = rnd(seed); for (let i = 0; i < n; i++) { const x = 40 + r() * (W - 80); const y = top + r() * (bottom - top); if (i % 4) disc(c, x, y, 2 + r() * 3, color); else spark(c, x, y, 8 + r() * 12, color); } }
    function tree(c, x, y, s, leaf, trunk) { box(c, x - 9 * s, y - 60 * s, 18 * s, 66 * s, 6 * s, trunk); disc(c, x, y - 100 * s, 52 * s, leaf); disc(c, x - 38 * s, y - 72 * s, 36 * s, leaf); disc(c, x + 38 * s, y - 72 * s, 36 * s, leaf); }
    function bird(c, x, y, s, color) { c.beginPath(); c.moveTo(x - 30 * s, y); c.quadraticCurveTo(x - 14 * s, y - 22 * s, x, y); c.quadraticCurveTo(x + 14 * s, y - 22 * s, x + 30 * s, y); c.strokeStyle = color; c.lineWidth = 6 * s; c.lineCap = 'round'; c.stroke(); }
    function figure(c, x, y, s, color, skin) { disc(c, x, y - 150 * s, 34 * s, skin); box(c, x - 36 * s, y - 112 * s, 72 * s, 112 * s, 32 * s, color); }
    function heart(c, x, y, s, color) { c.beginPath(); c.moveTo(x, y + 70 * s); c.bezierCurveTo(x - 130 * s, y - 10 * s, x - 70 * s, y - 110 * s, x, y - 45 * s); c.bezierCurveTo(x + 70 * s, y - 110 * s, x + 130 * s, y - 10 * s, x, y + 70 * s); c.closePath(); c.fillStyle = color; c.fill(); }
    function sprout(c, x, y, s, stem, leaf) { line(c, [[x, y], [x, y - 90 * s]], stem, 10 * s); oval(c, x - 30 * s, y - 92 * s, 36 * s, 18 * s, leaf, 0.5); oval(c, x + 30 * s, y - 104 * s, 36 * s, 18 * s, leaf, -0.6); }

    // ---------- los dibujos (cada uno trae su color de letra: `ink`) ----------
    const SCENES = {
        growth: { ink: '#2b1d52', draw(c) {
            sky(c, '#ffe3d1', '#f6d9ff'); glow(c, 850, 760, 260, 'rgba(255,236,170,.9)'); disc(c, 850, 760, 80, '#ffd36b');
            hill(c, 960, 90, '#a9d9a0', 30); hill(c, 1060, 70, '#6fbf86', -30);
            sprout(c, 250, 1045, 0.8, '#2f7d55', '#3f9e66'); sprout(c, 520, 1035, 1.25, '#2f7d55', '#45ad6e'); sprout(c, 800, 1050, 1.8, '#2f7d55', '#57c27c');
            line(c, [[180, 900], [380, 862], [560, 830], [720, 758], [868, 668]], '#6F46C2', 9, [4, 26]); [[180, 900], [380, 862], [560, 830], [720, 758]].forEach((p) => disc(c, p[0], p[1], 14, '#6F46C2')); star(c, 884, 650, 44, '#6F46C2');
        } },
        money: { ink: '#0f3b33', draw(c) {
            sky(c, '#e2fbef', '#c9ecf5'); scatter(c, 18, 7, 720, 900, '#ffffff'); hill(c, 1040, 70, '#9fd8b8', 20); hill(c, 1120, 50, '#6dbf97', -20);
            const coin = (x, y, r) => { disc(c, x, y, r, '#f2b632'); disc(c, x, y, r * 0.72, '#ffd25c'); c.fillStyle = '#a97708'; c.font = `700 ${r}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', x, y + 2); };
            [[175, 1080], [175, 1052], [175, 1024], [285, 1088], [285, 1060]].forEach((p) => oval(c, p[0], p[1], 58, 20, '#f2b632'));
            [[175, 1018], [285, 1054]].forEach((p) => oval(c, p[0], p[1], 46, 14, '#ffd25c'));
            oval(c, 640, 955, 200, 150, '#f59ab5'); disc(c, 805, 915, 82, '#f59ab5'); oval(c, 862, 935, 42, 34, '#ef7fa2'); disc(c, 850, 930, 7, '#8a3553'); disc(c, 877, 930, 7, '#8a3553'); disc(c, 812, 888, 10, '#3a2030');
            poly(c, [[750, 855], [778, 790], [815, 848]], '#ef7fa2'); [[520, 1085], [600, 1095], [700, 1095], [770, 1085]].forEach((p) => box(c, p[0] - 22, p[1] - 20, 44, 62, 16, '#ef7fa2'));
            box(c, 585, 815, 110, 16, 8, '#8a3553'); coin(640, 735, 54); spark(c, 735, 700, 26, '#f2b632'); spark(c, 545, 742, 18, '#f2b632');
        } },
        goal: { ink: '#14325c', draw(c) {
            sky(c, '#d8ecff', '#ffe9d6'); glow(c, 220, 760, 220, 'rgba(255,229,150,.95)'); disc(c, 220, 760, 66, '#ffcf55');
            poly(c, [[60, 1180], [390, 820], [690, 1180]], '#7d8fd1'); poly(c, [[300, 1190], [700, 700], [1080, 1190]], '#4f63b8');
            poly(c, [[626, 790], [700, 700], [772, 793], [735, 778], [705, 806], [670, 775]], '#ffffff'); poly(c, [[338, 877], [390, 820], [442, 882], [405, 868], [385, 892], [362, 866]], '#ffffff');
            line(c, [[700, 700], [700, 590]], '#3b2a1a', 9); poly(c, [[704, 592], [820, 622], [704, 658]], '#e0524d');
            line(c, [[470, 1190], [610, 1080], [540, 1000], [660, 920], [640, 850], [690, 760]], '#ffffff', 10, [2, 28]);
            hill(c, 1140, 40, '#7cc08a', 10); tree(c, 130, 1150, 0.8, '#3f9e66', '#6b4a2f'); tree(c, 955, 1140, 0.9, '#2f8a58', '#6b4a2f'); bird(c, 420, 720, 1, '#14325c'); bird(c, 500, 690, 0.7, '#14325c');
        } },
        together: { ink: '#4a1f3d', draw(c) {
            sky(c, '#ffe7c7', '#ffc7c2'); glow(c, 540, 900, 320, 'rgba(255,240,190,.95)'); disc(c, 540, 930, 150, '#ffd98a');
            hill(c, 1030, 70, '#e79a8f', 30); hill(c, 1120, 40, '#8b5a9e', -10);
            figure(c, 390, 1140, 1.15, '#6F46C2', '#c98a63'); figure(c, 540, 1140, 0.9, '#e0724d', '#f0c3a0'); figure(c, 690, 1140, 1.15, '#2f8a78', '#8d5b3f');
            line(c, [[420, 1052], [512, 1075]], '#c98a63', 14); line(c, [[568, 1075], [660, 1052]], '#8d5b3f', 14); heart(c, 540, 815, 0.55, '#e0524d'); bird(c, 230, 800, 1, '#4a1f3d'); bird(c, 850, 760, 0.8, '#4a1f3d');
            tree(c, 140, 1120, 1, '#6b3f7d', '#4a2c3f'); tree(c, 945, 1130, 1.1, '#6b3f7d', '#4a2c3f');
        } },
        calm: { ink: '#ffffff', draw(c) {
            sky(c, '#141a46', '#3d3d86'); scatter(c, 60, 11, 60, 820, 'rgba(255,255,255,.75)'); glow(c, 830, 760, 230, 'rgba(255,240,200,.45)'); disc(c, 830, 760, 92, '#fdeeb8'); disc(c, 872, 728, 82, '#343a7c');
            hill(c, 990, 120, '#2b2f66', 40); hill(c, 1090, 60, '#1c1f48', -20);
            box(c, 250, 990, 200, 130, 8, '#3a3f7d'); poly(c, [[232, 996], [350, 900], [468, 996]], '#4f4f97'); box(c, 285, 1030, 56, 56, 6, '#ffd36b'); box(c, 372, 1040, 48, 80, 6, '#2b2f66');
            tree(c, 160, 1120, 0.9, '#23275a', '#15173a'); tree(c, 560, 1135, 0.7, '#23275a', '#15173a'); tree(c, 920, 1125, 1.1, '#23275a', '#15173a');
        } },
        learn: { ink: '#3a2414', draw(c) {
            sky(c, '#fff4dc', '#ffe0c2'); glow(c, 540, 900, 380, 'rgba(255,255,255,.95)'); hill(c, 1140, 40, '#d9a97a', 10);
            poly(c, [[190, 900], [540, 970], [540, 1140], [190, 1065]], '#6F46C2'); poly(c, [[890, 900], [540, 970], [540, 1140], [890, 1065]], '#5a36a8');
            c.beginPath(); c.moveTo(540, 955); c.quadraticCurveTo(390, 860, 214, 882); c.lineTo(214, 1040); c.quadraticCurveTo(390, 1025, 540, 1112); c.closePath(); c.fillStyle = '#fffdf6'; c.fill();
            c.beginPath(); c.moveTo(540, 955); c.quadraticCurveTo(690, 860, 866, 882); c.lineTo(866, 1040); c.quadraticCurveTo(690, 1025, 540, 1112); c.closePath(); c.fillStyle = '#fff8ea'; c.fill();
            for (let i = 0; i < 4; i++) { line(c, [[260, 925 + i * 30], [480, 975 + i * 30]], '#c9b79a', 6); line(c, [[600, 975 + i * 30], [820, 925 + i * 30]], '#c9b79a', 6); }
            star(c, 540, 800, 40, '#f2a93b'); star(c, 420, 755, 24, '#e0724d'); star(c, 668, 742, 28, '#2f8a78'); spark(c, 330, 815, 24, '#f2a93b'); spark(c, 760, 812, 28, '#6F46C2'); spark(c, 588, 700, 18, '#f2a93b');
        } },
        heart: { ink: '#5a1b3a', draw(c) {
            sky(c, '#ffe6ee', '#ffd9c9'); scatter(c, 16, 23, 700, 960, '#ffffff'); hill(c, 1080, 80, '#f2b0a4', 20); hill(c, 1150, 40, '#c77b9a', -10);
            heart(c, 560, 840, 1.55, '#e2486a'); heart(c, 560, 840, 1.05, '#f0748c'); line(c, [[470, 930], [525, 1040]], '#8a3553', 5); line(c, [[650, 930], [595, 1040]], '#8a3553', 5); box(c, 512, 1040, 96, 62, 12, '#a5663f');
            heart(c, 230, 930, 0.42, '#f29bb0'); heart(c, 885, 990, 0.34, '#f29bb0'); bird(c, 300, 770, 0.8, '#5a1b3a'); bird(c, 850, 735, 1, '#5a1b3a');
        } },
        path: { ink: '#22314f', draw(c) {
            sky(c, '#cfe7ff', '#fff0cf'); glow(c, 540, 930, 330, 'rgba(255,232,150,.95)'); disc(c, 540, 945, 120, '#ffcf55');
            hill(c, 960, 50, '#b7dc98', 20); hill(c, 1000, 90, '#8cc877', -40);
            poly(c, [[300, 1350], [560, 1180], [505, 1085], [552, 995], [572, 995], [570, 1085], [700, 1180], [780, 1350]], '#f4dfb6');
            [[500, 1215], [575, 1180], [520, 1135], [568, 1100], [535, 1058]].forEach((p, i) => oval(c, p[0], p[1], 16 - i, 24 - i * 2, '#b98a55', i % 2 ? 0.35 : -0.35));
            tree(c, 190, 1085, 1.1, '#3f9e66', '#6b4a2f'); tree(c, 880, 1060, 0.9, '#4cae72', '#6b4a2f'); tree(c, 985, 1140, 1.2, '#3f9e66', '#6b4a2f'); bird(c, 250, 790, 0.9, '#22314f'); bird(c, 330, 755, 0.6, '#22314f');
        } },
        door: { ink: '#2b1d52', draw(c) {
            sky(c, '#eee6ff', '#ffe4d6'); scatter(c, 22, 31, 700, 1000, '#ffffff'); hill(c, 1100, 60, '#b9a3e8', 20); hill(c, 1170, 30, '#8d6fd1', -10);
            glow(c, 540, 930, 340, 'rgba(255,236,160,.95)'); box(c, 402, 735, 276, 420, 22, '#4b2f8f'); box(c, 424, 757, 232, 398, 10, '#ffe9a8');
            poly(c, [[424, 757], [532, 800], [532, 1118], [424, 1155]], '#6F46C2'); disc(c, 508, 962, 11, '#ffd36b');
            poly(c, [[424, 1155], [656, 1155], [800, 1262], [300, 1262]], 'rgba(255,233,168,.75)'); spark(c, 735, 800, 30, '#f2a93b'); spark(c, 340, 860, 22, '#6F46C2'); spark(c, 760, 960, 18, '#6F46C2'); star(c, 600, 690, 26, '#f2a93b');
        } },
    };
    const ORDER = Object.keys(SCENES);
    const RULES = [
        ['money', /\b(dinero|ahorr\w*|gast\w*|peso|pesos|invert\w*|inversi\w*|deuda\w*|finanz\w*|money|sav\w*|spend\w*|budget\w*|invest\w*)/],
        ['together', /\b(equipo|junt\w*|ayud\w*|compart\w*|famili\w*|amig\w*|unid\w*|team\w*|together|help\w*|family|friend\w*)/],
        ['calm', /\b(descans\w*|paz|calma\w*|respir\w*|pausa|noche|tranquil\w*|silencio|rest\b|calm\w*|peace|breath\w*|night)/],
        ['learn', /\b(aprend\w*|leer|lee\b|libro\w*|conocimiento|estudi\w*|ensen\w*|sabid\w*|learn\w*|read\w*|book\w*|study\w*|wisdom)/],
        ['heart', /\b(amor|amar|gracias|gratitud|agradec\w*|corazon|feliz|felicidad|alegr\w*|sonri\w*|love\w*|thank\w*|grat\w*|heart|happ\w*|joy|smile\w*)/],
        ['growth', /\b(mide\w*|medir|mejor\w*|crec\w*|progres\w*|avanz\w*|sembr\w*|cosech\w*|measure\w*|improv\w*|grow\w*|progress\w*)/],
        ['goal', /\b(meta\w*|logr\w*|objetivo\w*|sueno\w*|cima|alcanz\w*|triunf\w*|exito|goal\w*|achiev\w*|dream\w*|success\w*|summit)/],
        ['path', /\b(paso\w*|camino\w*|constan\w*|habito\w*|empie\w*|empez\w*|comien\w*|disciplina|step\w*|path|way\b|start\w*|begin\w*|habit\w*|today|hoy)/],
    ];
    const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const sceneFor = (text) => { const t = plain(text); const hit = RULES.find((r) => r[1].test(t)); return hit ? hit[0] : 'door'; };

    // ---------- la tarjeta ----------
    function wrap(c, text, max) {
        const lines = []; let cur = '';
        String(text).split(/\s+/).filter(Boolean).forEach((word) => {
            const next = cur ? `${cur} ${word}` : word;
            if (cur && c.measureText(next).width > max) { lines.push(cur); cur = word; } else cur = next;
        });
        if (cur) lines.push(cur);
        return lines;
    }
    function paint(canvas, data, key) {
        const c = canvas.getContext('2d'); const scene = SCENES[key] || SCENES.door;
        canvas.width = W; canvas.height = H; c.clearRect(0, 0, W, H);
        scene.draw(c);
        c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = scene.ink;
        // la frase: la letra más grande que quepa (arriba, sin tocar el dibujo)
        let size = 92; let lines = [];
        for (; size > 34; size -= 4) { c.font = `italic 700 ${size}px ${SERIF}`; lines = wrap(c, data.text, 900); if (lines.length * size * 1.22 <= 430 && lines.every((l) => c.measureText(l).width <= 920)) break; }
        const lead = size * 1.22; const top = 190 + (430 - lines.length * lead) / 2;
        c.globalAlpha = 0.35; c.font = `700 200px ${SERIF}`; c.fillText('“', W / 2, 190); c.globalAlpha = 1;
        c.font = `italic 700 ${size}px ${SERIF}`; lines.forEach((l, i) => c.fillText(l, W / 2, top + lead * (i + 0.85)));
        c.font = `600 38px ${SANS}`; c.globalAlpha = 0.85; c.fillText(`— ${data.by}`.slice(0, 60), W / 2, top + lines.length * lead + 62); c.globalAlpha = 1;
        // la marca: la puerta de Umbral y «Umbral · SGN»
        c.font = `800 46px ${SANS}`; const a = c.measureText('Umbral').width; c.font = `600 40px ${SANS}`; const b = c.measureText('  ·  SGN').width;
        const width = 72 + 18 + a + b; const x = (W - width) / 2; const y = 1236;
        box(c, x - 30, y - 12, width + 60, 90, 45, 'rgba(255,255,255,.94)');
        box(c, x, y, 66, 66, 18, '#6F46C2'); box(c, x + 19, y + 13, 28, 41, 5, '#ffffff'); disc(c, x + 39, y + 34, 3.5, '#6F46C2');
        c.textAlign = 'left'; c.fillStyle = '#2b1d52'; c.font = `800 46px ${SANS}`; c.fillText('Umbral', x + 84, y + 49); c.fillStyle = '#6b6486'; c.font = `600 40px ${SANS}`; c.fillText('  ·  SGN', x + 84 + a, y + 48);
    }
    // (directo, sin canvas.toBlob: en algunos teléfonos y pestañas de fondo tarda y el botón se queda esperando)
    function jpeg(canvas) {
        const data = canvas.toDataURL('image/jpeg', 0.92); const bin = atob(data.slice(data.indexOf(',') + 1)); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return { data, blob: new Blob([bytes], { type: 'image/jpeg' }) };
    }

    // ---------- la hoja: se ve primero y se decide ----------
    let box0 = null; let url = '';
    function close() {
        if (!box0) return;
        box0.remove(); box0 = null; if (url) URL.revokeObjectURL(url); url = '';
        document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    // { text, by, lang, onText() } — `onText` manda solo el texto, como antes
    async function open(data) {
        const T = TXT[data.lang === 'en' ? 'en' : 'es'];
        close();
        const canvas = document.createElement('canvas'); let key = sceneFor(data.text); let blob = null; let turn = 0;
        box0 = document.createElement('div'); box0.className = 'mi-qt'; box0.setAttribute('role', 'dialog'); box0.setAttribute('aria-modal', 'true'); box0.setAttribute('aria-label', T.h);
        box0.innerHTML = `<div class="mi-qt-card"><div class="mi-qt-head"><b></b><button type="button" class="mi-qt-x" data-q="close">×</button></div><div class="mi-qt-pic"><span role="status"></span><img alt="" hidden></div>
            <button type="button" class="mi-btn block" data-q="send" disabled></button><div class="mi-qt-row"><button type="button" class="mi-btn ghost small" data-q="other" disabled></button><button type="button" class="mi-btn ghost small" data-q="text"></button></div></div>`;
        const me = box0; const q = (s) => me.querySelector(s);
        q('.mi-qt-head b').textContent = T.h; q('[data-q="close"]').setAttribute('aria-label', T.close); q('[role="status"]').textContent = T.making;
        q('[data-q="other"]').textContent = T.other; q('[data-q="text"]').textContent = T.text; q('img').alt = `${T.alt}: ${data.text} — ${data.by}`;
        const fileOf = () => new File([blob], 'umbral-frase.jpg', { type: 'image/jpeg' });
        const sharable = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [fileOf()] })); } catch { return false; } };
        function make() {
            q('[data-q="send"]').disabled = true; q('[data-q="other"]').disabled = true;
            let out;
            try { paint(canvas, data, key); out = jpeg(canvas); } catch { q('[role="status"]').textContent = T.fail; return; }
            blob = out.blob;
            if (url) URL.revokeObjectURL(url);
            url = URL.createObjectURL(blob); const img = q('img'); img.src = out.data; img.hidden = false; // (la página solo admite imágenes propias o data:, no blob:)
            q('[role="status"]').textContent = ''; q('[role="status"]').style.display = 'none';
            q('[data-q="send"]').textContent = sharable() ? T.send : T.save; q('[data-q="send"]').disabled = false; q('[data-q="other"]').disabled = false;
        }
        box0.addEventListener('click', async (e) => {
            if (e.target === me) { close(); return; }
            const b = e.target.closest('[data-q]'); if (!b || b.disabled) return;
            const what = b.dataset.q;
            if (what === 'close') close();
            else if (what === 'other') { turn += 1; key = ORDER[(ORDER.indexOf(sceneFor(data.text)) + turn) % ORDER.length]; make(); }
            else if (what === 'text') { close(); if (data.onText) await data.onText(); }
            else if (what === 'send' && blob) {
                if (sharable()) { try { await navigator.share({ files: [fileOf()] }); close(); return; } catch (err) { if (err && err.name === 'AbortError') return; /* cualquier otro motivo: se guarda */ } }
                const a = document.createElement('a'); a.href = url; a.download = 'umbral-frase.jpg'; document.body.appendChild(a); a.click(); a.remove();
            }
        });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(box0);
        q('[data-q="close"]').focus();
        setTimeout(() => { if (me === box0) make(); }, 30); // primero se ve la hoja con «Dibujando…»
    }

    window.MiQuote = { open, close, sceneFor, paint, scenes: ORDER };
})();
