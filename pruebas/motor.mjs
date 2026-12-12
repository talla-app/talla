// Pruebas del motor de geometría (ui/motor/) en Node, sin navegador.
// Uso: node pruebas/motor.mjs
//
// No se comparan imágenes: se verifican PROPIEDADES, que es lo que vale en algo que después va a mover una fresa.
// 1) un cuadrado de 100 mm mide 100 mm (las unidades son milímetros, no se normaliza nada);
// 2) arcos, elipses y bézier se acercan a la figura real dentro de la tolerancia de cuerda;
// 3) todo contorno sale en sentido antihorario, cualquiera sea el que traía;
// 4) el área triangulada es igual al área del contorno, y con huecos es el área menos los huecos;
// 5) desplazar hacia adentro reduce el área y nunca deja el contorno cruzado consigo mismo;
// 6) la extrusión da vértices válidos, sin NaN, y una malla cerrada (cada canto con su cara);
// 7) nada de esto cambia si el contorno viene con puntos repetidos o con el cierre explícito;
// 8) con miles de puntos, la separación entre un hueco y su borde da lo mismo que comparar todo con todo, y al instante.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
const G = globalThis.TallaGeo;

let fallas = 0, total = 0;
const falla = (m) => { fallas++; console.log("  ✗ " + m); };
const ok = (c, m) => { total++; if (!c) falla(m); };
const cerca = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b} (tolerancia ${tol})`);

const CUADRADO = [["M", 0, 0], ["L", 100, 0], ["L", 100, 100], ["L", 0, 100], ["Z"]];
// Un círculo de radio 50 centrado en (50,50), con dos medias vueltas.
const CIRCULO = [["M", 0, 50], ["A", 50, 50, 0, 1, 1, 100, 50], ["A", 50, 50, 0, 1, 1, 0, 50], ["Z"]];
const ELIPSE = [["M", 0, 30], ["A", 60, 30, 0, 1, 1, 120, 30], ["A", 60, 30, 0, 1, 1, 0, 30], ["Z"]];
const areaTri = (p, t) => {
  let a = 0;
  for (let i = 0; i < t.length; i += 3) {
    const u = p[t[i]], v = p[t[i + 1]], w = p[t[i + 2]];
    a += ((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])) / 2;
  }
  return a;
};
const seCruza = (p) => {
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const N = p.length;
  for (let i = 0; i < N; i++) {
    for (let k = 2; k < N - 1; k++) {
      const j = (i + k) % N;
      if (j === i || (j + 1) % N === i) continue;
      const a = p[i], b = p[(i + 1) % N], c = p[j], d = p[(j + 1) % N];
      if (cr(a, b, c) * cr(a, b, d) < -1e-9 && cr(c, d, a) * cr(c, d, b) < -1e-9) return true;
    }
  }
  return false;
};

console.log("Milímetros");
{
  const p = G.leerContorno(CUADRADO);
  ok(p.length === 4, `el cuadrado da 4 puntos, dio ${p.length}`);
  cerca(G.area(p), 10000, 1e-6, "área del cuadrado de 100 mm");
  cerca(G.perimetro(p), 400, 1e-6, "perímetro del cuadrado");
  const c = G.caja(p);
  ok(c.x === 0 && c.y === 0 && c.ancho === 100 && c.alto === 100, `caja ${JSON.stringify(c)}`);
}

console.log("Curvas");
{
  const p = G.leerContorno(CIRCULO);
  // Un polígono inscrito siempre mide menos que el círculo; con la tolerancia de cuerda la diferencia es mínima.
  cerca(G.area(p), Math.PI * 2500, Math.PI * 2500 * 0.002, "área del círculo de radio 50");
  cerca(G.perimetro(p), Math.PI * 100, Math.PI * 100 * 0.002, "perímetro del círculo");
  for (const q of p) cerca(Math.hypot(q[0] - 50, q[1] - 50), 50, G.CUERDA * 2, "punto del círculo fuera del radio");

  const e = G.leerContorno(ELIPSE);
  cerca(G.area(e), Math.PI * 60 * 30, Math.PI * 1800 * 0.003, "área de la elipse 60×30");

  // Cuarto de círculo de radio 50 centrado en (50,0), con la bézier cúbica clásica: el error conocido es menor a 0,02 %.
  const k = 0.5522847498;
  const arcoBz = G.leerContorno([["M", 0, 0], ["C", 0, 50 * k, 50 - 50 * k, 50, 50, 50], ["L", 50, 0], ["Z"]]);
  let peor = 0;
  for (const q of arcoBz) {
    if (q[1] <= 1e-9 || Math.abs(q[0] - 50) < 1e-9) continue;        // los dos lados rectos del sector
    peor = Math.max(peor, Math.abs(Math.hypot(q[0] - 50, q[1]) - 50));
  }
  ok(peor > 0, "la bézier se discretizó en puntos intermedios");
  ok(peor < 0.05, `la bézier se separa del arco ${peor.toFixed(4)} mm (máximo 0,05)`);

  // El área entre una cuadrática y su cuerda son dos tercios del triángulo de control: 2/3 · (100·100/2) = 3333,33.
  const cuad = G.leerContorno([["M", 0, 0], ["Q", 50, 100, 100, 0], ["Z"]]);
  ok(cuad.length > 10, `la cuadrática se discretiza (${cuad.length} puntos)`);
  cerca(Math.abs(G.area(cuad)), 10000 / 3, 2, "área entre la cuadrática y su cuerda");
}

console.log("Orientación");
{
  const horario = [["M", 0, 0], ["L", 0, 100], ["L", 100, 100], ["L", 100, 0], ["Z"]];
  ok(G.area(G.leerContorno(horario)) > 0, "un contorno horario sale antihorario");
  ok(G.area(G.leerContorno(CUADRADO)) > 0, "un contorno antihorario se queda antihorario");
  ok(G.area(G.leerContorno(CIRCULO)) > 0, "el círculo sale antihorario");
  const h = G.orientar(G.leerContorno(CUADRADO), false);
  ok(G.area(h) < 0, "orientar(false) deja el contorno horario");
}

console.log("Puntos repetidos y cierre explícito");
{
  const sucio = [["M", 0, 0], ["L", 0, 0], ["L", 100, 0], ["L", 100, 0], ["L", 100, 100], ["L", 0, 100], ["L", 0, 0], ["Z"]];
  const p = G.leerContorno(sucio);
  ok(p.length === 4, `los puntos pegados y el cierre explícito se van: ${p.length} puntos`);
  cerca(G.area(p), 10000, 1e-6, "área del cuadrado sucio");
}

console.log("Triangular");
{
  for (const [nombre, cmds] of [["cuadrado", CUADRADO], ["círculo", CIRCULO], ["elipse", ELIPSE]]) {
    const p = G.leerContorno(cmds);
    const { puntos, triangulos } = G.triangular(p, []);
    ok(triangulos.length === (p.length - 2) * 3, `${nombre}: ${triangulos.length / 3} triángulos para ${p.length} puntos`);
    cerca(areaTri(puntos, triangulos), G.area(p), Math.abs(G.area(p)) * 1e-6 + 1e-6, `${nombre}: área triangulada`);
  }

  // Una L cóncava.
  const ele = G.leerContorno([["M", 0, 0], ["L", 100, 0], ["L", 100, 40], ["L", 40, 40], ["L", 40, 100], ["L", 0, 100], ["Z"]]);
  const t1 = G.triangular(ele, []);
  cerca(areaTri(t1.puntos, t1.triangulos), G.area(ele), 1e-6, "L cóncava: área triangulada");

  // Un hueco cuadrado.
  const hueco = [["M", 30, 30], ["L", 70, 30], ["L", 70, 70], ["L", 30, 70], ["Z"]];
  const t2 = G.triangular(G.leerContorno(CUADRADO), [G.leerContorno(hueco)]);
  cerca(areaTri(t2.puntos, t2.triangulos), 10000 - 1600, 1e-6, "un hueco: área = exterior menos hueco");

  // Dos huecos.
  const h1 = G.leerContorno([["M", 10, 10], ["L", 30, 10], ["L", 30, 30], ["L", 10, 30], ["Z"]]);
  const h2 = G.leerContorno([["M", 60, 60], ["L", 90, 60], ["L", 90, 90], ["L", 60, 90], ["Z"]]);
  const t3 = G.triangular(G.leerContorno(CUADRADO), [h1, h2]);
  cerca(areaTri(t3.puntos, t3.triangulos), 10000 - 400 - 900, 1e-6, "dos huecos: área = exterior menos los dos");

  // Un hueco redondo, que es el caso de verdad (un agujero de tornillo).
  const redondo = G.leerContorno([["M", 40, 50], ["A", 10, 10, 0, 1, 1, 60, 50], ["A", 10, 10, 0, 1, 1, 40, 50], ["Z"]]);
  const t4 = G.triangular(G.leerContorno(CUADRADO), [redondo]);
  cerca(areaTri(t4.puntos, t4.triangulos), 10000 - Math.abs(G.area(redondo)), 1e-6, "hueco redondo: área");
  ok(t4.triangulos.length >= 3, "el hueco redondo deja triángulos");
}

console.log("Caras con huecos");
{
  // Lo que se mide de una pieza con huecos, sin mirarla:
  //   · la cara mide lo que tiene que medir (contorno menos huecos): no sobra ni falta un triángulo;
  //   · la malla es cerrada: cada lado de cada triángulo tiene un vecino que lo recorre al revés. Si la cara y la pared no
  //     comparten sus vértices queda una costura, y por ahí se ve el fondo.
  const rect = (x, y, a, b) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
  const circ = (cx, cy, r) => [["M", cx - r, cy], ["A", r, r, 0, 1, 1, cx + r, cy], ["A", r, r, 0, 1, 1, cx - r, cy], ["Z"]];
  // Con `exacta` los puntos se comparan sin redondear: es lo que pide un modelo para imprimir (ui/motor/modelo.js), donde
  // dos puntos a una millonésima no son el mismo punto.
  const cerrada = (v, exacta) => {
    const lados = new Map(), k = (i) => [v[i], v[i + 1], v[i + 2]].map((n) => (exacta ? n : Math.round(n * 1e6))).join(",");
    for (let t = 0; t < v.length; t += 3 * G.POR_VERTICE) {
      const c = [0, 1, 2].map((j) => k(t + j * G.POR_VERTICE));
      for (let j = 0; j < 3; j++) {
        const ida = c[j] + ">" + c[(j + 1) % 3];
        lados.set(ida, (lados.get(ida) || 0) + 1);
      }
    }
    let sueltos = 0;
    for (const [lado, n] of lados) {
      const [a, b] = lado.split(">");
      if (n !== 1 || lados.get(b + ">" + a) !== 1) sueltos++;
    }
    return sueltos;
  };
  const mide = (contorno, huecos, que) => {
    const p = G.leerContorno(contorno), hs = huecos.map((h) => G.leerContorno(h));
    const t = G.triangular(p, hs);
    const debe = Math.abs(G.area(p)) - hs.reduce((a, h) => a + Math.abs(G.area(h)), 0);
    cerca(areaTri(t.puntos, t.triangulos), debe, debe * 1e-9 + 1e-6, `${que}: área de la cara`);
    const malla = G.extruir({ contorno, huecos, grueso: 15 });
    ok(cerrada(malla) === 0, `${que}: la malla queda cerrada, sin costuras`);
    ok(cerrada(malla, true) === 0, `${que}: y cosida punto por punto, sin redondear`);
  };

  // Huecos en fila y en columna, alineados: lo normal en un mueble (una hilera de cajas) y lo que rompía los puentes.
  const fila = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) fila.push(rect(40 + i * 160, 30 + j * 90, 40, 15));
  mide(rect(0, 0, 900, 300), fila, "15 cajas alineadas");
  // Los 10 huecos del asiento del banco tal cual estaban: dos hileras en los bordes y cuatro al medio.
  mide(rect(0, 0, 900, 300), [...[0, 1].flatMap((k) => [45, 140, 235].map((y) => rect(k ? 870 : 15, y, 15, 40))),
    ...[100, 185].flatMap((y) => [250, 610].map((x) => rect(x, y, 40, 15)))], "un asiento con sus cajas");
  mide(rect(0, 0, 200, 150), [circ(50, 50, 12), circ(150, 50, 12), circ(100, 100, 20), rect(20, 110, 30, 20)], "redondos y cuadrados juntos");
  // Un contorno con muescas (los dedos de una caja) y huecos adentro.
  mide([["M", 0, 0], ["L", 200, 0], ["L", 200, 20], ["L", 185, 20], ["L", 185, 40], ["L", 200, 40], ["L", 200, 100], ["L", 0, 100],
    ["L", 0, 40], ["L", 15, 40], ["L", 15, 20], ["L", 0, 20], ["Z"]], [rect(40, 30, 40, 15), rect(120, 30, 40, 15), circ(100, 75, 10)], "dedos y huecos");
  // Sin huecos también. Con puntos de más en un borde, o con espigas, cortar orejas dejaba la cara sin coser a la pared: de
  // lejos no se nota, y el programa de impresión lo rechaza. Por eso la cara se arma siempre por franjas.
  mide([["M", 0, 0], ["L", 50, 0], ["L", 100, 0], ["L", 100, 30], ["L", 100, 60], ["L", 40, 60], ["L", 0, 60], ["L", 0, 20], ["Z"]], [], "un borde con puntos de más");
  mide([["M", 0, 0], ["L", 30, 0], ["L", 30, -15], ["L", 60, -15], ["L", 60, 0], ["L", 120, 0], ["L", 120, 80], ["L", 90, 80], ["L", 90, 95],
    ["L", 50, 95], ["L", 50, 80], ["L", 0, 80], ["Z"]], [], "una pieza con espigas");
  mide(circ(50, 50, 50), [], "un disco");
  mide(circ(50, 50, 50), [circ(50, 50, 30)], "un aro");
  // Al azar, con semilla: 60 planchas con huecos que no se tocan.
  let semilla = 20261207;
  const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let n = 0; n < 60; n++) {
    const huecos = [], cajas = [];
    for (let i = 0; i < 40 && huecos.length < 12; i++) {
      // A la rejilla de 10 mm a propósito: los huecos caen alineados, que es el caso difícil.
      const a = 10 + Math.floor(azar() * 5) * 10, b = 10 + Math.floor(azar() * 4) * 10;
      const x = 10 + Math.floor(azar() * 36) * 10, y = 10 + Math.floor(azar() * 22) * 10;
      if (x + a > 390 || y + b > 240 || cajas.some((c) => x < c[0] + c[2] + 5 && c[0] < x + a + 5 && y < c[1] + c[3] + 5 && c[1] < y + b + 5)) continue;
      cajas.push([x, y, a, b]);
      huecos.push(azar() < 0.3 && a === b ? circ(x + a / 2, y + b / 2, a / 2) : rect(x, y, a, b));
    }
    mide(rect(0, 0, 400, 250), huecos, `plancha al azar ${n} (${huecos.length} huecos)`);
  }

  // Un «hueco» pegado al borde no es un hueco: es una muesca. No se puede triangular ni cortar, y se deja fuera.
  const borde = G.leerContorno(rect(0, 0, 200, 150));
  cerca(G.separacion(G.leerContorno(rect(20, 30, 40, 15)), borde), 20, 1e-9, "separación: lo más cerca que un hueco llega del borde");
  cerca(G.separacion(G.leerContorno(rect(0, 30, 40, 15)), borde), 0, 1e-9, "separación: un hueco pegado al borde da cero");
  ok(G.separacion(G.leerContorno(rect(-10, 30, 40, 15)), borde) === 0, "separación: uno que cruza el borde da cero");
  ok(G.huecoDentro(G.leerContorno(rect(20, 30, 40, 15)), borde), "un hueco adentro es un hueco");
  ok(!G.huecoDentro(G.leerContorno(rect(0, 30, 40, 15)), borde), "uno pegado al borde no");
  ok(!G.huecoDentro(G.leerContorno(rect(300, 30, 40, 15)), borde), "uno afuera tampoco");
  const pegado = G.triangular(borde, [G.leerContorno(rect(0, 30, 40, 15)), G.leerContorno(rect(80, 60, 40, 15))]);
  cerca(areaTri(pegado.puntos, pegado.triangulos), 200 * 150 - 40 * 15, 1e-6, "el hueco pegado al borde se deja fuera y el otro se respeta");
  ok(cerrada(G.extruir({ contorno: rect(0, 0, 200, 150), huecos: [rect(0, 30, 40, 15), rect(80, 60, 40, 15)], grueso: 15 })) === 0,
    "y la pieza igual queda cerrada: no aparece un hoyo en la cara");
}

console.log("Desplazar");
{
  const p = G.leerContorno(CUADRADO);
  for (const d of [-1, -3, -10]) {
    const q = G.desplazar(p.slice(), d);
    const esperada = (100 + 2 * d) ** 2;
    cerca(G.area(q), esperada, Math.abs(esperada) * 0.02 + 1, `cuadrado desplazado ${d} mm`);
    ok(!seCruza(q), `el cuadrado desplazado ${d} mm no se cruza consigo mismo`);
  }
  const fuera = G.desplazar(p.slice(), 5);
  ok(G.area(fuera) > G.area(p), "desplazar hacia afuera agranda");

  const c = G.leerContorno(CIRCULO);
  const cd = G.desplazar(c.slice(), -5);
  cerca(G.area(cd), Math.PI * 45 * 45, Math.PI * 2025 * 0.01, "círculo desplazado 5 mm hacia adentro");
  ok(!seCruza(cd), "el círculo desplazado no se cruza");

  // Una esquina aguda: lo que importa es que no explote ni deje el contorno cruzado.
  const punta = G.leerContorno([["M", 0, 0], ["L", 100, 2], ["L", 100, 0], ["L", 0, -2], ["Z"]]);
  const pd = G.desplazar(punta.slice(), -0.5);
  ok(pd.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])), "la esquina aguda no da infinitos");
}

console.log("Dentro");
{
  const p = G.leerContorno(CUADRADO);
  ok(G.dentro([50, 50], p), "el centro está dentro");
  ok(!G.dentro([150, 50], p), "un punto de afuera está afuera");
  ok(!G.dentro([-1, -1], p), "otro punto de afuera está afuera");
  const c = G.leerContorno(CIRCULO);
  ok(G.dentro([50, 50], c), "el centro del círculo está dentro");
  ok(!G.dentro([5, 5], c), "la esquina de la caja del círculo está afuera");
}

console.log("Extruir");
{
  const v = G.extruir({ contorno: CUADRADO, grueso: 15 });
  ok(v.length % G.POR_VERTICE === 0, `los vértices vienen de a ${G.POR_VERTICE}: ${v.length}`);
  ok(v.length > 0, "la extrusión da vértices");
  ok(Array.prototype.every.call(v, Number.isFinite), "ningún vértice es NaN ni infinito");
  const n = v.length / G.POR_VERTICE;
  // 4 paredes × 6 + 2 triángulos de cada cara × 3 × 2 caras = 24 + 12
  ok(n === 36, `el cuadrado extruido son 36 vértices, dio ${n}`);
  let zmin = Infinity, zmax = -Infinity, arriba = 0, abajo = 0, canto = 0;
  for (let i = 0; i < n; i++) {
    const z = v[i * 7 + 2], cara = v[i * 7 + 6];
    zmin = Math.min(zmin, z);
    zmax = Math.max(zmax, z);
    if (cara === 1) arriba++;
    else if (cara === -1) abajo++;
    else canto++;
  }
  ok(zmin === 0 && zmax === 15, `el grueso va de 0 a 15: ${zmin}–${zmax}`);
  ok(arriba === abajo, `las dos caras tienen los mismos vértices: ${arriba} arriba, ${abajo} abajo`);
  ok(canto === 24, `las paredes son 24 vértices, dio ${canto}`);

  const conHueco = G.extruir({
    contorno: CUADRADO, grueso: 15,
    huecos: [[["M", 40, 40], ["L", 60, 40], ["L", 60, 60], ["L", 40, 60], ["Z"]]],
  });
  ok(conHueco.length > v.length, "con hueco hay más vértices (la pared del agujero)");
  ok(Array.prototype.every.call(conHueco, Number.isFinite), "la pieza con hueco no da NaN");

  // Las normales siempre son unitarias: si no, la luz queda mal.
  for (let i = 0; i < conHueco.length / 7; i++) {
    const l = Math.hypot(conHueco[i * 7 + 3], conHueco[i * 7 + 4], conHueco[i * 7 + 5]);
    ok(Math.abs(l - 1) < 1e-6, `normal no unitaria en el vértice ${i}: ${l}`);
  }

  ok(G.extruir({ contorno: [["M", 0, 0], ["Z"]], grueso: 15 }).length === 0, "un contorno sin área no da malla");
}

console.log("Piezas grandes");
{
  const t0 = Date.now();
  const puntos = [["M", 0, 0]];
  for (let i = 1; i < 600; i++) puntos.push(["L", Math.cos((i / 600) * Math.PI * 2) * 400 + 400, Math.sin((i / 600) * Math.PI * 2) * 400 + 400]);
  puntos.push(["Z"]);
  const p = G.leerContorno(puntos);
  const r = G.triangular(p, []);
  const ms = Date.now() - t0;
  ok(r.triangulos.length > 0, "una pieza de 600 puntos se triangula");
  ok(ms < 3000, `una pieza de 600 puntos tarda menos de 3 s: ${ms} ms`);
  console.log(`  (600 puntos en ${ms} ms)`);

  // Con miles de puntos, G.separacion y G.huecoDentro miran solo los tramos que pueden cambiar la respuesta (un árbol de
  // cajas). La respuesta tiene que ser la misma, número por número, que comparando todos los tramos con todos: polígonos
  // densos al azar, que se cruzan, se tocan, quedan uno dentro del otro o lejos, y uno que comparte vértices con el otro.
  let semilla = 20261209;
  const azar = () => { semilla = (semilla * 1664525 + 1013904223) % 4294967296; return semilla / 4294967296; };
  const estrella = (cx, cy, r, n) => {
    const ondas = 2 + Math.floor(azar() * 9), amp = azar() * 0.3, fase = azar() * 6;
    return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, rr = r * (1 + amp * Math.sin(ondas * a + fase)); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
  };
  let distintas = 0, casos = 0;
  for (let k = 0; k < 30; k++) {
    const lejos = [0, 0.5, 1, 2][k % 4];
    const a = estrella(300, 300, 50 + azar() * 150, 100 + Math.floor(azar() * 1500));
    const b = estrella(300 + (azar() - 0.5) * 300 * lejos, 300 + (azar() - 0.5) * 300 * lejos, 20 + azar() * 200, 100 + Math.floor(azar() * 1500));
    const pegado = a.map(([x, y], i) => (i % 7 ? [300 + (x - 300) * 0.9, 300 + (y - 300) * 0.9] : [x, y]));
    for (const [h, c] of [[b, a], [a, b], [pegado, a]]) {
      casos += 2;
      if (G.separacion(h, c) !== G._separacionTodos(h, c)) distintas++;
      if (G.huecoDentro(h, c) !== (h.every((q) => G.dentro(q, c)) && G._separacionTodos(h, c) > G.JUNTA)) distintas++;
    }
  }
  ok(!distintas, `con miles de puntos, separación y hueco adentro dan lo mismo que comparar todo con todo (${distintas} de ${casos} distintas)`);
  // Y el ojo de un aro curvo de más de 5.000 puntos se revisa al instante. Antes, comparando todo con todo, cada vez
  // demoraba más de medio segundo, y la revisión de si se puede armar lo pregunta muchas veces.
  const circ = (rr) => { const q = rr * 0.5523; return [["M", 2 * rr, rr], ["C", 2 * rr, rr + q, rr + q, 2 * rr, rr, 2 * rr], ["C", rr - q, 2 * rr, 0, rr + q, 0, rr], ["C", 0, rr - q, rr - q, 0, rr, 0], ["C", rr + q, 0, 2 * rr, rr - q, 2 * rr, rr], ["Z"]]; };
  const aro = G.leerContorno(circ(160)), ojo = G.leerContorno(circ(120)).map(([x, y]) => [x + 40, y + 40]);
  const t1 = performance.now();
  let siempre = true;
  for (let i = 0; i < 10; i++) siempre = G.huecoDentro(ojo, aro) && siempre;
  const ms2 = performance.now() - t1;
  ok(siempre && aro.length + ojo.length > 5000, `el ojo de un aro curvo es un hueco (${aro.length + ojo.length} puntos)`);
  ok(ms2 < 1500, `y diez veces se saben en menos de 1,5 s: ${Math.round(ms2)} ms`);

  // G.dentroDe(p) es G.dentro con el índice de p: lo que A.sePisan pregunta por cada punto de su rejilla. Tiene que
  // responder lo mismo en cada punto: al azar, en los vértices, a la altura justa de cada vértice (donde el rayo pasa por
  // una punta), en la mitad de cada tramo y sobre los lados horizontales. Y con contornos de cero, uno y dos puntos.
  const peine = [[0, 0], [200, 0], [200, 60]];
  for (let x = 190; x > 0; x -= 10) peine.push([x, (x / 10) % 2 ? 60 : 20], [x - 5, (x / 10) % 2 ? 60 : 20]);
  peine.push([0, 60]);
  let mal = 0, preguntas = 0;
  for (const p of [aro, ojo, estrella(300, 300, 120, 2000), estrella(0, 0, 5, 37), peine, [], [[1, 1]], [[0, 0], [10, 10]]]) {
    const en = G.dentroDe(p), c = p.length ? G.caja(p) : { x: 0, y: 0, ancho: 10, alto: 10 }, qs = [];
    for (let i = 0; i < 400; i++) qs.push([c.x - c.ancho * 0.1 + azar() * c.ancho * 1.2, c.y - c.alto * 0.1 + azar() * c.alto * 1.2]);
    p.forEach(([x, y], i) => {
      const [u, v] = p[(i + 1) % p.length];
      qs.push([x, y], [(x + u) / 2, (y + v) / 2], [c.x + azar() * c.ancho, y], [x - 1e-9, y], [x + 1e-9, y], [x, y + 1e-12]);
    });
    qs.push([NaN, c.y], [c.x, NaN]);
    for (const q of qs) { preguntas++; if (en(q) !== G.dentro(q, p)) mal++; }
  }
  ok(!mal, `G.dentroDe responde lo mismo que G.dentro en cada punto (${mal} de ${preguntas} distintas)`);
}

// ── Varios materiales ────────────────────────────────────────────────────────────────────────────────────────────────────
// G.porMaterial parte la receta en una receta de un solo material por cada uno. Cada pieza queda en una sola parte, con el
// material que dice G.materialDe, y cada copia del ensamble va con su pieza. Con un solo material, la receta va tal cual.
{
  const carpeta = path.join(RAIZ, "recetas");
  for (const archivo of fs.readdirSync(carpeta).filter((f) => f.endsWith(".json")).sort()) {
    const r = JSON.parse(fs.readFileSync(path.join(carpeta, archivo), "utf8"));
    const ms = G.materiales(r), partes = G.porMaterial(r);
    ok(ms[0].clave === "" && ms[0].tipo === r.material.tipo && ms[0].grueso === r.material.grueso, `${r.id}: el primer material es el de arriba, con la clave ""`);
    ok(ms.length === 1 + Object.keys(r.materiales || {}).length, `${r.id}: un material por cada uno de «materiales», más el de arriba`);
    if (ms.length === 1) {
      ok(partes.length === 1 && partes[0].receta === r && !G.variosMateriales(r), `${r.id}: un solo material, la receta va tal cual`);
      continue;
    }
    ok(G.variosMateriales(r), `${r.id}: trae varios materiales`);
    const vistas = partes.flatMap((x) => x.receta.piezas.map((p) => p.id));
    ok(vistas.length === r.piezas.length && new Set(vistas).size === r.piezas.length, `${r.id}: cada pieza va en una sola parte`);
    for (const x of partes) {
      const q = x.receta;
      ok(!q.materiales && !q.armado && !q.extras && q.material.tipo === x.tipo && q.material.grueso === x.grueso,
        `${r.id}/${x.clave || "arriba"}: la parte es una receta de un solo material, el suyo`);
      for (const p of q.piezas) {
        const m = G.materialDe(r, p.id);
        ok(m.clave === x.clave && m.grueso === x.grueso && !("material" in p), `${r.id}/${p.id}: va en la parte de su material`);
      }
      const ids = new Set(q.piezas.map((p) => p.id));
      ok(JSON.stringify(q.ensamble) === JSON.stringify(r.ensamble.filter((e) => ids.has(e.pieza))), `${r.id}/${x.clave || "arriba"}: cada copia va con su pieza`);
    }
    // Una clave que la receta no trae vale como el de arriba: así nada queda sin material.
    ok(G.materialDe(r, { id: "x", material: "no-existe" }).clave === "", `${r.id}: una clave que no está es el material de arriba`);
  }
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones del motor`);
process.exit(fallas ? 1 : 0);
