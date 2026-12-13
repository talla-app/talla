// La interfaz de Talla en un navegador de verdad: imprimir en 3D, con el modelo, la escala, la impresora y lo que se manda a guardar.
//   node pruebas/interfaz.mjs imprimir-3d
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  abrir, APP, capturar, CAPTURAS, carpeta, elegir, faltantes, nuevoDeEjemplo, pestanias, sinDesborde, sinEscapes,
  terminar, UI,
} from "./comun.mjs";

let page;
// ── 12b. Imprimir en 3D: el modelo, la escala, la impresora y lo que se manda a guardar ────────────────────────────────────
// El modelo lo mide pruebas/modelo.mjs y el guardado pruebas/test_app.py. Aquí va la pantalla y el contrato de verdad: lo que
// la interfaz manda pasa por bin/modelo.py como lo pasa la app, y quedan el STL, el 3MF y la guía.
const modeloMandado = (p) => p.evaluate((app) => window[app]._pruebas.modelo(), APP);
const impresora = (p) => p.evaluate((app) => window[app]._pruebas.E.config.impresora || "", APP);
const diceElToast = (p, patron) => p.waitForFunction((x) => new RegExp(x).test((document.getElementById("toast") || {}).textContent || ""), patron);
const elegida = (p) => p.$eval('.m3d-escala[aria-pressed="true"]', (b) => b.dataset.m3dEscala);
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.click("[data-vista=modelo]");
await page.waitForSelector(".m3d");
assert.deepEqual(await page.$$eval(".m3d-modo", (bs) => bs.map((b) => [b.dataset.m3dQue, b.getAttribute("aria-pressed")])), [["armado", "true"], ["piezas", "false"]],
  "se parte por el proyecto armado");
assert.equal(await page.locator(".m3d-escala").count(), 11, "hay una fila por escala");
assert.equal(await elegida(page), "5", "con la impresora de fábrica, al banco le conviene 1:5");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="5"]'), /172 × 60 × 90 mm[\s\S]*Conviene/, "y la fila dice lo que mide y que conviene");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="1"]'), /860 × 300 × 450 mm[\s\S]*No cabe/, "a tamaño real no cabe, y se dice");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="50"]'), /Muy delgado/, "a 1:50 queda muy delgado, y se dice");
assert.match(await page.textContent(".m3d-queda"), /A escala 1:5, el proyecto armado mide 172 × 60 × 90 mm\. Las piezas quedan de 3 mm de grueso\./);
assert.match(await page.textContent("#m3d-impresora"), /Talla usa 220 × 220 × 250 mm, la medida más común/, "sin una impresora anotada se dice cuál se usa");
assert.match(await page.textContent(".m3d"), /El código de tu impresora lo escribe tu programa de impresión[\s\S]*Nadie ha impreso todavía un modelo de Talla/,
  "se dice quién escribe el código de la impresora, y que nadie lo ha impreso");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "un proyecto guardado se puede pasar a modelo");
// Lo que no cabe o queda delgado se avisa, y no bloquea: con una impresora no se rompe nada.
await page.click('[data-m3d-escala="2"]');
assert.match(await page.textContent(".m3d"), /A esta escala el proyecto armado no cabe en tu impresora\./, "1:2 no cabe: se avisa");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "y el aviso no apaga el botón");
await page.click('[data-m3d-escala="50"]');
assert.match(await page.textContent(".m3d"), /A esta escala las piezas quedan de 0\.3 mm de grueso: muy delgadas para imprimirlas bien\./);
// Las piezas sueltas: vuelve a la escala que conviene, y se dice en cuántas camas van.
await page.click('[data-m3d-que="piezas"]');
assert.equal(await elegida(page), "5", "al cambiar de manera vuelve la escala que conviene");
assert.match(await page.textContent(".m3d-queda"), /Las 5 piezas van en 1 cama\./);
await page.click('[data-m3d-escala="2"]');
assert.match(await page.textContent(".m3d"), /A esta escala no caben en tu impresora: asiento-1, lateral-1, lateral-2, faldon-1, faldon-2\. Cada una va sola en su archivo\./,
  "lo que no cabe se nombra en una sola frase");
assert.match(await page.textContent(".m3d-queda"), /Las 5 piezas salen en 5 archivos\./);
// La impresora: una medida que no puede ser no se guarda. (Va antes que cualquier otro aviso: los avisos hacen fila.)
// Los casilleros parten vacíos: con uno solo escrito se espera, y con los tres se revisa.
await page.fill("#m3d-ancho", "9");
await page.fill("#m3d-fondo", "220");
assert.equal(await impresora(page), "", "con un casillero vacío todavía no se guarda nada");
await page.fill("#m3d-alto", "250");
await page.locator("#m3d-alto").blur();
await diceElToast(page, "cada lado de la impresora va entre 50 y 2000 mm");
assert.equal(await impresora(page), "", "una impresora de 9 mm no se guarda");
// Una de verdad: se guarda al pasar de un casillero al otro, sin perder el foco, y cambia lo que conviene.
await page.fill("#m3d-ancho", "120");
await page.press("#m3d-ancho", "Tab");
assert.equal(await page.evaluate(() => document.activeElement.id), "m3d-fondo", "al pasar al casillero siguiente, el foco queda ahí");
await page.fill("#m3d-fondo", "120");
await page.fill("#m3d-alto", "120");
await page.locator("#m3d-alto").blur();
assert.equal(await impresora(page), "120x120x120", "la medida de la impresora queda en la config");
assert.deepEqual([await page.inputValue("#m3d-ancho"), await page.inputValue("#m3d-fondo"), await page.inputValue("#m3d-alto")], ["120", "120", "120"], "y los casilleros siguen como se escribieron");
assert.match(await page.textContent("#m3d-impresora"), /queda guardada en este computador/);
assert.notEqual(await elegida(page), "5", "en una impresora más chica conviene otra escala");
assert.match(await page.textContent('.m3d-escala[aria-pressed="true"]'), /Conviene/);
for (const id of ["ancho", "fondo", "alto"]) await page.fill("#m3d-" + id, "");
await page.locator("#m3d-alto").blur();
assert.equal(await impresora(page), "", "con los tres casilleros vacíos vuelve la impresora de fábrica");
assert.equal(await elegida(page), "5");
await capturar(page, "20b-imprimir3d-es");
// Guardar, de las dos maneras: en la vista previa no hay disco, y se dice. Lo que salió hacia la app pasa por bin/modelo.py
// como lo pasa la app, y quedan los archivos.
for (const que of ["armado", "piezas"]) {
  await page.click(`[data-m3d-que="${que}"]`);
  await page.click("#m3d-guardar");
  await page.waitForSelector("#m3d-dice .aviso-bueno");
  assert.match(await page.textContent("#m3d-dice"), /vista previa[\s\S]*no se guardan archivos/, `${que}: la vista previa dice que no guardó nada`);
  assert.equal(await page.locator(".m3d .corte-listo").count(), 0, "y no muestra archivos que no existen");
  const mandado3d = await modeloMandado(page);
  assert.deepEqual(Object.keys(mandado3d).sort(), ["id", "modelo"], "a la app le llegan el id y el modelo, nada más");
  assert.equal(mandado3d.id, "banco-nordico");
  const m3d = JSON.parse(mandado3d.modelo);
  assert.deepEqual([m3d.que, m3d.escala, m3d.camas.length, m3d.camas[0].cuerpos.map((x) => x.nombre).sort()],
    [que, 5, 1, ["asiento-1", "faldon-1", "faldon-2", "lateral-1", "lateral-2"]], `${que}: van las cinco piezas del banco, a 1:5, en un archivo`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-modelo-"));
  try {
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado3d));
    execFileSync("python3", [path.join(UI, "..", "bin", "modelo.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.que, salio.escala, salio.leeme, salio.archivos.length], [true, que, 5, "LEEME-3D.txt", 1], `la app acepta lo que manda la interfaz (${JSON.stringify(salio).slice(0, 300)})`);
    const a = salio.archivos[0], en = path.join(tmp, "Talla", "banco-nordico");
    assert.equal(a.nombre, `banco-nordico-${que}-1a5`);
    assert.deepEqual(fs.readdirSync(en).sort(), ["LEEME-3D.txt", a.nombre + ".3mf", a.nombre + ".stl"], "quedan el STL, el 3MF y la guía");
    assert.equal(fs.statSync(path.join(en, a.nombre + ".stl")).size, 84 + 50 * a.triangulos, "el STL pesa lo que pesan sus triángulos");
    assert.equal(fs.readFileSync(path.join(en, a.nombre + ".3mf")).subarray(0, 2).toString("latin1"), "PK", "y el 3MF es un zip");
    if (que === "armado") assert.deepEqual(a.mide, [172, 60, 90], "el banco armado a 1:5 mide 172 × 60 × 90 mm");
    else assert.ok(a.mide[0] <= 210 && a.mide[1] <= 210 && a.mide[2] === 3, `las piezas acostadas caben en la cama y miden 3 mm de alto (${a.mide})`);
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); for (const x of fs.readdirSync(en)) fs.copyFileSync(path.join(en, x), path.join(CAPTURAS, x)); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// Lo que responde la app de verdad: dónde quedó, los archivos con sus medidas y un botón para abrir la carpeta.
await page.click('[data-m3d-que="armado"]');
await page.click("#m3d-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].modeloGuardado({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", leeme: "LEEME-3D.txt", que: "armado", escala: 5,
  archivos: [{ nombre: "banco-nordico-armado-1a5", cama: 1, cuerpos: 5, triangulos: 660, mide: [172, 60, 90] }] }); }, APP);
await page.waitForSelector(".m3d .corte-listo");
assert.match(await page.textContent(".m3d .corte-listo"), /\/casa\/ana\/Talla\/banco-nordico[\s\S]*banco-nordico-armado-1a5\.stl · banco-nordico-armado-1a5\.3mf — 172 × 60 × 90 mm/,
  "guardado: se dice dónde quedó y qué archivos son");
await page.click("#m3d-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "modelo" }, "«Abre la carpeta» pide la del modelo de ese proyecto");
// Otra escala después de guardar: lo guardado ya no es lo que está en pantalla, y se deja de anunciar.
await page.click('[data-m3d-escala="8"]');
assert.equal(await page.locator(".m3d .corte-listo").count(), 0, "al cambiar la escala ya no se anuncia el modelo anterior");
// Lo que la app rechaza se dice con sus palabras, pieza por pieza.
await page.click("#m3d-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].modeloGuardado({ ok: false, error: "El modelo no pasó la revisión. No se guardó nada.",
  problemas: [{ frase: "«{pieza}» no forma un sólido cerrado", valores: { pieza: "asiento-1" } }] }); }, APP);
await page.waitForSelector("#m3d-dice .corte-malos");
assert.match(await page.textContent("#m3d-dice .corte-malos"), /El modelo no pasó la revisión\. No se guardó nada\.[\s\S]*«asiento-1» no forma un sólido cerrado/, "rechazado: se dice por qué");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "y se puede intentar de nuevo");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D");
await sinEscapes(page, "imprimir 3D");
// Una propuesta sin guardar se puede mirar a escala, pero el modelo se hace de un proyecto guardado.
await nuevoDeEjemplo(page, "Más alta");
await page.click("[data-vista=modelo]");
await page.waitForSelector(".m3d");
assert.ok(await page.locator("#m3d-guardar").isDisabled(), "con una propuesta sin guardar no se escribe el modelo");
assert.match(await page.textContent("#m3d-dice"), /Guarda primero el proyecto/, "y se dice qué hacer primero");
assert.ok((await page.locator(".m3d-escala").count()) === 11, "las escalas se ven igual");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D de una propuesta");

// En inglés y en un celular: nada en español, nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "repisa-con-barra");
  await page.click("[data-vista=modelo]");
  await page.waitForSelector(".m3d");
  assert.match(await page.textContent(".m3d"), /3D print it[\s\S]*How you want it[\s\S]*Your printer[\s\S]*The size[\s\S]*Save the 3D model[\s\S]*Nobody has printed a Talla model yet/, "la pestaña está en inglés");
  assert.match(await page.textContent('.m3d-escala[aria-pressed="true"]'), /Best choice/);
  await page.click('[data-m3d-que="piezas"]');
  assert.match(await page.textContent(".m3d-queda"), /The \d+ parts go on 1 bed\./);
  await page.click('[data-m3d-escala="1"]');
  assert.match(await page.textContent(".m3d"), /At this scale these do not fit in your printer: [a-z0-9, -]+\. Each one goes alone in its own file\./);
  await page.click("#m3d-guardar");
  await page.waitForSelector("#m3d-dice .aviso-bueno");
  assert.match(await page.textContent("#m3d-dice"), /browser preview[\s\S]*no files are saved here/);
  await page.evaluate((app) => window[app].modeloGuardado({ ok: true, carpeta: "/casa/ana/Talla/repisa-con-barra", leeme: "README-3D.txt", que: "piezas", escala: 1,
    archivos: [1, 2, 3].map((k) => ({ nombre: `repisa-con-barra-piezas-1a1-cama${k}`, cama: k, cuerpos: 1, triangulos: 100, mide: [600, 200.5, 18] })) }), APP);
  await page.waitForSelector(".m3d .corte-listo");
  assert.equal(await page.locator(".m3d .corte-listo li").count(), 3, "un renglón por archivo");
  await sinEscapes(page, `imprimir 3D, en inglés, a ${ancho} px`);
  await sinDesborde(page, `imprimir 3D a ${ancho} px`);
  assert.ok(await page.$$eval(".m3d input, .m3d button", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún casillero ni botón queda fuera de la pantalla a ${ancho} px`);
  assert.ok(await page.$$eval(".m3d-escala", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `ninguna fila de escala se sale de su caja a ${ancho} px`);
  assert.deepEqual(await pestanias(page), [7, 2, 6], `las pestañas van en dos filas, cuatro y tres, a ${ancho} px`);
  assert.ok(await page.$$eval(".pestanias button", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `y ninguna queda cortada a ${ancho} px`);
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D, en inglés");
  await capturar(page, ancho > 600 ? "20c-imprimir3d-en" : "20d-imprimir3d-390");
}

await terminar();
