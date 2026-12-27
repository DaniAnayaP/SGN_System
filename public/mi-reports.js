// ---------------------------------------------------------------------------
// «REPORTE» EN TODOS LOS SERVICIOS de Umbral (Daniel, 2026-12-24: «ponlo, de una vez a todos los servicios»). Un solo lugar dice qué columnas, filtros y agrupados tiene cada servicio;
// la pantalla (filtros, tabla, hoja, descargas) es la de mi-report.js y los archivos los arma mi-files.js. El Checador sigue con el suyo (chk-report.js).
// Los registros llegan ya en palabras de GET /api/public/mi/report/:svc (endReportRoutes.js) y aquí se filtran por fecha y tipo, en el celular.
// Cada servicio pone su botón con window.MiReports.button('servicio'); mi-app.js enseña la pantalla (sus botones son data-act="rpx-servicio-…"). No tiene rutas propias.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        rx_week: 'Semana', rx_fortnight: 'Quincena', rx_month: 'Mes', rx_year: 'Año', rx_all: 'Todo',
        rx_t_finance: 'Finanzas personales', rx_t_invoices: 'Mis gastos y facturas', rx_t_invest: 'Mis inversiones', rx_t_loans: 'Préstamos y adelantos', rx_t_spaces: 'Gastos compartidos', rx_t_notes: 'Mis notas',
        rx_t_calendar: 'Mi calendario', rx_t_training: 'Capacitación', rx_t_tips: 'Consejos', rx_t_frases: 'Frases', rx_t_mercadito: 'Mi mercadito',
        rx_n_finance: 'finanzas', rx_n_invoices: 'facturas', rx_n_invest: 'inversiones', rx_n_loans: 'prestamos', rx_n_spaces: 'espacios', rx_n_notes: 'notas', rx_n_calendar: 'calendario', rx_n_training: 'capacitacion', rx_n_tips: 'consejos', rx_n_frases: 'frases', rx_n_mercadito: 'mercadito',
        rx_foot: 'Reporte de tus registros en Umbral.', rx_foot_finance: 'Reporte de tus registros en Umbral: no es un estado de cuenta del banco.', rx_foot_invoices: 'Reporte de tus gastos en Umbral: no es una factura.', rx_foot_loans: 'Reporte de tus registros en Umbral: no es un contrato ni un estado de cuenta.',
        rx_date: 'Día', rx_kind: 'Tipo', rx_category: 'Categoría', rx_account: 'Cuenta', rx_note: 'Nota', rx_receipt: 'Ticket', rx_in: 'Entró', rx_out: 'Salió', rx_book: 'Libro', rx_moved: 'Entre libros', rx_merchant: 'Comercio', rx_folio: 'Folio', rx_entity: 'Razón social', rx_amount: 'Importe',
        rx_pay: 'Forma de pago', rx_status: 'Estado', rx_deadline: 'Fecha límite', rx_project: 'Proyecto', rx_offer: 'Oportunidad', rx_issuer: 'Quién la ofrece', rx_who: 'Con quién', rx_asked: 'Pedido', rx_total: 'A pagar', rx_paid: 'Pagado',
        rx_space: 'Espacio', rx_paidBy: 'Pagó', rx_stotal: 'Total', rx_mine: 'Mi parte', rx_title: 'Título', rx_text: 'Texto', rx_steps: 'Casillas', rx_due: 'Para el', rx_start: 'Empieza', rx_end: 'Termina', rx_endDay: 'Hasta el', rx_place: 'Lugar',
        rx_plan: 'Plan', rx_section: 'Sección', rx_activity: 'Actividad', rx_person: 'Persona', rx_grade: 'Calificación', rx_tip: 'Consejo', rx_how: 'Cómo', rx_phrase: 'Frase', rx_author: 'Autor', rx_item: 'Artículo', rx_price: 'Precio', rx_swap: 'Cambio', rx_descr: 'Descripción',
        rx_f_receipt: 'Con ticket', rx_f_pending: 'Por pedir factura', rx_f_invoiced: 'Facturados', rx_f_overdue: 'Vencidos', rx_f_iPaid: 'Los que pagué yo', rx_f_pinned: 'Fijadas', rx_f_done: 'Terminadas',
        rx_loading: 'Juntando tus registros…', rx_fail: 'No se pudo traer. Revisa tu señal.', rx_retry: 'Intentar de nuevo',
    },
    en: {
        rx_week: 'Week', rx_fortnight: 'Half month', rx_month: 'Month', rx_year: 'Year', rx_all: 'All',
        rx_t_finance: 'Personal finance', rx_t_invoices: 'My expenses and invoices', rx_t_invest: 'My investments', rx_t_loans: 'Loans and advances', rx_t_spaces: 'Shared expenses', rx_t_notes: 'My notes',
        rx_t_calendar: 'My calendar', rx_t_training: 'Training', rx_t_tips: 'Tips', rx_t_frases: 'Quotes', rx_t_mercadito: 'My market',
        rx_n_finance: 'finance', rx_n_invoices: 'invoices', rx_n_invest: 'investments', rx_n_loans: 'loans', rx_n_spaces: 'spaces', rx_n_notes: 'notes', rx_n_calendar: 'calendar', rx_n_training: 'training', rx_n_tips: 'tips', rx_n_frases: 'quotes', rx_n_mercadito: 'market',
        rx_foot: 'Report of your records in Umbral.', rx_foot_finance: 'Report of your records in Umbral: it is not a bank statement.', rx_foot_invoices: 'Report of your expenses in Umbral: it is not an invoice.', rx_foot_loans: 'Report of your records in Umbral: it is not a contract or an account statement.',
        rx_date: 'Day', rx_kind: 'Kind', rx_category: 'Category', rx_account: 'Account', rx_note: 'Note', rx_receipt: 'Receipt', rx_in: 'In', rx_out: 'Out', rx_book: 'Book', rx_moved: 'Between books', rx_merchant: 'Store', rx_folio: 'Folio', rx_entity: 'Business name', rx_amount: 'Amount',
        rx_pay: 'Paid with', rx_status: 'Status', rx_deadline: 'Deadline', rx_project: 'Project', rx_offer: 'Opportunity', rx_issuer: 'Offered by', rx_who: 'With', rx_asked: 'Requested', rx_total: 'To pay', rx_paid: 'Paid',
        rx_space: 'Space', rx_paidBy: 'Paid by', rx_stotal: 'Total', rx_mine: 'My share', rx_title: 'Title', rx_text: 'Text', rx_steps: 'Checklist', rx_due: 'Due', rx_start: 'Starts', rx_end: 'Ends', rx_endDay: 'Until', rx_place: 'Place',
        rx_plan: 'Plan', rx_section: 'Section', rx_activity: 'Activity', rx_person: 'Person', rx_grade: 'Grade', rx_tip: 'Tip', rx_how: 'How', rx_phrase: 'Quote', rx_author: 'Author', rx_item: 'Item', rx_price: 'Price', rx_swap: 'Swap', rx_descr: 'Description',
        rx_f_receipt: 'With receipt', rx_f_pending: 'Invoice not requested', rx_f_invoiced: 'Invoiced', rx_f_overdue: 'Past deadline', rx_f_iPaid: 'The ones I paid', rx_f_pinned: 'Pinned', rx_f_done: 'Finished',
        rx_loading: 'Gathering your records…', rx_fail: 'Could not load. Check your signal.', rx_retry: 'Try again',
    },
};

// columnas: [id, tipo, encendida, suma, clave del nombre (si no es rx_<id>)] · groups: columnas por las que se puede agrupar · chart: columna de la gráfica
const SERVICES = {
    finance: { cols: [['date', 'date', 1], ['kind', 'text', 1], ['category', 'text', 1], ['account', 'text', 0], ['note', 'text', 1], ['receipt', 'text', 0], ['in', 'money', 1, 1], ['out', 'money', 1, 1], ['book', 'text', 0], ['moved', 'money', 0, 1]], filters: ['receipt'], groups: ['category', 'account', 'kind', 'book'], chart: 'out' },
    invoices: { cols: [['date', 'date', 1], ['merchant', 'text', 1], ['folio', 'text', 0], ['entity', 'text', 0], ['amount', 'money', 1, 1], ['category', 'text', 1], ['pay', 'text', 0], ['status', 'text', 1], ['deadline', 'date', 0], ['project', 'text', 0], ['note', 'text', 0]], filters: ['pending', 'invoiced', 'overdue'], groups: ['category', 'status', 'entity', 'merchant'], chart: 'amount' },
    invest: { cols: [['date', 'date', 1], ['offer', 'text', 1], ['issuer', 'text', 0], ['amount', 'money', 1, 1], ['status', 'text', 1]], groups: ['status', 'offer'], chart: 'amount' },
    loans: { cols: [['date', 'date', 1], ['kind', 'text', 1], ['who', 'text', 1], ['asked', 'money', 1], ['total', 'money', 0], ['paid', 'money', 1, 1], ['status', 'text', 1]], groups: ['kind', 'status'], chart: 'paid' },
    spaces: { cols: [['date', 'date', 1], ['space', 'text', 1], ['note', 'text', 1], ['category', 'text', 0], ['paidBy', 'text', 1], ['total', 'money', 1, 1, 'stotal'], ['mine', 'money', 1, 1]], filters: ['iPaid'], groups: ['space', 'category', 'paidBy'], chart: 'mine' },
    notes: { cols: [['date', 'date', 1], ['kind', 'text', 1], ['title', 'text', 1], ['category', 'text', 1], ['text', 'text', 1], ['steps', 'text', 0], ['status', 'text', 0], ['due', 'date', 0]], filters: ['pinned'], groups: ['kind', 'category'] },
    calendar: { cols: [['date', 'date', 1], ['title', 'text', 1], ['start', 'clock', 1], ['end', 'clock', 1], ['endDay', 'date', 0], ['place', 'text', 1], ['note', 'text', 0]], groups: ['place'] },
    training: { cols: [['date', 'date', 1], ['plan', 'text', 1], ['section', 'text', 0], ['activity', 'text', 1], ['who', 'text', 1, 0, 'person'], ['status', 'text', 1], ['grade', 'text', 0]], filters: ['done'], groups: ['plan', 'status'] },
    tips: { cols: [['date', 'date', 1], ['title', 'text', 1, 0, 'tip'], ['how', 'text', 1]], groups: ['kind'] },
    frases: { cols: [['date', 'date', 1], ['text', 'text', 1, 0, 'phrase'], ['author', 'text', 1]], groups: ['author'] },
    mercadito: { cols: [['date', 'date', 1], ['item', 'text', 1], ['price', 'money', 1, 1], ['swap', 'text', 0], ['status', 'text', 1], ['descr', 'text', 0]], groups: ['status'], chart: 'price' },
};

const DAY = 86400000;
const at = (d) => Date.parse(`${d}T00:00:00Z`);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const two = (n) => String(n).padStart(2, '0');
const localDay = (value) => { const d = value ? new Date(value) : new Date(); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

let host = null;

function make(H) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    let cur = null; // { svc, sig, ui, failed, data }
    const sig = () => `${S.view}|${S.tab}`;
    const person = () => H.person() || {};
    const fmtDay = (d, o) => new Date(at(d)).toLocaleDateString(H.locale(), { timeZone: 'UTC', ...o }).replace(/[.,]/g, '');
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

    // ---------- periodos ----------
    function period(data, range, o) {
        const today = localDay(); const d = new Date(at(today)); const y = d.getUTCFullYear(); const m = d.getUTCMonth();
        if (range === 'week') { const mon = at(today) - ((d.getUTCDay() + 6) % 7) * DAY + o * 7 * DAY; return { from: iso(mon), to: iso(mon + 6 * DAY) }; }
        if (range === 'fortnight') {
            const index = y * 24 + m * 2 + (d.getUTCDate() > 15 ? 1 : 0) + o; const yy = Math.floor(index / 24); const rest = index - yy * 24; const mm = Math.floor(rest / 2);
            return rest % 2 ? { from: iso(Date.UTC(yy, mm, 16)), to: iso(Date.UTC(yy, mm + 1, 0)) } : { from: iso(Date.UTC(yy, mm, 1)), to: iso(Date.UTC(yy, mm, 15)) };
        }
        if (range === 'month') return { from: iso(Date.UTC(y, m + o, 1)), to: iso(Date.UTC(y, m + o + 1, 0)) };
        if (range === 'year') return { from: `${y + o}-01-01`, to: `${y + o}-12-31` };
        return { from: data.min || today, to: data.max || today }; // «Todo»
    }
    function periodTitle(data, range, o) {
        const p = period(data, range, o);
        if (range === 'all') return T('rx_all');
        if (range === 'year') return p.from.slice(0, 4);
        if (range === 'month') return cap(fmtDay(p.from, { month: 'long', year: 'numeric' }));
        const year = p.to.slice(0, 4) === localDay().slice(0, 4) ? {} : { year: 'numeric' };
        if (range === 'fortnight') return `${Number(p.from.slice(8))} – ${fmtDay(p.to, { day: 'numeric', month: 'short', ...year })}`;
        return `${fmtDay(p.from, { day: 'numeric', month: 'short' })} – ${fmtDay(p.to, { day: 'numeric', month: 'short', ...year })}`;
    }
    // hasta dónde hay registros hacia atrás y hacia adelante
    const edge = (data, range, step) => {
        if (range === 'all' || !data.min) return 0;
        let o = 0;
        while (Math.abs(o) < 600 && (step < 0 ? period(data, range, o).from > data.min : period(data, range, o).to < data.max)) o += step;
        return o;
    };

    // ---------- lo que se le da a mi-report.js ----------
    function provider(c) {
        const spec = SERVICES[c.svc]; const data = c.data; const single = data.kinds.length === 1 && data.kinds[0].id === '_all';
        const label = (id, key) => T(`rx_${key || id}`);
        return {
            prefix: `rpx-${c.svc}`,
            scope: () => String(person().createdAt || 'me'),
            title: () => T(`rx_t_${c.svc}`), file: () => T(`rx_n_${c.svc}`),
            foot: () => T(['finance', 'invoices', 'loans'].includes(c.svc) ? `rx_foot_${c.svc}` : 'rx_foot'),
            who: () => person().name || '',
            places: false, anySpan: true, sign: false, allLabel: () => T('rx_all'),
            ranges: [['week', 'rx_week'], ['fortnight', 'rx_fortnight'], ['month', 'rx_month'], ['year', 'rx_year'], ['all', 'rx_all']],
            period: (r, o) => period(data, r, o), periodTitle: (r, o) => periodTitle(data, r, o),
            minOffset: (r) => Math.min(0, edge(data, r, -1)), maxOffset: (r) => Math.max(0, edge(data, r, 1)),
            kinds: () => data.kinds,
            filters: () => (spec.filters || []).map((id) => ({ id, label: T(`rx_f_${id}`) })),
            columns: () => spec.cols.map(([id, type, on, total, key]) => ({ id, label: label(id, key), type, on: !!on, total: !!total })),
            groups: () => spec.groups.filter((id) => id !== 'kind' || data.kinds.length > 1).map((id) => ({ id, label: label(id, (spec.cols.find((x) => x[0] === id) || [])[4]) })),
            chart: spec.chart ? { col: spec.chart, title: () => label(spec.chart, (spec.cols.find((x) => x[0] === spec.chart) || [])[4]) } : null,
            load: ({ from, to, kinds }) => Promise.resolve({ rows: data.rows.filter((r) => r.date >= from && r.date <= to && (single || kinds.includes(r.kind))) }),
            paint: () => H.render(), close: () => { cur = null; H.render(); window.scrollTo(0, 0); },
        };
    }

    // ---------- traer y abrir ----------
    function start(c, out) {
        const rows = (out.rows || []).map((r) => {
            const date = r.d || (r.at ? localDay(r.at) : '');
            return { date, kind: r.k, flags: r.flags || {}, where: c.svc === 'calendar' ? (r.c.place || '') : '', c: { ...r.c, date } };
        }).filter((r) => r.date).sort((a, b) => a.date.localeCompare(b.date));
        const kinds = out.kinds && out.kinds.length ? out.kinds : [{ id: '_all', label: '' }];
        c.data = { rows, kinds, min: rows.length ? rows[0].date : '', max: rows.length ? rows[rows.length - 1].date : '' };
        c.ui = window.MiReport.make(H, provider(c));
        const month = localDay().slice(0, 7);
        // se abre en «Mes» si hay algo de este mes; si no, en «Todo» para que no salga vacío
        c.ui.open({ range: !rows.length || rows.some((r) => r.date.slice(0, 7) === month) ? 'month' : 'all', offset: 0 });
    }
    async function fetchData(c) {
        c.failed = false; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/report/${c.svc}?lang=${H.lang()}&today=${localDay()}`);
            if (cur !== c) return;
            start(c, out);
        } catch (e) {
            if (cur !== c) return;
            if (H.fail(e, true)) { cur = null; return; }
            c.failed = true;
        }
        H.render(); window.scrollTo(0, 0);
    }

    const drop = () => { cur = null; };
    // si la persona ya se fue a otra pantalla, el reporte se cierra solo
    function active() { if (cur && cur.sig !== sig()) drop(); return !!cur; }
    function view() {
        if (!cur) return '';
        if (cur.ui) return `<main class="mi-main">${cur.ui.view()}</main>`;
        const back = `<header class="rep-top"><button type="button" class="rep-back" data-act="rpx-${cur.svc}-back"><i aria-hidden="true">‹</i><b>${esc(T('rp_open'))}</b></button></header>`;
        const body = cur.failed ? `<p class="rep-note warn" role="alert">${esc(T('rx_fail'))}</p><button type="button" class="mi-btn ghost small" data-act="rpx-${cur.svc}-retry">${esc(T('rx_retry'))}</button>` : `<p class="rep-note" role="status">${esc(T('rx_loading'))}</p>`;
        return `<main class="mi-main"><div class="rep">${back}${body}</div></main>`;
    }
    const modal = () => (cur && cur.ui ? cur.ui.modal() : '');
    const afterRender = () => { if (cur && cur.ui) cur.ui.afterRender(); };
    function click(act, el) {
        const found = /^rpx-([a-z]+)-(.+)$/.exec(act); if (!found) return;
        const [, svc, what] = found;
        if (what === 'open') { if (!SERVICES[svc]) return; cur = { svc, sig: sig(), ui: null, failed: false, data: null }; fetchData(cur); return; }
        if (!cur || cur.svc !== svc) { H.render(); return; }
        if (cur.ui) cur.ui.click(act, el);
        else if (what === 'back') { drop(); H.render(); window.scrollTo(0, 0); }
        else if (what === 'retry') fetchData(cur);
    }
    const button = (svc) => (window.MiReport && SERVICES[svc] ? `<div class="rep-bar">${window.MiReport.button(H, `rpx-${svc}`)}</div>` : '');
    host = { button, active, drop, view, modal, click, afterRender };
    return host;
}

window.MiReports = { make, button: (svc) => (host ? host.button(svc) : ''), services: Object.keys(SERVICES) };
})();
