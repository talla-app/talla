// Pruebas de lo que la interfaz arma para el PDF del proyecto (ui/motor/hojas.js).
// Uso: node pruebas/hojas.mjs
//
// El PDF del proyecto es lo que se lleva al taller: si una cota no es la de la pantalla, alguien marca mal una pieza. No se
// compara ninguna hoja: se revisan propiedades, en cada pieza de cada receta de ejemplo.
//   1. El plano en números dice lo mismo que el plano de la pestaña «Planos» (ui/motor/plano.js): la misma escala, el mismo
//      ancho y alto, las mismas cotas y las mismas formas de hueco. Su contorno es el de la receta, punto por punto.
//   2. Los adornos y los recorridos de la receta están, y dentro de la pieza.
//   3. Cada paso del armado dibuja las piezas de los pasos anteriores en su lugar, las de ese paso saliendo y marcadas, y
//      ninguna de un paso que viene después. Un paso que no nombra piezas no lleva dibujo.
//   4. El dibujo abierto de la portada va solo si hay piezas que se juntan.
//   5. Lo que se manda cabe en los topes de la acción (app.json).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "adornos", "plano", "dibujo", "hojas"]) require(path.join(RAIZ, "ui/motor", f + ".js"));
const G = globalThis.TallaGeo, P = globalThis.TallaPlano, D = globalThis.TallaDibujo, H = globalThis.TallaHojas;
const Ad = globalThis.TallaAdornos, Cu = globalThis.TallaCuerpos;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: salió ${JSON.stringify(a)} y se esperaba ${JSON.stringify(b)}`);
const cerca = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: salió ${a} y se esperaba ${b}`);
const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((x) => x.endsWith(".json")).sort()
  .map((x) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", x), "utf8")));
const accion = JSON.parse(fs.readFileSync(path.join(RAIZ, "app.json"), "utf8")).acciones.hojasGuardar;
const pares = (l) => { const s = []; for (let i = 0; i < l.length; i += 2) s.push([l[i], l[i + 1]]); return s; };

// Una pieza con un adorno calado y uno grabado, y una cajera con su recorrido: los ejemplos no traen adornos.
function conAdornos(r) {
  const x = JSON.parse(JSON.stringify(r));
  const p = x.piezas.find((q) => q.id === "asiento");
  p.adornos = [{ motivo: "flor", modo: "calado", x: 450, y: 150, tamano: 60, giro: 0, n: 6 },
    { motivo: "estrella", modo: "grabado", x: 250, y: 150, tamano: 40, giro: 15, n: 5, profundidad: 1 }];
  return x;
}
const banco = recetas.find((r) => r.id === "banco-nordico");
const todas = [...recetas, { ...conAdornos(banco), id: "banco-con-adornos" }];

// ── 1 y 2. Cada plano es el de la pantalla ─────────────────────────────────────────────────────────────────────────────
for (const r of todas) {
  for (const p of r.piezas) {
    const que = `${r.id}/${p.id}`;
    const x = H.plano(r, p), m = P.medidas(r, p);
    igual([x.id, x.cantidad], [p.id, p.cantidad], `${que}: la pieza y su cantidad`);
    igual(x.grueso, G.materialDe(r, p).grueso, `${que}: el grueso de su material`);
    igual(x.escala, P.escala(m), `${que}: la escala del plano de la pantalla`);
    igual([x.ancho, x.alto, x.cotasX, x.cotasY], [m.ancho, m.alto, m.cotasX, m.cotasY], `${que}: las cotas del plano de la pantalla`);
    igual(x.formas, m.formas.map((f) => ({ ancho: f.ancho, alto: f.alto, cuantos: f.cuantos })), `${que}: las formas de los huecos`);
    // El contorno es el de la receta, punto por punto (a la centésima).
    const leido = G.leerContorno(p.contorno);
    igual(pares(x.contorno).length, leido.length, `${que}: el contorno tiene todos sus puntos`);
    ok(pares(x.contorno).every((q, i) => Math.abs(q[0] - leido[i][0]) <= 0.005 && Math.abs(q[1] - leido[i][1]) <= 0.005),
      `${que}: el contorno es el de la receta`);
    igual(x.huecos.length, (p.huecos || []).length, `${que}: un dibujo por hueco`);
    // El ancho y el alto se pueden medir en el dibujo mismo.
    const xs = pares(x.contorno).map((q) => q[0]), ys = pares(x.contorno).map((q) => q[1]);
    cerca(Math.max(...xs) - Math.min(...xs), x.ancho, 0.02, `${que}: el ancho se mide en el contorno`);
    cerca(Math.max(...ys) - Math.min(...ys), x.alto, 0.02, `${que}: el alto se mide en el contorno`);
    // Los adornos y los recorridos están, y dentro de la pieza.
    igual(x.calados.length, Ad.calados(p).length, `${que}: un dibujo por calado`);
    igual(x.grabados.length, Ad.grabados(p).length, `${que}: un dibujo por grabado`);
    const k = G.caja(leido), dentro = (l) => pares(l).every((q) => q[0] >= k.x - 0.01 && q[0] <= k.x + k.ancho + 0.01 && q[1] >= k.y - 0.01 && q[1] <= k.y + k.alto + 0.01);
    ok([...x.calados, ...x.grabados, ...x.huecos, ...x.rutas].every(dentro), `${que}: los huecos, los adornos y los recorridos quedan sobre la pieza`);
    const rutas = (p.operaciones || []).filter((o) => Array.isArray(o.ruta) && o.ruta.length > 1).length;
    const centros = (p.operaciones || []).reduce((n, o) => n + (o.puntos || []).length, 0);
    igual([x.rutas.length, x.centros.length / 2], [rutas, centros], `${que}: cada recorrido y cada taladro de la receta`);
  }
}
const asiento = H.plano(todas.at(-1), todas.at(-1).piezas.find((p) => p.id === "asiento"));
igual([asiento.calados.length, asiento.grabados.length], [1, 1], "el asiento con adornos trae su calado y su grabado");

// ── 3. Los pasos del armado ────────────────────────────────────────────────────────────────────────────────────────────
// Se espía TallaDibujo.figura: qué cuerpos dibuja cada paso, cuáles salen y cuáles marca.
const original = D.figura;
for (const r of recetas) {
  const vistos = [];
  D.figura = (cs, o) => { vistos.push({ cs, o }); return original(cs, o); };
  let pasos;
  try { pasos = H.pasos(r); } finally { D.figura = original; }
  igual(pasos.map((p) => p.paso), (r.armado || []).map((a) => a.paso), `${r.id}: un dibujo por paso, en su orden`);
  const antes = new Set();
  let k = 0;
  const explota = new Map(Cu.de(r).map((c) => [`${c.id}#${c.copia}`, c.explota]));
  for (const [i, a] of (r.armado || []).entries()) {
    const suyas = new Set(a.piezas || []), que = `${r.id}, paso ${a.paso}`;
    if (!suyas.size) {
      igual(pasos[i].figura, null, `${que}: sin piezas, sin dibujo`);
      continue;
    }
    const { cs, o } = vistos[k++];
    ok(pasos[i].figura && pasos[i].figura.caras.length > 0, `${que}: tiene dibujo`);
    ok(cs.every((c) => suyas.has(c.id) || antes.has(c.id)), `${que}: no sale ninguna pieza de un paso que viene después`);
    const ids = new Set(cs.map((c) => c.id));
    ok([...suyas, ...antes].every((id) => ids.has(id) || !Cu.de(r).some((c) => c.id === id)), `${que}: están las de este paso y las de antes`);
    ok(cs.every((c) => suyas.has(c.id) ? JSON.stringify(c.explota) === JSON.stringify(explota.get(`${c.id}#${c.copia}`)) : c.explota.every((v) => v === 0)),
      `${que}: las de antes quedan en su lugar y las de este paso salen como al abrir el proyecto`);
    ok(cs.every((c) => o.resalta(c) === suyas.has(c.id)), `${que}: se marcan solo las de este paso`);
    igual([o.abre, o.fino], [H.SALE, H.FINO], `${que}: sale un poco y con el dibujo liviano`);
    const marcadas = pasos[i].figura.caras.filter((c) => c.m === 1).length;
    ok(marcadas > 0 && marcadas < pasos[i].figura.caras.length || antes.size === 0, `${que}: el dibujo trae caras marcadas y sin marcar`);
    ok(antes.size > 0 || pasos[i].figura.caras.every((c) => c.m === 1), `${que}: en el primer paso todo es nuevo`);
    for (const id of suyas) antes.add(id);
  }
  igual(k, vistos.length, `${r.id}: ningún dibujo de más`);
}
// La marca: una cara lleva m:1 solo si su cuerpo se resalta.
{
  const cs = Cu.de(banco);
  const f = D.figura(cs, { resalta: (c) => c.id === "asiento" }), sin = D.figura(cs, {});
  ok(f.caras.some((c) => c.m === 1) && f.caras.some((c) => !c.m), "con «resalta» se marcan unas caras y otras no");
  ok(sin.caras.every((c) => !("m" in c)), "sin «resalta» no se marca nada");
  igual(f.caras.map(({ m, ...c }) => c), sin.caras, "marcar no cambia el dibujo");
  const raro = D.figura(cs, { resalta: () => { throw new Error("x"); } });
  ok(raro.caras.every((c) => !c.m), "un «resalta» que falla no marca nada");
}

// ── 4. El dibujo abierto ───────────────────────────────────────────────────────────────────────────────────────────────
const sirve = Object.fromEntries(recetas.map((r) => [r.id, H.abrirSirve(Cu.de(r))]));
// Todos los ejemplos son piezas que encajan, menos el número de casa: sus dígitos van sueltos en la pared.
igual(sirve, Object.fromEntries(recetas.map((r) => [r.id, r.id !== "numero-casa"])), "abierto se dibuja solo si hay piezas que se juntan");
{
  const cuadro = (x, z) => ({ id: "a" + x, copia: 0, contorno: [["M", 0, 0], ["L", 100, 0], ["L", 100, 100], ["L", 0, 100], ["Z"]], huecos: [],
    grueso: 10, pos: [x, 0, z], rot: [0, 0, 0], explota: [0, 0, 0], cnc: true, clase: "" });
  ok(!H.abrirSirve([cuadro(0, 0), cuadro(100 + H.TOCA + 1, 0)]), "dos piezas separadas no se juntan");
  ok(H.abrirSirve([cuadro(0, 0), cuadro(100, 0)]), "dos piezas que se tocan se juntan");
  ok(H.abrirSirve([cuadro(0, 0), cuadro(50, 5)]), "dos piezas que se pisan se juntan");
  ok(!H.abrirSirve([cuadro(0, 0)]), "una sola pieza no se abre");
  ok(!H.abrirSirve([cuadro(0, 0), { ...cuadro(0, 10), clase: "pared", cnc: false }]), "una pared no cuenta");
}

// ── 5. Cabe en la acción ───────────────────────────────────────────────────────────────────────────────────────────────
for (const r of todas) {
  const datos = JSON.stringify({ planos: r.piezas.map((p) => H.plano(r, p)), pasos: H.pasos(r),
    figuras: [D.figura(Cu.de(r), {}), D.figura(Cu.de(r), { abre: 1 })] });
  ok(datos.length < accion.datos.datos.max / 4, `${r.id}: lo que se manda pesa ${datos.length} letras, lejos del tope`);
  ok(JSON.stringify(r).length < accion.datos.receta.max, `${r.id}: la receta cabe en la acción`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones del PDF del proyecto`);
process.exit(fallas ? 1 : 0);
