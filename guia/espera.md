# Talla — La espera: lo medido con una IA de verdad

> Parte de la guía del proyecto. [`AGENTS.md`](../AGENTS.md) tiene los principios, el mapa, las reglas generales y el
> índice de estas guías. Aquí: cuánto demora cada pedido, y con qué modelo y qué esfuerzo va cada etapa. Si cambias un pedido, un modelo o un esfuerzo, se mide de nuevo.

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
