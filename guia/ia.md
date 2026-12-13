# Talla — Pedirle un diseño a la IA

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: el pedido, lo que pasa cuando una receta llega (los arreglos, las revisiones, la vuelta a la IA), lo que Talla aprende y las preguntas antes de diseñar.

## El pedido

Pedirle un diseño a la IA: `recetaPedir` arma el pedido con `receta_formato.contrato()` (el formato sale de las mismas
constantes que valida, así no se separan) y una receta de ejemplo, se lo manda a la IA de la persona por la entrada estándar, y
devuelve la receta solo si pasa el formato; hasta dos vueltas, y en la segunda van la receta que mandó y por qué se rechazó
(cada vuelta es un proceso nuevo: la IA no se acuerda de su respuesta). Cuando el pedido ya lleva una receta válida a la vista
(una base o una rechazada), el ejemplo no va: esa receta ya muestra el formato. El pedido lleva además las reglas en que más
fallaron los diseños anteriores (`aprendido`).

## Cuando una receta llega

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

## Lo que Talla aprende

Lo que Talla aprende (`ui/motor/lecciones.js`): cada frase de rechazo de un motor corresponde a una lección (`L.LECCIONES`,
23 hoy; las mismas de `LECCIONES` en `bin/receta_formato.py`). La config `aprendido` guarda `regla:veces` y nada más. Al
pedido van las `L.CUANTAS` (5) que más fallaron, cada una escrita como regla con los números de los motores. En Ajustes se
ven y se olvidan. `pruebas/lecciones.mjs` lee las frases de los siete motores y falla si una no tiene lección ni está en
`L.SIN_LECCION`.

## Las preguntas antes de diseñar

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

## Reglas al cambiar esto

Obligan igual que las de `AGENTS.md`.

- **Una frase nueva de un motor entra con su lección.** `pruebas/lecciones.mjs` falla si una frase no tiene lección en
  `ui/motor/lecciones.js` ni está en `L.SIN_LECCION`. Una lección nueva se escribe en los dos lados (`L.LECCIONES` y
  `LECCIONES` en `bin/receta_formato.py`), con los números de los motores y con su título en `en.json`.
- **Un arreglo automático tiene una sola respuesta y no toca la forma.** `arregla.js` cambia fresa, pasada, profundidad,
  alivio, puentes y números de paso. Si hay que decidir algo (mover un hueco, engrosar una pieza), no es un arreglo: va a la
  persona o a la IA. Un arreglo nuevo entra con su prueba en `pruebas/lecciones.mjs`, y la receta arreglada tiene que pasar
  `receta_formato.validar`.
- **Lo que Talla aprende es el nombre de una regla y un número.** Nada del diseño, del pedido ni de la persona entra a
  `aprendido`: `app.json` lo limita con un patrón, y `receta_formato.aprendido` descarta lo que no conoce.
