// Pruebas del modelo para imprimir en 3D (ui/motor/modelo.js) y de la malla de la que sale (ui/motor/geometria.js).
// Uso: node pruebas/modelo.mjs
//
// Un modelo que no cierra no se imprime: el programa de impresión lo rechaza o le inventa una tapa. Y uno que mide otra
// cosa se imprime mal sin avisar. Por eso no se mira ningún dibujo: se revisan propiedades.
//   1. Cada cuerpo de cada receta de ejemplo y de cada muestra es un sólido cerrado, con las caras hacia afuera, y encierra
//      el área de su forma por su grueso.
//   2. El proyecto armado mide lo que miden sus cuerpos puestos en su lugar, calculado aparte.
//   3. Una escala 1:n divide cada medida por n y el volumen por n³. El modelo queda apoyado en el origen.
//   4. Las piezas sueltas quedan acostadas en la cama, ninguna encima de otra, con su separación, y ninguna fuera de lo que
//      la cama deja usar. Cada pieza va una vez.
//   5. La escala que Talla sugiere cabe, y el acomodo de rectángulos al azar (semilla fija) nunca pisa ni se sale.
//   6. Lo que se manda a guardar pasa el revisor de Python, que no conoce a este motor.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "lista", "alcanza", "muestras", "modelo"]) {
  require(path.join(RAIZ, "ui/motor", f + ".js"));
}
const G = globalThis.TallaGeo, Cu = globalThis.TallaCuerpos, Mu = globalThis.TallaMuestras, M = globalThis.TallaModelo;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; if (fallas <= 40) console.log("  ✗ " + m); } };
const cerca = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: salió ${a} y se esperaba ${b}`);
let semilla = 20261208;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };

const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((x) => x.endsWith(".json")).sort()
  .map((x) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", x), "utf8")));
ok(recetas.length >= 4, "hay recetas de ejemplo que revisar");
// Un panel con componentes comprados (botones, un ventilador y un parlante): el mismo de pruebas/corte.mjs. La receta dice
// cuál y dónde, y el recorte lo dibuja ui/motor/adornos.js. Pasa por todas las revisiones de aquí como una receta más.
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

// Todas las muestras de la mesa de diseño: cada tipo, cada unión, y cada estilo sobre varios tipos.
const muestras = [];
for (const t of Mu.TIPOS) muestras.push([`tipo ${t}`, Mu.tipo(t)]);
for (const u of Object.keys(Mu.UNIONES)) for (const [material, grueso] of [["terciado", 15], ["pino", 18], ["acrilico", 5]]) muestras.push([`unión ${u} en ${material}`, Mu.union(u, { material, grueso })]);
for (const e of Object.keys(Mu.ESTILOS)) for (const t of Mu.TIPOS) muestras.push([`estilo ${e} sobre ${t}`, Mu.estilo(e, t)]);
const conForma = muestras.filter(([, r]) => r && Array.isArray(r.piezas) && r.piezas.length);
ok(conForma.length >= 40, `hay muestras que revisar (${conForma.length})`);

// ── 1. Cada cuerpo es un sólido cerrado y encierra lo que tiene que encerrar ─────────────────────────────────────────────
/** El volumen de un cuerpo calculado sin pasar por la malla: el área de su forma, menos sus huecos, por su grueso. */
function volumenEsperado(c) {
  const borde = G.leerContorno(c.contorno, { cuerda: G.CUERDA });
  let area = Math.abs(G.area(borde));
  for (const h of c.huecos || []) {
    const p = G.leerContorno(h, { cuerda: G.CUERDA });
    if (G.huecoDentro(p, borde)) area -= Math.abs(G.area(p));
  }
  return area * c.grueso;
}
let cuerposVistos = 0;
function revisarCuerpos(que, receta) {
  for (const c of M.cuerpos(receta)) {
    cuerposVistos++;
    const nombre = `${que} · ${c.id}#${c.copia || 0}`;
    const s = M.solido(c);
    ok(!!s, `${nombre}: es un sólido cerrado`);
    if (!s) continue;
    ok(M.sueltos(s) === 0, `${nombre}: ningún lado de un triángulo queda sin su pareja`);
    ok(s.v.every(Number.isFinite), `${nombre}: todas las medidas son números`);
    const v = M.volumen(s), esperado = volumenEsperado(c);
    ok(v > 0, `${nombre}: las caras miran hacia afuera`);
    // La malla del visor guarda cada medida en 32 bits: siete cifras buenas. De ahí la holgura.
    cerca(v, esperado, Math.max(1e-5 * esperado, 1e-3), `${nombre}: encierra el área de su forma por su grueso`);
    const b = M.caja(s);
    cerca(b.max[2] - b.min[2], c.grueso, 1e-5 * Math.max(1, c.grueso), `${nombre}: mide de grueso lo que dice la receta`);
  }
}
for (const r of recetas) revisarCuerpos(r.id, r);
for (const [que, r] of conForma) revisarCuerpos(que, r);
ok(cuerposVistos >= 200, `se revisaron cuerpos de sobra (${cuerposVistos})`);

// Formas hechas a propósito para romper una triangulación: puntos alineados en un borde, una muesca a la altura de un hueco,
// un círculo, un hueco que toca la altura de un vértice. Con cortar orejas, las primeras dejaban la cara sin coser a la pared.
const rect = (x, y, w, h) => [["M", x, y], ["L", x + w, y], ["L", x + w, y + h], ["L", x, y + h], ["Z"]];
const circulo = (cx, cy, r) => [["M", cx + r, cy], ["A", r, r, 0, 1, 1, cx - r, cy], ["A", r, r, 0, 1, 1, cx + r, cy], ["Z"]];
const dificiles = {
  "un rectángulo con puntos de más en sus bordes": { contorno: [["M", 0, 0], ["L", 50, 0], ["L", 100, 0], ["L", 100, 30], ["L", 100, 60], ["L", 40, 60], ["L", 0, 60], ["L", 0, 20], ["Z"]], huecos: [] },
  "una pieza con espigas (bordes en escalera)": { contorno: [["M", 0, 0], ["L", 30, 0], ["L", 30, -15], ["L", 60, -15], ["L", 60, 0], ["L", 120, 0], ["L", 120, 80], ["L", 90, 80], ["L", 90, 95], ["L", 50, 95], ["L", 50, 80], ["L", 0, 80], ["Z"]], huecos: [] },
  "un círculo": { contorno: circulo(40, 40, 40), huecos: [] },
  "un aro": { contorno: circulo(40, 40, 40), huecos: [circulo(40, 40, 22)] },
  "una muesca a la altura de un hueco": { contorno: [["M", 0, 0], ["L", 200, 0], ["L", 200, 60], ["L", 185, 60], ["L", 185, 75], ["L", 200, 75], ["L", 200, 150], ["L", 0, 150], ["Z"]], huecos: [rect(60, 60, 40, 15), rect(120, 75, 30, 20)] },
  "una L con un hueco redondo": { contorno: [["M", 0, 0], ["L", 120, 0], ["L", 120, 40], ["L", 40, 40], ["L", 40, 120], ["L", 0, 120], ["Z"]], huecos: [circulo(20, 20, 8)] },
  "esquinas redondeadas": { contorno: [["M", 10, 0], ["L", 90, 0], ["Q", 100, 0, 100, 10], ["L", 100, 50], ["Q", 100, 60, 90, 60], ["L", 10, 60], ["Q", 0, 60, 0, 50], ["L", 0, 10], ["Q", 0, 0, 10, 0], ["Z"]], huecos: [rect(30, 20, 40, 20)] },
};
for (const [que, f] of Object.entries(dificiles)) {
  for (const grueso of [3, 15]) {
    const c = { id: "p", copia: 0, contorno: f.contorno, huecos: f.huecos, grueso };
    const s = M.solido(c);
    ok(!!s, `${que} de ${grueso} mm: cierra`);
    if (s) cerca(M.volumen(s), volumenEsperado(c), 1e-5 * volumenEsperado(c), `${que} de ${grueso} mm: encierra su área por su grueso`);
  }
}
// Y el revisor de este lado sí ve una malla rota: sin una cara, o con una cara al revés.
{
  const s = M.solido({ id: "p", copia: 0, contorno: rect(0, 0, 40, 30), huecos: [], grueso: 10 });
  ok(M.sueltos({ v: s.v, c: s.c.slice(3) }) > 0, "a una malla sin un triángulo le quedan lados sueltos");
  const alReves = s.c.slice();
  [alReves[0], alReves[1]] = [alReves[1], alReves[0]];
  ok(M.sueltos({ v: s.v, c: alReves }) > 0, "y a una con un triángulo al revés, también");
  const dada = [];
  for (let i = 0; i < s.c.length; i += 3) dada.push(s.c[i + 1], s.c[i], s.c[i + 2]);
  ok(M.sueltos({ v: s.v, c: dada }) === 0 && M.volumen({ v: s.v, c: dada }) < 0, "una malla entera dada vuelta cierra, pero su volumen sale negativo");
  ok(M.solido({ id: "p", copia: 0, contorno: [["M", 0, 0], ["L", 10, 0], ["Z"]], huecos: [], grueso: 10 }) === null, "una forma sin área no es un sólido");
}

// ── 2. El proyecto armado mide lo que miden sus cuerpos en su lugar ───────────────────────────────────────────────────
/** La caja del proyecto armado, sacada de los contornos y no de la malla. */
function cajaAparte(receta) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of M.cuerpos(receta)) {
    for (const [x, y] of G.leerContorno(c.contorno, { cuerda: G.CUERDA })) {
      for (const z of [0, c.grueso]) {
        const p = Cu.puntoGlobal([x, y], z, c.pos, c.rot);
        for (let e = 0; e < 3; e++) { if (p[e] < min[e]) min[e] = p[e]; if (p[e] > max[e]) max[e] = p[e]; }
      }
    }
  }
  return [0, 1, 2].map((e) => max[e] - min[e]);
}
for (const r of recetas) {
  const a = M.armado(r), aparte = cajaAparte(r);
  ok(a.malos.length === 0, `${r.id}: armado, ningún cuerpo queda fuera`);
  ok(a.cuerpos.length === M.cuerpos(r).length, `${r.id}: armado, van todos los cuerpos`);
  for (let e = 0; e < 3; e++) cerca(a.mide[e], aparte[e], 1e-6, `${r.id}: armado, el lado ${"xyz"[e]} es el de las piezas en su lugar`);
  ok(new Set(a.cuerpos.map((x) => x.nombre)).size === a.cuerpos.length, `${r.id}: ningún nombre se repite`);
  ok(a.cuerpos.every((x) => /^[a-z0-9][a-z0-9-]{0,99}$/.test(x.nombre)), `${r.id}: los nombres pasan la lista blanca del revisor`);
  // Puestos en su lugar, cada cuerpo sigue cerrado y con el mismo volumen: mover no es deformar.
  const sueltos = M.sueltas(r);
  for (const x of a.cuerpos) {
    ok(M.sueltos(x) === 0 && M.volumen(x) > 0, `${r.id} · ${x.nombre}: en su lugar sigue cerrado y al derecho`);
    const y = sueltos.piezas.find((p) => p.nombre === x.nombre);
    ok(!!y, `${r.id} · ${x.nombre}: está también entre las piezas sueltas`);
    if (y) cerca(M.volumen(x), M.volumen(y), 1e-6 * M.volumen(y), `${r.id} · ${x.nombre}: armado y suelto encierran lo mismo`);
  }
}

// ── 3. La escala ─────────────────────────────────────────────────────────────────────────────────────────────
const CAMA_GRANDE = [2000, 2000, 2000];
const volumenDe = (modelo) => modelo.camas.reduce((s, cama) => s + cama.cuerpos.reduce((t, x) => t + M.volumen(x), 0), 0);
for (const r of recetas) {
  const real = M.modelo(r, "armado", 1, CAMA_GRANDE);
  ok(real.problemas.length === 0 && real.camas.length === 1, `${r.id}: a tamaño real hay un modelo armado`);
  const v1 = volumenDe(real);
  for (const n of M.ESCALAS) {
    const m = M.modelo(r, "armado", n, CAMA_GRANDE);
    ok(m.escala === n && m.que === "armado" && m.camas.length === 1, `${r.id} 1:${n}: sale un modelo armado a esa escala`);
    // Lo que se gira para caber cambia x por y: se comparan los lados ordenados.
    const a = m.camas[0].mide.slice().sort((x, y) => x - y), b = real.camas[0].mide.map((x) => x / n).sort((x, y) => x - y);
    for (let e = 0; e < 3; e++) cerca(a[e], b[e], 2e-4, `${r.id} 1:${n}: cada medida es la real dividida por ${n}`);
    cerca(volumenDe(m), v1 / (n * n * n), Math.max(2e-3 * (v1 / (n * n * n)), 0.5), `${r.id} 1:${n}: el volumen es el real dividido por ${n}³`);
    let min = Infinity;
    for (const x of m.camas[0].cuerpos) for (const q of x.v) if (q < min) min = q;
    ok(min === 0, `${r.id} 1:${n}: el modelo queda apoyado en el origen`);
    ok(m.camas[0].cuerpos.every((x) => x.v.every((q) => Math.abs(q * 1e4 - Math.round(q * 1e4)) < 1e-6)), `${r.id} 1:${n}: las medidas van con ${M.DECIMALES} decimales`);
    ok(m.triangulos === m.camas[0].cuerpos.reduce((s, x) => s + x.c.length / 3, 0), `${r.id} 1:${n}: la cuenta de triángulos es la de verdad`);
  }
  // Una escala que no está en la lista no se inventa: va a tamaño real. Lo mismo con una manera que no existe.
  ok(M.modelo(r, "armado", 7, CAMA_GRANDE).escala === 1, `${r.id}: una escala que no está en la lista vuelve a tamaño real`);
  ok(M.modelo(r, "de-lado", 1, CAMA_GRANDE).que === "armado", `${r.id}: una manera que no existe vuelve a «armado»`);
}

// ── 4. Las piezas sueltas en la cama ────────────────────────────────────────────────────────────────────────────
function revisarCamas(que, m, cama) {
  const u = M.util(cama), vistos = [];
  for (const [k, c] of m.camas.entries()) {
    const cajas = c.cuerpos.map((x) => ({ nombre: x.nombre, ...M.caja(x) }));
    for (const b of cajas) {
      vistos.push(b.nombre);
      cerca(b.min[2], 0, 1e-9, `${que} · cama ${k + 1} · ${b.nombre}: está apoyada en la cama`);
    }
    // Lo que cabe en la cama respeta la orilla. Lo que no cabe va solo en su archivo (y la pantalla lo avisa).
    const sola = cajas.length === 1 && M.cabe([0, 1, 2].map((e) => cajas[0].max[e] - cajas[0].min[e]), cama) === 0;
    if (!sola) {
      for (const b of cajas) {
        ok(b.min[0] >= M.ORILLA - 1e-3 && b.min[1] >= M.ORILLA - 1e-3, `${que} · cama ${k + 1} · ${b.nombre}: no toca la orilla de la cama`);
        ok(b.max[0] <= M.ORILLA + u[0] + 1e-3 && b.max[1] <= M.ORILLA + u[1] + 1e-3 && b.max[2] <= u[2] + 1e-3, `${que} · cama ${k + 1} · ${b.nombre}: no se sale de la cama`);
      }
    }
    for (let i = 0; i < cajas.length; i++) {
      for (let j = i + 1; j < cajas.length; j++) {
        const a = cajas[i], b = cajas[j];
        const aire = Math.max(a.min[0] - b.max[0], b.min[0] - a.max[0], a.min[1] - b.max[1], b.min[1] - a.max[1]);
        ok(aire >= M.SEPARA - 1e-3, `${que} · cama ${k + 1}: ${a.nombre} y ${b.nombre} quedan separadas (${aire.toFixed(3)} mm)`);
      }
    }
  }
  return vistos;
}
for (const r of recetas) {
  const todas = M.sueltas(r).piezas.map((p) => p.nombre).sort();
  for (const cama of [M.CAMA, [120, 120, 120], [300, 300, 400], [180, 250, 200]]) {
    for (const n of M.ESCALAS) {
      const m = M.modelo(r, "piezas", n, cama), que = `${r.id} sueltas 1:${n} en ${cama.join("×")}`;
      if (m.problemas.length) {
        ok(m.problemas.every((p) => /camas|grande/.test(p.frase)), `${que}: lo único que puede bloquear es el tamaño (${m.problemas.map((p) => p.frase)})`);
        continue;
      }
      const vistos = revisarCamas(que, m, cama).sort();
      ok(JSON.stringify(vistos) === JSON.stringify(todas), `${que}: cada pieza va una vez, y van todas`);
      ok(m.camas.every((c) => c.cuerpos.every((x) => M.sueltos(x) === 0 && M.volumen(x) > 0)), `${que}: acostadas siguen cerradas y al derecho`);
      const noCaben = m.avisos.some((a) => a.frase.includes("no caben"));
      const fila = M.escalas(r, "piezas", cama).filas.find((f) => f.n === n);
      ok(noCaben === !fila.cabe, `${que}: si algo no cabe, se avisa, y solo entonces`);
      if (fila.cabe) ok(fila.camas === m.camas.length, `${que}: las camas que se anuncian son las que salen`);
    }
  }
}

// ── 5. La escala que conviene, y el acomodo al azar ─────────────────────────────────────────────────────────────────
for (const r of recetas) {
  for (const modo of M.MODOS) {
    for (const cama of [M.CAMA, [120, 120, 120], [300, 300, 400]]) {
      const es = M.escalas(r, modo, cama), f = es.filas.find((x) => x.n === es.conviene), que = `${r.id} ${modo} en ${cama.join("×")}`;
      ok(es.filas.length === M.ESCALAS.length && es.filas.every((x, i) => x.n === M.ESCALAS[i]), `${que}: hay una fila por escala, en orden`);
      ok(!!f && f.cabe, `${que}: la escala que conviene (1:${es.conviene}) cabe`);
      const mejores = es.filas.filter((x) => x.cabe && !x.fino && x.camas === 1);
      if (mejores.length) ok(f.n === mejores[0].n, `${que}: conviene la más grande que cabe en una cama sin quedar delgada`);
      const m = M.modelo(r, modo, es.conviene, cama);
      ok(m.problemas.length === 0, `${que}: a la escala que conviene no hay nada que bloquee`);
      ok(!m.avisos.some((a) => a.frase.includes("no cabe")), `${que}: y nada queda fuera de la impresora`);
      ok(M.texto(m).length > 0 && M.texto(m).length <= M.MAX_TEXTO, `${que}: el modelo se puede mandar a guardar`);
    }
  }
}
for (let vuelta = 0; vuelta < 300; vuelta++) {
  const cama = [80 + Math.floor(azar() * 400), 80 + Math.floor(azar() * 400), 50 + Math.floor(azar() * 300)];
  const rects = Array.from({ length: 1 + Math.floor(azar() * 14) }, () => [2 + azar() * 260, 2 + azar() * 260, 1 + azar() * 120]);
  const a = M.acomodar(rects, cama), u = M.util(cama), puestos = a.camas.flat();
  ok(puestos.length + a.fuera.length === rects.length && new Set([...puestos.map((p) => p.i), ...a.fuera]).size === rects.length,
    `acomodo ${vuelta}: cada rectángulo queda en una cama o fuera, una sola vez`);
  ok(a.fuera.every((i) => M.cabe(rects[i], cama) === 0) && puestos.every((p) => M.cabe(rects[p.i], cama) > 0), `acomodo ${vuelta}: queda fuera solo lo que no cabe ni girado`);
  for (const c of a.camas) {
    ok(c.length > 0, `acomodo ${vuelta}: ninguna cama va vacía`);
    for (const p of c) {
      ok(p.x >= M.ORILLA - 1e-6 && p.y >= M.ORILLA - 1e-6 && p.x + p.w <= M.ORILLA + u[0] + 1e-6 && p.y + p.h <= M.ORILLA + u[1] + 1e-6, `acomodo ${vuelta}: nada se sale de la cama`);
      const r = rects[p.i];
      ok(Math.abs(p.w - (p.giro ? r[1] : r[0])) < 1e-9 && Math.abs(p.h - (p.giro ? r[0] : r[1])) < 1e-9, `acomodo ${vuelta}: girar cambia el ancho por el fondo, y nada más`);
    }
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
      const p = c[i], q = c[j];
      const aire = Math.max(p.x - (q.x + q.w), q.x - (p.x + p.w), p.y - (q.y + q.h), q.y - (p.y + p.h));
      ok(aire >= M.SEPARA - 1e-6, `acomodo ${vuelta}: dos rectángulos no se pisan y guardan su separación`);
    }
  }
}

// La medida de la impresora: lo que se guarda en la config y lo que se lee de ella.
for (const [texto, vale] of [["220x220x250", [220, 220, 250]], ["50x50x50", [50, 50, 50]], ["2000x2000x2000", [2000, 2000, 2000]], ["", null], ["220x220", null],
  ["49x220x250", null], ["220x2001x250", null], ["220 x 220 x 250", null], ["abcxdefxghi", null], [null, null], ["220x220x250x9", null], ["-220x220x250", null]]) {
  ok(JSON.stringify(M.cama(texto)) === JSON.stringify(vale), `la impresora «${texto}» se lee como ${JSON.stringify(vale)}`);
}
ok(M.camaTexto([220.4, 219.6, 250]) === "220x220x250" && M.camaTexto([9, 220, 250]) === "" && M.camaTexto([220, 220]) === "" && M.camaTexto(["a", 1, 2]) === "" && M.camaTexto(null) === "",
  "y se escribe solo si los tres lados sirven");
ok(M.cama(M.camaTexto(M.CAMA)).join() === M.CAMA.join(), "la impresora de fábrica se puede escribir y leer");
ok(M.cabe([100, 100, 100], M.CAMA) === 1 && M.cabe([100, 100, 251], M.CAMA) === 0 && M.cabe([211, 100, 10], M.CAMA) === 0
  && M.cabe([100, 300, 10], [320, 150, 100]) === 2, "caber: como viene, girado un cuarto de vuelta, o no");

// ── 6. Lo que se manda a guardar pasa el revisor de Python ────────────────────────────────────────────────────────────
{
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "talla-modelo-"));
  let mandados = 0;
  for (const r of recetas) {
    for (const modo of M.MODOS) {
      for (const cama of [M.CAMA, [120, 120, 120]]) {
        const m = M.modelo(r, modo, M.escalas(r, modo, cama).conviene, cama), texto = M.texto(m);
        const vuelta = JSON.parse(texto);
        ok(Object.keys(vuelta).sort().join() === "camas,escala,que" && vuelta.camas.every((c) => Object.keys(c).join() === "cuerpos"
          && c.cuerpos.every((x) => Object.keys(x).sort().join() === "c,nombre,v")), `${r.id} ${modo}: lo que se manda trae solo lo que el revisor espera`);
        fs.writeFileSync(path.join(carpeta, `${mandados++}.json`), texto);
      }
    }
  }
  const python = `
import json, os, sys
sys.path.insert(0, sys.argv[1])
import modelo_revisa as R
malos = 0
for nombre in sorted(os.listdir(sys.argv[2])):
    m = json.load(open(os.path.join(sys.argv[2], nombre), encoding="utf-8"))
    for cama in m["camas"]:
        for x in cama["cuerpos"]:
            limpio, problemas = R.cuerpo(x)
            if problemas or limpio is None:
                malos += 1
                print(nombre, x.get("nombre"), problemas)
print("malos", malos)
`;
  const s = spawnSync("python3", ["-I", "-c", python, path.join(RAIZ, "bin"), carpeta], { encoding: "utf8" });
  ok(s.status === 0 && /^malos 0$/m.test(s.stdout), `el revisor de Python acepta los ${mandados} modelos que escribe el motor: ${(s.stdout + s.stderr).trim().slice(0, 600)}`);
  fs.rmSync(carpeta, { recursive: true, force: true });
  // Un modelo demasiado grande para mandarlo no se manda a medias.
  ok(M.texto({ que: "armado", escala: 1, camas: [{ cuerpos: [{ nombre: "x", v: new Array(900000).fill(1234.5678), c: [] }] }] }) === "", "un modelo que no cabe en el pedido no se manda");
}

console.log(fallas ? `\n${fallas} de ${total} revisiones fallaron` : `✓ ${total} revisiones del modelo 3D`);
process.exit(fallas ? 1 : 0);
