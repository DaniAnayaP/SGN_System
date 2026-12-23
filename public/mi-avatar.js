'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CREAR MI AVATAR (Daniel, 2026-12-14): un tercer botón junto a «Elegir foto» y «Tomar foto» (en «Personalizar mi app» y en el paso 1 de la bienvenida)
// que abre un constructor de persona armable y una vista previa grande en vivo, «Al azar» y ahora también «Deshacer / Rehacer».
// AVATAR POTENCIADO, pieza 1 (Daniel, 2026-12-22, maqueta «Avatar de Umbral potenciado»): el constructor pasa de 7 rasgos a unos 27, ordenados por APARTADOS (Cara, Pelo, Ojos, Cejas, Nariz, Boca, Barba, Lentes, Ropa, Cabeza y Fondo):
//    forma de cara, 8 tonos de piel, pecas, rubor, arrugas; 12 peinados, 10 colores de pelo (y uno propio), canas; ojos (4 formas, 7 colores, separación y tamaño); cejas, nariz y boca (forma y tamaño);
//    barba, bigote y perilla; lentes de sol; cuello, color y rayas de la ropa; gorra o gorro y aretes; 10 colores de fondo (y uno propio).
//  · COMPATIBILIDAD (regla de oro): los números viejos significan lo MISMO que antes (piel 0-4, peinado 0-5, color de pelo 0-5, ropa y fondo 0-5, lentes 0/1, barba 0/1) y las llaves nuevas que falten toman
//    el aspecto «clásico» (ojos de punto, cejas finas, nariz pequeña, sonrisa, cara oval, cuello en V…): un avatar de antes se dibuja IDÉNTICO y se puede seguir mejorando. Uno nuevo empieza con rasgos más bonitos (FRESH).
//  · El dibujo es nuestro (SVG con formas simples, sin imágenes de nadie ni de internet). Al tocar «Usar este avatar» se dibuja en un lienzo de 512 px y se manda por el MISMO camino que una foto
//    recortada (PUT /photo): el avatar ES la foto de la persona, así que sale donde sale la foto y «Quitar foto» lo borra. Foto y avatar se reemplazan entre sí (el anterior queda en «Mis fotos guardadas»).
//  · Junto con el dibujo viaja `avatarCfg` (las opciones con que se armó: números de una lista cerrada y, si la persona los eligió, hasta tres colores propios #RRGGBB; el servidor lo revisa todo)
//    para que, al volver a abrir el constructor, empiece igual. La imagen guardada es un PNG de 512 px: no cambia de aspecto según el tamaño en que se muestre.
// AVATAR POTENCIADO, piezas 2 y 3 (Daniel, 2026-12-22): al abrir el constructor sale primero una hoja con TRES caminos —«Armarlo yo», «Partir de mi foto» y «Al azar»— y una fila «Empezar con un look» (3 looks listos).
//  · «Partir de mi foto» es TODO EN EL CELULAR: la foto se reduce a 320 px dentro de un lienzo, se miden colores en zonas (mejillas y frente, arriba de la cabeza, pecho y bordes) con un óvalo guía que la persona mueve y agranda,
//    cada color se cambia al MÁS PARECIDO de las listas del editor (distancia ΔE en Lab) y, si ninguno se parece, queda como «Color propio». El peinado, la barba y los lentes NO se adivinan: los elige la persona.
//    La foto no se sube, no se guarda y no entra en el PNG del avatar: vive en la memoria de esta pantalla y se olvida al cerrar. Sin librerías ni servicios externos.
//  · «Mi foto» (botón del editor, solo si hay una foto cargada) la pone como GUÍA sobre la vista previa, con una barra de mezcla (0 = solo el avatar, 100 = solo la foto); no hay IA: solo ayuda a comparar y ajustar a mano.
//  · Los looks son recetas completas hechas con opciones que ya existen; aplicar uno conserva el tono de piel y se puede «Deshacer».
// mi-avatar.js no hace nada por su cuenta: mi-app.js lo arma (window.MiAvatar(H)) y, si el archivo no cargó, la app sigue sin el tercer botón.
// ---------------------------------------------------------------------------
(function () {
    // Cuántas opciones tiene cada rasgo: son los MISMOS números que acepta el servidor (endPersons.js · AVATAR_OPTIONS / AVATAR_OPTIONAL). Las 7 primeras son las de siempre.
    const OPTIONS = {
        skin: 8, hair: 12, hairColor: 10, clothes: 10, bg: 10, glasses: 4, beard: 5,
        face: 4, eyes: 4, eyeColor: 7, brows: 3, browW: 11, nose: 3, noseS: 11, mouth: 4, mouthS: 11, eyeGap: 11, eyeS: 11, grays: 11,
        freckles: 2, blush: 2, age: 3, earrings: 2, collar: 3, pattern: 2, hat: 3, hatColor: 6,
    };
    const OLD_KEYS = ['skin', 'hair', 'hairColor', 'clothes', 'bg', 'glasses', 'beard'];
    const OWN_KEYS = ['hairOwn', 'clothesOwn', 'bgOwn'];                // colores propios (#RRGGBB) de pelo, ropa y fondo
    const OWN_OF = { hairColor: 'hairOwn', clothes: 'clothesOwn', bg: 'bgOwn' };
    const KEYS = Object.keys(OPTIONS);
    const RANGES = ['grays', 'eyeGap', 'eyeS', 'browW', 'noseS', 'mouthS'];   // las que se mueven con una barra (0 a 10; 5 = como siempre)
    const TOGGLES = ['freckles', 'blush', 'earrings'];
    // Aspecto «clásico»: lo que se dibujaba antes de la pieza 1. Un avatar viejo (solo las 7 llaves de antes) lo toma para lo que le falta.
    const CLASSIC = { face: 0, eyes: 0, eyeColor: 0, brows: 0, browW: 5, nose: 0, noseS: 5, mouth: 0, mouthS: 5, eyeGap: 5, eyeS: 5, grays: 0, freckles: 0, blush: 0, age: 0, earrings: 0, collar: 0, pattern: 0, hat: 0, hatColor: 0 };
    // Un avatar NUEVO (desde cero) empieza con rasgos más bonitos: ojos redondos con iris, cejas gruesas, cuello de camisa
    const FRESH = { skin: 1, hair: 0, hairColor: 1, clothes: 0, bg: 0, glasses: 0, beard: 0, face: 0, eyes: 1, eyeColor: 0, brows: 1, browW: 5, nose: 0, noseS: 5, mouth: 0, mouthS: 5, eyeGap: 5, eyeS: 5, grays: 0, freckles: 0, blush: 0, age: 0, earrings: 0, collar: 2, pattern: 0, hat: 0, hatColor: 0 };
    const OUT = 512;                                  // lado de lo que se manda al servidor (el mismo que guarda él)
    const UNDO_MAX = 20;

    // [piel, sombra] · los 5 primeros son los de siempre; los nuevos van al final y se MUESTRAN en orden de tono (SKIN_ORDER) sin cambiar su número
    const SKINS = [['#FBE3D0', '#EBC8AE'], ['#F1C9A5', '#DDB088'], ['#D9A074', '#C48A5C'], ['#A9724A', '#8F5C38'], ['#6F4529', '#55341D'], ['#E9BE97', '#D3A47B'], ['#C08A5E', '#A8744B'], ['#4A2E1C', '#38220F']];
    const SKIN_ORDER = [0, 1, 5, 2, 6, 3, 4, 7];
    const HAIRS = ['#1B1B1F', '#4A2C17', '#8B5A2B', '#D8A446', '#B23A2A', '#9AA0A6', '#3B2412', '#B9772F', '#7A4BA8', '#2E8BC0'];
    const HAIR_ORDER = [0, 6, 1, 2, 7, 3, 4, 8, 9, 5];
    const CLOTHES = ['#2A62C9', '#1F6F78', '#C23B65', '#6F46C2', '#A85F00', '#23744A', '#B23A2A', '#2B2F38', '#E8E8EE', '#E0A21C'];
    const BGS = ['#CFE3FF', '#D5F0E8', '#FCE0E8', '#E6DDFB', '#FFE9C2', '#E4E7EB', '#FFD9C7', '#C9E7F2', '#2B2F38', '#F4F4F6'];
    const EYE_COLORS = ['#5A3A1F', '#2B1A0E', '#3E7C4F', '#3F6FB5', '#6B7B86', '#8A6B2F', '#222226'];
    const HAT_COLORS = ['#C23B65', '#2A62C9', '#1F6F78', '#23744A', '#2B2F38', '#E0A21C'];
    const PALETTES = { skin: SKINS, hairColor: HAIRS, clothes: CLOTHES, bg: BGS, eyeColor: EYE_COLORS, hatColor: HAT_COLORS };
    const ORDERS = { skin: SKIN_ORDER, hairColor: HAIR_ORDER };

    const NAMES = {
        es: {
            skin: ['Muy clara', 'Clara', 'Morena clara', 'Morena', 'Oscura', 'Dorada clara', 'Dorada', 'Muy oscura'],
            face: ['Ovalada', 'Redonda', 'Cuadrada', 'Alargada'],
            age: ['Sin arrugas', 'Pocas', 'Muchas'],
            hair: ['Corto', 'Largo', 'Rizado', 'Chongo', 'Alto', 'Sin pelo', 'Flequillo', 'Afro', 'Pixie', 'Ondulado', 'Trenza', 'Rapado'],
            hairColor: ['Negro', 'Castaño', 'Castaño claro', 'Rubio', 'Pelirrojo', 'Canoso', 'Castaño oscuro', 'Cobrizo', 'Violeta', 'Azul'],
            eyes: ['Puntos', 'Redondos', 'Almendrados', 'Sonrientes'],
            eyeColor: ['Marrón', 'Café oscuro', 'Verde', 'Azul', 'Gris', 'Miel', 'Negro'],
            brows: ['Finas', 'Gruesas', 'Arqueadas'],
            nose: ['Pequeña', 'Larga', 'De botón'],
            mouth: ['Sonrisa', 'Gran sonrisa', 'Seria', 'De lado'],
            beard: ['Sin barba', 'Completa', 'Rastro', 'Bigote', 'Perilla'],
            glasses: ['Sin lentes', 'Redondos', 'Cuadrados', 'De sol'],
            collar: ['En V', 'Redondo', 'Camisa'],
            pattern: ['Liso', 'Rayas'],
            clothes: ['Azul', 'Verde azulado', 'Rosa', 'Violeta', 'Ámbar', 'Verde', 'Rojo', 'Carbón', 'Hueso', 'Mostaza'],
            hat: ['Nada', 'Gorra', 'Gorro'],
            hatColor: ['Rosa', 'Azul', 'Verde azulado', 'Verde', 'Carbón', 'Mostaza'],
            bg: ['Cielo', 'Menta', 'Rosa', 'Lila', 'Arena', 'Gris', 'Durazno', 'Agua', 'Noche', 'Blanco'],
            looks: ['Clásico', 'Formal', 'Casual'],
        },
        en: {
            skin: ['Very light', 'Light', 'Light brown', 'Brown', 'Dark', 'Light golden', 'Golden', 'Very dark'],
            face: ['Oval', 'Round', 'Square', 'Long'],
            age: ['No wrinkles', 'A few', 'Many'],
            hair: ['Short', 'Long', 'Curly', 'Bun', 'Tall', 'Bald', 'Bangs', 'Afro', 'Pixie', 'Wavy', 'Braid', 'Buzz cut'],
            hairColor: ['Black', 'Dark brown', 'Light brown', 'Blond', 'Red', 'Gray', 'Very dark brown', 'Copper', 'Violet', 'Blue'],
            eyes: ['Dots', 'Round', 'Almond', 'Smiling'],
            eyeColor: ['Brown', 'Dark brown', 'Green', 'Blue', 'Gray', 'Hazel', 'Black'],
            brows: ['Thin', 'Thick', 'Arched'],
            nose: ['Small', 'Long', 'Button'],
            mouth: ['Smile', 'Big smile', 'Serious', 'Smirk'],
            beard: ['No beard', 'Full', 'Stubble', 'Mustache', 'Goatee'],
            glasses: ['No glasses', 'Round', 'Square', 'Sunglasses'],
            collar: ['V-neck', 'Round', 'Shirt'],
            pattern: ['Plain', 'Stripes'],
            clothes: ['Blue', 'Teal', 'Pink', 'Purple', 'Amber', 'Green', 'Red', 'Charcoal', 'Off-white', 'Mustard'],
            hat: ['None', 'Cap', 'Beanie'],
            hatColor: ['Pink', 'Blue', 'Teal', 'Green', 'Charcoal', 'Mustard'],
            bg: ['Sky', 'Mint', 'Pink', 'Lilac', 'Sand', 'Gray', 'Peach', 'Aqua', 'Night', 'White'],
            looks: ['Classic', 'Formal', 'Casual'],
        },
    };
    // Apartados (pestañas) y lo que lleva cada uno; el orden es el de la tira de arriba
    const TABS = ['looks', 'face', 'hair', 'eyes', 'brows', 'nose', 'mouth', 'beard', 'glasses', 'clothes', 'head', 'bg'];
    const TEXTS = {
        es: {
            avBtn: 'Crear mi avatar', avTitle: 'Crea tu avatar', avLead: 'Arma un dibujo tuyo. Se guarda como tu foto: sale donde sale tu foto, y si pones una foto después, la reemplaza.',
            avPreview: 'Vista previa de tu avatar', avTop: 'Así se verá arriba', avTabs: 'Apartados del avatar', avTools: 'Acciones', avPanelOf: 'Opciones de {tab}',
            avUndo: 'Deshacer', avRedo: 'Rehacer', avRandom: 'Al azar', avUse: 'Usar este avatar', avSaving: 'Guardando…', avSaved: 'Listo: tu avatar es tu foto',
            avRangeVal: '{n} de 10', avOwn: 'Color propio', avOwnOn: 'Color propio (elegido)', avOwnOf: 'Color propio de {what}', avEyeNote: 'Con esta forma de ojos no se ve el color. Elige «Redondos» o «Almendrados» para usarlo.', avBeardNote: 'La barra y el bigote llevan el color de tu pelo (apartado Pelo).',
            avTab_face: 'Cara', avTab_hair: 'Pelo', avTab_eyes: 'Ojos', avTab_brows: 'Cejas', avTab_nose: 'Nariz', avTab_mouth: 'Boca', avTab_beard: 'Barba', avTab_glasses: 'Lentes', avTab_clothes: 'Ropa', avTab_head: 'Cabeza', avTab_bg: 'Fondo',
            avSkin: 'Tono de piel', avFace: 'Forma de la cara', avAge: 'Arrugas', avFreckles: 'Pecas', avBlush: 'Rubor', avHair: 'Peinado', avHairColor: 'Color de pelo', avGrays: 'Canas',
            avEyes: 'Forma de los ojos', avEyeColor: 'Color de los ojos', avEyeGap: 'Separación de los ojos', avEyeS: 'Tamaño de los ojos', avBrows: 'Forma de las cejas', avBrowW: 'Grosor de las cejas',
            avNose: 'Forma de la nariz', avNoseS: 'Tamaño de la nariz', avMouth: 'Expresión de la boca', avMouthS: 'Tamaño de la boca', avBeard: 'Barba y bigote', avGlasses: 'Lentes',
            avCollar: 'Cuello', avClothes: 'Color de la ropa', avPattern: 'Estampado', avHat: 'Gorra o gorro', avHatColor: 'Color de la gorra o gorro', avEarrings: 'Aretes', avBg: 'Color de fondo',
            avR_grays_0: 'Ninguna', avR_grays_1: 'Muchas', avR_eyeGap_0: 'Juntos', avR_eyeGap_1: 'Separados', avR_eyeS_0: 'Pequeños', avR_eyeS_1: 'Grandes', avR_browW_0: 'Finas', avR_browW_1: 'Gruesas',
            avR_noseS_0: 'Pequeña', avR_noseS_1: 'Grande', avR_mouthS_0: 'Pequeña', avR_mouthS_1: 'Grande',
            e_AVATAR: 'No se pudo guardar tu avatar. Prueba de nuevo.', e_AVATAR_DRAW: 'No se pudo dibujar tu avatar en este celular. Prueba de nuevo o elige una foto.',
            // piezas 2 y 3: los tres caminos, «Partir de mi foto», la guía y los looks
            avTab_looks: 'Looks', avStartLead: 'Elige cómo quieres empezar. Después puedes cambiar todo.',
            avStartBuild: 'Armarlo yo', avStartBuildSub: 'Eliges rasgo por rasgo, con muestras.', avStartKeep: 'Seguir con mi avatar', avStartKeepSub: 'Se abre como lo dejaste.',
            avStartPhoto: 'Partir de mi foto', avStartPhotoSub: 'Tu celular lee los colores. La foto no se sube a ningún lado.', avStartRandom: 'Al azar', avStartRandomSub: 'Te damos uno y lo cambias a tu gusto.',
            avAddPhoto: 'Agregar mi foto', avAddPhotoSub: 'Lee tus colores o úsala para calcar. No se sube a ningún lado.', avPhotoKeep: 'Solo como guía, sin cambiar mis colores',
            avLooksTitle: 'Empezar con un look', avLooksNote: 'Un look cambia peinado, ropa, rasgos y fondo, pero conserva tu tono de piel. «Deshacer» lo regresa.',
            avPhotoTitle: 'Tu foto', avPhotoLead: 'Acomoda tu cara dentro del óvalo. Tu celular lee los colores aquí mismo: la foto no se sube ni se guarda.',
            avPhotoCanvas: 'Tu foto con un óvalo guía. Con las flechas del teclado mueves el óvalo; con + y − cambias su tamaño.', avMove: 'Mover el óvalo', avSize: 'Tamaño',
            avMoveL: 'Mover a la izquierda', avMoveR: 'Mover a la derecha', avMoveU: 'Mover hacia arriba', avMoveD: 'Mover hacia abajo', avBigger: 'Agrandar el óvalo', avSmaller: 'Achicar el óvalo',
            avReadTitle: 'Esto leímos de tu foto', avReadSkin: 'Piel', avReadHair: 'Pelo', avReadClothes: 'Ropa', avReadBg: 'Fondo', avReadNone: 'No se pudo leer', avReadOwn: 'Color propio',
            avPhotoOther: 'Elegir otra foto', avPhotoGo: 'Usar estos colores', avPhotoGuide: 'Ver mi foto como guía', avPhotoBack: 'Atrás', avPhotoOnly: 'Solo alinear la guía', avLoading: 'Leyendo tu foto…',
            avFromPhoto: 'Leímos estos colores de tu foto. Cámbialos cuando quieras. El peinado, la barba y los lentes los eliges tú.',
            avPhotoBtn: 'Mi foto', avMix: 'Mezcla entre tu avatar y tu foto', avMixAvatar: 'Mi avatar', avMixPhoto: 'Mi foto', avMixVal: '{n} % de tu foto',
            avGuideAdjust: 'Ajustar óvalo', avGuideDrop: 'Quitar mi foto', avGuideNote: 'Tu foto solo se ve aquí, para comparar. No se guarda con tu avatar.',
            e_AV_PHOTO_TYPE: 'Ese archivo no es una foto. Elige una imagen.', e_AV_PHOTO_BIG: 'Esa foto pesa más de 12 MB. Elige una más ligera.', e_AV_PHOTO_READ: 'No pudimos leer esa foto. Prueba con otra.',
            // Modo ayuda (mi-help.js los encuentra por estas llaves)
            m_av_open: 'Abre el constructor para armar un dibujo tuyo. Al guardarlo, ese dibujo es tu foto.', m_av_open_e: 'Si no quieres subir una foto tuya, armas tu avatar aquí.',
            m_av_random: 'Arma un avatar distinto con todos los rasgos al azar. Si no te gusta, «Deshacer» regresa al anterior.', m_av_random_e: 'Para ver ideas sin elegir rasgo por rasgo.',
            m_av_undo: 'Regresa un paso: deshace el último cambio que hiciste (hasta 20 pasos).', m_av_undo_e: 'Cambiaste el pelo y no te gustó: «Deshacer» lo deja como estaba.',
            m_av_redo: 'Vuelve a poner el cambio que acabas de deshacer.', m_av_redo_e: 'Deshiciste de más: «Rehacer» lo recupera.',
            m_av_cancel: 'Cierra el constructor sin guardar. Tu foto o avatar de ahora no cambia.', m_av_cancel_e: 'Si te arrepientes, tu avatar de antes se queda igual.',
            m_av_use: 'Guarda este dibujo como tu foto. Sale donde sale tu foto y el anterior queda en «Mis fotos guardadas».', m_av_use_e: 'Cuando se vea como tú quieres, tócalo y listo.',
            m_av_tab_face: 'Aquí cambias la forma de tu cara, el tono de piel, las arrugas, las pecas y el rubor.', m_av_tab_face_e: 'Para parecerte más a ti: tu tono de piel y si tienes pecas.',
            m_av_tab_hair: 'Aquí eliges el peinado, el color de pelo y cuántas canas tiene.', m_av_tab_hair_e: 'Rizado, castaño y con algunas canas.',
            m_av_tab_eyes: 'Aquí cambias la forma, el color, la separación y el tamaño de los ojos.', m_av_tab_eyes_e: 'Ojos verdes, almendrados y un poco más grandes.',
            m_av_tab_brows: 'Aquí eliges la forma y el grosor de las cejas.', m_av_tab_brows_e: 'Cejas gruesas y arqueadas.',
            m_av_tab_nose: 'Aquí eliges la forma y el tamaño de la nariz.', m_av_tab_nose_e: 'Una nariz de botón, pequeña.',
            m_av_tab_mouth: 'Aquí eliges la expresión y el tamaño de la boca.', m_av_tab_mouth_e: 'Una gran sonrisa.',
            m_av_tab_beard: 'Aquí agregas barba completa, rastro de barba, bigote o perilla.', m_av_tab_beard_e: 'Bigote y rastro de barba.',
            m_av_tab_glasses: 'Aquí agregas lentes redondos, cuadrados o de sol.', m_av_tab_glasses_e: 'Lentes cuadrados.',
            m_av_tab_clothes: 'Aquí cambias el cuello, el color y el estampado de tu ropa.', m_av_tab_clothes_e: 'Camisa roja con rayas.',
            m_av_tab_head: 'Aquí agregas gorra o gorro con su color, y aretes.', m_av_tab_head_e: 'Una gorra azul y aretes.',
            m_av_tab_bg: 'Aquí eliges el color del fondo detrás de tu dibujo.', m_av_tab_bg_e: 'Fondo menta, o un color que tú escojas.',
            m_av_k_skin: 'Elige el tono de piel. Van de la más clara a la más oscura.', m_av_k_skin_e: 'El que más se parezca al tuyo.',
            m_av_k_face: 'Elige la forma de la cara: ovalada, redonda, cuadrada o alargada.', m_av_k_face_e: 'Cara redonda.',
            m_av_k_age: 'Elige cuántas arrugas lleva el dibujo: ninguna, pocas o muchas.', m_av_k_age_e: 'Pocas arrugas para un aspecto maduro.',
            m_av_k_freckles: 'Prende o apaga las pecas.', m_av_k_freckles_e: 'Pecas en las mejillas y la nariz.',
            m_av_k_blush: 'Prende o apaga el rubor en las mejillas.', m_av_k_blush_e: 'Mejillas rosadas.',
            m_av_k_hair: 'Elige el peinado. Cada dibujito muestra cómo te quedaría con tu cara.', m_av_k_hair_e: 'Chongo, trenza, rapado o sin pelo.',
            m_av_k_hairColor: 'Elige el color del pelo. También lo usan las cejas, la barba y el bigote.', m_av_k_hairColor_e: 'Castaño oscuro.',
            m_av_k_grays: 'Mueve la barra para ponerle más o menos canas al pelo.', m_av_k_grays_e: 'En la mitad: algunas canas.',
            m_av_k_eyes: 'Elige la forma de los ojos.', m_av_k_eyes_e: 'Ojos sonrientes.',
            m_av_k_eyeColor: 'Elige el color de los ojos. Solo se ve con ojos redondos o almendrados.', m_av_k_eyeColor_e: 'Ojos verdes.',
            m_av_k_eyeGap: 'Mueve la barra para juntar o separar los ojos.', m_av_k_eyeGap_e: 'Más separados para una cara más abierta.',
            m_av_k_eyeS: 'Mueve la barra para hacer los ojos más chicos o más grandes.', m_av_k_eyeS_e: 'Un poco más grandes.',
            m_av_k_brows: 'Elige la forma de las cejas.', m_av_k_brows_e: 'Cejas arqueadas.',
            m_av_k_browW: 'Mueve la barra para hacer las cejas más finas o más gruesas.', m_av_k_browW_e: 'Gruesas, como de barba cerrada.',
            m_av_k_nose: 'Elige la forma de la nariz.', m_av_k_nose_e: 'Nariz larga.',
            m_av_k_noseS: 'Mueve la barra para hacer la nariz más chica o más grande.', m_av_k_noseS_e: 'Más chica si quieres un rostro suave.',
            m_av_k_mouth: 'Elige la expresión de la boca.', m_av_k_mouth_e: 'Sonrisa de lado.',
            m_av_k_mouthS: 'Mueve la barra para hacer la boca más chica o más grande.', m_av_k_mouthS_e: 'Más grande para una sonrisa amplia.',
            m_av_k_beard: 'Elige barba completa, rastro de barba, bigote o perilla. Llevan el color de tu pelo.', m_av_k_beard_e: 'Perilla.',
            m_av_k_glasses: 'Elige si lleva lentes y de qué tipo.', m_av_k_glasses_e: 'Lentes de sol.',
            m_av_k_collar: 'Elige el cuello de la ropa: en V, redondo o de camisa.', m_av_k_collar_e: 'Cuello de camisa.',
            m_av_k_clothes: 'Elige el color de la ropa.', m_av_k_clothes_e: 'Rojo, o un color que tú escojas.',
            m_av_k_pattern: 'Elige si la ropa es lisa o con rayas.', m_av_k_pattern_e: 'Rayas.',
            m_av_k_hat: 'Elige si lleva gorra, gorro o nada en la cabeza.', m_av_k_hat_e: 'Gorra.',
            m_av_k_hatColor: 'Elige el color de la gorra o el gorro.', m_av_k_hatColor_e: 'Verde azulado.',
            m_av_k_earrings: 'Prende o apaga los aretes.', m_av_k_earrings_e: 'Aretes dorados.',
            m_av_k_bg: 'Elige el color del fondo detrás de tu dibujo.', m_av_k_bg_e: 'Noche, para que resalte un pelo claro.',
            m_av_k_own: 'Abre el selector para escoger CUALQUIER color. Si eliges uno de la lista, se quita el propio.', m_av_k_own_e: 'Un violeta exacto para el pelo.',
            m_av_start_build: 'Entra al constructor para armar tu avatar rasgo por rasgo, con muestras. Si ya tienes un avatar, se abre como lo dejaste.', m_av_start_build_e: 'Cambiar solo el peinado de tu avatar de siempre.',
            m_av_start_photo: 'Elige o toma una foto tuya. Tu celular lee los colores de piel, pelo, ropa y fondo y los usa de punto de partida. La foto no se sube ni se guarda.', m_av_start_photo_e: 'Partir de una selfie y luego elegir tú el peinado.',
            m_av_look: 'Cambia todo el dibujo por un look listo (peinado, ropa, rasgos y fondo). Conserva tu tono de piel y puedes seguir editándolo. «Deshacer» lo regresa.', m_av_look_e: 'El look «Formal»: camisa, lentes cuadrados y fondo gris.',
            m_av_tab_looks: 'Aquí están los looks listos para empezar: tocas uno y después sigues cambiando lo que quieras.', m_av_tab_looks_e: 'Casual: pelo largo, pecas y una gran sonrisa.',
            m_av_ov: 'Mueve el óvalo o cambia su tamaño, un poco por toque. También puedes arrastrarlo con el dedo sobre la foto.', m_av_ov_e: 'Agrandarlo hasta que abrace tu cara.',
            m_av_ov_canvas: 'Tu foto con el óvalo guía. Arrastra el óvalo con el dedo hasta que quede sobre tu cara; con el teclado, usa las flechas y + o −.', m_av_ov_canvas_e: 'Frente y mejillas dentro del óvalo, y la cabeza justo arriba.',
            m_av_photo_other: 'Cambia la foto por otra. La anterior se olvida.', m_av_photo_other_e: 'La primera salió movida: elige otra.',
            m_av_photo_go: 'Usa los colores leídos como punto de partida y abre el editor. Puedes cambiarlos todos. «Deshacer» los quita.', m_av_photo_go_e: 'Quedarte con el tono de piel y el color de pelo que se leyeron.',
            m_av_photo_guide: 'Hace lo mismo que «Usar estos colores» y además deja tu foto semitransparente sobre el dibujo para que compares y ajustes a mano.', m_av_photo_guide_e: 'Para ajustar el largo del pelo mirando tu foto.',
            m_av_photo_only: 'Deja tus colores como están y solo acomoda tu foto como guía sobre el dibujo.', m_av_photo_only_e: 'Moviste el óvalo y solo quieres que la guía quede alineada.',
            m_av_photo_back: 'Regresa un paso. La foto se olvida si no ibas a usarla.', m_av_photo_back_e: 'Cambiaste de idea y prefieres armarlo tú.',
            m_av_guide: 'Pone o quita tu foto, semitransparente, sobre la vista previa para que compares. Solo está en esta pantalla: no se guarda.', m_av_guide_e: 'Ver si la separación de los ojos se parece a la de tu foto.',
            m_av_mix: 'Mueve la barra para ver más tu avatar (izquierda) o más tu foto (derecha).', m_av_mix_e: 'A la mitad se ven las dos al mismo tiempo.',
            m_av_guide_adjust: 'Regresa al óvalo para acomodar de nuevo tu foto sobre el dibujo.', m_av_guide_adjust_e: 'La guía quedó desalineada.',
            m_av_guide_drop: 'Borra tu foto de esta pantalla. Tu avatar no cambia.', m_av_guide_drop_e: 'Ya no la necesitas y prefieres no tenerla en pantalla.',
        },
        en: {
            avBtn: 'Create my avatar', avTitle: 'Create your avatar', avLead: 'Build a drawing of yourself. It is saved as your photo: it shows wherever your photo shows, and a photo you add later replaces it.',
            avPreview: 'Preview of your avatar', avTop: 'How it will look at the top', avTabs: 'Avatar sections', avTools: 'Actions', avPanelOf: 'Options for {tab}',
            avUndo: 'Undo', avRedo: 'Redo', avRandom: 'Random', avUse: 'Use this avatar', avSaving: 'Saving…', avSaved: 'Done: your avatar is your photo',
            avRangeVal: '{n} of 10', avOwn: 'Own color', avOwnOn: 'Own color (chosen)', avOwnOf: 'Own color for {what}', avEyeNote: 'This eye shape does not show a color. Choose “Round” or “Almond” to use it.', avBeardNote: 'Beard and mustache take your hair color (Hair section).',
            avTab_face: 'Face', avTab_hair: 'Hair', avTab_eyes: 'Eyes', avTab_brows: 'Brows', avTab_nose: 'Nose', avTab_mouth: 'Mouth', avTab_beard: 'Beard', avTab_glasses: 'Glasses', avTab_clothes: 'Clothes', avTab_head: 'Head', avTab_bg: 'Background',
            avSkin: 'Skin tone', avFace: 'Face shape', avAge: 'Wrinkles', avFreckles: 'Freckles', avBlush: 'Blush', avHair: 'Hairstyle', avHairColor: 'Hair color', avGrays: 'Gray hair',
            avEyes: 'Eye shape', avEyeColor: 'Eye color', avEyeGap: 'Eye spacing', avEyeS: 'Eye size', avBrows: 'Eyebrow shape', avBrowW: 'Eyebrow thickness',
            avNose: 'Nose shape', avNoseS: 'Nose size', avMouth: 'Mouth expression', avMouthS: 'Mouth size', avBeard: 'Beard and mustache', avGlasses: 'Glasses',
            avCollar: 'Neckline', avClothes: 'Clothes color', avPattern: 'Pattern', avHat: 'Cap or beanie', avHatColor: 'Cap or beanie color', avEarrings: 'Earrings', avBg: 'Background color',
            avR_grays_0: 'None', avR_grays_1: 'Many', avR_eyeGap_0: 'Close', avR_eyeGap_1: 'Wide', avR_eyeS_0: 'Small', avR_eyeS_1: 'Big', avR_browW_0: 'Thin', avR_browW_1: 'Thick',
            avR_noseS_0: 'Small', avR_noseS_1: 'Big', avR_mouthS_0: 'Small', avR_mouthS_1: 'Big',
            e_AVATAR: 'Your avatar could not be saved. Try again.', e_AVATAR_DRAW: 'Your avatar could not be drawn on this phone. Try again or choose a photo.',
            avTab_looks: 'Looks', avStartLead: 'Choose how you want to start. You can change everything afterwards.',
            avStartBuild: 'Build it myself', avStartBuildSub: 'You pick trait by trait, with samples.', avStartKeep: 'Keep my avatar', avStartKeepSub: 'It opens the way you left it.',
            avStartPhoto: 'Start from my photo', avStartPhotoSub: 'Your phone reads the colors. The photo is not uploaded anywhere.', avStartRandom: 'Random', avStartRandomSub: 'We give you one and you change it as you like.',
            avAddPhoto: 'Add my photo', avAddPhotoSub: 'Reads your colors or lets you trace it. It is not uploaded anywhere.', avPhotoKeep: 'Only as a guide, keep my colors',
            avLooksTitle: 'Start with a look', avLooksNote: 'A look changes hairstyle, clothes, features and background, but keeps your skin tone. “Undo” brings your avatar back.',
            avPhotoTitle: 'Your photo', avPhotoLead: 'Place your face inside the oval. Your phone reads the colors right here: the photo is not uploaded or saved.',
            avPhotoCanvas: 'Your photo with a guide oval. Move the oval with the keyboard arrows; change its size with + and −.', avMove: 'Move the oval', avSize: 'Size',
            avMoveL: 'Move left', avMoveR: 'Move right', avMoveU: 'Move up', avMoveD: 'Move down', avBigger: 'Make the oval bigger', avSmaller: 'Make the oval smaller',
            avReadTitle: 'What we read from your photo', avReadSkin: 'Skin', avReadHair: 'Hair', avReadClothes: 'Clothes', avReadBg: 'Background', avReadNone: 'Could not read', avReadOwn: 'Own color',
            avPhotoOther: 'Choose another photo', avPhotoGo: 'Use these colors', avPhotoGuide: 'See my photo as a guide', avPhotoBack: 'Back', avPhotoOnly: 'Just align the guide', avLoading: 'Reading your photo…',
            avFromPhoto: 'We read these colors from your photo. Change them whenever you like. You choose the hairstyle, beard and glasses.',
            avPhotoBtn: 'My photo', avMix: 'Mix between your avatar and your photo', avMixAvatar: 'My avatar', avMixPhoto: 'My photo', avMixVal: '{n} % of your photo',
            avGuideAdjust: 'Adjust oval', avGuideDrop: 'Remove my photo', avGuideNote: 'Your photo only shows here, to compare. It is not saved with your avatar.',
            e_AV_PHOTO_TYPE: 'That file is not a photo. Choose an image.', e_AV_PHOTO_BIG: 'That photo is larger than 12 MB. Choose a lighter one.', e_AV_PHOTO_READ: 'We could not read that photo. Try another one.',
            m_av_open: 'Opens the builder to make a drawing of yourself. Once saved, that drawing is your photo.', m_av_open_e: 'If you do not want to upload a photo of yourself, you build your avatar here.',
            m_av_random: 'Builds a different avatar with every trait at random. If you do not like it, “Undo” goes back.', m_av_random_e: 'To see ideas without choosing trait by trait.',
            m_av_undo: 'Goes back one step: undoes the last change you made (up to 20 steps).', m_av_undo_e: 'You changed the hair and did not like it: “Undo” puts it back.',
            m_av_redo: 'Puts back the change you just undid.', m_av_redo_e: 'You undid too much: “Redo” brings it back.',
            m_av_cancel: 'Closes the builder without saving. Your current photo or avatar does not change.', m_av_cancel_e: 'If you change your mind, your earlier avatar stays as it was.',
            m_av_use: 'Saves this drawing as your photo. It shows wherever your photo shows, and the previous one stays in “My saved photos”.', m_av_use_e: 'When it looks the way you want, tap it and you are done.',
            m_av_tab_face: 'Here you change your face shape, skin tone, wrinkles, freckles and blush.', m_av_tab_face_e: 'To look more like you: your skin tone and whether you have freckles.',
            m_av_tab_hair: 'Here you pick the hairstyle, the hair color and how much gray it has.', m_av_tab_hair_e: 'Curly, brown and with a little gray.',
            m_av_tab_eyes: 'Here you change the shape, color, spacing and size of the eyes.', m_av_tab_eyes_e: 'Green, almond-shaped, a little bigger eyes.',
            m_av_tab_brows: 'Here you pick the shape and thickness of the eyebrows.', m_av_tab_brows_e: 'Thick, arched eyebrows.',
            m_av_tab_nose: 'Here you pick the shape and size of the nose.', m_av_tab_nose_e: 'A small button nose.',
            m_av_tab_mouth: 'Here you pick the expression and size of the mouth.', m_av_tab_mouth_e: 'A big smile.',
            m_av_tab_beard: 'Here you add a full beard, stubble, a mustache or a goatee.', m_av_tab_beard_e: 'Mustache and stubble.',
            m_av_tab_glasses: 'Here you add round, square or sun glasses.', m_av_tab_glasses_e: 'Square glasses.',
            m_av_tab_clothes: 'Here you change the neckline, color and pattern of your clothes.', m_av_tab_clothes_e: 'A red striped shirt.',
            m_av_tab_head: 'Here you add a cap or beanie with its color, and earrings.', m_av_tab_head_e: 'A blue cap and earrings.',
            m_av_tab_bg: 'Here you pick the color behind your drawing.', m_av_tab_bg_e: 'Mint background, or a color you choose.',
            m_av_k_skin: 'Pick the skin tone, from the lightest to the darkest.', m_av_k_skin_e: 'The one closest to yours.',
            m_av_k_face: 'Pick the face shape: oval, round, square or long.', m_av_k_face_e: 'Round face.',
            m_av_k_age: 'Pick how many wrinkles the drawing has: none, a few or many.', m_av_k_age_e: 'A few wrinkles for a mature look.',
            m_av_k_freckles: 'Turns freckles on or off.', m_av_k_freckles_e: 'Freckles on the cheeks and nose.',
            m_av_k_blush: 'Turns the blush on the cheeks on or off.', m_av_k_blush_e: 'Rosy cheeks.',
            m_av_k_hair: 'Pick the hairstyle. Each little drawing shows how it would look on your face.', m_av_k_hair_e: 'Bun, braid, buzz cut or bald.',
            m_av_k_hairColor: 'Pick the hair color. Eyebrows, beard and mustache use it too.', m_av_k_hairColor_e: 'Dark brown.',
            m_av_k_grays: 'Move the bar to give the hair more or less gray.', m_av_k_grays_e: 'In the middle: some gray hairs.',
            m_av_k_eyes: 'Pick the shape of the eyes.', m_av_k_eyes_e: 'Smiling eyes.',
            m_av_k_eyeColor: 'Pick the eye color. It only shows with round or almond eyes.', m_av_k_eyeColor_e: 'Green eyes.',
            m_av_k_eyeGap: 'Move the bar to bring the eyes closer or push them apart.', m_av_k_eyeGap_e: 'Wider apart for a more open face.',
            m_av_k_eyeS: 'Move the bar to make the eyes smaller or bigger.', m_av_k_eyeS_e: 'A little bigger.',
            m_av_k_brows: 'Pick the shape of the eyebrows.', m_av_k_brows_e: 'Arched eyebrows.',
            m_av_k_browW: 'Move the bar to make the eyebrows thinner or thicker.', m_av_k_browW_e: 'Thick, for a strong look.',
            m_av_k_nose: 'Pick the shape of the nose.', m_av_k_nose_e: 'Long nose.',
            m_av_k_noseS: 'Move the bar to make the nose smaller or bigger.', m_av_k_noseS_e: 'Smaller for a softer face.',
            m_av_k_mouth: 'Pick the expression of the mouth.', m_av_k_mouth_e: 'Smirk.',
            m_av_k_mouthS: 'Move the bar to make the mouth smaller or bigger.', m_av_k_mouthS_e: 'Bigger for a wide smile.',
            m_av_k_beard: 'Pick a full beard, stubble, a mustache or a goatee. They use your hair color.', m_av_k_beard_e: 'Goatee.',
            m_av_k_glasses: 'Pick whether it wears glasses and which kind.', m_av_k_glasses_e: 'Sunglasses.',
            m_av_k_collar: 'Pick the neckline of the clothes: V, round or shirt.', m_av_k_collar_e: 'Shirt collar.',
            m_av_k_clothes: 'Pick the color of the clothes.', m_av_k_clothes_e: 'Red, or a color you choose.',
            m_av_k_pattern: 'Pick whether the clothes are plain or striped.', m_av_k_pattern_e: 'Stripes.',
            m_av_k_hat: 'Pick a cap, a beanie or nothing on the head.', m_av_k_hat_e: 'Cap.',
            m_av_k_hatColor: 'Pick the color of the cap or beanie.', m_av_k_hatColor_e: 'Teal.',
            m_av_k_earrings: 'Turns earrings on or off.', m_av_k_earrings_e: 'Golden earrings.',
            m_av_k_bg: 'Pick the color behind your drawing.', m_av_k_bg_e: 'Night, so light hair stands out.',
            m_av_k_own: 'Opens the picker so you can choose ANY color. Choosing one from the list removes your own.', m_av_k_own_e: 'An exact violet for the hair.',
            m_av_start_build: 'Goes into the builder to make your avatar trait by trait, with samples. If you already have an avatar, it opens the way you left it.', m_av_start_build_e: 'Change only the hairstyle of your usual avatar.',
            m_av_start_photo: 'Choose or take a photo of yourself. Your phone reads the skin, hair, clothes and background colors and uses them as a starting point. The photo is not uploaded or saved.', m_av_start_photo_e: 'Start from a selfie and then choose the hairstyle yourself.',
            m_av_look: 'Replaces the whole drawing with a ready-made look (hairstyle, clothes, features and background). It keeps your skin tone and you can keep editing it. “Undo” brings your avatar back.', m_av_look_e: 'The “Formal” look: shirt, square glasses and a gray background.',
            m_av_tab_looks: 'The ready-made looks are here to start from: tap one and keep changing whatever you like.', m_av_tab_looks_e: 'Casual: long hair, freckles and a big smile.',
            m_av_ov: 'Moves the oval or changes its size, a little at a time. You can also drag it with your finger over the photo.', m_av_ov_e: 'Make it bigger until it hugs your face.',
            m_av_ov_canvas: 'Your photo with the guide oval. Drag the oval with your finger until it sits on your face; with a keyboard, use the arrows and + or −.', m_av_ov_canvas_e: 'Forehead and cheeks inside the oval, and the top of the head just above it.',
            m_av_photo_other: 'Swaps the photo for another one. The previous one is forgotten.', m_av_photo_other_e: 'The first one came out blurry: choose another.',
            m_av_photo_go: 'Uses the colors we read as a starting point and opens the editor. You can change all of them. “Undo” removes them.', m_av_photo_go_e: 'Keep the skin tone and hair color that were read.',
            m_av_photo_guide: 'Does the same as “Use these colors” and also leaves your photo semi-transparent over the drawing so you can compare and adjust by hand.', m_av_photo_guide_e: 'To adjust the hair length while looking at your photo.',
            m_av_photo_only: 'Keeps your colors as they are and only lines up your photo as a guide over the drawing.', m_av_photo_only_e: 'You moved the oval and only want the guide to line up.',
            m_av_photo_back: 'Goes back one step. The photo is forgotten if you were not going to use it.', m_av_photo_back_e: 'You changed your mind and prefer to build it yourself.',
            m_av_guide: 'Shows or hides your photo, semi-transparent, over the preview so you can compare. It only lives on this screen: it is not saved.', m_av_guide_e: 'Check whether the eye spacing looks like your photo.',
            m_av_mix: 'Move the bar to see more of your avatar (left) or more of your photo (right).', m_av_mix_e: 'In the middle you see both at once.',
            m_av_guide_adjust: 'Goes back to the oval to line your photo up with the drawing again.', m_av_guide_adjust_e: 'The guide is out of line.',
            m_av_guide_drop: 'Removes your photo from this screen. Your avatar does not change.', m_av_guide_drop_e: 'You no longer need it and prefer not to have it on screen.',
        },
    };
    for (const code of ['es', 'en']) for (const group of Object.keys(NAMES[code])) NAMES[code][group].forEach((name, i) => { TEXTS[code][`av_${group}_${i}`] = name; });

    // ---- el dibujo (viewBox 200×200; los colores van escritos en el propio SVG para poder pasarlo a un lienzo) ----
    // Peinado por número: 0 Corto, 1 Largo, 2 Rizado, 3 Chongo, 4 Alto, 5 Sin pelo (los de siempre) · 6 Flequillo, 7 Afro, 8 Pixie, 9 Ondulado, 10 Trenza, 11 Rapado
    const HAIR_BACK = {
        1: (h) => `<path d="M58 88 C50 40 80 30 100 30 C124 30 152 40 142 88 L150 158 C134 164 128 150 130 130 L70 130 C72 150 66 164 50 158 Z" fill="${h}"/>`,
        3: (h) => `<circle cx="100" cy="26" r="15" fill="${h}"/>`,
        7: (h) => `<g fill="${h}"><ellipse cx="100" cy="60" rx="53" ry="42"/><circle cx="52" cy="74" r="14"/><circle cx="148" cy="74" r="14"/></g>`,
        9: (h) => `<path d="M58 88 C50 40 80 30 100 30 C124 30 152 40 142 88 L152 150 C146 160 138 150 134 156 C128 164 120 150 114 140 L86 140 C80 150 72 164 66 156 C62 150 54 160 48 150 Z" fill="${h}"/>`,
        10: (h) => `<path d="M136 100 C154 112 150 134 144 150 C140 164 148 172 142 188" stroke="${h}" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="143" cy="172" r="4.2" fill="#E0457B"/>`,
    };
    const HAIR_FRONT = {
        0: (h) => `<path d="M62 86 C56 50 80 36 100 36 C122 36 146 50 138 86 C134 70 122 60 100 60 C78 60 66 70 62 86Z" fill="${h}"/>`,
        1: (h) => `<path d="M62 88 C58 54 80 40 100 40 C122 40 142 54 138 88 C132 66 116 58 96 60 C80 62 68 70 62 88Z" fill="${h}"/>`,
        2: (h) => `<g fill="${h}"><circle cx="66" cy="62" r="17"/><circle cx="84" cy="46" r="18"/><circle cx="106" cy="42" r="18"/><circle cx="127" cy="52" r="17"/><circle cx="138" cy="72" r="14"/><circle cx="62" cy="82" r="11"/><circle cx="141" cy="90" r="9"/></g>`,
        3: (h) => `<path d="M62 86 C56 50 80 38 100 38 C122 38 146 50 138 86 C134 70 122 62 100 62 C78 62 66 70 62 86Z" fill="${h}"/>`,
        4: (h) => `<path d="M60 86 C50 40 84 18 112 22 C142 26 148 56 140 86 C134 66 120 58 100 58 C82 58 68 66 60 86Z" fill="${h}"/>`,
        6: (h) => `<path d="M60 84 C54 46 80 32 100 32 C124 32 148 46 140 84 C136 74 130 70 126 66 C108 74 88 74 74 66 C70 70 64 74 60 84Z" fill="${h}"/>`,
        7: (h) => `<path d="M64 80 C62 62 80 54 100 54 C120 54 138 62 136 80 C130 68 118 62 100 62 C82 62 70 68 64 80Z" fill="${h}"/>`,
        8: (h) => `<path d="M62 86 C54 48 84 32 106 34 C134 38 146 58 138 86 C134 70 124 58 108 58 C96 66 76 66 62 86Z" fill="${h}"/>`,
        9: (h) => `<path d="M62 88 C58 54 80 40 100 40 C122 40 142 54 138 88 C132 66 116 58 96 60 C80 62 68 70 62 88Z" fill="${h}"/>`,
        10: (h) => `<path d="M62 86 C56 50 80 36 100 36 C122 36 146 50 138 86 C134 70 122 60 100 60 C78 60 66 70 62 86Z" fill="${h}"/>`,
        11: (h) => `<path d="M63 84 C60 52 80 44 100 44 C120 44 140 52 137 84 C134 66 120 56 100 56 C80 56 66 66 63 84Z" fill="${h}" opacity=".75"/>`,
    };
    const EAR = [63, 59, 62, 66];                     // dónde van las orejas según la forma de la cara
    const num = (x) => String(Math.round(x * 100) / 100);
    const scaleOf = (v) => (v + 15) / 20;             // 0..10 → .75..1.25 (5 = 1: tamaño de siempre)
    const BEARD_PATH = 'M63 98 C62 132 80 146 100 146 C120 146 138 132 137 98 C132 116 120 122 100 122 C80 122 68 116 63 98Z';
    const own = (cfg, key) => (typeof cfg[key] === 'string' && /^#[0-9a-f]{6}$/i.test(cfg[key]) ? cfg[key].toLowerCase() : '');
    // Si `vb` trae un recorte (miniaturas e íconos), el fondo se estira para cubrir lo que sobre del dibujo
    function svg(cfg, size, vb) {
        const c = Object.assign({}, CLASSIC, cfg);
        const skin = SKINS[c.skin][0]; const shade = SKINS[c.skin][1];
        const hair = own(c, 'hairOwn') || HAIRS[c.hairColor];
        const clothes = own(c, 'clothesOwn') || CLOTHES[c.clothes];
        const bg = own(c, 'bgOwn') || BGS[c.bg];
        const back = HAIR_BACK[c.hair]; const front = HAIR_FRONT[c.hair];
        const ex = EAR[c.face] || 63;
        const gray = c.grays ? `opacity="${num(c.grays * 0.08)}"` : '';
        const g = (c.eyeGap - 5) * 1.2;               // cuánto se abren los ojos hacia cada lado (0 = como siempre)
        const es = scaleOf(c.eyeS);
        let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb || '0 0 200 200'}"${size ? ` width="${size}" height="${size}"` : ''}>`;
        o += vb ? `<rect x="-60" y="-60" width="320" height="320" fill="${bg}"/>` : `<rect width="200" height="200" fill="${bg}"/>`;
        o += back ? back(hair) : '';
        if (back && gray) o += `<g ${gray}>${back('#D5D8DD')}</g>`;
        o += `<rect x="86" y="112" width="28" height="38" rx="10" fill="${shade}"/>`;
        o += `<path d="M24 204 C24 158 60 142 100 142 C140 142 176 158 176 204 Z" fill="${clothes}"/>`;
        if (c.pattern === 1) o += '<g stroke="#ffffff" stroke-opacity=".35" stroke-width="5"><path d="M40 172 H160 M34 184 H166 M30 196 H170"/></g>';
        if (c.collar === 0) o += `<path d="M84 144 L100 166 L116 144 Z" fill="${shade}"/>`;
        else if (c.collar === 1) o += `<path d="M82 144 Q100 164 118 144 Z" fill="${shade}"/>`;
        else o += `<path d="M88 144 L100 160 L112 144Z" fill="${shade}"/><path d="M82 143 L100 166 L88 174 L72 154Z" fill="#fff"/><path d="M118 143 L100 166 L112 174 L128 154Z" fill="#fff"/>`;
        // cara y orejas
        if (c.face === 0) o += `<ellipse cx="100" cy="88" rx="37" ry="43" fill="${skin}"/>`;
        else if (c.face === 1) o += `<ellipse cx="100" cy="90" rx="41" ry="40" fill="${skin}"/>`;
        else if (c.face === 2) o += `<rect x="62" y="46" width="76" height="86" rx="28" fill="${skin}"/>`;
        else o += `<ellipse cx="100" cy="90" rx="34" ry="47" fill="${skin}"/>`;
        o += `<circle cx="${ex}" cy="92" r="7" fill="${skin}"/><circle cx="${200 - ex}" cy="92" r="7" fill="${skin}"/>`;
        if (c.earrings) o += `<g fill="none" stroke="#E2B13C" stroke-width="1.9"><circle cx="${ex}" cy="104" r="3.3"/><circle cx="${200 - ex}" cy="104" r="3.3"/></g>`;
        // barba (va debajo de ojos y boca)
        if (c.beard === 1) o += `<path d="${BEARD_PATH}" fill="${hair}"/>`;
        else if (c.beard === 2) o += `<path d="${BEARD_PATH}" fill="${hair}" opacity=".32"/>`;
        if (c.blush) o += '<ellipse cx="76" cy="104" rx="7" ry="4" fill="#F08A9B" opacity=".38"/><ellipse cx="124" cy="104" rx="7" ry="4" fill="#F08A9B" opacity=".38"/>';
        if (c.freckles) o += `<g fill="${shade}"><circle cx="77" cy="102" r="1.2"/><circle cx="83" cy="105" r="1.2"/><circle cx="88" cy="101" r="1.1"/><circle cx="112" cy="101" r="1.1"/><circle cx="117" cy="105" r="1.2"/><circle cx="123" cy="102" r="1.2"/><circle cx="96" cy="99" r="1"/><circle cx="104" cy="99" r="1"/></g>`;
        if (c.age) o += `<g stroke="${shade}" stroke-width="${c.age === 2 ? 1.6 : 1.3}" fill="none" stroke-linecap="round"><path d="M80 68 Q100 63 120 68"/>${c.age === 2 ? '<path d="M84 73 Q100 69 116 73"/><path d="M71 98 Q69 103 72 108"/><path d="M129 98 Q131 103 128 108"/>' : ''}<path d="M85 112 Q82 118 86 125"/><path d="M115 112 Q118 118 114 125"/></g>`;
        // ojos
        for (const cx of [85 - g, 115 + g]) {
            const X = num(cx);
            if (c.eyes === 0) o += `<circle cx="${X}" cy="92" r="${num(3.6 * es)}" fill="#1d1d22"/>`;
            else if (c.eyes === 1) o += `<ellipse cx="${X}" cy="92" rx="${num(6.2 * es)}" ry="${num(5.6 * es)}" fill="#fff"/><circle cx="${X}" cy="92" r="${num(3.7 * es)}" fill="${EYE_COLORS[c.eyeColor]}"/><circle cx="${X}" cy="92" r="${num(1.7 * es)}" fill="#15151a"/><circle cx="${num(cx + 1.3 * es)}" cy="${num(92 - 1.4 * es)}" r="${num(es)}" fill="#fff"/>`;
            else if (c.eyes === 2) o += `<path d="M${num(cx - 7 * es)} 92 Q${X} ${num(92 - 7 * es)} ${num(cx + 7 * es)} 92 Q${X} ${num(92 + 6 * es)} ${num(cx - 7 * es)} 92Z" fill="#fff"/><circle cx="${X}" cy="92" r="${num(3.3 * es)}" fill="${EYE_COLORS[c.eyeColor]}"/><circle cx="${X}" cy="92" r="${num(1.5 * es)}" fill="#15151a"/><path d="M${num(cx - 8 * es)} 92.5 Q${X} ${num(92 - 8 * es)} ${num(cx + 8 * es)} 92.5" stroke="#2a2018" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
            else o += `<path d="M${num(cx - 6 * es)} 94 Q${X} ${num(94 - 8 * es)} ${num(cx + 6 * es)} 94" stroke="#1d1d22" stroke-width="3" fill="none" stroke-linecap="round"/>`;
        }
        // cejas (siguen a los ojos cuando se juntan o se separan)
        const bw = num([3, 4.6, 3.2][c.brows] * scaleOf(c.browW));
        const lb = c.brows === 2 ? 'M76 84 Q84 73 94 80' : 'M77 82 Q85 77 93 81';
        const rb = c.brows === 2 ? 'M106 80 Q116 73 124 84' : 'M107 81 Q115 77 123 82';
        o += `<path d="${lb}"${g ? ` transform="translate(${num(-g)} 0)"` : ''} stroke="${hair}" stroke-width="${bw}" fill="none" stroke-linecap="round"/><path d="${rb}"${g ? ` transform="translate(${num(g)} 0)"` : ''} stroke="${hair}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;
        // nariz y boca
        const nose = c.nose === 0 ? `<path d="M100 96 Q96 106 101 108" stroke="${shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
            : c.nose === 1 ? `<path d="M100 90 Q94 108 100 111 M95 111 Q100 114 105 111" stroke="${shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
                : `<path d="M94 108 Q100 113 106 108" stroke="${shade}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
        o += c.noseS === 5 ? nose : `<g transform="translate(100 102) scale(${num(scaleOf(c.noseS))}) translate(-100 -102)">${nose}</g>`;
        if (c.beard === 3) o += `<path d="M85 112 Q93 105 100 109 Q107 105 115 112 Q107 114 100 113 Q93 114 85 112Z" fill="${hair}"/>`;
        const mouth = c.mouth === 0 ? '<path d="M89 115 Q100 125 111 115" stroke="#7a2e2e" stroke-width="3" fill="none" stroke-linecap="round"/>'
            : c.mouth === 1 ? '<path d="M88 114 Q100 132 112 114 Z" fill="#7a2e2e"/><path d="M90.5 114.5 Q100 119 109.5 114.5 L109 117.5 Q100 121 91 117.5Z" fill="#fff"/>'
                : c.mouth === 2 ? '<path d="M91 118 H109" stroke="#7a2e2e" stroke-width="3" stroke-linecap="round"/>'
                    : '<path d="M90 119 Q102 121 111 113" stroke="#7a2e2e" stroke-width="3" fill="none" stroke-linecap="round"/>';
        o += c.mouthS === 5 ? mouth : `<g transform="translate(100 118) scale(${num(scaleOf(c.mouthS))}) translate(-100 -118)">${mouth}</g>`;
        if (c.beard === 4) o += `<path d="M91 125 Q100 142 109 125 Q100 130 91 125Z" fill="${hair}"/>`;
        // pelo del frente (y canas encima)
        o += front ? front(hair) : '';
        if (front && gray) o += `<g ${gray}>${front('#D5D8DD')}</g>`;
        // lentes
        if (c.glasses === 1) o += '<g fill="none" stroke="#23262c" stroke-width="3"><circle cx="85" cy="92" r="11"/><circle cx="115" cy="92" r="11"/><path d="M96 92 H104 M74 90 L64 88 M126 90 L136 88"/></g>';
        else if (c.glasses === 2) o += '<g fill="none" stroke="#23262c" stroke-width="3"><rect x="73" y="82" width="24" height="20" rx="5"/><rect x="103" y="82" width="24" height="20" rx="5"/><path d="M97 91 H103 M73 89 L64 87 M127 89 L136 87"/></g>';
        else if (c.glasses === 3) o += '<g stroke="#23262c" stroke-width="3"><circle cx="85" cy="92" r="11" fill="#1b1d22" fill-opacity=".86"/><circle cx="115" cy="92" r="11" fill="#1b1d22" fill-opacity=".86"/><path d="M96 91 H104 M74 90 L64 88 M126 90 L136 88" fill="none"/></g>';
        // gorra o gorro (encima de todo)
        const hc = HAT_COLORS[c.hatColor];
        if (c.hat === 1) o += `<path d="M60 76 C58 38 82 28 100 28 C120 28 142 38 140 76 Z" fill="${hc}"/><path d="M58 76 Q100 86 158 76 Q156 88 100 88 Q70 88 58 76Z" fill="${hc}"/><path d="M58 76 Q100 86 158 76" stroke="#000" stroke-opacity=".18" stroke-width="2" fill="none"/>`;
        else if (c.hat === 2) o += `<path d="M60 74 C58 34 82 26 100 26 C120 26 142 34 140 74 Z" fill="${hc}"/><rect x="57" y="64" width="86" height="15" rx="7" fill="${hc}"/><rect x="57" y="64" width="86" height="15" rx="7" fill="#000" fill-opacity=".14"/><circle cx="100" cy="22" r="8" fill="${hc}"/>`;
        return `${o}</svg>`;
    }
    const svgUrl = (cfg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(cfg, OUT))}`;
    // El dibujo pasa a un PNG de 512×512 (el lado que guarda el servidor): sin recortar ni subir de tamaño nada
    function toPng(cfg) {
        return new Promise((resolve, reject) => {
            const bad = () => { const err = new Error('draw'); err.code = 'AVATAR_DRAW'; reject(err); };
            const img = new Image();
            img.onload = () => {
                try {
                    const cv = document.createElement('canvas'); cv.width = OUT; cv.height = OUT;
                    cv.getContext('2d').drawImage(img, 0, 0, OUT, OUT);
                    resolve(cv.toDataURL('image/png'));
                } catch { bad(); }
            };
            img.onerror = bad;
            img.src = svgUrl(cfg);
        });
    }
    const pick = (n) => Math.floor(Math.random() * n);
    const chance = (p) => Math.random() < p;
    const randomCfg = (keep) => {
        const r = { skin: pick(OPTIONS.skin), hair: pick(OPTIONS.hair), hairColor: pick(OPTIONS.hairColor), clothes: pick(OPTIONS.clothes), bg: pick(OPTIONS.bg), glasses: chance(0.3) ? 1 + pick(3) : 0, beard: chance(0.28) ? 1 + pick(4) : 0,
            face: pick(OPTIONS.face), eyes: 1 + pick(3), eyeColor: pick(OPTIONS.eyeColor), brows: pick(OPTIONS.brows), browW: 3 + pick(5), nose: pick(OPTIONS.nose), noseS: 3 + pick(5), mouth: pick(OPTIONS.mouth), mouthS: 3 + pick(5),
            eyeGap: 3 + pick(5), eyeS: 3 + pick(5), grays: chance(0.15) ? 2 + pick(7) : 0, freckles: chance(0.15) ? 1 : 0, blush: chance(0.2) ? 1 : 0, age: chance(0.15) ? 1 + pick(2) : 0, earrings: chance(0.15) ? 1 : 0,
            collar: pick(OPTIONS.collar), pattern: chance(0.2) ? 1 : 0, hat: chance(0.12) ? 1 + pick(2) : 0, hatColor: pick(OPTIONS.hatColor) };
        if (r.beard && r.hair === 5 && chance(0.5)) r.beard = 0;
        return Object.assign(r, keep || {});
    };
    const isInt = (cfg, k) => Number.isInteger(cfg[k]) && cfg[k] >= 0 && cfg[k] < OPTIONS[k];
    // Una configuración que viene del servidor solo se usa si cada número cae en su lista (si no, se empieza de cero). Las 7 de siempre son obligatorias; las nuevas, opcionales.
    const valid = (cfg) => !!cfg && typeof cfg === 'object' && !Array.isArray(cfg)
        && OLD_KEYS.every((k) => isInt(cfg, k))
        && Object.keys(cfg).every((k) => KEYS.includes(k) || OWN_KEYS.includes(k))
        && KEYS.every((k) => cfg[k] === undefined || isInt(cfg, k))
        && OWN_KEYS.every((k) => cfg[k] === undefined || (typeof cfg[k] === 'string' && /^#[0-9a-f]{6}$/i.test(cfg[k])));

    // ---- PIEZA 2 · «Partir de mi foto» (Daniel, 2026-12-22): TODO pasa en el celular; la foto se lee, sirve de guía y se olvida ----
    const MAX_PHOTO = 12 * 1024 * 1024;               // una foto más pesada que esto no se abre
    const READ_SIDE = 320;                            // la foto se reduce a este lado largo para leerla (y para dibujar la guía)
    const FACE_A = 37; const FACE_B = 43; const FACE_CX = 100; const FACE_CY = 88;   // la cara del dibujo es una elipse de 37×43 centrada en (100, 88)
    const MIN_PX = 24;                                // con menos puntos que esto una zona «no se pudo leer»
    const OWN_FAR = 20;                               // desde esta distancia de color (ΔE en Lab) ningún color de la lista se parece y se ofrece «Color propio»
    // zonas que se miden, en unidades del dibujo (200×200) con el óvalo puesto sobre la cara: mejillas y frente, arriba de la cabeza y el pecho
    const ZONES = { skin: [[70, 98, 84, 110], [116, 98, 130, 110], [90, 60, 110, 67]], hair: [[84, 28, 116, 42]], clothes: [[76, 156, 124, 188]] };
    const BG_ZONES = [[0, 0.04, 0.07, 0.6], [0.93, 0.04, 1, 0.6]];   // el fondo: los bordes de la foto (fracciones del ancho y del alto)
    const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const rgb2hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
    function lab(c) {                                 // sRGB → CIE Lab (D65)
        const f = (v) => { const u = v / 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
        const r = f(c[0]); const g = f(c[1]); const b = f(c[2]);
        const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047; const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175; const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
        const q = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
        const fx = q(x); const fy = q(y); const fz = q(z);
        return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
    }
    const deltaE = (a, b) => { const p = lab(a); const q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
    const median = (arr) => { const v = arr.slice().sort((a, b) => a - b); const m = v.length; return m % 2 ? v[(m - 1) / 2] : (v[m / 2 - 1] + v[m / 2]) / 2; };
    const initOv = (w, h) => ({ cx: w / 2, cy: h * 0.42, a: Math.min(w, h) * 0.26 });   // el óvalo empieza en el centro, un poco arriba
    function clampOv(ov, w, h) { const m = Math.min(w, h); ov.a = Math.max(m * 0.07, Math.min(m * 0.48, ov.a)); ov.cx = Math.max(0, Math.min(w, ov.cx)); ov.cy = Math.max(0, Math.min(h, ov.cy)); }
    function collect(img, x0, y0, x1, y1, into) {     // junta los puntos (con color) de un rectángulo de la foto; lo que cae fuera no cuenta
        const ax = Math.max(0, Math.floor(Math.min(x0, x1))); const bx = Math.min(img.w - 1, Math.ceil(Math.max(x0, x1)));
        const ay = Math.max(0, Math.floor(Math.min(y0, y1))); const by = Math.min(img.h - 1, Math.ceil(Math.max(y0, y1)));
        for (let y = ay; y <= by; y += 1) for (let x = ax; x <= bx; x += 1) {
            const i = (y * img.w + x) * 4; if (img.data[i + 3] < 128) continue;
            into.r.push(img.data[i]); into.g.push(img.data[i + 1]); into.b.push(img.data[i + 2]);
        }
    }
    const medianRgb = (into) => (into.r.length >= MIN_PX ? [median(into.r), median(into.g), median(into.b)] : null);   // la mediana de cada canal aguanta un lente, un mechón o una sombra
    // img = { w, h, data } (RGBA, como getImageData) y ov = { cx, cy, a } (el óvalo en puntos de la foto: a es su semieje horizontal)
    function readZones(img, ov) {
        const k = FACE_A / ov.a; const out = {};
        for (const key of Object.keys(ZONES)) {
            const into = { r: [], g: [], b: [] };
            for (const z of ZONES[key]) collect(img, ov.cx + (z[0] - FACE_CX) / k, ov.cy + (z[1] - FACE_CY) / k, ov.cx + (z[2] - FACE_CX) / k, ov.cy + (z[3] - FACE_CY) / k, into);
            out[key] = medianRgb(into);
        }
        const into = { r: [], g: [], b: [] };
        for (const z of BG_ZONES) collect(img, z[0] * img.w, z[1] * img.h, z[2] * img.w, z[3] * img.h, into);
        out.bg = medianRgb(into);
        return out;
    }
    // Cada color leído se cambia al MÁS PARECIDO de la lista del editor; si ninguno se parece (ΔE > OWN_FAR) y el rasgo admite color propio, queda el color leído como «Color propio»
    function mapColors(read) {
        const items = {};
        for (const [zone, key] of [['skin', 'skin'], ['hair', 'hairColor'], ['clothes', 'clothes'], ['bg', 'bg']]) {
            const c = read[zone]; if (!c) { items[zone] = null; continue; }
            const list = PALETTES[key].map((p) => (Array.isArray(p) ? p[0] : p));
            let bi = 0; let bd = Infinity;
            list.forEach((h, i) => { const d = deltaE(c, hex2rgb(h)); if (d < bd) { bd = d; bi = i; } });
            const own = OWN_OF[key] && bd > OWN_FAR ? rgb2hex(c) : '';
            items[zone] = { key, idx: bi, de: Math.round(bd * 10) / 10, own, hex: own || list[bi], rgb: c.map((v) => Math.round(v)) };
        }
        return items;
    }
    // ---- PIEZA 3 · LOOKS: tres recetas completas con opciones que ya existen; aplicar uno conserva el tono de piel ----
    const LOOKS = [
        Object.assign({}, FRESH, CLASSIC, { hair: 0, hairColor: 0, clothes: 0, bg: 0, glasses: 0, beard: 0 }),                                                                                         // Clásico: el aspecto de siempre
        Object.assign({}, FRESH, { hair: 0, hairColor: 1, clothes: 7, bg: 5, glasses: 2, beard: 0, collar: 2, eyes: 1, eyeColor: 1, brows: 1, mouth: 0 }),                                               // Formal: camisa, pelo corto y lentes
        Object.assign({}, FRESH, { hair: 1, hairColor: 7, clothes: 9, bg: 1, glasses: 0, beard: 0, collar: 1, eyes: 2, eyeColor: 2, brows: 2, mouth: 1, mouthS: 6, freckles: 1, blush: 1, pattern: 1 }),   // Casual: pelo largo, pecas y gran sonrisa
    ];
    const lookCfg = (i, keep) => Object.assign({}, LOOKS[i], { skin: keep && Number.isInteger(keep.skin) ? keep.skin : LOOKS[i].skin });

    // Recorte de cada miniatura (un cuadrado del dibujo de 200×200 donde se ve ese rasgo)
    const CROP = { face: '30 14 140 140', hair: '24 10 152 152', eyes: '62 54 76 76', brows: '62 42 76 76', nose: '70 70 60 60', mouth: '68 88 64 64', beard: '46 56 108 108', glasses: '56 50 88 88', collar: '50 84 100 100', hat: '30 0 140 140' };
    // Recorte del ícono de cada apartado (el dibujo de la propia persona) y lo que se fuerza para que el ícono se reconozca
    const TAB_ICON = { face: ['40 24 120 120', { hat: 0 }], hair: ['30 6 140 140', { hat: 0 }], eyes: ['62 54 76 76', {}], brows: ['62 42 76 76', {}], nose: ['70 70 60 60', {}], mouth: ['68 88 64 64', {}], beard: ['46 56 108 108', { beard: 1 }],
        glasses: ['56 50 88 88', { glasses: 1 }], clothes: ['40 90 120 120', {}], head: ['30 0 140 140', { hat: 1 }], bg: ['0 0 200 200', {}] };
    const ICON = {
        undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
        redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/></svg>',
        dice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/></svg>',
        camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
        build: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg>',
        sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    };

    window.MiAvatar = function MiAvatar(H) {
        const { S, T, esc, api, fail, errText, toast, render, root, person, addTexts } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);

        let st = null;                                    // el constructor abierto: { cfg, busy, tab, undo, redo, dragging }
        let job = 0;               // dibujo pendiente (un solo cuadro por vez)
        const byId = (id) => document.getElementById(id);
        const saved = () => { const p = person(); return p && valid(p.avatarCfg) ? p.avatarCfg : null; };
        // un avatar de antes se abre con su aspecto de siempre (lo que le falta toma el aspecto clásico); uno nuevo empieza con los rasgos bonitos
        const startCfg = () => { const s = saved(); return s ? Object.assign({}, CLASSIC, s) : Object.assign({}, FRESH); };
        const cfg = () => Object.assign({}, st ? st.cfg : startCfg());
        const name = (group, i) => T(`av_${group}_${i}`);
        const label = (key) => T(`av${key[0].toUpperCase()}${key.slice(1)}`);
        const ownOf = (key) => (typeof st.cfg[OWN_OF[key]] === 'string' ? st.cfg[OWN_OF[key]] : '');

        const button = () => `<button type="button" class="mi-btn small ghost" data-act="av-open">${esc(T('avBtn'))}</button>`;

        // ---- piezas del constructor ----
        const colorOf = (key, i) => { const p = PALETTES[key][i]; return Array.isArray(p) ? p[0] : p; };
        const swatches = (key) => {
            const order = ORDERS[key] || PALETTES[key].map((_, i) => i);
            const ownKey = OWN_OF[key]; const ownHex = ownKey ? ownOf(key) : '';
            const presets = order.map((i) => `<button type="button" class="mi-av-sw" data-act="av-set" data-key="${key}" data-value="${i}" style="background:${esc(colorOf(key, i))}" aria-pressed="${!ownHex && st.cfg[key] === i}" aria-label="${esc(`${label(key)}: ${name(key, i)}`)}"></button>`).join('');
            const mine = ownKey ? `<label class="mi-av-sw mi-av-own${ownHex ? ' on' : ''}"${ownHex ? ` style="background:${esc(ownHex)}"` : ''}><input type="color" class="mi-av-color" data-act="av-color" data-key="${ownKey}" value="${esc(ownHex || colorOf(key, st.cfg[key]))}" aria-label="${esc(ownHex ? T('avOwnOn') : T('avOwn'))}: ${esc(label(key))}"></label>` : '';
            return `<div class="mi-av-opts">${presets}${mine}</div>`;
        };
        // con gorra puesta no se vería ningún peinado: las miniaturas de la cara y del pelo se dibujan SIN gorra
        const thumbSvg = (key, i) => svg(Object.assign({}, st.cfg, key === 'hair' || key === 'face' ? { hat: 0 } : {}, { [key]: i }), 0, CROP[key]);
        const thumbs = (key) => `<div class="mi-av-ths">${Array.from({ length: OPTIONS[key] }, (_, i) => `<button type="button" class="mi-av-th" data-act="av-set" data-key="${key}" data-value="${i}" aria-pressed="${st.cfg[key] === i}" aria-label="${esc(`${label(key)}: ${name(key, i)}`)}"><span class="mi-av-ti" data-th="${key}:${i}" aria-hidden="true">${thumbSvg(key, i)}</span><span class="mi-av-tn" aria-hidden="true">${esc(name(key, i))}</span></button>`).join('')}</div>`;
        const chips = (key) => `<div class="mi-av-opts">${Array.from({ length: OPTIONS[key] }, (_, i) => `<button type="button" class="mi-av-chip" data-act="av-set" data-key="${key}" data-value="${i}" aria-pressed="${st.cfg[key] === i}">${esc(name(key, i))}</button>`).join('')}</div>`;
        const toggle = (key) => `<button type="button" class="mi-av-chip" data-act="av-toggle" data-key="${key}" aria-pressed="${st.cfg[key] === 1}">${esc(label(key))}</button>`;
        const range = (key) => `<div class="mi-av-rng"><label class="mi-label" for="mi-av-r-${key}">${esc(label(key))}</label><div class="mi-av-rng-in"><small aria-hidden="true">${esc(T(`avR_${key}_0`))}</small><input type="range" id="mi-av-r-${key}" min="0" max="10" step="1" value="${st.cfg[key]}" data-act="av-range" data-key="${key}" aria-label="${esc(label(key))}" aria-valuetext="${esc(T('avRangeVal', { n: st.cfg[key] }))}"><small aria-hidden="true">${esc(T(`avR_${key}_1`))}</small></div></div>`;
        const row = (id, lbl, body) => `<div class="mi-av-row" role="group" aria-labelledby="mi-av-l-${id}"><span class="mi-label" id="mi-av-l-${id}">${esc(lbl)}</span>${body}</div>`;
        const note = (text) => `<p class="mi-muted mi-av-note">${esc(text)}</p>`;
        const fresh = () => ({ cfg: startCfg(), busy: false, tab: 'face', undo: [], redo: [], dragging: false, step: 'start', from: 'start', photo: null, adding: false, guide: false, mix: 50, note: false });
        // looks: la miniatura es el dibujo completo con tu tono de piel
        const looksThumbs = () => `<div class="mi-av-ths">${LOOKS.map((_, i) => `<button type="button" class="mi-av-th" data-act="av-look" data-value="${i}" aria-label="${esc(`${T('avLooksTitle')}: ${name('looks', i)}`)}"><span class="mi-av-ti" aria-hidden="true">${svg(lookCfg(i, st.cfg), 0, '16 2 168 168')}</span><span class="mi-av-tn" aria-hidden="true">${esc(name('looks', i))}</span></button>`).join('')}</div>`;
        const path = (act, icon, key, sub, main) => `<button type="button" class="mi-av-path${main ? ' main' : ''}" data-act="${act}"><span class="mi-av-pic" aria-hidden="true">${icon}</span><span class="mi-av-ptx"><b>${esc(T(key))}</b><small>${esc(T(sub))}</small></span></button>`;
        // la foto como guía: va ENCIMA del dibujo, con la mezcla que la persona elija (0 = solo el avatar, 100 = solo la foto); nunca entra en el PNG que se guarda
        const guideImg = () => (st.guide && st.photo && st.photo.guideUrl ? `<img class="mi-av-guide" id="mi-av-gimg" src="${st.photo.guideUrl}" alt="" style="opacity:${st.mix / 100}">` : '');
        const mixRow = () => `<div class="mi-av-mix"><small aria-hidden="true">${esc(T('avMixAvatar'))}</small><input type="range" id="mi-av-mix" min="0" max="100" step="5" value="${st.mix}" data-act="av-mix" aria-label="${esc(T('avMix'))}" aria-valuetext="${esc(T('avMixVal', { n: st.mix }))}"><small aria-hidden="true">${esc(T('avMixPhoto'))}</small></div>`;
        const guideBar = () => `<div class="mi-av-gbar">${note(T('avGuideNote'))}<div class="mi-av-opts"><button type="button" class="mi-av-chip" data-act="av-guide-adjust">${esc(T('avGuideAdjust'))}</button><button type="button" class="mi-av-chip" data-act="av-guide-drop">${esc(T('avGuideDrop'))}</button></div></div>`;
        const READ_ROWS = [['skin', 'avReadSkin'], ['hair', 'avReadHair'], ['clothes', 'avReadClothes'], ['bg', 'avReadBg']];
        function readHtml() {
            const r = (st && st.photo && st.photo.read) || {};
            return READ_ROWS.map(([z, key]) => {
                const it = r[z];
                if (!it) return `<div class="mi-av-rd"><span class="mi-av-rsw none" aria-hidden="true">?</span><span><b>${esc(T(key))}</b><small>${esc(T('avReadNone'))}</small></span></div>`;
                return `<div class="mi-av-rd"><span class="mi-av-rsw" style="background:${esc(it.hex)}" aria-hidden="true"></span><span><b>${esc(T(key))}</b><small>${esc(it.own ? T('avReadOwn') : name(it.key, it.idx))}</small></span></div>`;
            }).join('');
        }
        const nudge = (dir, glyph, key) => `<button type="button" class="mi-av-nb" data-act="av-ov" data-dir="${dir}" aria-label="${esc(T(key))}">${glyph}</button>`;

        // Qué lleva cada apartado
        function panel(tab) { return (st.guide ? guideBar() : '') + panelBody(tab); }
        function panelBody(tab) {
            switch (tab) {
                case 'looks': return row('looks', T('avLooksTitle'), looksThumbs()) + note(T('avLooksNote')) + (st.photo ? '' : path('av-start-photo', ICON.camera, 'avAddPhoto', 'avAddPhotoSub')); // quien empezó sin foto la puede sumar aquí
                case 'face': return row('face', label('face'), thumbs('face')) + row('skin', label('skin'), swatches('skin')) + row('age', label('age'), chips('age'))
                    + row('facex', `${label('freckles')} · ${label('blush')}`, `<div class="mi-av-opts">${toggle('freckles')}${toggle('blush')}</div>`);
                case 'hair': return row('hair', label('hair'), thumbs('hair')) + row('hairColor', label('hairColor'), swatches('hairColor')) + range('grays');
                case 'eyes': return row('eyes', label('eyes'), thumbs('eyes'))
                    + (st.cfg.eyes === 1 || st.cfg.eyes === 2 ? row('eyeColor', label('eyeColor'), swatches('eyeColor')) : note(T('avEyeNote'))) + range('eyeGap') + range('eyeS');
                case 'brows': return row('brows', label('brows'), thumbs('brows')) + range('browW');
                case 'nose': return row('nose', label('nose'), thumbs('nose')) + range('noseS');
                case 'mouth': return row('mouth', label('mouth'), thumbs('mouth')) + range('mouthS');
                case 'beard': return row('beard', label('beard'), thumbs('beard')) + note(T('avBeardNote'));
                case 'glasses': return row('glasses', label('glasses'), thumbs('glasses'));
                case 'clothes': return row('collar', label('collar'), thumbs('collar')) + row('clothes', label('clothes'), swatches('clothes')) + row('pattern', label('pattern'), chips('pattern'));
                case 'head': return row('hat', label('hat'), thumbs('hat')) + (st.cfg.hat ? row('hatColor', label('hatColor'), swatches('hatColor')) : '')
                    + row('earrings', label('earrings'), `<div class="mi-av-opts">${toggle('earrings')}</div>`);
                default: return row('bg', label('bg'), swatches('bg'));
            }
        }
        const tabIcon = (tab) => { if (tab === 'looks') return ICON.sparkles; const [vb, force] = TAB_ICON[tab]; const c = Object.assign({}, st.cfg); for (const k of Object.keys(force)) if (!c[k] || force[k] === 0) c[k] = force[k]; return svg(c, 0, vb); }; // el ícono de «Barba», «Lentes» y «Cabeza» muestra su rasgo aunque aún no lo tengas; el de «Cara» y «Pelo», sin gorra
        const tabsHtml = () => `<div class="mi-av-tabs" role="tablist" aria-label="${esc(T('avTabs'))}">${TABS.map((tab) => `<button type="button" role="tab" class="mi-av-tab" id="mi-av-t-${tab}" data-act="av-tab" data-tab="${tab}" aria-selected="${st.tab === tab}" aria-controls="mi-av-panel" tabindex="${st.tab === tab ? 0 : -1}"><span class="mi-av-tic" data-ic="${tab}" aria-hidden="true">${tabIcon(tab)}</span><span>${esc(T(`avTab_${tab}`))}</span></button>`).join('')}</div>`;
        const tool = (act, ic, key, off, pressed) => `<button type="button" class="mi-av-tool" id="mi-av-${act}" data-act="av-${act}"${off ? ' aria-disabled="true"' : ''}${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${ICON[ic]}<span>${esc(T(key))}</span></button>`;

        function startHtml() {
            const keep = !!saved();
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-av mi-av-start" role="dialog" aria-modal="true" aria-labelledby="mi-av-title">
                <h2 id="mi-av-title" tabindex="-1">${esc(T('avTitle'))}</h2><p class="mi-muted mi-av-lead">${esc(T('avStartLead'))}</p>
                <div class="mi-av-paths" role="group" aria-label="${esc(T('avStartLead'))}">${path('av-start-build', ICON.build, keep ? 'avStartKeep' : 'avStartBuild', keep ? 'avStartKeepSub' : 'avStartBuildSub', true)}${path('av-start-photo', ICON.camera, 'avStartPhoto', 'avStartPhotoSub')}${path('av-start-random', ICON.dice, 'avStartRandom', 'avStartRandomSub')}</div>
                <div class="mi-av-row" role="group" aria-labelledby="mi-av-l-looks"><span class="mi-label" id="mi-av-l-looks">${esc(T('avLooksTitle'))}</span>${looksThumbs()}</div>
                <p class="mi-err" id="mi-av-err" role="alert" hidden></p>
                <div class="mi-actions"><button type="button" class="mi-btn ghost" data-act="av-cancel">${esc(T('cancel'))}</button></div></div></div>`;
        }
        function photoHtml() {
            requestAnimationFrame(() => { if (st && st.step === 'photo') { drawPhoto(); updateRead(); } });   // el lienzo se pinta cada vez que la pantalla se repinta
            const edit = st.from === 'edit';
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-av mi-av-photo" role="dialog" aria-modal="true" aria-labelledby="mi-av-title">
                <h2 id="mi-av-title" tabindex="-1">${esc(T('avPhotoTitle'))}</h2><p class="mi-muted mi-av-lead">${esc(T('avPhotoLead'))}</p>
                <div class="mi-av-ph"><canvas id="mi-av-cv" width="288" height="288" tabindex="0" role="img" aria-label="${esc(T('avPhotoCanvas'))}" data-act="av-ov-canvas"></canvas></div>
                <div class="mi-av-nudge"><div class="mi-av-ng" role="group" aria-label="${esc(T('avMove'))}"><span class="mi-av-ngl" aria-hidden="true">${esc(T('avMove'))}</span><span class="mi-av-ngb">${nudge('left', '‹', 'avMoveL')}${nudge('up', '↑', 'avMoveU')}${nudge('down', '↓', 'avMoveD')}${nudge('right', '›', 'avMoveR')}</span></div>
                    <div class="mi-av-ng" role="group" aria-label="${esc(T('avSize'))}"><span class="mi-av-ngl" aria-hidden="true">${esc(T('avSize'))}</span><span class="mi-av-ngb">${nudge('smaller', '−', 'avSmaller')}${nudge('bigger', '+', 'avBigger')}</span></div></div>
                <div class="mi-av-read" role="group" aria-labelledby="mi-av-rt"><span class="mi-label" id="mi-av-rt">${esc(T('avReadTitle'))}</span><div class="mi-av-rds" id="mi-av-read" aria-live="polite">${readHtml()}</div></div>
                <p class="mi-err" id="mi-av-err" role="alert" hidden></p>
                <div class="mi-av-stack"><button type="button" class="mi-btn block" data-act="av-photo-go">${esc(T('avPhotoGo'))}</button><button type="button" class="mi-btn block ghost" data-act="av-photo-guide">${esc(T('avPhotoGuide'))}</button>${edit ? `<button type="button" class="mi-btn block ghost" data-act="av-photo-only">${esc(T(st.adding ? 'avPhotoKeep' : 'avPhotoOnly'))}</button>` : ''}<button type="button" class="mi-btn block ghost" data-act="av-photo-other">${esc(T('avPhotoOther'))}</button><button type="button" class="mi-btn block ghost" data-act="av-photo-back">${esc(T('avPhotoBack'))}</button></div></div></div>`;
        }
        function editHtml() {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-av" role="dialog" aria-modal="true" aria-labelledby="mi-av-title">
                <div class="mi-av-stage"><h2 id="mi-av-title" tabindex="-1">${esc(T('avTitle'))}</h2>
                    <div class="mi-av-view"><div class="mi-av-big" id="mi-av-big" role="img" aria-label="${esc(T('avPreview'))}">${svg(st.cfg)}${guideImg()}</div>
                        <div class="mi-av-where"><span class="mi-av-small" id="mi-av-small" aria-hidden="true">${svg(st.cfg)}</span><span class="mi-muted">${esc(T('avTop'))}</span></div></div>
                    <div class="mi-av-tools${st.photo ? ' four' : ''}" role="group" aria-label="${esc(T('avTools'))}">${tool('undo', 'undo', 'avUndo', !st.undo.length)}${tool('redo', 'redo', 'avRedo', !st.redo.length)}${tool('random', 'dice', 'avRandom', false)}${st.photo ? tool('guide', 'camera', 'avPhotoBtn', false, st.guide) : ''}</div>
                    <div id="mi-av-mixwrap">${st.guide ? mixRow() : ''}</div>
                    <div id="mi-av-tabs">${tabsHtml()}</div></div>
                <p class="mi-muted mi-av-lead">${esc(T(st.note ? 'avFromPhoto' : 'avLead'))}</p>
                <div class="mi-av-panel" id="mi-av-panel" role="tabpanel" aria-labelledby="mi-av-t-${st.tab}" tabindex="-1">${panel(st.tab)}</div>
                <p class="mi-err" id="mi-av-err" role="alert" hidden></p>
                <div class="mi-actions"><button type="button" class="mi-btn ghost" data-act="av-cancel">${esc(T('cancel'))}</button><button type="button" class="mi-btn" id="mi-av-go" data-act="av-use">${esc(T('avUse'))}</button></div></div></div>`;
        }
        function modal(m) {
            if (m.type !== 'av-build') return '';
            if (!st) st = fresh();
            if (st.step === 'start') return startHtml();
            if (st.step === 'photo') return photoHtml();
            return editHtml();
        }

        // ---- repintar sin volver a dibujar toda la pantalla (así no se pierden el lugar ni el foco) ----
        function drawPreview() {
            if (!st) return;
            const big = byId('mi-av-big'); const small = byId('mi-av-small');
            const s = svg(st.cfg);
            if (big) big.innerHTML = s + guideImg();
            if (small) small.innerHTML = s;
        }
        function drawIcons() {
            if (!st) return;
            root.querySelectorAll('.mi-av [data-ic]').forEach((el) => { el.innerHTML = tabIcon(el.dataset.ic); });
        }
        function drawTools() {
            const u = byId('mi-av-undo'); const r = byId('mi-av-redo');
            if (u) { if (st.undo.length) u.removeAttribute('aria-disabled'); else u.setAttribute('aria-disabled', 'true'); }
            if (r) { if (st.redo.length) r.removeAttribute('aria-disabled'); else r.setAttribute('aria-disabled', 'true'); }
        }
        function drawPanel(focus) {
            const p = byId('mi-av-panel'); if (!p || !st) return;
            p.innerHTML = panel(st.tab);
            p.setAttribute('aria-labelledby', `mi-av-t-${st.tab}`);
            if (focus) { const f = p.querySelector(`[data-act="${focus.act}"][data-key="${focus.key}"]${focus.value !== undefined ? `[data-value="${focus.value}"]` : ''}`); if (f && f.focus) f.focus({ preventScroll: true }); }
        }
        function drawTabs() {
            root.querySelectorAll('.mi-av [role="tab"]').forEach((b) => { const on = b.dataset.tab === st.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
        }
        // las miniaturas y los íconos se repintan EN SU LUGAR (sin cambiar el panel): así no se pierden el foco ni el lugar donde ibas
        function drawThumbs() {
            if (!st) return;
            root.querySelectorAll('.mi-av-ti[data-th]').forEach((el) => { const [k, i] = el.dataset.th.split(':'); el.innerHTML = thumbSvg(k, Number(i)); });
        }
        // mientras se arrastra una barra solo se repinta el dibujo grande, y una sola vez por cuadro de pantalla
        function paintLater() {
            if (job) return;
            job = requestAnimationFrame(() => { job = 0; drawPreview(); });
        }
        function changed(focus) { drawPanel(focus); drawTools(); drawPreview(); drawIcons(); }
        const snap = () => { st.undo.push(Object.assign({}, st.cfg)); if (st.undo.length > UNDO_MAX) st.undo.shift(); st.redo = []; };

        function open() {
            st = fresh();
            S.modal = { type: 'av-build' }; render();
            const title = byId('mi-av-title'); if (title) title.focus();
        }
        function close() { st = null; S.modal = null; render(); }   // al cerrar se suelta todo lo que se tenía en memoria, la foto incluida
        // ---- pasos nuevos: la hoja de tres caminos, la foto y los looks ----
        function go(step, tab) {
            if (!st) return;
            st.step = step; if (tab) st.tab = tab;
            render();
            const title = byId('mi-av-title'); if (title) title.focus();
        }
        let fileEl = null;
        function pickFile() {                              // un solo selector: en el celular ofrece la galería y la cámara
            if (!fileEl) {
                fileEl = document.createElement('input'); fileEl.type = 'file'; fileEl.accept = 'image/*'; fileEl.hidden = true; fileEl.tabIndex = -1; fileEl.setAttribute('aria-hidden', 'true');
                fileEl.addEventListener('change', () => { const f = fileEl.files && fileEl.files[0]; fileEl.value = ''; if (f) onFile(f); });
                document.body.appendChild(fileEl);
            }
            fileEl.click();
        }
        function loadImage(file) {                        // sin blob: (la página no lo deja): createImageBitmap, o FileReader + Image
            return new Promise((resolve, reject) => {
                const bad = () => { const e = new Error('read'); e.code = 'PHOTO_READ'; reject(e); };
                const viaReader = () => { const fr = new FileReader(); fr.onload = () => { const img = new Image(); img.onload = () => resolve({ src: img, w: img.naturalWidth, h: img.naturalHeight }); img.onerror = bad; img.src = fr.result; }; fr.onerror = bad; fr.readAsDataURL(file); };
                if (typeof createImageBitmap === 'function') createImageBitmap(file).then((b) => resolve({ src: b, w: b.width, h: b.height, close: () => { if (b.close) b.close(); } }), viaReader);
                else viaReader();
            });
        }
        async function readPhoto(file) {
            const err = (code) => { const e = new Error(code); e.code = code; return e; };
            if (file.type && !/^image\//.test(file.type)) throw err('PHOTO_TYPE');
            if (file.size > MAX_PHOTO) throw err('PHOTO_BIG');
            const im = await loadImage(file);
            if (!im.w || !im.h) throw err('PHOTO_READ');
            const sc = Math.min(1, READ_SIDE / Math.max(im.w, im.h)); const w = Math.max(1, Math.round(im.w * sc)); const h = Math.max(1, Math.round(im.h * sc));
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
            let data;
            try { ctx.drawImage(im.src, 0, 0, w, h); data = ctx.getImageData(0, 0, w, h).data; } catch { throw err('PHOTO_READ'); } finally { if (im.close) im.close(); }
            return { cv, w, h, img: { w, h, data }, ov: initOv(w, h), read: null, guideUrl: '', view: null, drag: null };
        }
        async function onFile(file) {
            if (!st) return;
            const e0 = byId('mi-av-err'); if (e0) e0.hidden = true;
            try {
                const photo = await readPhoto(file);
                if (!st) return;                           // se cerró mientras se leía
                st.photo = photo; st.guide = false;
                if (st.step !== 'photo') { st.from = st.step === 'edit' ? 'edit' : 'start'; st.adding = st.step === 'edit'; }   // (si ya estaba en el óvalo y elige «otra foto», conserva de dónde venía; «adding» = se está sumando desde el editor)
                go('photo');
            } catch (e) {
                const m = byId('mi-av-err'); if (m) { m.textContent = T(`e_AV_${e && e.code ? e.code : 'PHOTO_READ'}`); m.hidden = false; }
            }
        }
        function drawPhoto() {
            const cv = byId('mi-av-cv'); const p = st && st.photo; if (!cv || !p) return;
            const V = cv.width; const sc = Math.min(V / p.w, V / p.h); const ox = (V - p.w * sc) / 2; const oy = (V - p.h * sc) / 2;
            p.view = { s: sc, ox, oy };
            const ctx = cv.getContext('2d');
            ctx.fillStyle = '#20232a'; ctx.fillRect(0, 0, V, V); ctx.drawImage(p.cv, ox, oy, p.w * sc, p.h * sc);
            const cx = ox + p.ov.cx * sc; const cy = oy + p.ov.cy * sc; const rx = p.ov.a * sc; const ry = rx * FACE_B / FACE_A;
            ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.rect(0, 0, V, V); ctx.moveTo(cx + rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.closePath(); ctx.fill('evenodd'); ctx.restore();
            ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        }
        function updateRead() {
            const p = st && st.photo; if (!p) return;
            p.read = mapColors(readZones(p.img, p.ov));
            const el = byId('mi-av-read'); if (el) el.innerHTML = readHtml();
        }
        let ovJob = 0;
        function queueOv() {
            if (ovJob) return;
            ovJob = requestAnimationFrame(() => { ovJob = 0; if (st && st.step === 'photo') { drawPhoto(); updateRead(); } });
        }
        function nudgeOv(dir) {
            const p = st.photo; const d = Math.min(p.w, p.h) * 0.03;
            if (dir === 'left') p.ov.cx -= d; else if (dir === 'right') p.ov.cx += d; else if (dir === 'up') p.ov.cy -= d; else if (dir === 'down') p.ov.cy += d;
            else if (dir === 'bigger') p.ov.a *= 1.08; else if (dir === 'smaller') p.ov.a /= 1.08;
            clampOv(p.ov, p.w, p.h); queueOv();
        }
        // la foto, a la escala que hace coincidir el óvalo con la cara del dibujo: queda lista para ponerse encima de la vista previa
        function buildGuide() {
            const p = st && st.photo; if (!p) return;
            const D = 256; const u = D / 200; const k = (FACE_A / p.ov.a) * u;
            const cv = document.createElement('canvas'); cv.width = D; cv.height = D;
            const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(p.cv, 0, 0, p.w, p.h, FACE_CX * u - p.ov.cx * k, FACE_CY * u - p.ov.cy * k, p.w * k, p.h * k);
            p.guideUrl = cv.toDataURL('image/png');
        }
        function applyRead() {                              // los colores leídos pasan al dibujo (con «Deshacer»); lo que no se pudo leer se queda como estaba
            updateRead();
            const r = st.photo.read || {}; const patch = {}; const drop = [];
            for (const zone of ['skin', 'hair', 'clothes', 'bg']) {
                const it = r[zone]; if (!it) continue;
                patch[it.key] = it.idx;
                if (OWN_OF[it.key]) { if (it.own) patch[OWN_OF[it.key]] = it.own; else drop.push(OWN_OF[it.key]); }
            }
            snap(); st.cfg = Object.assign({}, st.cfg, patch); drop.forEach((k) => { delete st.cfg[k]; });
        }
        function leavePhoto(colors, guide) {
            if (colors) applyRead();
            buildGuide();
            if (guide) st.guide = true;
            if (colors) st.note = true;
            const tab = colors && (st.from === 'start' || st.tab === 'looks') ? 'hair' : undefined;
            st.from = 'edit'; st.adding = false;
            go('edit', tab);
        }
        function drawGuide() {                              // prender o apagar la guía sin repintar toda la pantalla
            drawPreview();
            const w = byId('mi-av-mixwrap'); if (w) w.innerHTML = st.guide ? mixRow() : '';
            const b = byId('mi-av-guide'); if (b) b.setAttribute('aria-pressed', String(st.guide));
            drawPanel();
        }
        async function use() {
            if (!st || st.busy) return;
            st.busy = true;
            const go = byId('mi-av-go'); const err = byId('mi-av-err');
            if (go) { go.disabled = true; go.textContent = T('avSaving'); }
            if (err) err.hidden = true;
            try {
                const image = await toPng(st.cfg);
                S.me = await api('PUT', '/photo', { image, avatarCfg: Object.assign({}, CLASSIC, st.cfg) });
                S.photo = image; S.photoVer = S.me.person.photoVersion; st = null; S.modal = null; render(); toast(T('avSaved'));
            } catch (e) {
                if (st) st.busy = false;
                const g = byId('mi-av-go'); const m = byId('mi-av-err');
                if (g) { g.disabled = false; g.textContent = T('avUse'); }
                if (!fail(e, true) && m) { m.textContent = errText(e); m.hidden = false; }
            }
        }
        function undo() { if (!st || !st.undo.length) return; st.redo.push(Object.assign({}, st.cfg)); st.cfg = st.undo.pop(); changed(); }
        function redo() { if (!st || !st.redo.length) return; st.undo.push(Object.assign({}, st.cfg)); st.cfg = st.redo.pop(); changed(); }
        function setTab(tab, focusTab) {
            if (!TABS.includes(tab) || !st) return;
            st.tab = tab; drawTabs(); drawPanel();
            const b = byId(`mi-av-t-${tab}`);
            if (b) { if (focusTab) b.focus({ preventScroll: true }); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
        }
        async function click(act, el) {
            if (act === 'av-open') { open(); return; }
            if (!st) return;
            st.dragging = false;
            switch (act) {
                case 'av-tab': setTab(el.dataset.tab, false); break;
                case 'av-set': {
                    const key = el.dataset.key; const value = Number(el.dataset.value);
                    if (OPTIONS[key] && Number.isInteger(value) && value >= 0 && value < OPTIONS[key] && (st.cfg[key] !== value || (OWN_OF[key] && ownOf(key)))) {
                        snap(); st.cfg[key] = value; if (OWN_OF[key]) delete st.cfg[OWN_OF[key]]; // elegir uno de la lista quita el color propio
                        changed({ act: 'av-set', key, value: String(value) });
                    }
                    break;
                }
                case 'av-toggle': { const key = el.dataset.key; if (TOGGLES.includes(key)) { snap(); st.cfg[key] = st.cfg[key] ? 0 : 1; changed({ act: 'av-toggle', key }); } break; }
                case 'av-undo': undo(); break;
                case 'av-redo': redo(); break;
                case 'av-random': snap(); st.cfg = randomCfg(); changed(); break;
                case 'av-start-build': go('edit'); break;
                case 'av-start-photo': pickFile(); break;
                case 'av-start-random': snap(); st.cfg = randomCfg(); go('edit', 'face'); break;
                case 'av-look': {
                    const i = Number(el.dataset.value);
                    if (Number.isInteger(i) && LOOKS[i]) { snap(); st.cfg = lookCfg(i, st.cfg); if (st.step === 'start') go('edit', 'face'); else changed(); }
                    break;
                }
                case 'av-ov': if (st.photo && st.step === 'photo') nudgeOv(el.dataset.dir); break;
                case 'av-photo-go': if (st.photo) leavePhoto(true, false); break;
                case 'av-photo-guide': if (st.photo) leavePhoto(true, true); break;
                case 'av-photo-only': if (st.photo) leavePhoto(false, true); break;
                case 'av-photo-other': pickFile(); break;
                case 'av-photo-back':
                    if (st.adding) { st.photo = null; st.adding = false; go('edit'); }          // la acababa de sumar y se arrepintió: se olvida
                    else if (st.from === 'edit') { buildGuide(); go('edit'); } else { st.photo = null; go('start'); }
                    break;
                case 'av-guide': if (st.photo) { st.guide = !st.guide; if (st.guide && !st.photo.guideUrl) buildGuide(); drawGuide(); } break;
                case 'av-guide-adjust': if (st.photo) { st.from = 'edit'; go('photo'); } break;
                case 'av-guide-drop': st.photo = null; st.guide = false; go('edit'); break;
                case 'av-cancel': close(); break;
                case 'av-use': await use(); break;
                default: break;
            }
        }
        // Barras y colores propios no son «clics»: llegan como eventos input (mientras se arrastra) y change (al soltar); mi-app.js los pasa por aquí
        const sameCfg = (x, y) => Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((k) => x[k] === y[k]);
        function input(event) {
            const t = event.target; if (!st || !t || !t.dataset || !t.closest || !t.closest('.mi-av')) return false;
            if (t.dataset.act === 'av-range' && RANGES.includes(t.dataset.key)) {
                const v = Number(t.value); if (!Number.isInteger(v) || v < 0 || v > 10) return true;
                if (!st.dragging) { snap(); st.dragging = true; }
                st.cfg[t.dataset.key] = v; t.setAttribute('aria-valuetext', T('avRangeVal', { n: v })); paintLater(); return true;
            }
            if (t.dataset.act === 'av-mix') {
                const v = Number(t.value); if (!Number.isInteger(v) || v < 0 || v > 100) return true;
                st.mix = v; t.setAttribute('aria-valuetext', T('avMixVal', { n: v }));
                const g = byId('mi-av-gimg'); if (g) g.style.opacity = String(v / 100);
                return true;
            }
            if (t.dataset.act === 'av-color' && OWN_KEYS.includes(t.dataset.key) && t.type === 'color') {
                if (!/^#[0-9a-f]{6}$/i.test(t.value)) return true;
                if (!st.dragging) { snap(); st.dragging = true; }
                st.cfg[t.dataset.key] = t.value.toLowerCase(); const lab = t.closest('label'); if (lab) { lab.style.background = t.value; lab.classList.add('on'); }
                paintLater(); return true;
            }
            return false;
        }
        function change(event) {
            const t = event.target; if (!st || !t || !t.dataset || !t.closest || !t.closest('.mi-av')) return false;
            if (t.dataset.act === 'av-mix') return true;     // la mezcla no es un cambio del avatar: no entra en «Deshacer»
            const range = t.dataset.act === 'av-range'; const color = t.dataset.act === 'av-color' && t.type === 'color';
            if (!range && !color) return false;
            st.dragging = false;
            const top = st.undo[st.undo.length - 1]; if (top && sameCfg(top, st.cfg)) st.undo.pop(); // la barra volvió a donde estaba: no queda un paso vacío
            drawTools(); drawPreview(); drawIcons();
            if (color) drawPanel({ act: 'av-color', key: t.dataset.key }); else drawThumbs();
            return true;
        }
        // Teclado en la tira de apartados: flechas, Inicio y Fin (el apartado se abre al llegar)
        root.addEventListener('keydown', (event) => {
            const t = event.target; if (!st || !t || !t.closest) return;
            const tab = t.closest('.mi-av [role="tab"]'); if (!tab) return;
            const i = TABS.indexOf(tab.dataset.tab); let n = -1;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') n = (i + 1) % TABS.length;
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') n = (i + TABS.length - 1) % TABS.length;
            else if (event.key === 'Home') n = 0;
            else if (event.key === 'End') n = TABS.length - 1;
            if (n < 0) return;
            event.preventDefault(); setTab(TABS[n], true);
        });
        // Arrastrar el óvalo con el dedo (o el ratón) sobre la foto
        const onCanvas = (event) => !!st && st.step === 'photo' && !!st.photo && !!event.target && event.target.id === 'mi-av-cv';
        root.addEventListener('pointerdown', (event) => {
            if (!onCanvas(event) || !st.photo.view) return;
            const p = st.photo; p.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, cx: p.ov.cx, cy: p.ov.cy };
            try { event.target.setPointerCapture(event.pointerId); } catch { /* sin captura también funciona */ }
            event.preventDefault();
        });
        root.addEventListener('pointermove', (event) => {
            const p = st && st.photo; if (!p || !p.drag || p.drag.id !== event.pointerId || !p.view) return;
            const cv = byId('mi-av-cv'); if (!cv) return;
            const f = (cv.getBoundingClientRect().width / cv.width) * p.view.s;    // puntos de pantalla por punto de la foto
            if (!(f > 0)) return;
            p.ov.cx = p.drag.cx + (event.clientX - p.drag.x) / f; p.ov.cy = p.drag.cy + (event.clientY - p.drag.y) / f;
            clampOv(p.ov, p.w, p.h); queueOv();
        });
        const endDrag = (event) => { const p = st && st.photo; if (p && p.drag && p.drag.id === event.pointerId) p.drag = null; };
        root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
        // …y con el teclado: flechas para mover, + y − para el tamaño
        root.addEventListener('keydown', (event) => {
            if (!onCanvas(event)) return;
            const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'bigger', '=': 'bigger', '-': 'smaller', '_': 'smaller' }[event.key];
            if (!dir) return;
            event.preventDefault(); nudgeOv(dir);
        });
        const reset = () => { st = null; };               // al cerrar sesión se olvida lo que se estaba armando (y la foto, si había)
        return { button, click, modal, input, change, reset, cfg };
    };
    // Para las pruebas (no lo usa la app): el dibujo y las listas
    window.MiAvatar.test = { svg, valid, randomCfg, OPTIONS, CLASSIC, FRESH, OLD_KEYS, OWN_KEYS, TABS, NAMES, readZones, mapColors, deltaE, hex2rgb, rgb2hex, initOv, clampOv, LOOKS, lookCfg, PALETTES, OWN_OF };
})();
