// Pruebas de las muestras de la mesa de diseño (ui/motor/muestras.js): lo que se ve ANTES de elegir un tipo de objeto, un
// material, una unión o un estilo. Uso: node pruebas/muestras.mjs
//
// Una muestra es una promesa de cómo queda algo. Si la muestra de «encaje a presión» no encaja, o si el estilo de una repisa
// se dibuja sobre un banco, la persona elige mirando otra cosa. No se compara ninguna imagen: se revisan propiedades.
//   1. La muestra de cada unión es una receta de verdad y SE ARMA, en cada material y en cada grueso que se ofrece.
//   2. Cada tipo de objeto y cada material tienen su muestra, y se puede dibujar.
//   3. Cada estilo se muestra sobre el tipo de objeto elegido: las 45 × 14 muestras existen, se dibujan, son del material
//      pedido, y el dibujo cambia con el tipo y con el estilo. Los seis estilos que llegaron después (bauhaus, minimalista,
//      orgánico, paramétrico, infantil y retro) se dibujan distinto de todos los demás en cada tipo, y cada uno se
//      reconoce por lo que dice: círculos y rectas, nada de más, ni una esquina marcada, costillas en cruz, sin puntas,
//      ángulos sin curvas.
//   4. Los tipos van ordenados en familias, cada uno con su ficha, y de la ficha y del estilo sale un material y un grueso
//      que existen de verdad: nunca se sugiere una plancha que no se vende.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
for (const f of ["geometria", "cuerpos", "armable", "resiste", "muestras", "dibujo"]) require(path.join(RAIZ, "ui/motor", f + ".js"));
const R = globalThis.TallaResiste;
const M = globalThis.TallaMuestras, C = globalThis.TallaCuerpos, G = globalThis.TallaGeo, A = globalThis.TallaArmable, D = globalThis.TallaDibujo;

let fallas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fallas++; console.log("  ✗ " + m); } };
const dibujo = (r, abre) => D.svg(C.de(r), { abre: abre || 0, fijo: true });

/** Lo que tiene que cumplir cualquier muestra para poder mostrarse: cuerpos con malla, medidas finitas y un dibujo sin NaN. */
function seDibuja(r, donde) {
  const cs = C.de(r);
  ok(cs.length >= 1, `${donde}: tiene al menos un cuerpo`);
  let bien = cs.length >= 1;
  for (const c of cs) {
    const malla = G.extruir({ contorno: c.contorno, huecos: c.huecos, grueso: c.grueso });
    const caja = C.caja(c);
    if (!malla.length || Array.prototype.some.call(malla, (x) => !Number.isFinite(x)) || ![...caja.min, ...caja.max].every(Number.isFinite)) {
      bien = false;
      console.log(`  ✗ ${donde}: «${c.id}» no se puede estirar o da medidas que no son números`);
    }
    if (caja.min[2] < -1e-6) { bien = false; console.log(`  ✗ ${donde}: «${c.id}» queda bajo el piso`); }
  }
  total++;
  if (!bien) fallas++;
  for (const abre of [0, 1]) {
    const svg = dibujo(r, abre);
    ok(typeof svg === "string" && svg.startsWith("<svg") && !/NaN|undefined|Infinity/.test(svg), `${donde}: se dibuja en líneas, ${abre ? "abierta" : "armada"}`);
  }
  return cs;
}

// ── 1. Las uniones: la muestra se arma de verdad ─────────────────────────────────────────────────────────────────────────
const UNIONES = Object.keys(M.UNIONES);
ok(UNIONES.length === 9, `hay una muestra por cada unión del formato, hay ${UNIONES.length}`);
for (const u of UNIONES) {
  const d = M.UNIONES[u];
  ok([1, 2, 3].includes(d.firme) && d.es && d.queda && d.pide, `${u}: dice qué es, cómo queda, qué pide y cuán firme es (1 a 3)`);
  for (const material of Object.keys(M.GRUESOS)) {
    for (const grueso of M.GRUESOS[material]) {
      const r = M.union(u, { material, grueso });
      const donde = `${u} en ${material} de ${grueso}`;
      // Una plancha de 3 mm no se ve en la muestra: se dibuja de 6 por lo menos. El material y la unión no se tocan.
      ok(r.union === u && r.material.tipo === material && r.material.grueso === Math.max(grueso, 6),
        `${donde}: la muestra es de esa unión, ese material y ese grueso (o de 6 mm, lo mínimo que se alcanza a ver)`);
      const problemas = A.revisar({ ...r, nombre: { es: "muestra" }, armado: [] }).map(A.texto);
      ok(problemas.length === 0, `${donde}: la muestra no se arma: ${problemas.slice(0, 2).join(" · ")}`);
      ok(r.piezas.length >= 2, `${donde}: una unión se muestra con dos piezas por lo menos`);
    }
  }
  seDibuja(M.union(u, { material: "terciado", grueso: 15 }), `la unión ${u}`);
}
// Lo que lleva herraje lo muestra: un tornillo que no se ve no explica nada.
for (const u of ["tarugo", "tornillo", "clavo"]) {
  ok((M.union(u, { material: "pino", grueso: 18 }).cuerpos || []).length >= 2, `${u}: la muestra trae sus herrajes a la vista`);
}
ok(M.union("no-existe") === null, "una unión que no existe no tiene muestra, y no rompe");
// Abierta, la muestra ocupa más lugar que armada: si no, «abrir en el aire» no muestra nada.
for (const u of UNIONES) ok(dibujo(M.union(u, { material: "pino", grueso: 18 }), 1) !== dibujo(M.union(u, { material: "pino", grueso: 18 }), 0), `${u}: abierta se ve distinta que armada`);

// ── 2. Los tipos de objeto y los materiales ──────────────────────────────────────────────────────────────────────────────
ok(M.TIPOS.length === 45 && new Set(M.TIPOS).size === 45, `cada tipo de objeto tiene su muestra, hay ${M.TIPOS.length}`);
const ideas = new Set();
for (const t of M.TIPOS) {
  seDibuja(M.tipo(t), `el tipo ${t}`);
  ideas.add(dibujo(M.tipo(t)));
}
ok(ideas.size === M.TIPOS.length, `cada tipo de objeto se dibuja distinto de los demás, hay ${ideas.size} dibujos para ${M.TIPOS.length} tipos`);
ok(M.tipo("no-existe") === null, "un tipo que no existe no tiene muestra, y no rompe");
for (const [id, m] of Object.entries(M.MATERIALES)) {
  ok(m.es && m.sirve && m.ojo, `${id}: dice qué es, para qué sirve y qué ojo hay que tener`);
  ok(Array.isArray(M.GRUESOS[id]) && M.GRUESOS[id].length >= 1 && M.GRUESOS[id].every((g, i, gs) => g > 0 && (i === 0 || g > gs[i - 1])),
    `${id}: tiene sus gruesos, de menor a mayor`);
  for (const g of M.GRUESOS[id] || []) {
    const r = M.material(id, g);
    ok(r.material.tipo === id && r.material.grueso === Math.max(g, 3), `${id} de ${g}: la muestra es de ese material y ese grueso (o de 3 mm, lo mínimo que se ve)`);
    seDibuja(r, `el material ${id} de ${g}`);
  }
}
ok(JSON.stringify(Object.keys(M.GRUESOS)) === JSON.stringify(Object.keys(M.MATERIALES)), "los gruesos y las explicaciones nombran los mismos materiales");

// ── 3. Los estilos, sobre el tipo de objeto elegido ──────────────────────────────────────────────────────────────────────
const ESTILOS = Object.keys(M.ESTILOS);
ok(ESTILOS.length === 14, `hay 14 estilos, hay ${ESTILOS.length}`);
//: Los que llegaron después de los ocho primeros. A estos se les pide más: distinguirse de TODOS en cada tipo de objeto.
const NUEVOS = ["bauhaus", "minimalista", "organico", "parametrico", "infantil", "retro"];
ok(NUEVOS.every((e) => ESTILOS.includes(e)), "los seis estilos nuevos están en la lista");
const FAMILIAS = ["mueble", "caja", "pared", "luz", "plano"];
for (const t of M.TIPOS) ok(FAMILIAS.includes(M.familia(t)), `${t}: es de una familia conocida, dio «${M.familia(t)}»`);
ok(M.familia("silla") === "mueble" && M.familia("repisa") === "pared" && M.familia("caja") === "caja"
  && M.familia("lampara-techo") === "luz" && M.familia("reloj") === "plano", "las familias son las que la explicación del estilo espera");
ok(M.familia("no-existe") === "", "un tipo que no existe no es de ninguna familia");

const porEstilo = Object.fromEntries(ESTILOS.map((e) => [e, new Set()]));
for (const t of M.TIPOS) {
  const delTipo = new Set(), deEstilo = {};
  for (const e of ESTILOS) {
    const r = M.estilo(e, t, { material: "pino" });
    const donde = `${t} con estilo ${e}`;
    ok(r && r.material && r.material.tipo === "pino", `${donde}: la muestra es del material elegido`);
    if (!r) continue;
    seDibuja(r, donde);
    // La muestra cabe en la mano: es una idea del objeto, no el objeto a su tamaño.
    const tam = Math.max(...C.de(r).map((c) => { const k = C.caja(c); return Math.max(...k.max.map((v, i) => v - k.min[i])); }));
    ok(tam >= 60 && tam <= 500, `${donde}: la muestra mide entre 60 y 500 mm, mide ${Math.round(tam)}`);
    const svg = dibujo(r);
    delTipo.add(svg);
    porEstilo[e].add(svg);
    deEstilo[e] = svg;
  }
  // Lo que pidió quien la usa: eligió una repisa y los estilos se dibujaban sobre un banco. Y los estilos se tienen que poder
  // distinguir entre sí: catorce tarjetas iguales no dejan elegir. De los ocho primeros, algunos de curvas se dibujan igual en
  // lo que es redondo (un reloj, una lámpara): por eso son 12 de 14 y no los 14.
  ok(delTipo.size >= 12, `${t}: de sus 14 estilos, por lo menos 12 se dibujan distinto; hay ${delTipo.size}`);
  for (const e of NUEVOS) {
    const iguales = ESTILOS.filter((x) => x !== e && deEstilo[x] === deEstilo[e]);
    ok(iguales.length === 0, `${t} con estilo ${e}: se dibuja distinto de todos los demás; es igual a ${iguales.join(", ")}`);
  }
}
// ── El repuesto: plano y en capas. Es lo que sale de una tabla, y la muestra no promete otra cosa ───────────────────
{
  ok(JSON.stringify(M.SECCIONES.repuestos) === JSON.stringify(["repuesto"]), "la familia Repuestos trae su tipo");
  ok(M.familia("repuesto") === "plano", "repuesto: no se para sobre las patas del estilo");
  const idea = M.tipo("repuesto");
  ok(idea && idea.cuerpos.length === 2, "repuesto: la idea del tipo son dos capas");
  ok(idea.cuerpos.every((c) => c.rot.every((v) => v === 0)), "repuesto: en la idea, ninguna capa va de pie");
  for (const e of ESTILOS) {
    const r = M.estilo(e, "repuesto"), donde = `repuesto con estilo ${e}`;
    const placa = r.piezas.find((p) => p.id === "placa"), anillo = r.piezas.find((p) => p.id === "anillo");
    ok(placa && anillo && r.piezas.length === 2, `${donde}: una placa y un anillo`);
    if (!placa || !anillo) continue;
    // Plano y en capas: nada de pie ni girado, y el anillo se apoya justo sobre la placa.
    ok(r.ensamble.every((x) => x.rot.every((v) => v === 0)), `${donde}: ninguna pieza va de pie`);
    const z = (id) => r.ensamble.find((x) => x.pieza === id).pos[2];
    ok(z("placa") === 0 && z("anillo") === (placa.grueso || r.material.grueso), `${donde}: el anillo va sobre la placa, sin aire`);
    for (const p of r.piezas) {
      const forma = G.leerContorno(p.contorno);
      for (const [n, h] of p.huecos.entries()) {
        const pts = G.leerContorno(h);
        ok(pts.every((q) => G.dentro(q, forma)), `${donde}: el hueco ${n + 1} de «${p.id}» queda dentro de la pieza`);
      }
    }
    // Los cuatro agujeros de fijación y el paso del centro siguen ahí con cualquier estilo.
    const redondos = placa.huecos.filter((h) => h.some((t) => t[0] === "A"));
    ok(redondos.length === 5, `${donde}: la placa trae sus cuatro agujeros y el paso del centro; trae ${redondos.length}`);
    // El paso del anillo calza con el de la placa: mismo centro y mismo diámetro.
    const k1 = G.caja(G.leerContorno(anillo.huecos[0])), k2 = G.caja(G.leerContorno(redondos[redondos.length - 1]));
    ok(Math.abs(k1.x - k2.x) < 0.01 && Math.abs(k1.y - k2.y) < 0.01 && Math.abs(k1.ancho - k2.ancho) < 0.01, `${donde}: el anillo calza con el paso de la placa`);
  }
}
// ── Los juegos: cada muestra trae lo que hace reconocer el objeto, y lo paramétrico se nota en todos ───────────────
{
  const JUEGOS = ["bartop", "arcade", "control-arcade", "base-de-baile", "taca-taca", "taca-taca-grande", "tablero-de-juego"];
  ok(JSON.stringify(M.SECCIONES.juegos) === JSON.stringify(JUEGOS), "la familia Juegos trae sus siete tipos");
  const pieza = (r, id) => r.piezas.find((p) => p.id === id);
  const copias = (r, id) => r.ensamble.filter((e) => e.pieza === id).length;
  const redondo = (h) => h.some((t) => t[0] === "A");
  for (const t of JUEGOS) {
    ok(M.familia(t) === "plano", `${t}: no se para sobre las patas del estilo`);
    const idea = M.tipo(t);
    ok(idea && idea.cuerpos.length >= 2, `${t}: la idea del tipo tiene sus partes`);
    // Lo paramétrico se nota en la forma, no solo en el peso: abre más huecos o suma costillas.
    const cuenta = (r) => r.piezas.reduce((n, p) => n + (p.huecos || []).length * r.ensamble.filter((e) => e.pieza === p.id).length, 0)
      + r.ensamble.length;
    // En el tablero no cambia cuántas casillas hay: cambian de tamaño.
    const anchos = (r) => new Set(pieza(r, "casillas").huecos.map((h) => Math.round(G.caja(G.leerContorno(h)).ancho * 10))).size;
    if (t === "tablero-de-juego") ok(anchos(M.estilo("parametrico", t)) > 1 && anchos(M.estilo("industrial", t)) === 1, `${t} paramétrico: las casillas cambian de tamaño`);
    else ok(cuenta(M.estilo("parametrico", t)) !== cuenta(M.estilo("industrial", t)), `${t} paramétrico: cambia los huecos o las piezas, no solo el peso`);
    for (const e of ESTILOS) {
      const r = M.estilo(e, t), donde = `${t} con estilo ${e}`;
      // Ningún hueco se sale de su pieza ni pisa a otro: un hueco mal puesto se dibuja como una mancha.
      for (const p of r.piezas) {
        const b = G.leerContorno(p.contorno), hs = (p.huecos || []).map((h) => G.leerContorno(h));
        ok(hs.every((h) => h.every((q) => G.dentro(q, b))), `${donde}: los huecos de «${p.id}» quedan dentro de la pieza`);
        let pisan = 0;
        for (let i = 0; i < hs.length; i++) for (let j = 0; j < i; j++) if (G.separacion(hs[i], hs[j]) < 1.5) pisan++;
        ok(pisan === 0, `${donde}: ningún hueco de «${p.id}» pisa a otro, hay ${pisan}`);
      }
      // Nada queda bajo el suelo ni flotando lejos: la muestra entera cabe en una caja razonable.
      const cajas = C.de(r).map((c) => C.caja(c));
      ok(Math.min(...cajas.map((k) => k.min[2])) > -0.5, `${donde}: nada queda bajo el suelo`);
      if (t === "bartop") {
        ok(copias(r, "costado") === 2, `${donde}: tiene sus dos costados`);
        ok(pieza(r, "marco").huecos.length === 1, `${donde}: el marco deja la ventana de la pantalla`);
        ok(pieza(r, "panel").huecos.length === 4 && copias(r, "boton") === 3 && copias(r, "palanca") === 1, `${donde}: el panel trae su palanca y sus tres botones`);
        // Lo de adentro no asoma por fuera de los costados, tampoco por la esquina que les puso el estilo.
        const lado = C.de(r).find((c) => (c.pieza || c.id) === "costado" || /^costado/.test(c.id));
        const K = C.caja(lado);
        for (const k of cajas) ok(k.min[1] > K.min[1] - 28 && k.max[1] < K.max[1] + 0.5 && k.max[2] < K.max[2] + 0.5, `${donde}: nada asoma por atrás ni por arriba de los costados`);
      } else if (t === "arcade") {
        // Cada costado va en dos partes que se tocan en la junta, con su cubrejunta por dentro: se ve que no cabe entero.
        ok(copias(r, "costado-abajo") === 2 && copias(r, "costado-arriba") === 2 && copias(r, "cubrejunta") === 2, `${donde}: cada costado va en dos partes, con su cubrejunta`);
        ok(pieza(r, "marco").huecos.length === 1, `${donde}: el marco deja la ventana de la pantalla`);
        ok(pieza(r, "panel").huecos.length === 4 && copias(r, "boton") === 3 && copias(r, "palanca") === 1, `${donde}: el panel trae su palanca y sus tres botones`);
        const de = (id) => C.de(r).filter((c) => (c.pieza || c.id) === id || c.id.startsWith(id + "#")).map((c) => C.caja(c));
        const abajo = de("costado-abajo"), arriba = de("costado-arriba"), tapas = de("cubrejunta");
        ok(abajo.length === 2 && arriba.length === 2 && tapas.length === 2, `${donde}: encontré las partes de los dos costados`);
        const junta = abajo[0].max[2];
        ok(arriba.every((k) => Math.abs(k.min[2] - junta) < 0.01) && abajo.every((k, i) => Math.abs(k.min[0] - arriba[i].min[0]) < 0.01 && Math.abs(k.max[0] - arriba[i].max[0]) < 0.01),
          `${donde}: la parte de arriba sigue donde termina la de abajo, en el mismo plano`);
        ok(tapas.every((k) => k.min[2] < junta - 5 && k.max[2] > junta + 5 && Math.abs((k.min[2] + k.max[2]) / 2 - junta) < 0.01), `${donde}: la cubrejunta cruza la junta, centrada`);
        const x0 = Math.min(...abajo.map((k) => k.max[0])), x1 = Math.max(...abajo.map((k) => k.min[0]));
        ok(tapas.every((k) => k.min[0] > x0 - 0.01 && k.max[0] < x1 + 0.01) && tapas.some((k) => Math.abs(k.min[0] - x0) < 0.01) && tapas.some((k) => Math.abs(k.max[0] - x1) < 0.01),
          `${donde}: las cubrejuntas van por dentro, pegadas a la cara de su costado`);
        // Nada de adentro ocupa el lugar de una cubrejunta ni asoma por fuera de los costados.
        const K = { min: abajo[0].min.map((v, d) => Math.min(v, ...arriba.map((k) => k.min[d]), ...abajo.map((k) => k.min[d]))),
          max: abajo[0].max.map((v, d) => Math.max(v, ...arriba.map((k) => k.max[d]), ...abajo.map((k) => k.max[d]))) };
        for (const k of cajas) ok(k.min[1] > K.min[1] - 30 && k.max[1] < K.max[1] + 0.5 && k.max[2] < K.max[2] + 0.5, `${donde}: nada asoma por atrás ni por arriba de los costados`);
        const adentro = C.de(r).filter((c) => !/^(costado|cubrejunta)/.test(c.pieza || c.id)).map((c) => C.caja(c));
        const pisa = (p, q) => [0, 1, 2].every((d) => p.min[d] < q.max[d] - 0.5 && q.min[d] < p.max[d] - 0.5);
        ok(!tapas.some((k) => adentro.some((q) => pisa(k, q))), `${donde}: ninguna pieza de adentro ocupa el lugar de una cubrejunta`);
      } else if (t === "taca-taca-grande") {
        ok(copias(r, "pared-izquierda") === 2 && copias(r, "pared-derecha") === 2 && copias(r, "cubrejunta") === 2 && copias(r, "arco") === 2,
          `${donde}: cada pared larga va en dos partes con su cubrejunta, y hay dos arcos`);
        ok(copias(r, "cancha") === 1, `${donde}: la cancha es un solo tablero, sin juntas`);
        ok(copias(r, "barra") === 6 && copias(r, "mango") === 6 && copias(r, "jugador") === 12 && copias(r, "pata") === 4, `${donde}: seis barras con su mango y sus jugadores, sobre cuatro patas`);
        const hoyosDe = (id) => { const e = r.ensamble.find((x) => x.pieza === id); return pieza(r, id).huecos.map((h) => { const k = G.caja(G.leerContorno(h)); return [e.pos[0] + k.x + k.ancho / 2, e.pos[2] + k.y + k.alto / 2]; }); };
        const hoyos = [...hoyosDe("pared-izquierda"), ...hoyosDe("pared-derecha")].sort((p, q) => p[0] - q[0]);
        const barras = r.ensamble.filter((x) => x.pieza === "barra").sort((p, q) => p.pos[0] - q.pos[0]);
        ok(hoyos.length === 6 && barras.every((bar, i) => Math.abs(bar.pos[0] - hoyos[i][0]) < 0.01 && Math.abs(bar.pos[2] - hoyos[i][1]) < 0.01), `${donde}: cada barra pasa por el centro de su agujero`);
        // La cubrejunta va por fuera, cruza la junta y lleva copiado el agujero de cada barra que pasa por ella.
        const tapa = hoyosDe("cubrejunta"), kt = C.de(r).filter((c) => (c.pieza || c.id) === "cubrejunta" || c.id.startsWith("cubrejunta#")).map((c) => C.caja(c));
        const paredes = C.de(r).filter((c) => /^pared/.test(c.pieza || c.id)).map((c) => C.caja(c));
        const y0 = Math.min(...paredes.map((k) => k.min[1])), y1 = Math.max(...paredes.map((k) => k.max[1])), junta = Math.max(...paredes.map((k) => k.min[0]));
        ok(kt.length === 2 && kt.every((k) => k.max[1] < y0 + 0.01 || k.min[1] > y1 - 0.01), `${donde}: las cubrejuntas van por fuera de la cancha`);
        ok(kt.every((k) => k.min[0] < junta - 5 && k.max[0] > junta + 5), `${donde}: la cubrejunta cruza la junta de su pared`);
        ok(tapa.length >= 1 && tapa.every((q) => barras.some((bar) => Math.abs(bar.pos[0] - q[0]) < 0.01 && Math.abs(bar.pos[2] - q[1]) < 0.01)), `${donde}: la cubrejunta lleva el agujero de cada barra que la cruza (${tapa.length})`);
        ok(barras.filter((bar) => kt[0].min[0] + 3 < bar.pos[0] && bar.pos[0] < kt[0].max[0] - 3).length === tapa.length, `${donde}: ninguna barra choca con la cubrejunta`);
        const piso = Math.max(...C.de(r).filter((c) => (c.pieza || "") === "cancha" || /^cancha/.test(c.id)).map((c) => C.caja(c).max[2]));
        const bajo = Math.min(...C.de(r).filter((c) => (c.pieza || "") === "jugador" || /^jugador/.test(c.id)).map((c) => C.caja(c).min[2]));
        ok(bajo > piso + 0.5, `${donde}: los jugadores no tocan la cancha (quedan a ${Math.round((bajo - piso) * 10) / 10} mm)`);
      } else if (t === "control-arcade") {
        ok(pieza(r, "panel").huecos.length === 7 && copias(r, "boton") === 6 && copias(r, "palanca") === 1, `${donde}: el panel trae su palanca y sus seis botones`);
        ok(copias(r, "frente") === 2 && copias(r, "lado") === 2, `${donde}: la caja tiene sus cuatro paredes`);
      } else if (t === "base-de-baile") {
        const hs = pieza(r, "cubierta").huecos, flechas = hs.filter((h) => h.length === 8 || redondo(h) || h.length > 20);
        ok(hs.length >= 16, `${donde}: la cubierta marca sus nueve paneles y sus cuatro flechas, trae ${hs.length} huecos`);
        ok(flechas.length >= 4, `${donde}: se ven las cuatro flechas`);
      } else if (t === "taca-taca") {
        ok(copias(r, "pared") === 2 && copias(r, "arco") === 2, `${donde}: la cancha tiene sus cuatro paredes`);
        ok(copias(r, "barra") === 4 && copias(r, "mango") === 4 && copias(r, "jugador") === 8, `${donde}: cuatro barras, cada una con su mango y sus dos jugadores`);
        ok(pieza(r, "pared").huecos.length === 4 && pieza(r, "arco").huecos.length === 1, `${donde}: cada barra tiene su agujero y cada arco su abertura`);
        // Cada barra pasa por el centro de su agujero, y los jugadores no se meten en la cancha.
        const pared = r.ensamble.find((x) => x.pieza === "pared"), barras = r.ensamble.filter((x) => x.pieza === "barra");
        const hoyos = pieza(r, "pared").huecos.map((h) => G.caja(G.leerContorno(h)));
        ok(barras.every((bar, i) => Math.abs(bar.pos[0] - (hoyos[i].x + hoyos[i].ancho / 2)) < 0.01
          && Math.abs(bar.pos[2] - (pared.pos[2] + hoyos[i].y + hoyos[i].alto / 2)) < 0.01), `${donde}: cada barra pasa por el centro de su agujero`);
        const piso = Math.max(...C.de(r).filter((c) => (c.pieza || "") === "cancha" || /^cancha/.test(c.id)).map((c) => C.caja(c).max[2]));
        const bajo = Math.min(...C.de(r).filter((c) => (c.pieza || "") === "jugador" || /^jugador/.test(c.id)).map((c) => C.caja(c).min[2]));
        ok(bajo > piso + 0.5, `${donde}: los jugadores no tocan la cancha (quedan a ${Math.round((bajo - piso) * 10) / 10} mm)`);
      } else {
        ok(pieza(r, "casillas").huecos.length === 18 && copias(r, "ficha") === 3, `${donde}: el tablero trae sus casillas y sus fichas`);
      }
    }
    for (const e of ["bauhaus", "infantil"]) {
      const r = M.estilo(e, t);
      if (t === "base-de-baile") ok(pieza(r, "cubierta").huecos.filter(redondo).length === 4, `${t} con estilo ${e}: las flechas son círculos`);
      if (t === "tablero-de-juego") ok(pieza(r, "casillas").huecos.every(redondo), `${t} con estilo ${e}: las casillas son redondas`);
    }
  }
}

// ── La tele y la música: cada muestra trae lo que la hace reconocible ─────────────────────────────────────────────────
// Un mueble bajo y largo es un banco si no se ve para qué es. En la idea del tipo va lo que se pone encima (la tele, el
// tocadiscos, los equipos, el parlante), con las medidas de sus hojas de datos. En la muestra de cada estilo, lo que el
// mueble tiene que tener: el hoyo de los cables, los cubos de los discos, la espalda abierta del rack, la base ancha.
{
  const MUSICA = ["mueble-tv", "mueble-vinilos", "rack-audio", "pedestal-parlante"];
  ok(JSON.stringify(M.SECCIONES["tele-y-musica"]) === JSON.stringify(MUSICA), "la familia Tele y música trae sus cuatro tipos");
  ok(MUSICA.slice(0, 3).every((t) => M.familia(t) === "mueble") && M.familia("pedestal-parlante") === "plano",
    "los tres muebles se paran sobre las patas del estilo, y el pedestal sobre su base");
  const pieza = (r, id) => r.piezas.find((p) => p.id === id);
  const copias = (r, id) => r.ensamble.filter((x) => x.pieza === id);
  const redondo = (h) => h.some((t) => t[0] === "A");
  const medida = (c) => { const k = C.caja(c); return k.max.map((v, i) => v - k.min[i]); };
  const todo = (r) => { const ks = C.de(r).map((c) => C.caja(c)); return [0, 1, 2].map((i) => Math.max(...ks.map((k) => k.max[i])) - Math.min(...ks.map((k) => k.min[i]))); };
  const arriba = (r) => C.de(r).reduce((a, c) => (C.caja(c).max[2] > C.caja(a).max[2] ? c : a));

  // La idea del tipo: lo que va encima es lo más alto, y mide lo de su hoja de datos.
  const tele = arriba(M.tipo("mueble-tv")), [tx, ty, tz] = medida(tele);
  ok(tx === 1441 && tz === 826 && ty < 60, `la idea del mueble de TV trae encima la tele de 65" (LG OLED65C4: 1441 × 826 mm), mide ${tx} × ${tz}`);
  const tocadiscos = C.de(M.tipo("mueble-vinilos")).filter((c) => { const [a, b] = medida(c); return a === 453 && b === 372; });
  ok(tocadiscos.length === 1, "la idea del mueble para tocadiscos trae el tocadiscos encima (Technics SL-1500C: 453 × 372 mm)");
  const discos = C.de(M.tipo("mueble-vinilos")).filter((c) => medida(c)[2] === 314);
  ok(discos.length === 2, "y los discos parados en sus cubos, de 314 mm de alto como la carátula de un LP");
  ok(C.de(M.tipo("rack-audio")).filter((c) => medida(c)[0] === 435).length === 2, "la idea del rack trae dos equipos de 435 mm de ancho");
  const parlante = arriba(M.tipo("pedestal-parlante")), [px, py, pz] = medida(parlante);
  ok(pz > px && pz > py, "la idea del pedestal trae el parlante encima: más alto que ancho");

  for (const e of ESTILOS) {
    const costillas = M.ESTILOS[e].patas === "las mismas costillas, sin piezas aparte";
    // El mueble de TV: bajo y largo, y con un hoyo atrás para los cables (lo paramétrico son costillas: no tiene trasera).
    {
      const r = M.estilo(e, "mueble-tv"), [x, , z] = todo(r), donde = `mueble-tv con estilo ${e}`;
      ok(x >= 3 * z, `${donde}: es bajo y largo; mide ${Math.round(x)} de largo y ${Math.round(z)} de alto`);
      if (!costillas) {
        // Lo de pie que va más atrás (las patas inclinadas salen más allá del fondo: el fondo no sirve de medida).
        const dePie = r.ensamble.filter((x) => x.rot[0] === 90 && x.rot[2] === 0), D = Math.max(...dePie.map((x) => x.pos[1]));
        const atras = dePie.filter((x) => Math.abs(x.pos[1] - D) < 1e-6).map((x) => pieza(r, x.pieza));
        ok(atras.some((p) => p.huecos.some(redondo)), `${donde}: la trasera trae el hoyo de los cables`);
        ok(copias(r, "division").length === 2, `${donde}: dos divisiones, tres compartimentos para los equipos`);
      }
    }
    // El mueble para tocadiscos: cuatro cubos de discos, casi cuadrados.
    {
      const r = M.estilo(e, "mueble-vinilos"), donde = `mueble-vinilos con estilo ${e}`;
      if (!costillas) {
        const divs = copias(r, "division"), cost = copias(r, "costado").map((x) => x.pos[0]).sort((a, b) => a - b);
        ok(divs.length === 2 && copias(r, "repisa").length === 2, `${donde}: dos filas de dos cubos`);
        const g = r.material.grueso, ancho = divs[0].pos[0] - (cost[0] + g), alto = G.caja(G.leerContorno(pieza(r, "division").contorno)).alto;
        ok(ancho / alto > 0.7 && ancho / alto < 1.4, `${donde}: cada cubo es casi cuadrado, como una carátula; mide ${Math.round(ancho)} × ${Math.round(alto)}`);
      } else ok(copias(r, "repisa").length === 2, `${donde}: los discos van en dos tableros entre las costillas`);
    }
    // El rack: varios estantes, y nada de pie le cierra la espalda.
    {
      const r = M.estilo(e, "rack-audio"), [, , z] = todo(r), donde = `rack-audio con estilo ${e}`;
      ok(copias(r, "repisa").length === 3, `${donde}: tres estantes y la cubierta, uno por equipo`);
      const dePie = r.ensamble.filter((x) => x.rot[0] === 90 && x.rot[2] === 0).map((x) => G.caja(G.leerContorno(pieza(r, x.pieza).contorno)).alto);
      ok(dePie.every((a) => a < 0.4 * z), `${donde}: va abierto atrás; lo más alto que cruza es de ${Math.round(Math.max(0, ...dePie))} de ${Math.round(z)}`);
    }
    // El pedestal: la base acostada en el suelo, más ancha que la placa de arriba, y alto como para levantar el parlante.
    {
      const r = M.estilo(e, "pedestal-parlante"), donde = `pedestal-parlante con estilo ${e}`;
      const base = r.ensamble.find((x) => x.pieza === "base"), placa = r.ensamble.find((x) => x.pieza === "placa");
      const kb = G.caja(G.leerContorno(pieza(r, "base").contorno)), kp = G.caja(G.leerContorno(pieza(r, "placa").contorno));
      ok(base.pos[2] === 0 && base.rot.every((v) => v === 0), `${donde}: la base va acostada en el suelo`);
      ok(kb.ancho > kp.ancho && kb.alto > kp.alto, `${donde}: la base es más ancha que la placa del parlante`);
      const [, , z] = todo(r);
      ok(z >= 1.8 * Math.min(kb.ancho, kb.alto) && C.caja(C.de(r).find((c) => (c.pieza || c.id) === "placa")).max[2] >= z - 1e-6,
        `${donde}: es alto y la placa queda arriba; mide ${Math.round(z)}`);
      ok(placa.rot.every((v) => v === 0), `${donde}: la placa va acostada`);
    }
  }
}

for (const e of ESTILOS) {
  ok(porEstilo[e].size === M.TIPOS.length, `${e}: se dibuja distinto en cada tipo de objeto, hay ${porEstilo[e].size} dibujos para ${M.TIPOS.length} tipos`);
  // Sin material elegido, la muestra va en el primero de los materiales del estilo.
  ok(M.estilo(e, "mesa").material.tipo === M.ESTILOS[e].materiales[0], `${e}: sin material, la muestra va en el primero de los suyos`);
  const p = M.ESTILOS[e];
  ok(Array.isArray(p.radio) && p.radio.length === 2 && p.radio[0] >= 0 && p.radio[0] <= p.radio[1] && p.patas && p.canto
    && p.materiales.length >= 1 && typeof p.junta === "boolean", `${e}: el estilo es un juego de propiedades, no un nombre`);
}
ok(dibujo(M.estilo("industrial", "repisa")) !== dibujo(M.estilo("industrial", "banco")), "la muestra de un estilo en una repisa no es la de un banco");

// Cada estilo nuevo se reconoce por lo que dice, y eso se mide en la pieza más grande de la muestra.
const mayor = (r) => r.piezas.map((p) => ({ p, k: G.caja(G.leerContorno(p.contorno)) }))
  .reduce((m, x) => (!m || x.k.ancho * x.k.alto > m.k.ancho * m.k.alto ? x : m), null).p;
/** El giro más grande entre un tramo y el que sigue, en grados: una esquina viva gira 90; una curva bien leída, muy poco. */
function giro(contorno) {
  const p = G.leerContorno(contorno);
  let max = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
    const d = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI;
    max = Math.max(max, d > 180 ? 360 - d : d);
  }
  return max;
}
const letras = (c) => new Set(c.map((x) => x[0]));
for (const t of ["reloj", "letrero", "utensilio", "pieza", "soporte"]) {
  // Orgánico e infantil: ni una esquina marcada en la placa. Los ocho primeros no lo prometen (el shaker gira 90° y está bien).
  for (const e of ["organico", "infantil"]) {
    const g = giro(mayor(M.estilo(e, t)).contorno);
    ok(g <= 40, `${t} con estilo ${e}: la placa no tiene ninguna esquina marcada; hay un giro de ${Math.round(g)}°`);
  }
  // Retro: ángulos y ninguna curva. Bauhaus: solo rectas y arcos de círculo, ninguna curva libre.
  const retro = mayor(M.estilo("retro", t)).contorno, bauhaus = mayor(M.estilo("bauhaus", t)).contorno;
  ok([...letras(retro)].every((x) => "MLZ".includes(x)) && G.leerContorno(retro).length >= 5,
    `${t} con estilo retro: la placa es de rectas y tiene por lo menos un bisel`);
  ok([...letras(bauhaus)].every((x) => "MLAZ".includes(x)) && letras(bauhaus).has("A"),
    `${t} con estilo bauhaus: la placa es de rectas y arcos de círculo`);
}
ok(giro(C.rect(100, 60)) > 85 && giro(C.circulo(40)) < 15, "el giro distingue un rectángulo de un círculo");
// Bauhaus marca las doce horas con puntos y apila círculo, cuadrado y triángulo. Lo minimalista no marca ninguna hora.
const horas = (e) => M.estilo(e, "reloj").ensamble.filter((x) => /^hora\d?$/.test(x.pieza)).length;
ok(horas("bauhaus") === 12 && horas("minimalista") === 0 && horas("infantil") === 4 && horas("shaker") === 4,
  `las horas del reloj: bauhaus 12, minimalista 0, infantil 4 y los demás 4; hay ${["bauhaus", "minimalista", "infantil", "shaker"].map(horas)}`);
const capas = M.estilo("bauhaus", "decoracion").piezas.map((p) => G.leerContorno(p.contorno, { cuerda: 2 }).length);
ok(capas.length === 3 && capas[0] > 8 && capas[1] === 4 && capas[2] === 3, `bauhaus apila un círculo, un cuadrado y un triángulo: ${capas}`);
// Lo minimalista no deja ver ningún encaje: la cubierta no trae cajas y los costados van al ras.
for (const t of ["banco", "mesa", "estante"]) {
  const r = M.estilo("minimalista", t), cubierta = r.piezas.find((p) => p.id === "cubierta");
  ok(cubierta && cubierta.huecos.length === 0 && M.ESTILOS.minimalista.junta === false, `${t} minimalista: la cubierta no deja ver ningún encaje`);
  const k = C.de(r).filter((c) => c.pieza === "costado" || c.id.startsWith("costado")).map((c) => C.caja(c));
  const todo = C.de(r).map((c) => C.caja(c));
  ok(k.length === 2 && Math.abs(Math.min(...k.map((x) => x.min[0])) - Math.min(...todo.map((x) => x.min[0]))) < 1e-6,
    `${t} minimalista: los costados van al ras de la cubierta`);
}
// Lo paramétrico se arma con costillas en cruz: varias costillas paradas, de perfil distinto, y dos largueros que las cruzan
// a media madera. Se mide que no ocupen el mismo lugar: donde se cruzan, cada una tiene su muesca.
for (const t of M.TIPOS.filter((x) => ["mueble", "caja"].includes(M.familia(x)))) {
  const r = M.estilo("parametrico", t), donde = `${t} paramétrico`;
  const costillas = r.piezas.filter((p) => p.id.startsWith("costilla")), largueros = r.ensamble.filter((x) => x.pieza === "larguero");
  ok(costillas.length >= 4 && largueros.length === 2, `${donde}: cuatro costillas o más y dos largueros; hay ${costillas.length} y ${largueros.length}`);
  ok(!r.piezas.some((p) => p.id === "cubierta" || p.id === "costado"), `${donde}: no lleva cubierta ni costados`);
  ok(new Set(costillas.map((p) => JSON.stringify(p.contorno))).size >= 2, `${donde}: el perfil cambia de una costilla a otra`);
  // La muesca de cada cruce: el larguero tiene una por costilla, y cada costilla una por larguero. Cuatro puntos cada una.
  const larguero = r.piezas.find((p) => p.id === "larguero");
  ok(G.leerContorno(larguero.contorno).length === 4 + 4 * costillas.length, `${donde}: el larguero tiene una muesca por costilla`);
  const cs = C.de(r).filter((c) => /^costilla|^larguero/.test(c.pieza || c.id)).map((c) => ({ c, k: C.caja(c) }));
  let pisan = 0;
  for (const a of cs.filter((x) => /^costilla/.test(x.c.pieza || x.c.id))) for (const b of cs.filter((x) => /^larguero/.test(x.c.pieza || x.c.id))) {
    // Donde se cruzan, la costilla ocupa su mitad y el larguero la otra: se mira el alto que comparten, punto por punto.
    const x = (Math.max(a.k.min[0], b.k.min[0]) + Math.min(a.k.max[0], b.k.max[0])) / 2, y = (Math.max(a.k.min[1], b.k.min[1]) + Math.min(a.k.max[1], b.k.max[1])) / 2;
    for (let z = Math.max(a.k.min[2], b.k.min[2]) + 0.5; z < Math.min(a.k.max[2], b.k.max[2]); z += 1) {
      if (C.contiene(a.c, [x, y, z]) && C.contiene(b.c, [x, y, z])) pisan++;
    }
  }
  ok(pisan === 0, `${donde}: en ningún cruce la costilla y el larguero ocupan el mismo lugar; hay ${pisan} puntos pisados`);
}
// En la pared van cinco costillas, no dos escuadras, y en una lámpara los aros calzan en cuatro aletas.
ok(M.estilo("parametrico", "repisa").ensamble.filter((x) => x.pieza === "escuadra").length === 5, "la repisa paramétrica lleva cinco costillas");
for (const t of ["lampara", "lampara-pie", "aplique", "lampara-techo"]) {
  const r = M.estilo("parametrico", t);
  ok(r.piezas.filter((p) => p.id.startsWith("aro")).length === 4 && r.ensamble.filter((x) => x.pieza === "aleta").length === 4,
    `${t} paramétrica: cuatro aros calzados en cuatro aletas`);
  ok(new Set(r.piezas.filter((p) => p.id.startsWith("aro")).map((p) => JSON.stringify(p.contorno))).size >= 2, `${t} paramétrica: los aros no son todos del mismo diámetro`);
}
// Y en una placa, una fila de ranuras de largo distinto.
for (const t of ["reloj", "letrero", "utensilio", "soporte"]) {
  const largos = mayor(M.estilo("parametrico", t)).huecos.map((h) => G.caja(G.leerContorno(h))).filter((k) => Math.abs(k.ancho - 7) < 1e-6).map((k) => Math.round(k.alto));
  ok(largos.length >= 5 && new Set(largos).size >= 3, `${t} paramétrico: la placa lleva una fila de ranuras de largo distinto; hay ${largos.length}`);
}
ok(M.estilo("no-existe", "mesa") === null, "un estilo que no existe no tiene muestra");

// Una repisa cuelga de una pared. Sin la pared, un tablero con dos escuadras es un banco parado en el piso, que es lo que vio
// quien eligió «repisa». Se mide: la pared existe, no es una pieza, queda detrás, es más grande que la repisa, y la repisa
// la toca y no toca el piso.
function cuelga(r, donde) {
  const cs = C.de(r);
  const paredes = cs.filter((c) => c.clase === "pared"), cosas = cs.filter((c) => c.clase !== "pared");
  ok(paredes.length === 1 && cosas.length >= 2, `${donde}: tiene una pared y, aparte, la repisa`);
  if (paredes.length !== 1 || !cosas.length) return;
  const w = C.caja(paredes[0]), ks = cosas.map((c) => C.caja(c));
  ok(paredes[0].cnc === false && !(r.piezas || []).some((x) => x.id === paredes[0].id), `${donde}: la pared no es una pieza: no se corta ni se cuenta`);
  ok(Math.abs(w.min[2]) < 1e-6, `${donde}: la pared llega al piso`);
  ok(ks.every((k) => k.max[1] <= w.min[1] + 1e-6), `${donde}: toda la repisa queda delante de la pared, nada la atraviesa`);
  ok(ks.some((k) => Math.abs(k.max[1] - w.min[1]) < 1e-6), `${donde}: la repisa toca la pared: cuelga de ella`);
  const bajo = Math.min(...ks.map((k) => k.min[2])), alto = Math.max(...ks.map((k) => k.max[2]));
  ok(bajo >= 40, `${donde}: la repisa no se apoya en el piso; su punto más bajo queda a ${Math.round(bajo)} mm`);
  ok(w.max[2] >= alto + 20 && w.min[0] <= Math.min(...ks.map((k) => k.min[0])) - 10 && w.max[0] >= Math.max(...ks.map((k) => k.max[0])) + 10,
    `${donde}: la pared sobra por arriba y por los dos lados, así se lee como pared y no como un respaldo`);
  // En el dibujo va detrás de todo, armada y abierta: si no, tapa una escuadra.
  for (const abre of [0, 1]) {
    const primero = /<g class="cuerpo ([a-z]+)/.exec(dibujo(r, abre));
    ok(primero && primero[1] === "pared", `${donde}: en el dibujo ${abre ? "abierto" : "armado"}, la pared va detrás de todo`);
  }
  // Al abrirla, la pared se aleja más que lo que va contra ella: nada la cruza.
  const atras = (c) => (c.explota || [0, 0, 0])[1];
  ok(cosas.every((c) => atras(c) < atras(paredes[0])), `${donde}: al abrirla en el aire, ninguna pieza cruza la pared`);
}
const CON_PARED = M.TIPOS.filter((x) => M.conPared(x));
ok(JSON.stringify(CON_PARED) === JSON.stringify(["repisa", "aplique"]), `la repisa y el aplique se muestran en su pared: ${CON_PARED}`);
for (const t of CON_PARED) {
  ok(M.PERFILES[t].cuelga === "pared", `${t}: se muestra en una pared porque su ficha dice que va en la pared`);
  cuelga(M.tipo(t), `la idea de ${t}`);
  for (const e of ESTILOS) cuelga(M.estilo(e, t, { material: "pino" }), `${t} con estilo ${e}`);
}
// Y solo lo que cuelga lleva pared: un banco con una pared detrás sería otra mentira.
for (const t of M.TIPOS.filter((x) => !M.conPared(x))) {
  ok(!C.de(M.tipo(t)).some((c) => c.clase === "pared") && !C.de(M.estilo("shaker", t)).some((c) => c.clase === "pared"),
    `${t}: no cuelga de una pared, así que su muestra no trae una`);
}
ok(C.de(M.estilo("japandi", "no-existe")).length >= 1, "con un tipo que no existe, el estilo igual se muestra sobre algo");

// ── 4. Las familias, la ficha de cada tipo y lo que Talla sugiere ───────────────────────────────────────────────────────────
const enFamilias = Object.values(M.SECCIONES).flat();
ok(enFamilias.length === M.TIPOS.length && new Set(enFamilias).size === enFamilias.length, "cada tipo está en una familia, y en una sola");
//: La familia Repuestos tiene un solo tipo, a propósito: es donde se lee, antes de elegirlo, qué sale de una tabla y qué no
//: hace Talla. Ninguna otra familia va con una sola tarjeta.
const SOLA = ["repuestos"];
for (const [s, ts] of Object.entries(M.SECCIONES)) {
  if (SOLA.includes(s)) ok(ts.length === 1, `la familia ${s} trae un solo tipo; tiene ${ts.length}`);
  else ok(ts.length >= 2 && ts.length <= 7, `la familia ${s} tiene entre 2 y 7 tipos: una sola tarjeta no es una familia y veinte no se leen; tiene ${ts.length}`);
  for (const t of ts) ok(M.seccion(t) === s, `${t}: está en la familia ${s}`);
}
ok(M.seccion("no-existe") === "", "un tipo que no existe no está en ninguna familia");
ok(M.seccion("mesa-centro") === "mesas" && M.seccion("sitial") === "asientos" && M.seccion("lampara-techo") === "luz",
  "una mesa de centro es una mesa, un sitial es un asiento y una lámpara de techo es una luz");
ok(JSON.stringify(Object.keys(M.PERFILES)) === JSON.stringify(M.TIPOS), "cada tipo tiene su ficha, en el mismo orden");
const MEDIDAS = ["asiento", "cubierta", "alto", "ancho", "fondo", "largo", "diametro"];
for (const t of M.TIPOS) {
  const p = M.PERFILES[t];
  ok(p.materiales.length >= 2 && p.materiales.every((m) => M.MATERIALES[m]) && new Set(p.materiales).size === p.materiales.length,
    `${t}: su ficha nombra dos o más materiales que existen, sin repetir`);
  ok(p.grueso[0] > 0 && p.grueso[0] <= p.grueso[1], `${t}: el grueso va de menos a más`);
  ok(["", "pared", "techo"].includes(p.cuelga) && typeof p.intemperie === "boolean", `${t}: dice si cuelga y si vive afuera`);
  ok(Object.entries(p.medidas).every(([k, v]) => MEDIDAS.includes(k) && v[0] > 0 && v[0] <= v[1]), `${t}: sus medidas tienen nombre conocido y van de menos a más`);
  // Lo que vive afuera no se sugiere en MDF, y un asiento tampoco: se deshace con el agua o se quiebra en el encaje.
  if (p.intemperie) ok(!p.materiales.includes("mdf"), `${t}: vive afuera, así que su ficha no trae MDF`);
  // Cada material de la ficha se vende en un grueso que cae en el rango: si no, la sugerencia sería una plancha que no existe.
  for (const m of p.materiales) {
    ok(M.GRUESOS[m].some((g) => g >= p.grueso[0] && g <= p.grueso[1]), `${t}: el ${m} viene en un grueso entre ${p.grueso[0]} y ${p.grueso[1]} mm`);
  }
  for (const e of ["", ...ESTILOS]) {
    const s = M.sugiere(t, e), donde = `${t}${e ? " " + e : " sin estilo"}`;
    ok(s && p.materiales.includes(s.material) && M.GRUESOS[s.material].includes(s.grueso), `${donde}: sugiere un material de su ficha y un grueso en que ese material viene`);
    ok(s.grueso >= p.grueso[0] && s.grueso <= p.grueso[1], `${donde}: el grueso sugerido cae en lo usual del tipo, dio ${s.grueso}`);
    ok(s.materiales[0] === s.material && s.materiales.every((m) => p.materiales.includes(m)) && s.otros.every((m) => p.materiales.includes(m) && !s.materiales.includes(m))
      && s.materiales.length + s.otros.length === p.materiales.length, `${donde}: los sugeridos y los otros son, juntos, los de la ficha`);
    if (e) {
      const comunes = p.materiales.filter((m) => M.ESTILOS[e].materiales.includes(m));
      ok(s.calza === comunes.length > 0 && (comunes.length ? JSON.stringify(s.materiales) === JSON.stringify(comunes) : s.materiales.length === p.materiales.length),
        `${donde}: con material en común va el del estilo; sin ninguno, manda el tipo y se dice`);
    } else ok(s.calza === null, `${donde}: sin estilo no hay nada que calzar`);
    ok(M.avisos(t, s.material, s.grueso).length === 0, `${donde}: lo que Talla sugiere no trae ningún aviso`);
  }
  // Un estilo macizo nunca sugiere menos grueso que uno liviano, en el mismo material.
  for (const m of p.materiales) {
    ok(M.gruesoPara(t, "brutalista", m) >= M.gruesoPara(t, "mid-century", m), `${t} en ${m}: el estilo macizo no pide menos grueso que el liviano`);
  }
}
ok(M.sugiere("no-existe", "japandi") === null && M.gruesoPara("no-existe", "", "mdf") === null && M.avisos("no-existe", "mdf", 15).length === 0,
  "un tipo que no existe no sugiere ni avisa nada, y no rompe");
// El caso que lo pidió: una lámpara de techo de estilo mid-century. Cuelga, así que va en lo más delgado, y el material es
// el que comparten la ficha y el estilo. El acrílico queda como otro que sirve, no como el sugerido.
const lamp = M.sugiere("lampara-techo", "mid-century");
ok(lamp.material === "terciado" && lamp.grueso === 6 && lamp.otros.includes("acrilico") && lamp.calza === true,
  `una lámpara de techo mid-century: terciado delgado, y el acrílico entre los otros que sirven; dio ${JSON.stringify(lamp)}`);
ok(M.gruesoPara("lampara-techo", "mid-century", "acrilico") === 3, "en acrílico, la lámpara de techo va en 3 mm: lo que cuelga pesa poco");
// Lo que recibe peso no parte del grueso más delgado, aunque el estilo sea liviano.
ok(R.CARGAS.mesa && M.gruesoPara("mesa", "mid-century", "pino") > M.GRUESOS.pino[0], "una mesa liviana de pino no va en la tabla más delgada");
ok(JSON.stringify(M.avisos("mesa-terraza", "mdf", 18)) === JSON.stringify(["intemperie"]), "MDF en una mesa de terraza: se avisa que vive afuera");
ok(JSON.stringify(M.avisos("silla", "mdf", 18)) === JSON.stringify(["material"]), "MDF en una silla: se avisa que no es lo usual");
ok(JSON.stringify(M.avisos("lampara-techo", "terciado", 18)) === JSON.stringify(["pesa"]), "18 mm en una lámpara de techo: se avisa que pesa");
ok(JSON.stringify(M.avisos("mesa", "pino", 9)) === JSON.stringify(["delgado"]) && JSON.stringify(M.avisos("caja", "pino", 30)) === JSON.stringify(["grueso"]),
  "un grueso fuera de lo usual se avisa, por delgado o por grueso");
// Todo tipo que recibe peso es un tipo que existe: una carga para un tipo que no está es un cálculo que nunca corre.
for (const t of Object.keys(R.CARGAS)) ok(M.TIPOS.includes(t), `${t}: tiene carga y es un tipo de objeto`);
for (const t of M.SECCIONES.asientos) ok(R.CARGAS[t] && R.CARGAS[t].punto >= 1000, `${t}: es un asiento, así que se calcula con una persona sentada`);
for (const t of M.SECCIONES.mesas) ok(R.CARGAS[t], `${t}: es una mesa, así que se calcula con peso encima`);

// ── El dibujo de cerca: con foco y con marcas ──
// «Cómo encajan» muestra cada manera de un encaje con el dibujo cerrado sobre ese encaje (foco) y lo que corta esa manera
// con la línea más gruesa (marcas). Se revisa que el acercamiento no se salga del dibujo entero ni se cierre de más, que
// con dos lugares lejanos se quede con uno, y que las marcas vayan encima sin cambiar el resto.
{
  const cs = C.de(M.tipo("banco")), M6 = 12;                                  // el margen del dibujo, por los dos lados
  const cuadro = (svg) => svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  const entero = D.svg(cs, { abre: 1, fijo: true }), [X, Y, W, H] = cuadro(entero);
  ok(!/marca/.test(entero), "sin marcas pedidas, el dibujo no trae ninguna");
  // El cuerpo más grande, y dos puntos suyos lo más lejos que se pueda.
  const lado = (c) => { const k = G.caja(G.leerContorno(c.contorno)); return Math.hypot(k.ancho, k.alto); };
  const c0 = cs.reduce((m, c) => (lado(c) > lado(m) ? c : m), cs[0]), pts = G.leerContorno(c0.contorno);
  const p0 = pts[0], p1 = pts.reduce((m, q) => (Math.hypot(q[0] - p0[0], q[1] - p0[1]) > Math.hypot(m[0] - p0[0], m[1] - p0[1]) ? q : m), p0);
  const con = (puntos, mas) => cuadro(D.svg(cs, { abre: 1, fijo: true, foco: (c) => (c === c0 ? puntos : null), ...(mas || {}) }));
  const a = con([p0]), b = con([p1]);
  for (const [n, k] of [["una esquina", a], ["la esquina opuesta", b]]) {
    ok(k[0] >= X - 0.11 && k[1] >= Y - 0.11 && k[0] + k[2] <= X + W + 0.11 && k[1] + k[3] <= Y + H + 0.11, `foco en ${n}: el cuadro no se sale del dibujo entero (${k})`);
    ok(k[2] < W - 1 && k[3] < H - 1, `foco en ${n}: es un acercamiento (${k[2]} × ${k[3]} de ${W} × ${H})`);
    ok(k[2] - M6 >= (W - M6) * D.FOCO_MIN - 0.11 && k[3] - M6 >= (H - M6) * D.FOCO_MIN - 0.11, `foco en ${n}: no se cierra más que D.FOCO_MIN del dibujo`);
  }
  ok(JSON.stringify(a) !== JSON.stringify(b), "dos focos en esquinas opuestas miran lugares distintos");
  const dos = con([p0, p1]);
  ok(JSON.stringify(dos) === JSON.stringify(a) || JSON.stringify(dos) === JSON.stringify(b), `con dos lugares lejanos, el dibujo se queda con uno (${dos})`);
  ok(JSON.stringify(con([])) === JSON.stringify([X, Y, W, H]) && JSON.stringify(con(null)) === JSON.stringify([X, Y, W, H]), "sin puntos de foco, va el dibujo entero");
  const f = con([p0], { forma: 1.6 }), razon = (f[2] - M6) / (f[3] - M6);
  ok(Math.abs(razon - 1.6) < 0.02 || f[2] >= W - 0.11 || f[3] >= H - 0.11, `con una forma pedida, el cuadro la toma (${razon.toFixed(2)})`);
  ok(f[2] >= a[2] - 0.11 && f[3] >= a[3] - 0.11, "y para tomarla muestra más dibujo, no menos");
  // Las marcas: un trazo por línea de dos puntos o más, encima de todo y con el mismo corrimiento de su cuerpo.
  const m = D.svg(cs, { abre: 1, fijo: true, marcas: (c) => (c === c0 ? [[pts[0], pts[1]], [pts[1], pts[2], pts[3 % pts.length]], [pts[0]]] : null) });
  const grupos = m.match(/<g class="cuerpo marcas"[^>]*>/g) || [], trazo = (m.match(/<path class="marca" fill="none" d="([^"]+)"/) || [])[1] || "";
  ok(grupos.length === 1 && (trazo.match(/M/g) || []).length === 2 && (trazo.match(/L/g) || []).length === 3, `las marcas: dos trazos, de dos y de tres puntos (${trazo})`);
  ok(!/NaN|undefined/.test(trazo), "las marcas no traen números malos");
  const corre = (g) => (g.match(/transform="([^"]+)"/) || [])[1], suyo = (m.match(new RegExp(`<g class="cuerpo [^"]*" data-id="${c0.id}"[^>]*>`)) || [""])[0];
  ok(cs.filter((c) => c.id === c0.id).length === 1 && corre(grupos[0] || "") === corre(suyo) && !!corre(suyo), "las marcas se corren igual que su cuerpo");
  ok(m.replace(/<g class="cuerpo marcas".*?<\/g>/, "") === entero, "las marcas van encima y no cambian el resto del dibujo");
  ok(m.indexOf('class="cuerpo marcas"') > m.lastIndexOf('class="cara'), "las marcas se dibujan después de todas las caras");

  // Los contornos livianos (`fino`). Una curva leída a pasos finos trae miles de puntos y cada tramo es una pared: el
  // dibujo de una tarjeta pesaba más de 1 MB. Con `fino` se saltan puntos, y se revisa que ninguno de los que se saltan
  // quede a más de esa distancia del contorno que se dibuja, que las esquinas queden y que una pieza recta no cambie.
  const TOL = 0.05;
  const alAro = (q, aro) => aro.reduce((m, p, i) => {
    const r = aro[(i + 1) % aro.length], dx = r[0] - p[0], dy = r[1] - p[1], l2 = dx * dx + dy * dy;
    const u = l2 ? Math.max(0, Math.min(1, ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / l2)) : 0;
    return Math.min(m, Math.hypot(q[0] - p[0] - u * dx, q[1] - p[1] - u * dy));
  }, Infinity);
  // Un disco de 150 mm de radio leído a 2.000 puntos, con una muesca de esquinas vivas de 15 × 20.
  const muesca = [[150, -7.5], [130, -7.5], [130, 7.5], [150, 7.5]], disco = [...muesca];
  for (let i = 1; i < 2000; i++) { const u = 0.05 + (i / 2000) * (2 * Math.PI - 0.1); disco.push([150 * Math.cos(u), 150 * Math.sin(u)]); }
  const liviano = D.aligerar(disco, TOL);
  ok(liviano.length < disco.length / 10 && liviano.length > 40, `el disco se dibuja con muchos menos puntos (${liviano.length} de ${disco.length})`);
  let k = -1;
  ok(liviano.every((q) => { const i = disco.indexOf(q, k + 1); const va = i > k; k = i; return va; }), "los puntos que quedan son del contorno, en su orden");
  ok(liviano[0] === disco[0] && muesca.every((q) => liviano.includes(q)), "las esquinas de la muesca quedan todas");
  const lejos = Math.max(...disco.map((q) => alAro(q, liviano)));
  ok(lejos <= TOL + 1e-9, `ningún punto del contorno queda a más de ${TOL} mm del que se dibuja (${lejos.toFixed(4)})`);
  ok(Math.max(...disco.map((q) => alAro(q, D.aligerar(disco, 0.5)))) > TOL, "y la revisión distingue una tolerancia más gruesa");
  ok(D.aligerar(disco, 0) === disco && D.aligerar(disco) === disco, "sin tolerancia, el contorno va tal cual");
  const recta = Array.from({ length: 2000 }, (_, i) => [i < 1000 ? i : 1999 - i, i < 1000 ? 0 : 30]);
  ok(D.aligerar(recta, TOL).length <= 2 * Math.ceil(1000 / D.FINO_SALTO) + 2 && Math.max(...recta.map((q) => alAro(q, D.aligerar(recta, TOL)))) <= TOL,
    "un canto recto con muchos puntos queda en unos pocos, sin moverse");
  const ocho = Array.from({ length: 8 }, (_, i) => [100 * Math.cos(i * Math.PI / 4), 100 * Math.sin(i * Math.PI / 4)]);
  ok(D.aligerar(ocho, TOL).length === 8 && D.aligerar(pts.slice(0, 4), TOL).length === Math.min(4, pts.length), "donde no sobra ningún punto, no se quita ninguno");
  // En el dibujo: la pieza curva pesa mucho menos y mira el mismo cuadro; la pieza recta sale idéntica.
  const comandos = (p) => [...p.map((q, i) => [i ? "L" : "M", q[0], q[1]]), ["Z"]];
  const curvo = cs.map((c) => (c === c0 ? { ...c0, contorno: comandos(disco), huecos: [] } : c));
  const grueso = D.svg(curvo, { abre: 1, fijo: true }), fino = D.svg(curvo, { abre: 1, fijo: true, fino: TOL });
  const trazos = (s) => (s.match(/<path/g) || []).length;
  ok(trazos(fino) < trazos(grueso) / 5 && fino.length < grueso.length / 5, `el dibujo de la pieza curva pesa menos de la quinta parte (${trazos(fino)} trazos de ${trazos(grueso)})`);
  ok(String(cuadro(fino)) === String(cuadro(grueso)) && !/NaN|undefined/.test(fino), "y mira el mismo cuadro");
  const recto = cs.map((c) => (c === c0 ? { ...c0, contorno: comandos(ocho), huecos: [] } : c));
  ok(D.svg(recto, { abre: 1, fijo: true, fino: TOL }) === D.svg(recto, { abre: 1, fijo: true }), "una pieza sin puntos de sobra se dibuja igual, letra por letra");
}

// ── Entre dos materiales ─────────────────────────────────────────────────────────────────────────────────────────────────
// La muestra de una unión entre dos materiales se arma igual que la de uno, y cada pieza sale con el grueso de su material.
// M.ENTRE bloquea lo que se mide (con los números de fresas.js) y avisa el criterio de taller, sin bloquear.
{
  require(path.join(RAIZ, "ui/motor/fresas.js"));
  const textos = JSON.parse(fs.readFileSync(path.join(RAIZ, "ui/idiomas/en.json"), "utf8")).textos;
  const PARES = [[{ material: "terciado", grueso: 15 }, { material: "acrilico", grueso: 6 }],
    [{ material: "pino", grueso: 18 }, { material: "mdf", grueso: 9 }], [{ material: "mdf", grueso: 9 }, { material: "pino", grueso: 18 }]];
  const CON_OTRO = ["caja-y-espiga", "encaje-a-presion", "tarugo", "tornillo", "clavo", "pegado"];
  for (const u of UNIONES) {
    for (const [uno, otro] of PARES) {
      const r = M.union(u, { ...uno, entre: { material: otro.material, grueso: otro.grueso } });
      const donde = `${u} de ${uno.material} ${uno.grueso} con ${otro.material} ${otro.grueso}`;
      const problemas = A.revisar({ ...r, nombre: { es: "muestra" }, armado: [] }).map(A.texto);
      ok(problemas.length === 0, `${donde}: la muestra no se arma: ${problemas.slice(0, 2).join(" · ")}`);
      const gruesos = new Set(C.de(r).filter((c) => !c.clase || c.clase === "pieza").map((c) => c.grueso));
      if (CON_OTRO.includes(u)) {
        ok(r.materiales && r.materiales.otro.tipo === otro.material && r.piezas.some((p) => p.material === "otro"),
          `${donde}: una pieza es del otro material`);
        ok(gruesos.has(uno.grueso) && gruesos.has(otro.grueso), `${donde}: cada pieza tiene el grueso de su material (${[...gruesos]})`);
      } else ok(!r.materiales, `${donde}: esta unión se muestra en un solo material`);
      seDibuja(r, donde);
    }
    ok(!M.union(u, { material: "pino", grueso: 18, entre: { material: "pino", grueso: 18 } }).materiales,
      `${u}: el mismo material con el mismo grueso no es otro material`);
  }
  const de = (a, b, u) => M.ENTRE({ tipo: a[0], grueso: a[1] }, { tipo: b[0], grueso: b[1] }, u);
  const bloquea = (xs) => xs.filter((x) => x.gravedad === "bloquea"), avisa = (xs) => xs.filter((x) => x.gravedad === "aviso");
  ok(de(["terciado", 15], ["terciado", 15], "caja-y-espiga").length === 0, "un solo material no tiene nada que decir");
  // Medido en fresas.js: en terciado de 15, el acrílico de 3 no tiene fresa (la de 2 corta 8 mm); el de 5, la de 1/8".
  ok(bloquea(de(["terciado", 15], ["acrilico", 3], "caja-y-espiga")).some((x) => x.valores.entra === "acrilico" && x.valores.hospeda === "terciado"),
    "el acrílico de 3 no entra en una caja pasante de terciado de 15");
  ok(!bloquea(de(["terciado", 15], ["acrilico", 5], "encaje-a-presion")).some((x) => x.valores.hospeda === "terciado"),
    "el acrílico de 5 sí entra en una caja pasante de terciado de 15");
  ok(bloquea(de(["terciado", 15], ["acrilico", 5], "cola-de-milano")).length >= 1, "la cola de milano entre dos gruesos bloquea");
  ok(bloquea(de(["terciado", 15], ["acrilico", 5], "tornillo")).length === 0, "una unión sin cajas no bloquea por la fresa");
  ok(avisa(de(["acrilico", 5], ["pino", 18], "encaje-a-presion")).some((x) => x.valores.plastico === "acrilico"),
    "a presión, la madera en una caja de acrílico se avisa");
  ok(avisa(de(["terciado", 15], ["acrilico", 5], "tornillo")).length >= 1, "un tornillo al canto de acrílico se avisa");
  ok(avisa(de(["terciado", 15], ["acrilico", 5], "pegado")).some((x) => x.valores.otro === "acrilico"), "la cola fría no pega acrílico: se avisa");
  ok(avisa(de(["terciado", 15], ["pino", 18], "pegado")).length === 0, "la cola fría pega dos maderas: no se avisa");
  ok(avisa(de(["terciado", 15], ["policarbonato", 4], "clavo")).length >= 1, "un clavo en policarbonato se avisa");
  // Lo que dice M.ENTRE sale en la mesa: cada frase con su traducción.
  const frases = new Set();
  for (const u of UNIONES) for (const a of [["terciado", 15], ["acrilico", 3], ["pino", 18]]) for (const b of [["acrilico", 5], ["policarbonato", 4], ["mdf", 9]]) {
    for (const x of de(a, b, u)) frases.add(x.frase);
  }
  ok(frases.size >= 6, `M.ENTRE dice cosas distintas según el caso, dice ${frases.size}`);
  for (const f of frases) ok(f in textos, `falta en ui/idiomas/en.json: ${f}`);
}

console.log(fallas ? `\n✗ ${fallas} de ${total} fallaron` : `\n✓ ${total} revisiones de las muestras`);
process.exit(fallas ? 1 : 0);
