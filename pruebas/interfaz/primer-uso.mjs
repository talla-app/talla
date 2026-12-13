// La interfaz de Talla en un navegador de verdad: el primer uso (el idioma va primero y solo), elegir un proyecto de punta a punta y el ancho de un celular.
//   node pruebas/interfaz.mjs primer-uso
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, APP, capturar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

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

await terminar();
