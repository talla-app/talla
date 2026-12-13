// La interfaz de Talla en un navegador de verdad: un diseño nuevo por etapas (la idea, las formas, los encajes y el armado), con sus reintentos y sus salidas.
//   node pruebas/interfaz.mjs etapas
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, disenar, terminar } from "./comun.mjs";

let page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
// Un diseño nuevo va por etapas: la idea, las formas, los encajes y el armado. Se ve en qué etapa va y quién hizo cada una;
// si una se cae, se ve dónde y por qué, con salidas, y lo que ya se hizo no se pierde. Aquí la prueba contesta cada etapa
// en lugar de la vista previa, con un banco de verdad: los encajes los pone Talla.
{
  const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
  const op = (n) => [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: n }];
  const banco = (faldon) => ({ formato: 2, id: "banco-por-etapas", categoria: "banco", nombre: { es: "Banco", en: "Bench" },
    descripcion: { es: "Un banco.", en: "A bench." }, material: { tipo: "terciado", grueso: 15, plancha: [1220, 2440] }, union: "caja-y-espiga",
    piezas: [{ id: "asiento", cantidad: 1, contorno: rect(560, 280), operaciones: op(6) },
      { id: "lateral", cantidad: 2, contorno: rect(280, 420), operaciones: op(6) },
      { id: "faldon", cantidad: 1, contorno: rect(faldon, 100), operaciones: op(4) }],
    ensamble: [{ pieza: "asiento", copia: 0, pos: [0, 0, 420], rot: [0, 0, 0], explota: [0, 0, 200] },
      { pieza: "lateral", copia: 0, pos: [60, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "lateral", copia: 1, pos: [485, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "faldon", copia: 0, pos: [75, 155, 320], rot: [90, 0, 0], explota: [0, 0, -100] }] });
  const bien = banco(410), ancho = banco(460);
  const contesta = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaPedida(x); window.Talla._pruebas.callar(); }, r);
  const mira = () => page.evaluate(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
    lineas: [...document.querySelectorAll(".por-etapa li")].map((li) => li.className + "|" + li.textContent.replace(/\s+/g, " ").trim()),
    titulo: document.querySelector("#mesa-titulo")?.textContent || "", falla: document.querySelector(".etapa-falla")?.textContent || "",
    botones: [...document.querySelectorAll(".etapa-falla button")].map((b) => b.id), atras: document.querySelector("#mesa-atras")?.disabled }));
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
  await page.waitForSelector(".de-donde");
  await page.click('[data-con="plancha"]');
  for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
  await disenar(page);
  await page.evaluate(() => window.Talla._pruebas.callar());
  let v = await mira();
  assert.equal(v.pedido.etapa, "idea", "un diseño nuevo empieza por la idea");
  assert.equal(v.lineas.length, 4, "la espera muestra las cuatro etapas");
  assert.match(v.lineas[0], /^ahora\|La idea/, "y cuál va ahora");
  assert.match(v.titulo, /Etapa 1 de 4: La idea/);

  await contesta({ ok: true, etapa: "idea", receta: bien, idea: { piezas: [] }, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "formas", "llegó la idea: siguen las formas");
  assert.equal(JSON.parse(v.pedido.parcial).id, bien.id, "con la receta de la etapa anterior");
  assert.ok(v.pedido.idea, "y con la idea, para que la IA sepa de qué rectángulo es cada pieza");
  assert.match(v.lineas[0], /^hecho\|La idea.*La hizo tu IA/, "la idea quedó hecha, por tu IA");

  // Una forma que se sale de su rectángulo vuelve sola una vez a la IA, con el porqué y con lo que mandó.
  await contesta({ ok: true, etapa: "formas", receta: ancho, vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas", "la etapa con algo pendiente vuelve sola a la IA");
  assert.match(v.pedido.motivos, /faldon: su forma se sale de su rectángulo de 410 × 100 mm/, "con lo que le falta");
  assert.equal(JSON.parse(v.pedido.rechazada).piezas[2].contorno[1][1], 460, "y con lo que mandó");
  assert.match(v.lineas[1], /^ahora\|Las formas/, "y la espera sigue en las formas");

  // Si vuelve igual, se detiene ahí: se ve dónde y por qué, y decide la persona.
  await contesta({ ok: true, etapa: "formas", receta: ancho, vueltas: 1 });
  v = await mira();
  assert.ok(!v.pensando, "la segunda vez no insiste sola");
  assert.match(v.titulo, /Se detuvo en «Las formas»/, "dice en qué etapa se detuvo");
  assert.match(v.lineas[1], /^falla\|Las formas.*Aquí se detuvo/);
  assert.match(v.falla, /se sale de su rectángulo/, "y por qué");
  assert.deepEqual(v.botones, ["etapa-repite", "etapa-sigue", "etapa-mira"], "con tres salidas");
  // «Atrás» lleva a los pasos, por si la persona quiere cambiar algo, y al volver al pedido la pausa sigue ahí.
  assert.ok(!v.atras, "con el diseño detenido, se puede volver a los pasos");
  await page.click("#mesa-atras");
  await page.waitForSelector(".mesa .opcion");
  assert.equal(await page.locator(".etapa-falla").count(), 0, "en un paso anterior se ven sus opciones");
  await page.click("#mesa-sigue");
  await page.waitForSelector(".etapa-falla");

  // «Prueba esta etapa de nuevo» repite solo esa etapa, con lo que le faltaba. Bien hecha, los encajes los pone Talla.
  await page.click("#etapa-repite");
  await page.evaluate(() => window.Talla._pruebas.callar());
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas" && /se sale/.test(v.pedido.motivos), "repite solo esa etapa, con lo que le faltaba");
  // Talla eligió un modelo más chico para esta etapa (bin/receta_etapas.py: MODELOS), y la espera lo dice.
  await contesta({ ok: true, etapa: "formas", receta: bien, vueltas: 1, modelo: "sonnet" });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", "con las formas bien, los encajes no esperan a la IA");
  assert.match(v.lineas[1], /^hecho\|Las formas.*La hizo tu IA en \d+:\d\d, con Sonnet\./, "la etapa dice con qué modelo la hizo");
  assert.match(v.lineas[2], /^hecho\|Los encajes.*La hizo Talla: \d+ espigas con sus cajas/, "los hizo Talla, y dice cuántos");
  assert.ok(JSON.parse(v.pedido.parcial).piezas.some((p) => (p.huecos || []).length), "la etapa del armado recibe las cajas");

  // Si la IA no responde en una etapa, lo de antes sigue: se puede mirar lo que hay, y le falta lo que no se hizo.
  await contesta({ ok: false, etapa: "armado", error: "Tu IA no pudo con esto." });
  v = await mira();
  assert.match(v.titulo, /Se detuvo en «El armado»/);
  assert.deepEqual(v.botones, ["etapa-repite", "etapa-mira"], "sin nada de esta etapa, no hay con qué seguir");
  await page.click("#etapa-mira");
  await page.waitForSelector(".propuesta");
  const prop = await page.textContent(".propuesta");
  assert.match(prop, /le faltan estas etapas del diseño: El armado/, "lo que se mira sin terminar dice qué etapas le faltan");
  assert.match(prop, /Se hizo en 3 etapas/, "y cómo se hizo");
  assert.match(prop, /Las formas: tu IA, con Sonnet, en \d+:\d\d y [23] vueltas\./, "con el modelo de cada etapa");
  assert.match(await page.textContent("#guardar"), /borrador/, "se guarda solo como borrador");
  // Una etapa que llega tarde no cambia lo que la persona está mirando.
  const antes = await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.propuesta));
  await contesta({ ok: true, etapa: "armado", receta: bien, vueltas: 1 });
  assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.propuesta)), antes, "una etapa que llega tarde no se mete");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
}

await terminar();
