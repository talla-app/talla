// Pruebas del guardia que decide si una receta se puede armar (ui/motor/armable.js), sobre las recetas de recetas/.
// Uso: node pruebas/recetas.mjs
//
// Dos mitades, y la segunda importa más que la primera:
//   1. Las recetas que traemos pasan: `revisar` no encuentra nada.
//   2. Las recetas rotas NO pasan: se rompe cada regla a propósito y se exige que el guardia la vea. Sin esto, un `revisar` que
//      devuelve siempre «todo bien» pasaría la prueba 1 y dejaría entrar cualquier cosa de la IA.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
require(path.join(RAIZ, "ui/motor/armable.js"));
const G = globalThis.TallaGeo;
const { revisar, puntoGlobal, texto } = globalThis.TallaArmable;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
/** Rompe la receta con `romper` y exige que el guardia se queje de algo que contiene `pista`. */
function rota(r, que, romper, pista) {
  const mala = copia(r);
  romper(mala);
  const problemas = revisar(mala).map(texto);
  const vio = problemas.some((p) => p.includes(pista));
  total++;
  if (!vio) {
    fallas++;
    console.log(`  ✗ ${r.id}: ${que} — el guardia no lo vio (dijo: ${problemas.join(" · ") || "nada"})`);
  }
}

const archivos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort();
ok(archivos.length >= 3, `hay al menos 3 recetas, hay ${archivos.length}`);

for (const f of archivos) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  console.log(r.id);

  // 1. La receta que traemos se arma.
  const problemas = revisar(r).map(texto);
  ok(problemas.length === 0, `${r.id}: ${problemas.join(" · ")}`);

  // Lo que hay dentro, para que se vea en la salida y para elegir qué romper.
  const cortes = r.piezas.reduce((a, p) => a + p.cantidad, 0);
  const huecos = r.piezas.reduce((a, p) => a + (p.huecos || []).length, 0);
  console.log(`  (${r.piezas.length} ${r.piezas.length === 1 ? "forma" : "formas"}, ${cortes} por cortar,`
    + ` ${huecos} ${huecos === 1 ? "hueco" : "huecos"})`);

  // Las medidas que dice la receta son las que da la geometría.
  for (const p of r.piezas) {
    const caja = G.caja(G.leerContorno(p.contorno));
    ok(caja.ancho > 0 && caja.alto > 0, `${r.id}/${p.id}: la pieza no mide nada`);
  }

  // 2. Romperla, una regla a la vez.
  rota(r, "una pieza más grande que la plancha",
    (m) => { m.material.plancha = [50, 50]; }, "no entra en la plancha");

  rota(r, "un contorno que no encierra nada",
    (m) => { m.piezas[0].contorno = [["M", 0, 0], ["L", 10, 0], ["L", 20, 0], ["Z"]]; }, "no encierra nada");

  rota(r, "dos copias en el mismo lugar",
    (m) => { m.ensamble[m.ensamble.length - 1] = { ...m.ensamble[0], pieza: m.ensamble[0].pieza, copia: m.ensamble[0].copia }; },
    "mismo lugar");

  const conHuecos = r.piezas.findIndex((p) => (p.huecos || []).length);
  if (conHuecos >= 0) {
    rota(r, "un hueco fuera de la pieza",
      (m) => { m.piezas[conHuecos].huecos[0] = m.piezas[conHuecos].huecos[0].map((c) => (c[0] === "Z" ? c : [c[0], c[1] + 9000, c[2] + 9000])); },
      "fuera de la pieza");
    if (r.union !== "pegado") {
      rota(r, "una caja que no recibe espiga",
        (m) => { for (const e of m.ensamble) e.pos = [e.pos[0] + 7000, e.pos[1], e.pos[2]]; m.ensamble[0].pos[0] -= 7000; },
        "no recibe ninguna espiga");
    }
  }

  if (r.armado && r.armado.length) {
    rota(r, "un paso mal numerado", (m) => { m.armado[0].paso = 9; }, "numerado");
    rota(r, "un paso que nombra una pieza que no existe",
      (m) => { m.armado[0].piezas = ["no-existe"]; }, "que no existe");
    if (r.piezas.length > 1) {
      rota(r, "una pieza que ningún paso nombra",
        (m) => { for (const a of m.armado) a.piezas = (a.piezas || []).filter((x) => x !== m.piezas[0].id); },
        "dice dónde va");
    }
  }

  // El recorrido de la fresa: el error que dejó la caja con un hoyo en la base y el asiento partido por la mitad. Los huecos
  // decían una cosa y la cajera cortaba otra, y nada lo revisaba.
  const conRuta = r.piezas.findIndex((p) => (p.operaciones || []).some((o) => o.ruta && (o.profundidad || 0) >= r.material.grueso));
  if (conRuta >= 0) {
    rota(r, "una cajera que atraviesa y salta de un hueco al otro", (m) => {
      const p = m.piezas[conRuta];
      const o = p.operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      const a = G.caja(G.leerContorno(p.huecos[0])), b = G.caja(G.leerContorno(p.huecos[p.huecos.length - 1]));
      o.ruta = [[a.x + a.ancho / 2, a.y + a.alto / 2], [b.x + b.ancho / 2, b.y + b.alto / 2]];
    }, "los une");
    rota(r, "una cajera que atraviesa fuera de todo hueco", (m) => {
      const o = m.piezas[conRuta].operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      o.ruta = [[-500, -500], [-490, -500]];
    }, "corta el macizo");
    rota(r, "una cajera que no atraviesa pero se sale de la pieza", (m) => {
      const o = m.piezas[conRuta].operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      o.profundidad = 1.0;
      o.ruta = [[-500, -500], [-490, -500]];
    }, "sale del borde");
  }
}

// El guardia no se cae con basura.
for (const basura of [null, {}, [], "hola", { material: {} }, { material: { grueso: 10, plancha: [100, 100] }, piezas: [], ensamble: [] }]) {
  const p = revisar(basura);
  ok(Array.isArray(p) && p.length > 0, `con basura (${JSON.stringify(basura)}) el guardia debería quejarse`);
}

// La transformación del ensamble es la misma que usa el visor: un punto sin giro ni traslado se queda donde está.
const q = puntoGlobal([10, 20], 5, [0, 0, 0], [0, 0, 0]);
ok(Math.abs(q[0] - 10) < 1e-9 && Math.abs(q[1] - 20) < 1e-9 && Math.abs(q[2] - 5) < 1e-9, "puntoGlobal sin giro mueve el punto");

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de las recetas`);
process.exit(fallas ? 1 : 0);
