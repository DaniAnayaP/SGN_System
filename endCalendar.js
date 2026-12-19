'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO (Daniel, 2026-12-18): el noveno servicio de UMBRAL (App 2, /mi). Aquí vive la lógica PURA (sin base de datos ni servidor): la lectura y validación de un evento propio
// y del rango de fechas que pide la pantalla. Las tablas viven en endCalendarDb.js, las rutas en endCalendarRoutes.js.
//
//   Reglas de producto (maqueta «Notas con cronograma y Calendario de Umbral», «Termina y sube todo»):
//   · El Calendario NO es dueño de lo que muestra: junta en un solo lugar lo que pasa en los demás servicios (por «capas») más los eventos propios de la persona. Cada capa solo aparece si la persona tiene ese servicio.
//   · NUNCA muestra montos ni textos de otros servicios más allá del título corto de cada cosa (sin importes, sin conceptos de comercios).
//   · Las fechas son DÍAS «AAAA-MM-DD» de la persona (el aparato manda su «hoy»; sin él, el día UTC) y la hora «HH:MM»: nada se convierte de zona horaria.
//   · Lo de días PASADOS se llama «Lo que pasó» (historial): sale de lo que cada servicio ya guardó (notas hechas, eventos que ya ocurrieron).
//   · SIN topes de cantidad de eventos; solo se valida el TAMAÑO de cada campo y que el rango pedido no pase de 100 días.
// ---------------------------------------------------------------------------
const notes = require('./endNotes');

const TITLE_MAX = 120;
const PLACE_MAX = 120;
const BODY_MAX = 1000;
const RANGE_MAX_DAYS = 100;
const ITEMS_CAP = 600;                 // cuántas cosas como máximo devuelve una consulta de rango (protege a la base y al celular)
const COLORS = ['violet', 'blue', 'green', 'gold', 'red', 'teal', 'pink', 'gray'];
const UID_RE = /^[A-Za-z0-9_-]{16,64}$/;
// Las capas que el Calendario sabe juntar. `events` = los eventos propios; las demás cuelgan de un servicio de UMBRAL (clave del servicio en endUmbralServicesDb)
//   finance = fechas límite de deudas y préstamos de Finanzas · invoices = plazos para pedir facturas (Facturas) · loans = cuotas del préstamo con aliado · advances = día de pago de un adelanto de quincena (no es un servicio de UMBRAL: sale si hay datos)
//   activity = «Lo que pasó» de TODOS los servicios (cuántas cosas hizo cada día, tomadas de la pestaña Actividad; sin títulos ni montos; tampoco es un servicio: sale con lo que ya hay)
const LAYERS = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances', 'activity'];
const LAYER_SERVICE = { notes: 'notes', finance: 'finance', invoices: 'invoices', loans: 'loans' };
// Las categorías de «Actividad» que entran en «Lo que pasó» del Calendario (las de cuenta, fechas especiales y avisos de la campana no: serían ruido en un calendario)
const ACTIVITY_CATS = ['fin', 'inv', 'adv', 'loan', 'opp', 'space', 'learn', 'biz'];
const NO_LIMIT = '9999-12-31'; // «sin límite» de Facturas: nunca vence, no sale en el Calendario

const cleanText = (raw, max) => (typeof raw === 'string' || typeof raw === 'number' ? String(raw).replace(/\r/g, '').trim().slice(0, max + 1) : '');
const dayAdd = notes.dayAdd;
const diffDays = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);

// Lo que llega de la pantalla al crear (o editar, con `partial`) un evento propio. Devuelve { fields } o { code }.
function readEvent(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' ? body : {};
    const fields = {};
    const has = (k) => b[k] !== undefined;
    if (!partial || has('uid')) { if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) { if (!partial) return { code: 'UID' }; } else fields.uid = b.uid; }
    if (!partial || has('title')) {
        if (typeof b.title !== 'string') return { code: 'TITLE' };
        const t = cleanText(b.title, TITLE_MAX); if (!t || t.length > TITLE_MAX) return { code: 'TITLE' };
        fields.title = t;
    }
    if (!partial || has('day')) { const d = notes.readDay(b.day); if (!d) return { code: 'DAY' }; fields.day = d; }
    if (has('endDay')) { const d = notes.readDay(b.endDay); if (d === null) return { code: 'END_DAY' }; fields.endDay = d; }
    if (has('startTime')) { const t = notes.readClock(b.startTime); if (t === null) return { code: 'TIME' }; fields.startTime = t; }
    if (has('endTime')) { const t = notes.readClock(b.endTime); if (t === null) return { code: 'END_TIME' }; fields.endTime = t; }
    if (has('place')) { const p = cleanText(b.place, PLACE_MAX); if (p.length > PLACE_MAX) return { code: 'PLACE' }; fields.place = p; }
    if (has('body')) { const p = cleanText(b.body, BODY_MAX); if (p.length > BODY_MAX) return { code: 'BODY' }; fields.body = p; }
    if (has('color')) { if (!COLORS.includes(b.color)) return { code: 'COLOR' }; fields.color = b.color; }
    return { fields };
}
// Reglas entre los campos ya leídos (con lo que ya estaba guardado al editar): el fin no va antes del inicio, la hora de fin necesita la de inicio y, el mismo día, es posterior
function checkShape(f) {
    const day = f.day; const endDay = f.endDay || '';
    if (endDay && day && endDay < day) return 'DAYS';
    if (f.endTime && !f.startTime) return 'TIME_NEEDS_START';
    if (f.startTime && f.endTime && (!endDay || endDay === day) && f.endTime <= f.startTime) return 'TIMES';
    return '';
}
// El rango de días que pide la pantalla (el mes que se ve, la agenda…): from <= to y no más de 100 días
function readRange(q) {
    const from = notes.readDay(q && q.from); const to = notes.readDay(q && q.to);
    if (!from || !to) return { code: 'RANGE' };
    if (to < from || diffDays(to, from) + 1 > RANGE_MAX_DAYS) return { code: 'RANGE' };
    return { from, to };
}
// Los minutos de diferencia con UTC del aparato (como getTimezoneOffset): sirve para poner «Lo que pasó» en el día local de la persona
function readTz(raw) { const n = Number(raw); return Number.isInteger(n) && n >= -840 && n <= 840 ? n : 0; }
// La descarga «Mis datos de Calendario» (texto)
function buildText(events, lang) {
    const en = lang === 'en';
    const lines = [en ? 'My Calendar events (Umbral)' : 'Mis eventos de Calendario (Umbral)', ''];
    if (!events.length) lines.push(en ? '(no events)' : '(sin eventos)');
    events.forEach((e) => {
        const when = `${e.day}${e.endDay && e.endDay !== e.day ? ` → ${e.endDay}` : ''}${e.startTime ? ` ${e.startTime}${e.endTime ? `–${e.endTime}` : ''}` : ''}`;
        lines.push(`• ${e.title} — ${when}${e.place ? ` · ${e.place}` : ''}`);
        if (e.body) lines.push(`  ${e.body.replace(/\n/g, '\n  ')}`);
    });
    return `﻿${lines.join('\r\n')}\r\n`;
}

module.exports = { TITLE_MAX, PLACE_MAX, BODY_MAX, RANGE_MAX_DAYS, ITEMS_CAP, COLORS, UID_RE, LAYERS, LAYER_SERVICE, ACTIVITY_CATS, NO_LIMIT, readEvent, checkShape, readRange, readTz, buildText, diffDays, dayAdd };
