# Cambios · Changelog

Lo que cambia para quien usa Talla, en palabras simples. Las descargas de cada versión están en
[Releases](https://github.com/talla-app/talla/releases).
*What changes for people using Talla, in plain words. Downloads for each version are in Releases.*

## Sin publicar · Unreleased
<!-- Una línea por cambio que se nota, en lenguaje de persona («Ahora puedes…»), en español · *e inglés*. Al publicar una
versión (subir «version» en app.json), estas líneas pasan a «## X.Y.Z». -->

## 0.2.0 · 2026-12-21

- **Talla te avisa arriba cuando hay una versión nueva.** Antes el aviso salía solo al final de Ajustes, y si no abrías
  Ajustes no te enterabas. Ahora, cuando hay una versión nueva, lo dice en la parte de arriba de la pantalla, al lado de
  «Ajustes». Al tocarlo se abre Ajustes justo en «Actualizaciones», con las novedades y el botón «Actualizar ahora». No
  aparece en la bienvenida ni mientras tu IA trabaja.
  *Talla now tells you at the top when there is a new version. Before, the notice was only at the end of Settings, so you
  missed it unless you opened Settings. Now, when there is a new version, it says so at the top of the screen, next to
  "Settings". Tap it and Settings opens right at "Updates", with what is new and the "Update now" button. It does not
  show during the welcome or while your AI is working.*
- **Ajustes ya no salta al principio.** Al apretar un botón de Ajustes (el tema, «Buscar actualizaciones», «Actualizar
  ahora»), la ventana volvía arriba y la respuesta quedaba fuera de la vista. Ahora se queda donde estabas. Lo mismo al
  armar el paquete para publicar un proyecto.
  *Settings no longer jumps back to the top. When you pressed a button in Settings (the theme, "Check for updates",
  "Update now"), the window went back to the top and the answer ended up out of view. Now it stays where you were. The
  same when you build the package to publish a project.*
- **Ahora puedes diseñar muebles para la tele y la música.** Hay una familia nueva, «Tele y música», con cuatro tipos:
  un mueble de TV, un mueble para el tocadiscos y los vinilos, un rack de equipos y un pedestal de parlante. Talla le
  dice a tu IA lo que mide lo que va encima: el ancho de una tele de 55, 65 y 75 pulgadas, la carátula de un vinilo
  (314 mm) y un equipo de audio. Revisa que cada repisa aguante su peso: 50 kg sobre el mueble de TV, 65 kg por metro de
  discos, 30 kg por equipo y 20 kg por parlante. Un mueble de TV largo necesita una división al medio, y una repisa de
  discos de terciado de 18 mm aguanta hasta 73 cm entre apoyos. Antes de elegir, Talla te recuerda que la tele y el
  mueble se fijan a la pared con una correa antivuelco. Los pesos son una decisión de Talla, no una medición, y nadie
  ha cortado todavía uno de estos muebles.
  *Now you can design TV and music furniture. There is a new family, "TV and music", with four kinds: a TV stand, a
  turntable and record unit, an audio rack and a speaker stand. Talla tells your AI the size of what goes on top: the
  width of a 55, 65 and 75 inch TV, a record sleeve (314 mm) and an audio component. It checks that each shelf holds its
  weight: 50 kg on the TV stand, 65 kg per metre of records, 30 kg per component and 20 kg per speaker. A long TV stand
  needs a divider in the middle, and an 18 mm plywood record shelf holds up to 73 cm between supports. Before you
  choose, Talla reminds you to fix the TV and the stand to the wall with an anti-tip strap. The weights are a decision
  of Talla, not a measurement, and nobody has cut one of these pieces of furniture yet.*
- **Ahora tu IA mira lo que dibujó antes de mostrártelo.** Tu IA diseña con números y no ve el resultado. En un diseño
  nuevo, cuando termina las formas, Talla dibuja el proyecto armado desde cuatro lados y se lo muestra, con tu pedido y
  tus fotos de referencia. Si ve algo mal (una pieza al revés, una parte que falta, una proporción rara), lo corrige
  antes de seguir. En la propuesta lees qué vio, qué corrigió y por qué, con el dibujo que miró. Si se ve bien, no
  cambia nada. Puedes seguir sin esperarla, y si no responde, tu diseño sigue igual. Claude y ChatGPT (Codex) pueden
  mirar; Gemini no. Lo medimos con Claude en tres diseños de prueba: la
  mirada demoró entre 35 y 65 segundos, vio los dos errores que pusimos a propósito y no tocó el diseño que estaba bien.
  Todavía no está probado con un diseño hecho entero por tu IA.
  *Your AI now looks at what it drew before showing it to you. Your AI designs with numbers and does not see the result.
  In a new design, when it finishes the shapes, Talla draws the assembled project from four sides and shows it to your
  AI, with your request and your reference photos. If it sees something wrong (a part upside down, a missing part, odd
  proportions), it corrects it before going on. In the proposal you read what it saw, what it corrected and why, with the
  drawing it looked at. If it looks right, it changes nothing. You can go on without waiting, and if it does not answer,
  your design goes on as it was. Claude and ChatGPT (Codex) can look; Gemini can't. We measured it with Claude on three
  test designs: the look took 35 to 65 seconds, saw the two mistakes we put in on purpose and left the good design alone.
  It is not tested yet with a design made entirely by your AI.*
- **Cuando tu IA corrige lo que vio, las piezas que estaban bien no cambian.** Si al mirar el dibujo tu IA tiene que
  mover una pieza, Talla conserva la forma de las que siguen igual y le pide que dibuje solo lo que cambió. Antes se
  dibujaban todas de nuevo, y una pieza que estaba bien podía volver distinta. Si solo hay que mover piezas, Talla no
  le pide nada más a tu IA. Lo medimos con Claude en una lámpara de prueba: corregir las formas demoró 8 segundos en
  vez de 36, y cuatro de las cinco piezas quedaron idénticas. Todavía no está probado con un diseño hecho entero por
  tu IA.
  *When your AI corrects what it saw, the parts that were right do not change. If your AI has to move a part after
  looking at the drawing, Talla keeps the shape of the parts that stay the same and asks it to draw only what changed.
  Before, all of them were drawn again, and a part that was right could come back different. If parts only have to
  move, Talla asks your AI for nothing more. We measured it with Claude on a test lamp: correcting the shapes took 8
  seconds instead of 36, and four of the five parts stayed identical. It is not tested yet with a design made entirely
  by your AI.*
- **Ahora puedes mirar tu proyecto en uso.** En la ficha hay una sección nueva, «Cómo se usa», y en el 3D el botón
  «En uso»: Talla dibuja el proyecto terminado y en su lugar. Una lámpara, con su ampolleta encendida, su soquete y su
  cable hasta el enchufe. Una repisa, colgada en su pared y con libros. Un banco, con alguien sentado, para ver el
  tamaño. Una mesa, con sus platos; una cama, con su colchón. La sección dice además lo que le falta al proyecto para
  usarse y que la CNC no corta. Es una referencia: nada de eso se corta ni cambia tu diseño. Si una lámpara no trae un
  hoyo para el cable, Talla lo avisa.
  *You can now look at your project in use. The project sheet has a new section, "How it is used", and the 3D view has
  an "In use" button: Talla draws the finished project in its place. A lamp, with its bulb lit, its socket and its
  cable to the plug. A shelf, hung on its wall with books on it. A bench, with someone sitting on it, to show the size.
  A table, with its plates; a bed, with its mattress. The section also says what the project still needs to be used
  that the CNC does not cut. It is a reference: none of it is cut or changes your design. If a lamp has no hole for the
  cable, Talla tells you.*
- **Ahora Talla calca tu logo o tu dibujo.** En el último paso de «Haz uno nuevo» eliges la imagen (sirve una de fondo
  liso o transparente) y Talla la calca línea por línea: al lado ves lo que calcó, antes de pedir nada. Tu IA no lo
  dibuja a ojo: solo decide en qué pieza va y de qué tamaño. Va grabado, o calado si el dibujo no tiene partes cerradas
  por dentro (el centro de una «O» se caería). El dibujo no viaja hacia tu IA. Si publicas el proyecto, el dibujo se
  publica con él. Ninguna IA de verdad ha puesto uno todavía, y nadie ha cortado uno.
  *Talla now traces your logo or your drawing. In the last step of "Make a new one" you pick the image (a plain or
  transparent background works) and Talla traces it line by line: you see what it traced next to it, before asking for
  anything. Your AI does not draw it by eye: it only decides which part it goes on and how big. It is engraved, or cut
  through if the drawing has no closed parts inside (the centre of an "O" would drop out). The drawing does not travel
  to your AI. If you publish the project, the drawing is published with it. No real AI has placed one yet, and nobody
  has cut one.*
- **Un logo claro sobre fondo transparente ya no le llega en blanco a tu IA.** Como foto de referencia, antes quedaba
  blanco sobre blanco. Ahora va sobre un fondo oscuro.
  *A light logo on a transparent background no longer reaches your AI as a blank image. As a reference photo it used to
  end up white on white. It now goes on a dark background.*
- **Talla ya no deja pasar una pieza que queda en el aire.** Cada pieza tiene que tocar el suelo o tocar otra que llegue
  hasta él. Una pantalla dibujada sobre su base sin nada que la sostenga queda con el aviso «queda en el aire» y vuelve a
  tu IA. Si la pieza queda cerca de otra sin tocarla, Talla avisa que la tiene que sostener un herraje (una bisagra,
  una corredera) y no bloquea. En lo que cuelga o va fijo a otra cosa, también avisa y no bloquea.
  *Talla no longer lets through a part left in mid-air. Every part has to touch the ground or touch another part that
  reaches it. A shade drawn above its base with nothing holding it gets the warning "left in mid-air" and goes back to
  your AI. If the part sits close to another one without touching it, Talla warns that a piece of hardware (a hinge, a
  drawer slide) has to hold it, and does not block. For things that hang or are fixed to something else, it also warns
  and does not block.*
- **Talla ya no deja pasar un objeto que no se para.** Antes medía una caja alrededor de lo que toca la mesa. Ahora mide
  dónde se apoya de verdad y dónde cae su peso: una lámpara parada en una tabla de canto, o con todo el peso hacia un
  lado, queda con el aviso «no se para solo» y vuelve a tu IA para que la corrija. Y el pedido le dice a tu IA que la
  base de una lámpara o de un trofeo va acostada.
  *Talla no longer lets through an object that cannot stand. It used to measure a box around whatever touches the
  table. Now it measures where the object really rests and where its weight falls: a lamp standing on a board on its
  edge, or with all its weight to one side, gets the warning "it cannot stand on its own" and goes back to your AI to
  be fixed. And the request tells your AI that the base of a lamp or a trophy lies flat.*
- **Ahora puedes diseñar un arcade de pie y un taca taca grande.** Sus piezas largas no caben enteras en una máquina
  chica: tu IA las dibuja enteras y Talla parte cada una en dos, con una cubrejunta (una tabla pegada y atornillada sobre
  la junta). Talla escribe el paso que arma esa junta y suma los tornillos y la cola a la lista de compra. La cancha del
  taca taca grande va como un tablero comprado a medida, sin juntas. Ese empalme está sin probar: nadie ha cortado uno.
  Corta primero una junta de prueba y trata de doblarla. · ***Now you can design an upright arcade and a full-size
  foosball table.** Their long parts do not fit whole in a small machine: your AI draws them whole and Talla splits each
  one in two, with a splice plate (a board glued and screwed over the joint). Talla writes the step that puts that joint
  together and adds the screws and the glue to the shopping list. The field of the full-size foosball table goes as a
  board bought cut to size, with no joints. That splice is untested: nobody has cut one. Cut a test joint first and try
  to bend it.*
- **Ahora puedes hacer tu versión de algo que existe.** En el último paso de «Haz uno nuevo» marca «Es una réplica»,
  escribe qué copias (el nombre y la marca) y anota las medidas del original. Si no las sabes, tu IA las puede buscar en
  internet, solo si aprietas el botón: te dice de qué páginas las sacó y tú las revisas antes de diseñar. Tu diseño mide
  eso, y lo que no se puede cortar igual (una curva en 3D, un tapiz, un herraje) tu IA lo cambia por lo más parecido y te
  dice qué cambió. Si la publicas en la comunidad, va con el aviso «Basado en…» y lo que escribiste que copias. Claude
  Code y Codex pueden buscar; Gemini no, y la app te lo dice antes. · ***Now you can make your own version of something
  that exists.** In the last
  step of “Make a new one”, tick “It's a replica”, write what you're copying (the name and the brand) and note the
  original's measurements. If you don't know them, your AI can look them up online, only if you press the button: it tells
  you which pages it got them from, and you check them before designing. Your design measures that, and what can't be cut
  the same way (a 3D curve, upholstery, hardware) your AI swaps for the closest thing and tells you what changed. A replica
  you publish to the community goes with the notice “Based on…” and what you wrote you're copying. Claude Code and Codex
  can search; Gemini can't, and the app tells you before.*
- **Ahora puedes diseñar un repuesto.** Hay una familia nueva, «Repuestos», para una pieza plana o en capas: un soporte,
  una escuadra, una tapa, un espaciador, una perilla, una manilla o una bandeja. Puedes anotar para qué es (la marca, el
  modelo, el año y la pieza) y cómo tiene que calzar (apretado, justo o suelto, con su holgura en milímetros). Antes de
  empezar, Talla te dice que una pieza de forma libre en 3D no sale de una tabla, y qué no hace: nada de lo que dependa
  la seguridad (frenos, dirección, suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas,
  electricidad de red, sillas de niños, cascos). Si le pides a tu IA una de esas piezas, no la diseña y te dice por qué.
  Un repuesto no es una pieza original: se usa bajo la responsabilidad de quien lo corta. La holgura la mides tú: Talla
  solo sugiere un número para partir. · ***Now you can design a spare part.** There is a new family, "Spare parts", for a
  flat or layered part: a mount, a bracket, a cover, a spacer, a knob, a handle or a tray. You can note what it is for
  (brand, model, year and part) and how it has to fit (tight, snug or loose, with its clearance in millimetres). Before
  you start, Talla tells you that a free-form 3D part does not come out of a board, and what it does not make: nothing
  that safety depends on (brakes, steering, suspension, seat belts, seat anchors, wheels, engine parts, gas, mains
  electricity, child seats, helmets). If you ask your AI for one of those parts, it does not design it and tells you
  why. A spare part is not an original part: it is used at the responsibility of whoever cuts it. You measure the
  clearance: Talla only suggests a number to start from.*
- **Ahora puedes diseñar juegos.** Hay una familia nueva con cinco tipos: un arcade de sobremesa, un control arcade, una
  base de baile, un taca taca de mesa y un tablero de juego. Antes de elegir, Talla te dice qué se compra hecho y que no
  diseña la parte eléctrica. La base de baile se calcula con alguien que salta encima. · ***Now you can design games.** There is a new family with
  five kinds: a tabletop arcade, an arcade controller, a dance pad, a tabletop foosball and a game board. Before you
  choose, Talla tells you what you buy ready-made and that it does not design the electrical part. The dance pad is
  checked with someone jumping on it.*
- **Talla dibuja el recorte de lo que compras hecho.** Un botón arcade de 30 o de 24 mm, un ventilador de 80 o de 120 mm
  y dos parlantes: tu IA dice cuál va y dónde, y Talla dibuja el agujero con la medida del fabricante. La lista de compra
  dice cuántos van y lo que hay que saber de cada uno, y Talla avisa si el tablero es muy grueso para sujetar un botón.
  La palanca y la pantalla no están en la lista, porque sus fabricantes no publican esa medida: su abertura va con la
  medida que tú digas. Nadie ha cortado todavía uno de estos recortes. · ***Talla draws the cut-out for what you buy
  ready-made.** A 30 or 24 mm arcade button, an 80 or 120 mm fan and two speakers: your AI says which one goes where, and
  Talla draws the hole with the maker's measurement. The shopping list says how many you need and what to know about each
  one, and Talla warns you if the panel is too thick to hold a button. The joystick and the screen are not on the list,
  because their makers do not publish that measurement: their opening uses the measurement you give. Nobody has cut one
  of these cut-outs yet.*
- **Ahora hay seis estilos más para elegir.** Bauhaus (círculos y rectas, sin adorno), minimalista (cantos rectos, encaje
  escondido), orgánico (curvas libres), paramétrico (costillas encajadas en cruz), infantil (todo redondeado, sin puntas)
  y retro años 80 (ángulos y biseles). Cada uno se dibuja sobre lo que elegiste, te dice qué le pone, con sus medidas, y
  va escrito así en el pedido a tu IA. El infantil avisa que redondear las puntas no lo hace seguro para un niño: Talla
  no revisa eso. Antes eran ocho estilos. · ***Now there are six more styles to choose from.** Bauhaus (circles and
  straight lines, no ornament), minimalist (straight edges, hidden joint), organic (free curves), parametric (ribs
  slotted crosswise), kids (everything rounded, no points) and 80s retro (angles and bevels). Each one is drawn on what
  you chose, tells you what it gives it, with its measurements, and is written that way in the request to your AI. The
  kids style warns that rounding the points does not make it safe for a child: Talla does not check that. Before, there
  were eight styles.*

- **Ahora un proyecto puede llevar más de un material.** En el paso del material, «Suma otro material» agrega hasta
  tres más, cada uno con su grueso y, si quieres, para qué es («la pantalla»). Tu IA decide qué pieza va en cada uno.
  Talla elige la fresa de cada material, te avisa ahí mismo lo que no se puede encajar entre dos de ellos (una espiga de
  acrílico de 5 mm en una caja pasante de pino de 20 mm no tiene fresa que la corte), revisa cada pieza en su
  material y escribe un programa por cada paño de cada material. El presupuesto cuenta las planchas de cada uno, y en la
  conversación tu IA puede proponer otro material para unas piezas. Hay un ejemplo nuevo: una lámpara de mesa con la base
  de terciado y dos pantallas de acrílico. Antes, un proyecto era de un solo material y un solo grueso. · ***Now a
  project can use more than one material.** In the material step, “Add another material” adds up to three more, each
  with its thickness and, if you want, what it is for (“the shade”). Your AI decides which part goes in each one. Talla
  picks the bit for each material, warns you right there about what can't be joined between two of them (a 5 mm acrylic
  tenon in a through mortise in 20 mm pine has no bit that can cut it), checks each part in its own material and writes
  one program for each sheet of each material. The quote counts the sheets of each one, and in the conversation your AI
  can suggest another material for some parts. There is a new example: a table lamp with a plywood base and two acrylic
  shades. Before, a project used one material and one thickness.*

- **Ahora guardas tu proyecto en PDF para llevarlo al taller.** En la ficha, «Guarda el proyecto en PDF» deja en la
  carpeta del proyecto un PDF con el dibujo, el plano de cada pieza a tamaño real (con una raya de 50 mm para revisar la
  impresión), qué comprar, las fresas y para qué es cada una, cuánto demora, lo que Talla no ha medido y los pasos del
  armado, cada uno con su dibujo. No lleva precios: el presupuesto sigue aparte, en «Precio». Antes los planos se
  imprimían de a uno desde la pantalla. · ***Now you save your project as a PDF to take to the workshop.** In the project
  sheet, “Save the project as a PDF” puts a PDF in the project folder with the drawing, the plan of each part at actual
  size (with a 50 mm line to check the print), what to buy, the bits and what each one is for, how long it takes, what
  Talla has not measured and the assembly steps, each with its drawing. It has no prices: the quote is still separate, in
  “Price”. Before, you printed the plans one by one from the screen.*

- **Antes de diseñar, tu IA te pregunta lo que le falta.** Al apretar «Diséñalo», tu IA lee tu pedido y te hace hasta
  tres preguntas sobre la forma que no está dicha: cómo se para, dónde va la luz, cuántas partes tiene. Eliges una
  opción, lo dices con tus palabras, o sigues sin responder. Si no le falta nada, diseña de una. Antes, una lámpara de
  mesa podía llegar con patas porque nadie te preguntó cómo se paraba. · ***Before designing, your AI asks what it is
  missing.** When you press “Design it”, your AI reads your request and asks up to three questions about the shape you
  didn't mention: how it stands, where the light goes, how many parts it has. You pick an option, say it in your own
  words, or go on without answering. If nothing is missing, it designs right away. Before, a table lamp could arrive with
  legs because nobody asked you how it stood.*

- **Ahora conversas con tu IA sobre tu diseño, como con un diseñador.** Elige una o varias piezas en la lista o tócalas
  en el 3D, o pregunta por el diseño entero, y pregúntale lo que quieras: por qué es distinta a las demás, si las patas
  aguantan entre todas, si le falta algo. Tu IA responde con sus razones, y una pregunta no cambia nada. Si de lo
  conversado sale un cambio, Talla te pregunta «¿Quieres hacer estos cambios?» y te dice por qué y qué piezas toca cada
  uno. Si tu IA propone otro material, Talla te dice si lo tienes en el taller, y tú respondes «Lo voy a comprar» o «No
  lo tengo». Con un sí, tu IA cambia solo esas piezas; las demás quedan igual, y lo deshaces con un paso. Antes, dos
  preguntas en el cuadro de corrección podían rehacer el diseño entero. · ***Now you talk your design over with your AI,
  like with a designer.** Choose one or more parts in the list or tap them in the 3D view, or ask about the whole design,
  and ask anything: why it is different from the others, whether the legs hold up together, whether something is
  missing. Your AI answers with its reasons, and a question changes nothing. If a change comes out of the conversation,
  Talla asks “Do you want to make these changes?” and tells you why and which parts each one touches. If your AI
  suggests another material, Talla tells you whether it is in your workshop, and you answer “I'll buy it” or “I don't
  have it”. With a yes, your AI changes only those parts; the rest stay the same, and you undo it in one step. Before,
  two questions in the correction box could redo the whole design.*

- **Un diseño con muchas curvas ya no congela la app.** Revisar si se puede cortar una lámpara de aros curvos demoraba
  más de 20 minutos, y la pantalla quedaba pegada todo ese rato. Ahora la revisión entera demora un par de segundos, y el
  código para la máquina sale igual, número por número. · ***A design with many curves no longer freezes the app.**
  Checking whether a lamp with curved rings could be cut took more than 20 minutes, and the screen was stuck the whole
  time. Now the whole check takes a couple of seconds, and the code for the machine comes out the same, number by number.*

- **Cuando a Talla le falta una decisión para poner los encajes, tu IA elige y Talla dibuja.** Pasa cuando dos piezas se
  cruzan en dos lugares, cuando en un apoyo no cabe una espiga de las de siempre o cuando dos copias de una pieza tienen
  que quedar distintas. Antes tu IA dibujaba de nuevo todas las piezas: demoraba de 5 a 15 minutos, y a veces no respondía
  o dejaba cajas sin su espiga. Ahora responde en menos de un minuto, y los encajes los dibuja Talla. La espera dice quién
  hizo cada cosa. Si ninguna manera sirve, la etapa va a tu IA como antes. · ***When Talla needs a decision to place the
  joints, your AI chooses and Talla draws.** It happens when two parts cross in two places, when a regular tab does not
  fit where one part rests on another, or when two copies of a part have to end up different. Before, your AI redrew
  every part: it took 5 to 15 minutes, and sometimes it did not answer or left slots without their tab. Now it answers in
  under a minute, and Talla draws the joints. The waiting screen says who did what. If no option works, the step goes to
  your AI as before.*

- **Ahora ves cómo va cada encaje y puedes cambiarlo.** Cuando un encaje se puede hacer de más de una manera, el diseño
  trae «Mira cómo encajan»: cada manera dibujada de cerca en tus propias piezas, con lo que corta marcado, cuál va y cuál
  eligió tu IA. Si eliges otra, Talla dibuja los encajes de nuevo y tu IA escribe otra vez solo los pasos del armado. Si
  con lo que elegiste los encajes no calzan, no cambia nada y te dice por qué. Y el cambio se deshace. · ***Now you see
  how each joint goes, and you can change it.** When a joint can be made in more than one way, the design shows “See how
  they join”: each option drawn close up on your own parts, with what it cuts marked, which one is used and which one
  your AI chose. If you pick another, Talla draws the joints again and your AI rewrites only the assembly steps. If the
  joints do not fit with what you picked, nothing changes and it tells you why. And the change can be undone.*

- **Talla pone sola más encajes, sin esperar a tu IA.** En un banco de tres patas, la pata del medio recibe un faldón por
  cada lado: las dos espigas se juntan en una caja y miden medio grueso cada una. Y dos piezas que se cruzan en escuadra,
  como las aletas y los aros de una lámpara, llevan una ranura hasta la mitad en cada una. Antes esa etapa iba a tu IA y
  demoraba de 5 a 15 minutos; ahora demora menos de un segundo. · ***Talla places more joints on its own, without waiting
  for your AI.** In a three-legged bench, the middle leg gets an apron on each side: the two tabs meet in one slot and each
  is half the thickness long. And two parts that cross at a right angle, like the fins and rings of a lamp, get a groove
  cut halfway in each one. That step used to go to your AI and took 5 to 15 minutes; now it takes less than a second.*

- **Con Claude, la primera etapa de un diseño nuevo demora menos.** La idea (qué piezas y de qué medida) ahora le pide a
  tu IA que piense menos, porque es un pedido chico: demora alrededor de un minuto en vez de dos o tres, y pasa las mismas
  revisiones. Las demás etapas siguen igual. · ***With Claude, the first step of a new design takes less time.** The idea
  (which parts and how big) now asks your AI to think less, because it is a small request: it takes about a minute instead
  of two or three, and it goes through the same checks. The other steps stay the same.*

- **Ahora puedes pedir un diseño con fotos de referencia.** En el último paso de «Haz uno nuevo» eliges hasta cuatro fotos
  de algo que te gusta (el mismo objeto desde otros lados, o un detalle), y tu IA las mira para acercarse a esa forma. Las
  medidas, el material y la unión siguen siendo los que elegiste, y el diseño pasa por las mismas revisiones de siempre. Las
  fotos van a tu IA, con tu cuenta, sin dónde ni cuándo se tomaron ni con qué teléfono, y no se guardan en el proyecto.
  Claude Code y Codex pueden mirar fotos; Gemini todavía no, y la app te lo dice antes de pedir. · ***You can now ask for a
  design with reference photos.** In the last step of “Make a new one” you choose up to four photos of something you like
  (the same object from other sides, or a detail), and your AI looks at them to get close to that shape. The sizes, the
  material and the joint are still the ones you chose, and the design goes through the same checks as always. The photos
  go to your AI, with your account, without where or when they were taken or which phone took them, and they are not saved in
  the project. Claude Code and Codex can look at photos; Gemini can't yet, and the app tells you before asking.*

- **Ahora tu IA diseña por etapas, y ves en cuál va.** Un diseño nuevo se pide en cuatro pasos chicos: la idea (qué piezas
  y de qué medida), las formas, los encajes y el armado. Mientras esperas ves cuál va, quién hizo cada uno y cuánto demoró.
  Los encajes de un mueble simple los pone Talla, sin esperar a tu IA. Si una etapa sale con algo que no calza, vuelve sola
  a tu IA una vez; si igual no queda, se detiene ahí y te dice por qué: la repites, sigues con lo que hay o lo miras así.
  Lo que ya se hizo no se pierde. Con Claude, el armado va con un modelo más chico y con menos esfuerzo, y demora menos de
  la mitad, y los calados y las aberturas de las formas salen con las puntas redondeadas. Cuando una etapa se repite, tu IA rehace solo las piezas con problema. · ***Your AI now
  designs in steps, and you see which one it is on.** A new design is asked for in four small steps: the idea (which parts and how big), the shapes, the joints and the assembly. While you
  wait you see which step it is on, who did each one and how long it took. Talla places the joints of a simple piece of
  furniture itself, without waiting for your AI. If a step comes back with something that doesn't fit, it goes back to
  your AI once on its own; if it still isn't right, it stops there and tells you why: try that step again, go on with what
  there is, or see it as it is. What's already done is not lost. With Claude, the assembly goes to a smaller model with
  less effort and takes under half the time, and the cutouts and openings of the shapes come with rounded ends. When a step is repeated, your AI redoes only the parts that had a problem.*

- **Ahora puedes guardar el corte en DXF y SVG.** Si armas el código con otro programa (VCarve, Fusion, Carbide Create,
  Estlcam u otro), en la pestaña «Corte» aprietas «Guarda en DXF y SVG». Quedan un DXF y un SVG por paño, con las piezas
  acomodadas igual que en Talla, en milímetros y con una capa por tipo de corte, y una guía que dice qué es cada capa. El
  código que escriba ese programa no pasa por el revisor de Talla: ponle al menos 2 puentes a cada pieza y córrelo primero
  en el aire. Nadie ha abierto todavía estos archivos en un programa de CAM. · ***You can now save the cut as DXF and SVG.**
  If you make the code with another program (VCarve, Fusion, Carbide Create, Estlcam or another), press “Save as DXF and
  SVG” in the “Cutting” tab. You get one DXF and one SVG per panel, with the parts laid out as they are in Talla, in
  millimetres and with one layer per kind of cut, plus a guide that says what each layer is. The code that program writes
  does not go through Talla's checker: give each part at least 2 tabs and run it in the air first. Nobody has opened these
  files in a CAM program yet.*
- **Ahora eliges el control de tu máquina.** En Ajustes, en «Tu máquina», dices si usa Mach3, GRBL, Mach4 o LinuxCNC, y
  Talla escribe el código como lo lee ese control. El LEEME que queda en la carpeta dice cómo cargar los archivos ahí y dónde
  poner el cero. Un archivo sirve solo para el control para el que se escribió: si cambias de control, guarda el código de
  nuevo. GRBL, Mach4 y LinuxCNC están sin probar en máquina: las órdenes salen de su documentación, y nadie ha corrido
  todavía un archivo de Talla en ninguno. Córrelo primero en el aire. · ***You can now choose your machine's control.** In
  Settings, under “Your machine”, you say whether it runs Mach3, GRBL, Mach4 or LinuxCNC, and Talla writes the code the way
  that control reads it. The README left in the folder says how to load the files there and where to set the zero. A file
  works only with the control it was written for: if you change the control, save the code again. GRBL, Mach4 and LinuxCNC
  are not tested on a machine: the commands come from their documentation, and nobody has run a Talla file on any of them
  yet. Run it in the air first.*
- **Ahora puedes imprimir un proyecto en 3D.** En la pestaña «Imprimir 3D» eliges si lo quieres armado (una maqueta) o
  con las piezas sueltas, acostadas en la cama. Anotas la medida de tu impresora y Talla te dice a qué escala cabe. Queda
  en STL y en 3MF en la carpeta del proyecto, en milímetros, con una guía. El código de tu impresora lo escribe tu programa
  de impresión (Cura, PrusaSlicer, Bambu Studio u otro). Nadie ha impreso todavía un modelo de Talla: mira la vista previa
  por capas antes de imprimir. · ***You can now 3D print a project.** In the “3D print” tab you choose whether you want it
  assembled (a scale model) or as loose parts, lying flat on the bed. You enter the size of your printer and Talla tells
  you at which scale it fits. You get an STL and a 3MF in the project folder, in millimetres, with a guide. Your slicer
  (Cura, PrusaSlicer, Bambu Studio or another) writes the code for your printer. Nobody has printed a Talla model yet: look
  at the layer preview before you print.*
- **Ahora puedes publicar un proyecto que ya hiciste, con su foto.** En un proyecto tuyo, guardado y sin nada pendiente,
  aprietas «Publícalo» y eliges la foto de cómo te quedó. Talla la achica y le quita lo que la cámara guarda adentro (dónde
  y cuándo se tomó, y con qué teléfono), y deja un archivo en la carpeta del proyecto. Después abre un formulario de GitHub
  en tu navegador: arrastras el archivo y lo envías tú, con tu cuenta. Una persona del proyecto lo revisa antes de que
  aparezca. Queda público, a tu nombre, con licencia CC BY 4.0, con su foto y el plano de cada pieza. · ***You can now publish a project you already built, with
  its photo.** On a project of yours that is saved and has nothing pending, press “Publish it” and pick the photo of how it
  turned out. Talla shrinks it and strips what the camera stores inside (where and when it was taken, and with which phone),
  and leaves a file in the project folder. Then it opens a GitHub form in your browser: you drag the file in and submit it
  yourself, with your account. A person from the project reviews it before it shows up. It is public, under your name,
  licensed CC BY 4.0, with its photo and the plan of each part.*
- **Ahora puedes bajar los proyectos de la comunidad.** En «Mira los de la comunidad» ves lo que otras personas hicieron y
  publicaron, con la foto de cómo quedó, el material y quién lo hizo. Lo bajas y queda en tu lista como cualquier otro: lo
  miras en 3D, ves sus planos y Talla lo revisa contra tu máquina antes de dejarte guardar el código. Talla pregunta antes
  de bajar la lista, y bajar no manda nada tuyo. · ***You can now download community projects.** In “See what the community
  made” you see what other people built and published, with a photo of the result, the material and who made it. Download
  one and it sits in your list like any other: you look at it in 3D, see its plans, and Talla checks it against your
  machine before it lets you save the code. Talla asks before it downloads the list, and downloading sends nothing of
  yours.*
- **Ahora puedes conectarte al aprendizaje de la comunidad.** En Ajustes eliges si Talla descarga en qué reglas fallan
  los diseños de todos, para avisarle a tu IA antes de diseñar. Si quieres compartir lo tuyo, Talla te muestra el texto
  exacto (nombres de reglas y números, nada de tu diseño) y abre GitHub en tu navegador: lo envías tú, con tu cuenta, y
  queda público a tu nombre. Viene apagado. · *You can now connect to the community's learning. In Settings you choose
  whether Talla downloads which rules everybody's designs fail, to warn your AI before it designs. If you want to share
  yours, Talla shows you the exact text (rule names and numbers, nothing of your design) and opens GitHub in your
  browser: you submit it, with your account, and it is public under your name. It is off by default.*
- **Un diseño de tu IA ya no se pierde.** Antes, si el diseño no pasaba una revisión, Talla lo botaba después de varios
  minutos de espera. Ahora llega igual: lo ves en 3D con la lista de lo que le falta, y eliges si tu IA lo corrige, si lo
  guardas como borrador o si lo quitas. Mientras le falte algo, Talla no escribe su código para la máquina. · ***A design
  from your AI is no longer lost.** Before, if the design failed a check, Talla threw it away after several minutes of
  waiting. Now it arrives anyway: you see it in 3D with the list of what it is missing, and you choose whether your AI fixes
  it, you save it as a draft or you remove it. While something is missing, Talla does not write its machine code.*
- Talla ahora **arregla sola lo que tiene una sola respuesta**, sin volver a preguntarle a tu IA: la fresa y la pasada, la
  profundidad de los cortes que atraviesan, el alivio de las cajas, los puentes y el orden de los pasos. Nunca cambia la
  forma de una pieza, y te dice qué arregló. · *Talla now **fixes by itself what has only one right answer**, without asking
  your AI again: the bit and the pass depth, the depth of the cuts that go through, the relief of the mortises, the tabs
  and the order of the steps. It never changes the shape of a part, and it tells you what it fixed.*
- **La fresa ahora entra en el encaje.** Con una unión que encaja, las entradas miden lo que el grueso del material: en
  acrílico de 5 mm, Talla elige una fresa de 4 mm y no la de 6, y te dice por qué. · ***The bit now fits the joint.** With a
  joint that slots together, the slots are as wide as the material is thick: in 5 mm acrylic, Talla picks a 4 mm bit and not
  the 6 mm one, and tells you why.*
- Puedes elegir si cortas **con una sola fresa o con varias**. Con una sola no cambias la fresa y sale un programa por tabla.
  Con varias, las piezas que no llevan nada fino van con la fresa gruesa, que es más rápida, y entre un programa y otro
  cambias la fresa y vuelves a poner el cero de Z. Viene con una sola. · *You can choose whether to cut **with one bit or
  with several**. With one you never change the bit and you get one program per board. With several, the parts with nothing
  fine use the thick bit, which is faster, and between programs you change the bit and set the Z zero again. It comes set
  to one.*
- **Talla aprende de lo que no calza.** Cuando un diseño no pasa una revisión, anota qué regla falló y se la recuerda a tu IA
  en el pedido siguiente. Anota el nombre de la regla y cuántas veces: nada de tu diseño ni de lo que escribiste, y no sale
  de tu computador. En Ajustes ves lo anotado y lo puedes olvidar. · ***Talla learns from what does not fit.** When a design
  fails a check, it notes which rule failed and reminds your AI of it in the next request. It notes the name of the rule and
  how many times: nothing of your design or of what you wrote, and it never leaves your computer. In Settings you can see
  what it noted and forget it.*
- Los tipos de objeto ahora van **ordenados por familia** (asientos, mesas, dormitorio, guardar, luz, pared y adorno, y
  otros), y hay más: mesa de centro, mesa lateral, mesa de terraza, sitial, piso de bar, banca, lámpara de pie, lámpara de
  techo, aplique y otros. El estilo se elige antes que el material. · *The kinds of object are now **sorted by family**
  (seating, tables, bedroom, storage, lighting, wall and decor, and other), and there are more: coffee table, side table,
  patio table, armchair, bar stool, backed bench, floor lamp, ceiling lamp, wall light and others. You pick the style before
  the material.*
- Al mirar un estilo ahora se lee **qué le pone a lo que elegiste**: las formas, las esquinas con sus medidas, el peso, el
  canto, si el encaje se ve y en qué material va bien. Esas mismas reglas van escritas en el pedido a tu IA. · *When you
  look at a style you now read **what it gives to what you chose**: the shapes, the corners with their measurements, the
  weight, the edge, whether the joint shows and which material suits it. Those same rules are written in the request to
  your AI.*
- Talla ahora **sugiere el material y el grueso** para lo que elegiste, con su porqué: una lámpara de techo cuelga, así que
  va en algo delgado y liviano. Es una sugerencia: si eliges otra cosa, te avisa y te deja seguir. · *Talla now **suggests
  the material and the thickness** for what you chose, with the reason: a ceiling lamp hangs, so it goes in something thin
  and light. It is a suggestion: if you pick something else, it warns you and lets you go on.*
- En Ajustes puedes anotar la **franja libre por lado**: cuántos milímetros se dejan sin tocar en cada orilla de la tabla,
  para las prensas. La fresa no entra ahí, y el LEEME del código lo dice. · *In Settings you can enter the **clear strip on
  each side**: how many millimetres stay untouched along each edge of the board, for the clamps. The bit does not enter it,
  and the README of the code says so.*
- Un espejo, un reloj, un aplique, una repisa o una lámpara de techo ya no se rechazan por «irse de lado»: cuelgan, no se
  paran en el suelo. · *A mirror, a clock, a wall light, a shelf or a ceiling lamp are no longer rejected for «tipping
  over»: they hang, they do not stand on the floor.*
- Ahora puedes **hacer el presupuesto para un cliente**, en la pestaña «Precio». Talla pone las planchas y el tiempo de
  máquina; tú anotas cuánto vale tu plancha, tu hora de máquina y tu hora de trabajo. El total se calcula mientras escribes,
  y queda un PDF con el dibujo del proyecto, sus medidas, las piezas y el total, listo para mandarlo. Tus valores quedan
  guardados en tu computador; el nombre de tu cliente va solo al PDF. El tiempo de máquina es un cálculo, no una medición:
  deja un margen hasta que cortes el proyecto una vez. · *You can now **make a quote for a client**, in the «Price» tab.
  Talla fills in the sheets and the machine time; you enter what your sheet, your machine hour and your work hour cost. The
  total updates as you type, and you get a PDF with the drawing of the project, its size, the parts and the total, ready to
  send. Your rates stay saved on your computer; your client's name goes only into the PDF. The machine time is an estimate,
  not a measurement: leave some margin until you have cut the project once.*
- Hay un botón para **abrir la carpeta** donde quedó el código de un proyecto, y otro para abrir su presupuesto. · *There is
  a button to **open the folder** where a project's code was saved, and another to open its quote.*
- Talla ahora **escribe el código para tu máquina** (Mach3): acomoda las piezas en la tabla, calcula por dónde pasa la fresa
  y te deja un archivo por tabla y por fresa en la carpeta `Talla` de tu computador, con un LEEME que dice el orden y qué hacer
  antes de partir. Antes de guardar, otro programa revisa el archivo línea por línea; si algo no calza, no se guarda nada.
  Nadie ha cortado todavía con estos archivos: la primera vez, córrelo en el aire. · *Talla now **writes the code for your
  machine** (Mach3): it lays the parts out on the board, works out where the bit goes, and leaves one file per board and per
  bit in the `Talla` folder on your computer, with a README that gives the order and what to do before you start. Before
  saving, a second program checks the file line by line; if anything is off, nothing is saved. Nobody has cut with these
  files yet: the first time, run it in the air.*
- Antes de cortar puedes **mirar la simulación**: la fresa recorre la tabla en pantalla y hace lo que dice el archivo, con los
  puentes y los viajes a la vista. · *Before you cut you can **watch the simulation**: the bit travels over the board on screen
  doing what the file says, with the tabs and the travel moves in view.*
- Cada pieza queda tomada de la tabla por unos puentes delgados, para que no salte al terminar el corte. Talla los pone solo
  donde queda material firme al lado, y separa un poco más las piezas cuando hace falta. · *Each part stays attached to the
  board by thin tabs so it does not jump when the cut ends. Talla places them only where solid material remains beside them,
  and spaces the parts a little wider when needed.*
- Para guardar el código tienes que haber medido la superficie de corte de tu máquina en Ajustes: sin ese dato Talla no sabe
  hasta dónde llega la fresa. · *To save the code you must have measured your machine's cutting area in Settings: without it
  Talla cannot know how far the bit reaches.*
- Hay una **capa creativa**: ponle a cualquier pieza una flor, una estrella, un corazón, una hoja u otra forma, calada o
  grabada, sola o repetida en fila, en rejilla, en corona o en las esquinas. Talla revisa que no toque un encaje, que nada
  quede suelto y que la fresa pueda hacerla. · *There is a **creative layer**: give any part a flower, a star, a heart, a leaf
  or another shape, cut through or engraved, alone or repeated in a row, a grid, a ring or the corners. Talla checks that it
  does not touch a joint, that nothing comes loose and that the bit can make it.*
- Ahora puedes **eliminar un proyecto** tuyo. No se borra: queda en la papelera de Talla, y puedes deshacerlo al tiro. · *You
  can now **delete a project** of yours. It is not erased: it goes to Talla's trash, and you can undo it right away.*
- Talla ahora le da a tu IA el tiempo que de verdad demora un diseño, que son varios minutos. Y si el diseño no pasa una
  revisión, se lo devuelve sola con el motivo para que lo corrija, sin que tengas que pedirlo de nuevo. · *Talla now gives
  your AI the time a design really takes, which is several minutes. And if the design fails a check, Talla sends it back
  with the reason so your AI can fix it, without you asking again.*
- Un diseño ahora puede tener aberturas que no son encajes, como el ojo de un aro, una ventana o una manilla. · *A design can
  now have openings that are not joints, such as the eye of a ring, a window or a handle.*
- Cada fresa ahora se ve dibujada, para que sepas cuál tienes que poner. · *Every bit now comes with a drawing, so you know
  which one to fit.*
- La caja de ejemplo ahora se traba con dientes en las cuatro esquinas, y el banco de ejemplo mide 86 cm, para que el asiento
  quepa en una máquina de 60 × 90 con el lugar que la fresa necesita para rodearlo. · *The example box now locks together with
  finger joints at its four corners, and the example bench is 86 cm long, so the seat fits a 60 × 90 machine with the room
  the bit needs to go around it.*
- Ahora, al hacer un proyecto nuevo, **cada opción se ve y se explica antes de elegirla**: el dibujo de cada tipo de objeto,
  material, unión y estilo, con qué es, cómo queda y qué necesitas. Si no sabes qué es un encaje a presión, lo ves armarse y
  abrirse. · *When you start a new project, **every option is shown and explained before you pick it**: a drawing of each kind
  of object, material, joint and style, with what it is, how it looks and what you need. If you do not know what a press fit
  is, you watch it go together and come apart.*
- Los estilos se muestran **sobre lo que elegiste hacer**: si elegiste una repisa, ves repisas en cada estilo, colgadas de
  su pared. · *Styles are shown **on the thing you chose to make**: pick a shelf and you see shelves in every style, hanging
  on their wall.*
- Ya no hace falta escribir para pedir un diseño: lo que elegiste ya es el pedido. Y mientras tu IA diseña, ves cuánto lleva. ·
  *You no longer have to write anything to ask for a design: what you chose is already the request. While your AI works, you
  see how long it has been going.*
- Ahora puedes **diseñar con lo que tienes**: anotas tus tablas, retazos, barras, tubos o listones, dices cuáles puedes cortar
  a mano, y Talla revisa pieza por pieza que el diseño de tu IA salga de ahí. · *You can now **design with what you have**:
  note down your boards, offcuts, bars, tubes or battens, say which ones you can cut by hand, and Talla checks part by part
  that your AI's design comes out of them.*
- Un proyecto ahora puede llevar lo que la CNC no corta, como una barra de fierro: se ve en el 3D, pasa por su agujero y sale
  en la lista con el largo al que hay que cortarla. · *A project can now include what the CNC does not cut, such as a steel
  bar: it shows in 3D, goes through its hole, and appears in the list with the length to cut it to.*
- Ahora puedes anotar **la superficie de corte de tu máquina** en Ajustes. Talla no acepta una pieza que no cabe, y te dice en
  cuántos paños hay que trozar una tabla más grande. · *You can now enter **your machine's cutting area** in Settings. Talla
  rejects a part that does not fit, and tells you how many panels a larger board has to be cut into.*
- El ícono de Talla ahora es verde sobre negro, como la app. · *Talla's icon is now green on black, like the app.*
- Hay un tipo de objeto nuevo: **lámparas de techo**. · *There is a new kind of object: **ceiling lamps**.*
- Talla ahora revisa **si el proyecto aguanta** antes de que lo cortes: calcula cuánto se hunde el asiento o la repisa con
  alguien o algo encima, y te dice cuánto grueso, cuánta luz o qué faldón haría falta si no da. · *Talla now checks **whether
  the project will hold** before you cut it: it works out how far the seat or shelf sags with someone or something on it, and
  tells you what thickness, span or apron it would need if it does not.*
- Talla ahora **elige la fresa por ti**: la forma que pide ese material, el diámetro que cabe en tu máquina y en la esquina más
  apretada, y con qué revoluciones, avance y pasada partir. Cambias el material y la fresa cambia sola. · *Talla now **picks the
  bit for you**: the shape that material needs, the diameter that fits your machine and the tightest corner, and the speed, feed
  and depth per pass to start with. Change the material and the bit changes with it.*
- Talla ya no te deja cortar lo que arruina la pieza: una fresa de dos filos en acrílico, una más gruesa que lo que aprieta tu
  tuerca, o una caja cuadrada sin alivio en las esquinas, que no recibiría la espiga. · *Talla no longer lets you cut what
  ruins the part: a two-flute bit in acrylic, one thicker than your collet holds, or a square mortise with no corner relief,
  which the tenon would not go into.*
- Ahora puedes **hacer un proyecto nuevo desde cero**: eliges qué es, su estilo, el material, el grueso y cómo se une, y se lo
  cuentas a tu IA con tus palabras. · *You can now **start a new project from scratch**: pick what it is, its style, the
  material, the thickness and how it joins, and tell your AI the rest in your own words.*
- Los proyectos quedan **ordenados por tipo** (sillas, lámparas, trofeos…) y cada uno muestra su estilo. · *Projects are now
  **sorted by type** (chairs, lamps, trophies…) and each one shows its style.*
- Talla va aprendiendo con qué trabajas: el material, el grueso, la unión y el estilo del último proyecto que guardaste son los
  que te propone en el siguiente. Queda en tu computador y no sale de ahí. · *Talla learns what you work with: the material,
  thickness, joint and style of the last project you saved are the ones it offers you next. It stays on your computer.*
- El banco de ejemplo ahora lleva dos faldones, porque sin ellos el asiento se partía con alguien sentado. La caja ya no sale
  con la base cortada de lado a lado. · *The example bench now has two aprons, because without them the seat broke under
  someone sitting on it. The box no longer comes out with its base cut right through.*
- Ahora puedes tocar un paso del armado y verlo en 3D: las piezas de ese paso salen al aire, las que ya pusiste quedan en su
  lugar y las que faltan se ven como fantasma. · *You can now tap an assembly step and see it in 3D: that step's parts move out
  into the air, the ones you've already placed stay put, and the ones still to come show as ghosts.*
- Ahora puedes ver el plano cotado de cada pieza e imprimirlo a tamaño real, con su escala si no cabe en la hoja. · *You can
  now see the dimensioned plan for every part and print it at actual size, with its scale if it doesn't fit the sheet.*
- Ahora puedes ver cuántas planchas comprar, qué herrajes lleva la unión y qué fresa va en cada corte, con una línea que explica
  por qué. · *You can now see how many sheets to buy, which hardware the joint needs and which bit goes in each cut, with one
  line saying why.*
- Talla te dice cuánto se demora el corte, y te avisa que es un cálculo y no una medición en tu máquina. · *Talla tells you how
  long the cut takes, and warns you it's a calculation and not a measurement on your machine.*
- Ahora puedes pedirle un proyecto nuevo a tu IA con tus palabras, y verlo en 3D antes de guardarlo. · *You can now ask your AI
  for a new project in your own words, and see it in 3D before saving it.*
- Ahora puedes cambiarlo hablando: «más bajo», «sin tornillos», y Talla te muestra cómo queda. · *You can now change it by
  talking: "lower", "no screws", and Talla shows you how it turns out.*
- Si el diseño de tu IA no se puede armar de verdad, Talla no lo aplica y te dice qué le pasa. · *If your AI's design can't
  actually be put together, Talla doesn't apply it and tells you what's wrong with it.*
- Ahora puedes deshacer los cambios de tu IA uno por uno, o guardarlo cuando te guste. · *You can now undo your AI's changes one
  at a time, or save it once you like it.*
- Ahora puedes elegir un proyecto y verlo en 3D: gíralo, acércate y mira de qué piezas está hecho. · *You can now pick a project
  and see it in 3D: turn it, zoom in and see what parts it's made of.*
- Ahora puedes abrir un proyecto en el aire: las piezas se separan y se ve cómo encaja cada una. · *You can now open a project up
  in mid-air: the parts move apart and you can see how each one fits.*
- Ahora puedes ver cualquier proyecto como bosquejo, en malla de alambre, para entender su forma. · *You can now see any project
  as a wireframe sketch, to understand its shape.*
- La ficha de cada proyecto dice el material, el tamaño de la plancha, la unión, cuántas piezas hay que cortar y cómo se arma. ·
  *Each project's details show the material, the sheet size, the joint, how many parts to cut and how it goes together.*
- Talla viene con cuatro proyectos: un número de casa, una caja sin tornillos, un banco y una repisa con una barra de
  fierro. · *Talla comes with four projects: a house number, a screwless box, a bench and a shelf with a steel rail.*
