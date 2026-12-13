// Pruebas del diseño por etapas (ui/motor/etapas.js) y de los encajes que pone Talla (ui/motor/encajes.js).
// Uso: node pruebas/etapas.mjs
//
// Un diseño nuevo se pide en cuatro etapas: la idea, las formas, los encajes y el armado. Se revisan propiedades:
//   1. Cada problema va a la etapa que lo puede arreglar, y lo que la persona ya vio no detiene las que vienen.
//   2. Una forma que se sale de su rectángulo de la etapa 1 se ve; una que queda dentro, no.
//   3. Lo que el pedido le dice a la IA sobre cómo se gira una pieza (GIROS en bin/receta_etapas.py) es lo que hace el motor.
//   4. Los encajes que pone Talla se arman: cada caja recibe su espiga, ningún hueco pisa a otro, las copias reciben lo
//      mismo y nada se corta en el macizo. Vale para los tres casos que sabe: la espiga en T, la caja que reciben dos
//      espigas (la pata del medio de un banco de tres patas) y las medias ranuras de dos piezas que se cruzan (las aletas y
//      los aros de una lámpara). Lo que no sabe hacer lo dice y no toca la receta. Sin esta mitad, un `poner` que no hace
//      nada pasaría.
//   5. Cuando le falta una decisión (dos piezas que se cruzan en dos lugares, un apoyo donde no cabe una espiga de las de
//      siempre, copias que tendrían que quedar distintas), dice los casos con las maneras que sabe dibujar, y con una
//      decisión por caso dibuja: lo mismo de arriba, y además la decisión se ve en el dibujo y las copias que se separan
//      siguen en su lugar. Una respuesta que no es de la lista no dibuja nada.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "corte", "lecciones", "arregla", "etapas", "encajes"]) {
  require(path.join(RAIZ, "ui/motor", f + ".js"));
}
const Et = globalThis.TallaEtapas, En = globalThis.TallaEncajes, A = globalThis.TallaArmable, L = globalThis.TallaLecciones;
const F = globalThis.TallaFresas, C = globalThis.TallaCorte, Ar = globalThis.TallaArregla;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
F.superficie(600, 900);   // la superficie de corte medida: sin ella, nada pasa a código
const bloquea = (ps) => ps.filter((p) => p.gravedad === "bloquea").map(A.texto);

// ── 1. Las etapas y a cuál va cada problema ──
ok(JSON.stringify(Et.IDS) === JSON.stringify(["idea", "formas", "encajes", "armado"]), "las cuatro etapas, en orden");
for (const id of Et.IDS) {
  ok(Et.de(id) && Et.de(id).nombre && Et.de(id).hace, `${id}: nombre y qué hace, para la pantalla`);
  for (const l of Et.LECCIONES_DE[id]) ok(l in L.LECCIONES, `${id}: la lección «${l}» no existe en ui/motor/lecciones.js`);
}
const de = (leccion) => ({ frase: L.LECCIONES[leccion].frases ? L.LECCIONES[leccion].frases[0] : leccion, valores: {} });
// Una frase de verdad de cada lección: la que la clasifica (L.de) tiene que dar esa lección.
const frase = {};
for (const id of Object.keys(L.LECCIONES)) {
  const f = (L.LECCIONES[id].trozos || L.LECCIONES[id].frases || [])[0];
  if (f) frase[id] = { frase: f, valores: {} };
}
const con = (leccion) => frase[leccion] || de(leccion);
const conLeccion = Object.keys(frase).filter((l) => L.de(frase[l]) === l);
ok(conLeccion.length >= 5, "hay frases con su lección para probar el reparto");
for (const l of conLeccion) {
  const suya = Et.IDS.findIndex((id) => Et.LECCIONES_DE[id].includes(l));
  if (suya < 0) continue;
  for (let ahora = 0; ahora < Et.IDS.length; ahora++) {
    const r = Et.repartir([frase[l]], ahora, []);
    const donde = Et.IDS.map((id, i) => (Et.LECCIONES_DE[id].includes(l) ? i : -1)).filter((i) => i >= 0);
    if (donde.includes(ahora)) ok(r.ahora.length === 1, `«${l}» en la etapa ${ahora}: es de esta etapa`);
    else if (Math.min(...donde) < ahora) ok(r.antes && r.antes.indice === Math.min(...donde), `«${l}» en la etapa ${ahora}: vuelve a la ${Math.min(...donde)}`);
    else ok(r.luego.length === 1 && !r.ahora.length && !r.antes, `«${l}» en la etapa ${ahora}: es de una etapa que viene y no se cobra ahora`);
  }
}
{
  const sinLeccion = { frase: "algo que ningún motor dice", valores: {} };
  ok(Et.repartir([sinLeccion], 2, []).ahora.length === 1, "un problema sin lección es de la etapa que acaba de llegar");
  const p = conLeccion.map((l) => frase[l])[0];
  const r = Et.repartir([p, sinLeccion], 3, [Et.clave(p)]);
  ok(r.conocidos.length === 1 && !r.conocidos.includes(sinLeccion), "lo que la persona ya vio no detiene la etapa");
  ok(Et.clave({ frase: "a {x}", valores: { x: 1 } }) !== Et.clave({ frase: "a {x}", valores: { x: 2 } }), "la clave mira los valores");
  // De varios problemas de etapas anteriores, se vuelve a la más temprana.
  const idea = conLeccion.find((l) => Et.LECCIONES_DE.idea.includes(l) && !Et.LECCIONES_DE.formas.includes(l));
  const formas = conLeccion.find((l) => Et.LECCIONES_DE.formas.includes(l) && !Et.LECCIONES_DE.idea.includes(l));
  if (idea && formas) {
    const r2 = Et.repartir([frase[formas], frase[idea]], 3, []);
    ok(r2.antes && r2.antes.indice === 0, "de dos etapas anteriores, se vuelve a la más temprana");
  }
}

// ── Un banco de prueba: el boceto de la etapa 1, con las formas como sus rectángulos ──
const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
const op = (n) => [{ tipo: "contorno", fresa: "recta-6", profundidad: 15, pasada: 3, lado: "fuera", puentes: n }];
function banco(g = 15, union = "caja-y-espiga") {
  const x1 = 560 - 60 - g;
  return {
    formato: 2, id: "banco-de-prueba", categoria: "banco", nombre: { es: "Banco de prueba", en: "Test bench" },
    descripcion: { es: "Un banco.", en: "A bench." }, material: { tipo: "terciado", grueso: g, plancha: [1220, 2440] }, union,
    piezas: [{ id: "asiento", cantidad: 1, contorno: rect(560, 280), operaciones: op(6) },
      { id: "lateral", cantidad: 2, contorno: rect(280, 420), operaciones: op(6) },
      { id: "faldon", cantidad: 1, contorno: rect(x1 - 60 - g, 100), operaciones: op(4) }],
    ensamble: [{ pieza: "asiento", copia: 0, pos: [0, 0, 420], rot: [0, 0, 0], explota: [0, 0, 200] },
      { pieza: "lateral", copia: 0, pos: [60, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "lateral", copia: 1, pos: [x1, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "faldon", copia: 0, pos: [60 + g, 155, 320], rot: [90, 0, 0], explota: [0, 0, -100] }],
  };
}

// ── 2. La forma dentro de su rectángulo ──
{
  const b = banco(), rects = Et.rectangulos(b);
  ok(rects.asiento[0] === 560 && rects.asiento[1] === 280, "el rectángulo del asiento es el del boceto");
  ok(!Et.fueraDelRectangulo(b, rects).length, "el boceto cabe en sus propios rectángulos");
  const redondo = copia(b);
  redondo.piezas[0].contorno = [["M", 20, 0], ["L", 540, 0], ["A", 20, 20, 0, 0, 1, 560, 20], ["L", 560, 260],
    ["A", 20, 20, 0, 0, 1, 540, 280], ["L", 20, 280], ["A", 20, 20, 0, 0, 1, 0, 260], ["L", 0, 20], ["A", 20, 20, 0, 0, 1, 20, 0], ["Z"]];
  ok(!Et.fueraDelRectangulo(redondo, rects).length, "esquinas redondeadas dentro del rectángulo: pasa");
  const grande = copia(b);
  grande.piezas[2].contorno = rect(500, 100);
  const f = Et.fueraDelRectangulo(grande, rects);
  ok(f.length === 1 && f[0].valores.pieza === "faldon" && f[0].gravedad === "bloquea", "una forma más ancha que su rectángulo se ve");
  const curva = copia(b);
  curva.piezas[0].contorno = [["M", 0, 0], ["L", 560, 0], ["L", 560, 280], ["Q", 280, 400, 0, 280], ["Z"]];
  ok(Et.fueraDelRectangulo(curva, rects).length === 1, "una curva que se sale se mide dibujada, no por sus números");
}

// ── 2b. Las formas que se conservan cuando la idea se corrige ──
// La IA miró el dibujo y la idea se corrigió: las formas se hacen de nuevo. Una pieza que en la idea sigue igual (su
// rectángulo, su frase, su cantidad, su material y el giro de sus copias) conserva la forma que ya tenía, aunque se mueva.
// Lo demás queda como su rectángulo, para que lo dibuje la IA. Se revisa por invariante: lo conservado es la pieza de
// antes punto por punto, lo que falta es el rectángulo del boceto nuevo, y ninguna receta de entrada cambia.
{
  const ideaDe = (r, frases = {}) => ({ nombre: r.nombre, descripcion: r.descripcion,
    piezas: r.piezas.map((p) => { const [a, b] = Et.rectangulos(r)[p.id]; return { id: p.id, cantidad: p.cantidad, ancho: a, alto: b, forma: frases[p.id] || `Forma de ${p.id}.` }; }),
    ensamble: r.ensamble });
  const boceto = banco(), ideaAntes = ideaDe(boceto);
  // Las formas de antes: el asiento redondeado con una manilla calada, la pata con su arco, el faldón biselado.
  const antes = copia(boceto);
  antes.piezas[0].contorno = [["M", 20, 0], ["L", 540, 0], ["Q", 560, 0, 560, 20], ["L", 560, 260], ["Q", 560, 280, 540, 280], ["L", 20, 280], ["Q", 0, 280, 0, 260], ["L", 0, 20], ["Q", 0, 0, 20, 0], ["Z"]];
  antes.piezas[0].huecos = [[["M", 240, 130], ["L", 320, 130], ["L", 320, 150], ["L", 240, 150], ["Z"]]];
  antes.piezas[0].adornos = [{ motivo: "estrella", modo: "grabado", x: 100, y: 140, tamano: 40, giro: 0 }];
  antes.piezas[1].contorno = [["M", 0, 0], ["L", 60, 0], ["Q", 140, 110, 220, 0], ["L", 280, 0], ["L", 280, 420], ["L", 0, 420], ["Z"]];
  antes.piezas[2].contorno = [["M", 20, 0], ["L", 390, 0], ["L", 410, 20], ["L", 410, 100], ["L", 0, 100], ["L", 0, 20], ["Z"]];
  const forma = (r, id) => JSON.stringify(r.piezas.find((p) => p.id === id));
  const esRect = (r, id) => { const p = r.piezas.find((x) => x.id === id), [a, b] = Et.rectangulos(r)[id]; return JSON.stringify(p.contorno) === JSON.stringify(rect(a, b)) && !p.huecos && !p.adornos; };
  const fotos = () => [JSON.stringify(boceto), JSON.stringify(antes), JSON.stringify(ideaAntes)];
  const intactas = fotos();

  // a) La idea solo mueve una pieza: todas conservan su forma, y no falta ninguna.
  const movida = copia(boceto);
  movida.ensamble[3].pos = [75, 100, 320];
  let c = Et.conservar(movida, ideaDe(movida), antes, ideaAntes, []);
  ok(JSON.stringify(c.conservadas) === JSON.stringify(["asiento", "lateral", "faldon"]) && !c.faltan.length && !c.porCorregir.length,
    `una pieza que solo se mueve conserva su forma, y las demás también (${JSON.stringify(c.conservadas)}, faltan ${JSON.stringify(c.faltan)})`);
  for (const id of ["asiento", "lateral", "faldon"]) ok(forma(c.receta, id) === forma(antes, id), `${id}: queda la pieza de antes, entera (forma, huecos, adornos, operaciones)`);
  ok(JSON.stringify(c.receta.ensamble) === JSON.stringify(movida.ensamble), "y el ensamble es el de la idea corregida");
  ok(!Et.fueraDelRectangulo(c.receta, Et.rectangulos(movida)).length, "lo conservado cabe en sus rectángulos de la idea corregida");
  c.receta.piezas[0].contorno[0][1] = 999;
  ok(antes.piezas[0].contorno[0][1] === 20, "lo que devuelve es una copia: cambiarla no toca el diseño de antes");

  // b) Lo que cambia en la idea se dibuja de nuevo, y solo eso. Una prueba por cada cosa que puede cambiar.
  const casos = {
    "su rectángulo": (r, i) => { r.piezas[2].contorno = rect(380, 100); i.piezas[2].ancho = 380; },
    "la frase de su forma": (r, i) => { i.piezas[2].forma = "Un faldón con un arco calado."; },
    "su cantidad": (r, i) => { r.piezas[2].cantidad = 2; i.piezas[2].cantidad = 2; r.ensamble.push({ pieza: "faldon", copia: 1, pos: [75, 60, 320], rot: [90, 0, 0], explota: [0, 0, -100] }); },
    "el giro de una copia": (r) => { r.ensamble[3].rot = [90, 0, 180]; },
  };
  for (const [que, cambia] of Object.entries(casos)) {
    const r = copia(boceto), i = ideaDe(boceto);
    cambia(r, i);
    if (que !== "su rectángulo" && que !== "su cantidad") i.ensamble = r.ensamble;
    c = Et.conservar(r, i, antes, ideaAntes, []);
    ok(JSON.stringify(c.conservadas) === JSON.stringify(["asiento", "lateral"]) && c.faltan.length === 1 && c.faltan[0].id === "faldon",
      `si cambia ${que} del faldón, el faldón se dibuja de nuevo y las otras dos se conservan (${JSON.stringify(c.conservadas)} / ${JSON.stringify(c.faltan)})`);
    ok(esRect(c.receta, "faldon"), `${que}: el faldón queda como su rectángulo del boceto nuevo`);
    ok(c.faltan[0].ancho === Math.round(Et.rectangulos(r).faldon[0]) && c.faltan[0].alto === 100, `${que}: y dice cuánto mide ese rectángulo`);
    ok(forma(c.receta, "asiento") === forma(antes, "asiento") && forma(c.receta, "lateral") === forma(antes, "lateral"), `${que}: las otras dos, iguales punto por punto`);
  }

  // c) Una pieza nueva falta; una que la idea quitó no vuelve.
  const otra = copia(boceto), iOtra = ideaDe(boceto);
  otra.piezas.push({ id: "travesano", cantidad: 1, contorno: rect(410, 60), operaciones: op(4) });
  otra.ensamble.push({ pieza: "travesano", copia: 0, pos: [75, 155, 100], rot: [90, 0, 0], explota: [0, 0, -100] });
  iOtra.piezas.push({ id: "travesano", cantidad: 1, ancho: 410, alto: 60, forma: "Un travesaño recto." });
  otra.piezas.splice(2, 1); otra.ensamble.splice(3, 1); iOtra.piezas.splice(2, 1);
  c = Et.conservar(otra, iOtra, antes, ideaAntes, []);
  ok(JSON.stringify(c.conservadas) === JSON.stringify(["asiento", "lateral"]) && JSON.stringify(c.faltan.map((f) => f.id)) === JSON.stringify(["travesano"]),
    "una pieza nueva se dibuja; las que siguen se conservan");
  ok(!c.receta.piezas.some((p) => p.id === "faldon"), "y la pieza que la idea quitó no vuelve con lo conservado");

  // d) Lo que la IA vio en una pieza: va con su forma de antes, para corregirla sobre ella, y no cuenta como conservada.
  c = Et.conservar(movida, ideaDe(movida), antes, ideaAntes, ["faldon", "no-existe"]);
  ok(JSON.stringify(c.conservadas) === JSON.stringify(["asiento", "lateral"]) && JSON.stringify(c.porCorregir) === JSON.stringify(["faldon"]) && !c.faltan.length,
    "una pieza por corregir va aparte de las conservadas");
  ok(forma(c.receta, "faldon") === forma(antes, "faldon"), "y va con la forma que tenía: se corrige sobre ella");
  const cambiada = copia(boceto), iCambiada = ideaDe(boceto);
  iCambiada.piezas[2].forma = "Otra forma.";
  c = Et.conservar(cambiada, iCambiada, antes, ideaAntes, ["faldon"]);
  ok(!c.porCorregir.length && c.faltan.length === 1 && esRect(c.receta, "faldon"), "si además cambió en la idea, se dibuja de nuevo desde su rectángulo");

  // e) Otro material u otro grueso en el diseño: no se conserva ninguna (las operaciones de antes ya no sirven).
  for (const [que, cambia] of [["otro grueso", (r) => { r.material.grueso = 18; }], ["otro material", (r) => { r.material.tipo = "mdf"; }],
    ["otros materiales", (r) => { r.materiales = { tapa: { tipo: "acrilico", grueso: 5, plancha: [600, 900] } }; }]]) {
    const r = copia(boceto);
    cambia(r);
    c = Et.conservar(r, ideaDe(r), antes, ideaAntes, []);
    ok(!c.conservadas.length && c.faltan.length === 3 && c.receta.piezas.every((p) => esRect(c.receta, p.id)), `con ${que}, todas se dibujan de nuevo`);
  }

  // e2) El tamaño de la plancha no es el material: no cambia ninguna forma ni ninguna operación. Medido con una IA de
  // verdad: la idea corregida trajo otra plancha (600 × 900 en vez de 1220 × 2440) y, comparando el material entero, no se
  // conservaba ninguna pieza. Tampoco importa el orden en que vengan escritos los campos.
  {
    const r = copia(boceto);
    r.material = { plancha: [600, 900], grueso: r.material.grueso, tipo: r.material.tipo };
    const x = Et.conservar(r, ideaDe(r), antes, ideaAntes, []);
    ok(x.conservadas.length === 3 && !x.faltan.length, `con otra plancha y los campos en otro orden, las tres se conservan (${JSON.stringify(x.conservadas)})`);
    ok(JSON.stringify(x.receta.material) === JSON.stringify(r.material), "y el material que queda es el de la idea corregida, con su plancha");
    const conMs = (m) => { const y = copia(boceto); y.materiales = m; return y; };
    const a2 = copia(antes);
    a2.materiales = { tapa: { tipo: "acrilico", grueso: 5, plancha: [600, 900] }, fondo: { tipo: "mdf", grueso: 3, plancha: [600, 900] } };
    const n2 = conMs({ fondo: { plancha: [1220, 2440], grueso: 3, tipo: "mdf" }, tapa: { grueso: 5, tipo: "acrilico", plancha: [1220, 2440] } });
    ok(Et.conservar(n2, ideaDe(n2), a2, ideaAntes, []).conservadas.length === 3, "con varios materiales, lo mismo: cuenta de qué es cada uno y su grueso");
    const n3 = conMs({ fondo: { tipo: "mdf", grueso: 3, plancha: [600, 900] }, tapa: { tipo: "acrilico", grueso: 3, plancha: [600, 900] } });
    ok(!Et.conservar(n3, ideaDe(n3), a2, ideaAntes, []).conservadas.length, "y si uno de ellos cambia de grueso, no se conserva ninguna");
    const n4 = conMs({ fondo: { tipo: "mdf", grueso: 3, plancha: [600, 900] } });
    ok(!Et.conservar(n4, ideaDe(n4), a2, ideaAntes, []).conservadas.length, "ni si falta uno de los materiales");
  }

  // f) Una idea que no se lee, o sin frase de forma: no hay con qué comparar, y no se conserva nada. Nunca se cae.
  for (const [que, args] of [["sin la idea de antes", [movida, ideaDe(movida), antes, null, []]], ["sin la idea nueva", [movida, null, antes, ideaAntes, []]],
    ["sin el diseño de antes", [movida, ideaDe(movida), null, ideaAntes, []]], ["con ideas vacías", [movida, { piezas: [] }, antes, { piezas: [] }, []]],
    ["con piezas rotas en la idea", [movida, { piezas: [null, 3, { id: 7 }] }, antes, { piezas: "no" }, "no"]]]) {
    let x = null;
    try { x = Et.conservar(...args); } catch (e) { ok(false, `${que}: se cayó (${e.message})`); }
    ok(x && !x.conservadas.length && x.faltan.length === 3 && x.receta.piezas.every((p) => esRect(x.receta, p.id)), `${que}: no se conserva nada, y todas faltan`);
  }
  const sinFrase = ideaDe(boceto);
  sinFrase.piezas[0].forma = "";
  c = Et.conservar(movida, { ...ideaDe(movida), piezas: ideaDe(movida).piezas.map((p, k) => (k ? p : { ...p, forma: " " })) }, antes, sinFrase, []);
  ok(!c.conservadas.includes("asiento") && c.conservadas.length === 2, "una pieza sin frase de forma en la idea no se da por igual");
  let nada = null;
  try { nada = Et.conservar(null, null, null, null, null); } catch (e) { ok(false, `sin nada: se cayó (${e.message})`); }
  ok(nada && !nada.conservadas.length && !nada.faltan.length, "sin un boceto no hay nada que conservar");
  // Los espacios de más en una frase no la vuelven otra.
  const conEspacios = ideaDe(movida);
  conEspacios.piezas[0].forma = "  Forma   de asiento. ";
  ok(Et.conservar(movida, conEspacios, antes, ideaAntes, []).conservadas.includes("asiento"), "una frase con espacios de más sigue siendo la misma frase");

  ok(JSON.stringify(fotos()) === JSON.stringify(intactas), "conservar no cambia el boceto, el diseño de antes ni la idea de antes");
}

// ── 3. Lo que el pedido dice de los giros es lo que hace el motor ──
{
  const py = fs.readFileSync(path.join(RAIZ, "bin/receta_etapas.py"), "utf8");
  const giros = [...py.matchAll(/\("\[(-?\d+), (-?\d+), (-?\d+)\]", "([^"]+)"\)/g)].map((m) => ({ rot: [+m[1], +m[2], +m[3]], dice: m[4] }));
  ok(giros.length >= 3, "GIROS en bin/receta_etapas.py");
  const eje = (v) => {
    const i = v.findIndex((x) => Math.abs(x) > 0.5);
    return (v[i] > 0 ? "+" : "−") + "xyz"[i];
  };
  for (const { rot, dice } of giros) {
    const o = A.puntoGlobal([0, 0], 0, [0, 0, 0], rot);
    const resta = (q) => q.map((v, i) => v - o[i]);
    const ancho = eje(resta(A.puntoGlobal([100, 0], 0, [0, 0, 0], rot)));
    const alto = eje(resta(A.puntoGlobal([0, 100], 0, [0, 0, 0], rot)));
    const grueso = eje(resta(A.puntoGlobal([0, 0], 15, [0, 0, 0], rot)));
    const a = /el ancho va en ([xyz])/.exec(dice), h = /el alto (?:va en|sube en|en) ([xyz])/.exec(dice);
    const gr = /el grueso (?:sube en|va hacia) ([+−]?)([xyz])/.exec(dice);
    ok(a && ancho.slice(1) === a[1], `[${rot}]: el pedido dice que el ancho va en ${a && a[1]} y el motor lo pone en ${ancho}`);
    ok(h && alto.slice(1) === h[1], `[${rot}]: el pedido dice que el alto va en ${h && h[1]} y el motor lo pone en ${alto}`);
    ok(gr && grueso === (gr[1] || "+") + gr[2], `[${rot}]: el pedido dice que el grueso va hacia ${gr && gr[1] + gr[2]} y el motor lo pone en ${grueso}`);
  }
  // Qué canto va abajo en cada pieza (receta_etapas.arriba, en el pedido de las formas): la misma cuenta que el motor.
  const rots = [[0, 0, 0], [90, 0, 0], [90, 0, 90], [90, 0, -90], [90, 0, 45], [-90, 0, 0], [-90, 0, 90], [0, 90, 0],
    [0, -90, 0], [90, 90, 0], [180, 0, 0], [45, 0, 0], [90, 0, 180]];
  const py2 = JSON.parse(execFileSync("python3", ["-c", `import json, receta_etapas as E; print(json.dumps([E.arriba(r) for r in ${JSON.stringify(rots)}]))`],
    { cwd: path.join(RAIZ, "bin"), encoding: "utf8" }));
  rots.forEach((rot, i) => {
    const o = A.puntoGlobal([0, 0], 0, [0, 0, 0], rot)[2];
    const zx = A.puntoGlobal([1, 0], 0, [0, 0, 0], rot)[2] - o, zy = A.puntoGlobal([0, 1], 0, [0, 0, 0], rot)[2] - o;
    const motor = zy > 0.99 ? "y" : zy < -0.99 ? "-y" : zx > 0.99 ? "x" : zx < -0.99 ? "-x" : null;
    ok(py2[i] === motor, `[${rot}]: el pedido dice que sube ${py2[i]} y el motor sube ${motor}`);
  });
}

// ── 4. Los encajes que pone Talla ──
/** Revisa que una receta con encajes se arme: lo que diría la etapa de los encajes. */
function revisar(r) {
  return [...bloquea(A.revisar(r)), ...A.sePisan(r).map((p) => `${p.a} pisa ${p.b}`)];
}
for (const g of [12, 15, 18]) {
  const b = banco(g);
  const antes = copia(b);
  const x = En.poner(b);
  ok(JSON.stringify(b) === JSON.stringify(antes), `grueso ${g}: poner no cambia la receta que recibe`);
  ok(!x.faltan.length, `grueso ${g}: Talla sabe poner los encajes de un banco (${x.faltan.map((p) => p.frase).join("; ")})`);
  ok(x.espigas >= 6, `grueso ${g}: el asiento, los laterales y el faldón reciben espigas (${x.espigas})`);
  const r = Ar.arreglar(x.receta, {}).receta;
  const malos = revisar(r);
  ok(!malos.length, `grueso ${g}: los encajes se arman: ${malos.join("; ")}`);
  ok(!bloquea(F.revisar(r)).length, `grueso ${g}: los encajes se pueden cortar: ${bloquea(F.revisar(r)).join("; ")}`);
  ok(!bloquea(C.plan(r).problemas).length, `grueso ${g}: los encajes pasan a código: ${bloquea(C.plan(r).problemas).join("; ")}`);
  // Las dos copias del lateral son la misma pieza: reciben lo mismo, y la pieza tiene sus cajas una vez.
  const lat = r.piezas.find((p) => p.id === "lateral");
  ok((lat.huecos || []).length >= 1, `grueso ${g}: el lateral recibe la espiga del faldón`);
  // Cada caja tiene su cajera con la profundidad del material, y la fresa es la del contorno.
  for (const p of r.piezas) {
    (p.huecos || []).forEach((_, i) => ok(A.esCaja(p, i, g), `${p.id}: el hueco ${i} que puso Talla es una caja, no una abertura`));
  }
}
{
  // Sin encajes cortados: pegado, clavo, tornillo y tarugo no llevan nada, y la receta queda igual.
  for (const u of En.SIN_ENCAJE) {
    const b = banco(15, u), x = En.poner(b);
    ok(x.sinEncaje && !x.faltan.length && !x.espigas, `${u}: no lleva encajes cortados`);
    ok(JSON.stringify(x.receta.piezas) === JSON.stringify(b.piezas), `${u}: las piezas quedan iguales`);
  }
  // Un faldón que cruza un lateral y no el otro: las dos copias del lateral tendrían que ser distintas. Va a la IA, y lo
  // dice sin tocar la receta.
  const cruza = banco();
  cruza.piezas[2].contorno = rect(500, 100);
  const x = En.poner(cruza);
  ok(x.faltan.length && x.faltan.some((p) => /no se cruzan igual/.test(p.frase)), "una copia cruzada y la otra no: van a la IA");
  ok(JSON.stringify(x.receta) === JSON.stringify(cruza), "lo que no sabe hacer no toca la receta");
  // Una unión que la app no sabe poner.
  const rara = banco();
  rara.union = "cola-de-milano";
  const y = En.poner(rara);
  ok(y.faltan.length || y.sinEncaje, "una unión que no conoce no se inventa");
  // Piezas que no se tocan: no hay dónde poner una espiga, y se dice.
  const suelta = banco();
  suelta.ensamble = suelta.ensamble.map((e, i) => ({ ...e, pos: [e.pos[0] + i * 1000, e.pos[1], e.pos[2]] }));
  const z = En.poner(suelta);
  ok(z.faltan.length && !z.espigas, "piezas que no se apoyan en nada: no hay encajes que poner, y se dice");
  // Cada frase de lo que falta va traducida.
  const en = JSON.parse(fs.readFileSync(path.join(RAIZ, "ui/idiomas/en.json"), "utf8")).textos;
  const frases = [...fs.readFileSync(path.join(RAIZ, "ui/motor/encajes.js"), "utf8").matchAll(/malo\((?:que === "espigas" \? )?"([^"]+)"|^\s*: "([^"]*«[^"]*)"/gm)].map((m) => m[1] || m[2]);
  ok(frases.length >= 5, "encajes.js dice qué le falta con frases");
  for (const f of frases) ok(f in en, `encajes.js: «${f}» falta en ui/idiomas/en.json`);
  for (const e of Et.ETAPAS) {
    ok(e.nombre in en && e.hace in en, `la etapa «${e.id}» falta en ui/idiomas/en.json`);
  }
  ok("{pieza}: su forma se sale de su rectángulo de {ancho} × {alto} mm" in en, "la frase de la forma que se sale, traducida");
  ok("{pieza}: su lado {lado}, donde se apoya en «{otra}», va recto y entero: ahí van las espigas" in en,
    "la frase del apoyo que se perdió, traducida");
}
{
  // El apoyo que la forma le quita a una pieza (etapa 2). Pasó con Claude de verdad el 9-dic-2026: un banco nórdico cuyo
  // faldón traía el arco calado del lado que toca el asiento (y = alto), no del de abajo. Talla no pudo poner los
  // encajes y la etapa fue entera a la IA (304 s y 415 s). Aquí, el mismo faldón en el banco de prueba.
  const b = banco(), w = b.piezas[2].contorno[1][1];
  // El faldón con un arco calado de 20 mm en su lado y = ya; el lado y = yb queda recto.
  const arco = (ya, yb) => {
    const d = ya > yb ? -20 : 20;
    return [["M", 0, yb], ["L", w, yb], ["L", w, ya], ["L", w - 30, ya], ["C", w * 0.7, ya, w * 0.65, ya + d, w / 2, ya + d],
      ["C", w * 0.35, ya + d, w * 0.3, ya, 30, ya], ["L", 0, ya], ["Z"]];
  };
  ok(!Et.apoyosPerdidos(b, b).length, "el boceto no pierde nada contra sí mismo");
  const arriba = copia(b);
  arriba.piezas[2].contorno = arco(100, 0);
  const p = Et.apoyosPerdidos(arriba, b);
  ok(p.length === 1 && p[0].valores.pieza === "faldon" && p[0].valores.otra === "asiento" && p[0].valores.lado === "y = 100"
    && p[0].gravedad === "bloquea", "el arco del lado que se apoya: se le cobra a las formas, con el lado exacto");
  ok(Et.repartir(p, 1).ahora.length === 1, "y es de la etapa de las formas");
  const abajo = copia(b);
  abajo.piezas[2].contorno = arco(0, 100);
  ok(!Et.apoyosPerdidos(abajo, b).length, "el arco del lado de abajo no toca a nadie: pasa");
  ok(!En.poner(abajo).faltan.length, "y Talla pone los encajes de ese faldón");
  const redondo = copia(b);
  redondo.piezas[0].contorno = [["M", 20, 0], ["L", 540, 0], ["A", 20, 20, 0, 0, 1, 560, 20], ["L", 560, 260],
    ["A", 20, 20, 0, 0, 1, 540, 280], ["L", 20, 280], ["A", 20, 20, 0, 0, 1, 0, 260], ["L", 0, 20], ["A", 20, 20, 0, 0, 1, 20, 0], ["Z"]];
  ok(!Et.apoyosPerdidos(redondo, b).length, "un asiento con las esquinas redondeadas no le quita el apoyo a nadie");
  const cruza = copia(arriba);
  cruza.piezas[2].contorno = rect(500, 100);
  ok(!Et.apoyosPerdidos(cruza, b).length, "si dos piezas se cruzan, los encajes van a la IA de todas maneras: no se cobra");
  // Un boceto cuyos encajes Talla tampoco puede poner (aquí, un palo que cruza el asiento lejos de sus orillas): la IA los
  // pone de todas maneras, y repetir las formas no ahorra nada.
  const palo = (r) => ({ ...r, piezas: [...r.piezas, { id: "palo", cantidad: 1, contorno: rect(40, 600), operaciones: op(4) }],
    ensamble: [...r.ensamble, { pieza: "palo", copia: 0, pos: [280, 60, 0], rot: [90, 0, 0], explota: [0, -100, 0] }] });
  ok(En.poner(palo(b)).faltan.some((f) => /se cruzan/.test(f.frase)), "el palo cruza el asiento");
  ok(!Et.apoyosPerdidos(palo(arriba), palo(b)).length, "si Talla tampoco pone los encajes del boceto: no se cobra");
  for (const u of En.SIN_ENCAJE) ok(!Et.apoyosPerdidos({ ...arriba, union: u }, { ...b, union: u }).length, `${u}: no lleva espigas`);
}

// ── 5. Una caja para dos espigas: el banco de tres patas ──
// La pata del medio recibe un faldón por cada cara, en el mismo lugar. Las copias de una pieza tienen una sola forma: cada
// espiga de las puntas del faldón mide medio grueso, y en la pata del medio las dos se juntan en una caja.
const F3 = 300;
function banco3(g = 15) {
  const x = (i) => 60 + i * (g + F3), largo = x(2) + g + 60;
  const faldon = (i, y, z) => ({ pieza: "faldon", copia: i, pos: [x(Math.floor(i / 2)) + g, y, z], rot: [90, 0, 0], explota: [0, 0, -100] });
  return {
    ...banco(g), id: "banco-de-tres-patas",
    piezas: [{ id: "asiento", cantidad: 1, contorno: rect(largo, 280), operaciones: op(6) },
      { id: "pata", cantidad: 3, contorno: rect(280, 420), operaciones: op(6) },
      { id: "faldon", cantidad: 4, contorno: rect(F3, 100), operaciones: op(4) }],
    ensamble: [{ pieza: "asiento", copia: 0, pos: [0, 0, 420], rot: [0, 0, 0], explota: [0, 0, 200] },
      ...[0, 1, 2].map((i) => ({ pieza: "pata", copia: i, pos: [x(i), 0, 0], rot: [90, 0, 90], explota: [(i - 1) * 200, 0, 0] })),
      faldon(0, 40, 320), faldon(1, 225, 320), faldon(2, 40, 320), faldon(3, 225, 320)],
  };
}
// Los cuatro faldones van en el mismo lugar de cada copia: dos por pata y uno por cara en la del medio.
for (const g of [12, 15, 18]) {
  const b = banco3(g);
  b.ensamble[5].pos[0] = b.ensamble[4].pos[0];   // faldon 1: entre la pata 0 y la del medio, atrás
  b.ensamble[6].pos[0] = 60 + 2 * g + F3;        // faldon 2: entre la del medio y la pata 2, adelante
  const antes = copia(b), x = En.poner(b);
  ok(JSON.stringify(b) === JSON.stringify(antes), `tres patas, grueso ${g}: poner no cambia la receta que recibe`);
  ok(!x.faltan.length, `tres patas, grueso ${g}: Talla pone la caja de la pata del medio (${x.faltan.map((p) => p.frase).join("; ")})`);
  if (x.faltan.length) continue;
  const r = Ar.arreglar(x.receta, {}).receta;
  const malos = revisar(r);
  ok(!malos.length, `tres patas, grueso ${g}: cada caja recibe su espiga y nada se pisa: ${malos.join("; ")}`);
  ok(!bloquea(F.revisar(r)).length, `tres patas, grueso ${g}: se puede cortar: ${bloquea(F.revisar(r)).join("; ")}`);
  ok(!bloquea(C.plan(r).problemas).length, `tres patas, grueso ${g}: pasa a código: ${bloquea(C.plan(r).problemas).join("; ")}`);
  const pata = r.piezas.find((p) => p.id === "pata"), fal = r.piezas.find((p) => p.id === "faldon");
  ok((pata.huecos || []).length === 2, `tres patas, grueso ${g}: la pata tiene una caja por faldón que llega, no dos (${(pata.huecos || []).length})`);
  for (const [i] of (pata.huecos || []).entries()) ok(A.esCaja(pata, i, g), `tres patas, grueso ${g}: el hueco ${i} de la pata es una caja`);
  // Las espigas de las puntas del faldón miden medio grueso; las que van al asiento, el grueso entero.
  const xs = fal.contorno.filter((c) => c[0] === "L" || c[0] === "M").map((c) => c[1]);
  const ys = fal.contorno.filter((c) => c[0] === "L" || c[0] === "M").map((c) => c[2]);
  ok(Math.abs(Math.min(...xs) + g / 2) < 0.01 && Math.abs(Math.max(...xs) - F3 - g / 2) < 0.01,
    `tres patas, grueso ${g}: las espigas de las puntas del faldón miden ${g / 2} mm (${Math.min(...xs)}, ${Math.max(...xs) - F3})`);
  ok(Math.abs(Math.max(...ys) - 100 - g) < 0.01, `tres patas, grueso ${g}: las espigas que van al asiento miden ${g} mm`);
}
{
  // Dos espigas que llegan a la pata del medio a distinta altura: sus cajas se pisan sin calzar. Va a la IA, sin tocar nada.
  const b = banco3();
  b.ensamble[5].pos[0] = b.ensamble[4].pos[0];
  b.ensamble[6].pos[0] = 60 + 2 * 15 + F3;
  b.ensamble[6].pos[2] = 300;
  b.ensamble[7].pos[2] = 300;
  const x = En.poner(b);
  ok(x.faltan.some((p) => /no calzan/.test(p.frase)) && JSON.stringify(x.receta) === JSON.stringify(b),
    "dos espigas que llegan al mismo lugar a distinta altura: van a la IA");
}

// ── 6. Piezas que se cruzan: una media ranura en cada una ──
/** Un círculo con su centro en (c, c), de dos arcos. */
const circulo = (c, rad) => [["M", c + rad, c], ["A", rad, rad, 0, 0, 1, c - rad, c], ["A", rad, rad, 0, 0, 1, c + rad, c], ["Z"]];
/** Un aro de una lámpara (radio 100, ojo de 60) y cuatro aletas que lo atraviesan, de 50 a 105 mm del centro. */
function lampara(g = 4, aletas = [0, 90, 180, 270]) {
  return {
    formato: 2, id: "lampara-de-prueba", categoria: "lampara-colgante", nombre: { es: "Lámpara de prueba", en: "Test lamp" },
    descripcion: { es: "Una lámpara.", en: "A lamp." }, material: { tipo: "terciado", grueso: g, plancha: [1220, 2440] },
    union: "encaje-a-presion",
    piezas: [{ id: "aro", cantidad: 1, contorno: circulo(100, 100), huecos: [circulo(100, 60)], operaciones: op(3) },
      { id: "aleta", cantidad: aletas.length, contorno: rect(55, 150), operaciones: op(3) }],
    ensamble: [{ pieza: "aro", copia: 0, pos: [-100, -100, 50], rot: [0, 0, 0], explota: [0, 0, 100] },
      ...aletas.map((t, i) => ({ pieza: "aleta", copia: i, rot: [90, 0, t], explota: [0, 0, 0],
        pos: [50 * Math.cos((t * Math.PI) / 180), 50 * Math.sin((t * Math.PI) / 180), 0].map((v) => Math.round(v * 1000) / 1000) }))],
  };
}
/** Lo que se revisa en una receta con ranuras: se arma, nada se pisa, se corta y pasa a código. */
function cruzada(nombre, b, n) {
  const antes = copia(b), x = En.poner(b);
  ok(JSON.stringify(b) === JSON.stringify(antes), `${nombre}: poner no cambia la receta que recibe`);
  ok(!x.faltan.length, `${nombre}: Talla pone las ranuras (${x.faltan.map((p) => p.frase + JSON.stringify(p.valores)).join("; ")})`);
  if (x.faltan.length) return null;
  ok(x.ranuras === n, `${nombre}: ${n} cruces con su media ranura (${x.ranuras})`);
  ok(A.sePisan(b).length > 0, `${nombre}: sin las ranuras, las piezas se pisan`);
  const r = Ar.arreglar(x.receta, {}).receta;
  const malos = revisar(r);
  ok(!malos.length, `${nombre}: con las ranuras, nada se pisa y se arma: ${malos.join("; ")}`);
  ok(!bloquea(F.revisar(r)).length, `${nombre}: se puede cortar: ${bloquea(F.revisar(r)).join("; ")}`);
  ok(!bloquea(C.plan(r).problemas).length, `${nombre}: pasa a código: ${bloquea(C.plan(r).problemas).join("; ")}`);
  return x.receta;
}
const area = (cmds) => Math.abs(globalThis.TallaGeo.area(globalThis.TallaGeo.leerContorno(cmds)));
for (const g of [3, 4, 6]) {
  const b = lampara(g), r = cruzada(`aro con aletas, grueso ${g}`, b, 4);
  if (!r) continue;
  const aro = r.piezas.find((p) => p.id === "aro"), aleta = r.piezas.find((p) => p.id === "aleta");
  // Cada ranura mide el grueso de ancho y llega a la mitad del cruce: el aro, desde su ojo; la aleta, desde su orilla de
  // afuera, que es la que sobra menos (5 mm, contra 10 por dentro).
  const delOjo = area(aro.huecos[0]) - area(b.piezas[0].huecos[0]), deLaAleta = area(b.piezas[1].contorno) - area(aleta.contorno);
  ok(Math.abs(area(aro.contorno) - area(b.piezas[0].contorno)) < 1e-6, `grueso ${g}: el borde de afuera del aro queda entero`);
  ok(delOjo > 4 * g * 15 && delOjo < 4 * g * 25, `grueso ${g}: el aro pierde 4 ranuras de unos 20 mm desde su ojo (${delOjo.toFixed(0)} mm²)`);
  ok(deLaAleta > g * 20 && deLaAleta < g * 30, `grueso ${g}: la aleta pierde una ranura de unos 25 mm desde su orilla de afuera (${deLaAleta.toFixed(0)} mm²)`);
  // El fondo de cada ranura es un rincón vivo: lo cortan un contorno con alivio por fuera (la aleta) y otro por dentro (el aro).
  ok(aleta.operaciones.some((o) => o.tipo === "contorno" && o.lado === "fuera" && o.alivio === "hueso-de-perro"), `grueso ${g}: la aleta lleva alivio en su contorno`);
  ok(aro.operaciones.some((o) => o.tipo === "contorno" && o.lado === "dentro" && o.alivio === "hueso-de-perro"), `grueso ${g}: el ojo del aro lleva alivio`);
}
{
  // Ocho aletas, como la lámpara que se midió: las copias giradas reciben la misma ranura.
  cruzada("aro con ocho aletas", lampara(3, [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]), 8);
  // Aletas que sobran lo mismo por dentro y por fuera del aro (10 mm): las dos maneras cortan lo mismo, y cada aleta elige
  // por su propio dibujo, no por hacia dónde quedó girada. Todas abren igual.
  const pareja = lampara(4);
  pareja.piezas[1].contorno = rect(60, 150);
  cruzada("aletas que sobran lo mismo por los dos lados", pareja, 4);
  // Una rejilla de divisiones: dos largos y dos cortos, todos de 80 de alto. Las dos maneras cortan lo mismo, y entonces
  // la primera pieza de la receta lleva sus ranuras desde arriba.
  const rejilla = (cortos) => ({
    ...banco(6, "encaje-a-presion"), id: "rejilla-de-prueba", categoria: "organizador",
    piezas: [{ id: "largo", cantidad: 2, contorno: rect(300, 80), operaciones: op(3) },
      { id: "corto", cantidad: 2, contorno: rect(300, 80), operaciones: op(3) }],
    ensamble: [{ pieza: "largo", copia: 0, pos: [0, 100, 0], rot: [90, 0, 0], explota: [0, 0, 0] },
      { pieza: "largo", copia: 1, pos: [0, 200, 0], rot: [90, 0, 0], explota: [0, 0, 0] },
      ...cortos],
  });
  const rot90 = [{ pieza: "corto", copia: 0, pos: [100, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] },
    { pieza: "corto", copia: 1, pos: [200, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] }];
  const r = cruzada("rejilla de divisiones", rejilla(rot90), 4);
  if (r) {
    const ys = (id) => r.piezas.find((p) => p.id === id).contorno.filter((c) => c[0] === "L").map((c) => c[2]);
    ok(ys("largo").includes(40) && !ys("largo").some((y) => y > 0 && y < 40), "rejilla: el largo lleva sus ranuras desde arriba, hasta la mitad");
    ok(ys("corto").includes(40) && !ys("corto").some((y) => y > 40 && y < 80), "rejilla: el corto, desde abajo");
  }
  // La misma rejilla con una sola pieza: los cortos son copias de los largos dadas vuelta, y por eso reciben lo mismo.
  const una = rejilla([{ pieza: "largo", copia: 2, pos: [100, 0, 80], rot: [-90, 0, 90], explota: [0, 0, 0] },
    { pieza: "largo", copia: 3, pos: [200, 0, 80], rot: [-90, 0, 90], explota: [0, 0, 0] }]);
  una.piezas = [{ ...una.piezas[0], cantidad: 4 }];
  cruzada("rejilla de una sola pieza, dada vuelta", una, 4);
  // Sin darlas vuelta, las copias tendrían que llevar la ranura una arriba y otra abajo: va a la IA.
  const sinVuelta = copia(una);
  sinVuelta.ensamble.slice(2).forEach((e) => { e.pos[2] = 0; e.rot = [90, 0, 90]; });
  const sv = En.poner(sinVuelta);
  ok(sv.faltan.some((p) => /no se cruzan igual/.test(p.frase)) && JSON.stringify(sv.receta) === JSON.stringify(sinVuelta),
    "copias de una pieza que tendrían que llevar la ranura en lados distintos: van a la IA");
  // En ángulo: no es una media ranura recta. Va a la IA.
  const angulo = rejilla(rot90.map((e) => ({ ...e, rot: [90, 0, 60] })));
  const an = En.poner(angulo);
  ok(an.faltan.some((p) => /se cruzan/.test(p.frase)) && JSON.stringify(an.receta) === JSON.stringify(angulo), "piezas que se cruzan en ángulo: van a la IA");
  // Una pieza que se cruza con otras en dos direcciones, y con otra igual: dos crucetas que pasan por un aro.
  const crucetas = lampara(4, []);
  crucetas.piezas.push({ id: "cruceta", cantidad: 2, contorno: rect(240, 30), operaciones: op(3) });
  crucetas.ensamble.push({ pieza: "cruceta", copia: 0, pos: [-120, 0, 40], rot: [90, 0, 0], explota: [0, 0, 0] },
    { pieza: "cruceta", copia: 1, pos: [0, -120, 40], rot: [90, 0, 90], explota: [0, 0, 0] });
  const cc = En.poner(crucetas);
  ok(cc.faltan.length && cc.faltan.every((p) => /se cruzan/.test(p.frase)) && JSON.stringify(cc.receta) === JSON.stringify(crucetas),
    `crucetas que se cruzan entre ellas y con un aro: van a la IA (${cc.faltan.map((p) => p.frase).join("; ")})`);
}

// ── 7. Los encajes por decisiones: Talla sabe dibujarlos y le falta saber cuál ──
// Cuando a `poner` le falta una decisión, devuelve los casos con las maneras que sabe dibujar (cruce, apoyo, copias). Con
// una decisión por caso dibuja con el mismo código de siempre, todas o ninguna. Se revisa lo de siempre (nada se pisa, cada
// caja recibe su espiga, las copias reciben lo mismo, se corta y pasa a código) y además: que la decisión cambie el dibujo
// de verdad, que las copias que se separan sigan en su lugar, y que una respuesta que no es de la lista no dibuje nada.
/** Todas las maneras de responder los casos: una decisión por caso. */
const respuestas = (casos) => casos.reduce((acc, c) => acc.flatMap((d) => c.opciones.map((o) => ({ ...d, [c.clave]: o.id }))), [{}]);
/** Dónde va cada cuerpo, sin decir de qué pieza es: separar copias no mueve nada. */
const lugares = (r) => r.ensamble.map((e) => JSON.stringify([e.pos, e.rot])).sort().join(";");
/** Lo que se revisa en una receta dibujada con decisiones. Devuelve la receta, o null. */
function decidida(nombre, b, dec) {
  const antes = copia(b), x = En.poner(b, dec);
  ok(JSON.stringify(b) === JSON.stringify(antes), `${nombre}: poner no cambia la receta que recibe`);
  ok(!x.faltan.length && !(x.casos || []).length, `${nombre}: con una decisión por caso, Talla dibuja (${x.faltan.map((p) => p.frase).join("; ")})`);
  if (x.faltan.length) return null;
  const r = Ar.arreglar(x.receta, {}).receta, malos = revisar(r);
  ok(!malos.length, `${nombre}: nada se pisa y se arma: ${malos.join("; ")}`);
  ok(!bloquea(F.revisar(r)).length, `${nombre}: se puede cortar: ${bloquea(F.revisar(r)).join("; ")}`);
  ok(!bloquea(C.plan(r).problemas).length, `${nombre}: pasa a código: ${bloquea(C.plan(r).problemas).join("; ")}`);
  ok(lugares(x.receta) === lugares(b), `${nombre}: cada cuerpo sigue en su lugar`);
  for (const p of x.receta.piezas) {
    const suyas = x.receta.ensamble.filter((e) => e.pieza === p.id).map((e) => e.copia).sort((m, n) => m - n);
    ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id) && p.id.length <= 60, `${nombre}: «${p.id}» es un id del formato`);
    ok(JSON.stringify(suyas) === JSON.stringify([...Array(p.cantidad).keys()]), `${nombre}: «${p.id}» tiene sus ${p.cantidad} copias en el ensamble (${suyas})`);
  }
  // Lo que dibujó queda a la vista, para mostrárselo a la persona: los casos que decidió, cada uno con sus maneras.
  const vistos = x.vistos || [];
  ok(JSON.stringify(vistos.map((c) => c.clave).sort()) === JSON.stringify(Object.keys(dec).sort()), `${nombre}: dice qué casos decidió (${vistos.map((c) => c.clave)})`);
  ok(vistos.every((c) => c.opciones.some((o) => o.id === dec[c.clave])), `${nombre}: cada caso trae la manera que se usó`);
  // El recorte de un caso: sus piezas y nada más, con las copias que se separaron, cada una en su lugar. Sin armado ni extras.
  const dibujada = JSON.stringify(x.receta);
  for (const c of vistos) {
    const rc = En.recorte(x.receta, b, c.piezas), ids = rc.piezas.map((p) => p.id), nueva = (id) => !b.piezas.some((p) => p.id === id);
    ok(c.piezas.every((k) => ids.includes(k)) && ids.every((id) => c.piezas.includes(id) || (nueva(id) && c.piezas.some((k) => id.startsWith(k + "-")))),
      `${nombre}: el recorte de ${c.clave} trae las piezas del caso y nada más (${ids})`);
    ok(rc.piezas.every((p) => JSON.stringify(p) === JSON.stringify(x.receta.piezas.find((q) => q.id === p.id))), `${nombre}: las piezas del recorte de ${c.clave} son las de la receta`);
    ok(rc.ensamble.every((e) => ids.includes(e.pieza)) && lugares(rc) === lugares({ ensamble: b.ensamble.filter((e) => c.piezas.includes(e.pieza)) }),
      `${nombre}: en el recorte de ${c.clave}, cada copia sigue en su lugar`);
    ok(!("armado" in rc) && !("extras" in rc) && rc.material && rc.union === b.union, `${nombre}: el recorte de ${c.clave} no trae pasos ni extras`);
  }
  ok(JSON.stringify(x.receta) === dibujada, `${nombre}: recortar no cambia la receta`);
  return x.receta;
}
/** La distancia de un punto a unos contornos, con su propia cuenta: no usa la de encajes.js. */
function distancia(q, aros) {
  let d = Infinity;
  for (const a of aros) {
    a.forEach((p, k) => {
      const r = a[(k + 1) % a.length], vx = r[0] - p[0], vy = r[1] - p[1], wx = q[0] - p[0], wy = q[1] - p[1];
      const c1 = vx * wx + vy * wy, c2 = vx * vx + vy * vy;
      const e = c1 <= 0 ? Math.hypot(wx, wy) : c1 >= c2 ? Math.hypot(q[0] - r[0], q[1] - r[1]) : Math.abs(vx * wy - vy * wx) / Math.sqrt(c2);
      if (e < d) d = e;
    });
  }
  return d;
}
const aros = (p) => [p.contorno, ...(p.huecos || [])].map((k) => globalThis.TallaGeo.leerContorno(k));
const largoDe = (m) => m.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - m[k][0], q[1] - m[k][1]), 0);
const cajaDe = (m) => [Math.max(...m.map((q) => q[0])) - Math.min(...m.map((q) => q[0])), Math.max(...m.map((q) => q[1])) - Math.min(...m.map((q) => q[1]))].sort((u, v) => v - u);
/**
 * Lo propio de cada manera de un caso (En.propio), que es lo que la pantalla marca al mostrarlas. Las otras decisiones
 * quedan en su primera manera. Se revisa tramo por tramo, con una cuenta aparte: un tramo marcado es un corte de esa manera
 * (no está en la pieza sin encajes) que alguna otra manera no hace, y un tramo sin marcar está en la pieza sin encajes o
 * en todas las maneras. Devuelve {marcas, focos, recortes, opciones}, o null.
 */
function propias(nombre, b, casos, caso) {
  const fijas = Object.fromEntries(casos.map((c) => [c.clave, c.opciones[0].id]));
  const recortes = caso.opciones.map((o) => { const x = En.poner(b, { ...fijas, [caso.clave]: o.id }); return x.faltan.length ? null : En.recorte(x.receta, b, caso.piezas); });
  ok(recortes.every(Boolean), `${nombre}: cada manera se puede dibujar`);
  if (!recortes.every(Boolean)) return null;
  const antes = JSON.stringify(recortes), pr = En.propio(recortes, b);
  ok(JSON.stringify(recortes) === antes, `${nombre}: mirar lo propio no cambia los recortes`);
  ok(pr.marcas.length === recortes.length && pr.focos.length === recortes.length, `${nombre}: una respuesta por manera`);
  const original = (id) => (b.piezas.some((p) => p.id === id) ? id : caso.piezas.find((k) => id.startsWith(k + "-")));
  const base = (id) => aros(b.piezas.find((p) => p.id === original(id)));
  const deOtra = (n, id) => recortes[n].piezas.filter((p) => original(p.id) === original(id)).flatMap(aros);
  const tol = En.CALCA + 1e-9, sobre = (q, r, as) => Math.max(distancia(q, as), distancia(r, as), distancia([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], as)) <= tol;
  recortes.forEach((rc, n) => {
    const o = caso.opciones[n], otras = recortes.map((_, k) => k).filter((k) => k !== n);
    let malos = 0, tramos = 0;
    for (const p of rc.piezas) {
      const marcados = new Set();
      for (const m of pr.marcas[n][p.id] || []) m.slice(1).forEach((q, k) => marcados.add(JSON.stringify([m[k], q])));
      for (const a of aros(p)) {
        a.forEach((q, k) => {
          const r = a[(k + 1) % a.length], corte = !sobre(q, r, base(p.id)), deTodas = otras.every((j) => sobre(q, r, deOtra(j, p.id)));
          tramos++;
          if (marcados.has(JSON.stringify([q, r])) !== (corte && !deTodas)) malos++;
        });
      }
    }
    ok(tramos > 0 && malos === 0, `${nombre}, manera ${o.id}: lo marcado es lo que corta esta manera y no todas (${malos} de ${tramos} tramos no calzan)`);
    // El foco es el mismo lugar en todas las maneras: los puntos propios de todas, por pieza.
    const junto = (k) => JSON.stringify(Object.fromEntries(Object.entries(pr.focos[k]).map(([id, ps]) => [original(id), ps])));
    ok(junto(n) === junto(0), `${nombre}, manera ${o.id}: mira el mismo lugar que las otras`);
  });
  const todos = new Set(pr.marcas.flatMap((m) => Object.values(m).flat(2).map((q) => q.join())));
  const enFoco = new Set(Object.values(pr.focos[0]).flat().map((q) => q.join()));
  ok(todos.size > 0 && [...todos].every((k) => enFoco.has(k)) && enFoco.size === todos.size, `${nombre}: el foco son los puntos marcados de todas las maneras (${enFoco.size} y ${todos.size})`);
  return { ...pr, recortes, opciones: caso.opciones };
}
/** Lo que va al pedido: solo los campos de la lista, y de cada caso solo las maneras de su tipo. */
function paraLaIA(nombre, casos) {
  const lista = En.paraPedir(casos);
  ok(lista.length === casos.length && lista.length <= En.CASOS_MAX, `${nombre}: van todos los casos, y no más de ${En.CASOS_MAX}`);
  lista.forEach((c, i) => {
    ok(JSON.stringify(Object.keys(c)) === JSON.stringify(["n", "tipo", "piezas", "opciones"]) && c.n === i + 1, `${nombre}: el caso ${i + 1} lleva n, tipo, piezas y opciones`);
    ok(c.tipo in En.CASOS && c.opciones.length >= 1 && c.opciones.length <= En.OPCIONES_MAX, `${nombre}: el caso ${i + 1} es de un tipo de la lista (${c.tipo})`);
    c.opciones.forEach((o, k) => {
      ok(o.id === String.fromCharCode(65 + k) && En.CASOS[c.tipo].includes(o.clase), `${nombre}: la manera ${o.id} del caso ${i + 1} es de su tipo (${o.clase})`);
      ok(Object.keys(o).every((campo) => En.OPCION_CAMPOS.includes(campo)), `${nombre}: la manera ${o.id} lleva solo campos de la lista (${Object.keys(o)})`);
    });
  });
  ok(!/contorno|huecos|operaciones|llave|costo|"r[ab]"/.test(JSON.stringify(lista)), `${nombre}: al pedido no va ningún dibujo ni nada de la cuenta interna`);
  return lista;
}
// Dos crucetas que pasan por un aro y se cruzan entre ellas: cada una cruza el aro en dos lugares, y las dos copias
// tendrían que abrir su ranura del centro hacia lados opuestos.
function conCrucetas(g) {
  const b = lampara(g, []);
  b.piezas = [b.piezas[0], { id: "cruceta", cantidad: 2, contorno: rect(240, 30), operaciones: op(3) }];
  b.ensamble.push({ pieza: "cruceta", copia: 0, pos: [-120, 0, 40], rot: [90, 0, 0], explota: [0, 0, 0] },
    { pieza: "cruceta", copia: 1, pos: [0, -120, 40], rot: [90, 0, 90], explota: [0, 0, 0] });
  b.armado = [{ paso: 1, texto: { es: "Cruza las crucetas y ponlas en el aro.", en: "Cross the braces and put them on the ring." }, piezas: ["cruceta", "aro"] }];
  return b;
}
for (const g of [3, 4]) {
  const b = conCrucetas(g), n = `crucetas, grueso ${g}`, x = En.poner(b);
  ok(x.faltan.length && JSON.stringify(x.receta) === JSON.stringify(b), `${n}: sin decisiones no toca la receta`);
  const casos = x.casos || [];
  const cruce = casos.find((c) => c.tipo === "cruce"), copias = casos.find((c) => c.tipo === "copias");
  ok(casos.length === 2 && cruce && copias, `${n}: le faltan dos decisiones, la del cruce y la de las copias (${casos.map((c) => c.clave)})`);
  if (!cruce || !copias) continue;
  ok(cruce.clave === "cruce|aro|cruceta" && copias.clave === "copias|cruceta", `${n}: cada caso tiene su clave (${casos.map((c) => c.clave)})`);
  const lista = paraLaIA(n, casos);
  ok(lista[0].opciones.length === 2 && lista[0].opciones.every((o) => o.clase === "muesca" && o.entra === "cruceta" && o.cuantas === 2)
    && lista[0].opciones.map((o) => o.desde).sort().join() === "adentro,afuera", `${n}: la cruceta entra de canto, y el aro abre desde afuera o desde adentro`);
  ok(lista[1].opciones.length === 1 && lista[1].opciones[0].clase === "separar" && lista[1].opciones[0].en === 2, `${n}: las dos copias pasan a ser dos piezas`);
  const aro0 = b.piezas[0];
  {
    // Lo que distingue «desde afuera» de «desde adentro»: en el aro, los dos lados de sus cuatro ranuras; en cada cruceta,
    // sus dos muescas. La media ranura del centro va igual en las dos maneras: no es propia de ninguna.
    const pr = propias(`${n}, el cruce`, b, casos, cruce);
    if (pr) pr.opciones.forEach((o, k) => {
      const m = pr.marcas[k], enAro = m.aro || [], total = enAro.reduce((s, t) => s + largoDe(t), 0);
      ok(total > 8 * o.largo * 0.97 && total < 8 * o.largo * 1.03 + 4 * g + 0.01, `${n}, desde ${o.desde}: en el aro van marcadas cuatro ranuras de ${o.largo} mm (${total.toFixed(1)} mm en ${enAro.length} trazos)`);
      const radios = enAro.flat().map((q) => Math.hypot(q[0] - 100, q[1] - 100));
      ok(o.desde === "afuera" ? Math.min(...radios) > 79 && Math.max(...radios) > 99.9 : Math.max(...radios) < 81 && Math.min(...radios) < 60.1,
        `${n}, desde ${o.desde}: las ranuras marcadas salen de esa orilla del aro (de ${Math.min(...radios).toFixed(1)} a ${Math.max(...radios).toFixed(1)} mm del centro)`);
      for (const id of ["cruceta", "cruceta-2"]) {
        const ms = m[id] || [];
        ok(ms.length === 2 && ms.every((t) => { const [w, h] = cajaDe(t); return Math.abs(w - o.ancho) < 0.2 && Math.abs(h - o.hondo) < 0.01; }),
          `${n}, desde ${o.desde}: en «${id}» van marcadas dos muescas de ${o.ancho} × ${o.hondo} (${ms.map((t) => cajaDe(t).map((v) => v.toFixed(1)).join("×"))})`);
      }
    });
    // Un caso con una sola manera no tiene con qué compararse: nada marcado, y se muestra entero.
    const x1 = En.poner(b, Object.fromEntries(casos.map((c) => [c.clave, c.opciones[0].id])));
    const solo = En.propio([En.recorte(x1.receta, b, copias.piezas)], b);
    ok(JSON.stringify(solo) === JSON.stringify({ marcas: [{}], focos: [{}] }), `${n}: una sola manera no marca nada`);
    ok(JSON.stringify(En.propio([null, En.recorte(x1.receta, b, copias.piezas)], b)) === JSON.stringify({ marcas: [null, {}], focos: [null, {}] }),
      `${n}: una manera que no se pudo dibujar no cuenta`);
  }
  for (const dec of respuestas(casos)) {
    const o = lista[0].opciones.find((m) => m.id === dec[cruce.clave]), r = decidida(`${n}, desde ${o.desde}`, b, dec);
    if (!r) continue;
    const aro = r.piezas.find((p) => p.id === "aro"), c1 = r.piezas.find((p) => p.id === "cruceta"), c2 = r.piezas.find((p) => p.id === "cruceta-2");
    ok(r.piezas.length === 3 && c1 && c2 && c1.cantidad === 1 && c2.cantidad === 1, `${n}, desde ${o.desde}: la cruceta y la cruceta-2, una de cada una`);
    if (!c1 || !c2) continue;
    // La decisión se ve en el dibujo: el aro pierde dos ranuras por cruceta desde la orilla que se eligió, y la otra queda entera.
    const porFuera = area(aro0.contorno) - area(aro.contorno), porElOjo = area(aro.huecos[0]) - area(aro0.huecos[0]), las4 = 2 * o.cuantas * g * o.largo;
    if (o.desde === "afuera") ok(Math.abs(porElOjo) < 1e-6 && porFuera > las4 * 0.9 && porFuera < las4 * 1.1, `${n}: desde afuera, el ojo queda entero y la orilla pierde cuatro ranuras (${porFuera.toFixed(0)} mm²)`);
    else ok(Math.abs(porFuera) < 1e-6 && porElOjo > las4 * 0.9 && porElOjo < las4 * 1.1, `${n}: desde adentro, la orilla queda entera y el ojo pierde cuatro ranuras (${porElOjo.toFixed(0)} mm²)`);
    // Cada cruceta pierde sus dos muescas, del ancho y el hondo que decía la manera, y la media ranura de la otra cruceta.
    const pierde = area(rect(240, 30)) - area(c1.contorno), muescas = 2 * o.ancho * o.hondo;
    ok(pierde > muescas && pierde < muescas + g * 30, `${n}, desde ${o.desde}: la cruceta pierde dos muescas de ${o.ancho} × ${o.hondo} y media ranura (${pierde.toFixed(0)} mm²)`);
    // Las muescas van las dos hacia el aro; la ranura del centro, en una desde arriba (y = 30) y en la otra desde abajo (y = 0).
    // Las dos pierden lo mismo, salvo lo que cambia al medir el aro, que es curvo, desde dos lados (En.FINO).
    const centro = (p) => p.contorno.filter((c) => c.length === 3 && Math.abs(c[1] - 120) < g + 0.01 && (c[2] === 0 || c[2] === 30)).map((c) => c[2]);
    ok(Math.abs(area(c1.contorno) - area(c2.contorno)) < 1 && new Set(centro(c1)).size === 1 && new Set(centro(c2)).size === 1 && centro(c1)[0] !== centro(c2)[0],
      `${n}, desde ${o.desde}: las dos crucetas pierden lo mismo, y la ranura del centro abre hacia lados opuestos (${centro(c1)} y ${centro(c2)})`);
    ok(r.armado[0].piezas.includes("cruceta") && r.armado[0].piezas.includes("cruceta-2"), `${n}, desde ${o.desde}: el paso que nombraba la cruceta nombra las dos`);
  }
  // Todas o ninguna: con una sola de las dos decisiones, o con una letra que no se ofreció, no dibuja nada.
  for (const [que, dec] of [["una sola decisión", { [cruce.clave]: "A" }], ["una letra que no se ofreció", { [cruce.clave]: "Z", [copias.clave]: "A" }],
    ["una clave que no existe", { "cruce|aro|otra": "A", [copias.clave]: "A" }]]) {
    const y = En.poner(b, dec);
    ok(y.faltan.length && JSON.stringify(y.receta) === JSON.stringify(b), `${n}: con ${que} no dibuja nada`);
  }
  // La respuesta de la IA: una decisión por caso, de las maneras que se ofrecieron. Lo demás no es una respuesta.
  const bien = [{ caso: 1, opcion: "B" }, { caso: 2, opcion: "A" }];
  ok(JSON.stringify(En.decisiones(casos, bien)) === JSON.stringify({ [cruce.clave]: "B", [copias.clave]: "A" }), `${n}: una decisión por caso se lee`);
  for (const [que, mala] of [["«ninguna»", [{ caso: 1, opcion: En.NINGUNA }, { caso: 2, opcion: "A" }]], ["un caso que falta", [{ caso: 1, opcion: "A" }]],
    ["un caso repetido", [{ caso: 1, opcion: "A" }, { caso: 1, opcion: "B" }]], ["una letra que no se ofreció", [{ caso: 1, opcion: "C" }, { caso: 2, opcion: "A" }]],
    ["un caso que no existe", [...bien, { caso: 3, opcion: "A" }]], ["algo que no es una lista", { 1: "A", 2: "A" }], ["nada", undefined]]) {
    ok(En.decisiones(casos, mala) === null, `${n}: ${que} no es una respuesta`);
  }
}
{
  // Una cruceta más gruesa que lo que su alto aguanta: la muesca pasaría de la mitad. No hay manera que ofrecer, y la
  // etapa va a la IA con las piezas enteras.
  const x = En.poner(conCrucetas(6));
  ok(x.faltan.length && !(x.casos || []).length, "crucetas, grueso 6: sin una manera que dibujar, no hay casos");
  // Copias de una pieza que tendrían que llevar la ranura en lados distintos: pasan a ser dos piezas, de a dos copias.
  const una = { ...banco(6, "encaje-a-presion"), id: "rejilla-de-prueba", categoria: "organizador",
    piezas: [{ id: "largo", cantidad: 4, contorno: rect(300, 80), operaciones: op(3) }],
    ensamble: [{ pieza: "largo", copia: 0, pos: [0, 100, 0], rot: [90, 0, 0], explota: [0, 0, 0] },
      { pieza: "largo", copia: 1, pos: [0, 200, 0], rot: [90, 0, 0], explota: [0, 0, 0] },
      { pieza: "largo", copia: 2, pos: [100, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] },
      { pieza: "largo", copia: 3, pos: [200, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] }],
    armado: [{ paso: 1, texto: { es: "Cruza los largos.", en: "Cross the long ones." }, piezas: ["largo"] }] };
  const y = En.poner(una), casos = y.casos || [];
  ok(casos.length === 1 && casos[0].tipo === "copias" && casos[0].clave === "copias|largo", `rejilla de una pieza, sin vuelta: le falta una decisión, la de las copias (${casos.map((c) => c.clave)})`);
  if (casos.length === 1) {
    paraLaIA("rejilla de una pieza, sin vuelta", casos);
    const r = decidida("rejilla de una pieza, copias separadas", una, { [casos[0].clave]: "A" });
    if (r) {
      const p1 = r.piezas.find((p) => p.id === "largo"), p2 = r.piezas.find((p) => p.id === "largo-2");
      ok(r.piezas.length === 2 && p1 && p2 && p1.cantidad === 2 && p2.cantidad === 2, "rejilla: dos piezas, de a dos copias");
      // Una ranura que abre hacia arriba deja cuatro puntos más en y = 80; hacia abajo, en y = 0. Las dos llegan a la mitad.
      const en = (p, v) => p.contorno.filter((c) => c.length === 3 && c[2] === v).length;
      ok(p1 && p2 && en(p1, 40) === 4 && en(p2, 40) === 4 && (en(p1, 80) > en(p1, 0)) !== (en(p2, 80) > en(p2, 0)),
        "rejilla: una lleva sus ranuras desde arriba y la otra desde abajo, hasta la mitad");
      ok(JSON.stringify(r.armado[0].piezas) === JSON.stringify(["largo", "largo-2"]), "rejilla: el armado nombra las dos piezas");
    }
  }
}
// Un apoyo corto: el canto del faldón toca el asiento en 30 mm, y ahí no cabe una espiga de las de siempre.
function conApoyoCorto(largo, suelto) {
  const b = banco(15), f = b.piezas[2], w = suelto ? 200 : f.contorno[1][1], m = w / 2;
  f.contorno = [["M", 0, 0], ["L", w, 0], ["L", w, 80], ["L", m + largo / 2, 80], ["L", m + largo / 2, 100], ["L", m - largo / 2, 100], ["L", m - largo / 2, 80], ["L", 0, 80], ["Z"]];
  if (suelto) b.ensamble[3].pos[0] = 150;      // el faldón ya no llega a los laterales: su única unión es ese apoyo
  return b;
}
for (const largo of [20, 30, 38]) {
  const b = conApoyoCorto(largo, false), n = `apoyo de ${largo} mm`, x = En.poner(b), casos = x.casos || [];
  ok(x.faltan.length && JSON.stringify(x.receta) === JSON.stringify(b), `${n}: sin decisiones no toca la receta`);
  ok(casos.length === 1 && casos[0].clave === "apoyo|faldon|asiento", `${n}: le falta una decisión, la de ese apoyo (${casos.map((c) => c.clave)})`);
  if (casos.length !== 1) continue;
  const lista = paraLaIA(n, casos), corta = lista[0].opciones.find((o) => o.clase === "espiga-corta"), sin = lista[0].opciones.find((o) => o.clase === "sin-encaje");
  ok(lista[0].opciones.length === 2 && corta && sin, `${n}: sin encaje o con una espiga corta (${lista[0].opciones.map((o) => o.clase)})`);
  if (!corta || !sin) continue;
  ok(corta.cuantas === 1 && corta.largo >= En.ESPIGA_CORTA && Math.abs(corta.largo - (largo - 2 * En.PUNTA_CORTA)) < 0.01,
    `${n}: la espiga corta deja ${En.PUNTA_CORTA} mm en cada punta (${corta.largo})`);
  const con = decidida(`${n}, con espiga corta`, b, { [casos[0].clave]: corta.id }), sinNada = decidida(`${n}, sin encaje`, b, { [casos[0].clave]: sin.id });
  if (!con || !sinNada) continue;
  const cajas = (r) => (r.piezas[0].huecos || []);
  ok(cajas(sinNada).length === 4 && cajas(con).length === 5, `${n}: la espiga corta le suma una caja al asiento (${cajas(sinNada).length} y ${cajas(con).length})`);
  cajas(con).forEach((_, i) => ok(A.esCaja(con.piezas[0], i, 15), `${n}: el hueco ${i} del asiento es una caja`));
  ok(Math.abs(area(cajas(con)[4]) - corta.largo * 15) < 0.01, `${n}: la caja nueva mide ${corta.largo} × 15`);
  const ys = con.piezas[2].contorno.filter((c) => c.length === 3), punta = ys.filter((c) => Math.abs(c[2] - 115) < 0.01).map((c) => c[1]);
  ok(punta.length === 2 && Math.abs(Math.abs(punta[0] - punta[1]) - corta.largo) < 0.01, `${n}: la espiga sale un grueso del canto y mide ${corta.largo} mm`);
  ok(JSON.stringify(sinNada.piezas[2].contorno.filter((c) => c.length === 3 && c[2] > 100)) === "[]", `${n}: sin encaje, ese canto queda como estaba`);
  // Lo que distingue las dos maneras: «sin encaje» no corta nada; la espiga corta, su espiga en el faldón y su caja en el asiento.
  const pr = propias(n, b, casos, casos[0]);
  if (!pr) continue;
  const mSin = pr.marcas[pr.opciones.findIndex((o) => o.clase === "sin-encaje")], mCon = pr.marcas[pr.opciones.findIndex((o) => o.clase === "espiga-corta")];
  ok(JSON.stringify(mSin) === "{}", `${n}: sin encaje no hay nada marcado`);
  const caja = (mCon.asiento || [])[0] || [], espiga = (mCon.faldon || [])[0] || [];
  // Una espiga de 14 mm es más corta que el grueso (15): las dos medidas se comparan de mayor a menor.
  const mide = (m) => { const [u, v] = cajaDe(m), [e1, e2] = [corta.largo, 15].sort((p, q) => q - p); return Math.abs(u - e1) < 0.01 && Math.abs(v - e2) < 0.01; };
  ok(Object.keys(mCon).sort().join() === "asiento,faldon" && mCon.asiento.length === 1 && mCon.faldon.length === 1, `${n}: con espiga corta, una marca en el asiento y otra en el faldón`);
  ok(caja.length === 5 && JSON.stringify(caja[0]) === JSON.stringify(caja[4]) && mide(caja),
    `${n}: la marca del asiento es la caja nueva, cerrada, de ${corta.largo} × 15 (${cajaDe(caja)})`);
  ok(espiga.length === 4 && mide(espiga) && Math.abs(largoDe(espiga) - (corta.largo + 30)) < 0.01,
    `${n}: la marca del faldón es la espiga, de ${corta.largo} mm y un grueso de salida (${cajaDe(espiga)})`);
}
{
  // «Sin encaje» se ofrece solo si las dos piezas ya tienen otra unión: un faldón que solo toca el asiento se soltaría.
  const b = conApoyoCorto(30, true), x = En.poner(b), casos = x.casos || [];
  ok(casos.length === 1 && casos[0].opciones.length === 1 && casos[0].opciones[0].clase === "espiga-corta",
    `un apoyo corto que es la única unión de la pieza: solo con espiga (${casos.map((c) => c.opciones.map((o) => o.clase))})`);
  if (casos.length === 1) decidida("un apoyo corto que es la única unión", b, { [casos[0].clave]: "A" });
  // Con 50 mm ya cabe una espiga de las de siempre: no hay nada que decidir.
  const y = En.poner(conApoyoCorto(50, false));
  ok(!y.faltan.length && !(y.casos || []).length, "un apoyo de 50 mm: Talla pone la espiga sola");
}

// ── Los encajes entre dos gruesos ──
// El boceto de la lámpara de mesa: la base de terciado de 15 y dos pantallas de acrílico de 5 que se cruzan. La caja mide
// el grueso de la pieza que entra (5), la espiga mide de largo el de la que la recibe (15), y todo se arma y se corta.
{
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", "lampara-de-mesa.json"), "utf8"));
  for (const p of r.piezas) {
    p.huecos = [];
    p.operaciones = p.operaciones.filter((o) => o.tipo === "contorno");
    p.contorno = p.id === "base" ? rect(240, 240) : rect(200, 300);
  }
  const x = En.poner(r);
  ok(!x.faltan.length && x.espigas >= 3 && x.ranuras >= 1, `lámpara: Talla pone los encajes entre dos gruesos (${x.faltan.map((p) => p.frase).join("; ")})`);
  const base = x.receta.piezas.find((p) => p.id === "base");
  const medidas = (h) => {
    const xs = h.filter((c) => c.length > 1).map((c) => c[1]), ys = h.filter((c) => c.length > 1).map((c) => c[2]);
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  };
  ok((base.huecos || []).length >= 3 && base.huecos.every((h) => Math.abs(Math.min(...medidas(h)) - 5) < 1e-6),
    `lámpara: cada caja de la base mide 5 mm, el grueso del acrílico (${(base.huecos || []).map((h) => medidas(h).join("×")).join(", ")})`);
  for (const id of ["pantalla-a", "pantalla-b"]) {
    const p = x.receta.piezas.find((q) => q.id === id);
    const abajo = Math.min(...p.contorno.filter((c) => c.length > 1).map((c) => c[2]));
    ok(Math.abs(abajo + 15) < 1e-6, `lámpara: la espiga de ${id} mide 15 mm, el grueso de la base (${-abajo})`);
  }
  const arreglada = Ar.arreglar(x.receta, {}).receta;
  ok(!revisar(arreglada).length, `lámpara: los encajes se arman: ${revisar(arreglada).join("; ")}`);
  ok(!bloquea(F.revisar(arreglada)).length, `lámpara: los encajes se pueden cortar: ${bloquea(F.revisar(arreglada)).join("; ")}`);
  ok(!bloquea(C.plan(arreglada).problemas).length, `lámpara: los encajes pasan a código: ${bloquea(C.plan(arreglada).problemas).join("; ")}`);
}

console.log(`${total - fallas}/${total} pruebas de las etapas y los encajes pasaron`);
if (fallas) process.exit(1);
