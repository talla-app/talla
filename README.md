# Talla

**Diseña muebles, letreros y cajas, y córtalos en tu fresadora CNC sin saber CAD ni código G.** Eliges un proyecto, lo giras,
lo abres en el aire para ver cómo encaja cada pieza, y Talla te dice qué comprar, qué fresa usar y cómo armarlo.

Lo distinto: la IA que ya tienes instalada escribe una **receta** de solo datos, que Talla valida antes de dibujar nada. La
geometría y el código G los hace código determinista y probado, nunca la IA.

> Talla está empezando: hoy muestra proyectos en 3D con su ficha, te deja hacer uno nuevo desde cero o pedírselo a tu IA con
> palabras, te dice **qué fresa usar y con qué revoluciones, avance y pasada**, revisa **si aguanta el peso** antes de que lo
> cortes, y te da el plano cotado de cada pieza, la lista de lo que hay que comprar y los pasos del armado, uno por uno en 3D.
> Todavía no genera código G ni corta nada.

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
bash pruebas/correr.sh                       # todas las pruebas (contrato, Python, interfaz con Playwright, privacidad)
cd ui && python3 -m http.server 8765         # la vista previa: http://localhost:8765/?bienvenida · ?idioma=en · ?tema=oscuro
```

## Talla in English

**Design furniture, signs and boxes, and cut them on your CNC router without knowing CAD or G-code.** Pick a project, turn it
around, open it up in mid-air to see how every part fits, and Talla tells you what to buy, which bit to use and how to put it
together.

What's different: the AI you already have writes a data-only **recipe**, which Talla validates before drawing anything. The
geometry and the G-code come from deterministic, tested code — never from the AI.

> Talla is just starting: today it shows projects in 3D with their details, lets you start one from scratch or ask your AI for
> one in your own words, tells you **which bit to use and at what speed, feed and depth per pass**, checks **whether it will
> hold the load** before you cut it, and gives you the dimensioned plan for every part, the shopping list and the assembly
> steps one by one in 3D. It does not generate G-code or cut anything yet.

Free and open source (AGPL-3.0). [Download](https://github.com/talla-app/talla/releases/latest) · [Website](https://talla-app.github.io/talla/).

[![Hecho con Pieza](https://pieza-app.github.io/pieza/sello.svg)](https://pieza-app.github.io/pieza/)
