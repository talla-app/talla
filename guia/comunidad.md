# Talla — La comunidad

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el aprendizaje compartido, publicar un proyecto con su foto y la galería.

## El aprendizaje de la comunidad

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

## Publicar un proyecto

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

## La galería

Los proyectos de la comunidad («Mira los de la comunidad»): la galería usa la pieza «catalogo» con dos tipos más.
`proyectos` (validador `bin/proyecto_formato.py`): el índice lleva un resumen de cada uno y la receta entera se baja solo
del que la persona elige; queda en `comunidad/`, dentro de la carpeta de datos, y `recetasListar` lo muestra con origen
`comunidad` y su autor. `fotos` (validador `bin/foto_formato.py`): la foto chica viaja como base64 dentro de un JSON, con
su huella, y la interfaz la muestra en un `data:` (la CSP no cambia). Si la persona no se conectó en Ajustes (config
`comunidad`), la galería pregunta antes de bajar la lista. Un proyecto bajado pasa las mismas revisiones que uno propio
antes de dar su código, se puede quitar, y no se publica de nuevo. Un proyecto propio y uno bajado con el mismo nombre de
archivo no pueden estar a la vez: la galería lo dice y no baja.

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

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
- **Solo se publica un proyecto de la persona.** Ni un ejemplo de Talla ni uno bajado de la comunidad: `publicar.py` busca
  el id solo en la carpeta de sus recetas. Y solo sin nada pendiente: lo que se comparte se puede cortar.
- **Los topes del aprendizaje están en cuatro lados** (`bin/aprendizaje_formato.py`, `ui/motor/lecciones.js`,
  `escritorio/src/comunidad.rs` y los patrones de `app.json`) y tienen su espejo en `LoMismoEnLosDosLados`. Si cambia
  `aprendizaje_formato.py`, una regla o un tipo, se corre `python3 herramientas/conocidos.py` y el cambio va también al repo
  del catálogo, que revisa la huella de su copia.
- **Los topes de publicar están en tres lados** (`bin/foto_formato.py` y `bin/comunidad.py`, `escritorio/src/comunidad.rs` y
  `taller.rs`, y `app.json`) y tienen su espejo en `LoMismoEnLosDosLados`: el lado y el peso de cada foto, el patrón del id
  y el de la cuenta, cuántas fotos se piden de una vez, cómo termina el nombre del paquete y dónde queda lo bajado. La
  interfaz no los repite: los toma de Python y de `app.json` (`ui/app/limites.js`, que escribe `herramientas/limites.py`).
