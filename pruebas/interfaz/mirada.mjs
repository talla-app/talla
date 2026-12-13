// La interfaz de Talla en un navegador de verdad: que tu IA mire lo que dibujó, entre las formas y los encajes.
//   node pruebas/interfaz.mjs mirada
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
// ── Que tu IA mire lo que dibujó: después de las formas, y antes de los encajes ──────────────────
// La IA diseña con números y no ve el resultado. Con las formas listas, Talla dibuja el diseño armado en cuatro vistas
// (ui/motor/vistas.js, que revisa pruebas/vistas.mjs) y se lo muestra: lo que ve vuelve a la etapa que lo corrige. Aquí la
// prueba contesta cada etapa y la mirada, en lugar de la vista previa (que no tiene IA y por eso no mira: se prende a mano).
// Se revisa lo que se manda, cada camino (corrige una pieza, vuelve a la idea, no queda mejor, no llega, no cambia nada, se
// salta), que una mirada no se repita, lo que se lee en la espera y en la propuesta, y el inglés a 390 px.
{
  const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
  const op = (n) => [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: n }];
  const banco = (faldon, asiento = 560, nombre = "Banco") => ({ formato: 2, id: "banco-que-se-mira", categoria: "banco", nombre: { es: nombre, en: nombre },
    descripcion: { es: "Un banco.", en: "A bench." }, material: { tipo: "terciado", grueso: 15, plancha: [1220, 2440] }, union: "caja-y-espiga",
    piezas: [{ id: "asiento", cantidad: 1, contorno: rect(asiento, 280), operaciones: op(6) },
      { id: "lateral", cantidad: 2, contorno: rect(280, 420), operaciones: op(6) },
      { id: "faldon", cantidad: 1, contorno: faldon, operaciones: op(4) }],
    ensamble: [{ pieza: "asiento", copia: 0, pos: [0, 0, 420], rot: [0, 0, 0], explota: [0, 0, 200] },
      { pieza: "lateral", copia: 0, pos: [60, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "lateral", copia: 1, pos: [485, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "faldon", copia: 0, pos: [75, 155, 320], rot: [90, 0, 0], explota: [0, 0, -100] }] });
  const BISEL = [["M", 20, 0], ["L", 390, 0], ["L", 410, 20], ["L", 410, 100], ["L", 0, 100], ["L", 0, 20], ["Z"]];
  const bien = banco(rect(410, 100)), biselado = banco(BISEL);
  // Un asiento de 2 m no cabe en la superficie de corte: una idea que llega con algo pendiente.
  const noCabe = banco(rect(410, 100), 2000, "Banco largo");
  const UNA = { dice: "Biselar las esquinas de abajo del faldón", porque: "En la vista 2 el faldón es un rectángulo sin terminar", piezas: ["faldon"] };
  const TODO = { dice: "Subir el faldón 40 mm", porque: "En la vista 3 queda muy abajo", piezas: [], todo: true };
  const contesta = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaPedida(x); window.Talla._pruebas.callar(); }, r);
  const ve = (r) => page.evaluate((x) => { window.Talla._pruebas.callar(); window.Talla.recetaMirada(x); window.Talla._pruebas.callar(); }, r);
  const mira = () => page.evaluate(() => {
    const E = window.Talla._pruebas.E, et = E.etapas;
    return { pedido: { ...window.Talla._pruebas.pedido() }, pensando: E.pensando, mirada: window.Talla._pruebas.mirada(),
      vio: et && et.vio ? { ...et.vio, hoja: (et.vio.hoja || "").length } : null, hechas: et ? et.hechas.length : 0,
      faldon: et && et.hechas[1] ? JSON.stringify(et.hechas[1].receta.piezas[2].contorno) : "",
      asiento: et && et.hechas[1] ? JSON.stringify(et.hechas[1].receta.piezas[0].contorno) : "",
      lateral: et && et.hechas[1] ? JSON.stringify(et.hechas[1].receta.piezas[1].contorno) : "",
      faldonEn: et && et.hechas[1] ? JSON.stringify(et.hechas[1].receta.ensamble[3].pos) : "",
      // Cuántas veces se pidieron las formas después de la última idea (la interfaz guarda solo los últimos pedidos).
      formasTrasIdea: (() => { const ps = window.Talla._pruebas.pedidos(), k = ps.map((x) => x.etapa).lastIndexOf("idea"); return ps.slice(k + 1).filter((x) => x.etapa === "formas").length; })(),
      nombre: et && et.hechas[0] ? et.hechas[0].receta.nombre.es : "",
      lineas: [...document.querySelectorAll(".por-etapa li")].map((li) => li.className + "|" + li.textContent.replace(/\s+/g, " ").trim()),
      salta: document.querySelector("#vistazo-saltar")?.textContent.trim() || "", falla: document.querySelector(".etapa-falla")?.textContent || "" };
  });
  /** Un diseño nuevo desde la mesa, contestado hasta las formas: lo que sigue es la mirada (o los encajes, si no se mira). */
  const hastaLasFormas = async (antes, con = {}) => {
    await page.click("#abrir-nuevo");
    await page.waitForSelector(".mesa .opcion");
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await page.waitForSelector(".de-donde");
    await page.click('[data-con="plancha"]');
    for (let i = 0; i < 2; i++) await page.click("#mesa-sigue");
    await page.fill("#pedido", "Un banco para la entrada");
    await disenar(page);
    await page.evaluate(() => window.Talla._pruebas.callar());
    if (antes) await antes();
    await contesta({ ok: true, etapa: "idea", receta: con.boceto || bien, idea: con.idea || { piezas: [] }, vueltas: 1 });
    await contesta({ ok: true, etapa: "formas", receta: con.formas || bien, vueltas: 1 });
    return mira();
  };
  /** El armado, y el diseño llega como propuesta. Devuelve lo que se ve de la mirada en ella. */
  const hastaLaPropuesta = async () => {
    const v = await mira();
    assert.equal(v.pedido.etapa, "armado", `después de los encajes sigue el armado (${v.falla})`);
    const r = JSON.parse(v.pedido.parcial);
    await contesta({ ok: true, etapa: "armado", vueltas: 1, receta: { ...r,
      armado: [{ paso: 1, texto: { es: "Arma todo.", en: "Assemble everything." }, piezas: r.piezas.map((p) => p.id) }] } });
    await page.waitForSelector(".propuesta", { timeout: 15000 });
    if (await page.locator(".propuesta .vistazo").count()) await page.click(".propuesta .vistazo summary");
    return page.evaluate(() => {
      const b = document.querySelector(".propuesta .vistazo"), img = b && b.querySelector("img");
      return b ? { titulo: b.querySelector("summary").textContent.trim(), texto: b.textContent.replace(/\s+/g, " ").trim(), marcado: !!b.querySelector("b, script, a"),
        ancho: img.naturalWidth, alto: img.naturalHeight, cabe: img.clientWidth <= b.clientWidth, alt: img.alt, hoja: img.src.split(",")[1] } : null;
    });
  };
  const quitar = async () => { await page.click("#quitar"); await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta); };

  page = await abrir("?idioma=es");
  await page.waitForSelector(".ficha h2");

  // Sin IA no hay quién mire: en la vista previa, después de las formas siguen los encajes y el armado.
  let v = await hastaLasFormas();
  assert.equal(v.pedido.etapa, "armado", "la vista previa no tiene IA: no mira");
  assert.ok(!v.vio && !v.mirada, "y no manda ningún dibujo");
  assert.equal(await hastaLaPropuesta(), null, "ni la propuesta dice nada de una mirada");
  await quitar();

  // Con una IA que mira (las pruebas prenden la mirada en la vista previa). 1. Corrige la silueta de una pieza.
  await page.evaluate(() => window.Talla._pruebas.mirar(true));
  v = await hastaLasFormas();
  assert.ok(v.pensando && v.pedido.etapa === "formas" && v.hechas === 2, "con las formas listas, todavía no se piden los encajes");
  assert.match(v.lineas[1], /^ahora\|Las formas.*Tu IA está mirando el dibujo de lo que diseñó\./, "la espera dice que tu IA está mirando su dibujo");
  assert.equal(v.salta, "Sigue sin que lo mire", "y se puede seguir sin esperar la mirada");
  assert.match(await page.textContent(".trabajando, .mesa"), /Talla dibujó el diseño armado, en cuatro vistas, y tu IA lo compara con lo que pediste\. Si ve algo mal, lo corrige antes de seguir\./);
  const m = v.mirada;
  assert.deepEqual([m.accion, m.texto, m.tipo, m.material, m.grueso, m.union], ["recetaMirar", "Un banco para la entrada", "banco", "terciado", "15", "caja-y-espiga"],
    "va lo que pidió la persona y lo elegido, leído del diseño");
  assert.equal(JSON.parse(m.receta).id, "banco-que-se-mira", "va el diseño que dejaron las formas");
  assert.ok(!("fotos" in m), "sin fotos de referencia, no va ninguna");
  assert.deepEqual(Object.keys(m).filter((k) => !["accion", "texto", "tipo", "estilo", "material", "grueso", "union", "receta", "vistas"].includes(k)), [], "y nada más");
  const hoja = Buffer.from(m.vistas, "base64");
  assert.ok(/^[A-Za-z0-9+/]+={0,2}$/.test(m.vistas) && hoja[0] === 0xff && hoja[1] === 0xd8 && hoja[2] === 0xff, "el dibujo va como un JPEG en base64");
  assert.ok(hoja.length > 20 * 1024 && hoja.length <= 450 * 1024, `dentro del tope de una foto (${Math.round(hoja.length / 1024)} KB)`);
  const medidas = await page.evaluate((b) => new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = "data:image/jpeg;base64," + b; }), m.vistas);
  assert.deepEqual(medidas, [1600, 1200], "y es la hoja de cuatro vistas, de 1600 × 1200");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir mientras tu IA mira");
  await sinDesborde(page, "la espera mientras tu IA mira");
  await capturar(page, "39-mirando-el-dibujo");

  // Lo que responde pasa por una lista blanca también aquí: ni una receta, ni otro material, ni un cambio sin su porqué.
  await ve({ ok: true, vueltas: 1, veo: "Se reconoce como un banco, pero <b>el faldón</b> se ve sin terminar.", receta: bien,
    cambios: [{ ...UNA, piezas: ["faldon", "NO VALE", "faldon"], material: { tipo: "mdf", grueso: 15 }, contorno: BISEL },
      { dice: "Cambiar el asiento", piezas: ["asiento"] }, "un texto suelto", { dice: "Hacerlo distinto", porque: "Porque sí" }] });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas", "lo que vio vuelve a las formas");
  assert.deepEqual(JSON.parse(v.pedido.vistazo), [UNA], "con lo que vio y por qué, y nada más");
  assert.equal(JSON.parse(v.pedido.rechazada).id, "banco-que-se-mira", "y con lo que había dibujado, para que corrija solo esa pieza");
  assert.ok(!v.pedido.motivos, "no hay avisos de la app: el diseño no tenía nada pendiente");
  assert.match(v.lineas[1], /^ahora\|Las formas.*Tu IA está corrigiendo lo que vio en el dibujo\./, "la espera dice qué está haciendo");
  assert.equal(v.salta, "", "y ya no se ofrece saltar la mirada");

  await contesta({ ok: true, etapa: "formas", receta: biselado, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `con las formas corregidas, Talla pone los encajes y sigue el armado (${v.falla})`);
  assert.equal(v.faldon, JSON.stringify(BISEL), "queda la forma corregida");
  assert.match(v.lineas[1], /^hecho\|Las formas.*Después miró el dibujo y corrigió 1 cosa\./, "y la espera lo cuenta");
  assert.equal(v.mirada.vistas, m.vistas, "una sola mirada por diseño: lo corregido no se mira de nuevo");
  let p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Tu IA miró el dibujo de este diseño y corrigió 1 cosa", "la propuesta dice que tu IA miró y corrigió");
  assert.match(p.texto, /Lo que dijo al mirarlo: Se reconoce como un banco, pero <b>el faldón<\/b> se ve sin terminar\. Lo que corrigió, y por qué: Biselar las esquinas de abajo del faldón En la vista 2 el faldón es un rectángulo sin terminar El dibujo que miró, antes de corregirlo:/,
    "con lo que dijo, lo que corrigió y por qué");
  assert.ok(!p.marcado, "lo que escribió la IA va como texto, sin marcado");
  assert.deepEqual([p.ancho, p.alto, p.cabe, p.hoja === m.vistas], [1600, 1200, true, true], "y con el dibujo que miró, dentro de la pantalla");
  assert.equal(p.alt, "El diseño dibujado en cuatro vistas: en perspectiva, de frente, de lado y desde arriba");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en lo que vio tu IA");
  await sinEscapes(page, "lo que vio tu IA");
  await sinDesborde(page, "la propuesta con lo que vio tu IA");
  await page.locator(".propuesta .vistazo").scrollIntoViewIfNeeded();
  await capturar(page, "40-lo-que-vio-tu-ia");
  await quitar();

  // 2. Algo es de la idea (mover una pieza): vuelve a la idea, y las formas se hacen de nuevo con lo demás a la vista.
  await hastaLasFormas();
  await ve({ ok: true, vueltas: 1, veo: "El faldón queda muy abajo.", cambios: [TODO, UNA] });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "idea", "lo que es de la idea vuelve a la idea");
  assert.deepEqual(JSON.parse(v.pedido.vistazo), [TODO, UNA], "con todo lo que vio");
  assert.ok(v.pedido.idea, "y con la idea de antes, para que corrija sobre ella");
  assert.match(v.lineas[0], /^ahora\|La idea.*Tu IA está corrigiendo lo que vio en el dibujo\./);
  await contesta({ ok: true, etapa: "idea", receta: banco(rect(410, 100), 560, "Banco corregido"), idea: { piezas: [] }, vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas" && v.nombre === "Banco corregido", "con la idea corregida, las formas se hacen de nuevo");
  assert.deepEqual(JSON.parse(v.pedido.vistazo), [UNA], "y reciben lo que se vio de la forma de una pieza");
  assert.ok(!v.pedido.rechazada, "sin una respuesta anterior: las piezas pueden ser otras");
  await contesta({ ok: true, etapa: "formas", receta: banco(BISEL, 560, "Banco corregido"), vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `y no se mira de nuevo (${v.falla})`);
  assert.match(v.lineas[1], /Después miró el dibujo y corrigió 2 cosas\./);
  p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Tu IA miró el dibujo de este diseño y corrigió 2 cosas");
  await quitar();

  // 2b. Al volver a la idea, las formas que ya estaban bien se conservan (ui/motor/etapas.js: conservar, que revisa
  // pruebas/etapas.mjs). Medido con una IA de verdad: sin esto, mover una pieza hacía dibujar todas de nuevo, y un aro
  // perdió sus esquinas redondeadas. Aquí la idea trae sus piezas, como la manda la IA: sin ellas no hay con qué comparar.
  const ideaDe = (r, frases = {}) => ({ nombre: r.nombre, descripcion: r.descripcion, ensamble: r.ensamble,
    piezas: [["asiento", 1, r.piezas[0].contorno[1][1], 280], ["lateral", 2, 280, 420], ["faldon", 1, 410, 100]]
      .map(([id, cantidad, ancho, alto]) => ({ id, cantidad, ancho, alto, forma: frases[id] || `La forma de ${id}.` })) });
  const mover = (r, pos) => { const x = structuredClone(r); x.ensamble[3].pos = pos; return x; };
  const REDONDO = [["M", 20, 0], ["L", 540, 0], ["Q", 560, 0, 560, 20], ["L", 560, 260], ["Q", 560, 280, 540, 280], ["L", 20, 280], ["Q", 0, 280, 0, 260], ["L", 0, 20], ["Q", 0, 0, 20, 0], ["Z"]];
  const conFormas = (r, formas) => { const x = structuredClone(r); for (const [k, c] of Object.entries(formas)) x.piezas[k].contorno = c; return x; };
  const lindo = conFormas(bien, { 0: REDONDO, 2: BISEL });
  const atras = [75, 100, 320];

  // a) La idea solo mueve una pieza, y la IA no vio nada en la forma de ninguna: no hay nada que dibujar. La etapa la
  // hace Talla, sin pedirle nada a la IA.
  await hastaLasFormas(null, { idea: ideaDe(bien), formas: lindo });
  await ve({ ok: true, vueltas: 1, veo: "El faldón queda muy adelante.", cambios: [TODO] });
  await contesta({ ok: true, etapa: "idea", receta: mover(bien, atras), idea: ideaDe(mover(bien, atras)), vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `si la idea solo mueve una pieza, las formas no se piden de nuevo: sigue el armado (${v.falla})`);
  assert.equal(v.formasTrasIdea, 0, "a la IA no se le pidió ninguna forma");
  assert.deepEqual([v.asiento, v.faldon, v.lateral], [JSON.stringify(REDONDO), JSON.stringify(BISEL), JSON.stringify(rect(280, 420))], "cada pieza conserva la forma que tenía");
  assert.equal(v.faldonEn, JSON.stringify(atras), "y la pieza quedó donde la puso la idea corregida");
  assert.match(v.lineas[1], /^hecho\|Las formas.*La hizo Talla: conservó las formas que ya estaban bien\. Antes, tu IA miró el dibujo y corrigió 1 cosa\.$/, "la espera dice que Talla conservó las formas");
  p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Tu IA miró el dibujo de este diseño y corrigió 1 cosa");
  assert.match(p.texto, /Al corregir, Talla conservó la forma de 3 piezas que ya estaban bien: tu IA no las dibujó de nuevo\./, "y la propuesta también");
  assert.match(await page.textContent(".propuesta"), /Las formas: la hizo Talla\./, "en «Se hizo en 4 etapas», las formas son de Talla");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir con las formas conservadas");
  await quitar();

  // b) La IA vio algo en la forma de una pieza, y además hay que mover otra: a la IA va lo que había dibujado, con las
  // formas en su lugar, y corrige solo esa pieza. Las otras dos no se dibujan de nuevo.
  await hastaLasFormas(null, { idea: ideaDe(bien), formas: conFormas(bien, { 0: REDONDO }) });
  await ve({ ok: true, vueltas: 1, veo: "El faldón queda muy adelante y se ve sin terminar.", cambios: [TODO, UNA] });
  await contesta({ ok: true, etapa: "idea", receta: mover(bien, atras), idea: ideaDe(mover(bien, atras)), vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas", "con algo que corregir en una pieza, las formas van a la IA");
  assert.equal(v.formasTrasIdea, 1, "una vez");
  let rechazada = JSON.parse(v.pedido.rechazada);
  assert.deepEqual(rechazada.piezas.map((x) => JSON.stringify(x.contorno)), [JSON.stringify(REDONDO), JSON.stringify(rect(280, 420)), JSON.stringify(rect(410, 100))],
    "con las formas que ya tenía cada pieza, como su respuesta anterior");
  assert.equal(JSON.stringify(rechazada.ensamble[3].pos), JSON.stringify(atras), "puestas sobre la idea corregida");
  assert.deepEqual(JSON.parse(v.pedido.vistazo), [UNA], "con lo que vio en esa pieza");
  assert.ok(!v.pedido.motivos, "y sin avisos: ninguna pieza quedó sin su forma");
  assert.match(v.lineas[1], /^ahora\|Las formas.*Talla conservó la forma de 2 piezas que ya estaban bien, y tu IA dibuja solo lo demás\./, "la espera dice qué se conservó");
  await contesta({ ok: true, etapa: "formas", receta: conFormas(mover(bien, atras), { 0: REDONDO, 2: BISEL }), vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `y sigue (${v.falla})`);
  assert.match(v.lineas[1], /^hecho\|Las formas.*La hizo tu IA en \d+:\d\d\. Después miró el dibujo y corrigió 2 cosas\. Talla conservó la forma de 2 piezas que ya estaban bien\.$/);
  p = await hastaLaPropuesta();
  assert.match(p.texto, /Al corregir, Talla conservó la forma de 2 piezas que ya estaban bien: tu IA no las dibujó de nuevo\./);
  await quitar();

  // c) La idea cambia la medida de una pieza: esa se dibuja de nuevo, desde su rectángulo, y la app se lo dice a la IA.
  const ancho = banco(rect(410, 100), 600);
  await hastaLasFormas(null, { idea: ideaDe(bien), formas: lindo });
  await ve({ ok: true, vueltas: 1, veo: "El asiento se ve corto.", cambios: [{ ...TODO, dice: "Alargar el asiento a 600 mm", porque: "En la vista 2 casi no vuela sobre los laterales" }] });
  await contesta({ ok: true, etapa: "idea", receta: ancho, idea: ideaDe(ancho), vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas", "una pieza que cambió de medida se dibuja de nuevo");
  rechazada = JSON.parse(v.pedido.rechazada);
  assert.deepEqual(rechazada.piezas.map((x) => JSON.stringify(x.contorno)), [JSON.stringify(rect(600, 280)), JSON.stringify(rect(280, 420)), JSON.stringify(BISEL)],
    "va como su rectángulo nuevo, y las otras con la forma que tenían");
  assert.deepEqual(JSON.parse(v.pedido.motivos), ["asiento: todavía es su rectángulo de 600 × 280 mm. Dibuja su forma, como dice la idea."], "la app dice cuál falta dibujar");
  assert.ok(!v.pedido.vistazo, "sin nada visto en la forma de una pieza, no va ningún «vistazo»");
  await contesta({ ok: true, etapa: "formas", receta: conFormas(ancho, { 2: BISEL }), vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `y sigue (${v.falla})`);
  assert.match(v.lineas[1], /Talla conservó la forma de 2 piezas que ya estaban bien\.$/);
  await hastaLaPropuesta();
  await quitar();

  // d) Lo conservado no pasa una revisión (el faldón se movió a donde el lateral tiene un arco: quedó sin apoyo): la etapa
  // va entera a la IA, como antes, y nadie dice que se conservó algo.
  const ARCO_ARRIBA = [["M", 0, 0], ["L", 280, 0], ["L", 280, 420], ["L", 210, 420], ["Q", 140, 310, 70, 420], ["L", 0, 420], ["Z"]];
  const adelante = mover(bien, [75, 40, 320]);
  await hastaLasFormas(null, { boceto: adelante, idea: ideaDe(adelante), formas: conFormas(adelante, { 1: ARCO_ARRIBA }) });
  v = await mira();
  assert.ok(v.vio && v.vio.estado === "mira", `el banco con el faldón adelante llega a la mirada (${v.falla} ${v.pedido.motivos || ""})`);
  await ve({ ok: true, vueltas: 1, veo: "El faldón queda muy adelante.", cambios: [{ ...TODO, dice: "Mover el faldón al centro", porque: "En la vista 4 está pegado al borde" }] });
  await contesta({ ok: true, etapa: "idea", receta: bien, idea: ideaDe(bien), vueltas: 1 });
  v = await mira();
  assert.ok(v.pensando && v.pedido.etapa === "formas" && v.formasTrasIdea === 1, `si lo conservado no pasa las revisiones, las formas van a la IA (${v.pedido.etapa} ${v.falla})`);
  assert.equal(JSON.stringify(JSON.parse(v.pedido.parcial).ensamble[3].pos), JSON.stringify([75, 155, 320]), "sobre la idea corregida");
  assert.ok(!v.pedido.rechazada && !v.pedido.motivos, "enteras, como la primera vez");
  assert.ok(!/conservó/.test(v.lineas[1]), "y la espera no dice que se conservó algo");
  await contesta({ ok: true, etapa: "formas", receta: bien, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `y sigue (${v.falla})`);
  assert.ok(!/conservó/.test(v.lineas[1]), "tampoco después");
  p = await hastaLaPropuesta();
  assert.ok(!/conservó/.test(p.texto), "ni en la propuesta");
  await quitar();

  // 3. La idea corregida llega con algo pendiente: queda el diseño de antes, con sus formas, y sigue. No se detiene.
  await hastaLasFormas();
  await ve({ ok: true, vueltas: 1, veo: "El faldón queda muy abajo.", cambios: [TODO] });
  await contesta({ ok: true, etapa: "idea", receta: noCabe, idea: { piezas: [] }, vueltas: 1 });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", `una corrección que no queda mejor no detiene el diseño (${v.falla})`);
  assert.deepEqual([v.nombre, v.faldon, v.vio.corrigio], ["Banco", JSON.stringify(rect(410, 100)), false], "queda la idea de antes, con las formas que ya tenía");
  assert.match(v.lineas[1], /Después miró el dibujo y vio 1 cosa, pero la corrección no llegó mejor: quedó como estaba\./, "y la espera lo dice");
  p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Tu IA miró el dibujo de este diseño y vio 1 cosa que no quedó corregida");
  assert.match(p.texto, /Lo que vio, y por qué: Subir el faldón 40 mm En la vista 3 queda muy abajo El dibujo que miró:/, "la propuesta dice qué vio, aunque no quedó corregido");
  await quitar();

  // 4. La corrección no llega (la IA se cortó): queda lo que había, y sigue.
  await hastaLasFormas();
  await ve({ ok: true, vueltas: 1, veo: "El faldón se ve sin terminar.", cambios: [UNA] });
  await contesta({ ok: false, etapa: "formas", error: "Tu IA no respondió a tiempo.", codigo: "tiempo" });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", "si la corrección no llega, el diseño sigue con lo que había");
  assert.deepEqual([v.falla, v.faldon, v.vio.corrigio], ["", JSON.stringify(rect(410, 100)), false]);
  await hastaLaPropuesta();
  await quitar();

  // 5. La mirada no llega, o llega algo que no se lee: el diseño sigue como estaba, y la propuesta no inventa nada.
  for (const mala of [{ ok: false, error: "Tu IA no respondió a tiempo.", codigo: "tiempo" }, { ok: true, cambios: [UNA] }, null]) {
    await hastaLasFormas();
    await ve(mala);
    v = await mira();
    assert.equal(v.pedido.etapa, "armado", `sin mirada, el diseño sigue (${JSON.stringify(mala)})`);
    assert.match(v.lineas[1], /^hecho\|Las formas.*No alcanzó a mirar el dibujo\./, "y la espera lo dice");
    assert.equal(await hastaLaPropuesta(), null, "la propuesta no dice nada de una mirada que no hubo");
    await quitar();
  }

  // 6. Mira y no le cambia nada: también se dice, con el dibujo que miró.
  await hastaLasFormas();
  await ve({ ok: true, vueltas: 1, veo: "Se ve como un banco: un asiento, dos laterales y un faldón.", cambios: [] });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", "si se ve bien, sigue sin corregir nada");
  assert.match(v.lineas[1], /Después miró el dibujo y no le cambió nada\./);
  p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Tu IA miró el dibujo de este diseño y no le cambió nada");
  assert.match(p.texto, /Lo que dijo al mirarlo: Se ve como un banco: un asiento, dos laterales y un faldón\. El dibujo que miró:/);
  assert.ok(!/Lo que corrigió|Lo que vio, y por qué/.test(p.texto), "sin una lista de cambios vacía");
  await quitar();

  // 7. «Sigue sin que lo mire»: el diseño sigue al tiro, y la mirada que llega después no cambia nada.
  await hastaLasFormas();
  await page.evaluate(() => { document.querySelector("#vistazo-saltar").click(); window.Talla._pruebas.callar(); });
  v = await mira();
  assert.equal(v.pedido.etapa, "armado", "saltar la mirada sigue con los encajes y el armado");
  await ve({ ok: true, vueltas: 1, veo: "Llegó tarde.", cambios: [UNA] });
  v = await mira();
  assert.deepEqual([v.pedido.etapa, v.vio.estado, v.faldon], ["armado", "saltada", JSON.stringify(rect(410, 100))], "una mirada que llega tarde no se usa");
  assert.ok(!/miró el dibujo/.test(v.lineas[1]), "y la espera no dice que miró");
  assert.equal(await hastaLaPropuesta(), null);
  await quitar();

  // 8. Con fotos de referencia: van con la hoja las que caben (la pieza «ia» acepta 4 imágenes), en su orden.
  const fotos = [1, 2, 3, 4].map((n) => Buffer.from(`foto de referencia ${n}`).toString("base64").replace(/=+$/, ""));
  v = await hastaLasFormas(() => page.evaluate((f) => { window.Talla._pruebas.E.etapas.datos.fotos = f; }, fotos.join(",")));
  assert.equal(v.mirada.fotos, fotos.slice(0, 3).join(","), "con la hoja van las tres primeras fotos de referencia");
  await ve({ ok: true, vueltas: 1, veo: "Se parece a la referencia.", cambios: [] });
  await hastaLaPropuesta();
  await quitar();

  // 9. Una IA que no mira imágenes (Gemini): no se le manda nada, y el diseño sigue.
  const antes = (await mira()).mirada;
  await page.evaluate(() => { window.Talla._pruebas.E.config.ia = "gemini"; });
  v = await hastaLasFormas();
  assert.equal(v.pedido.etapa, "armado", "Gemini no mira imágenes: no hay mirada");
  assert.ok(!v.vio && v.mirada.vistas === antes.vistas, "y no se le manda ningún dibujo");
  await hastaLaPropuesta();
  await quitar();
  await page.close();

  // En inglés y en un celular: la espera y la propuesta, traducidas y sin salirse a lo ancho.
  page = await abrir("?idioma=en", 390);
  await page.waitForSelector(".ficha h2");
  await page.evaluate(() => window.Talla._pruebas.mirar(true));
  v = await hastaLasFormas();
  assert.match(v.lineas[1], /^ahora\|.*Your AI is looking at the drawing of what it designed\./, "la mirada, en inglés");
  assert.equal(v.salta, "Go on without the look");
  assert.match(await page.textContent(".trabajando, .mesa"), /Talla drew the assembled design, in four views, and your AI compares it with what you asked for\./);
  assert.deepEqual(await faltantes(page), [], "textos sin traducir mientras tu IA mira, en inglés");
  await sinDesborde(page, "la espera de la mirada a 390 px");
  await ve({ ok: true, vueltas: 1, veo: "It reads as a bench, but the apron looks unfinished.", cambios: [{ ...UNA, dice: "Chamfer the lower corners of the apron", porque: "In view 2 the apron is a plain rectangle" }] });
  v = await mira();
  assert.match(v.lineas[1], /Your AI is correcting what it saw in the drawing\./);
  await contesta({ ok: true, etapa: "formas", receta: biselado, vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[1], /Then it looked at the drawing and corrected 1 thing\./);
  p = await hastaLaPropuesta();
  assert.equal(p.titulo, "Your AI looked at the drawing of this design and corrected 1 thing");
  assert.match(p.texto, /What it said when it looked: It reads as a bench, but the apron looks unfinished\. What it corrected, and why: Chamfer the lower corners of the apron In view 2 the apron is a plain rectangle The drawing it looked at, before correcting it:/);
  assert.equal(p.alt, "The design drawn in four views: in perspective, from the front, from the side and from above");
  assert.ok(p.cabe, "el dibujo cabe en la pantalla de un celular");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en lo que vio tu IA, en inglés");
  await sinEscapes(page, "lo que vio tu IA, en inglés");
  await sinDesborde(page, "lo que vio tu IA a 390 px");
  await page.locator(".propuesta .vistazo").scrollIntoViewIfNeeded();
  await capturar(page, "41-lo-que-vio-390-en");
  await quitar();
  // Las formas conservadas, en inglés: la espera, mientras tu IA dibuja lo demás y cuando la etapa la hace Talla.
  await hastaLasFormas(null, { idea: ideaDe(bien), formas: bien });
  await ve({ ok: true, vueltas: 1, veo: "The apron sits too far forward.", cambios: [{ ...TODO, dice: "Move the apron back", porque: "In view 4 it touches the edge" }, UNA] });
  await contesta({ ok: true, etapa: "idea", receta: mover(bien, atras), idea: ideaDe(mover(bien, atras)), vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[1], /Talla kept the shape of 2 parts that were already right, and your AI draws only the rest\./, "lo conservado, en inglés");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir mientras tu IA dibuja lo demás, en inglés");
  await sinDesborde(page, "la espera con formas conservadas a 390 px");
  await contesta({ ok: true, etapa: "formas", receta: conFormas(mover(bien, atras), { 2: BISEL }), vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[1], /Then it looked at the drawing and corrected 2 things\. Talla kept the shape of 2 parts that were already right\.$/);
  p = await hastaLaPropuesta();
  assert.match(p.texto, /While correcting, Talla kept the shape of 2 parts that were already right: your AI did not draw them again\./);
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en la propuesta con formas conservadas, en inglés");
  await sinDesborde(page, "la propuesta con formas conservadas a 390 px");
  await quitar();
  await hastaLasFormas(null, { idea: ideaDe(bien), formas: bien });
  await ve({ ok: true, vueltas: 1, veo: "The apron sits too far forward.", cambios: [{ ...TODO, dice: "Move the apron back", porque: "In view 4 it touches the edge" }] });
  await contesta({ ok: true, etapa: "idea", receta: mover(bien, atras), idea: ideaDe(mover(bien, atras)), vueltas: 1 });
  v = await mira();
  assert.match(v.lineas[1], /Talla did it: it kept the shapes that were already right\. Before that, your AI looked at the drawing and corrected 1 thing\.$/, "la etapa que hizo Talla, en inglés");
  p = await hastaLaPropuesta();
  assert.match(p.texto, /While correcting, Talla kept the shape of 3 parts that were already right: your AI did not draw them again\./);
  assert.deepEqual(await faltantes(page), [], "textos sin traducir con las formas que conservó Talla, en inglés");
  await page.close();
}

await terminar();
