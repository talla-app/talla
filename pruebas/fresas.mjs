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
  // Y cada una tiene que ser la que el motor elegiría: si no, la receta dice una cosa y la app recomienda otra. Con varios
  // materiales, cada pieza con el suyo: el contorno con la fresa del proyecto para ese material (F.paraProyecto, con los
  // gruesos que entran en sus encajes) y una caja donde entra otro material, con la de F.entra.
  const ms = G.materiales(r), varios = ms.length > 1, gruesos = ms.map((m) => m.grueso);
  for (const p of r.piezas) {
    const md = G.materialDe(r, p);
    for (const o of p.operaciones) {
      const otros = ms.filter((m) => m.clave !== md.clave);
      const mejor = varios && o.tipo === "contorno" ? F.paraProyecto(md.tipo, md.grueso, r.union, gruesos)
        : varios && o.tipo === "cajera" && otros.length ? F.entra(md, otros[0]).fresa
        : F.elegir(md.tipo, o.tipo, { profundidad: o.profundidad, grueso: md.grueso });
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

// ── 6. La superficie de corte: lo que la fresa no alcanza no se corta ─────────────────────────────────────────────────────
// Parte en la nominal de una 6090 y sin medir. Mientras nadie la mida, la app no puede decir que está medida.
ok(F.MAQUINA.area[0] === 600 && F.MAQUINA.area[1] === 900 && F.MAQUINA.areaMedida === false,
  "la superficie parte en 600 × 900, la nominal, y sin medir");
ok(F.cabe(600, 900) && F.cabe(900, 600), "una pieza del tamaño justo cabe, derecha o girada");
ok(!F.cabe(601, 900) && !F.cabe(300, 901), "un milímetro de más no cabe");
// Una pieza más larga que el recorrido bloquea; una que entra justa avisa, porque la fresa la rodea por fuera.
const larga = (a, b) => { const m = copia(caja); m.piezas[1].contorno = [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
  m.piezas[1].huecos = []; return m; };
ok(bloquea(larga(950, 200)).some((p) => p.includes("No cabe ni girada")), "una pieza de 950 mm en una máquina de 900 queda bloqueada");
ok(!bloquea(larga(880, 200)).some((p) => p.includes("superficie de corte")), "una pieza de 880 mm cabe y no se bloquea por la superficie");
ok(F.revisar(larga(898, 200)).some((p) => p.gravedad === "aviso" && F.texto(p).includes("entra justa")),
  "una pieza de 898 mm cabe, pero la fresa no la puede rodear: se avisa");
// La medida de la persona manda, para más y para menos.
ok(F.superficie(1300, 2500) === true && F.MAQUINA.areaMedida === true, "una medida posible se acepta y queda como medida");
ok(!bloquea(larga(950, 200)).some((p) => p.includes("superficie de corte")), "con una máquina más grande, la misma pieza ya cabe");
ok(F.superficie(400, 400) === true && bloquea(larga(450, 200)).some((p) => p.includes("400 × 400")),
  "con una máquina más chica, una pieza de 450 mm queda bloqueada y el mensaje dice la medida de la máquina");
// Una medida imposible no se guarda: vuelve la nominal, y deja de decir que está medida.
for (const mala of [[0, 900], [600, NaN], ["600", 900], [600, 99999], [50, 50], [undefined, undefined]]) {
  ok(F.superficie(...mala) === false && F.MAQUINA.area[0] === 600 && F.MAQUINA.area[1] === 900 && F.MAQUINA.areaMedida === false,
    `una superficie de ${JSON.stringify(mala)} no se acepta y vuelve la nominal`);
}

// ── El dibujo de cada fresa (ui/motor/dibujo.js) ──
// Un nombre no alcanza para encontrar la fresa en el cajón: cada familia lleva su dibujo. Aquí se mide lo que se puede medir
// sin mirar: que ninguna quede sin dibujo, que nada se salga del marco, que dos familias no se dibujen igual, que la escala
// sea de verdad y que el giro y la flecha de la viruta digan lo mismo que los datos de la familia.
require(path.join(RAIZ, "ui/motor/cuerpos.js"));
const D = require(path.join(RAIZ, "ui/motor/dibujo.js"));
const numero = { v: 60, grabador: 0.2, avellanador: 12 };
const dibujoDe = (id) => D.fresa(F.leer(id), { titulo: id });
const cuerpoDe = (svg) => /class="fd-cuerpo" d="([^"]+)"/.exec(svg)[1];
const filoDe = (svg) => /class="fd-filo" d="([^"]*)"/.exec(svg)[1];
const vistos = new Map();
for (const fam of Object.keys(F.FAMILIAS)) {
  const medidas = numero[fam] ? [numero[fam]] : F.DIAMETROS.filter((d) => d >= (F.FAMILIAS[fam].minimo || 0));
  for (const d of medidas) {
    const id = `${fam}-${d}`, svg = dibujoDe(id);
    ok(svg.startsWith("<svg") && svg.endsWith("</svg>") && !/NaN|undefined|Infinity/.test(svg), `${id}: tiene dibujo, sin números rotos`);
    ok(svg.includes(`aria-label="${id}"`), `${id}: el dibujo lleva su nombre para quien no lo ve`);
    // Todo lo dibujado queda dentro del marco. Los arcos (A) traen radios y banderas: se saltan, y se mira dónde terminan.
    const fuera = [];
    for (const m of svg.matchAll(/ d="([^"]*)"/g)) {
      for (const c of m[1].matchAll(/([MLQA])([^MLQAZ]*)/g)) {
        const n = c[2].trim().split(/[\s,]+/).map(Number), xy = c[1] === "A" ? n.slice(5) : n;
        for (let i = 0; i + 1 < xy.length; i += 2) {
          if (!(xy[i] >= 0 && xy[i] <= D.MARCO_FRESA[0] && xy[i + 1] >= 0 && xy[i + 1] <= D.MARCO_FRESA[1])) fuera.push([xy[i], xy[i + 1]]);
        }
      }
    }
    ok(fuera.length === 0, `${id}: nada se sale del marco (${JSON.stringify(fuera.slice(0, 2))})`);
    ok((svg.match(/Q/g) || []).length === F.FAMILIAS[fam].filos, `${id}: de frente se ven sus ${F.FAMILIAS[fam].filos} filos`);
    ok((/data-viruta="([^"]*)"/.exec(svg)[1]) === (F.FAMILIAS[fam].viruta || ""), `${id}: la flecha de la viruta es la del dato de la familia`);
  }
  const muestra = dibujoDe(`${fam}-${numero[fam] || 6}`);
  ok(!vistos.has(cuerpoDe(muestra) + filoDe(muestra)), `${fam}: no se dibuja igual que ${vistos.get(cuerpoDe(muestra) + filoDe(muestra))}`);
  vistos.set(cuerpoDe(muestra) + filoDe(muestra), fam);
}
ok(vistos.size === Object.keys(F.FAMILIAS).length, "cada familia de fresa tiene un dibujo propio");
ok(D.fresa(F.leer("no-existe-6")) === "" && D.fresa(null) === "", "una fresa que no se conoce no se dibuja: no se inventa");
const anchoDe = (id) => Number(/data-ancho="([^"]+)"/.exec(dibujoDe(id))[1]);
ok(anchoDe("espiral-arriba-3") < anchoDe("espiral-arriba-6") && anchoDe("espiral-arriba-1") < anchoDe("espiral-arriba-3"),
  "la escala es de verdad: una de 3 mm se ve más delgada que una de 6");
ok(Math.abs(anchoDe("espiral-arriba-6") / anchoDe("espiral-arriba-3") - 2) < 0.01, "y una de 6 mm se dibuja el doble de ancha que una de 3");
// La ascendente y la descendente son la misma fresa en espejo: si el giro no cambia, el dibujo miente sobre cuál es cuál.
const xs = (d) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const sube = xs(filoDe(dibujoDe("espiral-arriba-6"))), baja = xs(filoDe(dibujoDe("espiral-abajo-6")));
ok(sube.length === baja.length && sube.every((q, i) => Math.abs(q[0] + baja[i][0] - 76) < 0.11 && Math.abs(q[1] - baja[i][1]) < 0.11),
  "la espiral descendente gira al revés que la ascendente");
ok(sube[0][0] < sube[sube.length > 12 ? 12 : sube.length - 1][0] && sube[0][1] > sube[12][1], "y la ascendente sube hacia la derecha, como una broca");
const v60 = xs(cuerpoDe(dibujoDe("v-60"))), v90 = xs(cuerpoDe(dibujoDe("v-90")));
const altoCono = (pts) => Math.max(...pts.map((q) => q[1])) - pts[4][1];
ok(altoCono(v60) > altoCono(v90) + 5, "una fresa en V de 60° se ve más aguda que una de 90°");

// ── Entre dos gruesos ────────────────────────────────────────────────────────────────────────────────────────────────────
// F.entra: la fresa de la caja pasante de una pieza donde entra otra de otro grueso. Si da una, entra en la caja con su
// holgura y corta todo el grueso de la que recibe, más 1 mm. Si no da ninguna, la que nombra de verdad no alcanza: un falso
// rechazo deja el diseño con algo pendiente que no tiene.
{
  const GRUESOS = [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 25];
  let pares = 0, sin = 0;
  for (const tipo of Object.keys(F.MATERIALES)) {
    for (const gh of GRUESOS) {
      for (const ge of GRUESOS) {
        pares++;
        const e = F.entra({ tipo, grueso: gh }, { grueso: ge }), donde = `${ge} mm en ${tipo} de ${gh}`;
        if (e.fresa) {
          const f = F.leer(e.fresa.id);
          ok(f.diametro <= ge - F.HOLGURA_ENCAJE + 1e-9, `${donde}: la fresa ${e.fresa.id} entra en la caja con su holgura`);
          ok(f.largoUtil >= gh + 1, `${donde}: la fresa ${e.fresa.id} corta todo el grueso, más 1 mm`);
        } else {
          sin++;
          ok(typeof e.frase === "string" && e.frase.length > 10, `${donde}: sin fresa, dice por qué`);
          ok(!(Number(e.valores && e.valores.l) >= gh + 1), `${donde}: dice que no hay fresa y la que nombra (${e.valores && e.valores.d} mm) sí alcanza`);
          ok(!(Number(e.valores && e.valores.d) > F.MAQUINA.diametroMax), `${donde}: nombra una fresa de ${e.valores && e.valores.d} mm, que no cabe en la máquina`);
        }
      }
    }
  }
  ok(sin > 0 && sin < pares, `F.entra deja pasar unos pares y frena otros (${sin} de ${pares} sin fresa)`);
  // Lo que dice la guía: en terciado de 15 entra un acrílico de 4, 5, 6 u 8, y uno de 3 no.
  for (const ge of [4, 5, 6, 8]) ok(F.entra({ tipo: "terciado", grueso: 15 }, { grueso: ge }).fresa, `acrílico de ${ge} en terciado de 15: hay fresa`);
  const tres = F.entra({ tipo: "terciado", grueso: 15 }, { grueso: 3 });
  ok(!tres.fresa && String(tres.valores.d) === "2" && Number(tres.valores.l) === 8, "acrílico de 3 en terciado de 15: no hay fresa, y dice la de 2, que corta 8 mm");
  // F.paraProyecto con los gruesos del proyecto: la fresa entra en cada encaje que sí se puede cortar.
  for (const [tipo, g, gruesos] of [["terciado", 15, [15, 5]], ["terciado", 15, [15, 3, 6]], ["acrilico", 5, [5, 15]], ["mdf", 18, [18, 9]]]) {
    const f = F.leer(F.paraProyecto(tipo, g, "encaje-a-presion", gruesos).id);
    for (const x of gruesos) {
      if (F.entra({ tipo, grueso: g }, { grueso: x }).fresa) ok(f.diametro <= x - F.HOLGURA_ENCAJE + 1e-9, `${tipo} de ${g} con ${gruesos}: la fresa entra en el encaje de ${x}`);
    }
    ok(f.largoUtil >= g, `${tipo} de ${g} con ${gruesos}: la fresa corta todo su grueso`);
  }
  // Sin gruesos, o con el suyo solo, es la fresa de siempre.
  ok(F.paraProyecto("terciado", 15, "encaje-a-presion").id === F.paraProyecto("terciado", 15, "encaje-a-presion", [15]).id, "con un solo grueso, la fresa de siempre");
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de las fresas`);
process.exit(fallas ? 1 : 0);
