# Talla — Las preguntas que se revisan

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: las revisiones de un diseño, una por una: si se arma, si aguanta, si se para, si queda algo en el aire, si se puede cortar y con qué fresa.

| Pregunta | Dónde | Qué deja pasar la anterior |
|---|---|---|
| ¿El formato está bien? | `bin/receta_formato.py` | — |
| ¿Se puede armar? | `ui/motor/armable.js` | Una caja que no recibe ninguna espiga; un recorrido que atraviesa el macizo y une dos huecos en una ranura abierta. |
| ¿Aguanta? | `ui/motor/resiste.js` | Un banco de 90 cm cuyo asiento de 15 mm se parte con alguien sentado. Encajar no es aguantar. |
| ¿Se para, y es una sola cosa? | `ui/motor/resiste.js` | Una lámpara parada en una tabla de canto, o con todo el peso hacia un lado; una pantalla dibujada en el aire, sin nada que la sostenga. |
| ¿Se puede cortar? | `ui/motor/fresas.js` | Una fresa de dos filos en acrílico (derrite y suelda el corte); una de 12 mm en una tuerca ER11; una caja cuadrada sin alivio, que sale con las esquinas redondeadas y no recibe la espiga. |
| ¿El adorno se puede hacer? | `ui/motor/adornos.js` | Una flor calada que toca un encaje o el borde; un calado con una isla adentro, que se cae al cortarlo; una punta más fina que la fresa, que sale convertida en un hoyo sin forma. |
| ¿Se puede pasar a código? | `ui/motor/corte.js` | Una pieza que no cabe en ningún paño; una operación que el motor no sabe traducir; una pieza que queda sin puentes que la sujeten. |
| ¿El archivo puede salir? | `bin/codigo_revisa.py` | Un error del que escribe el código: una orden que no está en la lista o que es de otro control, un rápido que toca el material, una bajada más honda que el material o que el filo. |
| ¿El DXF y el SVG pueden salir? | `bin/vectores_revisa.py` | Un error del que escribe los archivos: algo que Talla no escribe (un texto, un script, otra entidad), un DXF y un SVG que no traen lo mismo, una pieza que falta, dos piezas tan juntas que la fresa que rodea una se come la otra. |

Hay una más, solo cuando la persona parte de lo que tiene: **¿sale de lo que hay?** (`ui/motor/alcanza.js`). Las piezas se
acomodan de verdad en sus tablas, una por una y por su rectángulo envolvente (si aquí cabe, cabe); cada barra o tubo tiene
que existir con esa forma y esas medidas, y sus trozos salen de los largos que hay, contando lo que se come la sierra. Una
tabla más grande que la superficie de corte se troza en paños, y una pieza no puede quedar entre dos paños.

**¿Se puede armar?** distingue una caja de una abertura (`A.esCaja`). Una caja es un encaje: el hueco que la receta corta con
su propia cajera o ranura, o el que mide de ancho lo que el grueso del material (con `A.COMO_CAJA`, 1 mm, de diferencia). Tiene
que recibir la espiga de otra pieza o un extra. Lo demás es una abertura: el ojo de un aro, una ventana, una manilla. Es parte
de la forma y no espera a nadie. Que dos huecos se pisen se mide por su forma de verdad, no por el rectángulo que los envuelve.

**¿Aguanta?** busca el tablero que recibe peso, mide la luz libre entre apoyos y lo calcula como viga apoyada con la carga al
medio: flecha `P·L³/(48·E·I)` y tensión `M·c/I`. Los faldones y travesaños de canto que corren bajo el tablero NO cuentan como
apoyos: son parte de la viga, y por eso un faldón de 15 × 100 de canto aporta quince veces más que el tablero acostado. Los
valores de `E` y de rotura son de manual, con factor 4, y no están medidos: sirve para frenar una barbaridad, no para certificar.
También mira que lo que se para solo no se dé vuelta (`R.equilibrio`, desde el 11-dic-2026). Mide dos cosas de verdad:

- **El apoyo**: el polígono que envuelve los puntos de cada pieza que tocan el suelo, con `TOL` (1,5 mm) de juego. No es
  la caja de las piezas que lo tocan: una tabla parada de canto se apoya en su grueso, esté girada como esté.
- **El peso**: el centro de masa, con el área de cada pieza sin sus huecos ni calados, su grueso y lo que pesa su
  material (`R.DENSIDAD`, kg/m³, de manual). Los extras cuentan (una barra de acero pesa trece veces lo que el terciado).
  Lo que se compra hecho no se cuenta: ni la ampolleta ni un parlante.

Con eso hace dos cuentas con la misma vara (`R.VUELCO`: avisa en 3,5 y bloquea en 5). La forma: el alto contra lo más
angosto del apoyo, solo en lo que mide más de `R.BAJO` (150 mm). El peso: la altura del centro de masa contra lo que le
falta, visto desde arriba, para salir del apoyo. En una caja pareja parada derecha las dos dan lo mismo. Dice la más
grave. Si el peso cae fuera del apoyo («se cae solo») o el apoyo es una línea o un punto («no se para solo»), bloquea a
cualquier altura. Lo que cuelga de la pared o del techo (`R.CUELGAN`) no se revisa, y lo que se fija o se toma con la mano
(`R.SE_FIJAN`) recibe un aviso, no un bloqueo. La regla va al pedido con el mismo número y con lo que significa «lo que
toca el suelo» (`REGLA_VUELCO` en `bin/receta_formato.py`: el contrato, la etapa de la idea y la lección dicen lo mismo),
y la ficha de la lámpara de mesa, de la de pie y del trofeo dice que su base va acostada (`SE_PARA`).

Esto nació de una lámpara de mesa que llegó parada en una tabla de canto y pasó la revisión. La regla de antes medía la
caja de las piezas que tocan el suelo, y dejaba pasar tres casos, medidos con lámparas de prueba: la tabla de canto
girada 45° en la mesa, una lámpara de menos de 150 mm y una base chica con todo el peso en voladizo. Las cinco lámparas
de prueba quedan bloqueadas ahora (`pruebas/resiste.mjs`). Contra 574 muestras (cada tipo con cada estilo) y los
ejemplos, la regla nueva no cambió ningún ejemplo, sumó 27 avisos y un bloqueo: el estante infantil de muestra, que con
las esquinas de abajo redondeadas se apoya en 78 mm y tiene el peso arriba. Lo que no está medido: el diseño de David
no quedó guardado, así que no se sabe por cuál de los tres casos pasó; los pesos son de manual; y los umbrales (3,5 y
5) son una decisión de Talla, la misma de antes, no una norma.

Y mira que el proyecto sea una sola cosa: **nada queda en el aire** (`R.grupos`, desde el 11-dic-2026). Arma los grupos
de piezas y extras que se tocan: dos se tocan si un punto de una queda en el material de la otra o a `R.TOCA` (1,5 mm)
de él. Los puntos son cada vértice de la forma y de sus huecos y, en los cantos rectos, uno cada `R.PASO` mm (el grueso
de la pieza más delgada, entre 3 y 12); dos piezas vecinas que así no se tocan se miran otra vez con un punto cada
1,5 mm. Una pieza que entra en la caja de otra la toca, y una barra que pasa por dos placas las une. Un grupo que no
llega al suelo (lo más bajo del proyecto) no tiene quién lo sostenga, y hay dos casos. Lejos de todo lo que sí llega (a
más de `R.CERCA`, 25 mm): «queda en el aire: no la sostiene nada». Bloquea, salvo donde las piezas sueltas pueden ser
normales (`R.SUELTAS`: lo que cuelga, lo que se fija y un tablero de juego con sus fichas), que recibe un aviso. Cerca
sin tocar (hasta 25 mm): la puede sostener un herraje comprado (una puerta en sus bisagras, un cajón en sus correderas,
una pantalla en su portalámparas), y Talla no sabe qué herrajes lleva el proyecto. Avisa «la tiene que sostener un
herraje que no está en la receta» y no bloquea, en ningún tipo de objeto. Dos piezas en el aire que quedan cerca una de
la otra no se sostienen entre sí: cuenta solo quedar cerca de lo que llega al suelo. Dos grupos que llegan los dos al
suelo no son un problema: pueden ser un juego de dos. La lección es `en-el-aire`, de la etapa de la idea, y la regla va
al pedido con los mismos números (`REGLA_AIRE`, `TOCA` y `CERCA` en `bin/receta_formato.py`): lo que une dos piezas va
en la receta, como otra pieza o como un extra.

Nació de medir una lámpara con la pantalla 300 mm sobre su base, sin nada entre las dos: pasaba las tres revisiones.
Contra las 574 muestras y los ejemplos: ningún ejemplo ni diseño guardado cambia, en los muebles no hay ningún bloqueo,
y demora 34 ms en el peor caso. Las muestras de lámpara de mesa y de pie traen la pantalla lejos del tallo (25 de las
28 quedarían bloqueadas): son dibujos de la idea, y a las muestras no se les pasa esta revisión en la app. Las de
trofeo, de reloj y de los arcades reciben el aviso del herraje (la estrella, las agujas, la palanca y los botones). Los
25 mm son una decisión de Talla, criterio de taller: no salen de la hoja de datos de ningún herraje. Lo que no está
medido: ningún diseño de una IA de verdad ha pasado todavía por esta regla. Tampoco se mide cada grupo por separado en
el vuelco: dos mesas nido se miden juntas.

Lo que el motor dice de estas dos cosas se ve en la ficha, en «¿Aguanta?», también en lo que no lleva carga de uso (una
lámpara, un trofeo): antes esa ficha decía solo «no hay nada que calcular» (`aguanta()` en `ui/app/ficha.js`;
`pruebas/interfaz/ficha.mjs` lo revisa con la lámpara de ejemplo).

De los juegos llevan carga dos (`R.CARGAS`). La base de baile: 3000 N al medio de cada tablero que se pisa, por alguien que
salta. Es tres veces una persona sentada, y es una decisión de Talla, no una medición. El control arcade: 300 N, las manos
al jugar. El pedido le dice a la IA el número de la base de baile con un ejemplo que sale de la misma cuenta (`SALTO` en
`bin/receta_formato.py`: un panel de terciado de 18 mm y 280 mm de ancho aguanta 150 mm de luz), y `pruebas/resiste.mjs`
lo resuelve a mano. El arcade de sobremesa, el taca taca de mesa y el tablero no llevan carga: se apoyan en una mesa, y
las manos van sobre un panel inclinado, que este motor no calcula (solo calcula tableros acostados con apoyos debajo).
Con una carga, el motor los leería mal y daría rechazos falsos. La pantalla lo dice: «No recibe peso de uso».

**¿Se puede cortar?** `fresas.js` tiene las formas de fresa con lo que hace bien y mal cada una, lo que pide cada material (qué
formas sirven, cuántos filos aguanta, avance por diente, revoluciones y pasada) y el **perfil de la máquina** (`F.MAQUINA`): una
6090 genérica con tuerca ER11, hasta 6,35 mm de vástago, 2500 mm/min y 4 mm por vuelta. `elegir` da la mejor fresa con el porqué
en palabras; `revisar` bloquea lo que no se puede cortar. Cambiar el material cambia la fresa, y eso se ve al instante.

La fresa de un proyecto la da `F.paraProyecto(material, grueso, union)`. Con una unión que encaja (`F.ENCAJAN`), las entradas
miden lo que el grueso del material, y la fresa tiene que ser más angosta que ellas por `F.HOLGURA_ENCAJE` (0,5 mm): una
entrada del ancho exacto de la fresa no se puede cortar, y está medido. Por eso el acrílico de 5 mm a presión va con una
fresa de 4 y no con la de 6. El pedido a la IA lleva el diámetro y lo más angosto que esa fresa puede cortar.

Con una fresa o con varias (config `fresas`, «una» si no se elige): cuando el encaje pide una fresa más fina que la de siempre,
con «una» todo el proyecto va con la fina: un programa por paño y ningún cambio de fresa. Con «varias», las piezas que pasan
todas las revisiones con la fresa de siempre vuelven a ella y el resto queda con la fina: hay más programas, y entre uno y
otro se cambia la fresa y se pone de nuevo el cero de Z. El contorno de una pieza no mezcla dos fresas. La elección sale en
el pedido solo cuando hace falta, y siempre en Ajustes.
