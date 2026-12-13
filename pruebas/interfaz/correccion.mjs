// La interfaz de Talla en un navegador de verdad: un diseño que no pasa una revisión y vuelve solo a la IA, y la fresa que entra en el encaje.
//   node pruebas/interfaz.mjs correccion
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { abrir, capturar, disenar, sinDesborde, terminar, UI } from "./comun.mjs";

let page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
// Un diseño que no pasa una revisión vuelve solo a la IA, con el porqué. La IA de verdad demora varios minutos por vuelta:
// leer «no se puede armar» después de esperar, y tener que pedirlo de nuevo desde cero, es perder el diseño por un detalle.
// Aquí la prueba contesta en lugar de la vista previa con un banco que tiene una caja corrida; a la corrección contesta la
// vista previa, con su ejemplo de siempre.
{
  const bueno = JSON.parse(fs.readFileSync(path.join(UI, "..", "recetas", "banco-nordico.json"), "utf8"));
  const malo = JSON.parse(JSON.stringify(bueno));
  malo.id = "banco-con-una-caja-corrida";
  // La primera caja del asiento, 12 mm más allá: sigue dentro de la pieza, pero la espiga del lateral ya no le llega.
  malo.piezas[0].huecos[0] = malo.piezas[0].huecos[0].map((c) => (c[0] === "Z" ? c : [c[0], c[1] + 30, c[2]]));
  malo.piezas[0].operaciones[0].ruta = malo.piezas[0].operaciones[0].ruta.map(([x, y]) => [x + 30, y]);
  const responde = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaPedida({ ok: true, receta: x }); }, r);
  // Comprando la plancha: con «lo que tengo» el banco de la prueba no sale de la tabla de pino del taller de la demo, y aquí
  // se mira otra cosa.
  const alUltimoPaso = async () => {
    await page.click("#abrir-nuevo");
    await page.waitForSelector(".mesa .opcion");
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await page.waitForSelector(".de-donde");
    await page.click('[data-con="plancha"]');
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await disenar(page);
    await page.waitForFunction(() => window.Talla._pruebas.E.pensando);
  };

  await alUltimoPaso();
  const primero = await page.evaluate(() => ({ ...window.Talla._pruebas.pedido() }));
  await responde(malo);
  const vuelta = await page.evaluate(() => ({ E: { pensando: window.Talla._pruebas.E.pensando, corrige: window.Talla._pruebas.E.corrige, fallo: window.Talla._pruebas.E.fallo },
    pedido: { ...window.Talla._pruebas.pedido() }, texto: document.querySelector(".trabajando")?.textContent || "",
    barra: document.querySelector(".ocupada")?.textContent || "", problemas: document.querySelectorAll(".mesa .problemas").length }));
  assert.ok(vuelta.E.pensando && vuelta.E.corrige >= 1 && !vuelta.E.fallo, "un diseño que no se arma no se bota: vuelve a la IA y se sigue esperando");
  assert.match(vuelta.texto, /corrigiendo/i, "la espera dice que la IA está corrigiendo");
  assert.match(vuelta.texto, /encontró \d+ cosas? que no calzan?/, "y cuántas cosas encontró Talla");
  assert.match(vuelta.barra, /corrigiendo/i, "la barra de arriba también");
  assert.equal(vuelta.problemas, 0, "mientras se corrige no se muestra un rechazo");
  assert.equal(JSON.parse(vuelta.pedido.rechazada).id, malo.id, "a la IA le vuelve el diseño que mandó");
  const motivos = JSON.parse(vuelta.pedido.motivos);
  assert.ok(motivos.length >= 1 && motivos.some((m) => /asiento: la caja 1 no recibe ninguna espiga/.test(m)), `con el porqué en una frase (${motivos.join(" | ")})`);
  assert.deepEqual([vuelta.pedido.texto, vuelta.pedido.tipo, vuelta.pedido.material, vuelta.pedido.fresa], [primero.texto, primero.tipo, primero.material, primero.fresa],
    "y con el mismo pedido de antes");
  await page.waitForSelector(".propuesta");
  assert.deepEqual(await page.evaluate(() => [window.Talla._pruebas.E.pensando, window.Talla._pruebas.E.corrige, window.Talla._pruebas.E.propuesta.id]), [false, 0, "lo-que-pediste"],
    "el diseño corregido llega como cualquier otro");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

  // Si la corrección tampoco pasa, no hay tercera vuelta sola, y el diseño NO se pierde: llega al taller como propuesta, con
  // lo que le falta a la vista y tres salidas. Pasó de verdad: después de varios minutos de espera la app botaba el diseño
  // entero con un «Vuelve a pedírselo, con más detalle».
  await alUltimoPaso();
  await responde(malo);
  await page.evaluate(() => { window.Talla._pruebas.pedido().marca = "segunda"; });
  await responde(malo);
  await page.waitForSelector(".propuesta.con-falta");
  await page.waitForFunction((p) => new RegExp(p).test(document.getElementById("toast").textContent), "todavía no se puede cortar");
  const fin = await page.evaluate(() => {
    const P = window.Talla._pruebas, E = P.E;
    return { pensando: E.pensando, corrige: E.corrige, marca: P.pedido().marca, mesa: !!E.nuevo, id: E.propuesta && E.propuesta.id,
      falta: document.querySelector(".propuesta .falta").textContent, dice: document.querySelector(".propuesta").textContent,
      guardar: document.querySelector("#guardar").textContent.trim(), corregir: !!document.querySelector("#corregir:not([disabled])"),
      quitar: !!document.querySelector("#quitar"), aviso: document.getElementById("toast").textContent, anotado: E.config.aprendido || "",
      rechazo: document.querySelectorAll(".problemas").length };
  });
  assert.ok(!fin.pensando && fin.corrige === 0 && fin.marca === "segunda", "una sola vuelta de corrección sola: no se le pide una tercera vez");
  assert.ok(!fin.mesa && fin.id === malo.id && fin.rechazo === 0, "y el diseño llega igual al taller: no se bota ni queda un rechazo en la mesa");
  assert.match(fin.falta, /Le falta[\s\S]*no recibe ninguna espiga/, "con lo que le falta escrito junto al dibujo");
  assert.match(fin.dice, /no se pierde/, "y dice que no se pierde");
  assert.equal(fin.guardar, "Guárdalo como borrador", "se puede guardar, y se llama por su nombre: un borrador");
  assert.ok(fin.corregir && fin.quitar, "o pedirle a la IA que lo corrija, o quitarlo");
  assert.match(fin.aviso, /todavía no se puede cortar/, "el aviso de llegada no dice que está listo");
  // Lo que falló queda anotado como lección: el nombre de la regla y un número. Nada del diseño ni de lo que se escribió.
  assert.match(fin.anotado, /^[a-z-]+:\d+(,[a-z-]+:\d+)*$/, `lo anotado es «regla:veces»: ${fin.anotado}`);
  assert.match(fin.anotado, /caja-sin-espiga:\d+/, "y trae la regla que falló");
  await sinDesborde(page, "la propuesta con cosas pendientes");
  await capturar(page, "11b-propuesta-con-falta-es");

  // Mientras le falte algo, el código G no sale: la pestaña del corte lo dice y no deja guardar.
  await page.click("[data-vista=corte]");
  await page.waitForSelector(".corte-malos");
  assert.match(await page.textContent(".corte-malos"), /todavía no se puede pasar a código[\s\S]*no recibe ninguna espiga/, "el corte dice por qué no hay código");
  assert.ok(await page.locator("#corte-guardar").count() === 0 || await page.locator("#corte-guardar").isDisabled(), "y no deja guardar el código");
  await page.click("[data-vista=proyecto]");
  await page.waitForSelector(".propuesta.con-falta");

  // «Que tu IA lo corrija» lo aprieta la persona. En la vista previa no hay IA y se dice; con IA, el diseño vuelve con su
  // porqué. Mientras tanto, y si la corrección falla o no queda mejor, lo que se estaba mirando sigue ahí.
  await page.click("#corregir");
  await page.waitForFunction(() => /no hay IA/.test(document.getElementById("toast").textContent));
  assert.equal(await page.evaluate(() => window.Talla._pruebas.E.pensando), false, "en la vista previa no se le pide nada a nadie");
  const pideCorregir = () => page.evaluate(() => { const P = window.Talla._pruebas; P.corregir(); P.callar(); });
  const mira = () => page.evaluate(() => { const E = window.Talla._pruebas.E; return { id: E.propuesta && E.propuesta.id, pila: E.pila.length, pensando: E.pensando,
    aviso: document.getElementById("toast").textContent, falta: document.querySelectorAll(".propuesta.con-falta").length }; });
  const antes = await mira();
  await pideCorregir();
  const pedida = await page.evaluate(() => { const P = window.Talla._pruebas; return { pensando: P.E.pensando, rechazada: JSON.parse(P.pedido().rechazada).id,
    motivos: JSON.parse(P.pedido().motivos), aprendido: P.pedido().aprendido, espera: document.querySelector(".ocupada")?.textContent || "" }; });
  assert.ok(pedida.pensando && pedida.rechazada === malo.id && pedida.motivos.some((m) => /no recibe ninguna espiga/.test(m)), "la corrección manda el diseño que se mira y su porqué");
  assert.match(pedida.aprendido, /caja-sin-espiga:\d+/, "y lo que Talla aprendió va en el pedido");
  assert.match(pedida.espera, /corrigiendo/i, "mientras tanto se ve que la IA está corrigiendo");
  await page.evaluate(() => window.Talla.recetaPedida({ ok: false, error: "Claude se demoró demasiado en responder." }));
  await page.waitForFunction((p) => new RegExp(p).test(document.getElementById("toast").textContent), "sigue aquí");
  let ahora = await mira();
  assert.ok(!ahora.pensando && ahora.id === antes.id && ahora.pila === antes.pila && ahora.falta === 1, "si la corrección no llega, el diseño sigue ahí");
  assert.match(ahora.aviso, /sigue aquí/, "y se dice");
  await pideCorregir();
  await responde(malo);
  await page.waitForFunction((p) => new RegExp(p).test(document.getElementById("toast").textContent), "no quedó mejor");
  ahora = await mira();
  assert.ok(!ahora.pensando && ahora.id === antes.id && ahora.pila === antes.pila, "si la corrección no queda mejor, no se cambia lo que se mira por algo igual");
  assert.match(ahora.aviso, /no quedó mejor/, "y se dice");
  await pideCorregir();
  await responde(bueno);
  await page.waitForFunction((id) => window.Talla._pruebas.E.propuesta.id === id, bueno.id);
  ahora = await mira();
  assert.ok(ahora.falta === 0 && ahora.pila === antes.pila + 1, "una corrección que pasa reemplaza al diseño, y se puede deshacer");
  assert.equal((await page.textContent("#guardar")).trim(), "Guárdalo", "y ya no es un borrador");
  await page.click("#quitar");
  await page.waitForFunction((id) => window.Talla._pruebas.E.propuesta && window.Talla._pruebas.E.propuesta.id === id, malo.id);

  // Guardarlo como borrador: queda en la lista, sigue diciendo qué le falta y el código sigue bloqueado.
  await page.click("#guardar");
  await page.waitForFunction((id) => { const E = window.Talla._pruebas.E; return !E.propuesta && E.receta && E.receta.id === id; }, malo.id);
  await page.waitForSelector(".propuesta.con-falta");
  assert.match(await page.textContent(".propuesta"), /es un borrador[\s\S]*no recibe ninguna espiga/, "un borrador guardado dice que lo es, y qué le falta");
  await page.waitForFunction((p) => new RegExp(p).test(document.getElementById("toast").textContent), "Guardado como borrador");
  assert.equal(await page.locator("#guardar").count(), 0, "ya está guardado: no se ofrece guardarlo otra vez");
  await page.click("[data-vista=corte]");
  await page.waitForSelector(".corte-malos");
  assert.ok(await page.locator("#corte-guardar").count() === 0 || await page.locator("#corte-guardar").isDisabled(), "un borrador tampoco deja guardar el código");
  await page.click("[data-vista=proyecto]");
  // La corrección de un borrador guardado se guarda sobre el mismo proyecto: no deja uno más con el mismo nombre.
  const cuantos = await page.evaluate(() => window.Talla._pruebas.E.recetas.length);
  await pideCorregir();
  await responde({ ...bueno, id: malo.id });
  await page.waitForSelector("#guardar");
  await page.click("#guardar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta && !window.Talla._pruebas.E.guardando);
  await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n, cuantos);
  assert.deepEqual(await page.evaluate(() => { const E = window.Talla._pruebas.E; return [E.receta.id, E.recetas.filter((x) => x.id.startsWith("banco-con-una-caja-corrida")).length,
    document.querySelectorAll(".propuesta").length]; }), [malo.id, 1, 0], "el borrador corregido reemplaza al borrador, y ya no le falta nada");

  // Ajustes: lo que Talla aprendió se ve, y se puede olvidar.
  await page.click("#abrir-ajustes");
  await page.waitForSelector("[role=dialog] .aprendido li");
  assert.match(await page.textContent("[role=dialog] .aprendido"), /Una caja que no recibe ninguna espiga[\s\S]*\d+ veces|1 vez/, "en Ajustes se ve qué regla falló y cuántas veces");
  await capturar(page, "11c-ajustes-aprendido-es");
  // El aprendizaje de la comunidad: viene apagado. Conectarse muestra lo que más falla en los diseños de todos, y compartir
  // manda exactamente lo que está a la vista: tipo de objeto, regla y cuántas veces.
  assert.equal(await page.getAttribute('[role=dialog] [data-comunidad="no"]', "aria-pressed"), "true", "de fábrica Talla usa solo lo que aprendió aquí");
  assert.equal(await page.locator("[role=dialog] #compartir").count(), 0, "sin conectarse no se ofrece compartir nada");
  assert.notEqual(await page.evaluate(() => window.Talla._pruebas.E.config.comunidad), true, "nadie queda conectado sin elegirlo");
  await page.click('[role=dialog] [data-comunidad="si"]');
  await page.waitForSelector("[role=dialog] .aprendido.de-todos li");
  assert.equal(await page.evaluate(() => window.Talla._pruebas.E.config.comunidad), true, "conectarse queda guardado");
  const deTodos = await page.locator("[role=dialog] .aprendido.de-todos li").count();
  assert.ok(deTodos >= 1 && deTodos <= 5, `se ven las reglas que más fallan en los diseños de todos (${deTodos})`);
  assert.match(await page.textContent("[role=dialog] .comunidad"), /estos números son de ejemplo/, "la vista previa dice que esos números no son de verdad");
  const aLaVista = (await page.textContent("[role=dialog] .comunidad .aporte")).replace(/\s/g, "");
  assert.match(aLaVista, /^[a-z-]+\.[a-z-]+:\d+(,[a-z-]+\.[a-z-]+:\d+)*$/, `lo que se comparte son nombres y números: ${aLaVista}`);
  assert.match(aLaVista, /\.caja-sin-espiga:\d+/, "y trae la regla que falló recién, con su tipo de objeto");
  await capturar(page, "11d-ajustes-comunidad-es");
  await page.click("[role=dialog] #compartir");
  await page.waitForFunction(() => window.Talla._pruebas.aporte());
  assert.equal((await page.evaluate(() => window.Talla._pruebas.aporte())).cuentas, aLaVista, "se manda lo mismo que está a la vista, y nada más");
  await page.waitForFunction(() => /vista previa no se comparte/.test(document.getElementById("toast").textContent));
  assert.equal(await page.locator("[role=dialog] #compartir").count(), 1, "en la vista previa nada queda anotado como compartido");
  await page.click('[role=dialog] [data-olvida="caja-sin-espiga"]');
  await page.waitForFunction(() => !/caja-sin-espiga/.test(window.Talla._pruebas.E.config.aprendido || ""));
  assert.equal(await page.locator('[role=dialog] [data-olvida="caja-sin-espiga"]').count(), 0, "una lección olvidada deja de estar en la lista");
  assert.ok(!/caja-sin-espiga/.test(await page.evaluate(() => window.Talla._pruebas.E.config.aprendido_tipos || "")), "y tampoco queda para compartir");
  await page.click('[role=dialog] [data-comunidad="no"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.config.comunidad !== true);
  assert.equal(await page.locator("[role=dialog] .aprendido.de-todos").count(), 0, "al desconectarse, lo de la comunidad deja de verse");
  // Con cuántas fresas se corta: una sola de fábrica, y se cambia con un botón.
  assert.equal(await page.getAttribute('[role=dialog] [data-fresas="una"]', "aria-pressed"), "true", "de fábrica se corta con una sola fresa");
  const conUna = await page.textContent("[role=dialog] .cuantas-fresas");
  await page.click('[role=dialog] [data-fresas="varias"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.config.fresas === "varias");
  assert.equal(await page.getAttribute('[role=dialog] [data-fresas="varias"]', "aria-pressed"), "true", "al elegir varias, queda marcado");
  assert.notEqual(await page.textContent("[role=dialog] .cuantas-fresas"), conUna, "y la explicación cambia: dice lo que cuesta cada forma");
  assert.match(await page.textContent("[role=dialog] .cuantas-fresas"), /cero de Z/, "con varias fresas se avisa que hay que volver a poner el cero de Z");
  await page.click('[role=dialog] [data-fresas="una"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.config.fresas === "una");
  // El control de la máquina: Mach3 de fábrica. Al elegir otro queda guardado, y se dice que nadie lo ha probado en una máquina.
  const controles = () => page.$$eval("[role=dialog] [data-control]", (bs) => bs.map((b) => [b.dataset.control, b.textContent, b.getAttribute("aria-pressed")]));
  assert.deepEqual(await controles(), [["mach3", "Mach3", "true"], ["grbl", "GRBL", "false"], ["mach4", "Mach4", "false"], ["linuxcnc", "LinuxCNC", "false"]],
    "en Ajustes están los cuatro controles, y de fábrica va Mach3");
  assert.match(await page.textContent("[role=dialog] .el-control"), /Talla escribe el código para Mach3[\s\S]*terminan en \.nc\.[\s\S]*sirve solo para el control para el que se escribió/, "con Mach3 se dice para qué control se escribe y que un archivo sirve para uno solo");
  assert.doesNotMatch(await page.textContent("[role=dialog] .el-control"), /Sin probar en máquina/, "Mach3 no va marcado como sin probar");
  for (const [control, nombre, ext] of [["grbl", "GRBL", ".nc"], ["mach4", "Mach4", ".tap"], ["linuxcnc", "LinuxCNC", ".ngc"]]) {
    await page.click(`[role=dialog] [data-control="${control}"]`);
    await page.waitForFunction((c) => window.Talla._pruebas.E.config.control === c, control);
    assert.deepEqual((await controles()).filter((x) => x[2] === "true").map((x) => x[0]), [control], `al elegir ${nombre} queda marcado, y solo ese`);
    const dice = await page.textContent("[role=dialog] .el-control");
    assert.ok(dice.includes(`Sin probar en máquina: nadie ha corrido todavía un archivo de Talla en una máquina con ${nombre}.`) && dice.includes(`Los archivos terminan en ${ext}.`),
      `con ${nombre} se dice que está sin probar en máquina y cómo terminan sus archivos (${dice})`);
  }
  await capturar(page, "11e-ajustes-control-es");
  await page.click('[role=dialog] [data-control="mach3"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.config.control === "mach3");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.Talla._pruebas.E.ajustes);
  // Se elimina el borrador de la prueba, para que lo que sigue parta con la lista de siempre.
  await page.click("#eliminar");
  await page.waitForSelector("[role=alertdialog]");
  await page.click("[data-pz-confirmar=si]");
  await page.waitForFunction((id) => { const E = window.Talla._pruebas.E; return !E.recetas.some((x) => x.id === id) && !E.eliminando && !E.cargando && !!E.receta; }, malo.id);
  await page.waitForSelector(".ficha h2");
}

// La fresa del proyecto entra en el encaje. Con acrílico de 5 mm a presión los encajes miden 5 mm: va la fresa de 4, se dice
// por qué, y ahí mismo se elige si todo va con esa o si las piezas sin encajes finos van con la gruesa.
{
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  await page.click('.familias [data-seccion="luz"]');
  await page.click('.opcion[data-op="lampara-techo"]');
  await page.click("#mesa-sigue");
  await page.waitForSelector('.opcion[data-op="mid-century"]');
  await page.click('.opcion[data-op="mid-century"]');
  await page.click("#mesa-sigue");
  await page.waitForSelector(".de-donde");
  await page.click('[data-con="plancha"]');
  await page.click('.opcion[data-op="acrilico"]');
  await page.click('[data-grueso="5"]');
  await page.click("#mesa-sigue");
  await page.click('.opcion[data-op="encaje-a-presion"]');
  await page.click("#mesa-sigue");
  await page.waitForSelector("#pedido");
  const tarjeta = await page.textContent("#explica-texto");
  assert.match(tarjeta, /fresa de 4 mm y no la de 6/, `la mesa dice por qué va una fresa más fina: ${tarjeta.slice(0, 200)}`);
  assert.equal(await page.locator(".mesa .cuantas-fresas").count(), 1, "y ahí mismo se elige con cuántas fresas se corta");
  await disenar(page);
  await page.waitForFunction(() => window.Talla._pruebas.E.pensando);
  const deLampara = await page.evaluate(() => ({ ...window.Talla._pruebas.pedido() }));
  assert.deepEqual([deLampara.tipo, deLampara.material, deLampara.grueso, deLampara.union, deLampara.fresa], ["lampara-techo", "acrilico", "5", "encaje-a-presion", "o-flute-4"],
    "al pedido va la fresa que entra en un encaje de 5 mm, no la de 6");
  await page.waitForSelector(".propuesta");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
  // Con una repisa de terciado de 15 mm el encaje no pide nada fino: la elección no se muestra, porque no cambia nada.
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  await page.click('.familias [data-seccion="guardar"]');
  await page.click('.opcion[data-op="repisa"]');
  await page.click('.frase [data-ir="material"]');
  await page.waitForSelector(".de-donde");
  await page.click('[data-con="plancha"]');
  await page.click('.opcion[data-op="terciado"]');
  await page.click('[data-grueso="15"]');
  await page.click('.frase [data-ir="union"]');
  await page.click('.opcion[data-op="caja-y-espiga"]');
  await page.click("#mesa-sigue");
  await page.waitForSelector("#pedido");
  assert.equal(await page.locator(".mesa .cuantas-fresas").count(), 0, "si el encaje no pide una fresa fina, no se pregunta con cuántas se corta");
  await page.click("#cancelar-nuevo");
  await page.waitForSelector(".ficha h2");
}

await terminar();
