'use strict';
// ---------------------------------------------------------------------------
// DEMO de Umbral (App 2, /mi) · Daniel, 2026-12-21: «un usuario demo, para yo ver cómo lo veo desde entrar… sin ocupar el número de celular… para ver la app UMBRAL».
//
//   Un botón «Probar demo» en la pantalla de entrada (sin celular, sin PIN, sin mensajes) que abre una cuenta de MENTIRAS:
//     · «con datos de ejemplo» (kind = 'data'): una persona llamada «Ana Torres Ruiz» con Capacitación, Notas, Calendario, Finanzas y fechas ya llenas (todo inventado), y
//     · «vacía» (kind = 'empty'): para ver cómo se ve el primer uso (asistente de nombre y color, pantallas sin nada).
//   Es una persona MÁS de ec_persons (is_demo = 1): su «celular» es un marcador de pura letras que ninguna validación acepta (no se puede entrar por /login ni invitarla por celular), su PIN es un secreto al azar que nadie conoce,
//   su sesión dura 24 h y TODO lo suyo se borra al vencer (cada creación y cada hora) o al «Salir de la demo». Para armar los planes de Capacitación «que le manda alguien» se crea una persona de apoyo («Luis Mendoza Prado», demo_kind = 'helper'): sin sesión, se borra junto con su demo.
//   Qué puede hacer una demo: ver endDemoRules.js (lista blanca por omisión NEGADA) y scripts/audit-demo-routes.js (la tabla). Las personas demo NO cuentan en ningún total de la Web (finanzas, notas, consejos, verificación).
//   Defensas del botón público: 6 demos por hora y 20 por día por IP, un tope de 12 por minuto en todo el sistema, y un máximo de 150 demos vivas (DEMO_BUSY). Se pueden ajustar con SGN_DEMO_PER_HOUR, SGN_DEMO_PER_DAY, SGN_DEMO_MAX_LIVE (solo para pruebas).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const rules = require('./endDemoRules');
const en = require('./endNotes');
const cal = require('./endCalendar');
const ef = require('./endFinance');
const trainParser = require('./endTrainDb');

const envInt = (name, dflt) => { const n = Number.parseInt(process.env[name], 10); return Number.isInteger(n) && n > 0 ? n : dflt; };
const DEMO_PERSON = 'Ana Torres Ruiz';
const HELPER_NAME = 'Luis Mendoza Prado';
const PLACEHOLDER = '5500000000';  // el celular de relleno con que se arma el plan «de Luis»; antes de guardarlo se cambia por el marcador de la demo

const TXT = {
    es: {
        catHome: 'Casa', catWork: 'Trabajo', catHealth: 'Salud',
        n1: 'Súper de la semana', n1items: ['Leche y huevos', 'Tortillas', 'Fruta de temporada', 'Detergente'],
        n2: 'Ideas para la junta del lunes', n2body: 'Revisar el avance del mes.\nProponer un día fijo para la capacitación del equipo.\nPedir las fechas de entrega de los proveedores.',
        n3: 'Cita con el dentista', n3body: 'Llevar la radiografía anterior. Preguntar por la limpieza.',
        n4: 'Reparar la llave del baño', n4body: 'Comprar el empaque nuevo y una cinta de teflón.',
        e1: 'Junta de equipo', e1p: 'Sala 2', e2: 'Comida con mamá', e2p: 'Casa de mamá', e3: 'Cita con el dentista', e3p: 'Consultorio', e4: 'Pagar el recibo de luz',
        d1: 'Cumpleaños de mi hermana', d1m: '¡Feliz cumpleaños!', d2: 'Aniversario de trabajo', d2m: '¡Gracias por todo este tiempo!',
        g1: 'Vacaciones en la playa', g2: 'Fondo de emergencia',
        m_salary: 'Quincena', m_rent: 'Renta', m_food: 'Súper', m_eat: 'Comida con amigos', m_transport: 'Gasolina', m_health: 'Farmacia', m_fun: 'Cine', m_gym: 'Gimnasio', m_extra: 'Venta de garage',
        p1: 'Supervisor de Operaciones', p1note: 'Plan para dar el paso a supervisor: lo que hay que saber, practicar y entregar.',
        p1s1: 'Teoría', p1s2: 'Práctica',
        p1a1: 'Prueba: seguridad en bodega', p1a1d: 'Cuatro preguntas sobre las reglas básicas de seguridad.',
        q: [
            { text: '¿Qué haces primero si ves un derrame en el pasillo?', options: ['Lo ignoro', 'Aviso y lo señalizo', 'Lo piso con cuidado'], correct: 1 },
            { text: '¿Cómo se levanta una caja pesada?', options: ['Doblando las rodillas', 'Doblando la espalda', 'Con un solo brazo'], correct: 0 },
            { text: '¿Cuándo se usa el casco?', options: ['Solo en visitas', 'En toda el área de carga', 'Nunca'], correct: 1 },
            { text: '¿Qué indica una salida de emergencia?', options: ['Es una bodega', 'Es una ruta de salida libre', 'Es un atajo'], correct: 1 },
        ],
        p1a2: 'Reporte de un incidente', p1a2d: 'Describe un incidente real o ficticio de tu turno y cómo lo resolverías.', p1a2t: 'Se cayó una tarima en el pasillo 3; se acordonó el área y se avisó al jefe de turno.',
        p1a3: 'Acompañar un turno completo', p1a3d: 'Pasa un turno completo con el supervisor actual y anota lo que aprendes.', p1a3t: 'Acompañé el turno de la mañana; anoté cómo se reparten las tareas.',
        p1a4: 'Proponer una mejora', p1a4d: 'Presenta una mejora sencilla para tu área.',
        p1a5: 'Evaluación final con tu jefe', p1a5d: 'Reunión para revisar tu avance y decidir el siguiente paso.',
        p2: 'Seguridad en bodega', p2note: 'Lo básico antes de tu primer turno.', p2a1: 'Leer el reglamento', p2a2: 'Ver el video de bienvenida', p2a3: 'Conocer las salidas de emergencia',
        p3: 'Inglés para el trabajo', p3note: 'Frases útiles para atender a un proveedor.', p3a1: 'Saludos y presentaciones', p3a2: 'Pedir y dar fechas de entrega', p3a3: 'Llamadas por teléfono',
    },
    en: {
        catHome: 'Home', catWork: 'Work', catHealth: 'Health',
        n1: 'Weekly groceries', n1items: ['Milk and eggs', 'Tortillas', 'Seasonal fruit', 'Laundry detergent'],
        n2: 'Ideas for Monday\'s meeting', n2body: 'Review this month\'s progress.\nPropose a fixed day for team training.\nAsk suppliers for their delivery dates.',
        n3: 'Dentist appointment', n3body: 'Bring the previous X-ray. Ask about the cleaning.',
        n4: 'Fix the bathroom tap', n4body: 'Buy the new washer and some plumber\'s tape.',
        e1: 'Team meeting', e1p: 'Room 2', e2: 'Lunch with mom', e2p: 'Mom\'s house', e3: 'Dentist appointment', e3p: 'Clinic', e4: 'Pay the electricity bill',
        d1: 'My sister\'s birthday', d1m: 'Happy birthday!', d2: 'Work anniversary', d2m: 'Thank you for all this time!',
        g1: 'Beach vacation', g2: 'Emergency fund',
        m_salary: 'Paycheck', m_rent: 'Rent', m_food: 'Groceries', m_eat: 'Lunch with friends', m_transport: 'Gas', m_health: 'Pharmacy', m_fun: 'Movies', m_gym: 'Gym', m_extra: 'Garage sale',
        p1: 'Operations Supervisor', p1note: 'A plan to step up to supervisor: what to know, practice and hand in.',
        p1s1: 'Theory', p1s2: 'Practice',
        p1a1: 'Test: warehouse safety', p1a1d: 'Four questions about the basic safety rules.',
        q: [
            { text: 'What do you do first if you see a spill in the aisle?', options: ['Ignore it', 'Report it and mark it', 'Step over it carefully'], correct: 1 },
            { text: 'How do you lift a heavy box?', options: ['Bending the knees', 'Bending the back', 'With one arm'], correct: 0 },
            { text: 'When is a helmet used?', options: ['Only on visits', 'In the whole loading area', 'Never'], correct: 1 },
            { text: 'What does an emergency exit sign mean?', options: ['It is a storage room', 'It is a clear way out', 'It is a shortcut'], correct: 1 },
        ],
        p1a2: 'Incident report', p1a2d: 'Describe a real or made-up incident from your shift and how you would handle it.', p1a2t: 'A pallet fell in aisle 3; the area was cordoned off and the shift lead was told.',
        p1a3: 'Shadow a full shift', p1a3d: 'Spend a full shift with the current supervisor and write down what you learn.', p1a3t: 'I shadowed the morning shift and noted how tasks are shared out.',
        p1a4: 'Propose an improvement', p1a4d: 'Present a simple improvement for your area.',
        p1a5: 'Final review with your boss', p1a5d: 'A meeting to review your progress and decide the next step.',
        p2: 'Warehouse safety', p2note: 'The basics before your first shift.', p2a1: 'Read the rulebook', p2a2: 'Watch the welcome video', p2a3: 'Learn the emergency exits',
        p3: 'English for work', p3note: 'Useful phrases for dealing with a supplier.', p3a1: 'Greetings and introductions', p3a2: 'Asking for and giving delivery dates', p3a3: 'Phone calls',
    },
};

// Un día «AAAA-MM-DD» a `offset` días de hoy (hora de México: UTC−6)
const dayStr = (offset) => new Date(Date.now() - 6 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
const uid = () => `d${crypto.randomBytes(10).toString('hex')}`;

module.exports = function registerEndDemo(app, deps) {
    const { rateLimit, store, secure, withPerson, newDemoSession, hashPassword, endFinance, endNotes, endCalendar, endTrain, endDates, logAct } = deps;
    const MAX_LIVE = envInt('SGN_DEMO_MAX_LIVE', rules.DEMO_MAX_LIVE);
    const PER_HOUR = envInt('SGN_DEMO_PER_HOUR', rules.DEMO_PER_HOUR);
    const PER_DAY = envInt('SGN_DEMO_PER_DAY', rules.DEMO_PER_DAY);
    const limit = (windowMs, max, code, keyGenerator) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code }, ...(keyGenerator ? { keyGenerator } : {}) });
    const hourly = limit(3600 * 1000, PER_HOUR, 'RATE_LIMIT');
    const daily = limit(86400 * 1000, PER_DAY, 'RATE_LIMIT');
    const burst = limit(60 * 1000, 12, 'DEMO_BUSY', () => 'all'); // todo el sistema junto: 12 demos por minuto como máximo
    const actionLimiter = limit(60 * 1000, 20, 'RATE_LIMIT');
    let pinHash = null; // el PIN de una demo es un secreto al azar que NADIE conoce (ni se guarda); se calcula una sola vez
    const getPinHash = async () => { if (!pinHash) pinHash = await hashPassword(crypto.randomBytes(24).toString('hex')); return pinHash; };

    // ---------- llenar la demo con datos de ejemplo (todo inventado) ----------
    // Devuelve { seeded: { módulo: cantidad }, skipped: [módulo…] }: lo que no se pudo sembrar se avisa en vez de fallar la demo entera
    function seedDemo(personId, helperId, lang) {
        const x = TXT[lang === 'en' ? 'en' : 'es'];
        const seeded = {}; const skipped = [];
        const step = (name, fn) => { try { seeded[name] = fn(); } catch (err) { skipped.push(`${name}: ${err && err.message ? err.message : err}`); } };

        step('notes', () => {
            const cats = {};
            [['home', x.catHome, 'green', 'home'], ['work', x.catWork, 'blue', 'briefcase'], ['health', x.catHealth, 'red', 'health']].forEach(([k, name, color, icon]) => {
                const p = en.readCategory({ name, color, icon }); if (p.code) throw new Error(`cat ${p.code}`);
                const made = endNotes.createCat(personId, p.fields); if (made.error) throw new Error(`cat ${made.error}`);
                cats[k] = (made.cat || made).id;
            });
            const mk = (body) => { const p = en.readNote({ uid: uid(), ...body }); if (p.code) throw new Error(`note ${p.code}`); const made = endNotes.createNote(personId, p.fields); if (made.error) throw new Error(`note ${made.error}`); return 1; };
            let n = 0;
            n += mk({ title: x.n1, kind: 'list', catId: cats.home, pinned: true, items: x.n1items.map((text, i) => ({ text, done: i === 0 })) });
            n += mk({ title: x.n2, body: x.n2body, catId: cats.work });
            n += mk({ title: x.n3, body: x.n3body, catId: cats.health, kind: 'event', startOn: dayStr(4), startTime: '10:30' });
            n += mk({ title: x.n4, body: x.n4body, catId: cats.home, kind: 'plan', status: 'todo', priority: 2, endOn: dayStr(7) });
            return n;
        });

        step('calendar', () => {
            const mk = (body) => { const p = cal.readEvent({ uid: uid(), ...body }); if (p.code) throw new Error(`event ${p.code}`); const made = endCalendar.createEvent(personId, p.fields); if (made.error) throw new Error(`event ${made.error}`); return 1; };
            let n = 0;
            n += mk({ title: x.e1, day: dayStr(1), startTime: '09:00', endTime: '10:00', place: x.e1p, color: 'violet', remind: 10 });
            n += mk({ title: x.e2, day: dayStr(3), startTime: '14:00', endTime: '16:00', place: x.e2p, color: 'green' });
            n += mk({ title: x.e3, day: dayStr(4), startTime: '10:30', endTime: '11:30', place: x.e3p, color: 'teal', remind: 60 });
            n += mk({ title: x.e4, day: dayStr(6), color: 'gold' });
            return n;
        });

        step('dates', () => {
            if (!endDates || typeof endDates.personEdit !== 'function' || !endDates.personEdit()) return 0; // «mis fechas» está apagado en este servidor: no se siembra
            let n = 0;
            [[x.d1, x.d1m, 'fiesta', dayStr(20).slice(5)], [x.d2, x.d2m, 'sobrio', dayStr(50).slice(5)]].forEach(([name, message, style, md]) => {
                const r = endDates.readOwnInput({ name, message, style, repeat: 'yearly', date: `2000-${md}` });
                if (r.code || r.error) throw new Error(`date ${r.code || r.error}`);
                const made = endDates.createOwn(personId, r.value); if (made && made.error) throw new Error(`date ${made.error}`); n += 1;
            });
            return n;
        });

        step('finance', () => {
            endFinance.acceptConsent(personId, 'MXN');
            endFinance.proj.markReady(personId, dayStr(0), true); // sin candado: quien prueba la demo ve Análisis, Compras y Movimientos
            const mv = (kind, category, amount, date, note, account) => {
                const p = ef.readMovement({ uid: uid(), kind, category, amount, date, note, account: account || 'debit' }); if (p.code) throw new Error(`movement ${p.code}`);
                const made = endFinance.createMovement(personId, p.fields); if (made.error) throw new Error(`movement ${made.error}`); return 1;
            };
            let n = 0;
            n += mv('income', 'salary', 9250, dayStr(-1), x.m_salary);
            n += mv('income', 'salary', 9250, dayStr(-16), x.m_salary);
            n += mv('income', 'extra', 850, dayStr(-9), x.m_extra, 'cash');
            n += mv('expense', 'home', 4200, dayStr(-2), x.m_rent);
            n += mv('expense', 'food', 1245.5, dayStr(-3), x.m_food, 'credit');
            n += mv('expense', 'eating_out', 380, dayStr(-4), x.m_eat, 'cash');
            n += mv('expense', 'transport', 520, dayStr(-6), x.m_transport);
            n += mv('expense', 'health', 450, dayStr(-8), x.m_health, 'cash');
            n += mv('expense', 'fun', 240, dayStr(-10), x.m_fun, 'credit');
            n += mv('expense', 'education', 600, dayStr(-12), x.m_gym);
            n += mv('expense', 'food', 980, dayStr(-14), x.m_food, 'credit');
            [['food', 3500], ['transport', 1200], ['fun', 800]].forEach(([category, amount]) => { const b = ef.readBudget({ category, amount }); if (b.code) throw new Error(`budget ${b.code}`); endFinance.setBudget(personId, b.category, b.cents); });
            [[x.g1, 12000, 4800], [x.g2, 30000, 9000]].forEach(([name, target, saved]) => { const g = ef.readGoal({ name, target, saved }); if (g.code) throw new Error(`goal ${g.code}`); const made = endFinance.createGoal(personId, g.fields); if (made && made.error) throw new Error(`goal ${made.error}`); });
            return n;
        });

        step('training', () => {
            const { db } = require('./db');
            const swap = (parsed) => { // cambia el celular de relleno por el marcador de la demo (la persona demo no tiene celular de verdad)
                const demoPhone = store.getPerson(personId).phone;
                parsed.people.forEach((p) => { if (p.phone === PLACEHOLDER) p.phone = demoPhone; });
                parsed.sections.forEach((s) => s.items.forEach((it) => { it.resp = it.resp.map((r) => (r === PLACEHOLDER ? demoPhone : r)); }));
                return parsed;
            };
            const readOrThrow = (body) => { const p = trainParser.readPlan(body); if (p.code) throw new Error(`plan ${p.code}`); return p; };
            const assignOf = (planId, rid) => db.prepare('SELECT id FROM ec_train_assign WHERE plan_id = ? AND recipient_id = ?').get(planId, rid).id;
            const itemIds = (planId) => db.prepare('SELECT id FROM ec_train_items WHERE plan_id = ? ORDER BY pos, id').all(planId).map((r) => r.id);
            let plans = 0;

            // 1) «Supervisor de Operaciones»: el plan que Luis le armó (Promoción · Individual · Laboral)
            const p1 = swap(readOrThrow({
                name: x.p1, note: x.p1note, kind: 'promotion', area: 'work', mode: 'individual', people: [{ phone: PLACEHOLDER }],
                sections: [
                    { title: x.p1s1, items: [
                        { title: x.p1a1, descr: x.p1a1d, eval: 'test', passMin: 70, attempts: 3, resp: [PLACEHOLDER], questions: x.q },
                        { title: x.p1a2, descr: x.p1a2d, entrega: 'text', eval: 'review', passMin: 70, resp: [PLACEHOLDER] },
                    ] },
                    { title: x.p1s2, dep: 1, items: [
                        { title: x.p1a3, descr: x.p1a3d, entrega: 'text', eval: 'review', passMin: 70, resp: [PLACEHOLDER] },
                        { title: x.p1a4, descr: x.p1a4d, entrega: 'link', dep: 3, resp: [PLACEHOLDER] },
                        { title: x.p1a5, descr: x.p1a5d, due: dayStr(10), resp: [PLACEHOLDER] },
                    ] },
                ],
            }));
            const c1 = endTrain.createPlan(helperId, p1); if (c1.error) throw new Error(`plan1 ${c1.error}`);
            const a1 = assignOf(c1.id, personId); const it1 = itemIds(c1.id);
            endTrain.answer(personId, a1, 'accept'); endTrain.setMain(personId, a1, true);
            const t = endTrain.testStart(personId, it1[0]); if (t.error) throw new Error(`test ${t.error}`);
            t.questions.forEach((q, i) => endTrain.testAnswer(personId, t.attemptId, q.id, x.q[i].correct));
            const fin = endTrain.testFinish(personId, t.attemptId, {}); if (fin.error) throw new Error(`test finish ${fin.error}`);
            let r = endTrain.submit(personId, it1[1], { text: x.p1a2t }); if (r.error) throw new Error(`submit ${r.error}`);
            r = endTrain.grade(helperId, a1, it1[1], 80, ''); if (r.error) throw new Error(`grade ${r.error}`);
            r = endTrain.submit(personId, it1[2], { text: x.p1a3t }); if (r.error) throw new Error(`submit2 ${r.error}`);
            plans += 1;

            // 2) «Seguridad en bodega»: un plan propio ya terminado
            //    (PENDIENTE al llegar los certificados de Capacitación: aquí se podría dejar emitido el certificado de este plan terminado y firmado de ejemplo; las rutas nuevas de certificados quedan BLOQUEADAS para la demo hasta que se agreguen a endDemoRules.js a propósito)
            const c2 = endTrain.createPlan(personId, readOrThrow({ name: x.p2, note: x.p2note, kind: 'induction', area: 'work', self: true, sections: [{ title: '', items: [{ title: x.p2a1 }, { title: x.p2a2 }, { title: x.p2a3 }] }] }));
            if (c2.error) throw new Error(`plan2 ${c2.error}`);
            itemIds(c2.id).forEach((id) => { const m = endTrain.mark(personId, id, 'done'); if (m.error) throw new Error(`mark ${m.error}`); });
            plans += 1;

            // 3) «Inglés para el trabajo»: un plan personal a medias
            const c3 = endTrain.createPlan(personId, readOrThrow({ name: x.p3, note: x.p3note, kind: 'development', area: 'personal', self: true, sections: [{ title: '', items: [{ title: x.p3a1 }, { title: x.p3a2, due: dayStr(14) }, { title: x.p3a3 }] }] }));
            if (c3.error) throw new Error(`plan3 ${c3.error}`);
            const ids3 = itemIds(c3.id);
            endTrain.mark(personId, ids3[0], 'done'); endTrain.mark(personId, ids3[1], 'start');
            plans += 1;
            return plans;
        });

        step('tours', () => { store.markTourSeen(personId, 'start'); return 1; }); // la demo con datos no abre sola el recorrido «Conocer la app» (se repite desde Ayuda)
        return { seeded, skipped };
    }

    // ---------- crear / borrar ----------
    async function createGroup(kind, lang) {
        store.purgeExpiredDemos();
        if (store.countLiveDemos() >= MAX_LIVE) return { error: 'DEMO_BUSY' };
        const hash = await getPinHash();
        const person = store.createDemoPerson({ name: DEMO_PERSON, kind, pinHash: hash, hours: rules.DEMO_HOURS });
        let helper = null; let report = { seeded: {}, skipped: [] };
        try {
            if (kind === 'data') {
                helper = store.createDemoPerson({ name: HELPER_NAME, kind: 'helper', pinHash: hash, hours: rules.DEMO_HOURS * 2, ownerId: person.id });
                report = seedDemo(person.id, helper.id, lang);
            }
        } catch (err) { store.deleteDemoGroup(person.id); throw err; }
        return { person: store.getPerson(person.id), report };
    }

    // POST /api/public/mi/demo · público (sin sesión): abre una demo y contesta lo mismo que /login
    app.post('/api/public/mi/demo', burst, hourly, daily, secure, async (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const kind = body.kind === 'data' || body.kind === 'empty' ? body.kind : '';
        if (!kind) return res.status(400).json({ code: 'KIND' });
        const lang = body.lang === 'en' ? 'en' : 'es';
        try {
            const made = await createGroup(kind, lang);
            if (made.error) return res.status(503).json({ code: made.error });
            res.status(201).json(newDemoSession(made.person));
        } catch (err) {
            console.error('[demo] no se pudo crear la demo:', err && err.message ? err.message : err);
            res.status(500).json({ code: 'DEMO_FAILED' });
        }
    });
    // POST /api/public/mi/demo/reset · «Reiniciar demo»: borra todo lo de esta demo y abre una nueva igual (otra sesión)
    app.post('/api/public/mi/demo/reset', actionLimiter, secure, withPerson, async (req, res) => {
        const me = req.mi.person;
        if (!me.isDemo || me.demoKind === 'helper') return res.status(403).json({ code: 'NOT_DEMO' });
        const lang = (req.body && req.body.lang) === 'en' ? 'en' : 'es';
        try {
            const kind = me.demoKind === 'empty' ? 'empty' : 'data';
            store.deleteDemoGroup(me.id);
            const made = await createGroup(kind, lang);
            if (made.error) return res.status(503).json({ code: made.error });
            res.status(201).json(newDemoSession(made.person));
        } catch (err) {
            console.error('[demo] no se pudo reiniciar la demo:', err && err.message ? err.message : err);
            res.status(500).json({ code: 'DEMO_FAILED' });
        }
    });
    // POST /api/public/mi/demo/exit · «Salir de la demo»: se borra la demo (y su persona de apoyo) con todo lo suyo
    app.post('/api/public/mi/demo/exit', actionLimiter, secure, withPerson, (req, res) => {
        const me = req.mi.person;
        if (!me.isDemo || me.demoKind === 'helper') return res.status(403).json({ code: 'NOT_DEMO' });
        store.deleteDemoGroup(me.id);
        res.json({ ok: true });
    });

    // Borra las demos vencidas: al arrancar (con calma) y cada hora; también en cada creación (createGroup)
    const sweep = () => { try { store.purgeExpiredDemos(); } catch (err) { console.error('[demo] limpieza:', err && err.message ? err.message : err); } };
    setTimeout(sweep, 15 * 1000).unref();
    setInterval(sweep, 3600 * 1000).unref();

    return { seedDemo, createGroup, sweep, limits: { MAX_LIVE, PER_HOUR, PER_DAY } };
};
module.exports.TXT = TXT;
