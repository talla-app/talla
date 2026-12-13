# Talla — La mirada

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: la IA mira el dibujo de lo que diseñó antes de seguir, y las formas que se conservan cuando la idea se corrige.

La IA diseña con números y nunca ve el resultado: una pata con los pies hacia arriba se nota en un dibujo y no en un JSON.
Desde el 11-dic-2026, en un diseño nuevo, con las formas listas y antes de los encajes, la IA de la persona mira lo que
dibujó (`recetaMirar`; `mirar` en `bin/receta.py`, `pedido_mirada` y `mirada_de` en `bin/receta_charla.py`). Lo que ve
vuelve a la etapa que lo corrige. De la mirada no sale ninguna receta.

**La hoja** (`ui/motor/vistas.js`, `TallaVistas`): el diseño armado en cuatro vistas, en una imagen de 1600 × 1200
(`Vi.HOJA`). La vista 1 es en perspectiva, con el id de cada pieza que se ve y cuántas copias tiene («lateral ×2»). La 2
es de frente, la 3 de lado desde la derecha y la 4 desde arriba. Junto a cada número van las medidas del diseño en esa
vista, en mm, y abajo a la izquierda, hacia dónde va cada eje. En las vistas 2 y 3 va una raya gris bajo el proyecto
cuando se apoya en el suelo o en una mesa (`TallaUso.LUGAR`). Cómo se dibuja:

- No usa el 3D ni una librería: así sale igual en un equipo sin WebGL y en las pruebas. Pinta los triángulos de la misma
  malla del visor (`G.extruir`) punto por punto, con una memoria de profundidad: lo que queda detrás no se ve, sin ordenar
  nada. El dibujo en líneas (`ui/motor/dibujo.js`) ordena los cuerpos de atrás hacia adelante, y con piezas que se meten
  unas en otras se equivoca.
- Va una línea donde cambia la pieza, donde la superficie se quiebra más de 28° (`Vi.QUIEBRE`) y donde hay un salto de
  profundidad.
- Un nombre va en la copia de la pieza que más se ve, a lo más en `Vi.MAX_ROTULOS` (16) piezas. Las rayas de dos
  nombres no se cruzan, y la raya de uno no pasa junto al punto de otro.
- No lleva palabras de ningún idioma: números, letras de eje e ids.
- Dibuja lo que es de la receta: las piezas y los extras. Ni la pared de una muestra ni lo de «Cómo se usa».
- `hoja.ocultas` dice las piezas que no se ven desde ningún lado.

La interfaz pinta la hoja en un lienzo y la pasa a JPEG con el tope de peso de una foto (`hojaDeVistas` en `ui/app/mirada.js`).

**El pedido** lleva la hoja primero y, después, las fotos de referencia que caben: 3 (`FOTOS_AL_MIRAR`), porque la pieza
«ia» acepta 4 imágenes. Lleva lo que pidió la persona entre `<<<` y `>>>`, lo que eligió (`ELEGIDO_AL_MIRAR`: el tipo con
su ficha, el estilo, el material y la unión; ni la fresa ni la máquina) y la receta. Le explica a la IA qué es cada vista
y que los encajes todavía no están: que dos piezas se toquen o se crucen donde van a encajar es normal. Le dice qué
mirar, en este orden: si se reconoce como lo que se pidió, si cada pieza está en su lugar y mira hacia donde tiene que
mirar, las proporciones, lo que falta o sobra, la forma de cada pieza y, con fotos, si se parece a la referencia. Y le
dice que si el diseño se ve bien, no cambie nada: a la persona no le gusta que se hagan cosas por nada.

**Lo que vuelve** pasa por una lista blanca (`mirada_de`): `veo` (lo que ve, hasta `LARGO_VEO`, 600 letras) y `cambios`
(hasta `MAX_VISTOS`, 5). Cada cambio dice qué corregir (`dice`), qué se ve mal y en qué vista (`porque`, obligatorio) y
qué toca: `piezas` (las que hay que dibujar de nuevo, que tienen que existir) o `todo` (hay que mover, girar, agregar o
quitar piezas). Una receta, una pieza dibujada, otro material u otra unión no pasan: esa respuesta vuelve una vez a la
IA. La interfaz revisa la forma de la respuesta otra vez (`miradaLeida`).

**La corrección** la hace la etapa que dibuja, una vez (`corregirLoVisto` en `ui/app/mirada.js`). Lo visto viaja en `vistazo`
de `recetaPedir`. `vistos_de` lo valida de nuevo: tiene que ser lo mismo que ya pasó por `mirada_de`. Va al pedido como
los datos de una revisión («AL MIRAR EL DIBUJO DE ESTE DISEÑO SE VIO ESTO»), solo en la idea y en las formas
(`ETAPAS_QUE_VEN`). Hay dos caminos:

1. **Todo es de la forma de unas piezas.** Se repiten las formas, con lo que la IA había dibujado a la vista, y la IA
   manda solo esas piezas. Las demás quedan como estaban.
2. **Algo es de la idea.** Se vuelve a la idea, con la idea de antes a la vista. Después vienen las formas, y Talla
   conserva las que ya estaban bien. Lo que se vio de la forma de una pieza va con ellas.

Las formas que se conservan (`Et.conservar` en `ui/motor/etapas.js`, desde el 12-dic-2026): al volver a la idea, una
pieza conserva la forma que ya tenía si en la idea corregida sigue siendo la misma: su id, su rectángulo, la frase de
su forma, su cantidad, su material y el giro de cada una de sus copias. Que se mueva no cambia su forma. Con otro
material u otro grueso en el diseño no se conserva ninguna; el tamaño de la plancha no cuenta. Después hay tres casos:

- **No falta dibujar nada** (la idea solo movió piezas, y no se vio nada en la forma de ninguna): la etapa de las
  formas la hace Talla, sin pedirle nada a la IA.
- **Falta algo.** Una pieza nueva, o que cambió en la idea, va como su rectángulo, con un aviso de la app («todavía es
  su rectángulo de…»). Una pieza en la que se vio algo va con su forma de antes, para corregirla sobre ella. El pedido
  lleva eso como la respuesta anterior de la IA (`rechazada`), y la IA manda solo las piezas que dibuja. Las demás
  vuelven iguales, byte por byte (`sobre` en `bin/receta.py`).
- **Lo conservado no pasa una revisión** (una pieza movida quedó sin su apoyo): la etapa va entera a la IA, como
  antes, y nadie dice que se conservó algo.

La espera y la propuesta dicen cuántas formas conservó Talla.

De las dos versiones queda la corregida, si no llega con más cosas pendientes que la de antes. Si llega peor o no llega,
queda el diseño de antes con las etapas que ya tenía hechas, y el diseño sigue. Una mirada nunca detiene un diseño.

Las reglas de la mirada:

- Va una sola por diseño. Lo corregido no se mira de nuevo.
- La persona puede seguir sin ella («Sigue sin que lo mire»). La respuesta que llega después no se usa.
- Si la IA no responde, o responde algo que no se lee, el diseño sigue como estaba.
- No hay mirada con una IA que no mira imágenes (Gemini), en la vista previa del navegador (no tiene IA), en un diseño
  de ejemplo, ni cuando las formas quedaron con algo pendiente y la persona eligió seguir con lo que hay.
- El dibujo que calcó la persona no sale en la hoja (`TallaAdornos.sinDibujo`), y el pedido le dice a la IA que no lo
  eche de menos.
- Va con el modelo y el esfuerzo de siempre de la persona. Con «low» se midió en tres diseños (abajo) y no se cambió.
- Nada se guarda. La hoja y las fotos se limpian como toda foto, quedan en una carpeta temporal mientras dura el pedido
  y se borran al terminar.

La persona lo lee en dos lados. En la espera: «Tu IA está mirando el dibujo de lo que diseñó», «Tu IA está corrigiendo
lo que vio en el dibujo» y, después, lo que pasó («Después miró el dibujo y corrigió 2 cosas»). En la propuesta, en un
bloque (`loQueVio`): lo que la IA dijo al mirar, lo que corrigió y por qué, y el dibujo que miró. Lo que escribió la IA
va con `esc()` y `data-sin-traducir`.

Lo medido el 11-dic-2026. Dibujar la hoja en Chromium demoró 41 a 138 ms, y pesó 64 a 98 KB como JPEG, en seis diseños
(un banco, dos lámparas, una silla, un estante y un taca taca). `pruebas/vistas.mjs` revisa por invariante (5.875
revisiones) un tablero de medidas conocidas, lo que queda detrás de otra pieza, lo que no se ve desde ningún lado, los
nombres, los ejemplos, los muebles a tamaño real y una muestra de cada tipo de objeto; la hoja más lenta demoró 419 a
450 ms (cuatro corridas, sin navegador).
Esas pruebas encontraron una falla de verdad: dos piezas con el mismo contorno y distinto grueso (la base y la cubierta
de una base de baile) se dibujaban con un solo grueso. `MirarElDibujo` (`pruebas/test_conversar.py`) revisa el pedido, las
imágenes que le llegan a la IA, la lista blanca y que nada quede en el disco. `pruebas/interfaz/mirada.mjs`
recorre cada camino en un navegador, en los dos idiomas y a 390 px. Se miraron tres hojas (un
banco, una lámpara de mesa y un taca taca) y las tres pantallas.

Lo medido con una IA de verdad, el 12-dic-2026: Claude Code 2.1.220 con Opus (`claude-opus-5`), el entorno limpio de la
app y tres diseños de prueba hechos a mano, como los deja la etapa de las formas. Pasaron por la interfaz de verdad, y lo
que la interfaz manda cumple las reglas de `app.json`. Cada mirada se pidió una vez con el esfuerzo de siempre (sin
`--effort`) y una vez con «low»; cada corrección, una vez, con el esfuerzo de su etapa:

| Diseño de prueba | Mirada, esfuerzo de siempre | Mirada, «low» | Qué vio | La corrección |
|---|---|---|---|---|
| Un banco bien hecho | 63 s; 3.700 tokens de salida | 21 s; 620 | Nada que cambiar, las dos veces | No hubo |
| El mismo banco con el arco de las patas arriba, contra el asiento | 34 s; 1.800 | 18 s; 570 | La pata al revés, en la vista 3, las dos veces: un cambio de la pieza «lateral» | Las formas, solo esa pieza: 7 s. El arco quedó abajo y las demás piezas, iguales byte por byte |
| Una lámpara de mesa con la pantalla abajo, rodeando el pie | 66 s; 4.000 | 22 s; 750 | La pantalla abajo, las dos veces (`todo`). Con el esfuerzo de siempre, además, que el pie tapa el hoyo del soquete | La idea: 17 s (subió las cuatro tablas a su lugar). Las formas de nuevo: 36 s (con la ranura en el pie) |

El pedido de la mirada pesa 8.800 a 9.700 tokens de entrada, con la hoja. Las seis miradas respondieron en la primera
vuelta, y ningún diseño corregido llegó con algo pendiente. El diseño demoró 63 s más cuando estaba bien, y 41 y 119 s
más cuando hubo que corregir. Lo que se vio al medir:

- Con «low» el veredicto fue el mismo en los tres, en un tercio del tiempo. En la lámpara no vio el pie que tapa el hoyo,
  y propuso otro cambio del diseño entero. La mirada sigue con el esfuerzo de siempre: tres diseños, una vez cada uno, no
  alcanzan para bajarlo.
- Al volver a la idea, las formas se hacían de nuevo sin las de antes a la vista. En la lámpara, el aro perdió sus
  esquinas redondeadas y los paneles cambiaron las suyas. De ahí salió conservar las formas, que se midió después.
- El primer banco de prueba, con un solo faldón al centro, no llegó a la mirada: con el arco arriba el faldón queda sin
  apoyo, y eso lo frena `Et.apoyosPerdidos`. Su frase nombra el faldón, no la pata.

Las formas conservadas, medidas el 13-dic-2026 con el mismo Claude y la misma lámpara de prueba: 2 pedidos, una vez
cada caso. La mirada es la guardada de la medición anterior, y en el primer caso también la idea corregida:

| Caso | Antes (las formas enteras de nuevo) | Con las formas conservadas |
|---|---|---|
| La mirada pide subir la pantalla y abrir una ranura en el pie. La idea corregida mueve las cuatro tablas y cambia la frase del pie | 36 s; las cinco piezas dibujadas de nuevo | 8 s. Talla conservó 4 y la IA mandó solo el pie, con su ranura. La base, el aro y los dos paneles, con la misma forma punto por punto |
| La mirada pide solo subir la pantalla | sin medir | La idea: 16 s, y movió solo las cuatro tablas. Las formas: 0 pedidos, las hizo Talla, y las cinco piezas quedaron con la misma forma |

Ninguno llegó con algo pendiente. El ensayo de esta medición encontró una falla de la regla: el diseño de prueba,
hecho a mano, decía una plancha de 1220 × 2440, y la idea corregida de Claude, una de 600 × 900. Comparando el
material entero no se conservaba ninguna pieza. Ahora se compara de qué es y su grueso (`pruebas/etapas.mjs`).

Lo que no está medido: un diseño hecho entero por una IA de verdad, con su mirada (los tres eran de prueba, con un
error puesto a propósito); cuántas veces la mirada pide un cambio que no hacía falta; un error más fino que una pieza
al revés o fuera de lugar; y la mirada con fotos de referencia. De las formas conservadas: un diseño hecho entero por
una IA de verdad; cuántas veces la idea corregida cambia la frase de una pieza sin que haga falta (esa pieza se dibuja
de nuevo); y el caso en que lo conservado no pasa una revisión, que solo lo recorre la prueba del navegador. Se midió
con hasta seis pedidos a la vez y con una carpeta de datos de prueba, sin lo aprendido. Codex de verdad tampoco está
medido. La app de escritorio no se ha abierto con esto. Las pruebas usan la IA falsa. Cada diseño nuevo suma un pedido
(la mirada), y uno o dos más cuando hay algo que corregir.

Lo que la mirada no hace: mirar un diseño ya hecho desde «Conversa con tu IA», mirar otra vez después de los encajes y
mirar una corrección entera. La hoja no muestra lo grabado.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **De una mirada no sale ninguna receta, y no detiene un diseño.** `mirada_de` deja pasar solo lo que la IA ve y una lista
  corta de correcciones, cada una con su porqué. La corrección la hace la etapa que dibuja, con sus revisiones de
  siempre. Si la mirada o su corrección no llegan, o la corrección llega peor, queda el diseño de antes y sigue. Va una
  sola mirada por diseño. La hoja no lleva el dibujo que calcó la persona ni palabras de ningún idioma. Los topes de la
  mirada están en dos lados (`bin/receta_charla.py` y `bin/receta.py`, y `app.json`), con su espejo en `MirarElDibujo`
  (`pruebas/test_conversar.py`); la interfaz los toma de Python (`VISTAZO` en `ui/app/limites.js`). Si cambia el pedido de la mirada, se mide con una IA de verdad.
- **Conservar una forma es código, y no deja el diseño peor.** Qué forma se conserva lo decide `Et.conservar`
  (`ui/motor/etapas.js`) con lo que dicen las dos ideas, no la IA. Una pieza conserva su forma solo si en la idea sigue
  siendo la misma; ante la duda, se dibuja de nuevo. Lo conservado pasa las revisiones de siempre, y si deja algo
  pendiente la etapa va entera a la IA. Una condición nueva entra con su caso en `pruebas/etapas.mjs`. El camino
  entero está en `pruebas/interfaz/mirada.mjs` y en `MirarElDibujo` (`pruebas/test_conversar.py`).
