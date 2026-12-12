// Pruebas de la capa creativa (ui/motor/adornos.js): los calados y grabados que se le ponen a una pieza.
// Uso: node pruebas/adornos.mjs
//
// Un adorno es lo único de una receta que no sirve para armar nada, así que nada de lo que ya se revisaba lo miraba. Cuatro
// mitades:
//   1. Cada motivo se dibuja, a su medida de verdad, cerrado y sin cruzarse, y se distingue de los demás.
//   2. La fresa: lo que «sale» de una forma se compara con casos que se pueden sacar a mano (un círculo, una ranura, un
//      cuadrado), y el tamaño mínimo de cada motivo de verdad es el borde entre salir y no salir.
//   3. Lo que está mal puesto se rechaza: fuera de la pieza, pegado al borde, sobre un encaje, sobre una ranura, uno encima
//      de otro, uno dentro de un calado, un grabado que atraviesa, un dibujo que se cruza. Sin esta mitad, un `revisar` que
//      devuelve siempre «todo bien» pasaría las otras.
//   4. Lo que se pone solo queda bien: cada arreglo, en cada pieza de cada receta, a su tamaño máximo, pasa la revisión. Y el
//      resto de Talla se entera: el 3D lo ve como hueco, el plano lo dibuja, la lista lo cuenta y el tablero pierde madera.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "plano", "lista"]) require(path.join(RAIZ, `ui/motor/${m}.js`));
const G = globalThis.TallaGeo, C = globalThis.TallaCuerpos, Ad = globalThis.TallaAdornos, R = globalThis.TallaResiste,
  L = globalThis.TallaLista, P = globalThis.TallaPlano, A = globalThis.TallaArmable;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const cerca = (a, b, tol) => Math.abs(a - b) <= tol;
const copia = (r) => JSON.parse(JSON.stringify(r));
const texto = (p) => L.texto(p);
const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")));
const MOTIVOS = Object.keys(Ad.MOTIVOS).filter((m) => m !== "libre");

function seCruza(p) {
  const cruz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 2; j < p.length; j++) {
      if (i === 0 && j === p.length - 1) continue;
      const a = p[i], b = p[(i + 1) % p.length], c = p[j], d = p[(j + 1) % p.length];
      if (cruz(a, b, c) * cruz(a, b, d) < 0 && cruz(c, d, a) * cruz(c, d, b) < 0) return true;
    }
  }
  return false;
}

// ── 1. Los motivos ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const firmas = new Map();
for (const m of MOTIVOS) {
  const info = Ad.MOTIVOS[m];
  const enes = info.n ? [info.n[0], info.n[2], info.n[1]] : [undefined];
  for (const n of enes) {
    const f = Ad.forma(m, n), cual = `${m}${n ? " de " + n : ""}`;
    ok(f && f.length >= 3, `${cual}: no se dibuja`);
    if (!f) continue;
    ok(f.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])), `${cual}: trae números que no son números`);
    const radio = Math.max(...f.map((q) => Math.hypot(q[0], q[1])));
    ok(cerca(radio, 1, 1e-6), `${cual}: no llena su círculo (radio ${radio})`);
    ok(G.area(f) > 0.3, `${cual}: no encierra área o va al revés (${G.area(f)})`);
    ok(!seCruza(f), `${cual}: el dibujo se cruza consigo mismo`);
    firmas.set(cual, `${f.length}:${G.area(f).toFixed(4)}:${G.perimetro(f).toFixed(4)}`);
  }
  // A su medida de verdad: 40 mm son 40 mm, esté donde esté y girado como sea.
  for (const giro of [0, 37, 180]) {
    const p = Ad.puntos({ motivo: m, modo: "calado", x: 120, y: -45, tamano: 40, giro });
    const lejos = Math.max(...p.map((q) => Math.hypot(q[0] - 120, q[1] + 45)));
    ok(cerca(lejos, 20, 1e-6), `${m} de 40 mm girado ${giro}°: mide ${lejos * 2}`);
    ok(cerca(G.area(p), G.area(Ad.forma(m)) * 400, 1e-6), `${m}: el área cambia al girarlo`);
  }
  // Con otro `n` es otra forma; con un `n` fuera de rango vuelve al de fábrica en vez de inventar.
  if (info.n) {
    ok(Ad.forma(m, info.n[0]) !== Ad.forma(m, info.n[1]), `${m}: no cambia con el número de puntas`);
    ok(Ad.forma(m, 999) === Ad.forma(m, info.n[2]) && Ad.forma(m, 2.5) === Ad.forma(m, info.n[2]), `${m}: un número raro no vuelve al de fábrica`);
  }
}
ok(new Set(firmas.values()).size === firmas.size, "dos motivos se dibujan igual");
ok(Ad.puntos({ motivo: "dragon", x: 0, y: 0, tamano: 40 }).length === 0, "un motivo que no existe se dibuja");
ok(Ad.puntos({ motivo: "flor", x: NaN, y: 0, tamano: 40 }).length === 0 && Ad.puntos(null).length === 0, "un adorno sin números se dibuja");
const libre = { motivo: "libre", modo: "calado", contorno: [["M", 10, 10], ["L", 10, 50], ["L", 60, 50], ["L", 60, 10], ["Z"]] };
ok(cerca(G.area(Ad.puntos(libre)), 2000, 1e-6), "una forma libre no sale a su medida, o no queda antihoraria");

// ── 2. La fresa ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const circulo = (d) => Ad.puntos({ motivo: "circulo", modo: "calado", x: 0, y: 0, tamano: d });
const rect = (a, b) => [[0, 0], [a, 0], [a, b], [0, b]];
ok(Ad.corte(circulo(40), 6).entra && Ad.corte(circulo(40), 6).sale > 0.99 && Ad.corte(circulo(40), 6).pierde < 0.5, "a un círculo de 40 la fresa de 6 no lo saca entero");
ok(!Ad.corte(circulo(5), 6).entra, "la fresa de 6 entra en un círculo de 5");
ok(!Ad.corte(rect(4, 60), 6).entra, "la fresa de 6 entra en una ranura de 4");
ok(Ad.corte(rect(8, 60), 6).entra, "la fresa de 6 no entra en una ranura de 8");
// En la esquina de un cuadrado la fresa deja sin cortar r·(√2 − 1): con una de 12 son 2,5 mm. La grilla mide de a 1,5.
const esquina = Ad.corte(rect(60, 60), 12).pierde;
ok(esquina > 0.5 && esquina < 4, `la esquina de un cuadrado con fresa de 12 pierde ${esquina} mm (a mano: 2,5)`);
for (const m of MOTIVOS) {
  let antes = 2;
  for (const d of [1, 3, 6, 12, 24]) {
    const s = Ad.corte(Ad.puntos({ motivo: m, modo: "calado", x: 0, y: 0, tamano: 60 }), d).sale;
    ok(s <= antes + 0.02, `${m}: con una fresa más gruesa sale más (${d} mm: ${s}, antes ${antes})`);
    antes = s;
  }
  for (const d of [3, 6]) {
    const min = Ad.minimo(m, undefined, d);
    ok(min >= Ad.TAMANO[0] && min <= Ad.TAMANO[1], `${m}: el mínimo con fresa de ${d} es ${min}`);
    ok(Ad.fiel(Ad.puntos({ motivo: m, modo: "calado", x: 0, y: 0, tamano: min }), d) || min === Ad.TAMANO[0], `${m} de ${min} mm con fresa de ${d}: es el mínimo y no sale`);
    if (min > 12) ok(!Ad.fiel(Ad.puntos({ motivo: m, modo: "calado", x: 0, y: 0, tamano: min * 0.6 }), d), `${m} de ${min * 0.6} mm con fresa de ${d}: es bastante menos que el mínimo y sale`);
  }
  ok(Ad.minimo(m, undefined, 6) >= Ad.minimo(m, undefined, 3), `${m}: con la fresa más gruesa el mínimo es más chico`);
}
ok(Ad.minimo("estrella", 5, 6) > Ad.minimo("circulo", undefined, 6) * 3, "una estrella no pide bastante más tamaño que un círculo");

// ── 3. Lo que está mal puesto se rechaza ───────────────────────────────────────────────────────────────────────────────────
// Un tablero de 400 × 200 de MDF de 15, con un encaje (un hueco de 15 × 60) y una ranura ciega.
const tablero = {
  formato: 2, id: "tablero", categoria: "repisa", nombre: { es: "Tablero" }, material: { tipo: "mdf", grueso: 15, plancha: [1220, 2440] },
  union: "caja-y-espiga",
  piezas: [{ id: "tabla", cantidad: 1,
    contorno: [["M", 0, 0], ["L", 400, 0], ["L", 400, 200], ["L", 0, 200], ["Z"]],
    huecos: [[["M", 40, 70], ["L", 55, 70], ["L", 55, 130], ["L", 40, 130], ["Z"]]],
    operaciones: [
      { tipo: "cajera", fresa: "espiral-arriba-6", profundidad: 15, pasada: 4, ruta: [[40, 70], [55, 70], [55, 130], [40, 130]] },
      { tipo: "ranura", fresa: "espiral-arriba-6", profundidad: 7, pasada: 4, ruta: [[340, 30], [340, 170]] },
      { tipo: "taladro", fresa: "broca-4", profundidad: 15, puntos: [[200, 20]] },
      { tipo: "contorno", fresa: "espiral-arriba-6", profundidad: 15, pasada: 4, lado: "fuera", puentes: 4 }] }],
  ensamble: [{ pieza: "tabla", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }],
  armado: [{ paso: 1, texto: { es: "Listo." } }],
};
const con = (...adornos) => Ad.revisar(Ad.poner(tablero, "tabla", adornos)).map(texto);
const flor = (x, y, t, mas) => ({ motivo: "flor", modo: "calado", x, y, tamano: t, ...mas });
ok(con(flor(200, 100, 60)).length === 0, `una flor bien puesta se rechaza: ${con(flor(200, 100, 60))}`);
ok(con(flor(200, 100, 60), { motivo: "estrella", modo: "grabado", x: 120, y: 100, tamano: 20 }).length === 0, "una flor calada y una estrella grabada bien puestas se rechazan");
ok(Ad.revisar(tablero).length === 0 && Ad.revisar(null).length === 0 && Ad.revisar({}).length === 0, "sin adornos hay problemas");
const rechaza = (que, pista, ...adornos) => {
  const dichos = con(...adornos);
  total++;
  if (!dichos.some((d) => d.includes(pista))) { fallas++; console.log(`  ✗ ${que}: no lo rechazó (dijo: ${dichos.join(" · ") || "nada"})`); }
};
rechaza("una flor que asoma fuera", "se sale de la pieza", flor(395, 100, 60));
rechaza("una flor entera fuera", "se sale de la pieza", flor(600, 100, 60));
rechaza("un círculo a 3 mm del borde", "del borde", { motivo: "circulo", modo: "calado", x: 120, y: 33, tamano: 60 });
rechaza("una flor sobre un encaje", "toca un encaje", flor(60, 100, 60));
rechaza("un círculo que rodea un encaje", "toca un encaje", { motivo: "circulo", modo: "calado", x: 90, y: 100, tamano: 120 });
rechaza("una flor a 3 mm de un encaje", "toca un encaje", flor(88, 100, 60));
rechaza("una flor sobre una ranura ciega", "toca un corte", flor(340, 100, 60));
rechaza("una flor sobre un agujero", "toca un corte", flor(200, 40, 60));
rechaza("dos flores encimadas", "se pisan", flor(180, 100, 60), flor(220, 100, 60));
rechaza("dos flores a 2 mm", "muy juntos", flor(169, 110, 60), flor(231, 110, 60));
rechaza("una estrella dentro de un calado", "se cae", { motivo: "circulo", modo: "calado", x: 200, y: 105, tamano: 120 }, { motivo: "estrella", modo: "calado", x: 200, y: 105, tamano: 52 });
rechaza("una estrella grabada dentro de un calado", "se cae", { motivo: "circulo", modo: "calado", x: 200, y: 105, tamano: 120 }, { motivo: "estrella", modo: "grabado", x: 200, y: 105, tamano: 30 });
rechaza("una estrella de 20 calada con fresa de 6", "muy fino", { motivo: "estrella", modo: "calado", x: 200, y: 100, tamano: 20 });
rechaza("una ranura libre de 4 mm calada con fresa de 6", "no entra", { motivo: "libre", modo: "calado", contorno: [["M", 150, 90], ["L", 250, 90], ["L", 250, 94], ["L", 150, 94], ["Z"]] });
rechaza("un grabado de 15 mm en material de 15", "lo atraviesa", { motivo: "estrella", modo: "grabado", x: 200, y: 100, tamano: 40, profundidad: 15 });
rechaza("un dibujo libre que se cruza", "se cruza", { motivo: "libre", modo: "grabado", contorno: [["M", 150, 60], ["L", 250, 140], ["L", 250, 60], ["L", 170, 120], ["Z"]] });
rechaza("un calado que deja la pieza hecha un marco", "queda un marco", { motivo: "hexagono", modo: "calado", x: 200, y: 100, tamano: 170 });
ok(con({ motivo: "estrella", modo: "grabado", x: 200, y: 100, tamano: 20 }).length === 0, "una estrella de 20 grabada se rechaza: grabar no pide tamaño");
ok(con({ motivo: "circulo", modo: "grabado", x: 200, y: 105, tamano: 120 }, { motivo: "estrella", modo: "grabado", x: 200, y: 105, tamano: 60 }).length === 0, "un grabado dentro de otro se rechaza: nada se cae");
ok(Ad.revisar(Ad.poner(tablero, "tabla", [flor(600, 100, 60)]), "otra").length === 0, "revisar una sola pieza mira las demás");
ok(Ad.revisar(Ad.poner(tablero, "tabla", [{ motivo: "flor" }, null, 7])).length > 0, "un adorno sin datos pasa");

// ── 4. Lo que se pone solo queda bien, y el resto de Talla se entera ───────────────────────────────────────────────────────
let puestos = 0;
for (const r of recetas) {
  for (const p of r.piezas) {
    const borde = G.leerContorno(p.contorno), z = Ad.zona(p), fresa = Ad.fresaDe(p);
    ok(fresa > 0, `${r.id}/${p.id}: no sé con qué fresa se cala`);
    if (z) {
      const esquinas = [[z.x, z.y], [z.x + z.ancho, z.y], [z.x + z.ancho, z.y + z.alto], [z.x, z.y + z.alto]];
      ok(esquinas.every((q) => G.dentro(q, borde)), `${r.id}/${p.id}: la zona libre se sale de la pieza`);
      ok(G.separacion(esquinas, borde) >= Ad.MARGEN - 0.01, `${r.id}/${p.id}: la zona libre queda a menos del margen del borde`);
      for (const h of p.huecos || []) ok(G.separacion(esquinas, G.leerContorno(h)) >= Ad.MARGEN - 0.01 && !G.dentro(G.leerContorno(h)[0], esquinas), `${r.id}/${p.id}: la zona libre toca un encaje`);
    }
    for (const motivo of MOTIVOS) for (const arreglo of Ad.ARREGLOS) for (const cuantos of [2, 3, 5]) for (const modo of Ad.MODOS) {
      const o = { motivo, modo, arreglo, cuantos, filas: 2 };
      o.tamano = Ad.maximo(p, o);
      if (o.tamano < (modo === "calado" ? Ad.minimo(motivo, undefined, fresa) : Ad.TAMANO[0])) continue;
      const adornos = Ad.repartir(p, o);
      const esperados = arreglo === "uno" ? 1 : arreglo === "esquinas" ? 4 : arreglo === "rejilla" ? cuantos * 2 : cuantos;
      ok(adornos.length === esperados, `${r.id}/${p.id}: ${arreglo} de ${cuantos} puso ${adornos.length}`);
      const ps = Ad.revisar(Ad.poner(r, p.id, adornos), p.id);
      ok(ps.length === 0, `${r.id}/${p.id}: ${motivo} ${modo} en ${arreglo} de ${cuantos} a ${o.tamano} mm no pasa: ${ps.map(texto)[0]}`);
      ok(adornos.every((a) => Object.keys(a).every((k) => ["motivo", "modo", "x", "y", "tamano", "giro", "n", "profundidad"].includes(k))), `${r.id}/${p.id}: un adorno trae un campo que el formato no conoce`);
      puestos++;
    }
  }
}
ok(puestos > 1000, `se probaron pocos arreglos: ${puestos}`);
ok(Ad.repartir({ contorno: [["M", 0, 0], ["L", 10, 0], ["L", 10, 10], ["L", 0, 10], ["Z"]] }, { motivo: "flor", arreglo: "uno" }).length === 0, "en una pieza sin lugar se pone un adorno");

// La caja con flores caladas y estrellas grabadas en su lado largo: el camino entero.
const caja = recetas.find((r) => r.id === "caja-sin-tornillos"), lado = caja.piezas.find((p) => p.id === "lado-largo");
const flores = Ad.repartir(lado, { motivo: "flor", modo: "calado", arreglo: "fila", cuantos: 3, tamano: 30 });
const estrellas = Ad.repartir(lado, { motivo: "estrella", modo: "grabado", arreglo: "esquinas", tamano: 9 });
const adornada = Ad.poner(caja, "lado-largo", [...flores, ...estrellas]);
ok(Ad.revisar(adornada).length === 0, `la caja adornada no pasa: ${Ad.revisar(adornada).map(texto)}`);
ok(caja.piezas.find((p) => p.id === "lado-largo").adornos === undefined, "poner adornos cambia la receta original");
ok(A.revisar(adornada).length === 0, `con adornos la caja deja de armarse: ${A.revisar(adornada).map(texto)}`);
ok(A.sePisan(adornada).length === 0, "con adornos dos piezas se pisan");
ok(Ad.poner(adornada, "lado-largo", []).piezas.find((p) => p.id === "lado-largo").adornos === undefined, "quitar los adornos deja el campo vacío en vez de sacarlo");
// El 3D: los calados son huecos del cuerpo, la cara pierde justo esa área y la malla sigue cerrada.
const cuerpos = C.de(adornada).filter((c) => c.id === "lado-largo");
ok(cuerpos.length === 2 && cuerpos.every((c) => c.huecos.length === 3), "los calados no llegan al cuerpo como huecos");
ok(C.de(caja).filter((c) => c.id === "lado-largo").every((c) => c.huecos.length === 0), "sin adornos el cuerpo trae huecos");
const cara = G.triangular(G.leerContorno(lado.contorno), cuerpos[0].huecos.map((h) => G.leerContorno(h)));
let areaCara = 0;
for (let i = 0; i < cara.triangulos.length; i += 3) {
  const [a, b, c] = [cara.puntos[cara.triangulos[i]], cara.puntos[cara.triangulos[i + 1]], cara.puntos[cara.triangulos[i + 2]]];
  areaCara += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
}
const esperada = Math.abs(G.area(G.leerContorno(lado.contorno))) - flores.reduce((s, a) => s + G.area(Ad.puntos(a)), 0);
ok(cerca(areaCara, esperada, 0.5), `la cara del lado adornado mide ${areaCara} y debería medir ${esperada}`);
ok(C.contiene(cuerpos[0], C.puntoGlobal([flores[1].x + 30, flores[1].y + 30], 7, cuerpos[0].pos, cuerpos[0].rot), 0)
  && !C.contiene(cuerpos[0], C.puntoGlobal([flores[1].x, flores[1].y], 7, cuerpos[0].pos, cuerpos[0].rot), 0), "el centro de una flor calada sigue siendo madera");
// Los grabados son marcas sobre la cara de arriba, una por grabado y por copia, y no son cuerpos que ocupen lugar.
const marcas = C.marcas(adornada);
ok(marcas.length === 8 && marcas.every((m) => m.clase === "grabado" && !m.cnc && m.grueso < 1), `las marcas de los grabados: ${marcas.length}`);
ok(C.marcas(caja).length === 0, "sin grabados hay marcas");
for (const m of marcas) {
  const dueno = cuerpos.find((c) => c.copia === m.copia);
  const local = C.puntoLocal(m.pos, dueno.pos, dueno.rot);
  ok(cerca(local[0], 0, 1e-6) && cerca(local[1], 0, 1e-6) && local[2] > dueno.grueso - 0.5 && local[2] < dueno.grueso, "una marca no queda sobre la cara de arriba de su pieza");
}
// El plano los dibuja: el calado como hueco, el grabado aparte.
const svg = P.svg(adornada, adornada.piezas.find((p) => p.id === "lado-largo"), {});
ok((svg.match(/class="hueco calado"/g) || []).length === 3 && (svg.match(/class="grabado"/g) || []).length === 4, "el plano no dibuja los 3 calados y los 4 grabados");
// La lista: más recorrido, más tiempo, y la fresa de grabar que antes no estaba.
const antes = L.de(caja), despues = L.de(adornada);
ok(despues.corte.largo > antes.corte.largo && despues.tiempo.minutos >= antes.tiempo.minutos, "la lista no suma el recorrido de los adornos");
ok(!antes.fresas.some((f) => f.id === "v-60") && despues.fresas.some((f) => f.id === "v-60"), "la lista no pide la fresa de grabar");
const ops = Ad.operaciones(adornada.piezas.find((p) => p.id === "lado-largo"), adornada);
ok(ops.length === 7 && ops.filter((o) => o.tipo === "contorno" && o.lado === "dentro" && o.fresa === "espiral-arriba-6" && o.profundidad === 15).length === 3
  && ops.filter((o) => o.tipo === "grabado" && o.fresa === "v-60" && o.profundidad === Ad.GRABADO).length === 4, "los cortes de los adornos no son 3 calados con la fresa del contorno y 4 grabados con la de grabar");
ok(ops.every((o) => o.ruta.length > 3 && o.ruta[0][0] === o.ruta[o.ruta.length - 1][0] && o.ruta[0][1] === o.ruta[o.ruta.length - 1][1]), "el recorrido de un adorno no cierra");

// El tablero que recibe peso pierde madera donde está calado, y pierde más al medio que sobre un apoyo.
const banco = recetas.find((r) => r.id === "banco-nordico");
const sinFaldon = copia(banco);
sinFaldon.piezas = sinFaldon.piezas.filter((p) => p.id !== "faldon");
sinFaldon.ensamble = sinFaldon.ensamble.filter((e) => e.pieza !== "faldon");
const tension = (r) => (R.calculo(r).tableros.find((t) => t.pieza === "asiento") || {}).tension;
const hoyo = (x, t) => Ad.poner(sinFaldon, "asiento", [{ motivo: "circulo", modo: "calado", x, y: 150, tamano: t }]);
const base = tension(sinFaldon);
ok(base > 0, "el banco sin faldones no se calcula");
ok(tension(hoyo(450, 60)) > base && tension(hoyo(450, 120)) > tension(hoyo(450, 60)), `un calado al medio del asiento no le sube la tensión (${base} → ${tension(hoyo(450, 60))} → ${tension(hoyo(450, 120))})`);
ok(tension(hoyo(450, 100)) > tension(hoyo(200, 100)), "un calado cerca del apoyo pesa lo mismo que uno al medio");
// Un asiento de 300 con 120 calados al medio trabaja con 180 menos lo que ya le sacaban sus encajes: la tensión sube en esa proporción.
const anchoUtil = (r) => 300 - R.calculo(r).tableros.find((t) => t.pieza === "asiento").calado;
ok(cerca(tension(hoyo(450, 120)) / base, anchoUtil(sinFaldon) / anchoUtil(hoyo(450, 120)), 0.03), "la tensión no sube en la proporción de la madera que se le saca");
ok(cerca(anchoUtil(sinFaldon) - anchoUtil(hoyo(450, 120)), 120, 2) || anchoUtil(hoyo(450, 120)) <= 180, `un círculo de 120 al medio no le saca 120 mm al asiento (${anchoUtil(sinFaldon)} → ${anchoUtil(hoyo(450, 120))})`);
const grabada = Ad.poner(sinFaldon, "asiento", [{ motivo: "circulo", modo: "grabado", x: 450, y: 150, tamano: 120 }]);
ok(tension(grabada) === base, "un grabado le saca madera al tablero");

// ── 5. Los componentes comprados: el recorte lo dibuja Talla con la medida del fabricante ─────────────────────────────
// La receta dice cuál y dónde. Desde ahí el recorte es un calado: se revisa, se corta, se dibuja y se cuenta igual.
{
  const F = globalThis.TallaFresas;
  // Las medidas, escritas una vez más a propósito, como salen de cada hoja de datos (AGENTS.md, «Componentes comprados»):
  // [diámetro del recorte, distancia entre lados rectos, tablero más grueso].
  const HOJAS = { "boton-30": [30, 0, 5], "boton-24": [24, 0, 5], "ventilador-80": [90, 78.5, 0], "ventilador-120": [126, 117, 0],
    "parlante-visaton-fr10": [100, 0, 0], "parlante-visaton-frs8": [73, 0, 0] };
  ok(JSON.stringify(Object.keys(Ad.COMPONENTES)) === JSON.stringify(Object.keys(HOJAS)), "los componentes son los seis con medida comprobada");
  ok(JSON.stringify(Object.keys(L.COMPONENTES)) === JSON.stringify(Object.keys(HOJAS)), "cada componente tiene su línea en la lista de compra");
  for (const [id, [d, caras, tablero]] of Object.entries(HOJAS)) {
    const c = Ad.COMPONENTES[id], pts = Ad.recorte(id, 200, 150), R = d / 2;
    ok(c.recorte === d && (c.caras || 0) === caras && (c.tablero || 0) === tablero, `${id}: lleva las medidas de su hoja de datos`);
    ok(pts.length >= 3 && G.area(pts) > 0 && !seCruza(pts), `${id}: el recorte es una forma cerrada, antihoraria y sin cruces`);
    const lejos = pts.map((q) => Math.hypot(q[0] - 200, q[1] - 150)), caja = G.caja(pts);
    ok(cerca(Math.max(...lejos), R, 1e-9), `${id}: ningún punto del recorte pasa del círculo de ${d} mm`);
    if (!caras) {
      // Redondo: cada punta sobre el círculo, y el lado más hundido a menos de dos centésimas.
      const hundido = R - R * Math.cos(Math.PI / pts.length);
      ok(pts.length === Ad.LADOS && lejos.every((x) => cerca(x, R, 1e-9)) && hundido < 0.03, `${id}: es un círculo de ${d} mm (el lado se hunde ${hundido.toFixed(3)} mm)`);
      ok(cerca(caja.ancho, d, 1e-9) && cerca(caja.alto, d, 1e-9), `${id}: mide ${d} mm de ancho y de alto`);
    } else {
      // Un círculo cortado por cuatro lados rectos: la caja mide lo que hay entre lados, y el área es la del círculo
      // menos sus cuatro segmentos.
      ok(cerca(caja.ancho, caras, 1e-9) && cerca(caja.alto, caras, 1e-9), `${id}: mide ${caras} mm entre lados opuestos`);
      const t = Math.acos(caras / 2 / R), exacta = Math.PI * R * R - 4 * (R * R * (t - Math.sin(t) * Math.cos(t)));
      ok(cerca(G.area(pts) / exacta, 1, 0.002), `${id}: su área es la del círculo de ${d} cortado a ${caras} (${Math.round(G.area(pts))} de ${Math.round(exacta)} mm²)`);
      // Los agujeros de los tornillos quedan fuera del recorte, con material entre medio.
      const entre = { "ventilador-80": 71.5, "ventilador-120": 105 }[id], tornillo = [200 + entre / 2, 150 + entre / 2];
      ok(!G.dentro(tornillo, pts) && Math.hypot(entre / 2, entre / 2) - 2.25 - R > 3, `${id}: el tornillo queda fuera del recorte, con más de 3 mm de material`);
    }
  }
  ok(Ad.recorte("palanca", 10, 10).length === 0 && Ad.recorte("constructor", 10, 10).length === 0 && Ad.recorte("boton-30", NaN, 10).length === 0,
    "un componente que no está en la lista no dibuja nada");

  const panel = (material, grueso, componentes, mas) => ({
    formato: 2, id: "panel-de-prueba", categoria: "control-arcade", nombre: { es: "Panel" }, descripcion: { es: "Prueba." },
    material: { tipo: material, grueso, plancha: [1220, 2440] }, union: "tornillo", parametros: {},
    piezas: [{ id: "panel", cantidad: 1, contorno: [["M", 0, 0], ["L", 420, 0], ["L", 420, 300], ["L", 0, 300], ["Z"]],
      operaciones: [{ tipo: "contorno", fresa: F.elegir(material, "contorno", { profundidad: grueso }).id, profundidad: grueso, pasada: Math.min(grueso, 3), lado: "fuera", puentes: 4 }],
      componentes, ...(mas || {}) }],
    ensamble: [{ pieza: "panel", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }],
    armado: [{ paso: 1, texto: { es: "Prueba." }, piezas: ["panel"] }],
  });
  const bloquea = (r) => Ad.revisar(r).filter((x) => x.gravedad === "bloquea").map(texto);
  const avisa = (r) => Ad.revisar(r).filter((x) => x.gravedad === "aviso");
  // Un panel de verdad: seis botones de 30 a 36 mm entre centros (lo que ocupa su tuerca), dos de 24, y aparte un
  // ventilador y un parlante.
  const botones = [0, 1, 2].flatMap((i) => [{ componente: "boton-30", x: 150 + i * 36, y: 90 }, { componente: "boton-30", x: 150 + i * 36, y: 126 }]);
  const todo = [...botones, { componente: "boton-24", x: 40, y: 40 }, { componente: "boton-24", x: 70, y: 40 },
    { componente: "ventilador-80", x: 70, y: 230 }, { componente: "parlante-visaton-frs8", x: 350, y: 230 }];
  const bien = panel("acrilico", 3, todo), pz = bien.piezas[0];
  ok(bloquea(bien).length === 0 && avisa(bien).length === 0, `un panel de acrílico de 3 mm con sus botones, un ventilador y un parlante pasa: ${bloquea(bien).join(" · ")}`);
  ok(Ad.calados(pz).length === todo.length && Ad.grabados(pz).length === 0, "cada componente deja un calado, y ningún grabado");
  ok(C.huecosDe(pz).length === todo.length, "el 3D, el dibujo y el cálculo de si aguanta ven cada recorte como un hueco");
  ok(Ad.calados(pz) === Ad.calados(pz) && Ad.de(pz) === Ad.de(pz), "la lista de recortes es la misma mientras la pieza no cambie");
  const ops = Ad.operaciones(pz, bien);
  ok(ops.length === todo.length && ops.every((o) => o.tipo === "contorno" && o.lado === "dentro" && o.fresa === pz.operaciones[0].fresa && o.profundidad === 3),
    "cada recorte se corta por dentro, atraviesa y va con la fresa que recorta la pieza");
  ok(A.revisar(bien).every((x) => !/espiga|caja/.test(texto(x))), `un recorte no es una caja: no espera ninguna espiga (${A.revisar(bien).map(texto).join(" · ")})`);
  const compra = L.de(bien).compra.filter((x) => x.unidad === "componente");
  ok(compra.length === 4 && compra[0].cuanto === 6 && compra[0].que.frase === L.COMPONENTES["boton-30"] && compra[1].cuanto === 2,
    `la lista de compra cuenta cada componente: ${compra.map((x) => x.cuanto + " × " + x.que.frase.slice(0, 24)).join(" | ")}`);
  ok(L.de({ ...bien, piezas: [{ ...pz, cantidad: 2 }], ensamble: [...bien.ensamble, { ...bien.ensamble[0], copia: 1, pos: [0, 400, 0] }] }).compra
    .find((x) => x.que.frase === L.COMPONENTES["boton-30"]).cuanto === 12, "una pieza que va dos veces lleva el doble de componentes");
  // La regla de separación es la de un calado: 6 mm de material. A 36 mm entre centros, dos botones de 30 dejan justo eso.
  ok(bloquea(panel("acrilico", 3, [{ componente: "boton-30", x: 100, y: 100 }, { componente: "boton-30", x: 136, y: 100 }])).length === 0, "dos botones de 30 a 36 mm entre centros pasan");
  const giro = Math.PI / 5;
  ok(bloquea(panel("acrilico", 3, [{ componente: "boton-30", x: 100, y: 100 }, { componente: "boton-30", x: 100 + 36 * Math.cos(giro), y: 100 + 36 * Math.sin(giro) }])).length === 0,
    "y también en diagonal");
  const juntos = bloquea(panel("acrilico", 3, [{ componente: "boton-30", x: 100, y: 100 }, { componente: "boton-30", x: 135, y: 100 }]));
  ok(juntos.length === 1 && juntos[0].includes("quedan muy juntos") && juntos[0].includes("1 (boton-30)") && juntos[0].includes("2 (boton-30)"),
    `a 35 mm quedan muy juntos, y la frase dice cuáles son: ${juntos.join(" · ")}`);
  const alBorde = bloquea(panel("acrilico", 3, [{ componente: "boton-24", x: 17, y: 100 }]));
  ok(alBorde.length === 1 && alBorde[0].includes("queda a 5 mm del borde"), `un botón de 24 con su centro a 17 mm del borde queda a 5 mm: ${alBorde.join(" · ")}`);
  ok(bloquea(panel("acrilico", 3, [{ componente: "boton-24", x: 18, y: 100 }])).length === 0, "y a 18 mm pasa");
  ok(bloquea(panel("acrilico", 3, [{ componente: "parlante-visaton-fr10", x: 30, y: 100 }])).some((x) => x.includes("se sale de la pieza")), "un parlante medio afuera se sale de la pieza");
  ok(bloquea(panel("acrilico", 3, [{ componente: "boton-30", x: 100, y: 100 }], { huecos: [[["M", 118, 90], ["L", 138, 90], ["L", 138, 110], ["L", 118, 110], ["Z"]]] }))
    .some((x) => x.includes("toca un encaje")), "un recorte pegado a un hueco de la pieza se rechaza");
  ok(bloquea(panel("acrilico", 3, [{ componente: "ventilador-120", x: 210, y: 150 }, { componente: "ventilador-120", x: 210, y: 150 }])).length > 0, "dos recortes en el mismo lugar se rechazan");
  // Los adornos conservan su número, y un adorno y un recorte se revisan entre ellos.
  const mixto = panel("acrilico", 3, [{ componente: "boton-30", x: 100, y: 100 }], { adornos: [{ motivo: "circulo", modo: "calado", x: 132, y: 100, tamano: 30 }] });
  ok(bloquea(mixto).length === 1 && bloquea(mixto)[0].includes("los adornos 1 y 2 (boton-30) quedan muy juntos"), `un adorno calado pegado a un botón: ${bloquea(mixto).join(" · ")}`);
  ok(Ad.calados(Ad.poner(mixto, "panel", []).piezas[0]).length === 1, "quitar los adornos de la pieza no le quita sus componentes");
  // Un tablero grueso no sujeta un botón: avisa una vez por tipo de botón, y no bloquea.
  const grueso = panel("mdf", 12, todo);
  ok(bloquea(grueso).length === 0, `en MDF de 12 mm el corte sale igual: ${bloquea(grueso).join(" · ")}`);
  ok(avisa(grueso).length === 2 && avisa(grueso).every((x) => x.valores.max === 5 && x.valores.grueso === 12 && /^boton-/.test(x.valores.componente)),
    "y avisa que un botón se sujeta en un tablero de hasta 5 mm, una vez por tipo de botón");
  ok(avisa(panel("terciado", 5, botones)).length === 0 && avisa(panel("mdf", 12, [{ componente: "ventilador-80", x: 100, y: 100 }])).length === 0,
    "en un tablero de 5 mm no avisa, y un ventilador no tiene tope de tablero");
  // Cada componente solo, en los tres materiales de un panel: la fresa de ese material entra en el recorte y lo deja con su forma.
  for (const [mat, g] of [["acrilico", 3], ["terciado", 5], ["mdf", 12]]) {
    for (const id of Object.keys(HOJAS)) {
      const r = panel(mat, g, [{ componente: id, x: 210, y: 150 }]);
      ok(bloquea(r).length === 0, `${id} en ${mat} de ${g} mm se puede cortar: ${bloquea(r).join(" · ")}`);
    }
  }
}

// ── 6. El calco: un dibujo de la persona puesto en una pieza ──────────────────────────────────────────────────────────
// La receta dice dónde, de qué tamaño y si se cala o se graba. El dibujo lo trae en su caja de lado 1000. Desde ahí cada
// contorno es un adorno de forma libre: se revisa, se corta, se dibuja y se cuenta igual.
{
  const F = globalThis.TallaFresas;
  const panel = (calcos, mas) => ({
    formato: 2, id: "panel-con-calco", categoria: "trofeo", nombre: { es: "Panel" }, descripcion: { es: "Prueba." },
    material: { tipo: "terciado", grueso: 9, plancha: [1220, 2440] }, union: "tornillo", parametros: {},
    piezas: [{ id: "panel", cantidad: 1, contorno: [["M", 0, 0], ["L", 420, 0], ["L", 420, 300], ["L", 0, 300], ["Z"]],
      operaciones: [{ tipo: "contorno", fresa: F.elegir("terciado", "contorno", { profundidad: 9 }).id, profundidad: 9, pasada: 3, lado: "fuera", puentes: 4 }],
      calcos, ...(mas || {}) }],
    ensamble: [{ pieza: "panel", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }],
    armado: [{ paso: 1, texto: { es: "Prueba." }, piezas: ["panel"] }],
  });
  const bloquea = (r) => Ad.revisar(r).filter((x) => x.gravedad === "bloquea").map(texto);
  const cmds = (pts) => [["M", ...pts[0]], ...pts.slice(1).map((q) => ["L", ...q]), ["Z"]];
  const redondo = (r, n = 48) => cmds(Array.from({ length: n }, (_, i) => [Math.round(r * Math.cos((2 * Math.PI * i) / n) * 10) / 10, Math.round(r * Math.sin((2 * Math.PI * i) / n) * 10) / 10]));
  const rect = (x0, y0, x1, y1) => cmds([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  // Cuatro dibujos inventados, en la caja de lado 1000: un disco, un anillo (una «O»), dos barras y dos barras casi pegadas.
  const DISCO = [redondo(500)], ANILLO = [redondo(500), redondo(250).reverse().map((c, i, a) => (i === 0 ? ["M", ...a[a.length - 2].slice(1)] : i === a.length - 1 ? ["Z"] : ["L", ...a[a.length - 2 - i].slice(1)]))];
  const BARRAS = [rect(-500, -300, -100, 300), rect(100, -300, 500, 300)], JUNTAS = [rect(-500, -300, -10, 300), rect(10, -300, 500, 300)];
  const calco = (contornos, mas) => ({ x: 210, y: 150, tamano: 100, modo: "grabado", contornos, ...(mas || {}) });

  ok(Ad.CALCO.lado === 1000 && Ad.CALCO.contornos === 40 && Ad.CALCO.puntos === 2000 && Ad.CALCO.maximo === 2, "los topes de un calco son los del formato");

  // Puesto en su pieza: el lado mayor mide `tamano`, el centro queda en (x, y), y el giro lo da vuelta.
  {
    const x = Ad.calco(calco(BARRAS, { tamano: 200 })), todos = x.todas.flat(), caja = G.caja(todos);
    ok(x.todas.length === 2 && x.formas.length === 2 && x.islas === 0, "dos barras son dos partes, sin islas");
    ok(cerca(caja.ancho, 200, 1e-6) && cerca(caja.alto, 120, 1e-6) && cerca(caja.x + caja.ancho / 2, 210, 1e-6) && cerca(caja.y + caja.alto / 2, 150, 1e-6),
      `un calco de 200 mm mide 200 en su lado mayor y queda centrado donde dice (${caja.ancho} × ${caja.alto})`);
    const girado = G.caja(Ad.calco(calco(BARRAS, { tamano: 200, giro: 90 })).todas.flat());
    ok(cerca(girado.ancho, 120, 1e-6) && cerca(girado.alto, 200, 1e-6), "girado 90 grados queda de pie");
    ok(x.todas.every((f) => G.area(f) > 0 && !seCruza(f)), "cada parte queda antihoraria y sin cruces");
    ok(cerca(x.todas.reduce((s, f) => s + G.area(f), 0), 2 * 80 * 120, 1e-6), "y con su área de verdad: dos barras de 80 × 120 mm");
  }
  // Grabado, un anillo son dos líneas y no se le cae nada. El resto de Talla lo ve como dos grabados.
  {
    const r = panel([calco(ANILLO)]), pz = r.piezas[0];
    ok(Ad.calco(pz.calcos[0]).islas === 1 && Ad.de(pz).length === 2 && Ad.de(pz).every((a) => a.motivo === "libre" && a.modo === "grabado" && a.calco === 0),
      "un anillo grabado son dos adornos de forma libre, con el número de su calco");
    ok(Ad.de(pz) === Ad.de(pz), "la lista es la misma mientras la pieza no cambie");
    ok(Ad.grabados(pz).length === 2 && Ad.calados(pz).length === 0, "el dibujo y el plano lo ven como dos grabados");
    ok(Ad.grabados(pz).map((g) => `${g.calco}:${g.hondo}`).join() === "0:0,0:1", "cada grabado dice de qué calco es y cuán adentro queda");
    // En el 3D se ve con su hueco: una marca con la forma del anillo, no un disco lleno.
    const marcas = C.marcas(r);
    ok(marcas.length === 1 && marcas[0].huecos.length === 1 && marcas[0].clase === "grabado", `el 3D lo muestra como una marca con su hueco (${marcas.length} marcas)`);
    const malla = G.extruir(marcas[0]);
    const disco = G.extruir({ ...marcas[0], huecos: [] });
    ok(malla.length > 0 && malla.length > disco.length, "y esa marca se puede dibujar: con su hueco lleva la pared de adentro");
    ok(bloquea(r).length === 0, `un anillo grabado de 100 mm en el medio del panel no tiene nada pendiente: ${bloquea(r).join(" · ")}`);
    ok(Ad.operaciones(pz, r).length === 2 && Ad.operaciones(pz, r).every((o) => o.tipo === "grabado"), "y a la máquina le llegan dos grabados");
    ok((P.svg(r, pz, {}).match(/grabado/g) || []).length >= 2, "el plano de la pieza dibuja sus dos líneas");
    const honda = panel([calco(ANILLO, { profundidad: 0.8 })]);
    ok(Ad.grabados(honda.piezas[0]).every((g) => g.profundidad === 0.8), "la profundidad del grabado es la que dice el calco");
  }
  // Calado, lo de adentro se cae: no se puede, y lo dice una sola vez. Solo el contorno de afuera llega a los motores.
  {
    const r = panel([calco(ANILLO, { modo: "calado" })]), pz = r.piezas[0];
    ok(Ad.de(pz).length === 1 && Ad.calados(pz).length === 1, "calado, de un anillo llega solo el contorno de afuera");
    const b = bloquea(r);
    ok(b.length === 1 && b[0] === "panel: el calco tiene partes cerradas por dentro, que se caen al calarlo. Grábalo en vez de calarlo", `un anillo no se puede calar: ${b.join(" · ")}`);
  }
  // Un disco sí se cala: es un hueco más para el 3D, y el tablero pierde esa madera.
  {
    const r = panel([calco(DISCO, { modo: "calado" })]), pz = r.piezas[0];
    ok(bloquea(r).length === 0, `un disco calado de 100 mm se puede cortar: ${bloquea(r).join(" · ")}`);
    ok(C.huecosDe(pz).length === 1 && cerca(Math.abs(G.area(G.leerContorno(C.huecosDe(pz)[0]))) / (Math.PI * 2500), 1, 0.01), "para el 3D es un hueco de 100 mm");
    ok(Ad.operaciones(pz, r).length === 1 && Ad.operaciones(pz, r)[0].tipo === "contorno" && Ad.operaciones(pz, r)[0].lado === "dentro", "y a la máquina le llega un contorno por dentro");
    ok(Ad.quita(pz) > 0.2 && Ad.quita(pz) < 0.4, `el calado le quita madera al panel de lado a lado (${Ad.quita(pz).toFixed(2)})`);
  }
  // Las partes de un calco calado necesitan material entre ellas; las de uno grabado, que sus líneas no se junten.
  {
    ok(bloquea(panel([calco(BARRAS, { modo: "calado" })])).length === 0, "dos barras caladas con 20 mm entre ellas se pueden cortar");
    const b = bloquea(panel([calco(BARRAS, { modo: "calado", tamano: 20 })]));
    ok(b.includes("panel: las partes del calco quedan a 4 mm una de otra y calado necesita 6. Agrándalo, o grábalo en vez de calarlo"), `dos barras caladas a 4 mm una de otra no: ${b.join(" · ")}`);
    ok(bloquea(panel([calco(JUNTAS, { tamano: 100 })])).length === 0, "dos líneas grabadas a 2 mm se distinguen");
    const g = bloquea(panel([calco(JUNTAS, { tamano: 40 })]));
    ok(g.length === 1 && g[0] === "panel: el calco queda muy chico: sus líneas se juntan a menos de 1 mm. Agrándalo", `a 0,8 mm ya no: ${g.join(" · ")}`);
  }
  // Fuera de la pieza, pegado al borde o sobre otra cosa: se rechaza como cualquier adorno, nombrado como calco y una vez.
  {
    const fuera = bloquea(panel([calco(BARRAS, { x: 400 })]));
    ok(fuera.length === 1 && fuera[0] === "panel: el adorno 1 (calco) se sale de la pieza", `un calco que se sale se dice una vez, no una por parte: ${fuera.join(" · ")}`);
    const alBorde = bloquea(panel([calco(DISCO, { x: 52 })]));
    ok(alBorde.length === 1 && alBorde[0].startsWith("panel: el adorno 1 (calco) queda a 2 mm del borde"), `pegado al borde: ${alBorde.join(" · ")}`);
    // Con un adorno y un botón en la misma pieza: los adornos conservan su número, después va el botón y después el calco.
    const conBoton = (x) => panel([calco(DISCO, { x, tamano: 60 })], { adornos: [{ motivo: "circulo", modo: "grabado", x: 60, y: 60, tamano: 40 }], componentes: [{ componente: "boton-30", x: 300, y: 150 }] });
    const junto = conBoton(320), b = bloquea(junto);
    ok(b.length === 1 && b[0] === "panel: los adornos 2 (boton-30) y 3 (calco) se pisan", `un calco que cruza el recorte de un botón se rechaza, cada uno con su nombre: ${b.join(" · ")}`);
    ok(bloquea(conBoton(300)).length === 0, "un círculo grabado alrededor de un botón, con 15 mm entre los dos, sí se puede");
    ok(Ad.de(junto.piezas[0]).map((a) => a.componente || (a.calco !== undefined ? "calco" : a.motivo)).join(",") === "circulo,boton-30,calco", "el orden: los adornos, los componentes y los calcos");
  }
  // Un calco sin su dibujo no dibuja nada, y se dice.
  {
    const r = panel([{ x: 210, y: 150, tamano: 100, modo: "grabado" }]);
    ok(Ad.de(r.piezas[0]).length === 0 && bloquea(r).join() === "panel: el calco no trae su dibujo", `sin dibujo: ${bloquea(r).join(" · ")}`);
  }
  // El dibujo lo pone la app. Lo que la IA escribió ahí se reemplaza, el modo es el que eligió la persona, y la receta que
  // entra no cambia.
  {
    const deLaIA = panel([{ x: 210, y: 150, tamano: 100, modo: "calado", profundidad: 2, contornos: [rect(-500, -500, 500, 500)] }]);
    const antes = JSON.stringify(deLaIA), puesta = Ad.ponerCalco(deLaIA, { contornos: ANILLO, modo: "grabado" }), c = puesta.piezas[0].calcos[0];
    ok(c.contornos === ANILLO && c.modo === "grabado" && c.x === 210 && c.tamano === 100, "el calco queda con el dibujo de la persona y con su modo, donde dijo la IA");
    ok(JSON.stringify(deLaIA) === antes && puesta !== deLaIA, "la receta que entró no cambia");
    ok(bloquea(puesta).length === 0, `y lo puesto pasa la revisión: ${bloquea(puesta).join(" · ")}`);
    const sinModo = Ad.ponerCalco(panel([calco(undefined, { modo: "calado", profundidad: 2 })]), { contornos: DISCO }).piezas[0].calcos[0];
    ok(sinModo.modo === "calado" && sinModo.profundidad === undefined, "sin un modo elegido queda el que traía; calado no lleva profundidad");
    const honda = Ad.ponerCalco(panel([calco(undefined, { profundidad: 0.8 })]), { contornos: DISCO, modo: "grabado" }).piezas[0].calcos[0];
    ok(honda.profundidad === 0.8, "grabado conserva su profundidad");
    const sinNada = Ad.ponerCalco(panel([calco(DISCO)]), null);
    ok(!("calcos" in sinNada.piezas[0]) && Ad.sinCalco(sinNada).length === 1, "sin dibujo no hay nada que calcar: los calcos se van, y se dice que el diseño no lo lleva");
    const tres = panel([calco(undefined, { x: 60 }), calco(undefined, { x: 200 }), calco(undefined, { x: 340 })]);
    ok(Ad.ponerCalco(tres, { contornos: DISCO }).piezas[0].calcos.length === Ad.CALCO.maximo, `de tres calcos quedan ${Ad.CALCO.maximo}`);
    ok(Ad.ponerCalco(panel(undefined), { contornos: DISCO }).piezas[0].calcos === undefined, "una receta sin calcos queda como está");
    ok(Ad.dibujoDe(puesta).contornos === ANILLO && Ad.dibujoDe(panel([calco(undefined)])) === null && Ad.dibujoDe(null) === null, "el dibujo de una receta es el de su primer calco que lo trae");
    ok(Ad.sinCalco(puesta).length === 0 && texto(Ad.sinCalco(panel(undefined))[0]) === "El diseño no lleva el dibujo que calcaste: ninguna pieza trae su calco", "un diseño con su calco no tiene nada pendiente; uno sin él, sí");
    // Hacia el pedido de la IA va la receta sin el dibujo: dónde va el calco, de qué tamaño y cómo, y nada más.
    const cruda = JSON.stringify(puesta), sinDibujo = Ad.sinDibujo(puesta);
    ok(JSON.stringify(puesta) === cruda && puesta.piezas[0].calcos[0].contornos === ANILLO, "quitar el dibujo no cambia la receta que se mira");
    ok(!JSON.stringify(sinDibujo).includes("contornos") && sinDibujo.piezas[0].calcos.length === 1 && sinDibujo.piezas[0].calcos[0].x === c.x
      && sinDibujo.piezas[0].calcos[0].tamano === c.tamano && sinDibujo.piezas[0].calcos[0].modo === c.modo,
      "sin el dibujo quedan el lugar, el tamaño y el modo del calco");
    ok(sinDibujo.piezas[0].contorno === puesta.piezas[0].contorno && sinDibujo.id === puesta.id, "y lo demás de la receta es lo mismo");
    const sinCalcos = panel(undefined);
    ok(Ad.sinDibujo(sinCalcos) === sinCalcos, "una receta sin calcos pasa como está");
    ok(Ad.dibujoDe(Ad.ponerCalco(sinDibujo, { contornos: ANILLO, modo: "grabado" })).contornos === ANILLO, "y la app le vuelve a poner el dibujo cuando llega");
    for (const basura of [null, 5, {}, { piezas: "no" }, { piezas: [null, 5, { calcos: "x" }] }, { piezas: [{ calcos: [null, 5, [1], { contornos: 1 }] }] }]) {
      let pasa = true;
      try { Ad.ponerCalco(basura, { contornos: DISCO }); Ad.dibujoDe(basura); Ad.sinCalco(basura); Ad.sinDibujo(basura); } catch { pasa = false; }
      ok(pasa, `una receta que no se entiende (${JSON.stringify(basura)}) no rompe`);
    }
  }
  // A lo más dos, y lo que no se entiende no rompe nada.
  {
    const cinco = panel(Array.from({ length: 5 }, (_, i) => calco(DISCO, { x: 40 + i * 80, y: 150, tamano: 30 })));
    ok(Ad.de(cinco.piezas[0]).length === Ad.CALCO.maximo, `de cinco calcos en una pieza se dibujan ${Ad.CALCO.maximo}`);
    const muchos = Array.from({ length: 41 }, () => redondo(100, 8)), largo = [redondo(500, 2001)];
    for (const basura of [null, 7, "calco", {}, { x: 1, y: 1, tamano: 50, modo: "grabado", contornos: "no" }, calco(DISCO, { modo: "pintado" }), calco(DISCO, { tamano: -5 }),
      calco(DISCO, { x: NaN }), calco(muchos), calco(largo), calco([[["M", 0, 0], ["L", 1, 1], ["Z"]]]), calco([null, 5, [["M", "a", 0]]])]) {
      let x = null;
      try { x = Ad.calco(basura); Ad.revisar(panel([basura])); Ad.de(panel([basura]).piezas[0]); } catch { x = null; }
      ok(x && x.formas.length === 0 && x.todas.length === 0, `un calco que no se entiende (${JSON.stringify(basura)?.slice(0, 50)}) no dibuja nada y no rompe`);
    }
  }
}

if (fallas) { console.log(`\n${fallas} de ${total} revisiones fallaron`); process.exit(1); }
console.log(`✓ ${total} revisiones de la capa creativa`);
