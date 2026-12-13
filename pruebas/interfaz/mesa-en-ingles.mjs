// La interfaz de Talla en un navegador de verdad: la mesa en inglés y en un celular.
//   node pruebas/interfaz.mjs mesa-en-ingles
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, disenar, faltantes, sinDesborde, sinEscapes, terminar } from "./comun.mjs";

let page;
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

await terminar();
