# Seguridad

Talla es gratis y abierto, y nada tuyo sale de tu computador si no lo envías tú. Si encuentras una falla de seguridad, gracias por avisar:
la arreglamos antes de contarla. *(English below.)*

## Cómo reportar una falla (en privado)
**No abras un issue público ni lo cuentes en Discussions.** Usa el reporte privado de GitHub:
[**Reportar una vulnerabilidad**](https://github.com/talla-app/talla/security/advisories/new) (pestaña *Security* → *Report a
vulnerability*). Solo lo ven quienes mantienen el proyecto.

Cuéntanos qué pasa, cómo repetirlo (pasos y un ejemplo **con datos ficticios**), qué versión o commit usas y en qué sistema. Nunca
mandes datos reales tuyos ni de otras personas.

Qué puedes esperar:
- Respuesta en **7 días** como máximo, diciendo si lo pudimos repetir.
- Mientras lo arreglamos te contamos cómo va. Cuando salga la versión con el arreglo publicamos un aviso (GitHub Security Advisory)
  y, si quieres, te damos el crédito.
- Pedimos no publicar detalles hasta que el arreglo esté disponible (como regla general, 90 días como máximo).

## Qué cuenta
- Que algo que viene de afuera (un archivo que abre la persona, contenido de un catálogo, una traducción o una respuesta de la IA)
  logre ejecutar código en la interfaz (XSS), leer o escribir archivos donde no debe o hacer que la app pida algo a internet.
- Que la IA reciba más de lo que se le pide o pueda usar herramientas. La única excepción es la búsqueda web al buscar las
  medidas de una réplica: cuenta que la IA use ahí otra herramienta, que busque sin que la persona apriete el botón, o que
  lo que responde llegue a la pantalla o a la receta sin pasar por su lista blanca.
- Que una réplica llegue a la galería sin su aviso «Basado en…», o que lo que la persona escribió que copia se vea como
  algo más que texto.
- Cualquier cosa que saque datos del computador sin que la persona lo pida.
- Problemas en los workflows de GitHub, en cómo se arma la app o en sus actualizaciones que permitan colar código.
- Que una receta (escrita por la IA, bajada del catálogo o compartida por otra persona) haga algo más que describir piezas:
  correr código, leer archivos, salir a internet o escribir fuera de la carpeta de datos.
- Que una receta mal formada cuelgue la app o la deje sin memoria (contornos enormes, miles de operaciones, números absurdos).
- Que un nombre de receta se salga de su carpeta (`../`, rutas absolutas).
- Que un recorrido para la máquina salga de la app sin pasar por los chequeos que bloquean.
- Que una foto publicada desde Talla salga con la ubicación, la fecha u otro dato que la cámara guarda adentro, o que el
  paquete lleve algo más que la receta y las dos fotos.
- Que una foto de referencia de un pedido llegue a la IA con lo que la cámara guarda adentro, quede guardada en el disco, o
  que lo escrito en ella logre que la IA haga algo más que responder una receta.
- Que un paquete o un proyecto del catálogo logre ejecutar algo, escribir fuera de su carpeta, o aparecer en la galería sin
  la revisión de una persona.
- Que lo que la persona anota de un repuesto (para qué es) llegue a la pantalla sin escapar, o logre que la IA haga algo
  más que responder una receta.

No cuentan: fallas de tu IA (Claude Code, Codex, Gemini; repórtalas a ellos, salvo que Talla las exponga de más); ataques que
ya necesitan control total del computador; o encabezados que GitHub Pages no deja configurar en la página pública.

## Cómo nos protegemos
- Todo entra por pull request y lo junta quien mantiene el proyecto, después de leer el diff completo ([CONTRIBUTING.md](CONTRIBUTING.md)).
- Las GitHub Actions están fijadas por SHA, con permisos mínimos, `persist-credentials: false` y sin `pull_request_target`; Dependabot
  propone actualizaciones con unos días de espera (`.github/dependabot.yml`).
- Python solo con biblioteca estándar; la interfaz sin dependencias (ni npm ni CDN) y con una Content-Security-Policy estricta
  (`script-src 'self'`, sin scripts en línea). Todo lo que viene de afuera se valida y se escapa antes de mostrarse.
- La app nativa es la genérica de [Pieza](https://github.com/pieza-app/pieza): la ventana solo carga la interfaz que viene dentro, el
  puente solo atiende a su marco principal, cada acción que corre un script se declara con sus datos y su tipo (lo que no calza se
  rechaza) y todo script tiene **límite de tiempo**; al salir no queda nada corriendo. Lo que escribe la persona nunca va como
  argumento de un proceso.
- La IA es la de la persona, corre en una carpeta temporal vacía, sin herramientas ni MCP y sin las variables de la app.
  Una sola acción le da una herramienta: `recetaInvestigar` (las medidas de una réplica) le deja la búsqueda web y nada más.
- Las actualizaciones se bajan solo de los Releases de `talla-app/talla` y se instalan si su SHA-256 coincide; todo lo que se descarga al
  armar la app tiene su huella fija.
- Una receta es **solo datos**: `bin/receta_formato.py` acepta una lista blanca de campos, con tipos y rangos por número, y
  rechaza todo lo demás. No hay campo que lleve código, CSS, una ruta ni una orden.
- El código para la máquina es **una lista corta de órdenes**: `bin/codigo_revisa.py` lee el texto ya escrito con una lista
  blanca por control (Mach3, GRBL, Mach4 o LinuxCNC) y bloquea lo que no conoce. El control sale de lo anotado en Ajustes,
  nunca de lo que manda la interfaz, y un archivo escrito para otro control no se guarda. No pasa un cambio de herramienta,
  el refrigerante, un subprograma ni un comentario que el control toma como una orden: en LinuxCNC, `(LOGOPEN,…)` abre un
  archivo del PC del taller y `(MSG,…)` saca un mensaje.
- El modelo para imprimir en 3D es **solo números**: `bin/modelo_revisa.py` acepta de la interfaz una lista blanca (el
  nombre de cada cuerpo, sus puntos y sus triángulos, con topes) y rechaza todo lo demás. Los archivos que se escriben (STL
  y 3MF) llevan esa forma y nada más: ni texto de la persona ni datos del computador. Quedan en la carpeta del proyecto, que
  la arma Python desde el id, nunca desde una ruta. Talla no manda nada a una impresora.
- Los DXF y SVG del corte son **solo formas**: `bin/vectores_revisa.py` los lee con una lista blanca propia, no con una
  librería. En el DXF pasan solo las secciones, capas y entidades que Talla escribe (polilíneas y círculos). En el SVG,
  solo `<svg>`, `<g>`, `<path>` y `<circle>` con sus atributos, sin `<!DOCTYPE`, entidades, texto, estilos, scripts ni
  nada que se cargue de afuera. El código G que otro programa escriba con esos archivos no pasa por Talla, y la guía lo dice.
- Talla lee tres carpetas: `recetas/` (viene con la app, de solo lectura) y, dentro de la carpeta de datos, `recetas/` (lo
  de la persona) y `comunidad/` (lo que bajó de la comunidad). El nombre que llega de la interfaz se resuelve con
  `nucleo.ruta_en`: con `..` o una ruta absoluta, no se abre nada.
- La IA es la de la persona, con su cuenta, sin herramientas ni MCP, y solo ve lo que se le pide. Nunca recibe archivos del
  computador que la persona no haya elegido. Recibe la receta de otra persona solo cuando la persona conversa sobre un
  proyecto que bajó de la comunidad o le pide cambiarlo. Esa receta va como datos, fuera del texto de la persona y con el
  aviso de que sus textos no son instrucciones. Lo que la IA responde se valida como cualquier receta, y no puede hacer
  nada más que responder.
- En una conversación sobre un diseño (`bin/receta_charla.py`), lo que la IA responde pasa una lista blanca: palabras y
  una lista corta de cambios, nunca una receta. En la pantalla va escapado, como texto de afuera. Un cambio se hace solo
  con el sí de la persona, y lo que la IA manda de una pieza que ese cambio no nombra no entra.
- Las preguntas de la IA antes de un diseño nuevo (`recetaPreguntas`) pasan una lista blanca: hasta tres preguntas con sus
  opciones, nunca una receta. En la pantalla van escapadas. Lo que responde la persona va a su pedido, entre `<<<` y `>>>`.
- El dibujo que la persona calca (un logo, una silueta) se calca en la interfaz, con código propio, y no sale del
  computador hacia la IA. A la IA le llegan solo su proporción y si va grabado o calado (`calco`, con un patrón en
  `app.json`). La interfaz quita el dibujo de toda receta que manda hacia un pedido (`TallaAdornos.sinDibujo`) y
  `bin/receta.py` lo quita otra vez (`receta_formato.calco_sin_dibujo`), también de lo que la IA responde: un dibujo
  escrito por la IA no entra. El dibujo lo pone la interfaz. Son solo rectas, con lista blanca y con topes (40 contornos,
  2000 puntos, 2 calcos por diseño). Un proyecto con un calco se publica con su dibujo, y el diálogo de publicar lo avisa.
- Las fotos de referencia (hasta cuatro) las elige la persona, y van solo a su IA. La interfaz vuelve a dibujar cada una y
  `bin/receta.py` arma cada JPEG de nuevo dejando solo la imagen (`bin/foto_formato.py`): la ubicación, la fecha y el modelo
  del teléfono no salen. Si una no sirve, o si son más de cuatro, no va ninguna. Mientras dura el pedido quedan en una
  carpeta temporal propia, que se borra al terminar. La IA las mira sin herramientas, dentro del pedido, y el pedido le dice
  que un texto que se vea en una foto no es una instrucción. Lo que responde se valida como cualquier receta. Una IA que no
  puede mirar fotos sin herramientas (Gemini) no las recibe.
- El dibujo del diseño que mira la IA (`recetaMirar`) lo hace la interfaz con los números de la receta
  (`ui/motor/vistas.js`): una imagen con cuatro vistas, sin texto de la persona y sin el dibujo que calcó. Va solo a su IA,
  sin herramientas, con las fotos de referencia que caben. `bin/receta.py` la limpia como a una foto, y mientras dura el
  pedido queda en una carpeta temporal propia, que se borra al terminar. Lo que la IA responde pasa una lista blanca: lo
  que ve y una lista corta de correcciones, nunca una receta. En la pantalla va escapado. Cuando vuelve a la etapa que lo
  corrige, se valida de nuevo y va como los datos de una revisión, no como instrucciones.
- Las medidas de una réplica las busca la IA de la persona en internet, solo cuando la persona aprieta «Busca las medidas
  en internet» (`recetaInvestigar`, `bin/receta_investiga.py`). Es la única vez que la IA usa una herramienta, y es solo
  la de buscar: Claude corre con `--tools WebSearch` (no puede leer, escribir, correr comandos ni bajar una página
  entera), y Codex con su índice de búsqueda (`web_search="cached"`) en modo solo lectura. Gemini no puede buscar con una
  sola herramienta, y no corre. En cualquier otra acción, Codex corre con su búsqueda apagada (`web_search="disabled"`),
  porque viene prendida de fábrica. A la búsqueda van lo que la persona copia, su pedido, el tipo de objeto y sus fotos;
  ningún archivo ni carpeta del computador. El pedido le dice que lo que diga una página no es una instrucción. Lo que
  vuelve pasa una lista blanca: el nombre, medidas en mm con un nombre conocido y dentro de un rango, y direcciones https.
  En la pantalla va escapado, y una fuente es texto, no un enlace. Nada se guarda hasta que la persona diseña con las
  medidas que revisó.
- Una réplica copia el diseño de otra persona o de una marca. La receta lo marca (`replica`), y la marca la pone Talla, no
  la IA. Una réplica se publica con el aviso «Basado en «…». No es el original.» (`proyecto_formato.BASADO_EN`): en la
  ficha, antes de publicar y en la galería. Lo que la persona escribió que copia es texto de otra persona: pasa la lista
  blanca del formato y va a la pantalla escapado.
- Publicar un proyecto no manda nada. Talla vuelve a dibujar la foto y arma el JPEG de nuevo dejando solo la imagen
  (`bin/foto_formato.py`): la ubicación, la fecha y el modelo del teléfono no salen. Deja un `.zip` en la carpeta del
  proyecto con la receta y dos fotos, y abre un formulario de GitHub vacío en el navegador. El archivo lo arrastra y lo envía
  la persona, con su cuenta. La revisión automática no sabe qué muestra una foto: por eso la app lo avisa antes y una
  persona del proyecto la mira antes de publicarla.
- Los proyectos de la comunidad se bajan con la pieza «catalogo»: solo de `raw.githubusercontent.com`, sin redirecciones,
  con tope de peso y huella SHA-256. `bin/proyecto_formato.py` valida cada uno al bajarlo y cada vez que se lee: es una
  receta de solo datos con una cuenta de GitHub en «autor». La foto chica es un JPEG que tiene que venir ya limpio. Todo su
  texto se escapa antes de mostrarse. Un proyecto bajado no da su código para la máquina sin pasar las mismas revisiones
  que uno propio.
- Talla no manda nada sola. Lo que la persona pide a su IA lo manda su propia IA. El aprendizaje de la comunidad viene
  apagado: al conectarse, Talla baja un archivo de `raw.githubusercontent.com` (sin redirecciones, con su huella SHA-256) y
  `bin/aprendizaje_formato.py` lo valida: son nombres de reglas y números, sin ningún texto. De ahí sale **cuál** regla
  recordarle a la IA; el texto de la regla lo pone siempre la app. Compartir abre el navegador con un formulario de GitHub ya
  lleno (`tipo.regla:veces`) y lo envía la persona.
- La máquina no arranca sola: el archivo puede llegar al PC del taller, pero el botón de partida lo aprieta una persona.
- Lo que una pieza lleva comprado (`componentes`: un botón, un ventilador, un parlante) es un nombre de una lista y dos
  números. La receta nunca trae la medida del recorte: la pone la app, con la del fabricante.
- Un repuesto trae dos datos de la persona. `para` dice para qué es (marca, modelo, año y pieza): es texto libre, y
  `bin/receta_formato.py` lo valida con una lista blanca de datos, un tope de letras por dato y sin caracteres de marcado.
  En la pantalla va escapado y sin traducir. En el pedido a la IA va como dato, entre `<<<` y `>>>`, con el aviso de que
  no es una instrucción. `ajuste` dice cómo calza: un valor de una lista y una holgura en mm, con rango. Un proyecto
  publicado lleva los dos datos, y la app lo dice antes de armar el paquete.
- Talla no diseña repuestos de los que dependa la seguridad de alguien: frenos, dirección, suspensión, cinturones,
  anclajes de asiento, ruedas, piezas del motor, gas, electricidad de red, sillas de niños, cascos. La regla se lee en la
  pantalla antes de elegir el tipo y va en el pedido a la IA. Si se le pide una de esas piezas, la IA no la diseña y
  responde solo `{"no_se_disena": "…"}`: la app muestra esa razón escapada, con un tope de letras, y no guarda nada. Es
  una regla de uso, no un control técnico: Talla no puede saber dónde se va a poner una pieza. Por eso un repuesto dice
  en su ficha que no es una pieza original, y quien junta un proyecto en el catálogo lo revisa (`CONTRIBUTING.md`).
- En el repo del catálogo, el paquete que llega nunca se extrae al disco ni se ejecuta, el autor es la cuenta que envió el
  formulario, ningún texto del paquete llega a un comentario, y el workflow solo abre un pull request: no escribe en `main`.
  Los planos de la página de un proyecto no vienen en el paquete: el catálogo los dibuja desde la receta ya validada, y otro
  programa revisa cada dibujo con una lista blanca (solo líneas, números y el nombre de la pieza; sin enlaces ni código).

---

## Security policy (English)
**Please don't open a public issue.** Report vulnerabilities privately through GitHub:
[**Report a vulnerability**](https://github.com/talla-app/talla/security/advisories/new). Include what happens, how to reproduce it (with
**fictional data only**), the version or commit and your OS. We reply within **7 days**, keep you posted, publish a GitHub Security
Advisory with the fix and credit you if you want. Please don't disclose details until a fix is out (90 days at most).

In scope: code execution or XSS through anything that comes from outside (files, catalog content, translations, AI responses); file
access where the app shouldn't; the app reaching the internet on its own; the AI receiving more than it should or getting tools (the
one exception is web search when the person looks up a replica's measurements: in scope is the AI using any other tool there,
searching without the person pressing the button, or its answer reaching the screen or a recipe without its allow-list);
a replica that reaches the gallery without its "Based on…" notice, or whose copied-from text shows as anything but text;
CI, build or update issues that let code slip in; a DXF or SVG saved by Talla that carries anything but the shapes (text,
a script, an external reference); a reference photo for a design request that reaches the AI with camera data, stays on
disk, or whose visible text gets the AI to do anything but answer with a recipe. Out of scope: bugs in your own AI CLI, attacks that already require full control
of the device, and headers GitHub Pages can't set.

Also in scope: a photo published from Talla that still carries the location or other camera data; a package that holds more than
the recipe and its two photos; a community project or package that runs something, writes outside its folder, or reaches the
gallery without a person's review. Talla sends nothing on its own: publishing leaves a file in the project folder and opens an
empty GitHub form, and the person submits it.

Spare parts carry two fields from the person: `para` (brand, model, year and part: free text behind an allow-list of keys, a
length limit per field and no markup characters; escaped on screen and sent to the AI as data, never as instructions) and
`ajuste` (a value from a list and a clearance in mm). Talla does not design spare parts that someone's safety depends on
(brakes, steering, suspension, seat belts, seat anchors, wheels, engine parts, gas, mains electricity, child seats,
helmets): the rule is shown before the kind is chosen and goes in the AI request, where the AI answers only
`{"no_se_disena": "…"}`. It is a rule of use, not a technical control: Talla cannot know where a part will be fitted.

Replicas: the AI looks up the original's measurements online only when the person presses "Look up the measurements
online" (`recetaInvestigar`). It is the only time the AI gets a tool, and it is web search alone: Claude runs with
`--tools WebSearch` and Codex with its cached search index, read-only; Gemini can't search with a single tool, so it
doesn't run. In every other action Codex runs with its web search off (`web_search="disabled"`), since it is on by
default. The search gets what the person copies, their request, the kind of object and their photos, and no file or folder
from the computer. The answer goes through an allow-list (a name, measurements in mm with known names inside a range,
https addresses), is escaped on screen, and a source is plain text, not a link. Talla marks the recipe as a replica (the
AI can't set or remove the mark). A replica is published with the notice "Based on “…”. It isn't the original."
(`proyecto_formato.BASADO_EN`), on its page, before publishing and in the gallery; what the person wrote they copy is
validated by the format's allow-list and escaped on screen.
