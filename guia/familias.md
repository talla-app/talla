# Talla — Juegos, Repuestos y Tele y música

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: las tres familias que llegaron después: sus fichas, sus cargas, la regla de los repuestos y de qué documento salió cada medida.

La familia «Juegos» (desde el 9-dic-2026) tiene siete tipos: `bartop` (un arcade de sobremesa), `arcade` (de pie),
`control-arcade`, `base-de-baile`, `taca-taca` (de mesa), `taca-taca-grande` (de pie, sobre sus patas) y
`tablero-de-juego`. El arcade de pie y el taca taca grande son del 10-dic-2026. Además de su ficha, cada uno trae lo que la ficha no dice
(`DICE_TIPO` en `bin/receta_formato.py`, que `tipo_en_palabras` suma al pedido): qué partes tiene, qué se compra hecho,
que la parte eléctrica no es del diseño y que cada pieza cabe en la superficie de corte. La pantalla dice lo mismo antes
de elegir el tipo (`NOTA_TIPO` en `ui/app/palabras.js`). Las barras del taca taca van en `extras`; los botones, el ventilador y el
parlante, en `componentes`. La muestra de cada juego (`JUEGOS` en `ui/motor/muestras.js`) se dibuja con los catorce
estilos, y `pruebas/muestras.mjs` revisa lo que la hace reconocible: los dos costados y la ventana del arcade, las cuatro
barras del taca taca por el centro de sus agujeros, las cuatro flechas de la base de baile. Las medidas de las siete
fichas son criterio de taller: no salieron de un plano ni de una norma. El arcade de pie (1500 a 1750 mm de alto) y el
taca taca grande (1200 a 1450 mm de ancho) llevan piezas que no caben en una máquina de 600 × 900: la app las parte en
dos (ver «Piezas largas»). Su muestra ya las dibuja partidas: cada costado del arcade en dos partes con su cubrejunta
por dentro, y cada pared larga del taca taca en dos partes con su cubrejunta por fuera, con el agujero de la barra que
la cruza. `pruebas/muestras.mjs` revisa eso, y que la cancha sea un solo tablero.

La familia «Repuestos» (desde el 10-dic-2026) tiene un solo tipo, `repuesto`: una pieza plana, o varias capas planas una
sobre otra (un soporte, una escuadra, una tapa, un espaciador, una perilla, una manilla, una bandeja). Es la única familia
de un solo tipo (`SOLA` en `pruebas/muestras.mjs`): así su regla se lee con la familia a la vista, antes de elegir el tipo.
Su ficha: de 20 a 400 mm de ancho, en acrílico, PVC, policarbonato, terciado o MDF, de 3 a 18 mm. Su muestra es una placa
con cuatro agujeros de fijación y uno al centro, con un anillo encima: plano y en capas. Una pieza de forma libre en 3D
no sale de una tabla, y la pantalla y el pedido lo dicen.

La regla de los repuestos: Talla no diseña nada de lo que dependa la seguridad. La lista es `NO_REPUESTO` en
`bin/receta_formato.py` (frenos, dirección, suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas,
electricidad de red, sillas de niños, cascos), y la frase entera es `REGLA_REPUESTO`: de un auto, solo interior y soportes
de accesorios, y nada cerca del motor, porque el acrílico y el PVC se ablandan con el calor. Está en tres lados:

1. **La pantalla**, antes de elegir el tipo: `reglaRepuesto()` en `ui/app/repuesto-replica.js` la muestra en el paso del tipo cuando la
   familia a la vista es «Repuestos», con la misma frase (`REGLA_REPUESTO`: la interfaz la recibe de Python en `ui/app/limites.js`).
2. **El pedido a la IA**: `NO_DISENES` va en la ficha del tipo (`DICE_TIPO`, por `tipo_en_palabras`), en `contrato()` y en
   `pedido_idea` cuando el tipo lo elige la IA, en las preguntas antes de diseñar y en `pedido_charla` cuando el diseño es
   un repuesto. Si le piden una de esas piezas, la IA responde solo `{"no_se_disena": "por qué"}`. `_negado` en
   `bin/receta.py` acepta esa respuesta solo cuando el tipo es `repuesto` o lo elige la IA; con otro tipo elegido es una
   respuesta que no sirve, y vuelve a la IA. El script responde `{"ok": false, "negado": razón}`, sin receta y sin
   preguntar de nuevo. La interfaz guarda la razón (`E.negado`) y la muestra escapada, con la regla al lado.
3. **La revisión** de quien junta un proyecto en el catálogo (`CONTRIBUTING.md`, «Cómo revisamos»), y `SECURITY.md`.

Lo que la persona anota de un repuesto va en el último paso de la mesa (`camposRepuesto` en `ui/app/repuesto-replica.js`): para qué es y
cómo calza. `bin/receta.py` lo limpia (`_pide`: solo los datos de `PARA`, sin caracteres de marcado, cortado en su tope) y
lo pone en la receta desde la idea (`fijo` en `receta_etapas.boceto`). Va al pedido de la idea y de las formas, y el
ajuste también al de los encajes (`ELEGIDO_DE`); lo de la persona va entre `<<<` y `>>>`, con el aviso de que son datos.
En otro tipo de objeto esos datos no entran. La holgura no la aplica Talla: va al pedido como un número, y la IA dibuja
los agujeros y los ejes con ella. Los tres ajustes sugieren una holgura (`AJUSTES`: 0, 0,2 y 0,5 mm), que la persona
cambia. La ficha muestra qué pieza es, con qué es compatible y el ajuste. Un repuesto dice que no es una pieza original
y que se usa bajo la responsabilidad de quien lo corta (`NO_ORIGINAL` en `ui/app/palabras.js`): en su ficha, en la galería y antes
de publicarlo, donde además se avisa que lo anotado en «para qué es» se publica. Una marca se nombra solo como
compatibilidad: el pedido le dice a la IA que no ponga un logo ni un nombre de marca en la pieza.

Un repuesto no lleva carga de uso (`R.CARGAS`), y está entre lo que se fija (`R.SE_FIJAN`): si es alto y angosto, el
vuelco se dice y no bloquea. Sus pruebas: `Repuestos` en `pruebas/test_etapas.py` (el formato, el pedido, lo que anota la
persona, la IA que no diseña y lo que se publica), sus dos espejos en `LoMismoEnLosDosLados`, el bloque del repuesto en
`pruebas/muestras.mjs`, el caso del vuelco en `pruebas/resiste.mjs` y `pruebas/interfaz/repuesto.mjs` (los dos
idiomas, a 1280 y a 390 px).

Lo que no está medido de los repuestos: ninguna IA de verdad ha diseñado uno ni se ha negado a diseñar uno; las pruebas
usan la IA falsa. La regla en el pedido es una instrucción a la IA de la persona, no un control: Talla no puede saber
dónde se va a poner una pieza. Las holguras sugeridas son criterio de taller, sin medir. Nadie ha cortado un repuesto ni
lo ha probado contra la pieza original.

La familia «Tele y música» (desde el 12-dic-2026, lo pidió David ese día) tiene cuatro tipos: `mueble-tv`,
`mueble-vinilos` (el tocadiscos encima y los discos abajo), `rack-audio` y `pedestal-parlante`. Los tres primeros son
muebles (`SOBRE_COSTADOS` en `ui/motor/muestras.js`) y llevan las patas del estilo (`APOYO_ESTILO`). El pedestal es un
plano (`PLANOS`) y se para sobre una base acostada (`SE_PARA`). La ficha del mueble de TV y la del de vinilos miden
`cubierta`, la altura de la tabla de arriba, y no `alto`: lo que importa es dónde queda la tele o el tocadiscos. La ficha
del pedestal mide en `ancho` la base, no la placa. Cada tipo trae su `DICE_TIPO` y su `NOTA_TIPO`, con los mismos
números.

Lo que salió de un documento (leído el 12-dic-2026):

- **La carátula de un LP**: 314 mm, 12 3/8 pulgadas (`CARATULA`), de guías de tiendas de discos. Un LP con su carátula
  pesa de 230 a 300 g, de una guía de envíos.
- **El ancho de una tele**: sale de su diagonal y del formato 16:9, por geometría (`ancho_tele`: 1218, 1439 y 1660 mm
  para 55, 65 y 75 pulgadas). LG OLED65C4: 1441 × 880 × 230 mm con su pie, pie de 470 × 230 mm y 18,5 kg (ficha de
  LG). Samsung UE75DU8000: 32 kg con su pie (ficha de una tienda). De ahí «una tele de 65 a 75" pesa de 19 a 32 kg».
- **El tocadiscos**: Technics SL-1500C, 453 × 169 × 372 mm y 9,9 kg; Audio-Technica AT-LP60X, 359,5 × 97,5 × 373,3 mm
  y 2,6 kg. Por eso la cubierta del tocadiscos mide 500 × 400 mm o más.
- **Un equipo**: amplificador Yamaha A-S801, 435 × 152 × 387 mm y 12,1 kg. Por eso el rack deja 460 mm libres entre
  costados y 400 mm de fondo.
- **El aire de un receptor**: Yamaha pide 30 cm libres arriba, 20 cm atrás y 20 cm a cada lado (las instrucciones de
  seguridad del RX-Ax020).
- **El anclaje**: la CPSC de Estados Unidos («Anchor It!») pide fijar a la pared la tele y el mueble. El pedido y la
  nota lo dicen como «correa antivuelco», y Talla no diseña un soporte que cuelgue la tele de la pared ni un mueble
  flotante: ahí todo depende del anclaje, y eso no es del diseño.

Lo que es criterio de taller, sin un documento: 4 mm por disco (250 por metro) y de ahí 65 kg por metro; los 16 mm
para los dedos sobre la carátula, que dan el cubo de 330 mm (`CUBO`); los 200 mm entre un estante del rack y el
siguiente; el alto del pedestal (500 a 700 mm, el oído de alguien sentado) y su base de 250 mm o más; los 20 kg de un
parlante; y las cargas, que dejan margen sobre lo que pesan las cosas de las hojas de datos.

Las cargas (`R.CARGAS`, con su espejo `CARGA_MUSICA` en `bin/receta_formato.py`): 500 N al medio de la cubierta y de
cada estante del mueble de TV, 650 N por metro en cada estante de discos (`metro`), 300 N por equipo en el rack y 200 N
en la placa del pedestal. Con 650 N/m, un estante de 18 mm y 330 mm de fondo aguanta hasta 730 mm de luz en terciado y
hasta 490 mm en MDF (`DISCOS`: la misma cuenta del motor, redondeada a 10 mm hacia abajo; `pruebas/test_app.py` la
rehace con la flecha de `resiste.js`). `pruebas/resiste.mjs` lo resuelve a mano: 730 mm pasa y 740 no, en MDF 490 pasa
y 500 no; una cubierta de TV de 1600 mm sin división (1564 mm de luz, 8,6 MPa) se parte, y con una división al medio
(773 mm) pasa. Una cubierta más larga que la superficie de corte no se empalma (no está en `EMPALMAN`): va en dos
tableros que se juntan sobre un costado o una división, y el pedido lo dice. Ningún motor revisa que la junta quede
sobre un apoyo.

El pedestal es alto y lleva el peso arriba. El vuelco se mide por la forma: el parlante no cuenta en el peso, como todo
lo que se compra hecho. Medido con un pedestal de 650 mm: una base de 300 mm pasa, una de 200 mm recibe el aviso y una
de 150 mm queda bloqueada. La placa se lee con 170 mm de luz y aguanta los 200 N: no hay un rechazo falso.

La muestra de cada uno (`IDEAS` y `SOBRE_COSTADOS`) trae lo que lo hace reconocible: sin la tele, un mueble bajo y largo
es un banco. La tarjeta del tipo dibuja la tele LG de 65" sobre el mueble, el tocadiscos SL-1500C con sus discos de
314 mm y un equipo de 435 mm, con las medidas de sus hojas de datos. Con cada estilo, el mueble de TV lleva una trasera
con un hoyo redondo para los cables y dos divisiones; el de vinilos, cubos casi cuadrados; el rack, tres estantes y
abierto atrás; el pedestal, una base acostada más ancha que la placa. `pruebas/muestras.mjs` revisa eso en los catorce
estilos.

Lo que no está medido: ninguna IA de verdad ha diseñado uno de estos muebles, y nadie ha cortado uno. Cuánto pesa una
colección de discos de verdad por metro no se midió: el número sale de la cuenta de arriba. El vuelco del pedestal no
cuenta el parlante. «Cómo se usa» los pone en el suelo, pero todavía no dibuja la tele, el tocadiscos ni los equipos.
