# Talla — guía para trabajar en el proyecto

> Para personas y para cualquier IA de programación (Claude Code, Codex, Gemini/Antigravity…). `CLAUDE.md` y `GEMINI.md` solo
> importan este archivo: la guía es una sola.

Talla es para quien tiene una fresadora CNC parada porque nadie sabe CAD ni código G. Eliges un proyecto, lo miras por todos
lados en 3D, lo abres en el aire para ver cómo encaja cada pieza, y Talla te dice qué comprar, qué fresa usar y cómo armarlo,
y te deja el código para tu máquina ya revisado, con su simulación.
Más adelante le pides uno nuevo con tus palabras, y si quieres con fotos de algo que te gusta, y la IA que ya tienes instalada
(Claude Code, Codex o Gemini, con tu cuenta) escribe una **receta**: un JSON de solo datos que Talla valida antes de dibujar nada. La IA nunca escribe código G.

**Principios que no se negocian**

1. **La IA escribe recetas, nunca código G.** Un número malo rompe una fresa, la pieza o una mano. La IA propone datos dentro de
   una lista blanca con rangos (`bin/receta_formato.py`); la geometría, el nesting, el código G y los chequeos los hace código
   determinista y probado. **La fresa tampoco la elige la IA**: la elige `ui/motor/fresas.js` para ese material, esa operación y
   esta máquina, y se la pasa resuelta.
2. **La receta es la única fuente de verdad.** No hay un modelo paralelo con posiciones: mover un control reescribe la receta y
   todo se vuelve a calcular desde ahí. Deshacer es volver a una receta anterior.
3. **Lo que va a la máquina lo escribe uno y lo revisa otro.** `ui/motor/corte.js` y `ui/motor/codigo.js` arman los recorridos
   y escriben el código G. `bin/codigo_revisa.py`, en otro lenguaje y sin conocerlos, lee el texto ya escrito con una lista
   blanca y bloquea lo que no conoce. Si un solo programa no pasa, no se guarda ninguno. La simulación dibuja lo que leyó del
   archivo, no lo que el motor quiso escribir.
4. **La máquina no arranca sola.** El archivo puede llegar solo al PC del taller, pero el botón de partida lo aprieta una
   persona que ya puso el cero de la pieza. Esto no se automatiza, lo pida quien lo pida.
5. **Nada se da por bueno sin medirlo.** Las pruebas revisan invariantes (cada caja recibe su espiga, ningún contorno se cruza,
   nada se sale de la plancha), no cómo se ve. Si algo no se puede medir todavía, se dice.
6. **Encajar no es aguantar, y dibujar no es cortar.** Que las piezas calcen no dice nada sobre si el mueble resiste a alguien
   sentado (`ui/motor/resiste.js`) ni sobre si la fresa puede hacer esa forma en ese material (`ui/motor/fresas.js`). Las tres
   preguntas se revisan por separado, y las tres bloquean.
7. **Tus datos son tuyos y viven en tu computador.** Sin cuentas y sin telemetría. Gratis y abierto (AGPL-3.0).
   Lo que la app «aprende» es config local: con qué tipo, material, grueso, unión y estilo trabajas (se escribe al guardar
   un proyecto) y en qué reglas fallan los diseños (`aprendido`: el nombre de la regla y cuántas veces, nada del diseño ni
   de lo que escribió la persona). Lo segundo se ve y se olvida en Ajustes. Talla sale a internet solo cuando la persona lo
   elige (también la IA, que busca las medidas de una réplica solo si la persona aprieta ese botón), y **nunca manda nada sola**: lo que se comparte con la comunidad lo ve la persona antes y lo envía ella, desde su
   navegador y con su cuenta.
8. **Nada personal en el código.** Datos ficticios en pruebas y ejemplos (Ana Pérez, Matías Soto).

## Mapa del repo

| Ruta | Qué es |
|---|---|
| `bin/` | Python **solo biblioteca estándar**: lo que corren las apps. El último argumento siempre es el JSON de salida; lo que escribe la persona llega en un JSON de entrada, nunca como argumento. |
| `ui/` | La interfaz única: `index.html` (con CSP), `app.css` y el código propio por módulos (`app.js` es solo la entrada; el código vive en `ui/app/`, un módulo por área, y `ui/app/indice.js` dice cuáles son y en qué orden cargan: ver «La interfaz va por módulos»). `efectos.js` (los dos efectos: la lluvia de cotas mientras la IA diseña y el nombre que se escribe solo), `simulacion.js` (la simulación del corte: el paño visto desde arriba y la fresa haciendo lo que dice el archivo), las piezas de interfaz (ver «Piezas») e `idiomas/en.json`. |
| `escritorio/` | App de escritorio (Rust + Tauri, pieza «host-tauri»): lo propio en `src/main.rs` y `src/taller.rs` (abre con un clic la carpeta de un proyecto, su presupuesto, su paquete para publicar o la guía de su modelo 3D; recibe solo el id); `src/pieza/` es de la pieza. `Cargo.toml`, `tauri.conf.json`, `Info.plist` y `pruebas/arranque.sh` los genera Pieza. |
| `docs/` | La página pública (GitHub Pages). |
| `pruebas/` | `correr.sh` (todo lo que revisa GitHub en cada cambio) y las pruebas: una por motor (`motor`, `recetas`, `fresas`, `resiste`, `planos`, `alcanza`, `muestras`, `adornos`, `calco`, `uso` (con sus muebles de prueba a tamaño real en `uso_casos.mjs`), `vistas`, `corte`, `vectores`, `lecciones`, `etapas`, `empalmes`, `presupuesto`, `hojas`, `modelo`), las de Python, un archivo por tema (`test_app.py`: las listas que la interfaz repite del formato y lo general de la app; `test_recetas.py`, `test_ia.py`, `test_etapas.py`, `test_referencias.py`, `test_conversar.py`, `test_codigo.py`, `test_modelo.py`, `test_presupuesto.py`, `test_comunidad.py` y `test_hojas.py`, con lo común en `apoyo.py` y con `foto_de_prueba.jpg`), las del navegador de verdad, un archivo por pantalla en `interfaz/` (lo común en `interfaz/comun.mjs`; `interfaz.mjs` las corre, una o todas), y `modulos.mjs`, que cuida los módulos de la interfaz (nadie usa un nombre de otro módulo sin importarlo). Una prueba nueva es un archivo nuevo: `correr.sh` no lleva ninguna lista. `ia_falsa.py` se copia como `claude` en un PATH temporal: ninguna prueba llama a una IA de verdad. |
| `herramientas/` | `revisar_privacidad.sh` (antes de cada commit), `empaquetar.sh` (arma la app de Mac). |
| `app.json`, `piezas.json`, `acciones.json` | **Pieza** (ver «Piezas»): `app.json` describe la app (id, nombre, versión, datos, plataformas, config y sus acciones); `piezas.json` y `acciones.json` los escribe `pieza.py`. |
| `CHANGELOG.md` | Lo que cambia para quien usa la app, en palabras simples (ver «Lo que rodea a un cambio»). |
| `bin/receta_formato.py` | El formato de una receta y su validación. Devuelve **lista de problemas**, no un bool. |
| `bin/aprendizaje_formato.py` | El aprendizaje de la comunidad: el formato de lo que se baja y de un aporte, cómo se suma y qué reglas van al pedido. No importa nada de la app: una copia igual vive en el repo del catálogo. |
| `escritorio/src/comunidad.rs` | Lo que sale a internet, siempre con la pieza «catalogo»: `comunidadTraer` (baja el aprendizaje), `comunidadProyectos` (la lista de proyectos), `comunidadFotos` (sus fotos chicas) y `comunidadBajar` (un proyecto entero). Y lo que abre el navegador sin mandar nada: `comunidadCompartir` (el formulario del aprendizaje, ya lleno) y `comunidadPublicar` (el formulario de un proyecto, vacío). |
| `bin/foto_formato.py` | La foto de un proyecto que se publica: arma el JPEG de nuevo dejando solo la imagen (sin EXIF, GPS ni comentarios), con tope de lado y de peso. Es también el validador del tipo «fotos» del catálogo. No importa nada de la app. |
| `bin/proyecto_formato.py` | Un proyecto de la comunidad: una receta con la cuenta de GitHub de quien la publicó en «autor», o su resumen (lo que va en el índice). El validador del tipo «proyectos». |
| `bin/paquete.py` | El `.zip` de un proyecto que se publica: la receta, la foto y la foto chica, y nada más. La app lo escribe (`armar`) y el catálogo lo lee (`leer`), con las mismas reglas y sin extraer nada al disco. |
| `bin/publicar.py` | La acción `proyectoPublicar`: toma un proyecto de la persona, ya guardado, y la foto que eligió, y deja `~/Talla/<proyecto>/<proyecto>-talla.zip`. No sale a internet. |
| `bin/comunidad.py` | La acción interna `fotos`: lee del disco las fotos ya bajadas y las valida de nuevo antes de entregarlas a la interfaz. |
| `herramientas/conocidos.py` | Escribe lo que el repo del catálogo tiene que saber de Talla: los nombres de reglas y de tipos, los tipos del catálogo como están en `app.json`, los nombres de los ejemplos y la huella de cada archivo que el catálogo lleva copiado: los de `bin/` (`COPIAS`) y los de `ui/motor/` con que dibuja los planos (`MOTOR`). Con `--copiar` deja además las copias al día. |
| `bin/receta.py` | Las acciones `recetasListar`, `recetaLeer`, `recetaPedir`, `recetaPreguntas`, `recetaMirar`, `recetaInvestigar`, `recetaConversar`, `recetaCambiar`, `recetaGuardar` y `recetaEliminar`: busca en `recetas/` (vienen con la app), en lo que la persona bajó de la comunidad (`comunidad/` en la carpeta de datos) y en lo suyo (`recetas/` en la carpeta de datos), y arma el pedido a la IA con lo elegido, lo que hay en el taller y la superficie de corte: entero (una corrección) o una etapa por vez (un diseño nuevo, con `bin/receta_etapas.py`). Lo que se elimina o se reemplaza no se borra: pasa a la papelera de la app (`papelera/` en la carpeta de datos). |
| `bin/receta_etapas.py` | Un diseño nuevo por etapas: qué se le pide a la IA en cada una (la idea, las formas, los encajes, el armado), cómo se junta su respuesta con la receta de la etapa anterior y qué lecciones le sirven a cada etapa. Lo que devuelve cada etapa es una receta que pasa `receta_formato.validar`. No importa nada de la app fuera de `receta_formato.py`. También el pedido de los encajes por decisiones (`pedido_decisiones`): los casos que manda la interfaz y la lista corta que responde la IA, las dos revisadas con lista blanca. |
| `bin/receta_charla.py` | Las preguntas de la IA antes de un diseño nuevo (`pedido_preguntas`, `preguntas_de`: lista blanca, nunca una receta). Conversar con la IA sobre un diseño: el pedido de cada vuelta (`pedido_charla`), la respuesta en palabras con los cambios que propone (`respuesta_de`, lista blanca: nunca una receta), el pedido de los cambios que la persona aceptó (`pedido_cambios`) y cómo se ponen sobre el diseño sin tocar las demás piezas (`juntar_cambios`, `fuera_de`). No importa nada de la app fuera de `receta_formato.py` y `receta_etapas.py`. Y la mirada al dibujo de un diseño: el pedido (`pedido_mirada`), la lista blanca de lo que la IA responde (`mirada_de`: lo que ve y qué corregir, nunca una receta) y cómo vuelve eso a la etapa que lo corrige (`vistos_de`, `vistos_en_palabras`). |
| `bin/receta_investiga.py` | Una réplica de algo que existe: el pedido para que la IA busque en internet las medidas del original (`pedido`), la lista blanca de lo que vuelve (`de_la_ia`: el nombre, medidas en mm con un nombre conocido y direcciones https), cómo se leen las medidas que manda la interfaz (`medidas_de`) y lo que dice de la réplica el pedido de un diseño (`en_el_pedido`). Fuera de `receta_formato.py`, no importa nada de la app. |
| `bin/codigo.py` | La acción `codigoGuardar`: recibe el código G que escribió la interfaz, lo revisa con `codigo_revisa.py` contra la receta, contra la superficie de corte medida y para el control de la máquina anotado en Ajustes, y solo si todos los programas pasan los guarda en `~/Talla/<proyecto>/` con su `LEEME.txt`, que dice lo propio de ese control. No escribe ni corrige ni una línea. |
| `bin/codigo_revisa.py` | El revisor del código G. Lee el texto con una lista blanca de órdenes, una por control (Mach3, GRBL, Mach4, LinuxCNC), y lleva la cuenta de dónde está la fresa, línea por línea. No conoce al que escribe. |
| `bin/vectores.py` | La acción `vectoresGuardar`: recibe los DXF y SVG que escribió la interfaz, los revisa con `vectores_revisa.py` contra la receta y la superficie de corte medida y, solo si todos los paños pasan, los guarda en `~/Talla/<proyecto>/` con su `LEEME-DXF.txt`. No escribe ni corrige ni una forma. |
| `bin/vectores_revisa.py` | El revisor de los DXF y SVG. Lee los dos archivos de cada paño con una lista blanca (solo lo que Talla escribe), compara que traigan las mismas formas y revisa que quepa la fresa más ancha entre pieza y pieza y entre la pieza y la orilla. No conoce al que escribe. |
| `ui/motor/` | El motor propio, sin librerías: `geometria.js` (contornos, triangulación por franjas, extrusión como sólido cerrado, offsets), `visor.js` (WebGL: cámara, materiales, bosquejo, vista explosionada y el armado paso a paso), `armable.js` (¿se puede armar?), `resiste.js` (¿aguanta el peso?), `fresas.js` (qué fresa, con qué números, y qué no se puede cortar), `plano.js` (el plano cotado en SVG), `lista.js` (qué comprar, cuánto demora), `cuerpos.js` (todo lo que ocupa lugar: las piezas, los extras que la CNC no corta y los herrajes de una muestra), `alcanza.js` (¿sale de lo que tienes en el taller?), `muestras.js` (lo que se ve antes de elegir: cada tipo, material, unión y estilo), `dibujo.js` (el dibujo en líneas, en SVG, de las tarjetas y de cada fresa, el mismo dibujo en números para el PDF, y el dibujo de cerca de un encaje con lo que corta marcado), `adornos.js` (la capa creativa: motivos calados o grabados, y si la fresa los puede hacer; el recorte de cada componente comprado; y el dibujo calcado, puesto en su pieza), `calco.js` (calca un dibujo desde una imagen: de sus puntos a contornos de solo rectas que una fresa puede seguir), `uso.js` (el proyecto como se usa: dónde vive y lo que lleva puesto, para mirarlo en el 3D; nada de eso es de la receta), `vistas.js` (el diseño armado, dibujado desde cuatro lados en una sola hoja, para que la IA mire lo que escribió; sin el 3D), `corte.js` (el acomodo en los paños, los recorridos, los puentes y lo que bloquea), `codigo.js` (escribe el código G para el control de la máquina, Mach3, GRBL, Mach4 o LinuxCNC, y lo vuelve a leer), `vectores.js` (el mismo acomodo en DXF y en SVG, para quien arma el código con otro programa), `lecciones.js` (a qué regla corresponde cada rechazo de un motor, y la cuenta de las que más fallan), `arregla.js` (arregla sola lo que tiene una sola respuesta, sin tocar la forma), `etapas.js` (las etapas de un diseño nuevo, a cuál vuelve cada problema y qué formas se conservan cuando la idea se corrige), `encajes.js` (pone las espigas y las cajas de un boceto, cuando la respuesta es una sola, y cuando le falta una decisión dice los casos, dibuja con lo que elija la IA o la persona y dice qué corta cada manera), `empalmes.js` (parte en dos las piezas largas de un arcade de pie o de un taca taca grande, les pone su cubrejunta y revisa cada empalme), `presupuesto.js` (la cuenta de un presupuesto: lo que se teclea, los montos y el total), `hojas.js` (el PDF del proyecto: el plano de cada pieza y el dibujo de cada paso del armado, en números) y `modelo.js` (el proyecto como sólidos para imprimir en 3D: armado o en piezas acostadas, a escala, y si cabe en la impresora). |
| `bin/presupuesto.py` | La acción `presupuestoGuardar`: recibe la cuenta que sacó la interfaz, revisa cada dato con una lista blanca, vuelve a sumar y, solo si los montos dan el total, deja el PDF en `~/Talla/<proyecto>/`. El presupuesto anterior pasa a la papelera. |
| `bin/hojas.py` | La acción `hojasGuardar`: recibe la receta y lo que armó la interfaz (los planos, los dibujos y los textos), vuelve a medir cada plano contra la receta y, solo si todo cuadra, deja el PDF del proyecto en `~/Talla/<proyecto>/`. No lleva precios. El anterior pasa a la papelera. |
| `bin/hoja_pdf.py` | Un PDF escrito a mano con la biblioteca estándar: texto en Helvetica, líneas, líneas cortadas y figuras rellenas. No sabe nada del presupuesto ni del proyecto: solo cómo se escribe una hoja. |
| `bin/modelo.py` | La acción `modeloGuardar`: recibe el modelo 3D que armó la interfaz, lo revisa con `modelo_revisa.py`, lo escribe en STL y en 3MF, lee de vuelta lo que escribió y, solo si es el mismo modelo, lo deja en `~/Talla/<proyecto>/` con su `LEEME-3D.txt`. No escribe código para ninguna impresora. |
| `bin/modelo_revisa.py` | El revisor del modelo 3D. Revisa cada cuerpo con una lista blanca (un sólido cerrado, con las caras hacia afuera, dentro de los topes) y lee de vuelta el STL y el 3MF. No conoce al que arma el modelo ni importa nada de la app. |
| `herramientas/fresa_para.mjs` | El puente para que `recetas_ejemplo.py` le pregunte la fresa al motor en vez de elegirla por su cuenta. Necesita node; es una herramienta de desarrollo, no la app. |
| `recetas/` | Las recetas de ejemplo. **No se editan a mano**: las calcula `herramientas/recetas_ejemplo.py`. |
| `ejemplos/visor.html`, `ejemplos/plano.html`, `ejemplos/muestras.html` | Bancos de pruebas del visor, de los planos y de las muestras (todas juntas: `?solo=estilos`, `?tipo=repisa`), fuera de la app. No se empaquetan. |

## Cómo funciona

Una **receta** es un JSON de solo datos (`bin/receta_formato.py` lo define y lo valida):

- `material` (tipo, grueso en mm, tamaño de la plancha) y `union` (caja y espiga, ranura y lengüeta, tornillos, clavos…).
- `piezas`: cada una con su `contorno` (comandos tipo SVG: `M`, `L`, `C`, `Q`, `A`, `Z`), sus `huecos` y sus `operaciones`
  (contorno, cajera, ranura, taladro, grabado, avellanado, v-carve), con rangos por campo.
- `adornos` (opcional, dentro de cada pieza): la capa creativa. Cada uno es un motivo (`flor`, `estrella`, `sol`, `circulo`,
  `corazon`, `hoja`, `gota`, `luna`, `rombo`, `hexagono`, o `libre` con su propio contorno), su modo (`calado` atraviesa la
  pieza, `grabado` no), dónde va, de qué tamaño y con qué giro. Son números, no un dibujo, y no llevan fresa. Un adorno no es
  un hueco: a un hueco le llega la espiga de otra pieza, a un adorno no le llega nada.
- `ensamble`: dónde va cada copia (`pos`, `rot`) y hacia dónde se separa al abrirla en el aire (`explota`).
- `armado`: los pasos, en palabras de persona.
- `extras` (opcional): lo que el proyecto lleva y **la CNC no corta**: una barra, un tubo, un listón. Cada uno con su forma,
  de qué es, las medidas de su sección, su largo y cómo se corta (`mano` o `entero`; no existe `cnc`). Va en `ensamble`
  con su id, igual que una pieza, y nunca lleva operaciones. `ui/motor/cuerpos.js` lo vuelve un cuerpo: se dibuja, y
  `armable.js` revisa que pase por su agujero con la misma cuenta de una espiga en su caja. Una forma es distinta: el
  `tablero` (ancho y espesor), un tablero comprado cortado a medida, de hasta 1500 mm de ancho (`MEDIDAS_TABLERO`). Es
  para lo que no cabe en la máquina y no puede llevar juntas: la cancha de un taca taca grande.
- `empalmes` (opcional, solo en los tipos de `EMPALMAN`): las piezas que la app partió en dos. Cada uno dice la pieza
  entera que era (`pieza`), sus dos `partes`, su `cubrejunta`, el eje y el lugar de la junta (`eje`, `en`) y la cara de la
  cubrejunta (`cara`: `dentro` o `fuera`). Lo escribe `ui/motor/empalmes.js`, no la IA (ver «Piezas largas»).
- `componentes` (opcional, dentro de cada pieza): lo que la pieza lleva y **se compra hecho**: un botón, un ventilador,
  un parlante. Cada uno dice cuál es (un id de `COMPONENTES`) y dónde va su centro (`x`, `y`). No trae ninguna medida: el
  recorte lo dibuja `ui/motor/adornos.js` con la medida del fabricante, y desde ahí se corta como un calado (ver
  «Componentes comprados»).
- `calcos` (opcional, dentro de cada pieza): un dibujo exacto que **calcó la persona** (un logo, una silueta). Cada uno
  dice dónde va su centro (`x`, `y`), cuánto mide su lado mayor (`tamano`), cuánto gira (`giro`) y si se graba o se cala
  (`modo`). El dibujo (`contornos`) lo pone la app, nunca la IA, y desde ahí cada contorno se trata como un adorno de
  forma libre (ver «El calco»).
- `para` y `ajuste` (opcionales, solo en un repuesto): para qué es (`marca`, `modelo`, `anio`, `pieza`: texto de la
  persona, cada dato con su tope en `PARA`) y cómo calza (`tipo`: apretado, justo o suelto, y `holgura` en mm, de 0 a 3).
  Los pone la app con lo que anotó la persona, no la IA (ver «Repuestos»). Son opcionales: el formato sigue en la versión 2.

**Todo está en milímetros reales**, nunca normalizado: una pieza de 300 mm mide 300 en el motor y en la pantalla.

`categoria` es **el tipo de objeto** (silla, banco, lámpara, trofeo…) y no es una etiqueta para buscar: de ahí sale cuánto peso
tiene que aguantar. `estilo` es opcional y trae **propiedades**, no un nombre: rango de radio de esquina, cómo son las patas,
cómo se termina el canto, en qué materiales va y si el encaje se ve a propósito (`ESTILOS` en `bin/receta_formato.py`). Las dos
cosas van al pedido de la IA y a la ficha. Las patas de un estilo van solo a los tipos que se paran sobre patas o apoyos
(`APOYO_ESTILO`: un mueble, una caja, una repisa), igual que en la pantalla (la familia de `M.familia`). Cómo se para lo
demás lo dice su ficha (`SE_PARA`: una lámpara de mesa va sobre una base) o la persona. Lo que dice el estilo en una frase
(`dice`) no nombra patas: va a cualquier objeto. Pasó: de una lámpara de mesa mid-century, el pedido decía «patas
inclinadas y finas», y la IA le ponía patas.

Los estilos son catorce (`ESTILOS`): mid-century, japandi, escandinavo, industrial, brutalista, shaker, art déco y rústico,
y desde el 9-dic-2026 otros seis: bauhaus (círculos y rectas, sin adorno), minimalista (cantos rectos, encaje escondido),
orgánico (curvas libres), paramétrico (costillas encajadas en cruz), infantil (todo redondeado, sin puntas) y retro años 80
(ángulos y biseles; su id es `retro`). Cada uno dice su forma con una clave de `FORMAS_ESTILO` (las de los seis nuevos:
`circulos`, `libre`, `costillas`, `sin-puntas` y `angulos`), y esa frase va al pedido con el radio de las esquinas. La
muestra se dibuja con la misma regla (`ESQUINA` y `FORMA` en `ui/motor/muestras.js`): la esquina de cada placa sale del
estilo (medio círculo, curva libre, bisel), y el paramétrico arma un mueble con costillas y dos largueros a media madera
(`deCostillas`), una pantalla con aros calzados en aletas (`deAros`) y una placa con una fila de ranuras (`ranurar`). Tres
estilos traen un aviso en la pantalla, que no bloquea nada (`ESTILO_OJO` en `ui/app/palabras.js`): el orgánico (donde una pieza se
apoya en otra, el canto sigue recto), el paramétrico (son muchas piezas y muchas ranuras) y el infantil (redondear las
puntas no lo hace seguro para un niño: Talla no revisa eso). `pruebas/muestras.mjs` revisa que cada estilo nuevo se dibuje
distinto de todos los demás en cada tipo de objeto y que se reconozca por lo que dice: ni una esquina marcada en el
orgánico y el infantil, solo rectas y arcos en el bauhaus, ninguna curva en el retro, y en el paramétrico que ninguna
costilla ocupe el lugar de un larguero. Lo que no está medido: ningún diseño de una IA de verdad con un estilo nuevo. El
pedido lleva la regla con sus medidas; cuánto se parece lo que llega a la muestra no se sabe.

Los tipos van ordenados por familia (`SECCIONES`: asientos, mesas, dormitorio, guardar, tele y música, luz, pared, adorno, juegos, repuestos y otros). La
familia sirve para encontrar el tipo en la pantalla: en la receta va el tipo. «Mesa» sola no dice si es de comedor, de centro
o de terraza, y cada una mide distinto. Cada tipo tiene su ficha (`TIPOS` en `bin/receta_formato.py`, `M.PERFILES` en
`muestras.js`): lo que mide normalmente, en qué materiales se hace bien, entre cuánto y cuánto conviene la plancha, si cuelga
y si vive a la intemperie. La ficha va al pedido de la IA, y de ella y del estilo sale el material y el grueso que Talla
sugiere (`M.sugiere`). Es criterio de taller, no una medición: avisa (`M.avisos`), no rechaza nada.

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
   familia a la vista es «Repuestos», con la misma frase (`REGLA_REPUESTO`, igual letra por letra en los dos lados).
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

### Las preguntas que se revisan, y por qué no es una sola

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

La capa creativa (pestaña «Creativa»): se elige una pieza, un motivo, si se cala o se graba, y cómo se reparte (uno, fila,
rejilla, corona, esquinas). `adornos.js` marca la zona donde un adorno no toca el borde ni un encaje, lo pone de prueba y lo
revisa: que quede dentro de la zona, que nada quede suelto adentro de un calado, y que la fresa alcance la forma (mide cuánto
de la forma alcanza, no lo supone). `resiste.js` le descuenta lo calado al tablero. Lo puesto es una propuesta: no se guarda
hasta «Guárdalo». La IA también puede proponer adornos en su receta, con la misma lista blanca.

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

Eliminar un proyecto: `recetaEliminar` saca de la lista un proyecto de la persona y lo mueve a la papelera de la app, con la
hora en el nombre. Un ejemplo que viene con Talla no se elimina. Un proyecto bajado de la comunidad se quita igual, y se puede bajar de nuevo. La interfaz ofrece «Deshacer» en el mismo aviso. Guardar un
cambio sobre un proyecto propio (`reemplaza`) hace lo mismo con la versión anterior.

Abrir la carpeta: `carpetaAbrir` es una acción nativa (`escritorio/src/taller.rs`). Recibe el id del proyecto y qué abrir
(`carpeta`, `proyecto`, `presupuesto`, `paquete`, `modelo` o `vectores`), nunca una ruta. La ruta la arma Rust con la misma regla de `bin/codigo.py`: `~/Talla/<proyecto>/`.
Al abrir la carpeta queda marcado el LEEME, que es por donde se empieza. Con `modelo` queda marcada la guía del modelo 3D, y
con `vectores`, la de los DXF y SVG.
El PDF del proyecto y el presupuesto se abren con el lector de PDF del sistema. En la vista previa del navegador no hay carpetas, y la interfaz lo
dice.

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

Pedirle un diseño a la IA: `recetaPedir` arma el pedido con `receta_formato.contrato()` (el formato sale de las mismas
constantes que valida, así no se separan) y una receta de ejemplo, se lo manda a la IA de la persona por la entrada estándar, y
devuelve la receta solo si pasa el formato; hasta dos vueltas, y en la segunda van la receta que mandó y por qué se rechazó
(cada vuelta es un proceso nuevo: la IA no se acuerda de su respuesta). Cuando el pedido ya lleva una receta válida a la vista
(una base o una rechazada), el ejemplo no va: esa receta ya muestra el formato. El pedido lleva además las reglas en que más
fallaron los diseños anteriores (`aprendido`).

Un diseño nuevo va por etapas (`etapa` en `recetaPedir`; `bin/receta_etapas.py`, `ui/motor/etapas.js`). Una corrección sobre
un proyecto que está a la vista («Que tu IA lo corrija», o un cambio del diseño entero aceptado en la conversación) va entera:
con la receta a la vista la IA demora menos de un minuto. Las etapas son cuatro, y
cada una es un pedido chico, un proceso nuevo de la IA y una receta que pasa el formato:

1. **La idea**: qué piezas, de qué medida, dónde va cada una (`pos`, `rot`) y de qué material. La IA manda cada pieza como
   un rectángulo con su ancho, su alto y una frase de cómo será su forma; Talla arma el boceto (`receta_etapas.boceto`), con
   lo que ya eligió la persona por encima de lo que diga la IA. Ya se puede revisar si cabe, si aguanta y si se vuelca.
2. **Las formas**: la silueta de cada pieza, sus aberturas y sus adornos, dentro de su rectángulo de la etapa 1
   (`Et.fueraDelRectangulo`, con `Et.HOLGURA_FORMA` de holgura). Sin encajes todavía. El pedido pide seguir la «forma» que
   dice la idea y redondear las aberturas y los calados, con un radio del diámetro de la fresa o más: sin esas dos
   líneas, Claude dejaba los calados con las esquinas vivas. El pedido dice qué canto va abajo
   en cada pieza de pie (`receta_etapas.arriba`, con la cuenta de `A.puntoGlobal`): sin eso, Claude dibujaba «la base»
   en y = alto, como en un SVG, y la pata quedaba con los pies contra el asiento. El canto que se apoya en otra pieza
   sigue recto: si Talla podía poner los encajes del boceto y con la forma nueva ya no, la etapa vuelve con el lado
   exacto (`Et.apoyosPerdidos`, con `En.apoyos`). Pasó con Claude: el arco de un faldón calado del lado que toca el asiento.
3. **Los encajes**: los pone Talla cuando la respuesta es una sola (`ui/motor/encajes.js`). Sabe tres casos:
   - **En T.** Una pieza cuyo canto recto toca la cara de otra recibe espigas pasantes, y la otra sus cajas con su cajera
     y su alivio. Cada caja queda a `En.LEJOS` mm por lo menos del borde de su pieza.
   - **Una caja para dos espigas.** Dos espigas que llegan al mismo lugar de una pieza, una por cada cara (la pata del
     medio de un banco de tres patas), comparten la caja y miden medio grueso cada una. Las copias de una pieza tienen una
     sola forma: si la espiga de un canto mide medio grueso en una copia, mide eso en todas. Por eso, en las patas de las
     puntas la caja pasante queda llena hasta la mitad y por fuera se ve un rebaje de medio grueso. Dos espigas que
     llegan por la misma cara, o a cajas que se pisan sin calzar, van a la IA.
   - **Un cruce.** Dos piezas en escuadra que se atraviesan (las aletas y los aros de una lámpara, una rejilla de
     divisiones) llevan una media ranura cada una, desde lados opuestos. El ancho es el grueso más `En.HOLGURA` (0, como
     una caja), el fondo llega a la mitad del cruce y la ranura sigue hasta la orilla de su pieza. Hacia dónde abre cada
     una sale de tres reglas, en orden: una pieza cuyos cruces van todos en la misma dirección entra deslizando, y todas
     sus ranuras abren hacia el mismo lado; de las dos maneras que quedan, la que corta menos más allá del cruce (hasta
     `En.SOBRA`, la mitad del cruce: más que eso parte la pieza); si cortan lo mismo, la primera pieza de la receta que
     entra deslizando abre hacia +y de su propio dibujo (o +x, si el cruce va de lado), y así las copias giradas de una
     pieza eligen todas lo mismo. El contorno o el hueco donde se abre la ranura lleva alivio de hueso de perro. Los cruces se
     miden con las curvas leídas a `En.FINO` mm, y las copias de una pieza tienen que recibir las mismas ranuras, con
     `En.IGUAL` mm de margen.

   Todas o ninguna: si dos piezas se cruzan en ángulo, dos veces o lejos de sus orillas, si dos piezas que se cruzan se
   cruzan las dos con otras en más de una dirección, si en un apoyo no cabe una espiga lejos de sus puntas (`En.PUNTA`, o
   el grueso), si las copias de una pieza no reciben lo mismo o si la unión no es de las que sabe (`En.CON_ESPIGA`), no
   pone nada y la etapa va a la IA, con el porqué a la vista. Cada frase de un cruce dice «se cruzan»: así
   `Et.apoyosPerdidos` sabe que no se le cobra a las formas. Con una unión que no corta encajes (`En.SIN_ENCAJE`: pegado,
   clavo, tornillo, tarugo) no hay nada que poner. Lo que pone pasa `armable.js` como todo, y después de un cruce
   `encajes.js` revisa con `A.sePisan` que las dos piezas ya no ocupen el mismo lugar. La lámpara que se midió el
   9-dic-2026 (ocho aletas, tres aros y dos crucetas) sigue yendo a la IA: cada cruceta cruza dos veces un aro y se cruza
   con la otra. Sin las crucetas, Talla pone sus 24 medias ranuras en 0,3 a 0,5 s (medido el 9-dic-2026 en un Mac
   cargado). Antes demoraba 1,5 a 2 s, y casi todo era `A.sePisan`, que corre antes y después de abrir las ranuras: ahora
   va con el índice de cada contorno (`G.dentroDe`) y responde lo mismo, punto por punto (`pruebas/recetas.mjs`).

   Cuando lo que falta es una decisión y Talla sabe dibujar las maneras, la IA elige y Talla dibuja (desde el
   9-dic-2026). `En.poner` devuelve entonces `casos`, de tres tipos (`En.CASOS`, con su espejo `CASOS` en
   `bin/receta_etapas.py`):
   - **cruce**: dos piezas que se cruzan en más de un lugar. Maneras: `muesca` (una entra de canto sobre la otra: lleva
     una muesca por cruce, de a lo más `En.MUESCA` de su alto ahí, y la otra una ranura por cruce, desde su orilla de
     afuera o desde la de adentro) y `ranura` (una media ranura en cada una, en uno de los cruces, si con esas dos dejan
     de pisarse en todos).
   - **apoyo**: un canto que se apoya en otra pieza donde no cabe una espiga de las de siempre. Maneras: `espiga-corta`
     (una espiga de `En.ESPIGA_CORTA` mm o más, a `En.PUNTA_CORTA` mm de cada punta del apoyo) y `sin-encaje` (solo si
     las dos piezas ya tienen otra unión).
   - **copias**: las copias de una pieza que no reciben las mismas ranuras. Manera: `separar` (cada grupo de copias
     iguales pasa a ser una pieza, `<id>-2`, `<id>-3`…, en el mismo lugar, y los pasos del armado las nombran).

   La interfaz manda los casos en `casos` de `recetaPedir` (`En.paraPedir`: de cada manera, solo sus medidas; ningún
   contorno). `bin/receta.py` los revisa de nuevo (`casos_de`) y arma el pedido (`pedido_decisiones`): las piezas sin su
   dibujo, los casos y las maneras, en palabras. Lleva el material y la unión (`ELEGIDO_DE_DECISIONES`), y no lleva la
   fresa ni las lecciones. La IA responde `{"decisiones": [{"caso", "piezas", "opcion"}]}`: la letra de una manera de ese
   caso, o «ninguna» (`En.NINGUNA`). `decisiones_de` rechaza cualquier otro campo. De ahí no sale ninguna receta: la
   interfaz dibuja con `En.poner(receta, decisiones)`, todas o ninguna, y lo dibujado pasa las revisiones de siempre.
   La etapa va a la IA con las piezas enteras (`pedido_encajes`), como antes, en estos casos: la IA responde «ninguna»;
   su respuesta no sirve en dos vueltas; con ella no se puede dibujar; lo dibujado no pasa una revisión; o Talla no sabe
   dibujar ninguna manera (dos piezas que se cruzan en ángulo, el banco con la pata que atraviesa el asiento, una muesca
   de más de la mitad del alto, o más de `En.CASOS_MAX` casos). La espera dice quién hizo la etapa: «Tu IA decidió cómo
   iban, y los dibujó Talla». La lámpara de las dos crucetas va ahora por este camino, con tres decisiones (medido en
   «La espera»).

   Cómo encajan (desde el 9-dic-2026): cuando en los encajes hubo casos, la propuesta trae un bloque con cada caso y sus
   maneras dibujadas en las piezas de ese diseño, cuál va y cuál eligió la IA (`comoEncajan` en `ui/app/encajes.js`).
   `En.poner` devuelve `vistos`: los casos que resolvió, cada uno con la manera usada. `terminarEtapas` los guarda al
   lado de la propuesta (`encajesDe`), con la receta que dejaron las formas; la receta no lleva nada de esto. Para
   dibujar una manera, la interfaz llama a `En.poner` con esa manera y las demás como van, toma `En.recorte` (la
   receta con solo las piezas del caso) y la dibuja con `TallaDibujo.svg`, con las piezas separadas. `En.propio` dice
   qué corta cada manera: los tramos que la pieza sin encajes no trae y que no cortan todas las demás maneras, tramo
   por tramo, a `En.CALCA` (0,2 mm), con un índice por celdas de `En.CELDA` (8 mm). Eso va con línea gruesa (`marcas`)
   y sobre eso se cierra el cuadro (`foco`, `forma`): se ve el encaje de cerca, no el mueble entero. Los contornos de
   esas tarjetas se dibujan con menos puntos (`fino`, `D.aligerar`), sin apartarse más de 0,05 mm (`MANERA_FINO`).
   Un caso con una sola manera se muestra y no se elige. Si la persona marca otra manera y aprieta «Usa estas
   maneras», `usarManeras` dibuja con `En.poner(base, decisiones)` y el diseño sigue desde la etapa de los encajes
   con `quien: "tu"`: pasa `TallaArregla` y `revisarDisenio` como toda etapa, y a la IA se le pide solo el armado. Si
   con esas maneras no se puede dibujar, o lo dibujado deja algo pendiente en los encajes, no cambia nada, no se le
   pide nada a la IA y el bloque dice por qué (`manerasNoCalzan`). El diseño nuevo llega como una propuesta más, con
   su paso atrás, y dice «Los encajes: elegiste tú, y Talla dibujó». No traen el bloque un diseño de ejemplo (la
   vista previa), uno cuyos encajes puso Talla sola ni uno que la IA dibujó con las piezas enteras.

   Lo medido de «Cómo encajan» el 9-dic-2026, con el banco de tres patas (1 caso) y la lámpara de crucetas (3 casos).
   Sin navegador, armar todas las tarjetas demora 0,2 s en el banco y 2,9 s en la lámpara: casi todo son tres
   `En.poner` de 0,8 a 0,9 s. `En.propio` demoraba 2,1 a 2,9 s por caso en la lámpara y con el índice demora 0,1 s;
   responde lo mismo (`pruebas/etapas.mjs` lo compara tramo por tramo con su propia cuenta, sin índice). Cada tarjeta
   pesaba 0,6 a 1,2 MB de SVG (5.000 a 11.700 trazos), también en el banco, por sus esquinas redondeadas; con `fino`
   pesa 43 a 82 KB (392 a 681 trazos) y mira el mismo cuadro. En un Chromium sin tarjeta de video y con el Mac
   cargado, abrir el bloque demoró 1,1 a 2,5 s en el banco y 4,3 a 10 s en la lámpara, y «Usa estas maneras», 1,9 a
   2,5 s y 7 a 14 s antes de pedir el armado (casi todo es la revisión del diseño, la de cualquier etapa). En ese
   navegador, cada repintado con una propuesta en pantalla deja el hilo ocupado 0,6 a 2,3 s aunque el bloque no se
   abra: no es de este bloque. Lo que no está medido: la app de escritorio, y una IA de verdad escribiendo el armado
   después de un cambio de manera (es el pedido del armado de siempre). `pruebas/interfaz/encajes.mjs` recorre el bloque con
   el banco de un apoyo corto, en español y en inglés a 390 px; los cruces y las copias se miraron a mano.
4. **El armado**: los pasos, nombrando todas las piezas. No toca las piezas.

Entre las formas y los encajes, la IA mira el dibujo de lo que lleva diseñado y corrige lo que ve mal (ver «La mirada»).

Cada etapa que llega pasa por `TallaArregla` y `revisarDisenio`, igual que una receta entera. `Et.repartir` decide de qué
etapa es cada problema, por su lección (`Et.LECCIONES_DE`, con su espejo `LECCIONES_DE` en `bin/receta_etapas.py`): una
pieza que no cabe es de la idea, una caja sin espiga es de los encajes. Un problema de una etapa que todavía no se hace no
se cobra. Una etapa con algo pendiente vuelve sola a la IA una vez (`Et.REPITE`), con lo que falta y su respuesta anterior;
de dos versiones queda la que tiene menos pendientes. Cuando las formas o los encajes se repiten, la IA manda solo las piezas
que corrige y las demás quedan como estaban (`sobre` en `bin/receta.py`): no se dibujan de nuevo. Si lo que falta es de una etapa anterior, se vuelve a esa etapa una
vez por diseño (`Et.VUELVE`) y lo de después se hace de nuevo. Después decide la persona: «Prueba esta etapa de nuevo»,
«Sigue con lo que hay» (lo pendiente no detiene las que vienen, y sigue pendiente en el diseño) o «Míralo así» (el diseño
llega como propuesta, con las etapas que le faltan en lo que le falta: un boceto pasa las revisiones y no está listo). Si
ni la idea llega, es un pedido que no llegó, como siempre. La espera muestra las cuatro etapas: cuál va, quién hizo cada
una y cuánto demoró, y dónde se detuvo y por qué. Una etapa que llega tarde (la persona ya miró o pidió otra cosa) no se mete.

Lo elegido va solo a la etapa que lo usa (`ELEGIDO_DE` en `bin/receta.py`): la idea no lleva la fresa y el armado no lleva el
material. Las lecciones también (`LECCIONES_DE`). Lo de la persona va siempre entre `<<<` y `>>>`, en todas las etapas.

Las fotos de referencia (`fotos` en `recetaPedir`, opcional): en el último paso de la mesa la persona puede sumar hasta
`MAX_FOTOS` (4) fotos de algo que le gusta, para que su IA se acerque a esa forma: el mismo objeto desde otros lados, o un
detalle. Van en un solo texto, cada una en base64 y separadas por coma; el patrón de `app.json` deja pasar a lo más cuatro, y
`FOTOS_MAX` en `ui/app/etapas.js` es su espejo. La interfaz vuelve a dibujar cada una en un lienzo, con los topes de publicar (1600
px de lado y 450 KB), y con eso pierde lo que la cámara le guarda adentro. La misma foto dos veces no se suma. `bin/receta.py`
limpia cada una otra vez con `foto_formato.limpiar`: si una no sirve, o si son más de cuatro, responde «Esa foto no sirve.»
(el detalle dice cuál) y no llama a la IA. Mientras dura el pedido las deja en una carpeta temporal propia y la borra al
terminar: no quedan en el proyecto ni en la carpeta de datos. Van solo a la idea y a las formas (`ETAPAS_CON_FOTO`, con su
espejo `FOTO_ETAPAS` en `ui/app/etapas.js`), y a una corrección entera cuando las trae; «Que tu IA lo corrija» no las manda. El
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
(`BASADO_EN` y `basado_en` en `bin/proyecto_formato.py`, con su espejo `BASADO_EN` en `ui/app/palabras.js`). Lo dicen la ficha, el
diálogo de publicar (que avisa que lo que se copia también se publica) y la galería. El paquete lleva la marca `replica`
tal como la puso Talla, y el resumen del índice también (`RESUMEN`): la galería dice el aviso sin bajar la receta. Talla
todavía no revisa que el diseño mida lo del original: se lo pide a la IA.

Lo medido: Claude Code de verdad, con `--tools WebSearch` y una pregunta de prueba, respondió en unos 13 s y no pudo
listar archivos. Lo que no está medido: la búsqueda de las medidas de un producto de verdad, cuántas veces acierta, cuánto
se parece el diseño al original, y Codex de verdad (no está instalado en el Mac donde se probó).

Conversar con tu IA (`recetaConversar` y `recetaCambiar`; `bin/receta_charla.py`): con un diseño a la vista, la persona no
pide un diseño nuevo. Conversa con su IA, como con un diseñador. Elige una o varias piezas en la lista o tocándolas en el
3D (`visor.fijar` las deja encendidas, y se sabe qué copia se tocó), o pregunta por el diseño entero. Varias piezas van
juntas en la pregunta (`piezas`, hasta `MAX_ELEGIDAS`, 20): las patas de un banco son varias piezas, y lo que importa es
si aguantan entre todas. Son dos pasos, y el primero nunca cambia nada:

1. **Conversar.** La IA responde con palabras y con sus razones. Si de ahí sale que conviene cambiar algo, propone una
   lista corta de cambios (hasta `MAX_CAMBIOS`, 8). Cada cambio dice por qué (`porque`, obligatorio: un cambio sin razón
   vuelve a la IA) y qué piezas toca, o que toca el diseño entero (`todo`). El pedido le dice que defienda una pieza que
   tiene razón de ser en vez de quitarla, y que si la pregunta se responde sin cambiar nada, no proponga nada: a la
   persona no le gusta que se hagan cosas por nada. Un cambio del diseño entero puede traer otro material y grueso
   (`material`) u otra unión (`union`), con su razón. `respuesta_de` deja pasar solo `respuesta` y `cambios`: una receta
   en la respuesta es un error, y vuelve a la IA. La pantalla pregunta «¿Quieres hacer estos cambios?», con cada cambio
   marcado, su porqué y las piezas que toca. Un cambio de material dice si Talla tiene una fresa para él
   (`TallaFresas.paraProyecto`) y si está en el taller (config `tengo`, que también va en la pregunta). Si no está, no se
   marca hasta que la persona dice «Lo voy a comprar»; «No lo tengo» no pide nada a la IA: lo sabe en la próxima pregunta
   (`TENGO_EN_PALABRAS`).
2. **Cambiar**, solo con un sí, y solo los cambios marcados. La IA manda solo las piezas que nombran esos cambios
   (`pedido_cambios`), y `juntar_cambios` las pone sobre el diseño de ahora: las demás piezas, sus copias en el ensamble
   y sus datos quedan iguales, byte por byte (`fuera_de`). Lo que la IA manda de otra pieza no entra, y la respuesta
   vuelve a la IA con el porqué. Un cambio `todo` va como una corrección entera (`recetaPedir` con `base`), y la pantalla
   lo dice antes del sí («Rehace el diseño entero»). Con otro material, el pedido lleva ese material, su grueso y la fresa
   que elige Talla para él (`material_de_todo`), no los de antes. Lo que llega pasa por `TallaArregla`, `revisarDisenio` y
   `anotarLecciones`, igual que una corrección, llega como propuesta y se deshace con un paso.

La IA no se acuerda de nada: cada vuelta es un proceso nuevo. Cada pedido lleva la receta, las piezas elegidas con su copia,
lo que le falta para cortarse (`motivos`) y lo conversado: los últimos `MAX_TURNOS` (12) turnos, hasta `MAX_CHARLA`
(40.000) letras, con su espejo `CHARLA` en `ui/app/conversar.js` y los topes de `app.json` (`LoMismoEnLosDosLados`). Lo que
escribe la persona va entre `<<<` y `>>>`. Lo que respondió la IA antes va como datos. La respuesta de la IA es texto de
afuera: en la pantalla va con `esc()` y `data-sin-traducir`. «No» deja los cambios anotados y no hace nada. La
conversación no se guarda: vive en la interfaz mientras la app está abierta, una por proyecto, y no entra a `aprendido`.
Si los cambios llegan con algo pendiente que el diseño de antes no tenía, vuelven solos a la IA una vez
(`recetaCambiar` con `rechazada` y `motivos`), sobre el mismo diseño de antes: la corrección también toca solo esas
piezas. De las dos vueltas queda la que tiene menos pendientes; si la segunda no llega, queda la primera.
Medido con Claude (Opus, modelo y esfuerzo de siempre) el 9-dic-2026, con la lámpara de cúpula: una pregunta sobre los
nervios demoró 191 s y respondió con cuatro cambios, sin tocar el diseño; el cambio «colgar del aro» demoró 77 s y tocó
solo el aro, pero sus tres agujeros de 3 mm en acrílico de 3 se leyeron como cajas sin espiga, y puso un taladro que la
fresa O-flute no hace. De ahí la vuelta automática, que todavía no se midió con una IA de verdad.
Estos dos pasos nacieron de dos preguntas escritas en el cuadro de corrección, que rehicieron un diseño entero.

Cuando una receta entera llega (`recetaPedida` en `ui/app/respuestas.js`, una corrección), pasan cuatro cosas, en este orden:

1. `TallaArregla.arreglar` arregla lo que tiene una sola respuesta: la fresa y la pasada, la profundidad de los cortes que
   atraviesan, el alivio de las cajas, los puentes y el número de los pasos. Nunca cambia un contorno, un hueco ni el
   ensamble, y cada arreglo se le dice a la persona.
2. `revisarDisenio` la pasa por los motores: ¿se arma?, ¿aguanta?, ¿se puede cortar?, ¿los adornos?, ¿sale de lo que hay?,
   ¿pasa a código?
3. `anotarLecciones` suma a la config `aprendido` la regla de cada rechazo.
4. Si algo bloquea, el diseño vuelve solo a la IA, una vez: la interfaz manda el mismo pedido con `rechazada` (la receta ya
   arreglada) y `motivos` (una frase en castellano por problema, hasta veinte, cada una en una línea). La pantalla de espera
   lo dice. De las dos versiones queda la que tiene menos problemas.

**Un diseño que llegó no se bota.** Se dibuja siempre como propuesta. Si le falta algo, la lista va a la vista con tres
salidas: «Que tu IA lo corrija» (otra vuelta, que pide la persona; si no queda mejor, sigue el diseño que estaba), «Guárdalo
como borrador» y «Quita este diseño». Un borrador se abre, se mira y se corrige, y la pantalla dice que es un borrador. Lo
que no se puede con algo pendiente es guardar su código: la pestaña «Corte» muestra qué falta y deja el botón apagado. Nada
toca el disco hasta que la persona aprieta «Guárdalo» (`recetaGuardar`, que valida el formato de nuevo). «Quita este diseño»
deshace un cambio de la IA por vez. Esta regla nació de un diseño de varios minutos que se perdió: la app pidió una fresa de
6 mm para encajes de 5 y después rechazó el resultado, sin salida.

Lo que Talla aprende (`ui/motor/lecciones.js`): cada frase de rechazo de un motor corresponde a una lección (`L.LECCIONES`,
23 hoy; las mismas de `LECCIONES` en `bin/receta_formato.py`). La config `aprendido` guarda `regla:veces` y nada más. Al
pedido van las `L.CUANTAS` (5) que más fallaron, cada una escrita como regla con los números de los motores. En Ajustes se
ven y se olvidan. `pruebas/lecciones.mjs` lee las frases de los siete motores y falla si una no tiene lección ni está en
`L.SIN_LECCION`.

El aprendizaje de la comunidad (`bin/aprendizaje_formato.py`, repo público `talla-app/talla-catalogo`): un archivo,
`aprendizaje/reglas.json`, con cuántas veces falló cada regla y con qué tipo de objeto. Son nombres y números: el formato
rechaza cualquier texto. Viene apagado (config `comunidad`). Conectarse baja el archivo con la pieza «catalogo» (solo
`raw.githubusercontent.com`, con huella) y no manda nada. Con eso, al pedido van además hasta `CUANTAS` (3) reglas de la
comunidad: primero las del tipo de objeto elegido, solo las que esta app conoce y solo desde `MINIMO` (4) veces. De afuera
llega **cuál** regla decir; el texto es siempre el de `LECCIONES`. Compartir es otro paso: la app anota las cuentas por tipo
(config `aprendido_tipos`, `tipo.regla:veces`), muestra el texto exacto de lo que falta compartir (`L.porCompartir`, contra
la config `compartido`) y `comunidadCompartir` abre en el navegador un formulario de GitHub ya lleno. Lo envía la persona,
con su cuenta, y queda público a su nombre. En el repo del catálogo, un workflow lee esa línea, deja entrar solo los nombres
que Talla conoce (`herramientas/conocidos.py` los escribe), suma a lo más `TOPE_POR_APORTE` (3) por par y cierra el aviso.
Como `MINIMO` es más que ese tope, un solo aporte no llega al pedido de los demás.

Publicar un proyecto («Publícalo», en la ficha): solo un proyecto de la persona, guardado y sin nada pendiente. La persona
elige una foto y la interfaz la vuelve a dibujar en un lienzo, a lo más de 1600 px de lado y 450 KB, más una foto chica de
640 px y 120 KB: con eso la foto pierde lo que la cámara le guarda adentro (dónde y cuándo se tomó, con qué teléfono).
`proyectoPublicar` (`bin/publicar.py`) la limpia otra vez (`bin/foto_formato.py` arma el JPEG de nuevo y deja solo la
imagen) y escribe `~/Talla/<proyecto>/<proyecto>-talla.zip` (`bin/paquete.py`): la receta sin «autor», la foto y la foto
chica. Nada más del computador entra al paquete. Después, con un clic de la persona, `carpetaAbrir` muestra el paquete y
`comunidadPublicar` abre en el navegador un formulario de GitHub vacío. El archivo lo arrastra y lo envía la persona, con
su cuenta: queda público, a su nombre, con licencia CC BY 4.0. En el repo del catálogo, un workflow baja el adjunto, lo
lee con el mismo `paquete.py`, pone en «autor» la cuenta que envió el formulario y deja el proyecto en un pull request.
Los planos no van en el paquete: el catálogo dibuja el plano cotado de cada pieza desde la receta, con copias de
`ui/motor/geometria.js`, `adornos.js` y `plano.js`, y quedan en la página del proyecto junto a la foto. Uno dibuja (node) y
otro revisa (Python lee cada SVG con una lista blanca).
Lo junta una persona, después de mirar la foto y el texto. En la vista previa del navegador no se arma el paquete, y la
pantalla lo dice.

Los proyectos de la comunidad («Mira los de la comunidad»): la galería usa la pieza «catalogo» con dos tipos más.
`proyectos` (validador `bin/proyecto_formato.py`): el índice lleva un resumen de cada uno y la receta entera se baja solo
del que la persona elige; queda en `comunidad/`, dentro de la carpeta de datos, y `recetasListar` lo muestra con origen
`comunidad` y su autor. `fotos` (validador `bin/foto_formato.py`): la foto chica viaja como base64 dentro de un JSON, con
su huella, y la interfaz la muestra en un `data:` (la CSP no cambia). Si la persona no se conectó en Ajustes (config
`comunidad`), la galería pregunta antes de bajar la lista. Un proyecto bajado pasa las mismas revisiones que uno propio
antes de dar su código, se puede quitar, y no se publica de nuevo. Un proyecto propio y uno bajado con el mismo nombre de
archivo no pueden estar a la vez: la galería lo dice y no baja.

La espera: un diseño de verdad demora minutos, no segundos. Medido con Claude (Opus, esfuerzo alto) el 8 y 9-dic-2026:

| Pedido | Segundos | Tokens de salida |
|---|---|---|
| Un diseño nuevo entero, de una vez (7 pedidos) | 309 a 841; uno no respondió | 26.000 a 64.000 |
| Una corrección con la receta a la vista | ~53 | ~6.000 |
| Etapa 1, la idea (con esfuerzo «low») | 28 a 95 (con el esfuerzo alto: 113 a 188) | 1.700 a 3.700 (alto: 7.000 a 14.000) |
| Etapa 2, las formas (con esfuerzo «medium») | 48 a 77 en un banco; 120 a 370 en una lámpara curva (con el esfuerzo alto: 66 a 106 y 223 a 324, y un pedido que no respondió en 900 s) | 3.200 a 28.500 (alto: 4.200 a 64.000) |
| Las formas que se repiten, corrigiendo una sola pieza de cuatro | 12 y 21 | 500 a 1.200 |
| Etapa 3, los encajes, cuando van a la IA | 300 a 442 en un banco, y quedaron cajas sin espiga; en una lámpara, más de 900 | 25.000 a 64.000 |
| Etapa 3, los encajes, cuando la IA solo decide y Talla dibuja | 5 a 57 | 90 a 3.850 |
| Etapa 4, el armado (con Sonnet y esfuerzo «medium») | 24 a 45 (con el esfuerzo alto: 51 a 96; con Opus: 112 a 197) | 1.800 a 2.900 (alto: 4.000 a 7.300) |
| La mirada, entre las formas y los encajes (12-dic-2026, tres diseños de prueba) | 34 a 66 (con esfuerzo «low»: 18 a 22) | 1.800 a 4.000 («low»: 570 a 750) |
| Las formas después de corregir la idea, con 4 de 5 piezas conservadas (13-dic-2026, una lámpara de prueba) | 8 (las cinco de nuevo: 36) | sin dato |

Un diseño por etapas no demora menos en total que uno entero: lo que cambia es que cada etapa se ve, se revisa y se repite
sola. Lo caro son los encajes: cuando los pone Talla demoran menos de un segundo, y cuando le falta una decisión la IA
elige en 5 a 57 s y Talla dibuja en 0,1 a 1,2 s. Cada etapa va con su modelo (`MODELOS` en
`bin/receta_etapas.py`, con lo que se midió de cada uno): hoy solo el armado baja a Sonnet, porque Haiku y Sonnet dejaron
formas con problemas y una idea que no aguantaba. Y cada etapa va con su esfuerzo (`ESFUERZOS`, con `esfuerzo_para`; la
pieza «ia» lo pasa como `--effort` a Claude): hoy la idea baja a «low», porque pide rectángulos, y las formas y el armado a «medium».
Medido el 9-dic-2026 con Opus (`claude-opus-5`), la misma entrada de la idea y el entorno limpio de la app, dos veces cada
caso:

| Caso | Antes (esfuerzo alto de la configuración) | Después (`--effort low`) |
|---|---|---|
| Banco nórdico, terciado 15, caja y espiga | 113 s (2 vueltas de formato) y 178 s; 8.000 y 12.900 tokens | 33 y 55 s; 1.800 y 3.700 tokens |
| Lámpara de techo mid-century, acrílico 3, a presión | 151 y 141 s; 10.500 y 10.900 tokens | 54 y 50 s; 3.500 y 3.700 tokens |

Las ocho pasaron el formato sin ningún problema de la idea (ni de otra etapa, en el boceto). Una medición anterior, con la
misma entrada, dio 28 y 95 s con «low» contra 120 y 172 s. Lo que esto no mide es si las etapas siguientes salen igual de
bien con una idea hecha con menos esfuerzo; en la segunda vuelta, el banco con «low» llegó con tres patas, y ahí Talla
no ponía los encajes (también pasó con el esfuerzo alto; desde el 9-dic-2026 los pone, con una caja para dos espigas). Dentro de una sesión de Claude Code el entorno trae
`CLAUDE_EFFORT`, que un `claude -p` hijo recibe: para medir lo que vive la app, mide con un entorno limpio. Codex y Gemini
van con su modelo y su esfuerzo de siempre: no están medidos. Si el modelo o el esfuerzo de una etapa no responde, se
pregunta otra vez con el de siempre.

El esfuerzo de las formas y del armado, medido el 9-dic-2026 con la misma entrada y el entorno limpio (el banco de tres
patas y la lámpara de acrílico; las formas con Opus, el armado con Sonnet):

| Etapa | Esfuerzo alto (el de la configuración) | «medium» | «low» |
|---|---|---|---|
| Armado, banco | 69 s | 24, 36 y 41 s | 15, 15, 16 y 17 s |
| Armado, lámpara | 96 s | 28, 35 y 45 s | 14, 15, 16 y 17 s |
| Formas, banco | 66, 82 y 106 s | 48, 56, 61 y 74 s | 24 s |
| Formas, lámpara | 223, 324 y 324 s; un cuarto pedido no respondió en 900 s (64.000 tokens) | 112, 119, 150, 174 y 189 s | 52 s |
| Formas, banco, con las dos líneas de terminación en el pedido | sin medir | 48, 75 y 77 s | sin medir |
| Formas, lámpara, con las dos líneas de terminación en el pedido | sin medir | 120, 173, 217 y 370 s | sin medir |

Todas las que llegaron pasaron el formato, y las revisiones de los motores salvo una (abajo). La diferencia está en lo
que ninguna revisión mira. En el armado,
los seis pedidos con «medium» traen los pasos en orden y las uniones bien dichas; con «low», 3 de 8 traen un error
(encolar después de armar, un faldón que entra en el travesaño, 11 ranuras donde hay 10). En las formas, con «low» el
dibujo pierde terminación: quedan esquinas vivas donde la idea pedía un radio (una esquina viva: un giro de más de 40° en
un punto del contorno o de un hueco). Con «medium» solo, la lámpara demora la mitad, pero el dibujo sale más simple:
los calados del cubo con esquinas vivas en 5 de 5 (con el esfuerzo alto, en 2 de 3) y el canto curvo de la lama casi recto
en 2 de 5 (con el alto, en ninguno). Con «medium» y dos líneas más en el pedido (`pedido_formas`: seguir la «forma» que
dice la idea, y redondear las aberturas y los calados), los calados salen redondeados en 4 de 4 y la lama con su curva.
Demora en promedio 220 s en la lámpara, contra 290 s con el esfuerzo alto sin contar el pedido que no respondió, y 67 s
en el banco contra 85 s. Así quedó (`ESFUERZOS`). Un banco de esos tres llegó con un problema de las formas: el arco de
la pata le quitó el apoyo al travesaño. En los otros 23 pedidos de formas de ese día no pasó. Lo que no está medido: esas
dos líneas con el esfuerzo alto, y con Codex o Gemini, que reciben el mismo pedido con su esfuerzo de siempre.

Los encajes por decisiones, medidos el 9-dic-2026 con Opus (`claude-opus-5`), el esfuerzo alto de la configuración y el
entorno limpio de la app. La entrada es la misma antes y después: la receta que dejó la etapa de las formas en un diseño
de verdad. «Antes»: la IA dibuja las piezas enteras (`pedido_encajes`). «Después»: la IA responde las decisiones
(`pedido_decisiones`) y Talla dibuja. El «después» se midió dos veces en las dos primeras entradas y una vez en la tercera:

| Entrada | Antes | Después |
|---|---|---|
| Banco de tres patas con un faldón que toca el asiento en poco largo (1 caso: un apoyo) | 347 s y 27.700 tokens; quedaron 9 cajas sin espiga y dos piezas que se pisan | 14 y 10 s; 740 y 410 tokens |
| Lámpara de ocho aletas, tres aros y dos crucetas (3 casos: dos cruces y las copias) | sin respuesta en 902 s (64.000 tokens) | 57 y 21 s; 3.850 y 1.130 tokens |
| Lámpara de diez lamas (1 caso: un apoyo con una sola manera) | sin respuesta en 1.253 s (dos intentos: 36.000 y 64.000 tokens) | 5 s; 90 tokens |
| Banco con la pata que atraviesa el asiento (ningún caso) | 373 s y 27.300 tokens, sin nada pendiente | lo mismo: va con las piezas enteras |

En los cinco pedidos del «después» la IA respondió en la primera vuelta y Talla dibujó en 0,1 a 1,2 s. Lo dibujado pasó
`armable.js`, `A.sePisan`, `fresas.js` y `corte.js` sin nada pendiente: el banco, con 6 espigas y ese apoyo sin encaje;
la lámpara de crucetas, con 29 medias ranuras y 4 espigas, y la cruceta separada en dos piezas; la de lamas, con 30
medias ranuras y una espiga corta. El pedido pesa de 4.500 a 5.300 tokens de entrada, y va con el modelo y el esfuerzo de
siempre de la persona. Lo que no está medido: el pedido con otro modelo o con menos esfuerzo, con Codex o con Gemini; si
la manera que elige la IA es la mejor para armar (ningún motor revisa que una pieza pueda entrar deslizando en su
lugar); y una muesca o una espiga corta cortadas en una máquina. El «antes» de la lámpara de lamas se midió con la
cuenta cerca de su límite de uso: puede no ser lo que demora.

Lo que se midió ese día y no sirvió: las formas pieza por pieza, un pedido por pieza y todos a la vez, con el esfuerzo
alto. En el banco la pieza más lenta demoró 41 s contra 66 s de la etapa entera, con 48% más de tokens. En la lámpara
demoró más que la etapa entera (532 s contra 324 s, por una sola pieza, la lama, con 41.000 tokens), y un aro se salió de
su rectángulo. Y el armado al mismo tiempo que las formas, con la idea a la vista en vez de la receta terminada: demora
38 y 58 s, pero cuando los encajes los pone la IA los pasos nombran uniones que no son las de la receta.
`ESPERA` es de 900 s por vuelta, y una etapa es una vuelta; el `limite` de `recetaPedir` en `app.json` da para todas las
vueltas (`pruebas/test_ia.py` y `pruebas/test_conversar.py` lo revisan). Son techos, no lo que demora. Con 180 s la app se rendía antes de que la IA
terminara. Ninguna prueba mide esto: las pruebas usan la IA falsa. Si cambias el pedido, un modelo o un esfuerzo, mídelo
con una IA de verdad, con la misma entrada para cada modelo.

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

Antes de diseñar, la IA pregunta (`recetaPreguntas`; `pedido_preguntas` y `preguntas_de` en `bin/receta_charla.py`). Al
apretar «Diséñalo», la IA lee el pedido y lo elegido, y responde hasta `MAX_PREGUNTAS` (3) decisiones de forma que ninguno de
los dos dice: cómo se para o de dónde se cuelga, dónde va lo que sostiene o ilumina, cuántas partes tiene. Cada pregunta con
hasta 4 opciones; la persona elige una, escribe con sus palabras, o las dos cosas. Lo respondido va al final de su pedido
(«Lo que respondí a tus preguntas:»), dentro del mismo tope y entre `<<<` y `>>>`, y de ahí a todas las etapas. Sin
preguntas, el diseño parte de una. «Diseña sin preguntas» y «Diseña sin responder» piden con lo escrito. Va con el modelo y
el esfuerzo de la idea. De aquí no sale ninguna receta, y nada se guarda. Nació de una lámpara de mesa que llegó con patas:
nadie le preguntó a la persona cómo se paraba.
Medido con Claude (Opus, esfuerzo «low») el 9-dic-2026, una vez por caso y con el entorno limpio de la app. Una lámpara de
mesa mid-century, con el pedido «Una lámpara de mesa mid-century, de terciado de 6 mm, a presión»: 8,4 s, una vuelta, tres
preguntas (cómo se para, de qué alto, por dónde sale la luz), cada una con 3 o 4 opciones. La primera ofrecía una base, tres
patas, un pie o colgarla. Un banco japandi con medidas, patas y repisa ya dichas: 7,0 s, tres preguntas (a qué altura va la
repisa, qué fondo, si la repisa va dividida). La del fondo pregunta una medida que la ficha trae: el pedido dice que no, y
Claude la hizo igual, con opciones dentro de lo usual. Lo que no está medido: Codex y Gemini, y si el diseño sale mejor con
lo respondido. En la vista previa del navegador no hay IA: llega un diseño de ejemplo, y la pantalla lo dice.

Diseñar con lo que tienes: en el paso del material se anotan las tablas y los retazos, y las barras, tubos y listones con
cómo se pueden cortar (a mano, o no se puede y van enteros). Queda en la config (`tengo`), va al pedido como datos validados
contra el formato, nunca como texto libre, y la propuesta se revisa con `alcanza.js` antes de mostrarse. Un proyecto es de un
solo material y un solo grueso: si hay tablas distintas, se elige con cuáles.

La superficie de corte: lo que la fresa alcanza de tope a tope, que no es la medida de la mesa. Vive en el perfil de la
máquina (`F.MAQUINA.area`, 600 × 900 nominal y sin medir), se mide y se guarda en Ajustes (config `superficie`, «600x900»),
va al pedido de la IA, y con ella `fresas.js` bloquea la pieza que no cabe ni girada y `alcanza.js` troza las tablas. Es el
tope del acomodo en los paños.

La franja libre por lado (config `margen`, en mm): lo que se deja sin tocar en cada orilla de la tabla, para las prensas. Sin
el dato son los `F.MARGEN` (3 mm) de siempre, y el tope es `F.MARGEN_MAX` (100). `alcanza.js` no acomoda piezas ahí
(`A.borde()`), va al pedido de la IA con lo que mide la pieza más grande que cabe, `codigo_revisa.py` bloquea el programa
cuya fresa entra en la franja, y el LEEME dice dónde van las prensas.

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

El flujo de la interfaz: `recetasListar` llena la lista → al elegir una, `recetaLeer` la trae entera → `Geo.extruir` arma la
malla de cada pieza → `TallaVisor` la dibuja y anima. El lienzo se crea una sola vez y se muda al DOM después de cada pintado,
para no perder el contexto de WebGL ni acumular contextos. Si no hay WebGL, la app lo dice y la ficha igual funciona.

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
dice, a dónde lleva, los dos idiomas y 390 px). Lo que no está medido: el aviso de la cabecera en la app de escritorio,
y actualizar en Windows y en Linux. La consulta a GitHub va sin cuenta, y GitHub deja 60 por hora por red: por el código,
sobre ese tope la app dice «No pude revisar: sin conexión»; eso no se vio en pantalla.

### Los controles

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

### DXF y SVG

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

### Componentes comprados

Lo que un proyecto lleva y se compra hecho. La IA dice cuál y dónde (`componentes` en la pieza: `{componente, x, y}`), y
Talla dibuja el recorte (`Ad.recorte`). Desde ahí es un calado: `Ad.de(pieza)` lo pone después de los adornos, y lo
revisan, lo cortan, lo dibujan y lo cuentan los mismos motores. Queda a 6 mm o más del borde, de un hueco y de otro
recorte, y la fresa tiene que entrar. Un recorte no es una caja: no espera ninguna espiga. La lista de compra dice
cuántos van y lo que hay que saber de cada uno (`L.COMPONENTES` en `ui/motor/lista.js`). Un problema lo nombra con su
número y su id: «el adorno 3 (boton-30)». La medida está en tres lados (`COMPONENTES` en `bin/receta_formato.py`,
`Ad.COMPONENTES` y `L.COMPONENTES`), más el nombre en `ui/app/palabras.js`, con su espejo en `LoMismoEnLosDosLados`;
`pruebas/adornos.mjs` la tiene escrita una vez más, a propósito. La receta nunca trae la medida: solo cuál y dónde.

Cada medida se leyó en el documento del fabricante el 9-dic-2026. Ninguna está escrita de memoria.

| Componente | Recorte | De qué documento salió |
|---|---|---|
| `boton-30` | Círculo de 30 mm | Sanwa OBSF-30 (a presión) y OBSN-30 (con tuerca): «取付穴寸法：φ30±0.1», «SANWA DENSHI GAME'S PARTS CATALOG 2026», p. 15 y 17. Seimitsu PS-14-G y PS-14-GN: 30φ, planos «寸法図用_PS-14-G» y «寸法図用_PS-14-GN». |
| `boton-24` | Círculo de 24 mm | Sanwa OBSF-24 y OBSN-24: φ24 ±0.1, el mismo catálogo, p. 15 y 17. Seimitsu PS-14-D y PS-14-DN: 24φ, planos «寸法図用_PS-14-D» y «寸法図用_PS-14-DN». |
| `ventilador-80` | Círculo de 90 mm cortado por cuatro lados rectos, a 78,5 mm entre lados opuestos | Sanyo Denki, «San Ace General Catalog» (Cooling Fan 2025-2026, C1152B001 '25.10), p. 109, San Ace 80 tipo 9S: el recorte de panel que recomienda. |
| `ventilador-120` | Círculo de 126 mm cortado a 117 mm | El mismo catálogo, p. 172, San Ace 120 tipo 9S: el recorte del lado por donde entra el aire. Para el lado de la salida recomienda 134 mm; Talla usa el más chico, que deja más material. |
| `parlante-visaton-fr10` | Círculo de 100 mm | Hoja de datos Visaton «FR 10» (2025) y la ficha «FR 10 - 8 Ohm» de visaton.de. |
| `parlante-visaton-frs8` | Círculo de 73 mm | Hoja de datos Visaton «FRS 8» (2023) y la ficha «FRS 8 - 8 Ohm» de visaton.de. |

Dónde están: el catálogo de Sanwa, en `sanwa-d.co.jp/product/web_c/` (las páginas son imágenes: `images/1/15.jpg` y
`17.jpg`); los planos de Seimitsu, en `seimitsu.co.jp/button/`; el de Sanyo Denki, en
`publish.sanyodenki.com/library/books/San_Ace_E/` (`book/jpg/0109.jpg` y `0172.jpg`); las hojas de Visaton, en
`visaton.de/sites/default/files/dd_product/` (`FR10-4-8-Ohm_datasheet_0.pdf` y `FRS 8 2003_2004.pdf`).

Los otros números, y de dónde salieron:

- **El tablero de un botón** (`TABLERO_BOTON`, 5 mm). Sanwa: «取付板厚：3.9mm MAX» a presión y «5mm MAX» con tuerca.
  Seimitsu a presión: de 1,2 a 3,0 mm. La lista de compra dice «hasta 5 mm con su tuerca, o hasta 3 mm si es a presión»,
  y el pedido le dice a la IA los 5 mm. En un tablero más grueso, `Ad.revisar` avisa y no bloquea: el corte sale bien, y
  la persona puede rebajar el tablero por detrás. Ningún fabricante da la medida de ese rebaje, y Talla no lo corta.
- **Dos botones de 30 a 36 mm entre centros pasan.** La tuerca del OBSN-30 mide 36 mm, y a esa distancia quedan justo los
  6 mm de `Ad.MARGEN`. Un recorte redondo se dibuja con 96 lados y las puntas sobre el círculo (`Ad.LADOS`): queda a lo
  más 0,02 mm más angosto que su medida, y Sanwa da ±0,1. Su separación se mide con 0,01 mm de holgura (`Ad.JUSTO`),
  porque los puntos van redondeados a la milésima.
- **Los agujeros de los tornillos no los corta Talla**: son más chicos que la fresa. La lista de compra dice que se hacen
  con taladro, con la medida comprobada cuando la hay. Ventilador de 80: 4 agujeros de 4,5 mm (los que Sanyo Denki
  recomienda en el panel) a 71,5 mm entre centros (Sanyo Denki, Delta AFB0812H y Noctua NF-A8). Ventilador de 120: a
  105 mm (Delta AFB1212H y Noctua NF-A12x25; Sanyo Denki dice 104,8 ±0,3). Visaton FR 10: a 81 mm. Del Visaton FRS 8 no se
  dice la distancia: su hoja de datos (dibujo de 2016) dice 58,5 mm y el dibujo de su ficha web, 59,4. Se marcan con el
  parlante puesto.

Lo que quedó fuera, porque su medida no se pudo comprobar:

- **La palanca** (Sanwa JLF-TP-8YT y la JLX2-TP-8YT que la reemplaza en el catálogo 2026). El catálogo da solo la
  distancia entre los agujeros de su placa, 85 × 40 mm. No publica el agujero del eje ni las medidas de la placa.
- **La pantalla.** La norma VESA FDMI no se pudo abrir. Los manuales de ViewSonic y de HP dan el patrón (75 × 75 y
  100 × 100 mm, con tornillos M4), pero el largo del tornillo cambia con el monitor, y la ventana es la de cada pantalla.
- Para los dos, el pedido le dice a la IA que deje una abertura (un hueco) con la medida que diga la persona.

Lo que no está medido: nadie ha cortado todavía uno de estos recortes ni ha puesto un componente en él. Ningún diseño de
una IA de verdad ha traído componentes. Y Talla revisa el recorte, no lo que el componente tapa alrededor: el marco de un
ventilador (80 o 120 mm) o de un parlante (105 y 78 mm) lo mira la persona. La parte eléctrica no es de Talla.

### El calco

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

### La mirada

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

### Cómo se usa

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

### Piezas largas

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

### Qué hay y qué no (al día de hoy)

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

## Piezas (de [Pieza](https://github.com/pieza-app/pieza))
Talla usa piezas de Pieza, la base de la familia de apps: código probado que se copia a la app (modelo «copiar y adueñarse»).

| Pieza | Versión | Archivos | Qué usa Talla |
|---|---|---|---|
| `actualizaciones` | 0.5.2 | `escritorio/src/pieza/actualizaciones.rs` | Avisa y descarga una versión nueva de Talla, sin tocar las recetas guardadas. |
| `bienvenida` | 0.4.1 | `ui/bienvenida.css`, `ui/bienvenida.js` | El primer uso: idioma, qué es Talla y elegir la IA. |
| `catalogo` | 0.3.1 | `bin/catalogo.py`, `escritorio/src/pieza/catalogo.rs` | La base de `talla-catalogo`. Hoy con tres tipos: `aprendizaje` (el aprendizaje de la comunidad), `proyectos` (lo que la gente publicó) y `fotos` (la foto chica de cada proyecto). Las uniones y las fresas que aporta la gente todavía no. |
| `componentes` | 0.4.0 | `ui/componentes.css`, `ui/componentes.js` | Botones, diálogos (Ajustes), avisos y las filas de «Tu IA». |
| `contrato` | 0.1.4 | `pruebas/contrato.py` | Revisa que cada acción declarada exista, esté simulada y tenga su respuesta. |
| `empaquetado` | 0.2.2 | `herramientas/python.lock` | Arma la app de Mac, Windows y Linux, con `recetas/` y `maquinas/` adentro. |
| `esqueleto` | 0.2.1 |  | De aquí salió el repo: estructura, pruebas, workflows y textos base. |
| `github` | 0.3.2 |  | Workflows, plantillas de issue y las reglas de aporte. |
| `host-tauri` | 0.2.0 | `escritorio/iconos/128x128.png`, `escritorio/iconos/128x128@2x.png`, `escritorio/iconos/32x32.png`, `escritorio/iconos/icon.icns`, `escritorio/iconos/icon.ico`, `escritorio/iconos/icono.png`, `escritorio/src/pieza/enchufe.rs`, `escritorio/src/pieza/host.rs`, `escritorio/src/pieza/mod.rs`, `escritorio/src/pieza/procesador.rs`, `escritorio/src/pieza/protocolo.rs`, `escritorio/src/pieza/sistema.rs`, `escritorio/src/pieza/vigilante.rs` | La app nativa con el WebView del sistema; `src/pieza/` corre las acciones de `acciones.json`. |
| `host-ui` | 0.3.0 | `ui/host.js` | `host.enviar` / `host.responder`, y la vista previa del navegador con `ui/demo.json`. |
| `i18n` | 0.3.1 | `ui/i18n.js` | Español e inglés. Toda frase nueva va a `ui/idiomas/en.json` en el mismo cambio. |
| `ia` | 0.11.0 | `bin/ia.py`, `escritorio/src/pieza/ia.rs` | Llama a la IA que la persona ya tiene (Claude Code, Codex o Gemini) para que escriba una receta. Sin herramientas ni MCP, sin la búsqueda web de Codex (viene prendida de fábrica y la pieza la apaga), y lo que escribe la persona va por la entrada estándar. Le pasa las fotos de referencia a la IA que puede mirarlas, hasta 4 (`imagenes=`, `ve` en `listaIA`), y el esfuerzo de cada etapa (`esfuerzo=`). Sabe buscar en internet y nada más (`buscar=`, `busca` en `listaIA`): Claude con solo `WebSearch` y Codex con su índice; Gemini no. |
| `nucleo` | 0.7.1 | `bin/nucleo.py` | Carpeta de datos, config y el contrato de los scripts (entrada por archivo, salida en el último argumento). |
| `pagina` | 0.1.4 | `docs/pagina-comunes.json`, `docs/pagina.css`, `docs/pagina.js`, `docs/sello-en.svg`, `docs/sello.svg`, `docs/tema.css`, `herramientas/pagina_capturas.mjs` | La página de GitHub Pages y sus capturas. |
| `tema` | 0.4.0 | `ui/tema.css`, `ui/tema.js` | Los colores de toda la interfaz. El visor 3D dibuja sobre fondo transparente, así que sigue el tema. |
| `trabajos` | 0.3.0 | `bin/trabajos.py`, `escritorio/src/pieza/progreso.rs`, `escritorio/src/pieza/trabajos.rs` | Para los cálculos que van a demorar. Todavía no se usa: el acomodo y el código G se calculan al instante en la interfaz. |

- **No edites a mano los archivos de una pieza.** Se actualizan con «Pieza al día» (`.github/workflows/pieza-al-dia.yml`, una vez por
  semana abre un PR o un issue) o con `python3 <pieza>/herramientas/pieza.py actualizar .`. Si hay que cambiar algo, el cambio va
  primero a Pieza (`pieza.py diferencias . <pieza>` lo muestra) y vuelve desde allá; `pieza.py estado .` dice si algo quedó distinto.
- Lo que **generan** las piezas desde `app.json` (el empaquetado, los workflows, las plantillas de GitHub) se vuelve a generar con
  `pieza.py generar .` después de cambiar `app.json`; si lo cambias a mano, desde ahí es de la app y Pieza ya no lo toca.
- `app.json` y `acciones.json` van dentro de las apps (los empaqueta `herramientas/empaquetar.sh` y `extraResources`). Después de
  cambiar una acción de `app.json`: `python3 <pieza>/herramientas/pieza.py acciones .`.
- `.gitignore` es una lista blanca: un archivo o carpeta nueva de la raíz se agrega ahí.
- Al agregar o actualizar una pieza, pon al día esta tabla (`pieza.py estado .` dice las versiones).

## Reglas al cambiar cosas
- Código, comentarios, commits y textos en **español** (de Chile neutro). Todo texto nuevo visible va con su traducción en
  `ui/idiomas/en.json` en el mismo cambio, como frase completa con marcadores (`T("Llevas {n}…", {n})`), nunca pedazos pegados.
- En la interfaz (`ui/app/`), `T` y `Tp` devuelven **texto sin escapar**, y todo lo que va al HTML pasa por `esc()` al escribirse. (La `T`
  de la pieza «i18n» ya viene escapada: escapada dos veces, una comilla se lee `&#39;` en inglés.) El texto crudo de una
  plantilla se traduce solo si su frase está en `en.json`, y `pruebas/interfaz/mesa-en-ingles.mjs` recorre la mesa en inglés para verlo.
- Una clave de `en.json` con marcadores lleva al menos una palabra fija. Una como `{forma} {material}` sirve de patrón, calza
  con cualquier texto de dos palabras y esconde todo lo que falta traducir (`pruebas/test_app.py` lo revisa).
- Contenido de la persona con `esc()` y `data-sin-traducir`. Lo que escribe la persona **nunca** va como argumento de un proceso.
- Archivos de piezas: no se editan aquí (ver «Piezas»). Colores con los tokens de «tema» y botones y diálogos de «componentes».
- **La interfaz va por módulos.** El código propio vive en `ui/app/`, un archivo por área (la mesa, el corte, la
  ficha…); `ui/app.js` solo los carga y parte. Cada módulo importa lo de los demás de `ui/app/indice.js`, con llaves, y
  nunca de otro módulo directo: así cargan en el orden de `indice.js` aunque se usen entre sí. Lo que otro módulo usa lleva
  `export`. Un módulo no asigna lo que importa: lo cambia con una función de su dueño (`ponRelojIA`). Lo que un módulo
  calcula al cargar (un `const` fuera de toda función) usa solo lo de los módulos de más arriba en `indice.js`. Código
  nuevo de un área nueva va en su propio módulo, que se suma a `indice.js`; si un módulo pasa de unas 600 líneas, se
  parte. `pruebas/modulos.mjs` revisa todo esto sin abrir un navegador (va en `bash pruebas/correr.sh rapido`): el
  navegador no avisa de un nombre sin importar hasta que alguien pasa por esa línea.
- Mientras trabajas, corre la prueba de lo que tocas: `bash pruebas/correr.sh rapido` (los motores, menos de un minuto),
  `node pruebas/interfaz.mjs <sección>` (una pantalla; `--lista` dice cuáles hay) o
  `python3 -m unittest discover -s pruebas -p 'test_<tema>.py'`. La batería completa corre de a varias a la vez.
- Antes de cerrar un cambio: `bash pruebas/correr.sh` y mirar la interfaz (`cd ui && python3 -m http.server 8765`, `?idioma=en`,
  `?bienvenida`), también a 390 px y en claro y oscuro.
- La vista previa del navegador no tiene IA ni disco. Para probar un pedido a la IA o guardar el código, abre la app de
  escritorio: `cd escritorio && cargo build && ./target/debug/talla`. En desarrollo la app lee `ui/` y `bin/` del repo, así que
  un cambio ahí se ve al volver a abrirla, sin compilar de nuevo.
- Seguridad (detalle en `SECURITY.md`): CSP sin scripts ni manejadores en línea; todo dato externo validado y escapado; la IA sin
  herramientas ni MCP, salvo la búsqueda web cuando la persona busca las medidas de una réplica. Workflows: actions fijadas por SHA con su versión en un comentario, `permissions` mínimos,
  `persist-credentials: false`, nunca `pull_request_target` ni `${{ github.event.* }}` dentro de `run:`.
- Privacidad: `bash herramientas/revisar_privacidad.sh` antes de cada commit (usa `.terminos-privados`, local y nunca versionado).
  Jamás subas datos reales, ni siquiera "para probar".
- Commits con autor `@users.noreply.github.com`. El repo es público: cada commit se ve al tiro.
- Swift solo compila en un Mac (o en el job `mac` de GitHub): imita código que ya compila y anota qué revisar en el Mac.
- **La fresa no se escribe a mano, en ningún lado.** Ni en una receta de ejemplo, ni en una prueba, ni en el pedido a la IA: se
  pide a `ui/motor/fresas.js` (`elegir`), y desde Python por `herramientas/fresa_para.mjs`. Una fresa escrita a mano queda
  congelada y la app termina recomendando otra distinta de la que la receta pide.
- **El formato de receta tiene versión** (`formato`, hoy **2**; el 1 llamaba «categoria» a la familia y se migra con
  `receta_formato.migrar`). Agregar un campo opcional no la sube; quitar o cambiar el significado de uno sí, y entonces hay que
  leer también el formato viejo. Lo que valida `receta_formato.py` y lo que dibuja `ui/motor/` cambian en
  el mismo cambio, nunca uno solo.
- **Las recetas de `recetas/` no se editan a mano**: se calculan en `herramientas/recetas_ejemplo.py` y se regeneran con
  `python3 herramientas/recetas_ejemplo.py` (que también deja al día `ui/demo.json`). El CI lo revisa con `--revisar`.
- **Una lista que la interfaz repite del formato tiene su prueba espejo** (`LoMismoEnLosDosLados` en `pruebas/test_app.py`):
  tipos con su ficha y su familia, uniones, materiales, estilos con sus propiedades, las formas de los extras y las lecciones.
  Las dos listas cambian juntas.
- **Una regla que revisa un motor se le dice a la IA con los mismos números** (`contrato()` en `bin/receta_formato.py`): cuánto
  borde pide un hueco, cuándo un hueco cuenta como caja, cuánto se separan las piezas, cuánto más angosta que el encaje es la
  fresa, cuánto más alto que su base puede ser lo que se para solo. Si un motor rechaza algo que el pedido no explica, la
  persona espera varios minutos por un diseño que no pasa. Tienen su espejo en `LoMismoEnLosDosLados`.
- **Un rechazo de un motor se prueba contra un diseño de verdad antes de darlo por bueno.** Un falso rechazo cuesta lo mismo
  que un error: el diseño queda con algo pendiente que no tiene. Pasó con «los huecos se pisan», que comparaba rectángulos,
  con «la caja no recibe ninguna espiga», que trataba el ojo de un aro como una caja, y con «se va de lado con un empujón»,
  que bloqueaba un espejo o una lámpara de techo, que cuelgan.
- **Un diseño que llegó no se bota.** Ningún rechazo de un motor termina en una pantalla sin salida: el diseño se muestra con
  lo que le falta y decide la persona. Lo que un rechazo sí bloquea es el código para la máquina.
- **Una frase nueva de un motor entra con su lección.** `pruebas/lecciones.mjs` falla si una frase no tiene lección en
  `ui/motor/lecciones.js` ni está en `L.SIN_LECCION`. Una lección nueva se escribe en los dos lados (`L.LECCIONES` y
  `LECCIONES` en `bin/receta_formato.py`), con los números de los motores y con su título en `en.json`.
- **Una etapa nueva, o una lección que cambia de etapa, cambia en los dos lados**: `ETAPAS` y `LECCIONES_DE` en
  `bin/receta_etapas.py`, `Et.IDS` y `Et.LECCIONES_DE` en `ui/motor/etapas.js`, con su espejo en `LoMismoEnLosDosLados`.
  Lo que una etapa le pide a la IA y lo que la interfaz revisa al recibirla dicen los mismos números: lo que la IA falsa
  responde (`pruebas/ia_falsa.py`) pasa por las cuatro etapas en `PorEtapas`, y `pruebas/etapas.mjs` lee los giros del
  pedido y los compara con `A.puntoGlobal`.
- **Los encajes que pone Talla son todos o ninguno.** `ui/motor/encajes.js` no deja una pieza con encajes y otra sin: si
  algo no tiene una sola respuesta, no toca la receta y la etapa va a la IA. Un caso nuevo entra con su revisión en
  `pruebas/etapas.mjs` (cada caja recibe su espiga, nada se pisa, las copias reciben lo mismo).
- **Una pregunta no cambia el diseño.** De `recetaConversar` no sale ninguna receta: `respuesta_de` deja pasar solo
  palabras y una lista de cambios. Un cambio se hace solo después del sí de la persona, con `recetaCambiar`, y toca solo
  las piezas que nombra: `juntar_cambios` no deja entrar otra, y `Conversar` (`pruebas/test_conversar.py`) lo revisa byte por
  byte. Un tope nuevo de la conversación cambia en `bin/receta_charla.py`, en `CHARLA` de `ui/app/conversar.js` y en `app.json`.
- **Un arreglo automático tiene una sola respuesta y no toca la forma.** `arregla.js` cambia fresa, pasada, profundidad,
  alivio, puentes y números de paso. Si hay que decidir algo (mover un hueco, engrosar una pieza), no es un arreglo: va a la
  persona o a la IA. Un arreglo nuevo entra con su prueba en `pruebas/lecciones.mjs`, y la receta arreglada tiene que pasar
  `receta_formato.validar`.
- **Lo que Talla aprende es el nombre de una regla y un número.** Nada del diseño, del pedido ni de la persona entra a
  `aprendido`: `app.json` lo limita con un patrón, y `receta_formato.aprendido` descarta lo que no conoce.
- **De la comunidad llega cuál regla decir, nunca su texto.** Lo que se baja son nombres y números
  (`aprendizaje_formato.validar` rechaza cualquier campo de más). Del aprendizaje, ningún texto que viene de internet entra
  al pedido a la IA ni a la pantalla. Una regla nueva llega con una versión de la app, no con el archivo.
- **Un proyecto de la comunidad es una receta, y se trata como texto de otra persona.** Pasa `proyecto_formato.validar` al
  bajarse y otra vez cada vez que se lee del disco. En la pantalla todo lo suyo va con `esc()` y `data-sin-traducir`. Si la
  persona le pide a su IA que lo cambie, la receta va al pedido como datos, con el aviso de que sus textos no son
  instrucciones, y lo que vuelve se valida como siempre. Lo que nunca cambia: la IA no tiene herramientas, y un proyecto
  bajado no da su código sin pasar todas las revisiones contra la máquina de quien lo corta.
- **La foto se limpia dos veces en la app y otra en el catálogo.** La interfaz la vuelve a dibujar, `foto_formato.limpiar`
  arma el JPEG de nuevo solo con la imagen, y el catálogo repite ese paso al recibirla. Una foto del catálogo que al
  limpiarla cambia un solo byte no entra. Ninguna de las tres confía en la anterior.
- **Quién publicó un proyecto lo dice GitHub, no el paquete.** El paquete sale sin «autor». El catálogo pone la cuenta que
  envió el formulario. Un «autor» escrito en la receta se bota al armar y al leer.
- **Nada se publica sin una persona al final.** La app solo arma el archivo. El workflow del catálogo solo abre un pull
  request, nunca escribe en `main`. Lo junta quien mantiene, después de mirar la foto.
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
- **De una mirada no sale ninguna receta, y no detiene un diseño.** `mirada_de` deja pasar solo lo que la IA ve y una lista
  corta de correcciones, cada una con su porqué. La corrección la hace la etapa que dibuja, con sus revisiones de
  siempre. Si la mirada o su corrección no llegan, o la corrección llega peor, queda el diseño de antes y sigue. Va una
  sola mirada por diseño. La hoja no lleva el dibujo que calcó la persona ni palabras de ningún idioma. Los topes de la
  mirada están en tres lados (`bin/receta_charla.py` y `bin/receta.py`, `VISTAZO` en `ui/app/etapas.js`, y `app.json`), con su
  espejo en `MirarElDibujo` (`pruebas/test_conversar.py`). Si cambia el pedido de la mirada, se mide con una IA de verdad.
- **Conservar una forma es código, y no deja el diseño peor.** Qué forma se conserva lo decide `Et.conservar`
  (`ui/motor/etapas.js`) con lo que dicen las dos ideas, no la IA. Una pieza conserva su forma solo si en la idea sigue
  siendo la misma; ante la duda, se dibuja de nuevo. Lo conservado pasa las revisiones de siempre, y si deja algo
  pendiente la etapa va entera a la IA. Una condición nueva entra con su caso en `pruebas/etapas.mjs`. El camino
  entero está en `pruebas/interfaz/mirada.mjs` y en `MirarElDibujo` (`pruebas/test_conversar.py`).
- **Lo que se dibuja en uso no es de la receta.** Lo arma `ui/motor/uso.js` al dibujar: no se guarda, y no va a un
  motor, a la lista de compra ni a la IA. Lo que se topa con una pieza no se dibuja (`U.choca`), y lo que no se sabe no
  se inventa: se dice en la ficha. Una medida de algo comprado que se dibuja sale de su hoja de datos, o la guía dice
  que es un dibujo. Un tipo de objeto nuevo decide dónde vive (`U.LUGAR`, o `SIN_LUGAR` en `pruebas/uso.mjs`). Un grupo
  nuevo de cosas entra con su nombre en `USO_LLEVA` (`ui/app/palabras.js`), su material en `ui/motor/visor.js` y su caso a
  tamaño real en `pruebas/uso_casos.mjs`.
- **La IA busca en internet solo con el botón, y solo busca.** `recetaInvestigar` es la única acción con `buscar=True`,
  y va sin material ni carpetas (la pieza «ia» no deja). Lo que vuelve es texto de afuera: pasa por la lista blanca de
  `receta_investiga.de_la_ia`, va a la pantalla con `esc()` y `data-sin-traducir`, y una fuente nunca es un enlace. Nada
  de eso entra a una receta hasta que la persona diseña con las medidas que revisó.
- **Una réplica se publica con su aviso.** La marca `replica` la pone Talla, y ni la IA ni un cambio la sacan. Con ella,
  la ficha, el diálogo de publicar y la galería dicen «Basado en…» con la misma frase (`proyecto_formato.BASADO_EN`, que
  usa también el catálogo, y `BASADO_EN` en `ui/app/palabras.js`). Los topes de la
  réplica están en `bin/receta_formato.py`, en `REPLICA` de `ui/app/palabras.js` y en `app.json`, con su espejo en `UnaReplica`
  (`pruebas/test_referencias.py`).
- **Solo se publica un proyecto de la persona.** Ni un ejemplo de Talla ni uno bajado de la comunidad: `publicar.py` busca
  el id solo en la carpeta de sus recetas. Y solo sin nada pendiente: lo que se comparte se puede cortar.
- **Talla no manda nada sola.** Conectarse es una elección (config `comunidad`, apagada de fábrica) y solo descarga.
  Compartir muestra el texto exacto y abre el navegador: lo envía la persona. Publicar deja un archivo en la carpeta del
  proyecto y abre un formulario vacío: lo arrastra y lo envía la persona. La galería baja la lista solo cuando la persona
  lo pide, o si ya se conectó. Ninguna acción hace un envío por su cuenta.
- **Los topes del aprendizaje están en cuatro lados** (`bin/aprendizaje_formato.py`, `ui/motor/lecciones.js`,
  `escritorio/src/comunidad.rs` y los patrones de `app.json`) y tienen su espejo en `LoMismoEnLosDosLados`. Si cambia
  `aprendizaje_formato.py`, una regla o un tipo, se corre `python3 herramientas/conocidos.py` y el cambio va también al repo
  del catálogo, que revisa la huella de su copia.
- **Lo que el catálogo lleva copiado cambia en los dos repos.** De `bin/`: `foto_formato.py`, `paquete.py`,
  `proyecto_formato.py`, `receta_formato.py`, `aprendizaje_formato.py` y `catalogo.py`. De `ui/motor/`: `geometria.js`,
  `adornos.js` y `plano.js`, con que el catálogo dibuja el plano de cada pieza de un proyecto publicado. Viven también en el
  repo del catálogo, que revisa la huella de cada uno. Después de cambiar uno: `python3 herramientas/conocidos.py --copiar
  <catálogo>/herramientas`, y eso va allá en un pull request. Si no, el catálogo deja entrar algo que la app no acepta al
  bajar, o al revés, o muestra un plano que no es el de la app. Los de `bin/` importan solo la biblioteca estándar y otras
  copias, y los tres del motor se bastan solos: no cargan nada más de la app (`pruebas/test_comunidad.py` lo revisa).
- **Los topes de publicar están en cuatro lados** (`ui/app/fotos.js` y `ui/app/comunidad.js`, `bin/foto_formato.py` y `bin/comunidad.py`,
  `escritorio/src/comunidad.rs` y `taller.rs`, y `app.json`) y tienen su espejo en `LoMismoEnLosDosLados`: el lado y el peso
  de cada foto, el patrón del id y el de la cuenta, cuántas fotos se piden de una vez, cómo termina el nombre del paquete
  y dónde queda lo bajado.
- **Una muestra nueva** (un tipo, una unión, un estilo) entra con su revisión en `pruebas/muestras.mjs`: que se arme, que se
  dibuje, y que se distinga de las demás.
- **El ícono sale de `docs/favicon.svg`** (`app.json` → `icono`), con el fondo y el verde de `ui/app.css`. Si lo cambias, vuelve
  a hacer los seis archivos de `escritorio/iconos/` desde ese SVG y corre `node herramientas/pagina_capturas.mjs imagenes`
  (el ícono para iPhone y la imagen para compartir). Un comentario de XML no lleva dos guiones seguidos: el navegador no
  dibuja el archivo (`Icono` en `pruebas/test_app.py`).
- **Una medida nueva se prueba por invariante, no por imagen.** Si agregas una unión o una operación, suma su revisión a
  `pruebas/recetas.mjs` (que cada caja reciba su espiga, que nada se salga de la plancha) o a `pruebas/motor.mjs`.
- **Una cuenta que se acelera responde lo mismo que la lenta.** El índice de cajas de `ui/motor/corte.js`
  (`C._geo.indice`) y el de `G.separacion` en `ui/motor/geometria.js` dejan fuera solo lo que no puede cambiar la
  respuesta. Sus pruebas los comparan, número por número, con la cuenta que recorre todo (`pruebas/corte.mjs` y
  `pruebas/motor.mjs`), y `pruebas/corte.mjs` le pone un tope de tiempo a una receta de curvas densas. Simplificar o
  redondear puntos cambia el código G: eso no es un arreglo de velocidad.
- **Nada que toque la máquina entra sin un chequeo que bloquee**: fuera del área útil, radio interno menor que la fresa,
  profundidad mayor que el largo útil, piezas sin puentes. Un aviso no basta.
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
- **Un adorno nuevo** (un motivo, un arreglo) entra con su revisión en `pruebas/adornos.mjs` y, si cambia la lista, con su
  espejo en `LoMismoEnLosDosLados`.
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
- **El que escribe los DXF y SVG y el que los revisa cambian en el mismo cambio.** Las capas, sus colores y el nombre de
  los archivos están en `ui/motor/vectores.js` y en `bin/vectores_revisa.py` (y `bin/vectores.py`), con su espejo en
  `LoMismoEnLosDosLados`. Algo nuevo en un archivo (una entidad, un atributo) entra primero a la lista blanca del revisor.
  `pruebas/vectores.mjs` revisa por invariante que cada pieza esté una vez y en su lugar, y le pasa al revisor archivos
  rotos a propósito.
- **Una acción nativa recibe un id, nunca una ruta.** La ruta la arma Rust (`taller.rs`), con la misma lista blanca del id
  que usa Python.
- **Un diálogo que sigue abierto conserva su scroll.** `pintar()` crea cada diálogo de nuevo, y uno nuevo parte arriba:
  la respuesta de un botón quedaba fuera de la vista. Un diálogo que se vuelve a pintar mientras está abierto va en
  `CON_SCROLL` (`ui/app/pantalla.js`; hoy Ajustes y publicar), con su revisión en `pruebas/interfaz/version-nueva.mjs`. La pieza «componentes»
  devuelve el foco, no el scroll: el arreglo de fondo va en Pieza.

## Lo que rodea a un cambio
Un cambio está listo cuando la app **y lo que la cuenta** dicen lo mismo. Antes de empezar, anota qué tipo de cambio es; al terminar,
revisa cada fila ("no aplica" se decide, no se supone):

| Si el cambio… | Deja al día |
|---|---|
| agrega o cambia una función | la página (`docs/`: funciones, «cómo funciona», comparación, preguntas frecuentes), el README y la guía si la hay |
| cambia lo que se ve | capturas de la página y del README (datos ficticios, español e inglés, normal y celular) e imagen para compartir si sale esa vista |
| cambia un flujo o un paso | instrucciones paso a paso, preguntas frecuentes, textos de la bienvenida e instalación si la toca |
| quita algo | bórralo de la página, el README y las guías: nada que prometa lo que ya no hace |
| cambia el formato de datos o el puente | la documentación del formato, `ejemplos/` si existe y esta guía |
| cambia carpetas, reglas o pruebas | esta guía (`AGENTS.md`) y `CONTRIBUTING.md` |
| actualiza o agrega una pieza | `piezas.json` (lo escribe `pieza.py`), la tabla «Piezas» de esta guía y `app.json` si pide config |
| resuelve un issue | ciérralo con «Resuelto en …» dando crédito y abre issues para lo que quedó pendiente |
| lo nota quien usa Talla | `CHANGELOG.md`: una línea en «Sin publicar», en lenguaje de persona («Ahora puedes…»), en español e inglés |

Todo texto nuevo de la página y del README va en los dos idiomas, sin nada inventado. Antes de cerrar, busca con `grep` en `docs/` y el
README el nombre o el texto viejo de lo que cambió. Al publicar una versión (se sube `version` en `app.json`), las líneas de «Sin
publicar» pasan a su número. Los issues que abrimos para una tarea traen una sección «Qué actualizar alrededor» con las filas de
esta tabla que le tocan.

## Revisar aportes
Todo entra por pull request y lo junta quien mantiene el proyecto, solo con su aprobación. Leer todo el diff antes de correr nada
(alerta roja: workflows, scripts de instalación o empaquetado, la CSP, `innerHTML` sin `esc()`, red nueva, dependencias nuevas,
binarios, cómo se arma el comando o el pedido de la IA). Agentes: `.claude/agents/talla-revisor.md` y `talla-privacidad.md`.
Detalle en `CONTRIBUTING.md`.
