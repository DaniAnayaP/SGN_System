'use strict';
// ---------------------------------------------------------------------------
// FECHAS CELEBRES COMO UN ESTILO MÁS DEL SISTEMA + FRASE DEL DÍA (Daniel, 2026-12-21; maqueta «Fechas celebres y frase del día en la Web», v2; «Sí a todo»).
// Cada fecha celebre del calendario (las festivas de fábrica y las que SGN publica para toda la plataforma) ese día viste a la Web y a la App 1 con su color, su adorno y su saludo, y al día siguiente regresa a como cada
// persona tenga su estilo (Claro, Oscuro, Institucional, Futurista). Aquí NO se decide qué fechas existen (eso es de SGN, en las pantallas de UMBRAL): solo quién la quiere ver. Tres niveles, de arriba hacia abajo,
// y cada uno solo puede APAGAR, nunca encender lo que el de arriba apagó:
//   1. SGN               decide qué fechas hay, con su color y su dibujo (endDatesPlatformDb.js).
//   2. el NEGOCIO        (celebration_client_settings) su administrador: ¿usa los estilos de celebración? ¿cuáles fechas? ¿la frase del día? ¿cada persona puede decidir por sí misma? ¿la fecha cambia los colores de su
//                        marca (estilo Institucional) o los conserva? Todo ENCENDIDO de inicio (decisión de Daniel).
//   3. cada PERSONA      (el mismo interruptor «Fechas festivas automáticas» de «Mis fechas» — user_special_date_prefs, que ya existía — y celebration_user_prefs para la frase), solo si el administrador lo permite.
// La fecha propia de una persona (cumpleaños, aniversarios) NO repinta el sistema: sigue saliendo en «Mis fechas» y en la piecita.
// «Hoy» es el día del equipo de la persona (la pantalla manda `d`; el servidor solo lo acepta si está a un día de la Ciudad de México). Se guarda en UTC (updated_at).
// La frase del día es la MISMA que programa SGN para «Novedades» de la App 2 (endPhrasesDb.js): aquí solo se lee. «Ocultar hoy» es por persona y por día (celebration_phrase_hidden).
// Tablas (Reinicio del Sistema: ver systemReset.js):
//   celebration_client_settings  un renglón por negocio: styles_on, phrase_on, user_choice, brand_mode ('conservar' = por omisión: la fecha solo pone adornos, saludo y piecita y los colores del estilo se quedan | 'cambiar' = la fecha viste la barra, el encabezado del menú y los botones), off_keys (JSON con las claves de fechas que el negocio apagó)
//   celebration_user_prefs       un renglón por persona: phrase_on («Frase del día en Inicio»)
//   celebration_phrase_hidden    (persona, día): «Ocultar hoy»
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const base = require('./endDatesDb');

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
const BRAND_MODES = ['cambiar', 'conservar'];
const DEFAULTS = Object.freeze({ stylesOn: true, phraseOn: true, userChoice: true, brandMode: 'conservar', offKeys: [] }); // Daniel, 2026-12-21: «no debe perder los colores del estilo»

// Las fechas grandes con diseño propio (su adorno y su saludo); las demás usan un diseño sencillo hecho con su propio color y acento. El adorno se dibuja en el navegador (Celebration.css), aquí solo va el nombre del diseño.
const OWN_DESIGNS = ['posadas', 'nochebuena', 'navidad', 'newyear', 'neweve', 'kings', 'muertos', 'independence'];
const GREETINGS = {
    posadas: { es: 'Felices Posadas', en: 'Happy Posadas' },
    nochebuena: { es: 'Feliz Nochebuena', en: 'Merry Christmas Eve' },
    navidad: { es: 'Feliz Navidad', en: 'Merry Christmas' },
    newyear: { es: '¡Feliz Año Nuevo!', en: 'Happy New Year!' },
    neweve: { es: '¡Feliz fin de año!', en: "Happy New Year's Eve!" },
    kings: { es: 'Feliz Día de Reyes', en: 'Happy Three Kings Day' },
    muertos: { es: 'Feliz Día de Muertos', en: 'Happy Day of the Dead' },
    independence: { es: '¡Viva México!', en: 'Viva México!' },
};

module.exports = function createEndCelebrationDb(db, { dates, phrases, endDatesUsers } = {}) {
    if (!dates || !dates.core) throw new Error('endCelebrationDb necesita endDates (con core)');
    if (!endDatesUsers) throw new Error('endCelebrationDb necesita endDatesUsers');
    const core = dates.core;

    db.exec(`
        CREATE TABLE IF NOT EXISTS celebration_client_settings (
            client_id   INTEGER PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
            styles_on   INTEGER NOT NULL DEFAULT 1,
            phrase_on   INTEGER NOT NULL DEFAULT 1,
            user_choice INTEGER NOT NULL DEFAULT 1,
            brand_mode  TEXT NOT NULL DEFAULT 'cambiar',
            off_keys    TEXT NOT NULL DEFAULT '[]',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS celebration_user_prefs (
            user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            phrase_on  INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS celebration_phrase_hidden (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day     TEXT NOT NULL,
            PRIMARY KEY (user_id, day)
        );
    `);

    // ---------- lo que decide el NEGOCIO ----------
    const parseOff = (raw) => { try { const a = JSON.parse(raw || '[]'); return Array.isArray(a) ? a.filter((k) => typeof k === 'string' && cal.festiveByKey(k)) : []; } catch { return []; } };
    function settingsOf(clientId) {
        const r = clientId ? db.prepare('SELECT * FROM celebration_client_settings WHERE client_id = ?').get(clientId) : null;
        if (!r) return { ...DEFAULTS, offKeys: [], updatedAt: null, updatedBy: '' };
        return { stylesOn: !!r.styles_on, phraseOn: !!r.phrase_on, userChoice: !!r.user_choice, brandMode: BRAND_MODES.includes(r.brand_mode) ? r.brand_mode : 'conservar', offKeys: parseOff(r.off_keys), updatedAt: r.updated_at, updatedBy: r.updated_by };
    }
    // Lee lo que manda la pantalla del administrador. { value } o { error: 'FIELD' }. Lo que no llega se queda como estaba (la pantalla siempre manda todo; esto solo cuida la forma).
    function readSettingsInput(body, current) {
        const b = body && typeof body === 'object' ? body : {};
        const out = { ...current, offKeys: [...current.offKeys] };
        for (const k of ['stylesOn', 'phraseOn', 'userChoice']) {
            if (b[k] === undefined) continue;
            if (typeof b[k] !== 'boolean') return { error: 'FIELD' };
            out[k] = b[k];
        }
        if (b.brandMode !== undefined) {
            if (!BRAND_MODES.includes(b.brandMode)) return { error: 'FIELD' };
            out.brandMode = b.brandMode;
        }
        if (b.offKeys !== undefined) {
            if (!Array.isArray(b.offKeys) || b.offKeys.length > cal.FESTIVE.length || b.offKeys.some((k) => typeof k !== 'string' || !cal.festiveByKey(k))) return { error: 'FIELD' };
            out.offKeys = cal.FESTIVE.map((e) => e.key).filter((k) => b.offKeys.includes(k)); // en el orden del calendario, sin repetidos
        }
        return { value: out };
    }
    // Guarda y dice qué cambió: { settings, changes: [{ field, oldValue, newValue }] } (la ruta lo escribe en el Registro de cambios)
    function saveSettings(clientId, value, by, nowMs) {
        const before = settingsOf(clientId);
        const changes = [];
        const yn = (v) => (v ? 'on' : 'off');
        if (before.stylesOn !== value.stylesOn) changes.push({ field: 'stylesOn', oldValue: yn(before.stylesOn), newValue: yn(value.stylesOn) });
        if (before.phraseOn !== value.phraseOn) changes.push({ field: 'phraseOn', oldValue: yn(before.phraseOn), newValue: yn(value.phraseOn) });
        if (before.userChoice !== value.userChoice) changes.push({ field: 'userChoice', oldValue: yn(before.userChoice), newValue: yn(value.userChoice) });
        if (before.brandMode !== value.brandMode) changes.push({ field: 'brandMode', oldValue: before.brandMode, newValue: value.brandMode });
        if (before.offKeys.join(',') !== value.offKeys.join(',')) changes.push({ field: 'offKeys', oldValue: before.offKeys.join(','), newValue: value.offKeys.join(',') });
        db.prepare(`INSERT INTO celebration_client_settings (client_id, styles_on, phrase_on, user_choice, brand_mode, off_keys, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(client_id) DO UPDATE SET styles_on = excluded.styles_on, phrase_on = excluded.phrase_on, user_choice = excluded.user_choice, brand_mode = excluded.brand_mode, off_keys = excluded.off_keys, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
            .run(clientId, value.stylesOn ? 1 : 0, value.phraseOn ? 1 : 0, value.userChoice ? 1 : 0, value.brandMode, JSON.stringify(value.offKeys), isoNow(nowMs), String(by || '').slice(0, 200));
        return { settings: settingsOf(clientId), changes };
    }

    // ---------- lo que decide cada PERSONA ----------
    const phraseOnOf = (userId) => { const r = db.prepare('SELECT phrase_on FROM celebration_user_prefs WHERE user_id = ?').get(userId); return r ? !!r.phrase_on : true; };
    const setPhraseOn = (userId, on) => {
        db.prepare('INSERT INTO celebration_user_prefs (user_id, phrase_on, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET phrase_on = excluded.phrase_on, updated_at = excluded.updated_at').run(userId, on ? 1 : 0, isoNow());
        return !!on;
    };
    const isHidden = (userId, day) => !!db.prepare('SELECT 1 FROM celebration_phrase_hidden WHERE user_id = ? AND day = ?').get(userId, day);
    function hidePhrase(userId, day) {
        db.prepare('INSERT OR IGNORE INTO celebration_phrase_hidden (user_id, day) VALUES (?, ?)').run(userId, day);
        db.prepare('DELETE FROM celebration_phrase_hidden WHERE user_id = ? AND day < ?').run(userId, cal.addDays(day, -7)); // solo importa el día de hoy; lo viejo se limpia
        return true;
    }
    const showPhrase = (userId, day) => { db.prepare('DELETE FROM celebration_phrase_hidden WHERE user_id = ? AND day = ?').run(userId, day); return true; };

    // ---------- el cuadro de decisiones de UNA persona ----------
    // `user` = { sub, clientId }. Sin negocio (el equipo de SGN) manda lo de fábrica (todo encendido) y la persona decide por sí misma.
    function decisions(user) {
        const biz = settingsOf(user.clientId || null);
        const personStyles = endDatesUsers.festiveOn(user.sub);
        const personPhrase = phraseOnOf(user.sub);
        // «Cada persona puede decidir por sí misma» apagado: todos ven lo que decidió el administrador (lo de la persona no cuenta)
        const stylesOn = biz.stylesOn && (biz.userChoice ? personStyles : true);
        const phraseOn = biz.phraseOn && (biz.userChoice ? personPhrase : true);
        const lock = (bizOn) => (!bizOn ? 'business-off' : (!biz.userChoice ? 'no-choice' : ''));
        return { biz, personStyles, personPhrase, stylesOn, phraseOn, stylesLock: lock(biz.stylesOn), phraseLock: lock(biz.phraseOn) };
    }

    // ---------- las fechas (una vista lista para pintar) ----------
    const L = (o, lang) => (o && (o[lang] || o.es)) || '';
    const designOf = (view) => (view && view.source === 'auto' && OWN_DESIGNS.includes(view.key) ? view.key : 'generic');
    const greetingOf = (view, lang) => {
        const d = designOf(view);
        return d !== 'generic' ? GREETINGS[d][lang] : String(view.headline || view.name || '');
    };
    // Lo que el navegador necesita para vestir el sistema con esta fecha
    function dressOf(view, lang, brandMode) {
        const design = designOf(view);
        return {
            key: String(view.key || ''), source: view.source, design, name: view.name, headline: view.headline || view.name, greeting: greetingOf(view, lang), bg: view.bg, accent: view.accent, art: view.art,
            startDate: view.startDate, endDate: view.endDate, dayIndex: view.dayIndex, days: view.days, unit: view.unit, brandMode,
        };
    }
    // La fecha que cae HOY y que el negocio deja ver (la más específica; si es de las que el negocio apagó, hoy no se viste)
    function platformToday(today, lang, biz) {
        const view = core.platformCurrent(today, lang, true);
        if (!view || !view.active) return null;
        if (view.source === 'auto' && biz.offKeys.includes(view.key)) return null;
        return view;
    }
    // La próxima que EMPIEZA después de hoy, entre las que el negocio deja ver (para la ventanita)
    function nextAfter(today, lang, biz) {
        const tomorrow = cal.addDays(today, 1);
        const cands = [];
        for (const row of core.sgnRows()) { const w = cal.sgnStartAfter(row, tomorrow); if (w) cands.push({ date: w.start, order: 1, view: core.sgnView(row, { ...w, dayIndex: 0 }, lang, today) }); }
        for (const hit of cal.upcomingAuto(tomorrow, 8, [...core.offKeys(), ...biz.offKeys])) if (hit.start >= tomorrow) cands.push({ date: hit.start, order: 2, view: core.autoView({ ...hit, dayIndex: 0 }, lang, today) });
        cands.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
        const c = cands[0];
        return c ? { source: c.view.source, key: c.view.key || '', date: c.date, name: c.view.name } : null;
    }
    // Todas las fechas del calendario de fábrica con su próxima vuelta (para el menú «Estilo» y la pantalla del administrador). `withOff`: incluye las que el negocio apagó (la pantalla del administrador las muestra apagadas).
    function calendarList(today, lang, biz, withOff) {
        const sgnOff = core.offKeys();
        const out = [];
        for (const e of cal.FESTIVE) {
            if (sgnOff.includes(e.key)) continue; // SGN la apagó para toda la plataforma: ya no existe para nadie
            const off = biz.offKeys.includes(e.key);
            if (off && !withOff) continue;
            const y = cal.parts(today).y;
            let w = cal.windowOf(e, y);
            if (w.end < today) w = cal.windowOf(e, y + 1);
            const view = core.autoView({ entry: e, start: w.start, end: w.end, days: w.days, dayIndex: today >= w.start && today <= w.end ? cal.num(today) - cal.num(w.start) + 1 : 0 }, lang, today);
            out.push({ key: e.key, name: view.name, headline: view.headline, greeting: greetingOf(view, lang), design: designOf(view), bg: view.bg, accent: view.accent, art: view.art, start: w.start, end: w.end, days: w.days, unit: e.unit, today: today >= w.start && today <= w.end, off });
        }
        out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.key < b.key ? -1 : 1));
        return out;
    }

    // ---------- «¿qué se viste hoy?»: lo que pide la Web al abrir cualquier pantalla ----------
    function stateFor(user, clientDate, lang, nowMs) {
        lang = langOf(lang);
        const today = base.todayOf(clientDate, nowMs);
        const dec = decisions(user);
        const biz = dec.biz;
        const view = dec.stylesOn ? platformToday(today, lang, biz) : null;
        const celebration = view ? dressOf(view, lang, biz.brandMode) : null;
        // la ventanita («Ver celebración») usa la misma vista que /api/my-dates/today (hero, tradiciones…)
        const out = {
            today, enabled: !!celebration, celebration, view: view ? { ...view, allies: [] } : null,
            next: dec.stylesOn ? nextAfter(today, lang, biz) : null,
            dates: calendarList(today, lang, biz, false),
            flags: {
                stylesOn: dec.personStyles, phraseOn: dec.personPhrase, userChoice: biz.userChoice, brandMode: biz.brandMode,
                bizStylesOn: biz.stylesOn, bizPhraseOn: biz.phraseOn, stylesLock: dec.stylesLock, phraseLock: dec.phraseLock,
            },
            phrase: null,
        };
        if (dec.phraseOn && phrases) {
            const p = phrases.todayFor(today, lang, nowMs);
            if (p && p.phrase) out.phrase = { id: p.phrase.id, text: p.phrase.text, kind: p.phrase.kind, hidden: isHidden(user.sub, today) };
        }
        return out;
    }

    // ---------- la pantalla del administrador ----------
    function adminView(clientId, clientDate, lang, nowMs) {
        lang = langOf(lang);
        const today = base.todayOf(clientDate, nowMs);
        const settings = settingsOf(clientId);
        return { today, settings, dates: calendarList(today, lang, settings, true) };
    }

    // ---------- App 1: «Mis fechas» de hoy respeta los mismos interruptores ----------
    // `data` = lo que contesta /api/my-dates/today ({ today, festiveOn, current, next }). Una fecha PROPIA de la persona no se toca; la festiva o la de SGN sale solo si el negocio y la persona la dejan.
    function adjustMyDatesToday(user, data, clientDate, lang, nowMs) {
        if (!data || typeof data !== 'object') return data;
        lang = langOf(lang);
        const dec = decisions(user);
        const own = data.current && data.current.source === 'own';
        let current = data.current;
        let next = data.next;
        if (!own) {
            // sin interruptor propio de la persona (el administrador decide por todos) ⇒ sale aunque ella lo hubiera apagado; si algo lo apaga ⇒ no sale
            const hit = dec.stylesOn ? platformToday(data.today || base.todayOf(clientDate, nowMs), lang, dec.biz) : null;
            current = hit || null;
        }
        if (next && next.source === 'auto' && dec.biz.offKeys.includes(next.key)) next = null;
        return { ...data, current, next, celebration: { on: dec.stylesOn, phrase: dec.phraseOn, brandMode: dec.biz.brandMode } };
    }

    return {
        DEFAULTS, OWN_DESIGNS, GREETINGS, BRAND_MODES,
        settingsOf, readSettingsInput, saveSettings, phraseOnOf, setPhraseOn, isHidden, hidePhrase, showPhrase, decisions,
        stateFor, adminView, adjustMyDatesToday,
        setStylesOn: (userId, on) => endDatesUsers.setFestiveOn(userId, on),
    };
};
