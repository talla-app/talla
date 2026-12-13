# Cómo aportar a Talla

Talla es gratis y abierto, y lo hacemos entre todos. Hay lugar para cualquiera, programes o no. *(English below.)*

## Sin programar
- **Un proyecto**: una receta que te resultó, con una foto de la pieza cortada. Es lo más valioso que puedes mandar.
- **Probarla con tu máquina**: cuéntanos qué fresadora tienes, qué control usa (Mach3, GRBL, LinuxCNC…) y qué área útil tiene.
  Si corriste un archivo de Talla en GRBL, Mach4 o LinuxCNC, cuéntalo: esos tres controles están sin probar en máquina.
- **Abrir los DXF y SVG en tu programa de CAM** (VCarve, Fusion, Carbide Create, Estlcam…): cuéntanos si las capas, la
  medida y el cero llegaron bien. Nadie los ha abierto todavía en uno.
- **Una unión o una fresa**: cómo la usas, con qué material y con qué medidas.
- **Traducciones**: `ui/idiomas/en.json` y los textos de `docs/`.
- **Pruébalo y cuéntanos qué falla:** los issues con la etiqueta [`probar`](https://github.com/talla-app/talla/labels/probar) piden justo
  eso (siempre con datos ficticios).
- **Conversa:** dudas, ideas o lo que hiciste con Talla → [Discussions](https://github.com/talla-app/talla/discussions).
- **Cuéntanos qué falla o qué te gustaría** en [issues](https://github.com/talla-app/talla/issues/new/choose).
- **Traducciones:** revisa o mejora `ui/idiomas/en.json`, o propón otro idioma.

## Programando (con o sin IA)
1. Lee [`AGENTS.md`](AGENTS.md): los principios, el mapa, las reglas generales y qué guía de `guia/` leer para lo que vas a
   tocar (cómo funciona cada tema, y sus reglas). Sirve igual para personas y para tu IA.
2. Haz un fork, una rama y tu cambio. El [README](README.md) explica cómo correrlo.
3. Corre `bash pruebas/correr.sh` (lo mismo que revisa GitHub en cada cambio). Mientras trabajas basta la prueba de lo que
   tocas: `bash pruebas/correr.sh rapido` (los motores, menos de un minuto), `node pruebas/interfaz.mjs <sección>` (una
   pantalla en el navegador) o `python3 -m unittest discover -s pruebas -p 'test_<tema>.py'`.
4. Si tu cambio se nota (una función nueva, otra forma de hacer algo, otra pantalla), deja al día lo que lo cuenta: el README, la
   página (`docs/`), las capturas y [`CHANGELOG.md`](CHANGELOG.md). Si no sabes bien qué tocar, dilo en el pull request y lo
   completamos nosotros.
5. Abre un pull request contando qué cambia para quien usa Talla y cómo lo probaste.

Reglas que importan: código, comentarios y textos en español (todo texto nuevo de la interfaz con su traducción en
`ui/idiomas/en.json`); **nunca subas datos reales ni personales**; Python solo con biblioteca estándar y la interfaz sin
dependencias.

**Un componente comprado nuevo** (un botón, un ventilador, un parlante) entra con la hoja de datos de su fabricante: di en
el pull request de qué documento salió cada medida. Una medida de memoria o de la página de una tienda no entra. Las que
hay, con su documento, están en [`AGENTS.md`](AGENTS.md), «Componentes comprados». Talla no diseña la parte eléctrica.

**Archivos de piezas:** `escritorio/src/pieza/actualizaciones.rs`, `ui/bienvenida.css`, `ui/bienvenida.js`, `bin/catalogo.py`, `escritorio/src/pieza/catalogo.rs`, `ui/componentes.css`, `ui/componentes.js`, `pruebas/contrato.py`, `herramientas/python.lock`, `escritorio/iconos/128x128.png`, `escritorio/iconos/128x128@2x.png`, `escritorio/iconos/32x32.png`, `escritorio/iconos/icon.icns`, `escritorio/iconos/icon.ico`, `escritorio/iconos/icono.png`, `escritorio/src/pieza/enchufe.rs`, `escritorio/src/pieza/host.rs`, `escritorio/src/pieza/mod.rs`, `escritorio/src/pieza/procesador.rs`, `escritorio/src/pieza/protocolo.rs`, `escritorio/src/pieza/sistema.rs`, `escritorio/src/pieza/vigilante.rs`, `ui/host.js`, `ui/i18n.js`, `bin/ia.py`, `escritorio/src/pieza/ia.rs`, `bin/nucleo.py`, `docs/pagina-comunes.json`, `docs/pagina.css`, `docs/pagina.js`, `docs/sello-en.svg`, `docs/sello.svg`, `docs/tema.css`, `herramientas/pagina_capturas.mjs`, `ui/tema.css`, `ui/tema.js`, `bin/trabajos.py`, `escritorio/src/pieza/progreso.rs`, `escritorio/src/pieza/trabajos.rs`, vienen de
[Pieza](https://github.com/pieza-app/pieza) (están en `piezas.json`, con el aviso de la MPL-2.0). No los cambies aquí: propón el
cambio en Pieza y llega a Talla con «Pieza al día».

Los aportes entran con la licencia del proyecto, [AGPL-3.0](LICENSE).

## Cómo revisamos
Todo entra por pull request y lo junta alguien que mantiene el proyecto: nadie puede subir cambios directo. Revisamos:
- **Siempre:** que las pruebas de GitHub pasen, que no haya datos personales y que el cambio haga lo que dice. Si es tu primer
  aporte, GitHub espera a que aprobemos correr las pruebas (es normal).
- **Que la documentación diga la verdad:** si el cambio agrega, cambia o quita algo que se nota, revisamos que el README, la
  página, las guías y el `CHANGELOG.md` cuenten la app como queda. Lo que falte lo completamos antes de juntar.
- **Interfaz:** que funcione con teclado, a 390 px y en claro y oscuro, y que los textos tengan traducción.
- **Traducciones:** que una persona que hable el idioma revise el texto.
- Que la receta pase `bin/receta_formato.py` y que `pruebas/recetas.mjs` diga que se puede armar (cada caja con su espiga,
  nada fuera de la plancha, ningún contorno cruzado).
- Que las recetas de `recetas/` se hayan regenerado con `python3 herramientas/recetas_ejemplo.py`, no editado a mano.
- Que un cambio en `ui/motor/` traiga su revisión en la prueba de ese motor (`pruebas/motor.mjs`, `fresas.mjs`, `resiste.mjs`,
  `alcanza.mjs`, `muestras.mjs`, `modelo.mjs`…): invariantes medibles, no capturas.
- Que un cambio en `ui/motor/geometria.js` deje cada malla como un sólido cerrado (`pruebas/motor.mjs` y `pruebas/modelo.mjs`):
  de esa malla sale el modelo para imprimir en 3D.
- Que una frase nueva de rechazo en un motor traiga su lección (`ui/motor/lecciones.js` y `LECCIONES` en
  `bin/receta_formato.py`): `pruebas/lecciones.mjs` falla si falta. Un rechazo nuevo se prueba contra un diseño de verdad.
- Que un cambio en las etapas de un diseño nuevo (`bin/receta_etapas.py`, `ui/motor/etapas.js`) o en los encajes que pone
  Talla (`ui/motor/encajes.js`) traiga su revisión en `pruebas/etapas.mjs` y en `PorEtapas` (`pruebas/test_etapas.py`).
- Que un cambio en las piezas largas que parte Talla (`ui/motor/empalmes.js`) traiga su revisión en `pruebas/empalmes.mjs`
  y en `PiezasLargas` (`pruebas/test_etapas.py`). El empalme con cubrejunta va marcado «sin probar» hasta que una persona
  corte uno y lo cargue.
- Que nada que vaya a la máquina se agregue sin un chequeo que bloquee.
- Que la IA siga sin herramientas. La única excepción es la búsqueda de las medidas de una réplica (`recetaInvestigar`,
  `bin/receta_investiga.py`): solo la búsqueda web, solo con el botón, y lo que vuelve pasa por su lista blanca. Un
  cambio ahí trae su revisión en `UnaReplica` (`pruebas/test_referencias.py`).
- Que un cambio en lo que escribe `ui/motor/vectores.js` (una capa, una entidad, un atributo) entre también a la lista
  blanca de `bin/vectores_revisa.py`, con su prueba en `pruebas/vectores.mjs`.
- Que un cambio en el plano cotado (`ui/motor/plano.js`) o en el PDF del proyecto (`ui/motor/hojas.js`, `bin/hojas.py`)
  cambie en los dos lados: `bin/hojas.py` vuelve a medir cada plano, y `pruebas/test_hojas.py` revisa que sigan iguales.
- **Que un repuesto no sea una pieza de la que dependa la seguridad de alguien.** No entra nada de esto: frenos, dirección,
  suspensión, cinturones, anclajes de asiento, ruedas, piezas del motor, gas, electricidad de red, sillas de niños, cascos.
  De un auto, solo interior y soportes de accesorios, y nada cerca del motor (el acrílico y el PVC se ablandan con el
  calor). Vale para un cambio en la app y para un proyecto que alguien publica en el catálogo. Quien junta un repuesto en
  el catálogo lee para qué es (la marca, el modelo, el año y la pieza), mira la foto y el plano, y si duda no lo junta.
- Que un repuesto publicado diga que no es una pieza original y que se usa bajo la responsabilidad de quien lo corta. Una
  marca se nombra solo como compatibilidad: sin su logo ni su nombre en la pieza, y sin presentar el proyecto como si
  fuera del fabricante.
- Que una réplica publicada lleve su aviso «Basado en…» (la marca `replica`, que pone Talla) y no traiga el nombre ni el
  logo de la marca en las piezas. Se publica la versión de quien la hizo, no el original.
- Que un proyecto con un dibujo calcado (un logo, una silueta) traiga un dibujo de quien lo publica, o uno que se pueda
  compartir. El dibujo se ve en el plano de su pieza. El logo de una marca no se junta.

Si algo falta te lo pedimos con un comentario; casi nunca cerramos un aporte sin conversar.

¿Buscas por dónde empezar? Mira los issues con la etiqueta
[`good first issue`](https://github.com/talla-app/talla/labels/good%20first%20issue) o pregunta en Discussions.

**¿Encontraste una falla de seguridad?** No abras un issue: repórtala en privado como explica [SECURITY.md](SECURITY.md).

Al participar aceptas el [código de conducta](CODE_OF_CONDUCT.md).

---

## Contributing (English)
- **No code needed:** try Talla and tell us what fails (label `probar`, fictional data only), chat in
  [Discussions](https://github.com/talla-app/talla/discussions), report bugs or ideas, and help with translations.
  If you open Talla's DXF and SVG files in your CAM program, tell us whether the layers, the size and the zero came through:
  nobody has tried one yet.
- **Code (with or without AI):** read [`AGENTS.md`](AGENTS.md), fork, branch, run `bash pruebas/correr.sh` (or `bash pruebas/correr.sh rapido` while you work) and open a pull request.
  Code and comments are in Spanish; UI text needs its English entry in `ui/idiomas/en.json`; never commit real or personal data.
  A new bought component (a button, a fan, a speaker) needs its maker's datasheet: say in the pull request which document
  each measurement came from. Talla does not design the electrical part.
  If your change is visible, also update the README, the page (`docs/`), screenshots and `CHANGELOG.md`, or say so in the pull
  request and we'll do it.
- **Piece files** (listed in `piezas.json`, MPL-2.0 notice included) come from [Pieza](https://github.com/pieza-app/pieza). Don't
  change them here: propose the change in Pieza and it arrives through «Pieza al día».
- **Review:** everything goes through a pull request and a maintainer merges it. Contributions are licensed under AGPL-3.0.
- **Spare parts:** nothing that someone's safety depends on gets merged, in the app or in the catalog: brakes, steering,
  suspension, seat belts, seat anchors, wheels, engine parts, gas, mains electricity, child seats, helmets. For a car,
  only interior parts and accessory mounts, and nothing near the engine (acrylic and PVC soften with heat). A published
  spare part says it is not an original part and is used at the responsibility of whoever cuts it. A brand is named only
  for compatibility: no logos. A project with a traced drawing (a logo, a silhouette) is merged only if the drawing is
  the publisher's own or free to share: no brand logos.
- **Security issues:** don't open a public issue; report them privately as explained in [SECURITY.md](SECURITY.md).

## Aportar con los flujos de Pieza

Aportamos con los flujos de Pieza: en Claude Code, al abrir el repo te ofrece su marketplace (o instálalos como dice abajo); con otra IA, sigue `AGENTS.md`.

Esta app es parte de la familia de [Pieza](https://github.com/pieza-app/pieza). Instala sus flujos (crear, revisar aportes y las
reglas de seguridad) en tu IA:
- **Claude Code:** `/plugin marketplace add pieza-app/pieza` y `/plugin install pieza@pieza`.
- **Gemini CLI:** `gemini extensions install https://github.com/pieza-app/pieza` (comandos `/pieza:crear` y `/pieza:revisar`).
- **Codex:** clona Pieza y corre `python3 herramientas/pieza.py skills instalar codex` (quedan en `~/.agents/skills`).
- **Otra IA:** sigue `AGENTS.md` y la [tabla de equivalencias](https://github.com/pieza-app/pieza/blob/main/docs/otras-ias.md).

Si mejoras algo que sirve a todas las apps, propónlo en Pieza.
