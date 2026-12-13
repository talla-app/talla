# Talla — Conversar con tu IA

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: preguntar por una o varias piezas o por el diseño entero, y los cambios, que se hacen solo con un sí.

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
(40.000) letras. La interfaz toma esos topes de Python (`CHARLA` en `ui/app/limites.js`), y `app.json` tiene los suyos, con
su espejo en `LoMismoEnLosDosLados`. Lo que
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

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Una pregunta no cambia el diseño.** De `recetaConversar` no sale ninguna receta: `respuesta_de` deja pasar solo
  palabras y una lista de cambios. Un cambio se hace solo después del sí de la persona, con `recetaCambiar`, y toca solo
  las piezas que nombra: `juntar_cambios` no deja entrar otra, y `Conversar` (`pruebas/test_conversar.py`) lo revisa byte por
  byte. Un tope nuevo de la conversación cambia en `bin/receta_charla.py` y en `app.json`; la interfaz
  lo recibe con `python3 herramientas/limites.py` (`CHARLA` en `ui/app/limites.js`).
