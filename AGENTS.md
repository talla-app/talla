# Talla — guía para trabajar en el proyecto

> Para personas y para cualquier IA de programación (Claude Code, Codex, Gemini/Antigravity…). `CLAUDE.md` y `GEMINI.md` solo
> importan este archivo: la guía es una sola.

Talla es para quien tiene una fresadora CNC parada porque nadie sabe CAD ni código G. Eliges un proyecto, lo miras por todos
lados en 3D, lo abres en el aire para ver cómo encaja cada pieza, y Talla te dice qué comprar, qué fresa usar y cómo armarlo.
Más adelante le pides uno nuevo con tus palabras o con fotos, y la IA que ya tienes instalada (Claude Code, Codex o Gemini, con
tu cuenta) escribe una **receta**: un JSON de solo datos que Talla valida antes de dibujar nada. La IA nunca escribe código G.

**Principios que no se negocian**

1. **La IA escribe recetas, nunca código G.** Un número malo rompe una fresa, la pieza o una mano. La IA propone datos dentro de
   una lista blanca con rangos (`bin/receta_formato.py`); la geometría, el nesting, el código G y los chequeos los hace código
   determinista y probado. **La fresa tampoco la elige la IA**: la elige `ui/motor/fresas.js` para ese material, esa operación y
   esta máquina, y se la pasa resuelta.
2. **La receta es la única fuente de verdad.** No hay un modelo paralelo con posiciones: mover un control reescribe la receta y
   todo se vuelve a calcular desde ahí. Deshacer es volver a una receta anterior.
3. **La vista previa es aproximada; la exportación manda.** El motor de `ui/motor/` dibuja al instante en el navegador; el de
   Rust genera y verifica lo que va a la máquina. `pruebas/contrato_app.py` los amarra para que no se separen.
4. **La máquina no arranca sola.** El archivo puede llegar solo al PC del taller, pero el botón de partida lo aprieta una
   persona que ya puso el cero de la pieza. Esto no se automatiza, lo pida quien lo pida.
5. **Nada se da por bueno sin medirlo.** Las pruebas revisan invariantes (cada caja recibe su espiga, ningún contorno se cruza,
   nada se sale de la plancha), no cómo se ve. Si algo no se puede medir todavía, se dice.
6. **Encajar no es aguantar, y dibujar no es cortar.** Que las piezas calcen no dice nada sobre si el mueble resiste a alguien
   sentado (`ui/motor/resiste.js`) ni sobre si la fresa puede hacer esa forma en ese material (`ui/motor/fresas.js`). Las tres
   preguntas se revisan por separado, y las tres bloquean.
7. **Tus datos son tuyos y viven en tu computador.** Sin cuentas, sin telemetría, sin internet. Gratis y abierto (AGPL-3.0).
   Lo que la app «aprende» (con qué material, grueso, unión y estilo trabajas) es config local, se escribe solo al guardar un
   proyecto y no sale de la máquina.
8. **Nada personal en el código.** Datos ficticios en pruebas y ejemplos (Ana Pérez, Matías Soto).

## Mapa del repo

| Ruta | Qué es |
|---|---|
| `bin/` | Python **solo biblioteca estándar**: lo que corren las apps. El último argumento siempre es el JSON de salida; lo que escribe la persona llega en un JSON de entrada, nunca como argumento. |
| `ui/` | La interfaz única (`index.html` con CSP, `app.js`, `app.css`), las piezas de interfaz (ver «Piezas») e `idiomas/en.json`. |
| `escritorio/` | App de escritorio (Rust + Tauri, pieza «host-tauri»): lo propio en `src/main.rs` (y los módulos que sume la app); `src/pieza/` es de la pieza. `Cargo.toml`, `tauri.conf.json`, `Info.plist` y `pruebas/arranque.sh` los genera Pieza. |
| `docs/` | La página pública (GitHub Pages). |
| `pruebas/` | `correr.sh` (todo lo que revisa GitHub en cada cambio) y las pruebas. `ia_falsa.py` se copia como `claude` en un PATH temporal: ninguna prueba llama a una IA de verdad. |
| `herramientas/` | `revisar_privacidad.sh` (antes de cada commit), `empaquetar.sh` (arma la app de Mac). |
| `app.json`, `piezas.json`, `acciones.json` | **Pieza** (ver «Piezas»): `app.json` describe la app (id, nombre, versión, datos, plataformas, config y sus acciones); `piezas.json` y `acciones.json` los escribe `pieza.py`. |
| `CHANGELOG.md` | Lo que cambia para quien usa la app, en palabras simples (ver «Lo que rodea a un cambio»). |
| `bin/receta_formato.py` | El formato de una receta y su validación. Devuelve **lista de problemas**, no un bool. |
| `bin/receta.py` | Las acciones `recetasListar` y `recetaLeer`: busca en `recetas/` (vienen con la app) y en la carpeta de datos. |
| `ui/motor/` | El motor propio, sin librerías: `geometria.js` (contornos, triangulación con huecos, extrusión, offsets), `visor.js` (WebGL: cámara, materiales, bosquejo, vista explosionada y el armado paso a paso), `armable.js` (¿se puede armar?), `resiste.js` (¿aguanta el peso?), `fresas.js` (qué fresa, con qué números, y qué no se puede cortar), `plano.js` (el plano cotado en SVG) y `lista.js` (qué comprar, cuánto demora). |
| `herramientas/fresa_para.mjs` | El puente para que `recetas_ejemplo.py` le pregunte la fresa al motor en vez de elegirla por su cuenta. Necesita node; es una herramienta de desarrollo, no la app. |
| `recetas/` | Las recetas de ejemplo. **No se editan a mano**: las calcula `herramientas/recetas_ejemplo.py`. |
| `ejemplos/visor.html`, `ejemplos/plano.html` | Bancos de pruebas del visor y de los planos, fuera de la app. No se empaquetan. |

## Cómo funciona

Una **receta** es un JSON de solo datos (`bin/receta_formato.py` lo define y lo valida):

- `material` (tipo, grueso en mm, tamaño de la plancha) y `union` (caja y espiga, ranura y lengüeta, tornillos, clavos…).
- `piezas`: cada una con su `contorno` (comandos tipo SVG: `M`, `L`, `C`, `Q`, `A`, `Z`), sus `huecos` y sus `operaciones`
  (contorno, cajera, ranura, taladro, grabado, avellanado, v-carve), con rangos por campo.
- `ensamble`: dónde va cada copia (`pos`, `rot`) y hacia dónde se separa al abrirla en el aire (`explota`).
- `armado`: los pasos, en palabras de persona.

**Todo está en milímetros reales**, nunca normalizado: una pieza de 300 mm mide 300 en el motor y en la pantalla.

`categoria` es **el tipo de objeto** (silla, banco, lámpara, trofeo…) y no es una etiqueta para buscar: de ahí sale cuánto peso
tiene que aguantar. `estilo` es opcional y trae **propiedades**, no un nombre: rango de radio de esquina, cómo son las patas,
cómo se termina el canto, en qué materiales va y si el encaje se ve a propósito (`ESTILOS` en `bin/receta_formato.py`). Las dos
cosas van al pedido de la IA y a la ficha.

### Las cuatro preguntas que se revisan, y por qué son cuatro

| Pregunta | Dónde | Qué deja pasar la anterior |
|---|---|---|
| ¿El formato está bien? | `bin/receta_formato.py` | — |
| ¿Se puede armar? | `ui/motor/armable.js` | Una caja que no recibe ninguna espiga; un recorrido que atraviesa el macizo y une dos huecos en una ranura abierta. |
| ¿Aguanta? | `ui/motor/resiste.js` | Un banco de 90 cm cuyo asiento de 15 mm se parte con alguien sentado. Encajar no es aguantar. |
| ¿Se puede cortar? | `ui/motor/fresas.js` | Una fresa de dos filos en acrílico (derrite y suelda el corte); una de 12 mm en una tuerca ER11; una caja cuadrada sin alivio, que sale con las esquinas redondeadas y no recibe la espiga. |

**¿Aguanta?** busca el tablero que recibe peso, mide la luz libre entre apoyos y lo calcula como viga apoyada con la carga al
medio: flecha `P·L³/(48·E·I)` y tensión `M·c/I`. Los faldones y travesaños de canto que corren bajo el tablero NO cuentan como
apoyos: son parte de la viga, y por eso un faldón de 15 × 100 de canto aporta quince veces más que el tablero acostado. Los
valores de `E` y de rotura son de manual, con factor 4, y no están medidos: sirve para frenar una barbaridad, no para certificar.

**¿Se puede cortar?** `fresas.js` tiene las formas de fresa con lo que hace bien y mal cada una, lo que pide cada material (qué
formas sirven, cuántos filos aguanta, avance por diente, revoluciones y pasada) y el **perfil de la máquina** (`F.MAQUINA`): una
6090 genérica con tuerca ER11, hasta 6,35 mm de vástago, 2500 mm/min y 4 mm por vuelta. `elegir` da la mejor fresa con el porqué
en palabras; `revisar` bloquea lo que no se puede cortar. Cambiar el material cambia la fresa, y eso se ve al instante.

Pedirle un diseño a la IA: `recetaPedir` arma el pedido con `receta_formato.contrato()` (el formato sale de las mismas
constantes que valida, así no se separan) y una receta de ejemplo, se lo manda a la IA de la persona por la entrada estándar, y
devuelve la receta solo si pasa el formato; hasta dos vueltas, diciéndole en la segunda qué le rechazaron. La interfaz la revisa
después con `armable.js` y la dibuja como propuesta: nada toca el disco hasta que la persona aprieta «Guárdalo» (`recetaGuardar`,
que valida de nuevo). «Quita este diseño» deshace un cambio de la IA por vez.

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

### Qué hay y qué no (al día de hoy)

Hay: el formato, el motor de geometría, el visor con bosquejo y vista explosionada, tres recetas de ejemplo, la pantalla que
las muestra agrupadas por tipo de objeto, **un proyecto nuevo desde cero** (tipo, estilo, material, grueso y unión, con la fresa
que elige el motor a la vista), **pedirle un diseño a tu IA con palabras** (`recetaPedir`, `recetaGuardar`) con las cuatro capas
de validación y un paso atrás por cada cambio suyo, **el plano cotado de cada pieza y la lista de compra**, **qué fresa y con qué
revoluciones, avance y pasada**, **si aguanta el peso**, y **los pasos del armado que se miran en 3D**, uno por uno. La app
además va aprendiendo con qué material, grueso, unión y estilo trabajas, y parte de ahí la próxima vez.
**No hay todavía**: pedirlo con fotos, los deslizadores sobre `parametros`, el cajón de fresas del taller (qué fresas tienes de
verdad), el acomodo en la plancha (nesting), el código G, el simulador ni el puente al taller. Talla **no corta nada** por ahora,
y la interfaz lo dice en pantalla.

## Piezas (de [Pieza](https://github.com/pieza-app/pieza))
Talla usa piezas de Pieza, la base de la familia de apps: código probado que se copia a la app (modelo «copiar y adueñarse»).

| Pieza | Versión | Archivos | Qué usa Talla |
|---|---|---|---|
| `actualizaciones` | 0.5.2 | `escritorio/src/pieza/actualizaciones.rs` | Avisa y descarga una versión nueva de Talla, sin tocar las recetas guardadas. |
| `bienvenida` | 0.4.1 | `ui/bienvenida.css`, `ui/bienvenida.js` | El primer uso: idioma, qué es Talla y elegir la IA. |
| `catalogo` | 0.3.1 | `bin/catalogo.py`, `escritorio/src/pieza/catalogo.rs` | La base de `talla-catalogo` (proyectos, uniones y fresas que aporta la gente). Todavía sin tipos. |
| `componentes` | 0.4.0 | `ui/componentes.css`, `ui/componentes.js` | Botones, diálogos (Ajustes), avisos y las filas de «Tu IA». |
| `contrato` | 0.1.4 | `pruebas/contrato.py` | Revisa que cada acción declarada exista, esté simulada y tenga su respuesta. |
| `empaquetado` | 0.2.2 | `herramientas/python.lock` | Arma la app de Mac, Windows y Linux, con `recetas/` y `maquinas/` adentro. |
| `esqueleto` | 0.2.1 |  | De aquí salió el repo: estructura, pruebas, workflows y textos base. |
| `github` | 0.3.2 |  | Workflows, plantillas de issue y las reglas de aporte. |
| `host-tauri` | 0.2.0 | `escritorio/iconos/128x128.png`, `escritorio/iconos/128x128@2x.png`, `escritorio/iconos/32x32.png`, `escritorio/iconos/icon.icns`, `escritorio/iconos/icon.ico`, `escritorio/iconos/icono.png`, `escritorio/src/pieza/enchufe.rs`, `escritorio/src/pieza/host.rs`, `escritorio/src/pieza/mod.rs`, `escritorio/src/pieza/procesador.rs`, `escritorio/src/pieza/protocolo.rs`, `escritorio/src/pieza/sistema.rs`, `escritorio/src/pieza/vigilante.rs` | La app nativa con el WebView del sistema; `src/pieza/` corre las acciones de `acciones.json`. |
| `host-ui` | 0.3.0 | `ui/host.js` | `host.enviar` / `host.responder`, y la vista previa del navegador con `ui/demo.json`. |
| `i18n` | 0.3.1 | `ui/i18n.js` | Español e inglés. Toda frase nueva va a `ui/idiomas/en.json` en el mismo cambio. |
| `ia` | 0.8.0 | `bin/ia.py`, `escritorio/src/pieza/ia.rs` | Llama a la IA que la persona ya tiene (Claude Code, Codex o Gemini) para que escriba una receta. Sin herramientas ni MCP, y lo que escribe la persona va por la entrada estándar. |
| `nucleo` | 0.7.1 | `bin/nucleo.py` | Carpeta de datos, config y el contrato de los scripts (entrada por archivo, salida en el último argumento). |
| `pagina` | 0.1.4 | `docs/pagina-comunes.json`, `docs/pagina.css`, `docs/pagina.js`, `docs/sello-en.svg`, `docs/sello.svg`, `docs/tema.css`, `herramientas/pagina_capturas.mjs` | La página de GitHub Pages y sus capturas. |
| `tema` | 0.4.0 | `ui/tema.css`, `ui/tema.js` | Los colores de toda la interfaz. El visor 3D dibuja sobre fondo transparente, así que sigue el tema. |
| `trabajos` | 0.3.0 | `bin/trabajos.py`, `escritorio/src/pieza/progreso.rs`, `escritorio/src/pieza/trabajos.rs` | Para los cálculos que van a demorar (nesting y código G). Todavía no se usa. |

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
- Contenido de la persona con `esc()` y `data-sin-traducir`. Lo que escribe la persona **nunca** va como argumento de un proceso.
- Archivos de piezas: no se editan aquí (ver «Piezas»). Colores con los tokens de «tema» y botones y diálogos de «componentes».
- Antes de cerrar un cambio: `bash pruebas/correr.sh` y mirar la interfaz (`cd ui && python3 -m http.server 8765`, `?idioma=en`,
  `?bienvenida`), también a 390 px y en claro y oscuro.
- Seguridad (detalle en `SECURITY.md`): CSP sin scripts ni manejadores en línea; todo dato externo validado y escapado; la IA sin
  herramientas ni MCP. Workflows: actions fijadas por SHA con su versión en un comentario, `permissions` mínimos,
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
- **Una medida nueva se prueba por invariante, no por imagen.** Si agregas una unión o una operación, suma su revisión a
  `pruebas/recetas.mjs` (que cada caja reciba su espiga, que nada se salga de la plancha) o a `pruebas/motor.mjs`.
- **Nada que toque la máquina entra sin un chequeo que bloquee**: fuera del área útil, radio interno menor que la fresa,
  profundidad mayor que el largo útil, piezas sin puentes. Un aviso no basta.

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
