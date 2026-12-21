// Página pública del certificado de capacitación (lo que abre el QR). Sin sesión: pide SOLO por el token y pinta texto con textContent (nada de HTML que venga del servidor). Sin firmas: nunca llegan aquí.
(function () {
    'use strict';
    var en = String(navigator.language || '').toLowerCase().indexOf('en') === 0;
    var X = en
        ? { valid: 'Valid certificate', folio: 'Folio', person: 'Awarded to', sec: 'Section and plan', grade: 'Grade', nograde: 'No grade', date: 'Date', signed: 'Signed by', issued: 'Issued by', issuer: 'Umbral · Training', secN: 'Section ', of: ' out of 100', none: 'We could not find this certificate', hint: 'Check that you scanned the whole QR code. If the problem continues, ask the person who gave it to you.', legal: 'Statement with no official value. [TO BE CONFIRMED with the lawyer]', title: 'Training certificate', loc: 'en-US' }
        : { valid: 'Certificado válido', folio: 'Folio', person: 'Se otorga a', sec: 'Sección y plan', grade: 'Calificación', nograde: 'Sin calificación', date: 'Fecha', signed: 'Firmado por', issued: 'Emitido por', issuer: 'Umbral · Capacitación', secN: 'Sección ', of: ' de 100', none: 'No encontramos este certificado', hint: 'Revisa que escaneaste el código QR completo. Si el problema sigue, pregúntale a quien te lo dio.', legal: 'Constancia sin valor oficial. [POR CONFIRMAR con el abogado]', title: 'Certificado de capacitación', loc: 'es-MX' };
    document.documentElement.lang = en ? 'en' : 'es';
    var card = document.getElementById('card');
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
    function clear() { while (card.firstChild) card.removeChild(card.firstChild); card.appendChild(el('p', 'brand', X.issuer)); }
    function notFound() {
        document.title = X.none;
        clear();
        var m = el('div', 'mark bad', '×'); m.setAttribute('aria-hidden', 'true'); card.appendChild(m);
        card.appendChild(el('h1', 'bad', X.none));
        card.appendChild(el('p', 'msg', X.hint));
    }
    var token = (location.pathname.split('/').filter(Boolean)[1] || '');
    if (!/^[A-Za-z0-9_-]{22}$/.test(token)) { notFound(); return; }
    fetch('/api/public/verify/training-cert/' + token, { cache: 'no-store', referrerPolicy: 'no-referrer' }).then(function (res) {
        if (!res.ok) throw new Error('nf');
        return res.json();
    }).then(function (d) {
        if (!d || d.valid !== true) throw new Error('nf');
        document.title = X.title + ' ' + d.folio;
        clear();
        var m = el('div', 'mark ok', '✓'); m.setAttribute('aria-hidden', 'true'); card.appendChild(m);
        card.appendChild(el('h1', 'ok', X.valid));
        var dl = el('dl');
        function row(k, v) { var r = el('div'); r.appendChild(el('dt', null, k)); r.appendChild(el('dd', null, v)); dl.appendChild(r); }
        var secName = (d.section && d.section.title) ? d.section.title : X.secN + (d.section ? d.section.num : 1);
        var when = '';
        try { when = new Date(d.issuedAt).toLocaleDateString(X.loc, { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { when = String(d.issuedAt || '').slice(0, 10); }
        row(X.folio, d.folio);
        row(X.person, d.person);
        row(X.sec, '«' + secName + '» · «' + d.plan + '»');
        row(X.grade, d.grade === null || d.grade === undefined ? X.nograde : d.grade + X.of);
        row(X.date, when);
        row(X.signed, (d.signedBy || []).join(' · '));
        row(X.issued, X.issuer);
        card.appendChild(dl);
        card.appendChild(el('p', 'legal', X.legal));
    }).catch(notFound);
})();
