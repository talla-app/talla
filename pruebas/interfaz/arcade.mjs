// La interfaz de Talla en un navegador de verdad: un arcade de pie, con las piezas largas que Talla parte en dos.
//   node pruebas/interfaz.mjs arcade
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
// ── 10c. Un arcade de pie: los costados no caben enteros, y Talla los parte en dos con su cubrejunta ─────────────────────
// La IA dibuja cada costado entero (520 × 1700 mm). En la idea y en las formas eso no se le cobra al diseño. Después de los
// encajes Talla lo parte (ui/motor/empalmes.js), escribe los pasos que unen las dos partes y lo dice en la espera, en la
// propuesta, en la ficha y en la lista de compra. Si no hay dónde partirlo, vuelve a las formas con el lugar que falta.
for (const [consulta, ancho] of [["?idioma=es", 1280], ["?idioma=en", 1280], ["?idioma=es", 390], ["?idioma=en", 390]]) {
  const en = consulta.includes("=en");
  page = await abrir(consulta, ancho);
  await page.waitForSelector(".ficha h2");
  const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
  const op = (n) => [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: n }];
  /** Un arcade de dos costados largos, con dos repisas a esas alturas. */
  const arcade = (za, zb) => ({ formato: 2, id: "arcade-de-prueba", categoria: "arcade", nombre: { es: "Arcade de prueba", en: "Test arcade" },
    descripcion: { es: "Un arcade de pie, para probar las piezas largas.", en: "An upright arcade, to test the long parts." },
    material: { tipo: "mdf", grueso: 15, plancha: [1520, 2440] }, union: "caja-y-espiga", parametros: { alto: 1700 },
    piezas: [{ id: "costado", cantidad: 2, contorno: rect(520, 1700), operaciones: op(4) },
      { id: "base", cantidad: 1, contorno: rect(500, 480), operaciones: op(4) },
      { id: "techo", cantidad: 1, contorno: rect(500, 480), operaciones: op(4) },
      { id: "repisa", cantidad: 2, contorno: rect(500, 400), operaciones: op(4) }],
    ensamble: [{ pieza: "costado", copia: 0, pos: [0, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "costado", copia: 1, pos: [515, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "base", copia: 0, pos: [15, 20, 60], rot: [0, 0, 0], explota: [0, 0, -100] },
      { pieza: "techo", copia: 0, pos: [15, 20, 1640], rot: [0, 0, 0], explota: [0, 0, 100] },
      { pieza: "repisa", copia: 0, pos: [15, 20, za], rot: [0, 0, 0], explota: [0, -100, 0] },
      { pieza: "repisa", copia: 1, pos: [15, 20, zb], rot: [0, 0, 0], explota: [0, -100, 0] }] });
  // Dos repisas juntas justo donde iría la junta: con sus cajas en el costado, no queda dónde partirlo.
  const sinLugar = arcade(825, 858), conLugar = arcade(500, 1200);
  const contesta = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaPedida(x); window.Talla._pruebas.callar(); }, r);
  const mira = () => page.evaluate(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
    lineas: [...document.querySelectorAll(".por-etapa li")].map((li) => li.className + "|" + li.textContent.replace(/\s+/g, " ").trim()),
    falla: document.querySelector(".etapa-falla")?.textContent || "" }));

  // El tipo se elige en su familia, y antes de elegirlo se lee que el empalme está sin probar.
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  await page.click('.familias [data-seccion="juegos"]');
  await page.waitForSelector('.opcion[data-op="arcade"]');
  assert.equal(await page.locator('.opcion[data-op="taca-taca-grande"]').count(), 1, "la familia Juegos trae también el taca taca grande");
  await page.click('.opcion[data-op="arcade"]');
  await page.waitForFunction(() => window.Talla._pruebas.E.nuevo.tipo === "arcade");
  const mesa = (await page.textContent(".mesa")).replace(/\s+/g, " ");
  assert.match(mesa, en ? /splits each one in two and adds a splice plate.*That splice is untested/ : /parte cada uno en dos y le pone una cubrejunta.*Ese empalme está sin probar/,
    `antes de diseñar un arcade de pie se lee que sus costados van partidos y que el empalme está sin probar (${consulta})`);
  assert.deepEqual(await faltantes(page), [], `textos sin traducir en el arcade de pie (${consulta})`);
  await sinDesborde(page, `la mesa con el arcade de pie, a ${ancho} px (${consulta})`);
  await capturar(page, `17-arcade-tipo-${en ? "en" : "es"}-${ancho}`);
  for (const paso of ["estilo", "material", "union", "pedido"]) {
    await page.click("#mesa-sigue");
    await page.waitForFunction((p) => window.Talla._pruebas.E.nuevo.paso === p, paso);
    // De una plancha entera, no de las tablas del taller de ejemplo: ahí el diseño no cabría por otra razón.
    if (paso === "material") { await page.waitForSelector(".de-donde"); await page.click('[data-con="plancha"]'); }
  }
  await disenar(page);
  await page.evaluate(() => window.Talla._pruebas.callar());

  // La idea y las formas traen el costado entero: no cabe en la superficie de corte, y no se le cobra al diseño.
  await contesta({ ok: true, etapa: "idea", receta: sinLugar, idea: { piezas: [] }, vueltas: 1 });
  let v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas" && !v.pedido.motivos, `un costado de 520 × 1700 mm no detiene la idea (${v.falla})`);
  // Con las formas llegan los encajes, que pone Talla. Con las cajas de las dos repisas no hay dónde partir el costado: no se
  // le piden otros encajes a la IA, se vuelve a las formas con el lugar exacto que falta.
  await contesta({ ok: true, etapa: "formas", receta: sinLugar, vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas", `sin dónde partir el costado, el diseño vuelve a las formas (va en «${v.pedido.etapa}»)`);
  assert.match(v.pedido.motivos || "", /costado: mide 520 × 1700 mm y no cabe entera.*no encontró dónde partirla en dos: entre y = 710 y y = 990 mm.*220 mm seguidos/,
    "y le dice a la IA entre qué medidas necesita la franja libre");
  assert.equal((await page.evaluate(() => window.Talla._pruebas.pedidos())).filter((p) => p.etapa === "encajes").length, 0, "sin pedirle los encajes a la IA");

  // Con las repisas lejos de la junta: Talla pone los encajes, parte los dos costados y sigue con el armado.
  await contesta({ ok: true, etapa: "formas", receta: conLugar, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `con los costados partidos, sigue el armado (${v.falla})`);
  assert.match(v.lineas[2], en ? /^hecho\|.*Talla split 2 long parts in two, each with its splice plate/ : /^hecho\|.*Talla partió en dos 2 piezas largas, cada una con su cubrejunta/,
    "la espera dice que Talla partió las piezas largas");
  const r = JSON.parse(v.pedido.parcial), ids = r.piezas.map((p) => p.id);
  assert.deepEqual(r.empalmes.map((m) => [m.pieza, ...m.partes, m.cubrejunta, m.eje, m.cara]), [["costado", "costado-parte-1", "costado-parte-2", "costado-cubrejunta", "y", "dentro"]],
    "el armado recibe el costado en dos partes, con su cubrejunta por dentro");
  assert.ok(!ids.includes("costado") && ["costado-parte-1", "costado-parte-2", "costado-cubrejunta"].every((i) => ids.includes(i)), "la pieza entera ya no está en la receta");
  assert.ok(r.empalmes[0].en >= 820 && r.empalmes[0].en <= 880, `la junta queda donde las dos partes caben en la máquina (${r.empalmes[0].en})`);

  // La IA escribe sus pasos sin nombrar la cubrejunta: los dos pasos del empalme los pone Talla, primero.
  const suyas = ids.filter((i) => i !== "costado-cubrejunta");
  await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: { ...r,
    armado: [{ paso: 1, texto: { es: "Encaja la base, las repisas y el techo entre los dos costados.", en: "Fit the base, the shelves and the top between the two sides." }, piezas: suyas }] } });
  await page.waitForSelector(".propuesta");
  const llego = await page.evaluate(() => {
    const E = window.Talla._pruebas.E, p = E.propuesta, plan = window.Talla._pruebas.plan();
    return { armado: p.armado.map((a) => ({ paso: a.paso, piezas: a.piezas, es: a.texto.es, en: a.texto.en })), empalmes: p.empalmes.length,
      bloquea: plan.plan.problemas.filter((q) => q.gravedad === "bloquea" && q.clave !== "superficie").map((q) => q.frase),
      panos: plan.plan.hojas ? plan.plan.hojas.length : -1,
      tornillos: window.TallaLista.de(p).compra.filter((x) => x.unidad === "tornillo").map((x) => [x.cuanto, x.que.valores.largo]),
      cola: window.TallaLista.de(p).compra.some((x) => /cubrejuntas/.test(x.que.frase) && x.unidad === "envase") };
  });
  assert.deepEqual(llego.armado.map((a) => [a.paso, a.piezas]), [[1, ["costado-parte-1", "costado-parte-2"]], [2, ["costado-cubrejunta"]], [3, suyas]],
    "el armado parte por juntar las dos partes y poner la cubrejunta, y los pasos quedan numerados");
  assert.match(llego.armado[1].es, /Encola «costado-cubrejunta», céntrala sobre la junta por la cara de adentro y atorníllala con 28 tornillos de 25 mm, 14 a cada lado.*Son 2 iguales/);
  assert.match(llego.armado[1].en, /Glue «costado-cubrejunta», centre it over the joint on the inside face and screw it down with 28 screws of 25 mm, 14 on each side.*There are 2 of these/);
  assert.deepEqual(llego.bloquea, [], "el diseño con los costados partidos pasa a código sin nada que bloquee");
  assert.deepEqual(llego.tornillos, [[56, 25]], "la lista de compra trae los tornillos de las dos cubrejuntas");
  assert.ok(llego.cola, "y la cola de las cubrejuntas");
  const prop = (await page.textContent(".propuesta")).replace(/\s+/g, " ");
  assert.match(prop, en ? /Split in two 2 parts that do not fit whole in the machine/ : /Partió en dos 2 piezas que no caben enteras en la máquina/, "la propuesta dice lo que Talla hizo sola");
  const aviso = (await page.textContent(".aviso-empalme")).replace(/\s+/g, " ");
  assert.match(aviso, en ? /2 parts split in two.*That splice is untested.*Cut a test joint first/ : /2 piezas partidas en dos.*Ese empalme está sin probar.*Corta primero una junta de prueba/,
    "la ficha dice que el empalme está sin probar");
  assert.deepEqual(await faltantes(page), [], `textos sin traducir en el arcade partido (${consulta})`);
  await sinEscapes(page, `el arcade partido (${consulta})`);
  await sinDesborde(page, `el arcade partido, a ${ancho} px (${consulta})`);
  await capturar(page, `18-arcade-partido-${en ? "en" : "es"}-${ancho}`);
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
  await page.close();
}

await terminar();
