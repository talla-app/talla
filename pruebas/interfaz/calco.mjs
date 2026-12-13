// La interfaz de Talla en un navegador de verdad: el calco de un dibujo exacto, en el último paso de la mesa.
//   node pruebas/interfaz.mjs calco
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { abrir, APP, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar, UI } from "./comun.mjs";

let page;
// ── El calco: un dibujo exacto (un logo, una silueta), en el último paso de la mesa ───────────────────────────────
// Se elige una imagen, Talla la calca ahí mismo y se ve lo que calcó. Al pedido va solo su proporción y cómo va: el dibujo no
// viaja hacia la IA. El diseño llega con el dibujo puesto en una pieza y se ve en el 3D. bin/receta.py acepta lo que manda
// la interfaz. Los dibujos de la prueba son inventados: una estrella y un anillo, y dos manchas.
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
    await p.waitForSelector("#calco-imagen");
  };
  // Una imagen dibujada en la página. «claro»: una estrella y un anillo blancos sobre fondo transparente (un logo claro).
  // «manchas»: un disco y un cuadrado negros sobre blanco, sin nada cerrado por dentro.
  const imagen = async (p, cual) => ({ name: `${cual}.png`, mimeType: "image/png", buffer: Buffer.from(await p.evaluate((cual) => {
    const c = document.createElement("canvas");
    c.width = 900; c.height = 600;
    const g = c.getContext("2d");
    if (cual === "claro") {
      g.fillStyle = "#ffffff";
      g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 80 : 190, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(250 + r * Math.cos(a), 300 + r * Math.sin(a)); }
      g.closePath(); g.fill();
      g.beginPath(); g.arc(650, 300, 170, 0, 2 * Math.PI); g.arc(650, 300, 95, 0, 2 * Math.PI, true); g.fill("evenodd");
    } else {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 600);
      g.fillStyle = "#000000";
      g.beginPath(); g.arc(260, 300, 170, 0, 2 * Math.PI); g.fill();
      g.fillRect(520, 150, 300, 300);
    }
    return c.toDataURL("image/png").split(",")[1];
  }, cual), "base64") });
  const calcado = (p, formas) => p.waitForFunction(([app, formas]) => {
    const n = window[app]._pruebas.E.nuevo, k = n && n.calco;
    return !!k && !n.calcoLee && !!k.calco && k.calco.contornos.length === formas && !!document.querySelector(".calco-trazo path");
  }, [APP, formas], { timeout: 20000 });
  const elCalco = (p) => p.evaluate((app) => { const k = window[app]._pruebas.E.nuevo.calco; return { modo: k.modo, ancho: k.calco.ancho, alto: k.calco.alto, islas: k.calco.islas, porAlfa: k.calco.porAlfa, puntos: k.calco.puntos }; }, APP);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-calco-"));
  try {
    page = await abrir("?idioma=es");
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    assert.match(await page.textContent(".calco"),
      /Un dibujo exacto: un logo, una silueta\. Es opcional\.[\s\S]*Talla lo calca línea por línea desde una imagen\. Tu IA no lo dibuja a ojo[\s\S]*Elige la imagen del dibujo/,
      "el último paso ofrece calcar un dibujo, y dice que es opcional y quién lo dibuja");
    assert.equal(await page.locator(".calco-vista").count(), 0, "sin imagen no hay nada calcado");
    // Lo que no es una imagen se dice, y no queda.
    await page.setInputFiles("#calco-imagen", { name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("no es una imagen") });
    await page.waitForSelector(".calco .aviso-malo");
    assert.match(await page.textContent(".calco .aviso-malo"), /Esa no es una imagen que pueda leer\. Usa una en JPG, PNG o WebP\./);
    assert.equal(await page.locator(".calco-vista").count(), 0);
    // Dos manchas negras sobre blanco: dos formas, sin nada cerrado por dentro. Se puede grabar o calar.
    await page.setInputFiles("#calco-imagen", await imagen(page, "manchas"));
    await calcado(page, 2);
    assert.equal(await page.locator(".calco .aviso-malo").count(), 0, "el aviso de lo que no servía se va");
    assert.match(await page.textContent(".calco"), /La imagen que elegiste[\s\S]*Lo que Talla calcó: 2 formas\.[\s\S]*Cómo va en la pieza[\s\S]*Grabado: la fresa marca las líneas[\s\S]*Calado: la fresa atraviesa la pieza/);
    let k = await elCalco(page);
    assert.deepEqual([k.modo, k.islas, k.porAlfa, Math.round(Math.max(k.ancho, k.alto))], ["grabado", false, false, 1000], "parte grabado, y su lado mayor mide 1000");
    assert.ok(await page.locator('[name="calco-modo"][value="calado"]').isEnabled(), "sin partes cerradas por dentro se puede calar");
    assert.equal(await page.locator("#calco-umbral").count(), 1, "sobre un fondo liso se puede mover dónde termina el dibujo");
    await page.check('[name="calco-modo"][value="calado"]');
    await page.waitForSelector(".calco-trazo.calado path");
    assert.equal((await elCalco(page)).modo, "calado");
    assert.equal(await page.evaluate(() => document.activeElement.value), "calado", "el foco queda en lo que se tocó");
    // «Calca lo otro»: queda la hoja con las dos manchas como huecos. Eso tiene partes cerradas por dentro: vuelve a grabado.
    await page.check("#calco-invertir");
    await calcado(page, 3);
    k = await elCalco(page);
    assert.deepEqual([k.modo, k.islas], ["grabado", true], "un dibujo con partes cerradas por dentro no se cala");
    assert.ok(await page.locator('[name="calco-modo"][value="calado"]').isDisabled());
    assert.match(await page.textContent(".calco-modo"), /Este dibujo tiene partes cerradas por dentro, como el centro de una «O»\. Caladas, se caen\. Por eso va grabado\./);
    await page.uncheck("#calco-invertir");
    await calcado(page, 2);
    // Menos detalle: menos puntos, las mismas formas.
    const fino = (await elCalco(page)).puntos;
    await page.selectOption("#calco-detalle", "1");
    await calcado(page, 2);
    assert.ok((await elCalco(page)).puntos < fino, "con menos detalle el calco lleva menos puntos");
    // Quitarlo lo saca.
    await page.click("#calco-quita");
    await page.waitForFunction(() => !document.querySelector(".calco-vista"));
    assert.equal(await page.evaluate((app) => window[app]._pruebas.E.nuevo.calco || null, APP), null);
    // Un logo claro sobre fondo transparente: se calca por lo que no es transparente. La estrella, y el anillo con su centro.
    await page.setInputFiles("#calco-imagen", await imagen(page, "claro"));
    await calcado(page, 3);
    k = await elCalco(page);
    assert.deepEqual([k.modo, k.islas, k.porAlfa], ["grabado", true, true], "el anillo tiene su centro cerrado: va grabado");
    assert.equal(await page.locator("#calco-umbral").count(), 0, "con fondo transparente no hay nada que ajustar entre dibujo y fondo");
    assert.match(await page.textContent(".calco"), /El dibujo queda dentro del proyecto y no sale de tu computador: a tu IA le llegan solo su proporción y cómo va\./);
    await sinDesborde(page, "el calco");
    await page.locator(".calco").scrollIntoViewIfNeeded();
    await capturar(page, "32-calco-es");
    // La misma imagen como foto de referencia: un dibujo claro sobre transparente no queda blanco sobre blanco para la IA.
    const esquina = (p) => p.$$eval(".fotos-vista img", (xs) => Promise.all(xs.map((x) => new Promise((ok) => {
      const im = new Image();
      im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(3, 3, 1, 1).data; ok(Math.round((d[0] + d[1] + d[2]) / 3)); };
      im.src = x.src;
    }))));
    await page.setInputFiles("#foto-referencia", [await imagen(page, "claro"), await imagen(page, "manchas")]);
    await page.waitForFunction(() => document.querySelectorAll(".fotos-vista li").length === 2 && !document.querySelector(".foto-referencia [disabled]"), null, { timeout: 20000 });
    const fondos = await esquina(page);
    assert.ok(fondos[0] < 60, `un dibujo claro sobre transparente va sobre un fondo oscuro (${fondos[0]})`);
    assert.ok(fondos[1] > 235, `y una imagen sin transparencia queda como es (${fondos[1]})`);
    for (const q of [1, 0]) { await page.click(`[data-foto-quita="${q}"]`); await page.waitForFunction((n) => document.querySelectorAll(".fotos-vista li").length === n, q); }
    // Se diseña. A cada etapa va la proporción del dibujo y cómo va, y nada del dibujo.
    await page.fill("#pedido", "Una repisa con mi dibujo");
    await disenar(page);
    await page.waitForSelector(".propuesta", { timeout: 30000 });
    await page.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
    const pedidos = await page.evaluate((app) => window[app]._pruebas.pedidos(), APP);
    const porEtapa = Object.fromEntries(pedidos.filter((d) => d.etapa).map((d) => [d.etapa, d]));
    const va = `1000x${Math.round(k.alto)}:grabado`;
    assert.match(va, /^1000x\d{2,3}:grabado$/);
    assert.deepEqual(Object.fromEntries(Object.entries(porEtapa).map(([e, d]) => [e, d.calco])),
      Object.fromEntries(Object.keys(porEtapa).map((e) => [e, va])), "el calco va en el pedido de cada etapa");
    assert.ok(porEtapa.idea && porEtapa.formas && porEtapa.armado, `se pidieron las etapas (${Object.keys(porEtapa)})`);
    for (const d of pedidos) assert.ok(!JSON.stringify(d).includes("contornos"), `el dibujo no viaja en el pedido de «${d.etapa || "entero"}»`);
    // El diseño llega con el dibujo puesto por la app, sin nada pendiente, y se ve sobre la pieza en el 3D.
    const llego = await page.evaluate((app) => {
      const r = window[app]._pruebas.E.propuesta, calcos = r.piezas.flatMap((p) => (p.calcos || []).map((c) => ({ pieza: p.id, ...c })));
      return { calcos, marcas: globalThis.TallaCuerpos.marcas(r).length, falta: globalThis.TallaAdornos.sinCalco(r).length,
        malos: globalThis.TallaAdornos.revisar(r).filter((x) => x.gravedad === "bloquea").length };
    }, APP);
    assert.equal(llego.calcos.length, 1, "el diseño trae el calco en una pieza");
    assert.deepEqual([llego.calcos[0].modo, llego.calcos[0].contornos.length, llego.falta, llego.malos], ["grabado", 3, 0, 0], "con el dibujo que se calcó, y sin nada pendiente");
    assert.ok(llego.marcas >= 2, `el 3D marca el dibujo sobre la pieza (${llego.marcas} marcas)`);
    assert.equal(await page.locator(".propuesta .aviso-malo").count(), 0, "la propuesta no trae nada pendiente");
    await capturar(page, "33-calco-en-la-pieza");
    // El contrato de verdad: lo que manda la interfaz, pasado a bin/receta.py con la IA falsa. La idea y las formas (con la
    // idea de la IA falsa en vez de la del ejemplo de la vista previa), y el armado sobre una receta que trae el dibujo.
    const bin = path.join(tmp, "bin"), datos = path.join(tmp, "datos"), registro = path.join(tmp, "ia.jsonl");
    fs.mkdirSync(bin);
    fs.mkdirSync(datos);
    fs.copyFileSync(path.join(UI, "..", "pruebas", "ia_falsa.py"), path.join(bin, "claude"));
    fs.chmodSync(path.join(bin, "claude"), 0o755);
    const pedir = (entrada) => {
      fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(entrada));
      fs.rmSync(registro, { force: true });
      execFileSync("python3", [path.join(UI, "..", "bin", "receta.py"), "pedir", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
        { env: { ...process.env, HOME: tmp, TALLA_DATOS: datos, PATH: bin + path.delimiter + process.env.PATH, IA_FALSA_REGISTRO: registro }, timeout: 60000 });
      return [JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8")), fs.readFileSync(registro, "utf8").trim().split("\n").map((l) => JSON.parse(l))];
    };
    const [idea, vioIdea] = pedir(porEtapa.idea);
    assert.deepEqual([idea.ok, idea.etapa], [true, "idea"], `la app acepta el calco que manda la interfaz (${JSON.stringify(idea).slice(0, 300)})`);
    assert.match(vioIdea[0].prompt, /EL CALCO: la persona calcó un dibujo \(un logo, una silueta\) y va grabado en la cara de una pieza\./);
    const [formas, vioFormas] = pedir({ ...porEtapa.formas, parcial: JSON.stringify(idea.receta), idea: JSON.stringify(idea.idea) });
    assert.deepEqual([formas.ok, formas.etapa], [true, "formas"], JSON.stringify(formas).slice(0, 300));
    assert.match(vioFormas[0].prompt, /calcos: el dibujo que calcó la persona[\s\S]*TIENE QUE IR, y una sola vez/);
    const deLaIA = formas.receta.piezas.flatMap((p) => p.calcos || []);
    assert.deepEqual(deLaIA.map((c) => Object.keys(c).sort()), [["modo", "tamano", "x", "y"]], "de Python vuelve dónde va el calco, sin ningún dibujo");
    // Aunque una receta llegue a Python con el dibujo puesto, a la IA no le llega.
    const conDibujo = await page.evaluate((app) => JSON.stringify(window[app]._pruebas.E.propuesta), APP);
    assert.ok(conDibujo.includes('"contornos"'));
    const [armado, vioArmado] = pedir({ ...porEtapa.armado, parcial: conDibujo });
    assert.deepEqual([armado.ok, armado.etapa], [true, "armado"], JSON.stringify(armado).slice(0, 300));
    assert.ok(!vioArmado[0].prompt.includes('"contornos"') && vioArmado[0].prompt.includes('"calcos"'), "el pedido del armado nombra el calco y no trae su dibujo");
    assert.ok(!JSON.stringify(armado.receta).includes("contornos"), "y lo que vuelve tampoco: el dibujo lo pone la interfaz");
    // Guardado, el proyecto conserva el dibujo, y publicarlo avisa que el dibujo se publica.
    await page.click("#guardar");
    await page.waitForSelector("#publicar");
    assert.equal(await page.evaluate((app) => window[app]._pruebas.E.receta.piezas.flatMap((p) => p.calcos || []).filter((c) => c.contornos && c.contornos.length === 3).length, APP), 1,
      "el proyecto guardado lleva su dibujo");
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    assert.match(await page.textContent(".pz-dialogo"), /Este proyecto lleva un dibujo que calcaste, y se publica con él\. Publica solo un dibujo que sea tuyo o que puedas compartir: el logo de una marca es de esa marca\./);
    // En inglés y en un celular: todo traducido, y nada se sale a lo ancho.
    page = await abrir("?idioma=en", 390);
    await page.waitForSelector(".ficha h2");
    await hastaElPedido(page);
    await page.setInputFiles("#calco-imagen", await imagen(page, "claro"));
    await calcado(page, 3);
    assert.match(await page.textContent(".calco"),
      /An exact drawing: a logo, a silhouette\. It is optional\.[\s\S]*The image you chose[\s\S]*What Talla traced: 3 shapes\.[\s\S]*How it goes on the part[\s\S]*Tracing detail[\s\S]*Choose another image[\s\S]*Remove the drawing/,
      "el calco, en inglés");
    assert.equal(await page.getAttribute(".calco-imagen", "alt"), "The image you chose");
    assert.equal(await page.getAttribute(".calco-trazo", "aria-label"), "What Talla traced");
    await sinDesborde(page, "el calco a 390 px");
    await sinEscapes(page, "el calco, en inglés");
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el calco");
    await page.locator(".calco").scrollIntoViewIfNeeded();
    await capturar(page, "34-calco-390");
    await page.setInputFiles("#calco-imagen", await imagen(page, "manchas"));
    await calcado(page, 2);
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el calco de dos formas");
    await page.setInputFiles("#calco-imagen", { name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
    await page.waitForSelector(".calco .aviso-malo");
    assert.match(await page.textContent(".calco .aviso-malo"), /I cannot read that image\. Use one in JPG, PNG or WebP\./);
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el aviso del calco");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

await terminar();
