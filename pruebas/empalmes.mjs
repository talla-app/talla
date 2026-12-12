// Pruebas de las piezas largas que parte Talla (ui/motor/empalmes.js).
// Uso: node pruebas/empalmes.mjs
//
// Una pieza que no cabe en la superficie de corte se parte en dos, con una cubrejunta. Se revisan propiedades, no dibujos:
//   1. Los límites: qué cabe, qué es una pieza larga y qué no se puede partir.
//   2. El corte de un contorno: las dos partes suman el área de la pieza, y no se corta por una curva ni por un vértice.
//   3. Lo partido ocupa el mismo lugar que lo entero: cada punto de la pieza entera cae en una de sus dos partes, cada
//      hueco y cada operación siguen donde estaban, las dos partes caben en la superficie de corte, y la cubrejunta tapa
//      la junta, apoyada en material y sin pisar a nadie. Lo partido pasa armable.js, fresas.js y corte.js.
//   4. Todas o ninguna: si una pieza larga no tiene dónde partirse, la receta vuelve igual y se dice por qué.
//   5. La revisión ve un empalme que alguien rompió, y los pasos del armado que pone Talla caben en el formato.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "adornos", "armable", "fresas", "resiste", "alcanza", "corte", "lecciones", "arregla", "etapas", "encajes", "empalmes"]) {
  require(path.join(RAIZ, "ui/motor", f + ".js"));
}
const Em = globalThis.TallaEmpalmes, En = globalThis.TallaEncajes, A = globalThis.TallaArmable, G = globalThis.TallaGeo;
const F = globalThis.TallaFresas, Co = globalThis.TallaCorte, Cu = globalThis.TallaCuerpos, Al = globalThis.TallaAlcanza;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const copia = (r) => JSON.parse(JSON.stringify(r));
F.superficie(600, 900);   // la superficie de corte medida
const bloquea = (ps) => ps.filter((p) => !p.gravedad || p.gravedad === "bloquea").map(A.texto);
const rect = (a, b, x = 0, y = 0) => [["M", x, y], ["L", x + a, y], ["L", x + a, y + b], ["L", x, y + b], ["Z"]];
const circulo = (r, cx, cy) => [["M", cx + r, cy], ["A", r, r, 0, 1, 1, cx - r, cy], ["A", r, r, 0, 1, 1, cx + r, cy], ["Z"]];
const corta = (g) => [{ tipo: "contorno", fresa: "espiral-arriba-6", profundidad: g, pasada: 4, lado: "fuera", puentes: 4, rampa: 25 }];
const area = (cmds) => { const p = G.leerContorno(cmds); let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(s) / 2; };
const neta = (p) => area(p.contorno) - (p.huecos || []).reduce((n, h) => n + area(h), 0);

/** Un arcade de pie de prueba: dos costados de 520 × 1700 y, entre ellos, la base, el techo y una repisa. */
function arcade(opc = {}) {
  const g = opc.grueso || 15, costado = opc.costado || rect(520, 1700);
  return { formato: 2, id: "arcade-de-prueba", categoria: opc.categoria || "arcade", nombre: { es: "Arcade de prueba" }, descripcion: { es: "Para las pruebas." },
    material: { tipo: "mdf", grueso: g, plancha: [1520, 2440] }, union: opc.union || "tornillo",
    piezas: [
      { id: "costado", cantidad: 2, contorno: costado, operaciones: corta(g), ...(opc.huecos ? { huecos: opc.huecos } : {}) },
      { id: "base", cantidad: 1, contorno: rect(500, 480), operaciones: corta(g) },
      { id: "techo", cantidad: 1, contorno: rect(500, 480), operaciones: corta(g) },
      { id: "repisa", cantidad: 1, contorno: rect(500, 400), operaciones: corta(g) },
      ...(opc.mas || []),
    ],
    ensamble: [
      { pieza: "costado", copia: 0, pos: [0, 0, 0], rot: [90, 0, 90], explota: [-200, 0, 0] },
      { pieza: "costado", copia: 1, pos: [500 + g, 0, 0], rot: [90, 0, 90], explota: [200, 0, 0] },
      { pieza: "base", copia: 0, pos: [g, 20, 60], rot: [0, 0, 0], explota: [0, 0, -100] },
      { pieza: "techo", copia: 0, pos: [g, 20, 1640], rot: [0, 0, 0], explota: [0, 0, 100] },
      { pieza: "repisa", copia: 0, pos: [g, 20, opc.repisa || 1000], rot: [0, 0, 0], explota: [0, -100, 0] },
      ...(opc.masEnsamble || []),
    ],
    ...(opc.armado === false ? {} : { armado: [{ paso: 1, texto: { es: "Pon la base, la repisa y el techo entre los dos costados.", en: "Fit the base, the shelf and the top between the two sides." },
      piezas: ["costado", "base", "techo", "repisa", ...(opc.mas || []).map((p) => p.id)] }] }) };
}
/** Un taca taca grande de prueba: dos paredes largas de 1400 × 160 con los agujeros de ocho barras, y dos arcos. */
function taca() {
  const g = 15, L = 1400, H = 160, fondo = 700, xs = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 175 + i * 150);
  return { formato: 2, id: "taca-taca-de-prueba", categoria: "taca-taca-grande", nombre: { es: "Taca taca de prueba" }, descripcion: { es: "Para las pruebas." },
    material: { tipo: "mdf", grueso: g, plancha: [1520, 2440] }, union: "tornillo",
    piezas: [
      { id: "pared", cantidad: 2, contorno: rect(L, H), huecos: xs.map((x) => circulo(8.5, x, 110)), operaciones: corta(g) },
      { id: "arco", cantidad: 2, contorno: rect(fondo, H), operaciones: corta(g) },
    ],
    // La cancha es un tablero comprado a medida, acostado entre las paredes: una junta ahí desviaría la pelota.
    extras: [{ id: "barra", forma: "barra-redonda", material: "acero", medidas: [16], largo: fondo + 2 * g + 300, cantidad: 8, corte: "entero" },
      { id: "cancha", forma: "tablero", material: "madera", medidas: [L - 2 * g, 6], largo: fondo, cantidad: 1, corte: "entero" }],
    ensamble: [
      { pieza: "pared", copia: 0, pos: [0, g, 0], rot: [90, 0, 0], explota: [0, -80, 0] },
      { pieza: "pared", copia: 1, pos: [0, fondo + 2 * g, 0], rot: [90, 0, 0], explota: [0, 80, 0] },
      { pieza: "arco", copia: 0, pos: [0, g, 0], rot: [90, 0, 90], explota: [-80, 0, 0] },
      { pieza: "arco", copia: 1, pos: [L - g, g, 0], rot: [90, 0, 90], explota: [80, 0, 0] },
      ...xs.map((x, i) => ({ pieza: "barra", copia: i, pos: [x, fondo + 2 * g + 150, 110], rot: [90, 0, 0], explota: [0, 0, 60] })),
      { pieza: "cancha", copia: 0, pos: [L / 2, g, 13], rot: [-90, 0, 0], explota: [0, 0, -60] },
    ],
    armado: [{ paso: 1, texto: { es: "Une las paredes y los arcos, pon la cancha y pasa las barras.", en: "Join the walls and the ends, fit the field and pass the rods." }, piezas: ["pared", "arco", "barra", "cancha"] }] };
}
const cuerposDe = (r, id) => Cu.de(r).filter((c) => c.id === id);

// ── 1. Los límites ──
{
  const lim = Em.limites(), b = Al.borde();
  ok(lim.ancho === 600 - 2 * b && lim.largo === 900 - 2 * b, `lo más grande que cabe es la superficie menos la franja de cada orilla: ${lim.ancho} × ${lim.largo}`);
  ok(Em.parteMax(520) === lim.largo && Em.parteMax(700) === lim.ancho && Em.parteMax(lim.largo + 1) === 0, "una parte angosta puede ser larga, una ancha va atravesada, y una más ancha que todo no cabe");
  const r = arcade(), pieza = (a, l, tipo) => ({ ...r, categoria: tipo || "arcade", piezas: [{ id: "x", cantidad: 1, contorno: rect(a, l), operaciones: corta(15) }] });
  const larga = (a, l, tipo) => { const q = pieza(a, l, tipo); return Em.esLarga(q, q.piezas[0]); };
  ok(larga(520, 1700) && larga(1700, 520), "520 × 1700 es una pieza larga, dibujada de pie o acostada");
  ok(!larga(520, 880) && !larga(880, 580), "lo que cabe entero no es una pieza larga");
  ok(larga(580, 2 * lim.largo) && !larga(580, 2 * lim.largo + 1), "lo más largo que se parte en dos es dos veces lo que cabe");
  ok(!larga(700, 1200), "700 × 1200 no sale de dos partes: no es una pieza larga, y la frena la regla de siempre");
  ok(!larga(520, 1700, "mueble") && !larga(520, 1700, "banco"), "solo se parte en los tipos de Em.TIPOS: un mueble recibe peso");
  ok(JSON.stringify(Em.TIPOS) === JSON.stringify(Object.keys(Em.CARAS)), "cada tipo que se parte dice por qué cara va su cubrejunta");
  ok(Em.CARAS["taca-taca-grande"].length === 1 && Em.CARAS["taca-taca-grande"][0] === "fuera", "en el taca taca la cubrejunta va solo por fuera: adentro está la cancha");
}

// ── 2. El corte de un contorno ──
{
  const c = rect(520, 1700), x = Em._cortar(c, 1, 850);
  ok(x && Math.abs(area(x.bajo) + area(x.alto) - area(c)) < 1e-6, "un rectángulo: las dos partes suman su área");
  ok(x && x.v[0] === 0 && x.v[1] === 520, "la junta va de un lado al otro");
  ok(Em._cortar(c, 1, 1700) === null && Em._cortar(c, 1, 0.2) === null, "no se corta por un vértice ni pegado a uno");
  // Un costado con la esquina de arriba redonda y el frente inclinado: la curva queda entera en su parte.
  const forma = [["M", 0, 0], ["L", 520, 0], ["L", 520, 1500], ["A", 200, 200, 0, 0, 1, 320, 1700], ["L", 0, 1700], ["L", 0, 1200], ["L", 60, 700], ["L", 0, 600], ["Z"]];
  const y = Em._cortar(forma, 1, 850);
  ok(y && Math.abs(area(y.bajo) + area(y.alto) - area(forma)) < 0.01, "una forma con un lado inclinado: las dos partes suman su área");
  ok(y && y.alto.filter((t) => t[0] === "A").length === 1 && !y.bajo.some((t) => t[0] === "A"), "la curva queda entera, en la parte de arriba");
  ok(Em._cortar(forma, 1, 1600) === null, "no se corta por una curva");
  // Una forma en U: la recta la cruza cuatro veces.
  const u = [["M", 0, 0], ["L", 500, 0], ["L", 500, 1000], ["L", 350, 1000], ["L", 350, 300], ["L", 150, 300], ["L", 150, 1000], ["L", 0, 1000], ["Z"]];
  ok(Em._cortar(u, 1, 600) === null && Em._cortar(u, 1, 150) !== null, "no se corta donde la pieza quedaría en más de dos pedazos");
}

// ── 3. Lo partido ocupa el lugar de lo entero ──
/** Revisa una receta partida contra la entera. `espera`: {piezas: [ids largas], cara}. */
function revisaPartida(nombre, antes, x, espera) {
  const r = x.receta, lim = Em.limites();
  ok(x.empalmes === espera.piezas.length && !x.faltan.length, `${nombre}: partió ${x.empalmes} piezas y esperaba ${espera.piezas.length}: ${x.faltan.map(A.texto).join("; ")}`);
  if (x.empalmes !== espera.piezas.length) return;
  ok(Array.isArray(r.empalmes) && r.empalmes.length === espera.piezas.length, `${nombre}: la receta dice sus empalmes`);
  ok(!Em.largas(r).length, `${nombre}: no queda ninguna pieza larga entera`);
  for (const m of r.empalmes) {
    const entera = antes.piezas.find((p) => p.id === m.pieza), [pa, pb] = m.partes.map((id) => r.piezas.find((p) => p.id === id));
    const pc = r.piezas.find((p) => p.id === m.cubrejunta), donde = `${nombre}, «${m.pieza}»`;
    ok(entera && pa && pb && pc && !r.piezas.some((p) => p.id === m.pieza), `${donde}: quedan sus dos partes y su cubrejunta, y la entera ya no está`);
    if (!entera || !pa || !pb || !pc) continue;
    ok(m.cara === espera.cara, `${donde}: la cubrejunta va por ${espera.cara}, y dice ${m.cara}`);
    for (const p of [pa, pb, pc]) {
      const k = G.caja(G.leerContorno(p.contorno));
      ok((k.ancho <= lim.ancho + 1e-6 && k.alto <= lim.largo + 1e-6) || (k.alto <= lim.ancho + 1e-6 && k.ancho <= lim.largo + 1e-6), `${donde}: «${p.id}» cabe en la superficie de corte (${k.ancho} × ${k.alto})`);
      ok(p.cantidad === entera.cantidad, `${donde}: «${p.id}» va tantas veces como la entera`);
      ok(p.operaciones.filter((o) => o.tipo === "contorno").length === 1, `${donde}: «${p.id}» lleva su contorno`);
    }
    ok(Math.abs(neta(pa) + neta(pb) - neta(entera)) < 0.02, `${donde}: las dos partes suman el área de la entera`);
    ok((pa.huecos || []).length + (pb.huecos || []).length === (entera.huecos || []).length, `${donde}: ningún hueco se pierde ni se repite`);
    const rutas = (p) => p.operaciones.flatMap((o) => [...(o.ruta || []), ...(o.puntos || [])]);
    // Copia por copia: lo que era material sigue siéndolo, y cada corte sigue en su lugar del espacio.
    const enteras = cuerposDe(antes, entera.id), as = cuerposDe(r, pa.id), bs = cuerposDe(r, pb.id), cs = cuerposDe(r, pc.id);
    ok(as.length === enteras.length && bs.length === enteras.length && cs.length === enteras.length, `${donde}: cada copia tiene sus tres piezas`);
    const k = G.caja(G.leerContorno(entera.contorno)), eje = m.eje === "y" ? 1 : 0;
    enteras.forEach((c, i) => {
      if (!as[i] || !bs[i] || !cs[i]) return;
      const g = Cu.aGlobal(c.pos, c.rot);
      let mal = 0, vistos = 0;
      for (let u = k.x + 3.3; u < k.x + k.ancho; u += 17) for (let v = k.y + 3.3; v < k.y + k.alto; v += 17) {
        if (Math.abs((eje ? v : u) - m.en) < 0.6) continue;
        const q = g([u, v], c.grueso / 2), era = Cu.contiene(c, q, 0), es = (Cu.contiene(as[i], q, 0) ? 1 : 0) + (Cu.contiene(bs[i], q, 0) ? 1 : 0);
        vistos++;
        if (es !== (era ? 1 : 0)) mal++;
      }
      ok(vistos > 500 && mal === 0, `${donde}, copia ${i}: lo partido ocupa el mismo lugar que lo entero (${mal} puntos de ${vistos} no)`);
      const lugar = (cuerpo, pts) => pts.map((q) => Cu.aGlobal(cuerpo.pos, cuerpo.rot)(q, 0).map((n) => Math.round(n * 100) / 100).join(",")).sort();
      ok(JSON.stringify(lugar(c, rutas(entera))) === JSON.stringify([...lugar(as[i], rutas(pa)), ...lugar(bs[i], rutas(pb))].sort()), `${donde}, copia ${i}: cada cajera y cada punto sigue en su lugar`);
      // La cubrejunta: apoyada en una cara, tapa Em.TAPA a cada lado de la junta y tiene material detrás.
      const kc = G.caja(G.leerContorno(pc.contorno)), gc = Cu.aGlobal(cs[i].pos, cs[i].rot), n = Cu.direccion([0, 0, 1], cs[i].rot);
      ok(Math.abs((eje ? kc.alto : kc.ancho) - 2 * Em.TAPA) < 1e-6, `${donde}: la cubrejunta mide ${2 * Em.TAPA} mm a lo largo de la pieza`);
      ok((eje ? kc.ancho : kc.alto) >= Em.ANCHO_MIN, `${donde}: la cubrejunta mide ${Em.ANCHO_MIN} mm o más a lo largo de la junta`);
      let apoyo = 0, aire = 0;
      for (let u = 4; u < kc.ancho; u += 11) for (let v = 4; v < kc.alto; v += 11) {
        if ((pc.huecos || []).some((h) => G.dentro([u, v], G.leerContorno(h)))) continue;
        const medio = gc([u, v], c.grueso / 2);
        const detras = [-1, 1].map((s) => medio.map((t, d) => t + s * n[d] * c.grueso));
        const hay = detras.some((q) => Cu.contiene(as[i], q, 0) || Cu.contiene(bs[i], q, 0));
        // Un hueco de la pieza que la cubrejunta tapa (una caja con su espiga) no es material, y está bien.
        if (hay) apoyo++; else aire++;
      }
      ok(apoyo > 20 && aire <= apoyo * 0.25, `${donde}, copia ${i}: la cubrejunta está apoyada en sus dos partes (${apoyo} puntos con material, ${aire} sin)`);
      const lados = [0, 0];
      for (let u = 4; u < kc.ancho; u += 11) for (let v = 4; v < kc.alto; v += 11) {
        const q = gc([u, v], c.grueso / 2);
        const enA = [-1, 1].some((s) => Cu.contiene(as[i], q.map((t, d) => t + s * n[d] * c.grueso), 0));
        const enB = [-1, 1].some((s) => Cu.contiene(bs[i], q.map((t, d) => t + s * n[d] * c.grueso), 0));
        if (enA) lados[0]++; if (enB) lados[1]++;
      }
      ok(lados[0] > 8 && lados[1] > 8 && Math.abs(lados[0] - lados[1]) <= Math.max(lados[0], lados[1]) * 0.35, `${donde}, copia ${i}: la cubrejunta agarra las dos partes por igual (${lados})`);
    });
    // Los agujeros copiados calzan con los de la pieza.
    cs.forEach((c, i) => {
      for (const h of pc.huecos || []) {
        const kh = G.caja(G.leerContorno(h)), centro = Cu.aGlobal(c.pos, c.rot)([kh.x + kh.ancho / 2, kh.y + kh.alto / 2], c.grueso / 2);
        const n = Cu.direccion([0, 0, 1], c.rot);
        const libre = [-1, 1].every((s) => { const q = centro.map((t, d) => t + s * n[d] * c.grueso); return !Cu.contiene(as[i], q, 0) && !Cu.contiene(bs[i], q, 0); });
        ok(libre, `${donde}, copia ${i}: un agujero de la cubrejunta calza con el de la pieza`);
      }
    });
  }
  ok(!A.sePisan(r).length, `${nombre}: nada ocupa el lugar de otra pieza: ${JSON.stringify(A.sePisan(r).map((p) => [p.a, p.b]))}`);
  ok(!bloquea(A.revisar(r)).length, `${nombre}: se arma: ${bloquea(A.revisar(r)).join("; ")}`);
  ok(!bloquea(F.revisar(r)).length, `${nombre}: se puede cortar: ${bloquea(F.revisar(r)).join("; ")}`);
  ok(!bloquea(Co.plan(r).problemas).length, `${nombre}: pasa a código: ${bloquea(Co.plan(r).problemas).join("; ")}`);
  ok(!Em.revisar(r).length, `${nombre}: la revisión de los empalmes no dice nada: ${Em.revisar(r).map(A.texto).join("; ")}`);
  const otra = Em.partir(r);
  ok(otra.receta === r && otra.empalmes === 0, `${nombre}: partir dos veces no cambia nada`);
  // Las piezas que no eran largas siguen igual, byte por byte.
  for (const p of antes.piezas) if (!espera.piezas.includes(p.id)) ok(JSON.stringify(r.piezas.find((q) => q.id === p.id)) === JSON.stringify(p), `${nombre}: «${p.id}» no se tocó`);
  for (const e of antes.ensamble) if (!espera.piezas.includes(e.pieza)) ok(r.ensamble.some((q) => JSON.stringify(q) === JSON.stringify(e)), `${nombre}: «${e.pieza}» sigue en su lugar`);
}
{
  // Sin encajes: la cubrejunta va por dentro, entre los dos costados.
  const antes = arcade(), sello = JSON.stringify(antes), t0 = Date.now(), x = Em.partir(antes), ms = Date.now() - t0;
  ok(JSON.stringify(antes) === sello, "partir no cambia la receta que recibe");
  ok(ms < 4000, `partir un arcade demora ${ms} ms`);
  ok(bloquea(Em.revisar(antes)).length === 1 && /falta partirla/.test(bloquea(Em.revisar(antes))[0]), "la pieza larga entera se dice, y bloquea");
  revisaPartida("arcade", antes, x, { piezas: ["costado"], cara: "dentro" });
  const cs = cuerposDe(x.receta, "costado-cubrejunta").map((c) => Cu.caja(c));
  ok(cs.length === 2 && cs.every((k) => k.min[0] > 14.9 && k.max[0] < 515.1), "arcade: las dos cubrejuntas quedan entre los costados");
  // Una repisa apoyada justo en la franja: adentro no hay lugar, y va por fuera.
  const y = Em.partir(arcade({ repisa: 850 }));
  revisaPartida("arcade con la repisa en la franja", arcade({ repisa: 850 }), y, { piezas: ["costado"], cara: "fuera" });
  const fs = y.empalmes ? cuerposDe(y.receta, "costado-cubrejunta").map((c) => Cu.caja(c)) : [];
  ok(fs.length === 2 && fs.every((k) => k.max[0] < 0.1 || k.min[0] > 529.9), "arcade con la repisa en la franja: las cubrejuntas quedan por fuera de los costados");
}
{
  // Con los encajes que pone Talla: las cajas del costado quedan cada una en su parte, con su espiga.
  for (const repisa of [1000, 850, 760]) {
    const boceto = arcade({ union: "caja-y-espiga", repisa }), e = En.poner(boceto);
    ok(e.espigas === 16 && !e.faltan.length, `arcade con encajes (repisa a ${repisa}): Talla puso sus 16 espigas`);
    if (e.espigas !== 16) continue;
    const x = Em.partir(e.receta);
    // A 850 la repisa tapa la franja por dentro en todos los lugares de la junta. A 760, la junta se corre y la esquiva.
    revisaPartida(`arcade con encajes (repisa a ${repisa})`, e.receta, x, { piezas: ["costado"], cara: repisa === 850 ? "fuera" : "dentro" });
    if (x.empalmes && repisa === 760) ok(x.receta.empalmes[0].en - Em.TAPA >= 775, `arcade con encajes (repisa a 760): la junta se corrió a ${x.receta.empalmes[0].en} para dejar la repisa fuera de la franja`);
    if (x.empalmes) {
      const cajas = x.receta.piezas.filter((p) => /^costado-parte/.test(p.id)).reduce((n, p) => n + p.operaciones.filter((o) => o.tipo === "cajera").length, 0);
      ok(cajas === 8, `arcade con encajes (repisa a ${repisa}): el costado conserva sus 8 cajeras, quedan ${cajas}`);
    }
  }
}
{
  // Un costado con forma: la esquina redonda arriba y el frente inclinado. Las curvas quedan enteras.
  const forma = [["M", 0, 0], ["L", 520, 0], ["L", 520, 1500], ["A", 200, 200, 0, 0, 1, 320, 1700], ["L", 0, 1700], ["L", 0, 1200], ["L", 60, 700], ["L", 0, 600], ["Z"]];
  const antes = arcade({ costado: forma }), x = Em.partir(antes);
  revisaPartida("arcade con forma", antes, x, { piezas: ["costado"], cara: "dentro" });
  if (x.empalmes) ok(x.receta.piezas.filter((p) => /^costado-parte/.test(p.id)).reduce((n, p) => n + p.contorno.filter((t) => t[0] === "A").length, 0) === 1, "arcade con forma: la curva sigue siendo una curva");
}
{
  // El taca taca grande: la cubrejunta va por fuera, y los agujeros de las barras que tapa los lleva copiados.
  const antes = taca(), x = Em.partir(antes);
  ok(!bloquea(A.revisar(antes)).length, `taca taca: la receta de prueba se arma entera: ${bloquea(A.revisar(antes)).join("; ")}`);
  // La cancha: un tablero de 1370 × 700 mm no cabe en la máquina y va como extra, acostado, sin ocupar el lugar de nada.
  const kc = Cu.caja(cuerposDe(antes, "cancha")[0]);
  ok([0, 1, 2].map((d) => Math.round((kc.max[d] - kc.min[d]) * 10) / 10).join() === "1370,700,6" && Math.abs(kc.min[2] - 10) < 0.01,
    `taca taca: la cancha queda acostada entre las paredes: ${[0, 1, 2].map((d) => kc.max[d] - kc.min[d]).join(" × ")}`);
  ok(!A.sePisan(antes).length, `taca taca: la cancha no ocupa el lugar de otra pieza: ${JSON.stringify(A.sePisan(antes).slice(0, 2))}`);
  revisaPartida("taca taca", antes, x, { piezas: ["pared"], cara: "fuera" });
  if (x.empalmes) {
    const pc = x.receta.piezas.find((p) => p.id === "pared-cubrejunta");
    ok((pc.huecos || []).length >= 1, `taca taca: la cubrejunta lleva el agujero de la barra que cruza por ahí, trae ${(pc.huecos || []).length}`);
    const ks = cuerposDe(x.receta, "pared-cubrejunta").map((c) => Cu.caja(c));
    ok(ks.every((k) => k.max[1] < 0.1 || k.min[1] > 729.9), "taca taca: las cubrejuntas quedan por fuera de la cancha");
    ok(x.receta.armado.some((a) => a.piezas.includes("pared-parte-1") && a.piezas.includes("barra")), "taca taca: el paso que nombraba la pared nombra ahora sus dos partes");
  }
}

// ── 4. Todas o ninguna ──
{
  // Un segundo costado largo cuyos dos lados largos son curvas: no hay un lado recto donde cortar.
  const curva = [["M", 0, 0], ["L", 300, 0], ["Q", 360, 850, 300, 1700], ["L", 0, 1700], ["Q", -60, 850, 0, 0], ["Z"]];
  const antes = arcade({ mas: [{ id: "panel", cantidad: 1, contorno: curva, operaciones: corta(15) }],
    masEnsamble: [{ pieza: "panel", copia: 0, pos: [800, 0, 0], rot: [90, 0, 90], explota: [100, 0, 0] }] });
  ok(JSON.stringify(Em.largas(antes)) === JSON.stringify(["costado", "panel"]), "todas o ninguna: hay dos piezas largas");
  const x = Em.partir(antes);
  ok(x.receta === antes && x.empalmes === 0, "todas o ninguna: si una no se puede partir, la receta vuelve igual");
  ok(x.faltan.length === 1 && x.faltan[0].gravedad === "bloquea" && /^panel: mide .* no encontró dónde partirla en dos: entre y = 7\d\d y y = 9\d\d mm/.test(A.texto(x.faltan[0])),
    `todas o ninguna: dice cuál y dónde le falta lugar: ${x.faltan.map(A.texto).join("; ")}`);
  // La revisión dice lo mismo que partir: solo la que no tiene lugar. De la otra no dice que falta partirla: la app no la
  // parte mientras quede una sin lugar, y esa frase mandaría a dibujar de nuevo unos encajes que están bien.
  const dichos = Em.revisar(antes).map(A.texto);
  ok(dichos.length === 1 && /^panel: .*no encontró/.test(dichos[0]), `todas o ninguna: la revisión dice solo lo que impide partir: ${dichos.join("; ")}`);
  ok(JSON.stringify(Em.revisar(antes, x)) === JSON.stringify(Em.revisar(antes)), "todas o ninguna: con la prueba ya hecha, la revisión dice lo mismo");
  // Sin la pieza que no tiene lugar, a la otra solo le falta que la app la parta, y lo dice con su clave.
  const sola = arcade(), falta = Em.revisar(sola);
  ok(falta.length === 1 && falta[0].clave === "sin-partir" && /^costado: .*falta partirla en dos/.test(A.texto(falta[0])), "una pieza larga que se puede partir: la revisión dice que falta partirla");
  ok(Em.revisar(Em.partir(sola).receta).length === 0, "y ya partida, la revisión no dice nada");
}
// ── 4b. Un empalme que la IA dejó de nombrar ──
{
  const partida = Em.partir(arcade()).receta, { empalmes, ...sin } = partida;
  ok(empalmes.length === 1 && !("empalmes" in sin), "conservar: parto de una receta a la que se le cayó el campo «empalmes»");
  const vuelta = Em.conservar(partida, sin);
  ok(JSON.stringify(vuelta.empalmes) === JSON.stringify(empalmes) && Em.revisar(vuelta).length === 0, "conservar: con sus tres piezas ahí, el empalme vuelve y calza");
  ok(Em.conservar(partida, partida) === partida, "conservar: si la receta ya lo nombra, vuelve la misma");
  ok(Em.conservar(null, sin) === sin && Em.conservar(arcade(), sin) === sin, "conservar: sin un diseño de antes con empalmes, no cambia nada");
  const sinTapa = { ...sin, piezas: sin.piezas.filter((p) => p.id !== empalmes[0].cubrejunta), ensamble: sin.ensamble.filter((e) => e.pieza !== empalmes[0].cubrejunta) };
  ok(Em.conservar(partida, sinTapa) === sinTapa, "conservar: si falta una de las tres piezas, el empalme no vuelve");
  ok(Em.conservar(partida, { ...sin, categoria: "mueble" }).empalmes === undefined, "conservar: en otro tipo de objeto no vuelve");
  // La pieza entera de nuevo en la receta: no es un empalme que conservar, es una pieza que partir.
  const entera = arcade();
  ok(Em.conservar(partida, entera) === entera, "conservar: si la IA volvió a dibujar la pieza entera, no se conserva nada");
  // Las partes movidas: el empalme vuelve, y la revisión dice que no calza.
  const movida = { ...sin, ensamble: sin.ensamble.map((e) => (e.pieza === empalmes[0].partes[1] ? { ...e, pos: [e.pos[0], e.pos[1], e.pos[2] + 7] } : e)) };
  ok(Em.revisar(Em.conservar(partida, movida)).some((q) => /no calzan en su junta/.test(A.texto(q))), "conservar: si las partes se movieron, la revisión lo dice");
}
{
  // Un hueco, un adorno o un componente en la franja: la junta se corre, o no hay lugar.
  const conHueco = arcade({ huecos: [rect(60, 30, 230, 835)] }), x = Em.partir(conHueco);
  ok(x.empalmes === 1 && Math.abs(x.receta.empalmes[0].en - 850) >= 15 + Em.LEJOS, `un hueco en la mitad: la junta se corre a ${x.empalmes ? x.receta.empalmes[0].en : "ninguna parte"}`);
  if (x.empalmes) revisaPartida("arcade con una abertura en la franja", conHueco, x, { piezas: ["costado"], cara: "dentro" });
  const franja = arcade({ huecos: [rect(60, 200, 230, 750)] });
  ok(Em.partir(franja).faltan.length === 1, "un hueco que tapa todos los lugares de la junta: no se parte");
  const boton = arcade();
  boton.piezas[0].componentes = [{ componente: "boton-30", x: 260, y: 850 }];
  ok(Em.partir(boton).faltan.length === 1, "un componente comprado en la franja: no se parte");
  const flor = arcade();
  flor.piezas[0].adornos = [{ motivo: "circulo", modo: "calado", x: 260, y: 300, tamano: 80 }];
  const z = Em.partir(flor);
  ok(z.empalmes === 1 && z.receta.piezas.find((p) => p.id === "costado-parte-1").adornos.length === 1 && !z.receta.piezas.find((p) => p.id === "costado-parte-2").adornos, "un adorno lejos de la franja: queda en su parte");
  const fino = arcade({ grueso: 9 }), w = Em.partir(fino);
  ok(w.receta === fino && w.faltan.length === 1 && /con 9 mm de grueso la app no la parte/.test(A.texto(w.faltan[0])), "en material delgado no se parte, y dice entre qué gruesos sí");
  const grabada = arcade();
  grabada.piezas[0].operaciones.push({ tipo: "grabado", fresa: "v-60", profundidad: 1, pasada: 1, ruta: [[100, 100], [200, 100]] });
  ok(Em.partir(grabada).faltan.length === 1, "una pieza con una operación que la app no sabe repartir: no se parte");
  const muchas = arcade({ mas: Array.from({ length: Em.MAX }, (_, i) => ({ id: `larga-${i}`, cantidad: 1, contorno: rect(300, 1200), operaciones: corta(15) })),
    masEnsamble: Array.from({ length: Em.MAX }, (_, i) => ({ pieza: `larga-${i}`, copia: 0, pos: [1000 + i * 100, 0, 0], rot: [90, 0, 90], explota: [0, 0, 0] })) });
  const v = Em.partir(muchas);
  ok(v.receta === muchas && v.faltan.length === 1 && /piezas largas/.test(A.texto(v.faltan[0])), `más de ${Em.MAX} piezas largas: no se parte ninguna`);
}
{
  // En otro tipo de objeto no se parte nada, y un empalme que alguien trajo se dice.
  const mueble = arcade({ categoria: "mueble" }), x = Em.partir(mueble);
  ok(x.receta === mueble && x.empalmes === 0 && !x.faltan.length && !Em.revisar(mueble).length, "en un mueble no se parte: la pieza grande la frena la regla de siempre");
  const partida = Em.partir(arcade()).receta, traida = { ...partida, categoria: "mueble" };
  ok(Em.revisar(traida).length === 1 && /va empalmada/.test(A.texto(Em.revisar(traida)[0])), "un empalme en un tipo que no los lleva bloquea");
}

// ── 5. La revisión ve un empalme roto, y los pasos caben en el formato ──
{
  const buena = Em.partir(arcade()).receta;
  const rota = (f) => { const r = copia(buena); f(r); return Em.revisar(r).map(A.texto); };
  const de = (r, id) => r.ensamble.filter((e) => e.pieza === id);
  ok(/no calzan en su junta/.test(rota((r) => { de(r, "costado-parte-2")[0].pos[2] += 5; })[0] || ""), "una parte corrida 5 mm: no calzan");
  ok(/no calzan en su junta/.test(rota((r) => { de(r, "costado-parte-2")[1].rot = [90, 0, 0]; })[0] || ""), "una parte girada: no calzan");
  ok(/no calzan en su junta/.test(rota((r) => { r.piezas.find((p) => p.id === "costado-parte-1").contorno = rect(520, 840); })[0] || ""), "una parte más corta: no calzan");
  ok(/no está apoyada/.test(rota((r) => { de(r, "costado-cubrejunta")[0].pos[0] += 40; })[0] || ""), "la cubrejunta separada de la cara: no está apoyada");
  ok(/no tapa 100 mm/.test(rota((r) => { de(r, "costado-cubrejunta")[0].pos[2] += 60; })[0] || ""), "la cubrejunta corrida a lo largo: no tapa los dos lados");
  ok(/no tapa 100 mm/.test(rota((r) => { r.piezas.find((p) => p.id === "costado-cubrejunta").contorno = rect(150, 200); })[0] || ""), "una cubrejunta angosta: tapa menos de lo que debe");
  ok(/le falta una copia/.test(rota((r) => { r.ensamble = r.ensamble.filter((e) => !(e.pieza === "costado-cubrejunta" && e.copia === 1)); })[0] || ""), "una copia sin su cubrejunta");
  ok(/nombra una pieza que no existe/.test(rota((r) => { r.empalmes[0].cubrejunta = "otra"; })[0] || ""), "un empalme que nombra una pieza que no está");
  ok(Em.revisar(null).length === 0 && Em.revisar({ piezas: [null], empalmes: [null] }).length >= 0, "la revisión no lanza con basura");
}
{
  const r = Em.partir(arcade()).receta, a = r.armado, e = Em.de(r)[0];
  ok(a.length === 3 && a.every((x, i) => x.paso === i + 1), "los pasos del empalme van primero, y quedan numerados 1, 2, 3");
  ok(a[0].piezas.join() === "costado-parte-1,costado-parte-2" && a[1].piezas.join() === "costado-cubrejunta", "un paso junta las dos partes y el otro pone la cubrejunta");
  ok(a[2].piezas.includes("costado-parte-1") && a[2].piezas.includes("costado-parte-2") && !a[2].piezas.includes("costado"), "el paso que nombraba la pieza entera nombra sus dos partes");
  ok(/adentro/.test(a[1].texto.es) && /inside/.test(a[1].texto.en) && a[1].texto.es.includes(`${e.tornillos.n} tornillos de ${e.tornillos.largo} mm`), "el paso dice por qué cara va y con cuántos tornillos");
  ok(/Son 2 iguales/.test(a[1].texto.es), "con dos copias, el paso lo dice");
  // Con los ids más largos que deja el formato, cada texto cabe en los 300 caracteres de un paso.
  const largo = arcade();
  const id = "costado-del-lado-izquierdo-con-un-nombre-bien-largo-de-60-le";
  largo.piezas[0].id = id; largo.ensamble.forEach((x) => { if (x.pieza === "costado") x.pieza = id; }); largo.armado[0].piezas[0] = id;
  const l = Em.partir(largo);
  ok(l.empalmes === 1 && l.receta.piezas.every((p) => p.id.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)), "los ids de las partes caben en el formato");
  ok(l.empalmes === 1 && l.receta.armado.every((x) => x.texto.es.length <= 300 && x.texto.en.length <= 300), `los pasos caben en 300 caracteres: ${l.empalmes ? l.receta.armado.map((x) => x.texto.es.length + "/" + x.texto.en.length).join(" ") : ""}`);
  ok(Em.pasos(r) === r, "poner los pasos dos veces no los repite");
  // Sin armado todavía (las etapas de antes de la última), no se inventa uno.
  const sin = Em.partir(arcade({ armado: false })).receta;
  ok(!("armado" in sin), "una receta que todavía no trae armado no recibe pasos");
  const con = Em.pasos({ ...sin, armado: [{ paso: 1, texto: { es: "Arma lo demás." }, piezas: ["costado-parte-1", "costado-parte-2", "base", "techo", "repisa"] }] });
  ok(con.armado.length === 3 && !bloquea(A.revisar(con)).length, `cuando llega el armado, Talla le pone sus pasos y la cubrejunta queda nombrada: ${bloquea(A.revisar(con)).join("; ")}`);
  // Los tornillos: no atraviesan las dos tablas, y son más con una cubrejunta más ancha.
  for (const g of [12, 15, 18, 25, 30]) { const t = Em.tornillos(g, 300); ok(t.largo <= 2 * g - 3 && t.largo >= g, `en ${g} mm el tornillo de ${t.largo} agarra la segunda tabla sin atravesarla`); }
  ok(Em.tornillos(15, 500).n > Em.tornillos(15, 100).n && Em.tornillos(15, 60).n >= 8, "una cubrejunta más ancha lleva más tornillos, y nunca menos de 8");
  const h = Em.herrajes(r);
  ok(h.length === 1 && h[0].n === e.tornillos.n * 2 && h[0].largo === e.tornillos.largo, "la lista de compra cuenta los tornillos de todas las copias");
}

console.log(`${total - fallas}/${total} pruebas de los empalmes pasaron`);
if (fallas) process.exit(1);
