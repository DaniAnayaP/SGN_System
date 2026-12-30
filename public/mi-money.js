// Umbral: las cantidades se ven como dinero («$24,000») mientras se escriben.
// Solo cambia lo que se VE: justo antes de que la pantalla lea la casilla se le quita el formato y enseguida se le vuelve a poner.
// Se usa con data-money en la casilla; data-money="bare" cuando el «$» ya está pintado a un lado.
(() => {
    const SEL = 'input[data-money]';
    const is = (el) => !!(el && el.matches && el.matches(SEL));
    function clean(text, pasted) {
        let s = String(text).replace(/[\s$]/g, '');
        if (pasted && /^\d{1,10},\d{1,2}$/.test(s)) s = s.replace(',', '.'); // «12,50» pegado: la coma es de centavos
        const minus = s.startsWith('-') ? '-' : '';
        s = s.replace(/[^\d.]/g, '');
        const dot = s.indexOf('.');
        const dec = dot < 0 ? null : s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
        let int = (dot < 0 ? s : s.slice(0, dot)).replace(/^0+(?=\d)/, '');
        if (!int && dec !== null) int = '0';
        return minus + int + (dec === null ? '' : `.${dec}`);
    }
    function pretty(text, bare) {
        const s = clean(text);
        if (!s || s === '-') return s;
        const minus = s.startsWith('-') ? '-' : '';
        const [int, dec] = s.slice(minus.length).split('.');
        return `${minus}${bare ? '' : '$'}${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${dec === undefined ? '' : `.${dec}`}`;
    }
    // el cursor se cuenta en dígitos y punto, para que no brinque cuando se ponen o quitan las comas
    const marks = (text) => String(text).replace(/[^\d.-]/g, '').length;
    function place(text, n) {
        if (!n) return text.startsWith('$') ? 1 : 0;
        let seen = 0;
        for (let i = 0; i < text.length; i += 1) { if (/[\d.-]/.test(text[i])) { seen += 1; if (seen === n) return i + 1; } }
        return text.length;
    }
    function paint(el, n, done) {
        let text = pretty(el.value, el.dataset.money === 'bare');
        if (done) text = text.replace(/\.$/, '').replace(/(\.\d)$/, '$10'); // al terminar: «24,000.5» → «24,000.50»
        if (el.value !== text) el.value = text;
        if (el.parentElement && el.parentElement.classList.contains('fin-amount')) el.style.width = `${Math.max(1, Math.min(13, text.length))}ch`;
        if (typeof n === 'number' && document.activeElement === el) { const at = place(text, n); el.setSelectionRange(at, at); }
    }
    const carets = new WeakMap();
    function before(e) {
        const el = e.target; if (!is(el)) return;
        let raw = el.value;
        const at = document.activeElement === el ? el.selectionStart : null;
        if (e.data === ',' && at) raw = `${raw.slice(0, at - 1)}.${raw.slice(at)}`; // teclado con coma decimal: la que se acaba de teclear es el punto
        carets.set(el, at === null ? null : marks(raw.slice(0, at)));
        el.value = clean(raw, /^insertFrom/.test(e.inputType || ''));
    }
    function after(e) {
        const el = e.target; if (is(el) && el.isConnected) paint(el, carets.get(el), e.type === 'change');
    }
    ['input', 'change'].forEach((type) => { window.addEventListener(type, before, true); window.addEventListener(type, after, false); });
    // lo que ya viene lleno cuando se pinta la pantalla
    const all = (node) => { if (node.nodeType !== 1) return; if (is(node)) paint(node); else node.querySelectorAll(SEL).forEach((el) => paint(el)); };
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(all))).observe(document.documentElement, { childList: true, subtree: true });
    all(document.documentElement);
})();
