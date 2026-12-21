'use strict';
// ---------------------------------------------------------------------------
// CONSEJOS: el PRIMER LOTE DE EJEMPLO (Daniel, 2026-12-20: «redacta un primer lote de ejemplo por tema para que lo corrija»).
// Se siembra UNA sola vez (endTipsDb.js, marca tips_seed_v1 en system_state): si SGN borra uno, no vuelve. Todos salen publicados y con la marca visible «Ejemplo» (is_example) para que Daniel los corrija o los reemplace.
// Reglas del lote: solo Vida diaria, Trabajo y Casa; NADA de salud, leyes ni dinero (esos temas piden revisión de un profesional); sin cifras, normas, enlaces ni contactos inventados; cosas prácticas y seguras.
// Cada consejo trae español e inglés. kind: 'tip' (se lee en un minuto) o 'steps' (paso a paso: materiales, pasos y un «Ojo»). stages: [] = para todas las etapas.
// ---------------------------------------------------------------------------
const TIPS = [
    {
        kind: 'steps', topic: 'work', sub: 'meetings', stages: [],
        es: {
            title: 'Cómo preparar una junta de 15 minutos', body: 'Tres cosas que haces antes de entrar y las juntas cortas salen mejor.',
            materials: ['Una hoja o tu libreta'],
            steps: ['Escribe en una frase para qué es la junta.', 'Haz una lista de máximo tres puntos y ponlos en el orden en que se van a hablar.', 'Manda el tema a los demás antes de entrar, para que lleguen con la idea.', 'Al final, repite en voz alta quién hace qué.'],
            watch: 'Si no puedes decir para qué es en una frase, quizá no necesita junta: a veces se resuelve con un mensaje.',
        },
        en: {
            title: 'How to prepare a 15-minute meeting', body: 'Three things you do before walking in make short meetings work better.',
            materials: ['A sheet of paper or your notebook'],
            steps: ['Write in one sentence what the meeting is for.', 'List three points at most and put them in the order you will talk about them.', 'Send the topic to everyone before you go in, so they arrive with the idea.', 'At the end, say out loud who does what.'],
            watch: 'If you cannot say what it is for in one sentence, it may not need a meeting: sometimes a message is enough.',
        },
    },
    {
        kind: 'steps', topic: 'home', sub: 'cleaning', stages: [],
        es: {
            title: 'Cómo quitar una mancha de grasa de la ropa', body: 'Con cosas que ya tienes en la cocina.',
            materials: ['Jabón para trastes', 'Maicena o talco', 'Cepillo de dientes viejo', 'Agua tibia'],
            steps: ['Quita el exceso con una servilleta, sin tallar.', 'Cubre la mancha con maicena o talco y déjalo un rato para que absorba la grasa.', 'Sacude y frota con jabón para trastes y el cepillo viejo.', 'Lava como siempre, con agua tibia. Si sigue la mancha, repite antes de meterla a la secadora.'],
            watch: 'No uses agua caliente al inicio: fija la grasa en la tela.',
        },
        en: {
            title: 'How to get a grease stain out of clothes', body: 'With things you already have in the kitchen.',
            materials: ['Dish soap', 'Cornstarch or talcum powder', 'An old toothbrush', 'Warm water'],
            steps: ['Blot the excess with a napkin, without rubbing.', 'Cover the stain with cornstarch or talcum powder and leave it a while so it soaks up the grease.', 'Shake it off and scrub with dish soap and the old toothbrush.', 'Wash as usual with warm water. If the stain is still there, repeat before putting it in the dryer.'],
            watch: 'Do not use hot water at first: it sets the grease into the fabric.',
        },
    },
    {
        kind: 'steps', topic: 'home', sub: 'order', stages: [],
        es: {
            title: 'Cómo organizar el clóset por temporada', body: 'Un clóset que solo tiene lo de la temporada se ve más grande y se ordena solo.',
            materials: ['Bolsas o cajas con tapa', 'Ganchos', 'Etiquetas'],
            steps: ['Saca la ropa de una temporada y ponla sobre la cama.', 'Sepárala en tres montones: me la quedo, la regalo, la tiro.', 'Revisa que lo que te quedas esté limpio y sin botones sueltos.', 'Dobla lo de la otra temporada y guárdalo en bolsas o cajas con tapa.', 'Pon una etiqueta con lo que hay dentro de cada una.', 'Deja a la altura de tus ojos lo de esta temporada y lo que más usas.'],
            watch: 'No guardes ropa húmeda: se echa a perder y agarra mal olor.',
        },
        en: {
            title: 'How to organize your closet by season', body: 'A closet that only holds the current season looks bigger and keeps itself tidy.',
            materials: ['Bags or boxes with lids', 'Hangers', 'Labels'],
            steps: ['Take out the clothes of one season and lay them on the bed.', 'Sort them into three piles: keep, give away, throw out.', 'Check that what you keep is clean and has no loose buttons.', 'Fold the other season’s clothes and store them in bags or boxes with lids.', 'Put a label on each one saying what is inside.', 'Keep this season’s clothes and your favorites at eye level.'],
            watch: 'Do not store damp clothes: they spoil and smell bad.',
        },
    },
    {
        kind: 'steps', topic: 'home', sub: 'cooking', stages: [],
        es: {
            title: 'Cómo limpiar el microondas con limón', body: 'Sin productos fuertes y en pocos minutos.',
            materials: ['Un limón', 'Un recipiente que sirva para microondas', 'Agua', 'Un trapo'],
            steps: ['Exprime medio limón en el recipiente con agua y deja dentro las mitades.', 'Caliéntalo unos minutos hasta que el vidrio se empañe y espera otro rato con la puerta cerrada.', 'Saca el recipiente con cuidado y limpia las paredes con el trapo.'],
            watch: 'El recipiente sale muy caliente: usa un trapo grueso o guantes para sacarlo.',
        },
        en: {
            title: 'How to clean the microwave with lemon', body: 'No harsh products, and in just a few minutes.',
            materials: ['A lemon', 'A microwave-safe bowl', 'Water', 'A cloth'],
            steps: ['Squeeze half a lemon into the bowl with water and leave the halves inside.', 'Heat it for a few minutes until the glass fogs up, then wait a while with the door closed.', 'Take the bowl out carefully and wipe the walls with the cloth.'],
            watch: 'The bowl comes out very hot: use a thick cloth or oven gloves to take it out.',
        },
    },
    {
        kind: 'steps', topic: 'home', sub: 'repairs', stages: [],
        es: {
            title: 'Cómo cambiar un foco con seguridad', body: 'Un cambio sencillo que conviene hacer con calma.',
            materials: ['Un foco nuevo con la misma base que el anterior', 'Una base firme para subirte, como una escalera', 'Un trapo seco'],
            steps: ['Apaga el interruptor y espera a que el foco viejo se enfríe.', 'Sube a una base firme, con alguien cerca si es muy alto.', 'Gira el foco viejo hacia la izquierda hasta sacarlo.', 'Pon el nuevo girando a la derecha hasta que quede firme, sin apretar de más.', 'Baja, enciende el interruptor y prueba.'],
            watch: 'Revisa en la lámpara qué tipo de foco admite y no pongas uno más potente de lo que indica.',
        },
        en: {
            title: 'How to change a light bulb safely', body: 'A simple job that is best done calmly.',
            materials: ['A new bulb with the same base as the old one', 'A sturdy base to stand on, such as a ladder', 'A dry cloth'],
            steps: ['Switch the light off and wait for the old bulb to cool down.', 'Climb onto a sturdy base, with someone nearby if it is high.', 'Turn the old bulb to the left until it comes out.', 'Put the new one in turning to the right until it is firm, without over-tightening.', 'Come down, switch the light on and test it.'],
            watch: 'Check on the lamp which kind of bulb it takes and do not use one stronger than it says.',
        },
    },
    {
        kind: 'tip', topic: 'life', sub: 'people', stages: ['single', 'couple'],
        es: {
            title: 'Cómo decir que no sin sentirte mal',
            body: 'Decir que no no es ser grosero: es cuidar tu tiempo.\nPrimero agradece que te hayan tomado en cuenta. Luego di que no puedes, en una frase corta y sin dar mil explicaciones.\nSi quieres, ofrece otra cosa: «Hoy no puedo, pero la próxima semana sí». Y si no quieres ofrecer nada, también está bien.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'How to say no without feeling bad',
            body: 'Saying no is not rude: it is looking after your time.\nFirst thank them for thinking of you. Then say you cannot, in one short sentence, without a thousand explanations.\nIf you want, offer something else: “I cannot today, but next week I can”. And if you do not want to offer anything, that is fine too.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'tip', topic: 'home', sub: 'order', stages: [],
        es: {
            title: 'Un hábito de 10 minutos para que la casa no se acumule',
            body: 'Elige un momento fijo del día, por ejemplo antes de cenar, y dedica diez minutos a recoger lo que quedó fuera de su lugar.\nPon un reloj o una canción: cuando termine, paras, aunque falte algo. Lo importante es repetirlo todos los días.\nA la semana notarás que ya casi no hay montones de cosas por acomodar.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'A 10-minute habit so the house does not pile up',
            body: 'Pick a fixed time of day, for example before dinner, and spend ten minutes putting away whatever was left out of place.\nSet a timer or play a song: when it ends, you stop, even if something is left. What matters is repeating it every day.\nWithin a week you will notice there are hardly any piles left to sort out.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'tip', topic: 'work', sub: 'focus', stages: [],
        es: {
            title: 'Una sola cosa antes de revisar el correo',
            body: 'Al empezar el día, antes de abrir el correo o los mensajes, escribe la cosa más importante que quieres dejar hecha hoy.\nEmpieza por ella aunque sea un rato. Así el día lo manejas tú y no lo que llegó en la bandeja.\nCuando termines ese bloque, entonces sí, revisa lo demás.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'One thing before you check your email',
            body: 'At the start of the day, before you open email or messages, write down the most important thing you want to get done today.\nStart on it, even if only for a while. That way you run your day, not whatever landed in your inbox.\nWhen you finish that block, then go ahead and check everything else.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'tip', topic: 'work', sub: 'talk', stages: [],
        es: {
            title: 'Cómo pedir ayuda sin quitarle el día a nadie',
            body: 'Antes de preguntar, piensa en tres cosas: qué intentaste, qué necesitas y para cuándo.\nAsí la otra persona entiende rápido y puede ayudarte en pocos minutos. Si es largo, pregunta si hay un buen momento.\nY al terminar, di gracias y cuéntale cómo quedó: a todos nos gusta saber que sirvió.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'How to ask for help without taking up someone’s whole day',
            body: 'Before asking, think of three things: what you tried, what you need and by when.\nThat way the other person understands quickly and can help you in a few minutes. If it is long, ask whether it is a good time.\nAnd when you are done, say thanks and tell them how it turned out: everyone likes to know it helped.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'steps', topic: 'life', sub: 'time', stages: ['single', 'couple', 'kids'],
        es: {
            title: 'Cómo dejar listo hoy el día de mañana', body: 'Diez minutos de la noche que te regalan una mañana más tranquila.',
            materials: ['Una libreta o la nota del celular'],
            steps: ['Escribe las tres cosas más importantes de mañana.', 'Deja lista la ropa, las llaves y lo que vas a llevar.', 'Anota lo pendiente que te da vueltas en la cabeza, para sacarlo de ahí.', 'Pon el despertador y deja el celular lejos de la almohada.'],
            watch: 'No intentes dejar todo perfecto: con tres cosas claras es suficiente.',
        },
        en: {
            title: 'How to get tomorrow ready today', body: 'A few minutes at night that give you a calmer morning.',
            materials: ['A notebook or the notes app on your phone'],
            steps: ['Write down the three most important things for tomorrow.', 'Lay out your clothes, keys and whatever you will carry.', 'Jot down the pending things that keep going around in your head, to get them out of there.', 'Set your alarm and keep your phone away from the pillow.'],
            watch: 'Do not try to leave everything perfect: three clear things are enough.',
        },
    },
    {
        kind: 'tip', topic: 'life', sub: 'people', stages: ['couple'],
        es: {
            title: 'Un rato sin pantallas para platicar',
            body: 'Pongan un momento del día en que los celulares se quedan lejos, por ejemplo durante la comida o un paseo corto.\nNo hace falta tener un tema: basta con preguntar cómo estuvo el día de la otra persona y escuchar de verdad.\nSi un día no se puede, no pasa nada: al siguiente lo retoman.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'Screen-free time to talk',
            body: 'Set a moment of the day when phones stay away, for example during a meal or a short walk.\nYou do not need a topic: just ask how the other person’s day went and really listen.\nIf one day it is not possible, that is fine: pick it up again the next day.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'steps', topic: 'life', sub: 'habits', stages: ['kids'],
        es: {
            title: 'Cómo armar una rutina de mañana con niños', body: 'Una hoja a la vista ayuda más que repetir las cosas diez veces.',
            materials: ['Una hoja grande', 'Plumones o crayones', 'Cinta para pegarla'],
            steps: ['Pide a cada niño que dibuje o escriba una tarea de la mañana: vestirse, desayunar, lavarse los dientes.', 'Ordenen los dibujos en la hoja y péguenla donde la vean todos.', 'Que cada niño marque lo que ya hizo.', 'Al final de la semana revisen juntos y cambien lo que no funcionó.'],
            watch: 'Que ellos la hagan contigo: lo que ayudan a armar lo cuidan más.',
        },
        en: {
            title: 'How to build a morning routine with kids', body: 'A sheet in plain sight helps more than repeating things ten times.',
            materials: ['A large sheet of paper', 'Markers or crayons', 'Tape to stick it up'],
            steps: ['Ask each child to draw or write one morning task: getting dressed, having breakfast, brushing teeth.', 'Arrange the drawings on the sheet and stick it where everyone can see it.', 'Let each child tick off what they have already done.', 'At the end of the week, review it together and change what did not work.'],
            watch: 'Let them make it with you: they look after what they helped build.',
        },
    },
    {
        kind: 'tip', topic: 'home', sub: 'order', stages: ['kids'],
        es: {
            title: 'Un lugar para cada cosa de los niños',
            body: 'Dale a cada tipo de juguete o de material escolar una caja o un cajón, a la altura de los niños.\nPon una etiqueta con un dibujo para que puedan guardar solos, aunque todavía no lean.\nCuando algo no tiene lugar, probablemente es porque hay demasiado: es buen momento para regalar lo que ya no usan.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'A place for each of the kids’ things',
            body: 'Give each kind of toy or school supply its own box or drawer, at the kids’ height.\nPut a label with a picture so they can put things away on their own, even if they cannot read yet.\nWhen something has no place, it is probably because there is too much: a good moment to give away what they no longer use.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'tip', topic: 'life', sub: 'habits', stages: ['retired'],
        es: {
            title: 'Una rutina de la tarde sin prisa',
            body: 'Elige dos o tres cosas que te gusten y ponles un horario suave: un paseo, una llamada a alguien querido, un rato de lectura o de tu pasatiempo.\nNo es una obligación, es una guía para que la tarde tenga forma.\nSi un día no tienes ganas, cámbiala por otra cosa. Lo importante es moverte y convivir un poco.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'An unhurried afternoon routine',
            body: 'Pick two or three things you enjoy and give them a gentle schedule: a walk, a call to someone dear, some reading or time for your hobby.\nIt is not an obligation, it is a guide so the afternoon has a shape.\nIf one day you do not feel like it, swap it for something else. What matters is getting out and spending a little time with others.',
            materials: [], steps: [], watch: '',
        },
    },
    {
        kind: 'tip', topic: 'life', sub: 'people', stages: ['retired', 'single'],
        es: {
            title: 'Mantén el contacto con tus amigos',
            body: 'Una vez por semana, escríbele o llama a alguien con quien hace tiempo no hablas, sin motivo especial.\nPuedes proponer algo sencillo: un café, una caminata o una videollamada corta.\nLas amistades se cuidan con pequeños gestos repetidos, no con grandes planes.',
            materials: [], steps: [], watch: '',
        },
        en: {
            title: 'Keep in touch with your friends',
            body: 'Once a week, write to or call someone you have not talked to in a while, for no special reason.\nYou can suggest something simple: a coffee, a walk or a short video call.\nFriendships are kept up with small gestures repeated often, not big plans.',
            materials: [], steps: [], watch: '',
        },
    },
];

module.exports = { TIPS };
