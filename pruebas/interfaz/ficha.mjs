// La interfaz de Talla en un navegador de verdad: la ficha de un proyecto, con si aguanta, si se para y si sale de lo que hay en el taller.
//   node pruebas/interfaz.mjs ficha
// Lo común (la interfaz servida con la CSP de la app, el navegador y los ayudantes) está en comun.mjs.
import assert from "node:assert/strict";
import { abrir, capturar, terminar } from "./comun.mjs";

let page = await abrir("?idioma=es");
await page.waitForSelector(".ficha h2");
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

await terminar();
