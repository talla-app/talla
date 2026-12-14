# Talla — La pantalla

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: la mesa de diseño, lo que tienes en el taller, la capa creativa, el armado paso a paso, los planos y la lista, y las versiones nuevas.

## La capa creativa

La capa creativa (pestaña «Creativa»): se elige una pieza, un motivo, si se cala o se graba, y cómo se reparte (uno, fila,
rejilla, corona, esquinas). `adornos.js` marca la zona donde un adorno no toca el borde ni un encaje, lo pone de prueba y lo
revisa: que quede dentro de la zona, que nada quede suelto adentro de un calado, y que la fresa alcance la forma (mide cuánto
de la forma alcanza, no lo supone). `resiste.js` le descuenta lo calado al tablero. Lo puesto es una propuesta: no se guarda
hasta «Guárdalo». La IA también puede proponer adornos en su receta, con la misma lista blanca.

## Eliminar un proyecto y abrir su carpeta

Eliminar un proyecto: `recetaEliminar` saca de la lista un proyecto de la persona y lo mueve a la papelera de la app, con la
hora en el nombre. Un ejemplo que viene con Talla no se elimina. Un proyecto bajado de la comunidad se quita igual, y se puede bajar de nuevo. La interfaz ofrece «Deshacer» en el mismo aviso. Guardar un
cambio sobre un proyecto propio (`reemplaza`) hace lo mismo con la versión anterior.

Abrir la carpeta: `carpetaAbrir` es una acción nativa (`escritorio/src/taller.rs`). Recibe el id del proyecto y qué abrir
(`carpeta`, `proyecto`, `presupuesto`, `paquete`, `modelo` o `vectores`), nunca una ruta. La ruta la arma Rust con la misma regla de `bin/codigo.py`: `~/Talla/<proyecto>/`.
Al abrir la carpeta queda marcado el LEEME, que es por donde se empieza. Con `modelo` queda marcada la guía del modelo 3D, y
con `vectores`, la de los DXF y SVG.
El PDF del proyecto y el presupuesto se abren con el lector de PDF del sistema. En la vista previa del navegador no hay carpetas, y la interfaz lo
dice.

## La mesa de diseño

La mesa de diseño («Haz uno nuevo»): cinco pasos (tipo, estilo, material, unión, pedido) y arriba una frase que se va
escribiendo con lo elegido; cada parte de la frase se toca para volver a ese paso. El tipo se elige dentro de su familia. El
estilo va antes que el material, porque de los dos sale la sugerencia: al mirar un estilo se lee qué le pone a ESE tipo (las
formas, las esquinas con su radio, el peso, el canto, si el encaje se ve y en qué material va), y esas mismas reglas van
escritas, con sus medidas, en el pedido. En el paso del material, Talla marca el material y el grueso que sugiere, con su
porqué, y avisa sin bloquear si lo elegido no es lo usual. Cada opción es una tarjeta con su dibujo
en líneas (`muestras.js` arma una receta chica y `dibujo.js` la dibuja en SVG), y al pasar el puntero o el foco se ve en 3D
y se explica: qué es, cómo queda, qué pide y qué ojo hay que tener. Se entiende ANTES de elegir. La muestra de una unión es
una receta de verdad que pasa `armable.js`, y la de un estilo se arma **sobre el tipo de objeto elegido**: quien eligió una
repisa ve repisas. Lo que cuelga se muestra colgado: la muestra de una repisa trae su pared, un cuerpo de clase «pared»
que no es una pieza, va detrás y tenue en el dibujo y en rejilla en el 3D; sin ella se lee como un banco. En el último
paso escribir es opcional: sin texto, el pedido es la frase que está en pantalla. Ahí mismo se puede sumar una foto de
referencia (ver arriba). Mientras la IA trabaja se ve cuánto lleva.

## Diseñar con lo que tienes

Diseñar con lo que tienes: en el paso del material se anotan las tablas y los retazos, y las barras, tubos y listones con
cómo se pueden cortar (a mano, o no se puede y van enteros). Queda en la config (`tengo`), va al pedido como datos validados
contra el formato, nunca como texto libre, y la propuesta se revisa con `alcanza.js` antes de mostrarse. Un proyecto es de un
solo material y un solo grueso: si hay tablas distintas, se elige con cuáles.

## El armado paso a paso, los planos y la lista

El armado paso a paso: cada cuerpo del visor tiene su propio `abre` (cuánto sale al aire) y su `tono` (1 a todo color, 0,18
de fantasma), no uno solo para el conjunto. `visor.paso(ahora, antes)` saca al aire las piezas de ese paso, deja puestas las de
los pasos anteriores y apaga las que todavía no tocan; la cámara encuadra con el promedio. Un paso que no nombra ninguna pieza
(lijar, pegar a la reja) muestra el proyecto entero armado. Por eso `armable.js` exige que, si el armado dice qué pieza va en
algún paso, lo diga de todas: una pieza que ningún paso nombra no aparece nunca y quien arma no se entera de dónde va.

Los planos y la lista: `ui/motor/plano.js` dibuja el plano cotado de una pieza en SVG, en milímetros reales, sobre una hoja A4
apaisada (al imprimir sale a tamaño de verdad, con su escala en la viñeta). Se cota poco a propósito: el ancho y el alto de la
pieza, y una cota por posición distinta de hueco, no una por hueco; el tamaño de los huecos va contado en la viñeta, porque
encima del dibujo se tapa. `ui/motor/lista.js` cuenta las planchas por área con un 35% de pérdida (hasta que haya nesting),
saca los herrajes de la unión, junta las operaciones por fresa con un porqué en palabras, y estima el tiempo con una velocidad
conservadora por material y diámetro. Las dos cosas son un cálculo, no una medición, y la interfaz lo dice.

## El flujo de la interfaz

El flujo de la interfaz: `recetasListar` llena la lista → al elegir una, `recetaLeer` la trae entera → `Geo.extruir` arma la
malla de cada pieza → `TallaVisor` la dibuja y anima. El lienzo se crea una sola vez y se muda al DOM después de cada pintado,
para no perder el contexto de WebGL ni acumular contextos. Si no hay WebGL, la app lo dice y la ficha igual funciona.

## Las versiones nuevas

Las versiones nuevas: la app revisa si hay una versión nueva al abrir y cada 6 horas (pieza «actualizaciones»: mira la
última versión publicada de `talla-app/talla` en GitHub, sin cuenta). Cuando hay una, lo dice en dos lados:

- **En la cabecera**, antes de «Ajustes» (`avisoVersion()` en `ui/app/pantalla.js`): «Versión nueva: 0.2.0». A 860 px o menos va
  sin el número, y durante una actualización dice «Actualizando…». No sale en la bienvenida ni mientras la IA trabaja.
  Es un puntero: un clic abre Ajustes en «Actualizaciones», con el foco en el botón (`E.ajustesVer`).
- **En Ajustes**, en «Actualizaciones» (la fila de la pieza «componentes»): las notas de la versión y «Actualizar ahora».

Actualizar lo decide la persona. La app baja el archivo de la versión, comprueba su huella SHA-256, se reemplaza y se
abre de nuevo; los datos viven en otra carpeta y no se tocan. Una app abierta desde `escritorio/target/` no se actualiza.

Lo medido el 13-dic-2026, en un Mac: una copia de la app con la versión 0.0.9 vio la 0.1.0, la bajó, se reemplazó y se
abrió de nuevo en unos 20 s. El aviso de la cabecera se revisó en un navegador (`pruebas/interfaz/version-nueva.mjs`: cuándo sale, qué
dice, a dónde lleva, los dos idiomas y 390 px) y en la app de escritorio, con una copia de prueba en la versión 0.0.9: no
salió en la bienvenida, dijo «Versión nueva: 0.1.0», un clic abrió Ajustes en «Actualizaciones» y, al cambiar el tema,
Ajustes se quedó donde iba. Lo que no está medido: el foco en el botón en la app de escritorio (la ventana estaba en
segundo plano), y actualizar en Windows y en Linux. La consulta a GitHub va sin cuenta, y GitHub deja 60 por hora por red: por el código,
sobre ese tope la app dice «No pude revisar: sin conexión»; eso no se vio en pantalla.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **El ícono sale de `docs/favicon.svg`** (`app.json` → `icono`), con el fondo y el verde de `ui/app.css`. Si lo cambias, vuelve
  a hacer los seis archivos de `escritorio/iconos/` desde ese SVG y corre `node herramientas/pagina_capturas.mjs imagenes`
  (el ícono para iPhone y la imagen para compartir). Un comentario de XML no lleva dos guiones seguidos: el navegador no
  dibuja el archivo (`Icono` en `pruebas/test_app.py`).
- **Un adorno nuevo** (un motivo, un arreglo) entra con su revisión en `pruebas/adornos.mjs` y, si cambia la lista, con su
  espejo en `LoMismoEnLosDosLados`.
- **Un diálogo que sigue abierto conserva su scroll.** `pintar()` crea cada diálogo de nuevo, y uno nuevo parte arriba:
  la respuesta de un botón quedaba fuera de la vista. Un diálogo que se vuelve a pintar mientras está abierto va en
  `CON_SCROLL` (`ui/app/pantalla.js`; hoy Ajustes y publicar), con su revisión en `pruebas/interfaz/version-nueva.mjs`. La pieza «componentes»
  devuelve el foco, no el scroll: el arreglo de fondo va en Pieza.
