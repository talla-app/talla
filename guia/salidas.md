# Talla — El presupuesto, el PDF del proyecto y el modelo 3D

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: las tres salidas que no van a la máquina, cada una con su revisor.

## El presupuesto

El presupuesto (pestaña «Precio»): `ui/motor/presupuesto.js` saca la cuenta en cuatro líneas: material (planchas por su
valor), máquina (minutos por el valor de la hora), trabajo a mano y otros. Talla pone las planchas (las tablas distintas que
ocupa el plan de corte) y los minutos de máquina: el tiempo de corte del plan más `P.PREPARA` (10 min) por programa, hacia
arriba al múltiplo de 5. Los valores los pone la persona. Cada monto es un entero y el total es la suma de los montos. Lo
que se teclea se entiende como se escribe la plata: «24.990» son veinticuatro mil. Las tarifas del taller (el valor de cada
hora, el de cada plancha por material y grueso, el nombre del taller, la nota, la moneda y la validez) quedan en la config
`presupuesto`. El nombre del cliente y lo de cada proyecto viven mientras la app está abierta y van solo al PDF.

El PDF: la interfaz manda la cuenta ya en palabras y el dibujo del proyecto en números (`TallaDibujo.figura`: las mismas
caras del dibujo en SVG). `bin/presupuesto.py` revisa cada dato con una lista blanca y vuelve a sumar: si los montos no dan
el total, no escribe nada. `bin/hoja_pdf.py` escribe las hojas. La primera trae el nombre, el dibujo, los datos y el total;
la cuenta línea por línea sale solo si la persona lo marca. La segunda trae el proyecto abierto, las piezas y lo que lleva.
Queda en `~/Talla/<proyecto>/Presupuesto.pdf` (`Quote.pdf` en inglés), junto al código. Un presupuesto se hace de un
proyecto guardado, no de una propuesta. El tiempo de máquina es un cálculo, no una medición, y la pestaña lo dice antes de
cobrar por él. Los precios de los materiales no vienen con Talla: los pone quien cobra.

## El PDF del proyecto

El PDF del proyecto (en la ficha, «Guarda el proyecto en PDF»): lo que se lleva al taller. No lleva precios: el presupuesto
va aparte. Las hojas, en orden:
1. **La portada**: el nombre, el dibujo del proyecto armado y los datos. El dibujo abierto va solo si las piezas se juntan
   (`TallaHojas.abrirSirve`): los dígitos sueltos de un número de casa, abiertos, son el mismo dibujo más desordenado. Un
   borrador lo dice ahí, con lo que le falta.
2. **Lo que necesitas**: qué comprar, las piezas, las fresas con su porqué, cuánto demora, lo que hay que saber al cortar y
   lo que Talla no ha medido, con las mismas frases de la pantalla.
3. **Los planos**: una hoja por pieza, con las medidas, las cotas y la escala de `ui/motor/plano.js`, en A4 apaisada. Cada
   hoja trae una raya de 50 mm para medir la impresión.
4. **Cómo se arma**: cada paso con su dibujo. Lo de los pasos anteriores queda en su lugar, y las piezas del paso salen un
   poco y van marcadas en verde (`resalta` en `TallaDibujo.figura`).

`ui/motor/hojas.js` arma en números el plano de cada pieza y el dibujo de cada paso. `bin/hojas.py` no le cree a la
interfaz: vuelve a medir cada plano contra la receta (el ancho, el alto, cada cota, la escala, el grueso, la cantidad, el
contorno y cada hueco) y, si algo no cuadra, no escribe nada. Queda en `~/Talla/<proyecto>/Proyecto.pdf` (`Project.pdf`
en inglés), y el anterior pasa a la papelera. Se hace de un proyecto guardado, no de una propuesta: también de un ejemplo o
de uno bajado. Con varios materiales, cada pieza dice el suyo. Lo que no está medido: nadie lo ha impreso todavía. Las
medidas del dibujo se leen del PDF en `pruebas/test_hojas.py`, y cada hoja se miró con la Vista Rápida de macOS.

## Imprimirlo en 3D

Imprimirlo en 3D (pestaña «Imprimir 3D»): `ui/motor/modelo.js` vuelve cada cuerpo del proyecto (las piezas y los extras) un
sólido, con la misma malla que dibuja el visor (`Geo.extruir`), y lo entrega de dos maneras. `armado`: todo en su lugar, para
una maqueta. `piezas`: cada pieza acostada en la cama, separadas `M.SEPARA` (4 mm) y a `M.ORILLA` (5 mm) del borde, una cama
por archivo. La escala es `1:n`, de una lista (`M.ESCALAS`). Talla sugiere la más grande que cabe en la impresora sin que las
piezas queden de menos de `M.FINO` (1,2 mm). La impresora es de la persona (config `impresora`, «220x220x250»); sin el dato
se usa `M.CAMA`, que es la medida más común y no está medida. Lo que no cabe o queda delgado es un aviso y no bloquea: con
una impresora no se rompe nada. Lo que sí bloquea es un cuerpo que no cierra. El modelo lleva la forma de cada pieza, sus
huecos y sus calados. Las cajeras y los grabados que no atraviesan no van.

Guardar el modelo: la interfaz manda el modelo a `modeloGuardar`. `bin/modelo_revisa.py`, en otro lenguaje y sin conocer al
motor, revisa cada cuerpo: que sea un sólido cerrado, con las caras hacia afuera y dentro de los topes. `bin/modelo.py`
escribe cada cama en STL binario y en 3MF, en milímetros, lee de vuelta los dos archivos y los compara punto por punto con
el modelo. Solo entonces toca la carpeta: quedan en `~/Talla/<proyecto>/` con `LEEME-3D.txt` (`README-3D.txt` en inglés), y
lo de una exportación anterior de la misma manera pasa a la papelera. En el 3MF armado, el proyecto es un objeto con sus
partes. Un STL no guarda qué triángulo es de qué pieza, y el programa que lo abre une los puntos iguales: dos piezas que se
tocan quedan cosidas y el archivo deja de ser un sólido. Por eso, cuando pasa, el STL se escribe con cada cuerpo corrido
unas milésimas de milímetro (`separar`), y se revisa leído así (`cosidos`). Talla no escribe el código de la impresora: eso
lo hace el programa de impresión de la persona. Un modelo se hace de un proyecto guardado, no de una propuesta.

La malla es un sólido cerrado: `Geo.triangular` arma cada cara por franjas, también sin huecos. Cortar orejas dejaba la cara
sin coser a la pared cuando el contorno traía puntos alineados (las espigas, los lados de una caja): en la pantalla no se
nota, y un programa de impresión lo rechaza. `Geo.alinear` iguala las alturas que difieren por redondeo.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Lo que el presupuesto repite en dos lados tiene su espejo.** Los topes y la forma de escribir la plata de
  `ui/motor/presupuesto.js` y de `bin/presupuesto.py`, y los nombres de carpeta y de archivo de `escritorio/src/taller.rs`,
  cambian juntos (`LoMismoEnLosDosLados`). La cuenta se prueba por invariante en `pruebas/presupuesto.mjs`: cada monto es un
  entero y el total es la suma. `pruebas/interfaz/precio.mjs` le pasa a `bin/presupuesto.py` lo que la interfaz manda de verdad.
- **El nombre del cliente no se guarda.** Va al PDF y a ningún otro lado: ni a la config ni a un registro.
- **El PDF del proyecto no le cree a la interfaz, y no lleva montos.** `bin/hojas.py` vuelve a medir cada plano contra la
  receta. Lo que repite de otro lado cambia junto (`LoMismoEnLosTresLados` en `pruebas/test_hojas.py`): las medidas del
  plano de `ui/motor/plano.js`, el nombre del archivo de `escritorio/src/taller.rs` y los topes de `app.json` y de
  `ui/app/pdf.js`. `pruebas/hojas.mjs` revisa los planos y los pasos que arma `ui/motor/hojas.js`, y `pruebas/interfaz/pdf.mjs` le
  pasa a `bin/hojas.py` lo que la interfaz manda de verdad, de cada ejemplo y en los dos idiomas.
- **El que arma el modelo 3D y el que lo revisa cambian en el mismo cambio.** Las escalas, las maneras y los topes están en
  `ui/motor/modelo.js`, en `bin/modelo_revisa.py` y en `app.json`, con su espejo en `LoMismoEnLosDosLados`. El modelo se
  prueba por invariante en `pruebas/modelo.mjs`: cada cuerpo de cada ejemplo y de cada muestra cierra y encierra el área de
  su forma por su grueso, la escala divide cada medida, y en la cama nada se pisa ni se sale.
- **Un archivo de modelo se guarda solo si, leído de vuelta, es el modelo.** `bin/modelo.py` arma todo en memoria y lo lee
  antes de tocar la carpeta. El STL se lee como lo lee un programa de impresión, uniendo los puntos iguales.
- **La malla del visor es un sólido cerrado, y no se repara al exportar.** Un cuerpo que no cierra es un error de
  `ui/motor/geometria.js` y se arregla ahí: `pruebas/motor.mjs` cose cada malla punto por punto, sin redondear.
- **Talla no escribe código para una impresora 3D.** Entrega la forma. Las temperaturas, los soportes y el relleno los pone
  el programa de impresión, que conoce la máquina.
