# Talla — Cómo se usa

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el proyecto terminado y en su lugar, en el 3D y en la ficha: lo que se dibuja y no es de la receta.

Un proyecto dibujado solo con sus piezas es lo que sale de la máquina, no lo que se usa. Desde el 11-dic-2026 (lo pidió
David ese día: «si es una lámpara debería tener la ampolleta, los cables»), la ficha trae la sección «Cómo se usa» y el
3D el botón «En uso». `ui/motor/uso.js` (`TallaUso.de(receta)`) arma, desde la receta, lo que le falta al dibujo para
leerse como el objeto terminado:

- **El lugar** (`U.LUGAR`, por tipo de objeto): el suelo, una mesa (una cubierta bajo el proyecto), la pared o el techo.
  Lo que va en la pared o cuelga se dibuja levantado del suelo (`U.SUBE`), y la pared va del suelo hasta arriba del
  proyecto. De qué lado está la pared lo deduce `muroDe`: el lado donde el proyecto apoya más tabla de plano (un
  respaldo, la placa de un aplique). Si no apoya ninguna, es el fondo (+y), como en las muestras. De un letrero, un
  repuesto y una pieza a medida Talla no sabe dónde van: no llevan lugar ni sección.
- **Una persona** de 1,70 m (`U.PERSONA`), para ver el tamaño. Va sentada en los asientos (`U.PERSONA_EN`) y parada
  encima de una base de baile. Lo demás que vive en el suelo la lleva de pie al lado, si mide 500 mm o más en su lado
  mayor: junto a una maceta, la persona taparía el dibujo. Sentada: en el tablero acostado más alto que queda entre
  250 y 900 mm del suelo (`U.ASIENTO`), mirando hacia donde cabe y, si hay respaldo, con el respaldo a la espalda.
- **La luz** (`U.CON_LUZ`: las dos lámparas, la de techo y el aplique): la ampolleta con su soquete, su cable y su
  enchufe. Dónde va, abajo.
- **Lo demás, por tipo**: platos y vasos en una mesa de comedor o de terraza; un libro y una taza en una mesa de
  centro, una lateral o un velador; un computador en un escritorio; libros en una repisa o un estante; el colchón y la
  almohada de una cama; el cojín de un sofá; la planta de una maceta; las agujas de un reloj; el espejo; la pantalla y
  los botones de un arcade (los botones, en los recortes de `componentes`); los mangos y la pelota de un taca taca.
  Lo que solo se apoya en una mesa (una caja, un trofeo, un tablero de juego) lleva la mesa y nada más.

La regla de todo lo que se dibuja: **lo que se topa con una pieza no va** (`U.choca`: puntos del interior de cada cuerpo
de uso contra el material de las piezas y de los extras). La única excepción es el cable, que pasa por donde tenga que
pasar.

Dónde va la ampolleta (`dondeLaLuz`), en este orden:

1. **Sobre un hoyo para el cable.** Un hoyo redondo de 6 a 45 mm (`U.HOYO`) en una pieza que mira hacia donde apunta la
   ampolleta: el soquete va sobre él y el cable sale por detrás. Si hay varios, va el que deja la ampolleta más al
   abrigo de las piezas.
2. **Donde cabe.** Sin hoyo, Talla busca un lugar por el eje del proyecto, rodeado de piezas por tres lados, o por dos
   si además se apoya en una pieza (o cuelga de su cable, en la de techo). La dibuja ahí y avisa: «Este diseño no trae
   un hoyo para el cable…».
3. **En ningún lado.** Si no hay un lugar así, no la dibuja y lo dice: «Este diseño no dice dónde va la ampolleta…». Es
   un aviso de la ficha, no un rechazo: no bloquea nada.

La ampolleta mide lo de una hoja de datos, leída el 11-dic-2026: LEDVANCE, «LED Classic A 60 P 8.5W 827 Frosted E27»
(28-sep-2023): «Overall length 107.00 mm», «Diameter 60.00 mm». El perfil entre esas dos medidas es un dibujo. El
soquete (40 × 50 mm, con 25 mm de rosca adentro), el cable y el enchufe **no** salen de una hoja de datos: las páginas
de los fabricantes no se pudieron abrir. Son un dibujo de referencia, la ficha lo dice («si usas otra, mira que
quepa») y Talla no corta nada con esas medidas.

Qué es y qué no:

- Son cuerpos sueltos de clase «uso». `ui/motor/visor.js` los dibuja aparte de las piezas, con sus materiales
  («uso-…»): el lugar y la persona en rejilla tenue, las cosas en gris, y la ampolleta y la pantalla encendidas
  (`propia`). No hacen sombra, no se tocan, no llevan nombre y se apagan al abrir el proyecto en el aire.
- No son de la receta. `TallaUso.con` arma una copia para el 3D (`paraVisor` en `ui/app/visor.js`) y la receta no cambia.
  Nada de esto se guarda, ni va a un motor, ni a la lista de compra, ni al PDF, ni a la IA.
- La sección de la ficha (`comoSeUsa`) trae el botón, la lista de lo que Talla dibuja (`USO_LLEVA`), los avisos y «Lo
  que le falta para usarse» (`U.NECESITA`): lo que la CNC no corta. En las lámparas dice que la parte eléctrica no es
  de Talla, y en la de techo y el aplique, que la conexión a la red la hace un electricista.

Lo medido el 11-dic-2026. `pruebas/uso.mjs` revisa por invariante (12.240 revisiones) 26 muebles de prueba a tamaño
real (`pruebas/uso_casos.mjs`: las muestras son miniaturas y no sirven para sentar a una persona), las 574 muestras y
los cinco ejemplos. Ningún cuerpo de uso se topa con una pieza, cada cosa queda donde va (el soquete sobre el hoyo, los
pies pasando el canto del asiento, los platos sobre la cubierta) y la receta no cambia. Armar lo de uso demoró 25,
129 y 195 ms en el peor caso (tres corridas, sin navegador; la última con el Mac cargado). Se miraron en un Chromium
sin tarjeta de video tres ejemplos (la lámpara, el banco y la repisa), 16 de los muebles de prueba y la lámpara con el
tema claro. `pruebas/interfaz/uso.mjs` recorre la pantalla en los dos idiomas y a 390 px.

Lo que no está medido: **ningún diseño de una IA de verdad se ha mirado en uso**. No se sabe cuántas lámparas traen el
hoyo del cable, ni cuántas veces la ampolleta queda donde iría de verdad. La app de escritorio no se ha abierto con
esto. Las medidas de la persona, de los platos, de los libros y del colchón, y la altura a la que se dibuja lo colgado,
son criterio de Talla: no salen de una norma. La persona sentada supone un asiento plano.

Lo que no hace: el pedido a la IA no cambió, así que la IA no sabe que hay una ampolleta que tiene que caber ni que
conviene dejar un hoyo para el cable. El soquete no es un componente comprado con su recorte de hoja de datos. El PDF
del proyecto no lleva el dibujo en uso. Y no hay puertas, cajones ni cojines de respaldo.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Lo que se dibuja en uso no es de la receta.** Lo arma `ui/motor/uso.js` al dibujar: no se guarda, y no va a un
  motor, a la lista de compra ni a la IA. Lo que se topa con una pieza no se dibuja (`U.choca`), y lo que no se sabe no
  se inventa: se dice en la ficha. Una medida de algo comprado que se dibuja sale de su hoja de datos, o la guía dice
  que es un dibujo. Un tipo de objeto nuevo decide dónde vive (`U.LUGAR`, o `SIN_LUGAR` en `pruebas/uso.mjs`). Un grupo
  nuevo de cosas entra con su nombre en `USO_LLEVA` (`ui/app/palabras.js`), su material en `ui/motor/visor.js` y su caso a
  tamaño real en `pruebas/uso_casos.mjs`.
