# Talla — Del diseño al corte

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el acomodo en los paños, los recorridos, los puentes, el código G y su revisor, la simulación, la superficie de corte, los controles y los DXF y SVG.

## Del diseño al código

Del diseño al corte (pestaña «Corte»): `corte.js` toma una receta ya revisada y arma tres cosas. El acomodo: cada pieza en su
paño, con la superficie de corte como tope (lo hace `alcanza.js`). Los recorridos: por dónde pasa el centro de la fresa, con el
contorno corrido medio diámetro hacia afuera, los huecos hacia adentro, las pasadas de profundidad, la entrada en rampa, los
alivios y los puentes. Los movimientos: una lista plana que `codigo.js` escribe como código G para el control de la máquina
(Mach3 de fábrica; ver «Los controles»), en milímetros, con posiciones absolutas y solo rectas (`G0` y `G1`). Sale un archivo por paño y por fresa: no hay cambio de herramienta. X0 Y0 es
la esquina de adelante a la izquierda del paño y Z0 es la cara de arriba del material. El contorno de una pieza es su
operación de contorno con lado «fuera». Un hueco con su cajera se corta con ella; uno sin operación propia (una abertura), con
la fresa del contorno, o con la de un contorno «dentro» si la receta trae uno. Un contorno «encima» no se pasa a código.

Los puentes tienen que sujetar de verdad. Un puente sirve solo si al otro lado queda material firme. Por eso `sujetar` mira
todos los cortes del paño juntos y pone cada puente donde quedan al menos `C.NERVIO` (4 mm) sin cortar del lado de afuera. Las
piezas se separan dos diámetros de fresa más ese nervio (16 mm con una fresa de 6) cuando eso no pide más material; si pide
más, se usa el acomodo apretado (`A.SEPARA`, 10 mm). Una pieza sin dónde dejarle 2 puentes bloquea el plan. El tapón de un
hueco grande que no se puede sujetar se vacía entero, para que no salte.

Guardar el código: la interfaz manda los textos a `codigoGuardar`. `codigo.py` no guarda nada sin la superficie de corte medida
en Ajustes. Revisa cada programa con `codigo_revisa.py` y, si todos pasan, los deja en `~/Talla/<proyecto>/` con un `LEEME.txt`:
el orden, la fresa de cada uno, dónde va el cero y qué hacer antes de la partida. Lo de una exportación anterior pasa a la
papelera. El revisor no puede ver desde el texto que el recorrido sea el de la pieza ni que los puentes sujeten: eso lo revisa
`pruebas/corte.mjs`, por invariantes sobre los movimientos de verdad. Nada de esto reemplaza correr el programa en el aire la
primera vez, y el LEEME lo dice. Los números de corte salen de tablas: nadie los ha probado en una máquina.

El control de la máquina (config `control`: `mach3` de fábrica, `grbl`, `mach4` o `linuxcnc`) se elige en Ajustes, en «Tu
máquina». Los recorridos de `corte.js` no cambian: son las mismas líneas `G0` y `G1` en los cuatro. `codigo.js`
(`K.CONTROLES`) cambia cuatro cosas: con qué termina el nombre del archivo, la preparación, la espera del husillo y el fin.
La cabecera lleva un segundo renglón que dice para qué control es el archivo, `(CONTROL MACH3)`, y por eso su versión es la 2.
`codigo_revisa.py` repite la lista (`CONTROLES`) y revisa con la del control anotado en Ajustes: un archivo que dice otro
control no pasa, y con el renglón cambiado lo frena la orden que ese control no lee así. `codigo.py` saca el control de la
config, nunca de lo que manda la interfaz. Acepta solo nombres de archivo con la extensión de ese control, y al guardar pasa
a la papelera los programas de cualquier otro: un archivo de Mach3 al lado de los de GRBL es un archivo que alguien corta
por error. El LEEME dice para qué control son los archivos, cómo se cargan ahí y dónde se pone el cero. GRBL, Mach4 y
LinuxCNC van marcados «sin probar en máquina» en Ajustes, en la pestaña «Corte» y en el LEEME (`nuevo` en `K.CONTROLES`,
`NUEVOS` en `bin/codigo.py`): las órdenes salen de su documentación, y nadie ha corrido un archivo de Talla en ninguno.

La simulación (`ui/simulacion.js`): dibuja el paño desde arriba y la fresa haciendo lo que dice el archivo, leído con
`TallaCodigo.leer`. El surco tiene el ancho de la fresa y se marca más mientras más hondo va; los viajes en rápido van en
línea de puntos. Es para mirar, no para juzgar: el que frena un programa malo es el revisor. En la vista previa del navegador
la simulación se ve, pero no hay disco y no se guarda nada.

## La superficie de corte y la franja libre

La superficie de corte: lo que la fresa alcanza de tope a tope, que no es la medida de la mesa. Vive en el perfil de la
máquina (`F.MAQUINA.area`, 600 × 900 nominal y sin medir), se mide y se guarda en Ajustes (config `superficie`, «600x900»),
va al pedido de la IA, y con ella `fresas.js` bloquea la pieza que no cabe ni girada y `alcanza.js` troza las tablas. Es el
tope del acomodo en los paños.

La franja libre por lado (config `margen`, en mm): lo que se deja sin tocar en cada orilla de la tabla, para las prensas. Sin
el dato son los `F.MARGEN` (3 mm) de siempre, y el tope es `F.MARGEN_MAX` (100). `alcanza.js` no acomoda piezas ahí
(`A.borde()`), va al pedido de la IA con lo que mide la pieza más grande que cabe, `codigo_revisa.py` bloquea el programa
cuya fresa entra en la franja, y el LEEME dice dónde van las prensas.

## Los controles

Qué escribe Talla para cada uno. Lo demás es igual en los cuatro: los comentarios entre paréntesis, `M3 S` con las vueltas,
`M5`, y los movimientos `G0` y `G1`.

| | Mach3 | GRBL 1.1 | Mach4 | LinuxCNC |
|---|---|---|---|---|
| Archivo | `.nc` | `.nc` | `.tap` | `.ngc` |
| Preparación | `G21 G90 G17 G40 G49 G80 G94` | igual | igual | igual, y en otra línea `G64 P0.05` |
| Espera del husillo | `G4 P5` | `G4 P5` | `G4 P5.0` | `G4 P5` |
| Fin | `M5` y `M30` | `M5` y `M2` | `M5` y `M30` | `M5` y `M2` |

Cada diferencia, y de qué documento salió (leídos el 8-dic-2026):

- **La preparación sirve en los cuatro.** GRBL lista `G17`, `G21`, `G40`, `G49`, `G80`, `G90` y `G94` entre las órdenes que
  entiende (`README.md` de `gnea/grbl`). LinuxCNC pone de ejemplo de preámbulo `G17 G20 G40 G49 G54 G80 G90 G94`
  («G-code Best Practices», `gcode/overview`). Mach4 pone de arranque seguro `G00 G90 G17 G54 G40 G49 G80`, y `G94` es el
  avance por minuto (Mach4 Mill GCode Manual). Talla no escribe `G54`: el programa usa el cero que está activo, en los cuatro.
- **La espera va en segundos.** GRBL: `mc_dwell(float seconds)` (`grbl/motion_control.c`). LinuxCNC: «P - seconds to dwell
  (floating point)» («G4 Dwell», `gcode/g-code`). Mach4: «specified by P in seconds», con el ejemplo `G4 P5.`; el punto
  decimal no es obligatorio, pero el manual lo recomienda con fuerza, y por eso va (Mach4 Mill GCode Manual, «G04 – Dwell»).
  Mach3: segundos o milésimas, según el ajuste «G04 Dwell param in Milliseconds» (Mach3Mill 1.84, 10.7.4 «Dwell - G4» y la
  configuración general); el LEEME de Mach3 lo avisa.
- **El fin.** Mach3 y Mach4: `M30`, que termina y rebobina; en Mach4 `M02` no rebobina, y la partida sigue con el bloque
  que viene (Mach4 Mill GCode Manual). GRBL: `M2` y `M30` hacen lo mismo, «Program end and reset» (`grbl/gcode.c`).
  LinuxCNC: `M2` termina el programa, y `M30` además cambia de palé («M2, M30 Program End», `gcode/m-code`); un archivo
  tiene que terminar con uno de los dos («File Requirements», `gcode/overview`).
- **La tolerancia de recorrido de LinuxCNC.** `G64` sin P mantiene la mejor velocidad «no matter how far away from the
  programmed point you end up»; con P, el recorrido no se aparta más que eso («G64 Path Blending», `gcode/g-code`).
  «Trajectory Control» (`user/user-concepts`) usa `G64 P0.05` de ejemplo y recomienda decirlo en el preámbulo de cada
  archivo. P va en la unidad del programa (`FROM_PROG_LEN` en `src/emc/task/emccanon.cc`): 0,05 mm con `G21`. El valor
  (`K.TOLERANCIA`) es una decisión de Talla: menos que la holgura de un encaje. No está probado en una máquina.
- **El archivo.** Mach4 muestra de fábrica los `.tap` y los `.nc` (Mach4 Operation Manual, «Load G Code»). La documentación
  de LinuxCNC usa `.ngc`. GRBL no abre archivos: se los manda un programa emisor; UGS y Candle, dos de los que nombra la
  wiki de Grbl («Using Grbl»), abren los `.nc` (`GcodeFileTypeFilter.java` de UGS, `frmmain.cpp` de Candle).
- **El largo de una línea.** GRBL guarda 79 letras de cada línea, sin contar espacios ni comentarios
  (`LINE_BUFFER_SIZE 80` en `grbl/protocol.h`), y recibe de a 127 (`RX_BUFFER_SIZE 128` en `grbl/serial.h`). LinuxCNC lee
  hasta 256 por línea («Format of a line», `gcode/overview`). Las líneas de Talla son más cortas por construcción, y
  `pruebas/corte.mjs` lo mide en cada programa de verdad.
- **Un comentario puede ser una orden.** En LinuxCNC, `(MSG,…)`, `(DEBUG,…)`, `(PRINT,…)`, `(LOG,…)`, `(LOGOPEN,…)`,
  `(LOGAPPEND,…)`, `(LOGCLOSE)`, `(PROBEOPEN …)`, `(PROBECLOSE)` y `(ABORT,…)` sacan un mensaje, abren un archivo o paran
  el programa, y `(WORKPIECE,…)` y `(AXIS,…)` cambian lo que se dibuja («Comments» a «Workpiece», `gcode/overview`). En
  Mach3, `(MSG,…)` saca un mensaje (Mach3Mill 1.84, 10.5.5). Se miran sin espacios ni mayúsculas, como los lee LinuxCNC.
  El revisor los frena en los cuatro controles (`ACTIVOS_CON_COMA`, `ACTIVOS_SOLOS`), y el que escribe le pone «PIEZA»
  delante al rótulo de una pieza que se llame así (`K.ACTIVOS`).
- **Lo propio de cada uno en el LEEME** (`PROPIO` en `bin/codigo.py`). Mach3: «File>Load G-code» y los botones «Zero X»,
  «Zero Y», «Zero Z» (Mach3Mill 1.84). Mach4: «Load G Code» en la pestaña «File Ops», y «Zero Axis», que deja en cero el
  fixture offset activo (Mach4 Operation Manual). LinuxCNC: «Open» y «Touch Off», que fija el cero del eje (`gui/axis`).
  GRBL: `$C` lee el programa sin mover la máquina («Grbl v1.1 Commands»); `$30` es el tope de vueltas y `$32` el modo
  láser, que tiene que estar apagado («Grbl v1.1 Configuration»).

Lo que no se pudo comprobar en un documento: cómo trata Mach4 un comentario que empieza con «MSG,». Su manual de código G
no lo dice; el de operación dice solo que la barra de mensajes muestra los comentarios de un programa. Talla no escribe
ninguno. Y nada de esto se ha corrido en una máquina: ni en Mach3.

## DXF y SVG

Para quien arma el código G con otro programa (un CAM): la pestaña «Corte» guarda el mismo acomodo en DXF y en SVG.
`ui/motor/vectores.js` toma el plan de `corte.js` y escribe un DXF y un SVG por paño, `<proyecto>-p<n>.dxf` y `.svg`.
Llevan la forma de cada pieza en su lugar del paño y nada más: ni los recorridos, ni los puentes, ni el borde del paño.
X0 Y0 es la esquina de adelante a la izquierda del paño, como en el código G. Cada tipo de corte va en su capa, con un
color propio. Las capas van en el idioma de la pantalla (`V.CAPAS`):

| Capa (es / en) | Color | Qué es |
|---|---|---|
| `CORTE_FUERA` / `CUT_OUTSIDE` | 1, rojo | El contorno de una pieza. Se corta por fuera de la línea y atraviesa. |
| `CORTE_DENTRO` / `CUT_INSIDE` | 5, azul | Un hueco o un calado. Se corta por dentro de la línea y atraviesa. |
| `RANURA_<p>MM_ANCHO_<a>MM` / `GROOVE_…_WIDTH_…` | 3, verde | Una cajera o ranura que no atraviesa. La línea es el centro de la fresa. |
| `TALADRO_<p>MM` / `DRILL_…` | 6, magenta | Un agujero. El círculo tiene el diámetro de la broca. |
| `AVELLANADO_<p>MM` / `COUNTERSINK_…` | 4, cian | Un avellanado. El círculo es lo que abre la punta en V a esa profundidad. |
| `GRABADO_<p>MM` / `ENGRAVE_…` | 30, naranjo | Un adorno grabado (capa creativa). La línea es por donde pasa la punta en V. |

`<p>` es la profundidad y `<a>` el ancho, en mm, con «_» por decimal: `GRABADO_1_5MM`. El nombre de una capa lleva solo
letras mayúsculas, números y «_», y a lo más 30 letras. ezdxf no deja en un nombre de capa `" * / : ; < = > ? \` y la
comilla invertida (`INVALID_LAYER_NAME_CHARACTERS` en `ezdxf/lldxf/validator.py`); Talla no usa ninguna, ni el punto.
Las formas van en orden: lo de adentro primero y el contorno que suelta la pieza al final.

El formato, y de qué documento salió (leídos el 8-dic-2026):

- **DXF R12 en texto** (`$ACADVER` = `AC1009`, «AC1009 = R11 and R12», Autodesk *DXF Reference* 2012, HEADER Section).
  Es la versión que más programas leen. Cada par es un código de grupo y su valor, en dos líneas. El archivo tiene
  HEADER, TABLES (el tipo de línea `CONTINUOUS` y una capa por tipo de corte, con su color), ENTITIES y `EOF`. Al R12 le
  basta ENTITIES («DXF File Structure» de ezdxf); las tablas van para que cada programa vea las capas con su color.
- **Las formas:** `POLYLINE` con sus `VERTEX` y `SEQEND`, cerrada con el código 70 en 1 («1 = This is a closed polyline»,
  POLYLINE de la *DXF Reference*), y `CIRCLE` (10, 20, 30 el centro y 40 el radio). Solo rectas: las curvas ya vienen
  divididas en el plan de corte, igual que en el código G.
- **La unidad.** El R12 no guarda la unidad: `$INSUNITS` (código 70, 4 = milímetros, *DXF Reference*) es de versiones
  posteriores, y ezdxf no la escribe en un R12 («Drawing units ($INSUNITS) are not exported for DXF R12», `ezdxf/document.py`,
  1.4.5). Por eso el LEEME dice que todo está en milímetros y que se importa sin escalar.
- **SVG 1.1** con `width` y `height` en `mm` y un `viewBox` del mismo tamaño: así una unidad del dibujo es un milímetro
  (W3C SVG 1.1, 7.7 «The 'viewBox' attribute» y 7.10 «Units»). La Y del SVG crece hacia abajo; Talla la da vuelta en los
  números, sin `transform`. Una capa es un `<g>` con su `id`, y adentro solo `<path>` y `<circle>`. Sin texto, sin estilos,
  sin scripts y sin nada que se cargue de afuera.

Guardar: la interfaz manda los textos a `vectoresGuardar`. `bin/vectores.py` no guarda nada sin la superficie de corte medida.
Revisa cada paño con `bin/vectores_revisa.py` y, si todos pasan, los deja en `~/Talla/<proyecto>/` con `LEEME-DXF.txt`
(`README-DXF.txt` en inglés). Lo de una exportación anterior de DXF y SVG pasa a la papelera; el código G no se toca. La
pestaña ofrece el botón con la misma regla que el código: un proyecto guardado y sin nada pendiente.

El revisor lee los dos archivos con una lista blanca, no con una librería: un DXF que trae algo que Talla no escribe, o un
SVG con un `<!DOCTYPE`, un texto o un atributo de más, no pasa. Después compara las formas del DXF y del SVG (a 0,002 mm),
cuenta las piezas contra la receta, mira que cada hueco esté dentro de una pieza y mide lo que hay alrededor de cada
pieza: entre dos piezas y entre una pieza y la franja libre de la orilla tiene que caber la fresa más ancha que entra en
la máquina (`DIAMETRO_MAX`, 6,35 mm). El acomodo siempre deja eso (`A.SEPARA` y `A.RODEA`, con su espejo en
`LoMismoEnLosDosLados`).

Lo que el revisor no puede saber: qué código va a escribir el otro programa. Ese código no pasa por Talla. El LEEME lo dice
primero, y pide al menos 2 puentes por pieza y correrlo en el aire la primera vez. **Nadie ha abierto todavía estos archivos
en un programa de CAM** (VCarve, Fusion, Carbide Create, Estlcam…): los leyó ezdxf, sin errores en su auditoría, y un
navegador los dibujó bien. Nada más.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **El que escribe el código G y el que lo revisa cambian en el mismo cambio.** Una orden nueva entra primero a la lista
  blanca de `bin/codigo_revisa.py`, con su prueba en `ElRevisorDelCodigo` (`pruebas/test_codigo.py`). Los números que el revisor
  repite del motor (perfil de la máquina, largo útil de cada fresa, alturas de viaje) tienen su prueba espejo en
  `LoMismoEnLosDosLados`.
- **Una orden que cambia de un control a otro se comprueba en la documentación de ese control antes de escribirla.** No
  de memoria. La diferencia queda en «Los controles», con el documento del que salió. La lista de controles está en
  cuatro lados (`ui/motor/codigo.js`, `bin/codigo_revisa.py`, `bin/codigo.py` y `app.json`) y tiene su espejo en
  `LoMismoEnLosDosLados`; `pruebas/corte.mjs` la tiene escrita una vez más, a propósito. Dos controles nunca escriben lo
  mismo: si no, un archivo con el renglón del control cambiado pasaría por el de otro.
- **Un control nuevo sale marcado «sin probar en máquina»** en Ajustes, en la pestaña «Corte» y en el LEEME. La marca la
  saca una persona que cortó con ese control, no una prueba. Ninguna orden nueva arranca algo sin una persona: ni cambio
  de herramienta, ni refrigerante, ni un ciclo que se repite.
- **Un puente se prueba desde los movimientos de verdad**, no desde lo que el plan dice que puso: `pruebas/corte.mjs` busca los
  puentes en el recorrido y mide el material que queda a su lado, contra todos los cortes del paño.
- **El que escribe los DXF y SVG y el que los revisa cambian en el mismo cambio.** Las capas, sus colores y el nombre de
  los archivos están en `ui/motor/vectores.js` y en `bin/vectores_revisa.py` (y `bin/vectores.py`), con su espejo en
  `LoMismoEnLosDosLados`. Algo nuevo en un archivo (una entidad, un atributo) entra primero a la lista blanca del revisor.
  `pruebas/vectores.mjs` revisa por invariante que cada pieza esté una vez y en su lugar, y le pasa al revisor archivos
  rotos a propósito.
