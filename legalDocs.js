'use strict';
// Textos legales (Aviso de privacidad y Términos y condiciones; Daniel, 2026-12-11, «Sí a las recomendaciones», Pieza 1): SGN los escribe y publica desde su pantalla de SaaS «Textos legales» y valen para TODAS las
// compañías. Cada publicación es una VERSIÓN NUEVA de solo-agregar (la tabla legal_documents no deja cambiar ni borrar: ver db.js); la vigente de cada tipo es la última publicada.
//   · El texto se guarda tal cual lo escribió SGN, con formato mínimo (encabezados con #, párrafos, listas, **negritas** y [enlaces](https://…)) y SE CONVIERTE a HTML al servirlo con renderBody(): todo lo que no es
//     ese formato se ESCAPA (nada de HTML crudo, scripts ni enlaces javascript:), así que ni un texto mal pegado puede meter código en la página pública.
//   · REGLA DURA: el servidor rechaza publicar un texto que todavía diga «POR CONFIRMAR» o «por construir» (los marcadores del borrador del abogado), para que nadie lo publique a medias por error.
// Este módulo no sabe de rutas ni de permisos: server.js decide quién entra; aquí se valida, se convierte y se guarda. `d` es el módulo db.js.

const KINDS = ['privacy', 'terms'];
const LANG = 'es'; // el texto que vale (y el que se acepta) es el español
// Pieza 4 (INERTE): el inglés es una TRADUCCIÓN del español. Solo se puede publicar cuando ya hay un texto en español publicado de ese tipo y dice de qué versión del español es traducción (source_version); la página
// pública solo lo enseña mientras traduzca la versión vigente en español. Sin traducción publicada nada cambia: la página sigue enseñando el español con su aviso de «solo en español».
const LANGS = ['es', 'en'];
const MAX_TITLE = 160;
const MAX_BODY = 200000;
const MIN_BODY = 40;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

const esc = (value) => String(value == null ? '' : value).replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));

// Un enlace solo vale si va a http(s), a un correo, a una página del mismo sitio (/Algo) o a una parte de la misma página (#algo). Todo lo demás (javascript:, data:, vbscript:…) se deja como texto.
function safeUrl(raw) {
    const url = String(raw || '').trim();
    if (!url || url.length > 600 || /[\s\u0000-\u001f\u007f<>"'`\\]/.test(url)) return null;
    if (/^https?:\/\//i.test(url)) {
        try { const parsed = new URL(url); return parsed.hostname ? parsed.href : null; } catch { return null; }
    }
    if (/^mailto:[^\s<>"']+$/i.test(url)) return url;
    if (/^\/(?!\/)[\w./?=&%#-]*$/.test(url)) return url;
    if (/^#[\w-]+$/.test(url)) return url;
    return null;
}

// Formato dentro de un renglón: **negritas** y [texto](enlace). Se recorre el texto SIN escapar y cada pedazo se escapa al ponerlo, así que no hay forma de colar una etiqueta.
const INLINE = /\[([^\]\n]{1,300})\]\(([^)\s]{1,600})\)|\*\*([^*\n]{1,600}?)\*\*/g;
function inlineHtml(raw) {
    let out = '';
    let last = 0;
    String(raw).replace(INLINE, (match, linkText, linkUrl, bold, offset) => {
        out += esc(raw.slice(last, offset));
        last = offset + match.length;
        if (bold !== undefined) { out += `<strong>${esc(bold)}</strong>`; return match; }
        const href = safeUrl(linkUrl);
        out += href
            ? `<a href="${esc(href)}"${/^https?:/i.test(href) || /^mailto:/i.test(href) ? ' rel="noopener noreferrer" target="_blank"' : ''}>${esc(linkText)}</a>`
            : esc(match);
        return match;
    });
    out += esc(raw.slice(last));
    return out;
}
// El texto de un encabezado para el índice: sin los asteriscos ni los enlaces.
const plainOf = (raw) => String(raw).replace(INLINE, (m, linkText, linkUrl, bold) => (bold !== undefined ? bold : linkText)).trim();

// Convierte el texto (formato mínimo) en { html, headings, chars }. Encabezados: # → h2, ## → h3, ### → h4 (el h1 es el título del documento, lo pone la página).
function renderBody(text) {
    const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    const headings = [];
    let paragraph = [];
    let list = null; // { tag: 'ul'|'ol', items: [] }
    const flushParagraph = () => { if (paragraph.length) { out.push(`<p>${paragraph.map(inlineHtml).join('<br>')}</p>`); paragraph = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((item) => `<li>${inlineHtml(item)}</li>`).join('')}</${list.tag}>`); list = null; } };
    lines.forEach((line) => {
        const heading = /^(#{1,3})[ \t]+(.+?)[ \t]*#*[ \t]*$/.exec(line);
        const bullet = /^[ \t]{0,3}[-*•][ \t]+(.+)$/.exec(line);
        const numbered = /^[ \t]{0,3}\d{1,3}[.)][ \t]+(.+)$/.exec(line);
        if (!line.trim()) { flushParagraph(); flushList(); return; }
        if (/^[ \t]*-{3,}[ \t]*$/.test(line)) { flushParagraph(); flushList(); out.push('<hr>'); return; }
        if (heading) {
            flushParagraph(); flushList();
            const level = heading[1].length + 1;
            const id = `legal-${headings.length + 1}`;
            headings.push({ id, level: heading[1].length, text: plainOf(heading[2]) });
            out.push(`<h${level} id="${id}">${inlineHtml(heading[2])}</h${level}>`);
            return;
        }
        if (bullet || numbered) {
            flushParagraph();
            const tag = bullet ? 'ul' : 'ol';
            if (list && list.tag !== tag) flushList();
            if (!list) list = { tag, items: [] };
            list.items.push((bullet || numbered)[1].trim());
            return;
        }
        // un renglón con sangría justo después de un elemento de lista sigue siendo de ese elemento
        if (list && /^[ \t]{2,}\S/.test(line)) { list.items[list.items.length - 1] += ` ${line.trim()}`; return; }
        flushList();
        paragraph.push(line.trim());
    });
    flushParagraph();
    flushList();
    return { html: out.join('\n'), headings, chars: String(text == null ? '' : text).length };
}

// ---- validación de lo que SGN quiere publicar ----------------------------------------------------------------------------------------------------
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
const PLACEHOLDER = /por confirmar|por construir/;
const PLACEHOLDER_EN = /to be confirmed|to be built|to confirm with the lawyer|por confirmar|por construir/; // la traducción también rechaza los marcadores en inglés (y los del borrador en español que se hayan colado)
// Los números de renglón (1, 2…) donde el texto todavía trae un marcador (hasta 5, para decirle a SGN dónde buscar).
function placeholderLines(title, body, lang) {
    const marker = lang === 'en' ? PLACEHOLDER_EN : PLACEHOLDER;
    const found = [];
    if (marker.test(fold(title))) found.push(0);
    String(body).replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => { if (marker.test(fold(line))) found.push(i + 1); });
    return found;
}
// { ok: true, title, body } o { ok: false, code, detail }. Los códigos salen en el idioma de la pantalla (server.js LEGAL_ERRORS).
function validate({ kind, title, body }) {
    if (!KINDS.includes(kind)) return { ok: false, code: 'KIND' };
    if (typeof title !== 'string' || typeof body !== 'string') return { ok: false, code: 'BODY_TYPE' };
    const cleanTitle = title.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
    if (cleanTitle.length < 3) return { ok: false, code: 'TITLE_EMPTY' };
    if (cleanTitle.length > MAX_TITLE) return { ok: false, code: 'TITLE_LONG', detail: String(MAX_TITLE) };
    const cleanBody = body.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
    if (CONTROL_CHARS.test(cleanTitle) || CONTROL_CHARS.test(cleanBody)) return { ok: false, code: 'CHARS' };
    if (cleanBody.trim().length < MIN_BODY) return { ok: false, code: 'BODY_EMPTY' };
    if (cleanBody.length > MAX_BODY) return { ok: false, code: 'BODY_LONG', detail: String(MAX_BODY) };
    return { ok: true, title: cleanTitle, body: cleanBody };
}

// ---- lectura y publicación -----------------------------------------------------------------------------------------------------------------------
const isoOf = (stamp) => (stamp ? `${String(stamp).replace(' ', 'T')}Z` : '');
function current(d, kind, lang) {
    const language = lang || LANG;
    if (!KINDS.includes(kind) || !LANGS.includes(language)) return null;
    return d.db.prepare('SELECT id, kind, lang, version, source_version, title, body, published_at, published_by FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC LIMIT 1').get(kind, language) || null;
}
// La traducción al inglés vigente SOLO si traduce la versión vigente del español (si SGN publicó un español nuevo, la traducción vieja deja de valer hasta que se traduzca la nueva).
function currentTranslation(d, kind) {
    const spanish = current(d, kind, LANG);
    const english = current(d, kind, 'en');
    return spanish && english && english.source_version === spanish.version ? english : null;
}
// Qué hay publicado (para el pie del Login y las páginas públicas): nada de texto, solo versión y fecha.
function status(d) {
    const brief = (row) => (row ? { version: row.version, title: row.title, publishedAt: isoOf(row.published_at) } : null);
    return { privacy: brief(current(d, 'privacy')), terms: brief(current(d, 'terms')) };
}
// El documento vigente ya convertido (público). lang 'en' = la traducción vigente (null si no hay o ya no traduce la versión vigente del español).
function publicDocument(d, kind, lang) {
    if (lang === 'en') {
        const row = KINDS.includes(kind) ? currentTranslation(d, kind) : null;
        if (!row) return null;
        const rendered = renderBody(row.body);
        // «version» es la del texto en español que se traduce (la que cuenta para aceptar); translationVersion es la de esta traducción
        return { kind: row.kind, lang: 'en', version: row.source_version, translationVersion: row.version, title: row.title, publishedAt: isoOf(row.published_at), html: rendered.html, headings: rendered.headings };
    }
    const row = current(d, kind);
    if (!row) return null;
    const rendered = renderBody(row.body);
    return { kind: row.kind, version: row.version, title: row.title, publishedAt: isoOf(row.published_at), html: rendered.html, headings: rendered.headings };
}
// Las versiones publicadas de un tipo (sin el texto: pesa; con su largo), de la más nueva a la más vieja.
function versions(d, kind, lang) {
    const language = lang || LANG;
    if (!KINDS.includes(kind) || !LANGS.includes(language)) return [];
    const rows = d.db.prepare('SELECT id, kind, version, source_version, title, LENGTH(body) AS chars, published_at, published_by FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC').all(kind, language);
    const spanish = language === LANG ? null : current(d, kind, LANG);
    return rows.map((r) => {
        const out = { id: r.id, kind: r.kind, version: r.version, title: r.title, chars: r.chars, publishedAt: isoOf(r.published_at), publishedAtRaw: r.published_at, publishedBy: r.published_by };
        if (language !== LANG) { out.lang = language; out.sourceVersion = r.source_version; out.spanishVersion = spanish ? spanish.version : null; } // la traducción vigente es la primera y solo vale si traduce el español vigente
        return out;
    });
}
function versionText(d, id) {
    const row = d.db.prepare('SELECT id, kind, lang, version, source_version, title, body, published_at, published_by FROM legal_documents WHERE id = ?').get(id);
    return row ? { id: row.id, kind: row.kind, lang: row.lang, version: row.version, sourceVersion: row.source_version, title: row.title, body: row.body, publishedAt: isoOf(row.published_at), publishedBy: row.published_by } : null;
}
// Publica una versión nueva (consecutiva por tipo e idioma). Devuelve { row } o { error, code, detail }.
// Español (lang 'es' o sin lang): como siempre. Inglés (lang 'en'): es una traducción; solo se publica si ya hay español publicado de ese tipo (NEEDS_SPANISH) y si sourceVersion es la versión vigente del español
// (SOURCE_REQUIRED si falta, STALE_SOURCE si el español cambió mientras se traducía). Un inglés idéntico al anterior pero de otra versión del español sí se publica (confirma que la traducción sigue valiendo).
function publish(d, { kind, lang, title, body, by, sourceVersion }) {
    const language = lang == null ? LANG : lang;
    if (!LANGS.includes(language)) return { error: true, code: 'LANG' };
    const checked = validate({ kind, title, body });
    if (!checked.ok) return { error: true, code: checked.code, detail: checked.detail };
    const lines = placeholderLines(checked.title, checked.body, language);
    if (lines.length) return { error: true, code: 'PLACEHOLDERS', detail: lines.slice(0, 5).join(', '), conflict: true };
    const insert = d.db.transaction(() => {
        let source = null;
        if (language !== LANG) {
            const spanish = d.db.prepare('SELECT version FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC LIMIT 1').get(kind, LANG);
            if (!spanish) return { error: true, code: 'NEEDS_SPANISH', conflict: true };
            if (!Number.isInteger(sourceVersion) || sourceVersion < 1) return { error: true, code: 'SOURCE_REQUIRED' };
            if (sourceVersion !== spanish.version) return { error: true, code: 'STALE_SOURCE', detail: String(spanish.version), conflict: true };
            source = spanish.version;
        }
        const last = d.db.prepare('SELECT version, source_version, title, body FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC LIMIT 1').get(kind, language);
        if (last && last.title === checked.title && last.body === checked.body && (last.source_version || null) === source) return { error: true, code: 'NO_CHANGE', conflict: true };
        const version = last ? last.version + 1 : 1;
        const info = d.db.prepare('INSERT INTO legal_documents (kind, lang, version, source_version, title, body, published_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(kind, language, version, source, checked.title, checked.body, String(by || '').slice(0, 200));
        return { row: d.db.prepare('SELECT id, kind, lang, version, source_version, title, LENGTH(body) AS chars, published_at, published_by FROM legal_documents WHERE id = ?').get(info.lastInsertRowid), previous: last ? last.version : null };
    });
    return insert();
}

module.exports = { KINDS, LANG, LANGS, MAX_TITLE, MAX_BODY, esc, safeUrl, renderBody, validate, placeholderLines, current, currentTranslation, status, publicDocument, versions, versionText, publish };
