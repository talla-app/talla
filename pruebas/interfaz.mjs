// La interfaz de Talla en un navegador de verdad (Chromium con Playwright), servida con la misma CSP que la app y con los
// datos ficticios de ui/demo.json. Revisa: sin errores de JavaScript ni violaciones de la CSP; el primer uso parte por el idioma,
// solo en la pantalla; después, todo traducido al inglés (ningún texto sin traducir); elegir un proyecto de punta a punta;
// Ajustes; y nada se sale a 390 px. Con CAPTURAS=<carpeta> guarda capturas para mirarlas a ojo (en GitHub quedan como artefacto).
//   PLAYWRIGHT=/ruta/a/node_modules/playwright node pruebas/interfaz.mjs
// El 3D no se revisa aquí (un Chromium sin tarjeta puede no tener WebGL): la app avisa y la ficha igual funciona. El motor tiene
// sus propias pruebas, sin navegador, en pruebas/motor.mjs y pruebas/recetas.mjs.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const UI = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "ui");
const CAPTURAS = process.env.CAPTURAS || "";
const APP = "Talla";

const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'";
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const servidor = http.createServer((q, r) => {
  const ruta = path.normalize(path.join(UI, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/+/, "") || "index.html"));
  if (!ruta.startsWith(UI + path.sep) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TIPOS[path.extname(ruta)] || "application/octet-stream", "Content-Security-Policy": CSP });
  fs.createReadStream(ruta).pipe(r);
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${servidor.address().port}/index.html`;

const navegador = await chromium.launch();
const errores = [];
async function abrir(consulta, ancho = 1280) {
  const page = await navegador.newPage({ viewport: { width: ancho, height: 800 } });
  page.on("pageerror", (e) => errores.push(`${consulta}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errores.push(`${consulta}: ${m.text()}`); });
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective}`)));
  await page.goto(BASE + consulta);
  return page;
}
const capturar = async (page, nombre) => { if (CAPTURAS) { await page.waitForTimeout(400); fs.mkdirSync(CAPTURAS, { recursive: true }); await page.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`) }); } };
const faltantes = (page) => page.evaluate((app) => [...window[app]._pruebas.faltantes], APP);
/** Nada en pantalla se escapó dos veces: una comilla que se lee «&#39;» (en inglés, «the other&#39;s slot»). */
const sinEscapes = async (page, donde) => {
  const texto = await page.evaluate(() => document.body.innerText);
  const visto = texto.match(/.{0,30}&(#\d+|amp|lt|gt|quot);.{0,10}/);
  assert.equal(visto, null, `texto escapado dos veces en ${donde}: «${visto && visto[0]}»`);
};
// «Diséñalo» en la mesa: primero tu IA pregunta lo que le falta (en la vista previa, dos preguntas de ejemplo), y aquí se
// sigue sin responder. Las preguntas se prueban aparte, en la mesa.
const disenar = async (p) => {
  await p.click("#disenar");
  await p.waitForSelector("#preguntas-sigue");
  await p.click("#preguntas-saltar");
};
// Un diseño nuevo desde la mesa: en la vista previa llega un ejemplo, como propuesta y sin nada pendiente.
const nuevoDeEjemplo = async (p, texto) => {
  await p.click("#abrir-nuevo");
  await p.waitForSelector(".mesa .opcion");
  for (let i = 0; i < 4; i++) await p.click("#mesa-sigue");
  await p.fill("#pedido", texto);
  await disenar(p);
  await p.waitForSelector(".propuesta", { timeout: 15000 });
  await p.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
};
const sinDesborde = async (page, donde) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${donde}: se sale a lo ancho`);

// 1. Primer uso: el idioma va primero y solo (nada de la app detrás).
let page = await abrir("?bienvenida");
await page.waitForSelector(".opciones-idioma");
assert.equal(await page.locator(".barra").count(), 0, "detrás del idioma no se pinta la app");
await capturar(page, "1-idioma");
await page.click('[data-bv-idioma="en"]');
await page.waitForSelector(".pieza-bv:not(.pieza-bv-idioma)");
await capturar(page, "2-bienvenida-en");
for (let i = 0; i < 10 && await page.locator(".pieza-bv [data-bv-ir].pz-principal").count(); i++) {
  await page.click(".pieza-bv [data-bv-ir].pz-principal");
}
await page.click(".pieza-bv [data-bv-fin]:not([data-bv-fin=despues])");
await page.waitForSelector(".receta");

// 2. Elegir un proyecto de punta a punta (en la vista previa responde simular(), como lo haría la app).
assert.equal(await page.locator(".receta").count(), 5, "los cinco proyectos de ejemplo");
assert.match(await page.textContent(".ficha h2"), /Nordic bench/, "el primer proyecto se abre solo");
await page.click('[data-receta="caja-sin-tornillos"]');   // cambiar de proyecto vuelve a pedir la receta
await page.waitForFunction(() => /Screwless box/.test(document.querySelector(".ficha h2").textContent));
await page.waitForSelector(".armado li");
assert.match(await page.textContent(".ficha"), /15 mm thick/, "la ficha dice el grueso del material");
// El encuadre: la caja del conjunto tiene que ser la del mueble de verdad, no una inflada. La caja de 20×15×10 cm mide
// 200×150×100 mm más el grueso de sus paredes. Con esto se cae una escena inflada, que deja el proyecto chico en pantalla.
const caja = await page.evaluate((app) => { const v = window[app]._pruebas.visor(); return v && v.estado().caja; }, APP);
if (caja) {
  const [ancho, fondo, alto] = [caja[3] - caja[0], caja[4] - caja[1], caja[5] - caja[2]];
  assert.ok(ancho > 190 && ancho < 260, `la caja mide ${ancho.toFixed(0)} mm de ancho, debería andar en 200`);
  assert.ok(fondo > 140 && fondo < 210, `la caja mide ${fondo.toFixed(0)} mm de fondo, debería andar en 150`);
  assert.ok(alto > 90 && alto < 150, `la caja mide ${alto.toFixed(0)} mm de alto, debería andar en 100`);
} else {
  console.log("  (este Chromium no tiene WebGL: no reviso el encuadre)");
}

await page.click("#explotar");
assert.equal(await page.getAttribute("#explotar", "aria-pressed"), "true", "«Abrir en el aire» queda apretado");
await page.click("#alambre");
assert.equal(await page.getAttribute("#alambre", "aria-pressed"), "true", "«Bosquejo» queda apretado");
await capturar(page, "3-principal-en");
await page.click("#abrir-ajustes");
await page.waitForSelector("[role=dialog]");
await capturar(page, "4-ajustes-en");
assert.deepEqual(await faltantes(page), [], "textos sin traducir al inglés (súmalos a ui/idiomas/en.json)");
await sinEscapes(page, "la pantalla principal y Ajustes, en inglés");

// 3. En español, sin la bienvenida (ya hecha en demo.json), y a lo ancho de un celular.
page = await abrir("?idioma=es", 390);
await page.waitForSelector(".armado li");
assert.match(await page.textContent(".ficha"), /15 mm/, "la ficha se llena sola con el primer proyecto");
await sinDesborde(page, "inicio a 390 px");
await capturar(page, "5-inicio-390");
await page.click("#abrir-ajustes");
await page.waitForSelector("[role=dialog]");
await sinDesborde(page, "Ajustes a 390 px");
await capturar(page, "6-ajustes-390");

// 4. Conversar con la IA sobre el diseño que se mira. La vista previa responde como lo haría la app (simular() en
//    ui/app.js): una respuesta de ejemplo que propone quitar una copia de una pieza. Lo que se revisa: una pregunta nunca
//    cambia el diseño; un cambio se hace solo con un sí, toca solo la pieza que nombra y se deshace con un paso.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const charla = () => page.evaluate(() => window.Talla._pruebas.charla());
const preguntar = async (texto) => {
  const n = ((await charla()) || { turnos: [] }).turnos.length;
  await page.fill("#charla-texto", texto);
  await page.click("#charla-preguntar");
  await page.waitForFunction((k) => { const P = window.Talla._pruebas; return !P.E.charlando && P.charla().turnos.length === k + 2; }, n);
};
const antes = await page.textContent(".ficha h2");
const original = await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta));
assert.equal(await page.locator("#pedido").count(), 0, "con un diseño a la vista no hay un cuadro que lo rehaga entero: se conversa");
// Dos preguntas seguidas. Antes, dos preguntas en el cuadro de corrección rehicieron el diseño entero.
await page.fill("#charla-texto", "¿Cómo se sostiene el asiento? <b>¿y esto?</b>");
await page.click("#charla-preguntar");
assert.match(await page.textContent(".charla-espera"), /Está pensando\. El diseño no cambia\./, "mientras espera, dice que el diseño no cambia");
assert.ok(await page.locator("#charla-preguntar").isDisabled(), "y no se manda otra pregunta encima");
await page.waitForFunction(() => !window.Talla._pruebas.E.charlando);
await preguntar("¿Y si le saco un lateral?");
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "una pregunta no cambia el diseño");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.propuesta), null, "ni deja una propuesta");
assert.equal(await page.locator(".charla b").count(), 0, "lo que escribe la persona se muestra como texto");
assert.match(await page.textContent(".charla"), /<b>¿y esto\?<\/b>/, "tal cual lo escribió");
let ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(ultima.accion, "recetaConversar");
assert.equal(JSON.parse(ultima.charla).length, 2, "la segunda pregunta lleva lo conversado");
assert.equal(ultima.piezas, undefined, "sin elegir una pieza, se pregunta por el diseño entero");
assert.equal(await page.locator("#charla-si").count(), 1, "solo la última respuesta se puede aceptar");
await page.click("#charla-no");
assert.equal(await page.locator("#charla-si").count(), 0, "con un no, los cambios quedan anotados y no se hacen");
assert.match(await page.textContent(".charla"), /No quisiste hacer estos cambios/);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "y el diseño sigue igual");
// Varias piezas elegidas en la lista quedan encendidas en el 3D y van juntas con la pregunta: las patas de un banco son
// varias piezas. Tocar una elegida la suelta.
await page.click('[data-charla-pieza="lateral"]');
await page.click('[data-charla-pieza="faldon"]');
assert.equal(await page.getAttribute('[data-charla-pieza="lateral"]', "aria-pressed"), "true");
assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "true", "se eligen varias a la vez");
assert.equal(await page.getAttribute('[data-charla-pieza=""]', "aria-pressed"), "false");
// Sin WebGL (un Chromium sin tarjeta) no hay 3D: la lista basta, y lo del 3D se revisa solo si hay visor.
const conVisor = await page.evaluate(() => !!window.Talla._pruebas.visor());
if (conVisor) assert.deepEqual(await page.evaluate(() => window.Talla._pruebas.visor().estado().fijo), ["lateral", "faldon"], "las elegidas quedan encendidas en el 3D");
await preguntar("¿Aguantan juntas?");
ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.deepEqual(JSON.parse(ultima.piezas), [{ pieza: "lateral" }, { pieza: "faldon" }], "las elegidas van juntas con la pregunta");
assert.match(await page.textContent(".charla"), /Tú, sobre «lateral», «faldon»/);
await page.click("#charla-no");
await page.click('[data-charla-pieza="faldon"]');
assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "false", "tocar una elegida la suelta");
await preguntar("¿Por qué hay dos?");
ultima = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.deepEqual(JSON.parse(ultima.piezas), [{ pieza: "lateral" }], "la pieza elegida va con la pregunta");
assert.match(await page.textContent(".charla"), /Tú, sobre «lateral»/);
assert.match(await page.textContent(".charla-cambios.abierto"), /Por qué: Es un ejemplo/, "cada cambio dice por qué");
assert.match(await page.textContent(".charla-cambios.abierto"), /¿Quieres hacer estos cambios\?[\s\S]*Quitar una copia de «lateral»[\s\S]*Toca: lateral/,
  "la pregunta dice qué piezas toca cada cambio");
// Marcar o desmarcar redibuja la conversación: la casilla se busca de nuevo cada vez.
await page.click('[data-cambio="0"]');
await page.waitForFunction(() => document.querySelector("#charla-si").disabled);
assert.equal(await page.isChecked('[data-cambio="0"]'), false, "sin ningún cambio marcado no hay nada que hacer");
await page.click('[data-cambio="0"]');
await page.waitForFunction(() => !document.querySelector("#charla-si").disabled);
await page.click("#charla-si");
await page.waitForSelector(".propuesta");
await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
const hecho = await page.evaluate(() => window.Talla._pruebas.E.propuesta);
const o = JSON.parse(original);
assert.deepEqual(hecho.piezas.filter((x) => JSON.stringify(x) !== JSON.stringify(o.piezas.find((y) => y.id === x.id))).map((x) => x.id), ["lateral"],
  "el cambio toca solo la pieza que nombra");
assert.deepEqual(hecho.ensamble.filter((e) => e.pieza !== "lateral"), o.ensamble.filter((e) => e.pieza !== "lateral"), "y las demás quedan donde estaban");
assert.equal(JSON.parse((await page.evaluate(() => window.Talla._pruebas.ultimaCharla())).cambios).length, 1, "va solo el cambio marcado");
assert.equal((await page.textContent("#quitar")).trim(), "Deshaz el último cambio", "un cambio al mismo diseño se deshace");
assert.match(await page.textContent(".charla"), /Le pediste que hiciera estos cambios:[\s\S]*Están a la vista/, "la conversación cuenta que se hizo");
await capturar(page, "7-propuesta-es");
// Un segundo cambio encima: se deshacen de a uno, y la conversación sigue ahí.
await page.click('[data-charla-pieza=""]');
assert.equal(await page.getAttribute('[data-charla-pieza="lateral"]', "aria-pressed"), "false", "«El diseño entero» las suelta todas");
await preguntar("¿Algo más?");
await page.click("#charla-si");
await page.waitForFunction(() => window.Talla._pruebas.E.pila.length === 2 && !window.Talla._pruebas.E.pensando);
await page.click("#quitar");
await page.waitForFunction(() => window.Talla._pruebas.E.pila.length === 1);
assert.ok(await page.$(".propuesta"), "deshacer una vez deja el cambio anterior a la vista");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await page.$(".propuesta"), null, "deshacer todo saca la barra de la propuesta");
assert.equal(await page.textContent(".ficha h2"), antes, "y vuelve el proyecto que se miraba antes");
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "igual que antes de conversar");
assert.equal((await charla()).turnos.length, 10, "y la conversación sigue ahí");
// Un cambio que llega con algo pendiente que el diseño no tenía vuelve solo a la IA, una vez, con el porqué y sobre el
// mismo diseño de antes. Pasó con Claude de verdad: tres agujeros para colgar una lámpara se leyeron como cajas sin espiga.
await preguntar("¿Y los faldones?");
await page.evaluate(() => { document.getElementById("charla-si").click(); window.Talla._pruebas.callar(); });
const pedidoCambio = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(pedidoCambio.accion, "recetaCambiar");
const conCaja = await page.evaluate(() => {
  const r = structuredClone(window.Talla._pruebas.E.receta), p = r.piezas.find((x) => x.id === "asiento");
  const b = TallaGeo.caja(TallaGeo.leerContorno(p.contorno)), x = b.x + b.ancho / 2, y = b.y + b.alto / 2, g = r.material.grueso;
  p.huecos = [...(p.huecos || []), [["M", x - g / 2, y - g / 2], ["L", x + g / 2, y - g / 2], ["L", x + g / 2, y + g / 2], ["L", x - g / 2, y + g / 2], ["Z"]]];
  return r;
});
await page.evaluate((r) => window.Talla.recetaCambiada({ ok: true, receta: r, tocadas: ["asiento"] }), conCaja);
const segunda = await page.evaluate(() => ({ ...window.Talla._pruebas.ultimaCharla(), pensando: window.Talla._pruebas.E.pensando,
  ocupada: document.querySelector(".ocupada")?.textContent || "" }));
assert.ok(segunda.pensando && segunda.accion === "recetaCambiar", "el cambio con una caja sin espiga vuelve solo a la IA");
assert.equal(segunda.receta, pedidoCambio.receta, "sobre el mismo diseño de antes de los cambios");
assert.equal(segunda.cambios, pedidoCambio.cambios, "con los mismos cambios");
assert.ok(JSON.parse(segunda.motivos).some((m) => /asiento.*no recibe ninguna espiga/.test(m)), `con el porqué: ${segunda.motivos}`);
assert.equal(JSON.parse(segunda.rechazada).piezas.find((x) => x.id === "asiento").huecos.length, conCaja.piezas.find((x) => x.id === "asiento").huecos.length,
  "y con lo que mandó la IA");
assert.match(segunda.ocupada, /Tu IA está corrigiendo los cambios/, "la espera lo dice");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.propuesta), null, "mientras tanto, el diseño no cambia");
// La segunda vuelta no llega: queda la primera, con lo que le falta. Un cambio que costó minutos no se bota.
await page.evaluate(() => window.Talla.recetaCambiada({ ok: false, error: "Claude se demoró demasiado en responder." }));
await page.waitForSelector(".propuesta.con-falta");
assert.match(await page.textContent(".propuesta"), /asiento.*no recibe ninguna espiga/, "queda la primera vuelta, con lo que le falta");
await page.waitForFunction(() => /no alcanzó a corregir los cambios/.test(document.getElementById("toast").textContent));
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "y se deshace con un paso");
// Tu IA puede proponer otro material, con su razón. Si no está en el taller, el cambio no se marca hasta que la persona dice
// si lo va a comprar. «No lo tengo» no le pide nada a la IA: va con la próxima pregunta.
const tengoAntes = await page.evaluate(() => {
  const E = window.Talla._pruebas.E, antes = E.tengo;
  E.tengo = [{ que: "tabla", material: "mdf", grueso: 15, ancho: 600, largo: 900, cantidad: 2 }];
  return antes;
});
const otroMaterial = { ok: true, respuesta: "En terciado aguanta más.", cambios: [{ dice: "Hacerlo de terciado de 12 mm",
  porque: "El terciado aguanta más que el MDF en las patas.", piezas: [], todo: true, material: { tipo: "terciado", grueso: 12 } }] };
const conMaterial = async (texto) => {
  await page.fill("#charla-texto", texto);
  await page.evaluate(() => { document.getElementById("charla-preguntar").click(); window.Talla._pruebas.callar(); });
  const pedido = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
  await page.evaluate((x) => window.Talla.recetaConversada(x), otroMaterial);
  await page.waitForSelector("[data-compra]");
  return pedido;
};
let pedidoMaterial = await conMaterial("¿Aguanta en MDF?");
assert.equal(JSON.parse(pedidoMaterial.tengo)[0].material, "mdf", "la pregunta lleva lo que hay en el taller");
assert.match(await page.textContent(".charla-cambios.abierto"),
  /Hacerlo de terciado de 12 mm[\s\S]*Rehace el diseño entero[\s\S]*Por qué: El terciado aguanta más[\s\S]*No lo tienes en el taller/);
assert.ok(await page.locator('[data-cambio="0"]').isDisabled(), "sin decir si lo compras, ese cambio no se marca");
assert.ok(await page.locator("#charla-si").isDisabled());
await page.click("[data-no-tengo]");
assert.equal(await page.evaluate(() => document.activeElement.id), "charla-texto", "«No lo tengo» deja el cursor para preguntar por otro camino");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.charlando), null, "y no le pide nada a la IA");
assert.match(await page.textContent(".charla-cambios.abierto"), /No lo tienes: tu IA lo sabrá/);
pedidoMaterial = await conMaterial("¿Y con otra cosa?");
assert.equal(JSON.parse(pedidoMaterial.charla).at(-1).cambios[0].tengo, "no", "tu IA sabe que no lo tienes");
await page.click("[data-compra]");
assert.ok(await page.isChecked('[data-cambio="0"]'), "«Lo voy a comprar» marca el cambio");
assert.match(await page.textContent(".charla-cambios.abierto"), /Lo vas a comprar/);
await page.evaluate(() => { document.getElementById("charla-si").click(); window.Talla._pruebas.callar(); });
const pideMaterial = await page.evaluate(() => window.Talla._pruebas.ultimaCharla());
assert.equal(pideMaterial.accion, "recetaCambiar");
assert.deepEqual([pideMaterial.material, pideMaterial.grueso], ["terciado", "12"], "el cambio se pide con el material nuevo");
assert.ok(pideMaterial.fresa, "y con la fresa que elige Talla para ese material");
assert.deepEqual(JSON.parse(pideMaterial.cambios)[0].material, { tipo: "terciado", grueso: 12 });
await page.evaluate(() => window.Talla.recetaCambiada({ ok: false, error: "Claude se demoró demasiado en responder." }));
await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
await page.evaluate((t) => { window.Talla._pruebas.E.tengo = t; }, tengoAntes);
assert.equal(await page.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta)), original, "un cambio que no llegó no toca el diseño");
// Tocar una pieza en el 3D la elige, con la copia que se tocó; tocarla otra vez la suelta.
if (conVisor) {
  await page.locator("canvas.lienzo").scrollIntoViewIfNeeded();
  const punto = await page.evaluate(async () => {
    const v = window.Talla._pruebas.visor(), c = document.querySelector("canvas.lienzo");
    // La vuelta de presentación avanza más mientras más lento es el navegador: en el de GitHub dejaba el faldón detrás de
    // una pata. Se corta y la cámara va a la vista de siempre de la app, sin animar.
    v.orbitar(false);
    v.mirar(0.6, 0.42, 0);
    const cuadros =async (n) => { for (let i = 0; i < n; i++) await new Promise((ok) => requestAnimationFrame(ok)); };
    // Un punto con faldón también alrededor: así un cuadro más de la cámara no lo saca de la pieza.
    const es = (x, y, k) => { const q = v.apuntar(x, y); return q && q.pieza === "faldon" && (k === undefined || String(q.copia) === k) ? q : null; };
    const rodeado = (x, y, k) => [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]].every(([dx, dy]) => es(x + dx, y + dy, k));
    // En un navegador lento (el de GitHub) la cámara puede seguir acomodándose: se busca de nuevo unos cuadros después,
    // y el punto vale solo si sigue sobre el faldón 10 cuadros más tarde.
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      await cuadros(40);
      const R = c.getBoundingClientRect();
      for (let y = 12; y < R.height - 12; y += 6) for (let x = 12; x < R.width - 12; x += 6) {
        const q = es(x, y);
        if (!q || !rodeado(x, y, String(q.copia))) continue;
        await cuadros(10);
        if (rodeado(x, y, String(q.copia))) return { x: R.left + x, y: R.top + y, copia: q.copia };
        y = R.height; break;
      }
    }
    return null;
  });
  assert.ok(punto, "el faldón se ve en el 3D");
  await page.mouse.click(punto.x, punto.y);
  await page.waitForFunction(() => window.Talla._pruebas.charla().piezas.some((p) => p.id === "faldon"));
  assert.equal(await page.getAttribute('[data-charla-pieza="faldon"]', "aria-pressed"), "true", "tocar una pieza en el 3D la elige en la lista");
  assert.deepEqual((await charla()).piezas, [{ id: "faldon", copia: String(punto.copia) }], "y se sabe qué copia se tocó");
  assert.match(await page.textContent(".pedir"), new RegExp(`Tocaste la copia ${punto.copia + 1} de 2 de «faldon»\\.`));
  await page.mouse.click(punto.x, punto.y);
  await page.waitForFunction(() => !window.Talla._pruebas.charla().piezas.length);
  assert.equal(await page.evaluate(() => window.Talla._pruebas.visor().estado().fijo), null, "tocarla otra vez la suelta");
}
// Sin pregunta no se manda nada: se dice, y el cursor queda donde hay que escribir.
await page.fill("#charla-texto", "");
await page.click("#charla-preguntar");
await page.waitForFunction(() => /Escribe primero tu pregunta/.test(document.getElementById("toast").textContent));
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.charlando), null, "sin texto no se le pregunta nada a la IA");
assert.equal(await page.evaluate(() => document.activeElement.id), "charla-texto", "y el cursor queda donde hay que escribir");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la conversación");
await sinEscapes(page, "la conversación");
// En inglés y en un celular: nada en español y nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  const pEn = await abrir("?idioma=en", ancho);
  await pEn.waitForSelector(".ficha h2");
  await pEn.fill("#charla-texto", "How does the seat stay up?");
  await pEn.click("#charla-preguntar");
  await pEn.waitForSelector("#charla-si");
  assert.match(await pEn.textContent(".pedir"), /Talk it over with your AI[\s\S]*You[\s\S]*Your AI[\s\S]*Do you want to make these changes\?[\s\S]*Touches: [\s\S]*Yes, make them/,
    `la conversación en inglés a ${ancho} px`);
  await sinDesborde(pEn, `la conversación en inglés a ${ancho} px`);
  if (ancho === 390) await capturar(pEn, "7d-conversa-390-en");
  await pEn.click("#charla-si");
  await pEn.waitForSelector(".propuesta");
  await pEn.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
  assert.deepEqual(await faltantes(pEn), [], `textos sin traducir en la conversación, en inglés, a ${ancho} px`);
  await sinDesborde(pEn, `un cambio de la conversación en inglés a ${ancho} px`);
  await pEn.close();
}

// 4b. Guardar un diseño y eliminarlo. Lo que viene con Talla no se elimina; lo guardado sí, preguntando antes, con el foco en
//     «Cancelar» y con un paso atrás mientras dura el aviso.
const E_ = (f) => page.evaluate(f);
assert.equal(await page.locator("#eliminar").count(), 0, "un proyecto que viene con Talla no trae el botón de eliminar");
assert.match(await page.textContent(".zona-eliminar"), /viene con Talla/, "y la ficha dice por qué");
await nuevoDeEjemplo(page, "una caja para los lápices");
assert.equal(await page.locator("#eliminar").count(), 0, "una propuesta sin guardar tampoco: se quita, no se elimina");
const habia = await E_(() => window.Talla._pruebas.E.recetas.length);
await page.click("#guardar");
await page.waitForSelector("#eliminar");
const mio = await page.textContent(".ficha h2");
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "lo guardado entra a la lista");
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
assert.ok((await page.textContent("[role=alertdialog]")).includes(mio), "la pregunta nombra el proyecto que se va a eliminar");
assert.equal(await E_(() => document.activeElement && document.activeElement.getAttribute("data-pz-confirmar")), "no",
  "el foco parte en «Cancelar»: un Enter apurado no elimina nada");
await capturar(page, "7b-eliminar-pregunta");
await page.click("[data-pz-confirmar=no]");
await page.waitForFunction(() => !document.querySelector("[role=alertdialog]"));
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "cancelar no elimina nada");
assert.equal(await page.textContent(".ficha h2"), mio, "y el proyecto sigue en pantalla");
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
await page.click("[data-pz-confirmar=si]");
await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n && !window.Talla._pruebas.E.eliminando, habia);
await page.waitForFunction(() => /eliminado/i.test(document.getElementById("toast").textContent));
await page.waitForFunction(() => !window.Talla._pruebas.E.cargando && window.Talla._pruebas.E.receta);
assert.notEqual(await page.textContent(".ficha h2"), mio, "eliminado, la pantalla pasa a otro proyecto");
assert.equal(await page.locator("#eliminar").count(), 0, "que es uno de los que vienen con Talla");
assert.equal(await page.locator(".lista [data-receta]").evaluateAll((xs, n) => xs.filter((x) => x.textContent.includes(n)).length, mio), 0,
  "y ya no está en la lista de la izquierda");
await capturar(page, "7c-eliminado");
await page.click(".pz-toast-accion");
await page.waitForSelector("#eliminar");
assert.equal(await page.textContent(".ficha h2"), mio, "«Deshacer» lo trae de vuelta, y se ve de nuevo");
assert.equal(await E_(() => window.Talla._pruebas.E.recetas.length), habia + 1, "y vuelve a la lista");
// Se elimina de nuevo, para que lo que sigue parta con la lista de siempre.
await page.click("#eliminar");
await page.waitForSelector("[role=alertdialog]");
await page.click("[data-pz-confirmar=si]");
await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n && !window.Talla._pruebas.E.eliminando, habia);
assert.deepEqual(await faltantes(page), [], "textos sin traducir al guardar y eliminar");

// 4c. La capa creativa: ponerle un adorno a una pieza. Lo que se revisa es el camino entero: que mientras se ajusta nada
//     toque el proyecto, que lo que no cabe no se pueda poner, que lo puesto quede como propuesta, que guardar encima de un
//     proyecto propio no lo duplique, y que los adornos se puedan quitar.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const Ec = (f, a) => page.evaluate(f, a);
const adornosDe = (id) => Ec((i) => { const E = window.Talla._pruebas.E, r = E.propuesta || E.receta;
  return ((r.piezas.find((x) => x.id === i) || {}).adornos || []).length; }, id);
await page.click("[data-vista=creativa]");
await page.waitForSelector(".crea");
assert.equal(await page.locator(".crea-pieza").count(), 3, "una tarjeta por pieza del banco");
assert.equal(await page.locator(".crea-motivo").count(), 10, "los diez motivos");
assert.equal(await page.locator(".crea-arreglo").count(), 5, "las cinco formas de repartirlos");
assert.equal(await page.getAttribute("[data-crea-pieza=asiento]", "aria-pressed"), "true", "parte en la pieza con más lugar libre");
await page.click("[data-crea-arreglo=fila]");
await page.click("[data-crea-motivo=estrella]");
await page.waitForFunction(() => document.querySelectorAll("#crea-dibujo .cd-nuevo").length === 3);
assert.match(await page.textContent("#crea-resultado"), /3 calados de \d+ mm/, "dice cuántos son y de qué tamaño");
assert.equal(await Ec(() => window.Talla._pruebas.E.propuesta), null, "ajustar no cambia el proyecto: todavía no hay propuesta");
assert.equal(await adornosDe("asiento"), 0, "ni le pone nada a la receta");
// El tamaño se mueve con la perilla, y el dibujo y el texto lo siguen sin repintar la pantalla.
const [tmin, tmax] = await Ec(() => { const x = document.getElementById("crea-tamano"); return [Number(x.min), Number(x.max)]; });
assert.ok(tmin >= 51 && tmax > tmin, `una estrella calada con la fresa de 6 mm parte en 51 mm (dice ${tmin} a ${tmax})`);
await Ec((v) => { const x = document.getElementById("crea-tamano"); x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); }, tmin);
await page.waitForFunction((v) => document.getElementById("crea-tamano-dice").textContent.includes(String(v)), tmin);
assert.match(await page.textContent("#crea-resultado"), new RegExp(`3 calados de ${tmin} mm`), "la perilla cambia el tamaño");
// Lo que no cabe no se puede poner, y se dice por qué y qué probar.
await page.click("[data-crea-motivo=luna]");
for (let i = 0; i < 9; i++) await page.click("[data-crea-mas=cuantos]");
await page.waitForFunction(() => document.getElementById("crea-poner").disabled);
assert.match(await page.textContent("#crea-resultado"), /no cabe/, "doce lunas caladas no caben en el asiento, y lo dice");
await capturar(page, "7d-creativa-no-cabe");
await page.click("[data-crea-modo=grabado]");
await page.waitForFunction(() => !document.getElementById("crea-poner").disabled);
assert.match(await page.textContent("#crea-resultado"), /12 grabados/, "grabadas sí: la punta en V hace formas finas");
// Se vuelve a algo simple y se pone.
await page.click("[data-crea-modo=calado]");
await page.click("[data-crea-motivo=flor]");
for (let i = 0; i < 9; i++) await page.click("[data-crea-menos=cuantos]");
await page.waitForFunction(() => document.querySelectorAll("#crea-dibujo .cd-nuevo").length === 3 && !document.getElementById("crea-poner").disabled);
await capturar(page, "7e-creativa-es");
await page.click("#crea-poner");
await page.waitForSelector(".propuesta");
assert.match(await page.textContent(".propuesta"), /capa creativa/, "lo puesto queda como propuesta, y la barra dice de dónde viene");
assert.equal(await adornosDe("asiento"), 3, "la propuesta lleva los tres adornos en el asiento");
assert.match(await page.textContent("[data-crea-pieza=asiento]"), /3 adornos/, "y la tarjeta de la pieza los cuenta");
assert.equal(await page.locator("#crea-dibujo .cd-ya").count(), 3, "lo ya puesto se dibuja como parte de la pieza");
// Guardar un ejemplo adornado hace un proyecto nuevo, de la persona; el ejemplo queda como venía.
const habiaC = await Ec(() => window.Talla._pruebas.E.recetas.length);
await page.click("#guardar");
await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n + 1 && !window.Talla._pruebas.E.propuesta, habiaC);
assert.equal(await adornosDe("asiento"), 3, "lo guardado trae sus adornos");
// Otro adorno, ahora en un proyecto propio: guardar lo reemplaza, no lo duplica.
await page.click("[data-vista=creativa]");
await page.waitForSelector(".crea");
await page.click("[data-crea-pieza=lateral]");
await page.click("[data-crea-arreglo=uno]");
await page.click("[data-crea-motivo=corazon]");
await page.waitForFunction(() => document.querySelectorAll("#crea-dibujo .cd-nuevo").length === 1 && !document.getElementById("crea-poner").disabled);
await page.click("#crea-poner");
await page.waitForSelector(".propuesta");
await page.click("#guardar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta && !window.Talla._pruebas.E.guardando);
assert.equal(await Ec(() => window.Talla._pruebas.E.recetas.length), habiaC + 1, "guardar encima de un proyecto propio no hace otro");
assert.equal(await adornosDe("lateral"), 1, "y lo guardado trae el adorno nuevo");
assert.equal(await adornosDe("asiento"), 3, "sin perder los que ya tenía");
// El plano de la pieza trae sus calados, y la lista cuenta el corte.
await page.click("[data-vista=planos]");
await page.waitForSelector(".plano");
assert.ok(await page.locator(".plano .calado").count() >= 4, "los calados salen en el plano de su pieza");
// Y se pueden quitar: de una pieza, todos de una vez, también como propuesta.
await page.click("[data-vista=creativa]");
await page.waitForSelector(".crea");
await page.click("[data-crea-pieza=asiento]");
await page.waitForSelector("#crea-quitar");
await page.click("#crea-quitar");
await page.waitForSelector(".propuesta");
assert.equal(await adornosDe("asiento"), 0, "«Quítale los adornos» deja la pieza como venía");
assert.equal(await adornosDe("lateral"), 1, "y no toca las otras piezas");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await adornosDe("asiento"), 3, "y se deshace como cualquier otro cambio");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la capa creativa");
// En inglés no queda nada en español, y a 390 px nada se sale a lo ancho.
page = await abrir("?idioma=en");
await page.waitForSelector(".ficha h2");
await page.click("[data-vista=creativa]");
await page.waitForSelector(".crea");
await page.click("[data-crea-arreglo=corona]");
await page.click("[data-crea-modo=grabado]");
await page.click("[data-crea-motivo=sol]");
await page.waitForFunction(() => document.querySelectorAll("#crea-dibujo .cd-nuevo").length >= 3);
assert.match(await page.textContent("#crea-resultado"), /engravings of \d+ mm/, "en inglés, el resultado se lee en inglés");
await page.click("#crea-poner");
await page.waitForSelector(".propuesta");
await capturar(page, "7f-creativa-en");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la capa creativa, en inglés");
page = await abrir("?idioma=es", 390);
await page.waitForSelector(".ficha h2");
await page.click("[data-vista=creativa]");
await page.waitForSelector(".crea");
await page.click("[data-crea-arreglo=rejilla]");
await page.waitForTimeout(150);
await sinDesborde(page, "la capa creativa a 390 px");
await capturar(page, "7g-creativa-390");

// 5. Los planos y la lista de compra: que se dibujen, que digan lo mismo que la receta y que nada se salga a lo ancho.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await page.click("[data-vista=planos]");
await page.waitForSelector(".plano");
assert.equal(await page.$$eval(".hoja", (x) => x.length), 3, "un plano por forma distinta del banco: asiento, lateral y faldón");
assert.match(await page.textContent(".planos"), /860/, "el plano del asiento trae su medida larga");
await capturar(page, "8-planos-es");
await page.click("[data-vista=lista]");
await page.waitForSelector(".compra");
const lista = await page.textContent(".ficha");
assert.match(lista, /MDF/, "la lista dice de qué es la plancha");
assert.match(lista, /6 mm/, "la lista dice qué fresa");
assert.match(lista, /min/, "la lista dice cuánto demora");
await capturar(page, "9-lista-es");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en los planos o la lista");
page = await abrir("?idioma=es", 390);
await page.waitForSelector(".ficha h2");
for (const v of ["planos", "lista"]) {
  await page.click(`[data-vista=${v}]`);
  await page.waitForTimeout(150);
  await sinDesborde(page, `${v} a 390 px`);
}

// 6. Los pasos del armado se miran en 3D: las piezas del paso salen al aire, las anteriores están puestas y las que faltan
//    quedan de fantasma (tono bajo). Esto se prueba aquí y no en Node porque lo hace el visor, con WebGL de verdad.
page = await abrir("?idioma=es");
await page.waitForSelector(".armado .paso");
const piezas = () => page.evaluate(() => (window.Talla._pruebas.visor()?.estado().piezas || [])
  .map((p) => [p.pieza, Math.round(p.abre * 100) / 100, Math.round(p.tono * 100) / 100]));
if ((await piezas()).length) {                     // sin WebGL no hay visor: el resto de la app igual se probó arriba
  await page.click('[data-paso="1"]');
  await page.waitForTimeout(900);
  let v = await piezas();
  assert.ok(v.some(([p, abre]) => p === "lateral" && abre > 0.9), "en el paso 1 los laterales tienen que salir al aire");
  assert.ok(v.some(([p, , tono]) => p === "asiento" && tono < 0.5), "en el paso 1 el asiento todavía no va: debería ser fantasma");
  await page.click('[data-paso="2"]');
  await page.waitForTimeout(900);
  v = await piezas();
  assert.ok(v.some(([p, abre]) => p === "faldon" && abre > 0.9), "en el paso 2 los faldones tienen que salir al aire");
  assert.ok(v.some(([p, abre, tono]) => p === "lateral" && abre < 0.05 && tono > 0.9), "en el paso 2 los laterales ya están puestos");
  assert.ok(v.some(([p, , tono]) => p === "asiento" && tono < 0.5), "en el paso 2 el asiento sigue de fantasma");
  await page.click('[data-paso="3"]');
  await page.waitForTimeout(900);
  v = await piezas();
  assert.ok(v.some(([p, abre]) => p === "asiento" && abre > 0.9), "en el paso 3 el asiento tiene que salir al aire");
  assert.ok(v.every(([, , tono]) => tono > 0.9), "en el paso 3 ya no queda ninguna pieza por nombrar: nada de fantasmas");
  assert.equal(await page.getAttribute('[data-paso="3"]', "aria-pressed"), "true", "el paso que se mira queda marcado");
  await capturar(page, "10-paso-es");
  await page.click('[data-paso="3"]');             // el mismo paso otra vez lo apaga
  await page.waitForTimeout(900);
  v = await piezas();
  assert.ok(v.every(([, abre, tono]) => abre < 0.05 && tono > 0.9), "al apagar el paso, el proyecto vuelve armado y entero");
  assert.equal(await page.getAttribute('[data-paso="3"]', "aria-pressed"), "false", "y el paso queda sin marcar");
} else {
  console.log("  (este Chromium no tiene WebGL: no reviso los pasos en 3D)");
}
assert.deepEqual(await faltantes(page), [], "textos sin traducir en los pasos del armado");

// ── 7. La mesa de diseño: un proyecto nuevo, paso a paso ─────────────────────────────────────────────────────────────────────
//    Lo que se revisa: cada opción se explica ANTES de elegirla; los estilos se dibujan sobre el tipo de objeto elegido (una
//    repisa no muestra bancos); y «Diséñalo» parte aunque no se escriba nada, porque lo elegido ya es un pedido completo.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const estado = (f) => page.evaluate(f);
const explica = () => page.textContent("#explica-texto");
const mirar = async (op, pista) => {            // pasa el puntero por una tarjeta y espera a que la explicación la nombre
  await page.hover(`.opcion[data-op="${op}"]`);
  await page.waitForFunction((p) => new RegExp(p, "i").test(document.getElementById("explica-texto").textContent), pista);
  return explica();
};
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
// El tipo: primero la familia y después el tipo. Treinta y tantas tarjetas juntas no se leen, y «mesa» sola no dice cuál.
const familias = await page.$$eval(".familias [data-seccion]", (xs) => xs.map((x) => x.dataset.seccion));
assert.ok(familias.length >= 5, `los tipos van ordenados en familias, hay ${familias.length}`);
let tipos = 0;
for (const f of familias) {
  await page.click(`.familias [data-seccion="${f}"]`);
  await page.waitForSelector(`.familias [data-seccion="${f}"][aria-pressed="true"]`);
  const n = await page.locator(".opcion[data-op]").count();
  // «Repuestos» tiene un solo tipo a propósito: su regla de seguridad se lee con la familia a la vista, antes de elegirlo.
  if (f === "repuestos") assert.equal(n, 1, `la familia «${f}» tiene un solo tipo: tiene ${n} tarjetas`);
  else assert.ok(n >= 2 && n <= 8, `la familia «${f}» se lee de una mirada: tiene ${n} tarjetas`);
  assert.equal(await page.locator(".opcion[data-op] svg").count(), n, `en «${f}», cada tarjeta de tipo lleva su dibujo`);
  tipos += n;
}
assert.ok(tipos >= 30, `entre todas las familias está cada tipo de objeto, hay ${tipos}`);
await page.click('.familias [data-seccion="mesas"]');
assert.ok(await page.locator('.opcion[data-op="mesa-centro"]').count() && await page.locator('.opcion[data-op="mesa-terraza"]').count(),
  "una mesa no es una sola cosa: está la de centro y la de terraza");
await page.click('.familias [data-seccion="guardar"]');
await page.click('.opcion[data-op="repisa"]');
assert.match(await page.textContent(".frase"), /una repisa/, "la frase dice lo elegido");
// Al sacar el puntero de las tarjetas para apretar «Sigue», la explicación vuelve a lo elegido con una espera corta. Si el
// clic llega antes, esa explicación es del paso que se deja y no puede aparecer en el paso nuevo.
await page.hover('.opcion[data-op="estante"]');
await page.click("#mesa-sigue");
await page.waitForTimeout(250);
assert.doesNotMatch(await explica(), /estante/i, "al seguir, la explicación es la del paso nuevo y no la del tipo que se miraba");

// El estilo va antes que el material, porque de los dos sale qué material conviene. El dibujo de cada estilo es el tipo
// de objeto elegido con ese estilo: cambiar el tipo cambia los dibujos.
await page.waitForSelector('.opcion[data-op="industrial"] svg');
const dibujoEstilo = () => page.$eval('.opcion[data-op="industrial"] svg', (x) => x.innerHTML);
const enRepisa = await dibujoEstilo();
const delEstilo = await mirar("industrial", "repisa");
assert.match(delEstilo, /una repisa con este estilo/, "la explicación dice que la muestra es una repisa");
// Un estilo no es un nombre: al mirarlo se lee qué le pone a lo elegido, y que eso va escrito en el pedido.
assert.match(delEstilo, /Lo que le pone a una repisa/i, "el estilo dice qué le pone a este tipo de objeto");
assert.match(delEstilo, /Esquinas[\s\S]*\d+ (a \d+ )?mm/i, "con sus medidas, no solo con adjetivos");
assert.match(delEstilo, /van escritas, con sus medidas, en el pedido a tu IA/, "y que esas reglas van en el pedido");
assert.doesNotMatch(await page.textContent(".mesa-opciones"), /Patas /, "en una repisa, las tarjetas de estilo no hablan de patas");
await page.click('.frase [data-ir="tipo"]');
await page.click('.familias [data-seccion="asientos"]');
await page.click('.opcion[data-op="silla"]');
await page.click('.frase [data-ir="estilo"]');
await page.waitForSelector('.opcion[data-op="industrial"] svg');
assert.notEqual(await dibujoEstilo(), enRepisa, "con otro tipo de objeto, los estilos se dibujan sobre ese tipo");
await page.click('.frase [data-ir="tipo"]');
await page.click('.familias [data-seccion="guardar"]');
await page.click('.opcion[data-op="repisa"]');
await page.click('.frase [data-ir="estilo"]');
assert.equal(await dibujoEstilo(), enRepisa, "y al volver a la repisa, vuelven sus dibujos");
await page.click('.opcion[data-op="industrial"]');
await capturar(page, "11-mesa-estilo-es");
await page.click("#mesa-sigue");

// El material: la demo tiene cosas anotadas en el taller, así que parte usándolas. Comprando la plancha, cada material se
// explica al pasar el puntero, con la fresa que elige el motor.
await page.waitForSelector(".de-donde");
assert.equal(await page.getAttribute('[data-con="tengo"]', "aria-pressed"), "true", "con cosas en el taller, parte usándolas");
assert.ok(await page.locator(".tengo-fila").count() >= 2, "se ve lo que hay en el taller");
await page.click('[data-con="plancha"]');
await page.waitForSelector('.opcion[data-op="acrilico"]');
// Talla sugiere el material y el grueso para lo elegido (el tipo dice para qué es; el estilo, cómo se ve), y lo dice con
// su porqué. Es una sugerencia: se toma con un botón o se elige otra cosa.
const sugiere = await page.textContent(".sugerencia");
assert.match(sugiere, /Para una repisa de estilo industrial, Talla sugiere [a-záéíóúñ ]+ de \d+ mm/i, `la sugerencia nombra lo elegido, el material y el grueso: ${sugiere}`);
// Con otra cosa elegida, la sugerencia trae su botón; al apretarlo queda elegido lo sugerido y la mesa lo dice.
await page.click('.opcion[data-op="acrilico"]');
await page.waitForSelector("#usar-sugerido");
assert.ok(await page.locator(".aviso-ojo").count() >= 1, "un material que no es lo usual para una repisa se avisa, sin prohibirlo");
await page.click("#usar-sugerido");
await page.waitForSelector(".sugerencia .marca.si");
const sugerido = await estado(() => { const n = window.Talla._pruebas.E.nuevo; return [n.material, n.grueso]; });
assert.ok(sugerido[0] !== "acrilico" && sugerido[1] >= 9, `«Usa lo sugerido» deja elegidos el material y el grueso: ${sugerido}`);
assert.ok(sugiere.toLowerCase().includes(`de ${sugerido[1]} mm`), `y son los que decía la sugerencia: ${sugerido} en «${sugiere}»`);
assert.equal(await page.locator(".aviso-ojo").count(), 0, "con lo sugerido no hay nada de qué avisar");
const enMdf = await mirar("mdf", "MDF");
const enAcrilico = await mirar("acrilico", "Acrílico");
assert.notEqual(enMdf, enAcrilico, "la explicación cambia con la tarjeta que se mira");
assert.match(enAcrilico, /rpm/, "la explicación del material trae los números de la fresa");
await page.click('.opcion[data-op="terciado"]');
await page.click("#mesa-sigue");

// La unión: quien no sabe qué es un «encaje a presión» lo lee, y lo ve, antes de elegirlo.
await page.waitForSelector('.opcion[data-op="encaje-a-presion"]');
assert.match(await mirar("encaje-a-presion", "ranura"), /Firmeza \d de 3/, "la unión dice cuánto aguanta");
assert.equal(await page.locator(".opcion[data-op] svg").count(), await page.locator(".opcion[data-op]").count(), "cada unión lleva su dibujo");
await page.click("#mesa-sigue");

// El pedido: sin escribir nada, «Diséñalo» está prendido y manda la frase que se ve en pantalla.
await page.waitForSelector("#pedido");
assert.equal(await page.inputValue("#pedido"), "", "el cuadro parte vacío");
assert.ok(await page.locator("#disenar").isEnabled(), "sin texto, «Diséñalo» igual está prendido: lo elegido ya es un pedido");
assert.match(await page.textContent(".mesa .aviso-vista"), /no hay IA/, "antes de apretar, la vista previa dice que aquí no hay IA");
await disenar(page);
await page.waitForFunction(() => window.Talla._pruebas.E.pensando);
// La espera se tiene que VER. Con un recuadro chico en una esquina y el botón apagado, quien apretó «Diséñalo» creyó que no
// había pasado nada. Por eso se mide: en grande, a la vista, con el botón latiendo y con la barra de arriba diciéndolo.
const espera = await estado(() => {
  const caja = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { y: r.top, w: r.width, h: r.height }; };
  const boton = document.querySelector("#disenar");
  return { panel: caja(".trabajando"), boton: boton.textContent.trim(), late: boton.classList.contains("anda"),
    opaco: getComputedStyle(boton).opacity, barra: caja(".ocupada"), ancho: innerWidth, alto: innerHeight };
});
assert.ok(espera.panel, "mientras se espera, la mesa muestra que está trabajando");
assert.ok(espera.panel.w >= espera.ancho * 0.6 && espera.panel.h >= 220, "y lo muestra en grande, no en un recuadro");
assert.ok(espera.panel.y >= 0 && espera.panel.y < espera.alto - 120, "a la vista, sin tener que desplazar");
assert.equal(espera.boton, "Diseñando…", "el botón dice que está diseñando");
assert.ok(espera.late && espera.opaco === "1", "y no queda apagado: late");
assert.ok(espera.barra && espera.barra.w > 0, "la barra de arriba también lo dice, desde cualquier pantalla");
assert.match(await page.textContent(".trabajando"), /ejemplo/i, "en la vista previa, la espera dice que viene un ejemplo");
assert.match(await page.textContent("#lleva"), /\d:\d\d/, "y se ve cuánto lleva");
await page.waitForSelector(".propuesta");
await page.waitForFunction(() => /Llegó/.test(document.getElementById("toast").textContent));
assert.equal(await page.locator(".ocupada").count(), 0, "cuando llega, la espera se apaga y se avisa que llegó");
const pedido = await estado(() => window.Talla._pruebas.pedido());
assert.match(pedido.texto, /^Quiero una repisa de estilo industrial, de terciado de \d+ mm, con caja y espiga\.$/, "sin texto, va la frase de la mesa");
assert.deepEqual([pedido.tipo, pedido.estilo, pedido.material, pedido.union], ["repisa", "industrial", "terciado", "caja-y-espiga"],
  "y lo elegido va aparte, como datos");
assert.ok(pedido.fresa && pedido.superficie, "con la fresa que eligió el motor y la superficie de corte");
assert.equal(pedido.tengo, undefined, "comprando la plancha no se manda lo que hay en el taller");
assert.match(await page.textContent(".propuesta"), /vista previa/, "la vista previa dice que el diseño es un ejemplo y no lo pedido");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Con texto, va el texto de la persona; y usando lo que hay en el taller, va la lista.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Para el pasillo, de 60 cm");
await disenar(page);
await page.waitForSelector(".propuesta");
const conTexto = await estado(() => window.Talla._pruebas.pedido());
assert.equal(conTexto.texto, "Para el pasillo, de 60 cm", "con texto, va lo que escribió la persona");
assert.ok(JSON.parse(conTexto.tengo).length >= 2, "usando lo que hay en el taller, va la lista");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Varios materiales: una lámpara con la base de terciado y la pantalla de acrílico. El otro material se suma en el paso del
// material, la frase de arriba lo dice, Talla dice con qué fresa se corta y lo que pasa entre los dos, y el pedido lo lleva
// como datos: con su fresa y con los encajes que no tienen fresa.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
await page.click('.frase [data-ir="material"]');
await page.click('[data-con="plancha"]');
await page.click('.opcion[data-op="terciado"]');
await page.click('[data-grueso="15"]');
assert.equal(await page.locator(".otro-material").count(), 0, "un proyecto parte con un solo material");
await page.click("#otro-suma");
await page.waitForSelector('[data-otro-material="0"]');
assert.equal(await page.evaluate(() => document.activeElement.dataset.otroMaterial), "0", "al sumar otro, el foco queda en su material");
assert.match(await page.textContent(".frase"), /, de terciado de 15 mm, .*\. Lleva también acrílico de 5 mm\.$/, "la frase dice el otro material");
await page.fill('[data-otro-para="0"]', "la pantalla");
await page.keyboard.press("Tab");
await page.waitForFunction(() => /para la pantalla\.$/.test(document.querySelector(".frase").textContent));
assert.match(await page.textContent(".otro-material"), /Talla lo corta con una fresa/, "cada material dice con qué fresa se corta");
await page.click('.frase [data-ir="union"]');
await page.click('.opcion[data-op="cola-de-milano"]');
assert.match(await page.textContent(".mesa-opciones"), /La cola de milano une piezas del mismo grueso\. Elige otra unión/,
  "el paso de la unión dice por qué no va, y se puede seguir para cambiarla o cambiar un grueso");
assert.ok(await page.locator("#mesa-sigue").isEnabled(), "«Siguiente» no queda apagado sin decir por qué");
await page.click('.frase [data-ir="material"]');
assert.match(await page.textContent(".otros-materiales"), /la cola de milano une piezas del mismo grueso, y terciado mide 15 mm y acrílico, 5 mm\./i,
  "lo que no se puede entre dos materiales se dice ahí mismo, con los números");
for (let i = 0; i < 3 && !(await page.locator("#pedido").count()); i++) await page.click("#mesa-sigue");
await page.waitForSelector("#pedido");
assert.ok(await page.locator("#disenar").isDisabled(), "con la cola de milano entre dos gruesos no se pide: el formato no lo deja");
assert.match(await page.textContent(".mesa-opciones"), /La cola de milano une piezas del mismo grueso\. Elige otra unión/, "y la mesa dice por qué");
await page.click('.frase [data-ir="union"]');
await page.click('.opcion[data-op="encaje-a-presion"]');
await page.click('.frase [data-ir="material"]');
assert.match(await page.textContent(".otros-materiales"), /A presión, una espiga de terciado en una caja de acrílico/, "a presión, avisa que la madera raja el acrílico");
for (let i = 0; i < 3 && !(await page.locator("#pedido").count()); i++) await page.click("#mesa-sigue");
await page.waitForSelector("#pedido");
assert.ok(await page.locator("#disenar").isEnabled(), "con una unión que les va, se pide");
assert.match(await page.textContent("#explica-texto"), /Terciado de 15 mm, acrílico de 5 mm/, "el pedido dice los dos materiales");
await disenar(page);
await page.waitForSelector(".propuesta");
const conDos = await estado(() => window.Talla._pruebas.pedido());
assert.match(conDos.texto, /\. Lleva también acrílico de 5 mm para la pantalla\.$/, "sin texto, la frase lleva el otro material");
assert.deepEqual([conDos.material, conDos.grueso], ["terciado", "15"], "el material de arriba va como siempre");
const mats = JSON.parse(conDos.materiales);
assert.equal(mats.otros.length, 1, "y el otro va aparte, como datos");
assert.deepEqual([mats.otros[0].material, mats.otros[0].grueso, mats.otros[0].para], ["acrilico", 5, "la pantalla"], "con su grueso y para qué es");
assert.ok(mats.otros[0].fresa && mats.otros[0].pasada > 0, "con la fresa que eligió el motor para él");
assert.ok(Array.isArray(mats.noEntran), "y la lista de los encajes que no tienen fresa");
assert.ok(conDos.materiales.length <= 2000, "dentro del tope de app.json");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Antes de diseñar, tu IA pregunta lo que le falta: cómo se para, dónde va la luz. Una lámpara de mesa llegó con patas porque
// nadie le preguntó a la persona. Lo respondido va al pedido, con sus palabras; sin preguntas, el diseño parte de una.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Para el velador");
await page.evaluate(() => { document.getElementById("disenar").click(); window.Talla._pruebas.callar(); });
assert.match(await page.textContent(".preguntas"), /Tu IA lee tu pedido/, "mientras lee, lo dice");
assert.ok(await page.locator("#disenar").isDisabled(), "y no se pide dos veces");
assert.equal(await page.evaluate(() => window.Talla._pruebas.E.pensando), false, "preguntar no es diseñar todavía");
const pidio = await page.evaluate(() => window.Talla._pruebas.ultimasPreguntas());
assert.equal(pidio.accion, "recetaPreguntas");
assert.equal(pidio.texto, "Para el velador");
assert.ok(pidio.tipo && pidio.material && pidio.union && pidio.grueso, "con lo elegido, como datos");
assert.equal(pidio.fresa, undefined, "sin la fresa: de eso no se pregunta");
await page.evaluate(() => window.Talla.recetaPreguntadas({ ok: true, preguntas: [
  { pregunta: "¿Cómo se para? <b>ojo</b>", opciones: ["Sobre una base", "Sobre tres patas"] }, { pregunta: "¿Dónde va la luz?", opciones: [] }] }));
await page.waitForSelector("#preguntas-sigue");
assert.equal(await page.locator(".preguntas legend").count(), 2);
assert.equal(await page.locator(".preguntas legend b").count(), 0, "lo que pregunta la IA se muestra como texto");
assert.equal(await page.locator(".preguntas .aviso-vista").count(), 0, "unas preguntas de tu IA no dicen que son de ejemplo");
await page.click('[data-preg="0"][data-opcion="1"]');
await page.fill('[data-preg-texto="0"]', "bien abiertas");
await page.click('[data-preg="0"][data-opcion="0"]');
assert.equal(await page.getAttribute('[data-preg="0"][data-opcion="0"]', "aria-pressed"), "true", "se elige una opción por pregunta");
assert.equal(await page.getAttribute('[data-preg="0"][data-opcion="1"]', "aria-pressed"), "false");
assert.equal(await page.inputValue('[data-preg-texto="0"]'), "bien abiertas", "lo escrito no se pierde al elegir");
await page.fill('[data-preg-texto="1"]', "Hacia abajo");
await page.click("#preguntas-sigue");
await page.waitForSelector(".propuesta");
assert.equal((await estado(() => window.Talla._pruebas.pedido())).texto,
  "Para el velador\n\nLo que respondí a tus preguntas:\n- ¿Cómo se para? <b>ojo</b> Sobre una base. bien abiertas\n- ¿Dónde va la luz? Hacia abajo",
  "lo respondido va al pedido, con las palabras de la persona");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
// Si a tu IA no le falta nada, el diseño parte de una, con lo escrito.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.fill("#pedido", "Redonda, sobre una base de 15 cm");
await page.evaluate(() => { document.getElementById("disenar").click(); window.Talla._pruebas.callar(); });
await page.evaluate(() => window.Talla.recetaPreguntadas({ ok: true, preguntas: [] }));
await page.waitForSelector(".propuesta");
assert.equal((await estado(() => window.Talla._pruebas.pedido())).texto, "Redonda, sobre una base de 15 cm", "sin preguntas, va lo escrito");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);

// Un pedido que no llega a ser diseño queda escrito en la mesa: un aviso que se va a los segundos no basta.
await page.click("#abrir-nuevo");
await page.waitForSelector(".mesa .opcion");
for (let i = 0; i < 4; i++) await page.click("#mesa-sigue");
await page.evaluate(() => window.Talla.recetaPedida({ ok: false, error: "En la vista previa no hay IA." }));
assert.match(await page.textContent(".mesa .problemas"), /No salió ningún diseño[\s\S]*no hay IA/, "lo que falló queda escrito en la mesa");
assert.ok(await page.locator("#disenar").isEnabled(), "y se puede volver a pedir");
await page.click("#cancelar-nuevo");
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
  const mira = () => estado(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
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
  const antes = await estado(() => JSON.stringify(window.Talla._pruebas.E.propuesta));
  await contesta({ ok: true, etapa: "armado", receta: bien, vueltas: 1 });
  assert.equal(await estado(() => JSON.stringify(window.Talla._pruebas.E.propuesta)), antes, "una etapa que llega tarde no se mete");
  await page.click("#quitar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
}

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
  const mira = () => estado(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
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
  const enPropuesta = () => estado(() => (window.Talla._pruebas.E.propuesta.piezas.find((p) => p.id === "asiento").huecos || []).length);
  const tarjetas = () => estado(() => [...document.querySelectorAll(".opcion.manera")].map((b) => ({ dato: b.dataset.manera, marcada: b.getAttribute("aria-pressed"),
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
  const ultimos = () => estado(() => window.Talla._pruebas.pedidos().slice(-2).map((p) => JSON.stringify(p)));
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
  assert.deepEqual(await estado(() => { const e = window.Talla._pruebas.E; return [e.pensando, e.etapas]; }), [false, null], "el diseño no quedó a medio camino");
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
  const primero = await estado(() => ({ ...window.Talla._pruebas.pedido() }));
  await responde(malo);
  const vuelta = await estado(() => ({ E: { pensando: window.Talla._pruebas.E.pensando, corrige: window.Talla._pruebas.E.corrige, fallo: window.Talla._pruebas.E.fallo },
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
  assert.deepEqual(await estado(() => [window.Talla._pruebas.E.pensando, window.Talla._pruebas.E.corrige, window.Talla._pruebas.E.propuesta.id]), [false, 0, "lo-que-pediste"],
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
  const fin = await estado(() => {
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
  assert.equal(await estado(() => window.Talla._pruebas.E.pensando), false, "en la vista previa no se le pide nada a nadie");
  const pideCorregir = () => page.evaluate(() => { const P = window.Talla._pruebas; P.corregir(); P.callar(); });
  const mira = () => estado(() => { const E = window.Talla._pruebas.E; return { id: E.propuesta && E.propuesta.id, pila: E.pila.length, pensando: E.pensando,
    aviso: document.getElementById("toast").textContent, falta: document.querySelectorAll(".propuesta.con-falta").length }; });
  const antes = await mira();
  await pideCorregir();
  const pedida = await estado(() => { const P = window.Talla._pruebas; return { pensando: P.E.pensando, rechazada: JSON.parse(P.pedido().rechazada).id,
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
  const cuantos = await estado(() => window.Talla._pruebas.E.recetas.length);
  await pideCorregir();
  await responde({ ...bueno, id: malo.id });
  await page.waitForSelector("#guardar");
  await page.click("#guardar");
  await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta && !window.Talla._pruebas.E.guardando);
  await page.waitForFunction((n) => window.Talla._pruebas.E.recetas.length === n, cuantos);
  assert.deepEqual(await estado(() => { const E = window.Talla._pruebas.E; return [E.receta.id, E.recetas.filter((x) => x.id.startsWith("banco-con-una-caja-corrida")).length,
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
  assert.notEqual(await estado(() => window.Talla._pruebas.E.config.comunidad), true, "nadie queda conectado sin elegirlo");
  await page.click('[role=dialog] [data-comunidad="si"]');
  await page.waitForSelector("[role=dialog] .aprendido.de-todos li");
  assert.equal(await estado(() => window.Talla._pruebas.E.config.comunidad), true, "conectarse queda guardado");
  const deTodos = await page.locator("[role=dialog] .aprendido.de-todos li").count();
  assert.ok(deTodos >= 1 && deTodos <= 5, `se ven las reglas que más fallan en los diseños de todos (${deTodos})`);
  assert.match(await page.textContent("[role=dialog] .comunidad"), /estos números son de ejemplo/, "la vista previa dice que esos números no son de verdad");
  const aLaVista = (await page.textContent("[role=dialog] .comunidad .aporte")).replace(/\s/g, "");
  assert.match(aLaVista, /^[a-z-]+\.[a-z-]+:\d+(,[a-z-]+\.[a-z-]+:\d+)*$/, `lo que se comparte son nombres y números: ${aLaVista}`);
  assert.match(aLaVista, /\.caja-sin-espiga:\d+/, "y trae la regla que falló recién, con su tipo de objeto");
  await capturar(page, "11d-ajustes-comunidad-es");
  await page.click("[role=dialog] #compartir");
  await page.waitForFunction(() => window.Talla._pruebas.aporte());
  assert.equal((await estado(() => window.Talla._pruebas.aporte())).cuentas, aLaVista, "se manda lo mismo que está a la vista, y nada más");
  await page.waitForFunction(() => /vista previa no se comparte/.test(document.getElementById("toast").textContent));
  assert.equal(await page.locator("[role=dialog] #compartir").count(), 1, "en la vista previa nada queda anotado como compartido");
  await page.click('[role=dialog] [data-olvida="caja-sin-espiga"]');
  await page.waitForFunction(() => !/caja-sin-espiga/.test(window.Talla._pruebas.E.config.aprendido || ""));
  assert.equal(await page.locator('[role=dialog] [data-olvida="caja-sin-espiga"]').count(), 0, "una lección olvidada deja de estar en la lista");
  assert.ok(!/caja-sin-espiga/.test(await estado(() => window.Talla._pruebas.E.config.aprendido_tipos || "")), "y tampoco queda para compartir");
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
  const tarjeta = await explica();
  assert.match(tarjeta, /fresa de 4 mm y no la de 6/, `la mesa dice por qué va una fresa más fina: ${tarjeta.slice(0, 200)}`);
  assert.equal(await page.locator(".mesa .cuantas-fresas").count(), 1, "y ahí mismo se elige con cuántas fresas se corta");
  await disenar(page);
  await page.waitForFunction(() => window.Talla._pruebas.E.pensando);
  const deLampara = await estado(() => ({ ...window.Talla._pruebas.pedido() }));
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

// En el taller, con un proyecto a la vista, se conversa: sin texto no se pregunta nada, pero se dice y el cursor queda en el cuadro.
await page.fill("#charla-texto", "");
assert.ok(await page.locator("#charla-preguntar").isEnabled(), "el botón del taller no se apaga en silencio");
await page.click("#charla-preguntar");
await page.waitForFunction(() => /Escribe primero/.test(document.getElementById("toast").textContent));
assert.equal(await estado(() => window.Talla._pruebas.E.charlando), null, "sin texto en el taller no se pregunta nada");
assert.equal(await estado(() => document.activeElement.id), "charla-texto", "y el cursor queda donde hay que escribir");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en la mesa");

// ── 8. ¿Aguanta?: el banco tiene que mostrar sus números, no un visto bueno ───────────────────────────────────────────────────
await page.click('[data-receta="banco-nordico"]');
await page.waitForFunction(() => /nórdico/i.test(document.querySelector(".ficha h2").textContent));
await page.waitForSelector(".armado li");
const resiste = await page.textContent(".ficha");
assert.ok(/100 kg/.test(resiste) && /MPa/.test(resiste), "la ficha del banco tiene que traer la carga y la tensión");
assert.ok(/faldon|faldón/i.test(resiste), "tiene que decir que lo aguantan los faldones");

// ── 8b. Lo que no recibe peso también dice si se para y si una pieza queda en el aire ───────────────────────────────────────
// La lámpara no lleva carga de uso: antes su ficha decía solo «no hay nada que calcular», y lo que el motor veía no se mostraba.
await page.click('[data-receta="lampara-de-mesa"]');
await page.waitForFunction(() => /lámpara de mesa/i.test(document.querySelector(".ficha h2").textContent));
await page.waitForSelector(".armado li");
assert.doesNotMatch(await page.textContent(".ficha"), /en el aire|se cae solo/, "la lámpara de ejemplo se para y no tiene nada en el aire");
await page.evaluate(() => window.Talla._probar((E) => {
  const r = JSON.parse(JSON.stringify(E.receta)), e = r.ensamble[r.ensamble.length - 1];
  e.pos = e.pos.map((v) => v + 900);                       // la última pieza, lejos de todo: nada la sostiene
  E.receta = r;
}));
await page.waitForFunction(() => [...document.querySelectorAll(".ficha .aviso-malo")].some((x) => /queda en el aire: no la sostiene nada/.test(x.textContent)));
assert.match(await page.textContent(".ficha"), /no recibe peso de uso/, "y sigue diciendo que no lleva carga de uso");
// En lo que se fija a otra cosa, una pieza suelta es un aviso: se dice, y no como algo que bloquea.
await page.evaluate(() => window.Talla._probar((E) => { E.receta = { ...E.receta, categoria: "letrero" }; }));
await page.waitForFunction(() => [...document.querySelectorAll(".ficha p.suave")].some((x) => /queda en el aire: no la sostiene nada/.test(x.textContent)));
assert.ok(!(await page.$$eval(".ficha .aviso-malo", (xs) => xs.some((x) => /en el aire/.test(x.textContent)))), "en un letrero, la pieza suelta no va como bloqueo");

// ── 9. Con lo que hay en el taller: la repisa con barra sale de una tabla y de un fierro, y la lista lo muestra ──────────────
await page.click('[data-receta="repisa-con-barra"]');
await page.waitForFunction(() => /barra/i.test(document.querySelector(".ficha h2").textContent));
assert.match(await page.textContent(".ficha"), /barra redonda/i, "la ficha nombra lo que no corta la CNC");
await page.click("[data-vista=lista]");
await page.waitForSelector(".compra");
assert.match(await page.textContent(".ficha"), /600 × 900/, "la lista dice con qué superficie de corte se cuenta");
await capturar(page, "12-lista-repisa-es");

// ── 10. La mesa en inglés y en un celular: nada sin traducir en ningún paso, y nada que se salga a lo ancho ──────────────────
for (const [consulta, ancho] of [["?idioma=en", 1280], ["?idioma=es", 390]]) {
  page = await abrir(consulta, ancho);
  await page.waitForSelector(".ficha h2");
  await page.click("#abrir-nuevo");
  await page.waitForSelector(".mesa .opcion");
  for (const paso of ["tipo", "estilo", "material", "union", "pedido"]) {
    await page.waitForFunction((p) => window.Talla._pruebas.E.nuevo.paso === p, paso);
    if (paso === "material") {                    // las dos caras del material: lo que tengo y la plancha comprada
      if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en «Uso lo que tengo»");
      await sinDesborde(page, `la mesa (lo que tengo) a ${ancho} px`);
      await page.click('[data-con="plancha"]');
      await page.waitForSelector(".gruesos");
    }
    if (ancho > 600) {
      // Cada tarjeta se mira con el foco, que es lo mismo que el puntero: así toda explicación pasa por la traducción.
      for (const op of await page.$$eval(".opcion[data-op]", (xs) => xs.map((x) => x.dataset.op))) {
        await page.focus(`.opcion[data-op="${op}"]`);
        await page.waitForTimeout(110);
        await sinEscapes(page, `la mesa, paso «${paso}», mirando «${op}»`);
      }
      assert.deepEqual(await faltantes(page), [], `textos sin traducir en la mesa, paso «${paso}»`);
    }
    await sinDesborde(page, `la mesa, paso «${paso}», a ${ancho} px`);
    if (paso === "estilo") await capturar(page, ancho > 600 ? "13-mesa-estilo-en" : "14-mesa-estilo-390");
    if (paso !== "pedido") await page.click("#mesa-sigue");
  }
  await disenar(page);
  await page.waitForSelector(".propuesta");
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en la propuesta");
  await sinDesborde(page, `la propuesta a ${ancho} px`);
  // La lista de la propuesta trae frases de los motores («at the machine's limit»): tampoco se escapan dos veces.
  await page.click("[data-vista=lista]");
  await page.waitForSelector(".compra");
  await sinEscapes(page, "la lista de la propuesta");
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en la lista de la propuesta");
  await sinDesborde(page, `la lista de la propuesta a ${ancho} px`);
}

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
  const mira = () => estado(() => ({ pedido: { ...window.Talla._pruebas.pedido() }, pensando: window.Talla._pruebas.E.pensando,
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
  const llego = await estado(() => {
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

// ── 11. El corte: del proyecto al código G, con la simulación a la vista ─────────────────────────────────────────────────
// Lo que la fresa hace lo miden pruebas/corte.mjs (el motor y el revisor) y pruebas/test_app.py (guardar). Aquí va la
// pantalla: que sin la superficie de corte medida no se pueda guardar y se diga cómo arreglarlo, que la simulación dibuje lo
// que dice el código, y que la vista previa no finja que guardó un archivo.
const sim = (p) => p.evaluate((app) => window[app]._pruebas.sim(), APP);
/** Las pestañas de la ficha: cuántas son, en cuántas filas van y en cuántos lugares distintos empiezan (cuatro arriba y tres abajo
 *  comparten solo el primero: seis). */
const pestanias = (p) => p.$$eval(".pestanias button", (bs) => { const r = bs.map((b) => b.getBoundingClientRect());
  return [bs.length, new Set(r.map((x) => Math.round(x.top))).size, new Set(r.map((x) => Math.round(x.left))).size]; });
/** Elige un proyecto y espera a que su receta haya llegado: la pestaña que se mira no cambia al elegir otro. */
const elegir = async (p, id) => {
  await p.click(`.lista [data-receta="${id}"]`);
  await p.waitForFunction(([app, x]) => { const E = window[app]._pruebas.E; return !!E.receta && E.receta.id === x && !E.propuesta; }, [APP, id]);
};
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

// ── 12. El precio: la cuenta mientras se escribe, y la hoja para el cliente ───────────────────────────────────────────────
// La cuenta la mide pruebas/presupuesto.mjs y el PDF pruebas/test_app.py. Aquí va la pantalla: que Talla ponga el material y
// el tiempo, que el total siga lo que se teclea sin perder el foco, que las tarifas queden guardadas y el cliente no, y que
// lo que la interfaz manda de verdad lo acepte la app (bin/presupuesto.py) y salga un PDF.
const cobro = (p) => p.evaluate((app) => window[app]._pruebas.cobro(), APP);
const carpeta = (p) => p.evaluate((app) => window[app]._pruebas.carpeta(), APP);
const tarifas = (p) => p.evaluate((app) => JSON.parse(window[app]._pruebas.E.config.presupuesto || "{}"), APP);
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.click("[data-vista=precio]");
await page.waitForSelector(".cobro");
assert.equal(await page.textContent("#cobro-total"), "$0", "sin valores no hay total");
assert.ok(await page.locator("#cobro-guardar").isDisabled(), "ni se puede guardar");
assert.match(await page.textContent("#cobro-dice"), /Anota al menos un valor/, "y se dice qué falta");
// Lo que Talla pone: las planchas y los minutos salen del plan de corte.
const delPlan = await page.evaluate((app) => { const p = window[app]._pruebas.plan().plan;
  return { programas: p.programas.length, corte: p.programas.reduce((s, x) => s + x.tiempo, 0), planchas: new Set(p.hojas.map((h) => h.plancha)).size }; }, APP);
assert.equal(await page.inputValue("#cobro-planchas"), String(delPlan.planchas), "las planchas son las del plan de corte");
const minutos = Number(await page.inputValue("#cobro-minMaquina"));
assert.ok(minutos % 5 === 0 && minutos >= delPlan.corte + delPlan.programas * 10 && minutos < delPlan.corte + delPlan.programas * 10 + 5,
  `los minutos son el corte más diez por programa, hacia arriba (${minutos} de ${delPlan.corte.toFixed(1)} en ${delPlan.programas})`);
assert.match(await page.textContent(".cobro"), /es un cálculo de Talla, no una medición/, "y se dice que ese tiempo no está medido");
// Se teclea como se escribe la plata en Chile, y la cuenta sigue sin repintar: el foco no se pierde.
await page.evaluate(() => { document.getElementById("cobro-total").dataset.mismo = "1"; });
await page.fill("#cobro-valorPlancha", "24.990");
assert.equal(await page.textContent("#cobro-monto-material"), "$" + (24990 * delPlan.planchas).toLocaleString("es-CL"), "«24.990» son veinticuatro mil");
assert.equal(await page.evaluate(() => document.activeElement.id), "cobro-valorPlancha", "el casillero sigue con el foco");
await page.fill("#cobro-minMaquina", "45");
await page.fill("#cobro-horaMaquina", "15000");
assert.equal(await page.textContent("#cobro-monto-maquina"), "$11.250", "45 minutos a 15.000 la hora");
await page.fill("#cobro-minMano", "90");
await page.fill("#cobro-horaMano", "8.000");
assert.equal(await page.textContent("#cobro-monto-mano"), "$12.000");
await page.fill("#cobro-otrosTexto", "Despacho a Ñuñoa");
await page.fill("#cobro-otros", "3500");
assert.equal(await page.textContent("#cobro-monto-otros"), "$3.500");
const total = 24990 * delPlan.planchas + 11250 + 12000 + 3500;
assert.equal(await page.textContent("#cobro-total"), "$" + total.toLocaleString("es-CL"), "el total es la suma de las cuatro líneas");
assert.equal(await page.evaluate(() => document.getElementById("cobro-total").dataset.mismo), "1", "y nada de esto volvió a pintar la pantalla");
assert.ok(await page.locator("#cobro-guardar").isEnabled(), "con una cuenta ya se puede guardar");
await page.fill("#cobro-cliente", "Ana Pérez");
await page.fill("#cobro-taller", "Taller Soto");
await page.fill("#cobro-nota", "Incluye lijado. No incluye despacho.");
await page.check("#cobro-detalle");
// Las tarifas quedan guardadas en este computador. El cliente y lo de este proyecto, no.
let guardadas = await tarifas(page);
assert.deepEqual([guardadas.horaMaquina, guardadas.horaMano, guardadas.planchas["mdf-15"], guardadas.taller, guardadas.detalle], [15000, 8000, 24990, "Taller Soto", true],
  "los valores del taller quedan en la config");
assert.ok(!/Ana|Despacho|3500/.test(JSON.stringify(guardadas)), "el nombre del cliente y lo de este proyecto no se guardan");
await capturar(page, "18-precio-es");
// Guardar: en la vista previa no hay disco, y se dice.
await page.click("#cobro-guardar");
await page.waitForSelector("#cobro-dice .aviso-bueno");
assert.match(await page.textContent("#cobro-dice"), /vista previa[\s\S]*no se guardan archivos/, "la vista previa dice que no guardó nada");
assert.equal(await page.locator(".cobro .corte-listo").count(), 0, "y no muestra un PDF que no existe");
// Lo que salió hacia la app: el id y la cuenta ya hecha, como datos.
const mandado = await cobro(page);
assert.deepEqual(Object.keys(mandado).sort(), ["datos", "id"], "a la app le llegan el id y los datos, nada más");
assert.equal(mandado.id, "banco-nordico");
const hoja = JSON.parse(mandado.datos);
assert.deepEqual([hoja.nombre, hoja.cliente, hoja.taller, hoja.total, hoja.detalle, hoja.moneda, hoja.validez], ["Banco nórdico", "Ana Pérez", "Taller Soto", total, true, "$", 15]);
assert.equal(hoja.lineas.reduce((s, l) => s + l.monto, 0), hoja.total, "los montos que se mandan suman el total");
assert.deepEqual(hoja.lineas.map((l) => l.texto), ["Material: MDF de 15 mm", "Corte en la CNC: 45 min", "Trabajo a mano: 1 h 30 min", "Despacho a Ñuñoa"],
  "cada línea va en palabras, como la va a leer el cliente");
assert.deepEqual(hoja.piezas.map((x) => x.nombre), ["Asiento", "Lateral", "Faldon"], "y las piezas, con su nombre para leer");
assert.equal(hoja.figuras.length, 2, "con el dibujo armado y el abierto");
assert.ok(hoja.piezas.length >= 3 && hoja.piezas.every((x) => x.nombre && x.cantidad >= 1 && x.ancho > 0 && x.alto > 0 && x.grueso === 15), "y las piezas con sus medidas");
// El contrato de verdad: eso mismo, pasado a bin/presupuesto.py como lo pasa la app, sale en PDF.
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-precio-"));
  try {
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    execFileSync("python3", [path.join(UI, "..", "bin", "presupuesto.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos"), TALLA_HOY: "2026-03-10" }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.archivo, salio.paginas], [true, "Presupuesto.pdf", 2], `la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    const pdf = fs.readFileSync(path.join(tmp, "Talla", "banco-nordico", "Presupuesto.pdf"));
    assert.ok(pdf.subarray(0, 8).toString("latin1") === "%PDF-1.4" && pdf.length > 3000, "y el PDF queda en la carpeta del proyecto");
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.copyFileSync(path.join(tmp, "Talla", "banco-nordico", "Presupuesto.pdf"), path.join(CAPTURAS, "Presupuesto.pdf")); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// Lo que responde la app de verdad: dónde quedó, y dos botones para abrirlo.
await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", archivo: "Presupuesto.pdf", paginas: 2 }), APP);
await page.waitForSelector(".cobro .corte-listo");
assert.match(await page.textContent(".cobro .corte-listo"), /\/casa\/ana\/Talla\/banco-nordico\/Presupuesto\.pdf/, "guardado: se dice dónde quedó el PDF");
await page.click("#cobro-abrir");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "presupuesto" }, "«Abre el PDF» pide el presupuesto de ese proyecto");
await page.click("#cobro-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "carpeta" }, "y «Abre la carpeta», su carpeta");
await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "presupuesto" }), APP);
await page.waitForFunction(() => /No encontré el PDF/.test((document.querySelector(".pz-toast") || {}).textContent || ""));
await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "C:\\Talla\\banco-nordico", archivo: "Presupuesto.pdf" }), APP);
await page.waitForFunction(() => /C:\\Talla\\banco-nordico\\Presupuesto\.pdf/.test(document.querySelector(".cobro .corte-ruta").textContent), null, { timeout: 5000 });
// Un valor que cambia después de guardar: lo guardado ya no es lo que está en pantalla, y se deja de anunciar.
await page.fill("#cobro-otros", "4.000");
assert.equal(await page.locator(".cobro .corte-listo").count(), 0, "al cambiar la cuenta ya no se anuncia el PDF anterior");
assert.equal(await page.textContent("#cobro-total"), "$" + (total + 500).toLocaleString("es-CL"));
// Lo que la app rechaza se dice con sus palabras.
await page.click("#cobro-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].presupuestoGuardado({ ok: false, error: "Los montos no suman el total. No se guardó nada." }); }, APP);
await page.waitForSelector("#cobro-dice .corte-malos");
assert.match(await page.textContent("#cobro-dice .corte-malos"), /Los montos no suman el total/, "rechazado: se dice por qué");
// Un casillero vacío vuelve a lo que calcula Talla.
await page.fill("#cobro-planchas", "3");
assert.equal(await page.textContent("#cobro-monto-material"), "$74.970", "con tres planchas, tres veces el valor");
await page.fill("#cobro-planchas", "");
await page.locator("#cobro-planchas").blur();
await page.waitForFunction((n) => document.getElementById("cobro-planchas").value === n, String(delPlan.planchas));
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio");
await sinEscapes(page, "el precio");
// Las tarifas siguen ahí al mirar otro proyecto; lo de aquel proyecto, no.
await elegir(page, "caja-sin-tornillos");
await page.waitForSelector(".cobro");
assert.equal(await page.inputValue("#cobro-horaMaquina"), "15000", "el valor de la hora de máquina es del taller, no del proyecto");
assert.equal(await page.inputValue("#cobro-valorPlancha"), "24990", "y el de la plancha, de ese material y ese grueso");
assert.deepEqual([await page.inputValue("#cobro-cliente"), await page.inputValue("#cobro-otros"), await page.inputValue("#cobro-minMano")], ["", "", ""], "el cliente y los extras son de cada proyecto");
// Una propuesta sin guardar se puede cotizar a ojo, pero el PDF se hace de un proyecto guardado.
await nuevoDeEjemplo(page, "Más alta");
await page.click("[data-vista=precio]");
await page.waitForSelector(".cobro");
assert.ok(await page.locator("#cobro-guardar").isDisabled(), "con una propuesta sin guardar no se escribe el presupuesto");
assert.match(await page.textContent("#cobro-dice"), /Guarda primero el proyecto/, "y se dice qué hacer primero");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio de una propuesta");

// En inglés y en un celular: nada en español, la plata con su coma, nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "repisa-con-barra");
  await page.click("[data-vista=precio]");
  await page.waitForSelector(".cobro");
  assert.match(await page.textContent(".cobro"), /What to charge for this[\s\S]*Save the quote as a PDF/, "la pestaña está en inglés");
  assert.equal(await page.inputValue("#cobro-planchas"), "2", "la repisa ocupa dos tablas");
  await page.fill("#cobro-valorPlancha", "24.990");
  await page.fill("#cobro-horaMaquina", "15,000");
  await page.fill("#cobro-minMano", "135");
  await page.fill("#cobro-horaMano", "8000");
  await page.fill("#cobro-otrosTexto", "Delivery");
  await page.fill("#cobro-otros", "1234567");
  assert.equal(await page.textContent("#cobro-monto-material"), "$49,980", "en inglés los miles van con coma");
  assert.equal(await page.textContent("#cobro-monto-mano"), "$18,000");
  assert.match(await page.textContent(".cobro"), /This project includes: [^.]*\d+ × /, "y recuerda lo que el proyecto lleva y no es plancha");
  await page.click("#cobro-guardar");
  await page.waitForSelector("#cobro-dice .aviso-bueno");
  const enIngles = JSON.parse((await cobro(page)).datos);
  assert.ok(enIngles.lleva.length >= 1 && enIngles.lleva.every((x) => /^\d+ × \S/.test(x)), "lo que lleva va también al PDF");
  assert.deepEqual(enIngles.lineas.map((l) => l.texto.replace(/:.*/, "")), ["Material", "CNC cutting", "Hand work", "Delivery"], "lo que va al PDF sale en el idioma de la pantalla");
  assert.match(enIngles.lineas[2].texto, /2 h 15 min$/);
  await page.evaluate((app) => window[app].presupuestoGuardado({ ok: true, carpeta: "/casa/ana/Talla/repisa-con-barra", archivo: "Quote.pdf" }), APP);
  await page.waitForSelector(".cobro .corte-listo");
  await sinEscapes(page, `el precio, en inglés, a ${ancho} px`);
  await sinDesborde(page, `el precio a ${ancho} px`);
  assert.ok(await page.$$eval(".cobro input, .cobro textarea, .cobro button, .cobro output", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún casillero ni botón queda fuera de la pantalla a ${ancho} px`);
  assert.deepEqual(await pestanias(page), [7, 2, 6], `las pestañas van en dos filas, cuatro y tres, a ${ancho} px`);
  assert.ok(await page.$$eval(".pestanias button", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `y ninguna queda cortada a ${ancho} px`);
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en el precio, en inglés");
  await capturar(page, ancho > 600 ? "19-precio-en" : "20-precio-390");
}

// ── 12a. El PDF del proyecto: lo que se lleva al taller, sin precios ──────────────────────────────────────────────────────
// Los planos y los pasos los mide pruebas/hojas.mjs, y el PDF pruebas/test_hojas.py. Aquí va el contrato de verdad: lo que la
// interfaz manda de cada ejemplo, en español y en inglés, lo acepta bin/hojas.py y sale un PDF. Y la ficha: el botón, la
// vista previa que no guarda, dónde quedó, los dos botones para abrirlo y lo que la app rechaza, dicho con sus palabras.
const hojasMandadas = (p) => p.evaluate((app) => window[app]._pruebas.hojas(), APP);
const aHojas = (mandado, idioma) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-hojas-"));
  try {
    fs.mkdirSync(path.join(tmp, "datos"));
    if (idioma === "en") fs.writeFileSync(path.join(tmp, "datos", "config.json"), JSON.stringify({ idioma_ui: "en" }));
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    execFileSync("python3", [path.join(UI, "..", "bin", "hojas.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos"), TALLA_HOY: "2026-03-10" }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    const pdf = salio.ok ? fs.readFileSync(path.join(tmp, "Talla", mandado.id, salio.archivo)) : null;
    if (pdf && CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(CAPTURAS, `${mandado.id}-${salio.archivo}`), pdf); }
    return { salio, pdf };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
};
const NOTAS = { es: ["Las medidas", "La escala", "Las fresas", "La superficie de corte", "El tiempo y las planchas"],
  en: ["The measurements", "The scale", "The bits", "The cutting area", "The time and the sheets"] };
for (const idioma of ["es", "en"]) {
  page = await abrir("?idioma=" + idioma);
  await page.waitForSelector(".ficha h2");
  const ids = await page.$$eval(".lista [data-receta]", (xs) => [...new Set(xs.map((x) => x.dataset.receta))]);
  assert.ok(ids.length >= 4, "están los ejemplos");
  for (const id of ids) {
    await elegir(page, id);
    await page.waitForSelector("#hojas-guardar");
    assert.ok(!/\$/.test(await page.textContent(".zona-hojas")), "la zona del PDF no habla de plata");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    if (idioma === "es") assert.match(await page.textContent(".zona-hojas"), /vista previa[\s\S]*no se guardan archivos/, "la vista previa dice que no guardó nada");
    const mandado = await hojasMandadas(page);
    assert.deepEqual(Object.keys(mandado).sort(), ["datos", "id", "receta"], "a la app le llegan el id, la receta y los datos, nada más");
    const receta = JSON.parse(mandado.receta), x = JSON.parse(mandado.datos);
    assert.equal(mandado.id, id);
    assert.equal(receta.id, id, "la receta es la del proyecto que se mira");
    assert.equal(x.planos.length, receta.piezas.length, `${id}: un plano por pieza`);
    assert.equal(x.pasos.length, (receta.armado || []).length, `${id}: un paso por paso del armado`);
    assert.ok(!("total" in x) && !("lineas" in x) && !("moneda" in x) && !("cliente" in x), `${id}: el PDF del proyecto no lleva montos ni cliente`);
    assert.deepEqual(x.notas.map((n) => n[0]).slice(0, 5), NOTAS[idioma], `${id}: lo que Talla no ha medido, en el idioma de la pantalla`);
    // El contrato de verdad: eso mismo, pasado a bin/hojas.py como lo pasa la app, sale en PDF.
    const { salio, pdf } = aHojas(mandado, idioma);
    assert.deepEqual([salio.ok, salio.archivo], [true, idioma === "en" ? "Project.pdf" : "Proyecto.pdf"], `${id}: la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    assert.ok(salio.paginas >= 2 + receta.piezas.length, `${id}: portada, lo que necesitas y un plano por pieza (${salio.paginas} hojas)`);
    assert.ok(pdf.subarray(0, 8).toString("latin1") === "%PDF-1.4", `${id}: y el PDF queda en la carpeta del proyecto`);
  }
  // La lámpara es de dos materiales: cada pieza dice el suyo, en la lista y en su plano.
  if (ids.includes("lampara-de-mesa")) {
    await elegir(page, "lampara-de-mesa");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    const x = JSON.parse((await hojasMandadas(page)).datos);
    assert.ok(new Set(x.piezas.map((p) => p.grueso)).size === 2 && x.piezas.every((p) => p.material), "con dos materiales, cada pieza dice el suyo");
    assert.deepEqual(x.planos.map((p) => p.textos.material), x.piezas.map((p) => p.material), "y su plano dice el mismo");
  }
  if (idioma === "en") {
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en el PDF del proyecto, en inglés");
    // Lo que la app rechaza se dice con sus palabras, traducidas.
    // El pedido sale 30 ms después del clic: se espera la respuesta de la vista previa, para que no llegue después del rechazo.
    await elegir(page, "banco-nordico");
    await page.click("#hojas-guardar");
    await page.waitForSelector(".zona-hojas .aviso-bueno");
    await page.evaluate((app) => window[app].hojasGuardadas({ ok: false, error: "El plano de «lateral» no cuadra con la receta. No se guardó nada." }), APP);
    await page.waitForSelector(".zona-hojas .corte-malos");
    assert.match(await page.textContent(".zona-hojas .corte-malos"), /The plan of “lateral” does not match the recipe/, "rechazado: se dice por qué, en inglés");
    await sinEscapes(page, "el PDF del proyecto, en inglés");
  }
}
// Lo que responde la app de verdad: dónde quedó, y dos botones para abrirlo.
await elegir(page, "banco-nordico");
await page.evaluate((app) => window[app].hojasGuardadas({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", archivo: "Project.pdf", paginas: 6 }), APP);
await page.waitForSelector(".zona-hojas .corte-ruta");
assert.match(await page.textContent(".zona-hojas .corte-ruta"), /\/casa\/ana\/Talla\/banco-nordico\/Project\.pdf/, "guardado: se dice dónde quedó el PDF");
await page.click("#hojas-abrir");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "proyecto" }, "«Abre el PDF» pide el PDF de ese proyecto");
await page.click("#hojas-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "carpeta" }, "y «Abre la carpeta», su carpeta");
await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "proyecto" }), APP);
await page.waitForFunction(() => /could not find the project PDF/.test((document.querySelector(".pz-toast") || {}).textContent || ""));
// A lo ancho de un celular, nada se sale.
page = await abrir("?idioma=es", 390);
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.waitForSelector("#hojas-guardar");
await sinDesborde(page, "el PDF del proyecto a 390 px");

// ── 12b. Imprimir en 3D: el modelo, la escala, la impresora y lo que se manda a guardar ────────────────────────────────────
// El modelo lo mide pruebas/modelo.mjs y el guardado pruebas/test_app.py. Aquí va la pantalla y el contrato de verdad: lo que
// la interfaz manda pasa por bin/modelo.py como lo pasa la app, y quedan el STL, el 3MF y la guía.
const modeloMandado = (p) => p.evaluate((app) => window[app]._pruebas.modelo(), APP);
const impresora = (p) => p.evaluate((app) => window[app]._pruebas.E.config.impresora || "", APP);
const diceElToast = (p, patron) => p.waitForFunction((x) => new RegExp(x).test((document.getElementById("toast") || {}).textContent || ""), patron);
const elegida = (p) => p.$eval('.m3d-escala[aria-pressed="true"]', (b) => b.dataset.m3dEscala);
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await elegir(page, "banco-nordico");
await page.click("[data-vista=modelo]");
await page.waitForSelector(".m3d");
assert.deepEqual(await page.$$eval(".m3d-modo", (bs) => bs.map((b) => [b.dataset.m3dQue, b.getAttribute("aria-pressed")])), [["armado", "true"], ["piezas", "false"]],
  "se parte por el proyecto armado");
assert.equal(await page.locator(".m3d-escala").count(), 11, "hay una fila por escala");
assert.equal(await elegida(page), "5", "con la impresora de fábrica, al banco le conviene 1:5");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="5"]'), /172 × 60 × 90 mm[\s\S]*Conviene/, "y la fila dice lo que mide y que conviene");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="1"]'), /860 × 300 × 450 mm[\s\S]*No cabe/, "a tamaño real no cabe, y se dice");
assert.match(await page.textContent('.m3d-escala[data-m3d-escala="50"]'), /Muy delgado/, "a 1:50 queda muy delgado, y se dice");
assert.match(await page.textContent(".m3d-queda"), /A escala 1:5, el proyecto armado mide 172 × 60 × 90 mm\. Las piezas quedan de 3 mm de grueso\./);
assert.match(await page.textContent("#m3d-impresora"), /Talla usa 220 × 220 × 250 mm, la medida más común/, "sin una impresora anotada se dice cuál se usa");
assert.match(await page.textContent(".m3d"), /El código de tu impresora lo escribe tu programa de impresión[\s\S]*Nadie ha impreso todavía un modelo de Talla/,
  "se dice quién escribe el código de la impresora, y que nadie lo ha impreso");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "un proyecto guardado se puede pasar a modelo");
// Lo que no cabe o queda delgado se avisa, y no bloquea: con una impresora no se rompe nada.
await page.click('[data-m3d-escala="2"]');
assert.match(await page.textContent(".m3d"), /A esta escala el proyecto armado no cabe en tu impresora\./, "1:2 no cabe: se avisa");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "y el aviso no apaga el botón");
await page.click('[data-m3d-escala="50"]');
assert.match(await page.textContent(".m3d"), /A esta escala las piezas quedan de 0\.3 mm de grueso: muy delgadas para imprimirlas bien\./);
// Las piezas sueltas: vuelve a la escala que conviene, y se dice en cuántas camas van.
await page.click('[data-m3d-que="piezas"]');
assert.equal(await elegida(page), "5", "al cambiar de manera vuelve la escala que conviene");
assert.match(await page.textContent(".m3d-queda"), /Las 5 piezas van en 1 cama\./);
await page.click('[data-m3d-escala="2"]');
assert.match(await page.textContent(".m3d"), /A esta escala no caben en tu impresora: asiento-1, lateral-1, lateral-2, faldon-1, faldon-2\. Cada una va sola en su archivo\./,
  "lo que no cabe se nombra en una sola frase");
assert.match(await page.textContent(".m3d-queda"), /Las 5 piezas salen en 5 archivos\./);
// La impresora: una medida que no puede ser no se guarda. (Va antes que cualquier otro aviso: los avisos hacen fila.)
// Los casilleros parten vacíos: con uno solo escrito se espera, y con los tres se revisa.
await page.fill("#m3d-ancho", "9");
await page.fill("#m3d-fondo", "220");
assert.equal(await impresora(page), "", "con un casillero vacío todavía no se guarda nada");
await page.fill("#m3d-alto", "250");
await page.locator("#m3d-alto").blur();
await diceElToast(page, "cada lado de la impresora va entre 50 y 2000 mm");
assert.equal(await impresora(page), "", "una impresora de 9 mm no se guarda");
// Una de verdad: se guarda al pasar de un casillero al otro, sin perder el foco, y cambia lo que conviene.
await page.fill("#m3d-ancho", "120");
await page.press("#m3d-ancho", "Tab");
assert.equal(await page.evaluate(() => document.activeElement.id), "m3d-fondo", "al pasar al casillero siguiente, el foco queda ahí");
await page.fill("#m3d-fondo", "120");
await page.fill("#m3d-alto", "120");
await page.locator("#m3d-alto").blur();
assert.equal(await impresora(page), "120x120x120", "la medida de la impresora queda en la config");
assert.deepEqual([await page.inputValue("#m3d-ancho"), await page.inputValue("#m3d-fondo"), await page.inputValue("#m3d-alto")], ["120", "120", "120"], "y los casilleros siguen como se escribieron");
assert.match(await page.textContent("#m3d-impresora"), /queda guardada en este computador/);
assert.notEqual(await elegida(page), "5", "en una impresora más chica conviene otra escala");
assert.match(await page.textContent('.m3d-escala[aria-pressed="true"]'), /Conviene/);
for (const id of ["ancho", "fondo", "alto"]) await page.fill("#m3d-" + id, "");
await page.locator("#m3d-alto").blur();
assert.equal(await impresora(page), "", "con los tres casilleros vacíos vuelve la impresora de fábrica");
assert.equal(await elegida(page), "5");
await capturar(page, "20b-imprimir3d-es");
// Guardar, de las dos maneras: en la vista previa no hay disco, y se dice. Lo que salió hacia la app pasa por bin/modelo.py
// como lo pasa la app, y quedan los archivos.
for (const que of ["armado", "piezas"]) {
  await page.click(`[data-m3d-que="${que}"]`);
  await page.click("#m3d-guardar");
  await page.waitForSelector("#m3d-dice .aviso-bueno");
  assert.match(await page.textContent("#m3d-dice"), /vista previa[\s\S]*no se guardan archivos/, `${que}: la vista previa dice que no guardó nada`);
  assert.equal(await page.locator(".m3d .corte-listo").count(), 0, "y no muestra archivos que no existen");
  const mandado3d = await modeloMandado(page);
  assert.deepEqual(Object.keys(mandado3d).sort(), ["id", "modelo"], "a la app le llegan el id y el modelo, nada más");
  assert.equal(mandado3d.id, "banco-nordico");
  const m3d = JSON.parse(mandado3d.modelo);
  assert.deepEqual([m3d.que, m3d.escala, m3d.camas.length, m3d.camas[0].cuerpos.map((x) => x.nombre).sort()],
    [que, 5, 1, ["asiento-1", "faldon-1", "faldon-2", "lateral-1", "lateral-2"]], `${que}: van las cinco piezas del banco, a 1:5, en un archivo`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-modelo-"));
  try {
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado3d));
    execFileSync("python3", [path.join(UI, "..", "bin", "modelo.py"), "guardar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.que, salio.escala, salio.leeme, salio.archivos.length], [true, que, 5, "LEEME-3D.txt", 1], `la app acepta lo que manda la interfaz (${JSON.stringify(salio).slice(0, 300)})`);
    const a = salio.archivos[0], en = path.join(tmp, "Talla", "banco-nordico");
    assert.equal(a.nombre, `banco-nordico-${que}-1a5`);
    assert.deepEqual(fs.readdirSync(en).sort(), ["LEEME-3D.txt", a.nombre + ".3mf", a.nombre + ".stl"], "quedan el STL, el 3MF y la guía");
    assert.equal(fs.statSync(path.join(en, a.nombre + ".stl")).size, 84 + 50 * a.triangulos, "el STL pesa lo que pesan sus triángulos");
    assert.equal(fs.readFileSync(path.join(en, a.nombre + ".3mf")).subarray(0, 2).toString("latin1"), "PK", "y el 3MF es un zip");
    if (que === "armado") assert.deepEqual(a.mide, [172, 60, 90], "el banco armado a 1:5 mide 172 × 60 × 90 mm");
    else assert.ok(a.mide[0] <= 210 && a.mide[1] <= 210 && a.mide[2] === 3, `las piezas acostadas caben en la cama y miden 3 mm de alto (${a.mide})`);
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); for (const x of fs.readdirSync(en)) fs.copyFileSync(path.join(en, x), path.join(CAPTURAS, x)); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// Lo que responde la app de verdad: dónde quedó, los archivos con sus medidas y un botón para abrir la carpeta.
await page.click('[data-m3d-que="armado"]');
await page.click("#m3d-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].modeloGuardado({ ok: true, carpeta: "/casa/ana/Talla/banco-nordico", leeme: "LEEME-3D.txt", que: "armado", escala: 5,
  archivos: [{ nombre: "banco-nordico-armado-1a5", cama: 1, cuerpos: 5, triangulos: 660, mide: [172, 60, 90] }] }); }, APP);
await page.waitForSelector(".m3d .corte-listo");
assert.match(await page.textContent(".m3d .corte-listo"), /\/casa\/ana\/Talla\/banco-nordico[\s\S]*banco-nordico-armado-1a5\.stl · banco-nordico-armado-1a5\.3mf — 172 × 60 × 90 mm/,
  "guardado: se dice dónde quedó y qué archivos son");
await page.click("#m3d-carpeta");
assert.deepEqual(await carpeta(page), { id: "banco-nordico", que: "modelo" }, "«Abre la carpeta» pide la del modelo de ese proyecto");
// Otra escala después de guardar: lo guardado ya no es lo que está en pantalla, y se deja de anunciar.
await page.click('[data-m3d-escala="8"]');
assert.equal(await page.locator(".m3d .corte-listo").count(), 0, "al cambiar la escala ya no se anuncia el modelo anterior");
// Lo que la app rechaza se dice con sus palabras, pieza por pieza.
await page.click("#m3d-guardar");
await page.evaluate((app) => { window[app]._pruebas.callar(); window[app].modeloGuardado({ ok: false, error: "El modelo no pasó la revisión. No se guardó nada.",
  problemas: [{ frase: "«{pieza}» no forma un sólido cerrado", valores: { pieza: "asiento-1" } }] }); }, APP);
await page.waitForSelector("#m3d-dice .corte-malos");
assert.match(await page.textContent("#m3d-dice .corte-malos"), /El modelo no pasó la revisión\. No se guardó nada\.[\s\S]*«asiento-1» no forma un sólido cerrado/, "rechazado: se dice por qué");
assert.ok(await page.locator("#m3d-guardar").isEnabled(), "y se puede intentar de nuevo");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D");
await sinEscapes(page, "imprimir 3D");
// Una propuesta sin guardar se puede mirar a escala, pero el modelo se hace de un proyecto guardado.
await nuevoDeEjemplo(page, "Más alta");
await page.click("[data-vista=modelo]");
await page.waitForSelector(".m3d");
assert.ok(await page.locator("#m3d-guardar").isDisabled(), "con una propuesta sin guardar no se escribe el modelo");
assert.match(await page.textContent("#m3d-dice"), /Guarda primero el proyecto/, "y se dice qué hacer primero");
assert.ok((await page.locator(".m3d-escala").count()) === 11, "las escalas se ven igual");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D de una propuesta");

// En inglés y en un celular: nada en español, nada que se salga a lo ancho.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "repisa-con-barra");
  await page.click("[data-vista=modelo]");
  await page.waitForSelector(".m3d");
  assert.match(await page.textContent(".m3d"), /3D print it[\s\S]*How you want it[\s\S]*Your printer[\s\S]*The size[\s\S]*Save the 3D model[\s\S]*Nobody has printed a Talla model yet/, "la pestaña está en inglés");
  assert.match(await page.textContent('.m3d-escala[aria-pressed="true"]'), /Best choice/);
  await page.click('[data-m3d-que="piezas"]');
  assert.match(await page.textContent(".m3d-queda"), /The \d+ parts go on 1 bed\./);
  await page.click('[data-m3d-escala="1"]');
  assert.match(await page.textContent(".m3d"), /At this scale these do not fit in your printer: [a-z0-9, -]+\. Each one goes alone in its own file\./);
  await page.click("#m3d-guardar");
  await page.waitForSelector("#m3d-dice .aviso-bueno");
  assert.match(await page.textContent("#m3d-dice"), /browser preview[\s\S]*no files are saved here/);
  await page.evaluate((app) => window[app].modeloGuardado({ ok: true, carpeta: "/casa/ana/Talla/repisa-con-barra", leeme: "README-3D.txt", que: "piezas", escala: 1,
    archivos: [1, 2, 3].map((k) => ({ nombre: `repisa-con-barra-piezas-1a1-cama${k}`, cama: k, cuerpos: 1, triangulos: 100, mide: [600, 200.5, 18] })) }), APP);
  await page.waitForSelector(".m3d .corte-listo");
  assert.equal(await page.locator(".m3d .corte-listo li").count(), 3, "un renglón por archivo");
  await sinEscapes(page, `imprimir 3D, en inglés, a ${ancho} px`);
  await sinDesborde(page, `imprimir 3D a ${ancho} px`);
  assert.ok(await page.$$eval(".m3d input, .m3d button", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún casillero ni botón queda fuera de la pantalla a ${ancho} px`);
  assert.ok(await page.$$eval(".m3d-escala", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `ninguna fila de escala se sale de su caja a ${ancho} px`);
  assert.deepEqual(await pestanias(page), [7, 2, 6], `las pestañas van en dos filas, cuatro y tres, a ${ancho} px`);
  assert.ok(await page.$$eval(".pestanias button", (bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `y ninguna queda cortada a ${ancho} px`);
  if (ancho > 600) assert.deepEqual(await faltantes(page), [], "textos sin traducir en imprimir 3D, en inglés");
  await capturar(page, ancho > 600 ? "20c-imprimir3d-en" : "20d-imprimir3d-390");
}

// ── 13. Compartir: publicar un proyecto con su foto, y los proyectos de la comunidad ─────────────────────────────────────
// Los formatos los mide pruebas/test_app.py. Aquí va la pantalla y el contrato de verdad: la foto que arma el navegador
// (achicada y vuelta a dibujar) pasa por bin/publicar.py como la pasa la app, y el paquete sale sin los datos de la cámara.
const paquete = (p) => p.evaluate((app) => window[app]._pruebas.paquete(), APP);
const aviso = (p, patron) => p.waitForFunction((t) => new RegExp(t).test((document.getElementById("toast") || {}).textContent || ""), patron);
const RASTROS = ["GPS-DE-PRUEBA", "Exif", "casa de Ana"];
/** Una foto como la de un teléfono: grande, y con un bloque EXIF (donde va la ubicación) y un comentario adentro. */
// `n` cambia los colores y el nombre: fotos distintas del mismo teléfono (con 0, la de siempre).
const fotoDeTelefono = async (p, carpeta, n = 0) => {
  const b64 = await p.evaluate((n) => {
    const c = document.createElement("canvas");
    c.width = 3000; c.height = 2000;
    const g = c.getContext("2d");
    const f = g.createLinearGradient(0, 0, 3000, 2000);
    f.addColorStop(0, "#c8a26b"); f.addColorStop(1, "#2f4a3a");
    g.fillStyle = f; g.fillRect(0, 0, 3000, 2000);
    for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${(i * 37 + n * 53) % 360} 60% ${30 + (i % 5) * 10}%)`; g.fillRect((i * 331) % 2900, (i * 197) % 1900, 90, 60); }
    return c.toDataURL("image/jpeg", 0.92).split(",")[1];
  }, n);
  const jpeg = Buffer.from(b64, "base64");
  const bloque = (marca, texto) => { const cuerpo = Buffer.from(texto, "latin1"), largo = Buffer.alloc(2); largo.writeUInt16BE(cuerpo.length + 2);
    return Buffer.concat([Buffer.from([0xff, marca]), largo, cuerpo]); };
  const sucia = Buffer.concat([jpeg.subarray(0, 2), bloque(0xe1, "Exif\0\0GPS-DE-PRUEBA -33.4489,-70.6693 Telefono de Ana"), bloque(0xfe, "Sacada en la casa de Ana"), jpeg.subarray(2)]);
  for (const rastro of RASTROS) assert.ok(sucia.includes(rastro), "la foto de la prueba trae de verdad lo que no se publica");
  const ruta = path.join(carpeta, `IMG_${2041 + n}.jpg`);
  fs.writeFileSync(ruta, sucia);
  return ruta;
};
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-publicar-"));
  try {
    page = await abrir("?idioma=es");
    await page.waitForSelector(".ficha h2");
    assert.equal(await page.locator("#publicar").count(), 0, "un proyecto que viene con Talla no se publica: no es de la persona");
    await nuevoDeEjemplo(page, "Un banco para la entrada");
    assert.equal(await page.locator("#publicar").count(), 0, "una propuesta sin guardar tampoco");
    await page.click("#guardar");
    await page.waitForSelector("#publicar");
    assert.ok(await page.locator("#publicar").isEnabled(), "un proyecto propio, guardado y sin nada pendiente, se puede publicar");
    const mia = await page.evaluate((app) => window[app]._pruebas.E.receta, APP);
    // El diálogo: qué se publica, qué no, y la foto primero.
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    const dice = await page.textContent(".pz-dialogo");
    assert.match(dice, /Lo que se publica[\s\S]*El diseño entero[\s\S]*Una foto del proyecto ya hecho/, "dice qué se publica");
    assert.match(dice, /Nada más sale de tu computador: ni tus precios, ni lo que tienes en el taller, ni lo que le escribiste a tu IA/, "y qué no");
    assert.match(dice, /Queda público y a nombre de tu cuenta de GitHub[\s\S]*CC BY 4\.0/, "que queda público, a su nombre, y con qué licencia");
    assert.ok(await page.locator("#publicar-armar").isDisabled(), "sin foto no se arma nada");
    // Lo que no es una foto se dice, y no pasa.
    await page.setInputFiles("#foto", { name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("no es una foto") });
    await page.waitForSelector(".publicar .aviso-malo");
    assert.match(await page.textContent(".publicar .aviso-malo"), /no es una foto que pueda leer/);
    await page.setInputFiles("#foto", { name: "rota.jpg", mimeType: "image/jpeg", buffer: Buffer.from("esto no es un JPEG de verdad") });
    await page.waitForFunction(() => /No pude usar esa foto/.test((document.querySelector(".publicar .aviso-malo") || {}).textContent || ""));
    assert.ok(await page.locator("#publicar-armar").isDisabled(), "con una foto que no sirve tampoco");
    // Una foto de teléfono: 3000 × 2000, con la ubicación adentro.
    await page.setInputFiles("#foto", await fotoDeTelefono(page, tmp));
    await page.waitForSelector(".foto-vista img", { timeout: 15000 });
    assert.match(await page.textContent(".foto-vista figcaption"), /Así va: 1600 × 1067 px, \d+ KB\. Talla la achicó y le quitó lo que la cámara guarda adentro/,
      "se dice cómo va la foto: achicada y sin los datos de la cámara");
    assert.equal(await page.locator(".publicar .aviso-malo").count(), 0, "y el aviso de la foto anterior se va");
    await capturar(page, "21-publicar-es");
    await page.click("#publicar-armar");
    await page.waitForSelector(".publicar .aviso-vista");
    assert.match(await page.textContent(".publicar .aviso-vista"), /En la vista previa no se arma el paquete ni se publica nada/, "la vista previa dice que no armó nada");
    // Lo que salió hacia la app: el id y las dos fotos, ya achicadas y vueltas a dibujar. Nada más.
    const mandado = await paquete(page);
    assert.deepEqual(Object.keys(mandado).sort(), ["foto", "id", "miniatura"], "a la app le llegan el id y las dos fotos, nada más");
    assert.equal(mandado.id, mia.id);
    for (const campo of ["foto", "miniatura"]) {
      const crudo = Buffer.from(mandado[campo], "base64");
      assert.ok(crudo[0] === 0xff && crudo[1] === 0xd8, `${campo}: es un JPEG`);
      for (const rastro of RASTROS) assert.ok(!crudo.includes(rastro), `${campo}: no lleva «${rastro}»`);
    }
    // El contrato de verdad: eso mismo, pasado a bin/publicar.py como lo pasa la app, deja el paquete en la carpeta del proyecto.
    fs.mkdirSync(path.join(tmp, "datos", "recetas"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "datos", "recetas", mia.id + ".json"), JSON.stringify(mia));
    fs.writeFileSync(path.join(tmp, "entrada.json"), JSON.stringify(mandado));
    const BIN = path.join(UI, "..", "bin");
    execFileSync("python3", [path.join(BIN, "publicar.py"), "publicar", path.join(tmp, "entrada.json"), path.join(tmp, "salida.json")],
      { env: { ...process.env, HOME: tmp, TALLA_DATOS: path.join(tmp, "datos") }, timeout: 60000 });
    const salio = JSON.parse(fs.readFileSync(path.join(tmp, "salida.json"), "utf8"));
    assert.deepEqual([salio.ok, salio.id, salio.archivo], [true, mia.id, mia.id + "-talla.zip"], `la app acepta lo que manda la interfaz (${JSON.stringify(salio)})`);
    const zip = path.join(tmp, "Talla", mia.id, salio.archivo);
    assert.equal(fs.statSync(zip).size, salio.pesa, "y el paquete queda en la carpeta del proyecto");
    // Y el paquete se lee como lo va a leer el catálogo: la receta entera, sin autor, y las dos fotos de su tamaño y limpias.
    const guion = `
import json, sys
sys.path.insert(0, sys.argv[1])
import foto_formato, paquete
p = paquete.leer(open(sys.argv[2], "rb").read())
f = foto_formato.limpiar(p["foto"])
c = foto_formato.limpiar(p["miniatura"], foto_formato.MINIATURA["lado"], foto_formato.MINIATURA["peso"])
rastros = [x.decode() for x in (b"GPS-DE-PRUEBA", b"Exif", b"casa de Ana") if x in p["foto"] or x in p["miniatura"]]
print(json.dumps({"receta": p["receta"], "foto": [f[1], f[2], len(f[0])], "chica": [c[1], c[2], len(c[0])], "rastros": rastros}))`;
    const leido = JSON.parse(execFileSync("python3", ["-c", guion, BIN, zip], { encoding: "utf8", timeout: 60000 }));
    assert.deepEqual(leido.receta, mia, "en el paquete va el proyecto entero, igual al guardado");
    assert.deepEqual(leido.foto.slice(0, 2), [1600, 1067], "la foto grande, achicada a 1600 de lado");
    assert.deepEqual(leido.chica.slice(0, 2), [640, 427], "y la chica, a 640");
    assert.ok(leido.foto[2] <= 450 * 1024 && leido.chica[2] <= 120 * 1024, `las dos caben en su tope (${leido.foto[2]} y ${leido.chica[2]} bytes)`);
    assert.deepEqual(leido.rastros, [], "y ninguna trae la ubicación ni los datos de la cámara");
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); fs.copyFileSync(zip, path.join(CAPTURAS, salio.archivo)); }
    // Lo que responde la app de verdad: el paquete listo, y los pasos que hace la persona.
    await page.evaluate(([app, r]) => window[app].proyectoPublicado(r), [APP, salio]);
    await page.waitForSelector(".pasos-publicar");
    const listo = await page.textContent(".pz-dialogo");
    assert.ok(listo.includes(`El paquete está listo: ${salio.archivo} (${Math.max(1, Math.round(salio.pesa / 1024))} KB)`), "dice cómo se llama el archivo y cuánto pesa");
    assert.match(listo, /Arrastra el paquete al recuadro del formulario[\s\S]*Talla no manda nada sola: lo envías tú\. Una persona del proyecto lo revisa/, "y que lo envía la persona");
    await capturar(page, "22-publicar-listo-es");
    await page.click("#publicar-carpeta");
    assert.deepEqual(await carpeta(page), { id: mia.id, que: "paquete" }, "«Muéstrame el paquete» pide el paquete de ese proyecto");
    await page.click("#publicar-abrir");
    await aviso(page, "En la vista previa no se publica nada");
    await page.evaluate((app) => window[app].comunidadPublicada({ ok: true }), APP);
    await aviso(page, "Se abrió GitHub en tu navegador\\. Arrastra el paquete y envíalo tú");
    await page.evaluate((app) => window[app].carpetaAbierta({ ok: false, que: "paquete" }), APP);
    await aviso(page, "No encontré el paquete");
    // Lo que la app rechaza se dice con sus palabras, y el diálogo vuelve a la foto.
    await page.click(".pz-dialogo [data-pz-cerrar]");
    await page.click("#publicar");
    await page.waitForSelector(".pz-dialogo .publicar");
    await page.evaluate((app) => window[app].proyectoPublicado({ ok: false, error: "Esa foto no sirve.", detalle: "la foto mide demasiado" }), APP);
    await page.waitForFunction(() => /Esa foto no sirve/.test((document.querySelector(".publicar .aviso-malo") || {}).textContent || ""));
    assert.deepEqual(await faltantes(page), [], "textos sin traducir al publicar");
    await sinEscapes(page, "publicar");
    await page.click(".pz-dialogo [data-pz-cerrar]");

    // La galería. Sin haberse conectado, Talla pregunta antes de salir a internet.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    assert.match(await page.textContent(".galeria"), /Talla baja la lista desde un repositorio público de GitHub\. Bajar no manda nada tuyo/, "antes de bajar, se dice de dónde y que no manda nada");
    assert.equal(await page.locator(".obras .obra").count(), 0, "y no se baja nada sin que la persona lo pida");
    await capturar(page, "23-galeria-pregunta-es");
    await page.click("#galeria-traer");
    await page.waitForSelector(".obras .obra");
    const obras = await page.locator(".obras .obra").count();
    assert.ok(obras >= 4, `la galería muestra los proyectos (${obras})`);
    assert.match(await page.textContent(".galeria"), /En la vista previa, estos proyectos son de ejemplo y no traen foto/, "la vista previa dice que son de ejemplo");
    assert.match(await page.textContent(".obras .obra >> nth=0"), /@(ana-perez|matias-soto)/, "cada tarjeta dice quién lo publicó");
    // Los grupos: se ve una familia y el resto se esconde.
    const chips = await page.locator(".galeria [data-familia]").count();
    assert.ok(chips >= 3, "con proyectos de varias familias, se puede elegir cuál mirar");
    await page.click(".galeria [data-familia]:not([data-familia='']) >> nth=0");
    assert.ok(await page.locator(".obras .obra").count() < obras, "al elegir una familia se ven solo las suyas");
    await page.click(".galeria [data-familia='']");
    // Las fotos llegan después y se ponen en su lugar. Lo que no es una foto en base64 no entra a la página.
    const ids = await page.$$eval(".obras .obra", (bs) => bs.map((b) => b.dataset.obra));
    await page.evaluate(([app, a, b, foto]) => window[app].comunidadFotosTraidas({ ok: true, fotos: { [a]: foto, [b]: '"><img src=x onerror=alert(1)>', "No Es Un Id": foto } }), [APP, ids[0], ids[1], mandado.miniatura]);
    assert.match(await page.getAttribute(`.obras [data-obra="${ids[0]}"] img.foto`, "src"), /^data:image\/jpeg;base64,\/9j\//, "la foto que llega se ve en su tarjeta");
    assert.equal(await page.locator(`.obras [data-obra="${ids[1]}"] img`).count(), 0, "y un texto que no es una foto no se pone");
    assert.equal(await page.locator(".obra-grande img.foto").count(), 1, "la foto del que se mira va también en grande");
    await capturar(page, "24-galeria-es");
    // Bajar uno: queda en la lista, con quién lo hizo, y se abre.
    await page.click(`.obras [data-obra="${ids[1]}"]`);
    assert.equal(await page.getAttribute(`.obras [data-obra="${ids[1]}"]`, "aria-pressed"), "true");
    await page.click("#obra-bajar");
    await page.waitForSelector(".de-quien", { timeout: 15000 });
    assert.match(await page.textContent(".de-quien"), /^Diseño de @(ana-perez|matias-soto), de la comunidad de Talla\.$/, "el proyecto bajado dice de quién es");
    assert.equal(await page.locator(".galeria").count(), 0, "y la galería se cierra: se ve el proyecto");
    assert.match(await page.textContent(`.lista [data-receta="${ids[1]}"]`), /@(ana-perez|matias-soto)/, "en la lista también");
    assert.equal(await page.locator("#publicar").count(), 0, "lo que hizo otra persona no se publica de nuevo");
    assert.match(await page.textContent("#eliminar"), /Quita este proyecto/, "se puede quitar de la lista");
    // De vuelta en la galería, ese ya está: se abre, no se baja de nuevo.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    await page.click("#galeria-traer");
    await page.waitForSelector(".obras .obra");
    await page.click(`.obras [data-obra="${ids[1]}"]`);
    assert.match(await page.textContent(`.obras [data-obra="${ids[1]}"]`), /ya lo tienes/, "la tarjeta dice que ya lo tiene");
    assert.equal(await page.locator("#obra-bajar").count(), 0);
    await page.click("#obra-abrir");
    await page.waitForSelector(".de-quien");
    // Quitarlo: se pregunta, y sale de la lista.
    const habiaAntes = await page.evaluate((app) => window[app]._pruebas.E.recetas.length, APP);
    await page.click("#eliminar");
    await page.waitForSelector("[role=alertdialog]");
    assert.match(await page.textContent("[role=alertdialog]"), /Lo puedes bajar de nuevo/, "la pregunta dice que se puede bajar de nuevo");
    await page.click("[data-pz-confirmar=si]");
    await page.waitForFunction(([app, n]) => window[app]._pruebas.E.recetas.length === n - 1 && !window[app]._pruebas.E.eliminando, [APP, habiaAntes]);
    assert.equal(await page.locator(`.lista [data-receta="${ids[1]}"]`).count(), 0, "quitado, ya no está en la lista");
    // Lo que puede responder la app de verdad: sin conexión y sin lista, sin conexión con la última lista, y una lista rara.
    await page.click("#abrir-galeria");
    await page.waitForSelector(".galeria");
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: false, codigo: "sin_conexion", proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /No pude conectarme, y todavía no hay una lista bajada/.test(document.querySelector(".galeria").textContent));
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: false, codigo: "indice", proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /No encontré la lista de proyectos/.test(document.querySelector(".galeria").textContent));
    await page.evaluate((app) => window[app].comunidadProyectosTraidos({ ok: true, conectado: true, proyectos: [], bajados: [] }), APP);
    await page.waitForFunction(() => /Todavía no hay proyectos publicados\. El tuyo puede ser el primero/.test(document.querySelector(".galeria").textContent));
    const uno = { formato: 2, id: "silla-de-ana", categoria: "silla", nombre: { es: "<img src=x onerror=alert(1)> Silla" }, descripcion: { es: "Con <b>respaldo</b>." },
      material: { tipo: "terciado", grueso: 15 }, union: "caja-y-espiga", autor: "ana-perez" };
    await page.evaluate(([app, x]) => window[app].comunidadProyectosTraidos({ ok: true, conectado: false, bajados: ["../x", 7],
      proyectos: [x, { ...x, id: "Con Mayúsculas" }, { ...x, id: "sin-cuenta", autor: "Ana <ana@example.com>" }, "una frase", null] }), [APP, uno]);
    await page.waitForSelector(".obras .obra");
    assert.equal(await page.locator(".obras .obra").count(), 1, "de una lista rara se muestra solo lo que tiene forma de proyecto");
    assert.match(await page.textContent(".galeria"), /No pude conectarme\. Esta es la última lista que se bajó/, "sin conexión se ve la última lista, y se dice");
    assert.ok(await page.locator("#obra-bajar").isDisabled(), "pero sin conexión no se baja");
    assert.ok((await page.textContent(".obra-ficha h3")).includes("<img src=x onerror=alert(1)> Silla"), "un nombre con código se lee como texto");
    assert.equal(await page.locator(".galeria img[src=x], .galeria b").count(), 0, "y no se vuelve parte de la página");
    await page.evaluate((app) => window[app].comunidadBajado({ ok: false, id: "silla-de-ana", codigo: "danado" }), APP);
    await aviso(page, "No pude bajar ese proyecto");
    assert.deepEqual(await faltantes(page), [], "textos sin traducir en la galería");
    await page.click("#cerrar-galeria");
    await page.waitForSelector(".ficha h2");
    // Quien ya se conectó a la comunidad en Ajustes eligió salir a internet: la lista se baja al entrar, sin preguntar.
    await page.evaluate((app) => { window[app]._pruebas.E.config.comunidad = true; }, APP);
    await page.click("#abrir-galeria");
    await page.waitForSelector(".obras .obra");
    assert.equal(await page.locator("#galeria-traer").count(), 0, "conectada, no se pregunta de nuevo");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// En inglés y en un celular: nada en español y nada que se salga a lo ancho, en el diálogo y en la galería.
for (const ancho of [1280, 390]) {
  page = await abrir("?idioma=en", ancho);
  await page.waitForSelector(".ficha h2");
  await nuevoDeEjemplo(page, "A bench");
  await page.click("#guardar");
  await page.waitForSelector("#publicar");
  assert.match(await page.textContent(".zona-publicar"), /Already built it\?[\s\S]*Publish it/, "la invitación a publicar está en inglés");
  await page.click("#publicar");
  await page.waitForSelector(".pz-dialogo .publicar");
  await page.setInputFiles("#foto", path.join(UI, "..", "pruebas", "foto_de_prueba.jpg"));
  await page.waitForSelector(".foto-vista img", { timeout: 15000 });
  assert.match(await page.textContent(".pz-dialogo"), /What gets published[\s\S]*64 × 64 px[\s\S]*Build the package/, "el diálogo está en inglés");
  await sinDesborde(page, `publicar a ${ancho} px`);
  await page.evaluate((app) => window[app].proyectoPublicado({ ok: true, id: window[app]._pruebas.E.publicar.id, archivo: "a-bench-talla.zip", pesa: 251234 }), APP);
  await page.waitForSelector(".pasos-publicar");
  assert.match(await page.textContent(".pz-dialogo"), /The package is ready: a-bench-talla\.zip \(245 KB\)[\s\S]*Open the form/, "y el paquete listo, también");
  assert.ok(await page.$$eval(".pz-dialogo button, .pz-dialogo .pz-boton", (es) => es.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })),
    `ningún botón del diálogo queda fuera de la pantalla a ${ancho} px`);
  await sinEscapes(page, `publicar, en inglés, a ${ancho} px`);
  await sinDesborde(page, `el paquete listo a ${ancho} px`);
  await capturar(page, ancho > 600 ? "25-publicar-en" : "26-publicar-390");
  await page.click(".pz-dialogo [data-pz-cerrar]");
  await page.click("#abrir-galeria");
  await page.waitForSelector(".galeria");
  await page.click("#galeria-traer");
  await page.waitForSelector(".obras .obra");
  assert.match(await page.textContent(".galeria"), /Projects people already built[\s\S]*Download it/, "la galería está en inglés");
  assert.match(await page.textContent(".obras"), / by (Ana|Matías)/, "con el nombre de cada proyecto en inglés");
  await page.locator(".obras .obra").nth(2).click();
  await sinEscapes(page, `la galería, en inglés, a ${ancho} px`);
  await sinDesborde(page, `la galería a ${ancho} px`);
  assert.deepEqual(await faltantes(page), [], `textos sin traducir al publicar y en la galería, en inglés, a ${ancho} px`);
  await capturar(page, ancho > 600 ? "27-galeria-en" : "28-galeria-390");
}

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

// ── Cómo se usa: el proyecto terminado y en su lugar, en la ficha y en el 3D ─────────────────────
// ui/motor/uso.js arma lo que el proyecto lleva en uso (la mesa, la pared, una persona, la ampolleta con su cable). Qué
// pone y dónde lo revisa pruebas/uso.mjs. Aquí se revisa la pantalla: la sección de la ficha, el botón del 3D, que la
// receta no cambie, que lo de uso no lleve nombre ni se toque, y que nada quede sin traducir ni se salga a 390 px.
{
  const { casos } = await import("./uso_casos.mjs");
  const sinHoyo = { ...casos()["lampara-sin-hoyo"].receta, nombre: { es: "Lámpara de prueba", en: "Test lamp" },
    descripcion: { es: "Una lámpara de prueba, sin hoyo para el cable.", en: "A test lamp, without a hole for the cable." } };
  const elegir = async (p, id) => {
    await p.click(`.lista [data-receta="${id}"]`);
    await p.waitForFunction((x) => { const E = window.Talla._pruebas.E; return E.receta && E.receta.id === x && !E.cargando; }, id);
  };
  /** La sección «Cómo se usa» de la ficha, un renglón por elemento; las listas, con « · » entre sus líneas. */
  const seccion = (p) => p.evaluate(() => {
    const h = [...document.querySelectorAll(".ficha h3")].find((x) => /^(Cómo se usa|How it is used)$/.test(x.textContent.trim()));
    const ls = [];
    for (let n = h; n && (n === h || n.tagName !== "H3"); n = n.nextElementSibling) {
      ls.push(n.tagName === "UL" ? [...n.children].map((li) => li.textContent.trim()).join(" · ") : n.textContent.replace(/\s+/g, " ").trim());
    }
    return ls.filter(Boolean).join("\n");
  });
  const visto = (p) => p.evaluate(() => { const v = window.Talla._pruebas.visor(); return v ? v.estado() : null; });
  const receta = (p) => p.evaluate(() => JSON.stringify(window.Talla._pruebas.E.receta));

  page = await abrir("?idioma=es");
  await page.waitForSelector(".ficha h2");
  await elegir(page, "lampara-de-mesa");
  const gl = !(await page.evaluate(() => window.Talla._pruebas.E.sinGL));
  let s = await seccion(page);
  assert.match(s, /^Cómo se usa\n/, "la ficha de una lámpara trae «Cómo se usa»");
  assert.match(s, /Lo que le falta para usarse\nUna ampolleta LED\. La del dibujo tiene rosca E27 y mide 60 mm de diámetro y 107 mm de largo: si usas otra, mira que quepa\. · Un soquete que ya traiga su cable, su interruptor y su enchufe\. La parte eléctrica no es de Talla\./,
    "la lámpara dice lo que le falta para usarse, y que la parte eléctrica no es de Talla");
  if (gl) {
    assert.match(s, /^Cómo se usa\nMíralo en uso\nTalla dibuja el proyecto terminado y en su lugar, con esto:\nLa mesa o el mueble donde se apoya\. · La ampolleta, con su soquete y su cable\.\n/,
      "la sección dice lo que Talla va a dibujar alrededor de la lámpara");
    assert.match(s, /Lo que se dibuja en uso es una referencia\. No se corta, no está en la lista de compra y ninguna revisión lo mira\.$/);
    assert.equal(await page.getAttribute("#en-uso", "aria-pressed"), "false", "el 3D parte con las piezas solas");
    await page.waitForFunction(() => window.Talla._pruebas.visor() && window.Talla._pruebas.visor().estado().cuerpos > 0);
    const antes = await receta(page), solo = await visto(page);
    assert.equal(solo.deUso, 0, "sin pedirlo, el 3D no lleva nada de uso");
    await page.click("#ver-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso && window.Talla._pruebas.visor().estado().deUso > 0);
    const uso = await visto(page);
    // La mesa, el soquete, las diez rodajas de la ampolleta, el cable y el enchufe.
    assert.equal(uso.deUso, 14, `en uso, la lámpara de ejemplo lleva sus 14 cuerpos (lleva ${uso.deUso})`);
    assert.equal(uso.cuerpos - uso.deUso, solo.cuerpos, "las piezas del proyecto son las mismas");
    assert.ok(uso.caja[2] < solo.caja[2] - 20, "el encuadre toma la mesa donde se apoya");
    assert.equal(await receta(page), antes, "mirarlo en uso no cambia la receta");
    assert.equal(await page.textContent("#ver-uso"), "Deja solo las piezas");
    assert.equal(await page.getAttribute("#ver-uso", "aria-pressed"), "true");
    assert.equal(await page.getAttribute("#en-uso", "aria-pressed"), "true", "el botón del 3D dice lo mismo que el de la ficha");
    await page.waitForTimeout(250);
    const nombres = await page.evaluate(() => window.Talla._pruebas.visor().rotulos().map((r) => String(r.pieza)));
    assert.ok(nombres.length > 0 && nombres.every((n) => !n.startsWith("uso-")), "lo de uso no lleva nombre sobre el 3D");
    await capturar(page, "35-en-uso-lampara");
    // Abrirlo en el aire y mirar un paso del armado, con lo de uso puesto: no se rompe nada y la receta sigue igual.
    await page.click("#explotar");
    await page.waitForTimeout(300);
    await page.click(".armado .paso");
    await page.waitForFunction(() => window.Talla._pruebas.E.paso === 1);
    assert.equal(await receta(page), antes, "abrirlo en uso no cambia la receta");
    // Al cambiar de proyecto se sigue mirando en uso: la repisa, colgada en su pared y con libros.
    await elegir(page, "repisa-con-barra");
    await page.waitForFunction(() => window.Talla._pruebas.visor().estado().deUso > 1);
    s = await seccion(page);
    assert.match(s, /Deja solo las piezas\n[^\n]+\nLa pared donde va fijo\. · Libros\.\nLo que le falta para usarse\nTornillos y tarugos para tu tipo de pared: no es lo mismo el hormigón que un tabique\./,
      "la repisa dice su pared, sus libros y cómo se fija");
    const repisa = await visto(page);
    assert.ok(repisa.caja[2] < 1 && repisa.caja[5] > 400, "la repisa se dibuja colgada: la pared va del suelo hasta arriba de ella");
    assert.ok(!(await receta(page)).includes("uso-"), "nada de uso queda en la receta");
    await capturar(page, "36-en-uso-repisa");
    // Con el botón del 3D se vuelve a las piezas solas.
    await elegir(page, "banco-nordico");
    await page.waitForFunction(() => window.Talla._pruebas.visor().estado().deUso === 2);
    assert.match(await seccion(page), /Una persona de 1,70 m, para ver el tamaño\./, "el banco lleva a alguien sentado");
    await capturar(page, "37-en-uso-banco");
    await page.click("#en-uso");
    await page.waitForFunction(() => !window.Talla._pruebas.E.uso && window.Talla._pruebas.visor().estado().deUso === 0);
    assert.equal(await page.textContent("#ver-uso"), "Míralo en uso");
    await page.click("#en-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso);
  } else {
    assert.equal(await page.locator("#ver-uso").count(), 0, "sin 3D no se ofrece mirarlo en uso");
    assert.equal(await page.locator("#en-uso").count(), 0);
  }
  // De un letrero Talla no sabe dónde va: ni sección, ni botón, ni nada dibujado.
  await elegir(page, "numero-casa");
  assert.equal(await seccion(page), "", "un letrero no lleva «Cómo se usa»");
  assert.equal(await page.locator("#en-uso").count(), 0, "ni el botón del 3D");
  if (gl) assert.equal((await visto(page)).deUso, 0, "y el 3D queda con las piezas solas");
  // Una lámpara sin hoyo para el cable: la ampolleta se dibuja donde cabe, y se dice.
  await page.evaluate((r) => window.Talla.recetaLista({ ok: true, receta: r }), sinHoyo);
  await page.waitForFunction(() => window.Talla._pruebas.E.receta.id === "caso-lampara-sin-hoyo");
  s = await seccion(page);
  assert.match(s, /Este diseño no trae un hoyo para el cable: Talla dibujó la ampolleta donde cabe\. Mira dónde se sujeta el soquete y por dónde sale el cable\./,
    "una lámpara sin hoyo para el cable lo dice en la ficha");
  await sinEscapes(page, "«Cómo se usa»");
  await page.close();

  // En inglés y en un celular: todo traducido y nada se sale.
  page = await abrir("?idioma=en", 390);
  await page.waitForSelector(".ficha h2");
  await elegir(page, "lampara-de-mesa");
  s = await seccion(page);
  assert.match(s, /^How it is used\n/, "«Cómo se usa», en inglés");
  assert.match(s, /What it still needs to be used\nAn LED bulb\. The one in the drawing has an E27 base and measures 60 mm in diameter and 107 mm in length: if you use another one, check that it fits\. · A socket that already comes with its cable, its switch and its plug\. The electrical part is not Talla's\./);
  if (gl) {
    assert.match(s, /See it in use\nTalla draws the finished project in its place, with this:\nThe table or the cabinet it stands on\. · The bulb, with its socket and its cable\./);
    await page.click("#ver-uso");
    await page.waitForFunction(() => window.Talla._pruebas.E.uso);
    assert.equal(await page.textContent("#ver-uso"), "Show only the parts");
    assert.equal((await page.textContent("#en-uso")).trim(), "In use");
    assert.match(await seccion(page), /What is drawn in use is a reference\. It is not cut, it is not in the shopping list and no check looks at it\.$/);
  }
  await elegir(page, "repisa-con-barra");
  assert.match(await seccion(page), /Screws and wall plugs for your type of wall: concrete is not the same as a partition wall\./);
  await page.evaluate((r) => window.Talla.recetaLista({ ok: true, receta: r }), sinHoyo);
  await page.waitForFunction(() => window.Talla._pruebas.E.receta.id === "caso-lampara-sin-hoyo");
  assert.match(await seccion(page), /This design has no hole for the cable: Talla drew the bulb where it fits\. Check where the socket is held and where the cable comes out\./);
  await sinDesborde(page, "«Cómo se usa» a 390 px");
  await sinEscapes(page, "«Cómo se usa», en inglés");
  assert.deepEqual(await faltantes(page), [], "textos sin traducir en «Cómo se usa»");
  await page.locator("#ver-uso, .uso-lista").first().scrollIntoViewIfNeeded();
  await capturar(page, "38-en-uso-390");
  await page.close();
}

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
  const mira = () => estado(() => {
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

await navegador.close();
servidor.close();
assert.deepEqual(errores, [], "errores de JavaScript o de la CSP");
console.log("Interfaz: todo bien");
