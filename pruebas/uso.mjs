// Pruebas de «Cómo se usa» (ui/motor/uso.js): el proyecto terminado y en su lugar, con lo que lleva puesto.
// Uso: node pruebas/uso.mjs
//
// No se compara ninguna imagen: se revisan propiedades de lo que el motor arma.
//   1. Nada de lo que se dibuja se topa con una pieza. Solo el cable puede cruzar una: pasa por donde tenga que pasar.
//   2. Cada cuerpo de uso es un sólido que el 3D sabe dibujar, con un material que el visor conoce.
//   3. Cada cosa queda donde va: la ampolleta sobre el hoyo del cable, la persona sentada en el asiento y con el respaldo
//      a la espalda, los platos sobre la cubierta, el colchón sobre la plataforma, la pared del lado donde se apoya.
//   4. Lo que no se sabe no se inventa: una lámpara sin dónde poner la ampolleta lo dice y no la dibuja.
//   5. La receta no cambia: lo de uso se arma al dibujar y no queda en ella.
//   6. Lo que la interfaz repite del motor, y que cada tipo de objeto tenga decidido dónde vive.
// Los muebles de prueba están en pruebas/uso_casos.mjs, a tamaño real: las muestras de la mesa de diseño son miniaturas.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { casos } from "./uso_casos.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "muestras", "uso", "visor"]) {
  require(path.join(RAIZ, `ui/motor/${m}.js`));
}
const G = globalThis.TallaGeo, C = globalThis.TallaCuerpos, M = globalThis.TallaMuestras, U = globalThis.TallaUso, V = globalThis.TallaVisor;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const cerca = (a, b, mm = 0.6) => Math.abs(a - b) <= mm;

/** El lugar y el cable: lo único de uso que puede tocar o cruzar una pieza. */
const exento = (c) => ["mesa", "pared", "techo"].includes(c.que) || c.parte === "cable" || c.parte === "enchufe";
const cajaDe = (cs) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of cs) { const k = C.caja(c); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); } }
  return { min, max };
};
const de = (u, que, parte) => u.cuerpos.filter((c) => c.que === que && (!parte || c.parte === parte));

/** Lo que vale para cualquier proyecto: devuelve las piezas ya puestas donde se dibujan (levantadas, si van colgadas). */
function revisar(nombre, receta, u) {
  const antes = JSON.stringify(receta);
  const con = U.con(receta, u);
  ok(JSON.stringify(receta) === antes, `${nombre}: la receta no cambia al armar lo de uso`);
  const piezas = C.de({ ...con, cuerpos: undefined });
  ok(!u.cuerpos.length ? con === receta : Array.isArray(con.cuerpos) && con.cuerpos.length === (receta.cuerpos || []).length + u.cuerpos.length,
    `${nombre}: lo que se dibuja lleva todos los cuerpos de uso, y sin ellos es la misma receta`);
  ok(new Set(u.cuerpos.map((c) => c.id)).size === u.cuerpos.length, `${nombre}: cada cuerpo de uso tiene su nombre`);
  ok(JSON.stringify(u.lleva) === JSON.stringify([...new Set(u.cuerpos.map((c) => c.que))]), `${nombre}: «lleva» dice los grupos que se dibujaron`);
  ok(u.sube >= 0 && (u.sube === 0 || ["pared", "techo"].includes(u.lugar)), `${nombre}: solo se levanta lo que va en la pared o cuelga`);
  for (const c of u.cuerpos) {
    ok(c.clase === "uso" && U.GRUPOS.includes(c.que) && typeof c.parte === "string" && c.parte, `${nombre}: ${c.id} es de un grupo conocido`);
    ok(V.MATERIALES[c.material] && c.material.startsWith("uso-"), `${nombre}: ${c.id} lleva un material que el visor conoce (${c.material})`);
    ok(c.explota.every((v) => v === 0), `${nombre}: ${c.id} no se mueve al abrir el proyecto`);
    ok(G.extruir({ contorno: c.contorno, huecos: [], grueso: c.grueso }).length > 0, `${nombre}: ${c.id} se puede dibujar`);
    const k = C.caja(c);
    ok([...k.min, ...k.max].every(Number.isFinite), `${nombre}: ${c.id} tiene medidas`);
    if (!exento(c)) ok(!U.choca(c, piezas), `${nombre}: ${c.id} no se topa con ninguna pieza`);
  }
  // El lugar queda fuera del proyecto: la mesa debajo, el techo arriba, la pared por fuera y hasta el suelo.
  const k = piezas.length ? cajaDe(piezas) : null;
  for (const c of u.cuerpos) {
    const b = C.caja(c);
    if (c.que === "mesa") ok(cerca(b.max[2], k.min[2]) && b.min[0] < k.min[0] && b.max[0] > k.max[0] && b.min[1] < k.min[1] && b.max[1] > k.max[1],
      `${nombre}: la mesa queda justo debajo del proyecto y lo pasa por los cuatro lados`);
    if (c.que === "techo") ok(b.min[2] > k.max[2] + 100, `${nombre}: el techo queda sobre el proyecto`);
    if (c.que === "pared") {
      const fuera = [0, 1].some((e) => b.min[e] >= k.max[e] - 0.01 || b.max[e] <= k.min[e] + 0.01);
      ok(fuera && cerca(b.min[2], 0) && b.max[2] > k.max[2] && k.min[2] >= 190, `${nombre}: la pared queda por fuera, va del suelo hasta arriba, y el proyecto está colgado`);
    }
  }
  return { piezas, k, con };
}

// ── 1. Los muebles a tamaño real ─────────────────────────────────────────
const CASOS = casos();
const U_DE = {};
for (const [nombre, { receta, espera }] of Object.entries(CASOS)) {
  const u = (U_DE[nombre] = U.de(receta));
  const { piezas, k } = revisar(nombre, receta, u);
  ok(u.lugar === espera.lugar, `${nombre}: vive en «${espera.lugar}» (dice «${u.lugar}»)`);
  ok(JSON.stringify([...u.lleva].sort()) === JSON.stringify([...espera.lleva].sort()), `${nombre}: lleva ${espera.lleva.join(", ") || "nada"} (lleva ${u.lleva.join(", ") || "nada"})`);
  ok(u.avisos.length === espera.avisos, `${nombre}: ${espera.avisos} avisos (hay ${u.avisos.length}${u.avisos.length ? ": " + u.avisos[0].frase.slice(0, 50) : ""})`);
  ok(u.avisos.every((a) => typeof a.frase === "string" && a.frase.endsWith(".") && a.valores && typeof a.valores === "object"), `${nombre}: cada aviso es una frase entera`);
  const tabla = (id, copia = 0) => C.caja(piezas.find((c) => c.id === id && (c.copia || 0) === copia));

  // La persona de pie: mide 1,70 m, pisa el suelo y queda al lado, sin pisar el proyecto.
  if (["mesa", "mesa-centro", "escritorio", "cama", "estante", "lampara-pie"].includes(nombre)) {
    const p = cajaDe(de(u, "persona"));
    ok(cerca(p.max[2] - p.min[2], U.PERSONA.alto, 1) && cerca(p.min[2], k.min[2]), `${nombre}: la persona mide ${U.PERSONA.alto} mm y pisa el suelo`);
    ok(p.min[0] >= k.max[0] + U.PERSONA.al_lado - 1, `${nombre}: la persona queda al lado del proyecto`);
  }
  // La persona sentada: los pies en el suelo, sentada a la altura del asiento, y mirando hacia donde no hay respaldo.
  const sentada = { silla: [1, -1, 450], "silla-al-reves": [1, 1, 450], "silla-de-lado": [0, -1, 450], banco: [1, -1, 450], "piso-bar": [1, -1, 750], sofa: [1, -1, 480] }[nombre];
  if (sentada) {
    const [eje, lado, alto] = sentada, cuerpo = C.caja(de(u, "persona", "cuerpo")[0]), cabeza = C.caja(de(u, "persona", "cabeza")[0]);
    ok(cerca(cuerpo.min[2], 0) && cerca(cuerpo.max[2], alto + 600), `${nombre}: sentada a ${alto} mm, con los pies en el suelo (de ${cuerpo.min[2]} a ${cuerpo.max[2]})`);
    ok(cabeza.min[2] > alto + 600 && cabeza.max[2] < alto + 900, `${nombre}: la cabeza va sobre los hombros`);
    const asiento = nombre === "sofa" ? C.caja(de(u, "cojin")[0]) : tabla("asiento");
    // Los pies pasan del canto del asiento hacia donde mira, y por el otro lado no.
    const pasa = lado < 0 ? asiento.min[eje] - cuerpo.min[eje] : cuerpo.max[eje] - asiento.max[eje];
    const atras = lado < 0 ? cuerpo.max[eje] - asiento.max[eje] : asiento.min[eje] - cuerpo.min[eje];
    ok(pasa > 100 && atras < 30, `${nombre}: mira hacia ${lado < 0 ? "−" : "+"}${"xy"[eje]} (los pies pasan ${Math.round(pasa)} mm y la espalda ${Math.round(atras)})`);
  }
  if (nombre === "sofa") {
    const c = C.caja(de(u, "cojin")[0]), a = tabla("asiento");
    ok(cerca(c.min[2], a.max[2]) && c.min[0] >= a.min[0] && c.max[0] <= a.max[0] && c.min[1] >= a.min[1] && c.max[1] <= a.max[1], "sofa: el cojín va sobre el asiento, sin pasarse");
  }
  if (nombre === "base-de-baile") {
    const p = cajaDe(de(u, "persona")), t = tabla("tarima");
    ok(cerca(p.min[2], t.max[2]) && p.min[0] > t.min[0] && p.max[0] < t.max[0], "base-de-baile: la persona está parada encima de la tarima");
  }

  // Lo que va sobre una cubierta: apoyado en ella y sin salirse.
  const sobre = { mesa: ["loza", "cubierta"], "mesa-centro": ["libro", "cubierta"], escritorio: ["computador", "cubierta"], cama: ["colchon", "plataforma"] }[nombre];
  if (sobre) {
    const t = tabla(sobre[1]), cs = de(u, sobre[0]), b = cajaDe(cs);
    ok(cerca(b.min[2], t.max[2]) && b.min[0] >= t.min[0] && b.max[0] <= t.max[0] && b.min[1] >= t.min[1] && b.max[1] <= t.max[1],
      `${nombre}: lo que lleva encima se apoya en la ${sobre[1]} y no se sale de ella`);
  }
  if (nombre === "mesa") ok(de(u, "loza", "plato").length === 4 && de(u, "loza", "vaso").length === 4, `mesa: cuatro puestos, cada uno con su plato y su vaso (${de(u, "loza", "plato").length} y ${de(u, "loza", "vaso").length})`);
  if (nombre === "mesa-centro") ok(de(u, "libro", "libro").length === 1 && de(u, "libro", "taza").length === 1, "mesa-centro: un libro y una taza");
  if (nombre === "escritorio") ok(de(u, "computador").length === 2, "escritorio: el computador, con su base y su pantalla");
  if (nombre === "cama") {
    const al = C.caja(de(u, "colchon", "almohada")[0]), col = C.caja(de(u, "colchon", "colchon")[0]);
    ok(cerca(al.min[2], col.max[2]) && (al.min[0] + al.max[0]) / 2 < (col.min[0] + col.max[0]) / 2 - 400, "cama: la almohada va sobre el colchón, del lado de la cabecera");
  }
  if (nombre === "estante") {
    const ls = de(u, "libros");
    const niveles = new Set(ls.map((c) => Math.round(C.caja(c).min[2])));
    ok(ls.length >= 12 && niveles.size >= 4, `estante: libros en varias baldas (${ls.length} libros en ${niveles.size} baldas)`);
    ok([...niveles].every((z) => piezas.some((c) => c.id === "balda" && cerca(C.caja(c).max[2], z, 1))), "estante: cada libro está parado en una balda");
    ok(Math.max(...niveles) < 1700, "estante: la tapa de arriba queda libre");
  }
  if (nombre === "maceta") {
    const hs = de(u, "planta");
    ok(hs.length === 3 && cajaDe(hs).max[2] > k.max[2] + 100 && cajaDe(hs).min[2] < k.max[2], `maceta: tres hojas que salen de adentro (${hs.length})`);
    ok(!u.lleva.includes("persona"), "maceta: al lado de algo tan chico no va una persona, que taparía el dibujo");
  }

  // La pared: del lado donde el proyecto apoya su tabla de plano.
  if (espera.muro) {
    const p = C.caja(de(u, "pared")[0]), e = espera.muro.eje;
    ok(espera.muro.lado < 0 ? p.max[e] <= k.min[e] + 0.01 : p.min[e] >= k.max[e] - 0.01, `${nombre}: la pared queda del lado ${espera.muro.lado < 0 ? "−" : "+"}${"xy"[e]}`);
    const ls = cajaDe(de(u, "libros")), balda = tabla("balda");
    ok(ls.min[e] - balda.min[e] < 20, `${nombre}: los libros van contra la pared`);
  }
  if (nombre === "reloj") {
    const cara = tabla("cara"), eje = C.caja(de(u, "agujas", "eje")[0]), ag = cajaDe(de(u, "agujas"));
    ok(cerca((eje.min[0] + eje.max[0]) / 2, 150, 1) && cerca((eje.min[2] + eje.max[2]) / 2, (cara.min[2] + cara.max[2]) / 2, 1), "reloj: las agujas salen del hoyo del centro");
    ok(ag.max[1] <= cara.min[1] && ag.min[1] > cara.min[1] - 12, "reloj: las agujas van por delante de la cara, pegadas a ella");
    ok(de(u, "agujas").length === 3, "reloj: la hora, los minutos y el eje");
  }
  if (nombre === "espejo") {
    const v = C.caja(de(u, "vidrio")[0]), m = tabla("marco");
    ok(cerca(v.min[0], m.min[0] + 50) && cerca(v.max[0], m.max[0] - 50) && cerca(v.min[2], m.min[2] + 50) && cerca(v.max[2], m.max[2] - 50) && v.min[1] >= m.min[1] && v.max[1] <= m.max[1],
      "espejo: el espejo llena la abertura del marco");
  }
  if (nombre === "espejo-sin-marco") {
    const v = C.caja(de(u, "vidrio")[0]), m = tabla("tabla");
    ok(v.max[1] <= m.min[1] && v.min[0] > m.min[0] && v.max[0] < m.max[0] && v.min[2] > m.min[2] && v.max[2] < m.max[2], "espejo-sin-marco: el espejo va por delante de la tabla y es más chico que ella");
  }

  // La luz.
  if (u.lleva.includes("luz")) {
    const amp = de(u, "luz", "ampolleta"), soq = de(u, "luz", "soquete"), cables = de(u, "luz", "cable");
    ok(soq.length === 1 && amp.length >= 8 && cables.length >= 1, `${nombre}: un soquete, la ampolleta y su cable`);
    // La ampolleta mide lo que dice la hoja de datos: 60 mm de diámetro, y 107 mm de largo contando la rosca que entra al soquete.
    const ejeZ = Math.abs(C.direccion([0, 0, 1], soq[0].rot)[2]) > 0.99;
    const a = cajaDe(amp), s = C.caja(soq[0]), i = ejeZ ? 2 : Math.abs(C.direccion([0, 0, 1], soq[0].rot)[1]) > 0.99 ? 1 : 0, o = (i + 1) % 3;
    ok(cerca(a.max[o] - a.min[o], U.AMPOLLETA.diametro, 0.8), `${nombre}: la ampolleta mide ${U.AMPOLLETA.diametro} mm de diámetro (${(a.max[o] - a.min[o]).toFixed(1)})`);
    ok(cerca(a.max[i] - a.min[i], U.AMPOLLETA.largo - U.SOQUETE.entra, 0.8), `${nombre}: de la ampolleta se ven ${U.AMPOLLETA.largo - U.SOQUETE.entra} mm fuera del soquete`);
    ok(cerca(Math.min(Math.abs(a.min[i] - s.max[i]), Math.abs(a.max[i] - s.min[i])), 0), `${nombre}: la ampolleta sale del soquete`);
    ok(cerca((a.min[o] + a.max[o]) / 2, (s.min[o] + s.max[o]) / 2), `${nombre}: la ampolleta y el soquete van en el mismo eje`);
  }
  if (espera.por === "hoyo") {
    // El soquete va sobre el hoyo del cable, apoyado en la cara de esa pieza.
    const dueno = { lampara: "base", "lampara-pie": "plato", "lampara-techo": "tapa" }[nombre], t = tabla(dueno), s = C.caja(de(u, "luz", "soquete")[0]);
    const hoyo = piezas.find((c) => c.id === dueno).huecos[0], hp = G.leerContorno(hoyo), hk = G.caja(hp);
    const centro = C.puntoGlobal([hk.x + hk.ancho / 2, hk.y + hk.alto / 2], 0, piezas.find((c) => c.id === dueno).pos, piezas.find((c) => c.id === dueno).rot);
    ok(cerca((s.min[0] + s.max[0]) / 2, centro[0]) && cerca((s.min[1] + s.max[1]) / 2, centro[1]), `${nombre}: el soquete va sobre el hoyo del cable`);
    ok(nombre === "lampara-techo" ? cerca(s.max[2], t.min[2]) : cerca(s.min[2], t.max[2]), `${nombre}: el soquete se apoya en la cara de la pieza del hoyo`);
  }
  if (nombre === "lampara" || nombre === "lampara-pie" || nombre === "lampara-sin-hoyo") {
    const cs = cajaDe(de(u, "luz", "cable")), e = C.caja(de(u, "luz", "enchufe")[0]);
    ok(cerca(cs.min[2], k.min[2], 1) && cerca(e.min[2], k.min[2]) && (e.min[0] > k.max[0] + 100 || e.max[0] < k.min[0] - 100), `${nombre}: el cable baja hasta la superficie y llega a un enchufe, fuera del proyecto`);
  }
  if (nombre === "lampara-techo") {
    const cs = cajaDe(de(u, "luz", "cable")), techo = C.caja(de(u, "techo")[0]), amp = cajaDe(de(u, "luz", "ampolleta")), tapa = tabla("tapa");
    ok(cerca(cs.max[2], techo.min[2]) && amp.max[2] < tapa.min[2], "lampara-techo: la ampolleta cuelga bajo la tapa y el cable sube hasta el techo");
    ok(u.sube >= 300, `lampara-techo: se dibuja colgada, no en el suelo (sube ${u.sube})`);
  }
  if (nombre === "aplique") {
    const cs = cajaDe(de(u, "luz", "cable")), pared = C.caja(de(u, "pared")[0]);
    ok(cerca(cs.max[1], pared.min[1], 2.5), "aplique: el cable llega a la pared");
  }
  if (nombre === "lampara-plana") ok(/no dice dónde va la ampolleta/.test(u.avisos[0].frase), "lampara-plana: sin pantalla ni hoyo, la ampolleta no se inventa y se dice");
  if (nombre === "lampara-sin-hoyo") ok(/no trae un hoyo para el cable/.test(u.avisos[0].frase), "lampara-sin-hoyo: se dice que falta el hoyo del cable");

  // Los juegos.
  if (nombre === "bartop") {
    const p = C.caja(de(u, "pantalla")[0]), m = tabla("marco"), bs = de(u, "botones"), panel = tabla("panel");
    ok(cerca(p.min[0], m.min[0] + 50) && cerca(p.max[0], m.max[0] - 50) && cerca(p.min[2], m.min[2] + 40) && cerca(p.max[2], m.min[2] + 260), "bartop: la pantalla llena la abertura del marco");
    ok(bs.length === 3 && bs.every((b) => { const c = C.caja(b); return c.min[2] < panel.min[2] && c.max[2] > panel.max[2] && cerca(c.max[0] - c.min[0], 28.4, 0.5); }),
      `bartop: tres botones, cada uno en su recorte y asomado por las dos caras del panel (${bs.length})`);
  }
  if (nombre === "taca-taca") {
    const ms = de(u, "mangos", "mango"), bola = de(u, "mangos", "pelota"), cancha = tabla("cancha");
    const lados = ms.map((c) => (C.caja(c).min[1] > 700 ? "fondo" : C.caja(c).max[1] < -100 ? "frente" : "?"));
    ok(ms.length === 2 && lados.includes("fondo") && lados.includes("frente"), `taca-taca: un mango en la punta de cada barra, alternando el lado (${lados.join(", ")})`);
    ok(ms.every((c) => cerca((C.caja(c).min[2] + C.caja(c).max[2]) / 2, 70)), "taca-taca: cada mango va en el eje de su barra");
    const b = cajaDe(bola);
    ok(bola.length >= 5 && cerca(b.min[2], cancha.max[2]) && cerca(b.max[2] - b.min[2], 34) && b.min[0] > cancha.min[0] && b.max[0] < cancha.max[0], "taca-taca: la pelota está sobre la cancha");
  }
}

// ── 2. Las muestras y los ejemplos: nada se topa, todo se dibuja, y no demora ──
let peor = 0, quien = "";
const medir = (nombre, r) => {
  const t0 = performance.now(), u = U.de(r), ms = performance.now() - t0;
  if (ms > peor) { peor = ms; quien = nombre; }
  revisar(nombre, r, u);
  return u;
};
for (const t of Object.keys(M.PERFILES)) {
  for (const e of Object.keys(M.ESTILOS)) {
    const r = M.estilo(e, t, {});
    if (!r) continue;
    const u = medir(`la muestra ${t} ${e}`, { ...r, categoria: t });
    ok(u.lugar === (U.LUGAR[t] || ""), `la muestra ${t} ${e}: vive donde dice su tipo`);
    if (U.LUGAR[t] && U.LUGAR[t] !== "suelo") ok(u.lleva.includes(U.LUGAR[t]), `la muestra ${t} ${e}: se dibuja su ${U.LUGAR[t]}`);
  }
}
const ejemplos = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json"));
const EJ = {};
for (const f of ejemplos) EJ[f.replace(".json", "")] = medir(`el ejemplo ${f}`, JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")));
ok(EJ["lampara-de-mesa"].lleva.includes("luz") && !EJ["lampara-de-mesa"].avisos.length, "la lámpara de ejemplo lleva su ampolleta sobre el hoyo del cable, sin avisos");
ok(EJ["banco-nordico"].lleva.includes("persona"), "el banco de ejemplo lleva a alguien sentado");
ok(EJ["repisa-con-barra"].lleva.includes("pared") && EJ["repisa-con-barra"].lleva.includes("libros") && EJ["repisa-con-barra"].sube > 0, "la repisa de ejemplo se dibuja colgada en su pared, con libros");
ok(EJ["caja-sin-tornillos"].lleva.join() === "mesa", "la caja de ejemplo va sobre una mesa");
ok(peor < 1500, `armar lo de uso no demora (lo peor: ${peor.toFixed(0)} ms en ${quien})`);

// ── 3. Lo que no es una receta no rompe nada ─────────────────────────────
for (const [nombre, r] of [["nada", null], ["un texto", "lampara"], ["vacío", {}], ["solo el tipo", { categoria: "lampara" }],
  ["piezas que no son", { categoria: "silla", piezas: "x", ensamble: [{ pos: "a" }, null] }],
  ["un contorno roto", { categoria: "lampara", material: { grueso: 15 }, piezas: [{ id: "a", contorno: [["M", "x"], ["L"]] }], ensamble: [{ pieza: "a", pos: [0, 0, 0] }] }],
  ["medidas que no son números", { categoria: "mesa", material: { grueso: 15 }, piezas: [{ id: "a", contorno: [["M", 0, 0], ["L", 1e400, 0], ["L", 5, NaN], ["Z"]] }], ensamble: [{ pieza: "a", pos: [0, 0, 0] }] }]]) {
  let u = null, lanza = "";
  try { u = U.de(r); U.con(r && typeof r === "object" ? r : {}, u); } catch (e) { lanza = e.message; }
  ok(!lanza && u && Array.isArray(u.cuerpos) && Array.isArray(u.avisos) && Array.isArray(u.necesita) && Array.isArray(u.lleva), `${nombre}: no rompe nada${lanza ? " (" + lanza + ")" : ""}`);
  ok(!u || u.cuerpos.every((c) => [...c.pos, c.grueso].every(Number.isFinite)), `${nombre}: no se dibuja nada sin medidas`);
}

// ── 4. Lo que el motor dice y lo que la interfaz repite ──────────────────
ok(U.AMPOLLETA.diametro === 60 && U.AMPOLLETA.largo === 107, "la ampolleta mide lo de su hoja de datos: 60 mm de diámetro y 107 mm de largo");
const tipos = Object.keys(M.PERFILES);
//: Los tipos de los que Talla no sabe dónde van. Un tipo nuevo se decide: o tiene lugar, o entra aquí.
const SIN_LUGAR = ["letrero", "repuesto", "pieza"];
for (const t of tipos) ok(!!U.LUGAR[t] !== SIN_LUGAR.includes(t), `el tipo ${t} tiene decidido dónde vive (o que no se sabe)`);
for (const t of [...Object.keys(U.LUGAR), ...Object.keys(U.NECESITA), ...U.CON_LUZ, ...Object.keys(U.SOBRE), ...Object.values(U.PERSONA_EN).flat()]) {
  ok(tipos.includes(t), `«${t}» es un tipo de objeto que existe`);
}
for (const t of U.CON_LUZ) ok(/ampolleta/.test((U.NECESITA[t] || []).join(" ")) && /parte eléctrica no es de Talla/.test(U.NECESITA[t].join(" ")), `${t}: lo que necesita nombra la ampolleta y dice que la parte eléctrica no es de Talla`);
for (const [t, donde] of Object.entries(U.LUGAR)) {
  if (donde === "pared") ok(/pared/.test((U.NECESITA[t] || []).join(" ")), `${t}: lo que necesita dice cómo se fija a la pared`);
}

//: El código propio de la interfaz, entero: la entrada (ui/app.js) y cada módulo de ui/app/.
const app = ["ui/app.js", ...fs.readdirSync(path.join(RAIZ, "ui/app")).filter((f) => f.endsWith(".js")).sort().map((f) => "ui/app/" + f)]
  .map((f) => fs.readFileSync(path.join(RAIZ, f), "utf8")).join("\n");
const en = JSON.parse(fs.readFileSync(path.join(RAIZ, "ui/idiomas/en.json"), "utf8")).textos;
const bloque = (app.match(/const USO_LLEVA = \{([\s\S]*?)\n\};/) || [])[1] || "";
const nombres = Object.fromEntries([...bloque.matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
ok(JSON.stringify(Object.keys(nombres).sort()) === JSON.stringify([...U.GRUPOS].sort()), `la interfaz nombra cada grupo que el motor dibuja (${Object.keys(nombres).length} de ${U.GRUPOS.length})`);
const dibujados = new Set([...Object.values(U_DE), ...Object.values(EJ)].flatMap((u) => u.lleva));
for (const g of U.GRUPOS) ok(dibujados.has(g), `el grupo «${g}» se dibuja en algún caso de prueba`);
const frases = [...Object.values(nombres), ...new Set(Object.values(U.NECESITA).flat()), ...new Set(Object.values(U_DE).flatMap((u) => u.avisos.map((a) => a.frase))),
  "Cómo se usa", "Míralo en uso", "Deja solo las piezas", "En uso", "Lo que le falta para usarse", "Talla dibuja el proyecto terminado y en su lugar, con esto:",
  "Lo que se dibuja en uso es una referencia. No se corta, no está en la lista de compra y ninguna revisión lo mira."];
for (const f of frases) ok(typeof en[f] === "string" && en[f] && en[f] !== f, `está en inglés: «${f.slice(0, 60)}»`);
ok(new Set(Object.values(U_DE).flatMap((u) => u.avisos.map((a) => a.frase))).size === 2, "los casos pasan por los dos avisos de la ampolleta");
const pagina = fs.readFileSync(path.join(RAIZ, "ui/index.html"), "utf8");
ok(pagina.indexOf("motor/cuerpos.js") < pagina.indexOf("motor/uso.js") && pagina.indexOf("motor/uso.js") < pagina.indexOf("motor/visor.js") && pagina.includes('<script src="motor/uso.js"></script>'),
  "la página carga uso.js después de cuerpos.js y antes del visor");

if (fallas) { console.log(`\n${fallas} de ${total} revisiones de «Cómo se usa» fallaron`); process.exit(1); }
console.log(`✓ ${total} revisiones de «Cómo se usa» (lo peor: ${peor.toFixed(0)} ms)`);
