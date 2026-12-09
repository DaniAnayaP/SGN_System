// ---------------------------------------------------------------------------
// La ventana de la grabadora de pantalla (Daniel, 2026-12-01: «al grabar la pantalla me debe dejar poder navegar en el sistema, y seguir grabando»). Esta ventana NUNCA navega, por eso la grabación sigue aunque la persona cambie
// de pantalla en el sistema. Pasos: 1) «Elegir qué grabar» (el navegador pide un clic de quien está aquí), 2) graba (hasta 2 minutos) mientras la persona vuelve al sistema, 3) se detiene aquí o desde la barra «Grabando» del
// sistema (Dashboard.js), 4) el video queda guardado (IndexedDB) y la pantalla donde se pidió el soporte lo recoge y lo adjunta. Cómo hablan las dos partes: ver SupportRecorder.js.
// ---------------------------------------------------------------------------
(function () {
const SR = window.SupportRecorder;
const TEXT = {
    es: {
        title: 'Grabadora de pantalla',
        intro: 'Elige qué quieres grabar (lo ideal: la pestaña del sistema). Después regresa al sistema: puedes navegar con libertad y la grabación sigue.',
        choose: 'Elegir qué grabar', cancel: 'Cancelar', stop: 'Detener y adjuntar', recording: 'Grabando',
        recText: 'Regresa al sistema y repite lo que te pasó. Cuando termines, detén la grabación aquí o con la barra «Grabando» del sistema.',
        hint: 'Dura hasta 2 minutos y no lleva audio. Si cierras esta ventana, la grabación se pierde.',
        done: 'Listo: la grabación se adjuntará a tu solicitud. Puedes cerrar esta ventana.', denied: 'No se eligió nada para grabar. Inténtalo de nuevo.',
        unsupported: 'Este navegador no puede grabar la pantalla.', leave: 'Si cierras esta ventana se pierde la grabación.',
    },
    en: {
        title: 'Screen recorder',
        intro: 'Choose what you want to record (best: the system’s tab). Then go back to the system: you can navigate freely and the recording keeps going.',
        choose: 'Choose what to record', cancel: 'Cancel', stop: 'Stop and attach', recording: 'Recording',
        recText: 'Go back to the system and repeat what happened. When you finish, stop the recording here or with the “Recording” bar in the system.',
        hint: 'It lasts up to 2 minutes and has no audio. If you close this window, the recording is lost.',
        done: 'Done: the recording will be attached to your request. You can close this window.', denied: 'Nothing was chosen to record. Try again.',
        unsupported: 'This browser cannot record the screen.', leave: 'If you close this window the recording is lost.',
    },
};
const lang = (() => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'es'; } catch (err) { return 'es'; } })();
const L = TEXT[lang];
const $ = (id) => document.getElementById(id);
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
let ctl = null;
let recording = false;
let cancelled = false;
let beat = null;

document.documentElement.lang = lang;
document.title = L.title;
$('rw-title').textContent = L.title;
$('rw-text').textContent = L.intro;
$('rw-choose').textContent = L.choose;
$('rw-stop').textContent = L.stop;
$('rw-cancel').textContent = L.cancel;
$('rw-hint').textContent = L.hint;

function show(mode) {
    $('rw-choose').hidden = mode !== 'choose';
    $('rw-stop').hidden = mode !== 'recording';
    $('rw-cancel').hidden = mode === 'done';
    $('rw-clock').hidden = mode !== 'recording';
    if (mode === 'recording') $('rw-text').textContent = L.recText;
    else if (mode === 'done') $('rw-text').textContent = L.done;
    else $('rw-text').textContent = L.intro;
}
// el latido: mientras esta ventana viva, el sistema sabe que hay una grabación (o que se está eligiendo qué grabar)
function startBeat(state) {
    clearInterval(beat);
    SR.writeState(state);
    beat = setInterval(() => { if (!recording) SR.writeState('choosing'); }, 1000);
}
// al empezar a grabar la ventana se encoge: el espacio del selector ya no hace falta y no debe estorbar (si el navegador no deja cambiarle el tamaño, se queda como está)
function shrink() { try { window.resizeTo(400 + (window.outerWidth - window.innerWidth), 270 + (window.outerHeight - window.innerHeight)); } catch (err) { /* sin cambio */ } }
function startWith(stream) {
    cancelled = false;
    recording = true;
    clearInterval(beat);
    SR.writeState('recording', { seconds: 0 });
    show('recording');
    shrink();
    ctl =SR.recordStream(stream, { onTick: (seconds) => { $('rw-time').textContent = clock(seconds); SR.writeState('recording', { seconds }); } });
    ctl.done.then(async ({ blob, seconds }) => {
        recording = false;
        if (cancelled || !blob.size) { SR.writeState('cancelled'); setTimeout(() => window.close(), 150); return; }
        try { await SR.savePending({ blob, seconds, at: Date.now() }); } catch (err) { console.error('Grabadora: no se pudo guardar el video', err); }
        SR.writeState('ready', { seconds });
        show('done');
        setTimeout(() => window.close(), 1500);
    });
}
async function choose() {
    if (!SR.canRecord()) { $('rw-text').textContent = L.unsupported; return; }
    try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10 }, audio: false });
        startWith(stream);
    } catch (err) {
        $('rw-text').textContent = L.denied;
    }
}
function stop() { if (ctl && recording) ctl.stop(); }
function cancel() {
    clearInterval(beat); // sin latido: «eligiendo» ya no se vuelve a escribir encima de «cancelada»
    if (ctl && recording) { cancelled = true; ctl.stop(); }
    SR.writeState('cancelled');
    setTimeout(() => window.close(), 150);
}
$('rw-choose').addEventListener('click', choose);
$('rw-stop').addEventListener('click', stop);
$('rw-cancel').addEventListener('click', cancel);
// las órdenes de la barra «Grabando» del sistema
SR.onCommand((cmd) => { if (cmd === 'stop') stop(); else if (cmd === 'cancel') cancel(); });
window.addEventListener('beforeunload', (event) => { if (recording) { event.preventDefault(); event.returnValue = L.leave; } });
window.addEventListener('pagehide', () => { clearInterval(beat); const state = SR.readState(); if (state && (state.state === 'choosing' || state.state === 'recording')) SR.writeState('cancelled'); });
window.SupportRecorderWindow = { startWith }; // lo usan las pruebas con un video de mentira
show('choose');
startBeat('choosing');
})();
