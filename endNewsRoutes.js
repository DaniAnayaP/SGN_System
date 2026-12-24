'use strict';
// ---------------------------------------------------------------------------
// NOTICIAS (App 2) · la ruta de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y la tabla están en endNewsDb.js; la pantalla del equipo de SGN, en endNewsAdmin.js.
//
//   GET /api/public/mi/news  →  { today, news:[{ id, date, title, body, biz?, primary?, ink?, logoUrl? }] }   «Novedades»: las noticias que hoy se ven, la más nueva primero
// Juntas las de SGN (endNewsDb.js) y las de los negocios (endBizNewsDb.js): las de MIS aliados y, de los demás negocios que salen en «Mi cartera», solo las marcadas «también en Descubre». Las de un negocio llevan su nombre y sus colores.
//
// Acepta `d` (fecha del celular) y `lang` (es|en; el inglés vacío cae al español). La persona SOLO lee: no hay rutas que escriban y el servidor no guarda quién leyó qué.
// ---------------------------------------------------------------------------
module.exports = function registerEndNewsRoutes(app, deps) {
    const { endNews: store, bizNews, people, ecApi, endCustomers, withPerson, secure, pageLimiter } = deps;
    const PUBLIC_MAX = 30;
    function businessNews(person) {
        if (!bizNews) return [];
        const withNews = bizNews.clientsWithNews();
        if (!withNews.length) return [];
        const linked = new Set(people.listLinks(person.id).map((l) => l.clientId));
        const listed = new Set(endCustomers.listListed().map((s) => s.clientId));
        const out = [];
        for (const clientId of withNews) {
            const mine = linked.has(clientId);
            if (!mine && !listed.has(clientId)) continue;
            const view = ecApi.viewOfClient(clientId); // un negocio que ya no está disponible no sale
            if (!view) continue;
            const brand = { biz: view.name, primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '' };
            for (const n of bizNews.listPublic(clientId, { discoverOnly: !mine })) out.push({ id: `b${n.id}`, date: n.from, title: n.title, body: n.body, ...brand });
        }
        return out;
    }
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    app.get('/api/public/mi/news', pageLimiter, secure, withPerson, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const out = store.publicList(q(req, 'd'), q(req, 'lang'));
        const theirs = businessNews(req.mi.person);
        if (theirs.length) out.news = out.news.concat(theirs).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, PUBLIC_MAX); // la más nueva primero; el mismo día, primero las de SGN
        res.json(out);
    });
    return {};
};
