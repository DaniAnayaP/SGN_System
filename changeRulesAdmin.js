'use strict';
// Reglas de cambio (Modelo vivo, decisión 2, V1; Daniel, 2026-12-10, «Sí a mis recomendaciones»): lo que SGN puede editar, desde su pantalla de SaaS, de la tabla de reglas de changeImpact.js.
//   · el TEXTO de cada línea de la vista previa, en español y en inglés (vacío = el de siempre);
//   · OCULTAR una línea que solo informa («Se ajusta solo» y «Te avisa…»): el sistema lo sigue haciendo, solo deja de salir en la vista previa y en la tabla del Modelo;
//   · «Notas de SGN»: recordatorios propios en un grupo «Recuerda», con la etiqueta «Nota de SGN» (no son algo que el sistema haga);
//   · una sola versión para TODAS las compañías (ellas solo ven el resultado) y un historial de cada cambio (quién, cuándo, regla, antes y después) en saas_table_changes.
// Lo que NO se puede (regla de oro de changeImpact.js: la vista previa solo dice lo que el sistema hace): ocultar un «No deja si…» (lo impide el servidor aquí y changeImpact.describe lo ignora aunque la base diga otra cosa),
// borrar las piezas entre llaves de un texto ({n}, {names}…: las llena el sistema), ni inventar efectos nuevos (eso sigue siendo programar).
// Este módulo no sabe de rutas ni de permisos: server.js decide quién entra; aquí se valida, se guarda y se registra el historial. `d` es el módulo db.js.
const changeImpact = require('./changeImpact');
const ES = require('./public/i18n/es.json');
const EN = require('./public/i18n/en.json');

const TABLE_KEY = 'reglas-cambio';
const MAX_TEXT = 400; // letras por texto (cada idioma de cada línea y de cada nota)
const MAX_NOTES = 20; // notas de SGN por regla
const MAX_LINES = 60; // renglones de una sola petición (hoy hay 5 reglas con menos de 12 efectos cada una)
const GROUP_IDS = ['blocks', 'adjusts', 'notifies'];

const mainText = (lang, key) => {
    const v = ((lang === 'en' ? EN : ES).main || {})[key];
    return typeof v === 'string' ? v : '';
};
// Las piezas entre llaves de un texto ({n}, {names}…), sin repetir y en orden.
const tokensOf = (text) => [...new Set(String(text).match(/\{\w+\}/g) || [])].sort();
// Una sola línea sin saltos ni espacios de más (los textos salen en una lista; un salto de línea los rompería).
const normText = (value) => String(value).replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const byClean = (by) => String(by || '').slice(0, 200);

const groupOf = (rule, effectKey) => GROUP_IDS.find((g) => rule[g].includes(effectKey)) || null;
// Las piezas entre llaves que el texto de una línea DEBE conservar (las de su texto original en cualquiera de los dos idiomas).
const requiredTokens = (effectKey) => [...new Set([...tokensOf(mainText('es', `chgM_${effectKey}`)), ...tokensOf(mainText('en', `chgM_${effectKey}`))])].sort();
const isInt = (v) => typeof v === 'number' && Number.isInteger(v) && v > 0;

// --- Lectura: lo que SGN cambió (para changeImpact.describe / rulesTable) --------------------------------------------------
function readConfig(d) {
    const overrides = {};
    d.db.prepare('SELECT effect_key, text_es, text_en, hidden FROM change_rule_overrides').all()
        .forEach((r) => { overrides[r.effect_key] = { es: r.text_es || '', en: r.text_en || '', hidden: !!r.hidden }; });
    const notes = {};
    d.db.prepare('SELECT id, rule_key, text_es, text_en, hidden FROM change_rule_notes ORDER BY rule_key, position, id').all()
        .forEach((r) => { (notes[r.rule_key] = notes[r.rule_key] || []).push({ id: r.id, es: r.text_es, en: r.text_en || '', hidden: !!r.hidden }); });
    return { overrides, notes };
}

// --- Lectura para la pantalla de SGN: cada regla con TODAS sus líneas (salgan o no en un caso), su texto original y el vigente -----------
function editorPayload(d, canEdit) {
    const config = readConfig(d);
    const rules = changeImpact.CHANGE_RULES.map((rule) => {
        const groups = GROUP_IDS.map((groupId) => ({
            id: groupId,
            lines: rule[groupId].map((key) => {
                const own = config.overrides[key] || { es: '', en: '', hidden: false };
                const original = { es: mainText('es', `chgM_${key}`), en: mainText('en', `chgM_${key}`) };
                return {
                    key,
                    short: { es: mainText('es', `chgG_${key}`), en: mainText('en', `chgG_${key}`) },
                    original,
                    text: { es: own.es || original.es, en: own.en || original.en },
                    edited: { es: !!own.es, en: !!own.en },
                    placeholders: requiredTokens(key),
                    canHide: groupId !== 'blocks',
                    hidden: groupId !== 'blocks' && own.hidden,
                };
            }),
        }));
        return {
            key: rule.key,
            title: { es: mainText('es', `chgRule_${rule.key}`), en: mainText('en', `chgRule_${rule.key}`) },
            groups,
            notes: (config.notes[rule.key] || []).map((n) => ({ id: n.id, es: n.es, en: n.en, hidden: n.hidden })),
        };
    });
    return { rules, limits: { maxText: MAX_TEXT, maxNotes: MAX_NOTES }, canEdit: !!canEdit };
}

// --- Validación de un texto (línea o nota) ----------------------------------------------------------------------------------
// Devuelve { value } (ya limpio; '' = «el original») o { error, detail }. `required` = las llaves que debe conservar (solo las líneas; una nota es texto libre).
function cleanText(raw, { required = null, original = '', allowEmpty = true } = {}) {
    if (raw == null) raw = '';
    if (typeof raw !== 'string') return { error: 'TEXT_TYPE' };
    if (CONTROL_CHARS.test(raw)) return { error: 'TEXT_CHARS' };
    const text = normText(raw);
    if (!text) return allowEmpty ? { value: '' } : { error: 'NOTE_EMPTY' };
    if (text.length > MAX_TEXT) return { error: 'TEXT_TOO_LONG', detail: String(MAX_TEXT) };
    if (required) {
        const got = tokensOf(text);
        const missing = required.filter((k) => !got.includes(k));
        if (missing.length) return { error: 'PLACEHOLDER_MISSING', detail: missing.join(' ') };
        const unknown = got.filter((k) => !required.includes(k));
        if (unknown.length) return { error: 'PLACEHOLDER_UNKNOWN', detail: unknown.join(' ') };
        if (/[{}]/.test(text.replace(/\{\w+\}/g, ''))) return { error: 'BRACES' };
        if (text === normText(original)) return { value: '' }; // igual al original: no es un cambio
    }
    return { value: text };
}

// --- Guardar los cambios de UNA regla (todo o nada) -------------------------------------------------------------------------
// body = { rule, lines: [{ effect, es?, en?, hidden? }], notes: [{ id?, es, en?, hidden? }], removeNotes: [id] }. Cada renglón de `lines` trae el estado que SGN dejó en pantalla; lo que no cambia no genera historial.
// Devuelve { error, detail?, field? } sin tocar nada, o { ok: true, changes: n }.
function saveRule(d, body, by) {
    body = body && typeof body === 'object' ? body : {};
    const rule = changeImpact.ruleOf(typeof body.rule === 'string' ? body.rule : '');
    if (!rule) return { error: 'RULE' };
    const lines = body.lines == null ? [] : body.lines;
    const notes = body.notes == null ? [] : body.notes;
    const removeNotes = body.removeNotes == null ? [] : body.removeNotes;
    if (!Array.isArray(lines) || !Array.isArray(notes) || !Array.isArray(removeNotes)) return { error: 'BODY' };
    if (lines.length > MAX_LINES || notes.length > MAX_NOTES * 2 || removeNotes.length > MAX_NOTES * 2) return { error: 'BODY' };
    const stored = readConfig(d);
    const ruleTitle = mainText('es', `chgRule_${rule.key}`);

    // 1) Revisar todo antes de tocar nada.
    const seen = new Set();
    const lineChanges = [];
    for (const raw of lines) {
        if (!raw || typeof raw !== 'object') return { error: 'BODY' };
        const effect = typeof raw.effect === 'string' ? raw.effect : '';
        const group = groupOf(rule, effect);
        if (!group) return { error: 'EFFECT', field: effect };
        if (seen.has(effect)) return { error: 'DUPLICATE', field: effect };
        seen.add(effect);
        const before = stored.overrides[effect] || { es: '', en: '', hidden: false };
        const next = { es: before.es, en: before.en, hidden: before.hidden };
        for (const lang of ['es', 'en']) {
            if (raw[lang] === undefined) continue;
            const clean = cleanText(raw[lang], { required: requiredTokens(effect), original: mainText(lang, `chgM_${effect}`) });
            if (clean.error) return { error: clean.error, detail: clean.detail, field: effect, lang };
            next[lang] = clean.value;
        }
        if (raw.hidden !== undefined) {
            if (typeof raw.hidden !== 'boolean') return { error: 'HIDDEN_TYPE', field: effect };
            if (raw.hidden && group === 'blocks') return { error: 'BLOCK_NOT_HIDEABLE', field: effect }; // un «No deja si…» nunca se oculta
            next.hidden = raw.hidden;
        }
        if (group === 'blocks') next.hidden = false;
        lineChanges.push({ effect, before, next });
    }
    const ownNotes = new Map((stored.notes[rule.key] || []).map((n) => [n.id, n]));
    const removeIds = new Set();
    for (const id of removeNotes) {
        if (!isInt(id) || !ownNotes.has(id) || removeIds.has(id)) return { error: 'NOTE_ID' };
        removeIds.add(id);
    }
    const noteChanges = [];
    const touched = new Set();
    for (const raw of notes) {
        if (!raw || typeof raw !== 'object') return { error: 'BODY' };
        const es = cleanText(raw.es, { allowEmpty: false });
        if (es.error) return { error: es.error, detail: es.detail, field: 'note', lang: 'es' };
        const en = cleanText(raw.en);
        if (en.error) return { error: en.error, detail: en.detail, field: 'note', lang: 'en' };
        if (raw.hidden !== undefined && typeof raw.hidden !== 'boolean') return { error: 'HIDDEN_TYPE', field: 'note' };
        if (raw.id == null) {
            noteChanges.push({ kind: 'add', es: es.value, en: en.value, hidden: raw.hidden === true });
            continue;
        }
        if (!isInt(raw.id) || !ownNotes.has(raw.id) || removeIds.has(raw.id) || touched.has(raw.id)) return { error: 'NOTE_ID' };
        touched.add(raw.id);
        noteChanges.push({ kind: 'update', id: raw.id, before: ownNotes.get(raw.id), es: es.value, en: en.value, hidden: raw.hidden === undefined ? ownNotes.get(raw.id).hidden : raw.hidden });
    }
    const finalCount = ownNotes.size - removeIds.size + noteChanges.filter((c) => c.kind === 'add').length;
    if (finalCount > MAX_NOTES) return { error: 'TOO_MANY_NOTES', detail: String(MAX_NOTES) };

    // 2) Guardar y dejar el historial (una sola transacción).
    const who = byClean(by);
    let changes = 0;
    const log = (recordId, recordLabel, fieldKey, oldValue, newValue) => {
        d.logSaasTableChange({ tableKey: TABLE_KEY, recordId, recordLabel, action: 'update', fieldKey, oldValue, newValue, changedBy: who });
        changes += 1;
    };
    d.db.transaction(() => {
        const upsert = d.db.prepare(`INSERT INTO change_rule_overrides (rule_key, effect_key, text_es, text_en, hidden, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, datetime('now'), ?)
            ON CONFLICT (rule_key, effect_key) DO UPDATE SET text_es = excluded.text_es, text_en = excluded.text_en, hidden = excluded.hidden, updated_at = excluded.updated_at, updated_by = excluded.updated_by`);
        const drop = d.db.prepare('DELETE FROM change_rule_overrides WHERE rule_key = ? AND effect_key = ?');
        for (const { effect, before, next } of lineChanges) {
            if (before.es === next.es && before.en === next.en && before.hidden === next.hidden) continue;
            if (!next.es && !next.en && !next.hidden) drop.run(rule.key, effect); else upsert.run(rule.key, effect, next.es, next.en, next.hidden ? 1 : 0, who);
            const recordId = `${rule.key}:${effect}`;
            const label = `${ruleTitle} › ${mainText('es', `chgG_${effect}`)}`;
            for (const lang of ['es', 'en']) {
                if (before[lang] === next[lang]) continue;
                const original = mainText(lang, `chgM_${effect}`);
                log(recordId, label, lang === 'es' ? 'admin.chgRulesHistTextEs' : 'admin.chgRulesHistTextEn', before[lang] || original, next[lang] || original);
            }
            if (before.hidden !== next.hidden) log(recordId, label, 'admin.chgRulesHistHidden', before.hidden ? 'Oculta' : 'Se muestra', next.hidden ? 'Oculta' : 'Se muestra');
        }
        for (const id of removeIds) {
            const n = ownNotes.get(id);
            d.db.prepare('DELETE FROM change_rule_notes WHERE id = ? AND rule_key = ?').run(id, rule.key);
            log(`${rule.key}:note:${id}`, `${ruleTitle} › Nota de SGN`, 'admin.chgRulesHistNoteRemoved', n.es, '');
        }
        for (const c of noteChanges) {
            if (c.kind === 'add') {
                const position = d.db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM change_rule_notes WHERE rule_key = ?').get(rule.key).p;
                const id = d.db.prepare('INSERT INTO change_rule_notes (rule_key, text_es, text_en, hidden, position, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(rule.key, c.es, c.en, c.hidden ? 1 : 0, position, who, who).lastInsertRowid;
                log(`${rule.key}:note:${id}`, `${ruleTitle} › Nota de SGN`, 'admin.chgRulesHistNoteAdded', '', c.es);
                continue;
            }
            if (c.before.es === c.es && c.before.en === c.en && c.before.hidden === c.hidden) continue;
            d.db.prepare("UPDATE change_rule_notes SET text_es = ?, text_en = ?, hidden = ?, updated_at = datetime('now'), updated_by = ? WHERE id = ? AND rule_key = ?").run(c.es, c.en, c.hidden ? 1 : 0, who, c.id, rule.key);
            const recordId = `${rule.key}:note:${c.id}`;
            const label = `${ruleTitle} › Nota de SGN`;
            if (c.before.es !== c.es) log(recordId, label, 'admin.chgRulesHistNoteEs', c.before.es, c.es);
            if (c.before.en !== c.en) log(recordId, label, 'admin.chgRulesHistNoteEn', c.before.en, c.en);
            if (c.before.hidden !== c.hidden) log(recordId, label, 'admin.chgRulesHistNoteHidden', c.before.hidden ? 'Oculta' : 'Se muestra', c.hidden ? 'Oculta' : 'Se muestra');
        }
    })();
    return { ok: true, changes };
}

module.exports = { TABLE_KEY, MAX_TEXT, MAX_NOTES, readConfig, editorPayload, saveRule, cleanText, requiredTokens };
