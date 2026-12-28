'use strict';
// ---------------------------------------------------------------------------
// «REPORTE» EN TODOS LOS SERVICIOS de Umbral (Daniel, 2026-12-24: «ponlo, de una vez a todos los servicios»). Una sola ruta que entrega, ya en palabras, los registros de LA PERSONA de cada
// servicio para que mi-report.js arme la tabla y los archivos en su celular:  GET /api/public/mi/report/:svc?lang=&today=
//   → { rows: [{ d?, at?, k, flags, c }], kinds?: [{ id, label }] }   d = día «AAAA-MM-DD» · at = instante UTC (la página lo pasa a su día local) · k = tipo de registro · c = columnas
//   · Es SU dato (como «Descargar mis datos»): basta su sesión; no depende de que el servicio siga abierto. Solo lectura, no guarda nada y nunca entrega lo de otra persona.
//   · El dinero va en centavos, las horas en minutos. Las columnas y sus nombres viven en public/mi-reports.js (la misma lista de `c`).
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const iv = require('./endInvoices');

const W = {
    es: {
        yes: 'Sí', no: 'No', me: 'Yo', swap: 'Cambio', income: 'Ingresos', expense: 'Egresos', forMe: 'Me tocan', given: 'Las que di', payment: 'Pago', loan: 'Préstamo', advance: 'Adelanto de quincena',
        loanSt: { requested: 'Pedido', review: 'En revisión', approved: 'Aprobado', deposited: 'Depositado', current: 'Al corriente', late: 'Con atraso', paid: 'Pagado', rejected: 'Rechazado', cancelled: 'Cancelado' },
        advSt: { requested: 'Pedido', approved: 'Aprobado por tu empresa', deducted: 'Descuento aplicado', rejected: 'Rechazado', cancelled: 'Cancelado' },
        oppSt: { interest: 'Interés enviado', invited: 'Te invitaron a conversar', invested: 'Inversión registrada', declined: 'No disponible', withdrawn: 'Interés retirado' },
        noteKind: { note: 'Nota', list: 'Lista', plan: 'Plan', event: 'Evento' }, noteSt: { todo: 'Por hacer', doing: 'En curso', done: 'Hecho', paused: 'Pausada' },
        trainSt: { pending: 'Por hacer', started: 'En curso', submitted: 'En revisión', returned: 'Por corregir', done: 'Aprobada', failed: 'No aprobada' },
        tipHow: { saved: 'Guardado', recent: 'Leído', useful: 'Me sirvió' }, mktSt: { available: 'Disponible', reserved: 'Apartado', sold: 'Vendido' },
    },
    en: {
        yes: 'Yes', no: 'No', me: 'Me', swap: 'Swap', income: 'Income', expense: 'Expenses', forMe: 'Mine to do', given: 'Ones I gave', payment: 'Payment', loan: 'Loan', advance: 'Paycheck advance',
        loanSt: { requested: 'Requested', review: 'Under review', approved: 'Approved', deposited: 'Deposited', current: 'Up to date', late: 'Late', paid: 'Paid', rejected: 'Rejected', cancelled: 'Cancelled' },
        advSt: { requested: 'Requested', approved: 'Approved by your employer', deducted: 'Deduction applied', rejected: 'Rejected', cancelled: 'Cancelled' },
        oppSt: { interest: 'Interest sent', invited: 'You were invited to talk', invested: 'Investment recorded', declined: 'Not available', withdrawn: 'Interest withdrawn' },
        noteKind: { note: 'Note', list: 'List', plan: 'Plan', event: 'Event' }, noteSt: { todo: 'To do', doing: 'In progress', done: 'Done', paused: 'Paused' },
        trainSt: { pending: 'To do', started: 'In progress', submitted: 'In review', returned: 'To fix', done: 'Approved', failed: 'Not approved' },
        tipHow: { saved: 'Saved', recent: 'Read', useful: 'It helped me' }, mktSt: { available: 'Available', reserved: 'Set aside', sold: 'Sold' },
    },
};
const day = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : '');
const iso = (s) => { const t = String(s || ''); return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t) ? `${t.replace(' ', 'T')}Z` : t; }; // «2026-12-12 10:30:00» (UTC) → ISO
const minutes = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hm || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const cents = (pesos) => (Number.isFinite(Number(pesos)) && pesos !== null ? Math.round(Number(pesos) * 100) : null);
const clip = (s, n = 200) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const row = (when, k, c, flags) => ({ ...when, k, flags: flags || {}, c });

// Cada servicio: (mods, personId, contexto) => { rows, kinds? } · null = ese servicio no está en este servidor
const BUILD = {
    finance({ endFinance }, pid, { L, words }) {
        if (!endFinance) return null;
        const f = ef.CSV_WORDS[L];
        // lo pasado entre libros, el pago de la tarjeta, el saldo inicial y el dinero de un préstamo mueven cuentas: no son ingreso ni gasto
        const isFlow = (m) => !m.pair && !ef.NOT_FLOW_CATEGORIES.includes(m.category);
        const names = new Map(endFinance.listBooks(pid).map((b) => [b.id, b.name]));
        const all = endFinance.allMovements(pid).filter((m) => !(m.pair && m.kind === 'income')); // lo pasado entre libros sale una sola vez, y no suma como ingreso ni gasto
        return { rows: all.map((m) => row({ d: day(m.date) }, m.kind, {
            kind: f[m.kind] || m.kind, category: f[m.category] || m.category, account: f[m.account] || m.account, note: clip(m.note),
            in: isFlow(m) && m.kind === 'income' ? m.amountCents : null, out: isFlow(m) && m.kind === 'expense' ? m.amountCents : null, receipt: m.hasReceipt ? words.yes : words.no,
            book: m.book ? names.get(m.book) || '' : f.me, moved: isFlow(m) ? null : m.amountCents,
        }, { receipt: !!m.hasReceipt })), kinds: [{ id: 'income', label: words.income }, { id: 'expense', label: words.expense }] };
    },
    invoices({ endInvoices }, pid, { L, today }) {
        if (!endInvoices) return null;
        if (!endInvoices.cryptoReady()) return { error: 'NOT_READY' }; // sin la llave de cifrado no se puede leer (lo mismo que su descarga de siempre)
        const w = iv.CSV_WORDS[L];
        const ents = Object.fromEntries(endInvoices.listEntities(pid, { archived: true }).map((e) => [e.id, e]));
        return { rows: endInvoices.allExpenses(pid).map((e) => {
            const st = iv.effectiveStatus(e.status, e.deadlineOn, today);
            return row({ d: day(e.purchasedOn) }, e.scope || 'personal', {
                merchant: clip(e.merchant, 80), folio: clip(e.folio, 40), entity: (ents[e.entityId] || {}).name || '', amount: e.amountCents, category: w[e.category] || e.category, pay: w[e.payMethod] || e.payMethod,
                status: w[st] || st, deadline: iv.isNoLimit(e.deadlineOn) ? '' : day(e.deadlineOn), project: e.projectName || '', note: clip(e.note),
            }, { pending: st === 'to_request', invoiced: st === 'invoiced', overdue: st === 'overdue' });
        }), kinds: ['personal', 'business', 'company'].map((id) => ({ id, label: w[id] })) };
    },
    invest({ endOpportunities }, pid, { words }) {
        if (!endOpportunities) return null;
        return { rows: endOpportunities.listInterestsOf(pid).map((i) => row({ at: iso(i.createdAt) }, 'interest', { offer: i.offerName, issuer: i.issuerName, amount: i.amountCents, status: words.oppSt[i.status] || i.status })) };
    },
    loans({ endLoan, endAdvance }, pid, { words }) {
        if (!endLoan) return null;
        const rows = [];
        for (const r of endLoan.listRequestsOfPerson(pid, 500)) {
            rows.push(row({ at: iso(r.requestedAt) }, 'loan', { kind: words.loan, who: r.allyName || '', asked: cents(r.amountPesos), total: cents(r.totalPesos), paid: null, status: words.loanSt[r.status] || r.status }));
            for (const p of endLoan.listPaymentsOf(r.id)) rows.push(row({ d: day(p.paidOn) }, 'payment', { kind: words.payment, who: r.allyName || '', asked: null, total: null, paid: cents(p.amountPesos), status: '' }));
        }
        if (endAdvance) for (const a of endAdvance.listRequestsOfPerson(pid, 500)) rows.push(row({ at: iso(a.requestedAt) }, 'advance', { kind: words.advance, who: '', asked: cents(a.amountPesos), total: cents(a.totalPesos), paid: a.status === 'deducted' ? cents(a.totalPesos) : null, status: words.advSt[a.status] || a.status }));
        return { rows, kinds: [{ id: 'loan', label: words.loan }, { id: 'payment', label: words.payment }, { id: 'advance', label: words.advance }].filter((k) => rows.some((r) => r.k === k.id)) };
    },
    spaces({ endSpaces }, pid, { L, words }) {
        if (!endSpaces) return null;
        const f = ef.CSV_WORDS[L]; const rows = []; const kinds = [];
        for (const s of endSpaces.myAll(pid)) {
            const list = endSpaces.exportRows(pid, s.id); if (!list || !list.length) continue;
            kinds.push({ id: String(s.id), label: s.name });
            for (const e of list) rows.push(row({ d: day(e.date) }, String(s.id), { space: s.name, note: clip(e.note), category: f[e.category] || e.category, paidBy: e.paidByName, total: e.amountCents, mine: e.myShareCents }, { iPaid: !!e.iPaid }));
        }
        return { rows, kinds };
    },
    notes({ endNotes }, pid, { words }) {
        if (!endNotes) return null;
        return { rows: endNotes.exportAll(pid).notes.map((n) => row({ at: iso(n.updatedAt || n.createdAt) }, n.kind, {
            kind: words.noteKind[n.kind] || n.kind, title: clip(n.title, 80), category: n.category, text: clip([n.body, ...n.items.map((i) => `${i.done ? '✓' : '○'} ${i.text}`)].filter(Boolean).join(' · ')),
            steps: n.items.length ? `${n.items.filter((i) => i.done).length}/${n.items.length}` : '', status: n.kind === 'plan' || n.kind === 'list' ? words.noteSt[n.status] || '' : '', due: day(n.endOn || n.startOn),
        }, { pinned: !!n.pinned })), kinds: Object.entries(words.noteKind).map(([id, label]) => ({ id, label })) };
    },
    calendar({ endCalendar }, pid) {
        if (!endCalendar) return null;
        return { rows: endCalendar.exportAll(pid).map((e) => row({ d: day(e.day) }, 'event', { title: clip(e.title, 80), start: minutes(e.startTime), end: minutes(e.endTime), endDay: day(e.endDay), place: clip(e.place, 80), note: clip(e.body) })) };
    },
    training({ endTrain }, pid, { words }) {
        if (!endTrain) return null;
        const all = endTrain.exportAll(pid); const rows = [];
        const grade = (g) => (g === null || g === undefined ? '' : String(g));
        const when = (due, at) => (due ? { d: day(due) } : { at: iso(at) });
        for (const p of (all.received && all.received.plans) || []) {
            for (const s of p.sections) for (const i of s.items) if (i.mine) rows.push(row(when(i.due, i.doneAt || p.createdAt), 'me', { plan: p.name, section: s.title, activity: i.title, who: p.self ? words.me : p.from, status: words.trainSt[i.status] || i.status, grade: grade(i.grade) }, { done: i.status === 'done' }));
        }
        for (const p of all.mine || []) {
            const byId = new Map(p.sections.flatMap((s) => s.items.map((i) => [i.id, { ...i, section: s.title }])));
            for (const a of p.assigns) {
                if (a.self) continue;
                for (const it of a.items || []) { const i = byId.get(it.itemId); if (i) rows.push(row(when(i.due, p.createdAt), 'given', { plan: p.name, section: i.section, activity: i.title, who: a.alias || `••${a.tail}`, status: words.trainSt[it.status] || it.status, grade: grade(it.grade) }, { done: it.status === 'done' })); }
            }
        }
        return { rows, kinds: [{ id: 'me', label: words.forMe }, { id: 'given', label: words.given }].filter((k) => rows.some((r) => r.k === k.id)) };
    },
    tips({ endTips }, pid, { L, words }) {
        if (!endTips) return null;
        const data = endTips.exportAll(pid);
        return { rows: ['saved', 'useful', 'recent'].flatMap((k) => data[k].map((r) => row({ at: iso(r.at) }, k, { title: r.title[L], how: words.tipHow[k] }))), kinds: ['saved', 'useful', 'recent'].map((id) => ({ id, label: words.tipHow[id] })) };
    },
    frases({ endFrases }, pid, { L }) {
        if (!endFrases) return null;
        return { rows: endFrases.exportAll(pid).map((r) => row({ at: iso(r.at) }, 'saved', { text: clip(r.text[L], 400), author: r.author || '' })) };
    },
    mercadito({ endMercadito }, pid, { words }) {
        if (!endMercadito) return null;
        return { rows: endMercadito.exportAll(pid).map((r) => row({ at: iso(r.created_at) }, r.status, { item: r.name, price: r.swap ? null : r.price_cents, swap: r.swap ? words.swap : '', status: words.mktSt[r.status] || r.status, descr: clip(r.descr) })) };
    },
};

module.exports = function registerEndReportRoutes(app, deps) {
    const { rateLimit, withPerson, secure, pageLimiter } = deps;
    const limiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });

    app.get('/api/public/mi/report/:svc', pageLimiter, secure, withPerson, limiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const svc = String(req.params.svc);
        const build = Object.prototype.hasOwnProperty.call(BUILD, svc) ? BUILD[svc] : null;
        const L = /^en/i.test(String(req.query.lang || '')) ? 'en' : 'es';
        const today = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.today || '')) ? String(req.query.today) : new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);
        const out = build ? build(deps, req.mi.person.id, { L, words: W[L], today }) : null;
        if (!out) return res.status(404).json({ code: 'NOT_FOUND' });
        if (out.error) return res.status(503).json({ code: out.error });
        return res.json(out);
    });
};
module.exports.BUILD = BUILD;
