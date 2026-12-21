'use strict';
// ---------------------------------------------------------------------------
// «Mi perfil» · «Sobre mí» (Perfil único, Daniel 2026-12-20): las reglas PURAS y la validación de lo que la persona cuenta de sí misma en la App 2 (/mi, Umbral), para que más adelante SGN pueda
// recomendarle cosas que de verdad le queden. Hoy SOLO se captura y se cuida la privacidad: NO existe ningún motor de recomendaciones.
//   Lo que se guarda (todo opcional): fecha de nacimiento · etapa de vida · ocupación · ciudad y estado · gustos (de un catálogo fijo) · y un interruptor «Usar mi perfil para recomendarme cosas» (APAGADO de inicio).
//   Solo la propia persona lo ve: ninguna ruta de negocio ni de administración lo lee, y no sale en /me más que como un resumen suyo (nada va a los negocios).
// DATOS SENSIBLES: a propósito NO se pide ni se guarda NADA de salud, religión, política, orientación sexual, origen étnico o racial, ni ingresos exactos (el campo de ocupación es texto libre y corto,
//   pero la pantalla le dice a la persona que no escriba ahí ese tipo de datos). Si algún día se necesitara uno, primero se decide con el abogado: no se agrega aquí «de paso».
// Las fechas del servidor van en UTC con «Z»; la fecha de nacimiento es un día de calendario (AAAA-MM-DD), sin hora ni zona.
// ---------------------------------------------------------------------------
const ep = require('./endPersons');

const LIFE_STAGES = ['single', 'couple', 'married', 'kids', 'retired', 'other'];
// El catálogo de gustos: SOLO estas claves valen (los nombres en español e inglés viven en la pantalla). El orden de aquí es el de la pantalla.
const TASTES = ['food', 'cooking', 'music', 'movies', 'reading', 'sports', 'travel', 'nature', 'pets', 'tech', 'games', 'art', 'fashion', 'cars', 'home', 'finance', 'startups', 'wellness', 'family'];
const MAX_TASTES = 12;
const OCCUPATION_MAX = 60; const CITY_MAX = 60; const STATE_MAX = 60;
const MAX_AGE_YEARS = 120;
const LIMITS = { occupation: OCCUPATION_MAX, city: CITY_MAX, state: STATE_MAX, maxTastes: MAX_TASTES };

// ¿Es un día real del calendario, no futuro y no de hace más de 120 años? (hoy = el de UTC más un día de margen para las zonas que van adelantadas)
function validBirthDate(text, now) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof text === 'string' ? text : '');
    if (!m) return false;
    const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return false;
    const today = now instanceof Date ? now : new Date();
    const ceiling = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1);
    if (dt.getTime() > ceiling) return false;
    return y >= today.getUTCFullYear() - MAX_AGE_YEARS;
}

// Lo que llega en el cuerpo de la petición → { fields } ya validado (solo las claves que vinieron; '' o [] las vacía), o { code }
function readAbout(raw, now) {
    const b = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = {};
    if (b.birthDate !== undefined) {
        if (b.birthDate === '' || b.birthDate === null) out.birthDate = '';
        else if (validBirthDate(b.birthDate, now)) out.birthDate = b.birthDate;
        else return { code: 'ABOUT_BIRTH' };
    }
    if (b.lifeStage !== undefined) {
        if (b.lifeStage === '' || b.lifeStage === null) out.lifeStage = '';
        else if (typeof b.lifeStage === 'string' && LIFE_STAGES.includes(b.lifeStage)) out.lifeStage = b.lifeStage;
        else return { code: 'ABOUT_STAGE' };
    }
    for (const [key, max] of [['occupation', OCCUPATION_MAX], ['city', CITY_MAX], ['state', STATE_MAX]]) {
        if (b[key] === undefined) continue;
        if (b[key] === null) { out[key] = ''; continue; }
        if (typeof b[key] !== 'string') return { code: 'ABOUT_TEXT' };
        const text = ep.oneLine(b[key]);
        if (ep.chars(text) > max) return { code: 'ABOUT_TEXT' };
        out[key] = text;
    }
    if (b.tastes !== undefined) {
        if (!Array.isArray(b.tastes) || b.tastes.length > 64) return { code: 'ABOUT_TASTES' };
        if (!b.tastes.every((t) => typeof t === 'string' && TASTES.includes(t))) return { code: 'ABOUT_TASTES' };
        const set = new Set(b.tastes);
        if (set.size > MAX_TASTES) return { code: 'ABOUT_TASTES' };
        out.tastes = TASTES.filter((t) => set.has(t)); // sin repetidas y en el orden del catálogo
    }
    if (b.recoOptIn !== undefined) {
        if (typeof b.recoOptIn !== 'boolean') return { code: 'ABOUT_OPTIN' };
        out.recoOptIn = b.recoOptIn;
    }
    if (!Object.keys(out).length) return { code: 'ABOUT_EMPTY' };
    return { fields: out };
}

module.exports = { LIFE_STAGES, TASTES, MAX_TASTES, OCCUPATION_MAX, CITY_MAX, STATE_MAX, LIMITS, validBirthDate, readAbout };
