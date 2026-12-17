// «Mi cartera» · AVISOS DEL TELÉFONO (Daniel, 2026-12-14). Service worker SOLO para recibir avisos y abrir la app al tocarlos.
// No guarda nada en memoria ni toca ninguna petición (no hay «fetch» aquí): la app se actualiza como siempre. Se registra solo en /mi/ (otro ámbito que el service worker de las apps del equipo, que no se toca).
// El servidor manda un aviso corto { title, body, tag, urgent }: el texto ya viene armado según el nivel que la persona eligió (completo o «Tienes un aviso nuevo»); aquí solo se muestra.
// En iPhone cada aviso recibido DEBE mostrarse (si no, el sistema cancela la suscripción): por eso nunca se descarta uno.
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener('push', (event) => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
    const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const body = text(data.body, 200);
    // El título puede venir VACÍO a propósito (el aviso «Solo un aviso» dice solo la app y el mensaje, Daniel 2026-12-17): se respeta. Solo si no llegó nada (ni título ni mensaje) se pone «Mi cartera» para que el aviso nunca salga en blanco.
    const title = typeof data.title === 'string' && (data.title || body) ? text(data.title, 80) : 'Mi cartera';
    event.waitUntil(self.registration.showNotification(title, {
        body,
        icon: '/mi/icon-192.png',
        badge: '/mi/icon-192.png',
        tag: text(data.tag, 60) || undefined,
        renotify: !!data.tag,
        requireInteraction: !!data.urgent,
        data: { url: '/mi/' },
    }));
});

// Al tocar el aviso: si la app ya está abierta se trae al frente; si no, se abre
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = new URL('/mi/', self.location.origin).href;
    event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
        const mine = windows.find((w) => { try { const u = new URL(w.url); return u.origin === self.location.origin && (u.pathname === '/mi' || u.pathname.startsWith('/mi/')); } catch { return false; } });
        if (mine && 'focus' in mine) return mine.focus();
        return self.clients.openWindow(target);
    }));
});
