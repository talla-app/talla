# Talla — Componentes comprados

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el recorte de un botón, de un ventilador o de un parlante, con la medida del fabricante y el documento del que salió.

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
