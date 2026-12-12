// Pruebas del corte (ui/motor/corte.js y ui/motor/codigo.js) y de su revisor (bin/codigo_revisa.py).
// Uso: node pruebas/corte.mjs
//
// De aquí sale lo que va a la máquina, así que nada se mira «a ojo». Seis partes:
//   1. El corrimiento (C.desplazar): con casos que se sacan a mano, y con cada contorno, hueco y motivo de verdad más
//      polígonos al azar con semilla fija. De cada punto del recorrido se mide su distancia a la pieza: nunca menos que el
//      radio (la fresa se la comería), nunca más que el radio y una centésima (dejaría material), y nada que debiera
//      estar falta. Y el índice que lo acelera (C._geo.indice) responde lo mismo que recorrer todos los tramos.
//   2. El plan de cada receta: cada pieza está una vez, nada se sale del paño, ningún recorrido toca su pieza ni la de al
//      lado, ninguna pasada baja más de la cuenta, un rápido nunca toca el material, cada contorno queda con sus puentes
//      de verdad (se busca el material que no se cortó), y cada rincón de una caja recibe su alivio. Y una receta de
//      curvas densas se planea en segundos, no en minutos.
//   3. Lo que no se puede, bloquea: sin puentes, una pieza que no cabe, una ranura más angosta que la fresa, una operación
//      que el motor no sabe pasar a código, una fresa más corta que el material, la superficie de corte sin medir.
//      Y la franja libre de cada orilla (las prensas): con cada ancho de franja, se mide en los movimientos de verdad
//      que la fresa no entre, y el revisor de Python frena el programa que entra.
//   4. El código G, para cada control (Mach3, GRBL, Mach4, LinuxCNC): lo que se escribe se vuelve a leer igual, cada línea
//      es de las pocas que Talla escribe para ese control, y los movimientos son los mismos en los cuatro.
//   5. El revisor de Python, que no conoce al motor: aprueba los programas de verdad con su control, no aprueba ninguno
//      con otro, y frena cada uno roto a propósito.
//   6. Guardar: la acción entera, con el control anotado en Ajustes.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "alcanza", "corte", "codigo"]) require(path.join(RAIZ, `ui/motor/${m}.js`));
const G = globalThis.TallaGeo, C = globalThis.TallaCorte, K = globalThis.TallaCodigo, F = globalThis.TallaFresas,
  Ad = globalThis.TallaAdornos, A = globalThis.TallaAlcanza;
const { area2, dPol, dentro, largoDe } = C._geo;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; if (fallas < 40) console.log("  ✗ " + m); } };
const cerca = (a, b, tol) => Math.abs(a - b) <= tol;
const copia = (r) => JSON.parse(JSON.stringify(r));
const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")));
const receta = (id) => copia(recetas.find((r) => r.id === id));
// Un panel con componentes comprados (botones, un ventilador y un parlante): la receta dice cuál y dónde, y el recorte lo
// dibuja ui/motor/adornos.js. Va con las recetas de ejemplo, así que pasa por todas las revisiones de aquí: los recorridos,
// los puentes, cada programa de cada control y el revisor de Python.
recetas.push({
  formato: 2, id: "panel-con-componentes", categoria: "control-arcade", nombre: { es: "Panel con componentes" }, descripcion: { es: "Prueba." },
  material: { tipo: "acrilico", grueso: 3, plancha: [600, 900] }, union: "tornillo", parametros: {},
  piezas: [{ id: "panel", cantidad: 1, contorno: [["M", 0, 0], ["L", 420, 0], ["L", 420, 300], ["L", 0, 300], ["Z"]],
    operaciones: [{ tipo: "contorno", fresa: globalThis.TallaFresas.elegir("acrilico", "contorno", { profundidad: 3 }).id, profundidad: 3, pasada: 1.5, lado: "fuera", puentes: 4 }],
    componentes: [...[0, 1, 2].flatMap((i) => [{ componente: "boton-30", x: 150 + i * 36, y: 90 }, { componente: "boton-30", x: 150 + i * 36, y: 126 }]),
      { componente: "boton-24", x: 40, y: 40 }, { componente: "ventilador-80", x: 70, y: 230 }, { componente: "parlante-visaton-frs8", x: 350, y: 230 }] }],
  ensamble: [{ pieza: "panel", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }],
  armado: [{ paso: 1, texto: { es: "Prueba." }, piezas: ["panel"] }],
});
const dice = (plan) => plan.problemas.map((p) => C.texto(p)).join(" | ");
/** Un círculo dibujado con cuatro curvas, como los dibuja una IA. Al leerlo son miles de puntos. */
const circulo = (cx, cy, rr) => {
  const k = rr * 0.5523;
  return [["M", cx + rr, cy], ["C", cx + rr, cy + k, cx + k, cy + rr, cx, cy + rr], ["C", cx - k, cy + rr, cx - rr, cy + k, cx - rr, cy],
    ["C", cx - rr, cy - k, cx - k, cy - rr, cx, cy - rr], ["C", cx + k, cy - rr, cx + rr, cy - k, cx + rr, cy], ["Z"]];
};

// ── 1. El corrimiento ─────────────────────────────────────────────────────────────────────────────────────────────────
const cuadrado = [[0, 0], [100, 0], [100, 100], [0, 100]];
{
  const f = C.desplazar(cuadrado, 3, 1);
  ok(f.lazos.length === 1 && !f.sueltos, "un cuadrado corrido hacia afuera es un solo lazo");
  const a = Math.abs(area2(f.lazos[0])), justo = 100 * 100 + 4 * 100 * 3 + Math.PI * 9;
  ok(a >= justo - 1e-6 && a < justo + 0.2, `su área es la del cuadrado, sus cuatro franjas y un círculo (${a.toFixed(3)} contra ${justo.toFixed(3)})`);
  const d = C.desplazar(cuadrado, 3, -1);
  ok(d.lazos.length === 1 && d.lazos[0].length === 4 && cerca(Math.abs(area2(d.lazos[0])), 94 * 94, 1e-6), "hacia adentro queda un cuadrado de 94, con sus cuatro puntas");
  ok(C.desplazar(cuadrado, 50.001, -1).lazos.length === 0, "una fresa más ancha que el hueco no entra: ningún lazo");
  const justa = C.desplazar([[0, 0], [40, 0], [40, 6], [0, 6]], 3, -1);
  ok(justa.lazos.length === 1 && cerca(largoDe(justa.lazos[0], true), 68, 1e-6), "en una ranura del ancho justo de la fresa el recorrido es la línea del medio, ida y vuelta");
  ok(C.desplazar([[0, 0], [40, 0], [40, 5.9], [0, 5.9]], 3, -1).lazos.length === 0, "y en una ranura una décima más angosta, la fresa no entra");
  ok(C.desplazar(cuadrado.slice().reverse(), 3, 1).lazos.length === 1, "da lo mismo en qué sentido venga dibujado el polígono");
  // Una pesa: dos cuadros unidos por un cuello de 4 mm. Con una fresa de 6, por dentro quedan dos lazos y el cuello no se corta.
  const pesa = [[0, 0], [30, 0], [30, 13], [50, 13], [50, 0], [80, 0], [80, 30], [50, 30], [50, 17], [30, 17], [30, 30], [0, 30]];
  ok(C.desplazar(pesa, 3, -1).lazos.length === 2, "un hueco con un cuello más angosto que la fresa se parte en dos lazos");
  ok(C.desplazar(pesa, 1.5, -1).lazos.length === 1, "y con una fresa que pasa por el cuello, es uno solo");
  // Una U con la boca de 4 mm: por fuera la fresa de 6 no entra a la boca.
  const u = [[0, 0], [30, 0], [30, 40], [17, 40], [17, 10], [13, 10], [13, 40], [0, 40]];
  const fu = C.desplazar(u, 3, 1);
  ok(fu.lazos.length === 1 && !fu.sueltos, "una entrada más angosta que la fresa no parte el contorno de afuera");
}
/** Las tres medidas de un corrimiento contra su polígono: nada muy cerca, nada muy lejos, nada que falte. */
function mideCorrimiento(pol, d, lado, nombre) {
  const r = C.desplazar(pol, d, lado);
  let cercaMin = Infinity, lejosMax = 0, ladoMalo = 0;
  for (const lz of r.lazos) {
    for (let i = 0; i < lz.length; i++) {
      const a = lz[i], b = lz[(i + 1) % lz.length];
      for (const [x, y] of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) {
        const dist = dPol(x, y, pol);
        if (dist < cercaMin) cercaMin = dist;
        if (dist > lejosMax) lejosMax = dist;
        if (dist > 1e-6 && dentro(x, y, pol) !== (lado < 0)) ladoMalo++;
      }
    }
  }
  ok(!r.sueltos, `${nombre}: el recorrido cierra entero (quedaron ${r.sueltos.toFixed(3)} mm sueltos)`);
  if (!r.lazos.length) return r;
  ok(cercaMin >= d - 2e-6, `${nombre}: ningún punto del recorrido queda a menos del radio (${cercaMin.toFixed(6)} contra ${d})`);
  ok(lejosMax <= d + C.CUERDA + 2e-6, `${nombre}: ninguno queda más lejos que el radio y una centésima (${lejosMax.toFixed(6)})`);
  ok(!ladoMalo, `${nombre}: todo el recorrido va del lado que toca`);
  // Lo que debería estar: desde el medio de cada arista, a `d` hacia el lado del corte. Si ese punto vale, el recorrido
  // tiene que pasar por ahí, o a menos de una centésima (lo que se aparta el arco de una esquina vecina).
  const p = area2(pol) < 0 ? pol.slice().reverse() : pol;
  let faltan = 0, vistos = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const s = lado < 0 ? -1 : 1, x = (a[0] + b[0]) / 2 + s * (b[1] - a[1]) / l * d, y = (a[1] + b[1]) / 2 - s * (b[0] - a[0]) / l * d;
    if (dPol(x, y, pol) < d - 1e-7 || dentro(x, y, pol) !== (lado < 0)) continue;
    vistos++;
    if (!r.lazos.some((lz) => dPol(x, y, lz) < C.CUERDA + 1e-4)) faltan++;
  }
  ok(!faltan, `${nombre}: no falta ningún tramo que la fresa sí puede hacer (${faltan} de ${vistos})`);
  return r;
}
for (const r of recetas) {
  for (const p of r.piezas) {
    const pts = G.leerContorno(p.contorno);
    for (const d of [1.5, 3, 3.175]) {
      mideCorrimiento(pts, d, 1, `${r.id}/${p.id} por fuera con radio ${d}`);
      (p.huecos || []).forEach((h, j) => mideCorrimiento(G.leerContorno(h), d, -1, `${r.id}/${p.id} hueco ${j + 1} con radio ${d}`));
    }
  }
}
for (const m of Object.keys(Ad.MOTIVOS)) {
  if (m === "libre") continue;
  const rango = Ad.MOTIVOS[m].n;
  for (const n of rango ? [rango[0], rango[2], rango[1]] : [undefined]) {
    const forma = Ad.forma(m, n);
    for (const t of [20, 60, 140]) {
      const pol = forma.map(([x, y]) => [200 + x * t / 2, 150 + y * t / 2]);
      for (const d of [1.5, 3]) { mideCorrimiento(pol, d, -1, `${m}${n ? " de " + n : ""} de ${t} mm por dentro con radio ${d}`); mideCorrimiento(pol, d, 1, `${m}${n ? " de " + n : ""} de ${t} mm por fuera con radio ${d}`); }
    }
  }
}
{
  // Polígonos al azar, con forma de estrella irregular, con semilla fija: se repiten igual en cada corrida.
  let semilla = 20261207;
  const azar = () => { semilla = (semilla * 1664525 + 1013904223) % 4294967296; return semilla / 4294967296; };
  for (let k = 0; k < 60; k++) {
    const n = 6 + Math.floor(azar() * 30), pol = [];
    for (let i = 0; i < n; i++) { const an = (i + azar() * 0.6) / n * Math.PI * 2, rr = 25 + azar() * 70; pol.push([300 + Math.cos(an) * rr, 300 + Math.sin(an) * rr]); }
    const d = [1.5, 3, 4][k % 3];
    mideCorrimiento(pol, d, 1, `al azar ${k} por fuera`);
    mideCorrimiento(pol, d, -1, `al azar ${k} por dentro`);
  }
}
{
  // El índice de cajas (C._geo.indice) existe para no recorrer miles de tramos en cada pregunta. Tiene que responder lo
  // mismo, número por número, que recorrerlos todos con dPol y dentro: si algo queda más cerca que un límite, cuál es la
  // distancia menor y si el punto cae adentro. Se pregunta en puntos al azar, sobre los vértices, en la mitad de los
  // tramos, a la altura justa de un vértice (el caso difícil del rayo) y con el límite justo en la distancia.
  const { indice, cerca: hayCerca, minimo, adentro } = C._geo;
  let semilla = 20261209;
  const azar = () => { semilla = (semilla * 1664525 + 1013904223) % 4294967296; return semilla / 4294967296; };
  const polis = [["un aro curvo", G.leerContorno(circulo(160, 160, 160))], ["su hueco", G.leerContorno(circulo(160, 160, 120))],
    ["un cuadrado", [[0, 0], [100, 0], [100, 100], [0, 100]]], ["una pesa", [[0, 0], [30, 0], [30, 13], [50, 13], [50, 0], [80, 0], [80, 30], [50, 30], [50, 17], [30, 17], [30, 30], [0, 30]]]];
  for (let k = 0; k < 6; k++) {
    const n = 40 + Math.floor(azar() * 1500), pol = [];
    for (let i = 0; i < n; i++) { const an = (i + azar() * 0.6) / n * Math.PI * 2, rr = 40 + azar() * 120; pol.push([300 + Math.cos(an) * rr, 300 + Math.sin(an) * rr]); }
    polis.push([`una estrella al azar de ${n} puntos`, pol]);
  }
  for (const [nombre, pol] of polis) {
    for (const abierta of [false, true]) {
      const t = indice(pol, abierta), n = pol.length;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pol) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const puntos = [];
      for (let i = 0; i < 300; i++) puntos.push([x0 - 20 + azar() * (x1 - x0 + 40), y0 - 20 + azar() * (y1 - y0 + 40)]);
      for (let i = 0; i < 100; i++) {
        const j = Math.floor(azar() * n), a = pol[j], b = pol[(j + 1) % n];
        puntos.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [x0 - 5 + azar() * (x1 - x0 + 10), a[1]]);
      }
      let malos = 0;
      for (const [x, y] of puntos) {
        const d = dPol(x, y, pol, abierta);
        if (minimo(t, x, y) !== d) malos++;
        if (!abierta && adentro(t, x, y) !== dentro(x, y, pol)) malos++;
        const pista = azar() < 0.5 ? -1 : Math.floor(azar() * n);
        for (const lim of [d, d + 1e-9, Math.max(0, d - 1e-9), 0.5, 3, 30]) if ((hayCerca(t, x, y, lim, pista) >= 0) !== (d < lim)) malos++;
      }
      ok(!malos, `${nombre}${abierta ? ", como línea abierta" : ""}: el índice responde igual que recorrer todos los tramos (${malos} respuestas distintas de ${puntos.length * 8})`);
    }
  }
}

// ── 2. El plan de cada receta ─────────────────────────────────────────────────────────────────────────────────────────
/** La regla de las pasadas, igual que la cuenta el revisor: desde la última pasada pareja no se baja más que una. */
function pasadas(movs) {
  let piso = 0, x = null, y = 0, z = C.Z_SEGURO, peor = 0;
  for (const [mx, my, mz, m] of movs) {
    const mueve = x !== null && (Math.abs(mx - x) > 1e-9 || Math.abs(my - y) > 1e-9);
    if (m === 0) { if (mueve) piso = 0; }
    else { if (piso - mz > peor) peor = piso - mz; if (Math.abs(mz - z) < 5e-4 || !mueve) piso = Math.min(piso, mz); }
    x = mx; y = my; z = mz;
  }
  return peor;
}
/**
 * Los puentes de verdad de un contorno: los lugares del recorrido donde la fresa pasó a la altura del puente y nunca más
 * abajo. Devuelve {largo, tramos} de cada uno, juntando los tramos que se tocan (un puente puede venir partido en dos).
 */
function puentesDeVerdad(movs, desde, hasta, zP) {
  const cortes = [];
  for (let i = Math.max(1, desde); i < hasta; i++) { const a = movs[i - 1], b = movs[i]; if (b[3] !== 0) cortes.push([a, b]); }
  const planos = cortes.filter(([a, b]) => Math.abs(a[2] - zP) < 2e-3 && Math.abs(b[2] - zP) < 2e-3 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4)
    .filter(([a, b]) => {
      // «Pasó más abajo por aquí mismo»: a menos de 0,02 mm del medio del tramo, o de un cuarto de su largo si es más
      // corto (el primer pedacito de un puente en una curva mide centésimas y queda pegado al corte hondo que lo precede).
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, tol = Math.min(0.02, Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
      return !cortes.some(([c, e]) => Math.max(c[2], e[2]) < zP - 2e-3 && dPol(mx, my, [[c[0], c[1]], [e[0], e[1]]], true) < tol);
    });
  const grupos = [];
  for (const [a, b] of planos) {
    const toca = grupos.filter((g) => g.some(([c, e]) => [a, b].some((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < 0.02 || Math.hypot(q[0] - e[0], q[1] - e[1]) < 0.02)));
    const nuevo = [[a, b]];
    for (const g of toca) { nuevo.push(...g); grupos.splice(grupos.indexOf(g), 1); }
    grupos.push(nuevo);
  }
  return grupos.map((g) => ({ largo: g.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0), tramos: g }));
}
/**
 * ¿El puente sujeta? Se mira lo que de verdad se cortó, no lo que el motor dice que eligió: pegada al puente, por el lado
 * de afuera de su lazo, tiene que quedar una franja de C.NERVIO mm que ningún corte más hondo que el puente haya tocado
 * (el de la pieza de al lado, el de un hueco) y que esté dentro del paño. Devuelve cuántos puntos de la franja fallan.
 */
function sinSujetar(puente, lazo, radio, hondos, h) {
  let malos = 0;
  for (const [a, b] of puente.tramos) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.01) continue;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    if (dentro(mx + nx * (radio + 1), my + ny * (radio + 1), lazo)) { nx = -nx; ny = -ny; }     // afuera es donde no está el lazo
    for (const e of [0.5, 1.5, 2.5, 3.5, C.NERVIO]) {
      const x = mx + nx * (radio + e), y = my + ny * (radio + e);
      if (x < -1e-6 || y < -1e-6 || x > h.ancho + 1e-6 || y > h.largo + 1e-6) { malos++; continue; }
      for (const [c, d, r2] of hondos) {
        if (x < Math.min(c[0], d[0]) - r2 || x > Math.max(c[0], d[0]) + r2 || y < Math.min(c[1], d[1]) - r2 || y > Math.max(c[1], d[1]) + r2) continue;
        if (dPol(x, y, [[c[0], c[1]], [d[0], d[1]]], true) < r2 - 0.03) { malos++; break; }
      }
    }
  }
  return malos;
}
/** `todos`: cada contorno lleva todos los puentes que pide su receta (lo normal). Sin eso, basta con dos que sujeten. */
function revisaPlan(r, plan, nombre, todos = true) {
  // Con varios materiales cada paño es de uno solo, y su grueso es el de su paño (h.grueso).
  const gruesoDe = (h) => Number(h.grueso) || r.material.grueso;
  // Cada copia de cada pieza está una vez.
  const puestas = plan.hojas.flatMap((h) => h.puestas.map((q) => `${q.pieza}#${q.copia}`));
  const esperadas = r.piezas.flatMap((p) => Array.from({ length: p.cantidad }, (_, i) => `${p.id}#${i}`));
  ok(puestas.slice().sort().join() === esperadas.sort().join(), `${nombre}: cada pieza está puesta una vez (${puestas.length} de ${esperadas.length})`);
  plan.hojas.forEach((h, hi) => {
    const grueso = gruesoDe(h), fondo = -(grueso + C.SOBRE);
    ok(h.ancho <= A.MESA[0] + 1e-6 && h.largo <= A.MESA[1] + 1e-6, `${nombre}, paño ${hi + 1}: cabe en la máquina como está puesto`);
    for (const q of h.puestas) {
      const pz = r.piezas.find((x) => x.id === q.pieza);
      ok(cerca(Math.abs(area2(q.contorno)), Math.abs(area2(G.leerContorno(pz.contorno))), 1e-6), `${nombre}/${q.pieza}: puesta en el paño mide lo mismo`);
      ok(Math.sign(area2(q.contorno)) === Math.sign(area2(G.leerContorno(pz.contorno))), `${nombre}/${q.pieza}: va girada, nunca en espejo`);
      ok(q.contorno.every(([x, y]) => x >= 6 && y >= 6 && x <= h.ancho - 6 && y <= h.largo - 6), `${nombre}/${q.pieza}: deja lugar para la fresa hasta el borde del paño`);
      const otras = h.puestas.filter((o) => o !== q);
      for (const t of q.trabajos) {
        const radio = t.diametro / 2;
        const rin = C._taller.rincones(q.contorno, false).concat(q.huecos.flatMap((hu) => C._taller.rincones(hu, true)));
        let toca = 0, vecina = 0;
        for (const lz of t.lazos) {
          for (const [x, y] of lz) {
            if (t.tipo === "contorno") {
              const d = dPol(x, y, q.contorno);
              // Un punto más cerca que el radio solo puede ser la punta de un alivio: a un radio justo de su rincón.
              if ((d < radio - 2e-6 || dentro(x, y, q.contorno)) && !rin.some((k) => cerca(Math.hypot(k.v[0] - x, k.v[1] - y), radio, 1e-6))) toca++;
            } else if (t.tipo !== "grabado") {
              if (!dentro(x, y, q.contorno)) toca++;
            }
            for (const o of otras) if (dentro(x, y, o.contorno) || dPol(x, y, o.contorno) < radio + 0.5) vecina++;
          }
        }
        ok(!toca, `${nombre}/${q.pieza}: el recorrido de su ${t.tipo} no se come la pieza (${toca} puntos)`);
        ok(!vecina, `${nombre}/${q.pieza}: su ${t.tipo} no toca la pieza de al lado (${vecina} puntos)`);
      }
      // Cada rincón de un hueco con alivio recibe la fresa hasta el vértice.
      (pz.huecos || []).forEach((_, j) => {
        const hu = q.huecos[j];
        const op = (pz.operaciones || []).find((o) => (o.tipo === "cajera" || o.tipo === "ranura") && o.ruta
          && o.ruta.every(([x, y]) => dentro(q.m[0] * x + q.m[2] * y + q.m[4], q.m[1] * x + q.m[3] * y + q.m[5], hu)));
        if (!op || op.alivio !== "hueso-de-perro") return;
        const lazos = q.trabajos.filter((t) => t.tipo === "vaciado" || t.tipo === "interior").flatMap((t) => t.lazos);
        for (const k of C._taller.rincones(hu, true)) {
          const d = Math.min(...lazos.map((lz) => dPol(k.v[0], k.v[1], lz)));
          ok(d <= op_radio(op) + 1e-6, `${nombre}/${q.pieza}: el rincón del hueco ${j + 1} recibe la fresa (queda a ${d.toFixed(4)} mm)`);
        }
      });
    }
    // Todo corte del paño que baja más que un puente: lo que le puede sacar el material de al lado.
    const zPuente = -(grueso - Math.min(C.PUENTE.alto, grueso * 0.4));
    const hondos = h.programas.flatMap((p2) => {
      const l = [];
      for (let i = 1; i < p2.movs.length; i++) { const a = p2.movs[i - 1], b = p2.movs[i]; if (b[3] !== 0 && Math.min(a[2], b[2]) < zPuente - 0.01) l.push([a, b, p2.datos.diametro / 2]); }
      return l;
    });
    h.programas.forEach((pr) => {
      const radio = pr.datos.diametro / 2;
      let sale = 0, hondo = 0, rapido = 0, x = null, y = 0, z = C.Z_SEGURO;
      for (const [mx, my, mz, m] of pr.movs) {
        if (mx < radio - 1e-6 || my < radio - 1e-6 || mx > h.ancho - radio + 1e-6 || my > h.largo - radio + 1e-6) sale++;
        if (mz < fondo - 1e-6 || (pr.datos.largoUtil && -mz > pr.datos.largoUtil + 1e-6)) hondo++;
        if (m === 0 && x !== null) {
          const mueve = Math.abs(mx - x) > 1e-9 || Math.abs(my - y) > 1e-9;
          if (mueve ? (z < C.Z_SEGURO - 1e-6 || mz < C.Z_SEGURO - 1e-6) : (mz < z && mz < C.Z_CERCA - 1e-6)) rapido++;
        }
        x = mx; y = my; z = mz;
      }
      ok(!sale, `${nombre}, paño ${hi + 1}, ${pr.fresa}: la fresa entera no sale del paño (${sale} movimientos)`);
      ok(!hondo, `${nombre}, paño ${hi + 1}, ${pr.fresa}: no baja más que el material ni más que su filo`);
      ok(!rapido, `${nombre}, paño ${hi + 1}, ${pr.fresa}: ningún rápido toca el material`);
      ok(cerca(z, C.Z_SEGURO, 1e-6), `${nombre}, paño ${hi + 1}, ${pr.fresa}: termina con la fresa arriba`);
      const peor = pasadas(pr.movs);
      ok(peor <= F.MAQUINA.pasadaMax + 1e-3, `${nombre}, paño ${hi + 1}, ${pr.fresa}: ninguna pasada baja más de ${F.MAQUINA.pasadaMax} mm (la peor, ${peor.toFixed(3)})`);
      ok(pr.datos.avance <= F.MAQUINA.avanceMax && pr.datos.baja <= 800 && pr.datos.baja < pr.datos.avance, `${nombre}, ${pr.fresa}: avanza y baja dentro de lo que da la máquina`);
      ok(pr.tiempo > 0 && pr.corte > 0, `${nombre}, ${pr.fresa}: corta algo y demora algo`);
      // Los puentes, buscados en lo que de verdad quedó sin cortar.
      const zP = -(grueso - Math.min(C.PUENTE.alto, grueso * 0.4));
      pr.marcas.forEach((mk, k) => {
        if (mk.tipo !== "contorno" && mk.tipo !== "interior") return;
        const hasta = k + 1 < pr.marcas.length ? pr.marcas[k + 1].i : pr.movs.length;
        const pz = r.piezas.find((x) => x.id === mk.pieza);
        const q = h.puestas.find((x) => x.pieza === mk.pieza && x.copia === mk.copia);
        const hay = puentesDeVerdad(pr.movs, mk.i, hasta, zP);
        // El lazo de este corte: el del trabajo de su tipo que pasa por el primer punto donde la fresa toca el material.
        const p0 = pr.movs.slice(mk.i, hasta).find((m) => m[3] !== 0) || pr.movs[mk.i];
        const suyos = q.trabajos.filter((t) => t.tipo === mk.tipo);
        const tr = suyos.slice().sort((a, b) => dPol(p0[0], p0[1], a.lazos[0]) - dPol(p0[0], p0[1], b.lazos[0]))[0];
        if (mk.tipo === "contorno") {
          const pide = pz.operaciones.find((o) => o.tipo === "contorno").puentes;
          if (todos) ok(hay.length === pide, `${nombre}/${mk.pieza}: su contorno deja ${pide} puentes de verdad (encontré ${hay.length})`);
          ok(hay.length >= 2 && hay.length <= pide, `${nombre}/${mk.pieza}: su contorno deja entre 2 y ${pide} puentes (encontré ${hay.length})`);
        } else {
          ok(hay.length >= 2, `${nombre}/${mk.pieza}: el tapón de su calado queda con 2 puentes o más (encontré ${hay.length})`);
        }
        ok(hay.length === tr.puentes, `${nombre}/${mk.pieza}: el plan dice ${tr.puentes} puentes en su ${mk.tipo} y son los que hay (${hay.length})`);
        // Lo que queda de material es el tramo menos el ancho de la fresa.
        ok(hay.every((p) => p.largo - pr.datos.diametro >= C.PUENTE.largo - 0.01), `${nombre}/${mk.pieza}: cada puente deja ${C.PUENTE.largo} mm de material o más (${hay.map((p) => (p.largo - pr.datos.diametro).toFixed(3)).join(", ")})`);
        // Y sujeta: al otro lado quedó material, no el surco de la vecina ni el borde del paño.
        const flojos = hay.filter((p) => sinSujetar(p, tr.lazos[0], radio, hondos, h)).length;
        ok(!flojos, `${nombre}/${mk.pieza}: cada puente de su ${mk.tipo} tiene ${C.NERVIO} mm de material firme al otro lado (${flojos} no)`);
      });
    });
  });
}
const op_radio = (op) => F.leer(op.fresa).diametro / 2;

// Cada ejemplo, en tres máquinas: la nominal de una 6090, una más grande y una puesta al revés (más ancha que larga).
for (const [mx, my] of [[600, 900], [1300, 2500], [900, 600]]) {
  F.superficie(mx, my);
  for (const r of recetas) {
    const plan = C.plan(r);
    ok(!plan.problemas.length, `${r.id}: se puede cortar en una máquina de ${mx} × ${my} (${dice(plan)})`);
    revisaPlan(r, plan, `${r.id} en ${mx} × ${my}`);
  }
}
F.superficie(600, 900);
{
  // El acomodo no bota material: el banco entero sale de dos paños de 600 × 900, no de tres.
  const plan = C.plan(receta("banco-nordico"));
  ok(plan.hojas.length === 2, `el banco sale de dos paños (salió de ${plan.hojas.length})`);
  // Y una pieza de 900 no cabe en una máquina de 900 justos: la fresa la rodea por fuera.
  const largo = receta("banco-nordico");
  const asiento = largo.piezas.find((p) => p.id === "asiento");
  asiento.contorno = [["M", 0, 0], ["L", 900, 0], ["L", 900, 300], ["L", 0, 300], ["Z"]];
  asiento.huecos = []; asiento.operaciones = asiento.operaciones.filter((o) => o.tipo === "contorno");
  const no = C.plan(largo);
  ok(no.problemas.some((p) => p.clave === "pano" && /asiento/.test(C.texto(p)) && /920/.test(C.texto(p))), `un asiento de 900 no cabe en una máquina de 600 × 900 justos, y se dice cuánto necesita (${dice(no)})`);
}
{
  // Puentes que sujetan. Una receta de cuadros de 80 × 80, para armar los casos a mano.
  const cuadros = (n, plancha, pieza) => {
    const r = receta("caja-sin-tornillos"), oc = r.piezas[0].operaciones.find((o) => o.tipo === "contorno");
    r.material.plancha = plancha;
    r.piezas = [pieza || { id: "cuadro", cantidad: n, contorno: [["M", 0, 0], ["L", 80, 0], ["L", 80, 80], ["L", 0, 80], ["Z"]], huecos: [], operaciones: [{ ...oc, puentes: 4 }] }];
    return r;
  };
  // Nueve en una tabla de 280 × 280: apretadas caben, pero la del medio queda rodeada por los surcos de las otras ocho
  // y ningún puente suyo sujetaría nada. Con material de sobra, el plan las separa y usa más tablas.
  let r = cuadros(9, [280, 280]);
  let plan = C.plan(r);
  ok(!plan.problemas.length && plan.entre > A.SEPARA && plan.hojas.length === 3, `nueve cuadros apretados dejan uno sin sujetar, así que se separan y van en tres tablas (entre ${plan.entre}, ${plan.hojas.length} tablas, ${dice(plan)})`);
  revisaPlan(r, plan, "nueve cuadros, material de sobra");
  ok(plan.entre >= 2 * 6 + C.NERVIO, `separadas quedan a dos fresas y un nervio (${plan.entre} mm)`);
  // Con una sola tabla no hay cómo separarlas: se bloquea, se dice cuál queda suelta y que falta material.
  plan = C.plan(r, { tablas: [{ ancho: 280, largo: 280, cantidad: 1 }] });
  const sueltas = plan.hojas.flatMap((h) => h.puestas).filter((q) => q.trabajos.some((t) => t.sinDonde));
  ok(plan.entre === A.SEPARA && sueltas.length === 1, `con una sola tabla quedan apretadas y una sola pieza sin dónde afirmarse (${sueltas.length})`);
  ok(plan.problemas.some((p) => p.clave === "puentes" && p.gravedad === "bloquea" && /cuadro/.test(C.texto(p))), `y eso bloquea, con su clave (${dice(plan)})`);
  ok(plan.problemas.some((p) => p.clave === "lugar" && /separarlas/.test(C.texto(p))), "y se dice que separadas no caben: falta material");
  ok(plan.hojas.flatMap((h) => h.puestas).filter((q) => !q.trabajos.some((t) => t.sinDonde)).every((q) => q.trabajos.find((t) => t.tipo === "contorno").puentes >= 2), "las otras ocho sí quedan con dos puentes o más");
  // Dos piezas que llenan el ancho de la tabla: apretadas es la única forma, y sirve, porque cada una tiene bordes que dan
  // al marco. Los puentes van solo ahí, nunca en el borde que mira a la vecina.
  r = cuadros(0, [300, 430]);
  r.piezas = [200, 70].map((w, i) => ({ ...cuadros(1, [300, 430]).piezas[0], id: i ? "angosta" : "ancha", cantidad: 1, contorno: [["M", 0, 0], ["L", w, 0], ["L", w, 400], ["L", 0, 400], ["Z"]] }));
  plan = C.plan(r, { tablas: [{ ancho: 300, largo: 430, cantidad: 1 }] });
  ok(!plan.problemas.length && plan.entre === A.SEPARA && plan.hojas.length === 1, `dos piezas que llenan la tabla se cortan apretadas (${dice(plan)})`);
  revisaPlan(r, plan, "dos piezas que llenan la tabla", false);
  // Un marco de 3 mm: el tapón de su hueco no tiene dónde afirmarse (el contorno pasa pegado), así que se vacía entero.
  r = cuadros(1, [600, 900], { id: "marco", cantidad: 1, contorno: [["M", 0, 0], ["L", 106, 0], ["L", 106, 66], ["L", 0, 66], ["Z"]],
    huecos: [[["M", 3, 3], ["L", 103, 3], ["L", 103, 63], ["L", 3, 63], ["Z"]]], operaciones: [{ ...receta("caja-sin-tornillos").piezas[0].operaciones.find((o) => o.tipo === "contorno"), puentes: 4 }] });
  plan = C.plan(r);
  const delMarco = plan.hojas.length ? plan.hojas[0].puestas[0].trabajos : [];
  ok(delMarco.some((t) => t.tipo === "vaciado") && !delMarco.some((t) => t.tipo === "interior"), `un tapón que no tiene dónde afirmarse no se deja suelto: el hueco se vacía entero (${delMarco.map((t) => t.tipo).join(", ")}; ${dice(plan)})`);
  // Y el mismo hueco en una pieza con carne alrededor sí deja su tapón con puentes.
  r.piezas[0].contorno = [["M", 0, 0], ["L", 160, 0], ["L", 160, 120], ["L", 0, 120], ["Z"]];
  r.piezas[0].huecos = [[["M", 30, 30], ["L", 130, 30], ["L", 130, 90], ["L", 30, 90], ["Z"]]];
  plan = C.plan(r);
  ok(!plan.problemas.length && plan.hojas[0].puestas[0].trabajos.some((t) => t.tipo === "interior" && t.puentes >= 2), `con material alrededor, el tapón queda sujeto con puentes (${dice(plan)})`);
  revisaPlan(r, plan, "un hueco grande con material alrededor");
  // Una pieza chica lleva los puentes que le caben, no los que pide.
  r = cuadros(1, [600, 900], { id: "chica", cantidad: 1, contorno: [["M", 0, 0], ["L", 30, 0], ["L", 30, 30], ["L", 0, 30], ["Z"]], huecos: [],
    operaciones: [{ ...receta("caja-sin-tornillos").piezas[0].operaciones.find((o) => o.tipo === "contorno"), puentes: 8 }] });
  plan = C.plan(r);
  const dePeque = plan.hojas[0].puestas[0].trabajos.find((t) => t.tipo === "contorno");
  ok(!plan.problemas.length && dePeque.puentes >= 2 && dePeque.puentes < 8, `una pieza de 30 × 30 que pide 8 puentes lleva los que caben (${dePeque && dePeque.puentes}; ${dice(plan)})`);
  revisaPlan(r, plan, "una pieza chica", false);
}
{
  // Con adornos: un calado grande queda con su tapón sujeto, uno chico se vacía entero, un grabado va con la punta en V
  // y en su propio programa, antes que la fresa que suelta las piezas.
  let r = receta("caja-sin-tornillos");
  r = Ad.poner(r, "base", [{ motivo: "circulo", modo: "calado", x: 112, y: 87, tamano: 70 }, { motivo: "hexagono", modo: "calado", x: 45, y: 87, tamano: 16 },
    { motivo: "estrella", modo: "grabado", x: 172, y: 87, tamano: 30, n: 5 }]);
  ok(!Ad.revisar(r).length, `la caja con tres adornos pasa la revisión de los adornos (${Ad.revisar(r).map((p) => C.texto(p)).join(" | ")})`);
  const plan = C.plan(r);
  ok(!plan.problemas.length, `la caja adornada se puede cortar (${dice(plan)})`);
  revisaPlan(r, plan, "caja adornada");
  const ps = plan.hojas[0].programas;
  ok(ps.length === 2 && ps[0].datos.esV && !ps[1].datos.esV, "dos programas: primero el de la punta en V, después el de la fresa que corta");
  const base = plan.hojas[0].puestas.find((q) => q.pieza === "base");
  ok(base.trabajos.filter((t) => t.tipo === "interior").length === 1 && base.trabajos.find((t) => t.tipo === "interior").puentes >= 2, "el círculo de 70 se corta por su borde y su tapón queda con puentes");
  ok(base.trabajos.some((t) => t.tipo === "grabado" && t.fresa === "v-60"), "el grabado va con la punta en V");
  const zMinV = Math.min(...ps[0].movs.map((m) => m[2]));
  ok(zMinV > -r.material.grueso / 2 && zMinV < 0, `el grabado baja poco (${zMinV} mm)`);
}
{
  // Curvas densas, como las de una lámpara que diseñó una IA: un aro dibujado con cuatro curvas es miles de puntos al
  // leerlo. Antes, este aro demoraba 45 s en planearse y la lámpara entera 21 minutos, con la pantalla congelada. El tope
  // es holgado a propósito (una máquina de GitHub es más lenta), y el plan pasa las mismas revisiones que los ejemplos.
  const r = receta("caja-sin-tornillos"), oc = r.piezas[0].operaciones.find((o) => o.tipo === "contorno");
  const aro = (id, cantidad, rr, hueco) => ({ id, cantidad, contorno: circulo(rr, rr, rr), huecos: [circulo(rr, rr, hueco)], operaciones: [{ ...oc, puentes: 3 }] });
  r.piezas = [aro("aro", 1, 110, 60), aro("disco", 2, 65, 8.5)];
  const puntos = r.piezas.reduce((s, p) => s + [p.contorno, ...p.huecos].reduce((t, c) => t + G.leerContorno(c).length, 0), 0);
  const t0 = performance.now(), plan = C.plan(r), s = (performance.now() - t0) / 1000;
  ok(!plan.problemas.length, `los aros de curvas densas se pueden cortar (${dice(plan)})`);
  ok(s < 5, `una receta de ${puntos} puntos en curvas se planea en menos de 5 s (demoró ${s.toFixed(1)} s)`);
  const delAro = plan.hojas.flatMap((h) => h.puestas).find((q) => q.pieza === "aro");
  ok(delAro && delAro.trabajos.some((t) => t.tipo === "interior" && t.puentes >= 2), "el tapón del aro queda sujeto con sus puentes");
  revisaPlan(r, plan, "aros de curvas densas");
}

// ── 3. Lo que no se puede, bloquea ────────────────────────────────────────────────────────────────────────────────────
const bloquea = (r, patron, nombre) => { const plan = C.plan(r); ok(plan.problemas.some((p) => p.gravedad === "bloquea" && patron.test(C.texto(p))), `${nombre} (dijo: ${dice(plan) || "nada"})`); return plan; };
{
  let r = receta("caja-sin-tornillos");
  r.piezas[0].operaciones.find((o) => o.tipo === "contorno").puentes = 0;
  bloquea(r, /puentes/, "un contorno sin puentes bloquea: la pieza se suelta");
  r = receta("caja-sin-tornillos");
  r.piezas[0].contorno = [["M", 0, 0], ["L", 700, 0], ["L", 700, 950], ["L", 0, 950], ["Z"]];
  r.piezas[0].huecos = []; r.piezas[0].operaciones = r.piezas[0].operaciones.filter((o) => o.tipo === "contorno");
  ok(bloquea(r, /No cabe/, "una pieza más grande que la máquina bloquea").problemas.some((p) => p.clave === "pano"), "y lleva su clave, para que la interfaz sepa de qué se trata");
  r = receta("caja-sin-tornillos");
  r.piezas[0].huecos[0] = [["M", 100, 100], ["L", 140, 100], ["L", 140, 104], ["L", 100, 104], ["Z"]];
  r.piezas[0].operaciones[0].ruta = [[105, 102], [135, 102]];
  bloquea(r, /no entra en el hueco 1/, "un hueco de 4 mm no deja entrar la fresa de 6");
  r = receta("caja-sin-tornillos");
  r.piezas[1].contorno = [["M", 0, 0], ["L", 200, 0], ["L", 200, 100], ["L", 103, 100], ["L", 103, 60], ["L", 100, 60], ["L", 100, 100], ["L", 0, 100], ["Z"]];
  r.piezas[1].operaciones.find((o) => o.tipo === "contorno").alivio = "ninguno";
  bloquea(r, /rincón donde la fresa de 6 mm no entra/, "una ranura de 3 mm en el contorno queda sin cortar, y se dice");
  r = receta("caja-sin-tornillos");
  r.piezas[0].operaciones.push({ tipo: "v-carve", fresa: "v-60", profundidad: 2, pasada: 1 });
  bloquea(r, /todavía no lo pasa a código/, "una operación que el motor no sabe hacer no se salta en silencio");
  r = receta("caja-sin-tornillos");
  r.material.grueso = 30;
  for (const p of r.piezas) for (const o of p.operaciones) o.profundidad = 30;
  bloquea(r, /corta 22 mm de largo/, "un material más grueso que el filo de la fresa bloquea");
  r = receta("caja-sin-tornillos");
  r.piezas[0].operaciones.push({ tipo: "cajera", fresa: r.piezas[0].operaciones[0].fresa, profundidad: 15, pasada: 4, solape: 0.45, alivio: "ninguno", ruta: [[150, 100], [170, 100]] });
  bloquea(r, /no tiene ese hueco dibujado/, "un corte de lado a lado que no está dibujado como hueco bloquea");
  r = receta("caja-sin-tornillos");
  r.piezas[0].operaciones = r.piezas[0].operaciones.filter((o) => o.tipo !== "contorno");
  bloquea(r, /no tiene una operación de contorno/, "una pieza sin contorno no se puede soltar");
  // Un aro: su ojo es un hueco sin operación propia. Un contorno «por dentro» dice con qué se corta, y el de la pieza es
  // el que va por fuera, venga en el orden que venga.
  const aro = (ops) => {
    const a = receta("numero-casa"), p = a.piezas[0], c = p.operaciones.find((o) => o.tipo === "contorno");
    p.cantidad = 1; p.adornos = [];
    p.contorno = [["M", 0, 150], ["A", 150, 150, 0, 0, 1, 300, 150], ["A", 150, 150, 0, 0, 1, 0, 150], ["Z"]];
    p.huecos = [[["M", 38, 150], ["A", 112, 112, 0, 0, 1, 262, 150], ["A", 112, 112, 0, 0, 1, 38, 150], ["Z"]]];
    p.operaciones = ops(c, p);
    a.ensamble = [{ pieza: p.id, copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }];
    return a;
  };
  const fina = F.elegir("pvc", "contorno", { profundidad: 10, radio: 2 }).id;     // la que el motor da para un rincón apretado
  r = aro((c) => [{ ...c, lado: "dentro", fresa: fina }, { ...c, lado: "fuera" }]);
  const conOjo = C.plan(r), delAro = (conOjo.hojas[0] || { puestas: [] }).puestas[0] || { trabajos: [] };
  ok(!conOjo.problemas.length, `un aro con su contorno por dentro y su contorno por fuera pasa a código (${dice(conOjo)})`);
  const ojo = delAro.trabajos.find((t) => t.tipo === "interior" || t.tipo === "vaciado"), borde = delAro.trabajos.find((t) => t.tipo === "contorno");
  ok(ojo && borde && delAro.trabajos.length === 2, `el aro tiene dos trabajos: su ojo y su contorno (${delAro.trabajos.map((t) => t.tipo).join(", ")})`);
  ok(ojo && ojo.tipo === "interior" && ojo.puentes >= 2, `el tapón del ojo queda sujeto con sus puentes (${ojo && ojo.puentes})`);
  ok(ojo && F.leer(ojo.fresa).diametro === F.leer(fina).diametro && borde && F.leer(borde.fresa).diametro === F.leer(r.piezas[0].operaciones[1].fresa).diametro,
    "el ojo se corta con la fresa del contorno por dentro, y la pieza con la del de fuera");
  revisaPlan(r, conOjo, "aro");
  const alReves = C.plan(aro((c) => [{ ...c, lado: "fuera" }, { ...c, lado: "dentro", fresa: fina }]));
  ok(!alReves.problemas.length && alReves.programas.length === conOjo.programas.length, `y da lo mismo en qué orden vengan los dos contornos (${dice(alReves)})`);
  const soloFuera = C.plan(aro((c) => [{ ...c, lado: "fuera" }]));
  ok(!soloFuera.problemas.length && soloFuera.hojas[0].puestas[0].trabajos.some((t) => t.tipo === "interior"), `sin contorno por dentro, el ojo se corta con la fresa del contorno (${dice(soloFuera)})`);
  bloquea(aro((c) => [{ ...c, lado: "dentro" }]), /solo corta contornos por fuera/, "un aro sin contorno por fuera no se puede soltar");
  bloquea(aro((c) => [{ ...c, lado: "dentro", profundidad: 4 }, { ...c, lado: "fuera" }]), /el hueco 1 atraviesa la pieza, pero su operación baja solo 4 mm/, "un contorno por dentro que no atraviesa no corta el ojo");
  bloquea(aro((c) => [{ ...c, lado: "fuera" }, { ...c, lado: "fuera" }]), /todavía no lo pasa a código/, "un segundo contorno por fuera no se salta en silencio");
  bloquea(aro((c) => [{ ...c, lado: "encima" }, { ...c, lado: "fuera" }]), /todavía no lo pasa a código/, "un contorno «encima» tampoco");
  r = aro((c) => [{ ...c, lado: "dentro" }, { ...c, lado: "fuera" }]);
  r.piezas[0].huecos = [];
  bloquea(r, /contorno por dentro, pero la pieza no tiene ningún hueco/, "un contorno por dentro sin nada que cortar se dice");
  F.superficie(NaN, NaN);
  const sin = C.plan(receta("caja-sin-tornillos"));
  ok(sin.problemas.some((p) => p.clave === "superficie" && p.gravedad === "bloquea"), "sin la superficie de corte medida, bloquea y dice qué falta");
  ok(sin.hojas.length === 1 && sin.programas.length === 1, "pero el plan igual se arma, para poder mirar la simulación");
  F.superficie(600, 900);
  // Una ranura que no atraviesa sí se corta: es una línea, a su profundidad.
  r = receta("caja-sin-tornillos");
  r.piezas[0].operaciones.push({ tipo: "ranura", fresa: r.piezas[0].operaciones[0].fresa, profundidad: 5, pasada: 4, alivio: "ninguno", ruta: [[150, 100], [170, 100]] });
  const conRanura = C.plan(r);
  ok(!conRanura.problemas.length && conRanura.hojas[0].puestas.find((q) => q.pieza === "base").trabajos.some((t) => t.tipo === "ranura"), `una ranura que no atraviesa se corta como línea (${dice(conRanura)})`);
}

// ── 3b. La franja libre de cada orilla: donde van las prensas ──
// Lo menos que queda libre entre la fresa y la orilla del paño, medido en los movimientos de verdad (también los de viaje).
const libreDe = (plan) => {
  let min = Infinity;
  for (const h of plan.hojas) for (const pr of h.programas) {
    const radio = (pr.datos.diametro || 0) / 2;
    for (const [x, y] of pr.movs) min = Math.min(min, x - radio, y - radio, h.ancho - x - radio, h.largo - y - radio);
  }
  return min;
};
{
  ok(F.MAQUINA.margen === F.MARGEN && A.borde() === A.SEPARA, `sin anotar nada, la franja es la de siempre y el borde del acomodo no cambia (${A.borde()} mm)`);
  ok(!F.franja(2.5) && !F.franja(-1) && !F.franja(F.MARGEN_MAX + 1) && !F.franja("20") && F.MAQUINA.margen === F.MARGEN, "una franja con decimales, negativa, enorme o que no es un número no se acepta, y queda la de siempre");
  for (const m of [0, 3, 8, 12, 25, 40]) {
    ok(F.franja(m) && F.MAQUINA.margen === m, `una franja de ${m} mm se acepta`);
    ok(A.borde() >= m + F.MAQUINA.diametroMax && A.borde() >= A.SEPARA, `con ${m} mm de franja, las piezas quedan a ${A.borde()} mm del borde: la franja más la fresa más ancha`);
    for (const r of recetas) {
      const plan = C.plan(r), graves = plan.problemas.filter((p) => p.gravedad === "bloquea");
      if (graves.length) {
        // Con la franja más ancha una pieza larga puede no caber: eso se dice como lo que es, y nunca como un recorrido malo.
        ok(graves.every((p) => p.clave === "pano" || p.clave === "lugar"), `${r.id}, franja ${m}: si no pasa es porque una pieza no cabe (${dice(plan)})`);
        ok(graves.some((p) => p.clave !== "pano" || C.texto(p).includes(`franja libre de ${m} mm`)), `${r.id}, franja ${m}: y la frase dice de cuánto es la franja`);
        continue;
      }
      const libre = libreDe(plan);
      ok(libre >= m - 1e-6, `${r.id}, franja ${m}: la fresa nunca entra en la franja (lo menos que deja son ${libre.toFixed(2)} mm)`);
      for (const h of plan.hojas) for (const q of h.puestas) {
        ok(q.contorno.every(([x, y]) => x >= A.borde() - 1e-6 && y >= A.borde() - 1e-6 && x <= h.ancho - A.borde() + 1e-6 && y <= h.largo - A.borde() + 1e-6), `${r.id}/${q.pieza}, franja ${m}: la pieza queda a ${A.borde()} mm del borde o más`);
      }
      revisaPlan(r, plan, `${r.id} con franja de ${m}`);
    }
  }
  // El plan hecho con la franja de siempre no sirve para quien anotó 25 mm: la última mirada lo frena.
  F.franja(NaN);
  const caja = receta("caja-sin-tornillos"), angosto = C.plan(caja);
  ok(!angosto.problemas.length && libreDe(angosto) < 25, `la caja con la franja de siempre deja ${libreDe(angosto).toFixed(2)} mm libres`);
  F.franja(25);
  ok(C.revisar(angosto).some((p) => p.gravedad === "bloquea" && /franja libre de 25 mm/.test(C.texto(p))), "un recorrido que entra en la franja de 25 mm bloquea en la última mirada");
  // Una pieza que cabía deja de caber cuando la franja le quita el lugar: 560 × 880 en una superficie de 600 × 900.
  const ancha = receta("caja-sin-tornillos");
  ancha.material.plancha = [600, 900];
  ancha.piezas = [{ ...ancha.piezas[0], cantidad: 1, contorno: [["M", 0, 0], ["L", 560, 0], ["L", 560, 880], ["L", 0, 880], ["Z"]], huecos: [],
    operaciones: ancha.piezas[0].operaciones.filter((o) => o.tipo === "contorno"), adornos: [] }];
  ancha.ensamble = [{ pieza: ancha.piezas[0].id, copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }];
  delete ancha.armado;
  F.franja(NaN);
  const cabe = C.plan(ancha);
  F.franja(25);
  const noCabe = C.plan(ancha);
  ok(!cabe.problemas.filter((p) => p.gravedad === "bloquea").length, `una pieza de 560 × 880 cabe en 600 × 900 con la franja de siempre (${dice(cabe)})`);
  ok(noCabe.problemas.some((p) => p.clave === "pano" && /franja libre de 25 mm/.test(C.texto(p))), `y con 25 mm de franja no cabe, y lo dice (${dice(noCabe)})`);
  F.franja(NaN);
}

// ── 4. El código G ────────────────────────────────────────────────────────────────────────────────────────────────────
// Lo que lee cada control, escrito aquí por tercera vez y a propósito: no es la lista del motor ni la del revisor. Cada
// línea salió de la documentación de ese control (AGENTS.md, «Los controles»).
const PREPARA = "G21 G90 G17 G40 G49 G80 G94";
const DIALECTOS = {
  mach3: { marca: "MACH3", ext: "nc", inicio: [PREPARA], espera: `G4 P${C.ESPERA}`, fin: "M30" },
  grbl: { marca: "GRBL", ext: "nc", inicio: [PREPARA], espera: `G4 P${C.ESPERA}`, fin: "M2" },
  mach4: { marca: "MACH4", ext: "tap", inicio: [PREPARA], espera: `G4 P${C.ESPERA}.0`, fin: "M30" },
  linuxcnc: { marca: "LINUXCNC", ext: "ngc", inicio: [PREPARA, "G64 P0.05"], espera: `G4 P${C.ESPERA}`, fin: "M2" },
};
const CONTROLES = Object.keys(DIALECTOS);
const lineaDe = (d) => new RegExp("^(\\([A-Za-z0-9 .,:=_+\\-]{0,120}\\)|" + [...d.inicio, d.espera, d.fin].map((l) => l.replace(/\./g, "\\.")).join("|")
  + "|M3 S\\d+|M5|G[01]( X-?\\d+\\.\\d{3})?( Y-?\\d+\\.\\d{3})?( Z-?\\d+\\.\\d{3})?( F\\d+)?)$");
// Un comentario que LinuxCNC toma como una orden: se mira sin espacios y sin mayúsculas, como lo lee su intérprete.
const ORDEN_EN_COMENTARIO = /^\((MSG,|DEBUG,|PRINT,|LOG,|LOGOPEN,|LOGAPPEND,|ABORT,|WORKPIECE,|AXIS,|LOGCLOSE|PROBEOPEN|PROBECLOSE)/;
const esOrden = (l) => ORDEN_EN_COMENTARIO.test(l.replace(/\s+/g, "").toUpperCase());
// Lo que Grbl cuenta de una línea: sin espacios y sin comentarios. Caben 79 letras (LINE_BUFFER_SIZE 80 en protocol.h).
const loQueCuentaGrbl = (l) => l.replace(/\([^()]*\)/g, "").replace(/\s+/g, "").length;
// Lo que es igual en todos los controles: todo menos el renglón que dice el control, la preparación, la espera y el fin.
const cuerpoDe = (texto, d) => texto.split("\r\n").filter((l, i) => i !== 1 && !d.inicio.includes(l) && l !== d.espera && l !== d.fin).join("\n");
{
  ok(Object.keys(K.CONTROLES).join() === CONTROLES.join() && K.CONTROL === "mach3", `Talla escribe para ${CONTROLES.join(", ")}, y sin elegir nada escribe para Mach3`);
  ok(Number.isInteger(C.ESPERA) && C.ESPERA >= 1 && C.ESPERA <= 30, `la espera del husillo es un número entero de segundos (${C.ESPERA})`);
  ok(["otro", "", undefined, null, 7, "MACH3", "__proto__", "constructor", "toString"].every((x) => K.control(x) === "mach3"), "un control que Talla no conoce no se acepta: queda el de fábrica");
  ok(CONTROLES.every((c) => K.control(c) === c), "y cada control conocido queda como se eligió");
  ok(CONTROLES.filter((c) => K.CONTROLES[c].nuevo).join() === "grbl,mach4,linuxcnc", "los controles nuevos van marcados como sin probar en máquina");
  const palabras = ["MSG, hola", "msg,hola", "( m s g , x)".slice(1, -1), "DEBUG,#1", "PRINT,x", "LOG,x", "LOGOPEN,a.txt", "LOGAPPEND,a.txt", "LOGCLOSE", "logclose 2: contorno",
    "PROBEOPEN a.txt", "probeopen: contorno", "PROBECLOSE", "ABORT,x", "WORKPIECE,x", "AXIS,stop"];
  ok(palabras.every((p) => K.activo(p) && esOrden(`(${p})`)), `el motor reconoce cada comentario que un control toma como orden (${palabras.filter((p) => !K.activo(p)).join(" | ")})`);
  ok(["base: contorno", "msg 2: contorno", "log: hueco 1", "axis: contorno", "PIEZA probeopen: contorno", "CERO: X0 Y0"].every((p) => !K.activo(p) && !esOrden(`(${p})`)), "y no confunde con uno el nombre de una pieza ni la cabecera");
}
const todos = [];          // {r, control, nombre, texto}: para el revisor de Python
for (const r of recetas) {
  const plan = C.plan(r);
  plan.programas.forEach((pr, k) => {
    const deFabrica = K.escribir(plan, k, r.id);
    ok(deFabrica === K.escribir(plan, k, r.id, "mach3") && deFabrica === K.escribir(plan, k, r.id, "otro") && K.nombre(r.id, pr) === K.nombre(r.id, pr, "mach3"), `${K.nombre(r.id, pr)}: sin control, o con uno que no existe, el programa es el de Mach3`);
    for (const control of CONTROLES) {
    const d = DIALECTOS[control], LINEA = lineaDe(d);
    const texto = K.escribir(plan, k, r.id, control), nombre = K.nombre(r.id, pr, control);
    // El grueso que va al revisor es el del material de ese programa, como lo hace bin/codigo.py.
    todos.push({ r, control, nombre, texto, superficie: F.MAQUINA.area.slice(), grueso: pr.grueso || r.material.grueso });
    const ls = texto.split("\r\n");
    ok(ls[ls.length - 1] === "" && ls[ls.length - 2] === d.fin && ls[ls.length - 3] === "M5", `${nombre}: termina parando el husillo y con el fin de ${control} (${d.fin})`);
    ok(ls.slice(0, -1).every((l) => LINEA.test(l)), `${nombre}: cada línea es de las que Talla escribe para ${control} (${ls.find((l) => l && !LINEA.test(l)) || ""})`);
    ok(ls[1] === `(CONTROL ${d.marca})`, `${nombre}: el segundo renglón dice para qué control es (${ls[1]})`);
    const ordenes = ls.filter((l) => l && !l.startsWith("("));
    const parte = [...d.inicio, `G0 Z${C.Z_SEGURO.toFixed(3)}`, `M3 S${Math.round(pr.datos.rpm)}`, d.espera];
    ok(parte.every((l, i) => ordenes[i] === l), `${nombre}: parte con su preparación, sube, prende el husillo y espera, en ese orden (${ordenes.slice(0, parte.length).join(" | ")})`);
    ok(ordenes.filter((l) => l === d.espera).length === 1 && ordenes.filter((l) => /^M/.test(l)).join() === `M3 S${Math.round(pr.datos.rpm)},M5,${d.fin}`, `${nombre}: el husillo se prende una vez y se apaga una vez, y no hay otra orden M`);
    ok(new RegExp(`^[a-z0-9-]+\\.${d.ext}$`).test(nombre), `${nombre}: el nombre del archivo es simple y termina como los de ${control}`);
    ok(!/[^\x20-\x7e\r\n]/.test(texto), `${nombre}: sin tildes ni símbolos que una máquina lea mal`);
    // El largo de una línea: Grbl guarda 79 letras de lo que cuenta y recibe de a 127; LinuxCNC lee hasta 256.
    const larga = ls.reduce((m, l) => Math.max(m, l.length), 0), cuenta = ls.reduce((m, l) => Math.max(m, loQueCuentaGrbl(l)), 0);
    ok(larga + 2 <= 127 && cuenta <= 79, `${nombre}: ninguna línea es más larga de lo que recibe un control (${larga} letras, ${cuenta} sin comentarios ni espacios)`);
    ok(!ls.some(esOrden), `${nombre}: ningún comentario es de los que un control toma como una orden (${ls.find(esOrden) || ""})`);
    ok(cuerpoDe(texto, d) === cuerpoDe(deFabrica, DIALECTOS.mach3), `${nombre}: los movimientos y los rótulos son los mismos que para Mach3`);
    const leido = K.leer(texto);
    let distintos = leido.movs.length === pr.movs.length ? 0 : 1;
    for (let i = 0; !distintos && i < pr.movs.length; i++) {
      const a = pr.movs[i], b = leido.movs[i];
      if (Math.abs(a[0] - b[0]) > 6e-4 || Math.abs(a[1] - b[1]) > 6e-4 || Math.abs(a[2] - b[2]) > 6e-4 || (a[3] === 0) !== (b[3] === 0)) distintos++;
    }
    ok(!distintos, `${nombre}: lo que se lee del archivo es lo mismo que se quiso escribir (${leido.movs.length} de ${pr.movs.length})`);
    ok(leido.marcas.length === pr.marcas.length && leido.rpm === pr.datos.rpm, `${nombre}: trae el nombre de cada trabajo y las vueltas del husillo`);
    const reloj = K.reloj(leido.movs);
    ok(cerca(reloj[reloj.length - 1] / 60 + C.ESPERA / 60, pr.tiempo, pr.tiempo * 0.02 + 0.05), `${nombre}: el reloj de la simulación da el mismo tiempo que el plan`);
    // Dónde está la fresa en cada instante (K.en): es lo que dibuja la simulación.
    const fin = reloj[reloj.length - 1], n = leido.movs.length;
    const e0 = K.en(leido.movs, reloj, 0), e1 = K.en(leido.movs, reloj, fin + 5);
    ok(e0.i === 0 && e0.z === leido.movs[0][2] && !e0.corta && e1.i === n - 1 && cerca(e1.z, C.Z_SEGURO, 1e-6) && !e1.corta, `${nombre}: la simulación parte y termina con la fresa arriba`);
    let saltos = 0, atras = 0, antes = e0;
    for (let k = 1; k <= 400; k++) {
      const e = K.en(leido.movs, reloj, fin * k / 400);
      if (e.i < antes.i) atras++;
      const a = leido.movs[e.i], b = leido.movs[Math.min(n - 1, e.i + 1)];
      // Siempre entre el movimiento que terminó y el que sigue: nunca un punto inventado.
      if (e.x < Math.min(a[0], b[0]) - 1e-6 || e.x > Math.max(a[0], b[0]) + 1e-6 || e.y < Math.min(a[1], b[1]) - 1e-6 || e.y > Math.max(a[1], b[1]) + 1e-6
        || e.z < Math.min(a[2], b[2]) - 1e-6 || e.z > Math.max(a[2], b[2]) + 1e-6) saltos++;
      if (e.corta !== (b[3] !== 0) && e.i < n - 1) saltos++;
      antes = e;
    }
    ok(!saltos && !atras, `${nombre}: en cada instante la fresa está en su recorrido y el tiempo no vuelve atrás (${saltos} fuera, ${atras} atrás)`);
    ok(leido.marcas.every((mk, i) => mk.i === pr.marcas[i].i), `${nombre}: cada trabajo empieza en el mismo movimiento que en el plan`);
    }
  });
}
// Una pieza que se llama como una orden de LinuxCNC: su rótulo no puede salir como «(probeopen: contorno)».
const conNombreRaro = [];
for (const raro of ["probeopen", "probeclose", "logclose"]) {
  const r = receta("caja-sin-tornillos"), era = r.piezas[0].id;
  r.id = "caja-" + raro;
  r.piezas[0].id = raro;
  for (const q of r.ensamble) if (q.pieza === era) q.pieza = raro;
  for (const p of r.armado || []) if (Array.isArray(p.piezas)) p.piezas = p.piezas.map((x) => (x === era ? raro : x));
  const plan = C.plan(r);
  ok(!plan.problemas.filter((p) => p.gravedad === "bloquea").length && plan.programas.length, `una pieza que se llama «${raro}» tiene su plan (${dice(plan)})`);
  plan.programas.forEach((pr, k) => {
    for (const control of CONTROLES) {
      const texto = K.escribir(plan, k, r.id, control), ls = texto.split("\r\n");
      ok(ls.some((l) => l.toLowerCase().startsWith(`(pieza ${raro}`)) && !ls.some(esOrden), `${raro} para ${control}: el rótulo de la pieza sale con otra palabra delante y no es una orden (${ls.find(esOrden) || ""})`);
      ok(K.leer(texto).marcas.length === pr.marcas.length, `${raro} para ${control}: y sigue trayendo el nombre de cada trabajo`);
      conNombreRaro.push({ r, control, nombre: K.nombre(r.id, pr, control), texto, superficie: F.MAQUINA.area.slice() });
    }
  });
}
F.superficie(600, 900);

// ── 5. El revisor de Python ───────────────────────────────────────────────────────────────────────────────────────────
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-corte-"));
  const entrada = path.join(tmp, "entrada.json"), salida = path.join(tmp, "salida.json");
  const guion = path.join(tmp, "revisa.py");
  fs.writeFileSync(guion, [
    "import json, sys", `sys.path.insert(0, ${JSON.stringify(path.join(RAIZ, "bin"))})`, "import codigo_revisa",
    "casos = json.load(open(sys.argv[1], encoding='utf-8'))",
    "res = []",
    "for c in casos:",
    "    d, e = codigo_revisa.revisar(c['texto'], c['grueso'], tuple(c['superficie']), **{k: c[k] for k in ('margen', 'control') if k in c})",
    "    res.append([p['frase'].format(**p['valores']) for p in e])",
    "json.dump(res, open(sys.argv[2], 'w', encoding='utf-8'))", ""].join("\n"));
  const revisa = (casos) => { fs.writeFileSync(entrada, JSON.stringify(casos)); execFileSync("python3", ["-I", guion, entrada, salida]); return JSON.parse(fs.readFileSync(salida, "utf8")); };
  const caso = (t, control) => ({ texto: t.texto, grueso: t.grueso || t.r.material.grueso, superficie: t.superficie, control });
  const buenos = revisa(todos.map((t) => caso(t, t.control)));
  buenos.forEach((e, i) => ok(!e.length, `el revisor aprueba ${todos[i].nombre}, para ${todos[i].control} (${e[0] || ""})`));
  const raros = revisa(conNombreRaro.map((t) => caso(t, t.control)));
  raros.forEach((e, i) => ok(!e.length, `y aprueba ${conNombreRaro[i].nombre}, para ${conNombreRaro[i].control} (${e[0] || ""})`));
  // Sin decirle el control, el revisor revisa para el de fábrica: aprueba los de Mach3 y ningún otro.
  const sinDecir = revisa(todos.map((t) => ({ texto: t.texto, grueso: t.grueso || t.r.material.grueso, superficie: t.superficie })));
  ok(sinDecir.every((e, i) => (todos[i].control === "mach3") === !e.length), "sin decirle para qué control, el revisor aprueba solo los programas de Mach3");
  // Un archivo sirve para un solo control. Cada programa de verdad, revisado para cada uno de los otros tres, no pasa.
  const cruces = [];
  for (const t of todos) for (const control of CONTROLES) if (control !== t.control) cruces.push({ t, control });
  const cruzados = revisa(cruces.map(({ t, control }) => caso(t, control)));
  ok(cruzados.every((e) => e.length), `ningún programa pasa la revisión de otro control (${cruces.length} cruces)`);
  ok(cruzados.every((e, i) => e[0] === `el programa es para ${DIALECTOS[cruces[i].t.control].marca} y la máquina anotada en Ajustes usa ${DIALECTOS[cruces[i].control].marca}`), "y lo primero que dice es para qué control es el archivo y cuál usa la máquina");
  // Y no basta con cambiarle el rótulo: con el renglón del control cambiado, lo frena la orden que ese control no lee.
  const disfrazados = revisa(cruces.map(({ t, control }) => ({ ...caso(t, control), texto: t.texto.replace(`(CONTROL ${DIALECTOS[t.control].marca})`, `(CONTROL ${DIALECTOS[control].marca})`) })));
  const QUE_FRENA = /no es una orden que Talla escriba|antes de terminar su preparación|la espera no está escrita como la lee|no termina con su fin/;
  ok(disfrazados.every((e) => e.length && e.every((x) => QUE_FRENA.test(x))), `un programa de un control con el rótulo de otro tampoco pasa (${(disfrazados.find((e) => !e.length || !e.every((x) => QUE_FRENA.test(x))) || [""])[0] || "pasó uno"})`);
  for (const a of CONTROLES) for (const b of CONTROLES) if (a !== b) {
    const i = cruces.findIndex((c) => c.t.control === a && c.control === b);
    ok(disfrazados[i].length > 0, `de ${a} a ${b}: dijo «${disfrazados[i][0] || "nada"}»`);
  }
  // Cada rotura es una sola línea cambiada en un programa de verdad. El revisor tiene que frenar cada una.
  const base = todos.find((t) => t.r.id === "caja-sin-tornillos" && t.control === "mach3");
  const ls = base.texto.split("\r\n");
  const iFresa = ls.findIndex((l) => l.startsWith("(FRESA ")), iEspera = ls.indexOf(DIALECTOS.mach3.espera);
  const iCorte = ls.findIndex((l) => /^G1 X.* F2500$/.test(l)), iHondo = ls.findIndex((l) => /Z-15\.300/.test(l)), iViaje = ls.findIndex((l) => /^G0 X/.test(l));
  const cambia = (i, f) => { const c = ls.slice(); const v = f(c[i]); if (Array.isArray(v)) c.splice(i, 1, ...v); else c[i] = v; return c.join("\r\n"); };
  const rotos = [
    ["baja más que el material", cambia(iHondo, (l) => l.replace("Z-15.300", "Z-16.000")), /baja a/],
    ["sale del paño", cambia(iViaje, (l) => l.replace(/X-?\d+\.\d+/, "X598.000")), /se sale del paño/],
    ["un rápido dentro del material", cambia(iCorte, (l) => l.replace("G1", "G0").replace(/ F\d+/, "")), /rápido/],
    ["una orden que Talla no escribe", cambia(iViaje, (l) => ["G28 X0.000 Y0.000", l]), /no es una orden/],
    ["un cambio de herramienta", cambia(iViaje, (l) => ["T2 M6", l]), /no es una orden/],
    ["un arco", cambia(iCorte, (l) => [l, "G2 X10.000 Y10.000 I5.000 J0.000"]), /no es una orden/],
    ["más rápido que la máquina", cambia(iCorte, (l) => l.replace("F2500", "F4000")), /tope de la máquina/],
    ["baja de una vez", cambia(ls.findIndex((l) => /^G1 X.* Z-3\./.test(l)), (l) => l.replace(/Z-3\.\d+/, "Z-11.000")), /de una vez/],
    ["sin parar el husillo", cambia(ls.lastIndexOf("M5"), () => []), /husillo girando/],
    ["sin fin de programa", cambia(ls.lastIndexOf("M30"), () => []), /no termina con su fin/],
    ["algo después del fin", base.texto + "G0 X10.000 Y10.000\r\n", /después del fin/],
    ["sin prender el husillo", cambia(ls.findIndex((l) => /^M3 /.test(l)), () => []), /husillo parado/],
    ["husillo a vueltas que no da", cambia(ls.findIndex((l) => /^M3 /.test(l)), () => "M3 S60000"), /vueltas/],
    ["en pulgadas", cambia(ls.indexOf(PREPARA), () => "G20 G90 G17 G40 G49 G80 G94"), /antes de terminar su preparación/],
    ["sin su preparación", cambia(ls.indexOf(PREPARA), () => []), /antes de terminar su preparación/],
    ["se prepara dos veces", cambia(iViaje, (l) => [PREPARA, l]), /se prepara dos veces/],
    ["posiciones relativas", cambia(iCorte, (l) => ["G91", l]), /no es una orden/],
    ["un comentario con algo raro", cambia(iViaje, (l) => ["(MSG, %s)", l]), /no es texto simple/],
    ["un comentario que saca un mensaje", cambia(iViaje, (l) => ["(MSG, hola)", l]), /toma como una orden/],
    ["un comentario que abre un archivo", cambia(iViaje, (l) => ["(LOGOPEN,datos.txt)", l]), /toma como una orden/],
    ["un comentario que abre un archivo, con espacios", cambia(iViaje, (l) => ["( probe open datos.txt)", l]), /toma como una orden/],
    ["un comentario que para el programa", cambia(iViaje, (l) => ["(abort, fin)", l]), /toma como una orden/],
    ["un comentario dentro de otro", cambia(iViaje, (l) => ["(base (MSG, hola))", l]), /no es texto simple/],
    ["un comentario de punto y coma", cambia(iViaje, (l) => ["; base", l]), /no es una orden/],
    ["una orden con un comentario al lado", cambia(iViaje, (l) => l + " (base)"), /no es una orden/],
    ["una tilde", cambia(iViaje, (l) => ["(caja: corazón)", l]), /letras/],
    ["otra cabecera", cambia(0, () => "(OTRO PROGRAMA)"), /cabecera/],
    ["de una versión anterior, sin el renglón del control", cambia(1, () => []), /cabecera/],
    ["para un control que Talla no conoce", cambia(1, () => "(CONTROL FANUC)"), /control que Talla no conoce/],
    ["dice el control con minúsculas", cambia(1, () => "(CONTROL mach3)"), /cabecera/],
    ["una fresa que no entra en la tuerca", cambia(iFresa, (l) => l.replace("D6.000", "D12.000")), /tuerca/],
    ["un filo más largo que el de verdad", cambia(iFresa, (l) => l.replace("L22.000", "L40.000")), /corta/],
    ["espera con decimales, como Mach4", cambia(iEspera, () => `G4 P${C.ESPERA}.0`), /la espera no está escrita como la lee MACH3/],
    ["espera diez minutos", cambia(iEspera, () => "G4 P600"), /la espera no está escrita/],
    ["espera más de medio minuto", cambia(iEspera, () => "G4 P45"), /espera fuera de lo normal/],
    ["no espera a que el husillo tome sus vueltas", cambia(iEspera, () => "G4 P0"), /espera fuera de lo normal/],
    ["espera con otra letra", cambia(iEspera, () => `G4 X${C.ESPERA}`), /no es una orden/],
    ["termina con el fin de otro control", cambia(ls.lastIndexOf("M30"), () => "M2"), /no es una orden/],
    ["termina con el fin escrito de otra manera", cambia(ls.lastIndexOf("M30"), () => "M030"), /no es una orden/],
    ["pide la tolerancia de LinuxCNC", cambia(iViaje, (l) => ["G64 P0.05", l]), /no es una orden/],
    ["elige otro cero", cambia(iViaje, (l) => ["G55", l]), /no es una orden/],
    ["mueve el cero", cambia(iViaje, (l) => ["G92 X0.000 Y0.000", l]), /no es una orden/],
    ["prende el refrigerante", cambia(iViaje, (l) => ["M8", l]), /no es una orden/],
    ["se detiene a esperar a alguien", cambia(iViaje, (l) => ["M0", l]), /no es una orden/],
    ["gira el husillo al revés", cambia(ls.findIndex((l) => /^M3 /.test(l)), (l) => l.replace("M3", "M4")), /no es una orden/],
    ["trae una orden de Grbl", cambia(iViaje, (l) => ["$H", l]), /no es una orden/],
    ["sin subir primero", cambia(ls.indexOf(`G0 Z${C.Z_SEGURO.toFixed(3)}`), () => []), /antes de subir|sin tener la fresa arriba/],
    ["baja a toda velocidad", cambia(ls.findIndex((l) => /^G1 Z0\.000 F\d+$/.test(l)), (l) => l.replace(/F\d+/, "F2400")), /bajando/],
  ];
  ok(iFresa === 2 && iEspera > 0 && ls.lastIndexOf("M30") === ls.length - 2, "el programa de base trae su fresa, su espera y su fin donde se esperan");
  const veredictos = revisa(rotos.map(([, texto]) => ({ texto, grueso: 15, superficie: [600, 900], control: "mach3" })));
  rotos.forEach(([nombre, , patron], i) => ok(veredictos[i].length && veredictos[i].some((x) => patron.test(x)), `el revisor frena un programa que ${nombre} (dijo: ${veredictos[i][0] || "nada"})`));
  const otros = revisa([{ texto: base.texto, grueso: 12, superficie: [600, 900] }, { texto: base.texto, grueso: 15, superficie: [500, 900] }, { texto: "", grueso: 15, superficie: [600, 900] }]);
  ok(/receta dice/.test(otros[0][0] || ""), "el revisor frena un programa hecho para otro grueso");
  ok(/alcanza/.test(otros[1][0] || ""), "y uno hecho para un paño más grande que la máquina");
  ok(/vacío/.test(otros[2][0] || ""), "y uno vacío");
  // Lo propio de cada control, roto en un programa de verdad de ese control.
  const de = (control) => todos.find((t) => t.r.id === "caja-sin-tornillos" && t.control === control).texto;
  const propios = [
    ["grbl", "termina con el fin de Mach3", de("grbl").replace(/\r\nM2\r\n$/, "\r\nM30\r\n"), /no es una orden/],
    ["grbl", "pide la tolerancia de LinuxCNC", de("grbl").replace(PREPARA, PREPARA + "\r\nG64 P0.05"), /no es una orden/],
    ["grbl", "espera con decimales", de("grbl").replace(DIALECTOS.grbl.espera + "\r\n", DIALECTOS.mach4.espera + "\r\n"), /como la lee GRBL/],
    ["mach4", "espera sin el punto decimal con que la escribe su manual", de("mach4").replace(DIALECTOS.mach4.espera, DIALECTOS.mach3.espera), /como la lee MACH4/],
    ["mach4", "espera con dos decimales", de("mach4").replace(DIALECTOS.mach4.espera, DIALECTOS.mach4.espera + "0"), /como la lee MACH4/],
    ["mach4", "termina con el fin de LinuxCNC", de("mach4").replace(/\r\nM30\r\n$/, "\r\nM2\r\n"), /no es una orden/],
    ["linuxcnc", "no dice su tolerancia", de("linuxcnc").replace("G64 P0.05\r\n", ""), /antes de terminar su preparación/],
    ["linuxcnc", "pide otra tolerancia", de("linuxcnc").replace("G64 P0.05", "G64 P0.5"), /antes de terminar su preparación/],
    ["linuxcnc", "pide la mejor velocidad sin tope de error", de("linuxcnc").replace("G64 P0.05", "G64"), /no es una orden|antes de terminar su preparación/],
    ["linuxcnc", "dice su tolerancia antes que los milímetros", de("linuxcnc").replace(PREPARA + "\r\nG64 P0.05", "G64 P0.05\r\n" + PREPARA), /antes de terminar su preparación/],
    ["linuxcnc", "termina con el fin de Mach3", de("linuxcnc").replace(/\r\nM2\r\n$/, "\r\nM30\r\n"), /no es una orden/],
    ["linuxcnc", "abre un archivo desde un comentario", de("linuxcnc").replace("(base: hueco 1)", "(LOGOPEN,base.txt)"), /toma como una orden/],
  ];
  ok(propios.every(([control, , texto]) => texto !== de(control)), "cada rotura de un control cambió de verdad el programa");
  const dePropios = revisa(propios.map(([control, , texto]) => ({ texto, grueso: 15, superficie: [600, 900], control })));
  propios.forEach(([control, nombre, , patron], i) => ok(dePropios[i].length && dePropios[i].some((x) => patron.test(x)), `el revisor frena un programa de ${control} que ${nombre} (dijo: ${dePropios[i][0] || "nada"})`));
  const sinControl = revisa([{ texto: base.texto, grueso: 15, superficie: [600, 900], control: "fanuc" }, { texto: base.texto, grueso: 15, superficie: [600, 900], control: 3 },
    { texto: base.texto, grueso: 15, superficie: [600, 900], control: "__class__" }]);
  ok(sinControl.every((e) => /no sé para qué control/.test(e[0] || "")), "y si no sabe para qué control revisar, no da nada por bueno");
  // La franja libre: el revisor no le cree al motor. Con 25 mm anotados, el programa hecho con la franja de siempre no sale.
  F.franja(25);
  const caja25 = receta("caja-sin-tornillos"), plan25 = C.plan(caja25);
  const texto25 = K.escribir(plan25, 0, caja25.id);
  F.franja(NaN);
  const franjas = revisa([{ texto: base.texto, grueso: 15, superficie: [600, 900], margen: 25 }, { texto: texto25, grueso: 15, superficie: [600, 900], margen: 25 },
    { texto: base.texto, grueso: 15, superficie: [600, 900], margen: 0 }, { texto: base.texto, grueso: 15, superficie: [600, 900], margen: -1 },
    { texto: base.texto, grueso: 15, superficie: [600, 900], margen: 500 }, { texto: base.texto, grueso: 15, superficie: [600, 900], margen: true }]);
  ok(franjas[0].length && franjas[0].every((x) => /franja libre de 25 mm/.test(x)), `el revisor frena un programa que entra en la franja de 25 mm (dijo: ${franjas[0][0] || "nada"})`);
  ok(!plan25.problemas.length && !franjas[1].length, `y aprueba el que se hizo para esa franja (${franjas[1][0] || ""})`);
  ok(!franjas[2].length, "con la franja en cero aprueba el de siempre");
  ok([3, 4, 5].every((i) => /cuánto hay que dejar libre/.test(franjas[i][0] || "")), "y una franja que no es un número posible no se da por buena");
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ── 6. Guardar: la acción entera, como la corre la app ────────────────────────────────────────────────────────────────
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-guardar-"));
  const datos = path.join(tmp, "datos"), carpeta = path.join(tmp, "Talla");
  fs.mkdirSync(datos, { recursive: true });
  const entorno = { ...process.env, HOME: tmp, TALLA_DATOS: datos, TALLA_CARPETA: carpeta };
  const guardar = (r, programas) => {
    const entrada = path.join(tmp, "entrada.json"), salida = path.join(tmp, "salida.json");
    fs.writeFileSync(entrada, JSON.stringify({ receta: JSON.stringify(r), programas: JSON.stringify(programas) }));
    execFileSync("python3", [path.join(RAIZ, "bin/codigo.py"), "guardar", entrada, salida], { env: entorno });
    return JSON.parse(fs.readFileSync(salida, "utf8"));
  };
  const lista = (d) => (fs.existsSync(d) ? fs.readdirSync(d).sort() : []);
  const caja = receta("caja-sin-tornillos");
  const losDe = (control) => todos.filter((t) => t.r.id === caja.id && t.control === control).map((t) => ({ nombre: t.nombre, texto: t.texto }));
  const suyos = losDe("mach3");
  const sinMedir = guardar(caja, suyos);
  ok(!sinMedir.ok && sinMedir.falta === "superficie" && !lista(path.join(carpeta, caja.id)).length, "sin la superficie de corte anotada en Ajustes no se guarda nada, y dice qué falta");
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900" }));
  const roto = suyos.map((p, i) => (i ? p : { nombre: p.nombre, texto: p.texto.replace("Z-15.300", "Z-19.000") }));
  const malo = guardar(caja, roto);
  ok(!malo.ok && malo.problemas.length && /baja a/.test(malo.problemas[0].frase) && malo.problemas[0].valores.archivo === suyos[0].nombre, "un programa que baja más que el material no pasa, y dice en qué archivo");
  ok(!lista(path.join(carpeta, caja.id)).length, "y no se guardó nada: ni ese ni los demás");
  ok(!guardar(caja, [{ nombre: "../../fuera.nc", texto: suyos[0].texto }]).ok && !guardar(caja, [{ nombre: "otro-proyecto-p1-1-x.nc", texto: suyos[0].texto }]).ok, "un nombre de archivo que no es de este proyecto se rechaza");
  ok(!guardar(receta("numero-casa"), [{ nombre: "numero-casa-p1-1-x.nc", texto: suyos[0].texto }]).ok, "el programa de un proyecto no se guarda con el nombre de otro");
  const bien = guardar(caja, suyos);
  ok(bien.ok && bien.archivos.length === suyos.length && bien.carpeta === path.join(carpeta, caja.id), `los programas de verdad se guardan (${bien.error || ""} ${JSON.stringify(bien.problemas || "")})`);
  ok(lista(path.join(carpeta, caja.id)).join() === ["LEEME.txt", ...suyos.map((p) => p.nombre)].sort().join(), `en su carpeta quedan los programas y el LEEME (${lista(path.join(carpeta, caja.id)).join(", ")})`);
  ok(fs.readFileSync(path.join(carpeta, caja.id, suyos[0].nombre), "utf8") === suyos[0].texto, "lo que queda en el disco es, letra por letra, lo que se revisó");
  const leeme = fs.readFileSync(path.join(carpeta, caja.id, "LEEME.txt"), "utf8");
  ok(leeme.includes(suyos[0].nombre) && /ADELANTE A LA IZQUIERDA/.test(leeme) && /en el aire/.test(leeme) && /aprieta tu la partida/.test(leeme), "el LEEME dice el orden, dónde va el cero, que se corre primero en el aire y que la partida la aprieta una persona");
  ok(bien.archivos[0].minutos > 0 && bien.archivos[0].fresa && bien.archivos[0].hondo > 15, "y la respuesta trae la fresa, los minutos y la profundidad de cada programa");
  // Una segunda exportación con menos programas no deja el viejo al lado.
  fs.writeFileSync(path.join(carpeta, caja.id, caja.id + "-p9-1-vieja.nc"), "viejo");
  const otra = guardar(caja, suyos);
  ok(otra.ok && !lista(path.join(carpeta, caja.id)).includes(caja.id + "-p9-1-vieja.nc"), "al guardar de nuevo, un programa viejo no queda al lado de los nuevos");
  const papelera = lista(path.join(datos, "papelera"));
  ok(papelera.length === 1 && lista(path.join(datos, "papelera", papelera[0])).includes(caja.id + "-p9-1-vieja.nc"), "lo viejo pasa a la papelera de la app, no se borra");
  ok(/Talla dejo solo 3 mm libres en cada orilla/.test(leeme) && /Ajustes > Tu maquina/.test(leeme), "y el LEEME dice cuánto queda libre en cada orilla y dónde se cambia");
  ok(bien.control === "mach3" && /Control de la maquina: Mach3\. Estos archivos sirven solo para Mach3\./.test(leeme) && /\r\nEN MACH3\r\n/.test(leeme) && !/SIN PROBAR EN MAQUINA/.test(leeme),
    "sin elegir el control, el código se guarda para Mach3 y el LEEME lo dice");
  // Con la franja anotada en Ajustes: los programas hechos con la de siempre no se guardan, y los hechos para ella sí.
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", margen: "25" }));
  const entra = guardar(caja, suyos);
  ok(!entra.ok && entra.problemas.some((p) => /franja libre/.test(p.frase) && p.valores.m === 25), `con 25 mm de franja anotados, un programa que entra en ella no se guarda (${entra.error || ""})`);
  F.franja(25);
  const planFranja = C.plan(caja);
  const conFranja = planFranja.programas.map((pr, k) => ({ nombre: K.nombre(caja.id, pr), texto: K.escribir(planFranja, k, caja.id) }));
  F.franja(NaN);
  const guardada = guardar(caja, conFranja);
  ok(guardada.ok && /Las prensas van en la franja de 25 mm de cada orilla/.test(fs.readFileSync(path.join(carpeta, caja.id, "LEEME.txt"), "utf8")), `los programas hechos para esa franja se guardan, y el LEEME dice dónde van las prensas (${guardada.error || ""})`);
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", margen: "abc" }));
  ok(guardar(caja, suyos).ok, "una franja mal escrita en la config no cuenta: vale la de siempre");
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", idioma_ui: "en" }));
  const ingles = guardar(caja, suyos);
  ok(ingles.ok && ingles.leeme === "README.txt" && /FRONT LEFT/.test(fs.readFileSync(path.join(carpeta, caja.id, "README.txt"), "utf8")) && !lista(path.join(carpeta, caja.id)).includes("LEEME.txt"), "en inglés queda un README, y no los dos");
  // Programas hechos para una máquina más grande que la anotada: con 600 × 900 en Ajustes, los de 1300 × 2500 no pasan.
  F.superficie(1300, 2500);
  const banco = receta("banco-nordico"), planGrande = C.plan(banco);
  const delBanco = planGrande.programas.map((pr, k) => ({ nombre: K.nombre(banco.id, pr), texto: K.escribir(planGrande, k, banco.id) }));
  F.superficie(600, 900);
  const grande = guardar(banco, delBanco);
  ok(!grande.ok && grande.problemas.some((p) => /alcanza/.test(p.frase)), "un programa hecho para una máquina más grande que la anotada no se guarda");
  // El control de la máquina sale de Ajustes (config «control»). Con cada uno: se guardan los programas escritos para él,
  // con su extensión, y los de otro control no. El LEEME dice para cuál son, cómo se cargan y, si es nuevo, que está sin probar.
  const DE_CADA_LEEME = {
    mach3: { nombre: "Mach3", es: [/File > Load G-code/, /Zero X/], en: [/File > Load G-code/] },
    grbl: { nombre: "GRBL", es: [/\$C/, /\$30/, /\$32/, /Grbl 1\.1/], en: [/\$C/, /Grbl 1\.1/] },
    mach4: { nombre: "Mach4", es: [/Load G Code/, /G4 P5\.0/], en: [/Load G Code/] },
    linuxcnc: { nombre: "LinuxCNC", es: [/Touch Off/, /G64 P0\.05/], en: [/Touch Off/, /G64 P0\.05/] },
  };
  const carpetaCaja = path.join(carpeta, caja.id);
  for (const control of CONTROLES) {
    const d = DIALECTOS[control], de = DE_CADA_LEEME[control], propios = losDe(control);
    fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", control }));
    for (const otro of CONTROLES) if (otro !== control) {
      const antes = lista(carpetaCaja).join();
      const ajeno = guardar(caja, losDe(otro));
      ok(!ajeno.ok && lista(carpetaCaja).join() === antes, `con ${control} en Ajustes, los programas escritos para ${otro} no se guardan y la carpeta queda como estaba (${ajeno.error || "se guardaron"})`);
      // Con el nombre de archivo de este control y el texto del otro: lo frena el revisor, y dice por qué.
      const disfrazado = guardar(caja, losDe(otro).map((p, i) => ({ nombre: propios[i].nombre, texto: p.texto })));
      ok(!disfrazado.ok && (disfrazado.problemas || []).some((p) => /el programa es para \{dice\}/.test(p.frase) && p.valores.dice === DIALECTOS[otro].marca && p.valores.es === d.marca) && lista(carpetaCaja).join() === antes,
        `y con el nombre cambiado tampoco: el revisor dice que es para ${otro} (${disfrazado.error || "se guardaron"})`);
    }
    const g = guardar(caja, propios);
    ok(g.ok && g.control === control && g.archivos.length === propios.length && g.archivos.every((a) => a.nombre.endsWith("." + d.ext)), `con ${control} en Ajustes se guardan sus programas, que terminan en .${d.ext} (${g.error || ""} ${JSON.stringify(g.problemas || "")})`);
    ok(lista(carpetaCaja).join() === ["LEEME.txt", ...propios.map((p) => p.nombre)].sort().join(), `y en la carpeta quedan solo esos y el LEEME: nada de otro control (${lista(carpetaCaja).join(", ")})`);
    ok(propios.every((p) => fs.readFileSync(path.join(carpetaCaja, p.nombre), "utf8") === p.texto), `lo que queda en el disco para ${control} es, letra por letra, lo que se revisó`);
    const lm = fs.readFileSync(path.join(carpetaCaja, "LEEME.txt"), "utf8");
    ok(lm.includes(`Control de la maquina: ${de.nombre}. Estos archivos sirven solo para ${de.nombre}.`) && lm.includes(`\r\nEN ${de.nombre.toUpperCase()}\r\n`) && de.es.every((x) => x.test(lm)), `el LEEME de ${control} dice para qué control es y cómo se carga ahí (${de.es.filter((x) => !x.test(lm)).join(" ")})`);
    ok(/SIN PROBAR EN MAQUINA/.test(lm) === (control !== "mach3") && (control === "mach3" || lm.includes(`nadie ha corrido todavia un archivo de Talla en una maquina con ${de.nombre}`)), `el LEEME de ${control} ${control === "mach3" ? "no lleva" : "lleva arriba"} el aviso de control sin probar en máquina`);
    ok(/en el aire/.test(lm) && /aprieta tu la partida/.test(lm) && /ADELANTE A LA IZQUIERDA/.test(lm) && propios.every((p) => lm.includes(p.nombre)), `y sigue diciendo el orden, dónde va el cero, que se corre en el aire y que la partida la aprieta una persona`);
    ok(!/[^\x20-\x7e\r\n]/.test(lm), `el LEEME de ${control} no trae tildes ni símbolos`);
    fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", control, idioma_ui: "en" }));
    const gi = guardar(caja, propios);
    const rd = gi.ok ? fs.readFileSync(path.join(carpetaCaja, "README.txt"), "utf8") : "";
    ok(gi.ok && rd.includes(`Machine control: ${de.nombre}. These files are for ${de.nombre} only.`) && rd.includes(`\r\nIN ${de.nombre.toUpperCase()}\r\n`) && de.en.every((x) => x.test(rd))
      && /NOT TESTED ON A MACHINE/.test(rd) === (control !== "mach3") && !/[^\x20-\x7e\r\n]/.test(rd) && !lista(carpetaCaja).includes("LEEME.txt"), `y en inglés el README de ${control} dice lo mismo (${gi.error || ""})`);
  }
  // Al cambiar de control, lo guardado para el anterior no queda al lado: pasó a la papelera con cada guardado.
  ok(!lista(carpetaCaja).some((n) => /\.(nc|tap)$/.test(n)) && lista(carpetaCaja).some((n) => n.endsWith(".ngc")), `después de pasar por los cuatro, en la carpeta quedan solo los del último control (${lista(carpetaCaja).join(", ")})`);
  const enPapelera = lista(path.join(datos, "papelera")).flatMap((c) => lista(path.join(datos, "papelera", c)));
  ok(["nc", "tap"].every((ext) => enPapelera.some((n) => n.endsWith("." + ext))), "y los de los otros controles están en la papelera de la app, no borrados");
  // Un control que no existe en la config no cuenta: vale el de fábrica.
  for (const raro of ["fanuc", "", 7, null, "MACH3"]) {
    fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", control: raro }));
    const g = guardar(caja, suyos);
    ok(g.ok && g.control === "mach3", `un control mal escrito en la config (${JSON.stringify(raro)}) no cuenta: se guarda para Mach3 (${g.error || ""})`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

if (fallas) { console.log(`\n${fallas} de ${total} revisiones fallaron`); process.exit(1); }
console.log(`✓ ${total} revisiones del corte y del código G`);
