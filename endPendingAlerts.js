'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · LO PENDIENTE de todos los servicios contratados o en prueba, y lo nuevo de Novedades (Daniel, 2026-12-24: «no solo del checador si no de todo el sistema que tiene contratado, y lo de novedades»).
// No guarda nada: se calcula al pedirlo, con las puertas de cada servicio; lo pendiente desaparece solo al arreglarlo y vuelve a salir como nuevo cada lunes a las 8:00 del teléfono de la persona.
// Nunca lleva montos, ni el nombre de una deuda o de un comercio. (El Checador tiene sus propios avisos en endChecadorAlerts.js.)
//   noticesFor → campana y teléfono:
//     source 'pending' · pay-late / pay-soon (deudas de Finanzas vencidas hasta 30 días, o que vencen en 3) · card-late / card-soon (tarjetas de crédito con algo por pagar del último corte) · buy-docs (compras de «Por comprar» de los últimos 30 días sin factura) · trn (fecha límite de Capacitación en 3 días) · trial-end / contract-end (termina en 7 días)
//                         · setup-budget / setup-start / setup-invest («Completa tu perfil»: Finanzas sin presupuesto o sin «Con cuánto empiezo», Inversiones sin perfil de inversionista)
//     source 'invoice' · tickets (por facturar, y cuántos vencen en 7 días) · rfc (usa Facturas y todavía no tiene ningún RFC)
//   newsFor → SOLO el aviso al teléfono (Novedades no va en la campana: decisión de Daniel, 2026-12-20): noticias de SGN y de SUS aliados de los últimos 7 días, y «ayer hubo N cambios en tus servicios».
// ---------------------------------------------------------------------------
const time = require('./endNewsTime');

const NAMES = {
    finance: ['Finanzas personales', 'Personal finance'], invoices: ['Facturas', 'Invoices'], connect: ['Conecta', 'Conecta'], gps: ['GPS', 'GPS'], invest: ['Inversiones', 'Investments'], loans: ['Préstamos', 'Loans'],
    spaces: ['Plan Equipo', 'Team plan'], notes: ['Notas', 'Notes'], calendar: ['Calendario', 'Calendar'], tips: ['Consejos', 'Tips'], frases: ['Frases', 'Quotes'], training: ['Capacitación', 'Training'], checador: ['Checador', 'Time clock'], mercadito: ['Mercadito', 'Mercadito'],
    library: ['Mi biblioteca', 'My library'], analysis: ['Análisis', 'Analysis'], storage: ['Espacio propio', 'Your own space'],
};
const PAY_BACK = 30; const BUY_BACK = 30; const PAY_AHEAD = 3; const TRN_AHEAD = 3; const END_DAYS = 7; const TICKET_DAYS = 7; const NEWS_DAYS = 7;
const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const msOf = (v) => Date.parse(String(v || '').replace(' ', 'T').replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?)$/, '$1Z')); // las tablas ec_* guardan UTC sin la «Z»
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

module.exports = function createPendingAlerts({ invite, access, calendarRoutes, trainRoutes, finance, invoices, opp, news, bizNews, people, ecApi, updates, pushDevices }) {
    function clock(person, nowMs) {
        const tz = time.deviceTz(pushDevices ? pushDevices(person.id) : []);
        const today = time.localYmd(nowMs, tz);
        const morning = (d) => time.zonedIso(d, time.MORNING, tz);
        let monday = time.addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
        if (Date.parse(morning(monday)) > nowMs) monday = time.addDays(monday, -7);
        const born = msOf(person.createdAt) || 0;
        // el sello de un aviso: el lunes 8:00 más reciente, o desde cuando empezó a faltar si es después; nunca antes de que existiera la cuenta ni en el futuro
        const stamp = (since) => {
            let at = Date.parse(morning(monday));
            for (const ms of [since ? Date.parse(morning(since)) : 0, born]) if (ms > at && ms <= nowMs) at = ms;
            return isoOf(at);
        };
        return { tz, today, morning, born, stamp };
    }
    // un fallo de un servicio nunca debe tumbar la campana de los demás
    const safe = (label, fn) => { try { fn(); } catch (err) { console.error(`[avisos de lo pendiente] ${label}:`, err && err.message); } };

    function noticesFor(person, nowMs = Date.now()) {
        if (!access) return [];
        const c = clock(person, nowMs); const today = c.today; const out = [];
        const add = (source, kind, ref, since, extra) => { const at = c.stamp(since); out.push({ key: `${source}:${kind === 'pay-late' || kind === 'card-late' ? 'z-' : ''}${kind}:${ref}:${at.slice(0, 10)}`, source, kind, at, ...extra }); }; // con la misma hora, lo vencido sale antes que lo que está por vencer
        const mine = {}; // servicio → su estado de hoy
        safe('servicios', () => { for (const s of access.SERVICES) mine[s] = access.accessFor(person.id, s, nowMs); });
        const paid = (s) => !!mine[s] && (mine[s].state === 'trial' || mine[s].state === 'contracted'); // «lo que tiene contratado o en prueba»
        let src = null;
        safe('vencimientos', () => { src = calendarRoutes && calendarRoutes.urgentSource ? calendarRoutes.urgentSource(person, today, { back: PAY_BACK, ahead: TICKET_DAYS, owed: ['debt', 'loan_in'] }) : null; }); // lo que ELLA paga: sus deudas y los préstamos que le hicieron (lo que le deben no es un pago)

        safe('finanzas', () => {
            const due = ((src && src.finance) || []).filter((f) => f.day);
            const late = due.filter((f) => f.day < today).map((f) => f.day).sort();
            const soon = due.filter((f) => f.day >= today && f.day <= time.addDays(today, PAY_AHEAD)).map((f) => f.day).sort();
            if (late.length) add('pending', 'pay-late', late.length, time.addDays(late[late.length - 1], 1), { n: late.length });
            if (soon.length) add('pending', 'pay-soon', soon.length, time.addDays(soon[soon.length - 1], -PAY_AHEAD), { n: soon.length });
        });

        // tarjetas de crédito: avisa 3 días antes de su fecha de pago, y después si sigue sin anotarse el pago; el aviso nunca dice de qué tarjeta ni cuánto
        safe('tarjetas', () => {
            if (!finance || !finance.cards || !finance.cards.dueList || !mine.finance || !mine.finance.access) return;
            const due = finance.cards.dueList(person.id, today).map((x) => x.payOn).sort();
            const late = due.filter((d) => d < today);
            const soon = due.filter((d) => d >= today && d <= time.addDays(today, PAY_AHEAD));
            if (late.length) add('pending', 'card-late', late.length, time.addDays(late[late.length - 1], 1), { n: late.length });
            if (soon.length) add('pending', 'card-soon', soon.length, time.addDays(soon[soon.length - 1], -PAY_AHEAD), { n: soon.length });
        });

        // «Por comprar»: compras sin factura (ni PDF ni XML) y sin «no voy a pedirla»; el aviso nunca dice qué compró ni cuánto
        safe('por comprar', () => {
            if (!finance || !finance.buy || !mine.finance || !mine.finance.access) return;
            const r = finance.buy.missingInvoice(person.id, time.addDays(today, -BUY_BACK));
            if (r && r.n > 0) add('pending', 'buy-docs', r.n, time.addDays(r.oldest, 1), { n: r.n });
        });

        safe('facturas', () => {
            if (!invoices || !mine.invoices || !mine.invoices.access) return;
            if (invoices.cryptoReady && !invoices.cryptoReady()) return; // sin su llave, Facturas no abre: no hay nada que avisar
            const counts = invoices.summary(person.id, today).counts;
            const open = counts.to_request + counts.requested;
            if (open > 0) {
                const near = ((src && src.invoices) || []).filter((x) => x.day >= today && x.day <= time.addDays(today, TICKET_DAYS)).sort((a, b) => (a.day < b.day ? -1 : 1));
                const soon = Math.min(open, near.reduce((a, x) => a + (Number(x.n) || 1), 0));
                add('invoice', 'tickets', soon ? near[0].day : 'all', soon ? time.addDays(near[0].day, -TICKET_DAYS) : '', { n: open, soon });
            }
            if (paid('invoices') && invoices.dataCounts(person.id).entities === 0) add('invoice', 'rfc', 'self', '', {});
        });

        safe('capacitación', () => {
            if (!trainRoutes) return;
            const up = (trainRoutes.meSummary(person) || {}).upcoming || [];
            for (const u of up) if (u.due && u.due <= time.addDays(today, TRN_AHEAD)) add('pending', 'trn', `${u.planId}-${u.due}`, time.addDays(u.due, -TRN_AHEAD), { plan: u.plan, due: u.due, n: u.n });
        });

        // «Completa tu perfil»: un servicio contratado o en prueba al que le falta lo que se llena una sola vez (Facturas ya avisa su RFC arriba y el Checador su jornada)
        safe('perfil de finanzas', () => { if (paid('finance') && finance && finance.listBudgets && !finance.listBudgets(person.id).length && !(finance.proj && finance.proj.listPlan(person.id).some((i) => i.dir === 'in'))) add('pending', 'setup-budget', 'self', '', {}); });
        safe('con cuánto empiezo', () => { if (paid('finance') && finance && finance.hasStart && !finance.hasStart(person.id)) add('pending', 'setup-start', 'self', '', {}); });
        safe('perfil de inversionista', () => { if (paid('invest') && opp && !opp.getProfile(person.id)) add('pending', 'setup-invest', 'self', '', {}); });

        // un mes gratis ganado por invitar, sin usar
        safe('mes gratis', () => { if (!invite || person.isDemo) return; const g = invite.available(person.id, nowMs); if (g && g.n > 0) add('pending', 'gift', g.n, time.localYmd(Date.parse(g.since), c.tz), { n: g.n }); });

        safe('pruebas y contratos', () => {
            for (const s of access.SERVICES) {
                const a = mine[s]; if (!a || !NAMES[s] || a.requested) continue; // si ya pidió contratar, no se le insiste
                const names = { service: s, nameEs: NAMES[s][0], nameEn: NAMES[s][1] };
                if (a.state === 'trial' && a.trialDaysLeft <= END_DAYS) {
                    const end = time.localYmd(Date.parse(a.trialEndsAt), c.tz);
                    add('pending', 'trial-end', `${s}-${end}`, time.addDays(end, a.trialDaysLeft <= 1 ? -1 : -END_DAYS), { ...names, n: a.trialDaysLeft });
                } else if (a.state === 'contracted' && a.contractedUntil) {
                    const left = daysBetween(today, a.contractedUntil);
                    if (left >= 0 && left <= END_DAYS) add('pending', 'contract-end', `${s}-${a.contractedUntil}`, time.addDays(a.contractedUntil, left <= 1 ? -1 : -END_DAYS), { ...names, date: a.contractedUntil });
                }
            }
        });
        return out;
    }

    // la lista de cambios es la misma para todos y el teléfono se revisa cada 30 segundos: se vuelve a leer cada 5 minutos
    let cached = { at: 0, rows: [] };
    const updateRows = () => { if (Date.now() - cached.at > 5 * 60 * 1000) cached = { at: Date.now(), rows: updates.publicList('es').updates }; return cached.rows; };

    function newsFor(person, nowMs = Date.now()) {
        const c = clock(person, nowMs); const out = [];
        const from = time.addDays(c.today, -NEWS_DAYS);
        // desde cuando de verdad se ve: su día a las 8:00 o, si la escribieron después, ese momento
        const seenFrom = (date, written) => Math.max(Date.parse(c.morning(date)), msOf(written) || 0);
        const push = (key, ms, extra) => { if (ms <= nowMs && ms >= c.born) out.push({ key, source: 'news', at: isoOf(ms), ...extra }); };

        safe('noticias de SGN', () => {
            if (!news) return;
            const en = new Map(news.publicList(c.today, 'en', nowMs).news.map((n) => [n.id, n.title]));
            for (const n of news.publicList(c.today, 'es', nowMs).news) {
                if (n.date < from) continue;
                const row = news.get(n.id) || {};
                push(`news:sgn:${n.id}`, seenFrom(n.date, row.publishedAt), { kind: 'sgn', titleEs: n.title, titleEn: en.get(n.id) || n.title });
            }
        });
        safe('noticias de sus aliados', () => {
            if (!bizNews || !people || !ecApi) return;
            const withNews = new Set(bizNews.clientsWithNews());
            for (const clientId of new Set(people.listLinks(person.id).map((l) => l.clientId))) {
                if (!withNews.has(clientId)) continue;
                const view = ecApi.viewOfClient(clientId); if (!view) continue;
                for (const n of bizNews.listPublic(clientId)) {
                    if (n.from < from) continue;
                    push(`news:biz:${n.id}`, seenFrom(n.from, n.createdAt), { kind: 'biz', businessName: view.name, titleEs: n.title, titleEn: n.title });
                }
            }
        });
        // lo que cambió en sus servicios: un solo aviso a la mañana siguiente
        safe('cambios', () => {
            if (!updates) return;
            const at = Date.parse(c.morning(c.today)); const yesterday = time.addDays(c.today, -1);
            const n = updateRows().filter((u) => u.at && time.localYmd(Date.parse(u.at), c.tz) === yesterday).length;
            if (n && at <= nowMs && at >= c.born) out.push({ key: `upd:${yesterday}`, source: 'upd', kind: 'digest', at: isoOf(at), n });
        });
        return out;
    }

    return { noticesFor, newsFor };
};
