// Pruebas de las vistas de un diseño (ui/motor/vistas.js): la hoja con cuatro vistas que mira la IA de la persona.
// Uso: node pruebas/vistas.mjs
//
// No se compara ninguna imagen: se revisan propiedades de lo que el motor pinta.
//   1. La hoja: cuatro cuadros iguales, en su orden, con su número, sus medidas y sus ejes.
//   2. Lo que se ve es lo que hay: un tablero de medidas conocidas ocupa, en cada vista, el área que le toca; lo que queda
//      detrás de otra pieza no se ve desde ese lado y sí desde otro; lo que no se ve desde ningún lado se dice (ocultas).
//   3. Nada se pinta en la franja del número ni en el margen, salvo la raya del suelo.
//   4. Entre dos piezas que se tocan va una línea. Cada pieza va con su color.
//   5. Los nombres: de una pieza que se ve, dentro del cuadro, sin taparse, con cuántas copias tiene.
//   6. La hoja no usa el idioma de la pantalla: números, letras de eje e ids.
//   7. El dibujo que calcó la persona no sale en la hoja que va a la IA.
//   8. La misma receta da la misma hoja, la receta no cambia, y una receta rota no bota nada.
// Corre sobre los ejemplos, los muebles a tamaño real de pruebas/uso_casos.mjs y una muestra de cada tipo de objeto.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { casos } from "./uso_casos.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "muestras", "vistas"]) {
  require(path.join(RAIZ, `ui/motor/${m}.js`));
}
const C = globalThis.TallaCuerpos, Ad = globalThis.TallaAdornos, M = globalThis.TallaMuestras, Vi = globalThis.TallaVistas;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const cerca = (a, b, parte) => Math.abs(a - b) <= Math.abs(b) * parte;

const rect = (a, b) => [["M", 0, 0], ["L", a, 0], ["L", a, b], ["L", 0, b], ["Z"]];
const op = () => [{ tipo: "contorno", fresa: "recta-6", profundidad: 18, pasada: 3, lado: "fuera", puentes: 4 }];
/** Una receta de prueba con estas piezas: [{id, ancho, alto, pos, rot, material}]. */
const receta = (piezas, extra = {}) => ({ formato: 2, id: "prueba", categoria: "a-medida", nombre: { es: "Prueba", en: "Test" },
  descripcion: { es: "Una prueba.", en: "A test." }, material: { tipo: "terciado", grueso: 18, plancha: [1220, 2440] }, union: "tornillo",
  piezas: piezas.map((p) => ({ id: p.id, cantidad: 1, contorno: p.contorno || rect(p.ancho, p.alto), operaciones: op(), ...(p.mas || {}) })),
  ensamble: piezas.map((p) => ({ pieza: p.id, copia: 0, pos: p.pos || [0, 0, 0], rot: p.rot || [0, 0, 0], explota: [0, 0, 100] })), ...extra });

const PAPEL = Vi.COLORES.papel, LINEA = Vi.COLORES.linea, SUELO = Vi.COLORES.suelo;
const es = (p, j, c) => p.rgba[j * 4] === c[0] && p.rgba[j * 4 + 1] === c[1] && p.rgba[j * 4 + 2] === c[2];
/** Cuántos puntos de un cuadro no son papel ni la raya del suelo. */
const pintados = (p) => { let n = 0; for (let j = 0; j < p.w * p.h; j++) if (!es(p, j, PAPEL) && !es(p, j, SUELO)) n++; return n; };
const huella = (h) => { let x = 0; for (const p of h.paneles) for (let i = 0; i < p.rgba.length; i += 7) x = (x * 31 + p.rgba[i]) >>> 0; return x; };
const panel = (h, id) => h.paneles.find((p) => p.id === id);

let peor = 0, quien = "";
/** Lo que vale para cualquier diseño. */
function revisar(nombre, r, opc) {
  const antes = JSON.stringify(r);
  const t = performance.now();
  const h = Vi.hoja(r, opc);
  const ms = performance.now() - t;
  if (ms > peor) { peor = ms; quien = nombre; }
  ok(JSON.stringify(r) === antes, `${nombre}: dibujar la hoja no cambia la receta`);
  ok(!!h, `${nombre}: sale una hoja`);
  if (!h) return null;
  ok(h.ancho === Vi.HOJA.ancho && h.alto === Vi.HOJA.alto, `${nombre}: la hoja mide ${Vi.HOJA.ancho} × ${Vi.HOJA.alto} (${h.ancho} × ${h.alto})`);
  ok(h.paneles.length === 4 && h.paneles.every((p, n) => p.id === Vi.VISTAS[n].id && p.n === n + 1), `${nombre}: cuatro cuadros, en su orden y con su número`);
  // Las piezas que se dibujan son las de la receta: lo que corta la CNC y los extras. Ni la pared ni lo de uso.
  const cuerpos = C.de(r).filter((c) => !["pared", "uso", "idea"].includes(c.clase));
  const ids = [...new Set(cuerpos.map((c) => String(c.id)))];
  ok(JSON.stringify([...h.piezas].sort()) === JSON.stringify([...ids].sort()), `${nombre}: se dibujan las piezas de la receta (${h.piezas.join(", ")})`);
  ok(h.ocultas.every((id) => ids.includes(id)), `${nombre}: lo oculto es de la receta`);
  for (const id of ids) {
    const ve = h.paneles.reduce((s, p) => s + (p.ve[id] || 0), 0);
    ok(h.ocultas.includes(id) ? ve === 0 : ve > 0, `${nombre}: ${id} ${h.ocultas.includes(id) ? "no se ve y se dice" : "se ve en alguna vista"}`);
  }
  // La caja del proyecto, sacada aparte de los cuerpos.
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of cuerpos) { const k = C.caja(c); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], k.min[i]); max[i] = Math.max(max[i], k.max[i]); } }
  for (let e = 0; e < 3; e++) ok(Math.abs(h.mide[e] - (max[e] - min[e])) <= 1.5, `${nombre}: la medida en ${"xyz"[e]} es la del proyecto (${h.mide[e].toFixed(1)} y ${(max[e] - min[e]).toFixed(1)})`);
  h.paneles.forEach((p, n) => {
    const v = Vi.VISTAS[n], donde = `${nombre}, vista ${p.n}`;
    ok(p.w === h.ancho / 2 && p.h === h.alto / 2 && p.x === (n % 2) * p.w && p.y === (n >> 1) * p.h, `${donde}: el cuadro está en su lugar`);
    ok(p.rgba.length === p.w * p.h * 4, `${donde}: un color por punto`);
    let opaco = true;
    for (let j = 3; j < p.rgba.length; j += 4) if (p.rgba[j] !== 255) { opaco = false; break; }
    ok(opaco, `${donde}: nada transparente (un JPEG no lo guarda)`);
    ok(p.mide === v.ejes.map((e) => `${"xyz"[e]} ${Math.round(h.mide[e])}`).join(" · ") + " mm", `${donde}: dice sus medidas (${p.mide})`);
    ok(p.ejes.length === 3 && p.ejes.every((e) => Number.isFinite(e.dx + e.dy)), `${donde}: trae hacia dónde va cada eje`);
    // El dibujo cabe en su cuadro, bajo la franja del número.
    const [x0, y0, x1, y1] = p.dibujo;
    ok(x0 >= Vi.MARGEN - 1 && x1 <= p.w - Vi.MARGEN + 1 && y0 >= Vi.CABEZA + Vi.MARGEN - 1 && y1 <= p.h - Vi.MARGEN + 1,
      `${donde}: el dibujo deja libres el margen y la franja de arriba (${p.dibujo.map(Math.round).join(", ")})`);
    let fuera = 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const j = y * p.w + x;
      if (es(p, j, PAPEL) || es(p, j, SUELO)) continue;
      if (x < x0 - 3 || x > x1 + 3 || y < y0 - 3 || y > y1 + 3) fuera++;
    }
    ok(fuera === 0, `${donde}: nada pintado fuera del dibujo (${fuera} puntos)`);
    ok(pintados(p) > 0 && p.rayas > 0, `${donde}: hay algo dibujado, con sus líneas`);
    // En las dos vistas de frente y de lado, la escala es la misma en los dos ejes, y el dibujo mide lo que el proyecto.
    if (v.ejes.length === 2) {
      ok(Math.abs((x1 - x0) - h.mide[v.ejes[0]] * p.k) <= 2 && Math.abs((y1 - y0) - h.mide[v.ejes[1]] * p.k) <= 2,
        `${donde}: el dibujo mide lo que el proyecto, a escala`);
    }
    if (opc && opc.suelo && v.alza === 0) {
      ok(p.piso !== null && p.piso >= Math.round(y1) && p.piso <= Math.round(y1) + 2, `${donde}: la raya del suelo va justo bajo el proyecto`);
    } else ok(p.piso === null, `${donde}: sin raya de suelo`);
    // Los nombres.
    ok(p.rotulos.length <= Vi.MAX_ROTULOS && (v.id === "perspectiva" || !p.rotulos.length), `${donde}: los nombres van solo en la perspectiva`);
    p.rotulos.forEach((a, i) => {
      const m = /^(.+?)(?: ×(\d+))?$/.exec(a.texto), id = m && m[1];
      ok(ids.includes(id) && (p.ve[id] || 0) > 0, `${donde}: el nombre «${a.texto}» es de una pieza que se ve`);
      ok(Number(m && m[2] ? m[2] : 1) === cuerpos.filter((c) => String(c.id) === id).length, `${donde}: «${a.texto}» dice cuántas copias hay`);
      ok(a.x >= 0 && a.y >= Vi.CABEZA && a.x + a.w <= p.w && a.y + a.h <= p.h, `${donde}: «${a.texto}» queda dentro del cuadro`);
      ok(a.ax >= 0 && a.ax < p.w && a.ay >= 0 && a.ay < p.h, `${donde}: «${a.texto}» apunta dentro del cuadro`);
      ok(p.rotulos.every((b, k) => k <= i || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y), `${donde}: «${a.texto}» no tapa otro nombre`);
    });
    ok(new Set(p.rotulos.map((a) => a.texto)).size === p.rotulos.length, `${donde}: ningún nombre va dos veces`);
  });
  return h;
}

// ── 1 y 2. Un tablero de medidas conocidas ───────────────────────────────────────────────────────────────────────────
{
  const h = revisar("un tablero acostado", receta([{ id: "tabla", ancho: 400, alto: 300 }]), { suelo: true });
  const de = (id, a, b, parte) => {
    const p = panel(h, id), n = pintados(p);
    ok(cerca(n, a * b * p.k * p.k, parte), `el tablero, vista «${id}»: ocupa ${a} × ${b} mm a escala (${n} puntos y ${Math.round(a * b * p.k * p.k)})`);
  };
  de("arriba", 400, 300, 0.02);
  de("frente", 400, 18, 0.2);
  de("lado", 300, 18, 0.2);
  ok(Math.round(h.mide[0]) === 400 && Math.round(h.mide[1]) === 300 && Math.round(h.mide[2]) === 18, `el tablero mide 400 × 300 × 18 (${h.mide.map(Math.round)})`);
  ok(panel(h, "perspectiva").rotulos.length === 1 && panel(h, "perspectiva").rotulos[0].texto === "tabla", "y lleva su nombre en la perspectiva");
  // Sin el dato del suelo no va la raya.
  ok(Vi.hoja(receta([{ id: "tabla", ancho: 400, alto: 300 }])).paneles.every((p) => p.piso === null), "sin suelo no hay raya");
}

// ── 2. Lo que queda detrás no se ve desde ese lado ───────────────────────────────────────────────────────────────────
{
  // Un panel de pie al frente y un taco de pie más atrás, dentro de su sombra.
  const r = receta([{ id: "panel", ancho: 400, alto: 300, pos: [0, 0, 0], rot: [90, 0, 0] },
    { id: "taco", ancho: 100, alto: 100, pos: [150, 120, 0], rot: [90, 0, 0] }]);
  const cs = C.de(r), a = C.caja(cs.find((c) => c.id === "panel")), b = C.caja(cs.find((c) => c.id === "taco"));
  ok(b.min[1] > a.max[1] && b.min[0] > a.min[0] && b.max[0] < a.max[0] && b.max[2] < a.max[2], "el taco de prueba queda detrás del panel");
  const h = revisar("un taco detrás de un panel", r);
  ok(panel(h, "frente").ve.taco === 0 && panel(h, "frente").ve.panel > 0, "de frente el taco no se ve: lo tapa el panel");
  ok(panel(h, "arriba").ve.taco > 0 && panel(h, "lado").ve.taco > 0, "desde arriba y de lado sí se ve");
  ok(!h.ocultas.length, "y no queda como oculto");
  ok(!panel(h, "perspectiva").rotulos.some((x) => x.texto === "taco") || panel(h, "perspectiva").ve.taco >= 12, "un nombre va solo en una pieza que se ve");

  // Una caja cerrada con un taco adentro: el taco no se ve desde ningún lado, y la hoja lo dice.
  const caja = receta([
    { id: "fondo", ancho: 300, alto: 300, pos: [0, 0, 0] }, { id: "tapa", ancho: 300, alto: 300, pos: [0, 0, 282] },
    { id: "frente", ancho: 300, alto: 300, pos: [0, 18, 0], rot: [90, 0, 0] }, { id: "espalda", ancho: 300, alto: 300, pos: [0, 300, 0], rot: [90, 0, 0] },
    { id: "izquierda", ancho: 300, alto: 300, pos: [0, 0, 0], rot: [90, 0, 90] }, { id: "derecha", ancho: 300, alto: 300, pos: [282, 0, 0], rot: [90, 0, 90] },
    { id: "adentro", ancho: 60, alto: 60, pos: [120, 120, 100] }]);
  const k = Object.fromEntries(C.de(caja).map((c) => [c.id, C.caja(c)]));
  const todo = { min: [0, 1, 2].map((e) => Math.min(...Object.values(k).map((x) => x.min[e]))), max: [0, 1, 2].map((e) => Math.max(...Object.values(k).map((x) => x.max[e]))) };
  ok([0, 1, 2].every((e) => k.adentro.min[e] > todo.min[e] + 17 && k.adentro.max[e] < todo.max[e] - 17), "el taco de prueba queda dentro de la caja");
  const hc = revisar("un taco dentro de una caja cerrada", caja);
  ok(JSON.stringify(hc.ocultas) === '["adentro"]', `lo que no se ve desde ningún lado se dice (${hc.ocultas})`);
}

// ── 4. Una línea entre dos piezas que se tocan, y cada una con su color ──────────────────────────────────────────────
{
  const r = receta([{ id: "una", ancho: 200, alto: 300 }, { id: "otra", ancho: 200, alto: 300, pos: [200, 0, 0] }],
    { extras: [{ id: "barra", forma: "barra-redonda", material: "acero", medidas: [20], largo: 400, cantidad: 1, corte: "entero" }] });
  r.ensamble.push({ pieza: "barra", copia: 0, pos: [0, 150, 60], rot: [0, 90, 0], explota: [0, 0, 100] });
  const h = revisar("dos tablas juntas y una barra", r, { colores: { terciado: [1, 0, 0] } });
  if (h) {
    const p = panel(h, "arriba"), y = Math.round(p.dibujo[1] + 20), medio = Math.round((p.dibujo[0] + p.dibujo[2]) / 2);
    let raya = false;
    for (let x = medio - 3; x <= medio + 3; x++) if (es(p, y * p.w + x, LINEA)) raya = true;
    ok(raya, "entre dos tablas que se tocan va una línea, aunque sean del mismo color");
    const j = y * p.w + Math.round(p.dibujo[0] + 30);
    ok(p.rgba[j * 4] > 150 && p.rgba[j * 4 + 1] < 60 && p.rgba[j * 4 + 2] < 60, `una tabla va con el color de su material (${[...p.rgba.slice(j * 4, j * 4 + 3)]})`);
    ok(h.piezas.includes("barra") && (p.ve.barra || 0) > 0, "un extra (una barra) también se dibuja");
    const yb = Math.round((p.dibujo[1] + p.dibujo[3]) / 2), jb = yb * p.w + Math.round(p.dibujo[0] + 60);
    ok(Math.abs(p.rgba[jb * 4] - p.rgba[jb * 4 + 2]) < 40 && p.rgba[jb * 4 + 1] > 90, `y va en gris, no con el color de la madera (${[...p.rgba.slice(jb * 4, jb * 4 + 3)]})`);
  }
}

// ── 5 y 6. Lo que se escribe encima: sin palabras de ningún idioma ───────────────────────────────────────────────────
{
  const banco = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/banco-nordico.json"), "utf8"));
  const h = Vi.hoja(banco, { suelo: true });
  const llamadas = { imagen: [], texto: [], otras: 0 };
  const ctx = new Proxy({}, {
    get: (o, k) => {
      if (k === "createImageData") return (w, hh) => ({ width: w, height: hh, data: new Uint8ClampedArray(w * hh * 4) });
      if (k === "putImageData") return (im, x, y) => llamadas.imagen.push([im.width, im.height, x, y, im.data[0]]);
      if (k === "fillText") return (t) => llamadas.texto.push(String(t));
      if (k === "measureText") return (t) => ({ width: String(t).length * 10 });
      if (k in o) return o[k];
      return () => { llamadas.otras++; };
    },
    set: (o, k, v) => { o[k] = v; return true; },
  });
  let cayo = "";
  try { Vi.pintar(ctx, h); } catch (e) { cayo = String(e); }
  ok(!cayo, `pintar la hoja no falla (${cayo})`);
  ok(JSON.stringify(llamadas.imagen.map((x) => x.slice(0, 4))) === JSON.stringify(h.paneles.map((p) => [p.w, p.h, p.x, p.y])), "cada cuadro se pinta en su lugar");
  for (const n of ["1", "2", "3", "4"]) ok(llamadas.texto.includes(n), `la hoja lleva el número ${n}`);
  for (const p of h.paneles) ok(llamadas.texto.includes(p.mide), `y las medidas de la vista ${p.n} («${p.mide}»)`);
  for (const a of panel(h, "perspectiva").rotulos) ok(llamadas.texto.includes(a.texto), `y el nombre «${a.texto}»`);
  ok(panel(h, "perspectiva").rotulos.length >= 2, `el banco de ejemplo lleva el nombre de sus piezas (${panel(h, "perspectiva").rotulos.map((a) => a.texto)})`);
  const ids = new Set(banco.piezas.map((p) => p.id));
  const raros = llamadas.texto.filter((t) => !/^[1-4]$/.test(t) && !/^[xyz]$/.test(t) && !/^[xyz] \d+( · [xyz] \d+){1,2} mm$/.test(t) && !ids.has(t.replace(/ ×\d+$/, "")));
  ok(!raros.length, `la hoja no escribe palabras de ningún idioma: números, ejes e ids (${raros.slice(0, 4)})`);
}

// ── 7. El dibujo que calcó la persona no va en la hoja de la IA ──────────────────────────────────────────────────────
{
  const sin = receta([{ id: "placa", ancho: 400, alto: 300 }]);
  const calco = { x: 200, y: 150, tamano: 160, giro: 0, modo: "calado",
    contornos: [[["M", -500, -500], ["L", 500, -500], ["L", 500, 500], ["L", -500, 500], ["Z"]]] };
  const con = receta([{ id: "placa", ancho: 400, alto: 300, mas: { calcos: [calco] } }]);
  const a = Vi.hoja(sin), b = Vi.hoja(con), c = Vi.hoja(Ad.sinDibujo(con));
  ok(pintados(panel(b, "arriba")) !== pintados(panel(a, "arriba")), "un calco calado se ve en el dibujo de la pieza (la prueba mira algo)");
  ok(huella(c) === huella(a), "sin su dibujo (como va a la IA), la hoja es la de la pieza sola");
  ok(!JSON.stringify(Ad.sinDibujo(con)).includes("contornos"), "y la receta que va con ella no trae el dibujo");
}

// ── Dos piezas con el mismo contorno y distinto grueso: cada una con el suyo ─────────────────────────────────────────
{
  // Pasó con la muestra de la base de baile: la cubierta de 6 mm salía con los 14 mm de la base, que tiene su mismo contorno.
  const forma = rect(300, 300);
  const dos = receta([{ id: "base", contorno: forma }, { id: "cubierta", contorno: forma, pos: [0, 0, 18], mas: { grueso: 5 } }]);
  const cs = C.de(dos);
  if (cs.length === 2 && cs[0].contorno === cs[1].contorno && cs[0].grueso !== cs[1].grueso) {
    const h = revisar("una base y su cubierta, del mismo contorno", dos);
    ok(Math.abs(h.mide[2] - (18 + cs[1].grueso)) <= 0.5, `cada pieza va con su grueso (${h.mide[2]} mm de alto)`);
  } else ok(false, `la prueba necesita dos piezas del mismo contorno y distinto grueso (${cs.map((c) => c.grueso)})`);
}

// ── 8. Lo mismo dos veces, y lo que no se puede dibujar ──────────────────────────────────────────────────────────────
{
  const banco = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas/banco-nordico.json"), "utf8"));
  ok(huella(Vi.hoja(banco, { suelo: true })) === huella(Vi.hoja(banco, { suelo: true })), "la misma receta da la misma hoja");
  for (const [nombre, x] of [["nada", null], ["un objeto vacío", {}], ["una receta sin piezas", { ...banco, piezas: [], ensamble: [] }], ["un texto", "banco"]]) {
    let h = "cayó";
    try { h = Vi.hoja(x); } catch { /* se revisa abajo */ }
    ok(h === null, `${nombre}: no hay hoja, y no se cae`);
  }
  // Una pieza con un contorno roto no bota la hoja: se dibuja lo demás.
  const rota = { ...banco, piezas: banco.piezas.map((p, i) => (i ? p : { ...p, contorno: [["M", 0, 0], ["L", NaN, 5]] })) };
  let h = "cayó";
  try { h = Vi.hoja(rota); } catch { /* se revisa abajo */ }
  ok(h !== "cayó" && h && h.piezas.length >= 1, "una pieza rota no bota la hoja");
  ok(Vi.hoja(banco, { ancho: 100, alto: 80 }) === null, "en una hoja donde no cabe nada no se dibuja");
}

// ── Los ejemplos, los muebles a tamaño real y una muestra de cada tipo ───────────────────────────────────────────────
for (const f of fs.readdirSync(path.join(RAIZ, "recetas")).filter((x) => x.endsWith(".json")).sort()) {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8"));
  const h = revisar(`el ejemplo ${r.id}`, r, { suelo: true });
  ok(h && !h.ocultas.length, `el ejemplo ${r.id}: todas sus piezas se ven en alguna vista (${h && h.ocultas})`);
}
for (const [nombre, c] of Object.entries(casos())) revisar(`el caso ${nombre}`, c.receta, { suelo: true });
const estilos = Object.keys(M.ESTILOS);
Object.keys(M.PERFILES).forEach((t, i) => {
  // Un estilo distinto por tipo, para pasar por todos sin dibujar las 574 muestras.
  const r = M.estilo(estilos[i % estilos.length], t, {}) || M.estilo(estilos[0], t, {});
  if (r) revisar(`la muestra ${t}`, { ...r, categoria: t });
});

// Dibujar una hoja demora décimas de segundo. El tope es holgado: lo que se busca es que no se vaya a varios segundos.
ok(peor < 4000, `la hoja más lenta demoró ${Math.round(peor)} ms (${quien})`);

if (fallas) { console.log(`✗ ${fallas} de ${total} revisiones de las vistas fallaron`); process.exit(1); }
console.log(`✓ ${total} revisiones de las vistas de un diseño (la más lenta, ${Math.round(peor)} ms: ${quien})`);
