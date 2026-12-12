// Pruebas del presupuesto (ui/motor/presupuesto.js) y del dibujo en números que va a su PDF (TallaDibujo.figura).
// Uso: node pruebas/presupuesto.mjs
//
// Un presupuesto es plata: si la cuenta falla, alguien cobra de menos o un cliente recibe un papel que no cuadra. Por eso
// no se compara ninguna hoja: se revisan propiedades.
//   1. Lo que se teclea se entiende como lo quiso decir la persona: «24.990» son veinticuatro mil, y «1,5» uno y medio.
//   2. La cuenta cuadra SIEMPRE: cada monto es un entero, el total es la suma de los montos, y nada es negativo. Sobre
//      valores al azar, con semilla fija.
//   3. El tiempo y las planchas salen del plan de corte de verdad, sobre las recetas de ejemplo.
//   4. Las tarifas que se guardan vuelven limpias, y lo que no se entiende se bota.
//   5. El dibujo en números es el mismo dibujo que se ve: las mismas caras, y ninguna fuera de su cuadro.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "lista", "alcanza", "corte", "codigo", "dibujo", "presupuesto"]) {
  require(path.join(RAIZ, "ui/motor", f + ".js"));
}
const P = globalThis.TallaPresupuesto, C = globalThis.TallaCorte, Cu = globalThis.TallaCuerpos, D = globalThis.TallaDibujo;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: salió ${JSON.stringify(a)} y se esperaba ${JSON.stringify(b)}`);
// Un azar con semilla fija: la misma prueba todas las veces.
let semilla = 20261207;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const recetas = fs.readdirSync(path.join(RAIZ, "recetas")).filter((x) => x.endsWith(".json")).sort()
  .map((x) => JSON.parse(fs.readFileSync(path.join(RAIZ, "recetas", x), "utf8")));

// ── 1. Lo que se teclea ────────────────────────────────────────────────────────
for (const [escrito, vale] of [["24.990", 24990], ["24,990", 24990], ["$ 24.990", 24990], ["1.234.567", 1234567], ["1,234,567", 1234567],
  ["1.234,5", 1234.5], ["1,234.5", 1234.5], ["1,5", 1.5], ["1.5", 1.5], ["0,125", 0.125], ["0.125", 0.125], ["45,50", 45.5],
  ["15000", 15000], ["12.", 12], [".5", 0.5], [" 8 000 ", 8000], [7, 7], ["", 0], ["abc", 0], ["-5", 0], ["5-", 0], [null, 0],
  [undefined, 0], [NaN, 0], [Infinity, 0], [-3, 0], ["1.2.3,4", 123.4]]) {
  igual(P.numero(escrito), vale, `«${escrito}» se entiende`);
}
igual(P.numero("5000000000"), P.TOPE, "un valor no pasa del tope");
igual(P.numero("90", 60), 60, "ni del tope de su casillero");
igual(P.texto("  Ana \n  Pérez\t", 80), "Ana Pérez", "un texto queda en una línea");
igual(P.texto("x".repeat(200), 80).length, 80, "y cortado a su largo");

// ── 2. La cuenta cuadra ────────────────────────────────────────────────────────
igual(P.calcular({ planchas: "1,5", valorPlancha: "24.990", minMaquina: 45, horaMaquina: "15000", minMano: "90", horaMano: 8000, otros: "3.500" }),
  { lineas: [{ clave: "material", cantidad: 1.5, valor: 24990, monto: 37485 }, { clave: "maquina", cantidad: 45, valor: 15000, monto: 11250 },
    { clave: "mano", cantidad: 90, valor: 8000, monto: 12000 }, { clave: "otros", cantidad: 1, valor: 3500, monto: 3500 }], total: 64235 }, "una cuenta de ejemplo");
igual(P.calcular({}), { lineas: [], total: 0 }, "sin valores no hay cuenta");
igual(P.calcular(null), { lineas: [], total: 0 }, "ni con nada");
igual(P.calcular({ minMaquina: 60, horaMaquina: 0, planchas: 2 }).lineas, [], "una línea sin valor no sale");
igual(P.calcular({ minMaquina: 10, horaMaquina: 100 }).lineas[0].monto, 17, "10 min a 100 la hora son 16,67: se redondea a 17");
igual(P.calcular({ minMaquina: 1, horaMaquina: 30 }).lineas[0].monto, 1, "y el medio va hacia arriba (0,5 es 1)");
const ORDEN = ["material", "maquina", "mano", "otros"];
for (let i = 0; i < 400; i++) {
  const raro = () => [azar() * 3e5, String(Math.round(azar() * 9e4)), (azar() * 500).toFixed(2).replace(".", ","), "", "x", -4, null, 1e12][Math.floor(azar() * 8)];
  const d = { planchas: raro(), valorPlancha: raro(), minMaquina: raro(), horaMaquina: raro(), minMano: raro(), horaMano: raro(), otros: raro() };
  const c = P.calcular(d), dicho = JSON.stringify(d);
  ok(c.lineas.every((l) => Number.isInteger(l.monto) && l.monto > 0 && l.monto <= P.TOPE), `cada monto es un entero positivo y con tope — ${dicho}`);
  ok(c.total === c.lineas.reduce((s, l) => s + l.monto, 0), `el total es la suma de las líneas — ${dicho}`);
  ok(c.lineas.every((l, k) => k === 0 || ORDEN.indexOf(l.clave) > ORDEN.indexOf(c.lineas[k - 1].clave)), `las líneas van en su orden — ${dicho}`);
  ok(c.lineas.every((l) => l.cantidad >= 0 && l.valor >= 0), `nada es negativo — ${dicho}`);
  // Más minutos nunca cuestan menos.
  const mas = P.calcular({ ...d, minMaquina: P.numero(d.minMaquina, P.MINUTOS) + 30 });
  ok(mas.total >= c.total, `más minutos de máquina no bajan el total — ${dicho}`);
}
igual([P.plata(1234567, "$", "es"), P.plata(1234567, "$", "en"), P.plata(999, "US$", "en"), P.plata(0, "$"), P.plata(1000.5), P.plata(-5, "$")],
  ["$1.234.567", "$1,234,567", "US$999", "$0", "$1.001", "$0"], "la plata se escribe con sus miles");
igual([P.duracion(135), P.duracion(60), P.duracion(0), P.duracion(44.6)], [{ horas: 2, minutos: 15 }, { horas: 1, minutos: 0 }, { horas: 0, minutos: 0 },
  { horas: 0, minutos: 45 }], "los minutos, en horas y minutos");

// ── 3. El tiempo y las planchas, del plan de verdad ────────────────────────────
igual(P.tiempo(null), { programas: 0, corte: 0, prepara: 0, sugerido: 0 }, "sin plan no hay tiempo");
igual(P.tiempo({ programas: [{ tiempo: 20 }, { tiempo: 20 }] }), { programas: 2, corte: 40, prepara: 20, sugerido: 60 }, "un tiempo justo no se redondea de más");
igual(P.tiempo({ programas: [{ tiempo: 20.1 }] }).sugerido, 35, "y uno que se pasa sube al paso siguiente");
igual(P.tiempo({ programas: [{ tiempo: NaN }, { tiempo: -1 }, null, { tiempo: 3 }] }).programas, 1, "un programa sin tiempo no cuenta");
igual(P.planchas(null), 0, "sin plan no hay planchas");
const ESPERADAS = { "banco-nordico": 1, "caja-sin-tornillos": 1, "numero-casa": 1, "repisa-con-barra": 2 };
for (const r of recetas) {
  const plan = C.plan(r), t = P.tiempo(plan);
  ok(plan.programas.length > 0, `${r.id}: el plan tiene programas`);
  ok(Math.abs(t.corte - plan.programas.reduce((s, p) => s + p.tiempo, 0)) < 1e-9, `${r.id}: el corte es la suma de sus programas`);
  ok(t.prepara === plan.programas.length * P.PREPARA, `${r.id}: la preparación va por programa`);
  ok(t.sugerido % P.PASO === 0 && t.sugerido >= t.corte + t.prepara - 1e-6 && t.sugerido - (t.corte + t.prepara) < P.PASO,
    `${r.id}: lo sugerido (${t.sugerido}) es el corte más la preparación (${(t.corte + t.prepara).toFixed(1)}), redondeado hacia arriba`);
  const n = P.planchas(plan);
  // Con varios materiales, la tabla 1 de terciado y la tabla 1 de acrílico son dos planchas.
  ok(n === new Set(plan.hojas.map((h) => `${h.clave || ""}|${h.plancha}`)).size && plan.hojas.every((h) => Number.isInteger(h.plancha) && h.plancha >= 1),
    `${r.id}: las planchas son las tablas distintas de sus paños`);
  const pm = P.porMaterial(plan);
  ok(pm.reduce((s, m) => s + m.planchas, 0) === n && pm.length === new Set(plan.hojas.map((h) => h.clave || "")).size,
    `${r.id}: las planchas de cada material suman las del proyecto (${JSON.stringify(pm)})`);
  if (r.id in ESPERADAS) igual(n, ESPERADAS[r.id], `${r.id}: cuántas planchas ocupa`);
  ok(n <= plan.hojas.length, `${r.id}: nunca más planchas que paños`);
}
// Con lo que hay en el taller: dos tablas chicas son dos planchas, aunque sean del mismo tamaño.
{
  const repisa = recetas.find((r) => r.id === "repisa-con-barra");
  const plan = C.plan(repisa, { tablas: [{ que: "tabla", material: "pino", grueso: 18, ancho: 300, largo: 1200, cantidad: 3 }] });
  ok(P.planchas(plan) >= 1 && P.planchas(plan) <= 3, "con tablas del taller, se cuentan las que se ocupan");
}

// ── 4. Las tarifas que se guardan ──────────────────────────────────────────────
const PARTIDA = { horaMaquina: 0, horaMano: 0, taller: "", nota: "", moneda: "$", validez: P.VALIDEZ, detalle: false, planchas: {} };
for (const rara of ["", "{", "null", "[]", "7", '"x"', '{"planchas": [1, 2]}', '{"validez": -3, "moneda": "", "horaMaquina": "x", "detalle": "si"}']) {
  igual(P.leer(rara), PARTIDA, `lo que no se entiende (${rara}) vuelve a la partida`);
}
const buenas = { horaMaquina: 15000, horaMano: 8000.5, taller: "  Taller   Soto ", nota: "Con IVA.\nAbono 50 %.", moneda: "US$", validez: 0, detalle: true,
  planchas: { "mdf-15": 24990, "pino-18": "12.500", "../x": 5, "acrilico-3": 0, "terciado-12.5": 31000 } };
const leidas = P.leer(JSON.stringify(buenas));
igual(leidas, { horaMaquina: 15000, horaMano: 8000.5, taller: "Taller Soto", nota: "Con IVA. Abono 50 %.", moneda: "US$", validez: 0, detalle: true,
  planchas: { "mdf-15": 24990, "pino-18": 12500, "terciado-12.5": 31000 } }, "las tarifas se leen limpias");
igual(P.escribir(leidas), P.escribir(P.leer(P.escribir(leidas))), "y guardarlas dos veces da lo mismo");
{
  const muchas = { taller: "T".repeat(500), nota: "N".repeat(900), moneda: "PESOS", planchas: {} };
  for (let i = 0; i < 40; i++) muchas.planchas[`mdf-${i + 1}`] = 1000 + i;
  const texto = P.escribir(muchas), vuelta = P.leer(texto);
  ok(texto.length <= 2000, `lo que se guarda cabe en la config (${texto.length} letras)`);
  igual([vuelta.taller.length, vuelta.nota.length, vuelta.moneda, Object.keys(vuelta.planchas).length], [P.LARGOS.taller, P.LARGOS.nota, "PESO", P.RECUERDA], "cada texto a su largo, y se recuerdan las últimas planchas");
  ok("mdf-40" in vuelta.planchas && !("mdf-1" in vuelta.planchas), "las últimas, no las primeras");
}
igual(P.clavePlancha("mdf", 15), "mdf-15", "la llave de una plancha");
igual(P.clavePlancha("aluminio-compuesto", 3.5), "aluminio-compuesto-3.5", "con su grueso");

// ── 5. El dibujo en números es el mismo dibujo ─────────────────────────────────
igual(D.figura([], {}), null, "sin cuerpos no hay figura");
for (const r of recetas) {
  const cuerpos = Cu.de(r);
  for (const abre of [0, 1]) {
    const f = D.figura(cuerpos, { abre }), svg = D.svg(cuerpos, { abre, fijo: true });
    const que = `${r.id} ${abre ? "abierto" : "armado"}`;
    ok(f && f.caras.length > 0, `${que}: tiene caras`);
    if (!f) continue;
    igual(f.caras.length, (svg.match(/<path class="cara/g) || []).length, `${que}: las mismas caras que el dibujo que se ve`);
    igual(f.caja.map((v) => Math.round(v * 10) / 10), svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number), `${que}: el mismo cuadro`);
    const [x, y, w, h] = f.caja;
    let fuera = 0, malos = 0, numeros = 0;
    for (const c of f.caras) {
      if (![0, 1, 2, 3].includes(c.t)) malos++;
      for (const [lista, minimo] of [[c.r, 6], [c.l, 4]]) for (const l of lista) {
        if (l.length < minimo || l.length % 2) malos++;
        for (let i = 0; i < l.length; i += 2) {
          numeros += 2;
          if (!Number.isFinite(l[i]) || !Number.isFinite(l[i + 1])) malos++;
          else if (l[i] < x - 0.2 || l[i] > x + w + 0.2 || l[i + 1] < y - 0.2 || l[i + 1] > y + h + 0.2) fuera++;
        }
      }
    }
    igual([malos, fuera], [0, 0], `${que}: ${numeros} números, todos buenos y dentro del cuadro`);
  }
  const armado = D.figura(cuerpos, {}), abierto = D.figura(cuerpos, { abre: 1 });
  ok(abierto.caja[2] * abierto.caja[3] > armado.caja[2] * armado.caja[3], `${r.id}: abierto ocupa más papel que armado`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones del presupuesto`);
process.exit(fallas ? 1 : 0);
