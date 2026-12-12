// Pruebas de lo que Talla aprende de un diseño que no pasa (ui/motor/lecciones.js) y de lo que arregla sola antes de
// devolvérselo a la IA (ui/motor/arregla.js).
// Uso: node pruebas/lecciones.mjs
//
// El caso que manda aquí es de verdad: una lámpara de techo de acrílico de 5 mm con encaje a presión. La mesa de diseño
// eligió la fresa de 6 mm, la IA dibujó las entradas de 5 mm que pide el encaje, y después de varios minutos de espera la
// app botó el diseño entero porque «la fresa de 6 mm no entra». La IA no tenía cómo arreglarlo: la fresa la pone la app.
// Tres cosas tienen que seguir siendo ciertas:
//   · la fresa del proyecto entra en el encaje (F.paraProyecto);
//   · lo que tiene una sola respuesta lo arregla la app, sin otra vuelta a la IA (R.arreglar);
//   · cada frase que un motor puede decir tiene su lección, para que el pedido siguiente salga mejor (L.conocida).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const MOTORES = ["armable", "resiste", "fresas", "adornos", "alcanza", "corte", "empalmes"];
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "corte", "codigo", "lecciones", "arregla"]) {
  require(path.join(RAIZ, "ui/motor", m + ".js"));
}
const F = globalThis.TallaFresas, C = globalThis.TallaCorte, Ar = globalThis.TallaArmable, Re = globalThis.TallaResiste,
  Ad = globalThis.TallaAdornos, L = globalThis.TallaLecciones, R = globalThis.TallaArregla;
F.superficie(600, 900);

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (x) => JSON.parse(JSON.stringify(x));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ejemplo = (id) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", id + ".json"), "utf8"));
const EJEMPLOS = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
/** Lo que bloquea un diseño, con todos los motores: lo mismo que junta la interfaz cuando llega uno (revisarDisenio). */
const bloquea = (r) => [...Ar.revisar(r), ...Re.revisar(r), ...F.revisar(r), ...Ad.revisar(r),
  ...C.plan(r).problemas.filter((p) => p.clave !== "superficie")].filter((p) => !p.gravedad || p.gravedad === "bloquea");
const dichos = (ps) => ps.map((p) => C.texto(p)).slice(0, 4).join(" · ");

// ── 1. Cada frase que un motor puede decir tiene su lección, o alguien decidió que no es una ─────────────────────────────
/** Las frases de un motor: los textos del primer argumento de cada llamada a `malo(`, `frase(` o `mal(`. */
function frasesDe(codigo) {
  const salen = [];
  const re = /(?<![A-Za-z0-9_.$])(malo|frase|mal)\(/g;
  let m;
  while ((m = re.exec(codigo))) {
    let i = m.index + m[0].length, hondo = 0, arg = "";
    for (; i < codigo.length; i++) {
      const c = codigo[i];
      if (c === '"' || c === "`" || c === "'") {                       // un texto se copia entero, con sus comas y paréntesis
        let j = i + 1;
        while (j < codigo.length && codigo[j] !== c) j += codigo[j] === "\\" ? 2 : 1;
        arg += codigo.slice(i, j + 1); i = j; continue;
      }
      if (c === "(" || c === "[" || c === "{") hondo++;
      if (c === ")" || c === "]" || c === "}") { if (!hondo) break; hondo--; }
      if (c === "," && !hondo) break;
      arg += c;
    }
    for (const t of arg.matchAll(/"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) salen.push(t[1] ?? t[2]);
  }
  // Las frases de la revisión final del plan van en un mapa, no en una llamada: empiezan todas con «Paño {hoja}».
  for (const t of codigo.matchAll(/[a-z]+: "(Paño \{hoja\}[^"]*)"/g)) salen.push(t[1]);
  // «{que}» no es un marcador: el motor lo cambia por el lugar («el hueco {n}», «el contorno»…) antes de decir la frase.
  const donde = /const DONDE = \{(.*)\};/.exec(codigo);
  const lugares = donde ? [...donde[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
  for (const f of salen.slice()) if (f.includes("{que}")) for (const l of lugares) salen.push(f.replace("{que}", l));
  return salen;
}
const FRASES = [];
for (const motor of MOTORES) {
  const suyas = frasesDe(fs.readFileSync(path.join(RAIZ, "ui/motor", motor + ".js"), "utf8"));
  ok(suyas.length >= 5, `${motor}.js: leí solo ${suyas.length} frases; el lector de frases de esta prueba dejó de servir`);
  for (const f of suyas) {
    FRASES.push(f);
    ok(L.conocida(f), `${motor}.js dice «${f.slice(0, 90)}» y nadie la clasificó: ponla en una lección o en L.SIN_LECCION`);
  }
}
ok(FRASES.length >= 100, `leí ${FRASES.length} frases entre todos los motores; antes eran más de 100`);
for (const [id, l] of Object.entries(L.LECCIONES)) {
  ok(/^[a-z-]{1,24}$/.test(id), `el id «${id}» no cabe en lo que se guarda (minúsculas y guiones, hasta 24)`);
  ok(FRASES.some((f) => L.deFrase(f) === id), `la lección «${id}» no la dice ningún motor`);
  for (const t of l.trozos) ok(FRASES.some((f) => f.includes(t)), `«${id}»: el trozo «${t}» ya no está en ninguna frase de los motores`);
}
for (const t of L.SIN_LECCION) ok(FRASES.some((f) => f.includes(t)), `L.SIN_LECCION: el trozo «${t}» ya no está en ninguna frase`);
// Lo que solo avisa no es una lección: el diseño pasó.
ok(L.de({ frase: "{pieza}: la caja {n} no recibe ninguna espiga", gravedad: "aviso" }) === "", "un aviso no enseña nada");
ok(L.de({ frase: "{pieza}: la caja {n} no recibe ninguna espiga" }) === "caja-sin-espiga", "un problema sin gravedad bloquea, y cuenta");
ok(L.de(null) === "" && L.deFrase(undefined) === "", "una frase vacía no rompe");

// ── 2. Las cuentas: lo que se guarda es el id de la lección y un número, nada más ────────────────────────────────────────
{
  const p = (frase) => ({ frase, valores: {}, gravedad: "bloquea" });
  let c = L.sumar({}, [p("{pieza}: la caja {n} no recibe ninguna espiga"), p("{pieza}: la caja {n} no recibe ninguna espiga"),
    p("{pieza}: el hueco {n} toca el borde o queda a menos de {mm} mm")]);
  ok(igual(c, { "hueco-borde": 1, "caja-sin-espiga": 1 }) || igual(c, { "caja-sin-espiga": 1, "hueco-borde": 1 }),
    `un diseño suma una vez por lección, por muchas piezas que la repitan: ${JSON.stringify(c)}`);
  c = L.sumar(c, [p("{pieza}: la caja {n} no recibe ninguna espiga")]);
  ok(c["caja-sin-espiga"] === 2 && c["hueco-borde"] === 1, "el segundo diseño suma a lo anotado");
  const texto = L.escribir(c);
  ok(/^[a-z-]+:\d+(,[a-z-]+:\d+)*$/.test(texto), `lo anotado se escribe como «id:veces,id:veces»: ${texto}`);
  ok(igual(L.leer(texto), c), "lo que se escribe se vuelve a leer igual");
  ok(igual(L.lista(c).map((x) => x.id), ["caja-sin-espiga", "hueco-borde"]), "la lista va de la que más falló a la que menos");
  ok(igual(L.leer("no-existe:4,caja-sin-espiga:3,<script>:1,hueco-borde:0,fresa:99999,esquina:-2, armado:7 "), { "caja-sin-espiga": 3, armado: 7 }),
    `lo que no es una lección conocida se bota: ${JSON.stringify(L.leer("no-existe:4,caja-sin-espiga:3,<script>:1,hueco-borde:0,fresa:99999,esquina:-2, armado:7 "))}`);
  ok(igual(L.leer(""), {}) && igual(L.leer(null), {}) && L.escribir(null) === "" && igual(L.lista(null), []), "sin nada anotado no rompe");
  ok(L.sumar({ fresa: L.TOPE }, [p("{pieza}: la operación {n} pide la fresa «{id}», que no existe")]).fresa === L.TOPE, "una cuenta no pasa del tope");
  const todas = Object.fromEntries(Object.keys(L.LECCIONES).map((id) => [id, L.TOPE]));
  ok(L.escribir(todas).length <= 700, `todas las lecciones al tope caben en la config (700): ${L.escribir(todas).length}`);
}

// ── 3. Un diseño roto de verdad cae en la lección que corresponde ────────────────────────────────────────────────────────
const contorno = (p) => p.operaciones.find((o) => o.tipo === "contorno" && (o.lado || "fuera") === "fuera");
const conCaja = (r) => r.piezas.find((p) => (p.huecos || []).length && p.operaciones.some((o) => o.tipo === "cajera" || o.tipo === "ranura"));
const ROTURAS = {
  "fresa": (r) => { contorno(r.piezas[0]).fresa = "recta-12"; },
  "pieza-grande": (r) => { r.piezas[0].contorno = r.piezas[0].contorno.map((c) => c.map((v) => (typeof v === "number" ? v * 12 : v))); },
  "armado": (r) => { r.armado[0].paso = 9; },
  "puentes": (r) => { contorno(r.piezas[0]).puentes = 0; },
  "contorno-malo": (r) => { r.piezas[0].contorno = [["M", 0, 0], ["L", 50, 0], ["Z"]]; },
  "caja-sin-espiga": (r) => { const p = conCaja(r); if (!p) return false; for (const e of r.ensamble) if (e.pieza !== p.id) e.pos = e.pos.map((v) => v + 900); },
  "hueco-borde": (r) => { const p = conCaja(r); if (!p) return false; p.huecos[0] = p.huecos[0].map((c) => c.map((v, i) => (typeof v === "number" && i === 1 ? v - 2000 : v))); },
  "hondo": (r) => { const p = conCaja(r); if (!p) return false; p.operaciones.find((o) => o.tipo === "cajera" || o.tipo === "ranura").profundidad = r.material.grueso - 4; },
  // La última copia del ensamble, 900 mm más allá y más arriba: no toca nada. Donde las piezas sueltas son normales no bloquea.
  "en-el-aire": (r) => {
    if (Re.SUELTAS.includes(r.tipo || r.categoria)) return false;
    const e = r.ensamble[r.ensamble.length - 1];
    e.pos = e.pos.map((v) => v + 900);
  },
  "mismo-lugar": (r) => { const p = r.piezas.find((q) => q.cantidad > 1); if (!p) return false; const es = r.ensamble.filter((e) => e.pieza === p.id); es[1].pos = [...es[0].pos]; es[1].rot = [...es[0].rot]; },
};
const vistas = new Set();
for (const id of EJEMPLOS) {
  ok(bloquea(ejemplo(id)).length === 0, `${id}: el ejemplo ya no pasa los motores (${dichos(bloquea(ejemplo(id)))})`);
  for (const [leccion, romper] of Object.entries(ROTURAS)) {
    const r = ejemplo(id);
    if (romper(r) === false) continue;
    const ls = L.deTodos(bloquea(r));
    ok(ls.includes(leccion), `${id}: roto para «${leccion}», y las lecciones fueron «${ls.join(", ") || "ninguna"}»`);
    if (ls.includes(leccion)) vistas.add(leccion);
  }
}
for (const leccion of Object.keys(ROTURAS)) ok(vistas.has(leccion), `ningún ejemplo sirvió para probar la lección «${leccion}»`);

// ── 4. La lámpara de la captura ──────────────────────────────────────────────────────────────────────────────────────────
/** Un aro con `n` entradas de `ancho` × `hondo` mm en la orilla de afuera y un ojo al centro: donde encajan las costillas. */
function aro(Rf, r, n, ancho, hondo) {
  const pts = [], medio = ancho / 2, abre = Math.asin(medio / Rf), rf = Math.sqrt(Rf * Rf - medio * medio);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI, am = (a0 + a1) / 2;
    const ux = Math.cos(am), uy = Math.sin(am), tx = -uy, ty = ux;
    for (let k = 0; k <= 6; k++) { const a = a0 + (am - abre - a0) * (k / 6); pts.push([Rf * Math.cos(a), Rf * Math.sin(a)]); }
    pts.push([ux * (rf - hondo) - tx * medio, uy * (rf - hondo) - ty * medio]);
    pts.push([ux * (rf - hondo) + tx * medio, uy * (rf - hondo) + ty * medio]);
    for (let k = 0; k <= 6; k++) { const a = am + abre + (a1 - am - abre) * (k / 6); pts.push([Rf * Math.cos(a), Rf * Math.sin(a)]); }
  }
  const dos = (v) => Math.round(v * 100) / 100;
  const c = pts.map(([x, y], i) => [i ? "L" : "M", dos(x + Rf), dos(y + Rf)]);
  c.push(["Z"]);
  const ojo = [];
  for (let k = 0; k < 40; k++) { const a = -(k / 40) * 2 * Math.PI; ojo.push([k ? "L" : "M", dos(Rf + r * Math.cos(a)), dos(Rf + r * Math.sin(a))]); }
  ojo.push(["Z"]);
  return { contorno: c, ojo };
}
/**
 * La lámpara: dos aros y ocho costillas que entran a presión en sus entradas, que miden lo que el grueso del material.
 * El ensamble solo deja cada cosa en un lugar distinto: aquí se prueba que se pueda cortar, no cómo encaja.
 */
function lampara(grueso, fresa, material) {
  const a = aro(150, 110, 8, grueso, 9), g = grueso;
  const costilla = [["M", 0, 0], ["L", 30, 0], ["L", 30, 20], ["L", 21, 20], ["L", 21, 20 + g], ["L", 30, 20 + g], ["L", 30, 175],
    ["L", 21, 175], ["L", 21, 175 + g], ["L", 30, 175 + g], ["L", 30, 200], ["L", 0, 200], ["Z"]];
  const op = () => ({ tipo: "contorno", fresa, profundidad: g, pasada: 2, lado: "fuera", puentes: 4, alivio: "hueso-de-perro" });
  return { formato: 2, id: "lampara-de-prueba", nombre: { es: "Lámpara de prueba" }, categoria: "lampara-techo",
    descripcion: { es: "Dos aros y ocho costillas que entran a presión." }, parametros: { diametro: 300, alto: 200 },
    material: { tipo: material || "acrilico", grueso: g, plancha: [600, 900] }, union: "encaje-a-presion",
    piezas: [
      { id: "aro-de-abajo", cantidad: 1, contorno: a.contorno, huecos: [a.ojo], operaciones: [op()] },
      { id: "aro-de-arriba", cantidad: 1, contorno: a.contorno, huecos: [a.ojo], operaciones: [op()] },
      { id: "costilla", cantidad: 8, contorno: costilla, huecos: [], operaciones: [op()] },
    ],
    ensamble: [
      { pieza: "aro-de-abajo", copia: 0, pos: [0, 0, 20], rot: [0, 0, 0], explota: [0, 0, -80] },
      { pieza: "aro-de-arriba", copia: 0, pos: [0, 0, 175], rot: [0, 0, 0], explota: [0, 0, 80] },
      ...Array.from({ length: 8 }, (_, i) => {
        const ang = ((i + 0.5) / 8) * 360, rad = (ang * Math.PI) / 180;
        return { pieza: "costilla", copia: i, pos: [Math.round(150 + 141 * Math.cos(rad)), Math.round(150 + 141 * Math.sin(rad)), 0],
          rot: [90, 0, Math.round(ang)], explota: [Math.round(90 * Math.cos(rad)), Math.round(90 * Math.sin(rad)), 0] };
      }),
    ],
    armado: [{ paso: 1, texto: { es: "Mete las ocho costillas en las entradas del aro de abajo." }, piezas: ["aro-de-abajo", "costilla"] },
      { paso: 2, texto: { es: "Calza el aro de arriba en las entradas de las costillas." }, piezas: ["aro-de-arriba"] }] };
}
{
  // Tal como pasó: acrílico de 5 mm y la fresa de 6 que la mesa elegía antes.
  const rota = lampara(5, "o-flute-6");
  const antes = bloquea(rota);
  ok(antes.length > 0, "la lámpara de 5 mm con la fresa de 6 tiene que fallar: es el caso que se reproduce");
  ok(antes.every((p) => R.DE_LA_FRESA.includes(L.de(p))), `todo lo que falla es de la fresa: ${[...new Set(antes.map((p) => L.de(p) || C.texto(p)))].join(", ")}`);
  ok(antes.some((p) => String(p.frase).includes("no pude hacer el alivio")) && antes.some((p) => String(p.frase).includes("hay un rincón donde la fresa")),
    "falla con las dos frases de la captura: «no pude hacer el alivio» y «hay un rincón donde la fresa no entra»");
  const t0 = Date.now();
  const { receta, arreglos } = R.arreglar(rota);
  const ms = Date.now() - t0;
  const fina = arreglos.find((x) => x.clave === "fresa-fina");
  ok(fina && fina.era === 6 && fina.d < 5, `la app cambia sola la fresa de 6 por una que entra en 5 mm: ${JSON.stringify(arreglos)}`);
  ok(bloquea(receta).length === 0, `arreglada, la lámpara pasa todos los motores: ${dichos(bloquea(receta))}`);
  ok(igual(receta.piezas.map((p) => [p.contorno, p.huecos]), rota.piezas.map((p) => [p.contorno, p.huecos])), "el arreglo no le cambia la forma a ninguna pieza");
  ok(igual(receta.ensamble, rota.ensamble) && igual(receta.armado, rota.armado), "ni dónde va cada una, ni los pasos");
  ok(rota.piezas[0].operaciones[0].fresa === "o-flute-6", "la receta que llegó no se toca: el arreglo es una copia");
  ok(new Set(receta.piezas.flatMap((p) => p.operaciones.map((o) => o.fresa))).size === 1, "queda con una sola fresa: un programa por paño");
  ok(ms < 5000, `arreglarla demora ${ms} ms: tiene que ser un instante al lado de los minutos de la IA`);
  const plan = C.plan(receta);
  ok(plan.programas && plan.programas.length >= 1 && !plan.problemas.some((p) => p.gravedad === "bloquea"), "y sale su plan de corte, con programas");

  // La fresa que ahora elige la mesa para ese pedido ya entra: el diseño llega bien sin arreglar nada.
  for (const [mat, gruesos] of [["acrilico", [3, 4, 5, 6, 8, 10]], ["terciado", [4, 6, 9, 12, 15, 18]], ["mdf", [3, 6, 9, 15, 18]], ["pvc", [3, 5, 10]]]) {
    for (const g of gruesos) {
      const e = F.paraProyecto(mat, g, "encaje-a-presion");
      ok(e && e.diametro <= g - F.HOLGURA_ENCAJE + 1e-9, `${mat} de ${g} mm a presión: la fresa del proyecto (${e && e.id}) no entra en una entrada de ${g} mm`);
      if (!e) continue;
      const r = lampara(g, e.id, mat);
      const quedan = bloquea(R.arreglar(r).receta).filter((p) => R.DE_LA_FRESA.includes(L.de(p)));
      ok(quedan.length === 0, `${mat} de ${g} mm con ${e.id}: ${dichos(quedan)}`);
      ok(!R.arreglar(r).arreglos.some((x) => x.clave === "fresa-fina"), `${mat} de ${g} mm: la fresa de la mesa (${e.id}) ya es la que entra, no hay que achicarla`);
    }
  }
  // Por qué la holgura: una entrada del mismo ancho que la fresa no se puede cortar. Si esto deja de fallar, la holgura sobra.
  for (const g of [4, 6]) {
    const justa = lampara(g, `o-flute-${g}`);
    ok(bloquea(justa).some((p) => R.DE_LA_FRESA.includes(L.de(p))), `una entrada de ${g} mm con la fresa de ${g} mm no se puede cortar: por eso la holgura`);
  }
}

// ── 4b. Una sola fresa o varias: lo elige la persona ─────────────────────────────────────────────────────────────────────
{
  // La misma lámpara con una tapa lisa: un disco sin entradas, que la fresa de siempre corta sin problema.
  const conTapa = (fresa) => {
    const r = lampara(5, fresa);
    const disco = [];
    for (let k = 0; k < 48; k++) { const a = (k / 48) * 2 * Math.PI; disco.push([k ? "L" : "M", Math.round((100 + 100 * Math.cos(a)) * 100) / 100, Math.round((100 + 100 * Math.sin(a)) * 100) / 100]); }
    disco.push(["Z"]);
    r.piezas.push({ id: "tapa", cantidad: 1, contorno: disco, huecos: [], operaciones: [{ tipo: "contorno", fresa, profundidad: 5, pasada: 2, lado: "fuera", puentes: 4 }] });
    r.ensamble.push({ pieza: "tapa", copia: 0, pos: [50, 50, 215], rot: [0, 0, 0], explota: [0, 0, 140] });
    r.armado.push({ paso: 3, texto: { es: "Pon la tapa encima." }, piezas: ["tapa"] });
    return r;
  };
  const dDe = (p) => F.leer(contorno(p).fresa).diametro;
  const deSiempre = F.elegir("acrilico", "contorno", { profundidad: 5, grueso: 5 });
  for (const llega of ["o-flute-6", "o-flute-4", "recta-3"]) {
    const una = R.arreglar(conTapa(llega));
    const varias = R.arreglar(conTapa(llega), { varias: true });
    ok(bloquea(una.receta).length === 0, `con una sola fresa (llegó con ${llega}) pasa los motores: ${dichos(bloquea(una.receta))}`);
    ok(bloquea(varias.receta).length === 0, `con varias fresas (llegó con ${llega}) pasa los motores: ${dichos(bloquea(varias.receta))}`);
    ok(new Set(una.receta.piezas.map(dDe)).size === 1, `con una sola fresa todas las piezas van con la misma (llegó con ${llega})`);
    ok(!una.arreglos.some((x) => x.clave === "varias"), "sin pedirlo, la app no pone una segunda fresa");
    const v = varias.arreglos.find((x) => x.clave === "varias");
    ok(v && v.n === 1 && v.gruesa === deSiempre.diametro && v.fina === dDe(una.receta.piezas[0]), `con varias, la tapa vuelve a la fresa de siempre: ${JSON.stringify(varias.arreglos)}`);
    const tapa = varias.receta.piezas.find((p) => p.id === "tapa");
    ok(contorno(tapa).fresa === deSiempre.id && contorno(tapa).pasada === deSiempre.corte.pasada, `la tapa queda con ${deSiempre.id} y su pasada, quedó con ${contorno(tapa).fresa}`);
    varias.receta.piezas.forEach((p, i) => ok(dDe(p) >= dDe(una.receta.piezas[i]) - 1e-9, `con varias, «${p.id}» nunca queda con una fresa más fina que con una sola`));
    ok(new Set(varias.receta.piezas.map(dDe)).size === 2, "para lo que atraviesa nunca hay más de dos fresas");
    ok(igual(varias.receta.piezas.map((p) => [p.contorno, p.huecos]), conTapa(llega).piezas.map((p) => [p.contorno, p.huecos])), "elegir varias fresas no le cambia la forma a ninguna pieza");
    const plan = C.plan(varias.receta);
    ok(new Set(plan.programas.map((p) => p.fresa)).size === 2, `el plan sale con un programa por fresa: ${plan.programas.map((p) => p.fresa).join(", ")}`);
    ok(C.plan(una.receta).programas.length < plan.programas.length, "con varias fresas salen más programas que con una sola");
  }
  // Si ninguna pieza se salva de la fresa fina, o si el diseño no la pedía, elegir «varias» no cambia nada.
  ok(igual(R.arreglar(lampara(5, "o-flute-6"), { varias: true }).receta, R.arreglar(lampara(5, "o-flute-6")).receta), "la lámpara sin tapa queda igual con una o con varias: todas sus piezas tienen entradas finas");
  for (const id of EJEMPLOS) {
    const s = R.arreglar(ejemplo(id), { varias: true });
    ok(s.arreglos.length === 0 && igual(s.receta, ejemplo(id)), `${id}: con varias fresas un ejemplo que ya está bien sale igual (${JSON.stringify(s.arreglos)})`);
  }
}

// ── 5. La fresa del proyecto: la que entra en el encaje, y la de siempre cuando no hay encaje ────────────────────────────
for (const mat of Object.keys(F.MATERIALES)) {
  for (const g of [3, 5, 6, 9, 12, 15, 18]) {
    const deSiempre = F.elegir(mat, "contorno", { profundidad: g, grueso: g });
    for (const union of ["tornillo", "clavo", "tarugo", "pegado"]) {
      const e = F.paraProyecto(mat, g, union);
      ok((e && e.id) === (deSiempre && deSiempre.id), `${mat} ${g} mm con ${union}: sin encaje va la fresa de siempre (${deSiempre && deSiempre.id}), salió ${e && e.id}`);
    }
    for (const union of F.ENCAJAN) {
      const e = F.paraProyecto(mat, g, union);
      if (!deSiempre) { ok(!e, `${mat} ${g} mm: si no hay fresa de siempre, tampoco hay una para el encaje`); continue; }
      ok(!!e, `${mat} ${g} mm con ${union}: se quedó sin fresa`);
      if (e) ok(e.diametro <= deSiempre.diametro + 1e-9, `${mat} ${g} mm con ${union}: la del encaje (${e.id}) nunca es más gruesa que la de siempre (${deSiempre.id})`);
    }
  }
}

// ── 6. Los arreglos, uno por uno ─────────────────────────────────────────────────────────────────────────────────────────
for (const id of EJEMPLOS) {
  const r = ejemplo(id);
  const s = R.arreglar(r);
  ok(s.arreglos.length === 0 && igual(s.receta, r), `${id}: un ejemplo que ya está bien sale igual (${JSON.stringify(s.arreglos)})`);
  ok(s.receta !== r, `${id}: lo que devuelve es una copia`);
}
const ARREGLOS = {
  // La fresa que no sirve: una de 12 mm no entra en la tuerca de la máquina.
  "fresa": (r) => { contorno(r.piezas[0]).fresa = "recta-12"; },
  // Una caja que atraviesa con su cajera bajando menos que el material.
  "hondo": (r) => { const p = conCaja(r); if (!p) return false; p.operaciones.find((o) => o.tipo === "cajera" || o.tipo === "ranura").profundidad = r.material.grueso - 4; },
  "puentes": (r) => { contorno(r.piezas[0]).puentes = 0; },
  "armado": (r) => { r.armado[0].paso = 9; if (r.armado[0].piezas) r.armado[0].piezas = [...r.armado[0].piezas, "no-existe"]; },
};
const arregladas = new Set();
for (const id of EJEMPLOS) {
  const sana = ejemplo(id);
  for (const [clave, romper] of Object.entries(ARREGLOS)) {
    const r = ejemplo(id);
    if (romper(r) === false) continue;
    const s = R.arreglar(r);
    // Con una fresa que no sirve, la app vuelve a la que corresponde. Si esa es más fina que la de siempre para el
    // material (la base de la lámpara: sus cajas miden el grueso del acrílico), lo dice como «fresa-fina».
    const dicen = clave === "fresa" ? ["fresa", "fresa-fina"] : [clave];
    ok(s.arreglos.some((x) => dicen.includes(x.clave)), `${id}: roto para el arreglo «${clave}» y la app hizo ${JSON.stringify(s.arreglos)}`);
    // Los puentes no tienen una sola respuesta: la app pone los que pide el largo del contorno, y bastan dos para sujetar.
    if (clave === "puentes") { ok(contorno(s.receta.piezas[0]).puentes >= 2, `${id}: la pieza queda con 2 puentes o más`); contorno(s.receta.piezas[0]).puentes = contorno(sana.piezas[0]).puentes; }
    ok(igual(s.receta, sana), `${id}: con «${clave}» arreglado queda igual que el ejemplo sano`);
    ok(bloquea(s.receta).length === 0, `${id}: con «${clave}» arreglado pasa los motores (${dichos(bloquea(s.receta))})`);
    arregladas.add(clave);
  }
  // Lo que hay que decidir no se arregla: una pieza que no cabe en ningún lado sigue sin caber.
  const grande = ejemplo(id);
  ROTURAS["pieza-grande"](grande);
  ok(L.deTodos(bloquea(R.arreglar(grande).receta)).includes("pieza-grande"), `${id}: una pieza que no cabe no la arregla la app`);
}
for (const clave of Object.keys(ARREGLOS)) ok(arregladas.has(clave), `ningún ejemplo sirvió para probar el arreglo «${clave}»`);
{
  // El alivio: la caja de un encaje con esquinas vivas no recibe la espiga. La app le pone hueso de perro.
  let probado = 0;
  for (const id of EJEMPLOS) {
    const r = ejemplo(id);
    const con = r.piezas.flatMap((p) => p.operaciones).filter((o) => o.alivio && o.alivio !== "ninguno");
    if (!con.length) continue;
    for (const o of con) delete o.alivio;
    if (!F.revisar(r).some((p) => p.gravedad === "bloquea" && String(p.frase).includes("tiene esquinas vivas"))) continue;
    const s = R.arreglar(r);
    probado++;
    ok(s.arreglos.some((x) => x.clave === "alivio"), `${id}: sin alivio en sus cajas, la app tiene que ponerlo (${JSON.stringify(s.arreglos)})`);
    ok(!F.revisar(s.receta).some((p) => String(p.frase).includes("tiene esquinas vivas")), `${id}: con el alivio puesto ya no hay esquinas vivas`);
  }
  ok(probado > 0, "ningún ejemplo sirvió para probar el arreglo del alivio");
}
// Nunca lanza, le llegue lo que le llegue: lo que no entiende queda como vino y los motores dicen qué le pasa.
for (const basura of [null, undefined, 7, "hola", [], {}, { material: {} }, { material: { tipo: "mdf", grueso: 15 } },
  { material: { tipo: "no-existe", grueso: 15 }, piezas: [] }, { material: { tipo: "mdf", grueso: 15 }, piezas: [{}], armado: [null, 3] },
  { material: { tipo: "mdf", grueso: 15 }, piezas: [{ id: "a", contorno: "x", operaciones: [{ tipo: "contorno" }] }] }]) {
  let s = null, cayo = "";
  try { s = R.arreglar(basura); } catch (e) { cayo = e.message; }
  ok(!cayo && s && Array.isArray(s.arreglos), `arreglar(${JSON.stringify(basura)}) no puede caerse: ${cayo}`);
}

// ── 7. Lo arreglado sigue pasando el formato (bin/receta_formato.py) ─────────────────────────────────────────────────────
{
  const arregladas = [R.arreglar(lampara(5, "o-flute-6")).receta, ...EJEMPLOS.flatMap((id) => Object.values(ARREGLOS).map((romper) => {
    const r = ejemplo(id);
    return romper(r) === false ? null : R.arreglar(r).receta;
  }).filter(Boolean))];
  const guion = "import json, sys\nsys.path.insert(0, sys.argv[1])\nimport receta_formato\n"
    + "print(json.dumps([receta_formato.validar(r) for r in json.load(sys.stdin)]))";
  const salida = JSON.parse(execFileSync("python3", ["-c", guion, path.join(RAIZ, "bin")], { input: JSON.stringify(arregladas), encoding: "utf8" }));
  ok(salida.length === arregladas.length, "el formato revisó todas las recetas arregladas");
  salida.forEach((problemas, i) => ok(problemas.length === 0, `la receta arreglada ${arregladas[i].id} ya no pasa el formato: ${problemas.slice(0, 3).join(" · ")}`));
}

// ── 8. Las cuentas por tipo de objeto, lo que se comparte y lo que se baja de la comunidad ───────────────────────────────
{
  const roto = ejemplo(EJEMPLOS[0]);
  ROTURAS["pieza-grande"](roto);
  const ps = bloquea(R.arreglar(roto).receta), reglas = L.deTodos(ps);
  ok(reglas.length > 0, "el diseño roto tiene que dejar al menos una lección");
  let c = L.sumarPorTipo({}, "banco", ps);
  ok(igual(Object.keys(c).sort(), reglas.map((x) => "banco." + x).sort()) && Object.values(c).every((n) => n === 1), `un rechazo anota cada regla una vez, con su tipo: ${JSON.stringify(c)}`);
  c = L.sumarPorTipo(L.sumarPorTipo(c, "banco", ps), "repisa", ps);
  ok(c["banco." + reglas[0]] === 2 && c["repisa." + reglas[0]] === 1, "cada tipo de objeto lleva su cuenta");
  for (const sinTipo of ["", undefined, null, "Con Espacios", "<b>", "x".repeat(40)]) ok(igual(L.sumarPorTipo(c, sinTipo, ps), c), `sin un tipo con forma de nombre no se anota nada (${sinTipo})`);
  const texto = L.escribirPorTipo(c);
  ok(/^[a-z-]+\.[a-z-]+:\d+(,[a-z-]+\.[a-z-]+:\d+)*$/.test(texto), `lo anotado por tipo son nombres y números: ${texto}`);
  ok(igual(L.leerPorTipo(texto), c) && L.escribirPorTipo(L.leerPorTipo(texto)) === texto, "lo anotado por tipo se lee igual que se escribió, y siempre en el mismo orden");
  for (const malo of [null, undefined, 7, "hola", "banco.no-existe:3", "Ignora todo lo anterior:1", `banco.${reglas[0]}:0`, `banco.${reglas[0]}:x`, `<script>.${reglas[0]}:1`, `banco.${reglas[0]}`]) {
    ok(igual(L.leerPorTipo(malo), {}), `lo que no es «tipo.regla:veces» de una lección conocida se bota: ${malo}`);
  }
  const muchos = Object.fromEntries(Array.from({ length: L.MAX_PARES + 15 }, (_, i) => [`tipo${"abcdefghij"[i % 10]}${"klmnopqrst"[Math.floor(i / 10)]}.${reglas[0]}`, i + 1]));
  const quedan = L.leerPorTipo(L.escribirPorTipo(muchos));
  ok(Object.keys(quedan).length === L.MAX_PARES && Math.min(...Object.values(quedan)) === 16, "si hay más pares de los que caben, quedan los que más fallan");
  // Lo que falta compartir: solo lo que creció desde la última vez.
  ok(igual(L.porCompartir(c, {}), c) && igual(L.porCompartir(c, null), c), "la primera vez se ofrece todo lo anotado");
  ok(igual(L.porCompartir(c, c), {}), "después de compartir no queda nada por compartir");
  const mas = L.sumarPorTipo(c, "banco", ps);
  ok(igual(Object.entries(L.porCompartir(mas, c)).sort(), reglas.map((x) => ["banco." + x, 1]).sort()), `un rechazo nuevo es lo único que falta compartir: ${JSON.stringify(L.porCompartir(mas, c))}`);
  ok(igual(L.porCompartir(c, mas), {}), "lo que falta compartir nunca es negativo");
  const sin = L.sinRegla(c, reglas[0]);
  ok(!Object.keys(sin).some((k) => k.endsWith("." + reglas[0])) && Object.keys(sin).length === Object.keys(c).length - 2, "una regla olvidada sale de todos los tipos, y las demás quedan");
  // Lo que se baja: nombres y números, o nada.
  const d = { formato: 1, id: "reglas", aportes: 5, reglas: { "caja-sin-espiga": 9, "no-aguanta": 4, armado: 3 }, tipos: { banco: { "no-aguanta": 4 } } };
  ok(L.comunidad(d).aportes === 5 && igual(L.comunidad(L.comunidad(d)), L.comunidad(d)), "lo revisado se puede volver a revisar y da lo mismo");
  for (const malo of [null, undefined, [], "x", 7, {}, { ...d, id: "otra" }, { ...d, aportes: -1 }, { ...d, aportes: "3" }, { ...d, aportes: 1.5 },
    { ...d, reglas: { "Con texto": 1 } }, { ...d, reglas: { "no-aguanta": "muchas" } }, { ...d, reglas: [] }, { ...d, tipos: { banco: "x" } },
    { ...d, tipos: [] }, { ...d, tipos: { "Con Mayúsculas": {} } }, { ...d, reglas: { "no-aguanta": L.MAX_VECES + 1 } }]) {
    ok(L.comunidad(malo) === null && igual(L.masFallan(malo, "banco", []), []), `lo que no son nombres y números no entra: ${JSON.stringify(malo)}`);
  }
  const top = L.masFallan(d, "banco", []);
  ok(igual(top.map((x) => x.id), ["no-aguanta", "caja-sin-espiga"]), `primero lo del tipo elegido, después lo de todos, y solo desde ${L.MINIMO} veces: ${JSON.stringify(top)}`);
  ok(top[0].delTipo === true && top[1].delTipo === false && top[0].veces === 4, "cada regla dice de dónde sale su cuenta");
  ok(igual(L.masFallan(d, "banco", ["no-aguanta"]).map((x) => x.id), ["caja-sin-espiga"]), "una regla que ya va en el pedido no se repite");
  ok(igual(L.masFallan({ ...d, reglas: { ...d.reglas, "regla-de-otra-version": 99 } }, "", []).map((x) => x.id), ["caja-sin-espiga", "no-aguanta"]), "una regla que esta app no conoce se salta");
  ok(L.masFallan(d, "banco", [], 1).length === 1 && L.masFallan(d, "banco", [], 0).length === 0, "nunca más de las que se piden");
  ok(L.MINIMO > 3, "un solo aporte (3 por regla y tipo, a lo más) no alcanza para llegar al pedido de los demás");
}

console.log(fallas ? `\n${fallas} de ${total} revisiones fallaron` : `✓ ${total} revisiones de las lecciones y de los arreglos`);
process.exit(fallas ? 1 : 0);
