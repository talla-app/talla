// La interfaz de Talla en un navegador de verdad: un repuesto, con la regla antes de elegir el tipo, para qué es y la IA que no lo diseña.
//   node pruebas/interfaz.mjs repuesto
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
// ── 10b. Un repuesto: la regla antes de elegir el tipo, para qué es y cómo calza, y la IA que no lo diseña ─────────────────
// La regla de seguridad no se negocia: se lee con la familia a la vista, antes de elegir el tipo. Lo que la persona anota
// (marca, modelo, año, pieza) es texto suyo: va al pedido como dato y a la pantalla escapado.
for (const [consulta, ancho] of [["?idioma=es", 1280], ["?idioma=en", 1280], ["?idioma=es", 390], ["?idioma=en", 390]]) {
  const en = consulta.includes("=en");
  page = await abrir(consulta, ancho);
  await page.waitForSelector(".ficha h2");
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  assert.equal(await page.locator(".regla-repuesto").count(), 0, "en otra familia, la regla de los repuestos no se ve");
  await page.click('.familias [data-seccion="repuestos"]');
  await page.waitForSelector(".regla-repuesto");
  assert.notEqual(await page.evaluate(() => window.Talla._pruebas.E.nuevo.tipo), "repuesto", "la regla se lee antes de elegir el tipo");
  const regla = await page.textContent(".regla-repuesto");
  for (const palabra of en ? ["brakes", "steering", "suspension", "seat belts", "seat anchors", "wheels", "engine parts", "gas",
    "mains electricity", "child seats", "helmets", "nothing near the engine", "does not come out of a board", "not an original part"]
    : ["frenos", "dirección", "suspensión", "cinturones", "anclajes de asiento", "ruedas", "piezas del motor", "gas",
      "electricidad de red", "sillas de niños", "cascos", "nada cerca del motor", "no sale de una tabla", "no es una pieza original"]) {
    assert.ok(regla.includes(palabra), `la regla de los repuestos nombra «${palabra}» (${consulta})`);
  }
  await page.click('.opcion[data-op="repuesto"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.nuevo.tipo === "repuesto");
  assert.equal(await page.locator(".regla-repuesto").count(), 1, "y sigue a la vista con el tipo elegido");
  assert.deepEqual(await faltantes(page), [], `textos sin traducir en la familia de los repuestos (${consulta})`);
  await sinDesborde(page, `la mesa con la regla de los repuestos, a ${ancho} px (${consulta})`);
  await capturar(page, `15-repuestos-regla-${en ? "en" : "es"}-${ancho}`);
  for (const paso of ["estilo", "material", "union", "pedido"]) {
    await page.click("#mesa-sigue");
    await page.waitForFunction((p) => window.Talla._pruebas.E.nuevo.paso === p, paso);
  }
  await page.waitForSelector("fieldset.repuesto");
  // Lo anotado es texto de la persona: con marcado y todo, se ve tal cual y no se vuelve HTML.
  await page.fill('[data-para="marca"]', "Lada <b>4x4</b>");
  await page.fill('[data-para="modelo"]', "Niva 1600");
  await page.fill('[data-para="anio"]', "1994");
  await page.fill('[data-para="pieza"]', "soporte del teléfono");
  await page.click('[data-ajuste="suelto"]');
  await page.waitForSelector('[data-ajuste="suelto"][aria-pressed="true"]');
  assert.equal(await page.inputValue("#holgura"), "0.5", "al elegir un ajuste, Talla sugiere su holgura");
  assert.equal(await page.inputValue('[data-para="marca"]'), "Lada <b>4x4</b>", "elegir el ajuste no borra lo anotado");
  assert.equal(await page.locator("fieldset.repuesto b").count(), 0, "lo anotado no se vuelve HTML");
  await page.fill("#holgura", "0.35");
  await page.locator("#holgura").blur();
  assert.deepEqual(await faltantes(page), [], `textos sin traducir en los datos del repuesto (${consulta})`);
  await sinEscapes(page, `los datos del repuesto (${consulta})`);
  await sinDesborde(page, `los datos del repuesto, a ${ancho} px (${consulta})`);
  await capturar(page, `16-repuestos-datos-${en ? "en" : "es"}-${ancho}`);
  // El pedido lleva lo anotado como datos: en las preguntas y en el diseño.
  await page.fill("#pedido", "Un soporte para el teléfono, para el tablero");
  await disenar(page);
  await page.waitForSelector(".propuesta", { timeout: 15000 });
  await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
  const pedido = await page.evaluate(() => window.Talla._pruebas.pedido());
  assert.equal(pedido.tipo, "repuesto");
  assert.deepEqual(JSON.parse(pedido.para), { marca: "Lada b 4x4 /b", modelo: "Niva 1600", anio: "1994", pieza: "soporte del teléfono" },
    "lo anotado va al pedido sin marcado: la interfaz lo limpia, y bin/receta.py lo limpia otra vez");
  assert.deepEqual([pedido.ajuste, pedido.holgura], ["suelto", "0.35"], "y cómo tiene que calzar");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
  // La ficha de un repuesto dice qué pieza es, con qué es compatible, cómo calza y que no es una pieza original. Lo
  // anotado es texto de otra persona cuando el proyecto es bajado: se ve tal cual, nunca como HTML. Se mira sobre el
  // proyecto que está a la vista, sin pasar por la IA: la vista previa responde un ejemplo y pisaría el diseño.
  if (ancho > 600) {
    const antes = await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta));
    await page.evaluate(() => window.Talla._probar((E) => { E.receta = { ...E.receta, categoria: "repuesto",
      para: { marca: "Lada <b>4x4</b>", modelo: "Niva 1600", anio: "1994", pieza: "soporte del teléfono" },
      ajuste: { tipo: "suelto", holgura: 0.35 } }; }));
    await page.waitForFunction(() => /original/.test(document.querySelector(".ficha").textContent));
    const datos = await page.$$eval(".ficha .dato", (ds) => ds.map((d) => d.innerText.replace(/\s+/g, " ")));
    assert.ok(datos.some((d) => d.includes("soporte del teléfono")), `la ficha dice qué pieza es: ${datos.join(" | ")}`);
    assert.ok(datos.some((d) => d.includes("Lada <b>4x4</b> Niva 1600 1994")), "y con qué es compatible, tal como se anotó");
    assert.equal(await page.locator(".ficha .dato b").count(), 0, "sin volverse HTML");
    assert.ok(datos.some((d) => d.includes("0.35 mm")), `la holgura se lee como se anotó, sin redondear a un decimal: ${datos.join(" | ")}`);
    assert.match(await page.textContent(".ficha"), en ? /not an original part/ : /no es una pieza original/, "la ficha dice que no es una pieza original");
    assert.deepEqual(await faltantes(page), [], `textos sin traducir en la ficha de un repuesto (${consulta})`);
    await sinEscapes(page, `la ficha de un repuesto (${consulta})`);
    await capturar(page, `18-repuestos-ficha-${en ? "en" : "es"}-${ancho}`);
    await page.evaluate((r) => window.Talla._probar((E) => { E.receta = JSON.parse(r); }), antes);
    await page.waitForFunction(() => !/original/.test(document.querySelector(".ficha").textContent));
  }
  // Si la IA responde que no la diseña, la razón queda escrita, escapada, con la regla al lado. No sale ningún diseño.
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
  await page.evaluate(() => window.Talla.recetaPedida({ ok: false, error: "Tu IA no diseñó esa pieza.",
    negado: "De esa pieza depende que el auto frene: <b>no la diseño</b>." }));
  await page.waitForSelector(".mesa .problemas");
  const negado = await page.textContent(".mesa .problemas");
  assert.ok(negado.includes("De esa pieza depende que el auto frene: <b>no la diseño</b>."), "la razón de la IA se lee tal cual");
  assert.equal(await page.locator(".mesa .problemas b").count(), 0, "y no se vuelve HTML");
  assert.ok(negado.includes(en ? "brakes" : "frenos"), "con la regla al lado");
  assert.equal(await page.evaluate(() => window.Talla._pruebas.E.propuesta), null, "y no hay ninguna propuesta");
  assert.deepEqual(await faltantes(page), [], `textos sin traducir cuando la IA no diseña la pieza (${consulta})`);
  await sinDesborde(page, `la mesa cuando la IA no diseña la pieza, a ${ancho} px (${consulta})`);
  await capturar(page, `17-repuestos-negado-${en ? "en" : "es"}-${ancho}`);
  // Lo mismo cuando lo dice antes, en las preguntas: el diseño no parte.
  await page.fill("#pedido", "Una pastilla de freno");
  await page.evaluate(() => { document.getElementById("disenar").click(); window.Talla._pruebas.callar(); });
  await page.evaluate(() => window.Talla.recetaPreguntadas({ ok: false, error: "Tu IA no diseñó esa pieza.", negado: "Es una pieza del freno." }));
  await page.waitForFunction(() => window.Talla._pruebas.E.negado === "Es una pieza del freno." && !window.Talla._pruebas.E.pensando);
  assert.ok((await page.textContent(".mesa .problemas")).includes("Es una pieza del freno."), "la negativa en las preguntas también queda escrita");
  assert.equal((await page.evaluate(() => window.Talla._pruebas.pedidos())).filter((p) => p.texto === "Una pastilla de freno").length, 0,
    "y no se pide ningún diseño");
  await page.click("#cancelar-nuevo");
  await page.waitForSelector(".ficha h2");
  await page.close();
}

await terminar();
