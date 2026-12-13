// La interfaz de Talla en un navegador de verdad: las fotos de referencia, en el último paso de la mesa.
//   node pruebas/interfaz.mjs fotos
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { abrir, APP, capturar, disenar, faltantes, fotoDeTelefono, RASTROS, sinDesborde, sinEscapes, terminar, UI } from "./comun.mjs";

let page;
// ── Las fotos de referencia, en el último paso de la mesa ────────────────────────────────────────────────────────────────────
// Se eligen (varias de una vez, hasta 4), se ve cómo va cada una y se quitan. Van al pedido solo en la idea y en las formas,
// vueltas a dibujar, sin los datos de la cámara y en su orden, y bin/receta.py acepta lo que manda la interfaz y se las pasa
// a la IA (la falsa, como Claude y como Codex) sin herramientas. Con una IA que no puede mirar fotos, se dice antes de pedir.
{
  const hastaElPedido = async (p) => {
    await p.click("#abrir-nuevo");
    await p.waitForSelector(".mesa .opcion");
    await p.click('.familias [data-seccion="guardar"]');
    await p.click('.opcion[data-op="repisa"]');
    await p.click('.frase [data-ir="material"]');
    await p.waitForSelector(".de-donde");
    await p.click('[data-con="plancha"]');
    await p.click('.opcion[data-op="terciado"]');
    await p.click('[data-grueso="15"]');
    await p.click('.frase [data-ir="union"]');
    await p.click('.opcion[data-op="caja-y-espiga"]');
    await p.click("#mesa-sigue");
    await p.waitForSelector("#foto-referencia");
  };
  const conIA = (p, id) => p.evaluate(([app, ia]) => { window[app]._pruebas.E.config.ia = ia; }, [APP, id]);
  const repintar = async (p) => { await p.click("#mesa-atras"); await p.click("#mesa-sigue"); await p.waitForSelector(".foto-referencia"); };
  const cuantas = (p) => p.locator(".fotos-vista li").count();
  const hasta = (p, n) => p.waitForFunction((n) => document.querySelectorAll(".fotos-vista li").length === n && !document.querySelector(".foto-referencia [disabled]"), n, { timeout: 20000 });
  const vistas = (p) => p.$$eval(".fotos-vista img", (xs) => xs.map((x) => x.src.split(",")[1]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-referencia-"));
  try {
    page = await abrir("?idioma=es");
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    assert.match(await page.textContent(".foto-referencia"),
      /Fotos de referencia\. Son opcionales\.[\s\S]*tu IA las mira para acercarse a esa forma[\s\S]*Hasta 4 fotos\./,
      "el último paso ofrece fotos de referencia, dice que son opcionales y cuántas caben");
    assert.equal(await page.locator(".foto-referencia .aviso-ojo").count(), 0, "con Claude no hay aviso: puede mirar fotos");
    // Lo que no es una foto se dice, y no queda.
    await page.setInputFiles("#foto-referencia", { name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("no es una foto") });
    await page.waitForSelector(".foto-referencia .aviso-malo");
    assert.match(await page.textContent(".foto-referencia .aviso-malo"), /no es una foto que pueda leer/);
    assert.equal(await cuantas(page), 0);
    // Dos fotos de teléfono de una vez: 3000 × 2000, con la ubicación adentro. Se ve cómo va cada una, achicada y sin los
    // datos de la cámara, y cuánto pesan juntas.
    await page.setInputFiles("#foto-referencia", [await fotoDeTelefono(page, tmp, 0), await fotoDeTelefono(page, tmp, 1)]);
    await hasta(page, 2);
    assert.deepEqual(await page.$$eval(".fotos-vista figcaption", (xs) => xs.map((x) => x.textContent.replace(/\d+ KB/, "N KB"))),
      ["1600 × 1067 px, N KB", "1600 × 1067 px, N KB"]);
    assert.match(await page.textContent(".foto-referencia"),
      /Van así a tu IA: 2 de 4 fotos, \d+ KB en total, sin dónde ni cuándo se tomaron ni con qué teléfono\. No se guardan en el proyecto\./);
    assert.equal(await page.locator(".foto-referencia .aviso-malo").count(), 0, "el aviso de la que no servía se va");
    assert.deepEqual(await page.$$eval(".fotos-vista img", (xs) => xs.map((x) => x.alt)), ["Foto de referencia 1", "Foto de referencia 2"]);
    await sinDesborde(page, "las fotos de referencia");
    await capturar(page, "29-foto-referencia-es");
    // La misma foto otra vez no se suma.
    await page.setInputFiles("#foto-referencia", await fotoDeTelefono(page, tmp, 0));
    await page.waitForSelector(".foto-referencia .aviso-malo");
    assert.match(await page.textContent(".foto-referencia .aviso-malo"), /Esa foto ya estaba\./);
    assert.equal(await cuantas(page), 2);
    // Tres más, y caben dos: se dice, y ya no se puede elegir otra.
    await page.setInputFiles("#foto-referencia", await Promise.all([2, 3, 4].map((n) => fotoDeTelefono(page, tmp, n))));
    await hasta(page, 4);
    assert.match(await page.textContent(".foto-referencia .aviso-malo"), /Van hasta 4 fotos: sumé las primeras que caben\./);
    assert.equal(await page.locator("#foto-referencia").count(), 0, "con 4 fotos no se ofrece sumar otra");
    // Quitar la segunda la saca, y el foco queda en la que tomó su lugar.
    const antes = await vistas(page);
    await page.click('[data-foto-quita="1"]');
    await hasta(page, 3);
    assert.deepEqual(await vistas(page), [antes[0], antes[2], antes[3]], "se va justo esa, y las demás quedan en su orden");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.fotoQuita), "1", "el foco queda en la que tomó su lugar");
    assert.equal(await page.locator("#foto-referencia").count(), 1, "con 3 se puede sumar otra");
    const enPantalla = await vistas(page);
    await page.fill("#pedido", "Una repisa como la de las fotos");
    await disenar(page);
    await page.waitForSelector(".propuesta", { timeout: 30000 });
    // A cuáles etapas fueron: a la idea y a las formas, las mismas y en el orden de la pantalla; a los encajes y al armado, no.
    const pedidos = await page.evaluate((app) => window[app]._pruebas.pedidos(), APP);
    const porEtapa = Object.fromEntries(pedidos.filter((d) => d.etapa).map((d) => [d.etapa, d]));
    assert.ok(porEtapa.idea && porEtapa.formas, `se pidieron la idea y las formas (${Object.keys(porEtapa)})`);
    assert.deepEqual(porEtapa.idea.fotos.split(","), enPantalla, "van las fotos que se ven, en su orden");
    assert.equal(porEtapa.formas.fotos, porEtapa.idea.fotos, "las mismas a las formas");
    for (const [etapa, d] of Object.entries(porEtapa)) {
      if (!["idea", "formas"].includes(etapa)) assert.equal(d.fotos, undefined, `las fotos no van a «${etapa}»`);
    }
    for (const b64 of enPantalla) {
      const crudo = Buffer.from(b64, "base64");
      assert.ok(crudo[0] === 0xff && crudo[1] === 0xd8, "va un JPEG");
      for (const rastro of RASTROS) assert.ok(!crudo.includes(rastro), `la foto no lleva «${rastro}»`);
    }
    // El contrato de verdad: el pedido de la idea, tal como sale, pasado a bin/receta.py con la IA falsa de las pruebas, como
    // Claude y como Codex.
    const bin = path.join(tmp, "bin");
    fs.mkdirSync(bin);
    for (const nombre of ["claude", "codex"]) {
      fs.copyFileSync(path.join(UI, "..", "pruebas", "ia_falsa.py"), path.join(bin, nombre));
      fs.chmodSync(path.join(bin, nombre), 0o755);
    }
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(porEtapa.idea));
    for (const ia of ["claude", "codex"]) {
      const datos = path.join(tmp, `datos-${ia}`), registro = path.join(tmp, `ia-${ia}.jsonl`);
      fs.mkdirSync(datos);
      fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ ia }));
      execFileSync("python3", [path.join(UI, "..", "bin", "receta.py"), "pedir", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
        { env: { ...process.env, HOME: tmp, TALLA_DATOS: datos, PATH: bin + path.delimiter + process.env.PATH,
          IA_FALSA_REGISTRO: registro }, timeout: 60000 });
      const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
      assert.deepEqual([salio.ok, salio.etapa], [true, "idea"], `${ia}: la app acepta las fotos que manda la interfaz (${JSON.stringify(salio).slice(0, 300)})`);
      const vio = JSON.parse(fs.readFileSync(registro, "utf8").trim().split("\n")[0]);
      assert.deepEqual(vio.fotos.map((f) => f.tipo), ["image/jpeg", "image/jpeg", "image/jpeg"], `${ia} recibe las tres fotos`);
      assert.ok(!vio.args.join(" ").includes("Una repisa como la de las fotos"), "lo de la persona no va como argumento");
      if (ia === "claude") assert.ok(vio.args.includes("--strict-mcp-config") && vio.args.includes("--disallowedTools"), "y corre sin herramientas ni MCP");
      else assert.equal(vio.args.filter((a) => a === "-i").length, 3, "Codex: un «-i» por foto");
    }
    // Con una IA que no puede mirar fotos, se dice antes de pedir, con la frase de la pieza «ia».
    await page.click("#quitar");
    await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
    await conIA(page, "gemini");
    await hastaElPedido(page);
    assert.match(await page.textContent(".foto-referencia .aviso-ojo"),
      /Gemini no puede mirar fotos\. Claude y ChatGPT \(Codex\) sí pueden\. Para usar una foto, elige otra IA en Ajustes\./);
    assert.ok(await page.locator("#foto-referencia").isDisabled(), "y no se puede elegir una foto");
    await page.click("#cancelar-nuevo");
    // En inglés y en un celular: todo traducido, y nada se sale a lo ancho, ni con las 4.
    page = await abrir("?idioma=en", 390);
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    await page.setInputFiles("#foto-referencia", path.join(UI, "..", "pruebas", "foto_de_prueba.jpg"));
    await hasta(page, 1);
    assert.match(await page.textContent(".foto-referencia"),
      /Reference photos\. They're optional\.[\s\S]*Up to 4 photos\.[\s\S]*64 × 64 px[\s\S]*Remove[\s\S]*This is how they go to your AI: 1 of 4 photos/,
      "las fotos de referencia, en inglés");
    assert.equal(await page.getAttribute('[data-foto-quita="0"]', "aria-label"), "Remove photo 1");
    assert.equal(await page.getAttribute(".fotos-vista img", "alt"), "Reference photo 1");
    await page.setInputFiles("#foto-referencia", await Promise.all([5, 6, 7].map((n) => fotoDeTelefono(page, tmp, n))));
    await hasta(page, 4);
    await sinDesborde(page, "las fotos de referencia a 390 px");
    await sinEscapes(page, "las fotos de referencia, en inglés");
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en las fotos de referencia");
    await capturar(page, "30-foto-referencia-390");
    await conIA(page, "gemini");
    await repintar(page);
    assert.match(await page.textContent(".foto-referencia .aviso-ojo"), /Gemini can't look at photos\. Claude and ChatGPT \(Codex\) can\. To use a photo, choose another AI in Settings\./);
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el aviso de la IA que no mira fotos");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

await terminar();
