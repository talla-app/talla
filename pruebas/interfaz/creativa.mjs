// La interfaz de Talla en un navegador de verdad: la capa creativa, con el camino entero de ponerle un adorno a una pieza.
//   node pruebas/interfaz.mjs creativa
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, faltantes, sinDesborde, terminar } from "./comun.mjs";

let page;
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

await terminar();
