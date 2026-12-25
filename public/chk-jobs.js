// «MIS TRABAJOS» (Daniel, 2026-12-23): varios clientes en un mismo día. Es una de las maneras de usar el Checador en Umbral (App 2, /mi). Este archivo NO hace nada al cargarse: solo define window.ChkJobs;
// mi-chk.js lo arma (ChkJobs.make(H)) y le da los clics, los envíos y la barra de abajo. Sin él, el Checador sigue como siempre.
//   · HOY: «¿Con quién llegaste?» → «Llegué» → (Pausa / Seguir) → «Terminé aquí» (cómo quedó + nota) y el reporte para el cliente con un enlace.
//   · CLIENTES: sus clientes y cómo se presenta con ellos.
//   · Las visitas de otros días y su análisis se ven en «Mis checadas» y «Análisis» (chk-home.js, los cuatro registros juntos). Desde «Mis checadas» se llega aquí con UNA visita abierta para mandarla o borrarla (focusVisit).
//   Sin señal, las marcas se guardan en el celular (en orden) y se mandan solas. Todo lo que viene del servidor pasa por esc().
(function () {
'use strict';
const TEXTS = {
    es: {
        jb_q_h: '¿Con quién llegaste?', jb_q_p: 'Elige al cliente y toca «Llegué». Se guarda la hora.', jb_new: '＋ Cliente nuevo', jb_all: 'Ver todos ({n})', jb_less: 'Ver menos', m_chk_w_all: 'Muestra todos tus clientes para elegir con quién llegaste.', m_chk_w_all_e: 'Tienes 9 y buscas uno de hace un mes.', jb_name: 'Nombre del cliente', jb_name_ph: 'Por ejemplo, Sra. Robles', jb_contact: 'Teléfono o dato (opcional)',
        jb_arrive: 'Llegué', jb_pick: 'Elige un cliente o escribe su nombre.', jb_at: 'Estás con', jb_since: 'desde las {t}', jb_working: 'En el lugar', jb_paused: 'En pausa', jb_pause: 'Pausa', jb_resume: 'Seguir', jb_finish: 'Terminé aquí',
        jb_tell: 'Avisar al cliente', jb_tell_p: '«Avisar al cliente» le manda un enlace: ve si sigues ahí o ya te fuiste.', jb_fin_h: '¿Cómo quedó con {name}?', jb_res_done: 'Terminado', jb_res_return: 'Falta, regreso otro día', jb_res_failed: 'No se pudo',
        jb_note: 'Nota para el cliente (opcional)', jb_fin_send: 'Terminar y mandar reporte', jb_fin_keep: 'Terminar sin mandar', jb_cancel: 'Cancelar', jb_choose: 'Elige cómo quedó.', jb_nobill: 'Es un reporte de tu visita: no es factura ni cobro.',
        jb_stale_h: 'Dejaste abierta la visita con {name}', jb_stale_p: 'Llegaste el {d} a las {t}. ¿A qué hora te fuiste?', jb_stale_time: 'Hora de salida', jb_res_q: '¿Cómo quedó?', jb_stale_do: 'Guardar salida', jb_stale_bad: 'Escribe la hora en que te fuiste.',
        jb_today: 'Hoy', jb_today_sum: '{v} · {t}', jb_v_1: '1 visita', jb_v_n: '{n} visitas', jb_none_today: 'Todavía no registras visitas hoy.', jb_open_now: 'en curso', jb_nextday: 'día siguiente',
        jb_send: 'Mandar reporte', jb_site: 'Ver sitio', jb_site_in: 'Sitio de llegada', jb_site_out: 'Sitio de salida', jb_del: 'Borrar', jb_del_ask: '¿Borrar esta visita? Su enlace deja de servir.', jb_yes: 'Sí, borrar', jb_link_off: 'Apagar enlace', jb_link_on: 'Prender enlace', jb_link_is_off: 'Enlace apagado',
        jb_share_title: 'Reporte de visita', jb_share_open: 'Hola. Aquí puedes ver si sigo en tu domicilio y a qué hora llegué:', jb_share_done: 'Hola. Aquí está el reporte de mi visita (llegada, salida y cómo quedó):', jb_copied: 'Enlace copiado. Pégalo en tu mensaje.',
        jb_queue_1: 'Sin señal: 1 marca guardada en tu celular. Se manda sola.', jb_queue_n: 'Sin señal: {n} marcas guardadas en tu celular. Se mandan solas.', jb_loading: 'Cargando…', jb_retry: 'Reintentar', jb_nocon: 'Sin señal. Puedes marcar y se guarda en tu celular.',
        jb_site_h: 'Guardar el sitio de tus visitas', jb_site_off: 'Guardar el sitio de cada visita', jb_site_text: 'Si lo activas, tu celular dice dónde estás en dos momentos: cuando marcas que llegas y que terminas. Así ves cada visita en el mapa.', jb_site_never: 'Tu cliente NUNCA ve el sitio. No se te sigue entre una marca y otra. Solo tú lo ves.', jb_site_yes: 'Activar', jb_site_on: 'Se guarda el sitio de cada visita.', jb_site_stop: 'Dejar de guardar',
        jb_back: 'Volver a Mis checadas', jb_one_h: 'La visita de {d}', jb_deleted: 'Visita borrada.',
        jb_clients_h: 'Tus clientes', jb_clients_none: 'Tus clientes aparecen aquí al marcar la primera visita.', jb_last: 'última visita {d}', jb_remove: 'Quitar', jb_remove_ask: '¿Quitar a «{name}» de tu lista? Sus visitas se conservan.', jb_remove_yes: 'Sí, quitar',
        jb_me_p: 'Este nombre sale en el enlace.', jb_me_name: 'Tu nombre para el cliente', jb_me_ph: 'Por ejemplo, Juan · Electricista', jb_me_save: 'Guardar', jb_saved: 'Guardado.',
        jb_h: 'h', jb_min: 'min',
        jb_fix: 'Corregir', jb_forgot: '＋ Agregar una visita que olvidé', jb_fix_h: 'Corregir la visita', jb_add_h: 'Visita que olvidaste', jb_client: 'Cliente', jb_new_opt: 'Cliente nuevo…', jb_day: 'Día', jb_in_time: 'Llegué a las', jb_out_time: 'Salí a las', jb_pause_min: 'Pausa (minutos, opcional)',
        jb_hand: 'Las horas que escribas aquí quedan señaladas: tu cliente lo lee en su enlace.', jb_save_fix: 'Guardar cambios', jb_save_add: 'Guardar visita', jb_by_hand: 'Hora puesta a mano', jb_need_times: 'Escribe las dos horas.', jb_need_net: 'Para esto se necesita señal. Inténtalo en un momento.',
        m_chk_w_fix: 'Cambia la hora, la pausa, cómo quedó o la nota de una visita ya terminada.', m_chk_w_fix_e: 'Marcaste la salida tarde: pones la hora correcta.', m_chk_w_add: 'Agrega una visita que no marcaste (hasta 60 días atrás).', m_chk_w_add_e: 'Ayer fuiste con un cliente y se te olvidó tocar «Llegué».',
        m_chk_w_fix_save: 'Guarda los cambios de esa visita.', m_chk_w_fix_save_e: 'Cambias la salida a las 5:00 p.m. y tocas «Guardar cambios».', m_chk_w_add_save: 'Guarda la visita que olvidaste.', m_chk_w_add_save_e: 'Llenas las horas y tocas «Guardar visita».',
        m_chk_w_pick: 'Elige al cliente con el que llegaste.', m_chk_w_pick_e: 'Tocas «Sra. Robles» y luego «Llegué».', m_chk_w_new: 'Abre el campo para escribir un cliente que todavía no tienes.', m_chk_w_new_e: 'Es la primera vez que vas: escribes su nombre.',
        m_chk_w_arrive: 'Guarda la hora en que llegaste con ese cliente.', m_chk_w_arrive_e: 'Tocas «Llegué» al bajar de tu camioneta.', m_chk_w_pause: 'Detiene el tiempo un rato.', m_chk_w_pause_e: 'Sales a comprar una pieza.', m_chk_w_resume: 'Vuelve a contar el tiempo.', m_chk_w_resume_e: 'Regresaste con la pieza.',
        m_chk_w_finish: 'Cierra la visita: dices cómo quedó y, si quieres, mandas el reporte.', m_chk_w_finish_e: 'Terminaste de instalar el contacto.', m_chk_w_tell: 'Comparte un enlace para que el cliente vea si sigues ahí.', m_chk_w_tell_e: 'Le avisas a la señora que ya llegaste.',
        m_chk_w_fin_send: 'Termina la visita y abre tus apps para mandarle el enlace al cliente.', m_chk_w_fin_send_e: 'Lo mandas por WhatsApp.', m_chk_w_fin_keep: 'Termina la visita sin mandar nada.', m_chk_w_fin_keep_e: 'El cliente estaba contigo: no hace falta.',
        m_chk_w_stale: 'Guarda la hora en que te fuiste cuando se te olvidó marcarla.', m_chk_w_stale_e: 'Saliste ayer a las 6:00 p.m. y no lo marcaste.', m_chk_w_send: 'Comparte el enlace con el reporte de esa visita.', m_chk_w_send_e: 'El cliente te lo pide al día siguiente.',
        m_chk_w_link: 'Apaga o prende el enlace de esa visita. Apagado, ya nadie la ve.', m_chk_w_link_e: 'Mandaste el enlace al número equivocado: lo apagas.', m_chk_w_del: 'Borra esa visita (te pregunta antes).', m_chk_w_del_e: 'Marcaste «Llegué» por error.', m_chk_w_del_yes: 'Confirma y borra la visita.', m_chk_w_del_yes_e: 'Tocas «Sí, borrar».',
        m_chk_w_del_no: 'No borra nada.', m_chk_w_del_no_e: 'Te arrepentiste.', m_chk_w_site: 'Activa que se guarde el sitio al llegar y al terminar.', m_chk_w_site_e: 'Quieres ver en el mapa dónde fue cada visita.', m_chk_w_site_yes: 'Confirma que quieres guardar el sitio.', m_chk_w_site_yes_e: 'Tocas «Activar».', m_chk_w_site_off: 'Deja de guardar el sitio en las siguientes visitas.', m_chk_w_site_off_e: 'Ya no lo necesitas.',
        m_chk_w_back: 'Regresa a «Mis checadas» sin cambiar nada.', m_chk_w_back_e: 'Ya la viste: tocas «Volver a Mis checadas».',
        m_chk_w_remove: 'Quita al cliente de tu lista (te pregunta antes). Sus visitas se conservan.', m_chk_w_remove_e: 'Ya no trabajas con él o ella.', m_chk_w_remove_yes: 'Confirma y quita al cliente.', m_chk_w_remove_yes_e: 'Tocas «Sí, quitar».', m_chk_w_remove_no: 'No quita a nadie.', m_chk_w_remove_no_e: 'Te arrepentiste.',
        m_chk_w_name: 'Guarda el nombre con el que te ve el cliente.', m_chk_w_name_e: '«Juan · Electricista».', m_chk_w_retry: 'Vuelve a intentar cargar.', m_chk_w_retry_e: 'Ya regresó la señal.',
    },
    en: {
        jb_q_h: 'Who did you arrive with?', jb_q_p: 'Pick the client and tap “I arrived”. The time is saved.', jb_new: '＋ New client', jb_all: 'See all ({n})', jb_less: 'See fewer', m_chk_w_all: 'Shows all your clients so you can choose who you arrived with.', m_chk_w_all_e: 'You have 9 and look for one from a month ago.', jb_name: 'Client name', jb_name_ph: 'For example, Mrs. Robles', jb_contact: 'Phone or note (optional)',
        jb_arrive: 'I arrived', jb_pick: 'Pick a client or write the name.', jb_at: 'You are with', jb_since: 'since {t}', jb_working: 'On site', jb_paused: 'On a pause', jb_pause: 'Pause', jb_resume: 'Resume', jb_finish: 'I am done here',
        jb_tell: 'Tell the client', jb_tell_p: '“Tell the client” sends a link: they see whether you are still there or already left.', jb_fin_h: 'How did it end with {name}?', jb_res_done: 'Finished', jb_res_return: 'Not yet, I come back another day', jb_res_failed: 'Could not be done',
        jb_note: 'Note for the client (optional)', jb_fin_send: 'Finish and send the report', jb_fin_keep: 'Finish without sending', jb_cancel: 'Cancel', jb_choose: 'Choose how it ended.', jb_nobill: 'It is a report of your visit: not an invoice or a charge.',
        jb_stale_h: 'You left the visit with {name} open', jb_stale_p: 'You arrived on {d} at {t}. What time did you leave?', jb_stale_time: 'Leaving time', jb_res_q: 'How did it end?', jb_stale_do: 'Save leaving time', jb_stale_bad: 'Write the time you left.',
        jb_today: 'Today', jb_today_sum: '{v} · {t}', jb_v_1: '1 visit', jb_v_n: '{n} visits', jb_none_today: 'No visits yet today.', jb_open_now: 'in progress', jb_nextday: 'next day',
        jb_send: 'Send report', jb_site: 'See place', jb_site_in: 'Arrival place', jb_site_out: 'Leaving place', jb_del: 'Delete', jb_del_ask: 'Delete this visit? Its link stops working.', jb_yes: 'Yes, delete', jb_link_off: 'Turn link off', jb_link_on: 'Turn link on', jb_link_is_off: 'Link off',
        jb_share_title: 'Visit report', jb_share_open: 'Hi. Here you can see whether I am still at your place and when I arrived:', jb_share_done: 'Hi. Here is the report of my visit (arrival, leaving and how it ended):', jb_copied: 'Link copied. Paste it in your message.',
        jb_queue_1: 'No signal: 1 mark saved on your phone. It sends itself.', jb_queue_n: 'No signal: {n} marks saved on your phone. They send themselves.', jb_loading: 'Loading…', jb_retry: 'Try again', jb_nocon: 'No signal. You can still mark and it is saved on your phone.',
        jb_site_h: 'Save the place of your visits', jb_site_off: 'Save the place of each visit', jb_site_text: 'If you turn it on, your phone tells where you are at two moments: when you mark that you arrive and that you finish. So you see each visit on the map.', jb_site_never: 'Your client NEVER sees the place. You are not followed between one mark and the next. Only you see it.', jb_site_yes: 'Turn on', jb_site_on: 'The place of each visit is saved.', jb_site_stop: 'Stop saving',
        jb_back: 'Back to My punches', jb_one_h: 'The visit of {d}', jb_deleted: 'Visit deleted.',
        jb_clients_h: 'Your clients', jb_clients_none: 'Your clients show up here when you mark your first visit.', jb_last: 'last visit {d}', jb_remove: 'Remove', jb_remove_ask: 'Remove “{name}” from your list? The visits are kept.', jb_remove_yes: 'Yes, remove',
        jb_me_p: 'This name shows on the link.', jb_me_name: 'Your name for the client', jb_me_ph: 'For example, John · Electrician', jb_me_save: 'Save', jb_saved: 'Saved.',
        jb_h: 'h', jb_min: 'min',
        jb_fix: 'Correct', jb_forgot: '＋ Add a visit I forgot', jb_fix_h: 'Correct the visit', jb_add_h: 'A visit you forgot', jb_client: 'Client', jb_new_opt: 'New client…', jb_day: 'Day', jb_in_time: 'I arrived at', jb_out_time: 'I left at', jb_pause_min: 'Pause (minutes, optional)',
        jb_hand: 'The times you write here are marked: your client reads it on their link.', jb_save_fix: 'Save changes', jb_save_add: 'Save visit', jb_by_hand: 'Time written by hand', jb_need_times: 'Write both times.', jb_need_net: 'This needs signal. Try again in a moment.',
        m_chk_w_fix: 'Changes the time, pause, result or note of a finished visit.', m_chk_w_fix_e: 'You marked leaving late: you set the right time.', m_chk_w_add: 'Adds a visit you did not mark (up to 60 days back).', m_chk_w_add_e: 'Yesterday you visited a client and forgot to tap “I arrived”.',
        m_chk_w_fix_save: 'Saves the changes of that visit.', m_chk_w_fix_save_e: 'You change leaving to 5:00 p.m. and tap “Save changes”.', m_chk_w_add_save: 'Saves the visit you forgot.', m_chk_w_add_save_e: 'You fill in the times and tap “Save visit”.',
        m_chk_w_pick: 'Pick the client you arrived with.', m_chk_w_pick_e: 'You tap “Mrs. Robles” and then “I arrived”.', m_chk_w_new: 'Opens the field to write a client you do not have yet.', m_chk_w_new_e: 'First time there: you write the name.',
        m_chk_w_arrive: 'Saves the time you arrived with that client.', m_chk_w_arrive_e: 'You tap “I arrived” when you get out of your truck.', m_chk_w_pause: 'Stops the time for a while.', m_chk_w_pause_e: 'You go out to buy a part.', m_chk_w_resume: 'Counts the time again.', m_chk_w_resume_e: 'You are back with the part.',
        m_chk_w_finish: 'Closes the visit: you say how it ended and, if you want, send the report.', m_chk_w_finish_e: 'You finished installing the outlet.', m_chk_w_tell: 'Shares a link so the client sees whether you are still there.', m_chk_w_tell_e: 'You tell the lady you have arrived.',
        m_chk_w_fin_send: 'Finishes the visit and opens your apps to send the link to the client.', m_chk_w_fin_send_e: 'You send it by WhatsApp.', m_chk_w_fin_keep: 'Finishes the visit without sending anything.', m_chk_w_fin_keep_e: 'The client was with you: no need.',
        m_chk_w_stale: 'Saves the time you left when you forgot to mark it.', m_chk_w_stale_e: 'You left yesterday at 6:00 p.m. and did not mark it.', m_chk_w_send: 'Shares the link with the report of that visit.', m_chk_w_send_e: 'The client asks for it the next day.',
        m_chk_w_link: 'Turns the link of that visit off or on. Off, nobody sees it.', m_chk_w_link_e: 'You sent it to the wrong number: turn it off.', m_chk_w_del: 'Deletes that visit (asks first).', m_chk_w_del_e: 'You tapped “I arrived” by mistake.', m_chk_w_del_yes: 'Confirms and deletes the visit.', m_chk_w_del_yes_e: 'You tap “Yes, delete”.',
        m_chk_w_del_no: 'Deletes nothing.', m_chk_w_del_no_e: 'You changed your mind.', m_chk_w_site: 'Turns on saving the place when you arrive and when you finish.', m_chk_w_site_e: 'You want to see on the map where each visit was.', m_chk_w_site_yes: 'Confirms you want the place saved.', m_chk_w_site_yes_e: 'You tap “Turn on”.', m_chk_w_site_off: 'Stops saving the place on the next visits.', m_chk_w_site_off_e: 'You no longer need it.',
        m_chk_w_back: 'Goes back to “My punches” without changing anything.', m_chk_w_back_e: 'You saw it: tap “Back to My punches”.',
        m_chk_w_remove: 'Removes the client from your list (asks first). The visits are kept.', m_chk_w_remove_e: 'You no longer work with them.', m_chk_w_remove_yes: 'Confirms and removes the client.', m_chk_w_remove_yes_e: 'You tap “Yes, remove”.', m_chk_w_remove_no: 'Removes nobody.', m_chk_w_remove_no_e: 'You changed your mind.',
        m_chk_w_name: 'Saves the name your client sees.', m_chk_w_name_e: '“John · Electrician”.', m_chk_w_retry: 'Tries to load again.', m_chk_w_retry_e: 'The signal is back.',
    },
};
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    today: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>'), clients: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'),
    pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>'), send: svg('<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8 21 3z"/>'),
};
const tzNow = () => -new Date().getTimezoneOffset();
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => d.toISOString().slice(0, 10);
const localToday = () => isoDay(new Date(Date.now() + tzNow() * 60000));
const clockNow = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const rand = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

// opts.backToLog: regresar a «Mis checadas» al terminar con la visita que se abrió desde ahí
function make(H, opts = {}) {
    const { S, T, esc } = H;
    H.addTexts('es', TEXTS.es); H.addTexts('en', TEXTS.en);
    const X = { data: null, loading: false, offline: false, flushing: false, pick: 0, adding: false, name: '', contact: '', ask: '', focus: null, meName: null, msg: '', timer: 0 };
    const phoneKey = () => String((H.person() && H.person().phone) || '').replace(/\D/g, '');
    const qKey = () => `chk.${phoneKey()}.jobs.q`;
    const sKey = () => `chk.${phoneKey()}.jobs.s`;
    const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch { return d; } };
    const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio o sin acceso */ } };
    const queue = () => readJson(qKey(), []);
    const inView = () => S.view === 'checador' || S.view === 'me-pf-cname';
    const paint = () => { if (inView() && !S.modal) H.render(); };
    const hm = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} ${T('jb_h')}${r ? ` ${r} ${T('jb_min')}` : ''}` : `${r} ${T('jb_min')}`; };
    const shortDate = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString(H.locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    const vCount = (n) => (n === 1 ? T('jb_v_1') : T('jb_v_n', { n }));
    const errText = (e) => (e && e.message && e.code !== 'ERROR' ? e.message : H.errText(e));
    const liveMin = (v) => {
        if (!v.open) return v.minutes;
        const now = Date.now(); const inMs = Date.parse(v.inAt); if (now - inMs > 16 * 3600000) return 0;
        const pausing = v.paused && v.pauseAt ? Math.max(0, Math.round((now - Date.parse(v.pauseAt)) / 60000)) : 0;
        return Math.max(0, Math.round((now - inMs) / 60000) - v.pauseMin - pausing);
    };
    const linkOf = (token) => `${location.origin}/visita.html#${token}`;

    // ------------------------------------------------------------ datos y cola sin señal
    function setData(state) { X.data = state; X.offline = false; X.meName = null; writeJson(sKey(), state); }
    async function load() {
        if (X.loading) return; X.loading = true;
        if (!X.data) X.data = readJson(sKey(), null);
        if (queue().length) await flush();
        if (!queue().length) {
            try { setData(await H.api('GET', `/chkw/state?tz=${tzNow()}&lang=${H.lang()}`)); }
            catch (e) { if (e && e.code === 'OFFLINE') X.offline = true; else if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED')) H.fail(e, true); else X.msg = errText(e); }
        }
        X.loading = false; X.loaded = true; paint();
    }
    async function flush() {
        if (X.flushing) return; X.flushing = true;
        let q = queue(); let last = null; let dropped = false;
        while (q.length) {
            const item = q[0];
            const body = { ...item.body, lang: H.lang(), offline: Date.now() - item.queuedAt > 60000 };
            try { last = await H.api(item.method, `/chkw${item.path}`, body); q = queue().slice(1); writeJson(qKey(), q); X.offline = false; }
            catch (e) {
                if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED')) { setTimeout(() => H.fail(e, true), 0); break; }
                if (!e || e.code === 'OFFLINE' || e.code === 'RATE_LIMIT' || !e.status || e.status >= 500) { X.offline = true; break; }
                q = queue().slice(1); writeJson(qKey(), q); dropped = true; H.toast(errText(e)); // el servidor la rechazó: no se reintenta
            }
        }
        X.flushing = false;
        if (!q.length && last && last.state) setData(last.state);
        if (!q.length && dropped) { try { setData(await H.api('GET', `/chkw/state?tz=${tzNow()}&lang=${H.lang()}`)); } catch { /* se verá al volver a entrar */ } }
        paint();
    }
    // Se aplica primero en la pantalla (así funciona sin señal) y enseguida se manda
    function send(path, body, apply) {
        const item = { method: 'POST', path, body: { actionId: rand(16), at: new Date().toISOString(), tz: tzNow(), ...body }, queuedAt: Date.now() };
        if (X.data && apply) { apply(X.data, item.body); writeJson(sKey(), X.data); }
        writeJson(qKey(), queue().concat(item));
        H.render();
        flush();
        return item.body;
    }
    const getPos = () => new Promise((res) => {
        if (!navigator.geolocation) return res(undefined);
        navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(undefined), { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 });
    });
    let busy = false;
    const geoIfOn = async () => (X.data && X.data.saveSite ? getPos() : undefined);
    async function arrive(clientId, name, contact) {
        if (busy) return; busy = true;
        const at = new Date().toISOString(); // la hora es la del toque, no la de cuando responde el GPS
        const geo = await geoIfOn(); busy = false;
        const token = rand(24);
        const client = clientId ? X.data.clients.find((c) => c.id === clientId) : null;
        X.pick = 0; X.adding = false; X.name = ''; X.contact = '';
        send('/arrive', { at, ...(clientId ? { clientId } : { name, contact }), token, ...(geo ? { geo } : {}) }, (d, b) => {
            d.open = { id: 0, ref: b.actionId, clientId, client: client ? client.name : name, contact: client ? client.contact : contact, date: localToday(), inAt: at, inTime: clockNow(Date.parse(at)), outAt: '', outTime: '', minutes: 0, pauseMin: 0, pauseAt: '', paused: false, open: true, stale: false, result: '', note: '', token, geoIn: geo || null, geoOut: null };
        });
    }
    const pauseVisit = () => { const v = X.data.open; send('/pause', { ref: v.ref }, (d, b) => { d.open.paused = true; d.open.pauseAt = b.at; }); };
    const resumeVisit = () => { const v = X.data.open; send('/resume', { ref: v.ref }, (d, b) => { d.open.pauseMin += Math.max(0, Math.round((Date.parse(b.at) - Date.parse(d.open.pauseAt || b.at)) / 60000)); d.open.paused = false; d.open.pauseAt = ''; }); };
    async function leaveVisit(result, note, atIso, manual) {
        if (busy) return; busy = true;
        const v = X.data.open; const at = atIso || new Date().toISOString();
        const geo = manual ? undefined : await geoIfOn(); busy = false;
        send('/leave', { ref: v.ref, result, note, at, ...(manual ? { manual: true } : {}), ...(geo ? { geo } : {}) }, (d) => {
            const o = d.open; const extra = o.paused && o.pauseAt ? Math.max(0, Math.round((Date.parse(at) - Date.parse(o.pauseAt)) / 60000)) : 0;
            const pauseMin = o.pauseMin + extra;
            d.visits = (d.visits || []).concat({ ...o, open: false, paused: false, stale: false, outAt: at, outTime: clockNow(Date.parse(at)), pauseMin, minutes: Math.max(0, Math.round((Date.parse(at) - Date.parse(o.inAt)) / 60000) - pauseMin), result, note, geoOut: geo || null });
            d.open = null;
        });
    }
    async function share(token, done) {
        const url = linkOf(token); const text = T(done ? 'jb_share_done' : 'jb_share_open');
        if (navigator.share) { try { await navigator.share({ title: T('jb_share_title'), text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(`${text} ${url}`); H.toast(T('jb_copied')); } catch { H.toast(url); }
    }
    const findVisit = (id) => [...(X.focus ? [X.focus] : []), ...(X.data && X.data.visits ? X.data.visits : [])].find((v) => String(v.id) === String(id));
    // «Mis checadas» abre aquí UNA visita (para mandarla o borrarla); sin nada, se cierra
    function focusVisit(v) { X.focus = v || null; X.ask = ''; }
    const oneHtml = () => `<button type="button" class="chk-link chkw-back" data-act="chk-w-back">‹ ${esc(T('jb_back'))}</button><section class="chkw-sec"><h3>${esc(T('jb_one_h', { d: shortDate(X.focus.date) }))}</h3><ul class="chkw-list">${visitCard(X.focus)}</ul></section>`;

    // ------------------------------------------------------------ pantallas
    const note = () => { const q = queue().length; return q ? `<p class="chkw-queue" role="status">${esc(q === 1 ? T('jb_queue_1') : T('jb_queue_n', { n: q }))}</p>` : X.offline ? `<p class="chkw-queue" role="status">${esc(T('jb_nocon'))}</p>` : ''; };
    const mapLink = (g, label) => (g ? `<a class="chkw-map" href="https://www.google.com/maps?q=${Number(g.lat)},${Number(g.lng)}" target="_blank" rel="noopener noreferrer">${IC.pin}<span>${esc(label)}</span></a>` : '');
    const resChip = (r) => (r ? `<span class="chkw-res chkw-${esc(r)}"><span aria-hidden="true">${r === 'done' ? '✓' : r === 'return' ? '↻' : '✗'}</span> ${esc(T(`jb_res_${r}`))}</span>` : '');
    function visitCard(v) {
        const times = v.open ? `${esc(v.inTime)} → <em>${esc(T('jb_open_now'))}</em>` : `${esc(v.inTime)} – ${esc(v.outTime)}${v.outNext ? ` <span class="chk-muted">(${esc(T('jb_nextday'))})</span>` : ''}`;
        const ask = X.ask === `del:${v.id}`;
        const actions = !v.id || v.open ? '' : ask
            ? `<div class="chkw-acts" role="group"><span class="chk-muted">${esc(T('jb_del_ask'))}</span><button type="button" class="mi-btn danger small" data-act="chk-w-del-yes" data-id="${esc(v.id)}">${esc(T('jb_yes'))}</button><button type="button" class="mi-btn ghost small" data-act="chk-w-del-no">${esc(T('jb_cancel'))}</button></div>`
            : `<div class="chkw-acts">${v.token ? `<button type="button" class="mi-btn small" data-act="chk-w-send" data-id="${esc(v.id)}">${IC.send}<span>${esc(T('jb_send'))}</span></button>` : `<span class="chk-muted">${esc(T('jb_link_is_off'))}</span>`}<button type="button" class="chk-link" data-act="chk-w-fix" data-id="${esc(v.id)}">${esc(T('jb_fix'))}</button><button type="button" class="chk-link" data-act="chk-w-link" data-id="${esc(v.id)}" data-on="${v.token ? '0' : '1'}">${esc(T(v.token ? 'jb_link_off' : 'jb_link_on'))}</button><button type="button" class="chk-link chkw-del" data-act="chk-w-del" data-id="${esc(v.id)}">${esc(T('jb_del'))}</button></div>`;
        const maps = `${mapLink(v.geoIn, v.geoOut ? T('jb_site_in') : T('jb_site'))}${mapLink(v.geoOut, v.geoIn ? T('jb_site_out') : T('jb_site'))}`;
        return `<li class="chkw-visit"><div class="chkw-vtop"><b>${esc(v.client)}</b><span class="chkw-dur">${esc(hm(v.open ? liveMin(v) : v.minutes))}</span></div><div class="chkw-vmid"><span>${times}</span>${resChip(v.result)}</div>${v.note ? `<p class="chkw-note">“${esc(v.note)}”</p>` : ''}${v.manualIn || v.manualOut ? `<p class="chkw-note">✎ ${esc(T('jb_by_hand'))}</p>` : ''}${maps ? `<div class="chkw-maps">${maps}</div>` : ''}${actions}</li>`;
    }
    function todayHtml() {
        const d = X.data; if (!d) return X.loading || !X.loaded ? `<p class="chk-muted" role="status">${esc(T('jb_loading'))}</p>` : `${note()}<p class="chk-muted">${esc(X.msg || T('jb_nocon'))}</p><button type="button" class="mi-btn" data-act="chk-w-retry">${esc(T('jb_retry'))}</button>`;
        const v = d.open; let top;
        if (v && (v.stale || Date.now() - Date.parse(v.inAt) > 16 * 3600000)) {
            top = `<section class="mi-card chkw-stale"><h2>${esc(T('jb_stale_h', { name: v.client }))}</h2><p class="chk-muted">${esc(T('jb_stale_p', { d: shortDate(v.date), t: v.inTime }))}</p><form id="mi-chk-w-stale" class="chk-form"><label>${esc(T('jb_stale_time'))}<input type="time" id="mi-chk-w-stale-time" required></label>
                <label>${esc(T('jb_res_q'))}<select id="mi-chk-w-stale-res">${['done', 'return', 'failed'].map((r) => `<option value="${r}">${esc(T(`jb_res_${r}`))}</option>`).join('')}</select></label><button type="submit" class="mi-btn block" data-act="chk-w-stale">${esc(T('jb_stale_do'))}</button></form></section>`;
        } else if (v) {
            top = `<section class="mi-card chkw-now"><span class="chkw-eyebrow">${esc(T('jb_at'))}</span><h2>${esc(v.client)}</h2><div class="chkw-timer" id="chkw-timer">${esc(hm(liveMin(v)))}</div>
                <p class="chkw-status ${v.paused ? 'paused' : 'here'}"><span aria-hidden="true">${v.paused ? '❚❚' : '●'}</span> ${esc(T(v.paused ? 'jb_paused' : 'jb_working'))} · ${esc(T('jb_since', { t: v.inTime }))}</p>
                <button type="button" class="chk-big chk-out" data-act="chk-w-finish">${esc(T('jb_finish'))}</button>
                <div class="chkw-two"><button type="button" class="mi-btn ghost" data-act="chk-w-${v.paused ? 'resume' : 'pause'}">${esc(T(v.paused ? 'jb_resume' : 'jb_pause'))}</button><button type="button" class="mi-btn ghost" data-act="chk-w-tell">${IC.send}<span>${esc(T('jb_tell'))}</span></button></div>
                <p class="chk-muted chk-small">${esc(T('jb_tell_p'))}</p>${mapLink(v.geoIn, T('jb_site_in'))}</section>`;
        } else {
            const all = d.clients || []; const recent = X.all ? all : all.slice(0, 6); const adding = X.adding || !recent.length;
            const chips = recent.length ? `<div class="chkw-chips" role="group" aria-label="${esc(T('jb_q_h'))}">${recent.map((c) => `<button type="button" class="mi-btn small ${!adding && X.pick === c.id ? '' : 'ghost'}" data-act="chk-w-pick" data-id="${esc(c.id)}" aria-pressed="${!adding && X.pick === c.id}">${esc(c.name)}</button>`).join('')}${all.length > 6 ? `<button type="button" class="chk-link" data-act="chk-w-all" aria-expanded="${!!X.all}">${esc(X.all ? T('jb_less') : T('jb_all', { n: all.length }))}</button>` : ''}<button type="button" class="mi-btn small ${adding ? '' : 'ghost'}" data-act="chk-w-new" aria-pressed="${adding}">${esc(T('jb_new'))}</button></div>` : '';
            const form = adding ? `<label>${esc(T('jb_name'))}<input type="text" id="mi-chk-w-name" maxlength="60" autocomplete="off" placeholder="${esc(T('jb_name_ph'))}" value="${esc(X.name)}"></label><label>${esc(T('jb_contact'))}<input type="text" id="mi-chk-w-contact" maxlength="60" autocomplete="off" value="${esc(X.contact)}"></label>` : '';
            top = `<section class="mi-card"><h2>${esc(T('jb_q_h'))}</h2><p class="chk-muted">${esc(T('jb_q_p'))}</p>${chips}<form id="mi-chk-w-arrive" class="chk-form">${form}<button type="submit" class="chk-big" data-act="chk-w-arrive">${esc(T('jb_arrive'))}</button></form></section>`;
        }
        const list = (d.visits || []).slice().sort((a, b) => (a.inAt < b.inAt ? 1 : -1));
        const total = list.reduce((a, x) => a + x.minutes, 0) + (v ? liveMin(v) : 0);
        const count = list.length + (v ? 1 : 0);
        const today = `<section class="chkw-sec"><h3>${esc(T('jb_today'))}${count ? ` <span class="chk-muted">· ${esc(T('jb_today_sum', { v: vCount(count), t: hm(total) }))}</span>` : ''}</h3>${list.length ? `<ul class="chkw-list">${list.map(visitCard).join('')}</ul>` : v ? '' : `<p class="chk-muted">${esc(T('jb_none_today'))}</p>`}</section>`;
        const site = d.saveSite
            ? `<p class="chkw-site chk-muted">${IC.pin}<span>${esc(T('jb_site_on'))}</span> <button type="button" class="chk-link" data-act="chk-w-site-off">${esc(T('jb_site_stop'))}</button></p>`
            : `<button type="button" class="chk-link chkw-site" data-act="chk-w-site">${IC.pin}<span>${esc(T('jb_site_off'))}</span></button>`;
        const forgot = `<button type="button" class="chk-link chkw-forgot" data-act="chk-w-add">${esc(T('jb_forgot'))}</button>`;
        return `${note()}${top}${today}${forgot}${site}`;
    }
    // Mi perfil › Mi nombre para clientes (Daniel, 2026-12-23: se llena una sola vez). Aquí también se quitan clientes; «Llegué» queda solo en «Checar» y las visitas se consultan en «Mis checadas»
    function nameView() {
        const d = X.data; if (!d) return `<p class="chk-muted" role="status">${esc(T('jb_loading'))}</p>`;
        const list = (d.clients || []).map((c) => (X.ask === `rm:${c.id}`
            ? `<li class="chkt-row"><div><span>${esc(T('jb_remove_ask', { name: c.name }))}</span></div><div><button type="button" class="mi-btn danger small" data-act="chk-w-remove-yes" data-id="${esc(c.id)}">${esc(T('jb_remove_yes'))}</button><button type="button" class="mi-btn ghost small" data-act="chk-w-remove-no">${esc(T('jb_cancel'))}</button></div></li>`
            : `<li class="chkt-row"><div><b>${esc(c.name)}</b><span class="chk-muted">${c.contact ? `${esc(c.contact)} · ` : ''}${esc(T('jb_last', { d: shortDate(c.last) }))}</span></div><div><button type="button" class="chk-link" data-act="chk-w-remove" data-id="${esc(c.id)}">${esc(T('jb_remove'))}</button></div></li>`)).join('');
        const meName = X.meName === null ? d.name : X.meName;
        return `<div class="chk chkw">${note()}<section class="mi-card"><p class="chk-muted">${esc(T('jb_me_p'))}</p><form id="mi-chk-w-me" class="chk-form"><label>${esc(T('jb_me_name'))}<input type="text" id="mi-chk-w-mename" maxlength="40" autocomplete="off" placeholder="${esc(d.shownName || T('jb_me_ph'))}" value="${esc(meName)}"></label><button type="submit" class="mi-btn" data-act="chk-w-name">${esc(T('jb_me_save'))}</button></form></section>
            <section class="chkw-sec"><h3>${esc(T('jb_clients_h'))}</h3>${list ? `<ul class="chkt-list">${list}</ul>` : `<p class="chk-muted">${esc(T('jb_clients_none'))}</p>`}</section></div>`;
    }
    function view() {
        const body = X.focus ? `${note()}${oneHtml()}` : todayHtml();
        return `<div class="chk chkw">${body}</div>`;
    }
    function afterRender() {
        if (!X.loaded && !X.loading) load();
        clearInterval(X.timer);
        X.timer = setInterval(() => {
            const el = document.getElementById('chkw-timer'); if (!el || !X.data || !X.data.open) { clearInterval(X.timer); return; }
            el.textContent = hm(liveMin(X.data.open));
        }, 15000);
    }
    const curTab = () => 'today'; // una sola pantalla: los clientes se consultan en «Mis checadas» y se quitan en Mi perfil
    async function tabClick() { X.ask = ''; X.focus = null; H.render(); }

    // ------------------------------------------------------------ modales
    function modal(m) {
        if (m.type === 'chk-w-site') {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('jb_site_h'))}</h2><p>${esc(T('jb_site_text'))}</p><p class="chk-muted">${esc(T('jb_site_never'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('jb_cancel'))}</button><button type="button" class="mi-btn" data-act="chk-w-site-yes">${esc(T('jb_site_yes'))}</button></div></div></div>`;
        }
        if (m.type === 'chk-w-fix' || m.type === 'chk-w-add') return editModal(m);
        if (m.type !== 'chk-w-finish') return '';
        const v = X.data && X.data.open; if (!v) return '';
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal chkw-finish" id="mi-chk-w-finish" role="dialog" aria-modal="true"><h2>${esc(T('jb_fin_h', { name: v.client }))}</h2>
            <div class="chkw-radios" role="radiogroup">${['done', 'return', 'failed'].map((r) => `<label class="chkw-radio"><input type="radio" name="chkw-result" value="${r}"${r === 'done' ? ' checked' : ''}> <span>${esc(T(`jb_res_${r}`))}</span></label>`).join('')}</div>
            <div class="mi-field"><label for="mi-chk-w-note">${esc(T('jb_note'))}</label><textarea id="mi-chk-w-note" maxlength="300" rows="3"></textarea></div><p class="mi-muted chk-small">${esc(T('jb_nobill'))}</p>
            <button type="button" class="mi-btn block" data-act="chk-w-fin-send">${esc(T('jb_fin_send'))}</button><button type="button" class="mi-btn ghost block" data-act="chk-w-fin-keep">${esc(T('jb_fin_keep'))}</button><button type="button" class="chk-link" data-act="modal-close">${esc(T('jb_cancel'))}</button></form></div>`;
    }
    // Corregir una visita terminada, o agregar la que se olvidó: la misma ventana. Lo escrito se guarda en `F` para que un repintado no lo borre.
    const F = {};
    const hhmmOf = (t) => (/^\d{1,2}:\d{2}$/.test(t || '') ? String(t).padStart(5, '0') : '');
    function openEdit(type, v) {
        Object.assign(F, type === 'fix'
            ? { id: v.id, date: v.date, client: v.client, clientId: '', name: '', contact: '', inTime: hhmmOf(v.inTime), outTime: hhmmOf(v.outTime), pauseMin: v.pauseMin ? String(v.pauseMin) : '', result: v.result || 'done', note: v.note || '', actionId: '' }
            : { id: 0, date: localToday(), client: '', clientId: (X.data.clients || []).length ? String(X.data.clients[0].id) : 'new', name: '', contact: '', inTime: '', outTime: '', pauseMin: '', result: 'done', note: '', actionId: rand(16) });
        S.modal = { type: `chk-w-${type}` }; H.render();
    }
    const firstDay = () => isoDay(new Date(Date.parse(`${localToday()}T00:00:00Z`) - 60 * 86400000));
    const field = (label, control) => `<label>${esc(T(label))}${control}</label>`;
    const inp = (k, type, extra = '') => `<input type="${type}" id="mi-chk-w-ed-${k}" value="${esc(F[k])}" autocomplete="off"${extra}>`;
    function editModal(m) {
        const add = m.type === 'chk-w-add';
        const clients = (X.data && X.data.clients) || [];
        const who = add
            ? `${clients.length ? field('jb_client', `<select id="mi-chk-w-ed-clientId">${clients.map((c) => `<option value="${esc(c.id)}"${String(c.id) === F.clientId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="new"${F.clientId === 'new' ? ' selected' : ''}>${esc(T('jb_new_opt'))}</option></select>`) : ''}${F.clientId === 'new' ? `${field('jb_name', inp('name', 'text', ` maxlength="60" placeholder="${esc(T('jb_name_ph'))}"`))}${field('jb_contact', inp('contact', 'text', ' maxlength="60"'))}` : ''}${field('jb_day', inp('date', 'date', ` min="${firstDay()}" max="${localToday()}"`))}`
            : `<p class="chk-muted"><b>${esc(F.client)}</b> · ${esc(shortDate(F.date))}</p>`;
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal chkw-finish" id="mi-chk-w-edit" role="dialog" aria-modal="true"><h2>${esc(T(add ? 'jb_add_h' : 'jb_fix_h'))}</h2><div class="chk-form">${who}
            <div class="chkw-two">${field('jb_in_time', inp('inTime', 'time'))}${field('jb_out_time', inp('outTime', 'time'))}</div>${field('jb_pause_min', inp('pauseMin', 'number', ' min="0" max="1439" inputmode="numeric"'))}
            ${field('jb_res_q', `<select id="mi-chk-w-ed-result">${['done', 'return', 'failed'].map((r) => `<option value="${r}"${F.result === r ? ' selected' : ''}>${esc(T(`jb_res_${r}`))}</option>`).join('')}</select>`)}${field('jb_note', `<textarea id="mi-chk-w-ed-note" maxlength="300" rows="2">${esc(F.note)}</textarea>`)}</div>
            <p class="mi-muted chk-small">${esc(T('jb_hand'))}</p><button type="submit" class="mi-btn block" data-act="chk-w-${add ? 'add' : 'fix'}-save">${esc(T(add ? 'jb_save_add' : 'jb_save_fix'))}</button><button type="button" class="chk-link" data-act="modal-close">${esc(T('jb_cancel'))}</button></form></div>`;
    }
    async function saveEdit() {
        if (busy || !S.modal) return;
        const add = S.modal.type === 'chk-w-add';
        if (!F.inTime || !F.outTime) { H.toast(T('jb_need_times')); return; }
        if (queue().length) { await flush(); if (queue().length) { H.toast(T('jb_need_net')); return; } }
        const body = { tz: tzNow(), inTime: F.inTime, outTime: F.outTime, pauseMin: F.pauseMin === '' ? 0 : Number(F.pauseMin), result: F.result, note: F.note.trim(), ...(add ? { actionId: F.actionId, date: F.date, ...(F.clientId === 'new' ? { name: F.name.trim(), contact: F.contact.trim() } : { clientId: Number(F.clientId) }) } : {}) };
        busy = true;
        const out = await call(add ? 'POST' : 'PUT', add ? '/visits' : `/visits/${F.id}`, body);
        busy = false;
        if (!out) return; // el aviso ya salió; la ventana se queda para corregir
        if (out.state) setData(out.state);
        if (X.focus && out.visit && X.focus.id === out.visit.id) X.focus = out.visit;
        S.modal = null; H.toast(T('jb_saved')); H.render();
    }
    function focus() { /* sin foco forzado: en el celular no se abre el teclado solo */ }
    function input(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (t.id === 'mi-chk-w-name') { X.name = t.value; return true; }
        if (t.id === 'mi-chk-w-contact') { X.contact = t.value; return true; }
        if (t.id === 'mi-chk-w-mename') { X.meName = t.value; return true; }
        if (t.id.startsWith('mi-chk-w-ed-')) { const k = t.id.slice(12); const was = F[k]; F[k] = t.value; if (k === 'clientId' && (was === 'new') !== (t.value === 'new')) H.render(); return true; }
        return /^mi-chk-w-/.test(t.id);
    }
    function submit(form) {
        if (form.id === 'mi-chk-w-arrive') {
            if (!X.data || X.data.open) return;
            const adding = X.adding || !(X.data.clients || []).length;
            const name = adding ? X.name.trim() : '';
            if (adding ? !name : !X.pick) { H.toast(T('jb_pick')); return; }
            arrive(adding ? 0 : X.pick, name, adding ? X.contact.trim() : '');
            return;
        }
        if (form.id === 'mi-chk-w-stale') {
            const v = X.data && X.data.open; const time = document.getElementById('mi-chk-w-stale-time').value;
            const m = /^(\d{2}):(\d{2})$/.exec(time); if (!v || !m) { H.toast(T('jb_stale_bad')); return; }
            const inMs = Date.parse(v.inAt); const d = new Date(inMs); d.setHours(Number(m[1]), Number(m[2]), 0, 0); if (d.getTime() < inMs) d.setDate(d.getDate() + 1); // cruzó la medianoche
            leaveVisit(document.getElementById('mi-chk-w-stale-res').value, '', d.toISOString(), true);
            return;
        }
        if (form.id === 'mi-chk-w-edit') { saveEdit(); return; }
        if (form.id === 'mi-chk-w-me') saveName();
    }
    async function saveName() {
        try {
            const out = await H.api('PUT', '/chkw/name', { name: (X.meName === null ? X.data.name : X.meName).trim(), lang: H.lang() });
            X.data.name = out.name; X.data.shownName = out.shownName; X.meName = null; writeJson(sKey(), X.data); H.toast(T('jb_saved')); paint();
        } catch (e) { if (!H.fail(e, true)) H.toast(errText(e)); }
    }
    async function call(method, path, body) {
        try { const out = await H.api(method, `/chkw${path}`, body ? { ...body, lang: H.lang() } : undefined); return out; } catch (e) { if (!H.fail(e, true)) H.toast(errText(e)); return null; }
    }
    async function refresh() { X.loaded = false; await load(); }
    // la visita abierta se vuelve a pedir después de cambiar su enlace
    async function refocus() {
        const v = X.focus; if (!v) return;
        const out = await call('GET', `/visits?from=${v.date}&to=${v.date}`);
        const now = out && (out.visits || []).find((x) => x.id === v.id);
        if (now && X.focus) { X.focus = now; paint(); }
    }

    async function click(act, el) {
        const id = Number(el && el.dataset ? el.dataset.id : 0);
        if (act === 'chk-w-pick') { X.pick = id; X.adding = false; H.render(); return; }
        if (act === 'chk-w-all') { X.all = !X.all; if (!X.all && !(X.data.clients || []).slice(0, 6).some((c) => c.id === X.pick)) X.pick = 0; H.render(); return; }
        if (act === 'chk-w-new') { X.adding = true; X.pick = 0; H.render(); const f = document.getElementById('mi-chk-w-name'); if (f) f.focus(); return; }
        // «Llegué», «Guardar salida» y «Guardar» son botones de enviar: los atiende submit()
        if (act === 'chk-w-pause') { pauseVisit(); return; }
        if (act === 'chk-w-resume') { resumeVisit(); return; }
        if (act === 'chk-w-finish') { S.modal = { type: 'chk-w-finish' }; H.render(); return; }
        if (act === 'chk-w-fin-send' || act === 'chk-w-fin-keep') {
            const v = X.data && X.data.open; const picked = document.querySelector('input[name="chkw-result"]:checked'); const noteEl = document.getElementById('mi-chk-w-note');
            if (!v) return; if (!picked) { H.toast(T('jb_choose')); return; }
            const result = picked.value; const text = noteEl ? noteEl.value.trim() : ''; const token = v.token;
            S.modal = null;
            if (act === 'chk-w-fin-send' && token) share(token, true); // antes de esperar nada: el celular solo deja compartir justo después del toque
            await leaveVisit(result, text);
            return;
        }
        if (act === 'chk-w-tell') { if (X.data.open.token) share(X.data.open.token, false); return; }
        if (act === 'chk-w-send') { const v = findVisit(id); if (v && v.token) share(v.token, true); return; }
        if (act === 'chk-w-back') { X.focus = null; X.ask = ''; if (opts.backToLog) opts.backToLog(''); else H.render(); return; }
        if (act === 'chk-w-link') { const on = el.dataset.on === '1'; if (await call('POST', `/visits/${id}/share`, { on })) { await refocus(); await refresh(); } return; }
        if (act === 'chk-w-fix') { const v = findVisit(id); if (v) openEdit('fix', v); return; }
        if (act === 'chk-w-add') { if (X.data) openEdit('add'); return; }
        if (act === 'chk-w-del') { X.ask = `del:${id}`; H.render(); return; }
        if (act === 'chk-w-del-no' || act === 'chk-w-remove-no') { X.ask = ''; H.render(); return; }
        if (act === 'chk-w-del-yes') {
            X.ask = ''; const one = !!X.focus && X.focus.id === id;
            if (!(await call('DELETE', `/visits/${id}`))) { H.render(); return; }
            if (one) X.focus = null;
            await refresh();
            if (one && opts.backToLog) opts.backToLog(T('jb_deleted'));
            return;
        }
        if (act === 'chk-w-remove') { X.ask = `rm:${id}`; H.render(); return; }
        if (act === 'chk-w-remove-yes') { X.ask = ''; if (await call('DELETE', `/clients/${id}`)) await refresh(); return; }
        if (act === 'chk-w-retry') { await refresh(); return; }
        if (act === 'chk-w-site') { S.modal = { type: 'chk-w-site' }; H.render(); return; }
        if (act === 'chk-w-site-yes' || act === 'chk-w-site-off') {
            const on = act === 'chk-w-site-yes'; S.modal = null;
            if (await call('PUT', '/site', { on })) { if (X.data) { X.data.saveSite = on; writeJson(sKey(), X.data); } if (on) await getPos(); } // así el celular pide el permiso ahora y no a media visita
            H.render();
        }
    }
    function reset() { clearInterval(X.timer); X.all = false; X.data = null; X.loaded = false; X.ask = ''; X.focus = null; X.pick = 0; X.adding = false; X.name = ''; X.contact = ''; }
    // Lo corto para el selector de arriba: «1 en curso», «3 hoy»
    const summary = () => { const d = X.data || readJson(sKey(), null); return d ? { open: !!d.open, today: (d.visits || []).filter((v) => v.date === localToday()).length } : null; };
    const prime = async () => { if (!X.loaded && !X.loading) await load(); };
    window.addEventListener('online', () => { if (H.person() && queue().length) flush(); });
    return { view, nameView, curTab, tabClick, focusVisit, afterRender, click, submit, modal, focus, input, reset, summary, prime };
}
if (typeof window !== 'undefined') window.ChkJobs = { make, TEXTS };
})();
