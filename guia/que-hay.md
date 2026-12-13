# Talla — Qué hay y qué no

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: lo que Talla hace al día de hoy, lo que todavía no, y lo que nadie ha probado.

Hay: el formato, el motor de geometría, el visor con bosquejo y vista explosionada, cuatro recetas de ejemplo, la pantalla que
las muestra agrupadas por tipo de objeto, **la mesa de diseño** para un proyecto nuevo (tipo, estilo entre catorce, material y unión, cada
opción con su dibujo y su explicación, los tipos ordenados por familia, el material y el grueso sugeridos, y la fresa que
elige el motor a la vista), **diseñar con lo que tienes en el taller**
(tablas, barras, tubos y listones, con la revisión de que el diseño salga de ahí), **la superficie de corte de tu máquina**,
**pedirle un diseño a tu IA con palabras** (`recetaPedir`, `recetaGuardar`) con sus capas
de validación y un paso atrás por cada cambio suyo, **el plano cotado de cada pieza y la lista de compra**, **qué fresa y con qué
revoluciones, avance y pasada**, **si aguanta el peso**, y **los pasos del armado que se miran en 3D**, uno por uno. La app
además va aprendiendo con qué material, grueso, unión y estilo trabajas, y parte de ahí la próxima vez.
También hay: **eliminar un proyecto** (va a la papelera, con deshacer), **la capa creativa** (adornos calados o grabados),
**el acomodo de las piezas en los paños**, **el código G para Mach3, GRBL, Mach4 o LinuxCNC** (se elige en Ajustes; los
tres últimos, sin probar en máquina) con su revisor independiente, **guardarlo en
`~/Talla/<proyecto>/`**, **abrir esa carpeta con un clic**, **la simulación del corte** y **el presupuesto en PDF para un
cliente** (pestaña «Precio»), con el material y el tiempo de máquina que calcula Talla.
Y otra salida: **el modelo para imprimir en 3D** (pestaña «Imprimir 3D»), en STL y en 3MF, armado o en piezas, a escala y
con su revisor independiente.
Y para que un diseño de la IA no se pierda: **los arreglos que Talla hace sola**, **el diseño que llega con lo que le falta**
(con la corrección por la IA y el borrador), **lo que aprende de cada rechazo**, **la fresa que entra en el encaje**, **conversar con tu IA sobre una o varias piezas o sobre el diseño entero** (una pregunta
no cambia nada, cada cambio trae su razón, un cambio se hace solo con un sí y toca solo las piezas que nombra, y tu IA puede
proponer otro material, que Talla compara con lo que tienes), **las preguntas de tu IA antes de diseñar** (cómo se para,
dónde va la luz), **cortar
con una fresa o con varias**, **la franja libre por lado** y **el diseño por etapas** (la idea, las formas, los encajes y
el armado, cada una a la vista y con su reintento; los encajes de una unión en T los pone Talla, y cuando le falta una decisión la toma tu IA y Talla dibuja; después la persona ve cada manera dibujada en sus piezas y la puede cambiar, en «Cómo encajan»), y **las fotos de referencia**
en el último paso de la mesa, hasta cuatro (Claude Code y Codex las miran; Gemini no), y **las réplicas**: lo que copias
y las medidas del original, que tu IA busca en internet solo si aprietas el botón (Claude Code y Codex; Gemini no). Una
réplica se publica con el aviso «Basado en…».
Y **la familia Juegos** (un arcade de sobremesa y uno de pie, un control arcade, una base de baile, un taca taca de mesa
y uno grande, y un tablero de juego) con **los componentes comprados**: el recorte de un botón, de un ventilador o de un parlante lo dibuja Talla con
la medida del fabricante. Nadie ha cortado todavía uno, y ninguna IA de verdad ha diseñado un juego con Talla.
Y **el calco**: tu logo o tu dibujo, calcado por Talla línea por línea desde una imagen y puesto en la pieza que elige tu
IA, grabado o calado. Ninguna IA de verdad ha puesto uno todavía, y nadie ha cortado uno.
Y **«Cómo se usa»**: el proyecto terminado y en su lugar, en el 3D (una lámpara con su ampolleta, su soquete y su
cable; una repisa colgada con libros; un banco con alguien sentado) y en la ficha, con lo que le falta para usarse.
Ningún diseño de una IA de verdad se ha mirado así todavía.
Y **la mirada**: en un diseño nuevo, tu IA mira el dibujo de lo que diseñó (cuatro vistas, hechas por Talla) y corrige lo
que ve mal antes de seguir. La propuesta dice qué vio, qué corrigió y por qué. Medido con Claude en tres diseños de
prueba: demoró 34 a 66 s, vio los dos errores y no tocó el que estaba bien. Si para corregir hay que mover piezas,
Talla conserva la forma de las que siguen igual y tu IA dibuja solo lo que cambió (medido en una lámpara de prueba:
8 s en vez de 36). Ningún diseño hecho entero por una IA de verdad ha pasado todavía por la mirada.
Y **las piezas largas** del arcade de pie y del taca taca grande: Talla parte cada una en dos y le pone una cubrejunta
pegada y atornillada. Ese empalme está sin probar: nadie ha cortado uno.
Y **la familia Repuestos**: una pieza plana o en capas, con para qué es y cómo calza, y la regla de que Talla no diseña
nada de lo que dependa la seguridad, a la vista antes de elegir el tipo y en el pedido a la IA. Ninguna IA de verdad ha
diseñado un repuesto ni se ha negado a diseñar uno, y nadie ha cortado uno.
Y **la familia Tele y música**: un mueble de TV, un mueble para el tocadiscos y los vinilos, un rack de equipos y un
pedestal de parlante, con lo que mide lo que va encima (de sus hojas de datos) y el peso que aguanta cada estante.
Ninguna IA de verdad ha diseñado uno, y nadie ha cortado uno.
Y para compartir: **publicar un proyecto con su foto** (Talla arma el paquete; lo envía la persona) y **la galería de la
comunidad**, con la descarga de un proyecto. El repo público `talla-app/talla-catalogo` existe desde el
8-dic-2026, y el validador de la app acepta lo que GitHub entrega. Todavía está vacío: nadie ha publicado ni bajado un proyecto
de verdad, y el formulario y sus workflows no se han probado con un aporte real.
**No hay todavía**: la mirada sobre un diseño ya hecho (desde la conversación) ni después de los encajes, decirle a la IA dónde va la ampolleta (el soquete como componente comprado) ni el dibujo en uso en
el PDF del proyecto, poner un calco a mano en «Creativa», el dibujo calcado como silueta de una pieza ni un grabado
relleno, una pieza partida en más de dos ni piezas largas en otros tipos de objeto (una mesa de comedor, un
ropero), la palanca ni la pantalla como componentes (su medida no está publicada), los deslizadores sobre `parametros`, el cajón de fresas del taller (qué fresas tienes de
verdad), el acomodo por la forma real de la pieza (hoy va por su rectángulo), otros controles que no sean esos cuatro (un
control DSP de pendrive, por ejemplo) ni el puente al taller. Lo aprendido se comparte solo si la persona se conecta en Ajustes y envía ella misma su aporte (config `comunidad`, `bin/aprendizaje_formato.py`, `escritorio/src/comunidad.rs`); el repo público `talla-app/talla-catalogo` existe y todavía no tiene aportes. Un proyecto publicado no se puede actualizar ni sacar desde la app, y uno que parte de otro no guarda el crédito del original. Un borrador no se distingue en la
lista de proyectos: se sabe al abrirlo. **Nadie ha cortado todavía con un archivo de Talla**: los números salen de tablas, y la interfaz y el LEEME piden
correrlo en el aire la primera vez. **Nadie ha impreso todavía un modelo de Talla**: los archivos los abrió una librería que
no es de Talla (cada cuerpo cerrado, con sus medidas), pero ningún programa de impresión, y la pantalla y la guía lo dicen.
El acomodo en la cama es simple, por filas y por el rectángulo de cada pieza, y no gira una pieza para que se imprima mejor.
Y **el acomodo en DXF y SVG** para quien arma el código con otro programa, con su revisor independiente: lo leyó ezdxf, pero
ningún programa de CAM todavía, y el LEEME lo dice. Y **el PDF del proyecto para el taller**: el dibujo, los planos a
tamaño real, qué comprar, las fresas y los pasos del armado, sin precios. Nadie lo ha impreso todavía. Un DXF con curvas no hay.
