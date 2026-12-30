'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 2 (Daniel, 2026-12-11: «Sí a las recomendaciones»): FINANZAS PERSONALES «Solo yo».
// Aquí vive la lógica PURA (sin base de datos ni servidor): las listas permitidas, la lectura y validación de un movimiento, de un tope y de una meta, la regla «nunca números de tarjeta» y el CSV
// seguro para Excel. Todo lo que llega de la pantalla se vuelve a revisar aquí: la pantalla solo ayuda.
// Los datos son de la PERSONA (ec_persons), nunca de un negocio. Los montos se guardan en centavos enteros; las fechas son las que la persona elige (AAAA-MM-DD, sin zona).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

// Las categorías son llaves fijas (los nombres los pone la pantalla, en español e inglés). «Otros» es la categoría libre de cada tipo.
const EXPENSE_CATEGORIES = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const INCOME_CATEGORIES = ['salary', 'extra', 'other_inc'];
const ACCOUNTS = ['cash', 'debit', 'credit'];     // SOLO el nombre del tipo de cuenta: jamás un número de tarjeta o de cuenta
const KINDS = ['expense', 'income'];
const NOTE_MAX = 120;
const GOAL_NAME_MAX = 40;
const MAX_MOVEMENTS = 20000;                       // por persona
const MAX_RECEIPTS = 300;                          // tickets con foto por persona
const MAX_GOALS = 20;
const AMOUNT_MAX_CENTS = 9999999999;               // $99,999,999.99
const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;         // la foto que llega (el servidor la reduce)
const RECEIPT_SIDE = 1600;
const PAUSE_KEEP_DAYS = 90;                        // (sin uso desde 2026-12-12: ya no hay pausa por negocio ni borrado a los 90 días; se conserva exportado por si se vuelve a necesitar)
const PAGE_SIZE_MAX = 200;
const YEARS_BACK = 5;
const CONSENT_VERSION = 'borrador-0';              // el texto legal real lo publica Daniel después de revisarlo con su abogado: aquí solo se guarda QUE aceptó y cuándo
const UID_RE = /^[A-Za-z0-9_-]{16,64}$/;           // el id que genera el aparato para cada captura (no se repite)
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
// «Mis libros» (Daniel, 2026-12-26): «Personal» es el libro 0 y no tiene fila. Cada libro aparte (oficio, comercio, emprendimiento, empresa o empleo) usa SUS categorías, y con ellas cada gasto queda clasificado solo:
// costo de lo vendido, gasto de operación, gasto administrativo o financiero. «Pasar entre libros» crea dos movimientos ligados (move_out / move_in) que no cuentan como ingreso ni gasto en «Todo junto».
const BOOK_KINDS = ['trade', 'commerce', 'venture', 'company', 'job'];
const BOOK_NAME_MAX = 24;
const MAX_BOOKS = 10;
const BIZ_CLASS = Object.freeze({ merch: 'cost', rent: 'oper', payroll: 'oper', utilities: 'oper', shipping: 'oper', ads: 'oper', other_oper: 'oper', accounting: 'admin', office: 'admin', taxes: 'admin', interest: 'fin' });
const BIZ_EXPENSE = Object.keys(BIZ_CLASS);
const BIZ_INCOME = ['sales', 'salary', 'extra', 'other_inc'];
const MOVE_CATEGORIES = { expense: 'move_out', income: 'move_in' };   // solo las crea el servidor, de dos en dos
const categoriesOf = (kind, biz) => (kind === 'income' ? (biz ? BIZ_INCOME : INCOME_CATEGORIES) : (biz ? BIZ_EXPENSE : EXPENSE_CATEGORIES));
// El libro que pide la pantalla: vacío = Personal (0); algo raro = -1
const readBookId = (raw) => (raw === undefined || raw === null || raw === '' ? 0 : /^\d{1,12}$/.test(String(raw)) ? Number(raw) : -1);
// El libro que se quiere VER: 'all' (todo junto) o su número
const readBookView = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 'all');

// ¿Parece un número de tarjeta o de cuenta? 13 o más dígitos seguidos (tarjetas 13-19, CLABE 18), aunque vengan con espacios o guiones entre grupos. Se rechaza el texto entero, sin importar si cuadra el dígito de control.
function looksLikeCardNumber(text) {
    const s = String(text == null ? '' : text);
    // los grupos de una tarjeta se separan con espacio o guion; quita esos separadores entre dígitos y revisa si queda una corrida de 13 o más (un teléfono de 10 no cuenta)
    return /\d{13,}/.test(s.replace(/(?<=\d)[ -](?=\d)/g, ''));
}

// Un monto como lo escribe la persona («1,250.50», «180», «$ 99.9», «12,50») → centavos enteros, o null. Máximo dos decimales; ni cero ni negativos.
// COMA DECIMAL (Pulido de Mi cartera): «12,50» vale 12.50 cuando hay UNA sola coma, seguida de 1 o 2 dígitos al final, y no hay punto. «1,250» sigue siendo mil doscientos cincuenta (la coma de millares va con 3 dígitos);
// «1.250,50», «1,2,3» o «1,250,5» se rechazan (mezclan las dos formas). La pantalla ya lo normaliza a punto antes de mandarlo; aquí se vuelve a revisar.
function parseAmount(raw) {
    if (typeof raw === 'number') {
        if (!Number.isFinite(raw)) return null;
        const cents = Math.round(raw * 100);
        if (Math.abs(raw * 100 - cents) > 1e-6 || cents <= 0 || cents > AMOUNT_MAX_CENTS) return null;
        return cents;
    }
    if (typeof raw !== 'string') return null;
    let text = raw.replace(/[\s$]/g, '');
    if (/^\d{1,10},\d{1,2}$/.test(text)) text = text.replace(',', '.');
    else text = text.replace(/,(?=\d{3}(\D|$))/g, '');
    const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const cents = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return cents > 0 && cents <= AMOUNT_MAX_CENTS ? cents : null;
}

const todayUtc = (nowMs = Date.now()) => new Date(nowMs).toISOString().slice(0, 10);
// La fecha de un movimiento: válida, no más de un día después de hoy (el aparato puede ir un día adelante del servidor) y no más de 5 años atrás
function dateInRange(date, nowMs = Date.now()) {
    if (!ec.isValidDate(date)) return false;
    const today = todayUtc(nowMs);
    const max = ec.addDays(today, 1);
    const min = ec.addDays(today, -365 * YEARS_BACK);
    return date >= min && date <= max;
}

// Lo que se guarda de un movimiento. input = lo que mandó la pantalla; partial = en una edición solo se revisa lo que venía. → { fields } o { code }
function readMovement(input, { partial = false, nowMs = Date.now(), biz = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (key) => !partial || b[key] !== undefined;
    if (!partial) {
        if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
        out.uid = b.uid;
    }
    if (need('kind')) { if (!KINDS.includes(b.kind)) return { code: 'KIND' }; out.kind = b.kind; }
    if (need('amount')) { const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' }; out.amountCents = cents; }
    if (need('category')) {
        const kind = out.kind || b.kind;
        if (typeof b.category !== 'string' || (kind && !categoriesOf(kind, biz).includes(b.category))) return { code: 'CATEGORY' };
        if (!kind && !categoriesOf('expense', biz).includes(b.category) && !categoriesOf('income', biz).includes(b.category)) return { code: 'CATEGORY' };
        out.category = b.category;
    }
    if (need('account')) { if (!ACCOUNTS.includes(b.account)) return { code: 'ACCOUNT' }; out.account = b.account; }
    if (need('date')) { if (typeof b.date !== 'string' || !dateInRange(b.date, nowMs)) return { code: 'DATE' }; out.date = b.date; }
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        const note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
        out.note = note;
    } else if (!partial) out.note = '';
    return { fields: out };
}

// Un libro aparte: su nombre y de qué es. → { fields } o { code }
function readBook(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'BOOK_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > BOOK_NAME_MAX) return { code: 'BOOK_NAME' };
        if (looksLikeCardNumber(b.name)) return { code: 'CARD_NUMBER' };
        out.name = name;
    }
    if (!partial || b.kind !== undefined) { if (!BOOK_KINDS.includes(b.kind)) return { code: 'BOOK_KIND' }; out.kind = b.kind; }
    return { fields: out };
}
// «Pasar entre libros»: cuánto, de cuál a cuál (distintos), cómo pasó (efectivo o débito) y cuándo. → { fields } o { code }
function readTransfer(input, { nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const from = readBookId(b.from); const to = readBookId(b.to);
    if (from < 0 || to < 0) return { code: 'BOOK' };
    if (from === to) return { code: 'BOOK_SAME' };
    const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    if (!['cash', 'debit'].includes(b.account)) return { code: 'ACCOUNT' };
    if (typeof b.date !== 'string' || !dateInRange(b.date, nowMs)) return { code: 'DATE' };
    let note = '';
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
    }
    return { fields: { uid: b.uid, from, to, amountCents: cents, account: b.account, date: b.date, note } };
}

// El tope de un mes para una categoría de GASTO. amount vacío o cero = quitar el tope. → { category, cents|null } o { code }
function readBudget(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.category !== 'string' || !EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' };
    if (b.amount === null || b.amount === '' || b.amount === 0 || b.amount === '0') return { category: b.category, cents: null };
    const cents = parseAmount(b.amount);
    if (cents === null) return { code: 'AMOUNT' };
    return { category: b.category, cents };
}

// Una meta: nombre, monto objetivo y lo que ya lleva ahorrado. En una edición también puede venir «add» (un abono). → { fields } o { code }
function readGoal(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'GOAL_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > GOAL_NAME_MAX) return { code: 'GOAL_NAME' };
        if (looksLikeCardNumber(b.name)) return { code: 'CARD_NUMBER' };
        out.name = name;
    }
    if (!partial || b.target !== undefined) { const cents = parseAmount(b.target); if (cents === null) return { code: 'AMOUNT' }; out.targetCents = cents; }
    if (b.saved !== undefined) {
        if (b.saved === 0 || b.saved === '0' || b.saved === '') out.savedCents = 0;
        else { const cents = parseAmount(b.saved); if (cents === null) return { code: 'AMOUNT' }; out.savedCents = cents; }
    }
    if (b.add !== undefined) { const cents = parseAmount(b.add); if (cents === null) return { code: 'AMOUNT' }; out.addCents = cents; }
    return { fields: out };
}

const readMonth = (raw, nowMs = Date.now()) => (typeof raw === 'string' && MONTH_RE.test(raw) ? raw : todayUtc(nowMs).slice(0, 7));
// Un periodo «del día A al día B» (Análisis y Mis movimientos por quincena, mes o año, 2026-12-25): dos fechas válidas, en orden y de un año cuando mucho; cualquier otra cosa = null
const RANGE_MAX_DAYS = 366;
const readRange = (from, to) => {
    if (typeof from !== 'string' || typeof to !== 'string' || !ec.isValidDate(from) || !ec.isValidDate(to)) return null;
    if (to < from || to > ec.addDays(from, RANGE_MAX_DAYS - 1)) return null;
    return { from, to };
};
// «Necesario» o «gusto» (Daniel, 2026-12-26): viene puesto según la categoría y la persona lo cambia con un toque. Lo que no es de la lista manual (abonos, inversiones) y los ingresos no llevan ninguno
const NEEDS = ['need', 'want'];
const NEED_CATEGORIES = ['food', 'transport', 'home', 'health', 'education'];
const needOf = (category, stored) => (!EXPENSE_CATEGORIES.includes(category) ? '' : NEEDS.includes(stored) ? stored : NEED_CATEGORIES.includes(category) ? 'need' : 'want');
// «Mi reparto»: qué parte de lo que gana va a necesidades, gustos, ahorro e inversión o deudas (los cuatro suman 100); «income» es lo que gana al mes, opcional
const SPLIT_NAME_MAX = 20;
const SPLIT_DEFAULT = Object.freeze({ need: 50, want: 30, save: 10, invest: 10, incomeCents: null });
// los repartos ya hechos que se ofrecen (50-30-10-10 y 50-30-20); cualquier otro es «La mía»
const SPLIT_PRESETS = Object.freeze([{ need: 50, want: 30, save: 10, invest: 10 }, { need: 50, want: 30, save: 20, invest: 0 }]);
function readSplit(input) {
    const b = input && typeof input === 'object' ? input : {};
    const parts = ['need', 'want', 'save', 'invest'].map((k) => b[k]);
    if (!parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) || parts.reduce((a, n) => a + n, 0) !== 100) return { code: 'SPLIT' };
    let incomeCents = null;
    if (b.income !== undefined && b.income !== null && String(b.income).trim() !== '') { incomeCents = parseAmount(b.income); if (incomeCents === null) return { code: 'AMOUNT' }; }
    const split = { need: b.need, want: b.want, save: b.save, invest: b.invest, incomeCents };
    // los nombres que cada quien le pone a sus cuatro partes (vacío = el de siempre); si no vienen, se quedan como estaban
    if (b.names !== undefined) {
        if (!b.names || typeof b.names !== 'object' || Array.isArray(b.names)) return { code: 'SPLIT_NAME' };
        const names = {};
        for (const key of ['need', 'want', 'save', 'invest']) {
            const raw = b.names[key] === undefined || b.names[key] === null ? '' : b.names[key];
            if (typeof raw !== 'string') return { code: 'SPLIT_NAME' };
            const text = oneLine(raw);
            if (chars(text) > SPLIT_NAME_MAX) return { code: 'SPLIT_NAME' };
            if (looksLikeCardNumber(raw)) return { code: 'CARD_NUMBER' };
            names[key] = text;
        }
        split.names = names;
    }
    return { split };
}

// «Mi presupuesto» guarda todos los topes de una vez: { food: '2500', eating_out: null, … } → { list: [{ category, cents|null }] } o { code, category } (si uno está mal no se guarda ninguno)
function readBudgets(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { code: 'CATEGORY' };
    const keys = Object.keys(input);
    if (!keys.length || keys.length > EXPENSE_CATEGORIES.length) return { code: 'CATEGORY' };
    const list = [];
    for (const category of keys) {
        const parsed = readBudget({ category, amount: input[category] });
        if (parsed.code) return { code: parsed.code, category };
        list.push(parsed);
    }
    return { list };
}
// Historial de Movimientos (Daniel, 2026-12-15): month=all pide TODOS los meses; `kind` (income | expense) filtra por tipo y cualquier otro valor significa «todos».
const readMonthOrAll = (raw, nowMs = Date.now()) => (raw === 'all' ? 'all' : readMonth(raw, nowMs));
const readKindFilter = (raw) => (raw === 'income' || raw === 'expense' ? raw : '');

// Gráfico «Últimos meses» (Finanzas con gráficos, 2026-12-21): cuántos meses (2 a 12; sin número válido = 6) y hasta qué mes. Solo LECTURA: la misma suma por mes que el resumen, sin guardar nada.
const TREND_MIN = 2; const TREND_MAX = 12; const TREND_DEFAULT = 6;
const readTrendMonths = (raw) => { const n = typeof raw === 'string' && /^\d{1,3}$/.test(raw) ? Number(raw) : (typeof raw === 'number' && Number.isInteger(raw) ? raw : NaN); return Number.isFinite(n) ? Math.max(TREND_MIN, Math.min(TREND_MAX, n)) : TREND_DEFAULT; };
// El mes final: el que llega, o el actual si viene vacío o raro (años fuera de 1990-2100 también se ignoran: no hay datos ahí)
const readTrendTo = (raw, nowMs = Date.now()) => { const m = readMonth(raw, nowMs); const y = Number(m.slice(0, 4)); return y >= 1990 && y <= 2100 ? m : todayUtc(nowMs).slice(0, 7); };
// 'YYYY-MM' ± n meses (sin zonas horarias: puro calendario)
const monthShift = (month, delta) => { const [y, m] = String(month).split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + delta, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
// Los `count` meses que terminan en `to`, del más viejo al más nuevo: ['2026-07', …, '2026-12']
const trendMonths = (to, count) => Array.from({ length: count }, (_, i) => monthShift(to, i - count + 1));

// ---- Tarjetas y su cuadre (parte 5 de «Finanzas completas») ----
// SGN no se conecta al banco ni guarda números de tarjeta: de cada tarjeta solo un nombre, el banco, los últimos 4 (opcionales), el día de corte y el día de pago.
// «Pagar la tarjeta» son dos movimientos ligados (card_pay sale de efectivo o débito, card_paid entra a la tarjeta): mueve dinero pero no es ingreso ni gasto (el gasto ya se contó al comprar).
const MAX_CARDS = 12;
const CARD_NAME_MAX = 24;
const CARD_CATEGORIES = Object.freeze({ expense: 'card_pay', income: 'card_paid' });
const dayIn = (month, day) => { const [y, m] = String(month).split('-').map(Number); return `${month}-${String(Math.min(day, new Date(Date.UTC(y, m, 0)).getUTCDate())).padStart(2, '0')}`; };
// el corte del mes que sea (si el mes no tiene ese día, su último día)
const shiftCut = (cutDay, cut, delta) => dayIn(monthShift(String(cut).slice(0, 7), delta), cutDay);
// el primer corte que cae en `date` o después: ese es el periodo que sigue abierto
const nextCut = (cutDay, date) => { const here = dayIn(date.slice(0, 7), cutDay); return here >= date ? here : shiftCut(cutDay, here, 1); };
// se paga el primer «día de pago» que cae después del corte
const payOnAfter = (payDay, cut) => { const same = dayIn(cut.slice(0, 7), payDay); return same > cut ? same : shiftCut(payDay, cut, 1); };
const cardCycle = (cutDay, payDay, cut) => ({ from: ec.addDays(shiftCut(cutDay, cut, -1), 1), to: cut, payOn: payOnAfter(payDay, cut) });
const monthDay = (raw) => { const n = Number(raw); return Number.isInteger(n) && n >= 1 && n <= 31 ? n : 0; };
// Una tarjeta. → { fields } o { code }
function readCard(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    for (const [key, code, required] of [['name', 'CARD_NAME', true], ['bank', 'CARD_BANK', false]]) {
        if (b[key] === undefined && (partial || !required)) continue;
        if (typeof b[key] !== 'string') return { code };
        const text = oneLine(b[key]);
        if ((required && !text) || chars(text) > CARD_NAME_MAX) return { code };
        if (looksLikeCardNumber(b[key])) return { code: 'CARD_NUMBER' };
        out[key] = text;
    }
    if (b.last4 !== undefined) {
        const text = String(b.last4).trim();
        if (text && !/^\d{4}$/.test(text)) return { code: 'LAST4' };
        out.last4 = text;
    }
    for (const [key, code] of [['cutDay', 'CUT_DAY'], ['payDay', 'PAY_DAY']]) {
        if (partial && b[key] === undefined) continue;
        const n = monthDay(b[key]); if (!n) return { code };
        out[key] = n;
    }
    // «Lo que ya debes en esta tarjeta» (opcional): vacío o 0 = nada
    if (b.owed !== undefined) {
        const v = b.owed;
        const zero = v === null || v === 0 || (typeof v === 'string' && /^0*([.,]0{0,2})?$/.test(v.trim()));
        const cents = zero ? 0 : parseAmount(v);
        if (cents === null) return { code: 'AMOUNT' };
        out.owedCents = cents;
    }
    return { fields: out };
}
// «Pagar la tarjeta»: cuánto, con qué (efectivo o débito), de qué libro y cuándo. → { fields } o { code }
function readCardPay(input, { nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    if (!['cash', 'debit'].includes(b.account)) return { code: 'ACCOUNT' };
    if (typeof b.date !== 'string' || !dateInRange(b.date, nowMs)) return { code: 'DATE' };
    const book = readBookId(b.book); if (book < 0) return { code: 'BOOK' };
    return { fields: { uid: b.uid, amountCents: cents, account: b.account, date: b.date, book } };
}
// Lo que dice el estado de cuenta: los cargos de ese corte. amount vacío = quitarlo. → { fields: { cut, cents|null } } o { code }
function readCardTotal(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.cut !== 'string' || !ec.isValidDate(b.cut)) return { code: 'DATE' };
    if (b.amount === null || b.amount === undefined || b.amount === '') return { fields: { cut: b.cut, cents: null } };
    if (b.amount === 0 || b.amount === '0') return { fields: { cut: b.cut, cents: 0 } };
    const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    return { fields: { cut: b.cut, cents } };
}

// La foto del ticket que llega (JPG, PNG o WebP de hasta 5 MB); el servidor la reduce y la guarda en JPEG. → { mime, data } o null
const parseReceipt = (raw) => (typeof raw === 'string' && raw.length <= Math.ceil(RECEIPT_MAX_BYTES * 4 / 3) + 64 ? ec.parseImage(raw, RECEIPT_MAX_BYTES) : null);

// ---- Deudas, inversiones y préstamos (Daniel, 2026-12-15) ----
// Cuatro tipos de registro: deuda (lo que debo a un banco, tarjeta o tienda), inversión, préstamo adquirido (me prestaron) y préstamo ofrecido (yo presté). Un abono, un cobro, un aporte o un retiro se anota TAMBIÉN en Movimientos
// (egreso o ingreso, con categoría propia y ligado a su registro); crear el registro NO toca Movimientos. SGN solo lleva la cuenta: jamás mueve dinero ni guarda números de tarjeta o de cuenta.
const ITEM_KINDS = ['debt', 'invest', 'loan_in', 'loan_out'];
const ITEM_ROLES = { debt: ['pay'], loan_in: ['pay'], loan_out: ['collect'], invest: ['add', 'withdraw'] };
const ROLE_MOVEMENT = { pay: { kind: 'expense', category: 'debt_pay' }, collect: { kind: 'income', category: 'loan_back' }, add: { kind: 'expense', category: 'invest' }, withdraw: { kind: 'income', category: 'invest_out' } };
const LINKED_EXPENSE = ['debt_pay', 'invest'];      // categorías que SOLO crea un registro de deuda, préstamo o inversión (no están en la lista manual)
const LINKED_INCOME = ['loan_back', 'invest_out'];
// «Con cuánto empiezo» y lo que mueve un préstamo al registrarlo (2026-12-27): entra o sale dinero de sus cuentas, pero NO es ingreso ni gasto; solo los crea el servidor
const START_CATEGORY = 'opening';
const ITEM_OPEN = Object.freeze({ loan_in: { kind: 'income', category: 'loan_new' }, loan_out: { kind: 'expense', category: 'loan_give' }, invest: { kind: 'expense', category: 'invest' } }); // una deuda (lo que quedó a deber) no mueve dinero
const ITEM_MOVES = ['cash', 'debit', 'none'];
// lo que no cuenta como ingreso ni gasto en ningún total (sí en los saldos): el pago de la tarjeta, el saldo inicial y el dinero de un préstamo
const NOT_FLOW_CATEGORIES = Object.freeze(['card_pay', 'card_paid', START_CATEGORY, 'loan_new', 'loan_give']);
// los que crea el servidor y no se editan como un movimiento normal
const FIXED_CATEGORIES = Object.freeze([START_CATEGORY, 'loan_new', 'loan_give']);
const ITEM_NAME_MAX = 40;
const ITEM_WHO_MAX = 40;
const MAX_ITEMS = 200;                             // por persona
const itemDateOk = (d) => ec.isValidDate(d) && d >= '1990-01-01' && d <= ec.addDays(todayUtc(), 1);
const dueDateOk = (d) => ec.isValidDate(d) && d >= '1990-01-01' && d <= '2100-12-31';
// Un registro: tipo, nombre, con quién, monto (lo que debo / el préstamo / lo invertido), fecha de inicio, vencimiento, nota y —solo inversión— el valor actual. En una edición solo se revisa lo que venía. → { fields } o { code }
function readItem(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial) { if (!ITEM_KINDS.includes(b.kind)) return { code: 'ITEM_KIND' }; out.kind = b.kind; }
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'ITEM_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > ITEM_NAME_MAX) return { code: 'ITEM_NAME' };
        if (looksLikeCardNumber(b.name)) return { code: 'CARD_NUMBER' };
        out.name = name;
    }
    if (b.who !== undefined) {
        if (typeof b.who !== 'string') return { code: 'ITEM_WHO' };
        const who = oneLine(b.who);
        if (chars(who) > ITEM_WHO_MAX) return { code: 'ITEM_WHO' };
        if (looksLikeCardNumber(b.who)) return { code: 'CARD_NUMBER' };
        out.who = who;
    } else if (!partial) out.who = '';
    if (!partial || b.amount !== undefined) { const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' }; out.amountCents = cents; }
    if (!partial || b.start !== undefined) {
        const start = b.start === undefined ? todayUtc() : b.start;
        if (typeof start !== 'string' || !itemDateOk(start)) return { code: 'ITEM_DATE' };
        out.start = start;
    }
    if (b.due !== undefined) {
        if (b.due === null || b.due === '') out.due = null;
        else if (typeof b.due !== 'string' || !dueDateOk(b.due)) return { code: 'ITEM_DUE' };
        else out.due = b.due;
    }
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        const note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
        out.note = note;
    } else if (!partial) out.note = '';
    if (b.value !== undefined) {
        if (b.value === null || b.value === '') out.valueCents = null;
        else if (b.value === 0 || b.value === '0') out.valueCents = 0;
        else { const cents = parseAmount(b.value); if (cents === null) return { code: 'AMOUNT' }; out.valueCents = cents; }
    }
    // ¿el dinero entró o salió de sus cuentas al registrarlo? Si no viene, no se toca
    if (b.move !== undefined) { if (!ITEM_MOVES.includes(b.move)) return { code: 'ACCOUNT' }; out.move = b.move; }
    // «es de una venta» (me lo van a pagar) o «es mercancía que me fiaron»: al cobrar o pagar cuenta como venta o como costo
    if (b.trade !== undefined) out.trade = b.trade === true || b.trade === 1;
    return { fields: out };
}
// «Mercancía que tengo»: lo que vale HOY lo que un negocio tiene para vender. 0 sí vale. → { fields } o { code }
function readStock(input) {
    const b = input && typeof input === 'object' ? input : {};
    const book = readBookId(b.book);
    if (book <= 0) return { code: 'BOOK' };
    const zero = b.amount === 0 || (typeof b.amount === 'string' && /^0+([.,]0{1,2})?$/.test(b.amount.trim()));
    const cents = zero ? 0 : parseAmount(b.amount);
    if (cents === null) return { code: 'AMOUNT' };
    return { fields: { book, cents } };
}
// «Con cuánto empiezo»: cuánto tiene HOY en efectivo y en débito. Vacío = esa cuenta no se toca; 0 sí vale. → { fields } o { code }
function readStart(input) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    for (const account of ['cash', 'debit']) {
        const v = b[account];
        if (v === undefined || v === null || v === '') continue;
        if (v === 0 || (typeof v === 'string' && /^0+([.,]0{1,2})?$/.test(v.trim()))) { out[account] = 0; continue; }
        const cents = parseAmount(v);
        if (cents === null) return { code: 'AMOUNT' };
        out[account] = cents;
    }
    return Object.keys(out).length ? { fields: out } : { code: 'NOTHING' };
}
// Un abono / cobro / aporte / retiro de un registro: uid del aparato, monto, fecha, cuenta (solo el tipo) y nota. El rol sale del tipo (en una inversión lo elige la persona). → { fields } o { code }
function readItemEvent(input, kind, { nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const roles = ITEM_ROLES[kind];
    if (!roles) return { code: 'ITEM_KIND' };
    const role = roles.length === 1 ? roles[0] : b.role;
    if (!roles.includes(role)) return { code: 'ROLE' };
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const cents = parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    if (typeof b.date !== 'string' || !dateInRange(b.date, nowMs)) return { code: 'DATE' };
    if (!ACCOUNTS.includes(b.account)) return { code: 'ACCOUNT' };
    let note = '';
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
    }
    return { fields: { role, uid: b.uid, amountCents: cents, date: b.date, account: b.account, note } };
}

// ---- CSV para Excel: una celda de texto que empiece con = + - @ (o tabulador / retorno) se vuelve texto con una comilla delante, así nunca se ejecuta como fórmula ----
function csvCell(value) {
    let s = String(value == null ? '' : value).replace(/\r\n?|\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
}
const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const CSV_HEADERS = {
    es: ['Fecha', 'Tipo', 'Monto', 'Categoría', 'Cuenta', 'Nota', 'Con ticket', 'Libro', 'Clase'],
    en: ['Date', 'Type', 'Amount', 'Category', 'Account', 'Note', 'With receipt', 'Book', 'Class'],
};
const CSV_WORDS = {
    es: { debt_pay: 'Pago de deuda', invest: 'Inversión', loan_back: 'Préstamo cobrado', invest_out: 'Inversión retirada', debt: 'Deuda', loan_in: 'Préstamo adquirido', loan_out: 'Préstamo ofrecido', expense: 'Egreso', income: 'Ingreso', yes: 'Sí', no: 'No', cash: 'Efectivo', debit: 'Débito', credit: 'Crédito',
        food: 'Mi súper', eating_out: 'Comida hecha', transport: 'Transporte', home: 'Casa y servicios', health: 'Salud', fun: 'Diversión', clothes: 'Ropa y cuidado', education: 'Educación', other_exp: 'Otros egresos',
        salary: 'Sueldo o quincena', extra: 'Ingreso extra', other_inc: 'Otros ingresos',
        sales: 'Ventas o trabajos', merch: 'Mercancía y material', rent: 'Renta', payroll: 'Sueldos', utilities: 'Luz, agua e internet', shipping: 'Transporte y envíos', ads: 'Publicidad', other_oper: 'Otros de operación', accounting: 'Contador y trámites', office: 'Papelería y oficina', taxes: 'Impuestos', interest: 'Intereses y comisiones', move_out: 'Pasa a otro libro', move_in: 'Viene de otro libro', card_pay: 'Pago de tarjeta', card_paid: 'Pago recibido en la tarjeta', opening: 'Saldo inicial', loan_new: 'Préstamo recibido', loan_give: 'Dinero prestado',
        me: 'Personal', cost: 'Costo de lo vendido', oper: 'Gasto de operación', admin: 'Gasto administrativo', fin: 'Financiero', need: 'Necesario', want: 'Gusto' },
    en: { debt_pay: 'Debt payment', invest: 'Investment', loan_back: 'Loan collected', invest_out: 'Investment withdrawn', debt: 'Debt', loan_in: 'Loan taken', loan_out: 'Loan given', expense: 'Expense', income: 'Income', yes: 'Yes', no: 'No', cash: 'Cash', debit: 'Debit', credit: 'Credit',
        food: 'Groceries', eating_out: 'Ready-made food', transport: 'Transport', home: 'Home and bills', health: 'Health', fun: 'Fun', clothes: 'Clothes and care', education: 'Education', other_exp: 'Other expenses',
        salary: 'Salary or paycheck', extra: 'Extra income', other_inc: 'Other income',
        sales: 'Sales or jobs', merch: 'Merchandise and supplies', rent: 'Rent', payroll: 'Payroll', utilities: 'Power, water and internet', shipping: 'Transport and shipping', ads: 'Advertising', other_oper: 'Other operating', accounting: 'Accountant and paperwork', office: 'Office supplies', taxes: 'Taxes', interest: 'Interest and fees', move_out: 'Moved to another book', move_in: 'Came from another book', card_pay: 'Card payment', card_paid: 'Payment received on the card', opening: 'Starting balance', loan_new: 'Loan received', loan_give: 'Money lent',
        me: 'Personal', cost: 'Cost of goods sold', oper: 'Operating expense', admin: 'Administrative expense', fin: 'Financial', need: 'Need', want: 'Treat' },
};
const CSV_ITEM_HEADERS = {
    es: ['Tipo', 'Nombre', 'Con quién', 'Monto original', 'Pagado, cobrado o retirado', 'Pendiente', 'Valor actual', 'Fecha de inicio', 'Vence', 'Nota'],
    en: ['Type', 'Name', 'With whom', 'Original amount', 'Paid, collected or withdrawn', 'Pending', 'Current value', 'Start date', 'Due', 'Note'],
};
// La lista de deudas, inversiones y préstamos para Excel (mismas protecciones contra fórmulas que los movimientos)
function buildItemsCsv(items, lang) {
    const L = lang === 'en' ? 'en' : 'es';
    const w = CSV_WORDS[L];
    const lines = [CSV_ITEM_HEADERS[L].map(csvCell).join(',')];
    for (const it of items) {
        const inv = it.kind === 'invest';
        lines.push([w[it.kind], it.name, it.who, centsText(it.amountCents), centsText(inv ? it.withdrawnCents : it.settledCents), inv ? '' : centsText(it.remainingCents), inv ? centsText(it.valueCents) : '', it.start, it.due, it.note].map(csvCell).join(','));
    }
    return `\uFEFF${lines.join('\r\n')}\r\n`;
}
// La proyección (partidas) y las tandas, para «Descargar»: son datos de la persona
const PLAN_HEADERS = {
    es: ['Qué es', 'Nombre', 'Entra o sale', 'Monto', 'Cada cuándo', 'Desde', 'Hasta', 'Quién paga', 'Mi parte (%)', 'Turnos', 'Mi turno'],
    en: ['What it is', 'Name', 'In or out', 'Amount', 'How often', 'From', 'Until', 'Who pays', 'My share (%)', 'Turns', 'My turn'],
};
const PLAN_WORDS = {
    es: { item: 'Partida', tanda: 'Tanda', in: 'Entra', out: 'Sale', me: 'Yo', other: 'La otra persona', both: 'Entre los dos', month: 'Cada mes', fortnight: 'Quincena', week: 'Semana', biweek: 'Cada dos semanas', days: 'Días del mes', bymonth: 'Según el mes', nth: 'Un día de la semana del mes', year: 'Cada año', once: 'Una sola vez', bimonth: 'Cada 2 meses', quarter: 'Cada 3 meses', half: 'Cada 6 meses' },
    en: { item: 'Item', tanda: 'Savings circle', in: 'In', out: 'Out', me: 'Me', other: 'The other person', both: 'Both of us', month: 'Every month', fortnight: 'Twice a month', week: 'Every week', biweek: 'Every two weeks', days: 'Days of the month', bymonth: 'Depends on the month', nth: 'A weekday of the month', year: 'Every year', once: 'Just once', bimonth: 'Every 2 months', quarter: 'Every 3 months', half: 'Every 6 months' },
};
function buildPlanCsv(items, tandas, lang) {
    const L = lang === 'en' ? 'en' : 'es';
    const w = PLAN_WORDS[L];
    const lines = [PLAN_HEADERS[L].map(csvCell).join(',')];
    for (const it of items) lines.push([w.item, it.name, w[it.dir] || it.dir, centsText(it.amountCents), w[it.freq] || it.freq, it.start, it.end, it.dir === 'out' ? w[it.who] || it.who : '', it.who === 'both' ? it.pct : '', '', ''].map(csvCell).join(','));
    for (const t of tandas) lines.push([w.tanda, t.name, '', centsText(t.amountCents), w[t.freq] || t.freq, t.dates && t.dates[0] ? t.dates[0].date : '', '', '', '', t.turns, t.myTurn].map(csvCell).join(','));
    return `\uFEFF${lines.join('\r\n')}\r\n`;
}
function buildCsv(rows, lang, books = []) {
    const L = lang === 'en' ? 'en' : 'es';
    const w = CSV_WORDS[L];
    const lines = [CSV_HEADERS[L].map(csvCell).join(',')];
    const names = new Map(books.map((b) => [b.id, b.name]));
    for (const r of rows) {
        const cls = BIZ_CLASS[r.category] || r.need || '';
        lines.push([r.date, w[r.kind], centsText(r.amountCents), w[r.category] || r.category, w[r.account] || r.account, r.note, r.hasReceipt ? w.yes : w.no, r.book ? names.get(r.book) || '' : w.me, cls ? w[cls] : ''].map(csvCell).join(','));
    }
    return `﻿${lines.join('\r\n')}\r\n`;
}

module.exports = {
    EXPENSE_CATEGORIES, INCOME_CATEGORIES, ACCOUNTS, KINDS, NOTE_MAX, GOAL_NAME_MAX, MAX_MOVEMENTS, MAX_RECEIPTS, MAX_GOALS, AMOUNT_MAX_CENTS, RECEIPT_MAX_BYTES, RECEIPT_SIDE, PAUSE_KEEP_DAYS, PAGE_SIZE_MAX, CONSENT_VERSION,
    BOOK_KINDS, BOOK_NAME_MAX, MAX_BOOKS, BIZ_CLASS, BIZ_EXPENSE, BIZ_INCOME, MOVE_CATEGORIES, readBookId, readBookView, readBook, readTransfer,
    NEEDS, NEED_CATEGORIES, needOf, SPLIT_DEFAULT, SPLIT_PRESETS, readSplit, UID_RE, oneLine, chars, categoriesOf, looksLikeCardNumber, parseAmount, todayUtc, dateInRange, readMovement, readBudget, readBudgets, readRange, RANGE_MAX_DAYS, readGoal, readMonth,readMonthOrAll, readKindFilter, TREND_MIN, TREND_MAX, TREND_DEFAULT, readTrendMonths, readTrendTo, monthShift, trendMonths, parseReceipt, csvCell, centsText, buildCsv,
    MAX_CARDS, CARD_NAME_MAX, CARD_CATEGORIES, dayIn, shiftCut, nextCut, payOnAfter, cardCycle, readCard, readCardPay, readCardTotal,
    START_CATEGORY, ITEM_OPEN, ITEM_MOVES, NOT_FLOW_CATEGORIES, FIXED_CATEGORIES, readStart, readStock, SPLIT_NAME_MAX,
    CSV_WORDS, ITEM_KINDS, ITEM_ROLES, ROLE_MOVEMENT, LINKED_EXPENSE, LINKED_INCOME, ITEM_NAME_MAX, ITEM_WHO_MAX, MAX_ITEMS, readItem, readItemEvent, buildItemsCsv, buildPlanCsv,
};
