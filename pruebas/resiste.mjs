// Pruebas del guardia que decide si un proyecto AGUANTA (ui/motor/resiste.js).
// Uso: node pruebas/resiste.mjs
//
// Esto existe porque las otras dos capas no alcanzaban. El formato y `armable.js` daban por buena una banca cuyo asiento se
// parte el día que alguien se sienta: encajar no es aguantar. Tres mitades:
//   1. La fórmula da el número correcto. Hay un caso de viga resuelto a mano: si alguien «arregla» la fórmula, esto se cae.
//   2. Las recetas que traemos aguantan.
//   3. Un proyecto que NO aguanta se rechaza. Se le quitan los faldones al banco, se le adelgaza el asiento, se lo hace alto y
//      angosto. Sin esta mitad, un `revisar` que devuelve siempre «todo bien» pasaría las dos primeras.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
require(path.join(RAIZ, "ui/motor/armable.js"));
require(path.join(RAIZ, "ui/motor/resiste.js"));
const R = globalThis.TallaResiste;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
const bloquea = (ps) => ps.filter((p) => p.gravedad === "bloquea");
/** Rompe la receta y exige que el guardia la bloquee por algo que contiene `pista`. */
function rota(r, que, romper, pista) {
  const mala = copia(r);
  romper(mala);
  const dichos = bloquea(R.revisar(mala)).map(R.texto);
  total++;
  if (!dichos.some((p) => p.includes(pista))) {
    fallas++;
    console.log(`  ✗ ${r.id}: ${que} — no lo bloqueó (dijo: ${dichos.join(" · ") || "nada"})`);
  }
}

// ── 1. La fórmula, contra un caso resuelto a mano ──────────────────────────────────────────────────────────────────────────
// Un tablero de MDF de 1000 × 200 × 15 apoyado en dos patas de 15 mm de ancho, con la cara interior en x = 100 y x = 900:
// la luz libre es 800 mm. Como banco, la carga es 1000 N al medio.
//   I = b·h³/12 = 200 · 15³ / 12 = 56 250 mm⁴
//   f = P·L³ / (48·E·I) = 1000 · 800³ / (48 · 3000 · 56 250) = 512e9 / 8,1e9 = 63,21 mm
//   σ = (P·L/4)·c / I = (1000 · 800 / 4) · 7,5 / 56 250 = 1 500 000 / 56 250 = 26,67 MPa
const rect = (a, b, x = 0, y = 0) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
const viga = {
  formato: 2, id: "viga-de-prueba", categoria: "banco",
  nombre: { es: "Viga" }, descripcion: { es: "Caso resuelto a mano." },
  material: { tipo: "mdf", grueso: 15, plancha: [1520, 2440] },
  union: "pegado", parametros: { largo: 1000 },
  piezas: [
    { id: "tablero", cantidad: 1, contorno: rect(1000, 200), operaciones: [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: 4 }] },
    { id: "pata", cantidad: 2, contorno: rect(200, 300), operaciones: [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: 4 }] },
  ],
  ensamble: [
    { pieza: "tablero", copia: 0, pos: [0, 0, 300], rot: [0, 0, 0], explota: [0, 0, 100] },
    // rot (90,0,90) para la pata: su x local pasa a ser el fondo y su y local la altura.
    { pieza: "pata", copia: 0, pos: [85, 0, 0], rot: [90, 0, 90], explota: [-100, 0, 0] },
    { pieza: "pata", copia: 1, pos: [900, 0, 0], rot: [90, 0, 90], explota: [100, 0, 0] },
  ],
  armado: [{ paso: 1, texto: { es: "Prueba." } }],
};
const c = R.calculo(viga);
const t = c.tableros.find((x) => x.pieza === "tablero");
ok(t, "el guardia encuentra el tablero que recibe el peso");
if (t) {
  ok(Math.abs(t.luz - 800) < 1, `la luz libre es 800 mm, dijo ${t.luz}`);
  ok(Math.abs(t.carga - 100) < 0.5, `la carga de un banco es 100 kg, dijo ${t.carga}`);
  ok(Math.abs(t.flecha - 63.2) < 0.5, `la flecha calculada a mano es 63,2 mm, dijo ${t.flecha}`);
  ok(Math.abs(t.tension - 26.7) < 0.3, `la tensión calculada a mano es 26,7 MPa, dijo ${t.tension}`);
  ok(Math.abs(t.admisible - 5) < 0.01, `el MDF aguanta 20/4 = 5 MPa, dijo ${t.admisible}`);
  // Y con esos números, se tiene que partir.
  ok(bloquea(R.revisar(viga)).some((p) => R.texto(p).includes("se parte")), "una viga a 26,7 MPa tiene que estar bloqueada");
  // El arreglo es la misma fórmula al revés: el grueso que aguantaría esa luz, y la luz que aguanta ese grueso.
  //   h = raíz(3·P·L / (2·b·σ)) = raíz(3·1000·800 / (2·200·5)) = raíz(1200) = 34,6 → 35 mm
  //   L = 2·b·σ·h² / (3·P) = 2·200·5·225 / 3000 = 150 mm
  const a = R.arreglo(viga, t);
  ok(a && a.grueso === 35, `el grueso que aguantaría es 35 mm, dijo ${a && a.grueso}`);
  ok(a && a.luz === 150, `la luz que aguanta 15 mm es 150 mm, dijo ${a && a.luz}`);
}
// Un tipo sin carga no se calcula: decir que una lámpara «aguanta 100 kg» sería inventar.
ok(R.calculo({ ...copia(viga), categoria: "lampara" }).tableros.length === 0, "un tipo sin carga no se calcula");
ok(R.CARGAS.lampara === undefined, "una lámpara no tiene carga de uso");
// Más carga, más flecha, y al cubo de la luz.
const corto = copia(viga);
corto.ensamble[2].pos = [500, 0, 0];
const tc = R.calculo(corto).tableros[0];
ok(tc && tc.luz < 450 && tc.flecha < t.flecha / 4, `al acortar la luz a la mitad, la flecha baja ocho veces (${tc && tc.flecha})`);

// ── 2. Las recetas que traemos aguantan ───────────────────────────────────────────────────────────────────────────────────
const archivos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort();
ok(archivos.length >= 3, `hay al menos 3 recetas, hay ${archivos.length}`);
for (const f of archivos) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  const cal = R.calculo(r);
  const ps = R.revisar(r).map(R.texto);
  console.log(`${r.id} (${r.categoria})` + cal.tableros.map((x) =>
    `\n  ${x.pieza}: luz ${x.luz} mm, ${x.refuerzos} faldón(es), ${x.carga} kg → se hunde ${x.flecha} mm y trabaja a ${x.tension} de ${x.admisible} MPa`).join(""));
  ok(ps.length === 0, `${r.id}: ${ps.join(" · ")}`);
}

// ── 3. Lo que NO aguanta se rechaza ───────────────────────────────────────────────────────────────────────────────────────
const banco = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/banco-nordico.json"), "utf8"));
ok(R.calculo(banco).tableros[0].refuerzos === 2, "el banco tiene sus dos faldones contados como refuerzo");
// Esta es la receta que David probó y que estaba mala: el mismo banco sin faldones.
rota(banco, "el banco sin sus faldones", (m) => { m.ensamble = m.ensamble.filter((e) => e.pieza !== "faldon"); }, "se parte");
rota(banco, "el banco con el asiento de 6 mm", (m) => { m.material.grueso = 6; }, "se parte");
rota(banco, "un banco de acrílico, que es quebradizo", (m) => {
  m.material.tipo = "acrilico";
  m.ensamble = m.ensamble.filter((e) => e.pieza !== "faldon");
}, "se parte");
// Alto y angosto se cae de lado aunque ninguna pieza se rompa.
rota(viga, "un mueble de 1,5 m de alto paradodo en 200 mm", (m) => {
  m.ensamble[1].pos = [85, 0, 0];
  m.ensamble[2].pos = [120, 0, 0];
  m.piezas[1].contorno = rect(200, 1500);
  m.ensamble[0].pos = [0, 0, 1500];
}, "se va de lado");
// Un tipo de objeto que pide más peso tiene que ser más difícil de pasar que uno que pide menos.
const comoVelador = R.calculo({ ...copia(viga), categoria: "velador" }).tableros[0];
ok(comoVelador.tension < t.tension, "un velador trabaja menos que un banco con el mismo tablero");

// El guardia no se cae con basura, y nunca lanza.
for (const basura of [null, {}, [], "hola", { material: {} }, { material: { tipo: "mdf", grueso: 15 }, piezas: [] },
                      { material: { tipo: "no-existe", grueso: 15 }, piezas: [], ensamble: [] }]) {
  let p;
  try {
    p = R.revisar(basura);
  } catch {
    p = null;
  }
  ok(Array.isArray(p), `con basura (${JSON.stringify(basura)}) el guardia devuelve una lista, no lanza`);
}
// Cada material tiene sus números, y ninguno es un invento optimista.
for (const [id, m] of Object.entries(R.MATERIALES)) {
  ok(m.E > 0 && m.rotura > 0 && m.seguridad >= 4, `${id}: los valores del material tienen que ser positivos y con factor ≥ 4`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de si aguanta`);
process.exit(fallas ? 1 : 0);
