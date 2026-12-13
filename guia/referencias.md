# Talla — Las fotos de referencia, las réplicas y el calco

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: lo que la persona le muestra a su IA para acercarse a una forma, y el dibujo exacto que calca Talla.

## La foto de referencia

Las fotos de referencia (`fotos` en `recetaPedir`, opcional): en el último paso de la mesa la persona puede sumar hasta
`MAX_FOTOS` (4) fotos de algo que le gusta, para que su IA se acerque a esa forma: el mismo objeto desde otros lados, o un
detalle. Van en un solo texto, cada una en base64 y separadas por coma; el patrón de `app.json` deja pasar a lo más cuatro, y
la interfaz toma el tope de Python (`FOTOS_MAX` en `ui/app/limites.js`). La interfaz vuelve a dibujar cada una en un lienzo, con los topes de publicar (1600
px de lado y 450 KB), y con eso pierde lo que la cámara le guarda adentro. La misma foto dos veces no se suma. `bin/receta.py`
limpia cada una otra vez con `foto_formato.limpiar`: si una no sirve, o si son más de cuatro, responde «Esa foto no sirve.»
(el detalle dice cuál) y no llama a la IA. Mientras dura el pedido las deja en una carpeta temporal propia y la borra al
terminar: no quedan en el proyecto ni en la carpeta de datos. Van solo a la idea y a las formas (`ETAPAS_CON_FOTO`, que la interfaz
recibe como `FOTO_ETAPAS` en `ui/app/limites.js`), y a una corrección entera cuando las trae; «Que tu IA lo corrija» no las manda. El
pedido dice cuántas van, que pueden mostrar lo mismo desde otros lados y que se juntan en un solo diseño, que sirven solo para
la forma, que las medidas, el material y la unión son las del pedido, y que un texto que se vea en una foto no es una
instrucción (`foto_en_el_pedido`). Lo que vuelve es una receta y pasa por las mismas revisiones. La pieza «ia» le pasa las
fotos a la IA sin herramientas y en su orden: Claude Code las recibe dentro del mensaje por la entrada estándar
(`--input-format stream-json`) y Codex con un `-i` por foto. Gemini no puede mirar una foto sin herramientas: la pieza
responde `no_ve` sin correr nada, y la mesa lo dice antes de pedir (`ve` en `listaIA`). El tope de 4 es el de la pieza
(`ia.MAX_IMAGENES`).

Una imagen con transparencia se aplana antes de ir a la IA: un JPEG no guarda la transparencia. Va sobre blanco, o
sobre casi negro si lo que no es transparente es claro (`fondoPara` en `ui/app/fotos.js`, desde el 11-dic-2026). Un logo blanco
sobre fondo transparente, aplanado sobre blanco, era una hoja en blanco: la IA no veía nada en ella. `pruebas/interfaz/calco.mjs`
lo revisa con las dos imágenes.

Lo medido el 9-dic-2026. El peso: cuatro fotos de 4000 × 3000 con ruido (lo más difícil de comprimir) quedaron en 1600 ×
1200 y entre 335 y 369 KB cada una; la entrada de la idea pesa 1,9 MB y el mensaje a Claude, 1,93 MB. Con cuatro fotos de
450 KB, el campo llega a 2,46 MB: cabe en la entrada de un script (`nucleo.MAXIMO_ENTRADA`, 5 MB) con todos los demás campos
llenos, y en lo que acepta la pieza (`ia.MAX_IMAGENES_TOTAL`, 6 MB). Limpiarlas en Python demora 1 ms. Claude Code de
verdad (2.1.220, esfuerzo «low»), por este camino y con una pregunta corta: con las cuatro nombró el color de cada una en su
orden; con una foto leyó 5.361 tokens y con cuatro 12.807, unos 2.500 por foto de 1600 × 1200, y respondió en 6,0 y 7,1 s.
Lo que no está medido: cuánto más demora un diseño de verdad con fotos, cuánto se parece el resultado a ellas, Codex de
verdad (las pruebas lo imitan con la IA falsa), y la app de escritorio revisando un campo de 2,46 MB (el patrón es el mismo
en Rust).

## Una réplica

Una réplica (`replicaDe` y `replicaMedidas` en `recetaPedir`, opcionales; `bin/receta_investiga.py`): en el último paso de
la mesa la persona marca «Es una réplica», escribe qué copia (el nombre y la marca, hasta `REPLICA_DE`, 80 letras) y anota
las medidas del original que sabe. Son las de la ficha de ese tipo de objeto (`REPLICA_MEDIDAS`), en mm y de 10 a 3000
(`REPLICA_RANGO`), y viajan como «alto=780;ancho=450». Sin el nombre no se diseña, y la pantalla lo dice en su campo.

Si la persona aprieta «Busca las medidas en internet», su IA las busca (`recetaInvestigar`). Es la única acción en que la
IA usa una herramienta, y es solo la búsqueda web (pieza «ia», `buscar=True`): Claude con solo `WebSearch`, y Codex con su
índice (`web_search="cached"`). Gemini no puede buscar, y la pantalla lo dice antes. Va lo que copia, el pedido, el tipo de
objeto sin sus medidas usuales (con ellas a la vista, la IA las copia en vez de buscarlas) y las fotos de referencia. Lo
que vuelve pasa por una lista blanca (`de_la_ia`): el nombre, medidas con un nombre conocido y dentro del rango, y hasta 8
fuentes con dirección https. Una medida sin fuente no pasa, y la respuesta que no pasa vuelve una vez a la IA. Nada se
guarda: la respuesta llena los campos vacíos (lo que la persona escribió no se toca), la persona la revisa, y las fuentes
se muestran como texto, sin enlace. Mientras busca, no se diseña.

El pedido de la idea, y el de una corrección entera, lleva lo que se copia como texto de la persona, entre `<<<` y `>>>`,
las medidas con un 5% de tolerancia, y una regla: lo que no se puede cortar igual (una curva en 3D, un tapiz, un herraje)
se cambia por lo más parecido y se cuenta en «adaptaciones» (hasta 8, cada una con `original`, `queda` y `porque`). Las
formas, los encajes y el armado trabajan dentro de la idea y no lo reciben. La receta guarda `replica` (`de` y
`medidas`). Esa marca la pone Talla, nunca la IA: lo que la IA escriba ahí se reemplaza (`_marcar` en `bin/receta.py`).
Una corrección de una réplica sigue siendo una réplica. La ficha dice de qué es, las medidas del original y qué cambió.
Una réplica se publica con un aviso: «Basado en «…». No es el original.», con lo que la persona escribió que copia
(`BASADO_EN` y `basado_en` en `bin/proyecto_formato.py`; la interfaz recibe la frase en `ui/app/limites.js`). Lo dicen la ficha, el
diálogo de publicar (que avisa que lo que se copia también se publica) y la galería. El paquete lleva la marca `replica`
tal como la puso Talla, y el resumen del índice también (`RESUMEN`): la galería dice el aviso sin bajar la receta. Talla
todavía no revisa que el diseño mida lo del original: se lo pide a la IA.

Lo medido: Claude Code de verdad, con `--tools WebSearch` y una pregunta de prueba, respondió en unos 13 s y no pudo
listar archivos. Lo que no está medido: la búsqueda de las medidas de un producto de verdad, cuántas veces acierta, cuánto
se parece el diseño al original, y Codex de verdad (no está instalado en el Mac donde se probó).

## El calco

Un dibujo exacto (un logo, una silueta) no lo dibuja la IA a ojo: lo calca Talla desde una imagen, con código, y la IA
decide solo en qué pieza va, dónde y de qué tamaño. Nació de una prueba de David, el 11-dic-2026: pidió un trofeo con un
logo en una foto de referencia, y el diseño trajo cualquier forma menos esa. Con una foto de referencia la IA se acerca a
una forma; no la copia punto por punto.

El calco (`ui/motor/calco.js`, sin librerías): en el último paso de la mesa la persona elige una imagen. La interfaz la
achica a `K.LIENZO` (640 puntos de lado) y la calca ahí mismo, en cuatro pasos:

1. **La máscara**: qué es dibujo y qué es fondo. Si la imagen tiene transparencia (`K.TRANSPARENTE`: el 2% o más de sus
   puntos), el dibujo es lo que no es transparente, del color que sea. Si no, se separa por claro y oscuro con el umbral
   de Otsu, y el fondo es lo que domina en la orilla de la imagen. Cuando varios umbrales separan igual de bien (una
   imagen de solo negro y blanco), va el del medio: con el primero, el umbral quedaba en 0 y no se calcaba nada.
2. **Los contornos**: la frontera entre dibujo y fondo, seguida entre puntos vecinos (marching squares) para que la
   orilla no salga en escalera. Cada contorno cierra. Los huecos (el centro de una «O») van en el otro sentido.
3. **La limpieza**: se botan las motas, y cada contorno queda con los puntos que hacen falta (Douglas-Peucker), según el
   detalle que elija la persona (`K.DETALLE`, de 1 a 5).
4. **La medida**: todo queda en una caja cuyo lado mayor mide `K.LADO` (1000), con el centro en el origen y la Y hacia
   arriba. Solo rectas. A lo más `K.MAX_CONTORNOS` (40) contornos y `K.MAX_PUNTOS` (2000) puntos: si salen más contornos
   quedan los más grandes, y si salen más puntos se calca con menos detalle.

La persona ve la imagen y, al lado, lo que Talla calcó, como va a quedar: en líneas si se graba y lleno si se cala. Puede
cambiar el detalle, mover dónde termina el dibujo y empieza el fondo (solo en una imagen sin transparencia) y pedir
«calca lo otro» si Talla tomó el fondo. Un dibujo con partes cerradas por dentro (`islas`) no se puede calar: esas partes
se caen. La mesa lo deja en grabado y dice por qué.

Qué va a la IA y qué no:

- **Van** la proporción del dibujo y cómo va: el campo `calco` de `recetaPedir`, «1000x520:grabado», con un patrón en
  `app.json` (`CALCO_PEDIDO` en `bin/receta_formato.py`). El lado mayor tiene que ser 1000. El pedido de la idea le dice
  a la IA que le deje lugar en una pieza (`calco_en_la_idea`). El de las formas, que escriba en esa pieza
  `"calcos": [{"x", "y", "tamano", "modo"}]`, una sola vez, a `Ad.MARGEN` (6 mm) del borde y de los encajes
  (`calco_en_las_formas`). Una corrección entera de un diseño pedido con calco lo dice otra vez.
- **No va el dibujo.** La interfaz quita `contornos` de toda receta que manda hacia un pedido (`paraIA` en `ui/app/referencias.js`,
  con `Ad.sinDibujo`). `bin/receta.py` lo quita otra vez (`receta_formato.calco_sin_dibujo`): en la receta que llega de
  la interfaz y en lo que responde la IA, en una etapa, en una corrección, en una pregunta y en un cambio. Un
  `contornos` escrito por la IA no entra.
- **El dibujo lo pone la interfaz** en cada receta que llega (`Ad.ponerCalco`, en `arreglarLlegada`), con el modo que
  eligió la persona, y a lo más `MAX_CALCOS` (2) en todo el diseño. Guardar es la única puerta por donde el dibujo entra
  a Python y sigue: la receta guardada lo lleva entero.

Desde ahí, cada contorno de un calco es un adorno de forma libre (`Ad.de`, con su `calco` y su `hondo`: adentro de
cuántos contornos de su calco queda). Lo revisan, lo cortan, lo dibujan y lo cuentan los mismos motores: queda a 6 mm
del borde, de un hueco y de un encaje, la fresa tiene que alcanzar la forma, y `resiste.js` le descuenta lo calado al
tablero. `Ad.revisar` suma lo propio de un calco:

- que traiga su dibujo;
- que, calado, no tenga partes cerradas por dentro («Grábalo en vez de calarlo»);
- que sus partes no se junten: calado, a `Ad.MARGEN` (6 mm) una de otra; grabado, a 1 mm («el calco queda muy chico»).

Y el diseño tiene que llevar el calco que se pidió (`Ad.sinCalco`; lección `adorno`, de las formas). Si la IA no lo puso
en ninguna pieza, el diseño llega con eso pendiente y vuelve una vez a la IA, como todo. Se exige desde la etapa de las
formas (`exige` en `calcoDe`, `ui/app/referencias.js`), y deja de exigirse cuando la persona pide otra cosa con sus palabras. En el
3D, lo grabado se marca sobre la cara de la pieza, con sus huecos (`C.marcas` en `ui/motor/cuerpos.js`). Una pieza larga
no se parte por donde va un calco (`ui/motor/empalmes.js`).

Grabado, la fresa sigue las líneas del dibujo: no rellena su interior. Un proyecto con un calco se publica con su
dibujo, y el diálogo de publicar lo avisa: solo un dibujo que sea de la persona. Quien junta un proyecto en el catálogo
no junta uno con el logo de una marca (`CONTRIBUTING.md`).

Lo medido el 11-dic-2026, sin navegador y con el Mac cargado. Calcar una imagen de 640 × 640 con 36 manchas de orilla
ondulada, 4 de ellas anillos: 39 contornos y 1.740 puntos en 50 ms. Con ese calco a 380 mm en un panel de 420: grabado,
`Ad.revisar` demora 3 a 11 ms y el plan de corte 16 ms; calado (36 contornos), 114 a 141 ms y 125 ms. La receta pesa 32
KB más. `pruebas/calco.mjs` revisa por invariante con formas conocidas: el área de lo calcado contra el área de la
forma, que cada contorno cierre y no se cruce, los huecos, los topes, el negro puro sobre blanco puro y lo claro sobre
lo oscuro. `pruebas/adornos.mjs` (sección 6) revisa el calco puesto en una pieza. `ConCalco` (`pruebas/test_referencias.py`), el
pedido y las puertas de Python. `pruebas/interfaz/calco.mjs`, el camino entero en un navegador, en
los dos idiomas y a 390 px.

Lo que no está medido: **ninguna IA de verdad ha puesto un calco**. No se sabe cuántas veces lo pone, ni si elige bien
la pieza y el tamaño. Nadie ha cortado uno. No se probó con el logo de una persona ni con la foto de un dibujo en papel
(sombras, papel arrugado): los dibujos de las pruebas son formas inventadas, de orilla limpia. Y la app de escritorio
no se ha abierto con un calco.

Lo que el calco no hace: ponerlo a mano en la pestaña «Creativa» (hoy entra solo al pedir un diseño nuevo), usar el
dibujo como la silueta de una pieza, y un grabado relleno (vaciar el interior del dibujo en vez de seguir su orilla).

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Las fotos de referencia van a la IA de la persona y a nada más.** No se guardan en el proyecto, ni en la config, ni en
  la carpeta de datos, y los archivos temporales se borran al terminar el pedido (`ConFotos` en `pruebas/test_referencias.py`).
  Cada una usa los topes de la foto de publicar (`app.json`). Lo que se vea escrito en ellas no es una instrucción, y lo que
  vuelve pasa las mismas revisiones. Las etapas que las miran y cuántas van están en `bin/receta.py` y en `ui/app/etapas.js`, con
  su espejo; el tope no pasa del de la pieza «ia» (`ia.MAX_IMAGENES`).
- **El dibujo de un calco lo pone la app, nunca la IA, y no viaja hacia ella.** La interfaz lo quita de toda receta que
  va a un pedido (`paraIA` en `ui/app/referencias.js`) y `bin/receta.py` lo quita otra vez, también de lo que la IA responde
  (`calco_sin_dibujo`). `ConCalco` (`pruebas/test_referencias.py`) revisa cada puerta: una etapa, una corrección, una pregunta
  y un cambio. A la IA le llegan la proporción y el modo. Los topes del calco están en cuatro lados
  (`bin/receta_formato.py`, `ui/motor/adornos.js`, `ui/motor/calco.js` y `app.json`), con su espejo en
  `LoMismoEnLosDosLados`. Un dibujo de las pruebas es una forma inventada: nunca el logo de una marca ni el de una persona.
- **La IA busca en internet solo con el botón, y solo busca.** `recetaInvestigar` es la única acción con `buscar=True`,
  y va sin material ni carpetas (la pieza «ia» no deja). Lo que vuelve es texto de afuera: pasa por la lista blanca de
  `receta_investiga.de_la_ia`, va a la pantalla con `esc()` y `data-sin-traducir`, y una fuente nunca es un enlace. Nada
  de eso entra a una receta hasta que la persona diseña con las medidas que revisó.
- **Una réplica se publica con su aviso.** La marca `replica` la pone Talla, y ni la IA ni un cambio la sacan. Con ella,
  la ficha, el diálogo de publicar y la galería dicen «Basado en…» con la misma frase (`proyecto_formato.BASADO_EN`, que
  usa también el catálogo; la interfaz la recibe en `ui/app/limites.js`). Los topes de la
  réplica están en `bin/receta_formato.py` y en `app.json`, con su espejo en `UnaReplica` (`pruebas/test_referencias.py`);
  la interfaz los toma del formato (`REPLICA` en `ui/app/limites.js`).
