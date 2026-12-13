# Talla — Un diseño nuevo, por etapas

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: las cuatro etapas (la idea, las formas, los encajes y el armado), los encajes que pone Talla, las decisiones que toma la IA y «Cómo encajan».

Un diseño nuevo va por etapas (`etapa` en `recetaPedir`; `bin/receta_etapas.py`, `ui/motor/etapas.js`). Una corrección sobre
un proyecto que está a la vista («Que tu IA lo corrija», o un cambio del diseño entero aceptado en la conversación) va entera:
con la receta a la vista la IA demora menos de un minuto. Las etapas son cuatro, y
cada una es un pedido chico, un proceso nuevo de la IA y una receta que pasa el formato:

1. **La idea**: qué piezas, de qué medida, dónde va cada una (`pos`, `rot`) y de qué material. La IA manda cada pieza como
   un rectángulo con su ancho, su alto y una frase de cómo será su forma; Talla arma el boceto (`receta_etapas.boceto`), con
   lo que ya eligió la persona por encima de lo que diga la IA. Ya se puede revisar si cabe, si aguanta y si se vuelca.
2. **Las formas**: la silueta de cada pieza, sus aberturas y sus adornos, dentro de su rectángulo de la etapa 1
   (`Et.fueraDelRectangulo`, con `Et.HOLGURA_FORMA` de holgura). Sin encajes todavía. El pedido pide seguir la «forma» que
   dice la idea y redondear las aberturas y los calados, con un radio del diámetro de la fresa o más: sin esas dos
   líneas, Claude dejaba los calados con las esquinas vivas. El pedido dice qué canto va abajo
   en cada pieza de pie (`receta_etapas.arriba`, con la cuenta de `A.puntoGlobal`): sin eso, Claude dibujaba «la base»
   en y = alto, como en un SVG, y la pata quedaba con los pies contra el asiento. El canto que se apoya en otra pieza
   sigue recto: si Talla podía poner los encajes del boceto y con la forma nueva ya no, la etapa vuelve con el lado
   exacto (`Et.apoyosPerdidos`, con `En.apoyos`). Pasó con Claude: el arco de un faldón calado del lado que toca el asiento.
3. **Los encajes**: los pone Talla cuando la respuesta es una sola (`ui/motor/encajes.js`). Sabe tres casos:
   - **En T.** Una pieza cuyo canto recto toca la cara de otra recibe espigas pasantes, y la otra sus cajas con su cajera
     y su alivio. Cada caja queda a `En.LEJOS` mm por lo menos del borde de su pieza.
   - **Una caja para dos espigas.** Dos espigas que llegan al mismo lugar de una pieza, una por cada cara (la pata del
     medio de un banco de tres patas), comparten la caja y miden medio grueso cada una. Las copias de una pieza tienen una
     sola forma: si la espiga de un canto mide medio grueso en una copia, mide eso en todas. Por eso, en las patas de las
     puntas la caja pasante queda llena hasta la mitad y por fuera se ve un rebaje de medio grueso. Dos espigas que
     llegan por la misma cara, o a cajas que se pisan sin calzar, van a la IA.
   - **Un cruce.** Dos piezas en escuadra que se atraviesan (las aletas y los aros de una lámpara, una rejilla de
     divisiones) llevan una media ranura cada una, desde lados opuestos. El ancho es el grueso más `En.HOLGURA` (0, como
     una caja), el fondo llega a la mitad del cruce y la ranura sigue hasta la orilla de su pieza. Hacia dónde abre cada
     una sale de tres reglas, en orden: una pieza cuyos cruces van todos en la misma dirección entra deslizando, y todas
     sus ranuras abren hacia el mismo lado; de las dos maneras que quedan, la que corta menos más allá del cruce (hasta
     `En.SOBRA`, la mitad del cruce: más que eso parte la pieza); si cortan lo mismo, la primera pieza de la receta que
     entra deslizando abre hacia +y de su propio dibujo (o +x, si el cruce va de lado), y así las copias giradas de una
     pieza eligen todas lo mismo. El contorno o el hueco donde se abre la ranura lleva alivio de hueso de perro. Los cruces se
     miden con las curvas leídas a `En.FINO` mm, y las copias de una pieza tienen que recibir las mismas ranuras, con
     `En.IGUAL` mm de margen.

   Todas o ninguna: si dos piezas se cruzan en ángulo, dos veces o lejos de sus orillas, si dos piezas que se cruzan se
   cruzan las dos con otras en más de una dirección, si en un apoyo no cabe una espiga lejos de sus puntas (`En.PUNTA`, o
   el grueso), si las copias de una pieza no reciben lo mismo o si la unión no es de las que sabe (`En.CON_ESPIGA`), no
   pone nada y la etapa va a la IA, con el porqué a la vista. Cada frase de un cruce dice «se cruzan»: así
   `Et.apoyosPerdidos` sabe que no se le cobra a las formas. Con una unión que no corta encajes (`En.SIN_ENCAJE`: pegado,
   clavo, tornillo, tarugo) no hay nada que poner. Lo que pone pasa `armable.js` como todo, y después de un cruce
   `encajes.js` revisa con `A.sePisan` que las dos piezas ya no ocupen el mismo lugar. La lámpara que se midió el
   9-dic-2026 (ocho aletas, tres aros y dos crucetas) sigue yendo a la IA: cada cruceta cruza dos veces un aro y se cruza
   con la otra. Sin las crucetas, Talla pone sus 24 medias ranuras en 0,3 a 0,5 s (medido el 9-dic-2026 en un Mac
   cargado). Antes demoraba 1,5 a 2 s, y casi todo era `A.sePisan`, que corre antes y después de abrir las ranuras: ahora
   va con el índice de cada contorno (`G.dentroDe`) y responde lo mismo, punto por punto (`pruebas/recetas.mjs`).

   Cuando lo que falta es una decisión y Talla sabe dibujar las maneras, la IA elige y Talla dibuja (desde el
   9-dic-2026). `En.poner` devuelve entonces `casos`, de tres tipos (`En.CASOS`, con su espejo `CASOS` en
   `bin/receta_etapas.py`):
   - **cruce**: dos piezas que se cruzan en más de un lugar. Maneras: `muesca` (una entra de canto sobre la otra: lleva
     una muesca por cruce, de a lo más `En.MUESCA` de su alto ahí, y la otra una ranura por cruce, desde su orilla de
     afuera o desde la de adentro) y `ranura` (una media ranura en cada una, en uno de los cruces, si con esas dos dejan
     de pisarse en todos).
   - **apoyo**: un canto que se apoya en otra pieza donde no cabe una espiga de las de siempre. Maneras: `espiga-corta`
     (una espiga de `En.ESPIGA_CORTA` mm o más, a `En.PUNTA_CORTA` mm de cada punta del apoyo) y `sin-encaje` (solo si
     las dos piezas ya tienen otra unión).
   - **copias**: las copias de una pieza que no reciben las mismas ranuras. Manera: `separar` (cada grupo de copias
     iguales pasa a ser una pieza, `<id>-2`, `<id>-3`…, en el mismo lugar, y los pasos del armado las nombran).

   La interfaz manda los casos en `casos` de `recetaPedir` (`En.paraPedir`: de cada manera, solo sus medidas; ningún
   contorno). `bin/receta.py` los revisa de nuevo (`casos_de`) y arma el pedido (`pedido_decisiones`): las piezas sin su
   dibujo, los casos y las maneras, en palabras. Lleva el material y la unión (`ELEGIDO_DE_DECISIONES`), y no lleva la
   fresa ni las lecciones. La IA responde `{"decisiones": [{"caso", "piezas", "opcion"}]}`: la letra de una manera de ese
   caso, o «ninguna» (`En.NINGUNA`). `decisiones_de` rechaza cualquier otro campo. De ahí no sale ninguna receta: la
   interfaz dibuja con `En.poner(receta, decisiones)`, todas o ninguna, y lo dibujado pasa las revisiones de siempre.
   La etapa va a la IA con las piezas enteras (`pedido_encajes`), como antes, en estos casos: la IA responde «ninguna»;
   su respuesta no sirve en dos vueltas; con ella no se puede dibujar; lo dibujado no pasa una revisión; o Talla no sabe
   dibujar ninguna manera (dos piezas que se cruzan en ángulo, el banco con la pata que atraviesa el asiento, una muesca
   de más de la mitad del alto, o más de `En.CASOS_MAX` casos). La espera dice quién hizo la etapa: «Tu IA decidió cómo
   iban, y los dibujó Talla». La lámpara de las dos crucetas va ahora por este camino, con tres decisiones (medido en
   «La espera»).

   Cómo encajan (desde el 9-dic-2026): cuando en los encajes hubo casos, la propuesta trae un bloque con cada caso y sus
   maneras dibujadas en las piezas de ese diseño, cuál va y cuál eligió la IA (`comoEncajan` en `ui/app/encajes.js`).
   `En.poner` devuelve `vistos`: los casos que resolvió, cada uno con la manera usada. `terminarEtapas` los guarda al
   lado de la propuesta (`encajesDe`), con la receta que dejaron las formas; la receta no lleva nada de esto. Para
   dibujar una manera, la interfaz llama a `En.poner` con esa manera y las demás como van, toma `En.recorte` (la
   receta con solo las piezas del caso) y la dibuja con `TallaDibujo.svg`, con las piezas separadas. `En.propio` dice
   qué corta cada manera: los tramos que la pieza sin encajes no trae y que no cortan todas las demás maneras, tramo
   por tramo, a `En.CALCA` (0,2 mm), con un índice por celdas de `En.CELDA` (8 mm). Eso va con línea gruesa (`marcas`)
   y sobre eso se cierra el cuadro (`foco`, `forma`): se ve el encaje de cerca, no el mueble entero. Los contornos de
   esas tarjetas se dibujan con menos puntos (`fino`, `D.aligerar`), sin apartarse más de 0,05 mm (`MANERA_FINO`).
   Un caso con una sola manera se muestra y no se elige. Si la persona marca otra manera y aprieta «Usa estas
   maneras», `usarManeras` dibuja con `En.poner(base, decisiones)` y el diseño sigue desde la etapa de los encajes
   con `quien: "tu"`: pasa `TallaArregla` y `revisarDisenio` como toda etapa, y a la IA se le pide solo el armado. Si
   con esas maneras no se puede dibujar, o lo dibujado deja algo pendiente en los encajes, no cambia nada, no se le
   pide nada a la IA y el bloque dice por qué (`manerasNoCalzan`). El diseño nuevo llega como una propuesta más, con
   su paso atrás, y dice «Los encajes: elegiste tú, y Talla dibujó». No traen el bloque un diseño de ejemplo (la
   vista previa), uno cuyos encajes puso Talla sola ni uno que la IA dibujó con las piezas enteras.

   Lo medido de «Cómo encajan» el 9-dic-2026, con el banco de tres patas (1 caso) y la lámpara de crucetas (3 casos).
   Sin navegador, armar todas las tarjetas demora 0,2 s en el banco y 2,9 s en la lámpara: casi todo son tres
   `En.poner` de 0,8 a 0,9 s. `En.propio` demoraba 2,1 a 2,9 s por caso en la lámpara y con el índice demora 0,1 s;
   responde lo mismo (`pruebas/etapas.mjs` lo compara tramo por tramo con su propia cuenta, sin índice). Cada tarjeta
   pesaba 0,6 a 1,2 MB de SVG (5.000 a 11.700 trazos), también en el banco, por sus esquinas redondeadas; con `fino`
   pesa 43 a 82 KB (392 a 681 trazos) y mira el mismo cuadro. En un Chromium sin tarjeta de video y con el Mac
   cargado, abrir el bloque demoró 1,1 a 2,5 s en el banco y 4,3 a 10 s en la lámpara, y «Usa estas maneras», 1,9 a
   2,5 s y 7 a 14 s antes de pedir el armado (casi todo es la revisión del diseño, la de cualquier etapa). En ese
   navegador, cada repintado con una propuesta en pantalla deja el hilo ocupado 0,6 a 2,3 s aunque el bloque no se
   abra: no es de este bloque. Lo que no está medido: la app de escritorio, y una IA de verdad escribiendo el armado
   después de un cambio de manera (es el pedido del armado de siempre). `pruebas/interfaz/encajes.mjs` recorre el bloque con
   el banco de un apoyo corto, en español y en inglés a 390 px; los cruces y las copias se miraron a mano.
4. **El armado**: los pasos, nombrando todas las piezas. No toca las piezas.

Entre las formas y los encajes, la IA mira el dibujo de lo que lleva diseñado y corrige lo que ve mal (ver «La mirada»).

Cada etapa que llega pasa por `TallaArregla` y `revisarDisenio`, igual que una receta entera. `Et.repartir` decide de qué
etapa es cada problema, por su lección (`Et.LECCIONES_DE`, con su espejo `LECCIONES_DE` en `bin/receta_etapas.py`): una
pieza que no cabe es de la idea, una caja sin espiga es de los encajes. Un problema de una etapa que todavía no se hace no
se cobra. Una etapa con algo pendiente vuelve sola a la IA una vez (`Et.REPITE`), con lo que falta y su respuesta anterior;
de dos versiones queda la que tiene menos pendientes. Cuando las formas o los encajes se repiten, la IA manda solo las piezas
que corrige y las demás quedan como estaban (`sobre` en `bin/receta.py`): no se dibujan de nuevo. Si lo que falta es de una etapa anterior, se vuelve a esa etapa una
vez por diseño (`Et.VUELVE`) y lo de después se hace de nuevo. Después decide la persona: «Prueba esta etapa de nuevo»,
«Sigue con lo que hay» (lo pendiente no detiene las que vienen, y sigue pendiente en el diseño) o «Míralo así» (el diseño
llega como propuesta, con las etapas que le faltan en lo que le falta: un boceto pasa las revisiones y no está listo). Si
ni la idea llega, es un pedido que no llegó, como siempre. La espera muestra las cuatro etapas: cuál va, quién hizo cada
una y cuánto demoró, y dónde se detuvo y por qué. Una etapa que llega tarde (la persona ya miró o pidió otra cosa) no se mete.

Lo elegido va solo a la etapa que lo usa (`ELEGIDO_DE` en `bin/receta.py`): la idea no lleva la fresa y el armado no lleva el
material. Las lecciones también (`LECCIONES_DE`). Lo de la persona va siempre entre `<<<` y `>>>`, en todas las etapas.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Una etapa nueva, o una lección que cambia de etapa, cambia en los dos lados**: `ETAPAS` y `LECCIONES_DE` en
  `bin/receta_etapas.py`, `Et.IDS` y `Et.LECCIONES_DE` en `ui/motor/etapas.js`, con su espejo en `LoMismoEnLosDosLados`.
  Lo que una etapa le pide a la IA y lo que la interfaz revisa al recibirla dicen los mismos números: lo que la IA falsa
  responde (`pruebas/ia_falsa.py`) pasa por las cuatro etapas en `PorEtapas`, y `pruebas/etapas.mjs` lee los giros del
  pedido y los compara con `A.puntoGlobal`.
- **Los encajes que pone Talla son todos o ninguno.** `ui/motor/encajes.js` no deja una pieza con encajes y otra sin: si
  algo no tiene una sola respuesta, no toca la receta y la etapa va a la IA. Un caso nuevo entra con su revisión en
  `pruebas/etapas.mjs` (cada caja recibe su espiga, nada se pisa, las copias reciben lo mismo).
