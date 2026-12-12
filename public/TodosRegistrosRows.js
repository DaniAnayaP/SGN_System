// ---------------------------------------------------------------------------
// Análisis › Registros › «Todos mis registros» (Daniel, 2026-12-11): arma los renglones de la lista a partir de lo que entrega GET /api/business/all-items (server.js): los registros (ya con regOut) y los análisis (ya con anVisibleList).
// No decide quién ve qué: eso ya lo recortó el servidor con las reglas de siempre. Aquí solo se normaliza cada elemento a UN mismo renglón, sin texto traducido (la pantalla lo traduce), para que la pantalla y las pruebas usen la misma lógica.
// Va como módulo de navegador (window.TodosRegistrosRows) y de Node (require), igual que otros ayudantes compartidos.
//   renglón = { id, kind: 'registry' | 'analysis', ref, name, nameKey, area: 'centralizado' | 'especifico', origin: { type: 'mine' | 'shared' | 'area' | 'admin', by, at }, createdBy, createdAt,
//               sees: { type: 'central' | 'central-site' | 'central-site-cc' | 'central-unlinked' | 'open' | 'private' | 'people', users, positions }, site: '' | 'site' | 'site-cc',
//               status, obsolete, canShare, canChangeArea, canMatrix, href, sys: { colSys… }, item }
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.TodosRegistrosRows = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    const SYSTEM_KEYS = ['colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos', 'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto', 'colSysAnio', 'colSysSemana', 'colSysHora'];
    const sysOf = (item) => { const out = {}; SYSTEM_KEYS.forEach((k) => { out[k] = item[k] === undefined || item[k] === null ? '' : item[k]; }); return out; };
    const counts = (item) => ({ users: Number(item.share && item.share.users) || 0, positions: Number(item.share && item.share.positions) || 0 });
    // Específico: «Solo quien lo creó» (lista vacía) o «N personas · N puestos»; quien lo recibió también ve solo el resumen (nunca los nombres)
    const seesOfSpecific = (item) => { const c = counts(item); return { type: c.users || c.positions ? 'people' : 'private', ...c }; };

    function fromRegistry(r) {
        const specific = r.area === 'especifico';
        const origin = r.mine ? { type: 'mine' } : (r.sharedBy ? { type: 'shared', by: r.sharedBy, at: r.sharedAt || '' } : { type: specific ? 'admin' : 'area' });
        return {
            id: `registry:${r.key}`, kind: 'registry', ref: String(r.key), name: r.name || '', nameKey: r.nameKey || '', area: specific ? 'especifico' : 'centralizado',
            origin, createdBy: r.createdBy || '', createdAt: r.createdAt || '', isBuiltin: !r.custom,
            sees: specific ? seesOfSpecific(r) : { type: r.siteClip ? 'central-site' : 'central', users: 0, positions: 0 },
            site: !specific && r.siteClip ? 'site' : '',
            status: r.status || 'active', obsolete: !!r.obsolete,
            canShare: !!r.canShare, canChangeArea: !!r.canChangeArea, canMatrix: !!r.canShare,
            href: `CmRegistrosInformacion.html?registry=${encodeURIComponent(r.key)}`, sys: sysOf(r), item: r,
        };
    }
    function fromAnalysis(a) {
        const specific = a.area !== 'centralizado';
        const open = specific && a.shareMode !== 'personas';
        const origin = a.isMine ? { type: 'mine' } : (a.sharedBy ? { type: 'shared', by: a.sharedBy, at: a.sharedAt || '' } : { type: !specific || open ? 'area' : 'admin' });
        const sf = a.design && a.design.systemFilters;
        let sees;
        if (!specific) sees = { type: !sf ? 'central-unlinked' : (sf.costCenter ? 'central-site-cc' : 'central-site'), users: 0, positions: 0 };
        else sees = open ? { type: 'open', users: 0, positions: 0 } : seesOfSpecific(a);
        return {
            id: `analysis:${a.id}`, kind: 'analysis', ref: String(a.id), name: a.name || '', nameKey: '', area: specific ? 'especifico' : 'centralizado',
            origin, createdBy: a.createdBy || '', createdAt: a.createdAt || '', isBuiltin: false, sees,
            site: !specific && sf ? (sf.costCenter ? 'site-cc' : 'site') : '',
            status: a.status || 'active', obsolete: false,
            canShare: !!a.canShare, canChangeArea: !!a.canChangeArea, canMatrix: !!a.canMatrix,
            href: `CmAnalisis.html?id=${encodeURIComponent(a.id)}`, sys: sysOf(a), item: a,
        };
    }
    // items = lo que contesta el servidor (cada uno con itemKind 'registry' | 'analysis'; «kind» es la periodicidad del registro). El orden por nombre lo pone la pantalla (los dos registros de siempre llevan su nombre por idioma).
    function build(items) {
        return (Array.isArray(items) ? items : []).map((it) => (it && it.itemKind === 'analysis' ? fromAnalysis(it) : fromRegistry(it || {})));
    }
    return { SYSTEM_KEYS, build, fromRegistry, fromAnalysis };
});
