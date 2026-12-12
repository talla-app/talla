// Pruebas del guardia que decide si una receta se puede armar (ui/motor/armable.js), sobre las recetas de recetas/.
// Uso: node pruebas/recetas.mjs
//
// Dos mitades, y la segunda importa más que la primera:
//   1. Las recetas que traemos pasan: `revisar` no encuentra nada.
//   2. Las recetas rotas NO pasan: se rompe cada regla a propósito y se exige que el guardia la vea. Sin esto, un `revisar` que
//      devuelve siempre «todo bien» pasaría la prueba 1 y dejaría entrar cualquier cosa de la IA.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
require(path.join(RAIZ, "ui/motor/geometria.js"));
require(path.join(RAIZ, "ui/motor/cuerpos.js"));      // los extras (una barra, un tubo): sin esto no se puede revisar que pasen
require(path.join(RAIZ, "ui/motor/armable.js"));
const G = globalThis.TallaGeo;
const { revisar, puntoGlobal, texto, sePisan } = globalThis.TallaArmable;
const C = globalThis.TallaCuerpos;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
/** Rompe la receta con `romper` y exige que el guardia se queje de algo que contiene `pista`. */
function rota(r, que, romper, pista) {
  const mala = copia(r);
  romper(mala);
  const problemas = revisar(mala).map(texto);
  const vio = problemas.some((p) => p.includes(pista));
  total++;
  if (!vio) {
    fallas++;
    console.log(`  ✗ ${r.id}: ${que} — el guardia no lo vio (dijo: ${problemas.join(" · ") || "nada"})`);
  }
}

const archivos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort();
ok(archivos.length >= 3, `hay al menos 3 recetas, hay ${archivos.length}`);

for (const f of archivos) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  console.log(r.id);

  // 1. La receta que traemos se arma.
  const problemas = revisar(r).map(texto);
  ok(problemas.length === 0, `${r.id}: ${problemas.join(" · ")}`);

  // Lo que hay dentro, para que se vea en la salida y para elegir qué romper.
  const cortes = r.piezas.reduce((a, p) => a + p.cantidad, 0);
  const huecos = r.piezas.reduce((a, p) => a + (p.huecos || []).length, 0);
  console.log(`  (${r.piezas.length} ${r.piezas.length === 1 ? "forma" : "formas"}, ${cortes} por cortar,`
    + ` ${huecos} ${huecos === 1 ? "hueco" : "huecos"})`);

  // Las medidas que dice la receta son las que da la geometría.
  for (const p of r.piezas) {
    const caja = G.caja(G.leerContorno(p.contorno));
    ok(caja.ancho > 0 && caja.alto > 0, `${r.id}/${p.id}: la pieza no mide nada`);
  }

  // 2. Romperla, una regla a la vez.
  rota(r, "una pieza más grande que la plancha",
    (m) => { m.material.plancha = [50, 50]; }, "no entra en la plancha");

  rota(r, "un contorno que no encierra nada",
    (m) => { m.piezas[0].contorno = [["M", 0, 0], ["L", 10, 0], ["L", 20, 0], ["Z"]]; }, "no encierra nada");

  rota(r, "dos copias en el mismo lugar",
    (m) => { m.ensamble[m.ensamble.length - 1] = { ...m.ensamble[0], pieza: m.ensamble[0].pieza, copia: m.ensamble[0].copia }; },
    "mismo lugar");

  const conHuecos = r.piezas.findIndex((p) => (p.huecos || []).length);
  if (conHuecos >= 0) {
    rota(r, "un hueco fuera de la pieza",
      (m) => { m.piezas[conHuecos].huecos[0] = m.piezas[conHuecos].huecos[0].map((c) => (c[0] === "Z" ? c : [c[0], c[1] + 9000, c[2] + 9000])); },
      "fuera de la pieza");
    if (r.union !== "pegado") {
      rota(r, "una caja que no recibe espiga",
        (m) => { for (const e of m.ensamble) e.pos = [e.pos[0] + 7000, e.pos[1], e.pos[2]]; m.ensamble[0].pos[0] -= 7000; },
        "no recibe ninguna espiga");
    }
  }

  if (r.armado && r.armado.length) {
    rota(r, "un paso mal numerado", (m) => { m.armado[0].paso = 9; }, "numerado");
    rota(r, "un paso que nombra una pieza que no existe",
      (m) => { m.armado[0].piezas = ["no-existe"]; }, "que no existe");
    if (r.piezas.length > 1) {
      rota(r, "una pieza que ningún paso nombra",
        (m) => { for (const a of m.armado) a.piezas = (a.piezas || []).filter((x) => x !== m.piezas[0].id); },
        "dice dónde va");
    }
  }

  // El recorrido de la fresa: el error que dejó la caja con un hoyo en la base y el asiento partido por la mitad. Los huecos
  // decían una cosa y la cajera cortaba otra, y nada lo revisaba.
  const conRuta = r.piezas.findIndex((p) => (p.operaciones || []).some((o) => o.ruta && (o.profundidad || 0) >= r.material.grueso));
  if (conRuta >= 0) {
    rota(r, "una cajera que atraviesa y salta de un hueco al otro", (m) => {
      const p = m.piezas[conRuta];
      const o = p.operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      const a = G.caja(G.leerContorno(p.huecos[0])), b = G.caja(G.leerContorno(p.huecos[p.huecos.length - 1]));
      o.ruta = [[a.x + a.ancho / 2, a.y + a.alto / 2], [b.x + b.ancho / 2, b.y + b.alto / 2]];
    }, "los une");
    rota(r, "una cajera que atraviesa fuera de todo hueco", (m) => {
      const o = m.piezas[conRuta].operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      o.ruta = [[-500, -500], [-490, -500]];
    }, "corta el macizo");
    rota(r, "una cajera que no atraviesa pero se sale de la pieza", (m) => {
      const o = m.piezas[conRuta].operaciones.find((x) => x.ruta && x.profundidad >= m.material.grueso);
      o.profundidad = 1.0;
      o.ruta = [[-500, -500], [-490, -500]];
    }, "sale del borde");
  }

  // 3. Un hueco es un hoyo CERRADO dentro de la pieza. Uno pegado al borde es una muesca: no sujeta nada hacia afuera, no se
  //    puede cortar como hueco y rompía la cara de la pieza en el 3D (la base de la caja salía con un hoyo triangular).
  const conHueco = r.piezas.findIndex((p) => (p.huecos || []).length);
  if (conHueco >= 0) {
    rota(r, "un hueco corrido hasta tocar el borde", (m) => {
      const p = m.piezas[conHueco], c = G.caja(G.leerContorno(p.contorno)), h = G.caja(G.leerContorno(p.huecos[0]));
      p.huecos[0] = p.huecos[0].map((k) => (k.length > 2 ? [k[0], ...k.slice(1, -2), k[k.length - 2] - (h.x - c.x), k[k.length - 1]] : k));
    }, "toca el borde");
  }
  // La cara de cada pieza se arma entera: el área de los triángulos es la del contorno menos la de sus huecos. Si la
  // triangulación se enreda con un hueco, sobra o falta un triángulo, y eso es justo el hoyo que se veía.
  for (const p of r.piezas) {
    const pts = G.leerContorno(p.contorno), hs = (p.huecos || []).map((h) => G.leerContorno(h));
    const { puntos, triangulos: tri } = G.triangular(pts, hs);
    let area = 0;
    for (let i = 0; i + 2 < tri.length; i += 3) {
      const [a, b, c] = [puntos[tri[i]], puntos[tri[i + 1]], puntos[tri[i + 2]]];
      area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    }
    const debe = Math.abs(G.area(pts)) - hs.reduce((t, h) => t + Math.abs(G.area(h)), 0);
    ok(Math.abs(area - debe) < debe * 1e-6 + 1e-6, `${r.id}/${p.id}: la cara triangulada mide ${area.toFixed(1)} mm² y tenía que medir ${debe.toFixed(1)}`);
    ok(hs.every((h) => G.huecoDentro(h, pts)), `${r.id}/${p.id}: todos sus huecos quedan dentro, sin tocar el borde`);
  }

  // 4. Ninguna pieza ocupa el lugar de otra. Una espiga en su caja no cuenta (la caja es un vacío); un lado que atraviesa al
  //    vecino, sí. En estas recetas todos los encajes atraviesan la plancha, así que cualquier cruce es un error del diseño.
  const pisan = sePisan(r);
  ok(pisan.length === 0, `${r.id}: se atraviesan ${pisan.map((x) => `«${x.a}» y «${x.b}» (${x.puntos} puntos)`).join(", ")}`);
}

// La caja: los lados se traban entre sí. En cada esquina hay una columna de 15 × 15 mm que es de los dos lados a la vez, y
// se la reparten por dedos. Lo que se mide es que cada punto de esa columna sea de UN lado: ni vacío (un dedo que falta) ni
// de los dos (dos dedos en el mismo lugar). Antes los lados solo se tocaban: nada los unía y la columna era de uno solo.
{
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", "caja-sin-tornillos.json"), "utf8"));
  const lados = C.de(r).filter((c) => c.id.startsWith("lado-"));
  ok(lados.length === 4, "la caja tiene cuatro lados");
  const cajas = lados.map((c) => C.caja(c));
  const min = [0, 1, 2].map((i) => Math.min(...cajas.map((k) => k.min[i]))), max = [0, 1, 2].map((i) => Math.max(...cajas.map((k) => k.max[i])));
  const g = r.material.grueso, alto = r.parametros.alto;
  ok(Math.abs(max[2] - min[2] - alto - g) < 1e-6, "los cuatro lados miden el alto de la caja más la lengüeta que entra en la base");
  min[2] = max[2] - alto;      // la esquina se mira de la base hacia arriba: abajo están las lengüetas, que no llegan a la esquina
  const esquinas = [[min[0], min[1]], [max[0] - g, min[1]], [min[0], max[1] - g], [max[0] - g, max[1] - g]];
  const cuenta = (ls) => {
    let vacios = 0, dobles = 0, puntos = 0, deLargo = 0, deCorto = 0;
    for (const [ex, ey] of esquinas) {
      for (let z = min[2] + 0.9; z < max[2]; z += 1.7) {
        for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) {
          const q = [ex + g * dx, ey + g * dy, z];
          const quien = ls.filter((c) => C.contiene(c, q));
          puntos++;
          if (!quien.length) vacios++;
          if (quien.length > 1) dobles++;
          if (quien.length === 1) quien[0].id === "lado-largo" ? deLargo++ : deCorto++;
        }
      }
    }
    return { vacios, dobles, puntos, deLargo, deCorto };
  };
  const esq = cuenta(lados);
  ok(esq.vacios === 0, `en las esquinas de la caja no queda nada vacío (${esq.vacios} de ${esq.puntos} puntos)`);
  ok(esq.dobles === 0, `y ningún punto es de dos lados a la vez (${esq.dobles} de ${esq.puntos})`);
  ok(esq.deLargo > esq.puntos * 0.3 && esq.deCorto > esq.puntos * 0.3,
    `los dos lados se reparten la esquina: se traban (${esq.deLargo} del largo, ${esq.deCorto} del corto)`);
  // Y el guardia muerde: con un lado corto corrido un dedo hacia arriba, sus dedos caen sobre los del largo.
  const corrida = copia(r);
  corrida.ensamble.find((e) => e.pieza === "lado-corto").pos[2] += alto / 5;
  ok(sePisan(corrida).some((x) => [x.a, x.b].includes("lado-corto")), "un lado con los dedos corridos se nota: atraviesa al vecino");
  ok(cuenta(C.de(corrida).filter((c) => c.id.startsWith("lado-"))).vacios > 0, "y deja dedos sin llenar");
  // El armado sigue a los dedos: entran de lado, así que el marco se arma antes de bajarlo a la base.
  const orden = r.armado.filter((a) => a.piezas).map((a) => a.piezas.join("+"));
  ok(orden.indexOf("base") > orden.findIndex((x) => x.includes("lado-largo") && x.includes("lado-corto")),
    "el armado junta primero los cuatro lados y después baja el marco a la base");
  // Entre dedo y dedo el contorno tiene esquinas hacia adentro donde entra un dedo cuadrado: el corte declara su alivio.
  for (const id of ["lado-largo", "lado-corto"]) {
    const o = r.piezas.find((p) => p.id === id).operaciones.find((x) => x.tipo === "contorno");
    ok(o.alivio === "hueso-de-perro", `${id}: el contorno con dedos lleva alivio en las esquinas hacia adentro`);
  }
}

// Cajas y aberturas. Una caja es un encaje y tiene que recibir su espiga. El ojo de un aro, una ventana o una manilla son
// aberturas: parte de la forma, sin nadie que les llegue. Se prueba sobre el asiento del banco, que tiene el medio libre.
{
  const banco = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", "banco-nordico.json"), "utf8"));
  const A = globalThis.TallaArmable, grueso = banco.material.grueso, n = banco.piezas[0].huecos.length;
  const circulo = (cx, cy, r) => [["M", cx - r, cy], ["A", r, r, 0, 0, 1, cx + r, cy], ["A", r, r, 0, 0, 1, cx - r, cy], ["Z"]];
  const rombo = (cx, cy, r) => [["M", cx + r, cy], ["L", cx, cy + r], ["L", cx - r, cy], ["L", cx, cy - r], ["Z"]];
  const rect = (x, y, a, b) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
  const con = (f) => { const m = copia(banco); f(m.piezas[0]); return { m, dice: revisar(m).map(texto) }; };
  console.log("cajas y aberturas");

  let v = con((p) => p.huecos.push(circulo(430, 150, 50)));
  ok(v.dice.length === 0, `un ojo redondo sin operación es una abertura y no espera espiga (dijo: ${v.dice.join(" · ")})`);
  ok(!A.esCaja(v.m.piezas[0], n, grueso) && A.esCaja(v.m.piezas[0], 0, grueso), "el ojo es abertura; la caja de siempre sigue siendo caja");

  v = con((p) => { p.huecos.push(circulo(430, 150, 50)); p.operaciones.unshift({ ...p.operaciones[0], ruta: [[420, 150], [440, 150]] }); });
  ok(v.dice.some((x) => x.includes(`la caja ${n + 1} no recibe`)), `el mismo ojo con su cajera es una caja, y nadie le llega (dijo: ${v.dice.join(" · ")})`);

  v = con((p) => p.huecos.push(rect(400, 150 - grueso / 2, 60, grueso)));
  ok(v.dice.some((x) => x.includes(`la caja ${n + 1} no recibe`)), `un hueco del ancho del material tiene forma de caja aunque no traiga operación (dijo: ${v.dice.join(" · ")})`);
  const g2 = grueso / 2 / Math.SQRT2, l2 = 30 / Math.SQRT2;      // la misma caja, girada 45°: su rectángulo ya no mide el grueso
  v = con((p) => p.huecos.push([["M", 430 - l2 - g2, 150 - l2 + g2], ["L", 430 - l2 + g2, 150 - l2 - g2], ["L", 430 + l2 + g2, 150 + l2 - g2], ["L", 430 + l2 - g2, 150 + l2 + g2], ["Z"]]));
  ok(v.dice.some((x) => x.includes(`la caja ${n + 1} no recibe`)), `y girada también: se mide lo angosto de verdad, no su rectángulo (dijo: ${v.dice.join(" · ")})`);

  // Dos huecos se pisan por su forma, no por el rectángulo que los envuelve.
  v = con((p) => { p.huecos.push(circulo(430, 150, 50)); p.huecos.push(rombo(472, 192, 6)); });
  ok(v.dice.length === 0, `un hueco chico en la esquina vacía del rectángulo de un ojo redondo no lo pisa (dijo: ${v.dice.join(" · ")})`);
  v = con((p) => { p.huecos.push(circulo(430, 150, 50)); p.huecos.push(rombo(465, 185, 6)); });
  ok(v.dice.some((x) => x.includes(`los huecos ${n + 1} y ${n + 2} se pisan`)), `si de verdad cruza el borde del ojo, se pisan (dijo: ${v.dice.join(" · ")})`);
  v = con((p) => { p.huecos.push(circulo(430, 150, 50)); p.huecos.push(rect(420, 140, 20, 20)); });
  ok(v.dice.some((x) => x.includes(`los huecos ${n + 1} y ${n + 2} se pisan`)), `un hueco entero adentro de otro también (dijo: ${v.dice.join(" · ")})`);
}

// Piezas que se pisan, con curvas densas. A.sePisan pregunta por decenas de miles de puntos contra contornos de miles de
// puntos. Lo acelera el índice de cada contorno (G.dentroDe) y el giro de cada cuerpo calculado una vez (C.aGlobal). La
// respuesta tiene que ser la de la cuenta de siempre (G.dentro y la fórmula de C.puntoGlobal): pregunta por pregunta, y en
// cada par con sus puntos. La lámpara de la prueba lleva tres aros dibujados con curvas y ocho aletas que los atraviesan
// sin ranura, a propósito, para que haya pares que contar. Con la cuenta de siempre demoraba más de medio segundo cada
// vez, y la etapa de los encajes lo pregunta dos veces.
{
  const curvas = (cx, cy, rr) => {
    const k = rr * 0.5523;
    return [["M", cx + rr, cy], ["C", cx + rr, cy + k, cx + k, cy + rr, cx, cy + rr], ["C", cx - k, cy + rr, cx - rr, cy + k, cx - rr, cy],
      ["C", cx - rr, cy - k, cx - k, cy - rr, cx, cy - rr], ["C", cx + k, cy - rr, cx + rr, cy - k, cx + rr, cy], ["Z"]];
  };
  const aro = (id, rr, ojo) => ({ id, cantidad: 1, contorno: curvas(rr, rr, rr), huecos: [curvas(rr, rr, ojo)], operaciones: [] });
  const lampara = {
    formato: 2, id: "lampara-de-aros", categoria: "lampara-colgante", union: "encaje-a-presion",
    material: { tipo: "acrilico", grueso: 3, plancha: [600, 900] },
    piezas: [aro("aro-grande", 160, 120), aro("aro-medio", 130, 90), aro("aro-chico", 110, 60),
      { id: "aleta", cantidad: 8, contorno: [["M", 0, 0], ["L", 70, 0], ["C", 70, 80, 40, 140, 70, 220], ["L", 0, 220], ["Z"]], huecos: [], operaciones: [] }],
    ensamble: [{ pieza: "aro-grande", copia: 0, pos: [-160, -160, 100], rot: [0, 0, 0] }, { pieza: "aro-medio", copia: 0, pos: [-130, -130, 30], rot: [0, 0, 0] },
      { pieza: "aro-chico", copia: 0, pos: [-110, -110, 180], rot: [0, 0, 0] },
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const giro = 22.5 + 45 * i, t = (giro * Math.PI) / 180;
        return { pieza: "aleta", copia: i, pos: [60 * Math.cos(t), 60 * Math.sin(t), 0], rot: [90, 0, giro] };
      })],
  };
  const rad = (g) => (g * Math.PI) / 180;
  const deSiempre = (p, z, pos, rot) => {      // la cuenta de C.puntoGlobal, escrita aquí otra vez
    const [rx, ry, rz] = (rot || [0, 0, 0]).map(rad);
    let [x, y, w] = [p[0], p[1], z];
    let t = y * Math.cos(rx) - w * Math.sin(rx);
    w = y * Math.sin(rx) + w * Math.cos(rx);
    y = t;
    t = x * Math.cos(ry) + w * Math.sin(ry);
    w = -x * Math.sin(ry) + w * Math.cos(ry);
    x = t;
    t = x * Math.cos(rz) - y * Math.sin(rz);
    y = x * Math.sin(rz) + y * Math.cos(rz);
    x = t;
    return [x + pos[0], y + pos[1], w + pos[2]];
  };
  // «lenta»: la cuenta de siempre en lugar de la rápida. «vigilada»: la rápida, y cada respuesta se compara con la lenta.
  const rapida = { dentroDe: G.dentroDe, aGlobal: C.aGlobal };
  let preguntas = 0, distintas = 0;
  const con = (modo, f) => {
    if (modo === "lenta") {
      G.dentroDe = (p) => (q) => G.dentro(q, p);
      C.aGlobal = (pos, rot) => (p, z) => deSiempre(p, z, pos, rot);
    } else {
      G.dentroDe = (p) => { const en = rapida.dentroDe(p); return (q) => { preguntas++; const r = en(q); if (r !== G.dentro(q, p)) distintas++; return r; }; };
      C.aGlobal = (pos, rot) => {
        const g = rapida.aGlobal(pos, rot);
        return (p, z) => { preguntas++; const r = g(p, z), v = deSiempre(p, z, pos, rot); if (!r.every((x, i) => Object.is(x, v[i]))) distintas++; return r; };
      };
    }
    try { return f(); } finally { G.dentroDe = rapida.dentroDe; C.aGlobal = rapida.aGlobal; }
  };
  const corrida = copia(lampara);                   // la misma lámpara con dos aletas corridas: otros pares, otras cuentas
  corrida.ensamble[3].pos[2] += 40; corrida.ensamble[6].rot = [75, 10, 180];
  const casos = [lampara, corrida, ...archivos.map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")))];
  for (const r of casos) {
    const ahora = JSON.stringify(sePisan(r)), antes = con("lenta", () => JSON.stringify(sePisan(r)));
    ok(ahora === antes && con("vigilada", () => JSON.stringify(sePisan(r))) === antes,
      `${r.id}: las piezas que se pisan, y sus puntos, son las mismas que con la cuenta de siempre (${ahora} contra ${antes})`);
  }
  ok(!distintas && preguntas > 100000, `cada pregunta responde lo mismo que con la cuenta de siempre (${distintas} de ${preguntas} distintas)`);
  const pisan = sePisan(lampara);
  ok(pisan.length === 16 && pisan.every((x) => x.b === "aleta" && x.puntos >= 3), `en la lámpara, cada aleta atraviesa dos aros (${JSON.stringify(pisan)})`);
  const t0 = performance.now();
  for (let i = 0; i < 10; i++) sePisan(lampara);
  const ms = performance.now() - t0;
  ok(ms < 3000, `diez veces la lámpara de aros curvos se mira en menos de 3 s (demoró ${Math.round(ms)} ms; con la cuenta de siempre, de 6 a 8 s)`);
}

// El guardia no se cae con basura.
for (const basura of [null, {}, [], "hola", { material: {} }, { material: { grueso: 10, plancha: [100, 100] }, piezas: [], ensamble: [] }]) {
  const p = revisar(basura);
  ok(Array.isArray(p) && p.length > 0, `con basura (${JSON.stringify(basura)}) el guardia debería quejarse`);
}

// La transformación del ensamble es la misma que usa el visor: un punto sin giro ni traslado se queda donde está.
const q = puntoGlobal([10, 20], 5, [0, 0, 0], [0, 0, 0]);
ok(Math.abs(q[0] - 10) < 1e-9 && Math.abs(q[1] - 20) < 1e-9 && Math.abs(q[2] - 5) < 1e-9, "puntoGlobal sin giro mueve el punto");

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de las recetas`);
process.exit(fallas ? 1 : 0);
