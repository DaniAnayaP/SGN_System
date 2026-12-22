// ---------------------------------------------------------------------------
// Páginas públicas del Aviso de privacidad (Privacidad.html) y de los Términos y condiciones (Terminos.html): sin sesión y sin menú, las abre cualquiera (el pie del Login y
// «Seguridad de mi cuenta» llevan aquí). El texto lo publica SGN en «Textos legales» y llega YA CONVERTIDO a HTML seguro por el servidor (legalDocs.js escapa todo lo que no sea
// su formato mínimo), de GET /api/public/legal/<tipo>. Sin texto publicado: «Este documento está en preparación». La página se ve en español o en inglés; el TEXTO legal es el español.
// Pieza 4 (INERTE): cuando SGN publique una traducción al inglés (que traduzca la versión vigente del español) y la página esté en inglés, se enseña esa traducción (GET …/<tipo>?lang=en);
// mientras no haya una, en inglés se sigue enseñando el español con el aviso «solo en español», igual que antes.
// ---------------------------------------------------------------------------
(function () {
    const kind = document.body.dataset.kind === 'terms' ? 'terms' : 'privacy';
    const LANGS = ['es', 'en'];
    const TEXT = {
        es: {
            titleKind: { privacy: 'Aviso de privacidad', terms: 'Términos y condiciones' },
            loading: 'Cargando…', preparing: 'Este documento está en preparación.', failed: 'No se pudo cargar el documento. Inténtalo de nuevo en unos minutos.',
            toc: 'Contenido', print: 'Imprimir', back: 'Volver al inicio de sesión', otherKind: { privacy: 'Términos y condiciones', terms: 'Aviso de privacidad' },
            meta: 'Versión {version} · Última actualización: {date}', spanishOnly: '', translation: '',
            langButton: 'EN', langLabel: 'English',
        },
        en: {
            titleKind: { privacy: 'Privacy notice', terms: 'Terms and conditions' },
            loading: 'Loading…', preparing: 'This document is being prepared.', failed: 'The document could not be loaded. Please try again in a few minutes.',
            toc: 'Contents', print: 'Print', back: 'Back to login', otherKind: { privacy: 'Terms and conditions', terms: 'Privacy notice' },
            meta: 'Version {version} · Last updated: {date}', spanishOnly: 'The legal text is currently available in Spanish only.', translation: 'English translation of the Spanish text.',
            langButton: 'ES', langLabel: 'Español',
        },
    };
    const $ = (id) => document.getElementById(id);
    let lang = (() => {
        try { const stored = localStorage.getItem('lang'); if (LANGS.includes(stored)) return stored; } catch { /* sin almacenamiento: se usa el idioma del navegador */ }
        return String(navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
    })();
    // Lo que se pidió al servidor por idioma: undefined = todavía no se pide; { status: 'ready' | 'none' | 'failed', doc }.
    const res = { es: undefined, en: undefined };
    let mounted = null; // el documento cuyo cuerpo ya está dibujado

    function formatDate(iso) {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'es-MX', { year: 'numeric', month: 'long', day: 'numeric' }); // se guarda en UTC y se ve en la hora de quien lo abre
    }
    // Qué se enseña: el español siempre se pide primero; con la página en inglés se enseña la traducción si existe, y si no el español con su aviso.
    function view() {
        const es = res.es;
        const en = res.en;
        if (!es || (lang === 'en' && !en)) return { st: 'loading' };
        if (lang === 'en' && en.status === 'ready') return { st: 'ready', doc: en.doc, docLang: 'en' };
        if (es.status === 'ready') return { st: 'ready', doc: es.doc, docLang: 'es', fallback: lang === 'en' };
        return { st: es.status };
    }
    function render() {
        const text = TEXT[lang];
        document.documentElement.lang = lang;
        $('lp-lang').textContent = text.langButton;
        $('lp-lang').setAttribute('aria-label', text.langLabel);
        $('lp-print').textContent = text.print;
        $('lp-back').textContent = text.back;
        $('lp-toc-title').textContent = text.toc;
        const other = $('lp-other');
        other.textContent = text.otherKind[kind];
        const stateEl = $('lp-state');
        const article = $('lp-doc');
        const now = view();
        if (now.st !== 'ready') {
            article.hidden = true;
            $('lp-print').hidden = true;
            stateEl.hidden = false;
            stateEl.textContent = now.st === 'none' ? text.preparing : now.st === 'failed' ? text.failed : text.loading;
            document.title = `${text.titleKind[kind]} · SGN`;
            return;
        }
        const doc = now.doc;
        if (mounted !== doc) { mountBody(doc); mounted = doc; }
        article.lang = now.docLang; // el texto puede ir en un idioma distinto al de la página (el español dentro de la página en inglés)
        stateEl.hidden = true;
        article.hidden = false;
        $('lp-print').hidden = false;
        $('lp-title').textContent = doc.title;
        $('lp-meta').textContent = text.meta.replace('{version}', String(doc.version)).replace('{date}', formatDate(doc.publishedAt));
        const noteText = now.docLang === 'en' ? text.translation : (now.fallback ? text.spanishOnly : '');
        const note = $('lp-note');
        note.hidden = !noteText;
        note.textContent = noteText;
        document.title = `${doc.title} · SGN`;
    }
    // El cuerpo y el índice se arman cuando cambia el documento que se enseña (no dependen del idioma de la página).
    function mountBody(doc) {
        $('lp-body').innerHTML = doc.html; // ya viene escapado y convertido por el servidor (legalDocs.renderBody)
        const list = $('lp-toc-list');
        list.textContent = '';
        const heads = (doc.headings || []).filter((h) => h.level <= 2);
        heads.forEach((head) => {
            const item = document.createElement('li');
            item.className = head.level === 2 ? 'lp-toc-sub' : '';
            const link = document.createElement('a');
            link.href = `#${head.id}`;
            link.textContent = head.text;
            item.appendChild(link);
            list.appendChild(item);
        });
        $('lp-toc').hidden = heads.length < 2;
    }
    async function loadLang(which) {
        if (res[which] !== undefined) return;
        res[which] = null; // ya se pidió (evita pedirlo dos veces); abajo se llena
        try {
            const url = which === 'en' ? `/api/public/legal/${kind}?lang=en` : `/api/public/legal/${kind}`;
            const reply = await fetch(url, { credentials: 'omit', headers: { Accept: 'application/json' } });
            if (reply.status === 404) res[which] = { status: 'none' };
            else if (!reply.ok) throw new Error(String(reply.status));
            else res[which] = { status: 'ready', doc: await reply.json() };
        } catch {
            res[which] = { status: 'failed' };
        }
        render();
    }
    $('lp-lang').addEventListener('click', () => {
        lang = lang === 'es' ? 'en' : 'es';
        try { localStorage.setItem('lang', lang); } catch { /* sin almacenamiento: solo vale en esta página */ }
        if (lang === 'en') loadLang('en');
        render();
    });
    $('lp-print').addEventListener('click', () => window.print());
    // El enlace al otro documento solo sale si también está publicado.
    fetch('/api/public/legal', { credentials: 'omit', headers: { Accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : null))
        .then((status) => { if (status && status[kind === 'privacy' ? 'terms' : 'privacy']) $('lp-other').hidden = false; })
        .catch(() => {});
    render();
    loadLang('es');
    if (lang === 'en') loadLang('en');
})();
