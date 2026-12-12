// Pruebas del guardia que decide si un proyecto SALE DE LO QUE HAY en el taller (ui/motor/alcanza.js).
// Uso: node pruebas/alcanza.mjs
//
// «Tengo una tabla de pino y un fierro» es una promesa: el diseño sale de eso y no se compra nada. Si el guardia se equivoca,
// la persona lo descubre con la tabla ya cortada. Por eso no se compara ningún dibujo: se revisan propiedades.
//   1. Lo que se anota se lee limpio, y lo que no se entiende se bota.
//   2. El acomodo no miente: ninguna pieza se sale de su tabla, ninguna pisa a otra y ninguna se pierde. Sobre la repisa de
//      ejemplo y sobre piezas y tablas al azar, con semilla fija.
//   3. La superficie de corte manda: una tabla más grande que la máquina se troza en paños que sí entran.
//   4. Un proyecto que NO sale de lo que hay se rechaza. Sin esta mitad, un `revisar` que devuelve siempre «todo bien» pasaría.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "fresas", "alcanza"]) require(path.join(RAIZ, "ui/motor", f + ".js"));
const A = globalThis.TallaAlcanza, G = globalThis.TallaGeo, F = globalThis.TallaFresas;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
const bloquea = (ps) => ps.filter((p) => p.gravedad === "bloquea").map(A.texto);
const repisa = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/repisa-con-barra.json"), "utf8"));
const tabla = (ancho, largo, extra) => ({ que: "tabla", material: "pino", grueso: 18, ancho, largo, cantidad: 1, ...extra });
const barra = (largo, extra) => ({ que: "extra", forma: "barra-redonda", material: "acero", medidas: [12], largo, cantidad: 1,
  corte: "mano", ...extra });
const TALLER = [tabla(300, 1200), barra(1000)];
/** Rompe el proyecto o el taller y exige que quede bloqueado por algo que contiene `pista`. */
function noSale(que, receta, tengo, pista) {
  const dichos = bloquea(A.revisar(receta, tengo));
  total++;
  if (!dichos.some((p) => p.includes(pista))) {
    fallas++;
    console.log(`  ✗ ${que} — no lo bloqueó (dijo: ${dichos.join(" · ") || "nada"})`);
  }
}

// ── 1. Leer lo anotado ───────────────────────────────────────────────────────────────────────────────────────────────────
const leido = A.leer(TALLER);
ok(leido.tablas.length === 1 && leido.extras.length === 1, "una tabla y una barra bien anotadas se leen las dos");
ok(A.leer(JSON.stringify(TALLER)).tablas.length === 1, "el inventario también se lee como texto JSON, que es como se guarda");
for (const basura of [null, undefined, 7, "no es json", "{}", [null, 3, "x"], [{ que: "tabla" }], [tabla(-5, 300)], [tabla(300, 99999)],
  [tabla(300, 600, { cantidad: 0 })], [tabla(300, 600, { cantidad: 1.5 })], [barra(500, { forma: "liston" })],
  [barra(500, { corte: "cnc" })], [barra(500, { medidas: [] })], [barra(0)], [{ que: "otra-cosa", cantidad: 1 }]]) {
  const l = A.leer(basura);
  ok(l.tablas.length === 0 && l.extras.length === 0, `lo que no se entiende se bota: ${JSON.stringify(basura)}`);
}
ok(A.leer(Array.from({ length: 30 }, () => tabla(300, 600))).tablas.length === 12, "se leen hasta 12 cosas, no más");
ok(A.leer([barra(500, { forma: "tubo-redondo", medidas: [20, 12] })]).extras.length === 0, "un tubo cuya pared no deja hueco no es un tubo");

// ── 2. El acomodo no miente ──────────────────────────────────────────────────────────────────────────────────────────────
/** Las propiedades que tiene que cumplir cualquier acomodo, con las piezas que se pidieron. */
function revisarAcomodo(a, receta, tablas, donde) {
  const S = A.SEPARA, pedidas = receta.piezas.reduce((s, p) => s + Math.max(1, p.cantidad || 1), 0);
  const puestas = a.hojas.reduce((s, h) => s + h.puestas.length, 0);
  ok(puestas + a.sobran.length === pedidas, `${donde}: ninguna pieza se pierde (${puestas} puestas + ${a.sobran.length} que sobran de ${pedidas})`);
  ok(a.usado >= 0 && a.usado <= 1 + 1e-9, `${donde}: lo usado es una parte de la madera, dio ${a.usado}`);
  for (const [i, h] of a.hojas.entries()) {
    ok(F.cabe(h.ancho, h.largo), `${donde}: el paño ${i} (${h.ancho} × ${h.largo}) entra en la superficie de corte`);
    for (const [k, q] of h.puestas.entries()) {
      ok(q.x >= S - 1e-6 && q.y >= S - 1e-6 && q.x + q.ancho <= h.ancho - S + 1e-6 && q.y + q.alto <= h.largo - S + 1e-6,
        `${donde}: «${q.pieza}» queda dentro de su tabla, con ${S} mm al borde`);
      // La caja de la pieza es la de su contorno, derecha o girada: no se achica para que quepa.
      const p = receta.piezas.find((x) => x.id === q.pieza), c = G.caja(G.leerContorno(p.contorno));
      const [w, alto] = q.girada ? [c.alto, c.ancho] : [c.ancho, c.alto];
      ok(Math.abs(q.ancho - w) < 1e-6 && Math.abs(q.alto - alto) < 1e-6, `${donde}: «${q.pieza}» ocupa su tamaño de verdad`);
      // Y el contorno puesto en la tabla cae dentro de esa caja.
      const pts = A.puesta(receta, q);
      ok(pts.length >= 3 && pts.every(([x, y]) => x >= q.x - 1e-6 && x <= q.x + q.ancho + 1e-6 && y >= q.y - 1e-6 && y <= q.y + q.alto + 1e-6),
        `${donde}: el contorno de «${q.pieza}» cae dentro de su lugar en la tabla`);
      for (const o of h.puestas.slice(k + 1)) {
        const lejos = q.x + q.ancho + S <= o.x + 1e-6 || o.x + o.ancho + S <= q.x + 1e-6
          || q.y + q.alto + S <= o.y + 1e-6 || o.y + o.alto + S <= q.y + 1e-6;
        ok(lejos, `${donde}: «${q.pieza}» y «${o.pieza}» no se pisan y dejan ${S} mm entre las dos`);
      }
    }
  }
}
const enLaTabla = A.acomodo(repisa, leido.tablas);
revisarAcomodo(enLaTabla, repisa, leido.tablas, "la repisa en su tabla");
ok(enLaTabla.sobran.length === 0, "la repisa de ejemplo sale entera de una tabla de 300 × 1200");
ok(A.acomodo(repisa, []).sobran.length === 4, "sin tablas no se acomoda nada, y se dice cuáles sobran");

// Piezas y tablas al azar, con semilla fija: las mismas propiedades, quepan o no.
let semilla = 20261207;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const entre = (a, b) => Math.round(a + azar() * (b - a));
for (let caso = 0; caso < 60; caso++) {
  const receta = { piezas: Array.from({ length: entre(1, 9) }, (_, i) => {
    const [a, b] = [entre(30, 500), entre(30, 500)];
    return { id: "p" + i, cantidad: entre(1, 3), contorno: [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]] };
  }) };
  const tablas = Array.from({ length: entre(1, 3) }, () => tabla(entre(150, 1500), entre(300, 2600), { cantidad: entre(1, 2) }));
  revisarAcomodo(A.acomodo(receta, tablas), receta, tablas, `al azar ${caso}`);
}

// ── 3. La superficie de corte manda ──────────────────────────────────────────────────────────────────────────────────────
ok(A.MESA[0] === 600 && A.MESA[1] === 900, "sin medir, la superficie es la nominal de una 6090");
ok(A.cabeEnMesa(tabla(600, 900)) && A.cabeEnMesa(tabla(900, 600)) && !A.cabeEnMesa(tabla(300, 1200)), "una tabla cabe derecha o girada, o no cabe");
ok(JSON.stringify(A.panos(tabla(300, 800))) === JSON.stringify([{ ancho: 300, largo: 800, x: 0, y: 0 }]), "una tabla que cabe es un solo paño, ella misma");
/** Los paños de una tabla: cada uno entra en la máquina, ninguno pisa a otro y entre dos queda el corte de la sierra. */
function revisarPanos(t, donde) {
  const ps = A.panos(t);
  for (const [i, p] of ps.entries()) {
    ok(F.cabe(p.ancho, p.largo), `${donde}: el paño ${i} entra en la superficie de corte`);
    ok(p.x >= 0 && p.y >= 0 && p.x + p.ancho <= t.ancho + 1e-6 && p.y + p.largo <= t.largo + 1e-6, `${donde}: el paño ${i} sale de la tabla`);
    ok(Math.min(p.ancho, p.largo) >= A.RETAZO, `${donde}: el paño ${i} se puede sujetar (no es más angosto que ${A.RETAZO} mm)`);
    for (const o of ps.slice(i + 1)) {
      const lejos = p.x + p.ancho + A.SIERRA <= o.x + 1e-6 || o.x + o.ancho + A.SIERRA <= p.x + 1e-6
        || p.y + p.largo + A.SIERRA <= o.y + 1e-6 || o.y + o.largo + A.SIERRA <= p.y + 1e-6;
      ok(lejos, `${donde}: dos paños no se pisan y entre los dos queda el corte de la sierra`);
    }
  }
  return ps;
}
ok(revisarPanos(tabla(300, 1200), "300 × 1200").length === 2, "una tabla de 300 × 1200 se troza en dos paños");
ok(revisarPanos(tabla(1220, 2440), "1220 × 2440").length >= 6, "una plancha entera se troza en varios paños");
ok(revisarPanos(tabla(300, 930), "300 × 930").length === 1, "el retazo de 27 mm que sobra no cuenta como paño");
for (let caso = 0; caso < 40; caso++) revisarPanos(tabla(entre(60, 2000), entre(60, 3000)), `paños al azar ${caso}`);
// Una pieza de 1000 mm cabe en una tabla de 1200, pero no en ningún paño: la máquina no alcanza los dos a la vez.
const tablon = { piezas: [{ id: "larga", cantidad: 1, contorno: [["M", 0, 0], ["L", 1000, 0], ["L", 1000, 100], ["L", 0, 100], ["Z"]] }] };
ok(A.acomodo(tablon, [tabla(300, 1200)]).sobran.length === 1, "una pieza de 1000 mm no sale de una tabla de 1200 en una máquina de 900");
// Con la superficie medida, todo lo anterior sigue a esa medida.
F.superficie(1300, 2500);
ok(A.MESA[0] === 1300 && A.MESA[1] === 2500, "la superficie medida en Ajustes es la que usa el acomodo");
ok(A.panos(tabla(300, 1200)).length === 1 && A.acomodo(tablon, [tabla(300, 1200)]).sobran.length === 0,
  "en una máquina más grande, la misma tabla no se troza y la pieza larga sí sale");
F.superficie();
ok(A.MESA[0] === 600 && A.MESA[1] === 900, "y al borrar la medida vuelve la nominal");

// ── 4. Lo que sale se acepta, y lo que NO sale se rechaza ────────────────────────────────────────────────────────────────
ok(A.revisar(repisa, []).length === 0 && A.revisar(repisa, null).length === 0, "sin nada anotado no hay nada que revisar: la plancha se compra");
const dice = A.revisar(repisa, TALLER);
ok(bloquea(dice).length === 0, `la repisa de ejemplo sale de su taller: ${bloquea(dice).join(" · ")}`);
ok(dice.some((p) => p.gravedad === "dice" && A.texto(p).includes("Las 4 piezas caben")), "y se dice que las piezas caben, con cuánta madera ocupan");
ok(dice.some((p) => p.gravedad === "aviso" && A.texto(p).includes("2 paños")), "y se avisa que la tabla hay que trozarla antes");
ok(bloquea(A.revisar(repisa, [barra(1000)])).length === 0, "solo con la barra anotada, la madera se compra y no se revisa");

noSale("la madera es de otro material", repisa, [tabla(300, 1200, { material: "mdf" }), barra(1000)], "no está entre tus tablas");
noSale("la madera es de otro grueso", repisa, [tabla(300, 1200, { grueso: 15 }), barra(1000)], "no está entre tus tablas");
noSale("la tabla es muy corta", repisa, [tabla(300, 700), barra(1000)], "No logré acomodar");
noSale("la tabla es muy angosta", repisa, [tabla(150, 1200), barra(1000)], "No logré acomodar");
noSale("no hay ninguna barra", repisa, [tabla(300, 1200), barra(1000, { forma: "tubo-redondo", medidas: [12, 2] })], "no está entre lo que tienes");
noSale("la barra es de otro diámetro", repisa, [tabla(300, 1200), barra(1000, { medidas: [10] })], "no está entre lo que tienes");
noSale("la barra es de otro material", repisa, [tabla(300, 1200), barra(1000, { material: "aluminio" })], "no está entre lo que tienes");
noSale("la barra es más corta que el trozo", repisa, [tabla(300, 1200), barra(500)], "no salen");
noSale("la barra no se puede cortar y es de otro largo", repisa, [tabla(300, 1200), barra(1000, { corte: "entero" })], "no salen");
// Una barra que va entera necesita una de su largo justo.
const entera = copia(repisa);
entera.extras[0].corte = "entero";
noSale("el diseño pide la barra entera y la que hay es más larga", entera, [tabla(300, 1200), barra(1000, { corte: "entero" })], "va entero");
ok(bloquea(A.revisar(entera, [tabla(300, 1200), barra(540, { corte: "entero" })])).length === 0, "con una barra del largo justo, el diseño de barra entera sí sale");
ok(bloquea(A.revisar(repisa, [tabla(300, 1200), barra(540, { corte: "entero" })])).length === 0, "y un trozo del largo justo se lleva esa barra, aunque no se pueda cortar");
// Cada corte a mano se come la hoja de la sierra: dos trozos de 300 no salen de una barra de 600.
const dos = copia(repisa);
dos.extras[0].largo = 300;
dos.extras[0].cantidad = 2;
noSale("dos trozos de 300 mm de una barra de 600", dos, [tabla(300, 1200), barra(600)], "no salen");
ok(bloquea(A.revisar(dos, [tabla(300, 1200), barra(600 + A.SIERRA)])).length === 0, `con ${A.SIERRA} mm más para la sierra, los dos trozos sí salen`);
ok(bloquea(A.revisar(dos, [tabla(300, 1200), barra(320, { cantidad: 2 })])).length === 0, "y también salen de dos barras de 320");

// Nunca lanza, le llegue lo que le llegue: es lo último que se revisa antes de mostrar un diseño.
for (const rara of [null, undefined, {}, { piezas: "x" }, { piezas: [{ id: "a", contorno: "no" }], extras: [{}] }, { material: 3, extras: "y" }]) {
  let dicho = null;
  try { dicho = A.revisar(rara, TALLER); } catch (e) { dicho = null; }
  ok(Array.isArray(dicho), `revisar no lanza con ${JSON.stringify(rara)}`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de si alcanza con lo que hay`);
process.exit(fallas ? 1 : 0);
