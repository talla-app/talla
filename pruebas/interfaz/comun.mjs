// Lo común de las pruebas de la interfaz (pruebas/interfaz/*.mjs): la interfaz servida con la misma CSP que la app y con los
// datos ficticios de ui/demo.json, un Chromium (Playwright) y los ayudantes que usan varias secciones. Cada sección es un
// archivo que se corre solo, con su servidor y su navegador; `node pruebas/interfaz.mjs` las corre todas, de a varias a la vez.
//   PLAYWRIGHT=/ruta/a/node_modules/playwright node pruebas/interfaz.mjs [sección…]
// Cada una revisa lo suyo y, al cerrar, que no hubo errores de JavaScript ni violaciones de la CSP. Con CAPTURAS=<carpeta>
// guarda capturas para mirarlas a ojo (en GitHub quedan como artefacto).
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
export const UI = path.join(path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url)))), "ui");
export const CAPTURAS = process.env.CAPTURAS || "";
export const APP = "Talla";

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
export async function abrir(consulta, ancho = 1280) {
  const page = await navegador.newPage({ viewport: { width: ancho, height: 800 } });
  page.on("pageerror", (e) => errores.push(`${consulta}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errores.push(`${consulta}: ${m.text()}`); });
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective}`)));
  await page.goto(BASE + consulta);
  return page;
}
export const capturar = async (page, nombre) => { if (CAPTURAS) { await page.waitForTimeout(400); fs.mkdirSync(CAPTURAS, { recursive: true }); await page.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`) }); } };
export const faltantes = (page) => page.evaluate((app) => [...window[app]._pruebas.faltantes], APP);
/** Nada en pantalla se escapó dos veces: una comilla que se lee «&#39;» (en inglés, «the other&#39;s slot»). */
export const sinEscapes = async (page, donde) => {
  const texto = await page.evaluate(() => document.body.innerText);
  const visto = texto.match(/.{0,30}&(#\d+|amp|lt|gt|quot);.{0,10}/);
  assert.equal(visto, null, `texto escapado dos veces en ${donde}: «${visto && visto[0]}»`);
};
// «Diséñalo» en la mesa: primero tu IA pregunta lo que le falta (en la vista previa, dos preguntas de ejemplo), y aquí se
// sigue sin responder. Las preguntas se prueban aparte, en la mesa.
export const disenar = async (p) => {
  await p.click("#disenar");
  await p.waitForSelector("#preguntas-sigue");
  await p.click("#preguntas-saltar");
};
// Un diseño nuevo desde la mesa: en la vista previa llega un ejemplo, como propuesta y sin nada pendiente.
export const nuevoDeEjemplo = async (p, texto) => {
  await p.click("#abrir-nuevo");
  await p.waitForSelector(".mesa .opcion");
  for (let i = 0; i < 4; i++) await p.click("#mesa-sigue");
  await p.fill("#pedido", texto);
  await disenar(p);
  await p.waitForSelector(".propuesta", { timeout: 15000 });
  await p.waitForFunction((app) => !window[app]._pruebas.E.pensando, APP);
};
export const sinDesborde = async (page, donde) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${donde}: se sale a lo ancho`);
/** Las pestañas de la ficha: cuántas son, en cuántas filas van y en cuántos lugares distintos empiezan (cuatro arriba y tres abajo
 *  comparten solo el primero: seis). */
export const pestanias = (p) => p.$$eval(".pestanias button", (bs) => { const r = bs.map((b) => b.getBoundingClientRect());
  return [bs.length, new Set(r.map((x) => Math.round(x.top))).size, new Set(r.map((x) => Math.round(x.left))).size]; });
/** Elige un proyecto y espera a que su receta haya llegado: la pestaña que se mira no cambia al elegir otro. */
export const elegir = async (p, id) => {
  await p.click(`.lista [data-receta="${id}"]`);
  await p.waitForFunction(([app, x]) => { const E = window[app]._pruebas.E; return !!E.receta && E.receta.id === x && !E.propuesta; }, [APP, id]);
};
export const carpeta = (p) => p.evaluate((app) => window[app]._pruebas.carpeta(), APP);
export const RASTROS = ["GPS-DE-PRUEBA", "Exif", "casa de Ana"];
/** Una foto como la de un teléfono: grande, y con un bloque EXIF (donde va la ubicación) y un comentario adentro. */
// `n` cambia los colores y el nombre: fotos distintas del mismo teléfono (con 0, la de siempre).
export const fotoDeTelefono = async (p, carpeta, n = 0) => {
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

/** El cierre de cada sección: ninguna página que abrió dejó un error de JavaScript ni una violación de la CSP. */
export async function terminar() {
  await navegador.close();
  servidor.close();
  assert.deepEqual(errores, [], "errores de JavaScript o de la CSP");
  console.log(`Interfaz (${path.basename(process.argv[1] || "", ".mjs")}): todo bien`);
}
