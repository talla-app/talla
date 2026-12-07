// Pruebas del que elige la fresa y del que revisa que se pueda cortar (ui/motor/fresas.js).
// Uso: node pruebas/fresas.mjs
//
// Lo que más importa de este archivo es la última parte: las combinaciones que arruinan la pieza o rompen la fresa tienen que
// quedar BLOQUEADAS. Una fresa recta de dos filos en acrílico derrite el plástico, lo suelda atrás del filo, traba la fresa y
// puede rajar la plancha entera. Si eso pasa la prueba, la app no sirve para lo que es.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
const G = globalThis.TallaGeo;
const F = require(path.join(RAIZ, "ui/motor/fresas.js"));

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
const bloquea = (r) => F.revisar(r).filter((p) => p.gravedad === "bloquea").map(F.texto);
/** Rompe la receta y exige que quede bloqueada por algo que contiene `pista`. */
function rota(r, que, romper, pista) {
  const mala = copia(r);
  romper(mala);
  const dichos = bloquea(mala);
  total++;
  if (!dichos.some((p) => p.includes(pista))) {
    fallas++;
    console.log(`  ✗ ${r.id}: ${que} — no lo bloqueó (dijo: ${dichos.join(" · ") || "nada"})`);
  }
}

// ── 1. Leer el id de una fresa ────────────────────────────────────────────────────────────────────────────────────────────
for (const [id, fam, n] of [["recta-6", "recta", 6], ["espiral-abajo-6.35", "espiral-abajo", 6.35],
                            ["o-flute-3.175", "o-flute", 3.175], ["v-60", "v", 60], ["broca-4", "broca", 4]]) {
  const f = F.leer(id);
  ok(f.familia === fam && f.numero === n, `${id} se lee como ${fam}/${n}, se leyó ${f.familia}/${f.numero}`);
}
ok(F.leer("no-existe-9").familia === null, "una familia que no existe se lee como null");
ok(F.leer("").familia === null, "un id vacío no rompe");
ok(F.leer("v-60").diametro === null, "una fresa en V no tiene diámetro, tiene grados");

// ── 2. El radio más apretado, que es lo que decide el diámetro ────────────────────────────────────────────────────────────
const rect = (a, b) => G.leerContorno([["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]]);
ok(F.radioInterno(rect(60, 15), true) === 0, "vaciando un rectángulo por dentro, las cuatro esquinas son vivas: radio 0");
ok(F.radioInterno(rect(60, 15), false) === Infinity, "cortando un rectángulo por fuera no hay esquina que apriete");
// Un contorno con una entrante en L: por fuera, la esquina de adentro es la que aprieta.
const ele = G.leerContorno([["M", 0, 0], ["L", 100, 0], ["L", 100, 40], ["L", 40, 40], ["L", 40, 100], ["L", 0, 100], ["Z"]]);
ok(F.radioInterno(ele, false) === 0, "una L tiene una esquina entrante viva al cortarla por fuera");
// Un círculo de 20 mm de radio hecho de arcos: vaciado por dentro, nada aprieta más que su propio radio.
const circulo = G.leerContorno([["M", 0, 20], ["A", 20, 20, 0, 0, 1, 40, 20], ["A", 20, 20, 0, 0, 1, 0, 20], ["Z"]]);
const rc = F.radioInterno(circulo, true);
ok(rc > 15 && rc < 26, `el radio interno de un círculo de 20 mm tiene que dar cerca de 20, dio ${Math.round(rc)}`);

// ── 3. Elegir: cada material pide su forma, y la máquina pone el techo ────────────────────────────────────────────────────
for (const mat of Object.keys(F.MATERIALES)) {
  const e = F.elegir(mat, "contorno", { profundidad: 15, grueso: 15 });
  ok(e, `${mat}: tiene que haber una fresa para cortar 15 mm`);
  if (!e) continue;
  ok(e.diametro <= F.MAQUINA.diametroMax, `${mat}: eligió ${e.diametro} mm y la tuerca aprieta ${F.MAQUINA.diametroMax}`);
  ok(e.corte.avance <= F.MAQUINA.avanceMax, `${mat}: el avance ${e.corte.avance} pasa el techo del pórtico`);
  ok(e.corte.pasada <= F.MAQUINA.pasadaMax, `${mat}: la pasada ${e.corte.pasada} pasa lo que saca el husillo`);
  ok(e.corte.rpm >= F.MAQUINA.rpm[0] && e.corte.rpm <= F.MAQUINA.rpm[1], `${mat}: las rpm quedan fuera del husillo`);
  // Lo que el material prohíbe, no se puede elegir nunca.
  ok(!F.MATERIALES[mat].prohibidas[e.familia], `${mat}: eligió ${e.familia}, que ese material prohíbe`);
  ok(e.filos >= 1, `${mat}: una fresa sin filos no existe`);
}
// Los plásticos van con un filo, porque lo que los arruina es el calor.
for (const mat of ["acrilico", "policarbonato", "aluminio-compuesto"]) {
  ok(F.elegir(mat, "contorno", { profundidad: 10, grueso: 10 }).filos === 1, `${mat} tiene que cortarse con un solo filo`);
}
// El terciado se astilla por las dos caras: en un corte que atraviesa, la de compresión es la que resuelve las dos.
ok(F.elegir("terciado", "contorno", { profundidad: 15, grueso: 15 }).familia === "compresion",
  "para atravesar terciado, la de compresión");
// Atravesar y quedarse arriba NO son la misma fresa: una descendente deja la cara de arriba impecable pero tapa el corte.
ok(F.elegir("mdf", "contorno", { profundidad: 2, grueso: 15 }).familia === "espiral-abajo",
  "un rebaje que no atraviesa va con descendente, para que la cara de arriba quede limpia");
ok(F.elegir("mdf", "contorno", { profundidad: 15, grueso: 15 }).familia !== "espiral-abajo",
  "un corte que atraviesa NO va con descendente: empuja el polvo hacia abajo y tapa el corte");
ok(F.situacion("contorno", 15, 15) === "pasa" && F.situacion("contorno", 2, 15) === "encima",
  "la situación distingue atravesar de quedarse arriba");
// Un canal angosto manda sobre el gusto: la fresa no pasa si no cabe.
ok(F.elegir("mdf", "cajera", { ancho: 3, profundidad: 10, grueso: 15 }).diametro <= 3,
  "en un canal de 3 mm no entra una fresa de 6");
// Una esquina viva NO baja el diámetro: para eso está el alivio. Si bajara, daría una fresa de 1 mm y el mismo problema.
ok(F.elegir("mdf", "cajera", { radio: 0, ancho: 15, profundidad: 15, grueso: 15 }).diametro >= 6,
  "una esquina viva se resuelve con alivio, no con una fresa de juguete");
// Entre dos diámetros casi iguales, gana el que se consigue.
ok(F.elegir("mdf", "contorno", { profundidad: 15, grueso: 15 }).diametro === 6,
  "entre 6 y 6,35 mm elige 6, que es la que está en el cajón");
// Cada operación va con la forma que la hace.
ok(F.elegir("mdf", "taladro", { ancho: 4 }).familia === "broca", "un agujero se hace con broca, no con fresa");
ok(F.elegir("mdf", "v-carve", {}).familia === "v", "el v-carve va con fresa en V");
ok(F.elegir("mdf", "avellanado", {}).familia === "avellanador", "avellanar va con avellanador");
ok(F.elegir("no-existe", "contorno", {}) === null, "un material que no existe no devuelve una fresa inventada");
// Un corte más honda que lo que corta la fresa tiene que avisarse, no esconderse.
ok(F.elegir("mdf", "contorno", { profundidad: 40, grueso: 40 }).avisos.length > 0,
  "bajar 40 mm con lo que aprieta una ER11 tiene que avisar que hace falta una de corte largo");
// Los números del corte salen de la fórmula, no de un número bonito: avance = rpm × filos × diente.
const e6 = F.elegir("acrilico", "contorno", { profundidad: 10, grueso: 10 });
ok(Math.abs(e6.corte.avance - e6.corte.rpm * e6.filos * e6.corte.diente) <= 10,
  `el avance tiene que ser rpm × filos × diente (${e6.corte.avance} vs ${e6.corte.rpm * e6.filos * e6.corte.diente})`);

// ── 4. Las recetas que traemos se pueden cortar ───────────────────────────────────────────────────────────────────────────
const archivos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort();
for (const f of archivos) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  const malos = bloquea(r);
  ok(malos.length === 0, `${r.id}: ${malos.join(" · ")}`);
  const fresas = [...new Set(r.piezas.flatMap((p) => p.operaciones.map((o) => o.fresa)))];
  console.log(`${r.id} (${r.material.tipo}): ${fresas.join(", ")}`);
  // Y cada una tiene que ser la que el motor elegiría: si no, la receta dice una cosa y la app recomienda otra.
  for (const p of r.piezas) {
    for (const o of p.operaciones) {
      const mejor = F.elegir(r.material.tipo, o.tipo, { profundidad: o.profundidad, grueso: r.material.grueso });
      if (mejor) ok(mejor.familia === F.leer(o.fresa).familia,
        `${r.id} → ${p.id}: la receta pide ${o.fresa} para ${o.tipo} y el motor elige ${mejor.id}`);
    }
  }
}

// ── 5. Lo que NO se puede cortar queda bloqueado ──────────────────────────────────────────────────────────────────────────
const caja = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/caja-sin-tornillos.json"), "utf8"));
const digito = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/numero-casa.json"), "utf8"));
rota(caja, "una fresa que no existe", (m) => { m.piezas[0].operaciones[0].fresa = "lo-que-sea-9"; }, "no existe");
rota(caja, "una broca cortando un contorno", (m) => { m.piezas[1].operaciones[0].fresa = "broca-4"; }, "no lo hace");
rota(caja, "una fresa de 12 mm en una tuerca ER11", (m) => { m.piezas[1].operaciones[0].fresa = "recta-12"; }, "aprieta hasta");
rota(caja, "bajar 15 mm con una fresa de 2 mm", (m) => { m.piezas[1].operaciones[0].fresa = "recta-2"; }, "de largo");
rota(caja, "bajar todo el grueso de una sola pasada", (m) => { m.piezas[1].operaciones[0].pasada = 15; }, "aguanta");
rota(caja, "una caja sin alivio en las esquinas", (m) => { m.piezas[0].operaciones[0].alivio = "ninguno"; }, "necesita alivio");
// Las tres que arruinan la pieza o rajan la plancha. Esta es la razón de ser del archivo.
rota(digito, "una fresa recta de dos filos en acrílico",
  (m) => { m.material.tipo = "acrilico"; m.piezas[0].operaciones[0].fresa = "recta-6"; }, "derriten el plástico");
rota(digito, "una fresa recta en policarbonato",
  (m) => { m.material.tipo = "policarbonato"; m.piezas[0].operaciones[0].fresa = "recta-6"; }, "lo sueldan");
rota(digito, "una fresa recta en panel de aluminio",
  (m) => { m.material.tipo = "aluminio-compuesto"; m.piezas[0].operaciones[0].fresa = "recta-6"; }, "lo pegan");
// Cambiar de material tiene que cambiar la fresa: es lo que David pidió poder hacer.
for (const mat of ["acrilico", "terciado", "aluminio-compuesto", "policarbonato"]) {
  const antes = F.elegir("mdf", "contorno", { profundidad: 15, grueso: 15 }).familia;
  const ahora = F.elegir(mat, "contorno", { profundidad: 15, grueso: 15 }).familia;
  ok(antes !== ahora, `al pasar de mdf a ${mat}, la fresa tiene que cambiar (las dos dicen ${ahora})`);
}
// Y en los que se derriten, la fresa del MDF (dos filos) tiene que quedar bloqueada por los filos, sea cual sea su forma.
for (const mat of ["acrilico", "policarbonato", "aluminio-compuesto"]) {
  ok(F.MATERIALES[mat].filosMax === 1, `${mat} tiene que aguantar un solo filo`);
  for (const fresa of ["recta-6", "espiral-arriba-6", "espiral-abajo-6", "compresion-6"]) {
    const otro = copia(caja);
    otro.material.tipo = mat;
    otro.piezas[1].operaciones[0].fresa = fresa;
    ok(bloquea(otro).some((x) => x.includes("filos")),
      `${fresa} en ${mat} tiene que quedar bloqueada por los filos, no solo la recta`);
  }
  // Y la de un filo tiene que pasar, o la regla estaría prohibiendo cortar ese material.
  const bueno = copia(caja);
  bueno.material.tipo = mat;
  for (const pz of bueno.piezas) for (const o of pz.operaciones) o.fresa = "o-flute-6";
  ok(!bloquea(bueno).some((x) => x.includes("filos")), `una fresa de un filo en ${mat} tiene que pasar`);
}

// El revisor no se cae con basura y nunca lanza.
for (const basura of [null, {}, [], "hola", { material: {} }, { material: { tipo: "mdf", grueso: 15 }, piezas: "no" }]) {
  let p;
  try {
    p = F.revisar(basura);
  } catch {
    p = null;
  }
  ok(Array.isArray(p), `con basura (${JSON.stringify(basura)}) el revisor devuelve una lista, no lanza`);
}
// Cada familia y cada material tienen que estar completos: un hueco aquí es una fresa mal elegida en silencio.
for (const [id, f] of Object.entries(F.FAMILIAS)) {
  ok(f.filos >= 1 && f.hace.length > 0 && f.nombre && f.dice, `la familia ${id} está incompleta`);
}
for (const [id, m] of Object.entries(F.MATERIALES)) {
  ok(m.familias && m.familias.pasa && m.familias.encima && m.familias.cajera,
    `${id}: le faltan familias para alguna situación`);
  ok(m.diente > 0 && m.rpm > 0 && m.pasada > 0 && m.dice, `${id}: le faltan números de corte`);
  for (const lista of Object.values(m.familias)) {
    for (const fam of lista) {
      ok(F.FAMILIAS[fam], `${id}: nombra la familia ${fam}, que no existe`);
      ok(!m.prohibidas[fam], `${id}: tiene ${fam} en su lista y también prohibida`);
    }
  }
}
ok(F.MAQUINA.calibrada === false, "la máquina no está calibrada y la app no puede decir que sí");

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de las fresas`);
process.exit(fallas ? 1 : 0);
