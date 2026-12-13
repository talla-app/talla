# Talla — Piezas largas

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: las piezas del arcade de pie y del taca taca grande que no caben en la máquina: Talla las parte en dos y les pone una cubrejunta.

Un arcade de pie y un taca taca grande llevan piezas más largas que la superficie de corte. Desde el 10-dic-2026 (David
aprobó el empalme con cubrejunta ese día), en esos dos tipos (`Em.TIPOS` en `ui/motor/empalmes.js`, `EMPALMAN` en
`bin/receta_formato.py`) la IA dibuja cada pieza larga entera y la app la parte en dos. La junta es a tope: los dos
cantos rectos se tocan, y una **cubrejunta** (una tabla del mismo material, pegada y atornillada sobre una cara) los
une. No hay espigas ni tarugos en la junta, y cada pieza se parte una sola vez.

Qué pieza es larga (`Em.esLarga`): la que no cabe entera con la franja libre y sí cabe partida en dos. Con una
superficie de 600 × 900 y la franja de siempre, una pieza cabe hasta 580 × 880 mm, y una larga mide hasta 580 × 1760.
El pedido de la idea le dice ese tope a la IA (`larga` en `bin/receta.py`), y la ficha del tipo le pide dibujarla entera
y dejar libre la franja de la junta (`_LARGA`). El pedido de las formas y el de los encajes dicen la franja de cada
pieza, con los números del motor (`largas_en_palabras`, `franja_larga`, con su espejo `Em.franja`): en un costado de
520 × 1700, 220 mm seguidos entre y = 710 e y = 990.

Dónde parte (`buscar`): prueba la junta cada `Em.PASO` (5 mm), de la mitad hacia afuera, solo donde las dos partes
caben. La junta cruza dos tramos rectos del contorno, a `Em.LEJOS` (10 mm) o más de un hueco, de una cajera y de un
taladro. La cubrejunta tapa `Em.TAPA` (100 mm) a cada lado, queda a `Em.ORILLA` (10 mm) del canto y cubre al menos
`Em.CUBRE` (0,4) del largo de la junta y `Em.ANCHO_MIN` (60 mm). En su franja no puede haber adornos ni componentes.
La cara se mide en 3D, copia por copia: en el arcade va por dentro y, si ahí hay otra pieza, por fuera; en el taca taca
va solo por fuera, porque adentro está la cancha (`Em.CARAS`). Un agujero de la franja por donde pasa algo (una barra)
se copia a la cubrejunta; una caja que su espiga llena queda tapada. El material va de 12 a 30 mm (`Em.GRUESO`).
Todas o ninguna: si a una pieza larga le falta lugar, la app no parte ninguna y dice el porqué de esa.

Lo que queda escrito (`aplicar`): la pieza pasa a ser `<id>-parte-1`, `<id>-parte-2` y `<id>-cubrejunta`, cada copia en
el mismo lugar; los huecos, las cajeras, los taladros, los adornos y los componentes quedan en su parte; y la receta
lleva el campo `empalmes`. `Em.pasos` pone al principio del armado dos pasos por empalme, en español y en inglés: juntar
las dos partes sobre una mesa plana, y encolar y atornillar la cubrejunta. `Em.tornillos` da la cuenta: tornillos de
4 mm, el largo más grande que no pasa de dos gruesos menos 3 mm (25 mm en material de 15), en dos filas a cada lado y
uno cada 80 mm (28 en una cubrejunta de 500 mm). `ui/motor/lista.js` suma esos tornillos y la cola a la lista de compra.
Talla no marca ni taladra los agujeros de esos tornillos.

Cuándo (`arreglarLlegada` en `ui/app/diseno.js`): en un diseño por etapas, después de los encajes, los ponga Talla o la IA; y
cuando llega una corrección entera o un cambio de la conversación. En la idea y en las formas las piezas van enteras.
Mientras una pieza larga va entera, que no quepa no se le cobra al diseño (`revisarDisenio`): de ella habla solo
`Em.revisar`, y lo que depende del lugar (¿sale de lo que hay?, ¿pasa a código?) se mira con las piezas partidas de
prueba. Si no hay dónde partir, el problema es de las formas (lección `no-se-parte`): el diseño vuelve a esa etapa una
vez, con las medidas de la franja que falta, y no se le piden otros encajes a la IA. Un empalme que deja de calzar (las
partes movidas, la cubrejunta fuera de su lugar) es la lección `empalme`, de los encajes, y bloquea el código.
`Em.conservar` repone el campo `empalmes` cuando una corrección lo deja caer y las tres piezas siguen ahí.

La cancha del taca taca grande no se parte: va como un extra de forma `tablero`, un tablero comprado cortado a medida.
Una junta en la cancha desvía la pelota. El pedido se lo dice a la IA, con el giro que lo deja acostado
(`"rot": [-90, 0, 0]`).

La persona lo lee en cinco lados: la nota del tipo antes de elegirlo (`NOTA_TIPO`), la espera («Talla partió en dos…»),
la propuesta (lo que Talla hizo sola), la ficha y el PDF del proyecto (`avisoEmpalme`: cuántas piezas van partidas y que
el empalme está sin probar) y los pasos del armado.

Lo medido el 10-dic-2026, sin navegador: partir las piezas largas de un arcade y de un taca taca de prueba demora 12 a
104 ms (seis veces cada uno). Con el Mac más cargado se midió 0,3 s.
`pruebas/empalmes.mjs` revisa por invariante (425 revisiones): cada parte cabe, las áreas suman la de la pieza entera,
cada copia queda en su lugar punto por punto, la cubrejunta se apoya en las dos partes sin ocupar el lugar de otra
pieza, y lo partido pasa `armable.js`, `fresas.js` y `corte.js`. `PiezasLargas` (`pruebas/test_etapas.py`) revisa el formato
y el pedido, y `pruebas/interfaz/arcade.mjs`, el camino entero en un navegador, en los dos idiomas.

Lo que no está medido: **nadie ha cortado ni cargado un empalme de estos**, y por eso va marcado «sin probar». Cuánto
aguanta la junta no lo calcula nadie: `resiste.js` no conoce las juntas, y estos dos tipos no llevan carga de uso. Los
100 mm de tapa, la cuenta de los tornillos y su largo son criterio de taller, no una norma ni un ensayo. Ninguna IA de
verdad ha diseñado un arcade de pie ni un taca taca grande con Talla: no se sabe cuántas veces deja libre la franja.
Lo que el motor no sabe: partir una pieza en más de dos, y avisar en la idea que una repisa o un panel van a dejar sin
lugar a la junta (lo sabe después de los encajes, y entonces vuelve a las formas, que no pueden mover esa pieza).
