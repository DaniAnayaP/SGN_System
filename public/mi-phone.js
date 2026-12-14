'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CELULAR CON LADA POR PAÍS (Daniel, 2026-12-14):
//  · Al empezar, la app adivina el país (zona horaria del aparato y, si no, la región de su idioma; NADA sale a internet) y lo deja escogido junto al número con su lada (+52…).
//  · El número se escribe SOLO con los dígitos que ese país usa (México 10, Chile 9, Costa Rica 8…): no deja escribir letras ni de más, quita el 0 inicial donde se usa, y si se pega
//    el número completo con la lada la quita sola. «Otro país» deja escribir el número completo con lada (de 8 a 15 dígitos, como siempre).
//  · Lo que se manda al servidor sigue siendo solo dígitos (8 a 15): México (el país de siempre) va igual que antes —los 10 dígitos— para no separar a nadie de su negocio;
//    los demás países van con su lada adelante (p. ej. España 34 + 9 dígitos).
// mi-phone.js no hace nada por su cuenta: mi-app.js lo arma (window.MiPhone(H)) y, si el archivo no cargó, el campo de celular es el de antes.
// ---------------------------------------------------------------------------
(function () {
    // len = largos válidos del número SIN lada; trunk = el 0 que se marca dentro del país y no va en el número internacional; mob = lo que el celular lleva tras la lada (Argentina: 9)
    const COUNTRIES = [
        { iso: 'MX', dial: '52', len: [10], es: 'México', en: 'Mexico', ex: '55 1234 5678', grp: [2, 4, 4] },
        { iso: 'US', dial: '1', len: [10], es: 'Estados Unidos', en: 'United States', ex: '212 555 0123', grp: [3, 3, 4] },
        { iso: 'CA', dial: '1', len: [10], es: 'Canadá', en: 'Canada', ex: '416 555 0123', grp: [3, 3, 4] },
        { iso: 'PR', dial: '1', len: [10], es: 'Puerto Rico', en: 'Puerto Rico', ex: '787 555 0123', grp: [3, 3, 4] },
        { iso: 'DO', dial: '1', len: [10], es: 'República Dominicana', en: 'Dominican Republic', ex: '809 555 0123', grp: [3, 3, 4] },
        { iso: 'GT', dial: '502', len: [8], es: 'Guatemala', en: 'Guatemala', ex: '5123 4567', grp: [4, 4] },
        { iso: 'SV', dial: '503', len: [8], es: 'El Salvador', en: 'El Salvador', ex: '7012 3456', grp: [4, 4] },
        { iso: 'HN', dial: '504', len: [8], es: 'Honduras', en: 'Honduras', ex: '9123 4567', grp: [4, 4] },
        { iso: 'NI', dial: '505', len: [8], es: 'Nicaragua', en: 'Nicaragua', ex: '8123 4567', grp: [4, 4] },
        { iso: 'CR', dial: '506', len: [8], es: 'Costa Rica', en: 'Costa Rica', ex: '8312 3456', grp: [4, 4] },
        { iso: 'PA', dial: '507', len: [8], es: 'Panamá', en: 'Panama', ex: '6123 4567', grp: [4, 4] },
        { iso: 'CO', dial: '57', len: [10], es: 'Colombia', en: 'Colombia', ex: '321 123 4567', grp: [3, 3, 4] },
        { iso: 'VE', dial: '58', len: [10], es: 'Venezuela', en: 'Venezuela', ex: '412 123 4567', grp: [3, 3, 4], trunk: '0' },
        { iso: 'EC', dial: '593', len: [9], es: 'Ecuador', en: 'Ecuador', ex: '99 123 4567', grp: [2, 3, 4], trunk: '0' },
        { iso: 'PE', dial: '51', len: [9], es: 'Perú', en: 'Peru', ex: '912 345 678', grp: [3, 3, 3] },
        { iso: 'BO', dial: '591', len: [8], es: 'Bolivia', en: 'Bolivia', ex: '7123 4567', grp: [4, 4] },
        { iso: 'CL', dial: '56', len: [9], es: 'Chile', en: 'Chile', ex: '9 1234 5678', grp: [1, 4, 4] },
        { iso: 'AR', dial: '54', len: [10], es: 'Argentina', en: 'Argentina', ex: '11 2345 6789', grp: [2, 4, 4], trunk: '0', mob: '9' },
        { iso: 'UY', dial: '598', len: [8], es: 'Uruguay', en: 'Uruguay', ex: '94 123 456', grp: [2, 3, 3], trunk: '0' },
        { iso: 'PY', dial: '595', len: [9], es: 'Paraguay', en: 'Paraguay', ex: '981 123 456', grp: [3, 3, 3], trunk: '0' },
        { iso: 'BR', dial: '55', len: [10, 11], es: 'Brasil', en: 'Brazil', ex: '11 91234 5678', grp: [2, 5, 4], trunk: '0' },
        { iso: 'ES', dial: '34', len: [9], es: 'España', en: 'Spain', ex: '612 345 678', grp: [3, 3, 3] },
        { iso: 'PT', dial: '351', len: [9], es: 'Portugal', en: 'Portugal', ex: '912 345 678', grp: [3, 3, 3] },
        { iso: 'FR', dial: '33', len: [9], es: 'Francia', en: 'France', ex: '6 12 34 56 78', grp: [1, 2, 2, 2, 2], trunk: '0' },
        { iso: 'GB', dial: '44', len: [10], es: 'Reino Unido', en: 'United Kingdom', ex: '7123 456789', grp: [4, 6], trunk: '0' },
        { iso: 'DE', dial: '49', len: [10, 11], es: 'Alemania', en: 'Germany', ex: '1512 3456789', grp: [4, 7], trunk: '0' },
        { iso: 'IT', dial: '39', len: [9, 10], es: 'Italia', en: 'Italy', ex: '312 345 6789', grp: [3, 3, 4] },
    ];
    const OTHER = 'XX';           // «Otro país»: se escribe el número completo, con su lada
    const OTHER_MIN = 8; const OTHER_MAX = 15;
    const DEFAULT_ISO = 'MX';

    // zona horaria → país (solo los países de la lista; lo demás cae a la región del idioma)
    const TZ = {};
    const addTz = (iso, names) => names.split(',').forEach((n) => { TZ[n.trim()] = iso; });
    addTz('MX', 'America/Mexico_City,America/Cancun,America/Merida,America/Monterrey,America/Chihuahua,America/Ciudad_Juarez,America/Hermosillo,America/Mazatlan,America/Tijuana,America/Bahia_Banderas,America/Matamoros,America/Ojinaga');
    addTz('US', 'America/New_York,America/Chicago,America/Denver,America/Los_Angeles,America/Phoenix,America/Anchorage,America/Detroit,America/Boise,America/Juneau,America/Adak,America/Nome,America/Sitka,America/Yakutat,America/Menominee,Pacific/Honolulu');
    addTz('CA', 'America/Toronto,America/Vancouver,America/Edmonton,America/Winnipeg,America/Halifax,America/St_Johns,America/Regina,America/Montreal,America/Moncton,America/Glace_Bay,America/Iqaluit,America/Whitehorse,America/Yellowknife,America/Cambridge_Bay,America/Rankin_Inlet,America/Resolute,America/Thunder_Bay,America/Nipigon,America/Dawson,America/Dawson_Creek,America/Fort_Nelson,America/Creston,America/Swift_Current,America/Goose_Bay,America/Atikokan,America/Blanc-Sablon,America/Inuvik,America/Pangnirtung,America/Rainy_River');
    addTz('GT', 'America/Guatemala'); addTz('SV', 'America/El_Salvador'); addTz('HN', 'America/Tegucigalpa'); addTz('NI', 'America/Managua'); addTz('CR', 'America/Costa_Rica'); addTz('PA', 'America/Panama');
    addTz('DO', 'America/Santo_Domingo'); addTz('PR', 'America/Puerto_Rico'); addTz('CO', 'America/Bogota'); addTz('VE', 'America/Caracas');
    addTz('EC', 'America/Guayaquil,Pacific/Galapagos'); addTz('PE', 'America/Lima'); addTz('BO', 'America/La_Paz'); addTz('CL', 'America/Santiago,America/Punta_Arenas,Pacific/Easter');
    addTz('AR', 'America/Buenos_Aires,America/Cordoba,America/Mendoza,America/Catamarca,America/Jujuy,America/Rosario'); addTz('UY', 'America/Montevideo'); addTz('PY', 'America/Asuncion');
    addTz('BR', 'America/Sao_Paulo,America/Bahia,America/Fortaleza,America/Recife,America/Belem,America/Manaus,America/Cuiaba,America/Campo_Grande,America/Rio_Branco,America/Noronha,America/Maceio,America/Araguaina,America/Santarem,America/Porto_Velho,America/Boa_Vista,America/Eirunepe');
    addTz('ES', 'Europe/Madrid,Atlantic/Canary,Africa/Ceuta'); addTz('PT', 'Europe/Lisbon,Atlantic/Azores,Atlantic/Madeira'); addTz('FR', 'Europe/Paris'); addTz('GB', 'Europe/London');
    addTz('DE', 'Europe/Berlin,Europe/Busingen'); addTz('IT', 'Europe/Rome');
    const TZ_PREFIX = [['America/Argentina/', 'AR'], ['America/Indiana/', 'US'], ['America/Kentucky/', 'US'], ['America/North_Dakota/', 'US'], ['US/', 'US'], ['Canada/', 'CA']];

    const byIso = (iso) => COUNTRIES.find((c) => c.iso === iso) || null;
    const digitsOf = (raw) => String(raw == null ? '' : raw).replace(/\D+/g, '');
    const maxOf = (c) => Math.max.apply(null, c.len);

    function tzCountry(tz) {
        if (!tz) return '';
        if (TZ[tz]) return TZ[tz];
        const hit = TZ_PREFIX.find((p) => tz.startsWith(p[0]));
        return hit ? hit[1] : '';
    }
    // El país que se escoge al inicio: primero DÓNDE está el aparato (su zona horaria; un iPhone en inglés dentro de México sigue siendo México), luego la región de su idioma
    // (es-MX, pt-BR…), y si no hay nada que lo diga, México. Una zona fuera de la lista y sin región conocida deja «Otro país» (no se le pone un país que no es).
    function detect(env) {
        const e = env || {};
        const fromTz = tzCountry(e.tz);
        if (fromTz && byIso(fromTz)) return fromTz;
        const langs = Array.isArray(e.langs) ? e.langs : [];
        for (const tag of langs) {
            const m = /^[a-z]{2,3}[-_]([a-z]{2})\b/i.exec(String(tag || ''));
            const region = m ? m[1].toUpperCase() : '';
            if (region && byIso(region)) return region;
        }
        return e.tz && e.tz !== 'UTC' && e.tz !== 'Etc/UTC' ? OTHER : DEFAULT_ISO;
    }
    // Lo que se va escribiendo: solo dígitos; sin el 0 de marcación interna; sin la lada si se pegó el número completo; y nunca de más
    function clean(iso, raw) {
        let d = digitsOf(raw);
        const c = byIso(iso);
        if (!c) return d.slice(0, OTHER_MAX);
        const max = maxOf(c);
        if (d.length > max && d.startsWith(c.dial)) d = d.slice(c.dial.length);
        if (c.iso === 'MX' && d.length === 11 && d[0] === '1') d = d.slice(1); // el viejo «521» de los celulares
        if (c.mob && d.length > max && d.startsWith(c.mob)) d = d.slice(c.mob.length);
        if (c.trunk && d.length > 1 && d.startsWith(c.trunk)) d = d.slice(c.trunk.length);
        return d.slice(0, max);
    }
    const validNational = (iso, national) => {
        const c = byIso(iso);
        if (!c) return national.length >= OTHER_MIN && national.length <= OTHER_MAX;
        return c.len.includes(national.length);
    };
    // Lo que va al servidor: México igual que siempre (solo sus 10 dígitos); los demás, lada + número
    const compose = (iso, national) => {
        const c = byIso(iso);
        if (!c || c.iso === 'MX') return national;
        return `${c.dial}${c.mob || ''}${national}`;
    };
    const group = (d, grp) => { const out = []; let i = 0; for (const n of grp) { if (i >= d.length) break; out.push(d.slice(i, i + n)); i += n; } if (i < d.length) out.push(d.slice(i)); return out.join(' '); };
    // Cómo se enseña un celular ya guardado: 10 dígitos = «55 1234 5678» (como lo ve el negocio); con lada conocida = «+34 612 345 678»; lo demás, tal cual
    function show(stored) {
        const d = digitsOf(stored);
        if (/^\d{10}$/.test(d)) return group(d, [2, 4, 4]);
        const hit = COUNTRIES.find((c) => { const pre = c.dial + (c.mob || ''); return d.startsWith(pre) && c.len.includes(d.length - pre.length); });
        if (!hit) return d;
        const pre = hit.dial + (hit.mob || '');
        return `+${hit.dial} ${group(d.slice(pre.length), hit.grp)}`;
    }
    const lenText = (c, orWord) => (c.len.length === 1 ? String(c.len[0]) : `${c.len[0]} ${orWord} ${c.len[1]}`);

    const TEXTS = {
        es: {
            phCountry: 'País y lada del celular', phOther: 'Otro país', phOtherPh: 'Número completo con lada',
            phHint: '{country}: {len} dígitos, sin el +{dial}. Ejemplo: {ex}.', phHintOther: 'Escribe el número completo con la lada de tu país, solo números (de 8 a 15 dígitos).', phOr: 'u',
            e_PHONE_LEN: 'El celular de {country} lleva {len} dígitos (sin el +{dial}). Revisa tu número.',
        },
        en: {
            phCountry: 'Country and dial code of the mobile', phOther: 'Other country', phOtherPh: 'Full number with country code',
            phHint: '{country}: {len} digits, without the +{dial}. Example: {ex}.', phHintOther: 'Enter the full number with your country dial code, digits only (8 to 15 digits).', phOr: 'or',
            e_PHONE_LEN: 'A {country} mobile number has {len} digits (without the +{dial}). Check your number.',
        },
    };

    const core = { COUNTRIES, OTHER, DEFAULT_ISO, byIso, tzCountry, detect, clean, validNational, compose, show, group };

    window.MiPhone = function MiPhone(H) {
        const { T, esc, store, addTexts } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);
        const drafts = {};                                  // alcance (auth, forgot) → función que da su borrador { country, national }
        const lang = () => (typeof H.lang === 'function' ? H.lang() : 'es');
        const nameOf = (c) => c[lang()] || c.es;
        const envNow = () => {
            let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sin Intl: se usa el idioma */ }
            const langs = (navigator.languages && navigator.languages.length) ? Array.from(navigator.languages) : [navigator.language || ''];
            return { tz, langs };
        };
        const initial = () => { const saved = store.get('phoneCountry', ''); if (saved === OTHER || byIso(saved)) return saved; return detect(envNow()); };
        const register = (scope, getter) => { drafts[scope] = getter; };
        const draftOf = (scope) => { const g = drafts[scope]; const d = g ? g() : null; if (d && !d.country) d.country = initial(); return d; };
        const showText = (iso) => { const c = byIso(iso); return c ? `+${c.dial}` : '+'; };
        const hintText = (iso) => { const c = byIso(iso); return c ? T('phHint', { country: nameOf(c), len: lenText(c, T('phOr')), dial: c.dial, ex: c.ex }) : T('phHintOther'); };
        const holder = (iso) => { const c = byIso(iso); return c ? c.ex : T('phOtherPh'); };
        function options(iso) {
            const col = new Intl.Collator(lang());
            const list = COUNTRIES.slice().sort((a, b) => col.compare(nameOf(a), nameOf(b)));
            return list.map((c) => `<option value="${c.iso}"${c.iso === iso ? ' selected' : ''}>${esc(nameOf(c))} (+${c.dial})</option>`).join('') + `<option value="${OTHER}"${iso === OTHER ? ' selected' : ''}>${esc(T('phOther'))}</option>`;
        }
        // El campo completo (etiqueta, lada, número y ayuda). El borrador guarda lo escrito: un repintado (cambiar de idioma, de «Crear cuenta» a «Entrar») no lo borra.
        function field(o) {
            const d = draftOf(o.scope); const iso = d.country; const value = clean(iso, d.national);
            return `<div class="mi-field"><label for="${o.id}">${esc(o.label)}</label>
                <div class="mi-phone"><div class="mi-cc"><span class="mi-cc-show" data-ph-show="${o.scope}" aria-hidden="true"><b>${esc(showText(iso))}</b><i>▾</i></span><select class="mi-cc-sel" data-ph-country data-ph-scope="${o.scope}" aria-label="${esc(T('phCountry'))}">${options(iso)}</select></div>
                <input id="${o.id}" ${o.name ? `name="${o.name}"` : ''} type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="${esc(holder(iso))}" value="${esc(value)}" data-ph-input data-ph-scope="${o.scope}" required></div>
                <span class="mi-muted" data-ph-hint="${o.scope}">${esc(hintText(iso))}</span></div>`;
        }
        // Cambia el país: se ajusta lo de la pantalla sin repintarla (así no se pierde lo escrito)
        function sync(scope) {
            const d = draftOf(scope); if (!d) return;
            const inp = document.querySelector(`[data-ph-input][data-ph-scope="${scope}"]`); if (inp) { inp.value = d.national; inp.placeholder = holder(d.country); }
            const sh = document.querySelector(`[data-ph-show="${scope}"] b`); if (sh) sh.textContent = showText(d.country);
            const hi = document.querySelector(`[data-ph-hint="${scope}"]`); if (hi) hi.textContent = hintText(d.country);
        }
        function input(event) {
            const t = event.target; if (!t || !t.matches || !t.matches('[data-ph-input]')) return false;
            const d = draftOf(t.dataset.phScope); if (!d) return false;
            const cleaned = clean(d.country, t.value); if (cleaned !== t.value) t.value = cleaned;
            d.national = cleaned; return true;
        }
        function change(event) {
            const t = event.target; if (!t || !t.matches || !t.matches('[data-ph-country]')) return false;
            const scope = t.dataset.phScope; const d = draftOf(scope); if (!d) return false;
            d.country = (t.value === OTHER || byIso(t.value)) ? t.value : DEFAULT_ISO;
            store.set('phoneCountry', d.country);
            d.national = clean(d.country, d.national);
            sync(scope); return true;
        }
        // Lo que se manda: { ok, phone } o { ok:false, message }. Se lee de lo que hay escrito (raw) por si el aparato lo llenó solo sin avisar.
        function resolve(scope, raw) {
            const d = draftOf(scope); const iso = d.country; const national = clean(iso, raw == null ? d.national : raw);
            d.national = national;
            if (!validNational(iso, national)) {
                const c = byIso(iso);
                return { ok: false, message: c ? T('e_PHONE_LEN', { country: nameOf(c), len: lenText(c, T('phOr')), dial: c.dial }) : T('e_PHONE') };
            }
            return { ok: true, phone: compose(iso, national), country: iso };
        }
        return { field, input, change, resolve, register, initial, sync, show, draftOf };
    };
    window.MiPhone.core = core;
})();
