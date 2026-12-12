// Pruebas de los DXF y SVG (ui/motor/vectores.js) y de su revisor (bin/vectores_revisa.py).
// Uso: node pruebas/vectores.mjs
//
// Estos archivos van a otro programa, que escribe su propio código G. Lo que Talla tiene que asegurar es que la forma que
// entrega es la del proyecto, en su lugar y en milímetros. Tres partes:
//   1. Lo que se escribe: de cada receta (las de ejemplo, una con adornos calados y grabados, y una con ranura y taladro),
//      cada pieza está una vez, en el paño y en el lugar del plan de corte, punto por punto; cada hueco va en su capa;
//      nada se acerca a la orilla más que el acomodo; el DXF y el SVG traen lo mismo; y el revisor de Python los aprueba.
//   2. El revisor de Python, que no conoce al que escribe: frena cada archivo roto a propósito y dice por qué.
//   3. Guardar: la acción entera, como la corre la app.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const m of ["geometria", "cuerpos", "adornos", "armable", "fresas", "alcanza", "corte", "vectores"]) require(path.join(RAIZ, `ui/motor/${m}.js`));
const C = globalThis.TallaCorte, V = globalThis.TallaVectores, F = globalThis.TallaFresas, Ad = globalThis.TallaAdornos, A = globalThis.TallaAlcanza;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; if (fallas < 40) console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((f) => f.endsWith(".json")).sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", f), "utf8")));
const receta = (id) => copia(recetas.find((r) => r.id === id));
// Un panel con componentes comprados (botones, un ventilador y un parlante): el mismo de pruebas/corte.mjs. La receta dice
// cuál y dónde, y el recorte lo dibuja ui/motor/adornos.js. Pasa por todas las revisiones de aquí como una receta más.
recetas.push({
  formato: 2, id: "panel-con-componentes", categoria: "control-arcade", nombre: { es: "Panel con componentes" }, descripcion: { es: "Prueba." },
  material: { tipo: "acrilico", grueso: 3, plancha: [600, 900] }, union: "tornillo", parametros: {},
  piezas: [{ id: "panel", cantidad: 1, contorno: [["M", 0, 0], ["L", 420, 0], ["L", 420, 300], ["L", 0, 300], ["Z"]],
    operaciones: [{ tipo: "contorno", fresa: globalThis.TallaFresas.elegir("acrilico", "contorno", { profundidad: 3 }).id, profundidad: 3, pasada: 1.5, lado: "fuera", puentes: 4 }],
    componentes: [...[0, 1, 2].flatMap((i) => [{ componente: "boton-30", x: 150 + i * 36, y: 90 }, { componente: "boton-30", x: 150 + i * 36, y: 126 }]),
      { componente: "boton-24", x: 40, y: 40 }, { componente: "ventilador-80", x: 70, y: 230 }, { componente: "parlante-visaton-frs8", x: 350, y: 230 }] }],
  ensamble: [{ pieza: "panel", copia: 0, pos: [0, 0, 0], rot: [0, 0, 0], explota: [0, 0, 0] }],
  armado: [{ paso: 1, texto: { es: "Prueba." }, piezas: ["panel"] }],
});
const dice = (plan) => plan.problemas.map((p) => C.texto(p)).join(" | ");
F.superficie(600, 900);

/** Lee un DXF de Talla como lo leería cualquiera: pares de código y valor, y de ahí las formas por capa. */
function leerDxf(texto) {
  const l = texto.split("\r\n");
  if (l[l.length - 1] === "") l.pop();
  const pares = [];
  for (let i = 0; i < l.length; i += 2) pares.push([Number(l[i]), l[i + 1]]);
  const formas = [], tabla = [];
  let actual = null, enTabla = false;
  for (const [c, v] of pares) {
    if (c === 2 && v === "LAYER") enTabla = true;
    if (c === 0 && v === "ENDTAB") enTabla = false;
    if (enTabla && c === 2 && v !== "LAYER") tabla.push(v);
    if (c === 0) {
      if (v === "POLYLINE") formas.push((actual = { pts: [], cerrada: false }));
      else if (v === "CIRCLE") formas.push((actual = { circulo: [] }));
      else if (v !== "VERTEX") actual = null;
      continue;
    }
    if (!actual) continue;
    if (c === 8 && !actual.capa) actual.capa = v;
    if (c === 70 && actual.pts && !actual.pts.length) actual.cerrada = v === "1";
    if (actual.pts && (c === 10 || c === 20) && v !== "0.0") {
      if (c === 10) actual.pts.push([Number(v)]); else actual.pts[actual.pts.length - 1].push(Number(v));
    }
    if (actual.circulo && (c === 10 || c === 20 || c === 40)) actual.circulo.push(Number(v));
  }
  return { formas, tabla, pares };
}
/** Lee los trazos de un SVG de Talla, con la Y dada vuelta como en la máquina. */
function leerSvg(texto) {
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(texto), largo = Number(m[2]);
  const formas = [];
  let capa = null;
  for (const x of texto.matchAll(/<g id="([^"]+)"|<path d="([^"]+)"\/>|<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"\/>/g)) {
    if (x[1]) capa = x[1];
    else if (x[2]) {
      const nums = x[2].match(/-?\d+\.\d+/g).map(Number), pts = [];
      for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], largo - nums[i + 1]]);
      formas.push({ capa, pts, cerrada: x[2].endsWith(" Z") });
    } else formas.push({ capa, circulo: [Number(x[3]), largo - Number(x[4]), Number(x[5])] });
  }
  return { formas, ancho: Number(m[1]), largo };
}
const mismos = (p, q, tol) => p.length === q.length && p.every((a, i) => Math.abs(a[0] - q[i][0]) <= tol && Math.abs(a[1] - q[i][1]) <= tol);
const sinCierre = (p) => (p.length > 1 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1] ? p.slice(0, -1) : p);

// ── El revisor de Python, para todas las partes ──────────────────────────────────────────────────────────────────────
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "talla-vectores-"));
const guion = path.join(tmp, "revisa.py");
fs.writeFileSync(guion, [
  "import json, sys", `sys.path.insert(0, ${JSON.stringify(path.join(RAIZ, "bin"))})`, "import vectores_revisa",
  "casos = json.load(open(sys.argv[1], encoding='utf-8'))",
  "res = []",
  "for c in casos:",
  "    d, e = vectores_revisa.revisar([tuple(p) for p in c['panos']], c['grueso'], tuple(c['superficie']), c['piezas'], **{k: c[k] for k in ('margen',) if k in c})",
  "    res.append({'datos': d, 'dice': [p['frase'].format(**p['valores']) for p in e]})",
  "json.dump(res, open(sys.argv[2], 'w', encoding='utf-8'))", ""].join("\n"));
const revisa = (casos) => {
  const entrada = path.join(tmp, "entrada.json"), salida = path.join(tmp, "salida.json");
  fs.writeFileSync(entrada, JSON.stringify(casos));
  execFileSync("python3", ["-I", guion, entrada, salida]);
  return JSON.parse(fs.readFileSync(salida, "utf8"));
};
const piezasDe = (r) => r.piezas.reduce((s, p) => s + (p.cantidad || 1), 0);
const panosDe = (as) => { const ps = []; for (const a of as) { ps[a.hoja] = ps[a.hoja] || []; ps[a.hoja][a.nombre.endsWith(".dxf") ? 0 : 1] = a.texto; } return ps; };
const caso = (r, as, extra) => ({ panos: panosDe(as), grueso: r.material.grueso, superficie: [600, 900], piezas: piezasDe(r), ...extra });

// ── 1. Lo que se escribe ─────────────────────────────────────────────────────────────────────────────────────────────
const casos = recetas.map((r) => ({ nombre: r.id, r }));
{
  let r = receta("caja-sin-tornillos");
  r = Ad.poner(r, "base", [{ motivo: "circulo", modo: "calado", x: 112, y: 87, tamano: 70 }, { motivo: "hexagono", modo: "calado", x: 45, y: 87, tamano: 16 },
    { motivo: "estrella", modo: "grabado", x: 172, y: 87, tamano: 30, n: 5 }]);
  casos.push({ nombre: "caja adornada", r, calados: 2, grabados: 1 });
  r = receta("caja-sin-tornillos");
  const base = r.piezas.find((p) => p.id === "base");
  base.operaciones.push({ tipo: "ranura", fresa: base.operaciones[0].fresa, profundidad: 5, pasada: 4, alivio: "ninguno", ruta: [[150, 100], [170, 100]] });
  base.operaciones.push({ tipo: "taladro", fresa: F.elegir(r.material.tipo, "taladro", { profundidad: 15, ancho: 6 }).id, profundidad: 15, pasada: 4, puntos: [[60, 60], [190, 60]] });
  base.operaciones.push({ tipo: "taladro", fresa: F.elegir(r.material.tipo, "taladro", { profundidad: 6, ancho: 4 }).id, profundidad: 6, pasada: 4, puntos: [[125, 140]] });
  casos.push({ nombre: "caja con ranura y taladros", r, ranuras: 1, taladros: 3 });
}
const aprobar = [];
for (const c of casos) {
  const { r } = c;
  const plan = C.plan(r);
  ok(!plan.problemas.some((p) => p.gravedad === "bloquea"), `${c.nombre}: el plan se puede cortar (${dice(plan)})`);
  for (const idioma of ["es", "en"]) {
    const as = V.archivos(plan, r, idioma);
    const capas = V.CAPAS[idioma];
    ok(as.length === 2 * plan.hojas.length, `${c.nombre} (${idioma}): un DXF y un SVG por paño (${as.length} archivos, ${plan.hojas.length} paños)`);
    if (!as.length) continue;
    // Con varios materiales, el nombre dice además de qué plancha es: <id>-p<n>-<material>-<grueso>.
    const fin = (a) => { const h = plan.hojas[a.hoja]; return h.material ? `-${h.material}-${String(h.grueso).replace(".", "-")}.` : "."; };
    ok(as.every((a) => /^[a-z0-9-]+-p\d+(-[a-z-]+-\d+(-\d+)?)?\.(dxf|svg)$/.test(a.nombre) && a.nombre.startsWith(r.id + "-p" + (a.hoja + 1) + fin(a))), `${c.nombre}: los nombres son del proyecto y del paño`);
    let fueras = 0, calados = 0, grabados = 0, ranuras = 0, taladros = 0;
    plan.hojas.forEach((h, i) => {
      const dxf = leerDxf(as.find((a) => a.hoja === i && a.nombre.endsWith(".dxf")).texto);
      const svg = leerSvg(as.find((a) => a.hoja === i && a.nombre.endsWith(".svg")).texto);
      ok(dxf.pares.every(([c]) => Number.isInteger(c)), `${c.nombre}: cada par del DXF empieza con un código de grupo`);
      ok(dxf.pares[dxf.pares.length - 1].join() === "0,EOF", `${c.nombre}: el DXF termina con EOF`);
      ok(new Set(dxf.formas.map((f) => f.capa)).size === dxf.tabla.length && dxf.formas.every((f) => dxf.tabla.includes(f.capa)), `${c.nombre}: cada capa usada está en la tabla, y nada más`);
      ok(Math.abs(svg.ancho - h.ancho) < 1e-3 && Math.abs(svg.largo - h.largo) < 1e-3, `${c.nombre}: el SVG mide lo que el paño`);
      // El DXF y el SVG traen lo mismo, en el mismo orden.
      ok(dxf.formas.length === svg.formas.length && dxf.formas.every((f, k) => {
        const g = svg.formas[k];
        return f.capa === g.capa && (f.circulo ? g.circulo && f.circulo.every((v, j) => Math.abs(v - g.circulo[j]) <= 2e-3) : f.cerrada === g.cerrada && mismos(f.pts, g.pts, 2e-3));
      }), `${c.nombre} paño ${i + 1}: el DXF y el SVG traen las mismas formas`);
      // Cada pieza del paño está una vez, en el lugar del plan, punto por punto; y cada hueco suyo en su capa.
      const fuera = dxf.formas.filter((f) => f.capa === capas.fuera), dentro = dxf.formas.filter((f) => f.capa === capas.dentro);
      fueras += fuera.length;
      ok(fuera.length === h.puestas.length, `${c.nombre} paño ${i + 1}: un contorno por pieza (${fuera.length} de ${h.puestas.length})`);
      for (const q of h.puestas) {
        ok(fuera.filter((f) => f.cerrada && mismos(f.pts, sinCierre(q.contorno), 6e-4)).length === 1, `${c.nombre}: ${q.pieza} ${q.copia + 1} está una vez, en su lugar`);
        for (const hu of q.huecos) ok(dentro.some((f) => f.cerrada && mismos(f.pts, sinCierre(hu), 6e-4)), `${c.nombre}: un hueco de ${q.pieza} está en ${capas.dentro}`);
      }
      calados += dentro.length - h.puestas.reduce((s, q) => s + q.huecos.length, 0);
      grabados += dxf.formas.filter((f) => f.capa.startsWith(capas.grabado.split("_")[0] + "_")).length;
      ranuras += dxf.formas.filter((f) => f.capa.startsWith(capas.ranura.split("_")[0] + "_") && !f.cerrada).length;
      taladros += dxf.formas.filter((f) => f.capa.startsWith(capas.taladro.split("_")[0] + "_") && f.circulo).length;
      // Nada más cerca de la orilla que el acomodo, y todo dentro del paño.
      const xs = dxf.formas.flatMap((f) => (f.circulo ? [[f.circulo[0] - f.circulo[2], f.circulo[1] - f.circulo[2]], [f.circulo[0] + f.circulo[2], f.circulo[1] + f.circulo[2]]] : f.pts));
      const orilla = Math.min(...xs.map(([x, y]) => Math.min(x, y, h.ancho - x, h.largo - y)));
      ok(orilla >= A.borde() - 1e-3, `${c.nombre} paño ${i + 1}: nada queda más cerca de la orilla que ${A.borde()} mm (${orilla.toFixed(2)})`);
      // El orden: lo de adentro antes que el contorno que suelta la pieza.
      const ultimaDentro = dxf.formas.map((f) => f.capa !== capas.fuera).lastIndexOf(true);
      ok(ultimaDentro < dxf.formas.findIndex((f) => f.capa === capas.fuera) || ultimaDentro === -1, `${c.nombre}: los contornos van al final`);
    });
    ok(fueras === piezasDe(r), `${c.nombre}: están todas las piezas de la receta, con sus copias (${fueras} de ${piezasDe(r)})`);
    if (c.calados) ok(calados === c.calados, `${c.nombre}: los calados van en ${capas.dentro} (${calados})`);
    if (c.grabados) ok(grabados === c.grabados, `${c.nombre}: los grabados van en su capa (${grabados})`);
    if (c.ranuras) ok(ranuras === c.ranuras, `${c.nombre}: la ranura que no atraviesa va como línea (${ranuras})`);
    if (c.taladros) ok(taladros === c.taladros, `${c.nombre}: cada agujero es un círculo (${taladros})`);
    aprobar.push({ nombre: `${c.nombre} (${idioma})`, caso: caso(r, as) });
  }
}
{
  // Los nombres de las capas: la profundidad y el ancho se leen en el nombre, con «_» por decimal.
  const r = casos.find((c) => c.ranuras).r, plan = C.plan(r);
  const nombres = new Set(V.formas(plan.hojas[0], r, "es").map((f) => f.capa));
  const ancho = F.leer(r.piezas.find((p) => p.id === "base").operaciones[0].fresa).diametro;
  ok(nombres.has(`RANURA_5MM_ANCHO_${V._enNombre(ancho)}MM`) && nombres.has("TALADRO_15MM") && nombres.has("TALADRO_6MM"), `la ranura y los taladros dicen su profundidad en el nombre (${[...nombres].join(", ")})`);
  ok(V.capa("grabado", "es", 1.5) === "GRABADO_1_5MM" && V.capa("grabado", "en", 1.5) === "ENGRAVE_1_5MM", "un decimal va con «_», que el R12 acepta en un nombre");
  ok(!V.archivos({ hojas: plan.hojas, problemas: [{ gravedad: "bloquea" }] }, r, "es").length, "un plan con algo que bloquea no se escribe");
}
const aprobados = revisa(aprobar.map((x) => x.caso));
aprobar.forEach((x, i) => ok(!aprobados[i].dice.length, `el revisor aprueba ${x.nombre} (dijo: ${aprobados[i].dice[0] || ""})`));
ok(aprobados.every((x) => x.datos.every((d) => d.separacion === null || d.separacion >= A.SEPARA - 0.05)), "y mide entre pieza y pieza lo que deja el acomodo");

// ── 2. El revisor frena lo roto ──────────────────────────────────────────────────────────────────────────────────────
{
  const r = receta("caja-sin-tornillos"), plan = C.plan(r);
  const as = V.archivos(plan, r, "es");
  const dxf = as[0].texto, svg = as[1].texto;
  const con = (d, s, extra) => ({ panos: [[d, s]], grueso: r.material.grueso, superficie: [600, 900], piezas: piezasDe(r), ...extra });
  // Un plan «escrito mal»: el que escribe se equivoca y el revisor lo tiene que ver.
  const torcido = (cambia) => {
    const p = copia(plan);
    cambia(p.hojas[0]);
    const formas = V.formas(p.hojas[0], r, "es");
    return [V.dxf(formas), V.svg(formas, p.hojas[0].ancho, p.hojas[0].largo)];
  };
  const mover = (q, dx, dy) => { q.contorno = q.contorno.map(([x, y]) => [x + dx, y + dy]); q.huecos = q.huecos.map((h) => h.map(([x, y]) => [x + dx, y + dy])); };
  const [encimaD, encimaS] = torcido((h) => { const [a, b] = h.puestas; mover(b, a.contorno[0][0] - b.contorno[0][0] + 3, a.contorno[0][1] - b.contorno[0][1] + 3); });
  const [orillaD, orillaS] = torcido((h) => { const q = h.puestas[0]; mover(q, 4 - Math.min(...q.contorno.map((p) => p[0])), 0); });
  const [sueltoD, sueltoS] = torcido((h) => { const q = h.puestas.find((x) => x.huecos.length); q.huecos[0] = q.huecos[0].map(([x, y]) => [x, y + 400]); });
  const [faltaD, faltaS] = torcido((h) => { h.puestas.pop(); });
  const rotos = [
    ["una entidad que Talla no escribe", con(dxf.replace("  0\r\nPOLYLINE", "  0\r\nLINE"), svg), /entidad que Talla no escribe: LINE/],
    ["un contorno abierto", con(dxf.replace(/(CORTE_FUERA\r\n 62\r\n1\r\n 66\r\n1\r\n 10\r\n0\.0\r\n 20\r\n0\.0\r\n 30\r\n0\.0\r\n 70\r\n)1/, "$10"), svg), /no está cerrada|mismas formas/],
    ["un punto movido solo en el DXF", con(dxf.replace(/( 10\r\n)(\d+)\.(\d{3})(\r\n 20)/, (m, a, e, d, b) => `${a}${Number(e) + 5}.${d}${b}`), svg), /mismas formas/],
    ["un texto en el SVG", con(dxf, svg.replace("</svg>", '<text x="1" y="1">hola</text>\n</svg>')), /algo que Talla no escribe/],
    ["un DOCTYPE con entidades", con(dxf, svg.replace("<svg", '<!DOCTYPE svg [<!ENTITY a "b">]>\n<svg')), /al comienzo/],
    ["un script en el SVG", con(dxf, svg.replace("</svg>", "<script>alert(1)</script>\n</svg>")), /algo que Talla no escribe/],
    ["un estilo en un grupo", con(dxf, svg.replace('stroke-width="0.2">', 'stroke-width="0.2" style="x">')), /algo que Talla no escribe/],
    ["un SVG en pulgadas", con(dxf, svg.replace(/width="([\d.]+)mm"/, 'width="$1in"')), /milímetros/],
    ["una capa que no es de Talla", con(dxf.split("CORTE_DENTRO").join("CAPA_X"), svg), /capa que no es de Talla/],
    ["un grabado más hondo que el material", con(dxf.split("CORTE_DENTRO").join("GRABADO_20MM").split("\r\n 62\r\n5\r\n").join("\r\n 62\r\n30\r\n"),
      svg.split("CORTE_DENTRO").join("GRABADO_20MM").split("#0000ff").join("#ff7f00")), /baja 20 mm y no debería atravesar/],
    ["dos piezas encima", con(encimaD, encimaS), /dos piezas quedan a 0[.,]0 mm/],
    ["una pieza pegada a la orilla", con(orillaD, orillaS), /de la orilla del paño/],
    ["un hueco fuera de su pieza", con(sueltoD, sueltoS), /fuera de las piezas/],
    ["una pieza que falta", con(faltaD, faltaS), /la receta trae 5 piezas y los archivos traen 4/],
    ["un paño más grande que la máquina", con(dxf, svg, { superficie: [300, 300] }), /no entra en tu superficie de corte de 300 × 300/],
    ["una franja más ancha que la que dejó el acomodo", con(dxf, svg, { margen: 25 }), /franja libre de 25 mm/],
    ["un DXF cortado", con(dxf.split("\r\n").slice(0, -3).join("\r\n") + "\r\n", svg), /cortado|no es de Talla|final/],
    ["algo después del final", con(dxf + "  0\r\nEOF\r\n", svg), /después del final/],
    ["un DXF con otra versión", con(dxf.replace("AC1009", "AC1015"), svg), /no es de Talla en la línea/],
    ["un paño sin su SVG", { ...con(dxf, svg), panos: [[dxf]] }, /le falta uno de sus dos archivos/],
    ["un grueso que no es un número", con(dxf, svg, { grueso: true }), /grueso/],
  ];
  const dichos = revisa(rotos.map((x) => x[1]));
  rotos.forEach(([nombre, , patron], i) => ok(dichos[i].dice.length && dichos[i].dice.some((x) => patron.test(x)), `el revisor frena ${nombre} (dijo: ${dichos[i].dice.join(" | ") || "nada"})`));
  // Las dos mitades en idiomas distintos tampoco pasan.
  const en = V.archivos(plan, r, "en");
  const mezcla = revisa([con(dxf, en[1].texto), { ...con(dxf, svg), panos: [[dxf, svg], [en[0].texto, en[1].texto]], piezas: 2 * piezasDe(r) }]);
  ok(mezcla[0].dice.some((x) => /mismas formas/.test(x)), "un DXF en castellano con un SVG en inglés no pasa");
  ok(mezcla[1].dice.some((x) => /dos idiomas/.test(x)), "dos paños en idiomas distintos no pasan");
}

// ── 3. Guardar: la acción entera ─────────────────────────────────────────────────────────────────────────────────────
{
  const datos = path.join(tmp, "datos"), carpeta = path.join(tmp, "Talla");
  fs.mkdirSync(datos, { recursive: true });
  const entorno = { ...process.env, HOME: tmp, TALLA_DATOS: datos, TALLA_CARPETA: carpeta };
  const guardar = (r, archivos) => {
    const entrada = path.join(tmp, "g-entrada.json"), salida = path.join(tmp, "g-salida.json");
    fs.writeFileSync(entrada, JSON.stringify({ receta: JSON.stringify(r), archivos: JSON.stringify(archivos) }));
    execFileSync("python3", [path.join(RAIZ, "bin/vectores.py"), "guardar", entrada, salida], { env: entorno });
    return JSON.parse(fs.readFileSync(salida, "utf8"));
  };
  const lista = (d) => (fs.existsSync(d) ? fs.readdirSync(d).sort() : []);
  const r = receta("banco-nordico"), plan = C.plan(r);
  const as = V.archivos(plan, r, "es").map(({ nombre, texto }) => ({ nombre, texto }));
  const dir = path.join(carpeta, r.id);
  const sinMedir = guardar(r, as);
  ok(!sinMedir.ok && sinMedir.falta === "superficie" && !lista(dir).length, "sin la superficie de corte anotada en Ajustes no se guarda nada, y dice qué falta");
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900" }));
  const roto = as.map((a, i) => (i === 2 ? { ...a, texto: a.texto.replace("AC1009", "AC1015") } : a));
  const malo = guardar(r, roto);
  ok(!malo.ok && malo.problemas.length && malo.problemas[0].valores.archivo === `${r.id}-p2.dxf / ${r.id}-p2.svg` && !lista(dir).length,
    `un paño roto no deja guardar ninguno, y dice cuál (${JSON.stringify(malo.problemas && malo.problemas[0])})`);
  ok(!guardar(r, as.slice(0, 3)).ok, "un paño sin uno de sus archivos no se guarda");
  ok(!guardar(r, as.map((a) => ({ ...a, nombre: a.nombre.replace(r.id, "otro") }))).ok && !guardar(r, [{ nombre: "../fuera.dxf", texto: as[0].texto }, as[1]]).ok, "un nombre que no es de este proyecto se rechaza");
  ok(!guardar(r, as.filter((a) => a.nombre.includes("-p1."))).ok, "con un paño de menos, faltan piezas y no se guarda");
  const bien = guardar(r, as);
  ok(bien.ok && bien.carpeta === dir && bien.archivos.length === as.length && bien.leeme === "LEEME-DXF.txt", `los archivos de verdad se guardan (${bien.error || ""} ${JSON.stringify(bien.problemas || "")})`);
  ok(lista(dir).join() === ["LEEME-DXF.txt", ...as.map((a) => a.nombre)].sort().join(), `en la carpeta quedan los archivos y su guía (${lista(dir).join(", ")})`);
  ok(as.every((a) => fs.readFileSync(path.join(dir, a.nombre), "utf8") === a.texto), "lo que queda en el disco es, letra por letra, lo que se revisó");
  const leeme = fs.readFileSync(path.join(dir, "LEEME-DXF.txt"), "utf8");
  ok(/Talla NO lo revisa/.test(leeme) && /No hay puentes/.test(leeme) && /milimetros/.test(leeme) && /ADELANTE A LA IZQUIERDA/.test(leeme) && /en el aire/.test(leeme),
    "el LEEME dice que el código de otro programa no lo revisa Talla, que faltan los puentes, la unidad y dónde va el cero");
  ok(/CORTE_FUERA \(5\): el contorno/.test(leeme) && /CORTE_DENTRO \(14\)/.test(leeme), "y cada capa, con cuántas formas trae y qué es");
  ok(/al menos 16 mm/.test(leeme) && /al menos 10 mm:/.test(leeme), "y el lugar que hay para la fresa, medido en los archivos");
  // Una segunda exportación no deja los archivos viejos al lado; el código G de la carpeta no se toca.
  fs.writeFileSync(path.join(dir, r.id + "-p9.dxf"), "viejo");
  fs.writeFileSync(path.join(dir, r.id + "-p1-1-espiral-arriba-6.nc"), "codigo");
  fs.writeFileSync(path.join(datos, "config.json"), JSON.stringify({ superficie: "600x900", idioma_ui: "en" }));
  const en = V.archivos(plan, r, "en").map(({ nombre, texto }) => ({ nombre, texto }));
  const otra = guardar(r, en);
  ok(otra.ok && otra.leeme === "README-DXF.txt" && !lista(dir).includes(r.id + "-p9.dxf") && !lista(dir).includes("LEEME-DXF.txt"), `al guardar de nuevo no queda nada viejo al lado (${lista(dir).join(", ")})`);
  ok(lista(dir).includes(r.id + "-p1-1-espiral-arriba-6.nc"), "y el código G que había no se toca");
  const papelera = lista(path.join(datos, "papelera"));
  ok(papelera.length === 1 && lista(path.join(datos, "papelera", papelera[0])).includes(r.id + "-p9.dxf"), "lo viejo pasa a la papelera de la app, no se borra");
  const readme = fs.readFileSync(path.join(dir, "README-DXF.txt"), "utf8");
  ok(/Talla does NOT check it/.test(readme) && /CUT_OUTSIDE \(5\)/.test(readme) && /There are no tabs/.test(readme), "en inglés, la guía dice lo mismo");
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fallas ? `\n${fallas} de ${total} revisiones fallaron` : `Vectores: ${total} revisiones, todo bien`);
process.exit(fallas ? 1 : 0);
