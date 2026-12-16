'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES · el CALENDARIO FESTIVO AUTOMÁTICO de México y las reglas de «cuándo cae una fecha» (Daniel, 2026-12-16; maqueta «Servicios con encabezado festivo»).
// Este archivo NO toca la base: son funciones puras (fáciles de probar). Lo usa endDatesDb.js.
//
//   · FESTIVE: las fechas festivas que la app enseña sola (Posadas, Navidad, Reyes, Independencia…). Cada una trae su nombre, su frase del encabezado, su texto «¿Qué se celebra?» y hasta 4 tarjetas de
//     «Tradiciones», en español e inglés. Los textos son culturales y cortos; no llevan datos de nadie ni promesas de SGN.
//   · Una fecha puede durar VARIOS días (Posadas: 9 noches; Día de Muertos: 3 días): `days` y `unit` ('night' = «Noche 1 de 9», 'day' = «Día 1 de 3»).
//   · Las fechas «movibles» se calculan cada año: el Día del Padre (3.er domingo de junio) y la Semana Santa (del Domingo de Ramos al Domingo de Pascua).
//   · Si en un día coinciden dos, gana la más ESPECÍFICA (la de ventana más corta; a igualdad, la que empezó después): el 24 de diciembre gana Nochebuena sobre las Posadas.
//   · Las fechas PROPIAS de la persona (`umbral_person_dates`) se repiten cada año, cada mes o una sola vez; `ownOccursOn` / `ownNextOn` dicen cuándo caen.
// Todas las fechas son «AAAA-MM-DD» (el día del calendario, sin hora): la hora y la zona no importan aquí.
// ---------------------------------------------------------------------------
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const num = (s) => Math.floor(Date.parse(`${s}T00:00:00Z`) / DAY_MS);
const fromNum = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const addDays = (s, n) => fromNum(num(s) + n);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const parts = (s) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) });
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const weekday = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo

// El n-ésimo (1, 2, 3…) día de la semana `wd` (0 = domingo) de un mes
function nthWeekday(y, m, wd, n) {
    const first = weekday(y, m, 1);
    return ymd(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7);
}
// Domingo de Pascua (algoritmo gregoriano de Meeus/Jones/Butcher)
function easter(y) {
    const a = y % 19; const b = Math.floor(y / 100); const c = y % 100;
    const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31); const day = ((h + l - 7 * m + 114) % 31) + 1;
    return ymd(y, month, day);
}

// Los 4 estilos del encabezado (la persona y el equipo de SGN escogen uno). Los colores pasan 4.5:1 con el texto blanco.
const STYLES = {
    fiesta: { bg: '#0647C4', accent: '#F72585', art: 'papel' },
    celebracion: { bg: '#8A1C4A', accent: '#FFC300', art: 'confetti' },
    metas: { bg: '#B35000', accent: '#FFE08A', art: 'rayos' },
    sobrio: { bg: '#1F2937', accent: '#9CA3AF', art: 'liso' },
};
const STYLE_IDS = Object.keys(STYLES);
// Iconos de las tarjetas de «Tradiciones» (el dibujo lo hace la app; aquí solo el nombre)
const TRAD_ICONS = ['music', 'star', 'cup', 'gift', 'flower', 'bread', 'heart', 'home', 'moon', 'flag', 'candle', 'sparkle'];

const fixed = (m, d) => (y) => ymd(y, m, d);
const t = (es, en) => ({ es, en });
const trad = (icon, es, en) => ({ icon, title: t(es[0], en[0]), text: t(es[1], en[1]) });

// Las fechas festivas. `start(y)` da el primer día del año `y`; `days` es la duración. `headStart` es la frase SOLO del primer día (si la hay). `bg`/`accent`/`art` afinan el estilo (si no, los de `style`).
const FESTIVE = [
    { key: 'newyear', start: fixed(1, 1), days: 1, unit: 'day', style: 'fiesta', bg: '#1E3A8A', accent: '#FFC300', art: 'confetti',
        name: t('Año Nuevo', "New Year's Day"), head: t('¡Feliz Año Nuevo!', 'Happy New Year!'), tag: t('Un año nuevo por estrenar', 'A brand-new year ahead'),
        blurb: t('El 1 de enero empieza el año. Es día de buenos deseos, de propósitos nuevos y de convivir en familia.', 'On January 1 the year begins. It is a day for good wishes, fresh resolutions and time with family.'), trad: [] },
    { key: 'kings', start: fixed(1, 6), days: 1, unit: 'day', style: 'celebracion', bg: '#7A1F5C', accent: '#FFC300', art: 'confetti',
        name: t('Día de Reyes', 'Three Kings Day'), head: t('¡Hoy es Día de Reyes!', "It's Three Kings Day!"), tag: t('Rosca, regalos y chocolate caliente', 'Rosca, gifts and hot chocolate'),
        blurb: t('El 6 de enero se recuerda la llegada de los Reyes Magos. En México los niños reciben regalos y la familia parte la rosca de Reyes.', 'On January 6 people remember the arrival of the Three Kings. In Mexico children get gifts and the family shares the Rosca de Reyes.'),
        trad: [trad('bread', ['Rosca de Reyes', 'Pan dulce en forma de corona, con frutas cristalizadas.'], ['Rosca de Reyes', 'A sweet crown-shaped bread with candied fruit.']),
            trad('star', ['El muñequito', 'Quien lo encuentra en su rebanada invita los tamales el 2 de febrero.'], ['The little figure', 'Whoever finds it in their slice treats everyone to tamales on February 2.']),
            trad('gift', ['Cartas y zapatos', 'Los niños piden sus regalos por carta y dejan su zapato.'], ['Letters and shoes', 'Children ask for gifts in a letter and leave a shoe out.']),
            trad('cup', ['Chocolate caliente', 'La rosca se acompaña con chocolate o atole.'], ['Hot chocolate', 'The rosca is served with hot chocolate or atole.'])] },
    { key: 'candelaria', start: fixed(2, 2), days: 1, unit: 'day', style: 'celebracion', bg: '#8A1C4A', accent: '#FFE08A', art: 'confetti',
        name: t('Día de la Candelaria', 'Candlemas'), head: t('¡Hoy es Día de la Candelaria!', "It's Candlemas!"), tag: t('Tamales para todos', 'Tamales for everyone'),
        blurb: t('El 2 de febrero se celebra la presentación del Niño Dios en el templo. Quien encontró el muñequito en la rosca invita los tamales.', 'On February 2 the presentation of the Child Jesus at the temple is celebrated. Whoever found the figure in the rosca treats everyone to tamales.'),
        trad: [trad('home', ['Tamales', 'Se comen en familia, con atole o chocolate.'], ['Tamales', 'Shared with family, with atole or hot chocolate.']),
            trad('candle', ['Niño Dios vestido', 'Se viste al Niño Dios y se lleva a bendecir a la iglesia.'], ['Dressed Child Jesus', 'The figure is dressed up and taken to church to be blessed.'])] },
    { key: 'love', start: fixed(2, 14), days: 1, unit: 'day', style: 'celebracion', bg: '#A3123A', accent: '#FFD1DC', art: 'confetti',
        name: t('Día del Amor y la Amistad', "Valentine's Day"), head: t('¡Feliz Día del Amor y la Amistad!', "Happy Valentine's Day!"), tag: t('Cariño para quien más quieres', 'Love for the people you care about'),
        blurb: t('El 14 de febrero se celebra el cariño entre pareja, familia y amigos.', 'On February 14 people celebrate affection between partners, family and friends.'), trad: [] },
    { key: 'women', start: fixed(3, 8), days: 1, unit: 'day', style: 'celebracion', bg: '#6B2C91', accent: '#FFC300', art: 'confetti',
        name: t('Día Internacional de la Mujer', "International Women's Day"), head: t('Hoy, Día Internacional de la Mujer', "Today is International Women's Day"), tag: t('Por la igualdad de derechos', 'For equal rights'),
        blurb: t('El 8 de marzo se conmemora la lucha por los derechos y la igualdad de las mujeres.', "On March 8 the struggle for women's rights and equality is remembered."), trad: [] },
    { key: 'holyweek', start: (y) => addDays(easter(y), -7), days: 8, unit: 'day', style: 'sobrio', bg: '#3B2F63', accent: '#E9D8A6', art: 'liso',
        name: t('Semana Santa', 'Holy Week'), head: t('Semana Santa', 'Holy Week'), headStart: t('Empieza la Semana Santa', 'Holy Week begins'), tag: t('Del Domingo de Ramos al Domingo de Pascua', 'From Palm Sunday to Easter Sunday'),
        blurb: t('Se recuerdan los últimos días de Jesús, desde el Domingo de Ramos hasta el Domingo de Pascua. Para muchas familias es tiempo de reflexión y de descanso.', 'People remember the last days of Jesus, from Palm Sunday to Easter Sunday. For many families it is a time for reflection and rest.'),
        trad: [trad('candle', ['Procesiones', 'En muchos pueblos se recorren las calles con imágenes y música.'], ['Processions', 'In many towns people walk the streets with images and music.']),
            trad('moon', ['Viernes Santo', 'Día de recogimiento; muchas familias no comen carne.'], ['Good Friday', 'A day of stillness; many families skip meat.']),
            trad('bread', ['Capirotada', 'Postre típico de la temporada, con pan, piloncillo y queso.'], ['Capirotada', 'A seasonal dessert with bread, piloncillo and cheese.'])] },
    { key: 'kids', start: fixed(4, 30), days: 1, unit: 'day', style: 'fiesta', bg: '#0A6EBD', accent: '#FFC300', art: 'papel',
        name: t('Día del Niño', "Children's Day"), head: t('¡Feliz Día del Niño!', "Happy Children's Day!"), tag: t('Juegos, fiestas y sonrisas', 'Games, parties and smiles'),
        blurb: t('El 30 de abril se celebra a las niñas y los niños con juegos, fiestas y regalos.', 'On April 30 girls and boys are celebrated with games, parties and gifts.'), trad: [] },
    { key: 'labor', start: fixed(5, 1), days: 1, unit: 'day', style: 'metas', bg: '#B35000', accent: '#FFE08A', art: 'rayos',
        name: t('Día del Trabajo', 'Labor Day'), head: t('Hoy, Día del Trabajo', 'Today is Labor Day'), tag: t('Un reconocimiento a quien trabaja', 'A thank-you to everyone who works'),
        blurb: t('El 1 de mayo se reconoce el trabajo y a quienes lo hacen cada día.', 'On May 1 work, and the people who do it every day, are recognized.'), trad: [] },
    { key: 'cinco', start: fixed(5, 5), days: 1, unit: 'day', style: 'fiesta', bg: '#0B6B3A', accent: '#D7263D', art: 'papel',
        name: t('5 de mayo', 'Cinco de Mayo'), head: t('Hoy es 5 de mayo', "Today is Cinco de Mayo"), tag: t('La Batalla de Puebla', 'The Battle of Puebla'),
        blurb: t('Se recuerda la victoria del ejército mexicano en la Batalla de Puebla, en 1862.', 'The victory of the Mexican army at the Battle of Puebla, in 1862, is remembered.'), trad: [] },
    { key: 'mothers', start: fixed(5, 10), days: 1, unit: 'day', style: 'celebracion', bg: '#9D174D', accent: '#FFD1DC', art: 'confetti',
        name: t('Día de las Madres', "Mother's Day"), head: t('¡Feliz Día de las Madres!', "Happy Mother's Day!"), tag: t('Un día para agradecer', 'A day to say thank you'),
        blurb: t('El 10 de mayo se celebra a las mamás con cariño, serenatas y comidas en familia.', "On May 10 mothers are celebrated with affection, serenades and family meals."),
        trad: [trad('music', ['Serenatas', 'Es costumbre llevarles las mañanitas desde temprano.'], ['Serenades', 'It is customary to sing them the mañanitas early in the morning.']),
            trad('home', ['Comida en familia', 'Toda la familia se reúne a comer juntos.'], ['Family meal', 'The whole family gathers to eat together.'])] },
    { key: 'fathers', start: (y) => nthWeekday(y, 6, 0, 3), days: 1, unit: 'day', style: 'metas', bg: '#1D4E89', accent: '#FFE08A', art: 'rayos',
        name: t('Día del Padre', "Father's Day"), head: t('¡Feliz Día del Padre!', "Happy Father's Day!"), tag: t('El tercer domingo de junio', 'The third Sunday of June'),
        blurb: t('El tercer domingo de junio se celebra a los papás y a quienes hacen sus veces.', 'On the third Sunday of June fathers, and those who stand in for them, are celebrated.'), trad: [] },
    { key: 'independence', start: fixed(9, 15), days: 2, unit: 'day', style: 'fiesta', bg: '#0B6B3A', accent: '#D7263D', art: 'papel',
        name: t('Día de la Independencia', 'Independence Day'), head: t('¡Viva México!', 'Viva México!'), tag: t('El Grito y el desfile', 'The Grito and the parade'),
        blurb: t('El 15 de septiembre por la noche se da el Grito de Dolores y el 16 se recuerda el inicio de la Independencia de México, en 1810.', 'On the night of September 15 the Grito de Dolores is shouted, and on the 16th the start of Mexican independence, in 1810, is remembered.'),
        trad: [trad('flag', ['El Grito', 'A las 11 de la noche se da el Grito desde el balcón o la plaza.'], ['The Grito', 'At 11 pm the Grito is shouted from the balcony or the main square.']),
            trad('sparkle', ['Fuegos artificiales', 'Después del Grito se encienden los fuegos artificiales.'], ['Fireworks', 'Fireworks light up the sky after the Grito.']),
            trad('home', ['Antojitos', 'Pozole, tostadas y chiles en nogada en la mesa.'], ['Traditional food', 'Pozole, tostadas and chiles en nogada on the table.'])] },
    { key: 'muertos', start: fixed(10, 31), days: 3, unit: 'day', style: 'fiesta', bg: '#4A1D6E', accent: '#FF8A00', art: 'papel',
        name: t('Día de Muertos', 'Day of the Dead'), head: t('Día de Muertos', 'Day of the Dead'), headStart: t('Empieza el Día de Muertos', 'The Day of the Dead begins'), tag: t('Recordar con cariño a quienes ya no están', 'Remembering loved ones with affection'),
        blurb: t('Del 31 de octubre al 2 de noviembre se recuerda con cariño a quienes ya no están. La ofrenda reúne sus fotos, flores y lo que más disfrutaban.', 'From October 31 to November 2 people lovingly remember those who are gone. The ofrenda gathers their photos, flowers and what they enjoyed most.'),
        trad: [trad('candle', ['La ofrenda', 'Un altar con fotos, velas y lo que más disfrutaban.'], ['The ofrenda', 'An altar with photos, candles and what they enjoyed most.']),
            trad('flower', ['Cempasúchil', 'Su color y su aroma guían a las almas, según la tradición.'], ['Marigolds', 'Their color and scent guide the souls, as the tradition goes.']),
            trad('bread', ['Pan de muerto', 'Pan dulce con forma redonda y “huesitos” encima.'], ['Pan de muerto', 'A round sweet bread with little “bones” on top.']),
            trad('sparkle', ['Calaveritas', 'Versos y dulces con forma de calavera.'], ['Calaveritas', 'Verses and candy shaped like little skulls.'])] },
    { key: 'revolution', start: fixed(11, 20), days: 1, unit: 'day', style: 'fiesta', bg: '#0B6B3A', accent: '#D7263D', art: 'papel',
        name: t('Revolución Mexicana', 'Mexican Revolution Day'), head: t('Hoy, Día de la Revolución', 'Today is Revolution Day'), tag: t('Se recuerda el inicio, en 1910', 'Remembering its start, in 1910'),
        blurb: t('El 20 de noviembre se recuerda el inicio de la Revolución Mexicana, en 1910.', 'On November 20 the start of the Mexican Revolution, in 1910, is remembered.'), trad: [] },
    { key: 'guadalupe', start: fixed(12, 12), days: 1, unit: 'day', style: 'fiesta', bg: '#0F5C4A', accent: '#F4C2C2', art: 'papel',
        name: t('Día de la Virgen de Guadalupe', 'Our Lady of Guadalupe'), head: t('Hoy, Día de la Virgen de Guadalupe', 'Today is Our Lady of Guadalupe'), tag: t('Mañanitas, flores y peregrinaciones', 'Mañanitas, flowers and pilgrimages'),
        blurb: t('El 12 de diciembre millones de personas visitan a la Virgen de Guadalupe con flores, cantos y mañanitas.', 'On December 12 millions of people visit Our Lady of Guadalupe with flowers, songs and mañanitas.'),
        trad: [trad('music', ['Mañanitas', 'Se le canta al amanecer.'], ['Mañanitas', 'They are sung to her at dawn.']),
            trad('flower', ['Flores', 'Se le llevan rosas y otras flores.'], ['Flowers', 'Roses and other flowers are brought to her.'])] },
    { key: 'posadas', start: fixed(12, 16), days: 9, unit: 'night', style: 'fiesta', bg: '#0647C4', accent: '#F72585', art: 'pinata',
        name: t('Las Posadas', 'Las Posadas'), head: t('Las Posadas', 'Las Posadas'), headStart: t('¡Hoy empiezan las Posadas!', 'Las Posadas begin today!'), tag: t('Nueve noches de fiesta antes de Navidad', 'Nine nights of celebration before Christmas'),
        blurb: t('Del 16 al 24 de diciembre se recuerda el camino de María y José buscando posada en Belén. Cada noche, familias y vecinos se reúnen a cantar para pedir posada, romper la piñata y convivir antes de la Nochebuena.', 'From December 16 to 24 the journey of Mary and Joseph looking for lodging in Bethlehem is remembered. Each night families and neighbors gather to sing for lodging, break the piñata and spend time together before Christmas Eve.'),
        trad: [trad('music', ['Pedir posada', 'Se canta afuera y adentro, en dos grupos.'], ['Asking for lodging', 'Sung outside and inside, by two groups.']),
            trad('star', ['La piñata', 'De siete picos, llena de fruta y dulces.'], ['The piñata', 'Seven-pointed, filled with fruit and candy.']),
            trad('cup', ['Ponche', 'Caliente, con tejocote, guayaba y caña.'], ['Ponche', 'Hot, with tejocote, guava and sugar cane.']),
            trad('gift', ['Aguinaldo', 'Bolsita de dulces para cada invitado.'], ['Aguinaldo', 'A little bag of candy for each guest.'])] },
    { key: 'nochebuena', start: fixed(12, 24), days: 1, unit: 'day', style: 'celebracion', bg: '#7A1D2E', accent: '#FFC300', art: 'confetti',
        name: t('Nochebuena', 'Christmas Eve'), head: t('¡Hoy es Nochebuena!', "It's Christmas Eve!"), tag: t('La cena de Navidad en familia', 'Christmas dinner with family'),
        blurb: t('La noche del 24 de diciembre las familias se reúnen a cenar y a esperar la Navidad.', 'On the night of December 24 families gather for dinner and wait for Christmas.'),
        trad: [trad('home', ['La cena', 'Pavo, bacalao, romeritos y ensalada de manzana, según la familia.'], ['The dinner', 'Turkey, salt cod, romeritos and apple salad, depending on the family.']),
            trad('cup', ['Ponche y brindis', 'Se brinda a medianoche con ponche o sidra.'], ['Ponche and a toast', 'A midnight toast with ponche or cider.']),
            trad('moon', ['Misa de Gallo', 'A medianoche muchas familias van a misa.'], ["Midnight Mass", 'Many families attend Mass at midnight.'])] },
    { key: 'navidad', start: fixed(12, 25), days: 1, unit: 'day', style: 'celebracion', bg: '#0F5C3A', accent: '#FFC300', art: 'confetti',
        name: t('Navidad', 'Christmas'), head: t('¡Feliz Navidad!', 'Merry Christmas!'), tag: t('Regalos, familia y gratitud', 'Gifts, family and gratitude'),
        blurb: t('El 25 de diciembre es Navidad: día de abrir regalos, convivir y dar gracias en familia.', 'December 25 is Christmas: a day for opening gifts, spending time together and giving thanks as a family.'),
        trad: [trad('gift', ['Regalos', 'Se abren en la mañana o a la medianoche, según la familia.'], ['Gifts', 'Opened in the morning or at midnight, depending on the family.']),
            trad('star', ['El nacimiento', 'Se arma con sus figuras y se coloca al Niño Dios.'], ['The nativity scene', 'Set up with its figures, with the Child Jesus placed in it.']),
            trad('home', ['El recalentado', 'Al día siguiente se come lo que sobró de la cena.'], ['The recalentado', 'The next day the leftovers from dinner are enjoyed.'])] },
    { key: 'neweve', start: fixed(12, 31), days: 1, unit: 'day', style: 'fiesta', bg: '#1E2A5A', accent: '#FFC300', art: 'confetti',
        name: t('Fin de año', "New Year's Eve"), head: t('¡Hoy despedimos el año!', 'Tonight we say goodbye to the year!'), tag: t('Cena, brindis y buenos deseos', 'Dinner, toasts and good wishes'),
        blurb: t('El 31 de diciembre se despide el año con cena, brindis y buenos deseos.', 'On December 31 the year is sent off with dinner, toasts and good wishes.'),
        trad: [trad('sparkle', ['Doce uvas', 'Se come una con cada campanada de medianoche y se pide un deseo por cada una.'], ['Twelve grapes', 'One is eaten with each midnight chime, making a wish for each.']),
            trad('home', ['La maleta', 'Quien quiere viajar el año que entra da una vuelta a la cuadra con una maleta.'], ['The suitcase', 'Anyone hoping to travel next year walks around the block with a suitcase.']),
            trad('heart', ['Ropa de color', 'Rojo para el amor y amarillo para la prosperidad, dice la costumbre.'], ['Colored clothes', 'Red for love and yellow for prosperity, as the custom goes.'])] },
];
const FESTIVE_KEYS = FESTIVE.map((f) => f.key);
const festiveByKey = (key) => FESTIVE.find((f) => f.key === key) || null;

// La ventana de una fecha festiva en el año `y`: { start, end, days }
function windowOf(entry, y) { const start = entry.start(y); return { start, end: addDays(start, entry.days - 1), days: entry.days }; }
// Todas las fechas festivas que caen en `date` ('AAAA-MM-DD'), la más específica primero. `off` = claves que el equipo apagó (opcional)
function activeAuto(date, off) {
    const { y } = parts(date); const out = [];
    for (const entry of FESTIVE) {
        if (off && off.includes(entry.key)) continue;
        for (const year of [y, y - 1]) { // una ventana pudo empezar el año anterior (ninguna hoy cruza el año, pero la regla no lo supone)
            const w = windowOf(entry, year);
            if (date >= w.start && date <= w.end) { out.push({ entry, start: w.start, end: w.end, days: w.days, dayIndex: num(date) - num(w.start) + 1 }); break; }
        }
    }
    out.sort((a, b) => (a.days - b.days) || (a.start < b.start ? 1 : a.start > b.start ? -1 : 0) || (a.entry.key < b.entry.key ? -1 : 1));
    return out;
}
// Las próximas fechas festivas: las que ya empezaron y siguen (`active`) y las que empiezan después de `from`, por fecha de inicio
function upcomingAuto(from, limit, off) {
    const { y } = parts(from); const out = [];
    for (const entry of FESTIVE) {
        if (off && off.includes(entry.key)) continue;
        for (const year of [y - 1, y, y + 1]) {
            const w = windowOf(entry, year);
            if (w.end >= from) { out.push({ entry, start: w.start, end: w.end, days: w.days, dayIndex: from >= w.start ? num(from) - num(w.start) + 1 : 0 }); break; }
        }
    }
    out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.days - b.days)));
    return out.slice(0, Math.max(1, limit || 5));
}
// La próxima vez que EMPIEZA una fecha festiva (para «Recordarme»): la fecha de inicio más cercana que sea hoy o después
function nextStart(entry, from) { const { y } = parts(from); for (const year of [y, y + 1]) { const w = windowOf(entry, year); if (w.start >= from) return w; } return windowOf(entry, y + 1); }

// ---- Fechas que pone el EQUIPO DE SGN (plataforma): { startDate, endDate, repeat: 'yearly'|'once' } ----
// Duran de 1 a SGN_MAX_DAYS días. «Cada año» repite el mismo mes y día (el 29 de febrero pasa al 28 en los años sin 29); «una vez» cae solo en esas fechas.
const SGN_REPEATS = ['yearly', 'once'];
const SGN_MAX_DAYS = 31;
// La ventana de la fecha en el año `year` (con «una vez» el año no importa): { start, end, days }
function sgnWindow(row, year) {
    const days = num(row.endDate) - num(row.startDate) + 1;
    if (row.repeat === 'once') return { start: row.startDate, end: row.endDate, days };
    const { m, d } = parts(row.startDate);
    const start = ymd(year, m, m === 2 && d === 29 && !isLeap(year) ? 28 : d);
    return { start, end: addDays(start, days - 1), days };
}
// ¿Está activa en `date`? → { start, end, days, dayIndex } o null (una ventana puede haber empezado el año anterior: 28 dic – 3 ene)
function sgnActiveOn(row, date) {
    const y = parts(date).y;
    for (const year of row.repeat === 'once' ? [0] : [y, y - 1]) {
        const w = sgnWindow(row, year);
        if (date >= w.start && date <= w.end) return { ...w, dayIndex: num(date) - num(w.start) + 1 };
    }
    return null;
}
// La primera ventana que sigue en pie o empieza después de `from` (para «Próximas»); null si «una vez» y ya pasó
function sgnUpcoming(row, from) {
    if (row.repeat === 'once') { const w = sgnWindow(row, 0); return w.end >= from ? w : null; }
    const y = parts(from).y;
    for (const year of [y - 1, y, y + 1]) { const w = sgnWindow(row, year); if (w.end >= from) return w; }
    return null;
}
// La primera ventana que EMPIEZA hoy o después de `from` (para «Recordarme»); null si no hay
function sgnStartAfter(row, from) {
    if (row.repeat === 'once') { const w = sgnWindow(row, 0); return w.start >= from ? w : null; }
    const y = parts(from).y;
    for (const year of [y, y + 1]) { const w = sgnWindow(row, year); if (w.start >= from) return w; }
    return null;
}
// ¿Tiene la forma buena? { startDate, endDate, repeat } → '' o el código del error
function sgnShapeError(row) {
    if (!SGN_REPEATS.includes(row.repeat)) return 'REPEAT';
    if (!isDate(row.startDate) || !isDate(row.endDate)) return 'DATE';
    if (row.endDate < row.startDate) return 'RANGE';
    if (num(row.endDate) - num(row.startDate) + 1 > SGN_MAX_DAYS) return 'LONG';
    const y = parts(row.startDate).y;
    if (y < 2000 || y > 2200 || parts(row.endDate).y > 2200) return 'DATE';
    return '';
}

// ---- Fechas PROPIAS de la persona: { repeat: 'yearly'|'monthly'|'once', month, day, year } ----
const REPEATS = ['yearly', 'monthly', 'once'];
const clampDay = (y, m, d) => Math.min(d, daysInMonth(y, m));
// ¿Cae esta fecha propia en `date`? (el 29 de febrero se pasa al 28 en los años sin 29; el día 31 «cada mes» cae el último día de los meses cortos)
function ownOccursOn(row, date) {
    const { y, m, d } = parts(date);
    if (row.repeat === 'once') return ymd(row.year, row.month, row.day) === date;
    if (row.repeat === 'monthly') return clampDay(y, m, row.day) === d;
    if (row.month !== m) return false;
    return (row.month === 2 && row.day === 29 && !isLeap(y) ? 28 : row.day) === d;
}
// La próxima fecha (hoy o después) en que cae esta fecha propia; '' si ya pasó (una sola vez)
function ownNextOn(row, from) {
    const { y, m } = parts(from);
    if (row.repeat === 'once') { const s = ymd(row.year, row.month, row.day); return s >= from ? s : ''; }
    if (row.repeat === 'monthly') {
        for (let i = 0; i < 3; i += 1) { const mm = ((m - 1 + i) % 12) + 1; const yy = y + Math.floor((m - 1 + i) / 12); const s = ymd(yy, mm, clampDay(yy, mm, row.day)); if (s >= from) return s; }
        return '';
    }
    for (const yy of [y, y + 1]) { const s = ymd(yy, row.month, row.month === 2 && row.day === 29 && !isLeap(yy) ? 28 : row.day); if (s >= from) return s; }
    return '';
}
// ¿Es una fecha propia válida? { repeat, month, day, year } → '' o el código del error
function ownShapeError(row) {
    if (!REPEATS.includes(row.repeat)) return 'REPEAT';
    const day = Number(row.day); const month = Number(row.month);
    if (!Number.isInteger(day) || day < 1 || day > 31) return 'DATE';
    if (row.repeat === 'monthly') return '';
    if (!Number.isInteger(month) || month < 1 || month > 12) return 'DATE';
    if (day > daysInMonth(row.repeat === 'once' ? Number(row.year) : 2024, month)) return 'DATE'; // «cada año»: se mide con un año bisiesto (el 29 de feb. existe)
    if (row.repeat === 'once') { const year = Number(row.year); if (!Number.isInteger(year) || year < 2000 || year > 2200) return 'DATE'; }
    return '';
}

module.exports = {
    STYLES, STYLE_IDS, TRAD_ICONS, FESTIVE, FESTIVE_KEYS, festiveByKey, REPEATS, SGN_REPEATS, SGN_MAX_DAYS,
    windowOf, activeAuto, upcomingAuto, nextStart, ownOccursOn, ownNextOn, ownShapeError,
    sgnWindow, sgnActiveOn, sgnUpcoming, sgnStartAfter, sgnShapeError,
    easter, nthWeekday, isDate, addDays, num, ymd, parts, daysInMonth,
};
