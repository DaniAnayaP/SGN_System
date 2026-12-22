'use strict';
// ---------------------------------------------------------------------------
// «Reglas que se quedaron» de siembra (Daniel, 2026-12-22; maqueta «Registro del sistema», cuadro 4): las cinco reglas reales que ya están en el sistema. Se siembran UNA sola vez (por `key`): lo que SGN edite, desactive o
// vuelva a pegar después no se toca. `link(nodes)` dice a qué accesos del árbol real se pega cada regla (se buscan por su llave; si uno no existe, se omite). Una regla sin accesos vale para todo el sistema.
// ---------------------------------------------------------------------------
const bySubmenu = (nodes, type, submenuId) => nodes.filter((n) => n.ty === type && n.k.split('::')[2] === submenuId).map((n) => n.k);

module.exports = [
    {
        key: 'rule-cost-center-complete',
        text: 'Solo funciona si el sitio ya tiene un centro de costos con todos sus datos: Layout, Alta de Artículos, Relación de Código, Almacenes, Verificador y Capacidad de Almacenamiento.',
        link: (nodes) => [
            ...bySubmenu(nodes, 'pantalla', 'cat-operaciones/cat-operaciones-centro-dist-layout'),
            ...bySubmenu(nodes, 'pantalla', 'cat-operaciones/cat-operaciones-centro-dist-alta-articulos'),
            ...bySubmenu(nodes, 'pantalla', 'cat-operaciones/cat-operaciones-centro-dist-relacion-codigo'),
            ...bySubmenu(nodes, 'pantalla', 'cat-catalogos/cat-catalogos-centro-dist-almacenes'),
            ...bySubmenu(nodes, 'pantalla', 'cat-operaciones/cat-operaciones-centro-dist-verificador-sku'),
            ...bySubmenu(nodes, 'pantalla', 'cat-operaciones/cat-operaciones-centro-dist-capacidad-almacenamiento'),
        ],
    },
    // Un servicio nuevo nace apagado y solo abre si el servidor tiene su llave de cifrado: toca a varios servicios (Checador, Conecta, Facturas) que no son un solo acceso del árbol: vale para todo el sistema.
    { key: 'rule-service-born-off', text: 'Un servicio nuevo nace apagado y solo se abre si el servidor tiene su llave de cifrado.', link: () => [] },
    // Lo que el servicio no tiene habilitado no se asigna: se aplica en todos los árboles de permisos, no en un acceso en particular.
    { key: 'rule-service-not-enabled', text: 'Lo que el servicio no tiene habilitado no se asigna.', link: () => [] },
    { key: 'rule-cargas-manuales-no-ci', text: 'Cargas Manuales no lleva Control Interno.', link: (nodes) => nodes.filter((n) => n.ty === 'apartado' && n.k.split('::')[2] === 'cat-cargas-manuales').map((n) => n.k) },
    { key: 'rule-locked-not-hidden', text: 'Los accesos se bloquean, no se ocultan: quien no tiene un acceso lo ve con candado.', link: () => [] },
];
