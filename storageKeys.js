// ---------------------------------------------------------------------------
// Reglas de las LLAVES de almacenamiento (R2) que puede usar cada empresa.
//
// Todo archivo de una empresa vive bajo su propia carpeta:
//   evidence/{clienteId}/{pantalla}/{registro}-{campo}.{ext}        (fotos y documentos de evidencia)
//   material-apoyo/{clienteId}/{departamento}/{area}/{categoria}/{uuid}.{ext}
// El servidor ya firma las URL de subida/descarga con esas llaves, pero antes aceptaba lo que el navegador le mandara como «llave» al guardar un
// registro o un Material de apoyo; así, quien conociera (o adivinara) la llave de OTRA empresa podía guardarla en su propio registro y pedir al servidor
// que la firmara (leer el archivo ajeno) o borrarla. Estas funciones son el único lugar donde se decide qué llave es «mía». No tocan R2 ni la base.
// ---------------------------------------------------------------------------

// Extensiones que el servidor mismo pone al crear una llave de evidencia (evidenceNaming.extFromContentType / extFromDataUrl).
const EVIDENCE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif', 'pdf']);
// Extensiones de supportMaterialNaming.extFromContentType (+ 'bin', lo que sale con un tipo desconocido).
const MATERIAL_EXTS = new Set(['jpg', 'png', 'webp', 'gif', 'svg', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'bin']);
// Un segmento de ruta (departamento, área) del Material de apoyo: los ids del menú (letras, números, punto, guion, guion bajo), sin «.» ni «..» solos.
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const UUID_RE = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MAX_KEY_LENGTH = 400;

// Una llave jamás lleva «..», «\», dobles diagonales, diagonal inicial ni caracteres de control: son las formas de salirse de la carpeta propia
// (la URL firmada puede normalizar «..» y caer en la carpeta de otra empresa).
function hasUnsafeKeyShape(key) {
    if (typeof key !== 'string' || !key || key.length > MAX_KEY_LENGTH) return true;
    if (/[\u0000-\u001f\u007f\\]/.test(key)) return true;
    if (key.startsWith('/') || key.includes('//')) return true;
    return key.split('/').some((seg) => seg === '.' || seg === '..' || seg === '');
}

// Para ESCRIBIR una evidencia en un registro: solo una llave con la forma exacta que genera el servidor, de ESTA empresa y de una pantalla permitida.
// tableKeys: las pantallas cuyas fotos puede llevar este campo (la suya y, en Alta Artículos, las de «Solicitudes de código», cuyas fotos se copian al crear el código).
function isOwnEvidenceKey(value, clientId, tableKeys) {
    if (hasUnsafeKeyShape(value)) return false;
    const m = new RegExp('^evidence/(\\d{1,15})/([a-z0-9-]{1,60})/(\\d{1,15})-([A-Za-z0-9]{1,60})\\.([a-z0-9]{1,5})$').exec(value);
    if (!m) return false;
    if (m[1] !== String(clientId)) return false;
    if (!EVIDENCE_EXTS.has(m[5])) return false;
    if (Array.isArray(tableKeys) && !tableKeys.includes(m[2])) return false;
    return true;
}

// Para FIRMAR o BORRAR lo que ya está guardado: más tolerante que la escritura (no obliga la forma exacta, para no romper llaves viejas), pero siempre
// dentro de la carpeta de la empresa y sin formas de escape.
function isStoredEvidenceKeyOf(value, clientId) {
    if (hasUnsafeKeyShape(value)) return false;
    return value.startsWith(`evidence/${clientId}/`) && value.length > `evidence/${clientId}/`.length;
}
function isStoredMaterialKeyOf(value, clientId) {
    if (hasUnsafeKeyShape(value)) return false;
    return value.startsWith(`material-apoyo/${clientId}/`) && value.length > `material-apoyo/${clientId}/`.length;
}

// Departamento / área de un Material de apoyo: segmentos seguros (son parte de la llave).
function isSafeMaterialSegment(value) {
    return typeof value === 'string' && SAFE_SEGMENT.test(value);
}

// Para GUARDAR un Material de apoyo ya subido: la llave debe ser exactamente la que el servidor da en «upload-url» para ESTA empresa y ESTE
// departamento/área/categoría.
function isOwnSupportMaterialKey(key, clientId, { department, area, category }) {
    if (hasUnsafeKeyShape(key)) return false;
    if (!isSafeMaterialSegment(department) || !isSafeMaterialSegment(area) || !isSafeMaterialSegment(category)) return false;
    const m = new RegExp(`^material-apoyo/(\\d{1,15})/([^/]+)/([^/]+)/([^/]+)/(${UUID_RE})\\.([a-z0-9]{1,5})$`).exec(key);
    if (!m) return false;
    if (m[1] !== String(clientId)) return false;
    if (m[2] !== department || m[3] !== area || m[4] !== category) return false;
    return MATERIAL_EXTS.has(m[6]);
}

// Nombre con el que el navegador guarda la descarga: sin comillas ni saltos de línea (no se puede colar otro parámetro en el encabezado) y con la versión
// UTF-8 para los acentos.
function safeAttachmentDisposition(filename) {
    const clean = String(filename == null ? '' : filename).replace(/[\u0000-\u001f\u007f"\\;/]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || 'archivo';
    const asciiSafe = clean.replace(/[^\x20-\x7E]/g, '_');
    const encoded = encodeURIComponent(clean).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    return `attachment; filename="${asciiSafe}"; filename*=UTF-8''${encoded}`;
}

// Igual que la anterior pero «ver aquí» (inline): solo para lo que el servidor decide mostrar dentro del navegador (video, PDF e imagen)
function safeInlineDisposition(filename) {
    return safeAttachmentDisposition(filename).replace(/^attachment;/, 'inline;');
}

module.exports = {
    hasUnsafeKeyShape,
    isOwnEvidenceKey,
    isStoredEvidenceKeyOf,
    isStoredMaterialKeyOf,
    isSafeMaterialSegment,
    isOwnSupportMaterialKey,
    safeAttachmentDisposition,
    safeInlineDisposition,
    EVIDENCE_EXTS,
    MATERIAL_EXTS,
};
