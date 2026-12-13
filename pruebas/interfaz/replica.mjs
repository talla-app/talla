// La interfaz de Talla en un navegador de verdad: una réplica, en el último paso de la mesa.
//   node pruebas/interfaz.mjs replica
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { abrir, APP, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar, UI } from "./comun.mjs";

let page;
// ── Una réplica, en el último paso de la mesa ────────────────────────────────────────────────────────────────────────────────
// Lo que se copia y las medidas del original. La IA busca esas medidas solo con el botón (en la vista previa responde un
// ejemplo), llena los campos vacíos y no toca lo que la persona escribió. Lo que manda la interfaz lo acepta bin/receta.py:
// la búsqueda va a la IA falsa con la búsqueda web y nada más, y el pedido de la idea lleva la réplica y la marca en la receta.
// Una réplica guardada se publica con el aviso «Basado en…», y la galería lo dice. Con una IA que no puede buscar, se dice
// antes.
{
  const hastaElPedido = async (p) => {
    await p.click("#abrir-nuevo");
    await p.waitForSelector(".mesa .opcion");
    await p.click('.familias [data-seccion="asientos"]');
    await p.click('.opcion[data-op="banco"]');
    await p.click('.frase [data-ir="material"]');
    await p.waitForSelector(".de-donde");
    await p.click('[data-con="plancha"]');
    await p.click('.opcion[data-op="terciado"]');
    await p.click('[data-grueso="15"]');
    await p.click('.frase [data-ir="union"]');
    await p.click('.opcion[data-op="caja-y-espiga"]');
    await p.click("#mesa-sigue");
    await p.waitForSelector("#replica-si");
  };
  const conIA = (p, id) => p.evaluate(([app, ia]) => { window[app]._pruebas.E.config.ia = ia; }, [APP, id]);
  const medidas = (p) => p.$$eval("[data-replica-medida]", (xs) => Object.fromEntries(xs.map((x) => [x.dataset.replicaMedida, x.value])));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-replica-"));
  try {
    page = await abrir("?idioma=es");
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    assert.equal(await page.locator("#replica-de").count(), 0, "sin la marca, no se pide nada de una réplica");
    await page.check("#replica-si");
    await page.waitForSelector("#replica-de");
    assert.equal(await page.evaluate(() => document.activeElement.id), "replica-de", "el foco queda en lo que se copia");
    assert.deepEqual(Object.keys(await medidas(page)), ["ancho", "fondo", "asiento"], "las medidas de la ficha de un banco");
    assert.match(await page.textContent(".replica"), /Si la publicas en la comunidad, va con el aviso «Basado en…»/);
    // Sin el nombre no se diseña: se dice en su campo.
    await page.click("#disenar");
    assert.match(await page.textContent(".replica .aviso-malo"), /Escribe qué copias, con su nombre y su marca\./);
    assert.equal(await page.locator(".preguntas").count(), 0, "no se le pregunta nada a la IA");
    await page.fill("#replica-de", "Banco de la tienda Ejemplo, modelo Uno");
    await page.fill('[data-replica-medida="fondo"]', "340");
    await page.click("#replica-busca");
    assert.ok(await page.locator("#disenar").isDisabled(), "mientras busca, no se diseña");
    await page.waitForSelector(".replica-hallado");
    const busqueda = await page.evaluate((app) => window[app]._pruebas.busqueda(), APP);
    assert.deepEqual(busqueda, { texto: "Banco de la tienda Ejemplo, modelo Uno", tipo: "banco" }, "va lo que se copia y el tipo, nada más");
    assert.deepEqual(await medidas(page), { ancho: "1100", fondo: "340", asiento: "450" }, "llena los vacíos y deja la medida escrita");
    assert.match(await page.textContent(".replica-hallado"), /Aquí no hay IA: estas medidas son de ejemplo\.[\s\S]*Revísalas antes de diseñar/);
    // La búsqueda, tal como sale, pasada a bin/receta.py con la IA falsa: con la búsqueda web y nada más.
    const bin = path.join(tmp, "bin"), datos = path.join(tmp, "datos"), registro = path.join(tmp, "ia.jsonl");
    fs.mkdirSync(bin);
    fs.mkdirSync(datos);
    fs.copyFileSync(path.join(UI, "..", "pruebas", "ia_falsa.py"), path.join(bin, "claude"));
    fs.chmodSync(path.join(bin, "claude"), 0o755);
    const correr = (accion, entrada) => {
      fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(entrada));
      execFileSync("python3", [path.join(UI, "..", "bin", "receta.py"), accion, path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
        { env: { ...process.env, HOME: tmp, TALLA_DATOS: datos, PATH: bin + path.delimiter + process.env.PATH, IA_FALSA_REGISTRO: registro }, timeout: 60000 });
      const vio = fs.readFileSync(registro, "utf8").trim().split("\n").map((l) => JSON.parse(l));
      fs.rmSync(registro);
      return { salio: JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8")), vio };
    };
    const buscada = correr("investigar", busqueda);
    assert.equal(buscada.salio.ok, true, `la app acepta la búsqueda que manda la interfaz (${JSON.stringify(buscada.salio).slice(0, 300)})`);
    const args = buscada.vio[0].args;
    assert.equal(args[args.indexOf("--tools") + 1], "WebSearch", "la IA busca con la búsqueda web y nada más");
    assert.ok(!args.join(" ").includes("Banco de la tienda Ejemplo"), "lo de la persona no va como argumento");
    // El pedido de la idea lleva la réplica, y la receta queda marcada.
    await disenar(page);
    await page.waitForSelector(".propuesta", { timeout: 30000 });
    const pedidos = await page.evaluate((app) => window[app]._pruebas.pedidos(), APP);
    const idea = pedidos.find((d) => d.etapa === "idea");
    assert.deepEqual([idea.replicaDe, idea.replicaMedidas], ["Banco de la tienda Ejemplo, modelo Uno", "ancho=1100;fondo=340;asiento=450"]);
    const pedida = correr("pedir", idea);
    assert.equal(pedida.salio.ok, true, `la app acepta el pedido de la idea de una réplica (${JSON.stringify(pedida.salio).slice(0, 300)})`);
    assert.deepEqual(pedida.salio.receta.replica, { de: "Banco de la tienda Ejemplo, modelo Uno", medidas: { ancho: 1100, fondo: 340, asiento: 450 } });
    assert.match(pedida.vio[0].prompt, /ES UNA RÉPLICA[\s\S]*ancho 1100 mm, fondo 340 mm, alto del asiento desde el suelo 450 mm/);
    // La ficha dice en qué se basa, y una réplica guardada se publica con ese aviso.
    await page.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
    const aviso = "Basado en «Banco de la tienda Ejemplo, modelo Uno». No es el original.";
    assert.equal((await page.textContent(".replica-ficha .aviso-ojo")).trim(), aviso, "la ficha dice en qué se basa");
    await page.click("#guardar");
    await page.waitForSelector("#publicar");
    assert.ok(await page.locator("#publicar").isEnabled(), "una réplica guardada y sin nada pendiente se puede publicar");
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    const alPublicar = await page.textContent(".pz-dialogo .publicar");
    assert.ok(alPublicar.includes(aviso), "antes de publicar se dice con qué aviso va");
    assert.match(alPublicar, /Lo que escribiste de qué copias también se publica\./);
    await page.click(".pz-dialogo [data-pz-cerrar]");
    // En la galería, un proyecto que es una réplica trae el mismo aviso, con lo que escribió quien lo publicó.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    await page.click("#galeria-traer");
    await page.waitForSelector(".obras .obra");
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: true, conectado: true, bajados: [], proyectos: [{ formato: 2,
      id: "banco-de-matias", categoria: "banco", nombre: { es: "Banco de Matías" }, descripcion: { es: "Un banco." },
      material: { tipo: "terciado", grueso: 15, plancha: [1220, 2440] }, union: "caja-y-espiga", autor: "matias-soto",
      replica: { de: "Banco <b>Uno</b> de la tienda Ejemplo", medidas: { ancho: 1100 } } }] }), APP);
    await page.click('.obras [data-obra="banco-de-matias"]');
    assert.equal((await page.textContent(".obra-ficha .aviso-ojo")).trim(), "Basado en «Banco <b>Uno</b> de la tienda Ejemplo». No es el original.",
      "la galería dice en qué se basa, como texto");
    assert.equal(await page.locator(".obra-ficha .aviso-ojo b").count(), 0, "lo que escribió otra persona no es HTML");
    await page.click("#cerrar-galeria");
    // Con una IA que no puede buscar, se dice antes, con la frase de la pieza «ia», y no hay botón.
    await conIA(page, "gemini");
    await hastaElPedido(page);
    await page.check("#replica-si");
    await page.waitForSelector("#replica-de");
    assert.match(await page.textContent(".replica .aviso-ojo"),
      /Gemini no puede buscar en internet\. Claude y ChatGPT \(Codex\) sí pueden\. Anota las medidas tú, o elige otra IA en Ajustes\./);
    assert.equal(await page.locator("#replica-busca").count(), 0);
    await page.click("#cancelar-nuevo");
    // En inglés y en un celular: todo traducido, y nada se sale a lo ancho.
    page = await abrir("?idioma=en", 390);
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    await page.check("#replica-si");
    await page.fill("#replica-de", "Bench from store Example");
    await page.click("#replica-busca");
    await page.waitForSelector(".replica-hallado");
    assert.match(await page.textContent(".replica"), /It's a replica[\s\S]*Seat height, in mm[\s\S]*They went into the fields that were empty/);
    await sinDesborde(page, "la réplica a 390 px");
    await sinEscapes(page, "la réplica, en inglés");
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en la réplica");
    await capturar(page, "31-replica-390");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

await terminar();
