'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Probar mes de prueba» y «Contratar» de cada servicio de la App 2 (Daniel, 2026-12-15: «que la opción de cada una diga probar mes de prueba y contratar, y al dar clic ya salga la opción de cobro»
// y «que no tenga que habilitar en SaaS para todos... sino usar su mes de prueba»). Dos tablas y UNA sola puerta:
//
//   umbral_service_settings   CONFIGURACIÓN de cada servicio (la captura el equipo de SGN en la Web › UMBRAL › «Cobro del servicio»): plan, precio al mes (sin precio = «Sin definir»), días de prueba (30 de fábrica,
//                             1 a 90), «cómo se paga» (texto libre que escribe SGN: aquí nunca hay números de tarjeta ni de cuenta) y «cerrar a todas las personas» (emergencia). Se CONSERVA en el Reinicio del Sistema.
//   umbral_service_access     LO QUE HIZO CADA PERSONA con cada servicio (una fila por persona y servicio): cuándo empezó su prueba (UNA sola vez; repetir no la reinicia), si pidió contratar, si el equipo lo confirmó
//                             o lo rechazó y hasta qué fecha quedó contratado. Son CAPTURAS: se borran con la persona (ON DELETE CASCADE) y con el Reinicio del Sistema.
//
// SGN no cobra ni guarda tarjetas aquí: «Contratar» solo crea una SOLICITUD que el equipo confirma a mano (con una fecha «hasta»). Nada de esto mueve dinero.
//
// LA PUERTA (`can(personId, service)`) = el servicio NO está cerrado (por el botón «cerrado a todas»; el interruptor viejo en CERRADO YA NO cierra: nació apagado y quedaba en «cerrado» con solo apagarlo una vez) Y la persona tiene (prueba vigente O contratado vigente O el servicio
// está abierto para todas con el interruptor viejo). Los interruptores globales viejos NO se borraron: «ausente» (nunca se tocó) ya no bloquea la prueba, «abierto» sigue significando «para todas las personas, sin
// prueba» y «cerrado» ya NO bloquea la prueba ni el contrato (solo se muestra en la pantalla de cobro; para cerrar un servicio se usa «Cerrar este servicio a todas las personas»). Al terminar la prueba el servicio queda CERRADO para esa persona sin borrar sus datos; «Mis datos» (descargar y borrar) nunca pasa por aquí.
//
// Horas en UTC al guardar. Un contrato «hasta el AAAA-MM-DD» vale hasta el FIN de ese día en la Ciudad de México (UTC-6, sin horario de verano): se guarda la fecha tal cual y se compara con ese corte.
//
// PAGO POR TRANSFERENCIA Y COMPROBANTE (Daniel, 2026-12-15: «que se muestre la cuenta de depósito, con los datos que debe colocar, concepto definido, y subir la captura o foto de pago»). SGN sigue SIN cobrar ni mover dinero: solo ENSEÑA la
// cuenta donde la persona paga por su banco y RECIBE la imagen de su comprobante; el equipo la mira en la Web y confirma o rechaza a mano. Dos tablas nuevas y una columna:
//   umbral_payment_account   LA cuenta de depósito (una sola fila, la misma para todos los servicios): banco, titular, CLABE (18 dígitos con su dígito verificador; un número de tarjeta se rechaza) y el prefijo del concepto. La captura el
//                            equipo en la Web › «Cobro del servicio». Sin banco, titular y CLABE la hoja dice «Por definir» y NO deja subir comprobante. Se CONSERVA en el Reinicio del Sistema.
//   umbral_payment_proofs    el comprobante de cada solicitud (una imagen por solicitud, ya reducida a JPEG y sin los datos ocultos de la cámara). Solo la ve la persona y quien confirma pagos en la Web (hoja a2). Se BORRA a los
//                            60 días de que el equipo confirmó o rechazó; se borra también con la persona y con el Reinicio.
//   umbral_service_access.decision_note   el motivo que escribe el equipo al rechazar («El monto no coincide»).
// El CONCEPTO lo arma el sistema (la persona no lo escribe): «UMBRAL» + el servicio + el número de la solicitud, como «UMBRAL FACTURAS 0042»; así cada pago se reconoce sin dudas.
// ---------------------------------------------------------------------------

// Los servicios de UMBRAL (los siete que pidió Daniel y, después, Notas, Calendario y Consejos), en el orden de la pantalla «Servicios». `ready` = ya hay algo que abrir; connect y gps todavía no.
// Consejos (Daniel, 2026-12-21: «al final del día es un servicio»): ya NO es «para todos»; tiene su mes de prueba y su contrato como los demás (su interruptor viejo, mi_tips_enabled, solo vale '1' = abierto para todas).
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'checador', 'mercadito', 'library', 'storage', 'analysis'];
const READY = { finance: true, invoices: true, connect: false, gps: false, invest: true, loans: true, spaces: true, notes: true, calendar: true, tips: true, frases: true, training: true, checador: false, mercadito: false, library: false, storage: false, analysis: false };
// Conecta (2026-12-19, pieza 1) nace APAGADO: `ready` sale de su interruptor global (system_state.mi_connect_enabled = '1'; lo abre el equipo de SGN en Web › UMBRAL › Conecta). Cerrado = «Próximamente», como GPS. El getter se instala al crear el módulo (necesita la base).
const CONNECT_SWITCH = 'mi_connect_enabled';
// Checador de la persona (Daniel, 2026-12-22; construido 2026-12-22): el servicio «checador» (Checador personal y, si es dueña de un grupo, «Mi equipo») nace APAGADO: `ready` sale de sus dos interruptores globales (system_state.chk_personal_enabled / chk_team_enabled = '1'; los abre el equipo de SGN
// en Web › UMBRAL › Checador y, para abrirlos, hace falta la llave CHECADOR_ENC_KEY). Con los dos cerrados el servicio ni se dibuja. El mes de prueba y el contrato son los de siempre.
const CHECADOR_SWITCHES = ['chk_personal_enabled', 'chk_team_enabled'];
// Mercadito (Daniel, 2026-12-22; pieza 1): el servicio donde las personas que lo contratan suben lo que ya no quieren para venderlo o cambiarlo y compran lo que les guste. Nace APAGADO: `ready` sale de su interruptor global
// (system_state.mkt_enabled = '1'; lo abre el equipo de SGN en Web › UMBRAL › Mercadito). Cerrado = «Próximamente», como GPS. El mes de prueba y el contrato son los de siempre. SGN nunca guarda tarjetas ni mueve dinero.
const MERCADITO_SWITCH = 'mkt_enabled';
// «Mi biblioteca y Análisis» (Daniel, 2026-12-24): tres servicios que nacen APAGADOS, cada uno con su interruptor (SGN los abre en Web › UMBRAL › Mi biblioteca). «storage» (espacio propio) no tiene ficha: se contrata desde «Míos».
const LIBRARY_SWITCHES = { library: 'lib_enabled', storage: 'lib_storage_enabled', analysis: 'anl_enabled' };
// El interruptor GLOBAL viejo de cada servicio (system_state: '1' = abierto para todas, '0' = apagado (ya NO bloquea nada: solo se muestra), sin fila = nunca se tocó). Préstamos cuelga además de «Oportunidades» (invest).
const OLD_SWITCH = { finance: 'mi_finance_enabled', invoices: 'mi_inv_enabled', invest: 'mi_opp_enabled', loans: 'mi_loan_enabled', spaces: 'mi_space_enabled', notes: 'mi_notes_enabled', tips: 'mi_tips_enabled' };
const PARENT_SWITCH = { loans: 'mi_opp_enabled' };

const TRIAL_DEFAULT = 30;
const TRIAL_MIN = 1;
const TRIAL_MAX = 90;
const PLAN_DEFAULT = 'Mensual';
const PLAN_MAX = 30;
const HOW_MAX = 300;
const PRICE_MAX_CENTS = 99999999; // 999,999.99
const CURRENCY = 'MXN';
const DAY_MS = 86400000;
const MX_OFFSET_MS = 6 * 3600 * 1000; // la Ciudad de México es UTC-6 todo el año

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
// El fin (UTC) del día «AAAA-MM-DD» en la Ciudad de México
const endOfMxDay = (date) => Date.parse(`${date}T23:59:59Z`) + MX_OFFSET_MS;

// «Cómo se paga» es un texto que escribe el equipo, pero nunca debe llevar un número de tarjeta o de cuenta: se rechaza 13 o más dígitos seguidos (con o sin espacios, puntos o guiones entre ellos).
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);

// ---- la cuenta de depósito y el comprobante ----
const BANK_MAX = 40;
const HOLDER_MAX = 60;
const PREFIX_MAX = 12;
const PREFIX_DEFAULT = 'UMBRAL';
const REASON_MAX = 120;
const PROOF_KEEP_DAYS = 60;        // el comprobante se borra a los 60 días de que el equipo confirmó o rechazó
const PROOF_MAX_BYTES = 5 * 1024 * 1024; // la imagen que llega (el servidor la reduce)
// «Qué revisar» (Daniel, 2026-12-21): las 5 revisiones automáticas del comprobante, en este orden FIJO (se guardan como 5 letras «1/0» en umbral_payment_account.review_checks; el orden nunca cambia, lo nuevo va al final)
const REVIEW_CHECKS = ['account', 'concept', 'amount', 'date', 'repeat'];
const checksOf = (text) => Object.fromEntries(REVIEW_CHECKS.map((k, i) => [k, String(text || '').charAt(i) !== '0'])); // sin texto o texto corto = encendida (todas nacen encendidas)
const checksText = (obj) => REVIEW_CHECKS.map((k) => (obj && obj[k] === false ? '0' : '1')).join('');
const NOTICE_DAYS = 14;            // la campana avisa de una decisión durante 2 semanas
// La palabra del servicio dentro del concepto: en mayúsculas y SIN acentos ni símbolos (los bancos recortan o rechazan los conceptos con caracteres raros)
const CONCEPT_WORD = { finance: 'FINANZAS', invoices: 'FACTURAS', connect: 'CONECTA', gps: 'GPS', invest: 'INVERSIONES', loans: 'PRESTAMOS', spaces: 'EQUIPO', notes: 'NOTAS', calendar: 'CALENDARIO', training: 'CAPACITACION', tips: 'CONSEJOS', frases: 'FRASES', checador: 'CHECADOR', mercadito: 'MERCADITO', library: 'BIBLIOTECA', storage: 'ESPACIO', analysis: 'ANALISIS' };
// Una CLABE son 18 dígitos y el último es un dígito verificador (pesos 3, 7, 1 repetidos): así se rechaza un número mal copiado y cualquier número de tarjeta (15 o 16 dígitos)
const clabeOk = (digits) => {
    if (!/^\d{18}$/.test(digits)) return false;
    const weights = [3, 7, 1];
    let sum = 0;
    for (let i = 0; i < 17; i += 1) sum += (Number(digits[i]) * weights[i % 3]) % 10;
    return (10 - (sum % 10)) % 10 === Number(digits[17]);
};
const clabeText = (digits) => String(digits || '').replace(/^(\d{4})(\d{4})(\d{4})(\d{4})(\d{2})$/, '$1 $2 $3 $4 $5');
const maskClabe = (digits) => (digits ? `•••• •••• •••• ••${String(digits).slice(-4)}` : '');

// Lo que el equipo captura de la cuenta: cada campo es opcional (solo se cambia lo que llega); vacío = «Por definir»
function readAccount(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    const text = (key, max, code) => {
        if (b[key] === undefined) return null;
        if (b[key] !== null && typeof b[key] !== 'string') return { error: code };
        const v = oneLine(b[key]);
        if (chars(v) > max || looksLikeLongNumber(v)) return { error: code };
        return { value: v };
    };
    const bank = text('bank', BANK_MAX, 'BANK'); if (bank) { if (bank.error) return bank; out.bank = bank.value; }
    const holder = text('holder', HOLDER_MAX, 'HOLDER'); if (holder) { if (holder.error) return holder; out.holder = holder.value; }
    if (b.clabe !== undefined) {
        if (b.clabe !== null && typeof b.clabe !== 'string') return { error: 'CLABE' };
        const digits = String(b.clabe || '').replace(/[\s\-]/g, '');
        if (digits && !clabeOk(digits)) return { error: 'CLABE' };
        out.clabe = digits;
    }
    if (b.prefix !== undefined) {
        if (b.prefix !== null && typeof b.prefix !== 'string') return { error: 'PREFIX' };
        const v = oneLine(b.prefix).toUpperCase();
        if (v && !/^[A-Z0-9 ]+$/.test(v)) return { error: 'PREFIX' };
        if (chars(v) > PREFIX_MAX || /\d{5,}/.test(v)) return { error: 'PREFIX' };
        out.prefix = v || PREFIX_DEFAULT;
    }
    // «Qué revisar»: { account?, concept?, amount?, date?, repeat? } con true/false (solo se cambia lo que llega)
    if (b.checks !== undefined) {
        if (!b.checks || typeof b.checks !== 'object' || Array.isArray(b.checks)) return { error: 'CHECKS' };
        const c = {};
        for (const k of Object.keys(b.checks)) {
            if (!REVIEW_CHECKS.includes(k) || typeof b.checks[k] !== 'boolean') return { error: 'CHECKS' };
            c[k] = b.checks[k];
        }
        if (!Object.keys(c).length) return { error: 'CHECKS' };
        out.checks = c;
    }
    return { fields: out };
}
// El motivo con que el equipo rechaza un pago: una línea corta, sin números largos (nunca se copia un número de cuenta o tarjeta)
function readReason(raw) {
    if (raw === undefined || raw === null || raw === '') return { reason: '' };
    if (typeof raw !== 'string') return { error: 'REASON' };
    const v = oneLine(raw);
    if (chars(v) > REASON_MAX || looksLikeLongNumber(v)) return { error: 'REASON' };
    return { reason: v };
}

function readSettings(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    if (b.planName !== undefined) {
        if (typeof b.planName !== 'string') return { error: 'PLAN' }; // un objeto o un número no es un nombre de plan
        const v = oneLine(b.planName);
        if (!v || chars(v) > PLAN_MAX) return { error: 'PLAN' };
        out.planName = v;
    }
    if (b.price !== undefined) {
        if (b.price === null || b.price === '') out.priceCents = null;
        else {
            const t = String(b.price).trim().replace(/^\$/, '').replace(/,/g, '');
            if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return { error: 'PRICE' };
            const cents = Math.round(Number(t) * 100);
            if (!Number.isFinite(cents) || cents < 0 || cents > PRICE_MAX_CENTS) return { error: 'PRICE' };
            out.priceCents = cents;
        }
    }
    if (b.trialDays !== undefined) {
        const n = typeof b.trialDays === 'string' && /^\d{1,3}$/.test(b.trialDays.trim()) ? Number(b.trialDays) : b.trialDays;
        if (!Number.isInteger(n) || n < TRIAL_MIN || n > TRIAL_MAX) return { error: 'TRIAL_DAYS' };
        out.trialDays = n;
    }
    if (b.howToPay !== undefined) {
        if (b.howToPay !== null && typeof b.howToPay !== 'string') return { error: 'HOW' }; // solo texto (vacío o null = «Por definir»)
        const v = oneLine(b.howToPay);
        if (chars(v) > HOW_MAX) return { error: 'HOW_LONG' };
        if (looksLikeLongNumber(v)) return { error: 'HOW_NUMBER' };
        out.howToPay = v;
    }
    if (b.closedAll !== undefined) {
        if (typeof b.closedAll !== 'boolean') return { error: 'CLOSED' };
        out.closedAll = b.closedAll;
    }
    return { fields: out };
}

module.exports = function createEndUmbralServicesDb(db, { endPersons } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_service_settings (
            service      TEXT PRIMARY KEY,
            plan_name    TEXT NOT NULL DEFAULT '${PLAN_DEFAULT}',
            price_cents  INTEGER,
            currency     TEXT NOT NULL DEFAULT '${CURRENCY}',
            trial_days   INTEGER NOT NULL DEFAULT ${TRIAL_DEFAULT},
            how_to_pay   TEXT NOT NULL DEFAULT '',
            closed_all   INTEGER NOT NULL DEFAULT 0,
            updated_at   TEXT NOT NULL DEFAULT '',
            updated_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS umbral_service_access (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id        INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            service          TEXT NOT NULL,
            trial_started_at TEXT NOT NULL DEFAULT '',
            trial_ends_at    TEXT NOT NULL DEFAULT '',
            request_status   TEXT NOT NULL DEFAULT '',
            requested_at     TEXT NOT NULL DEFAULT '',
            decided_at       TEXT NOT NULL DEFAULT '',
            decided_by       TEXT NOT NULL DEFAULT '',
            contracted_until TEXT NOT NULL DEFAULT '',
            created_at       TEXT NOT NULL,
            updated_at       TEXT NOT NULL,
            UNIQUE (person_id, service)
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_access_service ON umbral_service_access (service, request_status);
        CREATE TABLE IF NOT EXISTS umbral_payment_account (
            id             INTEGER PRIMARY KEY CHECK (id = 1),
            bank           TEXT NOT NULL DEFAULT '',
            holder         TEXT NOT NULL DEFAULT '',
            clabe          TEXT NOT NULL DEFAULT '',
            concept_prefix TEXT NOT NULL DEFAULT '${PREFIX_DEFAULT}',
            updated_at     TEXT NOT NULL DEFAULT '',
            updated_by     TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS umbral_payment_proofs (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            access_id     INTEGER NOT NULL UNIQUE REFERENCES umbral_service_access(id) ON DELETE CASCADE,
            mime          TEXT NOT NULL DEFAULT 'image/jpeg',
            photo         BLOB NOT NULL,
            bytes         INTEGER NOT NULL DEFAULT 0,
            uploaded_at   TEXT NOT NULL,
            review_status TEXT NOT NULL DEFAULT 'pending',
            reviewed_at   TEXT NOT NULL DEFAULT ''
        );
    `);
    // El motivo del rechazo: columna agregada sin tocar lo ya guardado
    if (!db.prepare('PRAGMA table_info(umbral_service_access)').all().some((c) => c.name === 'decision_note')) {
        db.exec("ALTER TABLE umbral_service_access ADD COLUMN decision_note TEXT NOT NULL DEFAULT ''");
    }
    // El mes gratis por invitar (Daniel, 2026-12-29): hasta cuándo llega. No gasta la prueba del servicio.
    if (!db.prepare('PRAGMA table_info(umbral_service_access)').all().some((c) => c.name === 'gift_until')) {
        db.exec("ALTER TABLE umbral_service_access ADD COLUMN gift_until TEXT NOT NULL DEFAULT ''");
    }
    // REVISIÓN AUTOMÁTICA DEL COMPROBANTE (Daniel, 2026-12-21): columnas nuevas, agregadas una por una y sin tocar lo ya guardado (una base vieja las recibe al arrancar).
    //   umbral_payment_proofs:  img_hash (sha256 de la imagen), key_hash (sha256 de la «clave de rastreo» normalizada: solo el hash, nunca la clave), ocr_state (el peor resultado: ok/wn/bad/un, o «na» = no se pudo revisar),
    //                           ocr_json (el resultado COMPACTO: un código por revisión, el monto y la fecha leídos y las posiciones 0-1 de las marcas; NUNCA el texto leído), ocr_sig (con qué cuenta, precio e interruptores se revisó), ocr_at.
    //                           Todo se borra junto con la imagen (a los 60 días) porque vive en el mismo renglón.
    //   umbral_payment_account: review_checks («Qué revisar»: 5 letras 1/0 en el orden de REVIEW_CHECKS; la cuenta se conserva en el Reinicio y estas letras también).
    const addColumn = (table, name, ddl) => {
        if (db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === name)) return false;
        try { db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`); return true; } catch (e) { console.error(`[umbral-comprobantes] no se pudo agregar ${table}.${name}:`, e && e.message); return false; }
    };
    const hashAdded = addColumn('umbral_payment_proofs', 'img_hash', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_proofs', 'key_hash', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_proofs', 'ocr_state', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_proofs', 'ocr_json', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_proofs', 'ocr_sig', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_proofs', 'ocr_at', "TEXT NOT NULL DEFAULT ''");
    addColumn('umbral_payment_account', 'review_checks', "TEXT NOT NULL DEFAULT '11111'");
    const sha256 = (data) => require('crypto').createHash('sha256').update(data).digest('hex');
    // Los comprobantes que ya estaban guardados reciben su hash de imagen una sola vez (así «ya se usó» también los alcanza)
    if (hashAdded) {
        const upd = db.prepare('UPDATE umbral_payment_proofs SET img_hash = ? WHERE id = ?');
        for (const r of db.prepare('SELECT id, photo FROM umbral_payment_proofs').all()) { if (r.photo) upd.run(sha256(r.photo), r.id); }
    }
    try { db.exec('CREATE INDEX IF NOT EXISTS idx_umbral_proofs_img_hash ON umbral_payment_proofs(img_hash); CREATE INDEX IF NOT EXISTS idx_umbral_proofs_key_hash ON umbral_payment_proofs(key_hash);'); } catch { /* sin índice solo es más lento */ }

    const isService = (svc) => typeof svc === 'string' && SERVICES.includes(svc);
    // «connect» está listo solo con su interruptor global abierto (se lee de la base en cada consulta: abrirlo o cerrarlo surte efecto al instante, sin reiniciar)
    Object.defineProperty(READY, 'connect', { enumerable: true, configurable: true, get: () => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(CONNECT_SWITCH); return !!r && r.value === '1'; } });
    Object.defineProperty(READY, 'checador', { enumerable: true, configurable: true, get: () => CHECADOR_SWITCHES.some((k) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(k); return !!r && r.value === '1'; }) });
    for (const [svc, key] of Object.entries(LIBRARY_SWITCHES)) Object.defineProperty(READY, svc, { enumerable: true, configurable: true, get: () => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return !!r && r.value === '1'; } });
    Object.defineProperty(READY, 'mercadito', { enumerable: true, configurable: true, get: () => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(MERCADITO_SWITCH); return !!r && r.value === '1'; } });
    const mapSettings = (service, r) => ({
        service, planName: r ? r.plan_name : PLAN_DEFAULT, priceCents: r && r.price_cents != null ? r.price_cents : null, currency: CURRENCY, trialDays: r ? r.trial_days : TRIAL_DEFAULT,
        howToPay: r ? r.how_to_pay : '', closedAll: !!(r && r.closed_all), updatedAt: r ? r.updated_at : '', updatedBy: r ? r.updated_by : '', ready: !!READY[service],
    });
    const getSettings = (service) => mapSettings(service, db.prepare('SELECT * FROM umbral_service_settings WHERE service = ?').get(String(service)));
    function saveSettings(service, fields, by) {
        if (!isService(service)) return null;
        const cur = getSettings(service);
        const next = { ...cur, ...fields };
        db.prepare(`INSERT INTO umbral_service_settings (service, plan_name, price_cents, currency, trial_days, how_to_pay, closed_all, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(service) DO UPDATE SET plan_name = excluded.plan_name, price_cents = excluded.price_cents, trial_days = excluded.trial_days, how_to_pay = excluded.how_to_pay, closed_all = excluded.closed_all,
            updated_at = excluded.updated_at, updated_by = excluded.updated_by`).run(service, next.planName, next.priceCents, CURRENCY, next.trialDays, next.howToPay, next.closedAll ? 1 : 0, nowIso(), String(by || '').slice(0, 120));
        return getSettings(service);
    }

    // El interruptor global VIEJO de un servicio, solo para informar: 'open' (para todas), 'closed' (apagado; no bloquea) o 'unset' (nunca se tocó). SOLO 'open' cambia el acceso (open_all).
    const switchValue = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const stateOf = (key) => { const v = switchValue(key); return v === '1' ? 'open' : v === '0' ? 'closed' : 'unset'; };
    function oldSwitch(service) {
        const own = OLD_SWITCH[service] ? stateOf(OLD_SWITCH[service]) : 'unset';
        const parent = PARENT_SWITCH[service] ? stateOf(PARENT_SWITCH[service]) : null;
        if (own === 'closed' || parent === 'closed') return 'closed';
        if (own === 'open' && (parent === null || parent === 'open')) return 'open';
        return 'unset';
    }

    // DEMO de Umbral (2026-12-21): solo estos servicios se abren a una persona demo (todo lo suyo queda dentro de su cuenta; el resto —facturas, préstamos, inversiones, espacios, Conecta— sigue como cualquier cuenta sin contrato y sus botones están bloqueados por endDemoRules.js)
    const DEMO_SERVICES = ['finance', 'notes', 'calendar', 'tips', 'frases', 'training', 'connect']; // «connect» (2026-12-21): la demo ve Conecta con un negocio de mentiras que vive solo en memoria (endConnectDemo.js); sigue apagado mientras el interruptor global de Conecta esté cerrado
    const isDemoPersonStmt = db.prepare('SELECT 1 FROM ec_persons WHERE id = ? AND is_demo = 1');
    const isDemoPerson = (personId) => !!isDemoPersonStmt.get(Number(personId) || 0);
    // La fila de la persona con ese servicio + el estado de su comprobante (pending, confirmed, rejected o '' si no ha subido ninguno)
    const getRow = (personId, service) => db.prepare(`SELECT a.*, COALESCE((SELECT p.review_status FROM umbral_payment_proofs p WHERE p.access_id = a.id), '') AS proof_status
        FROM umbral_service_access a WHERE a.person_id = ? AND a.service = ?`).get(Number(personId) || 0, String(service)) || null;
    // Lo que se sabe de una persona con un servicio, AHORA. `access` es la puerta; `state` es lo que la ficha cuenta:
    //   closed (cerrado), open_all (abierto para todas), contracted, trial, requested (pidió contratar, sin acceso), trial_ended, contract_ended, rejected (le dijeron que no) o none (nunca ha hecho nada).
    function accessFor(personId, service, nowMs = Date.now()) {
        const set = getSettings(service);
        const row = getRow(personId, service);
        const sw = oldSwitch(service);
        const trialStarted = !!(row && row.trial_started_at);
        const trialEndsMs = trialStarted ? Date.parse(row.trial_ends_at) : 0;
        const trialLive = trialStarted && trialEndsMs > nowMs;
        const giftMs = row && row.gift_until ? Date.parse(row.gift_until) : 0;
        const giftLive = giftMs > nowMs; // mes regalado por invitar: se ve como prueba (gratis y con sus días) y se suma a la que tenga
        const freeEndsMs = Math.max(trialLive ? trialEndsMs : 0, giftLive ? giftMs : 0);
        const until = row ? row.contracted_until : '';
        const contractLive = !!until && endOfMxDay(until) > nowMs;
        const requestStatus = row ? row.request_status : '';
        const out = {
            service, ready: !!READY[service], closedAll: set.closedAll, oldSwitch: sw, trialUsed: trialStarted, trialDays: set.trialDays, trialDaysLeft: freeEndsMs ? Math.max(1, Math.ceil((freeEndsMs - nowMs) / DAY_MS)) : 0, gift: giftLive,
            trialEndsAt: giftLive ? new Date(freeEndsMs).toISOString().replace(/\.\d{3}Z$/, 'Z') : (trialStarted ? row.trial_ends_at : ''), contractedUntil: until, requested: requestStatus === 'requested', requestedAt: row ? row.requested_at : '', rejected: requestStatus === 'rejected',
            requestId: row && requestStatus ? row.id : 0, proofStatus: row ? row.proof_status : '', decisionNote: row && requestStatus === 'rejected' ? row.decision_note : '',
        };
        if (!READY[service]) return { ...out, state: 'not_ready', access: false };
        if (set.closedAll) return { ...out, state: 'closed', access: false }; // el interruptor viejo apagado ('closed') NO cierra: la prueba y el contrato siguen disponibles
        if (DEMO_SERVICES.includes(service) && isDemoPerson(personId)) return { ...out, state: 'open_all', access: true }; // la DEMO (endDemoRules.js) ve abiertos los servicios que se pueden probar sin mandar nada fuera de su cuenta; sin prueba ni contrato
        if (sw === 'open') return { ...out, state: 'open_all', access: true };
        if (contractLive) return { ...out, state: 'contracted', access: true };
        if (trialLive || giftLive) return { ...out, state: 'trial', access: true };
        if (requestStatus === 'requested') return { ...out, state: 'requested', access: false };
        if (until) return { ...out, state: 'contract_ended', access: false };
        if (trialStarted) return { ...out, state: requestStatus === 'rejected' ? 'rejected' : 'trial_ended', access: false };
        return { ...out, state: requestStatus === 'rejected' ? 'rejected' : 'none', access: false };
    }
    const can = (personId, service, nowMs) => (isService(service) ? accessFor(personId, service, nowMs).access : false);

    const upsertRow = (personId, service) => {
        const now = nowIso();
        db.prepare('INSERT OR IGNORE INTO umbral_service_access (person_id, service, created_at, updated_at) VALUES (?, ?, ?, ?)').run(personId, service, now, now);
        return getRow(personId, service);
    };
    // Los enganches de PROSPECTOS (endUmbralProspectsDb.js): después de empezar una prueba o pedir contratar se anota al prospecto. Nunca bloquean nada.
    let hooks = {};
    const setHooks = (h) => { hooks = h && typeof h === 'object' ? h : {}; };
    // Empezar la prueba: UNA sola vez por persona y servicio. Repetir NO la reinicia ni la alarga (devuelve already:true con lo que ya había).
    const startTrial = db.transaction((personId, service, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready) return { error: 'NOT_READY' };
        if (cur.state === 'closed') return { error: 'CLOSED' };
        if (cur.state === 'open_all') return { error: 'ALREADY_OPEN' };
        if (cur.state === 'contracted') return { error: 'ALREADY_CONTRACTED' };
        if (cur.trialUsed || cur.gift) return { already: true, access: cur }; // con un mes regalado vivo no se gasta la prueba
        const set = getSettings(service);
        const row = upsertRow(personId, service);
        const startedAt = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const endsAt = new Date(nowMs + set.trialDays * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        db.prepare("UPDATE umbral_service_access SET trial_started_at = ?, trial_ends_at = ?, updated_at = ? WHERE id = ? AND trial_started_at = ''").run(startedAt, endsAt, nowIso(), row.id);
        if (typeof hooks.onTrial === 'function') hooks.onTrial(personId, service, nowMs);
        return { started: true, access: accessFor(personId, service, nowMs) };
    });
    // Regalar días de un servicio (mes por invitar): se suman a lo que ya tenga vigente. Devuelve hasta cuándo, o '' si no se puede.
    const giveDays = (personId, service, days, nowMs = Date.now()) => {
        if (!isService(service)) return '';
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready || cur.state === 'closed' || cur.state === 'open_all') return '';
        const row = upsertRow(personId, service);
        const ends = [nowMs, row.gift_until ? Date.parse(row.gift_until) : 0, row.trial_ends_at ? Date.parse(row.trial_ends_at) : 0, row.contracted_until ? endOfMxDay(row.contracted_until) : 0];
        const until = new Date(Math.max(...ends) + days * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        db.prepare('UPDATE umbral_service_access SET gift_until = ?, updated_at = ? WHERE id = ?').run(until, nowIso(), row.id);
        return until;
    };
    // «Contratar»: crea una SOLICITUD (no cobra nada). Repetir mientras está solicitada no cambia nada.
    const requestContract = db.transaction((personId, service, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready) return { error: 'NOT_READY' };
        if (cur.state === 'closed') return { error: 'CLOSED' };
        if (cur.state === 'open_all') return { error: 'ALREADY_OPEN' };
        if (cur.state === 'contracted') return { error: 'ALREADY_CONTRACTED' };
        if (cur.requested) return { already: true, access: cur };
        const row = upsertRow(personId, service);
        const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        db.prepare("UPDATE umbral_service_access SET request_status = 'requested', requested_at = ?, decided_at = '', decided_by = '', decision_note = '', updated_at = ? WHERE id = ?").run(now, now, row.id);
        db.prepare('DELETE FROM umbral_payment_proofs WHERE access_id = ?').run(row.id); // una solicitud nueva (otro mes, o tras un rechazo) empieza sin comprobante: el viejo ya no sirve
        if (typeof hooks.onContractRequest === 'function') hooks.onContractRequest(personId, service, nowMs);
        return { requested: true, access: accessFor(personId, service, nowMs) };
    });

    // ---- la cuenta de depósito (la misma para todos los servicios) ----
    const getAccount = () => {
        const r = db.prepare('SELECT * FROM umbral_payment_account WHERE id = 1').get();
        const a = { bank: r ? r.bank : '', holder: r ? r.holder : '', clabe: r ? r.clabe : '', prefix: r && r.concept_prefix ? r.concept_prefix : PREFIX_DEFAULT, updatedAt: r ? r.updated_at : '', updatedBy: r ? r.updated_by : '', checks: checksOf(r ? r.review_checks : '') };
        return { ...a, defined: !!(a.bank && a.holder && a.clabe) };
    };
    function saveAccount(fields, by) {
        const cur = getAccount();
        const next = { ...cur, ...fields, checks: { ...cur.checks, ...(fields && fields.checks ? fields.checks : {}) } };
        db.prepare(`INSERT INTO umbral_payment_account (id, bank, holder, clabe, concept_prefix, review_checks, updated_at, updated_by) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET bank = excluded.bank, holder = excluded.holder, clabe = excluded.clabe, concept_prefix = excluded.concept_prefix, review_checks = excluded.review_checks, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
            .run(next.bank, next.holder, next.clabe, next.prefix || PREFIX_DEFAULT, checksText(next.checks), nowIso(), String(by || '').slice(0, 120));
        return getAccount();
    }
    // El concepto de UNA solicitud: «UMBRAL FACTURAS 0042» (prefijo + servicio + número de la solicitud con ceros a la izquierda)
    const conceptOf = (service, requestId) => `${getAccount().prefix} ${CONCEPT_WORD[service] || String(service).toUpperCase()} ${String(Number(requestId) || 0).padStart(4, '0')}`;

    // ---- el comprobante ----
    // Se borran a los 60 días de la decisión del equipo (confirmar o rechazar). Corre al arrancar, cada 6 horas y antes de leer o listar comprobantes.
    function purgeProofs(nowMs = Date.now()) {
        const cutoff = new Date(nowMs - PROOF_KEEP_DAYS * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        return db.prepare("DELETE FROM umbral_payment_proofs WHERE reviewed_at != '' AND reviewed_at < ?").run(cutoff).changes;
    }
    purgeProofs();
    const purgeTimer = setInterval(() => { try { purgeProofs(); } catch (e) { console.error('[umbral-comprobantes] no se pudo limpiar:', e && e.message); } }, 6 * 3600 * 1000);
    if (purgeTimer.unref) purgeTimer.unref();
    // Lo que la persona ve de su pago: la cuenta (solo si ya está completa), el concepto de SU solicitud y el estado de su comprobante
    function paymentFor(personId, service, nowMs = Date.now()) {
        const a = accessFor(personId, service, nowMs);
        const acc = getAccount();
        const row = a.requestId ? getRow(personId, service) : null;
        const meta = row ? db.prepare('SELECT uploaded_at, review_status, reviewed_at, bytes FROM umbral_payment_proofs WHERE access_id = ?').get(row.id) : null;
        return {
            service, defined: acc.defined, account: acc.defined ? { bank: acc.bank, holder: acc.holder, clabe: acc.clabe, clabeText: clabeText(acc.clabe) } : null,
            concept: a.requestId ? conceptOf(service, a.requestId) : '', requestId: a.requestId, requestedAt: a.requestedAt, requested: a.requested, rejected: a.rejected, note: a.decisionNote,
            proof: meta ? { status: meta.review_status, uploadedAt: meta.uploaded_at, reviewedAt: meta.reviewed_at } : null, keepDays: PROOF_KEEP_DAYS,
        };
    }
    // Sube (o cambia) el comprobante de la solicitud de ESTA persona. Solo con una solicitud abierta (o rechazada: así «Subir otro comprobante» la vuelve a abrir) y con la cuenta ya definida.
    const saveProof = db.transaction((personId, service, image, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready) return { error: 'NOT_READY' };
        if (cur.state === 'closed') return { error: 'CLOSED' };
        if (cur.state === 'open_all') return { error: 'ALREADY_OPEN' };
        if (cur.state === 'contracted') return { error: 'ALREADY_CONTRACTED' };
        if (!getAccount().defined) return { error: 'ACCOUNT_UNDEFINED' };
        const row = getRow(personId, service);
        if (!row || (row.request_status !== 'requested' && row.request_status !== 'rejected')) return { error: 'NO_REQUEST' };
        const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        if (row.request_status === 'rejected') {
            db.prepare("UPDATE umbral_service_access SET request_status = 'requested', requested_at = ?, decided_at = '', decided_by = '', decision_note = '', updated_at = ? WHERE id = ?").run(now, now, row.id);
        }
        // La imagen nueva trae su hash y SIN revisión: la revisión automática anterior era de otra imagen (se rehace en segundo plano)
        db.prepare(`INSERT INTO umbral_payment_proofs (access_id, mime, photo, bytes, uploaded_at, img_hash) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(access_id) DO UPDATE SET mime = excluded.mime, photo = excluded.photo, bytes = excluded.bytes, uploaded_at = excluded.uploaded_at, review_status = 'pending', reviewed_at = '',
                img_hash = excluded.img_hash, key_hash = '', ocr_state = '', ocr_json = '', ocr_sig = '', ocr_at = ''`)
            .run(row.id, image.mime, image.data, image.data.length, now, sha256(image.data));
        return { ok: true, accessId: row.id, access: accessFor(personId, service, nowMs) };
    });
    const getProof = (personId, service) => {
        purgeProofs();
        const row = getRow(personId, service);
        if (!row) return null;
        const p = db.prepare('SELECT photo, mime FROM umbral_payment_proofs WHERE access_id = ?').get(row.id);
        return p && p.photo ? { mime: p.mime, data: p.photo } : null;
    };
    // Lo mismo pero por el número de la solicitud (lo ve el equipo de SGN en la Web): solo si la solicitud es del servicio que pide la pantalla
    const getProofOfRequest = (requestId, service) => {
        purgeProofs();
        const row = db.prepare('SELECT a.id, a.service, a.person_id FROM umbral_service_access a WHERE a.id = ?').get(Number(requestId) || 0);
        if (!row || row.service !== String(service)) return null;
        const p = db.prepare('SELECT photo, mime, uploaded_at, review_status FROM umbral_payment_proofs WHERE access_id = ?').get(row.id);
        return p && p.photo ? { mime: p.mime, data: p.photo, uploadedAt: p.uploaded_at, status: p.review_status, concept: conceptOf(service, row.id) } : null;
    };

    // ---- la revisión automática del comprobante (endProofReview.js la calcula; aquí solo se guarda y se consulta) ----
    // La imagen y lo que la revisión necesita de UNA solicitud (cualquier estado mientras el comprobante exista)
    const proofForReview = (accessId) => {
        purgeProofs();
        const r = db.prepare(`SELECT a.id, a.service, pr.photo, pr.mime, pr.uploaded_at, pr.img_hash, pr.ocr_state, pr.ocr_json, pr.ocr_sig FROM umbral_service_access a
            JOIN umbral_payment_proofs pr ON pr.access_id = a.id WHERE a.id = ?`).get(Number(accessId) || 0);
        if (!r || !r.photo) return null;
        return { id: r.id, service: r.service, photo: r.photo, uploadedAt: r.uploaded_at, imgHash: r.img_hash || sha256(r.photo), state: r.ocr_state, json: r.ocr_json, sig: r.ocr_sig };
    };
    // Guarda el resultado SOLO si la imagen sigue siendo la que se revisó (si la persona subió otra mientras se leía, ese resultado ya no sirve)
    const saveReview = (accessId, imgHash, { state, json, sig, keyHash }) => db.prepare(`UPDATE umbral_payment_proofs SET ocr_state = ?, ocr_json = ?, ocr_sig = ?, ocr_at = ?, key_hash = ?, img_hash = ? WHERE access_id = ? AND (img_hash = ? OR img_hash = '')`)
        .run(String(state || ''), String(json || ''), String(sig || ''), nowIso(), String(keyHash || ''), String(imgHash || ''), Number(accessId) || 0, String(imgHash || '')).changes > 0;
    // Los OTROS comprobantes que siguen guardados con la misma imagen o la misma «clave de rastreo» (hashes): { id, service, same:'image'|'key', status }; nunca el nombre de la otra persona
    const findRepeats = (accessId, imgHash, keyHash) => {
        const rows = db.prepare(`SELECT a.id, a.service, a.request_status, pr.img_hash, pr.key_hash FROM umbral_payment_proofs pr JOIN umbral_service_access a ON a.id = pr.access_id
            WHERE pr.access_id != ? AND ((? != '' AND pr.img_hash = ?) OR (? != '' AND pr.key_hash = ?)) ORDER BY a.id LIMIT 5`).all(Number(accessId) || 0, imgHash || '', imgHash || '', keyHash || '', keyHash || '');
        return rows.map((r) => ({ id: r.id, service: r.service, status: r.request_status, same: imgHash && r.img_hash === imgHash ? 'image' : 'key' }));
    };

    // ---- lo que ve el equipo de SGN (pantalla «Cobro del servicio»): solo conteos y, para confirmar, el nombre y el celular tapado de la persona; nunca datos de sus servicios ----
    function counts(service, nowMs = Date.now()) {
        const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const rows = db.prepare('SELECT * FROM umbral_service_access WHERE service = ?').all(String(service));
        let trialsActive = 0; let contracted = 0; let pending = 0; let expired = 0;
        for (const r of rows) {
            const contractLive = !!r.contracted_until && endOfMxDay(r.contracted_until) > nowMs;
            const trialLive = (!!r.trial_started_at && r.trial_ends_at > now) || (!!r.gift_until && r.gift_until > now);
            if (contractLive) contracted += 1; else if (trialLive) trialsActive += 1;
            if (r.request_status === 'requested') pending += 1;
            if (!contractLive && !trialLive && (r.trial_started_at || r.contracted_until)) expired += 1;
        }
        return { trialsActive, contracted, pending, expired, people: rows.length };
    }
    // A quien atiende las solicitudes solo se le da lo MÍNIMO: el nombre y el celular TAPADO (••••1234), como en el Soporte de Mi cartera. Nunca el celular completo ni nada de lo que la persona captura.
    const hideDigits = (phone) => { const d = String(phone || '').replace(/\D+/g, ''); return d.length > 4 ? `••••${d.slice(-4)}` : '••••'; };
    const maskOf = endPersons && typeof endPersons.maskPhone === 'function' ? endPersons.maskPhone : hideDigits;
    // Un renglón de la pantalla del equipo: la persona (nombre y celular TAPADO), su solicitud y, si ya subió, cuándo llegó su comprobante
    // `_rv` = la revisión automática tal cual se guardó (SOLO para la capa de la Web del equipo, que la quita siempre y la convierte en `review` únicamente para quien puede decidir)
    const requestRow = (r) => ({ id: r.id, name: r.name, phoneMasked: maskOf(r.phone), requestedAt: r.requested_at, concept: conceptOf(r.service, r.id), proof: r.proof_at ? { uploadedAt: r.proof_at, status: r.proof_status } : null,
        _rv: r.proof_at ? { state: r.rv_state || '', json: r.rv_json || '', sig: r.rv_sig || '', uploadedAt: r.proof_at } : null });
    const listPending = (service) => {
        purgeProofs();
        return db.prepare(`SELECT a.id, a.service, a.requested_at, p.name, p.phone, pr.uploaded_at AS proof_at, pr.review_status AS proof_status, pr.ocr_state AS rv_state, pr.ocr_json AS rv_json, pr.ocr_sig AS rv_sig FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id
            LEFT JOIN umbral_payment_proofs pr ON pr.access_id = a.id WHERE a.service = ? AND a.request_status = 'requested' ORDER BY a.requested_at, a.id LIMIT 200`).all(String(service)).map(requestRow);
    };
    // Lo que el equipo ya decidió en los últimos 60 días (mientras el comprobante todavía se conserva): para volver a ver el comprobante de lo confirmado o rechazado
    const listRecent = (service, nowMs = Date.now()) => {
        purgeProofs(nowMs);
        const cutoff = new Date(nowMs - PROOF_KEEP_DAYS * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        return db.prepare(`SELECT a.id, a.service, a.requested_at, a.request_status, a.decided_at, a.contracted_until, a.decision_note, p.name, p.phone, pr.uploaded_at AS proof_at, pr.review_status AS proof_status, pr.ocr_state AS rv_state, pr.ocr_json AS rv_json, pr.ocr_sig AS rv_sig
            FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id LEFT JOIN umbral_payment_proofs pr ON pr.access_id = a.id
            WHERE a.service = ? AND a.request_status IN ('confirmed', 'rejected') AND a.decided_at >= ? ORDER BY a.decided_at DESC, a.id DESC LIMIT 100`).all(String(service), cutoff)
            .map((r) => ({ ...requestRow(r), status: r.request_status, decidedAt: r.decided_at, until: r.request_status === 'confirmed' ? r.contracted_until : '', note: r.decision_note }));
    };
    const getRequest = (id) => db.prepare("SELECT a.*, p.name FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id WHERE a.id = ? AND a.request_status = 'requested'").get(Number(id) || 0) || null;
    // La solicitud por su número, en cualquier estado (para ver su comprobante después de decidirla)
    const getRequestAny = (id) => db.prepare('SELECT a.*, p.name FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id WHERE a.id = ?').get(Number(id) || 0) || null;
    const markProof = (accessId, status, now) => db.prepare('UPDATE umbral_payment_proofs SET review_status = ?, reviewed_at = ? WHERE access_id = ?').run(status, now, accessId);
    function confirmRequest(id, until, by) {
        if (!isDate(until)) return { error: 'DATE' };
        const row = getRequest(id);
        if (!row) return { error: 'NOT_FOUND' };
        if (endOfMxDay(until) <= Date.now()) return { error: 'DATE_PAST' };
        if (Date.parse(`${until}T00:00:00Z`) > Date.now() + 3660 * DAY_MS) return { error: 'DATE_FAR' };
        const now = nowIso();
        db.transaction(() => {
            db.prepare("UPDATE umbral_service_access SET request_status = 'confirmed', contracted_until = ?, decided_at = ?, decided_by = ?, decision_note = '', updated_at = ? WHERE id = ?").run(until, now, String(by || '').slice(0, 120), now, row.id);
            markProof(row.id, 'confirmed', now);
        })();
        return { ok: true, service: row.service, personId: row.person_id };
    }
    // reason = el motivo que escribe el equipo (opcional; ya revisado con readReason)
    function rejectRequest(id, by, reason) {
        const row = getRequest(id);
        if (!row) return { error: 'NOT_FOUND' };
        const now = nowIso();
        db.transaction(() => {
            db.prepare("UPDATE umbral_service_access SET request_status = 'rejected', decided_at = ?, decided_by = ?, decision_note = ?, updated_at = ? WHERE id = ?").run(now, String(by || '').slice(0, 120), String(reason || ''), now, row.id);
            markProof(row.id, 'rejected', now);
        })();
        return { ok: true, service: row.service, personId: row.person_id };
    }
    // La campana de la persona: lo que el equipo decidió de sus solicitudes en las últimas 2 semanas (sin cifras: solo el servicio, si la confirmó o no, hasta cuándo y el motivo)
    function noticesFor(personId, nowMs = Date.now()) {
        const cutoff = new Date(nowMs - NOTICE_DAYS * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        return db.prepare("SELECT id, service, request_status, decided_at, contracted_until, decision_note FROM umbral_service_access WHERE person_id = ? AND request_status IN ('confirmed', 'rejected') AND decided_at >= ? ORDER BY decided_at DESC LIMIT 20")
            .all(Number(personId) || 0, cutoff).map((r) => ({ key: `umbral:${r.id}:${r.request_status}:${r.decided_at}`, source: 'umbral', kind: r.request_status, at: r.decided_at, service: r.service, until: r.request_status === 'confirmed' ? r.contracted_until : '', note: r.decision_note }));
    }
    // Borrar la cuenta: sus filas se van con ON DELETE CASCADE; el enganche es por si una base vieja no tuviera activas las llaves foráneas (primero sus comprobantes, que cuelgan de esas filas)
    const deleteAllOf = (personId) => {
        db.prepare('DELETE FROM umbral_payment_proofs WHERE access_id IN (SELECT id FROM umbral_service_access WHERE person_id = ?)').run(personId);
        return db.prepare('DELETE FROM umbral_service_access WHERE person_id = ?').run(personId);
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    return {
        SERVICES, READY, isService, getSettings, saveSettings, accessFor, can, startTrial, giveDays, requestContract, setHooks, oldSwitch, counts, listPending, listRecent, getRequest, getRequestAny, confirmRequest, rejectRequest, deleteAllOf,
        getAccount, saveAccount, conceptOf, paymentFor, saveProof, getProof, getProofOfRequest, purgeProofs, noticesFor, proofForReview, saveReview, findRepeats,
        payLimits: { BANK_MAX, HOLDER_MAX, PREFIX_MAX, PREFIX_DEFAULT, REASON_MAX, PROOF_KEEP_DAYS, PROOF_MAX_BYTES, NOTICE_DAYS },
    };
};
module.exports.SERVICES = SERVICES;
module.exports.READY = READY;
module.exports.readSettings = readSettings;
module.exports.looksLikeLongNumber = looksLikeLongNumber;
module.exports.limits = { TRIAL_DEFAULT, TRIAL_MIN, TRIAL_MAX, PLAN_DEFAULT, PLAN_MAX, HOW_MAX, PRICE_MAX_CENTS, CURRENCY };
module.exports.isDate = isDate;
module.exports.readAccount = readAccount;
module.exports.readReason = readReason;
module.exports.clabeOk = clabeOk;
module.exports.REVIEW_CHECKS = REVIEW_CHECKS;
module.exports.maskClabe = maskClabe;
module.exports.payLimits = { BANK_MAX, HOLDER_MAX, PREFIX_MAX, PREFIX_DEFAULT, REASON_MAX, PROOF_KEEP_DAYS, PROOF_MAX_BYTES, NOTICE_DAYS };
