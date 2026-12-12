// Pruebas del calco (ui/motor/calco.js): de una imagen a contornos que una fresa puede seguir.
// Uso: node pruebas/calco.mjs
//
// No se compara ninguna imagen: se dibujan formas conocidas en una imagen de prueba y se revisan propiedades de lo que vuelve.
//   1. Cada forma vuelve con sus contornos: un círculo es uno, un anillo es uno de afuera y un hueco, dos formas son dos.
//   2. El área que encierra el calco es la de la forma, y sus puntos quedan sobre la orilla de verdad.
//   3. Cada contorno cierra, no se cruza, y los de afuera giran al revés que los huecos.
//   4. Da lo mismo el color: negro sobre blanco, blanco sobre negro y blanco sobre transparente dan el mismo calco.
//   5. Da lo mismo el tamaño de la imagen y el giro de la forma.
//   6. Lo que no es un dibujo no rompe nada, y un calco nunca pasa de sus topes.
// Las formas son inventadas: ningún logo de verdad.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/calco.js"));
const K = globalThis.TallaCalco;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const cerca = (a, b, pct) => Math.abs(a - b) <= (Math.abs(b) * pct) / 100;
let semilla = 20261211;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };

// ── Una imagen de prueba ───────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Una imagen de `w` × `h` con la forma `adentro(x, y)` dibujada con la orilla suavizada (nueve muestras por punto), como
 * la deja un lienzo de verdad. `estilo`: «negro» (negro sobre blanco), «blanco» (blanco sobre negro) o «alfa» (blanco
 * sobre transparente: el caso de un logo claro sin fondo).
 */
function imagen(w, h, adentro, estilo = "negro") {
  const datos = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) if (adentro(x + (sx + 0.5) / 3 - 0.5, y + (sy + 0.5) / 3 - 0.5)) n++;
      const c = n / 9, i = (y * w + x) * 4;
      if (estilo === "alfa") { datos[i] = datos[i + 1] = datos[i + 2] = 255; datos[i + 3] = Math.round(255 * c); }
      else {
        const v = Math.round(255 * (estilo === "negro" ? 1 - c : c));
        datos[i] = datos[i + 1] = datos[i + 2] = v; datos[i + 3] = 255;
      }
    }
  }
  return { ancho: w, alto: h, datos };
}
const disco = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) <= r;
const anillo = (cx, cy, r1, r2) => (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= r1 && d >= r2; };
const caja = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const o = (...fs) => (x, y) => fs.some((f) => f(x, y));
const menos = (a, b) => (x, y) => a(x, y) && !b(x, y);
/** Un polígono como forma (la regla par-impar). */
const poligono = (pts) => (x, y) => {
  let d = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
};
/** Una estrella de `n` puntas con centro (cx, cy), girada `giro` grados. */
const estrella = (cx, cy, R, r, n, giro = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n + (giro * Math.PI) / 180, k = i % 2 ? r : R;
  return [cx + k * Math.cos(a), cy + k * Math.sin(a)];
});
const areaDe = (pts) => Math.abs(K.area(pts));
const cajaDe = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  return { ancho: x1 - x0, alto: y1 - y0 };
};

// ── Lo que tiene que cumplir cualquier calco ───────────────────────────────────────────────────────────────────────────
const seCruzan = (a, b, c, d) => {
  const g = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return g(a, b, c) * g(a, b, d) < 0 && g(c, d, a) * g(c, d, b) < 0;
};
function sano(c, nombre) {
  ok(Array.isArray(c.contornos), `${nombre}: trae sus contornos`);
  ok(c.contornos.length <= K.MAX_CONTORNOS && c.puntos <= K.MAX_PUNTOS, `${nombre}: no pasa de sus topes (${c.contornos.length} contornos, ${c.puntos} puntos)`);
  let puntos = 0;
  for (const [i, cmds] of c.contornos.entries()) {
    const p = K.puntos(cmds);
    puntos += p.length;
    ok(cmds[0][0] === "M" && cmds[cmds.length - 1][0] === "Z" && cmds.slice(1, -1).every((x) => x[0] === "L") && p.length >= 3,
      `${nombre}: el contorno ${i} parte con M, sigue con L y cierra con Z`);
    ok(p.every((q) => Math.abs(q[0]) <= K.LADO / 2 + 0.05 && Math.abs(q[1]) <= K.LADO / 2 + 0.05), `${nombre}: el contorno ${i} queda dentro de la caja`);
    ok(p.every((q) => Math.abs(q[0] * 10 - Math.round(q[0] * 10)) < 1e-6 && Math.abs(q[1] * 10 - Math.round(q[1] * 10)) < 1e-6), `${nombre}: el contorno ${i} va en décimas`);
    let cruces = 0;
    if (p.length <= 400) {
      for (let a = 0; a < p.length; a++) for (let b = a + 2; b < p.length; b++) {
        if (a === 0 && b === p.length - 1) continue;
        if (seCruzan(p[a], p[(a + 1) % p.length], p[b], p[(b + 1) % p.length])) cruces++;
      }
    }
    ok(cruces === 0, `${nombre}: el contorno ${i} no se cruza consigo mismo (${cruces} cruces)`);
  }
  ok(puntos === c.puntos, `${nombre}: dice cuántos puntos trae (${c.puntos} y son ${puntos})`);
  if (c.contornos.length) {
    ok(Math.abs(Math.max(c.ancho, c.alto) - K.LADO) < 0.15, `${nombre}: su lado mayor mide ${K.LADO} (${c.ancho} × ${c.alto})`);
    const todos = c.contornos.flatMap((x) => K.puntos(x)), b = cajaDe(todos);
    ok(Math.abs(b.ancho - c.ancho) < 0.25 && Math.abs(b.alto - c.alto) < 0.25, `${nombre}: la caja que dice es la de sus puntos`);
  }
  ok((K.trazo(c).match(/M/g) || []).length === c.contornos.length, `${nombre}: el trazo para la pantalla trae un lazo por contorno`);
}
const afuera = (c) => c.contornos.map((x) => K.puntos(x)).filter((p) => K.area(p) > 0);
const huecos = (c) => c.contornos.map((x) => K.puntos(x)).filter((p) => K.area(p) < 0);

// ── 1 y 2. Formas conocidas ────────────────────────────────────────────────────────────────────────────────────────────
{
  // Un círculo: un solo contorno, que encierra π/4 de su caja, con todos sus puntos sobre la circunferencia.
  const c = K.calcar(imagen(400, 400, disco(200, 200, 150)));
  sano(c, "círculo");
  ok(c.contornos.length === 1 && afuera(c).length === 1 && !c.islas, `un círculo es un solo contorno, sin islas (${c.contornos.length})`);
  const p = afuera(c)[0] || [];
  ok(cerca(areaDe(p), (Math.PI / 4) * K.LADO * K.LADO, 1), `el círculo encierra π/4 de su caja (${Math.round(areaDe(p))})`);
  const radios = p.map((q) => Math.hypot(q[0], q[1]));
  ok(Math.min(...radios) > 493 && Math.max(...radios) < 503, `los puntos del círculo quedan sobre la circunferencia (de ${Math.min(...radios).toFixed(1)} a ${Math.max(...radios).toFixed(1)})`);
  ok(c.ancho > 999 && c.alto > 995, `la caja de un círculo es cuadrada (${c.ancho} × ${c.alto})`);
  ok(!c.porAlfa && !c.invertido, "negro sobre blanco se calca por lo oscuro");
}
{
  // Un anillo: el de afuera y su hueco, que gira al revés. No se puede calar: el centro se cae.
  const c = K.calcar(imagen(400, 400, anillo(200, 200, 160, 90)));
  sano(c, "anillo");
  ok(afuera(c).length === 1 && huecos(c).length === 1 && c.islas, `un anillo es un contorno de afuera y un hueco (${afuera(c).length} y ${huecos(c).length})`);
  ok(K.area(K.puntos(c.contornos[0])) > 0 && K.area(K.puntos(c.contornos[1])) < 0, "primero va el de afuera (antihorario) y después el hueco (horario)");
  const a = areaDe(afuera(c)[0] || []), h = areaDe(huecos(c)[0] || []);
  ok(cerca(h / a, (90 * 90) / (160 * 160), 2), `el hueco mide lo que le toca frente al de afuera (${(h / a).toFixed(4)})`);
}
{
  // Una estrella: un contorno con sus diez esquinas, del área de la estrella.
  const pts = estrella(200, 200, 170, 70, 5, -90), c = K.calcar(imagen(400, 400, poligono(pts)), { detalle: 5 });
  sano(c, "estrella");
  ok(c.contornos.length === 1 && !c.islas, `una estrella es un solo contorno (${c.contornos.length})`);
  const b = cajaDe(pts), u = K.LADO / Math.max(b.ancho, b.alto);
  ok(cerca(areaDe(afuera(c)[0] || []), areaDe(pts) * u * u, 2), `la estrella encierra su área (${Math.round(areaDe(afuera(c)[0] || []))} y son ${Math.round(areaDe(pts) * u * u)})`);
  ok((afuera(c)[0] || []).length >= 10, "y trae por lo menos sus diez esquinas");
}
{
  // Una letra con hueco (una «O» cuadrada) al lado de una barra (una «I»): dos de afuera y un hueco.
  const forma = o(menos(caja(40, 60, 200, 300), caja(90, 110, 150, 250)), caja(260, 60, 310, 300));
  const c = K.calcar(imagen(360, 360, forma));
  sano(c, "letras");
  ok(afuera(c).length === 2 && huecos(c).length === 1 && c.islas, `una «O» y una «I» son dos contornos de afuera y un hueco (${afuera(c).length} y ${huecos(c).length})`);
  ok(areaDe(afuera(c)[0]) > areaDe(afuera(c)[1]), "los de afuera van del más grande al más chico");
  ok(cerca(areaDe(afuera(c)[1]) / areaDe(afuera(c)[0]), (50 * 240) / (160 * 240), 3), "cada letra con el área que le toca");
  ok(cerca(c.alto / c.ancho, 240 / 270, 1), `la caja guarda la proporción del dibujo (${c.ancho} × ${c.alto})`);
}
{
  // Una forma que toca la orilla de la imagen cierra igual.
  const c = K.calcar(imagen(200, 200, caja(-10, 50, 120, 150)));
  sano(c, "en la orilla");
  ok(c.contornos.length === 1, `una forma cortada por la orilla es un contorno cerrado (${c.contornos.length})`);
}

// ── 4. Da lo mismo el color ────────────────────────────────────────────────────────────────────────────────────────────
{
  const forma = o(anillo(140, 160, 110, 55), poligono(estrella(350, 160, 70, 32, 5, 12)));
  const negro = K.calcar(imagen(440, 320, forma, "negro")), blanco = K.calcar(imagen(440, 320, forma, "blanco")), alfa = K.calcar(imagen(440, 320, forma, "alfa"));
  for (const [nombre, c] of [["negro sobre blanco", negro], ["blanco sobre negro", blanco], ["blanco sobre transparente", alfa]]) {
    sano(c, nombre);
    ok(afuera(c).length === 2 && huecos(c).length === 1, `${nombre}: un anillo y una estrella (${afuera(c).length} de afuera y ${huecos(c).length} hueco)`);
  }
  ok(blanco.invertido && !blanco.porAlfa, "blanco sobre negro: se da cuenta solo de que el dibujo es lo claro");
  ok(alfa.porAlfa, "blanco sobre transparente: se calca por lo que no es transparente");
  const areas = (c) => afuera(c).map(areaDe).reduce((s, a) => s + a, 0);
  ok(cerca(areas(blanco), areas(negro), 0.5) && cerca(areas(alfa), areas(negro), 0.5),
    `los tres encierran lo mismo (${Math.round(areas(negro))}, ${Math.round(areas(blanco))}, ${Math.round(areas(alfa))})`);
  // Con «invertir», el dibujo pasa a ser el fondo: la hoja entera con las formas como huecos.
  const alReves = K.calcar(imagen(440, 320, forma, "negro"), { invertir: true });
  sano(alReves, "invertido");
  ok(afuera(alReves).length >= 1 && huecos(alReves).length === 2 && cerca(alReves.ancho / alReves.alto, 440 / 320, 1.5), "invertido, se calca el fondo: la hoja, con las formas como huecos");
  // El umbral manda: con uno muy bajo, un gris claro deja de ser dibujo.
  const gris = imagen(200, 200, disco(100, 100, 60));
  for (let i = 0; i < gris.datos.length; i += 4) if (gris.datos[i] < 128) gris.datos[i] = gris.datos[i + 1] = gris.datos[i + 2] = 170;
  ok(K.calcar(gris, { umbral: 200 }).contornos.length === 1 && K.calcar(gris, { umbral: 100 }).contornos.length === 0, "el umbral decide desde qué gris algo es dibujo");
}

// ── 5. Da lo mismo el tamaño de la imagen y el giro ────────────────────────────────────────────────────────────────────
{
  const areas = [];
  for (const lado of [120, 240, 640]) {
    const k = lado / 400, c = K.calcar(imagen(lado, lado, poligono(estrella(200 * k, 200 * k, 170 * k, 70 * k, 6, 10))), { detalle: 5 });
    sano(c, `estrella a ${lado} puntos`);
    ok(c.contornos.length === 1, `a ${lado} puntos sigue siendo un contorno`);
    areas.push(areaDe(afuera(c)[0] || []));
  }
  // En una imagen chica las puntas salen romas: la caja se achica más que el área, y por eso el margen es más ancho ahí.
  ok(cerca(areas[0], areas[2], 5) && cerca(areas[1], areas[2], 3), `la misma estrella en una imagen chica o grande encierra lo mismo (${areas.map(Math.round).join(", ")})`);
  const giradas = [0, 17, 45, 90, 133].map((g) => {
    const pts = estrella(200, 200, 150, 75, 5, g), c = K.calcar(imagen(400, 400, poligono(pts)), { detalle: 5 }), b = cajaDe(pts);
    return areaDe(afuera(c)[0] || []) / (K.LADO * K.LADO) * Math.max(b.ancho, b.alto) ** 2;   // en puntos de la imagen
  });
  ok(giradas.every((a) => cerca(a, giradas[0], 2)), `girada, la estrella encierra lo mismo (${giradas.map(Math.round).join(", ")})`);
}

// ── El detalle ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const img = imagen(500, 500, o(disco(250, 250, 200)));
  const puntos = [1, 2, 3, 4, 5].map((d) => K.calcar(img, { detalle: d }).puntos);
  ok(puntos.every((n, i) => i === 0 || n >= puntos[i - 1]) && puntos[4] > puntos[0], `con más detalle hay más puntos (${puntos.join(", ")})`);
  // Con poco detalle el calco se aparta más de la orilla, pero nunca más de lo que dice.
  for (const d of [1, 3, 5]) {
    const c = K.calcar(img, { detalle: d }), p = afuera(c)[0] || [], u = 400 / K.LADO, tope = K.APARTA[d - 1] * (500 / K.LIENZO) + 0.8;
    let peor = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      peor = Math.max(peor, Math.abs(Math.hypot(medio[0], medio[1]) * u - 200), Math.abs(Math.hypot(a[0], a[1]) * u - 200));
    }
    ok(peor <= tope, `detalle ${d}: el calco no se aparta de la orilla más de ${tope.toFixed(2)} puntos (${peor.toFixed(2)})`);
  }
  ok(K.calcar(img, { detalle: 99 }).detalle === 5 && K.calcar(img, { detalle: "x" }).detalle === K.DETALLE[2], "un detalle que no existe se lleva al más cercano o al de fábrica");
}

// ── 6. Lo que no es un dibujo, y los topes ─────────────────────────────────────────────────────────────────────────────
{
  const blanca = imagen(100, 100, () => false), llena = imagen(100, 100, () => true);
  ok(K.calcar(blanca).contornos.length === 0, "una hoja en blanco no tiene nada que calcar");
  sano(K.calcar(blanca), "hoja en blanco");
  ok(K.calcar(llena).contornos.length <= 1, "una hoja de un solo color no rompe nada");
  for (const basura of [null, undefined, {}, { ancho: 10, alto: 10 }, { ancho: 10, alto: 10, datos: new Uint8ClampedArray(8) }, { ancho: 1.5, alto: 3, datos: [] }, "hola", 7]) {
    let c = null;
    try { c = K.calcar(basura); } catch { /* se dice abajo */ }
    ok(c && Array.isArray(c.contornos) && c.contornos.length === 0, `con basura (${JSON.stringify(basura)?.slice(0, 40)}) devuelve un calco vacío`);
  }
  // Una mota suelta no es parte del dibujo.
  const conMota = K.calcar(imagen(400, 400, o(disco(200, 200, 120), disco(30, 30, 1.2))));
  ok(conMota.contornos.length === 1, `una mota de un par de puntos no se calca (${conMota.contornos.length} contornos)`);
  // Una imagen llena de ruido: muchos contornos y muchos puntos. El calco se queda en sus topes.
  // Una mota por casilla de 40 puntos, cada una dentro de la suya: 256 formas que no se tocan.
  const motas = Array.from({ length: 256 }, () => { const r = 4 + azar() * 9; return [r + 1 + azar() * (38 - 2 * r), r + 1 + azar() * (38 - 2 * r), r]; });
  const mota = (x, y) => {
    const i = Math.floor(x / 40), j = Math.floor(y / 40);
    if (i < 0 || j < 0 || i > 15 || j > 15) return false;
    const [cx, cy, r] = motas[j * 16 + i];
    return Math.hypot(x - i * 40 - cx, y - j * 40 - cy) <= r;
  };
  const ruido = K.calcar(imagen(640, 640, mota), { detalle: 5 });
  sano(ruido, "ruido");
  ok(ruido.contornos.length === K.MAX_CONTORNOS, `de muchas formas quedan las ${K.MAX_CONTORNOS} más grandes (${ruido.contornos.length})`);
  // Una forma con una orilla muy larga: los puntos no pasan del tope.
  // Un disco con 320 ondas en la orilla: unos 18 metros de orilla en una imagen de 640 puntos.
  const ondas = (x, y) => Math.hypot(x - 320, y - 320) <= 281 + 19 * Math.cos(320 * Math.atan2(y - 320, x - 320));
  const larga = K.calcar(imagen(640, 640, ondas), { detalle: 5 });
  sano(larga, "orilla larga");
  ok(larga.puntos <= K.MAX_PUNTOS && larga.contornos.length >= 1, `una orilla muy larga se calca con menos detalle para no pasar de ${K.MAX_PUNTOS} puntos (${larga.puntos})`);
  // Demora: una imagen del tamaño más grande se calca en mucho menos de un segundo.
  const grande = imagen(640, 640, o(anillo(320, 320, 300, 200), poligono(estrella(320, 320, 150, 60, 7))));
  const t0 = performance.now();
  K.calcar(grande);
  const ms = performance.now() - t0;
  ok(ms < 1500, `calcar una imagen de 640 × 640 demora poco (${Math.round(ms)} ms)`);
}

// Negro puro sobre blanco puro, sin ningún gris (un logo exportado sin suavizar): cualquier umbral entre los dos separa
// igual de bien. Antes quedaba en 0 y no se calcaba nada.
{
  const dura = (tinta, fondo) => {
    const w = 200, h = 160, datos = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = Math.hypot(x - 100, y - 80) <= 60 && Math.hypot(x - 100, y - 80) >= 25 ? tinta : fondo, k = (y * w + x) * 4;
      datos[k] = datos[k + 1] = datos[k + 2] = v; datos[k + 3] = 255;
    }
    return { ancho: w, alto: h, datos };
  };
  for (const [nombre, tinta, fondo] of [["negro puro sobre blanco puro", 0, 255], ["blanco puro sobre negro puro", 255, 0], ["gris sobre gris", 90, 160]]) {
    const c = K.calcar(dura(tinta, fondo));
    sano(c, nombre);
    ok(c.contornos.length === 2 && c.islas && c.umbral > Math.min(tinta, fondo) && c.umbral < Math.max(tinta, fondo),
      `${nombre}: se calca el anillo, con el umbral entre los dos tonos (${c.contornos.length} contornos, umbral ${c.umbral})`);
    ok(c.invertido === (tinta > fondo), `${nombre}: sabe si el dibujo es lo claro`);
    // «Calca lo otro» da vuelta lo que eligió sola, sea cual sea el fondo: queda la hoja, con el anillo como hueco.
    const otro = K.calcar(dura(tinta, fondo), { invertir: true });
    sano(otro, nombre + ", lo otro");
    ok(otro.invertido === !c.invertido && otro.contornos.length === 3 && Math.abs(otro.ancho - 1000) < 0.2 && Math.abs(otro.alto - 800) < 8,
      `${nombre}: con «calca lo otro» se calca el fondo (${otro.contornos.length} contornos, ${otro.ancho} × ${otro.alto})`);
  }
}

if (fallas) { console.log(`\n${fallas} de ${total} revisiones del calco fallaron`); process.exit(1); }
console.log(`✓ ${total} revisiones del calco`);
