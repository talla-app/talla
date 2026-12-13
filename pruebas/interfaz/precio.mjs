// La interfaz de Talla en un navegador de verdad: el precio, con la cuenta mientras se escribe y la hoja para el cliente.
//   node pruebas/interfaz.mjs precio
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
// ── 12. El precio: la cuenta mientras se escribe, y la hoja para el cliente ───────────────────────────────────────────────
// La cuenta la mide pruebas/presupuesto.mjs y el PDF pruebas/test_app.py. Aquí va la pantalla: que Talla ponga el material y
// el tiempo, que el total siga lo que se teclea sin perder el foco, que las tarifas queden guardadas y el cliente no, y que
// lo que la interfaz manda de verdad lo acepte la app (bin/presupuesto.py) y salga un PDF.
const cobro = (p) => p.evaluate((app) => window[app]._pruebas.cobro(), APP);
const tarifas = (p) => p.evaluate((app) => JSON.parse(window[app]._pruebas.E.config.presupuesto || "{}"), APP);
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.click("[data-vista=precio]");
await page.waitForSelector(".cobro");
assert.equal(await page.textContent("#cobro-total"), "$0", "sin valores no hay total");
assert.ok(await page.locator("#cobro-guardar").isDisabled(), "ni se puede guardar");
assert.match(await page.textContent("#cobro-dice"), /Anota al menos un valor/, "y se dice qué falta");
// Lo que Talla pone: las planchas y los minutos salen del plan de corte.
const delPlan = await page.evaluate((app) => { const p = window[app]._pruebas.plan().plan;
  return { programas: p.programas.length, corte: p.programas.reduce((s, x) => s + x.tiempo, 0), planchas: new Set(p.hojas.map((h) => h.plancha)).size }; }, APP);
assert.equal(await page.inputValue("#cobro-planchas"), String(delPlan.planchas), "las planchas son las del plan de corte");
const minutos = Number(await page.inputValue("#cobro-minMaquina"));
assert.ok(minutos % 5 === 0 && minutos >= delPlan.corte + delPlan.programas * 10 && minutos < delPlan.corte + delPlan.programas * 10 + 5,
  `los minutos son el corte más diez por programa, hacia arriba (${minutos} de ${delPlan.corte.toFixed(1)} en ${delPlan.programas})`);
assert.match(await page.textContent(".cobro"), /es un cálculo de Talla, no una medición/, "y se dice que ese tiempo no está medido");
// Se teclea como se escribe la plata en Chile, y la cuenta sigue sin repintar: el foco no se pierde.
await page.evaluate(() => { document.getElementById("cobro-total").dataset.mismo = "1"; });
await page.fill("#cobro-valorPlancha", "24.990");
assert.equal(await page.textContent("#cobro-monto-material"), "$" + (24990 * delPlan.planchas).toLocaleString("es-CL"), "«24.990» son veinticuatro mil");
assert.equal(await page.evaluate(() => document.activeElement.id), "cobro-valorPlancha", "el casillero sigue con el foco");
await page.fill("#cobro-minMaquina", "45");
await page.fill("#cobro-horaMaquina", "15000");
assert.equal(await page.textContent("#cobro-monto-maquina"), "$11.250", "45 minutos a 15.000 la hora");
await page.fill("#cobro-minMano", "90");
await page.fill("#cobro-horaMano", "8.000");
assert.equal(await page.textContent("#cobro-monto-mano"), "$12.000");
await page.fill("#cobro-otrosTexto", "Despacho a Ñuñoa");
await page.fill("#cobro-otros", "3500");
assert.equal(await page.textContent("#cobro-monto-otros"), "$3.500");
const total = 24990 * delPlan.planchas + 11250 + 12000 + 3500;
assert.equal(await page.textContent("#cobro-total"), "$" + total.toLocaleString("es-CL"), "el total es la suma de las cuatro líneas");
assert.equal(await page.evaluate(() => document.getElementById("cobro-total").dataset.mismo), "1", "y nada de esto volvió a pintar la pantalla");
assert.ok(await page.locator("#cobro-guardar").isEnabled(), "con una cuenta ya se puede guardar");
await page.fill("#cobro-cliente", "Ana Pérez");
await page.fill("#cobro-taller", "Taller Soto");
await page.fill("#cobro-nota", "Incluye lijado. No incluye despacho.");
await page.check("#cobro-detalle");
// Las tarifas quedan guardadas en este computador. El cliente y lo de este proyecto, no.
let guardadas = await tarifas(page);
assert.deepEqual([guardadas.horaMaquina, guardadas.horaMano, guardadas.planchas["mdf-15"], guardadas.taller, guardadas.detalle], [15000, 8000, 24990, "Taller Soto", true],
  "los valores del taller quedan en la config");
assert.ok(!/Ana|Despacho|3500/.test(JSON.stringify(guardadas)), "el nombre del cliente y lo de este proyecto no se guardan");
await capturar(page, "18-precio-es");
// Guardar: en la vista previa no hay disco, y se dice.
await page.click("#cobro-guardar");
await page.waitForSelector("#cobro-dice .aviso-bueno");
assert.match(await page.textContent("#cobro-dice"), /vista previa[\s\S]*no se guardan archivos/, "la vista previa dice que no guardó nada");
assert.equal(await page.locator(".cobro .corte-listo").count(), 0, "y no muestra un PDF que no existe");
// Lo que salió hacia la app: el id y la cuenta ya hecha, como datos.
const mandado = await cobro(page);
assert.deepEqual(Object.keys(mandado).sort(), ["datos", "id"], "a la app le llegan el id y los datos, nada más");
assert.equal(mandado.id, "banco-nordico");
const hoja = JSON.parse(mandado.datos);
assert.deepEqual([hoja.nombre, hoja.cliente, hoja.taller, hoja.total, hoja.detalle, hoja.moneda, hoja.validez], ["Banco nórdico", "Ana Pérez", "Taller Soto", total, true, "$", 15]);
assert.equal(hoja.lineas.reduce((s, l) => s + l.monto, 0), hoja.total, "los montos que se mandan suman el total");
assert.deepEqual(hoja.lineas.map((l) => l.texto), ["Material: MDF de 15 mm", "Corte en la CNC: 45 min", "Trabajo a mano: 1 h 30 min", "Despacho a Ñuñoa"],
  "cada línea va en palabras, como la va a leer el cliente");
assert.deepEqual(hoja.piezas.map((x) => x.nombre), ["Asiento", "Lateral", "Faldon"], "y las piezas, con su nombre para leer");
assert.equal(hoja.figuras.length, 2, "con el dibujo armado y el abierto");
assert.ok(hoja.piezas.length >= 3 && hoja.piezas.every((x) => x.nombre && x.cantidad >= 1 && x.ancho > 0 && x.alto > 0 && x.grueso === 15), "y las piezas con sus medidas");
// El contrato de verdad: eso mismo, pasado a bin/presupuesto.py como lo pasa la app, sale en PDF.
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-precio-"));
  try {
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    execFileSync("python3", [path.join(UI, "..", "bin", "presupuesto.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos"), TALLA_HOY: "2026-03-10" }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.archivo, salio.paginas], [true, "Presupuesto.pdf", 2], `la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    const pdf = fs.readFileSync(path.join(tmp, "Talla", "banco-nordico", "Presupuesto.pdf"));
    assert.ok(pdf.subarray(0, 8).toString("latin1") === "%PDF-1.4" && pdf.length > 3000, "y el PDF queda en la carpeta del proyecto");
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.copyFileSync(path.join(tmp, "Talla", "banco-nordico", "Presupuesto.pdf"), path.join(CAPTURAS, "Presupuesto.pdf")); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// Lo que responde la app de verdad: dónde quedó, y dos botones para abrirlo.
await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", archivo: "Presupuesto.pdf", paginas: 2 }), APP);
await page.waitForSelector(".cobro .corte-listo");
assert.match(await page.textContent(".cobro .corte-listo"), /\/casa\/ana\/Talla\/banco-nordico\/Presupuesto\.pdf/, "guardado: se dice dónde quedó el PDF");
await page.click("#cobro-abrir");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "presupuesto" }, "«Abre el PDF» pide el presupuesto de ese proyecto");
await page.click("#cobro-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "carpeta" }, "y «Abre la carpeta», su carpeta");
await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "presupuesto" }), APP);
await page.waitForFunction(() => /No encontré el PDF/.test((document.querySelector(".pz-toast") || {}).textContent || ""));
await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "C:\\Talla\\banco-nordico", archivo: "Presupuesto.pdf" }), APP);
await page.waitForFunction(() => /C:\\Talla\\banco-nordico\\Presupuesto\.pdf/.test(document.querySelector(".cobro .corte-ruta").textContent), null, { timeout: 5000 });
// Un valor que cambia después de guardar: lo guardado ya no es lo que está en pantalla, y se deja de anunciar.
await page.fill("#cobro-otros", "4.000");
assert.equal(await page.locator(".cobro .corte-listo").count(), 0, "al cambiar la cuenta ya no se anuncia el PDF anterior");
assert.equal(await page.textContent("#cobro-total"), "$" + (total + 500).toLocaleString("es-CL"));
// Lo que la app rechaza se dice con sus palabras.
await page.click("#cobro-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].presupuestoGuardado({ ok: false, error: "Los montos no suman el total. No se guardó nada." }); }, APP);
await page.waitForSelector("#cobro-dice .corte-malos");
assert.match(await page.textContent("#cobro-dice .corte-malos"), /Los montos no suman el total/, "rechazado: se dice por qué");
// Un casillero vacío vuelve a lo que calcula Talla.
await page.fill("#cobro-planchas", "3");
assert.equal(await page.textContent("#cobro-monto-material"), "$74.970", "con tres planchas, tres veces el valor");
await page.fill("#cobro-planchas", "");
await page.locator("#cobro-planchas").blur();
await page.waitForFunction((n) => document.getElementById("cobro-planchas").value === n, String(delPlan.planchas));
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio");
await sinEscapes(page, "el precio");
// Las tarifas siguen ahí al mirar otro proyecto; lo de aquel proyecto, no.
await elegir(page, "caja-sin-tornillos");
await page.waitForSelector(".cobro");
assert.equal(await page.inputValue("#cobro-horaMaquina"), "15000", "el valor de la hora de máquina es del taller, no del proyecto");
assert.equal(await page.inputValue("#cobro-valorPlancha"), "24990", "y el de la plancha, de ese material y ese grueso");
assert.deepEqual([await page.inputValue("#cobro-cliente"), await page.inputValue("#cobro-otros"), await page.inputValue("#cobro-minMano")], ["", "", ""], "el cliente y los extras son de cada proyecto");
// Una propuesta sin guardar se puede cotizar a ojo, pero el PDF se hace de un proyecto guardado.
await nuevoDeEjemplo(page, "Más alta");
await page.click("[data-vista=precio]");
await page.waitForSelector(".cobro");
assert.ok(await page.locator("#cobro-guardar").isDisabled(), "con una propuesta sin guardar no se escribe el presupuesto");
assert.match(await page.textContent("#cobro-dice"), /Guarda primero el proyecto/, "y se dice qué hacer primero");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio de una propuesta");

// En inglés y en un celular: nada en español, la plata con su coma, nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "repisa-con-barra");
  await page.click("[data-vista=precio]");
  await page.waitForSelector(".cobro");
  assert.match(await page.textContent(".cobro"), /What to charge for this[\s\S]*Save the quote as a PDF/, "la pestaña está en inglés");
  assert.equal(await page.inputValue("#cobro-planchas"), "2", "la repisa ocupa dos tablas");
  await page.fill("#cobro-valorPlancha", "24.990");
  await page.fill("#cobro-horaMaquina", "15,000");
  await page.fill("#cobro-minMano", "135");
  await page.fill("#cobro-horaMano", "8000");
  await page.fill("#cobro-otrosTexto", "Delivery");
  await page.fill("#cobro-otros", "1234567");
  assert.equal(await page.textContent("#cobro-monto-material"), "$49,980", "en inglés los miles van con coma");
  assert.equal(await page.textContent("#cobro-monto-mano"), "$18,000");
  assert.match(await page.textContent(".cobro"), /This project includes: [^.]*\d+ × /, "y recuerda lo que el proyecto lleva y no es plancha");
  await page.click("#cobro-guardar");
  await page.waitForSelector("#cobro-dice .aviso-bueno");
  const enIngles = JSON.parse((await cobro(page)).datos);
  assert.ok(enIngles.lleva.length >= 1 && enIngles.lleva.every((x) => /^\d+ × \S/.test(x)), "lo que lleva va también al PDF");
  assert.deepEqual(enIngles.lineas.map((l) => l.texto.replace(/:.*/, "")), ["Material", "CNC cutting", "Hand work", "Delivery"], "lo que va al PDF sale en el idioma de la pantalla");
  assert.match(enIngles.lineas[2].texto, /2 h 15 min$/);
  await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "/casa/ana/Talla/repisa-con-barra", archivo: "Quote.pdf" }), APP);
  await page.waitForSelector(".cobro .corte-listo");
  await sinEscapes(page, `el precio, en inglés, a ${ancho} px`);
  await sinDesborde(page, `el precio a ${ancho} px`);
  assert.ok(await page.$$eval(".cobro input, .cobro textarea, .cobro button, .cobro output", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún casillero ni botón queda fuera de la pantalla a ${ancho} px`);
  assert.deepEqual(await pestanias(page), [7, 2, 6], `las pestañas van en dos filas, cuatro y tres, a ${ancho} px`);
  assert.ok(await page.$$eval(".pestanias button", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `y ninguna queda cortada a ${ancho} px`);
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio, en inglés");
  await capturar(page, ancho > 600 ? "19-precio-en" : "20-precio-390");
}

await terminar();
