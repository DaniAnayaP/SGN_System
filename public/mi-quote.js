// «La frase como imagen» de Umbral (Daniel, 2026-12-28: «que tenga algo que identifique a UMBRAL-SGN, y no solo la frase sino una imagen que haga juego»). Los dibujos son propios y se pintan
// en el mismo teléfono (canvas): sin servicios de fuera ni costo. Se ve primero y la persona decide: compartir la imagen, cambiar de versión o mandar solo el texto. No lleva nada de la persona.
// La MISMA frase en varios estilos (Daniel, 2026-12-28: «una elegante, otra cómica, otra con el autor, otra risa pero serio»): Ilustrada · Elegante · Cómica · Del autor · Seria (o casi). Se recuerda el último elegido.
// Todos los personajes son propios; del autor va su nombre y sus iniciales, nunca su cara.
(function () {
    const TXT = {
        es: { h: 'Tu frase', send: 'Compartir imagen', save: 'Guardar imagen', other: 'Otra versión', text: 'Solo el texto', close: 'Cerrar', making: 'Dibujando…', alt: 'Imagen de la frase', fail: 'No se pudo armar la imagen.', styles: 'Estilo',
            st: { art: 'Ilustrada', elegant: 'Elegante', comic: 'Cómica', author: 'Del autor', serious: 'Seria (o casi)' },
            by: 'Una frase de', memo: 'COMUNICADO MUY SERIO', subject: 'Asunto', regards: 'Atentamente', foot: '* Aprobado por el Comité de Cosas Muy Serias. El comité es un gato.', stamps: ['APROBADO', 'EN SERIO', 'URGENTE'], bursts: ['¡ESO!', '¡ÁNIMO!', '¡VA!'], general: 'General' },
        en: { h: 'Your quote', send: 'Share image', save: 'Save image', other: 'Another version', text: 'Text only', close: 'Close', making: 'Drawing…', alt: 'Quote image', fail: 'The image could not be made.', styles: 'Style',
            st: { art: 'Illustrated', elegant: 'Elegant', comic: 'Comic', author: 'Author', serious: 'Serious-ish' },
            by: 'A quote by', memo: 'VERY SERIOUS MEMO', subject: 'Subject', regards: 'Sincerely', foot: '* Approved by the Committee of Very Serious Matters. The committee is a cat.', stamps: ['APPROVED', 'SERIOUSLY', 'URGENT'], bursts: ['YES!', 'GO!', 'YAY!'], general: 'General' },
    };
    const W = 1080; const H = 1350;
    const SERIF = 'Georgia, "Times New Roman", serif';
    const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const FUN = '"Chalkboard SE", "Comic Sans MS", "Comic Neue", -apple-system, "Segoe UI", sans-serif';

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
    // la categoría de la frase manda el dibujo; si no la trae, se adivina por sus palabras
    const BY_THEME = { finance: 'money', family: 'together', coexistence: 'together', society: 'together', friendship: 'together', love: 'heart', leadership: 'goal', courage: 'goal', homeland: 'goal', work: 'growth', nature: 'growth',
        life: 'path', time: 'path', hope: 'door', faith: 'door', humor: 'door', wisdom: 'learn', learning: 'learn', poetry: 'learn', wellbeing: 'calm', peace: 'calm' };
    const sceneFor = (text, theme) => { if (BY_THEME[theme]) return BY_THEME[theme]; const t = plain(text); const hit = RULES.find((r) => r[1].test(t)); return hit ? hit[0] : 'door'; };

    // ---------- piezas comunes de las tarjetas ----------
    function wrap(c, text, max) {
        const lines = []; let cur = '';
        String(text).split(/\s+/).filter(Boolean).forEach((word) => {
            const next = cur ? `${cur} ${word}` : word;
            if (cur && c.measureText(next).width > max) { lines.push(cur); cur = word; } else cur = next;
        });
        if (cur) lines.push(cur);
        return lines;
    }
    // la letra más grande que quepa en el hueco
    function fit(c, text, fontOf, maxW, maxH, start, min, k) {
        let size = start; let lines = [];
        for (;;) {
            c.font = fontOf(size); lines = wrap(c, text, maxW - 20);
            if (size <= min || (lines.length * size * k <= maxH && lines.every((l) => c.measureText(l).width <= maxW))) break;
            size -= 3;
        }
        return { size, lines, lead: size * k, height: lines.length * size * k };
    }
    function block(c, text, fontOf, x, y, maxW, maxH, start, min, k) { // centrado en el hueco que empieza en y
        const f = fit(c, text, fontOf, maxW, maxH, start, min, k); const top = y + Math.max(0, (maxH - f.height) / 2);
        c.font = fontOf(f.size); f.lines.forEach((l, i) => c.fillText(l, x, top + f.lead * (i + 0.8), maxW));
        return top + f.height;
    }
    function chip(c, text, x, y, bg, fg, turn) { // la categoría, en una pastilla
        if (!text) return;
        c.save(); c.translate(x, y); c.rotate(turn || 0);
        c.font = `800 30px ${SANS}`; const label = String(text).toUpperCase(); const w = c.measureText(label).width + 56;
        box(c, -w / 2, -28, w, 56, 28, bg); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 2); c.restore();
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    }
    function brand(c) { // la puerta de Umbral y «Umbral · SGN»
        c.save(); c.textBaseline = 'alphabetic';
        c.font = `800 46px ${SANS}`; const a = c.measureText('Umbral').width; c.font = `600 40px ${SANS}`; const b = c.measureText('  ·  SGN').width;
        const width = 72 + 18 + a + b; const x = (W - width) / 2; const y = 1236;
        box(c, x - 30, y - 12, width + 60, 90, 45, 'rgba(255,255,255,.95)');
        box(c, x, y, 66, 66, 18, '#6F46C2'); box(c, x + 19, y + 13, 28, 41, 5, '#ffffff'); disc(c, x + 39, y + 34, 3.5, '#6F46C2');
        c.textAlign = 'left'; c.fillStyle = '#2b1d52'; c.font = `800 46px ${SANS}`; c.fillText('Umbral', x + 84, y + 49); c.fillStyle = '#6b6486'; c.font = `600 40px ${SANS}`; c.fillText('  ·  SGN', x + 84 + a, y + 48);
        c.restore();
    }
    const ring = (c, x, y, r, width, color) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = width; c.strokeStyle = color; c.stroke(); };
    function frame(c, x, y, w, h, width, color) { c.lineWidth = width; c.strokeStyle = color; c.strokeRect(x, y, w, h); }
    function outline(c, x, y, w, h, r, fill, width, color) { box(c, x, y, w, h, r, fill); c.lineWidth = width; c.strokeStyle = color; c.lineJoin = 'round'; c.stroke(); }

    // ---------- los estilos ----------
    // Cada uno: cuántas versiones tiene y cómo se pinta ( c, datos, textos, versión )
    const STYLES = {
        art: {
            n: ORDER.length,
            draw(c, d, T, v) {
                const scene = SCENES[ORDER[(ORDER.indexOf(sceneFor(d.text, d.theme)) + v) % ORDER.length]];
                scene.draw(c); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = scene.ink;
                if (d.themeName) chip(c, d.themeName, W / 2, 96, 'rgba(255,255,255,.92)', '#2b1d52');
                else { c.globalAlpha = 0.35; c.font = `700 200px ${SERIF}`; c.fillText('“', W / 2, 190); c.globalAlpha = 1; }
                c.fillStyle = scene.ink;
                const end = block(c, d.text, (z) => `italic 700 ${z}px ${SERIF}`, W / 2, 180, 920, 430, 92, 34, 1.22);
                c.font = `600 38px ${SANS}`; c.globalAlpha = 0.85; c.fillText(`— ${d.by}`, W / 2, end + 62, 900); c.globalAlpha = 1;
            },
        },
        elegant: {
            n: 4,
            draw(c, d, T, v) {
                const p = [['#0f1426', '#1c2140', '#f6eedb', '#d9b56c'], ['#fbf6ec', '#efe4cf', '#1f1b16', '#8c6a28'], ['#2a1240', '#46216b', '#f4effc', '#d3c3f0'], ['#0c2b27', '#16473f', '#eef6ee', '#c9b178']][v];
                const [a, b, ink, gold] = p;
                sky(c, a, b); frame(c, 46, 46, W - 92, H - 92, 4, gold); frame(c, 68, 68, W - 136, H - 136, 1.5, gold);
                [[68, 68], [W - 68, 68], [68, H - 68], [W - 68, H - 68]].forEach(([x, y]) => poly(c, [[x, y - 20], [x + 20, y], [x, y + 20], [x - 20, y]], gold));
                const ornament = (y) => { line(c, [[W / 2 - 200, y], [W / 2 - 44, y]], gold, 3); line(c, [[W / 2 + 44, y], [W / 2 + 200, y]], gold, 3); poly(c, [[W / 2, y - 16], [W / 2 + 16, y], [W / 2, y + 16], [W / 2 - 16, y]], gold); };
                c.textAlign = 'center'; c.textBaseline = 'alphabetic';
                if (d.themeName) { c.fillStyle = gold; c.font = `700 32px ${SERIF}`; c.fillText(d.themeName.toUpperCase().split('').join('\u2009'), W / 2, 176, 860); }
                ornament(236);
                c.fillStyle = ink; block(c, d.text, (z) => `italic 400 ${z}px ${SERIF}`, W / 2, 300, 860, 640, 96, 34, 1.32);
                ornament(1000);
                c.fillStyle = gold; c.font = `700 38px ${SERIF}`; c.fillText(String(d.by).toUpperCase(), W / 2, 1086, 860);
            },
        },
        comic: {
            n: 3,
            draw(c, d, T, v) {
                const p = [{ bg: '#ffd23f', ray: '#ffc21f', dot: '#f29f05', hero: '#6F46C2', burst: '#ff5a5f' }, { bg: '#6fd9ec', ray: '#52cce2', dot: '#1f9fbb', hero: '#ff6b6b', burst: '#ffe14d' }, { bg: '#ff9dbb', ray: '#ff86aa', dot: '#e84f7e', hero: '#22a562', burst: '#ffe14d' }][v];
                const INK = '#151018';
                c.fillStyle = p.bg; c.fillRect(0, 0, W, H);
                for (let i = 0; i < 24; i += 2) { const a0 = i * Math.PI / 12; const a1 = a0 + Math.PI / 12; poly(c, [[540, 940], [540 + Math.cos(a0) * 1600, 940 + Math.sin(a0) * 1600], [540 + Math.cos(a1) * 1600, 940 + Math.sin(a1) * 1600]], p.ray); }
                for (let row = 0; row < 9; row++) for (let col = 0; col < 9 - row; col++) { disc(c, 26 + col * 44, H - 26 - row * 44, 14 - (row + col) * 1.4, p.dot); disc(c, W - 26 - col * 44, H - 26 - row * 44, 14 - (row + col) * 1.4, p.dot); }
                outline(c, 66, 84, 948, 660, 96, '#ffffff', 14, INK);
                poly(c, [[360, 738], [520, 738], [392, 842]], '#ffffff'); line(c, [[360, 742], [392, 842], [520, 742]], INK, 14); line(c, [[372, 740], [508, 740]], '#ffffff', 16);
                c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = INK;
                block(c, d.text, (z) => `700 ${z}px ${FUN}`, W / 2, 132, 840, 500, 92, 32, 1.24);
                c.font = `700 36px ${FUN}`; c.textAlign = 'right'; c.fillStyle = '#5b5564'; c.fillText(`— ${d.by}`, 940, 700, 760); c.textAlign = 'center';
                chip(c, d.themeName, W / 2, 84, INK, '#ffffff', -0.03);
                // la puertita (personaje propio de Umbral)
                const x = 340;
                line(c, [[x - 50, 1130], [x - 62, 1188]], INK, 20); line(c, [[x + 50, 1130], [x + 62, 1188]], INK, 20); oval(c, x - 80, 1196, 44, 20, INK); oval(c, x + 80, 1196, 44, 20, INK);
                line(c, [[x - 122, 1010], [x - 190, 1052], [x - 196, 1004]], INK, 20); disc(c, x - 196, 996, 24, '#ffffff'); ring(c, x - 196, 996, 24, 8, INK);
                line(c, [[x + 122, 1000], [x + 196, 948], [x + 206, 888]], INK, 20); disc(c, x + 208, 872, 30, '#ffffff'); ring(c, x + 208, 872, 30, 8, INK); line(c, [[x + 208, 848], [x + 212, 812]], INK, 22); line(c, [[x + 208, 848], [x + 212, 812]], '#ffffff', 8);
                outline(c, x - 125, 850, 250, 290, 58, p.hero, 14, INK); outline(c, x - 96, 878, 192, 234, 34, 'rgba(255,255,255,.16)', 5, 'rgba(0,0,0,.28)'); disc(c, x + 72, 1040, 14, '#ffd36b'); ring(c, x + 72, 1040, 14, 6, INK);
                const eye = (ex) => { disc(c, ex, 940, 36, '#ffffff'); ring(c, ex, 940, 36, 9, INK); disc(c, ex + 7, 945, 15, INK); disc(c, ex + 12, 938, 5, '#ffffff'); };
                eye(x - 46);
                if (v === 1) { c.beginPath(); c.arc(x + 46, 948, 30, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); } else eye(x + 46);
                if (v === 2) { oval(c, x, 1036, 26, 32, INK); oval(c, x, 1048, 17, 14, '#ff6b81'); } else { c.beginPath(); c.arc(x, 1006, 56, 0.08 * Math.PI, 0.92 * Math.PI); c.closePath(); c.fillStyle = INK; c.fill(); oval(c, x, 1048, 30, 12, '#ff6b81'); }
                // el globo de «¡ESO!»
                c.save(); c.translate(800, 965); c.rotate(-0.12);
                const pts = []; for (let i = 0; i < 28; i++) { const a2 = i * Math.PI / 14; const k = i % 2 ? 122 : 176; pts.push([Math.cos(a2) * k * 1.1, Math.sin(a2) * k * 0.86]); }
                poly(c, pts, p.burst); line(c, [...pts, pts[0]], INK, 10);
                c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 66px ${FUN}`; c.lineWidth = 12; c.strokeStyle = INK; c.lineJoin = 'round'; c.strokeText(T.bursts[v], 0, 4, 250); c.fillStyle = '#ffffff'; c.fillText(T.bursts[v], 0, 4, 250); c.restore();
            },
        },
        author: {
            n: 3,
            draw(c, d, T, v) {
                const p = [{ bg: '#1f6e77', deep: '#175860', card: '#fdfbf6', ink: '#132a2e' }, { bg: '#a94a2b', deep: '#8d3a1f', card: '#fdf8f2', ink: '#2e1a12' }, { bg: '#3a3784', deep: '#2b2969', card: '#f9f8ff', ink: '#1b1940' }][v];
                c.fillStyle = p.bg; c.fillRect(0, 0, W, H); disc(c, 1000, 80, 330, p.deep); disc(c, 40, 1300, 300, p.deep);
                c.textAlign = 'center';
                const words = String(d.by).trim().split(/\s+/).filter(Boolean);
                const mono = words.length === 1 && words[0].length <= 4 && words[0] === words[0].toUpperCase() ? words[0] : words.slice(0, 2).map((w) => Array.from(w)[0]).join('').toUpperCase();
                disc(c, W / 2, 218, 134, p.card); ring(c, W / 2, 218, 154, 4, p.card);
                c.fillStyle = p.bg; c.textBaseline = 'middle'; c.font = `700 ${mono.length > 2 ? 86 : 122}px ${SERIF}`; c.fillText(mono, W / 2, 228, 220); c.textBaseline = 'alphabetic';
                c.fillStyle = 'rgba(255,255,255,.8)'; c.font = `600 34px ${SANS}`; c.fillText(T.by.toUpperCase(), W / 2, 438);
                c.fillStyle = '#ffffff'; block(c, String(d.by), (z) => `700 ${z}px ${SERIF}`, W / 2, 458, 920, 130, 84, 36, 1.12);
                box(c, 70, 630, 940, 550, 46, p.card);
                chip(c, d.themeName, W / 2, 630, '#ffd36b', '#3a2a06');
                c.fillStyle = p.ink; const end = block(c, d.text, (z) => `italic 500 ${z}px ${SERIF}`, W / 2, 690, 820, d.work ? 390 : 440, 72, 30, 1.3);
                if (d.work) { c.fillStyle = p.bg; c.font = `600 32px ${SANS}`; c.fillText(d.work, W / 2, Math.min(end + 58, 1145), 820); }
            },
        },
        serious: {
            n: 3,
            draw(c, d, T, v) {
                const fur = [['#9a9ca8', '#7d7f8c'], ['#eb9a4f', '#cc7a2f'], ['#4a4852', '#34323b']][v]; const INK = '#1d1b26';
                c.fillStyle = '#f7f2e4'; c.fillRect(0, 0, W, H);
                for (let y = 250; y < 1120; y += 62) line(c, [[60, y], [W - 60, y]], '#e6dec8', 2);
                c.fillStyle = '#232941'; c.fillRect(0, 0, W, 152);
                c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.font = `900 50px ${SANS}`; c.fillText(T.memo, W / 2, 80, 980); c.textBaseline = 'alphabetic';
                c.textAlign = 'left'; c.fillStyle = '#5a5568'; c.font = `700 36px ${SANS}`; c.fillText(`${T.subject}: ${d.themeName || T.general}`, 90, 228, 900);
                c.textAlign = 'center'; c.fillStyle = INK; block(c, d.text, (z) => `700 ${z}px ${SERIF}`, W / 2, 268, 900, 400, 80, 30, 1.24);
                c.textAlign = 'right'; c.fillStyle = '#5a5568'; c.font = `italic 500 36px ${SERIF}`; c.fillText(`${T.regards}, ${d.by}`, 990, 728, 800);
                // el gato, muy serio
                oval(c, 450, 1130, 178, 168, fur[0]);
                poly(c, [[398, 1012], [502, 1012], [450, 1130]], '#ffffff'); poly(c, [[438, 1018], [462, 1018], [478, 1096], [450, 1128], [422, 1096]], '#c8323c'); poly(c, [[436, 1006], [464, 1006], [460, 1030], [440, 1030]], '#a8242e');
                poly(c, [[330, 880], [338, 748], [432, 808]], fur[0]); poly(c, [[570, 880], [562, 748], [468, 808]], fur[0]); poly(c, [[352, 850], [356, 784], [406, 816]], '#f2a9b4'); poly(c, [[548, 850], [544, 784], [494, 816]], '#f2a9b4');
                disc(c, 450, 900, 128, fur[0]); oval(c, 450, 948, 66, 46, '#f4efe6');
                line(c, [[450, 784], [450, 818]], fur[1], 12); line(c, [[418, 792], [424, 820]], fur[1], 10); line(c, [[482, 792], [476, 820]], fur[1], 10);
                const lens = (x) => { disc(c, x, 888, 40, 'rgba(255,255,255,.92)'); ring(c, x, 888, 40, 9, INK); oval(c, x, 892, 9, 15, INK); line(c, [[x - 26, 878], [x + 26, 878]], fur[1], 10); };
                lens(402); lens(498); line(c, [[442, 886], [458, 886]], INK, 8);
                line(c, [[366, 830], [430, 842]], INK, 9); line(c, [[534, 830], [470, 842]], INK, 9);
                poly(c, [[436, 930], [464, 930], [450, 946]], '#e2717f'); line(c, [[450, 946], [450, 960]], INK, 5); line(c, [[424, 968], [476, 968]], INK, 6);
                [[-1, 944], [-1, 964], [1, 944], [1, 964]].forEach(([side, y]) => line(c, [[450 + side * 40, y], [450 + side * 150, y - 14 + (y - 944)]], '#6d6a78', 3));
                c.fillStyle = '#7a4f33'; c.fillRect(150, 1126, 660, 34); c.fillStyle = '#5e3b25'; c.fillRect(150, 1160, 660, 12); c.fillStyle = '#f7f2e4'; c.fillRect(150, 1172, 660, H - 1172); // el cuerpo queda detrás del escritorio
                oval(c, 340, 1126, 52, 30, fur[0]); oval(c, 560, 1126, 52, 30, fur[0]);
                // el sello
                c.save(); c.translate(820, 920); c.rotate(-0.2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 54px ${SANS}`;
                const w = Math.min(c.measureText(T.stamps[v]).width + 50, 340); c.lineWidth = 8; c.strokeStyle = '#c8323c'; c.strokeRect(-w / 2, -54, w, 108); c.lineWidth = 3; c.strokeRect(-w / 2 + 12, -42, w - 24, 84);
                c.fillStyle = '#c8323c'; c.fillText(T.stamps[v], 0, 4, w - 40); c.restore();
                c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#5a5568'; c.font = `500 28px ${SANS}`; c.fillText(T.foot, W / 2, 1204, 1000);
            },
        },
    };
    const STYLE_KEYS = Object.keys(STYLES);
    // data: { text, by, theme, themeName, work, lang }
    function paint(canvas, data, style, version) {
        const c = canvas.getContext('2d'); const st = STYLES[style] || STYLES.art; const T = TXT[data.lang === 'en' ? 'en' : 'es'];
        canvas.width = W; canvas.height = H; c.clearRect(0, 0, W, H);
        c.save(); st.draw(c, data, T, ((version || 0) % st.n + st.n) % st.n); c.restore();
        brand(c);
    }
    // (directo, sin canvas.toBlob: en algunos teléfonos y pestañas de fondo tarda y el botón se queda esperando)
    function jpeg(canvas) {
        const data = canvas.toDataURL('image/jpeg', 0.92); const bin = atob(data.slice(data.indexOf(',') + 1)); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return { data, blob: new Blob([bytes], { type: 'image/jpeg' }) };
    }

    // ---------- la hoja: se ve primero y se decide ----------
    let box0 = null; let url = ''; const STYLE_KEY = 'mi.qtStyle';
    function close() {
        if (!box0) return;
        box0.remove(); box0 = null; if (url) URL.revokeObjectURL(url); url = '';
        document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    // { text, by, theme, themeName, work, lang, onText() } — `onText` manda solo el texto, como antes
    async function open(data) {
        const T = TXT[data.lang === 'en' ? 'en' : 'es'];
        close();
        const canvas = document.createElement('canvas'); let blob = null; let turn = 0;
        let style = 'art'; try { const saved = localStorage.getItem(STYLE_KEY); if (STYLE_KEYS.includes(saved)) style = saved; } catch { /* sin memoria: la ilustrada */ }
        box0 = document.createElement('div'); box0.className = 'mi-qt'; box0.setAttribute('role', 'dialog'); box0.setAttribute('aria-modal', 'true'); box0.setAttribute('aria-label', T.h);
        box0.innerHTML = `<div class="mi-qt-card"><div class="mi-qt-head"><b></b><button type="button" class="mi-qt-x" data-q="close">×</button></div><div class="mi-qt-styles" role="group"></div><div class="mi-qt-pic"><span role="status"></span><img alt="" hidden></div>
            <button type="button" class="mi-btn block" data-q="send" disabled></button><div class="mi-qt-row"><button type="button" class="mi-btn ghost small" data-q="other" disabled></button><button type="button" class="mi-btn ghost small" data-q="text"></button></div></div>`;
        const me = box0; const q = (s) => me.querySelector(s);
        const styles = q('.mi-qt-styles'); styles.setAttribute('aria-label', T.styles);
        STYLE_KEYS.forEach((k) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.q = 'style'; b.dataset.s = k; b.textContent = T.st[k]; b.setAttribute('aria-pressed', k === style ? 'true' : 'false'); styles.appendChild(b); });
        q('.mi-qt-head b').textContent = T.h; q('[data-q="close"]').setAttribute('aria-label', T.close); q('[role="status"]').textContent = T.making;
        q('[data-q="other"]').textContent = T.other; q('[data-q="text"]').textContent = T.text; q('img').alt = `${T.alt}: ${data.text} — ${data.by}`;
        const fileOf = () => new File([blob], 'umbral-frase.jpg', { type: 'image/jpeg' });
        const sharable = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [fileOf()] })); } catch { return false; } };
        function make() {
            q('[data-q="send"]').disabled = true; q('[data-q="other"]').disabled = true;
            let out;
            try { paint(canvas, data, style, turn); out = jpeg(canvas); } catch { q('[role="status"]').textContent = T.fail; return; }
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
            else if (what === 'other') { turn += 1; make(); }
            else if (what === 'style') {
                style = b.dataset.s; turn = 0; try { localStorage.setItem(STYLE_KEY, style); } catch { /* sin memoria */ }
                me.querySelectorAll('[data-q="style"]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.s === style ? 'true' : 'false')); make();
            }
            else if (what === 'text') { close(); if (data.onText) await data.onText(); }
            else if (what === 'send' && blob) {
                if (sharable()) { try { await navigator.share({ files: [fileOf()] }); close(); return; } catch (err) { if (err && err.name === 'AbortError') return; /* cualquier otro motivo: se guarda */ } }
                const a = document.createElement('a'); a.href = url; a.download = 'umbral-frase.jpg'; document.body.appendChild(a); a.click(); a.remove();
            }
        });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(box0);
        q('[data-q="close"]').focus();
        const on = styles.querySelector('[aria-pressed="true"]'); if (on && on.offsetLeft + on.offsetWidth > styles.clientWidth) styles.scrollLeft = on.offsetLeft - 8;
        setTimeout(() => { if (me === box0) make(); }, 30); // primero se ve la hoja con «Dibujando…»
    }

    window.MiQuote = { open, close, sceneFor, paint, scenes: ORDER, styles: STYLE_KEYS };
})();
