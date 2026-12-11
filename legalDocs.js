'use strict';
// Textos legales (Aviso de privacidad y Términos y condiciones; Daniel, 2026-12-11, «Sí a las recomendaciones», Pieza 1): SGN los escribe y publica desde su pantalla de SaaS «Textos legales» y valen para TODAS las
// compañías. Cada publicación es una VERSIÓN NUEVA de solo-agregar (la tabla legal_documents no deja cambiar ni borrar: ver db.js); la vigente de cada tipo es la última publicada.
//   · El texto se guarda tal cual lo escribió SGN, con formato mínimo (encabezados con #, párrafos, listas, **negritas** y [enlaces](https://…)) y SE CONVIERTE a HTML al servirlo con renderBody(): todo lo que no es
//     ese formato se ESCAPA (nada de HTML crudo, scripts ni enlaces javascript:), así que ni un texto mal pegado puede meter código en la página pública.
//   · REGLA DURA: el servidor rechaza publicar un texto que todavía diga «POR CONFIRMAR» o «por construir» (los marcadores del borrador del abogado), para que nadie lo publique a medias por error.
// Este módulo no sabe de rutas ni de permisos: server.js decide quién entra; aquí se valida, se convierte y se guarda. `d` es el módulo db.js.

const KINDS = ['privacy', 'terms'];
const LANG = 'es'; // el inglés viene después de que el abogado apruebe el español (Pieza 4)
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
// Los números de renglón (1, 2…) donde el texto todavía trae un marcador (hasta 5, para decirle a SGN dónde buscar).
function placeholderLines(title, body) {
    const found = [];
    if (PLACEHOLDER.test(fold(title))) found.push(0);
    String(body).replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => { if (PLACEHOLDER.test(fold(line))) found.push(i + 1); });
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
function current(d, kind) {
    if (!KINDS.includes(kind)) return null;
    return d.db.prepare('SELECT id, kind, lang, version, title, body, published_at, published_by FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC LIMIT 1').get(kind, LANG) || null;
}
// Qué hay publicado (para el pie del Login y las páginas públicas): nada de texto, solo versión y fecha.
function status(d) {
    const brief = (row) => (row ? { version: row.version, title: row.title, publishedAt: isoOf(row.published_at) } : null);
    return { privacy: brief(current(d, 'privacy')), terms: brief(current(d, 'terms')) };
}
// El documento vigente ya convertido (público).
function publicDocument(d, kind) {
    const row = current(d, kind);
    if (!row) return null;
    const rendered = renderBody(row.body);
    return { kind: row.kind, version: row.version, title: row.title, publishedAt: isoOf(row.published_at), html: rendered.html, headings: rendered.headings };
}
// Las versiones publicadas de un tipo (sin el texto: pesa; con su largo), de la más nueva a la más vieja.
function versions(d, kind) {
    if (!KINDS.includes(kind)) return [];
    return d.db.prepare('SELECT id, kind, version, title, LENGTH(body) AS chars, published_at, published_by FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC').all(kind, LANG)
        .map((r) => ({ id: r.id, kind: r.kind, version: r.version, title: r.title, chars: r.chars, publishedAt: isoOf(r.published_at), publishedAtRaw: r.published_at, publishedBy: r.published_by }));
}
function versionText(d, id) {
    const row = d.db.prepare('SELECT id, kind, version, title, body, published_at, published_by FROM legal_documents WHERE id = ?').get(id);
    return row ? { id: row.id, kind: row.kind, version: row.version, title: row.title, body: row.body, publishedAt: isoOf(row.published_at), publishedBy: row.published_by } : null;
}
// Publica una versión nueva (consecutiva por tipo). Devuelve { row } o { error, code, detail }.
function publish(d, { kind, title, body, by }) {
    const checked = validate({ kind, title, body });
    if (!checked.ok) return { error: true, code: checked.code, detail: checked.detail };
    const lines = placeholderLines(checked.title, checked.body);
    if (lines.length) return { error: true, code: 'PLACEHOLDERS', detail: lines.slice(0, 5).join(', '), conflict: true };
    const insert = d.db.transaction(() => {
        const last = d.db.prepare('SELECT version, title, body FROM legal_documents WHERE kind = ? AND lang = ? ORDER BY version DESC LIMIT 1').get(kind, LANG);
        if (last && last.title === checked.title && last.body === checked.body) return { error: true, code: 'NO_CHANGE', conflict: true };
        const version = last ? last.version + 1 : 1;
        const info = d.db.prepare('INSERT INTO legal_documents (kind, lang, version, title, body, published_by) VALUES (?, ?, ?, ?, ?, ?)').run(kind, LANG, version, checked.title, checked.body, String(by || '').slice(0, 200));
        return { row: d.db.prepare('SELECT id, kind, version, title, LENGTH(body) AS chars, published_at, published_by FROM legal_documents WHERE id = ?').get(info.lastInsertRowid), previous: last ? last.version : null };
    });
    return insert();
}

module.exports = { KINDS, LANG, MAX_TITLE, MAX_BODY, esc, safeUrl, renderBody, validate, placeholderLines, current, status, publicDocument, versions, versionText, publish };
