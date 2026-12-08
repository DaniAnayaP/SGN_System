// ---------------------------------------------------------------------------
// «Recorrido por dentro» de cada pantalla (Daniel, 2026-12-02: «el chiste del recorrido es que siempre te explique todos los accesos que tenemos»; «sí, sigue con el recorrido por dentro»):
//   · Abre la pantalla DE VERDAD, la oscurece y resalta una cosa a la vez con «Qué es», «Ejemplo» y «Aceptar» (el motor es Recorrido.js, el mismo del recorrido de Inicio).
//   · Lo que explica sale de lo que esa persona tiene activo en la pantalla (ScreenExplain.collectLive: los MISMOS textos del Modo ayuda): primero los botones y acciones, luego campos, filtros, columnas y la barra de
//     herramientas de la tabla. Cada botón/campo/filtro tiene su paso (hasta 8 por grupo); si un grupo trae más, o es la barra o las columnas, va en un solo paso con la lista. «Saltar este grupo» se brinca el resto del grupo.
//   · Se encadena: al terminar una pantalla ofrece «Siguiente pantalla» (la lista la arma Dashboard.tourScreenList: todos los accesos, o los de un apartado, o una sola). El avance va en sessionStorage
//     (sgn_screen_tour): lo escribe Dashboard.startScreenTour y esta pantalla lo retoma en cuanto está lista; «Omitir», Esc o «Terminar aquí» lo borran. No guarda nada en el servidor.
//   · No es el recorrido de primer ingreso (ése es el de Inicio, users.tour_done_at): repetir este no cambia nada.
// Uso: Dashboard.maybeStartScreenTour() lo llama al terminar de arrancar cada pantalla (solo si hay un avance pendiente); RecorridoPantalla.resume() hace el resto.
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const KEY = 'sgn_screen_tour';
const FRESH_MS = 45000; // un avance pendiente que no se abrió en 45 s ya no vale (que no arranque solo si la persona llega a esa pantalla mucho después)
// primero lo propio de cada pantalla; lo de siempre (la barra de la tabla) al final
const ORDER = ['actions', 'fields', 'filters', 'columns', 'other', 'toolbar'];
const INDIVIDUAL = new Set(['actions', 'fields', 'filters', 'other']);
const MAX_INDIVIDUAL = 8;

// Parámetros «de una sola vez»: la pantalla los lee al abrir y los quita de su dirección (por ejemplo «＋ Agregar nuevo análisis» abre con ?nuevo=1 y la lista lo borra). No cuentan al decidir si esta es la pantalla del recorrido;
// si contaran, la dirección que ya limpió la pantalla nunca coincidiría con la del paso y el recorrido no arrancaría (Daniel, 2026-12-08: «al dar clic en Recorrer lo nuevo solo me arroja la pantalla»).
const ONE_SHOT = ['nuevo'];
const searchOf = (search) => { const p = new URLSearchParams(search); ONE_SHOT.forEach((k) => p.delete(k)); const s = p.toString(); return s ? `?${s}` : ''; };
const here = () => location.pathname.split('/').pop().toLowerCase() + searchOf(location.search).toLowerCase();
const pageOf = (href) => { try { const u = new URL(href, location.href); return u.pathname.split('/').pop().toLowerCase() + searchOf(u.search).toLowerCase(); } catch { return ''; } };
const readState = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; } };
const saveState = (st) => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sin almacenamiento */ } };
const clearState = () => { try { sessionStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } };

// Espera a que la pantalla termine de dibujarse (el DOM de lo principal se queda quieto) o hasta el tope de tiempo.
function whenQuiet(quiet = 900, cap = 8000) {
    return new Promise((resolve) => {
        const root = document.querySelector('main') || document.body;
        let timer = null; let finished = false;
        const finish = () => { if (finished) return; finished = true; mo.disconnect(); clearTimeout(timer); clearTimeout(hard); resolve(); };
        const mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(finish, quiet); });
        mo.observe(root, { childList: true, subtree: true });
        const hard = setTimeout(finish, cap);
        timer = setTimeout(finish, Math.max(quiet, 1200));
    });
}

// Los pasos de la pantalla: [{ kind: 'step', group, … }] solo con lo que se ve ahora mismo.
function stepsOf(info) {
    const out = [];
    for (const g of ORDER) {
        const items = info.groups[g] || [];
        if (!items.length) continue;
        const gname = t(`main.ppGroup_${g}`);
        const full = items.filter((i) => i.what && !i.generic);
        const names = items.filter((i) => !i.what || i.generic).map((i) => i.name);
        const chips = names.length ? { label: t('main.rpAlso'), items: names } : null;
        const accept = { label: t('main.tourAccept'), act: 'next' };
        if (INDIVIDUAL.has(g) && full.length && full.length <= MAX_INDIVIDUAL) {
            const real = full.filter((i) => i.el && window.Recorrido.shown(i.el));
            real.forEach((i, k) => out.push({
                kind: 'step', group: g, kicker: t('main.rpGroupCount', { group: gname, i: k + 1, n: real.length }), title: i.name, what: i.what, whatLabel: true, example: i.example,
                els: () => [i.el], pos: 'below', scroll: true, back: true, skip: true, chips: k === real.length - 1 ? chips : null, primary: accept,
            }));
            continue;
        }
        // un solo paso con la lista: la barra de la tabla (se resalta su caja entera), las columnas, o un grupo con demasiados elementos para uno por uno
        const hosts = g === 'toolbar' ? [...new Set(items.map((i) => i.el && i.el.closest('.data-table-zoom')).filter(Boolean))] : items.map((i) => i.el).filter(Boolean);
        const real = hosts.filter((el) => window.Recorrido.shown(el));
        if (!real.length) continue;
        out.push({
            kind: 'step', group: g, kicker: `${gname} · ${items.length}`, title: gname, what: t(`main.ppGroupHint_${g}`), whatLabel: false,
            list: full.map((i) => ({ name: i.name, what: i.what })), chips, els: () => real, pos: 'below', scroll: true, back: true, skip: true, primary: accept,
        });
    }
    return out;
}

function screensOf(st, info) {
    const item = st.queue[st.at];
    const next = st.queue[st.at + 1] || null;
    const chain = st.queue.length > 1;
    const steps = stepsOf(info);
    // el recorrido de los accesos nuevos lo dice en el encabezado («Acceso nuevo 1 de 2»); el normal dice «Pantalla 1 de 5»
    const lead = st.news ? (chain ? t('main.anScreenOf', { i: st.at + 1, n: st.queue.length }) : t('main.anScreenOne')) : (chain ? t('main.rpScreenOf', { i: st.at + 1, n: st.queue.length }) : '');
    const kicker = [lead, item.catLabel || ''].filter(Boolean).join(' · ');
    const welcome = {
        kind: 'welcome', kicker, title: item.label, what: info.description || t('main.rpNoDescription'), whatLabel: !!info.description,
        note: steps.length ? t('main.rpIntroCount', { n: steps.length }) : t('main.rpNothing'), skip: true,
        primary: { label: steps.length ? t('main.tourStart') : t('main.tourAccept'), act: 'next' },
    };
    const end = {
        kind: 'end', kicker, title: t('main.rpEndTitle', { name: item.label }),
        what: next ? t('main.rpEndText') : (chain ? t('main.rpEndLast', { n: st.queue.length }) : t('main.rpEndText')),
        primary: next ? { label: t('main.rpNext', { name: next.label }), act: 'next-screen' } : { label: t('main.rpDone'), act: 'finish' },
        links: next ? [{ label: t('main.rpEndHere'), act: 'finish' }] : [], back: false,
    };
    return [welcome, ...steps, end];
}

// Retoma el avance pendiente si le toca a ESTA pantalla (lo llama Dashboard.maybeStartScreenTour cuando ya cargaron los tres archivos)
async function resume() {
    const st = readState();
    if (!st || !st.pending || !Array.isArray(st.queue) || !st.queue[st.at]) return;
    if (Date.now() - (st.ts || 0) > FRESH_MS) { clearState(); return; }
    if (pageOf(st.queue[st.at].href) !== here()) return; // no es esta pantalla: el avance espera (o vence)
    st.pending = false; saveState(st); // recargar esta pantalla no lo vuelve a arrancar
    const item = st.queue[st.at];
    Dashboard.showToast(t('main.rpPreparing', { name: item.label }), 'info');
    await whenQuiet();
    const info = window.ScreenExplain.collectLive();
    const res = await window.Recorrido.run({ screens: screensOf(st, info), text: t });
    const next = st.queue[st.at + 1];
    if (res.act === 'next-screen' && next) {
        st.at += 1; st.pending = true; st.ts = Date.now(); saveState(st);
        location.href = next.href;
    } else {
        clearState();
        // el recorrido de lo nuevo se acabó (terminado, omitido o con Esc): esos accesos ya no son «nuevos» para esta persona
        if (st.news && typeof Dashboard.markAccessNewsSeen === 'function') await Dashboard.markAccessNewsSeen(st.scope);
        // terminado, omitido o con Esc: regresa a donde la persona empezó (Material de apoyo la deja en el mismo apartado/pantalla/paso, con un aviso). Una cadena de varias pantallas regresa hasta el final de todas.
        const back = typeof st.returnTo === 'string' && /^[\w.-]+\.html(\?[^#\s]*)?(#\S*)?$/.test(st.returnTo) ? st.returnTo : '';
        if (back) location.href = back;
    }
}

window.RecorridoPantalla = { resume, KEY, stepsOf };
})();
