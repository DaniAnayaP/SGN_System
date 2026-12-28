// ---------------------------------------------------------------------------
// SUBCATEGORÍAS DE LO QUE SE COMPRA (Daniel, 2026-12-27: «búsqueda por categorías, subcategorías»). Las categorías son las mismas del presupuesto (Finanzas); aquí va lo que hay dentro de cada una.
// UNA sola lista para los tres: el servidor la usa para revisar lo que manda el negocio, la Web (Tienda) para escogerla al publicar un producto y la app «Umbral» para filtrar.
// ---------------------------------------------------------------------------
(function (root) {
    'use strict';
    const LIST = {
        food: ['pantry', 'fresh', 'dairy', 'meat', 'drinks', 'cleaning', 'baby', 'pets'],
        eating_out: ['meals', 'snacks', 'coffee'],
        transport: ['tires', 'oil', 'battery', 'parts', 'service', 'fuel', 'accessories'],
        home: ['furniture', 'appliances', 'kitchen', 'tools', 'decor', 'bills'],
        health: ['pharmacy', 'glasses', 'consults', 'lab', 'devices'],
        fun: ['outings', 'games', 'sports', 'events', 'trips'],
        clothes: ['women', 'men', 'kids', 'shoes', 'care', 'extras'],
        education: ['supplies', 'books', 'courses', 'uniforms', 'gear'],
        other_exp: ['tech', 'gifts', 'misc'],
    };
    const NAMES = {
        es: {
            pantry: 'Despensa', fresh: 'Frutas y verduras', dairy: 'Lácteos y huevo', meat: 'Carnes', drinks: 'Bebidas', cleaning: 'Limpieza', baby: 'Bebé', pets: 'Mascotas',
            meals: 'Comidas', snacks: 'Antojos', coffee: 'Café y postres',
            tires: 'Llantas', oil: 'Aceite', battery: 'Batería', parts: 'Refacciones', service: 'Taller', fuel: 'Gasolina', accessories: 'Accesorios',
            furniture: 'Muebles', appliances: 'Electrodomésticos', kitchen: 'Cocina', tools: 'Herramientas', decor: 'Decoración', bills: 'Servicios',
            pharmacy: 'Farmacia', glasses: 'Lentes', consults: 'Consultas', lab: 'Estudios médicos', devices: 'Aparatos',
            outings: 'Salidas', games: 'Juegos', sports: 'Deportes', events: 'Eventos', trips: 'Viajes',
            women: 'Mujer', men: 'Hombre', kids: 'Niños', shoes: 'Calzado', care: 'Cuidado personal', extras: 'Bolsas y accesorios',
            supplies: 'Útiles', books: 'Libros', courses: 'Cursos', uniforms: 'Uniformes', gear: 'Equipo',
            tech: 'Tecnología', gifts: 'Regalos', misc: 'Varios',
        },
        en: {
            pantry: 'Pantry', fresh: 'Fruit and vegetables', dairy: 'Dairy and eggs', meat: 'Meat', drinks: 'Drinks', cleaning: 'Cleaning', baby: 'Baby', pets: 'Pets',
            meals: 'Meals', snacks: 'Snacks', coffee: 'Coffee and dessert',
            tires: 'Tires', oil: 'Oil', battery: 'Battery', parts: 'Parts', service: 'Repair shop', fuel: 'Fuel', accessories: 'Accessories',
            furniture: 'Furniture', appliances: 'Appliances', kitchen: 'Kitchen', tools: 'Tools', decor: 'Decor', bills: 'Utilities',
            pharmacy: 'Pharmacy', glasses: 'Glasses', consults: 'Appointments', lab: 'Lab tests', devices: 'Devices',
            outings: 'Outings', games: 'Games', sports: 'Sports', events: 'Events', trips: 'Trips',
            women: 'Women', men: 'Men', kids: 'Kids', shoes: 'Shoes', care: 'Personal care', extras: 'Bags and accessories',
            supplies: 'School supplies', books: 'Books', courses: 'Courses', uniforms: 'Uniforms', gear: 'Equipment',
            tech: 'Technology', gifts: 'Gifts', misc: 'Other',
        },
    };
    const has = (category) => Object.prototype.hasOwnProperty.call(LIST, category);
    const api = {
        list: (category) => (has(category) ? LIST[category].slice() : []),
        // vacío = sin subcategoría, siempre se acepta
        valid: (category, sub) => sub === '' || (has(category) && LIST[category].includes(sub)),
        name: (sub, lang) => (sub ? (NAMES[String(lang || '').startsWith('en') ? 'en' : 'es'][sub] || '') : ''),
    };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.ShopSubcats = api;
})(typeof window === 'object' ? window : this);
