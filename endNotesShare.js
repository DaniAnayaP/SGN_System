'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, PIEZA 3 (compartir): las reglas PURAS (sin base de datos). endNotesShareDb.js las usa; las rutas (endNotesRoutes.js) leen aquí lo que llega.
// Qué se comparte: UNA nota o TODA una categoría (lo que se agregue después a la categoría también se comparte). Con quién: cualquier persona con Umbral, por la lista de las personas de sus espacios
// o por un código de un solo uso y 24 horas (como Espacios compartidos). Los permisos (Daniel, maqueta de Notas, pantalla 5):
//                                   dueña   puede editar   solo ver
//   ver la nota                      sí         sí           sí
//   marcar casillas                  sí         sí           no
//   escribir y cambiar el texto      sí         sí           no
//   cambiar la categoría             sí         no           no
//   compartir con más personas       sí         no           no
//   borrar la nota                   sí         no           no
//   salirse de la nota               no         sí           sí
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ec = require('./endCustomers');
const es = require('./endSpaces');

const ROLES = ['owner', 'edit', 'view'];
const SHARE_ROLES = ['edit', 'view'];           // los que se pueden dar a otra persona
const SCOPES = ['note', 'cat'];
const INVITE_HOURS = es.INVITE_HOURS;           // 24 h, igual que Espacios
const MAX_PEOPLE = 25;                          // personas con acceso a una misma nota o categoría (tope contra abuso, no un límite del plan)
const MAX_OPEN_INVITES = 30;                    // invitaciones abiertas a la vez por persona
const NOTICE_KINDS = ['shared', 'joined', 'items', 'edited', 'removed', 'left', 'role'];
const LOG_KINDS = ['shared', 'unshared', 'role', 'joined', 'left', 'edited', 'items', 'cat', 'status', 'invite'];
const COALESCE_MIN = 30;                        // varios cambios seguidos de la misma persona en la misma nota se juntan en un solo aviso mientras no se haya visto (minutos)
const ACTIVITY_MAX = 60;

// Qué puede hacer cada rol (una sola tabla: el servidor y la pantalla leen lo mismo)
const CAN = {
    owner: { view: true, mark: true, write: true, category: true, share: true, delete: true, leave: false },
    edit: { view: true, mark: true, write: true, category: false, share: false, delete: false, leave: true },
    view: { view: true, mark: false, write: false, category: false, share: false, delete: false, leave: true },
};
const can = (role, action) => !!(CAN[role] && CAN[role][action]);
const rank = (role) => ({ owner: 3, edit: 2, view: 1 }[role] || 0);
const best = (a, b) => (rank(a) >= rank(b) ? a : b);

const readId = (raw) => (/^\d{1,12}$/.test(String(raw == null ? '' : raw)) ? Number(raw) : 0);
const newCode = es.newCode;
const normalizeCode = es.normalizeCode;
const hashCode = (code) => crypto.createHash('sha256').update(`mi-note-invite:${code}`).digest('hex'); // otra sal que la de Espacios: un código de una no sirve en la otra

// El cuerpo de «compartir»: qué (nota o categoría) y con quién (una persona de sus espacios, o un celular para el código) y qué rol
function readShare(input) {
    const b = input && typeof input === 'object' ? input : {};
    const scope = SCOPES.includes(b.scope) ? b.scope : '';
    if (!scope) return { code: 'SCOPE' };
    const role = b.role === undefined ? 'edit' : b.role;
    if (!SHARE_ROLES.includes(role)) return { code: 'ROLE' };
    const noteId = scope === 'note' ? readId(b.noteId) : 0; const catId = scope === 'cat' ? readId(b.catId) : 0;
    if (!(scope === 'note' ? noteId : catId)) return { code: 'TARGET' };
    const personId = readId(b.personId);
    if (personId) return { fields: { target: { scope, noteId, catId }, role, personId, phone: '' } };
    const phone = ec.cleanPhone(typeof b.phone === 'string' || typeof b.phone === 'number' ? String(b.phone) : '');
    if (!ec.validPhone(phone)) return { code: 'PHONE' };
    return { fields: { target: { scope, noteId, catId }, role, personId: 0, phone } };
}
function readRole(input) {
    const role = input && typeof input === 'object' ? input.role : undefined;
    return SHARE_ROLES.includes(role) ? { fields: { role } } : { code: 'ROLE' };
}
// Lo que un editor puede cambiar: el texto, las casillas y el estado/fechas de la nota; NUNCA la categoría ni «fijada» (eso es de la dueña)
const EDITOR_FIELDS = ['title', 'body', 'items', 'kind', 'status', 'priority', 'startOn', 'endOn', 'startTime', 'place'];
function pickEditorFields(fields) {
    const out = {};
    EDITOR_FIELDS.forEach((k) => { if (fields[k] !== undefined) out[k] = fields[k]; });
    return out;
}

module.exports = {
    ROLES, SHARE_ROLES, SCOPES, INVITE_HOURS, MAX_PEOPLE, MAX_OPEN_INVITES, NOTICE_KINDS, LOG_KINDS, COALESCE_MIN, ACTIVITY_MAX, CAN, EDITOR_FIELDS,
    can, rank, best, readId, newCode, normalizeCode, hashCode, readShare, readRole, pickEditorFields,
};
