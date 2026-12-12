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
require(path.join(RAIZ, "ui/motor/cuerpos.js"));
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
// ── Los juegos ────────────────────────────────────────────────────────────────────────────────────────────────────
// Sobre una base de baile se salta: 3000 N al medio de cada panel. Un panel de terciado de 280 × 280 × 18 sobre dos
// apoyos de canto de 18 mm, con las caras de adentro en x = 18 y x = 262: la luz libre es 244 mm.
//   I = b·h³/12 = 280 · 18³ / 12 = 136 080 mm⁴
//   σ = (P·L/4)·c / I = (3000 · 244 / 4) · 9 / 136 080 = 12,10 MPa, y el terciado aguanta 30/4 = 7,5: se parte.
// Con un apoyo más al medio (de x = 131 a x = 149), la luz baja a 113 mm:
//   σ = (3000 · 113 / 4) · 9 / 136 080 = 5,61 MPa: aguanta.
{
  const corte = (g) => [{ tipo: "contorno", fresa: "recta-6", profundidad: g, pasada: 3, lado: "fuera", puentes: 4 }];
  const baile = (apoyos) => ({
    formato: 2, id: "baile-de-prueba", categoria: "base-de-baile",
    nombre: { es: "Panel" }, descripcion: { es: "Caso resuelto a mano." },
    material: { tipo: "terciado", grueso: 18, plancha: [1220, 2440] },
    union: "tornillo", parametros: { ancho: 280 },
    piezas: [
      { id: "panel", cantidad: 1, contorno: rect(280, 280), operaciones: corte(18) },
      { id: "apoyo", cantidad: apoyos.length, contorno: rect(280, 60), operaciones: corte(18) },
    ],
    ensamble: [
      { pieza: "panel", copia: 0, pos: [0, 0, 60], rot: [0, 0, 0], explota: [0, 0, 60] },
      ...apoyos.map((x, i) => ({ pieza: "apoyo", copia: i, pos: [x, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] })),
    ],
    armado: [{ paso: 1, texto: { es: "Prueba." } }],
  });
  ok(R.CARGAS["base-de-baile"] && R.CARGAS["base-de-baile"].punto === 3000, "una base de baile se calcula con 300 kg: alguien que salta");
  ok(R.CARGAS["base-de-baile"].punto === 3 * R.CARGAS.silla.punto, "es tres veces lo de una persona sentada");
  const sin = R.calculo(baile([0, 262])), ts = sin.tableros.find((x) => x.pieza === "panel");
  ok(ts && Math.abs(ts.luz - 244) < 1 && Math.abs(ts.carga - 300) < 0.5, `el panel sobre dos apoyos tiene 244 mm de luz y 300 kg, dijo ${ts && ts.luz} y ${ts && ts.carga}`);
  ok(ts && Math.abs(ts.tension - 12.1) < 0.1 && Math.abs(ts.admisible - 7.5) < 0.01, `la tensión calculada a mano es 12,1 MPa contra 7,5, dijo ${ts && ts.tension} y ${ts && ts.admisible}`);
  ok(bloquea(sin.problemas).some((p) => R.texto(p).includes("se parte")), "un panel de 18 mm con 244 mm de luz y alguien saltando queda bloqueado");
  const con = R.calculo(baile([0, 131, 262])), tcon = con.tableros.find((x) => x.pieza === "panel");
  ok(tcon && Math.abs(tcon.luz - 113) < 1 && Math.abs(tcon.tension - 5.6) < 0.1, `con un apoyo al medio la luz es 113 mm y la tensión 5,6 MPa, dijo ${tcon && tcon.luz} y ${tcon && tcon.tension}`);
  ok(bloquea(con.problemas).length === 0, `con un apoyo al medio aguanta (dijo: ${bloquea(con.problemas).map(R.texto).join(" · ")})`);
  // La luz que el pedido le dice a la IA (150 mm para ese panel) aguanta, y 10 mm más ya no.
  const justo = (luz) => bloquea(R.calculo(baile([0, 18 + luz])).problemas).length === 0;
  ok(justo(150) && !justo(160), "un panel de terciado de 18 × 280 aguanta 150 mm de luz con alguien saltando, y 160 no");
  // El control recibe las manos de quien juega. Los demás juegos no reciben un peso que este motor sepa calcular.
  ok(R.CARGAS["control-arcade"] && R.CARGAS["control-arcade"].punto === 300, "un control arcade se calcula con 30 kg: las manos al jugar");
  for (const t of ["bartop", "arcade", "taca-taca", "taca-taca-grande", "tablero-de-juego"]) {
    ok(R.CARGAS[t] === undefined && R.calculo({ ...copia(viga), categoria: t }).tableros.length === 0, `${t}: no lleva carga de uso, y no se calcula`);
  }
}

// ── La tele y la música ─────────────────────────────────────────────────────────────────────────────────────────────────
// Un estante de discos lleva 650 N por metro de luz: 2,6 veces lo de los libros. Un estante de terciado de 330 × 18 sobre dos
// costados de canto de 18 mm, con 730 mm de luz libre:
//   P = 0,65 N/mm · 730 = 474,5 N       I = 330 · 18³ / 12 = 160 380 mm⁴
//   f = P·L³ / (48·E·I) = 474,5 · 730³ / (48 · 7000 · 160 380) = 3,43 mm, y el terciado deja 730 / 210 = 3,48: pasa.
// Con 740 mm: P = 481 N, f = 3,62 mm contra 3,52: se hunde de más. En MDF (se pandea con el tiempo: L/300), pasa hasta 490.
// Es la luz que el pedido le dice a la IA (bin/receta_formato.py → DISCOS).
// La tele lleva 500 N al medio de la cubierta. Una cubierta de terciado de 1600 × 420 × 18 apoyada solo en sus dos costados
// tiene 1564 mm de luz: σ = (500 · 1564 / 4) · 9 / (420 · 18³ / 12) = 195 500 · 9 / 204 120 = 8,62 MPa, y el terciado aguanta
// 7,5: se parte. Con una división al medio la luz baja a 773 mm: σ = 4,26 MPa y f = 3,37 mm contra 773 / 210 = 3,68: aguanta.
{
  const corte = (g) => [{ tipo: "contorno", fresa: "recta-6", profundidad: g, pasada: 3, lado: "fuera", puentes: 4 }];
  const sobre = (tipo, material, ancho, fondo, apoyos) => ({
    formato: 2, id: "musica-de-prueba", categoria: tipo,
    nombre: { es: "Tablero" }, descripcion: { es: "Caso resuelto a mano." },
    material: { tipo: material, grueso: 18, plancha: [1220, 2440] },
    union: "tornillo", parametros: { ancho },
    piezas: [
      { id: "tablero", cantidad: 1, contorno: rect(ancho, fondo), operaciones: corte(18) },
      { id: "costado", cantidad: apoyos.length, contorno: rect(fondo, 300), operaciones: corte(18) },
    ],
    ensamble: [
      { pieza: "tablero", copia: 0, pos: [0, 0, 300], rot: [0, 0, 0], explota: [0, 0, 60] },
      ...apoyos.map((x, i) => ({ pieza: "costado", copia: i, pos: [x, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] })),
    ],
    armado: [{ paso: 1, texto: { es: "Prueba." } }],
  });
  ok(R.CARGAS["mueble-vinilos"] && R.CARGAS["mueble-vinilos"].metro === 650, "un mueble para tocadiscos se calcula con 65 kg por metro: los discos");
  ok(R.CARGAS["mueble-vinilos"].metro === 2.6 * R.CARGAS.estante.metro, "es 2,6 veces lo de los libros");
  const estante = (material, luz) => R.calculo(sobre("mueble-vinilos", material, 36 + luz, 330, [0, 18 + luz]));
  const t730 = estante("terciado", 730).tableros[0];
  ok(t730 && Math.abs(t730.luz - 730) < 1 && Math.abs(t730.flecha - 3.4) < 0.05 && Math.abs(t730.carga - 47.45) < 0.5,
    `el estante de 730 mm de luz lleva 47,45 kg y se hunde 3,43 mm, dijo ${t730 && t730.carga} y ${t730 && t730.flecha}`);
  const hunde = (material, luz) => estante(material, luz).problemas.some((p) => R.texto(p).includes("se hunde"));
  ok(!hunde("terciado", 730) && hunde("terciado", 740), "un estante de discos de terciado de 18 × 330 aguanta 730 mm de luz, y 740 no");
  ok(!hunde("mdf", 490) && hunde("mdf", 500), "en MDF aguanta 490 mm, y 500 no");
  ok(R.CARGAS["mueble-tv"] && R.CARGAS["mueble-tv"].punto === 500, "un mueble de TV se calcula con 50 kg al medio: la tele");
  const sin = R.calculo(sobre("mueble-tv", "terciado", 1600, 420, [0, 1582])), ts = sin.tableros[0];
  ok(ts && Math.abs(ts.luz - 1564) < 1 && Math.abs(ts.tension - 8.6) < 0.05, `sin división, 1564 mm de luz y 8,62 MPa, dijo ${ts && ts.luz} y ${ts && ts.tension}`);
  ok(bloquea(sin.problemas).some((p) => R.texto(p).includes("se parte")), "una cubierta de 1600 mm sin división se parte con la tele al medio");
  const con = R.calculo(sobre("mueble-tv", "terciado", 1600, 420, [0, 791, 1582])), tc = con.tableros[0];
  ok(tc && Math.abs(tc.luz - 773) < 1 && Math.abs(tc.tension - 4.3) < 0.05 && Math.abs(tc.flecha - 3.4) < 0.05,
    `con una división al medio, 773 mm de luz, 4,26 MPa y 3,37 mm, dijo ${tc && tc.luz}, ${tc && tc.tension} y ${tc && tc.flecha}`);
  ok(con.problemas.length === 0, `con una división al medio aguanta (dijo: ${con.problemas.map(R.texto).join(" · ")})`);
  ok(R.CARGAS["rack-audio"] && R.CARGAS["rack-audio"].punto === 300, "un rack de equipos se calcula con 30 kg al medio de cada estante");
  ok(R.CARGAS["pedestal-parlante"] && R.CARGAS["pedestal-parlante"].punto === 200, "un pedestal de parlante se calcula con 20 kg");
}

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
const angosto = (m) => {
  m.piezas[0].contorno = rect(200, 200);
  m.piezas[1].contorno = rect(200, 1500);
  m.ensamble[0].pos = [0, 0, 1500];
  m.ensamble[1].pos = [0, 0, 0];
  m.ensamble[2].pos = [185, 0, 0];
};
rota(viga, "un mueble de 1,5 m de alto parado en 200 mm", angosto, "se para en 200 mm: se va de lado");
// El mismo mueble con el tablero de un metro colgando hacia un lado: el peso cae fuera de las patas.
rota(viga, "un mueble con el tablero colgando fuera de sus patas", (m) => {
  m.ensamble[1].pos = [85, 0, 0];
  m.ensamble[2].pos = [120, 0, 0];
  m.piezas[1].contorno = rect(200, 1500);
  m.ensamble[0].pos = [0, 0, 1500];
}, "se cae solo");
// Un repuesto va fijo a otra cosa: la misma forma alta y angosta se dice, y no bloquea. Y no lleva carga de uso.
{
  const alto = copia(viga);
  angosto(alto);
  const ps = R.revisar({ ...alto, categoria: "repuesto" });
  const lado = ps.filter((p) => R.texto(p).includes("se va de lado"));
  ok(lado.length === 1 && lado[0].gravedad === "aviso", `un repuesto alto y angosto recibe un aviso, no un bloqueo: ${lado.map((p) => p.gravedad).join(", ") || "nada"}`);
  ok(!ps.some((p) => p.gravedad === "bloquea"), `un repuesto no se bloquea por el peso ni por el vuelco: ${ps.filter((p) => p.gravedad === "bloquea").map(R.texto).join(" · ")}`);
  ok(!R.CARGAS.repuesto && R.SE_FIJAN.includes("repuesto"), "un repuesto no lleva carga de uso y está entre lo que se fija");
}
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
// ── El vuelco: dónde se apoya de verdad y dónde cae su peso ────────────────────────────────────────────────────────
// Esto existe por una lámpara de mesa que llegó parada en una tabla de canto y pasó la revisión. La regla de antes medía
// la caja de las piezas que tocan el suelo: con la tabla girada en la mesa, la caja era ancha y la lámpara «se paraba».
{
  const cerca = (a, b, t = 0.05) => Math.abs(a - b) <= t;
  const lampara = (piezas, ensamble, mas) => ({
    formato: 2, id: "lampara-de-prueba", categoria: "lampara", nombre: { es: "Prueba" },
    material: { tipo: "terciado", grueso: 6, plancha: [600, 900] }, union: "encaje-a-presion",
    piezas: piezas.map(([id, a, b, material]) => ({ id, cantidad: 1, contorno: rect(a, b), operaciones: [], ...(material ? { material } : {}) })),
    ensamble: ensamble.map(([pieza, pos, rot]) => ({ pieza, copia: 0, pos, rot })), armado: [], ...mas,
  });
  const vuelco = (r) => R.revisar(r).filter((p) => /se va de lado|se cae solo|no se para solo/.test(R.texto(p)));
  const dice = (r) => vuelco(r).map((p) => `${p.gravedad}: ${R.texto(p)}`).join(" · ") || "nada";

  // Una cuenta resuelta a mano: dos placas acostadas del mismo grueso, una de 200 × 200 y otra de 100 × 200 a su lado.
  //   centro en x = (40 000 · 100 + 20 000 · 250) / 60 000 = 150;  en y = 100;  en z = 3 (la mitad del grueso).
  //   El apoyo es el rectángulo de 300 × 200: lo más angosto mide 200, y al centro le faltan 100 mm para salir.
  const placas = lampara([["a", 200, 200], ["b", 100, 200]], [["a", [0, 0, 0], [0, 0, 0]], ["b", [200, 0, 0], [0, 0, 0]]]);
  const e0 = R.equilibrio(placas);
  ok(e0 && cerca(e0.centro[0], 150) && cerca(e0.centro[1], 100) && cerca(e0.centro[2], 3), `el centro de masa de dos placas, resuelto a mano, es (150, 100, 3): dijo ${e0 && e0.centro.map((x) => x.toFixed(2))}`);
  ok(e0 && cerca(e0.ancho, 200) && cerca(e0.margen, 100) && cerca(e0.alto, 6), `su apoyo mide 200 de ancho y al peso le faltan 100 mm para salir: dijo ${e0 && [e0.ancho, e0.margen, e0.alto]}`);
  ok(vuelco(placas).length === 0, `dos placas acostadas no se vuelcan (dijo: ${dice(placas)})`);
  // Lo que pesa cada material: la misma placa en acrílico pesa 1190 contra 600 del terciado.
  //   centro en x = (600 · 100 + 1190 · 300) / 1790 = 232,96
  const dos = lampara([["a", 200, 200], ["b", 200, 200, "acr"]], [["a", [0, 0, 0], [0, 0, 0]], ["b", [200, 0, 0], [0, 0, 0]]],
    { materiales: { acr: { tipo: "acrilico", grueso: 6, plancha: [600, 900] } } });
  ok(cerca(R.equilibrio(dos).centro[0], (600 * 100 + 1190 * 300) / 1790, 0.01), `con dos materiales el centro se va hacia el que pesa más: dijo ${R.equilibrio(dos).centro[0].toFixed(2)}`);
  // Un hueco no pesa: una placa de 200 × 200 con una ventana de 100 × 200 en su mitad derecha tiene el centro en x = 50.
  const calada = lampara([["a", 200, 200]], [["a", [0, 0, 0], [0, 0, 0]]]);
  calada.piezas[0].huecos = [rect(100, 200, 100, 0)];
  ok(cerca(R.equilibrio(calada).centro[0], 50), `un hueco no pesa: dijo ${R.equilibrio(calada).centro[0].toFixed(2)}`);
  // Un extra pesa y cuenta: una barra de acero de 20 mm parada en una esquina de la placa.
  //   placa: 240 000 mm³ · 600 = 144,0 g;  barra: π · 10² · 200 · 7850 = 493,2 g (el círculo va en tramos rectos: un poco menos).
  //   centro en x = (144,0 · 100 + 493,2 · 190) / 637,2 = 169,7
  const conBarra = lampara([["a", 200, 200]], [["a", [0, 0, 0], [0, 0, 0]], ["barra", [190, 190, 6], [0, 0, 0]]],
    { extras: [{ id: "barra", forma: "barra-redonda", material: "acero", medidas: [20], largo: 200, corte: "mano" }] });
  ok(cerca(R.equilibrio(conBarra).centro[0], 169.7, 0.5) && cerca(R.equilibrio(conBarra).alto, 206), `una barra de acero cuenta en el peso y en el alto: dijo ${R.equilibrio(conBarra).centro[0].toFixed(1)} y ${R.equilibrio(conBarra).alto}`);

  // La tabla de canto: una tabla de 200 × 300 parada sobre su canto de 6 mm, con la pantalla acostada encima.
  // `giro` da vuelta el proyecto entero sobre la mesa: cada pieza gira sobre el eje vertical, y su lugar también.
  const girado = (pos, giro) => {
    const g = (giro * Math.PI) / 180;
    return [pos[0] * Math.cos(g) - pos[1] * Math.sin(g), pos[0] * Math.sin(g) + pos[1] * Math.cos(g), pos[2]];
  };
  const deCanto = (giro, alto = 300) => lampara([["pie", 200, alto], ["pantalla", 200, 200]],
    [["pie", girado([0, 100, 0], giro), [90, 0, giro]], ["pantalla", girado([0, 0, alto], giro), [0, 0, giro]]]);
  for (const giro of [0, 30, 45, 77, 90]) {
    const r = deCanto(giro), e = R.equilibrio(r), ps = vuelco(r);
    ok(e && cerca(e.ancho, 6, 0.01), `girada ${giro}° en la mesa, la tabla de canto sigue apoyada en sus 6 mm: dijo ${e && e.ancho.toFixed(2)}`);
    ok(ps.length === 1 && ps[0].gravedad === "bloquea" && R.texto(ps[0]).includes("se para en 6 mm"), `una lámpara en una tabla de canto girada ${giro}° queda bloqueada (dijo: ${dice(r)})`);
  }
  // Girar el proyecto entero sobre la mesa no cambia nada: el mismo ancho, el mismo margen y la misma altura.
  {
    const a = R.equilibrio(deCanto(0)), b = R.equilibrio(deCanto(45));
    ok(cerca(a.margen, b.margen, 0.01) && cerca(a.altura, b.altura, 0.01) && cerca(a.alto, b.alto, 0.01), "girar el proyecto en la mesa no cambia ni el margen ni la altura del peso");
  }
  // Baja también se cae: antes, lo de menos de 150 mm no se revisaba.
  ok(vuelco(deCanto(0, 140)).some((p) => p.gravedad === "bloquea" && R.texto(p).includes("su peso queda a")), `una lámpara de 146 mm en una tabla de canto queda bloqueada por su peso (dijo: ${dice(deCanto(0, 140))})`);
  // Con una aleta cruzada de 80 mm la forma daba solo un aviso (306 / 80 = 3,8). El peso está arriba y cerca de la orilla.
  const conAleta = lampara([["pie", 200, 300], ["aleta", 80, 40], ["pantalla", 200, 200]],
    [["pie", [0, 100, 0], [90, 0, 0]], ["aleta", [100, 60, 0], [90, 0, 90]], ["pantalla", [0, 0, 300], [0, 0, 0]]]);
  ok(vuelco(conAleta).length === 1 && vuelco(conAleta)[0].gravedad === "bloquea", `una aleta de 80 mm no alcanza para una lámpara con el peso arriba (dijo: ${dice(conAleta)})`);
  // El peso fuera del apoyo: una base de 100 × 100 y todo lo demás en voladizo hacia un lado.
  const volada = lampara([["base", 100, 100], ["poste", 60, 300], ["brazo", 400, 60], ["pantalla", 200, 200]],
    [["base", [0, 0, 0], [0, 0, 0]], ["poste", [20, 50, 6], [90, 0, 0]], ["brazo", [20, 20, 306], [0, 0, 0]], ["pantalla", [300, -70, 312], [0, 0, 0]]]);
  ok(vuelco(volada).length === 1 && vuelco(volada)[0].gravedad === "bloquea" && R.texto(vuelco(volada)[0]).includes("se cae solo"), `una lámpara con el peso fuera de su base queda bloqueada (dijo: ${dice(volada)})`);
  ok(R.equilibrio(volada).margen < 0, "y el margen es negativo: el peso ya está fuera");
  // Apoyada en una línea: una tabla inclinada 45° que toca la mesa solo con una arista.
  const arista = lampara([["pie", 200, 300]], [["pie", [0, 0, 0], [45, 0, 0]]]);
  ok(vuelco(arista).length === 1 && R.texto(vuelco(arista)[0]).includes("no se para solo") && vuelco(arista)[0].gravedad === "bloquea", `una tabla apoyada en una arista no se para sola (dijo: ${dice(arista)})`);

  // Lo que sí se para: no hay falso rechazo.
  const conBase = lampara([["base", 200, 200], ["pie", 100, 300], ["pantalla", 200, 200]],
    [["base", [0, 0, 0], [0, 0, 0]], ["pie", [50, 103, 6], [90, 0, 0]], ["pantalla", [0, 0, 306], [0, 0, 0]]]);
  ok(vuelco(conBase).length === 0, `una lámpara sobre una base acostada de 200 × 200 se para (dijo: ${dice(conBase)})`);
  const enCruz = lampara([["a", 200, 300], ["b", 200, 300], ["pantalla", 200, 200]],
    [["a", [0, 103, 0], [90, 0, 0]], ["b", [97, 0, 0], [90, 0, 90]], ["pantalla", [0, 0, 300], [0, 0, 0]]]);
  ok(vuelco(enCruz).length === 0, `dos tablas de canto en cruz se paran (dijo: ${dice(enCruz)})`);
  for (const f of archivos) {
    const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
    ok(vuelco(r).length === 0, `${f}: ningún ejemplo recibe nada por el vuelco (dijo: ${dice(r)})`);
  }
  // Lo que cuelga no se revisa, y lo que a veces se fija se dice sin bloquear.
  ok(vuelco({ ...deCanto(0), categoria: "lampara-techo" }).length === 0, "una lámpara de techo no se para en nada: no se revisa");
  ok(vuelco({ ...deCanto(0), categoria: "letrero" }).every((p) => p.gravedad === "aviso") && vuelco({ ...deCanto(0), categoria: "letrero" }).length === 1, "un letrero en una tabla de canto recibe un aviso, no un bloqueo");
  ok(vuelco({ ...volada, categoria: "repuesto" }).every((p) => p.gravedad === "aviso"), "un repuesto con el peso fuera de su apoyo recibe un aviso: va fijo a otra cosa");
  // Nunca lanza.
  for (const basura of [null, {}, [], "hola", { material: {}, piezas: [] }, { material: { tipo: "mdf", grueso: 15 }, piezas: [{ id: "a" }], ensamble: [{ pieza: "a", pos: [0, 0, 0] }] }]) {
    let e = "lanzó";
    try { e = R.equilibrio(basura); } catch { /* se dice abajo */ }
    ok(e === null, `con basura (${JSON.stringify(basura)}) el equilibrio responde null`);
  }
  // Cada material de pieza y de extra tiene su peso.
  for (const m of [...Object.keys(R.MATERIALES), ...Object.keys(globalThis.TallaCuerpos.MATERIALES)]) ok(R.DENSIDAD[m] > 0, `${m}: tiene su peso por metro cúbico`);
}

// ── Nada queda en el aire: el proyecto es una sola cosa ────────────────────────────────────────────────────────────
// Una pantalla dibujada 300 mm sobre su base, sin nada entre las dos, pasaba las tres revisiones: ninguna miraba si las
// piezas se tocan.
{
  const pieza = (id, a, b, mas) => ({ id, cantidad: 1, contorno: rect(a, b), operaciones: [], ...mas });
  const proyecto = (piezas, ensamble, mas) => ({
    formato: 2, id: "prueba-en-el-aire", categoria: "lampara", nombre: { es: "Prueba" },
    material: { tipo: "terciado", grueso: 6, plancha: [600, 900] }, union: "pegado",
    piezas, ensamble: ensamble.map(([id, pos, rot, copia]) => ({ pieza: id, copia: copia || 0, pos, rot: rot || [0, 0, 0] })), armado: [], ...mas,
  });
  const aire = (r) => R.revisar(r).filter((p) => R.texto(p).includes("en el aire"));
  const herraje = (r) => R.revisar(r).filter((p) => R.texto(p).includes("un herraje"));
  const dice = (r) => [...aire(r), ...herraje(r)].map((p) => `${p.gravedad}: ${R.texto(p)}`).join(" · ") || "nada";
  const grupos = (r) => (R.grupos(r) || []).map((g) => `${g.piezas.length}${g.pisa ? "" : "*"}`).join("+");

  // La base acostada, un pie de 100 × 300 parado al centro y la pantalla acostada sobre el pie.
  const base = pieza("base", 200, 200), pie = pieza("pie", 100, 300), pantalla = pieza("pantalla", 200, 200);
  const entera = proyecto([base, pie, pantalla], [["base", [0, 0, 0]], ["pie", [50, 103, 6], [90, 0, 0]], ["pantalla", [0, 0, 306]]]);
  ok(grupos(entera) === "3" && aire(entera).length === 0, `una lámpara con su pie es una sola cosa (grupos ${grupos(entera)}; dijo: ${dice(entera)})`);
  // La misma sin el pie: la pantalla queda 300 mm sobre la base.
  const flota = proyecto([base, pantalla], [["base", [0, 0, 0]], ["pantalla", [0, 0, 306]]]);
  ok(aire(flota).length === 1 && aire(flota)[0].gravedad === "bloquea" && R.texto(aire(flota)[0]) === "«pantalla» queda en el aire: no la sostiene nada",
    `una pantalla sin nada que la sostenga queda bloqueada (dijo: ${dice(flota)})`);
  ok(grupos(flota) === "1+1*", `son dos grupos, y uno no llega al suelo: ${grupos(flota)}`);
  // A 1 mm todavía se tocan (R.TOCA es 1,5), y a 2 mm ya no.
  const casi = (mm) => proyecto([base, pie, pantalla], [["base", [0, 0, 0]], ["pie", [50, 103, 6], [90, 0, 0]], ["pantalla", [0, 0, 306 + mm]]]);
  ok(R.TOCA === 1.5 && grupos(casi(1)) === "3" && grupos(casi(2)) === "2+1*", `a 1 mm dos piezas se tocan y a 2 mm no (grupos ${grupos(casi(1))} / ${grupos(casi(2))})`);
  ok(aire(casi(1)).length === 0 && herraje(casi(1)).length === 0, `lo que se toca no recibe nada (dijo: ${dice(casi(1))})`);
  // Cerca sin tocar (hasta R.CERCA): la puede sostener un herraje comprado. Se avisa y no bloquea. Más lejos, bloquea.
  for (const mm of [2, 13, 20]) {
    const ps = herraje(casi(mm));
    ok(ps.length === 1 && ps[0].gravedad === "aviso" && aire(casi(mm)).length === 0 &&
      R.texto(ps[0]) === "«pantalla» no toca ninguna otra pieza: la tiene que sostener un herraje que no está en la receta",
      `a ${mm} mm de las demás, una pieza recibe el aviso del herraje y no un bloqueo (dijo: ${dice(casi(mm))})`);
  }
  ok(R.CERCA === 25 && aire(casi(30)).length === 1 && aire(casi(30))[0].gravedad === "bloquea" && herraje(casi(30)).length === 0,
    `a 30 mm ya no hay herraje que valga: queda en el aire y bloquea (dijo: ${dice(casi(30))})`);
  ok((R.grupos(casi(13)) || []).some((g) => !g.pisa && g.cerca) && (R.grupos(casi(30)) || []).some((g) => !g.pisa && !g.cerca), "los grupos dicen cuál queda cerca y cuál no");
  // Un cajón entre dos costados, a 13 mm de cada uno y 54 mm sobre el fondo: lo llevan sus correderas, que se compran.
  const cajonera = proyecto([pieza("costado", 300, 200, { cantidad: 2 }), pieza("fondo", 300, 400), pieza("cajon", 280, 362)],
    [["fondo", [0, 0, 0]], ["costado", [0, 6, 6], [90, 0, 0], 0], ["costado", [0, 400, 6], [90, 0, 0], 1], ["cajon", [10, 19, 60]]],
    { categoria: "mueble" });
  ok(grupos(cajonera) === "3+1*" && aire(cajonera).length === 0 && herraje(cajonera).length === 1 && herraje(cajonera)[0].gravedad === "aviso",
    `un cajón a 13 mm de sus costados no bloquea el mueble: recibe el aviso del herraje (grupos ${grupos(cajonera)}; dijo: ${dice(cajonera)})`);
  // Dos piezas cerca una de la otra y lejos de todo lo que llega al suelo: ninguna sostiene a la otra.
  const dosLejos = proyecto([base, pantalla, pieza("tapa", 100, 100)], [["base", [0, 0, 0]], ["pantalla", [0, 0, 306]], ["tapa", [50, 50, 322]]]);
  ok(aire(dosLejos).length === 2 && aire(dosLejos).every((p) => p.gravedad === "bloquea") && herraje(dosLejos).length === 0,
    `dos piezas cerca una de la otra, y las dos lejos del resto, quedan en el aire (dijo: ${dice(dosLejos)})`);
  // Dos piezas en el aire que se tocan entre sí se dicen juntas.
  const dosArriba = proyecto([base, pantalla, pieza("tapa", 100, 100)], [["base", [0, 0, 0]], ["pantalla", [0, 0, 306]], ["tapa", [50, 50, 312]]]);
  ok(aire(dosArriba).length === 1 && R.texto(aire(dosArriba)[0]) === "«pantalla» y 1 más quedan en el aire: no las sostiene nada", `dos piezas en el aire que se tocan van en una sola frase (dijo: ${dice(dosArriba)})`);
  // Dos cosas separadas que llegan las dos al suelo no están en el aire: pueden ser un juego de dos.
  const juego = proyecto([base, pantalla], [["base", [0, 0, 0]], ["pantalla", [300, 0, 0]]]);
  ok(grupos(juego) === "1+1" && aire(juego).length === 0, `dos piezas separadas sobre la mesa no están en el aire (grupos ${grupos(juego)}; dijo: ${dice(juego)})`);
  // Dos tiras acostadas en cruz, una sobre la otra: ningún vértice de una cae en la otra, y se tocan igual.
  const cruz = proyecto([pieza("a", 200, 20), pieza("b", 20, 200)], [["a", [0, 90, 0]], ["b", [90, 0, 6]]]);
  ok(grupos(cruz) === "2" && aire(cruz).length === 0, `dos tiras en cruz, una sobre la otra, se tocan (grupos ${grupos(cruz)})`);
  // Una pieza que entra en el hueco de otra la toca: un pie que atraviesa la base por una caja de su medida.
  const conCaja = proyecto([pieza("base", 200, 200, { huecos: [rect(100, 6, 50, 97)] }), pie, pantalla],
    [["base", [0, 0, 20]], ["pie", [50, 103, 0], [90, 0, 0]], ["pantalla", [0, 0, 300]]]);
  ok(grupos(conCaja) === "3" && aire(conCaja).length === 0, `una pieza que pasa por la caja de otra la toca (grupos ${grupos(conCaja)}; dijo: ${dice(conCaja)})`);
  // Un extra une: dos placas una sobre otra con una barra que pasa por las dos. Sin la barra, la de arriba queda en el aire.
  const agujero = { huecos: [[["M", 110, 100], ["A", 10, 10, 0, 1, 1, 90, 100], ["A", 10, 10, 0, 1, 1, 110, 100], ["Z"]]] };
  const conBarra = proyecto([pieza("abajo", 200, 200, agujero), pieza("arriba", 200, 200, agujero)],
    [["abajo", [0, 0, 0]], ["arriba", [0, 0, 150]], ["barra", [100, 100, 0]]],
    { extras: [{ id: "barra", forma: "barra-redonda", material: "acero", medidas: [20], largo: 156, corte: "mano" }] });
  ok(grupos(conBarra) === "3" && aire(conBarra).length === 0, `una barra que pasa por dos placas las une (grupos ${grupos(conBarra)}; dijo: ${dice(conBarra)})`);
  const sinBarra = { ...conBarra, ensamble: conBarra.ensamble.filter((e) => e.pieza !== "barra"), extras: [] };
  ok(aire(sinBarra).length === 1 && R.texto(aire(sinBarra)[0]).includes("«arriba»"), `sin la barra, la placa de arriba queda en el aire (dijo: ${dice(sinBarra)})`);
  // Ningún ejemplo tiene una pieza en el aire, y cada uno es una sola cosa (el número de casa son dos dígitos sobre la mesa).
  for (const f of archivos) {
    const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")), gs = R.grupos(r);
    ok(gs && gs.every((g) => g.pisa) && aire(r).length === 0, `${f}: ningún ejemplo tiene una pieza en el aire (grupos ${grupos(r)}; dijo: ${dice(r)})`);
    ok(gs && (gs.length === 1 || f === "numero-casa.json"), `${f}: es una sola cosa (grupos ${grupos(r)})`);
  }
  // Donde las piezas sueltas pueden ser normales se dice y no bloquea.
  ok(JSON.stringify(R.SUELTAS) === JSON.stringify([...R.CUELGAN, ...R.SE_FIJAN, "tablero-de-juego"]), "las piezas sueltas son normales en lo que cuelga, en lo que se fija y en un tablero de juego");
  for (const t of ["lampara-techo", "letrero", "tablero-de-juego"]) {
    const ps = aire({ ...flota, categoria: t });
    ok(ps.length === 1 && ps[0].gravedad === "aviso", `${t}: una pieza en el aire recibe un aviso, no un bloqueo (dijo: ${ps.map((p) => p.gravedad).join(", ") || "nada"})`);
  }
  for (const t of ["silla", "mesa", "trofeo", "lampara-pie", "arcade"]) {
    ok(aire({ ...flota, categoria: t }).every((p) => p.gravedad === "bloquea") && aire({ ...flota, categoria: t }).length === 1, `${t}: una pieza en el aire bloquea`);
  }
  // Nunca lanza.
  for (const basura of [null, {}, [], "hola", { material: {}, piezas: [] }, { material: { tipo: "mdf", grueso: 15 }, piezas: [{ id: "a" }], ensamble: [{ pieza: "a", pos: [0, 0, 0] }] }]) {
    let g = "lanzó";
    try { g = R.grupos(basura); } catch { /* se dice abajo */ }
    ok(g === null, `con basura (${JSON.stringify(basura)}) los grupos responden null`);
  }
}

// Cada material tiene sus números, y ninguno es un invento optimista.
for (const [id, m] of Object.entries(R.MATERIALES)) {
  ok(m.E > 0 && m.rotura > 0 && m.seguridad >= 4, `${id}: los valores del material tienen que ser positivos y con factor ≥ 4`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de si aguanta`);
process.exit(fallas ? 1 : 0);
