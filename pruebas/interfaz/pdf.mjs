// La interfaz de Talla en un navegador de verdad: el PDF del proyecto, que es lo que se lleva al taller, sin precios.
//   node pruebas/interfaz.mjs pdf
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { abrir, APP, CAPTURAS, carpeta, elegir, faltantes, sinDesborde, sinEscapes, terminar, UI } from "./comun.mjs";

let page;
// ── 12a. El PDF del proyecto: lo que se lleva al taller, sin precios ──────────────────────────────────────────────────────
// Los planos y los pasos los mide pruebas/hojas.mjs, y el PDF pruebas/test_hojas.py. Aquí va el contrato de verdad: lo que la
// interfaz manda de cada ejemplo, en español y en inglés, lo acepta bin/hojas.py y sale un PDF. Y la ficha: el botón, la
// vista previa que no guarda, dónde quedó, los dos botones para abrirlo y lo que la app rechaza, dicho con sus palabras.
const hojasMandadas = (p) => p.evaluate((app) => window[app]._pruebas.hojas(), APP);
const aHojas = (mandado, idioma) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-hojas-"));
  try {
    fs.mkdirSync(path.join(tmp, "datos"));
    if (idioma === "en") fs.writeFileSync(path.join(tmp, "datos", "config.json"), JSON.stringify({ idioma_ui: "en" }));
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    execFileSync("python3", [path.join(UI, "..", "bin", "hojas.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos"), TALLA_HOY: "2026-03-10" }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    const pdf = salio.ok ? fs.readFileSync(path.join(tmp, "Talla", mandado.id, salio.archivo)) : null;
    if (pdf && CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(CAPTURAS, `${mandado.id}-${salio.archivo}`), pdf); }
    return { salio, pdf };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
};
const NOTAS = { es: ["Las medidas", "La escala", "Las fresas", "La superficie de corte", "El tiempo y las planchas"],
  en: ["The measurements", "The scale", "The bits", "The cutting area", "The time and the sheets"] };
for (const idioma of ["es", "en"]) {
  page = await abrir("?idioma=" + idioma);
  await page.waitForSelector(".ficha h2");
  const ids = await page.$$eval(".lista [data-receta]", (xs) => [...new Set(xs.map((x) => x.dataset.receta))]);
  assert.ok(ids.length >= 4, "están los ejemplos");
  for (const id of ids) {
    await elegir(page, id);
    await page.waitForSelector("#hojas-guardar");
    assert.ok(!/\$/.test(await page.textContent(".zona-hojas")), "la zona del PDF no habla de plata");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    if (idioma === "es") assert.match(await page.textContent(".zona-hojas"), /vista previa[\s\S]*no se guardan archivos/, "la vista previa dice que no guardó nada");
    const mandado = await hojasMandadas(page);
    assert.deepEqual(Object.keys(mandado).sort(), ["datos", "id", "receta"], "a la app le llegan el id, la receta y los datos, nada más");
    const receta = JSON.parse(mandado.receta), x = JSON.parse(mandado.datos);
    assert.equal(mandado.id, id);
    assert.equal(receta.id, id, "la receta es la del proyecto que se mira");
    assert.equal(x.planos.length, receta.piezas.length, `${id}: un plano por pieza`);
    assert.equal(x.pasos.length, (receta.armado || []).length, `${id}: un paso por paso del armado`);
    assert.ok(!("total" in x) && !("lineas" in x) && !("moneda" in x) && !("cliente" in x), `${id}: el PDF del proyecto no lleva montos ni cliente`);
    assert.deepEqual(x.notas.map((n) => n[0]).slice(0, 5), NOTAS[idioma], `${id}: lo que Talla no ha medido, en el idioma de la pantalla`);
    // El contrato de verdad: eso mismo, pasado a bin/hojas.py como lo pasa la app, sale en PDF.
    const { salio, pdf } = aHojas(mandado, idioma);
    assert.deepEqual([salio.ok, salio.archivo], [true, idioma === "en" ? "Project.pdf" : "Proyecto.pdf"], `${id}: la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    assert.ok(salio.paginas >= 2 + receta.piezas.length, `${id}: portada, lo que necesitas y un plano por pieza (${salio.paginas} hojas)`);
    assert.ok(pdf.subarray(0, 8).toString("latin1") === "%PDF-1.4", `${id}: y el PDF queda en la carpeta del proyecto`);
  }
  // La lámpara es de dos materiales: cada pieza dice el suyo, en la lista y en su plano.
  if (ids.includes("lampara-de-mesa")) {
    await elegir(page, "lampara-de-mesa");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    const x = JSON.parse((await hojasMandadas(page)).datos);
    assert.ok(new Set(x.piezas.map((p) => p.grueso)).size === 2 && x.piezas.every((p) => p.material), "con dos materiales, cada pieza dice el suyo");
    assert.deepEqual(x.planos.map((p) => p.textos.material), x.piezas.map((p) => p.material), "y su plano dice el mismo");
  }
  if (idioma === "en") {
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el PDF del proyecto, en inglés");
    // Lo que la app rechaza se dice con sus palabras, traducidas.
    // El pedido sale 30 ms después del clic: se espera la respuesta de la vista previa, para que no llegue después del rechazo.
    await elegir(page, "banco-nordico");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    await page.evaluate((app) => window[app].hojasGuardadas({ ok: false, error: "El plano de «lateral» no cuadra con la receta. No se guardó nada." }), APP);
    await page.waitForSelector(".zona-hojas .corte-malos");
    assert.match(await page.textContent(".zona-hojas .corte-malos"), /The plan of “lateral” does not match the recipe/, "rechazado: se dice por qué, en inglés");
    await sinEscapes(page, "el PDF del proyecto, en inglés");
  }
}
// Lo que responde la app de verdad: dónde quedó, y dos botones para abrirlo.
await elegir(page, "banco-nordico");
await page.evaluate((app) => window[app].hojasGuardadas({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", archivo: "Project.pdf", paginas: 6 }), APP);
await page.waitForSelector(".zona-hojas .corte-ruta");
assert.match(await page.textContent(".zona-hojas .corte-ruta"), /\/casa\/ana\/Talla\/banco-nordico\/Project\.pdf/, "guardado: se dice dónde quedó el PDF");
await page.click("#hojas-abrir");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "proyecto" }, "«Abre el PDF» pide el PDF de ese proyecto");
await page.click("#hojas-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "carpeta" }, "y «Abre la carpeta», su carpeta");
await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "proyecto" }), APP);
await page.waitForFunction(() => /could not find the project PDF/.test((document.querySelector(".pz-toast") || {}).textContent || ""));
// A lo ancho de un celular, nada se sale.
page = await abrir("?idioma=es", 390);
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.waitForSelector("#hojas-guardar");
await sinDesborde(page, "el PDF del proyecto a 390 px");

await terminar();
