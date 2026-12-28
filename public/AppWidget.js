// ---------------------------------------------------------------------------
// App 1 · widget de Android «Mi checador»: el puente con el código nativo (SgnWidgetPlugin.java). La App le pasa al teléfono lo que ya sabe (el turno de hoy y el
// número de la campana) para pintarlo en la pantalla de inicio. El widget NUNCA checa: al tocarlo se abre «Mi checador» y ahí se confirma. Sin importes ni nombres.
// En la Web, en el iPhone o en un APK anterior no hace nada.
// ---------------------------------------------------------------------------
(function () {
    function plugin() {
        try {
            const cap = window.Capacitor;
            if (!cap || !cap.Plugins || typeof cap.isPluginAvailable !== 'function' || !cap.isPluginAvailable('SgnWidget')) return null;
            return cap.Plugins.SgnWidget || null;
        } catch { return null; }
    }
    const quiet = (p) => { if (p && typeof p.catch === 'function') p.catch(() => {}); };
    const save = (data) => { const p = plugin(); if (p) quiet(p.save(data)); };
    const langNow = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
    const two = (n) => String(n).padStart(2, '0');
    const fromMin = (min) => `${Math.floor((min % 1440) / 60)}:${two(min % 60)}`; // minutos del día → «8:00»
    const short = (time) => String(time || '').replace(/^0(\d)/, '$1'); // «08:02» → «8:02»
    const ms = (iso) => { const n = Date.parse(iso || ''); return Number.isFinite(n) ? n : 0; };
    const fromIso = (iso) => { const n = ms(iso); if (!n) return ''; const d = new Date(n); return `${d.getHours()}:${two(d.getMinutes())}`; };

    // checadas que esperan señal en la cola de la App
    async function waitingPunches() {
        try {
            const queue = await window.SgnOfflineSync.listOfflineQueue();
            return queue.filter((item) => String(item.recordKey || '').startsWith('am-chk:')).length;
        } catch { return 0; }
    }

    // `st` = el «hoy» de ChkMine / de /api/business/checador/mine/state
    async function state(st) {
        if (!plugin() || !st) return;
        const pending = await waitingPunches();
        const punches = Array.isArray(st.punches) ? st.punches : [];
        const backwards = [...punches].reverse();
        const lastIn = backwards.find((p) => p.kind === 'in');
        const lastOut = backwards.find((p) => p.kind === 'out');
        let mealMin = 0; let mealAt = ''; let meal = null;
        punches.forEach((p) => {
            if (p.kind === 'break_start' && p.meal) { meal = p; mealAt = short(p.time); } else if (p.kind === 'break_end' && meal) { mealMin += Math.max(0, Math.round((ms(p.at) - ms(meal.at)) / 60000)); meal = null; }
        });
        let inAt = short((punches.find((p) => p.kind === 'in') || {}).time);
        let outAt = short(lastOut && lastOut.time);
        // sin señal, la checada todavía no está en la lista del servidor: se toma de «lo último»
        const last = st.last || {};
        if (pending && st.since) {
            if (last.kind === 'in' && !inAt) inAt = fromIso(st.since);
            if (last.kind === 'break_start' && last.meal) mealAt = fromIso(st.since);
        }
        const shift = st.shift || null;
        save({
            session: true,
            access: st.abilities && st.abilities.canPunch === false ? 'denied' : 'ok',
            lang: langNow(),
            date: st.shiftDate || st.today || '',
            savedAt: st.seenAt || Date.now(),
            open: !!st.open, onBreak: !!st.onBreak, onMeal: !!st.onMeal, mealMarked: !!st.mealMarked,
            workedMin: st.workedMin || 0,
            sinceAt: ms(st.since),
            inAtMs: st.open ? (ms(lastIn && lastIn.at) || ms(st.since)) : 0,
            isShiftDay: !!st.isShiftDay,
            shiftFrom: shift ? fromMin(shift.startMin) : '',
            shiftTo: shift ? fromMin(shift.endMin) : '',
            inAt, mealAt, mealMin, outAt, pending,
        });
    }

    const avisos = (count) => save({ session: true, avisos: count, lang: langNow() });
    function clear() { const p = plugin(); if (p) quiet(p.clear()); }

    // trae el «hoy» aunque no se haya abierto «Mi checador» (se llama desde Inicio)
    async function refresh() {
        if (!plugin()) return;
        try {
            const res = await fetch(window.apiUrl(`/api/business/checador/mine/state?tz=${-new Date().getTimezoneOffset()}&lang=${langNow()}`), { credentials: 'include' });
            if (res.status === 200) { const st = await res.json(); await state({ ...st, seenAt: Date.now() }); return; }
            if (res.status === 401) return;
            const body = await res.json().catch(() => ({}));
            if (res.status === 503 || body.code === 'CHK_OFF') save({ session: true, access: 'closed', lang: langNow() });
            else if (res.status === 403 || body.code === 'CHK_NOT_PERSON') save({ session: true, access: 'denied', lang: langNow() });
        } catch { /* sin señal: el widget se queda con lo último */ }
    }

    // Inicio: si se llegó tocando el widget con la App cerrada, se sigue a «Mi checador»; si no, solo se pone al día
    async function home() {
        const p = plugin();
        if (!p) return;
        try {
            const result = await p.takePending();
            if (result && result.open === 'checador') { window.location.href = 'AppChecador.html'; return; }
        } catch { /* sin puente */ }
        await refresh();
    }

    window.SgnWidget = { state, avisos, clear, refresh, home };
})();
