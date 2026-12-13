// La interfaz de Talla en un navegador de verdad: los encajes por decisiones, y «Cómo encajan» con cada manera a la vista.
//   node pruebas/interfaz.mjs encajes
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
// Los encajes por decisiones. Cuando a Talla le falta una decisión para dibujar los encajes (aquí: el canto del faldón toca
// el asiento en 30 mm, y no cabe una espiga de las de siempre), le pregunta a la IA solo eso, con los casos y las maneras
// que sabe dibujar, y con la respuesta dibuja ella. Si la IA dice que ninguna manera sirve, o su respuesta no sirve, la
// etapa va a la IA con las piezas enteras, como siempre. La espera dice quién hizo qué.
{
  const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
  const op = (n) => [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: n }];
  const banco = (faldon) => ({ formato: 2, id: "banco-por-decisiones", categoria: "banco", nombre: { es: "Banco", en: "Bench" },
    descripcion: { es: "Un banco.", en: "A bench." }, material: { tipo: "terciado", grueso: 15, plancha: [1220, 2440] }, union: "caja-y-espiga",
    piezas: [{ id: "asiento", cantidad: 1, contorno: rect(560, 280), operaciones: op(6) },
      { id: "lateral", cantidad: 2, contorno: rect(280, 420), operaciones: op(6) },
      { id: "faldon", cantidad: 1, contorno: faldon, operaciones: op(4) }],
    ensamble: [{ pieza: "asiento", copia: 0, pos: [0, 0, 420], rot: [0, 0, 0], explota: [0, 0, 200] },
      { pieza: "lateral", copia: 0, pos: [60, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "lateral", copia: 1, pos: [485, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "faldon", copia: 0, pos: [75, 155, 320], rot: [90, 0, 0], explota: [0, 0, -100] }] });
  const boceto = banco(rect(410, 100));
  const corto = banco([["M", 0, 0], ["L", 410, 0], ["L", 410, 80], ["L", 220, 80], ["L", 220, 100], ["L", 190, 100], ["L", 190, 80], ["L", 0, 80], ["Z"]]);
  const contesta = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaPedida(x); window.Talla._pruebas.callar(); }, r);
  const mira = () => page.evaluate(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
    lineas: [...document.querySelectorAll(".por-etapa li")].map((li) => li.className + "|" + li.textContent.replace(/\s+/g, " ").trim()),
    titulo: document.querySelector("#mesa-titulo")?.textContent || "", espera: document.querySelector(".trabajando")?.textContent.replace(/\s+/g, " ") || "",
    botones: [...document.querySelectorAll(".etapa-falla button")].map((b) => b.id) }));
  const cajasDelAsiento = (r) => (r.piezas.find((p) => p.id === "asiento").huecos || []).length;
  /** De la mesa a la etapa de los encajes, con la forma del faldón que le quita el apoyo largo. */
  const hastaLosEncajes = async () => {
    await page.click("#abrir-nuevo");
    await page.waitForSelector(".mesa .opcion");
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await page.waitForSelector(".de-donde");
    await page.click('[data-con="plancha"]');
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await disenar(page);
    await page.evaluate(() => window.Talla._pruebas.callar());
    await contesta({ ok: true, etapa: "idea", receta: boceto, idea: { piezas: [] }, vueltas: 1 });
    // Las formas le quitan al faldón el canto donde iban las espigas: la etapa vuelve sola a la IA una vez, y después se
    // detiene. La persona sigue con lo que hay.
    await contesta({ ok: true, etapa: "formas", receta: corto, vueltas: 1 });
    let v = await mira();
    assert.ok(v.pensando && v.pedido.etapa === "formas" && /va recto y entero/.test(v.pedido.motivos), "el canto recortado vuelve a la IA con el lado exacto");
    await contesta({ ok: true, etapa: "formas", receta: corto, vueltas: 1 });
    await page.waitForSelector(".etapa-falla");
    await page.click("#etapa-sigue");
    await page.evaluate(() => window.Talla._pruebas.callar());
    return mira();
  };
  /** El armado: nombra todas las piezas, y el diseño llega al taller. */
  const terminar = async () => {
    const v = await mira();
    assert.equal(v.pedido.etapa, "armado", "con los encajes hechos, sigue el armado");
    const r = JSON.parse(v.pedido.parcial);
    await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: { ...r,
      armado: [{ paso: 1, texto: { es: "Arma todo.", en: "Put it all together." }, piezas: r.piezas.map((p) => p.id) }] } });
    await page.waitForSelector(".propuesta");
    const prop = (await page.textContent(".propuesta")).replace(/\s+/g, " ");
    await page.click("#quitar");
    await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
    return { r, prop };
  };

  // 1. La IA elige una manera y Talla dibuja.
  let v = await hastaLosEncajes();
  assert.ok(v.pensando && v.pedido.etapa === "encajes", "a Talla le falta una decisión: la etapa va a la IA");
  const casos = JSON.parse(v.pedido.casos);
  assert.deepEqual(casos.map((c) => [c.n, c.tipo, c.piezas, c.opciones.map((o) => o.id + ":" + o.clase)]),
    [[1, "apoyo", ["faldon", "asiento"], ["A:sin-encaje", "B:espiga-corta"]]], "con el caso y las maneras que Talla sabe dibujar");
  assert.ok(!/contorno|operaciones|huecos/.test(v.pedido.casos), "en los casos no va ningún dibujo");
  assert.equal(v.pedido.rechazada, undefined, "no es una corrección");
  assert.equal(cajasDelAsiento(JSON.parse(v.pedido.parcial)), 0, "la receta que va sigue sin encajes: los dibuja Talla después");
  // (La línea de la etapa en curso dice aquí «La vista previa trae un ejemplo»: en la app dice que la IA está decidiendo.)
  assert.match(v.lineas[2], /^ahora\|Los encajes/);
  assert.match(v.espera, /A Talla le falta una decisión para dibujar los encajes, y la toma tu IA: .*no cabe una espiga/, "la espera dice qué decisión le falta");
  await contesta({ ok: true, etapa: "encajes", decisiones: [{ caso: 1, opcion: "B" }], vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[2], /^hecho\|Los encajes.*Tu IA decidió cómo iban, en \d+:\d\d, y los dibujó Talla\./, "la etapa dice quién decidió y quién dibujó");
  let fin = await terminar();
  assert.equal(cajasDelAsiento(fin.r), 5, "Talla dibujó las cuatro cajas de los laterales y la de la espiga corta");
  assert.match(fin.prop, /Se hizo en 4 etapas/);
  assert.match(fin.prop, /Los encajes: tu IA decidió, en \d+:\d\d, y Talla dibujó\./, "y la propuesta lo cuenta igual");
  assert.ok(!/Los encajes: no hacía falta|le faltan estas etapas/.test(fin.prop), "el diseño llegó con sus cuatro etapas");

  // 2. La respuesta no sirve: la etapa va a la IA con las piezas enteras. Si esa tampoco llega, se detiene, y probar de
  //    nuevo empieza otra vez por la decisión. Con «ninguna», lo mismo: piezas enteras.
  v = await hastaLosEncajes();
  assert.ok(v.pedido.casos, "otra vez le falta la decisión");
  await contesta({ ok: false, etapa: "encajes", error: "Lo que mandó tu IA en esta etapa no sirve." });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "encajes" && v.pedido.casos === undefined, "sin una decisión que sirva, la etapa va entera a la IA");
  assert.match(v.espera, /Talla no pudo poner los encajes sola, así que van a tu IA:/, "y la espera dice que ahora los pone la IA");
  assert.ok(!/le falta una decisión/.test(v.espera));
  await contesta({ ok: false, etapa: "encajes", error: "Tu IA no respondió.", codigo: "sin_respuesta" });
  v = await mira();
  assert.match(v.titulo, /Se detuvo en «Los encajes»/, "si la IA no responde, la etapa se detiene con sus salidas");
  assert.deepEqual(v.botones, ["etapa-repite", "etapa-mira"]);
  await page.click("#etapa-repite");
  await page.evaluate(() => window.Talla._pruebas.callar());
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "encajes" && v.pedido.casos, "probar de nuevo empieza por la decisión, que es lo rápido");
  await contesta({ ok: true, etapa: "encajes", decisiones: [{ caso: 1, opcion: "ninguna" }], vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "encajes" && v.pedido.casos === undefined, "«ninguna»: la etapa va entera a la IA");
  // La IA responde las piezas con sus encajes (aquí, las que dibujaría Talla sin encaje en ese apoyo).
  const entera = await page.evaluate((r) => window.TallaEncajes.poner(r, { "apoyo|faldon|asiento": "A" }).receta, corto);
  await contesta({ ok: true, etapa: "encajes", receta: entera, vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[2], /^hecho\|Los encajes.*La hizo tu IA en \d+:\d\d\./, "esta vez la hizo la IA");
  fin = await terminar();
  assert.equal(cajasDelAsiento(fin.r), 4);
  assert.match(fin.prop, /Los encajes: tu IA, en \d+:\d\d y 2 vueltas\./, "y cuenta las dos vueltas: la decisión y las piezas enteras");

  // 3. Una respuesta que no es de la lista no dibuja nada: va entera a la IA.
  v = await hastaLosEncajes();
  await contesta({ ok: true, etapa: "encajes", decisiones: [{ caso: 1, opcion: "Z" }], vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "encajes" && v.pedido.casos === undefined, "una letra que no se ofreció: la etapa va entera a la IA");
  assert.equal(cajasDelAsiento(JSON.parse(v.pedido.parcial)), 0, "y no se dibujó nada con ella");
  await contesta({ ok: true, etapa: "encajes", receta: entera, vueltas: 1 });
  await terminar();

  // 4. Si el pedido de decisiones no alcanza a salir (el puente no conoce el campo), la etapa va entera a la IA. Y si a
  //    la pregunta por una decisión le llega una receta, es la etapa hecha por la IA: se toma, no se pide de nuevo.
  v = await hastaLosEncajes();
  await contesta({ ok: false, etapa: "encajes", codigo: "datos", campo: "casos", error: "Ese dato no sirve." });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "encajes" && v.pedido.casos === undefined, "un pedido de decisiones que no salió: la etapa va entera a la IA");
  await contesta({ ok: true, etapa: "encajes", receta: entera, vueltas: 1 });
  await terminar();
  v = await hastaLosEncajes();
  assert.ok(v.pedido.casos);
  await contesta({ ok: true, etapa: "encajes", receta: entera, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", "una receta que llega cuando se esperaba una decisión no se bota: la etapa queda hecha");
  assert.match(v.lineas[2], /^hecho\|Los encajes.*La hizo tu IA en \d+:\d\d\./);
  await terminar();

  // 5. Cómo encajan. En la propuesta, la persona ve las maneras de ese encaje dibujadas en las piezas de su diseño, cuál va
  //    y cuál eligió su IA, y puede cambiarla: Talla dibuja los encajes de nuevo y a la IA se le piden otra vez solo los
  //    pasos del armado. Si con lo elegido los encajes no calzan, no cambia nada. Y el cambio se deshace.
  const armar = (r) => ({ ...r, armado: [{ paso: 1, texto: { es: "Arma todo.", en: "Put it all together." }, piezas: r.piezas.map((p) => p.id) }] });
  const enPropuesta = () => page.evaluate(() => (window.Talla._pruebas.E.propuesta.piezas.find((p) => p.id === "asiento").huecos || []).length);
  const tarjetas = () => page.evaluate(() => [...document.querySelectorAll(".opcion.manera")].map((b) => ({ dato: b.dataset.manera, marcada: b.getAttribute("aria-pressed"),
    apagada: b.disabled, nombre: b.querySelector(".opcion-nombre").textContent, cual: b.querySelector(".manera-cual")?.textContent || "",
    pie: [...b.querySelectorAll(".opcion-pie:not(.manera-cual)")].map((x) => x.textContent).join(" "),
    dibujo: !!b.querySelector("svg.dibujo .cara"), marcas: [...b.querySelectorAll("svg .marca")].reduce((s, p) => s + (p.getAttribute("d").match(/M/g) || []).length, 0),
    cuadro: b.querySelector("svg")?.getAttribute("viewBox") || "" })));
  const abrirManeras = async () => { await page.click("#maneras-ver"); await page.waitForSelector(".maneras.abierto .opcion.manera"); };
  /** «Usa estas maneras», sin que la vista previa alcance a responder su ejemplo (a los 600 ms) antes que la prueba. */
  const usar = async (espera) => {
    await page.evaluate(() => { window.__calla = setInterval(() => window.Talla._pruebas.callar(), 20); });
    await page.click("#maneras-usar");
    await page.waitForFunction(espera);
    await page.evaluate(() => { clearInterval(window.__calla); window.Talla._pruebas.callar(); });
  };
  v = await hastaLosEncajes();
  await contesta({ ok: true, etapa: "encajes", decisiones: [{ caso: 1, opcion: "A" }], vueltas: 1 });
  v = await mira();
  await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: armar(JSON.parse(v.pedido.parcial)) });
  await page.waitForSelector(".propuesta .maneras");
  assert.equal((await page.textContent(".propuesta .maneras")).replace(/\s+/g, " ").trim(),
    "En este diseño hay 1 encaje que se puede hacer de más de una manera. Mira cuál va y cámbiala si quieres. Mira cómo encajan", "la propuesta dice que hay algo que elegir");
  assert.equal(await enPropuesta(), 4, "la IA eligió «sin encaje»: el asiento lleva las cuatro cajas de los laterales");
  await abrirManeras();
  let bloque = (await page.textContent(".propuesta .maneras")).replace(/\s+/g, " ").trim();
  assert.match(bloque, /^Cómo encajan Cada dibujo muestra de cerca las piezas de ese encaje, separadas\. La línea gruesa es lo que corta esa manera\. /);
  assert.match(bloque, /Un canto de «faldon» se apoya en «asiento», y ahí no cabe una espiga de las de siempre\./, "el caso, en palabras de persona");
  assert.match(bloque, /Si cambias una, Talla dibuja los encajes de nuevo y tu IA escribe otra vez los pasos del armado\. Lo demás no cambia, y puedes deshacerlo\. Usa estas maneras Déjalo como está$/);
  let ts = await tarjetas();
  assert.deepEqual(ts.map((x) => [x.dato, x.marcada, x.apagada, x.nombre, x.cual]), [
    ["0:A", "true", false, "Solo se apoya", "Va en este diseño: la eligió tu IA."],
    ["0:B", "false", false, "Con una espiga corta", ""]], "las dos maneras, con la que va marcada y quién la eligió");
  assert.equal(ts[0].pie, "Ese canto de «faldon» toca a «asiento» sin encaje. Es lo más simple de cortar, y las dos ya se sujetan con sus otros encajes.");
  assert.equal(ts[1].pie, "Espigas en ese canto: 1, de 24 mm, con su caja en «asiento». Son más cortas que las de siempre, y dejan la pieza en su lugar al armar.");
  assert.ok(ts.every((x) => x.dibujo), "cada manera trae su dibujo");
  assert.deepEqual(ts.map((x) => x.marcas), [0, 2], "sin encaje no corta nada; la espiga corta marca su espiga y su caja");
  assert.ok(ts[0].cuadro && ts[0].cuadro === ts[1].cuadro, `las dos tarjetas miran el mismo lugar (${ts.map((x) => x.cuadro).join(" y ")})`);
  assert.ok(await page.isDisabled("#maneras-usar"), "sin cambiar nada no hay nada que usar");
  await sinDesborde(page, "cómo encajan");
  await capturar(page, "31-como-encajan-es");
  await page.click('[data-manera="0:B"]');
  ts = await tarjetas();
  assert.deepEqual(ts.map((x) => [x.marcada, x.cual]), [["false", "Va en este diseño: la eligió tu IA."], ["true", ""]], "marcar otra no cambia todavía el diseño");
  assert.ok(!(await page.isDisabled("#maneras-usar")), "con otra manera marcada, se puede usar");
  await page.click('[data-manera="0:A"]');
  assert.ok(await page.isDisabled("#maneras-usar"), "volver a la que va deja el botón apagado");
  await page.click('[data-manera="0:B"]');

  // Con lo elegido los encajes no calzan (aquí: a lo que dibuja Talla se le quitan las espigas del faldón): no cambia nada.
  // (La vista previa guarda solo los últimos pedidos: se compara el último, no cuántos van.)
  const ultimos = () => page.evaluate(() => window.Talla._pruebas.pedidos().slice(-2).map((p) => JSON.stringify(p)));
  const previo = (await ultimos())[1];
  await page.evaluate(() => {
    const E = window.TallaEncajes;
    E.__poner = E.poner;
    E.poner = (r, d) => { const x = E.__poner(r, d); if (d && x.receta && !x.faltan.length) x.receta.piezas.find((p) => p.id === "faldon").contorno = r.piezas.find((p) => p.id === "faldon").contorno; return x; };
  });
  await usar(() => document.querySelector(".maneras .problemas"));
  await page.evaluate(() => { window.TallaEncajes.poner = window.TallaEncajes.__poner; delete window.TallaEncajes.__poner; });
  bloque = (await page.textContent(".maneras .problemas")).replace(/\s+/g, " ").trim();
  assert.match(bloque, /^Con esas maneras los encajes no calzan\. No se cambió nada: .*no recibe ninguna espiga/, `dice por qué no calza: ${bloque}`);
  assert.deepEqual(await page.evaluate(() => { const e = window.Talla._pruebas.E; return [e.pensando, e.etapas]; }), [false, null], "el diseño no quedó a medio camino");
  assert.equal((await ultimos())[1], previo, "y no se le pidió nada a la IA");
  assert.equal(await enPropuesta(), 4, "y el diseño sigue como estaba");
  assert.deepEqual((await tarjetas()).map((x) => [x.marcada, x.cual]), [["false", "Va en este diseño: la eligió tu IA."], ["true", ""]], "con lo que la persona había marcado");

  // Ahora sí: Talla dibuja con la espiga corta y la IA escribe de nuevo solo el armado.
  await usar(() => window.Talla._pruebas.E.pensando);
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "armado" && v.pedido.casos === undefined, "lo único que se le pide a la IA son los pasos del armado");
  assert.equal((await ultimos())[0], previo, "en un solo pedido");
  assert.equal(cajasDelAsiento(JSON.parse(v.pedido.parcial)), 5, "con la caja de la espiga corta ya dibujada por Talla");
  assert.match(v.lineas[2], /^hecho\|Los encajes.*Elegiste tú cómo van, y los dibujó Talla\./, "la espera dice quién eligió");
  assert.match(v.lineas[3], /^ahora\|El armado/);
  await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: armar(JSON.parse(v.pedido.parcial)) });
  await page.waitForSelector(".propuesta .maneras");
  assert.equal(await enPropuesta(), 5, "el diseño nuevo lleva la espiga corta");
  let prop = (await page.textContent(".propuesta")).replace(/\s+/g, " ");
  assert.match(prop, /Los encajes: elegiste tú, y Talla dibujó\./, "la propuesta cuenta que eligió la persona");
  assert.ok(!/Le falta|le faltan estas etapas/.test(prop), `y llega sin nada pendiente: ${prop}`);
  await abrirManeras();
  assert.deepEqual((await tarjetas()).map((x) => [x.dato, x.marcada, x.cual]), [
    ["0:A", "false", "Es la que había elegido tu IA."],
    ["0:B", "true", "Va en este diseño: la elegiste tú."]], "ahora va la de la persona, y se sabe cuál había elegido la IA");
  await page.click("#maneras-cerrar");
  assert.equal(await page.locator(".maneras.abierto").count(), 0, "«Déjalo como está» cierra el bloque");
  // El cambio se deshace: vuelve el diseño de antes, con la manera que había elegido la IA.
  assert.equal((await page.textContent("#quitar")).trim(), "Deshaz el último cambio");
  await page.click("#quitar");
  await page.waitForFunction(() => (window.Talla._pruebas.E.propuesta.piezas.find((p) => p.id === "asiento").huecos || []).length === 4);
  await abrirManeras();
  assert.deepEqual((await tarjetas()).map((x) => [x.marcada, x.cual]), [["true", "Va en este diseño: la eligió tu IA."], ["false", ""]], "deshacer vuelve a la manera de antes");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
  // Lo mismo en inglés y a 390 px: todo está en el archivo de idiomas, nada se escapa dos veces y nada se sale a lo ancho.
  {
    const es = page;
    page = await abrir("?idioma=en", 390);
    await page.waitForSelector(".ficha h2");
    v = await hastaLosEncajes();
    await contesta({ ok: true, etapa: "encajes", decisiones: [{ caso: 1, opcion: "B" }], vueltas: 1 });
    v = await mira();
    await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: armar(JSON.parse(v.pedido.parcial)) });
    await page.waitForSelector(".propuesta .maneras");
    assert.equal((await page.textContent(".propuesta .maneras")).replace(/\s+/g, " ").trim(),
      "This design has 1 joint that can be made in more than one way. See which one is used and change it if you like. See how they join");
    await abrirManeras();
    ts = await tarjetas();
    assert.deepEqual(ts.map((x) => [x.nombre, x.marcada, x.cual]), [["It just rests there", "false", ""], ["With a short tab", "true", "Used in this design: your AI chose it."]]);
    assert.equal(ts[1].pie, "Tabs on that edge: 1, 24 mm long, with their slot in “asiento”. They are shorter than the regular ones, and they keep the part in place during assembly.");
    assert.match((await page.textContent(".propuesta .maneras")).replace(/\s+/g, " "), /An edge of “faldon” rests on “asiento”, and a regular tab does not fit there\./);
    await page.click('[data-manera="0:A"]');
    await usar(() => window.Talla._pruebas.E.pensando);
    v = await mira();
    assert.match(v.lineas[2], /^hecho\|The joints.*You chose how they go, and Talla drew them\./);
    await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: armar(JSON.parse(v.pedido.parcial)) });
    await page.waitForSelector(".propuesta .maneras");
    assert.match((await page.textContent(".propuesta")).replace(/\s+/g, " "), /The joints: you chose, and Talla drew\./);
    await abrirManeras();
    assert.deepEqual((await tarjetas()).map((x) => x.cual), ["Used in this design: you chose it.", "This is the one your AI had chosen."]);
    assert.deepEqual(await faltantes(page), [], "todo lo de «Cómo encajan» está en el archivo de idiomas");
    await sinEscapes(page, "cómo encajan, en inglés");
    await sinDesborde(page, "cómo encajan, a 390 px");
    await capturar(page, "32-como-encajan-390-en");
    await page.close();
    page = es;
  }
}

await terminar();
