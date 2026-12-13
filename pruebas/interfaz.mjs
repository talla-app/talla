// La interfaz de Talla en un navegador de verdad (Chromium con Playwright). Cada tema es un archivo de pruebas/interfaz/ que
// se corre solo, con su servidor y su navegador (lo común está en pruebas/interfaz/comun.mjs). Este programa los corre:
//   PLAYWRIGHT=/ruta/a/node_modules/playwright node pruebas/interfaz.mjs            todas, de a varias a la vez
//   … node pruebas/interfaz.mjs corte precio                                       solo esas
//   … node pruebas/interfaz.mjs --lista                                            los nombres
// Una sección nueva es un archivo nuevo en pruebas/interfaz/: aquí no hay ninguna lista que mantener.
//   A_LA_VEZ=1   una tras otra (de fábrica, hasta 3 según los núcleos)
//   LIMITE=300   segundos que puede demorar una sección antes de darla por pegada (de fábrica, 480)
// Una sección que falla con otras corriendo se corre otra vez, sola: con el computador cargado una espera puede no alcanzar.
// Si pasa sola se avisa, y cuenta como que pasó; si falla sola, falló. Con CAPTURAS=<carpeta> cada sección guarda sus capturas.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), "interfaz");
const NO_SON = new Set(["comun"]);   // lo que hay en la carpeta y no es una sección
// Las más largas primero: así las cortas rellenan los huecos y el total demora menos.
const TODAS = fs.readdirSync(CARPETA).filter((f) => f.endsWith(".mjs") && !NO_SON.has(f.slice(0, -4)))
  .map((f) => ({ nombre: f.slice(0, -4), peso: fs.statSync(path.join(CARPETA, f)).size }))
  .sort((a, b) => b.peso - a.peso || a.nombre.localeCompare(b.nombre)).map((s) => s.nombre);

const pedidas = process.argv.slice(2).filter((a) => !a.startsWith("--")).map((a) => a.replace(/\.mjs$/, ""));
if (process.argv.includes("--lista")) { console.log([...TODAS].sort().join("\n")); process.exit(0); }
const ajenas = pedidas.filter((p) => !TODAS.includes(p));
if (ajenas.length) { console.error(`No hay una sección «${ajenas.join("», «")}». Las que hay: ${[...TODAS].sort().join(", ")}`); process.exit(2); }
const entero = (texto, deFabrica) => { const n = Number.parseInt(texto || "", 10); return Number.isFinite(n) && n > 0 ? n : deFabrica; };
const A_LA_VEZ = entero(process.env.A_LA_VEZ, Math.max(1, Math.min(3, os.availableParallelism() - 1)));
const LIMITE = entero(process.env.LIMITE, 480);
const demora = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);

/** Corre una sección en su propio proceso. Devuelve { nombre, bien, ms, salida, pegada }. */
function correr(nombre) {
  return new Promise((listo) => {
    const desde = Date.now();
    const hijo = spawn(process.execPath, [path.join(CARPETA, nombre + ".mjs")], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
    let salida = "", pegada = false, remate = null;
    hijo.stdout.on("data", (d) => { salida += d; });
    hijo.stderr.on("data", (d) => { salida += d; });
    // Primero se le pide que termine (así cierra su navegador) y, si no hace caso, se corta.
    const reloj = setTimeout(() => { pegada = true; hijo.kill("SIGTERM"); remate = setTimeout(() => hijo.kill("SIGKILL"), 5000); }, LIMITE * 1000);
    const cerrar = (codigo) => { clearTimeout(reloj); clearTimeout(remate); listo({ nombre, bien: codigo === 0 && !pegada, ms: Date.now() - desde, salida, pegada }); };
    hijo.on("error", (e) => { salida += String(e); cerrar(1); });
    hijo.on("close", cerrar);
  });
}

/** Corre varias, a lo más `aLaVez` al mismo tiempo, y dice cada una cuando termina. */
async function tanda(nombres, aLaVez, nota = "") {
  const cola = [...nombres], hechas = [];
  const obrero = async () => {
    for (let n = cola.shift(); n; n = cola.shift()) {
      const r = await correr(n);
      hechas.push(r);
      console.log(`  ${r.bien ? "bien " : r.pegada ? "PEGADA" : "FALLÓ"}  ${demora(r.ms).padStart(12)}  ${r.nombre}${nota}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(aLaVez, nombres.length) }, obrero));
  return hechas;
}

const lista = pedidas.length ? TODAS.filter((n) => pedidas.includes(n)) : TODAS;
const desde = Date.now();
console.log(`Interfaz: ${lista.length} ${lista.length === 1 ? "sección" : "secciones"}, de a ${Math.min(A_LA_VEZ, lista.length)}`);
let resultados = await tanda(lista, A_LA_VEZ);
// Lo que falló con otras corriendo se prueba otra vez, de a una.
const dudosas = A_LA_VEZ > 1 && lista.length > 1 ? resultados.filter((r) => !r.bien).map((r) => r.nombre) : [];
let solas = [];
if (dudosas.length) {
  console.log(`Otra vez, de a una: ${dudosas.join(", ")}`);
  const primera = new Map(resultados.map((r) => [r.nombre, r]));
  solas = await tanda(dudosas, 1, "  (sola)");
  resultados = resultados.map((r) => solas.find((s) => s.nombre === r.nombre) || r);
  solas = solas.filter((s) => s.bien).map((s) => ({ ...s, antes: primera.get(s.nombre) }));
}
const malas = resultados.filter((r) => !r.bien);
for (const r of malas) {
  console.log(`\n── ${r.nombre}: ${r.pegada ? `no terminó en ${LIMITE} s` : "falló"} ──`);
  console.log(r.salida.trim().split("\n").slice(-60).join("\n"));
}
for (const s of solas) {
  console.log(`\nOjo: «${s.nombre}» falló con otras corriendo y pasó sola. Lo que dijo la primera vez:`);
  console.log(s.antes.salida.trim().split("\n").slice(-12).join("\n"));
}
if (malas.length) {
  console.log(`\nInterfaz: ${malas.length} de ${lista.length} con problemas (${malas.map((r) => r.nombre).join(", ")}), en ${demora(Date.now() - desde)}`);
  console.log(`Para ver una sola: node pruebas/interfaz.mjs ${malas[0].nombre}`);
  process.exit(1);
}
console.log(`Interfaz: todo bien (${lista.length} ${lista.length === 1 ? "sección" : "secciones"}, ${demora(Date.now() - desde)})`);
