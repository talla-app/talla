// Talla, la interfaz: cómo se llama cada cosa en la pantalla (materiales, tipos, estilos, uniones) y lo que se dice de cada una.
// Lo de los otros módulos se importa de indice.js, que dice en qué orden cargan (ver ahí).

// Las palabras de los enums de la receta (bin/receta_formato.py). Se traducen como cualquier frase.
export const MATERIAL = { mdf: "MDF", terciado: "Terciado", pino: "Pino", nativa: "Madera nativa", acrilico: "Acrílico",
  pvc: "PVC", policarbonato: "Policarbonato", "aluminio-compuesto": "Aluminio compuesto" };
// El tipo de objeto, en el orden de bin/receta_formato.py → CATEGORIAS. El orden es el de la lista de proyectos.
export const TIPO = { silla: "Sillas", sitial: "Sitiales", piso: "Pisos", "piso-bar": "Pisos de bar", banco: "Bancos", banca: "Bancas",
  sofa: "Sofás", mesa: "Mesas de comedor", "mesa-centro": "Mesas de centro", "mesa-lateral": "Mesas laterales",
  "mesa-terraza": "Mesas de terraza", escritorio: "Escritorios", cama: "Camas", velador: "Veladores", repisa: "Repisas",
  estante: "Estantes", mueble: "Muebles", caja: "Cajas", organizador: "Organizadores", "mueble-tv": "Muebles de TV",
  "mueble-vinilos": "Muebles para tocadiscos", "rack-audio": "Racks de equipos", "pedestal-parlante": "Pedestales de parlante",
  lampara: "Lámparas de mesa",
  "lampara-pie": "Lámparas de pie", "lampara-techo": "Lámparas de techo", aplique: "Apliques", espejo: "Espejos", reloj: "Relojes",
  letrero: "Letreros", decoracion: "Decoración", trofeo: "Trofeos", bartop: "Arcades de sobremesa", arcade: "Arcades de pie",
  "control-arcade": "Controles arcade", "base-de-baile": "Bases de baile", "taca-taca": "Taca tacas", "taca-taca-grande": "Taca tacas grandes",
  "tablero-de-juego": "Tableros de juego", repuesto: "Repuestos", maceta: "Maceteros", juguete: "Juguetes",
  utensilio: "Utensilios", soporte: "Soportes", pieza: "Piezas sueltas" };
//: Un tipo en singular, para la ficha de un proyecto.
export const UNO = { silla: "Silla", sitial: "Sitial", piso: "Piso", "piso-bar": "Piso de bar", banco: "Banco", banca: "Banca", sofa: "Sofá",
  mesa: "Mesa de comedor", "mesa-centro": "Mesa de centro", "mesa-lateral": "Mesa lateral", "mesa-terraza": "Mesa de terraza",
  escritorio: "Escritorio", cama: "Cama", velador: "Velador", repisa: "Repisa", estante: "Estante", mueble: "Mueble",
  caja: "Caja", organizador: "Organizador", "mueble-tv": "Mueble de TV", "mueble-vinilos": "Mueble para tocadiscos",
  "rack-audio": "Rack de equipos", "pedestal-parlante": "Pedestal de parlante", lampara: "Lámpara de mesa", "lampara-pie": "Lámpara de pie",
  "lampara-techo": "Lámpara de techo", aplique: "Aplique", espejo: "Espejo", reloj: "Reloj", letrero: "Letrero",
  decoracion: "Decoración", trofeo: "Trofeo", bartop: "Arcade de sobremesa", arcade: "Arcade de pie", "control-arcade": "Control arcade",
  "base-de-baile": "Base de baile", "taca-taca": "Taca taca", "taca-taca-grande": "Taca taca grande", "tablero-de-juego": "Tablero de juego", repuesto: "Repuesto", maceta: "Macetero", juguete: "Juguete", utensilio: "Utensilio", soporte: "Soporte",
  pieza: "Pieza suelta" };
//: Un tipo con su artículo, para la frase de la mesa: «Quiero una repisa…».
export const UN = { silla: "una silla", sitial: "un sitial", piso: "un piso", "piso-bar": "un piso de bar", banco: "un banco",
  banca: "una banca", sofa: "un sofá", mesa: "una mesa de comedor", "mesa-centro": "una mesa de centro",
  "mesa-lateral": "una mesa lateral", "mesa-terraza": "una mesa de terraza", escritorio: "un escritorio", cama: "una cama",
  velador: "un velador", repisa: "una repisa", estante: "un estante", mueble: "un mueble", caja: "una caja",
  organizador: "un organizador", "mueble-tv": "un mueble de TV", "mueble-vinilos": "un mueble para tocadiscos",
  "rack-audio": "un rack de equipos", "pedestal-parlante": "un pedestal de parlante", lampara: "una lámpara de mesa",
  "lampara-pie": "una lámpara de pie",
  "lampara-techo": "una lámpara de techo", aplique: "un aplique", espejo: "un espejo", reloj: "un reloj", letrero: "un letrero",
  decoracion: "un adorno", trofeo: "un trofeo", bartop: "un arcade de sobremesa", arcade: "un arcade de pie", "control-arcade": "un control arcade",
  "base-de-baile": "una base de baile", "taca-taca": "un taca taca", "taca-taca-grande": "un taca taca grande", "tablero-de-juego": "un tablero de juego",
  repuesto: "un repuesto", maceta: "un macetero", juguete: "un juguete", utensilio: "un utensilio",
  soporte: "un soporte", pieza: "una pieza suelta" };
//: Las familias de tipos (ui/motor/muestras.js → SECCIONES): primero se elige la familia y después el tipo.
export const SECCION = { asientos: "Asientos", mesas: "Mesas", dormitorio: "Dormitorio", guardar: "Guardar", "tele-y-musica": "Tele y música", luz: "Luz",
  adorno: "Pared y adorno", juegos: "Juegos", repuestos: "Repuestos", otros: "Otros" };
//: Cada tipo en una línea, para la tarjeta: lo que lo distingue de sus vecinos de familia.
export const TIPO_LEMA = {
  silla: "Con respaldo, para la mesa", sitial: "Bajo y ancho, para descansar", piso: "Taburete sin respaldo",
  "piso-bar": "Alto, para un mesón o una barra", banco: "Sin respaldo, para dos o más", banca: "Con respaldo, para dos o más",
  sofa: "La estructura: los cojines van aparte", mesa: "Para comer sentado", "mesa-centro": "Baja, frente al sofá",
  "mesa-lateral": "Chica, al lado del sillón", "mesa-terraza": "Para afuera: deja correr el agua",
  escritorio: "Para trabajar sentado", cama: "La base: el colchón va encima", velador: "Al lado de la cama",
  repisa: "Va en la pared", estante: "De pie, con varias repisas", mueble: "Con divisiones, para guardar",
  caja: "Con tapa o sin tapa", organizador: "Una bandeja con divisiones", "mueble-tv": "Bajo y largo, con la tele encima",
  "mueble-vinilos": "El tocadiscos arriba y los discos abajo", "rack-audio": "Un estante por equipo, abierto atrás",
  "pedestal-parlante": "Para un parlante, a la altura del oído", lampara: "Sobre una mesa o un velador",
  "lampara-pie": "Parada en el suelo", "lampara-techo": "Cuelga del techo", aplique: "Una luz fija en la pared",
  espejo: "El marco: el espejo se compra", reloj: "La cara: la máquina se compra", letrero: "Un nombre, un número, un aviso",
  decoracion: "Un adorno para mirar", trofeo: "Un premio o un recuerdo", bartop: "Un arcade chico, sobre una mesa", arcade: "De pie, para jugar parado",
  "control-arcade": "La palanca y los botones, en una caja", "base-de-baile": "Para pisar y saltar",
  "taca-taca": "De mesa, con sus barras", "taca-taca-grande": "De pie, sobre sus patas", "tablero-de-juego": "Damas, ajedrez o el tuyo", repuesto: "Una pieza plana o en capas, a medida",
  maceta: "Para una planta", juguete: "Para jugar",
  utensilio: "Una tabla o una bandeja", soporte: "Para un teléfono, una tablet o un libro", pieza: "Una pieza a medida",
};
//: Cómo se dice cada medida de la ficha de un tipo (ui/motor/muestras.js → PERFILES). Van en mm, como todo en Talla.
export const MEDIDA_TIPO = { asiento: "asiento a {a}–{b} mm del suelo", cubierta: "cubierta a {a}–{b} mm del suelo",
  alto: "{a}–{b} mm de alto", ancho: "{a}–{b} mm de ancho", fondo: "{a}–{b} mm de fondo", largo: "{a}–{b} mm de largo",
  diametro: "{a}–{b} mm de diámetro" };
//: Dónde va lo que no se apoya en el suelo de una casa. Lo demás no lleva nota.
export const DONDE_VA = { techo: "Cuelga del techo: tiene que pesar poco.",
  pared: "Va fijo a la pared: tiene que pesar poco y traer por dónde fijarlo.",
  intemperie: "Afuera: el agua tiene que correr, y el MDF no sirve." };
//: Lo que hay que saber de un tipo ANTES de elegirlo, cuando hay algo que saber. Lo demás no lleva nota: no se rellena.
export const NOTA_TIPO = {
  lampara: "Va con ampolleta LED, que no calienta. Talla diseña la pantalla y la base, no la parte eléctrica.",
  "lampara-pie": "Alta y angosta: la base tiene que ser ancha y pesada, o se vuelca. Va con ampolleta LED. Talla diseña la pantalla y la base, no la parte eléctrica.",
  aplique: "Va con ampolleta LED y con un soquete que ya traiga su cable. Talla diseña la placa y la pantalla, no la parte eléctrica.",
  "mesa-terraza": "La madera que vive afuera se sella con barniz marino o aceite, y se vuelve a sellar cada año.",
  "piso-bar": "Es alto: lleva apoyapiés, y las patas se abren hacia abajo para que no se vuelque.",
  sofa: "Talla diseña la estructura. Los cojines y la espuma se compran aparte.",
  cama: "Mide tu colchón antes: la base se hace a su medida.",
  "lampara-techo": "Cuelga del techo: lo que la sostiene es el anclaje, no la madera. Va con ampolleta LED y con un soquete que ya traiga su cable. Talla diseña la pantalla, no la parte eléctrica.",
  juguete: "Para niños chicos: ninguna pieza que quepa en la boca y ningún canto vivo.",
  utensilio: "Si toca comida, va en madera maciza y con un aceite que se pueda comer. El MDF no sirve para esto.",
  maceta: "El MDF se deshace con el agua. Para una maceta, pino o terciado, y la planta en su propio macetero adentro.",
  bartop: "La pantalla, la palanca, los botones y el parlante se compran. Talla diseña el mueble y sus aberturas, no la parte eléctrica. Es el de sobremesa: el arcade de pie es otro tipo de objeto.",
  arcade: "La pantalla, la palanca, los botones y el parlante se compran. Talla diseña el mueble y sus aberturas, no la parte eléctrica. Los costados no caben enteros en una máquina chica: Talla parte cada uno en dos y le pone una cubrejunta pegada y atornillada. Ese empalme está sin probar: nadie ha cortado uno.",
  "control-arcade": "La palanca y los botones se compran. Talla diseña la caja y sus aberturas, no la parte eléctrica.",
  "base-de-baile": "Se salta encima: va en terciado grueso y con apoyo bajo cada panel. Mide más que la superficie de corte de una máquina chica, así que sale en paneles. Los sensores se compran, y Talla no diseña la parte eléctrica.",
  "taca-taca": "Las barras, los mangos y la pelota se compran: la CNC no los corta. Talla diseña la cancha, las paredes y los jugadores. Es el de mesa: el taca taca grande es otro tipo de objeto.",
  "taca-taca-grande": "Las barras, los mangos y la pelota se compran, y la cancha también: es un tablero cortado a medida, sin juntas. Talla diseña las paredes, los arcos, las patas y los jugadores. Las paredes largas no caben enteras en una máquina chica: Talla parte cada una en dos y le pone una cubrejunta pegada y atornillada. Ese empalme está sin probar: nadie ha cortado uno.",
  "mueble-tv": "La tele va encima, sobre su pie: la cubierta es por lo menos tan ancha como la tele. Ancla la tele y el mueble a la pared con una correa antivuelco. Talla no diseña soportes para colgar la tele.",
  "mueble-vinilos": "Los discos pesan: unos 65 kg por metro de estante, así que los cubos van angostos. Cada cubo mide por dentro 330 mm, para la carátula de 314 mm.",
  "rack-audio": "Va abierto atrás: los equipos se calientan, y por ahí pasan los cables. Deja 200 mm o más entre un estante y otro.",
  "pedestal-parlante": "Es alto y lleva el peso arriba: la base va ancha, de 250 mm o más por lado. Si quieres un par, pide dos iguales.",
  repuesto: "Sale de una tabla: una pieza plana, o varias capas planas una sobre otra. Una pieza de forma libre en 3D no sale de una tabla. No es una pieza original, y Talla no hace nada de lo que dependa la seguridad.",
};
//: El proyecto en uso (ui/motor/uso.js): cómo se dice cada cosa que Talla dibuja alrededor del proyecto. Las claves son
//: las de TallaUso.GRUPOS, y pruebas/uso.mjs revisa que no se separen.
export const USO_LLEVA = {
  mesa: "La mesa o el mueble donde se apoya.", pared: "La pared donde va fijo.", techo: "El techo de donde cuelga.",
  persona: "Una persona de 1,70 m, para ver el tamaño.", luz: "La ampolleta, con su soquete y su cable.",
  loza: "Platos y vasos.", libro: "Un libro y una taza.", computador: "Un computador.", libros: "Libros.",
  colchon: "El colchón y la almohada.", cojin: "El cojín del asiento.", planta: "Una planta.", agujas: "Las agujas.",
  vidrio: "El espejo.", pantalla: "La pantalla.", botones: "Los botones.", mangos: "Los mangos y la pelota.",
};
//: Los repuestos (bin/receta_formato.py → REGLA_REPUESTO, PARA, AJUSTES y HOLGURA; pruebas/test_app.py revisa que no se
//: separen). La regla se lee ANTES de elegir el tipo, y es la misma frase que va al pedido de la IA.
export const REGLA_REPUESTO = "Nada de lo que dependa la seguridad: frenos, dirección, suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas, electricidad de red, sillas de niños, cascos. De un auto, solo interior y soportes de accesorios, y nada cerca del motor (el acrílico y el PVC se ablandan con el calor).";
//: Para qué es un repuesto: cada dato con su tope de letras. Lo escribe la persona.
export const PARA = { marca: 40, modelo: 60, anio: 12, pieza: 80 };
export const PARA_ES = { marca: "Marca", modelo: "Modelo", anio: "Año", pieza: "Qué pieza es" };
//: Cómo calza con la pieza original, y la holgura que Talla sugiere para cada ajuste, en mm.
export const AJUSTE = { apretado: 0, justo: 0.2, suelto: 0.5 };
export const AJUSTE_ES = { apretado: "Apretado", justo: "Justo", suelto: "Suelto" };
export const AJUSTE_DICE = { apretado: "Entra a presión y no se mueve.", justo: "Entra con la mano y no baila.",
  suelto: "Entra fácil y se puede mover." };
export const HOLGURA = [0, 3];
//: Lo que dice un repuesto donde se vea: en su ficha, en la galería y antes de publicarlo.
export const NO_ORIGINAL = "Es un repuesto hecho con Talla: no es una pieza original, y se usa bajo la responsabilidad de quien lo corta.";
//: Una réplica de algo que existe (bin/receta_investiga.py): el tope del nombre de lo que se copia, las medidas que se
//: anotan y entre qué valores van, en mm. Los mismos REPLICA_DE, REPLICA_MEDIDAS y REPLICA_RANGO de bin/receta_formato.py
//: (pruebas/test_app.py revisa que no se separen).
export const REPLICA = { de: 80, medidas: ["alto", "ancho", "fondo", "largo", "diametro", "asiento", "cubierta"], rango: [10, 3000] };
export const MEDIDA_REPLICA = { alto: "Alto total", ancho: "Ancho", fondo: "Fondo", largo: "Largo", diametro: "Diámetro",
  asiento: "Alto del asiento", cubierta: "Alto de la cubierta" };
//: El aviso de una réplica: en su ficha, en la galería y antes de publicarla. La misma frase de
//: bin/proyecto_formato.py (BASADO_EN), que usa el catálogo.
export const BASADO_EN = "Basado en «{de}». No es el original.";
//: Lo que no va en un texto de una réplica: lo que el formato de la receta rechaza (receta_formato.RAROS) y los
//: caracteres de control o de dirección del texto.
const RAROS_REPLICA = /[<>{}\\`\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;
export const limpioReplica = (x, max) => String(x == null ? "" : x).replace(RAROS_REPLICA, " ").replace(/\s+/g, " ").trim().slice(0, max);
export const ESTILO = { "mid-century": "Mid-century", japandi: "Japandi", escandinavo: "Escandinavo",
  industrial: "Industrial", brutalista: "Brutalista", shaker: "Shaker", "art-deco": "Art déco", rustico: "Rústico",
  bauhaus: "Bauhaus", minimalista: "Minimalista", organico: "Orgánico", parametrico: "Paramétrico", infantil: "Infantil",
  retro: "Retro años 80" };
//: Qué pide cada estilo. Son las mismas propiedades de bin/receta_formato.py → ESTILOS, dichas para quien va a elegir.
//: Cada estilo en pocas palabras, para la tarjeta. Vale para cualquier tipo de objeto: no habla de patas ni de repisas.
export const ESTILO_LEMA = {
  "mid-century": "Curvas suaves, apoyos finos", japandi: "Recto y sereno, encaje a la vista",
  escandinavo: "Claro, liviano y redondeado", industrial: "Marco a la vista, cantos vivos", brutalista: "Macizo y sin adornos",
  shaker: "Sencillo y útil", "art-deco": "Escalones y simetría", rustico: "Grueso, con el encaje a la vista",
  bauhaus: "Círculos y rectas, sin adorno", minimalista: "Cantos rectos, encaje escondido", organico: "Curvas libres",
  parametrico: "Costillas encajadas en cruz", infantil: "Todo redondeado, sin puntas", retro: "Ángulos y biseles",
};
export const ESTILOS_DICE = {
  "mid-century": "Esquinas bien redondeadas, piezas finas, madera clara a la vista y ningún adorno pegado.",
  japandi: "Líneas rectas y calmadas, esquinas apenas suavizadas, el encaje a la vista como único detalle.",
  escandinavo: "Liviano y claro: nada macizo, mucho aire entre las piezas.",
  industrial: "Se ve cómo está hecho: tornillos a la vista, cantos vivos, nada tapado.",
  brutalista: "Bloques macizos, esquinas sin redondear, el peso a la vista.",
  shaker: "Sencillo y honesto: proporciones tranquilas, nada que no sirva para algo.",
  "art-deco": "Simetría, escalones y abanicos: el adorno es geométrico y va calado en la pieza.",
  rustico: "Secciones gruesas, encaje grande a la vista, nada fino ni pulido.",
  bauhaus: "Círculos y rectas, nada más: cada forma sale de su uso y no lleva ningún adorno.",
  minimalista: "Lo menos posible: pocas piezas, planos lisos, cantos rectos y ningún encaje a la vista.",
  organico: "Curvas libres, como una piedra de río: ningún lado recto donde puede ir una curva.",
  parametrico: "El volumen se arma con costillas que se cruzan en rejilla: se ve a través, y el perfil de las costillas dibuja la forma.",
  infantil: "Todo redondeado: ninguna punta ni canto vivo, formas simples y estables.",
  retro: "Años 80: ángulos marcados y biseles grandes, siluetas en cuña, diagonales y ninguna curva.",
};
//: Lo que hay que saber de un estilo antes de elegirlo, cuando hay algo. Es un aviso: no bloquea nada.
export const ESTILO_OJO = {
  organico: "Donde una pieza se apoya en otra, el canto sigue recto: ahí va el encaje.",
  parametrico: "Son muchas piezas parecidas y muchas ranuras. Va mejor con encaje a presión, y el ancho de cada ranura es el grueso real de tu plancha.",
  infantil: "Redondear las puntas no lo hace seguro para un niño: Talla no revisa eso. Fija a la pared lo que se pueda volcar.",
};
export const UNION = { "caja-y-espiga": "Caja y espiga", "cola-de-milano": "Cola de milano", "encaje-a-presion": "Encaje a presión",
  "ranura-y-lengueta": "Ranura y lengüeta", tarugo: "Tarugos", tornillo: "Tornillos", clavo: "Clavos", cuna: "Cuñas", pegado: "Pegado" };
//: La unión dentro de la frase de la mesa.
export const CON_UNION = { "caja-y-espiga": "con caja y espiga", "cola-de-milano": "con cola de milano",
  "encaje-a-presion": "con encaje a presión", "ranura-y-lengueta": "con ranura y lengüeta", tarugo: "con tarugos",
  tornillo: "con tornillos", clavo: "con clavos", cuna: "con cuñas", pegado: "solo con cola" };
export const DESARMA = { si: "Se desarma", "sin-cola": "Se desarma si no lleva cola", no: "No se desarma" };
//: Lo que la CNC no corta (ui/motor/cuerpos.js → FORMAS): una barra, un tubo, un listón. «Fierro» es como se le dice aquí.
export const FORMA = { "barra-redonda": "Barra redonda", "tubo-redondo": "Tubo redondo", "tubo-cuadrado": "Tubo cuadrado",
  pletina: "Pletina", angulo: "Ángulo", "varilla-roscada": "Varilla roscada", "palo-redondo": "Palo redondo", liston: "Listón", tablero: "Tablero a medida" };
export const FORMA_DICE = {
  "barra-redonda": "Macizo y redondo. El fierro liso de construcción sirve.",
  "tubo-redondo": "Redondo y hueco: una cañería, el tubo de un clóset.",
  "tubo-cuadrado": "Cuadrado y hueco: el perfil de las rejas y las mesas de fierro.",
  pletina: "Una cinta plana de metal.",
  angulo: "Un perfil en L.",
  "varilla-roscada": "Una barra con hilo en todo su largo. Se aprieta con tuercas.",
  "palo-redondo": "Madera redonda: un palo de escoba, un tarugo largo.",
  liston: "Madera larga y angosta, de sección rectangular.",
  tablero: "Un tablero que se compra cortado a medida: para lo que no cabe en la máquina y no puede llevar juntas.",
};
export const MATERIAL_EXTRA = { acero: "Fierro", aluminio: "Aluminio", bronce: "Bronce", madera: "Madera" };
// Los componentes comprados (COMPONENTES en bin/receta_formato.py), como se nombran en una frase.
export const COMPONENTE = { "boton-30": "un botón arcade de 30 mm", "boton-24": "un botón arcade de 24 mm", "ventilador-80": "un ventilador de 80 mm",
  "ventilador-120": "un ventilador de 120 mm", "parlante-visaton-fr10": "un parlante Visaton FR 10, de 10 cm",
  "parlante-visaton-frs8": "un parlante Visaton FRS 8, de 8 cm" };
// El rótulo va entero, con su unidad: así se traduce como una frase y no como pedazos pegados.
export const MEDIDA = { diametro: "Diámetro (mm)", pared: "Pared (mm)", lado: "Lado (mm)", ancho: "Ancho (mm)", espesor: "Espesor (mm)",
  alto: "Alto (mm)" };
//: Medidas de muestra para dibujar cada forma en su tarjeta, y para que el formulario no parta en blanco.
export const MEDIDAS_TIPICAS = { "barra-redonda": [12], "tubo-redondo": [25, 2], "tubo-cuadrado": [25, 2], pletina: [30, 4],
  angulo: [25, 3], "varilla-roscada": [10], "palo-redondo": [24], liston: [40, 20], tablero: [600, 6] };
//: Por qué la CNC no corta eso. Se muestra en la opción apagada: preguntar «¿lo cortas con la CNC?» y no decir por qué no
//: deja a la persona pensando que es un botón roto.
export const NO_CNC = {
  acero: "Esta router es para madera y plásticos. El fierro rompe la fresa y puede soltar la pieza.",
  aluminio: "El aluminio macizo no está probado en esta máquina. Talla no lo ofrece hasta medirlo.",
  bronce: "Esta router es para madera y plásticos. El bronce rompe la fresa.",
  madera: "Un palo o un listón es muy angosto para sujetarlo plano en la mesa. Se corta a mano.",
};
//: Lo mismo, cuando la razón es de la forma y no del material.
export const NO_CNC_FORMA = { tablero: "Va como tablero comprado porque no cabe en la superficie de corte. Pídelo cortado a medida." };
/** La primera letra en minúscula, para meter un nombre en una frase. «MDF» y «PVC» se quedan como están. */
export const baja = (t) => (t && t !== t.toUpperCase() ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** La primera letra en mayúscula: «una caja» abre una frase como «Una caja». */
export const alta = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
export const mm = (x) => TallaPlano.medida(x);
