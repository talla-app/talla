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
// 7) nada de esto cambia si el contorno viene con puntos repetidos o con el cierre explícito.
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
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones del motor`);
process.exit(fallas ? 1 : 0);
