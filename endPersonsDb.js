'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 1: las tablas de la CUENTA ÚNICA DE PERSONA y el acceso a ellas. db.js lo carga con UNA línea y exporta `endPersons` (ver el final de db.js).
//   ec_persons          la persona: celular (único) + PIN con hash, su nombre real y todo lo que personaliza (apodo, saludo, nombre de la app, color, tema, tamaño, orden), su foto (solo ella)
//   ec_person_sessions  un token por aparato (solo la huella); la sesión dura 90 días pero el PIN se pide de nuevo según «Tiempo de inactividad» (pin_at, ask_again_min; por defecto 6 horas). Son DISTINTAS de las sesiones de un negocio (ec_sessions) y de las cuentas de trabajo del sistema
//   ec_person_links     «Mis servicios»: qué negocio tiene ligado y con cuál de SUS clientes finales (ec_customers). Quitar un servicio solo borra este vínculo, nunca al cliente del negocio
// Reglas: el negocio ve SIEMPRE el nombre real y el celular de su cliente (nada más); el apodo, la foto y la personalización viven aquí y ninguna ruta de negocio los lee.
// Las fechas se guardan en UTC (con «Z»). Reglas puras y validación: endPersons.js.
// ---------------------------------------------------------------------------
const ep = require('./endPersons');
const ec = require('./endCustomers');
const crypto = require('crypto');

module.exports = function createEndPersonsDb(db, { endCustomers }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_persons (
            id                        INTEGER PRIMARY KEY AUTOINCREMENT,
            phone                     TEXT NOT NULL UNIQUE,
            pin_hash                  TEXT NOT NULL,
            failed_attempts           INTEGER NOT NULL DEFAULT 0,
            locked_until              TEXT,
            name                      TEXT NOT NULL,
            nickname                  TEXT NOT NULL DEFAULT '',
            greeting                  TEXT NOT NULL DEFAULT 'n',
            app_name                  TEXT NOT NULL DEFAULT 'Umbral',
            accent                    TEXT NOT NULL DEFAULT 'teal',
            theme                     TEXT NOT NULL DEFAULT 'auto',
            text_size                 TEXT NOT NULL DEFAULT 'normal',
            show_next                 INTEGER NOT NULL DEFAULT 1,
            order_json                TEXT NOT NULL DEFAULT '[]',
            hidden_json               TEXT NOT NULL DEFAULT '[]',
            photo                     BLOB,
            photo_mime                TEXT NOT NULL DEFAULT '',
            photo_updated_at          TEXT,
            photo_visible_to_business INTEGER NOT NULL DEFAULT 0,
            onboarded                 INTEGER NOT NULL DEFAULT 0,
            created_at                TEXT NOT NULL,
            last_login_at             TEXT,
            updated_at                TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_person_sessions (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            token_hash   TEXT NOT NULL UNIQUE,
            created_at   TEXT NOT NULL,
            expires_at   TEXT NOT NULL,
            last_used_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_sessions_person ON ec_person_sessions(person_id);
        CREATE TABLE IF NOT EXISTS ec_person_links (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            created_at  TEXT NOT NULL,
            UNIQUE(person_id, client_id),
            UNIQUE(client_id, customer_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_links_person ON ec_person_links(person_id);
        -- «Mis aliados» (Daniel, 2026-12-16): las clasificaciones PROPIAS de cada persona (nombre y color, de la paleta 1 a 6) para sus negocios. Es privado: el negocio no lo ve. El favorito y la clasificación de cada negocio van en su vínculo (favorite, class_id).
        CREATE TABLE IF NOT EXISTS ec_person_classes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            color      INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_classes_person ON ec_person_classes(person_id);
        -- PIN perdido (Pulido de Mi cartera): cada restablecimiento que hace el equipo de soporte de SGN. Solo queda el HASH del PIN temporal (y se borra al usarse, cerrarse o vencer); el PIN nunca se guarda.
        CREATE TABLE IF NOT EXISTS ec_person_pin_resets (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            temp_hash    TEXT NOT NULL DEFAULT '',
            agent_id     TEXT NOT NULL DEFAULT '',
            agent_label  TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            expires_at   TEXT NOT NULL,
            used_at      TEXT,
            closed_at    TEXT,
            closed_why   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_pin_resets_person ON ec_person_pin_resets(person_id, id);
        -- Las sesiones de NEGOCIO que acuñó la página /mi al abrir un servicio (solo la huella): así, al quitar el servicio o restablecer el PIN, se cierran esas y solo esas
        CREATE TABLE IF NOT EXISTS ec_person_biz_sessions (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id   INTEGER NOT NULL,
            customer_id INTEGER NOT NULL,
            token_hash  TEXT NOT NULL UNIQUE,
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_biz_sessions_person ON ec_person_biz_sessions(person_id, client_id);
    `);
    // La persona que entró con un PIN temporal debe elegir uno nuevo antes de usar nada (columna agregada sin tocar lo ya guardado)
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'must_change_pin')) db.exec('ALTER TABLE ec_persons ADD COLUMN must_change_pin INTEGER NOT NULL DEFAULT 0');
    // Centro de avisos de «Mi cartera» (Daniel, 2026-12-13): hasta cuándo la persona ya vio sus avisos (un solo sello por persona; vacío = nunca los ha marcado)
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'notices_seen_at')) db.exec('ALTER TABLE ec_persons ADD COLUMN notices_seen_at TEXT');
    // «Crear mi avatar» (Daniel, 2026-12-14): las opciones con las que la persona armó su avatar (texto JSON validado en endPersons.js; vacío = su foto no es un avatar). El dibujo mismo se guarda como su foto.
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'avatar_cfg')) db.exec("ALTER TABLE ec_persons ADD COLUMN avatar_cfg TEXT NOT NULL DEFAULT ''");
    // «Mis fotos guardadas» (Daniel, 2026-12-14): cada foto o avatar que la persona usó queda aquí (hasta ep.PHOTO_SAVED_MAX) para volver a ponerlo; photo_id = cuál de ellas es la que se ve ahora (NULL = ninguna). Solo la ve la persona.
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_photos (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            photo      BLOB NOT NULL,
            thumb      BLOB NOT NULL,
            avatar_cfg TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_photos_person ON ec_person_photos(person_id, id);
    `);
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'photo_id')) db.exec('ALTER TABLE ec_persons ADD COLUMN photo_id INTEGER');

    // Cuenta › Notificaciones (Daniel, 2026-12-14): qué categorías de avisos quiere ver (JSON; vacío = todas). Columna agregada sin tocar lo ya guardado
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'notice_prefs')) db.exec('ALTER TABLE ec_persons ADD COLUMN notice_prefs TEXT');

    // «Tiempo de inactividad» (Daniel, 2026-12-14): lo que cada persona elige (ver endPersons.js). idle_min = a los cuántos minutos sin usar la app se le avisa (0 = no avisar); ask_again_min = cada cuántos minutos se le pide el PIN de nuevo.
    // Y por sesión: pin_at = la última vez que se escribió el PIN en ese aparato (vacío = cuando se abrió la sesión) y locked_at = el aparato quedó bloqueado (pide solo el PIN para seguir). Columnas agregadas sin tocar lo ya guardado.
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'idle_min')) db.exec(`ALTER TABLE ec_persons ADD COLUMN idle_min INTEGER NOT NULL DEFAULT ${ep.IDLE_DEFAULT}`);
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'ask_again_min')) db.exec(`ALTER TABLE ec_persons ADD COLUMN ask_again_min INTEGER NOT NULL DEFAULT ${ep.ASK_AGAIN_DEFAULT}`);
    if (!db.prepare('PRAGMA table_info(ec_person_sessions)').all().some((c) => c.name === 'pin_at')) db.exec('ALTER TABLE ec_person_sessions ADD COLUMN pin_at TEXT');
    if (!db.prepare('PRAGMA table_info(ec_person_sessions)').all().some((c) => c.name === 'locked_at')) db.exec('ALTER TABLE ec_person_sessions ADD COLUMN locked_at TEXT');

    // SESIÓN ÚNICA de Umbral (Daniel, 2026-12-22: «solo debería dejar tener 1 sesión abierta… pida el cambio de sesión como la app1»): por sesión se guarda DESDE QUÉ aparato se abrió (navegador y sistema, sacados del User-Agent; sin dirección de red)
    // para poder decir «Safari en iPhone, hace 3 h» en el aviso «¿continuar aquí?». Y ec_person_session_replaced recuerda (30 días, máximo 20 por persona) la huella de los aparatos que otro aparato DESPLAZÓ: así, cuando ese aparato vuelve a la app,
    // el servidor le puede decir «tu sesión se cerró porque entraste desde otro aparato» (401 con reason: 'replaced') en vez del aviso genérico. Solo guarda la huella del token (nunca el token) y se borra con la persona.
    if (!db.prepare('PRAGMA table_info(ec_person_sessions)').all().some((c) => c.name === 'browser')) db.exec("ALTER TABLE ec_person_sessions ADD COLUMN browser TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('PRAGMA table_info(ec_person_sessions)').all().some((c) => c.name === 'os')) db.exec("ALTER TABLE ec_person_sessions ADD COLUMN os TEXT NOT NULL DEFAULT ''");
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_session_replaced (
            token_hash  TEXT PRIMARY KEY,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            replaced_at TEXT NOT NULL,
            by_browser  TEXT NOT NULL DEFAULT '',
            by_os       TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_session_replaced_person ON ec_person_session_replaced(person_id, replaced_at);
    `);

    // «Notificaciones del teléfono» (Daniel, 2026-12-14): cuánto se ve en la pantalla (ver endPersons.js; JSON; vacío = de fábrica), los aparatos que activaron avisos y lo que ya se mandó.
    // ec_person_push = un aparato (la suscripción de avisos que da el teléfono); token_hash = la huella de la SESIÓN de ese aparato: al cerrar esa sesión el aparato deja de recibir avisos. Solo el teléfono de esa persona los lee.
    // ec_person_push_sent = qué avisos ya se mandaron a la persona (para no repetirlos); se limpia con el tiempo.
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'push_prefs')) db.exec("ALTER TABLE ec_persons ADD COLUMN push_prefs TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'tours_seen')) db.exec("ALTER TABLE ec_persons ADD COLUMN tours_seen TEXT NOT NULL DEFAULT ''");
    // «Mis aliados»: la estrella (favorite) y la clasificación propia (class_id → ec_person_classes; vacío = sin clasificar) de cada negocio ligado
    if (!db.prepare('PRAGMA table_info(ec_person_links)').all().some((c) => c.name === 'favorite')) db.exec('ALTER TABLE ec_person_links ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0');
    if (!db.prepare('PRAGMA table_info(ec_person_links)').all().some((c) => c.name === 'class_id')) db.exec('ALTER TABLE ec_person_links ADD COLUMN class_id INTEGER');
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_push (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL DEFAULT '',
            endpoint   TEXT NOT NULL UNIQUE,
            p256dh     TEXT NOT NULL,
            auth       TEXT NOT NULL,
            platform   TEXT NOT NULL DEFAULT '',
            lang       TEXT NOT NULL DEFAULT 'es',
            tz         TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            last_ok_at TEXT,
            failures   INTEGER NOT NULL DEFAULT 0,
            last_error TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_push_person ON ec_person_push(person_id, id);
        CREATE TABLE IF NOT EXISTS ec_person_push_sent (
            person_id INTEGER NOT NULL,
            key       TEXT NOT NULL,
            sent_at   TEXT NOT NULL,
            PRIMARY KEY (person_id, key)
        );
    `);

    // DEMO de Umbral (Daniel, 2026-12-21: «un usuario demo, para ver cómo lo veo desde entrar… sin ocupar el número de celular»): una persona marcada is_demo=1, SIN celular real (su `phone` es un marcador de pura letras que nunca pasa validPhone), sin PIN usable,
    // con fecha de vencimiento (demo_expires_at, 24 h) y de dos clases: 'data' (con datos de ejemplo), 'empty' (primer uso) y 'helper' (la persona de apoyo «Luis Mendoza» que arma los planes de ejemplo; nunca tiene sesión). demo_owner = la demo a la que pertenece un 'helper'.
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'is_demo')) db.exec('ALTER TABLE ec_persons ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'demo_kind')) db.exec("ALTER TABLE ec_persons ADD COLUMN demo_kind TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'demo_expires_at')) db.exec("ALTER TABLE ec_persons ADD COLUMN demo_expires_at TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('PRAGMA table_info(ec_persons)').all().some((c) => c.name === 'demo_owner')) db.exec('ALTER TABLE ec_persons ADD COLUMN demo_owner INTEGER NOT NULL DEFAULT 0');
    db.exec('CREATE INDEX IF NOT EXISTS idx_ec_persons_demo ON ec_persons(is_demo, demo_expires_at)');

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    // Todo SELECT de la persona pide estas columnas y NUNCA los bytes de la foto (solo getPhoto los lee)
    const COLS = 'id, phone, pin_hash, must_change_pin, notices_seen_at, notice_prefs, push_prefs, tours_seen, idle_min, ask_again_min, failed_attempts, locked_until, name, nickname, greeting, app_name, accent, theme, text_size, show_next, order_json, hidden_json, photo_mime, photo_updated_at, photo_visible_to_business, avatar_cfg, onboarded, created_at, last_login_at, updated_at, is_demo, demo_kind, demo_expires_at, demo_owner';
    const ids = (text) => { try { const list = JSON.parse(text); return Array.isArray(list) ? list.filter((n) => Number.isInteger(n)) : []; } catch { return []; } };
    const mapPerson = (r) => (r ? {
        id: r.id, phone: r.phone, pinHash: r.pin_hash, mustChangePin: !!r.must_change_pin, failedAttempts: r.failed_attempts, lockedUntil: r.locked_until, name: r.name, nickname: r.nickname, greeting: ep.GREETINGS.includes(r.greeting) ? r.greeting : 'n',
        appName: ep.appNameOf(r.app_name), accent: ep.normAccent(r.accent) || ep.DEFAULT_ACCENT, theme: ep.THEMES.includes(r.theme) ? r.theme : 'auto', size: ep.sizePct(r.text_size) || ep.SIZE_DEFAULT,
        showNext: !!r.show_next, order: ids(r.order_json), hidden: ids(r.hidden_json), hasPhoto: !!r.photo_mime, photoUpdatedAt: r.photo_updated_at || '', photoVisibleToBusiness: !!r.photo_visible_to_business, avatarCfg: r.photo_mime ? ep.avatarCfgOf(r.avatar_cfg) : null,
        onboarded: !!r.onboarded, createdAt: r.created_at, lastLoginAt: r.last_login_at, updatedAt: r.updated_at, noticesSeenAt: r.notices_seen_at || '', noticePrefs: ep.normNoticePrefs(r.notice_prefs), pushPrefs: ep.normPushPrefs(r.push_prefs), toursSeen: ep.normTours(r.tours_seen),
        isDemo: !!r.is_demo, demoKind: r.demo_kind || '', demoExpiresAt: r.demo_expires_at || '', demoOwner: r.demo_owner || 0,
        idleMin: Number.isInteger(r.idle_min) && r.idle_min >= 0 ? r.idle_min : ep.IDLE_DEFAULT, askAgainMin: Number.isInteger(r.ask_again_min) && r.ask_again_min >= ep.ASK_AGAIN_MIN ? r.ask_again_min : ep.ASK_AGAIN_DEFAULT,
    } : null);
    const getPerson = (id) => mapPerson(db.prepare(`SELECT ${COLS} FROM ec_persons WHERE id = ?`).get(Number(id) || 0));
    const findByPhone = (phone) => mapPerson(db.prepare(`SELECT ${COLS} FROM ec_persons WHERE phone = ?`).get(String(phone || '')));
    function createPerson({ name, phone, pinHash }) {
        if (findByPhone(phone)) return { error: 'PHONE_TAKEN' };
        const now = nowIso();
        const id = db.prepare('INSERT INTO ec_persons (phone, pin_hash, name, app_name, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)').run(phone, pinHash, name, ep.DEFAULT_APP_NAME, now, now).lastInsertRowid;
        return { person: getPerson(id) };
    }

    // ---- entrada con celular y PIN: igual que el cliente final (5 intentos fallidos = 15 minutos de bloqueo) ----
    function registerFailedLogin(person) {
        const fails = person.failedAttempts + 1;
        const lock = fails >= ep.PIN_MAX_FAILS ? new Date(Date.now() + ep.PIN_LOCK_MINUTES * 60000).toISOString() : null;
        db.prepare('UPDATE ec_persons SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(lock ? 0 : fails, lock, person.id);
        return getPerson(person.id);
    }
    const resetFailedLogin = (person) => db.prepare('UPDATE ec_persons SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?').run(nowIso(), person.id);
    const isLocked = (person) => !!(person.lockedUntil && Date.parse(person.lockedUntil) > Date.now());

    // ---- sesiones (un token por aparato; solo la huella en la base) ----
    // Lo más reciente que se sabe de una sesión: cuando se abrió, cuando se escribió el PIN en ese aparato y la última actividad (la anota touchSession como mucho una vez por minuto). Las fechas son texto ISO: se comparan como texto.
    const ACTIVITY_SQL = "MAX(COALESCE(last_used_at, ''), COALESCE(pin_at, ''), created_at)";
    const clipText = (v) => String(v || '').slice(0, 40);
    // Anota que estos aparatos fueron DESPLAZADOS por otro (queda su huella 30 días; máximo 20 por persona) y cierra sus sesiones. Todo en una sola operación.
    const closeAsReplaced = db.transaction((personId, rows, client) => {
        const at = nowIso(); const c = client || {};
        rows.forEach((r) => {
            db.prepare('INSERT OR REPLACE INTO ec_person_session_replaced (token_hash, person_id, replaced_at, by_browser, by_os) VALUES (?, ?, ?, ?, ?)').run(r.token_hash, personId, at, clipText(c.browser), clipText(c.os));
            db.prepare('DELETE FROM ec_person_sessions WHERE id = ?').run(r.id);
        });
        if (rows.length) db.prepare('DELETE FROM ec_person_session_replaced WHERE person_id = ? AND token_hash NOT IN (SELECT token_hash FROM ec_person_session_replaced WHERE person_id = ? ORDER BY replaced_at DESC, rowid DESC LIMIT ?)').run(personId, personId, ep.REPLACED_MAX_PER_PERSON);
        return rows.length;
    });
    // opts: { hours } (la demo dura 24 h), { keep } (cuántas sesiones se conservan: 1 = sesión única; la demo pasa ep.DEMO_MAX_SESSIONS), { client: { browser, os } } (desde dónde se abre)
    function createSession(personId, opts) {
        const o = opts || {};
        const token = ec.newSessionToken();
        const now = nowIso();
        const expires = new Date(Date.now() + (o.hours ? o.hours * 3600000 : ep.SESSION_DAYS * 86400000)).toISOString();
        const keep = Math.max(1, Number(o.keep) || ep.MAX_SESSIONS);
        const client = o.client || {};
        const make = db.transaction(() => {
            db.prepare('INSERT INTO ec_person_sessions (person_id, token_hash, created_at, expires_at, last_used_at, pin_at, browser, os) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(personId, ec.hashSessionToken(token), now, expires, now, now, clipText(client.browser), clipText(client.os));
            // se conservan solo las `keep` sesiones más recientes (con la sesión única, la nueva): el resto se cierra y queda anotado como «desplazado»
            const extra = db.prepare('SELECT id, token_hash FROM ec_person_sessions WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_person_sessions WHERE person_id = ? ORDER BY id DESC LIMIT ?)').all(personId, personId, keep);
            if (extra.length) { closeAsReplaced(personId, extra, client); pruneOrphanPush(); } // los aparatos desplazados dejan de recibir avisos del teléfono
        });
        make();
        return token;
    }
    // ¿Hay OTRA sesión abierta (no vencida) de esta persona? Es lo que decide si al entrar se pregunta «¿continuar aquí?». Devuelve cómo se ve esa sesión (la de actividad más reciente) o null.
    function liveOtherSession(personId) {
        const row = db.prepare(`SELECT browser, os, created_at, ${ACTIVITY_SQL} AS seen FROM ec_person_sessions WHERE person_id = ? AND expires_at > ? ORDER BY ${ACTIVITY_SQL} DESC, id DESC LIMIT 1`).get(personId, new Date().toISOString());
        return row ? { browser: row.browser || '', os: row.os || '', startedAt: row.created_at, lastSeenAt: row.seen || row.created_at } : null;
    }
    // La última actividad de la sesión se escribe como mucho una vez por minuto (no en cada petición)
    const lastTouch = new Map();
    function touchSession(token) {
        if (!token) return false;
        const hash = ec.hashSessionToken(token); const t = Date.now();
        if (t - (lastTouch.get(hash) || 0) < 60000) return false;
        if (lastTouch.size > 5000) lastTouch.clear();
        lastTouch.set(hash, t);
        return db.prepare('UPDATE ec_person_sessions SET last_used_at = ? WHERE token_hash = ?').run(nowIso(), hash).changes > 0;
    }
    // ¿Este token fue de un aparato que otro aparato desplazó (y no hace más de 30 días)? Solo se pregunta cuando el token ya no vale.
    function wasReplaced(token) {
        if (!token || String(token).length > 100) return false;
        const row = db.prepare('SELECT replaced_at FROM ec_person_session_replaced WHERE token_hash = ?').get(ec.hashSessionToken(token));
        return !!row && Date.now() - Date.parse(row.replaced_at) < ep.REPLACED_KEEP_DAYS * 86400000;
    }
    // Una sola vez al publicar la sesión única (y sin efecto después: ya no queda nada de más): de cada persona REAL se queda la sesión de actividad más reciente y se cierran las demás. La demo queda exenta.
    const closeExtraSessions = db.transaction(() => {
        const ids = db.prepare('SELECT s.person_id AS id FROM ec_person_sessions s JOIN ec_persons p ON p.id = s.person_id WHERE p.is_demo = 0 GROUP BY s.person_id HAVING COUNT(*) > 1').all();
        let closed = 0;
        ids.forEach(({ id }) => {
            const rows = db.prepare(`SELECT id, token_hash FROM ec_person_sessions WHERE person_id = ? ORDER BY ${ACTIVITY_SQL} DESC, id DESC`).all(id);
            closed += closeAsReplaced(id, rows.slice(1), null);
        });
        if (closed) pruneOrphanPush();
        return closed;
    });
    function getSessionPerson(token) {
        if (!token || String(token).length > 100) return null;
        const row = db.prepare('SELECT person_id, expires_at FROM ec_person_sessions WHERE token_hash = ?').get(ec.hashSessionToken(token));
        if (!row || Date.parse(row.expires_at) <= Date.now()) return null;
        return getPerson(row.person_id);
    }
    // La sesión CON su estado de bloqueo (Tiempo de inactividad): { person, locked } o null si no existe o ya venció. locked = '' (abierta) | 'manual' (la persona o la inactividad la bloquearon) | 'ask_again' (pasó el tiempo que
    // eligió para que le pidamos el PIN de nuevo, contado desde la última vez que lo escribió en ese aparato; las sesiones de antes cuentan desde que se abrieron). Quien entró con un PIN temporal no se bloquea: antes debe elegir su PIN nuevo.
    function getSessionInfo(token) {
        if (!token || String(token).length > 100) return null;
        const row = db.prepare('SELECT person_id, created_at, expires_at, pin_at, locked_at FROM ec_person_sessions WHERE token_hash = ?').get(ec.hashSessionToken(token));
        if (!row || Date.parse(row.expires_at) <= Date.now()) return null;
        const person = getPerson(row.person_id);
        if (!person) return null;
        let locked = '';
        if (!person.mustChangePin) {
            const since = Date.parse(row.pin_at || row.created_at);
            if (row.locked_at) locked = 'manual';
            else if (!Number.isFinite(since) || Date.now() - since > person.askAgainMin * 60000) locked = 'ask_again';
        }
        return { person, locked };
    }
    const lockSession = (token) => db.prepare('UPDATE ec_person_sessions SET locked_at = ? WHERE token_hash = ?').run(nowIso(), ec.hashSessionToken(token)).changes;
    // La persona escribió su PIN en este aparato: se abre y la cuenta del tiempo para pedírselo de nuevo vuelve a empezar
    const unlockSession = (token) => db.prepare('UPDATE ec_person_sessions SET locked_at = NULL, pin_at = ? WHERE token_hash = ?').run(nowIso(), ec.hashSessionToken(token)).changes;
    const setLockSettings = (personId, fields) => {
        if (fields.idleMin !== undefined) db.prepare('UPDATE ec_persons SET idle_min = ?, updated_at = ? WHERE id = ?').run(fields.idleMin, nowIso(), personId);
        if (fields.askAgainMin !== undefined) db.prepare('UPDATE ec_persons SET ask_again_min = ?, updated_at = ? WHERE id = ?').run(fields.askAgainMin, nowIso(), personId);
        return getPerson(personId);
    };
    const deleteSession = (token) => db.prepare('DELETE FROM ec_person_sessions WHERE token_hash = ?').run(ec.hashSessionToken(token));
    const purgeExpiredSessions = () => {
        db.prepare('DELETE FROM ec_person_session_replaced WHERE replaced_at < ?').run(new Date(Date.now() - ep.REPLACED_KEEP_DAYS * 86400000).toISOString());
        return db.prepare('DELETE FROM ec_person_sessions WHERE expires_at < ?').run(new Date().toISOString()).changes;
    };

    // ---- lo que la persona cambia de su cuenta (las columnas salen de ESTA tabla, nunca de la petición) ----
    const COLUMN_OF = { name: 'name', nickname: 'nickname', greeting: 'greeting', appName: 'app_name', accent: 'accent', theme: 'theme', size: 'text_size', showNext: 'show_next', photoVisibleToBusiness: 'photo_visible_to_business', onboarded: 'onboarded', order: 'order_json', hidden: 'hidden_json' };
    const updateProfile = db.transaction((personId, fields) => {
        const keys = Object.keys(fields).filter((k) => COLUMN_OF[k]);
        if (!keys.length) return getPerson(personId);
        const values = keys.map((k) => (typeof fields[k] === 'boolean' ? (fields[k] ? 1 : 0) : (Array.isArray(fields[k]) ? JSON.stringify(fields[k]) : fields[k])));
        db.prepare(`UPDATE ec_persons SET ${keys.map((k) => `${COLUMN_OF[k]} = ?`).join(', ')}, updated_at = ? WHERE id = ?`).run(...values, nowIso(), personId);
        // el negocio ve SIEMPRE el nombre real: si lo cambia, cada cliente ligado lo recibe (solo el nombre)
        if (fields.name !== undefined) db.prepare('UPDATE ec_customers SET name = ? WHERE id IN (SELECT customer_id FROM ec_person_links WHERE person_id = ?)').run(fields.name, personId);
        return getPerson(personId);
    });

    // ---- foto (solo de la persona: ninguna ruta de negocio o de trabajo la lee) ----
    // avatarCfg = texto JSON ya validado por ep.readAvatarCfg (la foto es un avatar armado) o '' (foto normal): subir una foto normal siempre limpia las opciones del avatar anterior
    // Mis fotos guardadas: la foto nueva se guarda también en ec_person_photos (con su miniatura) y pasa a ser la que se ve; si ya hay ep.PHOTO_SAVED_MAX, se borra la MÁS VIEJA que no sea la nueva.
    // La que se veía antes sigue guardada (antes se perdía). `thumb` lo hace la ruta (sharp es asíncrono); aquí todo es síncrono y en una transacción.
    const savePhoto = db.transaction((personId, { mime, data, thumb, avatarCfg }) => {
        const now = nowIso();
        const id = db.prepare('INSERT INTO ec_person_photos (person_id, photo, thumb, avatar_cfg, created_at) VALUES (?, ?, ?, ?, ?)').run(personId, data, thumb, avatarCfg || '', now).lastInsertRowid;
        db.prepare('UPDATE ec_persons SET photo = ?, photo_mime = ?, photo_updated_at = ?, avatar_cfg = ?, photo_id = ?, updated_at = ? WHERE id = ?').run(data, mime, now, avatarCfg || '', id, now, personId);
        db.prepare('DELETE FROM ec_person_photos WHERE person_id = ? AND id <> ? AND id NOT IN (SELECT id FROM ec_person_photos WHERE person_id = ? ORDER BY id DESC LIMIT ?)').run(personId, id, personId, ep.PHOTO_SAVED_MAX);
        return getPerson(personId);
    });
    // «Quitar foto»: deja de usarla, pero lo guardado queda para volver a ponerlo
    function removePhoto(personId) {
        db.prepare("UPDATE ec_persons SET photo = NULL, photo_mime = '', photo_updated_at = NULL, photo_visible_to_business = 0, avatar_cfg = '', photo_id = NULL, updated_at = ? WHERE id = ?").run(nowIso(), personId);
        return getPerson(personId);
    }
    // Quien ya tenía foto antes de existir «Mis fotos guardadas»: su foto de hoy entra a la lista (una sola vez)
    const photoNeedsAdopt = (personId) => { const r = db.prepare("SELECT photo_id, photo_mime FROM ec_persons WHERE id = ?").get(Number(personId) || 0); return !!(r && r.photo_mime && !r.photo_id); };
    const adoptCurrentPhoto = db.transaction((personId, thumb) => {
        const r = db.prepare("SELECT photo, photo_mime, photo_id, avatar_cfg, photo_updated_at FROM ec_persons WHERE id = ?").get(personId);
        if (!r || !r.photo_mime || r.photo_id || !r.photo) return false;
        const id = db.prepare('INSERT INTO ec_person_photos (person_id, photo, thumb, avatar_cfg, created_at) VALUES (?, ?, ?, ?, ?)').run(personId, r.photo, thumb, r.avatar_cfg || '', r.photo_updated_at || nowIso()).lastInsertRowid;
        db.prepare('UPDATE ec_persons SET photo_id = ? WHERE id = ?').run(id, personId);
        return true;
    });
    const listSavedPhotos = (personId) => {
        const cur = db.prepare('SELECT photo_id FROM ec_persons WHERE id = ?').get(Number(personId) || 0);
        return db.prepare('SELECT id, thumb, avatar_cfg, created_at FROM ec_person_photos WHERE person_id = ? ORDER BY id DESC').all(Number(personId) || 0)
            .map((r) => ({ id: r.id, thumb: r.thumb, isAvatar: !!ep.avatarCfgOf(r.avatar_cfg), createdAt: r.created_at, inUse: !!cur && cur.photo_id === r.id }));
    };
    // «Usar esta foto»: la guardada pasa a ser la que se ve (la que se veía sigue guardada)
    const useSavedPhoto = db.transaction((personId, photoId) => {
        const r = db.prepare('SELECT id, photo, avatar_cfg FROM ec_person_photos WHERE id = ? AND person_id = ?').get(Number(photoId) || 0, personId);
        if (!r) return { error: 'NOT_FOUND' };
        const now = nowIso();
        db.prepare("UPDATE ec_persons SET photo = ?, photo_mime = 'image/jpeg', photo_updated_at = ?, avatar_cfg = ?, photo_id = ?, updated_at = ? WHERE id = ?").run(r.photo, now, r.avatar_cfg || '', r.id, now, personId);
        return { person: getPerson(personId) };
    });
    // «Borrar de mis guardadas»: desaparece de verdad. La que se está usando no se borra aquí (primero «Quitar foto» o poner otra).
    const deleteSavedPhoto = db.transaction((personId, photoId) => {
        const id = Number(photoId) || 0;
        const r = db.prepare('SELECT id FROM ec_person_photos WHERE id = ? AND person_id = ?').get(id, personId);
        if (!r) return { error: 'NOT_FOUND' };
        const cur = db.prepare('SELECT photo_id FROM ec_persons WHERE id = ?').get(personId);
        if (cur && cur.photo_id === id) return { error: 'IN_USE' };
        db.prepare('DELETE FROM ec_person_photos WHERE id = ? AND person_id = ?').run(id, personId);
        return { ok: true };
    });
    const getPhoto = (personId) => { const r = db.prepare("SELECT photo AS data, photo_mime AS mime FROM ec_persons WHERE id = ? AND photo_mime <> ''").get(Number(personId) || 0); return r && r.data ? r : null; };

    // ---- vínculos: «Mis servicios» ----
    const mapLink = (r) => (r ? { id: r.id, personId: r.person_id, clientId: r.client_id, customerId: r.customer_id, createdAt: r.created_at } : null);
    const listLinks = (personId) => db.prepare('SELECT * FROM ec_person_links WHERE person_id = ? ORDER BY id').all(personId).map(mapLink);
    // «Mi negocio» (Daniel, 2026-12-14): los negocios de SGN cuyo CELULAR DE CONTACTO (clients.phone, lo que SGN anota al dar de alta el negocio) es el de esta persona.
    // El celular del negocio se escribe libre («+52 55 1234 5678»): se compara por los ÚLTIMOS 10 números. Menos de 8 números no compara nada.
    const phoneKey = (v) => String(v == null ? '' : v).replace(/\D+/g, '').slice(-10);
    const listClientIdsByContactPhone = (phone) => {
        const key = phoneKey(phone);
        if (key.length < 8) return [];
        return db.prepare("SELECT id, phone FROM clients WHERE phone <> '' ORDER BY id").all().filter((r) => phoneKey(r.phone) === key).map((r) => r.id);
    };
    const getLink = (personId, linkId) => mapLink(db.prepare('SELECT * FROM ec_person_links WHERE person_id = ? AND id = ?').get(personId, Number(linkId) || 0));
    const findLinkByClient = (personId, clientId) => mapLink(db.prepare('SELECT * FROM ec_person_links WHERE person_id = ? AND client_id = ?').get(personId, clientId));
    // ---- «Mis aliados» (Daniel, 2026-12-16): favoritos y clasificaciones PROPIAS de la persona (privadas: el negocio no lo ve) ----
    const mapClass = (r) => (r ? { id: r.id, name: r.name, color: r.color } : null);
    const classKey = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const getClass = (personId, classId) => mapClass(db.prepare('SELECT * FROM ec_person_classes WHERE person_id = ? AND id = ?').get(personId, Number(classId) || 0));
    const listClasses = (personId) => db.prepare('SELECT * FROM ec_person_classes WHERE person_id = ? ORDER BY id').all(personId).map(mapClass);
    // Crear una clasificación. Si ya tiene una con ese nombre (sin importar mayúsculas ni acentos), se devuelve esa misma: así tocar una sugerida dos veces no la repite.
    const addClass = db.transaction((personId, name, color) => {
        const all = listClasses(personId);
        const same = all.find((c) => classKey(c.name) === classKey(name));
        if (same) return { class: same, already: true };
        if (all.length >= ep.CLASS_MAX) return { error: 'TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_person_classes (person_id, name, color, created_at) VALUES (?, ?, ?, ?)').run(personId, name, color, nowIso()).lastInsertRowid;
        return { class: getClass(personId, id) };
    });
    const updateClass = db.transaction((personId, classId, fields) => {
        const cur = getClass(personId, classId);
        if (!cur) return { error: 'NOT_FOUND' };
        const name = fields.name !== undefined ? fields.name : cur.name; const color = fields.color !== undefined ? fields.color : cur.color;
        if (listClasses(personId).some((c) => c.id !== cur.id && classKey(c.name) === classKey(name))) return { error: 'EXISTS' };
        db.prepare('UPDATE ec_person_classes SET name = ?, color = ? WHERE id = ? AND person_id = ?').run(name, color, cur.id, personId);
        return { class: getClass(personId, cur.id) };
    });
    // Quitar una clasificación: los negocios que la tenían quedan «sin clasificar» (ellos y sus favoritos no se tocan)
    const deleteClass = db.transaction((personId, classId) => {
        const cur = getClass(personId, classId);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_person_links SET class_id = NULL WHERE person_id = ? AND class_id = ?').run(personId, cur.id);
        db.prepare('DELETE FROM ec_person_classes WHERE id = ? AND person_id = ?').run(cur.id, personId);
        return { ok: true };
    });
    // La estrella y la clasificación de cada negocio ligado: Map(linkId → { favorite, classId })
    const getMarks = (personId) => new Map(db.prepare('SELECT id, favorite, class_id FROM ec_person_links WHERE person_id = ?').all(personId).map((r) => [r.id, { favorite: !!r.favorite, classId: r.class_id || null }]));
    // marcar un negocio: favorite (true/false) y/o classId (el de una clasificación PROPIA, o null = sin clasificar)
    const setMark = db.transaction((personId, linkId, fields) => {
        const link = getLink(personId, linkId);
        if (!link) return { error: 'NOT_FOUND' };
        if (fields.classId !== undefined && fields.classId !== null && !getClass(personId, fields.classId)) return { error: 'NO_CLASS' };
        if (fields.favorite !== undefined) db.prepare('UPDATE ec_person_links SET favorite = ? WHERE id = ?').run(fields.favorite ? 1 : 0, link.id);
        if (fields.classId !== undefined) db.prepare('UPDATE ec_person_links SET class_id = ? WHERE id = ?').run(fields.classId, link.id);
        return { mark: getMarks(personId).get(link.id) };
    });
    function addLink(personId, clientId, customerId) {
        const existing = findLinkByClient(personId, clientId);
        if (existing) return { link: existing, already: true };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_person_links WHERE person_id = ?').get(personId).n >= ep.MAX_LINKS) return { error: 'TOO_MANY' };
        try {
            const id = db.prepare('INSERT INTO ec_person_links (person_id, client_id, customer_id, created_at) VALUES (?, ?, ?, ?)').run(personId, clientId, customerId, nowIso()).lastInsertRowid;
            return { link: getLink(personId, id) };
        } catch { return { error: 'TAKEN' }; } // ese cliente del negocio ya está ligado a OTRA cuenta
    }
    // Cierra las sesiones de NEGOCIO que acuñó /mi para esta persona (todas, o solo las de un negocio). Las que el cliente abrió por su cuenta en la app del negocio (QR + PIN) no se tocan: no las acuñó /mi.
    function revokeBusinessSessions(personId, clientId) {
        const rows = clientId
            ? db.prepare('SELECT token_hash FROM ec_person_biz_sessions WHERE person_id = ? AND client_id = ?').all(personId, clientId)
            : db.prepare('SELECT token_hash FROM ec_person_biz_sessions WHERE person_id = ?').all(personId);
        const del = db.prepare('DELETE FROM ec_sessions WHERE token_hash = ?');
        rows.forEach((r) => del.run(r.token_hash));
        if (clientId) db.prepare('DELETE FROM ec_person_biz_sessions WHERE person_id = ? AND client_id = ?').run(personId, clientId);
        else db.prepare('DELETE FROM ec_person_biz_sessions WHERE person_id = ?').run(personId);
        return rows.length;
    }
    // Quitar el servicio: solo el vínculo (y su lugar en el orden); el cliente del negocio, sus citas y sus datos no se tocan. Las sesiones que /mi le abrió hacia ese negocio se cierran (antes valían 90 días).
    const removeLink = db.transaction((personId, linkId) => {
        const link = getLink(personId, linkId);
        if (!link) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_person_links WHERE id = ?').run(link.id);
        revokeBusinessSessions(personId, link.clientId);
        const p = getPerson(personId);
        db.prepare('UPDATE ec_persons SET order_json = ?, hidden_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(p.order.filter((n) => n !== link.id)), JSON.stringify(p.hidden.filter((n) => n !== link.id)), nowIso(), personId);
        return { link };
    });
    // Borrar la cuenta: la persona, su foto, sus preferencias, sus sesiones y sus vínculos. Los clientes de cada negocio se quedan como estaban.
    // Lo que otras piezas guardan de la persona (hoy Finanzas, pieza 2) se engancha aquí para borrarse en la MISMA transacción
    const deleteHooks = [];
    const onDeletePerson = (fn) => { deleteHooks.push(fn); };
    const deletePerson = db.transaction((personId) => {
        deleteHooks.forEach((fn) => fn(personId));
        revokeBusinessSessions(personId);
        db.prepare('DELETE FROM ec_person_links WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_person_sessions WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_person_photos WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_person_push WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_person_push_sent WHERE person_id = ?').run(personId);
        try { db.prepare("DELETE FROM legal_acceptances WHERE subject_kind = 'person' AND subject_id = ?").run(personId); } catch { /* base sin la tabla de «Acepto» (Privacidad y términos, Pieza 2) */ } // su constancia de «Acepto» se va con la cuenta
        return db.prepare('DELETE FROM ec_persons WHERE id = ?').run(personId).changes;
    });
    // La sesión que se acuña para abrir un negocio: de las que ya hay de ese cliente se conservan las más recientes
    function mintBusinessSession(personId, clientId, customerId) {
        const token = endCustomers.createSession(clientId, customerId);
        db.prepare('INSERT INTO ec_person_biz_sessions (person_id, client_id, customer_id, token_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(personId, clientId, customerId, ec.hashSessionToken(token), nowIso());
        db.prepare('DELETE FROM ec_sessions WHERE customer_id = ? AND id NOT IN (SELECT id FROM ec_sessions WHERE customer_id = ? ORDER BY id DESC LIMIT 20)').run(customerId, customerId);
        // las huellas de sesiones que ya no existen (vencieron o se podaron) no se guardan de más
        db.prepare('DELETE FROM ec_person_biz_sessions WHERE person_id = ? AND token_hash NOT IN (SELECT token_hash FROM ec_sessions)').run(personId);
        return token;
    }

    // ---- PIN perdido: lo restablece SOLO el equipo de soporte de SGN (ver endPersons.js y endPersonsSupportRoutes.js) ----
    const mapReset = (r) => (r ? { id: r.id, personId: r.person_id, agentId: r.agent_id, agentLabel: r.agent_label, createdAt: r.created_at, expiresAt: r.expires_at, usedAt: r.used_at || '', closedAt: r.closed_at || '', closedWhy: r.closed_why || '' } : null);
    const deleteAllSessions = (personId, exceptToken) => (exceptToken
        ? db.prepare('DELETE FROM ec_person_sessions WHERE person_id = ? AND token_hash <> ?').run(personId, ec.hashSessionToken(exceptToken)).changes
        : db.prepare('DELETE FROM ec_person_sessions WHERE person_id = ?').run(personId).changes);
    // Cierra (sin usarse) los restablecimientos VIGENTES de la persona y borra el hash de su PIN temporal (los que ya vencieron se quedan como «vencidos»: así el historial no dice que se cerraron por otra razón)
    const closePendingResets = (personId, why) => db.prepare("UPDATE ec_person_pin_resets SET closed_at = ?, closed_why = ?, temp_hash = '' WHERE person_id = ? AND used_at IS NULL AND closed_at IS NULL AND expires_at > ?").run(nowIso(), why, personId, nowIso()).changes;
    // Soporte restablece: el PIN temporal (solo su hash) queda vigente 24 h; el vigente anterior se cierra; se cierran TODAS las sesiones de la persona (las suyas y las que /mi abrió hacia negocios) y se limpia su bloqueo
    const createPinReset = db.transaction((personId, { tempHash, agentId, agentLabel }) => {
        closePendingResets(personId, 'replaced');
        const now = nowIso();
        const expires = new Date(Date.now() + ep.TEMP_PIN_HOURS * 3600000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const id = db.prepare('INSERT INTO ec_person_pin_resets (person_id, temp_hash, agent_id, agent_label, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(personId, tempHash, String(agentId || ''), String(agentLabel || ''), now, expires).lastInsertRowid;
        deleteAllSessions(personId);
        revokeBusinessSessions(personId);
        db.prepare('UPDATE ec_persons SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(now, personId);
        return mapReset(db.prepare('SELECT * FROM ec_person_pin_resets WHERE id = ?').get(id));
    });
    // El hash del PIN temporal vigente (null si no hay uno vigente: nunca hubo, ya se usó, se cerró o venció)
    function getLiveTempHash(personId) {
        const row = db.prepare("SELECT id, temp_hash FROM ec_person_pin_resets WHERE person_id = ? AND used_at IS NULL AND closed_at IS NULL AND temp_hash <> '' AND expires_at > ? ORDER BY id DESC LIMIT 1").get(personId, nowIso());
        return row ? { id: row.id, hash: row.temp_hash } : null;
    }
    // Usar el PIN temporal: UNA sola vez (el UPDATE solo pega si sigue vigente) y la persona queda obligada a elegir un PIN nuevo
    const consumeTempPin = db.transaction((personId, resetId) => {
        const used = db.prepare("UPDATE ec_person_pin_resets SET used_at = ?, temp_hash = '' WHERE id = ? AND person_id = ? AND used_at IS NULL AND closed_at IS NULL AND expires_at > ?").run(nowIso(), resetId, personId, nowIso()).changes;
        if (used !== 1) return false;
        db.prepare('UPDATE ec_persons SET must_change_pin = 1, failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?').run(nowIso(), personId);
        return true;
    });
    // La persona eligió su PIN nuevo: se guarda, deja de estar obligada y se cierran sus OTROS aparatos (el actual se queda)
    const setNewPin = db.transaction((personId, pinHash, keepToken) => {
        db.prepare('UPDATE ec_persons SET pin_hash = ?, must_change_pin = 0, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(pinHash, nowIso(), personId);
        closePendingResets(personId, 'new_pin');
        deleteAllSessions(personId, keepToken);
        if (keepToken) unlockSession(keepToken); // escribió su PIN (el actual o el temporal): en este aparato la cuenta de «pedir el PIN de nuevo» vuelve a empezar
        return getPerson(personId);
    });
    // «Marcar todo como leído»: el sello solo avanza (nunca hacia atrás) y nunca pasa de «ahora»
    const markNoticesSeen = (personId, upToIso) => {
        const t = Date.parse(upToIso || '');
        const stamp = Number.isFinite(t) && t < Date.now() ? new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z') : nowIso();
        db.prepare('UPDATE ec_persons SET notices_seen_at = ? WHERE id = ? AND (notices_seen_at IS NULL OR notices_seen_at < ?)').run(stamp, personId, stamp);
        return getPerson(personId);
    };
    // Las categorías de avisos que la persona quiere ver: se guardan completas (las 4 casillas); no cambia «updated_at» (no es un dato de perfil)
    const setNoticePrefs = (personId, prefs) => {
        db.prepare('UPDATE ec_persons SET notice_prefs = ? WHERE id = ?').run(JSON.stringify(ep.normNoticePrefs(prefs)), personId);
        return getPerson(personId);
    };
    const countRecentResets = (personId, sinceMs) => db.prepare('SELECT COUNT(*) AS n FROM ec_person_pin_resets WHERE person_id = ? AND created_at >= ?').get(personId, new Date(Date.now() - sinceMs).toISOString()).n;
    const listPinResets = (limit = 200) => db.prepare('SELECT * FROM ec_person_pin_resets ORDER BY id DESC LIMIT ?').all(Math.max(1, Math.min(500, Number(limit) || 200))).map(mapReset);
    const getPendingReset = (personId) => { const r = mapReset(db.prepare('SELECT * FROM ec_person_pin_resets WHERE person_id = ? ORDER BY id DESC LIMIT 1').get(personId)); return r && ep.resetState(r) === 'pending' ? r : null; };
    // Los que vencieron sin usarse pierden su hash (cada hora y al arrancar)
    const purgeExpiredResets = () => db.prepare("UPDATE ec_person_pin_resets SET temp_hash = '' WHERE temp_hash <> '' AND (expires_at <= ? OR used_at IS NOT NULL OR closed_at IS NOT NULL)").run(nowIso()).changes;

    // Anota que la persona ya vio (o se saltó) un recorrido: la lista solo crece y solo acepta los ids de ep.TOUR_IDS
    const markTourSeen = (personId, id) => {
        const person = getPerson(personId);
        if (!person || !ep.TOUR_IDS.includes(id)) return person;
        if (!person.toursSeen.includes(id)) db.prepare('UPDATE ec_persons SET tours_seen = ? WHERE id = ?').run(ep.normTours([...person.toursSeen, id].join(',')).join(','), personId);
        return getPerson(personId);
    };
    // ---- Notificaciones del teléfono: preferencias, aparatos y lo ya mandado ----
    const setPushPrefs = (personId, prefs) => {
        db.prepare('UPDATE ec_persons SET push_prefs = ? WHERE id = ?').run(JSON.stringify(ep.normPushPrefs(prefs)), personId);
        return getPerson(personId);
    };
    // Guarda (o refresca) el aparato de ESTA sesión. Un mismo teléfono que entra con otra persona pasa a ella. Devuelve { id, first } (first = esta persona no tenía ningún aparato con avisos) o { error }.
    const savePushDevice = db.transaction((personId, token, sub, meta) => {
        const hash = ec.hashSessionToken(token);
        const first = db.prepare('SELECT COUNT(*) AS n FROM ec_person_push WHERE person_id = ?').get(personId).n === 0;
        const lang = meta.lang === 'en' ? 'en' : 'es';
        const existing = db.prepare('SELECT id FROM ec_person_push WHERE endpoint = ?').get(sub.endpoint);
        // una sesión tiene UN aparato: si esta sesión ya tenía otra suscripción (el teléfono la cambió), la vieja se va
        db.prepare('DELETE FROM ec_person_push WHERE person_id = ? AND token_hash = ? AND endpoint <> ?').run(personId, hash, sub.endpoint);
        let id;
        if (existing) {
            db.prepare("UPDATE ec_person_push SET person_id = ?, token_hash = ?, p256dh = ?, auth = ?, platform = ?, lang = ?, tz = ?, failures = 0, last_error = '' WHERE id = ?").run(personId, hash, sub.p256dh, sub.auth, meta.platform || '', lang, meta.tz || '', existing.id);
            id = existing.id;
        } else {
            id = Number(db.prepare('INSERT INTO ec_person_push (person_id, token_hash, endpoint, p256dh, auth, platform, lang, tz, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(personId, hash, sub.endpoint, sub.p256dh, sub.auth, meta.platform || '', lang, meta.tz || '', nowIso()).lastInsertRowid);
            db.prepare('DELETE FROM ec_person_push WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_person_push WHERE person_id = ? ORDER BY id DESC LIMIT ?)').run(personId, personId, ep.PUSH_DEVICES_MAX);
        }
        return { id, first, created: !existing };
    });
    const pushDevices = (personId) => db.prepare('SELECT * FROM ec_person_push WHERE person_id = ? ORDER BY id').all(personId);
    const hasPushDevices = (personId) => !!db.prepare('SELECT 1 FROM ec_person_push WHERE person_id = ? LIMIT 1').get(personId);
    const personsWithPush = () => db.prepare('SELECT DISTINCT person_id AS id FROM ec_person_push').all().map((r) => r.id);
    // El aparato de esta sesión deja de recibir avisos (la persona los apagó aquí, o cerró la sesión)
    const removePushByToken = (personId, token) => db.prepare('DELETE FROM ec_person_push WHERE person_id = ? AND token_hash = ?').run(personId, ec.hashSessionToken(token)).changes;
    const removePushById = (id) => db.prepare('DELETE FROM ec_person_push WHERE id = ?').run(id).changes;
    // Los aparatos cuya sesión ya no existe (cerró sesión, se cerraron los otros aparatos, venció) dejan de recibir avisos
    const pruneOrphanPush = () => db.prepare('DELETE FROM ec_person_push WHERE token_hash NOT IN (SELECT token_hash FROM ec_person_sessions)').run().changes;
    const notePushResult = (id, ok, errText, drop) => {
        if (ok) { db.prepare("UPDATE ec_person_push SET last_ok_at = ?, failures = 0, last_error = '' WHERE id = ?").run(nowIso(), id); return; }
        if (drop) { db.prepare('DELETE FROM ec_person_push WHERE id = ?').run(id); return; }
        db.prepare('UPDATE ec_person_push SET failures = failures + 1, last_error = ? WHERE id = ?').run(String(errText || '').slice(0, 120), id);
    };
    const dropFailingPush = (max) => db.prepare('DELETE FROM ec_person_push WHERE failures >= ?').run(max).changes;
    const pushWasSent = (personId, key) => !!db.prepare('SELECT 1 FROM ec_person_push_sent WHERE person_id = ? AND key = ?').get(personId, String(key).slice(0, 200));
    const markPushSent = db.transaction((personId, keys) => { const ins = db.prepare('INSERT OR IGNORE INTO ec_person_push_sent (person_id, key, sent_at) VALUES (?, ?, ?)'); const at = nowIso(); keys.forEach((k) => ins.run(personId, String(k).slice(0, 200), at)); });
    const prunePushSent = (days) => db.prepare('DELETE FROM ec_person_push_sent WHERE sent_at < ?').run(new Date(Date.now() - days * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z')).changes
        + db.prepare('DELETE FROM ec_person_push_sent WHERE person_id NOT IN (SELECT id FROM ec_persons)').run().changes;

    // ---- DEMO (ver el comentario de arriba) ----
    // El marcador del «celular» de una demo: solo letras (así ni validPhone ni phoneKey —que compara los últimos 10 DÍGITOS con el celular de un negocio— lo toman nunca por un celular de verdad)
    const demoPhone = () => `demo-${crypto.randomBytes(14).toString('hex').replace(/[0-9]/g, (d) => 'ghijklmnop'[Number(d)])}`;
    function createDemoPerson({ name, kind, pinHash, hours, ownerId }) {
        const now = nowIso();
        const expires = new Date(Date.now() + (hours || 24) * 3600000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const id = db.prepare('INSERT INTO ec_persons (phone, pin_hash, name, app_name, onboarded, idle_min, ask_again_min, created_at, last_login_at, is_demo, demo_kind, demo_expires_at, demo_owner) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?)')
            .run(demoPhone(), pinHash, name, ep.DEFAULT_APP_NAME, kind === 'data' || kind === 'helper' ? 1 : 0, ep.ASK_AGAIN_MAX, now, now, kind, expires, Number(ownerId) || 0).lastInsertRowid;
        return getPerson(id);
    }
    const isDemoId = (id) => !!db.prepare('SELECT 1 FROM ec_persons WHERE id = ? AND is_demo = 1').get(Number(id) || 0);
    const countLiveDemos = () => db.prepare("SELECT COUNT(*) AS n FROM ec_persons WHERE is_demo = 1 AND demo_kind <> 'helper'").get().n;
    // Las demos que ya vencieron (y las de apoyo que se quedaron sin dueña): se borran con todo lo suyo
    const expiredDemoIds = () => db.prepare("SELECT id FROM ec_persons WHERE is_demo = 1 AND demo_kind <> 'helper' AND demo_expires_at <> '' AND demo_expires_at <= ?").all(nowIso()).map((r) => r.id);
    const orphanHelperIds = () => db.prepare("SELECT id FROM ec_persons WHERE is_demo = 1 AND demo_kind = 'helper' AND demo_owner NOT IN (SELECT id FROM ec_persons)").all().map((r) => r.id);
    // Borra UNA demo con su persona de apoyo (y todo lo de ambas: las mismas rutas de «borrar mi cuenta»)
    function deleteDemoGroup(mainId) {
        const id = Number(mainId) || 0;
        const main = db.prepare('SELECT id, is_demo, demo_kind FROM ec_persons WHERE id = ?').get(id);
        if (!main || !main.is_demo) return 0;
        let n = 0;
        if (main.demo_kind !== 'helper') db.prepare("SELECT id FROM ec_persons WHERE is_demo = 1 AND demo_kind = 'helper' AND demo_owner = ?").all(id).forEach((r) => { n += deletePerson(r.id); });
        return n + deletePerson(id);
    }
    function purgeExpiredDemos() {
        let n = 0;
        expiredDemoIds().forEach((id) => { n += deleteDemoGroup(id) ? 1 : 0; });
        orphanHelperIds().forEach((id) => { deletePerson(id); });
        return n;
    }

    purgeExpiredSessions();
    closeExtraSessions(); // SESIÓN ÚNICA: lo que ya estaba abierto en varios aparatos se deja en uno solo (idempotente: sin nada de más no hace nada)
    purgeExpiredResets();
    return {
        createDemoPerson, isDemoId, countLiveDemos, deleteDemoGroup, purgeExpiredDemos,
        markTourSeen, setPushPrefs, savePushDevice, pushDevices, hasPushDevices, personsWithPush, removePushByToken, removePushById, pruneOrphanPush, notePushResult, dropFailingPush, pushWasSent, markPushSent, prunePushSent,
        getPerson, findByPhone, createPerson, registerFailedLogin, resetFailedLogin, isLocked, createSession, liveOtherSession, touchSession, wasReplaced, closeExtraSessions, getSessionPerson, getSessionInfo, lockSession, unlockSession, setLockSettings, deleteSession, purgeExpiredSessions, updateProfile,
        savePhoto, removePhoto, getPhoto, photoNeedsAdopt, adoptCurrentPhoto, listSavedPhotos, useSavedPhoto, deleteSavedPhoto, listLinks, listClasses, addClass, updateClass, deleteClass, getMarks, setMark, listClientIdsByContactPhone, getLink, findLinkByClient, addLink, removeLink, deletePerson, onDeletePerson, mintBusinessSession, revokeBusinessSessions,
        deleteAllSessions, closePendingResets, createPinReset, getLiveTempHash, consumeTempPin, setNewPin, markNoticesSeen, setNoticePrefs, countRecentResets, listPinResets, getPendingReset, purgeExpiredResets,
    };
};
