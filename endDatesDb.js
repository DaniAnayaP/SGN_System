'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES (App 2) · lo que cada PERSONA ve en el encabezado de «Servicios» y en «Fechas especiales» (Daniel, 2026-12-16; maqueta «Servicios con encabezado festivo»).
// Pieza 1: el calendario festivo AUTOMÁTICO de México (endDatesCalendar.js) y las fechas PROPIAS de la persona. Pieza 2: las fechas de la PLATAFORMA que crea el equipo de SGN (endDatesPlatformDb.js) y las festivas que SGN apagó.
// Pieza 3: las fechas de SGN de UN servicio (level 'service'): salen en la tarjeta de ese servicio y al abrirlo, no en el encabezado general; mismas reglas de ventana, y el interruptor «Fechas festivas automáticas» de la persona también las apaga.
// Pieza 4: las fechas de los ALIADOS (level 'ally'): salen en la tarjeta de ese aliado y en su apartado de «Mis aliados» (solo para quien lo tiene como aliado), y si el plan del aliado lo permite también en «Fechas especiales»
// de la persona. Nunca salen sin la aprobación de SGN ni si el negocio dejó de estar disponible. El interruptor «Fechas festivas automáticas» NO las apaga en el apartado del aliado (es la voz del negocio que la persona eligió),
// pero sí las quita de la lista «Fechas especiales».
//
//   umbral_person_dates       las fechas que la persona se pone a sí misma (cumpleaños de la empresa, arranque de metas…): título, mensaje, estilo y cuándo cae (cada año, cada mes o una sola vez).
//   umbral_person_date_prefs  su interruptor «Fechas festivas automáticas» (encendido de inicio).
//   umbral_date_reminders     los «Recordarme» de «Ver celebración»: un aviso en la campana ese día (nada de mensajes de texto ni de correo).
//
// REGLAS:
//   · Lo que pone la persona es SUYO: solo ella lo ve (ni SGN ni los negocios). Va escapado al dibujarlo y nunca lleva números largos (tarjetas o cuentas).
//   · «Hoy» gana la fecha PROPIA de la persona («si un día tiene fecha personalizada, se muestra la tuya»); después la que PUBLICÓ SGN para toda la plataforma; después la festiva de fábrica (si SGN no la apagó). Sin ninguna, el encabezado es el de siempre.
//   · El interruptor «Fechas festivas automáticas» de la persona apaga las festivas de fábrica Y las de la plataforma; sus fechas propias siguen.
//   · «Hoy» es el día del CELULAR de la persona (la app manda su fecha local; el servidor solo la acepta si está a un día de la hora de la Ciudad de México; si no, usa la de la Ciudad de México).
//   · Son CAPTURAS de la persona: se borran con ella (ON DELETE CASCADE) y con el Reinicio del Sistema.
// Novedades (Daniel, 2026-12-16/17): en la App 2 la persona SOLO VE las fechas (festivas, de SGN, de un servicio y de sus aliados): no programa ni configura nada. Por eso las fechas propias, el interruptor «Fechas festivas
// automáticas» y «Recordarme» quedan APAGADOS (sin borrar nada: las tablas siguen ahí). Con SGN_PERSON_DATES_EDIT=1 vuelven a funcionar tal cual (las pruebas viejas lo usan). La fecha que empieza queda como registro en «Actividad».
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');

const NAME_MAX = 60;
const MSG_MAX = 140;
const OWN_MAX = 30;
const LIST_FESTIVE = 6;
const REMIND_DAYS = 3; // un recordatorio se ve en la campana ese día y los 2 siguientes
const DAY_MS = 86400000;
const MX_OFFSET_MS = 6 * 3600 * 1000; // la Ciudad de México es UTC-6 todo el año

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const mxToday = (ms = Date.now()) => new Date(ms - MX_OFFSET_MS).toISOString().slice(0, 10);
// El «hoy» de la persona: su fecha local si viene y está a un día de la de la Ciudad de México; si no, la de la Ciudad de México
const todayOf = (clientDate, ms = Date.now()) => {
    const base = mxToday(ms);
    if (!cal.isDate(clientDate)) return base;
    return Math.abs(cal.num(clientDate) - cal.num(base)) <= 1 ? clientDate : base;
};
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
// ¿La persona puede poner fechas propias, apagar las festivas y pedir recordatorios? (apagado de inicio: solo ve)
const personEdit = () => process.env.SGN_PERSON_DATES_EDIT === '1';

module.exports = function createEndDatesDb(db, { endPersons, platform, allies } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_person_dates (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            message    TEXT NOT NULL DEFAULT '',
            style      TEXT NOT NULL DEFAULT 'celebracion',
            repeat     TEXT NOT NULL DEFAULT 'yearly',
            month      INTEGER NOT NULL DEFAULT 0,
            day        INTEGER NOT NULL DEFAULT 1,
            year       INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_person_dates ON umbral_person_dates (person_id, id);
        CREATE TABLE IF NOT EXISTS umbral_person_date_prefs (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            festive_on INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS umbral_date_reminders (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            source     TEXT NOT NULL,
            ref        TEXT NOT NULL,
            remind_on  TEXT NOT NULL,
            created_at TEXT NOT NULL,
            UNIQUE (person_id, source, ref, remind_on)
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_date_reminders ON umbral_date_reminders (person_id, remind_on);
    `);

    // ---------- interruptor «Fechas festivas automáticas» ----------
    const festiveOn = (personId) => { if (!personEdit()) return true; const r = db.prepare('SELECT festive_on FROM umbral_person_date_prefs WHERE person_id = ?').get(personId); return r ? !!r.festive_on : true; };
    const setFestiveOn = (personId, on) => {
        db.prepare('INSERT INTO umbral_person_date_prefs (person_id, festive_on, updated_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET festive_on = excluded.festive_on, updated_at = excluded.updated_at').run(personId, on ? 1 : 0, isoNow());
        return !!on;
    };

    // ---------- fechas PROPIAS ----------
    const ownRow = (r) => ({ id: r.id, name: r.name, message: r.message, style: r.style, repeat: r.repeat, month: r.month, day: r.day, year: r.year });
    const listOwnRows = (personId) => (!personEdit() ? [] : db.prepare('SELECT * FROM umbral_person_dates WHERE person_id = ? ORDER BY id').all(personId).map(ownRow));
    const getOwnRow = (personId, id) => { if (!personEdit()) return null; const r = db.prepare('SELECT * FROM umbral_person_dates WHERE person_id = ? AND id = ?').get(personId, Number(id) || 0); return r ? ownRow(r) : null; };
    // Lo que manda la app: { name, message?, style, repeat, date:'AAAA-MM-DD' } → { value } o { error }
    function readOwnInput(body) {
        const b = body && typeof body === 'object' ? body : {};
        if (typeof b.name !== 'string') return { error: 'NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > NAME_MAX || looksLikeLongNumber(name)) return { error: 'NAME' };
        let message = '';
        if (b.message != null && b.message !== '') {
            if (typeof b.message !== 'string') return { error: 'MESSAGE' };
            message = oneLine(b.message);
            if (chars(message) > MSG_MAX || looksLikeLongNumber(message)) return { error: 'MESSAGE' };
        }
        const style = String(b.style || '');
        if (!cal.STYLE_IDS.includes(style)) return { error: 'STYLE' };
        const repeat = String(b.repeat || '');
        if (!cal.REPEATS.includes(repeat)) return { error: 'REPEAT' };
        if (!cal.isDate(b.date)) return { error: 'DATE' };
        const p = cal.parts(b.date);
        const value = { name, message, style, repeat, day: p.d, month: repeat === 'monthly' ? 0 : p.m, year: repeat === 'once' ? p.y : 0 };
        const bad = cal.ownShapeError(value);
        return bad ? { error: bad } : { value };
    }
    function createOwn(personId, value) {
        if (!personEdit()) return { error: 'DISABLED' };
        const n = db.prepare('SELECT COUNT(*) AS n FROM umbral_person_dates WHERE person_id = ?').get(personId).n;
        if (n >= OWN_MAX) return { error: 'LIMIT' };
        const now = isoNow();
        const info = db.prepare('INSERT INTO umbral_person_dates (person_id, name, message, style, repeat, month, day, year, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(personId, value.name, value.message, value.style, value.repeat, value.month, value.day, value.year, now, now);
        return { date: getOwnRow(personId, info.lastInsertRowid) };
    }
    function updateOwn(personId, id, value) {
        if (!personEdit()) return { error: 'DISABLED' };
        if (!getOwnRow(personId, id)) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE umbral_person_dates SET name = ?, message = ?, style = ?, repeat = ?, month = ?, day = ?, year = ?, updated_at = ? WHERE person_id = ? AND id = ?')
            .run(value.name, value.message, value.style, value.repeat, value.month, value.day, value.year, isoNow(), personId, Number(id));
        db.prepare("DELETE FROM umbral_date_reminders WHERE person_id = ? AND source = 'own' AND ref = ?").run(personId, String(Number(id))); // cambió el día: el recordatorio viejo ya no vale
        return { date: getOwnRow(personId, id) };
    }
    function deleteOwn(personId, id) {
        if (!personEdit()) return { error: 'DISABLED' };
        if (!getOwnRow(personId, id)) return { error: 'NOT_FOUND' };
        db.prepare("DELETE FROM umbral_date_reminders WHERE person_id = ? AND source = 'own' AND ref = ?").run(personId, String(Number(id)));
        db.prepare('DELETE FROM umbral_person_dates WHERE person_id = ? AND id = ?').run(personId, Number(id));
        return { ok: true };
    }
    // Para la pantalla de editar: una fecha de ejemplo «completa» (el input de fecha del celular necesita año, mes y día)
    const dateText = (row, today) => {
        const p = cal.parts(today);
        if (row.repeat === 'once') return cal.ymd(row.year, row.month, row.day);
        if (row.repeat === 'monthly') return cal.ymd(p.y, p.m, Math.min(row.day, cal.daysInMonth(p.y, p.m)));
        return cal.ymd(p.y, row.month, Math.min(row.day, cal.daysInMonth(p.y, row.month)));
    };

    // ---------- lo que se dibuja ----------
    const L = (o, lang) => (o && (o[lang] || o.es)) || '';
    const lookOf = (style, over) => { const s = cal.STYLES[style] || cal.STYLES.celebracion; return { style, bg: (over && over.bg) || s.bg, accent: (over && over.accent) || s.accent, art: (over && over.art) || s.art }; };
    // Una fecha festiva ya «lista para pintar»
    function autoView(hit, lang, today) {
        const e = hit.entry;
        const head = hit.dayIndex === 1 && e.headStart ? L(e.headStart, lang) : L(e.head, lang);
        return {
            source: 'auto', key: e.key, name: L(e.name, lang), headline: head, tagline: L(e.tag, lang), message: L(e.blurb, lang),
            ...lookOf(e.style, e), startDate: hit.start, endDate: hit.end, dayIndex: hit.dayIndex, days: hit.days, unit: e.unit, active: today >= hit.start && today <= hit.end,
            traditions: e.trad.map((x) => ({ icon: x.icon, title: L(x.title, lang), text: L(x.text, lang) })),
        };
    }
    function ownView(row, date, today) {
        return {
            source: 'own', id: row.id, name: row.name, headline: row.name, tagline: row.message, message: row.message, ...lookOf(row.style), startDate: date, endDate: date, dayIndex: 1, days: 1, unit: 'day',
            active: date === today, repeat: row.repeat, traditions: [],
        };
    }
    const ownHitsOn = (personId, date) => listOwnRows(personId).filter((r) => cal.ownOccursOn(r, date)).sort((a, b) => b.id - a.id);

    // ---------- lo que pone SGN para toda la plataforma (endDatesPlatformDb.js) ----------
    const offKeys = () => (platform ? platform.offKeys() : []);
    const sgnRows = () => (platform ? platform.published() : []);
    // Un texto de la fecha de SGN en el idioma de la persona; si falta, el español
    const sgnText = (row, lang, field) => (row.texts[lang] && row.texts[lang][field]) || row.texts.es[field] || '';
    function sgnView(row, w, lang, today) {
        const svc = row.level === 'service' && platform && platform.serviceNames[row.target] ? { service: row.target, serviceName: platform.serviceNames[row.target][lang] || platform.serviceNames[row.target].es } : {};
        const traditions = row.blocks.traditions ? row.traditions.map((x) => { const own = x[lang] && x[lang].title ? x[lang] : x.es; return { icon: x.icon, title: own.title, text: own.text }; }) : [];
        return {
            source: 'sgn', key: String(row.id), name: sgnText(row, lang, 'title'), headline: sgnText(row, lang, 'title'), tagline: sgnText(row, lang, 'subtitle'), message: sgnText(row, lang, 'explain'), button: sgnText(row, lang, 'button'),
            ...lookOf(row.style), startDate: w.start, endDate: w.end, dayIndex: w.dayIndex || 0, days: w.days, unit: 'day', active: today >= w.start && today <= w.end,
            counter: row.blocks.counter, share: row.blocks.share, traditions, ...svc,
        };
    }
    // Las fechas de SGN que caen en `date`, la más específica primero (ventana más corta; a igualdad, la que empezó después; a igualdad, la más nueva)
    const hitsOf = (rows, date) => rows.map((row) => ({ row, w: cal.sgnActiveOn(row, date) })).filter((h) => h.w)
        .sort((a, b) => (a.w.days - b.w.days) || (a.w.start < b.w.start ? 1 : a.w.start > b.w.start ? -1 : 0) || (b.row.id - a.row.id));
    const sgnHitsOn = (date) => hitsOf(sgnRows(), date);
    // Las fechas de SGN de cada SERVICIO que caen hoy: { finance: vista, … } (si un servicio tiene varias, la más específica)
    function servicesOn(today, lang) {
        const out = {};
        for (const h of hitsOf(platform ? platform.publishedService() : [], today)) if (!out[h.row.target]) out[h.row.target] = sgnView(h.row, h.w, lang, today);
        return out;
    }
    // Lo que se ve HOY para quien no tiene fecha propia: la de SGN si hay, si no la festiva de fábrica
    function platformCurrent(today, lang, withFestive) {
        const s = sgnHitsOn(today)[0];
        if (s) return sgnView(s.row, s.w, lang, today);
        const hit = withFestive ? cal.activeAuto(today, offKeys())[0] : null;
        return hit ? autoView(hit, lang, today) : null;
    }

    // ---------- las fechas de los ALIADOS de esta persona ----------
    // `net` = { allies: [{ linkId, clientId, name, logoUrl, primary }] }: los negocios que la persona tiene y que SIGUEN disponibles (lo arma la ruta con ecApi). Sin `net`, no hay aliados.
    const allyList = (net) => (net && Array.isArray(net.allies) ? net.allies : []);
    const allyView = (row, w, lang, today, a) => {
        const perms = allies ? allies.permsOfClient(a.clientId) : null;
        return { ...sgnView(row, w, lang, today), source: 'ally', ally: String(a.linkId), allyName: a.name, allyColor: a.primary || '', logoUrl: perms && perms.logo ? a.logoUrl || '' : '' };
    };
    // Las fechas de aliado de esta persona que caen en `date`: { [linkId]: vista } (si un aliado tiene varias, la más específica)
    function alliesOn(net, today, lang) {
        const out = {};
        if (!platform || !allyList(net).length) return out;
        const rows = platform.publishedAlly();
        for (const a of allyList(net)) {
            const h = hitsOf(rows.filter((r) => r.target === String(a.clientId)), today)[0];
            if (h) out[String(a.linkId)] = allyView(h.row, h.w, lang, today, a);
        }
        return out;
    }
    // La fecha de aliado que `ref` nombra, solo si la persona tiene a ese aliado y sigue disponible: { row, a } o null
    function allyRowFor(net, ref) {
        const row = platform ? platform.get(ref) : null;
        if (!row || row.level !== 'ally' || row.status !== 'published' || row.review !== 'approved') return null;
        const a = allyList(net).find((x) => String(x.clientId) === row.target);
        return a ? { row, a } : null;
    }

    // «Hoy»: lo que va en el encabezado de Servicios, y la «Próxima» fecha
    const RECENT_DAYS = 7; // los días de atrás que enseña «Antes» en Novedades
    function todayFor(personId, clientDate, lang, nowMs, net) {
        const today = todayOf(clientDate, nowMs); lang = langOf(lang);
        const on = festiveOn(personId);
        const own = ownHitsOn(personId, today);
        let current = null;
        if (own.length) current = ownView(own[0], today, today);
        else if (on) current = platformCurrent(today, lang, true);
        // la próxima: la que EMPIEZA más cerca después de hoy (propia o festiva)
        const tomorrow = cal.addDays(today, 1); const cands = [];
        for (const r of listOwnRows(personId)) { const d = cal.ownNextOn(r, tomorrow); if (d) cands.push({ date: d, order: 0, view: ownView(r, d, today) }); }
        if (on) {
            for (const row of sgnRows()) { const w = cal.sgnStartAfter(row, tomorrow); if (w) cands.push({ date: w.start, order: 1, view: sgnView(row, { ...w, dayIndex: 0 }, lang, today) }); }
            for (const hit of cal.upcomingAuto(tomorrow, 8, offKeys())) if (hit.start >= tomorrow) cands.push({ date: hit.start, order: 2, view: autoView({ ...hit, dayIndex: 0 }, lang, today) });
        }
        cands.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
        const next = cands[0] ? { source: cands[0].view.source, key: cands[0].view.key || '', id: cands[0].view.id || 0, date: cands[0].date, name: cands[0].view.name } : null;
        // «Antes» de Novedades (2026-12-20): la celebración de la plataforma de cada uno de los últimos 7 días (solo lo que ya pasó; nada propio ni de aliados)
        const recent = [];
        if (on) for (let i = 1; i <= RECENT_DAYS; i += 1) { const date = cal.addDays(today, -i); const v = platformCurrent(date, lang, true); if (v) recent.push({ date, source: v.source, key: v.key || '', name: v.name, dayIndex: v.dayIndex, days: v.days, unit: v.unit }); }
        return { today, festiveOn: on, current, next, recent, services: on ? servicesOn(today, lang) : {}, allies: alliesOn(net, today, lang) };
    }
    // «Fechas especiales»: el interruptor, sus fechas y las próximas festivas
    function listFor(personId, clientDate, lang, nowMs, net) {
        const today = todayOf(clientDate, nowMs); lang = langOf(lang);
        const on = festiveOn(personId);
        const own = listOwnRows(personId).map((r) => ({ ...r, date: dateText(r, today), next: cal.ownNextOn(r, today), look: lookOf(r.style) }))
            .sort((a, b) => ((a.next || '9999') < (b.next || '9999') ? -1 : (a.next || '9999') > (b.next || '9999') ? 1 : a.id - b.id));
        const tomorrow = cal.addDays(today, 1);
        const mark = (x) => ({ ...x, today: today >= x.start && today <= x.end, tomorrow: x.start === tomorrow });
        // las de aliados salen aquí solo si el plan del aliado lo permite («Salir en Ver celebración global»), con el nombre del aliado
        const allyItems = on && platform ? platform.publishedAlly().map((row) => ({ row, a: allyList(net).find((x) => String(x.clientId) === row.target) })).filter((x) => x.a && allies && allies.permsOfClient(x.a.clientId).global)
            .map(({ row, a }) => ({ row, a, w: cal.sgnUpcoming(row, today) })).filter((x) => x.w)
            .map(({ row, a, w }) => ({ ...mark({ source: 'ally', key: String(row.id), name: sgnText(row, lang, 'title'), start: w.start, end: w.end, days: w.days }), allyName: a.name })) : [];
        const festive = on ? [
            ...cal.upcomingAuto(today, LIST_FESTIVE, offKeys()).map((h) => mark({ source: 'auto', key: h.entry.key, name: L(h.entry.name, lang), start: h.start, end: h.end, days: h.days })),
            ...sgnRows().map((row) => ({ row, w: cal.sgnUpcoming(row, today) })).filter((x) => x.w).map(({ row, w }) => mark({ source: 'sgn', key: String(row.id), name: sgnText(row, lang, 'title'), start: w.start, end: w.end, days: w.days })),
            ...allyItems,
        ].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.days - b.days)).slice(0, LIST_FESTIVE) : [];
        return { today, festiveOn: on, own, festive, limits: { nameMax: NAME_MAX, messageMax: MSG_MAX, max: OWN_MAX }, styles: cal.STYLE_IDS.map((id) => ({ id, ...cal.STYLES[id] })) };
    }

    // «Ver celebración»: el detalle de una fecha (festiva o propia) y si la persona pidió que se lo recuerden
    function remindTarget(source, ref, row, today) {
        const from = cal.addDays(today, 1);
        if (source === 'auto') { const e = cal.festiveByKey(ref); return e ? cal.nextStart(e, from).start : ''; }
        if (source === 'sgn' || source === 'ally') { const w = row ? cal.sgnStartAfter(row, from) : null; return w ? w.start : ''; }
        return row ? cal.ownNextOn(row, from) : '';
    }
    function celebration(personId, source, ref, clientDate, lang, nowMs, net) {
        const today = todayOf(clientDate, nowMs); lang = langOf(lang);
        let view; let row = null;
        if (source === 'auto') {
            const e = cal.festiveByKey(String(ref || ''));
            if (!e || offKeys().includes(e.key)) return { error: 'NOT_FOUND' };
            const act = cal.activeAuto(today, offKeys()).find((h) => h.entry.key === e.key);
            const w = act || { ...cal.nextStart(e, today), entry: e, dayIndex: 0 };
            view = autoView({ entry: e, start: w.start, end: w.end, days: w.days, dayIndex: act ? act.dayIndex : 0 }, lang, today);
        } else if (source === 'sgn') {
            row = platform ? platform.get(ref) : null;
            if (!row || row.status !== 'published' || row.level === 'ally') return { error: 'NOT_FOUND' }; // las de un aliado solo se abren como source 'ally' (y solo quien lo tiene como aliado)
            const act = cal.sgnActiveOn(row, today);
            const w = act || cal.sgnUpcoming(row, today) || cal.sgnWindow(row, 0); // una fecha «una vez» que ya pasó se ve con sus días
            view = sgnView(row, { ...w, dayIndex: act ? act.dayIndex : 0 }, lang, today);
        } else if (source === 'ally') {
            const found = allyRowFor(net, ref);
            if (!found) return { error: 'NOT_FOUND' };
            row = found.row;
            const act = cal.sgnActiveOn(row, today);
            const w = act || cal.sgnUpcoming(row, today) || cal.sgnWindow(row, 0);
            view = allyView(row, { ...w, dayIndex: act ? act.dayIndex : 0 }, lang, today, found.a);
        } else if (source === 'own') {
            row = getOwnRow(personId, ref);
            if (!row) return { error: 'NOT_FOUND' };
            const next = cal.ownOccursOn(row, today) ? today : cal.ownNextOn(row, today);
            view = ownView(row, next || today, today);
            view.dayIndex = cal.ownOccursOn(row, today) ? 1 : 0;
        } else return { error: 'NOT_FOUND' };
        const date = remindTarget(source, String(ref), row, today);
        const on = !!date && !!db.prepare('SELECT 1 FROM umbral_date_reminders WHERE person_id = ? AND source = ? AND ref = ? AND remind_on = ?').get(personId, source, String(ref), date);
        return { today, celebration: { ...view, allies: [] }, remind: personEdit() && date ? { date, on } : null, festiveOn: festiveOn(personId) };
    }
    function setReminder(personId, source, ref, on, clientDate, nowMs, net) {
        if (!personEdit()) return { error: 'DISABLED' };
        const today = todayOf(clientDate, nowMs);
        let row = null;
        if (source === 'auto') { const e = cal.festiveByKey(String(ref || '')); if (!e || offKeys().includes(e.key)) return { error: 'NOT_FOUND' }; }
        else if (source === 'sgn') { row = platform ? platform.get(ref) : null; if (!row || row.status !== 'published' || row.level === 'ally') return { error: 'NOT_FOUND' }; }
        else if (source === 'ally') { const found = allyRowFor(net, ref); if (!found) return { error: 'NOT_FOUND' }; row = found.row; }
        else if (source === 'own') { row = getOwnRow(personId, ref); if (!row) return { error: 'NOT_FOUND' }; }
        else return { error: 'NOT_FOUND' };
        const date = remindTarget(source, String(ref), row, today);
        if (!date) return { error: 'NO_DATE' };
        db.prepare("DELETE FROM umbral_date_reminders WHERE person_id = ? AND remind_on < ?").run(personId, cal.addDays(today, -30)); // los viejos se van solos
        if (on) db.prepare('INSERT OR IGNORE INTO umbral_date_reminders (person_id, source, ref, remind_on, created_at) VALUES (?, ?, ?, ?, ?)').run(personId, source, String(ref), date, isoNow());
        else db.prepare('DELETE FROM umbral_date_reminders WHERE person_id = ? AND source = ? AND ref = ? AND remind_on = ?').run(personId, source, String(ref), date);
        return { remind: { date, on: !!on } };
    }
    // Los avisos de la campana: los recordatorios que ya llegaron (el día y los 2 siguientes). Texto en los dos idiomas: la app escoge.
    // `net` = los aliados de la persona que siguen disponibles (la ruta lo arma con ecApi.viewOfClient); sin él se usa solo su lista de ligas
    function noticesFor(personId, nowMs, net) {
        if (!personEdit()) return [];
        const today = mxToday(nowMs);
        const rows = db.prepare('SELECT id, source, ref, remind_on FROM umbral_date_reminders WHERE person_id = ? AND remind_on <= ? AND remind_on >= ? ORDER BY remind_on DESC LIMIT 20').all(Number(personId) || 0, today, cal.addDays(today, -(REMIND_DAYS - 1)));
        const out = [];
        for (const r of rows) {
            let nameEs; let nameEn;
            if (r.source === 'auto') { const e = cal.festiveByKey(r.ref); if (!e || offKeys().includes(e.key)) continue; nameEs = e.name.es; nameEn = e.name.en; }
            else if (r.source === 'sgn') { const s = platform ? platform.get(r.ref) : null; if (!s || s.status !== 'published' || s.level === 'ally') continue; nameEs = sgnText(s, 'es', 'title'); nameEn = sgnText(s, 'en', 'title'); }
            else if (r.source === 'ally') {
                const s = platform ? platform.get(r.ref) : null;
                if (!s || s.level !== 'ally' || s.status !== 'published' || s.review !== 'approved') continue;
                const mine = net && Array.isArray(net.allies) ? net.allies.some((a) => String(a.clientId) === s.target) : !!endPersons && endPersons.listLinks(personId).some((l) => String(l.clientId) === s.target);
                if (!mine) continue;
                nameEs = sgnText(s, 'es', 'title'); nameEn = sgnText(s, 'en', 'title');
            }
            else { const o = getOwnRow(personId, r.ref); if (!o) continue; nameEs = o.name; nameEn = o.name; }
            out.push({ key: `dates:${r.id}`, source: 'dates', kind: 'reminder', at: `${r.remind_on}T06:00:00Z`, nameEs, nameEn });
        }
        return out;
    }
    // Los avisos de CELEBRACIONES QUE EMPIEZAN (Daniel, 2026-12-17: «todas las novedades deben llegar como notificaciones»): la fecha festiva o de SGN que empezó hoy o ayer, UNA vez (el día en que empieza; si dura varios días no se
    // repite cada día). Respeta el interruptor «Fechas festivas automáticas» de la persona. Llega a las 8:00 del teléfono (`at`), así que `toIso` lo pone quien llama (endNewsTime.js). Texto en los dos idiomas: la app escoge.
    function startedFor(personId, today, toIso, nowMs) {
        if (!festiveOn(personId)) return [];
        const out = [];
        for (let i = 0; i < 2; i += 1) {
            const date = cal.addDays(today, -i);
            const es = platformCurrent(date, 'es', true);
            if (!es || es.startDate !== date) continue; // solo el día en que empieza
            const en = platformCurrent(date, 'en', true);
            const at = toIso(date);
            if (Date.parse(at) > nowMs) continue;
            out.push({ key: `dates:start:${es.source}-${es.key}-${es.startDate}`, source: 'dates', kind: 'started', at, date, nameEs: es.name, nameEn: en ? en.name : es.name, tagEs: es.tagline || '', tagEn: en ? en.tagline || '' : '', days: es.days || 1 });
        }
        return out;
    }
    // La lista de la pantalla «Fechas especiales» de la Web (SGN): sus fechas y las festivas de fábrica, cada una con su ventana (la de hoy, la próxima o, si ya pasó, la última) y su estado.
    // Estado de una fecha de SGN: draft · active (publicada y hoy cae) · scheduled (publicada, falta) · ended (una vez, ya pasó). De fábrica: active · scheduled · off.
    function adminList(nowMs) {
        const today = mxToday(nowMs); const tomorrow30 = cal.addDays(today, 30); const off = offKeys();
        const rows = [];
        if (platform) platform.purgeOrphanAllies(); // los negocios que ya no existen se llevan sus fechas
        for (const row of platform ? platform.list() : []) {
            const act = cal.sgnActiveOn(row, today);
            const w = act || cal.sgnUpcoming(row, today) || cal.sgnWindow(row, 0);
            const state = row.level === 'ally' && allies ? allies.stateOf(row, today) : row.status !== 'published' ? 'draft' : act ? 'active' : cal.sgnUpcoming(row, today) ? 'scheduled' : 'ended';
            const tgt = row.level === 'service' && platform ? platform.serviceNames[row.target] : row.level === 'ally' && allies ? { es: allies.clientName(row.target), en: allies.clientName(row.target) } : null;
            rows.push({ kind: 'sgn', id: row.id, key: String(row.id), level: row.level, target: row.target, targetEs: tgt ? tgt.es : '', targetEn: tgt ? tgt.en : '', nameEs: row.texts.es.title, nameEn: row.texts.en.title || row.texts.es.title, repeat: row.repeat, style: row.style, status: row.status, state, start: w.start, end: w.end, days: w.days, createdAt: row.createdAt, updatedAt: row.updatedAt,
                review: row.review, reviewNote: row.reviewNote, byAlly: row.byAlly, plan: row.level === 'ally' && allies ? allies.clientPlan(row.target) : '' });
        }
        for (const e of cal.FESTIVE) {
            const act = cal.activeAuto(today).find((h) => h.entry.key === e.key);
            const w = act || cal.nextStart(e, today);
            const isOff = off.includes(e.key);
            rows.push({ kind: 'factory', id: 0, key: e.key, level: 'platform', target: '', targetEs: '', targetEn: '', nameEs: e.name.es, nameEn: e.name.en, repeat: 'yearly', style: e.style, status: isOff ? 'off' : 'on', state: isOff ? 'off' : act ? 'active' : 'scheduled', start: w.start, end: w.end, days: w.days, createdAt: '', updatedAt: '' });
        }
        rows.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.kind === b.kind ? a.key.localeCompare(b.key) : a.kind === 'sgn' ? -1 : 1));
        const live = rows.filter((r) => ['active', 'scheduled'].includes(r.state));
        const current = platformCurrent(today, 'es', true);
        const counts = {
            published: rows.filter((r) => r.kind === 'sgn' && r.status === 'published' && r.level !== 'ally').length, drafts: rows.filter((r) => r.state === 'draft').length,
            pending: rows.filter((r) => r.level === 'ally' && r.state === 'pending').length, // las fechas de aliados que esperan la aprobación de SGN
            factoryOn: rows.filter((r) => r.kind === 'factory' && r.status === 'on').length, factoryOff: rows.filter((r) => r.kind === 'factory' && r.status === 'off').length,
            next30: live.filter((r) => r.end >= today && r.start <= tomorrow30).length,
            // cuántos servicios ya tienen alguna fecha propia programada (de los siete)
            servicesWith: new Set(rows.filter((r) => r.kind === 'sgn' && r.level === 'service' && r.status === 'published').map((r) => r.target)).size,
            servicesTotal: platform ? platform.services.length : 0,
        };
        const en = platformCurrent(today, 'en', true);
        return { today, rows, counts, current: current ? { source: current.source, key: current.key, nameEs: current.name, nameEn: en ? en.name : current.name, dayIndex: current.dayIndex, days: current.days, start: current.startDate, end: current.endDate } : null };
    }
    // Los dos nombres (español e inglés) de la fecha que se ve hoy: para dejarla como registro en «Actividad» (el idioma lo pone la página al leerla)
    function namesOf(source, key) {
        if (source === 'auto') { const e = cal.festiveByKey(String(key || '')); return e ? { es: e.name.es, en: e.name.en } : null; }
        if (source === 'sgn') { const row = platform ? platform.get(key) : null; return row && row.status === 'published' && row.level !== 'ally' ? { es: sgnText(row, 'es', 'title'), en: sgnText(row, 'en', 'title') || sgnText(row, 'es', 'title') } : null; }
        return null;
    }
    // Borrar la cuenta: sus filas se van con ON DELETE CASCADE; el enganche es por si una base vieja no tuviera activas las llaves foráneas
    const deleteAllOf = (personId) => {
        db.prepare('DELETE FROM umbral_date_reminders WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM umbral_person_date_prefs WHERE person_id = ?').run(personId);
        return db.prepare('DELETE FROM umbral_person_dates WHERE person_id = ?').run(personId);
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    // Las piezas de dibujo y de ventanas que reutiliza «Mis fechas» del EQUIPO (endDatesUsersDb.js): mismas vistas, otra dueña de las fechas propias
    const core = { L, lookOf, autoView, ownView, sgnView, sgnText, sgnRows, hitsOf, platformCurrent, offKeys, dateText };
    return { core, personEdit, namesOf, festiveOn, setFestiveOn, adminList, readOwnInput, createOwn, updateOwn, deleteOwn, getOwnRow, listOwnRows, todayFor, listFor, startedFor, celebration, setReminder, noticesFor, deleteAllOf, allyView, limits: { NAME_MAX, MSG_MAX, OWN_MAX } };
};
module.exports.todayOf = todayOf;
module.exports.mxToday = mxToday;
module.exports.limits = { NAME_MAX, MSG_MAX, OWN_MAX };
