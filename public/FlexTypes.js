// ---------------------------------------------------------------------------
// «Tipo de dato» de una columna de Registros Información (Daniel, 2026-12-03, «Sí a las recomendaciones»): cómo se LEE lo que trae la columna.
// El tipo no reescribe nada de lo guardado: solo decide cómo se lee un valor al mostrarlo, filtrarlo, sumarlo, ordenarlo y bajarlo a Excel.
//   Automático (sin tipo)  → como siempre (no se llama a nada de aquí).
//   Texto                  → todo se lee como texto (un código «00123» no es un número ni una fecha).
//   Número                 → «$1,234.50», «1.234,50», «(12)», «12%» (= 0.12) se leen como número.
//   Fecha / Fecha y hora   → AAAA-MM-DD, día/mes/año (18/11/2026), «18-nov-2026», «18 de noviembre de 2026» (+ hora). El día va primero.
//   Hora                   → 14:30, 2:30 PM, o la hora de una fecha con hora.
// Lo que sí se puede leer se escribe siempre igual: número, «AAAA-MM-DD», «AAAA-MM-DD HH:MM[:SS]» o «HH:MM[:SS]». Lo que no se puede leer se queda tal cual venía (la pantalla lo pone en gris y no se suma).
// Un solo archivo para el servidor (require) y para la pantalla (window.FlexTypes).
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FlexTypes = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    const TYPES = ['text', 'number', 'date', 'datetime', 'time'];
    const pad = (n) => String(n).padStart(2, '0');
    const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const MONTHS = {
        ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3, abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6,
        jul: 7, julio: 7, july: 7, ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, set: 9, septiembre: 9, setiembre: 9, september: 9, oct: 10, octubre: 10, october: 10,
        nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12,
    };
    const empty = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

    // ---- número ----
    function readNumber(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : null;
        if (typeof v !== 'string') return null;
        let s = v.trim();
        if (!s) return null;
        let neg = false;
        if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
        let pct = false;
        if (s.endsWith('%')) { pct = true; s = s.slice(0, -1).trim(); }
        const money = /^(?:US\$|MX\$|\$|€)\s*/i;
        s = s.replace(money, '').replace(/\s*(?:USD|MXN|EUR)$/i, '');
        if (s[0] === '-' || s[0] === '+') { if (s[0] === '-') neg = !neg; s = s.slice(1).trim(); s = s.replace(money, ''); }
        if (!s) return null;
        let digits;
        if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) digits = s.replace(/,/g, ''); // 1,234.50
        else if (/^\d+(\.\d+)?$/.test(s)) digits = s; // 1234.5
        else if (/^\d{1,3}(\.\d{3})*,\d+$/.test(s)) digits = s.replace(/\./g, '').replace(',', '.'); // 1.234,50 y 12,5
        else if (/^\d+(\.\d+)?[eE][-+]?\d+$/.test(s)) digits = s;
        else return null;
        let n = Number(digits);
        if (!Number.isFinite(n)) return null;
        if (pct) n = Number((n / 100).toPrecision(12));
        return neg ? -n : n;
    }

    // ---- fecha y hora ----
    const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const daysIn = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    const year2 = (y) => (y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y);
    function clock(h, mi, se, ap) {
        let hh = Number(h); const mm = Number(mi); const ss = se === undefined || se === '' || se === null ? 0 : Number(se);
        if (ap) {
            if (hh < 1 || hh > 12) return null;
            const pm = /^p/i.test(ap);
            hh = (hh % 12) + (pm ? 12 : 0);
        }
        if (!(hh >= 0 && hh < 24 && mm >= 0 && mm < 60 && ss >= 0 && ss < 60)) return null;
        return { hh, mm, ss };
    }
    const TIME_PART = '(?:[ T,]+(\\d{1,2}):(\\d{2})(?::(\\d{2})(?:\\.\\d+)?)?\\s*([ap]\\.?m\\.?)?)?';
    const RE_YMD = new RegExp(`^(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})${TIME_PART}Z?$`, 'i');
    const RE_DMY = new RegExp(`^(\\d{1,2})[/.\\-](\\d{1,2})[/.\\-](\\d{2}|\\d{4})${TIME_PART}$`, 'i');
    const RE_DMON = new RegExp(`^(\\d{1,2})[\\s/.\\-]+(?:de\\s+)?([a-zA-ZñÑáéíóúÁÉÍÓÚ]+)\\.?[\\s/.,\\-]+(?:de\\s+)?(\\d{2}|\\d{4})${TIME_PART}$`, 'i');
    // { y, m, d, hh, mm, ss, hasTime } o null
    function parseDate(v) {
        if (v instanceof Date) {
            if (Number.isNaN(v.getTime())) return null;
            const iso = v.toISOString();
            return parseDate(iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19));
        }
        if (typeof v !== 'string') return null;
        const s = v.trim().replace(/\s+/g, ' ');
        if (!s) return null;
        let y; let mo; let d; let t; let rest;
        let m = RE_YMD.exec(s);
        if (m) { y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]); rest = m.slice(4); } else if ((m = RE_DMY.exec(s))) { d = Number(m[1]); mo = Number(m[2]); y = year2(Number(m[3])); rest = m.slice(4); } else if ((m = RE_DMON.exec(s))) {
            const name = fold(m[2]);
            mo = MONTHS[name];
            if (!mo) return null;
            d = Number(m[1]); y = year2(Number(m[3])); rest = m.slice(4);
        } else return null;
        if (!(mo >= 1 && mo <= 12 && d >= 1 && y >= 1000 && y <= 9999 && d <= daysIn(y, mo))) return null;
        const out = { y, m: mo, d, hh: 0, mm: 0, ss: 0, hasTime: false };
        if (rest[0] !== undefined) {
            t = clock(rest[0], rest[1], rest[2], rest[3]);
            if (!t) return null;
            Object.assign(out, t, { hasTime: true });
        }
        return out;
    }
    function parseTime(v) {
        if (typeof v === 'string') {
            const m = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*([ap]\.?m\.?)?$/i.exec(v.trim());
            if (m) return clock(m[1], m[2], m[3], m[4]);
        }
        const d = parseDate(v);
        return d && d.hasTime ? { hh: d.hh, mm: d.mm, ss: d.ss } : null;
    }
    const dateText = (p) => `${String(p.y).padStart(4, '0')}-${pad(p.m)}-${pad(p.d)}`;
    const timeText = (p) => `${pad(p.hh)}:${pad(p.mm)}${p.ss ? `:${pad(p.ss)}` : ''}`;

    // ---- leer un valor con un tipo: { ok, empty, value } (value = lo que se muestra y se calcula; si no se pudo leer, el valor tal como venía) ----
    function read(type, v) {
        if (empty(v)) return { ok: true, empty: true, value: null };
        if (type === 'text') return { ok: true, empty: false, value: typeof v === 'string' ? v : String(v) };
        if (type === 'number') { const n = readNumber(v); return n === null ? { ok: false, empty: false, value: v } : { ok: true, empty: false, value: n }; }
        if (type === 'date') { const p = parseDate(v); return p ? { ok: true, empty: false, value: dateText(p) } : { ok: false, empty: false, value: v }; }
        if (type === 'datetime') { const p = parseDate(v); return p ? { ok: true, empty: false, value: p.hasTime ? `${dateText(p)} ${timeText(p)}` : dateText(p) } : { ok: false, empty: false, value: v }; }
        if (type === 'time') { const p = parseTime(v); return p ? { ok: true, empty: false, value: timeText(p) } : { ok: false, empty: false, value: v }; }
        return { ok: true, empty: false, value: v };
    }
    // La función que usa el servidor en cada celda: devuelve el valor leído (o el original si no se pudo leer). Vacío = null.
    function reader(type) {
        if (!TYPES.includes(type)) return null;
        return (v) => { const r = read(type, v); return r.empty ? null : r.value; };
    }
    const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
    const RE_DATETIME = /^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2}(?::\d{2})?)?$/;
    const RE_TIME = /^\d{2}:\d{2}(?::\d{2})?$/;
    // ¿Ya viene leído? (la pantalla pinta en gris lo que no)
    function isReadable(type, v) {
        if (empty(v) || !TYPES.includes(type) || type === 'text') return true;
        if (type === 'number') return typeof v === 'number';
        if (typeof v !== 'string') return false;
        return (type === 'date' ? RE_DATE : (type === 'datetime' ? RE_DATETIME : RE_TIME)).test(v);
    }
    // El número por el que se ordena una columna de ese tipo (null = no hay): fechas AAAAMMDD, fecha y hora AAAAMMDDHHMMSS, hora en segundos.
    function sortValue(type, v) {
        if (!isReadable(type, v) || empty(v)) return null;
        if (type === 'number') return v;
        if (type === 'date' || type === 'datetime') { const d = String(v).replace(/\D/g, ''); return Number(d.padEnd(14, '0')); }
        if (type === 'time') { const p = String(v).split(':').map(Number); return p[0] * 3600 + p[1] * 60 + (p[2] || 0); }
        return null;
    }
    // Los tipos que admite cada clase de columna: las de valor (números guardados) solo Automático o Número; las de llave o dato, todos.
    const typesFor = (kind) => (kind === 'value' ? ['number'] : (kind === 'cell' ? TYPES.slice() : []));
    return { TYPES, read, reader, isReadable, sortValue, typesFor, readNumber, parseDate, parseTime, dateText, timeText };
}));
