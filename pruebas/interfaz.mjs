// La interfaz de Talla en un navegador de verdad (Chromium con Playwright), servida con la misma CSP que la app y con los
// datos ficticios de ui/demo.json. Revisa: sin errores de JavaScript ni violaciones de la CSP; el primer uso parte por el idioma,
// solo en la pantalla; después, todo traducido al inglés (ningún texto sin traducir); elegir un proyecto de punta a punta;
// Ajustes; y nada se sale a 390 px. Con CAPTURAS=<carpeta> guarda capturas para mirarlas a ojo (en GitHub quedan como artefacto).
//   PLAYWRIGHT=/ruta/a/node_modules/playwright node pruebas/interfaz.mjs
// El 3D no se revisa aquí (un Chromium sin tarjeta puede no tener WebGL): la app avisa y la ficha igual funciona. El motor tiene
// sus propias pruebas, sin navegador, en pruebas/motor.mjs y pruebas/recetas.mjs.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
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
assert.equal(await page.locator(".receta").count(), 3, "los tres proyectos de ejemplo");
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

// 4. Diseñar con la IA: la vista previa responde como lo haría la app (simular() en ui/app.js), con la receta de demo.json.
//    Lo que se revisa es el camino entero: pedir, que aparezca la propuesta, encadenar un segundo cambio y deshacerlos.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
const pedir = async (texto) => {
  await page.fill("#pedido", texto);
  await page.click("#disenar");
  await page.waitForSelector(".propuesta");
  await page.waitForFunction(() => !window.Talla._pruebas.E.pensando);
};
const antes = await page.textContent(".ficha h2");
await pedir("una repisa de 60 cm");
assert.notEqual(await page.textContent(".ficha h2"), antes, "la propuesta de la IA se dibuja y la ficha la sigue");
assert.equal(await page.textContent("#quitar"), "Quita este diseño", "con un solo cambio, se quita el diseño");
await pedir("más bajo");
assert.equal(await page.textContent("#quitar"), "Deshaz el último cambio", "con dos cambios encima, se deshace el último");
await capturar(page, "7-propuesta-es");
await page.click("#quitar");
await page.waitForFunction(() => window.Talla._pruebas.E.pila.length === 1);
assert.ok(await page.$(".propuesta"), "deshacer una vez deja el cambio anterior a la vista");
await page.click("#quitar");
await page.waitForFunction(() => !window.Talla._pruebas.E.propuesta);
assert.equal(await page.$(".propuesta"), null, "deshacer todo saca la barra de la propuesta");
assert.equal(await page.textContent(".ficha h2"), antes, "y vuelve el proyecto que se miraba antes");
assert.deepEqual(await faltantes(page), [], "textos sin traducir en el camino de la IA");

// 5. Los planos y la lista de compra: que se dibujen, que digan lo mismo que la receta y que nada se salga a lo ancho.
page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
await page.click("[data-vista=planos]");
await page.waitForSelector(".plano");
assert.equal(await page.$$eval(".hoja", (x) => x.length), 2, "un plano por forma distinta del banco");
assert.match(await page.textContent(".planos"), /900/, "el plano del asiento trae su medida larga");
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
  assert.ok(v.some(([p, abre]) => p === "asiento" && abre > 0.9), "en el paso 2 el asiento tiene que salir al aire");
  assert.ok(v.every(([, , tono]) => tono > 0.9), "en el paso 2 ya no queda ninguna pieza por nombrar: nada de fantasmas");
  assert.equal(await page.getAttribute('[data-paso="2"]', "aria-pressed"), "true", "el paso que se mira queda marcado");
  await capturar(page, "10-paso-es");
  await page.click('[data-paso="2"]');             // el mismo paso otra vez lo apaga
  await page.waitForTimeout(900);
  v = await piezas();
  assert.ok(v.every(([, abre, tono]) => abre < 0.05 && tono > 0.9), "al apagar el paso, el proyecto vuelve armado y entero");
  assert.equal(await page.getAttribute('[data-paso="2"]', "aria-pressed"), "false", "y el paso queda sin marcar");
} else {
  console.log("  (este Chromium no tiene WebGL: no reviso los pasos en 3D)");
}
assert.deepEqual(await faltantes(page), [], "textos sin traducir en los pasos del armado");

await navegador.close();
servidor.close();
assert.deepEqual(errores, [], "errores de JavaScript o de la CSP");

// ── 7. Un proyecto nuevo desde cero: los menús, la fresa que cambia con el material, y volver atrás ──────────────────────────
await page.click("#abrir-nuevo");
await page.waitForSelector("#n-material");
const antesFresa = await page.textContent(".pedir.nuevo p:last-of-type");
assert.ok(/espiral|recta|compresi/i.test(antesFresa), `en MDF tiene que proponer una fresa de madera, dijo: ${antesFresa}`);
await page.selectOption("#n-material", "acrilico");
await page.waitForTimeout(200);
const despuesFresa = await page.textContent(".pedir.nuevo p:last-of-type");
assert.ok(/filo|flute/i.test(despuesFresa), `en acrílico tiene que proponer una de un filo, dijo: ${despuesFresa}`);
assert.notEqual(antesFresa, despuesFresa, "cambiar el material tiene que cambiar la fresa");
await page.selectOption("#n-estilo", "japandi");
await page.waitForTimeout(200);
assert.ok((await page.locator(".pedir.nuevo p").count()) >= 2, "al elegir un estilo tiene que decir qué pide ese estilo");
assert.ok(await page.locator("#disenar").isDisabled(), "sin texto, «Diséñalo» tiene que estar apagado");
await page.click("#cancelar-nuevo");
await page.waitForSelector("#abrir-nuevo");

// ── 8. ¿Aguanta?: el banco tiene que mostrar sus números, no un visto bueno ─────────────────────────────────────────────────
await page.click('[data-receta="banco-nordico"]');
await page.waitForTimeout(400);
const resiste = await page.textContent(".ficha");
assert.ok(/100 kg/.test(resiste) && /MPa/.test(resiste), "la ficha del banco tiene que traer la carga y la tensión");
assert.ok(/faldon|faldón/i.test(resiste), "tiene que decir que lo aguantan los faldones");

console.log("Interfaz: todo bien");
