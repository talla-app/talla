# Talla — La receta, los tipos de objeto y los estilos

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el formato de una receta campo por campo, los tipos de objeto por familia con su ficha, y los catorce estilos.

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

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Una muestra nueva** (un tipo, una unión, un estilo) entra con su revisión en `pruebas/muestras.mjs`: que se arme, que se
  dibuje, y que se distinga de las demás.
