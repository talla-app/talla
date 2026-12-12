// Pruebas del plano cotado (ui/motor/plano.js) y de la lista de compra (ui/motor/lista.js), sobre las recetas de recetas/.
// Uso: node pruebas/planos.mjs
//
// Se revisan invariantes, no cómo se ve: que el dibujo entre en la hoja, que ninguna cota caiga fuera, que la plancha alcance
// para el área de las piezas y que el recorrido de las fresas sume lo mismo que el corte. Y la mitad que más importa: romper
// la receta a propósito y exigir que la lista se queje.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
require(path.join(RAIZ, "ui/motor/plano.js"));
require(path.join(RAIZ, "ui/motor/fresas.js"));
require(path.join(RAIZ, "ui/motor/lista.js"));
const G = globalThis.TallaGeo;
const P = globalThis.TallaPlano;
const L = globalThis.TallaLista;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
const cerca = (a, b, tol) => Math.abs(a - b) <= (tol ?? 0.01);

const archivos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort();
ok(archivos.length >= 3, `hay al menos 3 recetas, hay ${archivos.length}`);

for (const f of archivos) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  console.log(r.id);

  // ── El plano de cada pieza ──
  for (const p of r.piezas) {
    const m = P.medidas(r, p);
    const caja = G.caja(G.leerContorno(p.contorno));
    ok(cerca(m.ancho, caja.ancho, 0.02) && cerca(m.alto, caja.alto, 0.02),
      `${r.id}/${p.id}: el plano mide ${m.ancho}×${m.alto} y la pieza ${caja.ancho}×${caja.alto}`);

    // Los huecos se miden desde la esquina de abajo a la izquierda: ninguno puede quedar fuera de la pieza.
    for (const [i, h] of m.huecos.entries()) {
      ok(h.x >= -0.02 && h.y >= -0.02 && h.x + h.ancho <= m.ancho + 0.02 && h.y + h.alto <= m.alto + 0.02,
        `${r.id}/${p.id}: el hueco ${i + 1} se sale de la pieza en el plano`);
    }
    ok(m.formas.reduce((a, x) => a + x.cuantos, 0) === m.huecos.length,
      `${r.id}/${p.id}: las formas de hueco no suman los huecos`);
    for (const lista of [m.cotasX, m.cotasY]) {
      ok(lista.length <= 8, `${r.id}/${p.id}: demasiadas cotas (${lista.length}): el plano no se lee`);
      ok(lista.every((v, i) => i === 0 || v > lista[i - 1]), `${r.id}/${p.id}: las cotas no están en orden`);
    }

    // Lo que de verdad importa del plano: que entre en la hoja, con sus cotas y su viñeta.
    const e = P.escala(m);
    ok(e > 0 && e <= 1, `${r.id}/${p.id}: la escala ${e} no sirve (nunca se agranda una pieza)`);
    const svg = P.svg(r, p, { pieza: p.id, material: "MDF", cantidad: "1 pieza", escala: "Escala", real: "Tamaño real" });
    ok(svg.startsWith("<svg"), `${r.id}/${p.id}: no devolvió un SVG`);
    ok(!/NaN|Infinity|undefined|null/.test(svg), `${r.id}/${p.id}: el SVG trae números imposibles`);
    const huecos = (svg.match(/class="hueco"/g) || []).length;
    ok(huecos === (p.huecos || []).length, `${r.id}/${p.id}: el SVG dibuja ${huecos} huecos y la pieza tiene ${(p.huecos || []).length}`);
    // Ningún punto del dibujo se sale de la hoja (con 1 mm de gracia por el grosor de la línea y la letra).
    // Se miran solo las coordenadas del dibujo: el ángulo de un rotate() no es un punto.
    const sinGiros = svg.replace(/transform="[^"]*"/g, "");
    const fuera = [...sinGiros.matchAll(/[-\d.]+ [-\d.]+/g)].map((x) => x[0].split(" ").map(Number))
      .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (x < -1 || y < -1 || x > P.HOJA.ancho + 1 || y > P.HOJA.alto + 1));
    ok(fuera.length === 0, `${r.id}/${p.id}: ${fuera.length} puntos del plano caen fuera de la hoja (${JSON.stringify(fuera[0])})`);
  }

  // ── La lista de compra ──
  const l = L.de(r);
  console.log(`  (${l.planchas.cuantas} plancha(s), ${l.fresas.length} fresa(s), ${l.tiempo.minutos} min, ${l.corte.largo} mm)`);
  ok(l.problemas.length === 0, `${r.id}: ${l.problemas.map(L.texto).join(" · ")}`);
  ok(l.planchas.cuantas >= 1, `${r.id}: no cuenta ninguna plancha`);
  ok(l.planchas.cuantas * l.planchas.areaPlancha >= l.planchas.area * (1 + L.PERDIDA) - 0.01,
    `${r.id}: las planchas que pide no alcanzan para el área de las piezas`);
  ok(l.corte.piezas === r.piezas.reduce((a, p) => a + p.cantidad, 0), `${r.id}: no cuenta todas las piezas por cortar`);

  // Cada fresa que nombra la receta sale en la lista, y lo que recorren suma el corte entero.
  const pedidas = new Set(r.piezas.flatMap((p) => p.operaciones.map((o) => o.fresa)));
  ok(l.fresas.length === pedidas.size, `${r.id}: la receta pide ${pedidas.size} fresas y la lista muestra ${l.fresas.length}`);
  for (const x of l.fresas) {
    ok(pedidas.has(x.id), `${r.id}: la lista inventó la fresa ${x.id}`);
    ok(L.texto(x.nombre).length > 0 && L.texto(x.porque).length > 0, `${r.id}: la fresa ${x.id} no dice qué es ni para qué`);
    ok(x.largo > 0, `${r.id}: la fresa ${x.id} no recorre nada`);
  }
  ok(cerca(l.fresas.reduce((a, x) => a + x.largo, 0), l.corte.largo, l.fresas.length + 1),
    `${r.id}: lo que recorren las fresas no suma el corte`);
  ok(l.tiempo.minutos >= 1, `${r.id}: el tiempo no puede ser cero`);
  ok(l.compra.length > 0 && l.compra.every((c) => L.texto(c.que).length > 0), `${r.id}: la lista de compra viene vacía`);

  // El doble de piezas se demora más y lleva al menos la misma plancha: si no, el cálculo no está mirando la receta.
  const doble = copia(r);
  for (const p of doble.piezas) p.cantidad *= 2;
  const l2 = L.de(doble);
  ok(l2.tiempo.minutos > l.tiempo.minutos, `${r.id}: el doble de piezas no se demora más`);
  ok(l2.planchas.cuantas >= l.planchas.cuantas, `${r.id}: el doble de piezas no necesita más plancha`);

  // Una plancha chica tiene que avisar, no callarse.
  const chica = copia(r);
  chica.material.plancha = [100, 100];
  for (const m of Object.values(chica.materiales || {})) m.plancha = [100, 100];
  ok(L.de(chica).problemas.some((p) => /no entra en (la|su) plancha/.test(L.texto(p))),
    `${r.id}: con una plancha de 100 × 100 mm nadie avisó`);
}

// ── Los herrajes salen de la unión, no de la nada ──
const base = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", "caja-sin-tornillos.json"), "utf8"));
const conTornillos = copia(base);
conTornillos.union = "tornillo";
conTornillos.piezas[0].operaciones.push({ tipo: "taladro", fresa: "broca-4", profundidad: 15, puntos: [[20, 20], [40, 20]] });
const lt = L.de(conTornillos);
ok(lt.compra.some((c) => L.texto(c.que).includes("tornillo")), "con unión de tornillos, la lista no pide tornillos");
ok(lt.fresas.some((x) => x.id === "broca-4"), "la broca del taladro no aparece en la lista");
ok(!L.de(base).compra.some((c) => L.texto(c.que).includes("tornillo")), "una caja sin tornillos no debería pedir tornillos");

// ── Nada de esto se cae con basura ──
for (const basura of [null, {}, [], "hola", { material: {} }, { material: { grueso: 10, plancha: [100, 100] }, piezas: [] }]) {
  const l = L.de(basura);
  ok(Array.isArray(l.problemas) && l.problemas.length > 0, `con basura (${JSON.stringify(basura)}) la lista debería quejarse`);
  ok(l.compra.length === 0, `con basura (${JSON.stringify(basura)}) no se compra nada`);
}
ok(L.leerFresa("recta-6").numero === 6 && L.leerFresa("recta-6").familia === "recta", "no lee el id de una fresa");
ok(L.leerFresa("loquesea").familia === null, "un id de fresa raro debería quedar sin familia, no romper");
ok(P.medida(15) === "15" && P.medida(15.25) === "15.3", `una medida se escribe como la dice una persona (${P.medida(15.25)})`);

// Lo que escribe otra persona en el id de una pieza no entra como HTML en el plano.
const malo = copia(base);
malo.piezas[0].id = "<script>x</script>";
ok(!P.svg(malo, malo.piezas[0], { pieza: malo.piezas[0].id }).includes("<script>"), "el plano no escapa el nombre de la pieza");

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de los planos y la lista`);
process.exit(fallas ? 1 : 0);
