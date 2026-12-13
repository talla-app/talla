// Talla: la interfaz. La misma en Mac, Windows y Linux (host-tauri, con el WebView del sistema) y en el navegador (vista previa con demo.json).
// La app manda el estado con window.Talla.estado(json); la interfaz pide cosas con host.enviar(accion, datos).
// El 3D es nuestro (ui/motor/): geometria.js arma las piezas en milímetros, armable.js dice si de verdad se pueden armar y
// visor.js las dibuja con WebGL, sin librerías.
//
// Dos pantallas. El TALLER: los proyectos, la escena 3D (que se abre en el aire de a poco, con el nombre de cada pieza) y la
// ficha. Y la MESA de diseño, para un proyecto nuevo: una frase («Quiero una repisa de pino de 18 mm, con caja y espiga…»)
// donde cada palabra subrayada se elige entre tarjetas CON SU DIBUJO, y al lado se explica qué es, cómo queda, qué pide y qué
// ojo hay que tener, ANTES de elegir. Nadie tiene que saber qué es un «encaje a presión» para usar la app: lo ve.
// Las piezas de interfaz (host.js, i18n.js, tema.*, componentes.*, bienvenida.*) no se editan aquí: ver AGENTS.md → «Piezas».
(() => {
  "use strict";
  // ── Puente con la app: pieza «host-ui». host.plataforma es "mac" | "windows" | "linux" | "web" (vista previa: simular()). ──
  const host = PiezaHost.crearHost({ nombre: "talla", global: "Talla", simular: (accion, d, c) => simular(accion, d, c) });
  const NOMBRE = "Talla";
  //: La vista previa del navegador no tiene IA ni disco: responde con datos de ejemplo. Se dice antes de apretar, no después.
  const ES_VISTA = host.plataforma === "web";
  const AVISO_VISTA = `<p class="aviso-vista">Esta es la vista previa en el navegador y aquí no hay IA: al apretar llega un diseño de ejemplo, no el tuyo. Para diseñar de verdad, abre la app de Talla.</p>`;
  const REPO = "talla-app/talla";
  const ENLACES = { sitio: "https://talla-app.github.io/talla/", codigo: `https://github.com/${REPO}`, comunidad: `https://github.com/${REPO}/discussions`,
    aportar: `https://github.com/${REPO}/blob/main/CONTRIBUTING.md` };
  const E = { config: {}, version: "", ias: [], ajustes: false, iniciada: false,
    recetas: [], elegida: "", receta: null, cargando: false, abierta: false, alambre: false, uso: false, sinGL: false,
    vista: "proyecto",   // la columna de la derecha: "proyecto" (la ficha), "planos", "lista" (qué comprar), "creativa", "corte",
                         // "modelo" (imprimir en 3D) o "precio"
    paso: 0,             // el paso del armado que se está mirando en 3D (1 es el primero; 0, ninguno)
    // Lo de la IA: el pedido escrito, si está trabajando, lo que propuso (todavía sin guardar) y por qué se rechazó.
    // `pila`: lo que se miraba antes de cada cambio de la IA, uno encima del otro. Deshacer es volver a una receta anterior
    // (la receta es la única fuente de verdad, así que no hay nada más que restaurar).
    pedido: "", pensando: false, propuesta: null, pila: [], problemas: [], fallo: "", negado: "", guardando: false, eliminando: false, eliminada: null, vuelve: false,
    // La conversación con la IA sobre el diseño que se mira (ver «Conversar con tu IA»): lo que se le preguntó y todavía no
    // responde ({de, que, desde, base, turno}), o null. `cambia`: la IA está haciendo los cambios que la persona aceptó.
    charlando: null, cambia: false,
    crea: null,          // la capa creativa: qué adorno se está armando ({pieza, motivo, modo, arreglo, cuantos, filas, tamano, n, giro, corre})
    // `nuevo`: la mesa de diseño. Lo elegido para un proyecto desde cero (tipo, estilo, material, grueso, unión), en qué
    // paso va (`paso`), si la madera se compra o es la del taller (`con`) y lo que se está anotando (`agrega`). null = cerrada.
    nuevo: null,
    // Lo que hay en el taller: tablas, barras, tubos, listones. Vive en la config (`tengo`), en este computador y nada más.
    // `conTengo`: la lista con que se pidió el diseño que se está mirando, para volver a revisarlo cuando se corrige.
    tengo: [], conTengo: null, pidioCon: null,
    // `enviado`: el último pedido a la IA, tal como partió. `corrige`: cuántas cosas le devolvió Talla para que corrija
    // (0 si no le ha devuelto nada). Es una sola vuelta: si la corrección tampoco pasa, se muestra por qué.
    enviado: null, corrige: 0, respaldo: null, manual: null, aprendido: {},
    porTipo: {}, compartido: {}, antesDeCompartir: null, comunidad: { estado: "", datos: null },
    cobroDe: "",         // de qué proyecto es el presupuesto que se mandó a guardar
    modeloDe: "",        // y de cuál es el modelo 3D que se mandó a guardar
    // Compartir un proyecto. `publicar`: el diálogo para publicar el que se mira ({id, foto, chica, leyendo, armando, listo…}).
    // `galeria`: los proyectos de la comunidad ({estado, proyectos, bajados, viendo…}); null = cerrada. `fotos`: la foto
    // chica de cada proyecto de la comunidad que ya llegó, en base64 ({id: jpeg}).
    publicar: null, galeria: null, fotos: {},
    // Las tarifas del taller para el presupuesto (el valor de la hora, el nombre, la nota). Viven en la config
    // (`presupuesto`), en este computador. null = todavía no se leen.
    tarifas: null,
    rotulos: true,       // los nombres de las piezas sobre el 3D
    primera: true };
  const raiz = document.getElementById("app");
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

  // ── Idiomas: pieza «i18n». Las claves son la frase en español; el inglés, en idiomas/en.json (todo texto nuevo va ahí). ──
  const faltantes = new Set();   // las pruebas del navegador (pruebas/interfaz/) revisan que no quede nada sin traducir
  const i18n = PiezaI18n.crear({ faltantes });
  // Aquí T y Tp devuelven TEXTO, sin escapar: todo lo que va al HTML pasa por esc() al escribirse, o va a textContent. La T de
  // la pieza ya viene escapada, y una comilla escapada dos veces se lee «&#39;» en la pantalla (en inglés, «the other&#39;s slot»).
  const Tp = i18n.Tp, T = i18n.Tp;
  let idiomaElegido = null;
  async function cargarIdioma(elegido) {
    // Lo recién elegido > ?idioma= (vista previa y pruebas) > lo guardado > el del sistema.
    if (elegido) idiomaElegido = elegido;
    await i18n.cargar(i18n.elegir({ elegido: idiomaElegido, config: E.config.idioma_ui }));
    document.documentElement.lang = i18n.idioma;
  }
  // Una cuenta con su palabra, en singular o en plural: las dos frases van enteras a idiomas/en.json.
  const cuenta = (n, una, varias) => (n === 1 ? T(una) : Tp(varias, { n }));
  // Los nombres y las descripciones de una receta vienen con sus idiomas adentro ({"es": …, "en": …}).
  const suyo = (textos) => (textos && (textos[i18n.idioma] || textos.es || textos.en)) || "";

  // Las palabras de los enums de la receta (bin/receta_formato.py). Se traducen como cualquier frase.
  const MATERIAL = { mdf: "MDF", terciado: "Terciado", pino: "Pino", nativa: "Madera nativa", acrilico: "Acrílico",
    pvc: "PVC", policarbonato: "Policarbonato", "aluminio-compuesto": "Aluminio compuesto" };
  // El tipo de objeto, en el orden de bin/receta_formato.py → CATEGORIAS. El orden es el de la lista de proyectos.
  const TIPO = { silla: "Sillas", sitial: "Sitiales", piso: "Pisos", "piso-bar": "Pisos de bar", banco: "Bancos", banca: "Bancas",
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
  const UNO = { silla: "Silla", sitial: "Sitial", piso: "Piso", "piso-bar": "Piso de bar", banco: "Banco", banca: "Banca", sofa: "Sofá",
    mesa: "Mesa de comedor", "mesa-centro": "Mesa de centro", "mesa-lateral": "Mesa lateral", "mesa-terraza": "Mesa de terraza",
    escritorio: "Escritorio", cama: "Cama", velador: "Velador", repisa: "Repisa", estante: "Estante", mueble: "Mueble",
    caja: "Caja", organizador: "Organizador", "mueble-tv": "Mueble de TV", "mueble-vinilos": "Mueble para tocadiscos",
    "rack-audio": "Rack de equipos", "pedestal-parlante": "Pedestal de parlante", lampara: "Lámpara de mesa", "lampara-pie": "Lámpara de pie",
    "lampara-techo": "Lámpara de techo", aplique: "Aplique", espejo: "Espejo", reloj: "Reloj", letrero: "Letrero",
    decoracion: "Decoración", trofeo: "Trofeo", bartop: "Arcade de sobremesa", arcade: "Arcade de pie", "control-arcade": "Control arcade",
    "base-de-baile": "Base de baile", "taca-taca": "Taca taca", "taca-taca-grande": "Taca taca grande", "tablero-de-juego": "Tablero de juego", repuesto: "Repuesto", maceta: "Macetero", juguete: "Juguete", utensilio: "Utensilio", soporte: "Soporte",
    pieza: "Pieza suelta" };
  //: Un tipo con su artículo, para la frase de la mesa: «Quiero una repisa…».
  const UN = { silla: "una silla", sitial: "un sitial", piso: "un piso", "piso-bar": "un piso de bar", banco: "un banco",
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
  const SECCION = { asientos: "Asientos", mesas: "Mesas", dormitorio: "Dormitorio", guardar: "Guardar", "tele-y-musica": "Tele y música", luz: "Luz",
    adorno: "Pared y adorno", juegos: "Juegos", repuestos: "Repuestos", otros: "Otros" };
  //: Cada tipo en una línea, para la tarjeta: lo que lo distingue de sus vecinos de familia.
  const TIPO_LEMA = {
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
  const MEDIDA_TIPO = { asiento: "asiento a {a}–{b} mm del suelo", cubierta: "cubierta a {a}–{b} mm del suelo",
    alto: "{a}–{b} mm de alto", ancho: "{a}–{b} mm de ancho", fondo: "{a}–{b} mm de fondo", largo: "{a}–{b} mm de largo",
    diametro: "{a}–{b} mm de diámetro" };
  //: Dónde va lo que no se apoya en el suelo de una casa. Lo demás no lleva nota.
  const DONDE_VA = { techo: "Cuelga del techo: tiene que pesar poco.",
    pared: "Va fijo a la pared: tiene que pesar poco y traer por dónde fijarlo.",
    intemperie: "Afuera: el agua tiene que correr, y el MDF no sirve." };
  //: Lo que hay que saber de un tipo ANTES de elegirlo, cuando hay algo que saber. Lo demás no lleva nota: no se rellena.
  const NOTA_TIPO = {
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
  const USO_LLEVA = {
    mesa: "La mesa o el mueble donde se apoya.", pared: "La pared donde va fijo.", techo: "El techo de donde cuelga.",
    persona: "Una persona de 1,70 m, para ver el tamaño.", luz: "La ampolleta, con su soquete y su cable.",
    loza: "Platos y vasos.", libro: "Un libro y una taza.", computador: "Un computador.", libros: "Libros.",
    colchon: "El colchón y la almohada.", cojin: "El cojín del asiento.", planta: "Una planta.", agujas: "Las agujas.",
    vidrio: "El espejo.", pantalla: "La pantalla.", botones: "Los botones.", mangos: "Los mangos y la pelota.",
  };
  //: Los repuestos (bin/receta_formato.py → REGLA_REPUESTO, PARA, AJUSTES y HOLGURA; pruebas/test_app.py revisa que no se
  //: separen). La regla se lee ANTES de elegir el tipo, y es la misma frase que va al pedido de la IA.
  const REGLA_REPUESTO = "Nada de lo que dependa la seguridad: frenos, dirección, suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas, electricidad de red, sillas de niños, cascos. De un auto, solo interior y soportes de accesorios, y nada cerca del motor (el acrílico y el PVC se ablandan con el calor).";
  //: Para qué es un repuesto: cada dato con su tope de letras. Lo escribe la persona.
  const PARA = { marca: 40, modelo: 60, anio: 12, pieza: 80 };
  const PARA_ES = { marca: "Marca", modelo: "Modelo", anio: "Año", pieza: "Qué pieza es" };
  //: Cómo calza con la pieza original, y la holgura que Talla sugiere para cada ajuste, en mm.
  const AJUSTE = { apretado: 0, justo: 0.2, suelto: 0.5 };
  const AJUSTE_ES = { apretado: "Apretado", justo: "Justo", suelto: "Suelto" };
  const AJUSTE_DICE = { apretado: "Entra a presión y no se mueve.", justo: "Entra con la mano y no baila.",
    suelto: "Entra fácil y se puede mover." };
  const HOLGURA = [0, 3];
  //: Lo que dice un repuesto donde se vea: en su ficha, en la galería y antes de publicarlo.
  const NO_ORIGINAL = "Es un repuesto hecho con Talla: no es una pieza original, y se usa bajo la responsabilidad de quien lo corta.";
  //: Una réplica de algo que existe (bin/receta_investiga.py): el tope del nombre de lo que se copia, las medidas que se
  //: anotan y entre qué valores van, en mm. Los mismos REPLICA_DE, REPLICA_MEDIDAS y REPLICA_RANGO de bin/receta_formato.py
  //: (pruebas/test_app.py revisa que no se separen).
  const REPLICA = { de: 80, medidas: ["alto", "ancho", "fondo", "largo", "diametro", "asiento", "cubierta"], rango: [10, 3000] };
  const MEDIDA_REPLICA = { alto: "Alto total", ancho: "Ancho", fondo: "Fondo", largo: "Largo", diametro: "Diámetro",
    asiento: "Alto del asiento", cubierta: "Alto de la cubierta" };
  //: El aviso de una réplica: en su ficha, en la galería y antes de publicarla. La misma frase de
  //: bin/proyecto_formato.py (BASADO_EN), que usa el catálogo.
  const BASADO_EN = "Basado en «{de}». No es el original.";
  //: Lo que no va en un texto de una réplica: lo que el formato de la receta rechaza (receta_formato.RAROS) y los
  //: caracteres de control o de dirección del texto.
  const RAROS_REPLICA = /[<>{}\\`\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;
  const limpioReplica = (x, max) => String(x == null ? "" : x).replace(RAROS_REPLICA, " ").replace(/\s+/g, " ").trim().slice(0, max);
  const ESTILO = { "mid-century": "Mid-century", japandi: "Japandi", escandinavo: "Escandinavo",
    industrial: "Industrial", brutalista: "Brutalista", shaker: "Shaker", "art-deco": "Art déco", rustico: "Rústico",
    bauhaus: "Bauhaus", minimalista: "Minimalista", organico: "Orgánico", parametrico: "Paramétrico", infantil: "Infantil",
    retro: "Retro años 80" };
  //: Qué pide cada estilo. Son las mismas propiedades de bin/receta_formato.py → ESTILOS, dichas para quien va a elegir.
  //: Cada estilo en pocas palabras, para la tarjeta. Vale para cualquier tipo de objeto: no habla de patas ni de repisas.
  const ESTILO_LEMA = {
    "mid-century": "Curvas suaves, apoyos finos", japandi: "Recto y sereno, encaje a la vista",
    escandinavo: "Claro, liviano y redondeado", industrial: "Marco a la vista, cantos vivos", brutalista: "Macizo y sin adornos",
    shaker: "Sencillo y útil", "art-deco": "Escalones y simetría", rustico: "Grueso, con el encaje a la vista",
    bauhaus: "Círculos y rectas, sin adorno", minimalista: "Cantos rectos, encaje escondido", organico: "Curvas libres",
    parametrico: "Costillas encajadas en cruz", infantil: "Todo redondeado, sin puntas", retro: "Ángulos y biseles",
  };
  const ESTILOS_DICE = {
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
  const ESTILO_OJO = {
    organico: "Donde una pieza se apoya en otra, el canto sigue recto: ahí va el encaje.",
    parametrico: "Son muchas piezas parecidas y muchas ranuras. Va mejor con encaje a presión, y el ancho de cada ranura es el grueso real de tu plancha.",
    infantil: "Redondear las puntas no lo hace seguro para un niño: Talla no revisa eso. Fija a la pared lo que se pueda volcar.",
  };
  const UNION = { "caja-y-espiga": "Caja y espiga", "cola-de-milano": "Cola de milano", "encaje-a-presion": "Encaje a presión",
    "ranura-y-lengueta": "Ranura y lengüeta", tarugo: "Tarugos", tornillo: "Tornillos", clavo: "Clavos", cuna: "Cuñas", pegado: "Pegado" };
  //: La unión dentro de la frase de la mesa.
  const CON_UNION = { "caja-y-espiga": "con caja y espiga", "cola-de-milano": "con cola de milano",
    "encaje-a-presion": "con encaje a presión", "ranura-y-lengueta": "con ranura y lengüeta", tarugo: "con tarugos",
    tornillo: "con tornillos", clavo: "con clavos", cuna: "con cuñas", pegado: "solo con cola" };
  const DESARMA = { si: "Se desarma", "sin-cola": "Se desarma si no lleva cola", no: "No se desarma" };
  //: Lo que la CNC no corta (ui/motor/cuerpos.js → FORMAS): una barra, un tubo, un listón. «Fierro» es como se le dice aquí.
  const FORMA = { "barra-redonda": "Barra redonda", "tubo-redondo": "Tubo redondo", "tubo-cuadrado": "Tubo cuadrado",
    pletina: "Pletina", angulo: "Ángulo", "varilla-roscada": "Varilla roscada", "palo-redondo": "Palo redondo", liston: "Listón", tablero: "Tablero a medida" };
  const FORMA_DICE = {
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
  const MATERIAL_EXTRA = { acero: "Fierro", aluminio: "Aluminio", bronce: "Bronce", madera: "Madera" };
  // Los componentes comprados (COMPONENTES en bin/receta_formato.py), como se nombran en una frase.
  const COMPONENTE = { "boton-30": "un botón arcade de 30 mm", "boton-24": "un botón arcade de 24 mm", "ventilador-80": "un ventilador de 80 mm",
    "ventilador-120": "un ventilador de 120 mm", "parlante-visaton-fr10": "un parlante Visaton FR 10, de 10 cm",
    "parlante-visaton-frs8": "un parlante Visaton FRS 8, de 8 cm" };
  // El rótulo va entero, con su unidad: así se traduce como una frase y no como pedazos pegados.
  const MEDIDA = { diametro: "Diámetro (mm)", pared: "Pared (mm)", lado: "Lado (mm)", ancho: "Ancho (mm)", espesor: "Espesor (mm)",
    alto: "Alto (mm)" };
  //: Medidas de muestra para dibujar cada forma en su tarjeta, y para que el formulario no parta en blanco.
  const MEDIDAS_TIPICAS = { "barra-redonda": [12], "tubo-redondo": [25, 2], "tubo-cuadrado": [25, 2], pletina: [30, 4],
    angulo: [25, 3], "varilla-roscada": [10], "palo-redondo": [24], liston: [40, 20], tablero: [600, 6] };
  //: Por qué la CNC no corta eso. Se muestra en la opción apagada: preguntar «¿lo cortas con la CNC?» y no decir por qué no
  //: deja a la persona pensando que es un botón roto.
  const NO_CNC = {
    acero: "Esta router es para madera y plásticos. El fierro rompe la fresa y puede soltar la pieza.",
    aluminio: "El aluminio macizo no está probado en esta máquina. Talla no lo ofrece hasta medirlo.",
    bronce: "Esta router es para madera y plásticos. El bronce rompe la fresa.",
    madera: "Un palo o un listón es muy angosto para sujetarlo plano en la mesa. Se corta a mano.",
  };
  //: Lo mismo, cuando la razón es de la forma y no del material.
  const NO_CNC_FORMA = { tablero: "Va como tablero comprado porque no cabe en la superficie de corte. Pídelo cortado a medida." };
  /** La primera letra en minúscula, para meter un nombre en una frase. «MDF» y «PVC» se quedan como están. */
  const baja = (t) => (t && t !== t.toUpperCase() ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  /** La primera letra en mayúscula: «una caja» abre una frase como «Una caja». */
  const alta = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
  const mm = (x) => TallaPlano.medida(x);

  // ── Tema (sistema, claro u oscuro) y componentes (diálogos, avisos, Tu IA, actualizaciones, Acerca de) ──
  const tema = PiezaTema.crear({ guardar: (v) => { E.config.tema = v; host.enviar("config", { tema: v }); } });
  const ui = PiezaComponentes.crear({
    i18n, host, app: NOMBRE, repo: REPO, version: () => E.version, pintar, mantenerCampos: true,
    cerrar: () => { E.ajustes = false; E.publicar = null; pintar(); },   // Esc, el velo o ✕ sobre un diálogo de la app
    retener: (...a) => bv.retener(...a),               // mientras se elige el idioma, los avisos esperan
    elegirIA: (id) => { E.config.ia = id; host.enviar("config", { ia: id }); },
  });
  const toast = (frase, o) => ui.aviso(frase, o);

  // ── Bienvenida: pieza «bienvenida». El idioma siempre primero y solo en la pantalla; después, los pasos de la app. ──
  const bv = PiezaBienvenida.crear({
    i18n, pintar, mostrarAviso: (...a) => toast(...a),
    guardarIdioma: (c) => { E.config.idioma_ui = c; host.enviar("config", { idioma_ui: c }); },
    cargarIdioma: (c) => cargarIdioma(c),
    terminar: () => { E.config.bienvenida = true; host.enviar("config", { bienvenida: true }); },
  });
  bv.sumarPaso({ id: "hola", orden: 10, titulo: "Te damos la bienvenida", saltable: false,
    cuerpo: () => `<p><b data-sin-traducir>${esc(NOMBRE)}</b></p>
      <p>Diseña muebles, letreros y cajas, y córtalos en tu CNC sin saber CAD ni código G.</p>
      <p>Elige un proyecto, míralo por todos lados y ábrelo en el aire para ver cómo encaja cada pieza.</p>` });
  bv.sumarPaso({ id: "ia", orden: 20, titulo: "Elige tu IA", puede: () => !!E.config.ia,
    cuerpo: () => `<p>Dile a tu IA qué quieres hacer y te lo diseña. Usa la que ya tienes, con tu cuenta.</p>${ui.filasIA({ ias: E.ias, elegida: E.config.ia })}` });

  // ── El visor 3D ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  // El lienzo se crea una sola vez y se muda al DOM después de cada pintado: así el contexto de WebGL no se pierde ni se
  // acumulan contextos (el navegador tiene un tope). Si no hay WebGL, la app lo dice y sigue andando.
  // Es UN visor para las dos pantallas: en el taller muestra el proyecto y en la mesa, la muestra de lo que se está por elegir.
  const lienzo = document.createElement("canvas");
  lienzo.className = "lienzo";
  let visor = null;
  function abrirVisor() {
    if (visor || E.sinGL) return visor;
    visor = TallaVisor.crear(lienzo, {
      alSinGL: () => { E.sinGL = true; visor = null; },
      alDibujar,
      // En la mesa, tocar la muestra la abre y la cierra: es la forma de ver cómo entra una pieza en la otra.
      // En el taller, tocar una pieza la suma a las elegidas para conversar con tu IA (las patas de un banco son varias
      // piezas); tocar otra copia de la misma cambia la copia, y tocar la misma copia otra vez la suelta.
      alTocar: (q) => {
        if (E.nuevo) { if (visor) visor.explotar(visor.estado().t > 0.5 ? 0 : 1); return; }
        const r = mirando(), c = charlaDe(r);
        if (!q || !c || q.clase === "pared" || E.vista === "corte") return;
        elegirPieza(q.pieza, q.copia);
      },
    });
    return visor;
  }
  /** Después de cada cuadro del 3D: la perilla del recorrido sigue a la animación y los nombres siguen a las piezas. */
  function alDibujar() {
    if (!visor || E.nuevo) return;
    const e = visor.estado();
    const perilla = document.getElementById("recorrido");
    if (perilla && document.activeElement !== perilla) perilla.value = String(Math.round(e.t * 1000));
    rotular(e);
  }
  /**
   * Los nombres de las piezas sobre el 3D, y la línea que une cada pieza con su lugar. El visor dice dónde está cada cuerpo en
   * la pantalla; aquí se decide qué nombre se muestra y dónde, para que no se pisen. Va en un SVG encima del lienzo: sus
   * atributos de posición no son estilos en línea, así que la CSP los deja.
   * Una pieza armada no lleva nombre (armadas se tapan entre sí): el nombre aparece cuando la pieza sale, o cuando el puntero
   * pasa por encima.
   */
  function rotular(e) {
    const svg = document.getElementById("rotulos");
    if (!svg) return;
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    const rs = E.rotulos && w > 40 ? visor.rotulos() : [];
    const n1 = (x) => Math.round(x * 10) / 10;
    let guias = "";
    const porPieza = new Map();
    for (const r of rs) {
      if (r.tono < 0.5) continue;
      const lejos = Math.hypot(r.x - r.x0, r.y - r.y0);
      if (lejos > 8) {
        guias += `<line class="guia" x1="${n1(r.x0)}" y1="${n1(r.y0)}" x2="${n1(r.x)}" y2="${n1(r.y)}" opacity="${n1(Math.min(1, r.abre * 1.4))}"/>`
          + `<circle class="casa" cx="${n1(r.x0)}" cy="${n1(r.y0)}" r="1.6" opacity="${n1(Math.min(1, r.abre * 1.4))}"/>`;
      }
      // De las copias de una pieza, se nombra la que más salió; entre iguales, la que está más cerca.
      const ya = porPieza.get(r.pieza);
      if (!ya || r.abre > ya.r.abre + 0.01 || (Math.abs(r.abre - ya.r.abre) <= 0.01 && r.hondo < ya.r.hondo)) {
        porPieza.set(r.pieza, { r, copias: ya ? ya.copias + 1 : 1 });
      } else ya.copias++;
    }
    const nombres = [];
    for (const [pieza, { r, copias }] of porPieza) {
      const fuerza = e.resalta === pieza ? 1 : Math.max(0, Math.min(1, (r.abre - 0.25) / 0.45));
      if (fuerza <= 0.02 || r.x < -20 || r.x > w + 20 || r.y < -20 || r.y > h + 20) continue;
      const lado = r.x >= w / 2 ? 1 : -1;
      nombres.push({ pieza, copias, r, fuerza, lado, lx: r.x + lado * 30, ly: r.y - 16 });
    }
    // Por cada lado, de arriba hacia abajo, y ninguno a menos de 19 px del anterior.
    let html = "";
    for (const lado of [-1, 1]) {
      const fila = nombres.filter((x) => x.lado === lado).sort((a, b) => a.ly - b.ly);
      let piso = 14;
      for (const x of fila) {
        x.ly = Math.max(x.ly, piso);
        piso = x.ly + 19;
        const lx = Math.max(10, Math.min(w - 10, x.lx)), ly = Math.min(h - 8, x.ly);
        const texto = esc(x.pieza) + (x.copias > 1 ? " ×" + x.copias : "");
        html += `<g class="nombre${x.r.cnc ? "" : " no-cnc"}${e.resalta === x.pieza ? " encima" : ""}" opacity="${n1(x.fuerza)}">`
          + `<path class="tiro" d="M${n1(x.r.x)} ${n1(x.r.y)}L${n1(lx)} ${n1(ly)}h${lado * 6}"/>`
          + `<circle class="ancla" cx="${n1(x.r.x)}" cy="${n1(x.r.y)}" r="2.6"/>`
          + `<text x="${n1(lx + lado * 10)}" y="${n1(ly + 4)}" text-anchor="${lado > 0 ? "start" : "end"}">${texto}</text></g>`;
      }
    }
    svg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
    svg.innerHTML = guias + html;
  }
  //: Lo que cada proyecto lleva en uso (ui/motor/uso.js). Se calcula una vez por receta: la ficha se pinta muchas veces.
  const usos = new WeakMap();
  function usoDe(r) {
    if (!r || typeof r !== "object") return TallaUso.de(null);
    if (!usos.has(r)) usos.set(r, TallaUso.de(r));
    return usos.get(r);
  }
  /** Lo que se le pasa al 3D: el proyecto solo, o el proyecto en uso. Lo de uso no es de la receta: se arma al dibujar. */
  const paraVisor = (r) => (E.uso && r ? TallaUso.con(r, usoDe(r)) : r);
  /** Pone o saca del 3D lo que el proyecto lleva en uso, sin la animación de llegada. El proyecto queda armado. */
  function usoAlVisor() {
    const r = mirando(), v = r && abrirVisor();
    if (!v) return;
    tentativaEnVisor = null;
    E.abierta = false;
    E.paso = 0;
    E.alambre = false;
    v.poner(paraVisor(r));
    v.fijar(piezasCharla(r).map((p) => p.id));
    v.compilar(1, 0);
    v.recorrido(0);
    v.aparecer(1, 0);
  }
  /** Pone un proyecto en la escena. Lo que trae la IA entra como bosquejo, se compila solo y da una vuelta: se presenta. */
  function mostrarReceta(r, { bosquejo = false } = {}) {
    const v = abrirVisor();
    if (!v || !r) return;
    tentativaEnVisor = null;      // lo que se mira manda: la prueba de la capa creativa, si la hay, se vuelve a poner sola
    E.abierta = false;
    E.alambre = bosquejo;
    v.poner(paraVisor(r));
    v.fijar(piezasCharla(r).map((p) => p.id));    // las piezas elegidas para conversar siguen encendidas
    v.zoom(1);
    v.compilar(bosquejo ? 0 : 1, 0);
    v.recorrido(0);
    v.aparecer(0, 0);
    v.aparecer(1, 700);
    if (bosquejo) {
      v.girar(0.6, 0.42);
      v.orbitar(true);
      // Primero la forma, después la pieza terminada.
      setTimeout(() => { if (E.alambre && visor && !E.nuevo) { E.alambre = false; visor.compilar(1, 1400); pintar(); } }, 800);
    } else if (E.primera) {
      v.girar(0.1, 0.3);                // el primer proyecto de la sesión llega girando hasta su lugar
      v.mirar(0.6, 0.42, 1300);
    } else v.girar(0.6, 0.42);
    E.primera = false;
  }
  /**
   * Lo que la app aprendió del taller: con qué material, grueso, unión y estilo se trabaja de verdad aquí. Se escribe solo
   * cuando la persona guarda un proyecto, vive en su computador (la config de la app) y no sale a ninguna parte. No es
   * telemetría ni un perfil: es que el proyecto número diez no empiece pidiendo lo mismo que el primero.
   */
  function aprendido() {
    const c = E.config || {};
    const plancha = String(c.prefiere_plancha || "").split("x").map(Number).filter((n) => n > 0);
    return {
      tipo: TIPO[c.prefiere_tipo] ? c.prefiere_tipo : "repisa",
      estilo: ESTILO[c.prefiere_estilo] ? c.prefiere_estilo : "",
      material: MATERIAL[c.prefiere_material] ? c.prefiere_material : "mdf",
      grueso: Number(c.prefiere_grueso) > 0 ? Number(c.prefiere_grueso) : 15,
      union: UNION[c.prefiere_union] ? c.prefiere_union : "caja-y-espiga",
      plancha: plancha.length === 2 ? plancha : [1520, 2440],
      nuevo: !c.prefiere_material,
    };
  }
  /** Lo que se acaba de usar pasa a ser lo que la app espera la próxima vez. */
  function aprender(r) {
    if (!r || !r.material) return;
    const c = {
      prefiere_tipo: r.categoria, prefiere_material: r.material.tipo,
      prefiere_grueso: String(r.material.grueso), prefiere_union: r.union,
      prefiere_plancha: (r.material.plancha || []).join("x"),
    };
    if (r.estilo) c.prefiere_estilo = r.estilo;
    Object.assign(E.config, c);
    host.enviar("config", c);
  }

  /** La receta que se está mirando: la propuesta de la IA manda sobre la guardada. */
  const mirando = () => E.propuesta || E.receta;

  // ── Lo que se ve ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  function tarjeta(r) {
    const elegida = r.id === E.elegida && !E.propuesta;
    return `<button type="button" class="receta${elegida ? " elegida" : ""}" data-receta="${esc(r.id)}" aria-pressed="${elegida}">
      <span class="receta-nombre" data-sin-traducir>${esc(suyo(r.nombre))}</span>
      <span class="receta-pie" data-sin-traducir>${esc([...new Set([r.material, ...(r.materiales || []).map((x) => x.tipo)])]
        .map((x, i) => (i ? baja(T(MATERIAL[x] || x)) : T(MATERIAL[x] || x))).join(" + "))}${
        r.estilo ? " · " + esc(T(ESTILO[r.estilo] || r.estilo)) : ""}</span>
      <span class="receta-pie suave" data-sin-traducir>${esc(cuenta(r.cortes, "1 pieza por cortar", "{n} piezas por cortar"))}${
        r.origen === "comunidad" && r.autor ? " · @" + esc(r.autor) : ""}</span>
    </button>`;
  }
  /** Los proyectos agrupados por tipo de objeto, en el orden del formato. Es la forma de encontrar algo cuando hay cuarenta. */
  function proyectos() {
    if (!E.recetas.length) return `<p class="suave">${E.cargando ? "Buscando proyectos…" : "Todavía no hay proyectos."}</p>`;
    const orden = Object.keys(TIPO);
    const grupos = new Map();
    for (const r of E.recetas) {
      const k = orden.includes(r.categoria) ? r.categoria : "pieza";
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(r);
    }
    // Un solo grupo no es una agrupación: se muestra la lista sola, sin el título que no distingue nada.
    if (grupos.size < 2) return E.recetas.map(tarjeta).join("");
    return [...grupos.entries()]
      .sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
      .map(([k, rs]) => `<h3 class="grupo" data-sin-traducir>${esc(T(TIPO[k] || k))} <span class="suave">${rs.length}</span></h3>${
        rs.map(tarjeta).join("")}`).join("");
  }

  // ── La mesa de diseño: un proyecto nuevo desde cero ───────────────────────────────────────────────────────────────────────
  // Lo que se elige acá NO es decoración: el tipo dice cuánto peso tiene que aguantar, el material decide qué fresa sirve y
  // el estilo trae sus propiedades de medida. La fresa no se elige: la elige el motor para ese material y para esta máquina.
  //
  // Cada opción es una tarjeta con su dibujo, y los dibujos no son imágenes pegadas: son geometría de verdad
  // (ui/motor/muestras.js) pasada por el mismo motor que dibuja los proyectos. La muestra de una unión es un encaje que pasa la
  // revisión de armado, en el material y el grueso que la persona eligió.
  // El estilo va antes que el material: de las dos cosas juntas (para qué es y cómo se ve) sale el material que se sugiere.
  const PASOS = ["tipo", "estilo", "material", "union", "pedido"];
  const PREGUNTA = { tipo: "¿Qué vas a hacer?", estilo: "¿Con qué estilo?", material: "¿De qué lo hacemos?",
    union: "¿Cómo se unen las piezas?", pedido: "¿Algo más que tu IA deba saber?" };
  const M = TallaMuestras, Cu = TallaCuerpos;
  const COLORES = {}, ALFA = {};
  for (const [k, v] of Object.entries(TallaVisor.MATERIALES)) { COLORES[k] = v.color; ALFA[k] = v.alfa; }

  /** El dibujo en líneas de una muestra, hecho una vez: el color lo pone el CSS, así que sirve en claro y en oscuro. */
  const dibujos = new Map();
  function dibujo(clave, hacer, opc) {
    if (!dibujos.has(clave)) {
      let svg = "";
      try {
        const r = hacer();
        svg = r ? TallaDibujo.svg(Cu.de(r), { abre: 1, fijo: true, ...opc }) : "";
      } catch {
        svg = "";
      }
      dibujos.set(clave, svg);
    }
    return dibujos.get(clave);
  }

  /** Las tablas del taller, juntas por material y grueso: un proyecto es de UN material y UN grueso. La de más madera primero. */
  function gruposTablas() {
    const gs = new Map();
    for (const t of E.tengo) {
      if (t.que !== "tabla") continue;
      const k = t.material + "|" + t.grueso;
      if (!gs.has(k)) gs.set(k, { clave: k, material: t.material, grueso: t.grueso, tablas: [], area: 0 });
      const g = gs.get(k);
      g.tablas.push(t);
      g.area += t.ancho * t.largo * t.cantidad;
    }
    return [...gs.values()].sort((a, b) => b.area - a.area);
  }
  const grupoElegido = (n) => { const gs = gruposTablas(); return gs.find((g) => g.clave === n.grupo) || gs[0] || null; };
  /** Con qué se va a trabajar: el material y el grueso de tus tablas si usas lo que tienes, o los que elegiste. */
  function conQue(n) {
    const g = n.con === "tengo" ? grupoElegido(n) : null;
    return g ? { material: g.material, grueso: g.grueso, grupo: g, union: n.union }
      : { material: n.material, grueso: Number(n.grueso) > 0 ? Number(n.grueso) : 15, grupo: null, union: n.union };
  }
  /** Lo que se le cuenta a la IA y lo que después se revisa: las tablas del grupo elegido y todo lo demás que hay. */
  function tengoParaPedir(n) {
    if (n.con !== "tengo") return null;
    const g = grupoElegido(n);
    // Las tablas del material de arriba y las de cada otro material: cada pieza se revisa contra las de su material.
    const otros = otrosDe(n).flatMap((o) => (gruposTablas().find((x) => x.material === o.material && Number(x.grueso) === o.grueso) || { tablas: [] }).tablas);
    const l = [...(g ? g.tablas : []), ...otros, ...E.tengo.filter((x) => x.que === "extra")];
    return l.length ? l : null;
  }
  // La fresa del proyecto la elige el motor para ese material, ese grueso y esa unión: con un material delgado y una unión
  // de encaje, la fresa tiene que entrar en encajes del grueso del material (ui/motor/fresas.js: F.paraProyecto).
  const fresaDe = (q) => TallaFresas.paraProyecto(q.material, q.grueso, q.union);
  //: Los materiales de más que lleva un proyecto, aparte del de arriba: el mismo tope de receta_formato.MAX_MATERIALES.
  const MATERIALES_MAX = 3;
  //: Lo más que se escribe de para qué es cada uno («la pantalla»): el mismo tope de LARGO_PARA en bin/receta.py.
  const PARA_MATERIAL = 60;
  /** «acrílico de 5 mm»: un material en el medio de una frase. */
  const materialEnFrase = (tipo, grueso) => Tp("{material} de {g} mm", { material: baja(T(MATERIAL[tipo] || tipo)), g: mm(grueso) });
  /**
   * Los otros materiales que eligió la persona en la mesa (una lámpara con la base de madera y la pantalla de acrílico),
   * los que cuentan: uno igual al de arriba o repetido no se suma, y con lo que hay en el taller, solo los que están entre
   * sus tablas.
   */
  function otrosDe(n) {
    const q = conQue(n), tengo = n.con === "tengo", vistos = new Set([`${q.material}|${q.grueso}`]), out = [];
    for (const o of n.otros || []) {
      const g = Number(o.grueso) || 0, llave = `${o.material}|${g}`;
      if (!MATERIAL[o.material] || !(g > 0) || vistos.has(llave)) continue;
      if (tengo && !gruposTablas().some((x) => x.material === o.material && Number(x.grueso) === g)) continue;
      vistos.add(llave);
      out.push({ material: o.material, grueso: g, para: String(o.para || "").trim() });
    }
    return out.slice(0, MATERIALES_MAX);
  }
  /**
   * Los materiales del proyecto como van al pedido. La fresa de cada uno la elige el motor con los gruesos que entran en
   * sus encajes (F.paraProyecto), y los pares que no se pueden encajar salen de F.entra: la IA recibe los mismos números
   * con que después se revisa el diseño. `texto` es el campo «materiales» de bin/receta.py (_materiales_de), "" con uno solo.
   */
  function materialesParaPedir(q, otros, union) {
    const todos = [{ tipo: q.material, grueso: q.grueso }, ...otros.map((o) => ({ tipo: o.material, grueso: o.grueso }))];
    const gruesos = todos.map((m) => m.grueso);
    const fresa = TallaFresas.paraProyecto(q.material, q.grueso, union, gruesos);
    if (!otros.length) return { fresa, texto: "", sinFresa: [] };
    const numero = (x) => Number(String(x).replace(",", "."));
    const noEntran = [];
    if (TallaFresas.ENCAJAN.includes(union)) {
      for (const h of todos) {
        for (const e of todos) {
          if (h === e) continue;
          const r = TallaFresas.entra(h, e);
          if (!r.fresa) noEntran.push({ entra: e.tipo, ge: e.grueso, hospeda: h.tipo, gh: h.grueso,
            ...(r.valores && r.valores.d ? { d: numero(r.valores.d), l: numero(r.valores.l) } : {}) });
        }
      }
    }
    const sinFresa = [];
    const lista = otros.map((o) => {
      const f = TallaFresas.paraProyecto(o.material, o.grueso, union, gruesos);
      if (!f) sinFresa.push(o);
      return { material: o.material, grueso: o.grueso, para: o.para || "", ...(f ? { fresa: f.id, pasada: f.corte.pasada } : {}) };
    });
    return { fresa, texto: JSON.stringify({ otros: lista, noEntran }), sinFresa };
  }
  /** Los otros materiales de una receta, como los elige la persona: así una corrección los mantiene. */
  const otrosDeReceta = (r) => TallaGeo.materiales(r).slice(1).map((m) => ({ material: m.tipo, grueso: m.grueso, para: "" }));
  /** Una frase de muestras.js → ENTRE en el idioma de la pantalla: los materiales con su nombre y las medidas en mm. */
  function entreEnPalabras(p) {
    const v = { ...p.valores };
    for (const k of ["entra", "hospeda", "a", "b", "madera", "plastico", "otro", "material"]) if (MATERIAL[v[k]]) v[k] = baja(T(MATERIAL[v[k]]));
    // Los gruesos como en el resto de la mesa; el diámetro de la fresa con la coma del idioma, como en «Corte».
    for (const k of ["ge", "gh", "g", "ga", "gb", "d", "l", "min"]) {
      const x = Number(String(v[k]).replace(",", "."));
      if (v[k] != null && Number.isFinite(x)) v[k] = k === "d" ? decimal(x) : mm(x);
    }
    if (UNION[v.union]) v.union = baja(T(UNION[v.union]));
    // Las frases del motor van en minúscula y sin punto, para ir dentro de otra; aquí van solas.
    const s = Tp(p.frase, v);
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  }
  /** Lo que pasa entre cada par de materiales del proyecto con esta unión (ui/motor/muestras.js → ENTRE), sin repetir. */
  function entreDe(todos, union) {
    const out = [], vistas = new Set();
    for (let i = 0; i < todos.length; i++) {
      for (let j = i + 1; j < todos.length; j++) {
        for (const p of M.ENTRE({ tipo: todos[i].material, grueso: todos[i].grueso }, { tipo: todos[j].material, grueso: todos[j].grueso }, union)) {
          const texto = entreEnPalabras(p);
          if (!vistas.has(texto)) { vistas.add(texto); out.push({ gravedad: p.gravedad, texto, noEntra: /no entra en una caja/.test(p.frase) }); }
        }
      }
    }
    return out;
  }
  /**
   * Lo que no deja pedir el diseño, en una frase, o "". Un material sin fresa no se puede cortar, y la cola de milano une
   * piezas del mismo grueso (el formato no deja otra cosa). Un par que no se puede encajar sí se pide: la IA lo sabe.
   */
  function mesaFalta(n) {
    return fresaFalta(n) || colaFalta(n) || replicaFalta(n);
  }
  /** Un material sin fresa: el paso del material lo dice ahí mismo, y no se sigue hasta cambiarlo. */
  function fresaFalta(n) {
    const q = conQue(n), m = materialesParaPedir(q, otrosDe(n), n.union);
    if (!m.fresa) return T("No tengo una fresa para cortar ese grueso en ese material. Cambia el material o el grueso para poder diseñarlo.");
    if (m.sinFresa.length) return Tp("No tengo una fresa para cortar {material}. Cambia ese material o su grueso.", { material: materialEnFrase(m.sinFresa[0].material, m.sinFresa[0].grueso) });
    return "";
  }
  /** La cola de milano entre dos gruesos: lo dicen el paso del material, el de la unión y el pedido. Se sigue igual: se
   *  arregla cambiando la unión o un grueso, y la persona tiene que poder ir a cualquiera de los dos. */
  function colaFalta(n) {
    const q = conQue(n);
    return n.union === "cola-de-milano" && otrosDe(n).some((o) => o.grueso !== q.grueso)
      ? T("La cola de milano une piezas del mismo grueso. Elige otra unión, o el mismo grueso para todo.") : "";
  }
  /** Si por la unión va una fresa más fina que la de siempre para ese material, la frase que lo explica. Si no, "". */
  /**
   * Con cuántas fresas se corta lo que atraviesa. Importa solo cuando un encaje pide una fresa más fina que la de siempre:
   * o va todo con la fina (un programa por paño y la fresa no se cambia), o las piezas sin nada fino van con la gruesa
   * (más rápido, pero hay que cambiar la fresa y volver a poner el cero de Z). Por omisión, una sola: cada cambio de
   * fresa es un lugar más donde equivocarse. Lo aplica ui/motor/arregla.js cuando llega un diseño.
   */
  function cuantasFresas() {
    const varias = E.config.fresas === "varias";
    return `<div class="cuantas-fresas"><div class="pz-seg" role="group" aria-label="Con cuántas fresas cortas">
        <button type="button" data-fresas="una" aria-pressed="${!varias}">Una sola fresa</button>
        <button type="button" data-fresas="varias" aria-pressed="${varias}">Varias fresas</button></div>
      <p class="suave">${varias
        ? "Las piezas que no llevan nada fino se cortan con la fresa gruesa, que es más rápida. Salen más programas: entre uno y otro cambias la fresa y vuelves a poner el cero de Z."
        : "Todo se corta con la misma fresa: un programa por paño y la fresa no se cambia. Si un encaje pide una fina, todo va con la fina y demora más."}</p></div>`;
  }
  /** El control de la máquina: el que la persona eligió en Ajustes, o Mach3 si no eligió (ui/motor/codigo.js). */
  const controlDe = () => TallaCodigo.control(E.config.control);
  /**
   * Para qué control se escribe el código G. Los recorridos son los mismos en todos: cambia cómo se escribe el archivo
   * (el preámbulo, la espera del husillo, el fin y la extensión). Mach3 es el de la máquina con que se hizo Talla; los
   * demás salen de la documentación de cada control y nadie los ha corrido en una máquina: se dice aquí y en el LEEME.
   */
  function controlAjustes() {
    const K = TallaCodigo, id = controlDe(), c = K.CONTROLES[id];
    const botones = Object.keys(K.CONTROLES).map((x) =>
      `<button type="button" data-control="${x}" aria-pressed="${x === id}" data-sin-traducir>${esc(K.CONTROLES[x].nombre)}</button>`).join("");
    return `<div class="el-control"><div class="pz-seg" role="group" aria-label="El control de tu máquina">${botones}</div>
      <p class="suave" data-sin-traducir>${esc(c.nuevo
        ? Tp("Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con {control}. Las órdenes salen de la documentación de {control} y las revisa el mismo revisor. Los archivos terminan en {ext}.", { control: c.nombre, ext: c.extension })
        : Tp("Talla escribe el código para {control}, el control de la máquina con que se hizo. Los archivos terminan en {ext}.", { control: c.nombre, ext: c.extension }))}</p>
      <p class="suave">Un archivo sirve solo para el control para el que se escribió. Si cambias de control, vuelve a guardar el código de tus proyectos.</p></div>`;
  }
  function porQueFina(q, f, otros) {
    const deSiempre = TallaFresas.elegir(q.material, "contorno", { profundidad: q.grueso, grueso: q.grueso });
    if (!f || !deSiempre || !(f.diametro < deSiempre.diametro)) return "";
    // Con varios materiales, la caja más angosta es la del material más delgado que entra en este.
    const fino = Math.min(q.grueso, ...(otros || []).map((o) => o.grueso));
    if (fino < q.grueso) {
      return Tp("Va una fresa de {d} mm y no la de {era}: con esta unión, el encaje más angosto mide {g} mm, lo que el material más delgado, y la fresa tiene que entrar en él.",
        { d: decimal(f.diametro), era: decimal(deSiempre.diametro), g: mm(fino) });
    }
    return Tp("Va una fresa de {d} mm y no la de {era}: con esta unión los encajes miden lo que el material, {g} mm, y la fresa tiene que entrar en ellos.",
      { d: decimal(f.diametro), era: decimal(deSiempre.diametro), g: mm(q.grueso) });
  }
  /**
   * El material y el grueso que Talla sugiere para lo elegido: sale de la ficha del tipo (para qué es) y del estilo (cómo se
   * ve), en ui/motor/muestras.js. De los materiales que sirven, primero el que ya se usa en este taller.
   */
  function sugerencia(n) {
    const s = M.sugiere(n.tipo, n.estilo);
    if (!s) return null;
    const a = aprendido();
    const material = !a.nuevo && s.materiales.includes(a.material) ? a.material : s.material;
    return { ...s, material, grueso: M.gruesoPara(n.tipo, n.estilo, material) };
  }
  /**
   * Pone lo sugerido como material y grueso. Sin `forzar`, solo mientras la persona no haya elegido los suyos en este
   * diseño: cambiar de tipo o de estilo no le pisa una decisión.
   */
  function aplicarSugerido(n, forzar) {
    if (n.suyo && !forzar) return;
    const s = sugerencia(n);
    if (!s || !s.grueso) return;
    n.material = s.material;
    n.grueso = s.grueso;
    n.suyo = false;
  }
  /** Por qué se sugiere eso, en una frase: primero manda para qué es el objeto, después cómo se ve. */
  function porQueSugiere(n, s) {
    const p = M.PERFILES[n.tipo];
    const uso = p.cuelga ? T("Cuelga, así que tiene que pesar poco.") : TallaResiste.CARGAS[n.tipo] ? T("Recibe peso, así que no va en lo más delgado.")
      : p.intemperie ? T("Vive afuera, así que va en algo que aguante el agua.") : "";
    if (s.calza === false) {
      return Tp("El estilo {estilo} suele ir en {lista}, y ninguno es lo usual para {un}: aquí manda para qué es.",
        { estilo: baja(T(ESTILO[n.estilo])), lista: M.ESTILOS[n.estilo].materiales.map((x) => baja(T(MATERIAL[x]))).join(", "), un: T(UN[n.tipo]) })
        + (uso ? " " + uso : "");
    }
    return uso;
  }
  //: Lo que hay que saber de un material y un grueso para este tipo de objeto (ui/motor/muestras.js → avisos). No bloquean.
  const AVISO_MATERIAL = {
    intemperie: "El MDF se hincha con el agua. Para algo que vive afuera va mejor {lista}.",
    material: "{material} no es lo usual para {un}. Lo usual es {lista}.",
    delgado: "{g} mm es delgado para {un}: lo usual es de {a} a {b} mm.",
    pesa: "{g} mm pesa más de lo que conviene colgar: lo usual es de {a} a {b} mm.",
    grueso: "{g} mm es más grueso de lo usual para {un}, que es de {a} a {b} mm. Sirve, pero pesa y cuesta más.",
  };
  /** Los avisos de lo elegido, ya en frases. */
  function avisosMaterial(n) {
    const q = conQue(n), p = M.PERFILES[n.tipo];
    if (!p) return [];
    return M.avisos(n.tipo, q.material, q.grueso).map((k) => Tp(AVISO_MATERIAL[k], {
      material: T(MATERIAL[q.material] || q.material), un: T(UN[n.tipo]), g: mm(q.grueso), a: mm(p.grueso[0]), b: mm(p.grueso[1]),
      lista: p.materiales.map((x) => baja(T(MATERIAL[x]))).join(", ") }));
  }
  //: Lo que un estilo le hace a cualquier objeto (ui/motor/muestras.js → rasgos), dicho para quien va a elegir.
  const FORMA_ESTILO = { curvas: "Curvas: lo que puede ser redondo, va redondo.", rectas: "Líneas rectas, con la esquina apenas suavizada.",
    vivas: "Esquinas vivas, sin redondear.", chaflan: "Esquinas cortadas en diagonal.", escalon: "Esquinas en escalones, siempre simétricas.",
    circulos: "Círculos, medios círculos y rectas: lo redondo es un círculo entero, y lo recto queda vivo.",
    libre: "Curvas libres y continuas en todo borde que se ve, sin esquinas marcadas.",
    costillas: "Costillas planas y paralelas, cruzadas en rejilla con otras, con aire entre ellas.",
    "sin-puntas": "Todo redondeado: ninguna punta ni esquina viva, tampoco en las aberturas.",
    angulos: "Ángulos marcados y biseles grandes, sin curvas." };
  const PESO_ESTILO = { liviano: "Liviano: piezas finas y aire entre ellas.", medio: "Ni fino ni macizo: proporciones tranquilas.",
    macizo: "Macizo: piezas gruesas, con el peso a la vista." };
  //: Lo mismo en una o dos palabras, para las etiquetas que se leen de un vistazo, sin bajar.
  const FORMA_CORTA = { curvas: "Curvas", rectas: "Líneas rectas", vivas: "Esquinas vivas", chaflan: "Esquinas en diagonal", escalon: "Escalones",
    circulos: "Círculos y rectas", libre: "Curvas libres", costillas: "Costillas en cruz", "sin-puntas": "Sin puntas", angulos: "Ángulos y biseles" };
  const PESO_CORTO = { liviano: "Liviano", medio: "Peso medio", macizo: "Macizo" };
  //: Hacia dónde saca la viruta cada fresa (el dato es de ui/motor/fresas.js). Es lo que decide qué cara queda limpia.
  const VIRUTA = { arriba: "la viruta sale hacia arriba", abajo: "la viruta sale hacia abajo", "las-dos": "la viruta queda apretada al medio" };
  /**
   * Una fresa con su dibujo. Un nombre solo («espiral descendente de 6 mm») no sirve para encontrarla en el cajón: el dibujo
   * muestra cómo es, y las señas dicen lo que hay que mirar en la fresa de verdad. `f` trae {id, nombre} y, si se quiere,
   * {forma, porque, corte}; `rotulo` va arriba del nombre.
   */
  /** Una fresa en palabras: su nombre, sus señas, qué forma corta, por qué es esa y sus números. Sin HTML. */
  function fresaEnPalabras(f) {
    const leida = TallaFresas.leer(f.id);
    return {
      leida, nombre: fraseMotor(f.nombre),
      senas: leida.familia ? [cuenta(leida.filos, "1 filo", "{n} filos"), VIRUTA[leida.viruta] ? T(VIRUTA[leida.viruta]) : ""].filter(Boolean).join(" · ") : "",
      forma: f.forma ? fraseMotor(f.forma) : "",
      porque: f.porque ? fraseMotor(f.porque) : "",
      numeros: f.corte ? Tp("{rpm} rpm · {avance} mm/min · baja {pasada} mm por vuelta", { rpm: f.corte.rpm, avance: f.corte.avance, pasada: decimal(f.corte.pasada) })
        + (f.corte.limitado ? " · " + T("al tope de la máquina") : "") : "",
    };
  }
  function fresaFicha(f, rotulo) {
    const w = fresaEnPalabras(f);
    return `<div class="fresa-ficha" data-fresa="${esc(f.id)}">${TallaDibujo.fresa(w.leida, { titulo: w.nombre })}
      <div class="fresa-texto">${rotulo ? `<p class="rotulo">${rotulo}</p>` : ""}
        <strong data-sin-traducir>${esc(w.nombre)}</strong>
        ${w.senas ? `<span class="senas" data-sin-traducir>${esc(w.senas)}</span>` : ""}
        ${w.forma ? `<span data-sin-traducir>${esc(w.forma)}</span>` : ""}
        ${w.porque ? `<span class="suave" data-sin-traducir>${esc(w.porque)}</span>` : ""}
        ${w.numeros ? `<span class="numeros" data-sin-traducir>${esc(w.numeros)}</span>` : ""}
      </div></div>`;
  }
  const SIN_FRESA = `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`;
  /** Lo elegido en un paso: es lo que la explicación muestra cuando el puntero no está sobre otra tarjeta. */
  const elegidoDe = (paso) => {
    const n = E.nuevo;
    if (paso === "material") return n.con === "tengo" ? "@tengo" : n.material;
    return paso === "pedido" ? "" : n[paso] || "";
  };

  /** Una frase traducida con botones adentro: se traduce y se escapa la frase, y recién ahí entran los botones. */
  function conHuecos(frase, huecos) {
    const marcas = {};
    for (const k of Object.keys(huecos)) marcas[k] = `\u0001${k}\u0002`;
    return esc(Tp(frase, marcas)).replace(/\u0001(\w+)\u0002/g, (_, k) => huecos[k]);
  }
  /** Lo elegido en la mesa, en palabras: las cuatro partes de la frase. */
  function partesFrase() {
    const n = E.nuevo, q = conQue(n);
    return {
      que: T(UN[n.tipo] || n.tipo),
      material: q.grupo
        ? Tp("mis tablas de {material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) })
        : Tp("{material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) }),
      union: T(CON_UNION[n.union] || n.union),
      estilo: n.estilo ? Tp("de estilo {estilo}", { estilo: baja(T(ESTILO[n.estilo])) }) : T("sin un estilo fijo"),
    };
  }
  const FRASE = "Quiero {que} {estilo}, de {material}, {union}.";
  /** Cada material de más va en su propia oración, con para qué es si la persona lo dijo. */
  function frasesOtros() {
    const n = E.nuevo, tengo = n.con === "tengo";
    return otrosDe(n).map((o) => {
      const material = tengo ? Tp("mis tablas de {material} de {g} mm", { material: baja(T(MATERIAL[o.material] || o.material)), g: mm(o.grueso) })
        : materialEnFrase(o.material, o.grueso);
      return { material, para: o.para, frase: o.para ? "Lleva también {material} para {para}." : "Lleva también {material}." };
    });
  }
  /**
   * La misma frase sin botones. Es el pedido cuando la persona no escribe nada más: lo que eligió ya dice qué quiere, y
   * obligarla a escribir algo extra era un botón apagado que no explicaba por qué.
   */
  const frasePlana = () => [Tp(FRASE, partesFrase()), ...frasesOtros().map((o) => Tp(o.frase, o))].join(" ");
  /** La frase de la mesa: dice lo elegido hasta ahora, y cada parte subrayada lleva a su paso. */
  function fraseMesa() {
    const n = E.nuevo, p = partesFrase();
    // Un <span> con rol de botón y no un <button>: el botón es una caja, no se parte en dos líneas y suelta la coma que lo sigue.
    const hueco = (paso, texto) => `<span role="button" tabindex="0" class="hueco" data-ir="${paso}"${
      n.paso === paso ? ' aria-current="step"' : ""}>${esc(texto)}</span>`;
    return [conHuecos(FRASE, { que: hueco("tipo", p.que), estilo: hueco("estilo", p.estilo),
      material: hueco("material", p.material), union: hueco("union", p.union) }),
      ...frasesOtros().map((o) => conHuecos(o.frase, { material: hueco("material", o.material), para: esc(o.para) }))].join(" ");
  }

  function opcion(id, nombre, pie, svg, elegido, dato) {
    return `<button type="button" class="opcion" ${dato || "data-op"}="${esc(id)}" aria-pressed="${elegido}">
      <span class="opcion-dibujo" aria-hidden="true">${svg || ""}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(nombre)}</span>
      ${pie || ""}</button>`;
  }
  const pieTexto = (t) => `<span class="opcion-pie" data-sin-traducir>${esc(t)}</span>`;
  /** Tres barritas: cuánto aguanta una unión, de 1 a 3. Las barras son un dibujo; el número va escrito para quien no las ve. */
  const barras = (n) => `<span class="barras" aria-hidden="true">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="si"' : ""}></i>`).join("")}</span>`;

  /** Lo que hay que saber de un repuesto ANTES de elegir el tipo: qué sale de una tabla y qué no hace Talla. */
  function reglaRepuesto() {
    return `<div class="regla-repuesto" role="note">
        <p class="rotulo">Antes de empezar</p>
        <p>Un repuesto de Talla sale de una tabla: una pieza plana, o varias capas planas una sobre otra. Sirve para un soporte, una escuadra, una tapa, un espaciador, una perilla, una manilla o una bandeja. Una pieza de forma libre en 3D no sale de una tabla.</p>
        <p class="aviso-ojo" data-sin-traducir>${esc(T("Talla no hace esto:") + " " + T(REGLA_REPUESTO))}</p>
        <p class="suave">Si le pides a tu IA una de esas piezas, no la diseña y te dice por qué. Lo que salga no es una pieza original: se usa bajo la responsabilidad de quien lo corta.</p>
      </div>`;
  }
  /** Lo que la persona anotó de un repuesto, limpio y dentro de sus topes: para qué es y cómo calza. */
  function repuestoDe(n) {
    if (!n || n.tipo !== "repuesto") return null;
    const para = {};
    for (const k of Object.keys(PARA)) {
      const v = String((n.para || {})[k] || "").replace(/[<>{}\\`\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, PARA[k]);
      if (v) para[k] = v;
    }
    const ajuste = AJUSTE[n.ajuste] != null ? n.ajuste : "justo";
    const h = Number(String(n.holgura == null ? "" : n.holgura).replace(",", "."));
    const holgura = n.holgura !== "" && n.holgura != null && h >= HOLGURA[0] && h <= HOLGURA[1] ? Math.round(h * 100) / 100 : AJUSTE[ajuste];
    return { para, ajuste, holgura };
  }
  /** Lo mismo, como va en el pedido: textos cortos con patrón (app.json), nunca una ruta ni un argumento. */
  function repuestoParaPedir(n) {
    const x = repuestoDe(n);
    if (!x) return {};
    return { ajuste: x.ajuste, holgura: String(x.holgura), ...(Object.keys(x.para).length ? { para: JSON.stringify(x.para) } : {}) };
  }
  /** Los campos de un repuesto, en el último paso de la mesa. Son opcionales, y lo escrito es de la persona. */
  function camposRepuesto(n) {
    const x = repuestoDe(n), apagado = E.pensando ? " disabled" : "";
    const campo = (k) => `<label class="pz-campo"><span>${PARA_ES[k]}</span>
        <input type="text" data-para="${k}" maxlength="${PARA[k]}" data-sin-traducir autocomplete="off" value="${esc((n.para || {})[k] || "")}"${apagado}></label>`;
    return `<fieldset class="repuesto"><legend>Para qué es este repuesto</legend>
        <p class="suave">Es opcional. Sirve para que tu IA sepa con qué tiene que calzar. La marca se nombra solo como compatibilidad: la pieza no lleva su logo ni su nombre.</p>
        <div class="repuesto-datos">${Object.keys(PARA).map(campo).join("")}</div>
        <p class="rotulo" id="ajuste-titulo">Cómo tiene que calzar</p>
        <div class="pz-chips" role="group" aria-labelledby="ajuste-titulo">${Object.keys(AJUSTE).map((k) =>
          `<button type="button" class="pz-chip" data-ajuste="${k}" aria-pressed="${k === x.ajuste}"${apagado}>${AJUSTE_ES[k]}</button>`).join("")}</div>
        <p class="suave" data-sin-traducir>${esc(T(AJUSTE_DICE[x.ajuste]))}</p>
        <label class="pz-campo repuesto-holgura"><span>Holgura, en mm</span>
          <input type="number" id="holgura" min="${HOLGURA[0]}" max="${HOLGURA[1]}" step="0.05" inputmode="decimal" value="${esc(String(x.holgura))}"${apagado}></label>
        <p class="suave">Es lo que se deja de más en un agujero, o de menos en un eje, para que calce con la pieza original. Mídela con un pie de metro: Talla no la puede medir.</p>
      </fieldset>`;
  }
  /** Lo que la persona anotó de una réplica, limpio y dentro de sus topes; null si no es una réplica o le falta el nombre. */
  function replicaDe(n) {
    const x = n && n.replica;
    if (!x || !x.si || n.tipo === "repuesto") return null;
    const de = limpioReplica(x.de, REPLICA.de), medidas = {};
    for (const k of REPLICA.medidas) {
      const v = Number(String((x.medidas || {})[k] == null ? "" : x.medidas[k]).replace(",", "."));
      if (String((x.medidas || {})[k] || "").trim() && v >= REPLICA.rango[0] && v <= REPLICA.rango[1]) medidas[k] = Math.round(v * 10) / 10;
    }
    return de ? { de, medidas } : null;
  }
  /** Lo mismo, como va en el pedido: el nombre, y las medidas como «alto=780;ancho=450» (el patrón de app.json). */
  function replicaParaPedir(n) {
    const x = replicaDe(n);
    if (!x) return {};
    const m = Object.entries(x.medidas).map(([k, v]) => `${k}=${v}`).join(";");
    return { replicaDe: x.de, ...(m ? { replicaMedidas: m } : {}) };
  }
  /** Mientras tu IA busca las medidas, no se diseña: el diseño saldría sin ellas. */
  function replicaFalta(n) {
    const x = n && n.replica;
    return x && x.si && x.busca && n.tipo !== "repuesto"
      ? T("Tu IA está buscando las medidas del original. Espera a que termine, o deja de esperar.") : "";
  }
  /**
   * Una réplica sin el nombre de lo que copia: se dice en su campo al apretar «Diséñalo», y no se diseña. No va en
   * mesaFalta: el nombre se escribe sin repintar, y el botón quedaría apagado con el nombre ya escrito.
   */
  function replicaSinNombre(n) {
    const x = n && n.replica;
    if (!x || !x.si || n.tipo === "repuesto" || replicaDe(n)) return false;
    x.fallo = { texto: "Escribe qué copias, con su nombre y su marca. O quita la marca «Es una réplica»." };
    pintar();
    const campo = document.getElementById("replica-de");
    if (campo) campo.focus();
    return true;
  }
  /** Las medidas que se anotan: las de la ficha de ese tipo de objeto, más las que ya tienen un valor. */
  function medidasReplica(n) {
    const p = M.PERFILES[n.tipo], deLaFicha = Object.keys((p && p.medidas) || {}), m = (n.replica && n.replica.medidas) || {};
    const ks = REPLICA.medidas.filter((k) => deLaFicha.includes(k) || String(m[k] || "").trim());
    return ks.length ? ks : ["alto", "ancho", "fondo"];
  }
  /**
   * Una réplica, en el último paso de la mesa: algo que existe y que la persona quiere hacer a su manera. Lo que copia, las
   * medidas del original y, si la persona lo pide, la búsqueda de esas medidas en internet (`recetaInvestigar`). Es la única
   * vez que la IA usa una herramienta, y solo la de buscar. Lo que vuelve llena los campos vacíos, y la persona lo revisa
   * antes de diseñar. El nombre y las fuentes son texto de afuera: van con esc() y data-sin-traducir, y una fuente no es
   * un enlace.
   */
  function camposReplica(n) {
    const x = n.replica || {}, apagado = E.pensando || x.busca ? " disabled" : "";
    const si = `<label class="replica-si"><input type="checkbox" id="replica-si"${x.si ? " checked" : ""}${apagado}>
        <span>Es una réplica: quiero mi versión de algo que existe</span></label>`;
    if (!x.si) return `<section class="replica">${si}</section>`;
    const ia = (E.ias || []).find((y) => y.id === E.config.ia), noBusca = !!(ia && ia.busca === false), h = x.hallado;
    const medida = (k) => `<label class="pz-campo"><span data-sin-traducir>${esc(Tp("{medida}, en mm", { medida: T(MEDIDA_REPLICA[k]) }))}</span>
        <input type="number" data-replica-medida="${k}" min="${REPLICA.rango[0]}" max="${REPLICA.rango[1]}" step="0.5" inputmode="decimal"
          value="${esc(String((x.medidas || {})[k] || ""))}" data-sin-traducir${apagado}></label>`;
    const lleva = x.busca ? reloj(Math.round((Date.now() - x.busca.desde) / 1000)) : "";
    return `<section class="replica" aria-labelledby="replica-titulo">${si}
      <h3 class="rotulo" id="replica-titulo">Lo que copias</h3>
      <p class="suave">Haces tu versión de algo que existe. Si la publicas en la comunidad, va con el aviso «Basado en…» y lo que escribas aquí: el diseño original es de otra persona o de una marca. Tu IA no copia el nombre ni el logo en las piezas.</p>
      <label class="pz-campo"><span>Qué es: el nombre y la marca</span>
        <input type="text" id="replica-de" maxlength="${REPLICA.de}" autocomplete="off" data-sin-traducir value="${esc(x.de || "")}"${apagado}
          placeholder="${esc(T("Por ejemplo, la silla de comedor de la tienda X, modelo Y"))}"></label>
      <p class="rotulo">Las medidas del original</p>
      <div class="replica-medidas">${medidasReplica(n).map(medida).join("")}</div>
      <p class="suave">Tu diseño va a medir eso, con un 5% de diferencia como mucho. Lo que no anotes lo decide tu IA. Lo que no se puede cortar igual (una curva en 3D, un tapiz, un herraje), tu IA lo cambia por lo más parecido y te dice qué cambió.</p>
      ${noBusca ? `<p class="aviso-ojo" data-sin-traducir>${esc(Tp("{ia} no puede buscar en internet. Claude y ChatGPT (Codex) sí pueden.", { ia: ia.nombre }))} ${
        esc(T("Anota las medidas tú, o elige otra IA en Ajustes."))}</p>`
        : `<p class="suave">Tu IA puede buscar estas medidas en internet, en la ficha del fabricante o de una tienda. Busca con el nombre que escribiste, tu pedido y tus fotos, y nada más de tu computador. Solo sale a buscar si aprietas el botón.</p>`}
      ${x.busca ? `<p class="suave" id="replica-lleva" aria-live="polite" data-sin-traducir>${esc(Tp("Tu IA está buscando. Lleva {t}", { t: lleva }))}</p>
        <div class="pz-pie"><button type="button" class="pz-boton" id="replica-deja">Deja de esperar</button></div>`
        : noBusca ? "" : `<div class="pz-pie"><button type="button" class="pz-boton" id="replica-busca"${E.pensando || n.fotoLee ? " disabled" : ""}>Busca las medidas en internet</button></div>`}
      ${x.fallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(Tp(x.fallo.texto, x.fallo.valores || {}))}</p>` : ""}
      ${h ? `<div class="replica-hallado" role="status">
        ${h.ejemplo ? `<p class="aviso-vista">Aquí no hay IA: estas medidas son de ejemplo. En la app, tu IA las busca en internet.</p>` : ""}
        ${h.producto ? `<p data-sin-traducir>${esc(Tp("Lo que encontró tu IA: {producto}.", { producto: h.producto }))}</p>` : ""}
        <p data-sin-traducir>${esc(h.encontradas.length
          ? Tp("Las medidas: {lista}. Quedaron en los campos que estaban vacíos. Revísalas antes de diseñar: una página puede estar equivocada.",
            { lista: h.encontradas.map(([k, v]) => `${baja(T(MEDIDA_REPLICA[k]))} ${mm(v)} mm`).join(", ") })
          : T("No encontró ninguna medida en una fuente. Anótalas tú: mide el original, o búscalas en la ficha del fabricante."))}</p>
        ${h.fuentes.length ? `<p class="rotulo">De dónde las sacó</p>
          <ul class="replica-fuentes">${h.fuentes.map((f) => `<li data-sin-traducir>${f.titulo ? `${esc(f.titulo)}<br>` : ""}<span class="url">${esc(f.url)}</span></li>`).join("")}</ul>` : ""}
      </div>` : ""}
    </section>`;
  }
  /**
   * «Busca las medidas en internet»: la IA de la persona busca las medidas del original (bin/receta.py → investigar). Va
   * lo que copia, su pedido, el tipo de objeto y sus fotos. Nada más, y solo con este botón.
   */
  let relojBusca = 0;
  function investigar() {
    const n = E.nuevo, x = n && n.replica;
    if (!x || !x.si || x.busca || E.pensando || n.fotoLee) return;
    const de = limpioReplica(x.de, REPLICA.de);
    if (de.length < 3) {
      x.fallo = { texto: "Escribe primero qué copias, con su nombre y su marca." };
      pintar();
      const campo = document.getElementById("replica-de");
      return campo && campo.focus();
    }
    const escrito = E.pedido.trim();
    x.busca = { desde: Date.now() };
    x.fallo = null;
    x.hallado = null;
    clearInterval(relojBusca);
    relojBusca = setInterval(marcarBusca, 1000);
    host.enviar("recetaInvestigar", { texto: (escrito ? `${de}\n\n${escrito}` : de).slice(0, PREGUNTAS.pedido), tipo: n.tipo,
      ...(n.fotos && n.fotos.length ? { fotos: n.fotos.map((f) => f.datos).join(",") } : {}) });
    pintar();
  }
  function marcarBusca() {
    const x = E.nuevo && E.nuevo.replica, el = document.getElementById("replica-lleva");
    if (!x || !x.busca) return clearInterval(relojBusca);
    if (el) el.textContent = Tp("Tu IA está buscando. Lleva {t}", { t: reloj(Math.round((Date.now() - x.busca.desde) / 1000)) });
  }
  /** El aviso de una réplica, con lo que copia (texto de la persona: va con esc() y data-sin-traducir). */
  const basadoEn = (r) => Tp(BASADO_EN, { de: String((r.replica && r.replica.de) || "") });
  /** En la ficha de una réplica: de qué es, las medidas del original y qué cambió (lo cuenta la IA: texto de afuera). */
  function replicaFicha(r) {
    const x = r.replica, a = Array.isArray(r.adaptaciones) ? r.adaptaciones : [];
    const medidas = Object.entries(x.medidas || {}).filter(([k]) => MEDIDA_REPLICA[k])
      .map(([k, v]) => `${baja(T(MEDIDA_REPLICA[k]))} ${mm(v)} mm`).join(", ");
    return `<div class="replica-ficha">
      <p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(r))}</p>
      ${medidas ? `<p class="suave" data-sin-traducir>${esc(Tp("Las medidas del original: {lista}.", { lista: medidas }))}</p>` : ""}
      ${a.length ? `<h3>Qué cambió del original</h3>
        <ul class="adaptaciones">${a.map((y) => `<li data-sin-traducir><p>${esc(Tp("En el original: {a}", { a: y.original }))}</p>
          <p>${esc(Tp("Aquí: {a}", { a: y.queda }))}</p><p class="suave">${esc(y.porque)}</p></li>`).join("")}</ul>` : ""}
    </div>`;
  }
  function opcionesDe(paso) {
    const n = E.nuevo, q = conQue(n);
    if (paso === "tipo") {
      // Primero la familia y después el tipo: 33 tarjetas juntas no se leen, y «mesa» sola no dice cuál.
      const suya = M.seccion(n.tipo), sec = M.SECCIONES[n.seccion] ? n.seccion : suya || "asientos";
      return `<div class="pz-chips familias" role="group" aria-label="Familia">${Object.keys(M.SECCIONES).map((s) =>
          `<button type="button" class="pz-chip${s === suya ? " con-elegido" : ""}" data-seccion="${s}" aria-pressed="${s === sec}">${SECCION[s]}</button>`).join("")}</div>
        ${sec === "repuestos" ? reglaRepuesto() : ""}
        <div class="opciones" role="group" aria-labelledby="mesa-titulo">${M.SECCIONES[sec].map((id) =>
          opcion(id, T(UNO[id]), pieTexto(T(TIPO_LEMA[id])), dibujo("tipo:" + id, () => M.tipo(id)), n.tipo === id)).join("")}</div>`;
    }
    if (paso === "union") {
      return `<div class="opciones" role="group" aria-labelledby="mesa-titulo">${Object.keys(UNION).map((id) => {
        const u = M.UNIONES[id];
        const pie = `<span class="opcion-pie">${barras(u.firme)}<span data-sin-traducir>${esc(T(DESARMA[u.desarma]))}</span></span>`;
        const entre = otrosDe(n)[0];
        return opcion(id, T(UNION[id]), pie, dibujo(`union:${id}:${q.material}:${q.grueso}:${entre ? entre.material + ":" + entre.grueso : ""}`,
          () => M.union(id, { material: q.material, grueso: q.grueso, ...(entre ? { entre: { material: entre.material, grueso: entre.grueso } } : {}) })), n.union === id);
      }).join("")}</div>
      ${colaFalta(n) ? `<p class="aviso-malo" data-sin-traducir>${esc(colaFalta(n))}</p>` : ""}`;
    }
    if (paso === "estilo") {
      return `<div class="opciones" role="group" aria-labelledby="mesa-titulo">${
        opcion("", T("Sin estilo fijo"), pieTexto(T("Tu IA elige las formas según lo que le pidas.")),
          dibujo("tipo:" + n.tipo, () => M.tipo(n.tipo)), !n.estilo)
        // Cada estilo va dibujado sobre el tipo de objeto elegido y armado: una repisa industrial se ve como repisa.
        + Object.keys(ESTILO).map((id) => opcion(id, T(ESTILO[id]), pieTexto(T(ESTILO_LEMA[id])),
          dibujo(`estilo:${id}:${n.tipo}`, () => M.estilo(id, n.tipo), { abre: 0 }), n.estilo === id)).join("")}</div>`;
    }
    if (paso === "material") return opcionesMaterial();
    const tengo = tengoParaPedir(n), falta = mesaFalta(n);
    return `${problemasIA()}
      ${falta ? `<p class="aviso-malo" data-sin-traducir>${esc(falta)}</p>` : ""}
      ${ES_VISTA ? AVISO_VISTA : ""}
      ${n.tipo === "repuesto" ? camposRepuesto(n) : ""}
      <label class="pz-campo"><span>Para qué es, dónde va y qué medidas importan. Es opcional.</span>
        <textarea id="pedido" rows="4" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(T("Para la entrada, que me quepan los zapatos de toda la familia"))}">${esc(E.pedido)}</textarea></label>
      <p class="suave">No es obligación escribir: con lo que elegiste, tu IA ya puede proponer un diseño. Después lo corriges con palabras.</p>
      ${tengo ? `<p class="suave">Talla le pasa a tu IA la lista de lo que tienes, y después revisa pieza por pieza que el diseño salga de ahí. Si no sale, no lo acepta.</p>` : ""}
      ${n.tipo === "repuesto" ? "" : camposReplica(n)}
      ${fotoReferencia(n)}
      ${calcoBloque(n)}`;
  }
  /**
   * Las fotos de referencia, en el último paso de la mesa: algo que a la persona le gusta, para que su IA se acerque a esa
   * forma. Son opcionales, hasta FOTOS_MAX (el mismo de bin/receta.py): el mismo objeto desde otros lados, o un detalle.
   * Talla vuelve a dibujar cada una (sin lo que la cámara guarda adentro) y bin/receta.py las limpia otra vez. Van a la IA
   * solo en la idea y en las formas (FOTO_ETAPAS), y no se guardan en el proyecto. Si la IA elegida no puede mirar fotos
   * (la pieza «ia» lo dice en «ve»), se dice antes de pedir, con la misma frase de la pieza.
   */
  function fotoReferencia(n) {
    const ia = (E.ias || []).find((x) => x.id === E.config.ia), noVe = !!(ia && ia.ve === false), fotos = n.fotos || [];
    const ocupado = n.fotoLee || E.pensando, lleno = fotos.length >= FOTOS_MAX;
    const pesan = fotos.reduce((s, f) => s + f.pesa, 0);
    const elegir = n.fotoLee ? "Leyendo las fotos…" : fotos.length ? "Suma otra foto" : "Elige una o más fotos";
    return `<section class="foto-referencia" aria-labelledby="foto-ref-titulo">
      <h3 class="rotulo" id="foto-ref-titulo">Fotos de referencia. Son opcionales.</h3>
      <p class="suave" data-sin-traducir>${esc(Tp("Si tienes fotos de algo que te gusta, súmalas: tu IA las mira para acercarse a esa forma. Sirve el mismo objeto desde otros lados, o un detalle. Hasta {n} fotos. Las medidas, el material y la unión siguen siendo los que elegiste, y Talla revisa el diseño igual que siempre.", { n: FOTOS_MAX }))}</p>
      ${noVe ? `<p class="aviso-ojo" data-sin-traducir>${esc(Tp("{ia} no puede mirar fotos. Claude y ChatGPT (Codex) sí pueden.", { ia: ia.nombre }))} ${
        esc(T("Para usar una foto, elige otra IA en Ajustes."))}</p>` : ""}
      ${fotos.length ? `<ul class="fotos-vista">${fotos.map((f, i) => `<li><figure class="foto-vista" data-sin-traducir>
          <img alt="${esc(Tp("Foto de referencia {n}", { n: i + 1 }))}" src="data:image/jpeg;base64,${esc(f.datos)}">
          <figcaption>${esc(`${f.ancho} × ${f.alto} px, ${enKB(f.pesa)} KB`)}</figcaption></figure>
          <button type="button" class="pz-boton pz-plano" data-foto-quita="${i}" data-sin-traducir aria-label="${esc(Tp("Quita la foto {n}", { n: i + 1 }))}"${
            ocupado ? " disabled" : ""}>${esc(T("Quita"))}</button></li>`).join("")}</ul>
        <p class="suave" data-sin-traducir>${esc(Tp("Van así a tu IA: {n} de {max} fotos, {kb} KB en total, sin dónde ni cuándo se tomaron ni con qué teléfono. No se guardan en el proyecto.",
          { n: fotos.length, max: FOTOS_MAX, kb: enKB(pesan) }))}</p>` : ""}
      ${lleno ? "" : `<div class="pz-pie foto-botones">
        <label class="pz-boton foto-elegir"><input type="file" id="foto-referencia" multiple accept="${FOTO_TIPOS.join(",")}"${
          ocupado || (noVe && !fotos.length) ? " disabled" : ""}><span>${elegir}</span></label>
      </div>`}
      ${n.fotoFallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(Tp(n.fotoFallo.texto, n.fotoFallo.valores || {}))}</p>` : ""}
    </section>`;
  }
  /**
   * La persona eligió fotos de referencia: se lee cada una, se achica y se vuelve a dibujar. Todavía no salen a ningún lado.
   * Entran hasta completar FOTOS_MAX. De lo que no entra se dice lo primero que falló, y las que sirven quedan igual.
   */
  async function elegirFotosReferencia(archivos) {
    const n = E.nuevo;
    if (!n || !archivos.length || n.fotoLee || E.pensando) return;
    n.fotos = n.fotos || [];
    n.fotoFallo = null;
    const caben = FOTOS_MAX - n.fotos.length;
    const falla = (texto, valores) => { if (!n.fotoFallo) n.fotoFallo = { texto, valores }; };
    if (archivos.length > caben) falla("Van hasta {n} fotos: sumé las primeras que caben.", { n: FOTOS_MAX });
    n.fotoLee = true;
    pintar();
    const nuevas = [];
    for (const archivo of archivos.slice(0, Math.max(caben, 0))) {
      if (!FOTO_TIPOS.includes(archivo.type)) { falla("Esa no es una foto que pueda leer. Usa una en JPG, PNG o WebP."); continue; }
      if (archivo.size > FOTO_ENTRA) { falla("Esa foto pesa demasiado. Usa una de menos de 40 MB."); continue; }
      let foto = null;
      try {
        const im = await leerImagen(archivo);
        foto = comoJpeg(im, FOTO_GRANDE);
        if (im.close) im.close();
      } catch {
        foto = null;
      }
      if (!foto) falla("No pude usar esa foto. Prueba con otra, en JPG o PNG, que no sea muy alargada.");
      else if ([...n.fotos, ...nuevas].some((f) => f.datos === foto.datos)) falla("Esa foto ya estaba.");
      else nuevas.push(foto);
    }
    if (E.nuevo !== n) return;               // la mesa se cerró mientras se leía
    n.fotoLee = false;
    n.fotos = [...n.fotos, ...nuevas].slice(0, FOTOS_MAX);
    pintar();
  }

  //: El calco: un dibujo exacto (un logo, una silueta) que Talla calca de una imagen (ui/motor/calco.js). La IA no lo dibuja
  //: ni lo ve: le llegan su proporción y si va grabado o calado, y dice en qué pieza va, dónde y de qué tamaño. El dibujo
  //: lo pone la app en cada receta que llega (TallaAdornos.ponerCalco, en arreglarLlegada).
  const CALCO_LADO_MIN = 16;                 // una imagen más chica que esto, en puntos, no trae nada que calcar
  const CALCO_DETALLES = [[1, "Poco"], [3, "Medio"], [5, "Mucho"]];
  //: El dibujo que se calcó para cada diseño que llegó: {contornos, modo, exige}. Con `exige`, el diseño se pidió con ese
  //: dibujo y tiene que llevarlo en alguna pieza (revisarDisenio).
  const calcoDe = new WeakMap();
  /** ¿Hay un dibujo calcado listo en la mesa? */
  const calcoListo = (n) => !!(n && n.calco && n.calco.calco && n.calco.calco.contornos.length);
  /**
   * Una receta como texto, para un pedido a la IA: sin el dibujo de sus calcos. El dibujo no sale de la interfaz hacia la IA
   * (bin/receta.py lo quita otra vez si llega). Para guardar, o para escribir el código, la receta va entera.
   */
  const paraIA = (receta) => JSON.stringify(TallaAdornos.sinDibujo(receta));
  /** Lo que se le dice al pedido del calco de la mesa: su proporción y cómo va. El dibujo no viaja. */
  function calcoParaPedir(n) {
    if (!calcoListo(n)) return {};
    const c = n.calco.calco, lado = (x) => Math.max(1, Math.round(x));
    return { calco: `${lado(c.ancho)}x${lado(c.alto)}:${n.calco.modo}` };
  }
  /** Calca de nuevo la imagen de la mesa con lo que hay marcado. Un dibujo con partes cerradas por dentro no se cala. */
  function recalcar(k) {
    k.calco = TallaCalco.calcar(k.imagen, { detalle: k.detalle, ...(k.invertir ? { invertir: true } : {}),
      ...(k.umbral !== null ? { umbral: k.umbral } : {}) });
    if (k.calco.islas) k.modo = "grabado";
  }
  /**
   * El calco, en el último paso de la mesa, debajo de las fotos de referencia. Es opcional. Se ve la imagen y, al lado, lo
   * que Talla calcó, como va a quedar: con líneas si se graba y lleno si se cala.
   */
  function calcoBloque(n) {
    const k = n.calco, ocupado = !!(n.calcoLee || E.pensando), c = k && k.calco, hay = calcoListo(n);
    const apagado = ocupado ? " disabled" : "";
    const borde = hay ? Math.max(c.ancho, c.alto) * 0.03 : 0;
    const vista = !k ? "" : `<div class="calco-vista">
        <figure class="foto-vista"><img class="calco-imagen" alt="La imagen que elegiste" src="${esc(k.vista)}">
          <figcaption>La imagen que elegiste</figcaption></figure>
        <figure class="foto-vista">${hay
          ? `<svg class="calco-trazo ${k.modo === "calado" ? "calado" : "grabado"}" role="img" aria-label="${esc(T("Lo que Talla calcó"))}"
              viewBox="${-borde} ${-borde} ${c.ancho + 2 * borde} ${c.alto + 2 * borde}"><path fill-rule="evenodd" d="${esc(TallaCalco.trazo(c))}"/></svg>`
          : `<div class="calco-trazo vacio"></div>`}
          <figcaption data-sin-traducir>${esc(hay
            ? cuenta(c.contornos.length, "Lo que Talla calcó: 1 forma.", "Lo que Talla calcó: {n} formas.")
            : T("Talla no encontró un dibujo en esa imagen. Prueba con una de fondo liso o transparente."))}</figcaption></figure>
      </div>`;
    const ajustes = !k ? "" : `<div class="calco-ajustes">
        ${hay ? `<fieldset class="calco-modo"><legend>Cómo va en la pieza</legend>
          <label><input type="radio" name="calco-modo" value="grabado"${k.modo === "grabado" ? " checked" : ""}${apagado}>
            <span>Grabado: la fresa marca las líneas en la superficie.</span></label>
          <label><input type="radio" name="calco-modo" value="calado"${k.modo === "calado" ? " checked" : ""}${ocupado || c.islas ? " disabled" : ""}>
            <span>Calado: la fresa atraviesa la pieza.</span></label>
          ${c.islas ? `<p class="suave">Este dibujo tiene partes cerradas por dentro, como el centro de una «O». Caladas, se caen. Por eso va grabado.</p>` : ""}
        </fieldset>` : ""}
        <label class="pz-campo"><span>Detalle del calco</span><select id="calco-detalle"${apagado}>${CALCO_DETALLES.map(([v, nombre]) =>
          `<option value="${v}"${k.detalle === v ? " selected" : ""}>${nombre}</option>`).join("")}</select></label>
        ${c && c.porAlfa ? "" : `<label class="pz-campo"><span>Dónde termina el dibujo y empieza el fondo</span>
          <input type="range" id="calco-umbral" min="1" max="254" step="1" value="${c ? c.umbral : 128}"${apagado}></label>`}
        <label class="replica-si"><input type="checkbox" id="calco-invertir"${k.invertir ? " checked" : ""}${apagado}>
          <span>Talla calcó el fondo en vez del dibujo: calca lo otro.</span></label>
      </div>`;
    return `<section class="calco" aria-labelledby="calco-titulo">
      <h3 class="rotulo" id="calco-titulo">Un dibujo exacto: un logo, una silueta. Es opcional.</h3>
      <p class="suave">Si tu proyecto lleva un logo o un dibujo, Talla lo calca línea por línea desde una imagen. Tu IA no lo dibuja a ojo: solo decide en qué pieza va y de qué tamaño. Sirve una imagen de fondo liso o transparente.</p>
      ${vista}${ajustes}
      ${hay ? `<p class="suave">El dibujo queda dentro del proyecto y no sale de tu computador: a tu IA le llegan solo su proporción y cómo va. Si después publicas el proyecto, el dibujo se publica con él.</p>` : ""}
      <div class="pz-pie foto-botones">
        <label class="pz-boton foto-elegir"><input type="file" id="calco-imagen" accept="${FOTO_TIPOS.join(",")}"${apagado}><span>${
          n.calcoLee ? "Calcando…" : k ? "Elige otra imagen" : "Elige la imagen del dibujo"}</span></label>
        ${k ? `<button type="button" class="pz-boton pz-plano" id="calco-quita"${apagado}>Quita el dibujo</button>` : ""}
      </div>
      ${n.calcoFallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(T(n.calcoFallo))}</p>` : ""}
    </section>`;
  }
  /**
   * La persona eligió la imagen de su dibujo. Se lee, se achica a TallaCalco.LIENZO y se calca aquí mismo. La imagen se
   * guarda con su transparencia: un logo blanco sobre fondo transparente se calca por lo que no es transparente. No sale
   * a ningún lado.
   */
  async function elegirCalco(archivo) {
    const n = E.nuevo;
    if (!n || !archivo || n.calcoLee || E.pensando) return;
    n.calcoFallo = "";
    if (!FOTO_TIPOS.includes(archivo.type)) { n.calcoFallo = "Esa no es una imagen que pueda leer. Usa una en JPG, PNG o WebP."; return pintar(); }
    if (archivo.size > FOTO_ENTRA) { n.calcoFallo = "Esa imagen pesa demasiado. Usa una de menos de 40 MB."; return pintar(); }
    n.calcoLee = true;
    pintar();
    let k = null;
    try {
      const im = await leerImagen(archivo);
      const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
      if (w >= CALCO_LADO_MIN && h >= CALCO_LADO_MIN) {
        const u = Math.min(1, TallaCalco.LIENZO / Math.max(w, h));
        const a = Math.max(2, Math.round(w * u)), b = Math.max(2, Math.round(h * u));
        const tela = document.createElement("canvas");
        tela.width = a;
        tela.height = b;
        const ctx = tela.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.clearRect(0, 0, a, b);
          ctx.drawImage(im, 0, 0, a, b);
          k = { imagen: { ancho: a, alto: b, datos: ctx.getImageData(0, 0, a, b).data }, vista: tela.toDataURL("image/png"),
            modo: "grabado", detalle: TallaCalco.DETALLE[2], invertir: false, umbral: null, calco: null };
          recalcar(k);
        }
      }
      if (im.close) im.close();
    } catch {
      k = null;
    }
    if (E.nuevo !== n) return;               // la mesa se cerró mientras se leía
    n.calcoLee = false;
    if (k) n.calco = k;
    else n.calcoFallo = "No pude usar esa imagen. Prueba con otra, en JPG o PNG.";
    pintar();
  }
  /** Un ajuste del calco cambió: se calca de nuevo y el foco vuelve al control que se tocó. */
  function ajustarCalco(id, cambio) {
    const n = E.nuevo, k = n && n.calco;
    if (!k || n.calcoLee || E.pensando) return;
    cambio(k);
    recalcar(k);
    pintar();
    const el = id === "calco-modo" ? document.querySelector(`[name="calco-modo"][value="${k.modo}"]`) : document.getElementById(id);
    if (el) el.focus();
  }

  /** El paso del material: o se compra la plancha (tarjetas y gruesos), o se usa lo que hay en el taller (el inventario). */
  function opcionesMaterial() {
    const n = E.nuevo;
    const seg = `<div class="pz-seg de-donde" role="group" aria-label="De dónde sale el material">
      <button type="button" data-con="plancha" aria-pressed="${n.con !== "tengo"}">Compro la plancha</button>
      <button type="button" data-con="tengo" aria-pressed="${n.con === "tengo"}">Uso lo que tengo</button></div>`;
    const avisos = avisosMaterial(n).map((x) => `<p class="aviso-ojo" data-sin-traducir>${esc(x)}</p>`).join("");
    const s = sugerencia(n), sirven = s ? [...s.materiales, ...s.otros] : [];
    // Con lo que hay en el taller manda lo que hay, pero la sugerencia igual se dice: así se sabe si lo que hay le va.
    if (n.con === "tengo") return seg + lineaSugerida(n, s) + avisos + inventario() + otrosMateriales(n);
    const g = Number(n.grueso) > 0 ? Number(n.grueso) : 15;
    const gruesos = M.GRUESOS[n.material] || [];
    const suGrueso = M.gruesoPara(n.tipo, n.estilo, n.material);
    // La marca de cada tarjeta: lo sugerido, y lo demás que también sirve para este tipo de objeto.
    const marca = (id) => (!s ? "" : id === s.material ? `<span class="marca si">Sugerido</span>`
      : sirven.includes(id) ? `<span class="marca">También sirve</span>` : "");
    return `${seg}${lineaSugerida(n, s)}<div class="opciones" role="group" aria-labelledby="mesa-titulo">${Object.keys(MATERIAL).map((id) =>
        opcion(id, T(MATERIAL[id]), pieTexto(T(M.MATERIALES[id].sirve)) + marca(id),
          dibujo("material:" + id, () => M.material(id, 15), { colores: COLORES, alfa: ALFA }), n.material === id)).join("")}</div>
      <h3 class="rotulo">Grueso</h3>
      <div class="pz-chips gruesos">${gruesos.map((x) => `<button type="button" class="pz-chip${x === suGrueso ? " sugerido" : ""}" data-grueso="${x}" aria-pressed="${x === g}"
        data-sin-traducir>${esc(x === suGrueso ? Tp("{n} mm · sugerido", { n: mm(x) }) : Tp("{n} mm", { n: mm(x) }))}</button>`).join("")}
        <label class="otro"><span>Otro</span><input id="n-grueso" type="number" min="0.5" max="100" step="0.5" inputmode="decimal"
          value="${gruesos.includes(g) ? "" : esc(String(g))}" placeholder="mm" data-sin-traducir></label></div>
      ${avisos}
      ${materialesParaPedir(conQue(n), otrosDe(n), n.union).fresa ? "" : `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`}
      ${otrosMateriales(n)}`;
  }
  /**
   * Los otros materiales del proyecto: una lámpara con la base de madera y la pantalla de acrílico lleva dos. Se eligen
   * aquí, hasta MATERIALES_MAX, cada uno con para qué es (opcional), y tu IA reparte las piezas entre ellos. Con lo que hay
   * en el taller, cada uno sale de sus tablas. Lo que pasa entre dos materiales (ui/motor/muestras.js → ENTRE) se dice aquí:
   * un encaje que no tiene fresa, o una unión que no les va.
   */
  function otrosMateriales(n) {
    const q = conQue(n), tengo = n.con === "tengo", lista = n.otros || [], vale = otrosDe(n);
    const todos = [{ material: q.material, grueso: q.grueso }, ...vale], gruesos = todos.map((m) => m.grueso);
    const filas = lista.map((o, i) => {
      const g = Number(o.grueso) || 0, cuenta = vale.some((v) => v.material === o.material && v.grueso === g);
      const f = cuenta ? TallaFresas.paraProyecto(o.material, g, n.union, gruesos) : null;
      const elige = tengo
        ? `<p class="otro-nombre" data-sin-traducir>${esc(Tp("Tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[o.material] || o.material)), g: mm(g) }))}</p>`
        : `<label class="pz-campo"><span>Material</span><select data-otro-material="${i}" data-sin-traducir>${Object.keys(MATERIAL).map((id) =>
            `<option value="${id}"${id === o.material ? " selected" : ""}>${esc(T(MATERIAL[id]))}</option>`).join("")}</select></label>
          <label class="pz-campo"><span>Grueso</span><select data-otro-grueso="${i}" data-sin-traducir>${[...new Set([...(M.GRUESOS[o.material] || []), g])].sort((a, b) => a - b).map((x) =>
            `<option value="${x}"${x === g ? " selected" : ""}>${esc(Tp("{n} mm", { n: mm(x) }))}</option>`).join("")}</select></label>`;
      const dice = cuenta ? (f ? `<p class="suave" data-sin-traducir>${esc(Tp("Talla lo corta con una {fresa}.", { fresa: baja(fraseMotor(f.nombre)) }))}</p>`
        : `<p class="aviso-malo">No tengo una fresa para cortar ese grueso en ese material.</p>`)
        : `<p class="aviso-ojo">${tengo && !gruposTablas().some((x) => x.material === o.material && Number(x.grueso) === g)
          ? "No tienes tablas de este material. Con «Uso lo que tengo», cada material sale de tus tablas."
          : "Es el mismo material y el mismo grueso de otro de este proyecto: no se suma."}</p>`;
      return `<li class="otro-material">${elige}
        <label class="pz-campo otro-para"><span>Para qué es. Es opcional.</span><input type="text" data-otro-para="${i}" maxlength="${PARA_MATERIAL}"
          value="${esc(o.para || "")}" placeholder="${esc(T("la pantalla"))}" autocomplete="off" data-sin-traducir></label>
        ${dice}
        <button type="button" class="pz-boton pz-plano" data-otro-quita="${i}">Quítalo</button></li>`;
    }).join("");
    const usados = new Set([`${q.material}|${q.grueso}`, ...lista.map((o) => `${o.material}|${Number(o.grueso) || 0}`)]);
    const grupos = tengo ? gruposTablas().filter((g) => !usados.has(`${g.material}|${Number(g.grueso)}`)) : [];
    const lleno = lista.length >= MATERIALES_MAX;
    const suma = tengo
      ? (grupos.length && !lleno ? `<div class="pz-chips">${grupos.map((g) => `<button type="button" class="pz-chip" data-otro-grupo="${esc(g.clave)}"
          data-sin-traducir>${esc(Tp("Suma tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[g.material] || g.material)), g: mm(g.grueso) }))}</button>`).join("")}</div>`
        : lista.length ? "" : `<p class="suave">Para sumar otro material, anota arriba sus tablas.</p>`)
      : `<button type="button" class="pz-boton" id="otro-suma"${lleno ? " disabled" : ""}>Suma otro material</button>`;
    const entre = entreDe(todos, n.union);
    return `<section class="otros-materiales" aria-labelledby="otros-titulo">
      <h3 class="rotulo" id="otros-titulo">Otros materiales. Son opcionales.</h3>
      <p class="suave" data-sin-traducir>${esc(Tp("Una lámpara con la base de madera y la pantalla de acrílico lleva dos materiales. Súmalos aquí, hasta {n} más, y tu IA decide qué pieza va en cada uno.", { n: MATERIALES_MAX }))}</p>
      ${filas ? `<ul class="otros">${filas}</ul>` : ""}
      ${suma}
      ${entre.map((x) => `<p class="${x.gravedad === "bloquea" ? "aviso-malo" : "aviso-ojo"}" data-sin-traducir>${esc(x.texto)}</p>`).join("")}
      ${entre.some((x) => x.noEntra) ? `<p class="suave">Tu IA lo sabe, y no va a diseñar ese encaje.</p>` : ""}
    </section>`;
  }
  /** La sugerencia de material y grueso, arriba de las tarjetas, con su porqué y un botón para tomarla. */
  function lineaSugerida(n, s) {
    if (!s || !s.grueso) return "";
    const q = conQue(n), igual = q.material === s.material && q.grueso === s.grueso;
    const valores = { un: T(UN[n.tipo]), estilo: n.estilo ? baja(T(ESTILO[n.estilo])) : "", material: baja(T(MATERIAL[s.material])), g: mm(s.grueso) };
    const texto = n.estilo ? Tp("Para {un} de estilo {estilo}, Talla sugiere {material} de {g} mm.", valores)
      : Tp("Para {un}, Talla sugiere {material} de {g} mm.", valores);
    const porque = porQueSugiere(n, s);
    return `<div class="sugerencia"><div><p class="rotulo">Talla sugiere</p>
        <p data-sin-traducir>${esc(texto)}${porque ? ` <span class="suave">${esc(porque)}</span>` : ""}</p></div>
      ${igual ? `<span class="marca si">Es lo que tienes elegido</span>`
        : `<button type="button" class="pz-boton" id="usar-sugerido">Usa lo sugerido</button>`}</div>`;
  }

  /** Una tabla o una barra del taller, dibujada. Una barra larga se dibuja corta: lo que hay que reconocer es su forma. */
  function dibujoTengo(x) {
    if (x.que === "tabla") {
      return dibujo(`tabla:${x.material}:${x.grueso}:${x.ancho}:${x.largo}`, () => ({ cuerpos: [{ id: "t", contorno: Cu.rect(x.ancho, x.largo),
        grueso: x.grueso, pos: [0, 0, 0], material: x.material, clase: "pieza" }] }), { colores: COLORES, alfa: ALFA });
    }
    const s = Cu.seccion(x.forma, x.medidas);
    const lado = Math.max(...Cu.anchoSeccion(x.forma, x.medidas));
    return dibujo(`extra:${x.forma}:${x.material}:${x.medidas.join("x")}`, () => (s ? { cuerpos: [{ id: "x", contorno: s.contorno,
      huecos: s.huecos, grueso: Math.min(x.largo, lado * 5), pos: [0, 0, 0], rot: [-90, 0, 0], material: x.material,
      clase: "extra" }] } : null), { colores: COLORES, alfa: ALFA });
  }
  function filaTengo(x, i) {
    const texto = x.que === "tabla"
      ? Tp("{n} × {material} de {g} mm, de {a} × {b} mm", { n: x.cantidad, material: baja(T(MATERIAL[x.material] || x.material)),
        g: mm(x.grueso), a: mm(x.ancho), b: mm(x.largo) })
      : Tp("{n} × {forma} de {material}, de {medidas} mm y {largo} mm de largo", { n: x.cantidad, forma: baja(T(FORMA[x.forma])),
        material: baja(T(MATERIAL_EXTRA[x.material])), medidas: x.medidas.map(mm).join(" × "), largo: mm(x.largo) });
    const como = x.que === "extra" ? (x.corte === "mano" ? "Lo cortas a mano." : "No lo puedes cortar: va entero.")
      : TallaAlcanza.cabeEnMesa(x) ? "" : "Es más grande que la superficie de corte: hay que trozarla antes.";
    return `<li class="tengo-fila"><span class="tengo-dibujo" aria-hidden="true">${dibujoTengo(x)}</span>
      <span class="tengo-texto"><span data-sin-traducir>${esc(texto)}</span>${como ? `<span class="suave">${como}</span>` : ""}</span>
      <button type="button" class="pz-boton pz-plano" data-quita="${i}">Quítalo</button></li>`;
  }

  /**
   * Lo que hay en el taller, y cómo anotar algo más. Una tabla lleva material, grueso, ancho y largo. Lo demás (una barra, un
   * tubo, un listón) lleva su forma, de qué es, sus medidas, y CÓMO SE PUEDE CORTAR: a mano, o no se puede y va entero. La
   * tercera respuesta, «con la CNC», está a la vista y apagada, con el porqué: esta máquina no corta fierro.
   */
  function inventario() {
    const n = E.nuevo, ag = n.agrega;
    const filas = (que) => E.tengo.map((x, i) => (x.que === que ? filaTengo(x, i) : "")).join("");
    const grupos = gruposTablas(), elegido = grupoElegido(n);
    const cual = grupos.length > 1 ? `<p class="rotulo">¿Con cuáles trabajamos?</p>
      <div class="pz-chips">${grupos.map((g) => `<button type="button" class="pz-chip" data-grupo="${esc(g.clave)}"
        aria-pressed="${g === elegido}" data-sin-traducir>${esc(Tp("{material} de {g} mm", { material: T(MATERIAL[g.material] || g.material),
          g: mm(g.grueso) }))}</button>`).join("")}</div>
      <p class="suave">Si el proyecto lleva otro material, súmalo abajo, en «Otros materiales».</p>` : "";
    const lista = `<h3 class="rotulo">Tablas y retazos de plancha</h3>
      ${filas("tabla") ? `<ul class="tengo">${filas("tabla")}</ul>${cual}`
        : `<p class="suave">No anotaste ninguna tabla. La plancha se compra: es la de «Compro la plancha».</p>`}
      <h3 class="rotulo">Barras, tubos y listones</h3>
      ${filas("extra") ? `<ul class="tengo">${filas("extra")}</ul>`
        : `<p class="suave">Un fierro, un tubo, un palo de escoba. Si lo tienes, tu IA puede diseñar con eso.</p>`}`;
    if (!ag) {
      return `${lista}<div class="pz-pie agregar">
        <button type="button" class="pz-boton" id="ag-tabla"${E.tengo.length >= 12 ? " disabled" : ""}>Anota una tabla</button>
        <button type="button" class="pz-boton" id="ag-extra"${E.tengo.length >= 12 ? " disabled" : ""}>Anota una barra, un tubo o un listón</button></div>`;
    }
    const campo = (clave, texto, pista) => `<label class="pz-campo"><span>${texto}</span><input data-ag="${clave}" type="number"
      inputmode="decimal" min="0" step="any" value="${esc(String(ag[clave] ?? ""))}" placeholder="${esc(pista || "")}" data-sin-traducir></label>`;
    if (ag.que === "tabla") {
      return `${lista}<div class="agrega">
        <h3>Una tabla o un retazo de plancha</h3>
        <p class="rotulo">De qué es</p>
        <div class="pz-chips">${Object.keys(MATERIAL).map((id) => `<button type="button" class="pz-chip" data-ag-material="${id}"
          aria-pressed="${ag.material === id}">${MATERIAL[id]}</button>`).join("")}</div>
        <div class="medidas">${campo("grueso", "Grueso (mm)", "18") + campo("ancho", "Ancho (mm)", "300")
          + campo("largo", "Largo (mm)", "1200") + campo("cantidad", "Cuántas", "1")}</div>
        <p class="suave">Mide el ancho y el largo con huincha. El grueso, con pie de metro si tienes: una tabla «de 18» puede medir 17.</p>
        <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="ag-listo">Anótala</button>
          <button type="button" class="pz-boton" id="ag-fuera">Déjalo</button></div></div>`;
    }
    const formas = Object.keys(FORMA).map((id) => opcion(id, T(FORMA[id]), pieTexto(T(FORMA_DICE[id])),
      dibujo("forma:" + id, () => { const s = Cu.seccion(id, MEDIDAS_TIPICAS[id]); return { cuerpos: [{ id: "x", contorno: s.contorno,
        huecos: s.huecos, grueso: 110, pos: [0, 0, 0], rot: [-90, 0, 0], material: "acero", clase: "herraje" }] }; }),
      ag.forma === id, "data-ag-forma")).join("");
    const deQue = Object.keys(MATERIAL_EXTRA).filter((m) => Cu.MATERIALES[m].includes(ag.forma));
    const medidas = Cu.FORMAS[ag.forma].map((m, i) => campo("m" + i, MEDIDA[m], String(MEDIDAS_TIPICAS[ag.forma][i]))).join("");
    return `${lista}<div class="agrega">
      <h3>Una barra, un tubo o un listón</h3>
      <p class="rotulo">Qué forma tiene</p>
      <div class="opciones chicas">${formas}</div>
      <p class="rotulo">De qué es</p>
      <div class="pz-chips">${deQue.map((id) => `<button type="button" class="pz-chip" data-ag-material="${id}"
        aria-pressed="${ag.material === id}">${MATERIAL_EXTRA[id]}</button>`).join("")}</div>
      <div class="medidas">${medidas + campo("largo", "Largo (mm)", "1000") + campo("cantidad", "Cuántos", "1")}</div>
      <p class="rotulo">¿Cómo lo puedes cortar?</p>
      <div class="cortes" role="group" aria-label="¿Cómo lo puedes cortar?">
        <button type="button" class="corte" data-ag-corte="mano" aria-pressed="${ag.corte === "mano"}"><b>A mano</b>
          <span>Con sierra de arco, esmeril o serrucho. Talla te dice a qué largo va cada trozo.</span></button>
        <button type="button" class="corte" data-ag-corte="entero" aria-pressed="${ag.corte === "entero"}"><b>No lo puedo cortar</b>
          <span>Va entero, del largo que tiene. El diseño se adapta a ese largo.</span></button>
        <button type="button" class="corte" disabled><b>Con la CNC</b>
          <span>${NO_CNC_FORMA[ag.forma] || NO_CNC[ag.material] || NO_CNC.acero}</span></button>
      </div>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="ag-listo">Anótalo</button>
        <button type="button" class="pz-boton" id="ag-fuera">Déjalo</button></div></div>`;
  }
  /** Lo que se está anotando, ya como una cosa del taller, o null si le falta algo o algo está fuera de rango. */
  function anotado(ag) {
    const num = (x) => (String(x ?? "").trim() === "" ? NaN : Number(String(x).replace(",", ".")));
    const cantidad = num(ag.cantidad || "1");
    const x = ag.que === "tabla"
      ? { que: "tabla", material: ag.material, grueso: num(ag.grueso), ancho: num(ag.ancho), largo: num(ag.largo), cantidad }
      : { que: "extra", forma: ag.forma, material: ag.material, medidas: Cu.FORMAS[ag.forma].map((_, i) => num(ag["m" + i])),
        largo: num(ag.largo), cantidad, corte: ag.corte };
    const limpio = TallaAlcanza.leer([x]);
    return limpio.tablas[0] || limpio.extras[0] || null;
  }
  function guardarTengo() {
    const texto = JSON.stringify(E.tengo);
    E.config.tengo = texto;
    host.enviar("config", { tengo: texto });
    dibujos.forEach((_, k) => { if (k.startsWith("union:")) dibujos.delete(k); });   // el material de trabajo pudo cambiar
  }

  /** Lo que hay en el taller, puesto en el suelo: las tablas apiladas y las barras al lado. Es la muestra de «lo que tengo». */
  function escenaTengo() {
    const cs = [];
    let x = 0;
    for (const t of E.tengo) {
      if (t.que === "tabla") {
        const contorno = Cu.rect(t.ancho, t.largo);
        for (let i = 0; i < Math.min(t.cantidad, 6); i++) {
          cs.push({ id: "tabla", contorno, grueso: t.grueso, pos: [x, 0, i * (t.grueso + 8)], material: t.material, clase: "pieza" });
        }
        x += t.ancho + 70;
      } else {
        const s = Cu.seccion(t.forma, t.medidas);
        if (!s) continue;
        const [a, b] = Cu.anchoSeccion(t.forma, t.medidas);
        for (let i = 0; i < Math.min(t.cantidad, 6); i++) {
          cs.push({ id: "extra", contorno: s.contorno, huecos: s.huecos, grueso: t.largo, pos: [x + a / 2, 0, b / 2],
            rot: [-90, 0, 0], material: t.material, clase: "extra" });
          x += a + 30;
        }
        x += 40;
      }
    }
    return cs.length ? { material: { tipo: "pino", grueso: 18 }, cuerpos: cs } : null;
  }

  /** La muestra que va al 3D para lo que se está mirando en la mesa. */
  function muestraDe(paso, id) {
    const n = E.nuevo, q = conQue(n);
    if (paso === "tipo") return M.tipo(id);
    if (paso === "material") return id === "@tengo" ? escenaTengo() || M.material(q.material, q.grueso) : M.material(id, q.grueso);
    if (paso === "union") {
      const entre = otrosDe(n)[0];
      return M.union(id, { material: q.material, grueso: q.grueso, ...(entre ? { entre: { material: entre.material, grueso: entre.grueso } } : {}) });
    }
    if (paso === "estilo" && id) return M.estilo(id, n.tipo, { material: q.material });
    // En el último paso se ve lo elegido junto: el tipo con su estilo y en su material, si ya hay estilo.
    if (paso === "pedido" && n.estilo) return M.estilo(n.estilo, n.tipo, { material: q.material });
    return M.tipo(n.tipo);
  }

  /**
   * La explicación de una opción: qué es, cómo queda, qué pide y qué ojo hay que tener. Se muestra para la tarjeta que se
   * está mirando (con el puntero o con el foco), no solo para la elegida: se entiende ANTES de elegir.
   */
  function explica(paso, id) {
    const n = E.nuevo, q = conQue(n);
    const fila = (k, v) => (v ? `<div><dt>${k}</dt><dd data-sin-traducir>${esc(v)}</dd></div>` : "");
    const cabeza = (rotulo, nombre) => `<p class="rotulo">${rotulo}</p><h3 data-sin-traducir>${esc(nombre)}</h3>`;
    if (paso === "tipo") {
      const c = TallaResiste.CARGAS[id];
      const peso = !c ? T("No recibe peso de uso, así que Talla no calcula si aguanta.")
        : c.punto ? Tp("Talla lo calcula con {kg} kg al medio: {que}.", { kg: c.punto / 10, que: T(c.que) })
          : Tp("Talla lo calcula con {kg} kg por cada metro: {que}.", { kg: c.metro / 10, que: T(c.que) });
      // La ficha del tipo (ui/motor/muestras.js → PERFILES): lo que mide normalmente, dónde va y en qué se hace bien.
      const p = M.PERFILES[id] || { medidas: {}, materiales: [], grueso: [0, 0], cuelga: "", intemperie: false };
      const medidas = Object.entries(p.medidas).map(([k, v]) => Tp(MEDIDA_TIPO[k], { a: mm(v[0]), b: mm(v[1]) })).join(" · ");
      const vaBien = p.materiales.length ? Tp("{lista}, de {a} a {b} mm de grueso", { lista: alta(p.materiales.map((x) => baja(T(MATERIAL[x]))).join(", ")),
        a: mm(p.grueso[0]), b: mm(p.grueso[1]) }) : "";
      return `${cabeza("Tipo de objeto", T(UNO[id] || id))}
        <dl class="porque">${fila("Qué es", TIPO_LEMA[id] ? T(TIPO_LEMA[id]) + "." : "")}${fila("Medidas usuales", alta(medidas))}
          ${fila("Dónde va", p.cuelga ? T(DONDE_VA[p.cuelga]) : p.intemperie ? T(DONDE_VA.intemperie) : "")}
          ${fila("Va bien en", vaBien)}${fila("Cuánto aguanta", peso)}${fila("Ojo", NOTA_TIPO[id] ? T(NOTA_TIPO[id]) : "")}</dl>
        <p class="suave">El tipo no es una etiqueta: de ahí salen las medidas usuales que recibe tu IA, el material que Talla sugiere y el peso con que revisa el diseño.</p>`;
    }
    if (paso === "material" && id === "@tengo") {
      const g = q.grupo;
      return `${cabeza("Material", T("Lo que tienes en el taller"))}
        <dl class="porque">
          ${fila("Con qué se trabaja", g ? Tp("Con tus tablas de {material} de {g} mm.", { material: baja(T(MATERIAL[g.material] || g.material)), g: mm(g.grueso) })
            : Tp("Con una plancha comprada de {material} de {g} mm, más lo que anotaste.", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) }))}
          ${fila("Qué hace Talla", T("Le pasa la lista a tu IA y después acomoda cada pieza en tus tablas, una por una. Un diseño que no sale de ahí no se acepta."))}
          ${fila("Ojo", TallaFresas.MAQUINA.areaMedida
            ? Tp("Tu superficie de corte es de {a} × {b} mm. Una tabla más grande hay que trozarla antes de ponerla.", { a: TallaAlcanza.MESA[0], b: TallaAlcanza.MESA[1] })
            : Tp("La superficie de corte se cuenta de {a} × {b} mm, la nominal de una 6090. No está medida en tu máquina: mídela en Ajustes.", { a: TallaAlcanza.MESA[0], b: TallaAlcanza.MESA[1] }))}
        </dl>`;
    }
    if (paso === "material") {
      const m = M.MATERIALES[id] || {};
      const f = fresaDe({ material: id, grueso: q.grueso, union: n.union });
      return `${cabeza("Material", `${T(MATERIAL[id] || id)} ${Tp("de {n} mm", { n: mm(q.grueso) })}`)}
        <dl class="porque">${fila("Qué es", T(m.es || ""))}${fila("Para qué sirve", T(m.sirve || ""))}${fila("Ojo", T(m.ojo || ""))}
        </dl>
        ${f ? fresaFicha(f, "Talla lo corta con") : SIN_FRESA}
        <p class="suave">La fresa no la eliges tú ni tu IA: la elige Talla para este material y para esta máquina.</p>`;
    }
    if (paso === "union") {
      const u = M.UNIONES[id] || {};
      return `${cabeza("Unión", T(UNION[id] || id))}
        <p class="medidor">${barras(u.firme)}<span data-sin-traducir>${esc(Tp("Firmeza {n} de 3", { n: u.firme }))}</span>
          <span class="punto" aria-hidden="true">·</span><span data-sin-traducir>${esc(T(DESARMA[u.desarma] || ""))}</span></p>
        <dl class="porque">${fila("Qué es", T(u.es || ""))}${fila("Cómo queda", T(u.queda || ""))}
          ${fila("Qué necesitas", T(u.pide || ""))}${fila("Ojo", T(u.ojo || ""))}</dl>
        <p class="suave pista-muestra">${E.sinGL ? "" : "Toca la muestra para armarla y abrirla."}</p>`;
    }
    if (paso === "estilo") {
      if (!id || !M.ESTILOS[id]) return `${cabeza("Estilo", T("Sin estilo fijo"))}
        <dl class="porque">${fila("Qué es", T("Tu IA elige las formas según lo que le pidas."))}</dl>`;
      const e = M.ESTILOS[id], familia = M.familia(n.tipo), rasgos = M.rasgos(id);
      // Las patas del estilo solo se nombran donde hay algo que apoyar: en un reloj o una lámpara no dicen nada.
      const apoyo = familia === "mueble" ? "Patas" : familia === "pared" || familia === "caja" ? "Patas o apoyos" : "";
      // Con este estilo, qué material le va a ESTE tipo de objeto: lo mismo que después sugiere el paso del material.
      const s = M.sugiere(n.tipo, id);
      const sugiere = s && s.grueso ? alta(Tp("{material} de {g} mm.", { material: baja(T(MATERIAL[s.material])), g: mm(s.grueso) }))
        + (porQueSugiere({ ...n, estilo: id }, s) ? " " + porQueSugiere({ ...n, estilo: id }, s) : "") : "";
      // Arriba, lo que se lee de un vistazo: los rasgos en etiquetas y el material que le va. El detalle queda abajo.
      const rasgosCortos = [T(FORMA_CORTA[rasgos.forma]), T(PESO_CORTO[rasgos.peso]),
        Tp("Esquinas de {a} a {b} mm", { a: mm(e.radio[0]), b: mm(e.radio[1]) }), Tp("Canto {canto}", { canto: T(e.canto) }),
        T(e.junta ? "Encaje a la vista" : "Encaje escondido")];
      return `${cabeza("Estilo", T(ESTILO[id]))}
        <ul class="rasgos" aria-label="Rasgos del estilo">${rasgosCortos.map((x) => `<li data-sin-traducir>${esc(x)}</li>`).join("")}</ul>
        ${sugiere ? `<p class="sugiere-linea"><span class="rotulo">Talla sugiere</span> <span data-sin-traducir>${esc(sugiere)}</span></p>` : ""}
        <p class="dice" data-sin-traducir>${esc(T(ESTILOS_DICE[id]))}</p>
        <p class="rotulo" data-sin-traducir>${esc(Tp("Lo que le pone a {un}", { un: T(UN[n.tipo] || n.tipo) }))}</p>
        <dl class="porque">${fila("Formas", T(FORMA_ESTILO[rasgos.forma]))}
          ${fila("Esquinas", e.radio[1] <= 4 ? Tp("De {a} a {b} mm de radio: casi sin redondear", { a: mm(e.radio[0]), b: mm(e.radio[1]) })
            : Tp("Redondeadas de {a} a {b} mm", { a: mm(e.radio[0]), b: mm(e.radio[1]) }))}
          ${fila("Peso", T(PESO_ESTILO[rasgos.peso]))}
          ${apoyo ? fila(apoyo, alta(T(e.patas))) : ""}${fila("Canto", alta(T(e.canto)))}
          ${fila("El encaje", T(e.junta ? "Se ve a propósito: es parte del diseño." : "Queda escondido."))}
          ${ESTILO_OJO[id] ? fila("Ojo", T(ESTILO_OJO[id])) : ""}</dl>
        <p class="rotulo">Con qué material</p>
        <dl class="porque">${fila("Va bien en", alta(e.materiales.map((x) => baja(T(MATERIAL[x] || x))).join(", ")))}</dl>
        <p class="suave" data-sin-traducir>${esc(Tp("Estas reglas van escritas, con sus medidas, en el pedido a tu IA. La muestra es {un} con este estilo: no es tu diseño.",
          { un: T(UN[n.tipo] || n.tipo) }))}</p>`;
    }
    const otros = otrosDe(n), f = materialesParaPedir(q, otros, n.union).fresa;
    const entre = entreDe([{ material: q.material, grueso: q.grueso }, ...otros], n.union).map((x) => x.texto);
    return `${cabeza("Tu pedido", T(UNO[n.tipo] || n.tipo))}
      <dl class="porque">
        ${fila("Material", [q.grupo ? Tp("Tus tablas de {material} de {g} mm", { material: baja(T(MATERIAL[q.material] || q.material)), g: mm(q.grueso) })
          : `${T(MATERIAL[q.material] || q.material)} ${Tp("de {n} mm", { n: mm(q.grueso) })}`, ...otros.map((o) => materialEnFrase(o.material, o.grueso))].join(", "))}
        ${fila("Unión", T(UNION[n.union] || n.union))}
        ${fila("Estilo", n.estilo ? `${T(ESTILO[n.estilo])}: ${baja(T(ESTILO_LEMA[n.estilo]))}` : T("Sin estilo fijo"))}
        ${fila("Ojo", [...avisosMaterial(n), ...entre].join(" "))}
      </dl>
      ${f ? fresaFicha({ id: f.id, nombre: f.nombre, corte: f.corte }, "Fresa") : SIN_FRESA}
      ${porQueFina(q, f, otros) ? `<p class="aviso-ojo" data-sin-traducir>${esc(porQueFina(q, f, otros))}</p>${cuantasFresas()}` : ""}
      <p class="suave">${tengoParaPedir(n)
        ? "Tu IA manda un diseño y Talla lo revisa antes de mostrártelo: que se arme, que aguante, que se pueda cortar y que salga de lo que tienes."
        : "Tu IA manda un diseño y Talla lo revisa antes de mostrártelo: que se arme, que aguante y que se pueda cortar."}</p>`;
  }

  /**
   * Muestra una opción en la explicación y en el 3D, sin repintar la pantalla: así pasar el puntero por las tarjetas no bota
   * el foco ni parpadea. La misma opción dos veces seguidas no hace nada.
   */
  const mirada = { clave: "", reloj: 0 };
  function mesaMostrar(id, conTexto) {
    const n = E.nuevo;
    if (!n) return;
    const paso = n.paso, q = conQue(n);
    const clave = [paso, id, q.material, q.grueso, n.tipo, n.estilo, n.con, E.tengo.length, E.sinGL].join("|");
    if (clave === mirada.clave) return;
    mirada.clave = clave;
    const texto = document.getElementById("explica-texto");
    if (texto && conTexto) {
      texto.innerHTML = explica(paso, id);
      i18n.traducirDOM(texto);
    }
    let r = null;
    try { r = muestraDe(paso, id); } catch { r = null; }
    const plano = document.getElementById("muestra-svg");
    if (plano) {      // sin WebGL: el mismo conjunto, dibujado en líneas
      plano.innerHTML = r ? TallaDibujo.svg(Cu.de(r), { abre: 1, fijo: true, colores: COLORES, alfa: ALFA }) : "";
      return;
    }
    const v = abrirVisor();
    if (!v || !r) return;
    clearTimeout(mirada.reloj);
    v.poner(r);
    v.fijar(null);                      // en la mesa no se conversa: ninguna pieza queda encendida
    v.girar(0.62, 0.5);
    v.zoom(1);
    v.compilar(1, 0);
    v.aparecer(1, 0);
    v.recorrido(0);
    // Una unión se abre sola, una vez: se ve cómo entra una pieza en la otra. Lo demás se presenta con una vuelta lenta.
    if (paso === "union" || (paso === "material" && id !== "@tengo")) {
      mirada.reloj = setTimeout(() => { if (visor && E.nuevo) visor.explotar(1, 1000); }, 260);
    } else v.orbitar(0.5);
  }

  function mesa() {
    const n = E.nuevo, paso = n.paso, i = PASOS.indexOf(paso);
    const q = conQue(n), ultimo = paso === "pedido";
    // Mientras se leen las fotos de referencia no se pide: el pedido saldría sin ellas.
    // «Siguiente» se apaga solo por un material sin fresa, que se arregla en este mismo paso. «Diséñalo», por todo lo que
    // falta para pedir, y el último paso dice qué es.
    const listo = !(ultimo ? mesaFalta(n) : fresaFalta(n)) && !n.fotoLee && !n.calcoLee;
    return `<main class="mesa" aria-label="Un proyecto nuevo">
      <div class="mesa-cabeza">
        <button type="button" class="pz-boton pz-plano" id="cancelar-nuevo"${E.pensando ? " disabled" : ""}>Volver al taller</button>
        <ol class="migas" aria-label="Pasos">${PASOS.map((p, k) => `<li${k === i ? ' aria-current="step"' : k < i ? ' class="hecho"' : ""}></li>`).join("")}</ol>
        <p class="rotulo" data-sin-traducir>${esc(Tp("Paso {n} de {total}", { n: i + 1, total: PASOS.length }))}</p>
      </div>
      <p class="frase" data-sin-traducir>${fraseMesa()}</p>
      ${E.pensando || (enPausa() && ultimo) ? trabajando() : ultimo && n.preguntas ? preguntasHtml(n.preguntas) : `<div class="mesa-cuerpo">
        <section class="mesa-opciones">
          <h2 id="mesa-titulo">${PREGUNTA[paso]}</h2>
          ${opcionesDe(paso)}
        </section>
        <aside class="explica" aria-live="polite">
          <div class="muestra" id="lienzo-caja">${E.sinGL ? `<div class="muestra-svg" id="muestra-svg"></div>` : ""}</div>
          <div id="explica-texto">${explica(paso, elegidoDe(paso))}</div>
        </aside>
      </div>`}
      <div class="mesa-pie">
        <button type="button" class="pz-boton" id="mesa-atras"${i === 0 || E.pensando ? " disabled" : ""}>Atrás</button>
        ${ultimo ? `<button type="button" class="pz-boton pz-principal${E.pensando ? " anda" : ""}" id="disenar"${E.pensando || !listo || n.preguntas ? " disabled" : ""}>${
            E.pensando ? "Diseñando…" : "Diséñalo"}</button>`
          : `<button type="button" class="pz-boton pz-principal" id="mesa-sigue"${listo || paso === "tipo" ? "" : " disabled"}>Siguiente</button>`}
      </div>
    </main>`;
  }
  /**
   * Antes de diseñar, lo que tu IA quiere saber: mientras lee el pedido, y después sus preguntas, cada una con sus opciones y
   * un campo para responder con palabras. Las preguntas son texto de la IA: van con esc() y data-sin-traducir.
   */
  function preguntasHtml(pq) {
    if (pq.estado === "lee") return `<section class="preguntas" aria-live="polite">
      <h2 id="mesa-titulo">Antes de diseñar</h2>
      <p>Tu IA lee tu pedido por si le falta algo que cambia la forma: cómo se para, dónde va la luz, cuántas partes tiene. Si no le falta nada, diseña de una.</p>
      <p class="suave" id="preguntas-lleva" data-sin-traducir>${esc(Tp("Lleva {t}", { t: reloj(Math.round((Date.now() - pq.desde) / 1000)) }))}</p>
      <div class="pz-pie"><button type="button" class="pz-boton" id="preguntas-saltar">Diseña sin preguntas</button></div>
    </section>`;
    const filas = pq.lista.map((x, i) => `<fieldset class="pregunta"><legend data-sin-traducir>${esc(x.pregunta)}</legend>
        ${x.opciones.length ? `<div class="pz-chips">${x.opciones.map((o, k) => `<button type="button" class="pz-chip" data-preg="${i}"
          data-opcion="${k}" aria-pressed="${pq.elegidas[i] === k}" data-sin-traducir>${esc(o)}</button>`).join("")}</div>` : ""}
        <label class="pz-campo"><span>${x.opciones.length ? "O dilo con tus palabras" : "Tu respuesta"}</span>
          <input type="text" data-preg-texto="${i}" maxlength="${PREGUNTAS.respuesta}" value="${esc(pq.otras[i])}" data-sin-traducir></label>
      </fieldset>`).join("");
    return `<section class="preguntas">
      <h2 id="mesa-titulo">Antes de diseñar, tu IA quiere saber esto</h2>
      ${pq.ejemplo ? `<p class="aviso-vista">Aquí no hay IA: estas preguntas son de ejemplo. En la app, tu IA pregunta solo lo que le falta para tu diseño.</p>` : ""}
      ${filas}
      <p class="suave">Lo que respondas va a tu pedido, con tus palabras. Lo que no respondas, lo decide tu IA.</p>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="preguntas-sigue">Diseña con estas respuestas</button>
        <button type="button" class="pz-boton" id="preguntas-saltar">Diseña sin responder</button></div>
    </section>`;
  }
  /** Las preguntas como llegan, con los topes de PREGUNTAS. Lo que no tiene esa forma se bota. */
  const preguntasLeidas = (xs) => (Array.isArray(xs) ? xs : []).slice(0, PREGUNTAS.cuantas)
    .filter((x) => x && typeof x.pregunta === "string" && x.pregunta.trim() && x.pregunta.length <= PREGUNTAS.largo)
    .map((x) => ({ pregunta: x.pregunta.trim(), opciones: (Array.isArray(x.opciones) ? x.opciones : [])
      .filter((o) => typeof o === "string" && o.trim() && o.length <= PREGUNTAS.opcion).slice(0, PREGUNTAS.opciones).map((o) => o.trim()) }));
  /**
   * «Diséñalo» en la mesa: primero tu IA lee el pedido y pregunta lo que le falta (cómo se para, dónde va la luz). Una
   * lámpara de mesa llegó con patas porque nadie le preguntó a la persona. Sin preguntas, el diseño parte de una.
   */
  function preguntarAntes() {
    const n = E.nuevo;
    if (!n || E.pensando || n.preguntas || n.fotoLee || n.calcoLee) return;
    const q = conQue(n);
    if (mesaFalta(n)) return pedirDisenio();        // pedirDisenio dice por qué no se puede
    if (replicaSinNombre(n)) return;
    const escrito = E.pedido.trim();
    const mats = materialesParaPedir(q, otrosDe(n), n.union).texto;
    const datos = { texto: escrito.length >= 3 ? escrito : frasePlana(), tipo: n.tipo, estilo: n.estilo || "", material: q.material,
      union: n.union, grueso: String(q.grueso), ...(mats ? { materiales: mats } : {}), ...repuestoParaPedir(n) };
    n.preguntas = { estado: "lee", desde: Date.now(), datos };
    clearInterval(relojIA);
    relojIA = setInterval(marcarPreguntas, 1000);
    host.enviar("recetaPreguntas", datos);
    pintar();
    aLaVista(".preguntas");
  }
  function marcarPreguntas() {
    const pq = E.nuevo && E.nuevo.preguntas, el = document.getElementById("preguntas-lleva");
    if (!pq || pq.estado !== "lee") return clearInterval(relojIA);
    if (el) el.textContent = Tp("Lleva {t}", { t: reloj(Math.round((Date.now() - pq.desde) / 1000)) });
  }
  /** Diseña con lo respondido (`con`) o sin responder. Lo respondido va al final del pedido, con las palabras de la persona. */
  function responderPreguntas(con) {
    const n = E.nuevo, pq = n && n.preguntas;
    if (!pq || E.pensando) return;
    clearInterval(relojIA);
    const dichas = con && pq.estado === "listas" ? pq.lista.map((x, i) => {
      const r = [pq.elegidas[i] >= 0 ? x.opciones[pq.elegidas[i]] : "", pq.otras[i].trim()].filter(Boolean).join(". ");
      return r ? `- ${x.pregunta} ${r}` : "";
    }).filter(Boolean) : [];
    n.preguntas = null;
    pedirDisenio(dichas.length ? `${T("Lo que respondí a tus preguntas:")}\n${dichas.join("\n")}` : "");
  }

  /**
   * La espera de un diseño, en el cuerpo entero de la mesa. Un recuadro chico en una esquina no alcanza: quien aprieta
   * «Diséñalo» tiene que ver al tiro que el pedido partió, cuánto lleva y qué viene. En la vista previa no hay IA, y se dice.
   */
  function trabajando() {
    if (E.etapas) return trabajandoPorEtapas();
    return `<section class="trabajando" id="trabajando">
      <canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>
      <div class="trabajando-caja">
        <p class="rotulo">Trabajando</p>
        <h2 id="mesa-titulo" class="pensando-titulo" role="status">${E.corrige ? "Tu IA está corrigiendo el diseño"
          : ES_VISTA ? "Trayendo un diseño de ejemplo" : "Tu IA está diseñando"}</h2>
        <p class="reloj" id="lleva" aria-hidden="true" data-sin-traducir></p>
        <ol class="etapas">
          <li class="hecho">Tu pedido ya partió.</li>
          ${E.corrige ? `<li class="hecho">Tu IA dibujó las piezas.</li>
          <li class="hecho" data-sin-traducir>${esc(cuenta(E.corrige, "Talla lo revisó y encontró 1 cosa que no calza.", "Talla lo revisó y encontró {n} cosas que no calzan."))}</li>
          <li class="ahora">Tu IA lo está corrigiendo. Son varios minutos más.</li>
          <li>Talla lo revisa de nuevo.</li>`
          : `<li class="ahora">${ES_VISTA ? "La vista previa busca un ejemplo: aquí no hay IA." : "Tu IA dibuja las piezas. Demora varios minutos, a veces más de 5."}</li>
          <li>Talla revisa que se arme, que aguante y que se pueda cortar.</li>`}
        </ol>
        <p class="suave">Deja Talla abierta. El diseño aparece aquí solo cuando llega.</p>
      </div>
    </section>`;
  }
  function irAPaso(paso) {
    const n = E.nuevo;
    if (!n || !PASOS.includes(paso) || E.pensando) return;
    n.paso = paso;
    n.agrega = null;
    n.preguntas = null;
    if (paso === "tipo") n.seccion = M.seccion(n.tipo);     // se vuelve a la familia de lo elegido, con su tarjeta marcada
    pintar();
    const titulo = document.getElementById("mesa-titulo");
    if (titulo && titulo.scrollIntoView) titulo.scrollIntoView({ block: "nearest" });
  }

  function pedidor() {
    const r = mirando();
    const arriba = `<div class="pz-pie dos no-impreso"><button type="button" class="pz-boton pz-principal ancho" id="abrir-nuevo"${
        E.pensando ? " disabled" : ""}>Haz uno nuevo</button>
        <button type="button" class="pz-boton ancho" id="abrir-galeria"${E.pensando ? " disabled" : ""}>Mira los de la comunidad</button></div>`;
    // Con un diseño a la vista, aquí se conversa con la IA sobre él: una pregunta nunca cambia el diseño.
    if (r) return `<section class="pedir">${arriba}${conversacion(r)}${problemasIA()}</section>`;
    return `<section class="pedir">${arriba}
      <h2>Diséñalo con tu IA</h2>
      <label class="pz-campo"><span>Qué quieres hacer</span>
        <textarea id="pedido" rows="3" data-sin-traducir${E.pensando ? " disabled" : ""}
          placeholder="${esc(T("Una repisa flotante de 60 cm para libros"))}">${esc(E.pedido)}</textarea></label>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal${E.pensando ? " anda" : ""}" id="disenar"${E.pensando ? " disabled" : ""}>${
        E.pensando ? "Diseñando…" : "Diséñalo"}</button></div>
      ${ES_VISTA ? AVISO_VISTA : ""}
      ${problemasIA()}
    </section>`;
  }

  // ── Conversar con tu IA sobre el diseño que se mira (bin/receta_charla.py) ──
  // Con un diseño a la vista, el cuadro de la izquierda es una conversación, como con un diseñador: se elige una pieza (en
  // la lista o tocándola en el 3D) o el diseño entero, y se pregunta. La IA responde con palabras, y el diseño NO cambia.
  // Si de la conversación salen cambios, se muestran en una lista con la pregunta «¿Quieres hacer estos cambios?». Solo con
  // un sí se le pide a la IA que los haga, tocando solo las piezas que nombra cada cambio. Lo que llega es una propuesta:
  // pasa las revisiones de siempre y se deshace con un paso.
  // La conversación vive solo aquí, mientras la app está abierta: no se guarda en el proyecto, ni en la config, ni en
  // `aprendido`. Cada vuelta es un proceso nuevo de la IA, así que cada pedido lleva la receta, la pieza y lo conversado.
  //: Lo conversado, por diseño (el id de la receta): {turnos, piezas: [{id, copia}], escrito, fallo}.
  const charlas = new Map();
  //: Los topes de lo que se manda: los de bin/receta_charla.py y app.json (LoMismoEnLosDosLados en pruebas/test_app.py).
  const CHARLA = { texto: 2000, turnos: 12, largo: 40000, receta: 400000, piezas: 20, tengo: 4000 };
  //: Las preguntas de tu IA antes de diseñar: cuántas, su largo, sus opciones y el tope del pedido con las respuestas. Los de
  //: bin/receta_charla.py y bin/receta.py (PreguntarAntes en pruebas/test_app.py). `respuesta` es lo que se escribe en cada una.
  const PREGUNTAS = { cuantas: 3, largo: 200, opciones: 4, opcion: 80, pedido: 2000, respuesta: 300 };
  let relojCharla = 0;

  function charlaDe(r) {
    if (!r || !r.id) return null;
    let c = charlas.get(r.id);
    if (!c) charlas.set(r.id, (c = { turnos: [], piezas: [], escrito: "", fallo: "" }));
    return c;
  }
  /** Las piezas y los extras de un diseño, por los que se puede preguntar, con cuántas copias van en el ensamble. */
  const piezasDe = (r) => [...(r.piezas || []), ...(r.extras || [])].map((p) => ({ id: p.id,
    n: Math.max(1, (r.ensamble || []).filter((e) => e.pieza === p.id).length) }));
  /** Las piezas elegidas para conversar sobre `r` que siguen en el diseño: [{id, copia}]. [] es el diseño entero. */
  function piezasCharla(r) {
    const c = r && charlas.get(r.id);
    if (!c) return [];
    const hay = new Set(piezasDe(r).map((p) => p.id));
    c.piezas = c.piezas.filter((p) => hay.has(p.id));
    return c.piezas;
  }
  /** Suma o saca una pieza de la conversación; "" las suelta todas (el diseño entero). `copia` es la que se tocó en el 3D, o
   *  null. Tocar otra copia de una pieza elegida cambia la copia; tocar la misma, o la pieza en la lista, la saca. */
  function elegirPieza(id, copia) {
    const r = mirando(), c = charlaDe(r);
    if (!c) return;
    if (!id) c.piezas = [];
    else if (piezasDe(r).some((p) => p.id === id)) {
      const ya = c.piezas.find((p) => p.id === id), co = Number.isInteger(copia) && copia >= 0 ? String(copia) : "";
      if (!ya) { if (c.piezas.length < CHARLA.piezas) c.piezas.push({ id, copia: co }); }
      else if (co !== "" && ya.copia !== co) ya.copia = co;
      else c.piezas = c.piezas.filter((p) => p !== ya);
    }
    if (visor) visor.fijar(c.piezas.map((p) => p.id));
    pintar();
  }
  /** Lo conversado como va en el pedido: lo último que cabe, sin lo que la IA no necesita (cuál cambio se marcó). */
  function charlaParaPedir(turnos) {
    let xs = turnos.slice(-CHARLA.turnos).map((t) => (t.quien === "persona"
      ? { quien: "persona", texto: t.texto, ...(t.piezas && t.piezas.length ? { piezas: t.piezas } : {}) }
      : { quien: "ia", texto: t.texto, ...(t.cambios.length ? { cambios: t.cambios.map((x) => ({ dice: x.dice, ...(x.tengo ? { tengo: x.tengo } : {}) })),
          ...(t.decidio ? { decidio: t.decidio } : {}) } : {}) }));
    let s = JSON.stringify(xs);
    while (s.length > CHARLA.largo && xs.length) s = JSON.stringify((xs = xs.slice(1)));
    return s;
  }
  /** Los cambios que propone una respuesta, en la forma que la app los manda de vuelta. Lo que no tiene esa forma se bota.
   *  Cada uno trae su razón («porque»). Uno del diseño entero puede traer otro material o grueso y otra unión; uno de unas
   *  piezas puede traer otro material para esas piezas, y el proyecto queda con un material más. */
  const cambiosLeidos = (xs) => (Array.isArray(xs) ? xs : []).filter((x) => x && typeof x.dice === "string" && x.dice.trim()
    && typeof x.porque === "string" && x.porque.trim()
    && (x.todo === true || (Array.isArray(x.piezas) && x.piezas.length && x.piezas.every((p) => typeof p === "string"))))
    .map((x) => ({ dice: x.dice.trim(), porque: x.porque.trim(), piezas: x.todo === true ? [] : x.piezas.slice(), todo: x.todo === true,
      ...(x.material && typeof x.material.tipo === "string" && Number.isFinite(x.material.grueso)
        ? { material: { tipo: x.material.tipo, grueso: x.material.grueso } } : {}),
      ...(x.todo === true && typeof x.union === "string" ? { union: x.union } : {}) }));
  /**
   * Un cambio que propone otro material o grueso, frente a lo que hay: si Talla tiene una fresa para cortarlo con esa unión
   * (ui/motor/fresas.js) y si está en las tablas del taller (config «tengo»). `sabe` es false si la persona no anotó tablas.
   */
  function materialDelCambio(x, r) {
    const m = x.material;
    if (!m) return null;
    const tablas = (E.tengo || []).filter((y) => y.que === "tabla");
    // Para unas piezas, la fresa tiene que entrar también en los encajes con los otros gruesos del proyecto.
    const gruesos = x.todo ? [m.grueso] : [...TallaGeo.materiales(r).map((y) => y.grueso), m.grueso];
    return { fresa: TallaFresas.paraProyecto(m.tipo, m.grueso, x.union || r.union, gruesos), sabe: tablas.length > 0,
      hay: tablas.some((y) => y.material === m.tipo && y.grueso === m.grueso) };
  }
  /** Si un cambio se puede marcar ya: uno de material necesita una fresa, y si no está en el taller, que la persona diga que lo compra. */
  function cambioListo(x, r) {
    const q = r && materialDelCambio(x, r);
    return !q || (!!q.fresa && (!q.sabe || q.hay || x.tengo === "compra"));
  }

  function conversacion(r) {
    const c = charlaDe(r), elegidas = piezasCharla(r), ids = elegidas.map((p) => p.id), piezas = piezasDe(r);
    const aqui = !!E.charlando && E.charlando.de === r.id && E.charlando.que === "pregunta";
    const ocupado = !!E.charlando || E.pensando;
    const ultimo = c.turnos.length - 1;
    const turnos = c.turnos.map((t, i) => (t.quien === "persona"
      ? `<li class="charla-turno persona"><p class="charla-quien" data-sin-traducir>${esc(t.piezas && t.piezas.length
          ? Tp("Tú, sobre {piezas}", { piezas: t.piezas.map((x) => `«${x}»`).join(", ") }) : T("Tú"))}</p>
          <p class="charla-texto" data-sin-traducir>${esc(t.texto)}</p></li>`
      : `<li class="charla-turno ia"><p class="charla-quien">Tu IA</p>
          <p class="charla-texto" data-sin-traducir>${esc(t.texto)}</p>${cambiosHtml(t, i === ultimo && !ocupado, r)}</li>`)).join("");
    const espera = aqui ? `<li class="charla-turno ia espera"><p class="charla-quien">Tu IA</p>
        <p class="charla-espera"><span role="status">Está pensando. El diseño no cambia.</span>
        <span id="charla-lleva" data-sin-traducir>${esc(reloj(Math.max(0, Math.round((Date.now() - E.charlando.desde) / 1000))))}</span></p></li>` : "";
    // Una o varias piezas, o el diseño entero: las patas de un banco son varias piezas, y la pregunta es por todas juntas.
    const chips = `<div class="pz-chips charla-piezas" role="group" aria-labelledby="charla-sobre">
      <button type="button" class="pz-chip" data-charla-pieza=""${ocupado ? " disabled" : ""} aria-pressed="${!ids.length}">El diseño entero</button>
      ${piezas.map((p) => `<button type="button" class="pz-chip" data-charla-pieza="${esc(p.id)}" data-sin-traducir${ocupado ? " disabled" : ""
        } aria-pressed="${ids.includes(p.id)}">${esc(p.id + (p.n > 1 ? " ×" + p.n : ""))}</button>`).join("")}</div>`;
    const copias = elegidas.map((e) => {
      const n = piezas.find((p) => p.id === e.id).n;
      return e.copia !== "" && n > 1 ? `<p class="suave" data-sin-traducir>${esc(Tp("Tocaste la copia {n} de {total} de «{pieza}».",
        { n: Number(e.copia) + 1, total: n, pieza: e.id }))}</p>` : "";
    }).join("");
    return `<h2>Conversa con tu IA</h2>
      ${c.turnos.length || aqui ? "" : `<p class="suave">Pregúntale por el diseño o por una pieza. Te responde con palabras, y el diseño no cambia hasta que tú digas que sí.</p>`}
      ${c.turnos.length || aqui ? `<ol class="charla" aria-live="polite">${turnos}${espera}</ol>` : ""}
      ${c.fallo ? `<div class="problemas" role="alert"><p data-sin-traducir>${esc(T(c.fallo))}</p>
        <p class="suave">El diseño no cambió. Puedes preguntar de nuevo.</p></div>` : ""}
      <p class="rotulo" id="charla-sobre">Sobre qué</p>
      ${chips}
      <p class="suave charla-toca">Elige una o varias piezas, aquí o tocándolas en el 3D. Sin ninguna, hablas del diseño entero.</p>${copias}
      <label class="pz-campo"><span>${ids.length > 1 ? "Qué quieres saber de esas piezas" : ids.length ? "Qué quieres saber de esa pieza" : "Qué quieres saber"}</span>
        <textarea id="charla-texto" rows="3" maxlength="${CHARLA.texto}" data-sin-traducir
          placeholder="${esc(T(ids.length > 1 ? "¿Aguantan entre todas el peso?" : ids.length ? "¿Por qué esta pieza es distinta a las demás?"
            : "¿Cómo se sostiene? ¿Le falta algo?"))}">${esc(c.escrito)}</textarea></label>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal${aqui ? " anda" : ""}" id="charla-preguntar"${ocupado ? " disabled" : ""}>${
        aqui ? "Pensando…" : "Pregúntale"}</button>${c.turnos.length ? `
        <button type="button" class="pz-boton" id="charla-borrar"${ocupado ? " disabled" : ""}>Empieza de nuevo</button>` : ""}</div>
      ${ES_VISTA ? `<p class="aviso-vista">Esta es la vista previa en el navegador y aquí no hay IA: las respuestas son de ejemplo. Para conversar de verdad, abre la app de Talla.</p>` : ""}`;
  }
  /** Los cambios que propuso la IA en una respuesta. Solo los de la última respuesta se pueden aceptar, y de a uno o todos. */
  function cambiosHtml(t, activo, r) {
    if (!t.cambios.length) return "";
    const abierto = activo && !t.decidio;
    // Con un sí, quedan a la vista los que se pidieron; los que no se marcaron no se hicieron.
    const vistos = t.decidio === "si" ? t.cambios.map((x, j) => [x, j]).filter(([, j]) => t.aceptados[j]) : t.cambios.map((x, j) => [x, j]);
    const lista = vistos.map(([x, j]) => {
      const donde = x.todo ? T("Rehace el diseño entero") : Tp("Toca: {piezas}", { piezas: x.piezas.join(", ") })
        + (x.material ? " · " + Tp("Pasan a {material}", { material: materialEnFrase(x.material.tipo, x.material.grueso) }) : "");
      const listo = cambioListo(x, r);
      return `<li><label class="charla-cambio">${abierto ? `<input type="checkbox" data-cambio="${j}"${t.marcados[j] ? " checked" : ""}${listo ? "" : " disabled"}>` : ""}
        <span data-sin-traducir>${esc(x.dice)}</span></label> <span class="suave" data-sin-traducir>${esc(donde)}</span>
        <p class="charla-porque" data-sin-traducir>${esc(Tp("Por qué: {porque}", { porque: x.porque }))}</p>${materialHtml(x, j, r, abierto)}</li>`;
    }).join("");
    const elegidos = t.cambios.filter((_, j) => t.marcados[j]);
    const titulo = t.decidio === "si" ? "Le pediste que hiciera estos cambios:" : t.decidio === "no" ? "No quisiste hacer estos cambios:"
      : abierto ? "¿Quieres hacer estos cambios?" : "Propuso estos cambios:";
    const resultado = t.decidio !== "si" ? "" : t.resultado === "hecho"
      ? `<p class="suave">Están a la vista, como propuesta. Si no te gustan, deshazlos arriba del 3D.</p>`
      : t.resultado === "fallo" ? `<p class="aviso-malo">Tu IA no pudo hacerlos. El diseño sigue como estaba.</p>` : "";
    const botones = !abierto ? "" : `<p class="suave">${elegidos.some((x) => x.todo) ? "Uno de estos cambios rehace el diseño entero."
        : "Tu IA toca solo las piezas que nombra cada cambio. Lo demás queda igual."}</p>
      <div class="pz-pie"><button type="button" class="pz-boton pz-principal" id="charla-si"${elegidos.length ? "" : " disabled"}>Sí, hazlos</button>
        <button type="button" class="pz-boton" id="charla-no">No</button></div>`;
    return `<div class="charla-cambios${abierto ? " abierto" : ""}"><p class="charla-pregunta">${titulo}</p>
      <ul>${lista}</ul>${resultado}${botones}</div>`;
  }
  /**
   * Lo que dice Talla de un cambio de material: si hay una fresa para cortarlo y si está en el taller. Si no está, la persona
   * dice si lo compra o no lo tiene, sin otro pedido a la IA: la respuesta va con la próxima pregunta.
   */
  function materialHtml(x, j, r, abierto) {
    const q = materialDelCambio(x, r);
    if (!q) return "";
    if (!q.fresa) return `<p class="aviso-malo">Talla no tiene una fresa para cortar ese material de ese grueso con esta unión. Este cambio no se puede hacer.</p>`;
    if (!q.sabe) return "";
    if (q.hay) return `<p class="suave">Lo tienes en el taller.</p>`;
    if (x.tengo === "compra") return `<p class="suave">Lo vas a comprar: Talla no revisa que este cambio salga de lo que tienes.</p>`;
    if (x.tengo === "no") return `<p class="suave">No lo tienes: tu IA lo sabrá cuando le escribas de nuevo.</p>`;
    return `<p class="aviso-ojo">No lo tienes en el taller.</p>${abierto ? `<div class="pz-pie charla-material">
      <button type="button" class="pz-boton" data-compra="${j}">Lo voy a comprar</button>
      <button type="button" class="pz-boton" data-no-tengo="${j}">No lo tengo</button></div>` : ""}`;
  }
  /** «Lo voy a comprar» marca el cambio; «No lo tengo» lo desmarca. Las dos quedan en lo conversado. */
  function tengoMaterial(j, compra) {
    const c = charlaDe(mirando()), t = c && c.turnos[c.turnos.length - 1];
    if (!t || t.quien !== "ia" || t.decidio || !t.cambios[j] || !t.cambios[j].material || E.charlando || E.pensando) return;
    t.cambios[j].tengo = compra ? "compra" : "no";
    t.marcados[j] = compra;
    pintar();
    // Sin ese material, lo que sigue es preguntarle a tu IA por otro camino.
    const el = !compra && document.getElementById("charla-texto");
    if (el) el.focus();
  }
  /** Manda la pregunta escrita, sobre las piezas elegidas o el diseño entero. El diseño no cambia con una pregunta. */
  function preguntar() {
    const r = mirando(), c = charlaDe(r);
    if (!c || E.charlando || E.pensando) return;
    const texto = c.escrito.trim();
    const campo = () => { const el = document.getElementById("charla-texto"); if (el) el.focus(); };
    if (texto.length < 2) { toast("Escribe primero tu pregunta.", { error: true }); return campo(); }
    const receta = paraIA(r);
    if (receta.length > CHARLA.receta) return toast("Este diseño es demasiado grande para conversar sobre él.", { error: true });
    if (ES_VISTA) ultimaCharla = null;
    const antes = charlaParaPedir(c.turnos);
    const elegidas = piezasCharla(r);
    c.turnos.push({ quien: "persona", texto, piezas: elegidas.map((p) => p.id) });
    c.escrito = "";
    c.fallo = "";
    E.charlando = { de: r.id, que: "pregunta", desde: Date.now() };
    clearInterval(relojCharla);
    relojCharla = setInterval(marcarCharla, 1000);
    // Lo que le falta al diseño va con la pregunta: la IA puede explicarlo, pero no lo arregla sin un sí. Y lo que hay en el
    // taller, para que sepa si un material que propone está a mano.
    const tengo = JSON.stringify(E.tengo || []);
    host.enviar("recetaConversar", { receta, texto, charla: antes, motivos: motivosDe(pendientes(r).crudos),
      ...(elegidas.length ? { piezas: JSON.stringify(elegidas.map((p) => (p.copia !== "" ? { pieza: p.id, copia: p.copia } : { pieza: p.id }))) } : {}),
      ...((E.tengo || []).length && tengo.length <= CHARLA.tengo ? { tengo } : {}) });
    pintar();
    aLaVista(".charla-turno:last-child");
  }
  function marcarCharla() {
    const el = document.getElementById("charla-lleva");
    if (!E.charlando) return clearInterval(relojCharla);
    if (el) el.textContent = reloj(Math.max(0, Math.round((Date.now() - E.charlando.desde) / 1000)));
  }
  /** Sí o no a los cambios de la última respuesta. Con un sí, la IA los hace tocando solo las piezas que nombran. */
  function decidir(si) {
    const r = mirando(), c = charlaDe(r);
    if (!c || E.charlando || E.pensando) return;
    const t = c.turnos[c.turnos.length - 1];
    if (!t || t.quien !== "ia" || !t.cambios.length || t.decidio) return;
    if (!si) {
      t.decidio = "no";
      pintar();
      const el = document.getElementById("charla-texto");
      return el && el.focus();
    }
    const elegidos = t.cambios.filter((x, j) => t.marcados[j] && cambioListo(x, r));
    if (!elegidos.length) return;
    t.decidio = "si";
    t.aceptados = t.cambios.map((x, j) => t.marcados[j] && cambioListo(x, r));
    // Otro material, otro grueso u otra unión, si un cambio del diseño entero los trae: con eso se elige la fresa y se pide.
    const conMaterial = elegidos.find((x) => x.todo && x.material), conUnion = elegidos.find((x) => x.todo && x.union);
    const deUnas = conMaterial ? [] : elegidos.filter((x) => !x.todo && x.material);
    const mat = conMaterial ? conMaterial.material : { tipo: r.material.tipo, grueso: r.material.grueso };
    const union = conUnion ? conUnion.union : r.union;
    // Otro material para todo el diseño lo deja de un solo material. Otro para unas piezas suma uno: va con su fresa, como
    // los que ya tiene el proyecto, y la fresa de cada uno entra en los encajes con los demás.
    const otros = [];
    for (const o of conMaterial ? [] : [...otrosDeReceta(r), ...deUnas.map((x) => ({ material: x.material.tipo, grueso: x.material.grueso, para: "" }))]) {
      if ((o.material !== mat.tipo || o.grueso !== mat.grueso) && !otros.some((y) => y.material === o.material && y.grueso === o.grueso)) otros.push(o);
    }
    const { fresa, texto: mats } = materialesParaPedir({ material: mat.tipo, grueso: mat.grueso }, otros.slice(0, MATERIALES_MAX), union);
    // Un diseño hecho con lo que hay en el taller sigue siendo con lo que hay: va la misma lista y se revisa de nuevo. Con otro
    // material, también las tablas de ese material; si la persona lo va a comprar, ya no se revisa contra lo que tiene.
    const conTengo = E.propuesta === r ? E.conTengo : null, nuevos = conMaterial ? [conMaterial] : deUnas;
    E.pidioCon = !conTengo || !nuevos.length ? conTengo : nuevos.some((x) => x.tengo === "compra") ? null
      : [...(conMaterial ? [] : conTengo.filter((y) => y.que === "tabla")),
        ...(E.tengo || []).filter((y) => y.que === "tabla" && nuevos.some((x) => y.material === x.material.tipo && y.grueso === x.material.grueso)),
        ...conTengo.filter((y) => y.que === "extra")];
    E.pensando = true;
    E.cambia = true;
    E.corrige = 0;
    E.desde = Date.now();
    E.problemas = []; E.fallo = ""; E.negado = "";
    clearInterval(relojIA);
    relojIA = setInterval(marcarEspera, 1000);
    // Lo que se manda se recuerda: si lo que vuelve no pasa una revisión, vuelve una vez a la IA con el mismo pedido.
    const enviado = { receta: paraIA(r), charla: charlaParaPedir(c.turnos),
      cambios: JSON.stringify(elegidos.map((x) => (x.todo ? { dice: x.dice, porque: x.porque, todo: true,
        ...(x.material ? { material: x.material } : {}), ...(x.union ? { union: x.union } : {}) }
        : { dice: x.dice, porque: x.porque, piezas: x.piezas, ...(x.material ? { material: x.material } : {}) }))),
      tipo: r.categoria || "", estilo: typeof r.estilo === "string" ? r.estilo : "", material: mat.tipo,
      union: union || "", grueso: String(mat.grueso),
      ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}), ...(mats ? { materiales: mats } : {}),
      ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
      superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen), aprendido: TallaLecciones.escribir(E.aprendido) };
    E.charlando = { de: r.id, que: "cambios", base: r, turno: t, desde: Date.now(), enviado, respaldo: null };
    host.enviar("recetaCambiar", enviado);
    pintar();
    aLaVista(".pensando");
  }
  function borrarCharla() {
    const r = mirando(), c = charlaDe(r);
    if (!c || E.charlando || E.pensando) return;
    charlas.delete(r.id);
    if (visor) visor.fijar(null);
    pintar();
  }
  function problemasIA() {
    // Un pedido que no llegó a ser diseño (no hay IA instalada, se cortó, respondió otra cosa): queda escrito, no solo en un
    // aviso que se va a los segundos. Quien miró para otro lado tiene que encontrar qué pasó.
    if (!E.problemas.length && E.negado) {
      return `<div class="problemas" role="alert"><p>Tu IA no diseñó esa pieza, y dijo por qué:</p>
        <ul><li data-sin-traducir>${esc(E.negado)}</li></ul>
        <p class="suave" data-sin-traducir>${esc(T("Talla no hace esto:") + " " + T(REGLA_REPUESTO))}</p>
        <p class="suave">No se guardó ni se cambió nada.</p></div>`;
    }
    if (!E.problemas.length && E.fallo) {
      return `<div class="problemas" role="alert"><p>No salió ningún diseño:</p>
        <ul><li data-sin-traducir>${esc(T(E.fallo))}</li></ul>
        <p class="suave">No se guardó ni se cambió nada. Puedes pedirlo de nuevo.</p></div>`;
    }
    if (!E.problemas.length) return "";
    return `<div class="problemas" role="alert">
      <p>Tu IA mandó un diseño y Talla no lo aceptó:</p>
      <ul>${E.problemas.slice(0, 6).map((x) => `<li data-sin-traducir>${esc(
        typeof x === "string" ? T(x) : fraseJunta(x))}</li>`).join("")}</ul>
      <p class="suave">Vuelve a pedírselo, con más detalle.</p></div>`;
  }
  /**
   * Las frases del motor que dicen lo mismo de varias operaciones, en una sola línea con su cuenta. Doce veces «esta caja lleva
   * alivio» no informa doce veces: informa una y tapa lo que sí hay que leer.
   * Se juntan por la frase y por sus valores sin el número de operación, que es lo único que las distingue.
   */
  function agrupar(ps) {
    const juntas = new Map();
    for (const p of ps) {
      const { n, ...resto } = p.valores || {};
      const clave = p.frase + "\u0000" + JSON.stringify(resto);
      const ya = juntas.get(clave);
      if (ya) ya.cuantas++;
      else juntas.set(clave, { ...p, valores: { ...p.valores, n: p.valores && p.valores.n }, cuantas: 1 });
    }
    return [...juntas.values()];
  }
  /** Una frase agrupada, con «(×4)» detrás cuando se repite. */
  const fraseJunta = (p) => fraseMotor(p) + (p.cuantas > 1 ? Tp(" (en {n} operaciones)", { n: p.cuantas }) : "");

  /** La misma frase en castellano y con los ids tal cual, sea cual sea el idioma de la pantalla: así se le devuelve a la IA. */
  const fraseParaIA = (p) => String(p.frase).replace(/\{(\w+)\}/g, (_, k) => (p.valores && k in p.valores ? String(p.valores[k]) : ""));

  /** Una frase del motor ({frase, valores}) ya traducida, con los ids de la receta pasados a palabras. */
  function fraseMotor(p) {
    const v = { ...p.valores };
    if (v.material) v.material = T(MATERIAL[v.material] || v.material);
    if (FORMA[v.forma]) v.forma = T(FORMA[v.forma]);
    if (MATERIAL_EXTRA[v.materialExtra]) v.materialExtra = baja(T(MATERIAL_EXTRA[v.materialExtra]));
    if (COMPONENTE[v.componente]) v.componente = T(COMPONENTE[v.componente]);
    return Tp(p.frase, v);
  }

  /**
   * Lo que dice la viñeta del plano de una pieza, en el idioma de la pantalla: su nombre, sus huecos, su material, cuántas
   * van y su escala. `m` son sus medidas (TallaPlano.medidas). Lo usan la pestaña «Planos» y el PDF del proyecto.
   */
  function planoTextos(r, p, m) {
    // «6 huecos de 15 × 60 mm», una frase por forma distinta de hueco: en el dibujo no caben sin taparse.
    const huecos = m.formas.map((f) => {
      const medida = Tp("de {a} × {b} mm", { a: TallaPlano.medida(f.ancho), b: TallaPlano.medida(f.alto) });
      return `${cuenta(f.cuantos, "1 hueco", "{n} huecos")} ${medida}`;
    }).join("  ·  ");
    const mat = TallaGeo.materialDe(r, p);
    return {
      pieza: p.id,
      huecos,
      material: `${T(MATERIAL[mat.tipo] || mat.tipo)} ${Tp("de {n} mm", { n: mat.grueso })}`,
      cantidad: cuenta(p.cantidad, "1 pieza", "{n} piezas"),
      escala: Tp("Escala 1:{n}", { n: TallaPlano.medida(1 / TallaPlano.escala(m)) }),
      real: T("Tamaño real"),
    };
  }
  /** Los planos cotados, uno por forma distinta. Se imprimen tal cual: la hoja es A4 apaisada y la escala va en el plano. */
  function planos() {
    const r = mirando();
    const hojas = r.piezas.map((p) => {
      const m = TallaPlano.medidas(r, p);
      const svg = TallaPlano.svg(r, p, planoTextos(r, p, m));
      return `<figure class="hoja"><figcaption data-sin-traducir>${esc(p.id)} · ${
        esc(TallaPlano.medida(m.ancho) + " × " + TallaPlano.medida(m.alto))} mm</figcaption>${svg}</figure>`;
    }).join("");
    return `<div class="pz-pie no-impreso"><button type="button" class="pz-boton" id="imprimir">Imprime los planos</button></div>
      <div class="planos">${hojas}</div>
      <p class="aviso-corte no-impreso">Las medidas del plano salen de la misma receta que dibuja el 3D. Mídelas en la pieza
      antes de cortar la segunda.</p>`;
  }

  /** Qué comprar, con qué fresa y cuánto demora. Todo esto es un cálculo, no una medición: se dice en pantalla. */
  function listaCompra() {
    const l = TallaLista.de(mirando());
    if (!l.planchas) return `<p class="suave">${esc(l.problemas.map(fraseMotor).join(" · "))}</p>`;
    const compra = l.compra.filter((c) => c.cuanto > 0).map((c) =>
      `<li data-sin-traducir><strong>${esc(c.cuanto + " ×")}</strong> ${esc(fraseMotor(c.que))}</li>`).join("");
    const fresas = l.fresas.map((f) => `<li>${fresaFicha(f)}</li>`).join("");
    const cortar = [...TallaFresas.revisar(mirando()), ...TallaAdornos.revisar(mirando()).filter((p) => p.gravedad === "aviso")];
    const noCorta = cortar.filter((p) => p.gravedad === "bloquea");
    const sobreCorte = cortar.filter((p) => p.gravedad !== "bloquea");
    const avisos = [...l.problemas.map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseMotor(p))}</p>`),
      ...agrupar(noCorta).map((p) => `<p class="aviso-malo" data-sin-traducir>${esc(fraseJunta(p))}</p>`)].join("");
    return `${avisos}${saleDeLoQueTienes()}
      <h3>Qué comprar</h3><ul class="compra lineas">${compra}</ul>
      <h3>Qué fresa y para qué</h3>
      <p class="suave leyenda-fresa">Cada fresa va dibujada de lado, puesta en el husillo y con la punta hacia abajo. El círculo es la punta vista de frente.</p>
      <ul class="compra fresas">${fresas}</ul>
      <h3>Cuánto demora</h3>
      <dl class="datos">
        <div class="dato"><dt>Cortando</dt><dd data-sin-traducir>${esc(Tp("{n} min", { n: l.tiempo.minutos }))}</dd></div>
        <div class="dato"><dt>Recorrido</dt><dd data-sin-traducir>${esc(Tp("{n} m", { n: Math.round(l.corte.largo / 100) / 10 }))}</dd></div>
        <div class="dato"><dt>Piezas</dt><dd data-sin-traducir>${esc(cuenta(l.corte.piezas, "1 pieza", "{n} piezas"))}</dd></div>
      </dl>
      ${sobreCorte.length ? `<h3>Al cortar</h3><ul class="compra lineas">${agrupar(sobreCorte).map((p) =>
        `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>` : ""}
      <p class="aviso-corte" data-sin-traducir>${esc(Tp(
        "Las fresas, las vueltas y el avance los elige Talla para este material y para una {maquina}: tuerca de hasta {d} mm y hasta {a} mm/min. Son valores de partida conservadores, no medidos en tu máquina: el primer corte va en un retazo.",
        { maquina: TallaFresas.MAQUINA.nombre, d: TallaFresas.MAQUINA.diametroMax, a: TallaFresas.MAQUINA.avanceMax }))}</p>
      <p class="aviso-corte" data-sin-traducir>${esc(TallaFresas.MAQUINA.areaMedida
        ? Tp("Superficie de corte: {x} × {y} mm, medida por ti. Una plancha más grande se troza en paños de ese tamaño antes de cortar.",
          { x: TallaFresas.MAQUINA.area[0], y: TallaFresas.MAQUINA.area[1] })
        : Tp("Superficie de corte: {x} × {y} mm, la nominal de una 6090 y sin medir. Mídela en Ajustes: una plancha más grande se troza en paños de ese tamaño antes de cortar.",
          { x: TallaFresas.MAQUINA.area[0], y: TallaFresas.MAQUINA.area[1] }))}</p>
      <p class="aviso-corte">El tiempo es un cálculo, no una medición en tu máquina. Las planchas se cuentan por área con un
      35% de pérdida, porque todavía no acomodamos las piezas en la plancha.</p>`;
  }

  /**
   * ¿Sale de lo que tienes? El proyecto contra el inventario del taller (ui/motor/alcanza.js), con el dibujo de cómo quedan
   * las piezas en cada tabla. Es un acomodo por cajas, conservador: si aquí cabe, cabe.
   */
  function saleDeLoQueTienes() {
    const r = mirando();
    if (!E.tengo.length || !r) return "";
    const t = TallaAlcanza.leer(E.tengo);
    // Las tablas de cualquiera de sus materiales: con varios, cada pieza contra las de su material.
    const suyas = (m) => t.tablas.filter((x) => x.material === m.tipo && Math.abs(x.grueso - m.grueso) < 0.06);
    const tablas = TallaGeo.materiales(r).flatMap(suyas);
    // Un proyecto que no se diseñó con el inventario y que es de otro material no tiene nada que ver con lo anotado:
    // decir «no sale de tus tablas» en rojo sería una alarma falsa.
    if (!E.conTengo && !tablas.length && !(r.extras || []).length) return "";
    const ps = TallaAlcanza.revisar(r, t);
    if (!ps.length) return "";
    // El dibujo de cómo quedan las piezas, un acomodo por material. Va solo si todo cabe.
    const partes = tablas.length ? TallaGeo.porMaterial(r).map((x) => ({ r: x.receta, t: suyas(x) })) : [];
    const acomodos = partes.every((x) => x.t.length) ? partes.map((x) => ({ r: x.r, a: TallaAlcanza.acomodo(x.r, x.t) })) : [];
    return `<h3>¿Sale de lo que tienes?</h3>
      ${ps.map((p) => `<p class="${p.gravedad === "bloquea" ? "aviso-malo" : "aviso-bueno"}" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("")}
      ${acomodos.length && acomodos.every((x) => !x.a.sobran.length) ? acomodos.map((x) => acomodoSVG(x.r, x.a)).join("") : ""}`;
  }
  /** Cada tabla con sus piezas puestas, acostada (lo largo a lo ancho de la pantalla) y vista desde arriba. */
  function acomodoSVG(r, a) {
    const n1 = (x) => Math.round(x * 10) / 10;
    // Todos los paños a la misma escala: el ancho de cada dibujo es su parte del más largo. Va como atributo del SVG, que
    // no es un estilo en línea.
    const mayor = Math.max(1, ...a.hojas.filter((h) => h.puestas.length).map((h) => Math.max(h.largo, h.ancho)));
    return `<div class="acomodo">${a.hojas.filter((h) => h.puestas.length).map((h) => {
      const echada = h.largo > h.ancho;
      const W = echada ? h.largo : h.ancho, H = echada ? h.ancho : h.largo;
      const pt = ([x, y]) => (echada ? [y, x] : [x, H - y]);
      const letra = n1(Math.max(W, H) / 34);
      const piezas = h.puestas.map((q) => {
        const pts = TallaAlcanza.puesta(r, q).map(pt);
        if (pts.length < 3) return "";
        const c = pt([q.x + q.ancho / 2, q.y + q.alto / 2]);
        return `<path class="puesta" d="M${pts.map((v) => n1(v[0]) + " " + n1(v[1])).join("L")}Z"/>`
          + `<text x="${n1(c[0])}" y="${n1(c[1] + letra / 3)}" font-size="${letra}" text-anchor="middle">${esc(q.pieza)}</text>`;
      }).join("");
      return `<figure><svg class="tabla-svg" width="${n1((100 * W) / mayor)}%" viewBox="0 0 ${n1(W)} ${n1(H)}" role="img" aria-label="${esc(T("Las piezas acomodadas en tu tabla"))}"
        data-sin-traducir><rect class="tabla" width="${n1(W)}" height="${n1(H)}"/>${piezas}</svg>
        <figcaption data-sin-traducir>${esc(h.panos > 1
          ? Tp("Paño {k} de {n}: {a} × {b} mm, de tu tabla de {c} × {d} mm", { k: h.pano, n: h.panos, a: mm(h.ancho), b: mm(h.largo), c: mm(h.tabla[0]), d: mm(h.tabla[1]) })
          : Tp("Tabla de {a} × {b} mm", { a: mm(h.ancho), b: mm(h.largo) }))}</figcaption></figure>`;
    }).join("")}</div>`;
  }

  // ── La capa creativa: adornos calados o grabados en una pieza (ui/motor/adornos.js) ──────────────────────────────────────
  // Se arma con cuatro elecciones, cada una con su dibujo, y el resultado se ve al tiro en el dibujo de la pieza y en el 3D.
  // Nada se pone hasta apretar «Ponlo», y lo puesto es una propuesta como las de la IA: no toca el disco hasta «Guárdalo».
  const MOTIVO = { flor: "Flor", estrella: "Estrella", sol: "Sol", circulo: "Círculo", corazon: "Corazón", hoja: "Hoja",
    gota: "Gota", luna: "Luna", rombo: "Rombo", hexagono: "Hexágono" };
  const ARREGLO = { uno: "Uno", fila: "Fila", rejilla: "Rejilla", corona: "Corona", esquinas: "Esquinas" };
  const PUNTAS = { flor: "Pétalos", estrella: "Puntas", sol: "Rayos" };
  //: Cuántos se pueden pedir en cada arreglo. «Uno» y «esquinas» no preguntan.
  const CUANTOS = { fila: [2, 12], rejilla: [2, 8], corona: [3, 12] };
  //: Las propuestas que salieron de la capa creativa y no de la IA: la barra de arriba lo dice distinto, y si el proyecto es
  //: de la persona se guardan sobre él en vez de crear otro.
  const deCapa = new WeakSet();
  //: Las propuestas que son la corrección de un proyecto guardado de la persona: también se guardan sobre él, y lo que
  //: había pasa a la papelera. Sin esto, cada corrección dejaba un proyecto más con el mismo nombre.
  const corregidas = new WeakSet();
  let creaCache = { clave: "", base: null, valor: null };
  //: La receta de prueba que el visor tiene puesta mientras se arma un adorno (null si muestra lo de siempre).
  let tentativaEnVisor = null;

  function creaEstado(r) {
    if (!E.crea || !r.piezas.some((p) => p.id === E.crea.pieza)) {
      // Parte en la pieza con más lugar libre: ahí es donde un adorno luce.
      const conLugar = r.piezas.map((p) => ({ p, z: TallaAdornos.zona(p) })).filter((x) => x.z)
        .sort((a, b) => b.z.ancho * b.z.alto - a.z.ancho * a.z.alto);
      E.crea = { pieza: (conLugar[0] ? conLugar[0].p : r.piezas[0]).id, motivo: "flor", modo: "calado", arreglo: "uno",
        cuantos: 3, filas: 2, tamano: 0, n: 6, giro: 0, corre: [0, 0], espera: false };
    }
    return E.crea;
  }
  function creaRango(campo, c) {
    if (campo === "filas") return [2, 6];
    if (campo === "n") return ((TallaAdornos.MOTIVOS[c.motivo] || {}).n || [0, 0]).slice(0, 2);
    return CUANTOS[c.arreglo] || [1, 1];
  }
  /**
   * El adorno que se está armando, ya puesto de prueba: {p, fresa, min, max, cabe, ya, nuevos, receta, problemas}.
   * `receta` es la que se mira más los adornos nuevos. Se calcula una vez por cambio: lo usan el panel y el visor.
   */
  function creaTentativa(r) {
    const Ad = TallaAdornos, c = creaEstado(r);
    const p = r.piezas.find((x) => x.id === c.pieza);
    const fresa = Ad.fresaDe(p) || 6;
    const min = c.modo === "calado" ? Ad.minimo(c.motivo, c.n, fresa) : Ad.TAMANO[0];
    const max = Ad.maximo(p, c);
    const cabe = max >= min;
    // Sin tamaño elegido parte en algo que se ve bien: seis décimos de lo más grande que entra.
    if (cabe) c.tamano = Math.max(min, Math.min(max, c.tamano || Math.round(max * 0.6)));
    const clave = JSON.stringify(c);
    if (creaCache.base === r && creaCache.clave === clave) return creaCache.valor;
    const ya = p.adornos || [];
    const nuevos = cabe && !c.espera ? Ad.repartir(p, c) : [];
    const receta = nuevos.length ? Ad.poner(r, c.pieza, [...ya, ...nuevos]) : r;
    const problemas = nuevos.length
      ? [...Ad.revisar(receta, c.pieza), ...TallaResiste.revisar(receta).filter((x) => x.gravedad === "bloquea")] : [];
    const valor = { p, fresa, min, max, cabe, ya, nuevos, receta, problemas };
    creaCache = { clave, base: r, valor };
    return valor;
  }

  const trazo = (pts, dec) => {
    const k = Math.pow(10, dec === undefined ? 2 : dec);
    return pts.map((q, i) => (i ? "L" : "M") + Math.round(q[0] * k) / k + " " + Math.round(q[1] * k) / k).join("") + "Z";
  };
  const iconoMotivo = (m, n) => {
    const f = TallaAdornos.forma(m, n);
    return f ? `<svg class="crea-icono" viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true"><path transform="scale(1 -1)" d="${trazo(f, 3)}"/></svg>` : "";
  };
  const TABLA = { contorno: [["M", 0, 0], ["L", 120, 0], ["L", 120, 76], ["L", 0, 76], ["Z"]] };
  const iconoArreglo = (a) => {
    const puestos = TallaAdornos.repartir(TABLA, { motivo: "circulo", modo: "grabado", arreglo: a, cuantos: a === "corona" ? 6 : 3, filas: 2, tamano: a === "uno" ? 30 : 14 });
    return `<svg class="crea-icono arreglo" viewBox="0 0 120 76" aria-hidden="true"><rect x="1" y="1" width="118" height="74" rx="3"/>${
      puestos.map((q) => `<circle cx="${q.x}" cy="${76 - q.y}" r="${q.tamano / 2}"/>`).join("")}</svg>`;
  };
  /** El dibujo de la pieza con lo que ya lleva (apagado) y lo que se está por poner (encendido). En milímetros reales. */
  function creaDibujo(t) {
    const G = TallaGeo, Ad = TallaAdornos;
    const borde = G.leerContorno(t.p.contorno), k = G.caja(borde), m = Math.max(k.ancho, k.alto) * 0.03;
    const z = Ad.zona(t.p);
    const forma = (a, clase) => { const f = Ad.puntos(a); return f.length ? `<path class="${clase} ${a.modo === "grabado" ? "grabado" : "calado"}" d="${trazo(f)}"/>` : ""; };
    return `<svg class="crea-dibujo" id="crea-dibujo" viewBox="${k.x - m} ${-(k.y + k.alto) - m} ${k.ancho + 2 * m} ${k.alto + 2 * m}" role="img" aria-label="${esc(T("La pieza con sus adornos"))}">
      <g transform="scale(1 -1)"><path class="cd-pieza" d="${trazo(borde)}"/>
      ${(t.p.huecos || []).map((h) => `<path class="cd-hueco" d="${trazo(G.leerContorno(h))}"/>`).join("")}
      ${z ? `<rect class="cd-zona" x="${z.x}" y="${z.y}" width="${z.ancho}" height="${z.alto}"/>` : ""}
      ${t.ya.map((a) => forma(a, "cd-ya")).join("")}${t.nuevos.map((a) => forma(a, t.problemas.length ? "cd-nuevo malo" : "cd-nuevo")).join("")}</g></svg>`;
  }
  /** Lo que cambia al mover una perilla: el dibujo, lo que no deja ponerlo y los botones. Se repinta solo, sin tocar las perillas. */
  function creaResultado(r) {
    const c = creaEstado(r), t = creaTentativa(r);
    let dice = "";
    if (!t.max) dice = `<p class="aviso-malo">Esta pieza no tiene lugar libre para un adorno. Prueba con otra.</p>`;
    else if (!t.cabe) {
      dice = `<p class="aviso-malo" data-sin-traducir>${esc(Tp("Aquí no cabe: calado con la fresa de {d} mm, este motivo pide {min} mm o más, y así repartido entran {max}. Prueba con menos, con otro motivo, o grabado.", { d: t.fresa, min: t.min, max: t.max }))}</p>`;
    } else if (t.problemas.length) {
      dice = `<div class="problemas" role="alert"><p>Así no se puede poner:</p><ul>${
        agrupar(t.problemas).slice(0, 4).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>`;
    } else if (c.espera) {
      dice = `<p class="crea-hecho">Puesto. Cambia algo de arriba para sumarle otro adorno a esta pieza.</p>`;
    } else {
      const uno = t.nuevos.length === 1, cala = c.modo === "calado";
      dice = `<p class="crea-bien" data-sin-traducir>${esc(Tp(
        uno ? (cala ? "1 calado de {t} mm. Pasó la revisión." : "1 grabado de {t} mm. Pasó la revisión.")
          : (cala ? "{n} calados de {t} mm. Pasaron la revisión." : "{n} grabados de {t} mm. Pasaron la revisión."),
        { n: t.nuevos.length, t: c.tamano }))}</p>`;
    }
    return `${creaDibujo(t)}${dice}
      <div class="pz-pie crea-botones">
        <button type="button" class="pz-boton pz-principal" id="crea-poner"${t.nuevos.length && !t.problemas.length ? "" : " disabled"}>Ponlo en la pieza</button>
        ${t.ya.length ? `<button type="button" class="pz-boton" id="crea-quitar">Quítale los adornos</button>` : ""}
      </div>`;
  }
  function creativa() {
    const r = mirando();
    if (!r) return "";
    const Ad = TallaAdornos, c = creaEstado(r), t = creaTentativa(r);
    const piezas = r.piezas.map((p) => {
      const pts = TallaGeo.leerContorno(p.contorno), k = TallaGeo.caja(pts), lleva = (p.adornos || []).length;
      return `<button type="button" class="crea-pieza" data-crea-pieza="${esc(p.id)}" aria-pressed="${p.id === c.pieza}">
        <svg viewBox="${k.x - 2} ${-(k.y + k.alto) - 2} ${k.ancho + 4} ${k.alto + 4}" aria-hidden="true"><path transform="scale(1 -1)" d="${trazo(pts, 1)}"/></svg>
        <span data-sin-traducir>${esc(p.id)}</span>${lleva ? `<small data-sin-traducir>${esc(cuenta(lleva, "1 adorno", "{n} adornos"))}</small>` : ""}</button>`;
    }).join("");
    const motivos = Object.keys(MOTIVO).map((m) => `<button type="button" class="crea-motivo" data-crea-motivo="${m}" aria-pressed="${m === c.motivo}"
      title="${esc(MOTIVO[m])}" aria-label="${esc(MOTIVO[m])}">${iconoMotivo(m, m === c.motivo ? c.n : undefined)}</button>`).join("");
    const arreglos = Ad.ARREGLOS.map((a) => `<button type="button" class="crea-arreglo" data-crea-arreglo="${a}" aria-pressed="${a === c.arreglo}">
      ${iconoArreglo(a)}<span>${ARREGLO[a]}</span></button>`).join("");
    const cuenta1 = (campo, texto) => {
      const [min, max] = creaRango(campo, c), v = c[campo];
      return `<div class="crea-cuenta"><span>${texto}</span>
        <button type="button" class="pz-boton" data-crea-menos="${campo}" aria-label="Menos"${v <= min ? " disabled" : ""}>−</button>
        <output data-sin-traducir>${v}</output>
        <button type="button" class="pz-boton" data-crea-mas="${campo}" aria-label="Más"${v >= max ? " disabled" : ""}>+</button></div>`;
    };
    const perilla = (id, texto, min, max, paso, valor, dice) => `<label class="crea-perilla"><span>${texto}</span>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${valor}"${max <= min ? " disabled" : ""}>
      <output id="${id}-dice" data-sin-traducir>${esc(dice)}</output></label>`;
    return `<div class="ficha crea">
      <p class="rotulo">Capa creativa</p>
      <h2>Ponle un adorno</h2>
      <p class="suave">Una forma que se cala o se graba en una pieza. No cambia cómo se arma el proyecto, y Talla revisa que la pieza no quede débil y que la fresa pueda hacerla.</p>
      <h3>1 · En qué pieza</h3>
      <div class="crea-piezas" role="group" aria-label="En qué pieza">${piezas}</div>
      <h3>2 · Qué forma</h3>
      <div class="crea-motivos" role="group" aria-label="Qué forma">${motivos}</div>
      <p class="crea-elegido"><strong data-sin-traducir>${esc(T(MOTIVO[c.motivo]))}</strong></p>
      ${PUNTAS[c.motivo] ? cuenta1("n", PUNTAS[c.motivo]) : ""}
      <h3>3 · Cómo</h3>
      <div class="pz-seg" role="group" aria-label="Cómo">
        <button type="button" data-crea-modo="calado" aria-pressed="${c.modo === "calado"}">Calado</button>
        <button type="button" data-crea-modo="grabado" aria-pressed="${c.modo === "grabado"}">Grabado</button></div>
      <p class="suave crea-como" data-sin-traducir>${esc(c.modo === "calado"
        ? Tp("Atraviesa la pieza: se ve de los dos lados y deja pasar la luz. Lo corta la fresa de {d} mm, así que esta forma sale bien desde {min} mm.", { d: t.fresa, min: t.min })
        : T("Se dibuja en la cara de arriba con la punta en V, sin atravesar. Sirve para formas chicas y finas, y no le quita fuerza a la pieza."))}</p>
      <h3>4 · Cuántos y dónde</h3>
      <div class="crea-arreglos" role="group" aria-label="Cuántos y dónde">${arreglos}</div>
      ${CUANTOS[c.arreglo] ? cuenta1("cuantos", c.arreglo === "rejilla" ? "Por fila" : "Cuántos") : ""}
      ${c.arreglo === "rejilla" ? cuenta1("filas", "Filas") : ""}
      ${perilla("crea-tamano", "Tamaño", t.cabe ? t.min : 0, t.cabe ? t.max : 0, 1, c.tamano, Tp("{n} mm", { n: c.tamano }))}
      ${perilla("crea-giro", "Giro", 0, 345, 15, c.giro, `${c.giro}°`)}
      ${perilla("crea-corre-x", "A lo ancho", -100, 100, 5, Math.round(c.corre[0] * 100), "")}
      ${perilla("crea-corre-y", "A lo alto", -100, 100, 5, Math.round(c.corre[1] * 100), "")}
      <div class="crea-resultado" id="crea-resultado">${creaResultado(r)}</div>
      <p class="suave crea-pie">La zona punteada es donde un adorno no toca el borde ni ningún encaje. Lo que pongas queda como propuesta: no se guarda hasta que aprietes «Guárdalo».</p>
    </div>`;
  }
  /** El 3D con el adorno de prueba puesto: cambia al tiro, sin la animación de llegada. */
  function creaAlVisor() {
    const r = mirando(), v = r && abrirVisor();
    if (!v) return;
    const t = creaTentativa(r);
    if (tentativaEnVisor !== t.receta) {
      tentativaEnVisor = t.receta;
      E.alambre = false;
      v.poner(t.receta);
      v.compilar(1, 0);
      v.aparecer(1, 0);
      if (E.abierta) v.recorrido(1);
    }
    v.pedir();
  }
  /** Al salir de la capa creativa, el 3D vuelve a lo que se mira de verdad. */
  function creaFuera() {
    if (!tentativaEnVisor) return;
    const r = mirando(), era = tentativaEnVisor;
    tentativaEnVisor = null;
    if (r && era !== r && visor) { visor.poner(paraVisor(r)); visor.compilar(1, 0); visor.aparecer(1, 0); if (E.abierta) visor.recorrido(1); }
  }
  /** Un clic en la capa creativa. true si era de ella. */
  function creaClic(b) {
    const d = b.dataset, r = mirando();
    if (!r || E.vista !== "creativa") return false;
    const c = creaEstado(r);
    const listo = () => { c.espera = false; pintar(); return true; };
    if (d.creaPieza) { Object.assign(c, { pieza: d.creaPieza, tamano: 0, corre: [0, 0] }); return listo(); }
    if (d.creaMotivo && TallaAdornos.MOTIVOS[d.creaMotivo]) {
      const n = TallaAdornos.MOTIVOS[d.creaMotivo].n;
      Object.assign(c, { motivo: d.creaMotivo, n: n ? n[2] : 0 });
      return listo();
    }
    if (d.creaModo) { c.modo = d.creaModo === "grabado" ? "grabado" : "calado"; return listo(); }
    if (d.creaArreglo && TallaAdornos.ARREGLOS.includes(d.creaArreglo)) {
      const [min, max] = CUANTOS[d.creaArreglo] || [1, 1];
      Object.assign(c, { arreglo: d.creaArreglo, tamano: 0, corre: [0, 0], cuantos: Math.max(min, Math.min(max, c.cuantos)) });
      return listo();
    }
    const campo = d.creaMenos || d.creaMas;
    if (campo === "cuantos" || campo === "filas" || campo === "n") {
      const [min, max] = creaRango(campo, c);
      c[campo] = Math.max(min, Math.min(max, (Number(c[campo]) || min) + (d.creaMas ? 1 : -1)));
      if (campo !== "n") c.tamano = 0;
      return listo();
    }
    if (b.id === "crea-poner" || b.id === "crea-quitar") {
      const t = creaTentativa(r), pone = b.id === "crea-poner";
      if (pone && (!t.nuevos.length || t.problemas.length)) return true;
      const nueva = pone ? t.receta : TallaAdornos.poner(r, c.pieza, []);
      // Igual que un cambio de la IA: queda como propuesta, con su paso atrás, y no toca el disco hasta «Guárdalo».
      E.pila.push({ receta: E.receta, propuesta: E.propuesta, conTengo: E.conTengo });
      deCapa.add(nueva);
      E.propuesta = nueva;
      E.ejemplo = false;
      E.paso = 0;
      E.problemas = []; E.fallo = ""; E.negado = "";
      c.espera = true;
      toast(pone ? "Puesto. Míralo, y guárdalo si te gusta." : "Esa pieza quedó sin adornos.");
      pintar();
      return true;
    }
    return false;
  }

  // ── El corte: del diseño al código G, y la simulación ──
  //
  // El código lo escriben ui/motor/corte.js (por dónde pasa la fresa) y ui/motor/codigo.js (el texto para el control de
  // la máquina: Mach3, GRBL, Mach4 o LinuxCNC, el que la persona eligió en Ajustes). Aquí se
  // muestra, se mira cortar y se manda a guardar. Guardar es de la app: bin/codigo.py revisa el texto con un programa
  // aparte (bin/codigo_revisa.py) y solo si pasa lo escribe en la carpeta de la persona. La máquina no se toca.
  /**
   * Todo lo que hoy impide cortar un diseño, según los motores: que se arme, que aguante, que la fresa pueda, que los
   * adornos se puedan hacer, que salga de lo que hay en el taller (si se pidió así) y que pase a código. Que falte medir la
   * superficie de corte no es culpa del diseño: eso se pide al guardar el código.
   * {crudos: cada problema tal como lo dijo su motor, juntos: los mismos con los repetidos en una línea}.
   */
  function revisarDisenio(receta, tengo) {
    const grave = (ps) => ps.filter((p) => !p.gravedad || p.gravedad === "bloquea");
    // Las piezas largas de un arcade de pie o de un taca taca grande llegan enteras, y la app las parte después de los
    // encajes (ui/motor/empalmes.js). Mientras van enteras, de ellas habla solo ese motor: que una no quepa en la superficie
    // de corte no es un problema del diseño. Lo que depende del lugar (¿sale de lo que hay?, ¿pasa a código?) se mira con
    // las piezas ya partidas de prueba, que cuenta las cubrejuntas; si no hay cómo partirlas, se mira sin ellas.
    const largas = new Set(TallaEmpalmes.largas(receta));
    let prueba = null, cabe = receta;
    if (largas.size) {
      try { prueba = TallaEmpalmes.partir(receta); } catch { prueba = null; }
      cabe = prueba && !prueba.faltan.length ? prueba.receta
        : { ...receta, piezas: receta.piezas.filter((p) => !largas.has(p.id)), ensamble: (receta.ensamble || []).filter((e) => !e || !largas.has(e.pieza)) };
    }
    const noArma = grave(TallaArmable.revisar(receta));
    const noAguanta = grave(TallaResiste.revisar(receta));
    const cortaMal = TallaFresas.revisar(receta).filter((p) => p.gravedad === "bloquea"
      && !(largas.has(p.valores && p.valores.pieza) && p.frase.includes("No cabe ni girada")));
    // Un diseño que se pidió con un dibujo calcado tiene que llevarlo en alguna pieza.
    const pedido = calcoDe.get(receta);
    const noAdorna = [...grave(TallaAdornos.revisar(receta)), ...(pedido && pedido.exige ? TallaAdornos.sinCalco(receta) : [])];
    const noEmpalma = grave(TallaEmpalmes.revisar(receta, prueba));
    const noAlcanza = tengo ? TallaAlcanza.revisar(cabe, tengo).filter((p) => p.gravedad === "bloquea") : [];
    const susTablas = (tengo || []).filter((x) => x.que === "tabla");
    const pasaMal = TallaCorte.plan(cabe, susTablas.length ? { tablas: susTablas } : undefined).problemas
      .filter((p) => p.gravedad === "bloquea" && p.clave !== "superficie");
    const fuera = [...noArma, ...noAguanta, ...agrupar(cortaMal), ...noAdorna, ...noEmpalma, ...noAlcanza];
    return { crudos: [...noArma, ...noAguanta, ...cortaMal, ...noAdorna, ...noEmpalma, ...noAlcanza, ...pasaMal],
      juntos: [...fuera, ...agrupar(pasaMal)], fuera };
  }
  /**
   * Lo que Talla le hace sola a una receta que llega. Con `partir`, primero las piezas largas: parte en dos cada una, con su
   * cubrejunta, y pone los dos pasos de cada empalme (ui/motor/empalmes.js). Todas o ninguna: si a una le falta lugar, la
   * receta sigue con sus piezas enteras y `partida.faltan` dice por qué. `antes` es el diseño del que salió, si lo hay: un
   * empalme suyo que la IA dejó de nombrar, con sus tres piezas todavía ahí, se conserva. Después, lo que tiene una sola
   * respuesta (ui/motor/arregla.js). Vuelve {receta, arreglos, partida}.
   */
  function arreglarLlegada(receta, antes, partir, calco) {
    // Antes que nada, el dibujo calcado: lo pone la app en cada calco de la receta, nunca la IA (ui/motor/adornos.js). Es
    // `calco` (el del pedido), o el del diseño del que salió esta receta.
    const dibujo = calco || calcoDe.get(antes) || TallaAdornos.dibujoDe(antes);
    try { receta = TallaAdornos.ponerCalco(receta, dibujo); } catch { /* la receta sigue como llegó */ }
    let base = receta, partida = null, n = 0;
    if (partir) {
      // Un motor que se cae con una receta rara no detiene el diseño: la receta sigue como llegó.
      try {
        const con = TallaEmpalmes.conservar(antes, receta);
        partida = TallaEmpalmes.partir(con);
        base = TallaEmpalmes.pasos(partida.receta);
        n = partidasDe(partida.receta) - partidasDe(con);      // cuántas piezas partió ahora, contando las copias
      } catch { partida = null; base = receta; n = 0; }
    }
    const a = TallaArregla.arreglar(base, { tablas: (E.pidioCon || []).filter((x) => x.que === "tabla"), varias: E.config.fresas === "varias" });
    if (dibujo) calcoDe.set(a.receta, { contornos: dibujo.contornos, modo: dibujo.modo, exige: !!dibujo.exige });
    return { receta: a.receta, arreglos: n > 0 ? [{ clave: "empalme", n }, ...a.arreglos] : a.arreglos, partida, partidas: Math.max(0, n) };
  }
  /** Cuántas piezas del diseño van partidas en dos, contando las copias. */
  const partidasDe = (r) => TallaEmpalmes.de(r).reduce((a, x) => a + x.cantidad, 0);
  /** Lo que hay que saber de un diseño con piezas partidas en dos, o "" si no lleva ninguna. Ya traducido, sin escapar. */
  function avisoEmpalme(r) {
    const n = partidasDe(r);
    return n ? cuenta(n, "Lleva 1 pieza partida en dos, con una cubrejunta pegada y atornillada sobre la junta. Ese empalme está sin probar: nadie ha cortado uno ni lo ha cargado. Corta primero una junta de prueba y trata de doblarla con las manos.",
      "Lleva {n} piezas partidas en dos, cada una con una cubrejunta pegada y atornillada sobre la junta. Ese empalme está sin probar: nadie ha cortado uno ni lo ha cargado. Corta primero una junta de prueba y trata de doblarla con las manos.") : "";
  }
  const revisados = new WeakMap();
  /** Lo que le falta al diseño que se está mirando para poder cortarse. Una vez por receta y por máquina. */
  function pendientes(r) {
    if (!r) return { crudos: [], juntos: [], fuera: [] };
    const tengo = E.conTengo && E.propuesta === r ? E.conTengo : null;
    const clave = superficie() + "|" + TallaFresas.MAQUINA.margen + "|" + JSON.stringify(tengo || 0);
    let c = revisados.get(r);
    if (!c || c.clave !== clave) {
      try { c = { clave, ...revisarDisenio(r, tengo) }; } catch { c = { clave, crudos: [], juntos: [], fuera: [] }; }
      const sinEtapas = incompletas.get(r);
      if (sinEtapas) {
        // Un diseño por etapas que se mira antes de terminar: un boceto pasa todas las revisiones y no está listo.
        const p = { frase: "le faltan estas etapas del diseño: {etapas}", valores: { etapas: sinEtapas.map((x) => T(x)).join(", ") }, gravedad: "bloquea" };
        c.crudos.unshift(p);
        c.juntos.unshift(p);
      }
      revisados.set(r, c);
    }
    return c;
  }
  //: Lo que Talla arregló sola en cada diseño que llegó, para decirlo junto al diseño (ui/motor/arregla.js).
  const arreglados = new WeakMap();
  /** Una frase por cada cosa que Talla arregló sola, ya traducida. */
  function frasesDeArreglos(as) {
    return (as || []).map((a) => (
      a.clave === "empalme" ? cuenta(a.n, "Partió en dos 1 pieza que no cabe entera en la máquina, y le puso su cubrejunta.", "Partió en dos {n} piezas que no caben enteras en la máquina, y le puso a cada una su cubrejunta.")
      : a.clave === "fresa-fina" ? Tp("Va con una fresa de {d} mm y no con la de {era}: la de {era} no entra en los encajes de este diseño.", { d: decimal(a.d), era: decimal(a.era) })
      : a.clave === "fresa" ? cuenta(a.n, "Puso la fresa y la pasada de este material en 1 operación.", "Puso la fresa y la pasada de este material en {n} operaciones.")
      : a.clave === "varias" ? (a.n === 1
        ? Tp("Dejó 1 pieza con la fresa de {gruesa} mm, que corta más rápido; el resto va con la de {fina} mm.", { gruesa: decimal(a.gruesa), fina: decimal(a.fina) })
        : Tp("Dejó {n} piezas con la fresa de {gruesa} mm, que corta más rápido; el resto va con la de {fina} mm.", { n: a.n, gruesa: decimal(a.gruesa), fina: decimal(a.fina) }))
      : a.clave === "forma" ? cuenta(a.n, "Cambió la forma de la fresa de 1 ranura por la de este material.", "Cambió la forma de la fresa de {n} ranuras por la de este material.")
      : a.clave === "hondo" ? cuenta(a.n, "Dejó 1 corte bajando justo el grueso del material.", "Dejó {n} cortes bajando justo el grueso del material.")
      : a.clave === "alivio" ? cuenta(a.n, "Le puso alivio a 1 caja de esquinas vivas.", "Les puso alivio a {n} cajas de esquinas vivas.")
      : a.clave === "puentes" ? cuenta(a.n, "Le puso puentes a 1 pieza que venía sin ellos.", "Les puso puentes a {n} piezas que venían sin ellos.")
      : a.clave === "armado" ? cuenta(a.n, "Ordenó 1 paso del armado.", "Ordenó {n} pasos del armado.") : "")).filter(Boolean);
  }
  /**
   * Anota qué reglas fallaron en un diseño de la IA (ui/motor/lecciones.js): el id de la regla y cuántas veces, nada del
   * diseño ni de lo que la persona escribió. Queda en la config de este computador y va en el pedido siguiente.
   */
  function anotarLecciones(problemas, tipo) {
    const antes = TallaLecciones.escribir(E.aprendido);
    E.aprendido = TallaLecciones.sumar(E.aprendido, problemas);
    const ahora = TallaLecciones.escribir(E.aprendido);
    if (ahora === antes) return;
    // Lo mismo, por tipo de objeto: es lo que la persona puede compartir con la comunidad, si quiere.
    E.porTipo = TallaLecciones.sumarPorTipo(E.porTipo, tipo, problemas);
    E.config.aprendido = ahora;
    E.config.aprendido_tipos = TallaLecciones.escribirPorTipo(E.porTipo);
    host.enviar("config", { aprendido: ahora, aprendido_tipos: E.config.aprendido_tipos });
  }
  /** Baja lo que aprendió la comunidad. Solo si la persona se conectó en Ajustes: bajar no manda nada suyo. */
  function traerComunidad() {
    if (E.config.comunidad !== true) return;
    E.comunidad = { estado: "trayendo", datos: E.comunidad.datos };
    host.enviar("comunidadTraer");
  }
  /** Lo que falta compartir, como el texto que se manda: «tipo.regla:veces». "" si no hay nada nuevo. */
  function aporte() {
    return TallaLecciones.escribirPorTipo(TallaLecciones.porCompartir(E.porTipo, E.compartido));
  }
  /** Un diseño de la IA llega al taller como propuesta, pase o no las revisiones: se mira, y lo que le falta se dice. */
  function llegaDisenio(x, aviso, bien) {
    E.pila.push({ receta: E.receta, propuesta: E.propuesta, conTengo: E.conTengo });
    E.conTengo = E.pidioCon;
    E.nuevo = null;            // el diseño llegó: se vuelve al taller a mirarlo
    mirada.clave = "";
    clearTimeout(mirada.reloj);
    E.propuesta = x.receta;
    arreglados.set(x.receta, x.arreglos || []);
    E.ejemplo = !!x.ejemplo;      // la vista previa del navegador no tiene IA: responde un ejemplo y se dice
    E.paso = 0;
    E.problemas = []; E.fallo = ""; E.negado = "";
    E.pedido = "";
    pintar();
    mostrarReceta(x.receta, { bosquejo: true });
    if (E.sinGL) pintar();
    // Que llegó, se dice: la pantalla cambia sola de la mesa al taller y sin esto parece que el pedido se perdió.
    const faltan = pendientes(x.receta).juntos.length;
    toast(aviso || (E.ejemplo ? "Llegó un diseño de ejemplo. Aquí no hay IA."
      : faltan ? "Llegó tu diseño, pero todavía no se puede cortar. Mira qué le falta." : "Llegó tu diseño. Míralo antes de guardarlo."),
      bien ? {} : aviso || faltan ? { error: true } : {});
    aLaVista(".propuesta");
  }
  /**
   * La barra sobre el dibujo: la propuesta que espera un sí, o el borrador guardado al que le falta algo. Un diseño al que
   * le falta algo NO se esconde: se muestra con la lista de lo que falta, lo que Talla ya arregló sola y tres salidas
   * (que la IA lo corrija, guardarlo como borrador, quitarlo). El código G sigue bloqueado mientras falte algo.
   */
  function barraPropuesta() {
    const r = mirando();
    if (!r) return "";
    const falta = pendientes(r).juntos;
    const hechos = E.propuesta ? frasesDeArreglos(arreglados.get(E.propuesta)) : [];
    if (!E.propuesta && !falta.length) return "";
    const lista = falta.length ? `<div class="falta"><p data-sin-traducir>${esc(cuenta(falta.length, "Le falta 1 cosa para poder cortarse:", "Le faltan {n} cosas para poder cortarse:"))}</p>
        <ul>${falta.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>
        ${falta.length > 6 ? `<p class="suave" data-sin-traducir>${esc(Tp("Y {n} más de lo mismo.", { n: falta.length - 6 }))}</p>` : ""}</div>` : "";
    const arreglo = hechos.length ? `<details class="arreglado"><summary data-sin-traducir>${esc(cuenta(hechos.length,
        "Talla arregló 1 detalle sin volver a preguntarle a tu IA", "Talla arregló {n} detalles sin volver a preguntarle a tu IA"))}</summary>
        <ul>${hechos.map((h) => `<li data-sin-traducir>${esc(h)}</li>`).join("")}</ul></details>` : "";
    const hizo = E.propuesta ? etapasDe.get(E.propuesta) : null;
    const como = hizo ? `<details class="arreglado"><summary data-sin-traducir>${esc(cuenta(hizo.length, "Se hizo en 1 etapa", "Se hizo en {n} etapas"))}</summary>
        <ul>${hizo.map((h) => `<li data-sin-traducir>${esc(comoSeHizo(h))}</li>`).join("")}</ul></details>` : "";
    const corrige = falta.length ? `<button type="button" class="pz-boton pz-principal" id="corregir"${E.pensando ? " disabled" : ""}>Que tu IA lo corrija</button>` : "";
    if (!E.propuesta) {
      return `<div class="propuesta con-falta"><p>Este proyecto es un borrador: todavía no se puede cortar.</p>${lista}
        <div class="pz-pie">${corrige}</div></div>`;
    }
    return `<div class="propuesta${falta.length ? " con-falta" : ""}">
      <p>${deCapa.has(E.propuesta) ? "Así queda con lo que cambiaste en la capa creativa. No se guarda hasta que tú lo digas."
        : E.ejemplo ? "Aquí no se le pidió nada a ninguna IA: esta es la vista previa en el navegador y no tiene cómo llamarla. Lo que ves es un diseño de ejemplo, no lo que pediste. Para que tu IA lo diseñe, abre la app de Talla."
        : falta.length ? "Esto mandó tu IA. Todavía no se puede cortar, pero no se pierde: pídele que lo corrija, guárdalo como borrador o quítalo."
        : "Esto entendió tu IA. ¿Es lo que querías?"}</p>
      ${lista}${arreglo}${como}${loQueVio()}${comoEncajan()}
      <div class="pz-pie">${corrige}
        <button type="button" class="pz-boton${falta.length ? "" : " pz-principal"}" id="guardar"${E.guardando ? " disabled" : ""}>${
          E.guardando ? "Guardando…" : falta.length ? "Guárdalo como borrador" : "Guárdalo"}</button>
        <button type="button" class="pz-boton" id="quitar">${E.pila.length > 1 || (E.receta && E.propuesta.id === E.receta.id)
          ? "Deshaz el último cambio" : "Quita este diseño"}</button>
      </div></div>`;
  }
  /**
   * Le pide a la IA que corrija el diseño que se está mirando, con lo que los motores le encontraron. Lo aprieta la persona:
   * la primera corrección va sola, las siguientes se deciden mirando el diseño.
   */
  function corregirConIA(deVerdad) {
    const r = mirando(), falta = pendientes(r);
    if (!r || !falta.crudos.length || E.pensando) return;
    if (ES_VISTA && !deVerdad) return toast("Aquí no hay IA: esta es la vista previa en el navegador. Abre la app de Talla para corregirlo.", { error: true });
    const motivos = [...new Set(falta.crudos.map(fraseParaIA))].slice(0, 20);
    const { fresa, texto: mats } = materialesParaPedir({ material: r.material.tipo, grueso: r.material.grueso }, otrosDeReceta(r), r.union);
    // Si es el diseño que se acaba de pedir, va con lo mismo que se pidió. Si es uno guardado, con lo que dice su receta.
    const base = E.enviado && E.propuesta === r ? E.enviado : {
      texto: "Corrige este diseño para que se pueda armar y cortar.", tipo: r.categoria || "", estilo: typeof r.estilo === "string" ? r.estilo : "",
      material: r.material.tipo, union: r.union || "", grueso: String(r.material.grueso),
      ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}), ...(mats ? { materiales: mats } : {}) };
    E.pidioCon = E.propuesta === r ? E.conTengo : null;
    E.enviado = { ...base, superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen) };
    // Las fotos ya sirvieron en la idea y en las formas: una corrección arregla lo que falta, y solo la harían más lenta.
    delete E.enviado.rechazada; delete E.enviado.motivos; delete E.enviado.base; delete E.enviado.fotos;
    E.respaldo = null;
    E.corrige = motivos.length;
    // Desde qué se parte: cuánto le faltaba, y si es un proyecto guardado de la persona (su corrección se guarda sobre él).
    E.manual = { antes: falta.crudos.length, id: !E.propuesta && E.recetas.some((x) => x.id === r.id && x.origen === "mia") ? r.id : "" };
    E.pensando = true;
    E.problemas = []; E.fallo = ""; E.negado = "";
    E.desde = Date.now();
    clearInterval(relojIA);
    relojIA = setInterval(marcarEspera, 1000);
    host.enviar("recetaPedir", { ...E.enviado, ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
      aprendido: TallaLecciones.escribir(E.aprendido), rechazada: paraIA(r), motivos: JSON.stringify(motivos) });
    pintar();
    aLaVista(".trabajando, .pensando");
  }
  // ── Un diseño nuevo, por etapas (ui/motor/etapas.js, bin/receta_etapas.py) ──
  // Pedir la receta entera de una vez demoraba de 5 a 14 minutos y, si algo fallaba, no se sabía dónde. Ahora va en cuatro
  // etapas chicas: la idea, las formas, los encajes y el armado. Cada una se pide sola, se revisa con los motores de siempre
  // y se ve en la pantalla. Una etapa con algo pendiente vuelve una vez sola a la IA; un problema de una etapa anterior
  // vuelve a esa etapa, una vez por diseño; después decide la persona: repetir la etapa, seguir igual o mirar lo que hay.
  // Los encajes los calcula Talla (ui/motor/encajes.js) y solo lo que no sabe hacer va a la IA.
  //
  // E.etapas: {datos: el pedido, sin etapa; ahora: la etapa en curso (0 a 3); hechas: [{receta, idea, quien ("ia", "app",
  // "nada", "ambas": la IA decidió y Talla dibujó, o "tu": decidió la persona y Talla dibujó), s, vueltas, nuevos, arreglos, espigas, ranuras}]; repite: cuántas veces volvió sola cada etapa; vuelve: cuántas veces se
  // volvió a una anterior; conocidos: claves de lo que la persona vio y siguió igual; falla: null o {indice, error,
  // problemas}; desde: cuándo partió la etapa; porQueIA: por qué los encajes fueron a la IA; idea y rects: lo de la etapa 1;
  // intento: {i, hecha}, la versión de una etapa que se está repitiendo; ejemplo: la vista previa; casos: los casos de los
  // encajes que se le están preguntando a la IA (ui/motor/encajes.js), o null; perdido: {i, s, vueltas}, lo que demoró un
  // intento de la etapa `i` que no dejó nada; vistos: los casos de los encajes de este diseño, con sus maneras; deLaIA: la
  // manera que eligió la IA en cada caso; maneras: el diseño del que parte un cambio de maneras que hizo la persona;
  // vio: la mirada al dibujo de este diseño, o null ({estado: "mira" mientras la IA mira, "saltada" si la persona siguió sin
  // ella, o "lista"; veo; cambios; corrigio: si lo corregido quedó; vuelve: si la corrección volvió a la idea; hoja: el
  // dibujo que miró; fallo: no alcanzó a mirar}); porVer: lo que vio de la forma de algunas piezas, para las formas que
  // se hacen de nuevo después de rehacer la idea}.
  // null: no hay ninguno.
  const enPausa = () => !!(E.etapas && E.etapas.falla && !E.pensando);
  //: Las etapas que miran las fotos de referencia, y cuántas van a lo más. Los mismos ETAPAS_CON_FOTO y MAX_FOTOS de
  //: bin/receta.py (pruebas/test_app.py).
  const FOTO_ETAPAS = ["idea", "formas"];
  const FOTOS_MAX = 4;
  //: Mirar el dibujo: después de las formas, Talla dibuja el diseño armado en cuatro vistas (ui/motor/vistas.js) y tu IA lo
  //: mira, con tu pedido y tus fotos. Los topes de lo que responde (MAX_VISTOS, LARGO_VEO, LARGO_CAMBIO y LARGO_PORQUE de
  //: bin/receta_charla.py) y cuántas fotos de referencia van con la hoja (FOTOS_AL_MIRAR de bin/receta.py).
  //: `largo`: lo que pesa, a lo más, la lista de lo que vio cuando vuelve a una etapa (MAX_VISTAZO, y «vistazo» en app.json).
  const VISTAZO = { cambios: 5, veo: 600, dice: 200, porque: 300, fotos: 3, largo: 16000 };
  //: Lo que tu IA vio al mirar el dibujo de cada diseño ({veo, cambios, corrigio, hoja…}). Va en la propuesta.
  const vistoDe = new WeakMap();
  //: En la vista previa del navegador no hay IA, y ahí no se mira nada. Las pruebas lo prenden para recorrer el camino.
  let miraEnVista = false;
  //: Cuántas miradas van en camino. Con más de una (la persona pidió otro diseño mientras la IA miraba el anterior), una
  //: respuesta no dice de cuál es: esa no se usa.
  let mirandoAhora = 0;
  //: Un diseño por etapas que se mira sin terminar: los nombres de las etapas que le faltan. Va en lo que le falta.
  const incompletas = new WeakMap();
  //: Cómo se hizo cada diseño por etapas: quién hizo cada una y cuánto demoró.
  const etapasDe = new WeakMap();
  const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const motivosDe = (ps) => JSON.stringify([...new Set(ps.map(fraseParaIA))].slice(0, 20));

  function empezarEtapas(datos, calco) {
    E.enviado = datos;            // «Que tu IA lo corrija» va después con este mismo pedido
    // `calco`: el dibujo que calcó la persona ({contornos, modo}), si calcó uno. Se le pone a cada etapa que llega.
    E.etapas = { datos, calco: calco || null, ahora: 0, hechas: [], repite: [0, 0, 0, 0], vuelve: 0, conocidos: [], falla: null, desde: Date.now(),
      porQueIA: null, idea: null, rects: null, intento: null, ejemplo: false, casos: null, perdido: null,
      vistos: null, deLaIA: null, maneras: null, vio: null, porVer: null };
    etapaPedir(0);
  }
  /**
   * Pide la etapa `i`. `extra` va a la IA cuando la etapa se repite: lo que le falta (motivos) y su respuesta anterior.
   * Con `opc.ia`, los encajes van directo a la IA, sin que Talla lo intente.
   *
   * Los encajes tienen tres caminos, en este orden. Talla los pone sola. Si le falta una decisión y sabe dibujar las maneras
   * (`casos`), la IA elige una de cada caso y Talla dibuja: ningún contorno viene de la IA. Si ni eso, o si lo dibujado no
   * pasa las revisiones, la etapa va a la IA con las piezas enteras, como siempre.
   */
  function etapaPedir(i, extra, opc) {
    const et = E.etapas, id = TallaEtapas.IDS[i];
    et.ahora = i;
    et.falla = null;
    et.desde = Date.now();
    et.hechas.length = Math.min(et.hechas.length, i);       // lo de esta etapa en adelante se hace de nuevo
    E.pensando = true;
    clearInterval(relojIA);
    relojIA = setInterval(marcarEspera, 1000);
    const antes = i > 0 ? et.hechas[i - 1] : null;
    et.casos = null;
    if (i < 2) { et.vistos = null; et.deLaIA = null; }       // las formas cambian: los casos de los encajes son otros
    if (et.perdido && et.perdido.i !== i) et.perdido = null;
    if (id === "encajes" && !et.ejemplo && !(opc && opc.ia)) {
      const x = TallaEncajes.poner(antes.receta);
      if (!x.faltan.length) {
        return etapaLlega({ ok: true, etapa: id, receta: x.receta, quien: x.sinEncaje ? "nada" : "app", espigas: x.espigas, ranuras: x.ranuras });
      }
      et.porQueIA = x.faltan;
      // Lo que falta es una decisión y Talla sabe dibujar las maneras: se le pregunta eso a la IA, y nada más.
      et.vistos = x.casos && x.casos.length ? x.casos : null;
      if (et.vistos) et.casos = x.casos;
    }
    // La idea se corrigió por lo que tu IA vio en el dibujo, y las formas se hacen de nuevo. Las piezas que en la idea siguen
    // igual conservan la forma que ya tenían (ui/motor/etapas.js: conservar), y a la IA se le piden solo las demás: van como
    // su respuesta anterior, y ella manda solo las que cambia. Si no falta ninguna, la etapa la hace Talla, sin pedir nada.
    // Una sola vez por diseño: si lo conservado no pasa las revisiones, la etapa va entera a la IA, como siempre.
    if (id === "formas" && !extra && !(opc && opc.ia) && !et.ejemplo && antes && et.vio && et.vio.antes) {
      const de = et.vio.antes, porVer = et.porVer || [];
      et.vio.antes = null;
      const c = de.idea !== et.idea
        ? TallaEtapas.conservar(antes.receta, et.idea, de.formas, de.idea, porVer.flatMap((x) => x.piezas || [])) : null;
      if (c && c.conservadas.length) {
        et.vio.conservo = c.conservadas.length;
        if (!c.faltan.length && !porVer.length) {
          return etapaLlega({ ok: true, etapa: id, receta: TallaAdornos.sinDibujo(c.receta), quien: "app" });
        }
        // Lo que falta dibujar va como un aviso de la app, en castellano, igual que los de una etapa que se repite.
        const faltan = c.faltan.slice(0, 20).map((f) => `${f.id}: todavía es su rectángulo de ${f.ancho} × ${f.alto} mm. Dibuja su forma, como dice la idea.`);
        extra = { rechazada: paraIA(c.receta), ...(faltan.length ? { motivos: JSON.stringify(faltan) } : {}) };
      }
    }
    // Las fotos de referencia van solo a las etapas que las miran: la idea y las formas.
    const { fotos, ...datos } = et.datos;
    host.enviar("recetaPedir", { ...datos, ...(fotos && FOTO_ETAPAS.includes(id) ? { fotos } : {}),
      etapa: id, aprendido: TallaLecciones.escribir(E.aprendido),
      ...(antes ? { parcial: paraIA(antes.receta) } : {}),
      ...(id === "formas" && et.idea ? { idea: JSON.stringify(et.idea) } : {}),
      ...(et.casos ? { casos: JSON.stringify(TallaEncajes.paraPedir(et.casos)) } : {}),
      // Lo que tu IA vio en el dibujo y es de la forma de una pieza: va a las formas que se hacen después de rehacer la idea.
      ...(id === "formas" && et.porVer && et.porVer.length && !(extra && extra.vistazo) ? { vistazo: vistazoDe(et.porVer) } : {}),
      ...(extra || {}) });
    pintar();
    aLaVista(".trabajando, .etapas-caja");
    return true;
  }
  /** Lo que se le manda a la IA para repetir la etapa `i` de `hecha`: lo que le falta y su respuesta anterior. */
  const repeticion = (i, hecha, problemas) => ({ motivos: motivosDe(problemas),
    ...(i === 0 ? { idea: JSON.stringify(hecha.idea) } : { rechazada: paraIA(hecha.receta) }) });
  /**
   * Llegó una etapa. Se arregla lo que tiene una sola respuesta, se revisa con los motores y se decide: sigue, se repite,
   * vuelve a una etapa anterior o se detiene. Devuelve false solo si ni la idea llegó: eso sigue como cualquier pedido fallido.
   */
  function etapaLlega(r) {
    const et = E.etapas, i = et.ahora, id = TallaEtapas.IDS[i];
    E.pensando = false;
    clearInterval(relojIA);
    const s = Math.max(0, Math.round((Date.now() - et.desde) / 1000));
    const intento = et.intento && et.intento.i === i ? et.intento : null;
    const previa = intento ? intento.hecha : null;
    // `visto`: esta etapa se repitió para corregir lo que la IA vio en el dibujo. `resto`: las etapas siguientes que ya
    // estaban hechas cuando se volvió a la idea, por si la idea de antes es la que queda.
    const visto = !!(intento && intento.visto), resto = (intento && intento.resto) || null;
    et.intento = null;
    const perdido = et.perdido && et.perdido.i === i ? et.perdido : null;
    et.perdido = null;
    // La IA no está o no respondió (su código lo dice): la etapa se detiene, con sus salidas. «datos» es otra cosa: el
    // pedido de decisiones no alcanzó a salir, y la etapa va con las piezas enteras.
    const sinIA = r.ok === false && r.codigo && r.codigo !== "datos";
    // Si en vez de decisiones llega una receta, es la etapa hecha por la IA con las piezas enteras: se toma, no se bota.
    if (id === "encajes" && et.casos && !sinIA && !(r.ok && r.receta)) {
      // Llegaron las decisiones de la IA: Talla dibuja con ellas, con el mismo código de siempre. Si la IA dijo que ninguna
      // manera sirve, si su respuesta no se lee o si con ella no se puede dibujar, la etapa va a la IA con las piezas
      // enteras. Lo que demoró este intento se suma a la etapa.
      const casos = et.casos;
      et.casos = null;
      const dec = r.ok ? TallaEncajes.decisiones(casos, r.decisiones) : null;
      const x = dec ? TallaEncajes.poner(et.hechas[i - 1].receta, dec) : null;
      if (!x || x.faltan.length) {
        if (x) et.porQueIA = x.faltan;
        if (previa) et.intento = { i, hecha: previa };
        et.perdido = { i, s: s + (perdido ? perdido.s : 0), vueltas: (r.vueltas || 1) + (perdido ? perdido.vueltas : 0) };
        return etapaPedir(i, null, { ia: true });
      }
      et.deLaIA = dec;
      r = { ok: true, etapa: id, receta: x.receta, quien: "ambas", espigas: x.espigas, ranuras: x.ranuras, vueltas: r.vueltas, modelo: r.modelo,
        decisiones: dec, vistos: x.vistos };
    }
    et.casos = null;
    if (!r.ok && visto && previa) {
      // La corrección de lo que la IA vio en el dibujo no llegó. No es una falla del diseño: queda el de antes, y sigue.
      et.hechas[i] = previa;
      if (resto) et.hechas.push(...resto);
      if (et.vio) { et.vio.estado = "lista"; et.vio.corrigio = false; }
      return seguirEtapas();
    }
    if (!r.ok) {
      if (i === 0 && !previa) { E.etapas = null; return false; }
      // Lo que ya se hizo no se pierde: si esta etapa se estaba repitiendo, queda la versión de antes.
      if (previa) et.hechas[i] = previa;
      et.falla = { indice: i, error: r.error || "Tu IA no pudo con esto.", plantilla: r.plantilla, valores: r.valores,
        problemas: (r.problemas || []).map((t) => ({ frase: String(t), valores: {}, crudo: true })) };
      toast("El diseño se detuvo en «{etapa}».", { valores: { etapa: T(TallaEtapas.ETAPAS[i].nombre) }, error: true });
      pintar();
      aLaVista(".etapa-falla");
      return true;
    }
    if (r.ejemplo) et.ejemplo = true;
    // Lo que tiene una sola respuesta lo arregla Talla, igual que con un diseño entero (ui/motor/arregla.js). Con los encajes
    // ya puestos, antes parte las piezas largas (ui/motor/empalmes.js): en la idea y en las formas van enteras.
    // El dibujo calcado: el de este pedido, o el que ya trae el diseño de la etapa anterior. Desde las formas tiene que ir.
    const calco = et.calco ? { ...et.calco, exige: i >= 1 && !et.ejemplo }
      : TallaAdornos.dibujoDe(i > 0 && et.hechas[i - 1] ? et.hechas[i - 1].receta : null);
    const arreglo = arreglarLlegada(r.receta, null, !et.ejemplo && (id === "encajes" || id === "armado"), calco);
    // La app no encontró dónde partir una pieza larga. Eso no lo arreglan otros encajes: es de las formas.
    const sinPartir = !!(arreglo.partida && arreglo.partida.faltan.length);
    let crudos = [];
    // Un motor que se cae con una receta rara no detiene el diseño: lo revisa de nuevo el taller (pendientes) al mirarlo.
    try { if (!et.ejemplo) crudos = revisarDisenio(arreglo.receta, E.pidioCon).crudos; } catch { crudos = []; }
    if (id === "formas" && !et.ejemplo) {
      crudos = crudos.concat(TallaEtapas.fueraDelRectangulo(arreglo.receta, et.rects),
        TallaEtapas.apoyosPerdidos(arreglo.receta, et.hechas[0] && et.hechas[0].receta));
    }
    const rep = TallaEtapas.repartir(crudos, i, et.conocidos);
    const nuevos = [...rep.ahora, ...(rep.antes ? rep.antes.problemas : [])];
    const quien = r.quien || "ia";
    if (nuevos.length && quien === "ia" && !et.ejemplo) anotarLecciones(nuevos, arreglo.receta.categoria);
    let hecha = { receta: arreglo.receta, idea: r.idea, quien, s: s + (previa ? previa.s : 0) + (perdido ? perdido.s : 0),
      vueltas: (r.vueltas || 1) + (previa ? previa.vueltas : 0) + (perdido ? perdido.vueltas : 0),
      nuevos, arreglos: arreglo.arreglos, espigas: r.espigas || 0, ranuras: r.ranuras || 0, modelo: r.modelo || null,
      decisiones: r.decisiones || null, vistos: r.vistos || null, partidas: arreglo.partidas };
    // De dos versiones de la misma etapa queda la que tiene menos cosas pendientes. Si empatan, la de antes; salvo cuando
    // la nueva corrige lo que la IA vio en el dibujo: esa queda si no llega con más cosas pendientes.
    if (previa && (visto ? previa.nuevos.length < nuevos.length : previa.nuevos.length <= nuevos.length)) {
      hecha = { ...previa, s: hecha.s, vueltas: hecha.vueltas };
    }
    if (id === "idea") { et.idea = hecha.idea; et.rects = TallaEtapas.rectangulos(hecha.receta); }
    if (visto && previa && hecha.receta === previa.receta) {
      // La corrección de lo que la IA vio llegó con más cosas pendientes que el diseño de antes: queda el de antes, con las
      // etapas que ya tenía hechas, y sigue. No se repite nada por esto.
      et.hechas[i] = hecha;
      if (resto) et.hechas.push(...resto);
      if (et.vio) { et.vio.estado = "lista"; et.vio.corrigio = false; }
      return seguirEtapas();
    }
    if (hecha.nuevos.length) {
      if (hecha.quien === "tu") {
        // Las maneras que eligió la persona. Si lo dibujado no calza, no se cambia nada y se le dice por qué: aquí no se le
        // pide nada a la IA. Lo que el diseño ya traía de las etapas de antes sigue pendiente, como estaba.
        if (rep.ahora.length) return manerasNoCalzan(rep.ahora);
        et.conocidos.push(...hecha.nuevos.map(TallaEtapas.clave));
        et.hechas[i] = hecha;
        return seguirEtapas();
      }
      // Si lo único nuevo es una pieza larga sin dónde partirla, no se dibujan los encajes de nuevo ni se repite esta etapa:
      // se vuelve a las formas, más abajo, con el lugar exacto que falta.
      const soloPartir = sinPartir && !rep.ahora.length;
      if (hecha.quien === "app" && !soloPartir) {
        // Los encajes que calculó Talla no pasaron una revisión: los pone la IA, a su manera. Lo mismo con las formas que
        // Talla conservó después de corregir la idea: la etapa va entera a la IA, y ya no se dice que se conservaron.
        if (id === "formas" && et.vio) et.vio.conservo = 0;
        et.porQueIA = hecha.nuevos;
        return etapaPedir(i, null, { ia: true });
      }
      if (hecha.quien === "ambas" && !previa && !soloPartir) {
        // Lo que Talla dibujó con las decisiones de la IA no pasó una revisión: los pone la IA, con las piezas enteras. Lo
        // dibujado no se bota: de las dos versiones queda la que tiene menos cosas pendientes. Una sola vez: si lo dibujado
        // ya era la versión de antes, sigue como cualquier etapa con algo pendiente.
        et.porQueIA = hecha.nuevos;
        et.intento = { i, hecha };
        return etapaPedir(i, null, { ia: true });
      }
      if (et.repite[i] < TallaEtapas.REPITE && !soloPartir) {
        et.repite[i]++;
        et.intento = { i, hecha };
        return etapaPedir(i, repeticion(i, hecha, hecha.nuevos), { ia: true });
      }
      const atras = TallaEtapas.repartir(hecha.nuevos, i).antes;
      if (atras && et.vuelve < TallaEtapas.VUELVE) {
        // Lo que falta es de una etapa anterior (una pieza que no cabe, un tablero que no aguanta): se vuelve a esa etapa,
        // con lo que encontró esta, y lo de después se hace de nuevo.
        et.vuelve++;
        const suya = et.hechas[atras.indice];
        // La versión de antes queda con lo que le encontró esta etapa: si no, siempre ganaría a la nueva.
        et.intento = { i: atras.indice, hecha: { ...suya, nuevos: atras.problemas } };
        return etapaPedir(atras.indice, repeticion(atras.indice, suya, atras.problemas), { ia: true });
      }
      et.hechas[i] = hecha;
      et.falla = { indice: i, problemas: hecha.nuevos };
      toast("El diseño se detuvo en «{etapa}».", { valores: { etapa: T(TallaEtapas.ETAPAS[i].nombre) }, error: true });
      pintar();
      aLaVista(".etapa-falla");
      return true;
    }
    et.hechas[i] = hecha;
    if (visto && et.vio) { et.vio.estado = "lista"; et.vio.corrigio = true; }
    // Con las formas listas, tu IA mira el dibujo de lo que diseñó, una vez por diseño, antes de los encajes.
    return (id === "formas" && mirarElDibujo()) || seguirEtapas();
  }
  /** La etapa que sigue a la última hecha, o el diseño terminado. */
  function seguirEtapas() {
    const n = E.etapas.hechas.length;
    return n < TallaEtapas.IDS.length ? etapaPedir(n) : terminarEtapas();
  }

  // ── Que tu IA mire lo que dibujó ──
  // La IA diseña con números y no ve el resultado. Con las formas listas, Talla dibuja el diseño armado en cuatro vistas
  // (ui/motor/vistas.js) y se lo muestra, con el pedido y las fotos de referencia. La IA responde lo que ve y, si algo
  // está mal, qué corregir y por qué (recetaMirar: de ahí no sale ninguna receta). Con eso, la etapa que corresponde se
  // repite una vez: las formas, o la idea si hay que mover, agregar o quitar piezas. Va una sola mirada por diseño, la
  // persona puede seguir sin ella, y si la mirada o su corrección no llegan, el diseño sigue como estaba.

  /** La hoja de vistas de un diseño, como JPEG en base64 dentro de los topes de una foto. null si no se pudo dibujar. */
  function hojaDeVistas(r) {
    try {
      const lugar = (TallaUso.LUGAR || {})[r.categoria];
      const h = TallaVistas.hoja(r, { colores: COLORES, suelo: lugar === "suelo" || lugar === "mesa" });
      if (!h) return null;
      const tela = document.createElement("canvas");
      tela.width = h.ancho;
      tela.height = h.alto;
      const c = tela.getContext("2d");
      if (!c) return null;
      TallaVistas.pintar(c, h);
      for (const calidad of [0.86, 0.76, 0.66, 0.56]) {
        const t = tela.toDataURL("image/jpeg", calidad).split(",")[1] || "";
        if (BASE64.test(t) && pesoB64(t) <= FOTO_GRANDE.peso) return t;
      }
    } catch { /* sin dibujo no hay mirada: el diseño sigue igual */ }
    return null;
  }
  /** ¿Hay una IA que pueda mirar? La vista previa no tiene ninguna, y Gemini no mira imágenes. */
  function puedeMirar() {
    if (ES_VISTA && !miraEnVista) return false;
    const ia = (E.ias || []).find((x) => x.id === E.config.ia);
    return !(ia && ia.ve === false);
  }
  /** Le muestra a la IA el dibujo de las formas que acaba de hacer. false si no hay qué mirar o ya se miró: el diseño sigue. */
  function mirarElDibujo() {
    const et = E.etapas, h = et && et.hechas[1];
    if (!h || et.ejemplo || et.vio || !puedeMirar()) return false;
    // El dibujo que calcó la persona no viaja hacia la IA, tampoco dibujado: la hoja sale de la receta sin él.
    const hoja = hojaDeVistas(TallaAdornos.sinDibujo(h.receta));
    if (!hoja) return false;
    const r = h.receta, d = et.datos;
    const fotos = typeof d.fotos === "string" && d.fotos ? d.fotos.split(",").slice(0, VISTAZO.fotos).join(",") : "";
    et.vio = { estado: "mira", desde: Date.now(), veo: "", cambios: [], corrigio: false, vuelve: false, hoja, s: 0, antes: null, conservo: 0 };
    et.desde = Date.now();
    E.pensando = true;
    clearInterval(relojIA);
    relojIA = setInterval(marcarEspera, 1000);
    mirandoAhora++;
    const texto = (s) => (typeof s === "string" ? s : "");
    // Lo elegido se lee del diseño, que es lo que se dibujó; lo que el diseño no dice, de lo que mandó la mesa.
    const elegido = { tipo: texto(r.categoria || d.tipo), estilo: texto(r.estilo || d.estilo),
      material: texto((r.material || {}).tipo || d.material), grueso: String((r.material || {}).grueso || d.grueso || ""),
      union: texto(r.union || d.union) };
    host.enviar("recetaMirar", { texto: d.texto, ...Object.fromEntries(Object.entries(elegido).filter(([, v]) => v)),
      ...(d.materiales ? { materiales: d.materiales } : {}), ...(d.para ? { para: d.para } : {}),
      ...(d.ajuste ? { ajuste: d.ajuste, ...(d.holgura ? { holgura: d.holgura } : {}) } : {}),
      receta: paraIA(r), vistas: hoja, ...(fotos ? { fotos } : {}) });
    pintar();
    aLaVista(".trabajando, .etapas-caja");
    return true;
  }
  /** Lo que respondió la IA al mirar, con los topes de VISTAZO. Lo que no tiene esa forma se bota. null si no dijo nada. */
  function miradaLeida(x) {
    const linea = (t, n) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, n) : "");
    const veo = linea(x.veo, VISTAZO.veo);
    if (!veo) return null;
    const cambios = (Array.isArray(x.cambios) ? x.cambios : []).slice(0, VISTAZO.cambios).map((c) => {
      if (!c || typeof c !== "object") return null;
      const dice = linea(c.dice, VISTAZO.dice), porque = linea(c.porque, VISTAZO.porque), todo = c.todo === true;
      const piezas = [...new Set((Array.isArray(c.piezas) ? c.piezas : []).filter((p) => typeof p === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(p)))];
      return dice && porque && (todo || piezas.length) ? { dice, porque, piezas, ...(todo ? { todo: true } : {}) } : null;
    }).filter(Boolean);
    return { veo, cambios };
  }
  /** Lo que vio, como va en el pedido de la etapa que lo corrige: un texto JSON dentro de su tope. Lo que no cabe, lo último, no va. */
  function vistazoDe(cambios) {
    const pesa = (t) => new TextEncoder().encode(t).length;
    let lista = cambios.slice(0, VISTAZO.cambios);
    while (lista.length > 1 && pesa(JSON.stringify(lista)) > VISTAZO.largo) lista = lista.slice(0, -1);
    return JSON.stringify(lista);
  }
  /**
   * Lo que la IA vio se corrige en la etapa que lo dibuja, una vez. Si todo es de la forma de unas piezas, se repiten las
   * formas y la IA manda solo esas piezas. Si algo es de la idea (mover, agregar o quitar piezas), se vuelve a la idea, y
   * las formas se hacen de nuevo con lo demás a la vista.
   */
  function corregirLoVisto() {
    const et = E.etapas, v = et.vio, vistazo = vistazoDe(v.cambios);
    v.vuelve = v.cambios.some((c) => c.todo);
    if (v.vuelve) {
      const hechas = et.hechas.slice();
      et.intento = { i: 0, hecha: hechas[0], visto: true, resto: hechas.slice(1) };
      et.porVer = v.cambios.filter((c) => !c.todo);
      // Las formas que ya tenía el diseño: con la idea corregida, las piezas que siguen igual las conservan (etapaPedir).
      v.antes = { idea: hechas[0].idea, formas: hechas[1].receta };
      v.conservo = 0;
      return etapaPedir(0, { idea: JSON.stringify(hechas[0].idea), vistazo }, { ia: true });
    }
    et.intento = { i: 1, hecha: et.hechas[1], visto: true };
    return etapaPedir(1, { rechazada: paraIA(et.hechas[1].receta), vistazo }, { ia: true });
  }
  /** «Sigue sin que lo mire»: el diseño sigue con los encajes. Si la mirada llega después, no se usa. */
  function saltarMirada() {
    const et = E.etapas, v = et && et.vio;
    if (!v || v.estado !== "mira") return;
    v.estado = "saltada";
    E.pensando = false;
    clearInterval(relojIA);
    seguirEtapas();
  }
  /** Lo que dice la línea de las formas sobre la mirada, cuando ya pasó. */
  function vioDice(v, deTalla) {
    if (!v || v.estado !== "lista") return "";
    if (v.fallo) return T("No alcanzó a mirar el dibujo.");
    const n = v.cambios.length;
    if (!n) return T("Después miró el dibujo y no le cambió nada.");
    // Las formas que quedaron las conservó Talla: la mirada y su corrección fueron antes, en la idea.
    if (deTalla && v.corrigio) return cuenta(n, "Antes, tu IA miró el dibujo y corrigió 1 cosa.", "Antes, tu IA miró el dibujo y corrigió {n} cosas.");
    return v.corrigio ? cuenta(n, "Después miró el dibujo y corrigió 1 cosa.", "Después miró el dibujo y corrigió {n} cosas.")
      : cuenta(n, "Después miró el dibujo y vio 1 cosa, pero la corrección no llegó mejor: quedó como estaba.",
        "Después miró el dibujo y vio {n} cosas, pero la corrección no llegó mejor: quedó como estaba.");
  }
  /** En la propuesta: lo que tu IA dijo al mirar el dibujo, lo que corrigió y el dibujo que miró. */
  function loQueVio() {
    const v = E.propuesta ? vistoDe.get(E.propuesta) : null;
    if (!v || v.estado !== "lista" || v.fallo || !v.veo) return "";
    const n = v.cambios.length;
    const titulo = !n ? T("Tu IA miró el dibujo de este diseño y no le cambió nada")
      : v.corrigio ? cuenta(n, "Tu IA miró el dibujo de este diseño y corrigió 1 cosa", "Tu IA miró el dibujo de este diseño y corrigió {n} cosas")
      : cuenta(n, "Tu IA miró el dibujo de este diseño y vio 1 cosa que no quedó corregida", "Tu IA miró el dibujo de este diseño y vio {n} cosas que no quedaron corregidas");
    return `<details class="arreglado vistazo"><summary data-sin-traducir>${esc(titulo)}</summary>
        <p class="suave">Lo que dijo al mirarlo:</p>
        <p data-sin-traducir>${esc(v.veo)}</p>
        ${n ? `<p class="suave">${v.corrigio ? "Lo que corrigió, y por qué:" : "Lo que vio, y por qué:"}</p>
        <ul>${v.cambios.map((c) => `<li data-sin-traducir>${esc(c.dice)} <span class="suave">${esc(c.porque)}</span></li>`).join("")}</ul>` : ""}
        ${v.corrigio && v.conservo ? `<p class="suave" data-sin-traducir>${esc(cuenta(v.conservo, "Al corregir, Talla conservó la forma de 1 pieza que ya estaba bien: tu IA no la dibujó de nuevo.",
          "Al corregir, Talla conservó la forma de {n} piezas que ya estaban bien: tu IA no las dibujó de nuevo."))}</p>` : ""}
        <p class="suave">${n && v.corrigio ? "El dibujo que miró, antes de corregirlo:" : "El dibujo que miró:"}</p>
        <img class="vistazo-hoja" alt="El diseño dibujado en cuatro vistas: en perspectiva, de frente, de lado y desde arriba" src="data:image/jpeg;base64,${esc(v.hoja)}">
      </details>`;
  }
  /**
   * El diseño llega al taller como propuesta, terminado o no. Sin terminar («Míralo así») lleva en lo que le falta las
   * etapas que no se hicieron: un boceto de rectángulos pasa todas las revisiones y no está listo para cortar.
   */
  function terminarEtapas() {
    const et = E.etapas, n = et.hechas.length, ultima = et.hechas[n - 1];
    const arreglos = [];
    for (const h of et.hechas) for (const a of h.arreglos || []) if (!arreglos.some((b) => b.clave === a.clave)) arreglos.push(a);
    if (n < TallaEtapas.IDS.length) incompletas.set(ultima.receta, TallaEtapas.ETAPAS.slice(n).map((x) => x.nombre));
    if (!et.ejemplo) etapasDe.set(ultima.receta, et.hechas.map((h, k) => ({ id: TallaEtapas.IDS[k], quien: h.quien, s: h.s, vueltas: h.vueltas, modelo: h.modelo })));
    if (!et.ejemplo && et.vio) vistoDe.set(ultima.receta, et.vio);
    // El diseño del que partió un cambio de maneras queda como estaba antes de abrir el bloque: si la persona deshace el
    // cambio, vuelve a él cerrado y sin nada marcado.
    if (et.maneras) { et.maneras.abierto = false; et.maneras.quiero = {}; et.maneras.aviso = null; }
    // Si en los encajes hubo algo que decidir, queda a mano para que la persona lo vea y lo cambie (comoEncajan).
    const h2 = et.hechas[2], vistos = h2 ? h2.vistos || et.vistos : null;
    if (!et.ejemplo && vistos && vistos.length) {
      encajesDe.set(ultima.receta, { base: et.hechas[1].receta, casos: vistos, elegidas: h2.decisiones || null, deLaIA: et.deLaIA || null,
        datos: et.datos, hechas: et.hechas.slice(0, 2), idea: et.idea, rects: et.rects, conocidos: et.conocidos.slice(),
        quiero: {}, abierto: false, vistas: null, aviso: null, usando: false });
    }
    E.etapas = null;
    llegaDisenio({ receta: ultima.receta, arreglos, ejemplo: et.ejemplo });
    return true;
  }
  /** «Prueba esta etapa de nuevo»: con lo que le faltaba, si llegó algo; si la IA no respondió, el mismo pedido otra vez. */
  function repetirEtapa() {
    const et = E.etapas, f = et && et.falla;
    if (!f || E.pensando) return;
    const h = et.hechas[f.indice];
    const motivos = h && f.problemas.length && !f.problemas[0].crudo ? f.problemas : null;
    if (h) et.intento = { i: f.indice, hecha: h };
    E.desde = Date.now();
    etapaPedir(f.indice, motivos ? repeticion(f.indice, h, motivos) : null, { ia: !!motivos });
  }
  /** Lo que puso Talla en la etapa de los encajes: las espigas con sus cajas y los cruces con sus medias ranuras. */
  function hizoTalla(h) {
    const cruces = (ahora) => cuenta(h.ranuras, ahora ? "La hizo Talla: 1 cruce, con una media ranura en cada pieza." : "Y 1 cruce, con una media ranura en cada pieza.",
      ahora ? "La hizo Talla: {n} cruces, con una media ranura en cada pieza." : "Y {n} cruces, con una media ranura en cada pieza.");
    if (!h.espigas && h.ranuras) return cruces(true);
    const espigas = cuenta(h.espigas, "La hizo Talla: 1 espiga con su caja.", "La hizo Talla: {n} espigas con sus cajas.");
    return h.ranuras ? `${espigas} ${cruces(false)}` : espigas;
  }

  /** Una línea por etapa: hecha (por quién y en cuánto), la de ahora (con su reloj), la que se detuvo o la que viene. */
  function listaEtapas() {
    const et = E.etapas;
    return `<ol class="etapas por-etapa">${TallaEtapas.ETAPAS.map((x, i) => {
      const h = et.hechas[i], va = E.pensando && i === et.ahora, cayo = !E.pensando && et.falla && et.falla.indice === i;
      const mira = va && i === 1 && et.vio && et.vio.estado === "mira";
      // Cuántas piezas conservaron su forma al rehacer las formas después de corregir la idea (etapaPedir).
      const conserva = i === 1 && et.vio ? et.vio.conservo || 0 : 0;
      const dice = va ? (mira ? T("Tu IA está mirando el dibujo de lo que diseñó.")
          : et.intento && et.intento.i === i && et.intento.visto ? T("Tu IA está corrigiendo lo que vio en el dibujo.")
          : conserva && !(et.intento && et.intento.i === i) ? cuenta(conserva, "Talla conservó la forma de 1 pieza que ya estaba bien, y tu IA dibuja solo lo demás.",
            "Talla conservó la forma de {n} piezas que ya estaban bien, y tu IA dibuja solo lo demás.")
          : ES_VISTA ? T("La vista previa trae un ejemplo.") : et.casos ? T("Tu IA está decidiendo cómo van. Después los dibuja Talla.")
          : et.intento && et.intento.i === i ? T("Tu IA la está corrigiendo.")
          : T("Tu IA la está haciendo."))
        : cayo ? T("Aquí se detuvo.")
        : h ? (h.quien === "app" ? (i === 1 ? T("La hizo Talla: conservó las formas que ya estaban bien.") : hizoTalla(h))
          : h.quien === "ambas" ? Tp("Tu IA decidió cómo iban, en {t}, y los dibujó Talla.", { t: reloj(h.s) })
          : h.quien === "tu" ? T("Elegiste tú cómo van, y los dibujó Talla.")
          : h.quien === "nada" ? T("Esta unión no lleva encajes cortados.") : et.ejemplo ? T("Llegó el ejemplo.")
          : h.modelo ? Tp("La hizo tu IA en {t}, con {modelo}.", { t: reloj(h.s), modelo: nombreModelo(h.modelo) })
          : Tp("La hizo tu IA en {t}.", { t: reloj(h.s) }))
          + (h.partidas && i === 2 ? " " + cuenta(h.partidas, "Y Talla partió en dos 1 pieza larga, con su cubrejunta.", "Y Talla partió en dos {n} piezas largas, cada una con su cubrejunta.") : "")
          + (i === 1 && vioDice(et.vio, h.quien === "app") ? " " + vioDice(et.vio, h.quien === "app") : "")
          + (conserva && h.quien !== "app" ? " " + cuenta(conserva, "Talla conservó la forma de 1 pieza que ya estaba bien.", "Talla conservó la forma de {n} piezas que ya estaban bien.") : "")
        : "";
      return `<li class="${cayo ? "falla" : va ? "ahora" : h ? "hecho" : ""}" data-sin-traducir><span><b>${esc(T(x.nombre))}</b>
        <span class="hace">${esc(T(x.hace))}</span>${dice ? `<span class="dice">${esc(dice)}${va ? ' <span class="reloj-etapa" id="lleva-etapa"></span>' : ""}</span>` : ""}</span></li>`;
    }).join("")}</ol>
    ${E.pensando && et.vio && et.vio.estado === "mira" ? `<p class="suave">Talla dibujó el diseño armado, en cuatro vistas, y tu IA lo compara con lo que pediste. Si ve algo mal, lo corrige antes de seguir.</p>
      <div class="pz-pie"><button type="button" class="pz-boton" id="vistazo-saltar">Sigue sin que lo mire</button></div>` : ""}
    ${E.pensando && et.ahora === 2 && et.porQueIA ? `<p class="suave" data-sin-traducir>${esc(et.casos ? T("A Talla le falta una decisión para dibujar los encajes, y la toma tu IA:")
      : T("Talla no pudo poner los encajes sola, así que van a tu IA:"))} ${
      esc(et.porQueIA.slice(0, 2).map(fraseMotor).join(" · "))}</p>` : ""}`;
  }
  /** Dónde se detuvo y por qué, con las salidas. Lo de las etapas anteriores no se pierde. */
  function fallaEtapa() {
    const et = E.etapas, f = et && !E.pensando ? et.falla : null;
    if (!f) return "";
    const hay = !!et.hechas[f.indice];
    const lineas = [...new Set(f.problemas.map((p) => (p.crudo ? p.frase : fraseMotor(p))))];
    return `<div class="problemas etapa-falla" role="alert">
      <p data-sin-traducir>${esc(f.plantilla ? Tp(f.plantilla, f.valores || {}) : f.error ? T(f.error) : cuenta(lineas.length, "Esta etapa llegó con 1 cosa que no calza:", "Esta etapa llegó con {n} cosas que no calzan:"))}</p>
      ${lineas.length ? `<ul>${lineas.slice(0, 6).map((t) => `<li data-sin-traducir>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${lineas.length > 6 ? `<p class="suave" data-sin-traducir>${esc(Tp("Y {n} más de lo mismo.", { n: lineas.length - 6 }))}</p>` : ""}
      ${f.indice > 0 || hay ? `<p class="suave">Lo que ya se hizo no se pierde. Elige cómo seguir.</p>` : ""}
      <div class="pz-pie">
        <button type="button" class="pz-boton pz-principal" id="etapa-repite">Prueba esta etapa de nuevo</button>
        ${hay ? `<button type="button" class="pz-boton" id="etapa-sigue">Sigue con lo que hay</button>` : ""}
        ${et.hechas.length ? `<button type="button" class="pz-boton" id="etapa-mira">Míralo así</button>` : ""}
      </div></div>`;
  }
  const tituloEtapas = () => {
    const et = E.etapas;
    if (enPausa()) return Tp("Se detuvo en «{etapa}»", { etapa: T(TallaEtapas.ETAPAS[et.falla.indice].nombre) });
    return Tp("Etapa {n} de {total}: {etapa}", { n: et.ahora + 1, total: TallaEtapas.IDS.length, etapa: T(TallaEtapas.ETAPAS[et.ahora].nombre) });
  };
  /** La espera de un diseño por etapas, en la mesa: en qué etapa va, cuánto lleva y, si se detuvo, dónde y por qué. */
  function trabajandoPorEtapas() {
    const pausa = enPausa();
    return `<section class="trabajando${pausa ? " detenido" : ""}" id="trabajando">
      ${pausa ? "" : '<canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>'}
      <div class="trabajando-caja">
        <p class="rotulo">${pausa ? "Detenido" : ES_VISTA ? "Trayendo un diseño de ejemplo" : "Trabajando"}</p>
        <h2 id="mesa-titulo" class="pensando-titulo" role="status" data-sin-traducir>${esc(tituloEtapas())}</h2>
        ${pausa ? "" : '<p class="reloj" id="lleva" aria-hidden="true" data-sin-traducir></p>'}
        ${listaEtapas()}
        ${fallaEtapa()}
        ${pausa ? "" : `<p class="suave">${ES_VISTA ? "La vista previa busca un ejemplo: aquí no hay IA." : "Deja Talla abierta. Cada etapa aparece aquí cuando llega."}</p>`}
      </div>
    </section>`;
  }
  /** Lo mismo en el taller, cuando el diseño se pidió con palabras y sin la mesa. */
  function panelEtapas() {
    return `<div class="etapas-caja${enPausa() ? " detenido" : ""}">
      <p class="titulo-etapas" role="status" data-sin-traducir>${esc(tituloEtapas())}</p>
      ${listaEtapas()}${fallaEtapa()}</div>`;
  }
  /** Una línea de «Se hizo en 4 etapas». */
  function comoSeHizo(h) {
    const nombre = T(TallaEtapas.de(h.id).nombre);
    return h.quien === "app" ? Tp("{etapa}: la hizo Talla.", { etapa: nombre })
      : h.quien === "ambas" ? Tp("{etapa}: tu IA decidió, en {t}, y Talla dibujó.", { etapa: nombre, t: reloj(h.s) })
      : h.quien === "tu" ? Tp("{etapa}: elegiste tú, y Talla dibujó.", { etapa: nombre })
      : h.quien === "nada" ? Tp("{etapa}: no hacía falta.", { etapa: nombre })
      : h.modelo ? (h.vueltas > 1
        ? Tp("{etapa}: tu IA, con {modelo}, en {t} y {n} vueltas.", { etapa: nombre, modelo: nombreModelo(h.modelo), t: reloj(h.s), n: h.vueltas })
        : Tp("{etapa}: tu IA, con {modelo}, en {t}.", { etapa: nombre, modelo: nombreModelo(h.modelo), t: reloj(h.s) }))
      : h.vueltas > 1 ? Tp("{etapa}: tu IA, en {t} y {n} vueltas.", { etapa: nombre, t: reloj(h.s), n: h.vueltas })
      : Tp("{etapa}: tu IA, en {t}.", { etapa: nombre, t: reloj(h.s) });
  }
  /**
   * El nombre del modelo con que la IA hizo una etapa («sonnet» → «Sonnet»). Talla elige uno más chico donde el pedido es
   * chico (bin/receta_etapas.py: MODELOS); el de siempre de la persona no se nombra, porque Talla no lo conoce.
   */
  const nombreModelo = (m) => String(m).charAt(0).toUpperCase() + String(m).slice(1);

  // ── Cómo encajan: las maneras de cada encaje, a la vista ──
  // Cuando a Talla le faltó una decisión para poner los encajes (ui/motor/encajes.js: casos), la tomó la IA. Aquí la persona
  // ve cada manera dibujada en las piezas de su propio diseño, cuál va y cuál eligió su IA, y puede cambiarla: Talla dibuja
  // los encajes de nuevo con lo elegido y la IA escribe otra vez solo los pasos del armado. Ningún contorno viene de la IA.
  //: Por diseño: {base: la receta que dejaron las formas, casos, elegidas: {clave: id}, o null si los encajes los dibujó la
  //: IA con las piezas enteras, deLaIA: lo que eligió la IA, datos: el pedido, hechas: la idea y las formas, idea, rects,
  //: conocidos, quiero: lo que la persona marcó y todavía no usa, abierto, vistas: {clave|id: {svg, falta}}, aviso}.
  const encajesDe = new WeakMap();
  //: El dibujo de una manera: cuánto se abren las piezas (lo justo para ver la muesca sobre su ranura) y la forma de la
  //: tarjeta, ancho / alto (la de .opcion.manera .opcion-dibujo en app.css).
  const MANERA_ABRE = 0.5, MANERA_FORMA = 1.6;
  // Cuánto se puede apartar del contorno de verdad el dibujo de una tarjeta, en mm: en la tarjeta es la décima parte de un
  // punto de la pantalla. Sin esto, cada tarjeta de un diseño con curvas pesaba más de 1 MB y cada clic demoraba segundos.
  const MANERA_FINO = 0.05;
  /** De qué trata un caso, en una frase para la persona. */
  function tituloCaso(c) {
    const [a, b] = c.piezas;
    return c.tipo === "cruce" ? Tp("«{a}» y «{b}» se cruzan en más de un lugar.", { a, b })
      : c.tipo === "apoyo" ? Tp("Un canto de «{a}» se apoya en «{b}», y ahí no cabe una espiga de las de siempre.", { a, b })
      : Tp("Las copias de «{a}» no se cruzan igual con las otras piezas.", { a });
  }
  /** Una manera en palabras: {nombre, pie: [frases]}, con las medidas que calculó Talla. */
  function textoManera(c, o) {
    const [a, b] = c.piezas;
    if (o.clase === "muesca") {
      const v = { a: o.entra, b: c.piezas.find((p) => p !== o.entra), n: o.cuantas, hondo: decimal(o.hondo), largo: decimal(o.largo) };
      const afuera = o.desde === "afuera";
      return { nombre: afuera ? Tp("«{a}» entra de canto, y «{b}» se ranura desde afuera", v) : Tp("«{a}» entra de canto, y «{b}» se ranura desde adentro", v),
        pie: [afuera ? Tp("Muescas en «{a}»: {n}, de {hondo} mm de hondo. Ranuras en «{b}»: {n}, de {largo} mm, desde su orilla de afuera.", v)
          : Tp("Muescas en «{a}»: {n}, de {hondo} mm de hondo. Ranuras en «{b}»: {n}, de {largo} mm, desde su orilla de adentro.", v),
        ...(o.punta !== undefined ? [Tp("Al lado de cada muesca queda una punta de {punta} mm.", { punta: decimal(o.punta) })] : [])] };
    }
    if (o.clase === "ranura") {
      return { nombre: T("Una media ranura en cada una"),
        pie: [Tp("Una ranura hasta la mitad en cada pieza, en uno de los cruces: {la} mm en «{a}» y {lb} mm en «{b}». Con esas dos dejan de pisarse.",
          { a, b, la: decimal(o.largos[0]), lb: decimal(o.largos[1]) })] };
    }
    if (o.clase === "sin-encaje") {
      return { nombre: T("Solo se apoya"),
        pie: [Tp("Ese canto de «{a}» toca a «{b}» sin encaje. Es lo más simple de cortar, y las dos ya se sujetan con sus otros encajes.", { a, b })] };
    }
    if (o.clase === "espiga-corta") {
      return { nombre: T("Con una espiga corta"),
        pie: [Tp("Espigas en ese canto: {n}, de {largo} mm, con su caja en «{b}». Son más cortas que las de siempre, y dejan la pieza en su lugar al armar.",
          { b, n: o.cuantas, largo: decimal(o.largo) })] };
    }
    return { nombre: Tp("{n} piezas distintas", { n: o.en }),
      pie: [Tp("Las copias de «{a}» no se pueden cortar iguales: sus ranuras abren hacia lados distintos. Quedan como {n} piezas, iguales salvo en sus ranuras.", { a, n: o.en })] };
  }
  /** La manera que está marcada en un caso: la que la persona tocó, la que va en el diseño, o la única que hay. */
  const maneraMarcada = (g, c) => g.quiero[c.clave] || (g.elegidas || {})[c.clave] || (c.opciones.length === 1 ? c.opciones[0].id : "");
  /**
   * Cada manera de cada caso, dibujada en las piezas del caso y abierta en el aire: así se ve la muesca, la ranura o la
   * espiga. Las otras decisiones quedan como van en el diseño (o la primera de cada caso, si los encajes los dibujó la IA).
   * Se calcula una vez por diseño, al abrir: cada dibujo es una vuelta de TallaEncajes.poner.
   */
  function dibujarManeras(g) {
    const fijas = g.elegidas || Object.fromEntries(g.casos.map((c) => [c.clave, c.opciones[0].id]));
    const hechas = new Map(), vistas = {};
    for (const c of g.casos) {
      const suyas = c.opciones.map((o) => {
        const d = { ...fijas, [c.clave]: o.id }, k = JSON.stringify(d);
        let x = null;
        try {
          if (!hechas.has(k)) hechas.set(k, TallaEncajes.poner(g.base, d));
          x = hechas.get(k);
        } catch {
          x = { faltan: [{ frase: "no pude calcular los encajes: {detalle}", valores: { detalle: "error" } }] };
        }
        return { o, x, recorte: x.faltan.length ? null : TallaEncajes.recorte(x.receta, g.base, c.piezas) };
      });
      // Lo propio de cada manera (TallaEncajes.propio) da dos cosas. Las marcas: en cada tarjeta, lo que corta ESA manera,
      // con la línea más gruesa. El foco: el lugar que miran todas las tarjetas del caso, que es el mismo, y así se
      // comparan. Con una sola manera no hay con qué comparar: va el dibujo entero.
      let propio = { marcas: [], focos: [] };
      try { propio = TallaEncajes.propio(suyas.map((s) => s.recorte), g.base); } catch { /* va el dibujo entero */ }
      suyas.forEach((s, n) => {
        const foco = propio.focos[n] || {}, marcas = propio.marcas[n] || {};
        let svg = "";
        try {
          if (s.recorte) svg = TallaDibujo.svg(Cu.de(s.recorte), { abre: MANERA_ABRE, fijo: true, fino: MANERA_FINO, titulo: textoManera(c, s.o).nombre,
            ...(Object.keys(foco).length ? { forma: MANERA_FORMA, foco: (cu) => foco[cu.id] || null, marcas: (cu) => marcas[cu.id] || null } : {}) });
        } catch { svg = ""; }
        vistas[c.clave + "|" + s.o.id] = { svg, falta: s.x.faltan.length ? s.x.faltan[0] : null };
      });
    }
    g.vistas = vistas;
  }
  function tarjetaManera(i, c, o, g) {
    const v = (g.vistas || {})[c.clave + "|" + o.id] || {}, t = textoManera(c, o);
    const va = !!g.elegidas && g.elegidas[c.clave] === o.id, deIA = !!g.deLaIA && g.deLaIA[c.clave] === o.id;
    const marca = va ? (deIA ? T("Va en este diseño: la eligió tu IA.") : T("Va en este diseño: la elegiste tú."))
      : deIA ? T("Es la que había elegido tu IA.") : "";
    const pie = [...t.pie, ...(v.falta ? [T("Talla no la puede dibujar junto con las otras maneras de este diseño.")] : [])];
    return `<button type="button" class="opcion manera" data-manera="${i}:${esc(o.id)}" aria-pressed="${maneraMarcada(g, c) === o.id}"${
      v.falta || c.opciones.length < 2 ? " disabled" : ""}>
      <span class="opcion-dibujo" aria-hidden="true">${v.svg || ""}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(t.nombre)}</span>
      ${marca ? `<span class="opcion-pie manera-cual" data-sin-traducir>${esc(marca)}</span>` : ""}
      ${pie.map((x) => `<span class="opcion-pie" data-sin-traducir>${esc(x)}</span>`).join("")}</button>`;
  }
  /** ¿Lo marcado es distinto de lo que va en el diseño, y hay una manera marcada en cada caso? */
  function manerasListas(g) {
    const todas = g.casos.every((c) => maneraMarcada(g, c));
    return todas && g.casos.some((c) => maneraMarcada(g, c) !== (g.elegidas || {})[c.clave]);
  }
  /** El bloque de la propuesta: cerrado dice que hay algo que elegir; abierto muestra cada caso con sus maneras dibujadas. */
  function comoEncajan() {
    const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
    const elegibles = g ? g.casos.filter((c) => c.opciones.length > 1).length : 0;
    if (!g || !elegibles) return "";
    if (!g.abierto) {
      return `<div class="maneras"><p class="suave" data-sin-traducir>${esc(cuenta(elegibles, "En este diseño hay 1 encaje que se puede hacer de más de una manera.",
        "En este diseño hay {n} encajes que se pueden hacer de más de una manera."))} ${esc(g.elegidas ? T("Mira cuál va y cámbiala si quieres.")
        : T("Tu IA los dibujó a su manera. Si eliges tú, los dibuja Talla."))}</p>
        <button type="button" class="pz-boton" id="maneras-ver"${E.guardando ? " disabled" : ""}>Mira cómo encajan</button></div>`;
    }
    if (!g.vistas) return `<div class="maneras abierto"><p class="suave" role="status">Talla está dibujando cada manera…</p></div>`;
    const aviso = g.aviso && g.aviso.length ? `<div class="problemas" role="alert">
        <p>Con esas maneras los encajes no calzan. No se cambió nada:</p>
        <ul>${[...new Set(g.aviso.map(fraseMotor))].slice(0, 4).map((x) => `<li data-sin-traducir>${esc(x)}</li>`).join("")}</ul></div>` : "";
    return `<div class="maneras abierto">
      <p class="maneras-titulo">Cómo encajan</p>
      <p class="suave">Cada dibujo muestra de cerca las piezas de ese encaje, separadas. La línea gruesa es lo que corta esa manera.</p>
      ${g.casos.map((c, i) => `<div class="manera-caso" role="group" aria-label="${esc(tituloCaso(c))}" data-sin-traducir>
        <p>${esc(tituloCaso(c))}${c.opciones.length < 2 ? " " + esc(T("Talla sabe dibujarlo de una sola manera.")) : ""}</p>
        <div class="opciones">${c.opciones.map((o) => tarjetaManera(i, c, o, g)).join("")}</div></div>`).join("")}
      ${aviso}
      <p class="suave">Si cambias una, Talla dibuja los encajes de nuevo y tu IA escribe otra vez los pasos del armado. Lo demás no cambia, y puedes deshacerlo.</p>
      <div class="pz-pie">
        <button type="button" class="pz-boton pz-principal" id="maneras-usar"${manerasListas(g) && !E.guardando && !g.usando ? "" : " disabled"}>${
          g.usando ? "Talla está dibujando los encajes…" : "Usa estas maneras"}</button>
        <button type="button" class="pz-boton" id="maneras-cerrar"${g.usando ? " disabled" : ""}>Déjalo como está</button>
      </div></div>`;
  }
  /** Abre o cierra el bloque. Al abrir dibuja las maneras: son unas vueltas del motor, así que primero se dice. */
  function verManeras(abrir) {
    const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
    if (!g) return;
    g.abierto = abrir;
    g.quiero = {};
    g.aviso = null;
    pintar();
    if (abrir && !g.vistas) setTimeout(() => { dibujarManeras(g); if (encajesDe.get(E.propuesta) === g) { pintar(); aLaVista(".maneras"); } }, 30);
  }
  /** La persona marca una manera («caso:id»). Todavía no cambia nada: cambia con «Usa estas maneras». */
  function elegirManera(dato) {
    const g = E.propuesta ? encajesDe.get(E.propuesta) : null, [i, id] = String(dato).split(":");
    const c = g && g.casos[Number(i)];
    if (!c || !c.opciones.some((o) => o.id === id)) return;
    if ((g.elegidas || {})[c.clave] === id) delete g.quiero[c.clave];
    else g.quiero[c.clave] = id;
    g.aviso = null;
    pintar();
  }
  /**
   * «Usa estas maneras»: Talla dibuja los encajes con lo que marcó la persona, sobre la receta que dejaron las formas, y el
   * diseño sigue como cualquier diseño por etapas desde ahí: se revisa, y la IA escribe de nuevo los pasos del armado. Llega
   * como una propuesta más, con su paso atrás. Si con esas maneras no se puede dibujar o algo no calza, no cambia nada.
   */
  function usarManeras() {
    const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
    if (!g || E.pensando || E.etapas || E.guardando || !manerasListas(g)) return;
    const d = Object.fromEntries(g.casos.map((c) => [c.clave, maneraMarcada(g, c)]));
    const x = TallaEncajes.poner(g.base, d);
    if (x.faltan.length) return manerasNoCalzan(x.faltan, g);
    E.pidioCon = E.conTengo;
    E.enviado = g.datos;
    E.desde = Date.now();
    E.problemas = []; E.fallo = ""; E.negado = "";
    E.corrige = 0; E.manual = null; E.respaldo = null;
    // Desde los encajes: la idea y las formas son las del diseño. No se vuelve a una etapa anterior por su cuenta.
    E.etapas = { datos: g.datos, ahora: 2, hechas: g.hechas.slice(), repite: [0, 0, 0, 0], vuelve: TallaEtapas.VUELVE, conocidos: g.conocidos.slice(),
      falla: null, desde: Date.now(), porQueIA: null, idea: g.idea, rects: g.rects, intento: null, ejemplo: false, casos: null, perdido: null,
      vistos: null, deLaIA: g.deLaIA, maneras: g, vio: vistoDe.get(E.propuesta) || null, porVer: null };
    etapaLlega({ ok: true, etapa: "encajes", receta: x.receta, quien: "tu", espigas: x.espigas, ranuras: x.ranuras, decisiones: d, vistos: x.vistos });
  }
  /** Las maneras marcadas no sirven: el diseño queda como estaba, y el bloque dice por qué. */
  function manerasNoCalzan(problemas, de) {
    const g = de || (E.etapas && E.etapas.maneras);
    if (E.etapas && E.etapas.maneras) E.etapas = null;
    E.pensando = false;
    clearInterval(relojIA);
    if (g) g.aviso = problemas;
    toast("Con esas maneras los encajes no calzan. No se cambió nada.", { error: true });
    pintar();
    aLaVista(".maneras .problemas");
    return true;
  }

  const planes = new WeakMap();
  /** El plan de corte de una receta, con sus programas ya escritos y vueltos a leer. Una vez por receta y por máquina. */
  function planDe(r) {
    const tablas = E.conTengo && E.propuesta === r ? E.conTengo.filter((x) => x.que === "tabla") : [];
    const control = controlDe();
    const clave = superficie() + (TallaFresas.MAQUINA.areaMedida ? "|medida|" : "|nominal|") + TallaFresas.MAQUINA.margen + "|" + control + "|" + JSON.stringify(tablas);
    let c = planes.get(r);
    if (!c || c.clave !== clave) {
      const plan = TallaCorte.plan(r, tablas.length ? { tablas } : undefined);
      const programas = plan.programas.map((pr, k) => {
        // Lo que se simula es lo que se LEE del texto que va a la máquina, no lo que el motor quiso escribir.
        const texto = TallaCodigo.escribir(plan, k, r.id, control), leido = TallaCodigo.leer(texto);
        return { pr, nombre: TallaCodigo.nombre(r.id, pr, control), texto, leido, reloj: TallaCodigo.reloj(leido.movs), lineas: texto.split("\r\n").length - 1 };
      });
      c = { clave, plan, programas, control };
      planes.set(r, c);
    }
    return c;
  }
  function corteEstado(r) {
    // Lo que se dijo de un guardado vale para ese plan: con otro proyecto u otra superficie de corte, se parte de cero.
    const de = planDe(r);
    if (!E.corte || E.corte.de !== r || E.corte.plan !== de) {
      E.corte = { de: r, plan: de, sel: 0, guardando: false, guardado: null, fallo: "", problemas: [], vista: false,
        vec: { guardando: false, guardado: null, fallo: "", problemas: [], vista: false } };
    }
    return E.corte;
  }
  const decimal = (v) => String(Math.round(v * 10) / 10).replace(".", i18n.idioma === "en" ? "." : ",");
  const aReloj = (seg) => { const x = Math.max(0, Math.round(seg)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; };
  //: Lo que está haciendo la fresa, por tipo de trabajo. Frases enteras: cada una se traduce sola.
  const QUE_HACE = { contorno: "Cortando el contorno de {pieza}", interior: "Cortando un hueco de {pieza}", vaciado: "Cortando un hueco de {pieza}",
    ranura: "Cortando una ranura de {pieza}", taladro: "Haciendo los agujeros de {pieza}", avellanado: "Haciendo los agujeros de {pieza}",
    grabado: "Grabando {pieza}" };
  const VELOCIDADES = [1, 10, 60, 240];
  let simLienzo = null, sim = null, simDe = null, simVel = 60;
  function simCrear() {
    if (!sim) {
      simLienzo = document.createElement("canvas");
      simLienzo.className = "sim";
      simLienzo.setAttribute("role", "img");
      simLienzo.setAttribute("data-sin-traducir", "");       // su rótulo ya llega traducido (lo pone simCrear en cada pintado)
      sim = TallaSimulacion.crear(simLienzo);
      sim.velocidad(simVel);
      sim.alCambiar(simMarca);
    }
    simLienzo.setAttribute("aria-label", T("Simulación del corte, vista desde arriba"));
    return simLienzo;
  }
  /** Deja en el simulador el programa elegido. Se llama después de cada pintado, con el lienzo ya en el DOM. */
  function simAlDia() {
    const r = mirando();
    if (!r || !sim) return;
    const c = planDe(r), e = corteEstado(r), p = c.programas[e.sel] || null;
    if (simDe !== p) {
      simDe = p;
      const h = p ? c.plan.hojas[p.pr.hoja] : null;
      sim.poner(p ? { ancho: h.ancho, largo: h.largo, grueso: h.grueso || c.plan.grueso, diametro: p.pr.datos.diametro, esV: p.pr.datos.esV,
        piezas: h.puestas.map((q) => ({ contorno: q.contorno, huecos: q.huecos })), movs: p.leido.movs, reloj: p.reloj } : null);
    } else sim.pedir();
    simMarca();
  }
  /** Los controles de la simulación al día (la barra, el reloj, el botón y lo que hace la fresa), sin repintar. */
  function simMarca() {
    if (!sim || E.vista !== "corte") return;
    const s = sim.estado(), p = simDe, r = mirando();
    const barra = document.getElementById("sim-recorrido"), reloj = document.getElementById("sim-tiempo"),
      boton = document.getElementById("sim-tocar"), rotulo = document.getElementById("sim-rotulo");
    const fin = s.t >= s.total - 1e-6;
    if (barra) barra.value = String(s.total ? Math.round(s.t / s.total * 1000) : 0);
    if (reloj) reloj.textContent = `${aReloj(s.t)} / ${aReloj(s.total)}`;
    if (boton) boton.textContent = T(s.corre ? "Pausa" : fin || s.t <= 0 ? "Míralo cortar" : "Sigue");
    if (!rotulo) return;
    if (!p || !r) { rotulo.textContent = ""; return; }
    if (fin) { rotulo.textContent = T("Así queda el paño cuando este programa termina."); return; }
    let m = null;
    for (const x of p.pr.marcas) { if (x.i <= s.i + 1) m = x; else break; }
    if (!m) { rotulo.textContent = T("La fresa sube y parte el husillo."); return; }
    const pz = r.piezas.find((x) => x.id === m.pieza);
    rotulo.textContent = Tp(QUE_HACE[m.tipo] || "Cortando {pieza}", { pieza: pz && pz.cantidad > 1 ? `${m.pieza} ${m.copia + 1}` : m.pieza });
  }
  function corte() {
    const r = mirando();
    if (!r) return "";
    const c = planDe(r), plan = c.plan, e = corteEstado(r), ctl = TallaCodigo.CONTROLES[c.control];
    if (e.sel >= c.programas.length) e.sel = 0;
    // Lo que bloquea el código no es solo el plan de corte: un proyecto que no se arma o que no aguanta tampoco sale a la
    // máquina. Un borrador guardado con cosas pendientes se puede mirar y corregir, pero no cortar.
    const malos = [...pendientes(r).fuera, ...agrupar(plan.problemas.filter((p) => p.gravedad === "bloquea"))];
    const faltaSup = plan.problemas.some((p) => p.clave === "superficie");
    const elegido = c.programas[e.sel];
    // Con varios materiales, cada paño es de uno solo y lo dice: la plancha que va en la máquina cambia de un paño a otro.
    const deQue = (h, sola) => (TallaGeo.variosMateriales(r) && h && h.material
      ? (sola ? alta(materialEnFrase(h.material, h.grueso)) : materialEnFrase(h.material, h.grueso)) + " · " : "");
    const panos = plan.hojas.map((h, i) => {
      const trazos = h.puestas.map((q) => trazo(q.contorno, 1) + q.huecos.map((hu) => trazo(hu, 1)).join("")).join("");
      const ocupa = Math.round(h.puestas.reduce((s, q) => s + Math.abs(TallaCorte._geo.area2(q.contorno)), 0) / (h.ancho * h.largo) * 100);
      return `<li class="corte-pano${elegido && elegido.pr.hoja === i ? " elegido" : ""}">
        <svg viewBox="-4 ${-h.largo - 4} ${h.ancho + 8} ${h.largo + 8}" aria-hidden="true"><g transform="scale(1 -1)">
          <rect width="${h.ancho}" height="${h.largo}"/><path d="${trazos}"/></g></svg>
        <span><strong data-sin-traducir>${esc(Tp("Paño {n} de {de}", { n: i + 1, de: plan.hojas.length }))}</strong>
          <span data-sin-traducir>${esc(deQue(h, true))}${esc(Tp("{a} × {b} mm", { a: decimal(h.ancho), b: decimal(h.largo) }))} · ${esc(cuenta(h.puestas.length, "1 pieza", "{n} piezas"))} · ${esc(Tp("ocupan el {n} %", { n: ocupa }))}</span></span></li>`;
    }).join("");
    const trozar = plan.hojas.find((h) => h.panos > 1);
    const programas = c.programas.map((p, k) => `<li><button type="button" class="corte-programa" data-programa="${k}" aria-pressed="${k === e.sel}">
        <span class="corte-n" data-sin-traducir>${k + 1}</span>
        <span class="corte-que"><strong data-sin-traducir>${esc(fraseMotor(TallaFresas.nombre(p.pr.fresa)))}</strong>
          <span data-sin-traducir>${esc(Tp("Paño {n}", { n: p.pr.hoja + 1 }))} · ${esc(deQue(plan.hojas[p.pr.hoja]))}${esc(Tp("{n} min", { n: decimal(p.pr.tiempo) }))}${
            p.pr.puentes ? " · " + esc(cuenta(p.pr.puentes, "1 puente", "{n} puentes")) : ""}</span></span></button></li>`).join("");
    const detalle = elegido ? `<p class="suave corte-detalle" data-sin-traducir>${esc(Tp("El husillo va a {rpm} vueltas por minuto y la fresa avanza a {a} mm por minuto. Son {n} líneas de código.",
      { rpm: elegido.pr.datos.rpm, a: elegido.pr.datos.avance, n: elegido.lineas }))}</p>
      <details class="corte-codigo"><summary>Mira el código de este programa</summary>
        <pre data-sin-traducir>${esc(elegido.texto.split("\r\n").slice(0, 36).join("\n"))}\n…</pre></details>` : "";
    const total = c.programas.reduce((x, p) => x + p.pr.tiempo, 0);
    const estado = malos.length
      ? `<div class="corte-malos"><p>Este proyecto todavía no se puede pasar a código:</p>
          <ul>${malos.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseJunta(p))}</li>`).join("")}</ul>
          ${faltaSup ? `<button type="button" class="pz-boton" id="corte-ajustes">Anota la superficie de corte</button>` : ""}</div>`
      : E.propuesta ? `<p class="suave">Guarda primero el proyecto. El código se escribe de un proyecto guardado.</p>`
        : e.guardado ? `<div class="corte-listo"><p class="aviso-bueno">El código pasó la revisión y quedó guardado en tu computador.</p>
            <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta)}</code>
              <button type="button" class="pz-boton pz-principal" id="corte-abrir">Abre la carpeta</button>
              <button type="button" class="pz-boton" id="corte-copiar">Copia la ruta</button></p>
            <ul>${e.guardado.archivos.map((a) => `<li data-sin-traducir>${esc(a.nombre)}</li>`).join("")}</ul>
            <p class="suave" data-sin-traducir>${esc(Tp("Al lado quedó {leeme}: dice en qué orden van los programas y qué hacer antes de cada uno. Lleva la carpeta entera al computador de la máquina.",
              { leeme: e.guardado.leeme }))}</p></div>`
          : e.vista ? `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el código queda en una carpeta de tu computador, con un archivo que explica el orden.</p>`
            : e.fallo ? `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p>
                <ul>${e.problemas.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : "";
    return `<div class="ficha corte">
      <p class="rotulo">Corte</p>
      <h2>Del diseño a la máquina</h2>
      <p class="suave" data-sin-traducir>${esc(Tp("Talla acomoda las piezas en el material, calcula por dónde pasa la fresa y escribe el código G para {control}. Míralo cortar aquí antes de gastar una tabla.", { control: ctl.nombre }))}</p>
      <p class="suave">El control de tu máquina se elige en Ajustes, en «Tu máquina».</p>
      ${plan.hojas.length ? `<h3>1 · El material</h3>
      <ul class="corte-panos">${panos}</ul>
      ${trozar ? `<p class="suave" data-sin-traducir>${esc(Tp("Tu plancha de {a} × {b} mm no entra entera en la máquina. Corta con sierra un paño de cada medida que sale aquí. Lo que sobra queda para otro proyecto.",
        { a: decimal(trozar.tabla[0]), b: decimal(trozar.tabla[1]) }))}</p>` : ""}
      <h3>2 · Los programas, en orden</h3>
      <ol class="corte-programas">${programas}</ol>
      <p class="suave" data-sin-traducir>${esc(cuenta(c.programas.length, "Es 1 programa.", "Son {n} programas: uno por paño y por fresa, porque la máquina no cambia de fresa sola.")
        + " " + Tp("En total, unos {n} min de máquina.", { n: decimal(total) }))}</p>
      ${detalle}
      <h3>3 · Antes de cortar</h3>
      <ol class="corte-antes">
        <li>Sujeta el paño bien plano sobre una tabla de sacrificio. Las prensas van fuera de donde pasa la fresa.</li>
        <li>Pon el cero en la esquina de adelante a la izquierda del paño (X0 Y0) y arriba del material (Z0).</li>
        <li>La primera vez, corre el programa en el aire: con el cero de Z 30 mm sobre el material.</li>
        <li>La partida la aprietas tú. Talla no mueve la máquina.</li>
        <li>Al terminar, cada pieza sigue tomada de la tabla por unos puentes delgados, para que no salte. Córtalos con un formón o una sierra y lija.</li>
      </ol>
      <p class="aviso-malo">Estos números salen de tablas y nadie los ha probado en tu máquina. Si la fresa chilla o quema, para y baja el avance.</p>
      ${ctl.nuevo ? `<p class="aviso-malo" id="corte-sin-probar" data-sin-traducir>${esc(Tp("Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con {control}. Córrelo primero en el aire.", { control: ctl.nombre }))}</p>` : ""}` : ""}
      <div class="corte-guardar">
        <div class="fila-botones">
          <button type="button" class="pz-boton pz-principal" id="corte-guardar"${
            malos.length || E.propuesta || e.guardando || !c.programas.length ? " disabled" : ""}>${e.guardando ? "Revisando y guardando…" : "Guarda el código"}</button>
          ${E.propuesta || e.guardado ? "" : `<button type="button" class="pz-boton" id="corte-carpeta">Abre la carpeta del proyecto</button>`}
        </div>
        ${estado}
      </div>
      <p class="suave corte-pie">Antes de guardar, un revisor aparte lee el código línea por línea: que la fresa no salga del paño, que no baje más que el material y que nunca viaje rápido tocándolo. No puede revisar tus prensas ni tu cero.</p>
      ${plan.hojas.length ? vectoresBloque(r, e, malos) : ""}
    </div>`;
  }
  //: Lo más que pesan los DXF y SVG que se mandan a guardar de una vez (lo que deja pasar bin/vectores.py, con aire).
  const VECTORES_MAX = 4400000;
  /** Los DXF y SVG, para quien arma el código con otro programa: lo mismo que se ve arriba, en milímetros y por capas. */
  function vectoresBloque(r, e, malos) {
    const v = e.vec;
    const estado = malos.length ? `<p class="suave">Se guardan cuando el proyecto se puede cortar, igual que el código.</p>`
      : E.propuesta ? ""
        : v.guardado ? `<div class="corte-listo"><p class="aviso-bueno">Los archivos pasaron la revisión y quedaron guardados en tu computador.</p>
            <p class="corte-ruta"><code data-sin-traducir>${esc(v.guardado.carpeta)}</code>
              <button type="button" class="pz-boton pz-principal" id="vectores-abrir">Abre la carpeta</button></p>
            <ul>${v.guardado.archivos.map((a) => `<li data-sin-traducir>${esc(a.nombre)}</li>`).join("")}</ul>
            <p class="suave" data-sin-traducir>${esc(Tp("Al lado quedó {leeme}: dice qué es cada capa y lo que tu programa tiene que poner.", { leeme: v.guardado.leeme }))}</p></div>`
          : v.vista ? `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el DXF y el SVG quedan en la carpeta del proyecto.</p>`
            : v.fallo ? `<div class="corte-malos"><p data-sin-traducir>${esc(T(v.fallo))}</p>
                <ul>${v.problemas.slice(0, 6).map((p) => `<li data-sin-traducir>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : "";
    return `<div class="corte-vectores" id="corte-vectores">
        <h3>¿Armas el código con otro programa?</h3>
        <p class="suave">Talla también entrega las piezas en DXF y en SVG: un par de archivos por paño, acomodadas igual que aquí, en milímetros y con una capa por tipo de corte.</p>
        <p class="aviso-malo">El código que escriba otro programa no pasa por el revisor de Talla. Ponle al menos 2 puentes a cada pieza y córrelo primero en el aire.</p>
        <div class="fila-botones">
          <button type="button" class="pz-boton" id="vectores-guardar"${malos.length || E.propuesta || v.guardando ? " disabled" : ""}>${v.guardando ? "Revisando y guardando…" : "Guarda en DXF y SVG"}</button>
        </div>
        ${estado}
      </div>`;
  }
  /** Un clic en la pestaña del corte o en la simulación. true si era de ellas. */
  function corteClic(b) {
    const r = mirando();
    if (!r || E.vista !== "corte") return false;
    const e = corteEstado(r), d = b.dataset;
    if (d.programa !== undefined) { e.sel = Number(d.programa) || 0; pintar(); return true; }
    if (b.id === "sim-tocar") { if (sim) { if (sim.estado().corre) sim.pausar(); else sim.tocar(); } return true; }
    if (d.simVel) {
      simVel = VELOCIDADES.includes(Number(d.simVel)) ? Number(d.simVel) : 60;
      if (sim) sim.velocidad(simVel);
      for (const x of raiz.querySelectorAll("[data-sim-vel]")) x.setAttribute("aria-pressed", String(x === b));
      return true;
    }
    if (b.id === "corte-ajustes") { E.ajustes = true; pintar(); return true; }
    // La carpeta donde quedó el código, abierta en el explorador de archivos con su LEEME marcado.
    if (b.id === "corte-abrir" || b.id === "corte-carpeta") { host.enviar("carpetaAbrir", { id: r.id, que: "carpeta" }); return true; }
    if (b.id === "corte-copiar") {
      // En la app, el host responde «copiado» y ahí se avisa; la vista previa copia y no responde, así que se avisa aquí.
      if (e.guardado) { host.enviar("copiar", { texto: e.guardado.carpeta }); if (ES_VISTA) toast("Ruta copiada."); }
      return true;
    }
    if (b.id === "vectores-abrir") { host.enviar("carpetaAbrir", { id: r.id, que: "vectores" }); return true; }
    if (b.id === "vectores-guardar") {
      const c = planDe(r), v = e.vec;
      if (v.guardando || E.propuesta || c.plan.problemas.length || pendientes(r).fuera.length) return true;
      const archivos = TallaVectores.archivos(c.plan, r, i18n.idioma === "en" ? "en" : "es").map(({ nombre, texto }) => ({ nombre, texto }));
      const texto = JSON.stringify(archivos);
      Object.assign(v, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
      if (!archivos.length) v.fallo = "No pude escribir los archivos de este proyecto.";
      else if (texto.length > VECTORES_MAX) v.fallo = "Los archivos de este proyecto son demasiado grandes para guardarlos de una vez.";
      else { v.guardando = true; host.enviar("vectoresGuardar", { receta: JSON.stringify(r), archivos: texto }); }
      pintar();
      return true;
    }
    if (b.id === "corte-guardar") {
      const c = planDe(r);
      if (e.guardando || E.propuesta || !c.programas.length || c.plan.problemas.length || pendientes(r).fuera.length) return true;
      Object.assign(e, { guardando: true, guardado: null, fallo: "", problemas: [], vista: false });
      pintar();
      host.enviar("codigoGuardar", { receta: JSON.stringify(r),
        programas: JSON.stringify(c.programas.map((p) => ({ nombre: p.nombre, texto: p.texto }))) });
      return true;
    }
    return false;
  }

  // ── El presupuesto: cuánto cobrar, y la hoja para el cliente ──
  //
  // La cuenta la saca ui/motor/presupuesto.js con el material y el tiempo del plan de corte y con los valores del taller.
  // El PDF lo escribe la app (bin/presupuesto.py), que vuelve a sumar antes de escribir nada. Las tarifas quedan en la
  // config de este computador. Lo de cada proyecto (cliente, minutos, otros) vive solo mientras la app está abierta, y en el PDF.
  const cobros = new Map();
  //: Lo más que pesa lo que se manda a guardar. Si el dibujo de un proyecto enorme no cabe, el PDF sale con un dibujo menos.
  const COBRO_MAX = 3800000;
  const tarifas = () => E.tarifas || (E.tarifas = TallaPresupuesto.leer(E.config.presupuesto || ""));
  const plata = (n) => TallaPresupuesto.plata(n, tarifas().moneda, i18n.idioma);
  function duraTexto(min) {
    const d = TallaPresupuesto.duracion(min);
    return d.horas && d.minutos ? Tp("{h} h {m} min", { h: d.horas, m: d.minutos }) : d.horas ? Tp("{h} h", { h: d.horas }) : Tp("{n} min", { n: d.minutos });
  }
  function cobroEstado(r) {
    let e = cobros.get(r.id);
    if (!e) {
      // `planchas` y `minMaquina` en null siguen lo que calcula Talla; con algo escrito, vale lo escrito.
      e = { planchas: null, minMaquina: null, minMano: "", otros: "", otrosTexto: "", cliente: "", guardando: false, guardado: null, fallo: "", vista: false };
      cobros.set(r.id, e);
    }
    const plan = planDe(r).plan;
    e.tiempo = TallaPresupuesto.tiempo(plan);
    e.sugiere = { planchas: TallaPresupuesto.planchas(plan), minMaquina: e.tiempo.sugerido, materiales: TallaPresupuesto.porMaterial(plan) };
    e.planchasDe = e.planchasDe || {};
    return e;
  }
  /**
   * Con varios materiales, una línea por material: las planchas del plan de corte (o las que escribió la persona) y el
   * valor de cada una, que se recuerda por material y grueso. Con uno solo, null: va la línea de siempre.
   */
  function cobroMateriales(r, e, tf) {
    if (!TallaGeo.variosMateriales(r)) return null;
    const P = TallaPresupuesto;
    return TallaGeo.materiales(r).slice(0, P.MATERIALES).map((m) => {
      const clave = P.clavePlancha(m.tipo, m.grueso), s = e.sugiere.materiales.find((x) => P.clavePlancha(x.tipo, x.grueso) === clave);
      const sugiere = s ? s.planchas : 0;
      return { tipo: m.tipo, grueso: m.grueso, clave, sugiere, planchas: e.planchasDe[clave] == null ? sugiere : e.planchasDe[clave],
        valorPlancha: tf.planchas[clave] || 0 };
    });
  }
  function cobroCuenta(r) {
    const e = cobroEstado(r), tf = tarifas(), ms = cobroMateriales(r, e, tf);
    return TallaPresupuesto.calcular({ ...(ms ? { materiales: ms } : {}),
      planchas: e.planchas == null ? e.sugiere.planchas : e.planchas,
      valorPlancha: tf.planchas[TallaPresupuesto.clavePlancha(r.material.tipo, r.material.grueso)] || 0,
      minMaquina: e.minMaquina == null ? e.sugiere.minMaquina : e.minMaquina, horaMaquina: tf.horaMaquina,
      minMano: e.minMano, horaMano: tf.horaMano, otros: e.otros });
  }
  /** Lo que el proyecto lleva y no es plancha: herrajes, barras, pegamento. Para no olvidarlo al cobrar, y para el PDF. */
  const cobroLleva = (r) => TallaLista.de(r).compra.filter((x) => x.cuanto > 0 && x.unidad !== "plancha").map((x) => `${x.cuanto} × ${baja(fraseMotor(x.que))}`);
  /** Lo que se dice bajo el botón: dónde quedó el PDF, por qué no se pudo o qué falta. */
  function cobroDice(r) {
    const e = cobroEstado(r);
    if (E.propuesta) return `<p class="suave">Guarda primero el proyecto. El presupuesto se hace de un proyecto guardado.</p>`;
    if (e.guardado) {
      const barra = e.guardado.carpeta.includes("\\") ? "\\" : "/";
      return `<div class="corte-listo"><p class="aviso-bueno">El presupuesto quedó guardado en PDF en tu computador.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta + barra + e.guardado.archivo)}</code></p>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="cobro-abrir">Abre el PDF</button>
          <button type="button" class="pz-boton" id="cobro-carpeta">Abre la carpeta</button></div></div>`;
    }
    if (e.vista) return `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el presupuesto queda en PDF en la carpeta del proyecto, listo para mandarlo.</p>`;
    if (e.fallo) return `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p></div>`;
    return cobroCuenta(r).total ? "" : `<p class="suave">Anota al menos un valor para sacar la cuenta.</p>`;
  }
  function cobro() {
    const r = mirando();
    if (!r) return "";
    const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), m = r.material, cu = cobroCuenta(r), ms = cobroMateriales(r, e, tf);
    const monto = (k, de) => {
      const l = cu.lineas.find((x) => x.clave === k && (!de || (x.tipo === de.tipo && x.grueso === de.grueso)));
      return esc(l ? plata(l.monto) : "—");
    };
    const campo = (id, rotulo, valor, modo, max) => `<label class="pz-campo"><span>${rotulo}</span><input id="cobro-${id}" type="text"
      inputmode="${modo || "decimal"}" autocomplete="off" maxlength="${max || 14}" value="${esc(String(valor ?? ""))}" data-sin-traducir></label>`;
    const numero = (n) => (n ? String(n) : "");
    const linea = (clave, titulo, dice, campos, de, i) => `<div class="cobro-linea">
        <div class="cobro-cabeza"><strong>${titulo}</strong><output class="cobro-monto" id="cobro-monto-${clave}${de ? "-" + i : ""}" data-sin-traducir>${monto(clave, de)}</output></div>
        <p class="cobro-dice" data-sin-traducir>${esc(dice)}</p>
        <div class="cobro-campos">${campos}</div></div>`;
    const deMaterial = `${T(MATERIAL[m.tipo] || m.tipo)} ${Tp("de {n} mm", { n: m.grueso })}. `
      + (e.sugiere.planchas ? cuenta(e.sugiere.planchas, "El plan de corte ocupa 1 plancha.", "El plan de corte ocupa {n} planchas.")
        : T("Talla todavía no puede acomodar las piezas de este proyecto. Anota tú las planchas."));
    const t = e.tiempo, noPasa = planDe(r).plan.problemas.some((p) => p.gravedad === "bloquea" && p.clave !== "superficie");
    const deMaquina = (!t.programas ? T("Talla todavía no puede calcular el corte de este proyecto. Anota tú los minutos.")
      : t.programas === 1 ? Tp("Talla calcula {t} de corte en 1 programa y suma {p} min para sujetar el paño, poner la fresa y el cero.", { t: duraTexto(t.corte), p: P.PREPARA })
        : Tp("Talla calcula {t} de corte en {n} programas y suma {p} min por programa para sujetar el paño, poner la fresa y el cero.", { t: duraTexto(t.corte), n: t.programas, p: P.PREPARA }))
      + (t.programas && noPasa ? " " + T("Este proyecto todavía no se puede pasar a código: ese tiempo puede cambiar.") : "");
    const lleva = cobroLleva(r);
    const deOtros = lleva.length ? Tp("Herrajes, pintura, despacho. Este proyecto lleva: {cosas}.", { cosas: lleva.join("; ") }) : T("Herrajes, pintura, despacho o lo que falte.");
    return `<div class="ficha cobro">
      <p class="rotulo">Presupuesto</p>
      <h2>Cuánto cobrar por esto</h2>
      <p class="suave">Talla pone el material y el tiempo de máquina. Los valores los pones tú y quedan guardados en este computador.</p>
      <h3>1 · La cuenta</h3>
      ${ms ? ms.map((x, i) => linea("material", `<span data-sin-traducir>${esc(Tp("Material: {material}", { material: materialEnFrase(x.tipo, x.grueso) }))}</span>`,
          x.sugiere ? cuenta(x.sugiere, "El plan de corte ocupa 1 plancha.", "El plan de corte ocupa {n} planchas.")
            : T("Talla todavía no puede acomodar las piezas de este proyecto. Anota tú las planchas."),
          campo("planchas-" + i, "Planchas", e.planchasDe[x.clave] == null ? numero(x.sugiere) : e.planchasDe[x.clave])
          + campo("valorPlancha-" + i, "Valor de cada una", numero(x.valorPlancha)), x, i)).join("")
        : linea("material", "Material", deMaterial, campo("planchas", "Planchas", e.planchas == null ? numero(e.sugiere.planchas) : e.planchas)
        + campo("valorPlancha", "Valor de cada una", numero(tf.planchas[P.clavePlancha(m.tipo, m.grueso)])))}
      ${linea("maquina", "Máquina", deMaquina, campo("minMaquina", "Minutos", e.minMaquina == null ? numero(e.sugiere.minMaquina) : e.minMaquina, "numeric")
        + campo("horaMaquina", "Valor por hora", numero(tf.horaMaquina)))}
      ${linea("mano", "Trabajo a mano", T("Armar, lijar y terminar. Talla no lo calcula: anota lo que demoras."), campo("minMano", "Minutos", e.minMano, "numeric")
        + campo("horaMano", "Valor por hora", numero(tf.horaMano)))}
      ${linea("otros", "Otros", deOtros, campo("otrosTexto", "Qué es", e.otrosTexto, "text", P.LARGOS.otros) + campo("otros", "Monto", e.otros))}
      <div class="cobro-total"><span>Total</span><output id="cobro-total" data-sin-traducir>${esc(plata(cu.total))}</output></div>
      <p class="aviso-malo">El tiempo de máquina es un cálculo de Talla, no una medición: nadie ha cortado todavía este proyecto. Deja un margen hasta que lo cortes una vez.</p>
      <h3>2 · La hoja para tu cliente</h3>
      <div class="medidas dos">${campo("cliente", "Para quién (opcional)", e.cliente, "text", P.LARGOS.cliente)
        + campo("taller", "Tu taller (opcional)", tf.taller, "text", P.LARGOS.taller)
        + campo("validez", "Vale por (días)", String(tf.validez), "numeric", 3) + campo("moneda", "Signo de la moneda", tf.moneda, "text", P.LARGOS.moneda)}</div>
      <label class="pz-campo"><span>Nota al pie (opcional)</span><textarea id="cobro-nota" maxlength="${P.LARGOS.nota}" rows="2" data-sin-traducir>${esc(tf.nota)}</textarea></label>
      <label class="cobro-marca"><input type="checkbox" id="cobro-detalle"${tf.detalle ? " checked" : ""}>
        <span>Muestra la cuenta línea por línea. Sin esto, tu cliente ve solo el total.</span></label>
      <p class="suave">El PDF lleva el dibujo del proyecto armado y abierto, sus medidas, el material, las piezas y el total. El nombre de tu cliente no se guarda: va solo al PDF.</p>
      <div class="corte-guardar">
        <button type="button" class="pz-boton pz-principal" id="cobro-guardar"${!cu.total || E.propuesta || e.guardando ? " disabled" : ""}>${
          e.guardando ? "Armando el PDF…" : "Guarda el presupuesto en PDF"}</button>
        <div id="cobro-dice">${cobroDice(r)}</div>
      </div>
    </div>`;
  }
  /** La cuenta al día (cada monto, el total, el botón y lo que se dice debajo), sin repintar: al teclear se perdería el foco. */
  function cobroMarca() {
    const r = mirando();
    if (!r || E.vista !== "precio") return;
    const cu = cobroCuenta(r), e = cobroEstado(r);
    for (const k of ["material", "maquina", "mano", "otros"]) {
      const el = document.getElementById("cobro-monto-" + k), l = cu.lineas.find((x) => x.clave === k);
      if (el) el.textContent = l ? plata(l.monto) : "—";
    }
    (cobroMateriales(r, e, tarifas()) || []).forEach((x, i) => {
      const el = document.getElementById("cobro-monto-material-" + i);
      const l = cu.lineas.find((y) => y.clave === "material" && y.tipo === x.tipo && y.grueso === x.grueso);
      if (el) el.textContent = l ? plata(l.monto) : "—";
    });
    const total = document.getElementById("cobro-total"), boton = document.getElementById("cobro-guardar"), dice = document.getElementById("cobro-dice");
    if (total) total.textContent = plata(cu.total);
    if (boton) boton.disabled = !cu.total || !!E.propuesta || e.guardando;
    if (dice) { dice.innerHTML = cobroDice(r); i18n.traducirDOM(dice); }
  }
  /** Algo se escribió en un casillero del presupuesto. `alSoltar`: ya salió del casillero, y ahí se guardan las tarifas. */
  function cobroEscribe(el, alSoltar) {
    const r = mirando();
    if (!r || E.vista !== "precio") return;
    const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), k = el.id.slice(6), v = el.value;
    // Con varios materiales, «planchas-1» y «valorPlancha-1» son los del segundo material.
    const mi = /^(planchas|valorPlancha)-(\d+)$/.exec(k), mx = mi ? (cobroMateriales(r, e, tf) || [])[Number(mi[2])] : null;
    if (mi && !mx) return;
    let esTarifa = true, vacio = false;
    if (mi && mi[1] === "planchas") { e.planchasDe[mx.clave] = v.trim() === "" ? null : v; esTarifa = false; vacio = v.trim() === ""; }
    else if (mi) {
      const n = P.numero(v);
      delete tf.planchas[mx.clave];        // se vuelve a poner al final: se recuerdan los últimos que se usaron
      if (n) tf.planchas[mx.clave] = n;
    } else if (k === "planchas" || k === "minMaquina") { e[k] = v.trim() === "" ? null : v; esTarifa = false; }
    else if (k === "minMano" || k === "otros" || k === "otrosTexto" || k === "cliente") { e[k] = v; esTarifa = false; }
    else if (k === "valorPlancha") {
      const clave = P.clavePlancha(r.material.tipo, r.material.grueso), n = P.numero(v);
      delete tf.planchas[clave];            // se vuelve a poner al final: se recuerdan los últimos que se usaron
      if (n) tf.planchas[clave] = n;
    } else if (k === "horaMaquina" || k === "horaMano") tf[k] = P.numero(v);
    else if (k === "taller" || k === "nota") tf[k] = v.slice(0, P.LARGOS[k]);
    else if (k === "moneda") tf.moneda = v.trim().slice(0, P.LARGOS.moneda);
    else if (k === "validez") tf.validez = Math.min(P.DIAS, Math.round(P.numero(v, P.DIAS)));
    else if (k === "detalle") tf.detalle = !!el.checked;
    else return;
    // Lo guardado ya no es lo que está en pantalla: se deja de anunciar.
    if (e.guardado || e.fallo || e.vista) Object.assign(e, { guardado: null, fallo: "", vista: false });
    cobroMarca();
    if (!alSoltar) return;
    if (esTarifa) {
      E.tarifas = P.leer(P.escribir(tf));       // limpias, como van a quedar guardadas
      E.config.presupuesto = P.escribir(E.tarifas);
      host.enviar("config", { presupuesto: E.config.presupuesto });
    }
    // Un casillero que quedó vacío vuelve a lo que calcula Talla, y la moneda vacía a su signo de siempre.
    if ((!esTarifa && (mi ? vacio : e[k] == null)) || (k === "moneda" && !v.trim())) pintar();
  }
  /** Lo que va al PDF, ya en palabras y en el idioma de la interfaz. La app lo revisa todo de nuevo antes de escribir. */
  function cobroDatos(r) {
    const P = TallaPresupuesto, e = cobroEstado(r), tf = tarifas(), m = r.material, cu = cobroCuenta(r);
    const cuerpos = TallaCuerpos.de(r);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const c of cuerpos) {
      const k = TallaCuerpos.caja(c);
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); }
    }
    const material = TallaGeo.materiales(r).map((x, i) => (i ? materialEnFrase(x.tipo, x.grueso)
      : `${T(MATERIAL[x.tipo] || x.tipo)} ${Tp("de {n} mm", { n: x.grueso })}`)).join(", ");
    const dice = {
      // «MDF» sigue en mayúsculas y «Terciado» baja: se mira el nombre del material, no la frase entera. Con varios
      // materiales, cada línea dice el suyo.
      material: (l) => Tp("Material: {material}", { material: l && l.tipo ? materialEnFrase(l.tipo, l.grueso)
        : `${baja(T(MATERIAL[m.tipo] || m.tipo))} ${Tp("de {n} mm", { n: m.grueso })}` }),
      maquina: (l) => Tp("Corte en la CNC: {tiempo}", { tiempo: duraTexto(l.cantidad) }),
      mano: (l) => Tp("Trabajo a mano: {tiempo}", { tiempo: duraTexto(l.cantidad) }),
      otros: () => P.texto(e.otrosTexto, P.LARGOS.otros) || T("Otros"),
    };
    const datos = {
      nombre: suyo(r.nombre) || r.id, cliente: P.texto(e.cliente, P.LARGOS.cliente), taller: tf.taller, nota: tf.nota, moneda: tf.moneda,
      validez: tf.validez, detalle: tf.detalle,
      hechos: [
        [T("Qué es"), T(UNO[r.categoria] || r.categoria)],
        ...(max.every(Number.isFinite) ? [[T("Medidas"), Tp("{a} × {b} × {c} mm de ancho, fondo y alto",
          { a: Math.round(max[0] - min[0]), b: Math.round(max[1] - min[1]), c: Math.round(max[2] - min[2]) })]] : []),
        [T("Material"), material], [T("Unión"), T(UNION[r.union] || r.union)],
        [T("Piezas"), cuenta(r.piezas.reduce((a, p) => a + p.cantidad, 0), "1 pieza", "{n} piezas")],
        ...(r.estilo ? [[T("Estilo"), T(ESTILO[r.estilo] || r.estilo)]] : []),
      ],
      lineas: cu.lineas.map((l) => ({ texto: dice[l.clave](l), monto: l.monto })), total: cu.total,
      piezas: r.piezas.map((p) => {
        const k = TallaGeo.caja(TallaGeo.leerContorno(p.contorno));
        // El id de la pieza es lo único que la receta trae de nombre: «lateral-izquierdo» se lee «Lateral izquierdo».
        return { nombre: alta(String(p.id).replace(/-/g, " ")), cantidad: p.cantidad, ancho: Math.round(k.ancho * 10) / 10, alto: Math.round(k.alto * 10) / 10, grueso: m.grueso };
      }),
      lleva: cobroLleva(r),
    };
    const figuras = [TallaDibujo.figura(cuerpos, {}), TallaDibujo.figura(cuerpos, { abre: 1 })].filter(Boolean);
    let texto = JSON.stringify({ ...datos, figuras });
    while (texto.length > COBRO_MAX && figuras.length) { figuras.pop(); texto = JSON.stringify({ ...datos, figuras }); }
    return texto;
  }
  /** Un clic en la pestaña del presupuesto. true si era de ella. */
  function cobroClic(b) {
    const r = mirando();
    if (!r || E.vista !== "precio") return false;
    if (b.id === "cobro-abrir" || b.id === "cobro-carpeta") {
      host.enviar("carpetaAbrir", { id: r.id, que: b.id === "cobro-abrir" ? "presupuesto" : "carpeta" });
      return true;
    }
    if (b.id !== "cobro-guardar") return false;
    const e = cobroEstado(r);
    if (e.guardando || E.propuesta || !cobroCuenta(r).total) return true;
    Object.assign(e, { guardando: true, guardado: null, fallo: "", vista: false });
    E.cobroDe = r.id;
    pintar();
    host.enviar("presupuestoGuardar", { id: r.id, datos: cobroDatos(r) });
    return true;
  }

  // ── El PDF del proyecto: lo que se lleva al taller, sin precios ──────────────────────────────────────────────────────────
  // La interfaz dibuja el proyecto, cada plano y cada paso con el motor de la pantalla (ui/motor/hojas.js), y pone los textos
  // en el idioma de la pantalla. bin/hojas.py no le cree: vuelve a medir cada plano contra la receta y recién ahí escribe
  // el PDF en la carpeta del proyecto. Se hace de un proyecto guardado, no de una propuesta. El presupuesto va aparte.
  const hojasDe = new Map();
  //: Lo que se manda a lo más, en letras y en números: los topes de bin/hojas.py (MAXIMO y MAX_NUMEROS), con margen.
  const HOJAS_MAX = 3800000, HOJAS_NUMEROS = 950000;
  function hojasEstado(r) {
    let e = hojasDe.get(r.id);
    if (!e) { e = { guardando: false, guardado: null, fallo: "", vista: false }; hojasDe.set(r.id, e); }
    return e;
  }
  /** Cuántos números lleva algo (un dibujo, un plano). bin/hojas.py los cuenta y les pone tope. */
  function numerosDe(x) {
    if (typeof x === "number") return 1;
    let n = 0;
    if (Array.isArray(x)) for (const v of x) n += typeof v === "number" ? 1 : numerosDe(v);
    else if (x && typeof x === "object") for (const v of Object.values(x)) n += numerosDe(v);
    return n;
  }
  /** Lo que va al PDF del proyecto, ya en palabras y en el idioma de la interfaz. La app lo revisa todo de nuevo. */
  function hojasDatos(r) {
    const l = TallaLista.de(r), cuerpos = TallaCuerpos.de(r), M = TallaFresas.MAQUINA, aguanta = TallaResiste.calculo(r);
    // El id de la pieza es lo único que la receta trae de nombre: «lateral-izquierdo» se lee «Lateral izquierdo».
    const nombre = (p) => alta(String(p.id).replace(/-/g, " "));
    const material = (m, abajo) => `${abajo ? baja(T(MATERIAL[m.tipo] || m.tipo)) : T(MATERIAL[m.tipo] || m.tipo)} ${Tp("de {n} mm", { n: m.grueso })}`;
    const varios = TallaGeo.variosMateriales(r);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const c of cuerpos) {
      const k = TallaCuerpos.caja(c);
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); }
    }
    const medidas = r.piezas.map((p) => TallaPlano.medidas(r, p));
    const datos = {
      nombre: suyo(r.nombre) || r.id, descripcion: suyo(r.descripcion), taller: tarifas().taller,
      hechos: [
        [T("Qué es"), T(UNO[r.categoria] || r.categoria)],
        ...(max.every(Number.isFinite) ? [[T("Medidas"), Tp("{a} × {b} × {c} mm de ancho, fondo y alto",
          { a: Math.round(max[0] - min[0]), b: Math.round(max[1] - min[1]), c: Math.round(max[2] - min[2]) })]] : []),
        [T("Material"), TallaGeo.materiales(r).map((m, i) => material(m, i > 0)).join(", ")],
        [T("Unión"), T(UNION[r.union] || r.union)],
        [T("Piezas"), cuenta(r.piezas.reduce((a, p) => a + p.cantidad, 0), "1 pieza", "{n} piezas")],
        ...(r.estilo ? [[T("Estilo"), T(ESTILO[r.estilo] || r.estilo)]] : []),
        ...(l.planchas ? [[T("Cortando"), Tp("{n} min", { n: l.tiempo.minutos })]] : []),
      ],
      // Un borrador lo dice en la primera hoja, con lo que le falta: el PDF no hace pasar por bueno lo que no se puede cortar.
      borrador: pendientes(r).juntos.map(fraseJunta),
      compra: l.compra.filter((x) => x.cuanto > 0).map((x) => [x.cuanto, fraseMotor(x.que)]),
      piezas: r.piezas.map((p, i) => ({ nombre: nombre(p), cantidad: p.cantidad, ancho: medidas[i].ancho, alto: medidas[i].alto,
        grueso: TallaGeo.materialDe(r, p).grueso, material: varios ? material(TallaGeo.materialDe(r, p)) : "" })),
      fresas: l.fresas.map((f) => { const w = fresaEnPalabras(f); return { nombre: alta(w.nombre), senas: w.senas, forma: w.forma, porque: w.porque, numeros: w.numeros }; }),
      tiempo: l.planchas ? [[T("Cortando"), Tp("{n} min", { n: l.tiempo.minutos })], [T("Recorrido"), Tp("{n} m", { n: decimal(l.corte.largo / 1000) })],
        [T("Piezas"), cuenta(l.corte.piezas, "1 pieza", "{n} piezas")]] : [],
      alcortar: agrupar([...TallaFresas.revisar(r).filter((p) => p.gravedad !== "bloquea"), ...TallaAdornos.revisar(r).filter((p) => p.gravedad === "aviso")]).map(fraseJunta),
      // Lo que Talla no ha medido, dicho como lo dice la pantalla.
      notas: [
        [T("Las medidas"), T("Las medidas del plano salen de la misma receta que dibuja el 3D. Mídelas en la pieza antes de cortar la segunda.")],
        [T("La escala"), T("Imprime los planos al 100 %, sin ajustar a la página. Cada plano trae una raya de 50 mm: mídela antes de usarlo.")],
        [T("Las fresas"), Tp("Las fresas, las vueltas y el avance los elige Talla para este material y para una {maquina}: tuerca de hasta {d} mm y hasta {a} mm/min. Son valores de partida conservadores, no medidos en tu máquina: el primer corte va en un retazo.",
          { maquina: T(M.nombre), d: String(M.diametroMax).replace(".", i18n.idioma === "en" ? "." : ","), a: M.avanceMax })],
        [T("La superficie de corte"), M.areaMedida
          ? Tp("Superficie de corte: {x} × {y} mm, medida por ti. Una plancha más grande se troza en paños de ese tamaño antes de cortar.", { x: M.area[0], y: M.area[1] })
          : Tp("Superficie de corte: {x} × {y} mm, la nominal de una 6090 y sin medir. Mídela en Ajustes: una plancha más grande se troza en paños de ese tamaño antes de cortar.", { x: M.area[0], y: M.area[1] })],
        [T("El tiempo y las planchas"), T("El tiempo es un cálculo, no una medición en tu máquina. Las planchas se cuentan por área con un 35% de pérdida, porque todavía no acomodamos las piezas en la plancha.")],
        ...(aguanta.carga && aguanta.tableros.length ? [[T("Si aguanta"), T("Esto es una viga apoyada en dos puntos con la carga al medio, con valores de manual del material y un factor de seguridad de cuatro. Es para frenar una barbaridad, no un cálculo de ingeniería firmado.")]] : []),
        ...(avisoEmpalme(r) ? [[T("Las piezas partidas"), avisoEmpalme(r)]] : []),
        [T("El primer corte"), T("Estos números salen de tablas y nadie los ha probado en tu máquina. Si la fresa chilla o quema, para y baja el avance.")
          + " " + T("La primera vez, corre el programa en el aire: con el cero de Z 30 mm sobre el material.")],
      ],
      planos: r.piezas.map((p, i) => {
        const t = planoTextos(r, p, medidas[i]);
        return { ...TallaHojas.plano(r, p), textos: { pieza: nombre(p), material: t.material, huecos: t.huecos } };
      }),
      pasos: TallaHojas.pasos(r).map((x, i) => ({ paso: x.paso, texto: suyo(r.armado[i].texto), figura: x.figura })),
    };
    // El proyecto armado siempre; abierto, solo si sus piezas se juntan (TallaHojas.abrirSirve).
    const figuras = [TallaDibujo.figura(cuerpos, {}), ...(TallaHojas.abrirSirve(cuerpos) ? [TallaDibujo.figura(cuerpos, { abre: 1 })] : [])].filter(Boolean);
    // Si no cabe, primero se quedan sin dibujo los pasos, después el proyecto abierto. Los planos van siempre.
    const cabe = () => { const t = JSON.stringify({ ...datos, figuras }); return t.length <= HOJAS_MAX && numerosDe(datos.planos) + numerosDe(datos.pasos) + numerosDe(figuras) <= HOJAS_NUMEROS ? t : ""; };
    let texto = cabe();
    if (!texto) { for (const x of datos.pasos) x.figura = null; texto = cabe(); }
    while (!texto && figuras.length > 1) { figuras.pop(); texto = cabe(); }
    return texto || JSON.stringify({ ...datos, figuras });
  }
  /** El PDF del proyecto en la ficha: el botón, y debajo dónde quedó o por qué no se pudo. Una propuesta no lo trae. */
  function hojasZona(r) {
    if (E.propuesta) return "";
    const e = hojasEstado(r);
    let dice = "";
    if (e.guardado) {
      const barra = e.guardado.carpeta.includes("\\") ? "\\" : "/";
      dice = `<p class="aviso-bueno">El PDF del proyecto quedó guardado en tu computador.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta + barra + e.guardado.archivo)}</code></p>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="hojas-abrir">Abre el PDF</button>
          <button type="button" class="pz-boton" id="hojas-carpeta">Abre la carpeta</button></div>`;
    } else if (e.vista) {
      dice = `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el PDF queda en la carpeta del proyecto, listo para imprimirlo.</p>`;
    } else if (e.fallo) {
      // Los rechazos de bin/hojas.py traen el nombre de una pieza: la frase se traduce por su patrón de en.json, como el aviso.
      dice = `<div class="corte-malos"><p data-sin-traducir>${esc(i18n.tr(e.fallo))}</p></div>`;
    }
    return `<div class="zona-hojas no-impreso">
      <h3>Para el taller</h3>
      <p class="suave">Un PDF con el dibujo del proyecto, el plano de cada pieza a tamaño real, qué comprar, las fresas y los pasos del armado. No lleva precios: el presupuesto va aparte, en la pestaña «Precio».</p>
      ${pendientes(r).juntos.length ? `<p class="suave">Es un borrador: la primera hoja dice lo que le falta para poder cortarse.</p>` : ""}
      <div class="corte-guardar">
        <button type="button" class="pz-boton" id="hojas-guardar"${e.guardando ? " disabled" : ""}>${e.guardando ? "Armando el PDF…" : "Guarda el proyecto en PDF"}</button>
        <div id="hojas-dice">${dice}</div>
      </div></div>`;
  }
  /** Un clic en el PDF del proyecto. true si era de él. */
  function hojasClic(b) {
    const r = mirando();
    if (!r || !["hojas-guardar", "hojas-abrir", "hojas-carpeta"].includes(b.id)) return false;
    if (b.id !== "hojas-guardar") {
      host.enviar("carpetaAbrir", { id: r.id, que: b.id === "hojas-abrir" ? "proyecto" : "carpeta" });
      return true;
    }
    const e = hojasEstado(r);
    if (e.guardando || E.propuesta) return true;
    Object.assign(e, { guardando: true, guardado: null, fallo: "", vista: false });
    E.hojasDe = r.id;
    pintar();
    // Dibujar cada paso demora: primero se ve «Armando el PDF…».
    setTimeout(() => {
      let datos = "";
      try { datos = hojasDatos(r); } catch { /* lo dice la respuesta de abajo */ }
      if (datos) return host.enviar("hojasGuardar", { id: r.id, receta: JSON.stringify(r), datos });
      Object.assign(e, { guardando: false, fallo: "No pude armar el PDF de este proyecto." });
      toast(e.fallo, { error: true });
      pintar();
    }, 30);
    return true;
  }

  // ── Compartir: publicar un proyecto con su foto, y mirar y bajar los de la comunidad ──────────────────────────────────────
  // Publicar no manda nada. La app arma un paquete (la receta, la foto y una foto chica) y lo deja en la carpeta del proyecto;
  // después abre el formulario de GitHub y muestra el archivo, y la persona lo arrastra y lo envía con su cuenta.
  // La foto se vuelve a dibujar aquí en un lienzo: con eso pierde lo que la cámara le guarda adentro (dónde y cuándo se tomó,
  // con qué teléfono). Python la limpia otra vez antes de guardarla (bin/foto_formato.py), por si el lienzo dejó algo.
  /* ---------- El modelo para imprimir en 3D (pestaña «Imprimir 3D») ---------- */

  //: Lo que la persona eligió para el modelo de cada proyecto, mientras la app está abierta: cómo imprimirlo y a qué escala
  //: (0 = la que conviene). La medida de la impresora sí se guarda (config `impresora`).
  const modelos = new Map();
  function modeloEstado(r) {
    let e = modelos.get(r.id);
    if (!e) {
      e = { que: "armado", escala: 0, guardando: false, guardado: null, fallo: "", problemas: [], vista: false };
      modelos.set(r.id, e);
    }
    return e;
  }
  /** La cuenta del modelo que se mira: una sola, para lo que se muestra y para lo que se manda a guardar. */
  function modeloCuenta(r) {
    const M = TallaModelo, e = modeloEstado(r), anotada = M.cama(E.config.impresora), cama = anotada || M.CAMA;
    const es = M.escalas(r, e.que, cama), n = M.ESCALAS.includes(e.escala) ? e.escala : es.conviene;
    return { e, cama, anotada: !!anotada, es, n, modelo: M.modelo(r, e.que, n, cama) };
  }
  const lados = (m) => m.map((x) => mm(x)).join(" × ");

  function modeloDice(r, c) {
    const e = c.e;
    if (E.propuesta) return `<p class="suave">Guarda primero el proyecto. El modelo se hace de un proyecto guardado.</p>`;
    if (e.guardado) {
      return `<div class="corte-listo"><p class="aviso-bueno">El modelo quedó guardado en tu computador, en STL y en 3MF.</p>
        <p class="corte-ruta"><code data-sin-traducir>${esc(e.guardado.carpeta)}</code></p>
        <ul data-sin-traducir>${e.guardado.archivos.map((a) => `<li>${esc(a.nombre)}.stl · ${esc(a.nombre)}.3mf — ${esc(lados(a.mide))} mm</li>`).join("")}</ul>
        <div class="fila-botones"><button type="button" class="pz-boton pz-principal" id="m3d-carpeta">Abre la carpeta</button></div>
        <p class="suave">Abre uno de los dos archivos en tu programa de impresión. En la carpeta queda una guía con los pasos.</p></div>`;
    }
    if (e.vista) return `<p class="aviso-bueno">Esta es la vista previa en el navegador y aquí no se guardan archivos. En la app instalada, el modelo queda en STL y en 3MF en la carpeta del proyecto.</p>`;
    if (e.fallo) {
      return `<div class="corte-malos"><p data-sin-traducir>${esc(T(e.fallo))}</p>${e.problemas.length
        ? `<ul data-sin-traducir>${e.problemas.map((p) => `<li>${esc(fraseMotor(p))}</li>`).join("")}</ul>` : ""}</div>`;
    }
    return "";
  }

  /** Lo que dice la pantalla de la impresora que se está usando. */
  const impresoraDice = (c) => (c.anotada ? T("La medida de tu impresora queda guardada en este computador.")
    : Tp("Talla usa {medida} mm, la medida más común, hasta que anotes la tuya.", { medida: `${c.cama[0]} × ${c.cama[1]} × ${c.cama[2]}` }));

  /** El tamaño y el botón de guardar: lo que cambia con la manera, la escala y la impresora. */
  function modeloResto(r, c) {
    const { e, es, n, modelo } = c;
    const fila = (f) => {
      const nota = !f.cabe ? ["malo", T("No cabe")] : f.fino ? ["malo", T("Muy delgado")]
        : f.camas > 1 ? ["", Tp("{n} camas", { n: f.camas })] : f.n === es.conviene ? ["bueno", T("Conviene")] : ["", T("Cabe")];
      return `<button type="button" class="m3d-escala" data-m3d-escala="${f.n}" aria-pressed="${f.n === n}" data-sin-traducir>
        <b>1:${f.n}</b><span class="m3d-mide">${esc(lados(f.mide))} mm</span>
        <span class="m3d-nota ${nota[0]}">${esc(nota[1])}</span></button>`;
    };
    const cuerpos = modelo.camas.reduce((s, x) => s + x.cuerpos.length, 0), elegida = es.filas.find((f) => f.n === n);
    const queda = [];
    if (modelo.camas.length) {
      if (e.que === "armado") {
        queda.push(n === 1 ? Tp("A tamaño real, el proyecto armado mide {medida} mm.", { medida: lados(modelo.camas[0].mide) })
          : Tp("A escala 1:{n}, el proyecto armado mide {medida} mm.", { n, medida: lados(modelo.camas[0].mide) }));
      } else if (elegida && elegida.cabe) {
        queda.push(modelo.camas.length === 1 ? Tp("Las {p} piezas van en 1 cama.", { p: cuerpos })
          : Tp("Las {p} piezas van en {n} camas: sale un archivo por cama.", { p: cuerpos, n: modelo.camas.length }));
      } else {
        queda.push(Tp("Las {p} piezas salen en {n} archivos.", { p: cuerpos, n: modelo.camas.length }));
      }
      if (elegida && elegida.grueso > 0) queda.push(Tp("Las piezas quedan de {g} mm de grueso.", { g: mm(elegida.grueso) }));
    }
    return `<p class="suave">${e.que === "armado" ? "Lo que mide el proyecto armado a cada escala." : "Lo que mide la pieza más grande a cada escala."}</p>
      <div class="m3d-escalas">${es.filas.map(fila).join("")}</div>
      ${queda.length ? `<p class="m3d-queda" data-sin-traducir>${esc(queda.join(" "))}</p>` : ""}
      ${modelo.avisos.map((a) => `<p class="aviso-malo" data-sin-traducir>${esc(alta(fraseMotor(a)))}.</p>`).join("")}
      ${modelo.problemas.length ? `<div class="corte-malos"><p>Este proyecto todavía no se puede guardar como modelo:</p>
        <ul data-sin-traducir>${modelo.problemas.map((p) => `<li>${esc(fraseMotor(p))}</li>`).join("")}</ul></div>` : ""}
      <div class="corte-guardar">
        <button type="button" class="pz-boton pz-principal" id="m3d-guardar"${modelo.problemas.length || E.propuesta || e.guardando ? " disabled" : ""}>${
          e.guardando ? "Armando el modelo…" : "Guarda el modelo 3D"}</button>
        <div id="m3d-dice">${modeloDice(r, c)}</div>
      </div>`;
  }

  function imprime3d() {
    const r = mirando();
    if (!r) return "";
    const c = modeloCuenta(r), { e, cama } = c;
    const modo = (id, titulo, dice) => `<button type="button" class="m3d-modo" data-m3d-que="${id}" aria-pressed="${e.que === id}">
        <b>${titulo}</b><span>${dice}</span></button>`;
    // Sin una impresora anotada los casilleros van vacíos, con la medida de fábrica de fondo: se ve cuál se usa y que se puede cambiar.
    const campo = (id, rotulo, k) => `<label class="pz-campo"><span>${rotulo}</span><input id="m3d-${id}" type="text" inputmode="numeric"
      autocomplete="off" maxlength="4" value="${c.anotada ? cama[k] : ""}" placeholder="${TallaModelo.CAMA[k]}" data-sin-traducir></label>`;
    return `<div class="ficha m3d">
      <p class="rotulo">Modelo 3D</p>
      <h2>Imprímelo en 3D</h2>
      <p class="suave">Talla arma el modelo en milímetros y lo deja en STL y en 3MF. El código de tu impresora lo escribe tu programa de impresión (Cura, PrusaSlicer, Bambu Studio u otro), que conoce tu máquina.</p>
      <h3>1 · Cómo lo quieres</h3>
      <div class="m3d-modos">${modo("armado", "Armado", "La maqueta para mirarla: todo en su lugar, de una pieza.")
        + modo("piezas", "Las piezas sueltas", "Cada pieza acostada en la cama, para imprimirlas y armarlo tú.")}</div>
      <h3>2 · Tu impresora, en milímetros</h3>
      <div class="medidas tres">${campo("ancho", "Ancho", 0) + campo("fondo", "Fondo", 1) + campo("alto", "Alto", 2)}</div>
      <p class="suave" id="m3d-impresora" data-sin-traducir>${esc(impresoraDice(c))}</p>
      <h3>3 · El tamaño</h3>
      <div id="m3d-resto">${modeloResto(r, c)}</div>
      <p class="suave">El modelo lleva la forma de cada pieza, sus huecos y sus calados. Las cajeras y los grabados que no atraviesan la pieza no van.</p>
      <p class="aviso-malo">Nadie ha impreso todavía un modelo de Talla. Mira la vista previa por capas de tu programa de impresión antes de imprimir.</p>
    </div>`;
  }

  function modeloClic(b) {
    const r = mirando();
    if (!r || E.vista !== "modelo") return false;
    const e = modeloEstado(r), limpia = () => Object.assign(e, { guardado: null, fallo: "", problemas: [], vista: false });
    if (b.dataset.m3dQue) {
      if (TallaModelo.MODOS.includes(b.dataset.m3dQue) && !e.guardando) { e.que = b.dataset.m3dQue; e.escala = 0; limpia(); pintar(); }
      return true;
    }
    if (b.dataset.m3dEscala) {
      const n = Number(b.dataset.m3dEscala);
      if (TallaModelo.ESCALAS.includes(n) && !e.guardando) { e.escala = n; limpia(); pintar(); }
      return true;
    }
    if (b.id === "m3d-carpeta") {
      host.enviar("carpetaAbrir", { id: r.id, que: "modelo" });
      return true;
    }
    if (b.id !== "m3d-guardar") return false;
    const c = modeloCuenta(r);
    if (e.guardando || E.propuesta || c.modelo.problemas.length) return true;
    limpia();
    const texto = TallaModelo.texto(c.modelo);
    if (!texto) {
      e.fallo = "El modelo de este proyecto es demasiado grande para guardarlo.";
      pintar();
      return true;
    }
    e.guardando = true;
    E.modeloDe = r.id;
    pintar();
    host.enviar("modeloGuardar", { id: r.id, modelo: texto });
    return true;
  }
  /**
   * La medida de la impresora: se guarda cuando los tres lados sirven. Con los tres vacíos vuelve a la de fábrica.
   * No repinta los casilleros: quien pasa de uno al siguiente no pierde el foco ni lo que está escribiendo.
   */
  function modeloEscribe() {
    const r = mirando();
    const v = ["m3d-ancho", "m3d-fondo", "m3d-alto"].map((id) => ((document.getElementById(id) || {}).value || "").trim());
    const vacia = v.every((x) => x === "");
    if (!r || (v.some((x) => x === "") && !vacia)) return;                    // falta alguna: se espera
    const texto = vacia ? "" : TallaModelo.camaTexto(v.map(Number));
    if (!texto && !vacia) return toast("Esa medida no puede ser: cada lado de la impresora va entre 50 y 2000 mm.", { error: true });
    const nueva = texto === TallaModelo.CAMA.join("x") && !E.config.impresora ? "" : texto;   // la de fábrica sin tocar no es una medida anotada
    if (nueva === (E.config.impresora || "")) return;
    E.config.impresora = nueva;
    host.enviar("config", { impresora: nueva });
    for (const e of modelos.values()) Object.assign(e, { escala: 0, guardado: null, fallo: "", problemas: [], vista: false });
    const c = modeloCuenta(r), caja = document.getElementById("m3d-resto"), dice = document.getElementById("m3d-impresora");
    if (caja) { caja.innerHTML = modeloResto(r, c); i18n.traducirDOM(caja); }
    if (dice) dice.textContent = impresoraDice(c);
  }

  //: Los topes son los de bin/foto_formato.py (FOTO, MINIATURA, LADO_MINIMO): pruebas/test_app.py revisa que no se separen.
  const FOTO_GRANDE = { lado: 1600, peso: 450 * 1024 };
  const FOTO_CHICA = { lado: 640, peso: 120 * 1024 };
  const FOTO_LADO_MIN = 64;
  const FOTO_ENTRA = 40 * 1024 * 1024;      // un archivo más pesado que esto ni se lee
  const FOTO_TIPOS = ["image/jpeg", "image/png", "image/webp"];
  const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
  //: El id de algo del catálogo y el nombre de una cuenta de GitHub: los mismos patrones de bin/foto_formato.py (ID) y de
  //: bin/proyecto_formato.py (AUTOR). Lo que llega de la lista ya pasó por ellos en Python; aquí se revisa otra vez.
  const ID_OBRA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const AUTOR = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
  const GALERIA_MAX = 60;                   // cuántos proyectos se muestran de una vez
  const FOTOS_POR_VEZ = 12;                 // el mismo tope de bin/comunidad.py (MAX_IDS) y de comunidad.rs (MAX_FOTOS)
  const pesoB64 = (t) => Math.floor(t.length * 3 / 4) - (t.endsWith("==") ? 2 : t.endsWith("=") ? 1 : 0);
  const enKB = (n) => Math.max(1, Math.round(n / 1024));

  /** Lee una imagen. createImageBitmap aplica el giro que anotó la cámara; si no está, un <img> con «data:» (la CSP no deja «blob:»). */
  async function leerImagen(archivo) {
    try {
      return await createImageBitmap(archivo, { imageOrientation: "from-image" });
    } catch { /* sigue con el <img> */ }
    const url = await new Promise((ok, mal) => {
      const l = new FileReader();
      l.onload = () => ok(String(l.result));
      l.onerror = () => mal(new Error("lectura"));
      l.readAsDataURL(archivo);
    });
    return new Promise((ok, mal) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => mal(new Error("imagen"));
      im.src = url;
    });
  }
  /**
   * El fondo sobre el que se aplana una imagen con transparencia: blanco, o casi negro si lo que no es transparente es
   * claro. Un logo blanco sobre fondo transparente, aplanado sobre blanco, es una hoja en blanco: la IA no ve nada en ella.
   * Se mira una copia chica de la imagen. Sin transparencia, o si no se puede mirar, blanco.
   */
  function fondoPara(imagen, w, h) {
    try {
      const k = Math.min(1, 64 / Math.max(w, h)), a = Math.max(1, Math.round(w * k)), b = Math.max(1, Math.round(h * k));
      const chica = document.createElement("canvas");
      chica.width = a;
      chica.height = b;
      const c = chica.getContext("2d", { willReadFrequently: true });
      c.drawImage(imagen, 0, 0, a, b);
      const d = c.getImageData(0, 0, a, b).data;
      let transparentes = 0, luz = 0, peso = 0;
      for (let i = 0; i < d.length; i += 4) {
        const opaco = d[i + 3] / 255;
        if (opaco < 0.5) transparentes++;
        luz += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * opaco;
        peso += opaco;
      }
      return transparentes * 50 >= d.length / 4 && peso > 0 && luz / peso > FONDO_CLARO ? FONDO_OSCURO : "#ffffff";
    } catch {
      return "#ffffff";
    }
  }
  //: Desde qué claridad (0 a 255) lo que no es transparente cuenta como claro, y el fondo que se le pone entonces.
  const FONDO_CLARO = 150, FONDO_OSCURO = "#1c1c1c";
  /**
   * La imagen como JPEG en base64: el lado más largo hasta `tope.lado` y hasta `tope.peso` bytes. Baja primero la calidad y
   * después el tamaño, hasta que cabe; null si no se pudo. Un PNG con transparencia queda sobre blanco, o sobre casi negro
   * si el dibujo es claro (fondoPara).
   */
  function comoJpeg(imagen, tope) {
    const w = imagen.naturalWidth || imagen.width, h = imagen.naturalHeight || imagen.height;
    if (!(w >= FOTO_LADO_MIN && h >= FOTO_LADO_MIN)) return null;
    const fondo = fondoPara(imagen, w, h);
    const tela = document.createElement("canvas");
    for (const parte of [1, 0.8, 0.64, 0.5]) {
      const k = Math.min(1, (tope.lado * parte) / Math.max(w, h));
      const a = Math.round(w * k), b = Math.round(h * k);
      if (a < FOTO_LADO_MIN || b < FOTO_LADO_MIN) return null;      // demasiado alargada: achicada no se ve nada
      tela.width = a;
      tela.height = b;
      const c = tela.getContext("2d");
      if (!c) return null;
      c.fillStyle = fondo;
      c.fillRect(0, 0, a, b);
      c.drawImage(imagen, 0, 0, a, b);
      for (const calidad of [0.86, 0.76, 0.66, 0.56]) {
        const t = tela.toDataURL("image/jpeg", calidad).split(",")[1] || "";
        if (BASE64.test(t) && pesoB64(t) <= tope.peso) return { datos: t, ancho: a, alto: b, pesa: pesoB64(t) };
      }
    }
    return null;
  }
  /** «Publícalo», en la ficha de un proyecto propio. Solo se publica lo que ya se puede cortar: la misma vara del código. */
  function zonaPublicar() {
    const falta = pendientes(E.receta).juntos.length > 0;
    return `<div class="zona-publicar no-impreso">
        <h3>¿Ya lo hiciste?</h3>
        <p class="suave">Publícalo con una foto de cómo te quedó, para que otra persona lo baje y lo corte.</p>
        <button type="button" class="pz-boton" id="publicar"${falta ? " disabled" : ""}>Publícalo</button>
        ${falta ? `<p class="suave">Todavía no se puede: a este proyecto le falta algo para poder cortarse. La pestaña «Corte» dice qué.</p>` : ""}
      </div>`;
  }
  function abrirPublicar() {
    const r = E.receta;
    if (!esMio() || pendientes(r).juntos.length) return;
    E.publicar = { id: r.id, foto: null, chica: null, leyendo: false, armando: false, fallo: "", vista: false, listo: null };
    pintar();
  }
  /** La persona eligió una foto: se lee, se achica y se vuelve a dibujar. Nada sale del computador todavía. */
  async function elegirFoto(archivo) {
    const p = E.publicar;
    if (!p || !archivo || p.leyendo || p.armando) return;
    Object.assign(p, { fallo: "", vista: false });
    if (!FOTO_TIPOS.includes(archivo.type)) p.fallo = "Esa no es una foto que pueda leer. Usa una en JPG, PNG o WebP.";
    else if (archivo.size > FOTO_ENTRA) p.fallo = "Esa foto pesa demasiado. Usa una de menos de 40 MB.";
    if (p.fallo) return pintar();
    p.leyendo = true;
    pintar();
    let foto = null, chica = null;
    try {
      const im = await leerImagen(archivo);
      foto = comoJpeg(im, FOTO_GRANDE);
      chica = foto && comoJpeg(im, FOTO_CHICA);
      if (im.close) im.close();
    } catch {
      foto = null;
    }
    if (E.publicar !== p) return;            // se cerró mientras se leía
    p.leyendo = false;
    if (foto && chica) Object.assign(p, { foto, chica });
    else p.fallo = "No pude usar esa foto. Prueba con otra, en JPG o PNG, que no sea muy alargada.";
    pintar();
  }
  /** El diálogo de publicar: primero la foto y qué se publica; con el paquete listo, los pasos que hace la persona. */
  function publicarDialogo() {
    const p = E.publicar, r = E.receta;
    if (!p || !r || r.id !== p.id) return null;
    if (p.listo) {
      return { cuerpo: `<div class="publicar">
          <p class="aviso-bueno" data-sin-traducir>${esc(Tp("El paquete está listo: {archivo} ({kb} KB). Quedó en la carpeta del proyecto.",
            { archivo: p.listo.archivo, kb: enKB(p.listo.pesa) }))}</p>
          <ol class="pasos-publicar">
            <li>Aprieta «Abre el formulario». Se abre GitHub en tu navegador, y la carpeta del proyecto con el paquete marcado.</li>
            <li>Arrastra el paquete al recuadro del formulario y espera a que termine de subir.</li>
            <li>Marca la casilla y envíalo. Necesitas una cuenta de GitHub, que es gratis.</li>
          </ol>
          <p class="suave">Talla no manda nada sola: lo envías tú. Una persona del proyecto lo revisa antes de que aparezca en la galería.</p>
        </div>`,
        pie: `<button type="button" class="pz-boton" data-pz-cerrar>Cerrar</button>
          <button type="button" class="pz-boton" id="publicar-carpeta">Muéstrame el paquete</button>
          <button type="button" class="pz-boton pz-principal" id="publicar-abrir">Abre el formulario</button>` };
    }
    const f = p.foto;
    const vista = f ? `<figure class="foto-vista"><img alt="La foto que se va a publicar" src="data:image/jpeg;base64,${esc(p.chica.datos)}">
        <figcaption data-sin-traducir>${esc(Tp("Así va: {a} × {b} px, {kb} KB. Talla la achicó y le quitó lo que la cámara guarda adentro: dónde y cuándo se tomó, y con qué teléfono.",
          { a: f.ancho, b: f.alto, kb: enKB(f.pesa) }))}</figcaption></figure>` : "";
    return { cuerpo: `<div class="publicar">
        <p data-sin-traducir>${esc(Tp("Publica «{nombre}» para que otra persona lo baje y lo corte en su máquina.", { nombre: suyo(r.nombre) }))}</p>
        <h3>Lo que se publica</h3>
        <ul class="va">
          <li>El diseño entero: las medidas de cada pieza, sus cortes, el material, la unión y los pasos del armado.</li>
          <li>Una foto del proyecto ya hecho, sin los datos que la cámara le guarda adentro.</li>
        </ul>
        ${r.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>
        <p class="suave">Así se va a leer en la galería. Lo que anotaste de para qué es (la marca, el modelo, el año y la pieza) también se publica. Quien revisa no junta un repuesto del que dependa la seguridad de alguien.</p>` : ""}
        ${r.replica ? `<p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(r))}</p>
        <p class="suave">Es una réplica, y así se va a leer en la galería. Lo que escribiste de qué copias también se publica. Publicas tu versión: el diseño original es de otra persona o de una marca, y la licencia vale solo para lo tuyo. Quien revisa no junta una réplica con el nombre o el logo de una marca en las piezas.</p>` : ""}
        ${TallaAdornos.dibujoDe(r) ? `<p class="aviso-ojo">Este proyecto lleva un dibujo que calcaste, y se publica con él. Publica solo un dibujo que sea tuyo o que puedas compartir: el logo de una marca es de esa marca.</p>` : ""}
        <p class="suave">Nada más sale de tu computador: ni tus precios, ni lo que tienes en el taller, ni lo que le escribiste a tu IA.</p>
        <h3>La foto</h3>
        ${vista}
        <label class="pz-boton foto-elegir"><input type="file" id="foto" accept="${FOTO_TIPOS.join(",")}"${p.leyendo || p.armando ? " disabled" : ""}><span>${
          p.leyendo ? "Leyendo la foto…" : f ? "Elige otra foto" : "Elige la foto"}</span></label>
        ${p.fallo ? `<p class="aviso-malo" role="alert" data-sin-traducir>${esc(T(p.fallo))}</p>` : ""}
        ${p.vista ? `<p class="aviso-vista">En la vista previa no se arma el paquete ni se publica nada. En la app de Talla, aquí queda el archivo listo para subirlo.</p>` : ""}
        <p class="aviso-ojo">Queda público y a nombre de tu cuenta de GitHub. Mira que en la foto no salga nada que no quieras mostrar: una cara, una patente, tu dirección.</p>
        <p class="suave">Al publicarlo dejas que cualquiera lo use, lo cambie y lo comparta, diciendo que el diseño es tuyo (licencia CC BY 4.0).</p>
      </div>`,
      pie: `<button type="button" class="pz-boton" data-pz-cerrar>Cancelar</button>
        <button type="button" class="pz-boton pz-principal${p.armando ? " anda" : ""}" id="publicar-armar"${f && !p.leyendo && !p.armando ? "" : " disabled"}>${
          p.armando ? "Armando el paquete…" : "Arma el paquete"}</button>` };
  }

  // La galería: los proyectos que publicó la comunidad. De la lista llega un resumen de cada uno (nombre, tipo, material,
  // quién lo publicó); la receta entera se baja cuando la persona lo pide. Todo pasa por la pieza «catalogo»: con su huella,
  // y validado por Python antes de guardarse. Lo que viene de afuera se escribe siempre con esc().
  const esResumen = (x) => !!x && typeof x === "object" && typeof x.id === "string" && x.id.length <= 60 && ID_OBRA.test(x.id)
    && typeof x.autor === "string" && AUTOR.test(x.autor) && typeof x.categoria === "string";
  /** Abrir un proyecto de la lista (el mismo camino de tocar su tarjeta). */
  function abrirProyecto(id) {
    E.elegida = id;
    E.propuesta = null;
    E.conTengo = null;
    E.pila = [];
    E.problemas = []; E.fallo = ""; E.negado = "";
    E.paso = 0;
    E.cargando = true;
    pintar();
    host.enviar("recetaLeer", { id });
  }
  function abrirGaleria() {
    E.galeria = { estado: "pregunta", proyectos: [], bajados: [], viendo: "", bajando: "", familia: "", pedidas: new Set(), espera: false, ejemplo: false };
    // Quien ya se conectó a la comunidad en Ajustes eligió salir a internet: la lista se baja al entrar. Si no, se pregunta.
    if (E.config.comunidad === true) traerGaleria();
    else pintar();
  }
  function traerGaleria() {
    const g = E.galeria;
    if (!g || g.estado === "trayendo") return;
    g.estado = "trayendo";
    pintar();
    host.enviar("comunidadProyectos", {});
  }
  function cerrarGaleria() {
    E.galeria = null;
    pintar();
    const r = mirando();
    if (r) mostrarReceta(r);
  }
  const visibles = (g) => g.proyectos.filter((x) => !g.familia || M.seccion(x.categoria) === g.familia).slice(0, GALERIA_MAX);
  /** Pide las fotos chicas de lo que se ve, de a pocas: cuando llegan unas, se piden las que siguen. */
  function pedirFotos() {
    const g = E.galeria;
    if (!g || g.espera || g.estado === "pregunta" || g.estado === "trayendo") return;
    const faltan = visibles(g).map((x) => x.id).filter((id) => !E.fotos[id] && !g.pedidas.has(id)).slice(0, FOTOS_POR_VEZ);
    if (!faltan.length) return;
    for (const id of faltan) g.pedidas.add(id);
    g.espera = true;
    host.enviar("comunidadFotos", { ids: faltan });
  }
  /** La foto de un proyecto de la comunidad o, mientras no llega, el dibujo de su tipo de objeto. */
  const fotoDe = (x) => (E.fotos[x.id]
    ? `<img class="foto" alt="" src="data:image/jpeg;base64,${esc(E.fotos[x.id])}">`
    : `<span class="sin-foto">${dibujo("tipo:" + x.categoria, () => M.tipo(x.categoria))}</span>`);
  /** Las fotos que acaban de llegar se ponen en su lugar sin repintar: la galería no salta mientras se mira. */
  function ponerFotos(ids) {
    for (const id of ids) {
      if (!ID_OBRA.test(id) || !E.fotos[id]) continue;
      for (const el of raiz.querySelectorAll(`[data-foto-de="${id}"]`)) el.innerHTML = fotoDe({ id });
    }
  }
  function obra(x, viendo, g) {
    const m = x.material || {};
    return `<button type="button" class="opcion obra" data-obra="${esc(x.id)}" aria-pressed="${viendo === x.id}">
      <span class="obra-foto" aria-hidden="true" data-foto-de="${esc(x.id)}">${fotoDe(x)}</span>
      <span class="opcion-nombre" data-sin-traducir>${esc(suyo(x.nombre))}</span>
      <span class="opcion-pie" data-sin-traducir>${esc(T(UNO[x.categoria] || x.categoria))} · ${esc(T(MATERIAL[m.tipo] || m.tipo || ""))}</span>
      <span class="opcion-pie" data-sin-traducir>@${esc(x.autor)}${g.bajados.includes(x.id) ? " · " + esc(T("ya lo tienes")) : ""}</span>
    </button>`;
  }
  function obraFicha(x, g) {
    const m = x.material || {};
    const tengo = g.bajados.includes(x.id), mio = E.recetas.some((r) => r.id === x.id && r.origen === "mia");
    const datos = [
      ["Tipo", T(UNO[x.categoria] || x.categoria)],
      ...(x.estilo ? [["Estilo", T(ESTILO[x.estilo] || x.estilo)]] : []),
      ["Material", `${T(MATERIAL[m.tipo] || m.tipo || "")} ${Tp("de {n} mm", { n: Number(m.grueso) || 0 })}`],
      ["Unión", T(UNION[x.union] || x.union || "")],
      ["Lo publicó", "@" + x.autor],
    ].map(([k, v]) => `<div class="dato"><dt data-sin-traducir>${esc(T(k))}</dt><dd data-sin-traducir>${esc(v)}</dd></div>`).join("");
    const boton = mio ? `<p class="aviso-ojo">Ya tienes un proyecto tuyo guardado con este mismo nombre de archivo, y por ahora no se pueden tener los dos.</p>`
      : tengo ? `<button type="button" class="pz-boton pz-principal" id="obra-abrir">Ábrelo</button>`
        : `<button type="button" class="pz-boton pz-principal${g.bajando ? " anda" : ""}" id="obra-bajar"${g.bajando || g.estado !== "lista" ? " disabled" : ""}>${
          g.bajando ? "Bajando…" : "Descárgalo"}</button>${g.estado !== "lista" ? `<p class="suave">Sin conexión se ve la última lista, pero no se puede bajar.</p>` : ""}`;
    return `<aside class="obra-ficha" aria-live="polite">
      <div class="obra-grande" data-foto-de="${esc(x.id)}">${fotoDe(x)}</div>
      <h3 data-sin-traducir>${esc(suyo(x.nombre))}</h3>
      <p class="suave" data-sin-traducir>${esc(suyo(x.descripcion))}</p>
      ${x.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>` : ""}
      ${x.replica && x.replica.de ? `<p class="aviso-ojo" data-sin-traducir>${esc(basadoEn(x))}</p>` : ""}
      <dl class="datos">${datos}</dl>
      ${boton}
      <p class="suave">Es el diseño de otra persona. Talla lo revisa igual que a los tuyos antes de dejarte guardar el código, y la primera vez se corre en el aire.</p>
    </aside>`;
  }
  function galeria() {
    const g = E.galeria;
    const cabeza = `<div class="mesa-cabeza">
        <button type="button" class="pz-boton pz-plano" id="cerrar-galeria">Volver al taller</button>
        <p class="rotulo">De la comunidad</p></div>
      <div class="galeria-titulo"><h2>Proyectos que ya se hicieron</h2>
        <p class="suave">Cada uno trae la foto de cómo quedó, sus medidas, su material y sus pasos. Lo bajas, lo miras y lo cortas en tu máquina.</p></div>`;
    let cuerpo = "";
    if (g.estado === "pregunta") {
      cuerpo = `<div class="galeria-aviso"><p>Para verlos, Talla baja la lista desde un repositorio público de GitHub. Bajar no manda nada tuyo.</p>
        <button type="button" class="pz-boton pz-principal" id="galeria-traer">Tráelos</button>
        <p class="suave">Si te conectas al aprendizaje de la comunidad en Ajustes, esta lista se baja sola al entrar.</p></div>`;
    } else if (g.estado === "trayendo") {
      cuerpo = `<p class="suave" role="status">Bajando la lista…</p>`;
    } else if (!g.proyectos.length) {
      cuerpo = `<div class="galeria-aviso"><p>${g.estado === "sin-conexion" ? "No pude conectarme, y todavía no hay una lista bajada. Revisa tu conexión."
        : g.estado === "sin-lista" ? "No encontré la lista de proyectos. Puede que la galería todavía no esté publicada."
          : "Todavía no hay proyectos publicados. El tuyo puede ser el primero: abre uno que ya hayas hecho y aprieta «Publícalo»."}</p>
        <button type="button" class="pz-boton" id="galeria-traer">Prueba de nuevo</button></div>`;
    } else {
      const familias = new Set(g.proyectos.map((x) => M.seccion(x.categoria)));
      const chips = familias.size > 1 ? `<div class="pz-chips familias" role="group" aria-label="Qué mostrar">
          <button type="button" class="pz-chip" data-familia="" aria-pressed="${!g.familia}">Todo</button>${
          Object.keys(SECCION).filter((k) => familias.has(k)).map((k) =>
            `<button type="button" class="pz-chip" data-familia="${esc(k)}" aria-pressed="${g.familia === k}">${SECCION[k]}</button>`).join("")}</div>` : "";
      const ver = visibles(g);
      const x = ver.find((y) => y.id === g.viendo) || ver[0];
      cuerpo = `${g.estado === "sin-conexion" ? `<p class="aviso-ojo">No pude conectarme. Esta es la última lista que se bajó.</p>` : ""}
        ${g.ejemplo ? `<p class="aviso-vista">En la vista previa, estos proyectos son de ejemplo y no traen foto: se ve el dibujo del tipo de objeto.</p>` : ""}
        ${chips}
        <div class="mesa-cuerpo"><section class="opciones obras" aria-label="Proyectos">${ver.map((y) => obra(y, x ? x.id : "", g)).join("")}</section>
          ${x ? obraFicha(x, g) : ""}</div>
        ${g.proyectos.length > ver.length && !g.familia ? `<p class="suave" data-sin-traducir>${
          esc(Tp("Se muestran los primeros {n}. Elige un grupo para ver los demás.", { n: ver.length }))}</p>` : ""}`;
    }
    return `<main class="mesa galeria" aria-label="Proyectos de la comunidad">${cabeza}${cuerpo}</main>`;
  }
  /** Los botones de publicar y de la galería. true si el clic era de aquí. */
  function compartirClic(b) {
    const g = E.galeria, p = E.publicar;
    if (b.id === "abrir-galeria") { abrirGaleria(); return true; }
    if (b.id === "cerrar-galeria") { cerrarGaleria(); return true; }
    if (b.id === "galeria-traer" && g) { traerGaleria(); return true; }
    if (b.dataset.familia !== undefined && g) { g.familia = b.dataset.familia; g.viendo = ""; pintar(); pedirFotos(); return true; }
    if (b.dataset.obra && g) {
      g.viendo = b.dataset.obra;
      pintar();
      // En una pantalla angosta la ficha queda arriba de las tarjetas: se lleva a la vista, para que se note qué cambió.
      const ficha = document.querySelector(".obra-ficha");
      if (ficha && window.matchMedia("(max-width: 860px)").matches) ficha.scrollIntoView({ block: "start", behavior: "smooth" });
      return true;
    }
    if (b.id === "obra-bajar" && g) {
      const x = visibles(g).find((y) => y.id === g.viendo) || visibles(g)[0];
      if (!x || g.bajando) return true;
      g.viendo = x.id;
      g.bajando = x.id;
      pintar();
      host.enviar("comunidadBajar", { id: x.id });
      return true;
    }
    if (b.id === "obra-abrir" && g) {
      const x = visibles(g).find((y) => y.id === g.viendo) || visibles(g)[0];
      if (!x) return true;
      E.galeria = null;
      abrirProyecto(x.id);
      return true;
    }
    if (b.id === "publicar") { abrirPublicar(); return true; }
    if (b.id === "publicar-armar" && p) {
      if (!p.foto || !p.chica || p.armando) return true;
      Object.assign(p, { armando: true, fallo: "", vista: false });
      pintar();
      host.enviar("proyectoPublicar", { id: p.id, foto: p.foto.datos, miniatura: p.chica.datos });
      return true;
    }
    if (b.id === "publicar-carpeta" && p) { host.enviar("carpetaAbrir", { id: p.id, que: "paquete" }); return true; }
    if (b.id === "publicar-abrir" && p) {
      // Primero la carpeta, con el paquete marcado; después el formulario, que queda encima. No se manda nada: lo hace la persona.
      host.enviar("carpetaAbrir", { id: p.id, que: "paquete" });
      host.enviar("comunidadPublicar", {});
      return true;
    }
    return false;
  }

  function columna() {
    const r = mirando();
    if (!r) return "";
    const pestania = (id, texto) => `<button type="button" data-vista="${id}" aria-pressed="${E.vista === id}">${texto}</button>`;
    return `<div class="pz-seg pestanias no-impreso" role="group" aria-label="Qué mirar">${
      pestania("proyecto", "Proyecto") + pestania("planos", "Planos") + pestania("lista", "Lista") + pestania("creativa", "Creativa")
      + pestania("corte", "Corte") + pestania("modelo", "Imprimir 3D") + pestania("precio", "Precio")}</div>
      ${E.vista === "planos" ? planos() : E.vista === "lista" ? listaCompra() : E.vista === "creativa" ? creativa()
        : E.vista === "corte" ? corte() : E.vista === "modelo" ? imprime3d() : E.vista === "precio" ? cobro() : ficha()}`;
  }

  /**
   * Para qué es un repuesto y cómo calza, para su ficha. La marca y el modelo son texto de quien hizo el diseño (puede ser
   * otra persona): van como datos, sin traducir, y la marca se nombra solo como compatibilidad.
   */
  function paraQue(r) {
    const p = r.para && typeof r.para === "object" ? r.para : {}, a = r.ajuste && typeof r.ajuste === "object" ? r.ajuste : null;
    const con = ["marca", "modelo", "anio"].map((k) => (typeof p[k] === "string" ? p[k] : "")).filter(Boolean).join(" ");
    return [
      ...(typeof p.pieza === "string" && p.pieza ? [["Qué pieza es", p.pieza]] : []),
      ...(con ? [["Compatible con", con]] : []),
      ...(a && AJUSTE[a.tipo] != null ? [["Ajuste", Tp("{ajuste}, con {n} mm de holgura", { ajuste: T(AJUSTE_ES[a.tipo]),
        n: String(Math.round(Number(a.holgura != null ? a.holgura : AJUSTE[a.tipo]) * 100) / 100) })]] : []),
    ];
  }
  function ficha() {
    const r = mirando();
    if (!r) return "";
    const m = r.material;
    const cortes = r.piezas.reduce((a, p) => a + p.cantidad, 0);
    const vaciados = r.piezas.reduce((a, p) => a + (p.huecos || []).length * p.cantidad, 0);
    const datos = [
      ["Tipo", T(UNO[r.categoria] || r.categoria)],
      ...(r.estilo ? [["Estilo", T(ESTILO[r.estilo] || r.estilo)]] : []),
      ["Material", TallaGeo.materiales(r).map((x, i) => (i ? materialEnFrase(x.tipo, x.grueso)
        : `${T(MATERIAL[x.tipo] || x.tipo)} ${Tp("de {n} mm", { n: x.grueso })}`)).join(", ")],
      ["Plancha", [...new Set(TallaGeo.materiales(r).map((x) => Tp("{a} × {b} mm", { a: x.plancha[0], b: x.plancha[1] })))].join(", ")],
      ["Unión", T(UNION[r.union] || r.union)],
      ["Por cortar", cuenta(cortes, "1 pieza", "{n} piezas")],
      ["Distintas", cuenta(r.piezas.length, "1 forma", "{n} formas")],
      ["Vaciados", cuenta(vaciados, "1 hueco", "{n} huecos")],
      ...((r.extras || []).length ? [["No corta la CNC", (r.extras || []).map((x) =>
        `${x.cantidad} × ${baja(T(FORMA[x.forma] || x.forma))}`).join(", ")]] : []),
      ...paraQue(r),
    ].map(([k, v]) => `<div class="dato"><dt data-sin-traducir>${esc(T(k))}</dt><dd data-sin-traducir>${esc(v)}</dd></div>`).join("");
    // Cada paso se puede tocar: el 3D muestra las piezas de ese paso saliendo, las ya puestas en su lugar y las que faltan
    // de fantasma. Es la vista explosionada, pero de a un paso. Sin WebGL no hay nada que mostrar, así que el paso no se toca
    // y tampoco se promete: queda como texto, y los pasos igual se leen.
    const pasos = (r.armado || []).map((a, i) => (E.sinGL
      ? `<li data-sin-traducir>${esc(suyo(a.texto))}</li>`
      : `<li><button type="button" class="paso" data-paso="${i + 1}"
        aria-pressed="${E.paso === i + 1}"><span data-sin-traducir>${esc(suyo(a.texto))}</span></button></li>`)).join("");
    // Un proyecto que se bajó de la comunidad dice de quién es y muestra la foto de cómo le quedó a esa persona.
    const bajado = esBajado(), foto = bajado ? E.fotos[r.id] : "";
    return `<h2 data-sin-traducir data-descifra="ficha" data-clave="${esc(r.id)}">${esc(suyo(r.nombre))}</h2>
      ${bajado ? `${foto ? `<img class="ficha-foto" alt="La foto de quien lo hizo" src="data:image/jpeg;base64,${esc(foto)}">` : ""}
        <p class="de-quien" data-sin-traducir>${esc(Tp("Diseño de @{autor}, de la comunidad de Talla.", { autor: r.autor || "" }))}</p>` : ""}
      <p class="suave" data-sin-traducir>${esc(suyo(r.descripcion))}</p>
      ${r.categoria === "repuesto" ? `<p class="aviso-ojo">${NO_ORIGINAL}</p>` : ""}
      ${avisoEmpalme(r) ? `<p class="aviso-ojo aviso-empalme" data-sin-traducir>${esc(avisoEmpalme(r))}</p>` : ""}
      ${r.replica ? replicaFicha(r) : ""}
      <dl class="datos">${datos}</dl>
      ${pasos ? `<h3>Cómo se arma</h3>${E.sinGL ? "" : `<p class="suave pista">Toca un paso para verlo en 3D.</p>`}
      <ol class="armado">${pasos}</ol>` : ""}
      ${comoSeUsa(r)}
      ${aguanta()}
      <p class="aviso-corte">El código para tu máquina y su simulación están en la pestaña «Corte».</p>
      ${hojasZona(r)}
      ${esMio() ? `${zonaPublicar()}<div class="zona-eliminar no-impreso">
        <button type="button" class="pz-boton pz-peligro" id="eliminar"${E.eliminando ? " disabled" : ""}>${E.eliminando ? "Eliminando…" : "Elimina este proyecto"}</button>
        <p class="suave">Sale de tu lista. Talla guarda una copia en su papelera, por si fue sin querer.</p></div>`
      : bajado ? `<div class="zona-eliminar no-impreso">
        <button type="button" class="pz-boton pz-peligro" id="eliminar"${E.eliminando ? " disabled" : ""}>${E.eliminando ? "Quitando…" : "Quita este proyecto"}</button>
        <p class="suave">Sale de tu lista. Lo puedes bajar de nuevo cuando quieras.</p></div>`
      : !E.propuesta ? `<p class="suave zona-eliminar">Este proyecto viene con Talla: no se puede eliminar.</p>` : ""}`;
  }
  /** ¿El proyecto que se mira lo guardó la persona? Solo esos se pueden eliminar; los que vienen con Talla, no. */
  function esMio() {
    if (E.propuesta || !E.receta) return false;
    const en = E.recetas.find((x) => x.id === E.receta.id);
    return !!en && en.origen === "mia";
  }
  /** ¿El proyecto que se mira se bajó de la comunidad? Esos se pueden quitar de la lista, y se pueden bajar de nuevo. */
  function esBajado() {
    if (E.propuesta || !E.receta) return false;
    const en = E.recetas.find((x) => x.id === E.receta.id);
    return !!en && en.origen === "comunidad";
  }
  /** Eliminar un proyecto guardado. Se pregunta antes, con el nombre a la vista, y el foco parte en «Cancelar». */
  async function eliminarProyecto() {
    const bajado = esBajado();
    if (!(esMio() || bajado) || E.eliminando) return;
    const r = E.receta;
    const si = await ui.confirmar(bajado ? { titulo: "¿Quitar este proyecto?",
      texto: "«{nombre}» sale de tu lista. Lo puedes bajar de nuevo cuando quieras.",
      valores: { nombre: suyo(r.nombre) }, si: "Quitar", no: "Cancelar", peligro: true }
      : { titulo: "¿Eliminar este proyecto?",
        texto: "«{nombre}» sale de tu lista. Talla guarda una copia en su papelera, por si fue sin querer.",
        valores: { nombre: suyo(r.nombre) }, si: "Eliminar", no: "Cancelar", peligro: true });
    if (!si) return;
    E.eliminando = true;
    // Uno propio se puede deshacer: se guarda de nuevo. Uno bajado no hace falta: se baja otra vez.
    E.eliminada = bajado ? null : r;
    pintar();
    host.enviar("recetaEliminar", { id: r.id });
  }

  /**
   * ¿Aguanta? Lo que mide ui/motor/resiste.js, en pantalla y con sus números: cuánto se hunde, a qué tensión trabaja y cuánto
   * aguanta el material. Se muestra el cálculo entero, no un visto bueno: un «está bien» sin números no se puede revisar.
   */
  /**
   * «Cómo se usa»: el proyecto terminado y en su lugar (ui/motor/uso.js). Qué dibuja Talla alrededor, qué le falta para
   * usarse y qué hay que mirar. Un tipo de objeto del que no hay nada que decir no lleva la sección.
   */
  function comoSeUsa(r) {
    const u = usoDe(r);
    const dibuja = !E.sinGL && u.cuerpos.length > 0;
    if (!dibuja && !u.necesita.length && !u.avisos.length) return "";
    const lista = (frases) => `<ul class="uso-lista">${frases.map((f) => `<li>${f}</li>`).join("")}</ul>`;
    return `<h3>Cómo se usa</h3>
      ${dibuja ? `<button type="button" class="pz-boton" id="ver-uso" aria-pressed="${E.uso}">${E.uso ? "Deja solo las piezas" : "Míralo en uso"}</button>
        <p class="suave">Talla dibuja el proyecto terminado y en su lugar, con esto:</p>
        ${lista(u.lleva.map((q) => USO_LLEVA[q]).filter(Boolean))}` : ""}
      ${u.avisos.map((a) => `<p class="aviso-ojo" data-sin-traducir>${esc(Tp(a.frase, a.valores))}</p>`).join("")}
      ${u.necesita.length ? `<h4>Lo que le falta para usarse</h4>${lista(u.necesita)}` : ""}
      ${dibuja ? `<p class="aviso-corte">Lo que se dibuja en uso es una referencia. No se corta, no está en la lista de compra y ninguna revisión lo mira.</p>` : ""}`;
  }
  function aguanta() {
    const r = mirando();
    const c = TallaResiste.calculo(r);
    const malos = c.problemas.filter((p) => p.gravedad === "bloquea");
    const avisos = c.problemas.filter((p) => p.gravedad !== "bloquea");
    // Si se para solo y si alguna pieza queda en el aire se revisa también en lo que no recibe peso (una lámpara, un
    // trofeo): lo que el motor dijo de eso se muestra igual, aunque no haya ninguna viga que calcular.
    const dichos = (ps, clase) => ps.map((p) => `<p class="${clase}" data-sin-traducir>${esc(fraseMotor(p))}</p>`).join("");
    if (!c.carga) {
      return `<h3>¿Aguanta?</h3>${dichos(malos, "aviso-malo")}<p class="suave" data-sin-traducir>${esc(Tp(
        "{un} no recibe peso de uso, así que no hay nada que calcular. Decir que aguanta sería inventar.",
        { un: alta(T(UN[r.categoria] || r.categoria)) }))}</p>${dichos(avisos, "suave")}`;
    }
    if (!c.tableros.length) {
      return `<h3>¿Aguanta?</h3>${dichos(malos, "aviso-malo")}
        <p class="suave">No encontré ninguna superficie que reciba el peso, así que no lo calculé.</p>${dichos(avisos, "suave")}`;
    }
    const filas = c.tableros.map((t) => {
      const arreglo = TallaResiste.arreglo(r, t);
      const roto = t.tension > t.admisible;
      return `<li class="resiste${roto ? " malo" : ""}">
        <strong data-sin-traducir>${esc(t.pieza)}</strong>
        <span data-sin-traducir>${esc(Tp("Con {kg} kg al medio de {luz} mm, se hunde {f} mm y trabaja a {t} MPa de los {a} que aguanta el material.",
          { kg: t.carga, luz: t.luz, f: t.flecha, t: t.tension, a: t.admisible }))}</span>
        ${t.refuerzos ? `<span class="suave" data-sin-traducir>${esc(cuenta(t.refuerzos,
          "Lo aguanta su faldón, no el tablero.", "Lo aguantan sus {n} faldones, no el tablero."))}</span>` : ""}
        ${roto && arreglo ? `<span class="suave" data-sin-traducir>${esc(Tp(
          "Para que aguante: {g} mm de grueso, o acortar la luz a {l} mm, o un faldón de canto de {f} mm de alto.",
          { g: arreglo.grueso, l: arreglo.luz, f: arreglo.faldon }))}</span>` : ""}
      </li>`;
    }).join("");
    return `<h3>¿Aguanta?</h3>
      ${dichos(malos, "aviso-malo")}
      <ul class="compra lineas">${filas}</ul>
      ${dichos(avisos, "suave")}
      <p class="aviso-corte">Esto es una viga apoyada en dos puntos con la carga al medio, con valores de manual del material
      y un factor de seguridad de cuatro. Es para frenar una barbaridad, no un cálculo de ingeniería firmado.</p>`;
  }
  function principal() {
    const r = mirando();
    const cabeza = `<header class="barra"><h1 data-sin-traducir>${esc(NOMBRE)}</h1>
      <p class="lema">Diseña y corta en tu CNC</p>
      ${E.pensando ? `<p class="ocupada" aria-hidden="true"><i></i><span>${E.cambia ? (E.corrige ? "Tu IA está corrigiendo los cambios" : "Tu IA está haciendo los cambios") : E.corrige ? "Tu IA está corrigiendo" : ES_VISTA ? "Trayendo un ejemplo" : "Tu IA está diseñando"}</span>
        <span class="lleva-barra" id="lleva-barra" data-sin-traducir></span></p>` : ""}
      <button type="button" class="pz-boton" id="abrir-ajustes">Ajustes</button></header>`;
    if (E.nuevo) return cabeza + mesa();
    if (E.galeria) return cabeza + galeria();
    const apagado = r ? "" : " disabled";
    const t = visor ? Math.round(visor.estado().t * 1000) : 0;
    const enCorte = E.vista === "corte" && !!r;
    const sinPrograma = enCorte && !planDe(r).programas.length;
    return `${cabeza}
      <main class="taller">
        <aside class="lista" aria-label="Proyectos">
          ${pedidor()}
          <h2>Proyectos</h2>
          ${proyectos()}
        </aside>
        <section class="escena">
          ${E.etapas ? panelEtapas() : barraPropuesta()}
          <div class="lienzo-caja${enCorte ? " en-corte" : ""}" id="lienzo-caja">${enCorte
            ? (sinPrograma ? `<p class="sin-gl">Todavía no hay nada que simular: este proyecto no se puede pasar a código. A la derecha dice por qué.</p>`
              : `<p class="sim-rotulo" id="sim-rotulo" role="status" data-sin-traducir></p>`)
            : E.sinGL
            ? `<p class="sin-gl">Este equipo no tiene WebGL, así que no puedo mostrar el 3D. Los planos y la lista de corte igual funcionan.</p>`
            : `<svg class="rotulos" id="rotulos" aria-hidden="true" data-sin-traducir></svg>`}
            ${E.pensando ? `<canvas class="lluvia" id="lluvia" aria-hidden="true"></canvas>
              <p class="pensando"><span role="status">${E.cambia ? (E.corrige ? "Los cambios no pasaron una revisión. Tu IA los corrige, y toca solo esas piezas." : "Tu IA está haciendo los cambios que aceptaste. Toca solo esas piezas.") : E.corrige ? "Tu IA está corrigiendo el diseño. Son varios minutos más." : "Tu IA está diseñando. Demora varios minutos."}</span>
                <span class="lleva" id="lleva" aria-hidden="true" data-sin-traducir></span></p>` : ""}</div>
          ${enCorte ? `<div class="controles sim-controles no-impreso">
            <button type="button" class="pz-boton pz-principal" id="sim-tocar"${sinPrograma ? " disabled" : ""}>Míralo cortar</button>
            <input type="range" id="sim-recorrido" min="0" max="1000" step="1" value="1000" aria-label="El corte, de a poco"${sinPrograma ? " disabled" : ""}>
            <output class="sim-tiempo" id="sim-tiempo" data-sin-traducir></output>
            <div class="pz-seg vistas" role="group" aria-label="A qué velocidad">${VELOCIDADES.map((v) =>
              `<button type="button" data-sim-vel="${v}" aria-pressed="${v === simVel}" data-sin-traducir>×${v}</button>`).join("")}</div>
          </div>` : `<div class="controles no-impreso">
            <button type="button" class="pz-boton" id="explotar" aria-pressed="${E.abierta}"${apagado}>${E.abierta ? "Armar" : "Abrir en el aire"}</button>
            <input type="range" id="recorrido" min="0" max="1000" step="1" value="${t}" aria-label="Abrir en el aire, de a poco"${
              apagado || (E.sinGL ? " disabled" : "")}>
            <button type="button" class="pz-boton" id="alambre" aria-pressed="${E.alambre}"${apagado}>${E.alambre ? "Sólido" : "Bosquejo"}</button>
            <button type="button" class="pz-boton" id="rotular" aria-pressed="${E.rotulos}"${apagado}>Nombres</button>
            ${r && !E.sinGL && usoDe(r).cuerpos.length ? `<button type="button" class="pz-boton" id="en-uso" aria-pressed="${E.uso}">En uso</button>` : ""}
            <div class="pz-seg vistas" role="group" aria-label="Desde dónde mirar">
              <button type="button" data-mira="frente"${apagado}>Frente</button>
              <button type="button" data-mira="lado"${apagado}>Lado</button>
              <button type="button" data-mira="arriba"${apagado}>Arriba</button>
              <button type="button" id="al-centro"${apagado}>Al centro</button>
            </div>
          </div>`}
        </section>
        <aside class="ficha" aria-label="Ficha del proyecto">${columna()}</aside>
      </main>`;
  }
  /**
   * La superficie de corte de la máquina: lo que la fresa alcanza de tope a tope. Es el dato de la máquina que más pesa:
   * dice qué pieza no cabe, en qué paños hay que trozar una plancha y, cuando llegue el código G, cómo se acomodan los
   * cortes para no botar material. Mientras nadie la mida, es la nominal de una 6090 y la app lo dice.
   */
  function maquina() {
    const [x, y] = TallaFresas.MAQUINA.area, medida = TallaFresas.MAQUINA.areaMedida;
    const campo = (id, texto, v) => `<label class="pz-campo"><span>${texto}</span><input id="${id}" type="number" inputmode="numeric"
      min="100" max="5000" step="1" value="${medida ? v : ""}" placeholder="${v}" data-sin-traducir></label>`;
    return `<p class="suave">La superficie de corte es lo que la fresa alcanza de tope a tope. No es la medida de la mesa. Con esto Talla sabe qué pieza cabe y cómo acomodar los cortes para no botar material.</p>
      <div class="medidas dos">${campo("sup-x", "Ancho, eje X (mm)", x) + campo("sup-y", "Largo, eje Y (mm)", y)}</div>
      <p class="suave" data-sin-traducir>${esc(medida ? Tp("Talla trabaja con tu medida: {x} × {y} mm.", { x, y })
        : Tp("Sin medir: Talla usa {x} × {y} mm, la nominal de una 6090. Para medirla, lleva la máquina de un tope al otro en cada eje y anota cuánto se movió.", { x, y }))}</p>
      ${franjaLibre()}
      <p class="pz-campo"><span>Cuando un encaje pide una fresa fina</span></p>${cuantasFresas()}
      <p class="pz-campo"><span>El control de tu máquina</span></p>${controlAjustes()}`;
  }
  /**
   * La franja libre: cuánto se deja sin tocar en cada orilla del paño, para las prensas. La fresa no entra ahí, ni cortando
   * ni de viaje. Con lo que Talla deja siempre (3 mm) no cabe una prensa: quien sujeta por las orillas anota cuánto se meten.
   */
  function franjaLibre() {
    const F = TallaFresas, m = F.MAQUINA.margen, suya = m !== F.MARGEN, b = TallaAlcanza.borde();
    return `<div class="medidas dos"><label class="pz-campo"><span>Franja libre por lado (mm)</span><input id="sup-margen" type="number"
        inputmode="numeric" min="0" max="${F.MARGEN_MAX}" step="1" value="${suya ? m : ""}" placeholder="${F.MARGEN}" data-sin-traducir></label></div>
      <p class="suave" data-sin-traducir>${esc(suya
        ? Tp("La fresa no entra en los {m} mm de cada orilla de la tabla: ahí van tus prensas. Las piezas quedan a {b} mm del borde o más.", { m, b })
        : Tp("Sin anotar: Talla deja {m} mm en cada orilla, y ahí no cabe una prensa. Si sujetas la tabla por las orillas, mide cuánto se meten tus prensas y anótalo: 20 mm son 2 cm.", { m }))}</p>`;
  }
  /**
   * Las lecciones: en qué reglas han fallado los diseños de la IA en este taller (ui/motor/lecciones.js). Se ven, y cada
   * una se puede olvidar. Lo anotado es la regla y un contador: nada del diseño ni de lo que la persona escribió.
   */
  function aprendidoAjustes() {
    const lista = TallaLecciones.lista(E.aprendido);
    if (!lista.length) {
      return `<p class="suave">Todavía nada. Cuando un diseño de tu IA no pasa una revisión, Talla anota qué regla falló y se la recuerda a tu IA en el pedido siguiente, para que no se repita.</p>`;
    }
    return `<p class="suave" data-sin-traducir>${esc(Tp("Las reglas en que han fallado los diseños de tu IA. Las {n} que más fallan van en cada pedido, para que no se repitan. Talla anota la regla y cuántas veces: nada del diseño ni de lo que escribiste, y no sale de este computador.",
        { n: TallaLecciones.CUANTAS }))}</p>
      <ul class="aprendido">${lista.map((x) => `<li><span data-sin-traducir>${esc(T(TallaLecciones.LECCIONES[x.id].dice))}</span>
        <span class="veces" data-sin-traducir>${esc(cuenta(x.veces, "1 vez", "{n} veces"))}</span>
        <button type="button" class="pz-boton" data-olvida="${esc(x.id)}">Olvídala</button></li>`).join("")}</ul>
      <button type="button" class="pz-boton" data-olvida="todo">Olvida todo</button>`;
  }
  /**
   * El aprendizaje de la comunidad: en qué reglas fallan los diseños de todos (un repo público de GitHub, solo números).
   * Viene apagado. Conectarse baja ese archivo y lo usa en cada pedido; no manda nada. Compartir lo propio es otro paso,
   * que la persona da cada vez: ve lo que se manda, se abre GitHub en su navegador y lo envía ella con su cuenta.
   */
  function comunidadAjustes() {
    const L = TallaLecciones, si = E.config.comunidad === true;
    const elegir = `<div class="pz-seg" role="group" aria-label="El aprendizaje de la comunidad">
        <button type="button" data-comunidad="no" aria-pressed="${!si}">Solo lo mío</button>
        <button type="button" data-comunidad="si" aria-pressed="${si}">Conectarme</button></div>`;
    if (!si) {
      return `<div class="comunidad">${elegir}<p class="suave">Hoy Talla usa solo lo que aprendió en este computador. Si te conectas, baja de un repositorio público de GitHub en qué reglas fallan los diseños de las demás personas, y se las recuerda a tu IA junto con las tuyas. Bajar no manda nada tuyo.</p></div>`;
    }
    const c = E.comunidad, d = c.datos;
    const estado = c.estado === "trayendo" ? "Bajando lo que aprendió la comunidad…"
      : c.estado === "sin-conexion" ? (d ? "No pude conectarme. Talla usa lo que bajó la última vez." : "No pude conectarme, y todavía no hay nada bajado. Revisa tu conexión y vuelve a abrir Ajustes.")
        : d && d.aportes ? "" : "La comunidad todavía no tiene nada anotado. Puedes ser de los primeros en compartir.";
    const top = d ? L.masFallan(d, "", [], L.CUANTAS) : [];
    const lista = top.length ? `<p class="suave" data-sin-traducir>${esc(Tp("Lo que más falla en los diseños de todos, en {aportes}. En cada pedido van hasta {n} de estas reglas, primero las del tipo de objeto que elegiste.",
      { aportes: cuenta(d.aportes, "1 aporte", "{n} aportes"), n: L.DE_TODOS }))}</p>
      <ul class="aprendido de-todos">${top.map((x) => `<li><span data-sin-traducir>${esc(T(L.LECCIONES[x.id].dice))}</span>
        <span class="veces" data-sin-traducir>${esc(cuenta(x.veces, "1 vez", "{n} veces"))}</span></li>`).join("")}</ul>` : "";
    const falta = aporte();
    const comparte = falta
      ? `<p class="suave">Puedes compartir lo que Talla aprendió aquí. Se manda esto y nada más: el tipo de objeto, la regla y cuántas veces.</p>
        <code class="aporte" data-sin-traducir>${esc(falta.split(",").join(", "))}</code>
        <button type="button" class="pz-boton" id="compartir">Compartir en GitHub</button>
        <p class="suave">Se abre GitHub en tu navegador con eso ya escrito. Lo envías tú, con tu cuenta de GitHub, y queda público a tu nombre. Talla no manda nada sola.</p>`
      : `<p class="suave">${E.antesDeCompartir ? "Quedó anotado como compartido." : "No tienes nada nuevo que compartir."}</p>`;
    const deshacer = E.antesDeCompartir ? `<button type="button" class="pz-boton" id="no-comparti">No lo envié</button>` : "";
    return `<div class="comunidad">${elegir}${estado ? `<p class="suave">${estado}</p>` : ""}${lista}
      ${ES_VISTA ? `<p class="suave">En la vista previa, estos números son de ejemplo.</p>` : ""}${comparte}${deshacer}</div>`;
  }
  function ajustes() {
    const idiomas = [["es", "Español"], ["en", "English"]].map(([c, n]) =>
      `<button type="button" data-idioma="${c}" aria-pressed="${i18n.idioma === c}" lang="${c}" data-sin-traducir>${n}</button>`).join("");
    return `<h3>Idioma</h3><div class="pz-seg" role="group" aria-label="Idioma">${idiomas}</div>
      <h3>Tu máquina</h3>${maquina()}
      <h3>Lo que Talla aprendió</h3>${aprendidoAjustes()}
      <h3>El aprendizaje de la comunidad</h3>${comunidadAjustes()}
      <h3>Apariencia</h3>${tema.selectorHTML()}
      <h3>Tu IA</h3>${ui.filasIA({ ias: E.ias, elegida: E.config.ia })}
      <h3>Actualizaciones</h3>${ui.filaActualizacion()}
      <h3>Acerca de</h3>${ui.acercaDe({ version: E.version, enlaces: ENLACES })}`;
  }
  function pintar() {
    if (bv.soloIdioma) {   // primer uso: el idioma, solo (sin la app detrás ni avisos)
      raiz.innerHTML = `<div class="pantalla-idioma">${bv.html()}</div>`;
      bv.enfocar();
      return;
    }
    const pub = E.publicar ? publicarDialogo() : null;
    if (!pub) E.publicar = null;        // el proyecto que se iba a publicar ya no es el que se mira
    raiz.innerHTML = principal()
      + (bv.activa ? ui.envolver(bv.html(), { id: "t-bv", sinEsc: true }) : "")
      + (pub ? ui.dialogo({ id: "t-publicar", titulo: "Publica tu proyecto", cuerpo: pub.cuerpo, pie: pub.pie }) : "")
      + (E.ajustes ? ui.dialogo({ id: "t-ajustes", titulo: "Ajustes", cuerpo: ajustes(),
        pie: '<button type="button" class="pz-boton pz-principal" data-pz-cerrar>Listo</button>' }) : "")
      + ui.capas();
    const caja = document.getElementById("lienzo-caja");
    // Mirando el corte, la escena es del simulador (un lienzo 2D, que no necesita WebGL); si no, del 3D de siempre.
    const enCorte = !!caja && caja.classList.contains("en-corte") && !caja.querySelector(".sin-gl");
    if (enCorte) caja.prepend(simCrear());
    else if (caja && !E.sinGL) caja.prepend(lienzo);  // el mismo lienzo de siempre, mudado al DOM nuevo, debajo de los nombres
    if (!enCorte && sim) sim.pausar();
    i18n.traducirDOM(raiz);
    ui.despuesDePintar();
    // La lluvia de cotas mientras la IA diseña: el lienzo es nuevo en cada pintado, así que se vuelve a prender.
    if (pararLluvia) { pararLluvia(); pararLluvia = null; }
    const lluvia = document.getElementById("lluvia");
    if (lluvia) pararLluvia = TallaEfectos.lluvia(lluvia);
    // El nombre de un proyecto se escribe solo la primera vez que aparece, no en cada pintado.
    for (const el of raiz.querySelectorAll("[data-descifra]")) {
      if (escritos.get(el.dataset.descifra) === el.dataset.clave) continue;
      escritos.set(el.dataset.descifra, el.dataset.clave);
      TallaEfectos.descifrar(el);
    }
    marcarEspera();
    if (E.nuevo && E.pensando) { /* la espera ocupa la mesa: no hay muestra */ }
    else if (E.nuevo) { tentativaEnVisor = null; mesaMostrar(elegidoDe(E.nuevo.paso), false); }
    else if (E.vista === "creativa" && mirando() && !E.cargando && !E.pensando) creaAlVisor();
    else if (enCorte) { creaFuera(); simAlDia(); }
    else { creaFuera(); if (visor) visor.pedir(); }
  }
  let pararLluvia = null;
  const escritos = new Map();
  /**
   * Cuánto lleva la IA. Un diseño de verdad demora varios minutos (casi 6 la vez que se midió), y una pantalla quieta hace dudar de si el pedido
   * partió: el reloj a la vista lo contesta. Se escribe sin repintar, una vez por segundo.
   */
  let relojIA = 0;
  function marcarEspera() {
    if (!E.pensando) return;
    const s = Math.max(0, Math.round((Date.now() - (E.desde || Date.now())) / 1000));
    const t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    const el = document.getElementById("lleva"), barra = document.getElementById("lleva-barra");
    if (el) el.textContent = Tp("Lleva {t}", { t });
    if (barra) barra.textContent = t;
    const etapa = document.getElementById("lleva-etapa");
    if (etapa && E.etapas) etapa.textContent = reloj(Math.max(0, Math.round((Date.now() - E.etapas.desde) / 1000)));
  }
  /** Sale de la mesa y vuelve al taller, con el proyecto que se estaba mirando otra vez en la escena. */
  function cerrarMesa() {
    E.nuevo = null;
    E.problemas = []; E.fallo = ""; E.negado = "";
    mirada.clave = "";
    clearTimeout(mirada.reloj);
    pintar();
    const r = mirando();
    if (r) mostrarReceta(r);
    else if (visor) visor.poner(null);
  }

  // ── Lo que hace la persona ──
  /** La superficie de corte como va en la config y en el pedido: «600x900». */
  const superficie = () => TallaFresas.MAQUINA.area.map((v) => Math.round(v)).join("x");
  /** Lleva a la vista lo que acaba de pasar: en una pantalla chica puede quedar debajo de lo que se estaba mirando. */
  function aLaVista(selector) {
    const el = document.querySelector(selector);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }
  function pedirDisenio(respuestas) {
    // Con las fotos a medio leer, o el dibujo a medio calcar, el pedido saldría sin ellos.
    if (E.pensando || (E.nuevo && (E.nuevo.fotoLee || E.nuevo.calcoLee))) return;
    E.etapas = null;          // un pedido nuevo parte de cero: lo que quedó detenido se deja
    const escrito = E.pedido.trim();
    if (E.nuevo && mesaFalta(E.nuevo)) return toast(mesaFalta(E.nuevo), { error: true });
    if (E.nuevo && replicaSinNombre(E.nuevo)) return;
    // En el taller no hay nada elegido: sin texto no hay qué pedir. Se dice, y el cursor queda donde hay que escribir.
    if (!E.nuevo && escrito.length < 3) {
      toast(mirando() ? "Escribe primero qué le cambiarías." : "Escribe primero qué quieres hacer.", { error: true });
      const campo = document.getElementById("pedido");
      if (campo) campo.focus();
      return;
    }
    // En la mesa, lo elegido ya es un pedido completo: si la persona no escribe nada más, va la frase que tiene a la vista.
    const pedido = escrito.length >= 3 ? escrito : frasePlana();
    // Lo que la persona respondió a las preguntas de su IA va con su pedido, con sus palabras y dentro del mismo tope.
    const texto = respuestas ? `${pedido}\n\n${respuestas}`.slice(0, PREGUNTAS.pedido) : pedido;
    E.pensando = true;
    E.desde = Date.now();
    E.problemas = []; E.fallo = ""; E.negado = "";
    E.corrige = 0;
    // Lo que parte se recuerda: si el diseño no pasa una revisión, vuelve a la IA con este mismo pedido y el porqué.
    const manda = (datos) => { E.enviado = datos; host.enviar("recetaPedir", datos); };
    clearInterval(relojIA);
    relojIA = setInterval(marcarEspera, 1000);
    pintar();
    aLaVista(".trabajando, .pensando");
    // Un proyecto nuevo manda lo que la persona eligió; con un proyecto a la vista, el pedido es una corrección sobre él.
    if (E.nuevo) {
      const n = E.nuevo, q = conQue(n);
      // La fresa la elige el motor, no la persona y menos la IA: depende del material, de la operación y de esta máquina.
      // Con varios materiales, una por material, con los gruesos que entran en sus encajes.
      const { fresa, texto: mats } = materialesParaPedir(q, otrosDe(n), n.union);
      // «tengo»: lo que hay en el taller. Va como datos (enums y números), y es lo mismo que después se revisa aquí.
      E.pidioCon = tengoParaPedir(n);
      empezarEtapas({
        texto, tipo: n.tipo, estilo: n.estilo || "", material: q.material, union: n.union,
        grueso: String(q.grueso),
        ...(fresa ? { fresa: fresa.id, pasada: String(fresa.corte.pasada) } : {}),
        ...(mats ? { materiales: mats } : {}),
        ...repuestoParaPedir(n),
        ...replicaParaPedir(n),
        ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}),
        ...(n.fotos && n.fotos.length ? { fotos: n.fotos.map((f) => f.datos).join(",") } : {}),
        ...calcoParaPedir(n),
        superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen), aprendido: TallaLecciones.escribir(E.aprendido),
      }, calcoListo(n) ? { contornos: n.calco.calco.contornos, modo: n.calco.modo } : null);
      return;
    }
    const base = mirando();
    // Corregir un diseño hecho con lo que hay en el taller sigue siendo con lo que hay: va la misma lista y se revisa de nuevo.
    E.pidioCon = base ? E.conTengo : null;
    const datos = { texto, ...(base ? { base: paraIA(base) } : {}),
      ...(E.pidioCon ? { tengo: JSON.stringify(E.pidioCon) } : {}), superficie: superficie(), margen: String(TallaFresas.MAQUINA.margen),
      aprendido: TallaLecciones.escribir(E.aprendido) };
    // Con un proyecto a la vista es una corrección: va entera, con la receta a la vista demora menos de un minuto. Sin nada a
    // la vista es un diseño nuevo, y va por etapas.
    if (base) manda(datos);
    else empezarEtapas(datos);
  }
  /**
   * Mirar un paso del armado en 3D: las piezas de ese paso salen al aire, las de los pasos anteriores ya están puestas y las
   * que faltan quedan de fantasma. Tocar el mismo paso otra vez lo apaga y vuelve el proyecto armado.
   * Un paso que no nombra ninguna pieza (pegar, lijar, atornillar a la pared) muestra el proyecto entero armado: no hay nada
   * que sacar del conjunto para ese paso.
   */
  function mirarPaso(n) {
    const r = mirando();
    const armado = (r && r.armado) || [];
    const a = armado[n - 1];
    if (!a) return;
    if (E.paso === n) {                 // tocarlo de nuevo: se apaga
      E.paso = 0;
      E.abierta = false;
      if (visor) visor.explotar(0, 600);
      return pintar();
    }
    E.paso = n;
    E.abierta = false;
    const ahora = a.piezas || [];
    const previas = armado.slice(0, n - 1).flatMap((x) => x.piezas || []);
    const todas = r.piezas.map((p) => p.id);
    if (visor) visor.paso(ahora, ahora.length ? previas : todas, 600);
    pintar();
  }

  /** Un paso atrás: deshace el último cambio de la IA y vuelve a lo que se miraba antes de pedirlo.
   *
   * Nada se pierde al deshacer, porque todavía no hay controles para cambiar una receta a mano: lo único que la cambia es la
   * IA, y cada cambio suyo está en la pila. Cuando existan los controles (deslizadores, material, unión), hay que avisar antes
   * de botar lo que la persona cambió después del cambio de la IA. */
  function deshacer() {
    if (!E.propuesta) return;
    const antes = E.pila.pop() || { receta: null, propuesta: null, conTengo: null };
    E.paso = 0;
    E.receta = antes.receta;
    E.propuesta = antes.propuesta;
    E.conTengo = antes.conTengo || null;
    E.problemas = []; E.fallo = ""; E.negado = "";
    pintar();
    const r = mirando();
    if (r) mostrarReceta(r);
    if (E.sinGL) pintar();
  }
  document.addEventListener("click", async (ev) => {
    if (bv.manejarClic(ev) || ui.manejarClic(ev)) return;
    if (tema.manejarClic(ev)) return pintar();
    const b = ev.target.closest("button, .hueco[data-ir]");
    if (!b) return;
    if (b.id === "abrir-ajustes") { E.ajustes = true; pintar(); }
    else if (b.dataset.idioma) {
      E.config.idioma_ui = b.dataset.idioma;
      host.enviar("config", { idioma_ui: b.dataset.idioma });
      await cargarIdioma(b.dataset.idioma);
      pintar();
    } else if (b.dataset.receta) {
      if (b.dataset.receta === E.elegida && !E.propuesta) return;
      abrirProyecto(b.dataset.receta);
    } else if (b.dataset.paso) {
      mirarPaso(Number(b.dataset.paso));
    } else if (creaClic(b)) {
      /* la capa creativa ya lo atendió */
    } else if (corteClic(b)) {
      /* el corte o la simulación ya lo atendieron */
    } else if (cobroClic(b)) {
      /* el presupuesto ya lo atendió */
    } else if (hojasClic(b)) {
      /* el PDF del proyecto ya lo atendió */
    } else if (modeloClic(b)) {
      /* el modelo para imprimir ya lo atendió */
    } else if (compartirClic(b)) {
      /* publicar o la galería ya lo atendieron */
    } else if (b.dataset.vista) {
      E.vista = b.dataset.vista;
      pintar();
    } else if (b.id === "imprimir") {
      window.print();
    } else if (b.id === "abrir-nuevo") {
      // Parte de lo que la app ya sabe del taller: con qué material y qué unión se trabaja aquí. Y si hay cosas anotadas en
      // el taller, parte usándolas: quien las anotó es porque quiere gastarlas.
      const a = aprendido();
      E.nuevo = { paso: "tipo", tipo: a.tipo, estilo: a.estilo, material: a.material, grueso: a.grueso, union: a.union,
        con: E.tengo.length ? "tengo" : "plancha", grupo: "", agrega: null, seccion: M.seccion(a.tipo), suyo: false, otros: [] };
      // Se parte de lo que conviene para ese tipo y ese estilo, no del último material que se usó para otra cosa.
      aplicarSugerido(E.nuevo);
      E.pedido = "";
      E.problemas = []; E.fallo = ""; E.negado = "";
      mirada.clave = "";
      pintar();
    } else if (b.id === "cancelar-nuevo") {
      cerrarMesa();
    } else if (b.id === "replica-busca") {
      investigar();
    } else if (b.id === "replica-deja" && E.nuevo && E.nuevo.replica) {
      // Lo que responda después se bota: recetaInvestigada mira que siga buscando.
      E.nuevo.replica.busca = null;
      clearInterval(relojBusca);
      pintar();
      const boton = document.getElementById("replica-busca");
      if (boton) boton.focus();
    } else if (b.id === "calco-quita" && E.nuevo && !E.pensando && !E.nuevo.calcoLee) {
      E.nuevo.calco = null;
      E.nuevo.calcoFallo = "";
      pintar();
      const sigue = document.getElementById("calco-imagen");
      if (sigue) sigue.focus();
    } else if (b.dataset.fotoQuita !== undefined && E.nuevo && !E.pensando && !E.nuevo.fotoLee) {
      const i = Number(b.dataset.fotoQuita), fotos = E.nuevo.fotos || [];
      E.nuevo.fotos = fotos.filter((_, k) => k !== i);
      E.nuevo.fotoFallo = null;
      pintar();
      // El foco queda en la foto que tomó su lugar, o en «Suma otra foto».
      const sigue = document.querySelector(`[data-foto-quita="${Math.min(i, E.nuevo.fotos.length - 1)}"]`)
        || document.getElementById("foto-referencia");
      if (sigue) sigue.focus();
    } else if (b.dataset.ir) {
      irAPaso(b.dataset.ir);
    } else if (b.id === "mesa-sigue" || b.id === "mesa-atras") {
      irAPaso(PASOS[PASOS.indexOf(E.nuevo.paso) + (b.id === "mesa-sigue" ? 1 : -1)]);
    } else if (b.dataset.op !== undefined && E.nuevo && PASOS.includes(E.nuevo.paso)) {
      elegirOpcion(b.dataset.op);
    } else if (b.dataset.con && E.nuevo) {
      E.nuevo.con = b.dataset.con === "tengo" ? "tengo" : "plancha";
      E.nuevo.agrega = null;
      pintar();
    } else if (b.dataset.grueso && E.nuevo) {
      E.nuevo.grueso = Number(b.dataset.grueso);
      E.nuevo.suyo = true;
      pintar();
    } else if (b.id === "usar-sugerido" && E.nuevo) {
      E.nuevo.con = "plancha";          // lo sugerido es una plancha que se compra: deja de usarse lo que hay en el taller
      aplicarSugerido(E.nuevo, true);
      mirada.clave = "";
      pintar();
    } else if (b.dataset.seccion && E.nuevo && M.SECCIONES[b.dataset.seccion]) {
      E.nuevo.seccion = b.dataset.seccion;
      pintar();
    } else if (b.dataset.ajuste && E.nuevo && AJUSTE[b.dataset.ajuste] != null) {
      // Otro ajuste trae su holgura sugerida: la que estaba escrita era la del ajuste anterior.
      E.nuevo.ajuste = b.dataset.ajuste;
      E.nuevo.holgura = "";
      pintar();
    } else if (b.dataset.grupo && E.nuevo) {
      E.nuevo.grupo = b.dataset.grupo;
      pintar();
    } else if (b.id === "otro-suma" && E.nuevo && (E.nuevo.otros || []).length < MATERIALES_MAX) {
      // Parte de un material distinto del de arriba: madera con acrílico, o acrílico con terciado.
      const q = conQue(E.nuevo), material = q.material === "acrilico" ? "terciado" : "acrilico", gs = M.GRUESOS[material] || [5];
      E.nuevo.otros = [...(E.nuevo.otros || []), { material, grueso: gs[Math.floor(gs.length / 2)], para: "" }];
      pintar();
      const ultimo = document.querySelector(`[data-otro-material="${E.nuevo.otros.length - 1}"]`);
      if (ultimo) ultimo.focus();
    } else if (b.dataset.otroGrupo && E.nuevo && (E.nuevo.otros || []).length < MATERIALES_MAX) {
      const g = gruposTablas().find((x) => x.clave === b.dataset.otroGrupo);
      if (g) E.nuevo.otros = [...(E.nuevo.otros || []), { material: g.material, grueso: Number(g.grueso), para: "" }];
      pintar();
    } else if (b.dataset.otroQuita !== undefined && E.nuevo) {
      const i = Number(b.dataset.otroQuita);
      E.nuevo.otros = (E.nuevo.otros || []).filter((_, k) => k !== i);
      pintar();
      const sigue = document.querySelector(`[data-otro-quita="${Math.min(i, E.nuevo.otros.length - 1)}"]`) || document.getElementById("otro-suma");
      if (sigue) sigue.focus();
    } else if ((b.id === "ag-tabla" || b.id === "ag-extra") && E.nuevo) {
      const a = aprendido();
      E.nuevo.agrega = b.id === "ag-tabla"
        ? { que: "tabla", material: MATERIAL[a.material] ? a.material : "pino", grueso: "", ancho: "", largo: "", cantidad: "1" }
        : { que: "extra", forma: "barra-redonda", material: "acero", m0: "", m1: "", largo: "", cantidad: "1", corte: "mano" };
      pintar();
      const primero = raiz.querySelector(".agrega input");
      if (primero) primero.focus();
    } else if (b.id === "ag-fuera" && E.nuevo) {
      E.nuevo.agrega = null;
      pintar();
    } else if (b.dataset.agMaterial && E.nuevo && E.nuevo.agrega) {
      E.nuevo.agrega.material = b.dataset.agMaterial;
      pintar();
    } else if (b.dataset.agForma && E.nuevo && E.nuevo.agrega) {
      const ag = E.nuevo.agrega;
      ag.forma = b.dataset.agForma;
      // Cada forma viene en ciertos materiales: si el elegido no la tiene, pasa al primero que sí.
      if (!Cu.MATERIALES[ag.material].includes(ag.forma)) ag.material = Object.keys(Cu.MATERIALES).find((m) => Cu.MATERIALES[m].includes(ag.forma));
      ag.m0 = ag.m1 = "";
      pintar();
    } else if (b.dataset.agCorte && E.nuevo && E.nuevo.agrega) {
      E.nuevo.agrega.corte = b.dataset.agCorte;
      pintar();
    } else if (b.id === "ag-listo" && E.nuevo && E.nuevo.agrega) {
      const x = anotado(E.nuevo.agrega);
      if (!x) return toast("Falta una medida, o hay una que no puede ser. Revísalas.", { error: true });
      if (E.tengo.length >= 12) return toast("Ya anotaste 12 cosas, que es el tope.", { error: true });
      E.tengo.push(x);
      E.nuevo.agrega = null;
      if (x.que === "tabla") E.nuevo.grupo = x.material + "|" + x.grueso;
      guardarTengo();
      pintar();
    } else if (b.dataset.quita !== undefined && E.nuevo) {
      E.tengo.splice(Number(b.dataset.quita), 1);
      guardarTengo();
      pintar();
    } else if (b.id === "disenar") {
      if (E.nuevo) preguntarAntes();
      else pedirDisenio();
    } else if (b.id === "preguntas-sigue" || b.id === "preguntas-saltar") {
      responderPreguntas(b.id === "preguntas-sigue");
    } else if (b.id === "vistazo-saltar") {
      saltarMirada();
    } else if (b.dataset.preg !== undefined && E.nuevo && E.nuevo.preguntas && E.nuevo.preguntas.elegidas) {
      // Una opción de una pregunta: tocar la elegida la suelta.
      const pq = E.nuevo.preguntas, i = Number(b.dataset.preg), k = Number(b.dataset.opcion);
      pq.elegidas[i] = pq.elegidas[i] === k ? -1 : k;
      pintar();
    } else if (b.id === "guardar") {
      if (!E.propuesta || E.guardando) return;
      E.guardando = true;
      pintar();
      // Un cambio de la capa creativa a un proyecto de la persona se guarda sobre ese proyecto, no como uno más.
      const encima = (deCapa.has(E.propuesta) || corregidas.has(E.propuesta)) && E.receta && E.propuesta.id === E.receta.id
        && E.recetas.some((x) => x.id === E.receta.id && x.origen === "mia");
      host.enviar("recetaGuardar", encima ? { receta: JSON.stringify(E.propuesta), reemplaza: E.receta.id }
        : { receta: JSON.stringify(E.propuesta) });
    } else if (b.dataset.fresas) {
      E.config.fresas = b.dataset.fresas === "varias" ? "varias" : "una";
      host.enviar("config", { fresas: E.config.fresas });
      pintar();
    } else if (b.dataset.control) {
      // El control de la máquina: el código de cada proyecto se vuelve a escribir para él la próxima vez que se mire.
      E.config.control = TallaCodigo.control(b.dataset.control);
      host.enviar("config", { control: E.config.control });
      pintar();
    } else if (b.id === "charla-preguntar") {
      preguntar();
    } else if (b.id === "charla-si" || b.id === "charla-no") {
      decidir(b.id === "charla-si");
    } else if (b.dataset.charlaPieza !== undefined) {
      elegirPieza(b.dataset.charlaPieza, null);
    } else if (b.dataset.compra !== undefined || b.dataset.noTengo !== undefined) {
      tengoMaterial(Number(b.dataset.compra !== undefined ? b.dataset.compra : b.dataset.noTengo), b.dataset.compra !== undefined);
    } else if (b.id === "charla-borrar") {
      borrarCharla();
    } else if (b.id === "corregir") {
      corregirConIA();
    } else if (b.id === "maneras-ver" || b.id === "maneras-cerrar") {
      verManeras(b.id === "maneras-ver");
    } else if (b.dataset.manera) {
      elegirManera(b.dataset.manera);
    } else if (b.id === "maneras-usar") {
      // Dibujar y revisar un diseño grande demora unos segundos: primero se dice, después se hace.
      const g = E.propuesta ? encajesDe.get(E.propuesta) : null;
      if (!g || g.usando || E.pensando || E.etapas || E.guardando || !manerasListas(g)) return;
      g.usando = true;
      pintar();
      setTimeout(() => { g.usando = false; if (encajesDe.get(E.propuesta) === g) usarManeras(); else pintar(); }, 30);
    } else if (b.id === "etapa-repite") {
      repetirEtapa();
    } else if (b.id === "etapa-sigue") {
      if (!E.etapas || !E.etapas.falla || !E.etapas.hechas[E.etapas.falla.indice] || E.pensando) return;
      // La persona vio lo que le falta y sigue igual: eso ya no detiene las etapas que vienen. Sigue pendiente en el diseño.
      E.etapas.conocidos.push(...E.etapas.falla.problemas.map(TallaEtapas.clave));
      E.etapas.falla = null;
      seguirEtapas();
    } else if (b.id === "etapa-mira") {
      if (E.etapas && E.etapas.hechas.length && !E.pensando) terminarEtapas();
    } else if (b.dataset.olvida) {
      // Olvidar una lección (o todas): deja de ir en el pedido a la IA. Si vuelve a fallar, se anota de nuevo.
      // Lo olvidado tampoco se comparte: sale de la cuenta por tipo de objeto.
      if (b.dataset.olvida === "todo") { E.aprendido = {}; E.porTipo = {}; E.compartido = {}; }
      else {
        delete E.aprendido[b.dataset.olvida];
        E.porTipo = TallaLecciones.sinRegla(E.porTipo, b.dataset.olvida);
        E.compartido = TallaLecciones.sinRegla(E.compartido, b.dataset.olvida);
      }
      E.antesDeCompartir = null;
      E.config.aprendido = TallaLecciones.escribir(E.aprendido);
      E.config.aprendido_tipos = TallaLecciones.escribirPorTipo(E.porTipo);
      E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
      host.enviar("config", { aprendido: E.config.aprendido, aprendido_tipos: E.config.aprendido_tipos, compartido: E.config.compartido });
      pintar();
    } else if (b.dataset.comunidad) {
      // Conectarse al aprendizaje de la comunidad, o volver a usar solo lo propio. Viene apagado: lo decide la persona.
      E.config.comunidad = b.dataset.comunidad === "si";
      host.enviar("config", { comunidad: E.config.comunidad });
      if (E.config.comunidad) traerComunidad();
      else E.comunidad = { estado: "", datos: null };
      pintar();
    } else if (b.id === "compartir") {
      // Lo que se manda es lo que está escrito en pantalla. La app nativa arma la dirección y abre el navegador.
      const cuentas = aporte();
      if (cuentas) host.enviar("comunidadCompartir", { cuentas });
    } else if (b.id === "no-comparti" && E.antesDeCompartir) {
      E.compartido = E.antesDeCompartir;
      E.antesDeCompartir = null;
      E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
      host.enviar("config", { compartido: E.config.compartido });
      pintar();
    } else if (b.id === "quitar") {
      deshacer();
    } else if (b.id === "eliminar") {
      eliminarProyecto();
    } else if (b.id === "explotar") {
      E.abierta = !E.abierta;
      E.paso = 0;
      if (visor) visor.explotar(E.abierta ? 1 : 0);
      pintar();
    } else if (b.id === "alambre") {
      E.alambre = !E.alambre;
      if (visor) visor.compilar(E.alambre ? 0 : 1, 700);
      pintar();
    } else if (b.id === "rotular") {
      E.rotulos = !E.rotulos;
      pintar();
    } else if (b.id === "en-uso" || b.id === "ver-uso") {
      E.uso = !E.uso;
      usoAlVisor();
      pintar();
    } else if (b.dataset.mira) {
      const v = { frente: [0, 0.04], lado: [Math.PI / 2, 0.04], arriba: [0, 1.45] }[b.dataset.mira];
      if (visor && v) visor.mirar(v[0], v[1], 650);
    } else if (b.id === "al-centro") {
      if (visor) { visor.mirar(0.6, 0.42, 650); visor.zoom(1); }
    }
  });
  /** Elegir una tarjeta de la mesa. Cambiar el material cambia la fresa y los gruesos, así que esto sí se repinta. */
  function elegirOpcion(id) {
    const n = E.nuevo;
    if (n.paso === "tipo" && UNO[id]) {
      n.tipo = id;
      n.seccion = M.seccion(id);
      aplicarSugerido(n);
    } else if (n.paso === "union" && UNION[id]) n.union = id;
    else if (n.paso === "estilo" && (id === "" || ESTILO[id])) {
      n.estilo = id;
      aplicarSugerido(n);
    } else if (n.paso === "material" && MATERIAL[id]) {
      n.material = id;
      n.suyo = true;
      // El grueso sigue al material: el que conviene en este material para lo elegido. Si no hay ficha, el más parecido.
      const gs = M.GRUESOS[id] || [], g = Number(n.grueso) || 15;
      const conviene = M.gruesoPara(n.tipo, n.estilo, id);
      if (conviene) n.grueso = conviene;
      else if (gs.length && !gs.includes(g)) n.grueso = gs.reduce((a, x) => (Math.abs(x - g) < Math.abs(a - g) ? x : a), gs[0]);
    } else return;
    pintar();
    const tarjeta = raiz.querySelector(`.opcion[data-op="${CSS.escape(id)}"]`);
    if (tarjeta) tarjeta.focus({ preventScroll: true });
  }
  // Dos veces sobre una tarjeta: elegirla y seguir. Es el atajo de quien ya sabe lo que quiere.
  document.addEventListener("dblclick", (ev) => {
    if (!E.nuevo || E.nuevo.paso === "pedido" || !ev.target.closest) return;
    if (ev.target.closest(".opcion[data-op]")) irAPaso(PASOS[PASOS.indexOf(E.nuevo.paso) + 1]);
  });
  // Mirar antes de elegir: pasar el puntero o el foco por una tarjeta muestra su dibujo en 3D y su explicación, sin elegirla.
  // Al salir de las tarjetas vuelve lo elegido.
  let espera = 0;
  const mirar = (id) => {
    clearTimeout(espera);
    // La opción es de ESTE paso. Si la persona toca una tarjeta y aprieta «Sigue» antes de que pase la espera, la opción ya
    // no existe en el paso nuevo: mostrarla ahí explicaba un material en el paso de las uniones.
    const paso = E.nuevo && E.nuevo.paso;
    espera = setTimeout(() => { if (E.nuevo && E.nuevo.paso === paso) mesaMostrar(id, true); }, 90);
  };
  const tarjetaDe = (ev) => (E.nuevo && !E.pensando && ev.target.closest ? ev.target.closest(".opcion[data-op]") : null);
  document.addEventListener("pointerover", (ev) => {
    const o = ev.pointerType === "touch" ? null : tarjetaDe(ev);
    if (o) mirar(o.dataset.op);
  });
  document.addEventListener("focusin", (ev) => {
    const o = tarjetaDe(ev);
    if (o) mirar(o.dataset.op);
  });
  document.addEventListener("pointerout", (ev) => {
    const o = tarjetaDe(ev);
    const grupo = o && o.closest(".opciones");
    if (grupo && !(ev.relatedTarget && grupo.contains(ev.relatedTarget))) mirar(elegidoDe(E.nuevo.paso));
  });
  document.addEventListener("keydown", (ev) => {
    if (ui.manejarTecla(ev)) return;
    // Los huecos de la frase son texto con rol de botón: Enter y Espacio hacen lo que hace el clic.
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches(".hueco[data-ir]")) {
      ev.preventDefault();
      return irAPaso(ev.target.dataset.ir);
    }
    // ⌘/Ctrl + Enter en el pedido: diseñar sin soltar el teclado.
    if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && ev.target.id === "pedido") {
      ev.preventDefault();
      return E.nuevo ? preguntarAntes() : pedirDisenio();
    }
    if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && ev.target.id === "charla-texto") {
      ev.preventDefault();
      return preguntar();
    }
    // ⌘/Ctrl + Z: deshacer el cambio de la IA, como en cualquier app. Dentro de un cuadro de texto deshace lo escrito.
    if ((ev.key === "z" || ev.key === "Z") && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && E.propuesta
        && ev.target.id !== "pedido" && ev.target.id !== "charla-texto") {
      ev.preventDefault();
      return deshacer();
    }
    bv.manejarTecla(ev);
  });
  document.addEventListener("change", (ev) => {
    // Un cambio que propuso la IA, marcado o no: con un sí se hacen solo los marcados.
    if (ev.target.dataset && ev.target.dataset.cambio !== undefined) {
      const c = charlaDe(mirando()), t = c && c.turnos[c.turnos.length - 1];
      if (t && t.quien === "ia" && !t.decidio) t.marcados[Number(ev.target.dataset.cambio)] = ev.target.checked;
      return pintar();
    }
    // La foto del proyecto que se va a publicar.
    if (ev.target.id === "foto") { elegirFoto(ev.target.files && ev.target.files[0]); return; }
    // La foto de referencia del último paso de la mesa.
    if (ev.target.id === "foto-referencia") { elegirFotosReferencia([...(ev.target.files || [])]); return; }
    // El dibujo que se calca, en el mismo paso: la imagen y sus ajustes.
    if (ev.target.id === "calco-imagen") { elegirCalco(ev.target.files && ev.target.files[0]); return; }
    if (ev.target.name === "calco-modo") return ajustarCalco("calco-modo", (k) => { if (TallaAdornos.MODOS.includes(ev.target.value)) k.modo = ev.target.value; });
    if (ev.target.id === "calco-detalle") return ajustarCalco("calco-detalle", (k) => { k.detalle = Number(ev.target.value) || TallaCalco.DETALLE[2]; });
    if (ev.target.id === "calco-umbral") return ajustarCalco("calco-umbral", (k) => { k.umbral = Math.max(1, Math.min(254, Math.round(Number(ev.target.value)) || 128)); });
    if (ev.target.id === "calco-invertir") return ajustarCalco("calco-invertir", (k) => { k.invertir = !!ev.target.checked; });
    // «Es una réplica», en el último paso de la mesa: lo anotado queda, aunque se quite la marca.
    if (ev.target.id === "replica-si" && E.nuevo) {
      E.nuevo.replica = { de: "", medidas: {}, busca: null, hallado: null, fallo: null, ...(E.nuevo.replica || {}), si: ev.target.checked };
      pintar();
      const sigue = document.getElementById(ev.target.checked ? "replica-de" : "replica-si");
      if (sigue) sigue.focus();
      return;
    }
    // La superficie de corte: se guarda cuando están las dos medidas; con las dos vacías vuelve a la nominal.
    if (ev.target.id === "sup-x" || ev.target.id === "sup-y") {
      const [x, y] = ["sup-x", "sup-y"].map((id) => (document.getElementById(id) || {}).value || "");
      if ((x === "") !== (y === "")) return;                      // falta una: se espera a la otra
      if (x !== "" && !TallaFresas.superficie(Math.round(Number(x)), Math.round(Number(y)))) {
        return toast("Esa medida no puede ser: van entre 100 y 5000 mm.", { error: true });
      }
      if (x === "") TallaFresas.superficie(NaN, NaN);
      const valor = TallaFresas.MAQUINA.areaMedida ? superficie() : "";
      E.config.superficie = valor;
      host.enviar("config", { superficie: valor });
      return pintar();
    }
    // La franja libre de cada orilla: vacía vuelve a la de siempre.
    if (ev.target.id === "sup-margen") {
      const v = ev.target.value.trim();
      if (v !== "" && !TallaFresas.franja(Number(v))) {
        TallaFresas.franja(/^\d{1,3}$/.test(E.config.margen || "") ? Number(E.config.margen) : NaN);
        return toast("Esa franja no puede ser: va entre 0 y {max} mm, sin decimales.", { valores: { max: TallaFresas.MARGEN_MAX }, error: true });
      }
      if (v === "") TallaFresas.franja(NaN);
      E.config.margen = v === "" ? "" : String(TallaFresas.MAQUINA.margen);
      host.enviar("config", { margen: E.config.margen });
      return pintar();
    }
    // El presupuesto: al salir de un casillero se guardan las tarifas del taller.
    if (ev.target.id && ev.target.id.startsWith("cobro-")) return cobroEscribe(ev.target, true);
    // La impresora 3D: se guarda al salir de un casillero, cuando están los tres lados.
    if (ev.target.id && ev.target.id.startsWith("m3d-")) return modeloEscribe();
    // Otro material: al cambiar el material, el grueso pasa al más cercano que ese material trae.
    if (ev.target.dataset && ev.target.dataset.otroMaterial !== undefined && E.nuevo) {
      const o = (E.nuevo.otros || [])[Number(ev.target.dataset.otroMaterial)];
      if (o && MATERIAL[ev.target.value]) {
        const gs = M.GRUESOS[ev.target.value] || [];
        o.material = ev.target.value;
        if (gs.length && !gs.includes(o.grueso)) o.grueso = gs.reduce((a, b) => (Math.abs(b - o.grueso) < Math.abs(a - o.grueso) ? b : a));
      }
      pintar();
      const el = document.querySelector(`[data-otro-material="${ev.target.dataset.otroMaterial}"]`);
      return el && el.focus();
    }
    if (ev.target.dataset && ev.target.dataset.otroGrueso !== undefined && E.nuevo) {
      const o = (E.nuevo.otros || [])[Number(ev.target.dataset.otroGrueso)], g = Number(ev.target.value);
      if (o && g >= 0.5 && g <= 100) o.grueso = g;
      pintar();
      const el = document.querySelector(`[data-otro-grueso="${ev.target.dataset.otroGrueso}"]`);
      return el && el.focus();
    }
    // Para qué es otro material: al soltar el campo se pone al día la frase de arriba.
    if (ev.target.dataset && ev.target.dataset.otroPara !== undefined && E.nuevo) return pintar();
    // El grueso escrito a mano se aplica al soltar el campo: al teclear no se repinta (se perdería el foco).
    if (ev.target.id === "n-grueso" && E.nuevo) {
      const g = Number(ev.target.value);
      if (g >= 0.5 && g <= 100) { E.nuevo.grueso = g; E.nuevo.suyo = true; pintar(); }
    }
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.otroPara !== undefined && E.nuevo) {
      // Para qué es otro material: queda anotado sin repintar, así no se pierde el cursor. La IA lo recibe entre <<< y >>>.
      const o = (E.nuevo.otros || [])[Number(el.dataset.otroPara)];
      if (o) o.para = el.value.slice(0, PARA_MATERIAL);
      return;
    }
    if (el.dataset && el.dataset.pregTexto !== undefined) {
      // Lo que se escribe en una pregunta queda anotado sin repintar: así no se pierde el cursor.
      const pq = E.nuevo && E.nuevo.preguntas;
      if (pq && pq.otras) pq.otras[Number(el.dataset.pregTexto)] = el.value.slice(0, PREGUNTAS.respuesta);
      return;
    }
    if (el.id === "recorrido") {
      // La perilla: abrir en el aire a mano, tanto como se quiera y a la velocidad que se quiera.
      const t = Number(el.value) / 1000;
      E.paso = 0;
      if (visor) visor.recorrido(t);
      const abierta = t > 0.5;
      if (abierta !== E.abierta) {
        E.abierta = abierta;
        const b = document.getElementById("explotar");
        if (b) { b.setAttribute("aria-pressed", String(abierta)); b.textContent = T(abierta ? "Armar" : "Abrir en el aire"); }
      }
      for (const p of raiz.querySelectorAll('.paso[aria-pressed="true"]')) p.setAttribute("aria-pressed", "false");
      return;
    }
    if (el.id === "sim-recorrido" && sim) {
      // La barra de la simulación: se va a ese momento del corte, sin repintar. El valor se lee antes de pausar: la pausa
      // avisa, y el aviso deja la barra donde iba el corte.
      const donde = Number(el.value) / 1000;
      sim.pausar();
      sim.ir(donde * sim.total());
      return;
    }
    if (el.id && el.id.startsWith("crea-") && E.crea && E.vista === "creativa") {
      // Las perillas de la capa creativa: al moverlas cambia el dibujo y el 3D, pero no se repinta el panel (se soltaría).
      const r = mirando(), c = E.crea, valor = Number(el.value);
      if (!r || !Number.isFinite(valor)) return;
      if (el.id === "crea-tamano") c.tamano = valor;
      else if (el.id === "crea-giro") c.giro = valor;
      else if (el.id === "crea-corre-x") c.corre = [valor / 100, c.corre[1]];
      else if (el.id === "crea-corre-y") c.corre = [c.corre[0], valor / 100];
      else return;
      c.espera = false;
      const caja = document.getElementById("crea-resultado"), dice = document.getElementById(el.id + "-dice");
      if (caja) { caja.innerHTML = creaResultado(r); i18n.traducirDOM(caja); }
      if (dice) dice.textContent = el.id === "crea-tamano" ? Tp("{n} mm", { n: c.tamano }) : el.id === "crea-giro" ? `${c.giro}°` : "";
      creaAlVisor();
      return;
    }
    if (el.id && el.id.startsWith("cobro-")) return cobroEscribe(el, false);     // la cuenta cambia al teclear, sin repintar
    if (el.dataset && el.dataset.ag && E.nuevo && E.nuevo.agrega) {
      E.nuevo.agrega[el.dataset.ag] = el.value;       // al teclear no se repinta: se perdería el foco
      return;
    }
    if (el.id === "charla-texto") {
      const c = charlaDe(mirando());
      if (c) c.escrito = el.value;    // al teclear no se repinta: se perdería el foco
      return;
    }
    if (el.dataset && el.dataset.para && E.nuevo && PARA[el.dataset.para]) {
      E.nuevo.para = { ...(E.nuevo.para || {}), [el.dataset.para]: el.value.slice(0, PARA[el.dataset.para]) };
      return;                 // al teclear no se repinta: se perdería el foco
    }
    if (el.id === "holgura" && E.nuevo) { E.nuevo.holgura = el.value; return; }
    // Lo de una réplica: al teclear no se repinta, se perdería el foco.
    if (el.id === "replica-de" && E.nuevo && E.nuevo.replica) {
      E.nuevo.replica.de = el.value.slice(0, REPLICA.de);
      E.nuevo.replica.fallo = null;
      return;
    }
    if (el.dataset && el.dataset.replicaMedida && E.nuevo && E.nuevo.replica && REPLICA.medidas.includes(el.dataset.replicaMedida)) {
      E.nuevo.replica.medidas = { ...(E.nuevo.replica.medidas || {}), [el.dataset.replicaMedida]: el.value.slice(0, 8) };
      return;
    }
    if (el.id !== "pedido") return;
    E.pedido = el.value;      // no se repinta al teclear: se perdería el foco
  });

  // ── Lo que manda la app ──
  host.responder({
    async estado(e) {
      Object.assign(E, { config: e.config || {}, version: e.version || "" });
      await cargarIdioma();
      // Talla nace de noche: mientras la persona no elija otra cosa en Ajustes, va en oscuro.
      tema.aplicar(tema.elegir({ config: E.config.tema || "oscuro" }));
      // Lo que hay en el taller, ya limpio (ui/motor/alcanza.js bota lo que no se entiende).
      const hay = TallaAlcanza.leer(E.config.tengo || "[]");
      E.tengo = [...hay.tablas, ...hay.extras];
      // Las tarifas del taller para el presupuesto, ya limpias (ui/motor/presupuesto.js bota lo que no se entiende).
      E.tarifas = TallaPresupuesto.leer(E.config.presupuesto || "");
      // La superficie de corte que la persona midió en su máquina («610x915»). Sin medida, la nominal de una 6090.
      const sup = /^(\d{3,4})x(\d{3,4})$/.exec(E.config.superficie || "");
      TallaFresas.superficie(sup ? Number(sup[1]) : NaN, sup ? Number(sup[2]) : NaN);
      // Lo que Talla aprendió de los diseños que no pasaron: qué reglas fallaron y cuántas veces.
      E.aprendido = TallaLecciones.leer(E.config.aprendido || "");
      // Lo mismo por tipo de objeto, y lo que la persona ya compartió con la comunidad (para no mandarlo dos veces).
      E.porTipo = TallaLecciones.leerPorTipo(E.config.aprendido_tipos || "");
      E.compartido = TallaLecciones.leerPorTipo(E.config.compartido || "");
      // La franja libre de cada orilla que anotó la persona, en mm. Sin el dato, la que Talla deja siempre.
      TallaFresas.franja(/^\d{1,3}$/.test(E.config.margen || "") ? Number(E.config.margen) : NaN);
      ui.actualizacionDisponible(e.actualizacion && e.actualizacion.hay ? e.actualizacion : null, { pintar: false });
      if (!E.iniciada) {
        E.iniciada = true;
        E.cargando = true;
        bv.abrir({ config: E.config, forzar: new URLSearchParams(location.search).has("bienvenida") });
        host.enviar("listaIA");
        host.enviar("recetasListar", {});
        traerComunidad();   // solo si la persona se conectó
      }
      pintar();
    },
    recetasListas(r) {
      E.cargando = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude leer los proyectos.", { error: true }); return pintar(); }
      E.recetas = r.recetas || [];
      if (!E.elegida && E.recetas.length) {
        E.elegida = E.recetas[0].id;
        E.cargando = true;
        host.enviar("recetaLeer", { id: E.elegida });
      }
      pintar();
    },
    recetaLista(r) {
      E.cargando = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude abrir ese proyecto.", { error: true }); return pintar(); }
      E.receta = r.receta;
      // La foto de un proyecto de la comunidad, si todavía no está a mano: sale de lo que ya se bajó a este computador.
      if (r.origen === "comunidad" && r.receta && ID_OBRA.test(String(r.receta.id || "")) && !E.fotos[r.receta.id]) {
        host.enviar("comunidadFotos", { ids: [r.receta.id] });
      }
      pintar();            // primero el DOM, para que el lienzo esté puesto y con su tamaño
      mostrarReceta(r.receta);
      if (E.sinGL) pintar();
    },
    // La segunda capa de validación: la app ya revisó el formato (bin/receta_formato.py), aquí se revisa que las piezas encajen
    // de verdad. Una receta que no se puede armar no se dibuja ni se guarda: se dice qué le pasa y la persona vuelve a pedirla.
    recetaPedida(r) {
      // La respuesta de una etapa de un diseño nuevo. Si ni la idea llegó, sigue como cualquier pedido que no llegó.
      // Una etapa que llega sin nada pendiente (la persona ya miró lo que había o pidió otra cosa) llegó tarde: no cambia lo
      // que la persona está mirando.
      if (r && r.etapa) { if (!E.etapas || !E.pensando || r.etapa !== TallaEtapas.IDS[E.etapas.ahora] || etapaLlega(r)) return; }
      else if (E.etapas) E.etapas = null;
      E.pensando = false;
      clearInterval(relojIA);
      const manual = E.manual;      // la persona apretó «Que tu IA lo corrija» sobre el diseño que está mirando
      E.manual = null;
      if ((!r || !r.ok) && E.respaldo) {
        // La corrección no llegó (la IA se cortó, se demoró o respondió otra cosa). El diseño que ya había llegado sigue
        // aquí, con lo que le falta a la vista: la persona decide si lo corrige de nuevo, lo guarda o lo quita.
        const queda = E.respaldo;
        E.respaldo = null;
        E.corrige = 0;
        return llegaDisenio(queda, "Tu IA no alcanzó a corregirlo. Te dejo el diseño como llegó, con lo que le falta.");
      }
      if ((!r || !r.ok) && manual) {
        // La corrección pedida a mano no llegó: el diseño que se estaba mirando sigue donde estaba.
        E.corrige = 0;
        toast("Tu IA no alcanzó a corregirlo. El diseño sigue aquí, como estaba.", { error: true });
        return pintar();
      }
      if (!r || !r.ok) {
        E.corrige = 0;
        E.problemas = (r && r.problemas) || [];
        E.fallo = (r && r.error) || "Tu IA no pudo con esto.";
        // Un repuesto que no se hace: lo que dijo la IA es texto de afuera, y va con esc() y sin traducir.
        E.negado = r && typeof r.negado === "string" ? r.negado.slice(0, 300) : "";
        toast(E.fallo, { error: true });
        mirada.clave = "";      // la mesa vuelve a mostrar su muestra: durante la espera no estaba
        pintar();
        return aLaVista(".problemas");
      }
      // Lo que tiene una sola respuesta correcta lo arregla Talla aquí mismo, sin otra espera de minutos: la fresa según el
      // diseño de verdad, la profundidad de lo que atraviesa, el alivio de las cajas, los puentes, los números del armado
      // (ui/motor/arregla.js). Ningún arreglo cambia la forma de una pieza, y lo que se arregló se dice.
      // Antes, las piezas largas: si la corrección trae una entera, Talla la parte (ui/motor/empalmes.js).
      // El dibujo calcado es el del diseño que se corrige. Si ese diseño se pidió con él, se sigue exigiendo mientras lo
      // corrige Talla sola o «Que tu IA lo corrija»; cuando la persona pide otra cosa con sus palabras, decide ella.
      const deAntes = E.respaldo ? E.respaldo.receta : E.propuesta || E.receta || null, suCalco = calcoDe.get(deAntes);
      const arreglo = arreglarLlegada(r.receta, deAntes, !r.ejemplo,
        suCalco ? { ...suCalco, exige: suCalco.exige && !!(manual || E.respaldo) } : null);
      const llego = { receta: arreglo.receta, arreglos: arreglo.arreglos, ejemplo: !!r.ejemplo };
      // Después, las capas que quedan tras el formato: que se pueda armar, que aguante el peso de su tipo de objeto, que
      // se pueda cortar con una fresa de verdad en esta máquina, que los adornos se puedan hacer, que salga de lo que hay
      // en el taller (si se pidió así) y que se pueda pasar a código.
      llego.rev = revisarDisenio(llego.receta, E.pidioCon);
      // Lo que no calzó se anota: la regla que falló, no el diseño. El pedido siguiente se la recuerda a la IA.
      if (llego.rev.crudos.length && !llego.ejemplo) anotarLecciones(llego.rev.crudos, llego.receta.categoria);
      if (llego.rev.crudos.length && !E.corrige && E.enviado) {
        // Una vuelta de corrección, sin que la persona tenga que pedirla: el diseño vuelve a la IA con el porqué, en
        // castellano y una frase por problema. Es una sola. El diseño que llegó queda guardado mientras tanto: si la
        // corrección falla o sale peor, se muestra ese. Un diseño que costó minutos no se bota nunca.
        const motivos = [...new Set(llego.rev.crudos.map(fraseParaIA))].slice(0, 20);
        E.respaldo = llego;
        E.corrige = motivos.length;
        E.pensando = true;
        relojIA = setInterval(marcarEspera, 1000);
        host.enviar("recetaPedir", { ...E.enviado, aprendido: TallaLecciones.escribir(E.aprendido),
          rechazada: paraIA(llego.receta), motivos: JSON.stringify(motivos) });
        pintar();
        return aLaVista(".trabajando, .pensando");
      }
      if (manual && llego.rev.crudos.length >= manual.antes) {
        // La corrección no quedó mejor que lo que la persona tiene delante: no se le cambia por algo igual o peor.
        E.corrige = 0;
        toast("La corrección de tu IA no quedó mejor. El diseño sigue aquí, como estaba.", { error: true });
        return pintar();
      }
      if (manual && manual.id && llego.receta.id === manual.id) corregidas.add(llego.receta);
      // Entre el diseño que llegó primero y su corrección, se muestra el que tiene menos cosas pendientes.
      const mejor = E.respaldo && E.respaldo.rev.crudos.length < llego.rev.crudos.length ? E.respaldo : llego;
      E.respaldo = null;
      E.corrige = 0;
      llegaDisenio(mejor);
    },
    // Las medidas del original, que buscó tu IA. Llenan los campos vacíos: lo que la persona ya anotó no se toca. Si la
    // persona dejó de esperar o cerró la mesa, llegan tarde y no se usan.
    recetaInvestigada(x) {
      const n = E.nuevo, rp = n && n.replica;
      if (!rp || !rp.busca) return;
      clearInterval(relojBusca);
      rp.busca = null;
      if (!x || !x.ok) {
        rp.fallo = x && x.plantilla ? { texto: x.plantilla, valores: x.valores || {} } : { texto: (x && x.error) || "Tu IA no alcanzó a buscar." };
        return pintar();
      }
      const encontradas = REPLICA.medidas.filter((k) => x.medidas && typeof x.medidas[k] === "number"
        && x.medidas[k] >= REPLICA.rango[0] && x.medidas[k] <= REPLICA.rango[1]).map((k) => [k, x.medidas[k]]);
      const antes = rp.medidas || {};
      rp.medidas = { ...antes };
      for (const [k, v] of encontradas) if (!String(antes[k] || "").trim()) rp.medidas[k] = String(v);
      const producto = limpioReplica(x.producto, REPLICA.de);
      if (!limpioReplica(rp.de, REPLICA.de) && producto) rp.de = producto;
      rp.hallado = { producto, encontradas, ejemplo: !!x.ejemplo,
        fuentes: (Array.isArray(x.fuentes) ? x.fuentes : []).slice(0, 8)
          .filter((f) => f && typeof f.url === "string" && /^https:\/\/[^\s<>"'`{}\\]{1,292}$/.test(f.url))
          .map((f) => ({ url: f.url, titulo: limpioReplica(f.titulo, 120) })) };
      pintar();
    },
    // Las preguntas de tu IA antes de diseñar. Sin ninguna, el diseño parte de una. Si la persona ya siguió sin ellas o volvió
    // a otro paso, llegan tarde y no se usan.
    recetaPreguntadas(x) {
      const n = E.nuevo, pq = n && n.preguntas;
      if (!pq || pq.estado !== "lee" || E.pensando) return;
      clearInterval(relojIA);
      const lista = preguntasLeidas(x && x.ok ? x.preguntas : null);
      if (x && !x.ok && typeof x.negado === "string") {
        // En vez de preguntar, la IA dijo que esa pieza no se diseña: no se sigue con el diseño.
        n.preguntas = null;
        E.problemas = []; E.fallo = x.error || "Tu IA no diseñó esa pieza."; E.negado = x.negado.slice(0, 300);
        toast(E.fallo, { error: true });
        pintar();
        return aLaVista(".problemas");
      }
      if (!lista.length) {
        n.preguntas = null;
        if (!x || !x.ok) toast(T("Tu IA no alcanzó a preguntar. Diseña con lo que escribiste."));
        return pedirDisenio();
      }
      n.preguntas = { estado: "listas", lista, elegidas: lista.map(() => -1), otras: lista.map(() => ""), ejemplo: !!x.ejemplo };
      pintar();
      aLaVista(".preguntas");
      const primero = document.querySelector(".preguntas [data-preg], .preguntas [data-preg-texto]");
      if (primero) primero.focus();
    },
    // Tu IA miró el dibujo de lo que diseñó (recetaMirar): lo que ve, y qué corregir. De aquí no sale ninguna receta. Si no
    // respondió, o respondió algo que no se lee, el diseño sigue como estaba: la mirada es una ayuda, no un requisito. Si la
    // persona ya siguió sin ella, o es otro diseño, llega tarde y no se usa.
    recetaMirada(x) {
      const sola = mirandoAhora <= 1;
      mirandoAhora = Math.max(0, mirandoAhora - 1);
      const et = E.etapas, v = et && et.vio;
      if (!v || v.estado !== "mira") return;
      E.pensando = false;
      clearInterval(relojIA);
      v.s = Math.max(0, Math.round((Date.now() - v.desde) / 1000));
      v.estado = "lista";
      const leida = sola && x && x.ok ? miradaLeida(x) : null;
      if (!leida) { v.fallo = true; seguirEtapas(); return; }
      v.veo = leida.veo;
      v.cambios = leida.cambios;
      if (leida.cambios.length) corregirLoVisto();
      else seguirEtapas();
    },
    // La respuesta a una pregunta de la conversación: palabras, y a veces una lista de cambios que esperan un sí. El diseño no
    // cambia. Si la persona ya mira otro diseño, la respuesta queda en la conversación de aquel.
    recetaConversada(x) {
      const va = E.charlando;
      if (!va || va.que !== "pregunta") return;
      E.charlando = null;
      clearInterval(relojCharla);
      const c = charlas.get(va.de);
      if (!c) return pintar();
      if (!x || !x.ok) {
        // La pregunta vuelve al cuadro, para mandarla de nuevo sin escribirla otra vez.
        const t = c.turnos[c.turnos.length - 1];
        if (t && t.quien === "persona") { c.turnos.pop(); if (!c.escrito.trim()) c.escrito = t.texto; }
        c.fallo = (x && x.error) || "Tu IA no respondió.";
        toast(c.fallo, { error: true });
        return pintar();
      }
      const cambios = cambiosLeidos(x.cambios), r = (E.receta && E.receta.id === va.de ? E.receta : null) || mirando();
      c.turnos.push({ quien: "ia", texto: String(x.respuesta || ""), cambios, marcados: cambios.map((y) => cambioListo(y, r)), decidio: "",
        aceptados: [], resultado: "", s: Number(x.segundos) || 0 });
      pintar();
      aLaVista(".charla-turno:last-child");
    },
    // Los cambios que la persona aceptó, hechos por la IA. Llegan como propuesta, pasan las revisiones de siempre y se
    // deshacen con un paso. Si traen algo pendiente que el diseño de antes no tenía, vuelven solos a la IA una vez, con el
    // porqué y sobre el mismo diseño de antes: así la corrección toca también solo esas piezas. De las dos vueltas queda
    // la que tiene menos pendientes; si la segunda no llega, queda la primera. Lo que falte después se ve, y decide la persona.
    recetaCambiada(x) {
      const va = E.charlando;
      if (!va || va.que !== "cambios") return;
      E.charlando = null;
      E.pensando = false;
      E.cambia = false;
      E.corrige = 0;
      clearInterval(relojIA);
      const t = va.turno;
      if (!x || !x.ok || !x.receta) {
        if (va.respaldo) {
          t.resultado = "hecho";
          return llegaDisenio(va.respaldo, "Tu IA no alcanzó a corregir los cambios. Te los dejo como llegaron, con lo que les falta.");
        }
        t.resultado = "fallo";
        toast("Tu IA no pudo hacer esos cambios. El diseño sigue como estaba.", { error: true });
        return pintar();
      }
      t.resultado = "hecho";
      const arreglo = arreglarLlegada(x.receta, va.base, !x.ejemplo);
      let llego = { receta: arreglo.receta, arreglos: arreglo.arreglos, ejemplo: !!x.ejemplo };
      llego.rev = revisarDisenio(llego.receta, E.pidioCon);
      if (llego.rev.crudos.length && !llego.ejemplo) anotarLecciones(llego.rev.crudos, llego.receta.categoria);
      const habia = new Set(pendientes(va.base).crudos.map(fraseParaIA));
      const nuevos = [...new Set(llego.rev.crudos.map(fraseParaIA))].filter((f) => !habia.has(f));
      if (nuevos.length && !va.respaldo && va.enviado) {
        E.charlando = { ...va, respaldo: llego, desde: Date.now() };
        E.pensando = true;
        E.cambia = true;
        E.corrige = nuevos.length;
        relojIA = setInterval(marcarEspera, 1000);
        host.enviar("recetaCambiar", { ...va.enviado, aprendido: TallaLecciones.escribir(E.aprendido),
          rechazada: paraIA(llego.receta), motivos: JSON.stringify(nuevos.slice(0, 20)) });
        pintar();
        return aLaVista(".pensando");
      }
      if (va.respaldo && va.respaldo.rev.crudos.length < llego.rev.crudos.length) llego = va.respaldo;
      // La conversación sigue con el diseño, aunque un cambio entero le haya puesto otro nombre.
      if (llego.receta.id !== va.de && charlas.has(va.de) && !charlas.has(llego.receta.id)) charlas.set(llego.receta.id, charlas.get(va.de));
      // Un cambio a un proyecto de la persona se guarda sobre ese proyecto, no como uno más.
      if (E.receta && llego.receta.id === E.receta.id && E.recetas.some((y) => y.id === E.receta.id && y.origen === "mia")) corregidas.add(llego.receta);
      const faltan = llego.rev.crudos.length;
      llegaDisenio(llego, faltan ? "Tu IA hizo los cambios, pero todavía no se puede cortar. Mira qué le falta."
        : "Tu IA hizo los cambios. Míralos antes de guardarlos.", !faltan);
    },
    recetaEliminada(r) {
      E.eliminando = false;
      const era = E.eliminada;
      E.eliminada = null;
      if (!r || !r.ok) { toast((r && r.error) || "No pude eliminarlo.", { error: true }); return pintar(); }
      E.recetas = E.recetas.filter((x) => x.id !== r.id);
      // Se pasa al primer proyecto que queda. Si no queda ninguno, la pantalla queda vacía y se dice.
      E.receta = null;
      E.paso = 0;
      E.elegida = E.recetas.length ? E.recetas[0].id : "";
      if (E.elegida) { E.cargando = true; host.enviar("recetaLeer", { id: E.elegida }); }
      else if (visor) visor.poner(null);
      // Un paso atrás, mientras dure el aviso: se guarda de nuevo la misma receta, con su mismo nombre.
      toast("Proyecto eliminado.", era ? { accion: { texto: "Deshacer", f: () => {
        E.guardando = true;
        E.vuelve = true;        // al guardarse hay que dibujarlo de nuevo: el visor ya muestra otro proyecto
        host.enviar("recetaGuardar", { receta: JSON.stringify(era) });
      } }, duracion: 8000 } : {});
      host.enviar("recetasListar", {});
      pintar();
    },
    recetaGuardada(r) {
      E.guardando = false;
      const vuelve = E.vuelve;
      E.vuelve = false;
      if (!r || !r.ok) { toast((r && r.error) || "No pude guardarlo.", { error: true }); return pintar(); }
      E.receta = r.receta;
      E.elegida = r.id;
      E.propuesta = null;
      E.conTengo = null;
      E.nuevo = null;
      E.pila = [];
      E.paso = 0;
      if (!vuelve) aprender(r.receta);      // con qué se trabaja en este taller: el próximo proyecto parte de aquí
      toast(vuelve ? "Volvió a tu lista." : pendientes(r.receta).juntos.length ? "Guardado como borrador. Todavía no se puede cortar." : "Guardado.");
      host.enviar("recetasListar", {});
      pintar();
      if (vuelve) { mostrarReceta(r.receta); if (E.sinGL) pintar(); }
    },
    // El código pasó (o no) por el revisor de la app. Solo si pasó quedó en el disco; aquí se dice dónde.
    /** El host copió (o no pudo copiar) la ruta de la carpeta del código. */
    copiado(r) { toast(r && r.ok ? "Ruta copiada." : "No pude copiar la ruta. Selecciónala y cópiala a mano.", { error: !(r && r.ok) }); },
    codigoGuardado(r) {
      const e = E.corte;
      if (!e) return;
      // Cada respuesta reemplaza a la anterior: nunca queda un «guardado» viejo tapando un rechazo nuevo.
      Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
      if (r && r.ok) {
        e.guardado = { carpeta: String(r.carpeta || ""), leeme: String(r.leeme || ""), archivos: Array.isArray(r.archivos) ? r.archivos : [] };
        toast("Código guardado.");
      } else if (r && r.vista) {
        e.vista = true;
      } else {
        e.fallo = (r && r.error) || "No pude guardar el código.";
        e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
        toast(e.fallo, { error: true });
      }
      pintar();
    },
    /** Los DXF y SVG pasaron (o no) por el revisor de la app. Solo si pasaron quedaron en el disco. */
    vectoresGuardados(r) {
      const e = E.corte && E.corte.vec;
      if (!e) return;
      Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
      if (r && r.ok) {
        e.guardado = { carpeta: String(r.carpeta || ""), leeme: String(r.leeme || ""),
          archivos: (Array.isArray(r.archivos) ? r.archivos : []).filter((a) => a && typeof a.nombre === "string") };
        toast("DXF y SVG guardados.");
      } else if (r && r.vista) {
        e.vista = true;
      } else {
        e.fallo = (r && r.error) || "No pude guardar los archivos.";
        e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
        toast(e.fallo, { error: true });
      }
      pintar();
    },
    // El PDF del presupuesto quedó (o no) en la carpeta del proyecto. La app volvió a sumar antes de escribirlo.
    presupuestoGuardado(r) {
      const e = cobros.get(E.cobroDe);
      if (!e) return;
      Object.assign(e, { guardando: false, guardado: null, fallo: "", vista: false });
      if (r && r.ok) {
        e.guardado = { carpeta: String(r.carpeta || ""), archivo: String(r.archivo || "") };
        toast("Presupuesto guardado.");
      } else if (r && r.vista) {
        e.vista = true;
      } else {
        e.fallo = (r && r.error) || "No pude guardar el presupuesto.";
        toast(e.fallo, { error: true });
      }
      pintar();
    },
    // El PDF del proyecto quedó (o no) en la carpeta del proyecto. La app volvió a medir cada plano antes de escribirlo.
    hojasGuardadas(r) {
      const e = hojasDe.get(E.hojasDe);
      if (!e) return;
      Object.assign(e, { guardando: false, guardado: null, fallo: "", vista: false });
      if (r && r.ok) {
        e.guardado = { carpeta: String(r.carpeta || ""), archivo: String(r.archivo || "") };
        toast("PDF del proyecto guardado.");
      } else if (r && r.vista) {
        e.vista = true;
      } else {
        e.fallo = (r && r.error) || "No pude guardar el PDF del proyecto.";
        toast(e.fallo, { error: true });
      }
      pintar();
    },
    /** La app guardó (o no) el modelo para imprimir en 3D. Cada respuesta reemplaza a la anterior. */
    modeloGuardado(r) {
      const e = modelos.get(E.modeloDe);
      if (!e) return;
      Object.assign(e, { guardando: false, guardado: null, fallo: "", problemas: [], vista: false });
      if (r && r.ok) {
        e.guardado = { carpeta: String(r.carpeta || ""), archivos: (Array.isArray(r.archivos) ? r.archivos : [])
          .filter((a) => a && typeof a.nombre === "string" && Array.isArray(a.mide))
          .map((a) => ({ nombre: a.nombre, mide: a.mide.slice(0, 3).map(Number) })) };
        toast("Modelo guardado.");
      } else if (r && r.vista) {
        e.vista = true;
      } else {
        e.fallo = (r && r.error) || "No pude guardar el modelo.";
        e.problemas = (r && Array.isArray(r.problemas) && r.problemas) || [];
        toast(e.fallo, { error: true });
      }
      pintar();
    },
    /** La app abrió (o no encontró) la carpeta del proyecto o su presupuesto. */
    carpetaAbierta(r) {
      if (r && r.ok) return;
      toast(r && r.vista ? "En la vista previa no hay carpetas. En la app instalada se abre la carpeta del proyecto."
        : r && r.que === "presupuesto" ? "No encontré el PDF del presupuesto. Guárdalo de nuevo."
          : r && r.que === "proyecto" ? "No encontré el PDF del proyecto. Guárdalo de nuevo."
          : r && r.que === "paquete" ? "No encontré el paquete. Ármalo de nuevo."
          : r && r.que === "modelo" ? "No encontré el modelo. Guárdalo de nuevo."
          : r && r.que === "vectores" ? "No encontré los archivos DXF y SVG. Guárdalos de nuevo."
          : "Todavía no hay nada guardado de este proyecto.", { error: !(r && r.vista) });
    },
    /** Llegó (o no) lo que aprendió la comunidad. Lo que se usa es lo que quedó guardado y validado, no lo que vino por la red. */
    comunidadTraida(r) {
      if (E.config.comunidad !== true) return;
      E.comunidad = { estado: r && r.conectado ? "conectada" : "sin-conexion", datos: TallaLecciones.comunidad(r && r.datos) };
      if (E.ajustes) pintar();
    },
    /** Se abrió (o no) GitHub con el aporte escrito. Lo envía la persona: aquí solo se anota para no ofrecerlo dos veces. */
    comunidadCompartida(r) {
      if (!r || !r.ok) {
        return toast(r && r.vista ? "En la vista previa no se comparte nada. Para compartir, abre la app de Talla."
          : "No pude abrir el navegador. Nada se envió.", { error: !(r && r.vista) });
      }
      E.antesDeCompartir = { ...E.compartido };
      E.compartido = { ...E.porTipo };
      E.config.compartido = TallaLecciones.escribirPorTipo(E.compartido);
      host.enviar("config", { compartido: E.config.compartido });
      toast("Se abrió GitHub en tu navegador. Revisa lo que dice y envíalo tú.");
      pintar();
    },
    /** El paquete para publicar quedó (o no) en la carpeta del proyecto. Nada se ha enviado: eso lo hace la persona. */
    proyectoPublicado(r) {
      const p = E.publicar;
      if (!p) return;
      p.armando = false;
      if (r && r.ok && r.id === p.id) p.listo = { archivo: String(r.archivo || ""), pesa: Number(r.pesa) || 0 };
      else if (r && r.vista) p.vista = true;
      else p.fallo = (r && r.error) || "No pude armar el paquete.";
      pintar();
    },
    /** Se abrió (o no) el formulario de GitHub para publicar. Va vacío: el paquete lo arrastra y lo envía la persona. */
    comunidadPublicada(r) {
      if (r && r.ok) return toast("Se abrió GitHub en tu navegador. Arrastra el paquete y envíalo tú.");
      toast(r && r.vista ? "En la vista previa no se publica nada. Para publicar, abre la app de Talla."
        : "No pude abrir el navegador. Nada se envió.", { error: !(r && r.vista) });
    },
    /** Llegó (o no) la lista de proyectos de la comunidad. Python ya la validó; aquí se revisa otra vez antes de mostrarla. */
    comunidadProyectosTraidos(r) {
      const g = E.galeria;
      if (!g) return;
      g.proyectos = (r && Array.isArray(r.proyectos) ? r.proyectos : []).filter(esResumen);
      g.bajados = (r && Array.isArray(r.bajados) ? r.bajados : []).filter((x) => typeof x === "string" && ID_OBRA.test(x));
      g.ejemplo = !!(r && r.ejemplo);
      g.estado = r && r.ok ? (r.conectado ? "lista" : "sin-conexion") : r && r.codigo === "sin_conexion" ? "sin-conexion" : "sin-lista";
      g.espera = false;
      pintar();
      pedirFotos();
    },
    /** Llegaron fotos chicas de proyectos de la comunidad. Cada una se revisa antes de usarla en un «data:». */
    comunidadFotosTraidas(r) {
      const tope = Math.ceil(FOTO_CHICA.peso / 3) * 4, nuevas = [];
      for (const [id, t] of Object.entries((r && r.fotos) || {})) {
        if (ID_OBRA.test(id) && typeof t === "string" && t.length <= tope && BASE64.test(t)) { E.fotos[id] = t; nuevas.push(id); }
      }
      const g = E.galeria;
      if (g) { g.espera = false; ponerFotos(nuevas); pedirFotos(); }
      else if (E.receta && nuevas.includes(E.receta.id) && E.vista === "proyecto" && !E.nuevo) pintar();
    },
    /** Se bajó (o no) un proyecto de la comunidad. Queda en la lista como cualquier otro, y se abre. */
    comunidadBajado(r) {
      const g = E.galeria;
      if (g) g.bajando = "";
      if (!r || !r.ok || !ID_OBRA.test(String(r.id || ""))) {
        toast(r && r.codigo === "sin_conexion" ? "No pude conectarme. Revisa tu conexión."
          : "No pude bajar ese proyecto. Prueba de nuevo más tarde.", { error: true });
        return pintar();
      }
      E.galeria = null;
      toast("Bajado. Quedó en tu lista de proyectos.");
      host.enviar("recetasListar", {});
      abrirProyecto(r.id);
    },
    iaLista(r) { E.ias = (r && r.ias) || []; pintar(); },
    iaProbada: (r) => ui.iaProbada(r),
    actualizacionRevisada: (r) => ui.actualizacionRevisada(r, { pintar: !bv.soloIdioma }),
    actualizacionProgreso: (a) => ui.actualizacionProgreso(a),
    // Los menús de la app (host-mac / host-escritorio): «Ajustes…» abre Ajustes (nunca en medio de la bienvenida); «guardar»
    // (al cerrar o salir) no tiene nada pendiente aquí.
    menu(m) { if (m && m.accion === "ajustes" && !bv.activa) { E.ajustes = true; pintar(); } },
    _probar(f) { f(E); pintar(); },
    _pruebas: { ui, bv, i18n, faltantes, E, visor: () => visor, pedido: () => ultimoPedido, pedidos: () => pedidosHechos.slice(),
      busqueda: () => ultimaBusqueda,
      //: Lo último que se le mandó a mirar a la IA, y el interruptor para que la vista previa también mire (no tiene IA).
      mirada: () => ultimaMirada, mirar: (v) => { miraEnVista = !!v; },
      sim: () => (sim ? sim.estado() : null),
      plan: () => (mirando() ? planDe(mirando()) : null), cobro: () => ultimoCobro, hojas: () => ultimasHojas, carpeta: () => ultimaCarpeta, aporte: () => ultimoAporte, codigo: () => ultimoCodigo,
      paquete: () => ultimoPaquete, modelo: () => ultimoModelo, vectores: () => ultimosVectores,
      //: Bota lo que la vista previa dejó por responder, para que la prueba conteste ella en su lugar.
      callar: () => host.cancelarPendientes(), corregir: () => corregirConIA(true),
      //: La conversación de un diseño (o del que se mira) y lo último que se le preguntó o se le pidió cambiar.
      charla: (id) => charlas.get(id || (mirando() || {}).id) || null, ultimaCharla: () => ultimaCharla, ultimasPreguntas: () => ultimasPreguntas },
  });

  // ── Vista previa en el navegador (datos ficticios de demo.json): c.responder("x", json) hace lo que la app ──
  let DEMO = null;
  const COMUNES = PiezaHost.simulacionesComunes();
  //: Lo último que se le pidió a la IA en la vista previa: las pruebas de interfaz lo leen para saber qué salió de verdad.
  let ultimoPedido = null;
  //: Y los últimos pedidos, uno por etapa: la prueba revisa a cuáles va la foto de referencia.
  const pedidosHechos = [];
  //: Lo último que se mandó a la conversación (una pregunta o los cambios aceptados), como salió.
  let ultimaCharla = null;
  //: Y lo último que se mandó a preguntar antes de diseñar.
  let ultimasPreguntas = null;
  let ultimaMirada = null;
  let ultimaBusqueda = null;
  //: Y lo último que se mandó a guardar como presupuesto y a abrir como carpeta, para lo mismo.
  let ultimoCobro = null, ultimaCarpeta = null;
  //: Y el último PDF del proyecto: la prueba se lo pasa a bin/hojas.py como lo pasa la app.
  let ultimasHojas = null;
  //: Y el último código G que se mandó a guardar: la prueba revisa que esté escrito para el control elegido en Ajustes.
  let ultimoCodigo = null;
  //: Y el último modelo para imprimir que se mandó a guardar: la prueba se lo pasa a bin/modelo.py como lo pasa la app.
  let ultimoModelo = null;
  //: Y los últimos DXF y SVG: la prueba se los pasa a bin/vectores.py como los pasa la app.
  let ultimosVectores = null;
  //: Lo último que se mandó a compartir con la comunidad: la prueba revisa que sea lo que la pantalla decía.
  let ultimoAporte = null;
  //: El aprendizaje de la comunidad en la vista previa: números inventados, con la forma de bin/aprendizaje_formato.py.
  const COMUNIDAD_DE_EJEMPLO = { formato: 1, id: "reglas", aportes: 14,
    reglas: { "caja-sin-espiga": 9, "fresa-no-entra": 7, "hueco-borde": 5, "no-aguanta": 5, "pieza-grande": 4, "armado": 1 },
    tipos: { repisa: { "caja-sin-espiga": 5, "no-aguanta": 2 }, "lampara-techo": { "fresa-no-entra": 6, "hueco-borde": 2 }, banco: { "no-aguanta": 3 } } };
  //: Lo último que se mandó a armar como paquete para publicar: la prueba revisa que la foto vaya limpia y achicada.
  let ultimoPaquete = null;
  //: La galería de la vista previa: los ejemplos de Talla, como si los hubieran publicado dos personas que no existen.
  const GENTE_DE_EJEMPLO = [["ana-perez", "Ana"], ["matias-soto", "Matías"]];
  function galeriaDeEjemplo() {
    return Object.values(DEMO.completas || {}).filter((r) => (DEMO.recetas || []).some((x) => x.id === r.id && x.origen === "ejemplo"))
      .slice(0, 6).map((r, i) => {
        const [autor, nombre] = GENTE_DE_EJEMPLO[i % GENTE_DE_EJEMPLO.length];
        return { ...r, id: `${r.id}-de-${autor.split("-")[0]}`.slice(0, 60), autor,
          nombre: { es: `${(r.nombre || {}).es || ""} de ${nombre}`, en: `${(r.nombre || {}).en || ""} by ${nombre}` } };
      });
  }
  function simular(accion, d, c) {
    if (!DEMO) return;
    switch (accion) {
      case "listo": return c.responder("estado", DEMO);
      case "config": Object.assign(DEMO.config, d); return;
      case "recetasListar": return c.luego(150, () => c.responder("recetasListas", { ok: true, recetas: DEMO.recetas || [], rotas: [] }));
      case "recetaLeer": {
        const r = (DEMO.completas || {})[String(d.id || "")];
        const en = (DEMO.recetas || []).find((x) => x.id === d.id);
        return c.luego(150, () => c.responder("recetaLista", r ? { ok: true, origen: (en && en.origen) || "ejemplo", receta: r }
          : { ok: false, error: "No encontré esa receta." }));
      }
      case "recetaPedir": {
        // Aquí no hay IA: la vista previa responde una receta que ya existe, para poder recorrer el flujo entero. Con «lo que
        // tengo» responde la repisa con barra, que sale de la tabla y del fierro del taller de la demo; si no, el ejemplo del
        // mismo tipo de objeto, o la caja. Va marcada como ejemplo y la interfaz lo dice: no es lo que se pidió.
        const todas = DEMO.completas || {};
        ultimoPedido = d;
        pedidosHechos.push(d);
        if (pedidosHechos.length > 20) pedidosHechos.shift();
        const r = (d.tengo && todas["repisa-con-barra"]) || Object.values(todas).find((x) => x.categoria === d.tipo)
          || todas["caja-sin-tornillos"];
        // Un diseño nuevo va por etapas: cada una responde el mismo ejemplo, y la pantalla las recorre igual que en la app.
        const etapa = d.etapa ? { etapa: d.etapa, ...(d.etapa === "idea" ? { idea: { piezas: [] } } : {}) } : {};
        // Una réplica queda marcada, como la marca bin/receta.py (_marcar): con lo que copia y las medidas que se revisaron.
        const replica = d.replicaDe ? { replica: { de: d.replicaDe, medidas: Object.fromEntries(String(d.replicaMedidas || "").split(";")
          .filter(Boolean).map((x) => x.split("=")).map(([k, v]) => [k, Number(v)])) } } : {};
        // Un dibujo calcado: en la app, la IA dice en qué pieza va, dónde y de qué tamaño. Aquí va en la zona libre más
        // grande del ejemplo, sin su dibujo, igual que llega de la IA: el dibujo lo pone la interfaz.
        const conCalco = (x) => {
          const m = /^(\d{1,4})x(\d{1,4}):(grabado|calado)$/.exec(String(d.calco || ""));
          if (!m || d.etapa === "idea") return x;
          let mejor = null;
          for (const p of x.piezas) {
            const z = TallaAdornos.zona(p);
            if (z && (!mejor || z.ancho * z.alto > mejor.z.ancho * mejor.z.alto)) mejor = { p, z };
          }
          if (!mejor) return x;
          const a = Number(m[1]), b = Number(m[2]), z = mejor.z;
          const tamano = Math.min(800, Math.round(0.8 * (a >= b ? Math.min(z.ancho, (z.alto * a) / b) : Math.min(z.alto, (z.ancho * b) / a))));
          if (!(tamano >= 10)) return x;
          const calco = { x: Math.round(z.x + z.ancho / 2), y: Math.round(z.y + z.alto / 2), tamano, modo: m[3] };
          return { ...x, piezas: x.piezas.map((p) => (p === mejor.p ? { ...p, calcos: [calco] } : p)) };
        };
        return c.luego(d.etapa ? 600 : 1200, () => c.responder("recetaPedida", r
          ? { ok: true, vueltas: 1, ejemplo: true, ...etapa,
              receta: conCalco({ ...r, id: "lo-que-pediste", nombre: { es: "Diseño de ejemplo", en: "Sample design" }, ...replica }) }
          : { ok: false, error: "En la vista previa no hay IA.", ...etapa }));
      }
      // La conversación: aquí no hay IA. Responde un ejemplo que propone quitar una copia de una pieza (la elegida, si tiene
      // más de una), y al aceptarlo la quita de verdad: así se recorre el camino entero. La respuesta lo dice.
      // Las preguntas antes de diseñar: aquí no hay IA. Responde dos de ejemplo, con la respuesta marcada como ejemplo.
      case "recetaInvestigar":
        ultimaBusqueda = d;
        // Las medidas de ejemplo son el medio de las usuales de ese tipo de objeto (su ficha), no las de una silla.
        return c.luego(800, () => c.responder("recetaInvestigada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
          producto: T("Un producto de ejemplo"), fuentes: [], medidas: Object.fromEntries(Object.entries((M.PERFILES[d.tipo] || {}).medidas
            || { alto: [700, 900], ancho: [400, 500] }).map(([k, v]) => [k, Math.round((v[0] + v[1]) / 20) * 10])) }));
      // Mirar el dibujo: aquí no hay IA. Responde que se ve bien, marcado como ejemplo. Solo las pruebas llegan aquí.
      case "recetaMirar":
        ultimaMirada = { accion, ...d };
        return c.luego(400, () => c.responder("recetaMirada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
          veo: T("Aquí no hay IA: esta mirada es de ejemplo."), cambios: [] }));
      case "recetaPreguntas": {
        ultimasPreguntas = { accion, ...d };
        return c.luego(500, () => c.responder("recetaPreguntadas", { ok: true, ejemplo: true, vueltas: 1, segundos: 0, preguntas: [
          { pregunta: T("¿Cómo se para: sobre una base, sobre patas o colgado?"), opciones: [T("Sobre una base"), T("Sobre patas"), T("Colgado de la pared")] },
          { pregunta: T("¿Hay algo que tenga que sostener o guardar?"), opciones: [] }] }));
      }
      case "recetaConversar": {
        ultimaCharla = { accion, ...d };
        let r = null;
        try { r = JSON.parse(d.receta); } catch { r = null; }
        const ps = (r && r.piezas) || [];
        let pedidas = [];
        try { pedidas = d.piezas ? JSON.parse(d.piezas).map((x) => x.pieza) : []; } catch { pedidas = []; }
        const sobre = ps.filter((p) => pedidas.includes(p.id));
        const quita = sobre.find((p) => p.cantidad > 1) || ps.find((p) => p.cantidad > 1);
        return c.luego(500, () => c.responder("recetaConversada", r ? { ok: true, ejemplo: true, vueltas: 1, segundos: 0,
          respuesta: Tp("Aquí no hay IA: esta respuesta es de ejemplo. En la app, tu IA te explica {pieza} con sus razones, y te dice si le cambiaría algo.",
            { pieza: sobre.length ? sobre.map((p) => `«${p.id}»`).join(", ") : T("el diseño") }),
          cambios: quita ? [{ dice: Tp("Quitar una copia de «{pieza}»", { pieza: quita.id }), porque: T("Es un ejemplo: en la app, cada cambio trae la razón de tu IA."),
            piezas: [quita.id] }] : [] }
          : { ok: false, error: "No me llegó el diseño del que quieres hablar." }));
      }
      case "recetaCambiar": {
        ultimaCharla = { accion, ...d };
        let r = null, cs = [];
        try { r = JSON.parse(d.receta); cs = JSON.parse(d.cambios); } catch { r = null; }
        const id = r && Array.isArray(cs) && cs[0] && Array.isArray(cs[0].piezas) ? cs[0].piezas[0] : "";
        const p = r && (r.piezas || []).find((x) => x.id === id && x.cantidad > 1);
        if (!p) return c.luego(500, () => c.responder("recetaCambiada", { ok: false, error: "Tu IA no pudo hacer esos cambios tocando solo esas piezas." }));
        const n = p.cantidad - 1;
        const hecha = { ...r, piezas: r.piezas.map((x) => (x === p ? { ...x, cantidad: n } : x)),
          ensamble: r.ensamble.filter((e) => e.pieza !== id || e.copia < n) };
        return c.luego(700, () => c.responder("recetaCambiada", { ok: true, ejemplo: true, vueltas: 1, segundos: 0, receta: hecha, tocadas: [id] }));
      }
      case "recetaGuardar": {
        let r = null;
        try { r = JSON.parse(d.receta); } catch { r = null; }
        // Lo guardado queda en la lista mientras dure la sesión, como «mía»: así se puede abrir y eliminar igual que en la app.
        if (r && r.id) {
          // Como la app: un nombre ocupado no se pisa (sale «-2»), salvo que sea un cambio a un proyecto de la persona.
          const usados = new Set((DEMO.recetas || []).map((x) => x.id));
          const suya = (DEMO.recetas || []).some((x) => x.id === r.id && x.origen === "mia");
          if (usados.has(r.id) && !(d.reemplaza === r.id && suya)) {
            let n = 2;
            while (usados.has(`${r.id}-${n}`)) n++;
            r = { ...r, id: `${r.id}-${n}` };
          }
          DEMO.completas = { ...(DEMO.completas || {}), [r.id]: r };
          DEMO.recetas = (DEMO.recetas || []).filter((x) => x.id !== r.id).concat([{ id: r.id, origen: "mia", nombre: r.nombre || {},
            descripcion: r.descripcion || {}, categoria: r.categoria || "", estilo: r.estilo || "", material: (r.material || {}).tipo || "",
            grueso: (r.material || {}).grueso || 0, union: r.union || "", piezas: (r.piezas || []).length,
            ...(r.materiales ? { materiales: Object.values(r.materiales).map((m) => ({ tipo: m.tipo, grueso: m.grueso })) } : {}),
            cortes: (r.piezas || []).reduce((a, x) => a + (x.cantidad || 0), 0), etiquetas: r.etiquetas || [] }]);
        }
        return c.luego(200, () => c.responder("recetaGuardada", r ? { ok: true, id: r.id, receta: r }
          : { ok: false, error: "Esa receta no se entiende." }));
      }
      case "recetaEliminar": {
        const en = (DEMO.recetas || []).find((x) => x.id === d.id);
        if (!en) return c.luego(150, () => c.responder("recetaEliminada", { ok: false, error: "No encontré esa receta." }));
        if (en.origen !== "mia" && en.origen !== "comunidad") {
          return c.luego(150, () => c.responder("recetaEliminada", { ok: false, error: "Ese proyecto viene con Talla y no se puede eliminar." }));
        }
        DEMO.recetas = DEMO.recetas.filter((x) => x.id !== d.id);
        delete DEMO.completas[d.id];
        return c.luego(150, () => c.responder("recetaEliminada", { ok: true, id: d.id }));
      }
      // En el navegador no hay disco: se dice, y el código igual se puede mirar y simular.
      case "codigoGuardar": ultimoCodigo = d; return c.luego(400, () => c.responder("codigoGuardado", { ok: false, vista: true }));
      case "vectoresGuardar": ultimosVectores = d; return c.luego(400, () => c.responder("vectoresGuardados", { ok: false, vista: true }));
      case "presupuestoGuardar": ultimoCobro = d; return c.luego(400, () => c.responder("presupuestoGuardado", { ok: false, vista: true }));
      case "hojasGuardar": ultimasHojas = d; return c.luego(400, () => c.responder("hojasGuardadas", { ok: false, vista: true }));
      case "modeloGuardar": ultimoModelo = d; return c.luego(400, () => c.responder("modeloGuardado", { ok: false, vista: true }));
      case "carpetaAbrir": ultimaCarpeta = d; return c.responder("carpetaAbierta", { ok: false, vista: true, que: d.que });
      // En el navegador no hay red de la app ni se comparte nada: llegan números de ejemplo, y la pantalla lo dice.
      case "comunidadTraer": return c.luego(300, () => c.responder("comunidadTraida", { ok: true, conectado: true, datos: COMUNIDAD_DE_EJEMPLO }));
      case "comunidadCompartir": ultimoAporte = d; return c.responder("comunidadCompartida", { ok: false, vista: true });
      // Publicar y la galería: en el navegador no se arma ningún paquete ni se baja nada. La galería muestra los ejemplos de
      // Talla como si fueran de la comunidad, sin foto, y la pantalla lo dice.
      case "proyectoPublicar": ultimoPaquete = d; return c.luego(300, () => c.responder("proyectoPublicado", { ok: false, vista: true }));
      case "comunidadPublicar": return c.responder("comunidadPublicada", { ok: false, vista: true });
      case "comunidadProyectos": return c.luego(300, () => c.responder("comunidadProyectosTraidos", { ok: true, conectado: true, ejemplo: true,
        proyectos: galeriaDeEjemplo().map((r) => ({ formato: r.formato, id: r.id, categoria: r.categoria, estilo: r.estilo, nombre: r.nombre,
          descripcion: r.descripcion, material: r.material, union: r.union, autor: r.autor, replica: r.replica })),
        bajados: (DEMO.recetas || []).filter((x) => x.origen === "comunidad").map((x) => x.id) }));
      case "comunidadFotos": return c.responder("comunidadFotosTraidas", { ok: true, fotos: {} });
      case "comunidadBajar": {
        const r = galeriaDeEjemplo().find((x) => x.id === d.id);
        if (!r) return c.luego(200, () => c.responder("comunidadBajado", { ok: false, id: String(d.id || ""), codigo: "no_esta" }));
        DEMO.completas = { ...(DEMO.completas || {}), [r.id]: r };
        DEMO.recetas = (DEMO.recetas || []).filter((x) => x.id !== r.id).concat([{ id: r.id, origen: "comunidad", autor: r.autor, nombre: r.nombre || {},
          descripcion: r.descripcion || {}, categoria: r.categoria || "", estilo: r.estilo || "", material: (r.material || {}).tipo || "",
          grueso: (r.material || {}).grueso || 0, union: r.union || "", piezas: (r.piezas || []).length,
            ...(r.materiales ? { materiales: Object.values(r.materiales).map((m) => ({ tipo: m.tipo, grueso: m.grueso })) } : {}),
          cortes: (r.piezas || []).reduce((a, x) => a + (x.cantidad || 0), 0), etiquetas: r.etiquetas || [] }]);
        return c.luego(300, () => c.responder("comunidadBajado", { ok: true, id: r.id }));
      }
      case "listaIA": return c.responder("iaLista", { ias: DEMO.ias, elegida: DEMO.config.ia });
      default: return COMUNES[accion] ? COMUNES[accion](d, c) : undefined;
    }
  }

  async function iniciar() {
    if (host.plataforma === "web") {
      try { DEMO = await (await fetch("demo.json")).json(); } catch { DEMO = { config: {} }; }
      // ?bienvenida: el primer uso, desde el idioma.
      if (new URLSearchParams(location.search).has("bienvenida")) DEMO.config.idioma_ui = "";
    }
    host.enviar("listo");
  }
  iniciar();
})();
