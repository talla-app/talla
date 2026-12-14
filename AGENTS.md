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

## Cómo está escrita esta guía

Esta página es lo que hay que saber siempre: los principios, cómo funciona en corto, el mapa, las piezas y las reglas
generales. Lo demás vive en `guia/`, un documento por tema. Cada uno trae cómo funciona ese tema, lo que se midió, lo que
no está medido y las reglas de ese tema.

**Antes de cambiar el código de un tema, lee su guía entera.** Sus reglas obligan igual que las de esta página. Un
comentario del código que dice «AGENTS.md, «Los controles»» habla de la sección con ese nombre, que está en la guía de la
tercera columna.

| Si vas a tocar… | Lee | Secciones con nombre |
|---|---|---|
| el formato de receta, un tipo de objeto, un estilo o una muestra | `guia/receta.md` | — |
| un juego, un repuesto o un mueble de tele y música | `guia/familias.md` | «Repuestos» |
| una revisión de un motor: `armable.js`, `resiste.js`, `fresas.js`, `alcanza.js` | `guia/revisiones.md` | «Las preguntas que se revisan» |
| el acomodo, los recorridos, el código G, un control, la simulación o los DXF y SVG | `guia/corte.md` | «Los controles», «DXF y SVG» |
| el presupuesto, el PDF del proyecto o el modelo para imprimir en 3D | `guia/salidas.md` | — |
| el pedido a la IA, lo que pasa cuando una receta llega, los arreglos o las lecciones | `guia/ia.md` | — |
| las etapas de un diseño nuevo o los encajes que pone Talla | `guia/etapas.md` | «Cómo encajan» |
| un pedido, un modelo o un esfuerzo de la IA (hay que medirlo de nuevo) | `guia/espera.md` | «La espera» |
| la mirada de la IA al dibujo, o las formas que se conservan | `guia/mirada.md` | «La mirada» |
| la conversación con la IA sobre un diseño | `guia/conversar.md` | «Conversar con tu IA» |
| las fotos de referencia, una réplica o el calco | `guia/referencias.md` | «La foto de referencia», «El calco» |
| un componente comprado (botón, ventilador, parlante) | `guia/componentes.md` | «Componentes comprados» |
| las piezas que se parten en dos y su cubrejunta | `guia/piezas-largas.md` | «Piezas largas» |
| lo que se dibuja «en uso» | `guia/uso.md` | «Cómo se usa» |
| el aprendizaje compartido, publicar o la galería | `guia/comunidad.md` | — |
| la mesa de diseño, la capa creativa, el armado, los planos, Ajustes o el aviso de versión | `guia/interfaz.md` | — |
| nada todavía: quieres saber qué hace Talla hoy y qué falta | `guia/que-hay.md` | «Qué hay y qué no» |
| nada todavía: buscas qué hace un archivo | `guia/mapa.md` | — |

Una guía nueva se suma a esta tabla. Si una guía pasa de unos 25 KB, se parte. Lo medido y la historia de un tema van en su
guía, nunca en esta página: esta página se carga entera en cada sesión de trabajo.

## Cómo funciona, en corto

Una **receta** es un JSON de solo datos: el material, la unión, las piezas (su contorno, sus huecos y sus operaciones),
dónde va cada una y los pasos del armado, todo en milímetros reales (`guia/receta.md`). Es la única fuente de verdad: la
pantalla, el 3D, los planos, la lista de compra y el código salen de ella.

1. **Llega una receta**: un ejemplo, un proyecto guardado, uno de la comunidad o un diseño de la IA de la persona. Un
   diseño nuevo va por etapas (la idea, las formas, los encajes y el armado); los encajes los pone Talla cuando la
   respuesta es una sola (`guia/ia.md`, `guia/etapas.md`).
2. **Se revisa**, una pregunta por vez y por separado: el formato, si se arma, si aguanta, si se para, si se puede
   cortar, si los adornos se pueden hacer y si pasa a código (`guia/revisiones.md`). Un diseño que llegó no se bota: se
   muestra con lo que le falta. Lo que un rechazo bloquea es el código para la máquina.
3. **Se mira y se ajusta**: el 3D, la ficha, los planos, la capa creativa y la conversación con la IA
   (`guia/interfaz.md`, `guia/conversar.md`).
4. **Sale**: el código G para el control de la máquina. Lo escribe `ui/motor/` y lo revisa `bin/codigo_revisa.py`, en
   otro lenguaje y sin conocer al que escribe (`guia/corte.md`). Y las otras salidas: el PDF del proyecto, el
   presupuesto, el modelo para imprimir en 3D y los DXF y SVG (`guia/salidas.md`).

Lo que no está medido se dice en cada guía. Nadie ha cortado todavía con un archivo de Talla (`guia/que-hay.md`).

## Mapa del repo

El mapa archivo por archivo está en `guia/mapa.md`.

| Ruta | Qué es |
|---|---|
| `bin/` | Python **solo biblioteca estándar**: lo que corren las apps (las acciones, los formatos y los revisores). El último argumento siempre es el JSON de salida; lo que escribe la persona llega en un JSON de entrada, nunca como argumento. |
| `ui/` | La interfaz única: `index.html` (con CSP), `app.css`, el código propio por módulos (`app.js` es la entrada y `ui/app/` tiene un módulo por área: ver «La interfaz va por módulos»), los motores sin librerías (`ui/motor/`), las piezas de interfaz (ver «Piezas») e `idiomas/en.json`. |
| `escritorio/` | La app de escritorio (Rust + Tauri, pieza «host-tauri»). Lo propio: `src/main.rs`, `src/taller.rs` y `src/comunidad.rs`. `src/pieza/` es de la pieza. |
| `recetas/` | Las recetas de ejemplo. No se editan a mano: las calcula `herramientas/recetas_ejemplo.py`. |
| `pruebas/` | `correr.sh` (todo lo que revisa GitHub; con `rapido`, lo que no pide Python ni navegador) y las pruebas: una por motor (`*.mjs`), una por tema de Python (`test_*.py`, con lo común en `apoyo.py`), una por pantalla en `interfaz/` (las corre `interfaz.mjs`) y `modulos.mjs`. Ninguna llama a una IA de verdad: usan `ia_falsa.py`. |
| `herramientas/` | `revisar_privacidad.sh` (antes de cada commit), `empaquetar.sh`, `recetas_ejemplo.py`, `conocidos.py` (lo que el catálogo tiene que saber de Talla), `limites.py` (escribe `ui/app/limites.js`: los topes que la interfaz toma de Python) y `fresa_para.mjs`. |
| `guia/` | Esta guía, por temas (la tabla de arriba). |
| `docs/` | La página pública (GitHub Pages). |
| `ejemplos/` | Bancos de pruebas del visor, de los planos y de las muestras, fuera de la app. No se empaquetan. |
| `app.json`, `piezas.json`, `acciones.json` | **Pieza** (ver «Piezas»): `app.json` describe la app; `piezas.json` y `acciones.json` los escribe `pieza.py`. |
| `CHANGELOG.md` | Lo que cambia para quien usa la app, en palabras simples (ver «Lo que rodea a un cambio»). |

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
| `host-tauri` | 0.2.1 | `escritorio/iconos/128x128.png`, `escritorio/iconos/128x128@2x.png`, `escritorio/iconos/32x32.png`, `escritorio/iconos/icon.icns`, `escritorio/iconos/icon.ico`, `escritorio/iconos/icono.png`, `escritorio/src/pieza/enchufe.rs`, `escritorio/src/pieza/host.rs`, `escritorio/src/pieza/mod.rs`, `escritorio/src/pieza/procesador.rs`, `escritorio/src/pieza/protocolo.rs`, `escritorio/src/pieza/sistema.rs`, `escritorio/src/pieza/vigilante.rs` | La app nativa con el WebView del sistema; `src/pieza/` corre las acciones de `acciones.json`. |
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

Las generales. Las de cada tema están al final de su guía («Reglas al cambiar esto») y obligan igual.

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
- **Archivos chicos, y pruebas que se corren solas.** Código nuevo de un tema nuevo va en su propio archivo, y su prueba
  en el suyo (`pruebas/<tema>.mjs`, `pruebas/test_<tema>.py` o `pruebas/interfaz/<pantalla>.mjs`): la batería las
  encuentra sola, sin una lista que mantener. Si un archivo pasa de unas 1.500 líneas, o la batería completa de 5
  minutos, se dice en ese momento y se parte antes de seguir agregando. Un cambio, una rama y commits chicos.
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
- **Un tope que la interfaz comparte con Python se escribe una sola vez, en Python.** `herramientas/limites.py` lo copia a
  `ui/app/limites.js`, que no se edita a mano, y la interfaz lo importa de ahí. Un tope nuevo: decláralo en su módulo de
  `bin/`, súmalo a `limites()` y corre `python3 herramientas/limites.py`. La batería falla si el archivo no está al día o si
  un módulo vuelve a declarar uno de esos nombres. Lo que escribe uno y revisa otro (el código G, los DXF, el modelo 3D)
  no va ahí: el revisor tiene su copia a propósito, con su prueba espejo.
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
- **Talla no manda nada sola.** Conectarse es una elección (config `comunidad`, apagada de fábrica) y solo descarga.
  Compartir muestra el texto exacto y abre el navegador: lo envía la persona. Publicar deja un archivo en la carpeta del
  proyecto y abre un formulario vacío: lo arrastra y lo envía la persona. La galería baja la lista solo cuando la persona
  lo pide, o si ya se conectó. Ninguna acción hace un envío por su cuenta.
- **Lo que el catálogo lleva copiado cambia en los dos repos.** De `bin/`: `foto_formato.py`, `paquete.py`,
  `proyecto_formato.py`, `receta_formato.py`, `aprendizaje_formato.py` y `catalogo.py`. De `ui/motor/`: `geometria.js`,
  `adornos.js` y `plano.js`, con que el catálogo dibuja el plano de cada pieza de un proyecto publicado. Viven también en el
  repo del catálogo, que revisa la huella de cada uno. Después de cambiar uno: `python3 herramientas/conocidos.py --copiar
  <catálogo>/herramientas`, y eso va allá en un pull request. Si no, el catálogo deja entrar algo que la app no acepta al
  bajar, o al revés, o muestra un plano que no es el de la app. Los de `bin/` importan solo la biblioteca estándar y otras
  copias, y los tres del motor se bastan solos: no cargan nada más de la app (`pruebas/test_comunidad.py` lo revisa).
- **Una medida nueva se prueba por invariante, no por imagen.** Si agregas una unión o una operación, suma su revisión a
  `pruebas/recetas.mjs` (que cada caja reciba su espiga, que nada se salga de la plancha) o a `pruebas/motor.mjs`.
- **Una cuenta que se acelera responde lo mismo que la lenta.** El índice de cajas de `ui/motor/corte.js`
  (`C._geo.indice`) y el de `G.separacion` en `ui/motor/geometria.js` dejan fuera solo lo que no puede cambiar la
  respuesta. Sus pruebas los comparan, número por número, con la cuenta que recorre todo (`pruebas/corte.mjs` y
  `pruebas/motor.mjs`), y `pruebas/corte.mjs` le pone un tope de tiempo a una receta de curvas densas. Simplificar o
  redondear puntos cambia el código G: eso no es un arreglo de velocidad.
- **Nada que toque la máquina entra sin un chequeo que bloquee**: fuera del área útil, radio interno menor que la fresa,
  profundidad mayor que el largo útil, piezas sin puentes. Un aviso no basta.
- **Una acción nativa recibe un id, nunca una ruta.** La ruta la arma Rust (`taller.rs`), con la misma lista blanca del id
  que usa Python.

## Lo que rodea a un cambio
Un cambio está listo cuando la app **y lo que la cuenta** dicen lo mismo. Antes de empezar, anota qué tipo de cambio es; al terminar,
revisa cada fila ("no aplica" se decide, no se supone):

| Si el cambio… | Deja al día |
|---|---|
| agrega o cambia una función | la página (`docs/`: funciones, «cómo funciona», comparación, preguntas frecuentes), el README, la guía de su tema en `guia/` (con lo medido y lo que no) y `guia/que-hay.md` |
| cambia lo que se ve | capturas de la página y del README (datos ficticios, español e inglés, normal y celular) e imagen para compartir si sale esa vista |
| cambia un flujo o un paso | instrucciones paso a paso, preguntas frecuentes, textos de la bienvenida e instalación si la toca |
| quita algo | bórralo de la página, el README y las guías: nada que prometa lo que ya no hace |
| cambia el formato de datos o el puente | la documentación del formato (`guia/receta.md`), `ejemplos/` si existe y esta guía |
| cambia carpetas, reglas o pruebas | esta guía (`AGENTS.md`), la guía del tema en `guia/` y `CONTRIBUTING.md` |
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
