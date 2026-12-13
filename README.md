# Talla

**Diseña muebles, letreros y cajas, y córtalos en tu fresadora CNC sin saber CAD ni código G.** Eliges un proyecto, lo giras,
lo abres en el aire para ver cómo encaja cada pieza, y Talla te dice qué comprar, qué fresa usar y cómo armarlo, y te deja el
código para tu máquina ya revisado.

Lo distinto: la IA que ya tienes instalada escribe una **receta** de solo datos, que Talla valida antes de dibujar nada. La
geometría y el código G los hace código determinista y probado, nunca la IA.

> Talla está empezando: hoy muestra proyectos en 3D con su ficha, te deja hacer uno nuevo **viendo y entendiendo cada opción
> antes de elegirla** (el tipo de objeto, ahora también juegos como un arcade de sobremesa o uno de pie, cuyas piezas largas Talla parte en dos para que quepan en tu máquina, repuestos planos o en capas (nada de lo que dependa la seguridad), y muebles para la tele y la música, que saben lo que mide lo que va encima, el estilo entre catorce, el material y la unión, con el material que Talla sugiere para lo que
> elegiste) o pedírselo a tu IA con palabras y, si quieres, **con fotos de referencia** de algo que te gusta o **como réplica
> de algo que existe**, con las medidas del original, y **con tu logo o tu dibujo calcado línea por línea**, **diseña con
> las tablas y los fierros que ya tienes**, te dice **qué fresa usar y con qué revoluciones, avance y pasada**, revisa **si
> aguanta el peso y si se para solo** antes de que lo cortes, te lo muestra **en uso** (una lámpara con su ampolleta y su
> cable, una repisa colgada con sus libros, un banco con alguien sentado), y te da el plano cotado de cada pieza, la lista de lo que hay que comprar y los
> pasos del armado, uno por uno en 3D, y todo eso **en un PDF para llevarlo al taller**, sin precios. Puedes ponerle
> **adornos calados o grabados**, y Talla **acomoda las piezas en la
> tabla, escribe el código G para el control de tu máquina (Mach3, GRBL, Mach4 o LinuxCNC), lo hace revisar por un segundo
> programa y te muestra la simulación del corte**. GRBL, Mach4 y LinuxCNC están sin probar en máquina. Si armas el código
> con otro programa, te deja **el mismo acomodo en DXF y SVG**, con una capa por tipo de corte; el código de ese programa no
> lo revisa Talla, y nadie ha abierto todavía estos archivos en un programa de CAM.
> También te arma **el presupuesto en PDF para tu cliente**: Talla pone el material y el tiempo de máquina, y tú los valores.
> Y si tienes una impresora 3D, te deja **el modelo en STL y en 3MF**, armado como maqueta o con las piezas sueltas, a la
> escala que cabe en tu impresora. Nadie ha impreso todavía un modelo de Talla.
> Un diseño nuevo **va por etapas** (la idea, las formas, los encajes y el armado) y ves en cuál va; los encajes de un
> mueble simple los pone Talla sin esperar a tu IA, y si una etapa se detiene, ves dónde y por qué. Si un encaje se puede
> hacer de más de una manera, elige tu IA, y después ves cada manera dibujada en tus piezas y la puedes cambiar.
> Antes de diseñar, **tu IA te pregunta lo que le falta**: cómo se para, dónde va la luz, cuántas partes tiene.
> Un proyecto puede llevar **hasta cuatro materiales**, como una lámpara con la base de terciado y la pantalla de acrílico.
> Talla revisa cada pieza en su material, elige la fresa de cada uno, te avisa lo que no se puede encajar entre dos
> materiales y escribe un programa por cada paño de cada material.
> Con un diseño a la vista, **conversas con tu IA como con un diseñador**: eliges una o varias piezas (en la lista o
> tocándolas en el 3D), o el diseño entero, y le preguntas por qué es así o si aguanta. Una pregunta no cambia nada. Si
> sale un cambio, Talla te pregunta si lo quieres y te dice por qué; con un sí, tu IA toca solo las piezas que ese cambio
> nombra, y lo deshaces con un paso.
> **Un diseño de tu IA que no pasa una revisión no se pierde**: Talla arregla sola lo que tiene una sola respuesta, te
> muestra qué le falta y anota la regla que falló para el pedido siguiente, sin sacar nada de tu computador.
> Las fotos de referencia (hasta cuatro) van a tu IA sin la ubicación ni los datos de la cámara, y le sirven solo para la
> forma: lo que vuelve pasa por las mismas revisiones. Claude y ChatGPT (Codex) pueden mirar fotos; Gemini todavía no.
> **Tu IA mira lo que dibujó**: en un diseño nuevo, Talla dibuja el proyecto armado desde cuatro lados y se lo muestra a
> tu IA, que corrige lo que ve mal antes de seguir y te dice qué vio y por qué. Medido con Claude en tres diseños de
> prueba: vio los dos errores y no tocó el que estaba bien. Falta probarlo con un diseño hecho entero por tu IA.
> Un logo o un dibujo exacto no lo dibuja tu IA: Talla lo calca desde la imagen, y tu IA decide solo en qué pieza va y de
> qué tamaño. Va grabado, o calado si no tiene partes cerradas por dentro. Nadie ha cortado uno todavía.
> «Cómo se usa» dibuja el proyecto terminado y en su lugar, y dice lo que le falta para usarse y la CNC no corta (la
> ampolleta, el colchón, los tarugos de la pared). Es una referencia para mirar: no cambia el diseño ni lo que se corta.
> En una réplica, tu IA puede buscar en internet las medidas del original solo si aprietas el botón, y te dice de dónde las
> sacó para que las revises. Es la única vez que tu IA usa una herramienta, y es solo la de buscar. Una réplica que
> publicas en la comunidad va con el aviso «Basado en…».
> Si quieres, te conectas al **aprendizaje de la comunidad**: Talla descarga en qué reglas fallan los diseños de todos, y
> compartir lo tuyo (solo nombres de reglas y números) lo decides y lo envías tú, desde tu navegador.
> Cuando un proyecto te quedó bien, lo puedes **publicar con una foto de cómo quedó**, y **bajar los que hicieron otras
> personas** para cortarlos en tu máquina. La foto sale sin la ubicación ni los datos de la cámara, y también lo envías tú.
> Nadie ha cortado todavía con un archivo de Talla: los números salen de tablas, así que la primera vez se corre en el aire.
> La máquina nunca parte sola: la partida la aprieta una persona.

**[Descargar](https://github.com/talla-app/talla/releases/latest) · [Página](https://talla-app.github.io/talla/) · [Probar en el navegador](https://talla-app.github.io/talla/demo/) ·
[Cómo aportar](CONTRIBUTING.md)**

- **Mac** (Apple Silicon, macOS 15): `curl -fsSL https://raw.githubusercontent.com/talla-app/talla/main/instalar.sh | bash`
- **Linux**: `curl -fsSL https://raw.githubusercontent.com/talla-app/talla/main/instalar.sh | bash`
- **Windows**: `irm https://raw.githubusercontent.com/talla-app/talla/main/instalar.ps1 | iex`

Cada instalador baja la última versión de los Releases de este repo y revisa su huella SHA-256 antes de instalar.

## Cómo está hecha

Una sola interfaz web (`ui/`) para todas las plataformas, la app de Mac, Windows y Linux en `escritorio/`
(Rust + Tauri) y los scripts en `bin/` (Python, solo biblioteca estándar). El motor 3D es propio, sin
librerías, en `ui/motor/`. Lo común viene de
[Pieza](https://github.com/pieza-app/pieza): ver `AGENTS.md` (la guía para personas y para cualquier IA) y `piezas.json`.

```bash
bash pruebas/correr.sh                       # todas las pruebas (motores, contrato, Python, interfaz con Playwright, privacidad)
bash pruebas/correr.sh rapido                # mientras trabajas: sin Python ni navegador, menos de un minuto
node pruebas/interfaz.mjs corte              # una sola sección del navegador (--lista dice cuáles hay)
cd ui && python3 -m http.server 8765         # la vista previa: http://localhost:8765/?bienvenida · ?idioma=en · ?tema=oscuro
```

## Talla in English

**Design furniture, signs and boxes, and cut them on your CNC router without knowing CAD or G-code.** Pick a project, turn it
around, open it up in mid-air to see how every part fits, and Talla tells you what to buy, which bit to use and how to put it
together, and leaves you the code for your machine, already checked.

What's different: the AI you already have writes a data-only **recipe**, which Talla validates before drawing anything. The
geometry and the G-code come from deterministic, tested code — never from the AI.

> Talla is just starting: today it shows projects in 3D with their details, lets you start a new one **seeing and
> understanding every option before you pick it** (the kind of object, now also games such as a tabletop arcade or an upright one, whose long parts Talla splits in two so they fit your machine, flat or layered spare parts (nothing that safety depends on), and TV and music furniture that knows the size of what goes on top, one of fourteen styles, the material and the joint, with the
> material Talla suggests for what you chose) or ask your AI
> for one in your own words and, if you want, **with reference photos** of something you like or **as a replica of
> something that exists**, with the original's measurements, and **with your logo or drawing traced line by line**, **designs with the boards
> and bars you already have**, tells you **which bit to use and at what
> speed, feed and depth per pass**, checks **whether it will hold the load and stand on its own** before you cut it, shows it to you **in use** (a lamp with its bulb and
> its cable, a shelf hung with its books, a bench with someone sitting on it), and gives you the dimensioned
> plan for every part, the shopping list and the assembly steps one by one in 3D, and all of it **in a PDF to take to the
> workshop**, with no prices. You can add **decorations, cut through or
> engraved**, and Talla **lays the parts out on the board, writes the G-code for your machine's control (Mach3, GRBL, Mach4
> or LinuxCNC), has a second program check it and shows you the cut as a simulation**. GRBL, Mach4 and LinuxCNC are not
> tested on a machine. If you make the code with another program, it gives you **the same layout as DXF and SVG**, with one
> layer per kind of cut; Talla does not check that program's code, and nobody has opened these files in a CAM program yet.
> It also builds **the quote for your client as a PDF**: Talla fills in the material
> and the machine time, and you enter your rates. And if you have a 3D printer, it gives you **the model as STL and 3MF**,
> assembled as a scale model or as loose parts, at the scale that fits your printer. Nobody has printed a Talla model yet.
> A new design **goes in steps** (the idea, the shapes, the joints and the assembly) and you see which one it is on;
> Talla places the joints of a simple piece of furniture without waiting for your AI, and if a step stops, you see
> where and why. If a joint can be made in more than one way, your AI picks one, and then you see each option drawn on
> your parts and can change it.
> Before designing, **your AI asks what it is missing**: how it stands, where the light goes, how many parts it has.
> A project can use **up to four materials**, like a lamp with a plywood base and an acrylic shade. Talla checks each
> part in its own material, picks the bit for each one, warns you about what can't be joined between two materials and
> writes one program for each sheet of each material.
> With a design on screen, **you talk it over with your AI like with a designer**: you choose one or more parts (in the
> list or by tapping them in 3D), or the whole design, and ask why it is like that or whether it holds. A question changes
> nothing. If a change comes out of it, Talla asks whether you want it and tells you why; with a yes, your AI touches only
> the parts that change names, and you undo it in one
> step.
> **A design from your AI that fails a check is not lost**: Talla fixes by
> itself what has only one right answer, shows you what is missing and notes the rule that failed for the next request,
> without anything leaving your computer. The reference photos (up to four) go to your AI without the location or the camera
> data, and they only guide the shape: what comes back goes through the same checks. Claude and ChatGPT (Codex) can look at
> photos; Gemini can't yet. **Your AI looks at what it drew**: in a new design, Talla draws the assembled project from four
> sides and shows it to your AI, which corrects what it sees wrong before going on and tells you what it saw and why.
> Measured with Claude on three test designs: it saw the two mistakes and left the good one alone. It is not tested yet
> with a design made entirely by your AI. An exact logo or drawing is not drawn by your AI: Talla traces it from the image, and your AI
> only decides which part it goes on and how big. It is engraved, or cut through if it has no closed parts inside. Nobody
> has cut one yet. "How it is used" draws the finished project in its place, and says what it still needs to be used
> that the CNC does not cut (the bulb, the mattress, the wall plugs). It is a reference to look at: it does not change the
> design or what is cut. For a replica, your AI can look up the original's measurements online only if you press the
> button, and it tells you where it got them so you can check them. It is the only time your AI uses a tool, and it is
> only search. A replica you publish to the community goes with the notice “Based on…”. If you want, you connect to **the community's learning**: Talla downloads which
> rules everybody's designs fail, and sharing yours (only rule names and numbers) is your decision and you send it yourself,
> from your browser. When a project turns out well, you can **publish it with a photo of the result** and **download what
> other people built** to cut it on your machine. The photo goes out without the location or the camera data, and you send
> it yourself too. Nobody has cut with a Talla file yet: the numbers come from tables, so the
> first run is in the air. The machine never starts on its own: a person presses start.

Free and open source (AGPL-3.0). [Download](https://github.com/talla-app/talla/releases/latest) · [Website](https://talla-app.github.io/talla/).

[![Hecho con Pieza](https://pieza-app.github.io/pieza/sello.svg)](https://pieza-app.github.io/pieza/)
