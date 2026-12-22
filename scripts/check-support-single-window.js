// Revisa la regla «UNA sola pantalla alterna a la vez, solo en Soporte» y el «Cargando…» inmediato de la solicitud de soporte.
//
//   node scripts/check-support-single-window.js
//
// Daniel (2026-12-01): «se pasmó la pantalla, abrí otra y se sobrepuso la pantalla alterna». La regla vive en Dashboard.js (registerAltWindow / openAltWindow):
// cada ventana o panel de Soporte se anota ahí y, al abrirse una, se cierra la que estuviera abierta (si no se puede cerrar porque está enviando, la nueva NO se abre).
// Este revisor hace dos cosas y sale con código 1 si algo falla:
//   1) PRUEBA el administrador (el bloque <alt-windows> de Dashboard.js) con ventanas de mentira.
//   2) REVISA que cada ventana de Soporte siga anotada y pida su lugar antes de mostrarse, y que la solicitud muestre «Cargando…» ANTES de esperar al servidor.
// Si agregas una ventana nueva en un archivo de Soporte (Soporte*, Support*, OpTISoporte*), anótala con Dashboard.registerAltWindow y pide su lugar con Dashboard.openAltWindow.
// (Las pantallas Admin-Soporte* de SaaS tienen UNA ventana cada una y ahí no sale la solicitud de soporte ni «¿Qué pasó?»: no se anotan.)
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PUBLIC = path.join(__dirname, '..', 'public');
const read = (name) => fs.readFileSync(path.join(PUBLIC, name), 'utf8');
const failures = [];
const fail = (msg) => failures.push(msg);
const check = (cond, msg) => { if (!cond) fail(msg); };
const count = (text, re) => (text.match(re) || []).length;

// ---- 1) el administrador, con ventanas de mentira ------------------------------------------------------------------------------------------------------------
const dashboard = read('Dashboard.js').replace(/\r\n/g, '\n'); // Dashboard.js lleva fines de línea de Windows
const block = /\/\/ <alt-windows>([\s\S]*?)\/\/ <\/alt-windows>/.exec(dashboard);
check(!!block, 'Dashboard.js: falta el bloque // <alt-windows> … // </alt-windows> (el administrador de pantallas alternas)');
if (block) {
    const toasts = [];
    const sandbox = { showToast: (message, type) => toasts.push({ message, type }), t: (key) => key };
    vm.createContext(sandbox);
    vm.runInContext(`${block[1]}\nthis.registerAltWindow = registerAltWindow; this.openAltWindow = openAltWindow;`, sandbox);
    const { registerAltWindow, openAltWindow } = sandbox;
    // una ventana de mentira: se abre con win.show() y se cierra sola cuando se lo piden
    const makeWin = (name, { busy = false, throws = false } = {}) => {
        const win = { name, open: false, closes: 0, busy, throws, show() { if (!openAltWindow(name)) return false; this.open = true; return true; } };
        registerAltWindow(name, { isOpen: () => { if (win.throws) throw new Error('isOpen roto'); return win.open; }, close: () => { win.closes += 1; if (win.busy) return false; win.open = false; return true; } });
        return win;
    };
    const a = makeWin('a');
    const b = makeWin('b');
    const c = makeWin('c');
    check(a.show() && a.open && !b.open && !c.open, 'administrador: con todo cerrado, abrir A la abre');
    check(a.closes === 0, 'administrador: abrir A no debe cerrarse a sí misma');
    check(b.show() && b.open && !a.open && a.closes === 1, 'administrador: abrir B cierra A (una sola a la vez)');
    check(b.show() && b.open && b.closes === 0, 'administrador: pedir otra vez la que ya está abierta no la cierra');
    check(c.show() && c.open && !b.open && !a.open && a.closes === 1, 'administrador: abrir C cierra B y NO vuelve a cerrar la A que ya estaba cerrada');
    // la que está enviando no se deja cerrar: la nueva no se abre y se avisa
    c.busy = true;
    toasts.length = 0;
    check(a.show() === false && !a.open && c.open, 'administrador: si la abierta está enviando, la nueva NO se abre y la otra sigue abierta');
    check(toasts.length === 1 && toasts[0].message === 'main.altWinBusy' && toasts[0].type === 'info', 'administrador: si no se pudo cerrar, avisa con main.altWinBusy (tipo info)');
    c.busy = false;
    check(a.show() && a.open && !c.open, 'administrador: cuando ya terminó de enviar, la nueva sí se abre');
    // una ventana rota no tumba a las demás
    const d = makeWin('d', { throws: true });
    check(b.show() && b.open, 'administrador: una ventana cuyo isOpen falla no impide abrir otra');
    d.throws = false; d.open = true;
    check(a.show() && !d.open, 'administrador: la ventana arreglada vuelve a cerrarse sola');
    // volver a anotar el mismo nombre reemplaza (no se duplica)
    const again = makeWin('a');
    check(again.show() && again.open, 'administrador: anotar de nuevo el mismo nombre no rompe nada');
}

// ---- 2) cada ventana de Soporte sigue anotada ---------------------------------------------------------------------------------------------------------------------
const form = read('SupportRequestForm.js');
check(count(form, /setShown\(true\)/g) === 1, 'SupportRequestForm.js: setShown(true) solo puede estar UNA vez (dentro de showDrawer); lo demás debe llamar showDrawer()');
const showDrawer = /function showDrawer\(\) \{([\s\S]*?)\n\}/.exec(form);
check(!!showDrawer && /openAltWindow\('support-form'\)/.test(showDrawer[1]) && showDrawer[1].indexOf('openAltWindow') < showDrawer[1].indexOf('setShown(true)'), 'SupportRequestForm.js: showDrawer() debe pedir su lugar (Dashboard.openAltWindow) ANTES de mostrar el panel');
check(/registerAltWindow\('support-form'/.test(form), 'SupportRequestForm.js: el panel de la solicitud debe anotarse con Dashboard.registerAltWindow(\'support-form\', …)');
// «Cargando…» al instante: el panel sale con su «Cargando…» ANTES de esperar al servidor
const openForm = /async function openForm\(prefill, options\) \{([\s\S]*?)\n\}/.exec(form);
if (!openForm) fail('SupportRequestForm.js: no se encontró openForm()');
else {
    const body = openForm[1];
    const iLoading = body.indexOf('renderLoading()');
    const iShow = body.indexOf('showDrawer()');
    const iWait = body.indexOf('await loadFormOptions()');
    check(iLoading !== -1 && iShow !== -1 && iWait !== -1 && iLoading < iShow && iShow < iWait, 'SupportRequestForm.js: openForm() debe dibujar «Cargando…» (renderLoading) y mostrar el panel ANTES de `await loadFormOptions()`');
}
check(/main\.spLoading/.test(form), 'SupportRequestForm.js: ya no usa el texto main.spLoading («Cargando…»)');
check(/function requestClose\(\) \{\s*if \(!form\) return true;\s*if \(form\.sending \|\| form\.rec\) return false;/.test(form), 'SupportRequestForm.js: requestClose() debe regresar false cuando está enviando o grabando (así la otra ventana no se abre encima)');

check(/registerAltWindow\('support-explain'/.test(dashboard), 'Dashboard.js: el «¿Qué pasó?» de un aviso debe anotarse (support-explain)');
const explain = /function openSupportExplain\(article, message\) \{([\s\S]*?)\n\}\n/.exec(dashboard);
check(!!explain && explain[1].indexOf("openAltWindow('support-explain')") !== -1 && explain[1].indexOf("openAltWindow('support-explain')") < explain[1].indexOf('overlay.hidden = false'), 'Dashboard.js: openSupportExplain() debe pedir su lugar ANTES de mostrarse');
check(/\bregisterAltWindow,\s*openAltWindow,/.test(dashboard), 'Dashboard.js: Dashboard.registerAltWindow y Dashboard.openAltWindow deben seguir exportadas');
const loadScripts = /function loadSupportScripts\(\) \{([\s\S]*?)\n\}\n/.exec(dashboard);
check(!!loadScripts && /main\.spLoading/.test(loadScripts[1]) && /clearTimeout\(slow\)/.test(loadScripts[1]) && /supportScriptsPromise/.test(loadScripts[1]), 'Dashboard.js: loadSupportScripts() debe decir «Cargando…» si los programas de la solicitud tardan en bajar (y bajarlos una sola vez)');
check(/async function openSupportRequest\([^)]*\) \{\s*try \{\s*await loadSupportScripts\(\);/.test(dashboard), 'Dashboard.js: openSupportRequest() debe esperar loadSupportScripts() antes de abrir la solicitud');

const caso = read('OpTISoporteCaso.js');
check(/openAltWindow\('case-move'\)/.test(caso) && /registerAltWindow\('case-move'/.test(caso), 'OpTISoporteCaso.js: «Subir de nivel / Devolver» debe anotarse (case-move) y pedir su lugar');
check(/openAltWindow\('case-resolve'\)/.test(caso) && /registerAltWindow\('case-resolve'/.test(caso), 'OpTISoporteCaso.js: «Marcar como resuelto» debe anotarse (case-resolve) y pedir su lugar');

// ---- 3) red de seguridad: una ventana nueva en un archivo de Soporte tiene que anotarse ---------------------------------------------------------------------------
const supportFiles = fs.readdirSync(PUBLIC).filter((f) => /^(Soporte|Support|OpTISoporte|AppSoporte)[A-Za-z]*\.js$/.test(f));
for (const file of supportFiles) {
    const text = read(file);
    const windows = count(text, /className\s*=\s*'(?:modal-overlay|sp-drawer)[^']*'/g);
    const registered = count(text, /registerAltWindow\(/g);
    // Dashboard.js (el «¿Qué pasó?») se revisa arriba; SupportRequestForm.js anota su panel una vez
    check(registered >= windows, `${file}: crea ${windows} ventana(s) alterna(s) (modal-overlay / sp-drawer) pero solo ${registered} se anota(n) con registerAltWindow`);
}
check(supportFiles.includes('SupportRequestForm.js') && supportFiles.includes('OpTISoporteCaso.js'), 'el revisor no encontró SupportRequestForm.js u OpTISoporteCaso.js (¿cambió el nombre?)');

// ---- 3b) los avisos tienen que verse POR ENCIMA del panel lateral (si no, «Falta escribir…» o «espera, está enviando» salen escondidos y la pantalla parece pasmada) ----------------------
const css = read('Admin.css');
const drawerZ = /\.sp-drawer\{[^}]*z-index:\s*(\d+)/.exec(css);
const toastZ = /body\.sp-drawer-open \.toast-container[^{]*\{\s*z-index:\s*(\d+)/.exec(css);
check(!!drawerZ && !!toastZ && Number(toastZ[1]) > Number(drawerZ[1]), 'Admin.css: falta `body.sp-drawer-open .toast-container { z-index: … }` MAYOR que el z-index de .sp-drawer (los avisos quedarían detrás del panel de la solicitud)');

// ---- 4) los textos existen en español e inglés ----------------------------------------------------------------------------------------------------------------------------
for (const lang of ['es', 'en']) {
    const main = JSON.parse(read(path.join('i18n', `${lang}.json`))).main || {};
    for (const key of ['altWinBusy', 'spLoading']) check(typeof main[key] === 'string' && main[key].length > 0, `i18n/${lang}.json: falta main.${key}`);
}

if (failures.length) {
    console.error(`Soporte, una sola pantalla alterna: ${failures.length} problema(s)\n - ${failures.join('\n - ')}`);
    process.exit(1);
}
console.log('Soporte, una sola pantalla alterna: todo en orden');
