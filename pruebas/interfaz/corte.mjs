// La interfaz de Talla en un navegador de verdad: el corte, del proyecto al código G, con la simulación a la vista.
//   node pruebas/interfaz.mjs corte
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { abrir, APP, capturar, elegir, faltantes, nuevoDeEjemplo, pestanias, sinDesborde, sinEscapes, terminar, UI } from "./comun.mjs";

let page;
// ── 11. El corte: del proyecto al código G, con la simulación a la vista ─────────────────────────────────────────────────
// Lo que la fresa hace lo miden pruebas/corte.mjs (el motor y el revisor) y pruebas/test_app.py (guardar). Aquí va la
// pantalla: que sin la superficie de corte medida no se pueda guardar y se diga cómo arreglarlo, que la simulación dibuje lo
// que dice el código, y que la vista previa no finja que guardó un archivo.
const sim = (p) => p.evaluate((app) => window[app]._pruebas.sim(), APP);
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await elegir(page, "caja-sin-tornillos");
await page.click("[data-vista=corte]");
await page.waitForSelector(".corte");
assert.deepEqual(await pestanias(page), [7, 2, 6], "las siete pestañas van en dos filas: cuatro arriba y tres abajo");
assert.match(await page.textContent(".corte-malos"), /superficie de corte/, "sin la superficie medida, el corte dice qué falta");
assert.ok(await page.locator("#corte-guardar").isDisabled(), "y no deja guardar el código");
assert.ok(await page.locator("#vectores-guardar").isDisabled(), "ni los DXF y SVG");
let s = await sim(page);
assert.ok(s.movs > 500 && s.cortes > 300 && s.t === s.total && !s.corre, `pero la simulación igual se ve, con el corte terminado (${JSON.stringify(s)})`);
assert.ok(s.entero === false && s.veLargo < 900, "y encuadra lo que se usa de la tabla, no la tabla entera");
// El botón lleva a Ajustes, y con la medida anotada el corte se destraba.
await page.click("#corte-ajustes");
await page.waitForSelector("[role=dialog] #sup-x");
await page.fill("#sup-x", "600");
await page.fill("#sup-y", "900");
await page.locator("#sup-y").blur();
await page.keyboard.press("Escape");
await page.waitForSelector(".corte-programa");
assert.equal(await page.locator(".corte-malos").count(), 0, "con la superficie medida ya no hay nada que lo frene");
assert.ok(await page.locator("#corte-guardar").isEnabled(), "y se puede guardar el código");
const elCorte = await page.textContent(".corte");
assert.match(elCorte, /Paño 1 de 1/, "dice en cuántos paños va");
assert.match(elCorte, /600 × 900 mm · 5 piezas · ocupan el \d+ %/, "con su medida, sus piezas y cuánto ocupan");
assert.match(elCorte, /espiral ascendente de 6 mm/, "dice con qué fresa va cada programa");
assert.match(elCorte, /24 puentes/, "y cuántos puentes sujetan las piezas");
assert.match(elCorte, /La partida la aprietas tú/, "y que la máquina no parte sola");
assert.match(elCorte, /nadie los ha probado en tu máquina/, "y que los números no están probados");
assert.match(await page.textContent(".corte-codigo pre"), /G21 G90 G17 G40 G49 G80 G94[\s\S]*M3 S\d+/, "el código se puede leer ahí mismo");
assert.match(elCorte, /escribe el código G para Mach3\.[\s\S]*El control de tu máquina se elige en Ajustes/, "dice para qué control escribe y dónde se cambia");
assert.equal(await page.locator("#corte-sin-probar").count(), 0, "con Mach3 no va el aviso de control sin probar");
// La simulación: parte de cero, avanza, dice qué está cortando, y la barra la lleva a donde uno quiera.
await page.click('[data-sim-vel="240"]');
await page.click("#sim-tocar");
await page.waitForFunction((app) => { const e = window[app]._pruebas.sim(); return e.corre && e.t > 20 && e.t < e.total; }, APP);
assert.match(await page.textContent("#sim-rotulo"), /^(Cortando|Haciendo|Grabando|La fresa sube)/, "mientras corta, dice qué está haciendo");
assert.equal(await page.textContent("#sim-tocar"), "Pausa", "y el botón pasa a ser la pausa");
await capturar(page, "15-corte-es");
await page.waitForFunction((app) => { const e = window[app]._pruebas.sim(); return !e.corre && e.t >= e.total; }, APP, { timeout: 20000 });
s = await sim(page);
assert.ok(s.i === s.movs - 1, "llega hasta el último movimiento y para sola");
assert.match(await page.textContent("#sim-rotulo"), /Así queda el paño/, "al terminar lo dice");
await page.locator("#sim-recorrido").evaluate((b) => { b.value = "500"; b.dispatchEvent(new Event("input", { bubbles: true })); });
s = await sim(page);
assert.ok(Math.abs(s.t / s.total - 0.5) < 0.01 && !s.corre, `la barra lleva la simulación a la mitad (${(s.t / s.total).toFixed(3)})`);
assert.match(await page.textContent("#sim-tiempo"), /^\d+:\d\d \/ \d+:\d\d$/, "y el reloj dice por dónde va");
// Guardar: en la vista previa no hay disco, y se dice. Nunca «guardado».
await page.click("#corte-guardar");
await page.waitForSelector(".corte-guardar .aviso-bueno");
assert.match(await page.textContent(".corte-guardar"), /vista previa[\s\S]*no se guardan archivos/, "la vista previa dice que no guardó nada");
assert.equal(await page.locator(".corte-listo").count(), 0, "y no muestra una carpeta que no existe");
// Lo que responde la app de verdad: la carpeta y los archivos, o por qué no se guardó.
await page.evaluate((app) => window[app].codigoGuardado({ ok: true, carpeta: "/casa/ana/Talla/caja-sin-tornillos", leeme: "LEEME.txt",
  archivos: [{ nombre: "caja-sin-tornillos-1-espiral-arriba-6.nc" }] }), APP);
await page.waitForSelector(".corte-listo");
assert.match(await page.textContent(".corte-listo"), /\/casa\/ana\/Talla\/caja-sin-tornillos[\s\S]*caja-sin-tornillos-1-espiral-arriba-6\.nc[\s\S]*LEEME\.txt/, "guardado: la carpeta, los archivos y el que explica el orden");
// Y se abre con un clic: a la app le llega solo el id del proyecto, nunca una ruta.
await page.click("#corte-abrir");
assert.deepEqual(await page.evaluate((app) => window[app]._pruebas.carpeta(), APP), { id: "caja-sin-tornillos", que: "carpeta" }, "«Abre la carpeta» pide la carpeta de ese proyecto");
await page.waitForFunction(() => /no hay carpetas/.test((document.querySelector(".pz-toast") || {}).textContent || ""));
await page.evaluate((app) => window[app].codigoGuardado({ ok: false, error: "El código no pasó la revisión. No se guardó nada.",
  problemas: [{ frase: "{archivo}, línea {n}: corta con el husillo parado", valores: { archivo: "caja.nc", n: 12 } }] }), APP);
await page.waitForSelector(".corte-guardar .corte-malos");
assert.match(await page.textContent(".corte-guardar .corte-malos"), /No se guardó nada[\s\S]*caja\.nc, línea 12: corta con el husillo parado/, "rechazado: se dice que no se guardó y por qué");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el corte");
// El control de la máquina se elige en Ajustes, y con él cambia lo que se manda a guardar: el nombre de cada archivo, el
// renglón que dice para qué control es, y la preparación, la espera y el fin. Lo que la interfaz manda de verdad se le pasa
// a bin/codigo.py como lo pasa la app, con ese control anotado: se guarda. Con otro control anotado, no se guarda nada.
{
  const LO_DE_CADA = {
    mach3: { nombre: "Mach3", ext: ".nc", parte: "G21 G90 G17 G40 G49 G80 G94\r\nG0 Z", espera: "G4 P5", fin: "M30" },
    grbl: { nombre: "GRBL", ext: ".nc", parte: "G21 G90 G17 G40 G49 G80 G94\r\nG0 Z", espera: "G4 P5", fin: "M2" },
    mach4: { nombre: "Mach4", ext: ".tap", parte: "G21 G90 G17 G40 G49 G80 G94\r\nG0 Z", espera: "G4 P5.0", fin: "M30" },
    linuxcnc: { nombre: "LinuxCNC", ext: ".ngc", parte: "G21 G90 G17 G40 G49 G80 G94\r\nG64 P0.05\r\nG0 Z", espera: "G4 P5", fin: "M2" },
  };
  const elige = async (control) => {
    await page.click("#abrir-ajustes");
    await page.waitForSelector(`[role=dialog] [data-control="${control}"]`);
    await page.click(`[role=dialog] [data-control="${control}"]`);
    await page.waitForFunction((c) => window.Talla._pruebas.E.config.control === c, control);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !window.Talla._pruebas.E.ajustes);
    await page.waitForSelector(".corte-programa");
  };
  const manda = async () => {
    await page.evaluate(() => { window.__antes = window.Talla._pruebas.codigo(); });
    await page.click("#corte-guardar");
    await page.waitForFunction(() => window.Talla._pruebas.codigo() !== window.__antes);
    await page.waitForSelector(".corte-guardar .aviso-bueno");
    return page.evaluate(() => window.Talla._pruebas.codigo());
  };
  const laApp = (mandado, control) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-codigo-"));
    try {
      fs.mkdirSync(path.join(tmp, "datos"));
      fs.writeFileSync(path.join(tmp, "datos", "config.json"), JSON.stringify({ superficie: "600x900", control }));
      fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
      execFileSync("python3", [path.join(UI, "..", "bin", "codigo.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
        { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
      const carpeta = path.join(tmp, "Talla", "caja-sin-tornillos");
      return { salio: JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8")), hay: fs.existsSync(carpeta) ? fs.readdirSync(carpeta).sort() : [],
        leeme: fs.existsSync(path.join(carpeta, "LEEME.txt")) ? fs.readFileSync(path.join(carpeta, "LEEME.txt"), "utf8") : "" };
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  };
  const vistos = {};
  for (const control of ["grbl", "mach4", "linuxcnc", "mach3"]) {
    const d = LO_DE_CADA[control];
    await elige(control);
    const dice = await page.textContent(".corte");
    assert.ok(dice.includes(`escribe el código G para ${d.nombre}.`), `con ${d.nombre} en Ajustes, el corte dice que escribe para ${d.nombre}`);
    assert.equal(await page.locator("#corte-sin-probar").count(), control === "mach3" ? 0 : 1, `el aviso de control sin probar ${control === "mach3" ? "no va con Mach3" : "va con " + d.nombre}`);
    if (control !== "mach3") assert.equal(await page.textContent("#corte-sin-probar"), `Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con ${d.nombre}. Córrelo primero en el aire.`, `y dice el control por su nombre (${d.nombre})`);
    const aLaVista = await page.textContent(".corte-codigo pre");
    assert.ok(aLaVista.includes(`(CONTROL ${d.nombre.toUpperCase()})`) && aLaVista.includes(d.espera), `el código que se lee en la pantalla es el de ${d.nombre}`);
    const mandado = await manda();
    const programas = JSON.parse(mandado.programas);
    assert.deepEqual(programas.map((p) => p.nombre), [`caja-sin-tornillos-p1-1-espiral-arriba-6${d.ext}`], `a guardar se manda el archivo de ${d.nombre}`);
    const texto = programas[0].texto, ls = texto.split("\r\n");
    assert.ok(ls[1] === `(CONTROL ${d.nombre.toUpperCase()})` && texto.includes("\r\n" + d.parte) && texto.includes(`\r\nM3 S18000\r\n${d.espera}\r\n`) && texto.endsWith(`\r\nM5\r\n${d.fin}\r\n`),
      `y el programa va escrito para ${d.nombre}: su renglón, su preparación, su espera y su fin (${ls.slice(0, 12).join(" | ")} … ${ls.slice(-3).join(" | ")})`);
    // En la pantalla van las primeras líneas del programa, y después «…».
    const primeras = aLaVista.split("\n").filter((l) => l && l !== "…");
    assert.ok(primeras.length > 20 && primeras.every((l, i) => l === ls[i]), `lo que se manda para ${d.nombre} es lo mismo que se lee en la pantalla (${primeras.length} líneas)`);
    vistos[control] = mandado;
    // El contrato de verdad: la app, con ese control anotado, lo guarda. El LEEME dice para cuál es.
    const g = laApp(mandado, control);
    assert.ok(g.salio.ok && g.salio.control === control && g.hay.join() === ["LEEME.txt", programas[0].nombre].sort().join(), `la app guarda lo que manda la interfaz para ${d.nombre} (${JSON.stringify(g.salio).slice(0, 300)})`);
    assert.ok(g.leeme.includes(`Control de la maquina: ${d.nombre}. Estos archivos sirven solo para ${d.nombre}.`) && /SIN PROBAR EN MAQUINA/.test(g.leeme) === (control !== "mach3"), `y el LEEME dice que es para ${d.nombre}${control !== "mach3" ? ", sin probar en máquina" : ""}`);
  }
  // Los cuatro son distintos, y lo escrito para un control no se guarda con otro anotado.
  assert.equal(new Set(Object.values(vistos).map((m) => m.programas)).size, 4, "elegir el control cambia lo que se manda a guardar: cuatro controles, cuatro programas distintos");
  assert.equal(new Set(Object.values(vistos).map((m) => m.receta)).size, 1, "y la receta que se manda es la misma: el control no toca el diseño");
  for (const [de, para] of [["grbl", "mach3"], ["mach3", "grbl"], ["mach4", "mach3"], ["linuxcnc", "grbl"], ["mach3", "linuxcnc"]]) {
    const g = laApp(vistos[de], para);
    assert.ok(!g.salio.ok && !g.hay.length, `lo que se escribió para ${de} no se guarda con ${para} anotado en Ajustes (${JSON.stringify(g.salio).slice(0, 200)})`);
  }
  assert.equal(await page.evaluate(() => window.Talla._pruebas.E.config.control), "mach3", "y queda Mach3, como estaba");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en el corte, después de cambiar de control");
}
// Los DXF y SVG, para quien arma el código con otro programa. En la vista previa no se guarda nada, y se dice. Lo que la
// interfaz manda de verdad pasa por bin/vectores.py como lo pasa la app: se guarda, con su guía, y el código G no se toca.
{
  assert.match(await page.textContent("#corte-vectores"), /no pasa por el revisor de Talla\. Ponle al menos 2 puentes/, "el bloque avisa que el código de otro programa no lo revisa Talla");
  await page.click("#vectores-guardar");
  await page.waitForSelector("#corte-vectores .aviso-bueno");
  assert.match(await page.textContent("#corte-vectores"), /vista previa en el navegador y aquí no se guardan archivos/, "en la vista previa se dice que no se guarda");
  const mandado = await page.evaluate(() => window.Talla._pruebas.vectores());
  const archivos = JSON.parse(mandado.archivos);
  assert.deepEqual(archivos.map((a) => a.nombre), ["caja-sin-tornillos-p1.dxf", "caja-sin-tornillos-p1.svg"], "se manda un DXF y un SVG por paño");
  assert.ok(archivos[0].texto.includes("CORTE_FUERA") && archivos[1].texto.includes('id="CORTE_FUERA"'), "con las capas en el idioma de la pantalla");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-vectores-"));
  try {
    fs.mkdirSync(path.join(tmp, "datos"));
    fs.writeFileSync(path.join(tmp, "datos", "config.json"), JSON.stringify({ superficie: "600x900" }));
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    execFileSync("python3", [path.join(UI, "..", "bin", "vectores.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    const hay = fs.readdirSync(path.join(tmp, "Talla", "caja-sin-tornillos")).sort();
    assert.ok(salio.ok && hay.join() === ["LEEME-DXF.txt", ...archivos.map((a) => a.nombre)].sort().join(), `la app guarda lo que manda la interfaz (${JSON.stringify(salio).slice(0, 300)})`);
    // La respuesta de la app se ve en la pantalla, con la carpeta y la guía, y «Abre la carpeta» pide la guía de los DXF.
    await page.evaluate(([app, r]) => window[app].vectoresGuardados(r), [APP, salio]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  await page.waitForSelector("#vectores-abrir");
  assert.match(await page.textContent("#corte-vectores .corte-listo"), /caja-sin-tornillos-p1\.dxf[\s\S]*LEEME-DXF\.txt/, "guardados: se ven los archivos y la guía");
  await page.click("#vectores-abrir");
  assert.deepEqual(await page.evaluate((app) => window[app]._pruebas.carpeta(), APP), { id: "caja-sin-tornillos", que: "vectores" }, "«Abre la carpeta» pide la de los DXF");
  await page.evaluate((app) => window[app].vectoresGuardados({ ok: false, error: "Los archivos no pasaron la revisión. No se guardó nada.",
    problemas: [{ frase: "{archivo}, el DXF y el SVG del paño no traen las mismas formas", valores: { archivo: "caja-p1.dxf / caja-p1.svg" } }] }), APP);
  await page.waitForSelector("#corte-vectores .corte-malos");
  assert.match(await page.textContent("#corte-vectores .corte-malos"), /No se guardó nada[\s\S]*caja-p1\.dxf \/ caja-p1\.svg, el DXF y el SVG del paño no traen las mismas formas/, "rechazado: se dice por qué");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en los DXF y SVG");
  // En inglés, la pestaña se lee en inglés y las capas salen con sus nombres en inglés.
  const pEn = await abrir("?idioma=en");
  await elegir(pEn, "caja-sin-tornillos");
  await pEn.click("[data-vista=corte]");
  await pEn.click("#corte-ajustes");
  await pEn.waitForSelector("[role=dialog] #sup-x");
  await pEn.fill("#sup-x", "600");
  await pEn.fill("#sup-y", "900");
  await pEn.locator("#sup-y").blur();
  await pEn.keyboard.press("Escape");
  await pEn.waitForSelector(".corte-programa");
  assert.match(await pEn.textContent("#corte-vectores"), /does not go through Talla's checker[\s\S]*Save as DXF and SVG/, "en inglés, el bloque se lee en inglés");
  await pEn.click("#vectores-guardar");
  await pEn.waitForSelector("#corte-vectores .aviso-bueno");
  const enviados = JSON.parse((await pEn.evaluate((app) => window[app]._pruebas.vectores(), APP)).archivos);
  assert.ok(enviados[0].texto.includes("CUT_OUTSIDE") && !enviados[0].texto.includes("CORTE_FUERA"), "en inglés, las capas van en inglés");
  assert.deepEqual(await faltantes(pEn), [], "textos sin traducir en los DXF y SVG, en inglés");
  await pEn.close();
}
// Un proyecto que va en varios paños: cada programa se elige y la simulación cambia con él.
await elegir(page, "banco-nordico");
await page.click("[data-vista=corte]");
await page.waitForSelector(".corte-programa");
assert.equal(await page.locator(".corte-programa").count(), 2, "el banco va en dos paños: dos programas");
assert.equal(await page.locator(".corte-pano").count(), 2, "y se ven los dos paños");
const antesDeElegir = (await sim(page)).movs;
await page.click('.corte-programa[data-programa="1"]');
await page.waitForFunction((app, n) => window[app]._pruebas.sim().movs !== n, APP, antesDeElegir);
assert.equal(await page.getAttribute('.corte-programa[data-programa="1"]', "aria-pressed"), "true", "el programa elegido queda marcado");
assert.ok(await page.locator(".corte-pano.elegido").count() === 1, "y su paño también");
// Una propuesta sin guardar se puede mirar cortar, pero el código se escribe de un proyecto guardado.
await nuevoDeEjemplo(page, "Más bajo");
await page.click("[data-vista=corte]");
await page.waitForSelector(".corte");
assert.ok(await page.locator("#corte-guardar").isDisabled(), "con una propuesta sin guardar no se escribe código");
assert.match(await page.textContent(".corte-guardar"), /Guarda primero el proyecto/, "y se dice qué hacer primero");
assert.equal(await page.locator("#corte-carpeta").count(), 0, "ni se ofrece abrir una carpeta que no existe");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el corte de una propuesta");

// En inglés y en un celular: nada en español, nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "repisa-con-barra");
  await page.click("[data-vista=corte]");
  await page.waitForSelector(".corte");
  assert.match(await page.textContent(".corte-malos"), /cutting area/i, "en inglés también dice qué falta");
  await sinDesborde(page, `el corte sin medir a ${ancho} px`);
  await page.click("#corte-ajustes");
  await page.waitForSelector("[role=dialog] #sup-x");
  await page.fill("#sup-x", "600");
  await page.fill("#sup-y", "900");
  await page.locator("#sup-y").blur();
  // Con un control nuevo elegido: el aviso de «sin probar en máquina» también se lee en inglés y cabe en el celular.
  await page.click('[role=dialog] [data-control="linuxcnc"]');
  await page.waitForFunction((app) => window[app]._pruebas.E.config.control === "linuxcnc", APP);
  assert.match(await page.textContent("[role=dialog] .el-control"), /Not tested on a machine: nobody has run a Talla file on a machine with LinuxCNC yet\.[\s\S]*The files end in \.ngc\.[\s\S]*A file works only with the control it was written for/,
    "en inglés, Ajustes dice que LinuxCNC está sin probar en máquina");
  await page.locator("[role=dialog] .el-control").scrollIntoViewIfNeeded();
  assert.ok(await page.$$eval("[role=dialog] [data-control]", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `los cuatro controles caben en su botón a ${ancho} px`);
  await sinDesborde(page, `el control de la máquina en Ajustes a ${ancho} px`);
  await capturar(page, ancho > 600 ? "16b-ajustes-control-en" : "17b-ajustes-control-390");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".corte-programa");
  assert.equal(await page.textContent("#corte-sin-probar"), "Not tested on a machine: nobody has run a Talla file on a machine with LinuxCNC yet. Run it in the air first.", "y el corte también, en inglés");
  assert.match(await page.textContent(".corte"), /writes the G-code for LinuxCNC\.[\s\S]*You choose your machine's control in Settings/, "con el nombre del control y dónde se cambia");
  await page.click("#sim-tocar");
  await page.waitForFunction((app) => window[app]._pruebas.sim().t > 5, APP);
  await page.click("#sim-tocar");
  await page.locator(".corte-codigo summary").click();
  await page.click("#corte-guardar");
  await page.waitForSelector(".corte-guardar .aviso-bueno");
  await sinEscapes(page, `el corte, en inglés, a ${ancho} px`);
  await sinDesborde(page, `el corte a ${ancho} px`);
  assert.deepEqual(await pestanias(page), [7, 2, 6], `las pestañas van en dos filas, cuatro y tres, a ${ancho} px`);
  assert.ok(await page.$$eval(".pestanias button", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `y ninguna queda cortada a ${ancho} px`);
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en el corte, en inglés");
  await capturar(page, ancho > 600 ? "16-corte-en" : "17-corte-390");
}

await terminar();
