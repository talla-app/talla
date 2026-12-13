// La interfaz de Talla en un navegador de verdad: los planos, la lista de compra y los pasos del armado en 3D.
//   node pruebas/interfaz.mjs planos-y-armado
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, faltantes, sinDesborde, terminar } from "./comun.mjs";

let page;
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

await terminar();
